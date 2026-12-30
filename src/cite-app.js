import {esc,saveFile} from './evidence.js'
import {analyze} from './runner.js'
import {sane,errorText,clip,LIMIT} from './model.js'
import {cap,tidy,idConflict,recordLink,parseEntry} from './cite-core.js'
import {textBlocks,sentences} from './cite-parse.js'
import {makeSource,located,documentSource} from './cite-search.js'
import {lookupInput,reconcile} from './cite-registry.js'
import {reviewEvidence,includePinned,makeReviewPacket,attachSuggestion} from './cite-assist.js'
import {citationDemo,openExample} from './cite-demo.js'
import {importStyle,guideHints} from './cite-rules.js'
import {scopes} from './cite-compare.js'
import {citeHTML,citeCSV,snapshot,bibliographyText} from './cite-export.js'
import {button,field,area,fileInput,external,optionList,select,display,rowsOf,emphasis} from './cite-view.js'
const initialDraft=()=>({body:'',bib:'',mainFile:null,sourceFiles:[],pastes:[],lexicon:'',authors:'',journal:'common',stage:'review',guide:'',custom:{}})
const fresh=(online,incoming)=>({online,incoming,screen:'setup',pane:'claims',selected:'',draft:initialDraft(),report:null,input:null,notes:{},suggestions:{},warnings:[],query:'',filter:''})
const safeName=f=>f?.name?.split(/[\\/]/).pop()||'参考文件'
const isDoc=f=>/\.(?:docx|pdf|txt|md|markdown)$/i.test(f.name)
const citeButton=(action,title,i)=>button(action,title,'outline compact','','data-index="'+i+'"')
const keyAttr=key=>'data-key="'+esc(key)+'"'
const listOf=items=>'<ul class="ci-bullets">'+items.map(i=>'<li>'+esc(i)+'</li>').join('')+'</ul>'
const modalField=(k,placeholder)=>`<input type="text" data-dialog-field="${k}" aria-label="${esc(placeholder)}" placeholder="${esc(placeholder)}">`
const inputLimit=6500000
export function createCitationPanel(el,{load,rpc,toast,leave}){
  const wrap=el.closest('.pl'),docFiles=new Map()
  const main=document.createElement('div'),dialog=document.createElement('dialog')
  main.className='ci-root'
  dialog.className='pl-dialog ci-dialog'
  el.append(main,dialog)
  const $=q=>el.querySelector(q),value=k=>dialog.querySelector('[data-cfield="'+k+'"]')?.value||''
  let s=fresh(!!rpc,[]),serial=0,abort=null,disposed=false,submit=null,reader=null,prior=null
  const nextId=()=> 'U'+(++serial)
  function draw(reset=false){
    if(disposed)return
    const scroll=$('[data-clist]')?.scrollTop||0
    main.innerHTML=display(s)
    const list=$('[data-clist]')
    if(list)list.scrollTop=reset?0:scroll
    if(reset)wrap.scrollTop=0
  }
  function close(){
    if(dialog.open)dialog.close()
    dialog.replaceChildren()
    submit=null;reader=null
    if(prior?.isConnected)prior.focus({preventScroll:true})
    prior=null
  }
  function modal(title,content,action='',callback=null,wide=false){
    if(!dialog.open)prior=el.getRootNode().activeElement
    submit=callback
    dialog.className='pl-dialog ci-dialog'+(wide?' ci-large':'')
    dialog.innerHTML=`<div class="ci-dialog-top ci-between"><h2>${esc(title)}</h2>${button('dismiss','关闭','plain compact')}</div><div class="ci-dialog-content ci-stack">${content}</div><div data-cerror class="ci-modal-error" hidden></div>${action?`<div class="ci-dialog-foot ci-line">${button('dismiss','取消','plain')}${button('submit',action,'primary')}</div>`:''}`
    if(!dialog.open)dialog.showModal()
    dialog.scrollTop=0
  }
  const showError=e=>{
    const message=errorText(e)
    const line=dialog.querySelector('[data-cerror]')
    if(dialog.open&&line){line.hidden=false;line.textContent=message;line.scrollIntoView({block:'nearest'})}
    else toast(message)
  }
  function noteFor(id){return s.notes[id]??={}}
  function progress(p){
    const node=dialog.querySelector('[data-cprogress]')
    if(node)node.textContent=p.stage+(p.total?'　'+p.index+' / '+p.total:'')
  }
  async function task(title,fn){
    if(abort||disposed)return
    close()
    const controller=abort=new AbortController()
    const signal=controller.signal
    dialog.className='pl-dialog ci-dialog'
    dialog.innerHTML=`<div class="ci-stack ci-dialog-content"><h2>${esc(title)}</h2><progress aria-label="核查中"></progress><p role="status" data-cprogress>正在准备核查材料…</p><div>${button('cancel','停止本次操作','outline compact')}</div></div>`
    dialog.showModal()
    try{await fn(signal);signal.throwIfAborted()}
    catch(e){if(!disposed)toast(signal.aborted?'本次操作已停止，保留原有核查结果。':errorText(e))}
    finally{if(abort===controller){abort=null;close()}}
  }
  async function host(endpoint,body,signal){
    sane(!!rpc,'请在 DSH 中使用此功能。')
    const r=await rpc(endpoint,body,signal)
    signal.throwIfAborted()
    if(!r?.ok)throw Error(r?.error?.code==='paperlens/unavailable'?r.error.message:'DSH 文献服务尚未就绪。请重启 DSH 后再试，或上传本地原文。')
    return r.value
  }
  function addFiles(role,files){
    if(!files.length)return
    sane(files.every(isDoc),'仅可上传 DOCX、文字版 PDF、TXT 或 MD。')
    sane(files.every(f=>f.size&&f.size<=LIMIT.fileBytes),'每份文件应在 1 字节到 80 MiB 之间。')
    if(role==='main'){
      sane(files.length===1,'一次仅核查一份主稿。')
      s.draft.mainFile=files[0]
    }else{
      for(const f of files){
        if(!s.draft.sourceFiles.some(x=>x.name===f.name&&x.size===f.size&&x.lastModified===f.lastModified))s.draft.sourceFiles.push(f)
      }
    }
    draw()
  }
  async function read(files,signal){
    if(!files.length)return {docs:[],warnings:[]}
    return analyze(files,{task:'cite-read'},load,progress,signal)
  }
  async function recalc(input,signal,{reset=false,warnings,selectRef=null,files=null}={}){
    const total=[...input.manuscript,...input.bibliography,...input.sources.flatMap(a=>a.blocks)].reduce((n,b)=>n+b.text.length,0)
    sane(total<=inputLimit,'文字总量超出 650 万字。请减少同批原文。')
    const result=await analyze([],{task:'cite-analyze',input},load,progress,signal)
    signal.throwIfAborted()
    if(reset){
      s.notes={};s.suggestions={};s.filter='';s.query=''
      s.pane=result.parsed.links.length?'claims':result.parsed.refs.length?'refs':'issues'
      s.selected=result.parsed.links.find(c=>c.result.code==='conflict')?.id||''
      docFiles.clear()
    }else{
      // Invalidate review state if the evidence or identity changed.
      const old=new Map(s.report.parsed.links.map(c=>[c.id,c]))
      const signature=c=>JSON.stringify([c.refId,c.claim,c.result.sourceId,c.result.code,c.result.evidence.map(e=>e.quote)])
      for(const c of result.parsed.links){
        const last=old.get(c.id)
        if(!last||signature(last)!==signature(c)){
          delete s.suggestions[c.id]
          if(s.notes[c.id])s.notes[c.id]={text:s.notes[c.id].text||'',status:'待复核'}
        }
      }
    }
    if(files)for(const [id,file] of files)docFiles.set(id,file)
    if(warnings)s.warnings=warnings
    s.input=input;s.report=result;s.screen='report'
    if(selectRef){s.selected=selectRef;s.pane='refs';s.filter='';s.query=''}
    draw(reset)
  }
  const asLocal=documentSource
  function start(kind){
    return task('核查引文与证据',async signal=>{
      let input,warnings=[],files=new Map()
      if(kind==='demo'||kind==='openExample'){
        input=kind==='demo'?citationDemo():openExample()
        input.lookups={}
      }else{
        const d=s.draft,mainFile=d.mainFile
        sane(mainFile||d.body.trim()||d.bib.trim(),'请先提供主稿或文后书目。')
        const a=mainFile?[{id:'main',file:mainFile,role:'main'}]:[]
        for(const file of d.sourceFiles){
          sane(file!==mainFile&&!(mainFile&&file.name===mainFile.name&&file.size===mainFile.size&&file.lastModified===mainFile.lastModified),'主稿和被引论文不能是同一份文件。')
          a.push({id:nextId(),role:'source',file})
        }
        const docs=await read(a,signal)
        warnings=docs.warnings.map(x=>x.where+' · '+x.message)
        const mainDoc=docs.docs.find(x=>x.role==='main')
        const manuscript=mainFile?mainDoc?.blocks:textBlocks(d.body,'粘贴主稿')
        sane(manuscript,'主稿未读入，请检查文件。')
        const sources=docs.docs.filter(x=>x.role==='source').map(x=>asLocal(x))
        for(const x of a)if(x.role==='source'&&x.file.name.toLowerCase().endsWith('.pdf'))files.set(x.id,x.file)
        for(const p of d.pastes)sources.push(asLocal({blocks:textBlocks(p.text,p.name),id:nextId(),name:p.name},p.scope))
        input={manuscript,bibliography:textBlocks(d.bib,'单独书目'),sources,edits:{},lookups:{},journal:d.journal,stage:d.stage,custom:d.custom,lexicon:d.lexicon,authors:d.authors}
      }
      await recalc(input,signal,{reset:true,warnings,files})
    })
  }
  const activeClaim=()=>s.report?.parsed.links.find(c=>c.id===s.selected)
  const getRef=id=>s.report.parsed.refs.find(r=>r.id===id)
  const getSource=id=>s.input.sources.find(x=>x.id===id)
  const edit=(input,k,id,v)=>({...input,edits:{...input.edits,[k]:{...input.edits[k],[id]:v}}})
  const choose=(pane,id='',filter='')=>{
    s.pane=pane;s.selected=id;s.query='';s.filter=filter;draw()
    const row=$('.ci-item.active')
    if(row&&$('[data-clist]'))$('[data-clist]').scrollTop=Math.max(0,row.offsetTop-70)
    if(wrap.scrollTop>140)$('.ci-tabs')?.scrollIntoView({block:'start'})
  }
  function enterMaterial(id=''){
    const pasting=!id
    modal(pasting?'粘贴被引原文':'补充并绑定原文',`
      ${id?`<p>正在为 [${getRef(id).number}] ${esc(getRef(id).title)} 补充材料。</p><input type="file" data-supply accept=".docx,.pdf,.txt,.md,.markdown" aria-label="选择被引论文文件"><small>可选一个文件，也可在下方粘贴文字。一次只使用一种方式。</small>`:''}
      ${field('材料名',modalField('name','例如 Wang 2024 · 结果部分'))}
      ${area('sourceText','','粘贴原文，最好保留标题、标识符和段落标题',6)}
      ${field('证据范围',select('sourceScope',[['excerpt','部分段落'],['abstract','仅摘要'],['full','全文']], 'excerpt','证据范围'),'仅在确实提供了完整可读正文时选择全文。')}
      ${id?'<small>手动绑定会重新核查该条目下的观点。若标识不一致，将保留冲突提示。</small>':''}`,
      pasting?'添加原文':'绑定并重新核查',()=>{
      const text=value('sourceText').trim(),scope=value('sourceScope'),file=dialog.querySelector('[data-supply]')?.files[0]
      const name=tidy(dialog.querySelector('[data-dialog-field="name"]').value).slice(0,110)||file?.name||'粘贴原文 '+(s.draft.pastes.length+1)
      sane(!!text!==!!file,'请提供一份文件或一段原文。')
      if(pasting){s.draft.pastes.push({text,scope,name});close();return draw()}
      return task('提取并核查原文',async signal=>{
        const sid=nextId()
        let source,warnings=[...s.warnings]
        if(file){
          const r=await read([{file,role:'source',id:sid}],signal)
          sane(r.docs.length,r.warnings[0]?.message||'文件不可读。')
          source=asLocal(r.docs[0],scope)
          warnings.push(...r.warnings.map(x=>x.where+' · '+x.message))
        }else source=asLocal({blocks:textBlocks(text,name),id:sid,name},scope)
        const input=edit({...s.input,sources:[...s.input.sources,source]},'bindings',id,sid)
        await recalc(input,signal,{warnings,files:file&&/\.pdf$/i.test(file.name)?[[sid,file]]:[]})
      })
    })
    dialog.querySelector('[data-supply]')?.addEventListener('change',e=>{
      if(e.target.files.length)dialog.querySelector('[data-cfield=sourceScope]').value='full'
    })
  }
  function bind(id){
    const b=s.report.resolved[id]
    modal('指定参考论文',`<p>${esc(getRef(id).raw)}</p>${field('被引用的原文',select('bound',[['','自动匹配'],['-','暂不绑定'],...s.input.sources.map(x=>[x.id,x.name+' · '+scopes[x.scope]])],b.sourceId,'指定原文'))}<small>请选择实际引用的版本。原文编号相冲突时，系统不会确认支持。</small>`,'重新核查',()=>{
      const next=edit(s.input,'bindings',id,value('bound'))
      return task('重新核对原文',signal=>recalc(next,signal))
    })
  }
  function changeClaim(){
    const c=activeClaim()
    modal('调整观点与参考条目',`<p>${esc(c.sentence)}</p>${field('选定一个待核查的具体观点',area('adjust',c.claim,'需要检验的观点',4,1250))}${field('该观点对应的参考条目',select('paper',[['','尚未确定'],...s.report.parsed.refs.map(r=>[r.id,'['+r.number+'] '+cap(r.title||r.raw,85)])],c.refId,'对应书目'))}<small>只修改本次报告的对应关系。不会改写上传文件。原句仍会保留。</small>`,'重新核查',()=>{
      sane(value('adjust').trim(),'请填写需核查的观点。')
      const input=edit(edit(s.input,'claims',c.id,value('adjust')),'links',c.id,value('paper'))
      return task('重新核查观点',signal=>recalc(input,signal))
    })
  }
  function editEntry(id){
    const r=getRef(id)
    modal('修正书目识别内容',`${area('entry',r.raw,'参考条目',6,4200)}<small>请保留原有编号。将重新解析该条目并清除旧的联网匹配，原始文稿不变。</small>`,'确认并重新核查',()=>{
      const newText=tidy(value('entry'))
      sane(newText&&parseEntry(newText,s.report.parsed.refs.indexOf(r)).number===r.number,'请保留原编号。')
      const lookups={...s.input.lookups};delete lookups[id]
      const sources=s.input.sources.filter(x=>x.id!=='F-'+id&&x.id!=='A-'+id)
      const next=edit({...s.input,lookups,sources},'entries',id,newText)
      return task('更新条目',signal=>recalc(next,signal))
    })
  }
  async function guideFile(file){
    if(!file)return
    let c
    if(/\.csl$/i.test(file.name)){
      sane(file.size<1000000,'CSL 文件过大。')
      c=importStyle(await file.text())
    }else return task('读取指南',async signal=>{
      const r=await read([{id:'guide',file,role:'main'}],signal)
      s.draft.guide=r.docs[0].blocks.map(b=>b.text).join('\n').slice(0,95000)
      s.draft.custom={...s.draft.custom,...guideHints(s.draft.guide)}
      draw();toast('已提取候选规则，请核对后再开始。')
    })
    s.draft.custom=c;s.draft.guide=c.guide;draw();toast('已读取独立样式中的明确规则，请核对。')
  }
  function withLookup(input,id,lookup){
    const sid='A-'+id,oa='F-'+id
    let sources=input.sources.filter(x=>x.id!==sid)
    const meta=lookup.usable?lookup.meta:null
    if(meta?.abstract&&!sources.some(x=>x.id===oa&&!idConflict(x,meta))){
      const name='数据库摘要 · '+meta.title
      sources.push(makeSource(textBlocks(meta.abstract,name),{id:sid,scope:'abstract',origin:'Europe PMC',title:meta.title,name,header:meta.title+' '+meta.first+' '+meta.year,doi:meta.doi,pmid:meta.pmid,pmcid:meta.pmcid,notice:meta.notice,review:meta.review,ambiguous:false}))
    }
    if(!meta||sources.some(x=>x.id===oa&&idConflict(x,meta)))sources=sources.filter(x=>x.id!==oa)
    return {...input,lookups:{...input.lookups,[id]:lookup},sources}
  }
  function queryBooks(id=''){
    sane(!s.input.demo,'合成书目不提交到网络。')
    const refs=id?[getRef(id)]:s.report.parsed.refs
    const list=refs.map(ref=>({ref,query:lookupInput(ref)})).filter(x=>Object.keys(x.query).length)
    const pending=list.filter(x=>!s.input.lookups[x.ref.id])
    const primary=new Set((id?list:pending).slice(0,25))
    list.sort((a,b)=>Number(!!s.input.lookups[a.ref.id])-Number(!!s.input.lookups[b.ref.id]))
    sane(list.length,'没有可检索的 DOI、PMID、PMCID 或明确题名。请先修正识别内容。')
    modal('确认联网核对书目',`<p>仅向 Crossref、Europe PMC 和 PubMed 发送下列书目字段。检索结果中返回的公开编号可能用于跨库确认。不会发送文稿正文、图表、附件或作者备注。</p>
    <div class="ci-vlist">${list.map(({ref,query},i)=>`<label class="ci-check"><input type="checkbox" data-pick="${i}" ${primary.has(list[i])?'checked':''}><span>[${ref.number}] ${s.input.lookups[ref.id]?'（已查 · '+esc(s.input.lookups[ref.id].state)+'）':''}${esc(Object.entries(query).map(([k,v])=>k+' · '+v).join('　'))}</span></label>`).join('')}</div>
    <small>共 ${list.length} 条可查询，另有 ${refs.length-list.length} 条缺少检索字段。还有 ${pending.length} 条未查。每批最多 25 条，默认只勾选未查条目。可取消勾选敏感题名。查无记录或服务超时不等于文献不存在。</small>`,'同意并核对所选条目',()=>{
      const queue=Array.from(dialog.querySelectorAll('[data-pick]:checked')).map(el=>list[+el.dataset.pick])
      sane(queue.length>0&&queue.length<=25,'请勾选 1 至 25 条。')
      return task('核对出版记录',async signal=>{
        let input=s.input
        for(const [i,{query,ref}] of queue.entries()){
          progress({stage:'查询书目 ['+ref.number+']',index:i+1,total:queue.length})
          const r=await host('lookup',{query,confirmed:'lookup'},signal)
          if(!r.records.length&&r.errors.length&&input.lookups[ref.id]?.usable){
            const prev=input.lookups[ref.id]
            input=withLookup(input,ref.id,{...prev,errors:[...r.errors,'新查询未成功，保留上一次已匹配的记录。']})
          }else input=withLookup(input,ref.id,{...reconcile(ref,r.records,r.errors),sources:r.sources})
        }
        await recalc(input,signal)
        const errors=queue.filter(a=>input.lookups[a.ref.id]?.errors?.length).length
        toast(errors?'有 '+errors+' 条记录未能完成所有来源查询，请查看书目详情。':'已核对 '+queue.length+' 条书目。开放全文需另行确认。')
      })
    })
  }
  function useRecord(id,i){
    const old=s.input.lookups[id],r=getRef(id),m=old.records[i]
    modal('确认所引版本',`<small>文稿条目</small><p>${esc(r.raw)}</p><small>选定记录 · ${esc(m.database)}</small><p>${esc(m.title)} · ${esc(m.year)} · ${esc(m.doi||m.pmid)}</p><p>手动选择会打上标记，标识或题名冲突仍会阻止确认支持。</p>`,'使用该版本',()=>{
      const lookup={...reconcile(r,old.records,old.errors,i),sources:old.sources,checkedAt:old.checkedAt}
      return task('更新文献版本',signal=>recalc(withLookup(s.input,id,lookup),signal))
    })
  }
  function fetchOpen(id=''){
    const rows=(id?[getRef(id)]:s.report.parsed.refs).filter(r=>{
      const lookup=s.input.lookups[r.id]
      return lookup?.usable&&lookup.meta.open&&lookup.meta.pmcid
    })
    const loaded=new Set(s.input.sources.filter(x=>x.scope==='full').map(x=>x.id))
    const existing=r=>loaded.has('F-'+r.id)
    rows.sort((a,b)=>Number(existing(a))-Number(existing(b)))
    const preferred=new Set(rows.filter(r=>id||!existing(r)).slice(0,10))
    sane(rows.length,'没有已确认且可开放获取的全文。可选择本人有权访问的文件。')
    modal('确认读取开放全文',`<p>向 Europe PMC 提交公开编号，先核实开放获取状态，再读取可用正文、摘要和图表说明。正文下载超时时，会对同一篇开放论文自动再试一次。可随时停止。不会绕过付费限制。</p>
    <div class="ci-vlist">${rows.map((r,i)=>{
      const m=s.input.lookups[r.id].meta
      return `<label class="ci-check"><input type="checkbox" data-pick="${i}" ${preferred.has(r)?'checked':''}><span>[${r.number}] ${existing(r)?'（已读取）':''}${esc([m.pmcid,m.doi,m.pmid,m.license].filter(Boolean).join(' · '))}<br>${esc(m.title)}</span></label>`
    }).join('')}</div><small>每批最多 10 篇，默认跳过已读取的在线全文。若已有本地原文，可在书目中选择保留哪个版本。</small>`,'同意读取所选全文',()=>{
      const queue=Array.from(dialog.querySelectorAll('[data-pick]:checked')).map(el=>rows[+el.dataset.pick])
      sane(queue.length&&queue.length<=10,'请勾选 1 至 10 篇。')
      return task('读取开放全文',async signal=>{
        let input=s.input,count=0
        const warnings=[...s.warnings]
        for(const [i,r] of queue.entries()){
          const m=input.lookups[r.id].meta
          progress({stage:'读取 '+m.pmcid+'，超时可自动再试一次',index:i+1,total:queue.length})
          try{
            const raw=await host('read',{confirmed:'read',query:lookupInput(m)},signal)
            sane(!idConflict(m,raw)&&raw.pmcid===m.pmcid,'原文记录不符。')
            const sid='F-'+r.id,source=makeSource(raw.blocks,{...raw,id:sid,ambiguous:false,header:raw.title+' '+m.first+' '+m.year})
            input={...input,sources:[...input.sources.filter(x=>x.id!==sid&&x.id!=='A-'+r.id),source]}
            if(input.edits.bindings?.[r.id]==='A-'+r.id)input=edit(input,'bindings',r.id,sid)
            count++
          }catch(e){signal.throwIfAborted();warnings.push('['+r.number+'] 未获取完整正文。'+errorText(e))}
        }
        await recalc(input,signal,{warnings})
        toast('取得 '+count+' / '+queue.length+' 篇开放正文，已按实际证据范围复核。')
      })
    })
  }
  async function ai(manual=false){
    const c=activeClaim(),source=getSource(c.result.sourceId)
    const priority=reviewEvidence(c.result,source)
    const scoring=manual?includePinned(priority,source,s.notes[c.id]?.pinned):priority
    const packet=makeReviewPacket(c,scoring,source)
    const signal=AbortSignal.timeout(8000)
    const settings=await host('options',{},signal)
    sane(settings.model,'DSH 尚未选定默认模型。仍可在本地查看证据并手动复核。')
    if(disposed||activeClaim()?.id!==c.id||el.hidden)return
    modal('预览发送给 DSH 模型的内容',`<div class="ci-reason gold"><b>${esc(settings.model)}</b><p>本次仅发送下方数据和固定核查指令，可能产生模型调用费用。服务商可能按其设置处理输入。若含敏感信息，请取消。</p></div>
      <p>${manual?'第一句使用手动摘录，其他候选用于交叉检查。':''}${priority.reviewContext?'本次优先列出核对句与跨句依据，最多四段。请确认下方选句是否完整。':''}证据范围 · ${esc(scopes[packet.scope])}</p><h3>${esc(packet.claim)}</h3>
      ${packet.passages.map(p=>`<div class="ci-evidence"><small>候选 ${p.id}${scoring.evidence[p.id-1]?.reviewRole?' · '+esc(scoring.evidence[p.id-1].reviewRole):''}${scoring.evidence[p.id-1]?.quote?.length>p.text.length?' · 长句节选':''}</small><p class="ci-quiet">${esc(p.before)}</p><p>${esc(p.text)}</p><p class="ci-quiet">${esc(p.after)}</p></div>`).join('')}
      <small>只复核这一条。插件不会提供联网或操作文件的工具，也不附加其他文档。返回的引句会与候选原句逐字比对。</small>`,'同意本次模型复核',()=>task('请 DSH 模型复核当前观点',async signal=>{
        const response=await host('review',{packet,model:settings.model,confirmed:'review'},signal)
        const result=attachSuggestion(response,packet,scoring,source)
        s.suggestions[c.id]=result
        draw();toast('已单列模型建议，请结合原文检查。')
      }),true)
  }
  function readPage(i){
    if(!reader)return
    const {source,evidence,filter}=reader,blocks=source.blocks
    const index=Math.max(0,Math.min(blocks.length-1,i))
    reader.index=index
    const range=blocks.slice(Math.max(0,index-3),index+4)
    const target=dialog.querySelector('[data-pages]')
    target.innerHTML=range.map((b,j)=>{
      const n=Math.max(0,index-3)+j
      const same=evidence&&n===evidence.block&&located(source,evidence)
      const start=same?evidence.from:filter?b.text.toLocaleLowerCase().indexOf(filter.toLocaleLowerCase()):-1
      return `<section class="ci-paragraph ${n===index?'current':''}" data-b="${n}"><div class="ci-between"><small>${esc(b.where)} · ${n+1} / ${blocks.length}</small>${activeClaim()&&activeClaim().result.sourceId===source.id?citeButton('pin','手动摘录',n):''}</div><p>${emphasis(b.text,start,same?evidence.to:start+filter.length)}</p></section>`
    }).join('')
    const pdf=docFiles.get(source.id)
    const original=dialog.querySelector('[data-pdf]')
    original.innerHTML=pdf&&blocks[index]?.page?button('pdf','打开 PDF 第 '+blocks[index].page+' 页','outline compact'):external(recordLink({pmcid:source.pmcid})||recordLink(source),'在线阅读')
    target.querySelector('.current')?.scrollIntoView({block:'nearest'})
  }
  function openReader(source,evidence){
    sane(source?.blocks?.length,'原文不可读，请重新提供。')
    modal('阅读原文',`<div><h3>${esc(source.name)}</h3><small>${esc([scopes[source.scope],source.license,source.doi].filter(Boolean).join(' · '))}</small></div>
      <div class="ci-reader-tools ci-line">${button('pageBack','上一段','plain compact')}${button('pageNext','下一段','plain compact')}<input type="search" data-cfield="readQuery" aria-label="在原文中查找" placeholder="在原文中查找">${button('find','查找下一处','outline compact')}<span data-pdf></span></div>
      <div data-pages class="ci-pages-body"></div><small>当前为可提取文字。多栏 PDF、表格、数学符号与原版可能存在差异，请打开原版复核。</small>`,'',null,true)
    reader={source,evidence,index:evidence?.block||0,filter:''}
    readPage(reader.index)
  }
  function find(){
    const q=value('readQuery').trim().toLocaleLowerCase()
    sane(q,'请输入需要查找的文字。')
    const {blocks}=reader.source
    for(let k=1;k<=blocks.length;k++){
      const n=(reader.index+k)%blocks.length
      if(blocks[n].text.toLocaleLowerCase().includes(q)){
        reader.filter=q;reader.evidence=null;readPage(n);return
      }
    }
    throw Error('可读原文中未找到这段文字。')
  }
  function pin(i){
    const {source}=reader,c=activeClaim(),b=source.blocks[i]
    const options=sentences(b.text)
    sane(c&&source.id===c.result.sourceId&&options.length,'请从当前条目对应的原文中选择。')
    modal('手动摘录原句',`<p>${esc(b.where)}</p><div class="ci-vlist">${options.map((o,j)=>`<label class="ci-check"><input type="radio" name="pin" value="${j}" ${j===0?'checked':''}><span>${esc(o.text)}</span></label>`).join('')}</div><small>摘录最多 480 个字符，作为复核记录单列。不会改变原有判断。</small>`,'保存摘录',()=>{
      const p=options[+dialog.querySelector('input:checked').value]
      if(s.suggestions[c.id]?.manualEvidence)delete s.suggestions[c.id]
      noteFor(c.id).pinned={sourceId:source.id,where:b.where,block:i,from:p.from,to:Math.min(p.to,p.from+480),quote:p.text.slice(0,480)}
      close();draw();toast('已添加手动证据。')
    },true)
  }
  function exportReport(){
    modal('导出参考文献核查报告',`<p>导出包含书目、被核查语句、候选证据摘录、模型建议与人工备注。没有完整文稿或整篇原文，请按敏感资料管理。</p>
      ${button('html','可阅读报告 · HTML','outline','download')}${button('csv','问题与观点清单 · CSV','outline','table')}${button('json','结构化核查记录 · JSON','outline','text')}${button('txt','参考文献列表 · TXT','outline','text')}`)
  }
  async function copy(text){
    try{await navigator.clipboard.writeText(text);toast('已复制。')}
    catch{modal('请在下方选择并复制',area('copy',text,'复制内容',8));dialog.querySelector('textarea').select()}
  }
  function exportOne(kind){
    const suffix='论文核查助手-参考文献-'+new Date().toISOString().slice(0,10)+'.'+kind
    if(kind==='html')saveFile(citeHTML(s),suffix,'text/html;charset=utf-8')
    if(kind==='csv')saveFile(citeCSV(s),suffix,'text/csv;charset=utf-8')
    if(kind==='json')saveFile(JSON.stringify(snapshot(s),null,2),suffix,'application/json')
    if(kind==='txt')saveFile(bibliographyText(s),suffix,'text/plain;charset=utf-8')
    close()
  }
  async function action(a){
    const {ci:k,key,index}=a.dataset,d=s.draft
    if(k==='cancel'){abort?.abort();return}
    if(abort)return
    switch(k){
      case 'leave':close();dialog.remove();return leave()
      case 'dismiss':return close()
      case 'submit':return submit?.()
      case 'help':return modal('如何核查一条引用',`<h3>先确认这篇文献是谁</h3><p>提供主稿和文后书目。支持 [1, 3–5]、数字上标与作者年份。核对标记与条目，使用书目详情修正识别或匹配问题。有完整出版记录仍需查看撤稿、更正和版本信息。</p>
        <h3>再看它能支持多少</h3><p>提供可读原文，或在 DSH 中确认查库并读取开放全文。每个观点与每篇引文单独检查。展开其他候选句，回到上下文，核对研究对象、方向、显著性和数据。“优先复核”只提示可能的差异。若目标句不在候选中，可在原文搜索并手动摘录，再选择用摘录复核。</p>
        <p>“直接支持”仅表示可读范围内匹配明确。“部分支持”可能缺少限定条件或只有摘要。“未找到支持证据”限于当前可读内容。“证据不足”需补充材料。“与原文矛盾”是优先复核提示。规则与模型均可能误判。</p>
        <h3>最后按投稿指南复核</h3><p>内置规则覆盖常见期刊文献的可读字段，细分栏目要求、特殊类型、编号域和字体需对照具体指南。PDF 多栏、图像或图表中的信息可能提取不完整。扫描件需先进行文字识别。</p>
        <h3>材料与隐私</h3><p>默认本地运算。DSH 查库、开放正文、单条模型复核分别确认。外部链接仅在点击后打开。导出报告可能含敏感摘录。关闭应用后不保存核查状态。</p>`)
      case 'reset':return modal('清空参考文献工作区','<p>将清除本次参考文献的输入、报告、摘录与备注。数据和图片核查保持原样。</p>','确认清空',()=>{close();docFiles.clear();s=fresh(!!rpc,s.incoming);draw(true)})
      case 'run':case 'demo':case 'openExample':
        if(s.report)return modal('重新开始核查','<p>将在新核查成功后替换报告、手动标注和联网结果。需要留存时，请先导出。</p>','重新开始',()=>start(k))
        return start(k)
      case 'setup':s.screen='setup';return draw(true)
      case 'resume':s.screen='report';return draw(true)
      case 'useMain':
        if(s.incoming.length===1)return addFiles('main',s.incoming)
        return modal('沿用已选文件',select('which',s.incoming.map((f,i)=>[i,safeName(f)]),0,'可用主稿'),'使用这份主稿',()=>{const f=s.incoming[+value('which')];close();addFiles('main',[f])})
      case 'selectMain':return $('[data-cfile=main]').click()
      case 'selectSource':return $('[data-cfile=source]').click()
      case 'guideFile':return $('[data-cfile=guide]').click()
      case 'removeMain':d.mainFile=null;return draw()
      case 'removeSource':if(+index<d.sourceFiles.length)d.sourceFiles.splice(+index,1);else d.pastes.splice(+index-d.sourceFiles.length,1);return draw()
      case 'pasteSource':return enterMaterial()
      case 'infer':sane(d.guide.trim(),'请先粘贴指南里的参考文献部分。');d.custom={...d.custom,...guideHints(d.guide)};draw();return toast('请核对提取出的规则与实际投稿要求。')
      case 'tab':return choose(key)
      case 'metric':return choose(key==='refs'?'refs':'claims','',['all','refs'].includes(key)?'':key)
      case 'clearFilter':return choose(s.pane)
      case 'showClaim':return choose('claims',key)
      case 'showRef':return choose('refs',key)
      case 'prev':case 'next':case 'choose':
        s.selected=key
        draw()
        if(k!=='choose')$('[data-clist]').scrollTop=0
        if(el.clientWidth<740)$('[data-cdetail]')?.scrollIntoView({block:'start'})
        else if(wrap.scrollTop>300)$('.ci-tabs')?.scrollIntoView({block:'start'})
        return
      case 'advance':{
        const rows=rowsOf(s),i=rows.findIndex(x=>x.id===s.selected)
        if(!rows.length)return
        s.selected=rows[(i+1)%rows.length].id;draw()
        $('.ci-tabs')?.scrollIntoView({block:'start'})
        $('.ci-item.active')?.scrollIntoView({block:'nearest'})
        return
      }
      case 'changeClaim':return changeClaim()
      case 'editEntry':return editEntry(key)
      case 'supply':return enterMaterial(key)
      case 'bind':return bind(key)
      case 'batch':return queryBooks()
      case 'checkOne':return queryBooks(key)
      case 'useRecord':return useRecord(key,+index)
      case 'getOA':return fetchOpen(key)
      case 'bulkOA':return fetchOpen()
      case 'ai':return ai()
      case 'aiPinned':return ai(true)
      case 'cueLocate':{const c=activeClaim();return openReader(getSource(c.result.sourceId),c.result.evidence[c.result.cue.index])}
      case 'reader':return openReader(getSource(key))
      case 'chainLocate':{
        const c=activeClaim(),s=getSource(c.result.sourceId),link=c.result.semantic?.chain?.[+index]
        sane(link&&located(s,link),'未能核对补充原句位置，请重新读取原文。')
        return openReader(s,link)
      }
      case 'locate':{const c=activeClaim();return openReader(getSource(c.result.sourceId),c.result.evidence[+index])}
      case 'pageNext':return readPage(reader.index+1)
      case 'pageBack':return readPage(reader.index-1)
      case 'find':return find()
      case 'pin':return pin(+index)
      case 'unpin':delete noteFor(s.selected).pinned;if(s.suggestions[s.selected]?.manualEvidence)delete s.suggestions[s.selected];return draw()
      case 'pdf':{
        const file=docFiles.get(reader.source.id),page=reader.source.blocks[reader.index]?.page
        if(!file||!page)return
        const url=URL.createObjectURL(new Blob([file],{type:'application/pdf'}))
        const link=document.createElement('a')
        link.target='_blank';link.rel='noopener noreferrer';link.href=url+'#page='+Number(page)
        document.body.append(link);link.click();link.remove()
        setTimeout(()=>URL.revokeObjectURL(url),90000);return
      }
      case 'list':return modal('参考文献清单',`<p>按文稿顺序展示。${s.report.entries.filter(x=>x.changed).length} 条可预览重排，其余保留原样。未核定的年份或条目请勿直接用于投稿。</p>
        <textarea data-copy-list readonly rows="12">${esc(bibliographyText(s))}</textarea><div class="ci-line">${button('copyAll','复制清单','outline compact')}${button('txt','导出 TXT','primary compact')}</div>`,'',null,true)
      case 'copyAll':return copy(bibliographyText(s))
      case 'copyRef':return copy(s.report.entries.find(x=>x.refId===key).text)
      case 'export':return exportReport()
      case 'html':case 'csv':case 'json':case 'txt':return exportOne(k)
    }
  }
  function change(t){
    const k=t.dataset.cfield
    if(!k||dialog.contains(t))return
    if(k==='status'){noteFor(s.selected).status=t.value;draw();return}
    if(k==='note'){noteFor(s.selected).text=t.value;return}
    if(k==='query'||k==='filter'){
      s[k]=t.value;s.selected=''
      const pos=t.selectionStart
      draw()
      if(k==='query'){
        const x=$('[data-cfield=query]');x.focus({preventScroll:true});x.setSelectionRange(pos,pos)
      }
      return
    }
    if(k.startsWith('custom.'))s.draft.custom[k.slice(7)]=t.type==='checkbox'?t.checked:t.value
    else if(Object.hasOwn(s.draft,k))s.draft[k]=t.value
    if(k==='journal')draw()
  }
  el.addEventListener('click',event=>{
    const a=event.target.closest('[data-ci]')
    if(!a)return
    event.preventDefault();event.stopPropagation()
    action(a).catch(showError)
  })
  el.addEventListener('input',e=>{
    if(!e.isComposing&&e.target.tagName!=='SELECT')change(e.target)
  })
  el.addEventListener('compositionend',e=>change(e.target))
  el.addEventListener('change',e=>{
    try{
      const t=e.target,role=t.dataset.cfile
      if(role==='guide'){guideFile(t.files[0]).catch(showError);return}
      if(role){addFiles(role,Array.from(t.files||[]));return}
      if(t.tagName==='SELECT')change(t)
    }catch(err){showError(err)}
  })
  el.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&e.target.dataset.cfield==='readQuery'){e.preventDefault();try{find()}catch(err){showError(err)}}
  })
  dialog.addEventListener('cancel',e=>{e.preventDefault();if(abort)abort.abort();else close()})
  for(const ev of ['dragenter','dragover','dragleave','drop'])el.addEventListener(ev,e=>{
    if(!e.dataTransfer?.types.includes('Files'))return
    e.preventDefault();e.stopPropagation()
    const target=e.target.closest('[data-cdrop]')
    if(!target||dialog.open)return
    target.classList.toggle('hover',ev==='dragenter'||ev==='dragover')
    if(ev==='drop')try{addFiles(target.dataset.cdrop,Array.from(e.dataTransfer.files))}catch(err){showError(err)}
  })
  return {open(files){if(dialog.parentNode!==el)el.append(dialog);s.incoming=files.filter(isDoc);draw(true)},dispose(){disposed=true;abort?.abort();close();docFiles.clear();s=fresh(false,[]);main.remove();dialog.remove()}}
}
