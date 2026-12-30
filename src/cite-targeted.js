// Low-certainty diagnostics. These functions cannot emit "conflict".
// Check a named discrepancy, point at the sentence, and state the exact gap.
import {plain,words} from './cite-bind.js'
const ask=(kind,reason,ask)=>({kind,opposed:true,reason,ask})
const survey=/\b(?:objective|methods?|designed to|assess\w* whether|whether|hypothes\w*|we (?:examined|tested|assessed|investigated|explored|analyzed)|to test|aimed)\b/
const up=/^(?:increas|rais|higher|elevat|greater|more|rise|risen|rose|improv|enhanc|promot)/
const sign=/\b(higher|greater|lower|rise[sn]?|rose|risen|increas(?:es?|ed|ing)|raise[sd]?|decreas(?:es?|ed|ing)|reduce[sd]?|declin(?:ed|e|es)|fall(?:en|s)?|dropped|fell|lowered|elevated)\b/
const lacks=/\b(?:no|not|without|none|unlikely|didn['’]t)\b/
function event(state,e,t){
  const q=state.q
  if(/\b(?:protect\w*|prevents?|averts?)\b/.test(q)&&/\b(?:no (?:detectable |observable |measurable |significant )?(?:effect|difference|benefit|association|protection) (?:was (?:found|seen|observed|detected)|of|for|with))\b/.test(t)){
    const m=/^([a-z\d-]{5,}) (?:protect(?:s|ed)? (?:against|from)|prevents?|averts?) (.+?)\.?$/.exec(q)
    if(!m||!words(t).includes(words(m[1])[0])||/\b(?:except|other than|notably|but|not associated with)\b/.test(t))return
    const noun=m[2].replace(/^(?:acute |the )/,'')
    if(noun.length<6)return
    const reported=t.includes(noun)
    const heading=state.ix.rows.some(x=>x.ordinal<=e.ordinal&&x.ordinal>=e.ordinal-4&&/^(?:main |primary |prespecified )?outcomes?(?: measures?)?\b/i.test(x.text)&&plain(x.text).includes(noun))
    if(!reported&&!heading)return
    return ask('null','文稿断言有保护作用，原文在相应对象中未观察到作用',reported?'请区分未发现效果与已经证明无效':'该句的结局需回看主要结局定义。未观察到效果不能证明完全无效')
  }
  // Look for the same named endpoint modified by two directions. A risk
  // is not interchangeable with an absolute event count.
  const a=/\b(?:incidence|mortality|prevalence|recurrence|survival|admission|morbidity|response|infection|relapse|recovery|success|failure)\b/.exec(q)
  const d=sign.exec(q)
  if(!a||!d||lacks.test(q))return
  const b=/\b(incidence|mortality|prevalence|recurrence|survival|admission|morbidity|response|infection|relapse|recovery|success|failure)(?: and (incidence|mortality|prevalence|recurrence|survival|admission|morbidity|response|infection|relapse|recovery|success|failure))? (?:rates? )?(?:has |have |was |were |had )?(?:significantly )?(increased|decreased|declined|risen|rose|fallen|fell|dropped|higher|lower)\b/.exec(t)
  if(!b||a[0]!==b[1]&&a[0]!==b[2]||up.test(d[0])===up.test(b[3])||lacks.test(t))return
  const endpoint=/\b(?:incidence|mortality|prevalence|recurrence|survival|response) (?:rates? )?(?:of|from|for) ((?:[\w-]+ ){0,3}?[\w-]+?)(?= (?:have|has|are|is|was|were|increased|decreased|increases|decreases|fell|rose)\b)/.exec(q)?.[1]
  if(!endpoint||endpoint.length<5||!state.candidates.some(x=>plain(x.quote).includes(endpoint)))return
  if(!t.includes(endpoint)&&(!b[2]||!/\b(?:due to|because|causes?|effects?|owing to|caused by)\b/.test(q)))return
  return ask('trend','同一类指标的升降相反（文稿 '+d[0]+'，原文 '+b[3]+'）','原文同时报告不同结局，需对照人群和趋势。不能将一项的归因转给另一项')
}
function multiple(state,t){
  const {q}=state
  if(!/\b(?:risk|incidence|likelihood|odds)\b/.test(q)||!/\b(?:simultaneous\w*|combined|together|joint\w*|combination of)\b/.test(t))return
  const a=/\b(reduces?|decreases?|increases?|raises?|lower|higher) (?:the )?(?:risk|incidence|likelihood|odds) of (?:having )?([a-z-]{5,})/.exec(q)
  const b=/\b(increased|decreased|higher|lower|reduced) (?:risk|incidence|likelihood|odds) of (?:having )?([a-z-]{5,})/.exec(t)
  if(!a||!b||a[2]!==b[2]||up.test(a[1])===up.test(b[1])||lacks.test(t.slice(0,b.index)))return
  const xs=words(q.slice(0,a.index)).filter(x=>!['high','low','elevated','small','large','presence'].includes(x))
  if(xs.length!==1||!words(t.slice(0,b.index)).includes(xs[0])||!/\band\b/.test(t.slice(0,b.index)))return
  if(/\bhigh\b/.test(q)&&!/\b(?:elevated|high|raised)\b/.test(t)||/\blow\b/.test(q)&&!/\b(?:reduced|low|lowered)\b/.test(t))return
  return ask('joint','文稿的单项指标和原文的联合指标给出不同风险方向','请寻找单独效应，不能据联合结果判定单项结论')
}
function variation(q,t){
  const a=/\b(?:does|do|did) not vary(?: appreciably| greatly| significantly)? (?:across|between|among)\b/.exec(q)
  if(!a||!/\b(?:variation[s]?|variability|varies|vary|heterogene\w*)\b/.test(t)||lacks.test(t)||!/\b(?:cell-to-cell|individual-to-individual|between|among|across|person-to-person|subject-to-subject)\b/.test(t))return
  const term=q.slice(0,a.index).trim()
  if(term.length<6||!t.includes(term)||!/\b(?:stochastic|randomness|considerable|marked|large|substantial|strong|significant)\b/.test(t))return
  return ask('variability','文稿否认明显差异，原文明确提到变异','请核对比较对象和变异幅度，存在变异不等于差异显著')
}
function marker(q,t){
  if(!/\b(?:promot\w*|enhanc\w*|suppress\w*)\b/.test(q)||!/\b(?:tumor|cancer)\b/.test(q))return
  const a=/\b(?:tumor|cancer)[ -](promot\w*|suppress\w*|enhanc\w*)/.exec(q)
  const b=/\b(?:tumor|cancer)[ -](promot\w*|suppress\w*|enhanc\w*)/.exec(t)
  if(!a||!b||up.test(a[1])===up.test(b[1])||lacks.test(t))return
  const id=words(q).find(x=>/\d/.test(x)&&x.length>=3)
  if(!id||!words(t).includes(id)||!t.slice(Math.max(0,b.index-58),b.index+58).includes(id))return
  return ask('roleName','同一标识附近出现相反的促进和抑制角色','请确认亚型、表达状态，并区分作者的预测与直接观察')
}
export function targeted(state,e,t){
  if(!e.shared.length||survey.test(t)||/method|introduction|background|discussion|引言|讨论|方法/i.test(e.section)||e.caveats.some(x=>/适用范围不同|研究目的|作用范围可能|原文涉及多类对象/.test(x)))return
  const q=state.q
  if(/\b(?:capacity|ability|function|activity)\b/.test(q)&&/\b(?:increase|decrease) in\b/.test(t)&&/\b(?:lower|higher|greater|less)\b/.test(q)&&!/\b(?:capacity|ability|function|activity)\b/.test(t)&&
    e.shared.length>=3&&e.coverage>=.7&&e.missing.some(x=>/^(?:capacity|ability|function|activity)$/.test(x))){
    return ask('amount','文稿比较功能或能力，原文该处的增减修饰的是对象数量','请查同一分组的功能读数，数量变化不能直接证明能力有差异')
  }
  if(/\b(?:had|has|have) no (?:impact|effect)\b/.test(q)&&/\b(?:anticipated|projected|predicted|expected|estimated) to (?:reduce|lower|raise|increase|decrease)\b/.test(t)&&e.shared.length>=2&&e.coverage>=.32&&/[%\d]/.test(t)){
    return ask('forecast','文稿断言无效，原文报告模型或假设条件下的预期变化','先分清预测和实际观察，再核对人群、场景和结局')
  }
  return event(state,e,t)||multiple(state,t)||variation(state.q,t)||marker(state.q,t)
}
