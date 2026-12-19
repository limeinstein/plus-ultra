#!/usr/bin/env python3
"""images 폴더를 훑어서 images/manifest.js 를 다시 만들고, 파일 이름이 게임 데이터와 맞는지 확인합니다.

사용법 (WebGame 폴더에서):
    python tools/images.py            # manifest.js 다시 만들기 + 점검 결과 출력
    python tools/images.py --list     # 쓸 수 있는 파일 이름을 모두 출력

파일 이름 규칙은 images/README.md 와 catalog.html(게임 도감)에 정리되어 있습니다.
"""
import json, os, re, sys, unicodedata

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
IMG = os.path.join(ROOT, 'images')
EXTS = ('.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif')
TIMES = ('golden', 'dusk')
DISC_CATS = ['geo', 'nature', 'ruin', 'treasure', 'creature', 'people', 'trade']

# 기존 원본을 보존하면서 검증된 교체본을 게임의 기존 키로 사용한다.
# scan() 뒤에 적용해야 manifest 재생성·웹 빌드에서도 연결이 되돌아가지 않는다.
PREFERRED_FILES = {
    # 황태자는 동료가 된 뒤에도 궁에서 만난 때와 같은 얼굴과 무릎상을 쓴다.
    'portraits/mates/az_chimal': 'portraits/history/chimalpopoca.webp',
    'portraits/mates/az_chimal_half': 'portraits/history/chimalpopoca_half.webp',
    'interiors/einstein': 'interiors/landmarks/skydoor.webp',
    'items/einstein_violin': 'items/violin.webp',
    # 누에바 에스파냐에서 산 아이 구두도 같은 붉은 가죽 구두 원화를 쓴다.
    'items/redshoes_am': 'items/redshoes.webp',
    # Claude 작업본의 함포 ID도 이관본과 같은 불랑기포·대통 원화를 쓴다.
    'items/naval_gun_bullanggi': 'items/naval_gun_bulrangi.webp',
    'items/naval_gun_ozutsu': 'items/naval_gun_oozutsu.webp',
    'ui/wanted/board': 'ui/wanted/board-20261121.png',
    'ui/wanted/parchment': 'ui/wanted/parchment-20261121.png',
    'portraits/rivals/진주 눈물 소교': 'portraits/rivals/ref39049-39045/진주 눈물 소교.webp',
    'portraits/rivals/진주 눈물 소교_half': 'portraits/rivals/ref39049-39045/진주 눈물 소교_half.webp',
    'portraits/rivals/안개섬 모이라': 'portraits/rivals/ref39049-39045/안개섬 모이라.webp',
    'portraits/rivals/안개섬 모이라_half': 'portraits/rivals/ref39049-39045/안개섬 모이라_half.webp',
    'portraits/rivals/파랑새 깃발의 라야 알리': 'portraits/rivals/파랑새 깃발의 라야 알리_ref20261107.webp',
    'portraits/rivals/파랑새 깃발의 라야 알리_half': 'portraits/rivals/파랑새 깃발의 라야 알리_ref20261107_half.webp',
    'portraits/rivals/해골 깃발의 마리 르노': 'portraits/rivals/해골 깃발의 마리 르노_ref20261107.webp',
    'portraits/rivals/해골 깃발의 마리 르노_half': 'portraits/rivals/해골 깃발의 마리 르노_ref20261107_half.webp',
    'portraits/rivals/모래톱의 아이샤 레이스': 'portraits/rivals/모래톱의 아이샤 레이스_ref20261107.webp',
    'portraits/rivals/모래톱의 아이샤 레이스_half': 'portraits/rivals/모래톱의 아이샤 레이스_ref20261107_half.webp',
    'portraits/rivals/탑성의 여주인 브리지드 버크': 'portraits/rivals/탑성의 여주인 브리지드 버크_corsair20261107.webp',
    'portraits/rivals/탑성의 여주인 브리지드 버크_half': 'portraits/rivals/탑성의 여주인 브리지드 버크_corsair20261107_half.webp',
    'portraits/mates/dl_cuiyan': 'portraits/mates/dl_cuiyan_ref20261106.webp',
    'portraits/mates/dl_cuiyan_half': 'portraits/mates/dl_cuiyan_ref20261106_half.webp',
    'portraits/mates/dl_wangwei': 'portraits/mates/dl_wangwei_ref20261106.webp',
    'portraits/mates/dl_wangwei_half': 'portraits/mates/dl_wangwei_ref20261106_half.webp',
    'portraits/mates/dl_xiaoman': 'portraits/mates/dl_xiaoman_ref20261106.webp',
    'portraits/mates/dl_xiaoman_half': 'portraits/mates/dl_xiaoman_ref20261106_half.webp',
    'portraits/mates/nc_ines': 'portraits/mates/nc_ines_ref20261106.webp',
    'portraits/mates/nc_ines_half': 'portraits/mates/nc_ines_ref20261106_half.webp',
    'portraits/mates/nc_okran': 'portraits/mates/nc_okran_ref20261106.webp',
    'portraits/mates/nc_okran_half': 'portraits/mates/nc_okran_ref20261106_half.webp',
}

# 미국 대학·연구소·분필 바위는 기존 발견 키로 새 거리·지도 그림을 읽는다.
for site in ('harvard', 'columbia', 'upenn', 'brown', 'mit'):
    PREFERRED_FILES[f'landmarks/{site}'] = f'exteriors/landmarks/{site}.webp'
for site in ('yale', 'princeton', 'dartmouth', 'cornell', 'stanford', 'jhu', 'westorange', 'monumentrocks'):
    PREFERRED_FILES[f'map-discoveries/completion/{site}'] = f'map-discoveries/completion/america-20261212/{site}.webp'

# 같은 잉카 인물이 사건·궁정·옛 동료 명부에서도 한 쌍의 초상을 쓴다.
INCA_PORTRAITS = {
    'history/curaocllo': ('mates/h_curaocllo',),
    'mates/h_rumi': ('history/rumi', 'mates/h_ruminahui'),
    'history/huascar': ('sponsors/regional/in_inca_huascar',),
    'history/quizquiz': ('mates/h_quizquiz',),
}
for source, aliases in INCA_PORTRAITS.items():
    for alias in aliases:
        for suffix in ('', '_half'):
            PREFERRED_FILES['portraits/' + alias + suffix] = 'portraits/' + source + suffix + '.webp'

# 데위와 참고 사진 다섯 장으로 그린 여해적의 게임 표시본.
PREFERRED_FILES.update({
    f'portraits/rivals/금빛 날개 데위{suffix}': f'portraits/rivals/four-20261110/금빛 날개 데위{suffix}.webp'
    for suffix in ('', '_half')
})
PREFERRED_FILES.update({
    f'portraits/rivals/{name}{suffix}': f'portraits/rivals/ref38073-37560/{name}{suffix}.webp'
    for name in ('붉은 손톱 카테리나', '아홉 꼬리 홍련', '인어 귀걸이 마리솔', '흑십자의 파올라', '뱀 비늘 쁘라파이')
    for suffix in ('', '_half')
})

# 드레이크·콜럼버스 그림 요청(2026-11-08): 신대륙의 기존 원화는 남긴다.
PREFERRED_FILES.update({
    'legend-events/' + scene: 'legend-events/' + scene + '_v20261108.webp'
    for scene in ('dc_lima', 'dc_john')
})
PREFERRED_FILES.update({
    'portraits/history/' + person + suffix: 'portraits/history/' + person + '_v20261108' + suffix + '.webp'
    for person in ('nw_mendoza', 'nw_ovando', 'nw_montesinos', 'nw_lascasas', 'nw_enriquillo', 'nw_cacique')
    for suffix in ('', '_half')
})
PREFERRED_FILES.update({
    'legend-events/' + scene: 'legend-events/' + scene + '_v20261108.webp'
    for scene in ('nw_santafe', 'nw_mutiny', 'nw_guanahani', 'nw_egg', 'nw_encomienda', 'nw_sermon', 'nw_pox')
})

# 일곱 해적섬 여급의 참고 얼굴·화려한 의상 수정본. 원본 파일과 논리 키는 보존한다.
for pirate_maid_zone in ('med', 'atl', 'north', 'amer', 'ind', 'sea', 'east'):
    pirate_maid_key = 'portraits/npc/pirate-islands/' + pirate_maid_zone + '/servant'
    for pirate_maid_suffix in ('', '_half'):
        PREFERRED_FILES[pirate_maid_key + pirate_maid_suffix] = pirate_maid_key + '_ref20261107_v1' + pirate_maid_suffix + '.webp'


# 얼굴·무릎상 짝 교정(2026-11-10). 검증한 두 파일을 목록 재생성에서도 함께 쓴다.
portrait_pair_overrides = os.path.join(TOOLS, 'portrait_pair_overrides_20261110.json')
if os.path.isfile(portrait_pair_overrides):
    with open(portrait_pair_overrides, encoding='utf-8') as portrait_pair_file:
        PREFERRED_FILES.update(json.load(portrait_pair_file))

