// A second search for small, textured inserts. The short-baseline candidate
// matches merely propose a transform. A separate sampling grid supplies the
// evidence, so an isolated corresponding keypoint cannot trigger a report.
import {fit,mapPoint,normalMatrix,patch,spread,medianScore} from './registration.js'
import {supportsGrid,detailSupport} from './signal.js'
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const norm=(p,x,y)=>[clamp(x/p.w,0,1),clamp(y/p.h,0,1)]
const similar=(pt,model,scale)=>{
  const ratio=scale/pt.zoom
  return ratio>.69&&ratio<1.45&&(Math.cos(pt.turn)*model.a+Math.sin(pt.turn)*model.b)>.88*scale
}
function containsDetail(p,x,y){
  // White margins, gridlines and high-contrast black glyphs are a common
  // source of false positives. Require variegated structure in both axes.
  const g=p.gray
  let n=0,a=0,b=0,shade=0
  for(let j=y-18;j<=y+18;j+=2)for(let i=x-18;i<=x+18;i+=2){
    if(j<1||i<1||i>=p.w||j>=p.h)continue
    const k=p.w*j+i,v=g[k]
    n++
    if(Math.abs(v-g[k-1])>6)a++
    if(Math.abs(v-g[k-p.w])>6)b++
    if(v>10&&v<243)shade++
  }
  return n>=180&&shade/n>.39&&Math.min(a,b)/n>.085
}
export function refine(p,q,m,cx,cy,radius=18){
  let best=patch(p,q,m,cx,cy,radius,2)||0
  if(best<.48)return
  // Refine translation as well as the two coefficients of a similarity
  // around the proposed centre. Preserve any initial reflection.
  const sign=m[0]*m[3]-m[1]*m[2]<0?-1:1
  const k=Math.hypot(m[0],m[1])
  for(const step of [.8,.4,.18]){
    for(let t=0;t<4;t++){
      const [u,v]=mapPoint(m,cx,cy),a=m[0],b=m[1]
      for(const offset of [step,-step]){
        const A=a+(t===0?offset*k/(radius-4):0),B=b+(t===1?offset*k/(radius-4):0)
        const C=-sign*B,D=sign*A
        const z=[A,B,C,D,u-A*cx-C*cy+(t===2?offset:0),v-B*cx-D*cy+(t===3?offset:0)]
        const s=patch(p,q,z,cx,cy,radius,2)
        if(s>best){best=s;m=z}
      }
    }
  }
  if(best>=.78)return m
}
export function inverseMatrix([a,b,c,d,x,y]){
  const det=a*d-b*c
  return [d/det,-b/det,-c/det,a/det,(c*y-d*x)/det,(b*x-a*y)/det]
}
export function grid(p,q,m,cx,cy,mirror,self,guard,dense=false){
  const scale=Math.hypot(m[0],m[1])
  const spacing=clamp(Math.round(9/Math.sqrt(scale)),7,14)
  const step=dense?Math.max(7,Math.round(.8*spacing)):spacing
  const reach=(dense?4:3)*step
  // For downsampled fine structures, avoid upsampling the smaller image
  // a second time. Keep the same source-grid spacing and mask decisions.
  const inv=dense&&scale<1?inverseMatrix(m):null
  const radius=Math.max(4,Math.round(step*scale))
  let count=0
  const verify=[]
  for(let y=cy-reach;y<=cy+reach;y+=step)for(let x=cx-reach;x<=cx+reach;x+=step){
    const [u,v]=mapPoint(m,x,y)
    if(x<step||y<step||x>=p.w-step||y>=p.h-step||
       u<step*scale||v<step*scale||u>=q.w-step*scale||v>=q.h-step*scale)continue
    if(self&&Math.hypot(x-u,y-v)<26)continue
    const score=inv?patch(q,p,inv,Math.round(u),Math.round(v),radius,1):patch(p,q,m,x,y,step,1)
    if(score===null)continue
    count++
    if(score>(self?.87:.79)&&(!guard||guard.supports(p,q,m,x,y)))verify.push({x,y,score})
  }
  if(verify.length<(self?19:12)||verify.length<.29*count||spread(verify)<.36*step*step)return
  const correlation=medianScore(verify)
  if(correlation<(self?.94:.895))return
  const xs=verify.map(v=>v.x),ys=verify.map(v=>v.y)
  const x0=Math.min(...xs)-step,y0=Math.min(...ys)-step,x1=Math.max(...xs)+step,y1=Math.max(...ys)+step
  if(Math.min(x1-x0,y1-y0)<4*step)return
  const bounds=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
  const angle=Math.atan2(m[1]*(mirror?-1:1),m[0]*(mirror?-1:1))*180/Math.PI
  return {matrix:m,mirror,scale,angle,points:verify.length,correlation,full:false,compact:true,
    areaA:bounds.map(pt=>norm(p,...pt)),areaB:bounds.map(pt=>norm(q,...mapPoint(m,...pt))),
    anchors:verify.filter((_,i)=>i%3===0).map(({x,y})=>[...norm(p,x,y),...norm(q,...mapPoint(m,x,y))])}
}

