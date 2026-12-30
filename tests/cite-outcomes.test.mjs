import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeSource,createIndex,evaluate} from '../src/cite-search.js'
import {compareValues,quantities} from '../src/cite-values.js'
const full=(q,b,opts={})=>evaluate(q,createIndex(makeSource(b,{scope:'full',...opts})))
const match=(c,e)=>compareValues(quantities(c),quantities(e))[0]
test('bind a neighboring outcome before matching a value with the same unit',()=>{
  const e='Exercise reduced body weight (-1.0 kg), waist circumference and fat mass (-0.9 kg).'
  assert.equal(match('Body weight decreased by 1 kg',e).state,'match')
  assert.equal(match('Body weight decreased by 0.9 kg',e).state,'different')
  assert.equal(match('Fat mass decreased by 0.9 kg',e).state,'match')
  assert.equal(match('脂肪量降低0.9千克',e).state,'match')
  assert.notEqual(match('The reduction was 0.9 kg',e).state,'match')
})
test('repeated outcomes remain ambiguous and kilograms differ from BMI',()=>{
  assert.equal(match('Weight decreased by 3 kg','Weight decreased by 2 kg and by 3 kg.').state,'ambiguous')
  assert.equal(match('Weight decreased by 3 kg','BMI decreased by 3 kg/m2.').state,'absent')
  assert.notEqual(match('Weight decreased by 3 kg','Fat mass decreased by 3 kg.').state,'match')
})
test('do not certify evidence that occurs only in the abstract of a longer article',()=>{
  const b='Abstract\nExercise reduced fatigue.\nResults\nThe participants were older adults.'
  assert.notEqual(full('Exercise reduced fatigue',b).code,'support')
})
test('secondary samples and overall participants must not be conflated',()=>{
  const study='Results\nA total of 305 participants were included across trials.\nIn the meta-analysis 160 participants were included in the fatigue subgroup.'
  const one=full('This meta-analysis included 305 participants',study,{review:true})
  const two=full('This meta-analysis included 350 participants',study,{review:true})
  assert.equal(one.evidence[0].block,1)
  assert.notEqual(one.code,'conflict')
  assert.equal(two.evidence[0].block,1)
  assert.notEqual(two.code,'support')
  const three=full('This meta-analysis included 305 participants',study.split('\n').at(-1),{review:true})
  assert.notEqual(three.code,'conflict')
  assert.notEqual(three.code,'support')
})
test('do not promote a discussion mention over actual results',()=>{
 const r=full('Walking lowered diastolic blood pressure','Results\nWalking reduced DBP.\nDiscussion\nThis finding on diastolic blood pressure will help to prescribe walking to those vulnerable to elevated blood pressure [43].')
 assert.equal(r.evidence[0].block,1);assert.equal(r.code,'support')
})
test('an observation is distinct from a recommendation or future study',()=>{
 for(const q of ['Further evidence is insufficient to claim walking lowered blood pressure.','Future studies will help determine whether walking lowered blood pressure.','Walking lowered blood pressure [1].'])assert.notEqual(full('Walking lowered blood pressure',q).code,'support')
})

import {snapshot} from '../src/cite-export.js'
import {located} from '../src/cite-search.js'
import {analyzeCitations} from '../src/cite-review.js'
import {textBlocks} from '../src/cite-parse.js'
test('exported long evidence still resolves to exact offsets in the supplied source',()=>{
 const source=makeSource('Results\n'+'Examples '.repeat(78)+'indicate that sleep reduced fatigue.',{id:'S4',scope:'full'})
 const input={manuscript:textBlocks('Sleep reduced fatigue [1].\nReferences\n1. Ma P. Sleep quality and fatigue. Journal. 2025;4:1-2.'),sources:[source],edits:{bindings:{R1:'S4'}}}
 const report=analyzeCitations(input)
 const e=snapshot({report,input}).claims[0].evidence[0]
 assert.ok(e.truncated);assert.ok(located(source,e));assert.ok(!e.quote.endsWith('…'))
})
