"""Merge the book vocabulary (German/Persian), Wortkasten (German/English/examples) and
content/vocab-extra.txt (hand-written gaps) into one clean word list: content/vocab.json"""
import json,re,sys,os
b=json.load(open('content/book-vocab.json'));w=json.load(open('content/wortkasten.json'))
UML={'a':'ä','o':'ö','u':'ü','A':'Ä','O':'Ö','U':'Ü'}
def plural(h,s):
    if not s: return None
    s=s.strip()
    if s.startswith('¨'):
        s=s[1:].lstrip('-').strip()
        i=[m.start() for m in re.finditer('[aouAOU]',h)]
        if i:
            j=i[-1]
            if j>0 and h[j]=='u' and h[j-1] in 'aA': j-=1
            h=h[:j]+UML[h[j]]+h[j+1:]
        return h+s
    if s=='-' : return h
    if s.startswith('-'): return h+s[1:]
    return s
def key(s): return re.sub(r'\s*\(.*?\)','',s).replace('sich ','').strip().lower()
def nk(a,h): return a+' '+h.lower()
wk={}
for r in w:
    k=nk(r[1],r[2]) if r[0]=='N' else key(r[2]); wk.setdefault(k,r)
out=[];seen={}
def add(e):
    k=nk(e['a'],e['h']) if e.get('a') else key(e['h'])
    if k in seen:
        o=seen[k]
        if e.get('fa') and not o.get('fa'): o['fa']=e['fa']
        o['l']=min(o['l'],e['l']); return
    seen[k]=e; e['k']=k; out.append(e)
def noun(part):
    m=re.match(r'(der|die|das) (.+)$',part.strip())
    if not m: return None
    a,rest=m[1],m[2]
    rest=re.sub(r'\s*\((?!Pl).*?\)','',rest)
    if '(Pl.)' in rest: return dict(a='die',h=rest.replace('(Pl.)','').strip(),pl='(only plural)')
    mm=re.match(r'([^,]+)(?:,\s*(.+))?$',rest)
    return dict(a=a,h=mm[1].strip(),pl=plural(mm[1].strip(),(mm[2] or '').split(' / ')[0]) if mm[2] else None)
for i,x in enumerate(b['w']):
    d,f,l,c=x['d'],x['f'],x['l'],x['c']; base=dict(l=l,c=c)
    if 50<=i<=72:
        seg=[s.strip() for s in d.split(' · ')]
        head=re.sub(r'\s*\(.*?\)','',seg[0].split(' / ')[0]); m=re.match(r'(der|die|das) (.+)',head)
        add({**base,'h':m[2] if m else head,'a':m[1] if m else None,'fa':f,'kind':'n' if m else 'x','forms':' · '.join(seg[1:]),'country':1}); continue
    if x['t']=='n':
        add({**base,'kind':'n','a':x['a'],'h':x['h'],'pl':x.get('P') or (plural(x['h'],re.sub(r'\s*\(.*','',x['p'])) if x.get('p') else None),'fa':f}); continue
    if x['t']=='v':
        m=re.match(r'(.+?)(?: \((.+?)\))? · (.+)$',d)
        h=m[1] if m else d; hs=h.split(' / ')
        add({**base,'kind':'v','h':hs[0],'forms':((m[2]+' · ') if m and m[2] and ' ' not in (m[2] or '')[:0] else '')+(m[3] if m else ''),'fa':f}); continue
    parts=re.split(r' / | ≠ ',d); fp=re.split(r'\s*/\s*|\s*≠\s*',f)
    nn=[noun(p) for p in parts]
    if all(nn) and len(nn)>1 and len(fp)!=len(nn):
        e={**base,'kind':'n',**nn[0],'fa':f}
        e['alt']=' / '.join(n['a']+' '+n['h'] for n in nn[1:]); add(e); continue
    if len(parts)>1 and len(parts)==len(fp):
        for p,ff,n in zip(parts,fp,nn):
            if n: add({**base,'kind':'n',**n,'fa':ff})
            else: add({**base,'kind':'x','h':p.strip(' ?'),'fa':ff})
        continue
    if len(parts)==1 and nn[0]: add({**base,'kind':'n',**nn[0],'fa':f}); continue
    add({**base,'kind':'x','h':d,'fa':f})
