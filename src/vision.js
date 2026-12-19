import {grainProposer,reviewArray} from './grain.js'
import {segmentProposer} from './segments.js'
import {uncorroboratedContours} from './filament.js'
import {regionProposer} from './regions.js'
import {nearest} from './nearest.js'
import {mixedTexture,distribute} from './distribute.js'
import {backgroundLevel,backgroundPlane,backgroundMatch} from './background.js'
import {shortModels} from './short-models.js'
import {exactFinder} from './tiles.js'
import {sparseVerifier,independent,confirmsTexture,spotMatcher} from './signal.js'
import {annotationFilter,wholeSupport} from './annotations.js'
import {fragmentCompare,supplementalMatch,filamentCompare,reversed} from './fragment.js'
import {compactCompare,smallGrid,smoothGrid,polishLocal} from './compact.js'
import { globalCompare, localCompare, thumb, fullMatch } from './registration.js'
import {describeMatch} from './match-display.js'
import {add,warn} from './model.js'

export function featureSet(cv,p,mirror=false,n=1250,fine=false,guard=null,special=''){
  const balanced=special==='balanced'
  const src=new cv.Mat(p.h,p.w,cv.CV_8UC1), mask=new cv.Mat(), desc=new cv.Mat()
  const detector=balanced ? new cv.ORB(n,1.20,6,15,1,2,cv.ORB_HARRIS_SCORE,25,12) :
    special==='granular' ? new cv.ORB(n,1.20,5,15,0,2,cv.ORB_HARRIS_SCORE,31,12) :
    fine ? new cv.ORB(n,1.21,6,15,3,2,cv.ORB_HARRIS_SCORE,31,9) : new cv.ORB(n,1.19,9,17,0,2,cv.ORB_HARRIS_SCORE,31,9)
  const keys=new cv.KeyPointVector()
  try{
    src.data.set(featurePlane(p))
    if(mirror)cv.flip(src,src,1)
    if(guard){
      mask.create(p.h,p.w,cv.CV_8UC1)
      if(guard.paint(p,mask.data,mirror)===0)return {points:[],desc,emptyMask:true}
    }
    detector.detectAndCompute(src,mask,keys,desc)
    if(balanced){
      const selected=distribute(cv,keys,desc,p.w)
      desc.delete()
      return selected
    }
    const points=Array.from({length: keys.size()},(_,i)=>{
      const key=keys.get(i)
      return {...key.pt,angle:key.angle,size:key.size}
    })
    return {points,desc}
  }catch(e){desc.delete();throw e}
  finally{keys.delete();src.delete();mask.delete();detector.delete()}
}
export function correspondences(cv,a,b,self=false,mirror=false,width=0,fine=false,inverse=null) {
  if(!a||!b||a.points.length<7||b.points.length<7)return []
  // Read both descriptors after extraction. No Mat view is kept across
  // OpenCV calls, which could replace the WebAssembly memory buffer.
  const left=a.desc.data32S,right=a===b?left:b.desc.data32S
  const matches=nearest(left,right,self),stride=self?6:2,out=[]
  for(let i=0;i<a.points.length;i++){
    let first=null,next=null
    for(let j=0;j<stride;j++){
      const entry=matches[i*stride+j],trainIdx=entry&65535
      const p=a.points[i],q=b.points[trainIdx]
      if(self&&Math.hypot((mirror?width-1-p.x:p.x)-q.x,p.y-q.y)<30)continue
      const m={trainIdx,queryIdx:i,distance:entry>>>16}
      if(first){next=m;break}
      first=m
    }
    if(inverse&&first&&next){
      // Keep a separate reserve of near ties. The main feature
      // matcher, ratio test and ordering remain unaffected.
      for(const hit of [first,next]){
        if(hit.distance>62)continue
        const p=a.points[hit.queryIdx],q=b.points[hit.trainIdx]
        const anchor=hit===first&&hit.distance<=54&&hit.distance<.96*next.distance
        inverse.near.push({x:p.x,y:p.y,u:q.x,v:q.y,d:hit.distance,anchor,
          turn:(q.angle-p.angle)*Math.PI/180,zoom:q.size/p.size})
        if(hit.distance>58)continue
        if(q.size<1.30*p.size||q.size>2.28*p.size)continue
        inverse.pairs.push({x:mirror?inverse.width-1-q.x:q.x,y:q.y,u:mirror?width-1-p.x:p.x,v:p.y,
          d:hit.distance,turn:(q.angle-p.angle)*(mirror?1:-1)*Math.PI/180,zoom:p.size/q.size})
      }
    }
    if(!first||!next||first.distance>67||first.distance>=(fine?.906:.81)*next.distance)continue
    const p=a.points[first.queryIdx],q=b.points[first.trainIdx]
    const x=mirror?width-1-p.x:p.x
    if(self && (x>q.x+4 || Math.abs(x-q.x)<=4&&p.y>=q.y))continue
    out.push({x:p.x,y:p.y,u:q.x,v:q.y,d:first.distance,target:first.trainIdx,turn:(q.angle-p.angle)*Math.PI/180,zoom:q.size/p.size})
  }
  const used=new Set()
  return out.sort((a,b)=>a.d-b.d).filter(m=>!used.has(m.target)&&used.add(m.target))
}

