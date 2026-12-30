import test from 'node:test'
import assert from 'node:assert/strict'
import {atomicClaims,parseManuscript,textBlocks} from '../src/cite-parse.js'
function parse(body,style=''){
  const bib=['One','Two','Three','Four','Five','Six'].map((v,i)=>(i+1)+'. Jones A. Research '+v+'. Demo J. 2020;4:7-11. doi: 10.5555/fixture-'+(i+1)+'.').join('\n')
  return parseManuscript(textBlocks(body),textBlocks(bib),{style})
}
for(const kind of ['','parenthesis']){
 for(const example of ['QtrMz(2,3)R','Pq(2,3,4)P2','Qx（２，３）S','MR(2, 3)Λ','mZ(3)T','aBc(2,3)P₃','Vx(1,2)B-4']){
  test('do not cite the digits of an inline identifier '+example+' / '+(kind||'auto'),()=>{
    const s='Report '+example+' showed a higher rate [1].\nAnother study found a lower rate [3].'
    const {links}=parse(s,kind)
    assert.deepEqual(links.map(x=>x.label),['[1]','[3]'])
    assert.ok(links[0].claim.includes(example))
    assert.ok(links[1].claim.includes('Another study'))
    assert.ok(!links[1].claim.includes(example))
  })
 }
 for(const [sentence,want] of [
  ['Rates increased (2,3).',['[2]','[3]']],
  ['Values increased(2,3) before adjustment.',['[2]','[3]']],
  ['As reported by Lee(2,3) and Brown(4), the value decreased.',['[2]','[3]','[4]']],
  ['结果升高（2，3），但未达显著。',['[2]','[3]']],
  ['方法 A（2，3）使读数增加。',['[2]','[3]']],
  ['This report(3)shows a decrease.',['[3]']],
  ['Rates increased(2,3)After adjustment.',['[2]','[3]']],
  ['The ZQ [2,3] values increased.',['[2]','[3]']],
  ['The Qx(2,3)Z group had lower scores (1,4).',['[1]','[4]']],
  ['See Fig. (3) and Table (2). Rates were stable [6].',['[6]']]
 ]){
  test('keep citation syntax '+sentence+' / '+(kind||'auto'),()=>{
    assert.deepEqual(parse(sentence,kind).links.map(x=>x.label),want)
  })
 }
}
test('a noun ending in -promoter is not its own proposition',()=>{
 const s='In a survey coordinated by a local arts promoter, less than half of the visitors reported changes'
 assert.deepEqual(atomicClaims(s),[s])
})
test('a genuine verb still separates the two assertions',()=>{
 assert.deepEqual(atomicClaims('The course promoted active learning, but visits decreased'),['The course promoted active learning','visits decreased'])
})
