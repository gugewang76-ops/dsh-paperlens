// A mismatch in endpoint, qualification or exposure is a reason to read
// the source. It is never itself a hard verdict. Prefer a statement of the
// actual result and label contextual definitions as such.
import {plain,words,bindNames} from './cite-bind.js'
import {hasTerm} from './cite-denotation.js'
const hedged=/\b(?:not true|failed to|unconfirmed|no evidence|hypothes\w*|it is not known|assuming|retract\w*|speculat\w*|no longer)\b/
const neg=/\b(?:not|never|none|without|no|cannot|unlikely|doesn['’]t|don['’]t|can't|unrelated|failed)\b/
const down=/\b(?:low|lower|reduced|decreased|diminished|less)\b/
function cue(e,kind,reason,ask,links=[],facet='证据范围'){
  return {e,kind,reason,ask,links,facet,category:'scope'}
}
function bridge(ctx,e,test,allowDesign=false){
  return ctx.around(e).find(r=>{
    if(r.ordinal===e.ordinal||r.text.length>1300)return false
    const t=plain(r.text)
    if(!allowDesign&&(ctx.blocked(r.text,r.after)||hedged.test(t)))return false
    return test(t,r)
  })
}
const singular=s=>s.replace(/ies$/,'y').replace(/(?<!s)s$/,'')
const factor=/\b(?:genetic|hereditary|inherited|environmental|lifestyle|behavioral|behavioural)\b/
const restriction=/\b(?:solely|entirely|exclusively|only|purely|wholly)\b/
const bio=/\b(?:genetic|hereditary|inherited)\b/
const group=/\b(?:people|persons?|participants?|subjects?|patients?|individuals?|children|women|men)\b/
const disease=/\b(?:disease|illness|condition|disorder|syndrome|cancer|tumor|injury|mortality|stroke|failure|death|progression|relapse)\b/
const model=/\b(?:mice|mouse|rats?|rodents?|animal models?|murine|in vitro|cell lines?)\b/
const change=/\b(?:reduced|increased|decreased|diminished|lower|higher|more|less|elevated)\b/
const firstId=s=>s.match(/\b[a-z][a-z0-9-]*\d[a-z0-9]*\b/)?.[0]
function direction(ctx,e,t){
  const {q}=ctx
  if(restriction.test(q)&&factor.test(q)&&!neg.test(q)&&factor.test(t)&&/\b(?:established|known|recognised|recognized|independent) (?:[a-z-]+ ){0,2}risk factors?\b/.test(t)){
    const risk=/\b(established|known|recognised|recognized|independent) ([a-z-]+) risk factors?\b/.exec(t)
    const subject=q.split(/\b(?:development|is|are|was|results?|arises?|depends?|caused|occurs?)\b/)[0].trim()
    if(risk&&factor.test(risk[2])&&bio.test(q)!==bio.test(risk[2])&&!q.includes(risk[2])&&subject.length>=4&&hasTerm(t,subject)&&!/\b(?:no|not|never) (?:an? |the )?(?:known|established|recognised|recognized|independent)\b/.test(t)){
      const r=bridge(ctx,e,u=>u.includes(subject)&&/interaction/.test(u),true)
      return cue(e,'exclusiveRisk','文稿使用排他归因，原文还列有另一类已知风险因素','请分清风险因素、主效应和交互项。交互项不显著不代表没有该类风险',[[r,'交互项的研究范围']],'排他归因')
    }
  }
  if(!neg.test(q)&&group.test(q)&&/\b(?:counteract\w*|imped\w*|protect\w*|suppress\w*|prevent\w*|limit\w*|reduce\w*)\b/.test(q)&&disease.test(q)&&group.test(t)&&/\b(?:associated|correlated|linked) (?:with|to) (?:an? )?(?:increased|higher|greater|worsening) (?:disease |illness )?(?:activity|progression|severity|risk)\b/.test(t)){
    const subject=singular(q.split(' ')[0]),acronym=q.match(/\(([a-z][a-z0-9]{2,9})\)/)?.[1]
    if(subject.length>4&&acronym&&hasTerm(t,acronym)&&(hasTerm(t,subject)||hasTerm(t,subject+'s'))&&!neg.test(t)){
      const b=bridge(ctx,e,u=>model.test(u)&&u.includes(subject)&&hasTerm(u,acronym)&&group.test(u))
      if(b)return cue(e,'mixedSubjects','人群段落报告与活动度、风险或严重度升高相关，文稿却指向保护','相邻结果还涉及动物。请限定人群，核实关联的对象及是否有因果证据',[[b,'并列的动物与人群结果']],'人群方向')
    }
  }
  if(/\bcontribut\w* to\b/.test(q)&&!neg.test(q)&&/\b(?:host|donor)\b/.test(t)&&/\b(?:expand|persist|remain|restore\w*)\b/.test(t)){
    const shared=words(q).filter(x=>x.length>4&&t.includes(x))
    if(shared.length>=2&&/\b(?:compromised|impaired|limited|deficient|absent)\b/.test(t)){
      const stable=bridge(ctx,e,u=>/steady state|homeostasis/.test(u)&&/\b(?:independent\w*|self-maintain\w*)\b/.test(u)&&shared.some(k=>u.includes(k)))
      if(stable)return cue(e,'maintenance','原文将特殊条件下的补充和稳态下的独立维持分开讨论','请核查来源与状态。特殊情形下仍能维持，不能排除所有其他来源',[[stable,'稳态结论']])
    }
  }
  const relation=/\b(low|high|reduced|increased) ([a-z-]{5,}) (?:density|frequency|occupancy|abundance|levels?) (?:correlates|is associated) with (low|high|reduced|increased) ([a-z-]{5,})\b/.exec(q)
  if(relation&&down.test(relation[1])===down.test(relation[3])&&t.includes(relation[2])&&hasTerm(t,relation[4])&&!neg.test(t)&&/\b(?:disfavor\w*|exclude\w*|incompatible with|inversely related to|inhibits?|impedes?)\b/.test(t)&&/dense|density|densities|abundan|high|cluster/.test(t)){
    const index=t.search(/\b(?:disfavor\w*|exclude\w*|incompatible|inversely|inhibits?|impedes?)\b/)
    if(t.indexOf(relation[4])<index&&t.indexOf(relation[2])>index)return cue(e,'antagonism','文稿写成两项同向变化，原文描述高密度状态不利于另一方','局部排斥关系不足以给出总体相关系数，请核实测量层级和适用群体',[],'关系方向')
  }
  const eliminate=/\b(?:silencing|deletion|elimination|loss|knockdown|removal) of ([a-z0-9-]+)\b/.exec(q)
  if(eliminate&&!neg.test(q)&&/\b(?:essential|important|required|necessary|promotes?)\b/.test(q)&&/\bmaintenance\b/.test(q)&&/\btumors?\b/.test(q)){
    const clean=x=>x.replace(/-/g,'')
    const id=/\b(?:eliminating|deleting|removing|silencing|depletion of|loss of) ([a-z0-9-]+) (?:resulted in|yielded|caused|led to)\b/.exec(t)
    if(id&&clean(id[1])===clean(eliminate[1])&&!neg.test(t)&&/\b(?:loss|death|elimination|clearance) of [a-z-]+ cells\b/.test(t)&&/\b(?:prolonged|improved|increased) survival\b/.test(t)){
      const system=bridge(ctx,e,u=>model.test(u)&&hasTerm(u,id[1])&&/\b(?:develop|model|express\w*)\b/.test(u))
      const goal=bridge(ctx,e,u=>u.includes('tumor maintenance'),true)
      if(system&&goal)return cue(e,'removal','文稿把降低该因子与肿瘤维持相连，原文的去除条件下病变细胞减少、存活延长','核实表达下调能否等同于去除，并保留模型和阶段限制',[[goal,'研究问题'],[system,'模型与对象']],'干预方向')
    }
  }
}
function endpoints(ctx,e,t){
  const {q}=ctx
  const decay=/\bhyper([a-z]{4,})emia\b/.exec(q)
  if(decay&&/\b(?:reduces?|lowers?|decreases?|prevents?)\b/.test(q)&&/\b(?:occlusion|thrombosis|clotting)\b/.test(q)&&!neg.test(q)&&hasTerm(t,decay[1])&&/\b(?:occlus\w*|occluded)\b/.test(t)){
    const pair=bridge(ctx,e,u=>hasTerm(u,decay[1])&&/\bpatency\b.*\bhigher\b.*\bbelow (?:the )?median\b.*\bthan\b.*\babove\b/.test(u)&&!neg.test(u))
    const scope=bridge(ctx,e,u=>hasTerm(u,decay[1])&&u.includes('patency')&&words(q).some(k=>k.length>=5&&u.includes(k)),true)
    if(pair&&scope)return cue(e,'reverseOutcome','较低浓度组通畅率更高，需复核文稿关于高浓度与不良终点减少的说法','先对齐分组阈值，再核对通畅、闭塞与具体病因。不能直接用互补数值替代',[[pair,'按浓度分组的比较'],[scope,'测量对象']],'反向终点')
  }
  if(/\b(?:lower|reduce|decrease|worsen|impair)\w* (?:the )?(?:efficacy|effectiveness)\b/.test(q)&&/\b(?:and|along with|together with|combined with)\b/.test(q)&&!neg.test(q)&&/\b(?:combination|combined)\b/.test(t)&&/\b(?:transient|temporary|short-term)\b.*\b(?:stabili[sz]ation|improvement|response|remission)\b/.test(t)){
    const shared=words(q).filter(x=>x.length>=5&&t.includes(x))
    const goal=bridge(ctx,e,u=>/\b(?:efficacy|effectiveness)\b/.test(u)&&/\b(?:whether|to assess|to test|to determine|to investigate)\b/.test(u),true)
    if(shared.length&&goal&&change.test(q)&&!neg.test(t))return cue(e,'transient','联合方案有短期稳定或改善的描述，文稿却概括为疗效下降','目的句只提出问题。请保留观察时段，核实能否归因到某一项改变',[[goal,'研究目的，不作结果使用']])
  }
  if(/\b(?:delaying|delay\w*|postpon\w*|slows?)\b/.test(q)&&/\b(?:degeneration|progression|onset|relapse|recurrence|development)\b/.test(q)&&/\b(?:showed|displayed|developed|exhibited|observed)\b/.test(t)&&!/\b(?:earlier|later|onset|delay\w*|postpone\w*|slow\w*|before|earl\w*|rate|time|duration|longer|shorter|faster)\b/.test(t)){
    const term=/\b(?:degeneration|progression|onset|relapse|recurrence|development)\b/.exec(q)[0],id=firstId(q)
    if(id&&hasTerm(t,id)&&hasTerm(t,term)&&/\b(?:and|along with)\b/.test(q)&&words(q).filter(k=>t.includes(k)).length>=4&&!ctx.around(e).some(r=>r.ordinal!==e.ordinal&&hasTerm(plain(r.text),term)&&/\b(?:delay\w*|slower|postpon\w*|earlier|later|time to)\b/i.test(r.text)))return cue(e,'timeCoverage','并列结果中出现了 '+term+'，该句没有比较发生时间或速度','请单独核实“延缓”这部分，不能将同句另外的变化当作时间证据')
  }
  if(/\b(?:low|little|limited|lack of|absence of)\b/.test(q)&&/\b(?:cell|tissue|organ)[- ]specific\b/.test(q)&&/\b(?:specificity|specific)\b/.test(t)&&/\b(?:regulat\w*|control)\b/.test(t)){
    const key=words(q).find(x=>x.length>8&&/path(?:y|ies)$/.test(x))?.slice(0,5)
    const instance=key&&bridge(ctx,e,u=>u.includes(key)&&/\b(?:cell|tissue|organ)[- ]specific\b/.test(u)&&/\b(?:defects?|abnormalities|dysfunction|changes?|symptoms?)\b/.test(u)&&!neg.test(u))
    if(instance)return cue(e,'specificity','文稿概括为特异性低，另一个模型结果直接描述了特异性缺陷','区分调控特异性与病理特异性，单个模型不能代表整类疾病',[[instance,'模型中的直接观察']])
  }
  const linked=/\b(?:reduced|lower|diminished) (?:sensitivity|responsiveness|response) to ([a-z][a-z0-9-]+)\b/.exec(q)
  if(linked&&/\b(?:resistance to|protection against|lower risk of)\b/.test(q)&&/\b(?:diseases?|disorders?)\b/.test(q)&&hasTerm(t,linked[1])&&!neg.test(t)&&/\b(?:diminished|reduced|lower)\b.*\b(?:function|ability|capacity|response|responsiveness)\b/.test(t)&&!/\b(?:risk|mortality|incidence|protection)\b/.test(t)){
    const d=bridge(ctx,e,u=>/\b(?:susceptibility|higher risk|increased risk|predisposit\w*)\b/.test(u)&&/\bdiseases?\b/.test(u)&&words(q).some(k=>k.length>5&&u.includes(k)))
    if(d)return cue(e,'surrogate','文稿称疾病抵抗力提高，原文在另一处讨论易感性，此处测量的是细胞功能','请分开反应性、生成量和功能，不能由中间指标推定疾病风险',[[d,'涉及易感性的另一处']])
  }
}

function bounds(ctx,e,t){
  const {q}=ctx
  if(/\b(?:high|increased|higher)\b/.test(q)&&/\b(?:increase|raise|elevate)\w* (?:the )?(?:risk of )?(?:mortality|death)\b/.test(q)&&!neg.test(q)&&/\b(?:low|reduced|lower)\b/.test(t)&&/\b(?:associated|linked|correlated)\b.+\b(?:higher|increased|greater)\b.+risk factors?\b/.test(t)&&!neg.test(t)){
    const exposure=/\b(?:low|lower|reduced) ([a-z]{5,})\b/.exec(t)?.[1]
    const tie=exposure&&hasTerm(q,exposure)&&bridge(ctx,e,u=>hasTerm(u,exposure)&&/\b(?:mortality|death)\b/.test(u)&&/\brisk factor\b/.test(u)&&down.test(u))
    if(tie)return cue(e,'riskProxy','原文提到的是低暴露组与更多危险因素相关，文稿写成高暴露导致死亡增加','引言中提到死亡不能替代本研究的结局。核实暴露分组、实际终点和因果措辞',[[tie,'背景中的死亡风险']])
  }
  if(/\b(?:combination|combined|compared|versus|over)\b/.test(q)&&/\bmodel\w*\b/.test(q)&&/\b(?:dramatic|strong|major|substantial|greater)\b/.test(q)&&/\b(?:estimated|predicted|model\w*)\b/.test(t)&&/\bmore effective\b.+\bthan\b/.test(t)&&/\blong\w*\b.*\bshort\w*/.test(t)){
    const trait=q.match(/\bnon-?([a-z]{6,})\b/)?.[1]
    const metric=words(q).filter(x=>x!==trait&&x.length>=6&&t.includes(x))
    if(trait&&hasTerm(t,trait)&&metric.length&&/\b(?:no|without|lacking)\b/.test(t.split('more effective')[0])){
      const def=bridge(ctx,e,u=>/\b(?:model|mathematical)\b/.test(u)&&metric.some(x=>u.includes(x)),true)
      if(def)return cue(e,'conditionalModel','模型中有不同排序的比较，且两种方案的作用时长不同','回看对照组、作用时长和场景，不能把条件性结果解释成普遍优势',[[def,'模型场景']])
    }
  }
  if(restriction.test(q)&&factor.test(q)&&!bio.test(q)&&/\bfamilial\b/.test(t)&&!neg.test(q)&&!/\b(?:no|not|never)\b/.test(t)){
    const x=q.match(/^([a-z]{5,}) (?:is|was|can|arises|results)\b/)?.[1]
    if(x&&t.includes('familial '+x)&&/\b(?:suspected|possible|observed)\b/.test(t)){
      const r=bridge(ctx,e,u=>u.includes('familial '+x))
      if(r)return cue(e,'familial','文稿排除了其他来源，原文讨论疑似家族聚集','亲属也可能有共同环境，不能单凭聚集推出遗传效应或排他归因',[[r,'家族观察的限定']])
    }
  }
  if(/\b(?:very|highly|nearly|almost)\s+(?:similar|identical|same)\b/.test(q)&&/\b(?:primary|initial|original)\b/.test(q)&&/\b(?:genomic|mutation\w*|genetic|sequence\w*)\b/.test(q)&&/\bshared (?:mutation|alteration|variant)\w*\b.*\b(?:non-?shared|private|unshared) (?:mutation|alteration|variant)\w*\b/.test(t)&&/\b(?:distinct|different|unique)\b/.test(t)&&/\b(?:primary|initial|original)\b/.test(t)){
    const pair=bridge(ctx,e,u=>u.includes('matched')&&/\b(?:genetic|genomic|sequencing)\b/.test(u),true)
    if(pair)return cue(e,'similarity','原文分开讨论共享与非共享部分的不同特征，文稿则概括为整体高度相似','请核实相似度的定义、分母和范围。局部有差异仍可与整体相似并存',[[pair,'配对比较范围']])
  }
  if(/\b(?:should|must|ought to)\b/.test(q)&&/\b(?:decrease\w*|reduce\w*|restrict\w*|limit\w*|avoid\w*|withdraw\w*)\b/.test(q)&&/\b(?:cost[- ]effective|cost saving|beneficial)\b/.test(t)&&!neg.test(t)&&!/\b(?:should|must|recommend\w*)\b/.test(t)){
    const shared=words(q).filter(x=>x.length>4&&t.includes(x))
    if(shared.length>=2){
      const other=bridge(ctx,e,u=>/\b(?:avoid|prevent|reduce|avert|save)\w*\b/.test(u)&&shared.every(k=>u.includes(k)))
      if(other)return cue(e,'recommendation','原文讨论成本或潜在获益，文稿增加了应当减少使用的建议','请找适用条件下的直接建议，不能把模型或经济结果直接当作决策结论',[[other,'获益的适用范围']])
    }
  }
}
export function boundaries(ctx){
  const {q,candidates}=ctx
  if(q.length>460||!/[a-z]/.test(q)||hedged.test(q)||/\b(?:may|might|hypoth\w*|whether|possible|could|would)\b/.test(q)||!/\b(?:contribut\w*|only|exclusively|solely|completely|wholly|entirely|across|resistance|along|high|low|higher|lower|increased|reduced|reduction|delaying|slows?|silen\w*|loss|elimination|removal|deletion|knockdown|prevents?|counteract\w*|protect\w*|inhibit\w*|reduce\w*|decrease\w*|efficacy|combination|dramatic|similar|should|must)\b/.test(q))return
  for(const e of candidates){
    if(!ctx.ok(e))continue
    const t=ctx.txt(e)
    if(hedged.test(t))continue
    const matched=direction(ctx,e,t)||endpoints(ctx,e,t)||bounds(ctx,e,t)
    if(matched)return matched
  }
}
// Add traceable context to an existing review without changing its
// direction. Definitions and objectives are marked as such. Never splice
// their verbs or numbers into a result.
export function extend(ctx,base){
  const {q,candidates,ix}=ctx
  const e=candidates[base.cue.index],t=ctx.txt(e),links=[]
  const next=(name,p,design=false)=>{
    const row=bridge(ctx,e,p,design)
    if(row)links.push([row,name])
  }
  let note='',facet=''
  const common=s=>words(q).some(k=>k.length>=5&&s.includes(k))
  const id=firstId(q)
  if(base.related!=null)links.push([candidates[base.related],'同一比较的补充结论'])
  switch(base.kind){
    case 'measure':
    case 'quantity': {
      const {aliases,doubts}=bindNames(ix,q,t)
      const def=doubts[0]||aliases[0]
      if(def&&ctx.around(e).includes(def.row))links.push([def.row,'文内名称定义'])
      if(doubts.length)note='疑似拼写差异不会自动合并。请先核实全称，再更正文稿或填写本次术语表并复算。'
      const source=/\bfrom (?:dietary )?([a-z][a-z0-9-]+) than /.exec(q)?.[1],other=/\b(?:ingestion|intake) of ([a-z][a-z0-9-]+)/.exec(t)?.[1]
      if(source&&other&&source!==other)note='请核实两处来源名称 '+source+' 和 '+other+' 的前缀，不自动改写。确认一致后可更正文稿或填写本次术语表并复算。'
      facet='术语与比较对象'
      break
    }
    case 'protection':
      next('原文风险估计和区间',s=>/confidence interval|\bci\b/.test(s)&&/relative risk|odds ratio|hazard ratio/.test(s)&&common(s))
      next('结局缩写',s=>/\([a-z\d-]{2,8}\)/.test(s)&&/severe|mortality|disease/.test(s)&&common(s))
      break
    case 'denominator':
      next('样本和目标人群',s=>/population|carriers?/.test(s)&&common(s)&&/prevalence|estimat/.test(s))
      break
    case 'derivative':
      next('另一实验层级',s=>model.test(s)&&common(s)&&/\b(?:resol\w+|improv\w+|decrease\w*|accelerat\w*)\b/.test(s))
      break
    case 'intervention':
      next('阻断或缺失条件',s=>id&&s.includes(id)&&/block|deficien|knockout/.test(s)&&/reduc|prevent|inhibit/.test(s))
      break
    case 'significance':
    case 'rates': {
      next('原试验分组',s=>/^(?:interventions?|arms?|treatments?)\b/.test(s)&&common(s)&&/\b(?:placebo|alone|monotherapy|control)\b/.test(s),true)
      if(links.some(([r])=>r?.text&&/placebo/i.test(r.text))&&/\bor\b/.test(q))note='请按方案句核对“或”和联合用药的区别，再逐一比较该时点的各项终点。'
      facet='组别、时间与结局'
      break
    }
    case 'trend':
      next('归因对象',s=>/\b(?:mortality|incidence)\b/.test(s)&&/related to|attribut\w* to|associated with/.test(s)&&common(s))
      break
    case 'joint':
      next('单项与多项分层',s=>/\b(?:one|1) (?:high |low |elevated )?(?:biomarker|measure|factor|marker)\b/.test(s)&&/odds ratio|hazard ratio|risk ratio/.test(s))
      break
    case 'amount':
      next('数量与募集',s=>/\b(?:recruit\w*|accumulat\w*)\b/.test(s)&&common(s))
      break
    case 'null':
      next('主要结局定义',s=>/^(?:main |primary )?outcome measures?\b/.test(s)&&common(s),true)
      next('研究问题，不作结果使用',s=>/^(?:objectives?|aims?|purpose)\b/.test(s)&&common(s),true)
      if(links.length)note='前文补足研究结局。只可说研究没有观察到该项作用，不宜据此推出绝对无效。'
      break
    case 'resistant':
      next('缺失组与对照的病程',s=>/wild[- ]type|controls?/.test(s)&&common(s)&&/persist\w*|resolv\w*|subsided|severe/.test(s))
      next('作者结论',s=>/^(?:conclusion|in summary|overall)/.test(s)&&common(s)&&/protect\w*|resistan\w*|susceptib\w*/.test(s))
      break
    case 'identifier':
      next('物种与同源关系',s=>/ortholog\w*|homolog\w*|counterpart/.test(s)&&common(s))
      break
    case 'speed':
      next('终点及风险估计',s=>/hazard ratio|risk ratio|relative risk/.test(s)&&common(s))
      break
    case 'scale':
      next('剂量和单位',s=>/\b(?:iu|international units?|milligrams?|mg)\b/.test(s)&&/intervention|treatment|received|supplement\w*/.test(s),true)
      break
    case 'forecast':
      next('模型情境',s=>common(s)&&/\b(?:model\w*|forecast\w*|simulat\w*|estimated|projection\w*)\b/.test(s),true)
      break
    case 'composite':
      next('具体风险和计数',s=>/risk ratio|odds ratio|relative risk/.test(s)&&s.includes('number')&&common(s))
      break
    case 'indicator':
      next('检测指标定义',s=>/measure|effect|concentrati|level/.test(s)&&/\([a-z0-9-]{3,10}\)/.test(s)&&common(s),true)
      next('相邻的结局范围',s=>/conclusion|interpretation/.test(s)&&/risk|associated/.test(s)&&common(s))
      break
  }
  if(links.length||note)return {e,links,note,facet:facet||'补充范围'}
}
