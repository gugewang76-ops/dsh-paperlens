import {createElement as h,useRef,useLayoutEffect} from 'react'
import {createPaperLens} from './app.js'

export const name='paperlens-ui'
export const inject=['slots','layout','connection']
const id='paperlens'
function PanelIcon({size=18}){
  return h('svg',{width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},
    h('path',{d:'M8 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9l5 5v2M13 3v6h6M7 8h2'}),
    h('circle',{cx:14,cy:15,r:5.1}),h('path',{d:'m18 19 3 3m-9-7 1.5 1.5L16 14'}))
}
export function apply(ctx){
  let app
  function MainPanel(){
    const ref=useRef(null)
    useLayoutEffect(()=>{
      // Preserve the review in this tab while the user visits a different
      // DSH panel. Disposing the plugin releases files and object URLs.
      if(!app)app=createPaperLens(__paperlensLoad,(endpoint,payload,signal)=>ctx.connection.rpc.call('/paperlens-ref',endpoint,payload,signal))
      ref.current.replaceChildren(app.holder)
      return ()=>{app?.holder.remove()}
    },[])
    return h('div',{ref,'data-paperlens':'panel',style:{height:'100%',width:'100%',minWidth:0,minHeight:0,overflow:'hidden'}})
  }
  ctx.effect(()=>()=>{app?.dispose();app=null})
  ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:id},MainPanel))
  ctx.slots.inject('sidebar.panellist',()=>ctx.slots.register({
    name:'sidebar.panellist',id,order:20,label:()=> '论文核查助手'
  },PanelIcon))
}
