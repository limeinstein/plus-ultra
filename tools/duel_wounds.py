"""기존 전투원 그림에서 자세별 가슴 중심을 잰다. 원화는 바꾸지 않는다."""
import json
import sys
import numpy as np
from PIL import Image
from duel_fall_geometry import ROOT, CW, CH, fighter_sheets


def anchors(path):
    with Image.open(path) as im:
        alpha = np.asarray(im.getchannel('A')) > 96
    points = []
    for row in range(4):
        for col in range(6):
            cell = alpha[row*CH:(row+1)*CH, col*CW:(col+1)*CW]
            # 칼과 깃털을 빼고 몸통 두께가 충분한 줄에서 어깨 아래를 찾는다.
            ys = np.where(cell.sum(1) > 23)[0]
            if not len(ys):
                points.extend([165, 140, 278])
                continue
            y = int(ys[0]+(ys[-1]-ys[0])*.34)
            weight = cell[y-18:y+19].sum(0).astype(float)**3
            xs = np.arange(CW)
            weight *= np.exp(-((xs-169)/90)**2)
            x = int(np.average(xs, weights=weight)) if weight.any() else 165
            # 발바닥은 소매 끝이나 투명한 그림자를 빼고 맨 아래 불투명한 줄로 정한다.
            ground = int(np.where(cell.sum(1) >= 8)[0][-1])+1
            points.extend([x, y, ground])
    return points


def guard(path, points):
    # 손을 앞으로 내민 인물은 빈손이 칼로 잘못 잡힌다. 원화에서 직접 확인한 날 위의 점으로 보정한다.
    measured = {
        'soyoung': [(3,38,-150),(3,43,-155),(3,57,-160),(2,65,-170),(2,78,-175),(2,97,-185)],
        'jessica': [(3,42,-139),(3,42,-147),(3,44,-156),(3,46,-168),(2,64,-180),(2,81,-195)],
        'main_admiral': [(3,42,-140),(3,44,-150),(3,50,-160),(3,56,-170),(3,62,-180),(2,69,-195)],
        # 이 두 시트는 첫 칸에서 몸 앞까지 칼날이 올라온다. 뒤쪽 두 칸은 칼을 내려 놓은 자세다.
        'joseon_courier': [(0,68,-155),(0,66,-157),(0,64,-160),(0,59,-165),(0,52,-170),(0,44,-175)],
        'castilla_f': [(0,87,-158),(0,84,-160),(0,78,-165),(0,72,-170),(0,65,-175),(0,58,-180)],
    }
    if path.stem in measured:
        return measured[path.stem]
    with Image.open(path) as im:
        rgba = np.asarray(im.convert('RGBA'))
    groups = [[] for _ in range(6)]
    # 0은 늘어뜨린 자세, 1은 머리 위로 감아 든 자세다. 정면으로 칼을 뻗는 두 자세에서만 고른다.
    for col in (2,3):
        cell = rgba[CH:2*CH,col*CW:(col+1)*CW]
        floor = points[3*(6+col)+2]
        y,x = np.where(cell[:,:,3] > 160)
        if not len(x):
            continue
        steel = cell[y,x,:3]
        metal = (steel.min(1)>95)&(np.ptp(steel,axis=1)<64)
        # 밝은 소매나 앞무릎은 제외한다. 칼은 배경과 맞닿고 손목보다 가늘다.
        thick = np.zeros(len(y))
        for dy in (-9,9):
            thick += cell[np.clip(y+dy,0,CH-1),x,3]>80
        for group, h in zip(groups,range(105,196,18)):
            cost = (x-246)**2+2*(y-floor+h)**2+np.where(metal,0,1300)+800*thick
            cost += np.where(y>floor-115,12000,0)
            j = cost.argmin()
            group.append((cost[j],col,int(x[j])-165,int(y[j])-floor))
    return [min(group)[1:] for group in groups]


