// Thin high-contrast structures often use all ORB features at a few
// junctions. Allocate a small, spatially balanced descriptor budget on
// such fields. Only call this after every established search has failed.
export function mixedTexture(p){
  if(p.weakField||p.forward.points.length<700||Math.min(p.w,p.h)<144)return false
  let quiet=0,edge=0,mid=0,n=0
  const g=p.gray,hist=new Uint32Array(256)
  for(let y=1;y<p.h;y+=4)for(let x=1;x<p.w;x+=4){
    const i=y*p.w+x,a=g[i],v=Math.max(Math.abs(a-g[i-1]),Math.abs(a-g[i-p.w]))
    if(v<=6)quiet++
    if(v>25)edge++
    if(a>15&&a<240)mid++
    hist[a]++;n++
  }
  return quiet>.28*n&&edge>.10*n&&mid>.65*n&&Math.max(...hist)<.16*n
}

export function distribute(cv,keys,desc,width){
  const cell=20,cols=Math.ceil(width/cell),groups=new Map()
  for(let i=0;i<keys.size();i++){
    const z=keys.get(i),{x,y}=z.pt
    const index=Math.floor(y/cell)*cols+Math.floor(x/cell)
    if(!groups.has(index))groups.set(index,[])
    groups.get(index).push({x,y,angle:z.angle,size:z.size,response:z.response,i})
  }
  const candidates=[]
  for(const block of groups.values()){
    block.sort((a,b)=>b.response-a.response)
    for(let i=0;i<Math.min(4,block.length);i++){
      const z=block[i]
      let priority=i
      for(let j=0;j<i;j++){
        const o=block[j]
        if(Math.abs(o.x-z.x)+Math.abs(o.y-z.y)<7)priority++
      }
      candidates.push({...z,priority})
    }
  }
  candidates.sort((a,b)=>a.priority-b.priority||b.response-a.response)
  const points=candidates.slice(0,750)
  const dst=new cv.Mat(points.length,32,cv.CV_8UC1)
  try{
    for(let j=0;j<points.length;j++){
      const k=32*points[j].i
      dst.data.set(desc.data.subarray(k,k+32),j*32)
    }
    return {points,desc:dst}
  }catch(e){dst.delete();throw e}
}
