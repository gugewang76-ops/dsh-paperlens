import {viewPage} from './fragment-view.mjs'

export function filamentPage({version,list,evaluations,time,missSummary}){
  const examples=list.map(r=>{
    const [caption,a,b]=r.explanation
    const flatten=series=>[0,1].flatMap(order=>[0,1].map(filter=>{
      const z=series[filter][order]
      return z.match?{...z.match,err:z.err}:null
    }))
    return {name:r.name,caption,note:a+b,reverse:r.reverse,t:r.t,
      images:r.images.map(f=>f.data),w:r.images[0].w,h:r.images[0].h,
      earlier:flatten(r.results[0]),results:flatten(r.results[1])}
  })
  return viewPage({examples,orders:true,version,filament:true,records:[],controls:[],timing:time,evaluations,missSummary,
    headline:'四处旧漏检在两种上传顺序和两种标注设置下均已定位。选择一组图片，切换过滤和顺序，对比两个版本的实测结果。'})
}
