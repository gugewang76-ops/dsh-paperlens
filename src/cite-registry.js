// Normalize only bibliographic fields. Provider-specific private or unrelated
// metadata (emails, affiliations, addresses) never enters a user report.
import {identifiers,key,fold,tidy,matchRecord,metadataDeltas,idConflict,sameId,cap,activeId,titleScore,doiList} from './cite-core.js'
const clean=(s,max=500)=>cap(tidy(String(s??'').replace(/<[^>]{1,120}>/g,' ').replace(/&(?:amp|lt|gt|nbsp|quot|apos);/g,t=>({'&amp;':'&','&lt;':'<','&gt;':'>','&nbsp;':' ','&quot;':'"','&apos;':"'"})[t])),max)
const str=(v,n=200)=>clean(Array.isArray(v)?v[0]:v,n)
const list=x=>Array.isArray(x)?x:[]
const yr=s=>String(s||'').match(/\b((?:18|19|20)\d\d)\b/)?.[1]||''
const fromDate=d=>yr(d?.['date-parts']?.[0]?.[0])
const digits=s=>/^[1-9]\d{0,8}$/.test(s)?String(s):''
const unique=l=>[...new Set(l.filter(Boolean))]
const author=(f,g,i)=>({family:str(f,120),given:str(g,120),initials:str(i||str(g).match(/(?:^|[\s-])\p{L}/gu)?.join('').replace(/[-\s]/g,''),12)})
function status(title,types,updates){
  let s=fold(types.join(' ')),t=fold(title),u=fold(updates.join(' '))
  const alarms=[]
  if(/retracted publication|^retracted$|article retracted|withdrawn publication/.test(s)||/^\[?retracted\b|\bretracted\]$/.test(t)||/retraction in|retracted by|is-retracted-by|^retraction$/.test(u))alarms.push('已撤稿')
  if(/expression of concern/.test(s+' '+t+' '+u))alarms.push('关注声明')
  if(/retraction of publication|retraction notice/.test(s)||/^(?:retraction|withdrawal|retraction note)\s*[:\-]/.test(t)||/retraction of/.test(u))alarms.push('撤稿通知')
  if(/corrigend|erratum|correction|corrected and republished/.test(s+' '+u)||/^(?:correction|erratum|corrigendum)\s*:/.test(t))alarms.push('更正或勘误')
  let stage=/\bpreprint\b|posted-content|pre-print/.test(s)?'预印本或预发布记录':
    /ahead of print|epub ahead|in press|accepted manuscript/.test(s)?'在线优先或待刊':
    /journal.article|research.article|journal article|review/.test(s)?'期刊文献记录':'其他收录记录'
  if(alarms.includes('已撤稿'))stage='已撤稿的记录'
  if(alarms.includes('撤稿通知'))stage='撤稿通知本身'
  return {stage,alarms,review:/review|meta.analysis/.test(s),notice:alarms.includes('已撤稿')?'retracted':''}
}
function common(r){
  r.authors=r.authors.filter(a=>a.family)
  r.first=r.authors[0]?.family||''
  r.years=unique([r.year,...r.years]);r.year=r.years[0]||''
  r.title=r.title.replace(/\.$/,'')
  return {...r,...status(r.title,r.types,r.updates)}
}
export function crossref(raw){
  const parse=r=>{
    const updates=list(r['updated-by']).map(v=>str(v.type).replace(/-/g,' '))
    const ownUpdates=list(r['update-to']).map(v=>str(v.type)).filter(Boolean)
    if(ownUpdates.some(k=>/retraction/.test(k)))updates.push('retraction of')
    if(ownUpdates.some(k=>/correction|erratum/.test(k)))updates.push('correction')
    const relates=r.relation&&Object.keys(r.relation)||[]
    updates.push(...relates.filter(k=>/is-retracted|correction|expression.of.concern/.test(k)))
    const preprint=relates.includes('is-preprint-of')
    return common({database:'Crossref',title:str(r.title,900),doi:doiList(str(r.DOI,260))[0]||'',pmid:'',pmcid:'',
      authors:list(r.author).slice(0,400).map(a=>author(a.family||a.name,a.given)),
      year:fromDate(r['published-print'])||fromDate(r.published)||fromDate(r.issued),years:[fromDate(r['published-online']),fromDate(r.issued),fromDate(r.published)],
      journal:str(r['container-title']),abbr:str(r['short-container-title']),issn:str(r.ISSN,25),volume:str(r.volume,25),issue:str(r.issue,25),pages:str(r.page||r['article-number'],75),
      types:[str(r.type),...(preprint?['preprint']:[])],updates,abstract:'',open:false})
  }
  const data=raw?.message
  return (data?.items?list(data.items):data?.title?[data]:[]).slice(0,5).map(parse).filter(r=>r.doi&&r.title)
}
export function europe(raw){
  return list(raw?.resultList?.result).slice(0,5).map(r=>{
    const j=r.journalInfo||{},n=j.journal||{}
    const updates=list(r.commentCorrectionList?.commentCorrection).map(x=>str(x.type||x.refType,80))
    const types=list(r.pubTypeList?.pubType).map(s=>str(s,100))
    if(r.source==='PPR')types.push('preprint')
    if(r.isRetracted==='Y'||r.isRetracted===true)types.push('retracted publication')
    return common({database:'Europe PMC',doi:doiList(str(r.doi,260))[0]||'',pmid:digits(r.pmid||r.source==='MED'&&r.id),pmcid:identifiers(str(r.pmcid)).pmcid,
      title:str(r.title,900),authors:list(r.authorList?.author).slice(0,400).map(a=>author(a.lastName||a.collectiveName||a.fullName,a.firstName,a.initials)),
      journal:str(n.title||r.journalTitle),abbr:str(n.medlineAbbreviation||n.isoabbreviation),issn:str(n.issn),year:yr(r.pubYear),years:[yr(r.firstPublicationDate),yr(j.printPublicationDate),yr(r.electronicPublicationDate)],
      volume:str(j.volume,25),issue:str(j.issue,25),pages:str(r.pageInfo,75),types:[...types,str(r.publicationStatus)],updates,
      abstract:clean(r.abstractText,24000),open:r.isOpenAccess==='Y'&&!!r.pmcid,license:str(r.license,80)})
  }).filter(r=>r.title&&activeId(r))
}
export function pubmed(raw){
  const data=raw?.result
  return list(data?.uids).slice(0,5).map(uid=>{
    const r=data[uid]||{},ids=list(r.articleids)
    const updates=list(r.commentscorrections).map(x=>str(x.reftype||x.type,100))
    if(r.retracted)updates.push('retracted by')
    return common({database:'PubMed',title:str(r.title,900),pmid:digits(uid),doi:doiList(ids.find(a=>a.idtype==='doi')?.value||'')[0]||'',pmcid:identifiers(ids.find(a=>a.idtype==='pmc')?.value||'').pmcid,
      authors:list(r.authors).slice(0,400).map(a=>{const name=str(a.name);return author(name.replace(/ [A-Z]{1,5}$/,''),'',name.match(/ ([A-Z]{1,5})$/)?.[1])}),
      journal:str(r.fulljournalname),abbr:str(r.source),issn:str(r.issn),year:yr(r.pubdate),years:[yr(r.epubdate),yr(r.sortpubdate)],volume:str(r.volume,25),issue:str(r.issue,25),pages:str(r.pages,75),
      types:[...list(r.pubtype).map(t=>str(t,100)),str(r.pubstatus)],updates,abstract:'',open:false})
  }).filter(r=>r.pmid&&r.title)
}
export function reconcile(ref,records=[],errors=[],manualIndex=-1){
  const ranked=records.map((r,i)=>({r,i,...matchRecord(ref,r)}))
  for(const v of ranked)v.score=(v.exact?110:0)+v.similarity*65+(v.author?12:0)+(v.year?7:0)-(v.conflict?50:0)
  ranked.sort((a,b)=>b.score-a.score||a.i-b.i)
  const selected=manualIndex>=0?ranked.find(x=>x.i===manualIndex):ranked[0]
  const result={records,errors,manual:manualIndex>=0,selected:selected?.i??-1,checkedAt:new Date().toISOString(),meta:null,deltas:[],alerts:[],usable:false}
  if(!selected)return {...result,state:errors.length?'查询未完成':'未检索到记录',alerts:['无法据此断定文献不存在。可检查题名、年份和数据库覆盖范围。']}
  const record=selected.r
  const related=ranked.filter(x=>x===selected||sameId(record,x.r)&&!idConflict(record,x.r))
  const alternatives=ranked.filter(x=>x!==selected&&!related.includes(x)&&(x.exact||x.confident||x.similarity>=.92))
  const alerts=unique(related.flatMap(x=>x.r.alarms))
  const contradictions=related.some(x=>titleScore(record.title,x.r.title)<.78||record.first&&x.r.first&&key(record.first)!==key(x.r.first))
  if(contradictions)alerts.push('同一标识符在不同来源的题名或第一作者不同')
  if(alternatives.length)alerts.push('另有候选记录，请核对预印本、同名文章或不同版本')
  if(selected.mismatch)alerts.push('文稿标识或题名与记录存在冲突，不能自动用于观点核查')
  const strong=selected.confident&&!contradictions&&!alternatives.length&&doiList(ref.raw||'').length<=1
  const vals=k=>unique(related.map(x=>x.r[k]))
  const prefer=k=>record[k]||vals(k)[0]||''
  const pmc=related.find(v=>v.r.database==='Europe PMC')?.r
  const meta={...record,years:unique(related.flatMap(v=>v.r.years)),aliases:unique([...vals('journal'),...vals('abbr')]),sources:vals('database'),alarms:alerts,review:related.some(x=>x.r.review),notice:alerts.includes('已撤稿')?'retracted':'',abstract:pmc?.abstract||'',open:!!pmc?.open,license:pmc?.license||''}
  for(const k of ['doi','pmid','pmcid','journal','volume','issue','pages'])meta[k]=prefer(k)
  meta.abbr=pmc?.abbr||related.find(v=>v.r.database==='PubMed')?.r.abbr||prefer('abbr')
  if(pmc?.authors?.length)meta.authors=pmc.authors
  for(const k of ['volume','issue','pages'])if(vals(k).length>1)alerts.push(({volume:'卷',issue:'期',pages:'页码或文章号'})[k]+'在不同数据库有差异')
  const state=manualIndex>=0?'手动选定记录':strong?(meta.sources.length>1?'多库匹配':'单库匹配'):selected.mismatch?'信息冲突':'候选待确认'
  const usable=strong||manualIndex>=0
  return {...result,state,meta,deltas:metadataDeltas(ref,meta),alerts,usable}
}
export function lookupInput(ref){
  const query={}
  if(ref.doi)query.doi=ref.doi
  if(ref.pmid)query.pmid=ref.pmid
  if(ref.pmcid)query.pmcid=ref.pmcid
  if(!activeId(ref)&&ref.title&&ref.title.length>=5)query.title=ref.title.slice(0,300)
  return query
}
