// Align the order and the measurement separately. A swap of both
// participants AND direction is agreement, not a contradiction.
import {bindNames,plain,words} from './cite-bind.js'
const unsafe=/\b(?:no|not|unclear|never|failed|fail|unable|whether|appear\w*|may|might|could|would|should|despite|although|possibly|possible|potential\w*|unlikely|suggest\w*|predicted|neither|rather than|except|only|unlike|disputed|unknown|hypothe\w+|tested|if|aim\w*|objective|insufficient|trend|expected)\b|[?？]/
const count=/\b(?:times|fold)\b/
const up=/^(?:more|higher|greater|increas|elevat|twice|larger)/
const sex=/\b(?:females?|males?|women|men|girls|boys)\b/g
const sexOf=s=>/^(?:female|women|girl)/.test(s)?1:-1
const condition=/\b(?:adjusted|unadjusted|adults?|infants?|children|mice|rats?|years?|months?|weeks?|days?|aged|young|elderly|before|after|during|only|except|years? old|hospitali[sz]ed|diagnosed)\b/g
const names=s=>[...new Set(s.match(condition)||[])].sort().join(' ')
function relative(s){
  const m=[...s.matchAll(sex)]
  if(m.length!==2||sexOf(m[0][0])===sexOf(m[1][0])||unsafe.test(s)||/\b(?:both|similar|same|equal|compared|among groups|non-|notably less than|more often than expected)\b/.test(s))return
  const between=s.slice(m[0].index,m[1].index)
  if(!/\b(?:than|that of|those of)\b/.test(between))return
  let dir=/\b(?:higher|greater|lower|less|fewer|more frequent|more often|twice as likely)\b/.exec(s)?.[0]
  if(!dir&&/\b(?:(?:[2-9]|\d{2,}|two|three|four|five|six|seven|eight|nine|ten|twenty|hundred) times|twice|double|triple) (?:that of|those of|as high as)\b/.test(between))dir='higher'
  if(!dir||/\b(?:higher|lower|greater|fewer)\b.*\b(?:higher|lower|greater|fewer)\b/.test(s))return
  if(/\b(?:and|or|while|whereas|but)\b|[();]|\d+\.\d+/.test(s))return
  const tokens=s.replace(/\b(?:losing|lost) ([a-z]{3,})s\b/g,'$1 loss').replace(/\b(?:significantly|substantially|dramatically|consistently|slightly|much|markedly)\b/g,' ').replace(/\b(harm|injur|poison)(?:ing|ed)? (?:themselves|herself|himself)\b/g,'self-$1').replace(/\binmates?\b/g,'prisoner')
    .replace(/\b(?:female|male|men|women|boys?|girls?|in|more|higher|greater|lower|less|fewer|times|double|triple|twice|likely|often|frequent|fold|one|two|three|four|five|six|seven|eight|nine|ten|twenty|hundred|that|those|recorded|observed|reported|incidence|odds|relative|annual|probability)\b/g,' ')
  const arg=words(tokens).sort()
  return {sign:(up.test(dir)?1:-1)*sexOf(m[0][0]),arg:arg.join('/'),n:arg.length}
}
export function ratio(q,t){
  if(!count.test(q)&&!count.test(t)&&(!/\b(?:higher|greater|lower|fewer|less)\b/.test(q)||!/\b(?:higher|greater|lower|fewer|less)\b/.test(t)))return
  const a=relative(q),b=relative(t)
  if(!a||!b||a.n<2)return
  if(a.arg!==b.arg||names(q)!==names(t))return {mismatch:true}
  return {kind:'order',opposed:a.sign!==b.sign,reason:'还原比较顺序后，两处报告的高值组相反',note:'这里只核对高低方向，发生频率、个体风险和具体倍数须分别核对'}
}
// Use both the outcome and the same two named arms. "No effect was
// detected" is not treated as evidence of equivalence.
const event=/\b(higher|lower|reduced|increased|decreased|elevated|greater|smaller)\s+(?:incidence|risks?|rates?|frequency|prevalence)(?: rates?)? (?:of|for) ((?:[a-z\d-]+ ){0,3}[a-z\d-]+)/
const cutoff=/\b(?:than|compared|among|during|between|after|in|with|and|or|at|over|during|by|before|under)\b|[,;()]/
const eventName=s=>s.split(cutoff)[0].trim().replace(/(?<!s)s$/,'')
const who=s=>s.replace(/-/g,' ').replace(/\b(?:received|transplantation|transplant|intervention|analysis|receiving|induction|use|using|causes?|standard|dose|led|results?|resulted|versus|compared|control|treatments?|compared|therapies|therapy|administration|given|combined|traditional|showed)\b/g,' ').replace(/\s+/g,' ')
const parts=s=>words(who(s)).map(w=>w.length===4?w.replace(/s$/,''):w)
const contains=(a,b)=>a.length&&a.every(w=>b.includes(w))
function boundRisk(state,t){
  const {q,ix}=state
  const a=event.exec(q)
  if(!a||!/\bthan\b/.test(q)||!event.test(t)||unsafe.test(q))return
  const name=eventName(a[2])
  if(name.length<5)return
  const actor=q.slice(0,a.index),comparator=q.split(/\bthan\b/)[1]
  // Sentence segment preceding the original comparison may refer to a
  // different group. Require matching arguments on each side of the separator.
  for(const sentence of t.split(/\b(?:conclusions?|results?|findings?|whereas|while|but)\b|;/)){
    if(unsafe.test(sentence)||!sentence.includes('compared'))continue
    const arms=sentence.split(/\bcompared (?:with|to)\b/)
    if(arms.length!==2||!arms[1])continue
    const b=[...arms[1].matchAll(new RegExp(event.source,'g'))].find(x=>eventName(x[2])===name)
    if(!b||!/\b(?:resulted in|led to|associated with|showed|revealed|had|found|exhibited)\b/.test(arms[1].slice(0,b.index)))continue
    let whoQ=actor
    const defined=bindNames(ix,actor,arms[0]).aliases
    for(const d of defined)whoQ=whoQ.replace(d.name,d.short)
    const a1=parts(whoQ),b1=parts(arms[0]),a2=parts(comparator),b2=parts(arms[1].slice(0,b.index))
    if(!contains(a1,b1)||!contains(a2,b2)||!a1.some(x=>!b2.includes(x))||!a2.some(x=>!b1.includes(x)))continue
    if(a1.length<2&&!defined.length||!a2.some(x=>x.length>4||/\d/.test(x)))continue
    if(/\b(?:and|or|not|without|plus)\b/.test(actor+' '+comparator))continue
    const note=defined.length?'按同篇原文的 '+defined[0].raw+' 定义核对两组。请保留观察期限和研究人群，风险与发生率数值不可互换':'请同时核对两组的观察期限及率的定义'
    return {kind:'event',opposed:up.test(a[1])!==up.test(b[1]),reason:'相同组别与同一事件的高低方向相反（文稿 '+a[1]+'，原文 '+b[1]+'）',note}
  }
}
function measurePair(state,e,t){
  const {q,ix}=state
  const a=/\b(?:produce|generate|consume|release|excrete|synthesize)[sd]? (more|less|higher|lower) (.+?) than (.+)/.exec(q)
  const b=/\b(?:produce|generate|consume|release|excrete|synthesize)[sd]? (more|less|higher|lower) (\w+) than (.+)/.exec(t)
  if(!a||!b||unsafe.test(q+' '+t)||a.index<4||b.index<4)return
  const target=a[2].split(/\b(?:from|by|in|after|under|when|with)\b/)[0].trim()
  const ref=bindNames(ix,target,t).aliases.find(x=>x.short===b[2]&&x.id===target.replace(/[^a-z0-9]/g,''))
  if(!ref&&target!==b[2])return
  const normalize=s=>s.replace(/\b(\w{4,})orous\b/g,'$1ore')
  const x=words(normalize(q.slice(0,a.index))),y=words(normalize(t.slice(0,b.index)))
  const z=words(a[3]),w=words(b[3])
  if(!contains(x,y)||!contains(z,w)||x.some(k=>w.includes(k))||z.some(k=>y.includes(k)))return
  const ask=a[2]!==target||/\b(?:and|or|under|after|when|from|in|during|if|on)\b/.test(b[3])?'核心产物和比较人群相符，请先核对来源名称、实验条件与分组':''
  return {kind:'quantity',opposed:up.test(a[1])!==up.test(b[1]),reason:'按同一人群顺序比较，产量高低相反（文稿 '+a[1]+'，原文 '+b[1]+'）',ask}
}
export function compareGroups(state,e,t){
  const q=state.q
  if(!/\b(?:than|times|fold|compared|versus|that of)\b/.test(q))return
  const pair=ratio(q,t)
  return publication(state,e,t)||(pair?.mismatch?null:pair)||boundRisk(state,t)||measurePair(state,e,t)
}

