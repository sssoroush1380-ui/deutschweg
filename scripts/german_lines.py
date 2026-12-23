"""Print every German sentence of the course as 'where<TAB>text' (for proofreading / audio)."""
import json,re
C=json.load(open('app/data/content.json'))
def clean(s): return re.sub(r'\*+','',s)
def lines():
    for w in C['words']: yield 'W:'+w['id'],w['ex']
    for u in C['units']:
        n=f"U{u['id']}"
        for g in u['gram']:
            for b in g['b']:
                for e in b.get('ex',[]): yield g['id'],e['de']
            for i,q in enumerate(g['q']):
                if q['t']=='ord':
                    for s in q['s']: yield f"{g['id']}#{i+1}",s
                elif q['t']=='tr':
                    for s in q['a']: yield f"{g['id']}#{i+1}",s
                elif q['t']=='gap' and '___' in q['q']:
                    yield f"{g['id']}#{i+1}",re.sub(r'\s*\([^)]*\)$','',q['q']).replace('___',q['a'][0])
                elif q['t']=='mc' and '___' in q['q'] and '*' not in q['q']:
                    yield f"{g['id']}#{i+1}",re.sub(r'\s*\([^)]*\)','',q['q']).replace('___',q['o'][q['a']])
        for k in('dialog','read'):
            for l in u[k]['lines']: yield n+k,l['de']
            for q in u[k]['q']:
                yield n+k+'?',q['q']
        for p in u['phrases']: yield n+'phr',p['de']
        yield n+'write',u['write']['model']
        for q in u['speak']['q']: yield n+'speak',q['de']; yield n+'speak',q['model']
    for e in C['exams']:
        for p in e['parts']:
            for i in p['items']:
                w=e['id']+' '+p['title']
                if 'text' in i:
                    for t in i['text']: yield w,clean(t)
                if 'audio' in i:
                    for t in i['audio']: yield w,t['de']
                if 'q' in i: yield w,i['q']['q'].replace('___',i['q'].get('a',[''])[0] if i['q']['t']=='gap' else i['q']['o'][i['q']['a']])
                if 'model' in i: yield w,i['model']
    for m in C['medical']:
        for p in m['p']: yield 'MED',p['de']
if __name__=='__main__':
    for a,b in lines(): print(a+'\t'+b)
