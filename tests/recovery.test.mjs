import test from 'node:test'
import assert from 'node:assert/strict'
import cvp from '@techstark/opencv-js'
import {inspectImages} from '../src/vision.js'
import {nearest} from '../src/nearest.js'
import {newReport} from '../src/model.js'
import {mapPoint} from '../src/registration.js'
import {regionProposer,regularDots} from '../src/regions.js'
import {supplementalMatch} from '../src/fragment.js'
import {checkLocation} from '../src/study-score.js'
import {variants,fixtures} from './general-fixtures.mjs'
import {hardNegatives,lattices} from './shape-fixtures.mjs'

const group=variants(702397)
async function scan(frames,options={}){
  const input=frames.map(({w,h,gray},id)=>({w,h,width:w,height:h,gray:gray.slice(),name:'x'+id,id}))
  const r=newReport({self:false,...options})
  r.images=input.map(()=>({}))
  await inspectImages(r,input,()=>cvp)
  assert.equal(r.stats.pairs,1)
  assert.deepEqual(r.warnings,[])
  for(const p of input)for(const key of ['regionInfo','forward','reverse','fineForward','fieldForward'])assert.ok(!(key in p))
  return r.findings[0]?.data
}
for(const [name,method] of [['light-3','regions'],['shrink-4','regions'],['noise-3','scales']]){
  test('recovers '+name+' with independent evidence in the unmodified frame',async()=>{
    const {t}=group.find(x=>x.name===name),frames=fixtures(t)
    const m=await scan(frames,{mirrors:false})
    assert.equal(checkLocation(m,t,...frames).status,'hit')
    assert.equal(m.support,method)
    assert.equal(m.method,'fragment')
    assert.ok(m.outerTiles>=7&&m.correlation>=.92&&m.points>=22&&m.compact)
    for(const [x,y,u,v] of m.anchors){
      const [a,b]=mapPoint(m.matrix,x*frames[0].w,y*frames[0].h)
      assert.ok(Math.hypot(a-u*frames[1].w,b-v*frames[1].h)<.002)
    }
  })
}
test('reverse order returns mapped coordinates and disabling fine bypasses recovery',async()=>{
  const {t}=group.find(x=>x.name==='shrink-4'),frames=fixtures(t).reverse()
  const m=await scan(frames,{filterAnnotations:false})
  assert.ok(m.reverseFit&&m.support==='regions')
  const [x,y]=mapPoint(m.matrix,t.dx,t.dy)
  assert.ok(Math.hypot(x-t.sx,y-t.sy)<2)
  assert.equal(await scan(frames,{fine:false}),undefined)
})
test('reflected proposals obey the user mirror option',()=>{
  const {t}=variants()[0],frames=fixtures(t)
  assert.ok(regionProposer(true)(...frames).some(s=>s.flip))
  assert.ok(regionProposer(false)(...frames).every(s=>!s.flip))
})
test('similar triangles alone are insufficient if nearby textures disagree',()=>{
  const {frames}=hardNegatives()[0]
  const propose=regionProposer()
  assert.ok(propose(...frames).length)
  assert.equal(supplementalMatch(...frames,[],propose,null),undefined)
})
test('independent regular dots are rejected and actual copied arrays survive',async()=>{
  const pairs=lattices()
  assert.ok(pairs.filter(p=>p.kind==='array').every(p=>p.frames.every(regularDots)))
  const negative=pairs[2],positive=pairs[3]
  assert.equal(await scan(negative.frames),undefined)
  const m=await scan(positive.frames)
  assert.equal(checkLocation(m,positive.t,...positive.frames).status,'hit')
  assert.ok(!regularDots(fixtures(group[0].t)[0]))
})
test('packed neighbors reproduce the reference distance order for ties, unequal sizes, mirrors and self',async()=>{
  const cv=await cvp
  const a=new cv.Mat(123,32,cv.CV_8UC1),b=new cv.Mat(78,32,cv.CV_8UC1)
  function compare(mat,self){
    const bf=new cv.BFMatcher(cv.NORM_HAMMING,false),matches=new cv.DMatchVectorVector()
    try{
      const k=self?6:2
      bf.knnMatch(a,mat,matches,k)
      const left=a.data32S,actual=nearest(left,a===mat?left:mat.data32S,self)
      assert.equal(actual.length,a.rows*k)
      for(let i=0;i<a.rows;i++){
        const list=matches.get(i)
        try{
          for(let j=0;j<k;j++){
            const m=list.get(j)
            assert.equal(actual[i*k+j],(m.distance<<16)|m.trainIdx)
          }
        }finally{list.delete()}
      }
    }finally{matches.delete();bf.delete()}
  }
  try{
    a.data.fill(0);b.data.fill(255)
    compare(b,false);compare(a,true)
    for(const [mat,period] of [[a,77],[b,117]]){
      const u=mat.data
      for(let i=0;i<u.length;i++)u[i]=((i%period)**2*339+13)%256
    }
    compare(b,false);compare(a,true);compare(b,true)
    assert.throws(()=>nearest(new Int32Array(7),b.data32S))
  }finally{a.delete();b.delete()}
})
test('a downsized field needs target-side evidence in addition to perimeter and raw texture',async()=>{
  const {t}=variants(1459712).find(x=>x.name==='shrink-4')
  const frames=fixtures(t)
  for(const on of [true,false]){
    const m=await scan(frames,{filterAnnotations:on})
    assert.equal(checkLocation(m,t,...frames).status,'hit')
    assert.ok(m.denseGrid&&m.reverseDetail&&m.points>=32&&m.outerTiles>=10&&m.correlation>=.96)
  }
})
test('a dense fallback remains available when annotations are not masked',async()=>{
  const {t}=variants(1459712).find(x=>x.name==='noise-4')
  const frames=fixtures(t)
  const m=await scan(frames,{filterAnnotations:false})
  assert.equal(checkLocation(m,t,...frames).status,'hit')
  assert.ok(m.denseGrid&&m.outerTiles>=10&&m.support==='regions')
})
test('a short accepted baseline can be made more precise without adding anchors',async()=>{
  const {t}=variants(2071451).find(x=>x.name==='light-5')
  const frames=fixtures(t)
  const m=await scan(frames)
  const loc=checkLocation(m,t,...frames)
  assert.ok(m.refined&&loc.status==='hit'&&loc.turn<1&&loc.centreError<1)
  assert.equal(m.points,6)
  assert.equal(m.anchors.length,m.points)
  for(const [i,j,u,v] of m.anchors){
    const [x,y]=mapPoint(m.matrix,i*frames[0].w,j*frames[0].h)
    assert.ok(Math.hypot(x-u*frames[1].w,y-v*frames[1].h)<.001)
  }
  assert.ok(m.correlation>.95)
})
