// Closed, auditable spelling/identifier equivalence. Metadata is embedded,
// never looked up over the network. Only complete tokens are recognized.
// Do not infer equivalence by stripping species, isoforms or stereochemistry.
import {plain} from './cite-bind.js'
const names=[
  ['FOXO3 / FOXO3A','NCBI Gene 2309','foxo3','foxo3a'],
  ['PKCζ / aPKCζ','NCBI Gene 18762, 5590','pkczeta','pkc-zeta','pkcz','apkcz','apkczeta','apkc-zeta'],
  ['tirasemtiv / CK-2017357','PMID 24872402','tirasemtiv','ck2017357','ck-2017357'],
]
const aliases=new Map()
for(const [label,source,...forms] of names){
  const term={label,source,forms}
  for(const f of forms)aliases.set(f,term)
}
export const ident=s=>plain(s).replace(/\s*-\s*/g,'-')
export function hasTerm(s,x){
  if(!x)return false
  let i=-1
  while((i=s.indexOf(x,i+1))>=0){
    if(!/[a-z0-9]/.test(s[i-1]||'')&&!/[a-z0-9]/.test(s[i+x.length]||''))return true
  }
  return false
}
export function userMatch(ix,one,two){
  if(!ix.pairs?.length||!one||!two||one===two)return false
  const groups=ix.pairs.map(a=>a.map(ident)).filter(a=>a.includes(one)||a.includes(two))
  return groups.length===1&&groups[0].includes(one)&&groups[0].includes(two)
}
export function equivalent(ix,one,two){
  if(!one||!two)return
  if(one===two)return {label:'',source:''}
  const entry=aliases.get(one)
  if(entry&&entry===aliases.get(two)){
    // A conflicting user definition or a second full expansion prevents binding.
    if(ix.pairs?.some(g=>g.map(ident).some(k=>entry.forms.includes(k))&&g.map(ident).some(k=>!entry.forms.includes(k))))return
    if(ix.rows.length>400)return
    for(const row of ix.rows){
      if(!row.text.includes('('))continue
      const t=ident(row.text)
      if(entry.forms.some(k=>t.includes('('+k+')'))&&!entry.forms.some(k=>t.includes(k+' (')))return
    }
    return entry
  }
  if(userMatch(ix,one,two))return {label:one+' / '+two,source:'用户术语表'}
}
// Optional retrieval signal, independent of the direction of an assertion.
// Semantic decisions never use the size of this boost as identity evidence.
const variantHint=new RegExp('\\b(?:hyper\\w+emia|hypo\\w+emia|a?pkc-?ζ|'+[...aliases.keys()].join('|')+')(?![a-z0-9])','i')
export function nameHits(c,ix){
  if(ix.rows.length>400||!variantHint.test(c.text))return
  const inputs=ident(c.text).match(/\b[a-z][a-z0-9-]*\b/g)||[]
  const terms=new Set()
  for(const k of inputs){
    const entry=aliases.get(k)
    if(entry)for(const name of entry.forms)if(name!==k)terms.add(name)
  }
  // A biochemical state may name the analyte by prefix and suffix.
  // This is retrieval only. It cannot establish a clinical threshold.
  const substances=inputs.map(k=>/^(?:hyper|hypo)([a-z]{5,})emia$/.exec(k)?.[1]).filter(Boolean)
  if(!terms.size&&!substances.length)return
  const hits=new Map()
  const role=/\b(?:oncogen(?:ic|e)|tumou?r[- ](?:enhanc|promot|suppress))\w*/i
  const asksRole=role.test(c.text)
  for(const row of ix.rows){
    const s=plain(row.focus)
    if(substances.some(k=>hasTerm(s,k))&&/\b(?:plasma|serum|blood|concentrations?|levels?)\b/.test(s))hits.set(row.order,22)
    for(const k of terms)if(hasTerm(s,k)){hits.set(row.order,asksRole&&role.test(s)?30:12);break}
  }
  return hits
}
// A local identifier pair such as "M12 (MRX8)" may not be an acronym.
// Use it for review only. Keep competing expansions unresolved.
export function localPartner(ctx,id){
  if(!id||!/[0-9]/.test(id))return
  const found=new Map()
  for(const row of ctx.near){
    if(!row.text.includes('('))continue
    for(const m of row.text.matchAll(/\b([A-Z][A-Z0-9-]{1,15})\s*\(([A-Z][A-Z0-9-]{1,15})\)/g)){
      const [a,b]=[ident(m[1]),ident(m[2])]
      if(a!==b&&/\d/.test(a)&&/\d/.test(b)){
        if(!found.has(a))found.set(a,new Map())
        if(!found.has(b))found.set(b,new Map())
        found.get(a).set(b,row);found.get(b).set(a,row)
      }
    }
  }
  if(found.get(id)?.size!==1)return
  const [[partner,row]]=found.get(id)
  if(found.get(partner)?.size===1)return {partner,row}
}
