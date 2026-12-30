import {frameChecks,passiveRoles} from './cite-frame.js'
import {fold} from './cite-core.js'
// Linguistic scope is assessed on the complete sentence, including qualifiers
// split from the selected clause. Never promote a hypothesis or study aim.
const proposed=/\b(?:aim(?:ed|s)?|objective|purpose|goal|hypothes(?:is|es|ized|ize)|designed|intend(?:ed)?|planned|plan|protocol|will (?:study|examine|evaluate|test)|whether|if)\b|(?:研究目的|旨在|本研究拟|我们拟|为了评估|是否|假设|拟探讨|拟评价|计划|期待|研究问题|提出猜想|验证能否)/
const purposeWord=/\b(?:aim(?:ed|s)?|objective|purpose|goal|hypothes(?:is|es|ized|ize)|designed|intend(?:ed)?|planned|plan|protocol|will (?:study|examine|evaluate|test))\b|研究目的|旨在|我们拟|本研究拟|假设|拟探讨|拟评价|研究问题/
const interrogative=/\b(?:test|investigat|explor|examin|assess|evaluat|determin|studi|ascertain|address|ask)\w* (?:the question of )?(?:whether|if)\b|\b(?:whether|if) (?:or not )?.{0,105}\b(?:unclear|unknown|unproven|uncertain)\b|(?:研究|评估|探讨|验证|考察|比较|检验).{0,26}是否/
const denial=/\b(?:evidence|support|proof|data|basis|indication)\b[^.;!?]{0,330}\b(?:is|are|was|were|remains?|has been|had been|seems?)\s+(?:still |entirely |largely |completely )?(?:lacking|absent|missing|limited|insufficient|inconclusive|unavailable)\b|(?:证据|依据|数据).{0,55}(?:尚不充分|仍不充分|尚缺乏|仍然缺乏|并不存在|尚缺|尚不足|不足以证明)|\b(?:remains?|is|was|are|were) (?:limited|inadequate|insufficient(?! for\b)|unresolved|inconclusive|uncertain)\b|\b(?:no |scant |little |lacking |limited |insufficient |inadequate |inconclusive |absence of (?:any )?)(?:(?:statistically )?significant |convincing |reliable |conclusive |direct |consistent |strong |robust |clear |credible |supporting )*(?:evidence|proof|support|data|information|basis|reason)(?:\b|$)|\b(?:there is|there was|we found) (?:not enough|no indication)|\b(?:cannot|can not|could not|do not|does not|did not|unable to|fail(?:ed|s)? to|never|haven['’]t|hasn['’]t|didn['’]t) (?:rule out|conclude|replicate|reproduce|confirm|assert|establish|show|prove|support|determine|demonstrate|substantiate|verify|say|assume|infer)\b|\b(?:was|were|is|are|could|has|have) (?:not|never) (?:been |be )?(?:reproduced|replicated|established|supported|confirmed|validated|demonstrated|proven)\b|\b(?:unclear|unknown|uncertain|inconclusive|controversial|remains? to be shown|contrary to|not necessarily|not possible to|should not be interpreted)\b|(?:缺乏|尚无|并无|未发现|未找到|没有|不足以|缺少)(?:任何|明确|足够|有力|充分|直接|确切|统计学)?(?:的)?(?:证据|数据|依据|支持|证明)|(?:尚?不|尚未|不能|无法|未能|难以|不足以|未|不能据此)(?:证明|证实|确认|确定|认定|支持|复现|重复|得出|排除|判断|推断|断言|说明)|有待(?:验证|证实)|证据不足|结论不一|尚不清楚|尚不明确|仍有争议/
const only=/\b(?:only|restricted to|limited to|confined to|exclusively|subgroup|subset|but not|except for)\b|(?:仅(?:见于|限|在|有|对|能|限于)|只在|亚组|限于|除外|而非)/
const withdrawal=/\b(?:discontinu\w*|withdraw\w*|cessation|stopping|stopped|washout|removal of)\b|停(?:用|药|止给药)|撤(?:药|除)|中止|洗脱/
const negOnly=/\b(?:neither|nor)\b|均(?:未|不|无)/
const referencePoint=[
 ['安慰剂',/\bplacebo\b|安慰剂/],['基线',/\bbaseline\b|基线/],
 ['对照组',/\b(?:controls?|control (?:group|arm)|untreated (?:group|patients?))\b|对照组|未治疗组/],
 ['干预组',/\b(?:therapy|treatment|intervention|treated|experimental) (?:group|arm)\b|干预组|治疗组|处理组|实验组/],
 ['血浆',/\bplasma\b|血浆/],['血清',/\bserum\b|血清/],
 ['绝对风险',/\babsolute (?:risk|reduction)\b|绝对(?:风险|降低)/],['相对风险',/\brelative (?:risk|reduction)\b|相对(?:风险|降低)/],
 ['干预前',/\b(?:before|prior to) (?:the )?(?:treatment|intervention|therapy|exercise|surgery|drug|training)\b|\b(?:pre-?treatment|preoperative)\b|(?:干预|治疗|给药|手术|训练|运动)前/],
 ['干预后',/\b(?:after|following) (?:the )?(?:treatment|intervention|therapy|exercise|surgery|drug|training)\b|\b(?:post-?treatment|postoperative)\b|(?:干预|治疗|给药|手术|训练|运动)后/]
]
const counter=/\b(?:although|however|but|whereas|nevertheless|yet|in contrast|despite|conversely)\b|尽管|但|然而|相反/
const limitation=/\b(?:not (?:statistically )?significant|non-?significant|no (?:significant )?(?:change|difference|effect|association)|not confirmed|not replicated|did not (?:differ|change)|failed to replicate|no longer significant|not observed|no evidence|only in)\b|未达显著|无(?:统计学意义|显著|差异|变化)|未复现|证据不足|未能证实|不显著/
const lostAfterAdjustment=/\b(?:did not|does not|failed to|could not|no longer) (?:survive|replicate|remain|persist)|\b(?:disappeared|lost significance|attenuated to (?:the )?null|no longer (?:observed|evident|detected|significant)|not (?:reproducible|replicable|sustained|robust|confirmed|replicated))\b|(?:校正|调整|分层|验证|随访)(?:后|时).{0,15}(?:消失|不再|不显著|未复现|不成立)/
const longNegation=/\b(?:not|never) (?:shown|found|observed|demonstrated|seen|proven|confirmed|established)(?: [\w-]+){0,8} to\b|\b(?:no longer|not (?:ever )?fail(?:ed)? to|not (?:uncommon|impossible)|cannot exclude|cannot rule out)\b|(?:不再|未尝|未必|并非没有|并非不|不能排除|无法排除)/
const citedElsewhere=/(?:\[\s*\d+(?:\s*[,–-]\s*\d+)*\s*\]|\([\w'’-]+(?:(?:,| et al\.?| and [\w'’-]+)\s*){0,3}\s*(?:19|20)\d\d[a-z]?\))/
const comparison=/\b(?:than|compared (?:with|to)|versus|vs\.?|relative to|in comparison with)\b|(?:高于|较之|相比|低于|优于|劣于|对比|比.{1,10}(?:更高|更低))/
const passive=/\b(?:is|are|was|were|be|been)\s+(?:\w+ly )?(?:(?:inhibit|prevent|activat|induc|suppress|promot|reduc|improv|increas|decreas|caus|attenuat)\w*)\s+by\s+[a-z]|被.{1,14}(?:抑制|诱导|激活|调节)/
export function contextChecks(claim,row,ctx){
  const q=fold(claim.text),e=fold(row.text),a=fold(row.focus),next=fold(row.after||'')
  const frame=frameChecks(q,e,next,claim,row,ctx)
  const cautions=[...frame.cautions]
  const add=t=>{if(!cautions.includes(t))cautions.push(t)}
  const isProposal=/\b(?:future (?:trials|studies|research)|will (?:help|allow|enable)|might help|vulnerable to|at risk of elevated)\b|未来研究|有待进一步/.test(a)||proposed.test(e)&&(purposeWord.test(e)||interrogative.test(e))
  const tentative=!!(claim.p.tentative||claim.p.neg||claim.p.sig==='ns'||claim.p.sign==='same')
  const unavailable=frame.uncertain||denial.test(e)||isProposal||/[?？]\s*$/.test(e)
  if(isProposal||/[?？]\s*$/.test(e))add('命中的是研究目的、假设或疑问句，不能当作已经观察到的结果')
  if(denial.test(e))add('原文有证据不足、未能验证或不确定的表述，请核对否定范围')
  if(denial.test(q)!==denial.test(e)&&denial.test(q))add('文稿含未证实的限定语，需与作者实际结论核对')
  if(!tentative&&counter.test(e)&&limitation.test(e)&&!limitation.test(q))add('同句后半部分包含重要限制，不能只引用前半句')
  if(!tentative&&counter.test(next.slice(0,26))&&(denial.test(next)||limitation.test(next)))add('紧随其后的句子对结果作了限定，请一并核对')
  const follow=(counter.test(next.slice(0,28))||/^(?:the )?(?:this|that|these|such|it |the (?:difference|effect|result|association)|这|该|此|上述|调整后|校正后)/.test(next))
  if(!tentative&&(lostAfterAdjustment.test(e)||follow&&(denial.test(next)||limitation.test(next)||lostAfterAdjustment.test(next))))add('相邻语境提示效果未复现或调整后减弱，请核对最终分析')
  if(longNegation.test(e)||longNegation.test(q))add('有多重否定或跨短语否定，请确认最终结论')
  if(citedElsewhere.test(e))add('该句另引了其他研究，请核实证据是否来自所引用的论文')
  if(comparison.test(q)&&!comparison.test(a))add('原文未明确与同一对象作直接比较，请核对比较基准')
  const voiceChange=passive.test(a)!==passive.test(q)
  const voice=voiceChange?passiveRoles(q,a):''
  if(voiceChange&&!voice)add('主被动关系不同，需核对施加作用和接受作用的对象')
  if(claim.studyTotal&&!row.totalCount&&ctx.review)add('原文报告的可能是特定结局或子组样本量，请核对全研究总人数')
  if(/\b(?:non-significant|not significant|non-significantly|not significantly)\b/.test(e)&&/\b(?:p for heterogeneity|heterogeneity test)\b/.test(e)&&claim.values.some(x=>x.k==='P'))add('异质性检验的 P 值不能用作效应显著性')
  if(/(?:\bdiscussion|讨论)/i.test(ctx.section)&&!/\b(?:we (?:found|demonstrated|observed|showed)|our (?:results|study|data|analysis|meta-analysis|findings))\b|本研究|我们(?:发现|观察)/.test(e))add('命中讨论段，需与本研究结果段对照')
  const hasOnly=only.test(a)||only.test(e)
  if(hasOnly&&!only.test(q)&&(!claim.p.roles.length||row.p.roles.some(r=>!claim.p.roles.includes(r))||/\b(?:all|each|always|every)\b|全部|所有|均为/.test(q)))add('该结果限于特定对象或亚组，请保留限定条件')
  if(withdrawal.test(e)!==withdrawal.test(q))add('请区分用药期间和停用后的结果')
  if(negOnly.test(e)!==negOnly.test(q))add('涉及“均未、neither”等否定范围，请逐组核实')
  if(!claim.p.roles.some(r=>['mouse','rat','cell','animal'].includes(r))&&row.p.roles.some(r=>['mouse','rat','cell','animal'].includes(r))&&!claim.p.roles.includes('human'))add('原文是动物或体外结果，请明确适用对象')
  const target=referencePoint.filter(([,re])=>re.test(q)).map(([k])=>k)
  const found=referencePoint.filter(([,re])=>re.test(a)).map(([k])=>k)
  // A user glossary may name the intervention directly ("after Alpha").
  for(const aliases of ctx.pairs||[]){
    if(!ctx.shared.includes(aliases[0]))continue
    if(aliases.some(x=>a.includes('after '+x)||a.includes('following '+x)||a.includes(x+'后')))found.push('干预后')
    if(aliases.some(x=>a.includes('before '+x)||a.includes('prior to '+x)||a.includes(x+'前')))found.push('干预前')
  }
  if(hasOnly&&!only.test(q)&&!row.p.roles.some(x=>claim.p.roles.includes(x))&&!found.length)add('原文含限定条件，请核对亚组、时间点或范围')
  const omitted=target.filter(k=>!found.includes(k))
  if(omitted.length)add('比较基准或材料未对齐，需确认 '+omitted.join('、'))
  if(!target.length&&hasOnly&&found.some(x=>x.endsWith('组')))add('原文只报告了特定分组的变化')
  if(!claim.p.assoc&&claim.p.sign&&claim.p.sign!=='same'&&!claim.p.tentative&&!claim.p.neg&&row.p.assoc)add('证据表述为相关或伴随，不能直接改写为干预产生的效果')
  if(/\b(?:increase[ds]?|decrease[ds]?|lower(?:ed|s)?|reduce[ds]?|improve[ds]?)\b|提高|改善|减少|增加|降低|下降/.test(q)&&!claim.p.assoc&&e.includes('associated')&&!row.p.assoc)add('原文整句为关联描述，需还原完整关系')
  return {cautions,unavailable,voice,frameMismatch:frame.cautions.length>0}
}
