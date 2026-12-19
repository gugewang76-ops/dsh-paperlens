// Independent scorer. No source dimensions, identities, target boxes or
// expected transforms are passed to the detector as hints.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {filamentCases,focus,held,independent,finalSet,finalNegatives,challenging,negatives} from '../tests/filament-fixtures.mjs'
const project=process.argv.find(x=>x.startsWith('--source='))?.slice(9)||'.'
const engine=name=>import(pathToFileURL(resolve(project,'src',name+'.js')).href)
const {newReport,VERSION:version}=await engine('model')
const {inspectImages}=await engine('vision')
import {checkLocation} from '../src/study-score.js'
import {fixtures,hashes} from '../tests/general-fixtures.mjs'
import cvp from '@techstark/opencv-js'
const cv=await cvp
const args=new Set(process.argv.slice(2))
const suffix=version.replaceAll('.','')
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

const final=args.has('--final'),confirm=args.has('--confirm'),trials=filamentCases(final?finalSet:confirm?independent:held)
const controls=final?finalNegatives:confirm?negatives.map(r=>({...r,seed:r.seed+7640837,reverse:!r.reverse})):negatives
assert.equal(focus.length,4)
assert.equal(trials.length,final?160:96)
const target=args.has('--orders')?'orders':args.has('--controls')?'controls':'holdout'
const base='build/filament-'+(final?'final-':confirm?'independent-':'')+target+'-'+suffix
const name=on=>base+(on?'-on':'-off')+'.json'
const test=async(on)=>{
  const rows=[]
  const list=target==='orders'?focus:target==='controls'?controls:trials
  const start=performance.now()
  for(const item of list){
    const frames=item.t?fixtures(item.t):challenging(item.kind,item.seed)
    for(const reverse of target==='orders'?[item.reverse,!item.reverse]:[item.reverse]){
      const results=await run(reverse?frames.slice().reverse():frames,on,false)
      assert.ok(results.length<=1)
      const m=reverse?unreverse(results[0]):results[0]
      const status=item.t?checkLocation(m,item.t,...frames):{status:m?'alert':'clear'}
      rows.push({...item,on,reverse,hashes:hashes(frames),...status,match:m&&{
        method:m.method||(m.compact?'compact':'local'),support:m.support,reverseFit:m.reverseFit,
        points:m.points,correlation:m.correlation,outerTiles:m.outerTiles,
        angle:m.angle,scale:m.scale,mirror:m.mirror,matrix:m.matrix,areaA:m.areaA,areaB:m.areaB}})
    }
    if(rows.length%8===0)console.log(version,target,on,rows.length,Math.round((performance.now()-start)/1000))
  }
  return {version,target,on,rows}
}
if(args.has('--on')||args.has('--off')){
  const on=args.has('--on')
  await writeFile(name(on),JSON.stringify(await test(on))+'\n')
}else{
  const collection=[]
  for(const on of [true,false]){
    const g=args.has('--merge')?JSON.parse(await readFile(name(on),'utf8')):await test(on)
    assert.equal(g.version,version)
    assert.equal(g.target,target)
    assert.equal(g.on,on)
    assert.equal(g.rows.length,target==='orders'?8:target==='controls'?controls.length:trials.length)
    const summary={}
    for(const r of g.rows)summary[r.status]=(summary[r.status]||0)+1
    console.log(version,target,on,summary)
    collection.push({...g,summary})
  }
  const ids=a=>a.rows.map(({name,t,kind,seed,hashes,reverse})=>[name,t,kind,seed,hashes,reverse])
  assert.deepEqual(ids(collection[0]),ids(collection[1]))
  await writeFile(base+'.json',JSON.stringify({version,target,collection},null,2)+'\n')
  if(!args.has('--reference'))for(const g of collection){
    if(target==='orders')assert.equal(g.summary.hit,8)
    assert.ok(!g.summary.wrong)
  }
}
