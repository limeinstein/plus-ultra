"""같은 대상의 기존 물건 그림만 PNG로 내보낸다. 새 장면을 그리거나 GIF를 바꾸지 않는다."""
import json
from pathlib import Path
import sys
from PIL import Image, ImageFilter, ImageOps
ROOT=Path(__file__).resolve().parents[2]
sys.stdout.reconfigure(encoding='utf-8')
plan=json.loads((Path(__file__).with_name('plan.json')).read_text(encoding='utf-8'))
made=0
for row in plan['rows']:
    if row['art']!='reuse': continue
    source,target=ROOT/row['source'],ROOT/row['target']
    if target.exists() and '--reframe' not in sys.argv: continue
    assert source.is_file(),source
    with Image.open(source) as im:
        im.load();out=im.convert('RGBA')
        # 기존 전시 원화의 검은 바깥 여백만 줄인다. 작품·재질·배경 픽셀은 다시 그리지 않는다.
        if row['source'].startswith('images/discovery-ends/'):
            edges=ImageOps.grayscale(out).filter(ImageFilter.FIND_EDGES)
            edges=ImageOps.autocontrast(edges,cutoff=1).point(lambda v:255 if v>=35 else 0)
            edges.paste(0,(0,0,out.width,5));edges.paste(0,(0,out.height-5,out.width,out.height))
            edges.paste(0,(0,0,5,out.height));edges.paste(0,(out.width-5,0,out.width,out.height))
            box=edges.getbbox()
            if box:
                pad=12;out=out.crop((max(0,box[0]-pad),max(0,box[1]-pad),min(out.width,box[2]+pad),min(out.height,box[3]+pad)))
        box=out.getchannel('A').point(lambda v:255 if v>=8 else 0).getbbox()
        if box: out=out.crop(box)
        scale=min(464/out.width,464/out.height)
        out=out.resize((max(1,round(out.width*scale)),max(1,round(out.height*scale))),Image.Resampling.LANCZOS)
        canvas=Image.new('RGBA',(512,512),(0,0,0,0));canvas.alpha_composite(out,((512-out.width)//2,(512-out.height)//2));out=canvas
        target.parent.mkdir(exist_ok=True,parents=True)
        out.save(target,'PNG',optimize=True)
    made+=1
print('기존 물건 그림 PNG 내보내기',made,'종')
