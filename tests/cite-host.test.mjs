import {test} from 'node:test'
import assert from 'node:assert/strict'
import {handler,askSelected,apply,serviceChannel} from '../src/cite-host.js'
import {safePacket,makeReviewPacket,checkSuggestion,attachSuggestion} from '../src/cite-assist.js'
import {checkedQuery,makeLiteratureClient} from '../src/cite-external.js'
import {readArticle} from '../src/cite-xml.js'
import {makeSource,createIndex,evaluate} from '../src/cite-search.js'
import {citeHTML,citeCSV,snapshot,bibliographyText} from '../src/cite-export.js'
import {analyzeCitations} from '../src/cite-review.js'
import {citationDemo} from '../src/cite-demo.js'
import {lookupInput,reconcile} from '../src/cite-registry.js'

const source=makeSource('Title\nResults\nDrug A decreased blood pressure by 20% in adults.\nOther finding.',{name:'confidential.pdf',scope:'full'})
const link={claim:'Drug A lowered blood pressure by 20%',sentence:'PRIVATE MANUSCRIPT',note:'SECRET COMMENT'},result=evaluate(link,createIndex(source))
const packet=makeReviewPacket(link,result,source)
const answer={verdict:'support',evidence:1,quote:'Drug A decreased blood pressure by 20% in adults.',explanation:'文稿与所选观察结果的方向一致。',suggestion:'限定为成人。'}
const context=(a,fn=()=>{},finish='stop')=>({
 get(key){return key==='agentDefaultModel'?{currentSelection:()=>({provider:'mock',model:'small'})}:
 key==='llm'?{prepareCall:async route=>({config:route,async *stream(opts){fn(opts);yield {type:'reasoning-delta',text:'PRIVATE ANALYSIS'};yield {type:'text-delta',text:JSON.stringify(a)};yield {type:'finish',reason:{kind:finish}}}})}:undefined}
})
const signal=new AbortController().signal
const owner={principal:{kind:'owner'}}
test('client sends only the inspected claim and small passages',()=>{
  assert.deepEqual(Object.keys(packet).sort(),['claim','passages','scope'])
  assert.ok(packet.passages.length<=4)
  for(const k of ['PRIVATE MANUSCRIPT','confidential.pdf','SECRET COMMENT'])assert.ok(!JSON.stringify(packet).includes(k))
  assert.deepEqual(safePacket({...packet,injected:'override'}),packet)
  assert.throws(()=>safePacket({...packet,passages:new Array(5).fill(packet.passages[0])}))
  assert.throws(()=>safePacket({...packet,claim:'x'.repeat(1251)}))
  assert.throws(()=>makeReviewPacket(link,result,{...source,id:'other'}))
})
test('no calls without confirmation and authenticated owner',async()=>{
  let calls=0
  const h=handler(context(answer),{lookup:()=>{calls++}})
  for(const r of [await h('lookup',{},signal,owner),await h('lookup',{confirmed:'read'},signal,owner),await h('lookup',{confirmed:'lookup'},signal,{principal:{kind:'remote'}}),await h('other',{confirmed:'other'},signal,owner)])
    assert.equal(r.ok,false)
  assert.equal(calls,0)
  await h('lookup',{confirmed:'lookup',query:{}},signal,owner);assert.equal(calls,1)
})
test('host registers only its own authenticated channel',()=>{
 let channel
 apply({inject(services,fn){fn({connection:{rpc:{handle(k){channel=k}}}})}})
 assert.equal(channel,serviceChannel)
})
test('DSH model call is bounded, tool-free and reviewed',async()=>{
  let sent
  const h=handler(context(answer,o=>{sent=o}))
  const route=await h('options',{},signal,owner)
  const r=await h('review',{model:route.value.model,packet,confirmed:'review'},signal,owner)
  assert.ok(r.ok);assert.equal(r.value.code,'support')
  assert.deepEqual(sent.tools,[]);assert.equal(sent.messages.length,1)
  assert.deepEqual(JSON.parse(sent.messages[0].content[0].text),packet)
  assert.ok(!JSON.stringify(r).includes('PRIVATE ANALYSIS'))
  assert.ok(sent.maxTokens<=1500)
  assert.equal(attachSuggestion(r.value,packet,result,source).code,'support')
  assert.equal(attachSuggestion(r.value,packet,{...result,code:'conflict'},source).code,'partial')
})
test('reject model route changes, truncation, malformed or fabricated outputs',async()=>{
  await assert.rejects(askSelected(context(answer),packet,'wrong',signal))
  await assert.rejects(askSelected(context(answer,undefined,'length'),packet,'mock / small',signal))
  for(const bad of [{quote:'invented quote without basis'},{quote:'Drug A'},{quote:'Drug A decreased blood pressure by 21% in adults.'},{evidence:9},{evidence:'1'},{verdict:'fake'},{explanation:null}])
    assert.throws(()=>checkSuggestion(JSON.stringify({...answer,...bad}),packet))
  assert.throws(()=>checkSuggestion('bad response',packet))
  assert.equal(checkSuggestion(JSON.stringify(answer),{...packet,scope:'abstract'}).code,'partial')
  assert.equal(checkSuggestion(JSON.stringify({...answer,verdict:'unknown',evidence:0,quote:''}),packet).code,'unknown')
})
test('errors never disclose private details or provider trace',async()=>{
  const h=handler(context(answer,()=>{throw Error('SAMPLE_PRIVATE_VALUE')}))
  const r=await h('review',{model:'mock / small',packet,confirmed:'review'},signal,owner)
  assert.equal(r.ok,false);assert.ok(!JSON.stringify(r).includes('SAMPLE_PRIVATE_VALUE'))
})
test('limited query shapes without arbitrary hosts or fragments',()=>{
 for(const q of [{},{url:'https://example.com'},{doi:'10.1234/test\nbla'},{pmid:'0'},{pmcid:'PMC123/../../'},{title:'https://example.com/abc'},{title:'s@example.org'},{title:'t'.repeat(301)},{title:'Private text',pmid:'123'},{doi:'10.2345/foo#evil'}])assert.throws(()=>checkedQuery(q))
 assert.equal(checkedQuery({doi:'10.2345/ok'}).doi,'10.2345/ok')
 assert.deepEqual(lookupInput({title:'Some article',doi:'10.2345/ok',private:'x'}),{doi:'10.2345/ok'})
})
const article=`<article article-type="research-article"><front><article-meta><article-id pub-id-type="pmcid">PMC123</article-id><article-id pub-id-type="doi">10.1234/test</article-id><title-group><article-title>Example title</article-title></title-group><abstract><p>Pressure decreased.</p></abstract></article-meta></front><body><sec><title>Results</title><p>Blood <italic>pressure</italic> fell by 20% in adults.</p><fig><caption><p>Sample caption text</p></caption></fig><script>INVALID</script></sec></body><back><ref-list><ref>WRONG</ref></ref-list></back></article>`
test('article parser excludes backmatter, handles inline tags, rejects wrong identifiers',()=>{
 const x=readArticle(article,{pmcid:'PMC123',doi:'10.1234/test'})
 assert.equal(x.blocks.length,3);assert.equal(x.blocks[1].section,'Results');assert.match(x.blocks[1].text,/Blood pressure fell/)
 assert.ok(!JSON.stringify(x).match(/WRONG|INVALID/))
 assert.throws(()=>readArticle(article,{pmcid:'PMC124'}));assert.throws(()=>readArticle('<!DOCTYPE article>'+article))
 assert.throws(()=>readArticle('<article><abstract><p>text</p></abstract></article>'))
})
const oa=(open=true)=>({resultList:{result:[{id:'98',pmid:'98',pmcid:'PMC123',doi:'10.1234/test',title:'Example title',isOpenAccess:open?'Y':'N'}]}})
test('OA eligibility verified before reading full text, IDs must agree',async()=>{
 for(const open of [true,false]){
   const requests=[]
   const api=makeLiteratureClient(async (url,opt)=>{
    assert.equal(url.hostname,'www.ebi.ac.uk')
    assert.equal(opt.redirect,'error');assert.equal(opt.credentials,'omit');assert.equal(opt.method,'GET')
    requests.push(url.pathname)
    return url.pathname.endsWith('search')?Response.json(oa(open)):new Response(article)
   },false)
   if(open)assert.equal((await api.readOpen({pmcid:'PMC123'},signal)).scope,'full')
   else await assert.rejects(api.readOpen({pmcid:'PMC123'},signal))
   assert.equal(requests.length,open?2:1)
 }
})
test('failure at one database does not erase working provider or mark the article fake',async()=>{
 const api=makeLiteratureClient(async url=>{
    if(url.hostname==='api.crossref.org')return new Response('busy',{status:429})
    if(url.hostname==='www.ebi.ac.uk')return Response.json(oa())
    return new Response('',{status:404})
 },false)
 const r=await api.lookup({doi:'10.1234/test'},signal)
 assert.match(r.errors.join(''),/Crossref/);assert.equal(r.records[0].pmcid,'PMC123')
 assert.equal(reconcile({doi:'10.1234/test'},r.records,r.errors).state,'单库匹配')
})
test('limits, interrupted requests and empty results are explicit',async()=>{
 const api=makeLiteratureClient(async ()=>new Response('bad',{headers:{'content-length':'99000000'}}),false)
 assert.equal((await api.lookup({pmid:'123'},signal)).errors.length,2)
 const limited=makeLiteratureClient(async ()=>{throw Error('unavailable')},false)
 await assert.rejects(limited.lookup({doi:'10.2345/x'},AbortSignal.abort()))
})
test('reflected HTML, spreadsheet formulas and private files cannot leak through export',()=>{
 const input=citationDemo(),report=analyzeCitations(input)
 const state={input,report,notes:{C1:{text:'  =CMD <script>alert(1)</script>'}}}
 const html=citeHTML(state),csv=citeCSV(state)
 assert.ok(!html.includes('<script>'));assert.ok(html.includes('&lt;script&gt;'));assert.match(html,/default-src 'none'/)
 assert.ok(csv.includes("'  =CMD"));assert.ok(!('manuscript' in snapshot(state)))
 assert.equal(bibliographyText(state).split('\n').length,7)
})

