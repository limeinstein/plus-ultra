"""건물 아래쪽의 침식면과 드러난 돌, 흙길. Blender 4.5에서 실행한다."""
from pathlib import Path
import sys
from math import pi, sin, cos
import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
from regions import sc, mesh, angle, ramp, mix

OUT = HERE.parents[1] / 'art_sources/ruin-fit-20261220'
OUT.mkdir(exist_ok=True, parents=True)
# 돌의 응달과 양달, 식생의 응달과 양달, 길이 난 흙
PALETTES = [
    ('온대 숲', '39362c c2ad86 263927 9ba848 b59d68'),
    ('밀림', '33362b b39e71 152f24 93ad3c a68655'),
    ('풀밭', '494439 cab792 494724 b3ae5e b69b68'),
    ('모래 언덕', '754729 efd19a 8f5c31 e3b478 eaca92'),
    ('붉은 골짜기', '663425 e8aa73 714933 c18d51 e7b077'),
    ('고산 석축', '2e3031 b6b098 343922 939444 ad9b78'),
    ('이끼 낀 산성', '343432 b6af8c 203226 859942 a08a57'),
    ('빙설 지대', '343742 b9b9ad 697782 f8f8ed b6ad99')
]

def bank(row, col):
    rng = np.random.default_rng(3391 + row * 23 + col * 47)
    size = 149
    y, x = np.mgrid[-1:1:complex(size), -1:1:complex(size)]
    def noise(n):
        field = rng.standard_normal((2*n+2, 2*n+2))
        u, v = (1+x)*n, (1+y)*n
        i, j = u.astype(int), v.astype(int)
        a, b = ramp(u-i,0,1), ramp(v-j,0,1)
        def line(k):
            return (1-a)*field[j+k,i]+a*field[j+k,i+1]
        return (1-b)*line(0)+b*line(1)
    wide, grit, fleck, grain = noise(3),noise(9),noise(23),noise(65)
    u, v = x+.049*wide+.021*grit, y+.055*noise(4)+.023*fleck
    # 길의 방향과 무너진 자리, 봉분의 높이를 바꾼다. 마지막 두 칸은 외곽에 붙이는 바위 무리다.
    side = -1 if col%2 else 1
    ridge = col >= 4
    steep = row in (5,6,7)
    lean = (.15+.08*col)*side
    reach = np.hypot(u+.17*v*side,v*1.13)
    d = reach*.55+.45*(abs(u*.90+v*.85)**1.72+abs(u*.9-v*.85)**1.72)**(1/1.72)/1.4
    shelf = np.zeros_like(x)
    for i in range(16):
        a,b = rng.uniform(-.72,.72),rng.uniform(-.57,.54)
        r = rng.uniform(.10,.36)
        p = np.hypot((u-a-v*lean)/r,(v-b)/(r*1.32))
        shelf = np.maximum(shelf, ramp(p,1.34,0)**.72*rng.uniform(.3,1.1))
    cut = ramp(d+.04*grit+.018*grain,1,.55)*ramp(np.hypot(x,y),.985,.83)
    h = ramp(d,.89,.31)*.12+.035*ramp(d,.74,.68)+.042*shelf
    if steep:
        h = (.17+.11*(row==5))*ramp(d,.94,.43)+.12*shelf
        for a in [.5,.6,.71,.8]:
            h += .037*ramp(d+v*.11,a+.032,a)
    elif row == 3:
        h = ramp(d,.97,.26)*.084+.027*np.cos(y*15+x*3+wide)*ramp(d,.32,.64)
    elif row == 4:
        h += .14*shelf+.06*ramp(shelf,.35,.42)
    if ridge:
        h = (.51 if steep or row==4 else .28)*shelf+.055*ramp(d,.9,.16)
    path = np.abs(u-lean*v-((col-1.6)*.14)-np.sin(v*5+col)*.047)
    path = ramp(path,.133,.012)*ramp(y,.19,-.42)*(not ridge)
    h = (h+grit*.011+fleck*.005+grain*.002)*cut*(1-.17*path)
    dy, dx = np.gradient(h,2/(size-1),2/(size-1))
    slope = np.hypot(dx,dy)
    shadow = np.zeros_like(x)
    for k in [1,3,7,13,27]:
        edge = np.roll(np.roll(h,k,1),-k//2,0)
        shadow = np.maximum(shadow,ramp((edge-h)*size/(2*k),.44,1.12))
    lum = np.clip((dx*.76-.23*dy+.71)/np.hypot(1,slope)+.06,0,1)*(1-.62*shadow)
    name, palette = PALETTES[row]
    a,b,c,e,loam = np.array([list(bytes.fromhex(s)) for s in palette.split()])/255
    cover = ramp(slope+.21*fleck+.08*grain+.26*wide,1.19,.22)
    if row==3: cover = .9-.12*shelf
    if row==4: cover *= .51
    stone = mix(a,b,lum)
    green = mix(c,e,lum)
    rgb = mix(mix(stone,green,cover),loam,path*.87)
    texture = .037*grain+.02*fleck+.022*grit
    if row==3: texture = .012*grain+.016*np.sin(v*119+wide*3)
    if row==4: texture += .038*np.sin(183*h+wide+7*x)
    rgb += texture[...,None]
    coords = np.dstack((x,y,h)).reshape(-1,3)
    faces = np.arange(size**2).reshape(size,size)[:-1,:-1].reshape(-1,1)+[0,1,size+1,size]
    faces = faces[(h.ravel()[faces].min(axis=1)>.001)&(cut.ravel()[faces[:,0]]>.015)]
    mesh(row,col,name+str(col+1),coords,faces,rgb.reshape(-1,3))

for row in range(len(PALETTES)):
    for col in range(6):
        bank(row,col)
# 6열, 8줄. 기존 숲과 같은 카메라 각도와 왼쪽 위 햇빛.
offset = (10-len(PALETTES))*6/7
bpy.ops.object.camera_add(location=(-2,-20*cos(angle)+offset*sin(angle),20*sin(angle)+offset*cos(angle)),
                          rotation=(pi/2-angle,0,0))
sc.camera = bpy.context.object
sc.camera.data.type = 'ORTHO'
sc.camera.data.ortho_scale = 12*len(PALETTES)/7
sc.camera.name = '기단과 무너진 비탈'
sc.render.resolution_x,sc.render.resolution_y = 6*224, len(PALETTES)*192
sc.render.filepath = str(OUT/'ruin-grounds.webp')
sc.cycles.samples = 8
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'ruin-grounds.blend'),compress=True)
bpy.ops.render.render(write_still=True)
