// A short crop can leave only one usable ORB neighbourhood. Its orientation
// and pyramid level may suggest a pose, but neither counts as a detection.
// Always require independent spread and raw pixel agreement away from it.
import {normalMatrix,mapPoint,patch,spread} from './registration.js'
import {validateFilament} from './filament.js'
import {grid,refine,inverseMatrix,recenter} from './compact.js'
import {detailSupport,supportsGrid} from './signal.js'

function companion(seed,pairs){
  // A weaker descriptor needs a second match, potentially beyond the
  // ordinary fine shortlist, agreeing on direction, zoom and position.
  const c=Math.cos(seed.turn),s=Math.sin(seed.turn)
  for(let i=0;i<Math.min(pairs.length,420);i++){
    const z=pairs[i]
    if(z.d>62)break
    if(z===seed)continue
    const dx=z.x-seed.x,dy=z.y-seed.y,r2=dx*dx+dy*dy
    if(r2<12**2||r2>128**2||Math.cos(z.turn-seed.turn)<.89)continue
    const du=z.u-seed.u,dv=z.v-seed.v
    const a=(dx*du+dy*dv)/r2,b=(dx*dv-dy*du)/r2,scale=Math.hypot(a,b)
    if(scale<.42||scale>2.35||Math.abs(scale/seed.zoom-1)>.24||Math.abs(scale/z.zoom-1)>.24)continue
    if(c*a+s*b>.965*scale&&Math.cos(z.turn)*a+Math.sin(z.turn)*b>.965*scale)return true
  }
  return false
}
function proposals(p,q,ordinary,secondary,self,reserve){
  const ranked=[]
  for(const batch of [...ordinary,...secondary]){
    const {pairs,flip,weak}=batch
    const other=reserve&&(ordinary.includes(batch)?secondary:ordinary).find(b=>b.flip===flip)?.pairs
    for(let i=0;i<Math.min(360,pairs.length);i++){
      const z=pairs[i]
      if(z.d>58)break
      if(z.zoom<.44||z.zoom>2.28)continue
      const x=Math.round(flip?p.w-1-z.x:z.x),y=Math.round(z.y)
      if(self&&Math.hypot(x-z.u,y-z.v)<55)continue
      const a=z.zoom*Math.cos(z.turn),b=z.zoom*Math.sin(z.turn)
      const m=normalMatrix({a,b,x:z.u-a*z.x+b*z.y,y:z.v-b*z.x-a*z.y},flip,p.w)
      const score=patch(p,q,m,x,y,10,2)
      if(score===null||score<.54)continue
      const agrees=companion(z,pairs)
      if((weak||z.d>41)&&!agrees){
        // Reuse the existing pixel score. Do not let these weaker seeds
        // compete for any of the original shortlist or its time budget.
        if(other?.length&&score>=.70&&companion(z,other)){
          reserve.push({x,y,m,flip,quality:score-.009*z.d,supplement:'scales'})
        }
        continue
      }
      ranked.push({x,y,m,flip,quality:score-.009*z.d+(agrees ? .48 : 0)})
    }
  }
  return ranked.sort((a,b)=>b.quality-a.quality).slice(0,18)
}
function distantSupport(p,q,m,cx,cy,windows,self,guard,dense){
  // Disjoint 13 x 13 source tiles, excluding all three
  // fitting windows. An isolated motif cannot provide these witnesses.
  const pts=[]
  const reach=dense?52:26
  const margin=6*(Math.abs(m[0])+Math.abs(m[2]))
  for(let j=-reach;j<=reach;j+=13)for(let i=-reach;i<=reach;i+=13){
    if(Math.max(Math.abs(i),Math.abs(j))<26)continue
    const x=cx+i,y=cy+j
    if(windows.some(([a,b,r])=>Math.max(Math.abs(x-a),Math.abs(y-b))<=r+6))continue
    if(x<6||y<6||x>=p.w-6||y>=p.h-6)continue
    const [u,v]=mapPoint(m,x,y)
    if(u<margin||v<margin||u>=q.w-1-margin||v>=q.h-1-margin)continue
    if(self&&Math.hypot(x-u,y-v)<42)continue
    const score=patch(p,q,m,x,y,6,1)
    if(score===null||score<.82)continue
    if(guard&&!guard.supports(p,q,m,x,y))continue
    pts.push({x,y})
  }
  const needed=dense?10:self?7:5
  return pts.length>=needed&&spread(pts)>(dense?100:65)?pts.length:0
}
// Two remote corners of a crop can each have a nearly tied neighbour.
// Keep the normal ratio test intact. For additional fine-scale candidates,
// require agreement in both endpoint orientations, both scales and multiple
// intervening patches. Angular bins bound the cost on repeated textures.
function linkedProposals(p,q,lists){
  const candidates=[]
  for(const {near,flip} of lists){
    if(!near?.length)continue
    const bins=Array.from({length:24},()=>[])
    const bucket=angle=>Math.floor(angle*12/Math.PI+48)%24
    const seeds=[]
    for(const z of near){
      bins[bucket(z.turn)].push(z)
      if(z.anchor)seeds.push(z)
    }
    seeds.sort((a,b)=>a.d-b.d)
    // Identical legends can generate thousands of equivalent transforms.
    // Bound the expensive pixel checks separately for each orientation.
    let tried=0,passed=0
    scan:for(const k of seeds.slice(0,512)){
      const group=bucket(k.turn),cos=Math.cos(k.turn),sin=Math.sin(k.turn)
      for(let shift=-1;shift<=1;shift++)for(const z of bins[(group+shift+24)%24]){
        const dx=z.x-k.x,dy=z.y-k.y,r=dx*dx+dy*dy
        if(r<20**2||r>128**2||Math.abs(z.zoom/k.zoom-1)>.25)continue
        const du=z.u-k.u,dv=z.v-k.v
        if(du*du+dv*dv<18**2)continue
        const a=(dx*du+dy*dv)/r,b=(dx*dv-dy*du)/r,scale=Math.hypot(a,b)
        if(scale<.48||scale>2.08||Math.abs(scale/k.zoom-1)>.18||Math.abs(scale/z.zoom-1)>.24)continue
        if(cos*a+sin*b<.985*scale||Math.cos(z.turn)*a+Math.sin(z.turn)*b<.985*scale)continue
        const m=normalMatrix({a,b,x:k.u-a*k.x+b*k.y,y:k.v-b*k.x-a*k.y},flip,p.w)
        const point=t=>[Math.round(flip?p.w-1-k.x-dx*t:k.x+dx*t),Math.round(k.y+dy*t)]
        if(++tried>256||passed>=32)break scan
        const [x,y]=point(.5),score=patch(p,q,m,x,y,12,2)
        if(!(score>=.78))continue
        if(![.25,.75].every(t=>patch(p,q,m,...point(t),8,2)>=.75))continue
        passed++
        candidates.push({x,y,m,flip,quality:score-.004*(k.d+z.d),linked:true})
      }
    }
  }
  return candidates.sort((a,b)=>b.quality-a.quality).slice(0,8)
}
// On a strong reduction, upsampling the small image blurs fine detail
// twice. Check a square INSIDE the matched box directly at target pixel
// centers. Every sample is compared to one interpolation of the source.
function reducedDetail(p,q,out){
  const [[x0,y0],,[x1,y1]]=out.areaA
  const width=(x1-x0)*p.w,height=(y1-y0)*p.h
  const [x,y]=mapPoint(out.matrix,(x0+x1)*p.w/2,(y0+y1)*p.h/2)
  const inv=inverseMatrix(out.matrix)
  const r=Math.floor(Math.min(width,height)*.5/(Math.abs(inv[0])+Math.abs(inv[2])))
  if(r<10)return
  const areaA=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[(x+a*r)/q.w,(y+b*r)/q.h])
  return detailSupport(q,p,{matrix:inv,scale:1/out.scale,areaA})
}
function alignSeed(p,q,seed,radius){
  let {x,y,m,flip}=seed
  m=refine(p,q,m,x,y,radius)
  if(!m)return
  const windows=[[x,y,radius]]
  for(const r of [14,18]){
    const centre=recenter(p,q,m,x,y)
    if(!centre){m=null;break}
    x=centre[0];y=centre[1]
    windows.push([x,y,r])
    m=refine(p,q,m,x,y,r)
    if(!m)break
  }
  if(!m)return
  return {p,q,x,y,m,flip,windows}
}
function verify(p,q,seeds,self,guard,poses){
  for(const seed of seeds){
    for(const radius of [12,8]){
      const fit=alignSeed(p,q,seed,radius)
      if(!fit)continue
      let {x,y,m,flip,windows}=fit
      if(poses&&poses.length<8)poses.push(fit)
      for(const dense of [false,true]){
        // A masked middle leaves two strips. Widen the search for the
        // common centre, keep the guard and ask for *more* evidence.
        if(dense){
          // A supplemental seed can also need finer sampling after
          // downsizing, independently of the annotation filter.
          if(self||(!guard&&!seed.supplement))continue
          const centre=recenter(p,q,m,x,y,54)
          if(!centre)continue
          x=centre[0];y=centre[1]
        }
        const outerTiles=distantSupport(p,q,m,x,y,windows,self,guard,dense)
        if(!outerTiles)continue
        const out=grid(p,q,m,x,y,flip,self,guard,dense)
        if(!out||out.points<(dense?24:self?25:20)||out.correlation<(self ? .95 : .90))continue
        const v=detailSupport(p,q,out)
        if(v.quiet>.64*v.n||v.levels<.70||v.detail<.50||!supportsGrid(p,q,out,guard,v))continue
        if(seed.linked&&(outerTiles<7||out.points<24||out.correlation<.94||v.levels<.80))continue
        if(seed.supplement){
          // The additional locators need coherent background detail too.
          if(outerTiles<7||v.levels<.76||v.detail<.56||v.background<.16)continue
          if(seed.supplement==='regions'?(out.points<24||out.correlation<.94):(out.points<22||out.correlation<.92))continue
        }
        let reverseDetail=false
        if(dense&&(v.levels<.8||v.detail<.65||v.background<.24)){
          // This exception requires a much stronger target-side check.
          // The spread, full-grid, annotation and foreground checks stand.
          if(!seed.supplement||out.scale>.80||out.points<32||out.correlation<.96||outerTiles<10)continue
          const dst=reducedDetail(p,q,out)
          if(!dst||dst.n<400||dst.levels<.95||dst.detail<.88||dst.background<.42)continue
          reverseDetail=true
        }
        return {...out,...(reverseDetail?{reverseDetail}:{}),...(seed.supplement?{support:seed.supplement}:{}),method:'fragment',outerTiles,denseGrid:dense,...(seed.linked?{linked:true}:{})}
      }
    }
  }
}
export function fragmentCompare(p,q,ordinary,secondary,self,guard,inverse=[],reserve,poses){
  const out=verify(p,q,proposals(p,q,ordinary,secondary,self,self?null:reserve),self,guard,poses)
  if(out||self)return out
  const other=verify(q,p,proposals(q,p,[],inverse,false),false,guard,poses)
  if(!other)return verify(p,q,linkedProposals(p,q,inverse),false,guard,poses)
  return reversed(other)
}
export function reversed(other){
  // Return the geometry and evidence in the user's original A to B order.
  return {...other,reverseFit:true,matrix:inverseMatrix(other.matrix),
    angle:other.mirror?other.angle:-other.angle,scale:1/other.scale,
    areaA:other.areaB,areaB:other.areaA,anchors:other.anchors.map(([x,y,u,v])=>[u,v,x,y])}
}
export function supplementalMatch(p,q,reserve,propose,guard){
  if(reserve.length){
    const best=reserve.sort((a,b)=>b.quality-a.quality).slice(0,6)
    const match=verify(p,q,best,false,guard)
    if(match)return match
  }
  for(const seed of propose(p,q)){
    const [a,b]=seed.reverse?[q,p]:[p,q]
    const m=verify(a,b,[{...seed,supplement:'regions'}],false,guard)
    if(m)return seed.reverse?reversed(m):m
  }
}

