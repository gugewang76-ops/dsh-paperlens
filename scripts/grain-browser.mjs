// Smoke-test the offline review in real Chrome. All resources must be local.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {VERSION} from '../src/model.js'
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',chromiumSandbox:true})
const results=[]
try{
 await mkdir('.local-test/browser',{recursive:true})
 for(const [label,width,height] of [['desktop',1312,990],['mobile',390,844]]){
  const page=await browser.newPage({viewport:{width,height},locale:'zh-CN'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(!/^(file|data):/.test(r.url()))errors.push('unexpected request')})
  await page.goto(pathToFileURL(resolve('build/颗粒缩小复验.html')).href)
  await page.waitForSelector('body[data-ready=yes]',{timeout:8000})
  const checks=[]
  for(const order of [true,false]){
   for(const on of [true,false]){
    await page.locator('button[data-key=reverse][data-val="'+order+'"]').click()
    await page.locator('button[data-key=on][data-val="'+on+'"]').click()
    const text=await page.locator('#direction').innerText()
    assert.ok(text.includes(order?'B → A':'A → B'))
    assert.ok(text.includes(on?'已开启':'已关闭'))
    assert.equal(await page.locator('#number').innerText(),'33 个')
    assert.equal(await page.locator('#outside').innerText(),'20 个')
    assert.equal(await page.locator('#score').innerText(),'0.9959')
    assert.equal(await page.locator('#error').innerText(),'0.017 px')
    checks.push({order:order?'BA':'AB',on})
   }
  }
  const snapshot=()=>page.locator('#zoom').evaluate(c=>{
   const g=c.getContext('2d'),d=g.getImageData(0,0,c.width,c.height).data
   let sum=0
   for(let i=0;i<d.length;i+=128)sum+=d[i]+3*d[i+1]+7*d[i+2]
   return sum
  })
  const initial=await snapshot()
  await page.locator('#slide').press('Home')
  const right=await snapshot()
  await page.locator('#slide').press('End')
  const left=await snapshot()
  assert.equal(new Set([initial,left,right]).size,3)
  await page.locator('#dots').uncheck()
  const off=await snapshot()
  await page.locator('#truth').uncheck()
  const plain=await snapshot()
  assert.notEqual(off,left);assert.notEqual(off,plain)
  await page.locator('button[data-val=blend]').click()
  const blended=await snapshot()
  assert.ok(await page.locator('#tools').isHidden())
  await page.locator('button[data-val=diff]').click()
  const diff=await snapshot()
  assert.equal(new Set([plain,blended,diff]).size,3)
  const residual=await page.locator('#zoom').evaluate(c=>{
   const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data
   const mean=(x0,y0)=>{
    let v=0
    for(let j=0;j<14;j++)for(let i=0;i<14;i++)v+=d[4*((x0+i)*8+4+((y0+j)*8+4)*c.width)]
    return v/196
   }
   return {inside:mean(43,31),outside:mean(0,0)}
  })
  assert.ok(residual.inside<residual.outside&&residual.inside<24,JSON.stringify(residual))
  await page.locator('#dots').check()
  await page.locator('#truth').check()
  await page.locator('button[data-val=split]').click()
  await page.locator('#slide').evaluate(n=>{n.value='50';n.dispatchEvent(new Event('input'))})
  await page.locator('button[data-key=reverse][data-val=true]').click()
  await page.locator('button[data-key=on][data-val=true]').click()
  assert.equal(await snapshot(),initial)
  await page.evaluate(()=>document.querySelectorAll('details').forEach(x=>{x.open=true}))
  const dimensions=await page.evaluate(()=>({
   width:document.documentElement.scrollWidth,
   clipped:[...document.querySelectorAll('canvas,h1,h2,button,.metric')].filter(el=>el.getBoundingClientRect().right>innerWidth+1).length,
   images:[...document.querySelectorAll('canvas')].map(c=>[c.width,c.height])}))
  assert.ok(dimensions.width<=width&&dimensions.clipped===0)
  assert.deepEqual(dimensions.images,[[560,400],[560,400],[800,608]])
  assert.deepEqual(errors,[])
  await page.screenshot({path:'.local-test/browser/grain-'+label+'.png',fullPage:true})
  await page.close()
  results.push({label,width,height,checks,dimensions,residual,views:3,errors})
 }
 await writeFile('build/grain-browser-'+VERSION.replaceAll('.','')+'.json',JSON.stringify({version:VERSION,results})+'\n')
 console.log('Review verified',results.map(v=>[v.label,v.checks.length,v.views]))
}finally{await browser.close()}
