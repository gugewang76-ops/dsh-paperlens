import {tidy,fold,key,parseEntry,numberOf,doiList,surname,activeId,cap} from './cite-core.js'
import {sane,LIMIT} from './model.js'
export const refHead=/^(?:[\d.\s#一二三四五六七八九十、-]*)(?:references?(?:\s+(?:cited|and notes))?|bibliography|works cited|literature cited|参考文献(?:列表)?|主要参考文献|引用文献)\s*[:：.。]?$/i
const endHead=/^(?:appendi[xces]+(?:\s+\w)?|author contributions?|supplementary (?:materials?|information)|acknowledg[e]?ments?|附录|致谢|作者贡献|补充材料|利益冲突|funding|conflicts? of interest|figure legends?)\s*[:：]?$/i
const sectionHead=/^(?:[\d.#\s]*)(abstract|introduction|background|results?|(?:materials? and )?methods?|discussion|conclusions?|摘要|前言|引言|背景|结果|结论|方法|讨论|材料与方法)(?:$|[:：]\s*)/i
const yr=/(?:18|19|20)\d\d[a-z]?/i
export function textBlocks(text,name='粘贴内容'){
  sane(typeof text==='string'&&text.length<=LIMIT.textLength,'每份文字上限为 '+LIMIT.textLength+' 字，请分批检查。')
  return text.replace(/^\uFEFF/,'').split(/\r\n?|\n/).map((s,i)=>({text:tidy(s),where:name+' · 行 '+(i+1),line:i+1})).filter(x=>x.text)
}
// Preserve offsets. Every displayed quote will be sliced from the indexed paragraph.
export function sentences(text){
  const out=[]
  let start=0
  function take(end){
    let i=start,j=end
    while(i<j&&/\s/.test(text[i]))i++
    while(j>i&&/\s/.test(text[j-1]))j--
    if(j>i)out.push({text:text.slice(i,j),from:i,to:j})
    start=end
  }
  for(let i=0;i<text.length;i++){
    const c=text[i]
    if(!/[。！？!?.]/.test(c)&&i-start<1450)continue
    if(c==='.'&&i-start<1450){
      if(/[\dA-Za-z]/.test(text[i+1]||'')||/(?:\bet al|\be\.g|\bi\.e|\bvs|\bfigs?|\bdr|\bmr|\bprof|\bno|\bapprox|\b[a-z])\.$/i.test(text.slice(Math.max(start,i-12),i+1)))continue
    }
    while(i+1<text.length&&/[”’"’。!？?]/.test(text[i+1]))i++
    // Numeric markers after punctuation belong to the preceding sentence.
    const trailing=/^(?:[ \t]*(?:\[\d[\d ,，、–—;-]{0,56}\]|⟦[\d ,，、–—;-]{1,60}⟧|[⁰¹²³⁴⁵⁶⁷⁸⁹]+))+/u.exec(text.slice(i+1,i+150))
    if(trailing)i+=trailing[0].length
    take(i+1)
  }
  take(text.length)
  return out
}
function cleanBib(blocks,issues){
  const pieces=[]
  const numbered=blocks.some(b=>numberOf(b.text))
  for(const b of blocks){
    if(refHead.test(b.text)||!b.text)continue
    if(endHead.test(b.text))break
    const n=numberOf(b.text),prev=pieces.at(-1)
    const begins=/^(?:[A-ZÀ-Ž][\p{L}'’-]+(?:,|\s+[A-Z])|[\p{Script=Han}]{2,5}[，,。])|^(?:doi\s*:|10\.\d{4,9}\/)\S+$/u.test(b.text)
    const continuation=!n&&prev&&((numbered&&!begins)||(!begins&&(!yr.test(prev.text)||!/[。.]\s*$/.test(prev.text))&&!!b.page)||(/^(?:https?:\/\/(?:dx\.)?doi\.org|doi\s*:|pmid\s*:)/i.test(b.text)&&!doiList(prev.text).length))
    if(continuation&&prev.text.length+b.text.length<4200)prev.text=tidy(prev.text+' '+b.text)
    else pieces.push({...b})
    sane(pieces.length<=600,'本次识别到超过 600 条参考文献。请检查分段或分批导入。')
  }
  return pieces.map((b,i)=>{
    if(b.text.length>4200)issues.push({type:'解析',refId:'R'+(i+1),message:'单条书目过长，已限读前 4200 字，请检查换行。'})
    return {...parseEntry(b.text.slice(0,4200),i,b.where),italic:b.italic,styleKnown:b.styleKnown}
  })
}
function numKeys(value){
  const s=fold(value).replace(/[；;、]/g,',').replace(/\s/g,'')
  const vals=[]
  for(const p of s.split(',')){
    const m=/^([1-9]\d{0,3})(?:-([1-9]\d{0,3}))?$/.exec(p)
    if(!m)return null
    const a=+m[1],b=+m[2]||a
    if(b<a||b-a>120)return null
    for(let j=a;j<=b;j++)vals.push({number:j})
  }
  return vals
}
const supers='⁰¹²³⁴⁵⁶⁷⁸⁹'
function markers(sentence,byNum,byAuthor,issues,where,style){
  const ms=[]
  const push=(i,end,format,keys)=>{
    if(!keys?.length)return
    ms.push({i,end,format,raw:sentence.slice(i,end),keys})
  }
  // Do not treat measured intervals, table identifiers or powers as citations.
  const nums=/[\[［【(（⟦]\s*[0-9０-９][\s0-9０-９,，;；、\-–—−]{0,150}[\]］】)）⟧]|[⁰¹²³⁴⁵⁶⁷⁸⁹]+(?:[,，–-][⁰¹²³⁴⁵⁶⁷⁸⁹]+)*/gu
  for(const m of sentence.matchAll(nums)){
    const v=m[0],i=m.index,before=sentence.slice(Math.max(0,i-48),i),after=sentence.slice(i+v.length,i+v.length+18)
    const paren=/^[(（]/.test(v),superNum=supers.includes(v[0]),isSup=superNum||v.startsWith('⟦')
    if(/(?:\b(?:ci|iqr|range|interval|figure|fig|table|equation|eq|n|p)|图|表|式|区间|范围|置信区间|四分位|=|±)[\s.:：]*$/i.test(before))continue
    if(isSup&&/(?:\d|cm|mm|km|[A-Z]|[a-z](?<![a-z][a-z]))$/.test(before)&&!/(?:et al\.?|等)$/i.test(before))continue
    const value=superNum?v.split('').map(c=>supers.includes(c)?supers.indexOf(c):c).join(''):v.slice(1,-1)
    if(paren&&(/^\s*(?:18|19|20)\d{2}\s*$/.test(value)||/^\s*(?:mg|ml|days?|h|年|天|例|%)\b/i.test(after)))continue
    // Digits embedded within a single symbol (e.g. AbX(2,5)R) are
    // positions, not references. Require both sides to touch the parentheses
    // and the right side to be a compact symbol, not another word. Keep real
    // Chinese/English citations and square brackets eligible.
    if(paren&&/[a-zA-Z0-9α-ωΑ-Ω]$/.test(before)&&
      /^(?:[A-Zα-ωΑ-Ω][A-Zα-ωΑ-Ω\d₀-₉]*)(?![a-zA-Zα-ωΑ-Ω\d₀-₉])/.test(after)&&
      (/[,，、]/.test(value)||/[a-zA-Zα-ωΑ-Ω\d]+[A-ZΑ-Ω\d][a-zA-Zα-ωΑ-Ω\d]*$/.test(before)))continue
    const keys=numKeys(value)
    if(!keys){
      if(!paren&&/[–—\-−]/.test(value))issues.push({type:'引文',where,message:'数字范围无效或跨度大于 120，未展开 '+cap(v,38)})
      continue
    }
    if(paren&&style!=='parenthesis'&&(!byNum.size||keys.some(n=>!byNum.has(n.number))||/^\s*(?:\d|[(（])/.test(before)&&!before.trim().includes(' ')))continue
    if(paren&&!before.trim()&&!after.trim())continue
    push(i,i+v.length,isSup?'super':paren?'parenthesis':'bracket',keys)
  }
  for(const m of sentence.matchAll(/[(（]([^()（）\n]{1,260})[)）]/gu)){
    if(!yr.test(m[1]))continue
    const keys=[]
    for(let group of m[1].split(/[;；]/)){
      group=group.trim()
      const y=yr.exec(group)
      if(!y)continue
      let author=group.slice(0,y.index).replace(/[，,\s]+$/g,'')
      if(!author&&group===m[1].trim()){
        const start=sentence.slice(Math.max(0,m.index-86),m.index).trim()
        const last=/((?:(?:de|van|von|da|del)\s+)?[A-ZÀ-Ž][\p{L}’'-]+(?:\s+(?:et al\.?|and\s+[\p{L}’'-]+))?|[\p{Script=Han}]{2,6}等?)$/u.exec(start)
        if(last)author=last[1]
        for(const first of byAuthor.keys())if(key(start.replace(/\s*(?:et al\.?|等)$/i,'')).endsWith(first)&&first.length>=2)author=first
      }
      if(!author||/[\d=%]|^(?:in|year|fig|table|图|表|n|p|since|from|between|during|as of)$/i.test(author))continue
      const first=surname(author)
      if(!first||(!byAuthor.has(key(first))&&!/^[A-ZÀ-Ž\p{Script=Han}]/u.test(first)))continue
      for(const year of group.slice(y.index).matchAll(/\b((?:18|19|20)\d{2})([a-z]?)(?!\d)/ig))keys.push({first,year:year[1],suffix:year[2].toLowerCase()})
    }
    push(m.index,m.index+m[0].length,'author',keys)
  }
  return ms.sort((a,b)=>a.i-b.i||b.end-a.end).filter((m,i,a)=>i===0||a[i-1].end<=m.i)
}
const trimPunct=s=>tidy(s).replace(/^[，,;；。:：、. ]+|[，,;；。:：、. ]+$/g,'')
const predicates=/(?:增加|提高|升高|下降|降低|减少|相关|抑制|诱导|促进|显著|改善|恶化|影响|增多|减弱|导致|支持|相关性|更高|更低|无效|变化|差异|延长|缩短|未见|富集|高于|低于|没有|表现|生存|观察|\b(?:increas|decreas|reduc|lower|rais|elevat|improv|worsen|induc|inhibit|associat|caus|correlat|higher|more|fewer|less|prevent|promot(?!ers?\b)|affect|chang|longer|shorter|suppress|significant|differ|found|show|predict|observ|report|is\b|are\b|was\b|were\b))/i
export function atomicClaims(input){
  const bits=trimPunct(input).split(/\s*(?:[；;]|[,，]?\s*(?:但是|而且|然而|但|同时|而(?!且)|并且|且|并(?=未|无|不|显著|降低|增加|提高|减少|促进|抑制))|[,，]?\s*\b(?:but|whereas|while|and|however)\b\s*|[,，](?!\d))\s*/i)
  const out=[]
  for(let bit of bits){
    bit=trimPunct(bit)
    if(!bit)continue
    const prev=out.at(-1)
    // A comma inside a parenthesized coordinate must not start a new assertion.
    const coordinate=prev&&/[(（][\s\d０-９，,、–—−-]{1,150}$/.test(prev)&&/^[\d０-９，,、–—− \-]+[)）]/.test(bit)
    if(prev&&(coordinate||/^(?:the )?(?:change|result|difference|effect|association|this|it|which|these differences)?\s*(?:(?:was|were|is|are|did) )?(?:not |non[- ]?|without |no )(?:reach |statistically )?(?:statistical )?significa|^(?:其|该|此)?(?:差异|改变|变化)?(?:并)?(?:无|未|没有|不)(?:达(?:到)?)?(?:统计学|显著)/i.test(bit)||!predicates.test(prev)||!predicates.test(bit)||bit.length<3||out.length>=6)){
      const i=input.indexOf(prev),j=input.indexOf(bit,i+prev.length)
      out[out.length-1]=i>=0&&j>=0?input.slice(i,j+bit.length):prev+' '+bit
    }else out.push(bit)
  }
  return out.length?out:['']
}
function claimGroups(sentence,ms){
  const groups=[]
  for(const m of ms){
    const prev=groups.at(-1)
    if(prev&&!trimPunct(sentence.slice(prev.end,m.i)).replace(/^(?:和|及|与|and|&|、)$/i,'')){prev.end=m.end;prev.markers.push(m)}
    else groups.push({start:m.i,end:m.end,markers:[m]})
  }
  return groups.map((g,i)=>{
    const before=sentence.slice(groups[i-1]?.end||0,g.start),after=sentence.slice(g.end,groups[i+1]?.start??sentence.length)
    const b=trimPunct(before),a=trimPunct(after)
    const narrative=!b||!predicates.test(b)&&a&&predicates.test(a)&&(!i||b.length<36)
    let raw=narrative?b+' '+a:b
    if(!narrative&&i===groups.length-1&&a&&!/^(?:[，,;；]|但是|然而|而|but |whereas )/i.test(after.trim())&&(!predicates.test(b)||!predicates.test(a)))raw+=' '+a
    raw=raw.replace(/^(?:然而|但是|而|但|与此相反|(?:however|whereas|but|and)\b)[\s,，]*/i,'')
    return {...g,parts:atomicClaims(raw),uncertain:!raw.trim()||!!(groups.length>1&&narrative&&a&&i+1<groups.length)}
  })
}
export function parseManuscript(blocks,bibliography=[],options={}){
  const issues=[],links=[]
  let split=blocks.findIndex(b=>refHead.test(b.text))
  if(split<0&&!bibliography.length){
    const i=blocks.findIndex((b,i)=>numberOf(b.text)===1&&(yr.test(b.text)||activeId(parseEntry(b.text)))&&numberOf(blocks[i+1]?.text||'')===2)
    if(i>=0){split=i;issues.push({type:'解析',message:'未见参考文献标题，已按连续编号划分。请确认分界。'})}
  }
  const bib=bibliography.length?bibliography:split>=0?blocks.slice(split):[]
  const body=split>=0?blocks.slice(0,split):blocks
  const refs=cleanBib(bib,issues).map((r,i)=>{
    const changed=options.entries?.[r.id]
    return changed&&changed!==r.raw?{...parseEntry(changed,i,r.where),oldRaw:r.raw}:r
  })
  if(!refs.length)issues.push({type:'解析',message:'未识别书目。请补充“参考文献”标题，或把文后列表单独粘贴。'})
  const byNum=new Map(),byAuthor=new Map(),byId=new Map(),byTitle=new Map(),encountered=new Set()
  const append=(map,k,r)=>{if(!k)return;if(!map.has(k))map.set(k,[]);map.get(k).push(r)}
  for(const ref of refs){
    append(byNum,ref.number,ref);append(byAuthor,key(ref.first),ref)
    for(const k of ['doi','pmid','pmcid'])if(ref[k])append(byId,k+ref[k],ref)
    if(key(ref.title).length>=12)append(byTitle,key(ref.title),ref)
    if(doiList(ref.raw).length>1)issues.push({refId:ref.id,type:'身份',message:'同一条目出现多个 DOI，请确认是否误合并。'})
    if(/\bdoi\s*[:：]?\s*\S/i.test(ref.raw)&&!ref.doi)issues.push({refId:ref.id,type:'身份',message:'检测到 DOI 标记但编号无法解析。'})
    if(ref.explicit&&ref.number!==refs.indexOf(ref)+1)issues.push({refId:ref.id,type:'编号',message:'编号 '+ref.number+' 与列表位置 '+(refs.indexOf(ref)+1)+' 不一致，请核实跳号或重排。'})
  }
  for(const [name,map] of [['编号',byNum],['标识符',byId],['题名',byTitle]])for(const rows of map.values())if(rows.length>1){
    if(name==='题名'&&rows.every(x=>activeId(x)&&activeId(x)===activeId(rows[0])))continue
    issues.push({type:'重复',refId:rows[0].id,message:name+'重复，涉及第 '+rows.map(r=>refs.indexOf(r)+1).join('、')+' 条。请核对是否为同文不同版本。'})
  }
  let section='',lastNumber=0
  for(const [blockIndex,b] of body.entries()){
    section=sectionHead.exec(b.text)?.[1]||section
    if(!/[[［【(（⟦⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(b.text))continue
    for(const sentence of sentences(b.text)){
      const ms=markers(sentence.text,byNum,byAuthor,issues,b.where,options.style)
      const groups=claimGroups(sentence.text,ms)
      for(const g of groups)for(const marker of g.markers)for(const m of marker.keys){
        const rows=m.number?(byNum.get(m.number)||[]):(byAuthor.get(key(m.first))||[]).filter(x=>x.year===m.year&&(!m.suffix||x.suffix===m.suffix))
        const r=rows.length===1?rows[0]:null
        const label=m.number?'['+m.number+']':m.first+' '+m.year+m.suffix
        if(!r)issues.push({type:'引文',where:b.where,marker:label,offset:sentence.from,message:label+(rows.length?' 匹配多条书目，需要指定。':' 未对应到文后条目。')})
        if(r&&!encountered.has(r.id)){
          if(m.number&&m.number<lastNumber)issues.push({refId:r.id,type:'首引',where:b.where,message:'首次出现的 '+label+' 早于此前编号 '+lastNumber+'，请按期刊的编号规则核对。'})
          if(m.number)lastNumber=Math.max(m.number,lastNumber)
          encountered.add(r.id)
        }
        for(const [partIndex,claim] of g.parts.entries()){
          sane(links.length<3500,'引文与观点组合超过 3500 条，请分章节检查。')
          links.push({id:'C'+(links.length+1),refId:r?.id||'',candidates:rows.map(r=>r.id),label,marker:marker.raw,format:marker.format,where:b.where,page:b.page,blockIndex,section,sentence:sentence.text,offset:sentence.from,markStart:marker.i,markEnd:marker.end,claim,part:partIndex+1,parts:g.parts.length,uncertain:g.uncertain||/^(?:it|this|they|these|that|those|he|she|both|one|which)\b|^(?:其|该|这|这些|上述|它|他们|她们)(?:结果|研究|方法|发现|结论|试验|指标|药物|蛋白|因素|具有|显著|可以)/i.test(claim)||((g.parts.length>1||groups.length>1)&&/^(?:[a-z]*(?:creased|duced|proved|hibited)\b|升高|增加|减少|降低|上调|下调|促进|抑制)/i.test(claim))})
        }
      }
    }
  }
  if(!links.length&&body.length)issues.push({type:'解析',message:'正文中未识别引文标记。请核对上标、引用域或改用可复制文字的原稿。'})
  if(links.length)for(const r of refs)if(!encountered.has(r.id))issues.push({type:'未引用',refId:r.id,message:'正文未定位到第 '+r.number+' 条。请检查图注、补充材料和作者年份歧义。'})
  return {refs,links,issues,bodyCount:body.length}
}