function finding(r,p,q,m,type){
  const same=p.id===q.id, duplicate=type==='binary',pixels=type==='pixels'
  const code=duplicate?'same-bytes':pixels?'same-pixels':same?'self-copy':m.full?'whole-similar':'local-overlap'
  const title=duplicate?'图像文件内容相同':pixels?'解码后画面相同':same?'同一张图中有两处相似区域':m.full?'两幅画面整体相似':'两幅图片局部重合'
  const scale=m.scale*p.w/p.width*q.width/q.w
  let detail=duplicate?'两份图像的 SHA-256 一致。':pixels?'按显示方向解码，并将透明区域置于白底后，像素摘要一致。':
    describeMatch(m,scale)
  const firstFig=r.images[p.id]?.fig,otherFig=r.images[q.id]?.fig
  if(firstFig&&otherFig&&firstFig!==otherFig)detail+=' 两图关联的编号不同（图 '+firstFig+' 与图 '+otherFig+'），请核对面板标签和共用对照说明。'
  add(r,'images',code,duplicate||pixels||m.full||(!m.compact&&m.points>=15)?'high':'medium',title,same?[p.name]:[p.name,q.name],detail,
    '对照原图与样本编号，区分原始图和排版副本、共用对照、插图放大及真正的误放。标框仅指示匹配范围。',{...m,source:p.id,target:q.id,originalScale:scale})
}

