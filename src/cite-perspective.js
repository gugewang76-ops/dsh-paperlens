import {hasTerm} from './cite-denotation.js'
// Linguistic transformations that preserve the named arguments but do
// not establish equal study populations or an exact comparison. Emit
// review cues only. No agent names or disease dictionaries are needed.
const scene=/\b(?:doubt\w*|retract\w*|mislead\w*|wrong|contrary|earlier|theor\w*|unknown|initially|cause of|question\w*|claims?|propose[sd]?|assuming|denie[ds]|presum\w*|whether|opposed to|no longer|designed|aimed|plan(?:ned|s)?|excluded|historical|unconfirmed|hypothe\w*|lack of evidence|no evidence|no clear|no direct|not significant|neither|non-?significant|significant only|however|instead|whereas|except|previously|contradict\w*|alleg\w*|rather than|differ\w* from|unlike|insufficient|without|inconsistent|not necessarily|placebo group|preclinical|in vitro|simulation|modelled|including but not|in the absence of)\b|[?？;]/
const stateWord='effective|beneficial|helpful|safe|dangerous|harmful|toxic|useful|reliable|common|rare|frequent|uncommon|necessary|possible|feasible|available|protective|reversible|significant|disruptive|detrimental|essential|important'
const stateQ=new RegExp('^([a-z0-9][a-z0-9 -]{2,55}) (?:is|are|was|were) ((?:not |never )?)('+stateWord+')(?: (?:for|in|to|against) (?:the )?([a-z0-9][a-z0-9 -]{2,42}))?[.]?$')
const stateResult=new RegExp('\\b(?:is|are|was|were|proved(?: to be)?|remains?|found to be|shown to be) (not only |not |never |also )?(?:(?:[a-z-]+ ){1,2}but (?:also )?)?(?:a |an |highly |particularly |very |extremely )?('+stateWord+')\\b','g')
const dual=new Set([['beneficial','harmful'],['helpful','harmful'],['safe','dangerous'],['common','rare'],['common','uncommon'],['frequent','rare'],['beneficial','detrimental']].flatMap(([x,y])=>[x+' '+y,y+' '+x]))
function descriptor(q,e,t,{soft}){
  const m=stateQ.exec(q)
  if(!m||!hasTerm(t,m[1])||m[4]&&!hasTerm(t,m[4])||soft.test(t)||/\b(?:or|and|not all|always|only|all|against|specifically|combination|than|any|controversial|more|less|absence)\b/.test(q))return
  const role=t.slice(0,t.indexOf(m[1]))
  if(/\b(?:of|alternative to|substitute for|replacement for|instead of|without|treatment for|patients? with|in response to|protect against|associated with|reduces?) $/.test(role))return
  const clause=t.slice(role.length+m[1].length)
  const core=[...clause.matchAll(stateResult)]
  if(core.length!==1||!/^(?: (?:disease|pandemic|treatment|therapy|test|method|technique|approach|condition|procedure|intervention|substance|symptom))? $/.test(clause.slice(0,core[0].index)))return
  const v=core[0],negated=/^(?:not |never )$/.test(v[1]||'')&&!/\bbut\b/.test(v[0])
  if(negated===!!m[2]?(!dual.has(m[3]+' '+v[2])||negated):v[2]!==m[3])return
  const remainder=clause.slice(v.index+v[0].length)
  if(m[4]&&!new RegExp('^ (?:for|in|to|against) (?:the )?'+m[4]+'(?=[., ]|$)').test(remainder)||/\b(?:but not|misleading|not true|incorrect|should|less|than|only among|if|whereas|although|refuted|unless)\b/.test(remainder))return
  if(!m[4]&&!/^[., ]*$/.test(remainder))return
  return {e,kind:'attributeScope',facet:'性质判断与否定范围',reason:'同一对象的性质判断不一致，需辨明否定词修饰的是性质还是并列结构',ask:'核对人群、条件和程度，不能将某一场景的描述扩展为普遍结论'}
}
// A change in the number of deaths may reflect a different denominator.
// Even with the same direction of benefit it can only justify a review.
const fatal=/\b(?:mortality|deaths?|survival|fatalit(?:y|ies))\b/
const changed=/\b(improv(?:ed?|es|ing)|increase[sd]?|increasing|higher|raises?|raised|elevated|reduce[sd]?|reducing|lower(?:ed|s|ing)?|decrease[sd]?|decreasing|fewer|worse|worsen(?:ed|s)?|declined?|better|greater|prolong(?:s|ed)?) (?:the )?(?:(?:rate|risk|odds|number|incidence) of )?(?:all-cause |overall )?(survival|death(?:s)?|mortality|fatalit(?:y|ies))\b/g
function benefit(d){
  const higher=/^(?:improv|increas|higher|rais|greater|elevated|better|prolong)/.test(d[1])
  return (d[2]==='survival')===higher
}
const exp=/\b(?:risk factor|inhibitor|blockade|blocking|inhibiting|loss|knockout|removal|lack|overexpression|deletion|deprived|withdrawal|insufficient|untreated|deficie\w*|absence|cessation|low|high|fewer patients|independently|neither|mortality benefit|co-administr\w*)\b/
function complementary(s,e,t,{no,anchors,matchAll}){
  if(!fatal.test(t)||no.test(t)||exp.test(t)||exp.test(s)||/\b(?:objective|goals?|might|could|would|associated with|compared|as opposed|predicted|if|whether|targeting|preliminary|cancer-free|event-free|progression-free|disease-free|cause-specific|survival analysis|discharge|hazard ratio|jointly|plus|combined|combination|subgroup|group of)\b/.test(s+' '+t))return
  const inside=/\b(improve[sd]?|increases?|reduces?|decrease[sd]?|lowers?) ([a-z][a-z0-9-]{3,32}) (survival|mortality)\b/.exec(s)
  if(inside){
    if(!hasTerm(t,inside[2])||/^(?:short|long|later|daily|overall|average|patient|patients|general|individual|mean|infant|early|yearly|normal|late|maternal|all-cause|total|specific|clinical|initial|other)$/.test(inside[2])||/-free$/.test(inside[2]))return
    s=s.replace(inside[0],inside[1]+' '+inside[3])
  }
  const [q,...other]=s.matchAll(changed),[r,...more]=t.matchAll(changed)
  if(!q||!r||other.length||more.length||q.index<3||q[2]===r[2]||(q[2]==='survival')===(r[2]==='survival'))return
  const head=s.slice(0,q.index),denied=/\b(?:can ?not|does not|did not|will not|never|is unable to|fails? to|failed to) $/.test(head)
  if(no.test(s)!==denied||denied&&(/\b(?:shown|found|observed|evidence|significan\w*)\b/.test(s)||!benefit(q)))return
  if((denied?!benefit(q):benefit(q))===benefit(r))return
  const x=head.replace(/\b(?:can ?not|does not|did not|will not|never|is unable to|fails? to|failed to|can|may|will|use of|taking|treatment with|therapy with|treatment|administration of|administration|significantly|effectively|use)\b/g,' ').trim()
  if(!/^[a-z][a-z0-9-]{2,30}(?: [a-z0-9-]{1,18})?$/.test(x)||/^(?:only|any|almost|more|no|the|using|without|including|on|low|high|current|combined|early|among|after|before) /.test(x))return
  if(!hasTerm(t,x)||!hasTerm(t.slice(0,r.index),x))return
  const at=t.indexOf(x),slot=t.slice(at+x.length,r.index)
  if(/\b(?:cessation|discontinuation|suspension|withdrawal|loss|absence|lack|reduction|inhibition|removal) of $/.test(t.slice(0,at))||/\b(?:stopping|reducing|ending|suspending|withholding|discontinuing|blocking|replacing) $/.test(t.slice(0,at)))return
  if(slot.length>90||!/^ (?:[a-z-]+ )*$/.test(slot)||!slot.trim().split(' ').every(k=>/^(?:|has|had|was|is|been|found|shown|to|be|significantly|substantially|effectively|effective|in|use|can|may|also|a|for|treatment|therapy|that|resulted|led|observed)$/.test(k)))return
  const qtail=s.slice(q.index+q[0].length)
  const qualifiers=anchors(qtail.replace(/\b(?:therapy|significantly|can|not|cannot|will|did|does|unable|failed|never|cause|any|administration|fail|receiving)\b/g,' '))
  if(qualifiers.length&&!matchAll(qualifiers,anchors(t)))return
  if(/\b(?:hours?|weeks?|years?|days?|months?|long[ -]term|short[ -]term)\b/.test(qtail)||/\b(?:more than|or|except|specifically|exclusively|only|because)\b/.test(t))return
  return {e,kind:'survivalContrast',facet:'生存与死亡指标的方向',reason:'一处描述生存，另一处描述死亡，两者提示的获益方向可能不一致',ask:'核对时间窗、分析人群、分母与删失。死亡人数、死亡率和生存期不能直接换算'}
}
const opposedVerbs={activates:'inactivation|deactivation|inhibition',inactivates:'activation',deactivates:'activation',inhibits:'activation|stimulation|induction',stimulates:'inhibition|suppression',suppresses:'activation|induction',promotes:'inhibition|suppression|repression',induces:'repression|suppression|inhibition',represses:'induction|activation',increases:'reduction|decrease',reduces:'increase|elevation',decreases:'increase|elevation',enhances:'suppression|inhibition'}
const namedPredicate=new RegExp('^(?:the )?([a-z][a-z0-9-]{2,25})(?: gene| treatment| intervention| therapy)? ('+Object.keys(opposedVerbs).join('|')+') (?:the )?([a-z][a-z0-9 -]{1,79})(?: \\(([a-z][a-z0-9-]{1,24})\\))?[.]?$')
function nounRelation(m,e,t,{soft,no,separate}){
  if(!m||soft.test(t)||no.test(t)||exp.test(t)||separate.test(t)||/\b(?:and|or|except|among|as|independent|group|before|after|above|below|during)\b/.test(m[3])||/\b(?:blocked|inhibitor|after|prevents?|investigate\w*|tested|to examine|would|alleged|without|propose\w*|noted previously|studied|examined|in response)\b/.test(t))return
  const [,actor,op,full,abbr]=m
  const entity=abbr||full
  if(entity===actor||!hasTerm(t,actor)||!hasTerm(t,entity))return
  if(abbr&&(!/\d/.test(abbr)&&abbr.length<3||abbr.length>=full.length))return
  // Use a literal argument string and require explicit "of B by A".
  const item=new RegExp('\\b(?:'+opposedVerbs[op]+') (?:of|in) (?:the )?'+entity+' by (?:the )?'+actor+'(?= |[,.:;]|$)').exec(t)
  if(!item||/\b(?:inhibits?|inhibited|prevented|prevention of|effects? of|role of|ability to|unable to|importance of|inhibition of|evidence against|failed to find|hypothesized|reduces?|reduced|reduction of)\s*$/.test(t.slice(0,item.index)))return
  const tail=t.slice(item.index+item[0].length)
  if(/^\s+(?:inhibition|blockade|silencing|deficiency|defects?|mutation|deletion|family|antibod\w*|protein loss|was not|appeared|and|or|lack|fragments?|plus|together)\b/.test(tail))return
  return {e,kind:'nominalContrast',facet:'施事与受事次序',reason:'原句以名词短语说明谁作用于谁，关系方向与文稿可能相反',ask:'请核实简称、实际干预与作用对象。同一词根不能证明条件完全相同'}
}

