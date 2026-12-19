// Build a local-only review sheet. Synthetic pixels and labels are
// regenerated from held inputs, never taken from uploaded files.
import {readFile,writeFile} from 'node:fs/promises'
import {png} from './fragment-png.mjs'
import assert from 'node:assert/strict'
import {fixtures,original,hashes} from '../tests/general-fixtures.mjs'
import {VERSION} from '../src/model.js'
import {viewPage} from './fragment-view.mjs'

const read=async file=>JSON.parse(await readFile('build/'+file+'.json','utf8'))
const token=VERSION.replaceAll('.','')
const groups=['','reserve-','blind-']
const optional=async file=>{try{return await read(file)}catch(e){if(e.code!=='ENOENT')throw e}}
const records=[]
const caption=['镜像后放大的颗粒','调亮后缩小的颗粒','大幅缩小的颗粒','旋转加噪的细线']
const oldVersion='0.1.2'
const notes=[
  '镜像后的正确线索只有一个，位于裁片边角。旧版需要两处分开的细尺度匹配，无法确定旋转和缩放。新版从小窗口估计方向，逐步把中心移向纹理吻合处。',
  '细尺度下有七个匹配，但它们挤在同一小团，最远只相隔 5.45 像素。旧版需要至少 9 像素的间距。新版只用这团点提出候选，再检查远处的纹理。',
  '缩小后只有约 54 × 40 像素。两个对应点分列第 110 和 197 位，旧版只组合前 150 位。新版额外检查方向、比例与位置能相互印证的点。',
  '噪声和缩小使细尺度搜索没有留下正确匹配。常规尺度还剩一个可信点，但无法组成旧版所需的七点共识。新版也保留常规尺度的角度和尺寸，再核对原始灰度。'
]
const rows=(d,on)=>d.collection.find(x=>x.on===on)
const identify=r=>[r.rows.map(({name,t,reverse,hashes})=>[name,t,reverse,hashes]),
  r.negatives.map(({kind,a,b,hashes})=>[kind,a,b,hashes])]
const groupsLabel=['首轮扩展','镜像补测','0.1.3 复验']
for(const [i,set] of groups.entries()){
  const current=await read('fragment-'+set+token)
  const previous=await optional('fragment-'+set+'012')
  assert.equal(current.version,VERSION)
  if(previous)assert.equal(previous.version,oldVersion)
  if(!i)records.push(current)
  for(const on of [true,false]){
    const r=rows(current,on),o=previous&&rows(previous,on)
    if(o)assert.deepEqual(identify(r),identify(o))
    const count=x=>x.rows.filter(y=>y.family!=='original'&&y.status==='hit').length
    const misses=r.rows.filter(y=>y.family!=='original'&&y.status!=='hit')
    const earlier=o?count(o):null
    const lost=o?o.rows.filter((y,j)=>y.status==='hit'&&r.rows[j].status!=='hit').map(y=>y.name):[]
    const introduced=o?r.negatives.filter((y,j)=>y.flagged&&!o.negatives[j].flagged):[]
    assert.equal(r.summary.groups.original,8)
    assert.equal(r.summary.falseAlerts,0)
    assert.equal(r.summary.wrong,0)
    assert.deepEqual(introduced,[])
    assert.deepEqual(lost,[])
    const report={name:groupsLabel[i],on,earlier,current:count(r),negatives:r.negatives.length,
      alerts:r.summary.falseAlerts,priorAlerts:o?.summary.falseAlerts??null,
      missed:misses.map(y=>({name:y.name,...y.t}))}
    console.log(JSON.stringify(report))
    records.push(report)
  }
}
const first=records.shift()
const diagnostic=(await read('fragment-diagnosis')).rows
const examples=original.map(({name,t},i)=>{
  const frames=fixtures(t)
  const seen=diagnostic.find(d=>d.name===name)
  assert.deepEqual(hashes(frames),seen.hashes)
  const results=[true,false].map(on=>{
    const test=rows(first,on).rows.find(r=>r.name===name&&!r.reverse)
    assert.deepEqual(seen.hashes,test.hashes)
    assert.equal(test.status,'hit')
    return {on,err:test.centreError,...test.match}
  })
  return {name,t,caption:caption[i],note:notes[i],images:frames.map(png),w:frames[0].w,h:frames[0].h,results}
})
const lines=['# 论文核查助手 '+VERSION+' · 通用图片复查','','四个旧版漏检均为人工生成的局部复制。新版在标注过滤开启、关闭及两种文件顺序下均正确定位。下表按原顺序、开启过滤统计。','','| 编号 | 预设重复 | 角度实测 | 倍数 | 中心误差（像素） | 取样点 | 局部相关中位数 | 拟合窗口外通过的小块 |','|---|---|---:|---:|---:|---:|---:|---:|']
for(const {name,t,results:[m]} of examples)lines.push('| '+[name,t.w+' × '+t.h+' '+(t.mirror?'镜像 ':'')+t.angle+'° ×'+t.scale,m.angle.toFixed(2)+'°',m.scale.toFixed(4),m.err.toFixed(3),m.points,m.correlation.toFixed(4),m.outerTiles].join(' | ')+' |')
lines.push('','## 各处遗漏的原因','')
for(const [i,ex] of examples.entries()){
  const {regular,fine,alignedControl:k}=diagnostic[i]
  const row=v=>v.raw.points.length+'/'+v.raw.count
  lines.push('### '+ex.name+' · '+ex.caption,'',ex.note,'',
    '用预设变换核对候选后，常规尺度匹配为 '+row(regular)+'，精细尺度为 '+row(fine)+'。直接把预设变换交给原网格核验，有 '+k.points+' 个取样点通过，中位数 '+k.correlation.toFixed(4)+'。这项诊断只说明复制位置有可用的纹理，不计入检出结果。','')
}
lines.push('## 额外小块与无复制对照','','| 组别 | 标注过滤 | 旧版正确定位 | 新版正确定位 | 旧版误报 | 新版误报 | 新版未定位 |','|---|---|---:|---:|---:|---:|---|')
for(const r of records){
  const old=(v,n)=>v==null?'未提供':v+'/'+n
  lines.push('| '+[r.name,r.on?'开启':'关闭',old(r.earlier,32),r.current+'/32',old(r.priorAlerts,90),r.alerts+'/90',r.missed.map(x=>x.name).join('、')||'无'].join(' | ')+' |')
}
lines.push('','三组分别含 32 个变换片段、60 个无复制图对和 30 个单图检查。同一组的开关测试复用相同输入。首轮扩展和镜像补测都参与过开发。第二组初测定位 31/32，发现镜像样例 flip-8 在两种上传顺序下都漏检。增加变换中点和两侧纹理核验后重新测试。第三组曾用于 0.1.3 的独立复验，在 0.1.4 中纳入回归。新一批独立结果见《三处漏检复测》。每组都额外重跑四例的两个方向，表内未重复计入。','',
  '检测器只接收图像和选项。事后检查中心偏差小于 4 像素、角度偏差小于 3°、缩放误差小于 0.05、镜像方向正确且两个标框中心都在对应片段内（允许边缘 2 像素余量）。反向测试换算回原方向评分。匹配点诊断要求落在源片段内且映射误差小于 3 像素。','',
  '结果仅针对这组合成图像。相关系数不是重复面积或违规概率。单个图对只给出一处候选。详细变换、原始灰度校验值和逐项结果见 fragment 开头的 JSON。')
await writeFile('build/四处漏检复测.md',lines.join('\n')+'\n')
await writeFile('build/四处漏检复测.html',viewPage({examples,records,version:VERSION}))
