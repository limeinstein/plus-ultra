#!/usr/bin/env python3
"""거리 건물 그림마다 문 자리를 찾아 js/data/exteriordoors.js 로 적는다 (python3 tools/exterior_doors.py)

제독이 건물에 들어갈 때 (js/scenes/town.js) 건물 한가운데가 아니라 문 앞에 서고,
문턱 높이까지만 걸어 들어가며 작아진다 — 예전엔 건물 가운데에서 96px 위로 떠올라 벽 속으로 날아가는 것처럼 보였다.

찾는 법: 건물 아래 40%에서 땅부터 위로 길게 이어진 어두운 세로 줄(문·아치 그늘) — 가운데에 가까울수록 더 믿는다.
뚜렷하지 않거나 가운데에서 많이 벗어났으면 가운데로 둔다 (통·그늘을 문으로 잘못 짚지 않게).
G.EXT_DOORS['exteriors/church'] = [cx, foot]  — cx: 문 가운데(그림 너비의 몇 할), foot: 문턱(그림 높이의 몇 할, 위에서부터)"""
import glob, json
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]

# 정면 그림의 돌계단 위 문턱을 직접 맞춘다.
DOOR_OVERRIDES = {
    # 마을의 정면 원화에서 잰 출입구. 모투는 계단 윗단, 성문은 양 기둥 사이의 길이다.
    'exteriors/front/trade@316': [0.511, 0.966],
    'exteriors/front/market@316': [0.492, 0.976],
    'exteriors/front/tavern@316': [0.509, 0.960],
    'exteriors/front/inn@316': [0.494, 0.959],
    'exteriors/front/guild@316': [0.513, 0.963],
    'exteriors/front/church@316': [0.470, 0.943],
    'exteriors/front/gate@316': [0.501, 0.985],
    'exteriors/front/trade@317': [0.497, 0.965],
    'exteriors/front/market@317': [0.500, 0.981],
    'exteriors/front/tavern@317': [0.515, 0.963],
    'exteriors/front/inn@317': [0.494, 0.961],
    'exteriors/front/guild@317': [0.496, 0.969],
    'exteriors/front/church@317': [0.485, 0.969],
    'exteriors/front/gate@317': [0.489, 0.982],
    'exteriors/front/trade@318': [0.502, 0.959],
    'exteriors/front/market@318': [0.505, 0.952],
    'exteriors/front/tavern@318': [0.505, 0.959],
    'exteriors/front/inn@318': [0.500, 0.964],
    'exteriors/front/guild@318': [0.503, 0.962],
    'exteriors/front/church@318': [0.499, 0.967],
    'exteriors/front/gate@318': [0.500, 0.985],
    'exteriors/front/trade@319': [0.499, 0.827],
    'exteriors/front/market@319': [0.503, 0.860],
    'exteriors/front/tavern@319': [0.506, 0.848],
    'exteriors/front/inn@319': [0.499, 0.843],
    'exteriors/front/guild@319': [0.499, 0.843],
    'exteriors/front/church@319': [0.499, 0.862],
    'exteriors/front/gate@319': [0.501, 0.991],
    'exteriors/front/trade@320': [0.512, 0.969],
    'exteriors/front/market@320': [0.502, 0.972],
    'exteriors/front/tavern@320': [0.505, 0.968],
    'exteriors/front/inn@320': [0.497, 0.968],
    'exteriors/front/guild@320': [0.503, 0.966],
    'exteriors/front/church@320': [0.502, 0.969],
    'exteriors/front/gate@320': [0.515, 0.988],
    'exteriors/front/trade@321': [0.505, 0.952],
    'exteriors/front/market@321': [0.511, 0.948],
    'exteriors/front/tavern@321': [0.516, 0.959],
    'exteriors/front/inn@321': [0.499, 0.955],
    'exteriors/front/guild@321': [0.512, 0.958],
    'exteriors/front/church@321': [0.501, 0.946],
    'exteriors/front/gate@321': [0.492, 0.986],
    'exteriors/front/trade@322': [0.501, 0.966],
    'exteriors/front/market@322': [0.502, 0.968],
    'exteriors/front/tavern@322': [0.503, 0.967],
    'exteriors/front/inn@322': [0.492, 0.963],
    'exteriors/front/guild@322': [0.516, 0.969],
    'exteriors/front/church@322': [0.505, 0.973],
    'exteriors/front/gate@322': [0.501, 0.986],
    'exteriors/front/trade@323': [0.530, 0.956],
    'exteriors/front/market@323': [0.493, 0.966],
    'exteriors/front/tavern@323': [0.515, 0.952],
    'exteriors/front/inn@323': [0.493, 0.963],
    'exteriors/front/guild@323': [0.508, 0.956],
    'exteriors/front/church@323': [0.495, 0.964],
    'exteriors/front/gate@323': [0.502, 0.989],
    'exteriors/front/trade@325': [0.505, 0.974],
    'exteriors/front/market@325': [0.500, 0.976],
    'exteriors/front/tavern@325': [0.500, 0.981],
    'exteriors/front/inn@325': [0.496, 0.981],
    'exteriors/front/guild@325': [0.506, 0.978],
    'exteriors/front/church@325': [0.497, 0.972],
    'exteriors/front/gate@325': [0.502, 0.987],
    'exteriors/front/trade@326': [0.509, 0.980],
    'exteriors/front/market@326': [0.499, 0.975],
    'exteriors/front/tavern@326': [0.507, 0.975],
    'exteriors/front/inn@326': [0.493, 0.966],
    'exteriors/front/guild@326': [0.500, 0.977],
    'exteriors/front/church@326': [0.492, 0.978],
    'exteriors/front/gate@326': [0.502, 0.984],
    # 틀링깃 마을 판잣집의 문턱과 성문 통로
    'exteriors/front/trade@324': [0.509, 0.947],
    'exteriors/front/market@324': [0.494, 0.944],
    'exteriors/front/tavern@324': [0.500, 0.950],
    'exteriors/front/inn@324': [0.569, 0.938],
    'exteriors/front/guild@324': [0.395, 0.929],
    'exteriors/front/church@324': [0.500, 0.925],
    'exteriors/front/gate@324': [0.507, 0.992],
    'exteriors/front/colonies/govhall_EN': [0.500, 0.904],
    'exteriors/front/colonies/govhall_FR': [0.493, 0.934],
    'exteriors/front/colonies/govhall_KR': [0.500, 0.882],
    'exteriors/front/colonies/govhall_NL': [0.500, 0.927],
    'exteriors/front/colonies/govhall_OT': [0.495, 0.922],
    'exteriors/front/colonies/govhall_PT': [0.495, 0.920],
    'exteriors/front/colonies/EN_tavern': [0.492, 0.949],
    'exteriors/front/colonies/ES_market': [0.495, 0.902],
    'exteriors/front/colonies/FR_inn': [0.497, 0.920],
    'exteriors/front/colonies/KR_tavern': [0.683, 0.878],
    'exteriors/front/colonies/NL_trade': [0.192, 0.949],
    'exteriors/front/colonies/OT_restaurant': [0.391, 0.933],
    'exteriors/front/colonies/PT_guild': [0.500, 0.956],
    'exteriors/front/colonies/harbor': [0.475, 0.873],
    'exteriors/front/colonies/inn': [0.497, 0.949],
    'exteriors/front/colonies/inspector': [0.411, 0.943],
    'exteriors/front/colonies/trade': [0.371, 0.954],
    'landmarks/skydoor': [0.499, 0.975],
    'exteriors/front/court1580/kr_clinic': [0.5, 0.848],
    'exteriors/front/court1580/kr_east': [0.5, 0.812],
    'exteriors/front/court1580/kr_interpret': [0.5, 0.837],
    'exteriors/front/court1580/kr_market': [0.5, 0.865],
    'exteriors/front/court1580/kr_office': [0.5, 0.842],
    'exteriors/front/court1580/kr_residence': [0.5, 0.847],
    'exteriors/front/court1580/kr_school': [0.5, 0.854],
    'exteriors/front/court1580/kr_temp': [0.5, 0.837],
    'exteriors/front/court1580/kr_throne': [0.5, 0.818],
    'exteriors/front/faith/jeronimos': [0.782, 0.961],
    'exteriors/front/faith/jongmyo': [0.5, 0.824],
    'exteriors/front/faith/krinn': [0.5, 0.757],
    'exteriors/front/faith/krlibrary': [0.5, 0.849],
    'exteriors/front/faith/krschool': [0.5, 0.895],
    'exteriors/front/faith/krtemple': [0.5, 0.827],
    'exteriors/front/korea/church': [0.5, 0.819],
    'exteriors/landmarks/ds_716': [0.5, 0.804],
}

