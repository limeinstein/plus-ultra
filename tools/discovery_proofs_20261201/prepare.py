"""발견물 하나씩 기존 증거·그림을 대조하고, 유럽 밖부터 보완할 제작표를 만든다."""
from collections import Counter
import json
from pathlib import Path
import re
import sys
from profiles import FOLK, LEGEND, ANIMAL, SWORDS, NAV_TOOLS, ASTRONOMY

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
sys.stdout.reconfigure(encoding='utf-8')

FIXED = {'ds_473', 'ds_744'}
GOODS = {
    'ds_295':'amber', 'ds_576':'gold', 'ds_577':'salt', 'ds_579':'tin',
    'ds_580':'mercury', 'ds_595':'p_cochineal', 'ds_597':'wine', 'ds_598':'wool',
    'ds_876':'rice', 'ds_877':'olive', 'ds_878':'wine', 'ds_879':'beer', 'ds_880':'fish',
    'ds_881':'honey', 'ds_882':'fur', 'ds_888':'timber',
    'ds_889':'hemp', 'ds_890':'linen', 'ds_891':'calico', 'ds_892':'dye',
    'ds_893':'salt', 'ds_894':'salt', 'ds_898':'horses',
}
EXACT_ITEMS = {'ds_437':'r_bulguksa', 'ds_451':'leo_notebook', 'ds_765':'rc_euclid', 'ds_900':'r_cinchona',
               'ds_884':'r_pistachio_plant', 'ds_885':'r_barberry_plant', 'ds_436':'r_muryeong'}
ITEM_NAMES = {'ds_437':'무구정광대다라니경 모사본', 'ds_451':'레오나르도의 수첩 사본', 'ds_452':'비트루비우스 인간 보관첩',
              'ds_765':'『기하원본』 필사본', 'ds_557':'셰르파 마을의 기도 깃발'}
RECORD_TITLES = {
    'greatwall':'만리장성 성벽 답사도', 'muyeol':'무열왕릉 비석 조사첩', 'emille':'성덕대왕신종 관찰 화첩',
    't_slaves':'아프리카 인신매매 현장 기록', 'ds_255':'머리 없는 사람들 전승 채록',
    'ds_460':'울루그 벡 천문대 관측 시설도', 'ds_461':'잔타르 만타르 관측기 도해',
    'ds_462':'프라하 천문시계 구조 기록', 'ds_473':'거북선 구조 관찰도',
    'ds_744':'티무르 옥 묘석 명문 조사첩', 'ds_770':'천상열차분야지도 성도 조사첩',
    'ds_553':'조선 통신사 접견 기록', 'ds_559':'타밀 진주 잠수 기록', 'ds_873':'제주 해녀의 잠수 기록',
    'ds_874':'보부상 교역 수첩', 'ds_875':'객가 토루 생활 조사첩',
    'ft_granada':'사자의 뜰 글자 모사본', 'ft_cairo':'카이로 얼음 장수의 증언첩',
    'ft_delhi':'델리 쇠기둥 이름 모사본', 'ft_cuzco':'쿠스코 돌 다섯 개 놀이 기록',
    'ft_hangzhou':'항주 찻집 윷판 모사본', 'ft_sakai':'사카이 제비와 박씨 채록첩',
    'ft_hanyang':'한양 노승의 편지 인수 기록',
}


def region(d):
    reg, lon, lat = d.get('reg', 0), d.get('lon', 0), d.get('lat', 0)
    if d['id'] == 'ds_660':
        return '유럽'
    if (112 <= lon <= 180 or -180 <= lon <= -140) and -56 <= lat <= 25 and d.get('how') != 'trade':
        if lat < -10 or lon >= 145 or lon <= -140:
            return '오세아니아'
    if reg == 10:
        if -140 < lon < -100 and -56 < lat < -10:
            return '오세아니아'
        return '아메리카'
    if reg in (0, 1, 2):
        if lon >= 60 or (reg == 2 and lon >= 29 and lat < 42.5):
            return '중근동'
        if lon < -25 and lat > 50:
            return '아메리카'
        if lat < 35 and -25 < lon < 35:
            return '아프리카' if lat > -56 else '극지'
        return '유럽'
    return {3:'아프리카', 4:'중근동', 5:'인도', 6:'동아시아', 7:'중앙아시아', 8:'동남아시아', 9:'일본'}.get(reg, '극지')


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')