export function extraRelations(ctx,language){
  const {q,candidates}=ctx
  if(q.length>155||!/[a-z]/.test(q)||scene.test(q)||/\b(?:may|might|suggest\w*|if|can be|expected|potential\w*|seems?|claim\w*|probably|previously|formerly|would|could|not sure|putative|measured|contested|simulat\w*|according to)\b/.test(q))return
  const st=stateQ.test(q),ft=fatal.test(q),m=namedPredicate.exec(q)
  if(!st&&!ft&&!m)return
  for(const e of candidates){
    if(!ctx.ok(e)||e.quote.length>930||e.coverage<.11)continue
    const t=ctx.txt(e)
    if(scene.test(t))continue
    const x=st&&descriptor(q,e,t,language)||ft&&complementary(q,e,t,language)||m&&nounRelation(m,e,t,language)
    if(x)return x
  }
}

// An alternative named after "to" is not the subject. A diagnosis
// after "patients with" need not be the endpoint of a treatment.
export function wrongAttribute(q,t){
  if(!/\b(?:alternative to|substitute for|replacement for|instead of|(?:participants|individuals|patients|people|subjects|adults|children) with)\b/.test(t))return
  const m=stateQ.exec(q)
  if(!m||!hasTerm(t,m[1])||!hasTerm(t,m[3]))return
  if(new RegExp('^(?:the |an? )?(?:alternative to|substitute for|replacement for) '+m[1]+' (?:is|was|were|are) (?:not )?'+m[3]+'[.]?$').test(t))return '该性质描述替代方案，不能归给原方案'
  if(m[4]&&hasTerm(t,m[4])&&t.startsWith(m[1]+' ')){
    const target=/\b(?:effective|beneficial|helpful|safe|useful|harmful) for ([a-z0-9 -]{2,45}?) (?:in|among) (?:participants|individuals|patients|people|subjects|adults|children) with ([a-z0-9 -]{2,45})[.]?$/.exec(t)
    if(target&&target[2]===m[4]&&!hasTerm(target[1],m[4]))return '文稿核对的结局在原句中仅用于限定人群，实际评估的是另一项结局'
  }
}
