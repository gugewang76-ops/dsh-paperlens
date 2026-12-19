import {simpleBars} from './bars.js'
import UTIF from 'utif2'
import {LIMIT,sha,sane,warn,imageFig,errorText} from './model.js'

const sizeOK=(width,height)=>sane(width>0&&height>0&&width*height<=LIMIT.pixels&&Math.max(width,height)<=40000,'图片尺寸超出限制，请导出较小的副本。')
function nativeDimensions(bytes) {
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  if(bytes.length<24)return
  if(v.getUint32(0)===0x89504e47)return [v.getUint32(16),v.getUint32(20)]
  if(v.getUint16(0)===0x4749)return [v.getUint16(6,true),v.getUint16(8,true)]
  if(v.getUint16(0)===0x424d&&v.getUint32(14,true)>=40&&bytes.length>=26)return [v.getUint32(18,true),Math.abs(v.getInt32(22,true))]
  if(v.getUint16(0)===0xffd8) {
    for(let i=2;i+9<bytes.length;){
      if(bytes[i]!==255)break
      const m=bytes[i+1]
      if(m===255){i++;continue}
      if(m===0xda||m===0xd9)break
      if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(m))return [v.getUint16(i+7),v.getUint16(i+5)]
      const length=v.getUint16(i+2)
      if(length<2)break
      i+=length+2
    }
  }
  if(v.getUint32(0)===0x52494646&&bytes.length>=30&&v.getUint32(8)===0x57454250){
    if(v.getUint32(12)===0x56503858)return [1+(v.getUint32(24,true)&0xffffff),1+(v.getUint32(26,true)>>>8)]
    if(v.getUint32(12)===0x5650384c)return [1+(v.getUint32(21,true)&0x3fff),1+((v.getUint32(21,true)>>>14)&0x3fff)]
    if(v.getUint32(12)===0x56503820)return [v.getUint16(26,true)&0x3fff,v.getUint16(28,true)&0x3fff]
  }
}
export function fromRaw(raw) {
  if(raw.bitmap)return raw.bitmap
  const {width:w,height:h,data}=raw
  sizeOK(w,h)
  const out=new Uint8ClampedArray(w*h*4)
  if(data.length===out.length)out.set(data)
  else if(data.length===w*h*3){
    for(let i=0,j=0;i<data.length;i+=3,j+=4){out[j]=data[i];out[j+1]=data[i+1];out[j+2]=data[i+2];out[j+3]=255}
  }else if(data.length===w*h||data.length===Math.ceil(w/8)*h){
    for(let i=0;i<w*h;i++){
      const v=data.length===w*h?data[i]:(data[Math.floor(i/w)*Math.ceil(w/8)+(i%w>>3)]&(128>>(i%w%8)))?255:0
      out[4*i]=out[4*i+1]=out[4*i+2]=v;out[4*i+3]=255
    }
  }else throw new Error('暂不支持此像素格式。')
  const canvas=new OffscreenCanvas(w,h)
  canvas.getContext('2d').putImageData(new ImageData(out,w,h),0,0)
  return canvas
}
export function imageCollector(r,frames) {
  async function register(img,name,digest,file,source,fig='') {
    if(frames.length>=LIMIT.images){warn(r,name,'已达图片数上限，此图未检查。');return}
    const width=img.width,height=img.height
    sizeOK(width,height)
    const scale=Math.min(1,LIMIT.imageEdge/Math.max(width,height))
    const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale))
    const canvas=new OffscreenCanvas(w,h)
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.imageSmoothingQuality='high'
    ctx.drawImage(img,0,0,w,h)
    const raw=ctx.getImageData(0,0,w,h).data,gray=new Uint8Array(w*h)
    for(let i=0,j=0;i<raw.length;i+=4,j++)gray[j]=(77*raw[i]+150*raw[i+1]+29*raw[i+2]+128)>>8
    const pix=scale===1?await sha(raw):null,id=frames.length
    const preview=await canvas.convertToBlob({type:'image/jpeg',quality:.9})
    frames.push({id,w,h,width,height,name,gray,digest,pix})
    const bars=simpleBars(raw,w,h)
    r.images.push({id,name,file,source,width,height,w,h,preview,bars,fig:fig||imageFig(name),digest})
    return id
  }
  async function read(bytes,name,file,source='独立图片',knownDigest='') {
    const ids=[]
    if(frames.length>=LIMIT.images){warn(r,name,'已达图片数上限，此图未检查。');return ids}
    const digest=knownDigest||await sha(bytes)
    const tiff=bytes[0]===73&&bytes[1]===73||bytes[0]===77&&bytes[1]===77
    if(tiff){
      const buf=bytes.byteLength===bytes.buffer.byteLength?bytes.buffer:bytes.slice().buffer
      const ifds=UTIF.decode(buf)
      sane(ifds.length>0,'未找到 TIFF 图层。')
      for(let j=0;j<ifds.length;j++){
        if(frames.length>=LIMIT.images){warn(r,name,'其余 TIFF 页超过上限。');break}
        const layer=ifds[j],label=name+(ifds.length>1?' · 第 '+(j+1)+' 页':'')
        try{
          sizeOK(layer.t256?.[0],layer.t257?.[0])
          sane((layer.t277?.[0]||1)<=5&&(layer.t258?.[0]||8)<=32,'暂不支持此 TIFF 通道数或位深。')
          UTIF.decodeImage(buf,layer,ifds)
          const bytes8=UTIF.toRGBA8(layer)
          sane(bytes8?.length===layer.width*layer.height*4,'未能还原 TIFF 像素。')
          const canvas=fromRaw({width:layer.width,height:layer.height,data:bytes8})
          ids.push(await register(canvas,label,ifds.length===1?digest:null,file,source))
          canvas.width=1;canvas.height=1
          delete layer.data
        }catch(e){warn(r,label,errorText(e))}
      }
      warn(r,name,'TIFF 按可解码的 8 位显示图比对，原始高位深、空间标定和多通道含义需另核。')
    }else{
      const size=nativeDimensions(bytes)
      if(size)sizeOK(...size)
      sane(!!size,'不支持或损坏的图像，建议导出 PNG 或 JPEG。')
      if(bytes[0]===71&&bytes[1]===73)warn(r,name,'GIF 只检查首帧。')
      const bitmap=await createImageBitmap(new Blob([bytes]),{imageOrientation:'from-image'})
      try{ids.push(await register(bitmap,name,digest,file,source))}
      finally{bitmap.close()}
    }
    return ids.filter(x=>x!=null)
  }
  return {register,read}
}
