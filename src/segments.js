import {nearest} from './nearest.js'
import {patch} from './registration.js'
import {inverseMatrix} from './compact.js'

// A matched segment sets its own orientation and spatial scale. Sampling
// relative to its midpoint is robust when ORB selects different pyramid
// levels. Smoothing applies only to proposals, never to image evidence.
function blur({w,h,gray}){
  const g=new Uint8Array(w*h)
  for(let y=1;y<h-1;y++)for(let j=y*w+1,to=j+w-2;j<to;j++){
    g[j]=(gray[j-1-w]+gray[j+1-w]+gray[j-1+w]+gray[j+1+w]+
      2*(gray[j-w]+gray[j+w]+gray[j-1]+gray[j+1])+4*gray[j]+8)>>4
  }
  return g
}
function landmarks(p,g){
  const {w,h}=p,dx=Math.ceil(w/11),best=new Array(dx*Math.ceil(h/11))
  const r=5
  for(let y=12;y<h-12;y++)for(let j=w*y+12,to=j+w-24;j<to;j++){
    const a=g[j]
    if(a<g[j-1]||a<=g[j+1]||a<g[j-w]||a<=g[j+w]||a<g[j-1-w]||a<g[j+1-w]||
      a<=g[j-1+w]||a<=g[j+1+w])continue
    const s=8*a-g[j-r]-g[j+r]-g[j-r*w]-g[j+r*w]-g[j-3-3*w]-g[j+3-3*w]-g[j-3+3*w]-g[j+3+3*w]
    if(s<230)continue
    const offset=k=>.5*(g[j+k]-g[j-k])/(2*a-g[j+k]-g[j-k])
    const x=j-y*w+offset(1),v=y+offset(w)
    const index=Math.floor(x/11)+Math.floor(v/11)*dx
    if(!best[index]||s>best[index].s)best[index]={x,y:v,s,j}
  }
  return best.filter(Boolean).sort((a,b)=>b.s-a.s||a.j-b.j).slice(0,550)
}
function connect(pts){
  const segments=[]
  for(const a of pts){
    const b=[]
    for(const f of pts){
      const u=f.x-a.x,v=f.y-a.y,d=u*u+v*v
      if(d>=10*10&&d<=38*38)b.push({x:(a.x+f.x)/2,y:(a.y+f.y)/2,u,v,d})
    }
    b.sort((l,r)=>l.d-r.d)
    for(let j=0;j<Math.min(3,b.length);j++)segments.push(b[j])
  }
  return segments
}
function describe(p,segments,g){
  const {w,h}=p,A=new Int32Array(8*segments.length)
  const samples=new Float32Array(256)
  for(let t=0;t<segments.length;t++){
    const {x,y,u,v}=segments[t]
    let n=0,sum=0
    for(let j=-15;j<=15;j+=2){
      const r=j*.048,l=x-v*r,b=y+u*r
      for(let i=-15;i<=15;i+=2){
        const s=i*.048,X=l+s*u,Y=b+s*v
        const k=Math.floor(X),m=Math.floor(Y),a=X-k,z=Y-m,o=m*w+k
        const val=k<0||m<0||k>=w-1||m>=h-1?0:
          (1-z)*((1-a)*g[o]+a*g[o+1])+z*((1-a)*g[o+w]+a*g[o+w+1])
        samples[n++]=val;sum+=val
      }
    }
    const mean=sum/256
    for(let i=0;i<256;i++)if(samples[i]>mean)A[8*t+(i>>5)]|=1<<(i&31)
  }
  return A
}
function shapes(p){
  let g=blur(p)
  for(let pass=1;pass<4;pass++)g=blur({w:p.w,h:p.h,gray:g})
  const points=landmarks(p,g),segments=connect(points)
  return {segments,A:describe(p,segments,g)}
}
function reflect(A){
  // Mirroring reverses the perpendicular axis of a segment. Reuse all
  // 16 rows in reverse order without sampling either image again.
  const out=new Int32Array(A.length)
  for(let i=0;i<A.length;i++){
    const v=A[i^7]
    out[i]=(v<<16)|(v>>>16)
  }
  return out
}
function candidates(P,Q,mirror){
  const L=P.segments,R=Q.segments
  if(!L.length||R.length<2)return []
  const desc=mirror?(P.reflected??=reflect(P.A)):P.A,index=nearest(desc,Q.A),raw=[]
  for(let i=0;i<L.length;i++){
    const z=L[i]
    for(let j=0;j<2;j++){
      const id=index[2*i+j],d=id>>>16,k=R[id&65535]
      if(d>48)continue
      const gain=k.d/z.d
      if(gain<.26||gain>4)continue
      const dx=mirror?-z.u:z.u,dy=z.v
      const a=(dx*k.u+dy*k.v)/z.d,b=(dx*k.v-dy*k.u)/z.d
      const A=mirror?-a:a,B=mirror?-b:b
      const m=[A,B,-b,a,k.x-A*z.x+b*z.y,k.y-B*z.x-a*z.y]
      const reverse=gain<1
      const x=Math.round(reverse?k.x:z.x),y=Math.round(reverse?k.y:z.y)
      raw.push({x,y,m:reverse?inverseMatrix(m):m,flip:mirror,d,reverse})
    }
  }
  return raw.sort((a,b)=>a.d-b.d).slice(0,128)
}

// Keep a bounded descriptor set per visited frame, never the blurred plane.
export function segmentProposer(mirrors){
  const cache=new WeakMap()
  function field(p){
    if(!cache.has(p))cache.set(p,shapes(p))
    return cache.get(p)
  }
  return function* (p,q){
    const a=field(p),b=field(q)
    for(const mirror of mirrors?[false,true]:[false]){
      const selected=[]
      for(const z of candidates(a,b,mirror)){
        const [src,dst]=z.reverse?[q,p]:[p,q]
        const score=patch(src,dst,z.m,z.x,z.y,12,2)
        if(!(score>=.62))continue
        selected.push({...z,quality:score-.005*z.d})
      }
      yield* selected.sort((x,y)=>y.quality-x.quality).slice(0,12)
    }
  }
}

