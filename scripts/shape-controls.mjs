import {hardNegatives,lattices} from '../tests/shape-fixtures.mjs'
import {checkLocation} from '../src/study-score.js'
import {hashes} from '../tests/general-fixtures.mjs'
import {inspectImages} from '../src/vision.js'
import {newReport,VERSION} from '../src/model.js'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import cvp from '@techstark/opencv-js'
const cv=await cvp,rows=[],data=[...hardNegatives(),...lattices()]
for(const {kind,seed,frames,t,spacing,turn} of data)for(const on of [true,false]){
  const r=newReport({self:false,filterAnnotations:on})
  const input=frames.map(({w,h,gray},id)=>({w,h,width:w,height:h,id,name:'case-'+id,gray:gray.slice()}))
  r.images=input.map(()=>({}))
  await inspectImages(r,input,()=>cv)
  assert.equal(r.stats.pairs,1)
  assert.equal(r.warnings.length,0)
  const m=r.findings[0]?.data
  const status=t?checkLocation(m,t,...frames).status:m?'false-alert':'clear'
  const row={kind,seed,on,spacing,turn,hashes:hashes(frames),t,status,method:m?.method,support:m?.support,points:m?.points}
  rows.push(row)
  if(t?status!=='hit':m)console.log(kind,seed,on,spacing,turn,status,m?.method,m?.support,m?.points,m?.correlation)
}
assert.equal(rows.length,90)
const flags=rows.filter(x=>x.status==='false-alert').length
const hits=rows.filter(x=>x.status==='hit').length
console.log(data.length,'per mode. Total false alerts',flags,'hits',hits,'of',20)
await mkdir('build',{recursive:true})
await writeFile('build/shape-controls-'+VERSION.replaceAll('.','')+'.json',JSON.stringify({version:VERSION,rows,flags,hits},null,2)+'\n')
if(!process.argv.includes('--reference')){assert.equal(flags,0);assert.equal(hits,20)}
