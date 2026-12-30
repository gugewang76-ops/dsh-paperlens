import {documents} from './documents.js'
import {gallery,studyPanel,answerKey} from './study-view.js'
import {matchMetrics} from './match-display.js'
import {columnSets,boundResult} from './bindings.js'
import {icon,fileIcon,issueIcon} from './icons.js'
import {esc,tableHtml,coverage,statusCounts,notice,imagePair,plotCheckTable,markCard,fileTable,warningsHtml,limitsText,sortedIssues,cellRef} from './evidence.js'
import {kindLabel,levelLabel,statuses,clip,fmt,rootFig,VERSION} from './model.js'
import {parseNumber} from './numbers.js'
import {verifyMarks} from './text.js'
import logo from '../assets/icon.svg'

const byteText=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(1)+' MB'
export const btn=(action,label,symbol='',cls='',extra='')=>`<button type="button" class="pl-btn ${cls}" data-act="${action}" ${extra}>${symbol?icon(symbol,17):''}${label}</button>`
export const options=(pairs,current)=>pairs.map(([key,label])=>`<option value="${esc(key)}" ${String(key)===String(current)?'selected':''}>${esc(label)}</option>`).join('')
const check=(key,value,label)=>`<label class="pl-check"><input type="checkbox" data-opt="${key}" ${value?'checked':''}>${label}</label>`
const stat=(label,value,clazz='')=>`<span class="pl-stat ${clazz}"><b>${value}</b>${label}</span>`
const uploadTypes='.csv,.tsv,.xlsx,.txt,.md,.docx,.pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp,.bmp,.gif'
export function header(s) {
  return `<header class="pl-top">
    <div class="pl-brand">${logo}<div><strong>论文核查助手</strong><span>v${VERSION}</span></div></div>
    <div class="pl-top-actions">
      ${s.report||s.working?'':`<span class="pl-private">${icon('lock',14)}默认本机分析</span>`}
      ${!s.working?btn('citations','参考文献','text','outline'):''}
      ${btn('help','使用说明','info','plain')}
      ${s.report?btn('back','调整文件','back','plain')+btn('export','导出报告','download','primary'):''}
    </div>
  </header>`
}

