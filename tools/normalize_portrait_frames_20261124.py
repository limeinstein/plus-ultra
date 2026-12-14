"""원화는 보존하고, 모든 얼굴상의 표시 구도를 중세의 연금술사에 맞춘다."""
import argparse
import json
import math
import shutil
import tempfile
import sys
import subprocess
import struct
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
from portrait_asset_layout import STARTER_FRAMING

ROOT = Path(__file__).resolve().parents[1]
LAYOUT = ROOT / 'js/data/portraitlayout.js'

# 같은 인물의 얼굴 원본에 잔머리와 표정이 더 선명하게 남은 여급들.
# 구판 시트의 작은 무릎상은 서서 말할 때 쓰고, 얼굴 칸에는 얼굴 원본을 쓴다.
DETAILED_BUSTS = {'portraits/maids/m_hue', 'portraits/maids/m_bru'}
for region, numbers in {
    'africa': (14, 17, 19, 21, 24),
    'arabia': (13, 14, 16, 18),
    'china': (15, 19, 20, 21, 22, 23, 24, 25, 26, 28, 31, 32, 34, 35, 36),
    'india': (15, 17, 18, 19, 20, 21, 23, 24),
    'japan': (11, 12, 13, 15, 16, 17, 18, 20),
    'native': (9, 12, 13, 15, 18),
    'ottoman': (8, 9, 11),
    'tropic': (7, 9, 10, 11, 12),
    'westeurope': (8, 9, 10, 11, 12, 13, 16, 20, 21, 22, 23, 24, 25, 26, 27, 29, 30, 31, 33, 35),
}.items():
    DETAILED_BUSTS.update(f'maid-styles/{region}/{n}' for n in numbers)


def keep_headwear(frame, alpha, face):
    """관모나 머리 위 장식이 잘리면 가슴 아래 위치를 두고 구도를 넓힌다."""
    x, y, width, height = frame['rect']
    if y <= 0:
        return
    w, h = alpha.size
    fx, _, fw, _ = face['box']
    left = max(0, math.floor((fx - fw * .15) * w))
    right = min(w, math.ceil((fx + fw * 1.15) * w))
    band = np.asarray(alpha.crop((left, 0, right, math.ceil(y * h))))
    rows = np.flatnonzero(np.count_nonzero(band > 40, axis=1) >= math.ceil(fw * w * .08))
    if not rows.size:
        return
    top = int(rows[0]) / h - height * .02
    new_height = y + height - top
    new_width = width * new_height / height
    frame['rect'] = [round(value, 8) for value in [x - (new_width - width) / 2, top, new_width, new_height]]


def set_dialog_bottoms(layouts, files, faces=None):
    """file://에서도 옷자락을 이름표에 맞출 수 있게 원화의 아래 끝을 읽는다."""
    def measure(frame):
        with Image.open(ROOT / 'images' / files[frame['source']]) as im:
            w, h = im.size
            alpha = im.convert('RGBA').getchannel('A')
            source = frame['source']
            if faces and source.endswith('_half') and not frame.get('group'):
                keep_headwear(frame, alpha, faces[source])
            x, y, width, height = frame['rect']
            left, right = max(0, math.floor(x * w)), min(w, math.ceil((x + width) * w))
            top, bottom = max(0, math.floor(y * h)), min(h, math.ceil((y + height) * h))
            if right <= left or bottom <= top:
                return None
            region = alpha.crop((left, top, right, bottom))
            rows = np.flatnonzero(np.count_nonzero(np.asarray(region) > 40, axis=1) >= math.ceil(width * w * .04))
            if rows.size:
                return min(1, round(((top + int(rows[-1]) + 1) / h - y) / height, 6))
            return None

    with ThreadPoolExecutor(max_workers=4) as pool:
        for frame, bottom in zip(layouts.values(), pool.map(measure, layouts.values())):
            if bottom is not None:
                frame['dialogBottom'] = bottom


