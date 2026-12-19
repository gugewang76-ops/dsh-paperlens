// More difficult cases, counted separately from the UI and held-out runs.
// Pillow is used solely as an in-memory JPEG codec for these inputs.
import {symbols} from '../src/study-legend.js'
import {execFileSync} from 'node:child_process'
import {synthetic,annotate,copyPatch} from '../src/study-images.js'

const codec='from PIL import Image\nimport sys,io\nw,h,q=map(int,sys.argv[1:])\n' +
  "im=Image.frombytes('L',(w,h),sys.stdin.buffer.read())\nb=io.BytesIO()\n" +
  "im.save(b,format='JPEG',quality=q)\nb.seek(0)\nsys.stdout.buffer.write(Image.open(b).tobytes())"
function jpeg(f,quality){
  f.gray=new Uint8Array(execFileSync('python3',['-c',codec,String(f.w),String(f.h),String(quality)],{input:f.gray}))
}
export async function runEdges(type,run,held=false){
  const tests=[
    ['single',0,1,78,55,false,false,0],
    ['small-turn',12,.95,95,72,false,false,0],
    ['small-within',0,1,94,68,true,false,0],
    ['small-flip',-6,.96,130,75,false,true,0],
    ['jpeg92',11,.94,211,157,false,false,92],
    ['jpeg82',-15,.91,223,171,false,false,82],
    ['jpeg-within',0,1,199,142,true,false,87],
    ['jpeg-weak',8,.97,224,170,false,false,90],
    ['weak-small',6,.97,139,97,false,false,0]
  ]
  const seed=held?619307:595667
  const source=(n,weak=false)=>synthetic(type,seed+n,{thin:weak,faded:weak})
  for(const [i,[name,angle,scale,w,h,self,mirror,quality]] of tests.entries()){
    const weak=name.includes('weak')
    const a=source(i*113,weak),b=self?a:source(i*113+57,weak)
    const truth={source:0,target:self?0:1,sx:held?156:96,sy:held?169:80,dx:held?390:408,dy:held?124:208,w,h,
      angle:held?-angle:angle,scale,mirror}
    if(h>125){truth.sy=held?170:145;truth.sx=held?167:143;truth.dx=held?394:401;truth.dy=held?153:200}
    copyPatch(a,b,truth)
    const pair=self?[a]:[a,b]
    pair.forEach(f=>{annotate(f,type);if(quality)jpeg(f,quality)})
    await run(type,name,pair,[truth],self)
  }
  for(const [i,name] of ['common-keys','independent-jpeg','independent-weak-jpeg'].entries()){
    const frames=[source(7000+40*i,i===2),source(7007+40*i,i===2)]
    for(const f of frames){
      annotate(f,type)
      if(!i)symbols(f,type)
      else jpeg(f,88)
    }
    await run(type,name,frames,[])
  }
}
