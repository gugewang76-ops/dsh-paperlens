import {esc} from './evidence.js'
import {recordLink} from './cite-core.js'
import {labels,scopes} from './cite-compare.js'
import {reviewStates} from './cite-review.js'
const cell=v=>{
  let s=String(v??'').replace(/\0/g,'').replace(/\r?\n/g,' ')
  if(/^[\s\u200B-\u200F\uFEFF]*[=+\-@＝＋－＠]/u.test(s)||/^[\t\r\n]/.test(s))s="'"+s
  return '"'+s.replace(/"/g,'""')+'"'
}
const compactRecord=m=>m?{doi:m.doi,pmid:m.pmid,pmcid:m.pmcid,title:m.title,authors:m.authors,journal:m.journal,year:m.year,volume:m.volume,issue:m.issue,pages:m.pages,stage:m.stage,alarms:m.alarms,sources:m.sources}:undefined
export function snapshot(s){
  const {report:r,notes={},suggestions={},input}=s
  if(!r)throw Error('请先完成核查。')
  const refs=r.parsed.refs.map((ref,i)=>{
    const v=input.lookups?.[ref.id],b=r.resolved[ref.id]
    const doc=input.sources.find(d=>d.id===b.sourceId)
    return {id:ref.id,number:ref.number,where:ref.where,raw:ref.oldRaw||ref.raw,reviewedEntry:ref.raw,doi:ref.doi,pmid:ref.pmid,pmcid:ref.pmcid,link:recordLink(v?.usable?v.meta:ref),state:v?.state||'未联网核实',meta:compactRecord(v?.meta),checkedAt:v?.checkedAt,alerts:v?.alerts,differences:v?.deltas,recordSources:v?.sources,
      binding:b,document:doc?{id:doc.id,name:doc.name,doi:doc.doi,pmid:doc.pmid,pmcid:doc.pmcid,scope:doc.scope,origin:doc.origin,retried:!!doc.retried,retrievedAt:doc.retrievedAt,license:doc.license}:null,suggested:r.entries[i].text,changed:r.entries[i].changed}
  })
  const claims=r.parsed.links.map(l=>{
    const note=notes[l.id]||{}
    const result=l.result
    return {id:l.id,refId:l.refId,marker:l.marker,label:l.label,where:l.where,sentence:l.sentence,claim:l.claim,original:l.original,manual:l.manual||false,sourceId:result.sourceId,code:result.code,labelText:labels[result.code],scope:scopes[result.scope],cue:result.cue||null,relatedIndex:result.semantic?.related??null,reasons:result.reasons,searched:result.searched,
      facet:result.semantic?.facet||'',termSource:result.semantic?.source||'',scopeNote:result.semantic?.note||'',
      premises:(result.semantic?.chain||[]).map(({sourceId,where,from,quote,ordinal,block,role})=>{
        const text=quote.slice(0,480)
        return {role,sourceId,where,ordinal,block,from,to:from+text.length,quote:text,truncated:quote.length>text.length}
      }),
      evidence:result.evidence.map(e=>{
        // Keep character positions consistent even when a very long sentence
        // is shortened. Prefer the matching clause and leave ellipses outside.
        const start=Math.max(0,Math.min(e.quote.length-480,e.quote.indexOf(e.focus)-45))
        const excerpt=e.quote.slice(start,start+480)
        const blocked=r.resolved[l.refId]?.blocked
        return {sourceId:e.sourceId,where:e.where,page:e.page,section:e.section,block:e.block,from:e.from+start,to:e.from+start+excerpt.length,quote:excerpt,truncated:e.quote.length>480,checks:e.checks,assessment:labels[blocked?'unknown':e.code]}
      }),
      model:suggestions[l.id],review:note.status||reviewStates[0],note:note.text||'',pinned:note.pinned}
  })
  return {title:'论文核查助手 · 参考文献复核记录',version:r.version,createdAt:r.createdAt,exportedAt:new Date().toISOString(),example:!!(input.demo||input.example),journal:r.rule.name,ruleURL:r.rule.url,ruleDate:r.rule.checked,rule:{...r.rule,guide:undefined},stage:r.stage,stats:r.stats,warnings:[...r.warnings,...(s.warnings||[])],claims,refs,issues:r.issues,notice:'用于作者逐项复核。结果以本次可读文字为限。未检索到不等于文献不存在，摘要不代表全文。候选句按来源定位，导出长句最多显示 480 字。'}
}
export function citeCSV(s){
  const r=snapshot(s),rows=[['编号','位置','条目','引用标记','核查观点','原句','核查提示','依据范围','原因','首条证据','原文位置','来源链接','数据库核对','模型建议（仅供复核）','复核状态','备注','人工定位','人工摘录','优先复核线索','线索候选编号','线索原句','线索位置','关联候选编号','关联原句','关联位置','局部核对项','术语依据','适用条件','跨句依据与位置']]
  for(const a of r.claims){
    const ref=r.refs.find(x=>x.id===a.refId),e=a.evidence[0]
    const clue=a.evidence[a.cue?.index],paired=a.evidence[a.relatedIndex]
    rows.push([a.id,a.where,a.refId,a.label,a.claim,a.sentence,a.labelText,a.scope,a.reasons.join(' / '),e?.quote,e?.where,ref?.link,ref?.state,a.model?.reason,a.review,a.note,a.pinned?.where,a.pinned?.quote,a.cue?.hint,clue?a.cue.index+1:'',clue?.quote,clue?.where,paired?a.relatedIndex+1:'',paired?.quote,paired?.where,a.facet,a.termSource,a.scopeNote,a.premises.map(p=>p.role+' · '+p.where+' · 第 '+p.ordinal+' 句　'+p.quote+(p.truncated?'…':'')).join(' / ')])
  }
  for(const x of r.issues)rows.push(['问题',x.where,x.refId,'','','',x.type,'',x.message])
  return '\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n')
}
const item=s=>'<li>'+esc(s)+'</li>'
export function citeHTML(s){
  const r=snapshot(s)
  return '<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';base-uri \'none\';form-action \'none\'"><title>'+esc(r.title)+'</title><style>body{color:#1b3657;background:#f3f8ff;font:15px/1.7 system-ui,sans-serif;max-width:950px;margin:30px auto;padding:0 18px;overflow-wrap:anywhere}article{border:1px solid #d5e3f5;border-radius:14px;padding:15px 20px;margin:13px 0;background:#fff}h1,h2,h3,p{margin:6px 0}a{color:#175ab3}blockquote{border-left:3px solid #5292e6;padding:8px 15px;background:#f3f8ff;margin:8px 0}.conflict{color:#ad3228}.support{color:#00685a}small{color:#526c8a}@media print{body{background:white}article{break-inside:avoid}}</style></head><body>'+
    '<h1>'+esc(r.title)+'</h1><p>'+esc(r.example?'演示样例 · ':'')+esc(r.journal)+' · v'+esc(r.version)+' · '+esc(r.exportedAt)+'</p><p>'+esc(r.notice)+'</p><p>'+r.stats.entries+' 条书目 · '+r.stats.claims+' 条观点与引文组合 · '+r.stats.conflict+' 条矛盾提示</p>'+
    '<ul>'+r.warnings.map(item).join('')+'</ul><h2>观点与原文</h2>'+r.claims.map(x=>'<article><h3 class="'+x.code+'">'+x.id+' · '+esc(x.labelText)+' · '+esc(x.scope)+' <a href="#'+esc(x.refId)+'">'+esc(x.label)+'</a></h3><small>'+esc(x.where)+'</small><p>'+esc(x.sentence)+'</p><p>核查观点　'+esc(x.claim)+'</p><ul>'+x.reasons.map(item).join('')+'</ul>'+
      (x.cue?'<p>优先复核线索　'+esc(x.cue.hint)+'。候选 '+(x.cue.index+1)+'</p>':'')+
      (x.facet?'<h3>局部核对 · '+esc(x.facet)+'</h3>':'')+
      (x.termSource?'<p>术语依据　'+esc(x.termSource)+'</p>':'')+
      (x.scopeNote&&!x.reasons.includes(x.scopeNote)?'<p>'+esc(x.scopeNote)+'</p>':'')+
      x.premises.map(p=>'<blockquote><b>'+esc(p.role)+'</b><br>'+esc(p.quote)+'<br><small>'+esc(p.where)+' · 第 '+p.ordinal+' 句'+(p.truncated?' · 长句节选':'')+'</small></blockquote>').join('')+
      x.evidence.map((e,i)=>'<blockquote><b>候选 '+(i+1)+(i===x.relatedIndex?' · 关联原句':x.cue?.index===i?' · 复核线索':'')+'</b><br>'+esc(e.quote)+'<br><small>'+esc(e.where)+(e.truncated?' · 长句节选':'')+' · '+esc(e.assessment)+'</small></blockquote>').join('')+
      (x.model?'<p>模型建议（仅供参考）　'+esc(x.model.reason)+' '+esc(x.model.suggestion)+'</p>':'')+
      (x.pinned?'<p>手动定位　'+esc(x.pinned.where)+' · '+esc(x.pinned.quote)+'</p>':'')+'<p>作者复核　'+esc(x.review)+'　'+esc(x.note)+'</p></article>').join('')+
    '<h2>书目和核对来源</h2>'+r.refs.map(x=>'<article id="'+x.id+'"><strong>'+esc(x.id)+' · '+esc(x.state)+'</strong> '+(x.link?'<a target="_blank" rel="noopener noreferrer" href="'+esc(x.link)+'">出版记录</a>':'')+'<p>'+esc(x.raw)+'</p><small>'+esc([...(x.meta?.sources||[]),x.meta?.stage,x.document?.name,x.binding.reason,x.checkedAt].filter(Boolean).join(' · '))+'</small>'+(x.changed?'<p>建议格式　'+esc(x.suggested)+'</p>':'')+'</article>').join('')+
    '<h2>格式和其他问题</h2><ul>'+r.issues.map(i=>item([i.refId,i.where,i.type,i.message].filter(Boolean).join(' · '))).join('')+'</ul></body></html>'
}
export function bibliographyText(s){
  return s.report.entries.map(r=>r.text).join('\n')
}
