"""블렌더 배경 모드에서 산 25개의 경사, 적설과 자체 그림자를 정사영으로 굽는다.
blender -b --factory-startup --python-exit-code 1 --python tools/terrain_blender/bake.py
"""
from pathlib import Path
import sys
import math
import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
from relief import ramp, relief

ROOT = HERE.parents[1]
OUT = ROOT / 'art_sources/land-nature-20261218'
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 4
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 0
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = 1280, 1040
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'Standard'
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.quality = 96
scene.render.filepath = str(OUT / 'alpine.webp')
mat = bpy.data.materials.new('암벽의 직사광과 눈밭의 산란광')
mat.use_nodes = True
nt = mat.node_tree
nt.nodes.clear()
attribute = nt.nodes.new('ShaderNodeVertexColor')
attribute.layer_name = '광물과 만년설'
shade = nt.nodes.new('ShaderNodeEmission')
nt.links.new(attribute.outputs['Color'], shade.inputs['Color'])
output = nt.nodes.new('ShaderNodeOutputMaterial')
nt.links.new(shade.outputs['Emission'], output.inputs['Surface'])
attribute.location, shade.location = (-440,0), (-195,0)

def mix(a,b,k):
    return a+(b-a)*k[...,None]

def landscape(row,col):
    n=177
    # 축소한 윤곽에서 지맥의 명암 차가 .10~.13에 드는 거칠기.
    x,y,h,g=relief(row,col,n,[.085,.085,.060,.085,.060][row])
    height=[1.13,.99,.76,1.08,.82][row]*[1.13,.83,1.06,.98,.73][col]
    z=h*height
    step=2/(n-1)
    dy,dx=np.gradient(z,step*.78,step)
    slope=np.hypot(dx,dy)
    # 왼쪽 위 햇빛. 높은 이웃이 가리는 먼 그림자와 가까운 바위틈의 그늘을 분리한다.
    incidence=(.73*dx+.27*dy+.62)/np.sqrt(1+slope*slope)
    occlusion=np.zeros_like(z)
    basin=np.zeros_like(z)
    for span in (1,2,4,8,16,32,56):
        west=np.roll(z,span,1)
        rise=np.roll(west,round(span*.44),0)-z
        occlusion=np.maximum(occlusion,ramp(rise/(span*step),.65,1.18))
        basin+=(west+np.roll(z,-span,1)+np.roll(z,span,0)+np.roll(z,-span,0)-4*z)/(span*step)
    valley=np.clip(basin/12,-1,1)
    light=np.clip(incidence*.86+.19,0,1)*(1-.74*occlusion)
    contour=.5+.5*np.cos(102*z+22*x+3*g)
    vein=.027*g+.037*contour-.071*valley
    exposed=mix(np.array([.135,.184,.231]),np.array([.588,.576,.55]),light)+vein[...,None]
    green=mix(np.array([.16,.237,.215]),np.array([.49,.50,.315]),light)
    exposed=mix(exposed,green,(1-ramp(h,.04,.38))*(1-ramp(slope,.72,2.7)))
    # 골에 남는 눈과 비탈에서 떨어져 드러난 돌
    threshold=[.45,.34,.19,.53,1.52][row]+(col-2)*.051
    drift=h+.193*valley+.030*g-.128*ramp(slope,1.1,2.7)
    snow=ramp(drift,threshold-.062,threshold+.076)*(1-.77*ramp(slope,1.88,3.8))
    ice=mix(np.array([.35,.447,.58]),np.array([.985,1.,1.012]),np.sqrt(light))+.42*vein[...,None]
    color=mix(exposed,ice,snow)
    color=mix(color,np.array([.51,.524,.514]),.22*(1-ramp(h,0,.29)))
    rgb=np.clip(color,0,1)
    rgba=np.dstack([np.where(rgb<.04045,rgb/12.92,((rgb+.055)/1.055)**2.4),np.ones_like(h)])
    # 한 봉우리씩 화면 안에 맞춘다. 카메라를 기준으로 좌우 2픽셀 이상의 여백을 둔다.
    py=.5*y*.78+math.cos(math.pi/6)*z
    low=py[h>.012].min()
    top=py.max()
    scale=min(.986,1.51/(top-low))
    offset=-(low+top)*.5*scale
    pts=np.dstack((x*scale,y*.78*scale,z*scale)).reshape(-1,3)
    ids=np.arange(n*n).reshape(n,n)
    cells=ids[:-1,:-1].ravel()
    faces=cells[:,None]+np.array([0,1,n+1,n])
    faces=faces[h.ravel()[faces].min(axis=1)>.012]
    name=['외봉','쌍봉','빙설 능선','톱날 능선','판암'][row]+str(col+1)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(pts.tolist(),[],faces.tolist())
    mesh.update()
    attr=mesh.color_attributes.new(name=attribute.layer_name,type='FLOAT_COLOR',domain='POINT')
    attr.data.foreach_set('color',rgba.astype(np.float32).ravel())
    mesh.materials.append(mat)
    ob=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(ob)
    display=(2-row)*1.625+offset
    ob.location=((col-2)*2,display*.5,display*math.cos(math.pi/6))
    ob['도형 번호']=row*5+col
    ob['화면 높이']=round((top-low)*scale/1.625,3)

for r in range(5):
    for c in range(5):
        landscape(r,c)
bpy.ops.object.camera_add(location=(0,-20*math.cos(math.pi/6),10),rotation=(math.pi/3,0,0))
scene.camera=bpy.context.object
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=10
scene.camera.name='육상 탐험 지형 정사영'
scene.render.image_settings.file_format='WEBP'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'alpine.blend'),compress=True)
bpy.ops.render.render(write_still=True)

