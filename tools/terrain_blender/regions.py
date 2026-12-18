"""육상 탐험용 지역별 산과 나무. Blender 4.5 배경 실행으로 투명 그림판을 만든다."""
from pathlib import Path
import sys
import bpy
import numpy as np
from math import pi, sin, cos, sqrt
import random

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
sys.dont_write_bytecode=True
from relief import ramp
OUT=HERE.parents[1]/'art_sources/land-regions-20261218'
OUT.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=5
sc.cycles.max_bounces=0
sc.cycles.use_denoising=False
sc.render.film_transparent=True
sc.render.resolution_x,sc.render.resolution_y=8*224,10*192
sc.render.resolution_percentage=100
sc.render.image_settings.file_format='WEBP'
sc.render.image_settings.color_mode='RGBA'
sc.render.image_settings.quality=95
sc.render.filepath=str(OUT/'regions.webp')
sc.view_settings.view_transform='Standard'
mat=bpy.data.materials.new('골과 나뭇가지의 빛')
mat.use_nodes=True
nodes=mat.node_tree.nodes
nodes.clear()
paint=nodes.new('ShaderNodeVertexColor')
paint.layer_name='입체색'
light=nodes.new('ShaderNodeEmission')
out=nodes.new('ShaderNodeOutputMaterial')
paint.location=(-460,0)
light.location=(-200,0)
mat.node_tree.links.new(paint.outputs['Color'],light.inputs['Color'])
mat.node_tree.links.new(light.outputs['Emission'],out.inputs['Surface'])
angle=pi/6
def mesh(row,col,name,xyz,faces,rgb,tree=False):
    m=bpy.data.meshes.new(name)
    m.from_pydata(xyz.tolist(),[],faces.tolist())
    m.update()
    attr=m.color_attributes.new(name=paint.layer_name,type='FLOAT_COLOR',domain='POINT')
    rgb=np.clip(rgb,0,1)
    arr=np.column_stack((np.where(rgb<.04045,rgb/12.92,((rgb+.055)/1.055)**2.4),np.ones(len(rgb))))
    attr.data.foreach_set('color',arr.astype('f').ravel())
    m.materials.append(mat)
    ob=bpy.data.objects.new(name,m)
    sc.collection.objects.link(ob)
    # 정사영에서 위아래 칸을 침범하지 않게 한다. 나무 발치는 높이의 93%다.
    xy=xyz[np.unique(faces)]
    h=xy[:,1]*sin(angle)+xy[:,2]*cos(angle)
    w=xy[:,0]
    z=min(1.92/(w.max()-w.min()),(1.50 if tree else 1.63)/max(h.max()-h.min(),.01))
    if tree:z=min(z,.95/np.max(np.abs(w)))
    x=0 if tree else -(w.max()+w.min())*.5*z
    up=-.43*12/7-h.min()*z if tree else -(h.max()+h.min())*.5*z
    y=(4.5-row)*12/7+up
    ob.location=((col-3.5)*2+x,y*sin(angle),y*cos(angle))
    ob.scale=(z,z,z)

def mix(a,b,k):
    return a+(b-a)*k[...,None]

