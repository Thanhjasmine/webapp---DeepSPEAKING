"""Đọc PDF (đã chạy pdftotext -layout) và video của chủ đề 1 trong /tmp/src thành dữ liệu bài học.
Cách chạy: python3 scripts/import_topic.py extra.json web 1-1,1-6,2-1,2-2
Tên tệp nguồn: <phần>-<bài>.txt và .mp4, ví dụ 1-01.mp4. Cần ffmpeg và pocketsphinx."""
import re,subprocess,json,sys,glob,wave,os
from pocketsphinx import Decoder
S='/tmp/src/'
skip=re.compile(r'DeepSPEAKING|TIẾNG ANH GIAO TIẾP 30|Easy Speak with Jasmine|^\s*$|^\f')
def lines(f): return [l.replace('\f','') for l in open(f) if not skip.search(l)]
def vocab(ls):
    out=[];pend=None
    for l in ls:
        l=l.replace('ˈkʌmftəbl\n','');m=re.match(r'^\s*(?:\d{2}\s+)?(.+?)\s{2,}(/.+/)\s{2,}(.+?)\s*$',l)
        if m: 
            out.append({'en':m[1].strip(),'ipa':m[2],'vi':((pend+' ') if pend else '')+m[3]}); pend=None
        else:
            t=l.strip()
            if t.startswith(('ENGLISH','#')) or '(CỤM' in t or t.upper()==t : pend=None;continue
            out.append(('wrap',t))
    # dòng nghĩa bị ngắt: trước và sau dòng chính
    res=[]
    for i,o in enumerate(out):
        if isinstance(o,tuple):
            if i+1<len(out) and isinstance(out[i+1],dict) and (i==0 or isinstance(out[i-1],dict)) and i+2<=len(out) and o[1][0].isupper(): out[i+1]['vi']=o[1]+' '+out[i+1]['vi']
            else: res[-1]['vi']+=' '+o[1]
        else: res.append(o)
    return res
def sect(ls,a,b=None):
    i=next(k for k,l in enumerate(ls) if a in l); j=next((k for k,l in enumerate(ls) if b and b in l),len(ls)); return ls[i+1:j]
def dialogue(ls):
    out=[]
    for l in sect(ls,'– DIALOGUE'):
        if 'DIALOGUE' in l: continue
        t=l.strip(); m=re.match(r'^(?:\d{2}\s+)?([AB])\s{2,}(.+)$',t)
        if m: out.append({'who':m[1],'en':m[2],'ipa':'','vi':''}); continue
        o=out[-1]
        if t.startswith('/'): o['ipa']=t
        elif not o['ipa']: o['en']+=' '+t
        elif not o['ipa'].endswith('/') or o['ipa']=='/' : o['ipa']+=' '+t
        else: o['vi']=(o['vi']+' '+t).strip()
    return out
def sents(t,vi=False):
    t=re.sub(r'\s+',' ',t).replace('a.m. ','a.m.\x01').replace('p.m. ','p.m.\x01')
    t=re.sub(r'\x01(?=[A-Z])',' \x02',t).replace('\x01',' ')
    return [x.strip() for x in re.split(r'\x02|(?<=[!?])\s+|(?<!\bm\.)(?<=\.)\s+(?=[A-ZĐ])' if not vi else r'(?<=[.!?])\s+',t) if x.strip()]
NUM={'5:30':'five thirty','7:30':'seven thirty','8:30':'eight thirty','30':'thirty','5':'five','6':'six','7':'seven','8':'eight','9':'nine','10':'ten','11':'eleven','12':'twelve','4':'four','3':'three','2':'two'}
def words(s):
    s=s.lower().replace('’',"'").replace('a.m.','a m').replace('p.m.','p m')
    s=re.sub(r'\d+(:\d+)?',lambda m:NUM.get(m[0],m[0]),s)
    return re.findall(r"[a-z0-9']+",s)
