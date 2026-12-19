// Separate synthetic, non-clinical challenge set. Tests rough fields,
// irregular strands and deliberately low-contrast blurred fields.
import {insert} from '../tests/texture.mjs'
import {mapPoint} from '../src/registration.js'
import {inspectImages} from '../src/vision.js'
import {newReport} from '../src/model.js'
import {writeFile,mkdir} from 'node:fs/promises'
import cvp from '@techstark/opencv-js'
const cv=await cvp
const raw=process.argv.includes('--raw')
import {rng,color,scene} from '../tests/field-scene.mjs'
async function measure(frames,self=false){
  const r=newReport({self,filterAnnotations:!raw})
  r.images=frames.map((p,id)=>({id:p.id=id}))
  await inspectImages(r,frames,()=>cv)
  return r
}
const rows=[],decoys=[]
for(const type of ['rough','strands','smooth']){
  for(const seed of [6483,16349]){
    const p=scene(type,seed)
    decoys.push(p)
    for(const [w,h,angle,scale,mirror] of [[214,161,12,.84,false],[200,136,-74,1.03,true],[114,89,43,.72,false]]){
      const args={sx:195,sy:175,dx:373,dy:205,w,h,angle,scale,mirror}
      const q=insert(p,scene(type,seed+67),args)
      const random=rng(seed+5)
      for(let i=0;i<q.gray.length;i++)q.gray[i]=color(q.gray[i]*.88+11+(random()-.5)*10)
      const m=(await measure([p,q])).findings[0]?.data
      const [x,y]=m?mapPoint(m.matrix,args.sx,args.sy):[0,0]
      const err=Math.hypot(x-args.dx,y-args.dy),delta=m?Math.abs(m.angle-angle):360
      const ok=!!m&&err<4&&Math.min(delta,360-delta)<3&&Math.abs(scale-m.originalScale)<.05&&m.mirror===mirror
      rows.push({type,seed,...args,flag:!!m,ok,angleMeasured:m?.angle,scaleMeasured:m?.originalScale,error:m?err:null})
    }
  }
}
const negatives=await measure(decoys,true)
const summary={groups:['rough','strands','smooth'].map(type=>{const cases=rows.filter(x=>x.type===type);return {type,tests:cases.length,located:cases.filter(x=>x.ok).length,incorrect:cases.filter(x=>x.flag&&!x.ok).length}}),
  unrelatedPairs:negatives.stats.pairs,self:negatives.stats.intra,negativeFlags:negatives.findings.length}
console.log(summary)
await mkdir('build',{recursive:true})
await writeFile(raw?'build/challenge-unfiltered.json':'build/challenge.json',JSON.stringify({summary,rows},null,2)+'\n')

// Preserve the established synthetic regression floor for each group.
// This is a release guard, not a population accuracy estimate.
const floor=[6, 6, 6]
if(summary.negativeFlags||summary.unrelatedPairs!==15||summary.self!==6||
   summary.groups.some((g,i)=>g.incorrect||g.located<floor[i])){
  console.error('Image localisation regression in challenge. Check the per-case JSON report.')
  process.exitCode=1
}
