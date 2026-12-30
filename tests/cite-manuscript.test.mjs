import test from 'node:test'
import assert from 'node:assert/strict'
import {parseEntry,identifiers,doiList,sourceIdentity,matchRecord,sourceMatches,metadataDeltas,recordLink} from '../src/cite-core.js'
import {parseManuscript,textBlocks,sentences} from '../src/cite-parse.js'
import {citationDemo,openExample} from '../src/cite-demo.js'
import {analyzeCitations,sourceFor} from '../src/cite-review.js'
import {formatReview,guideHints,resolveRule,importStyle,suggestedEntry} from '../src/cite-rules.js'
import {reconcile,crossref,europe,pubmed} from '../src/cite-registry.js'
import {citeWord} from '../src/cite-doc.js'
import {makeSource,documentSource,createIndex,evaluate} from '../src/cite-search.js'
import {zipSync,strToU8} from 'fflate'
const doc=(text,bib='',options={})=>parseManuscript(textBlocks(text),textBlocks(bib),options)
const base='1. Li X. Sleep in adults. Test J. 2023;2:35-39.\n2. Smith A. Exercise and health. Test J. 2024;3:6-8.\n3. 张三, 李四. 运动与睡眠的关系[J]. 试验杂志, 2021, 15(2): 1-4.'
const sample=openExample().bib,ref=parseEntry(sample)
const meta={title:ref.title,doi:ref.doi,pmid:'17375194',pmcid:'PMC1817752',year:'2007',years:['2007'],first:'Piwowar',authors:[{family:'Piwowar',initials:'HA'},{family:'Day',initials:'RS'},{family:'Fridsma',initials:'DB'}],journal:'PloS one',abbr:'PLoS One',volume:'2',issue:'3',pages:'e308',database:'Europe PMC',stage:'期刊文献记录',alarms:[],open:true}
test('biomedical entries keep year, pages and identifiers',()=>{
  assert.equal(ref.first,'Piwowar');assert.equal(ref.year,'2007');assert.equal(ref.pages,'e308');assert.equal(ref.issue,'3')
  assert.equal(ref.doi,'10.1371/journal.pone.0000308')
  const r=parseEntry(base.split('\n')[2]);assert.deepEqual([r.first,r.title,r.journal,r.year,r.pages],['张三','运动与睡眠的关系','试验杂志','2021','1-4'])
})
for(const [name,body,expected] of [
  ['range','A increased [1, 2–3].',['R1','R2','R3']],
  ['fullwidth','指标上升［１，３］。',['R1','R3']],
  ['disjoint','血压降低[1]，心率升高[2]。',['R1','R2']],
  ['bracket next to percent','血压升高20% [1]。',['R1']],
  ['after unit','Blood pressure decreased after 48 h [1].',['R1']],
  ['punctuation','Pain decreased. [1] Sleep improved [2].',['R1','R2']],
  ['superscript','Sleep improved¹,².',['R1','R2']],
  ['same claim multiple papers','Exercise improved sleep [1][2].',['R1','R2']],
  ['parenthesis','Sleep improved (1).',['R1']],
  ['narrative','Smith et al. (2024) reported better sleep.',['R2']],
  ['authors','Sleep improved (Li, 2023; Smith et al., 2024).',['R1','R2']],
  ['Chinese authors','睡眠改善（张三等，2021）。',['R3']],
  ['narrative Chinese','张三等（2021）发现运动改善睡眠。',['R3']],
  ['year is not a citation','In 2023 (2023) baseline was measured.',[]],
  ['avoid figures','Fig. (1) and Table (2) were reproduced.',[]],
  ['ignore CIs','95% CI [1, 2]. Interval [1, 3].',[]],
  ['ignore exponents','Area 15 cm² and 10³ cells.',[]],
  ['missing citation','Study suggested a link [8].',['']],
  ['repeated reference','血糖下降[1]。血压升高[1]。',['R1','R1']]
])test('markers | '+name,()=>assert.deepEqual(doc(body,base).links.map(l=>l.refId),expected))
test('one marker can attach to distinct claims',()=>{
  const x=doc('血压显著升高，但心率显著下降 [1–2]。',base)
  assert.deepEqual(x.links.map(l=>[l.claim,l.refId]),[['血压显著升高','R1'],['心率显著下降','R1'],['血压显著升高','R2'],['心率显著下降','R2']])
})
test('two clauses cite their own papers',()=>{
  const x=doc('体重降低[1]，但血糖升高[2]。',base)
  assert.deepEqual(x.links.map(l=>l.claim),['体重降低','血糖升高'])
})
test('bibliography does not pollute statement count',()=>{
  const x=doc('Sleep improved [2].\nReferences\n'+base+'\nAcknowledgments\n[1] Thanks.')
  assert.equal(x.refs.length,3);assert.equal(x.links.length,1)
})
test('implicit bibliography and standalone bibliography',()=>{
  assert.equal(doc('Sleep improved [1].\n'+base).refs.length,3)
  assert.equal(doc('',base).refs.length,3)
})
test('same author/year requires disambiguation and preserves suffixes',()=>{
  const bib='Lee S. (2020a). Growth in cohorts. Demo. 9:1-2.\nLee D. (2020b). Body mass in adults. Demo. 9:3-5.'
  const x=doc('Weight increased (Lee, 2020). Weight decreased (Lee, 2020b).',bib)
  assert.equal(x.links[0].refId,'');assert.deepEqual(x.links[0].candidates,['R1','R2']);assert.equal(x.links[1].refId,'R2')
})
test('duplicates, missing numbers, in-text gaps and order',()=>{
  const x=doc('Sleep improved [3]. Pain decreased [1]. Pain changed [2].',base.replace('2. Smith','1. Smith'))
  assert.ok(x.issues.some(x=>x.type==='编号'));assert.ok(x.issues.some(x=>x.type==='重复'));assert.equal(x.links[1].refId,'')
  assert.ok(doc('Pain improved [3]. Sleep changed [1].',base).issues.some(x=>x.type==='首引'))
})
test('very large or reversed ranges do not expand',()=>{
  const x=doc('Results [1-9999]. Value [3-1].',base)
  assert.equal(x.links.length,0);assert.equal(x.issues.filter(x=>x.type==='引文').length,2)
})
test('normalize common identifiers without swallowing punctuation',()=>{
  const ids=identifiers('https://doi.org/10.1234/Ab(5)). PMID: 123456. PMCID: PMC88888')
  assert.deepEqual(ids,{doi:'10.1234/ab(5)',pmid:'123456',pmcid:'PMC88888'})
  assert.equal(recordLink({doi:'javascript:alert(1)'}),'')
})
test('source bibliography cannot bind unrelated article',()=>{
  const src=makeSource('Another title\nAbstract\nUnrelated data.\nReferences\n'+sample)
  assert.equal(src.doi,'');assert.equal(sourceMatches(ref,src).automatic,false)
})
test('two versions, conflicts and manual selection',()=>{
  const a=makeSource('text',{scope:'full',id:'1',doi:ref.doi}),b={...a,id:'2'}
  assert.equal(sourceFor(ref,null,[a,b]).sourceId,'')
  assert.equal(sourceFor(ref,null,[a,b],'2').sourceId,'2')
  assert.equal(sourceFor(ref,null,[a,{...b,scope:'abstract'}]).sourceId,'1')
  assert.ok(sourceFor(ref,null,[{...b,doi:'10.2345/x'}],'2').blocked)
})
test('stable IDs, similar titles, missing identifiers and false exact matches',()=>{
  assert.ok(matchRecord(ref,meta).confident)
  assert.ok(!matchRecord(ref,{...meta,title:'A different article entirely'}).confident)
  assert.ok(matchRecord({...ref,doi:''},meta).confident)
  assert.ok(!matchRecord({...ref,doi:'',first:'Other'},meta).confident)
  assert.deepEqual(metadataDeltas(ref,meta),[])
})
test('two registries, conflicting ID and corrected metadata',()=>{
  const a=reconcile(ref,[meta,{...meta,database:'PubMed'}])
  assert.equal(a.state,'多库匹配');assert.equal(a.usable,true)
  assert.equal(reconcile(ref,[],['timeout']).state,'查询未完成')
  assert.equal(reconcile(ref,[]).state,'未检索到记录')
  assert.equal(reconcile(ref,[{...meta,doi:'10.2222/zy'}]).usable,false)
  assert.ok(reconcile({...ref,year:'2009'},[meta]).deltas.some(x=>x.field==='年份'))
  assert.ok(reconcile({...ref,pages:'e330'},[meta]).deltas.some(x=>x.field==='页码或文章号'))
})
test('preprint status is not conflated with formal publication or retraction',()=>{
  const a=crossref({message:{title:['The title'],DOI:'10.2345/a',type:'posted-content'}})
  assert.match(a[0].stage,/预印本/)
  const b=europe({resultList:{result:[{title:'A study',source:'MED',id:1,pubTypeList:{pubType:['Retracted Publication']}}]}})
  assert.equal(b[0].notice,'retracted')
  const c=pubmed({result:{uids:['15'],'15':{title:'Retraction: A study',pubtype:['Retraction of Publication']}}})
  assert.ok(c[0].alarms.includes('撤稿通知'));assert.equal(c[0].notice,'')
})
test('demo differentiates support, conflicts, scope and publication checks',()=>{
  const x=analyzeCitations(citationDemo()),codes=x.parsed.links.map(l=>l.result.code)
  assert.deepEqual(codes,['support','conflict','conflict','partial','support','none','conflict','support','none','partial'])
  assert.equal(x.stats.entries,7);assert.ok(x.issues.some(i=>i.message.includes('摘要中')))
  assert.ok(x.issues.some(i=>i.type==='重复'));assert.ok(x.issues.some(i=>i.type==='未引用'))
  assert.equal(analyzeCitations(openExample()).parsed.links.length,4)
})
test('PLOS checks abstract, citation style and DOI label without editing the raw reference',()=>{
  const r=doc('Abstract\nText (1).',sample.replace('doi: ','https://doi.org/'))
  const original=r.refs[0].raw
  const a=formatReview(r,resolveRule('plos'),{R1:reconcile(ref,[meta])})
  assert.ok(a.issues.some(i=>i.message.includes('摘要')));assert.ok(a.issues.some(i=>i.message.includes('方括号')));assert.ok(a.issues.some(i=>i.message.includes('完整 DOI')))
  assert.ok(a.entries[0].text.includes('doi: 10.1371/'));assert.equal(r.refs[0].raw,original)
})
test('custom guide and embedded independent CSL options',()=>{
  const rule=guideHints('Use square brackets. The first six authors, et al. No more than 40 references. Do not include citations in abstracts.')
  assert.deepEqual([rule.style,rule.truncate,rule.limit,rule.noAbstract],['bracket',6,40,true])
  const c=importStyle('<style><info><title>Target</title></info><citation><layout prefix="[" suffix="]"/></citation><bibliography et-al-min="7" et-al-use-first="6"><text variable="container-title" font-style="italic"/></bibliography></style>')
  assert.deepEqual([c.name,c.truncate,c.style,c.italic],['Target',6,'bracket',true])
  assert.throws(()=>importStyle('<style><info><link rel="independent-parent" href="https://example.org"/></info></style>'))
  assert.throws(()=>importStyle('<!DOCTYPE style><style/>'))
})
test('Word citation superscripts survive and field codes stay out of prose',()=>{
  const w='<w:document xmlns:w="test"><w:p><w:r><w:t>Sleep improved</w:t></w:r><w:r><w:instrText>SECRET</w:instrText></w:r><w:del><w:r><w:t>DELETED</w:t></w:r></w:del><w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:t>1</w:t></w:r></w:p></w:document>'
  const r=citeWord(zipSync({'word/document.xml':strToU8(w)}),'a.docx')
  assert.equal(r[0].text,'Sleep improved⟦1⟧');assert.equal(parseManuscript(r,textBlocks(base)).links.length,1)
})

