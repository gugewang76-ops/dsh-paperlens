// Resolve an explicitly typed demonstrative over ONE contiguous boundary.
// The premise must name one intervention. Lists, substituted groups, an
// omitted heading, vague "it", and unrelated intervening sentences fail.
import {plain} from './cite-bind.js'
import {framed} from './cite-discourse.js'
const bad=/\b(?:no|not|never|none|unsure|previous\w*|prior|claim|if|might|could|assuming|may|must|hypothet\w*|whether|seems?|suggest\w*|postulate\w*|would|untreated|with|plus|placebo|none|combination|versus|only|and|or|but|also|control|inhibit\w*|loss|absence|low|high)\b|可能|或|若|假设|尚|未|不|无|没有|组|[\p{Script=Han}a-z0-9]{2}和[\p{Script=Han}a-z0-9]{2}|而|及|对照|联合|另|相比|仅|可|同时|合用|基于|据称|按照|预计|假定/iu
const en=/^([a-z][a-z0-9 -]{2,39}) (increases?|raises?|reduces?|decreases?|lowers?|increased|raised|reduced|decreased|lowered) (?:the )?([a-z][a-z0-9 -]{2,47})\.?$/
const zh=/^([\p{Script=Han}a-z0-9-]{2,22}?)(升高|提升|提高|增加|降低|减少|下降|下调|上调)了?([\p{Script=Han}a-z\d-]{2,22})\.?$/u
const rise=/^(?:increas|rais|升高|提升|提高|增加|上调)/
const typeEN=/^(?:the |our )?(?:study |sole )?(intervention|treatment|therapy|drug|procedure|material|compound|exposure) (?:was|is|consisted of) ([a-z][a-z0-9 -]{2,39})\.?$/
const typeCN=/^(?:本研究的?|研究中)?(?:采用的|使用的|采用|使用)?(干预|治疗|药物|疗法|操作|材料|化合物|干预措施|治疗方案)(?:为|是|采用)([\p{Script=Han}a-z0-9-]{2,22})\.?$/u
const extra=/(?:\b(?:after|among|during|for|at|to|by|from|than|in|first|second|before|some|another|previous|new|the other|baseline|significant\w*|under|other|all|either|every|compared|because|additional|together|probability)\b|显著|明显|后|前|第|人群|以上|以下|此外|伴有|另外|之后|相关|联合)/i
export function referent(ctx){
  const {q,ix,candidates}=ctx
  if(q.length>115||bad.test(q)||extra.test(q))return
  const cn=/[\p{Script=Han}]/u.test(q)
  if(!candidates.some(e=>/^(?:this (?:drug|treatment|therapy|intervention|procedure|compound|material|exposure)|该|这一|这种)/i.test(e.quote)))return
  const re=cn?zh:en,m=re.exec(q)
  if(!m||extra.test(m[1])||extra.test(m[3])||m[3].length<3||/^(?:this |that |it |the |an? |该|此|这种|上述)/.test(m[1]))return
  for(const e of candidates){
    if(!ctx.ok(e))continue
    const t=plain(e.quote),p=re.exec(t)
    if(!p||m[3]!==p[3]||rise.test(m[2])===rise.test(p[2])||bad.test(t)||extra.test(t))continue
    const label=(cn?/^(?:该|这一|这种)(.+)$/:/^this (.+)$/).exec(p[1])?.[1]
    if(!label)continue
    const before=ctx.around(e).find(r=>r.ordinal+1===e.ordinal)
    if(!before||e.block-before.i>1||e.before!==before.text||before.quotedElsewhere||ctx.blocked(before.text,before.after)||framed(before.text,before.before,before.after))continue
    const antecedent=plain(before.text)
    const d=(cn?typeCN:typeEN).exec(antecedent)
    if(!d||d[1]!==label||d[2]!==m[1]||bad.test(d[2])||extra.test(d[2]))continue
    const related=ctx.around(e).filter(r=>r.ordinal!==e.ordinal&&r.ordinal!==before.ordinal&&plain(r.text).includes(m[3]))
    if(related.length||ix.source.scope==='full'&&/abstract|摘要/i.test(e.section))continue
    return {kind:'namedAntecedent',e,hard:true,facet:'相邻句的明确指代',reason:'前一句将'+(cn?'该':' ')+label+' 指向 '+m[1]+'，后一句对 '+m[3]+' 的方向与文稿相反（'+m[2]+' 与 '+p[2]+'）',note:'仅按同一小节中连续两句的单一指代核对，未外推其他组。',links:[[before,'前句定义的对象']],requires:1}
  }
}
