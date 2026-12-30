// Hand-authored semantic counterexamples, independent of published abstracts.
// S = consistent statement, X = incomparable, C = explicit contradiction,
// R = review requested (no hard flag). No heuristic sees these labels.
export function matrix(){
const all=[]
const add=(family,id,label,q,t,opt={})=>all.push({family,id,label,q,blocks:Array.isArray(t)?t:[t],...opt})
let F=''
const group=(id,q,rows)=>{for(const [name,label,e,opt] of rows)add(F,id+'-'+name,label,q,e,opt)}
for(const [m,other] of [['ZR7','ZR8'],['PAX19','PAX17'],['Linuma','Brensa']]){
 F='quality'
 const q=m+' expression is associated with better lung cancer outcomes.'
 const neg='Expression of '+m+' in lung carcinomas was associated with poor prognosis.'
 const pos='Expression of '+m+' in lung carcinomas was associated with good prognosis.'
 group(m,q,[
 ['matched','C',neg],['consistent','S',pos],['marker','X',neg.replace(m,other)],['diagnosis','X',neg.replace('lung','ovarian')],
 ['negation','X',neg.replace('was','was not')],['tendency','X',neg.replace('was','may be')],['study','X','We tested whether '+neg.toLowerCase()],
 ['contrast','X',pos.slice(0,-1)+', but '+other+' expression was associated with poor prognosis.'],
 ['two','X',[pos,neg]],['other-adjacent','X',m+' expression is associated with remission in lung cancer, while '+other+' expression was linked to poor prognosis.'],
 ['different','X',m+' expression is associated with lower rates of pain, and '+other+' expression is associated with poor lung cancer outcomes.'],
 ['missing','X',m+' expression was associated with poor prognosis in both arms.'],
 ['tag','X',neg,{blocked:'编目身份不明'}],['retraction','X',neg,{notice:'retracted'}],['weak','X',neg,{uncertain:true}],
 ['excerpt','X',neg,{scope:'excerpt'}],['mixed','X',neg.replace('Expression','Reduced expression')],
 ['foreign','X','Earlier studies reported that '+neg],['disputed','X','We rejected the assertion that '+neg],['methods','X',neg,{section:'Methods'}]
 ])
 F='target'
 const q2=m+' signaling reduces ZK5 production in monocytes.'
 const o=m+' signaling induced ZK5 production in monocytes.'
 group(m,q2,[
 ['induce','C',o],['same','S',o.replace('induced','decreased')],['neg','X',o.replace('induced','did not induce')],
 ['same-stem','X',o.replace('ZK5','ZK6')],['species','X',o.replace('monocytes','fibroblasts')],['unrelated','X',o.replace(m,other)],
 ['inverse','X','Loss of '+o],['measured','X','We investigated whether '+o],
 ['other-effect','X',m+' signaling reduced ZK5 production in monocytes and induced ZK6 production in other cells.'],
 ['crossed','X',m+' signaling reduced ZK6 production in monocytes. '+other+' signaling induced ZK5 production in monocytes.'],
 ['weak-cause','X','New data question whether '+o],
 ['mismatched','X',m+' signaling reduced ZK5 uptake and '+other+' signaling induced ZK5 production in monocytes.']
 ])
 F='subject'
 const q3=m+' has no involvement in the development of thermal stress.'
 const a=m+' has a causal role in the development of thermal stress.'
 group(m,q3,[
 ['role','C',a],['ok','S',q3],['inverted','X','Thermal stress has a causal role in the development of '+m+'.'],
 ['other','X',a.replace(m,other)],['partial','X',a.replace('thermal','mechanical')],['maybe','X',m+' may have a causal role in the development of thermal stress.'],
 ['not-proven','X','It is not known whether '+a],['different-role','X',a.replace('has a causal','has no direct')],
 ['antagonist','X','Inhibition of '+a],['null','X',m+' plays no role in the development of thermal stress.'],
 ['hypothesis','X','Our hypothesis was that '+a],['negative','X','There is no evidence that '+a],
 ['repudiation','X','The claim that '+a.slice(0,-1)+' was rejected.']
 ])
 F='ordered'
 const q4=m+' use is not associated with an increased risk of retinal disease.'
 const r='Use of '+m+' was associated with increased risk of retinal disease.'
 group(m,q4,[
 ['link','C',r],['semi','C','No link was identified for most outcomes; '+r],['distractor','X',r.replace('retinal','renal')],
 ['none','S',r.replace('was','was not')],['different','X',r.replace(m,other)],['weaker','X',r.replace('increased','decreased')],
 ['uncertain','X',r.replace('was','was not significantly')],['mixed','X',[q4,r]],['before','X',r.replace('was','prior to surgery was')],
 ['qualified','X',r.replace('was','was never')],['safety','X','Whether '+r.slice(0,-1)+' remains to be determined.']
 ])
 F='action'
 const q5=m+' expression deactivates the purple relay pathway.'
 const activating=m+' expression activates the purple relay pathway.'
 group(m,q5,[
 ['activate','C',activating],['same','S',q5],['unbound','X',activating.replace('purple','yellow')],
 ['adjunct','R',activating.replace('.',' after one year.')],['other','X',activating.replace(m,other)],['experiment','X','The hypothesis was that '+activating],
 ['reported','X','Previous work suggested that '+activating],['not','X',activating.replace('activates','does not activate')],['hedge','X',activating.replace('activates','may activate')],
 ['not-action','X','A drop in '+activating],['cell','X','Inhibition of '+activating]
 ])
}
F='pronoun'
for(const [subject,alternate] of [['Condensers','Batteries'],['Granules','Fibers'],['Sensors','Pumps']]){
 const q=subject+' are uninvolved in signal amplification.'
 const x=subject+' are the main components of the red module.',y='Additionally, they participate in signal amplification.'
 group(subject,q,[
 ['direct','C',subject+' participate in signal amplification.'],['adj','C',[x,y]],['other','X',[alternate+x.slice(subject.length),y]],
 ['two','X',[subject+' and '+alternate+' are the primary modules.',y]],['distant','X',[x,'Two unrelated systems were used.',y]],
 ['negative','X',[x,'They do not participate in signal amplification.']],['aim','X',[x,'We tested whether they participate in signal amplification.']],
 ['second','X',[x,alternate+' participate in signal amplification.']],['unresolved','X',y],['nontransfer','X',[x,'Additionally, they participate in signal attenuation.']]
 ])
}
F='ability'
for(const act of ['tracking','measuring','detecting','suppressing']){
 const q='Devices lacking amplifier KZ7 are more adept at '+act+' low signals during heavy rain.'
 const x='Devices lacking amplifier KZ7 were unable to '+act.replace('ing','').replace('measur','measure')+' low signals during heavy rain.'
 group(act,q,[
 ['deny','C',x],['ok','S',x.replace('unable','able')],['wrong','X',x.replace('low','high')],['condition','X',x.replace('rain','fog')],
 ['without','X',x.replace('lacking','with')],['compare','X',x.replace('KZ7','KZ8')],['unstated','X',x.replace('lacking amplifier KZ7 ','')],['baseline','X',x.replace('unable','not unable')]
 ])
}
F='comparison'
const odds='The risk of male students having accidents is ten times that of female students.'
const t='Accident rates were ten times higher in female students than in male students.'
group('order',odds,[
 ['opposite','C',t],['equivalent','S',t.replace('higher','lower')],['ok','S',t.replace('female','tmp').replace('male','female').replace('tmp','male')],
 ['condition','X',t.replace('accident','road accident').replace('Accident','Road accident')],
 ['or','X',t.replace('students','teachers')],['neg','X',t.replace('were','were not')],['subgroup','X',t.replace('higher','higher after treatment')],
 ['base-rate','X',t.replace('higher in','higher after winter among')],['other','X',t.replace('Accident','Graduation')],['context','X',t.replace('ten times','possibly ten times')]
])
F='temporal'
const subj='Combination therapy produced significantly higher remission rates at 16 weeks than monotherapy.'
const p='At 16 weeks, 25% of the combination group achieved remission compared with 19% in monotherapy.'
const v='There was no significant difference in remission between combination therapy and monotherapy at 16 weeks.'
group('date',subj,[
 ['ns','C',[p,v]],['time','X',[p,v.replace('16 weeks','8 weeks')]],
 ['wrong-outcome','X',[p,v.replace('remission','bleeding')]],['different','X',[p,v.replace('monotherapy','usual care')]],
 ['consistent','S',[p,v.replace('no significant difference','a significant increase')]],['wrong-time','X',[p.replace('16 weeks','12 weeks'),v.replace('16 weeks','12 weeks')]],
 ['time-only','X',p],['report','X',[p,'No effect was detected before 16 weeks.']],
 ['p','X',p.slice(0,-1)+' (P = .17).']
])
const rate='Monotherapy achieved higher recovery rates after 16 weeks than combination therapy.'
const xx='At 16 weeks, 40% of the combination group achieved recovery compared with 12% in monotherapy.'
group('percent',rate,[
 ['higher','C',xx],['same','S',xx.replace('40%','9%')],['timing','X',xx.replace('16 weeks','16 months')],['arm','X',xx.replace('combination','control')],
 ['impaired','X',xx.replace('recovery','relapse')],['ambiguous','X',xx.replace('40%','40% and 19%')],['mixed','X',xx.replace('40%','40% and 11%').replace('12%','12% and 13%')],['equal','X',xx.replace('40%','12%')]
])
F='exclusion'
for(const [a,b] of [['Pollution','Emissions'],['Congestion','Demand'],['Latency','Outage duration']]){
 const q=a+' is driven exclusively by traffic volume.'
 const n=a+' is driven by both traffic volume and supply shortages.'
 group(a,q,[
 ['both','C',n],['alone','S',q],['other','X',n.replace(a,b)],['may','X',n.replace('is','may be')],['excluded','X',n.replace('is','is not')],
 ['other-factors','X',n.replace('traffic volume','tourism')],['context','X','Our hypothesis is that '+n],['both-else','X',n.replace(a,a+' and '+b)],
 ['unproven','X','We did not establish that '+n],['proxy','X',n.replace(a,a+' estimates')]
 ])
}
F='中文'
for(const a of ['紫杉模型','流量单元','热量模型']){
 const q=a+'不参与信号传递。',z=a+'参与信号传递。'
 group(a,q,[['是','C',z],['否','S',q],['存疑','X',a+'可能参与信号传递。'],['条件','X',a+'在特殊条件下参与信号传递。'],
 ['对象','X',a+'参与噪声放大。'],['否定','X','目前没有证据表明'+z],['假设','X','假设'+z],['范围','X',a+'仅在雨天参与信号传递。']])
 const b=a+'使设备生存期延长。',w=a+'使设备生存期缩短。'
 group(a+'生存',b,[['反','C',w],['同','S',b],['换','X',a+'使设备进展减慢。'],['存疑','X',a+'可能使设备生存期缩短。']])
}
return all
}
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createIndex,makeSource,evaluate,located} from '../src/cite-search.js'
import {predicatesOf} from '../src/cite-signals.js'
import {quantities} from '../src/cite-values.js'
import {definitions} from '../src/cite-bind.js'
function sourceIndex(texts,opt={}){
  const source=makeSource(texts.map((text,i)=>({text,section:opt.section||'abstract',where:'Source '+(i+1)})),{scope:opt.scope||'abstract',notice:opt.notice,id:'paper'})
  return createIndex(source)
}
function run(q,blocks,opt={}){
  const ix=sourceIndex(blocks,opt),r=evaluate({claim:q,uncertain:opt.uncertain},ix,{blocked:opt.blocked})
  assert.ok(r.evidence.length<=4)
  assert.ok(r.evidence.every(x=>located(ix.source,x)))
  if(r.cue)assert.ok(r.evidence[r.cue.index])
  if(r.semantic?.related!=null)assert.ok(r.evidence[r.semantic.related])
  return r
}
const scenarios=matrix()
for(const {family,id,label,q,blocks,...opt} of scenarios){
  test('argument alignment / '+family+' / '+id+' / '+label,()=>{
    const r=run(q,blocks,opt)
    if(label==='C'){
      assert.equal(r.code,'conflict',JSON.stringify(r.reasons))
      assert.equal(r.evidence[0].code,'conflict')
      assert.equal(r.cue,null)
    }else{
      assert.notEqual(r.code,'conflict',JSON.stringify(r.reasons))
      if(label==='S')assert.ok(!r.cue)
      if(label==='R')assert.ok(r.cue)
      if(opt.blocked||opt.notice)assert.equal(r.code,'unknown')
    }
    assert.notEqual(r.code,'support')
  })
}
for(const [i,lead] of [
 'The authors rejected the assertion that ', 'There was no evidence that ', 'It remains unclear whether ',
 'It is not known whether ', 'We could not confirm that ', 'This was only a conjecture that ',
 'We tested the hypothesis that ', 'The study aimed to determine whether ', 'We could not establish that '
].entries()){
 test('embedded propositions cannot become verdicts '+i,()=>{
    const r=run('Atlas use is not associated with increased risk of failure.',[lead+'Atlas use is associated with increased risk of failure.'])
    assert.notEqual(r.code,'conflict')
 })
}
test('abbreviations live in their own document and ambiguous definitions do not bind',()=>{
  const one=sourceIndex(['Here we study solid state devices (SSD).'])
  const two=sourceIndex(['The sample standard deviation (SSD) was calculated.'])
  const both=sourceIndex([one.rows[0].text,two.rows[0].text])
  assert.equal(definitions(one).get('ssd').name,'solid state devices')
  assert.equal(definitions(two).get('ssd').name,'sample standard deviation')
  assert.ok(!definitions(both).has('ssd'))
  assert.equal(definitions(one).get('ssd').name,'solid state devices')
})
test('age and species are distinct in adjectival adult',()=>{
  const mouse=predicatesOf('adult mice').roles
  assert.ok(mouse.includes('adult')&&mouse.includes('mouse')&&!mouse.includes('human'))
  assert.ok(predicatesOf('adults with mild fatigue').roles.includes('human'))
  assert.ok(predicatesOf('adult participants').roles.includes('human'))
  assert.ok(!predicatesOf('adult cells').roles.includes('human'))
})
test('fast path consistently normalizes compatibility digits and repeated values',()=>{
  const s='Speed increased by １２％ in ３ hours.'
  for(let i=0;i<3;i++){
    assert.ok(quantities(s).some(x=>x.value===12&&x.k==='百分比'))
    assert.ok(quantities(s).some(x=>x.value===3&&x.k.startsWith('时间')))
    assert.deepEqual(quantities('No numerical result was reported.'),[])
  }
})
test('a later endpoint cannot lend its direction to an earlier exposure',()=>{
  const r=run('Outdoor lighting reduces sleep diversity.',[
   'Outdoor lighting and sleep diversity were associated with an increased risk of work accidents.'
  ])
  assert.notEqual(r.code,'conflict')
})
test('two passages are displayed together for explicit local anaphora',()=>{
  const a='Transmitters are the main component of the assembly.',b='Additionally, they participate in secondary processing.'
  const r=run('Transmitters are uninvolved in secondary processing.',[a,b])
  assert.equal(r.code,'conflict');assert.equal(r.semantic.related,1)
  assert.equal(r.evidence[0].quote,b);assert.equal(r.evidence[1].quote,a)
})
test('review cues point to their own quotation, not just the highest lexical score',()=>{
  const r=run('Primary outcome rates were higher after 9 weeks than after 5 weeks.',[
    'Primary outcome rates were higher at 9 weeks.',
    'Secondary outcome scores were lower at 5 weeks.'
  ])
  assert.notEqual(r.code,'conflict')
})
