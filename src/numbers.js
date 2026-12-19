import { LIMIT, add, warn, colName, loc, span, normalized, fmt, clip, labelKey, figureId, imageFig } from './model.js'

const empty=/^(?:|N\/A|NA|NAN|NULL|ND|N\.D\.|—|-|\.)$/i
const meta=/^(?:id|no\.?|index|row|serial(?:number)?|sample(?:id|no\.?)?|subject(?:id)?|patient(?:id)?|rep(?:licate)?(?:id)?|日期|时间|date|time|day|days|year|month|时间点|天数|组别|分组|group|编号|序号|样品(?:号|编号|id)?|样本(?:号|编号|id)?|患者(?:号|编号|id)?|受试者(?:编号|id)?|重复编号|图号?|图表编号|figure(?:id|no)?|fig|panel|n|样本量)$/i
const isId=/^(?:id|编号|序号|sample(?:id|no)|subjectid|patientid|样本(?:号|编号|id)|样品(?:号|编号|id)|受试者(?:编号|id))$/i
const pHeader=/^(?:p|pvalue|p值|校正p值|adjustedp|padj|qvalue|q值)$/i
const get=(row,c)=>String(row?.[c]??'').trim()
const precision=key=>key.split('.')[1]?.length||0

// Build the equality key from decimal digits before converting to a JS number.
// Thus 0.1, 10% and 1e-1 coalesce while adjacent 17-digit integers stay apart.
export function parseNumber(raw) {
  if(raw==null || raw==='') return null
  let s=normalized(raw).replace(/\u00a0/g,'')
  if(!s || s.length>100) return null
  if(/^\([\d,.]+\)$/.test(s)) s='-'+s.slice(1,-1)
  if(/^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?%?$/.test(s)) s=s.replaceAll(',','')
  const m=/^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d{1,3}))?\s*(%|‰)?$/.exec(s)
  if(!m || !m[2]&&!m[3]) return null
  const exponent=Number(m[4]||0)-(m[5]==='%'?2:m[5]?3:0)
  if(Math.abs(exponent)>308) return null
  const digits=m[2]+(m[3]||''), place=m[2].length+exponent
  const a=(place<=0?'0':digits.slice(0,place).padEnd(place,'0')).replace(/^0+(?=\d)/,'')
  const b=(place<0?'0'.repeat(-place)+digits:digits.slice(place)).replace(/0+$/,'')
  const key=(m[1]==='-'&&(a!=='0'||b)?'-':'')+a+(b?'.'+b:'')
  const value=Number(key)
  if(!Number.isFinite(value)||value===0&&key!=='0')return null
  return {key,value,percent:!!m[5],precise: digits.replace(/^0+|0+$/g,'').length<=15}
}

