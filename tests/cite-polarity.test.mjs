import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluate,makeSource,createIndex,located} from '../src/cite-search.js'
import {quantities,compareValues,pSignal} from '../src/cite-values.js'
import {polarityPair} from '../src/cite-polarity.js'
import {predicatesOf} from '../src/cite-signals.js'
const pairs=[
  ["The screening score was accurate.","The screening score was inaccurate."],
  ["The walking program was effective for fatigue.","The walking program was ineffective for fatigue."],
  ["Resistance training was beneficial for sleep.","Resistance training was harmful for sleep."],
  ["Walking was necessary for recovery.","Walking was unnecessary for recovery."],
  ["Adding coaching was sufficient for adherence.","Adding coaching was insufficient for adherence."],
  ["Attendance was dependent on income.","Attendance was independent of income."],
  ["The marker was detected in the samples.","The marker was not detected in the samples."],
  ["The signal was present at baseline.","The signal was absent at baseline."],
  ["Training improved sleep.","Training worsened sleep."],
  ["Training enhanced performance.","Training impaired performance."],
  ["Walking alleviated fatigue.","Walking aggravated fatigue."],
  ["Training accelerated recovery.","Training delayed recovery."],
  ["Exercise promoted adherence.","Exercise inhibited adherence."],
  ["Coaching affected attendance.","Coaching did not affect attendance."],
  ["Training led to fatigue.","Training did not lead to fatigue."],
  ["Walking elevated the recovery score.","Walking lowered the recovery score."],
  ["Walking was associated with pain.","Walking was not associated with pain."],
  ["Coaching facilitated attendance.","Coaching hindered attendance."],
  ["Coaching prevented dropout.","Coaching did not prevent dropout."],
  ["Income predicted attendance.","Income did not predict attendance."],
  ["Training was superior to walking.","Training was inferior to walking."],
  ["Exercise increased fatigue.","Exercise reduced fatigue."],
  ["Group A reported greater fatigue than group B.","Group A reported less fatigue than group B."],
  ["The fatigue score improved.","The fatigue score did not improve."],
  ["Sleep duration was positively correlated with mood.","Sleep duration was negatively correlated with mood."],
  ["There was an association between sleep and fatigue.","There was no association between sleep and fatigue."],
  ["筛查评分具有准确性。","筛查评分不具有准确性。"],
  ["运动对睡眠有效。","运动对睡眠无效。"],
  ["运动对睡眠有益。","运动对睡眠有害。"],
  ["训练是恢复的必要条件。","训练并非恢复的必要条件。"],
  ["训练足以改善表现。","训练不足以改善表现。"],
  ["出勤率取决于收入。","出勤率不取决于收入。"],
  ["研究中检测到信号。","研究中未检测到信号。"],
  ["基线时信号存在。","基线时信号不存在。"],
  ["训练改善睡眠。","训练使睡眠恶化。"],
  ["运动缓解疲劳。","运动加重疲劳。"],
  ["训练加速恢复。","训练延缓恢复。"],
  ["运动促进恢复。","运动抑制恢复。"],
  ["教练指导影响出勤率。","教练指导不影响出勤率。"],
  ["训练导致疲劳。","训练未导致疲劳。"],
  ["步行提高了恢复评分。","步行降低了恢复评分。"],
  ["步行与疼痛相关。","步行与疼痛无关。"],
  ["运动能预防跌倒。","运动不能预防跌倒。"],
  ["收入可预测出勤率。","收入不能预测出勤率。"],
  ["训练效果优于步行。","训练效果劣于步行。"],
  ["运动增加疲劳。","运动减轻疲劳。"],
  ["A组的疲劳评分高于B组。","A组的疲劳评分低于B组。"],
  ["疲劳评分显著改善。","疲劳评分未显著改善。"],
  ["睡眠时间与情绪评分正相关。","睡眠时间与情绪评分负相关。"],
  ["睡眠和疲劳之间存在关联。","睡眠和疲劳之间不存在关联。"]
]
for(const [i,pair] of pairs.entries()){
 for(let from=0;from<2;from++)for(let to=0;to<2;to++)test('two-way polarity | '+(i+1)+'.'+from+'.'+to,()=>{
   const text=pair[to],claim=pair[from]
   const source=makeSource([{text,where:'R',section:'Results'}],{scope:'full'})
   const r=evaluate(claim,createIndex(source))
   for(const e of r.evidence)assert.ok(located(source,e))
   assert.equal(r.code,from===to?'support':'conflict',[claim,text,r.reasons].join(' • '))
   if(from===to)assert.ok(!r.cue)
 })
}
test('a noun is not a direction',()=>{
 for(const word of ['depression','an enzyme inhibitor','a suppressor','an activator','抑制剂','激活剂'])assert.equal(predicatesOf(word).sign,'',word)
 assert.ok(!polarityPair('higher ratings','depression'))
})
test('reporting an estimate with an uncertainty',()=>{
 const m=quantities('A 14.3% (± 2.1%) increase in pain scores')
 assert.deepEqual(m.map(u=>u.k),['百分比','误差（百分比）'])
 assert.equal(m[0].outcome,'疼痛')
 assert.equal(compareValues(quantities('Pain scores increased by 2.1%'),m)[0].state,'different')
})
test('no implicit statistical interpretation of ±',()=>{
 const v=quantities('A 17 ± 2% change')
 assert.deepEqual(v.map(x=>[x.k,x.value]),[['百分比',17],['误差（百分比）',2]])
 assert.equal(!!pSignal(v),false)
})
test('range endpoint not a single measured effect',()=>{
 const data=quantities('Fatigue decreased by 12–15%')
 assert.equal(data[0].upper,15)
 assert.equal(compareValues(quantities('Fatigue decreased by 15%'),data)[0].state,'context')
})
test('maximum is not a point estimate',()=>{
 const data=quantities('up to 15% higher mortality')
 assert.equal(data[0].op,'<=')
 assert.equal(compareValues(quantities('15% higher mortality'),data)[0].state,'unknown')
 assert.equal(compareValues(quantities('20% higher mortality'),data)[0].state,'different')
})
test('relation-free abstract overlap kept unverified',()=>{
 const r=evaluate('Training reduced anxiety',createIndex(makeSource('The training protocol included an anxiety assessment.',{scope:'abstract'})))
 assert.equal(r.code,'unknown')
})
test('no cue from a negated comparison group in a correctly cited sentence',()=>{
 const r=evaluate('Students completed 20% more assignments with tutoring.',createIndex(makeSource('Students with tutoring completed 20% more assignments than students who did not receive tutoring.',{scope:'abstract'})))
 assert.ok(!r.cue)
})
