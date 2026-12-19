import test from 'node:test'
import assert from 'node:assert/strict'
import {newReport} from '../src/model.js'
import {columnSets,boundResult,keepEvidence} from '../src/bindings.js'
import {inspectTables} from '../src/numbers.js'
import {inspectDocuments} from '../src/text.js'

function state(){
  const report=newReport()
  inspectTables(report,[{name:'原始.csv',rows:[['ID','X','Y'],['1','20','5'],['2','16','7']]}])
  inspectDocuments(report,[{name:'正文',lines:[{where:'P1',text:'实验组高于对照组（图2）。'}]}])
  return {report,claim:0,bindA:'C',bindB:'B'}
}
test('author binds groups without renaming an unlabeled sheet',()=>{
  const s=state(),r=s.report
  assert.deepEqual(columnSets(r)[0].columns.map(c=>c.column),['B','C'])
  assert.equal(r.stats.checked,0)
  const record=boundResult(s)
  assert.deepEqual(record.columns.means,[6,18])
  assert.equal(record.result,'反向')
  keepEvidence(r,record)
  assert.equal(r.findings.filter(x=>x.code==='direction-columns').length,1)
  ;[s.bindA,s.bindB]=[s.bindB,s.bindA]
  keepEvidence(r,boundResult(s))
  assert.equal(r.checks.filter(x=>x.type==='作者指定列').length,1)
  assert.equal(r.checks.at(-1).result,'同向')
  assert.ok(!r.findings.some(x=>x.code==='direction-columns'))
})
test('incomplete or identical columns produce no comparison',()=>{
  const s=state()
  for(const k of ['A','C','Q',''])assert.equal(boundResult({...s,bindB:k}),undefined)
})
