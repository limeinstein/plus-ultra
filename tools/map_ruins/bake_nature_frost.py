"""지도 원화의 마른 능선과 나뭇가지에서 계절 눈덧칠을 만든다."""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT=Path(__file__).resolve().parents[2]
get_sources=r"""
global.window=global;global.G={};
for(const f of ['images/manifest.js','js/data/nature_landmarks.js','js/data/landscapes.js'])
  eval(require('fs').readFileSync(f,'utf8'));
const frost=G.LANDSCAPE_FROST;
const slots=frost.parts.map(([key,x,y,w,h])=>{
  const id=key.slice(6),entry=G.NATURE_LANDMARKS[id],formation=G.LANDSCAPE_FORMATIONS.find(f=>f.discovery===id);
  const sprite=formation&&G.LANDSCAPE_SPRITES.find(s=>s.id==='detail-'+formation.kind+'-'+(formation.variant||0));
  return {id,x,y,w,h,src:sprite?sprite.src:'images/'+G.IMAGE_FILES[entry[0]],crop:sprite?[0,0,sprite.w,sprite.h]:entry.slice(1,5)};
});
process.stdout.write(JSON.stringify({slots,width:frost.width,height:frost.height}));
"""
sources=json.loads(subprocess.check_output(['node','-e',get_sources],cwd=ROOT))
sheet=Image.new('RGBA',(sources['width'],sources['height']))
# 물빛이 옅거나 바위 그림자가 비친 물에도 눈이 뜨지 않게 호수 중심을 따로 비운다.
water={
    'craterlake':[(.50,.63,.27,.15)],'tianchi':[(.50,.68,.26,.14)],
    'moraine':[(.49,.69,.26,.12)],'ds_377':[(.49,.60,.21,.07),(.48,.72,.19,.06)],
    'ds_650':[(.51,.45,.12,.05),(.74,.81,.15,.06)]
}
for slot in sources['slots']:
    x,y,w,h=slot['crop']
    with Image.open(ROOT/slot['src']) as src:
        im=src.convert('RGBA').crop((x,y,x+w,y+h)).resize((slot['w'],slot['h']),Image.Resampling.LANCZOS)
    rgba=np.asarray(im).astype(np.float32)/255
    red,green,blue,alpha=rgba.transpose(2,0,1)
    height,width=alpha.shape
    v,u=np.mgrid[:height,:width]
    u,v=(u+.5)/width,(v+.5)/height
    luminance=.28*red+.53*green+.19*blue
    smoothed=np.asarray(Image.fromarray(np.uint8(luminance*255)).filter(ImageFilter.GaussianBlur(2.4)),dtype=float)/255
    facet=np.clip(.48+(luminance-smoothed)*2.8,0,1)
    brightness=np.clip((luminance-.06)/.63,0,1)
    damp=np.clip((blue-red+.01)*12,0,1)*np.clip((green-red+.01)*12,0,1)
    texture=np.clip(.73+.18*np.sin(u*91+v*31)+.13*np.cos(v*72-u*24),.4,1)
    opacity=alpha*(1-damp)*(.20+.80*facet)*(.27+.73*brightness)*texture
    for cx,cy,rx,ry in water.get(slot['id'],[]):
        radius=((u-cx)/rx)**2+((v-cy)/ry)**2
        opacity*=np.clip((radius-.87)/.26,0,1)
    # 바탕 그림이 지면으로 풀리는 너비보다 눈덧칠을 작게 두어 흰 테두리를 없앤다.
    edges=np.clip(np.minimum(u,1-u)/.093,0,1)*np.clip((1-v)/.19,0,1)
    frost=np.empty_like(rgba)
    light_band=np.rint(facet*7)/7
    for channel,(base,light) in enumerate([(.78,.18),(.83,.15),(.86,.13)]):
        frost[:,:,channel]=base+light*light_band
    frost[:,:,3]=np.rint(np.clip(opacity*edges,0,1)*63)/63
    sheet.paste(Image.fromarray(np.uint8(frost*255)),(slot['x'],slot['y']))
dst=ROOT/'images/terrain/nature-frost.webp'
if '--check' in sys.argv:
    with Image.open(dst) as actual:
        old=np.asarray(actual.convert('RGBA'));new=np.asarray(sheet)
        if np.any(old[:,:,3]!=new[:,:,3]) or np.any(old[new[:,:,3]>0]!=new[new[:,:,3]>0]):
            raise SystemExit('원화와 계절 눈덧칠이 다릅니다.')
else:
    sheet.save(dst,lossless=True,method=6)
print(len(sources['slots']),'곳의 계절 눈덧칠')
