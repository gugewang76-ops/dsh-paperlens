// Reproducible synthetic stress tests, separate from the unit tests.
// These counts are not estimates for the frequency of errors in papers.
import {texture,insert} from '../tests/texture.mjs'
import {mapPoint} from '../src/registration.js'
import {inspectImages} from '../src/vision.js'
import {newReport} from '../src/model.js'
import {writeFile,mkdir} from 'node:fs/promises'
import cvp from '@techstark/opencv-js'
const cv=await cvp
const raw=process.argv.includes('--raw')
const cases=[]
for(const seed of [187,31,513]){
  for(const [w,h,angle,scale,mirror,brightness] of [
    [255,190,0,1,false,0],[255,190,34,.78,false,12],[255,190,-76,1.21,true,0],
    [255,190,123,1.08,false,-9],[255,190,169,.6,true,8],[255,190,83,.48,false,4],
    [165,129,24,.89,false,0],[165,129,98,1.26,false,10],[165,129,14,1,true,8],[165,129,-41,.65,false,0],
    [91,67,0,1,false,8],[91,67,18,.82,false,10],[91,67,69,1.34,true,0],[91,67,-38,.59,false,0]
  ]){
    const params={w,h,angle,scale,mirror,brightness,sx:172,sy:154,dx:344,dy:198}
    const p=texture(seed),q=insert(p,texture(6*seed+85),params)
    p.id=0;q.id=1
    const r=newReport({self:false,filterAnnotations:!raw})
    r.images=[{},{}]
    await inspectImages(r,[p,q],()=>cv)
    const result=r.findings[0]?.data
    const [x,y]=result?mapPoint(result.matrix,params.sx,params.sy):[0,0]
    const error=result?Math.hypot(x-params.dx,y-params.dy):null
    const delta=result?Math.abs(result.angle-angle):360
    const ok=result&&error<4&&Math.min(delta,360-delta)<3&&Math.abs(scale-result.originalScale)<.05&&mirror===result.mirror
    cases.push({seed,...params,pass:!!ok,found:!!result,error,angleMeasured:result?.angle,scaleMeasured:result?.originalScale})
  }
}
const unrelated=[902,67,123,9001,88,54,310,608,15,79].map((seed,id)=>({...texture(seed),id}))
const neg=newReport({filterAnnotations:!raw})
neg.images=unrelated.map(()=>({}))
await inspectImages(neg,unrelated,()=>cv)
const groups=[255,165,91].map(w=>{
  const tests=cases.filter(x=>x.w===w)
  return {width:w,height:tests[0].h,count:tests.length,located:tests.filter(x=>x.pass).length,incorrect:tests.filter(x=>x.found&&!x.pass).length}
})
const summary={groups,negativePairs:neg.stats.pairs,negativeSelf:neg.stats.intra,negativeFlags:neg.findings.length}
console.log(summary)
await mkdir('build',{recursive:true})
await writeFile(raw?'build/benchmark-unfiltered.json':'build/benchmark.json',JSON.stringify({summary,cases},null,2)+'\n')

// Preserve the established synthetic regression floor for each group.
// This is a release guard, not a population accuracy estimate.
const floor=[18, 12, 12]
if(summary.negativeFlags||summary.negativePairs!==45||summary.negativeSelf!==10||
   summary.groups.some((g,i)=>g.incorrect||g.located<floor[i])){
  console.error('Image localisation regression in benchmark. Check the per-case JSON report.')
  process.exitCode=1
}
