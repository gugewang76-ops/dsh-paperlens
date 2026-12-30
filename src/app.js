import {studyFiles,paintSwatches} from './study-media.js'
import {scoreStudy} from './study-score.js'
import {keepEvidence,boundResult} from './bindings.js'
import {LIMIT,errorText} from './model.js'
import {demoFiles} from './demo.js'
import {analyze} from './runner.js'
import {header,landing,progressView,reportView,modal,filteredIssues,markedResult,selectedImage} from './views.js'
import {saveFile,exportHtml,exportCsv,exportJson} from './evidence.js'
import css from './ui.css'
import citeCss from './cite-ui.css'
import {createCitationPanel} from './cite-app.js'

const valid=/\.(?:xlsx|csv|tsv|txt|md|docx|pdf|jpe?g|tiff?|png|gif|webp|bmp)$/i
const imageLoad=async url=>{const img=new Image();img.src=url;await img.decode();return img}

async function align(root,s) {
  const entry=s.report?.findings.find(x=>x.id===s.active)
  if(!entry||entry.kind!=='images')return
  const data=entry.data,canvas=root.querySelector('.pl-dialog canvas[data-align]')||root.querySelector('canvas[data-align]')
  if(!canvas)return
  const [a,b]=await Promise.all([imageLoad(s.urls[data.source]),imageLoad(s.urls[data.target])])
  if(!canvas.isConnected)return
  const ctx=canvas.getContext('2d')
  // Display in A's frame. Inverse mapping brings B back to the same coordinates.
  const transform=new DOMMatrix(data.matrix).inverse()
  const xs=data.areaA.map(pt=>pt[0]*a.width),ys=data.areaA.map(pt=>pt[1]*a.height)
  const left=Math.floor(Math.max(0,Math.min(...xs)-25)),top=Math.floor(Math.max(0,Math.min(...ys)-25))
  const w=canvas.width=Math.ceil(Math.min(a.width,Math.max(...xs)+25)-left)
  const h=canvas.height=Math.ceil(Math.min(a.height,Math.max(...ys)+25)-top)
  const draw=()=>{
    ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1
    ctx.clearRect(0,0,w,h);ctx.translate(-left,-top);ctx.drawImage(a,0,0)
    ctx.globalAlpha=s.mode==='align'?s.mix/100:1
    if(s.mode==='diff')ctx.globalCompositeOperation='difference'
    ctx.transform(transform.a,transform.b,transform.c,transform.d,transform.e,transform.f)
    ctx.drawImage(b,0,0)
  }
  draw()
  canvas.refresh=draw
}
const startState=()=>({
  files:[],report:null,studies:null,urls:[],working:false,demo:false,tab:'issues',kind:'',status:'',query:'',active:'',
  mode:'side',mix:50,boxes:true,numericQuery:'',onlyRepeat:false,exact:true,numPage:0,
  claim:0,binding:false,bindTable:'',bindA:'',bindB:'',chart:null,axis:'up',reverse:false,marks:[],modal:'',refPage:0,settings:false,
  options:{alpha:.05,self:true,mirrors:true,fine:true,filterAnnotations:true,includeMeta:false,outliers:true,longitudinal:false}
})

