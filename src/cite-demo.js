import {makeSource} from './cite-search.js'
import {textBlocks} from './cite-parse.js'
export function citationDemo(){
  const body=[
    '摘要','药物A显著降低血压20% [1]。',
    '结果','药物A在48小时后显著升高血压20% [1]。药物A在48小时后显著降低血压35% [1]。',
    '共享数据导致引用次数增加 [2]。共享数据与引用次数增加相关 [2]。',
    '药物B降低患者血糖 [3]。药物C显著提高睡眠评分 [4]。',
    '药物A显著降低血压20% [1, 5]。','讨论','运动显著改善睡眠 [6]。'
  ].join('\n')
  const bibliography=[
    '1. Lin M, Wang S. Blood pressure in a fictional trial. Demo Med. 2024;2(1):5-9.',
    '2. Hall R, Xu Q. Citation patterns in a fictional cohort. Demo Res. 2023;8:18-27.',
    '3. Chen A. Glucose in an illustrative mouse study. Demo Metab. 2022;4:70-76.',
    '4. Smith M. Sleep scores and uncertainty. Demo Sleep. 2025;12:50-58.',
    '5. Johnson K. Weight after an intervention. Demo Med. 2023;9:122-126.',
    '6. Zhao T. Exercise and sleep. Demo Health. 2024;10:3-4.',
    '7. Zhao T. Exercise and sleep. Demo Health. 2024;10:3-4.'
  ].join('\n')
  const sources=[
    ['血压与时间点','Methods\nThe trial included 70 adults.\nResults\nDrug A significantly reduced blood pressure by 20% at 48 hours (P = 0.002). Heart rate remained unchanged.'],
    ['关联与因果','Methods\nThis was an observational cohort study of published articles.\nResults\nSharing data was associated with an increase in citations.\nDiscussion\nThe study cannot establish causality.'],
    ['动物与人群','Methods\nThe study included mice only.\nResults\nIn mice, drug B reduced blood glucose. Body weight did not differ between groups.'],
    ['趋势与显著性','Results\nDrug C increased sleep scores, but the difference was not statistically significant (P = 0.18).'],
    ['相同干预与不同指标','Results\nDrug A reduced body weight by 20%. There was no change in heart rate.'],
    ['仅有摘要','Abstract\nExercise significantly improved sleep in adults.','abstract']
  ].map(([name,txt,scope],i)=>makeSource(txt,{id:'S'+(i+1),name:'模拟原文 '+(i+1)+' · '+name,scope:scope||'full',origin:'demo'}))
  for(const s of sources)for(const b of s.blocks)b.where=b.where.replace(/^原文/,s.name)
  return {body,bib:bibliography,manuscript:textBlocks(body,'示例文稿'),bibliography:textBlocks(bibliography,'示例书目'),sources,edits:{bindings:Object.fromEntries(sources.map((s,i)=>['R'+(i+1),s.id]))},journal:'plos',demo:true}
}
// Real metadata only. The full text is retrieved after a separate explicit opt-in.
export function openExample(){
  const body='Results\n共享数据与引用次数增加69%相关 [1]。共享数据导致引用次数增加69% [1]。共享数据与引用次数下降69%相关 [1]。共享数据与引用次数增加96%相关 [1]。'
  const bib='1. Piwowar HA, Day RS, Fridsma DB. Sharing detailed research data is associated with increased citation rate. PLoS One. 2007;2(3):e308. doi: 10.1371/journal.pone.0000308.'
  return {body,bib,manuscript:textBlocks(body,'公开文献示例'),bibliography:textBlocks(bib,'公开书目'),journal:'plos',sources:[],edits:{},example:true}
}
