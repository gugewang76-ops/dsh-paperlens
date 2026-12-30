// A missing regulator is a condition, not a second negation of the action.
// Pronouns may be resolved only to an explicit, adjacent, singular antecedent.
import {words,plain,bindNames} from './cite-bind.js'
const reg=/\b(?:(?:has|had|have|plays?|played) (?:(?:an? |no |no direct |an? direct |an? causal |a key |an? important |an? central |a critical |no causal |a major )?(?:role|involvement)|a part) in|(?:(?:is|are|was|were) (?:not )?(?:directly )?(?:un)?involved in)|(?:(?:do|does|did) not )?(?:participate[sd]? in|contribut(?:es?|ed) to|take[s]? part in))\b/
const neg=/\b(?:no|never|not|none|without|cannot|unrelated|fail(?:s|ed)?|doesn['’]t|den(?:y|ied)|dispute[sd]?|unclear|unknown|independent|unable|lack(?:s|ed)?|insufficient)\b/
const tentative=/\b(?:not only|may|might|possibly|can|would|should|could|if|likely|potential\w*|whether|suggest\w*|hypothes\w+|evidence (?:against|for)|appears?|seems?|expected|tested|aims?|aimed|previous\w*|believ\w*|speculat\w*|question\w*|suspect\w*|unlike|despite|compared|instead|except|whereas|versus|rather than|additional research|predict(?:ed|ion)|depend\w*|but|only)\b|[?？]/
const clean=s=>s.replace(/^(?:(?:background|results?|findings?|conclusions?|additionally|also|furthermore|in addition|however|moreover|importantly|we (?:show|found|find|demonstrate|confirmed)(?: that)?)[:,]? +)+/,'').replace(/[. ]+$/,'')
const qualifiers=/\b(?:direct|directly|causal|essential|necessary|required|dependent|sufficient|exclusive|sole|major|minor|main|critical|key|important|limited|primary|partial|nonessential)\b/
function relation(s){
  s=clean(s)
  const m=reg.exec(s)
  if(!m||s.length>400||tentative.test(s))return
  const who=s.slice(0,m.index).trim(),what=s.slice(m.index+m[0].length).trim()
  if(!who||!what||/[;:()]|\band\b|\bor\b/.test(who)||neg.test(who+' '+what)||reg.test(what))return
  const negative=/\b(?:no|not|uninvolved)\b/.test(m[0])
  // Denial of a particular type of role is not denial of involvement.
  if(negative&&qualifiers.test(m[0]))return
  return {who,what,negative,phrase:m[0]}
}
function sameTopic(a,b){
  const topic=s=>s.replace(/^(?:the |an? )/,'').trim().replace(/\s+/g,' ')
  const q=topic(a),t=topic(b)
  if(q.length<3||!words(q).length||/[;,]|\b(?:and|or)\b/.test(q))return false
  if(q===t)return true
  return !/\b(?:excluding|except|without|unrelated|inhibition|prevention|regulation)\b/.test(t)&&t.split(/, *(?:and |or )?|\s+and\s+/).some(x=>topic(x)===q)
}
const pronoun=/^(?:it|they|these|this|these cells|this protein)$/
function previous(state,e,who){
  const prior=plain(e.before||'')
  if(prior.length>215||/[\n;:?]|\b(?:and|or|but|with|unlike|compared|another|former|latter|other|not|no|whereas|these)\b/.test(prior)||!prior.startsWith(who+' '))return
  if(!/^(?:is |are |was |were )/.test(prior.slice(who.length+1)))return
  const second=state.candidates.find(x=>x!==e&&x.sourceId===e.sourceId&&x.ordinal===e.ordinal-1&&plain(x.quote)===prior&&((x.block===e.block&&x.to<=e.from)||(x.block===e.block-1)))
  if(!second||second.section!==e.section||second.quote.length!==e.before.length)return
  return second
}
function involvement(state,e,t){
  const a=relation(state.q),b=relation(t)
  if(!a||!b||!sameTopic(a.what,b.what)||pronoun.test(a.who))return
  let second,note=''
  if(pronoun.test(b.who)){
    second=previous(state,e,a.who)
    if(!second)return
    note='本句的代词按紧邻上句的主语理解，已同时列出上一句，请核对指代'
  }else if(a.who!==b.who)return
  if(/^background\b/.test(t))note='原文在背景段明确陈述这一关系，请同时核对原始研究出处'
  return {kind:'role',opposed:a.negative!==b.negative,reason:'同一对象是否参与该过程的说法相反（文稿 '+a.phrase+'，原文 '+b.phrase+'）',second,note}
}
const ability=/\b(unable to|cannot|could not|incapable of|failed to|not able to|was able to|were able to|are able to|is able to|able to|capable of|more adept at|enabled to|better at|successfully)\s+([a-z-]{3,})\s+(.+)/
function capacity(s){
  const m=ability.exec(s)
  if(!m||/[;]|\b(?:and|or|but|whereas|although|in contrast|instead|than)\b/.test(s)||tentative.test(s.replace(m[1],'')))return
  const actor=clean(s.slice(0,m.index).trim()).replace(/ (?:were|is|are|was)$/,'')
  if(!actor||neg.test(actor+' '+m[3]))return
  const action=m[2].replace(/ing$/,'').replace(/e$/,'')
  return {actor,action,object:clean(m[3]),deny:/^(?:un|not|incapable|failed|cannot|could not)/.test(m[1]),word:m[1]}
}
const normalizeActor=s=>s.replace(/\bt regulatory cells?\b|\bregulatory t cells?\b/g,'treg cells').replace(/\s*\([a-z\d-]{2,12}\)/g,'').replace(/\b(?:expression of|integrin)\s+/g,'').replace(/\s+/g,' ')
function abilityCheck(state,t){
  const a=capacity(state.q),b=capacity(t)
  if(!a||!b||a.object!==b.object||!a.object||a.action!==b.action)return
  const actor=normalizeActor(a.actor),other=normalizeActor(b.actor)
  if(actor!==other||!words(actor).length||!words(a.object).length)return
  return {kind:'capacity',opposed:a.deny!==b.deny,reason:'在同一前提下，对能否执行该动作的描述相反（文稿 '+a.word+'，原文 '+b.word+'）'}
}
function stability(state,t){
  const {q,ix}=state
  const a=/^([a-z][a-z0-9-]{3,}) (de)?stabili[sz]es? (?:the )?([a-z][a-z0-9-]*)(.*)/.exec(q)
  if(!a||neg.test(q+t)||tentative.test(q))return
  const b=/\b([a-z][a-z0-9]*)-(de)?stabili[sz]ing (?:compound|agent|drug|protein|molecule|factor) ([a-z][a-z0-9-]{3,})\b/.exec(t)
  if(!b||b[3]!==a[1]||tentative.test(t.slice(0,b.index)))return
  let note=''
  if(b[1]!==a[3]){
    const alias=bindNames(ix,q,t).aliases.find(d=>d.short===b[1]&&d.name===a[3])
    if(!alias)return
    note='采用同篇明确定义的 '+alias.raw+'。本句还描述了其他对象的变化，请分别核对'
  }
  // Only a location word may follow the target. An additional substrate
  // or condition would make the binding ambiguous.
  const rest=a[4].replace(/[. ]+$/,'').trim()
  if(rest){
    const x=/^in (?:the )?([a-z]{7,})(?: region| area| compartment)?$/.exec(rest)
    if(!x||!t.includes(x[1].replace(/(?:ic|al)$/,'')))return
  }
  return {kind:'stability',opposed:!!a[2]!==!!b[2],reason:'稳定或破坏稳定性的描述修饰同一对象，方向相反',note}
}
function zh(state,t){
  const q=state.q
  if(/[？?]|可能|表明不了|不一定|未必|仍需|尚|假设|若|如果|其他|仅|显著|但|可能|并非|不排除|能否|只是|没有证据|未发现|未观察|未能|不能说明|有待|可疑/.test(q+t))return
  const read=s=>s.replace(/^(?:结果|研究|实验)?(?:表明|证实|显示|研究发现|发现|提示)?[，,: ]*/,'').replace(/[，。,. ]+$/,'')
  const formats=[
    [/^(.{2,35}?)(不参与|没有参与|参与|在)(.{2,36}?)(?:中(?:发挥|起)(?:了)?(?:关键|重要|直接)?作用)?$/,['不参与','没有参与'],'是否参与'],
    [/^(.{2,35}?)(?:与|和)(.{2,35}?)(预后良好|预后较好|结局改善|预后差|预后不良|预后较差|结局恶化)(?:相关|有关)$/,['预后差','预后不良','预后较差','结局恶化'],'预后或结局'],
    [/^(.{2,35}?)(能够|可以|不能|无法|能|不具备能力)(.{3,42})$/,['不能','无法','不具备能力'],'作用能力'],
    [/^(.{2,35}?)(?:使|令)(.{2,35}?)(进展加快|进展减慢|进展变慢|生存期缩短|生存期延长)$/,['进展减慢','进展变慢','生存期缩短'],'结果变化']
  ]
  for(const [re,neg,name] of formats){
    const a=re.exec(read(q)),b=re.exec(read(t))
    if(!a||!b)continue
    const j=neg.some(x=>a[3]===x||b[3]===x)?3:2,k=5-j
    if(a[1]!==b[1]||a[k]!==b[k]||/[。，；、,]|仅|未|无|否|不|和|或/.test(a[1]+a[k]))continue
    if((a[j]==='在'&&!/中(?:发挥|起).*作用/.test(q))||(b[j]==='在'&&!/中(?:发挥|起).*作用/.test(t)))continue
    if(name==='结果变化'&&a[j].slice(0,2)!==b[j].slice(0,2))continue
    return {kind:'zh',opposed:neg.includes(a[j])!==neg.includes(b[j]),reason:'同一对象的'+name+'表述相反（文稿“'+a[j]+'”，原文“'+b[j]+'”）'}
  }
}
export function assertions(state,e,t){
  const q=state.q
  if(/参与|作用|预后|结局|进展|生存期|能够|无法|不能|可以/.test(q))return zh(state,t)
  if(/\b(?:involv\w*|uninvolved|participat\w*|role|contribut\w*|part in)\b/.test(q))return involvement(state,e,t)
  if(/\b(?:unable|able|cannot|adept|capable|incapable|failed|better at|successfully)\b/.test(q))return abilityCheck(state,t)
  if(/stabili[sz]/.test(q))return stability(state,t)
}
