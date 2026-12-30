import {Unzip,UnzipInflate} from 'fflate'
import {SaxesParser} from 'saxes'
import {LIMIT,add,warn,clip,sane,loc} from './model.js'

// Only inflate parts that the scanner understands. Ignore all external links,
// macros, embedded executables, absolute paths and parent paths.
const officePart=/^(?:xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml|sharedStrings\.xml|styles\.xml)|word\/(?:document\.xml|_rels\/document\.xml\.rels)|(?:word|xl)\/media\/[^/]+\.(?:png|jpg|jpeg|webp|bmp|tiff?|gif))$/i
export function readArchive(bytes,textOnly=false) {
  const files=new Map()
  let items=0,total=0,expected=0
  const unzip=new Unzip(entry=>{
    sane(++items<=LIMIT.zipEntries,'压缩包中的文件数量超过上限。')
    if(textOnly&&entry.name!=='word/document.xml')return
    if(!officePart.test(entry.name)||entry.name.includes('..')||entry.name.includes('\\'))return
    const cap=/\.xml(?:\.rels)?$/i.test(entry.name)?LIMIT.xml:LIMIT.fileBytes
    sane(!files.has(entry.name),'重复的 Office 文件条目。')
    sane(entry.originalSize===undefined||entry.originalSize<=cap,'单个文档部件过大。')
    expected+=entry.originalSize||0
    sane(expected<=LIMIT.unzipped,'文档解压后超过内存上限。')
    let n=0
    const parts=[]
    entry.ondata=(err,data,last)=>{
      if(err)throw err
      n+=data.length;total+=data.length
      sane(n<=cap&&total<=LIMIT.unzipped,'文档展开尺寸超出限额。')
      parts.push(data.slice())
      if(last){
        const buf=new Uint8Array(n)
        let offset=0
        for(const part of parts){buf.set(part,offset);offset+=part.length}
        files.set(entry.name,buf);parts.length=0
      }
    }
    entry.start()
  })
  unzip.register(UnzipInflate)
  for(let offset=0;offset<bytes.length;offset+=16384)unzip.push(bytes.subarray(offset,offset+16384),offset+16384>=bytes.length)
  return files
}
export function parseXml(bytes,handlers) {
  sane(bytes,'缺少必要的 Office XML 部件。')
  const encoding=bytes[0]===255?'utf-16le':bytes[0]===254?'utf-16be':'utf-8'
  const src=new TextDecoder(encoding,{fatal:true}).decode(bytes)
  const parser=new SaxesParser()
  const short=name=>name.split(':').at(-1)
  let depth=0,num=0
  parser.on('doctype',()=>{throw new Error('不读取含 DTD 的文档。')})
  parser.on('opentag',tag=>{
    sane(++depth<160&&++num<1800000,'文档 XML 层级或元素过多。')
    handlers.open?.(short(tag.name),tag.attributes)
  })
  parser.on('closetag',tag=>{depth--;handlers.close?.(short(tag.name))})
  parser.on('text',t=>handlers.text?.(t))
  parser.on('cdata',t=>handlers.text?.(t))
  parser.write(src).close()
}
function relations(files,type) {
  const part=type==='word'?'document':'workbook'
  const b=files.get(type+'/_rels/'+part+'.xml.rels')
  const map=new Map()
  if(b)parseXml(b,{open(tag,a){
    if(tag!=='Relationship'||a.TargetMode==='External'||!a.Target||a.Target.includes('..')||/[:\\]/.test(a.Target))return
    const path=a.Target.startsWith('/')?a.Target.slice(1):type+'/'+a.Target
    if(files.has(path))map.set(a.Id,path)
  }})
  return map
}
function strings(bytes) {
  const result=[]
  if(!bytes)return result
  let text='',inside=false,skip=false
  parseXml(bytes,{
    open(t){if(t==='si')text='';if(t==='rPh')skip=true;if(t==='t')inside=true},
    text(v){if(inside&&!skip)text+=v},
    close(t){if(t==='si')result.push(text);if(t==='t')inside=false;if(t==='rPh')skip=false}
  })
  return result
}
function styles(bytes) {
  const types=[],custom=new Map()
  let xfs=false
  if(bytes)parseXml(bytes,{
    open(t,a){
      if(t==='numFmt')custom.set(Number(a.numFmtId),a.formatCode||'')
      if(t==='cellXfs')xfs=true
      if(t==='xf'&&xfs){
        const id=Number(a.numFmtId),code=(custom.get(id)||'').replace(/"[^"]*"|\\./g,'')
        types.push(id>=14&&id<=22||id>=45&&id<=47||id>=27&&id<=36||id>=50&&id<=58||/[ymdhis]/i.test(code)?'date':id===9||id===10||code.includes('%')?'percent':'')
      }
    },close(t){if(t==='cellXfs')xfs=false}
  })
  return types
}
export function cellIndex(ref) {
  const m=/^([A-Z]{1,4})([1-9]\d{0,6})$/i.exec(ref||'')
  if(!m)return null
  let c=0
  for(const char of m[1].toUpperCase())c=c*26+char.charCodeAt(0)-64
  return [Number(m[2])-1,c-1]
}
function readSheet(bytes,name,r,shared,formats){
  const rows=[]
  let i=-1,j=-1,cell=null,text=false,formulaCount=0,noCache=0,dateCount=0,samples=[],cells=0,hidden=0
  const table={name,rows}
  parseXml(bytes,{
    open(tag,a){
      if(tag==='row'){
        i=a.r?Number(a.r)-1:i+1;j=-1
        sane(Number.isSafeInteger(i)&&i>=0&&i<LIMIT.rows,'行号超出范围。')
        if(a.hidden==='1')hidden++
      }
      if(tag==='c'){
        const ref=cellIndex(a.r)
        if(ref)[i,j]=ref
        else j++
        sane(i>=0&&i<LIMIT.rows&&j<LIMIT.cols&&++cells<=LIMIT.cells,'有效单元格或行列范围过大。')
        cell={kind:a.t,style:formats[+a.s],value:'',formula:false}
      }
      if(cell&&tag==='f')cell.formula=true
      if(cell&&(tag==='v'||tag==='t'))text=true
    },
    text(v){if(cell&&text)cell.value+=v},
    close(tag){
      if(tag==='t'||tag==='v')text=false
      if(tag!=='c'||!cell)return
      const {kind,style,value,formula}=cell
      let x=value
      if(formula){formulaCount++;if(!value){noCache++;if(samples.length<10)samples.push(loc(table,i,j))}}
      if(kind==='e')add(r,'quality','cell-error','high','工作表包含错误值',[loc(table,i,j)],clip(value,90),'核对引用、分母和缺失值。')
      if(kind==='s')x=shared[+value]??''
      else if(kind==='b')x=value==='1'?'TRUE':'FALSE'
      else if((kind==='d'||style==='date')&&value){x='[日期]';dateCount++}
      // Workbook percentage cells store fractions already, e.g. 0.12 for 12%.
      if(x!==''){if(!rows[i])rows[i]=[];rows[i][j]=x}
      cell=null
    }
  })
  if(formulaCount)warn(r,name,'发现 '+formulaCount+' 个公式。仅读取缓存结果，未执行或重算公式。')
  if(noCache)add(r,'quality','uncached-formula','medium','部分公式没有可读的计算结果',samples,noCache+' 个公式结果未计入数字。','请在可信的表格软件中核实并另存为仅数值的表格。')
  if(dateCount)warn(r,name,dateCount+' 个日期格式单元格不作为测量值处理。')
  if(hidden)warn(r,name,'已包含 '+hidden+' 个隐藏行。')
  return table
}
export function workbook(files,name,r) {
  const map=relations(files,'xl'), definitions=[],tables=[]
  const shared=strings(files.get('xl/sharedStrings.xml')),formats=styles(files.get('xl/styles.xml'))
  parseXml(files.get('xl/workbook.xml'),{open(t,a){
    if(t==='sheet')definitions.push({label:a.name,path:map.get(a['r:id']),state:a.state})
  }})
  sane(definitions.length>0,'工作簿没有可见的工作表定义。')
  for(const [i,d] of definitions.entries()){
    if(tables.length>=LIMIT.sheets){warn(r,name,'工作表数量超过上限。');break}
    const title=name+' › '+(d.label||'工作表 '+(i+1))
    if(d.state&&d.state!=='visible')warn(r,title,'已包含隐藏工作表。')
    const path=d.path||(!map.size?'xl/worksheets/sheet'+(i+1)+'.xml':'')
    try{tables.push(readSheet(files.get(path),title,r,shared,formats))}
    catch(e){warn(r,title,'未解析本表。'+clip(e.message,130))}
  }
  const images=[...files.keys()].filter(k=>k.startsWith('xl/media/')).map(path=>({path,name:name+' › '+path.split('/').at(-1)}))
  return {tables,images}
}

