import {test} from 'node:test'
import assert from 'node:assert/strict'
import cvp from '@techstark/opencv-js'
import {newReport} from '../src/model.js'
import {inspectImages} from '../src/vision.js'
import {checkLocation} from '../src/study-score.js'
import {inverseMatrix} from '../src/compact.js'
import {patch,medianScore,mapPoint} from '../src/registration.js'
import {matchMetrics} from '../src/match-display.js'
import {packedNearest} from '../src/packed.js'
import {nearest} from '../src/nearest.js'
import {segmentProposer} from '../src/segments.js'
import {fixtures,hashes} from './general-fixtures.mjs'
import {focus,held,independent,finalSet,filamentCases,challenging,negatives} from './filament-fixtures.mjs'
import {rng} from './field-scene.mjs'

const swap=m=>({...m,matrix:inverseMatrix(m.matrix),areaA:m.areaB,areaB:m.areaA,
  scale:1/m.scale,angle:m.mirror?m.angle:-m.angle})

async function inspect(frames,opt={}){
  const r=newReport({self:false,...opt})
  const input=frames.map(({gray,w,h},id)=>({w,h,width:w,height:h,id,name:'test-'+id,gray:gray.slice()}))
  const before=hashes(input)
  r.images=input.map(()=>({}))
  await inspectImages(r,input,()=>cvp)
  assert.equal(r.stats.pairs,1)
  assert.deepEqual(r.warnings,[])
  assert.deepEqual(hashes(input),before)
  assert.ok(!input.some(x=>x.regionInfo||x.fieldForward||x.plane||x.forward))
  return r.findings.at(0)?.data
}

for(const {t,name,reverse} of focus)test(name+' has spatial and between-stroke evidence in upload order',async()=>{
  const frames=fixtures(t),input=reverse?frames.slice().reverse():frames
  const m=await inspect(input)
  const score=checkLocation(reverse?swap(m):m,t,...frames)
  assert.equal(score.status,'hit')
  assert.ok(score.centreError<1&&score.turn<1)
  assert.equal(m.support,'filaments')
  assert.ok(m.points>=22&&m.outerTiles>=8&&m.outerTiles<=m.points)
  assert.ok(m.correlation>=.96&&m.correlation<=1)
  const metrics=matchMetrics(m)
  assert.equal(metrics.countLabel,m.points+' 个取样点')
  assert.equal(metrics.correlationLabel,'局部相关 '+m.correlation.toFixed(4))
  for(const [x,y,u,v] of m.anchors){
    const [a,b]=mapPoint(m.matrix,x*input[0].w,y*input[0].h)
    assert.ok(Math.hypot(a-u*input[1].w,b-v*input[1].h)<.001)
  }
  // Recompute the displayed count and median from the native pixel grid.
  const [p,q]=m.scale>1?input:input.slice().reverse(),z=m.scale>1?m:swap(m)
  const [[x0,y0],,[x1,y1]]=z.areaA,ok=[]
  for(let j=Math.round(y0*p.h)+4;j<=Math.round(y1*p.h)-4;j+=9){
    for(let i=Math.round(x0*p.w)+4;i<=Math.round(x1*p.w)-4;i+=9){
      const score=patch(p,q,z.matrix,i,j,4,1)
      if(score>=.92)ok.push({score})
    }
  }
  assert.equal(m.points,ok.length)
  assert.ok(Math.abs(m.correlation-medianScore(ok))<1e-9)
})

test('shared outlines over unrelated texture cannot establish a copy',async()=>{
  for(const kind of ['marker','dark']){
    const {seed,reverse}=negatives.find(x=>x.kind===kind)
    const f=challenging(kind,seed)
    if(reverse)f.reverse()
    for(const filterAnnotations of [false,true])assert.equal(await inspect(f,{filterAnnotations}),undefined)
  }
})
test('fine control and mirror control also apply to segment proposals',async()=>{
  assert.equal(await inspect(fixtures(focus[1].t),{fine:false}),undefined)
  const f=fixtures({...focus[0].t,mirror:true})
  assert.ok(!Array.from(segmentProposer(false)(...f)).some(x=>x.flip))
  const m=await inspect(f,{mirrors:false})
  assert.ok(!m?.mirror)
})
test('experimental and reserved series use disjoint sources',()=>{
  const seen=new Set()
  for(const {t} of [...focus,...filamentCases(held),...filamentCases(independent),...filamentCases(finalSet)]){
    for(const seed of [t.seed,t.seed+67]){assert.ok(!seen.has(seed));seen.add(seed)}
  }
})

test('two-neighbour fast path preserves exact distance, order, maximum distance and ties',()=>{
  const random=rng(314159)
  for(const [m,n] of [[123,78],[911,2],[1650,1650]]){
    const a=Int32Array.from({length:8*m},()=>Math.floor(random()*2**32))
    const b=Int32Array.from({length:8*n},()=>Math.floor(random()*2**32))
    a.fill(0,0,8)
    b.fill(-1,0,16)
    if(n>3)b.copyWithin(24,16,24)
    const out=packedNearest(a,b)
    assert.deepEqual(nearest(a,b),out)
    for(const i of [0,1,Math.floor(m/2),m-1]){
      const scores=[]
      for(let j=0;j<n;j++){
        let distance=0
        for(let r=0;r<8;r++){
          let bits=a[i*8+r]^b[j*8+r]
          while(bits){bits&=bits-1;distance++}
        }
        scores.push(distance*65536+j)
      }
      scores.sort((x,y)=>x-y)
      assert.deepEqual([...out.slice(i*2,i*2+2)],scores.slice(0,2))
    }
  }
  assert.equal(packedNearest(new Int32Array(8),new Int32Array(16)),undefined)
  assert.equal(packedNearest(new Int32Array(8*5000),new Int32Array(8*5000)),undefined)
})
