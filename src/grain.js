// A clipped reduction may retain two component centres without a stable
// triangle. Use them only to propose a pose. No binary mask contributes
// pixels to the decision or to the reported correlation.
import {localArray,regionPoints,regularDots,regionEdges} from './regions.js'
import {normalMatrix,mapPoint,patch,medianScore,spread} from './registration.js'
import {inverseMatrix,refine} from './compact.js'
const bits=v=>{
 v-=(v>>>1)&0x55555555
 v=(v&0x33333333)+((v>>>2)&0x33333333)
 v=(v+(v>>>4))&0x0f0f0f0f
 return Math.imul(v,0x01010101)>>>24
}
// Probe the surroundings in units of the edge. A mirrored signature
// simply reads the rows in reverse order.
function fingerprint(p,a,b,dx,dy){
 let code=0
 const stepX=dx/6,stepY=dy/6
 const threshold=(a.level+b.level)*.29
 const W=p.w,H=p.h,G=p.gray
 for(let j=-2;j<=2;j++){
  for(let i=0;i<=6;i++){
   if(!j&&(i===0||i===3||i===6))continue
   const x=Math.round(a.x+i*stepX-j*stepY),y=Math.round(a.y+i*stepY+j*stepX)
   if(x<0||y<0||x>=W||y>=H)return
   const val=G[y*W+x],on=Number((a.light?val:255-val)>threshold)
   code=(code<<1)|on
  }
 }
 // Four 7-bit rows and the middle 4 bits.
 const mirror=((code&127)<<25)|((code&16256)<<11)|(code&0x0003c000)|
        ((code>>>11)&16256)|(code>>>25)
 return {code,mirror}
}
const edges=(p,pts)=>{
 const list=[],ids=regionEdges(p)
 if(!ids)return list
 for(let i=0;i<pts.length;i++){
  const a=pts[i]
  if(a.n<17)break
  for(let j=i*8;j<i*8+8;j++){
   if(!ids[j])break
   const b=pts[ids[j]],dx=b.x-a.x,dy=b.y-a.y,r=dx*dx+dy*dy
   const v=fingerprint(p,a,b,dx,dy)
   if(!v)continue
   const u=a.n/r,w=b.n/r
   const key=Math.round(5*Math.log2(u))*128+Math.round(2.5*Math.log2(w))
   list.push({a,b,dx,dy,r,key,code:v.code,mirror:v.mirror})
   if(list.length>=3200)return list
  }
 }
 return list
}
const adjacent=[0,1,-1,128,-128,129,127,-127,-129]
function hypotheses(left,right,mirrors){
 const cells=new Map(),rank=[],weak=[]
 for(const s of left){
  if(!cells.has(s.key))cells.set(s.key,[])
  cells.get(s.key).push(s)
 }
 let checks=0
 scan:for(const t of right)for(const offset of adjacent){
  const cell=cells.get(t.key+offset)
  if(!cell)continue
  for(let i=0;i<Math.min(96,cell.length);i++){
   if(++checks>320000)break scan
   const s=cell[i],standard=bits(s.code^t.code),flipped=mirrors?bits(s.mirror^t.code):99
   if(standard>6&&flipped>6)continue
   const z=t.r/s.r
   if(z<.215||z>4.66||z>.7569&&z<1.32||s.a.light!==t.a.light)continue
   // Only propose an area-based alternative for a large, photometrically
   // stable centre with a substantial change of scale in either direction.
   const stable=t.a.n>=48&&s.a.n>=48&&(z<.49||z>2.04)&&Math.abs(t.a.level-s.a.level)<8
   if(standard>4&&flipped>4&&!stable)continue
   const da=t.a.n/(z*s.a.n),db=t.b.n/(z*s.b.n)
   const d1=1-Math.min(da,1/da),d2=1-Math.min(db,1/db)
   if(d1>.26||d2>.31)continue
   const h=t.a.level-s.a.level,j=t.b.level-s.b.level
   if(Math.abs(h)>44||Math.abs(j)>44||Math.abs(h-j)>28)continue
   const penalty=6*(d1+d2)+Math.abs(h-j)*.14
   const extra=stable&&weak.length<4096
   const relaxed=extra?4.5*(d1+d2)+Math.abs(h-j)*.06:10
   if(standard<=4&&standard+penalty<=4.9)rank.push({s,t,flip:false,cost:standard+penalty})
   else if(extra&&standard<=6&&standard+relaxed<=8.75)weak.push({s,t,flip:false,cost:standard+relaxed})
   if(flipped<=4&&flipped+penalty<=4.9)rank.push({s,t,flip:true,cost:flipped+penalty})
   else if(extra&&weak.length<4096&&flipped<=6&&flipped+relaxed<=8.75)weak.push({s,t,flip:true,cost:flipped+relaxed})
   if(rank.length>=4096)break scan
  }
 }
 return [rank.sort((a,b)=>a.cost-b.cost),weak]
}
// A second, smaller component may have been clipped or blurred. Use
// its bearing, then test both the pair distance and the area of the
// larger component for scale. Reject a coincidentally similar silhouette
// unless the faint variations around the larger centre also agree.
function alternative(src,dst,inv,l,r,rev,flip){
 const u=Math.round(r.a.x),v=Math.round(r.a.y)
 if(u<9||v<9||u>=dst.w-9||v>=dst.h-9)return
 const around=[{x:u-6,y:v-6},{x:u+6,y:v-6},{x:u-6,y:v+6},{x:u+6,y:v+6},{x:u,y:v}]
 const adjust=Math.sqrt(l.a.n*r.r/(r.a.n*l.r))
 const a=inv[0]*adjust,b=inv[1]*adjust,c=inv[2]*adjust,d=inv[3]*adjust
 const other=[a,b,c,d,l.a.x-a*r.a.x-c*r.a.y,l.a.y-b*r.a.x-d*r.a.y]
 let found
 for(const mat of [inv,other]){
  const n=patch(dst,src,mat,u,v,8,2)
  if(!(n>=.83))continue
  const gaps=quietDetail(dst,src,mat,around,1)
  if(!(gaps.n>=12&&gaps.variance>=1.5&&gaps.value>=.64))continue
  const quality=gaps.value+.5*n
  if(!found||quality>found.quality)found={src,dst,u,v,inv:mat,flip,rev,pins:[r.a,r.b],quality}
 }
 return found
}
function locate(p,q,left,right,mirrors){
 const [rank,weak]=hypotheses(left,right,mirrors),out=[],extras=[]
 const nBest=Math.min(rank.length,1536)
 const limit=nBest+weak.length
 for(let i=0;i<limit;i++){
  const {s,t,cost,flip}=i<nBest?rank[i]:weak[i-nBest],rev=s.r<t.r
  const [l,r,src,dst]=rev?[t,s,q,p]:[s,t,p,q]
  const dx=flip?-l.dx:l.dx,dy=l.dy
  const a=(dx*r.dx+dy*r.dy)/l.r,b=(dx*r.dy-dy*r.dx)/l.r
  const x=flip?src.w-1-l.a.x:l.a.x,y=l.a.y
  const m=normalMatrix({a,b,x:r.a.x-a*x+b*y,y:r.a.y-b*x-a*y},flip,src.w)
  if(i>=nBest){
   const u=Math.round(r.a.x+r.dx*.5),v=Math.round(r.a.y+r.dy*.5),inv=inverseMatrix(m)
   if(!(patch(dst,src,inv,u,v,6,2)>=.84))continue
   const candidate=alternative(src,dst,inv,l,r,rev,flip)
   if(candidate)extras.push(candidate)
   continue
  }
  const X=Math.round(l.a.x+l.dx*.5),Y=Math.round(l.a.y+l.dy*.5)
  const n=patch(src,dst,m,X,Y,14,2)
  if(!(n>=.85))continue
  const u=Math.round(r.a.x+r.dx*.5),v=Math.round(r.a.y+r.dy*.5)
  const inv=inverseMatrix(m)
  const near=patch(dst,src,inv,u,v,8,1)
  if(!(near>=.79))continue
  out.push({src,dst,u,v,inv,flip,rev,pins:[r.a,r.b],quality:1.55*n+.60*near-.012*cost})
 }
 return out.sort((a,b)=>b.quality-a.quality).slice(0,14)
   .concat(extras.sort((a,b)=>b.quality-a.quality).slice(0,3))
}
// Examine the residuals in the gaps between particles. A shared lattice
// or a handful of repeated glyphs can have very high patch correlation.
function quietDetail(p,q,inv,cells,radius=2){
 const g=p.gray,w=p.w
 const sample=(x,y)=>{
  const a=inv[0]*x+inv[2]*y+inv[4],b=inv[1]*x+inv[3]*y+inv[5]
  if(a<0||b<0||a>=q.w-1||b>=q.h-1)return NaN
  const i=Math.floor(a),j=Math.floor(b),t=a-i,u=b-j,k=i+q.w*j,h=q.gray
  return (1-u)*((1-t)*h[k]+t*h[k+1])+u*((1-t)*h[k+q.w]+t*h[k+q.w+1])
 }
 let n=0,xs=0,ys=0,ss=0,tt=0,st=0
 for(const cell of cells){
  for(let y=cell.y-radius;y<=cell.y+radius;y++)for(let x=cell.x-radius;x<=cell.x+radius;x++){
   const k=x+y*w,z=g[k],l=g[k-1],r=g[k+1],t=g[k-w],b=g[k+w]
   if(Math.max(Math.abs(l-z),Math.abs(r-z),Math.abs(t-z),Math.abs(b-z))>24)continue
   const f=sample(x,y),L=sample(x-1,y),R=sample(x+1,y),T=sample(x,y-1),B=sample(x,y+1)
   if(!(Math.max(Math.abs(f-L),Math.abs(f-R),Math.abs(f-T),Math.abs(f-B))<=26))continue
   const a=z-(l+r+t+b)/4,c=f-(L+R+T+B)/4
   n++;xs+=a;ys+=c;ss+=a*a;tt+=c*c;st+=a*c
  }
 }
 if(!n)return {n,variance:0,value:0}
 const xx=ss*n-xs*xs,yy=tt*n-ys*ys
 return {n,variance:Math.min(xx,yy)/(n*n),value:(st*n-xs*ys)/Math.sqrt(xx*yy)}
}
const norm=(p,x,y)=>[Math.min(1,Math.max(0,x/p.w)),Math.min(1,Math.max(0,y/p.h))]
// Estimate the centre from local agreement. The edge midpoint need not
// be in the middle of the crop, especially near a frame boundary.
function recentre(dst,src,inv,u,v){
 let n=0,x=0,y=0
 for(let j=-42;j<=42;j+=7)for(let i=-42;i<=42;i+=7){
  const s=patch(dst,src,inv,u+i,v+j,4,1)
  if(s>=.81){x+=i;y+=j;n++}
 }
 return n<10?null:[u+Math.round(x/n),v+Math.round(y/n)]
}
function precision(p,q,inverse,cx,cy,radius){
 let m=inverse,best=patch(p,q,m,cx,cy,radius,1)
 if(!(best>=.90))return
 const sign=m[0]*m[3]-m[1]*m[2]<0?-1:1
 for(const step of [.18,.12,.08,.055,.035,.023,.014])for(const k of [2,3,0,1]){
  const [x,y]=mapPoint(m,cx,cy),a=m[0],b=m[1]
  for(const delta of [step,-step]){
   const A=a+(k===0?delta/radius:0),B=b+(k===1?delta/radius:0)
   const C=-sign*B,D=sign*A
   const t=[A,B,C,D,x-A*cx-C*cy+(k===2?delta:0),y-B*cx-D*cy+(k===3?delta:0)]
   const score=patch(p,q,t,cx,cy,radius,1)
   if(score>best){best=score;m=t}
  }
 }
 return m
}
function verify(seed,guard){
 const {src,dst,flip,rev}=seed
 const start=refine(dst,src,seed.inv,seed.u,seed.v,8)
 if(!start)return
 const centre=recentre(dst,src,start,seed.u,seed.v)
 if(!centre)return
 const [u,v]=centre
 const fitted=refine(dst,src,start,u,v,10)
 if(!fitted)return
 const inv=precision(dst,src,fitted,u,v,10)
 if(!inv)return
 const m=inverseMatrix(inv),scale=Math.hypot(m[0],m[1])
 if(!(scale>=.43&&scale<=.90))return
 const hits=[],outer=[]
 for(let y=v-42;y<=v+42;y+=7)for(let x=u-42;x<=u+42;x+=7){
  if(x<3||y<3||x>=dst.w-3||y>=dst.h-3)continue
  const score=patch(dst,src,inv,x,y,3,1)
  if(!(score>=.91))continue
  const [a,b]=mapPoint(inv,x,y)
  if(guard&&!guard.supports(src,dst,m,Math.round(a),Math.round(b)))continue
  const tile={x,y,score,a,b}
  hits.push(tile)
  if(Math.max(Math.abs(x-u),Math.abs(y-v))>13&&seed.pins.every(o=>Math.max(Math.abs(x-o.x),Math.abs(y-o.y))>7))outer.push(tile)
 }
 if(hits.length<18||outer.length<7||spread(hits)<50||spread(outer)<35)return
 const correlation=medianScore(hits)
 if(correlation<.96||medianScore(outer)<.95)return
 const gaps=quietDetail(dst,src,inv,hits)
 if(!(gaps.n>=80&&gaps.variance>=1.5&&gaps.value>=.60)||regularDots(src)||regularDots(dst))return
 const x=hits.map(t=>t.x),y=hits.map(t=>t.y)
 const x0=Math.min(...x)-3,y0=Math.min(...y)-3,x1=Math.max(...x)+3,y1=Math.max(...y)+3
 if(Math.min(x1-x0,y1-y0)<27)return
 const box=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],sign=flip?-1:1
 const areaA=box.map(pt=>norm(src,...mapPoint(inv,...pt)))
 const areaB=box.map(pt=>norm(dst,...pt))
 const anchors=hits.filter((_,i)=>i%3===0).map(z=>[...norm(src,z.a,z.b),...norm(dst,z.x,z.y)])
 const angle=Math.atan2(sign*m[1],sign*m[0])*180/Math.PI
 return {reverse:rev,match:{matrix:m,angle,scale,mirror:flip,method:'fragment',support:'grains',
   full:false,compact:true,points:hits.length,outerTiles:outer.length,correlation,areaA,areaB,anchors}}
}
export function grainProposer(mirrors){
 const cache=new WeakMap()
 function pairs(p){
  if(!cache.has(p)){
   const pts=regionPoints(p)
   cache.set(p,pts.length>=48?edges(p,pts):[])
  }
  return cache.get(p)
 }
 return (p,q,guard)=>{
  if(p===q||p.weakField||q.weakField)return
  if(regionPoints(p).length<48||regionPoints(q).length<48)return
  const left=pairs(p),right=pairs(q)
  if(!left.length||!right.length)return
  for(const seed of locate(p,q,left,right,mirrors)){
   const result=verify(seed,guard)
   if(result)return result
  }
 }
}

