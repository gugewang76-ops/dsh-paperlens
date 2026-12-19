// Repeatable paired measurements of image analysis, no file I/O, fixture
// generation or OpenCV initialization in the timed section. Never run the
// two engines concurrently. Both use the same OpenCV module and Node VM.
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import cvp from '@techstark/opencv-js'
import {inspectImages} from '../src/vision.js'
import {newReport,VERSION} from '../src/model.js'
import {focus,challenging,negatives} from '../tests/filament-fixtures.mjs'
import {inverseMatrix} from '../src/compact.js'
import {checkLocation} from '../src/study-score.js'
import {hardNegatives,lattices} from '../tests/shape-fixtures.mjs'
import {studyImages} from '../src/study-images.js'
import {original,variants,fixtures,hashes,controls} from '../tests/general-fixtures.mjs'
const value=name=>process.argv.find(s=>s.startsWith('--'+name+'='))?.split('=').slice(1).join('=')
const dir=value('baseline'),plots=value('plots')||'.local-test/plots'
if(!dir)throw Error('Supply --baseline=path/to/0.1.4 (a trusted local source tree)')
const baseline=name=>import(pathToFileURL(resolve(dir,'src',name+'.js')).href)
const prev=await baseline('model'),old=await baseline('vision')
assert.equal(prev.VERSION,'0.1.4')
const versions=[prev.VERSION,VERSION]
const engines=[{inspect:old.inspectImages,report:prev.newReport},{inspect:inspectImages,report:newReport}]
const cv=await cvp
const jobs=[]
for(const {name,t,reverse} of focus){
  const f=fixtures(t)
  jobs.push({name,t,group:'recovery',reverse,frames:reverse?f.reverse():f})
}
const cases=variants(702397).filter(x=>['light-3','shrink-4','noise-3'].includes(x.name))
for(const {name,t} of cases)jobs.push({name,group:'previous',frames:fixtures(t),t})
for(const {name,t} of original.slice(0,2))jobs.push({name,group:'prior',frames:fixtures(t),t})
const neg=controls(118673)
for(const {kind,frames} of neg.slice(0,3))jobs.push({name:kind,group:'unrelated',frames:frames.slice(0,2)})
for(const {kind,frames} of neg.slice(0,2))jobs.push({name:kind+'-self',group:'self',frames:[frames[2]]})
for(const item of negatives.filter((_,i)=>i%8===0)){
  const f=challenging(item.kind,item.seed)
  jobs.push({name:'template-'+item.kind,group:'contours',frames:f})
}
const catalog=JSON.parse(await readFile(plots+'/cases.json','utf8'))
for(const name of ['shared-bars','shared-lines','self-legend','shared-layout-real-copy']){
  const entry=catalog.find(x=>x.name===name)
  const frames=await Promise.all(entry.frames.map(async(f,i)=>({...f,gray:new Uint8Array(await readFile(plots+'/'+entry.sources[i]+'.gray'))})))
  jobs.push({name,group:'plots',frames})
}
for(const name of ['blot','sparse','faint']){
  const {frames,targets}=studyImages(name)
  jobs.push({name,group:'study',frames:frames.slice(0,2),t:targets[0]})
}
// Include a multi-frame task where feature extraction is amortised.
jobs.push({name:'batch',group:'batch',frames:neg[0].frames.slice(0,3),self:true})
// Time both formerly rejected and formerly accepted grid candidates.
const tricky=hardNegatives().filter(f=>f.kind==='grid').concat(lattices().slice(1,4))
for(const {kind,seed,frames,t} of tricky){
  jobs.push({name:kind+'-'+seed,group:'arrays',frames,t})
}
function round(v){return +v.toFixed(2)}
async function once({frames,t,name,group,reverse=false,self=frames.length===1},engine){
  const {inspect,report}=engines[engine],r=report({self,mirrors:true,fine:true,filterAnnotations:true})
  const input=frames.map(({w,h,gray},id)=>({id,w,h,width:w,height:h,gray:gray.slice(),name:'image-'+id}))
  r.images=input.map(()=>({}))
  const t0=performance.now(),start=process.cpuUsage()
  await inspect(r,input,()=>cv)
  const cpu=process.cpuUsage(start),wall=performance.now()-t0
  assert.equal(r.stats.pairs,frames.length*(frames.length-1)/2)
  assert.equal(r.stats.intra,self?frames.length:0)
  assert.ok(!r.warnings.some(w=>/失败|未完成/.test(w.message)))
  const x=r.findings[0]?.data
  const m=x&&reverse?{...x,matrix:inverseMatrix(x.matrix),areaA:x.areaB,areaB:x.areaA,angle:x.mirror?x.angle:-x.angle,scale:1/x.scale}:x
  const result=t?checkLocation(m,t,...(reverse?frames.slice().reverse():frames)).status:r.findings.length?'alert':'clear'
  const expected=t?(group==='recovery'&&!engine?'miss':'hit'):(name==='shared-layout-real-copy')?'alert':'clear'
  assert.equal(result,expected,versions[engine]+' '+name+' '+result)
  return {wallMs:round(wall),cpuMs:round((cpu.user+cpu.system)/1000),result}
}
for(const job of [jobs[0],jobs[2],jobs[4],jobs[10],jobs[14]])for(const e of [0,1])await once(job,e)
const rounds=4
const data=jobs.map(({name,group,frames})=>({name,group,hashes:hashes(frames),runs:[]}))
for(let pass=0;pass<rounds;pass++){
  for(let i=0;i<jobs.length;i++){
    const first=(i+[0,1,1,0][pass])%2,pair=[]
    for(const e of [first,1-first])pair[e]=await once(jobs[i],e)
    data[i].runs.push({first,pair})
  }
  console.log('Completed round',pass+1)
}
function summary(subset){
  const runs=subset.flatMap(x=>x.runs)
  const result={comparisons:runs.length}
  for(const field of ['wallMs','cpuMs']){
    const total=[0,1].map(e=>round(runs.reduce((s,r)=>s+r.pair[e][field],0)))
    result[field]={total,perRun:total.map(t=>round(t/runs.length)),changePct:round(100*(total[1]/total[0]-1))}
  }
  return result
}
const groups=Object.fromEntries([...new Set(data.map(x=>x.group))].map(g=>[g,summary(data.filter(r=>r.group===g))]))
const all=summary(data),standard=summary(data.filter(x=>!['arrays','contours','recovery'].includes(x.group)))
console.log(JSON.stringify({groups,standard,all}))
await mkdir('build',{recursive:true})
await writeFile('build/fragment-speed-'+VERSION.replaceAll('.','')+'.json',JSON.stringify({versions,node:process.version,rounds,groups,standard,all,data},null,2)+'\n')