export function wordDocument(files,name,r){
  const links=relations(files,'word'), lines=[],images=[],tables=[],used=new Set()
  let para=0,paragraph=null,reading=0,excluded=0,tableDepth=0,rows,row,cell,missing=0,chars=0,prev=[]
  parseXml(files.get('word/document.xml'),{
    open(t,a){
      if(t==='del'||t==='moveFrom')excluded++
      if(excluded)return
      if(t==='tbl'){tableDepth++;if(tableDepth===1)rows=[]}
      if(t==='tr'&&tableDepth===1)row=[]
      if(t==='tc'&&tableDepth===1)cell=[]
      if(t==='p')paragraph={text:'',where:name+' · 第 '+(++para)+' 段',caption:false,embeds:[]}
      if(t==='pStyle'&&paragraph)paragraph.caption=/caption|题注|图注/i.test(a['w:val']||'')
      if(t==='t')reading++
      if((t==='br'||t==='tab')&&paragraph)paragraph.text+=' '
      if(t==='blip'||t==='imagedata'){
        const path=links.get(a['r:embed']||a['r:id'])
        if(path&&path.startsWith('word/media/')){
          used.add(path)
          const ordinal=images.length
          images.push({path,name:name+' · 第 '+para+' 段 · 图像 '+(ordinal+1)})
          paragraph?.embeds.push(ordinal)
        }else missing++
      }
    },
    text(s){
      if(!excluded&&reading&&paragraph){
        chars+=s.length
        sane(chars<=LIMIT.textLength,'正文过长，请分章节导出。')
        paragraph.text+=s
      }
    },
    close(t){
      if(t==='del'||t==='moveFrom'){excluded--;return}
      if(excluded)return
      if(t==='t')reading--
      if(t==='p'&&paragraph){
        const trimmed=paragraph.text.trim()
        if(trimmed){
          if(cell)cell.push(trimmed)
          const looksCaption=paragraph.caption||/^(?:图|fig(?:ure)?\.?)\s*[sS]?\d+[A-Za-z]?[.:：、\s]/i.test(trimmed)
          const attached=paragraph.embeds.length?paragraph.embeds:looksCaption?prev:[]
          lines.push({...paragraph,text:trimmed,embeds:attached});prev=[]
        }
        if(paragraph.embeds.length&&!trimmed)prev=paragraph.embeds
        paragraph=null
      }
      if(t==='tc'&&tableDepth===1&&row){row.push((cell||[]).join(' '));cell=null}
      if(t==='tr'&&tableDepth===1&&row){rows.push(row);row=null}
      if(t==='tbl'){
        if(tableDepth===1&&rows?.length)tables.push({name:name+' › 表格 '+(tables.length+1),rows})
        if(tableDepth>1)warn(r,name,'嵌套表格已按文字处理，请单独提供原始工作表。')
        tableDepth--
      }
    }
  })
  if(missing)warn(r,name,'有 '+missing+' 处图片引用不支持或指向外部，未打开任何外链。')
  for(const path of files.keys())if(path.startsWith('word/media/')&&!used.has(path))
    images.push({path,name:name+' › 媒体库 · '+path.split('/').at(-1)})
  if(!lines.length)warn(r,name,'Word 正文未见可读文字。')
  return {doc:{name,lines},tables,images}
}
