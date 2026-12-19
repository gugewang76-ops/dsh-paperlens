// Extremely sparse fields may contain almost no stable foreground.
// Propose an alignment on stretched weak texture, never on a filename
// or a known patch location. Confirm it on unmodified measurements.
// The support deliberately excludes bright/dark foreground and flat tiles.
import {corr,fit,normalMatrix,mapPoint,medianScore,spread} from './registration.js'
import {shortModels} from './short-models.js'
export function backgroundLevel(p){
  const g=p.gray,hist=new Uint32Array(256)
  let n=0,k=0
  for(let i=0;i<g.length;i+=5){n++;if(++hist[g[i]]>hist[k])k=g[i]}
  if(hist[k]>.49*n)return null
  let near=0,tones=0
  for(let i=Math.max(0,k-3);i<=Math.min(255,k+3);i++){
    near+=hist[i]
    if(hist[i]>.025*n)tones++
  }
  if(near<=.68*n||tones<4)return null
  // Flat, block-encoded backgrounds can repeat the same compression
  // pattern along a shared header. A histogram alone misses that.
  let flat=0,used=0
  for(let i=p.w+1;i<g.length;i+=5)if(Math.abs(g[i]-k)<=3){
    if(g[i]===g[i-1]&&g[i]===g[i-p.w])flat++
    used++
  }
  return used&&flat<.32*used?k:null
}
export function backgroundPlane(p,base){
  const g=p.gray,w=p.w,b=new Uint8Array(g.length)
  for(let i=w+1;i<g.length-w-1;i++){
    const v=(20*g[i]+2*(g[i-1]+g[i+1]+g[i-w]+g[i+w])+g[i-w-1]+g[i-w+1]+g[i+w-1]+g[i+w+1])/32
    b[i]=Math.max(0,Math.min(255,Math.round(128+(v-base)*55)))
  }
  return b
}
function backgroundScore(p,q,m,cx,cy,r,step){
  const [a,b,c,d,tx,ty]=m
  let n=0,s=0,t=0,ss=0,tt=0,st=0
  for(let y=cy-r;y<=cy+r;y+=step)for(let x=cx-r;x<=cx+r;x+=step){
    if(x<0||y<0||x>=p.w||y>=p.h)continue
    const h=p.gray[y*p.w+x]-p.baseline
    if(Math.abs(h)>3)continue
    const u=a*x+c*y+tx,v=b*x+d*y+ty
    if(u<0||v<0||u>=q.w-1||v>=q.h-1)continue
    const i=Math.floor(u),j=Math.floor(v),dx=u-i,dy=v-j,k=i+j*q.w,g=q.gray
    const w=(1-dy)*((1-dx)*g[k]+dx*g[k+1])+dy*((1-dx)*g[k+q.w]+dx*g[k+q.w+1])-q.baseline
    if(Math.abs(w)>3)continue
    n++;s+=h;t+=w;ss+=h*h;tt+=w*w;st+=h*w
  }
  if(n<.60*(2*r/step+1)**2||Math.min(ss/n-(s/n)**2,tt/n-(t/n)**2)<.12)return 0
  return corr(n,s,t,ss,tt,st)
}
function tune(p,q,initial,x,y,mirror){
  let m=initial,best=backgroundScore(p,q,m,x,y,17,2)
  if(best<.22)return
  const sign=mirror?-1:1
  for(const step of [.8,.42,.22,.1]){
    for(const t of [2,3,0,1]){
      const [u,v]=mapPoint(m,x,y),a=m[0],b=m[1]
      for(const dd of [step,-step]){
        const A=a+(t===0?dd/17:0),B=b+(t===1?dd/17:0),C=-sign*B,D=sign*A
        const z=[A,B,C,D,u-A*x-C*y+(t===2?dd:0),v-B*x-D*y+(t===3?dd:0)]
        const score=backgroundScore(p,q,z,x,y,17,2)
        if(score>best){best=score;m=z}
      }
    }
  }
  if(best>.65)return m
}
function verify(p,q,{x,y,m:initial},mirror,self){
  const m=tune(p,q,initial,x,y,mirror)
  if(!m)return
  const verified=[]
  for(let j=y-36;j<=y+36;j+=9)for(let i=x-36;i<=x+36;i+=9){
    const [u,v]=mapPoint(m,i,j)
    if(self&&Math.hypot(i-u,j-v)<32)continue
    const score=backgroundScore(p,q,m,i,j,4,1)
    if(score>.64)verified.push({x:i,y:j,score})
  }
  if(verified.length<16||spread(verified)<45)return
  const correlation=medianScore(verified)
  if(correlation<.71)return
  const xs=verified.map(pt=>pt.x),ys=verified.map(pt=>pt.y)
  const x0=Math.min(...xs)-4,x1=Math.max(...xs)+4,y0=Math.min(...ys)-4,y1=Math.max(...ys)+4
  const rect=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
  const norm=(x,y,f)=>[Math.max(0,Math.min(1,x/f.w)),Math.max(0,Math.min(1,y/f.h))]
  const target=(x,y)=>norm(...mapPoint(m,x,y),q)
  const sign=mirror?-1:1
  return {method:'background',compact:true,matrix:m,angle:Math.atan2(sign*m[1],sign*m[0])*180/Math.PI,
    scale:Math.hypot(m[0],m[1]),mirror,points:verified.length,correlation,full:false,
    areaA:rect.map(([i,j])=>norm(i,j,p)),areaB:rect.map(a=>target(...a)),
    anchors:verified.filter((_,i)=>i%4===0).map(pt=>[...norm(pt.x,pt.y,p),...target(pt.x,pt.y)])}
}
export function backgroundMatch(p,q,pairs,flip,self){
  for(const model of shortModels(p,pairs,flip,self)){
    const out=verify(p,q,model,flip,self)
    if(out)return out
  }
  // The best two matches can seed a pose, but they cannot constitute
  // the evidence: require sixteen spatially distributed, verified tiles.
  const n=Math.min(18,pairs.length)
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    const a=pairs[i],b=pairs[j],span=(a.x-b.x)**2+(a.y-b.y)**2
    if(span<9*9||span>144*144)continue
    const fit2=fit([a,b])
    if(!fit2||Math.abs(Math.hypot(fit2.a,fit2.b)-1)>.42)continue
    const x=Math.round((a.x+b.x)/2),y=Math.round((a.y+b.y)/2)
    const out=verify(p,q,{x:flip?p.w-1-x:x,y,m:normalMatrix(fit2,flip,p.w)},flip,self)
    if(out)return out
  }
}