def rock(j,v):
    n=157
    rng=np.random.default_rng(20261219+j*50+v)
    y,x=np.mgrid[-1:1:complex(n),-1:1:complex(n)]
    def noise(x,y,k):
        p=rng.normal(size=(96,96))
        q,r=x*k+65,y*k+65
        a,b=np.floor(q).astype(int),np.floor(r).astype(int)
        u,t=ramp(q-a,0,1),ramp(r-b,0,1)
        def f(d):return p[(b+d)%96,a%96]*(1-u)+p[(b+d)%96,(a+1)%96]*u
        return f(0)*(1-t)+f(1)*t
    g=noise(x,y,70)
    fine=noise(x,y,24)
    creases=noise(x,y,7)
    u=x+.055*noise(x,y,2.1)+.013*creases+.004*fine
    w=y+.044*noise(x,y,2.2)+.022*noise(x,y,5)
    carvings=.55-abs(noise(u+.24*w,w*.45,7))+.44*(.55-abs(noise(u,w*.72,16)))
    h=np.zeros_like(x)
    names=['풍화 화강암','봉림과 봉총','숲이 덮인 습곡','붉은 사암 대지','사암 절벽 숲',
           '건조 고산','빙식 암릉','숲이 덮인 화산','층이 기운 돌산','화산성 고산']
    # 모서리 둥근 화강암과 가파른 돌탑. 같은 봉우리 안에서도 바위마다 뿌리와 높이가 다르다.
    if j in (0,1):
        count=([5,6,4,7] if j==0 else [4,3,5,2])[v]
        for t in range(count):
            a=(t+.5)*1.57/count-.785
            b=rng.uniform(-.18,.31)
            size=rng.uniform(.94,1.1)*(1-.49*abs(a+.13*(v-1)))
            rad=(1.17/count)*rng.uniform(.8,1.28)
            d=np.hypot((u-a+(.13 if v==1 else -.053)*w)/rad,(w-b)*2.6)
            h=np.maximum(h,size*ramp(d,1.40,0)**(.73 if j==1 else .49))
        h+=np.maximum(0,.24-.28*np.hypot(x,y))
    # 정상이 평평한 암반에서 물길이 파고든 절벽
    elif j in (3,4):
        # 대지, 외따로 깎인 잔구, 갈라진 암벽, 기울어진 사암층
        profiles=[[(.13,.12,.68,.48,1),(-.45,-.23,.25,.27,.57)],
                  [(-.39,.19,.25,.29,.71),(.14,.01,.27,.34,1),(.56,.13,.18,.32,.37)],
                  [(-.49,.13,.31,.44,.98),(-.12,-.18,.18,.28,.44),(.38,.16,.39,.33,.74)],
                  [(0,.08,.87,.33,.83),(.54,-.25,.27,.29,.52)]]
        for a,b,rx,ry,pz in profiles[v]:
            d=((abs((u-a-.17*w)/rx))**4+(abs(w-b+[.13,-.13,.07,-.29][v]*u)/ry)**4)**.25
            h=np.maximum(h,pz*(.38*ramp(d,1.55,.61)+.62*ramp(d,1.07,.93)))
        if v==3:h*=.85+.22*u
        if v==0:h*=.83+.17*ramp(abs(u+.11*w+.06*creases),.03,.14)
        h+=.035*np.sin(20*h)*ramp(h,.01,.5)
    elif j in (7,9):
        d=np.hypot(u-.09*(v-1.5),w*1.05)
        h=np.maximum(0,1.-d)**(1.42 if j==7 else 1.14)
        h-=ramp(d,.16,0)*[.17,.09,.21,.13][v]
        h=np.maximum(h,.52*np.maximum(0,1.-np.hypot(u+(-1)**v*.46,w+.16)*1.91))
    else:
        for t in range([4,3,6,5][v]):
            a=rng.uniform(-.64,.64) if t else (v-1.5)*.118
            d=np.hypot((u-a+.31*w)*(1.11 if j==6 else .88),w-rng.uniform(-.22,.24))
            h=np.maximum(h,(rng.uniform(.55,.9) if t else 1.)*np.maximum(0,1.-d/(.82-.28*abs(a)))**(.69 if j==2 else 1.16))
    h+=([.057,.039,.044,.018,.024,.071,.086,.033,.058,.047][j]*carvings+.013*fine+.005*g)*ramp(h,.0,.26)
    h=np.maximum(0,h*(1.-ramp(x*x+.88*y*y,.59,.97)))
    h/=h.max()
    z=h*[1.12,.99,.49,.82,.76,.76,1.14,.82,.84,.91][j]*[.94,1.1,.8,1.02][v]
    step=2/(n-1)
    dy,dx=np.gradient(z,step*.78,step)
    slope=np.hypot(dx,dy)
    shadow=valley=0.
    for k in (1,3,7,13,24,48):
        west=np.roll(z,k,axis=1)
        shadow=np.maximum(shadow,ramp((np.roll(west,k//2,0)-z)/(k*step),.67,1.31))
        valley=valley+(west+np.roll(z,-k,1)-2*z)/(step*k)
    valley=np.clip(valley*.19,-1,1)
    lum=np.clip((.79*dx+.23*dy+.62)/np.hypot(slope,1)+.10,0,1)*(1-.76*shadow)
    dark=np.array([[47,51,58],[45,62,61],[45,52,58],[79,41,46],[71,53,50],[57,46,55],[37,53,75],[46,46,54],[45,50,61],[66,49,53]][j])/255
    lit=np.array([[204,186,151],[162,166,141],[165,155,116],[195,119,66],[218,167,103],[191,140,98],[162,164,176],[136,122,99],[181,162,142],[149,122,114]][j])/255
    vein=(.058 if j in (3,4,8) else .018)*np.cos(z*143+17*x+1.5*g+.7*creases)
    texture=.028*g+.016*fine-.059*valley+vein
    rgb=mix(dark,lit,lum)+texture[...,None]
    forest=[.4,.87,.93,.09,1.02,.08,.0,.77,.23,.05][j]
    leaves=np.clip((forest-h+.092*fine+.105*g)*6,0,1)*(1.-ramp(slope,1.2,3.3))
    if j in (4,1,0):leaves=np.maximum(leaves,ramp(h,.46,.85)*(1-ramp(slope,.8,2.45))*.96)
    tree=mix(np.array([.048,.142,.124]),np.array([.412,.512,.19]) if j!=4 else np.array([.403,.484,.316]),lum)
    rgb=mix(rgb,tree+(.073*g+.024*fine-.025*valley)[...,None],leaves)
    if j in (6,9):
        snow=ramp(h+valley*.124+.023*g-.13*ramp(slope,1.31,3.12),.27+v*.067,.43+v*.064)
        ice=mix(np.array([.34,.46,.635]),np.array([1.01,1.015,1]),np.sqrt(lum))+.5*texture[...,None]
        rgb=mix(rgb,ice,snow*(1-.8*ramp(slope,1.61,3.05)))
    xyz=np.dstack((x,y*.78,z)).reshape(-1,3)
    faces=np.arange(n*n).reshape(n,n)[:-1,:-1].reshape(-1,1)+np.array([0,1,n+1,n])
    faces=faces[h.ravel()[faces].min(axis=1)>.014]
    mesh(j,v,names[j]+str(v+1),xyz,faces,rgb.reshape(-1,3))

def tree(j,v):
    names=['벼랑 소나무','유칼립투스','바오바브','층층 열대수','상록 참나무',
           '사이프러스','가문비나무','마른 땅의 향나무','대추야자','우산소나무']
    rng=random.Random(17+j*101+v)
    rnd=rng.uniform
    xyz=[];colors=[];faces=[]
    def quad(points,shade):
        k=len(xyz)
        xyz.extend(points)
        colors.extend(shade)
        faces.append((k,k+1,k+2,k+3))
    bark=[.39,.28,.175] if j!=1 else [.72,.675,.56]
    def wood(a,b,r,s):
        vec=np.subtract(b,a)
        axis=np.cross(vec,[0,1,0]);axis/=np.linalg.norm(axis)+1e-8
        side=np.cross(vec,axis);side/=np.linalg.norm(side)+1e-8
        last=None
        for k in range(8):
            p=k*2*pi/7
            d=axis*cos(p)+side*sin(p)
            u=a+r*d
            w=b+s*d
            tone=np.array(bark)*(.69+.65*max(0,-d[0]-.19*d[1]+.27*d[2]))
            if last:
                quad([last[0],last[1],w,u],[last[2],last[2],tone,tone])
            last=(u,w,tone)
    # 나무의 가지 끝마다 크고 작은 잎 무리를 입체로 묶는다.
    dark=np.array([[17,46,37],[32,57,53],[48,59,24],[8,47,30],[36,49,24],
                   [18,40,27],[10,37,38],[43,53,27],[31,62,32],[29,49,20]][j])/255
    top=np.array([[132,151,72],[146,166,119],[169,167,52],[126,169,66],[159,166,74],
                  [99,132,44],[105,134,88],[153,162,97],[175,177,58],[174,175,62]][j])/255
    top*=np.array([[1,1,1],[1.05,.99,.91],[.89,.93,1],[.98,1.08,1.13]][v])
    def tuft(center,radius,rise,leaves=55):
        cx,cy,cz=center
        lum=rnd(-.22,.1)+.23*(cz-.4)-.16*cx
        for i in range(leaves):
            a=rnd(0,pi*2)
            h=rnd(-1,1)
            rad=sqrt(1-h*h)
            dx,dy=cos(a)*rad,sin(a)*rad
            x=cx+radius*dx
            y=cy+radius*dy
            z=cz+rise*h
            shade=min(1,max(.03,.41+.43*h-.25*dx-.16*dy+lum+rnd(-.34,.33)))
            col=dark+(top-dark)*shade
            w=radius*rnd(.12,.33)
            b=rise*rnd(.21,.66)
            tilt=rnd(-1.14,1.14)
            quad([(x-w,y,z-b*tilt),(x,y+.34*w,z+b),(x+w,y,z+b*tilt),(x,y-w*.34,z-b)],
                 [col*.94,col*1.23,col*.92,col*.58])
    def cluster(pt,w,h):
        tuft(pt,w*.89,h*.91,160)
        for i in range(11):
            a=i*2.39;dx=cos(a)*rnd(.18,.9);dy=sin(a)*rnd(.18,.9)
            tuft(pt+np.array([dx*w,dy*w,rnd(-.43,.71)*h]),w*rnd(.23,.45),h*rnd(.4,.77),40)
    ht=[.87,1.04,.69,1.19,.55,1.15,1.22,.4,.78,.85][j]
    width=[.046,.037,.139,.058,.068,.038,.036,.067,.043,.051][j]
    lean=[.24,.15,.052,.08,.16,.023,.04,.31,.12,.09][j]*(-1 if v%2 else 1)
    stem=[np.zeros(3)]
    for i in range(1,9):
        t=i/8
        p=np.array([lean*t+abs(lean)*.31*sin(7*t+v)*t,rnd(-.021,.021)*t,t*ht])
        k=.27 if j in (2,8) else .89
        wood(stem[-1],p,width*(1-k*(t-.125)),width*(1-k*t))
        stem.append(p)
    if j==8:
        for i in range(28):
            origin=stem[-1]
            a=i*2.399;dx,dy=cos(a),sin(a)
            side=np.array([-dy,dx,0])
            length=rnd(.31,.56)
            for n in range(1,14):
                k=n/13
                p=stem[-1]+np.array([dx*length*k,dy*length*k,k*(.31+.21*(i%3))-.53*k*k])
                b=.048*sin(k*pi)**.45
                col=dark+(top-dark)*rnd(.34,.97)
                quad([origin-side*b,origin+side*b,p+side*b,p-side*b],[col*.55,col,col*1.19,col*.6])
                for sideSign in (-1,1):
                    off=side*sideSign*b
                    tip=p+2*off+np.array([.05*dx,.05*dy,-.082*k])
                    quad([origin,p,tip,tip+off*.19],[col,col,col*.52,col*.76])
                origin=p
    elif j in (5,6):
        for i in range(11):
            origin=stem[2+round(i*.6)]
            w=(.137*sin((i+1)*pi/12)**.4 if j==5 else [.26,.39,.31,.33][v]*(1-i*.079)*rnd(.71,1.18))
            for t in range(5):
                a=t*pi*.4+i*.77+rnd(-.23,.23)
                p=origin+np.array([cos(a)*w*.84,sin(a)*w*.84,.02 if j==5 else -.057])
                if j==6:
                    wood(origin,p,.012,.003)
                    tuft(origin+(p-origin)*.41,w*.51,.082,91)
                tuft(p,w*rnd(.32,.63),.128 if j==5 else .071,123)
        tuft(stem[-1],.052,.13,170)
    else:
        for i in range([13,16,11,19,16,0,0,12,0,16][j]):
            a=i*2.399+v
            k=rng.randint(3 if j in (0,1,3,7) else 5,8)
            origin=stem[k]
            length=[.46,.38,.44,.55,.43,0,0,.34,0,.49][j]*rnd(.37,1.04)
            lift=[.045,.27,.39,.16,.18,0,0,.12,0,.27][j]*rnd(.7,1.35)
            if j in (2,9):lift+=ht-origin[2]-.24*length
            p=origin+np.array([length*cos(a),length*sin(a),lift])
            fork=origin+(p-origin)*rnd(.31,.61)+np.array([rnd(-.05,.05),0,rnd(-.08,.06)])
            wood(origin,fork,width*.41,width*.22)
            wood(fork,p,width*.23,.006)
            size=[.17,.133,.131,.23,.19,0,0,.147,0,.22][j]*rnd(.8,1.25)
            cluster(p,size,size*[.39,1.,.75,.60,.81,1,1,.73,1,.54][j])
        if j!=2:cluster(stem[-1]+[0,0,.08],.163,.119)
    mesh(j,4+v,names[j]+str(v+1),np.array(xyz),np.array(faces),np.asarray(colors),True)

if __name__=='__main__':
    for j in range(10):
        for v in range(4):
            rock(j,v)
            tree(j,v)
    bpy.ops.object.camera_add(location=(0,-20*cos(angle),20*sin(angle)),rotation=(pi/2-angle,0,0))
    sc.camera=bpy.context.object
    sc.camera.data.type='ORTHO'
    sc.camera.data.ortho_scale=10*12/7
    sc.camera.name='세계의 산과 나무'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'regions.blend'),compress=True)
    bpy.ops.render.render(write_still=True)
