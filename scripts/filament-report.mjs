// Built only from synthetic test inputs and the two archived result sets.
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {mapPoint,patch,medianScore} from '../src/registration.js'
import {inverseMatrix} from '../src/compact.js'
import {png} from './fragment-png.mjs'
import {VERSION} from '../src/model.js'
import {fixtures,hashes} from '../tests/general-fixtures.mjs'
import {focus} from '../tests/filament-fixtures.mjs'
import {filamentPage} from './filament-view.mjs'

const version=VERSION.replaceAll('.','')
const get=async(stem,tag=version)=>JSON.parse(await readFile('build/'+stem+'-'+tag+'.json','utf8'))
const pair=async key=>{
  const [before,after]=await Promise.all([get(key,'014'),get(key)])
  assert.equal(before.version,'0.1.4')
  assert.equal(after.version,VERSION)
  return [before,after]
}
const rows=(d,on)=>d.collection.find(x=>x.on===on).rows
const matched=row=>row.status==='hit'
const id=({name,kind,seed,hashes,t,reverse})=>[name,kind,seed,hashes,t,reverse]
const rate=(n,all)=>n+'/'+all
const details=[
  ['外围证据被挡住','原图的细线穿过平滑暗区。旧版已经估对位置，但把 9 块外围证据中的 7 块当作标注，剩余 2 块，达不到原来至少 5 块的要求。关闭过滤时能检出。','从缩小后图像的像素中心反查原图，单独核对线条间的底纹，再要求拟合区外有足够多分散的相同纹理。'],
  ['缩放估计偏差','普通和精细特征都没有给出可靠的正确配对。补充搜索只找到一个有用点，它把实际的 0.78 倍估成了 1 倍。原顺序下只关过滤仍然漏检，交换顺序并关闭过滤才找到。','复用同一对特征反向估计尺度，再用分散的原始像素块验证。单个特征点不能触发提示。'],
  ['旋转后混入了无关背景','初始点靠近裁剪边缘。旧版一次拟合的位置误差只有约 0.15 像素，矩形框的四角却包含无关内容，把整块灰度相关拖到 0.606，低于原门槛 0.70。关过滤也补不回。','把两幅图的有效范围映射到同一坐标，只在两边都覆盖的区域检查底纹，另外核对中央区域和拟合窗口外的独立纹理。'],
  ['定位基线被打断','旧版用两个关键点确定方向和尺度，过滤后只剩一个。即使沿用正确位置，39 个有效取样点也只剩 11 个，低于最少 12 个。原顺序关过滤可检出，交换顺序开过滤也可检出。','保留待验证的几何线索，用两种距离核对非边缘底纹。图例、相同的笔画和线形本身不足以触发补查。']
]

