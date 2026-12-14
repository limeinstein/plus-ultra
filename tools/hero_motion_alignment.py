"""제독 거리 시트의 알파를 읽어 발밑과 몸통의 그리기 위치를 기록한다. 원본 그림은 바꾸지 않는다."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'js/data/heromotion.js'
ART = ROOT / 'images/characters'
GRIDS = {'stride_walk': (8, 1), 'stride_run': (8, 1), 'walk': (7, 7),
         'run': (7, 7), 'back': (7, 7), 'idle': (6, 6)}
GROUND_PAD = 5


def measure(cell, planted):
    h, w = cell.shape
    y, x = np.nonzero(cell >= 48)
    if not len(y):
        raise ValueError('빈 칸')
    bottom = int(y.max()) + 1
    height = bottom - int(y.min())
    # 양발을 붙인 위치가 기준이다. 인사·기지개에서 상체가 기우는 동작은 그대로 둔다.
    if planted:
        shoes = x[y >= bottom - 16]
        center = (int(shoes.min()) + int(shoes.max()) + 1 - w) / 2
    else:
        # 모자, 길게 뻗은 다리, 등 뒤로 날리는 옷자락이 중심을 끌어가지 않게 한다.
        level = (y - y.min()) / height
        def band(lo, hi):
            return np.median(x[(level >= lo) & (level < hi)]) + .5 - w / 2
        center = .30 * band(.20, .38) + .50 * band(.35, .56) + .20 * band(.53, .68)
    return round(float(center)), h - bottom, height, int(x.min()), int(x.max()) + 1


def read(name, kind):
    cols, rows = GRIDS[kind]
    with Image.open(ART / name / 'motion' / (kind + '.webp')) as image:
        width, height = image.size
        assert width % cols == height % rows == 0, (name, kind)
        w, h = width // cols, height // rows
        alpha = np.asarray(image.getchannel('A'))
    cells = []
    for i in range(cols * rows):
        x, y = i % cols * w, i // cols * h
        cell = alpha[y:y+h, x:x+w]
        cells.append(measure(cell, kind == 'idle' or (kind == 'walk' and i == 0)))
    return w, h, cells


def align(item):
    name, cfg = item
    sheets = {kind: read(name, kind) for kind in GRIDS}
    # 뛰어오를 때 무릎을 접은 만큼 발이 더 올라간다. 칸별로 키를 늘려 보정하지 않는다.
    run = sheets['stride_run'][2]
    lifts = cfg['loops']['run']['lift']
    for i in (3, 7):
        lifts[i] = max(lifts[i], 278 - run[i][2])
    result = {}
    side, top, jump, drift = 0, 0, 0, 0
    for kind, (w, h, cells) in sheets.items():
        offsets = []
        for i, (center, gap, height, left, right) in enumerate(cells):
            lift = lifts[i * len(lifts) // len(cells)] if kind in ('run', 'stride_run') else 0
            dx, dy = -center, gap - GROUND_PAD - lift
            offsets.extend((dx, dy))
            side = max(side, right + dx - w//2, w//2 - left - dx)
            top = max(top, height + lift + GROUND_PAD)
            jump = max(jump, abs(dy))
            drift = max(drift, abs(dx))
        result[kind] = {'w': w, 'h': h, 'xy': offsets}
    cfg['align'] = result
    return name, side, top, jump, drift


def check_duel(name):
    fighter = 'main_admiral' if name == 'admiral' else name
    for folder, suffix in [('fighters', ''), ('fighters_ext', '_atk'), ('fighters_ext', '_react')]:
        base = ROOT / 'images/duel' / folder / (fighter + suffix)
        with Image.open(base.with_suffix('.png')) as image:
            assert image.size == (2592, 1216), (base, image.size)
            a = np.asarray(image.getchannel('A')).reshape(4, 304, 6, 432)
            # 기본 시트는 js/data/duelart.js의 동작별 사용 칸만 확인한다.
            counts = (6, 6, 6, 6) if suffix else (6, 4, 3, 6)
            for row, n in enumerate(counts):
                assert np.all((a[row, :, :n, :] >= 48).sum(axis=(0, 2)) > 100), (base, row)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true', help='검사 후 js/data/heromotion.js에 반영')
    parser.add_argument('--duel', action='store_true', help='결투 3종의 칸 크기와 빈 그림도 검사')
    args = parser.parse_args()
    source = DATA.read_text(encoding='utf-8')
    header, body = source.split('G.HERO_MOTION = ')
    data = json.loads(body.strip().removesuffix(';'))
    if 'run' not in data['arslan']['loops']:
        data['arslan'].update(runStart=0, runCycles=1)
        data['arslan']['loops']['run'] = deepcopy(data['admiral']['loops']['run'])
    with ThreadPoolExecutor(4) as pool:
        spans = list(pool.map(align, data.items()))
        if args.duel:
            list(pool.map(check_duel, data))
            print('결투', len(data)*3, '장 검사 통과')
    print('거리', len(data)*len(GRIDS), '장', len(data)*sum(c*r for c, r in GRIDS.values()), '칸')
    for i, key in enumerate(['반폭', '높이', '발 보정', '중심 보정'], 1):
        peak = max(spans, key=lambda row: row[i])
        print(key, peak[0], peak[i])
    updated = header + 'G.HERO_MOTION = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
    if args.write:
        DATA.write_bytes(updated.encode('utf-8'))
    elif updated != source:
        raise SystemExit('위치 자료와 그림이 다릅니다. 원본을 확인하고 --write로 다시 계산하세요.')


if __name__ == '__main__':
    main()
