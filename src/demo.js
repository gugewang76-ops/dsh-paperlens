// Seeded synthetic examples. Drawn on demand so no real study data is shipped.
function texture(seed){
  const c=document.createElement('canvas')
  c.width=720;c.height=480
  const g=c.getContext('2d')
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  g.fillStyle='#071e27';g.fillRect(0,0,c.width,c.height)
  for(let i=0;i<2400;i++){
    const x=rand()*720,y=rand()*480,r=rand()**2*10+1.3,angle=rand()*Math.PI
    g.beginPath()
    g.ellipse(x,y,r*1.15,r*.78,angle,0,2*Math.PI)
    const v=rand()
    g.fillStyle='rgba('+(v>.8?'219,240,159':'80,208,184')+','+(.14+rand()*.52)+')'
    g.fill()
    g.lineWidth=.55+rand()*.95
    g.strokeStyle='rgba(175,245,219,'+(.33+rand()*.6)+')'
    g.stroke()
    if(r>5){
      g.beginPath();g.arc(x+r*.3,y-r*.23,r*.26,0,Math.PI*2)
      g.fillStyle='#d4fbb4';g.fill()
    }
  }
  return c
}
const png=(canvas,name)=>new Promise(resolve=>canvas.toBlob(b=>resolve(new File([b],name,{type:'image/png'})),'image/png'))
function barChart(){
  const c=document.createElement('canvas');c.width=660;c.height=470
  const g=c.getContext('2d')
  g.fillStyle='white';g.fillRect(0,0,660,470)
  g.fillStyle='#163b44';g.font='bold 25px Arial';g.fillText('A   Signal (a.u.)',36,45)
  for(let t=0;t<5;t++){
    const y=388-t*74
    g.strokeStyle='#d9e3e4';g.lineWidth=1;g.beginPath();g.moveTo(90,y);g.lineTo(600,y);g.stroke()
    g.fillStyle='#4e6a73';g.font='18px Arial';g.fillText(String(t*3),52,y+6)
  }
  g.strokeStyle='#3a555c';g.lineWidth=2;g.beginPath();g.moveTo(90,76);g.lineTo(90,388);g.lineTo(600,388);g.stroke()
  g.textAlign='center'
  for(const [x,v,label,color] of [[220,10,'对照组','#64879e'],[460,6,'处理组','#169684']]){
    const y=388-v*74/3
    g.fillStyle=color;g.fillRect(x-60,y,120,388-y)
    g.font='bold 24px Arial';g.fillText(String(v),x,y-14)
    g.fillStyle='#28474e';g.font='22px sans-serif';g.fillText(label,x,426)
  }
  return c
}
export async function demoFiles(){
  const a=texture(414),b=texture(181)
  const ctx=b.getContext('2d')
  ctx.save();ctx.translate(465,248);ctx.rotate(27*Math.PI/180);ctx.scale(.84,.84)
  ctx.drawImage(a,80,110,320,235,-160,-117.5,320,235);ctx.restore()
  const table='图号,组别,样本编号,信号\n1A,对照组,C1,9.3\n1A,对照组,C2,10.2\n1A,对照组,C3,10.5\n1A,处理组,T1,5.5\n1A,处理组,T2,6.2\n1A,处理组,T3,6.3\n'
  const series='编号,读数甲,读数乙,稀释梯度\n1,1.2345,2.931,1\n2,3.4461,1.2345,2\n3,2.8812,3.4461,3\n4,7.3102,2.8812,4\n5,5.1234,7.3102,5\n6,9.4532,5.1234,6\n7,6.3192,9.4532,7\n8,2.0359,4.792,8\n'
  const body='演示稿 · 全部内容均为合成示例\n如图 1A 所示，处理组信号显著高于对照组（P = 0.18）。\n两处采集视野见图 2A 和图 2B，另见图 4。\n样本占比为 3/8 (43%)。\n\n图 1A. 处理组信号低于对照组。\n图 2. (A) 视野一。(B) 视野二。'
  return [new File([body],'演示稿.txt',{type:'text/plain'}),new File([table],'信号原始值.csv',{type:'text/csv'}),
    new File([series],'平行记录.csv',{type:'text/csv'}),await png(barChart(),'图1A.png'),await png(a,'图2A.png'),await png(b,'图2B.png')]
}
