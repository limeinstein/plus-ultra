"""탐험 지도에서 가까이 보는 유적 여덟 곳. 기존 발치 자료와 대조할 투명 그림판을 만든다."""
from pathlib import Path
import math
import random
import sys
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1]/'art_sources/ruin-fit-20261220'
sys.dont_write_bytecode = True
sys.path.insert(0,str(HERE))
import build_models as R
from build_models import W
B = W.B
R.configure(OUT)
B.PALETTES.update({
    'khmer': ('AB9767','EDD59E','575C41','A26040','907144'),
    'andean': ('BDAD83','E1D4AB','625948','836B4A','705D39'),
    'egypt': ('D2A166','F9DB9B','82704D','8C5342','896E43'),
    'petra': ('CD774C','F5C187','835641','A45941','8D5534')
})

def angkor(m):
    # 5개의 연꽃 봉우리와 석조 회랑. 안뜰의 단과 탑 사이를 비운다.
    for i,w in enumerate((3.9,3.66,3.43)):
        m.box(0,0,i*.085,w,w*.74,.084,'stone' if i==1 else 'wall')
    for s in (-1,1):
        for i in range(15):
            x=(i-7)*.237
            m.box(x,s*1.23,.25,.088,.12,.29,'cut')
        m.box(0,s*1.12,.25,3.45,.12,.26,'roof')
        R.frustum(m,0,s*1.18,.51,3.68,.33,.17,.84,'wall')
        m.box(0,s*1.18,.67,3.58,.12,.051,'cut')
        for j in range(11):
            m.box(s*1.7,(j-5)*.226,.25,.12,.075,.29,'cut')
        m.box(s*1.58,0,.25,.10,2.25,.28,'roof')
        R.frustum(m,s*1.61,0,.51,.35,2.58,.17,.83,'wall')
        m.box(s*1.61,0,.67,.11,2.41,.05,'cut')
        for y in (-1.15,1.15):
            R.khmer_tower(m,s*1.58,y,.35,.38,.61)
    R.frustum(m,0,.04,.25,2.31,1.82,.38,.86,'stone')
    for j in range(3):
        m.box(0,.04,.53+j*.09,2.21-j*.13,1.81-j*.1,.055,'cut')
    for x,y,w,h in [(0,.11,.79,2.28)]+[(x,y,.50,1.46) for y in (-.54,.65) for x in (-.77,.77)]:
        m.box(x,y,.73,w,w,.42,'wall')
        m.arch(x,y-w*.509,.76,w*.40,.36,'dark',point=True,line=True)
        m.arch(x+w*.509,y,.76,w*.40,.36,'dark',point=True,line=True,side=True)
        for j in range(10):
            z=1.11+(h-.34)*j/10
            width=w*(1.05-.82*(j/10)**1.53)
            m.cylinder(x,y,z,width*.56,(h-.34)/10,'wall',12,width*.44)
            m.cylinder(x,y,z,width*.60,.036,'cut',12)
            for n in range(8):
                a=n*math.pi/4
                R.frustum(m,x+math.cos(a)*width*.49,y+math.sin(a)*width*.49,z,width*.2,width*.2,(h-.34)*.16,.17,'wall')
        m.cylinder(x,y,h+.72,w*.14,.22,'cut',10,.02)
    R.steps(m,0,-.62,0,.43,1.36,.77,17)
    for x in (-.32,.32):
        m.box(x,-1.24,.26,.14,.43,.51,'wall')
        R.khmer_tower(m,x,-1.22,.74,.26,.35)

