"""Conjugation tables (present, perfect, simple past) for ~130 common verbs -> content/verbs.json"""
import json,re
V=json.load(open('content/vocab.json')); en={}; 
for e in V:
    if e['kind']=='v': en.setdefault(e['h'].replace('sich ',''),e['en'])
irr=json.load(open('content/book-vocab.json'))['v']
MAN={'sein':'bin bist ist sind seid sind','haben':'habe hast hat haben habt haben','werden':'werde wirst wird werden werdet werden','wissen':'weiß weißt weiß wissen wisst wissen',
'können':'kann kannst kann können könnt können','müssen':'muss musst muss müssen müsst müssen','dürfen':'darf darfst darf dürfen dürft dürfen','wollen':'will willst will wollen wollt wollen',
'sollen':'soll sollst soll sollen sollt sollen','mögen':'mag magst mag mögen mögt mögen','tun':'tue tust tut tun tut tun'}
EN={'genießen':'to enjoy','nennen':'to name, to call','treffen':'to meet','sollen':'should, be supposed to','hängen':'to hang','waschen':'to wash','umziehen':'to move house'}
REG='''machen lernen wohnen arbeiten kaufen spielen kochen hören fragen antworten sagen brauchen suchen kosten leben lieben warten öffnen putzen duschen frühstücken einkaufen aufräumen aufwachen* bezahlen besuchen reisen* tanzen lachen weinen glauben hoffen zeigen erklären üben wiederholen telefonieren studieren reservieren passieren* bestellen mieten abholen aufhören schmecken danken gehören holen legen stellen setzen feiern schenken erzählen reden verdienen verkaufen wandern* klettern* landen* zumachen aufmachen'''.split()
SEP=['zurück','an','auf','ein','um','ab','aus','zu','mit','vor']
def present(inf,er):
    if inf in MAN: return MAN[inf].split()
    pre='';base=inf
    if ' ' in er: er,pre=er.split(' '); base=inf[len(pre):]
    st=re.sub(r'e?n$','',base)
    need=bool(re.search(r'(t|d|[^aeiouäöührln]n|[^aeiouäöührlmn]m)$',st))
    if er in('hält','brät','rät'): du=er+'st'
    elif re.search(r'(s|ß|z|x)t$',er): du=er
    else: du=er[:-1]+'st'
    ich=st+'e'
    if base.endswith('ern'): ich=st+'e'
    if base.endswith('eln'): ich=st[:-2]+'le'
    f=[ich,du,er,base,st+('et' if need else 't'),base]
    return [x+(' '+pre if pre else '') for x in f]
out=[]
def add(inf,er,past,perf):
    aux,part=perf.split(' ',1); e=en.get(inf) or EN.get(inf)
    if not e: print('no English for',inf); e='?'
    out.append(dict(i=inf,en=e,p=present(inf,er),past=past,aux=aux,part=part))
for v in irr:
    i=re.sub(r' \(.*','',v['i']); add(i,v['e'].split(' / ')[0],v['p'],v['k'])
add('sollen','soll','sollte','hat gesollt')
for r in REG:
    aux='ist' if r.endswith('*') else 'hat'; r=r.rstrip('*'); pre=next((s for s in SEP if r.startswith(s) and r[len(s):] in 'kaufen räumen wachen holen hören machen'.split()),'')
    b=r[len(pre):]; st=re.sub(r'e?n$','',b); t='et' if re.search(r'(t|d|[^aeiouäöührln]n)$',st) else 't'
    noge=re.match(r'(be|er|ver|ge)',b) or r in('wiederholen',) or b.endswith('ieren')
    part=(pre+('' if noge else 'ge')+st+t)
    s=lambda x:x+(' '+pre if pre else '')
    add(r,s(st+t),s(st+t+'e'),aux+' '+part)
json.dump(out,open('content/verbs.json','w'),ensure_ascii=False,indent=0)
if __name__=='__main__':
    for v in out: print(v['i'],'|',' '.join(x.replace(' ','_') for x in v['p']),'|',v['past'],'|',v['aux'],v['part'])