// ORB pyramid levels are discrete. In particular a reduction can produce
// equal keypoint sizes. Reuse close matches in reverse without another
// extraction or nearest-neighbour search. Never accept a seed on its own.
export function filamentCompare(p,q,poses,batches,guard,segments){
  const check=fit=>{
    const result=validateFilament(fit,guard)
    if(!result)return
    return result.first===p?result.match:reversed(result.match)
  }
  for(const pose of poses){
    const m=check(pose)
    if(m)return m
  }
  poses.length=0
  const inverse=batches.map(({pairs,flip})=>({flip,pairs:pairs.slice(0,100)
    .filter(z=>z.d<=41&&z.zoom<=1)
    .map(z=>({x:flip?q.w-1-z.u:z.u,y:z.v,u:flip?p.w-1-z.x:z.x,v:z.y,
      zoom:1/z.zoom,turn:flip?z.turn:-z.turn,d:z.d}))}))
  for(const seed of proposals(q,p,inverse,[],false)){
    for(const radius of [12,8]){
      const fit=alignSeed(q,p,seed,radius)
      if(!fit)continue
      const m=check(fit)
      if(m)return m
    }
  }
  if(segments)for(const seed of segments(p,q)){
    const [a,b]=seed.reverse?[q,p]:[p,q]
    for(const radius of [12,8]){
      const fit=alignSeed(a,b,seed,radius)
      if(!fit)continue
      const m=check(fit)
      if(m)return m
    }
  }
}
