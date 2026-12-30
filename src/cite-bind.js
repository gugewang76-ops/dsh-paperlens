// Bounded, local alignment of participants and endpoints. No document IDs,
// search labels, network requests, external synonym tables or user history.
import {fold} from './cite-core.js'
const greek={α:'alpha',β:'beta',δ:'delta',γ:'gamma',κ:'kappa',ζ:'zeta',μ:'mu'}
// All uses are synchronous. Repeated canonical forms of one claim,
// quotation or neighbour are discarded before returning to the caller.
let cache
export function duringClaim(fn){
  const prev=cache
  cache=new Map()
  try{return fn()}finally{cache=prev}
}
export function plain(t){
  if(!cache||typeof t!=='string'||t.length>2100)return canon(t)
  let x=cache.get(t)
  if(x!==undefined)return x
  x=canon(t)
  if(cache.size<48)cache.set(t,x)
  return x
}
function canon(t){
  return fold(t).replace(/[αβδγκζμ]/g,s=>greek[s]).replace(/’/g,"'").replace(/\bt\(h\)(\d+)\b/g,'th$1')
    .replace(/\b(interleukin|il)[ -]?(\d+)\b/g,'il$2').replace(/\b([a-z]{1,5})-(\d+[a-z]?)\b/g,'$1$2')
    .replace(/\b([a-z]+)ou(r(?:s|ed|ing|al)?)\b/g,'$1o$2').replace(/\b(anaem|haem|leukaem|oedem)/g,x=>x.replace('ae','e').replace('oe','e'))
    .replace(/\bcarcinomas?\b/g,'cancer').replace(/\b(t|b)-cells?\b/g,'$1 cell').replace(/ *- */g,'-')
}
const stop=new Set(('a an the with of and or for by its it their their in to on at before after as during from is was were has had are having been both between than when among that very significant significantly statistically effect effects higher lower greater better worse poor good rate rates incidence frequency levels level increase reduction increased reduced response responses potential specific risk risks treatment therapies therapy treated subject subjects patient patients people study group groups important more less also only result results lead leads causes cause shows show change changes type may could relates related associated correlated correlate promotes promote promoted decrease decreases decreased increases reduce reduces negatively positively expression outcome outcomes severity progression diseases disease growth development development presence production prognostic prognosis activity survival ability regulation markers protein proteins receptor associated causal role involvement participate impairment absence evidence process cells cell population these those').split(' '))
export function words(s){
  const a=new Set()
  for(let x of s.replace(/'s\b/g,'').replace(/\b([a-z]{2,})[ -]([a-z])(?= |$)/g,'$1 $2').match(/[a-z][a-z\d]*/g)||[]){
    if(x.length<3||stop.has(x))continue
    if(x.length>4)x=x.replace(/ies$/,'y').replace(/(?<!s)s$/,'')
    a.add(x)
  }
  return [...a]
}
export function common(a,b){
  const xs=words(a),ys=new Set(words(b))
  return {found:xs.filter(x=>ys.has(x)),absent:xs.filter(x=>!ys.has(x)),xs}
}
const abbrevCache=new WeakMap()
const packed=x=>x.toLowerCase().replace(/[^a-z0-9]/g,'')
function longForm(left,short){
  // Backwards alignment with a word boundary at the start. A digit must
  // appear in the expansion, except a fully spelled numeric prefix.
  let j=left.length-1
  for(let k=short.length-1;k>=0;k--){
    while(j>=0&&(left[j]!==short[k]||(!k&&j&&/[a-z0-9]/.test(left[j-1]))))j--
    if(j<0)return ''
    j--
  }
  const name=left.slice(j+1).trim()
  if(name.length<=short.length||name.split(/\s+/).length>Math.min(short.length*2,short.length+4)||/\b(and|or|versus|not|compared|than|with|between|increased|reduced|no)\b/.test(name))return ''
  return name
}
const spelling={double:'2',triple:'3',quadruple:'4',quadruplex:'4',triplex:'3'}
export function definitions(ix){
  const old=abbrevCache.get(ix)
  if(old)return old
  const seen=new Map(),known=new Map()
  let prior='',n=0
  // The cache has the lifetime of this index. Do not borrow definitions
  // from another article, titles, bibliographies or a previous check.
  for(const row of ix.rows){
    if(row.text===prior)continue
    prior=row.text
    if((n+=row.text.length)>44000||seen.size>96)break
    if(!row.text.includes('('))continue
    for(const m of row.text.matchAll(/\(([A-Za-z][A-Za-z\d-]{1,9})\)/g)){
      if(!/[A-Z].*[A-Z0-9]/.test(m[1])||/^(?:HR|OR|RR|CI|SD|SE|NS|FIG|ANOVA|I{1,3}|IV|IIA)s?$/.test(m[1]))continue
      const short=packed(m[1].replace(/s$/,''))
      if(!short||short.length<2)continue
      const left=plain(row.text.slice(Math.max(0,m.index-125),m.index)).split(/[.,;:!?()]/).pop().trim()
      let name=longForm(left,short)
      const suffix=/\b([a-z])-(double|triple|quadruple|triplex|quadruplex)$/.exec(left)
      if(!name&&suffix&&suffix[1]+spelling[suffix[2]]===short)name=suffix[0]
      if(!name)continue
      const id=packed(name).replace(/(?<!s)s$/,'')
      if(seen.has(short)&&seen.get(short)!==id){known.delete(short);seen.set(short,null);continue}
      seen.set(short,id)
      known.set(short,{name,id,raw:m[1].replace(/s$/,''),row})
    }
  }
  abbrevCache.set(ix,known)
  return known
}
// Approximate forms are suggestions for the user, never identity evidence.
function nearWord(word,candidate){
  if(word.length<10||word.length!==candidate.length||word[0]!==candidate[0])return false
  let diff=0
  for(let i=0;i<word.length;i++)if(word[i]!==candidate[i]&&++diff>1)return false
  return diff===1
}
export function bindNames(ix,q,t){
  const aliases=[],doubts=[]
  const map=definitions(ix),tokens=new Set(t.match(/\b[a-z][a-z0-9]*/g)||[])
  for(const [short,def] of map){
    if(!tokens.has(short)&&!tokens.has(short+'s'))continue
    const id=packed(q)
    if(id.includes(def.id)&&def.id.length>=5||def.name.includes('-')&&q.includes(def.name))aliases.push({...def,short})
    else{
      const word=words(def.name).find(x=>x.length>=10)
      if(word&&words(q).some(x=>nearWord(x,word)))doubts.push({...def,short})
    }
  }
  return {aliases,doubts}
}
