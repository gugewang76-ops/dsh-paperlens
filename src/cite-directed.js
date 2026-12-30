// Match a relation AND its arguments, not two detached polarity words.
// Each comparison emits one of: same, opposed, or a question for review.
// Only local assertions qualify. Syntactic uncertainty is not a contradiction.
import {words,common,bindNames,plain} from './cite-bind.js'

const eligible=/\b(?:prognos\w+|outcomes?|survival|production|progression|severity|symptom\w*|courses?|age|stabil\w+|destabil\w+|involv\w*|uninvolved|particip\w+|roles?|ability|unable|capable|incapable|adept|failed|cann?ot|impair\w+|risk\w*|rates?|incidence|protect\w*|times|higher|lower|more|less|caus\w+|activat\w*|levels?|expenditure|occurrence|effect\w*|tumou?r\w*|solely|alone|exclusively|only|entirely|vari\w+|vary|unrelated|variation\w*|improve\w*|prevent\w*|increases?|decreases?|reduces?|decreas\w+|decline\w*|predict\w+)\b|参与|作用|预后|结局|生存|进展|决定|能力|能够|不能|显著/
export function relevant(s){return s.length>=7&&s.length<=1050&&eligible.test(s)}
const hedge=/\b(?:may|might|possibly|could|whether|would|if|hypothesi[sz]\w*|unknown|uncertain|controversial|inconclusive|unclear|propose[sd]?|suggests?|potential\w*|did not reach|not (?:statistically )?significant\w*|no (?:convincing |conclusive |clear |significant )?(?:evidence|proof|difference)|not necessarily|appears?|seems?|thought to|suspected|expected|remains?|aim\w*|objective|rationale|future|rejected|refuted|rebutted|disputed|contradict\w*|assertion|contention|allegation|prior (?:work|research|studies)|earlier (?:work|research|studies)|previous (?:work|studies)|others? (?:have )?(?:found|reported)|proposed|prior stud\w*|designed to|to (?:evaluate|examine|assess|determine|investigate)|projections?|predicted by (?:a |the )?model)\b|可能|或许|假设|尚不|不确定|未达|无显著|目的|拟研究|有待|提示|他人研究|据报道/
const neg=/\b(?:no|never|not|without|neither|failure|fails?|failed|unchanged|unaffected|unlikely|unable|disputed|lack(?:s|ing|ed)?|absence|doesn['’]t|isn['’]t|wasn['’]t|didn['’]t|couldn['’]t|wouldn['’]t|insufficient|unrelated)\b|未|不|没有|并非|否认|缺乏|无/
const modifiers=/\b(?:deficient|knock-?out|knock-?down|inhibition|activation|depletion|mutation|deletion|silencing|deficiency|inactivation|inactivating|mutant|loss of|lack(?:s|ing)?|absence|blocking|untreated|unexposed|depleted|silenced|inhibited|restored|overexpression|heterozygous|homozygous)\b/g
const levels=/\b(high|low|higher|lower|elevated|reduced|increased|decreased|excess|normal)\s+(?:levels? of )?/
const opposition=/\b(?:whereas|while|although|despite|except|unlike|but|compared (?:to|with)|rather than|versus|than)\b|而非|相比|相较|但|然而/
const unique=(s,r)=>[...new Set(s.match(r)||[])].sort().join('/')
const equivalentModifiers=(a,b)=>unique(a,modifiers)===unique(b,modifiers)
const smart=s=>s.replace(/\b(?:significantly|statistically|markedly|dramatically|considerably|substantially|slightly|highly|strongly|largely|predominantly|greatly|notably|clearly|much)\b */g,'').replace(/\s+/g,' ')
const stopContext=/\b(?:design|methods?|review|trial registration|prior research|former studies)\b|方法|目的|受试者招募/
const subjectCautions=/实验条件有别|适用范围不同|原文涉及多类|多个分组或时间点|未明确(?:人群|儿童|成人|成年|男性|女性|小鼠|大鼠|动物|体外|调整)|作用范围可能|多重否定|实验条件未|主被动|施加作用|反向因果|对象和施加|与文稿的分组|方法部分|转述他人|其他研究|结果限于特定|原文含限定条件|研究目的|尚不足以支持因果|效应方向.*不确定/
export function limits(c,e,scope){
  if(c.uncertain||!['abstract','full'].includes(scope))return '引文范围或可读范围不完整'
  if(e.caveats.some(x=>subjectCautions.test(x))||/method|introduction|discussion|caption|background|引言|讨论|图注|方法/i.test(e.section))return '请核对两处适用的条件和对象'
  if(c.values.some(v=>/剂量|时间|样本量|百分比|百分点|置信|mmhg|误差|^P$/.test(v.k)))return '文稿另有限定数值，需单独确认'
  return ''
}
const untrusted=(q,t)=>hedge.test(q)||hedge.test(t)||stopContext.test(t)||/[?？]/.test(q+t)
const verb=s=>s.replace(/\b(?:promotion|impairment|induction|inhibition|enhancement|stimulation|suppression|reduction|increase|decrease) of\b/g,m=>m.split(' ')[0])
const signUp=/^(?:promot|stimul|induc|enhanc|increas|upregulat|rais|prolong|improv|higher|greater|more|better|benefici|good|favor|positive|faster|severe|older|aggravat|accelerat|competent|able|capable|enhanc|augment|升高|增加|促进|更好|改善|较好|良好|加快|有利)/
const kindNames={quality:'同一对象的结局或预后好坏相反',survival:'对同一对象存活的作用方向相反',production:'同一产物的生成方向相反',speed:'进展速度的快慢相反',age:'同一年龄指标的方向相反',severity:'同一疾病的严重程度相反',measure:'同一指标的升降方向相反'}
const patterns=[
 ['quality',/\b(better|worse|poorer|poor|good|bad|favorable|unfavorable|improved|inferior|superior|adverse|adversely affected)\s+((?:[a-z\d-]+ ){0,4})(prognosis|outcomes?)\b/],
 ['speed',/\b(faster|slower|accelerated|delayed|more rapid)\s+(?:rate of |disease )?(progression|progress|decline|recovery)\b/],
 ['severity',/\b((?:more |less )?severe|milder|mild|worse)\s+(?:symptoms? (?:in|of) |course of |forms? of )?([a-z'-]{3,})/],
 ['age',/\b(higher|lower|older|younger) (?:[a-z-]+ ){0,2}age\b|\bage (?:was |appeared |is )?(?:\d+(?:\.\d+)? years? )?(younger|older|higher|lower)\b/],
 ['measure',/\b(promot(?:e[sd]?|ing|ion)|impair(?:s|ed|ing|ment)?|stimul(?:ates?|ated|ating|ation)|enhanc(?:e[sd]?|ing|ement)|induc(?:e[sd]?|ing|tion)|inhibit(?:s|ed|ing|ion)?|suppress(?:es|ed|ing|ion)?|decreas(?:e[sd]?|ing)|reduc(?:e[sd]?|ing|tion)|lower(?:s|ed|ing)?|greater|higher|more|less|fewer|increas(?:e[sd]?|ing)|augment(?:s|ed|ing)?|diminish(?:es|ed)?|upregulat(?:e[sd]?|ion)|downregulat(?:e[sd]?|ion)|prolong(?:s|ed|ing)?|shorten(?:s|ed|ing)?) ((?:[a-z\d-]+ ){0,3})(survival|production|formation|secretion|activation|proliferation|expression|expenditure|concentration|absorption|function|synthesis|activity|clearance|abundance|release|response|growth|mobility|stability)\b/],
 ['measure',/\b((?:[a-z\d-]+ ){0,2})(survival|production|formation|secretion|activation|proliferation|expression|expenditure|concentration|absorption|function|synthesis|activity|clearance|abundance|release|response|growth|mobility|stability) (?:was |is |were |has been |had been )?(?:also )?(increased|higher|greater|lower|decreased|reduced|impaired|shortened|promoted|prolonged|enhanced|inhibited)\b/]
]
function frames(input){
  const s=verb(smart(input)),all=[]
  for(const [type,re] of patterns){
    const m=re.exec(s)
    if(!m)continue
    let endpoint=type,w=m[1],prefix=m[2]||''
    if(type==='measure'){
      if(/^(survival|production|formation|secretion|activation|proliferation|expression|expenditure|concentration|absorption|function|synthesis|activity|clearance|abundance|release|response|growth|mobility|stability)$/.test(m[2])){
        endpoint=m[2];w=m[3];prefix=m[1]
      }else endpoint=m[3]
    }else if(type==='speed')endpoint=m[2]
    else if(type==='age'){w=m[1]||m[2];prefix=''}
    else if(type==='severity')endpoint=m[2].replace(/'s$/,'')
    if(!w||/\b(?:but|whereas|from|not|without|in|causes?|is|was|were|and|because|than)\b/.test(prefix))continue
    const positive=signUp.test(w)||/^(?:superior|more severe|more rapid|improved)$/.test(w)
    const start=m.index,end=start+m[0].length
    // Bound arguments to the predicate's own assertion. A later outcome
    // or a contrastive clause cannot supply the missing participant.
    const before=s.slice(0,start).split(/(?:[;!?]|\b(?:but|while|whereas|although|yet)\b|,\s*and\b)/).pop()
    const after=s.slice(end).split(/[;!?]|\b(?:but|while|whereas|although|yet)\b|,\s*and\b/)[0]
    const segment=before+m[0]+after
    all.push({type,endpoint,w,positive,prefix,segment,before,after,body:before+' '+prefix+' '+after})
  }
  return all
}
function headTerms(prefix){
  return words(prefix).filter(w=>!/^(?:whole|body|clinical|total|cancer|disease|expression|level|long|term|associated|overall|tissue)$/.test(w))
}
function cover(q,t){
  const {xs,absent,found}=common(q,t)
  return {n:found.length,ok:xs.length>=1&&!absent.length,missing:absent}
}
const shortId=/\b(?:group|arm|drug|agent|factor|cohort|treatment|compound|marker|protein)\s+([a-z]\d*)\b/g
const ids=s=>unique(s,shortId)
function modifiersOK(a,b){
  if(!equivalentModifiers(a,b)||ids(a)!==ids(b))return false
  const p=levels.exec(a)?.[1],q=levels.exec(b)?.[1]
  if((p||q)&&p!==q)return false
  return true
}
function sameDirectionGuard(a,b){
  // A different modifier on an otherwise identical study object changes
  // direction and does not establish a reversal for the original object.
  if(neg.test(a.segment)||neg.test(b.segment)||opposition.test(a.segment)||opposition.test(b.segment))return false
  if(!modifiersOK(a.body,b.body)||/\b(?:and|or)\b/.test(a.before+' '+b.before))return false
  if(/\b(?:protective|inhibitors?|agonis\w+|antagonis\w+|inverse|resisted|opposed|independent of|in contrast|lack|crucial for|not only|contrary to|unlike|controls?|reference group)\b/.test(a.body+' '+b.body))return false
  if(/\b(?:reduction|increase|decrease|change|improvement|activation|loss|decline|inhibit\w*|deple\w*) (?:of|in)\b/.test(a.body+' '+b.body))return false
  return true
}
function onlySubject(a,b){
  const q=words(a.before),t=new Set(words(b.before+' '+b.prefix))
  return q.length&&q.every(x=>t.has(x))||!q.length&&!t.size
}
export function projected(q){return frames(q)}
export function directed(state,e,t){
  const {q,f,ix}=state
  if(!f.length||!eligible.test(t))return
  const terms=frames(t)
  for(const a of f)for(const b of terms){
    if(a.type!==b.type||a.endpoint!==b.endpoint)continue
    const own=a.segment,other=b.segment
    const covered=cover(a.body,other),hits=covered.n
    const result={kind:a.type,opposed:a.positive!==b.positive,reason:(kindNames[a.endpoint]||kindNames[a.type])+'（文稿 '+a.w+'，原文 '+b.w+'）'}
    if(a.type==='severity'){
      if(hits>=2&&/\b(?:course of|symptoms? of|disease)\b/.test(other))return {...result,ask:'请核对轻重描述所修饰的疾病、变异标识和比较人群'}
      continue
    }
    if(a.type==='age'&&/\b(?:younger|older)\b/.test(other)){
      const endpoint=/\b([a-z]{4,}) age\b/.exec(own)?.[1]
      if(endpoint&&other.includes(endpoint+' age')&&/[A-Z]{2,5}\b/.test(state.c.text))return {...result,ask:'请先确认文稿缩写的全称，再核对年龄相对哪个基准发生变化'}
      continue
    }
    if(!hits||untrusted(own,other)||!sameDirectionGuard(a,b))continue
    const args=headTerms(a.prefix),targets=headTerms(b.prefix)
    if(args.some(x=>!words(other).includes(x))||targets.some(x=>!words(own).includes(x)))continue
    if(a.type==='speed'&&hits>=2&&/\bor (?:death|mortality|hospitali[sz]ation|relapse|recurrence)\b/.test(other)&&!/\bor\b/.test(own)){
      return {...result,ask:'原文包括复合终点，需核对单项结局与整体进展速度'}
    }
    if(!covered.ok&&a.type==='measure'&&hits>=2){
      const names=bindNames(ix,own,other)
      if(names.doubts.length){
        const d=names.doubts[0]
        return {...result,ask:'文稿名称与文内 '+d.raw+' 的全称拼写接近但有差异，先核实对象再判断方向'}
      }
    }
    if(!covered.ok||!onlySubject(a,b)||hits<2&&!(hits===1&&/\d/.test(words(a.body)[0])))continue
    if(a.type==='measure'&&!['survival','production','secretion','formation','expression','expenditure','concentration','synthesis','proliferation','release','abundance','absorption','clearance'].includes(a.endpoint))continue
    if(a.type==='quality'&&!/\b(?:associat|correlat|predict|link|prognos|connect|relat)\w*\b/.test(other))continue
    if(a.type==='measure'&&args.length&&!args.some(w=>targets.includes(w)))continue
    if(a.type==='measure'&&!args.length&&targets.length&&!targets.every(w=>words(a.before).includes(w)))continue
    if(/\b(?:also|and|or)\s+(?:lower|higher|reduc\w*|increas\w*|decreas\w*|improv\w*|wors\w*|better|poor|worse)\b/.test(other))continue
    if(/\b(?:mortality|prognosis|survival|growth|proliferation|response|production|risk|secretion|synthesis|concentration|expression|outcome|incidence)\b/.test(b.after)&&b.after.length>18)continue
    return result
  }
}
