export const VERSION = '0.1.11'
export const LIMIT = Object.freeze({
  files: 120, fileBytes: 80 * 1024 ** 2, totalBytes: 300 * 1024 ** 2,
  zipEntries: 3000, unzipped: 140 * 1024 ** 2, xml: 36 * 1024 ** 2,
  rows: 50000, cols: 512, cells: 250000, sheets: 80, textLength: 1800000,
  pdfPages: 100, images: 64, pixels: 48000000, imageEdge: 1200,
  maxFindings: 4000, perRule: 350
})
export const kindLabel = {numbers:'表格数据',images:'图片比对',text:'图文核查',quality:'完整性'}
export const levelLabel = {high:'优先复核',medium:'建议核对',info:'提示'}
export const statuses = ['待复核','已确认问题','可解释','待补证据']

export function newReport(options = {}) {
  return {version:VERSION,createdAt:new Date().toISOString(),options,files:[],warnings:[],findings:[],
    tables:[],images:[],figures:[],references:[],claims:[],groups:[],checks:[],numbers:[],
    stats:{cells:0,numeric:0,excluded:0,distinct:0,repeat:0,pairs:0,planned:0,intra:0,filteredLayouts:0,
      documents:0,statements:0,checked:0,omitted:0},limits:LIMIT}
}
export function warn(r,where,message) {
  if (!r.warnings.some(w=>w.where===where && w.message===message)) {
    if(r.warnings.length<500) r.warnings.push({where,message})
    else if (r.warnings.length===500) r.warnings.push({where:'范围',message:'其余读取提示已折叠，请缩小文件批次。'})
  }
}
const counts = new WeakMap()
export function add(r,kind,code,level,title,locations,detail,advice,data) {
  if(!counts.has(r)) counts.set(r,new Map())
  const m=counts.get(r), n=m.get(code)||0
  // A large spreadsheet should not crowd out all figure or manuscript evidence.
  if (n>= (kind==='images'?2100:LIMIT.perRule) || (kind!=='images' && r.findings.length>=LIMIT.maxFindings)) {
    r.stats.omitted++
    warn(r,'报告容量','部分同类提示达到显示上限，已省略 '+code+' 的后续提示。分批检查可查看余项。')
    return
  }
  m.set(code,n+1)
  const serial=(m.get('$id')||0)+1
  m.set('$id',serial)
  const item={id:'PL-'+String(Math.max(serial,Number(r.findings.at(-1)?.id?.slice(3)||0)+1)).padStart(4,'0'),kind,code,level,title,locations,detail,advice,
    ...(data?{data}:{}),status:statuses[0],note:''}
  r.findings.push(item)
  return item
}
export function colName(index) {
  let s=''
  for(let i=index+1;i>0;i=Math.floor((i-1)/26)) s=String.fromCharCode((i-1)%26+65)+s
  return s
}
export function loc(t,row,c) { return t.name+' · '+colName(c)+(row+1) }
export function span(t,a,b,c) {return loc(t,a,c)+(a===b?'':'–'+colName(c)+(b+1))}
export const clip=(s,n=90)=>String(s??'').length>n?String(s).slice(0,n)+'…':String(s??'')
export const fmt=(x,places=5)=>Number.isFinite(x)?String(Number(x.toPrecision(places))):'—'
export function normalized(s) {return String(s??'').normalize('NFKC').replace(/[−–﹣]/g,'-').trim()}
export function baseName(path) {return path.split(/[\\/]/).pop()}
export async function sha(data) {
  const digest = await crypto.subtle.digest('SHA-256',data)
  return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')
}
export function sane(condition,msg) {if(!condition) throw new Error(msg)}
export const errorText=e=>clip(e?.message||e||'无法识别的内容',250)

export function figureId(value) {
  const v=normalized(value).toUpperCase().replace(/^(?:附图|补充图|SUPPLEMENTARY\s+FIG(?:URE)?\.?)\s*S?/,'S').replace(/^(?:FIG(?:URE)?\.?|图)\s*/,'').replace(/\s+/g,'')
  const m=/^(S?)(\d{1,5})[.(-]?([A-Z]?)\)?$/.exec(v)
  return m?m[1]+Number(m[2])+m[3]:''
}
export function imageFig(name) {
  const file=baseName(name).replace(/\.[^.]+$/,'')
  const m=/(?:^|[\s_.-])((?:supplementary\s+)?fig(?:ure)?\.?|图|附图|补充图)[\s_.-]*(s?\d{1,5}(?:[_. -]?[a-z](?![a-z]))?)/i.exec(file)
  return m?figureId(m[1]+m[2].replace(/[_. -]/g,'')):''
}
export function rootFig(id){return id.replace(/(\d)[A-Z]$/,'$1')}
export const labelKey=t=>normalized(t).toLowerCase().replace(/[\s_.-]+/g,'')
