// Forensic replay only. The hidden copy and true matrix are used *here*
// after matching, never by inspectImages or the browser's search code.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import cvp from '@techstark/opencv-js'
import {featureSet,correspondences} from '../src/vision.js'
import {annotationFilter} from '../src/annotations.js'
import {grid} from '../src/compact.js'
import {supportsGrid} from '../src/signal.js'
import {mapPoint} from '../src/registration.js'
import {original,fixtures,hashes,variants} from '../tests/general-fixtures.mjs'

function trueMatrix(t){
 const a=t.angle*Math.PI/180,c=Math.cos(a)*t.scale,s=Math.sin(a)*t.scale,k=t.mirror?-1:1
 return [k*c,k*s,-s,c,t.dx-k*c*t.sx+s*t.sy,t.dy-k*s*t.sx-c*t.sy]
}

const cv=await cvp
const rows=[]
const recovery=variants(702397).filter(x=>['light-3','shrink-4','noise-3'].includes(x.name))
assert.equal(recovery.length,3)
for(const {name,t} of [...original,...recovery]){
  const [p,q]=fixtures(t),matrix=trueMatrix(t),guard=annotationFilter()
  const row={name,t,hashes:hashes([p,q])}
  const locate=pt=>{
    const x=t.mirror?p.w-1-pt.x:pt.x,y=pt.y
    if(Math.abs(x-t.sx)>t.w/2||Math.abs(y-t.sy)>t.h/2)return false
    const [u,v]=mapPoint(matrix,x,y)
    return Math.hypot(u-pt.u,v-pt.v)<3
  }
  for(const fine of [false,true]){
    const a=featureSet(cv,p,t.mirror,fine?1560:1250,fine)
    const b=featureSet(cv,q,false,fine?1560:1250,fine)
    try{
      const pairs=correspondences(cv,a,b,false,t.mirror,p.w,fine)
      const kept=guard.witnesses(p,q,pairs,t.mirror)
      const trace=list=>{
        const points=list.flatMap((pt,i)=>locate(pt)?[
          {rank:i+1,distance:pt.d,x:t.mirror?p.w-1-pt.x:pt.x,y:pt.y,u:pt.u,v:pt.v}]:[])
        let maxSpan=0,within=0,separated=0
        for(let i=0;i<points.length;i++)for(let j=0;j<i;j++){
          const l=points[i],r=points[j]
          const distance=Math.hypot(l.x-r.x,l.y-r.y)
          maxSpan=Math.max(maxSpan,distance)
          if(l.rank>150)continue
          within++
          if(distance>=9&&distance<=120)separated++
        }
        return {count:list.length,points,maxSpan,within,separated}
      }
      const inCrop=a.points.filter(pt=>Math.abs((t.mirror?p.w-1-pt.x:pt.x)-t.sx)<=t.w/2&&Math.abs(pt.y-t.sy)<=t.h/2)
      const near=inCrop.filter(pt=>b.points.some(other=>locate({x:pt.x,y:pt.y,u:other.x,v:other.y})))
      row[fine?'fine':'regular']={raw:trace(pairs),filtered:trace(kept),sourceKeypoints:inCrop.length,nearby:near.length}
    }finally{a.desc.delete();b.desc.delete()}
  }
  const ref=grid(p,q,matrix,t.sx,t.sy,t.mirror,false,guard)
  assert.ok(ref&&supportsGrid(p,q,ref,guard))
  row.alignedControl={points:ref.points,correlation:ref.correlation}
  console.log(name,'regular',row.regular.raw.points.length,'fine',row.fine.raw.points.length,
    'longest',row.fine.raw.maxSpan.toFixed(2),'separated',row.fine.raw.separated,'known pose',ref.points)
  rows.push(row)
}
await mkdir('build',{recursive:true})
await writeFile('build/fragment-diagnosis.json',JSON.stringify({rows:rows.slice(0,original.length),recovery:rows.slice(original.length)},null,2)+'\n')
