// Quantifiers change what must be shown. A second *established* contributor
// contradicts "solely"; familial clustering or a proxy alone does not.
import {plain,words} from './cite-bind.js'
const unsure=/\b(?:may|might|would|could|appears?|appeared|apparently|suggest\w*|possibly|uncertain|unclear|potential\w*|whether|assess\w*|hypothes\w*|speculat\w*|explore\w*|aim\w*|estimate[sd]? of|investigate\w*|predicted|correlat\w*|observed in|tested|seems?|previous\w*)\b/
const denial=/\b(?:no|not|little|unlikely|none|failed|negligible|without|lacked|undetected|uncertain|weak|excluded|exclude|absent|unrelated|ruled out|insufficient|nor|neither|limited evidence)\b/
const conclusive=/\b(?:we conclude|our conclusions?|we found|our findings demonstrate|results? (?:indicate|show)[sd]?)\b/
const classified=/\b(genetic|hereditary|inherited|genomic|environmental|environment)\b/
const genetic=s=>/\b(?:genetic|hereditary|inherited|genomic)\b/.test(s)
const other=/\b(?:factors?|contributions?|effects?|influences?|components?|determinants?)\b/
const substantial=/\b(?:important|substantial|significant|strong|major|certainly present|key|critical|contribute[sd]? to|determines?|plays? (?:a|an) \w+ role|influenced by)\b/
const single=s=>!/\b(?:and|or|versus|except|among|after|before|due to|only in|independent|except for|not)\b|[?();,]/.test(s)
const exact=s=>s.replace(/^(?:the |an? )/,'').trim()
function witness(state,e){
  return state.candidates.find(x=>x!==e&&x.section===e.section&&x.ordinal===e.ordinal-1&&x.quote===e.before&&x.to-x.from<=420&&(x.block===e.block-1||x.block===e.block&&x.to<=e.from))
}
export function exclusive(state,e,t){
  const {q}=state
  const m=/^(.{3,85}?) (?:is|are|was|were) (?:(?:solely|only|entirely|exclusively|completely) )?(?:determined|caused|explained|influenced|driven|governed) (?:(?:solely|only|entirely|exclusively|completely) )?by (.+?)\.?$/.exec(q)
  if(!m||!/\b(?:solely|entirely|exclusively|only|completely)\b/.test(q)||!single(q)||!single(m[1]))return
  const topic=exact(m[1]),cause=exact(m[2])
  if(!words(topic).length||cause.length<3||topic.includes('only')||cause.includes('only'))return
  const statement=t.split(/\b(?:whereas|but|although|however|while)\b|;/)[0]
  if(!statement||/\b(?:in order to|aimed|examined|to examine|to assess|investigat(?:e|ed)|to explore|objective|to determine|sought|whether|study of|tests? (?:were|was) applied)\b/.test(statement)||denial.test(statement)||/\b(?:interaction|interact\w*|relationship|association)\b/.test(statement))return
  const reason='文稿把原因限定为唯一因素，原文明确还有其他因素参与'
  if(statement.includes(topic)&&statement.includes(cause)&&!unsure.test(statement)&&/\b(?:caused|driven|determined|influenced|explained) by both\b/.test(statement)){
    const [head,tail]=statement.split(/\bby both\b/)
    const subject=exact(head.replace(/^(?:we (?:found|conclude|concluded|show) that |(?:results?|conclusions?)[: ]+)?/,'').replace(/ (?:is|are|was|were) (?:caused|driven|determined|influenced|explained)\s*$/,''))
    if(subject===topic&&tail.split(/\band\b/).some(x=>exact(x.replace(/\.$/,''))===cause)&&tail.split(/\band\b/).length===2&&tail.split(/\band\b/).every(x=>words(x).length))return {kind:'exclusive',opposed:true,reason}
  }
  if(!/^(?:genetic|environmental|inherited|hereditary|genomic) (?:factors|effects|influences|causes)$/.test(cause))return
  if(!classified.test(statement)||!other.test(statement)||!substantial.test(statement)||genetic(cause)===genetic(statement))return
  const same=statement.includes(topic),prev=witness(state,e),before=prev?plain(prev.quote):''
  const maps=/\bobesity\b/.test(topic)&&/\b(?:bmi|body[- ]mass index|fatness|adiposity)\b/.test(statement)
  const conclusion=conclusive.test(statement)
  const lead=before.includes(topic)&&classified.test(before)&&genetic(before)===genetic(statement)&&/\b(?:contribution to|influences? on|role in|effects? on)\b/.test(before)&&/\b(?:contribution to|influences? on|role in|effects? on)\s+(?:the )?/.test(before)&&!/(?:and|or) (?:of|to|on|in) (?!particular\b)/.test(before)&&before.includes(' '+topic)
  const bridge=before.includes(topic)&&/\bnot (?:confined|limited) to\b/.test(before)&&/\b(?:across|throughout) the (?:whole|full|entire) range of\b/.test(before)&&words(statement).some(x=>x.length>=6&&before.includes(x))
  if(!same&&!maps&&!(conclusion&&lead))return
  const note=maps&&bridge?'上一句说明分析覆盖文稿所指的类别。本句针对更宽的指标范围，不能据此推断单独的效应量':
    !same&&lead?'结论省略了研究终点，已一同列出紧邻的研究问题，请核对指代':'请保留研究范围，不能由“有影响”推算所占比例'
  let ask=''
  if(unsure.test(statement))ask='原文使用了保留语气，需核对范围和不确定性'
  else if(!same&&!lead&&!(conclusion&&bridge))ask='原文衡量的是相关指标，不能直接把指标变化等同于该结局'
  else if(!conclusion&&!/\b(?:plays?|contribute[sd]?|influenced by|determines?)\b/.test(statement))return
  else if(!same&&!maps&&!/\b(?:certainly present|contributed|important|substantial)\b/.test(statement))return
  else if(!same&&/\b(?:different|another|similar|rejected|in contrast|contrary|no evidence|conclusions? from)\b/.test(statement))return
  return {kind:'exclusive',opposed:true,reason:ask?'文稿使用排他性表述，原文讨论另一因素的影响':reason,ask,note,second:!same&&(lead||bridge)?prev:undefined}
}
