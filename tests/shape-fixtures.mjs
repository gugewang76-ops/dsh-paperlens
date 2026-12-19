// Hard negative pairs: common labels, symbols or templates, no copied
// texture or recorded pixels. Both members use independently drawn noise.
import {texture,insert} from './texture.mjs'
import {rng,color} from './field-scene.mjs'

function mark(f,cx,cy,r,v,shape,random){
  const left=Math.max(0,Math.floor(cx-r-2)),right=Math.min(f.w-1,Math.ceil(cx+r+2))
  const top=Math.max(0,Math.floor(cy-r-2)),end=Math.min(f.h-1,Math.ceil(cy+r+2))
  for(let y=top;y<=end;y++)for(let x=left;x<=right;x++){
    const dx=Math.abs(x-cx),dy=Math.abs(y-cy),d=Math.hypot(dx,dy)
    if(d>r+1)continue
    const edge=shape==='ring'?Math.abs(d-.78*r)-.22*r:
      shape==='cross'?Math.max(Math.min(dx,dy)-1.8,Math.max(dx,dy)-r):d-r
    const a=Math.min(1,Math.max(0,.5-edge))
    const k=y*f.w+x
    f.gray[k]=color((1-a)*f.gray[k]+a*(v+16*random()-8))
  }
}
function draw(kind,seed,member){
  const unique=seed+100007*member,rand=rng(unique),common=rng(seed+6000000)
  const w=428,h=324
  const f=kind==='grid'?{w,h,gray:Uint8Array.from({length:w*h},()=>25+rand()*34)}:texture(unique,w,h)
  const cx=member?237:142,cy=member?172:119
  const scale=member?.82:1,angle=member?.43:0
  const c=scale*Math.cos(angle),s=scale*Math.sin(angle)
  const stamp=(x,y,r,level,shape)=>mark(f,cx+c*x-s*y,cy+s*x+c*y,r*scale,level,shape,rand)
  if(kind==='grid'){
    // Identical dot spacing with independent intensities and missing dots.
    for(let j=0;j<13;j++)for(let i=0;i<17;i++){
      if(rand()<.32)continue
      mark(f,16+24*i+3*member,16+24*j,4+rand()*4,109+rand()*132,'disk',rand)
    }
  }else if(kind==='triangle'){
    for(const [x,y,r,v] of [[-22,-12,10,210],[15,-16,8,175],[-7,21,6,148]])stamp(x,y,r,v,'disk')
  }else if(kind==='corners'){
    for(const x of [-46,46])for(const y of [-31,31])stamp(x,y,10,214,'cross')
  }else if(kind==='symbols'){
    for(let i=0;i<5;i++)stamp(20*i-40,0,8,211-15*i,['ring','disk','cross'][i%3])
  }else if(kind==='constellation'){
    for(let i=0;i<11;i++)stamp(116*common()-58,87*common()-43,3+6*common(),160+65*common(),'disk')
  }
  return f
}
export function hardNegatives(){
  const result=[]
  for(const [k,kind] of ['triangle','grid','corners','symbols','constellation'].entries()){
    for(let i=0;i<5;i++){
      const seed=441529+6767*k+i*311
      result.push({kind,seed,frames:[draw(kind,seed,0),draw(kind,seed,1)]})
    }
  }
  return result
}
function lattice(seed,member,spacing,degrees){
  const rand=rng(seed+member*15411),angle=degrees*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
  const w=428,h=324,gray=Uint8Array.from({length:w*h},()=>25+rand()*31)
  const f={w,h,gray},span=Math.ceil(Math.hypot(w,h)/spacing/2)+1
  for(let j=-span;j<=span;j++)for(let i=-span;i<=span;i++){
    if(rand()<.26)continue
    const x=w/2+spacing*(i*c-j*s)+member*6,y=h/2+spacing*(i*s+j*c)+member*3
    mark(f,x,y,(.15+.18*rand())*spacing,116+rand()*116,'disk',rand)
  }
  return f
}
export function lattices(offset=0){
  const records=[]
  for(const [i,[spacing,turn]] of [[19,0],[27,0],[33,0],[24,11],[28,34],[21,-19],[25,0],[30,-9],[22,24],[18,0]].entries()){
    const seed=8000012+357*i+offset,source=lattice(seed,0,spacing,turn)
    const target=lattice(seed,1,spacing,turn)
    const t={sx:141,sy:136,dx:269,dy:165,w:174,h:127,angle:[0,14,-28,9,0][i%5],
      scale:[1,.86,1.09,.90,1][i%5],mirror:i===4||i===8,brightness:5}
    const copied=insert(source,{...target,gray:target.gray.slice()},t)
    records.push({kind:'array',seed,spacing,turn,frames:[source,target]})
    records.push({kind:'copied',seed,spacing,turn,t,frames:[source,copied]})
  }
  return records
}
