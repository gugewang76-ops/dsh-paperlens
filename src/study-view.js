import {studyOptions as examples} from './study-legend.js'
import {esc,figureCard} from './evidence.js'
import {icon} from './icons.js'

export function gallery(){
  return `<p>每组都会用同一批合成图检查两次，只改变标注过滤开关。</p>
    <div class="pl-study-menu">${Object.entries(examples).map(([id,item])=>`<button data-act="study" data-key="${id}" type="button">
      <canvas data-swatch="${id}" aria-hidden="true"></canvas><span><b>${item.name}</b><small>${item.note}</small></span>${icon('right',17)}
    </button>`).join('')}</div>
    <p class="pl-help">前三组各有一处跨图复制和一处图内复制。最后一组专门检查共用标注引起的误报。所有图像均为合成示例。</p>`
}
const labels={hit:'已定位',miss:'漏检',wrong:'位置不符'}
function choice(meta,id){
  const info=meta[id],picked=id===meta.mode
  const control=meta.type==='legend'
  const status=control?'<span>无预设复制</span>':info.tests.map((t,i)=>`<span class="${t.status==='hit'?'':'pl-missed'}">${i?'C 图内':'A → B'}　${labels[t.status]}</span>`).join('')
  return `<button data-act="study-mode" data-key="${id}" aria-pressed="${picked}" class="pl-study-choice">
    <b>${id==='on'?'开启':'关闭'}过滤</b>
    ${!info.complete?'<span class="pl-missed">检查未完成，请看范围提示</span>':`${status}<span class="${info.falseAlerts?'pl-missed':''}">误报 ${info.falseAlerts}/${control?3:4}</span>`}
    ${picked?icon('check',15):''}
  </button>`
}
export function studyPanel(meta){
  const t=meta.targets[0]
  const note=t?'A → B 旋转 '+t.angle+'°、缩放 '+t.scale+' 倍，C 图内平移。':'两张独立图共用标号和图例，任何重合提示均计为误报。'
  return `<section class="pl-study" aria-label="标注过滤对照">
    <div class="pl-study-head"><b>${esc(examples[meta.type].name)}</b>
    <span>${note}切换下方两组结果查看复核清单。</span>
    <button type="button" data-act="truth">${icon('layers',15)} ${t?'查看预设区域':'查看共用图例'}</button></div>
    <div class="pl-study-choices">${choice(meta,'on')}${choice(meta,'off')}</div>
  </section>`
}
function corners(f,t,target){
  const a=(target?t.angle:0)*Math.PI/180,z=target?t.scale:1
  const c=z*Math.cos(a),s=z*Math.sin(a)
  const x=target?t.dx:t.sx,y=target?t.dy:t.sy
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
    const w=a*t.w/2,h=b*t.h/2
    return [(x+c*w-s*h)/f.w,(y+s*w+c*h)/f.h]
  })
}
export function answerKey(s){
  const {study,images}=s.report
  if(!study.targets.length){
    const box=[[333,39],[506,39],[506,105],[333,105]].map(([x,y])=>[x/552,y/324])
    return '<p>两幅图的条带和底纹分别生成，只有顶部标号及框中的图例相同。图 A 内、图 B 内、A 与 B 三项均未预设数据复制。请对照开关结果核实提示落在哪里。</p><div class="pl-pair">'+
      images.map((f,i)=>figureCard(f,s.urls[i],box,'AB'[i],[],i?'#58f0db':'#ffd54a')).join('')+'</div>'
  }
  const sample=(t,target)=>{
    const id=target?t.target:t.source
    return figureCard(images[id],s.urls[id],corners(images[id],t,target),target?'目标':'来源',[],target?'#58f0db':'#ffd54a')
  }
  return `<p>黄框标出来源，绿框标出实际放入的位置。下图仅展示生成样例时记录的范围。复核清单中的框根据匹配点估算，可能更小。</p>
    ${study.targets.map((t,i)=>`<h3>${i?'C 图内复制':'A → B 跨图复制'}　·　${t.w} × ${t.h} 像素　·　旋转 ${t.angle}°　·　${t.scale} 倍</h3>
      <div class="pl-pair">${sample(t,false)}${sample(t,true)}</div>`).join('')}
    <p class="pl-help">定位正确需同时满足框中心落在预设区域内、中心映射误差小于 4 像素、角度误差小于 3°、缩放倍数误差小于 0.05 且镜像方向一致。误报统计 A 图内、B 图内、A 与 C、B 与 C 四项。</p>`
}
