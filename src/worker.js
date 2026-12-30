import {readCiteInputs} from './cite-doc.js'
import {analyzeCitations} from './cite-review.js'
import {newReport,LIMIT,warn,add,sha,errorText,sane} from './model.js'
import {plainFile} from './plain.js'
import {readArchive,workbook,wordDocument} from './office.js'
import {imageCollector} from './raster.js'
import {inspectTables} from './numbers.js'
import {inspectImages} from './vision.js'
import {inspectDocuments} from './text.js'
import {readPDF} from './pdf.js'

const notify=(stage,index,total)=>self.postMessage({type:'progress',stage,index,total})
let library
async function getCV(){
  if(!library){
    const url=URL.createObjectURL(new Blob([__CV_LIB__],{type:'text/javascript'}))
    try{
      importScripts(url)
      library=await globalThis.cv
      sane(library?.Mat&&library?.ORB,'无法初始化特征提取器。')
    }finally{URL.revokeObjectURL(url)}
  }
  return library
}
async function review(files,options) {
  sane(files.length>0&&files.length<=LIMIT.files,'每次请选择 1 至 '+LIMIT.files+' 个文件。')
  sane(files.reduce((s,x)=>s+x.file.size,0)<=LIMIT.totalBytes,'文件总量超过 300 MiB，请分批处理。')
  const r=newReport(options),tables=[],documents=[],frames=[],digests=new Map()
  const collector=imageCollector(r,frames)
  let cells=0,totalChars=0
  for(const {file,name} of files){
    const id=r.files.length,ext=name.toLowerCase().split('.').pop()
    const item={id,name,bytes:file.size,type:ext,status:'已读取',images:0,tables:0,paragraphs:0}
    const before=r.images.length
    r.files.push(item)
    notify('读取文件',id+1,files.length)
    try {
      sane(file.size>0,'文件为空。')
      sane(file.size<=LIMIT.fileBytes,'单文件不能超过 80 MiB。')
      sane(['csv','tsv','txt','md','xlsx','docx','pdf','png','jpeg','jpg','bmp','tif','tiff','gif','webp'].includes(ext),'不支持此格式。可将旧版 Office 文件转换为 XLSX 或 DOCX。')
      const bytes=new Uint8Array(await file.arrayBuffer())
      const digest=item.sha256=await sha(bytes)
      const old=digests.get(digest)
      if(old&&!['png','jpeg','jpg','bmp','tif','tiff','gif','webp'].includes(ext)) {
        add(r,'quality','same-file','high','两份输入文件完全相同',[old,name],'文件 SHA-256 一致，仅分析首份内容，避免重复计数。','核对命名、版本与来源。')
        item.status='相同副本';continue
      }
      digests.set(digest,name)
      let content={}
      if(['csv','tsv','txt','md'].includes(ext)) content=plainFile(bytes,name,r,ext)
      else if(ext==='docx'||ext==='xlsx'){
        const parts=readArchive(bytes)
        content=ext==='xlsx'?workbook(parts,name,r):wordDocument(parts,name,r)
        const map=[]
        for(const embed of content.images){
          if(frames.length>=LIMIT.images){warn(r,name,'嵌入图数量超过限额，后续图片未比对。');break}
          try{map.push(await collector.read(parts.get(embed.path),embed.name,id,ext==='xlsx'?'Excel 媒体库':'Word 插图'))}
          catch(e){warn(r,embed.name,'嵌入图未读取。'+errorText(e));map.push([])}
        }
        if(content.doc)for(const line of content.doc.lines)line.imageIds=line.embeds.flatMap(i=>map[i]||[])
      }else if(ext==='pdf')content.doc=await readPDF(bytes,name,r,collector,id,notify)
      else {
        const ids=await collector.read(bytes,name,id,'独立图片',digest)
        if(!ids.length)item.status='未读取'
      }
      if(content.doc){
        const len=content.doc.lines.reduce((s,l)=>s+l.text.length,0)
        if(totalChars+len>LIMIT.textLength)warn(r,name,'本批文字总量超过上限，本文档的文字部分未检查。')
        else {totalChars+=len;documents.push(content.doc);item.paragraphs=content.doc.lines.length}
      }
      for(const table of content.tables||[]){
        const n=table.rows.length*table.rows.reduce((w,row)=>Math.max(w,row?.length||0),0)
        if(cells+n>LIMIT.cells||tables.length>=LIMIT.sheets){
          warn(r,table.name,'此表超过本批次累计限额，未检查。请分批处理。');continue
        }
        cells+=n;tables.push(table);item.tables++
      }
    }catch(e){item.status='未读取';warn(r,name,errorText(e))}
    item.images=frames.length-before
    if(!item.images&&!item.tables&&!item.paragraphs&&item.status==='已读取')item.status='未读取'
  }
  notify('检查数字与序列',0,1)
  inspectTables(r,tables)
  tables.length=0
  notify('核对正文、图号与分组',0,1)
  inspectDocuments(r,documents)
  documents.length=0
  if(frames.length)notify('加载图像计算组件',0,1)
  await inspectImages(r,frames,getCV,notify)
  return r
}
self.onmessage=async({data})=>{
  if(data?.type!=='review')return
  try{
    const mode=data.options?.task
    const report=mode==='cite-read'?await readCiteInputs(data.files,notify):
      mode==='cite-analyze'?analyzeCitations(data.options.input,notify):
      await review(data.files,data.options)
    self.postMessage({type:'done',report})
  }
  catch(e){self.postMessage({type:'error',message:errorText(e)})}
}
