// Deterministic synthetic cases. No expected transformation enters matching.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import cvp from '@techstark/opencv-js'
import {checkLocation} from '../src/study-score.js'
import {inverseMatrix} from '../src/compact.js'
import {hashes} from '../tests/general-fixtures.mjs'
import {original,orders,reductions,controls,challenges,referenceCases,pictures,arrayCopies} from '../tests/grain-fixtures.mjs'
const flag=key=>process.argv.find(x=>x.startsWith('--'+key+'='))?.slice(key.length+3)
const root=flag('source')||'.'
const get=name=>import(pathToFileURL(resolve(root,'src',name+'.js')).href)
const {newReport,VERSION:version}=await get('model'),{inspectImages}=await get('vision')
const cv=await cvp,series=flag('set')||'replay',bucket=flag('mode')||'both'
const sets={
  replay:()=>orders.map(({reverse,on})=>({name:'set2-shrink-1',t:original,reverse,on})),
  variations:()=>referenceCases().flatMap(row=>[true,false].map(reverse=>({...row,reverse,on:true}))),
  development:()=>reductions(62135482,96),
  controls:()=>controls(62879256,64),
  stress:()=>challenges(63182038,64),
  lattice:()=>arrayCopies(81011002,32),
  holdout:()=>challenges(85737122,96),
  replicas:()=>arrayCopies(83651134,64),
  reserve:()=>reductions(64182321,160),
  independent:()=>controls(65182125,96),
  final:()=>reductions(91250811,192),
  extreme:()=>challenges(92256274,96),
  arrays:()=>arrayCopies(93598982,96),
  negatives:()=>controls(94894242,128)
}
assert.ok(Object.hasOwn(sets,series))
assert.ok(['both','on','off'].includes(bucket))
const inputs=sets[series]().flatMap(row=>typeof row.on==='boolean'?[row]:[true,false].map(on=>({...row,on})))
const selected=inputs.filter(row=>bucket==='both'||row.on===(bucket==='on'))
const label='build/grain-'+series+'-'+version.replaceAll('.','')
const output=label+(bucket==='both'?'':'-'+bucket)+'.json'
await mkdir('build',{recursive:true})
function normalize(m,swapped){
 if(!m||!swapped||!m.matrix)return m
 return {...m,matrix:inverseMatrix(m.matrix),areaA:m.areaB,areaB:m.areaA,scale:1/m.scale,
   angle:m.mirror?m.angle:-m.angle,anchors:m.anchors?.map(([x,y,u,v])=>[u,v,x,y])}
}
function summarize(m){
 if(!m)return
 const {support,reverseFit,points,correlation,outerTiles,angle,scale,mirror,matrix,areaA,areaB,anchors,full,denseGrid}=m
 return {method:m.method||(m.compact?'compact':'local'),support,reverseFit,points,correlation,outerTiles,
    angle,scale,mirror,matrix,areaA,areaB,anchors,full,denseGrid}
}
const rows=[]
if(process.argv.includes('--merge')){
 assert.equal(bucket,'both')
 const partial=[]
 for(const mode of (series==='variations'?['on']:['on','off'])){
  const old=JSON.parse(await readFile(label+'-'+mode+'.json','utf8'))
  assert.equal(old.version,version)
  assert.equal(old.series,series)
  assert.equal(old.mode,mode)
  partial.push(...old.rows)
 }
 for(const x of selected){
  const found=partial.filter(r=>r.name===x.name&&r.on===x.on&&r.reverse===x.reverse)
  assert.equal(found.length,1)
  assert.deepEqual(found[0].hashes,hashes(pictures(x)))
  rows.push(found[0])
 }
}else for(const item of selected){
 const f=pictures(item)
 const input=(item.reverse?f.slice().reverse():f).map(({w,h,gray},id)=>({id,w,h,width:w,height:h,name:'frame-'+id,gray:gray.slice()}))
 const report=newReport({filterAnnotations:item.on,self:false,fine:true,mirrors:true})
 report.images=input.map(()=>({}))
 await inspectImages(report,input,()=>cv)
 assert.deepEqual(report.warnings,[])
 assert.equal(report.stats.pairs,1)
 assert.equal(report.stats.intra,0)
 assert.ok(report.findings.length<=1)
 const m=normalize(report.findings[0]?.data,item.reverse)
 const score=item.t?checkLocation(m,item.t,...f):{status:m?'alert':'clear'}
 rows.push({...item,hashes:hashes(f),...score,match:summarize(m)})
 if(rows.length%32===0)console.log(series,version,bucket,rows.length,'/',selected.length)
}
assert.equal(rows.length,selected.length)
const totals=[true,false].map(on=>{
 const all=rows.filter(r=>r.on===on)
 const count=status=>all.filter(r=>r.status===status).length
 return {on,total:all.length,hit:count('hit'),miss:count('miss'),wrong:count('wrong'),clear:count('clear'),alert:count('alert')}
})
if(bucket==='both')for(const x of rows.filter(r=>r.on)){
 const other=rows.find(y=>!y.on&&x.name===y.name&&x.reverse===y.reverse)
 if(series!=='variations')assert.deepEqual(x.hashes,other.hashes)
}
console.log(version,series,bucket,JSON.stringify(totals))
await writeFile(output,JSON.stringify({version,series,mode:bucket,totals,rows})+'\n')
