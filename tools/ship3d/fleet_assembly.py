"""실시간 모형의 선종별 기본 자세와 재질을 모아 편집용 블렌더 파일을 만든다.
tests/fleet_fittings.cjs에서 FLEET_MESH_DIR을 주어 저장한 조립 자료를 먼저 준비한다.
"""
from pathlib import Path
import base64
import hashlib
import json
import os
import tempfile

import bpy
from mathutils import Vector
import numpy as np

root = Path(__file__).resolve().parents[2]
special = os.getenv('SPECIAL_SHIPS') == '1'
source = 'special-ships-20261218' if special else 'fleet-20261218'
inputs = Path(os.getenv('FLEET_MESH_DIR', root / 'tmp' / source / 'poses'))
dest = root / 'art_sources' / source
# 처음 보강한 45종과 특별선 세 종을 별도 파일에 보존한다.
special_ids = {'schooner', 'clipper', 'firstrate'}
records = sorted(p for p in inputs.glob('*.json') if (p.stem in special_ids) == special)
if len(records) != (3 if special else 45):
    raise ValueError('조립할 선종 수를 확인하세요.')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.name = '가문의 특별선 3종' if special else '항해선 45종'
scene.unit_settings.system = 'METRIC'
scene.world = bpy.data.worlds.new('흐린 하늘')
scene.world.use_nodes = True
bg = scene.world.node_tree.nodes.get('Background')
bg.inputs['Color'].default_value = (.38,.48,.55,1)
bg.inputs['Strength'].default_value = .82
scene.view_settings.view_transform='AgX'
scene.render.engine='CYCLES'
scene.cycles.samples=8
scene.cycles.use_denoising=True
scene.render.resolution_x=1250
scene.render.resolution_y=830
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
textures, materials = {}, {}
labels = dict(hull='선체', deck='갑판', mast='돛대', wales='보강목', iron='쇠붙이', paint='도장', trim='금속 장식',
              inner='안쪽 널판', roof='지붕', armor='장갑판')
def texture(source, folder):
    data=base64.b64decode(source)
    key=hashlib.sha256(data).hexdigest()[:16]
    if key not in textures:
        f=folder/(key+'.jpg')
        f.write_bytes(data)
        image=bpy.data.images.load(str(f))
        image.pack()
        image.filepath='//결/'+f.name
        textures[key]=image
    return textures[key]

def material(p, maps):
    image=maps[p['map']] if p['map']>=0 else None
    rgb=tuple(p['color'])+(1,)
    key=(p['role'],image,rgb,p['rough'],p['metal'])
    if key in materials:
        return materials[key]
    m=bpy.data.materials.new(labels.get(p['role'],p['role']))
    materials[key]=m
    m.use_nodes=True
    m.diffuse_color=rgb
    g=m.node_tree
    bs=g.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=rgb
    bs.inputs['Roughness'].default_value=p['rough']
    bs.inputs['Metallic'].default_value=p['metal']
    if image:
        tex=g.nodes.new('ShaderNodeTexImage')
        tex.image=image
        tex.location=(-830,150)
        mix=g.nodes.new('ShaderNodeMixRGB')
        mix.blend_type='MULTIPLY'
        mix.inputs[0].default_value=1
        mix.inputs[2].default_value=rgb
        mix.location=(-500,250)
        g.links.new(tex.outputs[0],mix.inputs[1])
        g.links.new(mix.outputs[0],bs.inputs['Base Color'])
        bump=g.nodes.new('ShaderNodeBump')
        bump.location=(-500,-90)
        bump.inputs['Strength'].default_value=.30
        bump.inputs['Distance'].default_value=.024
        g.links.new(tex.outputs[0],bump.inputs['Height'])
        g.links.new(bump.outputs[0],bs.inputs['Normal'])
    return m

def unpack(s,n=3):
    return np.frombuffer(base64.b64decode(s),dtype='<f4').reshape(-1,n)

