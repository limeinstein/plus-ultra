"""세계 원본에서 바다로 분류된 카스피 해의 닫힌 호안선을 보존한다."""
import base64
import json
import re
import sys
import zlib
from pathlib import Path

import numpy as np
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]


def original_land(height, width):
    world = (ROOT / 'js/data/world_data.js').read_text(encoding='utf-8')
    blob = re.search(r'land:\s*"([A-Za-z0-9+/=]+)"', world).group(1)
    return np.unpackbits(np.frombuffer(zlib.decompress(base64.b64decode(blob)), np.uint8),
                         bitorder='little').reshape(height, width)


def caspian(land):
    height, width = land.shape
    x0, x1 = [int((lo + 180) * width / 360) for lo in (44, 56)]
    y0, y1 = [int((90 - la) * height / 180) for la in (49, 36)]
    region = np.s_[y0:y1, x0:x1]
    groups, _ = ndimage.label(land[region] == 0)
    seed = groups[int((90 - 42) * height / 180) - y0, int((180 + 50.5) * width / 360) - x0]
    mask = groups == seed
    if not seed or mask[0].any() or mask[-1].any() or mask[:, 0].any() or mask[:, -1].any():
        raise ValueError("카스피 해 물가가 원래 지도 안에서 닫혀 있어야 합니다.")
    ys, xs = np.nonzero(mask)
    box = [(x0 + xs.min()) * 360 / width - 180, 90 - (y0 + ys.max() + 1) * 180 / height,
           (x0 + xs.max() + 1) * 360 / width - 180, 90 - (y0 + ys.min()) * 180 / height]
    return region, mask, {'name': 'Caspian Sea', 'box': box}


def update_generated(check):
    dst = ROOT / 'js/data/terrain_detail.js'
    text = dst.read_text(encoding='utf-8')
    start = text.index('G.TERRAIN_DETAIL=') + len('G.TERRAIN_DETAIL=')
    end = text.index(';}', start)
    data = json.loads(text[start:end])
    height, width = data['H'], data['W']

    def bits(blob):
        return np.unpackbits(np.frombuffer(zlib.decompress(base64.b64decode(blob)), np.uint8),
                             bitorder='little').reshape(height, width)

    def pack(values):
        return base64.b64encode(zlib.compress(values.tobytes(), 9)).decode()

    region, mask, info = caspian(original_land(height, width))
    land = bits(data['land'])
    texture = np.frombuffer(zlib.decompress(base64.b64decode(data['tex'])), np.uint8).reshape(height, width, 4).copy()
    local = texture[region][:, :, 3]
    if not land[region][mask].any() and np.all(local[mask] > 128) and info in data['lakes']:
        print(f'카스피 해 원본 물가 {mask.sum()}칸 일치')
        return
    if check:
        raise SystemExit('생성된 세계 지도에 원본 카스피 해 물가가 없습니다.')
    land[region][mask] = 0
    lakes = (local > 128) | mask
    signed = ndimage.distance_transform_edt(lakes) - ndimage.distance_transform_edt(~lakes)
    # 기존 호수나 다른 해안의 경계값은 건드리지 않는다. 8칸보다 먼 거리값은 0이다.
    affected = ndimage.distance_transform_edt(~mask) <= 8
    local[affected] = np.uint8(np.clip(np.rint(128 + signed[affected] * 16), 0, 255))
    data['tex'] = pack(texture)
    data['land'] = pack(np.packbits(land.ravel(), bitorder='little'))
    if info not in data['lakes']:
        data['lakes'].append(info)
    body = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    tmp = dst.with_suffix('.caspian.tmp')
    tmp.write_text(text[:start] + body + text[end:], encoding='utf-8')
    tmp.replace(dst)
    print(f'카스피 해 원본 {mask.sum()}칸 복원. 물가 범위 {info["box"]}')


if __name__ == '__main__':
    update_generated('--check' in sys.argv)
