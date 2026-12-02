"""증거품 PNG 검사·동일 파일 통합·목록 연결·전체 미리보기를 마무리한다."""
from collections import defaultdict
import hashlib
import html
import json
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent
OUT=ROOT/'artifacts/discovery-proofs-20261201'
sys.path.insert(0,str(ROOT/'tools'))
sys.stdout.reconfigure(encoding='utf-8')


def write(path,data):
    temp=path.with_suffix(path.suffix+'.tmp')
    temp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');temp.replace(path)


def digest(p):
    with p.open('rb') as stream:return hashlib.file_digest(stream,'sha256').hexdigest()


def gallery(plan):
    cards=[]
    for r in plan['rows']+plan.get('lateRelics',[]):
        p=ROOT/r['target'];ready=p.exists()
        image='<img loading="lazy" src="../../'+html.escape(r['target'])+'" alt="'+html.escape(r['name'])+'">' if ready else '<span>제작 중</span>'
        cards.append('<article data-region="'+html.escape(r['region'])+'" data-search="'+html.escape(r['disc']+' '+r['discoveryName']+' '+r['name'])+'"><div class="icon">'+image+'</div><h2>'+html.escape(r['name'])+'</h2><p>'+html.escape(r['region']+' · '+r['disc']+' · '+r['discoveryName'])+'</p><p>'+html.escape(r['desc'])+'</p>'+
          ('<a href="../../'+html.escape(r['target'])+'">PNG 열기</a>' if ready else '')+
          (' · <a href="../../images/items/evidence_'+r['disc']+'.png">건립 전 관찰 기록</a>' if r.get('fallbackEvidence') and (ROOT/'images/items'/('evidence_'+r['disc']+'.png')).exists() else '')+'</article>')
    options=''.join('<option>'+html.escape(v)+'</option>' for v in plan['regions'])
    page='''<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>발견 증거품 PNG</title>
<style>body{margin:28px;background:#202629;color:#eee1c7;font:15px/1.6 system-ui}h1{font-size:27px}input,select{padding:10px;margin:0 8px 20px 0;background:#f1e4cc;border:0;border-radius:6px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(235px,1fr));gap:18px}article{padding:16px;background:#303a3d;border-radius:9px}article[hidden]{display:none}.icon{height:220px;display:grid;place-items:center;background:repeating-conic-gradient(#232a2b 0% 25%,#2a3233 0% 50%) 50%/24px 24px;border-radius:6px}.icon img{width:210px;height:210px;object-fit:contain}h2{font-size:17px;margin-bottom:8px}p{font-size:13px;color:#d0c7b6}a{color:#efcf88}</style>
<h1>발견 증거품 PNG</h1><p>아프리카부터 중근동·아시아·오세아니아·아메리카를 거쳐 유럽 순서로 점검했다. 기존 증거가 있는 발견물은 유지했다.</p>
<input id="q" placeholder="발견물·아이템 이름 또는 ID 검색"><select id="region"><option value="">전체 고장</option>'''+options+'''</select><span id="count"></span><main>'''+''.join(cards)+'''</main><script>function filter(){let n=0;for(const a of document.querySelectorAll('article')){a.hidden=!!(region.value&&a.dataset.region!==region.value)||!a.dataset.search.toLowerCase().includes(q.value.toLowerCase());if(!a.hidden)n++;}count.textContent=n+'종';}q.oninput=region.onchange=filter;filter();</script></html>'''
    (OUT/'index.html').write_text(page,encoding='utf-8',newline='\n')


