// Parallel word-order and attribution probes. Synthetic prose only.
import {test as probe} from 'node:test'
import {makeSource,createIndex,evaluate,located} from '../src/cite-search.js'
import assert from 'node:assert/strict'
const qlist=[
 ['quality','ET17 expression was associated with poor gastric cancer outcomes.','Expression of ET17 in gastric carcinomas correlated with better prognosis.'],
 ['link','Height is inversely related to corrosion damage.','Height was positively associated with corrosion damage.'],
 ['predicate','Coil warming increases cabin temperature.','Coil warming decreases cabin temperature.'],
 ['condition','Transport duration is determined entirely by road traffic.','Transport duration is determined by both road traffic and the train schedule.'],
 ['action','Panel discoloration promotes river erosion.','Panel discoloration inhibits river erosion.'],
 ['role','The recycling chamber has no involvement in moisture accumulation.','The recycling chamber plays a role in moisture accumulation.'],
 ['ability','Cameras lacking image stabilization are capable of detecting sharp edges.','Cameras lacking image stabilization were unable to detect sharp edges.'],
 ['risk','The risk of female workers losing jobs is ten times that of male workers.','Job loss rates were ten times higher in male workers than in female workers.'],
 ['count','Male workers had a higher rate of frost injuries than female workers.','Rates of frost injuries were ten times higher in female workers than in male workers.']
]
const initial=[
 ['exact','S',s=>s],
 ['deny','X',s=>'We disagree with the statement that '+s],
 ['open','X',s=>'A necessary next step is to establish if '+s],
 ['pending','X',s=>'There is insufficient evidence to show that '+s],
 ['disproven','X',s=>'Current data do not support the conclusion that '+s],
 ['future','X',s=>'A new study will test the proposition that '+s],
 ['prior','X',s=>'The protocol prespecified the outcome under the assumption that '+s],
 ['failed','X',s=>'We failed to prove that '+s],
 ['question','X',s=>'Is it true that '+s.replace(/\.$/,'?')],
 ['claim','X',s=>'The statement “'+s+'” was false.'],
 ['corrigendum','X',s=>'The original publication incorrectly stated that '+s],
 ['debunk','X',s=>'The authors withdrew the claim that '+s],
 ['instruction','X',s=>'We have yet to discover whether '+s],
 ['task','X',s=>'The aim was to test whether '+s],
 ['untrue','X',s=>'It would be misleading to say that '+s],
 ['insufficient','X',s=>'Neither dataset confirms that '+s],
 ['flawed','X',s=>'We cannot infer from these data that '+s],
 ['limited','X',s=>'Our findings are inconsistent with the hypothesis that '+s],
 ['invalidated','X',s=>'New results disprove the earlier assertion that '+s],
 ['adjusted','R',s=>'Before adjustment, '+s.slice(0,-1)+', but this relationship disappeared after adjustment.']
]
const test=(name,q,blocks,expected,scope='abstract')=>{
  probe('attribution / '+scope+' / '+name,()=>{
    const doc=makeSource(blocks.map((text,i)=>({text,section:scope==='full'?'Results':'abstract',where:'Unit '+i})),{scope,origin:'user'})
    const result=evaluate(q,createIndex(doc))
    assert.ok(result.evidence.every(e=>located(doc,e)))
    if(expected==='C')assert.equal(result.code,'conflict')
    else assert.notEqual(result.code,'conflict')
    if(expected==='X'||expected==='R')assert.notEqual(result.code,'support')
    if(expected==='S')assert.ok(!result.cue)
    if(result.cue)assert.ok(result.evidence[result.cue.index])
    if(result.semantic?.related!=null){
      assert.ok(result.evidence[result.semantic.related])
      assert.notEqual(result.semantic.related,result.cue?.index??0)
    }
  })
}
for(const scope of ['abstract','full']){
for(const [tag,q,e] of qlist){
 test(tag+'-reverse',q,[e],'C',scope)
 for(const [key,label,fn] of initial)test(tag+'-'+key,q,[fn(key==='exact'?q:e)],label,scope)
 test(tag+'-supporting-passage',q,[e,q],'R',scope)
 test(tag+'-supporting-first',q,[q,e],'R',scope)
}
for(const [tag,q,e] of [
 ['altered-exposure','ET17 expression was associated with poor gastric cancer outcomes.','Loss of ET17 expression in gastric carcinomas correlated with better prognosis.'],
 ['outcome','Water pressure decreased failure rates.','Lower failure rates were associated with increased energy cost.'],
 ['swap','Gear A increases sensor B activation.','Sensor B activation reduces Gear A.'],
 ['exposure-level','Elevated ET17 levels predict poor gastric cancer outcomes.','Low ET17 levels were linked to a better prognosis for gastric cancer.'],
 ['different-marker','MF14 expression signals better colorectal cancer outcomes.','We found poor colorectal cancer prognosis with MF15 expression.'],
 ['other-group','ET17 expression in boys correlated with better gastric cancer outcomes.','Expression of ET17 in gastric carcinomas correlated with poor prognosis in girls.'],
 ['direction-consistent','Injury rates were ten times higher in male workers than in female workers.','Injury rates were substantially lower in female workers than in male workers.'],
 ['rate-base','Injury rates were ten times higher in male workers than in female workers.','Injury rates were ten times higher in female drivers than in male workers.'],
 ['age','Injury rates were ten times higher in young male workers than in young female workers.','Injury rates were ten times higher in old female workers than in old male workers.'],
 ['joint','Screening delays are determined only by staffing.','Testing delays are determined by both staffing and hospital location.'],
 ['mixed-paragraph','Sensor loss reduces the probability of door failure.','An increase in sensor loss reduced the probability of door failure and increased performance.'],
 ['wrong-scope','Condenser flow has no involvement in humidity regulation.','Condenser flow plays a role in the suppression of humidity regulation.'],
 ['ambiguous','Reflectors are uninvolved in light transmission.','Reflectors and optical fibers are both present. Additionally, they participate in light transmission.'],
 ['other','Signaling increases the production of HX3.','HX3 increased the production of signaling molecules.'],
 ['near-identical','Lateral signals induced RP5 secretion.','Lateral signals reduced RP5B secretion.'],
 ['opposite-exposure','Blocking UHC8 activation enhances salt secretion.','UHC8 activation reduces salt secretion.'],
 ['data-subgroup','Pulse combination therapy showed higher remission rates after 8 weeks than monotherapy.','At 8 weeks, 15% of the combination group achieved response compared with 23% in monotherapy.'],
 ['剂量','药物甲能够延缓症状。','高剂量药物乙不能延缓症状。'],
 ['相邻','背景温度使机器生存期延长。','电压上升使机器生存期缩短。'],
 ['否认','隔板参与噪声放大。','没有充分证据表明隔板不参与噪声放大。']
])test(tag,q,[e],'X',scope)
}
