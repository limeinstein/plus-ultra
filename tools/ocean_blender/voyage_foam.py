"""Blender 4.5 LTS의 Ocean 표면으로 항해 중 일어나는 짧은 거품 결을 만든다.
blender -b --factory-startup --python-exit-code 1 --python tools/ocean_blender/voyage_foam.py
"""
import base64
import json
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'artifacts/voyage-water-20261218'
OUT.mkdir(parents=True, exist_ok=True)
W, H = 144, 72
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_plane_add()
sea = bpy.context.object
sea.name = '선체 부근의 물마루와 흰 거품'
oc = sea.modifiers.new('선수파의 잔결', 'OCEAN')
oc.geometry_mode = 'GENERATE'
oc.viewport_resolution = oc.resolution = 12
oc.spatial_size = 24
oc.wave_scale = .68
oc.wave_scale_min = .025
oc.wind_velocity = 8
oc.wave_alignment = .42
oc.use_normals = oc.use_foam = True
oc.foam_coverage = .15
oc.foam_layer_name = 'foam'


def grid():
    obj = sea.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = obj.to_mesh()
    try:
        xyz = np.array([v.co[:] for v in mesh.vertices])
        attr = mesh.attributes['foam']
        values = np.array([d.color[0] for d in attr.data])
        if attr.domain == 'CORNER':
            ids = np.array([loop.vertex_index for loop in mesh.loops])
            values = np.bincount(ids, weights=values) / np.bincount(ids)
        return xyz, values
    finally:
        obj.to_mesh_clear()


oc.choppiness = 0
ref, _ = grid()
order = np.lexsort((ref[:, 0], ref[:, 1]))
assert len(ref) == (W + 1) ** 2
oc.choppiness = 1.05


def sheet(seed):
    oc.time = 1 + seed * 2.15
    xyz, foam = grid()

    def field(raw):
        return raw[order].reshape(W+1, W+1)[H//2:3*H//2, :W]

    # 수평 변위와 압축된 곳의 거품을 읽는다. 봉우리의 좌우가 서로 다르게 말린다.
    offset = field(xyz[:, 1] - ref[:, 1])
    churn = field(foam)
    churn = np.clip((churn - churn.mean()) / max(1e-5, churn.std()), -2, 2)
    rng = np.random.default_rng(401 + seed)
    y, x = np.mgrid[0:H, 0:W] / np.array([H, W])[:, None, None]

    def noise(w, h):
        n = rng.random((h+1, w+1)) - .5
        i, j = (x*w).astype(int), (y*h).astype(int)
        f, g = x*w-i, y*h-j
        f, g = f*f*(3-2*f), g*g*(3-2*g)
        return ((1-g)*((1-f)*n[j, i]+f*n[j, i+1]) + g*((1-f)*n[j+1, i]+f*n[j+1, i+1]))

    # Higgsfield에서 26~280px로 비교한 둘째 결. 앞쪽은 좁고 뒤쪽은 넓게 부서진다.
    u = x + .06*noise(10, 6) + .023*noise(32, 16)
    v = y + .95*(.22*noise(9, 4)+.12*noise(29, 12)+.08*noise(74, 29)) + .22*offset
    d = v - .56 + .16*np.sin(3.8*u-.25)
    edge = (np.sin(np.pi*x) * np.sin(np.pi*y))**.65
    dist = np.abs(d) / (.05+.28*(1-u))
    grain = noise(99, 55)*.52 + noise(55, 21)*.52 + noise(24, 12)*.68 + noise(12, 5)*.58
    lace = (1-abs(np.sin(14*u+29*v+noise(24, 9)*4)))**3
    head = np.exp(-np.square((d-.03)/.07))
    froth = np.clip(.52+head*.4+grain*1.15+lace*.47-dist*.44+.12*churn, 0, 1)*edge
    mist = np.exp(-np.square(dist*.74))*edge
    strength = np.clip(froth + .18*mist, 0, 1)
    print('foam', seed, len(xyz), float(offset.std()), float(foam.max()), float(strength.mean()))
    return np.rint(strength*255).astype(np.uint8)


tiles = np.stack([sheet(i) for i in range(4)])
assert tiles.max() == 255 and np.isfinite(tiles).all()
data = {'width': W, 'height': H, 'count': len(tiles), 'data': base64.b64encode(tiles.tobytes()).decode('ascii')}
(ROOT / 'js/data/voyage_foam.js').write_text(
    "/* 항해 물보라 농도. tools/ocean_blender/voyage_foam.py로 다시 만든다. */\n"
    "(function (G) { 'use strict';\n  G.VoyageFoam = " + json.dumps(data, separators=(',', ':')) +
    ";\n})(window.G = window.G || {});\n", encoding='utf8')
bpy.context.scene['설명'] = '선수 물보라와 항적에 쓰는 거품 결의 바탕. Ocean 수평 변위와 foam 속성을 사용한다.'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'bow-foam.blend'))