def contacts(plan):
    # 새로 그린 물건·생물의 모양을 한 점씩 확인하기 위한 고해상도 점검판.
    rows=[r for r in plan['rows']+plan.get('lateRelics',[]) if r['art']=='generate' and (ROOT/r['target']).exists()]
    fontpath='C:/Windows/Fonts/malgun.ttf'
    font=ImageFont.truetype(fontpath,15)
    for offset in range(0,len(rows),24):
        batch=rows[offset:offset+24];canvas=Image.new('RGB',(1440,6*278),'#263032');draw=ImageDraw.Draw(canvas)
        for i,r in enumerate(batch):
            bx=(i%4)*360;by=(i//4)*278
            with Image.open(ROOT/r['target']) as im:
                thumb=ImageOps.contain(im.convert('RGBA'),(240,230),Image.Resampling.LANCZOS)
                canvas.paste(thumb,(bx+(360-thumb.width)//2,by+8),thumb)
            draw.text((bx+10,by+239),r['disc']+' '+r['name'],font=font,fill='#eadcbf')
        canvas.save(OUT/f'objects-{offset//24+1:02}.jpg',quality=92)
    return len(rows)


def main():
    partial='--partial' in sys.argv
    plan=json.loads((HERE/'plan.json').read_text(encoding='utf-8'))
    OUT.mkdir(exist_ok=True,parents=True)
    rows=plan['rows']+plan.get('lateRelics',[])
    missing=[r['disc'] for r in rows if not (ROOT/r['target']).exists()]
    if partial:
        gallery(plan);n=contacts(plan)
        print('미리보기',len(rows)-len(missing),'/',len(rows),'새 원화',n,'종');return
    assert not missing,'PNG 미완성: '+', '.join(missing)
    by_hash=defaultdict(list)
    for r in rows:
        p=(ROOT/r['target']).resolve();assert p.is_relative_to((ROOT/'images').resolve())
        with Image.open(p) as im:
            assert im.format=='PNG' and im.size==(512,512),(r['disc'],im.format,im.size)
            im.load();assert im.convert('RGBA').getchannel('A').getbbox(),r['disc']
            if r['art']=='generate':
                assert im.getchannel('A').getextrema()[0]==0,r['disc']
        by_hash[digest(p)].append(r)
    overrides={};deletions=[]
    old_overrides=HERE/'asset-overrides.json'
    if old_overrides.exists():overrides.update(json.loads(old_overrides.read_text(encoding='utf-8')))
    for sha,group in by_hash.items():
        paths=sorted({r['target'] for r in group});owner=paths[0]
        for r in group:
            if r['target']!=owner:
                overrides[r['key']]=owner.removeprefix('images/')
                r['logicalTarget']=r.get('logicalTarget',r['target']);r['target']=owner
        for obsolete in paths[1:]:deletions.append({'file':obsolete,'owner':owner,'sha256':sha})
    write(HERE/'asset-overrides.json',overrides)
    write(HERE/'plan.json',plan)
    # 파일을 지우기 전에 목록·재생성 도구 모두 소유 파일을 가리키게 한다.
    import images
    found,_=images.scan();images.write_manifest(found)
    for d in deletions:
        p=(ROOT/d['file']).resolve();owner=(ROOT/d['owner']).resolve()
        assert p.is_relative_to((ROOT/'images').resolve()) and p!=owner and p.suffix=='.png'
        assert digest(owner)==d['sha256'] and digest(p)==d['sha256']
        p.unlink()
    ledger=HERE/'deduplicated.json'
    removed={d['file']:d for d in (json.loads(ledger.read_text(encoding='utf-8')) if ledger.exists() else [])}
    removed.update({d['file']:d for d in deletions})
    write(ledger,list(removed.values()))
    results=[]
    for r in rows:
        assert found[r['key']]==r['target'].removeprefix('images/'),r['key']
        results.append({'disc':r['disc'],'key':r['key'],'file':r['target'],'sha256':digest(ROOT/r['target'])})
    report={'pass':True,'audited':plan['audited'],'added':len(plan['rows']),'regions':plan['regions'],
            'art':plan['art'],'futureRecords':sum(bool(r.get('future')) for r in plan['rows']),
            'pngKeys':len(rows),'physicalPngs':len({r['target'] for r in rows}),'duplicateFilesRemoved':len(removed),'results':results}
    write(OUT/'files.json',report)
    gallery(plan);contacts(plan)
    print(json.dumps({k:v for k,v in report.items() if k!='results'},ensure_ascii=False))


if __name__=='__main__':main()