# Wortkasten-only words
SECC={0:53,1:53,2:38,3:49,4:52,5:53,6:34,7:36,8:36,9:39,10:37,11:42,12:46,13:33,14:45,15:41,16:55,17:55,18:54,19:35,20:54,21:55,22:55,23:33,24:55,25:55,26:55,27:55}
MED={'Anamnese','Befund','Dosis','Sauerstoff','Approbation','Niere','Leber','Darm','Lunge','Blase','Gehirn','Herzinfarkt','Schlaganfall','Atemnot','Notaufnahme','Station','Chirurg','Puls','Blutdruck','Übelkeit','Schwindel','Durchfall','Verstopfung','Entzündung','Infektion','Nebenwirkung','Verband','Salbe','Spritze','Therapie','Diagnose','Behandlung','operieren','behandeln','bewusstlos','chronisch','akut','geschwollen','blass','Krebs','Schwangerschaft','Pflegekraft','Beschwerde','Symptom','Muskel','Knochen','Bruch','Atem','atmen','Impfung'}
for k,r in wk.items():
    if k not in seen:
        add(dict(h=key(r[2]) if '(sich)' in r[2] else r[2],a=r[1] or None,l=3 if r[2] in MED else 2 if r[8]>=17 or r[8]==5 else 1,c=60 if r[2] in MED else SECC[r[8]],kind={'N':'n','V':'v'}.get(r[0],'x'),fa=None,pl=r[3] if r[0]=='N' and r[3][0]!='(' else None,forms=r[3] if r[0]!='N' else None))
for k,e in seen.items():
    r=wk.get(k)
    if r:
        e['en'],e['ex'],e['exen']=r[4],r[5],r[6]
        if r[7]: e['tip']=r[7]
        if r[0]=='V': e['forms']=r[3]
        if r[0]=='W' and '·' in r[3]: e['forms']=r[3]
        if r[0]=='N' and r[3][0]!='(' and not e.get('pl'): e['pl']=r[3]
X='content/vocab-extra.txt'; unused=[]
if os.path.exists(X):
    for n,line in enumerate(open(X),1):
        line=line.rstrip('\n')
        if not line or line[0]=='#': continue
        p=line.split('|'); 
        if p[0].startswith('-'): # drop
            if p[0][1:] in seen: seen[p[0][1:]]['drop']=1
            else: unused.append((n,p[0]))
            continue
        e=seen.get(p[0].lower() if p[0].lower() in seen else p[0])
        if not e: unused.append((n,p[0])); continue
        if len(p)>1 and p[1]: e['en']=p[1]
        if len(p)>2 and p[2]: e['ex']=p[2]
        if len(p)>3 and p[3]: e['exen']=p[3]
        if len(p)>4 and p[4]: e['fa']=p[4]
