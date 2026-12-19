import {regularDots} from './regions.js'
// Verify subtle shared detail after alignment. Two unrelated smooth bands
// may have almost identical brightness profiles and very high raw NCC.
// Their fine spatial residuals usually differ, especially away from edges.
import {corr,mapPoint,patch,spread,fit,normalMatrix,medianScore} from './registration.js'

function sample(p,x,y){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,k=i+p.w*j,g=p.gray
  return (1-v)*((1-u)*g[k]+u*g[k+1])+v*((1-u)*g[k+p.w]+u*g[k+p.w+1])
}
const values=()=>({n:0,a:0,b:0,aa:0,bb:0,ab:0})
function add(v,a,b){
  v.n++;v.a+=a;v.b+=b;v.aa+=a*a;v.bb+=b*b;v.ab+=a*b
}
function score({n,a,b,aa,bb,ab}){
  if(n<80||Math.min(aa/n-(a/n)**2,bb/n-(b/n)**2)<.10)return 0
  return corr(n,a,b,aa,bb,ab)
}
function bounds(p,area,r=0){
  return [Math.max(r,Math.round(p.w*area[0][0])),Math.max(r,Math.round(p.h*area[0][1])),
    Math.min(p.w-r,Math.round(p.w*area[2][0])),Math.min(p.h-r,Math.round(p.h*area[2][1]))]
}
export function detailSupport(p,q,out,r=2,clip=null){
  const {matrix:m,areaA}=out
  const [x0,y0,x1,y1]=bounds(p,areaA,r)
  const pad=Math.ceil(r*out.scale),step=clip?1:Math.max(1,Math.ceil(Math.sqrt((x1-x0)*(y1-y0)/5200)))
  const all=values(),soft=values(),levels=values()
  for(let y=y0;y<y1;y+=step)for(let x=x0;x<x1;x+=step){
    const u=m[0]*x+m[2]*y+m[4],v=m[1]*x+m[3]*y+m[5]
    if(u<pad||v<pad||u>=q.w-pad-1||v>=q.h-pad-1)continue
    if(clip&&(u<clip.left||u>clip.right||v<clip.top||v>clip.bottom))continue
    const k=p.w*y+x,g=p.gray,l=g[k],t=sample(q,u,v)
    const a=l-(g[k-r]+g[k+r]+g[k-p.w*r]+g[k+p.w*r])*.25
    const b=t-(sample(q,u-r*m[0],v-r*m[1])+sample(q,u+r*m[0],v+r*m[1])
      +sample(q,u-r*m[2],v-r*m[3])+sample(q,u+r*m[2],v+r*m[3]))*.25
    add(all,a,b);add(levels,l,t)
    if(Math.abs(b)<=10&&Math.max(Math.abs(l-g[k-r]),Math.abs(l-g[k+r]),
      Math.abs(l-g[k-p.w*r]),Math.abs(l-g[k+p.w*r]))<=10)add(soft,a,b)
  }
  return {levels:score(levels),detail:score(all),background:score(soft),n:all.n,quiet:soft.n}
}
// Do not let shared labels dominate an apparent full-frame transform.
// Revisit narrow edge strips with an extra plateau check: JPEG ringing
// around a common label can agree across otherwise distinct images.
function edgeStrip(p,out){
  const [x0,y0,x1,y1]=bounds(p,out.areaA,1)
  if(!((x1-x0<.16*p.w&&(x0<.03*p.w||x1>.97*p.w))||
       (y1-y0<.16*p.h&&(y0<.03*p.h||y1>.97*p.h))))return false
  let flat=0,n=0
  const g=p.gray
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const k=y*p.w+x
    n++
    if(Math.abs(g[k]-g[k-1])<=1&&Math.abs(g[k]-g[k-p.w])<=1)flat++
  }
  return flat>.38*n
}
function hasPlateau(p){
  const hist=new Uint32Array(256)
  for(let i=0;i<p.gray.length;i+=7)hist[p.gray[i]]++
  return Math.max(...hist)>.48*Math.ceil(p.gray.length/7)
}
export function independent(p,q,out){
  if(!out||out.compact)return out
  const v=detailSupport(p,q,out)
  // In a smooth field without any ink edges, strong sensor noise may
  // mask residual agreement even if broad changes agree across the ROI.
  // Only restore the already verified alignment for a continuous field.
  if(v.quiet>.97*v.n&&v.levels>.82&&!edgeStrip(p,out))return out
  if((!out.full||!hasPlateau(p))&&v.quiet>.54*v.n&&(v.background<.13||edgeStrip(p,out)))return
  return out
}
export function confirmsTexture(p,q,out){
  if(out.full||out.correlation<.92||edgeStrip(p,out)||hasPlateau(p)||hasPlateau(q))return
  const v=detailSupport(p,q,out)
  if(v.quiet>.40*v.n&&v.background>.33&&v.detail>.38)return {...out,fineTexture:true}
}
export function supportsGrid(p,q,out,guard,v=detailSupport(p,q,out)){
  // Regular arrays can align by an unrelated whole number of cells.
  // Insist on fine evidence in addition to the repeated outlines.
  if(v.background<.18&&(v.detail<.78||v.levels<.86)&&regularDots(p)&&regularDots(q))return false
  // A dense texture may have very few low-gradient pixels. Require
  // corroboration from the full field or the low-gradient samples.
  if(guard&&(edgeStrip(p,out)||v.quiet>.32*v.n&&v.background<.13))return false
  if(v.quiet>.54*v.n)return (v.background>.21&&out.correlation>.92)||!guard&&v.detail>.88
  return v.detail>=.47||v.background>=.24
}