EXTRA={'skincare':'S K IH N K EH R','moisturizer':'M OY S CH ER AY Z ER','sunscreen':'S AH N S K R IY N','bedtime':'B EH D T AY M','cleanser':'K L EH N Z ER','lunchtime':'L AH N CH T AY M','workplace':'W ER K P L EY S'}
def align(f,ls):
    w='/tmp/w/a.wav'; subprocess.run(['ffmpeg','-v','error','-y','-i',f,'-ac','1','-ar','16000',w],check=True)
    pcm=wave.open(w).readframes(10**9)
    d=Decoder(lm=None,loglevel='FATAL',beam=1e-80,pbeam=1e-80,wbeam=1e-60)
    ws=[words(l['en']) for l in ls]
    for x in {x for y in ws for x in y}:
        if d.lookup_word(x) is None:
            print('  thiếu từ',x); d.add_word(x,EXTRA[x],True)
    d.set_align_text(' '.join(' '.join(y) for y in ws)); d.start_utt(); d.process_raw(pcm,full_utt=True); d.end_utt()
    seg=[s for s in d.seg() if not re.match(r'^(<|\[|\()',s.word)]
    if len(seg)!=sum(map(len,ws)): print('  LỆCH',f,len(seg)); return None
    k=0;res=[]
    for y in ws: res.append([seg[k].start_frame/100,(seg[k+len(y)-1].end_frame+1)/100]); k+=len(y)
    return res
def snap(f,t):
    o=subprocess.run(['ffmpeg','-hide_banner','-i',f,'-af','silencedetect=n=-38dB:d=0.25','-vn','-f','null','-'],capture_output=True,text=True).stderr
    st=[float(x) for x in re.findall(r'silence_start: ([\d.]+)',o)]; en=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',o)]
    miss=0;r=[]
    for a,b in t:
        A=min(en or [a],key=lambda x:abs(x-a)); B=min(st,key=lambda x:abs(x-b))
        if abs(A-a)<.45:a=A
        else: miss+=1
        if abs(B-b)<.45:b=B
        else: miss+=1
        r.append([round(max(0,a-.08),2),round(b+.12,2)])
    return r,miss
SUB={1:'Hỏi và trả lời về giờ giấc hằng ngày',2:'Hỏi về hoạt động hằng ngày',3:'Hỏi về người đi cùng',4:'Hỏi và trả lời về địa điểm',5:'Hỏi và trả lời về tần suất',6:'Câu hỏi Có / Không',7:'Ôn tập: buổi sáng của bạn',8:'Ôn tập: buổi tối của bạn',9:'Ôn tập: cuối tuần của bạn',10:'Ôn tập: thời gian rảnh và du lịch'}
NAME={1:'What time?',2:'What?',3:'Who?',4:'Where?',5:'How often?',6:'Do you…?',7:'My morning',8:'My evening',9:'My weekend',10:'My free time'}
def lesson(ls):
    out=[];cur=None
    for l in sect(ls,'– LESSON','– VOCABULARY'):
        c=[x.strip() for x in re.split(r'\s{3,}',l.strip())]; t=l.strip()
        if t=='Lưu ý nhanh': cur={'type':'notes','items':[]}; out.append(cur)
        elif len(c)>=3: 
            if not cur or cur['type']!='table': cur={'type':'table','title':out.pop()['title'] if out and out[-1]['type']=='pattern' and not out[-1]['text'] else '','rows':[]}; out.append(cur)
            cur['rows'].append(c)
        elif cur and cur['type']=='notes':
            if re.match(r'^[(a-zà-ỹ]',t) and cur['items'] and (t[0]=='(' or not re.search(r'[=:]',t[:40])): cur['items'][-1]+=' '+t
            else: cur['items'].append(t)
        elif re.sub(r'\(.*','',t).upper()==re.sub(r'\(.*','',t) and not t.startswith('I ') and len(t)>8: cur={'type':'pattern','title':t,'text':'','ex':''}; out.append(cur)
        elif t.startswith('Ví dụ:'): cur['ex']=t[6:].strip()
        elif cur.get('ex'): cur['ex']+=' '+t
        else: cur['text']=(cur['text']+' '+t).strip()
    return out
