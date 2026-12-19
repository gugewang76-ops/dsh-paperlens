import assert from 'node:assert/strict'
import test from 'node:test'
import cvp from '@techstark/opencv-js'
import {fragmentCompare} from '../src/fragment.js'
import {newReport} from '../src/model.js'
import {inspectImages} from '../src/vision.js'
import {inverseMatrix} from '../src/compact.js'
import {mapPoint} from '../src/registration.js'
import {checkLocation} from '../src/study-score.js'
import {matchMetrics} from '../src/match-display.js'
import {original,fixtures,variants} from './general-fixtures.mjs'
import {texture,insert} from './texture.mjs'

async function analyze(t,options={},reverse=false){
  const frames=fixtures(t)
  if(reverse)frames.reverse()
  frames.forEach((p,id)=>{p.id=id;p.name='image-'+id})
  const r=newReport({self:false,...options})
  r.images=[{},{}]
  await inspectImages(r,frames,()=>cvp)
  assert.equal(r.stats.pairs,1)
  assert.equal(r.warnings.length,0)
  assert.equal(frames.some(p=>p.forward||p.fieldReverse||p.fieldForward||p.fineForward),false)
  return {m:r.findings[0]?.data,frames}
}
for(const {name,t} of original){
  test('small transformed region '+name+' is located with pixel evidence',async()=>{
    const {m,frames}=await analyze(t)
    assert.equal(checkLocation(m,t,...frames).status,'hit')
    assert.equal(m.method,'fragment')
    assert.ok(m.compact&&m.outerTiles>=5&&Number.isInteger(m.points)&&m.points>=20)
    assert.ok(m.correlation>=.90&&m.correlation<=1)
    const labels=matchMetrics(m)
    assert.equal(labels.countLabel,m.points+' 个取样点')
    assert.equal(labels.correlationLabel,'局部相关 '+m.correlation.toFixed(4))
  })
}
test('inverse candidate respects original order, corners, scale and anchors',async()=>{
  const t=original[2].t
  const {m,frames:[a,b]}=await analyze(t,{filterAnnotations:false},true)
  assert.ok(m&&m.reverseFit)
  const [x,y]=mapPoint(m.matrix,t.dx,t.dy)
  assert.ok(Math.hypot(x-t.sx,y-t.sy)<3&&Math.abs(m.scale-1/t.scale)<.05)
  for(const [i,j,u,v] of m.anchors){
    const [X,Y]=mapPoint(m.matrix,i*a.w,j*a.h)
    assert.ok(Math.hypot(X-u*b.w,Y-v*b.h)<.001)
  }
  for(let i=0;i<4;i++){
    const [x,y]=m.areaA[i], [u,v]=m.areaB[i]
    const [X,Y]=mapPoint(m.matrix,x*a.w,y*a.h)
    assert.ok(Math.hypot(X-u*b.w,Y-v*b.h)<.001)
  }
  for(const matrix of [m.matrix,[0,-.8,-.8,0,119,73]]){
    const [X,Y]=mapPoint(inverseMatrix(matrix),...mapPoint(matrix,17,35))
    assert.ok(Math.hypot(X-17,Y-35)<1e-8)
  }
})
test('the small region fallback respects both fine and mirror options',async()=>{
  const t=original[0].t
  for(const opts of [{fine:false},{mirrors:false}])assert.equal((await analyze(t,opts)).m,undefined)
})
test('a single strong corner or small copied symbol cannot supply independent texture',()=>{
  const p=texture(67037,280,210),params={w:27,h:27,sx:90,sy:120,dx:156,dy:80}
  const q=insert(p,texture(78981,280,210),params)
  const a={x:90,y:120,u:156,v:80,d:0,zoom:1,turn:0}
  const rows=[{flip:false,pairs:[a]}]
  for(const guard of [null,{supports:()=>true}])
    assert.equal(fragmentCompare(p,q,rows,[],false,guard),undefined)
  const wide=insert(p,texture(7125,280,210),{...params,w:132,h:121})
  assert.ok(fragmentCompare(p,wide,rows,[],false,null)?.outerTiles>=5)
  assert.equal(fragmentCompare(p,wide,rows,[],false,{supports:()=>false}),undefined)
  assert.equal(fragmentCompare(p,p,[{flip:false,pairs:[{...a,u:a.x,v:a.y}]}],[],true,null),undefined)
})
test('separated near ties need a corroborated midpoint in either upload order',async()=>{
  const t=variants(118673).find(x=>x.name==='flip-8').t
  for(const reverse of [false,true]){
    const {m,frames}=await analyze(t,{},reverse)
    assert.ok(m?.linked&&m.mirror&&m.points>=24&&m.outerTiles>=7&&m.correlation>=.94)
    const normal=reverse?{...m,matrix:inverseMatrix(m.matrix),areaA:m.areaB,areaB:m.areaA,scale:1/m.scale}:m
    assert.equal(checkLocation(normal,t,...(reverse?frames.reverse():frames)).status,'hit')
  }
})
test('two isolated corner matches alone cannot bridge an unrelated centre',()=>{
  const p=texture(6207,342,264),q=texture(34751,342,264)
  const pts=[{x:96,y:132,u:151,v:112,d:38,anchor:true,turn:0,zoom:1},
    {x:202,y:132,u:257,v:112,d:49,turn:0,zoom:1}]
  for(const pt of pts)insert(p,q,{sx:pt.x,sy:pt.y,dx:pt.u,dy:pt.v,w:32,h:32})
  const list=[{pairs:[],flip:false,near:pts}]
  assert.equal(fragmentCompare(p,q,[],[],false,null,list),undefined)
  const result=fragmentCompare(p,insert(p,q,{sx:149,sy:132,dx:204,dy:112,w:168,h:112}),[],[],false,null,list)
  assert.ok(result?.linked)
  const right={...pts[1],turn:.6}
  assert.equal(fragmentCompare(p,q,[],[],false,null,[{pairs:[],flip:false,near:[pts[0],right]}]),undefined)
})