# 누락 사건 원화(2026-11-10)의 버전 연결. 목록 재생성·웹 빌드에서도 유지한다.
event_art_overrides = os.path.join(TOOLS, 'missing_event_art_20261110', 'asset-overrides.json')
if os.path.isfile(event_art_overrides):
    with open(event_art_overrides, encoding='utf-8') as event_art_file:
        PREFERRED_FILES.update(json.load(event_art_file))


# 발견물 중복 파일을 한 경로로 모아도 옛 저장·도감 키는 유지한다.
discovery_asset_overrides = os.path.join(TOOLS, 'discovery_category_20261126', 'asset-overrides.json')
if os.path.isfile(discovery_asset_overrides):
    with open(discovery_asset_overrides, encoding='utf-8') as discovery_asset_file:
        PREFERRED_FILES.update(json.load(discovery_asset_file))

# 기존 네 발견의 기록 원본은 보존하고, 현장과 도감은 새 인양 장면을 사용한다.
for wreck_id in ('santamaria', 'flordelamar', 'antikythera', 'ark'):
    for folder, extension in (('discoveries', 'gif'), ('discovery-ends', 'jpg'), ('discovery-sheets', 'webp')):
        PREFERRED_FILES[f'{folder}/{wreck_id}'] = f'{folder}/shipwrecks/{wreck_id}.{extension}'

# 혼인 업적의 도감도 실제 달성 사건과 같은 그림을 쓴다 (2026-11-10).
# 발견 증거품의 동일 PNG는 하나만 두고 각 아이템 이름에서 함께 가리킨다.
discovery_proof_overrides = os.path.join(TOOLS, 'discovery_proofs_20261201', 'asset-overrides.json')
if os.path.isfile(discovery_proof_overrides):
    with open(discovery_proof_overrides, encoding='utf-8') as discovery_proof_file:
        PREFERRED_FILES.update(json.load(discovery_proof_file))

# 혼인 업적의 도감도 실제 달성 사건과 같은 그림을 쓴다 (2026-11-10).
PREFERRED_FILES['achievement-events/happily'] = 'legend-events/happily_after_all.webp'

# 옛이야기의 기본 원화 위에 각 이야기의 새 초상과 장면을 연결한다.
for folk_art_name in ('asset-overrides.json', 'sherwood-tell-overrides.json', 'rapunzel-overrides.json'):
    folk_art_overrides = os.path.join(TOOLS, 'folktales_art_20261110', folk_art_name)
    if os.path.isfile(folk_art_overrides):
        with open(folk_art_overrides, encoding='utf-8') as folk_art_file:
            PREFERRED_FILES.update(json.load(folk_art_file))


# 새 발견 유물·괴물 전리품(2026-11-18): 기존 기본 그림을 남기고 전용 원화를 우선한다.
creature_item_overrides = os.path.join(TOOLS, 'creature_item_art_20261118', 'asset-overrides.json')
if os.path.isfile(creature_item_overrides):
    with open(creature_item_overrides, encoding='utf-8') as creature_item_file:
        PREFERRED_FILES.update(json.load(creature_item_file))


# 식물 증거·새 원주민 마을(2026-11-19): 기존 원화는 남기고 도시별 그림을 연결한다.
plant_native_overrides = os.path.join(TOOLS, 'plant_native_art_20261119', 'asset-overrides.json')
if os.path.isfile(plant_native_overrides):
    with open(plant_native_overrides, encoding='utf-8') as plant_native_file:
        PREFERRED_FILES.update(json.load(plant_native_file))


# 제독의 젊은·중년·노년 교체본. 원본을 보존하고 목록·웹 빌드에도 같은 연결을 쓴다.
player_age_overrides = os.path.join(TOOLS, 'player_portrait_ages_20261123', 'asset-overrides.json')
if os.path.isfile(player_age_overrides):
    with open(player_age_overrides, encoding='utf-8') as player_age_file:
        PREFERRED_FILES.update(json.load(player_age_file))


# 컷신 액자 9:4 재작화(2026-11-28). 기존 논리 키와 원본을 보존한다.
event_frame_overrides = os.path.join(TOOLS, 'event_frame_20261128', 'asset-overrides.json')
if os.path.isfile(event_frame_overrides):
    with open(event_frame_overrides, encoding='utf-8') as event_frame_file:
        PREFERRED_FILES.update(json.load(event_frame_file))


def read(rel):
    with open(os.path.join(ROOT, rel), encoding='utf-8') as f:
        return f.read()


def pairs(src, name):
    """[['id', '이름'], ...] 배열을 images.js 에서 읽기"""
    m = re.search(r'I\.' + name + r' = \[(.*?)\];', src, re.S)
    return re.findall(r"\['([^']+)', '([^']*)'\]", m.group(1)) if m else []


