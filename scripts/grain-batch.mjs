// Multi-file check. Keep the same pair, change the order of all five
// frames and include independent backgrounds and a same-layout negative.
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import cvp from '@techstark/opencv-js'
import {inspectImages as current} from '../src/vision.js'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {VERSION,newReport} from '../src/model.js'
import {inverseMatrix} from '../src/compact.js'
import {checkLocation} from '../src/study-score.js'
import {original,controls,pictures} from '../tests/grain-fixtures.mjs'
import {fixtures,hashes} from '../tests/general-fixtures.mjs'
import {texture} from '../tests/texture.mjs'
import {recount} from '../tests/grain-recount.mjs'
const cv=await cvp,frames=fixtures(original)
const unrelated=pictures(controls(97310583,7)[6])
const inputs=[...frames,...unrelated,texture(97370517)]
const src=process.argv.find(v=>v.startsWith('--baseline='))?.slice(11)
if(!src)throw Error('Supply --baseline=path/to/trusted-0.1.5')
const from=name=>import(pathToFileURL(resolve(src,'src',name+'.js')).href)
const old=(await from('vision')).inspectImages
const oldModel=await from('model')
assert.equal(oldModel.VERSION,'0.1.5')
const scans=[]
for(const reverse of [true,false])for(const on of [true,false])for(const self of [true,false])for(const previous of [true,false]){
 const order=[2,0,3,4,1]
 if(reverse)order.reverse()
 const images=order.map((index,id)=>{
  const {gray,w,h}=inputs[index]
  return {id,name:'item-'+id+'.png',gray:gray.slice(),w,h,width:w,height:h}
 })
 const r=(previous?oldModel.newReport:newReport)({self,fine:true,mirrors:true,filterAnnotations:on})
 r.images=images.map(()=>({}))
 await (previous?old:current)(r,images,()=>cv)
 assert.deepEqual(r.warnings,[])
 assert.equal(r.stats.pairs,10)
 assert.equal(r.stats.intra,self?5:0)
 const alerts=r.findings.filter(f=>f.kind==='images')
 const cross=alerts.map(f=>f.data).filter(m=>m.source!==m.target)
 const intra=alerts.map(f=>f.data).filter(m=>m.source===m.target)
 // The artificial dark grid is rotationally symmetric within itself.
 // Record the pre-existing intra-image false alert separately, without
 // counting it as an inter-image detection or a recovered duplicate.
 assert.equal(intra.length,self?1:0)
 if(self){
  assert.equal(order[intra[0].source],2)
  assert.ok(Math.abs(intra[0].angle+90)<.1)
 }
 const selfAlerts=intra.map(z=>({frame:order[z.source],angle:z.angle,points:z.points,correlation:z.correlation}))
 const source=previous?oldModel.VERSION:VERSION
 const item={source,on,reverse,self,order,pairs:10,intra:r.stats.intra,selfAlerts}
 if(previous){
  assert.equal(cross.length,1)
  assert.deepEqual([order[cross[0].source],order[cross[0].target]].sort(),[2,3])
  scans.push({...item,hit:0,miss:1,unrelatedAlerts:1})
  continue
 }
 assert.equal(cross.length,1)
 const m=cross[0]
 assert.equal(m.support,'grains')
 const left=order.indexOf(reverse?1:0),right=order.indexOf(reverse?0:1)
 assert.deepEqual([m.source,m.target],[left,right])
 const norm=reverse?{...m,matrix:inverseMatrix(m.matrix),areaA:m.areaB,areaB:m.areaA,
  scale:1/m.scale,angle:m.mirror?m.angle:-m.angle}:m
 const locate=checkLocation(norm,original,...frames)
 assert.equal(locate.status,'hit')
 const grid=recount(frames,norm,on)
 assert.equal(grid.points,m.points)
 assert.ok(Math.abs(grid.correlation-m.correlation)<1e-8)
 scans.push({...item,hit:1,miss:0,unrelatedAlerts:0,correctPair:[left,right],...locate,points:m.points,correlation:m.correlation})
 console.log('batch',on,reverse,r.stats.pairs,r.stats.intra,cross.length,intra.length,m.points)
}
for(let i=0;i<scans.length;i+=2)assert.deepEqual(scans[i].selfAlerts,scans[i+1].selfAlerts)
await writeFile('build/grain-batch-'+VERSION.replaceAll('.','')+'.json',JSON.stringify({version:VERSION,hashes:hashes(inputs),scans})+'\n')
