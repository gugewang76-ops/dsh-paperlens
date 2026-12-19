import {sha,sane} from './model.js'
export async function spawnEngine(load){
  const {gzip,sha256}=await load()
  sane(globalThis.crypto?.subtle,'请用新版 Chrome 或 Edge 打开本地文件、localhost 或安全的 HTTPS 页面。')
  sane(typeof DecompressionStream==='function'&&typeof OffscreenCanvas==='function','浏览器版本太旧，请使用新版 Chrome 或 Edge。')
  const bytes=Uint8Array.from(atob(gzip),x=>x.charCodeAt(0))
  const source=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  sane(await sha(source)===sha256,'本地计算组件完整性校验失败，请重新安装。')
  const url=URL.createObjectURL(new Blob(['try{\n',source,'\n}catch(err){self.postMessage({type:"error",message:String(err.message).slice(0,200)})}'],{type:'text/javascript'}))
  try{return new Worker(url,{type:'classic',name:'论文核查助手'})}
  finally{URL.revokeObjectURL(url)}
}
export async function analyze(files,options,load,progress,signal){
  signal.throwIfAborted()
  const worker=await spawnEngine(load)
  try{
    signal.throwIfAborted()
    return await new Promise((resolve,reject)=>{
      const abort=()=>reject(new DOMException('已停止此次检查。','AbortError'))
      const start=performance.now()
      let timeout
      function resetTimer(){
        clearTimeout(timeout)
        timeout=setTimeout(()=>finish(false,new Error('此步骤长时间未响应，已停止。请缩小批次或检查损坏文件。')),150000)
      }
      function finish(ok,result){
        clearTimeout(timeout)
        signal.removeEventListener('abort',cancel)
        if(ok){result.elapsedMs=Math.round(performance.now()-start);resolve(result)}else reject(result)
      }
      const cancel=()=>{clearTimeout(timeout);abort()}
      signal.addEventListener('abort',cancel,{once:true})
      worker.onmessage=({data})=>{
        if(data.type==='progress'){resetTimer();progress(data)}
        if(data.type==='error')finish(false,new Error(data.message))
        if(data.type==='done')finish(true,data.report)
      }
      worker.onerror=e=>finish(false,new Error(e.message||'无法加载本地计算组件。'))
      worker.onmessageerror=()=>finish(false,new Error('报告读取失败，请减小本次检查范围。'))
      resetTimer()
      worker.postMessage({type:'review',files,options})
    })
  }finally{worker.terminate()}
}