// On mostly uniform fields a few small, smoothly graded peaks can be
// mistaken for text. Detect compact components in either polarity without
// relying on filenames, colour names, absolute brightness or known ROIs.
function components(p){
  const {gray:g,w,h}=p,hist=new Uint32Array(256)
  let peak=0,n=0
  for(let i=0;i<g.length;i+=3){n++;if(++hist[g[i]]>hist[peak])peak=g[i]}
  let near=0
  for(let i=Math.max(0,peak-7);i<=Math.min(255,peak+7);i++)near+=hist[i]
  if(near<.62*n)return []
  const mask=new Int8Array(g.length),queue=new Int32Array(g.length),spots=[]
  for(let i=0;i<g.length;i++)mask[i]=g[i]>peak+14?1:g[i]<peak-14?-1:0
  for(let start=0;start<mask.length;start++){
    const sign=mask[start]
    if(!sign)continue
    let size=1,x0=w,y0=h,x1=0,y1=0,max=0,total=0,sx=0,sy=0
    queue[0]=start;mask[start]=0
    for(let j=0;j<size;j++){
      const k=queue[j],x=k%w,y=(k-x)/w,v=sign*(g[k]-peak)
      total+=v;sx+=v*x;sy+=v*y;max=Math.max(max,v)
      x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)
      if(x>0&&mask[k-1]===sign){mask[k-1]=0;queue[size++]=k-1}
      if(x+1<w&&mask[k+1]===sign){mask[k+1]=0;queue[size++]=k+1}
      if(mask[k-w]===sign){mask[k-w]=0;queue[size++]=k-w}
      if(mask[k+w]===sign){mask[k+w]=0;queue[size++]=k+w}
    }
    const dx=x1-x0+1,dy=y1-y0+1
    if(size<7||size>900||max<30||Math.max(dx,dy)>2.5*Math.min(dx,dy)||
      size<.42*dx*dy||x0<2||y0<2||x1>=w-2||y1>=h-2)continue
    let middle=0,solid=0,edge=0,rough=0
    for(let j=0;j<size;j++){
      const k=queue[j],v=sign*(g[k]-peak)
      const dx=g[k]-g[k-1],dr=g[k]-g[k+1],dy=g[k]-g[k-w],du=g[k]-g[k+w]
      edge=Math.max(edge,Math.abs(dx),Math.abs(dr),Math.abs(dy),Math.abs(du))
      rough+=Math.abs(dx+dr+dy+du)
      if(v>.23*max&&v<.74*max)middle++
      if(v>.88*max)solid++
    }
    // Suppress flat dots, glyph strokes, solid rectangles and scale bars.
    if(middle<size*.19||solid>size*.52||edge>.72*max||rough>.86*total)continue
    spots.push({x:sx/total,y:sy/total,sign,max,size})
    if(spots.length>1500)return []
  }
  return spots
}

