import {fold} from './cite-core.js'
// A review cue raises a specific question. It never asserts that the
// paper is wrong, and cannot promote a claim to direct support.
const absent=/\b(?:not|no|never|neither|none|unrelated|unlikely|unchanged|independent of|failed to|didn['’]t|unassociated|absent|lacking|lack(?:ed|s)? of|insufficient|unable to|ineffective|non-?significant|insignificant)\b|(?:未见|未能|没有|并未|不能|并非|无关|不(?:能|会|显著|影响|存在|相关|支持|增加|降低)|无(?:效|显著|法|变化|明显|关联|差异)|缺乏|证据不足)/
const neutral=/\b(?:not only|not just|no more than|no less than|non-?inferior|without loss of|but not|except for|in the absence of)\b|不仅|不只是|不少于|不多于|不劣于|不超过|而非/
const relation=/\b(?:assoc\w+|correlat\w+|affect\w*|effects?|impact|link(?:s|ed)?|relationship|influenc\w*|predict\w*|evidence|differ\w*|risk|changes?|alter\w*|result\w*|cause\w*|leads?|improve\w*|reduce\w*|increase\w*|decrease\w*|inhibit(?:s|ed|ing|ion)?|attenuat\w*|promote\w*|protect\w*|enhanc(?:e[sd]?|ing|ement)|support\w*|benefit\w*|higher|lower|effective|necessary|required|sufficient|essential|important|show\w*|found|detected)\b|相关|联系|影响|效应|作用|风险|改变|变化|抑制(?!剂)|促进(?!剂)|导致|增加|提高|降低|下降|证据|表明|显示|观察|差异|显著|改善|升高|支持/
const increase=/\b(?:upregulat(?:e[sd]?|ing|ion)|elevat\w*|higher|more|increas\w*|enhanc(?:e[sd]?|ing|ement)|promot(?:e[sd]?|ing|ion)|amplif\w*|stimulat\w*|accelerat\w*|exacerbat\w*|positive(?:ly)?(?= (?:assoc|correlat|trend|relationship|effect))|augment\w*|greater|improv\w*|activat(?:e[sd]?|ing|ion)|facilitat\w*|larger|increase[ds]?)\b|升高|增加|活化|促进(?!剂)|激活(?!剂)|正相关|提高|上调|增强|延长|增大/
const decrease=/\b(?:downregulat(?:e[sd]?|ing|ion)|lower|less|fewer|decreas\w*|impair\w*|reduc\w*|deplet\w*|diminish\w*|prevent\w*|imped\w*|attenuat\w*|inhibit(?:s|ed|ing|ion)?|suppress(?:es|ed|ing|ion)?|declin\w*|negative(?:ly)?(?= (?:assoc|correlat|trend|relationship|effect))|invers(?:e|ely)|depress(?:es|ed|ing)?|block(?:s|ed|ing|ade)?|abolish\w*|smaller|limit\w*|loss|restrict\w*)\b|降低|减少|负相关|下降|下调|抑制(?!剂)|阻止|减小|缩短|减弱/
const restricting=/\b(?:not only|together with|independent of|unrelated to|control group|group alone|without treatment|in the absence of|lack of|neither|without)\b|不仅|而且|同时|不受影响/
const explicit=/\b(?:not (?:significantly |statistically |be |been |have |a |an |the |able to |an? (?:important|independent) ){0,4}(?:associated|correlated|related|predict|link|significant|effective|sufficient|required|involved|increas|decreas|chang|differ|affect|cause|alter|present|found|detect|improv|prevent|evidence|observ|result|lead|play|show|enhanc|depend|occur|contribut)|no (?:significant |direct |statistically |detectable |clear |strong |increased |convincing |additional |consistent |apparent |evident |obvious |substantial |independent |difference in |statistically significant ){0,3}(?:effect|association|difference|correlation|relationship|evidence|impact|link|change|benefit|influence|reduction|increase|longer)|did not|does not|do not|not significantly|no longer|not observed|non-?significant|not statistically|failed to|unchanged|unassociated|lacking|insufficient evidence|was not|were not|is not|are not)\b|未见|未发现|没有|不能|未能|未显著|无明显|不显著|无关|不(?:影响|存在|相关|支持|增加|降低)|无(?:效|法|变化|关联|差异)/
const reported=/\b(?:previous studies|other studies|et al\.|historically|earlier studies|further research|hypothes\w*|designed to|aimed|to determine whether)\b|已有研究|既往|假设|研究目的|旨在/
// A design description is not a finding. "X was associated with Y"
// needs both arguments, even when the evidence states "no association".
const design=/^(?:(?:design|methods?|objectives?|aims?|background)\s*[:.,-]?\s*)?(?:we |the (?:present )?(?:study|authors?) )?(?:assessed|evaluated|tested|investigated|explored|sought|aimed|were designed|to (?:assess|evaluate|test|investigate|explore|determine))\b|^目的|^本研究旨在/
const link=/\b(?:associat\w+|correlat\w+|unrelated|related)\b|相关|关联/
const generic=new Set('科研 风险 表达 蛋白 含量 活性 模型 体积 剂量 治疗 对照 安慰剂 评分 文献 临床试验 效果 数据 纳入 荟萃分析 随机试验'.split(' '))
function traits(text){
 const whole=fold(text)
 // Negation in the comparison arm is not necessarily a negated result.
 const split=/\b(?:than|compared (?:with|to)|relative to)\b/.exec(whole)
 const first=split?whole.slice(0,split.index):whole
 const s=split&&(increase.test(first)||decrease.test(first))&&!absent.test(first)?first:whole
 const n=absent.exec(s),u=increase.exec(s),d=decrease.exec(s)
 return {explicit:explicit.test(s),restricted:restricting.test(s),n:n&&!neutral.test(s)?n[0]:'',u:u&&!d?u[0]:'',d:d&&!u?d[0]:'',relation:relation.test(s),mixed:!!(u&&d),skip:reported.test(s)||neutral.test(s)}
}
export function reviewCue(claim,result){
  if(!claim||result.code==='conflict'||result.code==='support'||!result.evidence?.length)return null
  const q=traits(claim)
  const association=link.test(fold(claim))
  if(q.skip)return null
  const decisions=[]
  for(const [index,e] of result.evidence.entries()){
    if(e.unasserted)continue
    const shared=e.shared.filter(k=>!generic.has(k)&&k.length>=2)
    const strong=shared.length>=2||shared.some(k=>/[0-9]/.test(k))||e.coverage>=.74&&shared.length
    if(!strong||e.caveats.some(x=>/研究目的|适用范围不同|实验条件有别|多类对象|作用范围可能/.test(x))||e.coverage<.26||e.missing.some(k=>k.startsWith('标记'))||/introduction|discussion|background|methods|前言|引言|讨论|方法/i.test(e.section))continue
    if(e.caveats.some(x=>/原文提出的是预期|无法确认否定|不能当作研究结果|研究目标|属于研究计划|尚待验证/.test(x)))continue
    const emphasis=fold(e.focus)
    if(e.caveats.some(x=>/证据不足、未能验证/.test(x))&&/(?:\b(?:hypothes\w*|suggest\w*|no evidence|lacking|lack of|insufficient|disputed|unclear|uncertain|whether|might|possible|questioned|unable)\b|没有证据|尚不|未能|不能确定|证据不足)/.test(emphasis))continue
    if(association&&e.caveats.some(x=>/核心对象未对齐，缺少/.test(x)&&!/缺少 (?:患病率|发病率)$/.test(x)))continue
    if(design.test(emphasis))continue
    if(/\b(?:conditional knockout|knock-?out|deletion of|loss of|knock-?down|deficient)\b/.test(emphasis)&&/\b(?:not|but|without)\b/.test(emphasis)&&!/\b(?:knock-?(?:out|down)|loss|lacking|deficient|deletion|deficiency)\b/i.test(claim))continue
    if(association){
      const exposure=/^(.{3,55}?) (?:is|was|are|were) (?:not )?(?:(?:positively|negatively|significantly|directly|inversely) )?(?:associated|correlated|related|linked) (?:with|to) (?:an? )?(?:(increased|reduced|lower|higher|decreased) risk of )?([a-z0-9-]+(?: [a-z0-9-]+)?)/.exec(fold(claim))
      if(exposure){
        const stem=s=>s.replace(/-/g,' ').split(' ').filter(x=>x.length>2&&!/^(?:the|use|risk|was|more|and|for|less|from|high|low|rates?)$/.test(x)).map(x=>x.replace(/(?<!s)s$/,''))
        const hay=emphasis.replace(/-/g,' ')
        if([...stem(exposure[1]),...stem(exposure[3])].some(x=>!hay.includes(x)))continue
        if(exposure[2]&&/\b(?:increased|higher|lower|reduced|decreased) risk of\b/.test(emphasis)&&/^(?:increased|higher)$/.test(exposure[2])!==/\b(?:increased|higher) risk of\b/.test(emphasis))continue
      }
    }
    const p=traits(e.focus)
    if(p.skip||index>0&&e.caveats.some(x=>/转述|亚组|其他研究|适用范围|限定条件/.test(x)))continue
    let kind='',hint='',tokens=[]
    if(index===0&&e.coverage>=.71&&e.checks?.some(v=>v.basisMismatch)&&!e.caveats.some(t=>/假设|其他研究|亚组|适用范围|证据薄弱|作用范围|多重否定|未能验证|文稿未明确|题注/.test(t))){
      kind='scope';hint='请核对百分比对应的指标。条件的变化幅度与结局的变化幅度不可直接比较';tokens=[]
    }else if(e.contrast&&index<2&&(!e.caveats.some(t=>/假设|受访者|证据薄弱|质疑|多重否定|未能验证/.test(t)))){
      kind='polarity';hint='请核对'+e.contrast.name+'是否描述同一对象和条件';tokens=e.contrast.tokens
    }else if(!!q.n!==!!p.n&&(q.relation||p.relation)&&(q.explicit||p.explicit)&&!q.restricted&&!p.restricted){
      kind='neg';hint='请核对否定词的作用范围，原文是否给出了相反结论';tokens=[q.n,p.n]
    }else if(!q.n&&!p.n&&!p.restricted&&index<2&&((q.u&&p.d)||(q.d&&p.u))){
      kind='direction';hint='请确认两个方向词是否描述同一个对象或终点';tokens=[q.u||q.d,p.u||p.d]
    }else if(index===0&&e.conflicts.some(x=>/数值不一致/.test(x))&&!e.caveats.some(k=>/适用范围|实验条件/.test(k))){
      kind='number';hint='原句中有未确认的差异，需核对对象与比较条件';tokens=[]
    }
    if(!kind)continue
    decisions.push({kind,hint,tokens,index,score:e.coverage+.07*Math.min(shared.length,3)-.14*index+(kind==='polarity' ? .22 : kind==='neg' ? .1 : 0)})
  }
  const best=decisions.sort((a,b)=>b.score-a.score)[0]
  if(!best||best.score<(best.kind==='direction' ? .68 : .73))return null
  const {kind,hint,tokens,index}=best
  return {kind,hint,tokens,index}
}
