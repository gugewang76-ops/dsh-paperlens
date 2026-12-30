// Bibliographic identities. Never infer a publication from a DOI-shaped string.
export function tidy(value){
  const s=String(value??'')
  // Already spaced excerpts are by far the common path. Respect tabs,
  // line breaks, NBSP, repeated spaces, soft hyphens and whitespace edges.
  return /[^\S ]| {2}|\u00ad/u.test(s)?s.replace(/\u00ad/g,'').replace(/\s+/gu,' ').trim():s.trim()
}
export function fold(input){
  const s=tidy(input)
  if(!/[^\x00-\x7f]/.test(s))return s.toLowerCase()
  return s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[，、]/g,',').replace(/。/g,'.').replace(/[‐‑–—−]/g,'-')
}
export const key=s=>fold(s).replace(/[^\p{L}\p{N}]+/gu,'')
export const cap=(s,max=180)=>s.length>max?s.slice(0,max)+'…':s
const doiPattern=/\b10\.\d{4,9}\/[-._;()/:a-z0-9%+]{1,240}/ig
export function doiList(input){
  const found=[]
  for(const m of String(input).matchAll(doiPattern)){
    let d=m[0].toLowerCase().replace(/[\.,;:]+$/g,'')
    if((d.match(/\)/g)?.length||0)>(d.match(/\(/g)?.length||0))d=d.replace(/\)$/,'')
    if(!d.endsWith('/')&&d.length<240&&!found.includes(d))found.push(d)
  }
  return found
}
export function identifiers(s){
  const pmid=/\b(?:pmid[\s：:#]*|pubmed\.ncbi\.nlm\.nih\.gov\/)([1-9]\d{0,8})(?!\d)/i.exec(s)?.[1]||''
  const pmcid=/\bPMC\d{1,10}\b/i.exec(s)?.[0].toUpperCase()||''
  return {doi:doiList(s)[0]||'',pmid,pmcid}
}
export const activeId=r=>r?.doi?'doi:'+r.doi:r?.pmid?'pmid:'+r.pmid:r?.pmcid?'pmcid:'+r.pmcid:''
export const idTypes=['doi','pmid','pmcid']
export const sameId=(a,b)=>idTypes.some(k=>a?.[k]&&a[k]===b?.[k])
export const idConflict=(a,b)=>idTypes.some(k=>a?.[k]&&b?.[k]&&a[k]!==b[k])
export function recordLink(r){
  if(r?.doi&&identifiers(r.doi).doi===r.doi)return 'https://doi.org/'+encodeURIComponent(r.doi).replace(/%2F/gi,'/')
  if(/^[1-9]\d{0,8}$/.test(r?.pmid))return 'https://pubmed.ncbi.nlm.nih.gov/'+r.pmid+'/'
  if(/^PMC\d{1,10}$/.test(r?.pmcid))return 'https://europepmc.org/articles/'+r.pmcid
  return ''
}
export function titleScore(a,b){
  const x=key(a).slice(0,1000),y=key(b).slice(0,1000)
  if(!x||!y)return 0
  if(x===y)return 1
  if(Math.min(x.length,y.length)<6)return 0
  const counts=new Map()
  for(let i=0;i<x.length-2;i++){const t=x.slice(i,i+3);counts.set(t,(counts.get(t)||0)+1)}
  let both=0
  for(let i=0;i<y.length-2;i++){const t=y.slice(i,i+3),v=counts.get(t);if(v){both++;counts.set(t,v-1)}}
  return 2*both/(x.length+y.length-4)
}
export const leadingNumber=/^\s*(?:\[\s*(\d{1,4})\s*\]|【(\d{1,4})】|[（(](\d{1,4})[）)]|(\d{1,4})[.、．](?!\d)|(\d{1,3})(?=\s+\p{L}))\s*/u
export function numberOf(s){return +(s.match(leadingNumber)?.slice(1).find(Boolean)||0)}
const trim=s=>tidy(s).replace(/^[,.:;，、。；\s]+|[,.:;，、。；\s]+$/g,'')
export function surname(s){
  const name=trim(s).replace(/^(?:see|e\.g\.|cf\.|例如|参见)\s*/i,'').split(/\s+(?:and|&|et al)\b|等|和|[，,、；;]/i)[0].trim()
  if(/^\p{Script=Han}/u.test(name))return name.match(/^\p{Script=Han}{1,6}/u)?.[0]||''
  return name.match(/^(?:(?:de|da|van|von|den|del|la|der|le)\s+){0,3}[\p{L}’'-]+/iu)?.[0]||''
}
const yrRe=/(?<![\d/])((?:18|19|20)\d\d)([a-z]?)(?!\d)/ig
function publicationYear(text){
  let top=null,max=-Infinity
  for(const m of text.matchAll(yrRe)){
    const before=text.slice(0,m.index),after=text.slice(m.index+m[0].length)
    let score=0
    if(/\(\s*$/.test(before)&&/^\s*\)/.test(after))score+=8
    if(/^\s*[,;]\s*\d+(?:\s*\(|\s*[:;,])/.test(after))score+=12
    if(/^\s*(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b[^.;]{0,12};/i.test(after))score+=8
    if(/[.,;。]\s*$/.test(before))score+=3
    if(/^[.。\s]*$/.test(after))score+=2
    if(/[-–:]\s*$/.test(before)||/^\s*[-–]/.test(after))score-=6
    if(/\b(?:in|during|since|between|to|until|from)\s*$/i.test(before))score-=5
    if(/\b(?:accessed|retrieved|updated|cited|available|epub)\s*$/i.test(before))score-=5
    if(/^\s*;\s*$/.test(after))score-=1
    if(score>max){max=score;top=m}
  }
  return top
}
function authorEnd(s){
  for(const m of s.matchAll(/\bet al\.(?=\s|$)|等[。.](?=\s|\p{Script=Han}|$)|[。]|[.](?=\s+|[\p{Script=Han}])/giu)){
    const to=m.index+m[0].length
    const rest=s.slice(to).trimStart()
    if(m[0]==='.'&&/^(?:[A-Z]\.(?:\s|,|$)|&\s+|and\s+[\p{L}'’-]+,|et al\.)/u.test(rest))continue
    return to
  }
  return 0
}
export function parseEntry(raw,index=0,where=''){
  raw=tidy(raw)
  const explicit=numberOf(raw),number=explicit||index+1,ids=identifiers(raw)
  const s=raw.replace(leadingNumber,'').normalize('NFKC')
  const cleaned=s.replace(/(?:\bdoi\s*:?\s*|https?:\/\/(?:dx\.)?doi\.org\/)?10\.\d{4,9}\/\S+/ig,' ').replace(/\b(?:pmid|pmcid)\s*:?\s*(?:pmc)?\d+\.?/ig,' ').trim()
  const ym=publicationYear(cleaned),year=ym?.[1]||'',suffix=ym?.[2]?.toLowerCase()||''
  let authorLine='',title='',journal='',volume='',issue='',pages=''
  const yearAt=ym?.index??cleaned.length
  const afterYear=cleaned.slice(yearAt+(ym?.[0].length||0)).replace(/^\s*\)/,'')
  const afterAuthor=/^[\s.,，。:]*[\p{L}“‘"'\[]/u.test(afterYear)&&afterYear.length>8&&!/^\s*(?:Epub|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b.*;/i.test(afterYear)
  const earlyYear=!!ym&&yearAt<600&&afterAuthor&&(/\(\s*$/.test(cleaned.slice(0,yearAt))||!/[。]|\.\s+[A-Z][a-z]{3,}\s/.test(cleaned.slice(0,yearAt))&&/^\s*[.。]/.test(afterYear))
  // A stop after a single initial is not necessarily the author/title delimiter.
  const splitTitle=part=>{
    const tag=/\s*\[(?:J|M|C|D|EB|S|R)(?:\/OL)?\]/i.exec(part)
    if(tag)return [trim(part.slice(0,tag.index)),trim(part.slice(tag.index+tag[0].length))]
    const m=/[。]|[.!?](?:\s+|(?=[\p{Script=Han}]))/u.exec(part)
    return m?[trim(part.slice(0,m.index)+(m[0][0]==='?'?'?':'')),trim(part.slice(m.index+m[0].length))]:[trim(part),'']
  }
  let remainder=''
  if(earlyYear){
    authorLine=trim(cleaned.slice(0,yearAt).replace(/\($/,''))
    ;[title,remainder]=splitTitle(trim(cleaned.slice(yearAt+ym[0].length).replace(/^\s*\)/,'')))
  }else{
    const head=trim(cleaned.slice(0,yearAt).replace(/\($/,''))
    const to=authorEnd(head)
    if(to){
      authorLine=trim(head.slice(0,to))
      ;[title,remainder]=splitTitle(trim(head.slice(to)))
    }else authorLine=head
  }
  const details=/(?:^|[,;，；\s])(\d{1,5})\s*(?:\(\s*([a-zA-Z0-9 -]{1,14})\s*\))?\s*[:,，：]\s*([a-z]?\d+(?:[-–—]\w+)?)/i.exec(earlyYear?remainder:afterYear)||
      /(?:^|[,;，；\s])(\d{1,5})\s*(?:\(\s*([\w -]{1,14})\s*\))?\s*[:,，：]\s*([a-z]?\d+(?:[-–—]\w+)?)/i.exec(remainder)
  if(details){
    ;[,volume,issue='',pages]=details
    if(remainder.includes(details[0]))remainder=remainder.slice(0,remainder.indexOf(details[0]))
  }
  journal=trim(remainder.replace(/\($/,''))
  const first=surname(authorLine)
  return {id:'R'+(index+1),number,explicit:!!explicit,raw,where,...ids,first,year,suffix,authorLine,title,journal,volume,issue,pages}
}
export function matchRecord(ref,r){
  const exact=sameId(ref,r),conflict=idConflict(ref,r),similarity=titleScore(ref.title,r.title)
  const a=key(ref.first),b=key(r.first||r.authors?.[0]?.family)
  const author=!!(a&&b&&a===b),year=!!ref.year&&[r.year,...(r.years||[])].map(String).includes(ref.year)
  const mismatch=conflict||!!(ref.title&&r.title&&similarity<.64)||(!!(a&&b)&&!author&&(!year||similarity<.8))
  // Without a stable identifier require concordant author, year AND title.
  return {exact,conflict,author,year,similarity,mismatch,confident:!mismatch&&(exact||(author&&year&&similarity>=.94&&key(ref.title).length>=12))}
}
export function metadataDeltas(ref,r){
  if(!r)return []
  const deltas=[],diff=(field,entered,recorded,kind='差异')=>{if(entered&&recorded&&key(entered)!==key(recorded))deltas.push({field,entered,recorded,kind})}
  const m=matchRecord(ref,r)
  for(const k of idTypes)if(ref[k]&&r[k]&&ref[k]!==r[k])deltas.push({field:k.toUpperCase(),entered:ref[k],recorded:r[k],kind:'标识冲突'})
  if(m.similarity<.995)diff('题名',ref.title,r.title,m.similarity<.64?'题名不符':'核对拼写')
  if(!m.year)diff('年份',ref.year,String(r.year||''),'核对在线与印刷年份')
  diff('第一作者',ref.first,r.first||r.authors?.[0]?.family)
  if(ref.journal&&![r.journal,r.abbr,...(r.aliases||[])].some(x=>key(x)===key(ref.journal)))diff('期刊',ref.journal,r.journal,'核对期刊全称或缩写')
  diff('卷',ref.volume,r.volume);diff('期',ref.issue,r.issue)
  const pages=s=>String(s||'').replace(/[–—]/g,'-').replace(/^(\d+)-(\d+)$/,(_,a,b)=>a+'-'+a.slice(0,Math.max(0,a.length-b.length))+b)
  if(key(pages(ref.pages))!==key(pages(r.pages)))diff('页码或文章号',ref.pages,r.pages)
  const names=(r.authors||[]).map(n=>n.family).filter(Boolean)
  if(names.length>1&&ref.authorLine&&!/et al|等/i.test(ref.authorLine)){
    const normalized=key(ref.authorLine)
    const missing=names.slice(1,12).filter(n=>!normalized.includes(key(n)))
    if(missing.length)deltas.push({field:'作者列表',entered:cap(ref.authorLine,120),recorded:'请核实 '+missing.join('、'),kind:'可能遗漏或拼写不同'})
  }
  return deltas
}
// Only the header of a supplied article can bind it to a record.
// A DOI buried in its bibliography or a filename alone is never sufficient.
export function sourceIdentity(blocks){
  const h=[]
  for(const b of blocks.slice(0,18)){
    if(/^(?:abstract|background|introduction|摘要|引言|references?|参考文献)\b|^(?:摘要|参考文献|引言)/i.test(b.text)||b.page>1)break
    h.push(b.text)
    if(h.join(' ').length>=1450)break
  }
  const header=tidy(h.join(' ')).slice(0,1600),ids=identifiers(header)
  if(doiList(header).length>1)ids.doi=''
  return {...ids,header}
}
export function sourceMatches(ref,source,meta){
  const h=key(source.header),titles=[ref.title,meta?.title].map(key).filter(x=>x.length>=12)
  const heading=titles.some(x=>h.includes(x)),identity=activeId(meta)?meta:ref
  const exact=sameId(identity,source),conflict=idConflict(identity,source)
  const suspect=!!(source.title&&ref.title&&titleScore(source.title,ref.title)<.64)
  const linked=exact||heading
  const enough=exact||heading&&key(ref.first).length>=2&&h.includes(key(ref.first))&&!!ref.year&&h.includes(ref.year)
  return {linked,exact,heading,conflict,suspect,automatic:enough&&!conflict&&!suspect&&!source.ambiguous,reason:conflict?'标识符不一致':suspect?'题名差异较大':exact?'标识符一致':heading?'首页题名吻合':'需手动指定'}
}
