import {esc} from './evidence.js'
import {icon} from './icons.js'
import {VERSION,clip} from './model.js'
import {recordLink,cap,activeId} from './cite-core.js'
import {labels,scopes} from './cite-compare.js'
import {journals,formats,resolveRule} from './cite-rules.js'
import {reviewStates} from './cite-review.js'
import logo from '../assets/icon.svg'
const color={support:'green',conflict:'red',unknown:'gray',none:'gold',partial:'gold'}
export const button=(k,label,kind='',glyph='',more='')=>`<button type="button" class="pl-btn ${kind}" data-ci="${k}" ${more}>${glyph?icon(glyph,16):''}${esc(label)}</button>`
export const optionList=(pairs,v)=>pairs.map(([k,label])=>`<option value="${esc(k)}" ${String(v)===String(k)?'selected':''}>${esc(label)}</option>`).join('')
export const select=(field,pairs,v,name)=>`<select data-cfield="${field}" aria-label="${esc(name)}">${optionList(pairs,v)}</select>`
export const badge=(label,kind='gray')=>`<span class="ci-badge ${kind}">${esc(label)}</span>`
export const external=(href,label)=>href&&/^https:\/\/(?:doi\.org|europepmc\.org|pubmed\.ncbi\.nlm\.nih\.gov|journals\.plos\.org|www\.(?:nature|frontiers|icmje)\.(?:org|com))\//i.test(href)?`<a class="ci-ext" href="${esc(href)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${esc(label)} ↗</a>`:''
export const field=(label,body,more='')=>`<label class="ci-field"><span>${esc(label)}</span>${body}${more?'<small>'+esc(more)+'</small>':''}</label>`
const tag=(i,t)=>`<h2 class="ci-step"><b>${i}</b>${esc(t)}</h2>`
export const area=(key,text,placeholder,rows=3,max=1800000)=>`<textarea rows="${rows}" aria-label="${esc(placeholder)}" data-cfield="${key}" placeholder="${esc(placeholder)}" maxlength="${max}" spellcheck="false">${esc(text)}</textarea>`
const textInput=(key,value,placeholder,max=200)=>`<input type="text" value="${esc(value)}" maxlength="${max}" data-cfield="${key}" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}">`
const toggle=(k,v,t)=>`<label class="ci-check"><input type="checkbox" data-cfield="${k}" ${v?'checked':''}>${esc(t)}</label>`
const fileTypes='.docx,.pdf,.txt,.md,.markdown'
export const fileInput=(role,multi=false,accept=fileTypes)=>`<input type="file" hidden data-cfile="${role}" accept="${accept}" ${multi?'multiple':''}>`
export function nav(s){
  return `<header class="pl-top ci-nav"><div class="pl-brand">${logo}<div><strong>论文核查助手</strong><span>v${VERSION}</span></div></div>
  <div class="ci-line">${button('leave','数据与图片','plain compact','back')}${button('help','核查说明','plain compact','info')}${s.screen==='report'?button('setup','调整材料','outline compact')+button('export','导出报告','primary compact','download'):button('reset','清空','plain compact','trash')}</div></header>`
}
function styleSummary(rule){
  const parts=[formats[rule.style]]
  if(rule.truncate)parts.push('作者达到 '+rule.threshold+' 位时列前 '+rule.truncate+' 位')
  if(rule.noAbstract)parts.push('摘要不列引用')
  if(rule.abbr)parts.push('核对期刊缩写')
  if(rule.doi)parts.push(({label:'DOI 标签',url:'DOI 链接',required:'要求 DOI',available:'有 DOI 时列出'})[rule.doi])
  if(rule.alpha)parts.push('按作者字母排序')
  if(rule.limit)parts.push('最多 '+rule.limit+' 条')
  return `<div class="ci-styles">${parts.map(t=>badge(t,'blue')).join('')}</div>${rule.url?`<small>${external(rule.url,'作者指南')}　规则核对于 ${esc(rule.checked)}</small>`:'<small>未选择具体期刊时，不判断期刊合规性。</small>'}`
}
function customSettings(d){
  const r=d.custom||{}
  return `<div class="ci-custom">
  ${field('目标期刊',textInput('custom.name',r.name,'期刊名称',100))}
  ${field('粘贴期刊指南中的参考文献段落',area('guide',d.guide,'只提取明确的规则，请在下面核对',3,95000))}
  <div class="ci-line">${button('infer','提取规则','outline compact')}${button('guideFile','导入指南 / CSL','plain compact','upload')}${fileInput('guide',false,fileTypes+',.csl')}</div>
  ${field('正文引用',select('custom.style',Object.entries(formats),r.style,'正文引用体例'))}
  <div class="ci-pair">${field('作者达到几位',textInput('custom.threshold',r.threshold||'','如 7',3))}${field('仅列前几位',textInput('custom.truncate',r.truncate||'','如 6',2))}</div>
  ${field('DOI',select('custom.doi',[['','不限制'],['label','doi: 加编号'],['url','https://doi.org/ 链接'],['required','要求提供'],['available','有 DOI 时列出']],r.doi,'DOI 格式'))}
  ${field('最多条目数',textInput('custom.limit',r.limit||'','留空则不限',3))}
  ${toggle('custom.abbr',r.abbr,'期刊名使用缩写')}${toggle('custom.italic',r.italic,'核对期刊斜体（限 Word 直接格式）')}${toggle('custom.noAbstract',r.noAbstract,'摘要中不引用')}${toggle('custom.alpha',r.alpha,'按第一作者字母排序')}
  <small>CSL 仅读取部分显式规则。宏、复杂条件和依赖样式需手动核对。</small></div>`
}
function setup(s){
  const d=s.draft,rule=resolveRule(d.journal,d.custom)
  return `<main class="ci-main">
    <div class="ci-title"><div><div class="ci-kicker">投稿前自查　/　参考文献</div><h1>核对引文与原文证据</h1><p>从文稿中的一句话，回到被引用论文中的具体段落。</p></div>
    <div class="ci-line">${button('demo','试用引文演示','outline','play')}${s.online?button('openExample','公开论文示例','outline','text'):''}</div></div>
    ${s.report?`<div class="ci-callout ci-between"><span>本页调整仅在重新核查后生效。重建报告会清空旧的手动标注和联网结果。</span>${button('resume','返回已有报告','plain compact')}</div>`:''}
    <div class="ci-setup">
      <div class="ci-stack">
        <section class="ci-card ci-stack">
          <div class="ci-between">${tag('01','主稿与文后书目')}${s.incoming.length?button('useMain','沿用已选主稿','plain compact','text'):''}</div>
          <div data-cdrop="main" class="ci-drop">${fileInput('main')}<span class="ci-ico">${icon('text',23)}</span><div><b>${d.mainFile?esc(d.mainFile.name):'拖入主稿，或直接粘贴正文'}</b><small>DOCX、文字版 PDF、TXT、MD　·　单份 ≤ 80 MiB</small></div>${d.mainFile?button('removeMain','移除','plain compact'):button('selectMain','选择主稿','outline compact','upload')}</div>
          ${!d.mainFile?area('body',d.body,'正文中可含 [1, 3–5]、上标或作者年份。参考文献列表前请加“参考文献”或 References。',4):''}
          <details class="ci-disclosure" ${d.bib?'open':''}><summary>单独粘贴文后书目 <small>可选 · 将优先使用此列表</small></summary>${area('bib',d.bib,'每条文献另起一行。仅核对书目时，正文可以留空。',4)}</details>
        </section>
        <section class="ci-card ci-stack">
          <div class="ci-between">${tag('02','被引用的原文')}${badge(d.sourceFiles.length+d.pastes.length+' 份材料','blue')}</div>
          <p class="ci-quiet">原文单独处理。优先用首页 DOI 或 PMID 匹配，也可以在书目详情中指定。没有原文时先查书目，之后按需查找开放全文。</p>
          <div class="ci-drop ci-source-drop" data-cdrop="source">${fileInput('source',true)}<span class="ci-ico">${icon('folder',23)}</span><div><b>拖入一篇或多篇原文</b><small>文件不参与图片和数字查重</small></div><div class="ci-line">${button('selectSource','添加文件','outline compact','plus')}${button('pasteSource','粘贴原文','plain compact')}</div></div>
          <div class="ci-uploads">${[...d.sourceFiles,...d.pastes].map((a,i)=>`<div class="ci-between"><span>${esc(a.name)} ${a.scope?badge(scopes[a.scope]):''}</span>${button('removeSource','移除','plain compact','','data-index="'+i+'"')}</div>`).join('')}</div>
          <details class="ci-disclosure" ${d.lexicon||d.authors?'open':''}><summary>中英文同义词与作者名单 <small>可选</small></summary>
            <small>仅在确认是同一对象后填写。映射适用于本次核查的全部引文，可能影响局部方向判断。有歧义的名称请逐条调整。</small>
            ${field('仅填已核实的同义词，每行一组',area('lexicon',d.lexicon,'偏好指数 = preference index\n长期随访 = long-term follow-up',2,6000))}
            ${field('稿件作者姓名',textInput('authors',d.authors,'以逗号分隔，仅提示可能的作者重合',500))}
          </details>
        </section>
      </div>
      <aside class="ci-stack">
        <section class="ci-card ci-stack">${tag('03','期刊与检查范围')}
          ${field('目标期刊或体例',select('journal',Object.entries(journals).map(([k,x])=>[k,x.name]),d.journal,'目标期刊或体例'))}
          ${field('投稿要求',select('stage',[['review','按期刊规则检查'],['free','初投允许自由格式，仅提示体例']],d.stage,'投稿要求'))}
          ${d.journal==='custom'?customSettings(d):styleSummary(rule)}
          <div class="ci-limit">${icon('lock',18)}<div><b>默认在本机核查</b><p>${s.online?'书目查询、开放全文和模型复核分开确认，不自动发送正文。':'当前为离线版。可用本地原文复核，不提供在线查库和模型调用。'}</p></div></div>
          ${button('run','开始核查','primary ci-wide','play')}
          <small>先检查引用关联和格式，再对照现有原文。每次最多 600 条书目，材料合计不超过 300 MiB。扫描件需先提取文字。</small>
        </section>
        <section class="ci-card ci-soft"><h3>如何判断一句话是否成立</h3><ol><li>锁定被引用的文章与版本</li><li>对照原句、方向、数值和研究对象</li><li>查看上下文，记录自己的复核意见</li></ol></section>
      </aside>
    </div></main>`
}
function resultBadge(code){return badge(labels[code]||labels.unknown,color[code])}
const idFor=(row,s)=>s.pane==='claims'?row.id:s.pane==='refs'?row.id:row.key
export function rowsOf(s){
  const {parsed,issues}=s.report
  const q=s.query.trim().toLowerCase()
  let rows=s.pane==='claims'?parsed.links:s.pane==='refs'?parsed.refs:issues.map((v,i)=>({...v,key:'I'+i}))
  const filter=s.filter
  return rows.filter(r=>{
    if(filter){
      if(s.pane==='claims'){
        if(filter==='cue'?!r.result.cue:filter==='pending'?(s.notes[r.id]?.status||reviewStates[0])!==reviewStates[0]:filter!==r.result.code)return false
      }else if(s.pane==='refs'){
        if(filter==='open'?!s.input.lookups[r.id]?.meta?.open:filter==='unverified'?s.input.lookups[r.id]?.usable:filter==='noSource'?s.report.resolved[r.id].sourceId:false)return false
      }else if(r.type!==filter)return false
    }
    return !q||[r.id,r.raw,r.label,r.claim,r.sentence,r.message,r.where,r.marker,r.refId,s.notes[r.id]?.text,r.number?'['+r.number+']':''].some(v=>String(v||'').toLowerCase().includes(q))
  })
}
function side(s,rows){
  const pane=s.pane,selected=s.selected
  const start=Math.floor(Math.max(0,rows.findIndex(r=>idFor(r,s)===selected))/70)*70
  const filters=pane==='claims'?[...Object.entries(labels),['cue','优先复核线索'],['pending','待复核']]:pane==='refs'?[['unverified','身份待核'],['noSource','缺少原文'],['open','有开放全文记录']]:[...new Set(s.report.issues.map(x=>x.type))].map(t=>[t,t])
  return `<aside class="ci-card ci-side"><div class="ci-tools"><input type="search" data-cfield="query" aria-label="搜索当前列表" placeholder="搜索观点、编号或题名" value="${esc(s.query)}">${select('filter',[['','全部 ('+rows.length+')'],...filters],s.filter,'筛选核查结果')}</div>
  <div class="ci-list" data-clist>${rows.slice(start,start+70).map(r=>{
    const id=idFor(r,s),lookup=s.input.lookups[r.id]
    const label=pane==='claims'?resultBadge(r.result.code):pane==='refs'?badge(lookup?.state||'未查库',lookup?.usable?'green':lookup?.state==='信息冲突'?'red':'gray'):badge(r.type,r.advisory?'gray':'gold')
    const name=pane==='claims'?(r.result.cue?'需复核 · ':'')+r.label+' · '+r.id:pane==='refs'?'['+r.number+'] '+r.first+' '+r.year:r.refId||r.where||'全文'
    return `<button type="button" class="ci-item ${selected===id?'active':''}" aria-current="${selected===id}" data-ci="choose" data-key="${id}"><div class="ci-between">${label}<small>${esc(cap(name,30))}</small></div><b>${esc(cap(r.claim||r.title||r.raw||r.message||'待指定观点',120))}</b>${s.notes[r.id]?.status?'<small>复核 · '+esc(s.notes[r.id].status)+'</small>':''}</button>`
  }).join('')||'<div class="ci-empty">这个筛选项下没有记录</div>'}</div>
  ${rows.length>70?`<div class="ci-between ci-pages">${button('prev','上一页','plain compact','','data-key="'+(start>0?idFor(rows[start-70],s):'')+'" '+(start?'':'disabled'))}<small>${start+1}–${Math.min(start+70,rows.length)} / ${rows.length}</small>${button('next','下一页','plain compact','','data-key="'+(rows[start+70]?idFor(rows[start+70],s):'')+'" '+(rows[start+70]?'':'disabled'))}</div>`:''}</aside>`
}
export function emphasis(text,start,end){
  return start>=0&&end>start&&end<=text.length?esc(text.slice(0,start))+'<mark>'+esc(text.slice(start,end))+'</mark>'+esc(text.slice(end)):esc(text)
}
const lines=xs=>'<ul class="ci-bullets">'+xs.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>'
function checkList(values){
  const states={context:'含义不同',match:'相符',unknown:'精度不足',different:'有差异',absent:'未定位',ambiguous:'多组数值'}
  return !values?.length?'':`<div class="ci-table"><table><thead><tr><th>核对项</th><th>文稿</th><th>证据句</th><th>比对</th></tr></thead><tbody>${values.map(v=>`<tr><td>${esc(v.kind)}</td><td>${esc(v.claim)}</td><td>${esc(v.evidence||'—')}</td><td>${badge(states[v.state],v.state==='match'?'green':v.state==='different'?'red':'gold')}</td></tr>`).join('')}</tbody></table></div>`
}
function evidenceCard(s,c,e,i,role=''){
  const start=e.quote.indexOf(e.focus)
  return `<section class="ci-evidence" data-evidence-index="${i}"><div class="ci-between"><small><b>候选 ${i+1}${role?' · '+esc(role):''}</b>　${esc(e.where)}${e.section&&!e.where.includes(e.section)?' · '+esc(e.section):''}</small>${button('locate','回到原文','plain compact','text','data-index="'+i+'"')}</div>
  <blockquote dir="auto">${emphasis(e.quote,start,start+e.focus.length)}</blockquote>
  ${checkList(e.checks)}
  <details class="ci-disclosure"><summary>查看前后文与匹配依据</summary><p>${esc(e.before||'无可读前句')}</p><p><strong>${esc(e.quote)}</strong></p><p>${esc(e.after||'无可读后句')}</p>
  <small>匹配到　${esc(e.shared.join('、')||'未提取')}${e.missing.length?'　待核　'+esc(e.missing.join('、')):''}</small>${lines(e.reasons)}</details></section>`
}
// Cross-sentence checks expose their premises independently. "Locate"
// always opens the original source, not a reconstructed sentence.
function trace(result){
  const m=result.semantic
  if(!m||!m.chain?.length&&!m.note&&!m.facet&&!m.source)return ''
  const facet=m.facet||'补充依据'
  const header=result.code==='conflict'?'局部矛盾':result.cue?.kind==='scope'?'核对范围':'核对依据'
  return `<div class="ci-stack ci-reason blue ci-trace">
    <div class="ci-between"><b>${esc(header)} · ${esc(facet)}</b>${m.source?badge('术语依据','blue'):''}</div>
    ${m.source?'<p>'+esc(m.source)+'</p>':''}
    ${m.note&&!result.reasons.includes(m.note)?'<p>'+esc(m.note)+'</p>':''}
    ${(m.chain||[]).map((v,i)=>`<div class="ci-between"><small><strong>${esc(v.role)}</strong> · ${esc(v.where||'原文')} · 第 ${v.ordinal} 句</small>${button('chainLocate','定位原句','outline compact','text','data-index="'+i+'" aria-label="定位'+esc(v.role)+'"')}</div>
    <details class="ci-disclosure"><summary dir="auto">${esc(cap(v.quote,95))}</summary><blockquote dir="auto">${esc(v.quote)}</blockquote></details>`).join('')}
    ${m.facet==='术语与比较对象'&&m.note?'<div class="ci-line">'+button('changeClaim','核实名称后调整观点','outline compact')+'</div>':''}
  </div>`
}
function claimView(s,c){
  const {parsed}=s.report,result=c.result
  const ref=parsed.refs.find(r=>r.id===c.refId),lookup=s.input.lookups[c.refId]
  const source=s.input.sources.find(x=>x.id===result.sourceId),note=s.notes[c.id]||{},ai=s.suggestions[c.id]
  const evidence=result.evidence
  const paired=result.semantic?.related,focus=result.cue?.index
  const visible=[...new Set([0,focus,paired].filter(i=>Number.isInteger(i)&&i>=0&&i<evidence.length))]
  const remaining=evidence.map((_,i)=>i).filter(i=>!visible.includes(i))
  const idx=parsed.links.indexOf(c)
  const aligned=result.code==='partial'&&evidence[0]?.code==='partial'&&!evidence[0].conflicts?.length?evidence[0]?.aligned||[]:[]
  return `<div class="ci-stack ci-detail" data-cdetail>
    <section class="ci-card ci-stack">
      <div class="ci-between"><div class="ci-line"><h2>文稿观点</h2>${resultBadge(result.code)}${c.manual?badge('已手动调整','blue'):''}</div><div class="ci-line">${button('changeClaim','调整对应关系','plain compact')}</div></div>
      <small>${esc(c.where)}　${esc(c.section)}${c.parts>1?' · 分句 '+c.part+'/'+c.parts:''}</small>
      <p class="ci-mainquote">${emphasis(c.sentence,c.markStart,c.markEnd)}</p>
      <p class="ci-atomic"><span>核查</span>${esc(c.claim||'未自动定位到观点，请指定')}</p>
      <div class="ci-reason ${color[result.code]}"><b>本地判断依据</b>${aligned.length?'<p class="ci-aligned">可对应的要点　'+esc([...new Set(aligned)].join('、'))+'</p><b>仍需核实</b>':''}${lines(result.reasons)}</div>
      ${result.cue?`<div class="ci-reason gold"><div class="ci-between"><b>优先复核线索</b>${button('cueLocate','定位候选 '+(result.cue.index+1),'plain compact')}</div>${esc(result.cue.hint)}。${result.cue.tokens.length?'文稿“'+esc(result.cue.tokens[0]||'未识别否定词')+'”，原文“'+esc(result.cue.tokens[1]||'未识别否定词')+'”。':''}请结合上下文确认。</div>`:''}
    </section>
    <section class="ci-card ci-stack">
      <div class="ci-between"><h2>原文证据</h2><div class="ci-line">${badge(scopes[result.scope],source?'blue':'gray')}${ref?button('showRef','查看书目','plain compact','','data-key="'+ref.id+'"'):''}</div></div>
      ${ref?`<p class="ci-refline">[${ref.number}] ${esc(ref.title||ref.raw)} <small>${esc(ref.first)} ${esc(ref.year)} · ${esc([lookup?.state||'尚未查库',lookup?.meta?.stage].filter(Boolean).join(' · '))}</small>　${external(recordLink(lookup?.usable?lookup.meta:ref),'出版记录')}</p>`:'<p class="ci-callout">当前标记未确定文后条目。请点击“调整对应关系”指定。</p>'}
      ${source?`<small>${esc(source.name)} · ${esc(s.report.resolved[c.refId]?.reason)}${source.retried?' · 重试后已取得正文':''} · 已检索 ${result.searched} 个分句</small>`:''}
      ${trace(result)}
      ${evidence.length?visible.map(i=>evidenceCard(s,c,evidence[i],i,i===paired?'关联原句':i===focus?'复核线索':visible.length>1?'首条证据':'')).join(''):`<div class="ci-empty"><p>${source?'未定位到足够的证据句，请打开原文核实。':'尚未取得可核查的证据。可以补充原文，或确认文献身份后读取开放全文。'}</p></div>`}
      ${remaining.length?`<details class="ci-disclosure"><summary>其余 ${remaining.length} 个候选句 · 查看不同结果或限定条件</summary>${remaining.map(i=>evidenceCard(s,c,evidence[i],i)).join('')}</details>`:''}
      <div class="ci-line">${ref?button('supply','补充原文','outline compact','plus','data-key="'+ref.id+'"'):''}
      ${source?button('reader','阅读原文','outline compact','text','data-key="'+esc(source.id)+'"'):''}
      ${ref&&s.online&&!s.input.demo?button('checkOne',lookup?'重新查库':'核对这篇书目','outline compact','','data-key="'+ref.id+'"'):''}
      ${ref&&lookup?.usable&&lookup.meta.open&&source?.scope!=='full'?button('getOA','读取开放全文','primary compact','','data-key="'+ref.id+'"'):''}</div>
    </section>
    ${s.online&&(evidence.length||note.pinned)?`<section class="ci-card ci-stack"><div class="ci-between"><h3>DSH 模型复核</h3>${evidence.length?button('ai','预览并确认','outline compact'):''}</div>
      ${ai?`<div class="ci-reason blue">${resultBadge(ai.code)} <small>${esc(ai.model)}${ai.manualEvidence?' · 含手动摘录':''}</small><p>${esc(ai.reason)}</p>${ai.quote?'<blockquote>'+esc(ai.quote)+'</blockquote><small>'+esc(ai.where)+'</small>':''}<p>${esc(ai.suggestion)}</p><small>${esc(ai.guard)}</small></div>`:'<small>仅发送确认过的观点、最多四句候选证据及相邻短句。逐字验证引文，模型建议单列。</small>'}
    </section>`:''}
    <section class="ci-card ci-stack"><div class="ci-between"><h3>我的复核</h3>${select('status',reviewStates.map(a=>[a,a]),note.status||reviewStates[0],'复核状态')}</div>
      ${note.pinned?`<div class="ci-reason blue"><div class="ci-between"><small>手动摘录 · ${esc(note.pinned.where)}</small>${button('unpin','移除','plain compact')}</div><p>${esc(note.pinned.quote)}</p></div>`:''}
      ${note.pinned&&s.online?button('aiPinned','用手动摘录复核 · 先预览','outline compact'):''}
      ${area('note',note.text,'记录修改方案或待补证据，导出时保留',2,3000)}
      <div class="ci-between"><small>记录仅存于当前页面</small>${button('advance','下一项','outline compact')}</div>
    </section></div>`
}