test('journal and title years are distinguished in several common styles',()=>{
  const rows=[
    ['1. Piwowar, H. A., Day, R. S. & Fridsma, D. B. Sharing data and citation rate. PLoS One 2, e308 (2007).','Sharing data and citation rate','PLoS One','2007','2','e308'],
    ['4. Piwowar HA, Day RS, Fridsma DB. Sharing data and citation rate. PLoS One. (2007) 2:e308.','Sharing data and citation rate','PLoS One','2007','2','e308'],
    ['6. Adams, A. J. et al. Weight and sleep in healthy adults. Am. J. Clin. Nutr. 105, 259–265 (2022).','Weight and sleep in healthy adults','Am. J. Clin. Nutr','2022','105','259–265'],
    ['12. Smith J. Sleep outcomes in 2018: an updated review. Sleep. 2021;14(2):120-135.','Sleep outcomes in 2018: an updated review','Sleep','2021','14','120-135'],
    ['13. Porter HA, et al. Plasma marker analysis in 2020. J Test Med. 2023;4:5-7.','Plasma marker analysis in 2020','J Test Med','2023','4','5-7']
  ]
  for(const [s,...values] of rows){
    const {title,journal,year,volume,pages}=parseEntry(s)
    assert.deepEqual([title,journal,year,volume,pages],values)
  }
})

