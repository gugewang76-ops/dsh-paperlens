import test from 'node:test'
import assert from 'node:assert/strict'
import {makeSource,createIndex,evaluate,located} from '../src/cite-search.js'
import {includePinned,makeReviewPacket,checkSuggestion,attachSuggestion} from '../src/cite-assist.js'
import {reviewCue} from '../src/cite-cues.js'
const evaluateFull=(q,e)=>evaluate(q,createIndex(makeSource(e,{scope:'full'})))
test('late denial of evidence is not a positive assertion or a contradiction of uncertainty',()=>{
  const evidence='Evidence that sleeping longer was associated with lower anxiety was lacking.'
  for(const q of ['Sleeping longer was associated with lower anxiety','Sleeping longer was not associated with lower anxiety']){
    const r=evaluateFull(q,evidence)
    assert.ok(!['conflict','support'].includes(r.code))
    assert.match(r.reasons.join(''),/证据不足/)
  }
})
test('Chinese deferred negation',()=>{
 const e='证明运动降低血压的证据尚不充分。'
 assert.notEqual(evaluateFull('运动降低血压',e).code,'support')
})
test('cues keep judgments separate and identify their original candidates',()=>{
 const evidence=[{section:'Results',focus:'Exercise did not reduce anxiety scores.',shared:['运动','焦虑'],missing:[],coverage:.8,caveats:[],conflicts:[]}]
 assert.equal(reviewCue('Exercise reduced anxiety scores',{code:'partial',evidence}).kind,'neg')
 for(const code of ['conflict','support'])assert.equal(reviewCue('Exercise reduced anxiety scores',{code,evidence}),null)
 assert.equal(reviewCue('Exercise reduced anxiety scores',{code:'unknown',evidence:[{...evidence[0],section:'Discussion'}]}),null)
 assert.equal(reviewCue('Exercise reduced anxiety scores',{code:'unknown',evidence:[{...evidence[0],focus:'Exercise increased anxiety scores.'}]}).kind,'direction')
})
test('hand-picked authenticated evidence can be reviewed even if search missed the term',()=>{
 const source=makeSource('Opening statement.\nOutcome score decreased by 18%.\nSecondary analysis was inconclusive.',{scope:'full'})
 const result=evaluate('Custom symptom list improved',createIndex(source))
 const e={block:1,from:0,to:source.blocks[1].text.length,quote:source.blocks[1].text,sourceId:source.id}
 assert.ok(located(source,e))
 const input=includePinned(result,source,e)
 assert.equal(input.evidence.length,1)
 const p=makeReviewPacket({claim:'Custom symptom list improved'},input,source)
 assert.equal(p.passages[0].text,e.quote);assert.equal(p.passages[0].before,'Opening statement.')
 assert.equal(p.passages[0].after,'Secondary analysis was inconclusive.')
 assert.throws(()=>includePinned(result,source,{...e,quote:e.quote.replace('18%','81%')}))
 const suggestion=checkSuggestion(JSON.stringify({verdict:'support',quote:e.quote,evidence:1,explanation:'模型意见',suggestion:''}),p)
 const attached=attachSuggestion(suggestion,p,input,source)
 assert.ok(attached.manualEvidence);assert.notEqual(attached.code,'support')
})
