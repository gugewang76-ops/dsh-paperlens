import {armOrder} from './cite-frame.js'
import {polarityPair} from './cite-polarity.js'
import {contextChecks} from './cite-scope.js'
import {fold,key,cap} from './cite-core.js'
import {predicatesOf} from './cite-signals.js'
import {compareValues,pSignal} from './cite-values.js'
export const labels={support:'直接支持',partial:'部分支持',none:'未找到支持证据',conflict:'与原文矛盾',unknown:'证据不足'}
export const scopes={full:'可读全文',partial:'提取不完整',abstract:'仅摘要',excerpt:'指定片段',meta:'仅书目信息'}
const populations=[['human','mouse','rat','cell','animal'],['children','adult'],['male','female'],['obs','rct'],['adjusted','unadjusted']]
const roleNames={human:'人群',mouse:'小鼠',rat:'大鼠',cell:'体外细胞',animal:'动物',children:'儿童',adult:'成年',male:'男性或雄性',female:'女性或雌性',obs:'观察性研究',rct:'随机研究',adjusted:'调整后',unadjusted:'未经调整'}
const signNames={up:'升高或促进',down:'降低或抑制',same:'未见差异或关联',better:'改善',worse:'恶化',mixed:'多种方向'}
function compareScope(q,p,background){
  const out=[]
  for(const family of populations){
    const a=q.roles.filter(x=>family.includes(x))
    if(!a.length)continue
    let b=p.roles.filter(x=>family.includes(x))
    if(!b.length)b=background.filter(x=>family.includes(x))
    if(a.length===1&&b.length===1&&a[0]!==b[0]&&!(a[0]==='animal'&&['mouse','rat'].includes(b[0])))
      out.push('适用范围不同，文稿为'+roleNames[a[0]]+'，原文为'+roleNames[b[0]])
    else if(a.some(x=>!b.includes(x))&&!(a[0]==='animal'&&b.some(x=>['mouse','rat'].includes(x))))out.push('原文此处未明确'+a.map(x=>roleNames[x]).join('、')+'这一条件')
    else if(b.length>1&&a.length<2)out.push('原文涉及多类对象，需核对当前结论对应的分组')
  }
  return out
}
const opposite=(x,y)=>['up:down','down:up','better:worse','worse:better'].includes(x+':'+y)
const clean=s=>fold(s).replace(/\b(?:statistically|significantly?|highly|slightly|markedly|notably|substantially)\b|显著|明显/g,'').replace(/\s+/g,' ')
function comparator(input){
  const s=clean(input)
  const arms=armOrder(s)
  if(arms?.other)return arms.group+'/'+arms.other
  const cn=/(?:^|[\s,])([a-z])\s*组(?:的)?[^,。;]{0,20}?(?:高于|低于|较|比|相比于?)\s*([a-z])\s*组/i.exec(s)
  const en=/(?:group|arm|treatment)\s+([a-z])\b[^.;]{0,65}?\b(?:than|compared (?:with|to)|versus|vs\.?)\s+(?:in\s+)?(?:group|arm|treatment)\s+([a-z])\b/i.exec(s)
  if(cn||en)return (cn||en).slice(1).join('/')
  const cn2=/与\s*([a-z])\s*组相比[, ]*\s*([a-z])\s*组/i.exec(s)
  if(cn2)return cn2[2]+'/'+cn2[1]
  return ''
}
function semanticOrder(t){
  const s=clean(t)
  if(/^(?:in |under |after |before )/.test(s))return ''
  const chunks=s.split(/\b(?:causes?|caused|induc(?:ed?|es)|results? in|led to|leads? to|increase[ds]?|decrease[ds]?|inhibit(?:ed|s)?|promote[ds]?|reduce[ds]?|improve[ds]?|enhance[ds]?|suppress(?:ed|es)?)\b|导致|促进|抑制|诱导|提高了?|降低了?|增加了?|减少了?/).map(x=>key(x))
  if(chunks.length!==2||chunks.some(x=>!x||x.length>60))return ''
  return chunks
}
function reversed(q,e){
  const a=semanticOrder(q),b=semanticOrder(e)
  return !!(a&&b&&a[0]===b[1]&&a[1]===b[0]&&a[0]!==a[1])
}
function exactDirectionalClaim(q){
  return q.sign||q.assoc||q.causal||q.sig||q.neg
}
// Reason codes are independent of candidate ranking. A high retrieval score by
// itself never earns a supportive judgment.
function sharedContext(ctx){
  return !!ctx.shared.length&&!ctx.specificMissing.some(t=>/^标记/.test(t)||/\d/.test(t))
}
export function assessClaim(claim,row,ctx){
  const q=claim.p,e=row.p
  const caveats=[],conflicts=[],aligned=[]
  const contrast=polarityPair(claim.text,row.focus)
  const identical=fold(row.focus).replace(/[.。]+$/,'')===fold(claim.text).replace(/[.。]+$/,'')
  const sameAssertion=contrast?.exact&&sharedContext(ctx)&&!row.multiple
  const {shared,coverage,missing,specificMissing,scope,background,review,section}=ctx
  const checks=compareValues(claim.values,row.values)
  const contextual=contextChecks(claim,row,ctx)
  caveats.push(...contextual.cautions)
  const roles=compareScope(q,e,background)
  caveats.push(...roles)
  const caption=/图表说明|表格 · |caption/i.test(section)
  if(caption&&!e.assoc&&!e.causal&&!row.values.length)caveats.push('仅命中图表标题，请回看图表数据和完整图注')
  const weakSection=/intro|background|discussion|introduction|背景|前言|引言|讨论/i.test(section)
  const isMethod=/method|方法|实验设计/i.test(section)
  const differentPopulation=roles.some(r=>r.includes('不同')||r.includes('多类'))
  const subjectSwitch=contextual.voice==='reversed'||reversed(claim.text,row.focus)
  const c1=comparator(claim.text),c2=comparator(row.focus),swap=c1&&c2&&c1===c2.split('/').reverse().join('/')&&c1!==c2
  const oppositeEffect=opposite(q.sign,e.sign)
  const rawSame=q.sign&&q.sign===e.sign
  const multiple=q.sign==='mixed'||e.sign==='mixed'
  const nonSignificant=e.sig==='ns'||!e.sig&&pSignal(row.values)==='ns'
  const claimPositive=q.sig==='sig'||!q.sig&&pSignal(claim.values)==='sig'
  const causalOverreach=(q.causal||q.sign&&!q.assoc&&!q.tentative&&/^(?:up|down|better|worse)$/.test(q.sign)&&/(?:使|令|让|可|能|\b(?:increases?|reduces?|improves?|boosts?|lowers?|prevents?|promotes?)\b)/i.test(claim.text))&&!q.rejectCause
  const onlyAssoc=e.assoc||e.rejectCause||e.roles.includes('obs')||background.includes('obs')
  const ungrounded=!sameAssertion&&(!shared.length||specificMissing.length>0||coverage<.46)
  const contextDifference=contextual.frameMismatch||differentPopulation||ungrounded||multiple||e.tentative&&!q.tentative
  if(contrast) {
    const detail=contrast.name+'对应词不同，文稿“'+contrast.tokens[0]+'”，原文“'+contrast.tokens[1]+'”'
    if(sameAssertion)conflicts.push(detail)
    else caveats.push(detail+'，请确认是否对应同一对象')
  }
  if(ungrounded)caveats.push('核心对象未对齐'+(specificMissing.length?'，缺少 '+specificMissing.slice(0,4).join('、'):''))
  else if(!sameAssertion&&coverage<.8&&missing.length)caveats.push('尚缺要点 '+missing.slice(0,4).join('、'))
  if(subjectSwitch)conflicts.push('作用对象和施加作用的一方可能写反')
  if(multiple)caveats.push('同一范围存在多个方向，请对照各分组和终点')
  else if(swap){
    if(rawSame)conflicts.push('两组比较的顺序颠倒，变化方向没有随之反转')
    else if(oppositeEffect)aligned.push('比较顺序和方向同时反转，含义相符')
    else caveats.push('分组顺序不同，需要核对比较基准')
  }else if(q.sign&&e.sign){
    if(q.neg!==e.neg&&rawSame&&!nonSignificant)conflicts.push('出现相反的否定关系，请核对“不、未、not”等词')
    else if(oppositeEffect&&!q.neg&&!e.neg)conflicts.push('结论方向相反，文稿为'+signNames[q.sign]+'，原文为'+signNames[e.sign])
    else if(q.sign!==e.sign&&[q.sign,e.sign].includes('same')){
      if(nonSignificant&&!claimPositive||q.sig==='ns'&&e.sig!=='sig')caveats.push('显著性与变化趋势需要分开描述')
      else if(q.neg||e.neg)caveats.push('未发现某一方向的改变，不足以断言完全无差异')
      else conflicts.push('一处报告变化，另一处报告未见差异或关联')
    }else if(rawSame&&q.neg===e.neg)aligned.push('方向与否定关系相符')
    else caveats.push('效果或否定范围未能一一对应')
  }else if(q.sign&&!e.sign)caveats.push('原文此处没有给出相同方向的结论')
  const qNegative=q.neg||q.sign==='same',eNegative=e.neg||e.sign==='same'
  if(q.assoc&&!e.assoc&&e.sign!=='same')caveats.push('原文此处未明确报告所述关联')
  else if(q.assoc&&e.assoc&&qNegative===eNegative)aligned.push('均涉及关联')
  if(q.assoc&&e.assoc&&qNegative!==eNegative&&!multiple&&!nonSignificant&&q.sig!=='ns')conflicts.push('关联是否存在的表述相反')
  if(causalOverreach&&onlyAssoc&&!e.causal||causalOverreach&&e.rejectCause)caveats.push('原文涉及关联或观察性证据，尚不足以支持因果表述')
  else if(q.causal&&!q.rejectCause&&!e.causal&&!e.sign)caveats.push('未找到明确的因果证据')
  if(e.tentative&&!q.tentative)caveats.push('原文只提出可能性或趋势，文稿语气更肯定')
  if(q.assertive&&!e.assertive)caveats.push('文稿使用了更强的确定性或普遍性措辞')
  if((q.strongNull||q.sign==='same')&&q.sig!=='ns'&&nonSignificant)caveats.push('未达统计学显著性不能证明等效或完全无效')
  if(q.sig&&e.sig&&q.sig!==e.sig)conflicts.push('统计显著性的文字结论相反')
  else if(q.sig===e.sig&&q.sig)aligned.push('显著性表述相符')
  else if(q.sig&&!e.sig){
    const signal=pSignal(row.values)
    if(signal&&signal!==q.sig)caveats.push('原文 P 值与文稿显著性表述可能不符，请核对预设阈值与校正')
    else if(!signal)caveats.push('原文此处未明确报告显著性')
    else caveats.push('仅由 P 值提示显著性，请核对预设阈值与多重校正')
  }else if(q.sign!=='same'&&q.sign&&!q.neg&&q.sig!=='ns'&&nonSignificant&&!q.tentative)caveats.push('原文未达显著性，不能把数值趋势写成确定效果')
  if(review&&!q.roles.includes('review')&&!(claim.studyTotal&&row.totalCount))caveats.push('来源为综述或汇总分析，请确认是否需要引用原始研究')
  if(e.background||weakSection&&!/discussion|讨论/i.test(section))caveats.push('该句可能转述他人研究，请追溯原始出处')
  if(isMethod&&q.sign&&q.sign!=='same')caveats.push('命中方法部分，不能据此断定实验结果')
  if(scope==='partial'||scope==='excerpt')caveats.push(scope==='excerpt'?'仅核对了指定片段，需结合上下文':'原文提取不完整，无法排除其他条件')
  if(scope==='full'&&/^(?:abstract|摘要|summary)$/i.test(section))caveats.push('最佳命中在摘要，请结合正文结果段核对')
  if(scope==='abstract')caveats.push('仅摘要可读，需查全文核实条件和例外')
  if(claim.uncertain)caveats.push('引文作用范围可能不唯一，请确认所对应分句')
  for(const v of checks){
    if(v.kind==='样本量'&&claim.studyTotal&&!row.totalCount&&review){caveats.push('人数属于哪个研究范围尚未确认');continue}
    if(v.state==='match'&&v.kind==='未标单位的数值'&&!key(row.focus).includes(key(claim.text))){caveats.push('未标单位的数字相同，请核对终点或量表');continue}
    if(v.state==='match'){aligned.push(v.kind+' 一致或满足范围');continue}
    const desc=v.kind+'，文稿 '+v.claim+'，原文 '+(v.evidence||'此处未列出')
    if(v.state==='different'){
      if(/时间|剂量|kg|ml|mg|浓度/.test(v.kind))caveats.push('实验条件有别，'+desc)
      else conflicts.push('数值不一致，'+desc)
    }else if(v.basisMismatch)caveats.push('百分比含义不同，一处是条件变化，另一处是结局指标，不能直接换算。'+desc)
    else if(v.state==='context')caveats.push('相同单位的数字含义不同，'+desc)
    else if(v.state==='unknown')caveats.push('原文精度不足，'+desc)
    else if(v.state==='ambiguous')caveats.push('多个分组或时间点，请逐项确认'+desc)
    else caveats.push('未定位同类数字，'+desc)
  }
  if(!exactDirectionalClaim(q)&&!checks.length&&!key(row.focus).includes(key(claim.text)))caveats.push('未提取到可直接核对的关系，需要人工阅读')
  if(!aligned.length&&!q.sign&&!q.sig&&!q.assoc&&!q.causal&&key(row.focus).includes(key(claim.text))&&key(claim.text).length>=12)aligned.push('原文含相同表述')
  if(identical&&!aligned.length&&key(row.focus).length>=5&&shared.length)aligned.push('原文含相同表述')
  const basisGap=checks.length&&checks.some(v=>v.basisMismatch)
  if(basisGap){
    // A direction verb in a two-predicate clause can govern either end.
    // Don't certify the sign of the outcome on that basis.
    for(const a of [conflicts,aligned]){
      for(let i=a.length-1;i>=0;i--)if(/结论方向相反|方向与否定关系相符/.test(a[i]))a.splice(i,1)
    }
  }
  const materialGap=caveats.some(x=>/实验条件|核心对象|多类对象|多个分组|他人研究|未对齐|作用范围|图表标题|全研究总人数|其他研究|讨论段|异质性|含义不同|主被动|比较基准|多重否定/.test(x))
  const reliable=!contextual.unavailable&&!contextDifference&&!materialGap&&!isMethod&&(!weakSection||!e.background)&&(coverage>=.71||sameAssertion)
  // A topical hit with no affirmative relationship or a possible but
  // unresolved contradiction is not "partial support". Keep the passage
  // and its exact limitations visible without certifying it.
  const sameObjects=coverage>=.70&&!specificMissing.length
  const relationAligned=aligned.some(x=>!/显著性表述/.test(x))&&!multiple
  const noBasis=basisGap||!!contrast||!relationAligned||!sameObjects||conflicts.length>0
  const hold=!ungrounded&&(contextual.unavailable||noBasis&&!differentPopulation)
  const code=contextual.unavailable||ungrounded?'unknown':conflicts.length&&reliable?'conflict':differentPopulation?'none':
    noBasis?'unknown':caveats.length||coverage<.8?'partial':'support'
  if(code==='unknown'&&hold){
    if(conflicts.length)caveats.unshift('有差异线索，尚不能确定是同一条件下的矛盾')
    else if(!relationAligned)caveats.push('定位到相关段落，但尚未核实文稿所述关系')
    else if(!sameObjects)caveats.push('无法确认对应的是同一研究对象和终点')
  }
  const distinct=new Set([...conflicts,...caveats])
  const reasons=[...distinct]
  if(basisGap)reasons.sort((a,b)=>Number(b.startsWith('百分比含义不同'))-Number(a.startsWith('百分比含义不同')))
  if(!reasons.length&&code==='support')reasons.push(...aligned.slice(0,4))
  if(!reasons.length)reasons.push('只有部分要点可定位，需要人工核对关系与限定条件')
  return {code,reasons,checks,aligned,hold:code==='unknown'&&hold,contrast,shared,coverage,missing,conflicts,caveats}
}
