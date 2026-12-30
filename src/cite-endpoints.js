// Match clinical endpoints as (exposure, orientation, observation,
// population). Association, causal effect, prognosis and incidence have
// different meanings even when their nouns match.
import {plain,definitions} from './cite-bind.js'
import {hasTerm} from './cite-denotation.js'
const stop=/\b(?:no|never|not|neither|cannot|failed|except|unless|untreated|unexposed|without|unaffected|lack|nonsignificant|unchanged|inconclusive|still uncertain|controlled for|questioned|independent of|sensitive to|exploratory|remains unclear|unconfirmed|hypothesi\w*|assuming|among non-|lacking|unlikely)\b/
const alterations=/\b(?:lacking|deficient|low-dose|high-dose|inhibition|inhibitors?|downregulation|knockout|silencing|loss of|depleted|low level|overexpression|negative control)\b/
const qualifier=/\b(?:only|except|subgroup|multiple|but not|females?|males?|men|women|pregnan\w*|mice|males?|animals?|in vitro|secondary|subsets?|variants?|aged|patients? with|suggest\w*|possibly|may|might|could|according to|prior|pediatric|children|previously|former|if|should)\b/
const negSlope=/^(?:low|less|lower|decreas|reduc|invers|negativ|light|smaller|fewer|declin|slower|shorter)/
const sign=s=>negSlope.test(s)?-1:1
const definition=s=>s.replace(/^(?:results?|findings|conclusions?|interpretation|overall|we (?:showed?|found|confirmed|observed|demonstrated) that)[:,]?\s+/,'')
function head(s){
  return s.replace(/\b(?:birth|body|tumor|waist|head|heart|blood)[- ](?:weights?|mass|index|volume|circumference|rates?|pressure)\b/g,k=>k.replace(/[ -]/,'').replace(/s$/,''))
    .replace(/\b(?:risk|odds|rates?|incidence|likelihood|prevalence|hazard|frequency|development|occurrence|rates? of|of|the|a|an|any|use|intake|taking|higher|increased|general|levels?|ever|higher|increasing|specific|new|exposure|consumption|individuals|total|levels?|greater|had|having|level|treatment|with|plasma|serum)\b/g,' ')
    .replace(/\b([a-z]{4,})(?<!s)s\b/g,'$1').replace(/'s\b/g,'').replace(/\s+/g,' ').trim()
}
const noContext=s=>s.length>58||/\b(?:and|nor|or|except|when|at|subgroups?|in|among|versus|vs|relative|after|compared|not|before|per|alone|versus|other|during|along)\b|[()\d][,;]|[/;%,]/.test(s)
const alnum=s=>/^[a-z][a-z0-9'-]{2,}(?: [a-z0-9'-]+){0,5}$/.test(s)&&!noContext(s)
const own=/^(.{3,74}?) (?:is |was |were |are |has been )?(positively|negatively|inversely|directly) (?:associated|correlated|related|linked) (?:with|to) (.+)$/
const odds=/^(?:(?:persons?|women|men|individuals?|subjects?|patients?|children|people) (?:with|exposed to|having) (?:an? )?)?(lower|higher|greater|low|high|heavier|lighter|increased|reduced|elevated|decreased) (.{3,54}?) (?:are|were|have|had|is|was|has) (?:at |associated with )?(?:a |an )?(more|less|higher|lower|greater|increased|reduced|decreased) (?:likely to (?:develop|have|experience|suffer from|get)|(?:risk|likelihood|odds|chance|incidence|rate) (?:of|for)) (.+)$/
const effect=/^(?:consumption of |(?:current |regular )?use of |treatment with )?(.{3,64}?) (?:use |consumption )?(increases?|decreases?|reduces?|raises?|lowers?|decreased|reduced|increased|increasing|lowering) (?:the |an? )?(?:risk|incidence|occurrence|likelihood|rate|odds|prevalence|chance) (?:of|for) (.+)$/
function target(q){
  if(q.length>220||stop.test(q)||alterations.test(q)||/\b(?:compared|than|under|similar|unrelated|genetic|due to|without|because|predicts?|between|statistically|prevented|only|all|every|exclusively|significant\w*)\b/.test(q))return
  const s=q.replace(/\.?$/,'').replace(/\b(?:later in life|in humans|among adults)$/, '').trim()
  const corr=own.exec(s),series=odds.exec(s),a=effect.exec(s)
  if(!corr&&!series&&!a)return
  const l=series?series[2]:(corr||a)[1],r=series?series[4]:(corr||a)[3]
  if(/\b(?:high|higher|low|lower|limited|absence|deficiency|impaired|negative|less|decreas\w*|reduce\w*)\b/.test(l+' '+r))return
  const x=head(l),y=head(r),orientation=series?sign(series[1])*sign(series[3]):sign((corr||a)[2])
  const valid=alnum(x)&&alnum(y)&&x!==y&&x.length+y.length>=10
  if(!valid)return
  return {x,y,orientation,exposure:series?.[1],claim:series?.[3]||(corr||a)[2],type:corr?'association':series?'groups':'effect'}
}
function observed(s){
  if(stop.test(s)||alterations.test(s))return
  const t=definition(s).replace(/^(?:we (?:found|report|observed|demonstrated|showed) that |there was )/,'')
  const m=/^(.{2,78}?) (?:is |are |was |were |has been )?(?:strongly |significantly |independently )?(positively|negatively|inversely) (?:associated|correlated|related) (?:with|to) (.+)/.exec(t)
  if(m&&!/\b(?:increased|low|lower|high|decrease\w*|higher)\b/.test(m[1])){
    const obj=m[3].split(/\s+(?:in|among|based on|after|and|from|for each|by|for the|during|prior to|associated with)\s+|[,;.(]/)[0]
    return {x:head(m[1]),y:head(obj),orientation:sign(m[2]),phrase:m[2],explicit:!qualifier.test(t)&&!/\b(?:and|or|but|while|whereas|for each|comparison|among|in|during|within)\b/.test(t)&&!/[;,(]/.test(t)&&m[3].replace(/[.]+$/,'')===obj}
  }
  const first=/^(increased|decreased|lower|higher|greater|reduced|elevated) (?:risk|incidence|odds|likelihood|rates?) (?:of|for) (.{3,58}?) (?:was |were |is )?(?:found|seen|noted|observed|associated) (?:in people with |with |for )(?:an? )?(increased|lower|higher|decreased|reduced|elevated|greater) ([a-z0-9' -]{3,60})(?= |[.(,;]|$)/.exec(t)
  if(first)return {x:head(first[4]),y:head(first[2]),orientation:sign(first[1])*sign(first[3]),phrase:first[3]+' → '+first[1]}
  // Separate specifications and enumerated examples from the first arm,
  // but do not drop a new treatment or a negated comparison group.
  const u=t.replace(/, (?:particularly|especially|such as|for example) [a-z, -]{3,110}, (?=(?:is|was|are|were)\b)/,' ')
  const link=/^(?:(higher|lower|more|less|heavier|lighter|increased|reduced|greater|decreased|elevated|low|high) )?([^,;:]{2,84}?) (?:was|were|has been|are|is|had|have|has) (?:significantly |independently |strongly |also )?(?:(?:associated|correlated|linked|related) (?:with|to) )?(?:an? )?(increased|reduced|greater|higher|elevated|lower|decreased) (.+)/.exec(u)
  if(link){
    const p=link[4].split(/[.,(;]|\s+(?:in|among|after|with|than|during|compared|versus|and|but|whereas|when|by|relative to)\s+/)[0]
    if(!/\b(?:incidence|risk|rates?|frequency|likelihood|odds|prevalence|hazard|occurrence)\b/.test(p))return
    return {x:head(link[2]),y:head(p),orientation:sign(link[1]||'')*sign(link[3]),phrase:(link[1]?link[1]+' → ':'')+link[3]}
  }
}
function interval(q,t){
  // Limit to one ratio with a confidence interval strictly on one side
  // of the null. A ratio without a comparator or using another variable
  // can only lead to manual reading, never a hard conflict.
  const m=/\b(?:relative risk|odds ratio|hazard ratio) (?:estimate )?for (?:the risk of )?(.+?) (?:comparing .{0,40}?(?:with|having) (high|lower|low|higher) ([a-z-]{4,}) (?:to|with|versus) .{0,30}?(?:with|having) (high|lower|low|higher) ([a-z-]{4,})).{0,125}?\b(?:was|of) (\d+\.?\d*) \(95% (?:confidence interval|ci)[ :,]+(\d+\.?\d*)(?:\s*(?:-|to)\s*)(\d+\.?\d*)/.exec(t)
  if(!m||sign(m[2])===sign(m[4])||head(m[3])!==head(m[5])||head(m[3])!==q.x||head(m[1])!==q.y||+m[7]>+m[6]||+m[6]>+m[8]||+m[7]<=0||+m[7]<=1&&+m[8]>=1)return
  return {x:q.x,y:q.y,orientation:sign(m[2])*(+m[6]>1?1:-1),phrase:m[2]+' / '+m[4]+' '+m[6]+'（'+m[7]+'–'+m[8]+'）'}
}
function riskScope(ctx,d,e,t){
  if(!d||/\b(?:hypothesis|previously|unclear|would|could|might|noted no)\b/.test(t))return
  const seg=t.split(/\b(?:whereas|in contrast|but |while )\b|;/)
  const short=seg[0].split(/\. [a-z]{3,} /)[0]
  if(stop.test(short))return
  const est=observed(short)||interval(d,short)
  if(est&&d.x===est.x&&d.y===est.y&&d.orientation!==est.orientation){
    if(seg.slice(1).some(x=>x.includes(d.x)&&x.includes(d.y)))return
    const hard=d.type==='association'&&est.explicit&&seg.length===1&&ctx.q.includes(d.x)&&ctx.q.includes(d.y)&&/^(?:[a-z0-9 -]{2,46}) (?:was|is|were|are) (?:negatively|positively|inversely) (?:associated|correlated) (?:with|to) /.test(ctx.q)&&!qualifier.test(ctx.q)&&!/(?:risk|odds|chance|incidence)/.test(t+ctx.q)&&!ctx.around(e).some(r=>r.ordinal!==e.ordinal&&plain(r.text).includes(d.x)&&plain(r.text).includes(d.y))
    return {e,kind:'riskOrientation',facet:'按同一组序核对风险',hard,reason:'按 '+d.x+' 的同一高低顺序比较，'+d.y+' 的方向不同。文稿 '+(d.exposure?d.exposure+' → ':'')+d.claim+'，原文 '+est.phrase,ask:'请核实分组、阈值、亚组和风险指标，关联不能直接解释为因果',note:'仅核对同一对变量的关联方向。'}
  }
}

const action=/\b(?:increases?|decreases?|enhances?|improves?|impairs?|reduces?|weakens?|worsens?|accelerates?|slows?|promotes?|stimulates?|inhibits?|delays?|facilitates?|suppresses?)\b/
const negativeVerb=s=>/^(?:worsen|impair|weaken|decreas|reduc|slow|inhibit|suppress|delay)/.test(s)
const classOf=s=>/^(?:worsen|improv|impair)/.test(s)?'functional':/^(?:accelerat|slow|delay)/.test(s)?'speed':/^(?:promot|suppress|inhibit|stimulat|facilitat)/.test(s)?'activity':'quantity'
function axes(ctx,e,t,actionQ){
  const {q,ix}=ctx
  if(!actionQ||stop.test(t)||alterations.test(t)||/\b(?:inferior|invalid|worsening of|tested whether|subject to|other studies|predicted|theoretical|proposed|claimed|suggested|although|may|might|could|except)\b/.test(t))return
  const [,l,verb,r]=actionQ
  const category=classOf(verb)
  const change=/\b(improved|improves|worsened|worsens|impaired|reduced|reduces|decreased|decreases|increased|increases|promoted|suppressed|inhibited|delayed|accelerated|slowed|stimulated|enhanced|enhances|facilitated)\b/.exec(t)
  if(!change||category!==classOf(change[1])||negativeVerb(verb)===negativeVerb(change[1]))return
  const a=t.slice(0,change.index),b=t.slice(change.index+change[0].length).trim()
  if(/\b(?:whereas|albeit|although|control group|rather than|compared with|after|but|unlike|despite|other studies|their)\b/.test(a))return
  if(a.includes(l)&&hasTerm(b,r)&&hasTerm(a,l)){
    const last=a.slice(a.lastIndexOf(l)+l.length).trim()
    if(!/^(?:(?:strongly|significantly|significantly and|treatment|administration|effectively|also|was|is|has|had|have|been|markedly|clearly|treatment has|substantially)[, ]*){0,4}$/.test(last))return
    if(!b.startsWith(r)||/\b(?:induced|associated|arising|without|via)\b/.test(b.slice(0,r.length+12)))return
    if(/\b(?:but|whereas|however|although|nor)\b/.test(b)&&b.split(/\b(?:but|whereas|however|although|nor)\b/).slice(1).some(x=>hasTerm(x,r)))return
    const strict=!actionQ[4]&&b===r+'.'&&definition(a).trim()===l&&category!=='activity'&&!qualifier.test(t+q)&&!/\b(?:and|or|in|by|at|risk|of|affect|high|low|group)\b/.test(q)
    return {e,kind:'orderedMeasure',hard:strict,facet:'动作和受影响指标',reason:'同一对象 '+l+' 对 '+r+' 的方向不同（'+verb+' 与 '+change[1]+'）',ask:'请确认适用条件、实际亚组及具体指标',note:'只比较该句中直接陈述的指标变化。'}
  }
  if(!/(?:treatment|administration|therapy|intervention)$/.test(l)||!/[A-Z]{2}/.test(e.quote))return
  const expanded=l.replace(/ (?:treatment|administration|therapy|intervention)$/,'')
  const direct=[...definitions(ix)].filter(([token,def])=>def.name===expanded&&hasTerm(a,token)&&ctx.around(e).includes(def.row))
  if(direct.length!==1)return
  const [[token,def]]=direct
  const outcome=[...definitions(ix)].filter(([abbr,d])=>r.startsWith(d.name+' ')&&b.startsWith(abbr+r.slice(d.name.length))&&ctx.around(e).includes(d.row))
  if(!outcome.length&&!b.startsWith(r))return
  if(!/\b(?:treatment|administration|received|therapy)\b/.test(a)||/\b(?:and|or|instead|compared)\b/.test(a.slice(a.indexOf(token))))return
  return {e,kind:'twoDefinitions',facet:'处理与结局缩写',reason:'文内缩写可连接到文稿的处理和指标，方向词为 '+verb+' 与 '+change[1],ask:'结合定义句核对处理时长、人群及是否有其他同期处理',links:[[def.row,'处理名称'],[outcome[0]?.[1].row,'指标名称']]}
}
function comparison(ctx,e,t){
  const {q}=ctx
  if(stop.test(q)||stop.test(t))return
  const m=/^([a-z][a-z\d-]+) (?:consistently |systematically |always )?(under|over)estimates?\b/.exec(q)
  if(!m||m[1].length<4||!hasTerm(t,m[1])||!/\b(?:under|over)estimat\w*\b/.test(t))return
  const anchor=ctx.c.text.match(/\(([A-Z\d-]{2,12})\)/)?.[1]
  const direction=/\b(under|over)estimat\w*\b/.exec(t)
  const shared=q.match(/\b[a-z]{6,}\b/g)?.find(k=>!/^over|^under|^system|^consist/.test(k)&&t.includes(k.slice(0,6)))
  if(direction[1]===m[2]||!anchor||!hasTerm(t,anchor.toLowerCase())||!shared||!t.slice(0,direction.index).includes(m[1])||/in contrast|unlike|than|whereas|\band\b.+\bestimated\b/.test(t))return
  return {e,kind:'estimateBias',facet:'估计偏差的方向',reason:'相同测量名称和人群标识下，高估与低估的方向相反',ask:'请核实参照指标、校正方法和推测语气'}
}
function definedEffect(ctx,e,t){
  const {q,ix}=ctx
  const m=/^([a-z0-9 -]{8,70}) is (?:an? )?(ineffective|effective) (?:therapy|treatment|intervention) (?:for|in) ([a-z0-9 -]{4,48})\.?$/.exec(q)
  if(!m||!hasTerm(t,m[3])||!/[A-Z]{2,}/.test(e.quote)||stop.test(t))return
  const def=[...definitions(ix)].find(([short,name])=>hasTerm(t,short)&&name.name===m[1]&&hasTerm(plain(name.row.text),m[3])&&ctx.around(e).includes(name.row))
  if(!def||m[2]==='effective')return
  const [short,name]=def
  const tail=t.slice(t.indexOf(short)+short.length)
  if(!/^ (?:are|is|was|were|proved|appeared|seems?) (?:more effective|superior|beneficial|effective|efficacious)\b/.test(tail))return
  const actual=ctx.around(e).find(r=>hasTerm(plain(r.text),short)&&/\b(?:improved?|better|improvements?|improves)\b/.test(plain(r.text))&&!stop.test(plain(r.text))&&!ctx.blocked(r.text,r.after))
  if(!actual)return
  return {e,kind:'relativeBenefit',facet:'相对优势和绝对效应',reason:'文稿称无效，原文在同一适用范围给出相对优势和改善的结果',ask:'核实对照治疗及各分项。相对优于某一对照不能单独确定绝对疗效',links:[[name.row,'缩写和研究对象'],[actual,'具体改善结果']]}
}
export function endpoints(ctx){
  const {q,candidates}=ctx
  if(q.length>270||!/^[a-z]/.test(q)||stop.test(q))return
  const risk=/\b(?:risk|incidence|likelihood|rates?|odds|prevalence|likely|associated|correlated|related|chance|frequency|linked|occurrence)\b/.test(q)
  const d=risk&&target(q),measure=action.test(q)&&!alterations.test(q)&&!/\b(?:and|or|among|more than|compared|versus|without)\b/.test(q)
  const pair=measure&&/^([a-z][a-z0-9-]+(?: (?:[a-z0-9-]{3,20})){0,4}) (increases?|decreases?|enhances?|improves?|impairs?|reduces?|weakens?|worsens?|accelerates?|slows?|promotes?|stimulates?|inhibits?|delays?|facilitates?|suppresses?) (?:the )?([a-z][a-z'-]+(?: [a-z0-9-]+){0,6}?)( (?:among|in|during|after|under|by) .+)?\.?$/.exec(q)
  const bias=/\b(?:over|under)estimat\w*/.test(q)
  const efficacy=q.includes('ineffective')
  if(!d&&!bias&&!efficacy&&(!pair||pair[3].length<5||!alnum(pair[3])))return
  for(const e of candidates)if(ctx.ok(e)){
    const t=ctx.txt(e)
    const m=d&&riskScope(ctx,d,e,t)||pair&&axes(ctx,e,t,pair)||bias&&comparison(ctx,e,t)||efficacy&&definedEffect(ctx,e,t)
    if(m)return m
  }
}
