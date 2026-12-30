import {tidy,fold,key,cap,activeId} from './cite-core.js'
import {SaxesParser} from 'saxes'
export const formats={any:'不限体例',bracket:'方括号编号 [1]',parenthesis:'圆括号编号 (1)',super:'数字上标 ¹',author:'作者与年份 (Lee, 2025)'}
const front='https://www.frontiersin.org/guidelines/author-guidelines'
const plos={style:'bracket',truncate:6,threshold:7,doi:'label',abbr:true,noAbstract:true,pattern:'plos',checked:'2026-12-29'}
export const journals={
 common:{name:'通用核查 · 不限定期刊',style:'any',pattern:'common'},
 plos:{...plos,name:'PLOS ONE',url:'https://journals.plos.org/plosone/s/submission-guidelines'},
 nature:{name:'Nature · 主刊',style:'super',truncate:1,threshold:6,pattern:'nature',checked:'2026-12-29',url:'https://www.nature.com/nature/for-authors/formatting-guide'},
 plosbio:{...plos,name:'PLOS Biology',url:'https://journals.plos.org/plosbiology/s/submission-guidelines'},
 frontV:{name:'Frontiers · Vancouver（医学）',style:'parenthesis',truncate:6,threshold:7,doi:'available',pattern:'frontV',url:front,checked:'2026-12-29'},
 frontH:{name:'Frontiers · Harvard',style:'author',truncate:6,threshold:7,doi:'available',pattern:'frontH',url:front,checked:'2026-12-29',alpha:true},
 icmje:{name:'ICMJE · 医学顺序编码',style:'parenthesis',pattern:'vancouver',abbr:true,url:'https://www.icmje.org/recommendations/browse/manuscript-preparation/preparing-for-submission.html',checked:'2026-12-29'},
 custom:{name:'自定义 · 投稿指南或 CSL',style:'any',pattern:'custom'}
}
export function resolveRule(id,custom={}){
  const base=journals[id]||journals.common
  if(id!=='custom')return {...base}
  const truncate=Math.min(99,Math.max(0,parseInt(custom.truncate)||0))
  return {...base,style:Object.hasOwn(formats,custom.style)?custom.style:'any',name:cap(tidy(custom.name),100)||base.name,truncate,
    threshold:Math.max(truncate+1,Math.min(150,parseInt(custom.threshold)||0)),doi:['label','url','required','available'].includes(custom.doi)?custom.doi:'',
    abbr:!!custom.abbr,noAbstract:!!custom.noAbstract,italic:!!custom.italic,alpha:!!custom.alpha,
    limit:Math.max(0,Math.min(600,parseInt(custom.limit)||0)),guide:cap(tidy(custom.guide),900)}
}
// Extract a reviewable subset. Nothing from an imported document is executed.
export function guideHints(text){
  const s=fold(text).slice(0,95000)
  const styles=[]
  for(const [k,re] of Object.entries({bracket:/square brackets?|方括号|中括号/,parenthesis:/numbers? (?:in|within) (?:round brackets?|parentheses)|numerals in parentheses|圆括号/,super:/superscript|上标/,author:/author[- ](?:date|year)|harvard|著者.出版年|作者.年份/}))if(re.test(s))styles.push(k)
  const authors=/first\s+(\d{1,2}|three|four|five|six|seven|ten)\s+authors?|前\s*(\d{1,2}|三|四|五|六|七|十)\s*(?:位|名)?作者/.exec(s)
  const number=authors?.[1]||authors?.[2]
  const truncate=({three:3,four:4,five:5,six:6,seven:7,ten:10,三:3,四:4,五:5,六:6,七:7,十:10})[number]||Number(number)||0
  const max=/(?:no more than|maximum of|up to)\s*(\d{1,3})\s*references|参考文献(?:总数|数量)?(?:不得超过|不超过|上限为?)\s*(\d{1,3})/.exec(s)
  return {style:styles.length===1?styles[0]:'any',truncate,noAbstract:/do not include citations in abstract|no (?:citations|references) in the abstract|摘要(?:中)?(?:不得|禁止|不应|不能)(?:列出|使用|包含|引用)/.test(s),abbr:/journal name abbreviations|abbreviated journal|journal (?:names?|titles?) should be abbreviated|期刊(?:名|名称)?(?:需|应|用|采用)?缩写/.test(s),
    doi:/doi (?:is )?(?:required|mandatory)|必须(?:提供|标注)doi/.test(s)?'required':/doi \(?(?:when|if) available/.test(s)?'available':'',
    limit:+(max?.[1]||max?.[2]||0),alpha:/alphabetical order|字母顺序/.test(s),guide:cap(tidy(text),900)}
}
export function importStyle(text){
  if(text.length>650000)throw Error('CSL 文件过大。')
  const parser=new SaxesParser(),stack=[],custom={style:'any',guide:'CSL 只读取可明确识别的规则，不执行宏或远程样式。'}
  let dependent=false,independent=false,mainMin=0,mainUse=0,bib=false
  parser.on('doctype',()=>{throw Error('不接受含 DTD 的样式。')})
  parser.on('opentag',t=>{
    const n=t.name.split(':').at(-1),a=t.attributes
    stack.push(n)
    if(stack.length>90||stack.length===1&&n!=='style')throw Error('需要有效的 CSL 样式。')
    if(n==='link'&&a.rel==='independent-parent')dependent=true
    if(n==='style'){mainMin=+a['et-al-min']||0;mainUse=+a['et-al-use-first']||0}
    if(n==='bibliography'){bib=true;custom.truncate=+a['et-al-use-first']||mainUse;custom.threshold=+a['et-al-min']||mainMin}
    if(stack.includes('citation')){
      independent=true
      if(n==='layout'&&a.prefix==='[')custom.style='bracket'
      if(n==='layout'&&a.prefix==='(')custom.style='parenthesis'
      if(a['vertical-align']==='sup')custom.style='super'
    }
    if(n==='category'&&a['citation-format']==='author-date')custom.author=true
    if(stack.includes('bibliography')&&n==='key'&&a.variable==='author')custom.alpha=true
    if(a.variable==='container-title'&&a.form==='short')custom.abbr=true
    if(a.variable==='container-title'&&a['font-style']==='italic')custom.italic=true
    if(a.variable==='DOI'&&/https?:\/\/(?:dx\.)?doi\.org/.test(a.prefix||''))custom.doi='url'
  })
  parser.on('text',t=>{if(stack.at(-1)==='title'&&stack.at(-2)==='info')custom.name=cap(tidy(t),100)})
  parser.on('closetag',()=>stack.pop())
  parser.write(text).close()
  if(dependent||!independent||!bib)throw Error('需要包含 citation 和 bibliography 的独立 CSL 文件。不会联网获取父样式。')
  if(custom.author)custom.style='author'
  return resolveRule('custom',custom)
}
const etAl=s=>/\bet\s+al\.?|等(?:[。.,，]|$)/i.test(s)
function countAuthors(s){
  if(!s)return 0
  const stripped=s.replace(/[,，\s]*(?:\bet\s+al\.?|等)$/i,'')
  if(/,\s*[A-Z]\./.test(stripped))return (stripped.match(/,\s*[A-Z]\./g)||[]).length
  return stripped.split(/[,，、;；]|\s+(?:and|&)\s+/).filter(x=>tidy(x)).length
}
const preprint=/\b(?:preprint|arxiv|biorxiv|medrxiv)\b|预印本/i
function formatOne(ref,rule,lookup){
  const m=lookup?.usable?lookup.meta:null
  const raw=ref.raw
  const issues=[]
  if(!ref.year)issues.push('未识别发表年份')
  if(!ref.authorLine)issues.push('未识别作者')
  if(!ref.title)issues.push('未拆分出文献题名，请核对标点和作者边界')
  if(!ref.journal&&!preprint.test(raw))issues.push('未识别期刊或出版来源')
  if(ref.year&&+ref.year>new Date().getFullYear()+1)issues.push('年份在未来，请核对在线发表日期')
  if(rule.style!=='any'&&rule.style!=='author'&&!ref.explicit)issues.push('未读到条目编号，请核对自动编号')
  if(rule.style==='author'&&ref.explicit)issues.push('请核对作者年份制下的文后编号')
  if(rule.truncate){
    const count=countAuthors(ref.authorLine),n=m?.authors?.length
    if(count>rule.truncate&&(!rule.threshold||count>=rule.threshold)||etAl(raw)&&count&&count!==rule.truncate)issues.push('作者截断位置需核实，达到 '+rule.threshold+' 位后列前 '+rule.truncate+' 位并加 et al.')
    if(n>=rule.threshold&&!etAl(raw)&&count<=rule.truncate)issues.push('完整记录含 '+n+' 位作者，请核对 et al.')
    if(n&&n<rule.threshold&&etAl(raw))issues.push('收录记录作者不足截断阈值，请核实是否应列全')
  }
  if(!ref.doi&&(rule.doi==='required'||rule.doi==='available'&&m?.doi))issues.push('请添加 DOI'+(m?.doi?' '+m.doi:''))
  if(ref.doi&&rule.doi==='url'&&!/https:\/\/doi\.org\//i.test(raw))issues.push('DOI 应采用 https://doi.org/ 形式')
  if(ref.doi&&rule.doi==='label'&&!/\bdoi\s*:\s*10\.\d{4,9}\/\S+[.。]?\s*$/i.test(raw))issues.push('请用 doi: 加完整 DOI 放在条目末尾')
  if(rule.abbr&&m?.abbr&&ref.journal&&key(m.abbr)!==key(ref.journal))issues.push('请核实期刊缩写，数据库列为 '+m.abbr)
  if(rule.italic&&ref.styleKnown&&ref.journal&&!key(ref.italic?.join(' ')).includes(key(ref.journal)))issues.push('未读到期刊名的直接斜体格式，请核对 Word 样式')
  if(rule.pattern==='plos'&&!ref.doi&&ref.journal&&(!ref.pages||!ref.volume)&&!preprint.test(raw))issues.push('期刊论文需核对卷页或完整 DOI')
  if(rule.pattern==='plos'&&ref.volume&&!/\d{4}\s*;\s*\d+/.test(raw))issues.push('请核对“年份;卷: 页码”的标点')
  if(rule.pattern==='frontH'&&ref.year&&!/\(\d{4}[a-z]?\)/.test(raw))issues.push('作者后请核对括号内的年份')
  if(m&&/预印本/.test(m.stage)&&!preprint.test(raw))issues.push('记录可能为预印本，条目需明确标注并核对正式版本')
  return issues
}
function formatAuthors(meta,rule){
  const authors=meta.authors||[],cut=rule.truncate&&authors.length>=rule.threshold
  const rows=authors.slice(0,cut?rule.truncate:authors.length).map(a=>{
    const initials=(a.initials||'').toUpperCase()
    if(rule.style==='author'||rule.pattern==='nature')return a.family+(initials?', '+[...initials].join('.')+'.':'')
    return a.family+(initials?' '+initials:'')
  })
  return rows.join(', ')+(cut?', et al.':'')
}
export function suggestedEntry(ref,lookup,rule){
  const m=lookup?.usable?lookup.meta:null
  if(!m||lookup?.alerts?.some(a=>/冲突|不同来源|差异|更正|撤稿|关注声明/.test(a))||!m.title||!m.year||!m.authors?.length||!m.journal||m.alarms?.length&&m.notice==='retracted'||!/期刊文献/.test(m.stage))return {text:ref.raw,changed:false,why:'缺少经核实的完整期刊记录，保留原条目'}
  if(rule.pattern==='common'||rule.pattern==='custom')return {text:ref.raw,changed:false,why:'通用或自定义规则只提示差异，保留原条目'}
  const authors=formatAuthors(m,rule).replace(/\.$/,'')
  const j=m.abbr||m.journal,doi=m.doi?' doi: '+m.doi+'.':''
  const vol=(m.volume||'')+(m.issue&&rule.pattern==='vancouver'?'('+m.issue+')':'')
  const pages=m.pages?':'+(rule.pattern==='plos'?' ':'')+m.pages:''
  const title=m.title.replace(/[.。]+$/,'').trim()
  const end=/[?!]$/.test(title)?'':'.'
  let s=''
  if(rule.pattern==='nature')s=ref.number+'. '+authors+'. '+title+end+' '+j+' '+vol+(m.pages?', '+m.pages:'')+' ('+m.year+').'+doi
  else if(rule.pattern==='frontH')s=authors+'. ('+m.year+ref.suffix+'). '+title+end+' '+j+' '+vol+(m.pages?', '+m.pages:'')+'.'+doi
  else if(rule.pattern==='frontV')s=ref.number+'. '+authors+'. '+title+end+' '+j+'. ('+m.year+') '+vol+pages+'.'+doi
  else s=ref.number+'. '+authors+'. '+title+end+' '+j+'. '+m.year+(vol?';'+vol:'')+pages+'.'+doi
  return {text:tidy(s),changed:tidy(s)!==ref.raw,why:'根据 '+m.sources.join('、')+' 生成，仅供复制核对。'+(m.abbr?'':'尚无权威期刊缩写。')}
}
export function formatReview(parsed,rule,lookups={},stage='review'){
  const issues=[],entries=[]
  const push=(message,refId,where)=>issues.push({type:'格式',message,refId,where,advisory:stage==='free'})
  let last='',formatSet=new Set()
  const firstSeen=new Set()
  for(const c of parsed.links){
    if(firstSeen.has([c.blockIndex,c.offset,c.markStart].join(':')))continue
    firstSeen.add([c.blockIndex,c.offset,c.markStart].join(':'))
    formatSet.add(c.format)
    if(rule.noAbstract&&/abstract|摘要/i.test(c.section))push('摘要中不应包含引文 '+c.marker,c.refId,c.where)
    if(rule.style!=='any'&&rule.style!==c.format)push(c.marker+' 与选定体例不同，目标为'+formats[rule.style],c.refId,c.where)
  }
  if(formatSet.size>1)push('检测到 '+formatSet.size+' 种正文引文格式，请核对体例是否一致。')
  if(rule.limit&&parsed.refs.length>rule.limit)push('文献数量 '+parsed.refs.length+' 超过设定的 '+rule.limit+' 条。')
  for(const r of parsed.refs){
    const lookup=lookups[r.id]
    for(const msg of formatOne(r,rule,lookup))push(msg,r.id,r.where)
    if(rule.alpha&&last&&r.first&&last.localeCompare(r.first,'en',{sensitivity:'base'})>0)push('请核对按第一作者姓氏的字母顺序。',r.id,r.where)
    last=r.first
    entries.push({refId:r.id,...suggestedEntry(r,lookup,rule)})
  }
  return {issues,entries}
}
