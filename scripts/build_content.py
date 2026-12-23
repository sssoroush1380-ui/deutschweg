"""Parse content/*.txt (small plain-text format, see content/README.md) into app/data/content.json.
Every problem is reported with file and line; the build stops on errors."""
import json,re,sys,glob,os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
errs=[]
def err(w,m): errs.append(f'{w}: {m}')
def cells(s): return [c.strip() for c in s.split('|')]
def q(kind,s,where):
    x=None
    if '>>' in s: s,x=[p.strip() for p in s.split('>>',1)]
    c=cells(s); r=None
    if kind=='mc':
        opts=c[1:]; good=[i for i,o in enumerate(opts) if re.match(r'\*(?!.*\*$)',o) or re.match(r'\*[^*]+$',o)]
        if len(good)!=1: err(where,f'mc needs one *right option: {s}'); return None
        o=[p[1:] if i==good[0] else p for i,p in enumerate(opts)]
        if len(set(o))!=len(o) or len(o)<2: err(where,f'duplicate/too few options: {s}')
        r=dict(t='mc',q=c[0],o=o,a=good[0])
    elif kind=='tf':
        if c[1] not in('richtig','falsch'): err(where,'tf: richtig|falsch')
        r=dict(t='mc',q=c[0],o=['richtig','falsch'],a=0 if c[1]=='richtig' else 1,tf=1)
    elif kind=='gap':
        if '___' not in c[0] or len(c)<2: err(where,f'gap needs ___ and answer: {s}')
        r=dict(t='gap',q=c[0],a=c[1:])
    elif kind=='ord':
        if len(c)<2: err(where,f'ord needs English: {s}')
        alts=[a.strip() for a in c[0].split('//')]
        r=dict(t='ord',s=alts,en=c[1])
        tok=lambda a:sorted(re.sub(r'[.,!?]','',a).lower().split())
        if any(tok(a)!=tok(alts[0]) for a in alts): err(where,f'ord alternatives use different words: {alts}')
    elif kind=='tr': r=dict(t='tr',en=c[0],a=c[1:])
    else: err(where,'unknown question type '+kind); return None
    if x: r['x']=x
    return r
def pair(s,w,n=2):
    c=cells(s)
    if len(c)!=n: err(w,f'expected {n} fields: {s}')
    return c+['']*(n-len(c))
def letter(s): # line breaks after the salutation and around the closing formula
    s=re.sub(r'^((?:Sehr geehrte|Liebe|Lieber|Hallo)[^,!.]{0,60}[,!]) ',r'\1\n',s)
    s=re.sub(r' ((?:Mit freundlichen|Viele|Liebe|und freundliche) Grüßen?), ',r'\n\1\n',s)
    return s
units=[]
for f in sorted(glob.glob('content/units/*.txt')):
    u=sec=None
    for ln,line in enumerate(open(f,encoding='utf-8'),1):
        line=line.strip(); w=f'{f}:{ln}'
        if not line or line[0]=='#': continue
        if line.startswith('=== '):
            c=cells(line[4:]); u=dict(id=int(c[0]),level=c[1],title=c[2],en=c[3],fa=c[4],ch=[int(x) for x in c[5].split(',')],goals=[],gram=[],phrases=[]); units.append(u); continue
        if line.startswith('goal:'): u['goals'].append(line[5:].strip()); continue
        if line.startswith('--- '):
            k,_,rest=line[4:].partition(' '); c=cells(rest)
            if k=='gram':
                sec=dict(id=f"g{u['id']}-{c[0]}",title=c[1],fa=c[2],b=[],q=[]); u['gram'].append(sec)
            elif k=='phrases': sec=u['phrases']
            elif k in('dialog','read'): sec=dict(title=c[0],intro=c[1] if len(c)>1 else '',lines=[],q=[]); u[k]=sec
            elif k=='write': sec=dict(title=c[0],words=int(c[1]),points=[]); u[k]=sec
            elif k=='speak': sec=dict(title=c[0],q=[]); u[k]=sec
            else: err(w,'section '+k)
            cur=k; continue
        m=re.match(r'\? (\w+): (.+)',line)
        if m:
            x=q(m[1],m[2],w)
            if x: sec['q'].append(x)
            continue
        if cur=='phrases': de,en,fa=pair(line,w,3); sec.append(dict(de=de,en=en,fa=fa)); continue
        if cur=='read': de,en=pair(line,w); sec['lines'].append(dict(de=de.replace('*',''),en=en.replace('*',''))); continue
        if cur=='dialog':
            m=re.match(r'([mf]) ([^:]+): (.+)',line)
            if not m: err(w,'dialog line'); continue
            de,en=pair(m[3],w); sec['lines'].append(dict(g=m[1],n=m[2],de=de,en=en)); continue
        k,_,s=line.partition(':'); s=s.strip()
        if cur=='gram':
            b=sec['b']
            if k=='t':
                if not b or 't' not in b[-1]: b.append(dict(t=[]))
                b[-1]['t'].append(cells(s))
            elif k=='ex':
                de,en=pair(s,w)
                if not b or 'ex' not in b[-1]: b.append(dict(ex=[]))
                b[-1]['ex'].append(dict(de=de,en=en))
            elif k in('p','fa','warn'): b.append({k:s})
            else: err(w,'gram line '+k)
        elif cur=='write':
            if k=='point': sec['points'].append(s)
            elif k=='model': sec[k]=letter(s)
            elif k=='task': sec[k]=s
            else: err(w,'write line '+k)
        elif cur=='speak':
            if k!='q': err(w,'speak line'); continue
            de,en,mo=pair(s,w,3); sec['q'].append(dict(de=de,en=en,model=mo))
