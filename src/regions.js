import {fit,normalMatrix,patch} from './registration.js'
// Contrast-adaptive centroids of compact components. The binary mask is
// used for posing candidates only, never as evidence of overlap.
function objects(p){
  const {w,h,gray:g}=p,hist=new Uint32Array(256)
  let n=0,sum=0
  for(let i=0;i<g.length;i+=3){hist[g[i]]++;sum+=g[i];n++}
  // Use the largest between-class variance to estimate the two gray levels.
  let score=0,t=0,m=0,s=0,bg=0,fg=0,light=true
  for(let v=0;v<255;v++){
    m+=hist[v];s+=v*hist[v]
    if(!m||m===n)continue
    const a=s/m,b=(sum-s)/(n-m),val=m*(n-m)*(b-a)**2
    if(val>score){
      score=val;t=v;light=m>n/2;bg=light?a:b;fg=light?b:a
    }
  }
  // Skip nearly flat backgrounds and weak foreground/background contrast.
  if(Math.max(...hist)>.20*n||Math.abs(fg-bg)<50)return []
  const sign=light?1:-1,threshold=bg+.65*(t-bg)
  const seen=new Uint8Array(g.length),queue=new Int32Array(g.length)
  const out=[]
  for(let i=0;i<g.length;i++){
    if(seen[i]||(g[i]-threshold)*sign<=0)continue
    let left=w,top=h,right=0,bottom=0,peak=0,brightness=0,X=0,Y=0,length=1
    queue[0]=i;seen[i]=1
    for(let j=0;j<length;j++){
      const pos=queue[j],x=pos%w,y=(pos-x)/w,v=light?g[pos]:255-g[pos]
      if(x<left)left=x;if(x>right)right=x
      if(y<top)top=y;if(y>bottom)bottom=y
      peak=Math.max(peak,v);brightness+=v;X+=x*v;Y+=y*v
      for(let k=0;k<4;k++){
        if(k===0&&x===w-1||k===1&&!x)continue
        const l=pos+(k===0?1:k===1?-1:k===2?w:-w)
        if(l<0||l>=g.length||seen[l]||(g[l]-threshold)*sign<=0)continue
        seen[l]=1;queue[length++]=l
      }
    }
    const dx=right-left+1,dy=bottom-top+1
    if(length<7||length>760||dx>1.9*dy||dy>1.9*dx||length<.42*dx*dy||!left||!top||right>=w-1||bottom>=h-1)continue
    out.push({x:X/brightness,y:Y/brightness,n:length,level:brightness/length,light})
  }
  return out.sort((a,b)=>b.n-a.n).slice(0,640)
}
const d2=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2
// For each large component, express two neighbours as a triangle in
// units of the first edge. The signed height distinguishes reflections.
function triangles(pts,d){
  if(pts.length<16)return []
  const result=[]
  const nearby=pts.length>=48?(d.nearby=new Uint16Array(pts.length*8)):null
  for(let i=0;i<pts.length;i++){
    const a=pts[i]
    if(a.n<17)break
    const close=[]
    for(let j=i+1;j<pts.length;j++){
      const b=pts[j],r=d2(a,b)
      if(r>=7**2&&r<=76**2)close.push({b,r,index:j})
    }
    close.sort((u,v)=>u.r-v.r)
    // Reuse the existing distance sort for the small-pair fallback.
    // A stored index is always greater than i, so zero means unused.
    if(nearby){
      let pos=i*8
      for(const z of close){
        if(z.r>72**2||a.n>32*z.b.n)continue
        nearby[pos++]=z.index
        if(pos===(i+1)*8)break
      }
    }
    // Maintain the original 9-pixel minimum for triangle hypotheses.
    let start=0
    while(start<close.length&&close[start].r<81)start++
    const chosen=close.slice(start,start+6).sort((x,y)=>y.b.n-x.b.n)
    for(let j=0;j<chosen.length;j++){
      const {b,r}=chosen[j],dx=b.x-a.x,dy=b.y-a.y
      if(r<12**2)continue
      for(let k=j+1;k<chosen.length;k++){
        const c=chosen[k].b,du=c.x-a.x,dv=c.y-a.y
        const u=(du*dx+dv*dy)/r,v=(dv*dx-du*dy)/r
        if(Math.abs(v)<.14||Math.abs(v)>2.6||Math.abs(u)>2.6||d2(b,c)<9**2||d2(b,c)>76**2)continue
        result.push({a,b,c,u,v,r,k:Math.round(14*u)*128+Math.round(14*Math.abs(v))})
        if(result.length>=4096)return result
      }
    }
  }
  return result
}
function geometry(A,B,mirrors){
  const index=new Map(),out=[]
  let visited=0
  for(const pair of B){
    if(!index.has(pair.k))index.set(pair.k,[])
    index.get(pair.k).push(pair)
  }
  const offsets=[0,1,-1,128,-128,129,127,-127,-129]
  for(const s of A)for(const offset of offsets){
    const cell=index.get(s.k+offset)
    if(!cell)continue
    for(let j=0;j<Math.min(72,cell.length);j++){
      // Bound work even for repeating dots with many nearly equal shapes.
      if(++visited>96000)return out
      const t=cell[j],flip=s.v*t.v<0
      if(!mirrors&&flip||t.a.light!==s.a.light)continue
      const scale=t.r/s.r
      if(scale<.24||scale>4.2)continue
      const da=Math.abs(t.a.n/(scale*s.a.n)-1)
      if(da>.32)continue
      const db=Math.abs(t.b.n/(scale*s.b.n)-1)
      if(db>.36)continue
      const dc=Math.abs(t.c.n/(scale*s.c.n)-1)
      if(dc>.42)continue
      const e=(t.u-s.u)**2+(Math.abs(t.v)-Math.abs(s.v))**2
      if(e>.005)continue
      const h1=t.a.level-s.a.level,h2=t.b.level-s.b.level,h3=t.c.level-s.c.level
      const diff=Math.max(h1,h2,h3)-Math.min(h1,h2,h3)
      if(diff>34||Math.abs(h1)>40)continue
      const cost=e*100+da+db+dc+diff/60
      out.push({s,t,cost,flip})
      if(out.length>=480)return out
    }
  }
  return out
}
function propose(p,q,A,B,mirrors){
  const raw=geometry(A,B,mirrors)
  const seeds=[]
  // Fit in the less compressed frame, then check the original pixels.
  for(const {s,t,cost,flip} of raw.sort((a,b)=>a.cost-b.cost).slice(0,96)){
    const first=s.r>=t.r
    const a=first?s:t,b=first?t:s,src=first?p:q,dst=first?q:p
    const m=fit(['a','b','c'].map(k=>({x:flip?src.w-1-a[k].x:a[k].x,y:a[k].y,u:b[k].x,v:b[k].y})))
    if(!m)continue
    const mat=normalMatrix(m,flip,src.w)
    const x=Math.round((a.a.x+a.b.x+a.c.x)/3),y=Math.round((a.a.y+a.b.y+a.c.y)/3)
    const score=patch(src,dst,mat,x,y,14,2)
    if(score>=.76)seeds.push({x,y,m:mat,flip,reverse:!first,quality:score-.08*cost})
  }
  return seeds.sort((a,b)=>b.quality-a.quality).slice(0,8)
}

