// Work in preview pixels. A similarity maps a (possibly reflected) source
// into the target. No raw pixel data is ever put into a finding.
const sq=x=>x*x
export function corr(n,x,y,xx,yy,xy) {
  const den=(n*xx-x*x)*(n*yy-y*y)
  return den>1e-8?(n*xy-x*y)/Math.sqrt(den):0
}
// Each score here belongs to one distinct, verified location. Include
// both middle values for an even sample size, prior to display rounding.
export function medianScore(verified){
  const scores=verified.map(pt=>pt.score).sort((a,b)=>a-b),i=scores.length>>1
  return scores.length%2?scores[i]:(scores[i-1]+scores[i])/2
}
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
const at=(p,x,y)=>p.gray[y*p.w+x]
export function thumb(p,n=48) {
  const out=new Float32Array(n*n)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let s=0
    for(let j=0;j<4;j++)for(let i=0;i<4;i++) s+=at(p,Math.floor((x+(i+.5)/4)*p.w/n),Math.floor((y+(j+.5)/4)*p.h/n))
    out[y*n+x]=s/16
  }
  return out
}
export function normalMatrix(m,f,w) {
  const {a,b,x,y}=m
  return f?[-a,-b,-b,a,x+a*(w-1),y+b*(w-1)]:[a,b,-b,a,x,y]
}
export function mapPoint(m,x,y) {return [m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]]}
const whole=[[0,0],[1,0],[1,1],[0,1]]
export function fullMatch(p,q,flip,rot,similarity=1) {
  const w=p.w,h=p.h,W=q.w,H=q.h
  const m=[[W/w,0,0,H/h,0,0],[0,H/w,-W/h,0,W,0],[-W/w,0,0,-H/h,W,H],[0,-H/w,W/h,0,0,H]][rot]
  if(flip){m[4]+=m[0]*w;m[5]+=m[1]*w;m[0]*=-1;m[1]*=-1}
  return {matrix:m,angle:rot===3?-90:rot*90,scale:Math.hypot(m[0],m[1]),mirror:flip,correlation:similarity,
    areaA:whole,areaB:whole,full:true,points:0}
}
export function globalCompare(p,q,mirrors=true){
  const n=Math.sqrt(p.thumb.length), N=n*n
  let best
  const b=q.thumb
  const orientation=new Float32Array(N)
  for(let f=0;f<=(mirrors?1:0);f++)for(let rot=0;rot<4;rot++){
    const ratio=(rot%2?p.h/p.w:p.w/p.h)/(q.w/q.h)
    if(ratio<.75||ratio>1.333)continue
    let x=0,y=0,xx=0,yy=0,xy=0,dx=0,dy=0,dxy=0
    for(let j=0;j<n;j++) for(let i=0;i<n;i++){
      const u=f?n-1-i:i
      const target=rot===0?j*n+u:rot===1?u*n+(n-1-j):rot===2?(n-1-j)*n+(n-1-u):(n-1-u)*n+j
      const s=p.thumb[j*n+i], t=b[target]
      orientation[target]=s
      x+=s;y+=t;xx+=s*s;yy+=t*t;xy+=s*t
    }
    const c=corr(N,x,y,xx,yy,xy)
    if(c<.976||c<=(best?.correlation||0))continue
    for(let i=n+1;i<N;i++) {
      if(i%n===0)continue
      for(const step of [1,n]){
        const s=orientation[i]-orientation[i-step],t=b[i]-b[i-step]
        dx+=s*s;dy+=t*t;dxy+=s*t
      }
    }
    if(dx>0&&dy>0&&dxy/Math.sqrt(dx*dy)>.91) best=fullMatch(p,q,!!f,rot,c)
  }
  return best
}
export function fit(points) {
  let x=0,y=0,u=0,v=0
  const n=points.length
  for(const p of points){x+=p.x;y+=p.y;u+=p.u;v+=p.v}
  x/=n;y/=n;u/=n;v/=n
  let d=0,a=0,b=0
  for(const p of points){
    const X=p.x-x,Y=p.y-y,U=p.u-u,V=p.v-v
    a+=X*U+Y*V;b+=X*V-Y*U;d+=X*X+Y*Y
  }
  if(d<18)return
  a/=d;b/=d
  const s=a*a+b*b
  if(s<.04||s>25)return
  return {a,b,x:u-a*x+b*y,y:v-b*x-a*y}
}
const error=(m,p)=>sq(m.a*p.x-m.b*p.y+m.x-p.u)+sq(m.b*p.x+m.a*p.y+m.y-p.v)
function consensus(points,tolerance) {
  const n=points.length, limit=tolerance**2
  let best=[],seed=417
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n}
  const attempt=(i,j)=>{
    if(i===j)return
    const model=fit([points[i],points[j]])
    if(!model)return
    const good=points.filter(p=>error(model,p)<limit)
    if(good.length>best.length)best=good
  }
  if(n<37){for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)attempt(i,j)}
  else for(let k=0;k<650&&best.length<.87*n;k++)attempt(random(),random())
  if(best.length<5)return
  let model
  for(const mult of [1,.81,.64]){
    model=fit(best)
    if(!model)return
    best=points.filter(p=>error(model,p)<limit*mult)
    if(best.length<5)return
  }
  return {model,good:best}
}
// Photometric check around each match. Bilinear sampling tolerates JPEG
// compression, resampling and a linear brightness adjustment.
export function patch(p,q,m,x,y,r=11,step=2,countOneSided=false){
  let n=0,s=0,t=0,ss=0,tt=0,st=0
  // Keep the inner loop on typed arrays. Preserve sample order and the
  // original arithmetic even for border pixels and reflected matrices.
  const w=p.w,h=p.h,k=q.w,rx=k-1,ry=q.h-1,src=p.gray,dst=q.gray
  const a0=m[0],b0=m[1],a1=m[2],b1=m[3],tx=m[4],ty=m[5]
  for(let j=y-r;j<=y+r;j+=step){
    if(j<0||j>=h)continue
    const row=j*w,ax=a1*j,by=b1*j
    for(let i=x-r;i<=x+r;i+=step){
      if(i<0||i>=w)continue
      const u=a0*i+ax+tx,v=b0*i+by+ty
      if(u<0||v<0||u>=rx||v>=ry)continue
      const u0=Math.floor(u),v0=Math.floor(v),du=u-u0,dv=v-v0,l=v0*k+u0
      const a=src[row+i],b=(1-dv)*((1-du)*dst[l]+du*dst[l+1])+dv*((1-du)*dst[l+k]+du*dst[l+k+1])
      s+=a;t+=b;ss+=a*a;tt+=b*b;st+=a*b;n++
    }
  }
  if(n<36)return null
  const a=ss/n-sq(s/n),b=tt/n-sq(t/n)
  if(countOneSided){
    if(Math.max(a,b)<55)return null
    if(Math.min(a,b)<12)return 0
  }else {
    // Relax the variance floor only on genuinely low dynamic-range
    // frames. Keep the original pixels and the existing correlation,
    // spatial and area requirements. A constant patch has no evidence.
    const minimum=p.weakField&&q.weakField?1.5:12
    if(a<minimum||b<minimum)return null
  }
  return corr(n,s,t,ss,tt,st)
}
export function spread(matches){
  let x=0,y=0,xx=0,xy=0,yy=0
  for(const p of matches){x+=p.x;y+=p.y;xx+=p.x*p.x;yy+=p.y*p.y;xy+=p.x*p.y}
  const n=matches.length
  xx=xx/n-sq(x/n);yy=yy/n-sq(y/n);xy=xy/n-(x/n)*(y/n)
  return (xx*yy-xy*xy)/(xx+yy||1)
}
const norm=(bounds,p)=>bounds.map(([x,y])=>[clamp(x/p.w,0,1),clamp(y/p.h,0,1)])
export function localCompare(p,q,matches,mirror=false,self=false,guard=null){
  const min=self?10:7
  if(matches.length<min)return
  const tolerance=3.3+Math.max(q.w,q.h)*.0017
  let candidates=matches
  for(let attempt=0;attempt<3&&candidates.length>=min;attempt++){
    const solution=consensus(candidates,tolerance)
    if(!solution||solution.good.length<min)return
    const {model,good}=solution
    candidates=candidates.filter(x=>error(model,x)>tolerance*tolerance)
    if(spread(good)<19)continue
    const m=normalMatrix(model,mirror,p.w),scale=Math.hypot(model.a,model.b)
    const used=new Set(),verified=[]
    for(const pt of good){
      const x=Math.round(mirror?p.w-1-pt.x:pt.x),y=Math.round(pt.y)
      const key=Math.round(x/7)+'/'+Math.round(y/7)
      if(used.has(key))continue
      const score=patch(p,q,m,x,y,Math.round(clamp(12/Math.sqrt(scale),9,20)))
      if(score!==null&&score>=.70&&(!guard||guard.supports(p,q,m,x,y))){verified.push({x,y,score});used.add(key)}
    }
    if(verified.length<(self?8:6)||spread(verified)<19)continue
    const med=medianScore(verified)
    if(med<(self?.88:.82))continue
    const xs=verified.map(x=>x.x),ys=verified.map(x=>x.y)
    const x0=Math.max(0,Math.min(...xs)-13),y0=Math.max(0,Math.min(...ys)-13)
    const x1=Math.min(p.w,Math.max(...xs)+13),y1=Math.min(p.h,Math.max(...ys)+13)
    const w=x1-x0,h=y1-y0
    if(w*h<1600||Math.min(w,h)<32)continue
    // Verify the neighbourhood independently of the fitted keypoints.
    let goodArea=0,tested=0
    for(let j=0;j<10;j++)for(let i=0;i<10;i++){
      const x=Math.round(x0+w*(i+.5)/10),y=Math.round(y0+h*(j+.5)/10)
      const c=patch(p,q,m,x,y)
      if(c!==null){tested++; if(c>.74)goodArea++}
    }
    if(goodArea<5||goodArea/Math.max(tested,1)<(self?.42:.28))continue
    // In a sparse plot a repeated tick/label along one edge can have dozens
    // of good ORB points. Restrict this guard to small border strips on a
    // predominantly white, nearly flat background.
    if(!guard&&w*h<.065*p.w*p.h && Math.abs(model.b)<.06 &&
      (y0>.74*p.h||y1<.26*p.h||x1<.20*p.w||x0>.80*p.w)){
      let white=0,n=0
      for(let y=0;y<p.h;y+=5)for(let x=0;x<p.w;x+=5){n++;if(at(p,x,y)>248)white++}
      if(white/n>.60)continue
    }
    const bounds=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
    const areaA=norm(bounds,p), areaB=norm(bounds.map(([x,y])=>mapPoint(m,x,y)),q)
    const angle=Math.atan2(model.b,model.a)*180/Math.PI
    const corners=whole.map(([x,y])=>mapPoint(m,x*p.w,y*p.h))
    const full=!guard&&!self&&corners.every(([x,y])=>Math.abs(Math.min(Math.abs(x),Math.abs(x-q.w)))<q.w*.045&&Math.min(Math.abs(y),Math.abs(y-q.h))<q.h*.045)
    return {matrix:m,angle,scale,mirror,correlation:med,points:verified.length,full,areaA:full?whole:areaA,areaB:full?whole:areaB,
      anchors:verified.slice(0,20).map(({x,y})=>[x/p.w,y/p.h,...norm([mapPoint(m,x,y)],q)[0]])}
  }
}
