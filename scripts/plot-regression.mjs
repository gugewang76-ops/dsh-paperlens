// Run normalized cases in Node with the same OpenCV and matching modules.
// To isolate the extra filter, compare a second pass with it turned off.
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import cvp from '@techstark/opencv-js'
import {VERSION,newReport} from '../src/model.js'
import {inspectImages} from '../src/vision.js'
import {mapPoint} from '../src/registration.js'
import {renderCases,folder} from './plot-cases.mjs'
const cv=await cvp
const all=process.argv.includes('--reuse')?JSON.parse(await readFile(folder+'/cases.json','utf8')):await renderCases()
const only=process.argv.find(s=>s.startsWith('--case='))?.slice(7)
const cases=all.filter(x=>!only||new RegExp(only).test(x.name))
const raw=process.argv.includes('--raw')
if(!cases.length)throw new Error('No plot controls selected')
const rows=[]
for(const c of cases){
  const frames=await Promise.all(c.frames.map(async (meta,id)=>({...meta,id,gray:await readFile(folder+'/'+c.sources[id]+'.gray')})))
  const r=newReport({self:frames.length===1,filterAnnotations:!raw})
  r.images=frames.map(f=>({id:f.id,name:f.name}))
  const t=performance.now()
  await inspectImages(r,frames,()=>cv)
  const item=r.findings[0],m=item?.data
  const info={case:c.name,kind:c.kind,code:item?.code||'—',flags:r.findings.length,skipped:r.stats.filteredLayouts||0,
    method:m?.points?m.compact?'grid':'orb':m?'full':'none',points:m?.points,correlation:m?.correlation,
    timeMs:Math.round(performance.now()-t)}
  if(c.kind==='local'&&m){
    const k=c.roi,[x,y]=mapPoint(m.matrix,k.sx,k.sy)
    info.error=+Math.hypot(x-k.cx,y-k.cy).toFixed(2)
    info.angle=+m.angle.toFixed(2);info.scale=+m.originalScale.toFixed(3)
  }
  const complete=!r.warnings.some(v=>/失败|未完成/.test(v.message))&&r.stats.pairs===r.stats.planned&&
    (frames.length!==1||r.stats.intra===1)
  info.ok=complete&&(c.kind==='negative'?!item:c.kind==='full'?!!m?.full:!!m&&!m.full&&info.error<5&&Math.abs(info.angle-c.roi.ang)<4&&Math.abs(info.scale-c.roi.scale)<.06&&m.mirror===c.roi.mirror)
  info.notes=r.warnings.map(w=>w.message)
  rows.push(info)
  console.log(info.ok?'PASS':'FAIL',c.name,info.code,info.method,info.points||'-',info.error??'',info.skipped,info.notes.join(' ').slice(0,48))
}
const summary={total:rows.length,passed:rows.filter(x=>x.ok).length,negative:rows.filter(x=>x.kind==='negative').length,
  falseAlerts:rows.filter(x=>x.kind==='negative'&&x.flags>0).length,missed:rows.filter(x=>x.kind!=='negative'&&!x.flags).length,
  incorrect:rows.filter(x=>x.kind!=='negative'&&x.flags>0&&!x.ok).length,
  elapsedMs:rows.reduce((a,x)=>a+x.timeMs,0)}
console.log(JSON.stringify(summary))
if(!only){
  await mkdir('build',{recursive:true})
  await writeFile(raw?folder+'/unfiltered.json':'build/annotation-tests.json',JSON.stringify({version:VERSION,filterAnnotations:!raw,summary,rows},null,2)+'\n')
}
if(!raw&&summary.passed!==summary.total)process.exitCode=1
