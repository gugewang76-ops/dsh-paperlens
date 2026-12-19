// Build a private, reproducible comparison page from measured outputs.
// Never pass transforms, file names or scoring labels into the detector.
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {VERSION} from '../src/model.js'
import {fixtures,variants,hashes} from '../tests/general-fixtures.mjs'
import {png} from './fragment-png.mjs'
import {viewPage} from './fragment-view.mjs'

const version=VERSION.replaceAll('.','')
const read=async n=>JSON.parse(await readFile('build/'+n+'.json','utf8'))
const optional=async n=>{try{return await read(n)}catch(e){if(e.code!=='ENOENT')throw e}}
const metadata={
  'light-3':['提亮并缩小的颗粒','精细尺度里只有两个正确点，中心相距 0.54 像素，几乎指向同一处。它们给不出稳定的方向。新版先按相邻颗粒的形心排列估计旋转和大小，再用周围的原始灰度纹理核验。'],
  'shrink-4':['大角度缩小的颗粒','片段缩到约 58 × 45 像素。原片段内有 20 个精细关键点，在小图预期位置 3 像素内都没有对应点。新版用三个不共线的颗粒定位，再检查形状以外的纹理。'],
  'noise-3':['旋转加噪的细线','常规尺度和精细尺度各有一个正确点，相距约 65 像素。旧版分开处理时各自缺少佐证。新版允许方向、比例和位置相符的两点互相印证，最后仍须通过原始像素核验。']
}
const records=[]
const modes=[true,false]
const identity=r=>[r.rows.map(({name,t,reverse,hashes})=>[name,t,reverse,hashes]),r.negatives.map(({kind,a,b,hashes})=>[kind,a,b,hashes])]
const select=(data,on)=>data.collection.find(x=>x.on===on)
const distinct=new Set()
let blind
for(const [tag,label] of [['','首轮扩展'],['reserve-','镜像补测'],['blind-','0.1.3 复验'],['fresh-','补充回归'],['audit-','角度回归'],['confirm-','0.1.4 复验']]){
  const now=await read('fragment-'+tag+version),prev=await optional('fragment-'+tag+'013')
  assert.equal(now.version,VERSION)
  if(prev)assert.equal(prev.version,'0.1.3')
  if(tag==='blind-')blind=now
  assert.deepEqual(identity(select(now,true)),identity(select(now,false)))
  const total=['audit-','confirm-'].includes(tag)?96:32
  const positives=r=>r.rows.filter(x=>x.family!=='original')
  const count=r=>positives(r).filter(x=>x.status==='hit').length
  for(const r of positives(select(now,true))){
    for(const id of r.hashes){assert.ok(!distinct.has(id));distinct.add(id)}
  }
  if(total===96)assert.equal(positives(select(now,true)).filter(x=>x.reverse).length,48)
  for(const on of modes){
    const cur=select(now,on),before=prev&&select(prev,on)
    assert.equal(positives(cur).length,total)
    assert.equal(cur.negatives.length,90)
    assert.equal(cur.summary.groups.original,8)
    assert.equal(cur.summary.wrong,0)
    assert.equal(cur.summary.falseAlerts,0)
    if(before){
      assert.deepEqual(identity(cur),identity(before))
      assert.ok(before.rows.every((x,i)=>x.status!=='hit'||cur.rows[i].status==='hit'))
      assert.ok(cur.negatives.every((x,i)=>!x.flagged||before.negatives[i].flagged))
    }
    const row={name:label,total,on,current:count(cur),earlier:before?count(before):null,
      alerts:cur.summary.falseAlerts,priorAlerts:before?.summary.falseAlerts??null,
      missed:positives(cur).filter(x=>x.status!=='hit').map(x=>({name:x.name,t:x.t,reverse:x.reverse}))}
    records.push(row)
    console.log(label,on,row.earlier,row.current,row.alerts,row.missed.map(x=>x.name))
  }
}
const prior=await optional('fragment-orders-013')
const orders=await read('fragment-orders-'+version)
const diag=(await read('fragment-diagnosis')).recovery
const cases=variants(702397).filter(e=>metadata[e.name])
assert.equal(cases.length,3)
assert.equal(orders.cases.length,12)
if(prior)assert.equal(prior.cases.length,12)
const examples=cases.map(({name,t})=>{
  const frames=fixtures(t),ids=hashes(frames)
  const [caption,note]=metadata[name]
  const trace=diag.find(x=>x.name===name)
  assert.deepEqual(ids,trace.hashes)
  for(const set of [trace.regular,trace.fine])assert.equal(set.raw.points.length,set.filtered.points.length)
  const results=[]
  for(const reverse of [false,true])for(const on of modes){
    const locate=rows=>rows.find(x=>x.name===name&&x.reverse===reverse&&x.on===on)
    const row=locate(orders.cases)
    assert.equal(row.status,'hit')
    assert.equal(row.match.method,'fragment')
    assert.ok(row.match.outerTiles>=7)
    assert.deepEqual([row.hashes,row.t],[ids,JSON.parse(JSON.stringify(t))])
    if(prior){
      const old=locate(prior.cases)
      assert.equal(old.status,'miss')
      assert.deepEqual([old.hashes,old.t],[row.hashes,row.t])
    }
    if(!reverse){
      const frozen=select(blind,on).rows.find(x=>x.name===name)
      for(const key of ['correlation','points','matrix','areaA','areaB','support'])assert.deepEqual(row.match[key],frozen.match[key])
    }
    results.push({reverse,on,err:row.centreError,...row.match})
  }
  return {name,t,caption,note,w:frames[0].w,h:frames[0].h,images:frames.map(png),results}
})
const controls=[],shapes=await read('shape-controls-'+version),oldShapes=await optional('shape-controls-013')
if(oldShapes){
  const key=d=>d.rows.map(({kind,seed,on,hashes,t})=>[kind,seed,on,hashes,t])
  assert.deepEqual(key(oldShapes),key(shapes))
}
for(const on of modes){
  const score=(data,stat)=>{
    if(!data)return '未提供'
    const list=data.rows.filter(r=>r.on===on&&!!r.t===(stat==='hit'))
    assert.equal(list.length,stat==='hit'?10:35)
    return list.filter(x=>x.status===stat).length+'/'+list.length
  }
  const values=[on?'开启':'关闭',...['false-alert','hit'].flatMap(stat=>[score(oldShapes,stat),score(shapes,stat)])]
  assert.equal(values[2],'0/35');assert.equal(values[4],'10/10')
  controls.push(values)
}
const timing=[] // Current paired measurements are in the filament report.
const lines=['# 论文核查助手 '+VERSION+' · 三处漏检复测','',
  '0.1.3 的独立复验现作为回归样本。三处在两种过滤设置和两种上传顺序下均正确定位。逆序结果换算至 A → B，取样点和中位数保留实际计算时的数据。','',
  '| 片段 | 首张图片 | 标注过滤 | 角度 | 倍数 | 中心误差（像素） | 取样点 | 局部相关中位数 | 外围块 |',
  '|---|---|---|---:|---:|---:|---:|---:|---:|']
