// Standalone, offline review page for these generated images only.
import {png} from './fragment-png.mjs'
import {inverseMatrix} from '../src/compact.js'
const renderCSS=`
:root{--bg:#f1f7fd;--ink:#103459;--muted:#506c86;--blue:#075dc2;--ice:#e6f3ff;--border:#cfe0f0;--green:#086e67;--white:#fff}
*{box-sizing:border-box}
body{margin:0;background:radial-gradient(ellipse at 17% 0,#deefff 0,transparent 38%),var(--bg);font:15px/1.7 -apple-system,BlinkMacSystemFont,'Segoe UI','Microsoft Yahei','Noto Sans CJK SC',sans-serif;color:var(--ink);font-variant-numeric:tabular-nums}
main,header>div{max-width:1130px;margin:auto;padding:0 28px}
header{background:rgba(255,255,255,.91);border-bottom:1px solid var(--border)}
header>div,nav,.switch,.row,.heading,.legend,.modes,.lab{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
header>div{min-height:66px;padding-top:12px;padding-bottom:12px}
.brand{font-size:17px;font-weight:700;letter-spacing:.03em}
.mark{display:grid;place-items:center;background:linear-gradient(145deg,#3f9aff,#155ab5);width:34px;height:34px;border-radius:11px;box-shadow:0 3px 12px #2077dd29}
.pill,.small{font-size:13px}.pill{background:var(--ice);border:1px solid #cfdef0;border-radius:100px;padding:3px 10px;color:var(--blue)}
nav{margin-left:auto}a{color:#145cab;text-decoration:none}a:hover{text-decoration:underline}
.lead{padding:34px 2px 15px}h1,h2,h3,p{margin:0}h1{font-size:clamp(25px,3.3vw,36px);line-height:1.4;letter-spacing:-.02em}
h2{font-size:21px;line-height:1.5}h3{font-size:16px}p{color:var(--muted)}.lead p{margin-top:9px;max-width:900px}
.card,.metric{background:var(--white);border-radius:20px;border:1px solid var(--border);box-shadow:0 7px 25px #2c6eab08}
.card{padding:24px;margin:18px 0}.heading{justify-content:space-between;margin-bottom:14px}
.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:9px}
.metric{padding:16px 19px;display:flex;flex-direction:column}.metric b{font-size:30px;line-height:1.5;letter-spacing:-.03em;color:var(--blue)}
.metric:first-child b{color:var(--green)}.metric span,.muted,.small{color:var(--muted)}
.panel{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
figure{margin:0;min-width:0}figcaption{font-weight:600;margin-bottom:8px}
canvas{display:block;width:100%;background:#17334d;border-radius:12px;height:auto}
.switch{background:#eff5fb;border:1px solid #dceaf7;padding:3px;border-radius:11px;gap:3px}
button{appearance:none;border:0;border-radius:8px;font:inherit;font-size:14px;font-weight:500;background:transparent;color:#395c7b;cursor:pointer;padding:6px 12px}
button[aria-pressed=true]{font-weight:650;color:var(--blue);background:#fff;box-shadow:0 2px 6px #1964ae1f}
button:focus-visible,input:focus-visible,summary:focus-visible,a:focus-visible{outline:3px solid #087db6;outline-offset:2px}
.row,.legend{margin:14px 0}.legend{gap:18px;font-size:14px}
.dot{width:12px;height:12px;display:inline-block;border:2px solid #0a98b9;border-radius:2px;vertical-align:-1px;margin-right:6px}
.dot.real{border-color:#dc8516;border-style:dashed}.dot.grid{background:#34dbad;border-radius:50%;border-color:#128365}
.legend label{margin-left:auto}.zoom{width:100%;max-width:650px;margin:auto}
input{accent-color:#0b65c7}input[type=range]{display:block;width:100%;min-height:24px;cursor:ew-resize}
#tools{margin:12px 0}.lab{justify-content:space-between}.note{padding:13px 16px;background:#eef7ff;border-radius:12px;color:#264e74;font-size:14px;margin:12px 0 0}
#direction{color:#0b568f;background:#eaf5ff;padding:10px 14px;border-radius:10px;margin-bottom:14px}
.explain{display:grid;grid-template-columns:1.1fr 1fr;gap:24px}.steps{display:grid;gap:16px;align-content:center}
.step{display:flex;gap:12px}.num{border-radius:10px;background:#e8f4ff;color:#1765bb;font-weight:700;display:grid;place-items:center;height:30px;width:30px;flex:none}
.step p{font-size:14px;margin-top:4px}.table{width:100%;overflow:auto}
table{width:100%;border-collapse:collapse;font-size:14px;margin:10px 0}
th,td{padding:10px 13px;text-align:left;vertical-align:top;border-bottom:1px solid #e0eaf4}
th{font-size:13px;background:#edf5ff;color:#345773;font-weight:600}td:last-child{color:var(--green);font-weight:600}
details{padding-top:4px}summary{cursor:pointer;font-weight:600;color:#155994}details p{margin:8px 0 0}
footer{color:#56708b;padding:4px 5px 38px;font-size:13px}strong{color:var(--ink)}[hidden]{display:none!important}
@media(max-width:760px){main,header>div{padding-left:14px;padding-right:14px}.metrics{grid-template-columns:1fr 1fr;gap:8px}.metric{padding:12px;border-radius:14px}.metric b{font-size:25px}.metric span,.small{font-size:12px}.lead{padding:23px 0 9px}.card{margin:14px 0;padding:16px;border-radius:16px}.explain,.panel{grid-template-columns:1fr}.legend{gap:8px 14px}.legend label,nav{margin-left:0}nav{width:100%;font-size:13px}.row{gap:9px}button{padding:6px 9px;font-size:13px}th,td{padding:9px 6px;font-size:12px}h2{font-size:18px}body{font-size:14px}}
@media print{.card,.metric{box-shadow:none;break-inside:avoid}body{background:white}nav,#tools,.switch{display:none}.panel{grid-template-columns:1fr 1fr}}
`
function startClient(){
 const data=JSON.parse(document.getElementById('payload').textContent)
 const {samples,t,url}=data
 const get=id=>document.getElementById(id),label=(id,s)=>{get(id).textContent=s}
 const frames=[]
 const state={reverse:true,on:true,mode:'split'}
 const project=(m,x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]]
 const truth=[[t.sx-t.w/2,t.sy-t.h/2],[t.sx+t.w/2,t.sy-t.h/2],[t.sx+t.w/2,t.sy+t.h/2],[t.sx-t.w/2,t.sy+t.h/2]]
 const target=truth.map(([x,y])=>{
  const a=t.angle*Math.PI/180,c=Math.cos(a)*t.scale,s=Math.sin(a)*t.scale
  return [t.dx+c*(x-t.sx)-s*(y-t.sy),t.dy+s*(x-t.sx)+c*(y-t.sy)]
 })
 const windowX=t.dx-50,windowY=t.dy-38,width=100,height=76
 function poly(g,pts,truth=false,line=2){
  g.save()
  g.beginPath()
  pts.forEach(([x,y],i)=>i===0?g.moveTo(x,y):g.lineTo(x,y))
  g.closePath()
  g.lineJoin='round'
  g.lineWidth=line
  g.setLineDash(truth?[3*line,2*line]:[])
  g.strokeStyle=truth?'#ffb133':'#29e6ff'
  g.shadowColor='#00101c';g.shadowBlur=1.5
  g.stroke()
  g.restore()
 }
 function overview(index,s){
  const c=get(index?'b':'a'),g=c.getContext('2d'),f=frames[index]
  g.drawImage(f.image,0,0)
  const box=index?s.match.areaB:s.match.areaA
  poly(g,box.map(([x,y])=>[x*f.w,y*f.h]),false,2.5)
  if(get('truth').checked)poly(g,index?target:truth,true,2)
 }
 function read(f,x,y){
  const i=Math.floor(x),j=Math.floor(y),dx=x-i,dy=y-j,k=(i+j*f.w)*4,b=f.pixels,w=f.w*4
  return (1-dy)*((1-dx)*b[k]+dx*b[k+4])+dy*((1-dx)*b[k+w]+dx*b[k+w+4])
 }
 function draw(s){
  const d=get('zoom'),g=d.getContext('2d'),p=frames[0],q=frames[1]
  const factor=d.width/width
  const split=Number(get('slide').value)
  const mini=document.createElement('canvas')
  mini.width=width;mini.height=height
  const ctx=mini.getContext('2d'),d0=ctx.createImageData(width,height)
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const x=i+windowX,y=j+windowY
   const [u,v]=project(s.inv,x,y),a=read(p,u,v),b=read(q,x,y)
   const k=4*(i+width*j)
   const diff=Math.abs(a-b)
   const out=state.mode==='diff'?Math.min(255,5*diff):state.mode==='blend'?(a+b)/2:i<split?a:b
   d0.data[k]=d0.data[k+1]=d0.data[k+2]=out;d0.data[k+3]=255
  }
  ctx.putImageData(d0,0,0)
  g.imageSmoothingEnabled=false
  g.drawImage(mini,0,0,d.width,d.height)
  const pix=([x,y])=>[(x-windowX+.5)*factor,(y-windowY+.5)*factor]
  if(get('truth').checked)poly(g,target.map(pix),true,3)
  const box=s.match.areaB.map(([x,y])=>pix([x*q.w,y*q.h]))
  poly(g,box,false,3)
  if(get('dots').checked){
   for(const pt of s.tiles){
    const [x,y]=pix([pt.x,pt.y])
    const l=3.5*factor
    g.fillStyle='rgba(1,203,167,.075)'
    g.fillRect(x-l,y-l,2*l,2*l)
    g.lineWidth=1.35;g.strokeStyle='#32eeb7';g.strokeRect(x-l,y-l,2*l,2*l)
    g.beginPath();g.arc(x,y,3.5,0,2*Math.PI)
    g.fillStyle='#32eeb7';g.fill();g.strokeStyle='#123342';g.stroke()
   }
  }
  if(state.mode==='split'&&split>0&&split<100){
   g.save();g.fillStyle='#fff';g.shadowBlur=3;g.shadowColor='#132e43'
   g.fillRect(split*factor-1.5,0,3,d.height);g.restore()
  }
 }
 function update(){
  if(frames.length!==2)return
  const s=samples.find(r=>r.on===state.on&&r.reverse===state.reverse),m=s.match
  label('number',m.points+' 个')
  label('outside',m.outerTiles+' 个')
  label('score',m.correlation.toFixed(4))
  label('error',s.centreError.toFixed(3)+' px')
  const angle=state.reverse?-m.angle:m.angle,scale=state.reverse?1/m.scale:m.scale
  label('direction',(state.reverse?'先上传 B，再上传 A。按 B → A 显示':'先上传 A，再上传 B。按 A → B 显示')+'旋转 '+(angle>=0?'+':'−')+Math.abs(angle).toFixed(2)+'°，缩放 '+scale.toFixed(3)+' 倍。标注过滤'+(state.on?'已开启':'已关闭')+'，0.1.5 漏检，0.1.6 正确定位。')
  label('tileCount','共 '+m.points+' 个独立窗口，每个窗口为 7 × 7 像素。绿色方格代表实际核验位置。')
  get('tools').hidden=state.mode!=='split'
  label('modeHint',state.mode==='diff'?'两幅图的绝对灰度差已放大 5 倍。越暗说明差异越小，橙框外的亮区多来自未复制的背景。':state.mode==='blend'?'对齐后等权叠加。重复区域的颗粒轮廓重合，框外可见两幅图不同的背景。':'向右拖动可以露出更多对齐后的 A，向左拖动可以露出更多 B。观察白线经过时，框内的颗粒是否保持在原位。')
  for(const el of document.querySelectorAll('button[data-key]')){
   el.setAttribute('aria-pressed',String(String(state[el.dataset.key])===el.dataset.val))
  }
  overview(0,s);overview(1,s);draw(s)
 }
 for(const el of document.querySelectorAll('button[data-key]')){
  el.addEventListener('click',()=>{
   const {key,val}=el.dataset
   state[key]=key==='mode'?val:val==='true'
   update()
  })
 }
 for(const id of ['slide','dots','truth'])get(id).addEventListener('input',update)
 Promise.all(url.map(src=>new Promise((ok,fail)=>{
  const image=new Image()
  image.onerror=fail
  image.onload=()=>{
   const c=document.createElement('canvas'),w=c.width=image.width,h=c.height=image.height
   const ctx=c.getContext('2d');ctx.drawImage(image,0,0)
   ok({image,w,h,pixels:ctx.getImageData(0,0,w,h).data})
  }
  image.src=src
 }))).then(loaded=>{
  frames.push(...loaded);update();document.body.dataset.ready='yes'
 }).catch(()=>{label('direction','图片载入失败，请重新打开复验页。')})
}
export async function review(data,body){
 const {samples,t,frames}=data
 const payload=JSON.stringify({samples:samples.map(s=>({...s,inv:inverseMatrix(s.match.matrix)})),t,url:await Promise.all(frames.map(f=>png(f)))}).replaceAll('<','\\u003c')
 const button=(key,val,name)=>`<button type="button" data-key="${key}" data-val="${val}">${name}</button>`
 return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>颗粒缩小复验 · 论文核查助手</title>
<style>${renderCSS}</style></head>
<body><header><div>
<span class="mark" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="3" width="14" height="17" rx="3"/><path d="M7 8h6M7 12h3"/><circle cx="15.8" cy="15" r="4.3" fill="#2376d2"/><path d="m19 18.5 3 3"/></svg></span>
<span class="brand">论文核查助手</span><span class="pill">0.1.6 · 合成复验</span>
<nav><a href="#images">核对图片</a><a href="#cause">为什么漏检</a><a href="#results">测试结果</a></nav></div></header>
<main>
<section class="lead"><h1>缩小到 64% 后，重复区域在哪里？</h1>
<p>从图 A 取出 87 × 64 像素，旋转 −41°，缩小后放入图 B。复制区域只占整幅图的约 1%。同一组图片在 0.1.5 中漏检，0.1.6 在两种上传顺序和两种标注过滤设置下均正确定位。</p></section>
<div class="metrics" aria-live="polite">
<div class="metric"><span>核验取样点</span><b id="number">—</b><span>互不重叠的 7 × 7 窗口</span></div>
<div class="metric"><span>其中位于拟合区外</span><b id="outside">—</b><span>也避开了定位点邻域</span></div>
<div class="metric"><span>局部相关系数中位数</span><b id="score">—</b><span>仅衡量对应区域的灰度</span></div>
<div class="metric"><span>中心偏差</span><b id="error">—</b><span>按图 B 的像素计算</span></div>
</div>
<section class="card" id="images"><div class="heading"><h2>01　先看两张原图</h2><span class="pill">历史角度组 · set2-shrink-1</span></div>
<div class="row"><div class="switch" role="group" aria-label="上传顺序">${button('reverse','true','B → A · 历史顺序')}${button('reverse','false','A → B')}</div>
<div class="switch" role="group" aria-label="标注过滤">${button('on','true','开启过滤')}${button('on','false','关闭过滤')}</div></div>
<p id="direction" aria-live="polite">正准备复验结果…</p>
<div class="panel"><figure><figcaption>A　原图</figcaption><canvas id="a" width="560" height="400" aria-label="原图及复制来源位置"></canvas></figure>
<figure><figcaption>B　含缩小片段的图片</figcaption><canvas id="b" width="560" height="400" aria-label="目标图及检测位置"></canvas></figure></div>
<div class="legend"><span><i class="dot"></i>蓝实线为检出区域</span><span><i class="dot real"></i>橙虚线为已知复制边界</span>
<label><input id="truth" type="checkbox" checked> 显示已知边界</label></div>
<p class="small">图 A 和图 B 的位置固定，切换顺序会读取另一次实测结果。蓝框包围获支持的取样窗口，框内靠近角落的位置不一定都被复制。橙框只用于事后评分。</p></section>
<section class="card" id="compare"><div class="heading"><h2>02　对齐后逐点核对</h2><div class="switch" role="group" aria-label="比对视图">${button('mode','split','滑动对照')}${button('mode','blend','半透明叠加')}${button('mode','diff','灰度差')}</div></div>
<div class="explain"><div class="zoom">
<canvas id="zoom" width="800" height="608" aria-label="使用本次检出的变换将 A 对齐到 B，显示局部灰度和取样网格"></canvas>
<div id="tools"><label class="lab small" for="slide"><span>左侧为对齐后的 A</span><span>右侧为 B</span></label><input id="slide" type="range" min="0" max="100" value="50" aria-label="左右对照分界"></div>
<label><input type="checkbox" id="dots" checked> 显示实际取样点和窗口</label></div>
<div class="steps">
<div class="step"><span class="num">1</span><div><h3>看颗粒是否重合</h3><p id="modeHint"></p></div></div>
<div class="step"><span class="num">2</span><div><h3>看取样是否分散</h3><p id="tileCount"></p><p>拟合区外的 20 个点包含在 33 个点内。暂时关闭方格可看清背景细纹。</p></div></div>
<div class="step"><span class="num">3</span><div><h3>结合实验记录判断</h3><p>相关系数接近 1，说明这些局部窗口的灰度形态相符。它不能说明整张图片的重复比例，也不能判断复用是否合理。</p></div></div>
<p class="note">放大图使用程序实测的变换。为便于直接比较，始终把原图 A 对齐到目标图 B。</p></div></div>
</section>${body}
<footer>论文核查助手 0.1.6 · 本页仅包含合成图片和本次实测记录。全部计算及报告生成均在服务器完成。实际投稿前请结合原始数据人工复核。</footer>
</main><script type="application/json" id="payload">${payload}</script>
<script>(${startClient.toString()})()</script></body></html>`
}