# 좌표축을 블렌더의 위쪽 Z로 옮긴다. 비균일한 확대에 맞춰 법선도 변환한다.
def assemble(parts,maps,col,parent,label):
    vs,ns,us,fs,ms,slots=[],[],[],[],[],[]
    start=0
    for p in parts:
        mat=material(p,maps)
        if mat not in slots:
            slots.append(mat)
        ix=slots.index(mat)
        pos=unpack(p['position'])
        norm=unpack(p['normal']) if p.get('normal') else np.zeros_like(pos)
        uv=unpack(p['uv'],2).copy() if p.get('uv') else np.zeros((len(pos),2))
        if p['flip'] is False:
            uv[:,1]=1-uv[:,1]
        idx=np.frombuffer(base64.b64decode(p['indices']),dtype='<u4').astype(np.int32) if p['indices'] else np.arange(len(pos),dtype=np.int32)
        for transform in p['trans']:
            m=np.array(transform).reshape(4,4).T
            w=pos@m[:3,:3].T+m[:3,3]
            n=norm@np.linalg.pinv(m[:3,:3])
            n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-8)
            vs.append(w[:,[0,2,1]]*[.12,-.12,.12])
            ns.append(n[:,[0,2,1]]*[1,-1,1])
            fs.append(idx+start)
            us.append(uv)
            ms.append(np.full(len(idx)//3,ix,dtype=np.int32))
            start+=len(pos)
    coords=np.concatenate(vs).astype(np.float32)
    faces=np.concatenate(fs)
    loops=len(faces)
    count=loops//3
    mesh=bpy.data.meshes.new(label)
    for m in slots:
        mesh.materials.append(m)
    mesh.vertices.add(start)
    mesh.vertices.foreach_set('co',coords.ravel())
    mesh.loops.add(loops)
    mesh.loops.foreach_set('vertex_index',faces)
    mesh.polygons.add(count)
    mesh.polygons.foreach_set('loop_start',np.arange(0,loops,3,dtype=np.int32))
    mesh.polygons.foreach_set('material_index',np.concatenate(ms))
    mesh.polygons.foreach_set('use_smooth',np.ones(count,dtype=bool))
    mesh.update(calc_edges=True)
    layer=mesh.uv_layers.new(name='원래 결')
    layer.data.foreach_set('uv',np.concatenate(us)[faces].astype(np.float32).ravel())
    mesh.normals_split_custom_set_from_vertices(np.concatenate(ns).astype(np.float32))
    obj=bpy.data.objects.new(label,mesh)
    col.objects.link(obj)
    obj.parent=parent
    return count

triangles=0
with tempfile.TemporaryDirectory() as td:
    for i,rec in enumerate(records):
        d=json.loads(rec.read_text('utf8'))
        col=bpy.data.collections.new(d['name']+' · '+d['id'])
        scene.collection.children.link(col)
        parent=bpy.data.objects.new(d['name'],None)
        parent.empty_display_size=.3
        col.objects.link(parent)
        parent.location=((i%9-4)*57,(2-i//9)*55,0)
        parent['선종']=d['id']
        if special:
            parent.location=((i-1)*48,0,0)
        if d['id']==('firstrate' if special else 'jounseon'):
            featured=parent
        maps=[texture(s,Path(td)) for s in d['textures']]
        groups={}
        for p in d['parts']:
            k={'돛':'돛천','노':'노의 날','mast':'돛대와 활대','기타':'밧줄과 의장'}.get(p['role'],'선체와 갑판')
            groups.setdefault(k,[]).append(p)
        for k,parts in groups.items():
            triangles+=assemble(parts,maps,col,parent,d['name']+' · '+k)
        if (i+1)%5==0:
            print(i+1,d['name'],triangles,flush=True)
for name,energy,rot,color in [('낮의 해',3.3,(.7,.36,2.5),(1,.84,.67)),('반사광',1.4,(-.68,-.58,.62),(.66,.81,1))]:
    data=bpy.data.lights.new(name,'SUN')
    data.energy=energy
    data.color=color
    data.angle=.13
    ob=bpy.data.objects.new(name,data)
    scene.collection.objects.link(ob)
    ob.rotation_euler=rot
    ob.location=(0,0,35)
cam=bpy.data.objects.new('조운선 보기',bpy.data.cameras.new('조운선'))
scene.collection.objects.link(cam)
scene.camera=cam
cam.data.type='ORTHO'
cam.data.ortho_scale=31.8
cam.data.clip_end=52
target=featured.location+Vector((0,0,5.1))
cam.location=target+Vector((17,31,10))
cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.shading.color_type='MATERIAL'
        space.shading.show_cavity=True
        space.shading.cavity_type='BOTH'
        space.clip_end=1500
        space.overlay.show_overlays=False
        space.region_3d.view_location=target
        space.region_3d.view_distance=24
        space.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
        space.region_3d.view_perspective='ORTHO'
bpy.context.view_layer.objects.active=featured
featured.select_set(True)
scene.render.filepath='//특별선.png' if special else '//조운선.png'
bpy.ops.wm.save_as_mainfile(filepath=str(dest/('special.blend' if special else 'fleet.blend')),compress=True)
print('완료',triangles,'삼각형',len(materials),'재질',len(textures),'결')
