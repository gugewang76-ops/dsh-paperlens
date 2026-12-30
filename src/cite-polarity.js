// Compare a single assertion slot on each side. The complete surrounding
// text has to match for an explicit opposition. Weaker matches can only
// raise a review cue. Never substitute this transformation for the quote.
import {fold} from './cite-core.js'
const families=[
 ['准确性',/\baccurate(?:ly)?\b|(?:具有|具备|有)?准确性|准确/,/\binaccurate(?:ly)?\b|\bnot accurate(?:ly)?\b|不(?:具有|具备)?准确性|不准确/],
 ['可靠性',/\b(?:reliable|reproducible|replicable)\b|可靠|可重复/,/\b(?:unreliable|irreproducible|unreplicable|not reliable|not reproducible)\b|不可靠|不可重复/],
 ['效果',/\b(?:effective|efficacious)\b|有效(?!性)/,/\b(?:ineffective|inefficacious|not effective|not efficacious)\b|无效|(?:并非|并不|不)有效/],
 ['利弊',/\b(?:beneficial|helpful|advantageous|favorable|favourable)\b|有利|有益/,/\b(?:harmful|detrimental|unfavorable|unfavourable|disadvantageous|deleterious|unhelpful)\b|有害|不利/],
 ['条件是否成立',/是(?=.{1,25}的(?:必要|充分)条件)/,/(?:并非|不是)(?=.{1,25}的(?:必要|充分)条件)/],
 ['必要性',/\b(?:necessary|essential|required|indispensable|crucial)\b|(?:是|为)?必要(?:的|条件)?|必需/,/\b(?:unnecessary|inessential|dispensable|non[- ]?essential|not necessary|not required|not essential)\b|不必要|并非必要(?:的|条件)?|非必需/],
 ['充分性',/\b(?:sufficient|adequate|enough)\b|足以|足够|充分条件/,/\b(?:insufficient|inadequate|not sufficient|not adequate|not enough)\b|不足以|不够|不充分/],
 ['依赖关系',/\b(?:dependent (?:on|upon)|depends? (?:on|upon)|required for|relies on)\b|取决于|依赖于?/,/\b(?:independent of|independently of|not dependent (?:on|upon)|does not depend on|not required for)\b|不取决于|不依赖于?|独立于/],
 ['是否存在',/\b(?:present|exists?|existed|available)\b|存在/,/\b(?:absent|unavailable|missing|not present|not available|does not exist|did not exist)\b|不存在|缺失/],
 ['能否检测',/\b(?:detectable|detected|observed|identified|measurable|documented)\b|检测到|检出|观察到|发现了?/,/\b(?:undetectable|undetected|not detected|not detectable|not observed|not identified|not documented)\b|(?:未能?|没有|无法|不能)(?:检测到|检出|观察到|发现)/],
 ['优劣',/\b(?:superior|better|outperforms?|outperformed)\b|优于|更好/,/\b(?:inferior|worse|poorer)\b|劣于|差于|更差/],
 ['进程快慢',/\b(?:accelerat\w*|expedit\w*|hasten\w*|faster|earlier)\b|加快|加速|提前/,/\b(?:delay\w*|slow(?:ed|ing|er|s)?|decelerat\w*|retard\w*|later)\b|延缓|减慢|推迟/],
 ['改善或恶化',/\b(?:ameliorat\w*|alleviat\w*|reliev\w*|improv\w*|mitigat\w*)\b|缓解|改善|减轻|好转/,/\b(?:worsen\w*|exacerbat\w*|aggravat\w*|deteriorat\w*)\b|加重|恶化/],
 ['促进或抑制',/\b(?:facilitat\w*|promot(?:e[sd]?|ing|ion)|enhanc(?:e[sd]?|ing|ement)|stimulat\w*|activat(?:e[ds]?|ing)|accelerat\w*|augment\w*|up[- ]?regulat\w*)\b|促进(?!剂)|激活(?!剂)|增强|刺激|上调/,/\b(?:inhibit(?:s|ed|ing|ion)?|suppress(?:es|ed|ing|ion)?|impair\w*|prevent\w*|delay\w*|hinder\w*|interfer\w*|attenuat\w*|block(?:s|ed|ing)?|imped\w*|down[- ]?regulat\w*|restrain\w*)\b|抑制(?!剂)|阻碍|削弱|减弱|阻止|下调/],
 ['相关方向',/\b(?:positive(?:ly)?|direct(?:ly)?) (?:associat\w*|correlat\w*|relationship)\b|正(?:向)?(?:关联|相关)/,/\b(?:negative(?:ly)?|inverse(?:ly)?) (?:associat\w*|correlat\w*|relationship)\b|负(?:向)?(?:关联|相关)|逆相关/],
 ['是否相关',/\b(?:associated with|correlated with|related to|an? association|an? correlation)\b|有关|相关|存在关联/,/\b(?:not (?:associated with|correlated with|related to)|unrelated to|unassociated with|no association|no correlation)\b|无关|不相关|无相关|不存在关联|无关联/],
 ['风险归属',/\b(?:risk factor|increased risk|higher risk|increased odds|greater risk|elevated risk)\b|危险因素|风险增(?:加|高)/,/\b(?:protective factor|lower risk|reduced risk|decreased risk|reduced odds|protective effect)\b|保护因素|风险(?:降低|下降)/],
 ['能否预测',/\b(?:predict(?:s|ed)?|predictive of)\b|(?:可|能|能够)?预测/,/\b(?:(?:did|does|do|can) not predict|cannot predict|not predictive of)\b|(?:不(?:能|可)|无法|未能?|不)预测/],
 ['是否预防',/\bprevent(?:s|ed)?\b|(?:可|能|能够)?(?:预防|避免)/,/\b(?:(?:did|does|do|can) not prevent|cannot prevent|failed to prevent)\b|(?:不(?:能|可)|无法|未能?|不)(?:预防|避免)/],
 ['是否影响',/\b(?:affect(?:ed|s)?|has an effect on|had an effect on|influenc(?:ed?|es))\b|影响|有影响/,/\b(?:unaffected|(?:did|does|do|can) not (?:affect|influence)|had no effect on|has no effect on)\b|(?:不|未|没有|无)(?:影响|产生影响)/],
 ['是否导致',/\b(?:led to|leads? to|caus(?:e[ds]?)|results? in|resulted in|induc(?:e[sd]?))\b|导致|造成|引起|诱导/,/\b(?:(?:did|does|do|can) not (?:lead to|cause|result in|induce)|cannot (?:lead to|cause|induce))\b|(?:不(?:能|会)?|未能?|没有|无法)(?:导致|造成|引起|诱导)/]
]
const blocked=/\b(?:not only|not just|rather than|instead of|neither|nor|failed to show|did not fail|cannot rule out|without loss|whether|unclear|non[- ]?inferior|not unlikely|not uncommon)\b|不仅|而不是|并非不|不能排除|尚不|未必|并非没有|是否|不劣/
const double=/\b(?:not|no|never|without|none|neither|cannot|lack of|insufficient|ineffective)\b|(?:没有|未曾|不能|并非|尚未|不存在|不足以)/
const normal=s=>fold(s).replace(/[\s.。;!?？]+$/,'').trim()
const trimWords=s=>s.replace(/\s+/g,' ').replace(/\s*(?:[、，,]|#)\s*/g,x=>x.trim()).trim()
// Keep all quantities, nouns, qualifiers, arguments and their order.
function find(s,pos,neg){
  const n=neg.exec(s),p=n||pos.exec(s)
  if(!p)return null
  const left=s.slice(0,p.index),right=s.slice(p.index+p[0].length)
  const rest=trimWords(left+'#'+right)
  if(double.test(rest)||pos.test(rest)||neg.test(rest))return null
  if(!n&&/(?:未|不|没有|无法|并非|不能|未经|难以|无|否认|未能|未见)$/.test(left))return null
  return {negative:!!n,token:p[0],rest}
}
export function polarityPair(a,b){
 const q=normal(a),e=normal(b)
 if(q===e||!q||!e||q.length>550||e.length>1100||blocked.test(q)||blocked.test(e))return null
 let hint=null
 for(const [name,yes,no] of families){
   const c=find(q,yes,no)
   if(!c)continue
   const r=find(e,yes,no)
   if(!r||r.negative===c.negative)continue
   const exact=c.rest===r.rest&&/[\p{L}]{2}/u.test(c.rest)
   const result={name,exact,tokens:[c.token,r.token]}
   if(exact)return result
   if(!hint)hint=result
 }
 return hint
}
