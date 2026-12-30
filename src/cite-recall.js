// Context can bring an otherwise missed phrase into the shortlist. It never
// counts as shared evidence, an identity, a numerical match or a verdict.
import {fold} from './cite-core.js'

// Presentation of population frequencies and related measures is deliberately
// broad. Absolute counts, rates, exposure and outcome must still be distinguished.
const secondary=[
 [/\b(?:people|persons|carriers|population|cases)\b|人群|人口|患病率|携带者/,/\b(?:prevalence|incidence|frequency|cases)\b.{0,100}\bper (?:\d|hundred|thousand|million|billion)|每(?:千|万|十万|百万)人/i,30],
 [/\b(?:obes\w+|adiposity|fatness|bmi|body[ -]mass index)\b|肥胖|体质指数/,/\b(?:obes\w+|adiposity|fatness|body[ -]mass index|bmi)\b|肥胖|体质指数/i,18],
 [/\b(?:nutri\w+|(?:over|under|mal)nutri\w+|dietary)\b|营养/,/\b(?:under|mal|over)nutri\w+|营养(?:不良|过剩)/i,19],
 [/\b(?:familial|hereditary|genetic|environmental)\b/,/\b(?:environment\w*|heritabilit\w+|hereditary|genetic)\b/i,4]
]
const decision=/\b(?:we conclude|(?:our )?conclusions?\b|our findings (?:show|indicate|suggest)|we (?:found|demonstrate)|interpretation|results)\b|综上|结论|研究发现/i
const relation=/\b(?:no (?:significant |measurable |adverse )?(?:association|effect|change|impact|benefit)|(?:an?|the) (?:significant |detectable |positive |negative )?(?:effect|impact|benefit|association) (?:of|on|was)|(?:protected|protective|protects?|prevents?) (?:from|against)|(?:higher|lower) (?:risk|incidence))\b|无(?:明显|显著)?(?:影响|作用)|有保护作用/i
const causal=/\b(?:protect\w*|prevent\w*|effect|reduce[sd]?|increas\w+|risk|lower[sd]?|caus\w+|impact|affect\w+)\b|保护|预防|影响|风险/
const participant=/^(?:[a-z]{5,}|[a-z]{2,}[\d-]+[a-z\d-]*)\b/
const filler=/^(?:among|having|those|there|these|taking|increased|decreased|evidence|higher|lower|people|women|patients?|study|studies|subjects?|results|published|levels?|after|under|rates?|treatment|whether|using|including|important|compared|increasing|expression|significant|recent|previous|research|between|analysis|group|adults?)$/
const type=t=>t.k.startsWith('时间')
export function contextRanks(c,ix,found){
  const time=c.values.find(type)
  if(ix.rows.length>160||c.text.length>1200)return {time}
  const s=fold(c.text)
  const subject=causal.test(s)&&participant.exec(s)?.[0]
  const actor=subject&&!filler.test(subject)?subject:''
  const exclusive=/\b(?:solely|exclusively|alone|entirely|only by)\b|完全由|仅由/.test(s)
  const comparison=/\b(?:than|compared (?:to|with)|versus)\b|相比|高于|低于/.test(s)
  const access=/\b(?:open[ -]access|non-oa|paywall\w*)\b/.test(s)&&/\b(?:cit(?:e[sd]?|ing|ations?))\b/.test(s)
  const age=/\b([a-z]{5,} age)\b/.exec(s)?.[1]
  const count=c.values.some(v=>v.k==='样本量')
  const terms=secondary.filter(([trigger,,bonus])=>(bonus!==30||count)&&trigger.test(s))
  // A disease suffix or a nominalized process can hide the same lexical root.
  // This helps retrieval only and has no effect on identity comparisons.
  const root=/\b([a-z]{7,})(?:opath(?:y|ies)|ogenesis|ogenetic|ogenicity|ogenically)\b/.exec(s)?.[1]
  // A specific modifier plus a second shared word often distinguishes a
  // concrete measurement from a broad overview using the same topic nouns.
  const specific=(s.match(/\b[a-z]{6,}(?:ic|ous|ive|ary)\b/g)||[]).filter(t=>ix.aux.get(t)?.length<=2).slice(0,5)
  const extra=new Map(),modifiers=new Set()
  // One shared value or related concept is enough for retrieval only. Never
  // use the sign of a difference (or whether it agrees with the claim).
  if(terms.length||access||age||root||specific.length||actor||comparison||exclusive){
    const seen=new Map()
    for(const row of ix.rows){
      let b=seen.get(row.text)
      if(b==null){
        const t=row.text.slice(0,3000)
        b=0
        if(access&&/\b(?:open[ -]access|oa (?:articles?|papers?)|non-oa)\b/i.test(t)&&/\b(?:cit(?:e[sd]?|ing|ations?))\b/i.test(t)){
          b+=16
          if(/\bnon-oa\b/i.test(t)&&/\b(?:than|compared|over|versus)\b/i.test(t))b+=30
        }
        if(access&&/\blikely to be cited\b/i.test(t)&&/\b(?:oa|non-oa|open[ -]access)\b/i.test(row.before))b+=35
        if(age&&t.toLowerCase().includes(age))b+=12
        for(const [,pattern,bonus] of terms)if(pattern.test(t)){
          b+=bonus
          if(bonus>=18&&decision.test(t))b+=10
          if(bonus>=18&&/\b(?:contributors?|determinants?|predictors?|attributable|leading causes?)\b/i.test(t))b+=10
        }
        if(exclusive&&decision.test(t)&&b)b+=36
        if(root&&t.toLowerCase().includes(root))b+=16
        if(actor&&relation.test(t)&&t.toLowerCase().split(/[^a-z0-9-]+/).includes(actor))b+=28
        if(comparison&&/\b(?:than|compared (?:with|to)|versus)\b|相比|高于|低于/i.test(t))b+=8
        seen.set(row.text,b)
      }
      if(specific.length&&specific.some(u=>row.lex.has(u))&&row.terms.size&&[...c.terms.keys()].filter(u=>row.terms.has(u)).length>=2)modifiers.add(row.order)
      if((b&&found.has(row.order))||b>=16){
        extra.set(row.order,b)
        if(!found.has(row.order))found.set(row.order,0)
      }
    }
  }
  return {extra,time,sig:c.p.sig,modifiers}
}
export function contextScore(ctx,row){
  const extra=ctx.extra?.get(row.order)||0
  if(!ctx.time)return extra
  const point=row.values.find(v=>v.k===ctx.time.k)
  if(!point)return extra
  if(point.value!==ctx.time.value)return extra-12
  return extra+17+(ctx.sig&&/\b(?:significant(?:ly)?|non-?significant|neither outcome|both outcomes)\b|显著/i.test(row.focus)?29:0)
}
