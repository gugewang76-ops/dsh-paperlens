"""Produce a source archive with an explicit, reviewable allowlist.
Run after the build and pnpm pack. No publishing or network operations.
"""
import hashlib
import json
from pathlib import Path
import re
import tarfile
import zipfile

base=Path(__file__).resolve().parents[1]
out=base/'build'
pkg=json.loads((base/'package.json').read_text(encoding='utf-8'))
stem=pkg['name'].lstrip('@').replace('/','-')+'-'+pkg['version']
assert pkg['name']=='dsh-manuscript-checker' and re.fullmatch(r'\d+\.\d+\.\d+',pkg['version'])
top=['.gitignore','LICENSE','README.md','METHODS.md','VALIDATION.md','PRIVACY.md','THIRD_PARTY_NOTICES.md',
     'index.js','cordis.patch.yml','package.json','pnpm-lock.yaml','pnpm-workspace.yaml','screenshots.json']
paths=[base/name for name in top]
for folder,types in {
    'src':('.js','.css'),'scripts':('.mjs','.py','.txt'),'tests':('.mjs',),
    'lib':('.js',),'assets':('.png','.svg'),'locale':('.json',)
}.items():
    for path in sorted((base/folder).rglob('*')):
        assert not path.is_symlink()
        if path.is_file() and path.suffix in types:
            paths.append(path)

def source_checks(paths):
    for path in paths:
        assert path.is_file() and not path.is_symlink()
        rel=path.relative_to(base)
        assert not any(part in ('.git','node_modules','build','.local-test','.env','reports','private','cache') for part in rel.parts)
        if path.suffix not in ('.png','.jpg'):
            data=path.read_bytes()
            assert not re.search(rb'(?:github_pat_[A-Za-z0-9]{26,}|-----BEGIN (?:RSA |OPENSSH )?PRIVATE KEY-----|/home/[^/ \r\n]+/apps/|[?&](?:token|auth)=[A-Za-z0-9_-]{24,})',data),path
    assert len(paths)==len(set(paths))

def archive(dst,root,items):
    with zipfile.ZipFile(dst,'w',zipfile.ZIP_DEFLATED,compresslevel=8) as z:
        for path in sorted(items):
            assert root.resolve() in path.resolve().parents and not path.is_symlink()
            record=zipfile.ZipInfo(path.relative_to(root).as_posix(),date_time=(2026,1,1,0,0,0))
            record.external_attr=0o100644<<16
            record.compress_type=zipfile.ZIP_DEFLATED
            z.writestr(record,path.read_bytes())
    with zipfile.ZipFile(dst) as z:
        assert z.testzip() is None and len(z.infolist())==len(items)
    print(dst.name,len(items),'files',dst.stat().st_size,'bytes')

def inspect_tarball():
    required={'package.json','README.md'}
    for entry in pkg['files']:
        path=base/entry
        if path.is_dir():
            required.update(str(f.relative_to(base)) for f in path.rglob('*') if f.is_file())
        else:
            required.add(entry)
    with tarfile.open(out/(stem+'.tgz'),'r:gz') as t:
        seen=set()
        for member in t:
            assert member.isfile() and member.name.startswith('package/')
            rel=member.name[len('package/'):]
            assert rel in required and rel not in seen,rel
            seen.add(rel)
            body=t.extractfile(member).read()
            if rel=='package.json':
                manifest=json.loads(body)
                for k in ['name','version','dsh','engines','exports','files']:
                    assert manifest[k]==pkg[k]
            else:
                assert body==(base/rel).read_bytes(),rel
        assert required==seen,required-seen
    print(stem+'.tgz checked',len(seen),'files')

source_checks(paths)
inspect_tarball()
archive(out/(stem+'-source.zip'),base,paths)
market=out/'market'
if market.is_dir():
    items=[x for x in market.rglob('*') if x.is_file()]
    for x in items:
        assert x.suffix in ('.md','.json','.yml','.png')
    assert len([x for x in items if x.suffix=='.yml'])==1
    archive(out/(stem+'-market.zip'),market,items)
names=[stem+'.tgz',stem+'-source.zip','论文核查助手.html','PaperLens.html','engine-sha256.json']
if market.is_dir(): names.append(stem+'-market.zip')
for name in ['论文核查助手-演示报告.html','benchmark.json','challenge.json','annotation-tests.json','annotation-baseline.json','unit-tests.txt','使用与发布指南.md']:
    if name=='论文核查助手-演示报告.html' and pkg.get('private'):continue
    if (out/name).is_file(): names.append(name)
# Keep demonstration inputs and measured controls separate from the package.
images=out/'study-images'
if images.is_dir() and (out/'图片专项实测.md').is_file():
    samples=[]
    for directory,short in [('blot','条带'),('sparse','荧光'),('faint','弱纹理'),('legend','图例对照')]:
        for label in ('AB' if directory=='legend' else 'ABC'):
            p=images/directory/(short+'-'+label+'.png')
            assert p.is_file() and not p.is_symlink() and p.read_bytes()[:8]==b'\x89PNG\r\n\x1a\n'
            samples.append(p)
    reports=['图片专项实测.md','study-summary.json']
    assert all((out/f).is_file() for f in reports)
    archive(out/(stem+'-studies.zip'),out,samples+[out/f for f in reports])
    names.extend([stem+'-studies.zip',*reports])
    for tag in ('015',pkg['version'].replace('.','')):
        for group in ('demo','stress','edge','holdout','reserve'):
            name='study-'+group+'-'+tag+'.json'
            if (out/name).is_file():
                item=json.loads((out/name).read_text())
                assert item['set']==group and item['version'].replace('.','')==tag
                names.append(name)
