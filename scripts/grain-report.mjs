import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {evidence,read,actual} from './grain-evidence.mjs'
import {review} from './grain-view.mjs'
import {VERSION} from '../src/model.js'
const data=await evidence()
const {history,sets,sample,geometry,samples,speed}=data
const oldest=history[0][0],latest=history[1][0]
for(const x of history[1]){
 assert.equal(x.hit,96);assert.equal(x.wrong,0);assert.equal(x.shrink,24)
 assert.equal(x.flags,0);assert.equal(x.negatives,90)
}
assert.equal(oldest.hit,95)
const m=samples[0].match
assert.ok(samples.every(s=>s.status==='hit'&&s.match.points===m.points&&s.match.outerTiles===m.outerTiles))
assert.ok(m.points===33&&m.outerTiles===20)
const rep=await read('grain-regression-'+actual)
assert.equal(rep['fragment-audit'][0].changed.length,1)
const scenarios=[
 ['final','强缩小颗粒','正确定位'],['extreme','复杂变换颗粒','正确定位'],
 ['arrays','真实点阵复制','正确定位'],['negatives','无复制对照','误报']
]
const breaks={
 final:'漏检 1 组，缩放 0.65 倍、旋转 −39°。',
 extreme:'漏检 1 组，镜像后缩放 0.54 倍、旋转 24° 并降低亮度。',
 arrays:'1 组区域中心对准，但未识别出镜像。',
 negatives:'对照含相似布局、规则点阵、文字样式和相同几何形状。'
}
const rows=scenarios.map(([key,title,kind])=>{
 const {before,after,change}=sets[key],k=key==='negatives'?'alert':'hit'
 assert.equal(change.lost,0);assert.equal(change.added,0)
 const score=r=>r[k]+'/'+r.total
 const old=score(before[0])
 assert.equal(old,score(before[1]))
 return [title+' · '+kind,old,score(after[0]),score(after[1])]
})
const audit=[['历史角度 · 正确定位','95/96','96/96','96/96'],['历史负对照 · 误报','0/90','0/90','0/90']]
const base=[
 ['通用图片','60/60','0/76'],['加噪细线末轮','160/160','0/64'],
 ['条带、稀疏荧光、低对比度','114/114','0/102'],['坐标轴与图例等图表','13/13','0/32']
]
const signed=v=>(v>=0?'+':'−')+Math.abs(v).toFixed(2)
const perf=[['整组',speed.all],['原漏检图',speed.groups.target],['其他颗粒',speed.groups['other-grains']],['无复制对照',speed.groups.controls],['常规图片',speed.groups.typical],['含图内检查',speed.groups.batch]].map(([name,x])=>
 [name,String(x.comparisons),x.wallMs.perRun[0].toFixed(2),x.wallMs.perRun[1].toFixed(2),signed(x.wallMs.changePct)+'%',signed(x.cpuMs.changePct)+'%'])
const perfhead=['任务','配对次数','0.1.5 毫秒','0.1.6 毫秒','用时变化','CPU 时间变化']
const settings=['样例及指标','0.1.5 两种设置','0.1.6 开启','0.1.6 关闭']
const ba=sample.rows.find(r=>r.reverse)
const [one,two,three]=geometry.part
const factual=[
 ['候选位置没找到',`历史顺序先读 B。复制区域里常规模式有 ${ba.features.regular.inCrop} 个特征点，精细模式有 ${ba.features.fine.inCrop} 个。在标注过滤介入前，两路都没有留下指向正确位置的正式配对。关闭标注过滤仍漏检。`],
 ['只有两个中心足够稳定',`两个颗粒中心的偏差分别为 ${one.error.toFixed(3)} 和 ${two.error.toFixed(3)} 像素。它们的间距从 ${geometry.original.toFixed(2)} 像素缩到 ${geometry.reduced.toFixed(2)} 像素。第三个中心偏移 ${three.error.toFixed(2)} 像素，面积仅为按比例缩放预期的 ${Math.round(three.areaFactor*100)}%。原来的近邻三角形没有给出正确变换。`],
 ['独立复核原始灰度',`新版先用稳定的颗粒对估计旋转和缩放，再移向真正有支持的区域。在较小图的原生像素网格上核对分散窗口、拟合区外的证据和颗粒间的淡纹理。仅有几何轮廓相像不能通过新分支。`],
 ['受控对照支持缩小是关键',`保持角度但取消缩小，旧版在两个方向均可检出。只把旋转改为 0°、保留缩小，旧版仍双向漏检。单独将取样范围扩大到 107 × 82 像素也能检出。已知真实变换只用于事后验证，给定正确对齐后旧版网格在历史方向也能找到 ${ba.aligned[0].points} 个取样点。`]
]
const description='最后一轮共 512 对合成图片，包含 384 对有复制样例和 128 对无复制对照。算法和生成器在本轮开始前已固定。两种过滤设置使用相同图片，不重复计数。'
const limits='剩余两组漏检和一组镜像方向错误已计入统计。强缩小可能抹去定位线索，规则点阵可能在镜像下仍有很高的局部相关性。请结合原始实验记录核对。'
const tempo=`预热后执行 ${speed.data.length} 个任务，每个任务交替运行 ${speed.rounds} 轮，共 ${speed.all.comparisons} 次新旧版配对。表内是完整图片分析的任务平均值，不含生成图片、文件读取和首次加载。各轮平均用时的相对变化范围为 ${signed(Math.min(...speed.all.wallMs.rateByRound))}% 至 ${signed(Math.max(...speed.all.wallMs.rateByRound))}%。共享服务器负载会影响结果。`
const other='开启标注过滤时，原有回归组保持下列结果。关闭时，图表对照仍有 22/32 误报，生物图片对照仍有 18/102 误报，加噪细线末轮有 3/64 误报，均未增加。建议保留标注过滤和小块精查。'
const mixture=await read('grain-batch-'+actual)
assert.equal(mixture.scans.length,16)
const current=mixture.scans.filter(r=>r.source===VERSION)
assert.ok(current.length===8&&current.every(r=>r.hit===1&&!r.unrelatedAlerts&&r.selfAlerts.length===(r.self?1:0)))
const mixedNote='补充五图测试把原图、含复制片段的图片和三张无关图片一起检查。每次共 10 个跨图配对。新版在两种上传顺序、两种标注过滤和两种图内检查设置下都找回目标，另外 9 个跨图配对均无误报。旧版遗漏目标，并在两张规则点阵之间误报。开启图内检查时，两版都会把同一张暗底点阵图旋转 90° 后的相似形状误报为图内重复。关闭图内检查会跳过该项，也会放弃其他图内检查。'
const cells=(labels,data,kind='html')=>kind==='html'?
 '<div class="table"><table><thead><tr>'+labels.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+data.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':
 [labels,labels.map(()=>'---'),...data].map(r=>'| '+r.join(' | ')+' |').join('\n')
