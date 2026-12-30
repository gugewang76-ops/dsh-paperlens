import {createIndex,makeSource,evaluate,located} from '../src/cite-search.js'
import assert from 'node:assert/strict'
import test from 'node:test'
function apply(q,parts,cfg={}){
 const source=makeSource(parts.map((text,i)=>({text,section:'abstract',where:'p'+i})),{scope:'abstract',...cfg})
 const r=evaluate(q,createIndex(source))
 assert.ok([...r.evidence,...r.semantic?.chain||[]].every(e=>located(source,e)))
 return r
}
for(const [q,p,e,endpoint,key,label,good,other,bridge] of [
 ['KYT7 increases fatigue scores.','The primary outcome was fatigue scores.','KYT7 decreased the primary outcome.','fatigue scores','KYT7','primary outcome','KYT7 increased the primary outcome.','pain levels','A different study was conducted.'],
 ['Sagor was not associated with relapse.','The primary endpoint was defined as relapse.','Sagor was associated with the primary endpoint.','relapse','Sagor','primary endpoint','Sagor was not associated with the primary endpoint.','depression','In a new cohort we obtained similar results.'],
 ['Virela improves memory performance.','Our secondary outcome was memory performance.','Virela worsened the secondary outcome.','memory performance','Virela','secondary outcome','Virela improved the secondary outcome.','speech','In a separate trial we assessed patients.'],
 ['桐灯方案与术后复发无关。','本研究的主要终点为术后复发。','桐灯方案与主要终点显著相关。','术后复发','桐灯方案','主要终点','桐灯方案与主要终点无关。','住院时长','此处报告另一研究。'],
 ['XQ3降低了睡眠评分。','次要结局定义为睡眠评分。','XQ3升高了次要结局。','睡眠评分','XQ3','次要结局','XQ3降低了次要结局。','体能评分','此处报告另一队列。']
]){
 for(const grouped of [false,true])test('explicit endpoint '+q+' '+grouped,()=>{
  const z=apply(q,grouped?[p+' '+e]:[p,e])
  assert.equal(z.semantic?.kind,'definedOutcome')
  assert.equal(z.semantic.chain[0].quote,p)
  assert.equal(z.evidence[z.cue.index].quote,e)
  assert.notEqual(z.code,'conflict')
 })
 for(const [caseName,a] of Object.entries({wrongSubject:[p,e.replace(key,'Noran')],wrongTarget:[p.replace(endpoint,other),e],differentDefinition:[p,p.replace(endpoint,other),e],section:[p,bridge,e],reversed:[e,p],noDefinition:[e],noEffect:[p,good],labelChanged:[p,e.replace(label,'another outcome')],retracted:[p,'This statement was retracted.',e],missing:[p,'a.','b.','c.','d.','e.',e],list:[p.replace(endpoint,endpoint+' and '+other),e]})){
  test('reject unresolved endpoint '+q+' '+caseName,()=>{
    const z=apply(q,a)
    assert.notEqual(z.semantic?.kind,'definedOutcome')
    assert.notEqual(z.code,'conflict')
  })
 }
 test('ambiguous source '+q,()=>assert.notEqual(apply(q,[p,e],{ambiguous:true}).semantic?.kind,'definedOutcome'))
}