const line=v=>'| '+v.join(' | ')+' |'
for(const ex of examples)for(const m of ex.results){
  lines.push(line([ex.name,m.reverse?'B':'A',m.on?'开':'关',m.angle.toFixed(2)+'°',m.scale.toFixed(4),m.err.toFixed(3),m.points,m.correlation.toFixed(4),m.outerTiles]))
}
for(const {name,caption,note,t} of examples){
  const {regular,fine,alignedControl:k}=diag.find(x=>x.name===name)
  const count=v=>v.raw.points.length+'/'+v.raw.count
  lines.push('','## '+name+' · '+caption,'',
    '预设范围 '+t.w+' × '+t.h+' 像素，旋转 '+t.angle+'°，缩放至 '+t.scale+' 倍。'+note,'',
    '常规尺度有效对应 '+count(regular)+'，精细尺度 '+count(fine)+'。过滤前后有效对应数量一致。仅在诊断时给定真实变换，有 '+k.points+' 个网格点通过，局部相关中位数为 '+k.correlation.toFixed(4)+'。该诊断不计为检出。')
}
lines.push('','## 相同输入下的对比','','| 组别 | 标注过滤 | 0.1.3 定位 | 新版定位 | 0.1.3 误报 | 新版误报 | 新版未定位 |','|---|---|---:|---:|---:|---:|---|')
const rate=(v,n)=>v==null?'未提供':v+'/'+n
for(const r of records)lines.push(line([r.name,r.on?'开':'关',rate(r.earlier,r.total),rate(r.current,r.total),rate(r.priorAlerts,90),rate(r.alerts,90),r.missed.map(x=>x.name).join('、')||'无']))
lines.push('','前五组用于开发和回归。补充回归首轮开关过滤分别定位 31 和 30 对。补做缩小图的原始像素复核，并让关闭过滤时也能使用补充网格。角度回归首轮分别定位 90 和 92 对，其中一处两版都有的旧问题是角度误差 3.04°。对原已通过的少量匹配点再次核验后，角度误差降至 0.41°。末组 96 对在算法定稿后首次评分，其中 48 对交换输入顺序。每组另有 60 对无复制图和 30 项图内检查。开关复用输入，不作为两倍样本。','',
  '定位须同时满足中心误差小于 4 像素、角度误差小于 3°、缩放绝对误差小于 0.05、镜像方向一致，且两处框中心均在预设区域内（边界允许 2 像素余量）。原始匹配诊断只统计源裁片内且映射误差小于 3 像素的对应。评分参数不会输入检测器。','',
  '## 点阵与相同符号','','| 标注过滤 | 0.1.3 误报 | 新版误报 | 0.1.3 定位 | 新版定位 |','|---|---:|---:|---:|---:|',...controls.map(line),'',
  '35 对无复制图片包含独立点阵、三角形标记、角标、相同符号和散点排列。另有 10 对真实复制的点阵。相同排列只能提出候选，须核对细节或背景。')
