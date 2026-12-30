// Synthetic regression examples only. No benchmark identifiers or paper
// files are required for this suite.
import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluate,createIndex,makeSource,located} from '../src/cite-search.js'
import {tidy} from '../src/cite-core.js'
import {framed} from '../src/cite-discourse.js'

function predict(q,parts,params={}){
  const {grouped=false,pairs=[],blocked,uncertain,section='abstract',...extra}=params
  const paragraphs=grouped?[parts.join(' ')]:parts
  const s=makeSource(paragraphs.map((text,i)=>({text,where:'Paragraph '+(i+1),section})),{scope:'abstract',...extra})
  const ix=createIndex(s,pairs),r=evaluate({claim:q,uncertain},ix,{blocked})
  assert.ok(!r.cue||r.evidence[r.cue.index])
  if(r.semantic?.related!=null)assert.ok(r.evidence[r.semantic.related])
  const spans=r.semantic?.chain||[]
  assert.equal(new Set(spans.map(a=>a.ordinal)).size,spans.length)
  for(const v of [...r.evidence,...spans])assert.ok(located(s,v))
  assert.equal(r.code==='conflict'&&!!r.cue,false)
  return r
}

for(const [q,link,line,ambiguous,healed] of [
 ['Nara reduces leaf density.','The material was Nara.','This material increased leaf density.','The material was Nara and Nila.','This material reduced leaf density.'],
 ['GX44 increases elbow stiffness.','The treatment was GX44.','This treatment reduced elbow stiffness.','The treatment was GX44 or AN11.','This treatment increased elbow stiffness.'],
 ['Cinder42 lowers air pressure.','The intervention was Cinder42.','This intervention raised air pressure.','The intervention was Cinder42 plus Elm.','This intervention lowered air pressure.'],
 ['柔和训练提高了睡眠评分。','本研究采用的干预措施为柔和训练。','该干预措施降低了睡眠评分。','本研究采用的干预措施为柔和训练和伸展训练。','该干预措施提高了睡眠评分。'],
 ['XQ3降低了疲劳评分。','本研究采用的干预为XQ3。','该干预升高了疲劳评分。','本研究采用的干预为XQ3或YR9。','该干预降低了疲劳评分。']
]){
  for(const grouped of [false,true])test('typed reference and source coordinates '+q+' '+grouped,()=>{
    const hit=predict(q,[link,line],{grouped})
    assert.equal(hit.code,'conflict')
    assert.equal(hit.semantic.kind,'namedAntecedent')
    assert.equal(hit.semantic.chain[0].quote,link)
    assert.equal(hit.evidence[0].quote,line)
    for(const parts of [[link,healed],[ambiguous,line],[line],[line,link],[link,'A third arm was also analyzed.',line],[link,'Methods',line]]){
      assert.notEqual(predict(q,parts,{grouped}).code,'conflict',JSON.stringify(parts))
    }
  })
  for(const opts of [{blocked:'hold'},{uncertain:true},{notice:'retracted'},{review:true},{scope:'partial'},{scope:'excerpt'},{incomplete:true},{ambiguous:true},{section:'Discussion'},{section:'Methods'}]){
    test('incomplete reference '+q+' '+JSON.stringify(opts),()=>assert.notEqual(predict(q,[link,line],opts).code,'conflict'))
  }
}
const vars=['BQL5','COMT91','VALP3']
for(const who of vars){
 const q='The minor C allele of '+who+' is associated with more severe symptoms of Norlake disease.'
 const r='We identify a variant in '+who+' at which the minor (C) allele is associated with a milder course of Norlake disease and with increased risk of severe Westrun disease.'
 test('severity stays with the named disease '+who,()=>{
  const a=predict(q,[r])
  assert.equal(a.code,'conflict')
  assert.equal(a.semantic.kind,'variantSeverity')
  for(const line of [r.replace('milder','more severe'),r.replace('Norlake','Woodland'),r.replace('minor','major'),r.replace('(C)','(T)'),r.replace(who,'BQL29'),r.replace('milder course','lower risk'),r.replace('is associated','is not associated'),r.replace('milder course of Norlake disease','milder course of Westrun disease but a more severe course of Norlake disease')]){
    const p=predict(q,[line])
    assert.notEqual(p.code,'conflict',line)
    if(/BQL29|major|\(T\)/.test(line))assert.ok(!p.cue,'Wrong participant '+line)
  }
 })
 const role='Normal expression of '+who+' has tumor-promoting effects.'
 const pred='An initial analysis predicted a tumor-suppressor role for '+who+' in type R.'
 const conclusion='The results identify '+who+' as a tumor-suppressor gene in type R.'
 test('distinguish a prediction from an independent conclusion '+who,()=>{
  const a=predict(role,[pred,conclusion])
  assert.equal(a.code,'conflict')
  assert.equal(a.evidence[0].quote,conclusion)
  assert.equal(a.semantic.chain[0].quote,pred)
  assert.notEqual(predict(role,[pred]).code,'conflict')
  assert.notEqual(predict(role,[pred,conclusion.replace(who,'FLX8')]).code,'conflict')
  assert.notEqual(predict(role,[pred,conclusion.replace('identify','do not identify')]).code,'conflict')
  assert.notEqual(predict(role,[pred,conclusion,role]).code,'conflict')
 })
 for(const [u,v] of [['The following assertion was withdrawn. ',''],['It is incorrect that ',''],['There was no evidence that ',''],['It is possible that ',''],['Suppose that ',''],['',' This conclusion was subsequently retracted.'],['',' These findings were not confirmed.'],['',' Correction: the data were reported in error.']]){
  test('disavowal '+who+' '+u+v,()=>{
    for(const [claim,source] of [[role,conclusion],[q,r]]){
      const a=predict(claim,[pred,u+source+v])
      assert.notEqual(a.code,'conflict')
    }
  })
 }
}
for(const [q,prior,s,wrong] of [
 ['No one can recover from Torana.','We examined people receiving standard care.','Of the 70 patients with Torana, 5 recovered during follow-up.','Of the 70 patients with Torana, 0 recovered during follow-up.'],
 ['No patient can ever survive Karino.','The population was enrolled prospectively.','Among 32 patients with Karino, 3 survived.','Among 32 patients with Nordia, 3 survived.']
]){
 test('quantified counterexample '+q,()=>{
  const x=predict(q,[prior,s])
  assert.equal(x.code,'conflict')
  assert.equal(x.semantic.kind,'observedSubset')
  for(const line of [wrong,s.replace('patients with','patients without'),s.replace('recovered','recovered their motor function').replace('survived','were expected to survive'),s+' This observation was incorrect.'])assert.notEqual(predict(q,[prior,line]).code,'conflict')
 })
}
test('a typo in the identity of a substance cannot itself establish identity',()=>{
 const q='Zexlinic acid treatment decreases upper plate density.'
 const a=['The study evaluated zeqlinic acid (ZQA).','The group received ZQA treatment.','Upper plate density was increased upon ZQA treatment.']
 assert.notEqual(predict(q,a).code,'conflict')
 const pairs='zexlinic acid = zeqlinic acid'
 assert.equal(predict(q,a,{pairs}).code,'conflict')
 assert.notEqual(predict(q,a,{pairs:pairs+'\nzexlinic acid = zehlinic acid'}).code,'conflict')
 assert.notEqual(predict(q,a).code,'conflict')
})
test('a denial or a retracted definition must block the bridge',()=>{
 assert.equal(framed('An observation.','The following claim is false.',''),true)
 assert.equal(framed('A routine fact.','','This finding held after independent review.'),false)
 assert.equal(framed('We found an effect.','','This effect was not confirmed.'),true)
 assert.equal(framed('该处理提高了评分。','以下结论有误。',''),true)
 assert.equal(framed('该处理提高了评分。','','上述结论已被撤回。'),true)
})
test('fold fast path agrees with complete whitespace normalization',()=>{
 for(const a of ['   One   two ','Item-\u00ad\nword','甲  乙','a\rb\nc','a\u202fb','a\u200fb','a\tb','a\uFEFFb','',' \u00ad   ',null,42]){
  assert.equal(tidy(a),String(a??'').replace(/\u00ad/g,'').replace(/\s+/gu,' ').trim())
 }
})