function identifyHeader(rows) {
  const index=rows.findIndex(r=>r?.some(x=>get([x],0)!==''))
  if(index<0) return [-1,false]
  const first=rows[index], next=rows.slice(index+1,index+8)
  let words=0, nums=0,below=0
  first.forEach((v,c)=>{
    if(!get(first,c))return
    if(parseNumber(v)) nums++
    else {
      words++
      if(next.some(row=>parseNumber(row?.[c]))) below++
    }
  })
  return [index,words>0&&(nums===0||below>0&&words>=nums)]
}
function median(arr) {
  const v=arr.slice().sort((a,b)=>a-b), m=v.length>>1
  return v.length%2?v[m]:(v[m-1]+v[m])/2
}
function pushIndex(map,key,entry) {
  const list=map.get(key)
  if(list) list.push(entry)
  else map.set(key,[entry])
}
const nearly=(a,b)=>Math.abs(a-b)<=1e-10*Math.max(1e-290,Math.abs(a),Math.abs(b))
function sequenceRules(r,t,c,items) {
  let lo=0
  for(let i=1;i<=items.length;i++){
    if(i<items.length&&items[i].row===items[i-1].row+1)continue
    const run=items.slice(lo,i)
    if(run.length>=4) scanRun(r,t,c,run)
    lo=i
  }
}
function scanRun(r,t,c,items) {
  const n=items.length
  let a=0
  for(let k=1;k<=n;k++) {
    if(k<n&&items[k].key===items[a].key)continue
    if(k-a>=4) add(r,'numbers','constant-run','info','连续 '+(k-a)+' 个数相同',[span(t,items[a].row,items[k-1].row,c)],
      '数值为 '+items[a].key+'。','核实是否使用了向下填充、缺失值编码或测量下限。')
    a=k
  }
  let start=0
  for(let k=2;k<=n;k++) {
    const step=items[start+1].value-items[start].value
    if(k<n&&Number.isFinite(step)&&nearly(items[k].value-items[k-1].value,step))continue
    const part=items.slice(start,k)
    if(step!==0&&Number.isFinite(step)&&k-start>=5&&part.every(x=>x.precise)&&
      Math.abs(step)>Math.abs(items[start].value)*Number.EPSILON*16) {
      add(r,'numbers','linear-run','info','发现等差序列',[span(t,items[start].row,items[k-1].row,c)],
        (k-start)+' 个连续测量值的步长均约为 '+fmt(step)+'。','若是梯度、标准曲线或时间序列，可标记为可解释。否则核对自动填充。')
    }
    start=k-1
  }
  let covered=-1
  for(let i=0;i+5<n;i++){
    if(i<=covered)continue
    for(let size=2;size<=Math.min(12,Math.floor((n-i)/3));size++){
      if(items[i+size].key!==items[i].key)continue
      if(items.slice(i+1,i+size).every(x=>x.key===items[i].key))continue
      let end=i+size
      while(end<n&&items[end].key===items[end-size].key)end++
      if(end-i>=size*3){
        add(r,'numbers','periodic','medium','同一组数值周期性出现',[span(t,items[i].row,items[end-1].row,c)],
          '每 '+size+' 行一轮，共 '+Math.floor((end-i)/size)+' 轮。起始一轮为 '+items.slice(i,i+size).map(x=>x.key).join('、')+'。','核对分组、复制粘贴范围和采集顺序。')
        covered=end-1; break
      }
    }
  }
}
function columnChecks(r,t,c,entries,missing,dirty,allRows) {
  const h=t.headers[c], key=labelKey(h), n=entries.length
  if(!n) return
  const vals=entries.map(x=>x.value), med=median(vals), mad=median(vals.map(v=>Math.abs(v-med)))
  let mean=0
  for(let i=0;i<n;i++)mean=mean*(i/(i+1))+vals[i]/(i+1)
  const info={mean:Number.isFinite(mean)&&entries.every(x=>x.precise)?mean:null,column:colName(c),header:h,n,min:Math.min(...vals),max:Math.max(...vals),median:med,unique:new Set(entries.map(x=>x.key)).size,missing:missing.length}
  t.summary.push(info)
  if(n>=3&&missing.length&&missing.length<=allRows*.5) add(r,'quality','empty-measure','info','测量列有空项或缺失标记',
    missing.slice(0,15).map(i=>loc(t,i,c)),'“'+h+'”中有 '+missing.length+' 项为空或含 NA 等标记。','确认缺失原因，避免用零替代未知值。')
  if(n>=3&&dirty.length&&n>=.7*(dirty.length+n)) add(r,'quality','mixed-type','medium','数字列里夹有文本',
    dirty.slice(0,12).map(x=>loc(t,x.row,c)),'“'+h+'”中的 '+dirty.length+' 项未作为数值计算，例如 “'+clip(dirty[0].value,40)+'”。','核对小数点、字母 O、单位和检测下限等标记。')
  if(entries.some(x=>x.percent)&&entries.some(x=>!x.percent&&Math.abs(x.value)>1))add(r,'quality','mixed-percent','medium','百分数与普通数混用',
    [loc(t,entries.find(x=>x.percent).row,c),loc(t,entries.find(x=>!x.percent&&Math.abs(x.value)>1).row,c)],'“'+h+'”中同时含百分数和绝对值大于 1 的普通数。','核对百分号与 Excel 存储尺度。')
  if(pHeader.test(key)) {
    for(const e of entries) if(e.value<0||e.value>1||e.value===0)add(r,'quality','probability',e.value===0?'info':'high',
      e.value===0?'P 值显示为零':'概率超出 0 至 1',[loc(t,e.row,c)],h+' = '+e.key+'。','核对列含义和统计软件输出。零可能来自显示精度或下溢。')
  }
  if(/^(?:sd|sem|se|标准差|标准误|方差|variance)$/i.test(key)) for(const e of entries) if(e.value<0)
    add(r,'quality','negative-spread','high','离散程度出现负值',[loc(t,e.row,c)],h+' = '+e.key+'。','核对符号或列标题。')
  if(r.options.outliers!==false&&n>=8&&mad>0&&!pHeader.test(key)){
    for(const e of entries) if(.67448975*Math.abs(e.value-med)/mad>6) add(r,'numbers','outlier','info','数值远离同列中位数',[loc(t,e.row,c)],
      h+' = '+e.key+'，中位数 '+fmt(med)+'，绝对中位差 '+fmt(mad)+'。','先确认分组、量纲与小数点。偏远值可以是真实观测，不能据此删值。')
  }
  sequenceRules(r,t,c,entries)
}

