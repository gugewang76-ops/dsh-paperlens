// Resolve a named endpoint, not a bare "this" or "it". The relation
// sentence must still be among the retrieved candidates. Its definition
// must be unique, earlier and inside one local section of this source.
import {plain} from './cite-bind.js'
import {framed} from './cite-discourse.js'
const label=/\b(?:primary|secondary) (?:clinical |study )?(?:outcome|end\s?point)\b|(?:主要|次要)(?:研究|临床)?(?:结局|终点|观察指标|结局指标)/i
const definition=/^(?:the |our )?((?:primary|secondary) (?:clinical |study )?(?:outcome|end\s?point)) (?:was defined as|is defined as|was|is) (?:the )?([a-z][a-z0-9 -]{2,58})\.?$/
const zhDefinition=/^(?:本研究的?|研究的?)?((?:主要|次要)(?:研究|临床)?(?:结局指标|结局|终点|观察指标))(?:设定为|定义为|为|是)([\p{Script=Han}a-z\d-]{2,26})\.?$/u
const en=/^(?:results? |conclusions? )?(?:the )?([a-z][a-z0-9 -]{2,46}?) (?:(?:is|was|were|are) (not )?(?:significantly |independently |strongly )?(associated with|related to|linked to|correlated with)|(?:did |does )?(not )?(?:significantly |substantially )?(increase[sd]?|raise[sd]?|reduce[sd]?|decrease[sd]?|lower(?:ed|s)?|improve[sd]?|worsen(?:ed|s)?)) (?:the )?([a-z][a-z0-9 -]{2,58})\.?$/
const zh=/^(?:结果显示|结果表明)?([\p{Script=Han}a-z0-9-]{2,23}?)(?:与([\p{Script=Han}a-z0-9-]{2,26}?)(无关|不相关|显著相关|相关)|(未能|未|没有|不会|不)?(?:显著|明显)?(降低|减少|升高|增加|提高|改善|恶化)了?([\p{Script=Han}a-z0-9-]{2,26}))\.?$/u
const bad=/\b(?:not|only|without|or|and|versus|combination|if|no|neither|previous|pooled|loss|inhibiting|blocking|placebo|former|unrelated|until|except|could|might|may|likely|specifically|declared|seems?|did|does|non|new|should|plus|also|any|all|alone|following|would|cannot|earlier|independently|after|before|suggests?|although|whereas|during|than|high|low|lack|further|together|tentative|different|they|adjunct|unknown|but|there|former|next|later|another|hypothetical|recommended|either|prior|correction|other)\b|或|否|不|可能|低剂量|高剂量|仅|单用|合用|联合|及|以及|和|与|并|调整|还|组|改为|原为|之后|对照|此前|假设|设计|未|没有|无效|已经|预计|拟|也许|亦|似乎|略|显著|明显/
const pos=/^(?:increas|rais|升高|提高|增加|improv|改善)/
const qualitative=/^(?:improv|worsen|改善|恶化)/
function read(s,cn){
  const v=(cn?zh:en).exec(s)
  if(!v)return
  const link=!!v[3]
  const key=v[1],target=cn?v[2]||v[6]:v[6],op=v[3]||v[5]
  if(!target||bad.test(key)||bad.test(target)||/^(?:this |that |the |an? |these |该|这个|它|他们)/.test(key))return
  const denied=cn?v[3]?/^(?:无关|不相关)$/.test(v[3]):!!v[4]:!!(v[2]||v[4])
  const level=link?'relation':qualitative.test(op)?'quality':'amount'
  return {key,target,level,dir:link||pos.test(op),denied}
}
const changed=/\b(?:separate|previous|second|other|another|earlier|independent|different|external|several|new|two|next|pooled|additional|separately|changed)\b.{0,40}\b(?:stud\w*|trial\w*|experiment\w*|group\w*|cohort\w*|outcome\w*|endpoint\w*)|(?:其他|另一|原有|新增|后续|多项)(?:人群|试验|治疗|研究|组别|队列)|调整为|改为/i
export function resolveOutcome(ctx){
  const {q,candidates}=ctx
  if(q.length>118||!candidates.some(e=>label.test(e.quote))||label.test(q)||ctx.ix.truncated||ctx.ix.source.incomplete||ctx.ix.source.ambiguous)return
  const cn=/\p{Script=Han}/u.test(q),ask=read(q,cn)
  if(!ask)return
  const re=cn?zhDefinition:definition
  for(const e of candidates){
    if(!ctx.ok(e)||!label.test(e.quote)||ctx.scope==='full'&&/abstract|摘要/i.test(e.section))continue
    const ans=read(plain(e.quote),cn)
    if(!ans||!label.test(ans.target)||ans.key!==ask.key||ans.level!==ask.level||ans.denied&&ask.denied||ans.dir===ask.dir&&ans.denied===ask.denied)continue
    if(ans.denied!==ask.denied&&ans.dir!==ask.dir)continue
    const rows=ctx.around(e),refs=rows.filter(r=>plain(r.text).includes(ans.target))
    if(refs.length!==2)continue
    const def=refs.find(r=>r.ordinal<e.ordinal)
    if(!def||e.ordinal-def.ordinal>5||def.quotedElsewhere||framed(def.text,def.before,def.after)||ctx.blocked(def.text,def.after))continue
    if(rows.some(r=>r.ordinal>=def.ordinal&&r.ordinal<e.ordinal&&(changed.test(r.text)||r.ordinal!==def.ordinal&&(label.test(r.text)||plain(r.text).includes(ask.target)))))continue
    const p=re.exec(plain(def.text))
    if(!p||p[1]!==ans.target||p[2]!==ask.target)continue
    return {e,kind:'definedOutcome',facet:'结局定义与结果句',links:[[def,'原文的结局定义']],requires:1,
      reason:'先按原文将“'+ans.target+'”对齐到“'+ask.target+'”，再对照结果句，关系或变化方向可能不符',
      ask:'请确认分析人群、给定时点和比较组。未检出差异不能直接改写成没有作用'}
  }
}