test('an inert JATS public header is accepted without loading a DTD or entity',()=>{
  const header='<!DOCTYPE article\n PUBLIC "-//NLM//DTD JATS (Z39.96) Journal Archiving and Interchange DTD with MathML3 v1.4 20241031//EN" "JATS-archivearticle1-4-mathml3.dtd">'
  assert.ok(readArticle(header+article).blocks.length)
  for(const s of [header.replace('JATS-archive','https://invalid.test/JATS-archive'),header.replace('JATS-archive','../JATS-archive'),header.replace('>',' [<!ENTITY extra "local">]>'),'<!DOCTYPE article SYSTEM "other.dtd">'])assert.throws(()=>readArticle(s+article))
  assert.throws(()=>readArticle(header+article.replace('<p>','<p>&unresolved;')))
})

test('only an article timeout can trigger a second full-text GET, with identical identity',async()=>{
  const seen=[]
  const service=makeLiteratureClient(async(url,options)=>{
    if(url.pathname.endsWith('search'))return Response.json(oa(true))
    seen.push([String(url),options.method,options.redirect,options.credentials])
    if(seen.length===1)throw new DOMException('timeout','TimeoutError')
    return new Response(article)
  },false)
  const doc=await service.readOpen({pmcid:'PMC123'},signal)
  assert.equal(doc.retried,true)
  assert.equal(doc.pmcid,'PMC123')
  assert.equal(seen.length,2);assert.deepEqual(seen[0],seen[1])
})
test('stop after two timeouts and avoid retrying any provider refusal',async()=>{
  for(const status of [0,403,404,429,500]){
    let n=0
    const service=makeLiteratureClient(async url=>{
      if(url.pathname.endsWith('search'))return Response.json(oa(true))
      n++
      if(status===0)throw new DOMException('timeout','TimeoutError')
      return new Response('not available',{status})
    },false)
    await assert.rejects(service.readOpen({pmcid:'PMC123'},signal))
    assert.equal(n,status===0?2:1)
  }
})
test('cancelling cannot be overridden by the timeout retry',async()=>{
  const stop=new AbortController()
  let n=0
  const service=makeLiteratureClient(async url=>{
    if(url.pathname.endsWith('search'))return Response.json(oa(true))
    n++;stop.abort()
    throw new DOMException('timeout','TimeoutError')
  },false)
  await assert.rejects(service.readOpen({pmcid:'PMC123'},stop.signal))
  assert.equal(n,1)
})
test('wrong ID or malformed article after retry is still rejected',async()=>{
 for(const body of ['<article>incomplete',article.replace('PMC123','PMC222')]){
  let n=0
  const service=makeLiteratureClient(async url=>{
    if(url.pathname.endsWith('search'))return Response.json(oa(true))
    if(++n===1)throw new DOMException('timeout','TimeoutError')
    return new Response(body)
  },false)
  await assert.rejects(service.readOpen({pmcid:'PMC123'},signal))
  assert.equal(n,2)
 }
})