function gatherGroups(r,t,rows,first,activeCols){
  const names=t.headers.map(labelKey), ix=regex=>names.findIndex(k=>regex.test(k))
  const f=ix(/^(?:fig(?:ure)?(?:id|no)?|图号?|图表编号|panel)$/), g=ix(/^(?:group|分组|组别|组|condition|treatment|处理)$/)
  const metric=ix(/^(?:metric|outcome|指标|测量项|variable|endpoint)$/)
  const fileFig=imageFig(t.name.split(' › ')[0])||imageFig(t.name.split(' › ').at(-1))
  if(f<0&&!fileFig)return
  const select=activeCols.filter(c=>![f,g,metric].includes(c)&&!/^(?:p|pvalue|p值|sd|se|sem|标准差|标准误|ci|置信区间|n|误差)$/i.test(names[c]))
  const sets=new Map()
  for(let i=first;i<rows.length;i++){
    const fig=f<0?fileFig:figureId(get(rows[i],f))
    if(!fig)continue
    for(const c of select) {
      const group=g<0?t.headers[c]:get(rows[i],g)
      if(!group)continue
      const raw=parseNumber(get(rows[i],c))
      if(!raw||!raw.precise)continue
      const item=metric>=0?get(rows[i],metric):g<0?'':t.headers[c]
      const key=JSON.stringify([fig,item,g<0?null:c])
      if(!sets.has(key))sets.set(key,{fig,metric:item,table:t.name,groups:new Map()})
      const entry=sets.get(key)
      if(!entry.groups.has(group)) entry.groups.set(group,{label:group,n:0,mean:0,locations:[]})
      const a=entry.groups.get(group)
      a.mean+=(raw.value-a.mean)/++a.n
      if(a.locations.length<8)a.locations.push(loc(t,i,c))
    }
  }
  for(const set of sets.values())if(set.groups.size>=2&&set.groups.size<=100&&r.groups.length<2000) {
    const groups=Array.from(set.groups.values())
    if(groups.every(item=>Number.isFinite(item.mean)))r.groups.push({...set,groups})
  }
}

