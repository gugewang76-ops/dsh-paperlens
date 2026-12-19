import {original as grainOriginal} from '../tests/grain-fixtures.mjs'
import {recount as grainRecount} from '../tests/grain-recount.mjs'
import {focus} from '../tests/filament-fixtures.mjs'
import {inverseMatrix} from '../src/compact.js'
import {original,fixtures,variants} from '../tests/general-fixtures.mjs'
import {checkLocation} from '../src/study-score.js'
// Same controls for the offline browser build and a running DSH web panel.
import {resolve} from 'node:path'
import {readFile,mkdir,access} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {texture,insert} from '../tests/texture.mjs'
import {folder,renderCases} from './plot-cases.mjs'

async function asPng(page,frame,name){
  const {w,h,gray}=frame
  const data=await page.evaluate(({w,h,bytes})=>{
    const c=document.createElement('canvas');c.width=w;c.height=h
    const g=c.getContext('2d'),im=g.createImageData(w,h),pixels=atob(bytes)
    for(let i=0;i<w*h;i++){
      im.data[4*i]=im.data[4*i+1]=im.data[4*i+2]=pixels.charCodeAt(i)
      im.data[4*i+3]=255
    }
    g.putImageData(im,0,0)
    return c.toDataURL('image/png').split(',')[1]
  },{w,h,bytes:Buffer.from(gray).toString('base64')})
  return {name,mimeType:'image/png',buffer:Buffer.from(data,'base64')}
}
export async function verifyAnnotationUI(page,tag){
  const $=s=>page.locator(s).first()
  const act=key=>$('[data-act="'+key+'"]').click()
  const key=value=>$('button[data-key="'+value+'"]').click()
  const file=resolve(folder,'demo-label-2-a.png')
  try{await access(file)}catch{await renderCases()}
  const dir=resolve('.local-test/browser',tag)
  await mkdir(dir,{recursive:true})
  const save=async (name,kind)=>{
    await act('export')
    const [dl]=await Promise.all([page.waitForEvent('download'),key(kind)])
    assert.ok(dl.suggestedFilename().startsWith('论文核查助手-'))
    const dest=resolve(dir,name+'.'+kind)
    await dl.saveAs(dest)
    return readFile(dest,'utf8')
  }
  const configure=async (enabled,self)=>{
    const pane=$('.pl-opts')
    if(!await pane.evaluate(el=>el.open))await $('.pl-opts summary').click()
    await $('[data-opt=filterAnnotations]').setChecked(enabled)
    await $('[data-opt=self]').setChecked(self)
  }
  async function run(label){
    await act('analyze')
    await $('.pl-result').waitFor({timeout:80000})
    const r=JSON.parse(await save(label,'json'))
    assert.equal(r.warnings.filter(x=>/失败|未完成/.test(x.message)).length,0)
    assert.equal(r.stats.pairs,r.stats.planned)
    return r
  }
  async function compare(r,name,expected){
    const x=r.findings.find(x=>x.kind==='images')
    assert.equal(!!x?.data?.compact,expected)
    const {points,correlation}=x.data
    const count=points+' 个'+(expected?'取样点':'匹配点')
    const score=correlation.toFixed(4)
    const message=(expected?'取样点':'匹配点')+'有 '+points+' 个，局部灰度相关系数中位数为 '+score+'。'
    assert.ok(Number.isInteger(points)&&points>0&&correlation<=1)
    assert.ok(x.detail.includes(message),x.detail)
    const labels=await $('.pl-tags').innerText()
    assert.ok(labels.includes(count)&&labels.includes('局部相关 '+score),labels)
    assert.ok((await $('.pl-proof').innerText()).includes(message))
    const html=await save(name,'html'),csv=await save(name,'csv')
    assert.ok(html.includes(message)&&csv.includes(message))
    assert.ok(!html.includes('取样点有 0.'))
    await $('.pl-review').screenshot({path:resolve(dir,name+'.png')})
    console.log('PASS',tag,name,count,score,'tags / detail / HTML / CSV / JSON')
  }
  assert.equal(await $('[data-opt=filterAnnotations]').isChecked(),true)
  await $('[data-file]').setInputFiles(file)
  const first=await run('auto')
  assert.equal(first.options.filterAnnotations,true)
  assert.equal(first.stats.intra,1)
  assert.equal(first.findings.filter(x=>x.kind==='images').length,0)
  await key('coverage')
  const scope=await $('.pl-sheet').innerText()
  assert.ok(scope.includes('已开启坐标轴、文字和图例过滤'))
  assert.ok(scope.includes(first.stats.filteredLayouts+' 次比对'))
  assert.ok((await save('auto','html')).includes(first.stats.filteredLayouts+' 次比对'))
  await act('back');await act('confirm');await configure(false,true)
  const unfiltered=await run('unfiltered')
  assert.equal(unfiltered.options.filterAnnotations,false)
  assert.equal(unfiltered.stats.filteredLayouts,0)
  assert.equal(first.stats.filteredLayouts,unfiltered.findings.filter(x=>x.kind==='images').length)
  // On some systems this font produces no unfiltered collision.
  if(unfiltered.findings.some(x=>x.data?.compact))await compare(unfiltered,'unfiltered',true)
  console.log('PASS',tag,'font control, filtered:',first.stats.filteredLayouts)
  await act('back');await act('confirm');await act('clear');await act('confirm')
  await configure(true,false)
  const p=texture(31),q=insert(p,texture(271),{w:91,h:67,angle:18,scale:.82,brightness:10,sx:172,sy:154,dx:344,dy:198})
  await $('[data-file]').setInputFiles([await asPng(page,p,'小块A.png'),await asPng(page,q,'小块B.png')])
  const grid=await run('grid')
  assert.equal(grid.findings[0].code,'local-overlap')
  assert.equal(grid.options.filterAnnotations,true)
  assert.ok(Math.abs(grid.findings[0].data.angle-18)<3)
  await compare(grid,'grid',true)
  await act('back');await act('confirm');await act('clear');await act('confirm')
  await $('[data-file]').setInputFiles(['a','b'].map(side=>resolve(folder,'shared-layout-real-copy-'+side+'.png')))
  const refit=await run('mixed')
  assert.equal(refit.findings[0].code,'local-overlap')
  assert.ok(Math.abs(refit.findings[0].data.angle-19)<3)
  await compare(refit,'mixed',false)
  // Confirm the seven difficult regions pass through actual PNG decoding,
  // worker, UI and exports. Preset coordinates only reach the scorer.
  const recovered=variants(702397).filter(e=>['light-3','shrink-4','noise-3'].includes(e.name))
  assert.equal(recovered.length,3)
  for(const {name,t} of [...original,...recovered]){
    const frames=fixtures(t)
    for(const on of [true,false]){
      await act('back');await act('confirm');await act('clear');await act('confirm')
      await configure(on,false)
      const files=await Promise.all(frames.map((p,i)=>asPng(page,p,'图片-'+i+'.png')))
      await $('[data-file]').setInputFiles(files)
      const label='fragment-'+name+(on?'-on':'-off')
      const r=await run(label)
      assert.equal(r.options.filterAnnotations,on)
      assert.equal(r.stats.pairs,1)
      const found=r.findings.filter(x=>x.kind==='images')
      assert.equal(found.length,1)
      const m=found[0].data
      assert.equal(checkLocation(m,t,...frames).status,'hit',label)
      assert.equal(m.method,'fragment')
      assert.ok(m.outerTiles>=5&&m.points>=20)
      if(recovered.some(x=>x.name===name)){
        assert.equal(m.support,name==='noise-3'?'scales':'regions')
        assert.ok(m.outerTiles>=7&&m.correlation>=.92)
      }
      await compare(r,label,true)
      assert.equal(await page.locator('.pl-pair svg').count(),2)
    }
  }
  // The four thin-field cases use the recorded order of the first
  // independent test. Verify the rendered values and all three exports.
  for(const {name,t,reverse} of focus){
    const frames=fixtures(t)
    const files=await Promise.all(frames.map((p,i)=>asPng(page,p,'样本-'+i+'.png')))
    if(reverse)files.reverse()
    for(const on of [true,false]){
      await act('back');await act('confirm');await act('clear');await act('confirm')
      await configure(on,true)
      await $('[data-file]').setInputFiles(files)
      const label='filament-'+name+(on?'-on':'-off')
      const r=await run(label)
      const where=r.findings.filter(x=>x.kind==='images')
      assert.equal(r.stats.intra,2)
      assert.equal(r.stats.pairs,1)
      assert.equal(r.options.filterAnnotations,on)
      assert.equal(where.length,1)
      const m=where[0].data
      const normalized=reverse?{...m,matrix:inverseMatrix(m.matrix),areaA:m.areaB,areaB:m.areaA,
        angle:m.mirror?m.angle:-m.angle,scale:1/m.scale}:m
      assert.equal(checkLocation(normalized,t,...frames).status,'hit',label)
      if(on)assert.ok(m.support==='filaments'&&m.outerTiles>=8)
      await compare(r,label,true)
    }
  }

  // The same pixels are sent through the real upload/worker/export path
  // in both standalone and DSH. A flag at an unrelated location is a failure.
  for(const reverse of [true,false])for(const on of [true,false]){
    await act('back');await act('confirm');await act('clear');await act('confirm')
    await configure(on,true)
    const pair=fixtures(grainOriginal)
    const order=reverse?pair.slice().reverse():pair
    const files=await Promise.all(order.map((f,i)=>asPng(page,f,'颗粒-'+i+'.png')))
    const label='grain-'+(reverse?'ba':'ab')+(on?'-on':'-off')
    await $('[data-file]').setInputFiles(files)
    const r=await run(label)
    const matches=r.findings.filter(x=>x.kind==='images')
    assert.equal(matches.length,1)
    const m=matches[0].data
    assert.equal(m.support,'grains')
    assert.ok(m.points>=18&&m.outerTiles>=7&&m.points>=m.outerTiles)
    const normal=reverse?{...m,matrix:inverseMatrix(m.matrix),areaA:m.areaB,areaB:m.areaA,
      scale:1/m.scale,angle:m.mirror?m.angle:-m.angle}:m
    assert.equal(checkLocation(normal,grainOriginal,...pair).status,'hit')
    const independently=grainRecount(pair,normal,on)
    assert.equal(m.points,independently.points)
    assert.ok(Math.abs(independently.correlation-m.correlation)<1e-8)
    await compare(r,label,true)
  }
}
