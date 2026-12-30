import {citationBrowser} from './cite-browser.mjs'
import {verifyStudies} from './study-browser.mjs'
import {verifyAnnotationUI} from './annotation-browser.mjs'
import {VERSION} from '../src/model.js'
// Integration check against the actual CLI in an isolated profile on loopback.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {resolve} from 'node:path'
import {writeFile,readFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {setTimeout as wait} from 'node:timers/promises'

const base=process.env.PAPERLENS_PROFILE==='dsh41'?resolve('.local-test/dsh41'):resolve(process.env.PAPERLENS_DSH4==='1'?'.local-test/dsh4':'.local-test/dsh')
const env={...process.env,DSH_HOME:base+(process.env.PAPERLENS_LOCAL_MODEL==='1'?'/sandbox-model':'/sandbox-ui'),PATH:resolve('.local-test/dsh/node_modules/node-linux-x64/bin')+':'+base+'/node_modules/.bin:'+process.env.PATH}
const dsh=base+'/node_modules/.bin/dsh'
await mkdir('.local-test/browser',{recursive:true})
const launcher=process.env.PAPERLENS_STAGED==='1'?'.local-test/launch-'+VERSION.replaceAll('.','')+'.sh':'.local-test/launch.sh'
const child=process.env.PAPERLENS_TRIAL==='1'?spawn('bash',[launcher],{env,stdio:['ignore','pipe','pipe']}):spawn(dsh,['web','--host','127.0.0.1','--port','0','--no-open'],{env,stdio:['ignore','pipe','pipe']})
let logs='',browser,page
for(const stream of [child.stdout,child.stderr])stream.on('data',b=>{logs+=b.toString()})
const closed=once(child,'exit')
try{
  for(let i=0;i<120&&child.exitCode===null&&!/http:\/\/127\.0\.0\.1:\d{2,}/.test(logs);i++)await wait(500)
  const match=/http:\/\/127\.0\.0\.1:\d{2,}/.exec(logs)
  if(!match){throw new Error('No DSH server')}
  const url=match[0]
  const startup=logs.slice(match.index).split(/[\s\x1b]/)[0]
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',chromiumSandbox:true})
  page=await browser.newPage({viewport:{width:1650,height:1030},locale:'zh-CN'})
  const external=[],errors=[]
  await page.route('**/*',route=>{
    const dst=route.request().url()
    if(/^https?:/.test(dst)&&!dst.startsWith(url+'/')){external.push(new URL(dst).host);return route.abort()}
    return route.continue()
  })
  page.on('pageerror',err=>errors.push(err.message.slice(0,230)))
  page.on('console',m=>{if(/paperlens|Error/i.test(m.text()))console.log(m.type(),m.text().replace(/\?\S+/g,'?redacted').slice(0,180))})
  page.on('response',r=>{if(r.url().includes('paperlens')||r.url().includes('manuscript-checker'))console.log('plugin response',r.status(),r.url().includes('client.worker.js')?'chunk':'entry')})
  await page.goto(startup,{waitUntil:'domcontentloaded'})
  const entry=page.getByText('论文核查助手',{exact:true}).first()
  await entry.waitFor({timeout:25000})
  // The onboarding window may be presented after the sidebar is mounted.
  async function closeWelcome(timeout=3000){
    const preview=page.getByText('预览版说明',{exact:true}).first()
    const intro=page.getByText('开始使用',{exact:true}).first()
    await preview.or(intro).first().waitFor({timeout}).catch(()=>{})
    if(await preview.isVisible()){
      await page.getByText('继续',{exact:true}).first().click({timeout:4000})
      await intro.waitFor({timeout:4000}).catch(()=>{})
    }
    if(await intro.isVisible()){
      const close=page.getByRole('button',{name:/^(关闭|稍后|跳过|Close|Later|Skip)$/}).first()
      if(await close.isVisible())await close.click({timeout:3000})
      else await page.keyboard.press('Escape')
      await intro.waitFor({state:'hidden',timeout:5000})
      await page.waitForTimeout(330)
    }
  }
  await closeWelcome(4300)
  await entry.click({timeout:5500})
  await page.locator('[data-act=demo]').waitFor({timeout:7000})
  await closeWelcome(1500)
  await page.screenshot({path:'.local-test/browser/dsh-home.png'})
  if(process.env.PAPERLENS_CITES==='1'){
    await citationBrowser(page,{host:true,network:process.env.PAPERLENS_PUBLIC_EXAMPLE==='1'})
    await page.locator('[data-ci=leave]').click()
  }
  if(process.env.PAPERLENS_CITE_ONLY!=='1'){
  await page.locator('[data-act=demo]').click()
  await page.locator('.pl-result').first().waitFor({timeout:90000})
  console.log('report', (await page.locator('.pl').innerText()).slice(0,580))
  await page.waitForTimeout(250)
  await page.screenshot({path:'.local-test/browser/dsh.png'})
  assert.equal(await page.locator('.pl-pair svg').count(),2)
  const download=async(kind,path)=>{
    await page.locator('[data-act=export]').click()
    await page.locator('[data-layer] dialog[open]').waitFor({timeout:6000})
    const [dl]=await Promise.all([page.waitForEvent('download'),page.locator('button[data-key='+kind+']').click()])
    await dl.saveAs(path)
    return readFile(path,'utf8')
  }
  const html=await download('html','.local-test/browser/论文核查助手-演示报告.html')
  assert.match(html,/data:image\/jpeg;base64,/)
  assert.match(html,/两幅图片局部重合/)
  assert.ok(!html.includes('<script'))
  await page.locator('[data-note]').fill('DSH 复核保持测试')
  const other=page.getByText(/^(插件|Plugins)$/).first()
  await other.click({timeout:4500})
  await page.locator('.pl-result').waitFor({state:'detached',timeout:4000})
  await entry.click()
  assert.equal(await page.locator('[data-note]').inputValue({timeout:4000}),'DSH 复核保持测试')
  const copy=JSON.parse(await download('json','.local-test/browser/dsh.json'))
  assert.ok(copy.findings.some(x=>x.note==='DSH 复核保持测试'))
  assert.equal(copy.version,VERSION)
  assert.equal(copy.options.filterAnnotations,true)
  assert.equal(copy.findings.filter(f=>f.kind==='images').length,1)
  assert.ok(copy.findings.some(f=>f.code==='local-overlap'&&Math.abs(f.data.angle-27)<2&&Math.abs(f.data.originalScale-.84)<.03))
  assert.equal(copy.stats.pairs,3)
  assert.equal(copy.findings.length,8)
  await page.locator('[data-act=back]').click()
  await page.locator('[data-act=confirm]').click()
  await verifyAnnotationUI(page,'dsh')
  await verifyStudies(page,'dsh')
  console.log('DSH HTML and JSON export verified',copy.findings.length,copy.stats)
  console.log('DSH checked real sidebar, worker, example, panel round-trip. Browser errors:',errors,'Blocked external domains:',[...new Set(external)])
  }
  assert.deepEqual(errors,[])
}catch(e){
  if(page){console.log('Host text:',(await page.locator('body').innerText()).slice(0,850));await page.screenshot({path:'.local-test/browser/dsh-error.png'})}
  console.log('DSH log:',logs.replace(/\?\S+/g,'?redacted').split('\n').filter(l=>/error|paperlens/i.test(l)).slice(-8).map(l=>l.slice(0,200)))
  throw e
}finally{
  await writeFile(base+'/server.log',logs.replace(/\?\S+/g,'?redacted'))
  await browser?.close()
  if(child.exitCode===null){child.kill('SIGTERM');await Promise.race([closed,wait(3500)]);if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL')}
}
