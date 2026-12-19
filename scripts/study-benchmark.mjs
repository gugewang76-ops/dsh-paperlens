// Local synthetic controls, deterministic images, no external data.
import {mkdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import cvp from '@techstark/opencv-js'
import {studyImages,examples,synthetic,annotate,poses,copyPatch} from '../src/study-images.js'
import {checkLocation} from '../src/study-score.js'
import {inspectImages} from '../src/vision.js'
import {newReport,VERSION} from '../src/model.js'
const cv=await cvp,rows=[]
const arg=(key,def)=>process.argv.find(s=>s.startsWith('--'+key+'='))?.split('=')[1]||def
const which=arg('set','demo'),filter=new RegExp(arg('case','.*'))
if(!['demo','stress','holdout','edge','reserve'].includes(which))throw Error('unknown --set')
const mode=arg('mode','both'),save=arg('save','none')
if(!/^[a-z0-9-]+$/.test(save))throw Error('bad --save')
async function run(type,name,original,truths,doSelf=true){
  if(!filter.test(type+'-'+name))return
  const stamp=original.map(f=>createHash('sha256').update(f.gray).digest('hex'))
  for(const on of mode==='off'?[false]:mode==='on'?[true]:[false,true]){
    const frames=original.map((f,id)=>({...f,id,gray:f.gray.slice(),name:'control-'+id+'.png',digest:stamp[id]}))
    const r=newReport({self:doSelf,mirrors:true,fine:true,filterAnnotations:on})
    r.images=frames.map(p=>({id:p.id,w:p.w,h:p.h}))
    const start=performance.now()
    await inspectImages(r,frames,()=>cv)
    const ms=Math.round(performance.now()-start)
    if(r.warnings.some(w=>/失败|未完成/.test(w.message))||r.stats.pairs!==r.stats.planned)throw Error(JSON.stringify(r.warnings))
    const flags=[]
    for(let i=0;i<frames.length;i++)for(let j=i+(doSelf?0:1);j<frames.length;j++){
      const p=frames[i],q=frames[j],truth=truths.find(x=>x.source===i&&x.target===j)
      const found=r.findings.find(x=>x.data?.source===i&&x.data?.target===j),m=found?.data
      const evaluation=truth?checkLocation(m,truth,p,q):{status:m?'falseAlert':'clean'}
      const summary=m?{code:found.code,method:m.method||(m.compact?'grid':'orb'),points:m.points,
        correlation:+m.correlation.toFixed(4),angle:+m.angle.toFixed(2),scale:+m.scale.toFixed(3),mirror:m.mirror}:null
      const row={type,name,slot:i+'-'+j,on,hashes:[stamp[i],stamp[j]],features:[r.images[i].features,r.images[j].features],
        truth:truth||null,found:summary,...evaluation,incomplete:i===j&&r.stats.intra!==frames.length}
      rows.push(row)
      if(truth||m)flags.push([row.slot,row.status,summary?.method,summary?.points,summary?.correlation].filter(Boolean).join('/'))
    }
    console.log(type,name,on?'ON ':'OFF',r.images.map(m=>m.features).join(':'),ms+'ms','filter',r.stats.filteredLayouts,flags.join(' '))
  }
}
for(const [type,meta] of Object.entries(examples)){
  if(which==='edge'||which==='reserve'){
    const {runEdges}=await import('./study-edge.mjs')
    await runEdges(type,run,which==='reserve')
    continue
  }
  if(which==='demo'){
    const {frames,targets}=studyImages(type)
    await run(type,'demo',frames,targets)
    continue
  }
  // Freeze a second set of seeds and transforms for the final check.
  const held=which==='holdout',base=held?836419:339107
  const presets=[
    ['unchanged',0,1,false,226,169,{}],
    ['reduced',held?31:19,held?.87:.78,false,227,165,{}],
    ['mirrored',held?-28:-14,held?.92:1.04,true,210,154,{}],
    ['small',held?-12:11,held?.88:.94,false,128,97,{}],
    ['dim',held?-17:24,held?.91:.82,false,220,167,type==='sparse'?{thin:true}:{faded:true}],
    ['noisy',held?-9:6,held?1.05:.96,false,221,173,{noise:type==='faint'?3:7,shift:type==='sparse'?3:7}],
    ['within',0,1,false,202,145,{self:true}],
    ['within-turn',held?14:-21,held?.87:.91,false,191,151,{self:true}],
    ['within-mirror',0,1,true,181,137,{self:true}]
  ]
  for(const [i,[name,angle,scale,mirror,w,h,opt]] of presets.entries()){
    if(!filter.test(type+'-'+name))continue
    const seed=base+251*i,src=synthetic(type,seed,opt),dst=opt.self?src:synthetic(type,seed+111,opt)
    const spec={source:0,target:opt.self?0:1,sx:held?150:135,sy:held?166:144,dx:held?393:400,dy:held?173:194,
      angle,scale,mirror,w,h,noise:opt.noise||0,shift:opt.shift||0}
    copyPatch(src,dst,spec,seed+29)
    const frames=opt.self?[src]:[src,dst]
    if(i%2===0)frames.forEach(f=>annotate(f,type))
    await run(type,name,frames,[spec],!!opt.self)
  }
  for(let i=0;i<2;i++){
    const seed=base+10467+71*i
    const field=s=>synthetic(type,s,i?{faded:true,thin:true}:{})
    const frames=[field(seed),field(seed+7)]
    if(!i)frames.forEach(f=>annotate(f,type))
    await run(type,i?'independent-dim':'independent-labels',frames,[])
  }
}
if(!rows.length)throw Error('No controls')
const summary=[]
for(const type of Object.keys(examples))for(const on of [false,true]){
  const list=rows.filter(r=>r.type===type&&r.on===on)
  if(!list.length)continue
  const count=key=>list.filter(r=>r.status===key).length
  const row={type,on,positives:list.filter(r=>r.truth).length,hit:count('hit'),miss:count('miss'),wrong:count('wrong'),
    controls:list.filter(r=>!r.truth).length,falseAlerts:count('falseAlert'),incomplete:list.filter(r=>r.incomplete).length}
  summary.push(row);console.log('SUMMARY',JSON.stringify(row))
}
if(save!=='none'){
  await mkdir('build',{recursive:true})
  await writeFile('build/'+save+'.json',JSON.stringify({version:VERSION,set:which,summary,rows},null,2)+'\n')
}