// Rebuild the measured grid from raw pixels, not from the known crop.
// Count and median must agree before any point is displayed.
function sampleLocations(r,frames){
  const m=r.match,field=m.support==='filaments'
  const swap=field?m.scale<1:!!r.reverse!==!!m.reverseFit
  const [p,q]=swap?frames.slice().reverse():frames
  const M=swap?inverseMatrix(m.matrix):m.matrix
  const [[x0,y0],,[x1,y1]]=swap?m.areaB:m.areaA
  const step=field?9:Math.min(14,Math.max(7,Math.round(9/Math.sqrt(Math.hypot(M[0],M[1])))))
  const radius=field?4:step
  const all=[]
  for(let y=Math.round(y0*p.h)+radius;y<=Math.round(y1*p.h)-radius;y+=step){
    for(let x=Math.round(x0*p.w)+radius;x<=Math.round(x1*p.w)-radius;x+=step){
      const score=patch(p,q,M,x,y,radius,1)
      if(score===null||(field?score<.92:score<=.79))continue
      const pair=[[x,y],mapPoint(M,x,y)]
      all.push({score,pair:swap?pair.reverse():pair})
    }
  }
  assert.equal(all.length,m.points,r.name+' grid')
  assert.ok(Math.abs(medianScore(all)-m.correlation)<1e-9)
  return all.map(z=>z.pair)
}
const orders=await pair('filament-orders'),original=await pair('fragment-confirm')
const list=focus.map(({name,t,reverse},i)=>{
  const f=fixtures(t),digest=hashes(f)
  const results=orders.map((d,k)=>[true,false].map(on=>[reverse,!reverse].map((rev,j)=>{
    const r=rows(d,on).find(x=>x.name===name&&x.reverse===rev)
    assert.deepEqual(r.hashes,digest)
    assert.deepEqual(r.t,JSON.parse(JSON.stringify(t)))
    if(k)assert.equal(r.status,'hit')
    if(!j){
      const ref=rows(original[k],on).find(v=>v.name===name)
      assert.deepEqual(id(r),id(ref))
      assert.equal(r.status,ref.status)
      for(const attr of ['matrix','points','correlation','scale','angle','areaA','areaB'])assert.deepEqual(r.match?.[attr],ref.match?.[attr])
    }
    return {status:r.status,match:r.match&&{...r.match,samples:k?sampleLocations(r,f):undefined},err:r.centreError,turn:r.turn,scale:r.scaleError}
  })))
  assert.equal(results[0][0][0].status,'miss')
  assert.equal(results[0][1][0].status,i===0||i===3?'hit':'miss')
  return {name,t,reverse,results,explanation:details[i],images:f.map(z=>({data:png(z),w:z.w,h:z.h}))}
})
const evaluations=[],seen=new Set()
function ensureDistinct(group){
  for(const r of group)for(const hash of r.hashes){
    assert.ok(!seen.has(hash))
    seen.add(hash)
  }
}
for(const [key,label,count,control] of [
  ['fragment-confirm','上一轮独立复验，本轮回归',96,false],
  ['filament-holdout','扩展细线图，参与调试',96,false],
  ['filament-independent-holdout','第二批细线图，后续复查',96,false],
  ['filament-final-holdout','最终留出细线图',160,false],
  ['filament-controls','共用标记与线形，参与调试',32,true],
  ['filament-independent-controls','第二批干扰对照',32,true],
  ['filament-final-controls','最终留出干扰对照',64,true]
]){
  const [a,b]=key==='fragment-confirm'?original:await pair(key)
  const series=(d,on)=>rows(d,on).filter(x=>x.family!=='original')
  const set=series(a,true)
  assert.equal(set.length,count)
  ensureDistinct(set)
  const result=[label,control?'误报':'定位']
  for(const on of [true,false]){
    const x=series(a,on),y=series(b,on)
    for(const group of [x,y])assert.deepEqual(group.map(id),set.map(id))
    const pass=control?r=>r.status==='alert':matched
    const hits=q=>rate(q.filter(pass).length,count)
    assert.ok(!y.some(z=>z.status==='wrong'))
    const lost=x.filter((r,i)=>control?!pass(r)&&pass(y[i]):pass(r)&&!pass(y[i]))
    assert.deepEqual(lost,[])
    result.push(hits(x),hits(y))
  }
  evaluations.push(result)
}
const noCopy=(d,on)=>d.collection.find(z=>z.on===on).negatives
const neg=['上一轮无复制对照','误报']
for(const on of [true,false])for(const o of original){
  const q=noCopy(o,on)
  assert.deepEqual(q.map(r=>r.hashes),noCopy(original[0],true).map(r=>r.hashes))
  neg.push(rate(q.filter(x=>x.flagged).length,q.length))
}
evaluations.splice(4,0,neg)
const interim=await get('filament-interim','015')
const revised=await get('filament-independent-holdout')
for(const on of [true,false]){
  assert.deepEqual(rows(interim,on).map(id),rows(revised,on).map(id))
  assert.equal(rows(interim,on).filter(matched).length,94)
}
const finalRows=await get('filament-final-holdout')
const [oldBatch,batch]=await pair('filament-batch')
assert.equal(batch.scans.length,4)
for(const s of batch.scans){
  const a=oldBatch.scans.find(x=>x.reverse===s.reverse&&x.on===s.on)
  assert.deepEqual([a.order,a.hashes],[s.order,s.hashes])
  assert.equal(s.hit,4)
  assert.equal(s.clear,32)
}
const speed=await get('fragment-speed')
assert.deepEqual(speed.versions,['0.1.4',VERSION])
assert.equal(speed.rounds,4)
assert.equal(speed.data.length,34)
for(const item of speed.data){
  assert.equal(item.runs.length,4)
  assert.equal(item.runs.filter(x=>x.first===0).length,2)
}
const time=[]
for(const [label,q] of [['四处原漏检',speed.groups.recovery],['常规任务',speed.standard],
  ['共用线形等干扰',speed.groups.contours],['点阵压力测试',speed.groups.arrays],['全部任务',speed.all]]){
  time.push([label,q.comparisons,...q.wallMs.perRun.map(t=>t.toFixed(1)+' ms'),q.wallMs.changePct+'%',q.cpuMs.changePct+'%'])
}
const line=z=>'| '+z.join(' | ')+' |'
const md=['# 论文核查助手 '+VERSION+' · 加噪细线复验','',
  '比较 0.1.4 和 '+VERSION+'。四处旧漏检均为合成的局部重复，原始图标为 A，缩小、旋转并加噪后的图标为 B。两种顺序和两种标注设置共 16 次均正确定位。','',
  '| 样例 | 原顺序 | 原版开过滤 | 原版关过滤 | 新版开过滤取样点 | 局部相关中位数 | 中心误差（像素） |','|---|---|---|---|---:|---:|---:|']
