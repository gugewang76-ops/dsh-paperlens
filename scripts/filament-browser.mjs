import {focus} from '../tests/filament-fixtures.mjs'
import {fixtures} from '../tests/general-fixtures.mjs'
import {png} from './fragment-png.mjs'
import {VERSION} from '../src/model.js'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const token=VERSION.replaceAll('.','')
const orders=JSON.parse(await readFile('build/filament-orders-'+token+'.json','utf8'))
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',chromiumSandbox:true})
const ctx=await browser.newContext({offline:true,acceptDownloads:true,locale:'zh-CN',viewport:{width:1320,height:880}})
const page=await ctx.newPage(),bad=[],rows=[]
ctx.on('request',r=>{if(/^https?:/.test(r.url()))bad.push('unexpected request')})
page.on('pageerror',e=>bad.push(e.message.slice(0,150)))
const first=s=>page.locator(s).first(),act=k=>first('[data-act="'+k+'"]').click()
async function exportJSON(){
  await act('export')
  const [file]=await Promise.all([page.waitForEvent('download'),first('button[data-key=json]').click()])
  assert.ok(file.suggestedFilename().startsWith('论文核查助手-'))
  const data=JSON.parse(await readFile(await file.path(),'utf8'))
  await file.delete()
  return data
}

try{
  const baseline=pathToFileURL(resolve('build/PaperLens.html')).href
  for(const {name,t,reverse} of focus){
    const images=fixtures(t).map((f,i)=>({
      name:(i?'图B':'图A')+'.png',mimeType:'image/png',buffer:Buffer.from(png(f).split(',')[1],'base64')
    }))
    if(reverse)images.reverse()
    for(const on of [true,false]){
      await page.goto(baseline)
      await page.reload()
      await first('.pl-drop').waitFor()
      assert.equal(await page.title(),'论文核查助手')
      assert.equal(await first('.pl-brand strong').textContent(),'论文核查助手')
      await first('[data-file]').setInputFiles(images)
      await first('.pl-opts summary').click()
      await first('input[data-opt=filterAnnotations]').setChecked(on)
      await act('analyze')
      await first('.pl-result').waitFor({timeout:150000})
      const metric=await first('.pl-review').innerText()
      const result=await exportJSON()
      assert.equal(result.version,VERSION)
      assert.equal(result.stats.pairs,1)
      assert.equal(result.stats.intra,2)
      assert.equal(result.options.filterAnnotations,on)
      const found=result.findings.filter(z=>z.kind==='images')
      assert.equal(found.length,1)
      const m=found[0].data
      const r=orders.collection.find(z=>z.on===on).rows.find(z=>z.name===name&&z.reverse===reverse)
      assert.equal(m.points,r.match.points)
      assert.ok(Math.abs(m.correlation-r.match.correlation)<1e-9)
      assert.ok(metric.includes(m.points+' 个取样点')&&metric.includes('局部相关 '+m.correlation.toFixed(4)))
      assert.ok(!result.warnings.length,JSON.stringify(result.warnings))
      rows.push({name,on,points:m.points,correlation:m.correlation,intra:2,paired:1,extraFlags:0})
      console.log(name,on,m.points,m.correlation.toFixed(4))
    }
  }
  assert.deepEqual(bad,[])
  await writeFile('build/filament-browser-'+token+'.json',JSON.stringify({version:VERSION,rows},null,2)+'\n')
}finally{await browser.close()}