export async function inspectImages(r,frames,getCV,notify=()=>{}){
  if(!frames.length)return
  const mirrors=r.options.mirrors!==false, self=r.options.self!==false
  r.stats.planned=frames.length*(frames.length-1)/2
  let cv
  if(frames.length>1||self) {
    try {cv=await getCV()}
    catch(e){warn(r,'局部比对','图像计算组件加载失败，仅检查完全相同与整体相似。'+String(e).slice(0,120))}
  }
  const feature=(p,flip)=>flip&&p.forward?(p.reverse??=featureSet(cv,p,true)):p.forward
  const fineFeature=(p,flip)=>{
    const key=flip?'fineReverse':'fineForward'
    return p[key]??=featureSet(cv,p,flip,1560,true)
  }
  const granular=(p,flip)=>{
    const key=flip?'grainReverse':'grainForward'
    if(p[key])return p[key]
    const plane=backgroundPlane(p,p.baseline)
    return p[key]=featureSet(cv,{w:p.w,h:p.h,gray:p.gray,plane},flip,1600,false,null,'granular')
  }
  const guard=r.options.filterAnnotations===false?null:annotationFilter()
  r.stats.filteredLayouts=0
  const peaks=new WeakMap()
  const exact=exactFinder(),spots=spotMatcher(peaks)
  const confirmSparse=guard&&sparseVerifier(peaks)
  const dominated=new WeakMap()
  const needsMask=p=>{
    // Only re-extract features when the layout consumes a substantial
    // part of the actual feature budget. Cache per frame across pairs.
    if(!dominated.has(p)){
      const pts=p.forward?.points||[]
      let n=0,used=0
      for(let i=0;i<pts.length;i+=7){
        n++
        if(guard.texture(p,pts[i].x,pts[i].y))used++
      }
      dominated.set(p,n>0&&used<.70*n)
    }
    return dominated.get(p)
  }
  const masked=(p,flip)=>{
    const key=flip?'maskedReverse':'maskedForward'
    return p[key]??=featureSet(cv,p,flip,1250,false,guard)
  }
  const proposeRegions=regionProposer(mirrors),segments=segmentProposer(mirrors),grains=grainProposer(mirrors)
  const denseField=new WeakMap()
  const eligible=p=>{
    if(!denseField.has(p))denseField.set(p,mixedTexture(p))
    return denseField.get(p)
  }
  const balanced=(p,flip)=>{
    const key=flip?'fieldReverse':'fieldForward'
    return p[key]??=featureSet(cv,p,flip,5000,false,null,'balanced')
  }
  const compare=(p,q,same)=>{
    let rejected=false
    const full=!same&&globalCompare(p,q,mirrors)
    if(full){
      if(!guard||wholeSupport(p,q,full).ok)return full
      rejected=true
    }
    if(cv){
      const local=runLocal(p,q,same,()=>{rejected=true})
      if(local&&!local.full&&!same&&!local.method&&r.options.fine!==false&&
        p.forward&&q.forward&&eligible(p)&&eligible(q)&&uncorroboratedContours(p,q,local))return
      if(local?.compact&&!same&&r.options.fine!==false)return reviewArray(p,q,local,guard,mirrors,reversed)
      if(local)return same||r.options.fine===false?local:polishLocal(p,q,local,guard)
    }
    if(rejected)r.stats.filteredLayouts++
  }
  const runLocal=(p,q,same,reject)=>{
    let obscured=false
    const ordinary=[]
    const search=(method,pairs,flip)=>{
      const candidate=method(p,q,pairs,flip,same)
      if(candidate&&!candidate.full&&candidate.correlation<.97&&r.options.fine!==false){
        const center=(k,size)=>candidate.areaA.reduce((z,pt)=>z+pt[k]*size,0)/4
        const precise=spots(p,q,candidate.matrix,center(0,p.w),center(1,p.h),flip,same)
        if(precise)return precise
      }
      if(!guard)return candidate
      if(candidate?.full&&wholeSupport(p,q,candidate).ok&&independent(p,q,candidate))return candidate
      if(pairs.length<(method===compactCompare?2:same?10:7))return
      // With no initial alignment, filtering a few isolated pairs adds
      // little and would unnecessarily classify every unrelated image.
      if(!candidate&&pairs.length<(method===compactCompare?48:18))return
      // Refit after excluding annotation-heavy neighbourhoods. A common
      // legend can otherwise hide a second, independent transformation.
      const kept=guard.witnesses(p,q,pairs,flip)
      if(!candidate&&kept.length===pairs.length)return
      if(candidate){
        if(kept.length<.65*pairs.length){
          const supported=confirmSparse(p,q,candidate)||confirmsTexture(p,q,candidate)
          if(supported)return supported
        }
        reject()
        if(kept.length<.65*pairs.length)obscured=true
      }
      const fitted=independent(p,q,method(p,q,kept,flip,same,guard))
      if(fitted)return fitted
      if(candidate)return confirmsTexture(p,q,candidate)
    }
    for(const flip of mirrors?[false,true]:[false]){
      const pairs=correspondences(cv,feature(p,flip),q.forward,same,flip,p.w)
      ordinary.push({pairs,flip})
      const m=search(localCompare,pairs,flip)
      if(m)return m
    }
    if(r.options.fine!==false&&Math.min(p.w,p.h,q.w,q.h)>=64){
      const translated=exact(p,q)
      if(translated)return translated
    }
    // When a legend exhausts the ORB feature quota, removing its matches
    // alone cannot recover a small insert. Allocate features inside the
    // remaining texture and retry both orientations, once per image.
    if(obscured&&(needsMask(p)||needsMask(q))){
      const target=masked(q,false)
      if(!target.emptyMask)for(const flip of mirrors?[false,true]:[false]){
        const source=masked(p,flip)
        if(source.emptyMask)continue
        const pairs=correspondences(cv,source,target,same,flip,p.w)
        const m=independent(p,q,localCompare(p,q,guard.witnesses(p,q,pairs,flip),flip,same,guard))
        if(m)return m
      }
    }
    if(r.options.fine===false||Math.min(p.w,p.h,q.w,q.h)<90||!p.forward||!q.forward)return
    for(const {flip,pairs} of ordinary){
      for(const model of shortModels(p,pairs,flip,same)){
        const aligned=spots(p,q,model.m,model.x,model.y,flip,same)
        if(aligned)return aligned
        const small=smallGrid(p,q,model,flip,same)
        if(small&&confirmsTexture(p,q,small))return small
        const smooth=smoothGrid(p,q,model,flip,same,guard)
        if(smooth)return smooth
      }
    }
    const secondary=[],inverse=[]
    for(const flip of mirrors?[false,true]:[false]){
      const extra=same?null:{width:q.w,pairs:[],near:[],weak:true,flip}
      const pairs=correspondences(cv,fineFeature(p,flip),fineFeature(q,false),same,flip,p.w,true,extra)
      if(extra){
        extra.pairs.sort((a,b)=>a.d-b.d)
        inverse.push(extra)
      }
      secondary.push({pairs,flip})
      const m=search(compactCompare,pairs,flip)
      if(m)return m
    }
    if(p.baseline!=null&&q.baseline!=null){
      const dest=granular(q,false)
      for(const flip of mirrors?[false,true]:[false]){
        const pairs=correspondences(cv,granular(p,flip),dest,same,flip,p.w)
        const m=backgroundMatch(p,q,pairs,flip,same)
        if(m)return m
      }
    }
    // Keep established matches unchanged. Only investigate small regions
    // when all normal, mirrored, fine and background searches have failed.
    const reserve=[],poses=same?null:[],distributed=[]
    const region=fragmentCompare(p,q,ordinary,secondary,same,guard,inverse,reserve,poses)
    if(region)return region
    const mixed=eligible(p)&&eligible(q)
    if(mixed){
      const target=balanced(q,false)
      for(const flip of mirrors?[false,true]:[false]){
        const pairs=correspondences(cv,balanced(p,flip),target,same,flip,p.w,true)
        const batch=[{pairs,flip}]
        const out=fragmentCompare(p,q,batch,[],same,guard,[],null,poses)
        if(out)return out
        distributed.push(...batch)
      }
    }
    if(same)return
    const more=supplementalMatch(p,q,reserve,proposeRegions,guard)
    if(more)return more
    if(!mixed){
      const result=grains(p,q,guard)
      if(result)return result.reverse?reversed(result.match):result.match
      return
    }
    // Last resort: reuse accurate but unconfirmed fits, then the already
    // extracted reciprocal descriptors. Never replace a previous detection.
    return filamentCompare(p,q,poses,secondary,guard)||
      filamentCompare(p,q,poses,distributed,guard,segments)
  }
  try {
    for(let i=0;i<frames.length;i++){
      const p=frames[i]
      notify('提取图片特征',i+1,frames.length)
      p.thumb=thumb(p)
      if(cv&&Math.min(p.w,p.h)>=64)try{
        if(r.options.fine!==false)p.baseline=backgroundLevel(p)
        p.forward=featureSet(cv,p)
      }catch{ warn(r,p.name,'局部特征提取失败，该图只保留可用的比对。') }
      const count=p.forward?.points.length||0
      r.images[p.id].intraChecked=self?false:null
      r.images[p.id].features=count
      r.images[p.id].enhancedFeatures=!!(p.plane&&p.plane!==p.gray)
      if(cv&&count<18)warn(r,p.name,'尺寸较小或纹理稀少，局部比对能力有限。')
    }
    const total=r.stats.planned+(self&&cv?frames.length:0)
    let done=0
    for(let i=0;i<frames.length;i++){
      const p=frames[i]
      if(self&&cv){
        notify('检查图内重复',++done,total)
        try{
          if(p.forward?.points.length>=10||p.forward&&p.baseline!=null&&Math.min(p.w,p.h)>=90){
            const match=compare(p,p,true)
            if(match)finding(r,p,p,match,'local')
            r.images[p.id].intraChecked=true
            r.stats.intra++
          }
        }catch{warn(r,p.name,'图内比对未完成。')}
      }
      for(let j=i+1;j<frames.length;j++){
        const q=frames[j]
        notify('逐对比对图片',++done,total)
        try {
          if(p.digest&&p.digest===q.digest)finding(r,p,q,fullMatch(p,q,false,0),'binary')
          else if(p.pix&&p.pix===q.pix&&p.width===q.width&&p.height===q.height)finding(r,p,q,fullMatch(p,q,false,0),'pixels')
          else{
            const match=compare(p,q,false)
            if(match)finding(r,p,q,match,match.full?'full':'local')
          }
          r.stats.pairs++
        }catch{warn(r,p.name+' ↔ '+q.name,'此图对比未完成，请另存为 PNG 后重试。')}
      }
    }
  }finally{
    for(const p of frames){
      p.fieldForward?.desc.delete();p.fieldReverse?.desc.delete()
      delete p.fieldForward;delete p.fieldReverse
      p.forward?.desc.delete();p.reverse?.desc.delete()
      p.grainForward?.desc.delete();p.grainReverse?.desc.delete()
      delete p.baseline;delete p.grainForward;delete p.grainReverse
      p.fineForward?.desc.delete();p.fineReverse?.desc.delete()
      p.maskedForward?.desc.delete();p.maskedReverse?.desc.delete()
      delete p.maskedForward;delete p.maskedReverse
      delete p.regionInfo;delete p.weakField;delete p.plane;delete p.fineForward;delete p.fineReverse;delete p.forward;delete p.reverse
    }
  }
}

