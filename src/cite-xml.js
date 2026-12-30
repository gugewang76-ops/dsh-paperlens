// Strict subset of article XML. Never expand an external declaration, follow
// a document link, or index the bibliography as evidence for the article.
import {SaxesParser} from 'saxes'
import {tidy,identifiers,idConflict,activeId,sameId} from './cite-core.js'
import {LIMIT,sane} from './model.js'
export function readArticle(xml,expected={}){
  sane(typeof xml==='string'&&xml.length<=8500000,'开放全文过大。可改用本机文件。')
  const parser=new SaxesParser(),stack=[],sections=[],blocks=[],ids={},counts=new Map()
  let capture=null,skip=0,total=0,nodes=0,hasBody=false,title='',articleType=''
  const short=n=>n.split(':').at(-1)
  // Some PMC records carry the standard JATS PUBLIC identifier. Saxes
  // reports it as text and never opens the named file. Accept only a
  // filename and the standard identifier. No subset, URI or entity.
  parser.on('doctype',value=>{
    const publicJATS=/^article\s+PUBLIC\s+"-\/\/NLM\/\/DTD (?:JATS|Journal)[ A-Za-z0-9().,:_+/-]{1,180}\/\/EN"\s+"(?:JATS-|journal|archivearticle|article)[A-Za-z0-9._-]{1,78}\.dtd"$/i
    sane(value.length<420&&publicJATS.test(value.trim())&&!value.includes('..'),'未读取含自定义 DTD 的全文。')
  })
  parser.on('opentag',node=>{
    const t=short(node.name),a=node.attributes
    sane(++nodes<=280000&&stack.length<110,'文献结构过于复杂。')
    stack.push(t)
    if(stack.length===1){sane(t==='article','服务未提供可核实的期刊全文。');articleType=a['article-type']||''}
    if(skip){skip++;return}
    if(/^(back|ref-list|permissions|contrib-group|supplementary-material|sub-article|related-article|response|fn-group|script|style|tex-math|graphic|inline-graphic|media)$/.test(t)){skip++;return}
    if(t==='body')hasBody=true
    if(t==='sec')sections.push(a['sec-type']||'')
    if(capture){
      if(/^(?:break|td|th|tr|p)$/.test(t))capture.buf+=' '
      return
    }
    const sec=stack.includes('abstract')?'摘要':sections.filter(Boolean).slice(0,3).join(' › ')||'正文'
    const type=t==='article-id'&&stack.includes('article-meta')?'id':
      t==='article-title'&&stack.includes('article-meta')?'article-title':
      t==='title'&&stack.at(-2)==='sec'?'section':
      (stack.includes('body')||stack.includes('abstract'))&&t==='p'?'text':
      t==='tr'&&stack.includes('table')?'table':
      t==='title'&&stack.includes('caption')?'caption':''
    if(type)capture={type,depth:stack.length,section:stack.includes('caption')?'图表说明 · '+sec:sec,key:a['pub-id-type'],buf:''}
  })
  const receive=s=>{if(capture&&!skip){total+=s.length;sane(total<=LIMIT.textLength,'文献文字超出本次限额。');capture.buf+=s}}
  parser.on('text',receive);parser.on('cdata',receive)
  parser.on('closetag',()=>{
    if(!skip){
      if(capture?.depth===stack.length){
        const {type,key,section}=capture,text=tidy(capture.buf)
        if(text){
          if(type==='id'){
            if(key==='doi')ids.doi=identifiers(text).doi
            if(key==='pmid')ids.pmid=identifiers('PMID: '+text).pmid
            if(key==='pmcid'||key==='pmc')ids.pmcid=identifiers('PMC'+text.replace(/^pmc/i,'')).pmcid
          }else if(type==='article-title')title=text
          else if(type==='section')sections[sections.length-1]=text.slice(0,160)
          else{
            const part=type==='table'?'表格 · '+section:section
            const count=(counts.get(part)||0)+1;counts.set(part,count)
            blocks.push({text,section:part,where:'Europe PMC · '+part+' · 第 '+count+(type==='table'?' 行':' 段'),kind:type})
          }
        }
        capture=null
      }
      if(stack.at(-1)==='sec')sections.pop()
    }else skip--
    stack.pop()
  })
  parser.write(xml).close()
  if(activeId(expected))sane(sameId(ids,expected)&&!idConflict(ids,expected),'返回全文的编号与目标记录不一致，已停止绑定。')
  sane(hasBody&&blocks.some(b=>b.section!=='摘要'&&b.text.length>15),'未取得可核实的正文，仅保留书目和可用摘要。')
  return {...ids,title,blocks,review:/review/i.test(articleType),scope:'full',origin:'Europe PMC',name:title||ids.pmcid||'开放全文'}
}