def machu(m):
    rng=random.Random(116)
    for i in range(8):
        y=-1.29+i*.283
        width=3.32-i*.098
        left=-width*.5+.24*math.sin(i*.94)-.20
        # 계단을 따라 양옆 석축이 서로 어긋나고, 맨 아래는 드러난 바위에 닿는다.
        x=.11+.18*math.sin(i*.74)
        for a,b in [(left,x-.11),(x+.11,left+width)]:
            if i==0 and a<0:continue
            v=y+(.12 if a<0 else -.03)
            m.box((a+b)/2,v+.22,0,b-a,.59,(i+1)*.12,'stone')
            m.box((a+b)/2,v+.22,(i+1)*.12,b-a,.54,.024,'leaflight' if (i+a>0 and i%3) else 'leaf')
            count=max(1,round((b-a)*5))
            for j in range(count):
                m.box(a+(b-a)*(j+.5)/count,v-.08,i*.12,(b-a)/count-.006,.06,rng.uniform(.09,.134),
                      'wall' if (j+i)%3 else 'stone')
        R.steps(m,x,y+.30,i*.12,.22,.42,.14,3,'cut')
        for px in (left,left+width):
            R.cliff(m,px,y+.14,.32,.55,(i+1)*.107,i+12,'stone')
    for i in range(4):
        x=-1.01+i*.61
        for j in range(2):
            y=.37+j*.53
            z=.76+j*.21
            if j==0 and i==2:continue
            for s in (-1,1):
                m.box(x+s*.255,y,z,.066,.47,.39,'wall')
                m.box(x+s*.17,y-.22,z,.17,.095,.34,'cut')
            m.box(x,y+.21,z,.55,.07,.41,'wall')
            m.prism([(x-.28,y+.18,z+.39),(x+.28,y+.18,z+.39),(x,y+.18,z+.69)],(0,.07,0),'wall')
            m.box(x,y+.17,z+.38,.083,.034,.126,'dark')
    for j in range(3):
        x=-1.66+j*.41
        R.cliff(m,x,-1.02,.69,.68,.27+j*.045,j+2,'stone')
        R.rubble(m,x,-1.14,9,.32,j+4)
    R.rubble(m,.94,-1.37,12,.43)

def giza(m):
    for x,y,w,h in ((-1.04,.70,2.08,1.49),(.96,.07,1.77,1.29),(1.38,-1.30,.99,.69)):
        for i in range(32):
            a=w*(1-i/32)
            R.frustum(m,x,y,h*i/32,a,a,h/32,max(.01,1-w/(a*32)),'cut' if i>23 and x==.96 else 'wall')
    for j in range(3):
        R.frustum(m,-1.87+j*.42,-.66,0,.38,.38,.25,.03,'cut')
        m.box(-1.74+.49*j,-1.22,0,.39,.30,.046,'wall')
    for j in range(9):
        m.box(-.86+j*.154,-1.63,0,.13,.23,.063,'wall')
    m.rings(-.51,-.99,[(0,.51,.18),(.16,.43,.19),(.25,.30,.10)],12,'cut')
    for s in (-1,1):
        m.box(.043,-.99+s*.13,0,.56,.13,.102,'cut')
    R.frustum(m,-.23,-.99,.16,.32,.39,.32,.76,'wall')
    m.rings(-.20,-.99,[(.34,.14,.16),(.55,.13,.143),(.60,.089,.097)],10,'cut')
    m.box(-.068,-.99,.46,.06,.06,.073,'wall')

def petra(m):
    R.petra(m)
    rng=random.Random(383)
    for i in range(24):
        sign=(-1,1)[i%2]
        x=sign*rng.uniform(1.02,2.04)
        y=rng.uniform(-.72,.37)
        h=rng.uniform(1.6,2.62)*(1.3-abs(x)*.27)
        m.rings(x,y,[(0,.31,.28),(.33,.31,.27),(.48,.24,.20),(h*.85,.20,.15),(h,.12,.085)],7,'wall',i)
    for i in (-1,1):
        m.beam((0,-.874,1.27),(i*.62,-.874,1.12),.043,'cut')
    R.rubble(m,-1.2,-.74,23,.42)

def seokguram(m):
    R.seokguram(m)
    m.rings(0,.77,[(0,1.57,1.15),(.51,1.49,1.01),(.96,1.18,.79),(1.31,.67,.45),(1.38,.18,.12)],32,'leaf')
    for s in (-1,1):
        for j in range(3):
            for k in range(4):
                m.box(s*(.79+.20*k),-.32+.1*j+.06*k,j*.142,.194,.28,.138,'stone' if k%2 else 'wall')
        m.box(s*.46,-.75,.11,.061,.16,.59,'tile')
        m.box(s*.42,-.70,.70,.72,.20,.065,'copper')
    for i in range(8):
        m.box((i-3.5)*.19,-.68,.581,.09,.11,.105,'tile')

