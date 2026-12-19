import {test} from 'node:test'
import assert from 'node:assert/strict'
import cvp from '@techstark/opencv-js'
import {newReport} from '../src/model.js'
import {inspectImages} from '../src/vision.js'
import {packedNearest} from '../src/packed.js'
import {inverseMatrix} from '../src/compact.js'
import {describeMatch} from '../src/match-display.js'
import {checkLocation} from '../src/study-score.js'
import {fixtures,hashes} from './general-fixtures.mjs'
import {pictures,orders,controls,arrayCopies,original} from './grain-fixtures.mjs'
import {recount} from './grain-recount.mjs'

const cv=await cvp
async function scan(data,{on=true,reverse=false,fine=true,mirrors=true}={}){
 const input=(reverse?data.slice().reverse():data).map(({w,h,gray},id)=>({
  id,w,h,width:w,height:h,name:'source-'+id,gray:gray.slice()
 }))
 const report=newReport({self:false,filterAnnotations:on,fine,mirrors})
 report.images=input.map(()=>({}))
 const identity=hashes(input)
 await inspectImages(report,input,()=>cv)
 assert.equal(report.stats.pairs,1)
 assert.equal(report.stats.intra,0)
 assert.deepEqual(report.warnings,[])
 assert.deepEqual(hashes(input),identity)
 assert.ok(report.findings.length<=1)
 const m=report.findings[0]?.data
 if(!m||!reverse)return m
 return {...m,matrix:inverseMatrix(m.matrix),areaA:m.areaB,areaB:m.areaA,
   angle:m.mirror?m.angle:-m.angle,scale:1/m.scale}
}
test('strong reduction is independently localised and recounted with both orders and both filters',async()=>{
 const pair=fixtures(original)
 for(const o of orders){
  const m=await scan(pair,o)
  assert.equal(m?.support,'grains')
  assert.equal(m.mirror,false)
  const result=checkLocation(m,original,...pair)
  assert.equal(result.status,'hit')
  assert.ok(result.centreError<.5&&result.turn<.5&&result.scaleError<.01)
  const grid=recount(pair,m,o.on)
  assert.equal(grid.points,m.points)
  assert.ok(Math.abs(grid.correlation-m.correlation)<1e-8)
  assert.ok(m.points>=18&&m.outerTiles>=7&&m.outerTiles<=m.points)
  assert.ok(m.correlation>=.96)
  for(const [k,h] of grid.hits.entries()){
   for(const o of grid.hits.slice(k+1))assert.ok(Math.abs(o.x-h.x)>=7||Math.abs(o.y-h.y)>=7)
  }
  const label=describeMatch(m,m.scale)
  assert.ok(label.includes(String(m.points))&&label.includes(String(m.outerTiles)))
  assert.ok(label.includes(m.correlation.toFixed(4))&&label.includes('已计入总数'))
 }
})
test('the grain branch obeys the detailed-analysis option and mirror setting',async()=>{
 const pair=fixtures(original)
 assert.notEqual((await scan(pair,{fine:false}))?.support,'grains')
 assert.equal((await scan(pair,{mirrors:false}))?.support,'grains')
})
test('same dark dot grid on independent fields is not enough',async()=>{
 const item=controls(62879256,8)[6]
 assert.equal(item.type,'dark')
 for(const x of orders)assert.equal(await scan(pictures(item),x),undefined)
})
test('a duplicated dark grid must be aligned to the correct cell and orientation',async()=>{
 const item=arrayCopies(81011002,5)[4]
 for(const x of orders){
  const pair=pictures(item)
  const m=await scan(pair,x)
  assert.equal(checkLocation(m,item.t,...pair).status,'hit')
  if(m.support==='lattice'){
   const grid=recount(pair,m,x.on)
   assert.equal(grid.points,m.points)
   assert.ok(Math.abs(grid.correlation-m.correlation)<1e-8)
  }
 }
})
// Scalar oracle for the packed top two Hamming distances. Test ties,
// one- to three-row tails, arbitrary lengths, both memory limits and reuse.
test('packed nearest matches the stable scalar reference with tails and ties',()=>{
 let seed=123
 const src=n=>Int32Array.from({length:n*8},()=>seed=Math.imul(seed,1664525)+1013904223|0)
 const pop=new Uint8Array(256)
 for(let i=1;i<256;i++)pop[i]=pop[i>>1]+(i&1)
 function oracle(a,b){
  const out=new Uint32Array(a.length/4)
  for(let i=0;i<a.length;i+=8){
   let first=0x7fffffff,second=first
   for(let j=0;j<b.length;j+=8){
    let d=0
    for(let k=0;k<8;k++){
     const v=a[i+k]^b[j+k]
     d+=pop[v&255]+pop[(v>>>8)&255]+pop[(v>>>16)&255]+pop[v>>>24]
    }
    const rank=(d<<16)+(j>>>3)
    if(rank<first){second=first;first=rank}
    else if(rank<second)second=rank
   }
   out[i>>2]=first;out[(i>>2)+1]=second
  }
  return out
 }
 for(const [x,y] of [[1560,99],[512,128],[129,511],[1400,18],[1030,1],[1090,2],[1090,3],[1081,4],[2099,5],[3276,1],[1024,2816]]){
  const a=src(x),b=src(y)
  if(y>1)b.set(b.slice(0,8),8)
  a.set(b.slice(0,8),0)
  const got=packedNearest(a,b)
  if(!got)continue
  assert.deepEqual(got,oracle(a,b))
 }
 const flat=packedNearest(new Int32Array(128*8),new Int32Array(513*8).fill(-1))
 assert.ok(flat)
 assert.deepEqual(Array.from(flat.slice(0,2)),[256<<16,(256<<16)+1])
 assert.ok(!packedNearest(src(3300),src(1)))
 assert.ok(!packedNearest(src(0),src(0)))
})
