// Independent citation evidence-location check. Input is a separate,
 // user-supplied copy of the AllenAI SciFact release, never bundled.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {makeSource,createIndex,evaluate,located} from '../src/cite-search.js'
const folder=process.argv[2]||'../research',split=process.argv[3]==='train'?'train':'dev'
const read=f=>readFileSync(join(folder,f),'utf8').trim().split('\n').map(l=>JSON.parse(l))
const docs=new Map(read('corpus.jsonl').map(d=>[String(d.doc_id),d.abstract]))
const rows=[],indices=new Map()
for(const c of read('claims_'+split+'.jsonl')){
  const ids=new Set([...(c.cited_doc_ids||[]).map(String),...Object.keys(c.evidence||{})])
  for(const id of ids){
    const labels=c.evidence[id]||[]
    const target=labels[0]?.label||'UNKNOWN',gold=new Set(labels.flatMap(e=>e.sentences))
    if(!docs.has(id))throw new Error('missing document '+id)
    if(!indices.has(id))indices.set(id,createIndex(makeSource(docs.get(id).map((text,i)=>({text,where:'s'+i,section:'abstract'})),{id,scope:'abstract'})))
    const ix=indices.get(id),r=evaluate(c.claim,ix)
    const evidence=r.evidence.map(e=>e.block)
    if(r.evidence.some(e=>!located(ix.source,e)))throw Error('bad location')
    rows.push({cue:r.cue?.kind,review:r.cue?.index,cid:c.id,id,target,code:r.code,evidence,hit1:gold.has(evidence[0]),hit3:evidence.slice(0,3).some(i=>gold.has(i)),hit4:evidence.some(i=>gold.has(i)),gold:[...gold],reasons:r.reasons.map(x=>x.split(/[，、]/)[0]),matched:r.evidence[0]?.coverage})
  }
}
const results={split,pairs:rows.length}
for(const k of ['SUPPORT','CONTRADICT','UNKNOWN','labeled']){
 const group=rows.filter(r=>k==='labeled'?r.target!=='UNKNOWN':r.target===k),n=group.length
 const metrics={n}
 for(const key of ['hit1','hit3','hit4'])if(k!=='UNKNOWN')metrics[key]=group.filter(x=>x[key]).length
 for(const code of ['support','partial','conflict','unknown','none'])metrics[code]=group.filter(x=>x.code===code).length
 if(k!=='UNKNOWN')metrics.allMarked=group.filter(x=>x.gold.every(i=>x.evidence.includes(i))).length
 metrics.reviewCue=group.filter(x=>x.cue).length
 metrics.cueLocated=group.filter(x=>x.cue&&x.gold.includes(x.evidence[x.review])).length
 results[k]=metrics
}
console.log(JSON.stringify(results))
writeFileSync(join(folder,'scifact-'+split+'-results'+(['recheck','frame'].includes(process.argv[4])?'-'+process.argv[4]:'')+'.json'),JSON.stringify({results,rows}))