// Keep the interval and type of citation advantage visible. More citations
// during one period does not by itself imply a higher chance of being cited.
function publication(state,e,t){
  const {q,candidates}=state
  if(!/\bopen[ -]access\b/.test(q)||!/\b(?:non-oa|traditional|subscription|non-open-access)\b/.test(q))return
  const a=/\b(more|less) likely to be cited than\b/.exec(q)
  if(!a||unsafe.test(q)||/\b(?:months?|weeks?|years?|always|lifetime|long[ -]term|eventually|all|early|immediately|never|sustained)\b/.test(q))return
  if(!/\bopen[ -]access (?:articles?|papers?) \(oa (?:articles?|papers?)\)/.test(t)||!/\bthan non-oa (?:articles?|papers?)\b/.test(t)||unsafe.test(t))return
  const b=/\b(more|less) (?:[\w-]+ ){0,4}cited than non-oa\b/.exec(t)
  if(!b)return
  const result={kind:'citation',opposed:a[1]!==b[1],reason:'开放获取组对照非开放组，早期被引方向与文稿相反'}
  if(/\b(?:likely|probability)\b/.test(b[0]))return result
  const second=candidates.find(x=>x!==e&&/^they (?:are|were) (?:twice|(?:[2-9]|three|four|five) times) as likely to be cited\b/i.test(x.quote)&&
    /\boa (?:articles?|papers?) (?:gained|had|showed) (?:an? )?(?:significant )?citation advantage over non-oa (?:articles?|papers?)\b/i.test(x.before)&&
    !unsafe.test(plain(x.quote+' '+x.before))&&/\b(?:months?|weeks?|years?)\b/i.test(x.quote))
  if(second&&b[1]==='more')return {...result,second,note:'第二条原句用具体时段比较被引机会，请对照其上文。短期差异不能外推为长期优势'}
  return {...result,ask:'确认原文说的是早期被引速度、被引次数还是被引概率'}
}