def game_data():
    """게임 데이터(js/data)에서 이름표를 읽는다. 브라우저 없이 쓰려고 정규식으로 읽는다."""
    d = {}
    d['cities'] = []
    for line in read('js/data/cities.js').splitlines():
        line = line.strip().rstrip(',')
        if line.startswith('{"id"'):
            d['cities'].append(json.loads(line))
    people = read('js/data/people.js')
    d['sponsors'] = [{'id': m[0], 'title': m[1], 'type': m[2], 'city': int(m[3]),
                      'holders': re.findall(r"\[(\d+), (\d+), '([^']*)'\]", m[4])}
                     for m in re.findall(r"\{ id: '(\w+)', title: '([^']*)', type: '(\w+)', city: (\d+),.*?holders: (\[\[.*?\]\]) \}", people, re.S)]
    # 추가 저택도 게임에서 people.js 다음에 읽으므로 그림 이름 점검에 함께 넣는다.
    if os.path.exists(os.path.join(ROOT, 'js/data/estates.js')):
        estates = read('js/data/estates.js')
        for sid, title, kind, city, holders in re.findall(r"m\('([^']+)', '([^']+)', '(\w+)', (\d+),[^\n]*\n\s*(\[\[.*?\]\])\);", estates, re.S):
            d['sponsors'].append({'id': sid, 'title': title, 'type': kind, 'city': int(city),
                                  'holders': re.findall(r"\[(\d+), (\d+), '([^']*)'\]", holders)})
    # js/data/rulers.js: 군주의 대(代)를 역사대로 이어 붙인 목록과 초상 그림 번호 (JS의 numberPics와 같은 규칙)
    if os.path.exists(os.path.join(ROOT, 'js/data/rulers.js')):
        rul = read('js/data/rulers.js')
        body = rul[rul.index('var RULERS = {'):rul.index('G.RULERS = RULERS')]
        byid = {sp['id']: sp for sp in d['sponsors']}
        for sid, lst in re.findall(r"(\w+): \[(\[\d+, \d+, '.*?)\](?=,\n    (?://[^\n]*\n    )?\w+: \[|\n  \};)", body, re.S):
            hs = [list(h) for h in re.findall(r"\[(\d+), (\d+), '([^']*)', ('[^']*'|\d+)(?:, '(\w)')?\]", lst)]
            used = max([int(h[3]) for h in hs if h[3].isdigit()] + [0])
            for h in hs:
                if h[3] == '0' and h[4] != 'g':
                    used += 1; h[3] = str(used)
            if sid in byid:
                byid[sid]['holders'] = [(h[0], h[1], h[2], h[3]) for h in hs]
    d['mates'] = [{'id': m[0], 'name': m[1], 'g': m[2]} for m in re.findall(r"\{ id: '(\w+)', name: '([^']*)', g: '(\w)'", people)]
    if os.path.exists(os.path.join(ROOT, 'js/data/uninvitedapostles.js')):
        d['mates'] += [{'id': m[0], 'name': m[1], 'g': m[2]} for m in re.findall(r"\{ id: '(\w+)', name: '([^']*)', g: '(\w)'", read('js/data/uninvitedapostles.js'))]
    # 12신의 사도는 행 자료에서 안정적인 ID와 고유 이름을 조립한다.
    if os.path.exists(os.path.join(ROOT, 'js/data/olympianapostles.js')):
        apostles = read('js/data/olympianapostles.js')
        slugs = re.findall(r"^\s*\['([a-z]+)', '[^']+', '[^']+', '[^']+',", apostles, re.M)
        names = re.search(r'var names=\[([^\]]+)\]', apostles)
        if names:
            labels = re.findall(r"'([^']+)'", names.group(1))
            d['mates'] += [{'id': 'apostle_' + slug, 'name': name, 'g': 'f' if i < 6 else 'm'} for i, (slug, name) in enumerate(zip(slugs, labels))]
    # 이야기 속 동료(js/data/storycrew.js)도 G.MATES 에 들어간다
    if os.path.exists(os.path.join(ROOT, 'js/data/storycrew.js')):
        d['mates'] += [{'id': m[0], 'name': m[1], 'g': m[2]} for m in re.findall(r"\{ id: '(\w+)', name: '([^']*)', g: '(\w)'", read('js/data/storycrew.js'))]
    d['maids'] = [{'id': m[0], 'city': int(m[1]), 'name': m[2]} for m in re.findall(r"\{ id: '(m_\w+)', city: (\d+), name: '([^']*)'", people)]
    disc = read('js/data/discoveries.js')
    d['discoveries'] = []
    for line in disc.splitlines():
        m = re.match(r"\s*add\('([^']+)', '([^']+)', '(\w+)'", line)
        t = re.match(r"\s*trade\('([^']+)', '([^']+)', '(\w+)'", line)
        if m:
            d['discoveries'].append({'id': m.group(1), 'name': m.group(2), 'cat': m.group(3)})
        elif t:
            d['discoveries'].append({'id': t.group(1), 'name': t.group(2), 'cat': 'trade'})
        r = re.search(r"rival: \[(\d+), (\d+), '([^']+)'\]", line)
        if r and d['discoveries']:
            d['discoveries'][-1]['rival'] = r.group(3)
    wonders_path = os.path.join(ROOT, 'js/data/wonders.js')
    for did, name in re.findall(r"^\s*site\('([^']+)', '([^']+)'", read('js/data/fossils.js'), re.M):
        d['discoveries'].append({'id': did, 'name': name, 'cat': 'treasure'})
    # 분산된 그리스 신화 발견물은 add(...) 도우미로 종류를 함께 적는다.
    if os.path.exists(os.path.join(ROOT, 'js/data/olympiandisc.js')):
        for did, name, cat in re.findall(r"^\s*add\('([^']+)',\s*'([^']+)',\s*'(\w+)'", read('js/data/olympiandisc.js'), re.M):
            d['discoveries'].append({'id': did, 'name': name, 'cat': cat})
    if os.path.exists(wonders_path):
        wonders = read('js/data/wonders.js')
        for wid, name in re.findall(r"^\s*w\('([^']+)',\s*'([^']+)'", wonders, re.M):
            d['discoveries'].append({'id': wid, 'name': name, 'cat': 'ruin'})
    # tutorial.js는 wonders.js가 만들어 둔 W.list에 튜토리얼 발견물을 덧붙인다.
    tutorial_path = os.path.join(ROOT, 'js/data/tutorial.js')
    if os.path.exists(tutorial_path):
        tutorial = read('js/data/tutorial.js')
        for did, name, cat in re.findall(r"W\.list\.push\(\['([^']+)',\s*'([^']+)',\s*'(\w+)'", tutorial):
            d['discoveries'].append({'id': did, 'name': name, 'cat': cat})
    naturals_path = os.path.join(ROOT, 'js/data/naturals.js')
    if os.path.exists(naturals_path):
        naturals = read('js/data/naturals.js')
        for nid, name in re.findall(r"^\s*n\('([^']+)',\s*'([^']+)'", naturals, re.M):
            d['discoveries'].append({'id': nid, 'name': name, 'cat': 'nature'})
    # 바다에서 만나거나 낚시로 찾는 발견물도 W.list를 거쳐 본편 발견물이 된다.
    sea_path = os.path.join(ROOT, 'js/data/seadisc.js')
    if os.path.exists(sea_path):
        sea = read('js/data/seadisc.js')
        for did, name, cat in re.findall(r"^\s*s\('([^']+)',\s*'([^']+)',\s*'(\w+)'", sea, re.M):
            d['discoveries'].append({'id': did, 'name': name, 'cat': cat})
    animals_path = os.path.join(ROOT, 'js/data/animals.js')
    if os.path.exists(animals_path):
        animals = read('js/data/animals.js')
        for aid, name in re.findall(r"^\s*a\('([^']+)',\s*'([^']+)'", animals, re.M):
            d['discoveries'].append({'id': aid, 'name': name, 'cat': 'creature'})
    # moredisc.js는 유적·자연·전설 짐승과 교역품 발견물을 한 파일에서 더한다.
    # 매니페스트 점검도 이 ID를 알아야 새 GIF를 잘못된 파일명으로 경고하지 않는다.
    more_path = os.path.join(ROOT, 'js/data/moredisc.js')
    if os.path.exists(more_path):
        more = read('js/data/moredisc.js')
        for func, cat in (('ruin', 'ruin'), ('nat', 'nature'), ('beast', 'creature')):
            for did, name in re.findall(r"^\s*" + func + r"\('([^']+)',\s*'([^']+)'", more, re.M):
                d['discoveries'].append({'id': did, 'name': name, 'cat': cat})
        for did, name in re.findall(r"^\s*\['(t_[^']+)',\s*'([^']+)',\s*'[^']+',\s*\[", more, re.M):
            d['discoveries'].append({'id': did, 'name': name, 'cat': 'trade'})
    # 2026-10-18 지역별 신규 발견물은 G.DiscAdd를 통해 W.list에 들어간다.
    # 브라우저 없이 검사하는 이 도구도 같은 파일들을 읽어야 누락 그림을 잡을 수 있다.
    for rel in ('js/data/heritagedisc.js', 'js/data/seasiadisc.js', 'js/data/northasiadisc.js',
                'js/data/arabiadisc.js', 'js/data/zoodisc.js'):
        extra_path = os.path.join(ROOT, rel)
        if not os.path.exists(extra_path):
            continue
        extra = read(rel)
        for func, cat in (('ruin', 'ruin'), ('nat', 'nature'), ('ani', 'creature'),
                          ('treasure', 'treasure')):
            for did, name in re.findall(r"^\s*A\." + func + r"\('([^']+)',\s*'([^']+)'", extra, re.M):
                d['discoveries'].append({'id': did, 'name': name, 'cat': cat})
    # 2026-10-22 신규 식물은 plantdisc.js의 P(...)가 생물 발견물로 더한다.
    plant_path = os.path.join(ROOT, 'js/data/plantdisc.js')
    if os.path.exists(plant_path):
        plantdisc = read('js/data/plantdisc.js')
        for did, name in re.findall(r"^\s*P\('([^']+)',\s*'([^']+)'", plantdisc, re.M):
            d['discoveries'].append({'id': did, 'name': name, 'cat': 'creature'})
    chain_path = os.path.join(ROOT, 'js/data/chaindisc.js')
    if os.path.exists(chain_path):
        chain = read('js/data/chaindisc.js')
        for did, name, cat in re.findall(r"^\s*c\('[^']+',\s*'([^']+)',\s*'([^']+)',\s*'(\w+)'", chain, re.M):
            d['discoveries'].append({'id': did, 'name': name, 'cat': cat})
    # 중국·인도·중동 47곳과 신규 민족 36곳의 GIF도 실제 게임 이름으로 점검한다.
    for rel, funcs in (
        ('js/data/amerdisc_20261211.js', (('mirage', 'ruin'), (r'A\.nat', 'nature'))),
        ('js/data/eurodisc_20261217.js', ((r'A\.ruin', 'ruin'),)),
        ('js/data/eastgeo_20261214.js', (('geo', 'geo'),)),
        ('js/data/eastdisc.js', (('nat', 'nature'), ('ruin', 'ruin'))),
        ('js/data/folkdisc.js', (('tribe', 'people'), ('people', 'people'))),
    ):
        if os.path.exists(os.path.join(ROOT, rel)):
            extra = read(rel)
            for func, cat in funcs:
                for did, name in re.findall(r"^\s*" + func + r"\('([^']+)',\s*'([^']+)'", extra, re.M):
                    d['discoveries'].append({'id': did, 'name': name, 'cat': cat})
    # 용설란은 지리 발견용 geo() 대신 목록에 직접 넣는 식물이다.
    if os.path.isfile(os.path.join(ROOT, 'js/data/eastgeo_20261214.js')):
        for did, name, cat in re.findall(r"^\s*W\.list\.push\(\['([^']+)',\s*'([^']+)',\s*'(\w+)'", read('js/data/eastgeo_20261214.js'), re.M):
            d['discoveries'].append({'id': did, 'name': name, 'cat': cat})
    # 1610년부터 나타나는 신규 신기루 건물 50곳도 전용 GIF를 갖는다.
    mirage_path = os.path.join(ROOT, 'js/data/miragedisc.js')
    if os.path.exists(mirage_path):
        for did, name in re.findall(r"^\s*r\('([^']+)',\s*'([^']+)'", read('js/data/miragedisc.js'), re.M):
            d['discoveries'].append({'id': did, 'name': name, 'cat': 'ruin'})
    # 이야기 모드의 아버지 흔적은 story.js에 자료가 있고 systems/story.js가
    # G.DISCOVERIES에 넣는다. 본편에서는 숨겨지지만 그림 이름은 함께 점검한다.
    story_path = os.path.join(ROOT, 'js/data/story.js')
    if os.path.exists(story_path):
        story = read('js/data/story.js')
        traces = re.search(r"ST\.traces\s*=\s*\[(.*?)\n\s*\];", story, re.S)
        if traces:
            for did, name in re.findall(r"^\s*\['(ft_[^']+)',\s*'([^']+)',\s*\d+", traces.group(1), re.M):
                d['discoveries'].append({'id': did, 'name': name, 'cat': 'treasure'})
    names = []
    for x in d['discoveries']:
        if x.get('rival') and x['rival'] not in names:
            names.append(x['rival'])
    # 탐험 함대(seafolk.js EXPEDITIONS의 who)와 바다의 이름난 선장(seacaptains.js)도 경쟁자 그림을 쓴다 (js/core/images.js K.rival · systems/seacaptains.js CP.speaker)
    for rel, pat in (('js/systems/seafolk.js', r"who: '([^']+)'"), ('js/data/seacaptains.js', r"^\s*\['\w+', '([^']+)', '[A-Z]{2}', '\w'")):
        if os.path.exists(os.path.join(ROOT, rel)):
            for nm in re.findall(pat, read(rel), re.M):
                if nm not in names:
                    names.append(nm)
    d['rivals'] = names
    shipjs = read('js/data/ships.js')
    ships = shipjs[shipjs.index('G.SHIP_TYPES = ['):]
    d['ships'] = [{'id': m[0], 'name': m[1]} for m in re.findall(r"\{ id: '(\w+)', name: '([^']*)'", ships[:ships.index('\n  ];')])]
    cabins = read('js/data/cabins.js')
    d['cabins'] = [{'id': m[0], 'name': m[1]} for m in re.findall(r"\{ id: '(\w+)', name: '([^']*)'", cabins)]
    imgjs = read('js/core/images.js')
    d['npcs'] = pairs(imgjs, 'NPCS')
    d['interiors'] = pairs(imgjs, 'INTERIORS')
    d['cultures'] = pairs(imgjs, 'CULTURES')
    d['styles'] = pairs(imgjs, 'STYLES')
    d['maidstyles'] = pairs(imgjs, 'MAIDSTYLES')
    d['extstyles'] = pairs(imgjs, 'EXTSTYLES')
    cuisine_path = os.path.join(ROOT, 'js/data/cuisine.js')
    d['foods'] = []
    if os.path.exists(cuisine_path):
        cuisine = read('js/data/cuisine.js')
        d['foods'] = [{'id': x[0], 'name': x[1]} for x in re.findall(r"\['([^']+)', '([^']+)', '[^']+', \d\]", cuisine)]
    d['drinks'] = []
    if os.path.exists(os.path.join(ROOT, 'js/data/coffee.js')):
        coffee = read('js/data/coffee.js')
        d['drinks'] = [{'id': x[0], 'name': x[1]} for x in re.findall(r"\['([^']+)', '([^']+)', '[^']+', '[^']+', \d\]", coffee)]
    # 원고에서 생성한 새 발견과 지역 길잡이도 그림 점검 대상에 포함한다.
    story_mapping = os.path.join(TOOLS, 'discovery_stories_20261123', 'mapping.json')
    if os.path.isfile(story_mapping):
        with open(story_mapping, encoding='utf-8') as source:
            d['discoveries'] += [{'id': row['definition']['id'], 'name': row['definition']['name'], 'cat': row['definition']['cat']} for row in json.load(source) if row.get('new')]
    if os.path.isfile(os.path.join(ROOT, 'js/data/discovery_guides.js')):
        guide_data = read('js/data/discovery_guides.js')
        d['mates'] += [{'id': ident, 'name': name, 'g': 'm'} for ident, name in re.findall(r"\{ id: '([^']+)', key: '[^']+', name: '([^']+)'", guide_data)]
    return d