import random
extra=json.load(open(sys.argv[1])); OUT=sys.argv[2]; os.makedirs(OUT+'/media',exist_ok=True)
PICK=sys.argv[3].split(',')
raw=[]
for f in sorted(glob.glob(S+'*.txt')):
    k,n=map(int,os.path.basename(f)[:-4].split('-'))
    if f'{k}-{n}' not in PICK: continue
    ls=lines(f); full=open(f).read()
    m=re.search(r'BÀI \d+ \| (.+)',full); sub=full.split(m[0])[1].strip().split('\n')[0].strip()
    L={'id':f'{k}-{n}','title':NAME[n] if k==1 else m[1].strip().capitalize().replace('english','English'),'vi':SUB[n] if k==1 else sub}
    if k==1: L['lesson']=lesson(ls)
    L['vocab']=vocab(sect(ls,'– VOCABULARY','– DIALOGUE' if k==1 else None))
    if f.endswith('2-04.txt'):
        for v in L['vocab']:
            if v['en']=='Take a shower': v['vi']='Tắm vòi sen'
        L['vocab'].insert(5,{'en':'Change into comfortable clothes','ipa':'/tʃeɪndʒ ˈɪntə ˈkʌmftəbl kləʊðz/','vi':'Thay đồ thoải mái'})
    if k==1: L['lines']=dialogue(ls)
    else:
        en=sents(' '.join(sect(ls,'– PASSAGE','– TRANSLATION'))); vi=sents(' '.join(sect(ls,'– TRANSLATION','– VOCABULARY')),True)
        assert len(en)==len(vi),(f,len(en),len(vi)); L['lines']=[{'en':a,'ipa':'','vi':b} for a,b in zip(en,vi)]
    t,miss=snap(S+f'{k}-{n:02d}.mp4',align(S+f'{k}-{n:02d}.mp4',L['lines']))
    for i,l in enumerate(L['lines']): l['t']=[t[i][0],min(t[i][1],t[i+1][0]+.05) if i+1<len(t) else t[i][1]]
    raw.append((k,n,L)); print(k,n,L['title'],len(L['lines']),len(L['vocab']),miss)
for k,n,L in raw:
    rnd=random.Random(k*100+n); T=L['lines']
    if k==2:
        e=extra[str(n)]; assert len(e['ipa'])==len(T); L['mock']=['questions','outline']
        for l,p in zip(T,e['ipa']): l['ipa']=p
        L['questions']=[{'q':a,'options':b,'a':c} for a,b,c in e['q']]; L['outline']=e['o']; L['games']=['order','fill']
    else:
        L['mock']=['questions']; P=[(T[i],T[i+1]) for i in range(0,len(T),2)]; Q=[]
        for a,b in [P[i] for i in sorted(rnd.sample(range(len(P)),4))]:
            w=[x for x in dict.fromkeys(y['vi'] for _,y in P) if x!=b['vi']]; o=rnd.sample(w,2)+[b['vi']]; rnd.shuffle(o)
            Q.append({'q':f'A hỏi: “{a["en"]}” B trả lời thế nào?','options':o,'a':o.index(b['vi'])})
        L['questions']=Q; L['games']=['match','listen','order']
    for v in L['vocab']:
        key=v['en'].lower().replace('…','').strip()
        h=next((l for l in T if key in l['en'].lower() and '?' not in l['en']),None) or next((l for l in T if key in l['en'].lower()),None)
        if h: v['ex']=h['en'];v['exVi']=h['vi']
    if 'fill' in L['games']:
        F=[]; pool=[v['en'].lower() for v in L['vocab']]
        for i,l in enumerate(T):
            g=next((v for v in pool if re.search(r'\b'+re.escape(v)+r'\b',l['en'].lower())),None)
            if g:
                real=re.search(re.escape(g),l['en'],re.I)[0]; o=rnd.sample([x for x in pool if x!=g and x not in l['en'].lower()],2)
                F.append({'line':i,'gap':real,'options':[real]+o})
        L['fill']=F[:6]
    subprocess.run(['ffmpeg','-v','error','-y','-i',S+f'{k}-{n:02d}.mp4','-vn','-ac','1','-ar','32000','-b:a','64k',OUT+f'/media/t01-{k}-{n:02d}.mp3'],check=True)
    subprocess.run(['cp',S+f'{k}-{n:02d}.mp4',OUT+f'/media/t01-{k}-{n:02d}.mp4'],check=True)
    L['media']=f't01-{k}-{n:02d}'
json.dump({'n':1,'parts':[{'title':['Hội thoại','Bài nói theo chủ đề'][p-1],'kind':['dialogue','talk'][p-1],'lessons':[L for k,_,L in raw if k==p]} for p in (1,2)]},open(OUT+'/content/topic-01.json','w'),ensure_ascii=False,indent=1)