export function createPaperLens(load,rpc=null){
  const holder=document.createElement('div')
  holder.style.cssText='height:100%;width:100%;min-height:0;min-width:0;overflow:hidden;display:block;'
  const root=holder.attachShadow({mode:'open'})
  root.innerHTML='<style>'+css+citeCss+'</style><div class="pl" lang="zh-CN"><div data-body></div><div data-citations hidden></div><div data-layer></div><div role="status" aria-live="polite" class="pl-toast" hidden></div></div>'
  const $=selector=>root.querySelector(selector),wrap=$('.pl'),body=$('[data-body]'),layer=$('[data-layer]')
  let s=startState(),stopper=null,disposed=false,timer,previousFocus,ordinal=1
  const selected=()=>s.report?.findings.find(x=>x.id===s.active)
  const revoke=()=>{s.urls.forEach(url=>URL.revokeObjectURL(url));s.urls=[]}
  function toast(text){
    if(disposed)return
    const el=$('.pl-toast')
    el.textContent=text;el.hidden=false
    clearTimeout(timer)
    timer=setTimeout(()=>{el.hidden=true},4800)
  }
  const citeEl=$('[data-citations]')
  let beforeCite=0,citePanel
  function showCitations(){
    beforeCite=wrap.scrollTop
    if(!citePanel)citePanel=createCitationPanel(citeEl,{load,rpc,toast,leave:()=>{
      citeEl.hidden=true;body.hidden=false;wrap.scrollTop=beforeCite
    }})
    body.hidden=true;citeEl.hidden=false
    citePanel.open(s.files.map(x=>x.file))
  }
  function draw(keep=true) {
    if(disposed)return
    const scroll=keep?wrap.scrollTop:0, listScroll=keep?$('.pl-items')?.scrollTop:0
    const reviewScroll=keep?$('.pl-review')?.scrollTop:0
    body.innerHTML=header(s)+(s.working?progressView(s):s.report?reportView(s):landing(s))
    wrap.scrollTop=scroll
    if($('.pl-items'))$('.pl-items').scrollTop=listScroll||0
    if($('.pl-review'))$('.pl-review').scrollTop=reviewScroll||0
    align(root,s).catch(()=>toast('叠加图加载失败，请切回并排查看。'))
  }
  function dismiss(){
    layer.querySelector('dialog')?.close()
    layer.replaceChildren();s.modal=''
    if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true})
  }
  function dialog(name){
    if(!s.modal)previousFocus=root.activeElement
    else layer.querySelector('dialog')?.close()
    s.modal=name
    layer.innerHTML=modal(s)
    const el=layer.querySelector('dialog')
    el.addEventListener('cancel',event=>{event.preventDefault();dismiss();draw()})
    el.showModal()
    if(name==='studies')paintSwatches(el)
    if(name==='paste')$('[data-pasted]').focus()
    if(name==='expand')align(root,s).catch(()=>toast('无法加载图片。'))
  }
  function reset(keep=false){
    const files=keep&&!s.demo?s.files:[],opts=s.options
    clearTimeout(timer);$('.pl-toast').hidden=true
    revoke();s=startState();s.files=files;s.options=opts
    draw(false)
  }
  function choose(entries,folder=false){
    if(s.working||s.report)return
    const names=new Set(s.files.map(x=>x.name))
    const old=s.files.length
    let skipped=0,unsupported=0
    let sum=s.files.reduce((n,x)=>n+x.file.size,0)
    for(const file of entries){
      let name=file.webkitRelativePath||file.name
      if(folder&&(!valid.test(name)||/(^|\/)(?:~\$|\.)/.test(name))){unsupported++;continue}
      if(s.files.length>=LIMIT.files||file.size>LIMIT.fileBytes||sum+file.size>LIMIT.totalBytes){skipped++;continue}
      if(names.has(name)){
        const stem=name.replace(/(\.[^/.]+)$/,'')
        let n=2
        while(names.has(name))name=stem+' ('+(n++)+')'+file.name.slice(file.name.lastIndexOf('.')>=0?file.name.lastIndexOf('.'):file.name.length)
      }
      names.add(name);s.files.push({name,file});sum+=file.size
    }
    draw()
    if(skipped||unsupported||s.files.length===old)toast('已添加 '+(s.files.length-old)+' 份。'+(skipped?'超过数量或大小限制 '+skipped+' 份。':'')+(unsupported?'跳过不支持的格式或隐藏文件 '+unsupported+' 份。':''))
  }
  async function begin(demo=false) {
    if(s.working||s.report||(!demo&&!s.files.length))return
    clearTimeout(timer);$('.pl-toast').hidden=true
    s.working=true
    const type=typeof demo==='string'?demo:''
    s.demo=!!demo
    const ctrl=stopper=new AbortController()
    try{
      let sample
      if(type){
        sample=await studyFiles(type,ctrl.signal)
        ctrl.signal.throwIfAborted()
        s.files=sample.files
      }else if(demo){
        s.files=(await demoFiles()).map(file=>({file,name:file.name}))
        ctrl.signal.throwIfAborted()
      }
      draw(false)
      const review=(options,label='')=>analyze(s.files,options,load,({stage,index,total})=>{
        if(disposed||stopper!==ctrl)return
        const message=$('[data-progress]'),bar=$('progress')
        if(!bar)return
        message.textContent=label+stage+(total>1?' · '+index+' / '+total:'…')
        if(index>0&&total){bar.max=total;bar.value=index}else bar.removeAttribute('value')
      },ctrl.signal)
      let result
      if(sample){
        // Analyse the exact same files twice. Answer keys are consulted
        // only after both workers return and never enter the worker message.
        const settings={...s.options,self:true,mirrors:true,fine:true}
        const on=await review({...settings,filterAnnotations:true},'1 / 2　开启过滤 · ')
        const off=await review({...settings,filterAnnotations:false},'2 / 2　关闭过滤 · ')
        const {targets}=sample
        const meta={type,targets,on:scoreStudy(on,targets),off:scoreStudy(off,targets)}
        on.study={...meta,mode:'on'}
        off.study={...meta,mode:'off'}
        s.studies={on,off}
        result=on
      }else result=await review({...s.options})
      if(disposed||ctrl.signal.aborted)return
      s.report=result
      s.urls=result.images.map(x=>URL.createObjectURL(x.preview))
    }catch(e){
      if(demo)s.files=[]
      s.demo=false
      toast(e.name==='AbortError'?'检查已取消。':errorText(e))
    }finally{
      if(stopper===ctrl){stopper=null;s.working=false;draw(false)}
    }
  }
  function go(id) {
    if(!id)return
    s.active=id;s.mode='side';s.boxes=true;s.mix=50
    draw()
    if($('.pl-review'))$('.pl-review').scrollTop=0
    $('.pl-item.selected')?.scrollIntoView({block:'nearest'})
    if(wrap.clientWidth<790)$('.pl-review')?.scrollIntoView({block:'start'})
  }
  function tab(key){
    s.tab=key
    draw(false)
  }
  async function download(kind){
    const r=s.report
    const filename='论文核查助手-'+new Date().toISOString().replace(/\D/g,'').slice(0,14)+'.'+kind
    if(kind==='html')saveFile(await exportHtml(r),filename,'text/html;charset=utf-8')
    if(kind==='csv')saveFile(exportCsv(r),filename,'text/csv;charset=utf-8')
    if(kind==='json')saveFile(exportJson(r),filename,'application/json')
    dismiss()
    toast('已生成报告，请查看浏览器或 DSH 的下载位置。')
  }
  function keepMark(columns=false){
    const record=columns?boundResult(s):markedResult(s)
    if(!record)return
    keepEvidence(s.report,record)
    draw()
    toast(columns?'已记录指定列核对结果。再次记录可更新它。':'已记录本次标点结果。重新标点并记录可更新它。')
  }
  function clearSelection(){
    s.chart=null;s.marks=[];s.assisted=false;s.axis='up';s.reverse=false
    s.binding=false;s.bindTable=s.bindA=s.bindB=''
  }
  async function action(el){
    const {act,key,index,page}=el.dataset
    if(s.working&&!['stop','help','dismiss','template'].includes(act))return
    switch(act){
      case 'citations':return showCitations()
      case 'help':case 'back':case 'clear':case 'export':case 'expand':case 'paste':return dialog(act)
      case 'dismiss':dismiss();return draw()
      case 'confirm':{const keep=s.modal==='back';dismiss();return reset(keep)}
      case 'template':
        saveFile('\ufeff图号,组别,样本编号,信号\r\n1A,对照组,C1,10.2\r\n1A,对照组,C2,9.8\r\n1A,处理组,T1,6.3\r\n1A,处理组,T2,5.7\r\n','论文核查助手-分组示例.csv','text/csv;charset=utf-8')
        return
      case 'addpaste':{
        const value=$('[data-pasted]').value
        if(!value.trim()){$('[data-pasted]').focus();return}
        const f=new File([value],'粘贴材料-'+(ordinal++)+'.'+$('[data-pastetype]').value)
        dismiss();return choose([f])
      }
      case 'files':return $('[data-file]').click()
      case 'folder':return $('[data-folder]').click()
      case 'remove':s.files.splice(+index,1);return draw()
      case 'analyze':return begin()
      case 'demo':return begin(true)
      case 'studies':case 'truth':return dialog(act)
      case 'study':dismiss();return begin(key)
      case 'study-mode':{
        if(!s.studies||!['on','off'].includes(key)||s.report===s.studies[key])return
        const match=selected()?.data
        revoke()
        s.report=s.studies[key]
        s.urls=s.report.images.map(x=>URL.createObjectURL(x.preview))
        s.active=s.report.findings.find(x=>x.data?.source===match?.source&&x.data?.target===match?.target)?.id||''
        s.query=s.kind=s.status=''
        s.tab='issues';s.mode='side';s.mix=50;s.boxes=true
        draw()
        return
      }
      case 'stop':return stopper?.abort()
      case 'download':return download(key)
      case 'tab':return tab(key)
      case 'scope':return tab('coverage')
      case 'issue':return go(key)
      case 'issuepage':return go(filteredIssues(s)[Number(page)*80]?.id)
      case 'next':case 'prev':{
        const items=filteredIssues(s),i=items.findIndex(x=>x.id===s.active)
        return go(items[i+(act==='prev'?-1:1)]?.id)
      }
      case 'mode':s.mode=key;return s.modal?dialog(s.modal):draw()
      case 'toggleboxes':s.boxes=!s.boxes;return s.modal?dialog(s.modal):draw()
      case 'setstatus':if(selected()){selected().status=key;draw()}return
      case 'resetfilter':s.query=s.kind=s.status='';return draw()
      case 'numprev':s.numPage--;return draw()
      case 'numnext':s.numPage++;return draw()
      case 'allrefs':s.numKey=key;s.refPage=0;return dialog('allrefs')
      case 'refprev':s.refPage--;return dialog('allrefs')
      case 'refnext':s.refPage++;return dialog('allrefs')
      case 'seeclaim':{
        const linked=selected()?.data?.claim??s.report.claims.findIndex(x=>x.fig===key)
        if(linked<0){toast('此图号暂未识别出可核对的方向表述。');return}
        s.claim=linked;clearSelection()
        return tab('claims')
      }
      case 'autopoints':{
        const img=selectedImage(s,s.report.claims[s.claim])
        if(!img?.bars)return
        s.marks=img.bars.points.map(p=>[...p])
        if(key==='second')s.marks.reverse()
        s.assisted=true;s.axis=img.bars.axis
        return draw()
      }
      case 'undo':s.marks=[];s.assisted=false;return draw()
      case 'bind':s.binding=!s.binding;return draw()
      case 'keepcolumns':return keepMark(true)
      case 'keepmark':return keepMark()
    }
  }
  root.addEventListener('click',event=>{
    const el=event.target.closest('[data-act]')
    if(el){event.preventDefault();action(el).catch(e=>{dismiss();toast(errorText(e))});return}
    const chart=event.target.closest('[data-mark] svg')
    if(chart){
      const rect=chart.getBoundingClientRect()
      const coord=new DOMPoint(event.clientX,event.clientY).matrixTransform(chart.getScreenCTM().inverse())
      const {width,height}=chart.viewBox.baseVal
      if(!rect.width||coord.x<0||coord.y<0||coord.x>width||coord.y>height)return
      if(s.marks.length>=2)s.marks=[]
      s.assisted=false;s.marks.push([coord.x/width,coord.y/height]);draw()
    }
  })
  root.addEventListener('toggle',e=>{if(e.target.matches('.pl-opts'))s.settings=e.target.open},true)
  root.addEventListener('change',e=>{
    const el=e.target
    if(el.matches('[data-file],[data-folder]')){choose(Array.from(el.files||[]),el.hasAttribute('data-folder'));return}
    if(el.matches('[data-alpha]')){s.options.alpha=Number(el.value);return}
    if(el.dataset.opt){
      const k=el.dataset.opt
      if(Object.hasOwn(s.options,k))s.options[k]=el.checked
      else {s[k]=el.checked;s.numPage=0;draw()}
      return
    }
    if(el.dataset.select){
      const k=el.dataset.select
      s[k]=['claim','chart'].includes(k)?Number(el.value):el.value
      if(k==='claim')clearSelection()
      if(k==='chart'){s.marks=[];s.assisted=false;s.axis='up';s.reverse=false}
      if(k==='bindTable')s.bindA=s.bindB=''
      if(k==='status'||k==='kind'){s.active='';s.mode='side'}
      draw()
    }
  })
  function filter(el){
    const key=el.dataset.filter
    if(!key)return
    s[key]=el.value;s.numPage=0
    const pos=el.selectionStart
    draw()
    const input=$('[data-filter="'+key+'"]')
    if(input){input.focus({preventScroll:true});input.setSelectionRange(pos,pos)}
  }
  root.addEventListener('compositionend',e=>{if(e.target.dataset.filter)filter(e.target)})
  root.addEventListener('input',e=>{
    const el=e.target
    if(el.hasAttribute('data-note')&&selected())selected().note=el.value
    if(el.hasAttribute('data-mix')){
      s.mix=Number(el.value)
      const canvas=el.closest('.pl-img').querySelector('canvas')
      canvas?.refresh?.()
    }
    if(el.dataset.filter&&!e.isComposing)filter(el)
  })
  for(const event of ['dragenter','dragover','dragleave','drop'])root.addEventListener(event,e=>{
    if(!e.dataTransfer?.types.includes('Files'))return
    e.preventDefault();e.stopPropagation()
    const drop=$('[data-drop]')
    if(body.hidden||!drop||s.modal)return
    drop.classList.toggle('hover',event==='dragenter'||event==='dragover')
    if(event==='drop')choose(Array.from(e.dataTransfer.files))
  })
  // Do not route typing inside the panel to host chat shortcuts.
  root.addEventListener('keydown',e=>{if(e.target.closest('input,textarea,select,dialog'))e.stopPropagation()})
  draw(false)
  return {
    holder,
    dispose(){
      disposed=true;stopper?.abort();clearTimeout(timer)
      citePanel?.dispose();revoke();s=startState();root.replaceChildren();holder.remove()
    }
  }
}
