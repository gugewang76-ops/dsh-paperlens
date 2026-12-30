// Read-only replay. Supply authorized JATS files named by PMCID. This script
// does not request a network connection or include copies of the papers.
// Statements include deliberately altered values for testing, not advice.
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {createIndex,evaluate,located} from '../src/cite-search.js'
import {readArticle} from '../src/cite-xml.js'
import assert from 'node:assert/strict'
const tests=[
  [
    "0000308",
    "PMC1817752",
    [
      "共享数据与引用次数增加69%相关",
      "共享数据导致引用次数增加69%",
      "共享数据与引用次数下降69%相关",
      "共享数据与引用次数增加96%相关"
    ],
    [
      "support",
      "partial",
      "conflict",
      "conflict"
    ]
  ],
  [
    "0210292",
    "PMC6322789",
    [
      "Aerobic training reduced body weight",
      "有氧训练降低了体重",
      "有氧训练使体重增加1千克",
      "Aerobic training reduced body weight by 1 kg",
      "Aerobic training increased body weight by 1 kg",
      "Combined training reduced diastolic blood pressure",
      "Combined training increased diastolic blood pressure",
      "Combined training lowered systolic blood pressure",
      "Combined training increased lean body mass",
      "Aerobic training significantly improved sleep"
    ],
    [
      "support",
      "support",
      "conflict",
      "support",
      "conflict",
      "support",
      "conflict",
      "none",
      "support",
      "none"
    ]
  ],
  [
    "0109767",
    "PMC4201471",
    [
      "Walking decreased HbA1c",
      "Walking increased HbA1c",
      "步行降低糖化血红蛋白",
      "步行显著降低收缩压",
      "该荟萃分析发现步行降低舒张压",
      "This meta-analysis included 866 participants",
      "This meta-analysis included 966 participants",
      "Walking lowered diastolic blood pressure",
      "Walking significantly reduced systolic blood pressure",
      "Walking reduced mortality by 50%"
    ],
    [
      "partial",
      "conflict",
      "partial",
      "conflict",
      "support",
      "partial",
      "conflict",
      "partial",
      "conflict",
      "none"
    ]
  ]
]
const root=process.argv[2]
if(!root)throw Error('Pass the authorized JATS data folder as the only argument')
let pairs=0,found=0
for(const [id,pmcid,claims,labels] of tests){
  const name=join(root,pmcid+'.xml'),doi='10.1371/journal.pone.'+id
  const article=existsSync(name)?readArticle(readFileSync(name,'utf8'),{doi,pmcid}):JSON.parse(readFileSync(join(root,'oa-'+id+'.json'),'utf8')).d
  assert.equal(article.pmcid,pmcid)
  assert.equal(article.doi,doi)
  const source={...article,id:pmcid}
  const ix=createIndex(source)
  const codes=claims.map((c,i)=>{
    const r=evaluate(c,ix)
    pairs++
    for(const e of r.evidence){assert.ok(located(source,e));found++}
    if(id==='0000308')assert.ok(r.evidence[0].quote.includes('69%')&&/Results/.test(r.evidence[0].section))
    if(id==='0109767'&&[5,6].includes(i))assert.ok(r.evidence[0].quote.includes('866'))
    if(id==='0210292'&&i===3)assert.match(r.evidence[0].quote,/1\.0 kg/)
    return r.code
  })
  console.log(pmcid,article.blocks.length,ix.review,codes.join(','))
  assert.deepEqual(codes,labels)
}
console.log('PASS',pairs,'public-article regression pairs and',found,'exact source offsets')