def door(path):
    im = Image.open(path).convert('RGBA'); W, H = im.size
    a = np.asarray(im).astype(float); al = a[:, :, 3] > 128
    ys = np.nonzero(al.any(1))[0]; bottom, top = ys.max(), ys.min(); bh = bottom - top
    lum = a[:, :, :3] @ np.array([0.3, 0.55, 0.15])
    y0 = int(bottom - bh * 0.40)
    med = np.median(lum[al])
    dark = (lum[y0:bottom + 1] < med * 0.62) & al[y0:bottom + 1]
    # 문은 땅에서부터 위로 길게 이어진 어두운 세로 줄 — 통·그늘처럼 낮은 것은 문이 아니다
    run = np.zeros(W)
    for x in range(W):
        colm = dark[:, x]; nz = np.nonzero(colm)[0]
        if not len(nz) or nz.max() < len(colm) - bh * 0.10: continue
        y = nz.max(); n = 0
        while y >= 0 and (colm[y] or (y > 0 and colm[y - 1])): n += 1; y -= 1
        run[x] = n / bh
    k = max(3, W // 50); run = np.convolve(run, np.ones(k) / k, 'same')
    xs = np.arange(W); prior = np.exp(-((xs - W / 2) / (W * 0.22)) ** 2)
    s = run * (0.35 + 0.65 * prior)
    c = int(np.argmax(s)); tall = float(run[c])
    # 문 너비: 그 둘레에서 높이가 절반 넘게 이어지는 데까지 — 그 한가운데 (문설주 그늘이 아니라 문 가운데에 선다)
    l, r = c, c
    while l > 0 and run[l - 1] > tall * 0.5: l -= 1
    while r < W - 1 and run[r + 1] > tall * 0.5: r += 1
    c = (l + r) // 2; cx = c / W
    # 뚜렷하지 않거나(문 높이가 건물의 12% 미만) 가운데에서 많이 벗어나면 가운데 — 잘못 짚어 벽으로 걸어가는 것보다 낫다
    if tall < 0.12 or (abs(cx - 0.5) > 0.12 and tall < 0.2) or abs(cx - 0.5) > 0.2: cx = 0.5; c = W // 2
    l, r = max(0, c - W // 40), min(W - 1, c + W // 40)
    foot = int(np.nonzero(al[:, l:r + 1].any(1))[0].max())
    return [round(cx, 3), round(foot / H, 3)]

def main():
    out = {}
    for p in sorted(glob.glob(str(ROOT / 'images/exteriors/*.webp')) + glob.glob(str(ROOT / 'images/exterior-styles/*/*.webp'))):
        key = str(Path(p).relative_to(ROOT / 'images').with_suffix('')).replace('\\', '/')
        d = door(p)
        if key.split('/')[-1].split('@')[0] == 'gate': d[0] = 0.5   # 성문: 문이 뚫려 하늘이 보여 어둡지 않다 — 가운데
        out[key] = d
    out.update(DOOR_OVERRIDES)
    js = ('/* 거리 건물 그림의 문 자리 — tools/exterior_doors.py 가 만든다 (손으로 고치면 다시 만들 때 사라진다)\n'
          '   [cx 문 가운데 (그림 너비의 몇 할), foot 문턱 (그림 높이의 몇 할)] — js/scenes/town.js */\n'
          'window.G = window.G || {};\nG.EXT_DOORS = ' + json.dumps(out, sort_keys=True, separators=(',', ':')) + ';\n')
    (ROOT / 'js/data/exteriordoors.js').write_text(js, encoding='utf-8')
    print(len(out), 'buildings')

if __name__ == '__main__':
    main()
