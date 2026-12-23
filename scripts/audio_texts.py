"""List every clip the app needs: hash<TAB>voice<TAB>text<TAB>text to speak. Same hash function as app/src/audio.js."""
import json,re,sys
sys.path.insert(0,'scripts')
def cyrb53(s):
    M=0xffffffff; h1=0xdeadbeef;h2=0x41c6ce57
    for ch in s:
        c=ord(ch); h1=((h1^c)*2654435761)&M; h2=((h2^c)*1597334677)&M
    h1=(((h1^(h1>>16))*2246822507)&M); h1^=((h2^(h2>>13))*3266489909)&M
    h2=(((h2^(h2>>16))*2246822507)&M); h2^=((h1^(h1>>13))*3266489909)&M
    return 4294967296*(2097151&h2)+(h1&M)
def b36(n):
    d='0123456789abcdefghijklmnopqrstuvwxyz';r=''
    while n: n,m=divmod(n,36); r=d[m]+r
    return r or '0'
def key(v,t): return b36(cyrb53(v+'|'+t)).rjust(11,'0')
E1='null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn'.split()
T={2:'zwanzig',3:'dreißig',4:'vierzig',5:'fünfzig',6:'sechzig',7:'siebzig',8:'achtzig',9:'neunzig'}
def num(n):
    if n<20: return E1[n]
    if n<100: return (('ein' if n%10==1 else E1[n%10])+'und' if n%10 else '')+T[n//10]
    if n<1000: return ('ein' if n//100==1 else E1[n//100])+'hundert'+(num(n%100) if n%100 else '')
    return ('ein' if n//1000==1 else num(n//1000))+'tausend'+(num(n%1000) if n%1000 else '')
def off(h,m): return ('ein' if h==1 else num(h))+' Uhr'+(' '+num(m) if m else '')
def day(h,m):
    H=lambda x:num((x-1)%12+1)
    return {0:H(h)+' Uhr' if H(h)!='eins' else 'ein Uhr',5:'fünf nach '+H(h),10:'zehn nach '+H(h),15:'Viertel nach '+H(h),20:'zwanzig nach '+H(h),25:'fünf vor halb '+H(h+1),30:'halb '+H(h+1),35:'fünf nach halb '+H(h+1),40:'zwanzig vor '+H(h+1),45:'Viertel vor '+H(h+1),50:'zehn vor '+H(h+1),55:'fünf vor '+H(h+1)}[m]
# letters are spoken by their names: the text to synthesise differs from the key
ALPHABET=dict(A='Ah',B='Beh',C='Zeh',D='Deh',E='Eh',F='Eff',G='Geh',H='Hah',I='Ih',J='Jott',K='Kah',L='Ell',M='Emm',N='Enn',O='Oh',P='Peh',Q='Kuh',R='Err',S='Ess',T='Teh',U='Uh',V='Fau',W='Weh',X='Iks',Y='Ypsilon',Z='Zett',Ä='Äh',Ö='Öh',Ü='Üh',ß='Eszett')
def texts():
    from german_lines import C,lines
    out={}
    def add(v,t):
        t=re.sub(r'\*+','',t).strip()
        if t: out.setdefault(key(v,t),(v,t))
    for w in C['words']: add('m',(w['a']+' ' if w.get('a') else '')+w['h'])
    fem=set()
    for u in C['units']:
        for l in u['dialog']['lines']: add(l['g'],l['de']); fem.add(l['de'])
        for l in u['read']['lines']: add('f',l['de']); fem.add(l['de'])
        for q in u['speak']['q']: add('f',q['de']); fem.add(q['de'])
    for e in C['exams']:
        for p in e['parts']:
            for i in p['items']:
                for l in i.get('audio',[]): add(l['g'],l['de']); fem.add(l['de'])
                if 'text' in i: fem.update(re.sub(r'\*+','',t) for t in i['text'])
                if 'speak' in i and not i['speak'].startswith('Karte'): add('f',i['speak'])
                if 'q' in i: fem.add(i['q']['q'])
    for w,t in lines():
        t=t.strip()
        if t in fem or 'write' in w or 'Schreiben' in w or 'Lesen' in w or w.endswith('?') or re.search(r'[a-z] – |→|=|\+|…',t): continue
        add('m',t.replace('\n',' '))
    for n in list(range(0,101))+[110,125,136,150,199,200,215,248,250,300,333,365,399,400,444,450,512,555,600,678,700,750,781,800,899,900,999,1000,1250,1500,1999,2000,2024,2500,3600,5000,7300,9999,10000]: add('m' if n%2 else 'f',num(n))
    for h in range(0,24):
        for m in range(0,60,5):
            if (h*12+m//5)%3==0: add('m',off(h,m))
            if h in range(1,13) and (h+m//5)%2==0: add('f',day(h,m))
    for u in C['units']:
        for p in u['phrases']: add('m',p['de'])
    for k in ALPHABET: add('m',k)
    return out
if __name__=='__main__':
    o=texts()
    for k,(v,t) in o.items(): print(k,v,t,ALPHABET.get(t,t),sep='\t')
