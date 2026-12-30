// Verify prebuilt artifacts locally without installing a plugin or contacting a registry.
import {readFile,stat,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {VERSION} from '../src/model.js'
const content=f=>readFile(f,'utf8')
const json=async f=>JSON.parse(await content(f))
const hash=b=>createHash('sha256').update(b).digest('hex')
const p=await json('package.json')
assert.equal(p.name,'dsh-manuscript-checker')
assert.equal(p.version,VERSION)
assert.equal(p.dsh.bundle.patch,'./cordis.patch.yml')
assert.equal(p.dsh.client.platform,'web')
assert.equal(p.exports['./client'],'./lib/client.js')
for(const key of ['preinstall','install','postinstall','prepare','prepack'])assert.ok(!p.scripts[key])
assert.equal((await content(p.dsh.bundle.patch)).trim().split('\n').at(-1).trim(),'name: '+JSON.stringify(p.name))
assert.ok(!p.dependencies)
for(const loc of p.files.concat(['README.md','screenshots.json','pnpm-lock.yaml']))assert.ok((await stat(loc)).size)
for(const name of await readdir('locale'))await json(join('locale',name))
assert.deepEqual((await readdir('lib')).sort(),['client.js','client.worker.js'])
const shots=await json('screenshots.json')
assert.ok(shots.length&&shots.length<=8&&new Set(shots).size===shots.length)
for (const f of [...shots,'assets/icon.png']){
  assert.match(f,/^assets\/(?:screenshots\/)?[a-z0-9-]+\.png$/)
  const data=await readFile(f)
  assert.equal(data.readUInt32BE(),0x89504e47)
  assert.ok(data.readUInt32BE(16)>=180&&data.readUInt32BE(20)>=180)
}
const client=await content('lib/client.js')
assert.ok(client.startsWith('window.__ModuleLoader__.load({id:"dsh-manuscript-checker"'))
assert.ok(client.includes('require.async("./client.worker.js")'))
const worker=await content('lib/client.worker.js')
assert.ok(worker.startsWith('window.__ModuleLoader__.load({id:"dsh-manuscript-checker",chunk:"client.worker.js"'))
const pack=JSON.parse(worker.slice(worker.indexOf('=>(')+3,worker.lastIndexOf(')});')))
const plain=gunzipSync(Buffer.from(pack.gzip,'base64'),{maxOutputLength:65000000})
assert.equal(hash(plain),pack.sha256)
const expected=await json('build/engine-sha256.json')
assert.equal(pack.sha256,expected.worker)
for(const [f,v] of Object.entries(expected.inputs))assert.equal(hash(await readFile('node_modules/'+f)),v)
const page=await content('build/PaperLens.html')
assert.equal(hash(page),hash(await readFile('build/论文核查助手.html')))
assert.ok(page.includes('<title>论文核查助手</title>'))
assert.ok(client.includes('论文核查助手'))
assert.equal((await json('locale/zh.json')).meta.title,'论文核查助手')
assert.ok(page.includes("connect-src 'none'")&&page.includes('id="third-party-notices"'))
assert.ok(page.includes(JSON.stringify(pack)))
const notices=await content('THIRD_PARTY_NOTICES.md')
for(const vendor of ['@techstark/opencv-js','pdfjs-dist','fflate','papaparse','saxes','xmlchars','utif2','pako'])assert.ok(notices.includes('## '+vendor+' '))
for(const f of ['index.js','lib/client.js','README.md','METHODS.md','PRIVACY.md','VALIDATION.md','THIRD_PARTY_NOTICES.md']){
  const s=await content(f)
  assert.ok(!/(?:[A-Z]:\\Users\\|\/home\/[^/\s]+\/apps\/|-----BEGIN [^-\r\n]+PRIVATE KEY-----|github_pat_[0-9A-Za-z]{24,})/i.test(s),'private content in '+f)
}
const host=await content('index.js')
for(const origin of ['www.ebi.ac.uk','api.crossref.org','eutils.ncbi.nlm.nih.gov'])assert.ok(host.includes(origin))
assert.ok(host.includes('/paperlens-ref')&&host.includes('paperlens-evidence'))
assert.ok(!host.includes('paperlens-qa')&&!host.includes('offline-fixture'))
for(const f of await readdir('src')) {
  const s=await content('src/'+f)
  const calls=s.match(/\b(?:localStorage|sessionStorage|indexedDB|XMLHttpRequest|WebSocket|EventSource|sendBeacon|fetch)\b/g)||[]
  if(f==='cite-external.js'){
    assert.deepEqual(calls,['fetch'])
    for(const gate of ['request=globalThis.fetch',"url.protocol==='https:'",'domains.has(url.hostname)',"redirect:'error'","credentials:'omit'","referrerPolicy:'no-referrer'","method:'GET'"])assert.ok(s.includes(gate),gate)
  }else assert.deepEqual(calls,[],'review network or storage in '+f)
}
for(const k of ['src/cite-app.js','src/cite-host.js','src/cite-assist.js'])assert.ok((await content(k)).length>1000)
assert.ok((await content('src/cite-external.js')).includes(p.name+'/'+p.version))
console.log('OK',p.name,p.version,shots.length+' screenshots, lazy engine verified, source usage and package checks complete.')