def edge(path, points):
    # 칼을 내린 원화는 실제로 낮게 맞힌다. 얼굴과 무릎이 칼과 함께 늘어나지 않도록 접점을 원화에서 찾는다.
    with Image.open(path) as im:
        data = np.asarray(im.convert('RGBA'))
    extra = path.stem.endswith('_atk')
    cells = [(0,3),(1,3),(2,3),(3,1)] if extra else [(0,3),(0,3),(0,4),(0,3)]
    result = []
    for (r,c),target in zip(cells,[149,118,183,152]):
        rgba = data[r*CH:(r+1)*CH,c*CW:(c+1)*CW]
        floor = points[3*((24 if extra else 0)+r*6+c)+2]
        y,x = np.where(rgba[:floor-32,:,3]>145)
        if not len(x):
            result.append(None)
            continue
        rgb = rgba[y,x,:3]
        steel = (rgb.min(1)>93)&(np.ptp(rgb,axis=1)<72)
        score = x - .44*np.abs(y-floor+target)+steel*9
        j = score.argmax()
        result.append([int(x[j]),int(y[j])])
    return result


def swing(path):
    # 중간 칸은 베기·치기에서 머리 위의 칼날, 찌르기에서 가장 앞선 칼끝을 잰다.
    with Image.open(path) as im:
        data = np.asarray(im.convert('RGBA'))
    result = []
    extra = path.stem.endswith('_atk')
    cells = [(0,2),(1,2),(2,2),(3,0)] if extra else [(0,2),(0,1),(0,3),(0,4)]
    for i,(r,c) in enumerate(cells):
        rgba = data[r*CH:(r+1)*CH,c*CW:(c+1)*CW]
        y,x = np.where(rgba[:204,:,3]>130)
        rgb = rgba[y,x,:3]
        steel = (rgb.min(1)>98)&(np.ptp(rgb,axis=1)<64)
        score = (x-y*.91 if i in (0,2) and extra else x) + steel*23
        candidates = score >= score.max()-4
        result.append([round(float(np.median(x[candidates]))),round(float(np.median(y[candidates])))])
    return result


def main():
    rows, guards, tips, levels, edges = [], [], [], [], []
    for path in fighter_sheets():
        points = anchors(path)
        blocks = guard(path,points)
        guards.append('    '+path.stem+': '+json.dumps(blocks[3]))
        levels.append('    '+path.stem+': '+json.dumps(blocks))
        attack = ROOT/'images/duel/fighters_ext'/f'{path.stem}_atk.png'
        tips.append('    '+path.stem+': '+json.dumps(swing(attack if attack.exists() else path)))
        for tag in ('atk','react'):
            other = ROOT/'images/duel/fighters_ext'/f'{path.stem}_{tag}.png'
            if other.exists():
                points.extend(anchors(other))
        rows.append('    '+path.stem+': '+json.dumps(points,separators=(',',':')))
        edges.append('    '+path.stem+': '+json.dumps(edge(attack if attack.exists() else path,points)))
    result = """/* 일기토 시트의 가슴 위치와 발밑. tools/duel_wounds.py로 잰다. */
(function (G) {
  'use strict';
  G.DUEL_CHEST = {
""" + ',\n'.join(rows) + '\n  };\n  G.DUEL_GUARD = {\n'+',\n'.join(guards)+'\n  };\n'
    result += '  G.DUEL_LEVELS = {\n'+',\n'.join(levels)+'\n  };\n'
    result += '  G.DUEL_EDGE = {\n'+',\n'.join(edges)+'\n  };\n'
    result += '  G.DUEL_SWING = {\n'+',\n'.join(tips)+'\n  };\n})(window.G = window.G || {});\n'
    dest = ROOT/'js/data/duelchest.js'
    if '--check' in sys.argv:
        assert result == dest.read_text(encoding='utf-8')
    else:
        dest.write_text(result,encoding='utf-8')
    print('일기토 상처 위치', len(rows), '종')


if __name__ == '__main__':
    main()
