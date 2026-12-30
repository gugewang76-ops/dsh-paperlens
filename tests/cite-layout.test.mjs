// Same paper, different paragraph breaks. Letter case, sentence order,
// source text and the identity of all named actors are otherwise invariant.
import test from 'node:test'
import assert from 'node:assert/strict'
import {createIndex,makeSource,evaluate,located} from '../src/cite-search.js'

function inspect(q,formatted){
  const source=makeSource(formatted,{scope:'abstract',name:'offline'})
  const result=evaluate(q,createIndex(source))
  assert.ok(result.evidence.every(x=>located(source,x)),'every displayed interval must be a literal source span')
  return {code:result.code,reason:result.semantic?.kind,cue:result.cue?.kind,
    items:result.evidence.map(e=>e.quote),secondary:result.evidence[result.semantic?.related]?.quote}
}
function layouts(lines){
  // Exhaust all ways of grouping the same sentence sequence for short inputs.
  const out=[]
  for(let cut=0;cut<2**(lines.length-1);cut++){
    out.push(lines.map((s,i)=>i?((cut&(1<<(i-1)))?'\n':' ')+s:s).join(''))
  }
  return out
}
const intro='A panel examined several independent reports.'
const lead='Orbits are an important subject of this study.'
const target='They participate in global regulation.'
const q='Orbits are uninvolved in global regulation.'
const link='We analyzed the genetic contribution to latency.'
const claim='Latency is determined solely by environmental factors.'
const result='Our conclusions are that genetic factors are certainly present.'
const blocks=[
 ['immediate subject',q,[intro,lead,target],'conflict',lead],
 ['different pronoun',q,[lead,'Comets are among the other observations.',target],'hold'],
 ['ambiguous referent',q,[intro,'Orbits and comets are important subjects.',target],'hold'],
 ['unattributed reply',q,[lead,intro,target],'hold'],
 ['explicit same direction','Orbits participate in global regulation.',[intro,lead,target],'hold'],
 ['ellipsis and named subject',claim,[intro,link,result],'conflict',link],
 ['different result',claim,[intro,'We analyzed the genetic contribution to brightness.',result],'hold'],
 ['intervening sentence',claim,[intro,link,'Then we analyzed the independent factor.',result],'hold'],
 ['uncertain cause',claim,[intro,link,'Our conclusions are that genetic factors could be important.'],'hold'],
 ['weak signal',claim,[intro,link,'Our conclusions are that no genetic factors were present.'],'hold'],
 ['numeric direction','At 12 weeks, response was higher with monotherapy than combination.',[
    'We compared response over time.','At 4 weeks monotherapy achieved 60% response compared with 35% with combination.',
    'At 12 weeks monotherapy achieved 40% response compared with 68% with combination.', 'At 20 weeks there were no data available.'],'rank'],
 ['anti-clustering','The southern survey showed a decrease in annual growth.',[
    'The survey compared regions.', 'The southern survey collected annual values.', 'The southern survey showed an increase in annual growth.',
    'The northern survey showed a decrease in growth.', 'The other regions were analyzed later.', 'The survey showed a decrease in daily growth.'],'rank']
]
for(const [name,text,sentences,expect,second] of blocks){
  test('abstract layout / '+name,()=>{
    const different=layouts(sentences)
    const sample=inspect(text,different.at(-1))
    if(expect==='conflict'){
      assert.equal(sample.code,'conflict')
      assert.equal(sample.secondary,second)
    }
    if(expect==='hold')assert.notEqual(sample.code,'conflict')
    for(const layout of different)assert.deepEqual(inspect(text,layout),sample)
  })
}
test('a separate section blocks a pronoun bridge even when the blocks touch',()=>{
  const source=makeSource([{text:intro+' '+lead,section:'results'},{text:target,section:'conclusion'}],{scope:'abstract'})
  assert.notEqual(evaluate(q,createIndex(source)).code,'conflict')
})
test('a skipped heading must not be bridged',()=>{
  assert.notEqual(inspect(q,lead+'\nRESULTS\n'+target).code,'conflict')
})
