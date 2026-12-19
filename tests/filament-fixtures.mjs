// Synthetic cases for the thin-structure detector. No real manuscript data.
import {variants} from './general-fixtures.mjs'
import {scene,rng,color} from './field-scene.mjs'
import {insert} from './texture.mjs'

export const previous=[5620087,6681387,7356529]
export const held=[8627501,9471921,10373121,11478127,12661359,13184433,
  14722173,15324345,16285617,17021199,18763039,19403801]
// Reserved after exploratory review. No source field or seed from "held".
export const independent=[21112403,22514533,23961221,24495301,25314731,26910573,
  27131629,28791593,29426779,30771273,31639007,32769447]
// Drawn once after the segment spacing and smoothing were fixed.
export const finalSet=[34806612,35646136,36137532,36815570,37483498,38362835,38889425,39731406,40424416,41096874,41505231,42687229,43327390,43973866,44645330,45157138,46081589,46890439,47271503,47831710]
export function filamentCases(blocks){
  return blocks.flatMap((seed,k)=>variants(seed).filter(z=>z.family==='noise')
    .map(({t,name},i)=>({name:'set'+(k+1)+'-'+name,t,reverse:(k+i)%2===1})))
}
const missed=new Set(['set2-noise-4','set2-noise-6','set3-noise-6','set3-noise-8'])
export const focus=filamentCases(previous).filter(z=>missed.has(z.name))

// The two source fields differ, including the faint signal between strokes.
// Only the contour geometry, a small marker or the axes are shared.
export function challenging(kind,seed){
  const random=rng(seed)
  const dark=kind==='dark'
  const a=scene('strands',seed),b=scene('strands',seed+793),dst=scene('strands',seed+31411)
  const shape=scene('strands',seed+9017)
  const pose={sx:211,sy:210,dx:384,dy:210,w:143,h:108,angle:25+28*random(),scale:.69+random()*.18}
  for(let j=-60;j<=60;j++)for(let i=-80;i<=80;i++){
    const k=(pose.sy+j)*a.w+i+pose.sx
    const label=kind==='axes'?Math.abs(j-33)<2||Math.abs(i+51)<2||
      i%17===0&&Math.abs(j-33)<5||j%15===0&&Math.abs(i+51)<5||
      Math.abs(j+21)<2&&i>18&&i<51:
      kind==='marker'?Math.abs(Math.hypot(i,j)-11)<1.8||
      Math.abs(i)<15&&Math.abs(j)<2||Math.abs(i)<2&&Math.abs(j)<15:shape.gray[k]>128
    for(const f of [a,b]){
      const old=f.gray[k]
      const tone=dark?42+old*.14+6*(random()-.5):old
      f.gray[k]=color(label?209+12*random():tone)
    }
  }
  insert(b,dst,pose)
  for(let i=0;i<dst.gray.length;i++)dst.gray[i]=color(dst.gray[i]*.88+11+(random()-.5)*10)
  return [a,dst]
}
export const negatives=['axes','marker','filaments','dark'].flatMap((kind,j)=>
  Array.from({length:8},(_,i)=>({kind,seed:34221019+j*6547+i*19319,reverse:i%2===1})))

export const finalNegatives=['axes','marker','filaments','dark'].flatMap((kind,j)=>
  Array.from({length:16},(_,i)=>({kind,seed:55808711+j*46547+i*19319,reverse:(j+i)%2===1})))
