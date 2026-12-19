import {inverseMatrix,recenter,refine} from './compact.js'
import {mapPoint,patch,spread,medianScore} from './registration.js'
import {detailSupport,supportsGrid} from './signal.js'
import {regularDots} from './regions.js'
const norm=(p,x,y)=>[Math.min(1,Math.max(0,x/p.w)),Math.min(1,Math.max(0,y/p.h))]

// Work from the reduced image towards the original, with a single
// interpolation. Keep disjoint blocks. A contour alone is insufficient.
export function validateFilament(fit,guard){
  const reverse=Math.hypot(fit.m[0],fit.m[1])<1
  const [p,q]=reverse?[fit.q,fit.p]:[fit.p,fit.q]
  let m=reverse?inverseMatrix(fit.m):fit.m
  const [x,y]=reverse?mapPoint(fit.m,fit.x,fit.y):[fit.x,fit.y]
  const [cx,cy]=recenter(p,q,m,Math.round(x),Math.round(y),36)||[Math.round(x),Math.round(y)]
  m=refine(p,q,m,cx,cy,15)||m
  const scale=Math.hypot(m[0],m[1])
  if(scale<1.05||scale>2.4)return
  const blocks=[],outside=[],pad=4*(Math.abs(m[0])+Math.abs(m[2]))
  for(let y=cy-45;y<=cy+45;y+=9)for(let x=cx-45;x<=cx+45;x+=9){
    if(x<4||y<4||x>=p.w-4||y>=p.h-4)continue
    const [u,v]=mapPoint(m,x,y)
    if(u<pad||v<pad||u>=q.w-pad-1||v>=q.h-pad-1)continue
    const score=patch(p,q,m,x,y,4,1)
    if(!(score>=.92))continue
    const pt={x,y,score}
    blocks.push(pt)
    // Exclude the final fit and all previous fitting windows. Rotate
    // the exclusion margin as well as the centre for an inverted fit.
    if(Math.max(Math.abs(x-cx),Math.abs(y-cy))<=19)continue
    const [i,j,r]=reverse?[u,v,pad]:[x,y,4]
    if(!fit.windows.some(([a,b,t])=>Math.max(Math.abs(i-a),Math.abs(j-b))<=t+r))outside.push(pt)
  }
  if(blocks.length<22||outside.length<8||spread(blocks)<95||spread(outside)<80)return
  const correlation=medianScore(blocks)
  if(correlation<.96)return
  const xs=blocks.map(a=>a.x),ys=blocks.map(a=>a.y)
  const x0=Math.min(...xs)-4,y0=Math.min(...ys)-4,x1=Math.max(...xs)+4,y1=Math.max(...ys)+4
  const bounds=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
  const areaA=bounds.map(a=>norm(p,...a))
  const obj={matrix:m,scale,areaA,correlation}
  // Intersect bounds measured in both frames. On a rotated crop this
  // excludes unrelated corners but retains unscored interior pixels.
  const mapped=blocks.map(z=>mapPoint(m,z.x,z.y))
  const U=mapped.map(z=>z[0]),V=mapped.map(z=>z[1])
  const clip={left:Math.min(...U)-pad,right:Math.max(...U)+pad,top:Math.min(...V)-pad,bottom:Math.max(...V)+pad}
  const field=detailSupport(p,q,obj,2,clip),wide=detailSupport(p,q,obj,3,clip)
  if(field.quiet<350||field.background<.20||wide.quiet<240||wide.background<.27||
    !supportsGrid(p,q,obj,guard,field))return
  const avg=a=>Math.round(a.reduce((s,v)=>s+v,0)/a.length)
  const u=avg(xs),v=avg(ys)
  const area=[[-15,-15],[16,-15],[16,16],[-15,16]].map(([i,j])=>norm(p,u+i,v+j))
  const core=detailSupport(p,q,{...obj,areaA:area})
  if(core.n<890||core.levels<.95||core.detail<.90||regularDots(p)||regularDots(q))return
  const sign=fit.flip?-1:1
  const anchors=blocks.filter((_,i)=>i%3===0).map(({x,y})=>[...norm(p,x,y),...norm(q,...mapPoint(m,x,y))])
  return {first:p,match:{...obj,method:'fragment',support:'filaments',compact:true,full:false,
    angle:Math.atan2(sign*m[1],sign*m[0])*180/Math.PI,mirror:fit.flip,
    areaB:bounds.map(a=>norm(q,...mapPoint(m,...a))),anchors,points:blocks.length,outerTiles:outside.length}}
}

// A shared symbol or contour can dominate an unmasked fit on unrelated
// fields. Only veto when both radii have ample samples between strokes and
// neither shows residual agreement. No absolute brightness or ink colour.
export function uncorroboratedContours(p,q,m){
  const a=detailSupport(p,q,m)
  if(a.quiet<320||a.quiet<.30*a.n||a.background>=.13)return false
  const b=detailSupport(p,q,m,3)
  return b.quiet>=200&&b.background<.13
}
