// Signals for author review only. These detect incompatible frames
// (count vs rate, expression vs inhibition), not evidence of a false claim.
import {plain,words,common} from './cite-bind.js'
const verify=(kind,reason,ask)=>({kind,opposed:true,reason,ask})
const oppose=/\b(?:reduces?|decreas\w*|abolishe[sd]|suppress(?:es|ed)?|prevent(?:ed|s)?|inhibit(?:s|ed)?|lower|reduced)\b/
const raise=/\b(?:increases?|increased|raises?|higher|greater|promotes?|enhances?|increasing|elevates?)\b/
const opposite=(a,b)=>raise.test(a)&&oppose.test(b)||oppose.test(a)&&raise.test(b)
const doubt=/\b(?:may|suggest\w*|possibly|perhaps|might|could|predicted|expected|likely|uncertain|whether|aimed|to (?:assess|evaluate|investigate|study)|we (?:studied|assessed|evaluated|investigated))\b/
const deny=/\b(?:no|not|didn't|neither|without|independent of|never)\b/
function units(state,e,t){
  const {c,q,ix,candidates}=state
  if(!c.values.length||e!==candidates[0]&&e.coverage>.2)return
  if(c.values.some(v=>v.k==='样本量')&&/\b(?:carriers?|people|cases|individuals|persons|population)\b/.test(q)&&/\b(?:prevalence|incidence|frequency)\b.{0,80}\bper (?:million|thousand|hundred|\d)/.test(t)){
    const lead=candidates[0]
    if(!candidates.some(x=>x.checks?.some(w=>w.kind==='样本量'&&w.state==='match'))&&lead.coverage>=.55&&/\b(?:prevalence|incidence)\b/i.test(lead.quote)&&common(plain(lead.quote),t).found.length>=2)
      return verify('denominator','文稿给的是总人数，原文这里报告的是按人口折算的率','核对分母、覆盖地区和时间。不能用样本数或每百万人的数值直接代替总数')
  }
  const d=c.values.find(v=>v.k==='剂量(mg)'&&/^\d+(?:\.\d+)?\s*mg\b/i.test(v.raw))
  if(!d||deny.test(q)||ix.rows.length>160||!/\b(?:protect\w*|prevent\w*|increas\w*|reduc\w*)\b/.test(q)||!/\b(?:no effect|did not|neither|not (?:associated|significantly))\b/.test(t)||e.shared.length<2)return
  const scope=ix.rows.find(x=>x.i<=e.block&&x.i>=e.block-8&&/^(?:interventions?|treatments?|arms?|methods?)\b/i.test(x.text)&&/[\d\s](?:iu|international units?)\b/i.test(x.text))
  if(!scope)return
  const unit=/\b(\d+(?:\.\d+)?)\s*(iu|international units?)\s+(?:of )?([a-z]+ [a-z0-9-]+)/.exec(plain(scope.text))
  if(unit&&+unit[1]===d.value&&t.includes(unit[3])&&!t.includes(d.value+' mg')&&!q.includes('iu ')){
    return verify('scale','文稿的 '+d.raw+' 与原文干预段的 '+unit[1]+' '+unit[2].toUpperCase()+' 数字相同，计量单位不同。结果句也未报告预期作用','先确认是否为同一制剂。不能只看数字相等，也不在此换算单位')
  }
}
function alteration(q,t){
  if(deny.test(q)||doubt.test(t)||deny.test(t))return
  if(/\b(?:inhibitor|deficien\w*|lack\w*|knockout|block\w*|loss|delet\w*|silenc\w*|mutation|mutant|depletion|absen\w*)\b/.test(q))return
  const id=/^([a-z][a-z0-9]*\d[a-z0-9]*)\b/.exec(q)?.[1]
  if(!id||id.length<3||!/\b(?:suppress\w*|inhibit\w*|prevent\w*|reduc\w*|enhanc\w*|promot\w*|increas\w*)\b/.test(q))return
  const endpoint=q.split(/\b(?:suppress\w*|inhibit\w*|prevent\w*|reduc\w*|enhanc\w*|promot\w*|increas\w*)\b/)[1]?.replace(/[. ]+$/,'').trim()
  if(!endpoint||endpoint.split(' ').length<2||!t.includes(endpoint))return
  const changed=['blocking','deficient','depleted','silenced','inhibited','inhibitor','knockout','deficiency'].some(v=>t.includes(id+'-'+v)||t.includes(id+' '+v))
  if(changed&&(oppose.test(q)&&oppose.test(t)||raise.test(q)&&raise.test(t)))
    return verify('intervention','文稿描述对象本身，原文同一指标对应的是该对象受阻或缺失时的结果','请核对施加干预的一方。干预的作用方向不能直接赋给原对象')
}
function modifier(q,t){
  const action=/\b(?:increases?|raises?|reduces?|decreases?)\b/.exec(q)
  if(!action||deny.test(q)||deny.test(t)||doubt.test(t))return
  const object=q.slice(action.index+action[0].length)
  const root=/\b([a-z]{4,})osis\b/.exec(object)?.[1]
  if(!root||!t.includes(root+'otic'))return
  const act=q.slice(0,action.index),first=t.split(/\b(?:along with|whereas|however|but|while)\b|;/)[0]
  if(!opposite(action[0],first)||!first.includes(root+'otic'))return
  const matched=common(act,first).found.filter(x=>x.length>=4)
  if(matched.length<2||!matched.some(x=>/^(?:activation|inhibition|expression|stimulation|induction|depletion)$/.test(x)))return
  return verify('derivative','对象和作用状态相符，但原文报告的相关活性与文稿的变化方向相反','请核实具体测量指标、模型与适用范围，不要将某个活性指标等同于整体结局')
}
function differentOutcome(q,t){
  const a=/\b(?:number|count|frequency) of ([\w-]{5,})/.exec(q)
  if(!a||!/\b(?:risk|odds) of\b/.test(t)||!t.includes(a[1])||!/\b(?:and|or|as well as)\b/.test(t)||!opposite(q,t))return
  const xs=common(q,t).found.filter(x=>x!==a[1]&&x.length>=4)
  if(xs.length<2||deny.test(q)||deny.test(t))return
  return verify('composite','文稿说的是次数，原文把同一现象列入风险或复合结局，方向也不一致','分开核实事件次数、单项发生率和复合风险，不能互相替换')
}
function stability(q,t){
  if(!/\bstabili[sz]ing\b/.test(q)||!/\bless stable than\b/.test(t)||deny.test(t)||doubt.test(t))return
  const refs=q.match(/\b[a-z]\d[a-z0-9]*(?:\.[a-z\d]+)?\b/g)||[]
  const endpoint=/\bstabili[sz]ing (?:[+\d]+ )?([a-z]{6,})/.exec(q)?.[1]?.replace(/s$/,'')
  if(!endpoint||!t.includes(endpoint)||refs.length<2||!refs.every(x=>t.includes(x))||!/\b(?:both|combined|containing|in combination)\b/.test(t))return
  return verify('jointStability','文稿将机制归给稳定性提高，原文在特定组合下报告稳定性更低','请分开核对共同条件和比较对象。这句不能直接说明文稿所述整体机制')
}
const lowLinks=/\b(?:low|lower|lowered|reduced|insufficient|deficient) (?:serum |plasma |blood )?([\da-z][a-z0-9-]{2,}) (?:concentrations?|levels?)\b/
function biomarker(state,t){
  const {q,ix}=state
  const a=/^([a-z]{3,} [a-z\d]) deficiency (?:is unrelated to|is not associated with) ([a-z-]+ [a-z-]+)[.]?$/.exec(q)
  if(!a||!t.includes(a[2])||!/\b(?:lower|higher|low|high|decreased|increased)\b/.test(t))return
  const match=lowLinks.exec(t)
  if(!match||ix.rows.length>160)return
  const bound=ix.rows.some(x=>plain(x.text).includes(a[1]+' ('+match[1]+')'))
  const part=t.split(/\b(?:but not|although|except|whereas)\b/)[0]
  if(!bound||!part.includes(a[2])||!part.includes(match[0])||deny.test(part))return
  return verify('indicator','文稿称无关，原文把较低的检测指标与该结局并列报告','核对检测指标能否代表文稿所说的状态，以及是否适用同一人群。其他结局的否定词不宜套用')
}
// Surface a tightly anchored mismatch without assuming that a missing
// participant, a proxy endpoint, or an abbreviation identifies the claim.
function mechanism(q,t){
  if(deny.test(q)||deny.test(t))return
  const loss=/\b(?:loss of|absence of|lacking|deletion of|depletion of|silencing of)\s+([a-z\d-]{3,})\b/.exec(q)
  if(loss&&/\d/.test(loss[1])&&/\b(?:promote\w*|facilitate\w*|enhanc\w*|accelerate\w*|increase\w*)\b/.test(q)&&
     (t.includes(loss[1]+'-deficient')||t.includes(loss[1]+' knockout'))&&/\b(?:suppressed|slowed|inhibited|prevented|impaired|reduced)\b/.test(t)){
    const overlap=common(q,t).found
    if(overlap.some(x=>x!==loss[1]&&/\d/.test(x)))return verify('loss','相同缺失标识下，文稿描述促进，原文出现抑制或减慢','请核对亚型、名称拼写，以及缺失和使用抑制剂各自对应的结果')
  }
  if(/^(?:blocking|suppressing|inhibiting|preventing|reducing)\b/.test(q)&&/\b(?:suppression|inhibition|blockade|prevention|attenuation) of\b/.test(t)&&
    raise.test(q)&&/\b(?:abolish\w*|eliminat\w*|prevent\w*|attenuat\w*|reduc\w*)\b/.test(t)){
    const endpoint=/\b([a-z]{5,} (?:loss|damage|death|progression|responses?|growth))\b/.exec(q)?.[1]
    if(endpoint&&t.includes(endpoint)&&common(q,t).found.some(x=>/\d/.test(x)))
      return verify('path','同一结果在文稿中被写为增加，原文在相关干预下报告减少或消失','请先确认两句改变的是不是同一个过程，不能用结果相同的术语代替干预条件')
  }
  if(/\b(?:lack|lacking|absence of|deficient)\b/.test(q)&&/\b(?:increased|high|higher|greater) resistance to\b/.test(q)&&
    /\b(?:deficient|knockout|lacking)\b/.test(t)&&/\b(?:severe|lethal|high mortality|fatal|worse)\b/.test(t)){
    const disease=/\b([a-z]{6,})\b\.?$/.exec(q)?.[1]
    if(disease&&t.includes(disease)&&common(q,t).found.length>=3)
      return verify('resistant','文稿称缺失时抵抗力更强，原文在缺失条件下报告严重结局','请核实缺失对象及参照组。单凭严重程度不能确定相对抵抗力')
  }
  if(/\b(?:higher|greater|increased) resistance to\b/.test(q)&&/\b(?:low\w*|reduced|impaired|decreased) (?:\w+ )?responsiveness\b/.test(q)&&
     /\b(?:lower|decreased|diminished|reduced) (?:\w+ )?responsiveness\b/.test(t)&&/\b(?:predispos\w*|susceptib\w*)\b/.test(t)){
    const disease=/\btype ([1-9]) ([a-z]{5,})\b/.exec(q)
    if(disease&&(t.includes(disease[0])||words(t).includes('t'+disease[1]+disease[2][0])))
      return verify('susceptible','相似反应性前提下，文稿称更有抵抗力，原文则提示易感','请核对缩写、人群和反应性指标，原文提出的可能性不能当作确定结论')
  }
  if(loss&&/\b(?:increase\w*|raised|elevated)\b/.test(q)&&/\b(?:reduced|undetectable|decreased)\b/.test(t)&&/(-\/-|deficient|knockout)/.test(t)){
    const item=/\b([a-z]{5,} [a-z]{3,}) (?:levels?|concentrations?|activity)\b/.exec(q)?.[1]
    if(item&&t.replace(/-/g,' ').includes(item+' ')&&/\d/.test(loss[1])&&!t.includes(loss[1]))
      return verify('identifier','同一指标出现相反方向，但两处缺失对象的代号不一致','请查原文对两个代号的定义和取样部位。未确认别名之前不能认定矛盾')
  }
}
function inference(state,t){
  const q=state.q
  if(/\b(?:do|does|did) not (?:make|produce|generate|form|cause|give rise to)\b/.test(q)&&
    /\b(?:alone is not sufficient to|is insufficient to|cannot by itself|cannot alone)\b/.test(t)&&/\b(?:determine|classify|establish|prove|infer|conclude)\b/.test(t)){
    const match=common(q,t)
    if(match.found.length>=2&&match.found.some(k=>k.length>=6))return verify('inference','文稿否定结果本身，原文限制的是能否凭某项观察作出判断','请寻找直接验证该结局的证据，不能把证据不足写成结果不存在')
  }
  if(/\b(?:higher|raises|increased|increases|greater) (?:the )?(?:vulnerability|susceptibility|risk) (?:to|of)\b/.test(q)&&/\b(?:protection against|protective (?:effect|role) (?:against|in)|protects? against)\b/.test(t)){
    const endpoint=q.split(/\b(?:vulnerability|susceptibility|risk) (?:to|of)\b/)[1]?.split(/\bin\b/)[0]?.trim()
    if(!endpoint||common(q,t).found.filter(x=>x.length>=4).length<2||!/\b(?:conclusion|conclusions|suggest\w*|results?|conclude)\b/.test(t))return
    const long=words(endpoint)
    if(long.length<2)return
    const def=state.ix.rows.slice(0,40).some(row=>{
      if(!/\([A-Z][A-Z0-9]{1,7}\)/.test(row.text))return false
      const v=plain(row.text)
      return long.every(w=>v.includes(w))&&[...v.matchAll(/\(([a-z0-9]{2,8})\)/g)].some(m=>t.endsWith(m[1]+'.')||t.endsWith(m[1]))
    })
    if(def)return verify('protection','文稿指向更容易发生，原文对相关人群提出保护作用','核对缩写是否限定了更具体的结局，并结合置信区间和作者的不确定语气')
  }
}
export function qualifications(state,e,t){
  const q=state.q
  if(e.caveats.some(x=>/研究目的|作用范围可能|适用范围不同/.test(x)))return
  return units(state,e,t)||alteration(q,t)||modifier(q,t)||differentOutcome(q,t)||stability(q,t)||biomarker(state,t)||mechanism(q,t)||inference(state,t)
}