out=[e for e in out if not e.get('drop')]
FIX={
'der/die jugendliche, -n':dict(a='der',h='Jugendliche',pl='Jugendlichen',alt='die Jugendliche',kind='n'),
'der balkon, -e / -s':dict(a='der',h='Balkon',pl='Balkone',kind='n'),
'das nouruz-fest / nouruz':dict(a='das',h='Nouruz-Fest',alt='Nouruz',kind='n'),
'zahnschmerzen':dict(a='die',h='Zahnschmerzen',pl='(only plural)',kind='n'),'rückenschmerzen':dict(a='die',h='Rückenschmerzen',pl='(only plural)',kind='n'),
'kopfschmerzen':dict(a='die',h='Kopfschmerzen',pl='(only plural)',kind='n'),'bauchschmerzen':dict(a='die',h='Bauchschmerzen',pl='(only plural)',kind='n'),'halsschmerzen':dict(a='die',h='Halsschmerzen',pl='(only plural)',kind='n'),
'verwandt':dict(h='verwandt',forms='mit + Dativ'),'klug / intelligent':dict(h='intelligent',alt='klug'),
'zur arbeit gehen / fahren':dict(h='zur Arbeit gehen',alt='zur Arbeit fahren'),'hell-':dict(drop=1),'dunkel-':dict(drop=1),
'schick / elegant':dict(h='schick',alt='elegant'),'modern / modisch':dict(h='modisch',alt='modern',ex='Der Mantel ist sehr modisch.',exen='The coat is very fashionable.',en='fashionable'),
'hier / dort / da':dict(drop=1),'sport machen / treiben':dict(h='Sport machen',alt='Sport treiben'),'stolz':dict(h='stolz',forms='auf + Akkusativ'),
'angst haben':dict(h='Angst haben',forms='vor + Dativ'),'sorgen machen':dict(h='sich Sorgen machen',forms='um + Akkusativ'),
'freuen (über':dict(h='sich freuen über',forms='+ Akkusativ',kind='x'),'auf)':dict(h='sich freuen auf',forms='+ Akkusativ',kind='x'),
'toll / super / prima':dict(h='toll',alt='super / prima'),'schrecklich / furchtbar':dict(h='schrecklich',alt='furchtbar'),
'warum? / wieso? / weshalb?':dict(h='wieso',alt='warum / weshalb'),'welcher / welche / welches?':dict(drop=1),'was für ein?':dict(h='was für ein'),
'etwas / ein bisschen / ein wenig':dict(h='ein bisschen',alt='etwas / ein wenig'),'jeder / jede / jedes':dict(drop=1),'wieder / noch einmal':dict(h='noch einmal',alt='wieder'),
'sicher / bestimmt':dict(h='bestimmt',alt='sicher'),'eben / halt':dict(h='eben',alt='halt'),'will':dict(h='will',forms='from wollen')}
for k,u in FIX.items():
    if k in seen: seen[k].update(u)
    else: print('FIX unused',k)
out=[e for e in out if not e.get('drop')]
h2={}
for e in out:
    e['h']=re.sub(r'\s*\(.*?\)','',e['h']).strip(' ?') if e['kind']!='v' else e['h']
    k=((e.get('a') or '')+' '+e['h']).strip().lower()
    if k in h2: print('DUP',k)
    h2[k]=e; e['k']=k
for e in out:  # whole phrases are no nouns: no article drill, no plural drill
    if e['k'] in ('die halbe stunde','die wäsche waschen','das bett machen','die sonne scheint','die sozialen medien'): e.update(h=e['a']+' '+e['h'],a=None,pl=None,kind='x')
    if e['k'] in ('die usa','die niederlande','die kosten'): e['pl']='(only plural)'
    if e['k'] in ('die ec-karte','die kreditkarte','die einzelfahrkarte','die hin- und rückfahrkarte'): e['pl']=e['h']+'n'
missE=[e['k'] for e in out if not e.get('en') or not e.get('ex')]
missF=[e['k']+' ('+e.get('en','?')+')' for e in out if not e.get('fa')]
print(len(out),'words; missing en/ex',len(missE),'; missing fa',len(missF),'; unused extras',unused)
if '-l' in sys.argv:
    cur=None;L=[]
    for e in out:
        if not e.get('en') or not e.get('ex'):
            if e['c']!=cur: cur=e['c'];L.append(f'\n#{cur} ')
            L.append(e['k']+'; ')
    print(''.join(L)); print('FA:',' ; '.join(missF))
json.dump(out,open('content/vocab.json','w'),ensure_ascii=False,indent=0)