import {quantities} from '../src/cite-values.js'
test('separate observation window from the visit',()=>{
 const numbers=s=>quantities(s).map(x=>[x.k,x.value])
 assert.deepEqual(numbers('At 18 weeks 7-day point-prevalence remission'),[['时间(h)',3024],['评估时间窗(h)',168]])
 assert.deepEqual(numbers('At 7 days and at 12 weeks'),[['时间(h)',168],['时间(h)',2016]])
})
const visit='Combination therapy with lidora and manira produced significantly higher remission rates at 26 weeks than lidora monotherapy.'
const arms=['INTERVENTIONS Twelve weeks of lidora and manira or lidora and placebo.', 'At 26 weeks, 44% of the combination therapy group achieved prolonged and 49% achieved 7-day point-prevalence remission compared with 31% and 32% in lidora monotherapy (OR, 1.1; P = .20 and OR, 1.2; P = .18, respectively).', 'Neither outcome was significantly different at 26 weeks.']
test('check formulation, outcome, visit and conclusion jointly',()=>{
 const z=predict(visit,arms)
 assert.equal(z.semantic?.kind,'definedArms')
 assert.equal(z.code,'conflict')
 assert.equal(z.semantic.chain.length,2)
})
for(const [part,other] of [['manira','manirax'],['manira','manira XR'],['26','7'],['remission','relapse'],[' and ',' or ']]){
 test('different or incomplete comparison: '+other,()=>assert.notEqual(predict(visit.replace(part,other),arms).code,'conflict'))
}
for(const [name,lines] of [['missing arm definition',arms.slice(1)],['no conclusion',arms.slice(0,2)],['wrong visit',[...arms.slice(0,2),arms[2].replace('26','38')]],['inconsistent statistics',[arms[0],arms[1].replace('.20','.02'),arms[2]]],['mixed arms',[arms[0],arms[0].replace('manira','carenal'),...arms.slice(1)]]]){
 test('unresolved comparison: '+name,()=>assert.notEqual(predict(visit,lines).code,'conflict'))
}
