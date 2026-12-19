import {packedNearest} from './packed.js'
// ORB uses 32-byte binary descriptors. Pack the distance and the train
// row together, so a tie keeps the original row order. The largest
// descriptor set constructed by the caller contains only 5,000 rows.
const pop=new Uint8Array(65536)
for(let i=1;i<pop.length;i++)pop[i]=pop[i>>1]+(i&1)
const count=x=>pop[x&65535]+pop[x>>>16]
function six(best,offset,entry){
  if(entry>=best[offset+5])return
  let k=offset+5
  while(k>offset&&best[k-1]>entry){best[k]=best[k-1];k--}
  best[k]=entry
}
export function nearest(A,B,self=false){
  if(A.length%8||B.length%8||Math.max(A.length,B.length)>65535*8)throw Error('Invalid ORB descriptor layout')
  if(!self){
    const matches=packedNearest(A,B)
    if(matches)return matches
  }
  const stride=self?6:2,best=new Uint32Array(A.length/8*stride)
  const triangle=self&&A===B
  if(self)best.fill(0x7fffffff)
  for(let i=0;i<A.length;i+=8){
    let first=0x7fffffff,next=0x7fffffff
    const a=A[i],b=A[i+1],c=A[i+2],d=A[i+3],e=A[i+4],f=A[i+5],g=A[i+6],h=A[i+7]
    const index=i>>>3
    // For within-image comparisons of the same descriptor plane the
    // matrix is symmetric. Reflect the result without recomputing it.
    for(let j=triangle?i:0;j<B.length;j+=8){
      const t=count(a^B[j])+count(b^B[j+1])+count(c^B[j+2])+count(d^B[j+3])+
         count(e^B[j+4])+count(f^B[j+5])+count(g^B[j+6])+count(h^B[j+7])
      const entry=(t<<16)|(j>>>3)
      if(self){
        six(best,index*6,entry)
        if(triangle&&i!==j)six(best,(j>>>3)*6,(t<<16)|index)
      }else if(entry<next){
        if(entry<first){next=first;first=entry}else next=entry
      }
    }
    if(!self){best[index*2]=first;best[index*2+1]=next}
  }
  return best
}
