"""원화의 윤곽·등불·창 위치를 미리 읽는다. 파일판에서 캔버스 화소를 읽지 않는다.
원본은 고치지 않으며 좌표는 가로·세로 각각 천분율로 기록한다.
"""
import json
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
cv2.setNumThreads(1)

# 창살, 넓은 창호지와 난로처럼 색만으로 가려내기 어려운 곳. 원화 화소 단위.
MANUAL = {
    'exteriors/front/iberia/tavern': ([(136,334),(263,334),(447,356)],
        [(67,323,38,53),(294,323,37,53),(176,192,17,43),(206,192,17,43),(292,187,37,48),(410,348,18,30)]),
    'exteriors/front/iberia/inn': ([],[(72,187,33,45),(294,185,37,48),(295,323,37,51),(72,323,36,51)]),
    'exteriors/front/restaurant_europe': ([(159,331),(283,331),(469,356)],
        [(84,184,41,42),(194,182,22,44),(225,182,20,44),(315,184,41,42),(82,324,42,43),(317,324,39,43),(435,346,16,23)]),
    'exterior-styles/iberia/market': ([(43,405),(342,379),(684,379),(980,405)],[]),
    'exteriors/front/faith/krinn': ([(629,399)],[(386,241,53,113),(460,241,55,113),(728,267,50,88)]),
    'exterior-styles/korea/inn': ([],[(168,230,46,58),(302,230,66,58),(455,230,47,58),(174,414,48,44),(449,414,48,44)]),
    'exterior-styles/arabia/tavern': ([(173,195),(256,195),(182,387),(307,387),(96,460),(221,225),(383,207),(112,414),(384,422)],[]),
}
# 마을의 지붕과 바위에 비친 햇빛을 창으로 잘못 읽지 않도록 술집 안의 화덕만 밝힌다.
VILLAGE_HEARTH = {
    316: (249, 220), 317: (250, 190), 318: (253, 235), 319: (249, 242),
    320: (245, 289), 321: (257, 200), 322: (251, 185), 323: (255, 194),
    324: (375, 373), 325: (252, 267), 326: (255, 296),
}
for city, fire in VILLAGE_HEARTH.items():
    MANUAL[f'exteriors/front/tavern@{city}'] = ([fire], [])
    for kind in ('trade', 'market', 'inn', 'guild', 'church', 'gate'):
        MANUAL[f'exteriors/front/{kind}@{city}'] = ([], [])

def groups(mask):
    return cv2.connectedComponentsWithStats(mask.astype('uint8'),8)[2][1:]
def scale(pt,w,h):
    return [round(1000*a/(w if i%2==0 else h)) for i,a in enumerate(pt)]
