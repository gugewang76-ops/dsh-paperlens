// Time-specific outcomes. Compare two ordered series only when the series
// lengths agree, both named arms and the time point match, and every pair
// points in the same direction. Never infer significance from a default alpha.
import {plain,words} from './cite-bind.js'
const arm=/\b(monotherapy|combination|placebo|control|usual care|standard care|intervention|treatment alone|no treatment|single therapy)\b/g
const series=/\b(\d+(?:\.\d+)?)\s*%/g
const time=/\b(?:at |by |after |over |during |follow[- ]up (?:of )?|for )?(\d{1,3})[- ](day|month|year|week)s?\b|\b(day|month|year|week)s?\s+(\d{1,3})\b/g
const outcome=/\b(abstinence|remission|response|survival|success|recovery|reduction|resolution|improvement|completion|adherence|cure|recurrence|mortality|death|infection|relapse|failure|complication|bleeding|events?|discontinuation)\b/g
const negative=/\b(?:relapse|failure|death|infection|recurrence|mortality|complication|bleeding|events?|discontinuation)\b/
const uncertain=/\b(?:assuming|might|could|if|would|uncertain|appear\w*|trend|predicted|expected|may|potential\w*|reported by|not only|or better|unclear|whether|approximately|less than|more than|up to|at least|no more than|no fewer than)\b|[<>=~±]/
const timeTag=s=>[...s.matchAll(time)].filter(x=>!/-day$/.test(x[0])||!/\b(?:prevalence|recall|score|average)\b/.test(s.slice(x.index+x[0].length,x.index+x[0].length+35))).map(x=>(x[1]||x[4])+' '+(x[2]||x[3]))
const arms=s=>[...new Set((s.match(arm)||[]).map(x=>x.replace('single therapy','monotherapy')))]
const values=s=>[...s.matchAll(series)].map(m=>+m[1])
const one=a=>[...new Set(a)].length===1?a[0]:''
const metric=s=>one(s.match(outcome)||[])
const norm=s=>s.replace(/\b(?:wk|wks)\b/g,'weeks').replace(/\b(?:mo|mos)\b/g,'months').replace(/\b(?:combined|dual|combined therapy)\b/g,'combination')
function results(t,clock,groups){
  const head=t.split(/\s*\((?=(?:adjusted |unadjusted )?(?:odds ratio|risk ratio|relative risk|or\b|rr\b|hazard ratio|hr\b|p\s*=|95%))/)[0]
  if(uncertain.test(head)||one(timeTag(head))!==clock)return
  const sides=head.split(/\b(?:compared (?:with|to)|versus|vs\.?)\s+/)
  if(sides.length!==2)return
  const labels=sides.map(x=>one(arms(x)))
  if(!labels.every(x=>x&&groups.includes(x))||labels[0]===labels[1])return
  const event=metric(head)
  if(!event)return
  const [left,right]=sides.map(values)
  if(!left.length||left.length>3||left.length!==right.length||left.some(x=>x>100)||right.some(x=>x>100))return
  if(left.length>1&&!/\bachiev\w*|respectively\b/.test(head))return
  const change=one(left.map((x,i)=>Math.sign(x-right[i])))
  if(!change)return
  const relative=labels[0]===groups[0]?change:-change
  const data=labels[0]===groups[0]?[left,right]:[right,left]
  return {relative,event,data}
}
const hs=s=>/\b(?:not (?:statistically )?significant(?:ly)?|neither (?:outcome|endpoint)|no (?:statistically )?significant|non-?significant)\b/.test(s)
const sig=s=>/\b(?:statistically )?significant(?:ly)?\b/.test(s)
const printRate=xs=>xs.map(x=>x+'%').join('、')
function confirmGroup(q,t){
  // Missing products, conditions, or a disjunction cannot be silently
  // converted into the regimen used in the experiment.
  if(/\b(?:or|and|except|after adjustment|subgroup|instead of|plus)\b/.test(q))return false
  const clean=q.replace(/\b(?:compared|monotherapy|combination|day|week|month|year|greater|significant|statistically|long-term|long|term|control|placebo|more|less|effective|effective(?:ness)?|produced|achieved|showed|reported|led|lead|monotherapies|usual|standard|care|than)\b/g,' ')
  const context=new Set(words(t))
  return words(clean).every(x=>context.has(x))
}
export function timeline(state,e,t){
  const {q,c,candidates}=state
  if(!c.values.length||!t.includes('%')||!/\b(?:significant\w*|higher|lower|more|less|greater|better|worse)\b/.test(q))return
  const claim=norm(q),clock=one(timeTag(claim)),groups=arms(claim)
  if(!clock||groups.length!==2||uncertain.test(claim)||hs(claim)||/\b(?:not|never|without)\b/.test(claim))return
  const data=results(norm(t),clock,groups)
  if(!data)return
  const event=metric(claim),sameEvent=event&&event===data.event
  if(!sameEvent&&(event||!/\b(?:effective|better|worse|efficacy)\b/.test(claim)))return
  const context=confirmGroup(claim,t)
  const when=clock.replace(/ (day|month|week|year)$/,(_,u)=>({day:' 天',month:' 个月',week:' 周',year:' 年'})[u])
  const detail='按文稿组序，'+groups[0]+' 为 '+printRate(data.data[0])+'，'+groups[1]+' 为 '+printRate(data.data[1])
  if(sig(claim)&&sameEvent){
    const proof=candidates.find(x=>{
      if(x===e||x.section!==e.section||Math.abs(x.ordinal-e.ordinal)>4)return false
      const s=plain(x.quote)
      if(!hs(s)||!sig(s)||one(timeTag(s))!==clock||/\b(?:except|other|adverse|safety|subgroup|adjusted|unadjusted|change from baseline|post hoc|exploratory|between visits|within)\b/.test(s))return false
      if(metric(s))return metric(s)===event&&arms(s).length===2&&groups.every(x=>arms(s).includes(x))
      if(!/^neither (?:outcome|endpoint) (?:was|is) (?:statistically )?significantly different /.test(s)||data.data[0].length!==2)return false
      const pvalues=[...t.matchAll(/\bp\s*=\s*(0?\.\d+)/g)].map(x=>+x[1])
      return pvalues.length===2&&pvalues.every(x=>x>0&&x<=1)&&pvalues.length===data.data[0].length
    })
    if(proof){
      const reason=when+'的显著性描述相反。文稿称显著，原文明确表示该时点未达显著'
      const explicit=metric(plain(proof.quote))===event
      const ask=!context?'请先核对联合方案的具体成分和比较条件。未达显著不代表效果相同':!explicit?'请确认“两个结局”的回指和分组。不能从 P 值自行设定阈值':''
      return {kind:'significance',opposed:true,reason,second:proof,ask,note:detail+'。差异未达显著不等于两组等效',verifiedTime:true}
    }
  }
  const beneficial=/\b(?:more effective|better|worse|less effective)\b/.test(claim)
  const positive=/\b(?:higher|greater|more effective|better)\b/.test(claim)
  if(!beneficial&&!/\b(?:higher|lower|greater)\b/.test(claim))return
  const stated=(positive?1:-1)*(beneficial&&negative.test(data.event)?-1:1)
  const ask=!sameEvent||!context||beneficial||sig(claim)?'请核对具体方案、疗效指代与每项的显著性。不能只按百分比判断整体疗效':''
  return {kind:'rates',opposed:stated!==data.relative,reason:when+'的成对比例与文稿方向相反。'+detail,ask,verifiedTime:true}
}
