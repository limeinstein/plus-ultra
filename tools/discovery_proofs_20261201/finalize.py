"""ImageGen 완성 원화의 투명 여백을 정규화해 프로젝트의 아이템 PNG로 저장한다."""
import hashlib
import json
from pathlib import Path
import sys
from PIL import Image
ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent
sys.stdout.reconfigure(encoding='utf-8')
did=sys.argv[1]
late='--late' in sys.argv
record=HERE/'records'/(did+('_late' if late else '')+'.json')
meta=json.loads(record.read_text(encoding='utf-8-sig'))
plan=json.loads((HERE/'plan.json').read_text(encoding='utf-8'))
row=next(r for r in (plan['lateRelics'] if late else plan['rows']) if r['disc']==did)
target=(ROOT/row['target']).resolve()
assert target.is_relative_to(ROOT/'images')
with Image.open(meta['source']) as raw:
    image=raw.convert('RGBA');alpha=image.getchannel('A')
    assert alpha.getextrema()[0]==0, '투명 배경 없음: '+did
    box=alpha.point(lambda v:255 if v>=8 else 0).getbbox();assert box
    image=image.crop(box);image.thumbnail((464,464),Image.Resampling.LANCZOS)
    result=Image.new('RGBA',(512,512),(0,0,0,0))
    result.alpha_composite(image,((512-image.width)//2,(512-image.height)//2))
    target.parent.mkdir(exist_ok=True,parents=True)
    temp=target.with_suffix('.png.tmp');result.save(temp,'PNG',optimize=True);temp.replace(target)
meta.update(target=row['target'],sha256=hashlib.sha256(target.read_bytes()).hexdigest(),size=[512,512],generator='built-in image_gen')
record.write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(did+' PNG 저장')
