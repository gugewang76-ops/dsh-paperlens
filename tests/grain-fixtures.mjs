// These synthetic tests are separate from the matching code.
import {texture,insert} from './texture.mjs'
import {rng} from './field-scene.mjs'
import {fixtures,variants} from './general-fixtures.mjs'
export const original=variants(3049439).find(x=>x.name==='shrink-1').t
export const orders=[true,false].flatMap(reverse=>[true,false].map(on=>({reverse,on})))
// Alternate between small and larger inserts using independent sources.
// Width and height are measured before the similarity transform.
export function reductions(key,n){
  const r=rng(key),int=(a,b)=>a+Math.floor(r()*(b-a+1))
  return Array.from({length:n},(_,i)=>{
    const seed=key+i*997
    const t={seed,sx:int(97,332),sy:int(79,298),dx:int(112,460),dy:int(81,311),
      w:int(86,105),h:int(64,79),angle:(i%4<2?-1:1)*int(27,53),
      scale:int(56,66)/100,mirror:false,brightness:0}
    return {name:'reduction-'+(i+1),t,reverse:(i%2===1)}
  })
}
export function challenges(key,n){
  return reductions(key,n).map(({t,...item},i)=>({...item,name:'stress-'+(i+1),
    t:{...t,angle:((i*137+71)%355)-177,mirror:(i%4===1||i%4===2),
       brightness:(i%2?-1:1)*(8+i%13),scale:(53+(i*11)%19)/100}}))
}
export function referenceCases(){
  const t=original
  return [{},{angle:0},{scale:1},{angle:0,scale:1},{scale:.58},{scale:.7},{scale:.8},{angle:-39},{angle:-43},{angle:41},{w:107,h:82},{angle:-90},{angle:30},{mirror:true}]
    .map((args,k)=>({name:'controlled-'+k,t:{...t,...args}}))
}
// Similar fields and the same circular marks on independently drawn data.
// The fields share neither the background nor a copied image region.
export function controls(key,n){
 return Array.from({length:n},(_,i)=>({name:'control-'+(i+1),seed:key+997*i,
    type:['same-style','geometry','regular','labels','local-symbol','lookalike','dark','reversed'][i%8],reverse:(i%16)>=8}))
}
export function pictures(row){
 if(row.t&&!row.lattice)return fixtures(row.t)
 const {type,seed}=row
 const a=texture(seed),b=texture(seed+19),dst=texture(seed+41)
 const r=rng(seed+169)
 const shape={sx:213,sy:170,dx:359,dy:207,w:105,h:81,mirror:seed%3===0,angle:27+r()*37,scale:.55+.15*r()}
 if(type==='same-style')return [a,dst]
 const shade=(v)=>Math.min(255,Math.max(0,Math.round(v)))
 for(let j=-54;j<=54;j++)for(let i=-69;i<=69;i++){
  const k=(shape.sy+j)*a.w+shape.sx+i
  let d=Math.hypot(i,j)
  const dot=(x,y,k)=>Math.hypot(i-x,j-y)<k
  const mask=type==='geometry'||type==='reversed'?
    dot(-27,-12,7)||dot(0,16,6)||dot(12,-14,5)||dot(34,-2,5)||dot(-12,0,3):
    type==='regular'||type==='dark'?Math.hypot(i-14*Math.round(i/14),j-14*Math.round(j/14))<4.8:
    type==='local-symbol'?Math.abs(d-10)<2||(Math.abs(i)<15&&Math.abs(j)<=1)||(Math.abs(j)<15&&Math.abs(i)<=1):
    type==='labels'?(Math.abs(i+37)<2||Math.abs(j-24)<2||
      (Math.abs(j-24)<6&&i%12===0)||(Math.abs(i+37)<6&&j%12===0)||
      (i>=15&&i<=39&&Math.abs(j+22)<3)||dot(8,-22,4)):false
  for(const p of [a,b]){
   const v=p.gray[k]
   p.gray[k]=mask?shade(211+40*r()):type==='dark'?shade(16+.19*v+8*r()):v
  }
  if(type==='reversed'){a.gray[k]=255-a.gray[k];b.gray[k]=255-b.gray[k]}
 }
 return [a,insert(row.lattice?a:b,dst,shape)]
}
// Positive counterparts to the dark, repeated layout. Duplicate the
// actual field underneath the dots, not only the foreground marks.
export function arrayCopies(key,count){
 return Array.from({length:count},(_,i)=>{
  const seed=key+i*5393,r=rng(seed+169)
  const t={sx:213,sy:170,dx:359,dy:207,w:105,h:81,mirror:seed%3===0,angle:27+r()*37,scale:.55+.15*r()}
  return {name:'dots-'+(i+1),lattice:true,type:'dark',reverse:i%2===1,seed,t}
 })
}
