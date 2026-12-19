import {readFile,writeFile,realpath} from 'node:fs/promises'
import {join,dirname} from 'node:path'
const text=p=>readFile(p,'utf8')
const modules=[
  ['@techstark/opencv-js','https://github.com/TechStark/opencv-js','Contains OpenCV.js (https://opencv.org/). Manuscript Review Assistant adapts the generated JavaScript bindings for a strict content security policy. The supplied WebAssembly is unchanged. See scripts/csp-bindings.mjs.'],
  ['pdfjs-dist','https://github.com/mozilla/pdf.js','Mozilla PDF.js. Manuscript Review Assistant bundles browser code and worker code as separate scripts with a compatibility helper for Map methods. The optional external font, CMap and codec directories are not distributed.'],
  ['fflate','https://github.com/101arrowz/fflate'],
  ['papaparse','https://github.com/mholt/PapaParse'],
  ['saxes','https://github.com/lddubeau/saxes','Copyright and license text from the upstream v6.0.0 tag at https://github.com/lddubeau/saxes/blob/v6.0.0/LICENSE'],
  ['xmlchars','https://github.com/lddubeau/xmlchars',null,'saxes'],
  ['utif2','https://github.com/photopea/UTIF.js','TIFF decoder from utif2, derived from UTIF.js.'],
  ['pako','https://github.com/nodeca/pako','The zlib header from lib/zlib/inflate.js is included below.','utif2']
]
const sections=['# Third-party notices · Manuscript Review Assistant','This distribution includes the following third-party components. The original authors retain all rights under the licenses reproduced below. The JavaScript is bundled and compressed for browser use. Manuscript Review Assistant specific terms do not replace any third-party license.']
for(const [name,url,description,parent] of modules){
  const root=parent?join(dirname(await realpath('node_modules/'+parent)),name):'node_modules/'+name
  const pkg=JSON.parse(await text(join(root,'package.json')))
  const license=(await text(name==='saxes'?'scripts/saxes-LICENSE.txt':join(root,'LICENSE'))).trim()
  sections.push('## '+name+' '+pkg.version+' · '+pkg.license,url)
  if(description)sections.push(description)
  sections.push('```text\n'+license+'\n```')
  if(name==='pako'){
    const content=await text(join(root,'lib/zlib/inflate.js'))
    sections.push('```text\n'+content.slice(content.indexOf('// (C)'),content.indexOf('var utils')).trim()+'\n```')
  }
}
await writeFile('THIRD_PARTY_NOTICES.md',sections.join('\n\n')+'\n')
