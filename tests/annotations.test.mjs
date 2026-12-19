import {test} from 'node:test'
import assert from 'node:assert/strict'
import {matchMetrics,describeMatch} from '../src/match-display.js'
import {annotationFilter,wholeSupport} from '../src/annotations.js'
import {fullMatch,medianScore,thumb,globalCompare} from '../src/registration.js'
import {newReport,add} from '../src/model.js'
import {exportCsv,exportJson,limitsText} from '../src/evidence.js'
import {texture} from './texture.mjs'

test('small-patch grid counts and coefficients have distinct fields and units',()=>{
  const m={points:23,correlation:.9921037,compact:true,angle:0,mirror:false}
  const a=matchMetrics(m)
  assert.equal(a.countLabel,'23 个取样点')
  assert.equal(a.correlationLabel,'局部相关 0.9921')
  assert.equal(a.details,'经二次验证的局部取样点有 23 个，局部灰度相关系数中位数为 0.9921。')
  const r=newReport()
  add(r,'images','self-copy','medium','图内重复',['测试图'],describeMatch(m,1),'',m)
  const item=JSON.parse(exportJson(r)).findings[0]
  assert.equal(item.data.points,23)
  assert.equal(item.data.correlation,.9921037)
  assert.ok(item.detail.includes(a.details)&&exportCsv(r).includes(a.details))
})
test('feature matches and thumbnail correlations do not pretend to be grid samples',()=>{
  const a=matchMetrics({points:49,correlation:.975})
  assert.equal(a.countLabel,'49 个匹配点')
  assert.equal(a.correlationLabel,'局部相关 0.9750')
  assert.match(a.details,/匹配点有 49 个，局部灰度相关系数中位数为 0.9750/)
  const b=matchMetrics({points:0,correlation:1})
  assert.equal(b.countLabel,'')
  assert.equal(b.details,'缩略图灰度相关系数为 1.0000。')
})
test('odd and even-sized correlations use the middle of the sorted data',()=>{
  const samples=[.99,.81,.97,.86].map(score=>({score}))
  assert.equal(medianScore(samples),(.86+.97)/2)
  assert.equal(medianScore(samples.slice(0,3)),.97)
  assert.deepEqual(samples.map(p=>p.score),[.99,.81,.97,.86])
})
test('black, white and coloured graph backgrounds with gridlines have little independent texture',()=>{
  for(const bg of [0,64,174,255]){
    const p=texture(4,192,130)
    for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++)
      p.gray[y*p.w+x]=x%19<2||y%20===4?255-bg:bg
    assert.equal(annotationFilter().texture(p,89,51),false)
  }
})
test('a copied textured area near a margin survives, including reflected source coordinates',()=>{
  const filter=annotationFilter(),p=texture(9,300,220)
  for(let y=0;y<p.h;y++)p.gray.fill(229,y*p.w+120,(y+1)*p.w)
  const q=texture(7,300,220)
  const a={x:280,y:33,u:30,v:183},b={x:24,y:99,u:30,v:183}
  assert.deepEqual(filter.witnesses(p,q,[a,b],true),[a])
  assert.deepEqual(filter.witnesses(p,q,[a,b],false),[b])
  const mask=new Uint8Array(p.w*p.h)
  assert.ok(filter.paint(p,mask,true)>1500)
  assert.equal(mask[33*p.w+280],255);assert.equal(mask[33*p.w+24],0)
})
test('the same header cannot count as full agreement when data exist only on one side',()=>{
  const p=texture(16,320,240),q=structuredClone(p),m=fullMatch(p,q,false,0)
  assert.ok(wholeSupport(p,q,m).ok)
  q.gray.fill(248,52*q.w)
  assert.equal(wholeSupport(p,q,m).ok,false)
  assert.equal(wholeSupport(q,p,m).ok,false)
})
test('the scope explains filtered comparisons and distinguishes an opt-out',()=>{
  const r=newReport()
  r.images.push({name:'图'})
  r.stats.filteredLayouts=3
  assert.match(limitsText(r),/3 次比对/)
  r.options.filterAnnotations=false
  assert.match(limitsText(r),/已关闭标注过滤/)
  assert.doesNotMatch(limitsText(r),/3 次比对/)
})

test('a faint entire image with a uniform exposure shift is not reduced to an empty layout',()=>{
  const p=texture(29,170,125)
  p.gray=p.gray.map(x=>10+x*.039)
  const q={...p,gray:p.gray.map(x=>x+23)}
  p.thumb=thumb(p);q.thumb=thumb(q)
  const m=globalCompare(p,q)
  assert.equal(m.points,0)
  assert.ok(wholeSupport(p,q,m).ok)
  assert.equal(wholeSupport(p,q,{...m,points:18}).ok,false)
})
