import {crc32,deflateSync} from 'node:zlib'
export function png({w,h,gray}){
  const be=i=>{const b=Buffer.alloc(4);b.writeUInt32BE(i);return b}
  const block=(k,d)=>{
    const body=Buffer.concat([Buffer.from(k),d])
    return Buffer.concat([be(d.length),body,be(crc32(body))])
  }
  const raster=Buffer.alloc((w+1)*h)
  for(let i=0;i<h;i++)raster.set(gray.subarray(i*w,i*w+w),i*(w+1)+1)
  const encoded=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    block('IHDR',Buffer.concat([be(w),be(h),Buffer.from([8,0,0,0,0])])),
    block('IDAT',deflateSync(raster)),block('IEND',Buffer.alloc(0))])
  return 'data:image/png;base64,'+encoded.toString('base64')
}
