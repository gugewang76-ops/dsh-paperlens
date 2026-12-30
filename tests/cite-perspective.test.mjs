import {makeSource,createIndex,evaluate,located} from '../src/cite-search.js'
import test from 'node:test'
import assert from 'node:assert/strict'
const match=(q,source)=>{
 const ix=createIndex(makeSource([{text:source,section:'abstract',where:'p1'}],{scope:'abstract'}))
 const r=evaluate(q,ix)
 const ok=r.evidence.every(s=>located(ix.source,s))
 assert.ok(ok)
 return r
}
const templates=[
 ['Zunal is not safe.','Zunal is not only useful but safe.','attributeScope',
 ['Zunal is not safe.','Zunal is not only useful but also dangerous.','Another product is safe.','Zunal is never safe.','Zunal may be safe.','An alternative to Zunal is safe.','The assertion that Zunal is safe was withdrawn.','Zunal is safe only in one stratum.','Zunal is safe and Zunal2 is harmful.']],
 ['Kendo is effective for insomnia.','Kendo is not effective for insomnia.','direct',
 ['Kendo is effective for insomnia.','Kendo is not effective for nausea.','Kendolin is not effective for insomnia.','Kendo is not only effective but useful for insomnia.','Kendo is not effective for fatigue in people with insomnia.']],
 ['Tobera cannot improve survival.','Tobera was effective in reducing the number of deaths.','survivalContrast',
 ['Tobera was effective in increasing local resources.','Tobera increased mortality.','Tobera did not reduce mortality.','Tobera plus Kindra reduced mortality.','The effect of Tobera on mortality remains unconfirmed.','Discontinuation of Tobera reduced mortality.','Loss of Tobera reduced mortality.','Tobera replacement reduced mortality.','Tobera therapy did not reduce deaths.','Tobera use was associated with lower mortality.']],
 ['Lantia increases mortality.','Lantia improved survival.','survivalContrast',
 ['Lantia reduced survival.','Another program improved survival.','Lantia improved disease-free survival.','Lantia may not improve survival.','Lantia withdrawal improved survival.','Lantia was expected to improve survival.','Lantia improved survival only among responders.']],
 ['YTR4 deactivates FTR9.','We observed activation of FTR9 by YTR4.','nominalContrast',
 ['Activation of YTR4 by FTR9 was observed.','Activation of FTR9B by YTR4 was observed.','Activation of FTR9 by YTR4B was observed.','There was no activation of FTR9 by YTR4.','We tested whether activation of FTR9 by YTR4 would recur.','Activation of FTR9 by YTR4 inhibition was observed.','Prevention of activation of FTR9 by YTR4.','Deactivation of FTR9 by YTR4 was confirmed.','We blocked activation of FTR9 by YTR4.','Activation of FTR9 by YTR4 was not observed.']]
]
for(const [q,s,kind,controls] of templates){
 test('review a compositional contrast '+q,()=>{
  const x=match(q,s)
  if(kind==='direct')return assert.equal(x.code,'conflict')
  assert.equal(x.semantic?.kind,kind)
  assert.ok(x.cue)
  assert.notEqual(x.code,'conflict')
 })
 for(const line of controls)test('do not infer: '+line,()=>{
  const x=match(q,line)
  assert.notEqual(x.code,'conflict')
  if(/alternative to|for fatigue in/.test(line))assert.ok(!x.cue)
  assert.notEqual(x.semantic?.kind,kind)
 })
}
test('a survival context may follow the endpoint wording but must be present and cannot change',()=>{
 const q='Tobera cannot improve Kelorn survival.'
 const s='The controlled trial found that Tobera was effective in reducing the number of deaths in patients with severe disease (Kelorn).'
 const a=match(q,s)
 assert.equal(a.semantic?.kind,'survivalContrast')
 assert.notEqual(a.code,'conflict')
 for(const changed of [s.replace('Kelorn','Vilora'),s.replace('Tobera','the cessation of Tobera'),s.replace('reducing','increasing'),s.replace('Tobera','Tobera and Zunal'),s.replace('Tobera','placebo without Tobera')]){
  const x=match(q,changed)
  assert.notEqual(x.semantic?.kind,'survivalContrast')
  assert.notEqual(x.code,'conflict')
 }
})
test('explicitly negated and coordinated adjectives keep their intended scope',()=>{
 for(const [q,s] of [['Siltin is safe.','Siltin is not dangerous but safe.'],['Siltin is useful.','Siltin is not only safe but useful.'],['Siltin is not reliable.','Siltin is not reliable.'],['Siltin is not useful.','A replacement for Siltin is useful.']]){
  const x=match(q,s)
  assert.notEqual(x.semantic?.kind,'attributeScope')
  assert.notEqual(x.code,'conflict')
 }
})
