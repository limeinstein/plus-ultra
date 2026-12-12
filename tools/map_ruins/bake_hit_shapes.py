"""발견물 투명 원화를 작은 비트 그림으로 줄여 지도에서 보이는 부분만 가리킬 수 있게 한다."""
import base64
import io
import json
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter

root = Path(__file__).resolve().parents[2]
collect = r"""
const fs=require('node:fs');
global.window=global;global.G={};
for(const f of ['images/manifest.js','js/data/nature_landmarks.js','js/data/nature_footings.js','js/data/seafx.js','js/data/landscapes.js','js/data/terrain_art.js'])
  eval(fs.readFileSync(f,'utf8'));
const sources={};
const sand=new Set(['sand','salt','duneLagoon'].flatMap(k=>G.LANDSCAPE_AIR[k].split(' ')));
for(const [id,r] of Object.entries(G.NATURE_LANDMARKS))
  sources[id]=['images/'+G.IMAGE_FILES[r[0]],r.slice(1,5),sand.has(id)?'sand':G.NATURE_FOOTINGS[id]?'land':'sea'];
const custom=new Map(G.LANDSCAPE_SPRITES.map(r=>[r.id,r]));
const ids=new Set(G.LANDSCAPE_FORMATIONS.filter(f=>f.discovery).map(f=>'detail-'+f.kind+'-'+(f.variant||0)));
for(const id of G.LANDSCAPE_PEAKS)ids.add('wonder-'+id);
for(const id of ['detail-baekdu-0','detail-hallasan-0'])ids.add(id);
for(const look of Object.values(G.FX.groundDisaster.volcano.summitArt))ids.add(look.sprite);
const sheets={};
for(const id of ids){
  const own=custom.get(id),r=G.TERRAIN_ART.sprites[id];
  if(own)sources[id]=[own.src,[0,0,own.w,own.h]];
  else if(r){const tag='sheet-'+r.sheet;sheets[tag]=G.TERRAIN_ART.sheets[r.sheet];sources[id]=[tag,[r.x,r.y,r.w,r.h]];}
}
process.stdout.write(JSON.stringify({sources,sheets,blend:G.FX.natureLandmark.blend}));
"""
meta=json.loads(subprocess.check_output(["node","-e",collect],cwd=root))
keys={}
sources={}
for key,(location,area,*profile) in meta["sources"].items():
    if location not in sources:
        if location in meta["sheets"]:
            data=base64.b64decode(meta["sheets"][location].split(",",1)[1])
            image=Image.open(io.BytesIO(data))
        else:
            image=Image.open(root/location)
        sources[location]=image.convert("RGBA").getchannel("A")
    x,y,w,h=area
    alpha=sources[location].crop((x,y,x+w,y+h))
    if profile:
        # 지도에서 실제로 부드럽게 사라지는 가장자리의 알파도 마우스 판정에 반영한다.
        look=meta["blend"][profile[0]]
        inset=round(w*look["inset"])
        matte=Image.new("L",(w,h))
        matte.paste(alpha.resize((w-inset*2,round(h*(1-look["base"]))),Image.Resampling.BILINEAR),(inset,0))
        matte=matte.filter(ImageFilter.GaussianBlur(max(1,w*look["blur"])))
        fade=Image.new("L",(1,h))
        fade.putdata([round(255*max(0,min(1,(look["knee"]-(y+.5)/h)/(look["knee"]-look["top"])))) for y in range(h)])
        alpha=ImageChops.multiply(alpha,ImageChops.screen(matte,fade.resize((w,h))))
    alpha.thumbnail((48,48),Image.Resampling.BOX)
    alpha=alpha.point(lambda v:255 if v>=48 else 0).convert("1",dither=Image.Dither.NONE)
    keys[key]=[alpha.width,alpha.height,base64.b64encode(alpha.tobytes()).decode()]
output=root/"js/data/nature_hit_shapes.js"
body=",\n".join("    "+json.dumps(k)+":"+json.dumps(v,separators=(",",":")) for k,v in sorted(keys.items()))
src=("/* tools/map_ruins/bake_hit_shapes.py가 지도 원화의 불투명 윤곽에서 만든 선택 범위. */\n"
     "(function(G){\n  'use strict';\n  G.NATURE_HIT_SHAPES={\n"+body+"\n  };\n})(window.G=window.G||{});\n")
if "--check" in sys.argv:
    if output.read_text(encoding="utf8")!=src: raise SystemExit("원화와 선택 윤곽이 다릅니다.")
else:
    output.write_text(src,encoding="utf8")
print(len(keys),"개 윤곽 ·",len(src.encode()),"바이트")
