// Browser-rendered controls. All textures and labels here are synthetic.
// No external fonts, datasets, or screen captures are fetched.
import {chromium} from 'playwright-core'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
export const folder='.local-test/plots'
export async function renderCases(){
  await mkdir(folder,{recursive:true})
  const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',chromiumSandbox:true})
  try{
    const page=await b.newPage({offline:true,locale:'zh-CN'})
    const demo=await readFile('src/demo.js','utf8')
    await page.addScriptTag({content:demo.replace('export async function','async function')})
    const cases=await page.evaluate(async()=>{
      const frames=new Map(),cases=[]
      function canvas(w=660,h=470,bg='white'){
        const c=document.createElement('canvas');c.width=w;c.height=h
        const g=c.getContext('2d',{willReadFrequently:true})
        g.fillStyle=bg;g.fillRect(0,0,w,h)
        return c
      }
      function pair(name,a,b,kind='negative',roi){
        frames.set(name+'-a',a)
        if(b)frames.set(name+'-b',b)
        cases.push({name,kind,roi,sources:[name+'-a',...b?[name+'-b']:[]]})
      }
      function repeat(img,x,y,w,h,cx,cy,ang=0,scale=1,mirror=false,dest=img){
        const g=dest.getContext('2d')
        g.save();g.translate(cx,cy);g.rotate(ang*Math.PI/180);g.scale(mirror?-scale:scale,scale)
        g.drawImage(img,x,y,w,h,-w/2,-h/2,w,h);g.restore()
        return {sx:x+w/2,sy:y+h/2,cx,cy,ang,scale,mirror}
      }
      function key(g,x,y,dark=false){
        g.save();g.translate(x,y)
        g.fillStyle=dark?'#172531':'#fbfcff';g.fillRect(0,0,198,108)
        g.strokeStyle=dark?'#f6f9fe':'#42567c';g.lineWidth=1;g.strokeRect(0,0,198,108)
        for(const [i,label] of ['Reference 组 1','Condition 2','Adjusted p < 0.05'].entries()){
          g.fillStyle=['#3b9792','#ea9942','#346aaf'][i];g.fillRect(11,12+i*33,21,17)
          g.fillStyle=dark?'white':'#1f3a52';g.font='16px sans-serif';g.textAlign='left'
          g.fillText(label,43,26+i*33)
        }
        g.restore()
      }
      function plot(seed=1,{dark=false,legend=false,bars=false,grid=true,noData=false,heading=true}={}){
        const c=canvas(660,470,dark?'#162133':'#fff'),g=c.getContext('2d')
        const fg=dark?'#f3f4ff':'#1c3745'
        const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
        const line=(x,y,X,Y,width=1,color=fg)=>{
          g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()
        }
        g.fillStyle=fg;g.font='bold 23px Arial'
        if(heading)g.fillText('Response at 24 h · 结果比较',90,36)
        if(grid)for(let j=0;j<7;j++)line(88,382-j*52,611,382-j*52,1,dark?'#444959':'#d9e2e8')
        line(88,60,88,382,2);line(88,382,612,382,2)
        g.textAlign='right';g.font='15px Arial'
        for(let j=0;j<7;j++){
          g.fillText((j/5).toFixed(2),77,387-j*52)
          line(82,382-j*52,88,382-j*52)
        }
        g.textAlign='center'
        for(let j=0;j<7;j++){
          const x=125+74*j
          g.fillStyle=fg;g.font='16px Arial';g.fillText('T '+(j+1),x,405);line(x,383,x,389)
          if(!noData&&bars){
            const y=98+Math.round(rng()*235)
            g.fillStyle=['#5291ac','#a47c19','#4aafa6'][j%3];g.fillRect(x-23,y,46,381-y)
            line(x,y-12,x,y+12,2);line(x-7,y-12,x+7,y-12,2)
          }
        }
        g.fillStyle=fg;g.font='bold 18px sans-serif';g.fillText('Time / 时间 (h)',333,441)
        g.save();g.translate(25,233);g.rotate(-Math.PI/2);g.fillText('Signal change (%)',0,0);g.restore()
        if(!noData&&!bars)for(let i=0;i<2;i++){
          const color=['#217fab','#cb7934'][i]
          let last
          for(let j=0;j<11;j++){
            const x=110+48*j,y=92+Math.round(rng()*255)
            if(last)line(...last,x,y,3,color)
            g.fillStyle=color;g.beginPath();g.arc(x,y,4.5,0,2*Math.PI);g.fill()
            last=[x,y]
          }
        }
        if(legend)key(g,387,75,dark)
        return c
      }
      async function jpeg(c,quality=.88){
        const dest=canvas(c.width,c.height)
        const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',quality))
        const bmp=await createImageBitmap(blob)
        dest.getContext('2d').drawImage(bmp,0,0);bmp.close()
        return dest
      }
      function panel(seed,decoration,opaque=true){
        const c=canvas(),g=c.getContext('2d')
        g.drawImage(texture(seed),0,0,c.width,c.height)
        if(decoration==='legend')key(g,253,125)
        if(decoration==='title'){
          if(opaque){g.fillStyle='#fff';g.fillRect(0,0,c.width,82)}
          g.fillStyle=opaque?'#102945':'#ffffff'
          g.font='bold 28px Arial';g.fillText('B    Reference image · scale 20 µm',44,47)
        }
        if(decoration==='scale'){
          g.fillStyle='#fff';g.fillRect(441,431,180,7)
          g.font='bold 25px Arial';g.fillText('100 µm',482,422)
        }
        return c
      }
      pair('demo-standard',barChart())
      // Vary only the label font to expose different rasterisation in the
      // identical demo chart geometry. Include small font and CJK variants.
      for(const [i,font] of ['22px "Droid Sans Fallback"','21px "Noto Sans CJK SC"','bold 22px sans-serif','24px sans-serif','26px sans-serif'].entries()){
        const c=barChart(),g=c.getContext('2d')
        g.fillStyle='white';g.fillRect(0,395,660,70)
        g.font=font;g.textAlign='center';g.fillStyle='#28474e'
        for(const [x,label] of [[220,'对照组'],[460,'处理组']])g.fillText(label,x,426)
        pair('demo-label-'+i,c)
      }
      const left=plot(144,{bars:true,legend:true}),right=plot(891,{bars:true,legend:true})
      pair('shared-bars',left,right)
      pair('shared-lines',plot(41),plot(925))
      pair('shared-axes-no-title',plot(41,{heading:false,grid:false}),plot(925,{heading:false,grid:false}))
      pair('shared-dark-grid',plot(3,{dark:true}),plot(77,{dark:true}))
      pair('shared-key-jpeg',await jpeg(left,.85),await jpeg(right,.8))
      pair('shared-key-dark',plot(117,{dark:true,legend:true,bars:true}),plot(318,{dark:true,legend:true,bars:true}))
      pair('self-ticks',plot(1))
      pair('self-axis-title-key',left)
      const keys=plot(521,{noData:true});key(keys.getContext('2d'),128,120);key(keys.getContext('2d'),375,214)
      pair('self-legend',keys)
      const text=canvas(510,360),tg=text.getContext('2d')
      for(const y of [80,217]){
        tg.font='bold 24px sans-serif';tg.fillStyle='#234455'
        tg.fillText('Control 对照组 (n = 3)',114,y)
        tg.fillText('Sample A   P < 0.05',114,y+33)
      }
      pair('self-text',text)
      for(const style of ['legend','title','scale'])pair('different-fields-'+style,panel(921,style),panel(634,style))
      pair('different-fields-overprint',panel(58,'title',false),panel(128,'title',false))
      // Positive controls: preserving data under repeated layout is crucial.
      const A=plot(91,{noData:true,legend:true}),B=plot(205,{noData:true,legend:true})
      A.getContext('2d').drawImage(texture(115),108,105,249,231)
      B.getContext('2d').drawImage(texture(226),105,78,255,290)
      const roi=repeat(A,140,147,159,132,240,236,19,.85,false,B)
      pair('shared-layout-real-copy',A,B,'local',roi)
      const mixed=canvas(690,440),m=mixed.getContext('2d')
      m.drawImage(texture(42),20,20,297,268)
      m.drawImage(texture(74),365,20,297,268)
      key(m,44,315);key(m,389,315)
      const match=repeat(mixed,64,66,194,151,524,151,9,1)
      pair('copy-under-keys',mixed,null,'local',match)
      const ab=panel(62,'title'),bb=panel(14,'title')
      pair('photo-common-header',ab,bb,'local',repeat(ab,15,183,202,157,465,298,-16,1.02,true,bb))
      const e=panel(9,'scale'),f=panel(80,'scale')
      pair('photo-copy-at-margin',e,f,'local',repeat(e,8,3,178,129,465,110,18,.86,false,f))
      const chart=plot(301,{bars:true})
      pair('chart-byte-copy',chart,chart,'full')
      pair('chart-jpeg-copy',chart,await jpeg(chart,.88),'full')
      const shrunk=canvas(495,353)
      shrunk.getContext('2d').drawImage(left,0,0,495,353)
      pair('chart-resized',left,shrunk,'full')
      const rotation=canvas(left.height,left.width)
      rotation.getContext('2d').translate(left.height,0);rotation.getContext('2d').rotate(Math.PI/2)
      rotation.getContext('2d').drawImage(left,0,0)
      pair('chart-rotated',left,rotation,'full')
      const newTitle=plot(144,{bars:true,legend:true,heading:false})
      pair('chart-removed-heading',left,newTitle,'full')
      // Additional controls with different rasterisation, labels and tones.
      function stamp(seed,style){
        const c=panel(seed),g=c.getContext('2d')
        if(style==='dense'){
          g.fillStyle='#161f26';g.fillRect(42,134,541,150)
          g.fillStyle='#ddd';g.font='bold 14px serif'
          for(let i=0;i<5;i++)g.fillText('Intensity  |  vehicle control  |  48 h sample   (n = 10)    #  '+(i+1),63,158+i*25)
        }else if(style==='overlay'){
          g.fillStyle='#fff';g.font='bold 35px Arial'
          g.fillText('Panel C   * * *   P < 0.01',74,258)
        }else if(style==='lightbox'){
          g.fillStyle='rgba(255,255,255,.87)';g.fillRect(83,126,412,101)
          g.fillStyle='#293d48';g.font='bold 27px Arial'
          g.fillText('Intensity change (%)',112,171)
          g.fillText('A  24 h    B  48 h',112,208)
        }else if(style==='tilted'){
          g.save();g.translate(248,124);g.rotate(.27);key(g,0,0);g.restore()
        }else if(style==='bar'){
          g.fillStyle='black';g.fillRect(60,207,384,117)
          g.fillStyle='white';g.fillRect(95,230,305,12)
          g.font='bold 48px Arial';g.fillText('100 µm',167,304)
        }
        return c
      }
      for(const style of ['dense','overlay','lightbox','bar','tilted']){
        const a=stamp(974,style),b=stamp(214,style)
        pair('extra-stamp-'+style,a,b)
      }
      for(const [i,quality] of [.56,.75,.94].entries()){
        const settings={legend:true,dark:i===1,bars:i===2}
        const a=plot(555,settings),b=plot(986,settings)
        pair('extra-compressed-'+i,await jpeg(a,quality),await jpeg(b,quality))
      }
      const magnify=(a,ratio)=>{
        const b=canvas(Math.round(a.width*ratio),Math.round(a.height*ratio))
        b.getContext('2d').drawImage(a,0,0,b.width,b.height)
        return b
      }
      pair('extra-hires-font',magnify(left,1.7),magnify(right,1.7))
      pair('extra-mixed-dpi',magnify(left,1.55),magnify(right,.88))
      pair('extra-compressed-self-key',await jpeg(keys,.72))
      const histA=plot(83,{legend:true}),histB=plot(145,{legend:true})
      pair('extra-different-curves',histA,histB)
      pair('extra-chart-full-jpeg',histA,await jpeg(histA,.70),'full')
      const mirror=canvas(),mg=mirror.getContext('2d')
      mg.translate(660,0);mg.scale(-1,1);mg.drawImage(histA,0,0)
      pair('extra-chart-mirror',histA,mirror,'full')
      const low=stamp(215,'dense'),high=stamp(617,'dense')
      pair('extra-mixed-rotated',low,high,'local',repeat(low,178,298,221,143,440,374,-12,.89,false,high))
      const same=stamp(424,'bar')
      pair('extra-true-self',same,null,'local',repeat(same,32,36,212,149,522,333,0,1))
      globalThis.frameData=key=>{
        const c=frames.get(key),w=c.width,h=c.height,raw=c.getContext('2d').getImageData(0,0,w,h).data
        const gray=new Uint8Array(w*h)
        for(let i=0,j=0;i<raw.length;i+=4,j++)gray[j]=(77*raw[i]+150*raw[i+1]+29*raw[i+2]+128)>>8
        let str=''
        for(let i=0;i<gray.length;i+=16384)str+=String.fromCharCode(...gray.subarray(i,i+16384))
        return {w,h,gray:btoa(str),png:c.toDataURL().split(',')[1]}
      }
      return cases
    })
    for(const entry of cases){
      entry.frames=[]
      for(const id of entry.sources){
        const {w,h,gray,png}=await page.evaluate(k=>globalThis.frameData(k),id)
        const bytes=Buffer.from(png,'base64')
        await writeFile(folder+'/'+id+'.gray',Buffer.from(gray,'base64'))
        await writeFile(folder+'/'+id+'.png',bytes)
        entry.frames.push({w,h,width:w,height:h,name:id+'.png',digest:createHash('sha256').update(bytes).digest('hex')})
      }
    }
    await writeFile(folder+'/cases.json',JSON.stringify(cases,null,2))
    return cases
  }finally{await b.close()}
}