cli = argparse.ArgumentParser(description=__doc__)
cli.add_argument('--dock-only', action='store_true')
cli.add_argument('--reuse', action='store_true')
cli.add_argument('--model', type=Path, default=ROOT / 'tools/models/face_detection_yunet_2023mar.onnx')
cli.add_argument('--report-dir', type=Path, default=ROOT / 'artifacts/story-art-20261124')
selection = cli.add_mutually_exclusive_group()
selection.add_argument('--keys-file', type=Path)
selection.add_argument('--missing-only', action='store_true', help='표시 구도가 없는 얼굴상만 추가')
args = cli.parse_args()

if args.dock_only:
    manifest = (ROOT / 'images/manifest.js').read_text(encoding='utf-8')
    files = json.loads(manifest.split('G.IMAGE_FILES = ', 1)[1].strip().removesuffix(';'))
    text = LAYOUT.read_text(encoding='utf-8')
    head, rest = text.split('  G.PORTRAIT_LAYOUT = ', 1)
    raw, tail = rest.split(';\n', 1)
    layouts = json.loads(raw)
    set_dialog_bottoms(layouts, files)
    LAYOUT.write_text(head + '  G.PORTRAIT_LAYOUT = ' + json.dumps(layouts, ensure_ascii=False, separators=(',', ':')) + ';\n' + tail, encoding='utf-8', newline='\n')
    print(f'{len(layouts)}개 얼굴상 대화용 아랫단 갱신')
    sys.exit()

import cv2

OUT = args.report_dir.resolve()
OUT.mkdir(parents=True, exist_ok=True)
# 실제 로딩 순서의 마지막 얼굴 좌표(해적섬 보정 포함)와 사용 금지 목록을 읽는다.
subprocess.run(['node', '-e', """
const fs=require('fs');global.window={G:{}};global.G=window.G;
require('./images/manifest.js');require('./js/data/portraitfaces.js');
G.PORTRAIT_BASE_FACES = Object.assign({}, G.PORTRAIT_FACES);
if(fs.existsSync('./js/data/portraitlayout.js'))require('./js/data/portraitlayout.js');
require('./js/data/portraitquality.js');require('./js/data/seafx.js');
require('./js/data/pirate_island_faces.js');
G.PORTRAIT_SOURCE_FRAMES=G.FX.portraitFace.frames;
fs.writeFileSync(process.argv[1], JSON.stringify(G));
""", str(OUT / 'face-input.json')], cwd=ROOT, check=True)
data = json.loads((OUT / 'face-input.json').read_text(encoding='utf-8'))
files, faces = data['IMAGE_FILES'], data['PORTRAIT_FACES']
rejected = data.get('PORTRAIT_REJECTED_HALVES', {})
original_faces = data['PORTRAIT_BASE_FACES']
# 사람용 검출기가 읽지 못하는 오랑우탄은 실제 눈·입 위치를 직접 기록한다.
faces['portraits/history/mowgli_ape'] = {'box': [.4, .28, .25, .32], 'eyes': [.46, .38, .56, .36], 'mouth': [.55, .53]}
changed = set()
if not (args.reuse or args.missing_only):
    changed = {r['key'] for r in json.loads((OUT / 'installed.json').read_text(encoding='utf-8'))}
# 관모의 작은 얼굴 장식을 사람으로 오인했던 좌표는 실제 인물의 큰 얼굴로 다시 읽는다.
refined = {'portraits/pools/sponsors/az/f/01'}
model = Path(tempfile.gettempdir()) / 'plus_ultra_portrait_layout.onnx'
shutil.copyfile(args.model, model)
cv2.setNumThreads(2)
detector = cv2.FaceDetectorYN.create(str(model), '', (640, 640), 0.55, 0.3, 50)
memo, image_meta = {}, {}


