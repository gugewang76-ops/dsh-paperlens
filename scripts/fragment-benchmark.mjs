// Independent scorer. No source dimensions, identities, target boxes or
// expected transforms are passed to the detector as hints.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {newReport} from '../src/model.js'
import {inspectImages} from '../src/vision.js'
import {checkLocation} from '../src/study-score.js'
import {original,fixtures,hashes,variants,controls} from '../tests/general-fixtures.mjs'
import cvp from '@techstark/opencv-js'
const {version}=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'))
const cv=await cvp
const args=new Set(process.argv.slice(2))
const suffix=version.replaceAll('.','')
const confirm=args.has('--confirm'),audit=confirm||args.has('--audit'),blind=args.has('--blind'),fresh=args.has('--fresh')
const offset=confirm?5620087:audit?2071451:fresh?1459712:blind?702397:args.has('--reserve')?118673:0
const base='build/fragment-'+(confirm?'confirm-':audit?'audit-':fresh?'fresh-':blind?'blind-':offset?'reserve-':'')+suffix
// The final confirmation set contains three disjoint blocks of 32 cases.
// Alternate input order independently of the images and of the detector.
const blocks=confirm?[5620087,6681387,7356529]:[2071451,3049439,4178681]
const extra=audit?blocks.flatMap((seed,k)=>
  variants(seed).map((r,i)=>({...r,name:'set'+(k+1)+'-'+r.name,swap:(k+i)%2===1}))):variants(offset)
const settings=['on','off']
await mkdir('build',{recursive:true})
async function run(frames,on,self){
  const r=newReport({self,filterAnnotations:on})
  const input=frames.map(({gray,w,h},id)=>({gray:gray.slice(),w,h,width:w,height:h,id,name:'image-'+id}))
  r.images=input.map(()=>({}))
  await inspectImages(r,input,()=>cv)
  assert.equal(r.stats.pairs,input.length*(input.length-1)/2)
  assert.equal(r.stats.intra,self?input.length:0)
  assert.equal(r.warnings.length,0,JSON.stringify(r.warnings))
  return r.findings.map(({data:m})=>m)
}
function unreverse(m){
  if(!m||!m.matrix)return m
  const [a,b,c,d,x,y]=m.matrix,det=a*d-b*c
  return {...m,matrix:[d/det,-b/det,-c/det,a/det,(c*y-d*x)/det,(b*x-a*y)/det],
    areaA:m.areaB,areaB:m.areaA,scale:1/m.scale,angle:m.mirror?m.angle:-m.angle}
}
async function measure(flag){
  const rows=[],negatives=[],on=flag==='on'
  const start=performance.now()
  for(const {name,t,family='original',swap=false} of [...original,...extra]){
    const frames=fixtures(t)
    for(const reverse of family==='original'?[false,true]:[swap]){
      const results=await run(reverse?[frames[1],frames[0]]:frames,on,false)
      assert.ok(results.length<=1)
      const m=reverse?unreverse(results[0]):results[0]
      const score=checkLocation(m,t,...frames)
      rows.push({family,name,t,reverse,hashes:hashes(frames),...score,match:m&&{
        support:m.support,reverseDetail:m.reverseDetail,refined:m.refined,outerTiles:m.outerTiles,denseGrid:m.denseGrid,linked:m.linked,reverseFit:m.reverseFit,method:m.method??(m.compact?'compact':'local'),points:m.points,correlation:m.correlation,
        angle:m.angle,scale:m.scale,mirror:m.mirror,matrix:m.matrix,areaA:m.areaA,areaB:m.areaB}})
    }
  }
  console.log(flag,'localised',rows.filter(x=>x.status==='hit').length,'/',rows.length)
  for(const {kind,frames} of controls(offset)){
    const results=await run(frames,on,true),digests=hashes(frames)
    for(let a=0;a<frames.length;a++)for(let b=a;b<frames.length;b++){
      const m=results.find(x=>x.source===a&&x.target===b)
      negatives.push({kind,a,b,hashes:[digests[a],digests[b]],flagged:!!m,method:m?.method})
    }
  }
  const out={version,offset,on,rows,negatives}
  console.log(flag,'false alerts',negatives.filter(x=>x.flagged).length,'/',negatives.length,'seconds',Math.round((performance.now()-start)/1000))
  return out
}
if(args.has('--on')||args.has('--off')){
  const flag=args.has('--on')?'on':'off'
  const part=await measure(flag)
  await writeFile(base+'-'+flag+'.json',JSON.stringify(part)+'\n')
}else{
  const collection=[]
  for(const flag of settings){
    const result=args.has('--merge')?JSON.parse(await readFile(base+'-'+flag+'.json','utf8')):await measure(flag)
    assert.equal(result.version,version)
    assert.equal(result.offset,offset)
    assert.equal(result.on,flag==='on')
    assert.equal(result.rows.length,8+extra.length)
    assert.equal(result.negatives.length,90)
    const groups={}
    for(const family of ['original','flip','light','shrink','noise']){
      const rows=result.rows.filter(x=>x.family===family)
      assert.equal(rows.length,audit&&family!=='original'?24:8)
      groups[family]=rows.filter(x=>x.status==='hit').length
    }
    result.summary={groups,wrong:result.rows.filter(x=>x.status==='wrong').length,
      falseAlerts:result.negatives.filter(x=>x.flagged).length}
    console.log(flag,JSON.stringify(result.summary))
    collection.push(result)
  }
  const key=r=>[r.rows.map(({name,t,reverse,hashes})=>[name,t,reverse,hashes]),
    r.negatives.map(({kind,a,b,hashes})=>[kind,a,b,hashes])]
  assert.deepEqual(key(collection[0]),key(collection[1]))
  await writeFile(base+'.json',JSON.stringify({version,offset,collection},null,2)+'\n')
  if(!args.has('--reference'))for(const {summary:s} of collection){
    assert.equal(s.groups.original,8)
    assert.equal(s.falseAlerts,0)
    assert.equal(s.wrong,0)
  }
}
