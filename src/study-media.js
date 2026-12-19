import {legendImages} from './study-legend.js'
import {examples,synthetic,annotate,studyImages} from './study-images.js'

// Green pseudocolour preserves each original level when passed through
// the integer luma conversion used by raster.js. No hidden answer pixels.
export function pixelsOf(frame,colour){
  const rgba=new Uint8ClampedArray(frame.gray.length*4)
  for(let i=0,k=0;i<frame.gray.length;i++,k+=4){
    const v=frame.gray[i],d=colour?Math.min(Math.floor(v*.9),Math.floor((255-v)*1.38)):0
    const r=v-d,b=v-Math.floor(.7*d),g=v+Math.round((77*d+29*(v-b))/150)
    rgba[k]=r;rgba[k+1]=g;rgba[k+2]=b;rgba[k+3]=255
  }
  return rgba
}
function paint(canvas,frame,type){
  canvas.width=frame.w;canvas.height=frame.h
  const image=new ImageData(pixelsOf(frame,type==='sparse'),frame.w,frame.h)
  canvas.getContext('2d').putImageData(image,0,0)
}
export function paintSwatches(root){
  for(const el of root.querySelectorAll('[data-swatch]')){
    const type=el.dataset.swatch
    const frame=type==='legend'?legendImages().frames[0]:annotate(synthetic(type,examples[type].seed),type)
    paint(el,frame,type)
  }
}
export async function studyFiles(type,signal){
  const {frames,targets}=type==='legend'?legendImages():studyImages(type)
  const canvas=document.createElement('canvas'),files=[]
  try{
    for(const frame of frames){
      signal.throwIfAborted()
      paint(canvas,frame,type)
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
      if(!blob)throw Error('浏览器无法生成演示图，请重新打开页面。')
      const file=new File([blob],frame.name,{type:'image/png'})
      files.push({file,name:frame.name})
    }
    return {files,targets}
  }finally{canvas.width=1;canvas.height=1}
}