for(const r of list){
  const [o,n]=r.results,z=n[0][0]
  md.push(line([r.name,r.reverse?'B → A':'A → B','漏检',o[1][0].match?'定位':'漏检',z.match.points,z.match.correlation.toFixed(4),z.err]))
}
for(const {name,explanation:[t,a,b]} of list)md.push('','## '+name+' · '+t,'',a,b)
md.push('','## 图像输入逐一核对','',
  '| 图像组 | 指标 | 旧版开 | 新版开 | 旧版关 | 新版关 |','|---|---|---:|---:|---:|---:|',...evaluations.map(line),'',
  '每个图对的两种设置使用相同图像。各组使用不同图片，校验灰度 SHA-256。前两批用于开发。第二批初次独立检验开关均为 94/96，随后调整候选点间距及平滑。最终组在检测参数固定后生成，单独统计。判定位置正确需要中心误差小于 4 像素、角度误差小于 3°、缩放误差小于 0.05、镜像方向正确，且标框中心落在对应片段内（边界允许 2 像素）。',
  '','8 图混合上传时开启图内检查，每轮检查 28 个跨图组合与 8 张单图。交换上传顺序并开关过滤，共 4 轮。每轮均命中 4 对，其他 32 项无提示。','',
  '## 配对计时','', '| 项目 | 每版次数 | 旧版平均等待 | 新版平均等待 | 等待变化 | CPU 用时变化 |','|---|---:|---:|---:|---:|---:|',...time.map(line),'',
  '在同一台共享服务器、同一 Node 进程预热后交替计时。34 项任务各 4 轮，两个版本各先运行两次，只计图片分析，不含加载引擎、读取文件和解码。真实耗时与负载、图像大小和数量有关。','',
  '所有样例都是合成数据。相关系数不代表重复面积或不当行为的概率。相似区域请回看原图与对照说明。')
const missSummary=[true,false].map(on=>{
  const items=rows(finalRows,on).filter(x=>x.status!=='hit')
  return (on?'开启':'关闭')+'过滤，最终留出组'+(items.length?'未定位 '+items.map(z=>z.name).join('、'):'全部定位')+'。'
}).join('')
md.push('',missSummary)
await writeFile('build/加噪细线复验.md',md.join('\n')+'\n')
await writeFile('build/加噪细线复验.html',filamentPage({version:VERSION,list,evaluations,time,missSummary}))
console.log('verified inputs',seen.size,'frames, 16 orders and 4 batch runs')
