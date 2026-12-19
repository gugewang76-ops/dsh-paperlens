# Aggregate only paired observations. Skip a missing old reference on a new build.
import collections, json, pathlib, sys
root=pathlib.Path(__file__).resolve().parents[1]
out=root/'build'
version=json.loads((root/'package.json').read_text())['version']
studies={'demo':'界面演示','stress':'变换与弱信号','edge':'小区域与压缩','holdout':'独立变换复验','reserve':'独立难例复验'}
types={'blot':'Western blot 条带','sparse':'稀疏荧光','faint':'低对比度'}
groups={'demo':(2,4),'stress':(9,6),'edge':(9,9),'holdout':(9,6),'reserve':(9,9)}
names={'single':'小区域平移','small-turn':'小区域旋转','small-within':'图内小区域平移',
       'small-flip':'小区域镜像','jpeg92':'JPEG 92','jpeg82':'JPEG 82','jpeg-within':'图内 JPEG 87',
       'jpeg-weak':'弱信号 JPEG 90','weak-small':'微弱小区域','common-keys':'相同图例',
       'independent-jpeg':'独立 JPEG','independent-weak-jpeg':'独立弱信号 JPEG','reduced':'缩小旋转',
       'mirrored':'镜像旋转','within-turn':'图内旋转','within-mirror':'图内镜像','within':'图内平移',
       'unchanged':'跨图平移','small':'小区域','noisy':'加噪声','dim':'微弱信号',
       'independent-labels':'相同标签','independent-dim':'独立弱信号','demo':'演示'}
def read(ver,key):
    f=out/('study-'+key+'-'+ver.replace('.','')+'.json')
    if not f.is_file():return None
    obj=json.loads(f.read_text())
    assert obj['version']==ver and obj['set']==key
    rows=obj['rows']
    identifiers=lambda flag:[(r['type'],r['name'],r['slot'],r['hashes'],r['truth']) for r in rows if r['on']==flag]
    assert identifiers(True)==identifiers(False)
    assert len(set((k,n,s) for k,n,s,_,_ in identifiers(True)))==len(identifiers(True))
    for flag in [True,False]:
        for kind in types:
            group=[r for r in rows if r['on']==flag and r['type']==kind]
            assert (sum(bool(r['truth']) for r in group),sum(not r['truth'] for r in group))==groups[key]
            for r in group:
                assert r['status'] in (['hit','miss','wrong'] if r['truth'] else ['falseAlert','clean'])
                assert all(len(h)==64 for h in r['hashes'])
                if r['found']:assert isinstance(r['found']['points'],int) and -1<=r['found']['correlation']<=1
    return rows,identifiers(True)
old='0.1.5'
datasets={version:{}}
for key in studies:
    current=read(version,key)
    assert current,key
    datasets[version][key]=current[0]
    before=read(old,key)
    if before:
        assert current[1]==before[1], 'input or transform changed in '+key
        datasets.setdefault(old,{})[key]=before[0]
if old in datasets:assert set(datasets[old])==set(studies)
def tally(rows):
    c=collections.Counter(r['status'] for r in rows)
    return {'positive':c['hit']+c['miss']+c['wrong'],'hit':c['hit'],'miss':c['miss'],'wrong':c['wrong'],
            'negative':c['falseAlert']+c['clean'],'alerts':c['falseAlert'],'incomplete':sum(r['incomplete'] for r in rows)}
def counts(ver,flag,keys=None,kind=None):
    return tally([r for k in keys or studies for r in datasets[ver][k] if r['on']==flag and (not kind or kind==r['type'])])
def show(c):
    return '{hit}/{positive} | {miss} | {wrong} | {alerts}/{negative} | {incomplete}'.format(**c)
headers=['| 样本与设置 | 正确定位 | 漏检 | 错位 | 误报 / 无复制对照 | 未完成 |','| --- | ---: | ---: | ---: | ---: | ---: |']
lines=['# 论文核查助手 '+version+' · 图片专项实测','','这些是人工合成的图像对照。建议默认开启标注过滤。未发现重复时，仍需核对原始文件、样本编号、共用对照和排版副本。','','## 各类图片的结果','',*headers]
summary=[]
for kind in [*types,None]:
    for flag in [True,False]:
        c=counts(version,flag,kind=kind)
        print(types.get(kind,'合计'),'开' if flag else '关',show(c))
        summary.append(dict(kind=kind,filter=flag,**c))
        lines.append('| '+types.get(kind,'合计')+(' · 开启' if flag else ' · 关闭')+' | '+show(c)+' |')
