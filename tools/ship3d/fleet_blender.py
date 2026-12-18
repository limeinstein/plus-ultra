"""Blender 4.5에서 선박 공용 부품과 나뭇결·돛천을 제작한다.
blender --background --factory-startup --python-exit-code 1 --python tools/ship3d/fleet_blender.py
"""
import json
import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'art_sources/fleet-20261218'
OUT.mkdir(exist_ok=True, parents=True)
SOURCE = json.loads((OUT / 'higgsfield.json').read_text('utf8'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.context.preferences.filepaths.save_version = 0
scene.render.engine = 'CYCLES'
scene.cycles.samples = 2
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 0
scene.view_settings.view_transform = 'Raw'
scene.render.resolution_x = scene.render.resolution_y = 192
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.filter_size = .65
scene.render.film_transparent = False
scene.render.filepath = str(OUT / 'grain.png')

# 빨강에 목재 결, 초록에 힉스필드의 마포, 파랑에 가느다란 짚결을 담는다.
bpy.ops.mesh.primitive_plane_add(size=2)
plane = bpy.context.object
bpy.ops.object.camera_add(location=(0, 0, 3))
cam = bpy.context.object
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 2
scene.camera = cam
bake = bpy.data.materials.new('배 · 마포와 목재 원판')
bake.use_nodes = True
plane.data.materials.append(bake)
tree = bake.node_tree
tree.nodes.clear()
def node(name, x, y):
    n = tree.nodes.new(name)
    n.location = (x, y)
    return n

link = tree.links.new
uv = node('ShaderNodeTexCoord', -950, 160)
hf = node('ShaderNodeTexImage', -680, 0)
hf.image = bpy.data.images.load(str(OUT / SOURCE[2]['source']))
hf.image.colorspace_settings.name = 'Non-Color'
link(uv.outputs['UV'], hf.inputs['Vector'])
cloth = node('ShaderNodeRGBToBW', -340, -10)
link(hf.outputs[0], cloth.inputs[0])
rgb = node('ShaderNodeCombineColor', 10, 100)
link(cloth.outputs[0], rgb.inputs[1])
for track, y, freq in [(0, 360, (4, 67, 1)), (2, -350, (6, 143, 1))]:
    stretch = node('ShaderNodeVectorMath', -630, y)
    stretch.operation = 'MULTIPLY'
    stretch.inputs[1].default_value = freq
    link(uv.outputs['UV'], stretch.inputs[0])
    noise = node('ShaderNodeTexNoise', -340, y)
    noise.inputs['Scale'].default_value = 1.5
    noise.inputs['Roughness'].default_value = .68
    noise.inputs['Detail'].default_value = 6
    noise.inputs['Distortion'].default_value = .26 if not track else .08
    link(stretch.outputs[0], noise.inputs['Vector'])
    link(noise.outputs['Fac'], rgb.inputs[track])
emit = node('ShaderNodeEmission', 250, 80)
link(rgb.outputs[0], emit.inputs[0])
link(emit.outputs[0], node('ShaderNodeOutputMaterial', 490, 80).inputs[0])
bpy.ops.render.render(write_still=True)
plane.name = '재질 원판'
plane.hide_render = True
plane.hide_set(True)
cam.location.z = 45
cam.data.ortho_scale = 94
scene.render.filepath = '//fittings.png'

# 세부 곡면은 원본에서만 분할하고, 게임용은 부품별로 삼각형을 합쳐 한 번만 보관한다.
colors = {'dark': '482c22', 'wood': '865034', 'pine': 'c78c51', 'metal': '443834',
          'cord': '715237', 'brass': 'd5a250', 'straw': 'c89954', 'light': 'ffe0a2',
          'paint': '206165', 'glass': '294652', 'sweep': '926338'}
materials = {}
for key, value in colors.items():
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    m.diffuse_color = tuple((int(value[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = m.diffuse_color
    bs.inputs['Roughness'].default_value = .58 if key not in ('metal','brass') else .32
    bs.inputs['Metallic'].default_value = float(key in ('brass','metal'))*.74
    if key in ('wood','pine','straw','sweep'):
        graph = m.node_tree
        grain = graph.nodes.new('ShaderNodeTexImage')
        grain.image = bpy.data.images.load(str(OUT/'grain.png'),check_existing=True)
        grain.image.colorspace_settings.name = 'Non-Color'
        grain.location = (-1050, -20)
        grain.projection = 'BOX'
        coords = graph.nodes.new('ShaderNodeTexCoord')
        coords.location = (-1280, -20)
        graph.links.new(coords.outputs['Generated'],grain.inputs[0])
        split = graph.nodes.new('ShaderNodeSeparateColor')
        split.location = (-690,0)
        graph.links.new(grain.outputs[0],split.inputs[0])
        bump = graph.nodes.new('ShaderNodeBump')
        bump.location = (-440,-140)
        bump.inputs['Distance'].default_value=.015
        graph.links.new(split.outputs[2 if key=='straw' else 0],bump.inputs['Height'])
        graph.links.new(bump.outputs[0],bs.inputs['Normal'])
    materials[key] = m

sin,cos,pi = math.sin,math.cos,math.pi
library = {}
parts = {}
def shape(role, pts, faces):
    verts,indices = parts.setdefault(role, ([],[]))
    start = len(verts)
    verts.extend(pts)
    indices.extend(tuple(i+start for i in face) for face in faces)

def loft(role, rings):
    n=len(rings[0])
    faces=[tuple(reversed(range(n))),tuple(range((len(rings)-1)*n,len(rings)*n))]
    for k in range(len(rings)-1):
        for i in range(n):
            a=k*n+i
            b=k*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    shape(role,[p for ring in rings for p in ring],faces)

def prism(role,x,y,z,w,h,d):
    loft(role,[[(x+a*w*.5,yy,z+b*d*.5) for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))]
               for yy in (y-h*.5,y+h*.5)])

def spindle(role,x,z,levels,count=10):
    loft(role,[[(x+r*cos(i*2*pi/count),y,z+r*sin(i*2*pi/count)) for i in range(count)] for y,r in levels])

def cord(role, path, r, sides=5):
    rings=[]
    axis=Vector((0,1,0))
    for i,pt in enumerate(path):
        direction=(Vector(path[min(i+1,len(path)-1)])-Vector(path[max(i-1,0)])).normalized()
        if abs(axis.dot(direction))>.95:
            axis=Vector((1,0,0))
        v=direction.cross(axis).normalized()
        axis=v.cross(direction).normalized()
        rings.append([Vector(pt)+r*(cos(2*pi*k/sides)*axis+sin(2*pi*k/sides)*v) for k in range(sides)])
    loft(role,rings)

def finish(name,label):
    col=bpy.data.collections.new(label)
    scene.collection.children.link(col)
    idx=len(library)
    record=library[name]={}
    for role,(verts,faces) in parts.items():
        geo=bpy.data.meshes.new(label+' · '+role)
        geo.from_pydata([(x,-z,y) for x,y,z in verts],[],faces)
        bm=bmesh.new()
        bm.from_mesh(geo)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(geo)
        bm.free()
        geo.update()
        thing=bpy.data.objects.new(geo.name,geo)
        col.objects.link(thing)
        thing.location=((idx%4-1.5)*22,(1-idx//4)*22,0)
        geo.materials.append(materials[role])
        md=thing.modifiers.new('모서리','BEVEL')
        md.width=.042 if role!='cord' else .016
        md.segments=3
        md.harden_normals=True
        thing.modifiers.new('면 법선','WEIGHTED_NORMAL')
        geo.calc_loop_triangles()
        record[role]=[[round(c,3) for v in geo.vertices for c in (v.co.x,v.co.z,-v.co.y)],
                      [i for tri in geo.loop_triangles for i in tri.vertices]]
    parts.clear()

# 두 겹 밧줄을 돌린 원형 권양기
spindle('dark',0,0,[(0,2.25),(.34,2.25),(.65,1.45),(3.9,1.15),(4.7,1.8),(5.1,1.8)])
for y in (1.1,1.62,2.14):
    spindle('cord',0,0,[(y-.27,1.46),(y,1.68),(y+.23,1.46)])
spindle('brass',0,0,[(5.1,1.34),(5.27,1.2)])
for i in range(3):
    dx,dz=4.15*cos(i*pi/3),4.15*sin(i*pi/3)
    cord('pine',[(-dx,3.7,-dz),(dx,3.7,dz)],.18)
finish('wind','권양기')
# 물이 들지 않게 덮은 곡물칸. 단위 폭 12, 길이 16, 높이 4
for arch in (False,True):
    prism('dark',0,.41,0,16,.82,12)
    def sy(z):return 1.12+2.84*(max(0,1-(z/6.25)**2)**.61 if arch else 1-abs(z)/7)
    for j in range(14):
        a,b=(j-7)*6/7,(j-6)*6/7
        loft('straw' if j%4!=2 else 'pine',[[(x,.68,a),(x,.68,b),(x,sy(b),b),(x,sy(a),a)] for x in (-7.96,7.96)])
    for x in (-7.45,-3.85,0,3.85,7.45):
        cord('cord',[(x,.4,-6.12)]+[(x,sy(z)+.06,z) for z in range(-6,7)]+[(x,.4,6.12)],.13,4)
    for z in (-3.7,0,3.7):
        prism('cord',0,sy(z)+.08,z,16,.17,.19)
    finish('grain' if arch else 'reed','곡물 덮개' if arch else '멍석 덮개')
prism('dark',0,.6,0,12,1.2,9)
prism('glass',0,1.3,0,11,.4,8)
for i in range(-5,6):prism('pine',i,1.54,0,.31,.25,8.3)
for i in range(-3,4):prism('wood',0,1.65,i*1.31,11.6,.26,.34)
for sign in (-1,1):
    prism('wood',0,1.32,sign*4.25,12.3,.9,.6)
    prism('brass',sign*4,.67,0,.51,1.44,9.2)
finish('hatch','격자 덮개')
for polarity in (-1,1):
    x=polarity*1.55
    prism('dark',x,1.65,0,.95,3.3,1)
    prism('pine',x,3.43,0,1.19,.26,1.2)
    prism('metal',x,2.88,0,1.07,.28,1.07)
prism('wood',0,2.35,0,5.56,.45,.77)
cord('cord',[(2.38*cos(j*pi/8),.28+.028*j,1.12*sin(j*pi/8)) for j in range(49)],.2,4)
finish('bitts','계류 말뚝')
cord('cord',[((1+j*.026)*cos(j*pi/9),.23+.003*j,(.85+j*.018)*sin(j*pi/9)) for j in range(73)],.225,5)
finish('coil','밧줄 타래')
spindle('dark',0,0,[(0,.75),(.42,.6),(2,.33),(2.35,1.12)],6)
spindle('light',0,0,[(2.34,1),(4.68,1.25)],6)
spindle('brass',0,0,[(4.6,1.4),(4.85,1.46),(5.66,.35),(6,.25)],6)
for k in range(6):
    x,z=cos(k*pi/3),sin(k*pi/3)
    cord('dark',[(x,2.3,z),(x*1.28,4.7,z*1.28)],.11,4)
finish('lamp','선미등')
prism('paint',0,2.5,0,6.8,5,.55)
for x in (-3.35,3.35):prism('dark',x,2.5,0,.34,5.35,.77)
for y in (.1,4.88):prism('brass',0,y,0,7,.22,.72)
for z in (-.33,.33):
    cord('brass',[(2.28,2.5,z),(0,4,z),(-2.28,2.5,z),(0,1,z),(2.28,2.5,z)],.18,4)
finish('inlay','마름모 문양 난간')
for x in range(-2,3):prism('pine' if x%2 else 'wood',x*1.15,3,0,1.1,6.1,.49)
for y in (.6,5.4):prism('dark',0,y,0,6.1,.53,.74)
prism('paint',0,3,0,1.2,6.2,.71)
finish('shield','대나무 방패')
# 좁은 목과 넓은 날을 가진 노. 손잡이는 원래의 움직이는 노대와 연결한다.
loft('sweep',[[(-w,y,z) for y in (-.19,.19)]+[(w,y,z) for y in (.19,-.19)]
    for w,z in ((.29,-4.6),(.33,-2.8),(1.14,-1.62),(1.37,3.87),(.99,4.38))])
finish('blade','노의 날')
# 돛대에 감아 고정하는 삼줄과 도르래
spindle('dark',0,0,[(0,1.27),(.36,1.24),(.41,1.06),(2.1,1.06)])
for i in range(4):
    y=.6+.41*i
    spindle('cord',0,0,[(y-.2,1.09),(y,1.22),(y+.2,1.09)])
finish('bind','돛대 감개')
prism('wood',0,2.2,0,7.8,4.4,6.4)
for x in (-3,3):prism('dark',x,2.2,0,.6,4.64,6.7)
for z in (-3,3):prism('pine',0,4.5,z,7.8,.35,.6)
for s in (-1,1):cord('cord',[(-3.7,.5,s*3.35),(3.7,4.12,s*3.35)],.14,4)
finish('crate','결박한 짐짝')
bpy.ops.object.light_add(type='SUN',location=(0,0,24))
sun=bpy.context.object
sun.rotation_euler=(.4,-.59,-.3)
sun.data.energy=3.4
scene.view_settings.view_transform='AgX'
scene.render.resolution_x=scene.render.resolution_y=1200
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'fittings.blend'),compress=True)
payload=json.dumps(library,separators=(',',':'))
Path(__file__).with_name('fittings.js').write_text(
    '/* fleet_blender.py가 만든 블렌더 부품의 가벼운 원형 */\nwindow.Fittings='+payload+';\n',encoding='utf8',newline='\n')
print('공용 부품',len(library),'개',len(payload),'바이트')
