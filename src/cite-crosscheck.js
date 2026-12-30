// Evidence validation after ranking. Any consensus check uses the visible
// candidates, with original source spans intact. Never infer direct support.
import {wrongAttribute} from './cite-perspective.js'
import {framed} from './cite-discourse.js'
import {reasoning} from './cite-reason.js'
import {qualifications} from './cite-qualifications.js'
import {targeted} from './cite-targeted.js'
import {parseRelation,argumentPair} from './cite-arguments.js'
import {exclusive} from './cite-exclusive.js'
import {timeline} from './cite-time.js'
import {compareGroups,ratio} from './cite-groups.js'
import {assertions} from './cite-assertions.js'
import {plain,words} from './cite-bind.js'
import {relevant,projected,directed,limits} from './cite-directed.js'
function wrongEndpoint(q,t){
  // "X decreased Y" vs "Y was associated with an increase in Z".
  // Y is an exposure in the second assertion. The sign belongs to Z.
  const p=/\b(?:increase[sd]?|decrease[sd]?|reduce[sd]?|lower(?:s|ed)?|enhance[sd]?|improve[sd]?|raise[sd]?)\s+(.*)/.exec(q)
  if(!p)return false
  const object=p[1].split(/\b(?:in|among|after|before|following|during|under|through|by|than|compared|when|at)\b/)[0]
  const subject=words(object)
  if(!subject.length)return false
  const parts=t.split(/\b(?:(?:positively |negatively )?(?:associat\w+|correlat\w+|link(?:ed|s)?) (?:with|to)|predicts?|predicted|leads? to|led to|results? in|resulted in)\b/)
  if(parts.length!==2)return false
  const [a,b]=parts
  return /\b(?:increas\w*|higher|greater|lower|decreas\w*|reduc\w*) (?:risks?|odds|incidence|prevalence|likelihood|rates?|hazards?) (?:of|for)\b/.test(b)&&subject.every(x=>words(a).includes(x)&&!words(b).includes(x))&&!/\b(?:increases?|increased|higher|decreased|lower|reduced|inhibited|promoted)\b/.test(a)
}
const reasonScope=/(?:仅摘要|适用对象|动物或体外|研究对象|综述或汇总|确定性|转述|语气|仅核对|正文|图表|关联或伴随|因果|核对预设|核对研究对象|根据摘要)/
function demote(e,reason){
  e.code='unknown';e.hold=true;e.conflicts=[]
  e.caveats=[reason,...e.caveats.filter(x=>reasonScope.test(x))]
  e.reasons=[...e.caveats]
}
function refine(e,match){
  e.code='conflict';e.hold=false;e.conflicts=[match.reason]
  e.caveats=[...new Set([...(match.note?[match.note]:[]),...e.caveats.filter(x=>reasonScope.test(x))])]
  e.reasons=[match.reason,...e.caveats]
  e.semantic={kind:match.kind,reason:match.reason}
}
function front(list,e,second){
  const first=second&&second!==e?[e,second]:[e]
  list.splice(0,list.length,...first,...list.filter(x=>!first.includes(x)))
}
// The full sentence can qualify a clause after the tokenizer split it.
// A conclusion inside a question, disavowal or reported hypothesis must
// not outrank the framing that tells us the author did not assert it.
const embedded=/\b(?:we (?:did not|could not|cannot|failed to|were unable to)|(?:could|did|can) not|unable to|failed to)\s+(?:demonstrate|verify|confirm|show|conclude|establish|replicate|substantiate|determine)\b|\b(?:denied|denies|refuted|rejected|disputed|repudiated|challenged|questioned|dismissed|doubted|disproved|questionable|unsupported|debunked|repudiates)\b.{0,60}\b(?:that|claim|assertion|conclusion|assumption|statement)\b|\b(?:not (?:yet )?(?:clear|known|established|true|certain|proven|confirmed)|uncertain|unclear|unproven|unknown|uncertainty|doubtful|no (?:convincing |strong |conclusive )?(?:evidence|proof|indication)|insufficient (?:evidence|data))\s+(?:about |as to |to (?:establish|conclude|indicate|suggest|show) )?(?:whether|that|if)\b|\b(?:hypothesis|hypothesi[sz]\w*|conjectur\w*|assumption|speculat\w*) (?:was |is |would be )?that\b|\b(?:to|we|will) (?:determine|examine|test|explore|assess|investigate|evaluate) whether\b|(?:尚无|缺乏|没有|未见)(?:充分|明确|足够|可靠)?(?:的)?证据(?:表明|显示|支持|证明)|尚不(?:清楚|明确)|未能(?:确定|证明|证实|验证)|无法(?:证明|确认|判断)|(?:提出|检验|验证|探讨)(?:如下|以下)?假设|(?:否认|驳斥|否定)(?:了)?(?:上述|这个|以下)?(?:结论|观点|说法)/i
// Framing language has priority over a proposition repeated inside it.
// Also check a short trailing correction when a quotation ends in a period.
const corrected=/\b(?:disagree\w* (?:with|that)|inconsistent with|not (?:true|accurate|correct)|incorrectly|erroneously|mistakenly|misleading (?:to|if)|withdr(?:ew|awn|aw|aws)|retract(?:ed|s)?|disprov\w*|refut\w*|overturn\w*|discredit\w*|erratum|correction|corrigendum|(?:do|does|did|can|could|will|was|were) not (?:support|replicate|show|infer|demonstrate|establish|suggest|confirm|conclude|validate)|cannot (?:infer|establish|claim|confirm|verify)|fail(?:s|ed)? to (?:show|prove|replicate|document|validate|establish)|neither (?:\S+ ){0,3}(?:shows?|indicates?|establishes?|confirms?|found|supports?|demonstrates?)|yet to (?:know|discover|show|establish|determine)|(?:to|will) (?:assess|determine|establish|ask|investigate|discover|examine|test) (?:the |our )?(?:hypothesis|proposition|assumption|if|whether)|hypothes\w+ that)\b|(?:错误地|错误的|有误|不正确|与.{0,50}并不一致|撤回了|更正为|不支持(?:该|上述)?(?:结论|观点)|不应据此|不能推断)/i
const quoteEnd=/[”"'»）)]?\s*(?:was |were |is |are |has been |have been |proved )?(?:false|incorrect|mistaken|erroneous|untrue|withdrawn|disproved|unjustified|wrong|unfounded|refuted|inaccurate|retracted|misleading|unsupported)\b|(?:为错误|并不成立|并不属实|不准确|已被否定|是错误的)/i
const adjusted=/\b(?:disappeared|was lost|did not (?:persist|remain)|no longer (?:significant|evident)|was attenuated|vanished|unstable) (?:with|after|following|upon) (?:further )?(?:adjustment|adjusting|correction|accounting|controlling)\b|校正后(?:不再|无)|调整后(?:消失|不再)/i
function nonAssertion(s,after=''){
  if(embedded.test(s)||corrected.test(s)||adjusted.test(s))return true
  if(/\b(?:claim|assertion|conclusion|statement|belief|contention|notion)(?: that)?\b|说法|“|”/i.test(s)&&quoteEnd.test(s+' '+after.slice(0,68)))return true
  return /[?？][”"')]*\s*$/.test(s)
}
function reversedMeasure(q,t){
  const slot=/^([a-z][a-z0-9-]{2,}) (?:increase[sd]?|promote[sd]?|decrease[sd]?|reduce[sd]?|raise[sd]?|lower(?:s|ed)?|enhance[sd]?|inhibit(?:s|ed)?) (?:the )?(production|level|expression|uptake|synthesis|release|activity|formation) of ([a-z][a-z0-9-]{2,})\b/
  const a=slot.exec(q),b=slot.exec(t)
  return a&&b&&a[1]===b[3]&&a[3]===b[1]&&a[2]===b[2]&&a[1]!==a[3]
}
function inspect(state,e,t){
  return argumentPair(state.relation,t)||exclusive(state,e,t)||timeline(state,e,t)||compareGroups(state,e,t)||assertions(state,e,t)||directed(state,e,t)||targeted(state,e,t)||qualifications(state,e,t)
}
// Incidence is not intensity. Restrict this test to the clause that
// actually earned the directional score, not an adjacent disease.
function differentScale(q,t){
  const severity=/\b(?:(?:more|less) severe|milder|worse (?:course|symptoms?)|disease severity|severity of|symptom severity)\b|更严重|症状更轻|病情较轻|病情加重|病情减轻|严重程度/
  const risk=/\b(?:risk|odds|probability|incidence|prevalence|likelihood|susceptibility) (?:of|to|for)\b|\b(?:incidence|mortality) rate\b|发病率|患病率|患病风险|发病风险|发生风险/
  const total=/\b(?:total )?number of\b|总次数|发生例数/
  const rate=/\b(?:risk|proportion|percentage|fraction) of\b|风险|发生率|比例/
  return severity.test(q)&&!risk.test(q)&&risk.test(t)&&!severity.test(t)
    ||risk.test(q)&&!severity.test(q)&&severity.test(t)&&!risk.test(t)
    ||total.test(q)&&!rate.test(q)&&rate.test(t)&&!total.test(t)
}
// "Not linked to a milder course" does not contradict "linked to
// a more severe course". Test the object of the negation first.
function deniedOpposite(q,t){
  const slot=/\b(not )?(?:associated with|linked to|related to|correlated with) (?:a |an )?(more severe|less severe|milder|worse|higher|lower|decreased|reduced|increased|greater|elevated|better|poorer|longer|shorter|faster|slower)\b/
  const a=slot.exec(q),b=slot.exec(t)
  if(!a||!b||!!a[1]===!!b[1])return false
  const positive=/^(?:more severe|higher|worse|increased|greater|elevated|poorer|longer|faster)$/
  return positive.test(a[2])!==positive.test(b[2])
}
function initialCheck(c,ix,scope,candidates){
  if(!candidates.length||c.uncertain)return
  const q=plain(c.text),best=candidates[0]
  const uncertain=nonAssertion(q)||framed(q)
  for(const e of candidates){
    if(!uncertain&&!nonAssertion(e.quote,e.after)&&!framed(e.quote,e.before,e.after))continue
    e.unasserted=true
    if(e.code==='conflict'||e.code==='support')demote(e,uncertain?'文稿含假设或未证实的说法，请先确认它是否主张该结论':'原文把这段内容置于疑问、假设或否定中，不能把其中分句当作独立结论')
  }
  if(!uncertain){
    if(/\b(?:is|are|was|were) (?:not |never )?(?:effective|beneficial|helpful|safe|dangerous|harmful|useful|toxic|common|rare|reliable)\b/.test(q)){
      for(const e of candidates){
        const why=wrongAttribute(q,plain(e.quote))
        if(!why)continue
        demote(e,why)
        e.unasserted=true
        if(candidates.length===1)return {kind:'otherArgument',mode:'withheld',reason:why}
      }
    }
    for(const e of candidates){
      if(e.code==='conflict'&&e.conflicts.some(t=>/关联|相关|否定关系/.test(t))&&deniedOpposite(q,plain(e.focus))){
        demote(e,'否定词所修饰的指标方向并不相同，不能把两项判断直接视为矛盾。')
        if(e===best)return {kind:'negatedObject',mode:'withheld',reason:e.caveats[0]}
      }
      if(e.code==='conflict'&&e.conflicts.length===1&&/结论方向相反|关联|相关|否定关系/.test(e.conflicts[0])&&differentScale(q,plain(e.focus))){
        demote(e,'风险、严重程度和事件总数不能直接互换。请按同一结局与测量尺度核对。')
      }
    }
  }
  if(uncertain)return {kind:'qualification',mode:'withheld',reason:'文稿未明确主张该结论'}
  if(!best.unasserted&&(best.code==='support'||best.code==='conflict'||best.code==='partial')){
    const statement=plain(best.quote)
    const order=ratio(q,statement)
    const foreign=reversedMeasure(q,statement)
    // A property attributed to the unexposed arm cannot be assigned to
    // the treatment mentioned only after "than" in a comparison.
    if(best.code==='conflict'&&best.conflicts.some(x=>x.startsWith('结论方向相反'))&&/\bwithout\b.+\b(?:higher|lower|more|less|greater|fewer|worse|better)\b.+\bthan\b.*\bwith\b/.test(statement)){
      const [first,last]=statement.split(/\bthan\b/)
      const subject=q.split(/\b(?:have|has|was|were|increases?|decreases?|reduces?|raises?|lowers?)\b/)[0].trim()
      if(subject.length>2&&!first.includes(subject)&&last.includes(subject)){
        const reason='文稿对象仅出现在比较的后一组，原文方向词属于未暴露的一组，不能直接套用'
        demote(best,reason)
        return {kind:'referenceArm',mode:'withheld',reason}
      }
    }
    if(foreign||order?.mismatch||order&&(!order.opposed&&best.code==='conflict'||order.opposed&&best.code!=='conflict')){
      const reason=foreign?'相同测量词的施加对象与被测对象发生互换，需确认关系':order.mismatch?'两处比较的人群、条件或指标没有完全对应':'请按同一组序核对方向，交换组别时还要同时交换高低关系'
      demote(best,reason)
      if(!order?.opposed||foreign)return {kind:'arguments',mode:'withheld',reason}
    }
  }
  const initial=/^(?:The )?([A-Z]{2,6})\s+(?=(?:is|was|are|were|increases?|decreases?|reduces?|promotes?|suppress(?:es)?|leads? to|causes?|has|affects?)\b)/.exec(c.text)?.[1]
  if(initial&&best.code==='conflict'&&best.conflicts.some(x=>x.startsWith('结论方向相反'))&&!plain(best.quote).split(/[^a-z0-9]+/).includes(initial.toLowerCase())){
    const reason='该句没有明确给出文稿缩写 '+initial+' 对应的对象'
    demote(best,reason)
    return {kind:'acronym',mode:'review',reason,cue:{kind:'direction',index:0,tokens:[],hint:reason+'，请确认全称和比较基准后再核对方向'}}
  }
  if(best.code==='conflict'&&best.conflicts.some(x=>x.startsWith('结论方向相反'))&&best.conflicts.length===1&&wrongEndpoint(q,plain(best.focus))){
    const reason='原文的方向词修饰后面的另一项风险，不能据此判定文稿所述指标的升降'
    demote(best,reason)
    const term=/\b(?:increases?|reduces?|decreases?|lowers?|improves?) (?:the )?([a-z0-9-]+ [a-z0-9-]+)\b/.exec(q)?.[1]
    if(term){
      const index=candidates.slice(0,4).findIndex((x,i)=>{
        if(!i||x.unasserted||x.code!=='unknown')return false
        const text=plain(x.quote),at=text.indexOf(term)
        if(at<0||/\b(?:not|failed|never|without)\b/.test(text.slice(0,at)))return false
        return /\b(?:approximated|approached|normalized|matched|restored|similar to) (?:the )?$/.test(text.slice(0,at))
      })
      if(index>0){
        const why='另一句提及该指标接近参照值，请核对缩写、分组及随访时间'
        return {kind:'endpoint',mode:'review',reason,why,cue:{kind:'direction',index,hint:why,tokens:[]}}
      }
    }
    return {kind:'endpoint',mode:'withheld',reason}
  }
  const relation=parseRelation(q)
  if(best.code==='conflict'||(!relation&&!relevant(q)&&!c.values.length&&!/\b(?:inhibit\w*|suppress\w*|deficiency|reduce\w*|lack\w*|resistance|blocking|vulnerability|facilitate\w*|do(?:es)? not)\b/.test(q))||scope==='meta')return
  const state={c,ix,q,f:projected(q),candidates,scope,relation}
  const matches=[]
  for(const e of candidates.slice(0,4)){
    if(/method|introduction|background|discussion|caption|引言|讨论|图注|方法/i.test(e.section))continue
    if(e.unasserted||!e.quote||e.quote.length>2100||e.code==='none'||e.code==='conflict')continue
    const t=plain(e.quote)
    const m=inspect(state,e,t)
    if(!m||m.second?.unasserted)continue
    const limit=m.ask||limits(m.verifiedTime?{...c,values:c.values.filter(x=>!x.k.startsWith('时间'))}:c,e,scope)
    matches.push({...m,e,ask:limit})
  }
  const opposed=matches.filter(x=>x.opposed)
  if(!opposed.length)return
  const strong=opposed.find(x=>!x.ask)
  if(!strong&&candidates.some(x=>x.code==='support'))return
  const match=strong||opposed[0]
  const {kind,e,reason}=match
  const wording=q.replace(/[.。]+$/,'')
  const corroborating=candidates.slice(0,4).find(x=>x!==e&&x.code==='support')
  const mixed=!!corroborating||candidates.some(x=>x!==e&&plain(x.quote).replace(/[.。]+$/,'')===wording)||matches.some(x=>!x.opposed&&x.kind===kind)||candidates.some(x=>x!==e&&x.coverage>=.71&&x.code==='partial'&&x.aligned.some(y=>/方向与否定|原文含相同/.test(y)))
  if(corroborating){
    const why='同一来源存在方向不同的可比陈述，请并读两处，核对分组、时间和适用范围'
    demote(corroborating,why)
    if(e!==corroborating&&e.code==='support')demote(e,why)
    const related=candidates.indexOf(corroborating)
    const cue={kind:'direction',hint:why,tokens:[],index:candidates.indexOf(e)}
    return {kind,mode:'review',reason,why,cue,related}
  }
  if(!mixed&&strong&&!ix.truncated&&ix.source.notice!=='retracted'){
    refine(e,match)
    if(e!==best)e.rank=best.rank
    front(candidates,e,match.second)
    return {kind,mode:'conflict',reason,related:match.second?1:undefined}
  }
  const why=mixed?'另有相同方向的候选，请逐项核对研究对象与分组':match.ask||'当前可读原文不完整'
  const cue={kind:'direction',hint:reason+'。'+(match.second?'另见候选 '+(candidates.indexOf(match.second)+1)+'。':'')+why,tokens:[],index:candidates.indexOf(e)}
  return {kind,mode:'review',reason,why,cue,related:match.second?candidates.indexOf(match.second):undefined}
}
export function crosscheck(c,ix,scope,candidates){
  const base=initialCheck(c,ix,scope,candidates)
  return reasoning(c,ix,scope,candidates,base,nonAssertion,(e,m,second)=>{
    refine(e,m)
    if(e!==candidates[0])e.rank=candidates[0].rank
    front(candidates,e,second)
  })
}
