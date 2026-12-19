import {kindLabel,levelLabel,loc,fmt,clip} from './model.js'

export const esc=x=>String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
export function cellRef(r,ref){return loc(r.tables[ref[0]],ref[1],ref[2])}
export function sortedIssues(r){
  const rank={high:0,medium:1,info:2}
  return r.findings.slice().sort((a,b)=>rank[a.level]-rank[b.level]||Number(b.kind==='images')-Number(a.kind==='images')||a.id.localeCompare(b.id))
}
function points(poly,w,h){return poly.map(([x,y])=>[Math.round(x*(w-1)),Math.round(y*(h-1))].join(',')).join(' ')}
function pictureLayer(src,w,h) {
  if(/^#pl-preview-\d+$/.test(src))return '<use href="'+src+'"/>'
  return '<image href="'+esc(src)+'" width="'+w+'" height="'+h+'"/>'
}
export function figureCard(img,src,box,letter,dots=[],color='#ffcf52',show=true){
  const w=img.w,h=img.h
  const coords=points(box,w,h),width=Math.max(w,h)/175
  const markers=dots.map(([x,y])=>'<circle cx="'+(x*w)+'" cy="'+(y*h)+'" r="'+width*.8+'" fill="'+color+'" stroke="#082835" stroke-width="'+width*.24+'"/>').join('')
  return '<figure class="pl-frame"><div class="pl-visual"><svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+esc(img.name)+'" viewBox="0 0 '+w+' '+h+'">'+pictureLayer(src,w,h)+
    (show?'<polygon fill="none" stroke="#072231" stroke-width="'+width*1.65+'" points="'+coords+'"/><polygon points="'+coords+'" stroke="'+color+'" fill="none" stroke-width="'+width+'"/>'+markers:'')+
    '</svg></div><figcaption><b>'+letter+'</b> '+esc(img.name)+' · '+img.width+' × '+img.height+'</figcaption></figure>'
}
export function imagePair(r,data,urls,show=true){
  const a=r.images[data.source],b=r.images[data.target]
  const dots=data.anchors||[]
  return '<div class="pl-pair">'+figureCard(a,urls[a.id],data.areaA,'A',dots.map(x=>x.slice(0,2)),'#ffd54a',show)+figureCard(b,urls[b.id],data.areaB,'B',dots.map(x=>x.slice(2,4)),'#54dcff',show)+'</div>'
}
export function markCard(img,url,markers){
  const m=markers.map(([x,y],i)=>'<circle cx="'+x*img.w+'" cy="'+y*img.h+'" r="'+Math.max(6,img.w/70)+'" fill="'+(i?'#ca4c2c':'#175ebe')+'" stroke="#fff" stroke-width="2"/><text x="'+x*img.w+'" y="'+y*img.h+'" fill="#fff" font-size="'+Math.max(10,img.w/54)+'" font-weight="700" text-anchor="middle" dominant-baseline="central">'+(i+1)+'</text>').join('')
  return '<svg xmlns="http://www.w3.org/2000/svg" class="marker-svg" role="img" aria-label="双点读图" viewBox="0 0 '+img.w+' '+img.h+'">'+pictureLayer(url,img.w,img.h)+m+'</svg>'
}
export function csvField(raw){
  let text=String(raw??'')
  if(/^\s*[=+\-@＝＋－＠]/u.test(text)||/^[\r\t\n]/.test(text))text="'"+text
  return '"'+text.replaceAll('"','""')+'"'
}
export function exportCsv(r){
  const rows=[['编号','优先级','类别','检查规则','复核项','位置','证据','核对建议','复核状态','备注']]
  for(const x of sortedIssues(r))rows.push([x.id,levelLabel[x.level],kindLabel[x.kind],x.code,x.title,x.locations.join(' | '),x.detail,x.advice,x.status,x.note])
  return '\uFEFF'+rows.map(row=>row.map(csvField).join(',')).join('\r\n')
}
export function exportJson(r) {
  return JSON.stringify(r,(key,val)=>key==='preview'?undefined:val,2)
}
export const blobUrlData=b=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(b)})
export function saveFile(data,name,type){
  const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}))
  const a=document.createElement('a')
  a.href=url;a.download=name;a.rel='noopener';document.body.appendChild(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
export function statusCounts(r) {
  return {
    high:r.findings.filter(x=>x.level==='high').length,
    todo:r.findings.filter(x=>x.status==='待复核'||x.status==='待补证据').length,
    done:r.findings.filter(x=>x.status==='已确认问题'||x.status==='可解释').length
  }
}
export const tableHtml=(names,rows)=>'<div class="pl-table-scroll"><table><thead><tr>'+names.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'

export function fileTable(r){
  return tableHtml(['来源文件','状态','工作表 / 表格','图片','文本段','SHA-256 前 12 位'],r.files.map(f=>[f.name,f.status,f.tables,f.images,f.paragraphs,(f.sha256||'—').slice(0,12)]))
}
export function coverage(r) {
  return '共选 '+r.files.length+' 份文件，检查 '+r.tables.length+' 个表格、'+r.stats.numeric+' 个数字、'+r.images.length+' 幅图、'+r.stats.documents+' 份文稿。图间比对 '+r.stats.pairs+' / '+r.stats.planned+' 对，图内核查 '+r.stats.intra+' 幅。识别方向表述 '+r.claims.length+' 条，其中 '+r.stats.checked+' 条有唯一匹配的表格均值。'
}
export const notice='结果仅供作者核对。重复现象可能来自共享对照、标准梯度或排版副本。未提示的部分仍可能存在问题。'
export function warningsHtml(r){
  return r.warnings.length?'<ul class="pl-warnings">'+r.warnings.map(w=>'<li><strong>'+esc(w.where)+'</strong> · '+esc(w.message)+'</li>').join('')+'</ul>':'<p>未记录额外读取提示。</p>'
}
export function plotCheckTable(r) {
  return tableHtml(['图号','证据来源','核对结果','文字','数据或读图记录'],r.checks.map(c=>[c.fig,c.type,c.result,c.text,c.detail]))
}
export function limitsText(r) {
  const s=r.options
  const filter=s.filterAnnotations===false?'已关闭标注过滤。':
    '已开启坐标轴、文字和图例过滤。有 '+(r.stats.filteredLayouts||0)+' 次比对仅检出疑似标注或布局匹配，未列入清单。若图片主要由细线或色块组成，可关闭过滤后复查。'
  return '显著性提示按 P < '+(s.alpha||.05)+'。'+(s.includeMeta?'编号和时间列参与规律检查。':'自动识别的编号和时间列仅计数。')+(s.mirrors===false?'未查镜像。':'已开启镜像比对。')+(s.self===false?'未查图内重复。':'已开启图内重复检查。')+(s.fine===false?'未开启小块精查。':'已开启小块精查。')+'图像分析长边上限 '+r.limits.imageEdge+' 像素。'+(r.images.length?filter:'')
}

function studyTable({study:s}){
  if(!s)return ''
  const status={hit:'正确定位',miss:'漏检',wrong:'位置不符'}
  if(!s.targets.length){
    return '<h2>图片专项演示 · 仅共用图例</h2><p>两张独立的合成条带图共用标号与图例。A 图内、B 图内、A 与 B 三项均未预设数据复制。复核清单对应'+(s.mode==='on'?'开启':'关闭')+'标注过滤的结果。</p>'+
      tableHtml(['标注过滤','无复制对照误报'],['on','off'].map(id=>[id==='on'?'开启':'关闭',s[id].complete?s[id].falseAlerts+'/3':'未完成']))
  }
  const t=s.targets[0]
  const category={blot:'Western blot 条带',sparse:'稀疏荧光',faint:'低对比度'}
  return '<h2>图片专项演示 · '+esc(category[s.type])+'</h2><p>同一组人工合成图片。A 至 B 旋转 '+esc(t.angle)+'°，缩放 '+esc(t.scale)+' 倍。C 图内为平移复制。另有 4 项未预设复制。下方复核清单对应'+(s.mode==='on'?'开启':'关闭')+'标注过滤的结果。</p>'+
    tableHtml(['标注过滤','跨图 A → B','图内 C','其余 4 项误报'],['on','off'].map(id=>{
      const v=s[id],label=id==='on'?'开启':'关闭'
      return v.complete?[label,...v.tests.map(x=>status[x.status]),v.falseAlerts+'/4']:[label,'未完成','未完成','—']
    }))
}
export async function exportHtml(r) {
  const urls={}, required=new Set()
  for(const item of r.findings)if(item.kind==='images'){required.add(item.data.source);required.add(item.data.target)}
  for(const check of r.checks)if(check.mark)required.add(check.mark.image)
  // Store every used preview once even when many images overlap.
  const defs=[]
  for(const id of required) {
    const img=r.images[id],src=await blobUrlData(img.preview)
    urls[id]='#pl-preview-'+id
    defs.push('<image id="pl-preview-'+id+'" width="'+img.w+'" height="'+img.h+'" href="'+esc(src)+'"/>')
  }
  const assets=defs.length?'<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:0;height:0;position:absolute"><defs>'+defs.join('')+'</defs></svg>':''
  const cards=sortedIssues(r).map(x=>{
    const picture=x.kind==='images'?imagePair(r,x.data,urls):''
    return '<article><header><b class="'+x.level+'">'+levelLabel[x.level]+'</b>　'+kindLabel[x.kind]+' · '+x.id+'　'+esc(x.status)+'</header><h3>'+esc(x.title)+'</h3>'+
      '<div class="loc">'+x.locations.map(esc).join('<br>')+'</div>'+picture+'<p>'+esc(x.detail)+'</p><p class="hint">'+esc(x.advice)+'</p>'+
      (x.note?'<blockquote>复核备注　'+esc(x.note)+'</blockquote>':'')+'</article>'
  }).join('')
  const marked=r.checks.filter(x=>x.mark).map(x=>'<article><h3>图 '+esc(x.fig)+' · 人工读图 · '+esc(x.result)+'</h3><p>'+esc(x.text)+'</p>'+markCard(r.images[x.mark.image],urls[x.mark.image],x.mark.points)+'<p>'+esc(x.detail)+'</p></article>').join('')
  const counts=statusCounts(r)
  const date=new Date(r.createdAt).toLocaleString('zh-CN',{hour12:false})
  const refs=tableHtml(['图号','正文位置','匹配情况','文字片段'],r.references.map(a=>[a.fig,a.where,a.link,a.text]))
  const css='*{box-sizing:border-box}body{max-width:1000px;margin:auto;padding:40px 5%;background:#f5f9ff;color:#182e4d;font:15px/1.65 system-ui,"Microsoft YaHei",sans-serif;overflow-wrap:anywhere}h1{font-size:29px;margin:4px 0}h2{font-size:20px;border-bottom:1px solid #c4daf6;color:#174879;padding-bottom:9px;margin:32px 0 16px}h3{font-size:18px;margin:6px 0}header,small,.hint,figcaption{color:#4b658a}article,blockquote{background:#fff;padding:19px;border:1px solid #d6e4f4;border-radius:14px;margin:0 0 15px;break-inside:avoid}blockquote{white-space:pre-line;margin:4px 0;background:#f3f8ff}p{margin:7px 0}.high{color:#a53224}.medium{color:#875507}.info,.loc{color:#1457aa}.loc{font-size:13px}.pl-pair{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:15px 0}figure{margin:0;min-width:0}svg{display:block;width:100%;max-height:310px}figcaption{font-size:12px}table{border-collapse:collapse;font-size:13px;width:100%}td,th{text-align:left;vertical-align:top;border-bottom:1px solid #dce8f6;padding:7px 6px}th{background:#eaf3ff}thead{display:table-header-group}tr{break-inside:avoid}.pl-warnings{color:#7a5205}footer{margin:30px 0;color:#3c587b}@media print{body{padding:0;font-size:11pt}article{padding:10px}body{background:white}h2{break-after:avoid}}'
  return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; base-uri \'none\';form-action \'none\'"><title>论文自查报告 · 论文核查助手</title><style>'+css+'</style><body>'+assets+
    '<small style="color:#1b5cad;font-weight:600">论文核查助手　·　v'+esc(r.version)+'　·　'+esc(date)+'</small><h1>论文自查报告</h1><p>'+coverage(r)+'</p><p>'+notice+'</p>'+
    studyTable(r)+'<h2>检查范围</h2>'+fileTable(r)+'<p>'+limitsText(r)+'</p>'+warningsHtml(r)+
    '<h2>复核清单　'+r.findings.length+' 项</h2><p>优先复核 '+counts.high+' 项　·　已处理 '+counts.done+' 项　·　待处理 '+counts.todo+' 项</p>'+
    (cards||'<p>已检查的范围内未触发当前规则。</p>')+
    (r.references.length?'<h2>正文引用</h2>'+refs:'')+
    (r.checks.length?'<h2>方向与证据</h2>'+plotCheckTable(r)+marked:'')+
    (r.claims.some(c=>!c.observation)?'<h2>未自动关联表格的表述</h2>'+tableHtml(['图号','位置','待核对原句'],r.claims.filter(x=>!x.observation).map(x=>[x.fig,x.where,x.sentence])):'')+
    '<footer>本报告含文件名、数据片段及可能的图像缩略图。请由作者保管。图框表示局部特征覆盖范围，相关系数不代表重复比例或违规概率。</footer></body></html>'
}
