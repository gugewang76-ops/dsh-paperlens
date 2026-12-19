// Synthetic fixtures. Only the external scorer sees parameters or labels.
import {scene,color,rng} from './field-scene.mjs'
import {texture,insert} from './texture.mjs'
import {createHash} from 'node:crypto'
function frame(t,seed){
 return !t.type?texture(seed):scene(t.type,seed)
}
export function fixtures(t){
 const p=frame(t,t.seed),q=insert(p,frame(t,t.type?t.seed+67:6*t.seed+85),t)
 if(t.type){
   const random=rng(t.seed+5)
   for(let i=0;i<q.gray.length;i++)q.gray[i]=color(q.gray[i]*.88+11+(random()-.5)*10)
 }
 p.id=0;q.id=1
 return [p,q]
}
export const hashes=frames=>frames.map(f=>createHash('sha256').update(f.gray).digest('hex'))

const base={sx:172,sy:154,dx:344,dy:198,w:91,h:67,mirror:false,brightness:0}
export const original=[
  {name:'B13',t:{...base,seed:187,angle:69,scale:1.34,mirror:true}},
  {name:'B40',t:{...base,seed:513,angle:18,scale:.82,brightness:10}},
  {name:'B42',t:{...base,seed:513,angle:-38,scale:.59}},
  {name:'C12',t:{type:'strands',seed:16349,sx:195,sy:175,dx:373,dy:205,
    w:114,h:89,angle:43,scale:.72,mirror:false}}
]
// Eight independent pairs per condition. Shift centres, seeds, angle,
// exposure, scale and crop size. No source image from the original suite.
export function variants(offset=0){
  const cases=[]
  const rand=rng(492071+offset),int=(a,b)=>a+Math.floor(rand()*(b-a+1))
  for(const [family,angle,scale,mirror,light,type] of [
      ['flip',66,1.30,true,0],['light',21,.84,false,11],
      ['shrink',-40,.61,false,0],['noise',40,.74,false,0,'strands']]){
    for(let i=0;i<8;i++){
      const t={seed:int(25000,50000000),type,sx:int(98,300),sy:int(95,246),
        dx:int(230,431),dy:int(110,288),w:int(86,105)+(type?21:0),h:int(64,79)+(type?18:0),
        angle:angle+int(-13,13),scale:+(scale+int(-5,5)/100).toFixed(2),mirror,brightness:light?int(7,18):0}
      cases.push({name:family+'-'+(i+1),family,t})
    }
  }
  return cases
}
export function controls(offset=0){
  const groups=[]
  for(const [j,kind] of ['granular','strands','rough','smooth','motif','lookalike'].entries()){
    const frames=[]
    for(let i=0;i<5;i++){
      const seed=15739+j*613+i*831+offset
      let p=['strands','rough','smooth'].includes(kind)?scene(kind,seed):texture(seed)
      if(kind==='motif'){
        // A repeated small registration cross on different textured fields.
        const x0=128+i*24,y0=151+i*17
        for(let y=-11;y<=11;y++)for(let x=-11;x<=11;x++){
          const d=Math.hypot(x,y)
          p.gray[(y+y0)*p.w+x+x0]=Math.abs(d-8)<1.5||Math.abs(x*y)<2?238:46
        }
      }
      if(kind==='lookalike'){
        // Similar geometry and resampling, but entirely different pixels.
        p=insert(texture(seed+700000),p,{...base,angle:35+i*2,scale:.68,brightness:12})
      }
      frames.push(p)
    }
    groups.push({kind,frames})
  }
  return groups
}
