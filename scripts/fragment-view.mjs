// Self-contained comparison page. No network, persistent storage or file input.
export function viewPage(data){
  const recovery=!!data.orders,filament=!!data.filament
  const title=filament?'加噪细线图':recovery?'三处漏检':'四处漏检'
  const intro=filament?data.headline:recovery?(data.headline||'原独立复验从 29 / 32 提升到 32 / 32。三组图片交换上传顺序、开关标注过滤，共 12 次均定位正确。'):'原通用测试从 56 / 60 提升到 60 / 60。以下四例在两种上传顺序和两种过滤设置下均正确定位。'
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>论文核查助手 · ${title}复查</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f3f8ff;color:#152e51;font:15px/1.68 'Microsoft YaHei UI','Noto Sans CJK SC',sans-serif;font-variant-numeric:tabular-nums}
main,header>div{margin:auto;width:min(1152px,94vw)}header{background:#ffffffed;border-bottom:1px solid #d7e6fa;color:#1a4079}header>div,.tools,.flex,nav,.knobs,footer{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
header>div{height:56px}header span{font-size:13px;color:#45628a}header b{letter-spacing:.5px;font-size:17px;display:flex;align-items:center;gap:9px}header b svg{height:32px;width:32px}h1,h2,p{margin:0}h1{font-size:clamp(23px,2.4vw,30px);font-weight:700;margin-top:21px}
.sub,footer{color:#475f80;font-size:14px}nav{margin:17px 0 13px;gap:9px}button,select,.open{cursor:pointer;font:inherit;color:inherit;border-radius:8px;border:1px solid #c4d9f2;background:white;padding:7px 14px}
button:hover,select:hover,.open:hover{border-color:#2e79d6}nav button{flex:1;text-align:left;padding:12px 15px;line-height:1.55}
nav b{display:block;color:#1a54a3;font-size:17px;letter-spacing:.5px}nav button[aria-pressed=true]{background:linear-gradient(128deg,#2774e6,#1453ba);color:white;border-color:#2367d4;box-shadow:0 4px 14px #1455bc26}nav button[aria-pressed=true] b{color:#d6edff}button:focus-visible,input:focus-visible,select:focus-visible,.open:focus-visible{outline:3px solid #2989e9;outline-offset:3px}
.box{background:white;border:1px solid #d8e6f8;border-radius:18px;padding:21px;margin-bottom:18px;box-shadow:0 7px 20px #2f588812}h2{font-size:18px}label{display:inline-flex;align-items:center;gap:5px}input{accent-color:#155ec8}input[type=checkbox]{width:16px;height:16px}
.tools{font-size:14px}.tools label{white-space:nowrap}.key{width:18px;margin-left:3px;border-top:3px solid #eb8620}.blue{border-top:3px dashed #029eb8}
.note{padding:12px 16px;border-left:3px solid #3780ea;margin:14px 0;background:#edf5ff}
#measure{display:grid;grid-template-columns:repeat(6,1fr);gap:12px;margin:12px 0}
#measure div{border-left:1px solid #d5e5f8;padding:0 12px}#measure div:first-child{border:0;padding-left:0}
#measure b{font-size:21px;display:block;line-height:1.4}#measure span{font-size:13px;color:#485f80}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:13px}
figure{margin:0;min-width:0}figcaption{display:flex;align-items:center;justify-content:space-between;font-size:14px;font-weight:600;padding:4px 0 7px}
.open{font-weight:400;padding:1px 8px;color:#1655aa;font-size:13px;text-decoration:none}
canvas{display:block;width:100%;background:#122745;border-radius:6px}#over{max-width:485px;aspect-ratio:1.72/1}
.zoom{display:grid;grid-template-columns:1fr 1.14fr;gap:25px;align-items:center}
.knobs{margin:16px 0 8px}.knobs button{font-size:14px;padding:6px 12px}.knobs button[aria-pressed=true]{background:#dfedff;border-color:#4a7fbe;color:#134e97}
.slider{width:100%;display:flex;gap:9px;font-size:14px;align-items:center}.slider input{flex:1;width:80px}
.test{overflow:auto}table{width:100%;border-collapse:collapse;text-align:right;white-space:nowrap;font-size:14px;margin-top:9px}
td,th{padding:8px 11px;border-bottom:1px solid #e2edf9}td:first-child,th:first-child{text-align:left}th{color:#425d81;font-weight:500;background:#f0f6ff}
footer{margin-bottom:30px}#comment{margin-top:12px}details{margin-top:15px}summary{cursor:pointer;color:#1659b3;font-weight:600}
@media(max-width:800px){.box{padding:14px}nav button{flex-basis:40%;font-size:13px;padding:9px}nav{gap:7px}header>div{gap:4px}header span{font-size:11px}h1{margin-top:14px}.pair,.zoom{grid-template-columns:1fr}.tools{gap:8px}#measure{grid-template-columns:repeat(3,1fr);gap:9px}#measure div:nth-child(4){border:0;padding:0}#measure b{font-size:17px}#measure div{padding:0 6px}.note{font-size:14px}#over{margin:auto}.slider{flex-wrap:wrap}}
@media print{header{background:transparent;color:#123}.box{break-inside:avoid}nav button[aria-pressed=false],.open{display:none}}
.compare{display:grid;grid-template-columns:1fr 1fr;gap:10px;line-height:1.5;margin:12px 0}.compare>div{background:#f5f8fd;border:1px solid #e0eaf9;border-radius:12px;padding:11px 14px;font-size:13px;color:#486285}.compare b{display:block;font-size:16px;color:#162f55;margin-top:4px}.compare>div:last-child{background:#edf5ff;border-color:#c3defe}.compare>div:last-child b{color:#115ab9}
.note{font-size:14px;line-height:1.75;border-radius:0 10px 10px 0}
canvas{display:block;max-width:100%}.box,.zoom>div,figure{min-width:0}
#eval td:nth-child(even){font-weight:600;color:#164f9b}#eval td:nth-child(2){font-weight:400;color:#536a87}
@media(max-width:650px){.compare{grid-template-columns:1fr}.compare b{font-size:14px}.box{padding:14px}.tools,.knobs{gap:8px}.tools select{max-width:100%;padding-inline:8px}header b{font-size:15px}h2{font-size:17px}nav b{font-size:14px}#measure b{font-size:15px}.tools label{padding:5px 0}.note{padding:10px 12px}}
</style></head><body>
<header><div><b><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96" role="img" aria-label="论文核查助手">
  <defs>
    <linearGradient id="plLogoBlue" x2=".74" y2="1">
      <stop stop-color="#65c9ff"/><stop offset=".48" stop-color="#3585f6"/><stop offset="1" stop-color="#2050c7"/>
    </linearGradient>
    <linearGradient id="plLogoPage" x2=".9" y2="1">
      <stop stop-color="#fff"/><stop offset="1" stop-color="#d9f2ff"/>
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="92" height="92" rx="24" fill="url(#plLogoBlue)"/>
  <path d="M31 18h23l14 14v34a8 8 0 0 1-8 8H31a8 8 0 0 1-8-8V26a8 8 0 0 1 8-8Z" fill="url(#plLogoPage)"/>
  <path d="M53 18v10a5 5 0 0 0 5 5h10" fill="#a0d7ff"/>
  <path d="M33 32h10m-10 9h8" stroke="#548ee9" stroke-width="4" stroke-linecap="round"/>
  <g stroke-linecap="round" stroke-linejoin="round">
    <path d="m66 66 11 11" stroke="#e4f7ff" stroke-width="9"/>
    <circle cx="55" cy="55" r="18" stroke="#244fbf" stroke-width="4.5" fill="#f7fcff"/>
    <path d="m47 55 5.6 5.5L63 49.7" stroke="#1972e0" fill="none" stroke-width="4.8"/>
  </g>
</svg>论文核查助手</b><span>合成测试　/　版本 ${data.version}</span></div></header>
<main>
<h1>${title}，逐图复查</h1>
<p class="sub">${intro}</p>
<nav aria-label="选择样例"></nav>
<section class="box">
<div class="flex"><h2 id="case"></h2>
<div class="tools">
<label><input type="checkbox" id="truth" checked><i class="key"></i>预设范围</label>
<label><input type="checkbox" id="found" checked><i class="key blue"></i>实际标框</label>
${filament?'<label><input id="samples" type="checkbox" checked>取样点</label>':''}
${recovery?'<select id="order" aria-label="上传顺序"><option value="0">'+(filament?'原复验顺序':'先上传 A')+'</option><option value="1">'+(filament?'交换顺序':'先上传 B')+'</option></select>':''}
<select id="filter" aria-label="选择标注过滤实测记录"><option value="0">标注过滤开启</option><option value="1">标注过滤关闭</option></select>
</div></div>
<p class="note" id="why"></p>
${filament?'<div class="compare" aria-live="polite"><div>原版 0.1.4<b id="previous"></b></div><div>新版 '+data.version+'<b id="now"></b></div></div>':''}
<div id="measure" aria-live="polite"></div>
<div class="pair">
<figure><figcaption>A　原始图<a class="open" id="saveA">保存合成图 A</a></figcaption><canvas id="source" aria-label="原图与两种范围"></canvas></figure>
<figure><figcaption>B　含变换片段的图<a class="open" id="saveB">保存合成图 B</a></figcaption><canvas id="target" aria-label="目标图与两种范围"></canvas></figure>
</div>
<p class="sub" id="comment"></p>
${recovery?'<p class="sub">图片统一按 A → B 展示。取样点是通过纹理核验的位置，相关系数是这些位置的局部灰度相关中位数。外围核验统计拟合窗口之外的独立小块。</p>':''}
</section>
<section class="box zoom">
<canvas id="over" width="688" height="400" aria-label="把 B 映射回 A 的局部放大图"></canvas>
<div><h2>放大核对相邻纹理</h2>
<p class="sub">按实际测到的变换将 B 对齐到 A，放大图中心取自 A 的预设复制区域。拖动滑块，观察内部结构是否原地重合。边缘外的内容通常不同。</p>
<div class="knobs"><button id="mix" aria-pressed="true">叠加</button><button id="diff" aria-pressed="false">绝对差异</button><span class="sub" id="value"></span></div>
<label class="slider">图 A<input id="alpha" type="range" min="0" max="100" value="50" aria-label="图 B 的叠加比例">图 B</label>
<p class="sub" id="tip"></p></div></section>
${filament?`<section class="box"><h2>版本对照</h2>
<p class="sub">定位看分子越大越好，误报看分子越小越好。每行开关两次用的都是同一组素材。旧版为 0.1.4。</p><p class="sub">第二批初次独立检验开关均为 94/96，此后参与优化。最后一组在参数固定后单独生成。${data.missSummary}</p>
<div class="test"><table><thead><tr><th>样本组</th><th>统计项</th><th>原版开启</th><th>新版开启</th><th>原版关闭</th><th>新版关闭</th></tr></thead><tbody id="eval"></tbody></table></div>
<details><summary>怎样判定定位成功</summary><p class="sub">真实位置仅供评分。要求中心误差小于 4 像素、角度误差小于 3°、缩放绝对误差小于 0.05、镜像方向正确，两边标框中心均落在对应片段内，允许 2 像素边界余量。取样点数与相关系数来自实际检测结果。</p>
<p class="sub">8 图混合上传的 4 轮检查中，每轮检查 28 个跨图组合和 8 张单图，都找到了预设的 4 对，其余 32 项未提示重复。</p></details>
</section>
<section class="box"><h2>服务器配对计时</h2>
<p class="sub">同一进程内预热，34 项任务各交替运行 4 轮。只计图片分析，不含图片生成、加载引擎、文件读写及解码。负数表示用时缩短。</p>
<div class="test"><table><thead><tr><th>任务</th><th>每版次数</th><th>原版平均等待</th><th>新版平均等待</th><th>等待变化</th><th>CPU 用时变化</th></tr></thead><tbody id="speed"></tbody></table></div>
</section>`:`<section class="box"><h2>额外小片段与无复制对照</h2>
${recovery?'<p class="sub">前四组各 32 对，后两组各 96 对。这些输入现已用于开发与回归。过滤开关共用同一批输入，分母按每个设置单列。</p>':''}
<div class="test"><table><thead><tr><th>样本组</th><th>标注过滤</th><th>${recovery?'0.1.3':'0.1.2'} 定位</th><th>新版定位</th><th>旧版误报</th><th>新版误报</th><th>新版漏检</th></tr></thead><tbody></tbody></table></div>
<details><summary>怎样判定定位成功</summary><p class="sub">所有图像均由测试程序合成。检测器只接收图像和选项。检测完成后，核对中心误差小于 4 像素、角度误差小于 3°、缩放绝对误差小于 0.05、镜像方向正确，两处标框中心须在相应片段内，边界允许 2 像素余量。${recovery?'前五组用于开发与回归。第四组首轮开启过滤定位 31/32，关闭过滤定位 30/32，随后补充缩小图和密集网格核验。第五组首轮定位 90/96 和 92/96，含一处旧版也有的角度偏差，此后增加角度复核。最后一组是 0.1.4 的独立复验，48 对交换顺序，现作为回归。':'三组均已纳入回归。第三组是 0.1.3 的独立复验，本次用于检查原先漏掉的三例。'}每组另有 60 个无复制图对和 30 张单图检查。开关两行使用同一组图片。预设范围只用于评分和显示。</p></details>
</section>
${recovery?`<section class="box"><h2>点阵和标记会不会被误认</h2>
<p class="sub">每种设置单独检查 35 对独立图片和 10 对带复制片段的点阵。两张图上可以出现相同的符号或排列方式，背景及纹理独立生成。</p>
<div class="test"><table><thead><tr><th>标注过滤</th><th>0.1.3 误报</th><th>新版误报</th><th>0.1.3 定位</th><th>新版定位</th></tr></thead><tbody id="controls"></tbody></table></div></section>
${data.timing?.length?'<section class="box"><h2>服务器配对计时</h2><p class="sub">同一台服务器预热后交替运行，每项 4 轮。下表按每次检查统计平均用时。合计包含普通任务和点阵压力测试，三处复查也计入普通任务。</p><div class="test"><table><thead><tr><th>任务</th><th>每版次数</th><th>0.1.3 等待</th><th>新版等待</th><th>等待变化</th><th>CPU 变化</th></tr></thead><tbody id="speed"></tbody></table></div><p class="sub">只计图片分析，不含素材生成、解码、文件读写及界面。负数表示用时减少。单个任务耗时随服务器负载而变化。</p></section>':''}`:''}
`}
<footer>这些合成样例用于回归测试，无法代表真实论文的检出率。灰度相关系数不能解释为重复比例。每个图对至多报告一处候选。</footer>
</main>
<script>
const {examples,records,controls,timing,evaluations}=${JSON.stringify(data).replaceAll('<','\\u003c')}
const el=id=>document.getElementById(id)
const nav=document.querySelector('nav')
const images=examples.map(e=>e.images.map(src=>{const im=new Image();im.src=src;return im}))
let index=0,mode='mix'
const cs=()=>examples[index]
const current=()=>cs().results[Number(el('filter').value)+2*Number(el('order')?.value||0)]
function area(t){
 const rad=t.angle*Math.PI/180,c=t.scale*Math.cos(rad),s=t.scale*Math.sin(rad),sign=t.mirror?-1:1
 const xy=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[a*t.w/2,b*t.h/2])
 return [xy.map(([x,y])=>[x+t.sx,y+t.sy]),xy.map(([x,y])=>[t.dx+sign*c*x-s*y,t.dy+sign*s*x+c*y])]
}
function polygon(g,v,color,dash=false,scale=1){
 g.save()
 g.beginPath()
 v.forEach(([x,y],i)=>{if(i)g.lineTo(x+.5,y+.5);else g.moveTo(x+.5,y+.5)})
 g.closePath()
 g.setLineDash(dash?[8/scale,5/scale]:[])
 g.lineWidth=4.5/scale;g.strokeStyle='#081d32dd';g.stroke()
 g.lineWidth=2.5/scale;g.strokeStyle=color;g.stroke()
 g.restore()
}
function borders(g,k,magnification=1){
 const e=cs(),m=current()
 if(el('truth').checked)polygon(g,area(e.t)[k],'#ffae3c',false,magnification)
 if(el('found').checked)polygon(g,(k?m.areaB:m.areaA).map(([x,y])=>[x*e.w,y*e.h]),'#57eeff',true,magnification)
 if(m.samples&&el('samples')?.checked){
  g.save()
  for(const pt of m.samples){
   const [x,y]=pt[k]
   g.beginPath();g.arc(x+.5,y+.5,2.2/magnification,0,Math.PI*2)
   g.fillStyle='#71e4ff';g.fill()
   g.lineWidth=1/magnification;g.strokeStyle='#0b293d';g.stroke()
  }
  g.restore()
 }
}
function overlay(){
 const canv=el('over'),g=canv.getContext('2d'),t=cs().t,m=current()
 const scale=Math.min(canv.width/(t.w+36),canv.height/(t.h+25))
 const ratio=Number(el('alpha').value)/100,blend=mode==='mix'
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canv.width,canv.height)
 g.save();g.translate(canv.width/2,canv.height/2);g.scale(scale,scale)
 g.translate(-t.sx-.5,-t.sy-.5)
 g.drawImage(images[index][0],0,0)
 g.save()
 if(blend)g.globalAlpha=ratio
 else g.globalCompositeOperation='difference'
 const z=new DOMMatrix(m.matrix).inverse()
 g.translate(.5,.5);g.transform(z.a,z.b,z.c,z.d,z.e,z.f);g.translate(-.5,-.5)
 g.drawImage(images[index][1],0,0)
 g.restore();borders(g,0,scale);g.restore()
 el('alpha').disabled=!blend
 el('mix').setAttribute('aria-pressed',blend)
 el('diff').setAttribute('aria-pressed',!blend)
 el('value').textContent=blend?'图 B 占 '+el('alpha').value+'%':'像素差的绝对值'
 el('tip').textContent=blend?'分别拖到两端，可单独查看 A 和对齐后的 B。':'越暗表示对齐后的灰度越接近。亮度调整和插值也会产生亮边。'
}
function render(){
 const e=cs(),m=current(),t=e.t
 nav.querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',j===index))
 el('case').textContent=e.name+'　'+e.caption
 el('why').textContent=e.note
 if(el('now')){
   const i=Number(el('filter').value)+2*Number(el('order').value)
   const order=(e.reverse!==!!Number(el('order').value))?'先上传 B':'先上传 A'
   const line=a=>order+' · '+(a?'已定位　'+a.points+' 个取样点　相关 '+a.correlation.toFixed(4):'未定位')
   el('previous').textContent=line(e.earlier[i])
   el('now').textContent=line(m)
 }
 el('comment').textContent='预设裁片 '+t.w+' × '+t.h+' 像素，'+(t.mirror?'水平镜像后':'')+'旋转 '+t.angle+'°，缩放至 '+t.scale+' 倍。'+(t.brightness?'亮度增加 '+t.brightness+' 级。':t.type?'叠加了亮度变化和噪声。':'')+'虚线框标出取样范围，旋转时可能包含未匹配的边角。'
 el('measure').replaceChildren()
 for(const [text,value] of [['中心误差',m.err.toFixed(3)+' px'],['实测角度',m.angle.toFixed(2)+'°'],['实测缩放',m.scale.toFixed(4)+'×'],['取样点',m.points+' 个'],['相关中位数',m.correlation.toFixed(4)],['外围核验',m.outerTiles?m.outerTiles+' 块':'未单列']]){
  const div=document.createElement('div'),label=document.createElement('span'),number=document.createElement('b')
  label.textContent=text;number.textContent=value;div.append(label,number);el('measure').append(div)
 }
 for(let k=0;k<2;k++){
  const canvas=el(k?'target':'source'),link=el(k?'saveB':'saveA')
  canvas.width=e.w;canvas.height=e.h
  const g=canvas.getContext('2d');g.drawImage(images[index][k],0,0);borders(g,k)
  link.href=e.images[k];link.download=e.name+(k?'-B.png':'-A.png')
 }
 overlay()
}
async function load(){
 await Promise.all(images.flat().map(im=>im.decode()))
 examples.forEach((e,i)=>{
  const btn=document.createElement('button'),b=document.createElement('b')
  b.textContent=e.name;btn.append(b,e.caption)
  btn.onclick=()=>{index=i;render()}
  nav.append(btn)
 })
 for(const r of records){
  const row=document.querySelector('tbody').insertRow()
  for(const v of [r.name,r.on?'开启':'关闭',r.earlier==null?'未提供':r.earlier+'/'+(r.total||32),r.current+'/'+(r.total||32),r.priorAlerts==null?'未提供':r.priorAlerts+'/90',r.alerts+'/90',r.missed.map(x=>x.name).join('、')||'无']){
   row.insertCell().textContent=v
  }
 }
 for(const [key,list] of [['controls',controls],['speed',timing],['eval',evaluations]]){
   if(!el(key))continue
   for(const values of list){
     const row=el(key).insertRow()
     for(const v of values)row.insertCell().textContent=v
   }
 }
 for(const id of ['truth','found','filter','order','samples'])if(el(id))el(id).onchange=render
 for(const id of ['mix','diff'])el(id).onclick=()=>{mode=id;overlay()}
 el('alpha').oninput=overlay
 render()
}
load()
</script></body></html>`
}
