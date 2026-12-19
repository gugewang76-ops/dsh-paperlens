import test from 'node:test'
import assert from 'node:assert/strict'
import cvp from '@techstark/opencv-js'
import {texture,insert} from './texture.mjs'
import {newReport} from '../src/model.js'
import {inspectImages} from '../src/vision.js'
import {mapPoint} from '../src/registration.js'
const cv=await cvp
async function inspect(...frames){
  const report=newReport({self:frames.length===1})
  report.images=frames.map((p,id)=>({id:p.id=id}))
  await inspectImages(report,frames,()=>cv)
  assert.equal(report.stats.pairs,report.stats.planned)
  assert.deepEqual(report.warnings,[])
  return report.findings
}
for(const [angle,scale,mirror] of [[0,1,false],[23,.83,false],[-48,1.22,false],[93,.92,true],[154,.69,false],[180,1,true]]){
  test('localized patch '+[angle,scale,mirror],async()=>{
    const p=texture(43),q=insert(p,texture(198),{angle,scale,mirror,brightness:13})
    const [m]=await inspect(p,q)
    assert.equal(m?.code,'local-overlap')
    assert.ok(Math.abs(m.data.angle-angle)<2||Math.abs(Math.abs(m.data.angle-angle)-360)<2)
    assert.ok(Math.abs(m.data.originalScale-scale)<.03)
    assert.equal(m.data.mirror,mirror)
    const [u,v]=mapPoint(m.data.matrix,165,150)
    assert.ok(Math.hypot(u-350,v-227)<3)
  })
}
test('identical file and reencoded pixel match are separate',async()=>{
  const p=texture(7),q=texture(7)
  p.digest=q.digest='same'
  assert.equal((await inspect(p,q))[0].code,'same-bytes')
  p.digest='other'
  p.pix=q.pix='same-pix'
  assert.equal((await inspect(p,q))[0].code,'same-pixels')
})
test('rotated whole image',async()=>{
  const p=texture(31),q=texture(19,400,560)
  for(let i=0;i<p.w;i++)for(let j=0;j<p.h;j++)q.gray[i*q.w+p.h-1-j]=p.gray[j*p.w+i]
  const [m]=await inspect(p,q)
  assert.equal(m.code,'whole-similar');assert.equal(m.data.angle,90)
})
test('copy within one image',async()=>{
  const p=texture(145)
  insert(structuredClone(p),p,{sx:130,sy:120,dx:425,dy:282,w:195,h:155})
  assert.equal((await inspect(p))[0]?.code,'self-copy')
})
test('different textures with the same generator do not match',async()=>{
  assert.deepEqual(await inspect(...[11,12,15,67,92,70].map(i=>texture(i))),[])
  assert.deepEqual(await inspect(texture(39)),[])
})

test('small transformed region requires textured grid evidence',async()=>{
  const p=texture(31),q=insert(p,texture(271),{w:91,h:67,angle:18,scale:.82,brightness:10,sx:172,sy:154,dx:344,dy:198})
  const [m]=await inspect(p,q)
  assert.ok(m?.data.compact&&m.data.points>=12)
  assert.ok(Math.abs(m.data.angle-18)<3)
  const [u,v]=mapPoint(m.data.matrix,172,154)
  assert.ok(Math.hypot(u-344,v-198)<4)
  const off=newReport({self:false,fine:false})
  off.images=[{},{}]
  await inspectImages(off,[p,q],()=>cv)
  assert.deepEqual(off.findings,[])
})
test('two blank images have no claimed overlap',async()=>{
  const p=texture(62),q=texture(726)
  p.gray.fill(235);q.gray.fill(246)
  const report=newReport({self:true})
  report.images=[{id:p.id=0},{id:q.id=1}]
  await inspectImages(report,[p,q],()=>cv)
  assert.equal(report.stats.pairs,1)
  assert.equal(report.findings.length,0)
  assert.ok(report.warnings.some(w=>w.message.includes('纹理稀少')))
})

test('contrast scaling affects only detection and never the image evidence',async()=>{
  const p=texture(244),q=insert(p,texture(992),{angle:27,scale:.86,w:242,h:180})
  for(const im of [p,q])im.gray=im.gray.map(x=>100+.28*x)
  const saved=p.gray.slice()
  const r=newReport({self:false})
  r.images=[{id:p.id=0},{id:q.id=1}]
  await inspectImages(r,[p,q],()=>cv)
  assert.equal(r.images[0].enhancedFeatures,true)
  assert.deepEqual(saved,p.gray)
  assert.ok(!p.plane)
  assert.equal(r.findings[0]?.code,'local-overlap')
})

test('small bright speckles on a dark field survive rotation and reduction',async()=>{
  const p=texture(187),q=insert(p,texture(1207),{angle:-38,scale:.59,w:91,h:67,sx:172,sy:154,dx:344,dy:198})
  const [match]=await inspect(p,q)
  assert.equal(match?.code,'local-overlap')
  const [x,y]=mapPoint(match.data.matrix,172,154)
  assert.ok(Math.hypot(x-344,y-198)<4)
  assert.ok(Math.abs(match.data.angle+38)<3)
  assert.ok(Math.abs(match.data.originalScale-.59)<.05)
})
