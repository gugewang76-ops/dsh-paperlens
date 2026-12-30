import test from 'node:test'
import assert from 'node:assert/strict'
import {reviewEvidence,makeReviewPacket,safePacket,attachSuggestion,includePinned,checkSuggestion} from '../src/cite-assist.js'
import {makeSource,located} from '../src/cite-search.js'
import {duringClaim,plain} from '../src/cite-bind.js'
function example(){
 const source=makeSource(['The prior result was qualified.','This treatment decreased memory scores.','Unrelated observation one.','Unrelated observation two.','The treatment was Zunal.','The follow-up was 6 weeks.','Unrelated private personal note.'].map((text,i)=>({text,section:'abstract',where:'S'+(i+1)})),{scope:'abstract',id:'source-only'})
 const s=i=>({block:i,from:0,to:source.blocks[i].text.length,quote:source.blocks[i].text,ordinal:i+1,where:source.blocks[i].where,sourceId:source.id})
 const result={sourceId:source.id,code:'unknown',scope:'abstract',evidence:[s(0),s(2),s(1),s(3)],cue:{index:2},semantic:{chain:[{...s(4),role:'剂型与分组'},{...s(5),role:'时点'},{...s(0),role:'限定条件'}]}}
 return {source,result,s}
}
const link={claim:'Zunal increases memory scores.'}
test('a preview brings the actual focus and verified premises inside four slots without changing the report',()=>{
 const {source,result}=example(),before=structuredClone(result)
 const temp=reviewEvidence(result,source)
 assert.deepEqual(temp.evidence.map(x=>x.ordinal),[2,5,6,1])
 assert.deepEqual(before,result)
 const packet=makeReviewPacket(link,temp,source)
 assert.deepEqual(safePacket(packet),packet)
 assert.deepEqual(Object.keys(packet),['claim','scope','passages'])
 for(const phrase of ['private','剂型','时点','Unrelated'])assert.equal(JSON.stringify(packet).includes(phrase),false)
 for(const [i,p] of packet.passages.entries()){
  const item=checkSuggestion(JSON.stringify({verdict:'partial',evidence:p.id,quote:p.text,explanation:'需核对范围',suggestion:''}),packet)
  const advice=attachSuggestion(item,packet,temp,source)
  assert.equal(advice.where,temp.evidence[i].where)
 }
 const item=checkSuggestion(JSON.stringify({verdict:'partial',evidence:1,quote:packet.passages[0].text,explanation:'需核对范围',suggestion:''}),packet)
 source.blocks[4].text='An unrelated definition.'
 assert.throws(()=>attachSuggestion(item,packet,temp,source))
 assert.throws(()=>reviewEvidence(result,source))
})
test('manual excerpt stays first, duplicates, wrong offsets and cross-source bridges are excluded',()=>{
 const {source,result,s}=example()
 const temp=reviewEvidence(result,source)
 const withPin=includePinned(temp,source,s(5))
 assert.equal(withPin.evidence.length,4)
 assert.deepEqual(withPin.evidence.map(x=>x.ordinal),[6,2,5,1])
 assert.ok(withPin.evidence.every(x=>located(source,x)))
 assert.deepEqual(makeReviewPacket(link,withPin,source).passages.map(p=>p.id),[1,2,3,4])
 assert.throws(()=>reviewEvidence(result,{...source,id:'foreign'}))
 result.semantic.chain[0].sourceId='different'
 assert.throws(()=>reviewEvidence(result,source))
 const basic={...result,semantic:{}}
 assert.equal(reviewEvidence(basic,source),basic)
})
test('nested normalization does not leak mutable state between checks',()=>{
 const f=()=>plain('β-TUMOUR')
 const expected=f()
 assert.throws(()=>duringClaim(()=>{assert.equal(f(),expected);throw Error('stop')}))
 const x=duringClaim(()=>[f(),duringClaim(f),f()])
 assert.deepEqual(x,[expected,expected,expected])
 assert.equal(expected,f())
})
