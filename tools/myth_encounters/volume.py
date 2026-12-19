"""Blender 4.5 백그라운드에서 용의 숨결과 영혼의 안개를 굽는다."""
import math
from pathlib import Path
import bpy

OUT = Path(__file__).resolve().parents[2] / 'art_sources/myth-20261220'
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'CUDA'
prefs.get_devices()
for device in prefs.devices:
    device.use = device.type == 'CUDA'
if any(d.use for d in prefs.devices):
    s.cycles.device = 'GPU'
s.cycles.samples = 5
s.cycles.use_denoising = False
s.cycles.max_bounces = 0
s.render.resolution_x, s.render.resolution_y = 320, 160
s.render.resolution_percentage = 100
s.render.film_transparent = True
s.render.image_settings.color_mode = 'RGBA'
s.render.use_persistent_data = True
s.view_settings.view_transform = 'Standard'
s.frame_end = 12
bpy.ops.object.camera_add(location=(0, -6, 0), rotation=(math.pi/2, 0, 0))
s.camera = bpy.context.object
s.camera.data.type = 'ORTHO'
s.camera.data.ortho_scale = 4
bpy.ops.mesh.primitive_cube_add()
body = bpy.context.object
body.scale = (2, 1, 1)
mat = bpy.data.materials.new('숨결')
body.data.materials.append(mat)
mat.use_nodes = True
mat.cycles.volume_step_rate = .18
tree = mat.node_tree
tree.nodes.clear()

def node(name):
    return tree.nodes.new('ShaderNode' + name)

def connect(a, b):
    if isinstance(a, bpy.types.NodeSocket):
        tree.links.new(a, b)
    else:
        b.default_value = a

def op(name, *args):
    n = node('Math')
    n.operation = name
    for a, b in zip(args, n.inputs):
        connect(a, b)
    return n.outputs[0]

def mul(a, b):
    return op('MULTIPLY', a, b)

def add(a, b):
    return op('ADD', a, b)

# 3차원 난류장을 분사 방향으로 흘려 보낸다. 입구에서 끝으로 갈수록 반경이 커진다.
pos = node('TexCoord').outputs['Generated']
axes = node('SeparateXYZ')
connect(pos, axes.inputs[0])
x, y, z = axes.outputs
wind = node('VectorMath')
wind.operation = 'ADD'
connect(pos, wind.inputs[0])
noise = node('TexNoise')
noise.noise_dimensions = '4D'
connect(wind.outputs[0], noise.inputs[0])
noise.inputs['Scale'].default_value = 4.6
noise.inputs['Detail'].default_value = 5
noise.inputs['Distortion'].default_value = .38
for frame in range(1, 13):
    for socket, value in [(wind.inputs[1], (-frame*.052, 0, -frame*.008)),
                          (noise.inputs['W'], frame*.055)]:
        socket.default_value = value
        socket.keyframe_insert('default_value', frame=frame)
radius = op('SQRT', add(op('POWER', op('ABSOLUTE', add(y, -.5)), 2),
                        op('POWER', op('ABSOLUTE', add(z, -.5)), 2)))
cone = add(.06, mul(.38, x))
rim = op('DIVIDE', radius, cone)
field = add(add(1, mul(-1, rim)), mul(add(noise.outputs['Fac'], -.5), 4.2))
field = add(field, mul(op('MAXIMUM', 0, add(x, -.53)), -4.2))
strength = op('MAXIMUM', field, 0)
volume = node('VolumePrincipled')
connect(mul(9, strength), volume.inputs['Density'])
volume.inputs['Color'].default_value = (0, 0, 0, 1)
power = node('Value').outputs[0]
connect(mul(power, mul(strength, strength)), volume.inputs['Emission Strength'])
ramp = node('ValToRGB')
connect(strength, ramp.inputs[0])
connect(ramp.outputs[0], volume.inputs['Emission Color'])
connect(volume.outputs[0], node('OutputMaterial').inputs['Volume'])
for k in [.24, .52, .81]:
    ramp.color_ramp.elements.new(k)
for name, intensity, colors in [
    ('flame', 15, [(1,.013,.002), (1,.065,.004), (1,.21,.008), (1,.58,.054), (1,.96,.48)]),
    ('mist', 6, [(.06,.2,.25), (.14,.45,.58), (.23,.75,.83), (.47,.91,1), (.81,1,1)])]:
    power.default_value = intensity
    for e, rgb in zip(ramp.color_ramp.elements, colors):
        e.color = (*rgb, 1)
    s.render.filepath = str(OUT / 'volume' / (name + '-'))
    bpy.ops.render.render(animation=True)