def metadata(key):
    """큰 WebP를 전부 풀지 않고 크기와 알파 채널을 확인한다."""
    rel = files[key]
    if rel not in image_meta:
        path = ROOT / 'images' / rel
        with path.open('rb') as f:
            header = f.read(32)
        if header[:4] == b'RIFF' and header[12:16] == b'VP8X':
            wh = (int.from_bytes(header[24:27], 'little') + 1,
                  int.from_bytes(header[27:30], 'little') + 1)
            alpha = bool(header[20] & 16)
        elif header[:4] == b'\x89PNG' and header[25] in (4, 6):
            wh, alpha = struct.unpack('>II', header[16:24]), True
        else:
            with Image.open(path) as im:
                wh, alpha = im.size, 'A' in im.getbands() or 'transparency' in im.info
        image_meta[rel] = (wh, alpha)
    return image_meta[rel]


def detect(key):
    if key in faces and key not in changed:
        return faces[key]
    rel = files.get(key)
    if not rel:
        return None
    if rel in memo:
        result = memo[rel]
    else:
        im = Image.open(ROOT / 'images' / rel).convert('RGBA')
        bg = Image.new('RGBA', im.size, '#888888')
        bg.alpha_composite(im)
        im.thumbnail((640, 640), Image.Resampling.LANCZOS)
        bg.thumbnail((640, 640), Image.Resampling.LANCZOS)
        arr = cv2.cvtColor(np.array(bg.convert('RGB')), cv2.COLOR_RGB2BGR)
        h, w = arr.shape[:2]
        detector.setInputSize((w, h))
        _, detected = detector.detect(arr)
        result = None
        if detected is not None:
            # 큰 손이나 옷의 무늬보다 검출 확신도가 높은 실제 얼굴을 고른다.
            f = max(detected, key=lambda x: float(x[-1]))
            result = {'box': [float(f[0]/w), float(f[1]/h), float(f[2]/w), float(f[3]/h)],
                      'eyes': [float(f[4]/w), float(f[5]/h), float(f[6]/w), float(f[7]/h)],
                      'mouth': [float((f[10]+f[12])/2/w), float((f[11]+f[13])/2/h)]}
        memo[rel] = result
    if result:
        faces[key] = result
    return result


def size(key):
    return metadata(key)[0]


reference = 'portraits/player/ganghui'
ref = detect(reference)
target_y = (ref['eyes'][1] + ref['eyes'][3]) / 2
target_x = (ref['eyes'][0] + ref['eyes'][2] + ref['mouth'][0] * 2) / 4
layouts, missing, fresh, opaque = {}, [], {}, []
keys = [k for k in files if k.startswith(('portraits/', 'maid-styles/')) and not k.endswith('_half')]
all_keys = keys
if args.keys_file or args.missing_only:
    layouts = dict(data.get('PORTRAIT_LAYOUT', {}))
    if args.missing_only:
        keys = [key for key in keys if key not in layouts]
    else:
        selected = set(json.loads(args.keys_file.read_text(encoding='utf-8')))
        assert selected.issubset(keys), '등록되지 않은 얼굴상 키'
        keys = [key for key in keys if key in selected]
for key in refined.intersection(keys):
    faces.pop(key, None)
