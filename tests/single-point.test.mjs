import test from 'node:test'
import assert from 'node:assert/strict'
import cvp from '@techstark/opencv-js'
import {newReport} from '../src/model.js'
import {inspectImages} from '../src/vision.js'
import {copyPatch} from '../src/study-images.js'
import {backgroundLevel} from '../src/background.js'
import {checkLocation} from '../src/study-score.js'

function singlePoint(seed,cx,cy,noise=true){
  const w=380,h=256,gray=new Uint8Array(w*h)
  const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const r=(x-cx)**2+(y-cy)**2
    gray[y*w+x]=Math.round(11+(noise?3.8*(next()-.5):0)+185*Math.exp(-r/21))
  }
  return {w,h,width:w,height:h,gray}
}
async function measure(frames,on,self=true){
  const cv=await cvp
  const r=newReport({self,filterAnnotations:on,fine:true,mirrors:true})
  frames.forEach((f,i)=>{f.id=i;f.name='test-'+i+'.png'})
  r.images=frames.map(f=>({id:f.id,w:f.w,h:f.h}))
  await inspectImages(r,frames,()=>cv)
  assert.ok(!r.warnings.some(w=>/失败|未完成/.test(w.message)))
  assert.equal(r.stats.pairs,r.stats.planned)
  return r
}
test('a single identical luminous point on independent backgrounds does not imply a copied patch',async()=>{
  const a=singlePoint(12347,91,100),b=singlePoint(97703,269,170)
  assert.ok(Math.abs(backgroundLevel(a)-11)<=1)
  assert.equal(backgroundLevel(singlePoint(234,90,100,false)),null)
  for(const on of [true,false]){
    const r=await measure([a,b],on)
    assert.equal(r.findings.length,0)
    assert.equal(r.stats.intra,2)
    assert.ok([a,b].every(f=>!('grainForward' in f)&&!('baseline' in f)&&!('plane' in f)))
  }
})
test('a translated low-amplitude field with one luminous point retains local evidence',async()=>{
  const a=singlePoint(13149,91,100),b=singlePoint(80113,267,177)
  const t={sx:91,sy:100,dx:267,dy:177,w:100,h:80,scale:1,angle:0,mirror:false}
  copyPatch(a,b,t)
  for(const on of [true,false]){
    const r=await measure([a,b],on,false)
    assert.equal(r.findings.length,1)
    const m=r.findings[0].data
    assert.equal(checkLocation(m,t,a,b).status,'hit')
    assert.ok(m.points>=7)
  }
})
