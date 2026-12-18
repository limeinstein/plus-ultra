"""블렌더 4.5에서 일기토 동작을 만들고 옆에서 본 발·골반·칼끝의 궤적을 게임에 넘긴다."""
import json
import math
from pathlib import Path

import bpy
from mathutils import Vector as V

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "art_sources" / "duel-20261219"
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 30
scene.render.resolution_x, scene.render.resolution_y = 960, 540
scene.render.resolution_percentage = 100
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.color_type = 'MATERIAL'
scene.display.shading.show_cavity = True
scene.display.shading.show_shadows = True

# 겨눔 각도, 베기 시점의 칼자루 높이, 칼끝 각도, 보폭, 칼을 받아내는 각도, 몸의 회전, 양손
schools = {
    'eu': (18, 1.43, 8, .49, 63, .18, False),
    'kr': (37, 1.63, 2, .37, 116, -.28, True),
    'jp': (9, 1.74, -17, .44, 131, .12, True),
    'cn': (49, 1.22, 21, .34, 42, -.52, False),
    'is': (-12, 1.57, -8, .46, 97, .64, False),
    'in': (70, 1.66, -25, .29, 147, .44, False),
    'se': (-25, 1.12, 29, .41, 53, -.35, False),
    'af': (82, 1.59, -32, .32, 78, .36, False),
    'am': (57, 1.71, 15, .39, 101, -.19, True)
}
names = {'slash':'베기','thrust':'찌르기','bash':'치기','rise':'올려베기','guard':'막기','parry':'받아넘기기',
         'rebound':'튕겨남','retreat':'뒷걸음','lure':'유인','parley':'설득','draw':'꺼내기','toss':'던지기',
         'shoot':'사격','roar':'호통','tired':'숨 고르기'}
attack = list(names)[:4]
bones = {}
for key, color in [('옷', (.075,.16,.29)), ('띠', (.65,.26,.07)), ('장화', (.05,.035,.04)), ('살', (.69,.43,.28)), ('강철',(.7,.82,.9))]:
    mat = bpy.data.materials.new(key)
    mat.diffuse_color = (*color,1)


def rod(name, a, b, width, material):
    if name not in bones:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10)
        obj = bones[name] = bpy.context.object
        obj.name = name
        obj.data.materials.append(bpy.data.materials[material])
        obj.rotation_mode = 'QUATERNION'
    obj = bones[name]
    obj.location = (a+b)*.5
    q = (b-a).to_track_quat('Z','Y')
    if q.dot(obj.rotation_quaternion) < 0:
        q.negate()
    obj.rotation_quaternion = q
    obj.scale = (width,width,(b-a).length*.5 + width*.4)
    for prop in ('location','rotation_quaternion','scale'):
        obj.keyframe_insert(data_path=prop, frame=frame)


def joint(a, b, pole, length):
    d = b-a
    ortho = pole - pole.project(d)
    return (a+b)*.5 + ortho.normalized()*max(0, length**2-d.length_squared*.25)**.5


def ease(t):
    t = min(1, max(0,t))
    return t*t*(3-2*t)


