import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir,readFile} from 'node:fs/promises'
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',chromiumSandbox:true})
await mkdir('assets/screenshots',{recursive:true}); await mkdir('.local-test/browser',{recursive:true})
const page=await b.newPage({viewport:{width:1440,height:970},offline:true,locale:'zh-CN'})
const click=sel=>page.locator(sel).first().click({timeout:6000})
const shot=name=>page.screenshot({path:name,animations:'disabled'})
page.on('pageerror',e=>console.log('ERROR',e.message.slice(0,180)))
page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.type(),m.text().slice(0,220))})
try{
  const icon=await b.newPage({viewport:{width:256,height:256},offline:true})
  await icon.setContent('<style>html,body{margin:0}svg{width:256px;height:256px}</style>'+await readFile('assets/icon.svg','utf8'))
  await icon.screenshot({path:'assets/icon.png',omitBackground:true})
  await icon.close()
  await page.goto(pathToFileURL(resolve('build/PaperLens.html')).href)
  await page.locator('h1').waitFor({timeout:9000})
  await page.waitForTimeout(400)
  await shot('assets/screenshots/01-start.png')
  await click('[data-act=demo]')
  await page.locator('.pl-result,.pl-toast:not([hidden])').first().waitFor({timeout:50000})
  console.log((await page.locator('.pl').innerText()).slice(0,900))
  await page.waitForTimeout(300)
  await shot('assets/screenshots/02-image.png')
  if(!(await page.locator('button[data-key="align"]').count())){
    await click('[data-key=coverage]')
    console.log('SCOPE',(await page.locator('.pl-sheet').innerText()).slice(0,950));{await click('[data-key=issues]')}
  }
  await click('button[data-key="align"]')
  await page.waitForTimeout(240)
  await shot('.local-test/browser/align.png')
  await click('[data-key=values]')
  await shot('assets/screenshots/03-values.png')
  await page.setViewportSize({width:1440,height:1090})
  await click('[data-key=claims]')
  await page.waitForTimeout(200)
  const marker=page.locator('.marker-svg')
  for(const [x,y] of [[460,240],[220,141]]){
    const pos=await marker.evaluate((svg,p)=>{const q=new DOMPoint(...p).matrixTransform(svg.getScreenCTM());return {x:q.x,y:q.y}},[x,y])
    await page.mouse.click(pos.x,pos.y)
  }
  await shot('assets/screenshots/04-claim.png')
  console.log('chart:',(await page.locator('.pl-plot').innerText()).slice(0,200))
  await click('[data-key=issues]')
  await page.setViewportSize({width:414,height:850})
  await shot('.local-test/browser/narrow.png')
  console.log('widths',await page.locator('.pl').evaluate(el=>[el.clientWidth,el.scrollWidth]))
}catch(e){
  await shot('.local-test/browser/error.png')
  console.log('body',await page.locator('body').innerText().catch(()=>''));throw e
}finally{await b.close()}
