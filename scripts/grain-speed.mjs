// Compare the actual image pipeline. Exclude image synthesis, file
// reading and first-time OpenCV startup. Always run both orders of engines.
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir,writeFile} from 'node:fs/promises'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import cvp from '@techstark/opencv-js'
import {original,orders,reductions,challenges,controls,pictures} from '../tests/grain-fixtures.mjs'
import {original as old,fixtures} from '../tests/general-fixtures.mjs'
import {challenging,finalNegatives,focus} from '../tests/filament-fixtures.mjs'
const get=key=>process.argv.find(x=>x.startsWith('--'+key+'='))?.slice(key.length+3)
const baseline=get('baseline')
if(!baseline)throw new Error('Pass --baseline=path/to/previous/source')
const cv=await cvp
const engines=[]
for(const root of [baseline,'.']){
 const pkg=name=>import(pathToFileURL(resolve(root,'src',name+'.js')).href)
 const {inspectImages}=await pkg('vision'),{newReport,VERSION}=await pkg('model')
 function frame({gray,w,h},id){return {w,h,width:w,height:h,id,name:'image-'+id,gray:gray.slice()}}
 engines.push({version:VERSION,async run(job,record=false){
  const {input,on,self}=job
  const report=newReport({self,filterAnnotations:on})
  report.images=input.map(()=>({}))
  const batch=input.map(frame)
  const c=process.cpuUsage(),t=performance.now()
  await inspectImages(report,batch,()=>cv)
  const ms=performance.now()-t,cpu=process.cpuUsage(c)
  assert.deepEqual(report.warnings,[])
  assert.equal(report.stats.pairs,batch.length*(batch.length-1)/2)
  assert.equal(report.stats.intra,self?batch.length:0)
  return {wall:ms,cpu:(cpu.user+cpu.system)/1000,count:report.findings.length}
 }})
}
const jobs=[]
function add(name,group,f,{on=true,reverse=false,self=false}={}){
 jobs.push({name,group,input:reverse?f.slice().reverse():f,on,self})
}
for(const o of orders)add((o.reverse?'BA':'AB')+(o.on?'-on':'-off'),'target',fixtures(original),o)
for(const r of reductions(74438902,6))add(r.name,'other-grains',pictures(r),r)
for(const r of challenges(75185275,6))add(r.name,'other-grains',pictures(r),r)
for(const r of controls(76459017,8))add(r.name,'controls',pictures(r),r)
for(const r of old)add(r.name,'typical',fixtures(r.t))
for(const r of focus)add(r.name,'typical',fixtures(r.t),r)
for(const type of ['axes','marker','filaments','dark']){
 const r=finalNegatives.find(x=>x.kind===type)
 add(type,'controls',challenging(type,r.seed),r)
}
// Optional each-frame analysis uses a real two-image batch.
for(const [i,row] of reductions(77535587,2).entries())add('pair-with-self-'+i,'batch',pictures(row),{...row,self:true})
const rounds=Number(get('rounds')||6)
assert.ok(Number.isInteger(rounds)&&rounds>=4&&rounds%2===0)
for(const e of engines)for(const j of [0,7,17,29,36])await e.run(jobs[j])
const data=jobs.map(({name,group,on,self})=>({name,group,on,self,runs:[]}))
for(let k=0;k<rounds;k++){
 for(let j=0;j<jobs.length;j++){
  const i=(j+(k>>1)*13)%jobs.length,a=(j+k)%2
  const t=[]
  for(const h of [a,1-a])t[h]=await engines[h].run(jobs[i],true)
  data[i].runs.push({first:a,t})
 }
 console.log('paired timing',k+1,'/',rounds)
}
function summary(tasks){
 const runs=tasks.flatMap(t=>t.runs)
 for(const d of tasks){
  assert.equal(d.runs.filter(r=>r.first===0).length,rounds/2)
  for(const k of [0,1])assert.equal(new Set(d.runs.map(r=>r.t[k].count)).size,1)
 }
 const metric=key=>{
  const avg=a=>a.reduce((s,t)=>s+t,0)/a.length
  const a=[0,1].map(k=>avg(runs.map(r=>r.t[k][key])))
  const change=(x,y)=>100*(y/x-1)
  const rateByRound=Array.from({length:rounds},(_,i)=>change(...[0,1].map(h=>avg(tasks.map(r=>r.runs[i].t[h][key])))))
  const delta=runs.map(r=>r.t[1][key]-r.t[0][key]).sort((a,b)=>a-b)
  return {perRun:a,changePct:change(...a),difference:a[1]-a[0],medianDelta:(delta[delta.length/2]+delta[delta.length/2-1])/2,rateByRound}
 }
 return {comparisons:runs.length,wallMs:metric('wall'),cpuMs:metric('cpu')}
}
const groups=Object.fromEntries([...new Set(data.map(x=>x.group))].map(g=>[g,summary(data.filter(x=>x.group===g))]))
const all=summary(data)
const result={versions:engines.map(e=>e.version),node:process.version,rounds,groups,all,data}
await mkdir('build',{recursive:true})
await writeFile('build/grain-speed-'+engines[1].version.replaceAll('.','')+'.json',JSON.stringify(result)+'\n')
for(const [name,r] of Object.entries({...groups,all}))console.log(name,r.comparisons,r.wallMs.perRun.map(v=>v.toFixed(2)),r.wallMs.changePct.toFixed(2),r.cpuMs.changePct.toFixed(2))
