"""풀밭·바위 언덕·가지의 높이가 다른 나무를 Blender 4.5에서 함께 굽는다."""
from pathlib import Path
from math import pi, cos, sin, sqrt
import sys
import random
import bpy
import numpy as np

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
sys.dont_write_bytecode=True
from regions import mesh, sc, angle

OUT=HERE.parents[1]/'art_sources/land-balance-20261218'
OUT.mkdir(exist_ok=True,parents=True)
rows=['우산 아카시아','높은 이삭과 짧은 풀','둥근 화강암 언덕','사막의 층진 바위','해송과 산소나무']
sc.render.resolution_y=len(rows)*192
sc.render.filepath=str(OUT/'grassland.webp')
sc.cycles.samples=8

def paint(row,col):
    rng=random.Random(97183+row*100+col)
    rand=rng.uniform
    verts,faces,colors=[],[],[]
    def face(v,c):
        i=len(verts)
        verts.extend(v)
        colors.extend(c)
        faces.append([i,i+1,i+2,i+3])
    def branch(a,b,ra,rb):
        a,b=np.array(a),np.array(b)
        d=b-a
        u=np.cross(d,[0,1,0]);u/=max(.00001,np.linalg.norm(u))
        v=np.cross(u,d);v/=max(.00001,np.linalg.norm(v))
        for i in range(8):
            t=2*pi*i/7
            n=u*cos(t)+v*sin(t)
            p,q=a+ra*n,b+rb*n
            shade=np.array([.395,.265,.15])*(.54+.74*max(0,-n[0]-.2*n[1]+.32*n[2]))
            if i:face([l,p,q,r],[old,shade,shade*1.16,old*1.16])
            l,r,old=p,q,shade
    def leaves(x,y,z,w,depth,h,light,pine):
        low=np.array([.05,.117,.088] if pine else [.128,.141,.061])
        high=np.array([.51,.621,.33] if pine else [.64,.606,.278])
        high*=np.array([1.+(col%3-1)*.09,1,.98])
        for i in range(105):
            u=rand(-1,1)
            a=rand(0,pi*2);dx=cos(a)*sqrt(1-u*u);dy=sin(a)*sqrt(1-u*u)
            pt=np.array([x+dx*w,y+dy*depth,z+u*h])
            color=low+(high-low)*min(1,max(0,.44+.37*u-.21*dx-.11*dy+light+rand(-.31,.32)))
            r=w*rand(.15,.39);rise=h*rand(.28,.82)
            e=np.array([r,0,rand(-rise,rise)])
            b=np.array([0,r*.23,rise])
            face([pt+e,pt+b,pt-e,pt-b],[color*.89,color*1.26,color,color*.52])
    def tree(pine):
        # 비탈에 붙은 소나무는 층층이, 우산 아카시아는 높이가 비슷한 여러 갈래로 가지를 뻗는다.
        sign=1 if col%2 else -1
        ht=rand(.67,.95) if pine else rand(.68,.93)
        tilt=rand(.11,.29)*sign if pine else rand(.02,.11)*sign
        def stem(t):
            return np.array([tilt*(t+.34*sin(t*8)*t),.04*t,ht*t])
        for i in range(6):
            t=i/6
            branch(stem(t),stem(t+1/6),.042-.03*t,.036-.03*t)
        for i in range(4):
            a=pi*.5*i
            branch(stem(.18),[.15*cos(a),.067*sin(a),0],.024,.002)
        for i in range(12 if pine else 15):
            a=2.4*i+col*.45
            t=rand(.34,.95) if pine else rand(.37,.68)
            start=stem(t)
            r=rand(.21,.55)*(1.26-t) if pine else (.6 if i<10 else .34)*rand(.73,1.16)
            end=np.array([tilt+cos(a)*r,sin(a)*r*(.32 if pine else .21),ht*(t+.2 if pine else 1.13-.22*r)+rand(-.057,.034)])
            elbow=start+(end-start)*.43
            elbow[0]+=rand(-.065,.065)
            elbow[2]+=rand(-.10,.01) if pine else .09
            branch(start,elbow,.024,.017)
            branch(elbow,end,.018,.006)
            for k in range(4 if pine else 3):
                dz=rand(.0,.085)
                delta=np.array([rand(-.13,.13),rand(-.09,.09),dz])
                tip=end+delta
                branch(end,tip,.008,.002)
                leaves(*tip,rand(.065,.134),.061,rand(.021,.047) if pine else rand(.014,.035),.12*tip[2]-.19*tip[0]-.08,pine)
        if pine:leaves(*stem(1),.18,.09,.06,.07,True)
    def grass(x,y,w,tall,rock=False):
        # 풀의 밑동은 흙빛, 바람에 기운 끝은 이삭에만 밝은 빛을 준다.
        count=22 if rock else 63
        top=np.array([[.9,.75,.36],[1,.875,.52],[.79,.659,.313],[.88,.826,.49]][col%4])
        if col>=6 and not rock:top*=np.array([.78,1,.84])
        for i in range(count):
            a=rand(-1,1)
            b=rand(-1,1)
            pt=np.array([x+a*w,y+b*w*.48,0.])
            h=tall*rand(.3,1.19)*(1-.32*abs(a))
            tip=pt+[h*(a*.65+.33),h*b*.41,h]
            mid=pt+(tip-pt)*.52+[0,0,.15*h]
            base=np.array([.34,.239,.102])*rand(.65,1.15)
            tint=top*rand(.69,1.2)
            span=np.array([rand(.003,.009),0.,0.])
            face([pt-span,pt+span,mid+span,mid-span],[base,base,tint*.73,tint*.87])
            face([mid-span,mid+span,tip+span*.09,tip],[tint*.87,tint*.73,tint,tint*1.13])
            if rand(0,1)<.17:
                d=(tip-mid)*.38
                face([tip-span,tip+span,tip+d+span*.5,tip+d-span*.5],[top,top,top*1.26,top])
    def slab(x,y,z,w,depth,height,flat):
        # 불규칙한 돌 표면에 층리와 잔금, 빛을 입힌다. 위로 갈수록 반지름이 줄어든다.
        power=rand(.45,.72) if flat else rand(.55,.93)
        def bend(s):return (1 if s>=0 else -1)*abs(s)**power
        spin=rand(-.41,.41)
        tilt=rand(-.105,.1)
        squint=rand(-.31,.31)
        n=44
        last=None
        for j in range(25):
            a=pi*(j/24-.50)
            h=bend(sin(a));r=bend(cos(a))
            band=(.81 if j in (5,8,9,12,15) else 1.0) if flat else (1.0 if j!=10 else .89)
            ring=[]
            for i in range(n):
                u=2*pi*i/n
                f=(1+.083*cos(3*u+spin*5)+.042*sin(u*9))*rand(.94,1.06)
                if flat:f*=.9+band*.1
                dx=bend(cos(u))*w*r*f;dy=bend(sin(u))*depth*r*f
                pt=np.array([x+dx*cos(spin)+dy*sin(spin)+h*height*squint,y+dy*cos(spin)-dx*sin(spin),z+height*h+dx*tilt+rand(-.013,.013)])
                ring.append(pt)
            if last:
                for i in range(n):
                    p,q,l,m=last[i-1],last[i],ring[i],ring[i-1]
                    normal=np.cross(q-p,l-p)
                    norm=normal/max(np.linalg.norm(normal),.00001)
                    lit=max(0,np.dot(norm,[-.62,-.38,.68]))
                    tone=(np.array([.92,.748,.52]) if flat else np.array([.794,.711,.563]))
                    shade=(np.array([.505,.294,.166]) if flat else np.array([.264,.212,.174]))
                    color=(shade+(tone-shade)*lit)*band*rand(.86,1.09)*min(1,.63+1.25*l[2])
                    face([p,q,l,m],[color*.94,color*.88,color*1.07,color])
            last=ring
    if row==0 or row==4:tree(row==4)
    elif row==1:
        for j in range(15):
            x=rand(-.8,.8)
            grass(x,rand(-.26,.26),rand(.035,.155),rand(.11,.28)*[1.36,.68,.72,1.27][col%4])
    else:
        flat=row==3
        for j in range(8):
            x=rand(-.63,.63);r=rand(.14,.39)
            h=r*rand(.37,.96)*(1.13-abs(x))
            slab(x,rand(-.19,.22),h*.54,r,r*.77,h,flat)
            if j%3==0:slab(x+.03,.09,h*1.42,r*.68,r*.63,h*.49,flat)
        for j in range(17):
            x=rand(-.89,.89);r=rand(.032,.15)
            slab(x,rand(-.43,-.25),.15*r,r,r*.7,r*.57,flat)
            if not flat:grass(x,-.43,.085,rand(.06,.14),True)
    mesh(row,col,rows[row]+str(col+1),np.asarray(verts),np.asarray(faces),np.asarray(colors),True)

for j in range(len(rows)):
    for v in range(8):paint(j,v)
offset=(10-len(rows))*6/7
bpy.ops.object.camera_add(location=(0,-20*cos(angle)+offset*sin(angle),20*sin(angle)+offset*cos(angle)),rotation=(pi/2-angle,0,0))
sc.camera=bpy.context.object
sc.camera.data.type='ORTHO'
sc.camera.data.ortho_scale=16
sc.camera.name='초원과 사막, 소나무'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'grassland.blend'),compress=True)
bpy.ops.render.render(write_still=True)

