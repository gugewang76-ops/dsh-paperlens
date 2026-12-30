import {fold} from './cite-core.js'
// Guard the distinction between the words used in a paper and the
// proposition its authors actually endorse. No rule here grants support.
const expectation=/\b(?:expect(?:ed|s)?|assum(?:ed|es?)|anticipat(?:ed|es?)|predicted|posit(?:ed|s)?|postulat(?:ed|es?)|propos(?:ed|es?)|theori[sz](?:ed|es?)|speculat(?:ed|es?)|suppos(?:ed|es?)|conjectur(?:ed|es?)|presum(?:ed|es?)|argu(?:ed|es?)|suspect(?:ed|s)?) (?:that|whether)\b|\b(?:premise|assumption|belief|hypothesis|notion|theory|expectation|prediction|speculation|idea|possibility|perception|opinion|proposition) (?:that|of)\b|\b(?:predicted|projected|anticipated|simulated|expected) (?:benefit|decrease|reduction|increase|improvement|effect|outcome)\b|(?:预期|预计|推测|推想|假定|假设|猜测|猜想|预想|预设|期待|(?:我们|作者|研究者|团队|本文|本研究)预测|预测(?:将|会|可能|未来)|有望|提出.{0,8}设想|推断是否)/
const unresolved=/\b(?:remains?|remain(?:ed)?|has yet) to (?:be )?(?:seen|determined|proven|known|investigated|established|demonstrated|confirmed|verified|evaluated|decided|tested|assessed|resolved|validated|investigate|clarify|show)\b|\b(?:raises? the question|an? open question|in doubt|premature to|not yet known|not yet clear|yet to be|yet unknown|would have to|cannot exclude|could not exclude|cannot be excluded|question(?:ed|s)? (?:the |whether)|cast(?:s)? doubt|call(?:ed|s)? into question|subject to debate)\b|(?:仍待|尚待|有待|尚需|仍需|需要)(?:后续|更多|进一步|继续)?(?:证明|证实|明确|验证|确认|探讨|考察|检验)|(?:尚早|为时过早|仍是未知|仍存疑|不能排除|无法排除|备受质疑)/
const rejected=/\b(?:unsubstantiated|unsupported|unproven|disproved|refuted|contradicted|unfounded|unjustified|unverified|unconfirmed|erroneous|misconception|incorrect|false|dismissed|rejected|unconvincing|falsified|disputed)\b(?! (?:discovery|positive|negative|alarm|rate|memory|classification))|\b(?:refut(?:e[ds]?|ing)|reject(?:ed|s)?|disprov(?:e[ds]?|ing)|contradict(?:ed|s)?|challenge[ds]?|cast doubt on) (?:the |our |an? |this |these )?(?:conclusion|claim|assumption|idea|view|suggestion|evidence|notion|result|hypothesis|theory|finding|argument|assertion)|\b(?:evidence|support|proof|confirmation|replication|validation|justification)\b.{0,200}\b(?:is|was|were|remains?|are) (?:still |almost |entirely |largely |generally )?(?:absent|missing|weak|scant|dubious|equivocal|sparse|unconvincing|elusive|unavailable|negligible)\b|\b(?:little|scant|mixed|inconsistent|weak|conflicting|equivocal|contradictory|inconclusive|no compelling) (?:direct |empirical |scientific |credible )?(?:evidence|data|support|proof|findings)\b|(?:未|不|没有|未能|难以|无法)(?:再|能|完全)?(?:得到|获得|受到|获|被)(?:可靠|有力|实证|本研究|研究结果|数据|进一步|实验|重复|有效|直接|充分|的){0,4}(?:支持|证实|验证|证明|确认|认可|复现|重现)|(?:观点|假设|结论|说法|论断|命题|主张)(?:是|已被|被|遭到|并|并不|不|无法|缺乏|尚未|仍|没有|未被){0,3}(?:推翻|质疑|证伪|否定|错误|误解|不成立|站不住脚|依据不足|缺少依据)|(?:反驳|推翻|证伪|驳斥)(?:了)?(?:这一|上述|这个|该|有关)?/
const perceived=/\b(?:participants?|patients?|subjects?|respondents?|informants?|students?|interviewees?|caregivers?|parents?|responders?|clinicians?|survey respondents?)\b.{0,48}\b(?:believ(?:ed|es?)|thought|hope[ds]?|felt|perceiv(?:e[ds]?)|assum(?:ed|es?)|anticipat(?:ed|es?)|agreed|expect(?:ed|s)?|were asked|were told|were informed)\b|\b(?:attitudes? (?:toward|about)|perceptions? of|self-reported belief|were asked (?:to|if|whether))\b|(?:患者|受访者|受试者|参与者|被试|被调查者|家长|学生|调查对象|志愿者).{0,16}(?:认为|觉得|相信|期望|预想|预期|猜测|以为|被问及|被告知)|(?:调查|问卷|询问|访谈|了解).{0,30}是否/
const adjustment=/\b(?:vanish(?:ed|es)?|disappear(?:ed|s)?|was (?:completely )?(?:lost|reversed|eliminated|abolished|attenuated|not reproducible)|were (?:lost|reversed|attenuated)|no longer (?:statistically )?(?:evident|detectable|replicable|observed|apparent|seen|significant|present)|(?:failed|unable) to (?:replicate|confirm|reproduce)|(?:did|could) not (?:be )?(?:replicate|confirm|reproduce|hold|persist|survive|remain|detect)\w*|not (?:reproducible|replicable|maintained|robust|sustained))\b|(?:消失|逆转|不再成立|未能重现|未被复现|不再(?:显著|存在)|不稳定|不稳健|未通过验证|未得到重复)/
const corrective=/\b(?:replication|adjust(?:ed|ment)|multivaria(?:te|ble)|validation|confirmatory|final analysis|independent sample|sensitivity analysis|additional analysis|subsequent analyses|further analyses|controlling for|correction for|intention[- ]to[- ]treat)\b|(?:复现|调整|校正|多因素|独立验证|独立样本|验证队列|最终分析|敏感性分析)/
const link=/^(?:by contrast|in contrast|but\b|although\b|however\b|whereas\b|on the other hand|in fact|nonetheless|yet\b|instead\b|conversely|despite|after |upon |following |when |nevertheless|(?:the |this |these |those |such )?(?:association|relationship|effect|difference|finding|observation|pattern|result|trend|conclusion|link|benefit|reduction|improvement|increase|signal|correlation)s?\b|it |this |these |该|这些|此|然而|而|但|相反|在|上述|调整|校正|复查|纳入|进一步)/
const sample=/\b(?:in silico|simulat(?:ion|ions|ed|ing)|theoretical model|computer model|model prediction|mathematical model|hypothetical|model[- ]based scenario|forecast(?:ing|s|ed)?)\b|(?:模拟|仿真|理论模型|假想|虚拟队列|计算模型|计算机预测|模型预测)/
const joined=/\b(?:in combination with|combined with|plus|as an? adjunct to|added to|adjunctive|together with|along with|paired with|concomitant with|combination of|combined effect of|co[- ]?administration|coupled with|and \w+(?: \w+){0,4} (?:in combination|together|jointly|in tandem|combined))\b|(?:相结合|结合使用|联合(?:应用|使用|干预|治疗|给药)?|配合使用|合并用药|共同干预|协同作用|组合干预|同时接受|合用)/
const contrast=/\b(?:rather than|as opposed to|instead of|in lieu of|but not|not in (?:the|a)|not among|except (?:among|in|for)|instead,)\b|(?:而非|而不是|并非|但不包括|除外|仅见于|而未见于)/
const extrapolate=/\b(?:per[- ]protocol|completers? only|post[- ]hoc|exploratory (?:subgroup|analysis)|pilot (?:study|trial|cohort)|subset analysis|subgroup analysis|responders? only|interim (?:analysis|results?))\b|(?:仅(?:在|有|限|对|见于)|亚组分析|事后分析|探索性分析|中期分析|预实验|预试验|符合方案集|完成者分析)/
const attributive=/\b(?:absence of|lack of|deprivation of|withdrawal of|avoidance of|without|cessation of|depletion of|deficiency of|inhibition of|inactivat(?:ion|ing) of|inhibiting|blocking|removal of|stop(?:ped|ping)?)\b|(?:缺少|缺乏|剥夺|抑制|阻断|撤除|停止|缺失)/
const preventLoss=/\b(?:prevent(?:s|ed|ing)?|inhibit(?:s|ed|ing)?|attenuat(?:e[ds]?|ing)|suppress(?:es|ed|ing)?) (?:an? |the |further )?(?:decline|decrease|reduction|loss|increase|rise|elevation|improvement)\b|(?:避免|阻止|抑制|防止|缓解|减缓|减轻|延缓).{0,12}(?:下降|上升|增加|减少|降低|提高|丢失|损失|减退)/
const intentional=/\b(?:improves?|improved|increases?|increased|reduced?|reduces|lowered|decreased|decreases?|prevents?|induces?|led to|inhibits?|promotes?|causes?|makes?|leads? to)\b|(?:使|提高|促进|降低|改善|有效|减少|引起|导致|预防|抑制|增加|升高)/
const association=/\b(?:in (?:a|this|an|the|our) (?:retrospective|observational|prospective cohort|cross-sectional|case-control)|observational (?:study|data|cohort)|cohort study|case-control study|was observed in (?:participants|people|adults|patients|individuals) with|in (?:participants|people|adults|patients|individuals) with a history of)\b|(?:观察性研究|回顾性研究|队列研究|病例对照|横断面)/
// Explicit named comparators only. Keep "versus" and reference-first
// clauses in a common target/reference order.
const armName=label=>({ '运动':'exercise','对照':'control','安慰剂':'placebo','训练':'training','干预':'treatment','疗法':'therapy','治疗':'treatment','处理':'treatment','实验':'experimental','干预组':'treatment','intervention':'treatment'}[label]||label)
export function armOrder(text){
 const re=/(?:\b(?:group|arm|cohort)\s+([a-z]\d{0,2})\b|\b(placebo|exercise|training|treatment|intervention|control|experimental|therapy)\s+(?:group|arm|cohort)\b|([a-z]\d{0,2}|运动|训练|对照|安慰剂|干预|治疗|实验|处理)\s*组)/g
 const arms=[...text.matchAll(re)].slice(0,4)
 if(!arms.length)return null
 const ids=arms.map(x=>armName(x[1]||x[2]||x[3]))
 if(ids.length===1)return {group:ids[0],other:''}
 if(ids.length!==2||ids[0]===ids[1])return null
 const before=text.slice(0,arms[0].index),between=text.slice(arms[0].index+arms[0][0].length,arms[1].index)
 const referenceFirst=/(?:compared (?:to|with)|(?:in )?comparison (?:to|with)|relative to|相较于?|相比于?|对比|较之?)\s*(?:the )?$/.test(before)||/(?:与|和|相对)\s*$/.test(before)&&/^(?:相?比|相比之下|相比较)/.test(between.trim())
 if(referenceFirst)return {group:ids[1],other:ids[0]}
 if(/\b(?:than|vs|versus|relative to|compared (?:to|with))\b|(?:高于|低于|多于|少于|优于|劣于|相较|与|比)/.test(between))return {group:ids[0],other:ids[1]}
 return null
}
const designing=/\b(?:power(?:ed)?|sample size (?:calculation|estimate)|designed|intended|planned|planning)\b.{0,75}\b(?:detect|attain|evaluate|identify|compare|show|determine|investigate|achieve|demonstrate|verify|estimate|observe)\b|\b(?:did not|never|could not) (?:directly )?(?:test|assess|examine|evaluate|verify|study|investigate|measure)\b|\b(?:often|widely|commonly) (?:claimed|believed|asserted|assumed|argued)\b|(?:样本量估算|检验效能|统计功效|预期效果|希望|预估|无法评估|没有测量|未测量|未经检验)/
const nullified=/\b(?:did not hold|was not (?:supported|upheld|borne out)|were not (?:supported|upheld)|(?:effect|finding|difference|result|association|estimate) (?:was|became) null|no (?:clear |significant |additional |clinically meaningful )?(?:benefit|advantage|superiority)|not (?:after|when) (?:further |statistical )?(?:correction|adjustment|adjusting|correcting)|return(?:ed)? to baseline|overturned|no longer detectable)\b|(?:回到基线|恢复至?基线|被推翻|未见优势|校正后不显著|不再有统计学意义)/
const restrictedNumber=/\b(?:maximum (?:decrease|increase|reduction|gain|amount|effect|improvement)|at most|as much as|up to)\b|(?:最(?:多|高|大|低|少)(?:可达|减少|降低|上升|下降|降幅|增幅|提高|增加|达到|为|仅为)?|高达|至多|上限|不超过)/
export function frameChecks(q,e,next,claim,row,ctx){
 const cautions=[]
 const add=s=>{if(!cautions.includes(s))cautions.push(s)}
 let uncertain=false
 if(expectation.test(e)||unresolved.test(e)||designing.test(e)){
   add('原文提出的是预期、假设或尚待验证的观点，不能当作研究结果')
   uncertain=true
 }
 if(rejected.test(e)){
   add('作者质疑该说法或认为证据薄弱，请核查原文是否采纳这一观点')
   uncertain=true
 }
 if(perceived.test(e)){
   add('这里报告的是受访者看法、预期或问题，不能直接当作实测效果')
   uncertain=true
 }
 const nextHead=next.slice(0,100)
 const arms=armOrder(q),sourceArms=armOrder(fold(row.focus))
 if(arms&&sourceArms&&arms.group!==sourceArms.group&&sourceArms.other===arms.group&&arms.other!==sourceArms.group){
   add('文稿的研究组在原文中是比较基准，不能把另一组的结果归给它')
   uncertain=true
 }
 if(claim.values.length&&restrictedNumber.test(e)&&!restrictedNumber.test(q)&&!claim.values.some(c=>row.values.some(v=>v.outcome&&v.outcome===c.outcome&&v.k===c.k&&v.op==='<='&&c.op==='='&&c.value>v.value)))add('原文报告上限或极值，不能直接当作平均值或确定的变化量')
 if(!nullified.test(q)&&(nullified.test(e)||nullified.test(next)&&(link.test(nextHead)||corrective.test(nextHead))))add('完整语境还提及效果减弱、未见优势或后续未获支持')

 if((adjustment.test(e)&&corrective.test(e)||adjustment.test(next)&&(link.test(nextHead)||corrective.test(nextHead)))&&!adjustment.test(q)){
   add('复核、随访或调整后结论可能改变，请核对最终分析和相邻句')
 }
 if(sample.test(e)!==sample.test(q))add('需区分模拟、模型预测和实际观测')
 if(contrast.test(e)&&!contrast.test(q)&&!/并非.{1,25}的(?:必要|充分)(?:条件)?/.test(e))add('原文明确排除了某个比较对象，请核对结论适用范围')
 if(joined.test(e)&&!joined.test(q)&&!claim.p.assoc)add('原文涉及联合干预，不能直接归因于单一因素')
 if(extrapolate.test(e)&&!extrapolate.test(q))add('原文限定于探索性分析、中期结果或特定样本，需注明适用范围')
 if(association.test(e)&&!claim.p.assoc&&!claim.p.tentative&&intentional.test(q)&&!association.test(q))add('原文为观察性比较，不能据此单独确认干预效果')
 if(!claim.p.assoc&&!claim.p.neg&&claim.p.sign&&!claim.p.tentative){
   if(preventLoss.test(e)!==preventLoss.test(q))add('阻止下降或减缓变化与直接上升、下降含义不同')
   if(row.p.neg&&attributive.test(e)&&!attributive.test(q))add('否定或缺少的是干预本身，请核对是否比较了相反的暴露条件')
 }
 return {cautions,uncertain}
}
// Align only short, explicit English subject/verb/object frames. Avoid
// treating a by-amount as an agent or inferring omitted subjects.
const roleKey=s=>s.replace(/\b(?:a|an|the)\s+/g,'').replace(/[^\p{L}\d]/gu,'')
function simpleFrame(s){
  const t=s.replace(/[\s.!?;。]+$/,'').replace(/\b(?:statistically|significantly|significant|markedly|slightly|strongly|substantially)\b/g,'').replace(/\s+/g,' ').trim()
  if(t.length>160||/\b(?:while|not|either|neither|nor|whereas|if|but|and|may|can|could|might|possibly|only|after|before|among|during|between|from|versus)\b|[,;:%]/.test(t))return null
  const pass=/^(.{2,70}?) (?:are|were|is|was|has been|have been) (increased|enhanced|reduced|decreased|lowered|improved|prevented|promoted|caused|inhibited|suppressed|induced|elevated|stimulated|activated) by ([a-z][\w -]{1,65})$/.exec(t)
  if(pass)return {agent:roleKey(pass[3]),target:roleKey(pass[1]),passive:true}
  const active=/^(.{2,65}?) (?:increase[ds]?|enhance[ds]?|reduce[ds]?|decrease[ds]?|lower(?:ed|s)?|improve[ds]?|prevent(?:ed|s)?|promote[ds]?|cause[ds]?|inhibit(?:ed|s)?|suppress(?:ed|es)?|induce[ds]?|elevate[ds]?|stimulate[ds]?|activate[ds]?) (.{2,70})$/.exec(t)
  if(active&&!/^(?:by|to|in|from|of|among|at|after)\b/.test(active[2]))return {agent:roleKey(active[1]),target:roleKey(active[2]),passive:false}
  return null
}
export function passiveRoles(q,e){
 const a=simpleFrame(q),b=simpleFrame(e)
 if(!a||!b||a.passive===b.passive||!a.target||!a.agent||a.agent===a.target)return ''
 if(a.agent===b.agent&&a.target===b.target)return 'aligned'
 if(a.agent===b.target&&a.target===b.agent)return 'reversed'
 return ''
}
