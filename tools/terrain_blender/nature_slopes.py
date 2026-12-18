"""탐험 지도의 명소 둘레를 잇는 사면 56개. Blender 4.5에서 실행한다."""
from math import pi, sin, cos
from pathlib import Path
import sys
import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
from regions import sc, mesh, angle, ramp, mix

OUT = HERE.parents[1] / 'art_sources/nature-fit-20261219'
OUT.mkdir(exist_ok=True, parents=True)
rows = ['갈라진 화강암', '이끼 낀 벼랑', '빙퇴석', '붉은 사암', '모래 바람받이', '풀밭의 낮은 둔덕', '소금과 석회질 단구']
# 응달·양달·비탈에 덮인 흙 또는 식생의 응달과 양달
inks = [
    [[48, 50, 55], [207, 190, 161], [26, 53, 43], [119, 131, 71]],
    [[42, 44, 47], [172, 152, 124], [22, 54, 42], [134, 158, 70]],
    [[48, 53, 69], [181, 176, 161], [86, 113, 142], [248, 247, 239]],
    [[91, 44, 40], [220, 144, 86], [137, 84, 61], [225, 166, 114]],
    [[124, 68, 47], [241, 180, 102], [155, 106, 74], [234, 189, 134]],
    [[66, 52, 43], [178, 147, 106], [89, 83, 39], [215, 178, 88]],
    [[103, 96, 94], [212, 188, 142], [137, 154, 162], [255, 253, 239]]
]

def relief(row, col):
    rng = np.random.default_rng(90217 + row*183 + col*19)
    n = 137
    y, x = np.mgrid[-1:1:complex(n), -1:1:complex(n)]
    def noise(x, y, freq):
        p = rng.normal(size=(128,128))
        a, b = x*freq+64, y*freq+64
        i, j = np.floor(a).astype(int), np.floor(b).astype(int)
        t, q = ramp(a-i,0,1), ramp(b-j,0,1)
        def line(r):
            return p[(j+r)%128,i%128]*(1-t)+p[(j+r)%128,(i+1)%128]*t
        return line(0)*(1-q)+line(1)*q
    # 비탈 위쪽은 양 옆 중 한 곳으로 치우치게 두어 명소 본체와 겹친다.
    coarse, ridge, grains = noise(x,y,3), noise(x,y,11), noise(x,y,53)
    u = (-1 if col%2 else 1)*x+.04*coarse+.011*ridge
    v = y+.027*noise(x,y,5)+.016*ridge
    toe = ramp((x+.09*coarse)**2+(y+.05*ridge)**2,.99,.37)
    h = np.zeros_like(x)
    if row == 4:
        # 완만한 바람받이와 볕이 닿지 않는 급사면을 따로 만들어 사구의 마루가 선을 그리게 한다.
        for i in range(1+col%3):
            a, b = (.24-i*.39,.12-i*.24)
            z = x-a+.47*y+.18*np.sin(3.8*y+col+i)+.025*coarse
            if col%2: z = -z
            arc = np.maximum(0, 1-((y-b)*1.19)**2)
            h = np.maximum(h, arc*np.where(z<0,ramp(z,-.79,.06),ramp(z,.33,-.023))*(1-.17*i))
        h *= .43
    else:
        for i in range([8,9,6,5,0,15,4][row]):
            a = rng.uniform(-.67,.63) if i else .20
            b = rng.uniform(-.44,.48) if i else .21
            r = rng.uniform(.12,.41) if i else .47
            p = rng.uniform(.25,.88) if i else 1
            d = np.hypot((u-a-v*(.23-.06*col))/r,(v-b)/(r*1.17))
            if row in (3,6):
                form = .51*ramp(d,1.65,.66)+.29*ramp(d,1.02,.89)+.20*ramp(d,.81,.70)
            elif row == 2:
                form = np.maximum(0,1-d*.72)**1.2
            else:
                form = ramp(d,1.4,0)**(.54 if row in (0,1) else .96)
            h = np.maximum(h,form*p)
        cracks = .6-abs(noise(u-.17*v,v*.4,9))+.28*ridge
        h += ramp(h,0,.22)*(.048*cracks+.008*grains)
        h *= [.59,.46,.74,.52,0,.24,.16][row]
    h = np.maximum(0,h*toe)*(.84+.08*(col%4))
    step = 2/(n-1)
    depth = [.61,.64,.73,.56,.67,.68,.72][row]
    dy, dx = np.gradient(h,step*depth,step)
    slope = np.hypot(dx,dy)
    light = (.77*dx+.28*dy+.64)/np.hypot(1,slope)
    occlusion = 0
    for k in (1,3,7,14,26):
        wall = np.roll(np.roll(h,k,1),k//3,0)
        occlusion = np.maximum(occlusion,ramp((wall-h)/(step*k),.60,1.33))
    lum = np.clip(light+.12,0,1)*(1-.67*occlusion)
    a,b,c,d = np.asarray(inks[row])/255
    shade = mix(a,b,lum)
    green = mix(c,d,np.sqrt(lum))
    cover = ramp(slope+.11*grains+.10*ridge,[.95,1.73,.84,.38,.06,1.1,.6][row],.04)
    if row == 2: cover *= ramp(h+ridge*.04,.11,.34)
    if row == 4: cover = ramp(h,.20,.01)*.67
    if row == 6: cover = .44+.53*cover
    grain = .034*grains+.020*ridge
    if row in (0,1,5): grain += cover*(.06*grains+.035*coarse)
    if row in (3,6): grain += .044*np.cos(201*h+9*x+coarse)
    if row == 4: grain = .009*grains+.008*np.sin(y*106+6*x+4*coarse)
    rgb = mix(shade,green,cover)+grain[...,None]
    xyz = np.dstack((x,y*depth,h)).reshape(-1,3)
    faces = np.arange(n*n).reshape(n,n)[:-1,:-1].reshape(-1,1)+np.array([0,1,n+1,n])
    faces = faces[h.ravel()[faces].min(axis=1)>.006]
    mesh(row,col,rows[row]+str(col+1),xyz,faces,rgb.reshape(-1,3))

for j in range(len(rows)):
    for v in range(8):
        relief(j,v)
offset = (10-len(rows))*6/7
bpy.ops.object.camera_add(location=(0,-20*cos(angle)+offset*sin(angle),20*sin(angle)+offset*cos(angle)),rotation=(pi/2-angle,0,0))
sc.camera = bpy.context.object
sc.camera.data.type = 'ORTHO'
sc.camera.data.ortho_scale = 16
sc.camera.name = '폭포와 골짜기, 사구와 초원'
sc.render.resolution_y = len(rows)*192
sc.render.filepath = str(OUT/'nature-slopes.webp')
sc.cycles.samples = 7
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'nature-slopes.blend'),compress=True)
bpy.ops.render.render(write_still=True)
