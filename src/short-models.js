// Coherent short alignments, independently verified by the caller.
// Standard ORB and finer ORB can fail on different types of evidence.
import {fit,normalMatrix} from './registration.js'
export function shortModels(p,pairs,flip,self){
  const n=Math.min(pairs.length,160),out=[],seen=new Set()
  if(n<4)return out
  // Skip an isolated descriptor, a single unresolved corner and
  // implausible changes of scale. Keep the work per comparison bounded.
  let tried=0
  for(let i=0;i<Math.min(n,64)&&tried<1400;i++)for(let j=i+1;j<n&&tried<1400;j++){
    const l=pairs[i],r=pairs[j]
    const span=(l.x-r.x)**2+(l.y-r.y)**2
    if(span<17*17||span>(n<48?220*220:148*148))continue
    const base=fit([l,r])
    if(!base)continue
    const s2=base.a**2+base.b**2
    if(s2<.38||s2>2.3)continue
    tried++
    const points=[]
    const cx=(l.x+r.x)*.5,cy=(l.y+r.y)*.5
    for(let k=0;k<n;k++){
      const t=pairs[k]
      if(Math.abs(t.x-cx)>119||Math.abs(t.y-cy)>119)continue
      const dx=base.a*t.x-base.b*t.y+base.x-t.u
      const dy=base.b*t.x+base.a*t.y+base.y-t.v
      if(dx*dx+dy*dy<6.25)points.push(t)
    }
    if(points.length<(self?4:3)&&!(n<30&&span>38*38))continue
    const m=fit(points)
    if(!m)continue
    const x=Math.round(points.reduce((s,z)=>s+z.x,0)/points.length)
    const y=Math.round(points.reduce((s,z)=>s+z.y,0)/points.length)
    const u=m.a*x-m.b*y+m.x,v=m.b*x+m.a*y+m.y
    const X=flip?p.w-1-x:x
    if(self&&Math.hypot(u-X,v-y)<32)continue
    const id=[x/8,y/8,u/8,v/8,m.a*20,m.b*20].map(Math.round).join(',')
    if(seen.has(id))continue
    seen.add(id)
    out.push({x:X,y,m:normalMatrix(m,flip,p.w),count:points.length})
  }
  return out.sort((a,b)=>b.count-a.count).slice(0,24)
}