lines.push('','0.1.4 与当前版本的实测用时见《加噪细线复验》。')
const batch=await optional('fragment-batch-'+version)
if(batch){
  const baseline=await optional('fragment-batch-013')
  lines.push('','## 六图混合上传','','保持图内查重开启，将三对图片交错放入同一批。每次运行检查 15 个跨图组合和 6 张图内部，预设重复 3 对，其余 18 项均无复制。顺序和过滤设置共用同一组输入。','',
    '| 顺序 | 标注过滤 | 0.1.3 定位 | 新版定位 | 0.1.3 误报 | 新版误报 |','|---|---|---:|---:|---:|---:|')
  assert.equal(batch.scans.length,4)
  for(const r of batch.scans){
    const old=baseline?.scans.find(v=>v.reverse===r.reverse&&v.on===r.on)
    if(old)assert.deepEqual([old.order,old.hashes],[r.order,r.hashes])
    assert.equal(r.hit,3);assert.equal(r.clear,18)
    lines.push(line([r.reverse?'逆序':'正序',r.on?'开':'关',rate(old?.hit,3),rate(r.hit,3),rate(old?.falseAlerts,18),rate(r.falseAlerts,18)]))
  }
}
lines.push('','所有数据均为合成输入。相关系数不代表重复占比或违规概率。每对图片最多报告一处候选。')
const headline=prior?'原独立复验从 29 / 32 提升到 32 / 32。开关过滤、交换上传顺序，三处合计 12 次均正确定位。':'三处在两种标注过滤设置和两种上传顺序下都定位正确。'
await writeFile('build/三处漏检复测.md',lines.join('\n')+'\n')
await writeFile('build/三处漏检复测.html',viewPage({examples,records,orders:true,version:VERSION,controls,timing,headline}))
