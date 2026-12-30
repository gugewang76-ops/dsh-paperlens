import {extraRelations} from './cite-perspective.js'
// Conservative counterexamples and event frames, shared by claims in
// different fields. Require a matching subject AND an expressed outcome.
import {words,definitions} from './cite-bind.js'
import {hasTerm} from './cite-denotation.js'
const unsafe=/\b(?:previous studies|formerly|tested whether|unknown|unclear|unable to|hypoth\w*|unconfirmed|plans? to|future|planned|incorrect|disputed|theoretical|speculat\w*|assumed|whether|if|designed to|to investigate|objective|to assess|we aimed|is needed|cannot conclude|premature|not only|no less|no more than|in the absence of|rather than|lack of|whereas|without evidence|retract\w*|fabricat\w*|alleged|misleading|uncertain|remains to be)\b|[?？]/
const no=/\b(?:no|not|never|none|neither|unlikely|cannot|can not|unable|lack\w*|failed|didn['’]t|doesn['’]t|don['’]t|isn['’]t|aren['’]t|wasn['’]t|unrelated|unassociated|ineffective|insufficient|inadequate|absent|unchanged|unaffected|unreliable|inaccurate)\b/
const soft=/\b(?:potential\w*|possible|possibly|may|might|could|perhaps|probably|tends?|suggest\w*|would|seem\w*|appear\w*|estimated|except|subgroup|preliminary|anticipated|expected|largely|post hoc|preclinical|in vitro|animal|rats?|murine|mice|mouse|under the assumption|projection\w*|uncertain\w*|further research|risk factor)\b/
const separate=/\b(?:but|except|unless|although|while|in contrast|than|unlike|compared|instead|versus|without|despite|previously|inconsistent|former|other authors|rejected|alone|simultaneously|combined|by contrast|earlier research)\b/
const boundary=/\b(?:no|not|neither|insufficient|lack\w*|little|non-?significant|inconclusive|unable|failed|weak|limited|inadequate)\b.{0,65}\b(?:evidence|association|difference|link|relationship|risk reduction|significant\w*|benefit|efficacy|effect|correlation|association|associated|correlated|proven|established)\b|\b(?:evidence|studies|data|proof)\b.{0,36}\b(?:lacking|absent|limited|insufficient|inconclusive|inadequate)\b/
const event=/\b(?:declar\w*|announc\w*|approv\w*|classifi\w*|authori[sz]\w*|recogn[izs]\w*|register\w*|designat\w*|report(?:s|ed)?)\b/
const month='january february march april may june july august september october november december'.split(' ')
function calendar(s){
  const re=/\b(?:(\d{1,2})(?:st|nd|rd|th)?\s+)?(january|february|march|april|may|june|july|august|september|october|november|december)(?:\s+(\d{1,2})\b(?:st|nd|rd|th|\(th\))?)?(?:[ ,]+((?:19|20)\d\d))?\b/g
  const arr=[...s.matchAll(re)]
  if(arr.length!==1)return
  const [,l,m,r,y]=arr[0],d=Number(l||r)
  if(!d||d>31||l&&r)return
  return {date:(month.indexOf(m)+1)+'月'+d+'日',y}
}
const tokens=s=>s.replace(/\b(?:organi[sz]ation)\b/g,'organization').replace(/\((?:[a-z]{2,7})\)/g,' ').replace(/\b(?:outbreak|novel|worldwide|global|world|officially|publicly|formally|situation|case|cases|the|were|was|have|had|not|has|will|into|from|than|this|that|there|they|been|which|during|after|because|their|with|called|known|currently|already|against|being|declared|announced|report\w*|also|new|previously)\b/g,' ')
function calendarEvent(s,e,t){
  const a=event.exec(s),b=event.exec(t)
  if(!a||!b||a[0].slice(0,5)!==b[0].slice(0,5)||separate.test(t)||no.test(t)||soft.test(t)||/\b(?:yet|still|by|before|after|as of|until|since|earlier|today|recently|previously|at that time)\b/.test(s))return
  const aa=calendar(s),bb=calendar(t),ns=no.test(s)
  if(!ns&&(!aa||!bb||aa.date===bb.date||aa.y&&bb.y&&aa.y!==bb.y))return
  if(!ns&&/\breport/.test(a[0]))return
  const strip=x=>tokens(x).replace(/\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/g,' ')
  const subject=words(strip(s.slice(0,a.index))),object=words(strip(s.slice(a.index+a[0].length)))
  const noted=new Set(words(strip(t)))
  if(!subject.length||!object.length||subject.length+object.length<3||[...subject,...object].some(k=>!noted.has(k)))return
  // Claims without a year need an explicit time qualification, not an
  // automatic date conflict. Headlines can also become outdated.
  if(ns)return {e,kind:'eventStatus',facet:'事件状态',reason:'文稿否认该事件，原文有相同主体和事项的肯定记录',ask:'核实机构、事件类型及文稿的截止日期，区分当时与后续状态'}
  return {e,kind:'eventDate',facet:'事件日期',reason:'同一事件的日期表述不同。文稿为 '+aa.date+'，原文为 '+bb.date,ask:'确认两处年份、时区和事件阶段，注意宣布日与生效日可能不同'}
}
function counted(ctx,s,e,t){
  if(!/\b(?:no[- ]?one|nobody|no (?:patient|participant|case|person|subject)s?|none of|never)\b/.test(s)||no.test(t)||soft.test(t)||separate.test(t))return
  const m=/^(?:no[- ]?one|nobody|no (?:patient|participant|case|person|subject)s?) (?:can |could |will |has )?(?:ever )?(recover(?:s|ed)?|survive[sd]?|relapse[sd]?|die[sd]?) (?:from |with |of )?([a-z0-9-]+(?: [a-z0-9-]+){0,2})\.?$/.exec(s)
  if(!m||m[2].length<4||!hasTerm(t,m[2]))return
  const verb=m[1].startsWith('recover')?'recovered':m[1].startsWith('surviv')?'survived':m[1].startsWith('relaps')?'relapsed':'died'
  if(!hasTerm(t,verb))return
  const quantitative=/\b([1-9]\d{0,6})\s*(?:\(\d+(?:\.\d+)?%\)\s*)?(?:(?:of|out of) (?:the )?\d+ )?(?:patients? |subjects? |participants? |individuals? |people |cases? )?(?:had |fully |successfully )?(recovered|survived|relapsed|died)(?=[., ]|$)/.exec(t)
  const target=t.indexOf(m[2])
  const single=quantitative&&quantitative[2]===verb&&target<quantitative.index&&
    /\b(?:subjects?|patients?|participants?|people|cases?|individuals?) (?:diagnosed |confirmed )?(?:with|to have) $/.test(t.slice(0,target))&&
    /^[ ,:()]*$/.test(t.slice(target+m[2].length,quantitative.index))&&!/\b(?:would|might|assumed|expected|after treatment with|hypothetical|target|simulation|modeled|modelled|predicted|model|examples?|selected|suspected|estimated|data missing|misclassified)\b/.test(t)&&
    !/\b(?:from|function|sens\w*|ability|motor|consciousness|only|at least|or|other)\b/.test(t.slice(quantitative.index+quantitative[0].length).split(/[.,;]/)[0])
  if(single&&ctx.ix.source.scope==='abstract')return {e,hard:true,kind:'observedSubset',facet:'全称否定的反例',reason:'文稿否认任何此类事件，原文在所述人群中记录了 '+quantitative[1]+' 例 '+verb,note:'这里只核对是否存在反例，不能由此估计总体概率。'}
  if(/\b(?:persons?|patients?|individuals?|subjects?|cases?|participants?)\b/.test(t)&&!/\b(?:after|prior|partial|recovery of|before|could|not all|tested)\b/.test(t)&&/recovered patients?|patients? (?:who |have )?(?:recovered|survived|relapsed|died)\b/.test(t))return {e,kind:'possibleSubset',facet:'全称限定',reason:'文稿排除了全部个例，原文提到可能符合条件的人群',ask:'请核实该人群的事件和对象，避免把背景介绍当作本研究的直接观察'}
}