export function sparseVerifier(cache=new WeakMap()){
  const points=p=>{
    if(!cache.has(p))cache.set(p,components(p))
    return cache.get(p)
  }
  return function confirm(p,q,out){
    if(out.full||out.correlation<.88)return
    const a=points(p)
    if(a.length<3)return
    const b=points(q)
    if(b.length<3)return
    const [x0,y0,x1,y1]=bounds(p,out.areaA)
    const aligned=[],used=new Set(),s=out.scale
    for(const t of a){
      if(t.x<x0||t.y<y0||t.x>x1||t.y>y1)continue
      const [u,v]=mapPoint(out.matrix,t.x,t.y)
      if(p===q&&Math.hypot(u-t.x,v-t.y)<26)continue
      const other=b.find(b=>b.sign===t.sign&&Math.abs(b.x-u)<2.6&&Math.abs(b.y-v)<2.6&&
        Math.hypot(b.x-u,b.y-v)<2.6&&b.size/(t.size*s*s)>.4&&b.size/(t.size*s*s)<2.4&&!used.has(b))
      if(!other||patch(p,q,out.matrix,Math.round(t.x),Math.round(t.y),10,1)<.85)continue
      aligned.push(t);used.add(other)
    }
    if(aligned.length<3||spread(aligned)<24)return
    const v=detailSupport(p,q,out)
    // A few isolated peaks also need statistically shared fine texture.
    // For a noisy field permit more peaks with distinct amplitudes.
    const range=Math.max(...aligned.map(t=>t.max))-Math.min(...aligned.map(t=>t.max))
    if(v.detail<.48||!(v.background>.20||aligned.length>=5&&range>=35&&v.background>.11))return
    return {...out,signalPoints:aligned.length}
  }
}

// Compact spot fields can be underconstrained by corners. Fit the
// component centroids, then recheck position, shape, intensity change,
// spread, and residual texture independently of the proposal.
export function spotMatcher(cache=new WeakMap()){
  const get=p=>{
    if(!cache.has(p))cache.set(p,components(p))
    return cache.get(p)
  }
  return (p,q,model,cx,cy,mirror,self)=>{
    const a=get(p)
    if(a.length<4)return
    const b=get(q)
    if(b.length<4)return
    let m=model,aligned=[]
    for(const tolerance of [5.5,2.5,1.8]){
      const s2=m[0]**2+m[1]**2,used=new Set()
      aligned=[]
      for(const t of a){
        if(Math.abs(cx-t.x)>145||Math.abs(cy-t.y)>145)continue
        const [u,v]=mapPoint(m,t.x,t.y)
        if(self&&Math.hypot(u-t.x,v-t.y)<28)continue
        let best=tolerance**2,other
        for(const z of b){
          const dx=z.x-u,dy=z.y-v
          if(dx*dx+dy*dy>=best||z.sign!==t.sign||used.has(z))continue
          const ratio=z.size/(t.size*s2)
          if(ratio<.48||ratio>2.1||z.max/t.max<.5||z.max/t.max>1.8)continue
          best=dx*dx+dy*dy;other=z
        }
        if(!other)continue
        used.add(other)
        aligned.push({x:mirror?p.w-1-t.x:t.x,y:t.y,u:other.x,v:other.y,t})
      }
      if(aligned.length<4||spread(aligned)<24)return
      const fitSpots=fit(aligned)
      if(!fitSpots)return
      m=normalMatrix(fitSpots,mirror,p.w)
    }
    const scale=Math.hypot(m[0],m[1]),sign=mirror?-1:1
    const angle=Math.atan2(m[1]*sign,m[0]*sign)*180/Math.PI
    const verified=[]
    for(const {t} of aligned){
      const x=Math.round(t.x),y=Math.round(t.y)
      const score=patch(p,q,m,x,y,10,1)
      if(score>=.90)verified.push({x,y,score,max:t.max})
    }
    if(verified.length<4||verified.length<.72*aligned.length||spread(verified)<24)return
    const correlation=medianScore(verified)
    if(correlation<.95)return
    const xs=verified.map(t=>t.x),ys=verified.map(t=>t.y)
    const x0=Math.max(0,Math.min(...xs)-9),x1=Math.min(p.w,Math.max(...xs)+9)
    const y0=Math.max(0,Math.min(...ys)-9),y1=Math.min(p.h,Math.max(...ys)+9)
    const rect=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
    const unit=(x,d)=>Math.min(1,Math.max(0,x/d))
    const target=(x,y)=>{
      const [u,v]=mapPoint(m,x,y)
      return [unit(u,q.w),unit(v,q.h)]
    }
    const out={matrix:m,angle,scale,mirror,full:false,correlation,points:verified.length,method:'spots',
      areaA:rect.map(([x,y])=>[x/p.w,y/p.h]),areaB:rect.map(pt=>target(...pt)),
      anchors:verified.slice(0,20).map(({x,y})=>[x/p.w,y/p.h,...target(x,y)])}
    const v=detailSupport(p,q,out),levels=verified.map(t=>t.max)
    const varied=Math.max(...levels)-Math.min(...levels)>30
    if(v.detail>.53&&(v.background>.19||verified.length>=6&&varied&&v.background>.06))return out
  }
}