def prepare():
    previous = json.loads((HERE/'plan.json').read_text(encoding='utf-8')) if (HERE/'plan.json').exists() else None
    original = json.loads((HERE / 'before.json').read_text(encoding='utf-8'))
    overrides = json.loads((HERE/'asset-overrides.json').read_text(encoding='utf-8')) if (HERE/'asset-overrides.json').exists() else {}
    rows = original['rows']
    # 이야기 진행기가 나중에 등록하는 흔적 7종도 빠뜨리지 않는다.
    text = (ROOT / 'js/data/story.js').read_text(encoding='utf-8')
    for did, name, city in re.findall(r"^\s*\['(ft_[^']+)',\s*'([^']+)',\s*(\d+)", text, re.M):
        c = original['cities'][int(city)]
        rows.append({'id':did, 'name':name, 'cat':'treasure', 'how':'city', 'tale':True,
                     'city':int(city), 'reg':c['region'], 'lon':c['lon'], 'lat':c['lat'], 'relics':[],
                     'desc': '아버지의 자취를 따라 해당 고장에서 듣고 확인한 내용과 남겨진 흔적을 기록했다.'})
    missing = [d for d in rows if not d.get('evidence') and not d['relics']]
    plan = []
    for d in missing:
        did, cat, name = d['id'], d['cat'], d.get('realName') or d['name']
        future = bool(d.get('alwaysMirage') or d.get('mirage50') or (d.get('built') or 0) >= 1700)
        record = cat in ('geo', 'nature', 'ruin', 'people', 'creature') or did in FIXED or d.get('tale') or did == 't_slaves'
        selected = FOLK.get(did) or LEGEND.get(did) or ANIMAL.get(did) or ASTRONOMY.get(did)
        if selected:
            record = False
        if future:
            record = True
        if record:
            title = RECORD_TITLES.get(did)
            if not title:
                suffix = ' 신기루 관찰 기록' if future else {'geo':' 위치 해도', 'nature':' 지형 관찰첩',
                    'ruin':' 답사 화첩', 'people':' 풍속 채록첩', 'creature':' 생태 관찰첩'}.get(cat, ' 조사 기록')
                if d.get('legend') or d.get('legendBeast'):
                    suffix = ' 전승·목격 기록'
                title = name + suffix
            item = {'disc':did, 'name':title, 'mode':'evidence', 'kind':'evidence', 'key':'items/evidence_'+did,
                    'target':'images/items/evidence_'+did+'.png', 'art':'document', 'future':future,
                    'desc':'「'+name+'」의 위치와 관찰 내용을 기록한 발견 증거품. '+('미래의 모습을 본 기록이며 실물을 가져온 것은 아니다.' if future else '그 자리에서 확인한 특징과 동행자의 관찰을 함께 남겼다.')}
        else:
            rid = 'r_' + did + '_proof'
            title = selected[0] if selected else name + (' 견본' if cat == 'trade' else '')
            title = ITEM_NAMES.get(did, title)
            if did in SWORDS:
                title = SWORDS[did][0]
            kind = 'book' if name.startswith('『') or did in {'ds_427','ds_437','ds_438','ds_440','ds_443','ds_444','ds_451','ds_466','ds_467','ds_468','ds_469','ds_472','ds_743','ds_771','ds_772'} else 'treasure'
            if did in ANIMAL:
                kind = selected[2]
            if did in NAV_TOOLS and kind != 'book':
                kind = 'tool'
            if did in SWORDS:
                kind = 'weapon'
            item = {'disc':did, 'id':rid, 'name':title, 'mode':'relic', 'kind':kind, 'key':'relics/'+rid,
                    'target':'images/relics/'+rid+'.png', 'art':'generate', 'valueRatio':0.15,
                    'desc':'「'+name+'」의 발견을 증명하는 '+('소량의 견본. ' if cat=='trade' else '물건. ')+(title+'을 현장에서 확인하고 챙겼다. ' if selected else '')+d['desc']}
            if did in ('ds_437','ds_765'):
                item['desc']='「'+name+'」의 판면과 내용을 옮긴 사본. 이미 소장품으로 등록된 원본과 구분하며 발견한 책의 특징을 증명한다.'
            if did == 'ds_452':
                item['desc']='레오나르도의 인체 비례도를 넣은 보호용 종이첩. 겉에는 원과 정사각형의 작도선이 그려져 있고, 안쪽 원화를 끈으로 묶어 보호한다.'
            if did == 'ds_500':
                item['mirageOk'] = True
            if did in SWORDS:
                item['atk'] = SWORDS[did][1]
                assert 40 <= item['atk'] <= 60
            if did in NAV_TOOLS:
                item['navTool'] = NAV_TOOLS[did]
                effect = {'compass':'나침반 — 방위와 풍향 확인', 'sextant':'육분의 — 위도·경도 표시',
                          'astrolabe':'천문판 — 위도 표시', 'telescope':'망원경 — 해상·해안·육상 탐지 거리 증가'}[item['navTool']]
                item['desc'] += ' 직접 발표한 뒤 선상에 지니면 항해 도구로 쓸 수 있다. 효과: '+effect+'.'
            source = None
            if did in EXACT_ITEMS:
                oldid = EXACT_ITEMS[did]
                source = next((original['files'][key] for key in ('relics/'+oldid, 'items/'+oldid) if key in original['files']), None)
            elif selected:
                old = next((i for i in original['items'] if i['name'] == selected[0]), None)
                if old:
                    source = next((original['files'][key] for key in ('relics/'+old['id'], 'items/'+old['id']) if key in original['files']), None)
            elif cat == 'trade':
                good = d.get('good') or GOODS.get(did)
                if good and 'goods/'+good in original['files']:
                    source = original['files']['goods/'+good]
            elif cat == 'treasure' and not did.startswith('ds_'):
                source = original['files'].get('discovery-ends/'+did)
            if source:
                item.update(art='reuse', source='images/'+source)
            else:
                item['prompt'] = ('Use case: historical-scene. Asset type: ONE historical exploration game inventory item PNG, genuine transparent RGBA background. '
                    'Subject: '+title+'. '+(selected[1]+'. ' if selected else '')+'From the discovery: '+name+'. Context: '+d['desc']+' '
                    'Depict ONLY the actual portable item itself, not the act of discovering it, not people holding it. '
                    'A refined TWO-DIMENSIONAL hand-painted gouache/tempera museum object illustration, realistic detailed craft materials, clear recognizable silhouette, warm soft light. '
                    'If this is a manuscript, show the appropriate historical binding or open scroll with characteristic period diagrams and tiny non-legible ink marks. '
                    'If a painting, faithfully show its complete subject as a flat artwork, fully framed or on its proper scroll, not a gallery scene. '
                    'Keep all components intact and centered on square 1024x1024 with 10 percent transparent padding. '
                    'No low-poly facets, no polygon art, no 3D render, no tabletop or room, no people, no hands, no environment, no panel grid, no labels, no logo, no watermark, no modern elements.')
        item.update(discoveryName=name, cat=cat, region=region(d), lat=d.get('lat',0), lon=d.get('lon',0),
                    scene='images/'+original['files'].get('discovery-ends/'+did, 'discovery-ends/'+did+'.jpg'),
                    observation=d['desc'])
        if did == 'ds_407':
            item['lat'] = 0  # 발견 구역의 중심과 달리 적도 자체의 위도는 0도다.
        if item['key'] in overrides:
            item['logicalTarget'] = item['target']
            item['target'] = 'images/'+overrides[item['key']]
        plan.append(item)
    order = ['아프리카','중근동','인도','중앙아시아','동아시아','일본','동남아시아','오세아니아','아메리카','극지','유럽']
    plan.sort(key=lambda p:(order.index(p['region']), p['disc']))
    result = {'date':'2026-12-01', 'audited':len(rows), 'existing':len(rows)-len(plan), 'rows':plan,
              'regions':dict(Counter(p['region'] for p in plan)), 'art':dict(Counter(p['art'] for p in plan))}
    # 1747년 이전의 토프카프 단검은 신기루 기록, 제작 뒤의 실물은 무력 46의 검이다.
    dagger = dict(next(r for r in plan if r['disc'] == 'ds_449'))
    dagger.update(id='r_ds_449_proof', name=SWORDS['ds_449'][0], mode='relic', kind='weapon', atk=46,
                  key='relics/r_ds_449_proof', target='images/relics/r_ds_449_proof.png', art='generate',
                  valueRatio=0.15, desc='1747년에 제작된 토프카프 단검. 에메랄드 세 개가 박힌 손잡이와 굽은 칼날이 있다. 실제 제작된 뒤 발견해야 실물을 얻는다.')
    dagger.pop('future', None)
    result['lateRelics'] = [dagger]
    write(HERE / 'plan.json', result)
    if previous:
        keep = {r['target'] for r in plan}
        discarded = []
        for row in previous['rows']+previous.get('supportingRecords',[]):
            replacement = next((r for r in plan if r['disc'] == row['disc']), None)
            changed_source = replacement and replacement['art'] == 'generate' and row['art'] == 'reuse'
            if row['target'] in keep and not changed_source:
                continue
            p = (ROOT/row['target']).resolve()
            assert p.is_relative_to((ROOT/'images').resolve()) and p.suffix == '.png'
            if p.exists():
                p.unlink()
                discarded.append(row['target'])
        if discarded:
            write(HERE/'discarded-record-previews.json', discarded)
    emit(result)
    print(json.dumps({k:v for k,v in result.items() if k != 'rows'}, ensure_ascii=False))