units.sort(key=lambda u:u['id'])
if [u['id'] for u in units]!=list(range(1,25)): err('units','ids '+str([u['id'] for u in units]))
for u in units:
    for k in('dialog','read','write','speak'):
        if k not in u: err(f"unit {u['id']}",'missing '+k)
    if len(u['gram'])<1: err(f"unit {u['id']}",'no grammar')
    # tables: pad to equal width; a row of a different "kind" starts with a header-like row
    for g in u['gram']:
        if len(g['q'])<6: err(g['id'],f"only {len(g['q'])} exercises")
        for b in g['b']:
            if 't' in b:
                n=max(map(len,b['t'])); b['t']=[r+['']*(n-len(r)) for r in b['t']]
# exams
exams=[];part=None
for ln,line in enumerate(open('content/exams.txt',encoding='utf-8'),1):
    line=line.strip(); w=f'exams:{ln}'
    if not line or line[0]=='#': continue
    if line.startswith('=== '):
        c=cells(line[4:]); ex=dict(id=c[0],level=c[1],title=c[2],intro=c[3],parts=[]); exams.append(ex)
    elif line.startswith('--- '):
        c=cells(line[4:]); part=dict(skill=c[0],title=c[1],intro=c[2],min=int(c[3]),items=[]); ex['parts'].append(part)
    elif line.startswith('text: '): part['items'].append(dict(text=[letter(x) for x in cells(line[6:])]))
    elif line.startswith('audio: '):
        L=[]
        for x in cells(line[7:]):
            m=re.match(r'([mf]): (.+)',x)
            if not m: err(w,'audio '+x); continue
            L.append(dict(g=m[1],de=m[2]))
        part['items'].append(dict(audio=L))
    elif line.startswith('write: '):
        c=cells(line[7:]); part['items'].append(dict(write=c[0],words=int(c[1]),model=letter(c[2])))
    elif line.startswith('speak: '):
        de,en,mo=pair(line[7:],w,3); part['items'].append(dict(speak=de,en=en,model=mo))
    else:
        m=re.match(r'\? (\w+): (.+)',line)
        if not m: err(w,line); continue
        x=q(m[1],m[2],w)
        if x: part['items'].append(dict(q=x))
place=[]
for ln,line in enumerate(open('content/placement.txt',encoding='utf-8'),1):
    if line[0]=='#': continue
    n,_,s=line.strip().partition(' | '); k,_,s=s.partition(': '); place.append(dict(u=int(n),**q(k,s,f'placement:{ln}')))
med=[]
for ln,line in enumerate(open('content/medical.txt',encoding='utf-8'),1):
    line=line.strip()
    if not line or (line[0]=='#' and line[1]!='#'): continue
    if line.startswith('## '): t=cells(line[3:]); med.append(dict(title=t[0],fa=t[1],p=[])); continue
    de,en,fa=pair(line,f'medical:{ln}',3); med[-1]['p'].append(dict(de=de,en=en,fa=fa))
