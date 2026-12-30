// Conservative, symmetric normalization for a single asserted relation.
// Keep the argument order, group qualifiers, magnitude and direction distinct.
const tentative=/\b(?:uncertain\w*|weak evidence|no evidence|little evidence|insufficient|fail\w*|no significant|not (?:statistically )?significant\w*|non-?significant|not only|unlikely|unknown|probably|if|would|whether|might|could|may|suggest\w*|hypothes\w*|apparently|seems?|appears?|possible|potential\w*|expected|previous\w*|tested|objective|assumed|predict\w*|hypothetical|rather|potential|rejected|reported by|questions?|believed|evaluate\w*|designed|assess\w*|investigat\w*)\b|[?？]/
const exceptions=/\b(?:except|but|only|while|rather|versus|without|previously|whereas|unlike|independent of|neither|nor|instead|contrary|despite|before|after|until|relative to|compared|from baseline|opposite|trend|week|month|day|days|weeks|months|years)\b/
const alone=/\b(?:and|or|except|before|after|not|none|without|no|never|little|absence|lack|unrelated|unchanged|unaffected|whether|nor|but|neither)\b|[?;:()/%±<>]/
const assertion=/\b(?:is|was|were|are|has been|have been) (not )?(?:(?:significantly|strongly) )?(?:(positively|negatively|inversely) )?(associated|correlated|related|linked) (?:with|to) (?:an? |the )?(?:(increased|higher|greater|decreased|lower|reduced|greater) (?:risk|rate|incidence|probability|odds|frequency) of )?/
const action=/\b(activates?|activated|deactivates?|deactivated|inactivates?|inactivated|inhibits?|inhibited|suppresses?|suppressed|up-?regulates?|up-?regulated|down-?regulates?|down-?regulated|promotes?|promoted|reduces?|reduced|increases?|increased|decreases?|decreased|raises?|raised|lowers?|lowered|enhances?|enhanced|impairs?|impaired|stimulates?|stimulated|elevates?|elevated|accelerates?|accelerated|slows?|slowed|delays?|delayed)\b /
const positive=/^(?:positively|increased|higher|greater|activat|up|promot|enhanc|stimul|increas|rais|elevat|accelerat)/
const families=[/^(?:activat|deactivat|inactivat|inhibit|suppress|promot|stimul|enhanc|impair)/,/^(?:up|down)/,/^(?:accelerat|slow|delay)/,/^(?:increas|decreas|reduc|rais|lower|elevat)/]
const clean=s=>s.replace(/^(?:(?:results?|therefore|hence|conclusions?|thus|findings|we (?:find|found|confirmed|show|demonstrated|observed)(?: that)?|our results show that|in conclusion|in addition|our data show that)[:,]? +)+/,'').replace(/[. ]+$/,'').trim()
const natural=s=>s.trim().replace(/^(?:the |an? )/,'').replace(/\b([a-z]{3,})-([a-z]{3,})\b/g,'$1 $2').replace(/\s+/g,' ').trim()
const norm=s=>natural(s).replace(/^(?:ever )?use of ([a-z][a-z\d-]+)$/,'$1 use')
const removable=/^(?:significantly|markedly|substantially|very|highly|slightly|statistically)\s+/
const topic=s=>s.length>=3&&/[a-z]/.test(s)&&!alone.test(s)&&!/^(?:they|she|their|them|other|that|these|patient\w*|there|our|all|it|this|those|the|data|certain|group|therapy|results?|research|intervention|levels?|significant|effects?|risk|odds|use|treatment|control)$/.test(s)
function extract(input,re){
  const s=clean(input)
  if(tentative.test(s)||s.length>760||exceptions.test(s))return
  const m=re.exec(s)
  if(!m)return
  const left=norm(s.slice(0,m.index).trim().replace(/(?:significantly|markedly|clearly|statistically significantly)$/,''))
  if(!topic(left)||re.test(left))return
  const tail=s.slice(m.index+m[0].length).trim()
  // A numerical parenthesis may qualify the estimate. Keep uncertainty
  // and conflicting subgroup information out of automatic comparisons.
  const tailNote=/\s*\((?:adjusted |pooled )?(?:or|rr|hr|p[\s<=>]|95%|risk ratio|hazard ratio|relative risk|odds ratio)\b/.exec(tail)
  const core=tailNote?tail.slice(0,tailNote.index):tail
  const cond=/\b(?:among|for|in|when|during|amongst|by|under|despite|among|given|at|depending on|according to)\s+/.exec(core)
  const right=norm((cond?core.slice(0,cond.index):core).split(/, /)[0].replace(removable,''))
  if(!topic(right)||re.test(right))return
  const context=cond?core.slice(cond.index).split(/, /)[0].trim():''
  if(context.length>100||/^(?:not |less |higher |lower |greater |reduced |decreased |increased )/.test(right))return
  if(re===action){
    const family=families.findIndex(rx=>rx.test(m[1]))
    if(family<0||/\b(?:is|are|was|were|does|did|having|has|had|be|been|if|that|to)$/.test(left)||/\b(?:change|impairment|loss|inhibition|activation|absence|decrease|reduction|increase|deterioration|decline|unaffected|lower|higher)\b/.test(right))return
    return {kind:'action',family,left,right,context,sign:positive.test(m[1]),term:m[1],tail}
  }
  const sign=m[2]||m[4]
  if(m[2]&&m[4])return
  return {kind:'association',left,right,context,tail,sign:sign?positive.test(sign):null,term:m[0].trim(),deny:!!m[1],risk:!!m[4]}
}
export function parseRelation(q){
  if(!/\b(?:associate\w*|related|correlate\w*|link\w*)\b/.test(q)&&!action.test(q))return
  return extract(q,assertion)||extract(q,action)
}
export function argumentPair(a,t){
  if(!a)return
  // Only treat semicolons between explicit subjects as boundaries. Do
  // not split a confidence interval or transfer a subject across a list.
  const split=t.split(/; (?=(?:[a-z0-9-]+ ){1,8}(?:is|was|were|are|has been|have been) )/)
  if(split.length===2&&split.every(x=>!/[()]|\b(?:but|except|only|could|might|if|unlike|whether)\b/.test(x.replace(/\([^()]*\)/g,'')))){
    const matches=split.map(p=>argumentPair(a,p)).filter(Boolean)
    if(matches.length===1)return matches[0]
    return
  }
  let b=extract(t,a.kind==='association'?assertion:action)
  if(!b&&a.kind==='action'&&!a.context){
    const when=/ (?:after|within|before|during) (?:one|two|three|\d+) (?:years?|months?|weeks?|days?|hours?)[.]?$/.exec(t)
    if(when){
      b=extract(t.slice(0,when.index),action)
      if(b)b.context=when[0].trim()
    }
  }
  if(!b||a.left!==b.left||a.family!==b.family)return
  const risk=s=>s.replace(/ risk$/,'')
  const loose=a.kind==='association'&&risk(a.right)===risk(b.right)
  if(a.right!==b.right&&!loose)return
  if(a.context&&a.context!==b.context)return
  let reason='',opposed=false
  if(a.kind==='association'){
    if(a.risk!==b.risk)return
    if(a.deny!==b.deny){
      if(a.sign!==b.sign)return
      reason='相同对象与终点的关联有无相反'
      opposed=true
    }else{
      if(a.deny&&b.deny&&a.sign===b.sign)return {kind:a.kind,opposed:false}
      if(a.sign===null||b.sign===null||a.deny||b.deny)return
      reason='相同对象与终点的关联方向相反'
      opposed=a.sign!==b.sign
    }
  }else{
    reason='同一主体对同一对象的作用方向相反'
    opposed=a.sign!==b.sign
  }
  const extra=!a.context&&b.context||a.right!==b.right
  const ask=extra?'原文另有对象或范围限定，请先确认可比性':''
  return {kind:a.kind,reason:reason+'（文稿 '+a.term+'，原文 '+b.term+'）',opposed,ask}
}