lines+=['','## 分组结果','',*headers]
for key,name in studies.items():
    for flag in [True,False]:
        c=counts(version,flag,[key])
        lines.append('| '+name+(' · 开启' if flag else ' · 关闭')+' | '+show(c)+' |')
if old in datasets:
    lines+=['','## 相同输入上的旧版对照','','逐项核对了样例名、图像灰度 SHA-256、图对、复制坐标和变换参数。未完成的图内检查单独标记，不能视为已排除。','',*headers]
    for ver in [old,version]:
        for flag in [True,False]:
            c=counts(ver,flag)
            print(ver,'开' if flag else '关',show(c))
            lines.append('| '+ver+(' · 开启' if flag else ' · 关闭')+' | '+show(c)+' |')
    lines+=['','## 另一组种子与变换下的复验','','最后两组在完成首轮调整后才用于评估，与前三组使用不同的种子，旋转角度、缩放或放置位置也有变化。生成器相同，不能视为真实论文的独立验证。','',*headers]
    for ver in [old,version]:
        for flag in [True,False]:
            c=counts(ver,flag,['holdout','reserve'])
            print('复验',ver,'开' if flag else '关',show(c))
            lines.append('| '+ver+(' · 开启' if flag else ' · 关闭')+' | '+show(c)+' |')
lines+=['','## 漏检、错位和误报逐项核查','','| 组别 | 图像类型 | 条件 | 图对 | 开启 | 关闭 |','| --- | --- | --- | --- | --- | --- |']
def label(r):
    if r['incomplete']:return '未完成'
    return {'hit':'正确','wrong':'定位错误','miss':'漏检','clean':'未报','falseAlert':'误报'}[r['status']]
for key,rows in datasets[version].items():
    for a,b in zip([r for r in rows if r['on']],[r for r in rows if not r['on']]):
        if a['status'] in ['hit','clean'] and b['status'] in ['hit','clean'] and not a['incomplete'] and not b['incomplete']:continue
        pair=' → '.join('ABC'[int(i)] for i in a['slot'].split('-'))
        item=[studies[key],types[a['type']],names.get(a['name'],a['name']),pair,label(a),label(b)]
        lines.append('| '+' | '.join(item)+' |')
        if label(a) not in ['正确','未报'] or a['truth']:print('检查',*item)
lines+=['','## 如何复核','','1. 打开“图片专项演示”，选一种图像。每组只使用合成图 A、B、C，同一批文件连续检查两次。点击“开启过滤”或“关闭过滤”切换复核清单。','2. 查看“预设区域”。A 与 B 对应旋转和缩放，C 内是平移复制。其余 4 项分别是 A 图内、B 图内、A 与 C、B 与 C。检查清单估计的范围可能比预设框小。','3. 核对位置、缩放和方向。正确定位要求两个提示框中心均落在各自预设区域内（边界容差 2 像素），中心映射误差小于 4 像素，角度误差小于 3°，缩放倍数误差小于 0.05，镜像一致。报到错误位置单独列为错位。','4. 正确定位与误报的分母分别是预设重复项和无复制对照项。两次检查配对比较，不能把它们当成两倍的独立样本。一个图对或同一幅图内部最多展示一处候选。','5. 背景相符可能来自共用底图、相同噪声或图像处理。不要据此判断实验数据或作者行为。相关系数不是重复面积。极弱且平坦、仅有一个亮点、裁切过小、强压缩、形变或多个重复区域仍可能漏报。','','机器可读记录保存在同目录 study-*.json。每项含输入摘要、真实变换、实测角度与缩放、点数、相关系数和位置偏差。']
(out/'图片专项实测.md').write_text('\n'.join(lines)+'\n')
(out/'study-summary.json').write_text(json.dumps(dict(version=version,summary=summary),ensure_ascii=False,indent=2)+'\n')
if '--check' in sys.argv:
    for flag in [True,False]:
        demo=counts(version,flag,['demo'])
        assert demo['hit']==6 and not demo['incomplete'] and not demo['alerts']
        assert not counts(version,flag)['incomplete']
    enabled=counts(version,True)
    disabled=counts(version,False)
    assert enabled['hit']==enabled['positive']==114 and enabled['negative']==102
    assert enabled['alerts']==0 and disabled['alerts']<=18
    assert disabled['hit']>=112 and disabled['miss']==0
