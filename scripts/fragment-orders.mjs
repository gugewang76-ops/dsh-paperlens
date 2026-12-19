// Independent scorer. No source dimensions, identities, target boxes or
// expected transforms are passed to the detector as hints.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {newReport} from '../src/model.js'
import {inspectImages} from '../src/vision.js'
import {checkLocation} from '../src/study-score.js'
import {fixtures,hashes,variants} from '../tests/general-fixtures.mjs'
import cvp from '@techstark/opencv-js'
const {version}=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'))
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

const targets=variants(702397).filter(x=>['light-3','shrink-4','noise-3'].includes(x.name))
assert.equal(targets.length,3)
const cases=[]
for(const {name,t} of targets){
  const frames=fixtures(t)
  for(const reverse of [false,true])for(const on of [true,false]){
    const results=await run(reverse?[frames[1],frames[0]]:frames,on,false)
    assert.ok(results.length<=1)
    const m=reverse?unreverse(results[0]):results[0]
    const score=checkLocation(m,t,...frames)
    cases.push({name,t,reverse,on,hashes:hashes(frames),...score,match:m&&{
      method:m.method,points:m.points,correlation:m.correlation,outerTiles:m.outerTiles,support:m.support,
      angle:m.angle,scale:m.scale,mirror:m.mirror,matrix:m.matrix,areaA:m.areaA,areaB:m.areaB}})
    console.log(name,reverse?'B-A':'A-B',on?'on':'off',score.status,m?.points,m?.correlation?.toFixed(4),score.centreError)
  }
}
await writeFile('build/fragment-orders-'+suffix+'.json',JSON.stringify({version,cases},null,2)+'\n')
assert.equal(cases.length,12)
if(!args.has('--reference'))assert.ok(cases.every(r=>r.status==='hit'))
