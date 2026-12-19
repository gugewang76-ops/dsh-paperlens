// Synthetic pattern controls only. The detector never receives the generator,
// seed, annotated coordinates or expected interpretation.
export const examples=Object.freeze({
  blot:{name:'Western blot 条带',short:'条带',note:'相似泳道、条带边缘和浅色背景',seed:7327},
  sparse:{name:'稀疏荧光',short:'荧光',note:'暗底上分散的亮点与细小光晕',seed:14533},
  faint:{name:'低对比度',short:'弱纹理',note:'灰度接近的连续纹理与轻微噪声',seed:20809}
})
const width=552,height=324,clamp=x=>Math.min(255,Math.max(0,Math.round(x)))
const stream=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
function layer(random,d){
  const n=Math.ceil(width/d)+2
  const v=Float32Array.from({length:n*(Math.ceil(height/d)+2)},()=>2*random()-1)
  return (x,y)=>{
    const a=x/d,b=y/d,i=Math.floor(a),j=Math.floor(b),u=a-i,t=b-j,k=i+n*j
    return (v[k]*(1-u)+v[k+1]*u)*(1-t)+(v[k+n]*(1-u)+v[k+n+1]*u)*t
  }
}
function bands(noise,rand,options){
  const base=203+rand()*28,bias=rand()*6-3
  const rows=Array.from({length:3},(_,row)=>Array.from({length:9},(_,lane)=>({
    x:36+60*lane+rand()*6-3,y:80+90*row+rand()*8-4+bias*(lane-4)*.25,
    a:15+rand()*9,b:3.5+rand()*5.7,angle:rand()*.18-.09,
    intensity:66+rand()*131,curve:rand()*5-2.5,phase:rand()*7
  })))
  return (x,y)=>{
    const z=rows[Math.min(2,Math.max(0,Math.round((y-80)/90)))][Math.min(8,Math.max(0,Math.round((x-36)/60)))]
    const u=(x-z.x)/z.a,shift=z.curve*u*u+z.angle*(x-z.x)+Math.sin(z.phase+u*3)*.85
    const v=(y-z.y-shift-noise[1](x,y)*.95)/z.b
    const shape=Math.exp(-.83*u**4-.65*v*v)
    const grain=1.7*noise[0](x,y)+1.9*noise[2](x,y)+5*noise[3](x,y)
    const body=z.intensity*(1+.18*noise[1](x,y)+.092*noise[0](x,y))*shape
    return base+grain-body*(options.faded?.50:1)+(rand()-.5)*5
  }
}
function spots(noise,rand,options){
  const field=new Float32Array(width*height)
  const count=options.thin?48:104
  for(let i=0;i<count;i++){
    const cx=12+rand()*(width-24),cy=37+rand()*(height-57)
    const a=1+rand()*3.6,b=a*(.62+rand()*.65)
    const light=(63+rand()*159)*(options.faded?.55:1)
    const angle=rand()*Math.PI,c=Math.cos(angle),s=Math.sin(angle)
    for(let y=Math.max(0,Math.floor(cy-19));y<Math.min(cy+20,height);y++)
      for(let x=Math.max(0,Math.floor(cx-19));x<Math.min(cx+20,width);x++){
        const dx=x-cx,dy=y-cy,u=(c*dx+s*dy)/a,v=(c*dy-s*dx)/b
        const d=u*u+v*v
        field[y*width+x]+=light*(.88*Math.exp(-.78*d)+.12*Math.exp(-.17*d))*(1+.12*noise[0](x,y))
      }
  }
  return (x,y)=>7+field[y*width+x]+(rand()-.5)*3+.94*noise[2](x,y)
}
function faintField(noise,rand,options){
  const base=111+rand()*34,gain=options.faded?.55:1
  return (x,y)=>base+gain*(4*noise[0](x,y)+6*noise[1](x,y)+8*noise[2](x,y)+8*noise[3](x,y))+(rand()-.5)*2
}
export function synthetic(type,seed,options={}){
  const rand=stream(seed),noise=[2,5,13,31].map(d=>layer(rand,d))
  const fn=({blot:bands,sparse:spots,faint:faintField})[type](noise,rand,options)
  const gray=new Uint8Array(width*height)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)gray[y*width+x]=clamp(fn(x,y))
  return {w:width,h:height,width,height,gray}
}

// A small fixed bitmap font keeps these controls independent of browser fonts.
const digits=['75557','26227','71747','71717','55711','74717','74757','71111','75757','75717']
function label(f,text,x,y,ink,k=3){
  for(const c of text){
    const rows=digits[Number(c)]
    if(rows)for(let j=0;j<5;j++)for(let i=0;i<3;i++)if(+rows[j]&(4>>i))
      for(let t=0;t<k;t++){
        const p=(y+j*k+t)*f.w+x+i*k
        f.gray.fill(ink,p,p+k)
      }
    x+=4*k
  }
}
export function annotate(f,type){
  const dark=type==='sparse',ink=dark?241:40
  f.gray.fill(dark?6:type==='faint'?132:238,0,f.w*29)
  if(type==='blot'){
    for(let i=0;i<9;i++)label(f,String(i+1),32+i*60,7,ink)
  }else{
    label(f,'20',f.w-133,8,ink)
    for(let y=13;y<17;y++)f.gray.fill(ink,y*f.w+f.w-100,y*f.w+f.w-16)
  }
  return f
}
export function copyPatch(src,dst,truth,seed=127){
  const {sx,sy,dx,dy,w,h,angle,scale,mirror,shift=0,noise=0}=truth
  const c=Math.cos(angle*Math.PI/180)/scale,s=Math.sin(angle*Math.PI/180)/scale
  const input=src===dst?src.gray.slice():src.gray,rand=stream(seed)
  for(let y=0;y<dst.h;y++)for(let x=0;x<dst.w;x++){
    const X=x-dx,Y=y-dy,u=(X*c+Y*s)*(mirror?-1:1),v=Y*c-X*s
    if(Math.abs(u)>w/2||Math.abs(v)>h/2)continue
    const px=u+sx,py=v+sy,i=Math.floor(px),j=Math.floor(py)
    if(i<0||j<0||i>=src.w-1||j>=src.h-1)continue
    const a=px-i,b=py-j,k=j*src.w+i
    const val=(1-b)*((1-a)*input[k]+a*input[k+1])+b*((1-a)*input[k+src.w]+a*input[k+src.w+1])
    dst.gray[y*dst.w+x]=clamp(val+shift+(rand()-.5)*noise)
  }
  return dst
}
export const poses=Object.freeze({
  blot:{sx:148,sy:124,dx:390,dy:216,w:224,h:158,angle:5,scale:.94,mirror:false},
  sparse:{sx:154,sy:156,dx:388,dy:179,w:234,h:182,angle:23,scale:.87,mirror:false},
  faint:{sx:156,sy:145,dx:386,dy:195,w:222,h:166,angle:-17,scale:1.05,mirror:false}
})
export function studyImages(type,seed=examples[type].seed){
  const frames=[0,1,2].map((id)=>synthetic(type,seed+113*id))
  const pair={...poses[type]}
  const intra={sx:126,sy:128,dx:411,dy:213,w:202,h:150,angle:0,scale:1,mirror:false}
  copyPatch(frames[0],frames[1],pair)
  copyPatch(frames[2],frames[2],intra)
  frames.forEach((f,i)=>{
    annotate(f,type)
    f.name=examples[type].short+'-'+('ABC'[i])+'.png'
  })
  return {frames,targets:[{source:0,target:1,...pair},{source:2,target:2,...intra}]}
}