// The caller clears this cache when the scan ends. The same centers also
// reveal highly regular dot fields that can have many spurious alignments.
function description(p){
  return p.regionInfo??={points:objects(p)}
}
function lattice(points,w,h,minimum=32){
  if(points.length<minimum)return false
  // In a square lattice, nearest-neighbour directions coincide modulo
  // 90 degrees. Estimate the pitch instead of assuming fixed pixel units.
  const edges=[]
  for(const a of points){
    let best=Infinity,other
    for(const b of points){
      if(a===b)continue
      const r=d2(a,b)
      if(r<best){best=r;other=b}
    }
    edges.push({d:Math.sqrt(best),angle:Math.atan2(other.y-a.y,other.x-a.x)})
  }
  edges.sort((a,b)=>a.d-b.d)
  const median=edges[edges.length>>1].d
  if(median<8||median>Math.min(w,h)/5)return false
  const close=edges.filter(e=>Math.abs(e.d-median)<.06*median)
  if(close.length<.65*points.length)return false
  let x=0,y=0,pitch=0
  for(const e of close){
    x+=Math.cos(4*e.angle);y+=Math.sin(4*e.angle);pitch+=e.d
  }
  if(Math.hypot(x,y)<.85*close.length)return false
  const angle=Math.atan2(y,x)/4,k=2*Math.PI*close.length/pitch
  const c=k*Math.cos(angle),s=k*Math.sin(angle)
  // The centers must cluster at the same phase in both directions.
  // Only a small fraction may be off-grid. A single repeated row fails.
  let u=0,v=0,r=0,t=0,minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity
  for(const a of points){
    const col=c*a.x+s*a.y,row=c*a.y-s*a.x
    minX=Math.min(minX,col);maxX=Math.max(maxX,col)
    minY=Math.min(minY,row);maxY=Math.max(maxY,row)
    u+=Math.cos(col);v+=Math.sin(col);r+=Math.cos(row);t+=Math.sin(row)
  }
  if(Math.min(maxX-minX,maxY-minY)<6*Math.PI)return false
  return Math.min(Math.hypot(u,v),Math.hypot(r,t))>.70*points.length
}
export function regularDots(p){
  const d=description(p)
  return d.periodic??=lattice(d.points,p.w,p.h)
}
export function regionProposer(mirrors=true){
  function shapes(p){
    const d=description(p)
    return d.shapes??=triangles(d.points,d)
  }
  return (p,q)=>{
    const a=shapes(p)
    if(!a.length)return []
    const b=shapes(q)
    return b.length?propose(p,q,a,b,mirrors):[]
  }
}

// Detect a periodic patch independently of the rest of the frame. A few
// round centres or one row alone cannot qualify.
export function localArray(p,area){
 const points=description(p).points
 if(points.length<18)return
 const X=area.map(z=>z[0]*p.w),Y=area.map(z=>z[1]*p.h)
 const x=Math.min(...X),r=Math.max(...X),y=Math.min(...Y),b=Math.max(...Y)
 for(const padding of [0,8,16]){
  const near=points.filter(z=>z.x>=x-padding&&z.x<=r+padding&&z.y>=y-padding&&z.y<=b+padding)
  if(near.length<18)continue
  const size=near[near.length>>1].n
  const subset=near.filter(z=>Math.abs(z.n-size)<=.15*size)
  if(subset.length<.64*near.length||!lattice(subset,p.w,p.h,18))continue
  const margin=Math.max(28,6*Math.sqrt(size))
  const distance=z=>(z.x-(x+r)/2)**2+(z.y-(y+b)/2)**2
  const extended=points.filter(z=>z.x>=x-margin&&z.x<=r+margin&&z.y>=y-margin&&z.y<=b+margin&&Math.abs(z.n-size)<=.16*size)
  extended.sort((a,b)=>distance(a)-distance(b))
  return {points:extended,anchors:subset,size}
 }
}
export function regionPoints(p){return description(p).points}
export function regionEdges(p){return description(p).nearby}
