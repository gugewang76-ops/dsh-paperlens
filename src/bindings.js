import {add,fmt} from './model.js'

// Only an explicit author selection can connect unlabeled source columns.
// Keep each binding separate from automatically linked groups and plot marks.
export function columnSets(r){
  return r.tables.map(t=>({id:t.id,name:t.name,columns:t.summary.filter(c=>Number.isFinite(c.mean))}))
    .filter(t=>t.columns.length>=2)
}
export function boundResult(s) {
  const claim=s.report.claims[s.claim],tables=columnSets(s.report)
  const t=tables.find(t=>String(t.id)===s.bindTable)||tables[0]
  if(!claim||!t||!s.bindA||!s.bindB||s.bindA===s.bindB)return
  const a=t.columns.find(x=>x.column===s.bindA),b=t.columns.find(x=>x.column===s.bindB)
  if(!a||!b)return
  const gap=a.mean-b.mean
  const sign=Math.abs(gap)<=1e-12*Math.max(Math.abs(a.mean),Math.abs(b.mean))?0:Math.sign(gap)
  const name=(x,label)=>label+'用 '+x.column+' 列“'+x.header+'”，均值 '+fmt(x.mean,7)+'（n='+x.n+'）'
  const detail=t.name+'。'+name(a,claim.a||'所述组')+'，'+name(b,claim.b||'参照组')+'。按整列可解析数值比较。'
  const result=sign===0?'相等':sign===claim.sign?'同向':'反向'
  return {type:'作者指定列',fig:claim.fig,where:claim.where,text:claim.sentence,detail,result,claim:s.claim,
    locations:[claim.where,t.name+' · '+a.column+' 列',t.name+' · '+b.column+' 列'],
    columns:{table:t.id,first:a.column,second:b.column,means:[a.mean,b.mean],counts:[a.n,b.n]}}
}

export function keepEvidence(r,record){
  if(!record)return
  const matched=x=>x.type===record.type&&x.claim===record.claim
  const saved=r.checks.findIndex(matched)
  if(saved!==-1)r.checks[saved]=record
  else r.checks.push(record)
  const isChart=!!record.mark
  const code=isChart?'direction-marks':'direction-columns'
  const old=r.findings.find(x=>x.code===code&&x.data?.claim===record.claim)
  if(record.result==='反向'||record.result==='相等'){
    const detail=record.text+' '+record.detail
    const locations=isChart?[record.where,r.images[record.mark.image].name]:record.locations
    const kind=r.claims[record.claim]?.caption?'图注':'正文'
    const title=isChart?'标记的图上方向与'+kind+'相反':record.result==='反向'?'指定列的均值方向与'+kind+'相反':'指定列的均值相等，请核对'+kind
    const advice=isChart?'确认两个点、组名和坐标轴方向后，再与原始数值比对。':'确认选择的整列只包含对应组、同一时间点和同一指标的读数。均值不能代替统计检验。'
    if(old)Object.assign(old,{title,detail,locations,status:'待复核'})
    else add(r,'text',code,'medium',title,locations,detail,advice,{claim:record.claim,fig:record.fig})
  }else if(old) r.findings.splice(r.findings.indexOf(old),1)
}