// Look only at full continuous series with irregular steps. Normalizing
// before bucketing avoids a quadratic comparison between many columns.
function rescaledColumns(r,columns) {
  const representatives=new Map()
  for(const col of columns){
    const {entries:e,c,t}=col,n=e.length
    if(n<8||e.at(-1).row-e[0].row!==n-1||e.some(x=>!x.precise))continue
    const v=e.map(x=>x.value)
    if(new Set(v).size<6)continue
    const range=Math.max(...v)-Math.min(...v)
    if(!Number.isFinite(range)||range===0)continue
    let pivot=1
    for(let i=2;i<n;i++)if(Math.abs(v[i]-v[0])>Math.abs(v[pivot]-v[0]))pivot=i
    const scale=v[pivot]-v[0]
    const u=v.map(x=>(x-v[0])/scale)
    if(u.every((x,i)=>Math.abs(x-i*u[1])<1e-7))continue
    const key=n+'|'+u.slice(0,16).map(x=>Math.round(x*1e6)).join(',')
    const old=representatives.get(key)
    if(!old){representatives.set(key,{...col,u,scale});continue}
    if(!old.u.every((x,i)=>Math.abs(x-u[i])<1e-8))continue
    const mult=scale/old.scale, offset=v[0]-old.entries[0].value*mult
    if(!Number.isFinite(mult)||!Number.isFinite(offset)||Math.abs(mult-1)<1e-10&&Math.abs(offset)<range*1e-10)continue
    add(r,'numbers','affine-column','medium','两列数值呈固定换算关系',
      [span(old.t,old.entries[0].row,old.entries.at(-1).row,old.c),span(t,e[0].row,e.at(-1).row,c)],
      n+' 个连续数值近似满足第二列 = 第一列 × '+fmt(mult,7)+(offset<0?' − ':' + ')+fmt(Math.abs(offset),7)+'。',
      '优先核实是否为单位换算、派生指标或基线校正。若列名表示独立观测，再核对复制来源。')
  }
}

