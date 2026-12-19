// Replay all four synthetic pairs in one batch, with self comparison
// enabled. All IDs, image hashes and injected poses stay in this scorer.
import {fixtures,hashes} from '../tests/general-fixtures.mjs'
import {checkLocation} from '../src/study-score.js'
import {focus as cases} from '../tests/filament-fixtures.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const project=process.argv.find(x=>x.startsWith('--source='))?.slice(9)||'.'
const engine=name=>import(pathToFileURL(resolve(project,'src',name+'.js')).href)
const {newReport,VERSION}=await engine('model')
const {inspectImages}=await engine('vision')
import {inverseMatrix} from '../src/compact.js'
import {writeFile,mkdir} from 'node:fs/promises'
import cvp from '@techstark/opencv-js'
import assert from 'node:assert/strict'
const cv=await cvp
const all=cases.flatMap(x=>fixtures(x.t)),scans=[]
assert.equal(new Set(hashes(all)).size,8)
for(const reverse of [false,true])for(const on of [true,false]){
  // Interleave unrelated images. Do not put partners next to each other.
  const order=reverse?[6,4,3,1,7,5,2,0]:[0,2,5,7,1,3,4,6]
  const frames=order.map((n,id)=>{
    const {gray,w,h}=all[n]
    return {w,h,width:w,height:h,id,gray:gray.slice(),name:'frame-'+id}
  })
  const report=newReport({self:true,filterAnnotations:on,fine:true,mirrors:true})
  report.images=frames.map(()=>({}))
  const start=performance.now()
  await inspectImages(report,frames,()=>cv)
  const duration=Math.round(performance.now()-start)
  assert.equal(report.stats.pairs,28)
  assert.equal(report.stats.intra,8)
  assert.deepEqual(report.warnings,[])
  const rows=[]
  for(let i=0;i<8;i++)for(let j=i;j<8;j++){
    const pair=report.findings.filter(({data:m})=>m.source===i&&m.target===j)
    assert.ok(pair.length<=1)
    const m=pair[0]?.data,a=order[i],b=order[j],k=Math.min(a,b)
    const actual=a>b&&m?{...m,matrix:inverseMatrix(m.matrix),areaA:m.areaB,areaB:m.areaA,
      angle:m.mirror?m.angle:-m.angle,scale:1/m.scale}:m
    const target=i!==j&&(a^b)===1?cases[k>>1]:null
    const score=target?checkLocation(actual,target.t,all[k],all[k+1]):{status:m?'false-alert':'clear'}
    rows.push({i,j,case:target?.name,...score,points:m?.points,correlation:m?.correlation,method:m?.support})
  }
  const count=s=>rows.filter(r=>r.status===s).length
  const record={reverse,on,order,hashes:hashes(frames),duration,hit:count('hit'),wrong:count('wrong'),
    missed:count('miss'),clear:count('clear'),falseAlerts:count('false-alert'),rows}
  scans.push(record)
  console.log(reverse,on,record.hit,record.missed,record.wrong,record.clear,record.falseAlerts,duration)
}
await mkdir('build',{recursive:true})
await writeFile('build/filament-batch-'+VERSION.replaceAll('.','')+'.json',JSON.stringify({version:VERSION,scans},null,2)+'\n')
if(!process.argv.includes('--reference'))for(const r of scans){
  assert.equal(r.clear,32)
  assert.equal(r.hit,4)
}