export function landing(s){
  const files=s.files, n=files.length
  const size=files.reduce((a,b)=>a+b.file.size,0)
  return `<main class="pl-intro">
    <div class="pl-intro-title"><div><h1>投稿前自查</h1><p>核对原始数据、图片和图文结论。引文与原文请进入「参考文献」。</p></div>
    ${!n?'<div class="pl-demo-choices">'+btn('demo','试用演示样例','play','outline')+btn('studies','图片专项演示','figure','outline')+'</div>':''}</div>
    <div class="pl-start-grid">
      <section class="pl-card pl-files">
        <div class="pl-row"><h2><span class="pl-title-icon">${icon('folder',19)}</span>检查材料 ${n?'<small> · '+n+' 份</small>':''}</h2>
        ${n?btn('clear','清空','trash','plain compact'):'<span class="pl-subtle">可一次选择多种格式</span>'}</div>
        <input data-file hidden type="file" multiple accept="${uploadTypes}">
        <input data-folder hidden type="file" multiple webkitdirectory>
        <div class="pl-drop ${n?'small':''}" data-drop>
          ${n?'':`${documents}
          <h2>拖入文件，或从本机选择</h2>
          <p>单个文件最多 80 MiB，合计不超过 300 MiB</p>`}
          <div class="pl-buttons">${btn('files',n?'添加文件':'选择文件',n?'plus':'upload','primary')}${btn('folder','选文件夹','folder')}${btn('paste','粘贴内容','paste')}</div>
        </div>
        ${n?`<div class="pl-list-files">${files.map(({name,file},i)=>`<div class="pl-file">
          <span class="pl-fileicon">${icon(fileIcon(name.split('.').at(-1).toLowerCase()),20)}</span><b title="${esc(name)}">${esc(name)}</b><small>${byteText(file.size)}</small>
          ${btn('remove','', 'close','plain compact','aria-label="移除 '+esc(name)+'" data-index="'+i+'"')}</div>`).join('')}</div>
          <div class="pl-row pl-size"><span>已选 ${n} / 120 份</span><span>${byteText(size)} / 300 MiB</span></div>`:`<div class="pl-types">
          <div>${icon('table')}<b>数据表格</b><span>XLSX、CSV、TSV</span></div>
          <div>${icon('figure')}<b>图片原件</b><span>PNG、JPG、TIFF、WebP、BMP、GIF</span></div>
          <div>${icon('text')}<b>论文文稿</b><span>DOCX、PDF、TXT、Markdown</span></div>
          </div>`}
      </section>
      <section class="pl-card pl-rules"><h2><span class="pl-title-icon">${icon('list',19)}</span>本次检查</h2>
      <div class="pl-strips">
        ${[['data','数据与规律','查找重复数列、周期规律、异常值和可能的错填。'],['layers','图片与局部区域','识别整图和局部重复，支持旋转、缩放与镜像。'],['list','图号与结论','核对正文引用、图注和分组均值，也可在图上标点复核。']].map(([k,t,d])=>`<div><span>${icon(k,21)}</span><div><b>${t}</b><p>${d}</p></div></div>`).join('')}
      </div>
      <details class="pl-opts" ${s.settings?'open':''}><summary>${icon('sliders',16)}检查选项 ${icon('down',15)}</summary>
        ${check('mirrors',s.options.mirrors,'检查镜像图片')}
        ${check('self',s.options.self,'检查同一张图内的重复')}
        ${check('fine',s.options.fine,'精查小块重复（耗时较长）')}
        ${check('filterAnnotations',s.options.filterAnnotations,'过滤坐标轴、文字和图例干扰')}
        ${check('outliers',s.options.outliers,'提示明显偏离同列的读数')}
        ${check('longitudinal',s.options.longitudinal,'允许标识符重复（如随访记录）')}
        ${check('includeMeta',s.options.includeMeta,'编号和时间列也参与规律检查')}
        <label class="pl-row">显著性阈值 α <select data-alpha aria-label="显著性阈值">${options([[.05,'0.05'],[.01,'0.01'],[.001,'0.001'],[.1,'0.10']],s.options.alpha)}</select></label>
      </details>
      ${btn('analyze',n?'开始检查 · '+n+' 份文件':'开始检查','arrow','primary wide',n?'':'disabled')}
      </section>
    </div>
    <div class="pl-guide"><div>${icon('info',18)}<span><b>需要核对结论方向？</b> 表格可使用“图号、组别、数值”三列，图片可命名为“图1A.png”。</span></div>${btn('template','下载示例表格','download','plain compact')}</div>
    <p class="pl-foot">本页仅核查所选材料。参考文献模块的联网服务需单独确认。结果供作者逐项复核。</p>
  </main>`
}