const body=`<section class="card" id="cause"><div class="heading"><h2>03　旧版为什么漏检</h2><span class="pill">两种设置均复现</span></div><div class="steps">
${factual.map(([title,desc],i)=>'<div class="step"><span class="num">'+(i+1)+'</span><div><h3>'+title+'</h3><p>'+desc+'</p></div></div>').join('')}
</div></section>
<section class="card" id="results"><h2>04　同图复验</h2>
${cells(settings,audit)}
<h3>另取 512 对新样例</h3><p>${description}</p>
${cells(settings,rows)}
<p class="note">${limits}</p>
<details><summary>查看末轮三个未通过项和对照构成</summary>${scenarios.map(([k,title])=>'<p><strong>'+title+'</strong>　'+breaks[k]+'</p>').join('')}</details>
<p class="small" style="margin:12px 0">${mixedNote}</p>
<details><summary>查看通用图片及生物图片回归</summary><p>${other}</p>${cells(['原有回归组','正确定位','误报'],base)}</details>
</section>
<section class="card"><h2>05　计算时间</h2><p>${tempo}</p>${cells(perfhead,perf)}<p class="small">“含图内检查”包括每张图自身的重复区域搜索。两种版本的运行顺序轮换，每个任务各有一半由旧版先运行。</p></section>`
const html=await review(data,body)
const dev=[['development','缩小开发组'],['stress','复杂变换开发组'],['lattice','点阵开发组'],['controls','无复制开发组'],['reserve','第一轮缩小复验'],['holdout','第一轮复杂变换'],['replicas','第一轮点阵复验'],['independent','第一轮无复制对照']].map(([name,title])=>{
 const x=sets[name]
 const k=['controls','independent'].includes(name)?'alert':'hit'
 const display=t=>t[k]+'/'+t.total
 return [title+' · '+(k==='alert'?'误报':'正确定位'),display(x.before[0]),display(x.after[0]),display(x.after[1])]
})
const text=[
 '# 论文核查助手 '+VERSION+' · 强缩小颗粒纹理复验',
 '历史角度组 set2-shrink-1。原图 A 中 87 × 64 像素片段旋转 −41°，宽度缩小到 0.64 倍，插入 B。历史上传顺序为 B → A。所有输入均为合成像素。',
 '## 原因与修改',...factual.map(([k,d])=>'### '+k+'\n\n'+d),
 '## 原图回放',
 cells(['上传顺序','标注过滤','旧版','新版','取样点','其中区外','中位数','中心误差'],samples.map(r=>[r.reverse?'B → A':'A → B',r.on?'开':'关','漏检','正确定位',r.match.points,r.match.outerTiles,r.match.correlation.toFixed(4),r.centreError+' px']),'md'),
 '按 A → B 统一换算，旋转角为 '+m.angle.toFixed(3)+'°，宽度比例为 '+m.scale.toFixed(5)+'。拟合区外取样点为总数的子集。相关系数是互不重叠的 7 × 7 窗口的灰度相关系数中位数。检测蓝框覆盖有支持的窗口，合成真值橙框只在评分时使用。',
 '旧版 14 种受控变化共 28 次运行中命中 '+sets.variations.before[0].hit+' 次，新版命中 '+sets.variations.after[0].hit+' 次。两次上传方向共用一对图片。历史角度组的 8 个重复基准样例不计入 96 个变体。',
 cells(settings,audit,'md'),
 '## 最后一轮独立复验',description,cells(settings,rows,'md'),...scenarios.map(([k,title])=>'- '+title+'　'+breaks[k]),limits,
 '## 早期数据与原有回归','下列早期样例用于改进算法，不计入最后一轮结果。',cells(settings,dev,'md'),mixedNote,other,cells(['原有回归组','正确定位','误报'],base,'md'),
 '## 交替计时',tempo,cells(perfhead,perf,'md'),
 '## 复算说明','grain-evidence-'+actual+'.json 保存原图的逐点坐标，grain-regression-'+actual+'.json 保存逐组比较。两版按像素哈希配对。grain-speed-'+actual+'.json 保存同机交替计时的逐次记录。判分要求位置、旋转、缩放、镜像和检测框都符合条件。旧版有提示但对错位置也计入失败。'
].join('\n\n')+'\n'
await writeFile('build/颗粒缩小复验.html',html)
await writeFile('build/颗粒缩小复验.md',text)
console.log('recount',m.points,m.outerTiles,m.correlation.toFixed(5),'ranks',geometry.ranks,'sets',Object.keys(sets).length)
