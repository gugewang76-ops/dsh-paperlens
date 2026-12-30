import {fold,key,cap,tidy,sourceIdentity,doiList} from './cite-core.js'
import {refHead,sentences,atomicClaims,textBlocks} from './cite-parse.js'
import {anchorsFolded,glossary,predicatesFolded,roles} from './cite-signals.js'
import {quantitiesFolded} from './cite-values.js'
import {contextRanks,contextScore} from './cite-recall.js'
import {nameHits} from './cite-denotation.js'
import {crosscheck} from './cite-crosscheck.js'
import {reviewCue} from './cite-cues.js'
import {assessClaim,scopes} from './cite-compare.js'

const sectionRe=/^(?:[#.\d\s]*)(abstract|summary|background|introduction|aims?|objectives?|subjects?|findings|results?(?: and discussion)?|discussion|(?:materials? and )?methods?|conclusions?|highlights?|supplementary(?: data| materials?)?|背景|摘要|前言|引言|方法|材料与方法|结果(?:与讨论)?|讨论|结论|图注|目的|研究对象)(?:$|\s*[:：])/i
export function makeSource(input,options={}){
  const blocks=typeof input==='string'?textBlocks(input,options.name||'原文'):input
  const identity=sourceIdentity(blocks)
  const ambiguous=doiList(identity.header).length>1
  const source={id:'S1',name:'原文',origin:'user',scope:'excerpt',...identity,ambiguous,...options,blocks}
  if(!blocks?.length)source.scope='meta'
  if(source.scope==='full'&&options.incomplete)source.scope='partial'
  return source
}
// For supplied files distinguish body, front matter and abstract-only
// imports. An abstract never becomes a full article merely because it is a PDF.
export function documentSource(doc,requested='full'){
  const blocks=doc.blocks.map(b=>({...b}))
  const abstract=blocks.findIndex(b=>/^(?:abstract|摘要|summary)\b|^摘要/i.test(b.text))
  const body=blocks.findIndex((b,i)=>i>abstract&&/^\s*(?:[\d.]+\s*)?(?:introduction|materials? and methods?|methods?|results?|discussion|正文|前言|引言|材料与方法|方法|结果|讨论)(?:\s*[:：]?\s*)$/i.test(b.text))
  const firstId=blocks.findIndex((b,i)=>i<8&&/^(?:doi|pmid|pmcid|https?:\/\/(?:dx\.)?doi\.org)[\s:,：/]|^\d{4}\.\s*doi\b/i.test(b.text))
  let scope=requested
  if(abstract>=0&&abstract<16&&body<0&&requested==='full')scope='abstract'
  const front=abstract>0&&abstract<18?abstract:body>0&&body<12&&firstId>=0?body:firstId>=0?firstId+1:0
  if(front)for(let i=0;i<front;i++)blocks[i].kind='header'
  if(doc.incomplete&&scope==='full')scope='partial'
  return makeSource(blocks,{id:doc.id,name:doc.name,origin:'user',scope,incomplete:doc.incomplete,format:doc.format})
}
function interpret(text,lexicon){
  const clean=fold(text)
  const p=predicatesFolded(clean),values=quantitiesFolded(clean)
  const terms=anchorsFolded(clean,lexicon)
  return {p,values,terms}
}
function roleHint(blocks){
  const method=blocks.filter(b=>/method|design|participant|方法|对象|设计/i.test(b.section||'')).slice(0,4)
  const intro=blocks.slice(0,10)
  const hints=[...new Set(roles(fold([...intro,...method].map(x=>x.text).join(' ').slice(0,3800))))]
  // Do not transfer design signals between species or study arms.
  const types=['human','mouse','rat','animal','cell']
  return hints.filter(x=>!['female','male','adjusted','unadjusted'].includes(x)&&(!types.includes(x)||hints.filter(t=>types.includes(t)).length===1))
}
// Retrieval can be broader than the evidence judgment. Variant English
// endings and whole-sentence overlap only affect candidate ordering.
function retrieval(text){
  const words=fold(text).match(/[a-z][a-z0-9]*(?:-[a-z0-9]+)*/g)||[]
  const unique=new Set()
  for(let t of words){
    if(t.length<3||/^(?:the|not|that|this|those|these|have|were|been|are|has|can|had|from|but|was|than|and|with|its|for|into|under|their|may|both|each|during|which|where|among|also|after|between|about|more|less|our|other|show|study|studies|found|patients|analysis|such|group|groups|then|there|here|while|different|compared|results|data|observed|including|significantly|significant|effect|following|without|through|however)$/.test(t))continue
    t=t.replace(/-/g,'')
    if(t.length>5)t=t.replace(/(?:ations?|atively|ally|ability|ively|ments?|ences?|ances?|ness|ated|ing|ies|ity|ers|ed|es|al|ly|s)$/,'')
    if(t.length>=3)unique.add(t)
  }
  return unique
}
export function createIndex(source,pairs=[]){
  if(typeof pairs==='string')pairs=glossary(pairs)
  const rows=[],index=new Map(),aux=new Map(),blocks=source.blocks||[]
  const intro=source.scope==='abstract'?[]:null
  let section='',truncated=false,sentenceCount=0,priorBlock=-1,priorTail=''
  outer:for(const [i,b] of blocks.entries()){
    if(!b.text)continue
    if(refHead.test(b.text)||/^(references|bibliography|参考文献)$/i.test(b.section))break
    const h=sectionRe.exec(b.text)
    section=b.section||h?.[1]||section
    if(h&&h[0]===b.text||b.kind==='title'||b.kind==='header'||/^(?:doi|pmid|pmcid)\s*[:：]?\s*\S+$/i.test(b.text))continue
    const ss=sentences(b.text)
    // A pasted abstract can contain any number of sentences per paragraph.
    // Keep block coordinates for relocation, but resolve only the actual
    // preceding sentence. Do not jump over a heading or an omitted block.
    const previous=priorBlock===i-1?priorTail:''
    priorTail=ss.at(-1)?.text||''
    priorBlock=i
    for(const [j,s] of ss.entries()){
      const ordinal=++sentenceCount
      if(intro&&ordinal<=10)intro.push({text:s.text,section})
      if(s.text.length<4)continue
      const lex=retrieval(s.text)
      const parts=atomicClaims(s.text)
      for(const [piece,part] of parts.entries()){
        if(rows.length>=18000){truncated=true;break outer}
        const focus=part.trim()
        if(focus.length<3)continue
        const {p,terms,values}=interpret(focus,pairs)
        if(!terms.size&&!values.length&&!lex.size)continue
        // Atomic splitting may detach a following result from a condition.
        // Recover only a veto on the existing number. Never introduce values
        // from other clauses, and never bind an ambiguous or repeated amount.
        if(parts.length>1&&s.text.length<=460&&values.length===1&&piece===0&&
           !values[0].basis&&/^(?:百分比|百分点)$/.test(values[0].k)&&
           /(?:后|以后|之后|时|的情况下|\b(?:then|afterwards))$/i.test(focus)){
          const full=quantitiesFolded(fold(s.text))
          if(full.length===1&&full[0].basis==='条件'&&values[0].raw===full[0].raw)values[0].basis='条件'
        }
        // A numeric continuation may depend on an earlier subject. Use only
        // the numeric-free lead-in. Never borrow a different arm's values.
        let carry=[]
        if(piece&&values.some(v=>v.outcome)&&/^(?:a |an |up to |at least |as much as |最高(?:可达)?|大约|约)?[+\-]?\d/i.test(focus)){
          const lead=parts.slice(0,piece).join(' ').trim()
          if(lead.length<=430&&!/\d|[\[\]]|group\s+[a-z]\b|\b(?:respectively|either|versus|whereas|but not|other (?:group|arm)|another|compared (?:to|with)|from baseline|vs\.?)\b|(?:组|而非|相比|对照|分别)/i.test(lead)){
            const prefix=interpret(lead,pairs)
            if(!prefix.values.length&&!prefix.p.neg&&!prefix.p.background&&!prefix.p.sign&&!prefix.p.sig&&!prefix.p.tentative){
              for(const [term,w] of prefix.terms)if(!terms.has(term)){terms.set(term,w);carry.push(term)}
              if(prefix.p.assoc&&!p.assoc)p.assoc=true
            }
          }
        }
        const order=rows.length
        const before=ss[j-1]?.text||previous
        const after=ss[j+1]?.text||blocks[i+1]?.text||''
        const totalCount=values.some(x=>x.k==='样本量')&&/\b(?:a total of|in total|overall|altogether|entire (?:sample|study|cohort))\b|(?:共计|共纳入|总计|总样本|合计|共招募)/i.test(focus)&&!/\b(?:subgroups?|subset|outcome[- ]specific|arm|subsample)\b|亚组|子集|子样本/i.test(focus)
        const quotedElsewhere=/\[\s*\d+(?:\s*[,–-]\s*\d+)*\s*\]/.test(s.text)
        const row={...s,i,j,ordinal,lex,carry,totalCount,quotedElsewhere,section,order,focus,terms,p,values,before:before.slice(-320),after:after.slice(0,320),multiple:parts.length>1}
        rows.push(row)
        for(const term of lex){if(!aux.has(term))aux.set(term,[]);aux.get(term).push(order)}
        for(const k of terms.keys()){
          if(!index.has(k))index.set(k,[])
          index.get(k).push(order)
        }
      }
    }
  }
  const review=source.review||/\b(?:systematic review|meta-analysis|this review)\b|综述|荟萃分析/i.test((source.title||'')+' '+(intro||blocks).slice(0,5).map(x=>x.text).join(' ').slice(0,780))
  return {id:source.id,rows,index,aux,source,review,background:roleHint(intro||blocks),pairs,truncated,sentenceCount}
}
function claimProfile(link,pairs){
  const input=typeof link==='string'?link:link.claim
  const text=tidy(input.replace(/^(?:[\p{L}’'-]+ (?:et al\.?|and [\p{L}’'-]+)|[A-Z][a-z]+)\s+(?=(?:reported|found|demonstrated|observed|showed|suggested)\b)/u,'').replace(/^[\p{Script=Han}]{2,5}等(?:人)?(?:研究)?(?:认为|发现|指出|报道|显示)/u,''))
  const values=interpret(text,pairs)
  const studyTotal=values.values.some(x=>x.k==='样本量')&&!values.p.sign&&!values.p.assoc&&!values.p.causal&&/\b(?:study|meta[- ]analysis|systematic review|total|enrolled|included|recruited|trial)\b|研究|分析|共计|总计|纳入|招募|试验/i.test(text)&&!/\b(?:group|subgroup|arm|outcome|subset)\b|组|子集|结局/i.test(text)
  return {text,...values,studyTotal,uncertain:link.uncertain}
}
// Cache only against the lifetime of a particular indexed row.
const rowKeys=new WeakMap()
function dedupKey(row){
  if(!rowKeys.has(row))rowKeys.set(row,key(row.text))
  return rowKeys.get(row)
}
const critical=t=>/^标记/.test(t)||/\d/.test(t)
export function located(source,item){
  const b=source?.blocks?.[item?.block]
  return !!b&&item.sourceId===source.id&&Number.isInteger(item.from)&&item.from>=0&&Number.isInteger(item.to)&&item.to<=b.text.length&&item.to>item.from&&b.text.slice(item.from,item.to)===item.quote
}
function quote(source,row,assessment,rank){
  const b=source.blocks[row.i]
  const result={sourceId:source.id,block:row.i,ordinal:row.ordinal,where:b.where,page:b.page,section:row.section,quote:row.text,focus:row.focus,from:row.from,to:row.to,before:row.before,after:row.after,...assessment,rank}
  if(!located(source,result))throw new Error('未能将证据定位回原文，已排除此条。')
  return result
}
export function emptyEvidence(reason,source){
  return {code:'unknown',sourceId:source?.id||'',scope:source?.scope||'meta',reasons:[reason],evidence:[],searched:0}
}
import {duringClaim} from './cite-bind.js'
export function evaluate(link,ix,options={}){
  return duringClaim(()=>score(link,ix,options))
}
function score(link,ix,options){
  if(!ix)return emptyEvidence('未绑定可读原文，请上传、粘贴或按需检索。')
  const {source,rows,index,aux,review,background,pairs,truncated}=ix
  const scope=truncated?'partial':source.scope
  if(!rows.length||scope==='meta')return emptyEvidence('没有可检索的原文段落，书目信息不能证明观点。',source)
  const c=claimProfile(link,pairs)
  if(!c.terms.size||!c.text)return emptyEvidence('未找到足够明确的对象或指标，请手动调整需核查的句子。',source)
  const weights=new Map(),found=new Map()
  let weight=0
  for(const [k,v] of c.terms){
    const matches=index.get(k)||[]
    const w=v*(1+Math.min(1.1,Math.log((rows.length+1)/(matches.length+1))*.16))
    weights.set(k,w);weight+=w
    for(const j of matches)found.set(j,(found.get(j)||0)+w)
  }
  const lexical=new Map()
  let sum=0
  for(const t of retrieval(c.text)){
    const hits=aux.get(t)||[]
    if(!hits.length)continue
    const w=1+Math.log(1+rows.length/hits.length)*.32
    sum+=w
    for(const j of hits){
      lexical.set(j,(lexical.get(j)||0)+w)
      if(!found.has(j))found.set(j,0)
    }
  }
  const otherNames=nameHits(c,ix)
  if(otherNames)for(const j of otherNames.keys())if(!found.has(j))found.set(j,0)
  const context=contextRanks(c,ix,found)
  const ranked=[]
  // Resolve the query's measurement families once. The same question can
  // have thousands of matching rows in a long paper.
  const tests=c.values.map(v=>({k:v.k,outcome:v.outcome,numeric:!['时间','样本量','未标单位的数值'].includes(v.k)&&!v.k.startsWith('误差')}))
  const measured=tests.some(x=>x.numeric)
  const rescore=!!(context.time||context.extra?.size)
  for(const [pos,hit] of found){
    const row=rows[pos],p=row.p
    const coverage=hit/weight
    const ratio=(lexical.get(pos)||0)/(sum||1)
    if(coverage<.03&&ratio===0&&!otherNames?.has(pos)&&!context.extra?.has(pos))continue
    const evidenceSection=/result|finding|结论|结果|conclusion|caption|图注/i.test(row.section)
    const low=/method|design|discussion|background|introduction|前言|方法|讨论|引言|背景/i.test(row.section)
    const hasRelationship=!!(p.sign||p.assoc||p.causal||p.sig||row.values.length)
    const predMatch=(c.p.sign&&p.sign?6:0)+(c.p.causal&&(p.causal||p.assoc)?4:0)
    // Rank measurement type and endpoint without looking at whether the
    // reported value agrees. Avoid allocating a new array per row.
    let qtyQuality=0,numbers=0,match=false,mismatch=false,foundType=false
    if(row.values.length)for(const q of tests){
      let n=0,exact=false,specified=false
      for(const v of row.values){
        if(v.k!==q.k)continue
        n++
        if(q.numeric&&q.outcome&&v.outcome){
          specified=true
          if(v.outcome===q.outcome)exact=true
        }
      }
      if(n)numbers++
      if(n>1)qtyQuality=-3
      if(q.numeric&&n)foundType=true
      if(exact)match=true
      else if(specified)mismatch=true
    }
    const measurement=!measured?0:mismatch?-16:match?20:foundType?8:-5
    // Rank on entity, context, relation and type of measurement. Do not
    // prefer agreement over contradictions during retrieval.
    const relative=row.ordinal/ix.sentenceCount
    const placement=scope==='abstract'?(relative>=.46?7:relative<.23?-6:0):0
    const summaryOnly=scope==='full'&&/^(?:abstract|摘要|summary)$/i.test(row.section)
    const sampleScore=c.studyTotal&&p&&!row.p.sign&&row.values.some(x=>x.k==='样本量')?(row.totalCount?38:4):0
    const rank=(otherNames?.get(pos)||0)+(rescore?contextScore(context,row):0)+measurement+sampleScore+(row.quotedElsewhere?(low?-20:-9):0)+(summaryOnly?-5:0)+predMatch+qtyQuality+coverage*52+Math.min(hit,8)*1.1+ratio*34+placement+(evidenceSection?8:low?-6:1)+(hasRelationship?10:-8)+(p.background?-10:0)+Math.min(3,numbers)*3+(c.p.assoc&&p.assoc?4:0)+(c.p.roles.some(r=>p.roles.includes(r))?4:0)
    ranked.push({pos,coverage,rank})
  }
  // A rare adjective is only a tie-breaker for weak matches. Do not
  // move generic background above well-anchored results.
  if(context.modifiers?.size&&!ranked.some(x=>x.rank>=40)){
    for(const x of ranked)if(context.modifiers.has(x.pos))x.rank+=7
  }
  ranked.sort((a,b)=>b.rank-a.rank||a.pos-b.pos)
  const seen=new Set(),shortlist=[],candidates=[]
  for(const {pos,coverage,rank} of ranked.slice(0,90)){
    const row=rows[pos],skey=dedupKey(row)
    if(seen.has(skey)||!skey)continue
    seen.add(skey)
    const shared=[],missing=[],specificMissing=[]
    for(const [k,v] of c.terms)if(row.terms.has(k))shared.push(k)
    else {missing.push(k);if(critical(k)||v>=2.5)specificMissing.push(k)}
    // Do not certify a statement about just a group, technique or broad topic.
    const strong=shared.some(t=>c.terms.get(t)>=1.3)||shared.length>=3
    if(!strong&&coverage<.05&&!lexical.has(pos)&&!otherNames?.has(pos)&&!context.extra?.has(pos))continue
    shortlist.push({row,rank,coverage,shared,missing,specificMissing,strong})
    if(shortlist.length>=14)break
  }
  // Keep the same shortlist, including ties. Resolve block diversity before
  // scoring relations. Only a close competitor can affect the final verdict.
  // For abstracts, the sentence shortlist is already deduplicated.
  // Physical line breaks must not deprioritize an adjacent result.
  if(scope==='excerpt'){
    const blocksSeen=new Set()
    for(const item of shortlist){
      if(blocksSeen.has(item.row.i))item.rank-=6
      blocksSeen.add(item.row.i)
    }
    shortlist.sort((a,b)=>b.rank-a.rank)
  }
  for(const {row,rank,coverage,shared,missing,specificMissing,strong} of shortlist){
    if(candidates.length>=4&&(scope!=='full'||rank<shortlist[0].rank-12))break
    const assessment=assessClaim(c,row,{shared,coverage,missing,specificMissing,scope,background,review,pairs,section:row.section})
    if(row.carry.some(t=>shared.includes(t))){
      const caveat='该数值承接本句前半部分的对象，请核对完整句子和比较范围'
      assessment.caveats.push(caveat)
      assessment.reasons.push(caveat)
      if(assessment.code==='support')assessment.code='partial'
    }
    if(assessment.code==='support'&&!strong){
      assessment.code='partial';assessment.reasons=['匹配词过于宽泛，不能确认研究终点']
    }
    if(assessment.code==='support'&&row.multiple&&row.focus!==row.text&&row.focus.length<row.text.length*.35){
      assessment.code='partial';assessment.reasons=['仅命中复合句的一小部分，请核对其修饰范围']
    }
    const candidate=quote(source,row,assessment,rank)
    candidates.push(candidate)
  }
  const semantic=!options.blocked&&source.notice!=='retracted'?crosscheck(c,ix,scope,candidates):null
  let best=candidates[0],others=candidates.slice(1)
  const comparable=candidates.filter(x=>x.rank>=best.rank-12&&x.coverage>=.71)
  const both=comparable.find(x=>x.code==='support'),opposed=comparable.find(x=>x.code==='conflict')
  const qualified=both&&comparable.find(x=>x!==both&&x.code==='partial'&&x.caveats.some(t=>/显著性|未达显著|证据不足|未能验证/.test(t))&&!x.caveats.some(t=>/实验条件|适用范围|其他研究/.test(t)))
  const disagree=both&&opposed
  if(disagree){best=opposed;others=[both,...candidates.filter(x=>x!==opposed&&x!==both)]}
  let code=best?.code||'unknown',reasons=best?.reasons||[]
  if(best?.hold&&code==='unknown'){
    reasons=[...best.reasons,'请回到原文核对研究对象、关系和条件。']
  }else if(!best||code==='unknown'){
    const limits=best?.caveats?.filter(x=>/研究目的|证据不足|限定条件|适用范围/.test(x))||[]
    if(scope==='full'&&c.terms.size&&rows.length>=2){
      code='none';reasons=['当前可读正文中没有定位到同时覆盖关键对象和关系的证据。可补充同义词或人工查阅图表。']
    }else {code='unknown';reasons=['仅凭当前可读范围未定位到足够证据，不能据此否定引文。']}
    if(limits.length)reasons=[...limits,...reasons]
  }else if(disagree){
    code='partial';reasons=['原文有方向不同的候选句。请核对分组、时间点与限定条件，不能只采用有利的一句。']
  }else if(qualified&&code==='support'){
    code='partial';reasons=['其他候选句包含显著性或证据限制，请对照具体研究结果。',...qualified.reasons.slice(0,2)]
    others=[qualified,...others.filter(x=>x!==qualified)]
  }else if(best.code==='none'&&scope!=='full')code='unknown'
  if(truncated)reasons=[...reasons,'已到每篇 18000 个分句的检索上限。']
  if(options.blocked||source.notice==='retracted'){
    code='unknown';reasons=[options.blocked||'该记录带撤稿标记。请核对撤稿通知，不能据此确认观点。',...reasons]
  }
  const result={code,scope,sourceId:source.id,reasons:[...new Set(reasons)],evidence:best?[best,...others].slice(0,4):[],searched:rows.length,truncated:!!truncated}
  if(semantic)result.semantic=semantic
  if(!options.blocked&&source.notice!=='retracted'){
    result.cue=semantic?.mode==='withheld'?null:semantic?.cue||reviewCue(c.text,result)
  }
  if(!disagree&&result.code==='partial'&&result.cue){
    const witness=result.evidence[result.cue.index]
    if(witness?.conflicts.length&&witness.rank>=best.rank-12){
      result.code='unknown'
      result.reasons=['相近的候选句中存在未解决的相反线索，请先核实原文，再判断是否支持。',...result.reasons]
    }
  }
  return result
}
