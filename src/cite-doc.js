import {sane,LIMIT,warn,newReport,errorText} from './model.js'
import {tidy} from './cite-core.js'
import {textBlocks} from './cite-parse.js'
import {readArchive,parseXml} from './office.js'
import {readPDF} from './pdf.js'
import {decode} from './plain.js'
// Visible Word text only. Ignore field instructions, deleted revisions, hidden
// runs and external relationships. Keep explicit superscript citation markers.
export function citeWord(bytes,name){
  const files=readArchive(bytes,true),blocks=[]
  let p=null,run=null,excluded=0,reading=0,chars=0,num=0,inCell=0,previousSuper=false
  parseXml(files.get('word/document.xml'),{
    open(t,a){
      if(['del','moveFrom','instrText','object','drawing','pict'].includes(t)){excluded++;return}
      if(excluded)return
      if(t==='tc')inCell++
      if(t==='p'){num++;p={text:'',where:name+' · 第 '+num+' 段',line:num,styleKnown:true,italic:[],inCell:!!inCell};previousSuper=false}
      if(t==='r')run={text:'',italic:false,super:false,hidden:false}
      if(t==='pStyle'&&p)p.style=a['w:val']
      if(t==='numPr'&&p)p.autoNumber=true
      if(t==='vertAlign'&&run)run.super=a['w:val']==='superscript'
      if(t==='i'&&run)run.italic=!/^(0|false|off)$/.test(a['w:val']||'')
      if(t==='vanish'&&run)run.hidden=!/^(0|false|off)$/.test(a['w:val']||'')
      if(t==='t')reading++
      if((t==='tab'||t==='br')&&run)run.text+=' '
    },
    text(s){
      if(excluded||!reading||!run)return
      chars+=s.length
      sane(chars<=LIMIT.textLength,'Word 文字量超出限额。')
      run.text+=s
    },
    close(t){
      if(['del','moveFrom','instrText','object','drawing','pict'].includes(t)){excluded--;return}
      if(excluded)return
      if(t==='tc')inCell--
      if(t==='t')reading--
      if(t==='r'&&run){
        if(p&&run.text&&!run.hidden){
          if(run.italic)p.italic.push(tidy(run.text))
          const sup=run.super&&/^[\s\d,，、;；–\-—]+$/.test(run.text)
          if(sup&&previousSuper)p.text=p.text.slice(0,-1)+run.text+'⟧'
          else p.text+=sup?'⟦'+run.text+'⟧':run.text
          previousSuper=sup
        }
        run=null
      }
      if(t==='p'&&p){
        p.text=tidy(p.text).replace(/⟦([\s\d,，、;；–\-—]+)⟧/g,(all,s)=>/\d/.test(s)?all:s)
        if(p.text)blocks.push(p)
        p=null
      }
    }
  })
  return blocks
}
export async function readCiteInputs(files,notify){
  sane(files.length<=LIMIT.files,'文件数量过多。')
  sane(files.reduce((n,f)=>n+f.file.size,0)<=LIMIT.totalBytes,'参考资料总量上限 300 MiB。')
  const r=newReport(),docs=[]
  let length=0
  for(const [index,entry] of files.entries()){
    const {file,role,id}=entry,name=file.name
    notify('提取参考资料文字',index+1,files.length)
    try{
      sane(file.size>0&&file.size<=LIMIT.fileBytes,'单份文件为空或超过 80 MiB。')
      const bytes=new Uint8Array(await file.arrayBuffer())
      let blocks=[]
      const start=r.warnings.length
      if(/\.docx$/i.test(name)){
        blocks=citeWord(bytes,name)
        if(blocks.some(b=>b.autoNumber))warn(r,name,'检测到 Word 自动编号。未显示的编号按文后列表位置推定，请核对起始编号。')
      }else if(/\.pdf$/i.test(name))blocks=(await readPDF(bytes,name,r,null,file,notify,true)).lines
      else if(/\.(?:md|txt|markdown)$/i.test(name))blocks=textBlocks(decode(bytes),name)
      else throw Error('参考资料支持 DOCX、带文字的 PDF、TXT、MD。')
      sane(blocks.length,'未提取到正文。扫描件需要先做文字识别。')
      const n=blocks.reduce((s,b)=>s+b.text.length,0)
      sane(length+n<=6500000,'本批文本总量超过 650 万字，请分批上传。')
      length+=n
      docs.push({id,name,role,blocks,incomplete:r.warnings.slice(start).some(w=>/未完整|仅检查|未检查|无可提取|超出|超过上限/.test(w.message)),format:name.split('.').at(-1).toLowerCase()})
    }catch(e){
      if(role==='main')throw Error(name+' · '+errorText(e))
      warn(r,name,'未纳入核查。'+errorText(e))
    }
  }
  return {docs,warnings:r.warnings}
}
