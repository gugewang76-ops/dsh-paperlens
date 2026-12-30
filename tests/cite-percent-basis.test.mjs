import test from 'node:test'
import assert from 'node:assert/strict'
import {quantities,compareValues,compareQuantity} from '../src/cite-values.js'
import {makeSource,createIndex,evaluate,located} from '../src/cite-search.js'

const contexts=[
  ['Lower power reduces the risk of overload by about 13%.','A power reduction of 28% lowers the risk of overload.'],
  ['Reducing noise lowers accident risk by 17%.','Reducing noise by 31% reduced accident risk.'],
  ['Noise reduction reduces accident risk by 31%.','Noise reduction by 31% significantly reduces accident risk.'],
  ['A 13% decrease in failure rate was recorded.','A 21% reduction in vibration lowered the failure rate.'],
  ['Lowering speed reduced collision probability by 12 percent.','Lowering speed by 21 percent affects collision probability.'],
  ['Cooling reduced the risk of component failure by about 19%.','A 28% reduction in temperature decreased the risk of component failure.'],
  ['The likelihood of an outage fell by 11%.','The load decreased by 21%, lowering outage risk.'],
  ['A 12% lower risk of derailment was recorded.','The speed was reduced by 22%, reducing derailment risk.'],
  ['锻炼使跌倒风险下降约12%。','锻炼时间增加22%后，跌倒风险下降。'],
  ['降低车速能降低事故风险27%。','降低车速23%能降低事故风险。'],
  ['冷却使设备故障率降低了11%。','温度降低了33%以后设备故障率下降。'],
  ['增加检修后失效率降低约18%。','增加检修频率24%后可降低设备失效率。'],
]
function run(claim,text,scope='abstract',opts={}){
  const src=makeSource([{text,where:'句一',section:'Results'}],{id:'n',scope,...opts})
  const result=evaluate({claim},createIndex(src))
  for(const p of result.evidence)assert.ok(located(src,p))
  return result
}
for(const [i,[x,y]] of contexts.entries()){
  test('a percentage on the condition cannot verify a result, syntax '+i,()=>{
    for(const [c,e] of [[x,y],[y,x]]){
      const a=quantities(c),b=quantities(e)
      assert.equal(a.length,1,c);assert.equal(b.length,1,e)
      assert.equal(compareQuantity(a[0],b[0]),'context',e)
      const v=compareValues(a,b)[0]
      assert.equal(v.basisMismatch,true)
      assert.match(v.claim+v.evidence,/条件变化/)
      assert.match(v.claim+v.evidence,/结局指标/)
      for(const scope of ['abstract','excerpt','full']){
        const r=run(c,e,scope)
        assert.ok(!['support','conflict'].includes(r.code),JSON.stringify([r.code,i,r.reasons]))
      }
    }
  })
}
test('one quantitative scope cue points to the original sentence',()=>{
  const [x,y]=contexts[2]
  const r=run(x,y)
  assert.equal(r.code,'unknown')
  assert.equal(r.cue?.kind,'scope')
  assert.match(r.reasons[0],/百分比含义不同/)
  assert.equal(r.evidence[r.cue.index].quote,y)
  assert.ok(!r.evidence[0].conflicts.some(t=>/数值不一致/.test(t)))
  assert.equal(run(x,y,'abstract',{notice:'retracted'}).cue??null,null)
})
test('one complete clause can veto comparison but cannot add a number',()=>{
  const [x,y]=contexts[8]
  const r=run(x,y)
  assert.equal(r.code,'unknown')
  assert.ok(r.evidence.some(x=>x.checks.some(c=>c.basisMismatch)))
  assert.ok(!r.reasons.some(x=>/结论方向相反|数值不一致/.test(x)))
  const src=makeSource([{text:'锻炼时间增加22%后，另一个组跌倒风险下降22%。',where:'a',section:'Results'}],{id:'m',scope:'abstract'})
  const ix=createIndex(src)
  assert.ok(!ix.rows.some(r=>r.values.some(v=>v.basis==='条件')))
})
test('comparisons on the same endpoint remain intact in both languages',()=>{
  for(const target of ['Failure risk was reduced by ','Cooling reduced the risk of power failure by roughly ','事故风险下降约','故障率降低了','The probability of overload fell by ']){
    const v=n=>quantities(target+n+'%.')
    assert.equal(compareValues(v(23),v(23))[0].state,'match')
    assert.equal(compareValues(v(23),v(24))[0].state,'different')
  }
  assert.equal(run('Less traffic reduced collision risk by 17%.','Less traffic reduced collision risk by 19%.','full').code,'conflict')
})
test('fractions, ratios and outcomes across a sentence boundary are not treated as a paired percentage',()=>{
  const x=quantities('The failure risk was reduced by 17%.')
  for(const y of ['The load increased by 41%. The risk was lower.','A reduction by 41% was measured. The risk of outages fell.','Of these, 41% of participants reported a lower risk.','The reduction in risk was 41%.','The failure risk fell by 41%, resulting in a lower risk elsewhere.']){
    assert.ok(!compareValues(x,quantities(y))[0].basisMismatch,y)
  }
  const ratio=compareValues(x,quantities('The hazard ratio was 0.83.'))[0]
  assert.equal(ratio.state,'absent')
})