def skyline(pic):
    # 24개 구간에서 산과 지붕보다 위쪽인 하늘을 찾는다.
    img=cv2.resize(pic[:,:,:3],(384,216),interpolation=cv2.INTER_AREA)
    gray=cv2.cvtColor(img,cv2.COLOR_BGR2GRAY)
    edges=cv2.Canny(gray,65,132)
    roof=(gray<94)|(edges>0)
    roof[0,:]=False
    roof[86,:]=True
    top=np.argmax(roof,axis=0)
    sky=np.percentile(top.reshape(24,16),18,axis=1).astype(int)
    # 하늘 아래 밝은 벽 안의 작은 어두운 창 주변만 선정
    blur=cv2.blur(gray,(5,5)).astype(int)
    # 산마루·나뭇가지·돛대에는 불을 붙이지 않는다. 위아래로 벽과 창이 이어지는 곳만 고른다.
    bg=cv2.blur(img,(9,9)).astype(int)
    blocks=cv2.blur((edges>0).astype('float32'),(11,11))
    warm=bg[:,:,2]>=bg[:,:,0]-4
    yy,xx=np.where((blur-gray>26)&(blur>117)&(gray<146)&warm&(blocks>.115))
    dots=[]
    for i in np.argsort(-(blur[yy,xx]-gray[yy,xx]),kind='stable'):
        x,y=int(xx[i]),int(yy[i])
        if y<max(43,sky[x//16]+6) or y>116 or any((a-x)**2+(b-y)**2<55 for a,b in dots): continue
        dots.append([x,y])
        if len(dots)>=50:break
    return [sky.tolist(),dots]
def lamps(pic,indoor,key):
    h,w=pic.shape[:2]
    # 주황빛 심지와 밝은 창 가장자리를 찾는다.
    if key in MANUAL:
        ls,ws=MANUAL[key]
        return [[scale(pt,w,h) for pt in group] for group in (ls,ws)]
    if indoor and w>960:
        h,w=round(960*h/w),960
        pic=cv2.resize(pic,(w,h),interpolation=cv2.INTER_AREA)
    b,g,r=[v.astype('int16') for v in cv2.split(pic[:,:,:3])]
    valid=pic[:,:,3]>195 if pic.shape[2]==4 else np.ones((h,w),bool)
    gold=(r>227)&(g>122)&(g<246)&(r-g>14)&(g-b>49)&(b<155)&valid
    if indoor:gold&=(r>245)&(g>168)
    else:gold&=(r>245)&(g>153)&(g-b>68)
    mask=cv2.dilate(gold.astype('uint8'),np.ones((3,3),'uint8'))
    raw=[]
    for x,y,a,d,n in groups(mask):
        if n<15 or a>w*.14 or d>h*.18:continue
        u,v=x+a//2,y+d//2
        if v<h*(.03 if indoor else .23) or v>h*(.86 if indoor else .94):continue
        if not valid[v,u]:continue
        if not indoor:
            pad=max(3,h//50)
            patch=valid[max(0,v-pad):v+pad,max(0,u-pad):u+pad]
            if not patch.all():continue
            if np.mean(g[max(0,v-pad):v+pad,max(0,u-pad):u+pad])>154:continue
        raw.append((int(n),int(u),int(v)))
    ls=[]
    for _,u,v in sorted(raw,reverse=True):
        if all((u-x)**2+(v-y)**2>(h*.072)**2 for x,y in ls):ls.append((u,v))
        if len(ls)>=(15 if indoor else 6):break
    if key=='interiors/tavern_europe':
        return [[69,227],[189,357],[249,417],[372,182],[504,191],[804,164],[851,372],[652,457],[356,501],[534,529],[377,530],[47,580],[635,619],[741,658],[943,649]]
    if indoor:return [scale(pt,w,h) for pt in ls]
    ws=[]
    # 어두운 직사각 창이 한 줄에 반복되는 경우만. 문과 기단은 제외한다.
    if not ls and key.startswith(('exterior-styles/','exteriors/front/')):
        dark=(np.maximum.reduce((r,g,b))<95)&valid
        dark=cv2.morphologyEx(dark.astype('uint8'),cv2.MORPH_CLOSE,np.ones((3,3),'uint8'))
        candidates=[]
        for x,y,a,d,n in groups(dark):
            if not (.025*h<=a<=.12*h and .045*h<=d<=.155*h and .28<a/d<1.23 and n>a*d*.65):continue
            if .25*h<y and y+d<.82*h and valid[y+d//2,x+a//2]:candidates.append((int(x),int(y),int(a),int(d)))
        for pt in candidates:
            x,y,a,d=pt
            if any(abs(y-v)<.14*d and abs(d-j)<.22*d and abs(a-i)<.3*a and abs(x-u)>a for u,v,i,j in candidates):
                ws.append(pt)
    return [[scale(pt,w,h) for pt in group] for group in (ls,ws[:8])]

def main():
    images=ROOT/'images'
    files=json.JSONDecoder().raw_decode((images/'manifest.js').read_text(encoding='utf8').split('G.IMAGE_FILES = ',1)[1])[0]
    data={}
    for key,file in files.items():
        if not key.startswith(('backgrounds/','bg-styles/','exteriors/','exterior-styles/','interiors/','cities/')):continue
        pic=cv2.imdecode(np.fromfile(images/file,np.uint8),cv2.IMREAD_UNCHANGED)
        if key.startswith(('backgrounds/','bg-styles/','cities/')):
            data[key]=skyline(pic)
            if file.startswith('plant-native-20261119/village_'):
                data[key][1]=[]
        else:
            spots=lamps(pic,key.startswith('interiors/'),key)
            if any(spots):data[key]=spots
    target=ROOT/'js/data/townlights.js'
    with target.open('w',encoding='utf8',newline='\n') as out:
        out.write("/* tools/town_lights.py에서 읽어 낸 하늘 높이·불빛·창 좌표 */\n(function (G) {\n  'use strict';\n  G.TOWN_LIGHTS = {\n")
        out.write(',\n'.join('    '+json.dumps(k,ensure_ascii=False)+':'+json.dumps(v,separators=(',',':')) for k,v in sorted(data.items())))
        out.write('\n  };\n})(window.G = window.G || {});\n')
    for prefix in ['backgrounds/','bg-styles/','interiors/','exteriors/','exterior-styles/']:
        print(prefix,sum(k.startswith(prefix) for k in data))
if __name__=='__main__':
    main()
