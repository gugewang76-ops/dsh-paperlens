"""Create synthetic QA documents under the project. No user files are used."""
import base64
import html
import pathlib
import random
import subprocess
from PIL import Image, ImageDraw

base=pathlib.Path('.local-test/samples').resolve()
base.mkdir(exist_ok=True,parents=True)
rng=random.Random(39281)
def synthetic(seed):
    rand=random.Random(seed)
    im=Image.new("RGB",(540,360),"#163951")
    draw=ImageDraw.Draw(im)
    for _ in range(1100):
        x,y=rand.randint(3,530),rand.randint(2,350)
        r=rand.randint(1,7)
        color=(rand.randint(32,113),rand.randint(121,255),rand.randint(135,245))
        draw.ellipse((x-r,y-r,x+r,y+r),fill=color,outline='#ddecce')
    return im
im=synthetic(21)
im.save(base/'original.png')
im.save(base/'compressed.jpg',quality=86)
im.save(base/'original.tiff',compression='tiff_lzw',save_all=True,append_images=[synthetic(82)])
synthetic(12).save(base/'independent.webp')
img=base64.b64encode((base/'original.png').read_bytes()).decode('ascii')
xmlns='''xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"
xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0"
xmlns:xlink="http://www.w3.org/1999/xlink"
xmlns:svg="urn:oasis:names:tc:opendocument:xmlns:svg-compatible:1.0"'''
def doc(kind,body):
    return '<?xml version="1.0" encoding="UTF-8"?><office:document '+xmlns+' office:version="1.2" office:mimetype="application/vnd.oasis.opendocument.'+kind+'"><office:body><office:'+kind+'>'+body+'</office:'+kind+'></office:body></office:document>'
def cell(x):
    att='office:value-type="string"' if isinstance(x,str) else 'office:value-type="float" office:value="'+str(x)+'"'
    return '<table:table-cell '+att+'><text:p>'+html.escape(str(x))+'</text:p></table:table-cell>'
def sheet(name,rows):
    data=''.join('<table:table-row>'+''.join(map(cell,row))+'</table:table-row>' for row in rows)
    return '<table:table table:name="'+name+'"><table:table-column table:number-columns-repeated="'+str(len(rows[0]))+'"/>'+data+'</table:table>'
paper=doc('text','''<text:p>合成稿件</text:p><text:p>如图 1A 所示，处理组信号明显高于对照组。</text:p><text:p>下方图像见图 2。另见图 9。</text:p><text:p>图 1A. 处理组信号低于对照组。</text:p>
<text:p><draw:frame draw:name="synthetic" text:anchor-type="as-char" svg:width="10cm" svg:height="6.67cm"><draw:image><office:binary-data>'''+img+'''</office:binary-data></draw:image></draw:frame></text:p>
<text:p>图 2. 合成图像。</text:p>'''+sheet("计数",[["V1","V2"],[1.1234,2.44],[1.33,5.88]]))
table=doc('spreadsheet',sheet('信号',[['图号','组别','信号'],['1A','对照组',9],['1A','对照组',11],['1A','处理组',8],['1A','处理组',4]])+
    sheet('平行记录',[['编号','A','B','P值']]+[[n+1,v,v,1.8 if n==2 else .013+n/100] for n,v in enumerate([1.25,5.7301,8.2505,3.6412,9.666,4.323])]))
(base/'稿件.fodt').write_text(paper)
(base/'记录.fods').write_text(table)
for ext,src in [('docx','稿件.fodt'),('xlsx','记录.fods'),('pdf','稿件.fodt')]:
    subprocess.run(['libreoffice','-env:UserInstallation='+(base/'office-profile').as_uri(),'--headless','--convert-to',ext,'--outdir',str(base),str(base/src)],check=True,timeout=40)
    assert (base/(src.split('.')[0]+'.'+ext)).stat().st_size>1000
(base/'empty.csv').write_bytes(b'')
(base/'bad.pdf').write_bytes(b'not a document')
(base/'bad.png').write_bytes(b'not an image')
(base/'正文.txt').write_text('如图 2 所示，处理组比对照组降低。')
(base/'danger.csv').write_text('ID,x,a,b\n"=SUM(5,9)",8,5,3\n"=SUM(5,9)",7,2,1\n')
print('Fixtures OK')
