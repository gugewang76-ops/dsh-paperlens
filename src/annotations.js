// Plot decorations and photo texture can both produce stable ORB matches.
// Test the neighbourhood, not a fixed margin or an absolute ink colour.
import {corr,patch} from './registration.js'

const cell=8
export function annotationFilter(){
  // Indexed by this run's preview objects. Keep only two bytes per visited
  // grid position, never a second raster or a mask in the exported report.
  const cache=new WeakMap(),enhanced=new WeakMap(),hist=new Uint16Array(256)
  function region(p,x,y){
    if(x<0||y<0||x>=p.w||y>=p.h)return 1
    const w=p.w,h=p.h,g=p.gray,cols=Math.ceil(w/cell)
    let map=cache.get(p)
    if(!map){map=new Uint16Array(cols*Math.ceil(h/cell));cache.set(p,map)}
    const a=Math.floor(x/cell),b=Math.floor(y/cell),index=b*cols+a
    if(map[index])return map[index]
    const radius=Math.max(28,Math.round(Math.max(w,h)/25))
    const cx=a*cell+cell/2,cy=b*cell+cell/2
    const x0=Math.max(1,cx-radius),x1=Math.min(w-2,cx+radius)
    const y0=Math.max(1,cy-radius),y1=Math.min(h-2,cy+radius)
    const n=(1+((x1-x0)>>1))*(1+((y1-y0)>>1))
    hist.fill(0)
    let flat=0,soft=0,edges=0,horizontal=0,vertical=0,peak=0
    for(let j=y0;j<=y1;j+=2)for(let k=j*w+x0,end=j*w+x1;k<=end;k+=2){
      const v=g[k],dx=Math.max(Math.abs(v-g[k-1]),Math.abs(v-g[k+1]))
      const dy=Math.max(Math.abs(v-g[k-w]),Math.abs(v-g[k+w]))
      if(dx<=1&&dy<=1)flat++
      if(dx<=5&&dy<=5)soft++
      if(dx>=18||dy>=18)edges++
      if(dx>=4)horizontal++
      if(dy>=4)vertical++
      if(++hist[v]>hist[peak])peak=v
    }
    // Include the halo of a JPEG-compressed background. Two dominant
    // tones catch antialiased type even on a dark or coloured field.
    let first=0,second=0,base=0,ink=0,inkPeak=-1
    for(let i=0;i<256;i++){
      const distance=Math.abs(i-peak)
      if(distance<=38)base+=hist[i]
      if(distance>=100){
        ink+=hist[i]
        if(inkPeak<0||hist[i]>hist[inkPeak])inkPeak=i
      }
      if(distance<=4)first+=hist[i]
      else if(hist[i]>hist[second]||Math.abs(second-peak)<=4)second=i
    }
    let mass=first
    for(let i=Math.max(0,second-4);i<=Math.min(255,second+4);i++)
      if(Math.abs(i-peak)>4)mass+=hist[i]
    const textured=flat<.50*n&&soft<.62*n&&Math.min(horizontal,vertical)>.07*n&&
      !(soft>.42*n&&first>.57*n)&&!(mass>.76*n&&flat>.12*n)
    // A gently varying, low-contrast field can have almost no strong
    // edges. Keep it if the signal spans several tones without a plateau.
    const smooth=edges<.04*n&&hist[peak]<.17*n&&first<.65*n&&mass<.94*n
    const varied=n>=100&&(textured||smooth)
    // Low-contrast texture may collapse into a few grey bins. Recheck
    // an otherwise rejected patch on the feature detector's stretched
    // plane, without using stretched levels for any correlation or mask
    // of overprinted ink. Cache references, never duplicate the image.
    if(!varied&&p.plane&&p.plane!==p.gray){
      if(!enhanced.has(p))enhanced.set(p,{w,h,gray:p.plane})
      if(region(enhanced.get(p),x,y)===2)return map[index]=2
    }
    // Strong ink over a narrow range of background tones may be a
    // translucent legend. Store the background tone for an independent test.
    // Dense points on a dark background are not automatically text.
    // Look for a coherent ink tone or a pronounced background plateau.
    let solid=0
    if(inkPeak>=0)for(let i=Math.max(0,inkPeak-4);i<=Math.min(255,inkPeak+4);i++)solid+=hist[i]
    const overlay=base>.58*n&&ink>.04*n&&base+ink>.91*n&&
      (solid>.42*ink||hist[peak]>.10*n)
    return map[index]=!varied?1:overlay?3+peak:2
  }
  const texture=(p,x,y)=>region(p,x,y)>1
  function awayFromInk(p,x,y,mode){
    if(mode===2)return true
    if(x<1||y<1||x>=p.w-1||y>=p.h-1)return false
    const k=y*p.w+x,base=mode-3
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)
      if(Math.abs(p.gray[k+i+j*p.w]-base)>35)return false
    return true
  }
  function supports(p,q,m,x,y){
    const u=m[0]*x+m[2]*y+m[4],v=m[1]*x+m[3]*y+m[5]
    const a=region(p,x,y),b=region(q,u,v)
    if(a===1||b===1)return false
    if(a===2&&b===2)return true
    // Correlate the detail *between* strokes. A repeated glyph may agree
    // perfectly even though the faint image under it has been replaced.
    let n=0,s=0,t=0,ss=0,tt=0,st=0
    for(let j=y-17;j<=y+17;j+=2)for(let i=x-17;i<=x+17;i+=2){
      if(i<0||j<0||i>=p.w||j>=p.h)continue
      const X=Math.round(m[0]*i+m[2]*j+m[4]),Y=Math.round(m[1]*i+m[3]*j+m[5])
      if(X<0||Y<0||X>=q.w||Y>=q.h)continue
      const l=p.gray[j*p.w+i],r=q.gray[Y*q.w+X]
      if(!awayFromInk(p,i,j,a)||!awayFromInk(q,X,Y,b))continue
      n++;s+=l;t+=r;ss+=l*l;tt+=r*r;st+=l*r
    }
    return n>=42&&Math.min(ss/n-(s/n)**2,tt/n-(t/n)**2)>4&&corr(n,s,t,ss,tt,st)>.48
  }
  function witnesses(p,q,pairs,flip){
    return pairs.filter(pt=>texture(p,flip?p.w-1-pt.x:pt.x,pt.y)&&texture(q,pt.u,pt.v))
  }
  function paint(p,buffer,flip){
    let pixels=0
    buffer.fill(0)
    for(let y=0;y<p.h;y+=cell)for(let x=0;x<p.w;x+=cell){
      if(!texture(p,x,y))continue
      const right=Math.min(p.w,x+cell),bottom=Math.min(p.h,y+cell)
      pixels+=(right-x)*(bottom-y)
      for(let j=y*p.w;j<bottom*p.w;j+=p.w)
        buffer.fill(255,j+(flip?p.w-right:x),j+(flip?p.w-x:right))
    }
    return pixels
  }
  return {texture,witnesses,paint,supports}
}