// A periodic patch can align one or more rows away, or after a quarter
// turn. Keep only the transform also supported by its independent texture.
function arrayPhase(centres){
 const dirs=[]
 for(const a of centres){
  let d=Infinity,h
  for(const b of centres){
   if(a===b)continue
   const q=(a.x-b.x)**2+(a.y-b.y)**2
   if(q<d){d=q;h=b}
  }
  dirs.push({r:Math.sqrt(d),t:4*Math.atan2(h.y-a.y,h.x-a.x)})
 }
 dirs.sort((x,y)=>x.r-y.r)
 const pitch=dirs[dirs.length>>1].r
 let x=0,y=0,n=0
 for(const d of dirs)if(Math.abs(d.r-pitch)<.08*pitch){
  x+=Math.cos(d.t);y+=Math.sin(d.t);n++
 }
 if(n<12||Math.hypot(x,y)<.80*n)return
 return {pitch,turn:Math.atan2(y,x)*.25}
}
function rematchArray(src,dst,inv,panel,box,scale,guard,mirrors){
 const orientation=arrayPhase(panel.anchors)
 if(!orientation)return
 const X=box.map(v=>v[0]*dst.w),Y=box.map(v=>v[1]*dst.h)
 const target=panel.size*(scale>1?1/scale**2:scale**2)
 const nearby=regionPoints(dst).filter(z=>Math.abs(z.n/target-1)<.38)
 const radius=3*orientation.pitch/Math.max(scale,1/scale)
 const cluster=nearby.filter(z=>z.x>=Math.min(...X)-radius&&z.x<=Math.max(...X)+radius&&z.y>=Math.min(...Y)-radius&&z.y<=Math.max(...Y)+radius)
 if(cluster.length<10)return
 const cx=cluster.reduce((n,z)=>n+z.x,0)/cluster.length,cy=cluster.reduce((n,z)=>n+z.y,0)/cluster.length
 const nearest=z=>(z.x-cx)**2+(z.y-cy)**2
 const pivot=cluster.sort((a,b)=>nearest(a)-nearest(b))[0]
 if(!pivot||nearest(pivot)>orientation.pitch**2)return
 const u=Math.round(pivot.x),v=Math.round(pivot.y)
 const area=[]
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)area.push({x:u+i*5,y:v+j*5})
 if(u<14||v<14||u>=dst.w-14||v>=dst.h-14)return
 const sigma=inv[0]*inv[3]-inv[1]*inv[2]<0?-1:1
 const cos=Math.cos(2*orientation.turn),sin=Math.sin(2*orientation.turn)
 const C=inv[0],S=inv[1]
 const poses=[]
 for(const flip of mirrors?[false,true]:[false]){
  const k=flip?-1:1
  let a=k===sigma?C:cos*C+sin*S
  let b=k===sigma?S:sin*C-cos*S
  for(let r=0;r<4;r++){
   const c=-k*b,d=k*a
   for(const z of panel.points.slice(0,72)){
    const mat=[a,b,c,d,z.x-a*pivot.x-c*pivot.y,z.y-b*pivot.x-d*pivot.y]
    const local=patch(dst,src,mat,u,v,10,2)
    if(!(local>=.90))continue
    const v0=quietDetail(dst,src,mat,area)
    if(v0.n>=35&&v0.value>.20)poses.push({src,dst,u,v,flip,inv:mat,pins:[],quality:v0.value})
   }
   const h=a;a=-b;b=h
  }
 }
 poses.sort((a,b)=>b.quality-a.quality)
 for(const seed of poses.slice(0,4)){
  const hit=verify(seed,guard)
  if(hit)return {...hit.match,support:'lattice'}
 }
}

