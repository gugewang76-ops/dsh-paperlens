import {examples,synthetic,annotate} from './study-images.js'

export const legendExample={name:'仅共用图例',short:'图例对照',note:'两张独立条带图，共用标号和图例'}
export const studyOptions={...examples,legend:legendExample}
export function symbols(f,type){
  // Repeated circular keys and bars at the same coordinates. Foreground
  // symbols are deliberately identical. All underlying data are independent.
  for(let j=0;j<2;j++)for(let i=0;i<4;i++){
    const x=345+i*43,y=53+40*j
    for(let dy=-9;dy<=9;dy++)for(let dx=-9;dx<=9;dx++){
      const d=Math.hypot(dx,dy)
      if(d<=7.2)f.gray[(y+dy)*f.w+x+dx]=type==='sparse'?230-25*i:20+19*i
      if(dy>=-1&&dy<=1&&dx>=-7)f.gray[(y+dy)*f.w+x+dx+19]=type==='sparse'?237:19
    }
  }
}

export function legendImages(){
  // Same no-copy pair as the first shared-symbol negative in study-edge.
  const frames=[0,7].map((offset,i)=>{
    const f=annotate(synthetic('blot',595667+7000+offset),'blot')
    symbols(f,'blot')
    f.name=legendExample.short+'-'+'AB'[i]+'.png'
    return f
  })
  return {frames,targets:[]}
}