test('a PDF with only an abstract and a title cannot silently claim full-text support',()=>{
  const d=documentSource({name:'summary.pdf',format:'pdf',id:'Q',blocks:textBlocks('Body weight increased\nDoe J.\nAbstract\nBody weight decreased in adults.')})
  assert.equal(d.scope,'abstract');const ix=createIndex(d)
  assert.ok(!ix.rows.some(x=>x.text==='Body weight increased'))
  assert.notEqual(evaluate('Body weight decreased',ix).code,'support')
})
test('entry edits rebuild author and duplicate indices and remove stale missing alerts',()=>{
  const input={manuscript:textBlocks('Exercise improved sleep (Lee, 2022).'),bibliography:textBlocks('Smith A. (2022). Exercise and sleep. Demo. 1:3-4.'),edits:{entries:{R1:'Lee A. (2022). Exercise and sleep. Demo. 1:3-4.'}}}
  const r=analyzeCitations(input)
  assert.equal(r.parsed.links[0].refId,'R1');assert.ok(!r.issues.some(x=>x.type==='引文'))
  assert.match(r.parsed.refs[0].oldRaw,/Smith/)
})
test('manual reassignment resolves the issue without editing the input sentence',()=>{
  const x=analyzeCitations({manuscript:textBlocks('Sleep improved [9].'),bibliography:textBlocks(base),edits:{links:{C1:'R2'}}})
  assert.equal(x.parsed.links[0].refId,'R2')
  assert.equal(x.parsed.links[0].sentence,'Sleep improved [9].')
  assert.ok(!x.issues.some(r=>r.type==='引文'))
})
