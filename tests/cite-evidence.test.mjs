import test from 'node:test'
import assert from 'node:assert/strict'
import {makeSource,createIndex,evaluate,located} from '../src/cite-search.js'
import {compareQuantity,quantities,pSignal} from '../src/cite-values.js'
import {predicatesOf,anchors} from '../src/cite-signals.js'
import {textBlocks,parseManuscript} from '../src/cite-parse.js'
function run(claim,source,options={},pairs=''){
  const doc=makeSource(source,{scope:'full',...options})
  const result=evaluate(claim,createIndex(doc,pairs))
  for(const e of result.evidence)assert.ok(located(doc,e))
  return result
}
const base='Methods\nThe trial involved 70 adults.\nResults\nDrug A significantly reduced blood pressure by 20% at 48 hours (P = 0.002). Drug B did not change heart rate.'
const rows=[
 ['bilingual support','药物A在48小时后显著降低血压20%',base,'support'],
 ['direction','药物A显著提高血压',base,'conflict'],
 ['incorrect magnitude','药物A使血压降低了30%',base,'conflict'],
 ['negative','Drug A did not reduce blood pressure',base,'conflict'],
 ['no result in readable text','药物A增加体重',base,'none'],
 ['wrong population','药物A降低小鼠血压',base,'none'],
 ['numerical entailment','Drug A significantly reduced blood pressure by 20% at 48 hours (P <0.05)',base,'support'],
 ['scope is not full','药物A显著降低血压',base,'partial',{scope:'abstract'}],
 ['no fulltext','药物A能提高体重',base,'unknown',{scope:'abstract'}],
 ['read errors','药物A降低血压',base,'partial',{scope:'partial'}],
 ['mismatched sample','Drug A lowered blood pressure (n=55)','Drug A lowered blood pressure (n=25).','conflict'],
 ['time mismatch','Drug A reduced blood pressure after 2 weeks',base,'partial'],
 ['changed negation','IL-6 increased','IL-6 did not increase.','conflict'],
 ['two negatives','IL-6 did not increase','IL-6 did not increase.','support'],
 ['missing qualifier','IL-6 increased','IL-6 might increase.','partial'],
 ['indirect','IL-6 increased','Earlier studies showed that IL-6 increased.','partial'],
 ['incorrect certainty','Treatment reduced pain','Treatment may have reduced pain.','partial'],
 ['strong null','Treatment had no effect on pain','Treatment had no significant effect on pain.','partial'],
 ['significance reversed','IL-6显著降低','IL-6 decreased but the change was not statistically significant.','conflict'],
 ['statistical negation','IL-6 significantly increased','IL-6 did not significantly increase.','conflict'],
 ['significance equivalence trap','IL-6 did not change','There was no significant change in IL-6 (P = 0.62).','partial'],
 ['different time unit same value','血压在2天下降','Blood pressure decreased after 48 hours.','support'],
 ['observation to causation','吸烟导致死亡率增加','Smoking was associated with higher mortality.','partial'],
 ['true association','吸烟与死亡率上升相关','Smoking was associated with higher mortality.','support'],
 ['strong inference','共享数据会直接导致引用次数增加','Sharing data was associated with an increase in citations.','partial'],
 ['abstract conflict is localized','Drug A increased blood pressure',base,'conflict',{scope:'abstract'}],
 ['retracted','Drug A reduced blood pressure',base,'unknown',{notice:'retracted'}],
 ['review','Drug A reduced blood pressure',base,'partial',{review:true}],
 ['reversed comparison','Group A had higher blood pressure than group B','Group B had higher blood pressure than group A.','conflict'],
 ['equivalent comparison','Group A had higher blood pressure than group B','Group B had lower blood pressure than group A.','support'],
 ['switched cause and outcome','Exercise increases sleep','Sleep increases exercise.','conflict'],
 ['compound qualifiers','Drug A reduced blood pressure','Drug A reduced blood pressure. Drug A increased blood pressure.','partial'],
 ['context must not erase negation','小鼠IL-6显著升高','In mice, IL-6 did not increase significantly.','conflict'],
 ['new glossary','阿尔法干预后偏好指数降低','The preference index decreased after Alpha.','support',{},'阿尔法=Alpha\n偏好指数=preference index'],
 ['unrelated DOI list','Drug A reduced blood pressure','There were many large trials. Some provided records.\nReferences\nDrug A reduced blood pressure.','none'],
 ['HR numeric','吸烟增加死亡率 HR=1.34','Smoking increased mortality (HR 1.54).','conflict'],
 ['PC values','Drug A reduced pain by 5 percentage points','Drug A reduced pain by 5%.','partial'],
 ['untrusted fake article title','IL-6 increased',[{text:'IL-6 increased',kind:'title'}],'unknown'],
 ['false association','Sleep was associated with weight','Sleep was not associated with weight.','conflict'],
 ['same absence','Sleep was not associated with weight','Sleep was not associated with weight.','support']
]
for(const [title,c,s,want,options,g] of rows)test('citations | '+title,()=>{
  const a=run(c,s,options,g)
  assert.equal(a.code,want,JSON.stringify([a.code,want,a.reasons,a.evidence[0]?.shared,a.evidence[0]?.missing]))
})
for(const [title,c,s] of [
  ['wrong entity','IL-6 increased','IL-8 increased.'],
  ['wrong intervention','药物A降低血压','Drug B lowered blood pressure.'],
  ['wrong time','IL6 decreased at 3 weeks','IL-6 decreased after 3 months.'],
  ['wrong dose','Drug A elevated IL-6 at 10 mg','Drug A elevated IL-6 at 20 mg.'],
  ['other outcome','Drug A significantly reduced blood pressure','Drug A significantly reduced blood glucose.'],
  ['unsupported causation','Drug A caused higher blood pressure','Higher blood pressure was associated with Drug A.'],
  ['nonsignificant result','体重肯定降低','Weight decreased slightly, but the difference was not significant.'],
  ['reversed odds','Sleep improved (OR=1.7)','Sleep improved (OR=0.7).'],
  ['missing P','Drug A significantly lowered blood pressure (P=0.001)','Drug A significantly lowered blood pressure (P<0.05).'],
  ['several groups','血压降低15%','Blood pressure decreased by 15% in adults and by 5% in children.'],
  ['placeholder references','IL-6 significantly increased','References\nIL-6 significantly increased.'],
  ['mismatch protein','A蛋白表达上调','B蛋白表达上调。'],
  ['weak exact words','Drug A increased blood pressure in adults','In children, drug A increased blood pressure.'],
  ['methods not results','Drug A lowered blood pressure','Methods\nDrug A lowered blood pressure.'],
  ['no context','This research confirms the result','We confirmed the result.']
])test('guard | '+title,()=>assert.notEqual(run(c,s).code,'support'))
test('quote must exist verbatim and belong to the same article',()=>{
  const source=makeSource(base,{scope:'full'})
  const r=evaluate('Blood pressure decreased',createIndex(source)),e=r.evidence[0]
  assert.ok(located(source,e))
  assert.ok(!located(source,{...e,quote:e.quote+' '}))
  assert.ok(!located(source,{...e,from:e.from+1}))
  assert.ok(!located({...source,id:'OTHER'},e))
})
test('P-value specificity, confidence limits and units',()=>{
  const q=s=>quantities(s)[0]
  for(const [a,b,expected] of [['P < 0.05','P=0.04','match'],['P <0.05','p=.05','different'],['P=0.01','P<.05','unknown'],['95% CI, 0.87-1.3','95% CI 0.87-1.8','different'],['1 mg','1000 µg','match'],['1 mg','1 mg/kg','absent'],['HR 2.0','OR 2.0','absent'],['2 days','48 h','match']])
    assert.equal(compareQuantity(q(a),q(b)),expected,a+' '+b)
  assert.equal(pSignal(quantities('P=0.05')),'')
  assert.deepEqual(quantities('IL-6, STAT3, P53 and 2020年').map(v=>v.k),[])
})
test('negation is not inferred from non-significant alone',()=>{
  assert.equal(predicatesOf('no significant change').sig,'ns')
  assert.equal(predicatesOf('no significant change').sign,'same')
  assert.equal(predicatesOf('did not increase').neg,true)
  assert.equal(predicatesOf('not only increased').neg,false)
})