export function inspectTables(r,inputs) {
  const frequencies=new Map(), lines=new Map(), sequences=new Map(), columns=[]
  for(const raw of inputs){
    const {rows,name}=raw
    const [top,withHead]=identifyHeader(rows)
    if(top<0){warn(r,name,'未发现非空单元格。');continue}
    const first=top+Number(withHead)
    const width=rows.reduce((m,row)=>Math.max(m,row?.length||0),0)
    if(!width||width>LIMIT.cols||rows.length>LIMIT.rows||width*rows.length+r.stats.cells>LIMIT.cells) {
      warn(r,name,'表格矩形范围超出处理上限，未检查本表。请先裁去空白区或分批导出。');continue
    }
    const t={id:r.tables.length,name,rows:rows.length-first,width,hasHeader:withHead,headers:Array.from({length:width},(_,c)=>withHead&&get(rows[top],c)?clip(get(rows[top],c),80):colName(c)),excluded:[],summary:[],n:0}
    r.tables.push(t)
    r.stats.cells+=rows.length*width
    const live=Array.from({length:t.rows},(_,j)=>first+j).filter(i=>rows[i]?.some(v=>String(v??'').trim()))
    const numericRows=new Map(), measure=[]
    for(let c=0;c<width;c++){
      const header=labelKey(t.headers[c]), excluded=withHead&&meta.test(header)&&r.options.includeMeta!==true
      const entries=[], missing=[], dirty=[], ids=new Map()
      if(excluded)t.excluded.push(colName(c))
      for(const i of live){
        const value=get(rows[i],c)
        if(empty.test(value)) { missing.push(i); continue }
        if(withHead&&isId.test(header))pushIndex(ids,value,i)
        const x=parseNumber(value)
        if(!x){dirty.push({row:i,value});continue}
        if(!frequencies.has(x.key))frequencies.set(x.key,{key:x.key,n:0,excluded:0,refs:[]})
        const bucket=frequencies.get(x.key)
        bucket.n++;bucket.refs.push([t.id,i,c]);r.stats.numeric++;t.n++
        if(excluded) {bucket.excluded++; r.stats.excluded++;continue}
        entries.push({...x,row:i})
        pushIndex(numericRows,i,{c,key:x.key})
      }
      if(!r.options.longitudinal)for(const [id,list] of ids) if(list.length>1) {
        add(r,'quality','id-repeat','medium','同一标识符出现多次',list.slice(0,15).map(i=>loc(t,i,c)),
          '“'+clip(id,50)+'”出现 '+list.length+' 次。','重复测量或多时间点可能共用标识符，请核对分组和时间点。')
      }
      if(excluded||!entries.length) continue
      measure.push(c)
      columnChecks(r,t,c,entries,missing,dirty,live.length)
      if(entries.length>=4){
        const col={t,c,entries}
        const index=columns.push(col)-1
        for(let i=0;i+3<entries.length;i++){
          if(entries[i+3].row-entries[i].row!==3)continue
          const keys=entries.slice(i,i+4).map(e=>e.key)
          if(new Set(keys).size<3)continue
          const key=keys.join('|')
          const old=sequences.get(key)
          if(!old){sequences.set(key,[index,i]);continue}
          const [other,j]=old, prev=columns[other]
          if(other===index&&i-j<4)continue
          if(j&&i&&prev.entries[j-1].key===entries[i-1].key&&prev.entries[j-1].row===prev.entries[j].row-1&&entries[i-1].row===entries[i].row-1) continue
          let count=4
          while(i+count<entries.length&&j+count<prev.entries.length&&entries[i+count].key===prev.entries[j+count].key&&
            entries[i+count].row-entries[i].row===count&&prev.entries[j+count].row-prev.entries[j].row===count&&(other!==index||count<i-j))count++
          const detailed=keys.some(k=>precision(k)>=2)
          const sameWhole=entries.length===prev.entries.length&&entries.length===count
          add(r,'numbers',sameWhole?'column-copy':'series-copy',count>=6||detailed?'high':'medium',
            sameWhole?'两列测量值完全相同':'同一数列在两处出现',
            [span(prev.t,prev.entries[j].row,prev.entries[j+count-1].row,prev.c),span(t,entries[i].row,entries[i+count-1].row,c)],
            count+' 个数顺序一致。起始值为 '+keys.map(k=>clip(k,20)).join('、')+'。','核对分组标签与原始记录。若汇总表复用了原始数据，注明来源。')
        }
      }
    }
    for(const [i,row] of numericRows)if(row.length>=3&&new Set(row.map(x=>x.key)).size>=2){
      const key=row.map(e=>e.key).join('|')
      pushIndex(lines,key,{where:t.name+' · '+row.map(e=>colName(e.c)+(i+1)).slice(0,8).join('、')+(row.length>8?'…':''),n:row.length})
    }
    gatherGroups(r,t,rows,first,measure)
    if(t.n===0)warn(r,name,'没有可解析的独立数值。请检查表头、单位与小数点。')
  }
  for(const [key,list] of lines) if(list.length>1)add(r,'numbers','repeated-row',list[0].n>=4?'high':'medium','多行测量值一致',list.slice(0,12).map(x=>x.where),
    list.length+' 行的 '+list[0].n+' 个数字依次相同（'+clip(key.replaceAll('|','、'),80)+'）。','核对行标签和样本 ID，确认是否共用对照或重复录入。')
  rescaledColumns(r,columns)
  r.numbers=Array.from(frequencies.values()).sort((a,b)=>(b.n-b.excluded)-(a.n-a.excluded)||b.n-a.n)
  r.stats.distinct=r.numbers.length;r.stats.repeat=r.numbers.filter(x=>x.n>1).length
  for(const x of r.numbers){
    const n=x.n-x.excluded
    if(n<2||precision(x.key)<(n>=3?3:5))continue
    const refs=x.refs.filter(([id,,c])=>!r.tables[id].excluded.includes(colName(c)))
    add(r,'numbers','decimal-repeat','info','多位小数重复出现',refs.slice(0,10).map(([id,i,c])=>loc(r.tables[id],i,c)),
      '归一化值 '+clip(x.key,32)+' 在测量列出现 '+n+' 次。','先核对仪器精度、换算和舍入。相同小数本身不能说明数据误用。')
  }
}
