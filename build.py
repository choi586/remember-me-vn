# chapters/*.json 을 모아 story.js 를 만든다.
import json
meta=json.load(open('chapters/_meta.json',encoding='utf-8'))
c0=json.load(open('chapters/c0.json',encoding='utf-8'))
out=[]
for m in meta:
    d=json.load(open(f"chapters/{m['id']}.json",encoding='utf-8'))
    out.append({**m,'beats':d['beats']})
book={'title':'떠올려 줘, 나를','sub':'오키나와 기지 거리의 일곱 목소리','credit':'사키야마 다미 소설집 · 손지연 옮김','pageOffset':6}
end={'lines':c0['ending'],'last':c0['last'],'lastPage':c0.get('lastPage',208)}
J=lambda x:json.dumps(x,ensure_ascii=False)
s='/* build.py가 chapters/*.json에서 만든 파일. 글은 모두 책 원문 그대로다. 고치려면 chapters 쪽을 고친다. */\n'
s+='const BOOK = '+J(book)+';\nconst CHAPTERS = [\n'
for c in out:
    s+=' {'+', '.join(f'{k}: {J(v)}' for k,v in c.items() if k!='beats')+', beats: [\n'
    s+=''.join('  '+J(b)+',\n' for b in c['beats'])+' ]},\n'
s+='];\nconst ENDING = '+J(end)+';\n'
open('story.js','w',encoding='utf-8').write(s)
print('ok',[len(c['beats']) for c in out])
