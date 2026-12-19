import test from 'node:test'
import assert from 'node:assert/strict'
import {parseNumber,inspectTables} from '../src/numbers.js'
import {newReport,colName} from '../src/model.js'
const run=(...tables)=>{const r=newReport();inspectTables(r,tables.map((rows,i)=>({name:'表'+i,rows})));return r}
test('decimal keys preserve long integer identity and coalesce exact units',()=>{
  assert.equal(parseNumber('10%').key,parseNumber('1.0E-1').key)
  assert.equal(parseNumber('0.0100').key,'0.01')
  assert.equal(parseNumber('−1,234.5').value,-1234.5)
  assert.equal(parseNumber('.0001%').key,'0.000001')
  assert.equal(parseNumber('（３.００）').key,'-3')
  assert.equal(parseNumber('1,25'),null)
  assert.notEqual(parseNumber('9007199254740993').key,parseNumber('9007199254740992').key)
  assert.equal(parseNumber('=1+2'),null)
  assert.equal(colName(26),'AA')
})
test('all numeric cells in headerless file, meta columns searchable and excluded from sequence flags',()=>{
  const r=run([[1,2],[3,4],[5,6]], [['样本编号','时间','读数'],...Array.from({length:9},(_,i)=>[i,i+1,Math.sin(i)])])
  assert.equal(r.stats.numeric,33);assert.equal(r.stats.excluded,18)
  assert.equal(r.findings.filter(x=>x.code==='linear-run').length,0)
  assert.ok(r.numbers.find(x=>x.key==='1').n>=3)
})
test('series, duplicate columns and rows across files report correct Excel positions',()=>{
  const col=[1.211,2.37,4.87,1.02,5.7,1.2]
  const a=[['ID','测量1','测量2','测量3'],...col.map((n,i)=>['s'+i,n,n,n+42])]
  const b=[['测量1','测量2','测量3'],[500,501,502],...col.slice(1).map(n=>[n,n,n+42])]
  const r=run(a,b)
  const codes=r.findings.map(x=>x.code)
  assert.ok(codes.includes('repeated-row'));assert.ok(codes.includes('column-copy'))
  assert.deepEqual(r.findings.find(x=>x.code==='series-copy').locations,['表0 · B3–B7','表1 · A3–A7'])
})
test('missing row cannot join two short ranges into a spurious sequence',()=>{
  const r=run([['值'],[1],[2],[],[3],[4],[5]])
  assert.ok(!r.findings.some(x=>x.code==='linear-run'))
})
test('periodicity, dispersion, probability, mixed cell and duplicates',()=>{
  const r=run([['ID','A','B','SD','p值','D'],...[1,2,1,2,1,2,1,2,1].map((e,i)=>['s',e,i*2,i?-1:2,1.3,i===4?'O.1':i])])
  const codes=r.findings.map(x=>x.code)
  for(const c of ['periodic','linear-run','probability','negative-spread','id-repeat','mixed-type'])assert.ok(codes.includes(c),c)
})
test('long and wide chart data aggregate by panel and metric',()=>{
  const r=run([['图号','组别','读数'],['1A','对照组',2],['1A','处理组',3],['1A','处理组',5]],
    [['Figure','Control','Drug'],['Fig. 2',9,6]])
  assert.equal(r.groups.length,2)
  assert.equal(r.groups[0].groups[1].mean,4)
  assert.equal(r.groups[1].fig,'2')
})

test('fixed conversion flags only irregular columns and suppresses clean gradients',()=>{
  const xs=[1,7,3,21,9,4,10,2,5]
  const r=run([['a','b','c','d'],...xs.map((x,i)=>[x,7-2.5*x,i,3*i])])
  const found=r.findings.filter(f=>f.code==='affine-column')
  assert.equal(found.length,1)
  assert.match(found[0].detail,/-2.5/)
  assert.equal(r.tables[0].summary[0].mean.toFixed(5),(xs.reduce((x,y)=>x+y,0)/xs.length).toFixed(5))
})

test('long runs of zero and repeating prefixes',()=>{
  const long=newReport()
  inspectTables(long,[{name:'zero.csv',rows:[['value'],...Array.from({length:49000},()=>['0'])]}])
  assert.ok(long.findings.some(x=>x.code==='constant-run'))
  assert.ok(!long.findings.some(x=>x.code==='periodic'))
  const short=newReport()
  inspectTables(short,[{name:'repeat.csv',rows:[['value'],...[1,1,1,2,1,1,1,2,1,1,1,2].map(n=>[String(n)])]}])
  assert.ok(short.findings.some(x=>x.code==='periodic'))
})