function refView(s,r){
  const info=s.input.lookups[r.id],meta=info?.meta,b=s.report.resolved[r.id]
  const entry=s.report.entries.find(x=>x.refId===r.id)
  const warnings=s.report.issues.filter(x=>x.refId===r.id)
  const doc=s.input.sources.find(x=>x.id===b.sourceId)
  const links=s.report.parsed.links.filter(x=>x.refId===r.id)
  const currentLink=recordLink(info?.usable?meta:r)
  return `<div class="ci-stack ci-detail" data-cdetail>
    <section class="ci-card ci-stack"><div class="ci-between"><h2>文后条目 [${r.number}]</h2>${button('editEntry','修正识别内容','plain compact','','data-key="'+r.id+'"')}</div>
    <p class="ci-mainquote">${esc(r.raw)}</p>${r.oldRaw?'<small>原始条目　'+esc(r.oldRaw)+'</small>':''}
    <div class="ci-styles">${[r.first,r.year,r.journal,r.doi?'DOI '+r.doi:'',r.pmid?'PMID '+r.pmid:''].filter(Boolean).map(t=>badge(t,'blue')).join('')}</div>
    <div class="ci-between"><small>${esc(r.where)}</small>${external(currentLink,'打开出版记录')}</div></section>
    <section class="ci-card ci-stack"><div class="ci-between"><div class="ci-line"><h2>身份与出版状态</h2>${badge(info?.state||'未查库',info?.usable?'green':'gray')}</div>
      ${s.online&&!s.input.demo?button('checkOne',info?'重新查库':'核对这篇书目','outline compact','','data-key="'+r.id+'"'):''}</div>
      ${!info?'<p class="ci-quiet">尚未核实出版记录。上传或粘贴的原文可用于内容核查，不能独立证明正式发表。</p>':''}
      ${info?`<p class="ci-quiet">${esc(info.sources?.join('、')||'书目库')}　·　${esc(new Date(info.checkedAt).toLocaleString('zh-CN'))}</p>`:''}
      ${meta?`<div class="ci-record"><div class="ci-line">${badge(meta.stage,meta.notice?'red':'blue')}${meta.open?badge('可尝试读取开放全文','green'):''}</div>
        <h3>${esc(meta.title)}</h3>
        <p>${esc(cap(meta.authors.map(x=>[x.family,x.initials].join(' ')).join(', '),470))}</p>
        <small>${esc([meta.journal,meta.year,meta.volume,meta.issue,meta.pages].filter(Boolean).join(' · '))}</small>
        <div class="ci-line">${external(recordLink({doi:meta.doi}),meta.doi||'DOI')} ${external(recordLink({pmid:meta.pmid}),'PMID '+meta.pmid)} ${external(recordLink({pmcid:meta.pmcid}),meta.pmcid)}</div>
        <small>记录来源　${esc(meta.sources.join('、'))}。无撤稿标记不保证没有后续通知。</small></div>
        ${info.records.length>1||!info.usable?`<details class="ci-disclosure" ${!info.usable?'open':''}><summary>查看 ${info.records.length} 条数据库记录并指定版本</summary>
          ${info.records.map((m,i)=>`<div class="ci-version"><div><small>${esc([m.database,m.year,m.doi||m.pmid].join(' · '))}</small><p>${esc(m.title)}</p></div>${button('useRecord','选定','outline compact','','data-key="'+r.id+'" data-index="'+i+'"')}</div>`).join('')}</details>`:''}
        ${meta.abstract?`<details class="ci-disclosure"><summary>数据库摘要 · 未视作全文</summary><p>${esc(meta.abstract)}</p></details>`:''}
      `:''}
      ${warnings.length?`<div class="ci-reason gold">${lines(warnings.map(x=>x.message))}</div>`:''}
    </section>
    <section class="ci-card ci-stack"><div class="ci-between"><h2>对应原文</h2>${doc?badge(scopes[doc.scope],'blue'):''}</div>
      <p>${esc(b.reason)}${doc?' · '+esc(doc.name):''}</p>
      <div class="ci-line">${button('supply','补充原文','outline compact','plus','data-key="'+r.id+'"')}${s.input.sources.length?button('bind','指定已有原文','outline compact','','data-key="'+r.id+'"'):''}
      ${doc?button('reader','阅读原文','outline compact','text','data-key="'+esc(doc.id)+'"'):''}
      ${meta?.open&&info.usable?button('getOA','读取开放全文','primary compact','','data-key="'+r.id+'"'):''}</div>
      ${links.length?`<div class="ci-stack ci-related">${links.slice(0,50).map(x=>`<button type="button" data-ci="showClaim" data-key="${x.id}">${resultBadge(x.result.code)}<span>${esc(cap(x.claim,140))}</span></button>`).join('')}</div>`:'<small>此条书目在正文中没有已确定的对应引文。</small>'}
    </section>
    <section class="ci-card ci-stack"><div class="ci-between"><h3>参考格式预览</h3>${button('copyRef','复制此条','plain compact','','data-key="'+r.id+'"')}</div><p>${esc(entry.text)}</p><small>${esc(entry.why)}</small></section>
  </div>`
}
function issueView(s,i){
  const r=s.report.parsed.refs.find(r=>r.id===i.refId)
  return `<div class="ci-stack ci-detail" data-cdetail><section class="ci-card ci-stack"><div class="ci-between"><h2>${esc(i.type)}</h2>${badge(i.advisory?'仅提示':'待核对',i.advisory?'blue':'gold')}</div><p class="ci-mainquote">${esc(i.message)}</p><small>${esc(i.where||r?.where||'全文')}</small>${r?`<p>${esc(r.raw)}</p><div>${button('showRef','核对这篇书目','primary compact','','data-key="'+r.id+'"')}</div>`:''}</section>
    <section class="ci-card ci-stack"><h3>本次检查规则 · ${esc(s.report.rule.name)}</h3>${styleSummary(s.report.rule)}<p class="ci-quiet">检查常见期刊论文条目。书籍、数据集、预印本和网络文献等特殊类型，以及不可读取的排版信息，请对照指南复核。</p></section></div>`
}
const statCard=(k,v,t,sub)=>`<button type="button" class="ci-metric ${k}" data-ci="metric" data-key="${k}"><span>${esc(t)}</span><strong>${v}</strong><small>${esc(sub)}</small></button>`
function report(s){
  const cueCount=s.report.parsed.links.filter(x=>x.result.cue).length
  const r=s.report,n=r.stats,w=[...s.warnings,...r.warnings]
  const rows=rowsOf(s)
  const selected=rows.find(a=>idFor(a,s)===s.selected)||rows[0]
  s.selected=selected?idFor(selected,s):''
  return `<main class="ci-main ci-report">
    <div class="ci-title"><div><div class="ci-kicker">参考文献　/　${esc(r.rule.name)}${r.stage==='free'?'　·　自由格式初投':''}</div><h1>引文核查结果</h1></div>
    <div class="ci-line">${s.online&&!s.input.demo?button('batch','批量查库','outline compact','text'):''}
    ${s.online&&Object.values(s.input.lookups).some(x=>x.usable&&x.meta?.open)?button('bulkOA','读取开放全文','outline compact','text'):''}
    ${button('list','书目清单','outline compact','table')}</div></div>
    ${s.input.demo?'<div class="ci-callout">这是合成演示，包含故意写反的结果和虚构书目，不联网查询。请选择左侧一条观点逐句复核。</div>':''}
    ${s.input.example?'<div class="ci-callout">公开论文示例 · 先点“批量查库”，再点“读取开放全文”。四种写法使用同一篇文章来验证方向、数字和因果措辞。</div>':''}
    <div class="ci-metrics">${statCard('all',n.claims,'观点与引文',n.unique+' 篇被引用')}${statCard('conflict',n.conflict,'与原文矛盾','优先复核')}${statCard('partial',n.partial,'部分支持','核对限定条件')}${statCard('unknown',n.unknown,'证据不足','需确认或补原文')}${statCard('refs',n.looked+' / '+n.entries,'查库已匹配',n.full+' 条绑定全文')}</div>
    <div class="ci-between ci-infoline"><div class="ci-line"><span>直接支持 ${n.support}</span><span>未找到支持证据 ${n.none}</span><span>近五年条目 ${n.years}</span>${n.self!==null?'<span>作者可能重合 '+n.self+'</span>':''}</div>${cueCount?button('metric','优先复核线索 '+cueCount+' 条','outline compact','','data-key="cue"'):''}<span>本地初筛可能漏掉矛盾，请阅读原文确认</span></div>
    ${w.length?`<details class="ci-disclosure ci-warnings"><summary>${w.length} 条材料与检查范围提示</summary>${lines(w)}</details>`:''}
    <nav class="ci-tabs" aria-label="核查结果">${[['claims','观点与证据',n.claims],['refs','书目与出版状态',n.entries],['issues','格式与其他提示',r.issues.length]].map(([k,t,v])=>`<button type="button" aria-pressed="${s.pane===k}" data-ci="tab" data-key="${k}">${t} <small>${v}</small></button>`).join('')}</nav>
    <div class="ci-results">${side(s,rows)}
      ${selected?s.pane==='claims'?claimView(s,selected):s.pane==='refs'?refView(s,selected):issueView(s,selected):`<div class="ci-card ci-empty"><h2>没有符合条件的记录</h2><p>${s.query||s.filter?'试试清除筛选或搜索条件。':'请查看其他标签，或调整主稿、书目和原文。'}</p>${button('clearFilter','清除筛选','plain compact')}</div>`}
    </div>
    <p class="ci-foot">书目可查、条目一致与观点成立是三项独立结论。证据范围仅指本次可读文字，不覆盖无法提取的图像、扫描件或隐藏内容。</p>
  </main>`
}
export function display(s){return nav(s)+(s.screen==='report'?report(s):setup(s))}