def valid_keys(d):
    """게임이 찾는 모든 키 → 설명"""
    k = {'title': '항해 미리보기 표지', 'title-sand': '타이틀 흰 모래와 나침반', 'characters/player': '거리를 걷는 제독',
         'outcomes/native_campfire': '육상 탐험 · 주민과 함께하는 캠프파이어'}
    k['exteriors/einstein'] = '아인슈타인의 문'
    k['interiors/einstein'] = '아인슈타인의 서재'
    for shot, title in (('oath', '충성의 맹세 · 제독과 가신'), ('mentor', '스승과 제자'), ('aide', '스승과 새 제독')):
        for pair, label in (('mm', '남·남'), ('mf', '남·여'), ('fm', '여·남'), ('ff', '여·여')):
            k[f'family-events/retainer/{shot}_{pair}'] = f'{title} ({label})'
    for source, aliases in INCA_PORTRAITS.items():
        for person in (source, *aliases):
            k['portraits/' + person] = '태양의 술 장식 · 얼굴상'
            k['portraits/' + person + '_half'] = '태양의 술 장식 · 무릎상'
    for shot, title in re.findall(r"withPic\('(incasun_[^']+)', '([^']+)'", read('js/systems/incasun.js')):
        k['legend-events/' + shot] = title
    for shot, title in re.findall(r"withShot\('(einstein_[^']+)', '([^']+)'", read('js/systems/einstein.js')):
        k.setdefault('legend-events/' + shot, title)
    for person, name in re.findall(r"^    (\w+): \{ name: '([^']+)'", read('js/data/aztecrise.js'), re.M):
        k['portraits/history/' + person] = name + ' 얼굴상'
        k['portraits/history/' + person + '_half'] = name + ' 무릎상'
    for shot, title in re.findall(r"withPic\('(aztecrise_[^']+)', '([^']+)'", read('js/systems/aztecrise.js')):
        k.setdefault('legend-events/' + shot, title)
    k['portraits/mates/az_chimal'] = '동료 치말포포카 얼굴상'
    k['portraits/mates/az_chimal_half'] = '동료 치말포포카 무릎상'
    for person, name in (('dorothy', '도로시'), ('edison', '토마스 에디슨')):
        k['portraits/legendary/' + person] = name + ' 얼굴상'
        k['portraits/legendary/' + person + '_half'] = name + ' 무릎상'
        for shot, title in re.findall(r"pc = pic\('([^']+)', '([^']+)'\)", read('js/systems/' + person + '.js')):
            k['legend-events/' + shot] = title
    for name, label in (('sneak_open', '잠입 시작'), ('sneak_ok', '잠입 성공'), ('sneak_fail', '잠입 실패'),
                        ('negotiate_open', '교섭 시작'), ('win', '교섭 성공'), ('lose', '교섭 실패'),
                        ('propose_open', '청혼 시작'), ('propose', '청혼 성공'),
                        ('propose_fail', '청혼 실패')):
        k['outcomes/' + name] = '결과 연출 · ' + label
        k['outcomes/' + name + '_f'] = '결과 연출 · ' + label + ' (여자 제독)'
    for name in ('props', 'ruins', 'sphinx', 'poker', 'fishing', 'boat', 'maze-admiral-m', 'maze-admiral-f',
                 'maze-goblin', 'maze-raider', 'maze-trap'):
        k['minigames/' + name] = '미니게임 그림 · ' + name
    for suit in ('spades', 'hearts', 'diamonds', 'clubs'):
        for rank in ('j', 'q', 'k'):
            k['minigames/cards/%s-%s' % (rank, suit)] = '포카 역사 인물 카드 · %s-%s' % (rank.upper(), suit)
    for food in d.get('foods', []):
        k['foods/' + food['id']] = '식당 음식 · ' + food['name']
    for drink in d.get('drinks', []):
        k['drinks/' + drink['id']] = '식당 커피 · ' + drink['name']
    # 실존 예술가별 가상 명작. masterworks.js의 paint/sculpt 갈래마다 3점씩 둔다.
    masterworks = read('js/data/masterworks.js')
    masterworks = masterworks.split('G.MASTERWORKS = {', 1)[1].split('G.MASTERWORKS_GENERIC', 1)[0]
    artist = None
    for line in masterworks.splitlines():
        found = re.match(r'^    ([a-zA-Z0-9_]+):\s*\{', line)
        if found:
            artist = found.group(1)
        if artist:
            for kind in re.findall(r'\b(paint|sculpt)\s*:', line):
                for n in range(3):
                    key = 'masterworks/%s_%s%d' % (artist, kind, n)
                    k[key] = '가상 명작 · %s %s %d' % (artist, kind, n + 1)
    cn = {c['id']: c['name'] for c in d['cities']}
    # 거리 배경 (항구/내륙, 변형은 뒤에 _a, _b … 를 붙인다)
    for c in d['cities']:
        k['backgrounds/%d' % c['id']] = '거리 배경 · %s' % c['name']
    for s, label in d['styles']:
        k['bg-styles/' + s] = '거리 배경 · %s 양식 공통' % label
        for sub, slab in (('_port', '항구'), ('_inland', '내륙')):
            k['bg-styles/' + s + sub] = '거리 배경 · %s %s' % (label, slab)
            for v in 'abcdefghijkl':
                k['bg-styles/%s%s_%s' % (s, sub, v)] = '거리 배경 · %s %s (%s)' % (label, slab, v)
    # 거리에서 보이는 건물 겉모습
    for kind, label in d['interiors']:
        k['exteriors/' + kind] = '건물 겉모습 · ' + label
        for cu, cl in d['cultures']:
            k['exteriors/%s_%s' % (kind, cu)] = '건물 겉모습 · %s (%s)' % (label, cl)
        for c in d['cities']:
            k['exteriors/%s@%d' % (kind, c['id'])] = '건물 겉모습 · %s (%s)' % (label, c['name'])
            if 316 <= c['id'] <= 326 and kind in ('trade', 'market', 'tavern', 'inn', 'guild', 'church', 'gate'):
                k['exteriors/front/%s@%d' % (kind, c['id'])] = '마을 거리 정면 · %s (%s)' % (label, c['name'])
    for sp in d['sponsors']:
        for kind in ('palace', 'mansion'):
            k['exteriors/%s@%s' % (kind, sp['id'])] = '건물 겉모습 · %s' % sp['title']
    # 지역별 건물 겉모습 묶음
    for kind, label in [('inspector', '감찰관 저택'), ('govhall', '총독부')]:
        k['exterior-styles/espana/' + kind] = '개척 도시 건물 겉모습 · ' + label
    for shore, label in [('pioneer', '첫 상륙지'), ('green', '온대 해안'), ('tropical', '열대 해안'), ('dry', '건조 해안')]:
        k['backgrounds/colonies/shore_' + shore] = '개척지 풍경 · ' + label
    colony_rooms = {'harbor': '항구 사무소', 'trade': '교역소', 'inn': '여관', 'inspector': '감찰관 저택'}
    for code, country, kind in [('ES', '에스파냐', 'market'), ('PT', '포르투갈', 'guild'), ('NL', '네덜란드', 'trade'),
                                ('EN', '영국', 'tavern'), ('FR', '프랑스', 'inn'), ('OT', '오스만', 'restaurant'), ('KR', '조선', 'tavern')]:
        k['backgrounds/colonies/town_' + code] = '개척 항구 풍경 · ' + country
        colony_rooms['govhall_' + code] = country + ' 총독부'
        colony_rooms[code + '_' + kind] = country + ' ' + dict(d['interiors'])[kind]
    for name, label in colony_rooms.items():
        k['interiors/colonies/' + name] = '개척 도시 실내 · ' + label
        if name != 'govhall_ES':
            k['exteriors/front/colonies/' + name] = '개척 도시 건물 겉모습 · ' + label
    for es, elab in d.get('extstyles', []):
        for kind, label in d['interiors']:
            k['exterior-styles/%s/%s' % (es, kind)] = '건물 겉모습 · %s (%s)' % (label, elab)
    for c in d['cities']:
        k['cities/%d' % c['id']] = '도시 풍경 · %s' % c['name']
        for t in TIMES:
            k['cities/%d_%s' % (c['id'], t)] = '도시 풍경(%s) · %s' % ('해질녘' if t == 'golden' else '저녁', c['name'])
    for s, label in d['styles']:
        k['city-styles/' + s] = '같은 양식 도시 공통 풍경 · ' + label
        for t in TIMES:
            k['city-styles/%s_%s' % (s, t)] = '같은 양식 도시 공통 풍경(%s) · %s' % ('해질녘' if t == 'golden' else '저녁', label)
    k['interiors/landmarks/skydoor'] = '허공의 문 · 순백의 서재'
    for kind, label in d['interiors']:
        k['interiors/' + kind] = '건물 내부 · ' + label
        for cu, cl in d['cultures']:
            k['interiors/%s_%s' % (kind, cu)] = '건물 내부 · %s (%s)' % (label, cl)
        for c in d['cities']:
            k['interiors/%s@%d' % (kind, c['id'])] = '건물 내부 · %s (%s)' % (label, c['name'])
    for sp in d['sponsors']:
        for kind in ('palace', 'mansion'):
            k['interiors/%s@%s' % (kind, sp['id'])] = '후원자 저택·왕궁 내부 · ' + sp['title']
    VAR = [('', ''), ('_f', ' 여자'), ('_m', ' 남자'), ('_2', ' 다른 얼굴 2'), ('_3', ' 다른 얼굴 3')]
    for nid, label in d['npcs']:
        for vs, vl in VAR:
            npc_key = 'portraits/npc/' + nid + vs
            k[npc_key] = '마을 사람 · ' + label + vl
            k[npc_key + '_half'] = '마을 사람 무릎상 · ' + label + vl
            for cu, cl in d['cultures']:
                npc_key = 'portraits/npc/%s_%s%s' % (nid, cu, vs)
                k[npc_key] = '마을 사람 · %s (%s)%s' % (label, cl, vl)
                k[npc_key + '_half'] = '마을 사람 무릎상 · %s (%s)%s' % (label, cl, vl)
        for c in d['cities']:
            npc_key = 'portraits/npc/%s@%d' % (nid, c['id'])
            k[npc_key] = '마을 사람 · %s (%s)' % (label, c['name'])
            k[npc_key + '_half'] = '마을 사람 무릎상 · %s (%s)' % (label, c['name'])
    portrait_styles = ['ib', 'ne', 'it', 'gr', 'ru', 'is', 'pe', 'af', 'sw', 'in', 'se', 'cn', 'kr', 'jp', 'az', 'an', 'co', 'tr', 'st', 'na']
    portrait_roles = ['king', 'priest', 'noble', 'official', 'merchant', 'scholar', 'keeper', 'sailor', 'soldier', 'maid', 'native', 'captain']
    for style in portrait_styles:
        for role in portrait_roles:
            k['portraits/npc-roles/%s/%s' % (style, role)] = '도시 양식·역할별 NPC · %s · %s' % (style, role)
            k['portraits/npc-roles/%s/%s_half' % (style, role)] = '도시 양식·역할별 무릎상 · %s · %s' % (style, role)
    for region in ('ib', 'ne', 'it', 'gr', 'ru', 'maghreb', 'is', 'pe', 'af', 'tr', 'sw', 'south',
                   'in', 'se', 'cn', 'kr', 'jp', 'st', 'na', 'az', 'an', 'sa', 'au', 'oc'):
        key = 'portraits/npc/native-elders/' + region
        k[key] = '육상 탐험 · 현지 노인 얼굴상 · ' + region
        k[key + '_half'] = '육상 탐험 · 현지 노인 무릎상 · ' + region
    street_roles = ['town_man', 'town_woman', 'boy', 'girl', 'elder', 'grandmother', 'librarian', 'innkeeper',
                    'adventurer', 'merchant', 'noble_youth', 'soldier', 'navigator']
    for style in portrait_styles:
        for role in street_roles:
            key = 'portraits/street-folk/%s_%s' % (role, style)
            k[key] = '거리 보행 인물과 같은 얼굴 · %s · %s' % (style, role)
            k[key + '_half'] = '거리 보행 인물과 같은 무릎상 · %s · %s' % (style, role)
    for key, label in [('story_mother', '레오노르 다 코스타'), ('story_father', '김도현')]:
        k['portraits/npc/' + key] = '이야기 인물 · ' + label
        k['portraits/npc/' + key + '_half'] = '이야기 인물 무릎상 · ' + label
    pool_nations = ['pt', 'es', 'fr', 'de', 'en', 'nl', 'na', 'kr', 'cn', 'jp', 'ot', 'af', 'az', 'inca', 'vn', 'eg', 'pe', 'ind', 'se']
    for kind, label in [('mates', '항해사 후보'), ('sponsors', '후원자')]:
        for nation in pool_nations:
            for gender in ['f', 'm']:
                for index in range(1, 11):
                    key = 'portraits/pools/%s/%s/%s/%02d' % (kind, nation, gender, index)
                    k[key] = '%s 초상 묶음 · %s · %s · %02d' % (label, nation, gender, index)
                    k[key + '_half'] = '%s 무릎상 묶음 · %s · %s · %02d' % (label, nation, gender, index)
    for name, key in re.findall(r"name: '([^']+)', face: '(portraits/folk-join/[^']+)'", read('js/data/folkjoin.js')):
        k[key] = '민족 이야기 인물 · ' + name
        k[key + '_half'] = '민족 이야기 무릎상 · ' + name
    for m in d['mates']:
        k['portraits/mates/' + m['id']] = '동료 · ' + m['name']
        k['portraits/mates/' + m['id'] + '_half'] = '동료 무릎상 · ' + m['name']
    # 시작 도시 후보의 저장 번호는 도시와 직업을 합쳐 만든다.
    starters = read('js/data/regionfolk.js').partition('RF.starters = {')[2].partition('};')[0]
    for city, rows in re.findall(r'(\d+):\s*\[(.*?)\]', starters, re.S):
        for name, job in re.findall(r"starter\('([^']+)', '[fm]', '(\w+)'", rows):
            key = 'portraits/mates/wd_start_' + city + '_' + job
            k[key] = '첫 도시 동료 · ' + name
            k[key + '_half'] = '첫 도시 동료 무릎상 · ' + name
    jobs = read('js/data/wanderers.js').partition('G.WANDER_JOB_PORTRAITS = {')[2].partition('};')[0]
    for person in re.findall(r"'(\w+)'", jobs):
        key = 'portraits/mates/' + person
        k[key] = '고장별 직업 초상 · ' + person
        k[key + '_half'] = '고장별 직업 무릎상 · ' + person
    for key, label in [('anselmo', '안셀무 신부'), ('estevao', '에스테방 누네스')]:
        k['portraits/mates/' + key] = '이야기 동료 · ' + label
        k['portraits/mates/' + key + '_half'] = '이야기 동료 무릎상 · ' + label
    for m in d['maids']:
        k['portraits/maids/' + m['id']] = '여급 · %s (%s)' % (m['name'], cn.get(m['city'], '?'))
        k['portraits/maids/' + m['id'] + '_half'] = '여급 서 있는 모습 · %s (%s)' % (m['name'], cn.get(m['city'], '?'))
    for sid, label in d.get('maidstyles', []):
        k['maid-styles/' + sid] = '지역별 여급 흉상 · ' + label
        k['maid-styles/' + sid + '_half'] = '지역별 여급 서 있는 모습 · ' + label
        for n in range(1, 41):
            k['maid-styles/%s/%d' % (sid, n)] = '지역별 여급 흉상 · %s %d' % (label, n)
            k['maid-styles/%s/%d_half' % (sid, n)] = '지역별 여급 서 있는 모습 · %s %d' % (label, n)
    for sp in d['sponsors']:
        k['portraits/sponsors/' + sp['id']] = '후원자 · ' + sp['title']
        k['portraits/sponsors/' + sp['id'] + '_half'] = '후원자 무릎상 · ' + sp['title']
        for i, h in enumerate(sp['holders']):
            pic = h[3] if len(h) > 3 else str(i + 1)
            if not pic.isdigit() or pic == '0':
                continue                                   # 다른 후원자 그림을 빌리거나 이름 없는 그 자리 사람
            k['portraits/sponsors/%s_%s' % (sp['id'], pic)] = '후원자 · %s — %s (%s~%s)' % (sp['title'], h[2], h[0], h[1])
            k['portraits/sponsors/%s_%s_half' % (sp['id'], pic)] = '후원자 무릎상 · %s — %s' % (sp['title'], h[2])
    # courts1580.js가 기본 군주 표에 덧붙이는 초상과 총독부의 접견 담당자
    courts = read('js/data/courts1580.js')
    extra = {'governors/desk': '총독부 서기관', 'court1580/mustafa1': '무스타파 1세',
             'court1580/mustafa2': '무스타파 2세', 'sc_king_4_child': '메리 스튜어트 (어린 시절)',
             'sc_king_4_teen': '메리 스튜어트 (청소년기)'}
    for sid, name, pic in re.findall(r"lady\('([^']+)', '([^']+)', '?([\w]+)'?\)", courts):
        extra[sid + '_' + pic if pic.isdigit() else pic] = name
    for rows, prefix in re.findall(r"\n  \[\n((?:    \[.*\n)+)  \]\.forEach\(function \(v\) \{ warPatron\('(\w+)'", courts):
        for sid, name in re.findall(r"\['(\w+)',\s*'([^']+)'", rows):
            extra[prefix + sid] = name
    for pic, name in extra.items():
        k['portraits/sponsors/' + pic] = '후원자 · ' + name
        k['portraits/sponsors/' + pic + '_half'] = '후원자 무릎상 · ' + name
    k['portraits/sponsors/pt_casanova'] = '이야기 후원자 · 카사노바 남작'
    k['portraits/sponsors/pt_casanova_half'] = '이야기 후원자 무릎상 · 카사노바 남작'
    for r in d['rivals']:
        k['portraits/rivals/' + r] = '경쟁자 · ' + r
        k['portraits/rivals/' + r + '_half'] = '경쟁자 무릎상 · ' + r
    roster = os.path.join(TOOLS, 'pirate_roster_20261110', 'prompts.json')
    if os.path.isfile(roster):
        with open(roster, encoding='utf-8') as f:
            for pirate in json.load(f)['portraits']:
                k['wanted/' + pirate['id']] = '해적 수배서 · ' + pirate['name']
    for b, label in (('son', '아들'), ('daughter', '딸')):
        k['portraits/family/' + b] = '자녀 · ' + label
        for n in range(1, 7):
            k['portraits/family/%s_%d' % (b, n)] = '자녀 · %s %d' % (label, n)
    for x in d['discoveries']:
        k['discoveries/' + x['id']] = '발견물 · ' + x['name']
    for did, name in re.findall(r"^\s*wreck\('([^']+)', '([^']+)'", read('js/data/shipwrecks.js'), re.M):
        k.setdefault('discoveries/' + did, '난파선 인양 · ' + name)
    for c in DISC_CATS:
        k['discovery-cats/' + c] = '발견물 분류 공통 · ' + c
    for s in d['ships']:
        k['ships/' + s['id']] = '배 · ' + s['name']
        k['ships-nav/' + s['id']] = '항해·해전 8방향 동작 배 · ' + s['name']
    monster_art = read('js/data/seamonsterart.js')
    for name, key in re.findall(r"name: '([^']+)', key: '([^']+)'", monster_art):
        k[key] = '해전 괴물 · ' + name
    for c in d['cabins']:
        k['cabins/' + c['id']] = '기함 선실 · ' + c['name']
    k['effects/ship_spray'] = '항해 효과 · 선수 물보라 스프라이트 시트'
    for effect, label in [('cannon', '포탄 착수'), ('hull', '선체 피격'), ('volley', '사방 분출'), ('wake', '돌진 물살'), ('ram', '충돌 폭발'), ('dive', '잠수 소용돌이'), ('emerge', '재등장 물기둥')]:
        k['effects/water/' + effect] = '해전 물보라 · ' + label
    k['effects/departure_gull'] = '출항 효과 · 갈매기 비행 스프라이트 시트'
    for city in (143, 144, 296):
        k['backgrounds/steppe-20261030/' + str(city)] = '몽골 도시 · 초원과 사원의 전용 배경'
    for motif in ('kraken', 'dragon', 'edge', 'compass', 'eldorado', 'sevencities', 'fountain', 'magnetic', 'maelstrom', 'whaleisland', 'roclegend', 'presterjohn', 'treasureisle', 'ghostship'):
        k['chart/' + motif] = '중세 해도 · 미지의 전설 양피지 장식'
    for penguin in ('penguin', 'magellanpenguin', 'emperorpenguin'):
        k['effects/birds/' + penguin + '_shore'] = '펭귄 · 해안 걸음·바다 입수 스프라이트 시트'
    for bird in ('frigatebird albatross paradise flamingo roc ploverbird peacock vinousbird crane eagle falcon mallard stork parrot turkey phoenix budgie condor hummingbird penguin magellanpenguin ostrich kiwi snowyowl bncrane hornbill sacredibis baldeagle toucan emu emperorpenguin roadrunner phoenixw').split():
        k['effects/birds/' + bird] = '조류 무리 · 비행·달리기·헤엄 스프라이트 시트'
    k['effects/trade_coin'] = '교역 이익 효과 · 제독에게 쏟아지는 금화'
    for butterfly in ('morpho glasswing monarchwinter lunamoth eightyeight swallowtail emeraldswallow birdwing sasakia atlasmoth deadleaf bhutanglory sunsetmoth cometmoth giantswallow motherpearl peacockbf').split():
        k['effects/butterflies/' + butterfly] = '나비·나방 무리 · 비행 스프라이트 시트'
    k['story/photo'] = '이야기 모드 · 아버지의 사진'
    for prefix, people in (
        ('npc/gs_', 'EA YK RB RD GS HM NR DA MG TM MO CR YA YE JS JS99 SL NU SC'.split()),
        ('npc/jh_', 'Y JG_child ED MQ RG BW'.split()),
        ('mates/gs_', 'eleonore marieke bram lucas yusuf jin kwame pieter'.split()),
        ('mates/jh_', 'smith william conan jane lucia kofi mariam chenlei'.split()),
        ('sponsors/', ['gs_vos', 'jh_killigrew'])):
        for person in people:
            for suffix in ('', '_half'):
                k['portraits/' + prefix + person + suffix] = '이야기 인물 · 전용 초상'
    for cut in ('prologue', 'woldam_pier', 'imcheosa_audience', 'imcheosa_unmask', 'qufu', 'longmen', 'todaiji', 'lisbon', 'atlantis', 'malindi', 'hook', 'jina', 'gyeonwoo', 'jiknyeo', 'tarzan', 'rochefort', 'hook_piano'):
        k['song/cuts/' + cut] = '바닷길 노래 · 사건 원화'
    for region in ('kr', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'):
        k['song/concerts/' + region] = '바닷길 노래 · 네 사람의 지역별 공연'
        k['song/stages/' + region] = '바닷길 공연 · 고장별 축제 무대와 관람석'
    k['song/concerts/harbor-night'] = '바닷길 공연 · 밤 항구의 무대와 관람석'
    for person in ('Y', 'mom', 'clerk', 'keeper_qufu', 'heir_qufu', 'longmen', 'monk_nara', 'broker', 'wako', 'angkor', 'boro', 'ajanta', 'bandit', 'guide', 'lisbon_kid', 'RO', 'hook_mate', 'blacksail', 'child', 'village'):
        for suffix in ('', '_half'):
            k['portraits/npc/song_' + person + suffix] = '바닷길 노래 · 조연 초상'
    for person in ('sy_hook', 'sy_malindi', 'sy_imcheosa_mask'):
        for suffix in ('', '_half'):
            k['portraits/mates/' + person + suffix] = '바닷길 노래 · 동료 초상'
    k['terrain/nature-slopes'] = '탐험 지도 · 자연 발견물의 골짜기·기슭·사구 56종'
    k['terrain/ruin-grounds'] = '탐험 지도 · 건축물 기단의 흙과 바위 비탈 48종'
    k['terrain/ruin-details'] = '탐험 지도 · 가까이 보는 유적 8곳'
    k['terrain/grassland'] = '탐험 지도 · 초원과 사막, 아카시아와 소나무 40종'
    k['terrain/exploration-regions'] = '탐험 지도 · 지역별 산과 나무 각 40종'
    k['terrain/exploration-alpine'] = '탐험 지도 · 고산의 지맥과 만년설 25종'
    k['terrain/amazon-foliage'] = '탐험 지도 · 아마존 수목과 숲 바닥 식생'
    k['terrain/savanna-foliage'] = '탐험 지도 · 아프리카 사바나의 아카시아·관목·풀'
    for terrain, label in (('grass', '초원'), ('steppe', '스텝'), ('desert', '사막'), ('forest', '숲'), ('jungle', '밀림'),
                           ('mountain', '산악'), ('snow', '설원'), ('tundra', '툰드라'), ('ice', '빙원')):
        k['landwar/backgrounds/' + terrain] = '육상전 지형 배경 · ' + label
    for part in ('marine', 'fish', 'cover'):
        k['animal-tracking/reel-' + part] = '탐험·항해 지도 · ' + part
    for field in ('dunes', 'frost', 'jungle', 'meadow', 'steppe', 'stone'):
        k['landwar/backgrounds/hf_' + field] = '육상전 지역 전장 바탕 · ' + field
    # 거리 앞길 바닥 — tools/street_ground.py 가 Codex 기준 그림에서 만든 지역별 띠 (js/scenes/town.js GROUND_STYLE)
    for gid, label in (('iberia', '이베리아'), ('espana', '에스파냐·식민'), ('italy', '지중해'), ('france', '서·북유럽'), ('east', '동유럽'),
                       ('russia', '러시아'), ('arabia', '아랍·북아프리카'), ('ottoman', '오스만·레반트'), ('swahili', '동아프리카 해안'),
                       ('africa', '아프리카 내륙'), ('india', '인도'), ('seasia', '동남아시아'), ('eastasia', '동아시아'), ('japan', '일본'),
                       ('steppe', '초원'), ('volcanic', '메소아메리카'), ('andes', '안데스'), ('native', '북미 마을'), ('pueblo', '푸에블로')):
        k['street-ground/' + gid] = '거리 길바닥 · ' + label
    for prop, label in (('lamp', '등불'), ('cargo', '화물'), ('fire', '화로'), ('paper', '종이등')):
        for phase, time in (('day', '낮'), ('dusk', '노을'), ('night', '밤')):
            k['street-light/' + prop + '-' + phase] = '거리 앞 소품 · ' + label + ' · ' + time
    # 육상전·육상 탐험·항해 사건 스프라이트 — tools/sprite_repack.py 가 images/sprites/ 에 만든 시트를 모두 받는다 (칸·피벗은 js/data/sprites.js)
    names = {'officers': '육상전 · 제독대 0~3단계', 'musketeers': '육상전 · 총병 0~3단계', 'cannons': '육상전 · 포병 0~3단계',
             'swordsmen': '육상전 · 보병 0~3단계', 'east_fighters': '육상전 적 · 동아시아', 'ottoman': '육상전 적 · 오스만·서아시아',
             'natives': '육상전 적 · 아프리카·아메리카 주술 전사', 'animals': '육상전·탐험 · 지역 짐승', 'west_europe': '육상전 적 · 서유럽',
             'india_central': '육상전 적 · 인도·중앙아시아', 'southeast_asia': '육상전 적 · 동남아시아', 'africa_regions': '육상전 적 · 아프리카',
             'meso_south': '육상전 적 · 중남미', 'north_america': '육상전 적 · 북아메리카', 'pacific': '육상전 적 · 태평양·오세아니아',
             'whale': '항해 사건 · 고래', 'dolphin': '항해 사건 · 돌고래', 'mermaid': '항해 사건 · 인어', 'storm': '항해 사건 · 폭풍',
             'raincloud': '항해 사건 · 비구름', 'rain': '항해 사건 · 소나기', 'sun': '항해 사건 · 뙤약볕'}
    sp = os.path.join(IMG, 'sprites')
    for f in sorted(os.listdir(sp)) if os.path.isdir(sp) else []:
        sid = os.path.splitext(f)[0]
        if sid.startswith('party_'):
            k['sprites/' + sid] = '육상 탐험 · 탐험대 8방향 (%s)' % sid[6:]
        else:
            k['sprites/' + sid] = names.get(sid, '스프라이트 · ' + sid) + ' 스프라이트 시트'
    return k


def picture_files():
    """목록 생성과 관리 도구가 같은 폴더와 확장자를 본다."""
    if not os.path.isdir(IMG):
        return
    for dirpath, dirnames, filenames in os.walk(IMG):
        dirnames[:] = sorted(d for d in dirnames if not d.startswith('_') and d != 'npc-walk')  # npc-walk: 걷는 그림 원본 시트(4×2) — 게임은 street-folk의 나눈 그림만 쓴다  # _extra 같은 보관 폴더는 건너뛴다
        for fn in sorted(filenames):
            ext = os.path.splitext(fn)[1]
            if ext.lower() not in EXTS:
                continue
            rel = os.path.relpath(os.path.join(dirpath, fn), IMG).replace(os.sep, '/')
            yield rel


OFF_FILE = '_links-off.json'


def read_off(path):
    if not os.path.exists(path):
        return {}
    with open(path, encoding='utf-8') as f:
        data = json.load(f)
    if not isinstance(data, dict) or any(not isinstance(k, str) or not isinstance(v, str) for k,v in data.items()):
        raise ValueError('그림 연결 해제 목록을 확인하세요.')
    return data


def scan():
    return resolve_files(picture_files(), read_off(os.path.join(IMG, OFF_FILE)))


def resolve_files(paths, off=None):
    """별칭을 먼저 확정하고, 분리 폴더의 그림은 그 코드에만 적용한다."""
    found, single, dups, available = {}, {}, [], set()
    for path in paths:
        rel = unicodedata.normalize('NFC', path)
        available.add(rel)
        key = os.path.splitext(rel)[0]
        target = found
        if key.startswith('managed/'):
            target = single
            key = key[len('managed/'):]
        if key in target:
            dups.append((key, target[key], rel))
            continue
        target[key] = rel
    # 제독별 아들 그림은 같은 성장 원화를 공유한다. 이전 가족 저장의 10세 키도 받는다.
    found.update(regional_son_files(found))
    found.update(story_player_files(found))
    for key, rel in PREFERRED_FILES.items():
        if rel not in available:
            raise FileNotFoundError('우선 교체 그림이 없습니다: ' + rel)
        found[key] = rel
    for key, rel in single.items():
        if key not in found:
            raise ValueError('분리할 원래 코드가 없습니다. ' + key)
        found[key] = rel
    for key, rel in (off or {}).items():
        if found.get(key) != rel:
            raise ValueError('연결을 해제한 뒤 원본 경로가 달라졌습니다. ' + key)
        del found[key]
    return found, dups


def story_player_files(found):
    """일반 모드에 새로 들어온 두 제독과 그 아들이 같은 원화를 불러온다."""
    aliases = {}
    for look, child, adult in [('arslan', 'npc/ar_YA_child', 'story-player/arslan_turban'),
                                ('adrian', 'npc/gs_YA', 'family/adrian/son_age30')]:
        base = 'story-player/' + look
        older = base + '_reference' if look == 'adrian' else base
        ages = {5: base + '_child', 10: child, 15: base + '_teen', 20: base,
                30: adult, 40: older + '_thirties', 70: older + '_elderly'}
        for age, source in ages.items():
            for suffix in ('', '_half'):
                key = 'portraits/' + source + suffix
                if key not in found:
                    continue
                if age == 20:
                    alias = ('characters/player_half_' if suffix else 'portraits/player/') + look
                    aliases[alias] = found[key]
                family = f'portraits/family/{look}/son_age{age}{suffix}'
                if family not in found:
                    aliases[family] = found[key]
    return aliases


def regional_son_files(found):
    # 이 여섯 지역 제독만 아들이 제독의 성장 원화를 공유한다.
    # 일반 제독의 유년·청소년 그림을 추가해도 기존 자녀 그림과 별칭을 유지한다.
    shared = {'eng_log', 'joseon_courier', 'lisboa_pilot', 'ottoman_pilot', 'ste_marie_log', 'voc_pilot'}
    aliases = {}
    for key in found:
        if not key.startswith('portraits/player-child/') or key.endswith('_f'):
            continue
        look = key.rsplit('/', 1)[1]
        if look not in shared:
            continue
        for ages, folder, suffix in [((5, 10), 'player-child', '_child'), ((15,), 'player-teen', '_teen'),
                                     ((20,), 'player', ''), ((40,), 'player-aged', '_old'),
                                     ((70,), 'player-elderly', '_elderly')]:
            face, knee = f'portraits/{folder}/{look}', f'characters/player_half_{look}{suffix}'
            if face in found and knee in found:
                for age in ages:
                    alias = f'portraits/family/{look}/son_age{age}'
                    if alias not in found:
                        aliases[alias] = found[face]
                    if alias + '_half' not in found:
                        aliases[alias + '_half'] = found[knee]
    return aliases


def manifest_text(found):
    body = ',\n'.join('  %s: %s' % (json.dumps(k, ensure_ascii=False), json.dumps(v, ensure_ascii=False)) for k, v in sorted(found.items()))
    text = ('/* 자동 생성 파일입니다. images 폴더에 그림을 넣은 뒤 WebGame 폴더에서 python tools/images.py 를 실행하면 다시 만들어집니다. */\n'
            'window.G = window.G || {};\nG.IMAGE_FILES = {\n' + body + ('\n' if body else '') + '};\n')
    return text


def write_manifest(found):
    text = manifest_text(found)
    os.makedirs(IMG, exist_ok=True)
    with open(os.path.join(IMG, 'manifest.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)


def is_valid(key, keys):
    if key.startswith('animal-tracking/myth/'):
        name = key.rsplit('/', 1)[-1]
        return name in ('mist', 'flame') or 'discoveries/' + name in keys
    if key.startswith('discoveries/shipwrecks/'):
        return True
    if key.startswith(('portraits/player-child/', 'portraits/player-teen/')):
        return True
    if key.startswith(('arslan/cuts/', 'crossings/', 'portraits/npc/ar_', 'portraits/npc/joseon/', 'portraits/mates/ar_', 'song/band/', 'discoveries/joseon/', 'discoveries/fossils/')):
        return True
    family_age = re.fullmatch(r'portraits/family/(?:[a-z0-9_]+/)?(?:son|daughter)_age(?:5|10|15|20|30|40|70)(?:_v[1-9]\d*)?(?:_half)?', key)
    return key in keys or family_age or key.startswith(('map-cities/', 'map-ruins/', 'map-ruin-additions/', 'map-nature/', 'map-settlements/', 'portraits/story-player/', 'gold/cuts/', 'jhook/cuts/', 'portraits/player/', 'portraits/player-aged/', 'portraits/player-elderly/', 'portraits/player-ages-20261123/', 'portraits/courtiers/', 'portraits/building-managers/', 'portraits/gardeners/', 'interiors/royal-gardens/', 'landmarks/', 'map-discoveries/', 'characters/',
                                          'items/', 'item-kinds/', 'goods/', 'good-kinds/', 'figureheads/', 'relics/', 'relic-kinds/',
                                          'discovery-ends/', 'discovery-sheets/', 'duel/', 'street-folk/', 'npc-walk/', 'guide/', 'masterworks/'))  # 유물 사진은 tools/heritage, 유적 GIF 마지막 장면은 tools/ruin_gifs/end_frames.py


def report(found, dups, keys):
    groups = [('타이틀', 'title'), ('거리 배경', 'backgrounds/'), ('거리 배경(공통)', 'bg-styles/'), ('건물 겉모습', 'exteriors/'), ('지역별 건물', 'exterior-styles/'),
              ('거리 볼거리', 'landmarks/'), ('지도 유적', 'map-discoveries/'), ('제독 캐릭터', 'characters/'), ('도시 풍경', 'cities/'), ('양식 공통 풍경', 'city-styles/'), ('건물 내부', 'interiors/'),
              ('마을 사람', 'portraits/npc/'), ('시설 관리자', 'portraits/building-managers/'), ('왕실 정원사', 'portraits/gardeners/'), ('왕실 정원 내부', 'interiors/royal-gardens/'), ('거리 대화 NPC', 'portraits/street-folk/'), ('동료', 'portraits/mates/'), ('여급', 'portraits/maids/'), ('지역별 여급', 'maid-styles/'), ('후원자', 'portraits/sponsors/'), ('왕실 신하', 'portraits/courtiers/'),
              ('경쟁자', 'portraits/rivals/'), ('제독(주인공)', 'portraits/player/'), ('제독(40세 중년)', 'portraits/player-aged/'), ('제독(70세 노년)', 'portraits/player-elderly/'), ('자녀', 'portraits/family/'),
              ('발견물', 'discoveries/'), ('발견물 분류 공통', 'discovery-cats/'), ('일반 소지품', 'items/'), ('교역품', 'goods/'), ('유물', 'relics/'), ('유적 GIF 마지막 장면', 'discovery-ends/'), ('발견 장면 판', 'discovery-sheets/'), ('배', 'ships/'), ('항해 배', 'ships-nav/'), ('기함 선실', 'cabins/'),
              ('항해 효과', 'effects/'), ('결과 연출', 'outcomes/'), ('이야기 사진', 'story/'), ('명작', 'masterworks/'), ('육상전 배경', 'landwar/backgrounds/'), ('일기토 그림', 'duel/'), ('거리 길바닥', 'street-ground/'), ('거리 보행 NPC', 'street-folk/'), ('보행 원본', 'npc-walk/'), ('미니게임', 'minigames/'), ('가이드북 그림', 'guide/')]
    groups.append(('교차 이야기·공연 컷신', 'crossings/'))
    groups.append(('바닷길 공연 연주자', 'song/band/'))
    groups.append(('해적 수배서', 'wanted/'))
    print('그림 %d개 → images/manifest.js' % len(found))
    for label, pre in groups:
        n = sum(1 for k in found if k == pre or k.startswith(pre))
        if n:
            print('  %-10s %d' % (label, n))
    bad = [found[k] for k in sorted(found) if not is_valid(k, keys)]
    if bad:
        print('\n이름 규칙만으로 확인하지 못했습니다. 조합 이름과 다른 코드의 연결을 확인하세요. 삭제 근거로 쓰지 마세요.')
        for b in bad:
            print('  images/' + b)
    for key, a, b in dups:
        print('\n같은 이름의 파일이 둘 있습니다. 하나만 남기세요: images/%s, images/%s' % (a, b))


def main():
    try:
        sys.stdout.reconfigure(errors='replace')
    except Exception:
        pass
    d = game_data()
    keys = valid_keys(d)
    if '--list' in sys.argv:
        for k in sorted(keys, key=lambda s: [int(t) if t.isdigit() else t for t in re.split(r'(\d+)', s)]):
            if '@' in k or re.search(r'_(golden|dusk)$', k):
                continue
            print('%-40s %s' % (k, keys[k]))
        print('\n(+ 도시별 버전 "@도시번호", 시간대 버전 "_golden"/"_dusk", 제독 얼굴 portraits/player/아무이름)')
        return
    found, dups = scan()
    write_manifest(found)
    report(found, dups, keys)


if __name__ == '__main__':
    main()