def run(k, t, spec, woman, manner):
    guard, high, end, stride, block, turn, pair = spec
    x, z, angle, lean, sink, step, lift = .33, 1.15, guard, .055, 0, 0, 0
    w = math.sin(math.pi*t)**2
    if k in attack:
        # 0~4칸 준비, 4~8칸 가속, 8칸 접촉, 10칸까지 끝 자세 유지, 뒷발로 무게 회수
        wind = ease(t*4)
        cut = ease((t-.25)*4)**(1.35+turn*.6)
        hold = 1-ease((t-.625)/.375)
        prep, hit = (wind-cut)*hold, cut*hold
        top, tip, wrist, reach = {
            'slash':(115+turn*60, end, high, 1.22),
            'thrust':(guard*.28, end*.19, .95, 1.20),
            'bash':(154+turn*22, end-26, 1.84, 1.32),
            'rise':(-63+turn*34, 47+end*.6, .71, 1.14)
        }[k]
        angle += (top-guard)*prep+(tip-guard)*hit
        x += -.32*prep + .38*hit
        z += (wrist-z)*prep + (reach-z)*hit
        lean += -.09*prep + .22*hit
        sink = (.04+abs(turn)*.06)*wind*hold+.055*hit
        step = stride*ease((t-.18)/.32)*hold
        lift = .075*math.sin(math.pi*step/stride)
    elif k == 'walk':
        # 몸의 중심을 먼저 보내고 뒤꿈치를 끌어온다. 양발이 한 번씩 닿으면 한 주기다.
        angle += 11*math.sin(math.tau*t)
        lean += .04*math.sin(math.tau*t+.4)
        sink = .04-.036*math.cos(2*math.tau*t)
        x += .1*math.sin(math.tau*t)
        z += .045*math.cos(math.tau*t)
    elif k == 'tired':
        sink = .075+.04*w
        lean = .22+.1*w
        z, angle = .91-.08*w, -28-15*w
    else:
        # 목표 손목·방향과 디딤은 기술마다 독립. 뒤로 물러날 때 뒷발이 먼저 나간다.
        if k == 'retreat':
            w = ease(t)
        tx, tz, ta, dl, dy, ds = {
            'guard':(.39,1.28,block,-.06,.06,0), 'parry':(.54,1.35,block+25,.04,.09,.14),
            'rebound':(.18,1.48,145,-.22,.08,-.17), 'retreat':(.47,1.24,guard*.4,-.05,.06,-stride),
            'lure':(.17,.88,guard-56,-.12,.09,-.24), 'parley':(.22,.89,-48,-.04,.02,.12),
            'draw':(-.04,.93,154,.05,.08,0), 'toss':(.72,1.36,8,.19,.1,.24),
            'shoot':(.69,1.31,0,-.06,.05,.1), 'roar':(.15,1.83,136,-.13,.01,.15)
        }[k]
        x += (tx-x)*w
        z += (tz-z)*w
        angle += (ta-angle)*w
        step, lean, sink = ds*w, lean+dl*w, dy*w
        lift = abs(ds)*.18*math.sin(math.pi*w)
    side_step = 0
    if woman:
        if k in attack:
            # 첫 반걸음에서 어깨를 열고, 앞발을 축으로 돌아 칼을 감아 들인다.
            gather = math.sin(math.pi*min(t*2,1))**2
            spiral = math.sin(math.pi*max(0,t*2-1))**2
            step += .17*gather - .08*spiral
            lift += .046*gather
            lean += -.085*gather + .045*spiral
            angle += (-38 if k != 'rise' else 21)*gather + (56 if k!='thrust' else 26)*spiral
            z += .13*spiral-.08*gather
            side_step = -.14*math.sin(math.pi*t)**2
            turn += .64*gather-.52*spiral
        elif k in ('guard','parry','retreat'):
            step -= .29*w
            lean -= .09*w
            side_step = .23*w
            sink += .044*w
            angle -= 38*w
            turn -= .82*w
        elif k == 'walk':
            side_step = .048*math.sin(t*math.tau)
    # 같은 지역 안에서도 칼의 궤적과 체중 이동이 다르다. 타점은 8번 칸으로 통일한다.
    if manner:
        quick = manner == 'quick'
        if k in attack:
            # 짧은 수는 앞발과 손이 먼저 나간다. 큰 수는 뒤에 실었다가 어깨를 돌려 깊게 밟는다.
            lead = math.sin(math.pi*min(t*2,1))**2
            finish = math.sin(math.pi*max(0,t*2-1))**2
            rate = .62 if quick else 1.7
            stroke = ease((t-.25)*4)**rate*hold
            angle += ((-32 if quick else 23) * (1 if k!='rise' else -1))*lead
            angle += (tip-top)*(stroke-hit)*.65 + (14 if quick else -31)*finish
            x += (.20 if quick else -.075)*lead + .17*(stroke-hit)
            z += (-.14 if quick else .082)*lead + (.09 if quick else -.15)*finish
            turn += (-.32 if quick else .48)*(lead+finish)
            step += (.14 if quick else -.10)*lead + (-.082 if quick else .09)*finish
            lean += (.065 if quick else -.055)*lead + (-.05 if quick else .063)*finish
            sink += (-.017 if quick else .044)*w
            lift += (.019 if quick else .035)*lead
        elif k in ('guard','parry','retreat'):
            # 짧은 수는 비켜 흘리고, 큰 수는 들어오는 칼을 앞으로 밟으며 떠받친다.
            step += (-.16 if quick else .09)*w
            lean += (-.071 if quick else .05)*w
            sink += (.014 if quick else .048)*w
            angle += (-24 if quick else 21)*w
            z += (-.09 if quick else .14)*w
            turn += (.41 if quick else -.23)*w
        else:
            step += (.115 if quick else -.10)*w
            lean += (.066 if quick else -.043)*w
            z += (.12 if quick else -.09)*w
            angle += (28 if quick else -21)*w
            turn += (.38 if quick else -.29)*w
    weight = .58*step
    hip = V((weight,side_step,.86-sink))
    neck = hip+V((lean,0,math.sqrt(.61**2-lean**2)))
    head = neck+V((lean*.35,0,.15))
    rod('몸통',hip,neck,.183,'옷')
    rod('허리',hip,hip+V((0,0,.06)),.19,'띠')
    rod('머리',head-V((0,0,.1)),head+V((0,0,.11)),.115,'살')
    rod('코',head+V((.08,0,0)),head+V((.14,0,-.035)),.025,'살')
    a = math.radians(angle)
    yaw = turn*math.sin(math.pi*t)
    axis = V((math.cos(a)*math.cos(yaw),math.cos(a)*math.sin(yaw),math.sin(a)))
    grip = V((weight+x,side_step+(-.12 if pair else -.21),z-sink*.5))
    front = V((.27+max(0,step),-.12,.085+(lift if step>0 else 0)))
    rear = V((-.27+min(0,step),.12,.085+(lift if step<0 else 0)))
    if woman:
        front.y += side_step*1.4
        rear.y += side_step*.6
        if k == 'walk':
            for foot,sign in ((front,1),(rear,-1)):
                foot.x = sign*.265*math.cos(math.tau*t)
                foot.z += .095*max(0,-sign*math.sin(math.tau*t))**2
        else:
            front.x -= .086
            rear.x += .086
    for side, label, foot in [(1,'앞',front),(-1,'뒤',rear)]:
        leg = hip+V((0,-side*.11,0))
        knee = joint(leg,foot,V((1,-side*.25,0)),.45)
        rod(label+'허벅지',leg,knee,.105,'옷')
        rod(label+'정강이',knee,foot,.078,'장화')
        rod(label+'발',foot-V((.055,0,.02)),foot+V((.17,0,-.04)),.058,'장화')
        sh = neck+V((side*(.09+yaw*.12),-side*.175,-.07))
        if side == 1:
            grip = sh+(grip-sh).normalized()*min(.665,(grip-sh).length)
            hand = grip
        elif pair:
            hand = grip-axis*.14
        else:
            hand = hip+V((-.24-weight,.25,.21+lean))
            if woman:
                hand += V((-.065*w,.18*w,.21*w))
            if k == 'parley':
                hand = hand.lerp(neck+V((.5,.22,-.09)),w)
        elbow = joint(sh,hand,V((-.5,-side*.55,-1)),.345)
        rod(label+'팔',sh,elbow,.075,'옷')
        rod(label+'팔뚝',elbow,hand,.057,'장화')
        rod(label+'손',hand-axis*.035,hand+axis*.035,.056,'살')
    tip = grip+axis*.93
    rod('손잡이',grip-axis*.23,grip+axis*.07,.024,'띠')
    rod('칼날',grip+axis*.07,tip,.021,'강철')
    cross = V((-axis.z,0,axis.x)).normalized()*.1
    rod('코등이',grip+axis*.07-cross,grip+axis*.07+cross,.017,'띠')