def emit(plan):
    data = [{k:v for k,v in r.items() if k in ('disc','id','name','mode','kind','desc','valueRatio','future','mirageOk','atk','navTool')} for r in plan['rows']]
    js = '''/* 발견물 누락 증거품 — 유럽 밖부터 대조한 2026-12-01 제작표. ID·기존 유물은 보존한다. */
(function (G) {
  'use strict';
  var rows = DATA, byId = {};
  var P = G.DiscoveryProofs = {};
  var late = LATE;
  rows.forEach(function (r) { byId[r.disc] = r; });
  P.rows = rows;
  P.install = function (d) {
    var r = d && byId[d.id];
    if (!r || d.evidence || (G.RELICS[d.id] || []).length) return;
    if (r.mode === 'evidence') {
      d.evidence = r.name;
      d.proofKind = d.cat === 'geo' ? 'chart' : 'record';
      d.proofDesc = r.desc;
      late.filter(function (x) { return x.disc === d.id; }).forEach(function (x) {
        G.registerDiscoveryRelic(d.id, x.name, x.kind, x.valueRatio, x.desc, {rid:x.id, atk:x.atk});
      });
    } else {
      var extra = { rid:r.id };
      if (r.mirageOk) extra.mirageOk = true;
      if (r.atk) extra.atk = r.atk;
      if (r.navTool) extra.navTool = r.navTool;
      G.registerDiscoveryRelic(d.id, r.name, r.kind, r.valueRatio, r.desc, extra);
    }
  };
  rows.forEach(function (r) { P.install(G.DISC[r.disc]); });
  P.markFound = function (id, st) {
    if (byId[id] && st) st.proofAdded20261201 = true;
  };
  // 이미 찾았으나 보고·발표 전인 옛 저장에만 한 번 보완한다. 잃어버린 증거를 계속 복제하지 않는다.
  P.migrate = function (s) {
    if (!s || !s.player || !s.disc) return;
    var items = s.player.items || (s.player.items = []);
    rows.forEach(function (r) {
      var st = s.disc[r.disc], d = G.DISC[r.disc];
      if (!d || !st || !st.me || !st.found || st.proofAdded20261201) return;
      st.proofAdded20261201 = true;
      if (st.reported || st.announced) return;
      var record = r.mode === 'evidence';
      var exists = items.concat(s.player.storage || []).some(function (it) {
        return it.disc === r.disc && (record ? it.evidence || it.kind === 'evidence' : it.id === r.id);
      });
      if (exists || (st.left || []).indexOf(r.id) >= 0) return;
      if (record) {
        items.push({ id:'evidence', kind:'evidence', evidence:true, name:r.name, disc:r.disc,
                     desc:r.desc, proofRecord:d.proofKind === 'record' });
        late.filter(function (x) { return x.disc === r.disc && !st.mirage && s.date.y >= d.built; }).forEach(function (x) {
          items.push({id:x.id,disc:r.disc});
          var found = st.relics || (st.relics = []); if (found.indexOf(x.id) < 0) found.push(x.id);
        });
      } else {
        items.push({ id:r.id, disc:r.disc });
        var found = st.relics || (st.relics = []);
        if (found.indexOf(r.id) < 0) found.push(r.id);
      }
    });
  };
})(window.G = window.G || {});
'''.replace('DATA', json.dumps(data, ensure_ascii=False, separators=(',',':'))).replace('LATE', json.dumps(plan['lateRelics'], ensure_ascii=False, separators=(',',':')))
    (ROOT / 'js/data/discoveryproofs_20261201.js').write_text(js, encoding='utf-8', newline='\n')


if __name__ == '__main__':
    prepare()
