import test from 'node:test'
import assert from 'node:assert/strict'
import {newReport,figureId,imageFig} from '../src/model.js'
import {inspectTables} from '../src/numbers.js'
import {references,parseClaim,inspectDocuments,verifyMarks} from '../src/text.js'

function run(lines,tables=[],opts={}){
  const r=newReport(opts)
  inspectTables(r,tables.map((rows,i)=>({name:'data'+i,rows})))
  inspectDocuments(r,[{name:'paper',lines:lines.map((text,i)=>({text,where:'第'+(i+1)+'段'}))}])
  return r
}
const codes=r=>r.findings.map(x=>x.code)
test('multiple callouts, supplementary figures, panels and ranges',()=>{
  assert.deepEqual(references('图1A–C、2和3；Fig. S4, Fig. 5. Figure 8(a) shows'),['1A','1B','1C','2','3','S4','5','8A'])
  assert.deepEqual(references('如图2-4和附图 1 所示。'),['2','3','4','S1'])
  assert.deepEqual(references('As shown in Figure 10 and Supplementary Fig. 3b'),['10','S3B'])
})
test('comparison direction, negation and reversed phrase order',()=>{
  assert.deepEqual(parseClaim('与对照组相比，处理组明显升高（图1）。'),{a:'处理组',b:'对照组',sign:1})
  assert.deepEqual(parseClaim('处理组低于对照组（图 1A）。'),{a:'处理组',b:'对照组',sign:-1})
  assert.deepEqual(parseClaim('Drug was significantly lower than control (Fig. 2B).'),{a:'Drug',b:'control',sign:-1})
  assert.equal(parseClaim('图1中处理组并不高于对照组'),null)
  assert.equal(parseClaim('No increase was detected (Fig. 1)'),null)
})
test('real raw evidence vs labelled sentence and caption',()=>{
  const r=run(['如图 1A 所示，处理组显著高于对照组（P=0.18）。','图 1A. 处理组低于对照组。'],
    [[['图号','组别','读数'],['1A','对照组',10],['1A','处理组',6],['1A','处理组',8]]])
  assert.equal(r.references[0].link,'找到图注');assert.equal(r.stats.checked,2)
  assert.equal(r.claims[0].verification,'反向')
  for(const c of ['direction-data','p-significance','direction-caption'])assert.ok(codes(r).includes(c),c)
})
test('English control, no conflict when caption has swapped subject and predicate',()=>{
  const r=run(['Drug was lower than control (Fig. 1).','Figure 1. Control was higher than drug.'],[[['Figure','control','drug'],['1',9,4]]])
  assert.equal(r.stats.checked,2);assert.deepEqual(codes(r),[])
})
test('ambiguous metrics never become a data-direction verdict',()=>{
  const r=run(['如图 1 所示，处理组显著高于对照组。'],[[['图号','指标','对照组','处理组'],['1','速度',10,9],['1','高度',3,5]]])
  assert.equal(r.stats.checked,0)
  assert.equal(r.claims[0].verification,'未找到唯一的分组数据')
})
test('missing, duplicated, orphan and invalid panel',()=>{
  const r=run(['结果如图 1C 和图 8 所示。','图1. (A) 身高 (B) 体重。','图3. 身高。','图3. 体重。'])
  for(const c of ['duplicate-caption','panel-missing','missing-figure','orphan-figure','figure-gap'])assert.ok(codes(r).includes(c),c)
})
test('statistical consistency and rounding guard',()=>{
  const r=run(['比例为 3/8 (43%)。P = 1.2。无显著差异 P < 0.01。','无显著差异 (p >= 0.05)。1/3 (33.3%)。'])
  assert.equal(codes(r).filter(c=>c==='proportion').length,1)
  assert.equal(codes(r).filter(c=>c==='p-significance').length,1)
  assert.ok(codes(r).includes('p-range'))
})
test('manual column top direction respects axis sign, horizontal bars and tolerance',()=>{
  const p=[[.2,.1],[.9,.8]],c={sign:1}
  assert.equal(verifyMarks(c,p).result,'同向')
  assert.equal(verifyMarks(c,p,'up',true).result,'反向')
  assert.equal(verifyMarks(c,p,'right').result,'反向')
  assert.equal(verifyMarks(c,[[0,.1],[1,.101]]).result,'过于接近')
})

test('supplements keep a separate namespace in files, citations and columns',()=>{
  for(const id of ['附图 4A','补充图4A','Supplementary Figure 4A','S4a','附图S4A'])assert.equal(figureId(id),'S4A')
  for(const p of ['附图4A.png','补充图 4A.jpg','Supplementary Fig. 4_A.tiff','Fig S4A.webp'])assert.equal(imageFig(p),'S4A')
  assert.equal(imageFig('图 4A.png'),'4A')
})
