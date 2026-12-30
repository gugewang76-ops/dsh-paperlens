import {makeLiteratureClient} from './cite-external.js'
import {assistantInstruction,safePacket,checkSuggestion} from './cite-assist.js'
export const name='paperlens'
export const serviceChannel='/paperlens-ref'
function route(ctx){
  const model=ctx.get('agentDefaultModel')?.currentSelection?.()
  const llm=ctx.get('llm')
  if(!model?.provider||!model.model||!llm?.prepareCall)return null
  return {label:String(model.provider).slice(0,70)+' / '+String(model.model).slice(0,100),model,llm}
}
export async function askSelected(ctx,raw,selection,signal){
  const packet=safePacket(raw)
  const r=route(ctx)
  if(!r||r.label!==selection)throw Error('模型未配置或已变更，请重新预览。')
  const call=await r.llm.prepareCall({...r.model,maxTokens:1400},signal)
  const message={role:'user',id:crypto.randomUUID(),content:[{type:'text',text:JSON.stringify(packet)}],source:{kind:'paperlens-evidence'}}
  const options={...call.config,system:assistantInstruction,messages:[message],tools:[],purpose:'paperlens-evidence',signal}
  let text='',completed='',done=false
  for await(const chunk of call.stream(options)){
    signal.throwIfAborted()
    if(chunk.type==='text-delta')text+=chunk.text
    if(chunk.type==='block-end'&&chunk.block?.type==='text')completed+=chunk.block.text
    if(chunk.type==='tool-call-delta'||chunk.type==='block-start'&&chunk.blockType==='tool-call'||text.length>7000||completed.length>7000)throw Error('该次模型输出无法复核。')
    if(chunk.type==='finish')done=chunk.reason?.kind==='stop'
  }
  if(!done)throw Error('模型没有完整返回，未采用。')
  return {...checkSuggestion(completed||text,packet),model:r.label,at:new Date().toISOString()}
}
const failure=message=>({ok:false,error:{code:'paperlens/unavailable',message,details:{}}})
export function handler(ctx,client=makeLiteratureClient()){
  let active=0,modelBusy=false
  return async(endpoint,raw,signal,peer)=>{
    if(peer?.principal?.kind!=='owner'||active>=3)return failure('仅当前 DSH 用户可用，或仍有请求在运行。')
    if(endpoint==='options'){
      let model=''
      try{model=route(ctx)?.label||''}catch{}
      return {ok:true,value:{model,literature:true}}
    }
    if(!['lookup','read','review'].includes(endpoint)||raw?.confirmed!==endpoint)return failure('尚未确认本次操作。')
    if(endpoint==='review'&&modelBusy)return failure('已有模型核查正在运行。')
    active++;if(endpoint==='review')modelBusy=true
    try{
      const timed=AbortSignal.any([signal,AbortSignal.timeout(endpoint==='review'?110000:endpoint==='read'?124000:85000)])
      timed.throwIfAborted()
      const value=endpoint==='lookup'?await client.lookup(raw.query,timed):
        endpoint==='read'?await client.readOpen(raw.query,timed):
        await askSelected(ctx,raw.packet,raw.model,timed)
      return {ok:true,value}
    }catch(e){
      // Never return a URL, API response, private credential or model trace.
      if(e?.name==='AbortError'||e?.name==='TimeoutError')return failure(endpoint==='read'?'开放全文读取超时或已停止。请稍后重试，也可提供有权限的本地原文。':'本次请求已停止或超时。')
      const message=String(e?.message||'')
      if(/^(?:未确认开放获取资格|返回全文的编号|未取得可核实|未通过文献查询|模型引文无法|模型没有完整返回|模型答复缺少|模型未配置或已变更|答复格式不可核验)[\u4e00-\u9fff，。、]{1,70}$/.test(message))return failure(message)
      return failure(endpoint==='review'?'模型复核未完成，请检查 DSH 默认模型和配额。':'查询未完成，请检查网络，或使用本地原文。')
    }finally{active--;if(endpoint==='review')modelBusy=false}
  }
}
export function apply(ctx){
  // Optional. A missing connection leaves all offline review tools available.
  ctx.inject(['connection','webServer'],child=>{
    if(child.connection?.rpc?.handle)child.connection.rpc.handle(serviceChannel,handler(child))
  })
}
