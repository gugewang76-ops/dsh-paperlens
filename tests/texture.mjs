// Deterministic synthetic textures. No content from a manuscript.
export function texture(seed,w=560,h=400){
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
  const gray=Uint8Array.from({length:w*h},()=>23+rand()*23)
  for(let k=0;k<1200;k++){
    const x=rand()*w,y=rand()*h,r=1+rand()**2*10,amp=75+rand()*160
    for(let j=Math.max(0,Math.floor(y-r-1));j<=Math.min(h-1,y+r);j++)
    for(let i=Math.max(0,Math.floor(x-r-1));i<=Math.min(w-1,x+r);i++){
      const d=Math.hypot(i-x,j-y)/r
      if(d<1)gray[j*w+i]=Math.min(255,gray[j*w+i]+amp*(.38+.62*Math.sin(Math.PI*d))*(Math.min(1,(1-d)*5)))
    }
  }
  return {w,h,width:w,height:h,gray,name:'synthetic'}
}
export function insert(p,q,{angle=0,scale=1,mirror=false,sx=165,sy=150,dx=350,dy=227,w=235,h=178,brightness=0}={}){
  const c=Math.cos(angle*Math.PI/180)/scale,s=Math.sin(angle*Math.PI/180)/scale
  for(let y=0;y<q.h;y++) for(let x=0;x<q.w;x++){
    const u0=(c*(x-dx)+s*(y-dy))*(mirror?-1:1), v0=c*(y-dy)-s*(x-dx)
    if(Math.abs(u0)>w/2||Math.abs(v0)>h/2)continue
    const u=u0+sx,v=v0+sy,i=Math.floor(u),j=Math.floor(v)
    if(i<0||j<0||i>=p.w-1||j>=p.h-1) continue
    const a=u-i,b=v-j,k=j*p.w+i,g=p.gray
    const g2=(1-b)*((1-a)*g[k]+a*g[k+1])+b*((1-a)*g[k+p.w]+a*g[k+p.w+1])
    q.gray[y*q.w+x]=Math.min(255,Math.max(0,Math.round(g2+brightness)))
  }
  return q
}