export function compactCompare(p,q,pairs,mirror=false,self=false,guard=null){
  const n=Math.min(pairs.length,150)
  // Neighbours from a repeated texture alone can vote for a wrong pose.
  // Check the descriptor orientation and size at both ends of a baseline.
  let tries=0
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    const a=pairs[i],b=pairs[j],span=(a.x-b.x)**2+(a.y-b.y)**2
    if(span<9**2||span>120**2)continue
    const model=fit([a,b])
    if(!model)continue
    const scale=Math.hypot(model.a,model.b)
    if(scale<.39||scale>2.5||!similar(a,model,scale)||!similar(b,model,scale))continue
    const m=normalMatrix(model,mirror,p.w)
    const x=Math.round(mirror?p.w-1-(a.x+b.x)/2:(a.x+b.x)/2),y=Math.round((a.y+b.y)/2)
    const [u,v]=mapPoint(m,x,y)
    if(self&&Math.hypot(x-u,y-v)<32)continue
    if(patch(p,q,m,x,y,13,2)<.61||!containsDetail(p,x,y)||!containsDetail(q,Math.round(u),Math.round(v)))continue
    if(++tries>48)return
    const optimized=refine(p,q,m,x,y)
    if(!optimized)continue
    const out=grid(p,q,optimized,x,y,mirror,self,guard)
    if(out&&supportsGrid(p,q,out,guard))return out
  }
}

// Small votes from the ordinary detector are independent of fine ORB's
// scale-space choices. Never report them without a verified sampling grid.
export function smallGrid(p,q,{x,y,m},mirror,self){
  const model=refine(p,q,m,x,y)||m
  const result=grid(p,q,model,x,y,mirror,self,null)
  if(!result||result.correlation<.93)return
  return result
}
// Smooth fields with added sensor noise can agree in middle-scale
// structure while the finest residuals have been replaced. Optimise
// across a wider neighbourhood, then require both kinds of evidence
// from the raw image: grid support and curvature over a larger radius.
export function smoothGrid(p,q,model,mirror,self,guard){
  if(model.count<4||p.plane===p.gray||q.plane===q.gray)return
  const {x,y,m}=model
  const initial=patch(p,q,m,x,y,26,2)
  if(initial===null||initial<.86)return
  const aligned=refine(p,q,m,x,y,26)
  if(!aligned)return
  const out=grid(p,q,aligned,x,y,mirror,self,guard)
  if(!out||out.points<27||out.correlation<.90)return
  const fine=detailSupport(p,q,out)
  if(fine.quiet<.97*fine.n||fine.levels<.82)return
  if(detailSupport(p,q,out,9).detail<.60)return
  return {...out,method:'smooth'}
}

// A short baseline of just a few verified correspondences can make the
// reported rotation imprecise. Refine only an already accepted local match.
// No missing candidate can turn into an alert here. Every original anchor
// must pass again, as well as a larger window outside the fitting patch.
export function polishLocal(p,q,m,guard){
  if(m.full||m.compact||m.method||m.points>10||m.points<6||m.correlation>=.96||
    m.signalPoints||m.fineTexture||m.anchors?.length!==m.points)return m
  const [[x0,y0],,[x1,y1]]=m.areaA
  const w=(x1-x0)*p.w,h=(y1-y0)*p.h
  if(w*h>.08*p.w*p.h||Math.min(w,h)<36)return m
  const x=Math.round((x0+x1)*p.w/2),y=Math.round((y0+y1)*p.h/2)
  const mat=refine(p,q,m.matrix,x,y,18)
  if(!mat)return m
  const center=mapPoint(m.matrix,x,y),next=mapPoint(mat,x,y)
  const scale=Math.hypot(mat[0],mat[1]),sign=m.mirror?-1:1
  const angle=Math.atan2(sign*mat[1],sign*mat[0])*180/Math.PI
  if(Math.hypot(next[0]-center[0],next[1]-center[1])>2||
    Math.abs(scale/m.scale-1)>.08||Math.abs((angle-m.angle+540)%360-180)>6)return m
  const before=patch(p,q,m.matrix,x,y,27,1),after=patch(p,q,mat,x,y,27,1)
  if(before===null||after===null||after<.87||after-before<.025)return m
  const scores=[],anchors=[]
  for(const [i,j] of m.anchors){
    const a=Math.round(i*p.w),b=Math.round(j*p.h)
    const score=patch(p,q,mat,a,b,Math.round(clamp(12/Math.sqrt(scale),9,20)))
    if(score===null||score<.70||guard&&!guard.supports(p,q,mat,a,b))return m
    anchors.push([i,j,...norm(q,...mapPoint(mat,a,b))])
    scores.push({score})
  }
  const correlation=medianScore(scores)
  if(correlation<m.correlation+.02||correlation<.93)return m
  const areaB=m.areaA.map(([a,b])=>norm(q,...mapPoint(mat,a*p.w,b*p.h)))
  return {...m,angle,scale,matrix:mat,correlation,areaB,anchors,refined:true}
}

export function recenter(p,q,m,x,y,reach=27){
  // A descriptor near the crop boundary includes unrelated pixels on one
  // side. Move towards coherent texture, never toward an expected ROI.
  let n=0,sum=0,u=0,v=0
  for(let j=-reach;j<=reach;j+=9)for(let i=-reach;i<=reach;i+=9){
    const s=patch(p,q,m,x+i,y+j,8,2)
    if(s===null||s<.70)continue
    n++;sum+=s;u+=s*i;v+=s*j
  }
  if(n>=(reach===27?9:36))return [x+Math.round(u/sum),y+Math.round(v/sum)]
}
