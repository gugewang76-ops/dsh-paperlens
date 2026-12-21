import {forStrictCsp} from './csp-bindings.mjs'
import {build} from 'esbuild'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'

export async function engine(){
  const vendor={
    __CV_LIB__:'@techstark/opencv-js/dist/opencv.js',
    __PDF_LIB__:'pdfjs-dist/build/pdf.min.mjs',
    __PDF_WORKER__:'pdfjs-dist/build/pdf.worker.min.mjs'
  }
  const inputs=[], digests={}
  for(const [key,path] of Object.entries(vendor)){
    let data=await readFile('node_modules/'+path)
    digests[path]=createHash('sha256').update(data).digest('hex')
    if(key==='__CV_LIB__')data=Buffer.from(forStrictCsp(data.toString(),digests[path]))
    if(key!=='__CV_LIB__'){
      const polyfill = 'for(const proto of [Map.prototype,WeakMap.prototype]){if(!proto.getOrInsertComputed)Object.defineProperty(proto,"getOrInsertComputed",{configurable:true,writable:true,value(k,f){if(this.has(k))return this.get(k);const v=f(k);this.set(k,v);return v}});if(!proto.getOrInsert)Object.defineProperty(proto,"getOrInsert",{configurable:true,writable:true,value(k,v){if(this.has(k))return this.get(k);this.set(k,v);return v}})}'
      const compiled=await build({banner:{js:polyfill},entryPoints:['node_modules/'+path],bundle:true,format:'iife',
        globalName:key==='__PDF_LIB__'?'paperlensPdf':'paperlensWorkerPdf',
        target:'chrome132',minify:true,write:false,platform:'browser',
        define:{'import.meta.url':'self.location.href'},external:['node:*']})
      data=Buffer.from(compiled.outputFiles[0].contents)
    }
    inputs.push('const '+key+'='+JSON.stringify(data.toString('utf8'))+';')
  }
  const result=await build({
    entryPoints:['src/worker.js'],bundle:true,format:'esm',platform:'browser',target:'chrome132',
    charset:'utf8',write:false,legalComments:'inline',minify:false
  })
  const plain=inputs.join('\n')+'\n'+result.outputFiles[0].text
  // This is compression for the standalone artifact and the DSH lazy chunk.
  // Original source stays in src/. The decoded worker can be verified by SHA-256.
  const sha256=createHash('sha256').update(plain).digest('hex')
  const gzip=gzipSync(plain,{level:8}).toString('base64')
  await mkdir('build',{recursive:true});await mkdir('lib',{recursive:true})
  await writeFile('build/engine-sha256.json',JSON.stringify({inputs:digests,worker:sha256},null,2)+'\n')
  const payload={sha256,gzip}
  await writeFile('lib/client.worker.js','window.__ModuleLoader__.load({id:"dsh-manuscript-checker",chunk:"client.worker.js",factory:()=>('+JSON.stringify(payload)+')});\n')
  console.log('worker bytes',Buffer.byteLength(plain),'packed characters',gzip.length)
  return payload
}
if(process.argv[1]===fileURLToPath(import.meta.url))await engine()
