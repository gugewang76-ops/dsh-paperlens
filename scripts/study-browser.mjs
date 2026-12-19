import {legendImages} from '../src/study-legend.js'
// Offline browser and DSH integration share the very same controls.
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {VERSION} from '../src/model.js'
import {studyImages,examples} from '../src/study-images.js'
import {pixelsOf} from '../src/study-media.js'
import {scoreStudy} from '../src/study-score.js'

const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
async function png(page,frame,type){
  const pixels=Buffer.from(pixelsOf(frame,type==='sparse')).toString('base64')
  const s=await page.evaluate(async ({w,h,pixels})=>{
    const c=document.createElement('canvas');c.width=w;c.height=h
    const bytes=Uint8ClampedArray.from(atob(pixels),ch=>ch.charCodeAt(0))
    c.getContext('2d').putImageData(new ImageData(bytes,w,h),0,0)
    return c.toDataURL('image/png').split(',')[1]
  },{w:frame.w,h:frame.h,pixels})
  return Buffer.from(s,'base64')
}
export async function verifyStudies(page,tag){
  const dir=resolve('.local-test/browser',tag),standalone=tag==='standalone'
  await mkdir(dir,{recursive:true})
  const $=sel=>page.locator(sel).first()
  const act=(a,key)=>$('[data-act="'+a+'"]'+(key?'[data-key="'+key+'"]':'')).click()
  async function save(label,ext='json'){
    await act('export')
    const [file]=await Promise.all([page.waitForEvent('download'),act('download',ext)])
    const path=resolve(dir,label+'.'+ext)
    await file.saveAs(path)
    return readFile(path,'utf8')
  }
  const size=page.viewportSize()
  const widthCheck=async (selector,w)=>{
    await page.setViewportSize({width:w,height:875})
    const delta=await $(selector).evaluate(el=>el.scrollWidth-el.clientWidth)
    assert.ok(delta<=1,selector+' overflow '+delta+'px at '+w)
  }
  const landing=async ()=>{
    if(await $('.pl-result').count()){await act('back');await act('confirm')}
    if(await $('.pl-file').count()){await act('clear');await act('confirm')}
    await $('[data-act=studies]').waitFor()
  }
  await landing()
  const opts=await $('[data-opt=self]').isChecked()
  if(standalone){
    await act('studies')
    for(const w of [320,390,730,1280])await widthCheck('dialog',w)
    await page.setViewportSize(size)
    await act('study','sparse')
    await act('stop')
    await $('.pl-drop').waitFor({timeout:5000})
    assert.equal(await $('.pl-file').count(),0)
  }
  const records=[]
  for(const type of Object.keys(examples)){
    const {frames,targets}=studyImages(type)
    await act('studies')
    assert.equal(await page.locator('canvas[data-swatch]').count(),4)
    if(standalone&&type==='blot')await page.screenshot({path:resolve(dir,'studies.png')})
    await act('study',type)
    await $('.pl-study').waitFor({timeout:95000})
    const isOn=await $('[data-act=study-mode][data-key=on]').getAttribute('aria-pressed')
    assert.equal(isOn,'true')
    if(standalone){
      await page.screenshot({path:resolve(dir,type+'-study.png')})
      for(const w of [320,390,730,980,1280])await widthCheck('.pl',w)
      await page.setViewportSize(size)
    }
    await act('truth')
    assert.equal(await page.locator('dialog figure').count(),4)
    assert.equal(await page.locator('dialog polygon').count(),8)
    assert.ok((await $('dialog').innerText()).includes(targets[0].angle+'°'))
    if(standalone)await page.screenshot({path:resolve(dir,type+'-locations.png')})
    await act('dismiss')
    const reports={}
    for(const mode of ['on','off']){
      const on=mode==='on'
      if(!on)await act('study-mode','off')
      assert.equal(await $('[data-act=study-mode][data-key='+mode+']').getAttribute('aria-pressed'),'true')
      if(on)await $('[data-note]').fill('仅保存在开启组')
      else assert.equal(await $('[data-note]').inputValue(),'')
      const r=JSON.parse(await save(type+'-'+mode))
      reports[mode]=r
      assert.equal(r.version,VERSION)
      assert.equal(r.study.type,type)
      assert.equal(r.study.mode,mode)
      assert.equal(r.options.filterAnnotations,on)
      assert.ok(r.options.self&&r.options.mirrors&&r.options.fine)
      assert.deepEqual(r.study.targets,targets)
      assert.deepEqual(r.study[mode],scoreStudy(r,targets))
      const info=r.study[mode]
      assert.ok(info.complete&&info.hits===2&&info.missed===0&&info.wrong===0&&!info.falseAlerts,JSON.stringify(info))
      assert.equal(r.findings.filter(x=>x.kind==='images').length,2)
      const first=r.findings.find(x=>x.kind==='images')
      assert.ok(first.data.points>0&&Number.isInteger(first.data.points))
      assert.ok(first.data.correlation<=1&&first.data.correlation>.7)
      const html=await save(type+'-'+mode,'html')
      assert.ok(html.includes('图片专项演示')&&html.includes('正确定位')&&html.includes('0/4'))
      assert.ok(html.includes(on?'对应开启标注过滤':'对应关闭标注过滤'))
      const labels=await $('.pl-study').innerText()
      assert.ok(labels.includes('误报 0/4')&&!labels.includes('未完成'))
      records.push({type,mode,info})
    }
    assert.deepEqual(reports.on.images.map(i=>i.digest),reports.off.images.map(i=>i.digest))
    assert.deepEqual(reports.on.study.on,reports.off.study.on)
    assert.deepEqual(reports.on.study.off,reports.off.study.off)
    await act('study-mode','on')
    assert.equal(await $('[data-note]').inputValue(),'仅保存在开启组')
    if(standalone){
      const out=resolve('build/study-images',type)
      await mkdir(out,{recursive:true})
      for(const [i,frame] of frames.entries()){
        const bytes=await png(page,frame,type)
        assert.equal(digest(bytes),reports.on.images[i].digest)
        await writeFile(resolve(out,frame.name),bytes)
      }
    }
    await landing()
    assert.equal(await $('[data-opt=self]').isChecked(),opts)
    console.log('PASS',tag,type,'A-B and C in both modes, identical PNGs, annotations, output')
  }
  await act('studies')
  await act('study','legend')
  await $('.pl-study').waitFor({timeout:95000})
  await act('truth')
  assert.equal(await page.locator('dialog figure').count(),2)
  assert.ok((await $('dialog').innerText()).includes('均未预设数据复制'))
  await act('dismiss')
  const negative=JSON.parse(await save('legend-on'))
  assert.equal(negative.study.type,'legend')
  assert.equal(negative.study.on.complete,true)
  assert.equal(negative.study.on.falseAlerts,0)
  assert.equal(negative.findings.length,0)
  await act('study-mode','off')
  const raw=JSON.parse(await save('legend-off'))
  assert.deepEqual(negative.images.map(f=>f.digest),raw.images.map(f=>f.digest))
  assert.ok(raw.study.off.falseAlerts>0)
  assert.equal(raw.study.off.falseAlerts,raw.findings.length)
  const html=await save('legend','html')
  assert.ok(html.includes('仅共用图例')&&html.includes(raw.findings.length+'/3'))
  if(standalone){
    await page.screenshot({path:resolve(dir,'legend-study.png')})
    const out=resolve('build/study-images','legend')
    await mkdir(out,{recursive:true})
    for(const [i,frame] of legendImages().frames.entries()){
      const bytes=await png(page,frame,'legend')
      assert.equal(digest(bytes),raw.images[i].digest)
      await writeFile(resolve(out,frame.name),bytes)
    }
  }
  await act('study-mode','on')
  assert.equal(await page.locator('.pl-item').count(),0)
  records.push({type:'legend',on:negative.study.on,off:raw.study.off})
  console.log('PASS',tag,'shared-key control on/off',negative.study.on.falseAlerts,raw.study.off.falseAlerts)
  await landing()
  await writeFile(resolve(dir,'study-results.json'),JSON.stringify(records,null,2)+'\n')
}
