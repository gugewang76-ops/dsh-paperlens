# Compare by input identity for both filter settings. Keep each suite
# separate because older regression collections contain repeated cases.
import json
from pathlib import Path
from collections import Counter
b=Path('build')
load=lambda name: json.loads((b/(name+'.json')).read_text(encoding='utf-8'))
out={}
for name in ('fragment','fragment-blind','fragment-fresh','fragment-audit','fragment-confirm','fragment-reserve','filament-holdout','filament-independent-holdout','filament-final-holdout','filament-controls','filament-independent-controls','filament-final-controls','filament-orders'):
 x,y=[load(name+'-'+k) for k in ['015','016']]
 assert x['version']=='0.1.5' and y['version']=='0.1.6'
 results=[]
 for a,c in zip(x['collection'],y['collection'],strict=True):
  assert a['on']==c['on']
  changed=[]
  for r,t in zip(a['rows'],c['rows'],strict=True):
   for key in ['name','t','hashes','reverse','kind','seed','family']:
    assert r.get(key)==t.get(key),(name,key)
   if r['status']!=t['status']: changed.append([r.get('name'),r['status'],t['status']])
   if r['status'] in ['clear','hit']:assert r['status']==t['status'],(name,'lost',r.get('name'))
  for r,t in zip(a.get('negatives',[]),c.get('negatives',[]),strict=True):
   assert r['hashes']==t['hashes'] and r['flagged']==t['flagged']
  results.append({'on':c['on'],'counts':dict(Counter(k['status'] for k in c['rows'])),'changed':changed})
 out[name]=results
for name in ['shape-controls','fragment-orders','study-demo','study-stress','study-holdout','study-edge','study-reserve']:
 x,y=[load(name+'-'+k) for k in ['015','016']]
 key='cases' if name=='fragment-orders' else 'rows'
 for r,t in zip(x[key],y[key],strict=True):
  for field in ['hashes','name','seed','kind','t','on','status','incomplete']:
   assert r.get(field)==t.get(field),(name,field)
  assert not t.get('incomplete')
 out[name]=dict(Counter(t['status'] for t in y[key]))
for name in ['fragment-batch','filament-batch']:
 x,y=[load(name+'-'+k) for k in ['015','016']]
 for r,t in zip(x['scans'],y['scans'],strict=True):
  assert not (t['missed'] or t['wrong'] or t['falseAlerts'])
  assert all(r[k]==t[k] for k in ['hashes','order','hit','wrong','missed','clear','falseAlerts'])
 out[name]=len(y['scans'])
for name in ['annotation-tests','annotation-unfiltered-016']:
 z=load(name)
 s=z['summary'];on=z['filterAnnotations']
 assert (s['negative'],s['missed'],s['falseAlerts'],s['incorrect'])==(32,0,0 if on else 22,0 if on else 4)
 out[name]={k:v for k,v in s.items() if k!='elapsedMs'}
for suffix in ['', '-unfiltered']:
 m,n=[load(k+suffix)['summary'] for k in ['benchmark','challenge']]
 assert m['negativeFlags']==n['negativeFlags']==0
 assert sum(k['located'] for k in m['groups']+n['groups'])==60
 assert sum(k['incorrect'] for k in m['groups']+n['groups'])==0
 out['general'+suffix]={'positive':60,'negative':m['negativePairs']+m['negativeSelf']+n['unrelatedPairs']+n['self']}
for stem in ['development','stress','lattice','reserve','holdout','replicas','final','extreme','arrays','independent','negatives','controls','replay','variations']:
 a,c=[load('grain-'+stem+'-'+k) for k in ['015','016']]
 for r,t in zip(a['rows'],c['rows'],strict=True):
  for field in ['name','hashes','reverse','on','t']:assert r.get(field)==t.get(field),(stem,field)
  assert r['status'] not in ['hit','clear'] or r['status']==t['status'],(stem,r['name'],r['status'],t['status'])
 out['grain-'+stem]={'before':a['totals'],'after':c['totals']}
(b/'grain-regression-016.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print('verified',len(out),'collections')
print('historical changes',out['fragment-audit'])
print('general',out['general'])
