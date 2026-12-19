// Recompute the reported grid directly from the two source rasters.
// The saved match is normalised to source A -> reduced image B.
// This diagnostic does not use the synthetic crop or its transform.
import {inverseMatrix} from '../src/compact.js'
import {patch,mapPoint,medianScore} from '../src/registration.js'
import {annotationFilter} from '../src/annotations.js'
export function recount([p,q],m,on){
 const inv=inverseMatrix(m.matrix),guard=on?annotationFilter():null
 const xs=m.areaB.map(([x])=>Math.round(x*q.w)),ys=m.areaB.map(([,y])=>Math.round(y*q.h))
 const hits=[]
 for(let y=Math.min(...ys)+3;y<=Math.max(...ys)-3;y+=7){
  for(let x=Math.min(...xs)+3;x<=Math.max(...xs)-3;x+=7){
   const score=patch(q,p,inv,x,y,3,1)
   if(!(score>=.91))continue
   const [a,b]=mapPoint(inv,x,y)
   if(guard&&!guard.supports(p,q,m.matrix,Math.round(a),Math.round(b)))continue
   hits.push({x,y,a,b,score})
  }
 }
 return {points:hits.length,correlation:medianScore(hits),hits}
}