# vocabulary -> units
V=json.load(open('content/vocab.json'))
FIRST={1:'sein haben ich du er sie es wir ihr ja nein bitte danke nicht wer wie auch sehr und',
2:'wo woher wohin was wann warum wieso in aus wissen sagen aber nur Welt Mensch Leute hier dort',
3:'seit_wann bis_wann wie_viel wie_viele wie_lange wie_oft Zahl Mal um bei schon noch erst dann fast genug mehr weniger',
4:'wie_alt Person kein fragen alle beide Teil Gruppe mein für dieser jeder',
5:'möchten es_gibt brauchen holen viel viele wenig wenige ein_bisschen alles nichts etwas Hälfte Menge Prozent nehmen',
6:'mögen mitnehmen mitbringen gern lieber am_liebsten geben bitten leider oder voll leer',
7:'sitzen liegen öffnen schließen anmachen ausmachen oben unten vorne hinten drinnen neu hoch niedrig leise zu',
8:'machen tun gehen zurückkommen warten zuerst danach zum_Schluss endlich Anfang Ende fertig Ding Sache',
9:'sehen schauen sagen folgen draußen überall irgendwo nirgends Mitte Meter Kilometer Information Hilfe Moment in an auf unter über an',
10:'mit nach von seit ohne gegen durch ziehen drücken nächste letzte benutzen erreichen halb ganz',
11:'können müssen dürfen wollen sollen denn sondern reden erzählen vielleicht natürlich versuchen planen Spaß Lust Glück Wunsch werfen möglich',
12:'danken fehlen gehören stimmen passieren rufen grüßen wer_da wem wen jemand niemand Ruhe bestimmt'}
umap={}
for n,s in FIRST.items():
    for x in s.split(): umap.setdefault(x.replace('_',' '),n)
CH={};CH2={}
for u in units:
    for c in u['ch']: CH.setdefault(c,u['id'])
CH[37]=7;CH[35]=4
CH2={31:20,32:16,33:13,34:21,39:21,40:21,37:15,38:15,42:16,43:16,48:19,36:23,35:22}
seq=0
for e in V:
    c,l=e['c'],e['l']
    if c==60: e['u']=0; continue
    if e['h'] in umap and (c in(53,54,55) or l==1): e['u']=umap[e['h']]
    elif c in(53,54,55):
        if l==1: e['u']=4+seq%9; seq+=1
        elif c==53: e['u']=13+seq%12; seq+=1
        elif c==54: e['u']=14+seq%11; seq+=1
        else: e['u']=17+seq%8; seq+=1
    elif c<=43 or c==48: e['u']=CH[c] if l==1 else CH2.get(c,CH[c])
    else: e['u']=CH[c]
n5=[e for e in V if e['u']==5 and e['c']==39]
for e in n5[62:]: e['u']=6
SP={'obwohl':22,'trotzdem':22,'deshalb':22,'weil':17,'wenn':17,'dass':18,'ob':18,'als':23,'nachdem':24,'damit':24,'bevor':24,'während':23,'wegen':22,'sonst':22,'werden':13,'was für ein':14,'doch':21,'mal':21,'eben':21,'regnen':17,'schneien':17,'scheinen':17,'stellen':15,'legen':15,'hängen':15,'setzen':15,'man':8,'wollen':11}
for e in V:
    if e['h'] in SP and e['c']!=60: e['u']=SP[e['h']]
import collections
cnt=collections.Counter(e['u'] for e in V)
words=[]
for i,e in enumerate(V):
    k={'n':e['kind'],'h':e['h'],'en':e['en'],'fa':e['fa'],'ex':e['ex'],'exen':e['exen'],'u':e['u'],'c':e['c'],'id':re.sub(r'[^a-z0-9äöüß]+','-',e['k'].lower()).strip('-')}
    for a in('a','pl','forms','alt','tip'):
        if e.get(a): k[a]=e[a]
    words.append(k)
ids=collections.Counter(w['id'] for w in words)
for w in words:
    if ids[w['id']]>1: err('vocab','duplicate id '+w['id'])
words.sort(key=lambda w:w['u'])
verbs=json.load(open('content/verbs.json')) if os.path.exists('content/verbs.json') else []
out=dict(units=units,words=words,verbs=verbs,exams=exams,placement=place,medical=med)
if errs: print('\n'.join(errs)); print(len(errs),'errors')
os.makedirs('app/data',exist_ok=True)
json.dump(out,open('app/data/content.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
nq=sum(len(g['q']) for u in units for g in u['gram']); nl=sum(len(u['gram']) for u in units)
print(f"{len(units)} units, {nl} grammar lessons, {nq} grammar exercises, {len(words)} words, {sum(len(u['phrases']) for u in units)} phrases, {[ (e['id'],sum('q' in i for p in e['parts'] for i in p['items'])) for e in exams]} exam items, {sum(len(m['p']) for m in med)} medical phrases")
print('words/unit',dict(sorted(cnt.items())))
sys.exit(bool(errs))
