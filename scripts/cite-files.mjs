import {chromium} from 'playwright-core'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {zipSync,strToU8} from 'fflate'
import assert from 'node:assert/strict'
const out=resolve('.local-test/citation-files')
await mkdir(out,{recursive:true})
const pdfPath=out+'/reference.pdf',msPath=out+'/manuscript.docx',mainPath=out+'/main.pdf'
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',chromiumSandbox:true})
const context=await browser.newContext({viewport:{width:1190,height:860},offline:true,locale:'zh-CN',acceptDownloads:true})
const page=await context.newPage(),errors=[],network=[]
page.on('pageerror',e=>errors.push(e.message.slice(0,170)))
context.on('request',r=>{if(/^https?:/.test(r.url()))network.push(new URL(r.url()).hostname)})
const $=s=>page.locator(s).first(),act=k=>$('[data-ci="'+k+'"]').click(),input=k=>$('[data-cfile="'+k+'"]')
const html=async(content,path)=>{
 const p=await context.newPage()
 await p.setContent('<!doctype html><meta charset="UTF-8"><style>@page{size:A4;margin:23mm}body{font:16px/1.6 Arial,sans-serif}h3{break-after:avoid}h4{font-weight:normal}.new{break-before:page}</style>'+content)
 await p.pdf({path,preferCSSPageSize:true});await p.close()
}
async function load(){
 await page.goto(pathToFileURL(resolve('build/PaperLens.html')).href)
 await $('[data-act=citations]').click()
}
async function extract(){
 await act('run')
 await $('.ci-dialog progress').waitFor({state:'hidden',timeout:60000})
 if(!await $('.ci-report').isVisible())throw Error('failed: '+await $('.pl-toast').textContent())
 await act('export')
 const [dl]=await Promise.all([page.waitForEvent('download'),act('json')])
 const raw=await readFile(await dl.path(),'utf8')
 assert.ok(!raw.includes('HIDDEN')&&!raw.includes('INTERNAL_CODE'))
 return JSON.parse(raw)
}
function word(){
 const para=t=>'<w:p><w:r><w:t>'+t+'</w:t></w:r></w:p>'
 const xml='<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+para('Results')+
 '<w:p><w:r><w:t>Blood pressure decreased by 20%</w:t></w:r><w:r><w:instrText>ADDIN ZOTERO_ITEM CSL_CITATION INTERNAL_CODE</w:instrText></w:r><w:del><w:r><w:t>HIDDEN</w:t></w:r></w:del><w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:t>1</w:t></w:r><w:r><w:t>.</w:t></w:r></w:p>'+
 para('Blood pressure increased by 20% [1].')+para('References')+para('1. Doe A, Smith C. Changes in blood pressure after treatment. Demo Med. 2023;9(1):25-32. doi: 10.5678/qa.123.')+'</w:body></w:document>'
 return zipSync({'word/document.xml':strToU8(xml),'[Content_Types].xml':strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),'_rels/.rels':strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')})
}
try{
  await writeFile(msPath,word())
  await html('<h2>Changes in blood pressure after treatment</h2><p>Doe A, Smith C.</p><p>2023. doi: 10.5678/qa.123</p><h3>Methods</h3><p>The sample included adults.</p><h3 class="new">Results</h3><p>Blood pressure decreased by 20% in adults.</p><h3>Discussion</h3><p>Further research is needed.</p><h3>References</h3><p>1. Blood pressure increased by 20%.</p>',pdfPath)
  await html('<h3>Results</h3><p>Blood pressure decreased by 20% [1]. Blood pressure increased by 20% [1].</p><h3>References</h3><p>1. Doe A, Smith C. Changes in blood pressure after treatment. Demo Med. 2023;9(1):25-32. doi: 10.5678/qa.123.</p>',mainPath)
  for(const main of [msPath,mainPath]){
    await load()
    await input('main').setInputFiles(main);await input('source').setInputFiles(pdfPath)
    const j=await extract()
    console.log('round',main.split('/').at(-1),j.claims.map(c=>[c.label,c.claim,c.code,c.evidence[0]?.where]),j.refs.map(r=>[r.number,r.doi,r.binding.reason]),j.warnings.slice(0,3))
    assert.deepEqual(j.claims.map(c=>c.code),['support','conflict'])
    assert.equal(j.claims[0].evidence[0].page,2)
    assert.ok(j.claims.every(c=>c.evidence.every(e=>!e.quote.includes('increased'))))
    await act('locate')
    await $('.ci-paragraph.current mark').waitFor()
    assert.match(await $('[data-pdf]').innerText(),/第 2 页/)
    await $('[data-cfield=readQuery]').fill('sample')
    await act('find')
    assert.match(await $('.ci-paragraph.current').innerText(),/sample/)
    await act('dismiss')
  }
  await load();await input('main').setInputFiles(msPath)
  await html('<canvas id="scan"></canvas><script>document.getElementById("scan").getContext("2d").fillText("Image only",5,20)</script>',out+'/scan.pdf')
  await input('source').setInputFiles([out+'/scan.pdf',{name:'broken.pdf',mimeType:'application/pdf',buffer:Buffer.from('invalid')}].slice(0,1))
  await input('source').setInputFiles({name:'broken.pdf',mimeType:'application/pdf',buffer:Buffer.from('invalid')})
  const r=await extract()
  assert.ok(r.warnings.some(x=>/未提取到正文|无可提取/.test(x)))
  assert.ok(r.warnings.some(x=>/broken.pdf/.test(x)))
  assert.ok(r.claims.every(x=>x.code==='unknown'))
  console.log('PASS broken + scanned files explicitly reported')
  assert.deepEqual(errors,[]);assert.deepEqual(network,[])
  console.log('PASS Word / PDF and offline file checks')
}finally{await browser.close()}
