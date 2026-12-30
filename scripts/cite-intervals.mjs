// Uses user-provided open-access articles only. Never fetches a document.
// The prompts are deliberately altered for testing and are not paper text.
import {readFileSync as read,existsSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {readArticle} from '../src/cite-xml.js'
import {evaluate,createIndex,located} from '../src/cite-search.js'
const tests={
  PMC6914335: [
    ["ok","On average, articles with a preprint had 36% more citations."],
    ["wrong","On average, articles with a preprint had 49% more citations."],
    ["wrong","Articles with a preprint had 36% fewer citations."],
    ["ok","Articles with a preprint had a 49% higher Altmetric Attention Score."],
    ["wrong","Articles with a preprint had a 36% higher Altmetric Attention Score."],
    ["wrong","Articles with a preprint had a 49% lower Altmetric Attention Score."],
    ["caution","Publishing a preprint caused a 36% increase in citations."],
    ["wrong","有预印本的文章被引次数高出49%。"],
    ["ok","有预印本的文章被引次数增加36%。"],
    ["wrong","有预印本的文章被引次数减少36%。"]
  ],
  PMC3792178: [
    ["ok","Studies that made data available in a public repository received 9% more citations."],
    ["wrong","Studies that made data available in a public repository received 13% more citations."],
    ["wrong","Studies that made data available in a public repository received 9% fewer citations."],
    ["wrong","Studies that made data available in a public repository received 5% more citations."],
    ["caution","Making data available in a public repository caused a 9% increase in citations."],
    ["wrong","数据共享与引用次数下降9%相关。"],
    ["ok","数据共享与引用次数增加9%相关。"],
    ["wrong","数据共享与引用次数增加13%相关。"]
  ],
  PMC7176083: [
    ["ok","Linking to data in a repository was associated with up to 25.36% higher citation impact."],
    ["wrong","Linking to data in a repository was associated with up to 25.36% lower citation impact."],
    ["wrong","Linking to data in a repository was associated with up to 1.07% higher citation impact."],
    ["caution","Linking to data in a repository increased citation impact by exactly 25.36%."],
    ["wrong","Linking to data in a repository increased citation impact by 35.36%."],
    ["caution","在数据仓库共享数据会直接导致引用次数增加25.36%。"]
  ]
}
const ids={PMC6914335:'10.7554/elife.52646',PMC7176083:'10.1371/journal.pone.0230416',PMC3792178:'10.7717/peerj.175'}
const endpoints={PMC6914335:'36%',PMC7176083:'25.36%',PMC3792178:'9%'}
const path=process.argv[2]
if(!path)throw Error('Pass a directory containing authorized open articles.')
const count={ok:0,wrong:0,caution:0}
let quotes=0
for(const [id,cases] of Object.entries(tests)){
 const doi=ids[id],xml=join(path,id+'.xml')
 const doc=existsSync(xml)?readArticle(read(xml,'utf8'),{doi,pmcid:id}):JSON.parse(read(join(path,id+'-new.json'),'utf8'))
 assert.equal(doc.pmcid,id)
 assert.equal(doc.doi,doi)
 assert.equal(doc.scope,'full')
 const source={...doc,id}
 const ix=createIndex(source)
 for(const [j,[type,claim]] of cases.entries()){
  const r=evaluate(claim,ix)
  const msg=[id,j+1,claim,r.code,r.reasons].join(' • ')
  for(const c of r.evidence){assert.ok(located(source,c),msg);quotes++}
  assert.ok(r.evidence[0]?.quote.includes(endpoints[id]),msg)
  if(type==='ok')assert.ok(['support','partial'].includes(r.code),msg)
  else if(type==='wrong')assert.equal(r.code,'conflict',msg)
  else assert.ok(['unknown','partial','none'].includes(r.code),msg)
  if(id==='PMC6914335'&&[0,1,3,4,7,8].includes(j)){
    const pct=r.evidence[0].checks.find(x=>x.kind==='百分比')
    assert.ok(pct?.evidence.includes([3,4].includes(j)?'49%':'36%'),msg)
  }
  count[type]++
 }
 console.log(id,doc.blocks.length,cases.length,'cases')
}
console.log('PASS second set',JSON.stringify(count),quotes,'verified offsets')
