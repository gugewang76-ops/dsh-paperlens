// Isolate proposal failure from verification failure. The ground truth
// below enters this diagnostic alone, never the detection pipeline.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import cvp from '@techstark/opencv-js'
import {featureSet,correspondences} from '../src/vision.js'
import {annotationFilter} from '../src/annotations.js'
import {grid,inverseMatrix} from '../src/compact.js'
import {mapPoint} from '../src/registration.js'
import {detailSupport,supportsGrid} from '../src/signal.js'
import {regionProposer} from '../src/regions.js'
import {mixedTexture} from '../src/distribute.js'
import {fixtures,hashes} from '../tests/general-fixtures.mjs'
import {original as t} from '../tests/grain-fixtures.mjs'

const cv=await cvp
const f=fixtures(t),base=t.angle*Math.PI/180
const c=Math.cos(base)*t.scale,s=Math.sin(base)*t.scale
const M=[c,s,-s,c,t.dx-c*t.sx+s*t.sy,t.dy-s*t.sx-c*t.sy]
const inv=inverseMatrix(M)
const guard=annotationFilter()
const rows=[]
for(const reverse of [true,false]){
 const [p,q]=reverse?f.slice().reverse():f
 const m=reverse?inv:M
 const centre=reverse?[t.dx,t.dy]:[t.sx,t.sy]
 const inside=pt=>{
  const [x,y]=reverse?mapPoint(inv,pt.x,pt.y):[pt.x,pt.y]
  return Math.abs(x-t.sx)<=t.w/2&&Math.abs(y-t.sy)<=t.h/2
 }
 const near=(pt,other)=>{
  const [x,y]=mapPoint(m,pt.x,pt.y)
  return Math.hypot(x-other.x,y-other.y)<3
 }
 const valid=z=>inside(z)&&near(z,{x:z.u,y:z.v})
 const result={reverse,features:{},aligned:[]}
 for(const fine of [false,true]){
  const a=featureSet(cv,p,false,fine?1560:1250,fine)
  const b=featureSet(cv,q,false,fine?1560:1250,fine)
  try{
   const pool={near:[],pairs:[],width:q.w,weak:true,flip:false}
   const pairs=correspondences(cv,a,b,false,false,p.w,fine,pool)
   const kept=guard.witnesses(p,q,pairs,false)
   const inCrop=a.points.filter(inside)
   if(!fine)result.mixed=[mixedTexture({...p,forward:a}),mixedTexture({...q,forward:b})]
   result.features[fine?'fine':'regular']={inCrop:inCrop.length,nearby:inCrop.filter(z=>b.points.some(k=>near(z,k))).length,
    total:pairs.length,matched:pairs.filter(valid).length,kept:kept.filter(valid).length,nearTies:pool.near.filter(valid).length}
  }finally{a.desc.delete();b.desc.delete()}
 }
 const seeds=regionProposer(true)(p,q)
 result.seeds=seeds.map(seed=>{
  const useReverse=!!seed.reverse!==reverse
  const [u,v]=mapPoint(useReverse?inverseMatrix(seed.m):seed.m,t.sx,t.sy)
  return {error:Math.hypot(t.dx-u,t.dy-v),mirror:seed.flip}
 })
 for(const on of [true,false])for(const dense of [false,true]){
  const mask=on?guard:null
  const match=grid(p,q,m,...centre,false,false,mask,dense)
  const summary={on,dense,points:match?.points||0,correlation:match?.correlation??null,ok:!!match&&supportsGrid(p,q,match,mask)}
  if(match)summary.support=detailSupport(p,q,match)
  result.aligned.push(summary)
 }
 rows.push(result)
}
assert.equal(rows.length,2)
await mkdir('build',{recursive:true})
await writeFile('build/grain-diagnosis.json',JSON.stringify({hashes:hashes(f),t,rows},null,2)+'\n')
for(const r of rows)console.log(r.reverse?'BA':'AB',JSON.stringify({features:r.features,mixed:r.mixed,seeds:r.seeds,grid:r.aligned.map(z=>z.points)}))