# These reports are separate from the installable and market archives.
if (out/'四处漏检复测.html').is_file():
    names.extend(['四处漏检复测.html','四处漏检复测.md','fragment-diagnosis.json'])
    for suffix in ('012','013','014','015',pkg['version'].replace('.','')):
        for series in ('','reserve-','blind-','fresh-','audit-','confirm-'):
            filename='fragment-'+series+suffix+'.json'
            if suffix=='012' and series in ('fresh-','audit-','confirm-'):continue
            if suffix!=pkg['version'].replace('.','') and not (out/filename).exists():continue
            result=json.loads((out/filename).read_text())
            assert result['version'].replace('.','')==suffix
            assert len(result['collection'])==2
            for run in result['collection']:
                assert len(run['rows'])==(104 if series in ('audit-','confirm-') else 40)
                assert len(run['negatives'])==90
            names.append(filename)
if (out/'三处漏检复测.html').is_file():
    names.extend(['三处漏检复测.html','三处漏检复测.md'])
    for tag in ('013',pkg['version'].replace('.','')):
        for prefix in ('shape-controls-','fragment-orders-'):
            file=prefix+tag+'.json'
            if tag=='013' and not (out/file).exists():continue
            record=json.loads((out/file).read_text())
            assert record['version'].replace('.','')==tag
            names.append(file)
    for tag in ('013',pkg['version'].replace('.','')):
        file='fragment-batch-'+tag+'.json'
        if (out/file).is_file():
            data=json.loads((out/file).read_text())
            assert data['version'].replace('.','')==tag and len(data['scans'])==4
            assert all(len(r['rows'])==21 for r in data['scans'])
            names.append(file)
    for report in ['fragment-speed-'+pkg['version'].replace('.','')+'.json']:
        if (out/report).is_file():names.append(report)
for label in ('benchmark','challenge','annotation'):
    for tag in ('','-014','-015','-016'):
        name=label+'-unfiltered'+tag+'.json'
        if (out/name).is_file():names.append(name)
# The diagnostic records are not included in the installed plugin.
token=pkg['version'].replace('.','')
assert (out/'论文核查助手.html').read_bytes()==(out/'PaperLens.html').read_bytes()
if (out/'加噪细线复验.html').is_file():
    names.extend(['加噪细线复验.html','加噪细线复验.md'])
    for tag in ('014',token):
        for label,n in [('orders',8),('controls',32),('holdout',96),
                        ('independent-controls',32),('independent-holdout',96),
                        ('final-controls',64),('final-holdout',160)]:
            filename='filament-'+label+'-'+tag+'.json'
            r=json.loads((out/filename).read_text())
            assert r['version'].replace('.','')==tag
            assert [g['on'] for g in r['collection']]==[True,False]
            assert all(len(g['rows'])==n for g in r['collection'])
            names.append(filename)
        filename='filament-batch-'+tag+'.json'
        r=json.loads((out/filename).read_text())
        assert r['version'].replace('.','')==tag and len(r['scans'])==4
        assert all(len(x['rows'])==36 for x in r['scans'])
        names.append(filename)
    for extra in ['interim','interim-controls','browser']:
        extra_tag=token if extra=='browser' else '015'
        filename='filament-'+extra+'-'+extra_tag+'.json'
        r=json.loads((out/filename).read_text())
        assert r['version'].replace('.','')==extra_tag
        if extra=='browser':assert len(r['rows'])==8
        names.append(filename)
if (out/'颗粒缩小复验.html').is_file():
    extra=['颗粒缩小复验.html','颗粒缩小复验.md','grain-diagnosis.json']
    groups={'replay':4,'variations':28,'development':192,'stress':128,
            'controls':128,'lattice':64,'reserve':320,'holdout':192,
            'independent':192,'replicas':128,'final':384,'extreme':192,
            'arrays':192,'negatives':256}
    for tag in ('015',token):
        for series,count in groups.items():
            filename=f'grain-{series}-{tag}.json'
            doc=json.loads((out/filename).read_text())
            assert doc['series']==series and doc['version'].replace('.','')==tag and doc['mode']=='both'
            assert len(doc['rows'])==count
            extra.append(filename)
    for key in ['speed','regression','browser','evidence','integration','batch']:
        extra.append(f'grain-{key}-{token}.json')
    scores=json.loads((out/f'grain-evidence-{token}.json').read_text())
    assert all(x['target']=='hit' and x['flags']==0 for x in scores['history'][1])
    timing=json.loads((out/f'grain-speed-{token}.json').read_text())
    assert timing['versions']==['0.1.5',pkg['version']] and timing['rounds']==6
    host=json.loads((out/f'grain-integration-{token}.json').read_text())
    assert len(host['views'])==8 and all(x['status']=='hit' for x in host['views'])
    assert all((out/name).is_file() for name in extra)
    # Input hashes and replay status must also be independently verifiable
    # when only the source archive and this evidence bundle are available.
    audits=[out/f'fragment-audit-{tag}.json' for tag in ('015',token)]
    assert all(p.is_file() for p in audits)
    archive(out/(stem+'-grain.zip'),out,[out/name for name in extra]+audits)
    names.extend(extra+[stem+'-grain.zip'])
assert len(set(names))==len(names)
def digest(name):return hashlib.sha256((out/name).read_bytes()).hexdigest()
(out/'SHA256SUMS').write_text(''.join(digest(n)+'  '+n+'\n' for n in names),encoding='utf-8')
