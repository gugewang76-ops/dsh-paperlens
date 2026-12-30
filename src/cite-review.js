import {activeId,key,sourceMatches,idConflict,sameId,parseEntry,tidy,metadataDeltas,titleScore} from './cite-core.js'
import {parseManuscript,textBlocks} from './cite-parse.js'
import {resolveRule,formatReview} from './cite-rules.js'
import {makeSource,createIndex,evaluate,emptyEvidence,located} from './cite-search.js'
import {VERSION,sane} from './model.js'
export const reviewStates=['待复核','已核实','建议改写','需要补证','已处理']
export function sourceFor(ref,lookup,sources,selected){
  const meta=lookup?.usable?lookup.meta:null
  const candidates=sources.map(s=>({source:s,...sourceMatches(ref,s,meta)}))
  const options=candidates.filter(x=>x.linked||x.source.id===selected)
  const chosen=selected?options.find(s=>s.source.id===selected):null
  // Prefer full text to an abstract of the same work. Two complete versions
  // require a choice rather than a filename-based tie break.
  const match=options.filter(s=>s.automatic)
  const full=match.filter(s=>s.source.scope==='full')
  const best=full.length?full:match
  const choice=selected?chosen:best.length===1?best[0]:null
  const source=choice?.source
  let blocked=''
  if(source){
    if(ref.oldRaw&&!selected&&key(ref.oldRaw)!==key(ref.raw)&&source.origin==='Europe PMC')blocked='条目已调整，请重新确认数据库记录。'
    if(choice.conflict||idConflict(ref,source)||source.ambiguous)blocked='原文标识与条目不一致或首页有多个编号，需确认正确版本。'
    else if(choice.suspect)blocked='原文题名与书目存在明显差异。'
    else if(lookup?.state==='信息冲突'||lookup?.manual&&lookup.alerts?.some(x=>/标识或题名/.test(x)))blocked='书目身份存在冲突，请核实所引论文。'
    else if(meta?.notice==='retracted'||source.notice==='retracted')blocked='有撤稿标记。请查阅撤稿通知，不能据此确认观点。'
    else if(meta?.alarms?.some(a=>/关注声明|撤稿通知|更正或勘误/.test(a)))blocked='该记录存在更正、关注声明或撤稿通知，请先核实最新版本。'
  }
  const reason=!choice?selected?'未指定原文':best.length>1?'有多个原文版本，需选择':options.length?'有候选原文，需确认身份':'尚未取得或匹配原文':selected?(choice.exact||choice.heading?'手动绑定 · '+choice.reason:'手动绑定 · 未验证身份'):choice.reason
  return {sourceId:source?.id||'',reason,blocked,candidates:options.map(o=>o.source.id),manual:!!selected}
}
const own=(obj,k)=>Object.hasOwn(obj||{},k)?obj[k]:undefined
export function analyzeCitations(input,notify=()=>{}){
  const {manuscript,bibliography=[],sources=[],edits={},lookups={},journal='common',stage='review',custom={},lexicon='',authors=''}=input
  sane(Array.isArray(manuscript)&&manuscript.length+bibliography.length>0,'请选择主稿或粘贴文字。')
  sane(sources.length<=720&&sources.filter(x=>x.scope!=='abstract'||x.origin!=='Europe PMC').length<=120,'一次最多 120 份原文资料，在线摘要另计。请分批核查。')
  const rule=resolveRule(journal,custom)
  const parsed=parseManuscript(manuscript,bibliography,{style:rule.style,entries:edits.entries})
  const {refs,links}=parsed
  const refMap=new Map(refs.map(r=>[r.id,r]))
  const sourcesById=new Map(sources.map(s=>[s.id,s]))
  const resolved={},bound=new Map(),groups=new Map()
  const warnings=[],seen=new Set()
  for(const r of refs){
    const lookup=own(lookups,r.id)
    const binding=sourceFor(r,lookup,sources,own(edits.bindings,r.id))
    resolved[r.id]=binding
    if(binding.sourceId){
      if(!bound.has(binding.sourceId))bound.set(binding.sourceId,[])
      bound.get(binding.sourceId).push(r)
    }
  }
  for(const [sourceId,rows] of bound)if(rows.length>1){
    const ids=new Set(rows.map(r=>activeId(r)||key(r.title)||r.id))
    if(ids.size>1)for(const r of rows)resolved[r.id].blocked='同一份原文被绑定到不同书目，请核对版本和编号。'
  }
  for(const c of links){
    const a=own(edits.links,c.id)
    if(a!==undefined){
      c.refId=refMap.has(a)?a:''
      c.manual=true
    }
    if(own(edits.claims,c.id)){
      c.original=c.claim
      c.claim=tidy(edits.claims[c.id]).slice(0,1250)
      c.uncertain=false;c.manual=true
    }
    const ref=refMap.get(c.refId)
    if(ref)seen.add(ref.id)
    const binding=resolved[c.refId]
    if(!binding?.sourceId){
      c.result=emptyEvidence(ref?binding.reason:'未确定文后条目，请手动指定。')
      continue
    }
    if(!groups.has(binding.sourceId))groups.set(binding.sourceId,[])
    groups.get(binding.sourceId).push(c)
  }
  let checked=0
  for(const [sourceId,items] of groups){
    const source=sourcesById.get(sourceId)
    notify('逐句回查原文',checked,links.length)
    const ix=createIndex(source,lexicon)
    if(ix.truncated)warnings.push(source.name+' 局部超出检索限额。')
    for(const c of items){
      const binding=resolved[c.refId],lookup=own(lookups,c.refId)
      const view={...ix,review:ix.review||!!lookup?.meta?.review}
      c.result=evaluate(c,view,{blocked:binding.blocked})
      if(/预印本/.test(lookup?.meta?.stage||'')&&c.result.code==='support')c.result={...c.result,code:'partial',reasons:['来源为预印本或预发布版本，需核对当前版本和正式出版状态。',...c.result.reasons]}
      if(binding.blocked&&c.result.code!=='unknown')c.result={...c.result,code:'unknown',reasons:[binding.blocked,...c.result.reasons]}
      if(c.result.evidence.some(e=>!located(source,e)))throw Error('证据定位异常，请重试。')
      checked++
      if(checked%40===0)notify('逐句回查原文',checked,links.length)
    }
  }
  const formatting=formatReview(parsed,rule,lookups,stage)
  const issues=parsed.issues.filter(x=>x.type!=='未引用'&&!(x.type==='首引'&&rule.style==='author')&&(!x.marker||links.some(l=>!l.refId&&l.label===x.marker&&l.offset===x.offset&&l.where===x.where)))
  if(links.length)for(const r of refs)if(!seen.has(r.id))issues.push({type:'未引用',refId:r.id,message:'正文未定位到第 '+r.number+' 条。请检查图注、补充材料或作者年份歧义。'})
  for(const r of refs){
    const info=own(lookups,r.id)
    if(info){
      for(const alert of info.alerts)issues.push({refId:r.id,type:'出版状态',message:alert})
      for(const delta of info.deltas)issues.push({refId:r.id,type:'信息差异',message:delta.field+' · '+delta.kind+'。文稿“'+delta.entered+'”，数据库“'+delta.recorded+'”。'})
      for(const msg of info.errors)issues.push({refId:r.id,type:'查询',message:msg})
    }
    if(resolved[r.id].blocked)issues.push({refId:r.id,type:'原文身份',message:resolved[r.id].blocked})
  }
  issues.push(...formatting.issues)
  for(const s of sources)if(!bound.has(s.id)&&s.origin==='user')warnings.push('未使用的原文 · '+s.name+'。可在书目详情中手动绑定。')
  const named=String(authors).split(/[,，;；、\n]/).map(key).filter(x=>x.length>1)
  const now=new Date().getFullYear()
  const stats={unique:seen.size,entries:refs.length,claims:links.length,checked,years:refs.filter(r=>r.year&&+r.year>=now-4&&+r.year<=now).length,
    self:named.length?refs.filter(r=>named.some(a=>key(r.authorLine).includes(a))).length:null,
    looked:refs.filter(r=>own(lookups,r.id)?.usable).length,
    full:refs.filter(r=>sourcesById.get(resolved[r.id].sourceId)?.scope==='full'&&!resolved[r.id].blocked).length}
  for(const code of ['support','conflict','partial','unknown','none'])stats[code]=links.filter(x=>x.result.code===code).length
  return {version:VERSION,createdAt:new Date().toISOString(),rule,parsed:{...parsed,issues:undefined},stats,issues,warnings,entries:formatting.entries,resolved,stage}
}