frame = 1
clips = []
female = {k:names[k] for k in attack+['guard','parry','retreat']}
female['walk'] = '모아딛기'
variation = {k:names[k] for k in attack+['guard','parry','retreat','lure','parley']}
sets = [(r, spec, False, '') for r,spec in schools.items()]+[(r+'_f',spec,True,'') for r,spec in schools.items()]
for manner in ('quick','heavy'):
    for r,spec in schools.items():
        for woman in (False,True):
            sets.append((r+'_'+manner+('_f' if woman else ''),spec,woman,manner))
for region, spec, woman, manner in sets:
    for key, label in (variation if manner else female if woman else names).items():
        scene.timeline_markers.new(region+' · '+label,frame=frame)
        clips.append((region,key,frame))
        for j in range(17):
            run(key,j/16,spec,woman,manner)
            frame += 1
scene.frame_end = frame-1
bpy.ops.object.camera_add(location=(.25,-7,1.2),rotation=(math.pi/2,0,0))
scene.camera = bpy.context.object
scene.camera.data.type = 'ORTHO'
scene.camera.data.ortho_scale = 5.4
bpy.ops.mesh.primitive_plane_add(size=10)
scene.frame_set(1)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'검술.blend'),compress=True)

# 실제 변환을 읽는다. 골반 전진·낮춤, 발 들기, 몸 기울기, 검 끝의 앞뒤·높이(센티미터).
data = {}
for region, key, start in clips:
    row = []
    for j in range(17):
        scene.frame_set(start+j)
        h = bones['허리'].matrix_world.translation
        torso = bones['몸통'].matrix_world.translation
        lift = max(bones[side+'발'].matrix_world.translation.z for side in ('앞','뒤'))-.055
        tip = bones['칼날'].matrix_world @ V((0,0,1))
        values = (h.x,.89-h.z,lift,2*(torso.x-h.x)-.055,tip.x,tip.z)
        if region.endswith('_f'):
            values += (h.y,)
        row.append([round(v*100) for v in values])
    data.setdefault(region,{})[key] = row
target = ROOT/'js/data/duelpaths.js'
target.write_text('/* 블렌더에서 뽑은 일기토 동작. tools/duel_blender/motions.py로 만든다. */\n'
                  "(function (G) {\n  'use strict';\n  G.DUEL_PATHS = {\n"+
                  ',\n'.join('    '+k+': '+json.dumps(v,separators=(',',':')) for k,v in data.items())+
                  '\n  };\n})(window.G = window.G || {});\n',encoding='utf-8')
print('검술 동작',len(clips),'총 칸',scene.frame_end)