export function progressView(s){
  return `<main class="pl-running pl-card"><div class="pl-brand">${logo}</div><h1>正在检查 ${s.files.length} 份材料</h1>
    <p data-progress aria-live="polite">正在准备本机计算组件…</p><progress></progress>
    <div class="pl-help">图片逐对比对可能需要一些时间。取消后仍会保留选中的文件。</div>
    ${btn('stop','取消检查','close')}</main>`
}
export function reportView(s){
  const r=s.report,{high,todo,done}=statusCounts(r)
  const tabs=[['issues','复核清单',r.findings.length],['values','数字索引',r.stats.distinct],['claims','图文对照',r.references.length],['coverage','文件与范围',r.files.length]]
  return `<main class="pl-result">
    <div class="pl-summary">
      <div><h1>${r.files.every(f=>f.status==='未读取')?'材料未能读取':s.demo?'演示报告':'自查报告'} ${s.demo?'<span class="pl-demo-tag">合成样例</span>':''}</h1>
      <p>${r.files.length} 份文件　·　${r.stats.numeric} 个数值　·　${r.images.length} 幅图　·　${r.stats.pairs} 对图像
      ${r.warnings.length?`<button data-act="scope" class="pl-scope">${icon('alert',14)}${r.warnings.length} 条范围提示</button>`:''}</p></div>
      <div class="pl-metrics">${stat('优先复核',high,'urgent')}${stat('待处理',todo)}${stat('已处理',done,'good')}</div>
    </div>
    ${r.study?studyPanel(r.study):''}
    <nav class="pl-tabs" aria-label="报告分区">${tabs.map(([id,title,count])=>`<button data-act="tab" data-key="${id}" aria-pressed="${id===s.tab}">${title}<span>${count}</span></button>`).join('')}</nav>
    <div class="pl-display">${s.tab==='issues'?issueView(s):s.tab==='values'?numberView(s):s.tab==='claims'?claimView(s):scopeView(s)}</div>
  </main>`
}

