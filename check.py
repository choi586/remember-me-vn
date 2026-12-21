# 각 편의 글이 원문에 그대로 있는지 한 글자씩 대조한다.
import json,re,sys,os
B='/private/tmp/claude-501/s/601142898878/scratchpad/book.txt'
L=open(B,encoding='utf-8').read().split('\n')
R={'c0':(4774,5086),'c1':(80,660),'c2':(660,1300),'c3':(1300,1869),'c4':(1869,2543),'c5':(2543,3081),'c6':(3081,3686),'c7':(3686,4774)}
def norm(t): return re.sub(r'[\s\d]','',t).replace('"','').replace('“','').replace('”','').replace("‘",'').replace("’",'').replace("'",'')
def src(k):
    a,b=R[k]; ls=[x for x in L[a-1:b-1] if not x.startswith('=====PAGE') and not re.fullmatch(r'\s*\d+\s*',x)]
    return norm('\n'.join(ls))
def texts(b):
    k=b[0]
    if k=='q': return [b[1]]
    if k=='s': return [b[2]]
    if k=='v': return b[1].split('\n') if norm(b[1]) else []
    if k in ('h','tap','follow','wipe','light','tune','string'): return b[2]
    return []
bad=0
for k in sys.argv[1:] or sorted(R):
    f=f'chapters/{k}.json'
    if not os.path.exists(f): print(k,'없음'); continue
    d=json.load(open(f,encoding='utf-8')); S=src(k); n=0; miss=[]
    bs=d['beats']+d.get('ending',[])+([['q',d['last']]] if d.get('last') else [])
    names={b[1] for b in bs if b[0] in('L','hub')}
    for b in bs:
        if b[0] in('c',): 
            for o in b[2]:
                if o[1] not in names: miss.append(('갈 곳 없음',o[1]))
        if b[0]=='hub':
            for o in b[3]:
                if o[1] not in names: miss.append(('갈 곳 없음',o[1]))
        if b[0]=='g' and b[1] not in names: miss.append(('갈 곳 없음',b[1]))
        for t in texts(b):
            n+=1; x=norm(t); y=norm(t.strip().strip('…').strip())
            z=norm(t.replace('…',''))
            if x in S or y in S or z in S: continue
            # 쪽이 넘어가며 쪽머리·각주가 낀 자리: 조각마다 원문에 있고 서로 가까이 있는지 본다
            ps=[z[i:i+10] for i in range(0,len(z)-9,10)]+[z[-10:]]
            pos=[S.find(p) for p in ps]
            if -1 in pos or max(pos)-min(pos)>len(z)+700 or pos!=sorted(pos): miss.append((b[0],t,[p for p,q in zip(ps,pos) if q<0]))
    print(k,len(d['beats']),'줄, 원문 글',n,'개, 어긋남',len(miss))
    for m in miss: print('   ',m)
    bad+=len(miss)
print('어긋남 합계',bad)
