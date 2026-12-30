// Precise, local predicates with typed operands. All paths must point to
// actual evidence. A subclaim conflict does not certify the rest of a claim.
import {equivalent,hasTerm,localPartner} from './cite-denotation.js'
import {framed} from './cite-discourse.js'
import {plain,definitions} from './cite-bind.js'
const mod=/\b(?:not|neither|never|none|overexpress\w*|knock\w*|deplet\w*|loss|lack\w*|mutant|knockdown|activated|deficient|inhibition|inhibitors?|altered|inactivat\w*|silenc\w*|nonfunctional|mutations?|deleted|deletion|except|rather than)\b/
const choice=/\b(?:whereas|but|unlike|compared|although|in contrast|however|suggesting|proposed|suspected|reportedly|unlikely|speculate|contrary)\b/
const cancel=/\b(?:failed|not|incorrect|unsupported|withdrawn|uncertain|questioned|purpose|further research|erroneous|mistaken|refut\w*|invalid\w*|misleading|no longer|no evidence|whether|inconsistent|against|inconclusive)\b/
const unsupported=(ctx,row)=>ctx.blocked(row.text,row.after)||cancel.test(plain(row.text))||/\b(?:hypothes\w*|would|predicted|suggest\w*|might|may|disputed|possible|previously|earlier work)\b/i.test(row.text)
const evidence=(ctx,e,fn)=>ctx.around(e).find(r=>r.ordinal!==e.ordinal&&!unsupported(ctx,r)&&fn(plain(r.text),r))
const idOK=s=>/\d/.test(s)||s.length>=4&&/^[a-z]+$/.test(s)
const info=a=>a.label?a.label+'（'+a.source+'）':''
const tumor=/\b(?:tumor[- ](?:suppress\w*|promot\w*|enhanc\w*)|oncogen(?:ic|e))\b/
const asRole=/\b(?:identif(?:y|ies|ied)|establish(?:es|ed)?|defin(?:e|es|ed)|confirm(?:s|ed)?|characteri[zs](?:e|ed|es))\s+([a-z][a-z0-9-]{1,22})\s+as\s+(?:an? |the )?(?:key |critical |potent |metabolic |major |novel |strong |important |direct |functional ){0,3}(tumor[- ](?:suppressor|promoter|enhancer)|oncogene)(?: gene)?(?= in | for | of |[.,;]|$)/
const isRole=/\b([a-z][a-z0-9-]{1,22}) (?:is|acts as|functions as|serves as|has been identified as) (?:an? |the )?(?:key |critical |potent |metabolic |major |novel |strong |important |direct |functional ){0,3}(tumor[- ](?:suppressor|promoter|enhancer)|oncogene)(?: gene)?(?= in | for | of |[.,;]|$)/
function role(ctx){
  const {q,candidates,ix}=ctx
  if(!tumor.test(q)||mod.test(q)||choice.test(q))return
  const normalized=q.replace(/^([a-z0-9-]+) is a ([a-z]{5,}) (tumor[- ](?:suppressor|enhancer))\.?$/,'$1 is a $3 in $2.')
  const p=/^(?:the )?(?:(normal |basal )?expression of )?([a-z][a-z0-9-]{1,22}) (?:causes?|has|is|acts as|functions as|plays) (?:an? |the )?(tumor[- ](?:suppress\w*|promot\w*|enhanc\w*)|oncogen(?:ic|e))(?:(?: effects?| role| gene))?(?: in ([a-z0-9-' ]{3,50})| by (?:affecting|altering|modulating) ([a-z0-9 -]+))?\.?$/.exec(normalized)
  if(!p||!idOK(p[2]))return
  const [,level,id,pred,context,mechanism]=p,down=/suppress/.test(pred)
  let review
  for(const e of candidates){
    if(!ctx.ok(e))continue
    const t=ctx.txt(e)
    if(!tumor.test(t))continue
    if(context&&choice.test(t)&&/tumor[- ]suppress/.test(t)&&/tumor[- ](?:promot|enhanc)/.test(t)){
      const alias=localPartner(ctx,id)
      if(!alias||!hasTerm(plain(alias.row.text),context)||!hasTerm(t,alias.partner))continue
      const clauses=t.split(/\b(?:but|however|whereas|in fact|yet|in contrast|although)\b|[:;,]/).filter(Boolean)
      const scope=clauses.filter(x=>hasTerm(x,alias.partner)&&tumor.test(x)&&/\bin [a-z][a-z0-9-]{3,}/.test(x))
      if(scope.length<2||!scope.some(x=>/suppress/.test(x))||!scope.some(x=>/tumor[- ](?:promot|enhanc)/.test(x))||scope.some(x=>/\b(?:not|never|no evidence)\b/.test(x)))continue
      const last=scope.at(-1),lastDisease=/\b(?:enhancer|promoter|suppressor) in ([a-z][a-z0-9-]{3,})\b/.exec(last)?.[1]
      // A different disease may have the opposite role. Require the local
      // bridge to the relevant tumor type, and never elevate this to hard.
      if(!lastDisease||/suppress/.test(last)===down||!(hasTerm(last,context)||context.slice(0,4)===lastDisease.slice(0,4)&&ctx.around(e).some(r=>plain(r.text).includes(lastDisease)&&hasTerm(plain(r.text),alias.partner)&&r.ordinal!==e.ordinal)))continue
      const caution=evidence(ctx,e,u=>hasTerm(u,alias.partner)&&/\b(?:differ|vary|caution)\b/.test(u))
      review={e,kind:'contextRole',facet:'病型限定',reason:'文内把 '+id.toUpperCase()+' 与 '+alias.partner.toUpperCase()+' 并列标注，促、抑角色分属不同语境',ask:'先看让步分句所指病型，再看后半句。注意可能性语气和病型范围，不能跨病型套用',links:[[alias.row,'别名与病型'],[caution,'适用范围']]}
      continue
    }
    if(mod.test(t)||choice.test(t)||cancel.test(t)||/prediction|predict\w*|may|might|no evidence|\b(?:and|or)\s+(?:an? )?(?:tumor-|oncogene)/.test(t))continue
    const direct=asRole.exec(t)||isRole.exec(t)
    if(!direct||!idOK(direct[1])||/(?:inhibitor|increased|decreased|blocking|phosphorylated|deletion|activity|depletion|low|high|deficiency|loss of|lack of|absence of|overexpression of)\s+$/.test(t.slice(0,direct.index)))continue
    const name=equivalent(ix,id,direct[1])
    if(!name)continue
    if(down===/suppress/.test(direct[2]))return
    const tail=t.slice(direct.index+direct[0].length)
    if(context&&!tail.startsWith(' in '+context+'.')&&tail!==' in '+context)continue
    if(!/^(?:[.]?| in [a-z0-9 \-]{2,56}\.?)$/.test(tail)||/\b(?:only|unless|except|if|when|subset)\b/.test(tail))continue
    const other=evidence(ctx,e,u=>hasTerm(u,direct[1])&&/\b(?:loss of|deficiency|lack of)\b/.test(u)&&/\b(?:enhanc\w*|increas\w*|decreas\w*|suppress\w*) (?:[a-z]+ ){0,2}(?:tumor\w*|cancer)\b/.test(u)&&!/\b(?:not|never)\b/.test(u))
    const earlier=ctx.around(e).find(r=>r.ordinal<e.ordinal&&hasTerm(plain(r.text),direct[1])&&/predict\w*/i.test(r.text)&&plain(r.text).includes(direct[2])&&!ctx.blocked(r.text,r.after))
    if(level&&!earlier&&!other)continue
    if(mechanism&&(!other||!evidence(ctx,e,u=>hasTerm(u,direct[1])&&mechanism.split(' ').some(k=>k.length>5&&k!=='metabolism'&&hasTerm(u,k)))))continue
    const contextHelp=mechanism&&evidence(ctx,e,u=>hasTerm(u,direct[1])&&mechanism.split(' ').some(k=>k.length>5&&k!=='metabolism'&&hasTerm(u,k)))
    // Do not prefer a single opposite role over a competing direct assertion.
    if(ctx.around(e).some(r=>{
      const u=plain(r.text),d=asRole.exec(u)||isRole.exec(u)
      return d&&equivalent(ix,id,d[1])&&down===/suppress/.test(d[2])
    }))return
    const note='仅限原文所述背景的功能角色。'+(level?'结论没有单独量化正常表达量的作用。':mechanism?'缺失后的变化与因子本身需分开理解，完整机制仍待核对。':'不可外推到其他病型。')
    return {e,hard:true,kind:'actorRole',facet:'促抑角色',reason:'局部方向相反。文稿将 '+id.toUpperCase()+' 归为'+(down?'抑制':'促进')+'肿瘤的一方，原文结论明确归为'+(down?'促进':'抑制')+'一方',source:info(name),note,links:[[earlier,'早先预测，另见正式结论'],[other,'缺失条件'],[contextHelp,'代谢背景']],requires:mechanism?2:level?1:0}
  }
  return review
}
function severity(ctx){
  const {q,candidates,ix}=ctx
  const m=/^(?:the )?(minor|major) \(?([acgt])\)? allele (?:of|in|at) ([a-z0-9-]+) (?:is |was )?(?:associated with|related to|linked to) (?:a )?(more severe|milder|less severe|severe|worse|mild) (?:course|symptoms?|forms?|manifestations?) of ([a-z][a-z' -]{3,48})\.?$/.exec(q)
  if(!m||/\b(?:and|or|with|in|among|for|compared)\b/.test(m[5])||!idOK(m[3]))return
  for(const e of candidates){
    if(!ctx.ok(e))continue
    const t=ctx.txt(e)
    const variant=/\b(?:variant|polymorphism|allele|snp) (?:of|in|at) ([a-z0-9-]+)([^.;]{0,76}?)\b(minor|major) \(?([acgt])\)? allele\b/.exec(t)
    if(!variant||variant[3]!==m[1]||variant[4]!==m[2]||/\b(?:and|or|not|neither|instead)\b/.test(variant[2]))continue
    const name=equivalent(ix,m[3],variant[1])
    if(!name)continue
    const local=t.slice(variant.index+variant[0].length)
    const unit=/^(?:,\s*despite not being associated with (?:disease )?susceptibility,)?\s*(?:is |was )?(?:associated with|related to|linked to) (?:a )?(milder|less severe|more severe|worse|severe|mild) (?:course|symptoms?|forms?|manifestations?) of (.+)/.exec(local)
    if(!unit||!unit[2].startsWith(m[5])||!/^(\.|$|, | and |; )/.test(unit[2].slice(m[5].length)))continue
    const remainder=unit[2].slice(m[5].length)
    if(remainder.includes(m[5])||/\b(?:except|only|not|however|but|whereas|corrected|unlikely)\b/.test(remainder))continue
    if(/^(?:less severe|mild)/.test(unit[1])===/^(?:less severe|mild)/.test(m[4]))return
    if(ctx.around(e).some(r=>r.ordinal!==e.ordinal&&plain(r.text).includes(m[5])&&/\b(?:mild\w*|severe\w*|worse)\b/.test(plain(r.text))))return
    const companion=evidence(ctx,e,u=>hasTerm(u,m[3])&&/\b(?:pathway|allele)\b/.test(u))
    return {e,hard:true,kind:'variantSeverity',facet:'同一疾病的轻重方向',reason:'局部方向相反。限定 '+m[1]+' '+m[2].toUpperCase()+' 等位基因及 '+m[5]+'，文稿为 '+m[4]+'，原文为 '+unit[1],source:info(name),note:'比对的是病程轻重，未给出特定症状评分。易感性和并列疾病的风险分别核对。',links:[[companion,'原文的另一种符号写法']]}
  }
}

// A one-step adjacent transposition is tolerated only in a closed
// vocabulary of PROCESS nouns. Never apply this to molecular identifiers.
const processes=[['leukemogenesis','leukemia'],['lymphomagenesis','lymphoma'],['tumorigenesis','tumor'],['carcinogenesis','cancer'],['fibrogenesis','fibrosis'],['thrombogenesis','thrombosis'],['atherogenesis','atherosclerosis']]
function transpose(a,b){
  if(a.length!==b.length||a.length<10)return false
  for(let i=1;i<a.length-1;i++)if(a[i]!==b[i])return a.slice(0,i)+a[i+1]+a[i]+a.slice(i+2)===b
  return false
}
function model(ctx){
  const {q,candidates}=ctx
  const m=/^(?:in (?:mouse|murine) models?,? |in mice,? )(?:the )?(?:loss|deletion|absence) of ([a-z][a-z0-9-]{1,18}) (facilitates|enhances|promotes|inhibits|suppresses|prevents) ([a-z0-9]+-[a-z0-9]+)-induced ([a-z]{8,30})\.?$/.exec(q)
  if(!m||!/\d/.test(m[1])||!/\d/.test(m[3]))return
  const nouns=processes.filter(([k])=>m[4]===k||transpose(m[4],k))
  if(nouns.length!==1)return
  const [[noun,endpoint]]=nouns
  // Definitions must bind BOTH the endpoint and inducing model before
  // using a later passive predicate. Never borrow the other conjunct's verb.
  for(const e of candidates){
    if(!ctx.ok(e))continue
    const t=ctx.txt(e)
    const relation=/^(?:(?:moreover|furthermore|also|indeed|results|notably)[,:]? )?(?:the )?(?:induction|onset|development|initiation) of ([a-z]{2,7}) (?:was |is )(?:significantly |strongly |markedly )?(suppressed|inhibited|reduced|prevented|promoted|facilitated|increased|enhanced) in ([a-z][a-z0-9-]{1,18})-(?:deficient|knockout) mice(?=\.| and |;|$)/.exec(t)
    if(!relation||relation[3]!==m[1]||cancel.test(t)||choice.test(t)||/^(?:facil|enhanc|promot)/.test(m[2])===/^(?:promot|facil|increas|enhanc)/.test(relation[2]))continue
    if(t.slice(relation[0].length).match(/\b(?:in|using|with) (?:a |the )?different model|\b(?:induction|onset|initiation) of\b|in contrast/))continue
    const antecedents=ctx.around(e).filter(r=>{
      const u=plain(r.text)
      return r.ordinal<e.ordinal&&u.includes('('+relation[1]+')')&&/\bmodel (?:of|induced by)\b/.test(u)
    })
    if(antecedents.length!==1)continue
    const a=antecedents[0],name=plain(a.text).replace(/\(([a-z][a-z0-9]+)\)-/g,'$1-')
    if(unsupported(ctx,a)||!name.includes(endpoint+' ('+relation[1]+') model induced by ')||!hasTerm(name.split(' model induced by ')[1].split(/[,.;]/)[0],m[3])||/\b(?:or|another|second|two models|multiple models|separate|different)\b/.test(name))continue
    const intervening=ctx.around(e).some(r=>r.ordinal>a.ordinal&&r.ordinal<e.ordinal&&/\b(?:other|another|new|second|separate|different|independent|additional) (?:\w+ ){0,3}(?:model|experiment|strain|cohort)|\b(?:model|system) induced by\b/i.test(r.text))
    if(intervening)continue
    const detail=noun!==m[4]?'文稿的过程词 '+m[4]+' 按相邻字母倒置理解为 '+noun+'，请核对拼写。':''
    return {e,hard:true,kind:'modelOnset',facet:'缺失条件下的疾病发生',reason:'局部方向相反。同一模型中 '+m[1].toUpperCase()+' 缺失，文稿称 '+m[2]+'，而原文在发生阶段报告 '+relation[2],note:detail+'同一结果句中其他干预及进展阶段的描述未参与判定。',links:[[a,'模型与疾病缩写']],requires:1}
  }
}
function absolute(ctx){
  const {ix,q,candidates}=ctx
  const m=/^([a-z][a-z0-9-]{2,25}) (?:has no (?:effect|impact) on|does not (?:affect|influence)) (?:the )?(fast-twitch|slow-twitch|cardiac|smooth|skeletal) muscles?\.?$/.exec(q)
  if(!m)return
  for(const e of candidates){
    if(!ctx.ok(e))continue
    const t=ctx.txt(e)
    if(mod.test(t)||choice.test(t)||cancel.test(t))continue
    const observed=/^(?:binding selectively to the ([a-z-]+) complex, )?([a-z][a-z0-9-]+) (?:significantly |selectively )?(?:(?:slows|accelerates|alters|changes) [a-z -]{3,80} and )?(sensitizes|increases|reduces|decreases|improves|enhances|impairs|weakens|strengthens) (?:the )?((?:[a-z-]+ ){0,2})muscles?(?: to [a-z ]+| (?:force|strength|contraction|response))?\.?$/.exec(t)
    if(!observed)continue
    const x=equivalent(ix,m[1],observed[2])
    if(!x)continue
    const specific=observed[4].trim()===m[2]
    const fast=m[2]==='fast-twitch'&&observed[1]==='fast-skeletal-troponin'&&!observed[4]
    if(!specific&&!fast)continue
    const confirm=evidence(ctx,e,u=>hasTerm(u,observed[2])&&/\b(?:improves|reduces|increases|enhances|decreases) (?:the production of )?muscle (?:force|strength)\b/.test(u)&&(!fast||u.includes('fast-skeletal-troponin'))&&!mod.test(u))
    if(fast&&!confirm)continue
    if(ctx.around(e).some(r=>/\b(?:no effect|not affect|not effective|without effect|inactive|slow-twitch|cardiac muscle)\b/i.test(r.text)))continue
    return {e,hard:true,kind:'absoluteResponse',facet:'是否存在直接反应',reason:'局部矛盾。文稿无条件否认作用，原文明确报告同一对象的肌肉反应变化（'+observed[3]+'）',source:info(x),note:fast?'另有同一快骨骼肌靶点的肌力结果。这里只核对是否存在反应，不解释为临床疗效。':'只核对是否存在所述反应。',links:[[confirm,'相同对象的功能结果']],requires:fast?1:0}
  }
}
export function specialist(ctx,base){
  const q=ctx.q
  if(base?.kind==='rates'||base?.kind==='significance')return fullArms(ctx,base)
  if(tumor.test(q))return role(ctx)
  if(base?.kind==='quantity'||/\b(?:treatment|administration) (?:increases|raises|promotes|reduces|lowers|decreases)\b/.test(q))return confirmed(ctx,base)
  if(q.includes('allele'))return severity(ctx)
  if(q.includes('-induced')&&/\b(?:loss|deletion|absence)\b/.test(q))return model(ctx)
  if(q.includes('muscle')&&/\b(?:not|no)\b/.test(q))return absolute(ctx)
}

// When an author resolves a naming ambiguity in the supplied glossary,
// rerun the exact endpoint check. This never edits the manuscript.
function confirmed(ctx,base){
  const {q,candidates,ix}=ctx
  const one=/^([a-z][a-z -]+?) (?:treatment|administration) (increases|raises|promotes|reduces|lowers|decreases) ((?:[a-z-]+ ){1,4}(?:concentration|level|activity|density|expenditure|mass|production|pressure|secretion|sensitivity))\.?$/.exec(q)
  if(one){
    for(const e of candidates){
      if(!ctx.ok(e))continue
      const t=ctx.txt(e)
      const ans=/^(.+?) (?:was|is) (?:also )?(?:significantly )?(increased|raised|reduced|decreased|lowered) (?:after|upon|following|with) ([a-z0-9]+) (?:treatment|administration)\.?$/.exec(t)
      if(!ans||ans[1]!==one[3]||/^(increas|rais|promot)/.test(one[2])===/^(increas|rais)/.test(ans[2]))continue
      const def=definitions(ix).get(ans[3])
      if(!def||def.row.ordinal>=e.ordinal||!ctx.around(e).includes(def.row))continue
      const name=equivalent(ix,one[1],def.name)
      if(!name||!hasTerm(plain(def.row.text),def.name)||/neither|instead of|rather than|mistaken/.test(plain(def.row.text)))continue
      const applied=evidence(ctx,e,u=>hasTerm(u,ans[3])&&/\b(?:treatment|administered|received|administration)\b/.test(u))
      if(ctx.around(e).some(r=>r.ordinal!==e.ordinal&&plain(r.text).includes(one[3])&&hasTerm(plain(r.text),ans[3])&&/\b(?:increased|decreased|reduced|lowered|raised)\b/.test(plain(r.text))))continue
      return {e,kind:'definedMeasure',hard:true,facet:'已对齐名称的指标方向',reason:'同一指标 '+one[3]+' 的变化方向相反。文稿 '+one[2]+'，原文 '+ans[2],source:info(name),note:'按文内 '+def.raw+' 的定义核对，仅适用于原文的处理条件。',links:[[def.row,'缩写全称'],[applied,'处理条件']],requires:1}
    }
  }
  if(base?.kind==='quantity'){
    const e=ctx.candidates[base.cue.index],t=ctx.txt(e)
    const from=/\bfrom (?:dietary )?([a-z][a-z0-9-]+) than ([a-z]+)\.?$/.exec(q)
    const via=/\bthan (?:did )?([a-z]+)(?: or ([a-z]+))? (?:following|after) (?:ingestion of |intake of )?([a-z][a-z0-9-]+)(?: through [a-z -]+)?\.?$/.exec(t)
    if(!from||!via||!via.slice(1,3).includes(from[2])||mod.test(t)||cancel.test(t)||choice.test(t)||/\b(?:might|also|varied|differentially|only|unlike|if|instead)\b/.test(q+' '+t))return
    const name=equivalent(ix,from[1],via[3])
    const def=bindDef(ctx,e)
    if(name&&def)return {e,hard:true,kind:'confirmedGroup',reason:base.reason,facet:'同一来源和比较组的产量',source:info(name),note:'已核对分组顺序、原文产物缩写与来源名称，仅比较所述产物的量。',links:[[def,'产物的全称与缩写']],requires:1}
  }
}
function bindDef(ctx,e){
  const t=ctx.txt(e),q=ctx.q.replace(/[^a-z0-9]/g,'')
  for(const [k,def] of definitions(ctx.ix)){
    if(hasTerm(t,k)&&q.includes(def.id)&&def.id.length>6&&ctx.around(e).includes(def.row))return def.row
  }
}

// A coarse pair of polarity words must yield to an explicitly different
// actor, allele, model, or to the sign of the correctly bound conjunct.
export function inconsistent(ctx,base){
  const p=base?.kind,e=ctx.candidates[base?.cue?.index]
  if(!e||!['roleName','severity','loss','quantity','measure'].includes(p))return ''
  const {q,ix}=ctx,t=ctx.txt(e)
  if(p==='severity'&&/\ballele\b/.test(q)){
    const a=/\b(minor|major) \(?([acgt])\)? allele (?:of|in|at) ([a-z0-9-]+)/.exec(q)
    const b=/\b(?:variant|polymorphism|allele|snp) (?:of|in|at) ([a-z0-9-]+)[^.;]{0,80}\b(minor|major) \(?([acgt])\)? allele\b/.exec(t)
    if(a&&b&&(a[1]!==b[2]||a[2]!==b[3]||!equivalent(ix,a[3],b[1])))return '两处明确写出的变异标识或等位基因不同，不能比较轻重'
  }
  if(p==='roleName'){
    if(mod.test(q))return '先确认干预条件与对象本身的区别'
    const marker=/\b([a-z][a-z\d-]*\d[a-z\d-]*)\b/.exec(q)?.[1]
    if(marker&&ctx.around(e).some(r=>{
      const u=plain(r.text)
      return hasTerm(u,marker)&&/\b(?:do(?:es)? not identify|cannot identify|not an?|not act as)\b.{0,70}\btumor[- ](?:suppress|enhanc|promot)/.test(u)
    }))return '作者对该角色作了明确限定，不能根据预测句比较方向'
  }
  if(p==='loss'&&/\b(?:induction|onset|initiation|development) of\b/.test(t)){
    const who=/\b(?:loss|absence|deletion) of ([a-z0-9-]+)\b/.exec(q)?.[1]
    const primary=t.split(/\band\b/)[0],mechanism=/\b([a-z0-9]+-[a-z0-9]+)-induced ([a-z]{8,30})\b/.exec(q)
    if(who&&!primary.includes(who+'-deficient')&&!primary.includes(who+' knockout'))return '直接给出缺失条件的分句未对上相同标识'
    if(/\b(?:promoted|enhanced|stimulated|facilitated|increased)\b/.test(primary)&&/\b(?:promote\w*|facilitate\w*|enhance\w*|increase\w*)\b/.test(q))return '后半句的抑制作用不能移给前半句的缺失条件'
    if(who&&mechanism&&processes.some(([k])=>mechanism[2]===k||transpose(mechanism[2],k))&&/\b(?:was|is) (?:significantly |strongly )?(?:suppressed|inhibited|impaired|reduced|prevented) in\b/.test(t))return '处理条件与模型的对应还未得到直接原句验证'
  }
  if((p==='quantity'||p==='measure')&&[...definitions(ix)].some(([k,d])=>hasTerm(t,k)&&framed(d.row.text,d.row.before,d.row.after)))return '来源中的名称定义带有撤回或更正，不能自动确认'
  return ''
}
// The original timeline check has already bound the same clock,
// ordered percentages and outcome. Only a unique, verbatim arm definition
// can discharge its remaining combination/monotherapy ambiguity.
function fullArms(ctx,base){
  const e=ctx.candidates[base.cue.index],t=ctx.txt(e)
  const {q}=ctx
  if(/\b(?:or|instead|either|respectively|except|among|versus|both|additional|as needed|in combination with|combined with|subgroup|all|every|overall|only|after adjustment|while|although|prevalence|duration|odds|effectiv\w*)\b/.test(q)||!/\brates at \d+ (?:weeks|days|months|years) than /.test(q))return
  const clock=/\bat (\d+ (?:weeks|days|months|years))\b/.exec(q)?.[1]
  if(!clock||!t.includes('at '+clock)||!t.includes('monotherapy')||!t.includes('combination'))return
  const claim=q.match(/^(.*) (?:led to|produced|showed|had) (significantly )?(?:higher|lower) ([a-z]+) rates at \d+ (?:days|weeks|months|years) than ([a-z0-9 -]+)\.?$/)
  if(!claim||!hasTerm(t,claim[3])||!!claim[2]!== (base.kind==='significance'))return
  const a=[claim[1],claim[4]].find(x=>x.startsWith('combination therapy with '))
  const b=[claim[1],claim[4]].find(x=>x.endsWith(' monotherapy'))
  if(!a||!b)return
  const arms=a.slice('combination therapy with '.length).split(' and '),mono=b.slice(0,-' monotherapy'.length).trim()
  if(arms.length!==2||arms[0]!==mono||mono===arms[1]||!arms.every(x=>/^[a-z][a-z0-9-]{3,24}(?: [a-z]{1,4})?$/.test(x))||!t.includes(b))return
  const definitions=ctx.around(e).filter(r=>r.ordinal<e.ordinal&&/^(?:interventions?|study arms?)\b/i.test(r.text))
  if(definitions.length!==1)return
  const row=definitions[0],regimen=plain(row.text)
  if(ctx.blocked(row.text,row.after))return
  const actual=regimen.replace(/^(?:interventions?|study arms?)[: ]+(?:[a-z0-9-]+ (?:days|months|weeks|years) of )?/,'').replace(/[.]$/,'')
  if(actual!==arms.join(' and ')+' or '+mono+' and placebo')return
  const links=[[row,'方案的实际成分']]
  if(base.kind==='significance'){
    const second=ctx.candidates[base.related]
    if(!second||!ctx.ok(second)||!new RegExp('^neither (?:outcome|endpoint) (?:was|is) (?:statistically )?significantly different at '+clock+'[.]?$').test(ctx.txt(second)))return
    if(ctx.around(e).some(r=>r.ordinal>e.ordinal&&r.ordinal<second.ordinal&&plain(r.text).includes(clock)&&!plain(r.text).includes(claim[3])))return
    // Conflicting statistics require a review even when the text looks explicit.
    const ps=[...t.matchAll(/\bp\s*=\s*(0?\.\d+)/g)].map(x=>+x[1])
    if(ps.length!==2||ps.some(x=>x<=.05))return
    links.unshift([second,'同一时点的显著性结论'])
  }
  return {e,kind:'definedArms',hard:true,reason:base.reason,verifiedTime:true,facet:'明确组分及同一随访时点',note:'方案句已逐项对齐。比例方向和显著性分别核对，不能据此推断等效或整体疗效。',links,requires:links.length}
}
