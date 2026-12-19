import Papa from 'papaparse'
import {sane, LIMIT, warn} from './model.js'

export function decode(bytes){
  const enc=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8'
  try{return new TextDecoder(enc,{fatal:true}).decode(bytes)}
  catch{return new TextDecoder('gb18030',{fatal:true}).decode(bytes)}
}
export function parseDelimited(text,name,r,sep=''){
  const rows=[],errors=new Set()
  let used=0
  const meta=/^sep=([;,\t|])\r?\n/i.exec(text)
  if(meta){text=text.slice(meta[0].length);sep=meta[1];rows.push([])}
  Papa.parse(text,{
    delimiter:sep,delimitersToGuess:[',','\t',';','|'],skipEmptyLines:false,fastMode:false,
    step(result,parser){
      const row=result.data
      if(++used>LIMIT.rows||row.length>LIMIT.cols){parser.abort();throw new Error('表格超过行列上限，请拆分。')}
      for(const err of result.errors) if(err.code!=='UndetectableDelimiter')errors.add(err.code)
      rows.push(row)
    }
  })
  if(rows.at(-1)?.length===1&&rows.at(-1)[0]==='')rows.pop()
  if(errors.size)warn(r,name,'表格存在分隔或引号问题，请检查行列定位。'+[...errors].join('、'))
  if(rows.length>2&&rows.filter(x=>x.some(Boolean)).some(x=>x.length!==rows[0]?.length)&&!meta)warn(r,name,'部分记录列数不同，已按原始列位置读取。')
  return {name,rows}
}
export function plainFile(bytes,name,r,ext){
  sane(bytes.length<=LIMIT.xml,'文本文件过大。请拆分后重试。')
  const text=decode(bytes)
  sane(!text.includes('\0'),'文本中包含不可解析的二进制片段。')
  const delimited=['csv','tsv'].includes(ext)
  if(delimited)return {tables:[parseDelimited(text,name,r,ext==='tsv'?'\t':'')]}
  const rows=text.split(/\r\n?|\n/)
  const sample=rows.filter(x=>x.trim()).slice(0,10)
  if(ext==='txt'&&sample.length>=2){
    const sep=['\t',',',';','|'].find(s=>sample.every(l=>l.includes(s))&&sample.filter(l=>/\d/.test(l)).length>=sample.length/2)
    if(sep)return {tables:[parseDelimited(text,name,r,sep)]}
    if(sample.every(l=>/^[+-.0-9eE%\s]+$/.test(l)&&/\d/.test(l)))return {tables:[{name,rows:rows.map(x=>x.trim().split(/\s+/))}]}
  }
  sane(text.length<=LIMIT.textLength,'正文过长，建议分章节检查。')
  const lines=[],tables=[]
  for(let i=0;i<rows.length;i++){
    const row=rows[i].trim()
    if(!row)continue
    if(row.includes('|')&&/^\s*\|?\s*:?-{3,}:?\s*\|/.test(rows[i+1]||'')){
      const split=s=>s.trim().replace(/^\||\|$/g,'').split('|').map(x=>x.trim())
      const data=[split(row)],start=i
      i+=1
      while(rows[i+1]?.includes('|'))data.push(split(rows[++i]))
      tables.push({name:name+' › 第 '+(start+1)+' 行表格',rows:data})
    }else lines.push({text:row,where:name+' · 第 '+(i+1)+' 行'})
  }
  if(!lines.length&&!tables.length)warn(r,name,'空文本。')
  return {tables,doc:lines.length?{name,lines}:null}
}
