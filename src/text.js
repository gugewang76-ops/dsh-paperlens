import {add,warn,clip,fmt,normalized,labelKey,figureId,rootFig} from './model.js'

const numberToken=String.raw`[Ss]?\d{1,4}(?:\s*\([A-Za-z]\)|[a-zA-Z](?![A-Za-z]))?`
const marker='(?:附图|补充图|图|\\b(?:supplementary\\s+)?fig(?:ure)?s?\\.?)'
const tokenPattern=new RegExp('('+marker+')\\s*('+numberToken+')','giu')
const tailPattern=new RegExp('^\\s*(,|、|和|与|及|至|[-~—]|and\\b|to\\b)\\s*('+numberToken+'|[a-z](?![a-z]))','i')

export function references(input){
  const s=normalized(input),found=new Set()
  for(const m of s.matchAll(tokenPattern)){
    const supplemental=/附|补充|supplementary/i.test(m[1])
    let a=figureId(m[2])
    if(supplemental&&a&&!a.startsWith('S'))a='S'+a
    if(!a)continue
    found.add(a)
    let rest=s.slice(m.index+m[0].length)
    for(let count=0;count<25;count++){
      const item=tailPattern.exec(rest)
      if(!item)break
      const letter=/^[A-Za-z]$/.test(item[2])
      if(letter&&!/[A-Z]$/.test(a))break
      let b=letter?rootFig(a)+item[2].toUpperCase():figureId(item[2])
      if(!b)break
      if(supplemental&&!b.startsWith('S'))b='S'+b
      if(/^[-~—至]|^to$/i.test(item[1])){
        if(rootFig(a)===rootFig(b)&&/[A-Z]$/.test(a)&&/[A-Z]$/.test(b)){
          for(let i=a.charCodeAt(a.length-1)+1;i<b.charCodeAt(b.length-1);i++)found.add(rootFig(a)+String.fromCharCode(i))
        }else if(/^\d+$/.test(a)&&/^\d+$/.test(b)&&Number(b)-Number(a)<=20){
          for(let i=Number(a)+1;i<Number(b);i++)found.add(String(i))
        }
      }
      found.add(b);a=b;rest=rest.slice(item[0].length)
    }
  }
  return [...found]
}
function caption(line,style){
  const s=normalized(line).replace(/^[#>*\s]+/,'').replace(/[*_]+/g,'')
  const m=new RegExp('^('+marker+')\\s*('+numberToken+')(?=$|[.:、\\s|])','i').exec(s)
  if(!m)return ''
  const following=s.slice(m[0].length).trim()
  if(!style&&/^(?:中|所示|显示|表明|展示|可见|提示|说明|比较|结果显示|shows?\b|illustrates?\b|demonstrates?\b|suggests?\b|indicates?\b|presents?\b)/i.test(following))return ''
  return references(m[0])[0]||''
}
const positive=/高于|大于|多于|升高|增高|上升|上调|增加|增强|提高|促进|较高|更高|\b(?:greater|higher|larger|more|up-?regulated|elevated|increas(?:e|es|ed))\b/i
const negative=/低于|小于|少于|降低|下降|下调|减少|减弱|下跌|抑制|较低|更低|\b(?:lower|smaller|less|reduced|down-?regulated|decreas(?:e|es|ed))\b/i
function direction(t){
  if(/未(?:见|发现|明显|显著)?(?:升高|降低|增加|减少|上调|下调|提高|下降)|无(?:显著|明显)?(?:性)?差异|不(?:高于|低于|大于|小于|显著|变|同程度)|没有|并非|\b(?:not|no|unchanged|neither|without|similar|nonsignificant)\b/i.test(t))return 0
  return Number(positive.test(t))-Number(negative.test(t))
}
function labelsKnown(r){
  const labels=new Set(['对照组','处理组','实验组','试验组','干预组','药物组','给药组','模型组','治疗组','空白组','正常组','control','treatment','treated','placebo','drug','vehicle','case'])
  for(const set of r.groups) for(const g of set.groups)if(g.label.length<=60&&labels.size<160)labels.add(g.label)
  return [...labels].sort((a,b)=>b.length-a.length)
}
const rxEsc=s=>s.replace(/[.*+?^$()|[\]\\]/g,'\\$&')
function markersIn(text,labels){
  const names=[]
  const tokens=new RegExp(labels.filter(x=>x.length>1&&!/^\d+$/.test(x)).map(x=>/^[a-z0-9 ]+$/i.test(x)?'\\b'+rxEsc(x)+'\\b':rxEsc(x)).join('|')+'|[A-Z0-9]{1,5}组|\\bgroup\\s+[a-zA-Z0-9]\\b','gi')
  for(const m of text.matchAll(tokens))names.push({label:m[0],at:m.index})
  return names
}
export function parseClaim(text,labels=labelsKnown({groups:[]})){
  const s=normalized(text), sign=direction(s)
  if(!sign)return null
  const names=markersIn(s,labels)
  const fallback={a:'',b:'',sign}
  if(names.length!==2)return fallback
  const [x,y]=names
  if(labelKey(x.label)===labelKey(y.label))return fallback
  const pre=s.slice(0,x.at),mid=s.slice(x.at+x.label.length,y.at),after=s.slice(y.at+y.label.length)
  const compareFirst=/(与|和|相对(?:于)?|相比(?:于)?|较|compared (?:to|with)|relative to|versus|vs\.?)\s*$/i.test(pre)
  const inOrder=/(?:高于|低于|大于|小于|多于|少于|相比|相对|较|比|对比|than|compared (?:to|with)|relative to|versus|vs\.?)/i.test(mid)
  if(compareFirst&&/(?:相比|比较|,|，)/i.test(mid)||compareFirst&&direction(after)===sign)return {a:y.label,b:x.label,sign}
  if(inOrder)return {a:x.label,b:y.label,sign}
  return fallback
}
function labelMatch(a,b){
  const tidy=s=>labelKey(s).replace(/^group|group$|组$/g,'')
  return !!a&&!!b&&tidy(a)===tidy(b)
}
function findGroup(set,who){const matches=set.groups.filter(g=>labelMatch(g.label,who));return matches.length===1?matches[0]:undefined}
function splitSentences(line){
  return normalized(line).split(/(?<=[。！？!?；;])|(?<!\bFig)(?<!\bFigs)(?<=\.)\s+(?=[A-Z\u4e00-\u9fa5])/iu).map(x=>x.trim()).filter(Boolean)
}
function statistics(r,s,where) {
  const tests=[...s.matchAll(/(?:^|[^a-z])(?:p(?:[- ]?value|值)?|P)\s*(<=|>=|[=<>≤≥])\s*(-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?)/gi)]
  for(const m of tests){
    const p=Number(m[2]),op=m[1]
    if(p<0||p>1||p===0&&['=','<','≤'].includes(op)) {
      add(r,'quality','p-range',p===0?'info':'high',p===0?'P 值写成零':'P 值超出范围',[where],clip(s,250),'核对统计软件原始输出与显示精度。')
      continue
    }
    const nonsig=/(无(?:统计学|显著性?)差异|差异无统计学意义|无统计学意义|不显著|未达(?:到)?显著|无显著|未见显著|not (?:statistically )?significant|non-?significant|no significant)/i.test(s)
    const sig=!nonsig&&/(有统计学意义|显著|statistically significant|\bsignificant(?:ly)?\b)/i.test(s)
    const alpha=r.options.alpha||.05
    const below=op==='<'?p<=alpha:['=','≤','<='].includes(op)&&p<alpha
    const above=['=','>','≥','>='].includes(op)&&p>=alpha
    if(tests.length===1&&(sig&&above||nonsig&&below))add(r,'quality','p-significance','medium','显著性措辞与 P 值可能不符',[where],
      clip(s,210)+'（当前按 α = '+alpha+'、P < α 提示。）','核对预设阈值、检验对象、舍入和多重比较校正。')
  }
  for(const m of s.matchAll(/(\d+)\s*\/\s*(\d+)\s*[(（]\s*(\d+(?:\.\d+)?)\s*%/g)){
    const a=Number(m[1]),b=Number(m[2]),given=Number(m[3]),digits=m[3].split('.')[1]?.length||0
    if(b>0&&a<=b&&Math.abs(100*a/b-given)>.50001*10**(-digits))
      add(r,'quality','proportion','high','分子、分母与百分比不符',[where],m[0]+'），按给定计数重算约为 '+fmt(100*a/b,6)+'%。','核实分母、排除病例与百分比的计算口径。')
  }
}

function compareData(r,claim,sets) {
  const candidates=[]
  for(const set of sets){
    if(set.fig!==claim.fig)continue
    const a=findGroup(set,claim.a),b=findGroup(set,claim.b)
    if(!a||!b||a===b)continue
    candidates.push({set,a,b})
  }
  const named=candidates.filter(({set})=>set.metric&&labelKey(claim.sentence).includes(labelKey(set.metric)))
  const usable=named.length?named:candidates
  if(usable.length!==1)return
  const {set,a,b}=usable[0]
  const diff=a.mean-b.mean
  const sign=Math.abs(diff)<=1e-12*Math.max(Math.abs(a.mean),Math.abs(b.mean))?0:Math.sign(diff)
  const detail='图 '+claim.fig+'，'+(set.metric?set.metric+'，':'')+a.label+'均值 '+fmt(a.mean,7)+'（n='+a.n+'），'+b.label+'均值 '+fmt(b.mean,7)+'（n='+b.n+'）。'
  const text=(claim.caption?'图注':'正文')+'写作“'+clip(claim.sentence,190)+'”。'
  const locations=[claim.where,...a.locations.slice(0,2),...b.locations.slice(0,2)]
  claim.verification=sign===0?'相等':claim.sign===sign?'同向':'反向'
  claim.observation=detail
  r.stats.checked++
  r.checks.push({type:'表格均值',fig:claim.fig,where:claim.where,locations,text,detail,result:claim.verification})
  if(claim.sign!==sign) add(r,'text','direction-data',sign?'high':'medium',sign?'结论方向与表格均值相反':'正文方向与相同均值不符',
    locations,text+detail,'核对组名、图号和绘图数据。仅以非缺失数字的算术均值比较，不能替代统计检验或校正模型。',{fig:claim.fig})
}
function compareWords(r,claim,other){
  let opposite=false
  if(claim.a&&other.a){
    if(labelMatch(claim.a,other.a)&&labelMatch(claim.b,other.b)) opposite=claim.sign!==other.sign
    else if(labelMatch(claim.b,other.a)&&labelMatch(claim.a,other.b)) opposite=claim.sign===other.sign
  }else if(!claim.a&&!other.a){
    const common=[...claim.sentence.matchAll(/[a-zA-Z]{2,}[-]?[0-9]*|[\u4e00-\u9fa5]{2,}/g)].map(m=>m[0]).filter(a=>!/^(?:fig|figure|the|and|were|was|group|than|in|of|for|图中|显著|明显|结果)$/i.test(a))
    opposite=common.some(a=>other.sentence.includes(a))&&claim.sign!==other.sign
  }
  if(opposite)add(r,'text','direction-caption','medium','正文和图注中的变化方向可能相反',[claim.where,other.where],
    '图 '+claim.fig+'。正文“'+clip(claim.sentence,130)+'”。图注“'+clip(other.sentence,130)+'”。','核对比较对象、指标和时间点。这里只比较文字，未从图像推断组名。',{fig:claim.fig})
}
export function inspectDocuments(r,documents){
  r.stats.documents=documents.length
  const labels=labelsKnown(r)
  for(const doc of documents){
    const refs=[],captions=[],stated=[]
    let lastFig='',skip=false
    for(const line of doc.lines){
      const text=line.text.trim()
      if(!text)continue
      if(/^(?:references|参考文献|bibliography)$/i.test(text)) {skip=true;continue}
      const fig=caption(text,line.caption)
      if(fig)skip=false
      if(skip)continue
      const where=line.where,seen=references(text)
      if(fig){
        lastFig=fig
        const cap={fig,where,text:clip(text,450),source:doc.name}
        captions.push(cap);r.figures.push(cap)
        if(line.imageIds?.length)for(const id of line.imageIds)if(r.images[id]&&!r.images[id].fig)r.images[id].fig=fig
      }
      if(/^\([a-z]\)/i.test(normalized(text))&&lastFig&&line.caption) lastFig=rootFig(lastFig)+normalized(text)[1].toUpperCase()
      const sentences=splitSentences(text)
      for(const s of sentences){
        if(s.length>5000){warn(r,where,'单句过长，未作语义比对。建议分段。');continue}
        if(r.stats.statements>=40000){warn(r,doc.name,'已到 4 万句处理上限，后续语句未核查。');break}
        r.stats.statements++
        statistics(r,s,where)
        const all=references(s)
        const anchor=fig||line.caption&&lastFig||''
        if(!anchor)for(const ref of all){
          const item={fig:ref,where,text:clip(s,260),source:doc.name}
          refs.push(item);r.references.push(item)
        }
        if(!anchor&&all.length!==1)continue
        if(anchor&&seen.length>1)continue
        const claim=parseClaim(s,labels)
        if(!claim)continue
        const item={...claim,fig:anchor||all[0],where,source:doc.name,sentence:clip(s,360),caption:!!anchor,verification:'未找到唯一的分组数据'}
        r.claims.push(item);stated.push(item)
        if(claim.a&&claim.b)compareData(r,item,r.groups)
      }
    }
    const catalog=new Map(),byRoot=new Map()
    for(const item of captions){
      const orig=catalog.get(item.fig)
      if(orig)add(r,'text','duplicate-caption','medium','图 '+item.fig+' 有多处图注',[orig.where,item.where],
        '首处“'+clip(orig.text,95)+'”。另一处“'+clip(item.text,95)+'”。','核对是否为同一幅图、分栏、续图或重复编号。',{fig:item.fig})
      catalog.set(item.fig,item)
      const base=rootFig(item.fig)
      if(!byRoot.has(base))byRoot.set(base,[])
      byRoot.get(base).push(item)
    }
    const cited=new Set(refs.map(ref=>rootFig(ref.fig)))
    const extra=new Set([...r.images,...r.groups].filter(x=>x.fig).map(x=>x.fig))
    const extraRoots=new Set([...extra].map(rootFig))
    const missed=new Set()
    for(const ref of refs){
      const base=rootFig(ref.fig),known=byRoot.get(base)
      if(catalog.has(ref.fig)||known&&ref.fig===base)ref.link='找到图注'
      else if(extra.has(ref.fig))ref.link='仅找到图片或表格'
      else if(known){
        const panels=known.flatMap(cap=>[...cap.text.matchAll(/[（(]([A-Za-z])[）)]/g)].map(m=>m[1].toUpperCase()))
        ref.link='仅匹配主图号'
        if(!catalog.has(base)||panels.length>=2&&!panels.includes(ref.fig.at(-1))){
          ref.link='分图待核对'
          if(!missed.has(ref.fig))add(r,'text','panel-missing','medium','未找到分图 '+ref.fig,[ref.where,known[0].where],
            '正文“'+clip(ref.text,170)+'”。相应图注未明确列出此分图。','确认 A、B 等分图字母和图注范围。',{fig:ref.fig})
        }else if(panels.includes(ref.fig.at(-1)))ref.link='找到分图标记'
      }else if(extraRoots.has(base))ref.link='仅找到主图或表格'
      else{
        ref.link='未匹配'
        if(!missed.has(ref.fig))add(r,'text','missing-figure',captions.length?'high':'medium','未找到图 '+ref.fig+' 的对应材料',[ref.where],
          '正文“'+clip(ref.text,175)+'”。本稿图注、可识别的图片名和关联表中未匹配此编号。','检查编号是否写错，或补交独立图注和补充材料。',{fig:ref.fig})
      }
      if(ref.link==='未匹配'||ref.link==='分图待核对')missed.add(ref.fig)
    }
    for(const [base,caps] of byRoot)if(!cited.has(base)&&refs.length)add(r,'text','orphan-figure','info','图 '+base+' 暂未在正文找到引用',[caps[0].where],
      clip(caps[0].text,180),'检查全文、分图标记和补充材料。',{fig:base})
    const numbers=[...byRoot.keys()].filter(x=>/^\d+$/.test(x)).map(Number).sort((a,b)=>a-b)
    for(let i=1;i<numbers.length;i++)if(numbers[i]>numbers[i-1]+1){
      add(r,'text','figure-gap','info','图注编号不连续',[byRoot.get(String(numbers[i-1]))[0].where,byRoot.get(String(numbers[i]))[0].where],
        '识别到图 '+numbers[i-1]+' 之后为图 '+numbers[i]+'。','请确认缺号或识别遗漏。')
    }
    const capClaims=stated.filter(c=>c.caption)
    for(const claim of stated)if(!claim.caption)for(const other of capClaims)if(other.fig===claim.fig)compareWords(r,claim,other)
    if(!refs.length&&!captions.length)warn(r,doc.name,'未识别“图 1”或“Fig. 1”等图号，图文关系未建立。')
  }
}

// Compare two points chosen by the author on one common value axis.
// Coordinates are normalized to the displayed image, not laboratory values.
export function verifyMarks(claim,points,axis='up',reversed=false,pixels=1000){
  if(!claim||points.length!==2)throw new Error('请选择一个有方向的表述并依次标记两个点。')
  const horizontal=axis==='right'
  const delta=(horizontal?points[0][0]-points[1][0]:points[1][1]-points[0][1])*(reversed?-1:1)
  const difference=delta*pixels
  const sign=Math.abs(difference)<=2?0:Math.sign(difference)
  return {result:sign===0?'过于接近':sign===claim.sign?'同向':'反向',difference,axis,reversed,points:points.map(p=>[...p])}
}