def stupa(m):
    R.borobudur(m)
    for i in range(5):
        w=3.46-i*.42
        m.box(0,0,i*.15+.109,w+.03,w+.03,.039,'stone')
        for j in range(-4,5):
            if j:
                m.cylinder(j*w/9,-w/2,i*.15+.18,.06,.13,'wall',8,.02)
                m.cylinder(w/2,j*w/9,i*.15+.18,.06,.13,'wall',8,.02)
    m.cylinder(0,0,1.49,.054,.26,'cut',12,.021)

def pyramid(m,tall):
    R.maya(m,tall)
    top=2.08 if tall else 1.278
    for j in (-1,1):
        for i in range(2):
            m.box(.33*j,-.118,top,.097,.11,.43,'cut')
            m.box(.39,.04+i*.34,top,.16,.072,.43,'cut')
        if tall:m.box(.19*j,.108,top+.71,.12,.02,.24,'dark')
    if not tall:
        for s in (-1,1):m.beam((1.64,.17+s*.26,.05),(.41,.17+s*.26,1.36),.057,'cut')
    for i in range(8 if tall else 9):
        w=(2.65 if tall else 3.10)*(1-i/(10 if tall else 11))
        m.box(0,.13,(i+1)*(.26 if tall else .142)-.037,w*.98,w*.88,.036,'stone')

parts=[
 ('angkor','khmer',-.19,angkor),('machupicchu','andean',-.13,machu),('giza','egypt',-.15,giza),
 ('petra','petra',-.26,petra),('seokguram','korea',-.11,seokguram),('borobudur','khmer',-.14,stupa),
 ('tikal','andean',-.14,lambda m:pyramid(m,True)),('chichen','andean',.08,lambda m:pyramid(m,False))]
sc=bpy.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=28
sc.cycles.use_denoising=True
sc.cycles.device='GPU' if W.gpu else 'CPU'
sc.render.film_transparent=True
sc.render.resolution_x,sc.render.resolution_y=1280,640
sc.render.resolution_percentage=100
sc.render.image_settings.file_format='WEBP'
sc.render.image_settings.color_mode='RGBA'
sc.render.image_settings.quality=97
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - High Contrast'
sc.view_settings.exposure=.33
sc.world=bpy.data.worlds.new('푸른 하늘')
sc.world.use_nodes=True
sky=sc.world.node_tree.nodes['Background']
sky.inputs[0].default_value=(.60,.73,.9,1)
sky.inputs[1].default_value=.55
W.sun(sc,'왼쪽 위 햇살',(-5,-6,9),3.7,(1,.90,.74))
W.sun(sc,'구름 반사광',(3,5,3),1.23,(.73,.87,1))
rot=Vector((-5,8,-7.1)).to_track_quat('-Z','Y')
cam=bpy.data.objects.new('지도 정사영',bpy.data.cameras.new('탐험'))
sc.collection.objects.link(cam)
cam.location=rot@Vector((0,0,40))
cam.rotation_euler=rot.to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=28
sc.camera=cam
for n,(name,key,a,fn) in enumerate(parts):
    m=B.Model(sc.collection,name,B.materials(key),angle=a)
    fn(m)
    ob=m.object(True)
    ob.modifiers[0].width=.013
    pts=[rot.inverted()@(ob.rotation_euler.to_matrix()@v.co) for v in ob.data.vertices]
    x,y,_=zip(*pts)
    scale=6.64/max(max(x)-min(x),max(y)-min(y))
    ob.scale=(scale,)*3
    ob.location=rot@Vector(((n%4-1.5)*7-(min(x)+max(x))*.5*scale,(.5-n//4)*7-(min(y)+max(y))*.5*scale,0))
    print(name,round((max(x)-min(x))*scale*320/7),round((max(y)-min(y))*scale*320/7))
sc.render.filepath=str(OUT/'ruin-details.webp')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'ruin-details.blend'),compress=True)
bpy.ops.render.render(write_still=True)
