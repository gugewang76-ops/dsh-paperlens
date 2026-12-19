// Shared deterministic field construction from the original challenge.
const rng=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32)
const color=x=>Math.min(255,Math.max(0,Math.round(x)))
function scene(type,seed){
  const w=616,h=430,random=rng(seed),gray=new Uint8Array(w*h)
  const layers=[2,5,9,19,41].map(d=>{
    const width=Math.ceil(w/d)+2,v=Float32Array.from({length:width*(Math.ceil(h/d)+2)},()=>(random()-.5)*2)
    return (x,y)=>{
      const i=Math.floor(x/d),j=Math.floor(y/d),u=x/d-i,t=y/d-j,k=j*width+i
      return (v[k]*(1-u)+v[k+1]*u)*(1-t)+(v[k+width]*(1-u)+v[k+width+1]*u)*t
    }
  })
  const weights=type==='rough'?[42,61,64,54,29]:type==='strands'?[14,35,59,90,95]:[2,2,5,20,32]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let n=0
    for(let i=0;i<5;i++)n+=weights[i]*layers[i](x,y)
    gray[y*w+x]=color(type==='strands'?50+135*Math.exp(-(n*n)/130)+n*.25:135+n)
  }
  return {w,h,width:w,height:h,gray,name:type+' '+seed}
}
export {scene,color,rng}