// For small rectangular grid matches on dot arrays, test the native
// texture between dots. Do not veto when there is too little background.
export function reviewArray(p,q,m,guard,mirrors,reversed){
 if(!m.compact||m.method||!m.matrix||m.full||!m.areaA||!m.areaB)return m
 const rev=m.scale>1
 const [a,b,area,box,inv]=rev?[q,p,m.areaB,m.areaA,m.matrix]:[p,q,m.areaA,m.areaB,inverseMatrix(m.matrix)]
 const panel=localArray(a,area)
 if(!panel)return m
 const X=box.map(z=>z[0]*b.w),Y=box.map(z=>z[1]*b.h)
 const A=area.map(z=>z[0]*a.w),B=area.map(z=>z[1]*a.h)
 const left=Math.min(...A),right=Math.max(...A),top=Math.min(...B),bottom=Math.max(...B)
 const x0=Math.max(3,Math.ceil(Math.min(...X))+3),x1=Math.min(b.w-4,Math.floor(Math.max(...X))-3)
 const y0=Math.max(3,Math.ceil(Math.min(...Y))+3),y1=Math.min(b.h-4,Math.floor(Math.max(...Y))-3)
 const sample=[]
 const step=Math.max(6,Math.floor(Math.max(x1-x0,y1-y0)/21))
 for(let y=y0;y<=y1;y+=step)for(let x=x0;x<=x1;x+=step){
  const [i,j]=mapPoint(inv,x,y)
  if(i>=left+2&&i<=right-2&&j>=top+2&&j<=bottom-2)sample.push({x,y})
 }
 const raw=quietDetail(b,a,inv,sample)
 if(raw.n<100||raw.variance<.8||!(raw.value<.16))return m
 const u=Math.round((x0+x1)/2),v=Math.round((y0+y1)/2)
 const corrected=refine(b,a,inv,u,v,12)
 let keep=false
 if(corrected){
  const stronger=precision(b,a,corrected,u,v,12)||corrected
  const check=quietDetail(b,a,stronger,sample)
  if(!(check.n>=100&&check.variance>=.8&&check.value<.40))return m
  // Mild residual agreement is inconclusive. Keep it unless a much
  // better pose survives every independent verification step.
  keep=check.value>=.16
 }
 const recovered=rematchArray(a,b,inv,panel,box,m.scale,guard,mirrors)
 if(recovered)return rev?reversed(recovered):recovered
 if(keep)return m
}
