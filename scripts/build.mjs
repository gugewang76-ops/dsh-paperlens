import './notices.mjs'
import {build} from 'esbuild'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {engine} from './engine.mjs'

await mkdir('build',{recursive:true})
await mkdir('lib',{recursive:true})
await build({entryPoints:['src/cite-host.js'],bundle:true,format:'esm',charset:'utf8',platform:'node',target:'node22',outfile:'index.js',legalComments:'inline'})
let payload
if(process.argv.includes('--ui-only')){
  const chunk=await readFile('lib/client.worker.js','utf8')
  payload=JSON.parse(chunk.slice(chunk.indexOf('=>(')+3,chunk.lastIndexOf(')});')))
}else payload=await engine()
const opts={bundle:true,write:false,platform:'browser',target:'chrome132',charset:'utf8',loader:{'.css':'text','.svg':'text'},legalComments:'inline'}
const client=(await build({...opts,entryPoints:['src/client.js'],format:'cjs',external:['react']})).outputFiles[0].text
const host='window.__ModuleLoader__.load({id:"dsh-manuscript-checker",factory:(require)=>{const __paperlensLoad=()=>require.async("./client.worker.js");var module={exports:{}};var exports=module.exports;\n'+client+'\nreturn module.exports;}});\n'
const offline=(await build({...opts,format:'iife',stdin:{contents:'import {createPaperLens} from "./src/app.js";const app=createPaperLens(async()=>JSON.parse(document.querySelector("#payload").textContent));document.querySelector("#app").append(app.holder);',resolveDir:process.cwd()}})).outputFiles[0].text
const csp="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'unsafe-inline'; worker-src blob:; img-src blob: data:; font-src data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'"
const notices=(await readFile('THIRD_PARTY_NOTICES.md','utf8')).replaceAll('&','&amp;').replaceAll('<','&lt;')
const page='<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="'+csp+'"><title>论文核查助手</title><style>html,body,#app{height:100%;margin:0;overflow:hidden;background:#f4f8ff}</style></head><body><div id="app"></div><template id="third-party-notices"><pre>'+notices+'</pre></template><noscript>请使用新版 Chrome 或 Edge 打开此离线文件，并允许执行页面脚本。</noscript><script type="application/json" id="payload">'+JSON.stringify(payload)+'</script><script>'+offline.replace(/<\/script/gi,'<\\/script')+'</script></body></html>'
await writeFile('lib/client.js',host)
await writeFile('build/论文核查助手.html',page)
// Retain the original file path for locally saved shortcuts and test scripts.
await writeFile('build/PaperLens.html',page)
console.log('DSH client',Buffer.byteLength(host),'standalone',Buffer.byteLength(page))
