// Controlled, bilingual minimal pairs. Designed independently of the UI
// examples. These checks assess invariants, not real-world accuracy.
import {makeSource,createIndex,evaluate,located} from '../src/cite-search.js'
import {writeFile,mkdir} from 'node:fs/promises'
const failures=[],per={}
const cases=[
 ['blood pressure','血压'],['body weight','体重'],['mortality','死亡率'],['heart rate','心率'],
 ['pain scores','疼痛评分'],['IL-8 expression','IL-8表达'],['sleep scores','睡眠评分'],['anxiety scores','焦虑评分']
]
let n=0,quotes=0
const seen=new Map()
function check(type,claim,ev,expect){
  let ix=seen.get(ev)
  if(!ix){
    ix=createIndex(makeSource('Results\n'+ev,{scope:'full'}))
    seen.set(ev,ix)
  }
  n++
  const r=evaluate(claim,ix)
  const key=type+'_'+expect
  const m=per[key]??={n:0,pass:0}
  for(const e of r.evidence){if(!located(ix.source,e))throw Error('out-of-source quotation');quotes++}
  m.n++
  if(expect==='caution'?r.code!=='support':r.code===expect)m.pass++
  else failures.push({type,claim,ev,expect,result:r.code,why:r.reasons,missing:r.evidence[0]?.missing})
}
const begin=performance.now()
for(const [i,[e,z]] of cases.entries())for(const code of ['H','K'])for(const direction of ['up','down'])for(const amount of [12,31]){
  const up=direction==='up',by=up?'increased':'decreased',opposite=up?'decreased':'increased'
  const time=amount===12?7:14
  const cn='药物'+code+'在'+time+'天后显著'+(up?'升高':'降低')+z+amount+'%'
  const main='Drug '+code+' significantly '+by+' '+e+' by '+amount+'% after '+time+' days'
  const ev=main+' (P = 0.013).'
  check('en',main,ev,'support')
  check('zh',cn,ev,'support')
  check('reverse',main.replace(by,opposite),ev,'conflict')
  check('reverse-zh',cn.replace(up?'升高':'降低',up?'降低':'升高'),ev,'conflict')
  check('wrong-amount',main.replace(amount+'%',(amount+6)+'%'),ev,'conflict')
  check('wrong-time',main.replace(time+' days',(time+7)+' days'),ev,'caution')
  check('wrong-identity',main.replace('Drug '+code,'Drug Q'),ev,'caution')
  check('wrong-endpoint',main.replace(e,cases[(i+1)%cases.length][0]),ev,'caution')
  check('p-limit',main+' (P <0.01)',ev,'conflict')
  check('scope',main+' in patients',ev.slice(0,-1)+' in mice.','caution')
  check('unconfirmed',main,'It remains unclear whether '+ev,'caution')
  check('neighboring-arm',main,'Drug Q '+by+' '+e+' by '+amount+'%. '+main.replace(by,opposite)+'.','conflict')
}
console.log(JSON.stringify({n,quotes,failures:failures.length,elapsed:Math.round(performance.now()-begin),per}))
await mkdir('build',{recursive:true})
await writeFile('build/cite-controlled.json',JSON.stringify({n,quotes,per,failures}))
for(const k of new Set(failures.map(x=>x.type)))console.log(JSON.stringify(failures.find(x=>x.type===k)))
if(failures.length)process.exitCode=1