// Local, conservative conceptual normalization for review. These aliases
// must never become identity proofs or world knowledge in a hard decision.
const filler=new Set(('active adult adversely affect against analysis associated association authors benefit better case cases causal cause causes chance change children clinical common compared conditions confirm confirmed consequence control could cure current currently deaths decline decrease decreased decreases develop developing disease dose effect effective effectiveness effects evidence existence existing exposed exposure factor factors following frequency given greater group harmless health high higher human humans impact improve improves incidence increase increased increases individuals ineffective infection injection intake interaction known leads lesser level likely linked low lower may might moderate negative new number observed on only outcomes overall patient patients person population positive possible potential potentially pressure prevent preventable preventing prevents protect protection provide raise randomised randomized rate rates recently reduce reduced reduces reduction regarding related relationship relative report result results review risk risks role sample seems severe severity shows significant significantly some study suggests support survive system systematic taking tendency tested than therapies therapy total treat treated treatment trial trials use using weak without works worse').split(' '))
function norm(s){
  return s.replace(/\bcan['’]t\b/g,'cannot').replace(/\b(?:isn|aren|wasn|weren|didn|don|doesn)['’]t\b/g,'not')
    .replace(/\b(vitamin|factor|type|class|group|phase) ([a-z]|[ivx]{1,3}|\d{1,3})\b/g,'$1$2')

    .replace(/\b(?:behaviour|tumour|favour|colour)/g,s=>s.replace('ou','o'))
}
function anchors(s){
  const out=new Set()
  for(let x of s.replace(/'s\b/g,'').match(/[a-z][a-z0-9]*/g)||[]){
    if(x.length<=2||filler.has(x))continue
    if(x.length>4)x=x.replace(/ies$/,'y').replace(/(?<!s)s$/,'')
    if(filler.has(x)||/^(?:above|never|until|after|along|sometimes|further|giving|receiv\w*|always|rapidly|severe\w*|treatment\w*|particular\w*|serious\w*|confirmed|effective\w*|infect\w*|without|prevent\w*|therap\w*|placebo|improv\w*|higher|lower|sever\w*|increasing|decreasing|will|might|highly|can|did|has|this|that|our|may|any|for|their|these|from|significant\w*|does|would|have|are|who|not|the|and|due|use|new|all|been|had|its|was|were|with|should|between|about|among|than|when|but|also|can|doe|via|there|upon|because|will|only|first|most|being|more|less|make|show\w*|without|those|much|completely|that|thus|other|often|against|find|found|such)$/.test(x))continue
    out.add(x)
  }
  return [...out]
}
const strongId=x=>/\d/.test(x)||x.length>=6
const matchAll=(a,b)=>a.length&&a.every(x=>b.includes(x))
const signed=/\b(increase[sd]?|raises?|raised|greater|elevated|elevates?|higher|rises?|rose|rising|worsens?|worsened|enhances?|enhanced|more|positive(?:ly)?|decrease[sd]?|reduction|reduce[sd]?|declined?|lower(?:ed|s)?|decreasing|less|fewer|declining|falls?|fell|improves?|improved|negatively|negative|inversely|inverse)\b/
const positive=s=>/^(?:increas|rais|great|elevat|higher|rise|rose|rising|worsen|enhanc|more|positiv)/.test(s)
const risk=/\b(?:risk|risks|rates?|incidence|occurrence|odds|probability|prevalence|hazard|likelihood)\b/
const fixed=/\b(?:less than|more than|no more|no less|greater than|lower than|more likely|less likely|not associated|in contrast|low[- ]risk|high[- ]risk|tendency|interaction|less frequent|no difference|statistically insignificant)\b/
const opposing=/\b(?:negatively|positively|inversely|positive|negative|inverse) (?:associated|correlated|related|relationship|association|relation|correlation|link|predictor)\b/
const nominal=/\b(?:a |an )?(?:lower|higher|increased|decreased|reduced|elevated|greater) (?:overall |adjusted |age-adjusted |relative )?(?:risk|rate|odds|incidence|prevalence|likelihood) (?:of|for)\b/
const comp=/\b(?:on the other hand|different|separately|different types|or|except|only|whereas|nor|less than|more than|subgroup|unlike|but not|rather than|compared with|unadjusted|non-significant|nonsignificant|not significant)\b/
function directionQuery(s){
  if(no.test(s)||fixed.test(s)||soft.test(s)||comp.test(s)||/\b(?:adjusted|deficien\w*|only|lack\w*|loss|activation|mutant|deletion|elimination|overexpres\w*|inhibit\w*|blocking|silencing|lowering|under|pregnan\w*|controls?|rates? compared)\b/.test(s))return
  const d=signed.exec(s)
  if(!d||d.index<3||signed.test(s.slice(d.index+d[0].length))||/\b(?:more|less|positive|negative|improve\w*|worse\w*)\b/.test(d[0]))return
  const left=s.slice(0,d.index),right=s.slice(d.index+d[0].length)
  if(downExposure(left)||/\b(?:following|with lower|unaffected|compared|within|while|especially|relative to)\b/.test(right))return
  const a=anchors(left),b=anchors(right)
  if(!a.length||!b.length||a.length+b.length>10||!a.some(strongId)||b.every(x=>a.includes(x)))return
  return {a,b,token:d[0],assoc:opposing.test(s),risk:risk.test(right)}
}
const downExposure=s=>/\b(?:lack|without|absence|decline|small|depletion|deletion|inhibition|deficien\w*|defect\w*|deprived|low|lower|reduced|downregulat\w*|non-|discontinu\w*)/.test(s)
const omitted=/\b(?:expression|carrier|exposure|gene|activity|supplementation|pathway|screening|well|long|short|correlated|negatively|positively|inversely)\b/
function subset(xs,ys){
  let k=0
  for(const x of xs)if(ys.includes(x))k++
  return k===xs.length||k>=2&&xs.length-k===1&&xs.filter(x=>!ys.includes(x)).every(x=>omitted.test(x))
}
const sigSplit=/\b(?:and (?:an? |with |is |was |had )?(?:reduced|increased|higher|lower|greater|decreased|elevated)|whereas|but|compared|while|rather than|despite|however)\b|;/
function boundDirection(q,d,e,t){
  if(!d||!signed.test(t)||no.test(t)||fixed.test(t)||soft.test(t)||comp.test(t)||/\b(?:than|conclusion of|in the absence|eliminated|deplet\w*|without|suppression|inhibition|controls? only)\b/.test(t))return
  const n=opposing.exec(t)||nominal.exec(t)||signed.exec(t)
  if(!n||n.index<3)return
  const m=signed.exec(n[0])
  if(!m||positive(m[0])===positive(d.token)||/^(?:more|less|worsen\w*|improve\w*)$/.test(m[0]))return
  if(/^(?:positive|negative|inverse)/.test(m[0])&&!opposing.test(t))return
  const left=t.slice(0,n.index),right=t.slice(n.index+n[0].length).split(sigSplit)[0]
  if(!right||downExposure(left)||signed.test(right)||left.includes(';')||/\b(?:and|or)\b/.test(q)&&!/\b(?:and|or)\b/.test(t))return
  if(d.risk!==risk.test(n[0]+right)&&!d.assoc)return
  const l=anchors(left),r=anchors(right)
  if(!subset(d.a,l)||!subset(d.b,r)||!d.b.some(k=>!l.includes(k))||!d.a.some(k=>!r.includes(k)))return
  if(q.match(/\b\d+(?:\.\d+)?\b/)||/\b(?:and|plus|together with)\b/.test(left)&&!/\band\b/.test(q))return
  if(d.assoc&&/^(?:positive|negative|inverse)/.test(m[0])&&!opposing.test(t))return
  if(!d.risk&&!d.assoc&&(!matchAll(d.a,l)||!matchAll(d.b,r)||d.a.length+d.b.length<3))return
  return {e,kind:'alignedDirection',facet:'主语和结局方向',reason:'相同主题的作用方和结局分别命中，变化方向不同（'+d.token+' 与 '+m[0]+'）',ask:'核实暴露水平、比较基准与人群，关联与因果应分开核对'}
}

// An unqualified claim of effectiveness is different from the quality
// of the supporting evidence. A missing study is not evidence of no effect.
const efficacy=/\b(?:effectiv\w*|efficac\w*|ineffective\w*|protect\w*|prevent\w*|treat\w*|improv\w*|benefi\w*|works?|cur(?:e[sd]?|ing)|helps?|avoid\w*|reduc\w*|lessen\w*|save\w*)\b/
const positiveResult=/\b(?:effective|efficacious|protective|effective(?:ly)? (?:reduc\w*|prevent\w*)|protects?|prevents?|improves?|beneficial|reduces?|improved|prevented|lower risk of|reduced (?:mortality|death|the risk))\b/
const inverseEvidence=/\b(?:ineffective|unhelpful|inefficacious|no effect|does not (?:protect|prevent|improve|help|cure|reduce|work)|did not (?:protect|prevent|improve|help|cure|reduce|work))\b/
const limited=/\b(?:no (?:significant |clear |strong |convincing |definitive |conclusive |reliable |direct |consistent |robust |good |clinical |scientific |firm |published |controlled |current |available ){0,3}evidence|insufficient evidence|not enough evidence|lack of evidence|failed to (?:show|find|confirm)|not (?:statistically )?significant(?:ly)?|no (?:statistically )?significant)\b|\b(?:evidence|data)\b.{0,45}\b(?:lacking|scarce|limited|inconclusive|inadequate|unavailable|insufficient)\b/
const link=/\b(?:associated with|related to|association (?:of|between|with)|unrelated to|correlated with|risk (?:for|of)|associated risk|effect on|correlation (?:of|between|with)|link between)\b/
const eventFound=/\b(?:associated with|correlated with|increased risk|decreased risk|greater risk|positive association|negative association|inverse association|higher risk|lower risk|significant association|significant correlation|strong association|strong correlation|resulted in|related to|predicts?|resulted in|affects?|effect on)\b/
const badContext=/\b(?:compared|neither|not only|either|unlikely|unless|before|without|such as|plus|instead of|alternatively|noninferior|non-inferior|placebo-controlled|fails? to account|uncontrolled)\b/
function alignment(ctx,e,s,t){
  const key=anchors(s)
  if(key.length<2||key.length>7)return
  const other=anchors(t)
  const absent=key.filter(k=>!other.includes(k))
  if(!absent.length)return {direct:true}
  if(absent.length>4||absent.some(k=>/\d/.test(k)))return
  if(!t.includes('(')&&!/[A-Z]{2,}/.test(e.quote))return
  // Only unambiguous definitions in the same passage. A query may leave
  // out the subject in a results sentence, but no extra label is guessed.
  const hay=s.replace(/[^a-z0-9]/g,'')
  for(const [token,def] of definitions(ctx.ix)){
    if(!hasTerm(t,token)||def.id.length<6||!hay.includes(def.id)||!absent.every(k=>def.name.includes(k)))continue
    if(!ctx.around(e).includes(def.row))continue
    return {direct:false,links:[[def.row,'原文的缩写定义']]}
  }
}
function lackOfProof(ctx,s,e,t){
  const qneg=no.test(s),weak=limited.test(t),effect=efficacy.test(s)
  if(!weak||qneg||!effect&&!link.test(s)||soft.test(s)||badContext.test(t)||!boundary.test(t))return
  if(!/\b(?:effective|prevents?|reduces?|improves?|cures?|protects?|associated|lower[sd]?|avoid|benefi\w*|show\w*|established|demonstrate\w*|confirmed|recommended)\b/.test(s)||!/\b(?:evidence|association|associated|effect|benefit|efficacy|relationship|correlation|correlated|reduction)\b/.test(t))return
  const a=alignment(ctx,e,s,t)
  if(!a||!a.direct)return
  if(/\b(?:significant\w*|subgroup|only|all|not enough|more|in addition|whereas)\b/.test(s)||/\b(?:or|but|other|however|after|although|without)\b/.test(t))return
  const scope=anchors(s)
  if(!scope.some(strongId)||!scope.some(v=>!/\d/.test(v)&&v.length>=4))return
  // "No evidence of harm" is not the negation of a benefit.
  if(/\b(?:adverse|safety|side[- ]effects?|toxicity|harms?|damage|complications?)\b/.test(t)!==/\b(?:adverse|safety|side[- ]effects?|toxicity|harms?|damage|complications?)\b/.test(s))return
  return {e,kind:'evidenceStrength',facet:'断言强度',category:'scope',reason:'文稿给出肯定效果或关联，原文对相同主题的证据或显著性有限定',ask:'逐项核实终点和不确定性。未找到证据或未达显著不表示已经证明无效'}
}
function efficacyMatch(ctx,s,e,t){
  const positive=positiveResult.test(t),negative=inverseEvidence.test(t),denied=no.test(s)
  if(!efficacy.test(s)||(!denied&&!negative)||denied&&(!positive||negative||no.test(t))||badContext.test(t)||limited.test(s)||limited.test(t))return
  if(!/\b(?:ineffective|not (?:effective|helpful|useful)|(?:not|cannot|never|unable to) (?:protect|prevent|improve|cure|reduce|treat|save|help|work)|no (?:benefit|effect|impact)|is effective|can (?:protect|prevent|improve|cure|reduce|treat)|helps? (?:treat|prevent))\b/.test(s))return
  if(/\b(?:or|and|other|than|multiple|whereas|neither|alone|despite|only|proposed|theoretical|unrelated|unproven|safety|disproved|failed)\b/.test(t)||/\b(?:or|and|not necessarily|yet|only|unless|than|both|although|ineffective at increasing|not worse)\b/.test(s))return
  const a=alignment(ctx,e,s,t)
  if(!a)return
  if(/\b(?:mortality|survival|death|deaths)\b/.test(s)&&!/\b(?:mortality|survival|death|deaths)\b/.test(t))return
  if(/\b(?:infection|incidence|prevention|infected|prevent\w*|protect\w*)\b/.test(s)&&/\b(?:survival|mortality|severe|shortened|progression|recover\w*)\b/.test(t)&&!/\b(?:survival|mortality|severe|shortened|progression|recover\w*)\b/.test(s))return
  if(/\b(?:effectiveness|prevention|prevent)\b/.test(s)&&/\b(?:negative|adverse|side effects|worse|worsened|serious|contraindication|unintended)\b/.test(t))return
  const benefit=denied?'文稿否定有益作用，候选句带有获益表述':'文稿称有效，候选句报告未见相应效果'
  return {e,kind:'efficacyScope',facet:'作用方向与适用范围',reason:benefit,ask:'核对是否限于某一亚组、特定剂量或替代终点，保留原文的语气',links:a.links}
}
function association(ctx,s,e,t){
  if(!no.test(s)||!link.test(s)||no.test(t)||soft.test(t)||badContext.test(t)||!eventFound.test(t)||separate.test(t))return
  if(!/\b(?:not associated with|unrelated to|no (?:known |direct )?(?:relationship|association|correlation|link) between|no (?:association|relationship) with|not (?:linked|related|correlated) (?:to|with))\b/.test(s))return
  if(/\b(?:significant\w*|causal|effectively|evidence|or|only)\b/.test(s)||/\b(?:or|unknown|except|contribut\w*|untested|disagree\w*)\b/.test(t))return
  const a=alignment(ctx,e,s,t)
  if(!a)return
  const parts=t.split(eventFound)
  if(parts.length!==2)return
  const keys=anchors(s)
  if(!keys.some(k=>hasTerm(parts[0],k))||!keys.some(k=>hasTerm(parts[1],k)&&!hasTerm(parts[0],k)))return
  if(signed.test(s)){
    const dir=signed.exec(s)[0],sd=signed.exec(t)
    if(!sd||positive(dir)!==positive(sd[0]))return
  }
  return {e,kind:'denialScope',facet:'关系否定',reason:'文稿否定两者关联，候选句采用肯定的关联或风险表述',ask:'请核实关联两端和具体分组，不能把相邻的其他结局借给当前观点',links:a.links}
}

// Separate the ability to do something from a primary outcome. A qualified
// positive report can question a universal negative, never prove benefits.
const benefitVerb=/\b(?:protect(?:s|ed|ing|ive|ion)?|prevent(?:ed|ing|ion|s)?|improv(?:ed|es|e|ement)|reduce[sd]?|lower[sd]?|effective(?:ness)?|benefici(?:al|t)|benefits?|help(?:ful|ed)?)\b/
const exposureCue=/\b(?:vaccin(?:e|es|ation|ated)|treatment|medication|drug|therapy|supplementation|supplements?|administration|use)\b/g
function abilityTension(s,e,t){
  if(!no.test(s)||no.test(t)||!benefitVerb.test(t)||/\b(?:except|unless|could not|would|if|but not|in the event|preliminary hypothesis|similar|propose\w*|fear|dangerous|other treatment|rather than|goal|protective equipment|against the use|potentially harmful|due to|should|needed|necessary|future)\b/.test(t))return
  const p=/^(.{3,54}?) (?:can ?not|is unable to|does not|will not|never|has never been shown to) (protect|prevent|reduce|improve|benefit|save|treat) (?:from |against |the |a )?([^;,.?!]{3,64})\.?$/.exec(s)
  if(!p||/\b(?:or|and|either|at|by|only|already|further|significant\w*|major|all|there|avoid|increase\w*|cause[sd]?|side effects?)\b/.test(s))return
  const left=anchors(p[1].replace(exposureCue,' ')),right=anchors(p[3].replace(/\b(?:risk|survival|mortality|death|infection|outbreak|disease|illness)\b/g,' '))
  if(!left.length||!right.length||left.every(x=>x.length<3)||!right.some(strongId))return
  const context=anchors(t.replace(exposureCue,' '))
  if(!matchAll(left,context)||!matchAll(right,context)||!left.some(x=>!right.includes(x)))return
  const actor=t.indexOf(left[0]),pred=benefitVerb.exec(t),object=t.lastIndexOf(right[0])
  if(actor<0||object<0||actor>object||object-actor>255||pred.index>object+42||pred.index<actor-57)return
  if(/\b(?:treatment of|therapy for|effective against|treated with|preventing)\s*$/.test(t.slice(0,actor)))return
  const protective=/\b(?:protect\w*|prevent\w*)\b/.test(t)
  const survival=/\b(?:death|deaths|survival|mortality|fatality)\b/.test(s)
  if(survival&&!/\b(?:(?:lower|reduce\w*|decrease\w*) (?:the )?(?:rate of )?(?:death\w*|mortality|fatality)|(?:higher|improv\w*|increased) survival)\b/.test(t))return
  if(!survival&&(!/^(?:protect|prevent)$/.test(p[2])||!protective))return
  return {e,kind:'capacityScope',facet:'能力否定与条件结果',reason:'文稿排除该作用，原文在相同主题下讨论了可能相反的结果',ask:'请核对是否只是推测、特定亚组或相邻结局。不能从可能性推出已证实的疗效'}
}
function exclusivity(s,e,t){
  if(!/\b(?:only|exclusively|solely|always|first|initial|all|never)\b/.test(s)||no.test(t)||soft.test(t))return
  const single=/^([a-z][a-z0-9 -]{2,42}) (?:affects?|involves?|impacts?|is restricted to|is limited to|occurs? in|is found in|is observed in) (?:only |exclusively |solely )(?:the )?([a-z -]{3,26})\.?$/.exec(s)
  if(single&&hasTerm(t,single[1])&&hasTerm(t,single[2])&&/\b(?:as well as|and also|also affects?|also occurs?|in addition to|besides|other organs?|other systems?|multiple organs?|multiple sites?)\b/.test(t)&&/\b(?:affect\w*|occur\w*|involv\w*|found|observed|damage\w*)\b/.test(t)){
    return {e,kind:'exclusiveList',facet:'排他范围',reason:'文稿用排他性表述，原文还列出其他对象或部位',ask:'核实是否属于同一疾病、阶段和终点。排除例外需要更完整的依据'}
  }
  const ordinal=/^([a-z][a-z -]{2,24}) (?:is|was) the (?:first|initial|earliest) (symptom|event|sign|manifestation|outcome|finding) (?:of|in) ([a-z0-9 -]{3,38})\.?$/.exec(s)
  if(ordinal&&hasTerm(t,ordinal[3])&&!hasTerm(t,ordinal[1])&&hasTerm(t,ordinal[2])&&/\b(?:initial|first|earliest)\b/.test(t)&&/\b(?:case|presented with|presenting with|patient|observed)\b/.test(t))return {e,kind:'sequence',facet:'发生先后',reason:'原文给出另一个首先出现的表现，需核实“首个”的适用范围',ask:'确认是个案、常见顺序还是所有人的固定次序'}
}

const language={no,soft,separate,anchors,matchAll}
export function contrast(ctx){
  const {q,candidates}=ctx
  if(q.length>300||q.length<10||!/[a-z]/.test(q)||unsafe.test(q)||/\b(?:hypothetical|misleading|rumou?r|evidence suggests|might|possibly|maybe|whether|could be|believe|assum\w*|seems?|probably|unclear|not sure|ask\w*)\b/.test(q))return
  const s=norm(q),d=directionQuery(s),dated=event.test(s),negative=no.test(s)
  const more=extraRelations(ctx,language)
  if(more)return more
  if(!d&&!dated&&!negative&&!/\b(?:only|first|initial|all|always)\b/.test(s)&&!efficacy.test(s)&&!link.test(s))return
  let lead
  for(const e of candidates){
    if(!ctx.ok(e)||e.quote.length>1050||!e.shared.length&&e.coverage<.1)continue
    const t=norm(ctx.txt(e))
    if(unsafe.test(t))continue
    const direct=negative&&counted(ctx,s,e,t)
    if(direct?.hard)return direct
    const m=direct||negative&&abilityTension(s,e,t)||exclusivity(s,e,t)||dated&&calendarEvent(s,e,t)||boundDirection(s,d,e,t)||negative&&association(ctx,s,e,t)||efficacyMatch(ctx,s,e,t)||lackOfProof(ctx,s,e,t)
    if(m&&!lead)lead=m
  }
  return lead
}
