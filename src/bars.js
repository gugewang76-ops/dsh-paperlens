// Candidate endpoints for a very specific case: two solid rectangular bars
// of similar width, with a common bottom (or left) edge on a light page.
// Never infer a group label, unit, direction or calibrated value here.
export function simpleBars(rgba,w,h) {
  if(w<125||h<125)return
  let bright=0,total=0
  for(let i=0;i<w*h;i+=13){
    total++
    const offset=4*i
    if(rgba[offset]>232&&rgba[offset+1]>232&&rgba[offset+2]>232)bright++
  }
  if(bright<.40*total)return

  function search(horizontal){
    const W=horizontal?h:w,H=horizontal?w:h
    const off=(x,y)=>4*(horizontal?x*w+y:y*w+x)
    const similar=(k,j)=>Math.abs(rgba[k]-rgba[j])<13&&Math.abs(rgba[k+1]-rgba[j+1])<13&&Math.abs(rgba[k+2]-rgba[j+2])<13
    const regions=[]
    let live=[]
    for(let y=0;y<H;y++){
      live=live.filter(item=>item.end>=y-3)
      for(let x=0;x<W;){
        const start=x,k=off(x,y)
        if(Math.min(rgba[k],rgba[k+1],rgba[k+2])>206){x++;continue}
        x++
        while(x<W&&similar(k,off(x,y)))x++
        const width=x-start
        if(width<Math.max(10,.035*W)||width>W*.38)continue
        let box=live.find(e=>e.end!==y&&Math.abs(e.left-start)<=2&&Math.abs(e.right-x)<=2&&similar(e.k,k))
        if(!box) {
          box={left:start,right:x,top:y,end:y,rows:0,k}
          regions.push(box);live.push(box)
        }
        box.rows++;box.end=y
      }
    }
    const boxes=regions.filter(box=>box.end-box.top>=Math.max(14,H*.075)&&box.rows/(box.end-box.top+1)>.88&&box.top>=3&&box.end<H-3)
      .sort((a,b)=>a.left-b.left)
    if(boxes.length!==2)return
    const [a,b]=boxes,widthA=a.right-a.left,widthB=b.right-b.left
    if(Math.min(widthA,widthB)/Math.max(widthA,widthB)<.84||b.left-a.right<W*.015)return
    if(a.left<W*.035||b.right>W*.98||b.right-a.left<W*.22)return
    const baseA=horizontal?a.top:a.end,baseB=horizontal?b.top:b.end
    if(Math.abs(baseA-baseB)>Math.max(3,H*.013))return
    if(horizontal?baseA>.47*H:baseA<.53*H)return
    const x=(a.left+a.right)/(2*W),u=(b.left+b.right)/(2*W)
    return horizontal?{axis:'right',points:[[a.end/H,x],[b.end/H,u]]}:{axis:'up',points:[[x,a.top/H],[u,b.top/H]]}
  }
  const ver=search(false),hor=search(true)
  if(!!ver!==!!hor)return ver||hor
}
