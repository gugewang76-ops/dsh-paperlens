import {fold} from './cite-core.js'
// A number only matches a number in the same measurement family. Never infer
// statistical significance from a P value if a different threshold is specified.
const unitMap={
 '小时':['时间(h)',1],'天':['时间(h)',24],'日':['时间(h)',24],'周':['时间(h)',168],h:['时间(h)',1],hour:['时间(h)',1],hr:['时间(h)',1],day:['时间(h)',24],d:['时间(h)',24],week:['时间(h)',168],wk:['时间(h)',168],
 '分钟':['时间(h)',1/60],min:['时间(h)',1/60],minute:['时间(h)',1/60],'秒':['时间(h)',1/3600],second:['时间(h)',1/3600],sec:['时间(h)',1/3600],
 '个月':['时间(月)',1],'月':['时间(月)',1],month:['时间(月)',1],year:['时间(月)',12],'年':['时间(月)',12],
 '毫米汞柱':['mmhg',1],'公斤':['kg',1],'千克':['kg',1],'克':['剂量(mg)',1000],'微克':['剂量(mg)',.001],'毫克':['剂量(mg)',1],ug:['剂量(mg)',.001],g:['剂量(mg)',1000],mg:['剂量(mg)',1],ng:['剂量(mg)',.000001],
 '倍':['倍数',1],fold:['倍数',1],'%':['百分比',1],'个百分点':['百分点',1],'percentage point':['百分点',1],
 'percent':['百分比',1],'例':['样本量',1],'名':['样本量',1],'人':['样本量',1],patients:['样本量',1],participants:['样本量',1],subjects:['样本量',1],individuals:['样本量',1],adults:['样本量',1]
}
for(const term of ['case','cases','patient','participant','subject','individual','adult','men','women','children','volunteers','persons','subjects','people','patients','位'])unitMap[term]=['样本量',1]
const metric={or:'OR',oddsratio:'OR',hr:'HR',hazardratio:'HR',rr:'RR',riskratio:'RR',relativerisk:'RR',r:'r',rho:'ρ',β:'β',p:'P',pvalue:'P',p值:'P',n:'样本量',样本量:'样本量',风险比:'HR/RR',比值比:'OR',相关系数:'r'}
const units=String.raw`(?:percentage points?|cases?|men|women|children|volunteers?|persons?|people|participant[s]?|patient[s]?|individual[s]?|subject[s]?|adults?|percent|fold|weeks?|wks?|months?|years?|days?|hours?|hrs?|minutes?|mins?|seconds?|secs?|m?mol\/l|[num]?g\/(?:kg|ml|dl|l)|kg\/m2|ml\/kg\/min|mmhg|mmol|[num]?g|kg|ml|cm|mm|nm|um|h|d)(?![a-z])|%|个百分点|小时|个月|分钟|名|例|位|人(?!群)|年|日|周|月|天|秒|倍|毫克|微克|千克|公斤|毫米汞柱|克`
const num=String.raw`[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?`
// Only the fixed patterns below are cached. matchAll clones its regexp.
const patterns=new Map()
function regex(s){
  if(!patterns.has(s))patterns.set(s,new RegExp(s,'giu'))
  return patterns.get(s)
}
// Preserve the role of an amount. Identical digits can refer to a
// baseline, a final value, a fraction of participants or a change.
// A percentage may quantify the condition of a comparison rather than
// its outcome. These short dependency patterns are vetoes only. A shared
// target never raises confidence or permits an additional numerical match.
function percentBasis(s,m,role){
  if(role==='人群占比'||role==='误差项')return ''
  const left=s.slice(Math.max(0,m.index-122),m.index).trim()
  const right=s.slice(m.index+m[0].length,m.index+m[0].length+125).trim()
  const hasEndpoint=/\b(?:risk|probability|likelihood|incidence|mortality|prevalence|hazard|survival|odds|failure rate)\b|风险|概率|发生率|发病率|死亡率|患病率|存活率|故障率|失效率/
  const outcomeAfter=hasEndpoint.test(right)
  if(!outcomeAfter&&!hasEndpoint.test(left))return ''
  const trailing=left.replace(/(?:\b(?:around|approximately|about|roughly|nearly|almost|over|under|up to|at least|at most|as much as)|大约|约为|约|近|最多|至少|超过)$/,'').trim()
  const before=trailing.replace(/(?:\b(?:by|of|at|was|is|to|from|than)|约为|了|至|为)$/,'').trim()
  const base=before.replace(/(?:\b(?:increas(?:e[ds]?|ing)|decreas(?:e[ds]?|ing)|reduc(?:e[ds]?|tion|ing)|change[ds]?|decline[ds]?|drop(?:s|ped)?|rose|fell|rise[sn]?|lowered|was|is|reached|grew|fall|gain|cut|loss|higher|lower)|下降|增加|升高|降低|上升|提高|变化|改变|减少|增长|改善|下调|提升|上调|扩大|缩小|削减|延长|缩短|调整|增加到|增幅|降幅|达到|高出)$/,'').trim()
  const head=base.replace(/(?:\b(?:was |is |has |had |can |may )?(?:significantly|substantially|markedly|also)|\b(?:was|is|has|had|can|may)|显著|明显|平均|相对)$/,'').trim()
  // Explicit object on the left, or a change followed by its complement.
  if(/(?:\b(?:risk|probability|incidence|mortality|likelihood|prevalence|hazard|survival|odds|failure rate)|风险|概率|发生率|发病率|死亡率|患病率|存活率|故障率|失效率)$/.test(head))return '结局'
  if(/\b(?:risk|likelihood|probability|odds|incidence|prevalence|hazard) of (?:[a-z-]+ ){0,4}[a-z-]+$/.test(head)&&!/\b(?:and|with|after|before|while|when|whose|during|for|at|that|by|if)\b/.test(head.slice(head.lastIndexOf(' of '))))return '结局'
  if(!outcomeAfter)return ''
  const tail=right.split(/[;:.!?。；！？\d%]/)[0]
  if(!hasEndpoint.test(tail))return ''
  const local=head.split(/[,，、;；。:.!?]/).pop()
  const input=base!==before||/(?:降低|提高|增加|减少|缩短|延长|改变|调低|调高|调节|削减|扩大|缩小|控制)[\u4e00-\u9fff]{1,12}$/.test(before)||/\b(?:by|to)$/.test(trailing)&&/\b(?:increas(?:e[ds]?|ing)|decreas(?:e[ds]?|ing)|reduc(?:e[ds]?|ing)|lower(?:ed|ing)?|cut(?:ting)?|rais(?:e[ds]?|ing)|boost(?:ed|ing)?|chang(?:e[ds]?|ing)) (?:[a-z-]+ ){0,4}[a-z-]+$/.test(before)
  // A measured input precedes a second predicate with its own outcome.
  // Do not cross sentence boundaries, enumerated values or group changes.
  const connects=/\b(?:associat(?:ed|es) with|linked to|led to|leads? to|results? in|resulted in|increase[ds]?|decrease[sd]?|reduce[sd]?|lower(?:ed|s)?|raise[sd]?|affect(?:ed|s)?|predicted|cuts?|reducing|increasing|lowering|decreasing)\b/
  const lead=tail.replace(/^(?:,\s*)?(?:(?:was|is|were|are|may|can|could|would|will|also|each|alone|significantly|substantially|directly|markedly|further|independently) ){0,4}/,'')
  if(input&&!hasEndpoint.test(local)){
    if(lead.search(connects)===0)return '条件'
    if(/^(?:后|时|以后|之后|，|,|的情况下){0,3}\s*(?:能|可|则|会|能够|可以|明显|显著|可能|使|将|导致|有助于|引起|伴随|与|相关|带来|也){0,4}(?:增加|降低|减少|提高|升高|下降|上升|改善|影响|减小|改变|减轻|[\u4e00-\u9fff]{0,14}(?:风险|概率|发生率|发病率|死亡率|患病率|存活率|故障率|失效率))/.test(tail))return '条件'
  }
  const comp=/^(?:(?:relative |absolute )?(?:decrease|increase|rise|reduction|change|drop|decline) (?:in|of) |(?:higher|lower|reduced|increased|less|more) )/.exec(tail)
  if(!comp)return ''
  const after=tail.slice(comp[0].length)
  const noun=after.split(connects)[0].split(/[,，]| (?:and|that|when|after|will|can|would|may|was|is|had|significantly) /)[0]
  if(noun.length>64)return ''
  if(hasEndpoint.test(noun))return '结局'
  if(noun&&connects.test(after)&&!/\b(?:and|while|or|but|whereas)\b/.test(after)&&!hasEndpoint.test(after.split(connects)[0]))return '条件'
  return ''
}
function incompatibleBasis(c,e){
  return c.basis&&e.basis&&c.basis!==e.basis
}
function amountRole(s,m,k){
  if(/^(?:时间|置信|样本|剂量|[pPrρ]|HR|OR|RR|β)/.test(k))return ''
  const left=s.slice(Math.max(0,m.index-48),m.index),right=s.slice(m.index+m[0].length,m.index+m[0].length+50)
  if(k==='百分比'&&/^\s*(?:of (?:the )?(?:recruited |eligible |enrolled |study )?(?:participants|cases|respondents|women|patients|subjects|children|adults|people|men|individuals)\b|的?(?:患者|受试者|参与者|样本|病例))/.test(right))return '人群占比'
  if(/(?:\bfrom|从|自|由)\s*$/.test(left))return '起点'
  if(/(?:\bto|(?<!表)达到?|降至|升至|到|增加至|减少至|至)\s*$/.test(left))return '终点'
  if(/(?:\bby|\b(?:increase|reduction|decrease) of|增幅|降幅|变化量|增长|增加|上升|减少|降低|下调|升高|提高|下降|减轻|升高|高出|低于|要高|要低)(?:了|为|约)?\s*$/.test(left)||/^\s*(?:increase|higher|decrease|reduction|lower|drop|rise|more|less)\b/.test(right))return '改变量'
  return ''
}
// Bind a value to an outcome only if that outcome immediately precedes
// it. This avoids choosing the same unit from a neighboring measurement.
const outcomes=[
 ['引用',/(?:\bcitation(?:s| rates?| counts?| impact)?|引用(?:次数|量|率)?|被引(?:次数|量|率)?)$/],
 ['关注评分',/(?:\baltmetric (?:attention )?scores?|(?:网络|在线|学术)?关注(?:度)?评分)$/],
 ['疲劳',/(?:\bfatigue(?: scores?)?|疲劳(?:评分)?)$/],
 ['握力',/(?:\b(?:hand)?grip strength|握力)$/],
 ['瘦体重',/(?:\blean (?:body )?mass|\bfat[- ]free mass|瘦体重|去脂体重)$/],
 ['脂肪量',/(?:\bfat mass|体脂量|脂肪量)$/],
 ['体重',/(?:\b(?:body )?(?:weight|mass)|体重)$/],
 ['体质指数',/(?:\bbody mass index|\bbmi|体重指数|体质指数)$/],
 ['收缩压',/(?:\bsystolic (?:blood pressure|bp)|\bsbp|收缩压)$/],
 ['舒张压',/(?:\bdiastolic (?:blood pressure|bp)|\bdbp|舒张压)$/],
 ['血压',/(?:\bblood pressure|\bbp|血压)$/],
 ['死亡率',/(?:\b(?:mortality|death rate)|死亡率|病死率)$/],
 ['生存率',/(?:\bsurvival rate|生存率|存活率)$/],
 ['心率',/(?:\bheart rate|心率)$/],
 ['疼痛',/(?:\bpain(?: scores?)?|疼痛(?:评分)?)$/],
 ['焦虑',/(?:\banxiety(?: scores?)?|焦虑(?:评分)?)$/],
 ['睡眠',/(?:\bsleep(?: scores?)?|睡眠(?:评分)?)$/],
 ['血糖',/(?:\b(?:blood|plasma) glucose|血糖)$/],
 ['糖化血红蛋白',/(?:\bhba1c|糖化血红蛋白)$/]
]
// Percentages sometimes precede the measured outcome. The intervening
// parentheses may contain uncertainty but never a second participant arm.
const following=[
 ['引用',/^(?:citation(?:s| counts?| rates?| impact)?\b|引用(?:次数|量|率)?|被引(?:次数|量|率)?)/],
 ['关注评分',/^(?:altmetric (?:attention )?scores?\b|(?:网络|在线|学术)?关注(?:度)?评分)/],
 ['死亡率',/^(?:mortality\b|death rates?\b|死亡率)/],['生存率',/^(?:survival rates?\b|生存率|存活率)/],
 ['血压',/^(?:blood pressure\b|血压)/],['收缩压',/^(?:systolic (?:blood pressure|bp)\b|收缩压)/],
 ['舒张压',/^(?:diastolic (?:blood pressure|bp)\b|舒张压)/],['心率',/^(?:heart rate\b|心率)/],
 ['体重',/^(?:(?:body )?weight\b|体重)/],['握力',/^(?:(?:hand)?grip strength\b|握力)/],
 ['疼痛',/^(?:pain(?: scores?)?\b|疼痛(?:评分)?)/],['睡眠',/^(?:sleep scores?\b|睡眠评分)/],
 ['焦虑',/^(?:anxiety(?: scores?)?\b|焦虑(?:评分)?)/],
 ['疲劳',/^(?:fatigue(?: scores?)?\b|疲劳(?:评分)?)/]
]
function afterMetric(s,m){
 const right=s.slice(m.index+m[0].length,m.index+m[0].length+174).trim()
 const clean=right.replace(/^\((?:±|(?:[0-9.]+%\s*)?(?:ci\b|confidence intervals?|置信区间))[^()]{1,94}\)\s*/,'')
 const a=/^(?:(?:relative )?(?:increase|decrease|drop|reduction|rise|gain|improvement) in |(?:more|less|fewer|higher|lower|greater|increased|reduced|decreased) |更高的|更低的|的提升|的改善|的降低)(.+)/.exec(clean)
 return a?following.find(([,test])=>test.test(a[1]))?.[0]||'':''
}
function outcomeOf(s,m,k){
  if(!/^(?:kg|kg\/m2|mmhg|百分比|百分点|倍数|未标单位的数值|mmol\/l)$/.test(k))return ''
  const post=afterMetric(s,m)
  if(post)return post
  const left=s.slice(Math.max(0,m.index-64),m.index)
  const prefix=left.replace(/\s*[\[(]?\s*$/,'').replace(/\s*(?:\b(?:from|to|by|of|was|were|is|at)|(?:至|到|为|了))$/,'').trim().replace(/\s*(?:(?:significantly )?(?:increase[ds]?|decrease[ds]?|rose|fell|declined|dropped|reduced|changed|decreased|reduction|change)|(?:显著|明显)?(?:升高|下降|增加|降低|减少|上升|降|升))$/,'').trim()
  return outcomes.find(([,re])=>re.test(prefix))?.[0]||''
}
const close=(a,b)=>Math.abs(a-b)<Math.max(1e-11,Math.abs(a)*1e-8)
export const quantities=text=>quantitiesFolded(fold(text))
export function quantitiesFolded(text){
  if(!/\d/.test(text))return []
  const s=text.replace(/mm\s+hg\b/g,'mmhg').replace(/[μµ]/g,'u').replace(/≤/g,'<=').replace(/≥/g,'>=').replace(/\b(\d{1,3}),(?=\d{3}\b)/g,'$1')
  const results=[],occupied=[]
  function take(m,k,value,op='=',extra={}){
    if(results.length>=38||!Number.isFinite(value)||occupied.some(([a,b])=>m.index<b&&m.index+m[0].length>a))return
    let raw=m[0].trim()
    // A recall window names the outcome. It is not an additional visit.
    // Keep its units and allow direct window-to-window comparisons.
    if(k==='时间(h)'&&/^\d+[- ]days?$/.test(raw)&&/^\s*(?:point[- ]prevalence|recall (?:period|window|score))\b/.test(s.slice(m.index+m[0].length)))k='评估时间窗(h)'
    const outcome=outcomeOf(s,m,k)
    let role=amountRole(s,m,k)
    const prev=s.slice(Math.max(0,m.index-96),m.index)
    // ± is uncertainty, not another point estimate. Likewise "up to"
    // is a bound, not "rose to" or an exact amount.
    if(/±\s*$/.test(prev)){
      raw='± '+raw;k='误差（'+k+'）';role='误差项'
    }else if(op==='='&&!/^(?:置信区间|P|p|OR|RR|HR)$/.test(k)){
      const bound=/(\b(?:up to|at most|no more than|not more than|at least|no less than|not less than|less than|more than|over|under)|至多|最高(?:可)?达|最多(?:达到?)?|不超过|不高于|不少于|至少|不低于|超过|不足|小于|大于|<=|>=|<|>)\s*$/.exec(prev)
      if(bound&&k!=='未标单位的数值'){
        const token=bound[1]
        raw=token+' '+raw
        op=/^(?:at least|no less than|not less than|不少于|至少|不低于|>=)$/.test(token)?'>=':/^(?:more than|over|超过|大于|>)$/.test(token)?'>':/^(?:less than|under|不足|小于|<)$/.test(token)?'<':'<='
        if(token==='up to'||/^(?:最高|最多)/.test(token))role=afterMetric(s,m)||/\b(?:increase|decrease|reduction|gain|loss)\b|增加|降低|下降|增长|减少|减轻/.test(prev)?'改变量':''
      }
    }
    const signedDelta=!!outcome&&value<0&&/\(\s*$/.test(prev)&&/\b(?:reduction|decrease|decreased|reduced|decline|loss|fall)s?\b|下降|降低|减少/.test(prev)&&!/\b(?:by|to|from|of)\s*\(\s*$/.test(prev)
    if(signedDelta)role='改变量'
    if(outcome&&afterMetric(s,m)&&!role)role='改变量'
    const item={k,value,op,raw,at:m.index,role,outcome,signedDelta,...extra}
    if(k==='百分比'||k==='百分点'){
      const basis=percentBasis(s,m,role)
      if(basis)item.basis=basis
    }
    results.push(item)
    occupied.push([m.index,m.index+m[0].length])
  }
  for(const m of s.matchAll(regex(String.raw`(?:(\d{2}(?:\.\d+)?)\s*%\s*)?(?:\bci\b|confidence intervals?|置信区间)\s*(?:为|是|of|from|[:,=])?\s*[\[(]?\s*(${num})\s*%?\s*(?:,|to|至|~|-)\s*(${num})\s*%?`)))take(m,'置信区间',+m[2],'=',{upper:+m[3],level:m[1]||''})
  for(const m of s.matchAll(regex(String.raw`(?<![a-z\d])((?:p[- ]?value|p值|p|n|or|hr|rr|r|rho|odds ratio|hazard ratio|risk ratio|relative risk|β|样本量|风险比|比值比|相关系数))(?![a-z])\s*(?:was|is|of|为|约为)?\s*(<=|>=|<|>|=|:|≈|~)?\s*(${num})(?![\d%])`))){
    const k=metric[m[1].replace(/[- ]/g,'')]
    if(!k||/^(n|p|r|or|hr)$/.test(m[1])&&!m[2]&&m[0].indexOf(' ')<0)continue
    if((k==='P'||k==='r')&&Math.abs(+m[3])>1||k==='P'&&+m[3]<0)continue
    if(k==='样本量'&&/^\s*(?:mg|h|%)/.test(s.slice(m.index+m[0].length)))continue
    take(m,k,+m[3],m[2]&&m[2]!==':'?m[2]:'=')
  }
  // In a range written with one unit, the right endpoint must not be
  // reused as a point estimate. A leading minus is part of the value.
  for(const m of s.matchAll(regex(String.raw`(?<![a-z0-9.])(${num})\s*(?:-|~|至|到|\bto\b)\s*(${num})\s*(${units})`))){
    if(/(?:\bfrom|从|自|由)\s*$/.test(s.slice(Math.max(0,m.index-10),m.index)))continue
    let u=m[3]
    if(!unitMap[u])u=u.replace(/s$/,'')
    const [k,mult]=unitMap[u]||[u,1]
    take(m,k,+m[1]*mult,'range',{upper:+m[2]*mult,role:'报告区间'})
  }
  for(const m of s.matchAll(regex(String.raw`(?<![a-z0-9.])(${num})\s*±\s*(${num})\s*(${units})`))){
    let u=m[3]
    if(!unitMap[u])u=u.replace(/s$/,'')
    const [k,mult]=unitMap[u]||[u,1]
    const a=[m[1]],b=[m[0].slice(m[0].indexOf('±')+1).trimStart()]
    a.index=m.index;b.index=m.index+m[0].length-b[0].length
    take(a,k,+m[1]*mult,'=',{raw:a[0]+' '+m[3]})
    take(b,k,+m[2]*mult)
  }
  for(const m of s.matchAll(regex(String.raw`(?<![a-z0-9.])([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*[- ]?\s*(${units})`))){
    let u=m[2]
    if(+m[1]>1800&&['年','year','years'].includes(u))continue
    if(u==='%'&&/^\s*(ci\b|confidence|置信区间)/.test(s.slice(m.index+m[0].length)))continue
    if(/^(?:\d\d|[0-9])$/.test(m[1])&&/([a-z]+|[a-z]\d)-$/i.test(s.slice(Math.max(0,m.index-12),m.index)))continue
    if(!unitMap[u])u=u.replace(/s$/,'')
    const [k,mult]=unitMap[u]||[u,1]
    take(m,k,+m[1]*mult)
  }
  // Prefix-style time points are common in figure descriptions.
  for(const m of s.matchAll(regex(String.raw`\b(day|week|year|month|hour)\s*(\d+(?:\.\d+)?)\b`))){
    const [k,mult]=unitMap[m[1]]
    take(m,k,+m[2]*mult,'=',{point:true})
  }
  // Unit-free scores are useful as a caution, never sufficient by
  // themselves to establish support. Exclude labels, IDs and citations.
  for(const m of s.matchAll(regex(String.raw`(?<![a-z0-9.\[])([+-]?(?:\d+(?:\.\d+)?|\.\d+))(?![\da-z%\]])`))){
    const left=s.slice(Math.max(0,m.index-36),m.index)
    if(/(?:[a-z]-|图|表|figure|table|fig\.?|ref\.?|group|arm|疾病分型|第)\s*$/.test(left))continue
    if(/(?:\b(?:from|to|of|by|at|was|were|is|are|mean|median|score|only)|从|到|为|至|降低了?|增加了?|下降了?|提高了?|减少了?|[=<>±])\s*$/.test(left)||m[1].includes('.'))take(m,'未标单位的数值',+m[1])
  }
  return results.sort((a,b)=>a.at-b.at)
}
function bounds(x){
  switch(x.op){
    case '>':case '>=':return [x.value,Infinity]
    case '<':case '<=':return [-Infinity,x.value]
    default:return [x.value,x.value]
  }
}
export function compareQuantity(c,e){
  if(c.k!==e.k)return 'absent'
  if(incompatibleBasis(c,e))return 'context'
  if(c.op==='range'||e.op==='range'){
    if(c.op!==e.op||c.outcome&&e.outcome&&c.outcome!==e.outcome)return 'context'
    return close(c.value,e.value)&&close(c.upper,e.upper)?'match':'different'
  }
  if(c.outcome&&e.outcome&&c.outcome!==e.outcome)return 'context'
  if(c.role==='改变量'&&e.role==='改变量'&&c.outcome&&c.outcome===e.outcome&&c.signedDelta!==e.signedDelta&&close(c.value,-e.value)&&(c.signedDelta||e.signedDelta))return 'match'
  if(c.role&&e.role&&c.role!==e.role)return 'context'
  if(c.k==='未标单位的数值'&&!close(c.value,e.value))return 'unknown'
  if(c.k==='置信区间'){
    if(c.level&&e.level&&c.level!==e.level)return 'different'
    if(close(c.value,e.value)&&close(c.upper,e.upper))return !e.level&&c.level?'unknown':'match'
    return 'different'
  }
  if(e.op===c.op&&close(c.value,e.value))return 'match'
  if(e.op===c.op&&e.op!=='='&&/^(?:up to|最高|最多)/.test(e.raw||'')&&/^(?:up to|最高|最多)/.test(c.raw||''))return 'different'
  const [a,b]=bounds(c),[x,y]=bounds(e)
  if(x>b||y<a||x===b&&(e.op==='>'||c.op==='<')||y===a&&(e.op==='<'||c.op==='>'))return 'different'
  if(x>=a&&y<=b&&!(a===x&&c.op==='>'&&e.op!=='>')&&!(b===y&&c.op==='<'&&e.op!=='<'))return 'match'
  return 'unknown'
}
export function compareValues(claim,evidence){
  const rows=[]
  for(const c of claim){
    const pool=evidence.filter(e=>c.k===e.k)
    const targets=c.outcome?pool.filter(x=>x.outcome===c.outcome):[]
    const separate=targets.length&&pool.every(v=>v.outcome)&&claim.filter(x=>x.k===c.k).every(x=>x.outcome)
    const candidates=separate?targets:pool
    const family=claim.filter(x=>x.k===c.k&&(!separate||x.outcome===c.outcome))
    const rolesMatch=c.role&&family.filter(x=>x.role===c.role).length===1
    const sameRole=rolesMatch?candidates.filter(x=>x.role===c.role):[]
    const comparable=sameRole.length===1&&family.length===candidates.length?sameRole:candidates
    const results=comparable.map(e=>compareQuantity(c,e))
    let state=!candidates.length?'absent':results.includes('match')?'match':results.includes('context')?'context':results.includes('unknown')?'unknown':'different'
    // Never reuse one amount for two study arms. If roles are not
    // explicit on both sides, require manual confirmation for multiple values.
    if((candidates.length>1||family.length>1)&&candidates.length&&(!rolesMatch||sameRole.length!==1||family.length!==candidates.length)){
      if(new Set([...candidates,...family].map(x=>[x.value,x.upper,x.op].join(':'))).size>1||family.length!==candidates.length)state='ambiguous'
    }
    const annotate=x=>(x.outcome&&(state==='context'||separate&&pool.length>1)?x.outcome+' ':'')+x.raw+(state==='context'&&x.role?'（'+x.role+'）':'')
    if(state==='context'&&pool.length===1&&family.length===1&&incompatibleBasis(c,pool[0])){
      const label=x=>(x.basis==='条件'?'条件变化 ':'结局指标 ')+x.raw
      rows.push({kind:c.k,claim:label(c),evidence:label(pool[0]),state,basisMismatch:true})
    }else rows.push({kind:c.k,claim:annotate(c),evidence:comparable.map(annotate).join('、'),state})
  }
  return rows
}
export function pSignal(values){
  const ps=values.filter(v=>v.k==='P')
  if(ps.length!==1)return ''
  const p=ps[0],v=p.value
  if(p.op==='='&&v===.05)return ''
  if(p.op==='='||p.op==='<'||p.op==='<='){
    if(v<.05||v===.05&&p.op==='<')return 'sig'
  }
  if(['=','>','>='].includes(p.op)&&v>=.05)return 'ns'
  return ''
}