for i, key in enumerate(keys):
    # 따로 구도를 잡아 포장한 시작 얼굴은 얼굴 선택과 성장 미리보기에서 같은 그림을 쓴다.
    folder, name = key.rsplit('/', 1)
    if name in STARTER_FRAMING and folder in ('portraits/player', 'portraits/player-aged', 'portraits/player-elderly',
                                               'portraits/player-child', 'portraits/player-teen'):
        layouts[key] = {'source': key, 'rect': [0, 0, 1, 1]}
        detect(key)
        continue
    # 이미 투명 원화로 바로잡은 수동 구도는 그 원본을 계속 사용한다.
    old = data.get('PORTRAIT_SOURCE_FRAMES', {}).get(key, {})
    source = old.get('source') if key not in DETAILED_BUSTS and old.get('source') in files else key
    # 짧게 잘린 옛 흉상을 축소하면 아래에 빈 띠가 생긴다. 같은 인물의 무릎상에서
    # 머리~가슴을 잡아 연금술사처럼 옷이 화면 아래까지 이어지게 한다.
    half = key + '_half'
    if key.startswith('portraits/player/'):
        look = key.rsplit('/', 1)[1]
        half = 'characters/player_half' + ('' if look == 'admiral' else '_' + look)
    elif key.startswith(('portraits/player-aged/', 'portraits/player-elderly/')):
        look = key.rsplit('/', 1)[1]
        half = 'characters/player_half' + ('' if look == 'admiral' else '_' + look)
        half += '_elderly' if '/player-elderly/' in key else '_old'
    elif key.startswith('portraits/player-ages-'):
        half = key.replace('portraits/', 'characters/', 1)
    if key != reference and key not in DETAILED_BUSTS and not old.get('source') and half in files and half not in rejected:
        source = half
    face = detect(source)
    if not face and source != key:
        source = key
        face = detect(source)
    if not face and key + '_half' in files and key + '_half' not in rejected:
        source = key + '_half'
        face = detect(source)
    # 원래 얼굴은 투명한데 무릎상의 검은 배경을 가져오는 일이 없게 한다.
    # 같은 인물의 투명 원본만 고르며, 제외된 합성 무릎상은 다시 쓰지 않는다.
    if not metadata(source)[1]:
        candidates = [key, half, key + '_half', old.get('source')]
        transparent = next((candidate for candidate in candidates
                            if candidate in files and candidate not in rejected
                            and metadata(candidate)[1] and detect(candidate)), None)
        if transparent:
            source, face = transparent, detect(transparent)
        else:
            opaque.append(key)
    if face:
        w, h = size(source)
        side = face['box'][3] * h / ref['box'][3]
        cx = (face['eyes'][0] + face['eyes'][2] + face['mouth'][0] * 2) / 4 * w
        cy = (face['eyes'][1] + face['eyes'][3]) / 2 * h
        rect = [(cx - target_x * side) / w, (cy - target_y * side) / h, side / w, side / h]
        layouts[key] = {'source': source, 'rect': [round(x, 8) for x in rect]}
        if key == 'portraits/history/cw_heeren':
            # 열아홉 이사는 한 사람의 초상이 아닌 이사회 원화다. 뒤쪽 이사들의 머리도 남긴다.
            layouts[key] = {'source': source, 'rect': [0, 0, 1, w / h], 'group': True}
    else:
        missing.append(key)
    if i % 200 == 0:
        print(f'{i}/{len(keys)}', flush=True)
for key, value in faces.items():
    if value != original_faces.get(key):
        fresh[key] = value

missing = [key for key in all_keys if key not in layouts]

if opaque:
    raise RuntimeError('같은 인물의 투명 원본이 없는 얼굴상: ' + ', '.join(opaque))

set_dialog_bottoms({key: layouts[key] for key in keys if key in layouts}, files, faces)
text = '/* 얼굴상 표시 영역. 원본 PNG·WebP는 바꾸지 않는다. */\n(function (G) {\n  \'use strict\';\n'
text += '  Object.assign(G.PORTRAIT_FACES, ' + json.dumps(fresh, ensure_ascii=False, separators=(',', ':')) + ');\n'
text += '  G.PORTRAIT_LAYOUT = ' + json.dumps(layouts, ensure_ascii=False, separators=(',', ':')) + ';\n'
text += '})(window.G = window.G || {});\n'
LAYOUT.write_text(text, encoding='utf-8')
(OUT / 'portrait-layout.json').write_text(json.dumps({'reference': ref, 'count': len(layouts), 'missing': missing, 'opaque': opaque}, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps({'count': len(layouts), 'missing': len(missing), 'opaque': len(opaque)}, ensure_ascii=False), flush=True)
