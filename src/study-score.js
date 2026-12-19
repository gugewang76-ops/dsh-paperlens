// Score only AFTER analysis. Transforms and boxes must both point to
// the injected content. A shared title must not pass as a recovered copy.
export function checkLocation(m,t,p,q){
  if(!m)return {status:'miss'}
  if(m.full||!m.matrix||!m.areaA||!m.areaB)return {status:'wrong'}
  const [a,b,c,d,tx,ty]=m.matrix
  const centreError=Math.hypot(a*t.sx+c*t.sy+tx-t.dx,b*t.sx+d*t.sy+ty-t.dy)
  const turn=Math.abs((m.angle-t.angle+540)%360-180)
  const scaleError=Math.abs(m.scale-t.scale)
  const centre=(rect,f)=>rect.reduce(([x,y],v)=>[x+v[0]*f.w/rect.length,y+v[1]*f.h/rect.length],[0,0])
  const [x,y]=centre(m.areaA,p),[u,v]=centre(m.areaB,q)
  const theta=t.angle*Math.PI/180,cs=Math.cos(theta),sn=Math.sin(theta)
  const inside=Math.abs(x-t.sx)<=t.w/2+2&&Math.abs(y-t.sy)<=t.h/2+2&&
    Math.abs((u-t.dx)*cs+(v-t.dy)*sn)<=t.w*t.scale/2+2&&
    Math.abs((v-t.dy)*cs-(u-t.dx)*sn)<=t.h*t.scale/2+2
  const ok=centreError<4&&turn<3&&scaleError<.05&&m.mirror===t.mirror&&inside
  return {status:ok?'hit':'wrong',centreError:+centreError.toFixed(3),turn:+turn.toFixed(3),scaleError:+scaleError.toFixed(4),inside}
}

export function scoreStudy(report,targets){
  const images=report.images,found=report.findings.filter(x=>x.kind==='images')
  const tests=targets.map(t=>{
    const issue=found.find(({data:m})=>m.source===t.source&&m.target===t.target)
    return {source:t.source,target:t.target,id:issue?.id,...checkLocation(issue?.data,t,images[t.source],images[t.target])}
  })
  const unrelated=found.filter(({data:m})=>!targets.some(t=>t.source===m.source&&t.target===m.target))
  const size=targets.length?3:2
  const complete=images.length===size&&report.stats.pairs===size*(size-1)/2&&report.stats.intra===size
  return {tests,complete,hits:tests.filter(x=>x.status==='hit').length,missed:tests.filter(x=>x.status==='miss').length,
    wrong:tests.filter(x=>x.status==='wrong').length,falseAlerts:unrelated.length,filtered:report.stats.filteredLayouts||0}
}