export function filteredIssues(s){
  return sortedIssues(s.report).filter(x=>(!s.kind||x.kind===s.kind)&&(!s.status||x.status===s.status||s.status==='high'&&x.level==='high')&&
    (!s.query||[x.title,...x.locations,x.detail,x.note,x.id].join(' ').toLowerCase().includes(s.query.toLowerCase())))
}
const empty=(title,detail)=>`<div class="pl-empty">${icon('info',30)}<h3>${title}</h3><p>${detail}</p></div>`
const filterInput=(key,query,label)=>`<label class="pl-search">${icon('find',16)}<input type="search" aria-label="${label}" placeholder="${label}" value="${esc(query)}" data-filter="${key}"></label>`
const badge=x=>`<span class="pl-badge ${x.level}">${levelLabel[x.level]}</span>`
const itemFilter=s=>`<div class="pl-filters">
  ${filterInput('query',s.query,'搜索标题、位置或证据')}
  <div><select data-select="kind" aria-label="类别">${options([['','全部类别'],...Object.entries(kindLabel)],s.kind)}</select>
  <select data-select="status" aria-label="筛选状态">${options([['','全部状态'],['high','优先复核'],...statuses.map(k=>[k,k])],s.status)}</select></div>
</div>`
export function issueView(s){
  const items=filteredIssues(s)
  if(!items.some(x=>x.id===s.active))s.active=items[0]?.id
  const idx=items.findIndex(x=>x.id===s.active)
  const page=Math.max(0,Math.floor(idx/80)),shown=items.slice(page*80,page*80+80)
  if(!s.report.findings.length)return `<section class="pl-card">${empty(s.report.files.every(x=>x.status==='未读取')?'没有可用的输入':'本次未触发检查规则',notice)}
    <p>${coverage(s.report)}</p>${warningsHtml(s.report)}${btn('scope','查看检查范围','list')}</section>`
  return `<div class="pl-split">
    <aside class="pl-card pl-queue">${itemFilter(s)}
      <div class="pl-items">${shown.map(x=>`<button type="button" class="pl-item ${x.id===s.active?'selected':''}" data-act="issue" data-key="${x.id}" aria-pressed="${x.id===s.active}">
        <div class="pl-row"><span class="pl-item-kind">${icon(issueIcon(x.kind),15)}${kindLabel[x.kind]}</span>${x.status==='待复核'?badge(x):'<span class="pl-badge done">'+x.status+'</span>'}</div>
        <strong>${esc(x.title)}</strong><small>${esc(x.locations.join('　↔　'))}</small></button>`).join('')||'<p class="pl-help">没有匹配项。</p>'}</div>
      ${items.length>80?`<div class="pl-pager">${btn('issuepage','上页','','plain compact','data-page="'+(page-1)+'" '+(page?'':'disabled'))}<small>${page+1} / ${Math.ceil(items.length/80)}</small>${btn('issuepage','下页','','plain compact','data-page="'+(page+1)+'" '+((page+1)*80>=items.length?'disabled':''))}</div>`:''}
    </aside>
    <article class="pl-card pl-review">${idx>=0?detailView(s,items[idx],idx,items.length):empty('没有匹配项','可以更改左侧筛选条件。')+btn('resetfilter','重置筛选')}</article>
  </div>`
}
export function imageView(s,x,big=false){
  const d=x.data,metrics=matchMetrics(d)
  return `<section class="pl-img">
    <div class="pl-pics-top"><div class="pl-modes">${[['side','并排'],['align','叠加'],['diff','差异']].map(([k,v])=>`<button data-act="mode" data-key="${k}" aria-pressed="${k===s.mode}">${v}</button>`).join('')}</div>
      <div class="pl-buttons">${s.mode==='side'?btn('toggleboxes',s.boxes?'隐藏标框':'显示标框','','plain compact'):''}${big?'':btn('expand','放大','expand','plain compact')}</div></div>
    ${s.mode==='side'?imagePair(s.report,d,s.urls,s.boxes):`<div class="pl-aligned"><canvas data-align aria-label="对齐预览"></canvas></div>
      <div class="pl-mixer">${s.mode==='align'?`<label>A <input aria-label="叠加透明度" type="range" min="0" max="100" value="${s.mix}" data-mix> B</label>`:'暗色表示对齐后的像素接近，亮色表示差异。'}<small>依据匹配点对齐，图外区域仅作背景</small></div>`}
    ${(!big&&d.points)?`<div class="pl-tags"><span>${metrics.countLabel}</span><span>${d.mirror?'镜像 · ':''}${Number(d.angle.toFixed(1))}°</span><span>宽度 × ${fmt(d.originalScale,3)}</span><span>${metrics.correlationLabel}</span></div>`:''}
  </section>`
}
function detailView(s,x,idx,total) {
  const image=x.kind==='images',related=x.data?.fig
  return `<div class="pl-row"><div class="pl-code">${badge(x)}<span>${x.id}</span></div>
    <div class="pl-steps">${btn('prev','', 'back','plain compact','aria-label="上一条" '+(!idx?'disabled':''))}<span>${idx+1} / ${total}</span>${btn('next','','arrow','plain compact','aria-label="下一条" '+(idx===total-1?'disabled':''))}</div></div>
    <h2>${esc(x.title)}</h2>
    ${image?imageView(s,x):`<div class="pl-locs">${x.locations.map(l=>'<span>'+esc(l)+'</span>').join('')}</div>`}
    <div class="pl-proof"><p>${esc(x.detail)}</p><p class="pl-advice">${icon('info',16)}<span>${esc(x.advice)}</span></p></div>
    ${related?btn('seeclaim','图 '+esc(related)+' · 查看图文对照','figure','outline compact','data-key="'+esc(related)+'"'):''}
    <section class="pl-record">
      <div class="pl-row"><h3>复核记录</h3><small>导出后可保存</small></div>
      <div class="pl-status">${statuses.map(k=>`<button data-act="setstatus" data-key="${k}" aria-pressed="${x.status===k}">${x.status===k?icon('check',14):''}${k}</button>`).join('')}</div>
      <textarea data-note aria-label="复核备注" maxlength="1500" placeholder="补充原始记录、核对结果或需要追问的问题…" rows="2">${esc(x.note)}</textarea>
    </section>`
}
export function numberView(s) {
  const r=s.report
  if(!r.numbers.length)return '<section class="pl-card">'+empty('暂无可索引的数值','选择 CSV、TSV、XLSX、Word 表格或粘贴数据后重新检查。')+'</section>'
  const key=parseNumber(s.numericQuery)?.key||s.numericQuery.trim()
  const all=r.numbers.filter(x=>(!key||x.key===key||!s.exact&&x.key.includes(key))&&(!s.onlyRepeat||x.n>1))
  const size=30,total=Math.ceil(all.length/size)
  s.numPage=Math.min(s.numPage,Math.max(0,total-1))
  const results=all.slice(s.numPage*size,(s.numPage+1)*size)
  return `<section class="pl-card pl-sheet">
    <h2>数字索引</h2><p class="pl-help">共 ${r.stats.numeric} 个数值，${r.stats.distinct} 个不同值，其中 ${r.stats.repeat} 个值出现多次。${r.stats.excluded} 个编号或时间数据仅计数。10% 与 0.1 按相同数值归类。</p>
    <div class="pl-toolbar">${filterInput('numericQuery',s.numericQuery,'输入数字，如 1.2345 或 10%')}${check('exact',s.exact,'精确匹配')}${check('onlyRepeat',s.onlyRepeat,'仅看重复')}</div>
    <div class="pl-pager">${btn('numprev','上一页','back','compact plain',s.numPage?'':'disabled')}<small>共 ${all.length} 项　${total?s.numPage+1:0} / ${total} 页</small>${btn('numnext','下一页','arrow','compact plain',s.numPage+1<total?'':'disabled')}</div>
    <div class="pl-table-scroll"><table><thead><tr><th>归一化值</th><th>总次数</th><th>测量列次数</th><th>原始位置</th></tr></thead><tbody>${results.map((x,i)=>`<tr>
    <td><b>${esc(x.key)}</b></td><td>${x.n}</td><td>${x.n-x.excluded}</td><td>${x.refs.slice(0,2).map(ref=>esc(cellRef(r,ref))).join('<br>')} ${x.n>2?btn('allrefs','全部 '+x.n+' 处','','plain compact','data-key="'+esc(x.key)+'"'):''}</td></tr>`).join('')}</tbody></table></div>
    ${!all.length?'<p>没有匹配的数值，可更改输入或取消筛选。</p>':''}
    <h3>列统计</h3>${tableHtml(['表格','位置','字段','数量','不同值','均值','中位数','范围','缺失'],r.tables.flatMap(t=>t.summary.map(a=>[t.name,a.column,a.header,a.n,a.unique,fmt(a.mean,7),fmt(a.median,7),fmt(a.min,7)+' 至 '+fmt(a.max,7),a.missing])))}
  </section>`
}

