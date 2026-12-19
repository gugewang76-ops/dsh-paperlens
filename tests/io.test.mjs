import test from 'node:test'
import assert from 'node:assert/strict'
import {zipSync,strToU8} from 'fflate'
import {newReport} from '../src/model.js'
import {plainFile} from '../src/plain.js'
import {workbook,wordDocument,cellIndex,readArchive} from '../src/office.js'
import {inspectTables} from '../src/numbers.js'

test('CSV quoted newlines, separators, blanks, BOM and GB18030',()=>{
  const r=newReport()
  const csv=strToU8('\uFEFFID,标记,数值\r\n1,"两行\n备注",1.2\r\n\r\n3,一个值,1.3\r\n')
  const {tables}=plainFile(csv,'data.csv',r,'csv')
  assert.equal(tables[0].rows.length,4)
  assert.equal(tables[0].rows[1][1],'两行\n备注')
  assert.equal(plainFile(Uint8Array.from([0xd6,0xd0,0xce,0xc4]),'c.txt',r,'txt').doc.lines[0].text,'中文')
  const txt=plainFile(strToU8('1 2 3\n4 5 6\n'),'t.txt',r,'txt')
  assert.deepEqual(txt.tables[0].rows[0],['1','2','3'])
  assert.equal(plainFile(strToU8('H;K\n1;2'),'t.csv',r,'csv').tables[0].rows[1][0],'1')
})
test('XLSX relationships, rich headers, visible positions, formula warnings, no formula evaluation',()=>{
  const file=zipSync({
    'xl/workbook.xml':strToU8('<workbook><sheets><sheet name="数据" r:id="r2"/></sheets></workbook>'),
    'xl/_rels/workbook.xml.rels':strToU8('<Relationships><Relationship Target="/xl/worksheets/test.xml" Id="r2"/></Relationships>'),
    'xl/sharedStrings.xml':strToU8('<sst><si><r><t>读</t></r><r><t>数</t></r></si></sst>'),
    'xl/styles.xml':strToU8('<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>'),
    'xl/worksheets/test.xml':strToU8('<worksheet><sheetData><row r="2"><c t="s" r="B2"><v>0</v></c></row><row r="4"><c r="B4"><f>1+2</f><v>3</v></c><c r="C4" s="1"><v>43828</v></c><c t="e" r="D4"><v>#N/A</v></c><c r="F4"><f>BAD()</f></c></row></sheetData></worksheet>'),
    'xl/media/a.png':new Uint8Array([1,2,3]),
    'evil/../external.dat':new Uint8Array(66)
  })
  const r=newReport(),files=readArchive(file)
  assert.equal(files.size,6)
  const {tables,images}=workbook(files,'data.xlsx',r)
  assert.equal(images.length,1)
  assert.equal(tables[0].rows[1][1],'读数')
  assert.equal(tables[0].rows[3][1],'3')
  assert.equal(tables[0].rows[3][2],'[日期]')
  assert.ok(r.findings.some(f=>f.code==='cell-error'))
  assert.ok(r.findings.some(f=>f.code==='uncached-formula'))
  assert.deepEqual(cellIndex('AA13'),[12,26])
  inspectTables(r,tables)
  assert.deepEqual(r.numbers[0].refs,[[0,3,1]])
})
test('DOCX tables, linked images, deletion exclusion, references and captions',()=>{
  const data=zipSync({
    'word/document.xml':strToU8('<w:document><w:body><w:p><w:r><w:t>如图</w:t><w:t>1所示。</w:t><w:del><w:t>旧文本</w:t></w:del></w:r></w:p><w:p><a:blip r:embed="pic1"/></w:p><w:p><w:pStyle w:val="Caption"/><w:r><w:t>图1. 图注</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:t>3.14159</w:t></w:p></w:tc></w:tr></w:tbl><w:p><a:blip r:link="ext"/></w:p></w:body></w:document>'),
    'word/_rels/document.xml.rels':strToU8('<Relationships><Relationship Id="pic1" Target="media/a.png"/><Relationship Id="ext" TargetMode="External" Target="https://example.org/file"/></Relationships>'),
    'word/media/a.png':new Uint8Array([1,2,3])
  })
  const r=newReport(),{tables,images,doc}=wordDocument(readArchive(data),'p.docx',r)
  assert.equal(tables[0].rows[0][0],'3.14159')
  assert.equal(doc.lines[0].text,'如图1所示。')
  assert.equal(doc.lines[1].caption,true)
  assert.deepEqual(doc.lines[1].embeds,[0])
  assert.equal(images.length,1)
  assert.equal(r.warnings.length,1)
})
test('reject DTD and skip linked or unsupported Office content',()=>{
  const bad=new Map([['word/document.xml',strToU8('<!DOCTYPE document><document/>')]])
  assert.throws(()=>wordDocument(bad,'p.docx',newReport()),/DTD/)
})
