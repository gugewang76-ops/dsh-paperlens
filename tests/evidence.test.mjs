import test from 'node:test'
import assert from 'node:assert/strict'
import {exportCsv,exportJson,exportHtml,esc,csvField} from '../src/evidence.js'
import {newReport,add} from '../src/model.js'
import {simpleBars} from '../src/bars.js'

test('HTML escapes document strings and CSV neutralizes spreadsheet expressions',async()=>{
  const r=newReport()
  const entry=add(r,'quality','qa','medium','<img onerror=alert()>',['=HYPERLINK()'],'<script>bad</script>','@test')
  entry.note=' +1+1'
  const html=await exportHtml(r),csv=exportCsv(r)
  assert.ok(!html.includes('<script>')&&!html.includes('<img '))
  assert.ok(html.includes('default-src \'none\''))
  assert.ok(html.includes('&lt;script&gt;bad&lt;/script&gt;'))
  assert.match(csv,/"'=HYPERLINK\(\)"/)
  assert.equal(csvField('  -2'),'"\'  -2"')
  assert.equal(esc('G>A & A<B'),'G&gt;A &amp; A&lt;B')
  assert.equal(JSON.parse(exportJson(r)).findings[0].note,entry.note)
})
test('series of mark corrections preserves unique findings',()=>{
  const r=newReport()
  for(let i=0;i<4;i++)add(r,'text','m','info','demo',[],'','')
  r.findings.splice(2,1)
  add(r,'text','m','info','test',[],'','')
  assert.equal(new Set(r.findings.map(f=>f.id)).size,4)
})
function image(horizontal=false,extra=false,shift=0){
  const raw=new Uint8ClampedArray(200*200*4).fill(255)
  const rect=(left,right,top,bottom)=>{
    for(let j=top;j<=bottom;j++)for(let i=left;i<right;i++){
      const offset=horizontal?4*(i*200+199-j):4*(j*200+i)
      raw[offset]=22;raw[offset+1]=130;raw[offset+2]=118
    }
  }
  rect(40,76,49,163);rect(112,148,80,163-shift)
  if(extra)rect(156,191,130,163)
  return raw
}
test('two-bar suggestions require aligned baselines and one clear orientation',()=>{
  const a=simpleBars(image(),200,200),b=simpleBars(image(true),200,200)
  assert.equal(a.axis,'up');assert.equal(b.axis,'right')
  assert.deepEqual(a.points,[[.29,.245],[.65,.4]])
  assert.equal(simpleBars(image(false,true),200,200),undefined)
  assert.equal(simpleBars(image(false,false,9),200,200),undefined)
  assert.equal(simpleBars(new Uint8ClampedArray(200*200*4),200,200),undefined)
})
