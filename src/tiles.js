// Small integer translations can preserve the raw texture even if
// there are too few corners for ORB. Hashes only shortlist translations.
// A vote requires equality of every pixel in a 9 x 9 tile, in both planes.
import {spread} from './registration.js'
const radius=4
function indexTiles(p){
  const {gray:g,w,h}=p,map=new Map()
  const limit=Math.min(.04,7000/(w*h))*4294967296
  for(let y=radius;y<h-radius;y++)for(let i=y*w+radius,end=y*w+w-radius;i<end;i++){
    // Content-based subsampling is invariant to an integer translation.
    const a=g[i-3]|g[i-2*w-1]<<8|g[i+3*w+2]<<16|g[i+1]<<24
    const b=g[i+3]|g[i-3*w+2]<<8|g[i+2*w-2]<<16|g[i+w]<<24
    if(a===b)continue
    let key=Math.imul(a^0x9e3779b9,0x85ebca6b)^Math.imul(b,0xc2b2ae35)
    key=Math.imul(key^(key>>>16),0x27d4eb2d)>>>0
    if(key>=limit)continue
    // Keep the first two positions for self-copies. A third occurrence
    // is ambiguous and disqualifies the tile in both search modes.
    if(map.has(key)){
      const old=map.get(key)
      if(old!==-1)map.set(key,Array.isArray(old)?-1:[old,i])
      continue
    }
    if(map.size<9000)map.set(key,i)
  }
  return map
}
function sameTile(p,q,a,b,hist){
  hist.fill(0)
  let distinct=0,flat=0,most=0,second=0,lo=255,hi=0
  for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
    const k=a+i+j*p.w,v=p.gray[k]
    if(v!==q.gray[b+i+j*q.w])return false
    lo=Math.min(lo,v);hi=Math.max(hi,v)
    if(hi-lo>38)return false
    if(!hist[v]++)distinct++
    if(i!==-radius&&j!==-radius&&v===p.gray[k-1]&&v===p.gray[k-p.w])flat++
  }
  // This route is for low-amplitude continuous texture. Sharp edges
  // remain the responsibility of the normal verified image matcher.
  // Text, tick marks, filled symbols and flat digital backgrounds tend
  // to consist mostly of plateaus and a few uniform ink colours.
  if(distinct<4||flat>16)return false
  for(const count of hist){
    if(count>most){second=most;most=count}
    else if(count>second)second=count
  }
  if(most>=41||most+second>=65)return false
  // JPEG ringing can produce detailed tiles around a single label.
  // Demand non-flat, low-amplitude context beyond the matched tile.
  const x=a%p.w,y=Math.floor(a/p.w)
  if(x<11||x>=p.w-11||y<11||y>=p.h-11)return false
  let plateau=0,ink=0
  for(let j=-10;j<=10;j++)for(let i=-10;i<=10;i++){
    const k=a+i+j*p.w,v=p.gray[k]
    if(v===p.gray[k-1]&&v===p.gray[k-p.w])plateau++
    if(v>hi+22||v<lo-22)ink++
  }
  return plateau<135&&ink<28
}
function describe(p,q,items){
  const {dx,dy}=items[0],pts=[],used=new Set()
  for(const pt of items){
    const key=(pt.x>>3)+256*(pt.y>>3)
    if(!used.has(key)){used.add(key);pts.push(pt)}
  }
  if(pts.length<7||spread(pts)<44)return
  const xs=pts.map(t=>t.x),ys=pts.map(t=>t.y)
  const x0=Math.min(...xs)-radius,y0=Math.min(...ys)-radius
  const x1=Math.max(...xs)+radius,y1=Math.max(...ys)+radius
  const area=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
  if(Math.min(x1-x0,y1-y0)<29||(x1-x0)*(y1-y0)<1300)return
  const norm=(x,y)=>[(x+dx)/q.w,(y+dy)/q.h]
  return {method:'tiles',matrix:[1,0,0,1,dx,dy],angle:0,scale:1,mirror:false,
    correlation:1,points:pts.length,full:false,areaA:area.map(([x,y])=>[x/p.w,y/p.h]),
    areaB:area.map(([x,y])=>norm(x,y)),
    anchors:pts.filter((_,i)=>i%Math.ceil(pts.length/20)===0).map(({x,y})=>[x/p.w,y/p.h,...norm(x,y)])}
}
export function exactFinder(){
  const cache=new WeakMap(),hist=new Uint8Array(256)
  const get=p=>{
    if(!cache.has(p))cache.set(p,indexTiles(p))
    return cache.get(p)
  }
  return (p,q)=>{
    const a=get(p),b=get(q),groups=new Map()
    for(const [key,value] of a){
      let pos,other
      if(p===q){
        if(!Array.isArray(value))continue
        pos=value[0];other=value[1]
        if(other%q.w<pos%p.w)[pos,other]=[other,pos]
      }else{
        pos=value;other=b.get(key)
        if(!Number.isInteger(other)||other<0||!Number.isInteger(pos)||pos<0)continue
      }
      const x=pos%p.w,y=Math.floor(pos/p.w),dx=other%q.w-x,dy=Math.floor(other/q.w)-y
      if(p===q&&Math.hypot(dx,dy)<30)continue
      if(!sameTile(p,q,pos,other,hist))continue
      const id=dy*4096+dx
      if(!groups.has(id))groups.set(id,[])
      groups.get(id).push({x,y,dx,dy})
    }
    for(const hits of [...groups.values()].sort((a,b)=>b.length-a.length)){
      const out=describe(p,q,hits)
      if(out)return out
    }
  }
}