export function selectedImage(s,claim) {
  const images=s.report.images
  return images.find(x=>x.id===s.chart) || images.find(x=>x.fig===claim?.fig) ||
    images.find(x=>x.fig&&rootFig(x.fig)===rootFig(claim?.fig||'')) || images[0]
}
export function markedResult(s) {
  const claim=s.report.claims[s.claim]
  if(!claim||s.marks.length!==2)return
  const image=selectedImage(s,claim)
  const res=verifyMarks(claim,s.marks,s.axis,s.reverse,s.axis==='right'?image.w:image.h)
  const labels=[claim.a||'所述组',claim.b||'参照组']
  const detail=(s.assisted?'柱形候选经作者选择 · ':'手动定位 · ')+image.name+' · '+(s.axis==='up'?'纵轴':'横轴')+(s.reverse?'（反向）':'')+'。标记 1 为'+labels[0]+'，标记 2 为'+labels[1]+'。按增大方向，两点相差 '+Number(res.difference.toFixed(1))+' 个预览像素。'
  return {type:'作者标点',fig:claim.fig,where:claim.where,text:claim.sentence,detail,result:res.result,claim:s.claim,mark:{...res,image:image.id}}
}
function columnBinding(s,c){
  const sets=columnSets(s.report)
  if(!sets.length)return ''
  if(!s.binding)return btn('bind','手动指定两列','table','outline compact')
  const t=sets.find(v=>String(v.id)===s.bindTable)||sets[0], record=boundResult(s)
  const items=[['','选择一列'],...t.columns.map(v=>[v.column,v.column+' · '+v.header+'　n='+v.n])]
  return `<div class="pl-binding">
    <div class="pl-row"><strong>手动指定两列</strong>${btn('bind','收起','','plain compact')}</div>
    <p>仅用于每组各占一整列的表格。确认两列同单位、同时间点，已排除总计行。</p>
    <label>选择表格<select data-select="bindTable">${options(sets.map(t=>[t.id,t.name]),t.id)}</select></label>
    <label>${esc(c.a||'所述组')}<select data-select="bindA">${options(items,s.bindA)}</select></label>
    <label>${esc(c.b||'参照组')}<select data-select="bindB">${options(items,s.bindB)}</select></label>
    ${record?`<p>${esc(record.detail)}</p><div class="pl-row"><span class="pl-verdict ${record.result!=='同向'?'high':''}">${record.result==='相等'?'两列均值相等':'与文字'+record.result}</span>${btn('keepcolumns','记录列核对','check','primary compact')}</div>`:s.bindA&&s.bindA===s.bindB?'<p class="pl-warn">请选择不同的两列。</p>':''}
  </div>`
}
export function claimView(s){
  const r=s.report,c=r.claims[s.claim],img=selectedImage(s,c),marked=markedResult(s)
  return `<section class="pl-card pl-sheet">
    <h2>正文、图注与分组</h2>
    <p class="pl-help">识别 ${r.references.length} 处图号引用、${r.figures.length} 处图注。${r.claims.length} 条方向表述中，${r.stats.checked} 条与唯一分组均值完成比对。多指标、时间点和校正模型请人工核实。</p>
    ${c?`<label class="pl-claim-choice">选择待核对的表述<select data-select="claim" aria-label="待核对的表述">${options(r.claims.map((x,i)=>[i,(x.caption?'图注':'正文')+' · 图 '+x.fig+'　'+clip(x.sentence,95)]),s.claim)}</select></label>
      <div class="pl-claim-grid"><div>
      <div class="pl-callout"><small>${esc(c.where)}</small><h3>${esc(c.sentence)}</h3><p>${c.a?esc(c.a)+' 相比 '+esc(c.b)+'，':''}文字方向为${c.sign===1?'升高':'降低'}。</p></div>
      <h3>表格证据</h3><p class="pl-verdict ${c.verification==='反向'?'high':''}">${esc(c.verification)}</p>
      <p>${esc(c.observation||'请检查图号与组名，或使用原图手动复核。')}</p>
      ${columnBinding(s,c)}
      <h3>匹配图注</h3><p>${esc(r.figures.find(x=>x.source===c.source&&x.fig===c.fig)?.text||r.figures.find(x=>x.source===c.source&&x.fig===rootFig(c.fig))?.text||'未识别对应图注')}</p>
      ${!img?'<p class="pl-help">如需直接读图，请补充结果图。</p>':''}
      </div>
      ${img?`<div class="pl-plot"><div class="pl-row"><h3>双点读图</h3>${btn('undo','重新标点','','plain compact')}</div>
        <select data-select="chart" aria-label="选择结果图">${options(r.images.map(x=>[x.id,x.name]),img.id)}</select>
        ${img.fig===c.fig?'':'<p class="pl-warn">未精确匹配图名。先确认所选图与正文相符。</p>'}
        <p class="pl-help">仅限同一坐标轴。依次点击 <b>1 · ${esc(c.a||'所述组')}</b> 和 <b>2 · ${esc(c.b||'参照组')}</b> 的柱顶或数据点，请避开误差线。</p>
        ${img.bars?`<div class="pl-assist"><small>检测到两个候选柱形。${img.bars.axis==='up'?'左侧':'上方'}对应哪一组？选定后请核对标点。</small>
        <div class="pl-buttons">${btn('autopoints',esc(c.a||'所述组'),'','compact','data-key="first"')}${btn('autopoints',esc(c.b||'参照组'),'','compact','data-key="second"')}</div></div>`:''}
        <div class="pl-stage" data-mark>${markCard(img,s.urls[img.id],s.marks)}</div>
        <div class="pl-row"><select aria-label="坐标轴方向" data-select="axis">${options([['up','纵轴 · 向上增大'],['right','横轴 · 向右增大']],s.axis)}</select>${check('reverse',s.reverse,'反向轴')}</div>
        ${marked?`<div class="pl-row"><span class="pl-verdict ${marked.result==='反向'?'high':''}">${marked.result==='过于接近'?'两点过近，无法判断':'与文字'+marked.result}</span>${btn('keepmark','记录结果','check','primary compact')}</div>`:`<p class="pl-help">已标记 ${s.marks.length} / 2 点。仅比较方向，不据此计算数值。</p>`}
      </div>`:''}</div>`:empty('暂无可自动判断方向的句子','请在中英文稿件中注明图号、组名与比较方向。例如“处理组高于对照组（图1A）”。')}
    ${r.checks.length?'<h3>核对记录</h3>'+plotCheckTable(r):''}
    ${r.references.length?'<h3>图号引用</h3>'+tableHtml(['图号','位置','对应情况','正文片段'],r.references.map(x=>[x.fig,x.where,x.link,x.text])):''}
    ${r.figures.length?'<h3>图注</h3>'+tableHtml(['图号','位置','文字片段'],r.figures.map(x=>[x.fig,x.where,x.text])):''}
  </section>`
}
function scopeView(s){
  const r=s.report
  return `<section class="pl-card pl-sheet"><h2>核查范围与读取记录</h2><p>${coverage(r)}</p><p class="pl-help">${limitsText(r)} ${notice}</p>
    <h3>读取提示 · ${r.warnings.length}</h3>${warningsHtml(r)}
    <h3>输入文件</h3>${fileTable(r)}
    ${r.tables.length?'<h3>表格范围</h3>'+tableHtml(['表格','行数','列数','数字','首行作表头','仅计数的列'],r.tables.map(t=>[t.name,t.rows,t.width,t.n,t.hasHeader?'是':'否',t.excluded.join('、')||'无'])):''}
    ${r.images.length?'<h3>图片来源</h3>'+tableHtml(['图片','来源','原始尺寸','分析尺寸','特征点','图内比对','关联图号'],r.images.map(x=>[x.name,x.source,x.width+' × '+x.height,x.w+' × '+x.h,x.enhancedFeatures?x.features+'（增强检索）':x.features,x.intraChecked==null?'未开启':x.intraChecked?'已执行':'未完成',x.fig||'—'])):''}
    <h3>判读时请留意</h3><p class="pl-help">稀疏纹理、极小裁片、低清晰度、遮挡或大幅形变可能漏检。规则不检查外部论文库，不会自动判断不端，也不执行表格公式或宏。PDF 仅提取可读文本与部分位图，扫描件不做文字识别。对照原图或原始数值确认后再修改稿件。</p>
    <small>论文核查助手 v${VERSION} · ${esc(new Date(r.createdAt).toLocaleString('zh-CN'))} · 用时 ${(r.elapsedMs/1000).toFixed(1)} 秒</small>
    </section>`
}
export function modal(s){
  let content='',title='',wide=false
  switch(s.modal){
  case 'studies':
    title='图片专项演示'
    content=gallery()
    break
  case 'truth':
    title=s.report.study.type==='legend'?'共用图例对照':'预设复制区域'
    wide=true
    content=answerKey(s)
    break
  case 'help':
    title='怎样核对一篇论文'
    content=`<h3>1　选择一份稿件和配套材料</h3><p>可多选 PDF、DOCX、TXT、MD、XLSX、CSV、TSV 与常用位图。只读取你本次选择的文件。支持 120 份输入、64 幅图、25 万个表格位置、100 页 PDF。仅分析首个 GIF 帧。高位深 TIFF 按显示图比对。</p>
      <h3>2　把证据连起来</h3><p>正文示例为“处理组信号高于对照组（图 1A）”。图注另起一段，如“图 1A. 信号强度”。图片命名为“图1A.png”。表格使用以下结构，也可把组名作为列标题。</p>
      ${tableHtml(['图号','组别','信号'],[['1A','对照组','10.2'],['1A','处理组','6.3']])}
      <p>每行填一个观测值。多项结果可另加“指标”列。自动比较使用原始列的算术均值，双点读图则由你指定两组的位置。</p>
      <h3>3　复核并导出</h3><p>默认过滤疑似坐标轴、文字和图例的匹配。细线、色块或稀疏信号可能被一并过滤，可在「检查选项」关闭后复查。局部匹配框是估计范围。叠加图和差异图供核对，图像相关系数不能解释为重复面积。关闭页面、刷新或清空会丢失当前记录，请先导出。报告可能含研究数据，请妥善保管。</p>
      ${btn('template','下载示例表格','download','outline')}<p class="pl-help">版本 ${VERSION} · 不向模型发送所选文件，不自动写回原件。</p>`
    break
  case 'export':
    title='保存本次复核'
    content=`<p class="pl-help">将保存在浏览器下载位置。导出文件可能含敏感信息，请先核对分享范围。</p>
      ${[['html','图文报告','证据截图、提示与复核记录，可打开打印。'],['csv','复核清单','逐项记录，方便在 Excel 中分派与跟进。'],['json','结构化数据','含数值索引、位置、文件摘要及备注，不含图片。']].map(([k,t,d])=>`<button data-act="download" data-key="${k}" class="pl-export"><b>${t} · ${k.toUpperCase()}</b><span>${d}</span>${icon('download')}</button>`).join('')}`
    break
  case 'paste':
    title='粘贴内容'
    content=`<select data-pastetype aria-label="粘贴类型"><option value="tsv">从 Excel 复制的表格</option><option value="csv">CSV 数据</option><option value="txt">论文正文或数字列表</option></select><textarea data-pasted maxlength="1800000" rows="10" placeholder="在此粘贴…"></textarea>${btn('addpaste','添加到材料','plus','primary')}`
    break
  case 'clear':case 'back':
    title=s.modal==='back'?'返回材料列表？':'清空本次材料？'
    content=`<p>${s.modal==='back'?'会关闭本次报告和备注。试用样例会一并移除，自己的文件将保留在列表中。':'本次选择和记录将从页面中清除，原始文件不受影响。'}${s.report?'如需保留记录，请先导出。':''}</p><div class="pl-buttons">${btn('dismiss','取消')}${btn('confirm',s.modal==='back'?'返回材料列表':'确认清空','','primary')}</div>`
    break
  case 'expand':
    title=esc(s.report.findings.find(x=>x.id===s.active).title);wide=true
    content=imageView(s,s.report.findings.find(x=>x.id===s.active),true)
    break
  case 'allrefs':{
    const x=s.report.numbers.find(n=>n.key===s.numKey),page=s.refPage
    title='数值 '+esc(x.key)+' 的位置'
    content=`<div class="pl-pager">${btn('refprev','上一页','','compact',page?'':'disabled')}<small>${page+1} / ${Math.ceil(x.n/100)} 页 · ${x.n} 处</small>${btn('refnext','下一页','','compact',(page+1)*100<x.n?'':'disabled')}</div>`+tableHtml(['原始位置','列标题'],x.refs.slice(page*100,page*100+100).map(v=>[cellRef(s.report,v),s.report.tables[v[0]].headers[v[2]]]))
    break
  }}
  return `<dialog class="pl-dialog ${wide?'big':''}" aria-labelledby="pl-modal-title"><header class="pl-row"><h2 id="pl-modal-title">${title}</h2>${btn('dismiss','','close','plain compact','aria-label="关闭"')}</header><div class="pl-dialog-body">${content}</div></dialog>`
}
