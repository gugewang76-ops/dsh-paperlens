import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeSource,createIndex,evaluate} from '../src/cite-search.js'
import {anchors} from '../src/cite-signals.js'
const traps=[
  ["numeric endpoint vs change","Blood pressure decreased by 20%","Blood pressure decreased to 20% of baseline."],
  ["percentage inversion","Mortality decreased from 40% to 20%","Mortality decreased from 20% to 40%."],
  ["duplicate reuse","Mortality was 20% and 20% in group A and group B, respectively","Mortality was 20% and 30% in group A and group B, respectively."],
  ["units reversed","血压从120 mmHg下降到110 mmHg","Blood pressure decreased from 110 mmHg to 120 mmHg."],
  ["percent difference","The absolute risk of mortality decreased by 4%","The relative risk of mortality decreased by 4%."],
  ["ratio endpoints","吸烟与死亡率升高相关，OR=1.32","Smoking was associated with higher mortality (HR=1.32)."],
  ["ratio negative","Exercise decreased mortality (RR 1.4)","Exercise decreased mortality (RR 0.4)."],
  ["incompatible sign","Mortality decreased by 20%","The reported mortality decreased by -20%."],
  ["counts","The study included 230 cases of diabetes","The study included 430 cases of diabetes."],
  ["count plus change","Pain decreased in 120 cases","Pain decreased in 20 cases."],
  ["counts Chinese","120名患者的焦虑降低","20名患者的焦虑降低。"],
  ["group size","Pain decreased in 220 women","Pain decreased in 120 women."],
  ["bar values","Anxiety scores increased from 2.6 to 3.1","Anxiety scores increased from 2.3 to 3.7."],
  ["unitless","Anxiety scores decreased by 6","Anxiety scores decreased by 2."],
  ["english singular","The study observed lower mortality in 19 patients","The study observed lower mortality in 19 controls."],
  ["before after time","Pain decreased after week 8","Pain decreased at week 4."],
  ["CN timing 2","第8周疼痛减轻","第4周疼痛减轻。"],
  ["subgroups","Blood pressure decreased in patients","Blood pressure decreased only in female patients."],
  ["qualifier previous","Drug A reduced pain","Drug A reduced pain. This effect was not confirmed in the validation sample."],
  ["omitted evidence","Drug A reduced pain","Drug A reduced pain. However, the findings did not survive correction for multiple testing."],
  ["claim not confirmed","Exercise improved sleep","Exercise improved sleep. However, this was a secondary endpoint and the difference disappeared after adjustment."],
  ["power","Exercise improved sleep","There was not enough evidence to conclude that exercise improved sleep."],
  ["opposite verb negation gap","Drug A reduced pain","Drug A was not found in the present investigation to reduce pain."],
  ["no longer","Exercise reduces body weight","Exercise no longer reduces body weight."],
  ["refuted","Exercise reduced body weight","We refuted the hypothesis that exercise reduced body weight."],
  ["discussion speculation","Exercise improved sleep","We speculate that exercise improved sleep."],
  ["cross subject","Aspirin reduced mortality","Warfarin reduced mortality."],
  ["wrong comparator","Aspirin reduced mortality compared with placebo","Aspirin reduced mortality; placebo had no benefits."],
  ["extra concept","Sleep reduced blood pressure in adults with cancer","Sleep reduced blood pressure in adults."],
  ["more exact endpoint","Drug A reduced systolic blood pressure","Drug A reduced diastolic blood pressure."],
  ["exclusive","The drug reduced body weight in all patients","The drug reduced body weight in some but not all patients."],
  ["indirect","Drug A reduced pain","Smith et al. reported that Drug A reduced pain."],
  ["proposed","Drug A reduced pain","Results\nTo determine if Drug A reduced pain, we designed a new study."],
  ["no double inference","Drug A did not reduce pain","Drug A did not fail to reduce pain."],
  ["external reference","Exercise improves sleep","Exercise improves sleep [23]."],
  ["isolated abstract excerpt","Sleep strongly increased anxiety","Sleep increased anxiety only on the first visit."],
  ["same number wrong endpoint","Blood pressure decreased by 20%","Blood pressure decreased after 20% of recruited participants left the study."],
  ["superiority","Group A had higher blood pressure than group B","Group A had higher blood pressure than group C and group B had higher blood pressure than group D."],
  ["arm reversed","Exercise decreased blood pressure more than placebo","Placebo decreased blood pressure more than exercise."],
  ["active passive","The placebo inhibited Exercise","The placebo was inhibited by Exercise."]
]
const positives=[
  ['matching endpoint','Mortality decreased to 20%','Mortality decreased to 20% of baseline.'],
  ['matching delta','Mortality decreased by 20%','Mortality decreased by 20%.'],
  ['same direction','Mortality decreased from 40% to 20%','Mortality decreased from 40% to 20%.'],
  ['valid size','Pain decreased in 120 women','Pain decreased in 120 women.'],
  ['time correspondent','Pain decreased at week 8','Pain decreased after 8 weeks.'],
  ['serum distinction','Serum IL-6 decreased','Serum IL-6 decreased.'],
  ['qualified both','Body weight increased only in men','Body weight increased only in men.'],
  ['same negative','Drug B did not increase heart rate','Drug B did not increase heart rate.'],
  ['same outcome','Anxiety scores increased from 2.6 to 3.1','Anxiety scores increased from 2.6 to 3.1.'],
  ['body mass','体重降低','Body mass decreased.']
]
for(const [name,claim,body] of [...traps,...positives])test('qualifiers | '+name,()=>{
  const result=evaluate(claim,createIndex(makeSource(body,{scope:'full'})))
  const should=positives.some(x=>x[0]===name)
  assert.equal(result.code==='support',should,name+' '+result.code+' '+result.reasons.join(' / '))
})
test('avoid interpreting the plural in scores as a group name',()=>{
  assert.ok(!anchors('Pain scores increased in groups').has('标记S'))
})
