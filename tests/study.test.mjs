import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {studyImages,synthetic,annotate,examples,copyPatch} from '../src/study-images.js'
import {checkLocation,scoreStudy} from '../src/study-score.js'
import {pixelsOf} from '../src/study-media.js'
import {exactFinder} from '../src/tiles.js'
import {matchMetrics,describeMatch} from '../src/match-display.js'
import {newReport} from '../src/model.js'

const hash=b=>createHash('sha256').update(b).digest('hex')
test('each image study is deterministic and labels alone are not identical files',()=>{
  for(const type of Object.keys(examples)){
    const a=studyImages(type),b=studyImages(type)
    assert.deepEqual(a.targets,b.targets)
    const fingerprints=a.frames.map(f=>hash(f.gray))
    assert.equal(new Set(fingerprints).size,3)
    assert.deepEqual(fingerprints,b.frames.map(f=>hash(f.gray)))
    for(const f of a.frames)assert.equal(f.w*f.h,f.gray.length)
  }
})
test('all 256 intensity levels survive the green display and the luma conversion',()=>{
  const gray=Uint8Array.from({length:256},(_,i)=>i)
  for(const colour of [true,false]){
    const rgba=pixelsOf({gray},colour)
    for(let i=0;i<256;i++){
      const [r,g,b,a]=rgba.subarray(i*4,i*4+4)
      assert.equal(a,255)
      assert.equal((77*r+150*g+29*b+128)>>8,i)
    }
  }
})
test('small integer translations on a weak field require exact equal local tiles',()=>{
  const a=synthetic('faint',85126),b=synthetic('faint',17541)
  const t={sx:83,sy:71,dx:377,dy:183,angle:0,scale:1,mirror:false,w:85,h:58}
  copyPatch(a,b,t)
  const find=exactFinder(),m=find(a,b)
  assert.equal(m.method,'tiles')
  assert.equal(checkLocation(m,t,a,b).status,'hit')
  assert.ok(m.points>=7&&m.correlation===1)
  assert.ok(matchMetrics(m).countLabel.includes(m.points+' 个像素块'))
  assert.ok(describeMatch(m,1).includes('1.0000'))
  assert.equal(find(a,a),undefined)
  const single=synthetic('sparse',2519)
  copyPatch(single,single,t)
  const self=find(single,single)
  assert.equal(checkLocation(self,t,single,single).status,'hit')
})
test('a repeated label or flat area cannot qualify as a translated texture',()=>{
  const find=exactFinder(),frame=seed=>annotate(synthetic('faint',seed),'faint')
  assert.equal(find(frame(72),frame(73)),undefined)
  const flat=frame(2);flat.gray.fill(243)
  assert.equal(find(flat,flat),undefined)
})
test('study score separates location errors, missing items, control alerts and incomplete runs',()=>{
  const {frames,targets}=studyImages('blot')
  const [ab,cc]=targets
  const r=newReport()
  r.images=frames
  const rect=(x,y)=>[[-8,-8],[8,-8],[8,8],[-8,8]].map(([dx,dy])=>[(x+dx)/552,(y+dy)/324])
  const good={source:2,target:2,angle:0,scale:1,mirror:false,matrix:[1,0,0,1,cc.dx-cc.sx,cc.dy-cc.sy],
    areaA:rect(cc.sx,cc.sy),areaB:rect(cc.dx,cc.dy)}
  assert.equal(checkLocation(good,cc,frames[2],frames[2]).status,'hit')
  for(const changes of [{full:true},{angle:4},{mirror:true},{scale:.94},{areaB:rect(2,2)},{matrix:[1,0,0,1,200,60]}]){
    assert.equal(checkLocation({...good,...changes},cc,frames[2],frames[2]).status,'wrong')
  }
  r.findings=[{id:'1',kind:'images',data:good},{id:'2',kind:'images',data:{source:0,target:2}}]
  let score=scoreStudy(r,targets)
  assert.equal(score.hits,1);assert.equal(score.missed,1)
  assert.equal(score.falseAlerts,1);assert.equal(score.complete,false)
  r.stats.intra=3;r.stats.pairs=3
  r.findings.push({id:'3',kind:'images',data:{source:ab.source,target:ab.target,full:true}})
  score=scoreStudy(r,targets)
  assert.equal(score.complete,true);assert.equal(score.wrong,1);assert.equal(score.missed,0)
})