// A matching border, title or legend can predict the image corners even
// when the actual data are unrelated. Count local structure on EITHER
// side of the transform, so a line opposite a blank cell is a mismatch.
export function wholeSupport(p,q,m){
  const z=m.matrix.slice()
  if(!m.points){
    // fullMatch maps image edges. patch() samples pixel centres.
    z[4]+=(z[0]+z[2]-1)/2;z[5]+=(z[1]+z[3]-1)/2
  }
  const size=Math.max(9,Math.ceil(Math.max(p.w,p.h)/30))
  const radius=Math.floor(size/2),step=Math.max(1,Math.floor(size/9))
  let count=0,good=0,core=0,matchedCore=0
  for(let y=radius;y<p.h;y+=size)for(let x=radius;x<p.w;x+=size){
    const score=patch(p,q,z,x,y,radius,step,true)
    if(score===null)continue
    const pass=score>=.72
    count++;if(pass)good++
    if(x>.15*p.w&&x<.9*p.w&&y>.15*p.h&&y<.85*p.h){
      core++;if(pass)matchedCore++
    }
  }
  // A near-perfect whole-thumbnail measurement still carries evidence
  // on exceptionally faint imagery with too few high-variance cells.
  // Never apply this exception to a model fitted from local features.
  const faint=!m.points&&m.correlation>=.995&&good===count
  const ok=count<4?faint:good>=.82*count&&(core<5||matchedCore>=.78*core)
  return {count,good,core,matchedCore,ok}
}
