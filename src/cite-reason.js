// Reason over one source only. The premise and every bridge retain source
// spans. A retrieval rank alone never validates a bridge.
import {resolveOutcome} from './cite-outcome.js'
import {framed} from './cite-discourse.js'
import {plain} from './cite-bind.js'
import {specialist,inconsistent} from './cite-facets.js'
import {boundaries,extend} from './cite-boundaries.js'
import {endpoints} from './cite-endpoints.js'
import {referent} from './cite-referent.js'
import {contrast} from './cite-relations.js'
import {limits} from './cite-directed.js'
const behind=/\b(?:prior|previous|earlier|original|other|published) (?:authors?|studies|research|trials?|work|reports?|evidence)\b|\bet al\b|\[[\d,\s-]+\]|^background\b|\b(?:doubted|rejected|retracted|disputed|unanswered|questionable|withdrawn|refuted|denied)\b/i
const weak=/\b(?:may|might|could|suggest\w*|would|assuming|hypothes\w*|expected|future|seems?|appears?|presum\w*|possibly|uncertain\w*|unclear|probably|controvers\w*|putative|speculat\w*|tendency|inconclusive|not significant|no (?:direct |clear |strong )?evidence|failed to|if|whether|propose\w*|plans?|projections?|designed to|remains? to be|predicted|suspected)\b|可[能疑]|也许|似乎|尚未|拟研究|或许|提示|假设|推测|预计|[?？]/i
const sectionRisk=/method|introduction|background|discussion|caption|design|objective|protocol|引言|讨论|图注|方法|背景|目的/i
const rawRisk=/^(?:background|rationale|objectives?|design|methods?|methods and materials|purpose|we (?:tested whether|aimed|investigated whether|sought to))\b|^(?:方法|目的|背景)/i
const between=/\b(?:however|but|subsequent(?:ly)?|after (?:further )?adjustment)\b.{0,80}\b(?:not confirmed|unsupported|not observed|did not persist|was lost|disappeared|no longer)\b/i
function around(ix,focus){
  // Lazy and bounded. In longer documents use the immediate region in the
  // same section, never a different experiment or a skipped heading.
  const rows=ix.rows,abs=ix.source.scope==='abstract'
  if(rows.length>400&&!focus)return []
  let start=0,end=rows.length
  if(focus){
    let hi=end
    while(start<hi){const mid=(start+hi)>>>1;if(rows[mid].ordinal<focus.ordinal)start=mid+1;else hi=mid}
    end=Math.min(end,start+32);start=Math.max(0,start-32)
  }
  const out=[]
  let prev=-1,total=0
  for(let j=start;j<end;j++){
    const r=rows[j]
    if(r.ordinal===prev)continue
    prev=r.ordinal
    if(focus&&(Math.abs(r.ordinal-focus.ordinal)>(abs?14:7)||r.section!==focus.section))continue
    if(focus&&(!abs||Math.abs(r.i-focus.block)>1)){
      const l=Math.min(focus.i??focus.block,r.i),h=Math.max(focus.i??focus.block,r.i)
      let missing=false
      if(h-l>16)continue
      for(let i=l+1;i<h;i++)if(!ix.source.blocks[i]?.text||!rows.slice(start,end).some(y=>y.i===i)){missing=true;break}
      if(missing)continue
    }
    if(r.text.length>1800||r.quotedElsewhere)continue
    total+=r.text.length
    if(total>24000)break
    out.push(r)
  }
  return out
}
function span(ix,row,role){
  const block=row.block??row.i,b=ix.source.blocks[block],quote=row.quote??row.text
  if(!b||typeof quote!=='string'||!quote||b.text.slice(row.from,row.to)!==quote)return
  return {role,sourceId:ix.source.id,where:b.where,block,from:row.from,to:row.to,ordinal:row.ordinal,quote}
}
function chainFor(ctx,e,m){
  const out=[]
  for(const [x,label] of m.links||[]){
    if(!x||framed(x.text||x.quote,x.before,x.after)||x.ordinal===e.ordinal||out.some(a=>a.ordinal===x.ordinal))continue
    const s=span(ctx.ix,x,label)
    if(!s||s.quote.length>1800||x.section!==e.section||Math.abs(s.ordinal-e.ordinal)>(ctx.scope==='abstract'?14:7))continue
    out.push(s)
    if(out.length>=3)break
  }
  return out
}
function context(c,ix,scope,candidates,blocked){
  let near
  const ctx={c,ix,scope,candidates,q:plain(c.text),blocked,
    get near(){return near??=around(ix)},
    around:e=>around(ix,e),
    ok:e=>!e.unasserted&&e.code!=='none'&&e.quote?.length<=1900&&!rawRisk.test(e.quote)&&!behind.test(e.quote)&&!sectionRisk.test(e.section),
    txt:e=>plain(e.quote||e.text)
  }
  return ctx
}
const starts=/\b(?:activates|inactivates|deactivates|stimulates|represses|survival|deaths?|mortality|raises?|raised|worsen\w*|linked|fatalit\w*|severe\w*|mild\w*|allele|role|onco\w*|tumou?r\w*|anti-?tumou?r|loss|lack\w*|deficien\w*|silenc\w*|first|initial|earliest|exclusively|solely|completely|only|all|never|none|every\w*|promot\w*|no|not|cannot|ineffective|unable|unrelated|unassociated|insufficient|impossible|absen\w*|responsiv\w*|transient\w*|predic\w*|decreas\w*|increase\w*|lower\w*|reduc\w*|higher|less|more|low|high|slow\w*|fast\w*|rare\w*|delay\w*|improv\w*|resistan\w*|protect\w*|counteract\w*|support\w*|declar\w*|approv\w*|announc\w*|classifi\w*|designat\w*|benefit\w*|effective\w*|prevent\w*|worsen\w*|weake\w*|prolong\w*|suppress\w*|contribut\w*|significan\w*|associat\w*|correlat\w*|effective\w*|unlikel\w*|likely|affect\w*|limit\w*|fail\w*|enhanc\w*|accelerat\w*|risk\w*|dangerous|determin\w*|negativ\w*|overestimat\w*|underestimat\w*|positiv\w*|cause\w*|exacerbat\w*|dramatic\w*|require\w*|improv\w*|inhibit\w*|inability|identical|similar|different|can|isn['’]t|doesn['’]t|won['’]t|can['’]t)\b|无法|降低|下降|上升|升高|完全|没有|仅|改善|恶化|升高|减少|无关|不|减少|增加|抑制|促进|无关|无效|相关|独立|延缓|提高/i
export function reasoning(c,ix,scope,list,base,blocked,upgrade){
  if(!list.length||base?.mode==='withheld'||base?.mode==='conflict'||c.uncertain||list[0].code==='conflict'||scope==='meta'||c.text.length>1000||c.text.length<6||!starts.test(c.text))return base
  const candidates=list.slice(0,4)
  if(!base&&candidates.some(e=>e.code==='support'))return base
  const ctx=context(c,ix,scope,candidates,blocked)
  if(base?.cue){
    const p=candidates[base.cue.index]
    if(!p||!ctx.ok(p))return base
  }
  let m=specialist(ctx,base)
  if(!m&&base?.cue){
    const reason=inconsistent(ctx,base)
    if(reason)return {kind:'mismatch',mode:'withheld',reason}
    m=extend(ctx,base)
  }
  if(!m&&base)return base
  if(!m)m=referent(ctx)||resolveOutcome(ctx)||boundaries(ctx)||endpoints(ctx)||contrast(ctx)
  if(!m||!m.e||!ctx.ok(m.e))return base
  const {e,reason,kind}=m,chain=chainFor(ctx,e,m)
  if(!m.hard&&m.requires&&chain.length<m.requires)return base
  const other=chain.map(link=>candidates.find(x=>x.ordinal===link.ordinal)).find(Boolean)
  const paired=other||candidates[base?.related]
  const extra={chain,facet:m.facet||'',source:m.source||'',note:m.note||''}
  const localBlock=weak.test(c.text)||weak.test(e.quote)||behind.test(c.text)||between.test(e.after)||/^(?:can|do|does|would|should|is|are)\b.*\?/i.test(c.text)
  const incomplete=ix.truncated||ix.source.ambiguous||ix.source.incomplete||ix.source.notice==='retracted'||ix.review
  const disputed=m.hard&&m.links?.some(([r])=>r&&framed(r.text||r.quote,r.before,r.after))
  if(disputed)return {kind:'disputedBridge',mode:'withheld',reason:'有关联原句被更正或否定，不能沿用该处的判断'}
  if(m.hard&&reason&&!localBlock&&!incomplete&&!limits(m.verifiedTime?{...c,values:c.values.filter(x=>!x.k.startsWith('时间'))}:c,e,scope)&&!candidates.some(x=>x!==e&&(x.code==='support'||x.code==='conflict'||x.code==='partial'&&x.coverage>=.70))&&(!m.requires||chain.length>=m.requires)){
    upgrade(e,m,paired)
    return {kind,mode:'conflict',reason,related:paired&&paired!==e?1:undefined,...extra}
  }
  const related=paired&&paired!==e?candidates.indexOf(paired):undefined
  if(base?.cue&&!reason)return {...base,...extra,related:base.related??related}
  if(!reason||m.hard&&localBlock)return base
  if(candidates.some(x=>x.code==='support'))return base
  const why=m.ask||'该处仅能核对局部方向，请确认范围和条件'
  const cue={kind:m.category||'direction',hint:reason+'。'+why,index:candidates.indexOf(e),tokens:[]}
  return {kind,mode:'review',cue,reason,why,related,...extra}
}
