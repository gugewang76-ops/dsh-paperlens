import {sane,LIMIT,warn,errorText} from './model.js'
import {fromRaw} from './raster.js'

let pdfLib
function asModule(js){return URL.createObjectURL(new Blob([js],{type:'text/javascript'}))}
async function openLibrary(){
  const url=asModule(__PDF_LIB__)
  try{importScripts(url);return globalThis.paperlensPdf}
  finally{URL.revokeObjectURL(url)}
}
function pdfLines(items,where,textOnly=false) {
  let line='',y=NaN,xEnd=NaN,height=0
  const out=[]
  const flush=()=>{
    if(line.trim())out.push({text:line.trim(),where:where+' · 行 '+(out.length+1)})
    line='';xEnd=NaN
  }
  for(const item of items){
    if(!('str' in item))continue
    const [, , , ,x,top]=item.transform
    if(line&&(Math.abs(top-y)>Math.max(2,height*.6)||x<xEnd-30))flush()
    if(line&&x-xEnd>Math.max(1.5,item.height*.22)&&!line.endsWith(' '))line+=' '
    line+=item.str
    y=top;height=item.height||height;xEnd=x+item.width
    if(item.hasEOL)flush()
  }
  flush()
  if(textOnly)return joinReferenceLines(out)
  // Reconnect simple wrapped sentences, keeping the first line as the locator.
  const lines=[]
  for(const current of out){
    const prev=lines.at(-1)
    if(prev&&prev.text.length>19&&prev.text.length<450&&!/[。；！？!?.:：]$/.test(prev.text)&&
      !/^(?:图|Table|Fig(?:ure)?s?\.?)\s*[sS]?\d/i.test(current.text)&&!/^(?:图|Fig(?:ure)?\.?)\s*[sS]?\d/i.test(prev.text)){
      prev.text+=(/[a-zA-Z]$/.test(prev.text)?' ':'')+current.text
    }else lines.push(current)
  }
  return lines
}
const boundary=/^(?:abstract|summary|references?|bibliography|introduction|materials? and methods?|methods?|results?|discussion|conclusions?|supplementary (?:material|information)|参考文献|方法|结论|引言|结果|讨论|摘要|致谢|前言|背景|文献|[0-9]{1,3}\.?\s+(?:results?|methods?|references?|discussion))\s*[:：]?$|^(?:\[?\d{1,3}\]?[.、]\s+|\[\d{1,3}\]\s+|doi[:：]|PMID[:：]|\b(?:Figure|Table|Fig\.?)\s*\d+)/i
export function joinReferenceLines(out){
  const lines=[]
  for(const current of out){
    const prev=lines.at(-1)
    if(prev&&prev.text.length>=18&&prev.text.length<1300&&!/[。；！？!?.:：]$/.test(prev.text)&&
       !boundary.test(current.text)&&!boundary.test(prev.text.replace(/^\[?\d+\]?[. ]+ /,''))&&
       !/(?:doi[:：]\s*|10\.\d{4,9}\/|pmid[:：])\S*$/i.test(prev.text)){
      const sep=/[\p{Script=Han}]$/u.test(prev.text)&&/^[\p{Script=Han}]/u.test(current.text)||prev.text.endsWith('-')?'':' '
      prev.text+=sep+current.text
    }else lines.push({...current})
  }
  return lines
}
function objFrom(page,key) {
  const store=key.startsWith('g_')?page.commonObjs:page.objs
  if(store.has(key))return Promise.resolve(store.get(key))
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('图像解码超时。')),5000)
    store.get(key,obj=>{clearTimeout(timer);resolve(obj)})
  })
}
export async function readPDF(bytes,name,r,collector,file,notify,textOnly=false){
  const pdf=await (pdfLib??=openLibrary())
  const workerUrl=asModule(__PDF_WORKER__)
  const worker=new Worker(workerUrl,{type:'classic'})
  pdf.GlobalWorkerOptions.workerPort=worker
  let task,chars=0,found=0
  const lines=[]
  try{
    task=pdf.getDocument({
      data:bytes,disableWorkerRendering:true,useWorkerFetch:false,useWasm:false,
      disableFontFace:true,isEvalSupported:false,disableAutoFetch:true,enableXfa:false,
      useSystemFonts:true,isOffscreenCanvasSupported:true,isImageDecoderSupported:true,
      maxImageSize:LIMIT.pixels,canvasMaxAreaInBytes:96*1024**2,verbosity:0
    })
    const doc=await task.promise
    if(doc.numPages>LIMIT.pdfPages)warn(r,name,'PDF 仅检查前 '+LIMIT.pdfPages+' 页。')
    const pages=Math.min(doc.numPages,LIMIT.pdfPages)
    for(let num=1;num<=pages;num++){
      notify('读取 PDF',num,pages)
      const where=name+' · 第 '+num+' 页'
      let page
      try{
        page=await doc.getPage(num)
        const {items}=await page.getTextContent()
        const parts=pdfLines(items,where,textOnly)
        chars+=parts.reduce((n,l)=>n+l.text.length,0)
        if(chars>LIMIT.textLength){warn(r,name,'PDF 正文超过上限，其余页面未检查。');break}
        lines.push(...(textOnly?parts.map(b=>({...b,page:num})):parts))
        if(parts.length===0)warn(r,where,'本页无可提取文字，可能是扫描件。当前版本不做 OCR。')
        if(textOnly)continue
        if(r.images.length>=LIMIT.images){warn(r,name,'图像数达到上限，后续页仅检查文字。');continue}
        const ops=await page.getOperatorList()
        let index=0
        for(let k=0;k<ops.fnArray.length;k++){
          if(r.images.length>=LIMIT.images){warn(r,name,'部分 PDF 插图超过上限。');break}
          const op=ops.fnArray[k],args=ops.argsArray[k]
          if(![pdf.OPS.paintInlineImageXObject,pdf.OPS.paintImageXObject,pdf.OPS.paintImageXObjectRepeat].includes(op))continue
          const tag=where+' · 位图 '+(++index)
          try{
            const raw=typeof args[0]==='string'?await objFrom(page,args[0]):args[0]
            sane(raw,'未取到此位图。')
            const image=fromRaw(raw)
            const id=await collector.register(image,tag,null,file,'PDF 位图')
            if(id!==undefined)found++
            if(op===pdf.OPS.paintImageXObjectRepeat)warn(r,tag,'页面内重复绘制的同一对象只提取一次。')
          }catch(e){warn(r,tag,'位图未解析。'+errorText(e))}
        }
      }catch(e){warn(r,where,'页面未完整解析。'+errorText(e))}
      finally{page?.cleanup()}
    }
    if(!textOnly)warn(r,name,'已提取 '+found+' 个位图对象。PDF 矢量图、表格、遮罩和裁切版式不自动重建，建议补交原图和绘图数据。')
    return {name,lines}
  }finally{
    await task?.destroy().catch(()=>{})
    pdf.GlobalWorkerOptions.workerPort=null
    worker.terminate()
    URL.revokeObjectURL(workerUrl)
  }
}
