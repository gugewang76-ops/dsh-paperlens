import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {writeFile,readFile,mkdir} from 'node:fs/promises'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const dir='.local-test/browser'
await mkdir(dir,{recursive:true})
const html=dir+'/test.html'
const script=(await build({stdin:{contents:'import {demoFiles} from "./src/demo.js";import {analyze} from "./src/runner.js";globalThis.demo=demoFiles;globalThis.run=(files)=>analyze(files.map(file=>({name:file.name,file})),{},()=>globalThis.pkg,(n)=>console.debug(n.stage),new AbortController().signal);',resolveDir:process.cwd()},bundle:true,write:false,charset:'utf8'})).outputFiles[0].text
await writeFile(html,'<!doctype html><meta charset="utf-8"><script>window.__ModuleLoader__={load(o){globalThis.pkg=o.factory()}};'+script+'</script><script src="../../lib/client.worker.js"></script>')
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',chromiumSandbox:true})
try {
  const page=await browser.newPage({offline:true})
  page.on('console',m=>console.log(m.type(),m.text().slice(0,200)))
  page.on('pageerror',e=>console.log('PAGE ERROR',String(e).slice(0,180)))
  const network=[]
  page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())})
  await page.goto(pathToFileURL(resolve(html)).href)
  await page.evaluate(async()=>{
    const demo=await globalThis.demo()
    document.body.innerHTML='<p style="font:22px sans-serif">Treatment was lower than control (Fig. 3).</p><p>Figure 3. Control versus treatment.</p>'
    const img=new Image()
    img.src=URL.createObjectURL(demo[4]);img.width=370
    await img.decode()
    document.body.append(img)
    globalThis.demoSet=demo
  })
  const pdf=await page.pdf({printBackground:true})
  await writeFile(dir+'/paper.pdf',pdf)
  const results=await page.evaluate(async encoded=>{
    const testfile=new File([Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0))],'sample.pdf',{type:'application/pdf'})
    const report=await globalThis.run([...globalThis.demoSet,testfile])
    return {files:report.files,stats:report.stats,issues:report.findings.map(x=>[x.code,x.detail,x.locations,x.data?.areaA,x.data?.areaB]),images:report.images.map(x=>[x.name,x.features]),warnings:report.warnings,refs:report.references}
  },pdf.toString('base64'))
  console.log(JSON.stringify(results,null,1))
  await writeFile(dir+'/check.json',JSON.stringify(results,null,2))
  assert.deepEqual(network,[])
  assert.ok(results.issues.some(([x])=>x==='local-overlap'))
  assert.ok(results.issues.some(([x])=>x==='direction-data'))
  assert.ok(results.images.length>=4)
  assert.ok(!results.issues.some(([x])=>x==='self-copy'))
  assert.ok(results.issues.some(([x])=>x==='same-pixels'))
  assert.ok(results.refs.some(x=>x.source==='sample.pdf'))
}finally{await browser.close()}