// For low-contrast images only, estimate a robust gray range and apply
// a light 3 x 3 binomial smoother before feature detection. The geometry
// and all reported correlations are checked on the original gray plane.
function featurePlane(p){
  if(p.plane)return p.plane
  const gray=p.gray,hist=new Uint32Array(256)
  for(let i=0;i<gray.length;i+=5)hist[gray[i]]++
  const count=Math.ceil(gray.length/5)
  let lo=0,hi=255,mass=0
  while(lo<255&&(mass+=hist[lo])<count*.025)lo++
  mass=0
  while(hi>lo&&(mass+=hist[hi])<count*.025)hi--
  const range=hi-lo
  // A narrow but distributed histogram can still contain structure.
  // Require several populated bins so a flat two-tone label is excluded.
  let bins=0
  for(let j=lo;j<=hi;j++)if(hist[j]>.01*count)bins++
  p.weakField=range>=6&&range<30&&bins>=6
  if(range>=96||range<14&&!p.weakField)return p.plane=gray
  const w=p.w,h=p.h,plane=gray.slice(),gain=p.weakField?Math.min(14,150/range):Math.min(4,214/range)
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const z=y*w+x
    const val=(gray[z-1-w]+2*gray[z-w]+gray[z+1-w]+2*(gray[z-1]+2*gray[z]+gray[z+1])+
      gray[z-1+w]+2*gray[z+w]+gray[z+1+w])/16
    plane[z]=Math.min(255,Math.max(0,Math.round(128+(val-(hi+lo)/2)*gain)))
  }
  return p.plane=plane
}
