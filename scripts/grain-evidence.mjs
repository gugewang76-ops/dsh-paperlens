// Ground truth is consulted only here, after the engine has run.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {original as t} from '../tests/grain-fixtures.mjs'
import {fixtures,hashes} from '../tests/general-fixtures.mjs'
import {recount} from '../tests/grain-recount.mjs'
import {mapPoint} from '../src/registration.js'
import {regionPoints} from '../src/regions.js'
import {VERSION} from '../src/model.js'
const token=VERSION.replaceAll('.','')
export const read=async stem=>JSON.parse(await readFile('build/'+stem+'.json','utf8'))
export const actual=token
export const prev='015'
export const names=['replay','variations','development','stress','controls','lattice','reserve','holdout','independent','replicas','final','extreme','negatives','arrays']
const id=r=>[r.name,!!r.on,!!r.reverse].join('|')
function paired(a,b){
 assert.equal(a.rows.length,b.rows.length)
 const left=new Map(a.rows.map(r=>[id(r),r]))
 assert.equal(left.size,a.rows.length)
 let gained=0,lost=0,added=0,cleared=0
 for(const r of b.rows){
  const orig=left.get(id(r))
  assert.ok(orig)
  assert.deepEqual(orig.hashes,r.hashes)
  assert.deepEqual(orig.t,r.t)
  gained+=Number(r.status==='hit'&&orig.status!=='hit')
  lost+=Number(r.status!=='hit'&&orig.status==='hit')
  added+=Number(r.status==='alert'&&orig.status!=='alert')
  cleared+=Number(r.status!=='alert'&&orig.status==='alert')
  left.delete(id(r))
 }
 assert.equal(left.size,0)
 return {gained,lost,added,cleared}
}
export async function evidence(){
 const sample=await read('grain-diagnosis')
 const frames=fixtures(t),[p,q]=frames
 assert.deepEqual(hashes(frames),sample.hashes)
 const truth=(x,y)=>{
  const a=t.angle*Math.PI/180,c=t.scale*Math.cos(a),s=t.scale*Math.sin(a)
  return [t.dx+c*(x-t.sx)-s*(y-t.sy),t.dy+s*(x-t.sx)+c*(y-t.sy)]
 }
 const points=regionPoints(p),other=regionPoints(q),pair=[]
 for(const z of points){
  if(Math.abs(z.x-t.sx)>t.w/2||Math.abs(z.y-t.sy)>t.h/2)continue
  const [u,v]=truth(z.x,z.y)
  const dist=a=>Math.hypot(a.x-u,a.y-v)
  const k=other.slice().sort((a,b)=>dist(a)-dist(b))[0]
  if(k&&dist(k)<2)pair.push({a:z,b:k,error:dist(k),areaFactor:k.n/(t.scale*t.scale*z.n)})
 }
 pair.sort((a,b)=>a.error-b.error)
 assert.ok(pair.length>=3)
 const span=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
 const rank=(list,a,b)=>{
  const close=list.slice(list.indexOf(a)+1).filter(k=>span(a,k)>=9&&span(a,k)<=76)
  close.sort((x,y)=>span(a,x)-span(a,y))
  return close.indexOf(b)+1
 }
 const [one,two,third]=pair
 const geometry={part:pair.slice(0,3),original:span(one.a,two.a),reduced:span(one.b,two.b),
  ranks:[rank(points,one.a,third.a),rank(other,one.b,third.b)]}
 const keep=new Set(),sets={},samples=[],cases={}
 for(const name of names){
  const [a,b]=await Promise.all([prev,actual].map(k=>read('grain-'+name+'-'+k)))
  assert.equal(a.version,'0.1.5');assert.equal(b.version,VERSION)
  const change=paired(a,b)
  sets[name]={before:a.totals,after:b.totals,change}
  for(const r of b.rows){
   if(!r.on||['replay','variations'].includes(name))continue
   const key=JSON.stringify(r.hashes)
   assert.ok(!keep.has(key),'image pair reused in '+name)
   keep.add(key)
  }
  if(['replay','variations'].includes(name))cases[name]=[a.rows,b.rows]
  if(name==='replay'){
   for(const r of b.rows){
    assert.equal(r.status,'hit')
    assert.deepEqual(hashes(frames),r.hashes)
    const m=r.match,grid=recount(frames,m,r.on)
    assert.equal(grid.points,m.points)
    assert.ok(Math.abs(grid.correlation-m.correlation)<1e-8)
    const [x,y]=mapPoint(m.matrix,t.sx,t.sy)
    samples.push({...r,centroid:[x,y],tiles:grid.hits})
   }
  }
 }
 const history=[]
 for(const k of [prev,actual]){
  const d=await read('fragment-audit-'+k)
  const result=d.collection.map(c=>{
   const rows=c.rows.filter(r=>r.family!=='original')
   const original=rows.find(r=>r.name==='set2-shrink-1')
   assert.equal(original.reverse,true)
   assert.deepEqual(original.t,JSON.parse(JSON.stringify(t)))
   assert.deepEqual(original.hashes,sample.hashes)
   return {on:c.on,hit:rows.filter(r=>r.status==='hit').length,total:rows.length,
     shrink:rows.filter(r=>r.family==='shrink'&&r.status==='hit').length,
     wrong:rows.filter(r=>r.status==='wrong').length,flags:c.negatives.filter(r=>r.flagged).length,
     negatives:c.negatives.length,target:original.status}
  })
  history.push(result)
 }
 const speed=await read('grain-speed-'+actual)
 assert.deepEqual(speed.versions,['0.1.5',VERSION])
 const summary={version:VERSION,sets,history,geometry,distinct:keep.size,
  replay:samples.map(({on,reverse,centroid,tiles})=>({on,reverse,centroid,tiles}))}
 await writeFile('build/grain-evidence-'+actual+'.json',JSON.stringify(summary)+'\n')
 return {sets,samples,cases,history,geometry,frames,sample,speed,t}
}
