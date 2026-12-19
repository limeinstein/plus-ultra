/* Core static game data: regions, languages, skills, jobs, goods, ships, cannons, figureheads. */
(function (G) {
  'use strict';

  G.REGIONS = ['이베리아', '북유럽', '지중해', '아프리카', '중근동', '인도', '동아시아', '중앙아시아', '동남아시아', '일본', '아메리카'];   // 6번은 명(중국)과 조선을 함께 담는 문화권 번호일 뿐 — 조선은 중국의 일부가 아니므로 이름은 「동아시아」. 낱낱의 고장·발견물은 G.regionLabel · G.regionLabelAt 으로 「동아시아 · 중국 / 조선 / 일본」 (2026-10-23)
  /* 동아시아 (2026-10-22 사용자 요청 「조선·중국·일본은 동아시아로 묶고, 중국·일본을 가르는 곳에 조선도」):
     지역 번호(교역 거리·시세·조약 따위의 규칙)는 그대로 6(중국과 조선)·9(일본) — 보이는 이름만 「동아시아 · 중국 / 조선 / 일본」으로 가른다 */
  G.EAST_ASIA = [6, 9];
  /** 동아시아 도시의 나라 갈래: '중국' · '조선' · '일본' (동아시아가 아니면 null) */
  G.subRegion = function (c) {
    if (!c) return null;
    if (c.region === 9) return '일본';
    if (c.region === 6) return c.style === 'kr' || c.lang === 14 ? '조선' : '중국';
    return null;
  };
  /** 도시의 지역 이름: 동아시아는 「동아시아 · 조선」처럼, 나머지는 G.REGIONS 그대로 */
  G.regionLabel = function (c) {
    if (!c) return '';
    var sub = G.subRegion(c);
    return sub ? '동아시아 · ' + sub : (G.REGIONS[c.region] || '');
  };
  /** 땅 위 한 점(발견물·고장)의 나라 갈래: 지역 6이면 좌표로 '조선' · '중국', 9면 '일본', 나머지는 null.
      조선 = 동경 124.5도 동쪽 · 북위 33~43도 (제주부터 두만강까지 — 압록강 서쪽 요동, 흑룡강 쪽 만주는 중국).
      도시는 같은 갈래를 G.subRegion(도시의 거리 모양·말)으로 정하고, 지역 6의 모든 도시가 이 좌표 판정과 맞는다 (tests/region_label_smoke.js) */
  G.subRegionAt = function (reg, lon, lat) {
    if (reg === 9) return '일본';
    if (reg !== 6) return null;
    if (!isFinite(lon) || !isFinite(lat)) return null;
    return lon >= 124.5 && lat >= 33 && lat < 43 ? '조선' : '중국';
  };
  /** 땅 위 한 점의 지역 이름: 「동아시아 · 조선」 · 「동아시아 · 중국」 · 「동아시아 · 일본」, 좌표가 없으면 「동아시아」, 나머지는 G.REGIONS 그대로 */
  G.regionLabelAt = function (reg, lon, lat) {
    var sub = G.subRegionAt(reg, lon, lat);
    return sub ? '동아시아 · ' + sub : (G.REGIONS[reg] || '');
  };
  // trade distance between culture regions (0 = same)
  G.REGION_DIST = [
    //IB NE ME AF NE IN CN CA SE JP AM
    [0, 1, 1, 2, 2, 4, 5, 3, 5, 5, 3],
    [1, 0, 2, 3, 3, 5, 5, 3, 5, 5, 3],
    [1, 2, 0, 2, 1, 3, 4, 2, 4, 5, 4],
    [2, 3, 2, 0, 2, 3, 4, 3, 4, 5, 3],
    [2, 3, 1, 2, 0, 2, 3, 1, 3, 4, 5],
    [4, 5, 3, 3, 2, 0, 2, 2, 1, 3, 5],
    [5, 5, 4, 4, 3, 2, 0, 2, 1, 1, 5],
    [3, 3, 2, 3, 1, 2, 2, 0, 3, 3, 5],
    [5, 5, 4, 4, 3, 1, 1, 3, 0, 2, 5],
    [5, 5, 5, 5, 4, 3, 1, 3, 2, 0, 4],
    [3, 3, 4, 3, 5, 5, 5, 5, 5, 4, 0]
  ];

  G.LANGS = ['스페인어', '포르투갈어', '로망스어', '게르만어', '슬라브·그리스어', '아랍어', '페르시아어', '중국어', '힌두어', '위굴어', '아프리카토착어', '중남미토착어', '동남아시아토착어', '동아시아토착어', '조선어', '북미토착어'];
  G.LANG_LV = ['모름', '기초', '보통', '능숙'];

  G.SKILLS = [
    { id: 'nav', name: '항해술', desc: '항해 중 피로 누적을 줄이고 폭풍을 피한다.' },
    { id: 'ops', name: '운용술', desc: '선원의 규율을 유지하고 탐험 비용을 줄인다.' },
    { id: 'cook', name: '요리', desc: '배와 야영지의 끼니를 맛있게 차려 피로를 덜어 준다. 교역품 발견물(향신료·작물)의 가치를 알아보고 높인다. 제독이나 부하 누구든 요리에 밝으면 된다.' },
    { id: 'music', name: '음악', desc: '노래와 악기로 선원들을 하나로 묶어 규율을 지킨다. 민족 발견물(사람들의 노래·춤·의식)의 가치를 높이고 반란 때 잔치로 달랠 수 있다. 제독이나 부하 누구든 음악에 밝으면 된다.' },
    { id: 'sword', name: '검술', desc: '백병전과 일기토, 지상전 기병을 강하게 한다.' },
    { id: 'gun', name: '포술', desc: '해전의 포격 명중과 위력을 높인다.' },
    { id: 'shoot', name: '사격술', desc: '해전·지상전의 사격을 강하게 한다.' },
    { id: 'med', name: '의학', desc: '괴혈병과 전염병을 막고 부상자를 치료한다.' },
    { id: 'speech', name: '웅변', desc: '후원자 설득과 입항 교섭의 성공률을 높이고, 선금·기한 교섭에서 더 유리한 조건을 받아 낸다.' },
    { id: 'survey', name: '측량', desc: '미발견 항구를 찾는 범위와 해도 작성 범위를 넓힌다.' },
    { id: 'hist', name: '역사학', desc: '육상의 발견물을 찾기 쉽게 하고 모조품을 가려낸다.' },
    { id: 'acct', name: '회계', desc: '단계가 오를수록 교역소 흥정이 잘 통하고 한 번 들를 때 흥정할 수 있는 횟수가 늘며(1·2·2·3번), 짐을 고르게 실어 배가 버티는 무게가 늘어난다(+4%·8%·12%). 3단계면 큰 항구의 비밀 암시장에 드나든다. 경리 자리에 두면 교역소·시장에서 값을 후려치고 후원자에게 선금·기한을 더 받아 낸다.' },
    { id: 'ship', name: '조선기술', desc: '항해 중 자재로 배를 수리할 수 있다.' },
    { id: 'theo', name: '신학', desc: '교회와 성직자에게 신뢰를 얻고 선원의 사기를 붙든다.' },
    { id: 'sci', name: '과학', desc: '자연·생물 발견에 유리하며 괴혈병 예방에 도움이 된다.' },
    { id: 'art', name: '그림', desc: '발견한 것을 그려 남긴다. 제독이나 부하 누구든 그림에 밝으면 발견물의 가치가 오른다(명성·사례금·하사금).' },
    { id: 'craft', name: '세공', desc: '보물과 공예품을 알아보고 손질한다. 제독이나 부하 누구든 세공에 밝으면 발견물(특히 보물·유적)의 가치와 유물 값이 오른다.' }
  ];
  G.SKILL_BY_ID = {}; G.SKILLS.forEach(function (s, i) { s.idx = i; G.SKILL_BY_ID[s.id] = s; });
  // which fleet role lets a companion's skill apply (DKJ3 style)
  G.ROLE_SKILLS = {
    admiral: 'all',
    first: ['sword', 'gun', 'shoot', 'med', 'ship', 'sci', 'acct', 'speech', 'theo', 'hist', 'craft'],
    nav: ['nav', 'ops', 'cook', 'music'],
    surveyor: ['survey', 'hist', 'art'],
    interp: [],
    purser: ['acct']          // 경리: 회계 — 교역소·시장·후원자 앞에서 값을 후려치고 셈을 따진다
  };
  G.ROLES = [
    { id: 'first', name: '부관' }, { id: 'nav', name: '항해사' }, { id: 'surveyor', name: '측량사' }, { id: 'interp', name: '통역' }, { id: 'purser', name: '경리' }
  ];

  /** 이야기에서 무급으로 합류하는 동료도 자유 항해에서 고용하면 특기 합에 따라 품삯을 받는다. */
  G.taleWage = function (m, hired) {
    var K = (G.BALANCE && G.BALANCE.taleWage) || { from: 11, base: 20, per: 11, max: 250 }, n = 0, k;
    for (k in (m.sk || {})) n += m.sk[k] || 0;
    if (!hired && n < K.from) return 0;
    return Math.min(K.max, Math.round((K.base + K.per * n) / 5) * 5);
  };
  /** 고용할 때 갖춘 특기 수로 베테랑 품삯을 정한다. */
  G.veteranWage = function (m, base) {
    var vet = G.BALANCE.eventMates.vet, sk = m.sk || {};
    return base > 0 && Object.keys(sk).filter(function (k) { return sk[k] > 0; }).length >= vet.min
      ? Math.round(base * vet.wageK) : base;
  };
  /** 합류 알림에 붙일 품삯 한 마디 */
  G.wageNote = function (id) { var m = G.MATE && G.MATE[id], w = G.R && G.R.mateWage ? G.R.mateWage(id) : (m && G.veteranWage(m, m.wage)); return w ? '월 품삯 ' + w + '닢' : '품삯 없음'; };
  G.JOBS = [
    { id: 'explorer', name: '탐험가', desc: '항해와 측량에 능하다. 처음 시작하는 제독에게 권한다.', skills: { nav: 2, survey: 2, ops: 1 } },
    { id: 'digger', name: '발굴자', desc: '역사와 웅변에 밝아 유적을 찾는 데 강하다.', skills: { hist: 2, speech: 2 } },
    { id: 'hunter', name: '사냥꾼', desc: '운용술이 뛰어나 오랜 탐험을 견딘다. 생물 발견에 강하다.', skills: { ops: 3, sci: 1 } },
    { id: 'conq', name: '정복자', desc: '검술의 달인. 해전과 지상전에서 두각을 나타낸다.', skills: { sword: 3, gun: 1 } },
    { id: 'miss', name: '전도사', desc: '신학을 익혀 교회의 신뢰를 얻고 선원의 마음을 붙든다.', skills: { theo: 3, speech: 1 } },
    { id: 'merchant', name: '상인', desc: '회계에 능해 교역으로 부를 쌓는다.', skills: { acct: 3, speech: 1 } },   // 첫 배 카라벨 (QA 2026-10-23: 교역 직업이 타르타나로 더 불리하게 시작하던 것)   // 코그(네모돛 하나)는 맞바람에 하루 0.12°밖에 못 가 마데이라 앞에서 굶었다 → 세모돛 타르타나
    { id: 'soldier', name: '군인', desc: '포술과 사격술을 익힌 군인. 전투에 강하다.', skills: { gun: 2, shoot: 2 } }
  ];

  /* 제독의 나라 — 제독 만들기(js/scenes/create.js)에서 고른다. 2026-11-24 사용자 요청 「국적을 에스파냐·포르투갈·잉글랜드·네덜란드·오스만·조선으로」
     기호는 궁정(G.COURT.realms)·외교(G.RELATIONS.powers)의 열쇠와 같다 (오스만 = 'OT').
       name 나라 이름(R.nationName) · short 짧은 이름 · label 만들기 화면 단추(나라 + 고향) · desc 만들기 화면 소개
       home 고향 도시 · lang 모국어 · lang2 조금 하는 말(G.LANGS 번호) · faith 믿음('C' 그리스도교 · 'I' 이슬람 · 'K' 유교)
       lands 제 나라로 치는 도시의 주인(R.cityOwner — R.isHomeNation) · cities 주인이 바뀌어도 제 나라로 치는 도시(네덜란드가 서기 전의 암스테르담)
       owner 점령한 도시에 올리는 깃발 [[이 해부터, 나라 이름] …] · crown 포상을 내리는 곳 · rel 외교의 나라 열쇠(없으면 유럽 외교 밖)
       ship 첫 배 이름 · shipType 첫 배(없으면 직업의 배) · mate 첫 부관(없으면 루카) · mateCall 제독이 그를 부르는 말 · culture 코드로 그리는 얼굴의 고장(js/art/portrait.js SKINS) · look 먼저 보여 줄 생김새 {m, f}(portraits/player/<이름>)
       known 처음부터 아는 고장: [지역 번호 …](그 지역은 모든 도시) · ports [지역 번호 …](항구만) · more [도시 번호 …] · reveal 해도에 밝혀 둘 곳 [경도, 위도, 반지름]
       names 제독 이름 {m, f}(이름 + 성) · kids 아이 이름 {m, f} (js/systems/family.js)
     이야기 모드의 주인공(제시카·아드리안·소영)은 그 이야기의 규칙을 그대로 따른다 — R.myNation()이 null (js/core/rules.js). */
  var EU_KNOWN = { all: [0, 2], ports: [1], more: [78, 79, 81, 82, 83, 85] };
  var EU_REVEAL = [[-12, 38, 9], [0, 40, 9], [12, 38, 8], [24, 37, 7], [-2, 50, 7], [-16, 30, 7]];
  G.NATION_ORDER = ['ES', 'PT', 'EN', 'NL', 'OT', 'KR', 'FR'];
  G.NATIONS = {
    ES: { look: { f: 'castilla_f' }, name: '에스파냐', short: '에스파냐', label: '에스파냐 (세빌리아)', home: 7, lang: 0, lang2: 1, faith: 'C', culture: 'med',
      desc: '레콩키스타를 마무리하는 카스티야와 아라곤의 연합 왕국. 모국어 스페인어, 포르투갈어도 조금 한다.',
      lands: ['카스티야', '아라곤', '에스파냐'], owner: [[0, '카스티야'], [1516, '에스파냐']], crown: '에스파냐 왕실', rel: 'ES', ship: '산타 클라라',
      known: EU_KNOWN, reveal: EU_REVEAL,
      names: { m: ['디에고 로드리게스', '라몬 데 에레라', '후안 데 메디나', '알론소 페레스', '가르시아 데 로하스', '페드로 데 에스피노사'],
        f: ['이사벨 로드리게스', '카탈리나 데 에레라', '후아나 데 메디나', '베아트리스 페레스', '엘비라 데 로하스', '레오노르 데 에스피노사'] } },
    PT: { look: { m: 'lisboa_pilot' }, name: '포르투갈', short: '포르투갈', label: '포르투갈 (리스본)', home: 0, lang: 1, lang2: 0, faith: 'C', culture: 'med',
      desc: '아프리카 항로 개척에 앞선 해양 왕국. 모국어 포르투갈어, 스페인어도 조금 한다.',
      lands: ['포르투갈'], owner: [[0, '포르투갈']], crown: '포르투갈 왕실', rel: 'PT', ship: '산 가브리엘',
      known: EU_KNOWN, reveal: EU_REVEAL,
      names: { m: ['주앙 다 시우바', '디오구 페헤이라', '페르낭 소아르스', '가브리엘 코스타', '루이스 멘드스', '안토니우 카르발류'],
        f: ['이네스 다 시우바', '베아트리스 페헤이라', '카타리나 소아르스', '레오노르 코스타', '필리파 멘드스', '마리아나 카르발류'] } },
    FR: { name: '프랑스', short: '프랑스', label: '프랑스 (보르도)', home: 18, lang: 2, lang2: 0, faith: 'C', culture: 'eu',
      desc: '가론강을 따라 포도주와 소금을 실은 배들이 대서양으로 나간다. 보르도에서 출항해 파리의 왕실을 찾을 수 있다.',
      lands: ['프랑스', '프랑스 동인도 회사'], owner: [[0, '프랑스']], crown: '프랑스 왕실', rel: 'FR', ship: '벨 에투알',
      known: { all: EU_KNOWN.all, ports: EU_KNOWN.ports, more: EU_KNOWN.more.concat([14]) }, reveal: EU_REVEAL.concat([[-2, 46, 7]]),
      names: { m: ['에티엔 모로', '장 르클레르', '루이 뒤발', '피에르 가르니에'],
        f: ['잔 모로', '클레르 르클레르', '마리 뒤발', '루이즈 가르니에'] },
      kids: { m: ['장', '루이', '피에르', '에티엔'], f: ['잔', '클레르', '마리', '루이즈'] } },
    EN: { look: { m: 'eng_log', f: 'newfoundland_f' }, name: '잉글랜드', short: '잉글랜드', label: '잉글랜드 (런던)', home: 38, lang: 3, lang2: 2, faith: 'C', culture: 'eu',
      desc: '장미 전쟁이 저물어 가는 북쪽의 섬나라. 양모와 모직물을 싣고 북해와 대서양으로 나선다. 모국어 게르만어, 로망스어도 조금 한다.',
      lands: ['잉글랜드', '영국', '영국 동인도 회사'], owner: [[0, '잉글랜드'], [1707, '영국']], crown: '잉글랜드 왕실', rel: 'EN', ship: '세인트 조지',
      known: EU_KNOWN, reveal: EU_REVEAL.concat([[0, 55, 7]]),
      names: { m: ['에드먼드 애슈비', '토머스 하트웰', '윌리엄 페어팩스', '리처드 컬페퍼', '헨리 윈덤', '존 서클링'],
        f: ['엘리너 애슈비', '마거릿 하트웰', '앤 페어팩스', '캐서린 컬페퍼', '조앤 윈덤', '앨리스 서클링'] },
      kids: { m: ['존', '윌리엄', '토머스', '리처드', '헨리', '에드워드', '로버트', '조지', '월터'], f: ['메리', '엘리자베스', '앤', '마거릿', '캐서린', '조앤', '앨리스', '제인'] } },
    NL: { look: { m: 'voc_pilot' }, name: '네덜란드', short: '네덜란드', label: '네덜란드 (암스테르담)', home: 24, lang: 3, lang2: 2, faith: 'C', culture: 'eu',
      desc: '청어잡이와 발트해 곡물로 살림을 불리는 저지대의 상인 도시들. 아직은 부르고뉴 공의 땅이다. 모국어 게르만어, 로망스어도 조금 한다.',
      lands: ['네덜란드', '네덜란드 동인도 회사', '네덜란드 서인도 회사', '부르고뉴'], cities: [24], owner: [[0, '네덜란드']], crown: '네덜란드 의회', rel: 'NL', ship: '할브 만',
      known: EU_KNOWN, reveal: EU_REVEAL.concat([[4, 55, 7]]),
      names: { m: ['빌럼 판데르메이르', '얀 더흐로트', '피터르 판레이던', '코르넬리스 더용', '디르크 판호른', '헨드릭 바커르'],
        f: ['마리아 판데르메이르', '안나 더흐로트', '카타리나 판레이던', '엘리사벳 더용', '마르흐리트 판호른', '헤이르트라위 바커르'] },
      kids: { m: ['얀', '빌럼', '피터르', '코르넬리스', '디르크', '헨드릭', '야코프', '헤릿', '클라스'], f: ['마리아', '안나', '카타리나', '엘리사벳', '마르흐리트', '트레인', '알레이다', '헤이르트라위'] } },
    OT: { look: { m: 'ottoman_pilot' }, name: '오스만 제국', short: '오스만', label: '오스만 (이스탄불)', home: 112, lang: 5, lang2: 2, faith: 'I', culture: 'arab',
      desc: '콘스탄티노플을 차지하고 지중해 동쪽을 호령하는 술탄의 제국. 이슬람의 항구와 성문이 열려 있지만, 그리스도교 나라들과는 사이가 차갑다. 모국어 아랍어, 로망스어도 조금 한다.',
      lands: ['오스만 제국'], owner: [[0, '오스만 제국']], crown: '오스만 궁정', rel: 'OT', ship: '괴케',
      known: { all: [2], ports: [0, 4], more: [78, 79, 81, 82, 83, 85] }, reveal: [[29, 41, 9], [24, 37, 8], [12, 38, 8], [0, 40, 7], [34, 44, 7], [32, 33, 7]],
      names: { m: ['메흐메트 카라자오을루', '아흐메트 토프추', '무스타파 데니즈지', '셀림 야즈즈', '하산 바르바로스', '케말 사르자'],
        f: ['아이셰 카라자오을루', '파트마 토프추', '제이넵 데니즈지', '휘마 야즈즈', '귈바하르 바르바로스', '하티제 사르자'] },
      kids: { m: ['메흐메트', '아흐메트', '무스타파', '셀림', '하산', '알리', '오스만', '무라트', '이브라힘'], f: ['아이셰', '파트마', '제이넵', '하티제', '휘마', '귈바하르', '에스마', '미흐리'] } },
    KR: { name: '조선', short: '조선', label: '조선 (한양)', home: 190, lang: 14, lang2: 7, faith: 'K', culture: 'asia',
      desc: '성종 임금이 다스리는 동쪽 끝의 나라. 맹선을 타고 한양에서 나선다. 명나라 항구는 외국 배를 들이지 않으니 교섭이 필요하고, 유럽은 아득히 멀다. 모국어 조선어, 중국어도 조금 한다.',
      lands: ['조선', '대한제국'], owner: [[0, '조선']], crown: '조선 조정', rel: null, ship: '해동청', shipType: 'maengseon', mate: 'kim', mateCall: '김 역관', look: { m: 'joseon_courier', f: 'soyoung' },
      known: { all: [], ports: [6, 9], more: [190, 226, 227, 228, 229] }, reveal: [[127, 36, 8], [123, 31, 7], [134, 34, 6], [119, 25, 5]],
      names: { m: ['해진 정', '무경 박', '윤걸 최', '도현 장', '재겸 윤', '세량 한'], f: ['서연 정', '소윤 박', '가희 최', '연화 장', '다온 윤', '채린 한'] },   // 「이름 성」 차례로 적는다 — 부를 때는 성이름(정해진)으로 붙는다 (create.js fullName)
      kids: { m: ['재현', '도윤', '서준', '해진', '무경', '윤걸', '세량', '경수', '태산'], f: ['서연', '소윤', '가희', '연화', '다온', '채린', '은솔', '해린'] } }
  };

  G.ZODIAC = [
    { name: '염소자리', from: [12, 22], stat: 'int' }, { name: '물병자리', from: [1, 20], stat: 'int' },
    { name: '물고기자리', from: [2, 19], stat: 'cha' }, { name: '양자리', from: [3, 21], stat: 'mar' },
    { name: '황소자리', from: [4, 20], stat: 'str' }, { name: '쌍둥이자리', from: [5, 21], stat: 'int' },
    { name: '게자리', from: [6, 22], stat: 'cha' }, { name: '사자자리', from: [7, 23], stat: 'mar' },
    { name: '처녀자리', from: [8, 23], stat: 'int' }, { name: '천칭자리', from: [9, 23], stat: 'cha' },
    { name: '전갈자리', from: [10, 23], stat: 'mar' }, { name: '궁수자리', from: [11, 22], stat: 'str' }
  ];
  G.zodiacOf = function (m, d) {
    var md = m * 100 + d, best = G.ZODIAC[0];
    for (var i = 1; i < G.ZODIAC.length; i++) {
      var z = G.ZODIAC[i];
      if (md >= z.from[0] * 100 + z.from[1]) best = z;
    }
    if (md >= 1222) best = G.ZODIAC[0];
    return best;
  };

  G.STATS = [
    { id: 'str', name: '체력' }, { id: 'int', name: '지력' }, { id: 'mar', name: '무력' }, { id: 'cha', name: '매력' }
  ];

  // ---------------------------------------------------------------- goods
  // cat: food drink spice luxury fiber cloth ore metal gem craft arms misc
  // p: base price per 통(unit); life: shelf life in days (0 = does not spoil); el: price elasticity vs distance
  G.GOOD_CATS = { food: '식량품', drink: '주류', spice: '향신료', lux: '기호품', fiber: '섬유', cloth: '직물', ore: '광석', metal: '귀금속', gem: '사치품', craft: '공예품', arms: '무기', misc: '기타' };
  G.GOODS = [
    { id: 'wheat', name: '밀', cat: 'food', p: 8, life: 240, el: 0.35 },
    { id: 'rice', name: '쌀', cat: 'food', p: 9, life: 240, el: 0.45 },
    { id: 'maize', name: '옥수수', cat: 'food', p: 9, life: 200, el: 0.6, nw: 1 },
    { id: 'beans', name: '콩', cat: 'food', p: 8, life: 260, el: 0.35 },
    { id: 'potato', name: '감자', cat: 'food', p: 8, life: 150, el: 0.6, nw: 1 },
    { id: 'fish', name: '어육', cat: 'food', p: 11, life: 70, el: 0.35 },
    { id: 'beef', name: '쇠고기', cat: 'food', p: 13, life: 50, el: 0.4 },
    { id: 'dairy', name: '유제품', cat: 'food', p: 14, life: 60, el: 0.45 },
    { id: 'sugar', name: '설탕', cat: 'food', p: 32, life: 0, el: 0.7 },
    { id: 'honey', name: '벌꿀', cat: 'food', p: 24, life: 0, el: 0.5 },
    { id: 'salt', name: '돌소금', cat: 'food', p: 15, life: 0, el: 0.5 },
    { id: 'olive', name: '올리브유', cat: 'food', p: 22, life: 300, el: 0.55 },
    { id: 'palmoil', name: '야자유', cat: 'food', p: 17, life: 300, el: 0.5 },
    { id: 'wine', name: '포도주', cat: 'drink', p: 26, life: 0, el: 0.6 },
    { id: 'brandy', name: '브랜디', cat: 'drink', p: 42, life: 0, el: 0.6 },
    { id: 'rum', name: '럼주', cat: 'drink', p: 36, life: 0, el: 0.6 },
    { id: 'beer', name: '맥주', cat: 'drink', p: 18, life: 120, el: 0.4 },
    { id: 'pepper', name: '후추', cat: 'spice', p: 55, life: 0, el: 1.0 },
    { id: 'clove', name: '정향', cat: 'spice', p: 80, life: 0, el: 1.15 },
    { id: 'nutmeg', name: '육두구', cat: 'spice', p: 90, life: 0, el: 1.15 },
    { id: 'cinnamon', name: '계피', cat: 'spice', p: 65, life: 0, el: 1.0 },
    { id: 'ginger', name: '생강', cat: 'spice', p: 42, life: 0, el: 0.9 },
    { id: 'allspice', name: '피멘트', cat: 'spice', p: 48, life: 0, el: 0.9, nw: 1 },
    { id: 'tea', name: '차', cat: 'lux', p: 55, life: 0, el: 1.0 },
    { id: 'coffee', name: '커피', cat: 'lux', p: 58, life: 0, el: 0.95 },
    { id: 'cacao', name: '카카오', cat: 'lux', p: 62, life: 0, el: 1.0, nw: 1 },
    { id: 'tobacco', name: '담배', cat: 'lux', p: 52, life: 0, el: 0.95, nw: 1 },
    { id: 'wool', name: '양모', cat: 'fiber', p: 20, life: 0, el: 0.5 },
    { id: 'cotton', name: '면화', cat: 'fiber', p: 18, life: 0, el: 0.55 },
    { id: 'silkraw', name: '생사', cat: 'fiber', p: 70, life: 0, el: 0.9 },
    { id: 'hemp', name: '마', cat: 'fiber', p: 16, life: 0, el: 0.45 },
    { id: 'woolcloth', name: '모직물', cat: 'cloth', p: 46, life: 0, el: 0.75 },
    { id: 'cottoncloth', name: '면직물', cat: 'cloth', p: 40, life: 0, el: 0.8 },
    { id: 'silk', name: '견직물', cat: 'cloth', p: 105, life: 0, el: 0.9 },
    { id: 'linen', name: '린네르', cat: 'cloth', p: 40, life: 0, el: 0.7 },
    { id: 'chintz', name: '편사', cat: 'cloth', p: 72, life: 0, el: 0.95 },
    { id: 'carpet', name: '융단', cat: 'cloth', p: 125, life: 0, el: 0.85 },
    { id: 'iron', name: '철광석', cat: 'ore', p: 15, life: 0, el: 0.45 },
    { id: 'copper', name: '동광석', cat: 'ore', p: 22, life: 0, el: 0.55 },
    { id: 'tin', name: '주석광석', cat: 'ore', p: 26, life: 0, el: 0.6 },
    { id: 'mercury', name: '수은', cat: 'ore', p: 60, life: 0, el: 0.7 },
    { id: 'coal', name: '석탄', cat: 'ore', p: 10, life: 0, el: 0.35 },
    { id: 'gold', name: '금', cat: 'metal', p: 175, life: 0, el: 0.55 },
    { id: 'silver', name: '은', cat: 'metal', p: 115, life: 0, el: 0.55 },
    { id: 'gems', name: '보석', cat: 'gem', p: 210, life: 0, el: 0.8 },
    { id: 'pearl', name: '진주', cat: 'gem', p: 150, life: 0, el: 0.85 },
    { id: 'coral', name: '산호', cat: 'gem', p: 85, life: 0, el: 0.9 },
    { id: 'amber', name: '호박', cat: 'gem', p: 78, life: 0, el: 0.85 },
    { id: 'jade', name: '비취', cat: 'gem', p: 135, life: 0, el: 0.9 },
    { id: 'ivory', name: '상아', cat: 'gem', p: 105, life: 0, el: 0.9 },
    { id: 'tortoise', name: '별갑', cat: 'gem', p: 90, life: 0, el: 0.9 },
    { id: 'rhino', name: '코뿔소 뿔', cat: 'gem', p: 140, life: 0, el: 1.0 },
    { id: 'fur', name: '모피', cat: 'gem', p: 82, life: 0, el: 0.8 },
    { id: 'ambergris', name: '용연향', cat: 'gem', p: 190, life: 0, el: 1.0 },
    { id: 'frankincense', name: '유향', cat: 'gem', p: 82, life: 0, el: 0.9 },
    { id: 'musk', name: '사향', cat: 'gem', p: 150, life: 0, el: 1.0 },
    { id: 'sandalwood', name: '백단향', cat: 'gem', p: 88, life: 0, el: 0.95 },
    { id: 'glass', name: '유리', cat: 'craft', p: 50, life: 0, el: 0.8 },
    { id: 'porcelain', name: '도자기', cat: 'craft', p: 115, life: 0, el: 0.95 },
    { id: 'leathergoods', name: '가죽제품', cat: 'craft', p: 44, life: 0, el: 0.7 },
    { id: 'jewelry', name: '장신구', cat: 'craft', p: 125, life: 0, el: 0.85 },
    { id: 'art', name: '미술품', cat: 'craft', p: 170, life: 0, el: 0.8 },
    { id: 'antique', name: '골동품', cat: 'craft', p: 145, life: 0, el: 0.8 },
    { id: 'guns', name: '총', cat: 'arms', p: 85, life: 0, el: 0.9 },
    { id: 'cannon', name: '대포', cat: 'arms', p: 130, life: 0, el: 0.9 },
    { id: 'timber', name: '목재', cat: 'misc', p: 12, life: 0, el: 0.4 },
    { id: 'dye', name: '염료', cat: 'misc', p: 52, life: 0, el: 0.8 },
    { id: 'hides', name: '피혁', cat: 'misc', p: 24, life: 0, el: 0.5 },
    { id: 'herbs', name: '약재', cat: 'misc', p: 68, life: 0, el: 0.85 },
    { id: 'horses', name: '말', cat: 'misc', p: 95, life: 180, el: 0.7 }
  ];
  G.GOOD = {}; G.GOODS.forEach(function (g, i) { g.idx = i; G.GOOD[g.id] = g; });
  // special regional demand multipliers (region index -> factor)
  G.GOOD_DEMAND = {
    silver: { 6: 1.6, 5: 1.25, 8: 1.3 }, gold: { 1: 1.1, 0: 1.1, 5: 1.2 }, horses: { 5: 1.7, 8: 1.3 },
    guns: { 3: 1.25, 5: 1.4, 8: 1.4, 9: 1.8, 10: 1.6 }, cannon: { 3: 1.2, 5: 1.4, 8: 1.4, 9: 1.6, 10: 1.5 },   // 아프리카(3) 총포 1.5·1.4 → 1.25·1.2: 리스본~카사블랑카 열흘에 본전의 131%가 남던 것
    woolcloth: { 3: 1.3, 5: 1.2, 10: 1.3 }, glass: { 3: 1.6, 10: 1.7, 8: 1.3 }, wine: { 10: 1.5, 3: 1.3 },
    coral: { 5: 1.5, 6: 1.3 }, ivory: { 5: 1.2, 6: 1.3 }, rhino: { 6: 1.5 }, musk: { 1: 1.2, 2: 1.2 },
    amber: { 2: 1.2, 4: 1.2 }, jade: { 6: 1.3 }, fur: { 6: 1.2, 4: 1.1 }, salt: { 3: 1.8 }, copper: { 5: 1.2, 3: 1.3 },
    wheat: { 3: 1.2 }, iron: { 3: 1.5, 10: 1.4 }, linen: { 10: 1.3 }
  };

  // ---------------------------------------------------------------- ships
  // 배의 종류·특성·목재는 js/data/ships.js 에 있다.

  // 바다의 위험 조정값 (sea.js) — 해적이 나타나는 빈도 배수, 폭풍 빈도 배수, 해적 통행료(가진 돈의 비율),
  // 사정해서 빠져나올 수 있는 재산 한도(소지금 + 금고)
  G.SEA_RISK = { pirate: 0.5, storm: 0.5, tollBase: 200, tollRate: 0.08, pleadMax: 10000 };

  // 밸런스 조정값 (2026-09-27 밸런스 패치) — 쓰는 곳은 괄호 안
  G.BALANCE = {
    // 생년 기록이 없는 동료의 입단 당시 추정 나이. 수첩에만 쓴다.
    mateAgeEstimate: { child: 12, young: 23, adult: 30, mid: 44, old: 65 },
    yard: {
      step: 1000, old: [0, 10000, 30000, 70000], finalCost: 70000, discount: 0.05, famePer: 2000,
      letterExtra: 0.2, letterDays: 60, goods: ['timber', 'hemp', 'copper'],
      // 선박의 등급과 통상 연도는 선종표를 따른다. 장인이 따로 없으면 다른 연구항에서 초빙한다.
      // 가문별 특별 건조. 일반 연구의 통상 연도 제한과 구별하고 도시의 작업 자리는 함께 쓴다.
      specialIntervalDays: 300, specialExtraPerShip: 0.20,   // 같은 선종의 건조 간격과 현재 보유 한 척당 선체값 할증
      special: {
        schooner: { ports: [0], master: 68, start: 1550, cost: 400000, cargo: [60, 50, 10], days: 150,
          field: 'ex', stat: 'found', target: 120, label: '발견', unit: '건' },
        clipper: { ports: [24], master: 23, start: 1580, cost: 800000, cargo: [90, 70, 20], days: 210,
          field: 'tr', stat: 'profit', target: 5000000, label: '누적 교역 이익', unit: '닢' },
        firstrate: { ports: [38], master: 29, start: 1635, cost: 1500000, cargo: [120, 40, 60], days: 300,
          field: 'bt', stat: 'wins', target: 40, label: '해전 승리', unit: '회' }
      },
      projects: {
        hcarrack: { ports: [0, 7], start: 1480, cost: 40000, cargo: [30, 10, 5], days: 60 },
        panokseon: { ports: [190, 226], master: 229, start: 1525, cost: 120000, cargo: [45, 15, 15], days: 90 },
        lgalleon: { ports: [0, 7], master: 28, start: 1535, cost: 200000, cargo: [60, 20, 20], days: 120 },
        frigate: { ports: [38, 24], master: 40, start: 1550, cost: 300000, cargo: [45, 35, 15], days: 120 },
        eastindiaman: { ports: [24, 38], master: 23, start: 1560, cost: 500000, cargo: [80, 30, 20], days: 180 },
        sloop: { ports: [38, 24], master: 40, start: 1580, cost: 80000, cargo: [20, 20, 5], days: 60 },
        shipline: { ports: [38, 24], master: 29, start: 1600, cost: 1000000, cargo: [100, 30, 50], days: 240 },
        carronade: { gear: true, lv: 4, ports: [38, 24], master: 44, cost: 30000, cargo: [5, 0, 25], days: 60 },
        michael: { gear: true, lv: 4, ports: [0, 7], master: 28, cost: 20000, cargo: [10, 0, 5], days: 45 }
      }
    },
    fossilSite: { difficulty: 3, value: 11000, radius: 0.55, specimenValue: 0.2 },
    shipwreck: { hp: 3, fatigue: 15, radius: 1.8, depth: 2, difficulty: 2, rumorMonths: 60, cabinBonus: 0.25 },
    einstein: {
      ivy: ['harvard', 'yale', 'princeton', 'columbia', 'upenn', 'brown', 'dartmouth', 'cornell'],
      affMin: 20, fame: 60   // 동행 항해사의 호감 기준과 바이올린을 받을 때의 사교 명성
    },
    storyBattleRetry: 30,   // 물러난 이야기 해전에 다시 도전할 수 있기까지 (일)
    poker: {
      antes: [100, 500, 1000, 5000], entryMultiple: 4,
      potBets: [{ id: 'quarter', label: '쿼터', share: 0.25 }, { id: 'half', label: '하프', share: 0.5 }, { id: 'full', label: '풀', share: 1 }],
      patron: { bluffChance: 0.08, callChance: 0.45, expensiveCall: 0.25 }
    },
    ruinMaze: {
      // 한 항해에서 다층으로 나오는 미궁마다 배정할 층수. 나머지는 1층이다.
      floorsByDifficulty: { easy: [2, 2, 3, 4], normal: [2, 3, 4, 5], original: [3, 3, 4, 5], hell: [3, 4, 4, 5, 6] },
      tiers: [{ width: 10, oldFloors: [2, 3], deadEnds: 2 }, { width: 11, oldFloors: [3, 5], deadEnds: 3 }, { width: 12, oldFloors: [4, 6], deadEnds: 4 }],
      legacyWidths: [4, 5, 6],
      // 옛 미궁의 적 확률과 전체 미궁의 함정 수를 정하는 누적 확률 (%).
      encountersByFloors: {
        1: { traps: [80] },
        2: { foe: 20, traps: [65, 95] },
        3: { foe: 30, traps: [55, 90] },
        4: { foe: 40, traps: [40, 80] },
        5: { foe: 50, traps: [25, 70] },
        6: { foe: 60, traps: [15, 60] }
      },
      attempts: 3, casualties: [10, 16], cacheGold: [4000, 10000], prizeGold: 100000,
      prizeItem: 'maze_goblin_seal', cacheItems: ['compass', 'regional_medicine_5'], raiders: [14, 20, 28],
      goblin: { str: 65, mar: 62, atk: 12, def: 5, skill: 2, style: 'bash' }
    },
    // 유적의 장치 3 — 추격 · 줄다리 · 암호 석판 · 세 알 꿰기 (js/games/puzzle3.js, 2026-12-17: 미궁 자리에 들어간다). 줄마다 ★1 · ★2 · ★3
    ruinPuzzles: {
      tries: [3, 3, 2],     // 기회: 놓치거나 막히거나 틀리면 하나씩 줄고, 다 쓰면 장치가 닫힌다
      undos: [3, 2, 1],     // 줄다리 · 세 알 꿰기의 「한 수 무르기」 횟수
      // 솜씨 보상: 첫 기회에 무르지 않고(추격은 가장 적은 수로 · 암호는 첫 답에) 풀면 chance 확률로 숨은 칸에서 금화 gold[0]~gold[1]닢(step 단위). 한 유적에서 한 번
      bonus: { chance: [0.3, 0.4, 0.5], gold: [8000, 12000], step: 500 },
      // 추격: 판 칸수 · 길목 수 · 덧길 · 빗길 · 출구 수 · 가장 적은 수의 범위 · 여유 수 · think: 곧장 쫓기만 해서는 못 잡는 판만
      chase: [
        { cols: 4, rows: 3, nodes: [8, 10], extra: 1, diag: 1, exits: 0, best: [3, 5], slack: 4 },
        { cols: 5, rows: 3, nodes: [11, 13], extra: 2, diag: 2, exits: 1, best: [4, 7], slack: 3, think: true },
        { cols: 6, rows: 4, nodes: [16, 19], extra: 3, diag: 3, exits: 2, best: [6, 10], slack: 3, think: true }
      ],
      // 줄다리: 섬 수 · 다리 수 범위 · 한 쌍에 다리가 0·1·3개일 비율(나머지는 2개) · luck: 아무렇게나 건너도 풀리는 비율의 범위 · loop: 떠난 섬으로 돌아오는 판도 낸다
      bridge: [
        { nodes: [3], bridges: [5, 6], none: 0, one: 0.2, three: 0.45, luck: [0.5, 0.9] },
        { nodes: [5, 6], bridges: [9, 12], none: 0.12, one: 0.32, three: 0.1, luck: [0.3, 0.55] },
        { nodes: [7, 8], bridges: [13, 17], none: 0.32, one: 0.32, three: 0.05, luck: [0.12, 0.38], loop: true }
      ],
      // 암호 석판: 보여 주는 짝 수 · 물음 수 · fixed: 자리마다 뜻이 같다 · reverse: 문양을 보고 수를 고르는 물음 수
      cipher: [{ examples: 8, asks: 2, fixed: true }, { examples: 8, asks: 2 }, { examples: 7, asks: 3, reverse: 1 }],
      // 세 알 꿰기: 판 크기 · 세 알 묶음 수 · luck: 아무렇게나 꿰어도 풀리는 비율의 범위
      beads: [{ w: 6, h: 6, pieces: 5, luck: [0.3, 0.8] }, { w: 7, h: 7, pieces: 8, luck: [0.15, 0.45] }, { w: 8, h: 8, pieces: 10, luck: [0.06, 0.25] }]
    },
    animalTracking: { landRadius: 0.65, seaRadius: 0.9, // 흔적 끝의 동물에게 다가가야 발견한다.
      // 발자국 따라가기 (js/art/animal_tracking.js A.follow): 앞으로 보이는 자국 수 · 밟았다고 치는 거리(뭍/바다) · 놀라 달아나는 때(진행)·가능성·측량 1당 줄어듦·달아나는 거리 · 끝까지 따라왔을 때 명성 +
      follow: { lookAhead: 5, stepR: 0.32, stepRSea: 0.55, boltAt: 0.8, bolt: 0.35, boltSurvey: 0.09, boltDist: 1.1, fame: 0.4 } },

    mateSeekSearch: { min: 3, limit: 3 }, // 여급의 항해사 수색: 이름 일부로 후보를 보여 준다.
    // 물건이 주는 능력치 (2026-11-02 베타 피드백 — rules.js R.itemStatOf). 제독은 소지품, 동료는 그 동료가 지닌 물건. 같은 능력치는 가장 높은 하나만 오른다(겹치지 않음), 능력치는 cap을 넘지 않는다.
    // 책 → 지력: bookBase에서 값(금화)이 bookSteps 단계를 하나 넘을 때마다 +1 · 값이 없는 기념품 책은 bookNoPrice · greatBooks(역사에 남은 귀한 책)는 +greatBonus · 최대 bookMax
    //   책이 아닌 갈래(기념품·특별품·도구·보물)라도 이름에 bookWords가 있으면 책으로 친다
    // 악기·장신구(jewelWords)·놀이 도구(toyIds, 보물이 아닌 물건은 이름의 toyWords) → 매력: chaBase에서 chaSteps 단계마다 +1 · 값이 없으면 chaNoPrice · 최대 chaMax
    // mateWeapon·mateArmor: 동료가 지닌 무기 가운데 공격이 가장 높은 것·갑옷 가운데 방어가 가장 높은 것을 이 배수로 결투·백병전 공격·방어에 더한다
    // ownerWeapon: 제 임자를 만난 무기 — { 동료 id: { 무기 id: 배수 } }. 그 동료가 그 무기를 지니면 공격이 이 배수가 된다 (2026-12-15 사용자 요청 「청룡언월도는 관우가 가지고 있으면 ×3」 — R.mateGear)
    itemStats: { cap: 100, bookBase: 2, bookSteps: [800, 1200, 1600, 2000, 2500, 3000], bookNoPrice: 5, bookMax: 10, greatBonus: 2,
      greatBooks: ['r_bulguksa', 'r_rosetta', 'r_qumranscrolls', 'r_greatlib', 'r_wisdom', 'r_louvre', 'principia', 'il_principe', 'r_hwaseong', 'r_mawangdui', 'r_celsus',
        'mh_corvina', 'r_reykholt', 'r_sankore', 'r_brendan', 'babur_page', 'luther_note', 'r_globe', 'r_sagres', 'r_casacontrat', 'r_potala', 'r_kharakhoto', 'fish_history',
        'r_haeinsa', 'sky_derev', 'sky_twosci', 'leo_notebook'],
      bookWords: ['『', '필사본', '경전', '두루마리', '사본', '수첩', '시집', '회고록', '조약문', '항해기', '표류기', '원고', '책', '탁본'],
      chaBase: 1, chaSteps: [600, 1200, 2000, 3000, 4500], chaNoPrice: 3, chaMax: 6,
      toyIds: ['cards', 'dice', 'tarocchi', 'chess', 'automaton', 'shipmodel'],
      toyWords: ['카드', '주사위', '체스', '장기판', '바둑', '인형', '장난감', '팽이', '윷', '쌍륙', '마작', '투호', '제기'],
      jewelWords: ['목걸이', '귀걸이', '귀고리', '반지', '팔찌', '브로치', '머리장식', '가슴장식', '관꾸미개', '왕관', '카메오', '구슬', '목고리', '비녀', '노리개', '리본',
        '목도리', '깃털 장식', '부채', '향수', '진주', '루비', '에메랄드', '사파이어', '장신구'],
      mateWeapon: 1, mateArmor: 1, ownerWeapon: { guan_yu: { r_guanyublade: 3 } } },
    // 해전의 첫 자리 (2026-11-02 사용자 요청 「해전 시작 거리를 넓혀서 처음부터 백병전으로 안 들어가게 균형 있게 배치」 — battle.js settleStartingShips)
    // separation: 두 함대 사이 (예전 1800은 상선을 못 잡았고 520은 붙자마자 백병전) · merchantSeparation: 달아나는 상선은 조금 가까이 (나포할 수 있게)
    // sepSteps·minSeparation: 해안이 좁아 자리가 없을 때 간격을 이 비율로 차례로 줄이되 이 끝까지만 · spacing·rowGap·perRow: 줄의 배 간격·두 줄 사이·한 줄 척수 · startJitter: 자리마다 흩뜨림(px)
    // 자동 접현은 개전과 첫 포성 뒤에 각각 기다린다. 일반 전술은 상대 내구가 autoBoardHp 이하일 때만 접현한다.
    fleetSize: 7,
    navalField: { startMargin: 120, radius: 3200, escapeClearance: 120, escapeFanSteps: 6, tacticRadius: 0.75, separation: 1700, merchantSeparation: 550, minSeparation: 850, sepSteps: [1, 0.85, 0.72, 0.6], spacing: 170, rowGap: 170, perRow: 7, startJitter: 14, monsterSeparation: 1050, lakeSeparation: 900, boardDelay: 15, boardAfterFire: 10, autoBoardHp: .6 },
    // 포격 기본 피해와 같은 배에 연이어 명중했을 때의 피해 감쇠. 압박은 해전 시간이 흐르면 풀린다.
    // 사거리의 기본값과 등급당 증가량을 함께 2.4배로 늘려 포별 거리 비율을 유지한다.
    navalGunnery: { damage: 0.66, rangeBase: 216, rangeStep: 132, pressureScale: 0.085, pressureRecovery: 0.055, rigCap: 0.38, rigSeconds: 10, mastBreak: 0.23, mastDrag: 0.12, burnSeconds: 10, burnK: 0.22 },
    // 속사포의 두 번째 포격까지 걸리는 해전 시간(초), 잠수 폭탄으로 잃는 최대 내구의 비율
    navalItems: { rapidDelay: 0.4, diveHull: 0.25 },
    // 다 빈치의 발명품. 제독이 지닌 동안만 적용한다. 공책은 itemStats의 귀한 책 규칙을 따른다.
    inventions: {
      leo_ornithopter: { sight: 0.5 },       // 육상 지도와 도시를 찾는 반경
      leo_parachute: { mountain: 0.5 },      // 산악에서 걷는 피로 감소
      leo_diving: { hull: 0.2 },             // 기함의 포격 내구 피해 감소
      leo_odometer: { cost: 0.15, sell: 0.05 }, // 탐험 경비 절감과 수입품 매각 가산
      leo_anemometer: { storm: 0.3 },        // 폭풍으로 잃는 선체 내구 감소
      leo_hygrometer: { keep: 0.5 },         // 교역품 보관 기간 연장
      leo_screw: { chart: 0.4 },             // 항해 중 해도 작성 반경
      leo_tank: { power: 0.2 }, leo_organ: { power: 0.2 }, // 제독대와 총병의 공격력
      leo_spit: { fatigue: 0.3 },            // 하루 식사로 덜어 주는 피로
      leo_waterwalk: { river: 0.5 }          // 강에서 줄어드는 속력의 회복 비율
    },
    // 아군이 적의 정뒤에서 좌우 45도 안으로 들어가면 직접 공격이 치명타가 된다.
    navalRearHit: { halfAngle: Math.PI / 4, damage: 1.5 },
    // 기함의 합주단이 아군 일제사격마다 연주할 확률. 첫 연주만 해전 시간으로 seconds 동안 이어진다.
    navalMusic: { minPlayers: 3, chance: 0.05, seconds: 10, cannonPower: 2, speed: 1.5 },
    navalFormation: { gap: 170, pace: 0.70, catchup: 0.38, settle: 25, lag: 110, lead: 1.8, wingDepth: 0.24 },
    // 해전에서 양쪽의 기본 속력은 종전의 두 배. 돛으로 받는 바람의 세기에 따라 최대 20%를 더한다.
    navalControl: { turn: 1.1, accel: 0.8, decel: 1, lateral: 0.22, turnSlow: 0.35, slowRadius: 100, speed: 2.8, windBoost: .2,
      orderTurn: 3.6, orderBrake: 0.18 }, // 후퇴·일제 공격 때 선회율(라디안/초)과 이전 진행 방향을 감속하는 시간(초)
    // 적의 생각 (js/scenes/battle.js enemyBrain · rakeApproach · loadedSide · spread — 2026-11-05)
    //   표적 점수 = 거리/사거리 + 남은 내구×hpW + 이미 노리는 동료 수×crowdW − 기함이면 flagW − 지금 표적이면 stickW (작을수록 고른다), retarget초마다
    //   guardHp: 제 기함이 이만큼 아래로 부서지면 guardR 안의 배가 기함을 때리는 배를 막는다 · boardHp: 이만큼 아래로 부서진 배에는 갈고리를 건다
    //   routChance: 해적·상선이 기함을 잃으면 달아날 확률 · navyFlee: 해군도 이만큼 아래로 부서지면 물러난다
    //   pirateClose: 해적이 서는 거리(사거리 배) · hurtClose: 반 넘게 부서진 배는 거리를 둔다
    //   rake*: 우리 현측 앞(옆 ±rakeArc)이면 뱃머리·고물 쪽 사거리×rakeR 자리로 돌아 든다 (사거리×rakeFar 안에서)
    //   swapT·readyT·swapHold: 표적 쪽 포가 swapT초 넘게 남고 반대쪽이 readyT초 안이면 돌아선다 (swapHold초 그대로) · sepR·sepK: 동료와 간격
    navalAI: { hpW: 0.8, crowdW: 0.3, flagW: 0.5, stickW: 0.35, retarget: 1.6, guardHp: 0.5, guardR: 700, boardHp: 0.35, routChance: 0.6, navyFlee: 0.12,
      pirateClose: 0.8, hurtClose: 1.15, rakeArc: 0.7, rakeR: 0.6, rakeFar: 2.2, swapT: 1.2, readyT: 0.3, swapHold: 3, sepR: 130, sepK: 1.2 },
    pirateSurrender: { base: 0.22, damage: 0.3, crewLoss: 0.18, pressure: 0.12, near: 800, min: 0.12, max: 0.8 },
    // 산지에서 먼 시장의 운송·희소 가치. 가까운 산지가 있으면 그 거리만 쓰므로 우회 항해로 값이 뛰지 않는다.
    oceanTrade: { premium: [1, 1, 1.08, 1.3, 1.85, 2.5], bulkDemand: 0.5 },
    // 실제 산지에서 사서 먼 소비 시장에 파는 몫만 웃돈과 수요 우대를 받는다. 거리 단위는 REGION_DIST.
    directTrade: { minDistance: 4, premium: 0.10, demand: 0.30 },
    // 교역 성장·도시 사업·왕실 승급의 조정값.
    // shipPrices: 배 종류별 값 덮어쓰기 {id: 값}. 0.306에서 중대형 배를 2.5~4배로 올렸다가 0.310에서 되돌렸다 —
    //   돈이 곧 발견 경쟁의 시간이라 새로 시작한 제독만 묶였다(베타 피드백 #138·#139). 비워 두면 js/data/ships.js의 값.
    shipPrices: {},
    // 돛 모양·문양·염색: 기본 선가 비율/최저 제작비 + 돛대별 공임, 항구의 배 물가 적용.
    sailRefit: {
      // 제작비가 높은 갈래일수록 한 등급씩 높다. 한 배에 한 번만 적용한다.
      grade: { plain: 0, stripe: 1, pirate: 2, nation: 3, noble: 4, royal: 5 },
      speedPerGrade: .01,
      shapeMin: 6000, shapeRate: .22, shapeMast: 1800,
      clothMin: 1500, clothRate: .04, clothMast: 600, patternMast: 450,
      legacyMastMin: 2500, legacyMastRate: .08,
      designMin: { plain: 2000, stripe: 4000, nation: 10000, royal: 22000, noble: 18000, pirate: 7000 },
      designRate: { plain: .04, stripe: .08, nation: .15, royal: .30, noble: .25, pirate: .12 }
    },
    commerce: {
      // 출자 문턱: 0.310에서 0.305 값으로 되돌렸다. 가까운 희귀품 반복(카사블랑카 용연향)은 rareInvestK(희귀품을 여는 등급 ×2.5)와 재고 한도가 막는다.
      investLevels: [0, 4000, 12000, 30000, 70000, 150000], oldLevels: [0, 4000, 12000, 30000, 70000, 150000],
      cityStep: 0, rareInvestK: 2.5, buyPerLv: 0.03, sellPerLv: 0.03, putMax: 1000000, fameDiv: 8000, operatingReserve: 0.25,
      projects: {
        production: { name: '생산시설', costs: [25000, 65000, 160000], stock: 0.1, recovery: 0.18, demand: 0, desc: '산지·중계 공급망을 보강한다. 단계마다 공급 한도 10%, 하루 입하량 18% 증가' },
        warehouse: { name: '상관·창고', costs: [20000, 55000, 140000], stock: 0.25, recovery: 0, demand: 0, desc: '교역소 저장 시설을 넓힌다. 단계마다 공급 한도 25% 증가. 제독의 화물 보관함과는 별개' },
        distribution: { name: '판로 개척', costs: [30000, 80000, 190000], stock: 0, recovery: 0, demand: 0.18, desc: '상인·공방과 판로를 넓힌다. 단계마다 시장이 받아 줄 물량 18% 증가' }
      },
      // farK: 유럽(이베리아·북유럽·지중해)에서 먼 산지의 공급 한도 배수 — 거리 0~5 (아프리카 2 · 인도·아메리카 3 · 중국·동남아 4 · 일본 5).
      //   원양 항해는 몇 달을 들여 가므로 한 항구에서 짐칸을 채울 수 있어야 한다 (베타 피드백 #139). 회복 속도도 같은 비율로 빨라진다.
      //   한도가 farRareCap 이하인 희귀품(용연향·코뿔소 뿔·사향)은 늘리지 않는다.
      supply: { default: { cap: 1, days: 22 }, min: 50, rareMin: 24, rareInvestCap: 0.5, farK: [1, 1, 1, 1.6, 1.8, 2.2], farRareCap: 0.4,
        cats: { food: { cap: 1.4, days: 12 }, drink: { cap: 1.15, days: 16 }, fiber: { cap: 1.25, days: 16 },
          ore: { cap: 1.2, days: 20 }, metal: { cap: 1, days: 24 }, arms: { cap: 0.9, days: 28 },
          gem: { cap: 0.65, days: 32 }, lux: { cap: 0.8, days: 28 } },
        goods: { ambergris: { cap: 0.32, days: 42 }, rhino: { cap: 0.32, days: 42 }, musk: { cap: 0.4, days: 38 },
          gold: { cap: 0.65, days: 32 }, silver: { cap: 0.8, days: 28 }, gems: { cap: 0.45, days: 38 }, pearl: { cap: 0.5, days: 35 } } },
      priceHalfDays: 25, supplyWaitDays: 3, mateWageK: 1,   // 동료 급료 배수 (0.306의 3배를 0.310에서 되돌림)
      court: { tribute: [30000, 65000, 120000, 220000, 380000, 650000, 1000000, 1500000], honorK: 0.65,
        intervals: [120, 180, 240, 300, 365, 450, 540, 720], globalInterval: 90,
        diplomaticFunds: [0, 2000, 8000, 18000, 40000, 80000, 140000, 220000],
        supply: [40, 70, 110, 160, 220, 300, 400, 520], ships: [2, 3, 3, 4, 5, 6, 7, 8],
        exhibitStep: 2, exhibitMax: 3, offerDays: 120, taskYears: [2, 2, 2, 3, 3, 3, 4, 4] }
    },
    sakoku: { restrict: 16350101, portuguese: 16390801, dejima: 16410501, silverBan: 16680101, nagasaki: 191, stock: 0.6, routeK: 0.35, transitionK: 0.2 },
    imjinEnd: 15990101, // 노량은 1598년. 1599년부터 새 전쟁 사건·봉쇄를 끝낸다.
    // 도시 점령은 성문 돌파와 별개. 첫 수비대와 두 차례 증원군을 모두 격퇴해야 한다.
    // 상인이 아는 세상 (G.Frontier.heard — 2026-11-19): 먼 땅 상인이 유럽의 항로 발견과 상관없이 아는 오랜 교역권 (문화권 번호 G.REGIONS)
    //   3 동·남아프리카(스와힐리 해안) · 4 중근동 · 5 인도 · 6 동아시아 · 7 중앙아시아 · 8 동남아시아 · 9 일본 · 10 아메리카. 옛 세상(이베리아·북유럽·지중해·북/서아프리카)은 항로 표로 정한다
    merchantKnows: { 3: [4, 5], 4: [7], 5: [3, 4, 6, 7, 8], 6: [5, 7, 8, 9], 7: [4, 5, 6], 8: [5, 6, 9], 9: [6, 8], 10: [] },
    conquest: {
      from: 15101125, joseonFrom: 15920523, notoriety: 15,
      // 점령에 성공하면 (2026-11-10 사용자 요청 — 「점령해도 명성 변화가 없어 아쉽다」 피드백): 전투 명성 small/medium/large 이상, 악명 +notorietyWin (시도할 때의 +notoriety와 따로)
      //   대도시는 도시에 따라 더: 왕궁(P) +palace · 제국의 중심(E) +empire · 항구 도시 +port · 특산물이 goodsFrom개를 넘으면 하나마다 +goods
      reward: { small: 1000, medium: 1500, large: 2000, palace: 500, empire: 500, port: 300, goods: 300, goodsFrom: 2, notorietyWin: { small: 10, medium: 15, large: 20 } },
      // 지역 항로가 먼저 알려져야 점령을 시도한다. 지중해·중근동·서아프리카는 처음부터 알려진 땅.
      regionRoutes: { 5: 'indiaroute', 6: 'china', 7: 'indiaroute', 8: 'malacca', 9: 'zipang', 10: 'westroute' },
      // 같은 문화권 번호 안의 바다를 구별한다. 위에서부터 먼저 맞는 구역을 쓴다.
      routeAreas: [
        { region: 3, lat: [-90, -10], disc: 'capegood' },
        { region: 3, lon: [30, 180], disc: 'capegood' },
        { region: 8, lon: [130, 180], lat: [-90, -10], disc: 'australia' },
        { region: 8, lon: [110, 180], disc: 'spiceis' },
        { region: 8, lon: [104, 180], lat: [-90, 0], disc: 'spiceis' },
        { region: 10, lon: [-180, -110], disc: 'newstrait' },
        { region: 10, lon: [-180, -65], lat: [-90, 0], disc: 'newstrait' }
      ],
      waves: { small: [1000, 500, 500], medium: [8000, 4000, 4000], large: [25000, 15000, 15000], capital: [40000, 30000, 30000], holy: [40000, 40000, 40000] },
      // 주요 수도는 국가 방위군이 계속 집결하므로 점령할 수 없다. 교역항의 궁전(P)과 구별한다.
      capitals: ['북경', '남경', '한양', '쿄토', '이스탄불', '카이로', '델리', '비자야나가르', '아유타야', '타브리즈', '이스파한', '사마르칸트', '테노치티틀란', '쿠스코']
    },
    // 직업의 잠재 특성: 새 발견·실제 거래·실제 전투에만 적용한다. 하루 한도는 저장에 남는다.
    career: {
      explorer: { fatigue: 2, daily: 4 },
      digger: { rate: 0.05, perFind: 20, daily: 40 },
      hunter: { rate: 0.1, daily: 1 },
      conq: { boarding: 0.04 },
      miss: { discipline: 2, fatigue: 2, daily: 1 },
      merchant: { rate: 0.01, daily: 30 },
      soldier: { discipline: 80, accuracy: 0.02 }
    },
    // 명성 업적은 일회성 금화·칭호만 준다. 명성/능력 배수는 없어 연쇄 보상과 힘의 격차를 막는다.
    // 재산 업적 (사용자 요청 2026-11-01): 소지금 + 금고 예금이 문턱에 이르면. 보상은 교역 명성과 칭호 — 금화를 주면 다음 문턱을 밀어 주므로 주지 않는다
    wealthAchievements: { steps: [1000000, 10000000, 100000000, 10000000000], fame: [300, 800, 2000, 5000] },
    // 해방자: 현재 동료가 한 명 이상이고 전원 아프리카 흑인 항해사일 때. 제독·일반 선원 수는 판정하지 않는다.
    liberatorAchievement: { minCrew: 1, fame: 2000, notoriety: -20 },
    // 혼인 정원 업적: 현재 아내 모두의 실제 혼인일을 살핀다. 정원은 wives.maxSpouses를 공유한다.
    discVoice: { w: [0.3, 0.4, 0.3] },   // 발견·독서에서 말하는 동료 1·2·3명의 선택 가중치
    marriageAchievements: { years: 3, youngMin: 20, youngMax: 29, elderMin: 70 },
    voyageAchievements: { familyDays: 90, circDays: 80, minCompanions: 1 },   // 가족만 탄 실제 항해 3개월(90일) · 세계일주 귀환 80일 이내
    tradeDeals: {
      min: 777777, kingNeed: 4, fame: 600, kingFame: 3000, kingGold: 200000,
      areas: [
        { id: 'eu', name: '유럽', title: '유럽의 큰손' },
        { id: 'as', name: '북방 유라시아', title: '북방 유라시아의 큰손', scope: '러시아·중앙아시아·몽골·조선·중국·일본' },
        { id: 'oc', name: '인도·태평양', title: '인도·태평양의 큰손', scope: '홍해·아라비아·페르시아만·인도·동남아시아·오세아니아·폴리네시아' },
        { id: 'am', name: '아메리카', title: '신대륙의 큰손' },
        { id: 'af', name: '아프리카', title: '아프리카의 큰손' }
      ]
    },   // 교역권별 단일 매각 이익과 교역왕에 필요한 권역 수 — js/systems/tradeking.js
    fameAchievements: {
      totalGold: [300, 600, 1200, 2000, 3000, 4000, 6000, 8000, 10000],
      branchSteps: [20000, 150000, 650000], branchGold: [300, 1000, 2500],
      balanced: 20000, balancedGold: 1500
    },
    // 발견물 완성: 전체 1개·종류별 12개. 보상은 각 업적을 처음 이룰 때만 준다.
    discoveryAchievements: { allGold: 200000, allFame: 5000, kindGold: 25000, kindFame: 1000 },
    // 지리상의 발견 보상 배수 (2026-11-10 사용자 요청 — 예전보다 명성·돈 1.8배): fame → 발견 명성(G.Disc.fameFor: 찾을 때·보고·발표·확인 의뢰),
    //   gold → 후원자 성공 보수·계약 없는 보고 사례금(sponsor.js offerFor)과 찾을 때 건지는 값어치(discovery.js). 선금·명명권 값은 그대로
    discoveryReward: { fame: 1.8, gold: 1.8 },
    // 조선 출발 해도의 뱃길 길이(게임 지도상의 도)에 따른 발견·보고 명성.
    joseonRouteFame: { base: 0.35, perDegree: 0.006, max: 2.15 },
    // 동물·식물(생물) 발견의 명성 차등 (2026-11-19 사용자 요청 「명성을 거리나 희귀도에 따라 차등으로 업그레이드」 — js/systems/discovery.js D.bioK)
    //   배수 = (1 + 고향에서 떨어진 거리° × dist.per, 많아야 dist.max) × (1 + 난이도 pw[1~5] 몫 + 책으로만 나오는 것 book + 전설의 짐승 legend)
    //   고향 가까운 흔한 생물은 그대로(×1), 먼 땅의 희귀한 생물일수록 오른다 (예: 리스본 출신이 아마존 pw4 = ×1.5 × 1.3 ≈ ×1.9)
    bioFame: { dist: { per: 0.01, max: 0.8 }, pw: [0, 0, 0.05, 0.15, 0.3, 0.5], book: 0.2, legend: 0.25 },
    // 고향 문화권에 따른 발견 명성 (2026-11-24 사용자 요청 — js/systems/discovery.js D.homeK)
    //   처음 국적이 유럽(오스만 포함)이면 eu, 동아시아면 ea. 발견물 지역(G.REGIONS 번호)마다 배수 — 고향에서 이미 아는 것 ↓, 처음 듣는 먼 문명 ↑.
    //   지역: 0 이베리아 1 북유럽 2 지중해 3 아프리카 4 중근동 5 인도 6 동아시아 7 중앙아시아 8 동남아시아 9 일본 10 아메리카 (적지 않은 지역은 ×1)
    //   생물(creature)은 bioFame이 이미 고향에서의 거리로 매기므로 뺀다.
    homeFame: {
      nations: { PT: 'eu', ES: 'eu', FR: 'eu', EN: 'eu', NL: 'eu', IT: 'eu', VE: 'eu', GE: 'eu', HA: 'eu', HRE: 'eu', DE: 'eu', DK: 'eu', NO: 'eu', SE: 'eu', PL: 'eu', RU: 'eu', HU: 'eu', GR: 'eu', PAPAL: 'eu',
        OT: 'eu', TR: 'eu',
        KR: 'ea', CN: 'ea', JP: 'ea', RY: 'ea' },
      regionSphere: { 0: 'eu', 1: 'eu', 2: 'eu', 6: 'ea', 9: 'ea' },   // 표에 없는 국적은 고향 도시의 지역으로
      names: { eu: '유럽', ea: '동아시아' },
      eu: { 0: 0.55, 1: 0.55, 2: 0.55, 4: 0.8, 6: 1.4, 9: 1.4, 8: 1.15, 7: 1.1 },
      ea: { 6: 0.55, 9: 0.55, 8: 0.85, 7: 0.85, 5: 0.9, 4: 1.2, 3: 1.1, 0: 1.4, 1: 1.4, 2: 1.4 },
      skip: { creature: 1 }
    },
    // 맞바람 (js/core/rules.js sailEff·shipSpeed·fleetMotion)
    // sq: 사각돛 효율 꺾은선 [바람과 이루는 각(0 = 뒤바람, 180 = 정면 맞바람), 효율] — 예전에는 110°에서 0.29, 135° 넘으면 0.07이라
    //     비싼 사각돛 대형선(프리깃·대형 갤리온)이 맞바람에서 카라벨의 40%밖에 못 갔다. 순풍 쪽(0~60°)은 그대로.
    // tack: 지그재그로 거슬러 오를 때 다리 속력 가운데 목적 방향으로 남는 몫 = base + 항해술(0~3) × perNav (최대 max)
    upwind: { sq: [[0, 1], [60, 0.9], [110, 0.62], [140, 0.11], [180, 0.11]], tack: { base: 0.92, perNav: 0.02, max: 0.98 } },
    // 삭구 개량 (조선소 「개조」 — js/city/shipyard.js): 차례로 한 단씩. 값 = 배 기본값 × cost, 그 조선소의 조선 기술 lv 이상
    //   up: 맞바람 쪽(바람과 80°→115°에 걸쳐 차오름) 돛 힘 +비율 · beam: 옆바람(45°~150°) +비율 · cap: 적재량 비율 변화
    //   삼각돛·살돛뿐인 배는 맞바람이 원래 강하므로 up·beam의 절반만 (사각돛 비율만큼 온전히)
    rigging: [
      { id: 'jib', name: '앞삼각돛 달기', up: 0.12, beam: 0, cap: 0, cost: 0.08, lv: 1, desc: '뱃머리 사장에 세로돛(지브)을 단다. 바람을 거슬러 오를 때 뱃머리를 바람 쪽으로 붙들어 준다.' },
      { id: 'cut', name: '돛 재단·밧줄 개량', up: 0.08, beam: 0.04, cap: 0, cost: 0.12, lv: 3, desc: '돛을 평평하게 새로 마름질하고 활대를 더 돌릴 수 있게 밧줄을 고친다. 옆바람에도 조금 빨라진다.' },
      { id: 'keel', name: '용골 보강', up: 0.08, beam: 0, cap: -0.04, cost: 0.16, lv: 4, desc: '용골을 깊게 덧대어 배가 바람에 옆으로 밀리지 않게 한다. 바닥짐이 늘어 적재량이 조금 준다.' }
    ],
    // 제독 만들기 (scenes/create.js) — 나이가 많을수록 보너스가 많다.
    // 능력 보너스 = statPts + (나이 − 18) × statPerYear (체력·지력·무력·매력에 나눠 줌, 한 능력 statMax까지)
    // 특기 점수 = 3 + (나이 − 18) ÷ 4 + 지식 보너스(지력 knowFrom부터 knowStep마다 +1, 최대 knowMax · 지력 knowTop 이상이면 knowTopPts)
    create: { statPts: 4, statPerYear: 0.5, statMax: 99, knowFrom: 40, knowStep: 15, knowMax: 3, knowTop: 99, knowTopPts: 4 },
    // 능력치 성장 (js/systems/growth.js) — 설득·거래·전투·일기토·미식·사교 경험이 능력치(체력·지력·무력·매력)에 쌓인다. 2026-10-18
    //  · 능력 1이 오르는 데 드는 경험 = base × (능력이 knee 아래면 1, 위면 e^((능력−knee)/curve)) × (top 이상이면 topK) × (99→100은 lastK)
    //    예) base 120: 50→51 120 · 60→61 120 · 70→71 326 · 80→81 887 · 90→91 2,410 · 95→96 7,948 · 99→100 47,426
    //  · 한 능력에 하루 dayCap · 한 해 yearCap까지만 쌓인다 (같은 일을 되풀이해 몰아서 키우지 못하게) — 한 해 900이면
    //    60→70 약 2년 · 70→80 약 6년 · 80→90 약 16년 · 90→95 약 16년 · 95→99 약 41년 · 99→100 약 53년 (해마다 한도를 꽉 채워도)
    //    — 18세부터 62년을 날마다 한도까지 채워도 97~99에서 멈춘다: 80세 전에 경험만으로 100이 되는 일은 없다 (tests/growth_smoke.js)
    //  · kinds: 경험 갈래 → 능력에 나눠 주는 몫 · pts: 일마다 얻는 경험
    //  · 사건(event): 능력이 eventCap 아래면 곧바로 +1, 그 위면 eventPts만큼의 경험으로
    growth: {
      base: 120, knee: 60, curve: 10, top: 95, topK: 2, lastK: 4, dayCap: 45, yearCap: 900, eventCap: 85, eventPts: 160,
      kinds: {
        persuade: { name: '설득', icon: 'scroll', to: { cha: 0.7, int: 0.3 } },
        trade:    { name: '거래', icon: 'coin',   to: { int: 0.6, cha: 0.4 } },
        battle:   { name: '전투', icon: 'cannon', to: { mar: 0.5, str: 0.3, int: 0.2 } },
        duel:     { name: '일기토', icon: 'sword', to: { mar: 0.6, str: 0.4 } },
        food:     { name: '미식', icon: 'bread',  to: { str: 0.6, cha: 0.2, int: 0.2 } },
        social:   { name: '사교', icon: 'heart',  to: { cha: 0.8, int: 0.2 } }
      },
      pts: {
        persuadeOk: 14, persuadeFail: 4,          // 후원자 설득·교섭·반란 설득·수비대 교섭·빚 독촉(말로)·궁정 교섭·일기토 설득
        buy: [1, 6, 4000],                        // 사기: 최소·최대, 금화 4,000닢마다 +1
        sell: [2, 18, 1500], sellLoss: 1,         // 팔기: 이익 1,500닢마다 +1 (밑지고 팔면 1)
        haggle: 6,                                // 값 깎기 성공
        battleWin: 30, battleLose: 10, battleFlee: 3, battlePerShip: 6,   // 해전: 이기면 30 + 적 배 한 척마다 6
        landWin: 18, landLose: 6,                 // 육상전
        duelWin: 26, duelLose: 9, duelFlee: 2,    // 제독이 직접 나선 일기토
        meal: [6, 10, 16, 22], mealNew: 2,        // 식당: 음식 등급(0~3)마다, 처음 먹는 음식은 ×2
        social: [1, 24]                           // 사교 명성을 얻을 때: √(명성)×2 (최소·최대)
      }
    },
    homeTools: ['compass', 'sextant'],   // 처음 떠나는 도시(제독의 고향) 시장에 늘 있는 항해 도구 — 연도(from)·지역·그날 물량과 상관없이 (js/city/misc.js MK.stock)
    marketCollections: {
      "collect_jewel10": {"type": "jewels", "need": 10, "fame": 150, "gold": 5000},
      "collect_jewel25": {"type": "jewels", "need": 25, "fame": 350, "gold": 15000},
      "collect_jewel50": {"type": "jewels", "need": 50, "fame": 1000, "gold": 80000},
      "collect_jewel_regions": {"type": "regions", "need": 11, "fame": 600, "gold": 30000},
      "collect_legend_jewels": {"type": "legend", "need": 6, "fame": 1200, "gold": 100000},
      "collect_medicine5": {"type": "medicine", "need": 5, "fame": 150, "gold": 3000},
      "collect_medicine10": {"type": "medicine", "need": 10, "fame": 350, "gold": 10000},
      "collect_medicine20": {"type": "medicine", "need": 20, "fame": 800, "gold": 40000},
      "collect_market70": {"type": "all", "need": 70, "fame": 1800, "gold": 150000}
    }, // 시장 수집 업적: 종류 수·명성·금화는 이 표에서 조정
    marketMedicineDays: 7, marketMedicineChance: 0.55, marketLegendChance: 0.035, // 약은 시장 전체에 0~1개, 전설 장신구는 드물게 한 점 입고
    marketInstrumentMax: 3, marketInstrumentDays: 7, // 악기는 시장마다 최대 세 종류만 진열하고, 게임 속 일주일마다 무작위로 교체한다.
    // 선수상: 함대에서 가장 센 덕 + 나머지 배의 덕 × figRest (R.fleetBonus). 폭풍 빈도는 stormFloor 아래로 줄지 않는다 (sea.js)
    figRest: 0.25, stormFloor: 0.35, stormDmgCut: 0.3,
    // 흩어진 그리스 성소의 보상. 선수상은 장착, 무기·갑옷은 착용해야 적용된다.
    // 공작 브로치는 전용 매력 +11. 같은 능력치는 가장 높은 물건 하나만 적용.
    figSupplyCap: 0.20,
    olympianApostles: {
      nearCity: 0.65, retryDays: 1, puzzleLevel: 2, loyal: 80, wage: 110,
      duel: { atk: 35, def: 24, skill: 2 }, land: { n: 30, party: 36 },
      naval: { type: 'caravel', gun: 'saker', crew: 48, crewK: 0.60, gunK: 0.65, power: 0.4 },
      melody: { notes: 5, lengths: [6, 10, 15, 20], showMs: 2600, extraNoteMs: 260, mistakes: 2 },
      pilgrimage: { fame: 800, gold: 50000 }, companions: { fame: 1000, gold: 60000 }
    },
    uninvitedApostles: {
      retryDays: 7, deferDays: 1, wage: 120, loyal: 75, survivalCrew: 3, returnCrewK: 0.3,
      openMargin: 1.2, openRadius: 0.45, probes: 8,
      hpShare: [0.48, 0.40], minHp: 160, maxHp: 900, fame: [70, 100],
      waves: [['ghost-ship', 'kraken'], ['ghost-ship', 'kraken', 'sea-serpent']],
      rewards: { cupCha: 8, keyInt: 8, tridentAtk: 41, cupPrice: 3200, keyPrice: 3600, tridentPrice: 6800 }
    },
    olympianRelics: {
      pergusa: { supply: 0.08, morale: 0.03 },
      hermescave: { spd: 0.05, luck: 0.02 },
      yria: { morale: 0.08, luck: 0.02 },
      heraion: { gv: 18, price: 2800, statBonus: { k: 'cha', v: 11 } },
      hephaistia: { def: 41 },
      aretias: { atk: 41, style: 'thrust' },
      vesta: { hp: 0.05, morale: 0.06 }
    },
    // 피로 60을 넘으면 속력 × (1 − (피로 − 60) / fatigueDiv) → 피로 100에서 75% (R.fleetMotion)
    fatigueDiv: 160,
    // 선원이 최소 인원 × spareWatch 이상이면 교대가 넉넉해 하루 피로가 spareRest만큼 덜 쌓인다 (sea.js runDay)
    spareWatch: 1.3, spareRest: 0.3,
    // 괴혈병: 출항 뒤 scurvyOnset일부터 번진다. 의술 1마다 scurvyMed일, 과학 1마다 scurvySci일 늦춘다.
    // 번지는 빠르기 × max(0.35, 1 − 0.18 × 의술 − 0.08 × 과학). 의술은 배에 탄 동료 누구의 것이든 쓴다 (R.medSkill)
    scurvyOnset: 40, scurvyMed: 8, scurvySci: 4,
    // 괴혈병이 번지는 가속(하루마다 더해지는 양)과, 괴혈 18을 넘었을 때 하루에 쓰러지는 선원 비율(× 괴혈/18, 이틀에 한 번)
    scurvyGrow: 0.03, scurvyDeath: 0.007,
    limeDays: 60,   // 자동 배급한 라임의 예방 기간 (배급 당일 포함)
    crewPetAntics: { chance: 0.02 },   // 두 동물의 장난: 해당 조합을 데리고 있으면 하루 한 번 2%
    petTowns: { parrot: [215, 214, 216], budgie: [317], lemur: [103], gibbon: [162], tarsier: [171], snowmonkey: [297, 193] },
    bankMonthlyRate: 0.003,   // 예금 원금에만 붙는 월 이자
    donation: { goldPerFame: 1000, goldPerNotoriety: 200 },   // 기부로 기본 사교 명성 1을 얻거나 악명 1을 낮추는 금액
    crewPetRecovery: { fatigue: 65, chance: 0.04, fatigueDrop: 10, disciplineGain: 5, cooldown: 14,
      pets: [
        { id: 'shiba', item: 'r_shiba_baby', name: '시바견', group: 'dog' },
        { id: 'pug', item: 'r_pug_baby', name: '퍼그', group: 'dog' },
        { id: 'corgi', item: 'r_corgi_baby', name: '웰시코기', group: 'dog' },
        { id: 'shihtzu', item: 'r_shihtzu_baby', name: '시츄', group: 'dog' },
        { id: 'dachshund', item: 'r_dachshund_baby', name: '닥스훈트', group: 'dog' },
        { id: 'papillon', item: 'r_papillon_baby', name: '파피용', group: 'dog' },
        { id: 'siamese', item: 'r_siamese_baby', name: '샴고양이', group: 'cat' },
        { id: 'russianblue', item: 'r_russianblue_baby', name: '러시안 블루', group: 'cat' },
        { id: 'persian', item: 'r_persian_baby', name: '페르시안 고양이', group: 'cat' },
        { id: 'angora', item: 'r_angora_baby', name: '터키시 앙고라', group: 'cat' },
        { id: 'koreancat', item: 'r_koreancat_baby', name: '코리안 숏헤어', group: 'cat' },
        { id: 'vancat', item: 'r_vancat_baby', name: '반 고양이', group: 'cat' },
        { id: 'manul', item: 'r_manul_baby', name: '마눌들고양이', group: 'cat' },
        { id: 'parrot', item: 'r_parrot_baby', name: '앵무새', group: 'bird' },
        { id: 'budgie', item: 'r_budgie_baby', name: '사랑앵무', group: 'bird' },
        { id: 'lemur', item: 'r_lemur_baby', name: '알락꼬리여우원숭이', group: 'monkey' },
        { id: 'gibbon', item: 'r_gibbon_baby', name: '흰손긴팔원숭이', group: 'monkey' },
        { id: 'tarsier', item: 'r_tarsier_baby', name: '필리핀안경원숭이', group: 'monkey' },
        { id: 'snowmonkey', item: 'r_snowmonkey_baby', name: '일본원숭이', group: 'monkey' },
      ] },
    ratGuards: ['cat', 'r_siamese_baby', 'r_russianblue_baby', 'r_persian_baby', 'r_angora_baby', 'r_koreancat_baby', 'r_vancat_baby'],
    // 열병·바다 괴물·유령선이 한 번에 앗아 가는 선원은 선원 수의 eventDeath 이하 (explore.js)
    eventDeath: 0.15,
    // 쥐: 하루 확률과 먹어 치우는 비율 (sea.js)
    rat: 0.01, ratLoss: [0.06, 0.15],
    // 계약 없이 찾은 발견을 후원자에게 보고할 때: 같은 해 같은 후원자에게 n번째 보고면 사례금 ÷ (1 + lateRepCut × (n−1)) (sponsor.js)
    lateRepCut: 0.3,
    // 해적: 세기는 명성과 함대 크기(짐칸)로 정한다 — min(1, 명성/4000, pirateBase + 짐칸/pirateCap) (sea.js, battle.js)
    // 해적선 선원 = 정원 × (pirateCrew[0] + pirateCrew[1] × 세기), 포 = 포문 × (40~60% + 30% × 세기)
    pirateBase: 0.3, pirateCap: 1500, pirateCrew: [0.22, 0.66],
    // 해적선 1척 전리품 기준(금화, 짐칸 200 기준), 나포선을 그 자리에서 팔 때 값의 비율 (battle.js)
    pirateLoot: 1400, prizeSale: 0.8,
    // 육상전. 한 칸에는 한 부대를 두며 지휘부는 아홉 칸 바깥에서 싸운다.
    landwar: {
      units: 9, ranks: 3, minTroops: 8, admShare: .12, admMax: 12, leaderShare: .15, enemyGroup: 10,
      eliteSize: 20, artillerySize: 60, elephantSeats: 6, upgrade: 3,
      // 지역 편성. 창병과 궁병을 남기고 세 번째 자리부터 새 총병과 별동대를 더한다.
      localArmy: {
        firearmsFrom: 1600, mixedSlots: 3, commandPair: 4, chiefShare: 2,
        power: { elite: 1.25, beast: 1.35, beastLeader: 2, pike: 1.15, blade: 1.1, bow: .8, musket: .95, cannon: .5, horse: 1.15, mountedBow: 1.05, chief: 1.6, captain: 1.7 },
        shaman: { cost: 6, heal: .16, guard: .82, arrows: 1.2, spears: 1.2 }
      },
      gauge: { turn: 3, cost: 2, foeCost: 3 }, thresholds: [3, 6],
      // 촉 장수의 첫 일반 공격에 조운이 한 번 합류한다. 별도 인원·보상은 없다.
      relief: { callers: ['guan_yu', 'zhang_fei', 'liu_bei', 'zhuge_liang'], power: .7 },
      formation: { pike: .7, tercio: .6, forestGun: 1.25, forestGuard: .8, mix: 1.1,
        smallN: 12, smallAtk: 1.2, smallDef: .9, flank: 1.3, drg: 1.1, evade: .8, salvo: 1.3 },
      attack: { inf: 1, cav: 1.45, gun: .8, drg: .85, art: .5, adm: 1.35 },
      // 일반 공격만 조정한다. 특기·원군·반격·지속 피해는 기존 위력을 쓴다.
      //   2026-12-18 사용자 요청 「포병·총병이 먼저 쏘는 순서로 바꾸고 적 공격력을 낮춰 승률을 지금 수준에 맞춰」: 적 1.35 → 1.16 (아래 volleyFirst와 한 묶음).
      //   자동 지휘 모의전 800판씩, 승률 %: 바꾸기 전 96 · 50 · 23 · 0 / 100 · 98 · 58 · 25 → 바꾼 뒤 97 · 48 · 26 · 1 / 100 · 94 · 56 · 28 (초반 편성 / 중반 편성, 적 100 · 150 · 200 · 260). 다시 돌리면 ±2쯤 흔들린다.
      //   적 1.2는 중반 편성 적 1.5배가 93으로 모자랐고, 1.12는 적 2.6배가 30으로 넘쳤다
      normalAttack: { me: 1.4, en: 1.16 },
      // 여러 부대를 동시에 공격할 때 목표 하나당 위력과 다음 열 관통 비율
      //   2026-12-18 사용자 요청 「포나 총병의 명중률이 너무 떨어져 늘려야 할 듯」: 총병 .64 → .8, 포병 .36 → .5 (양쪽 모두).
      //   한 번 쏠 때 목표마다 쓰러지는 수가 총병 1명 안팎, 포병 0.4명쯤이 된다(전에는 0.8 · 0.26 — 병력이 줄지 않으면 막아낸 것처럼 보였다).
      //   artBurst: 포병이 min 부대 이상을 겨눌 때에는 한 번에 그 가운데 share만큼(올림)에만 포탄이 떨어지고, 떨어진 곳은 그만큼 세게 맞는다(목표 하나당 위력은 1까지).
      //     부대마다 기대 피해는 같고, 「쐈는데 아무도 안 쓰러지는」 포탄이 준다. 일점사로 겨눈 부대에는 늘 떨어진다. 화상을 입히는 포격(포병 6부대 이상 · 화전)은 전체에 그대로
      // volleyFirst: true면 차례마다 포병 → 총병이 먼저 쏘고 그다음에 나머지가 열 순서로 싸운다(양쪽 모두). false면 예전처럼 열 순서대로만.
      //   적의 총·포가 먼저 쏘는 만큼 어려워져서(적 공격 1.35 그대로면 중반 편성 적 1.5배 97 → 85%, 적 2배 60 → 42%) normalAttack.en을 함께 낮췄다. 끄려면 en도 1.35로 돌린다
      spread: { inf: 1, cav: .49, gun: .8, art: .5, adm: 1 }, pierce: .62, artBurst: { min: 4, share: .5 }, volleyFirst: true,
      armor: .72, wall: .75, share: .5, burn: .06, burnTurns: 2, poison: .06, poisonTurns: 2,
      damage: [.095, .135], foeDamage: [.17, .22], admDouble: 2, statScale: 100, elite: 1.4, admElite: 2,
      melee: .08, ranged: .10, mounted: .6, dragoon: .3, fatigue: 250, fatigueMax: .5,
      heatMin: .65, rearMelee: .12, escort: .42, commandDef: .72, weak: .8, fear: .85,
      rout: .2, maxTurns: 36, defenseDiv: 30, defenseMax: .5, attackDiv: 40, capture: .35,
      recovery: { base: .60, med: .10, intellect: 70, bonus: .03, max: .93, hp: 40, floor: 10 },
      // 적 40명을 해적선 한 척으로 환산한다. 금화는 pirateLoot, 물건은 해전의 추첨표를 함께 쓴다.
      prizes: { perShip: 40, goods: .30, maxRolls: 10, horses: { bandit: .35, garrison: .5 },
        horseDiv: 15, gunDiv: 10, horsesMin: 2, gunsMin: 3, overflow: .5, nativeRansom: .4 },
      flee: .7, mountedFlee: .15, beastFlee: .1, parley: .45, speech: .1, jungleRain: .35,
      hill: [1.25, 0.8], woods: 0.7, stream: 0.7,   // 언덕(사격 ×1.25 · 받는 근접 ×0.8) · 숲(받는 사격 ×0.7) · 개울(건너 치는 근접 ×0.7)
      rain: { gun: 0.5, bow: 0.8 }, fog: 0.6, heat: 0.05,   // 비 — 총·포 ×0.5, 활 ×0.8 · 안개 — 사격 ×0.6 · 더위 — 차례마다 힘 −5%
      cmdr: { sk: 0.07, mar: 1 / 250 },   // 지휘관: 솜씨 한 단계마다 +7%, 무력 50을 넘는 1마다 +0.4%
      kit: { musket: 45, pike: 14, armor: 70, per: 1 },   // 탐험 장비 값 (한 사람 몫, 금화)
      kitK: { musket: 0.4, pike: 0.4, armor: 0.2 },        // 다 갖추었을 때: 총병 +40% · 기병을 받는 보병 +40% · 근접 피해 −20%
      prisoners: 0.6, ransom: [15, 30],   // 우두머리가 쓰러지면 남은 적의 60%가 항복한다 · 몸값 한 사람에 금화
      friendYears: 20,                    // 포로를 풀어 준 땅의 원주민은 20년 동안 우리를 반긴다
      cmdSt: { main: 0.005, sub: 0.002, def: 0.002, cha: 0.001, atk: [0.85, 1.5], dk: [0.85, 1.1] },   // 부대장 능력치: (능력 − 50) × 값 · 공격 배수 범위 · 받는 피해 배수 범위
      lootGold: [6, 12],                  // 약탈: 쓰러뜨린 적 1명마다 금화
      // 계략 (js/games/landwarploys.js, 2026-12-18). 군령은 start에서 시작해 차례가 끝날 때마다 turn씩 max까지. 한 차례에 계략 하나.
      //   제독·부관의 지력(높은 쪽)이 witAt 이상이면 군령 +1로 시작하고, 위력은 1 + (지력 − 50) × wit.per (wit.min~wit.max). 거대한 짐승은 × giant, 유인하거나 묶인 적은 × chain(연환계)
      //   wind: 전투마다 정해지는 바람의 가중치 — tail 순풍(적진 쪽) · head 역풍(우리 쪽) · up/down 옆바람(윗줄·아랫줄) · calm 잔잔함
      //   water: 개울이 없는 땅에 물길이 지날 확률 (들판·밀림·툰드라는 원래 개울이 있다)
      //   fire 화계: 불붙은 칸의 부대는 인원 × hit × fuel(땅) × woods(숲 줄) × heat(더위)만큼 쓰러지고 화상. 불은 life 차례(숲 + woodsLife) 타며 차례 끝에 바람 쪽 칸으로 번진다(번진 칸 × spreadHit).
      //     역풍에 놓은 불은 × headHit, 짐승·코끼리는 × beast에 그 차례 날뛰어 움직이지 못한다. 화상을 입은 적의 공격 × panic
      //   flood 수계: 둑의 물은 start단에서 시작해 차례마다 한 단씩 찬다(터뜨리면 0단부터). 개울 줄의 적 인원 × hit[단−1], 비가 오면 × rain. 2단부터 옆줄 앞 부대도 × side. 젖은 줄은 wet 차례 동안 불이 안 붙고 적의 총·포 × wetGun
      //   rock 낙석: 우리 언덕 줄의 적 앞 부대 인원 × hit, 바로 뒤 부대 × back. 언덕마다 한 번
      //   lure 유인: turns 차례 동안 받는 피해 × taken, 주는 피해 × dealt · cheer 격려: 부대장 사기 + gauge, 이번 차례 공격 × atk
      //   ring 포위: 에워싼 부대마다 곧바로 평소 공격 × strike로 한 번 치고, turns 차례 동안 그 적이 받는 피해 × (1 + taken × 면 수), 주는 피해 × dealt. 면은 셋까지(위·아래 옆줄, 뒤의 기병)
      //   aim 일점사: 그 차례에 온 부대가 한 줄의 적 앞 부대를 맨 먼저 겨눈다(쓰러지면 같은 줄의 다음 부대). 그 부대에는 나눠 치는 감쇠(spread)가 없고 총병·포병·기병의 피해 × hit, 보병 × melee.
      //     그 차례에 그 줄의 적 부대를 모두 쓰러뜨리면(돌파) 군령 + refund. 거대한 짐승에게는 늘어나는 몫이 × giant
      //   merit 전공: 쓰러진 대원 비율이 loss[1] 이하면 별 둘, loss[0] 이하면 별 셋. 계략이 통한 승리는 별에 따라 기본 금화 × gold[별−1]을 더 받는다
      ploy: {
        start: 3, turn: 1, max: 5, witAt: 80, wit: { per: 0.006, min: 0.85, max: 1.4 }, giant: 0.5, chain: 1.4,
        wind: { tail: 0.3, head: 0.2, up: 0.15, down: 0.15, calm: 0.2 },
        water: { forest: 0.5, mountain: 0.45, steppe: 0.3, desert: 0.12, snow: 0.2 },
        fire: { cost: 2, hit: 0.26, life: 2, woodsLife: 1, woods: 1.35, spreadHit: 0.8, headHit: 0.6, beast: 1.5, heat: 1.2, panic: 0.85,
          fuel: { grass: 1, steppe: 1.1, forest: 1.2, jungle: 0.9, mountain: 0.7, desert: 0.4, tundra: 0.5, snow: 0.4, ice: 0 } },
        flood: { cost: 2, start: 1, hit: [0.2, 0.32, 0.44], rain: 1.4, wet: 2, wetGun: 0.7, side: 0.5 },
        rock: { cost: 2, hit: 0.45, back: 0.22 },
        lure: { cost: 1, taken: 1.5, dealt: 0.7, turns: 2 },
        cheer: { cost: 1, gauge: 3, atk: 1.15 },
        ring: { cost: 2, strike: 1, taken: 0.2, dealt: 0.8, turns: 2 },
        aim: { cost: 1, hit: 1.3, melee: 1.15, refund: 1 },
        merit: { loss: [0.15, 0.35], gold: [0, 0.1, 0.25] }
      }
    },

    // 나포한 배의 짐 (battle.js prizeHolds): 배 짐칸(cap) × 비율. 식량·물·자재는 모든 배, 교역품은 상선이 많고 해적은 약탈품, 군함은 자재(matK배)가 많다.
    // 선원: 남은 적 선원(없으면 정원 최소 × crewLeft) 가운데 join 비율이 따르겠다고 한다
    prizeHold: { food: [0.05, 0.12], water: [0.05, 0.12], mat: [0.02, 0.06], goods: { merchant: [0.35, 0.7], pirate: [0.1, 0.3], navy: [0, 0.08] },
      matK: { navy: 1.6 }, join: { merchant: 0.3, pirate: 0.5, navy: 0.2 }, crewLeft: [0.15, 0.4] },
    // 기함의 선실 (js/systems/cabins.js). 고칠 수 있는 선실 수 = (정원 + 내구) ÷ slotDiv, slotMin~slotMax. 방의 힘 = (1 + 특기 단계) × 충성 효율, 같은 방을 여럿 두면 더해지되 cap까지.
    //   fx: 방의 힘 1마다의 효과 — musicroom 하루 피로 · staff 제독대 공격 · staffDmg 공격 특기 피해 · lookout 발견 거리(°) · chart 해도 넓이(°) · galley/mess/helm 하루 피로 · messD/chapel/rec/deck 하루 규율 · sick 괴혈병 번짐 감소 비율
    //       rig 속력 비율(최대 rigMax) · repair 함대의 배마다 하루 수리(내구) · pen 하루 식량(통) · gun 포격 · marine 백병전 비율 · haggle 값 깎기 성공률 · wage 급료 감소 비율 · feast/songs 사건 가중
    //   langDays: 한배에서 지낸 날이 이만큼이면 말 1·2·3단계 (3달·9달·2년), farRate: 방이 멀 때 하루에 쌓이는 몫, cols: 선실 한 줄의 칸 수
    // 요리실의 차림 (js/systems/cabins.js CB.galleyMeal): 바다에서 날마다 피로 −(fat0 + fatTier×음식 등급), 규율 +(disc0 + discTier×음식 등급) × 식당 배수 × 요리사의 충성 효율
    //   식당 배수 = 1 + (기함에 식당이 있으면 messHas) + 식당의 힘 × messPow · 제독 고향의 음식이면 규율 × home
    //   요리 단계가 높을수록 값비싼(등급 높은) 음식을 차린다 — 솜씨 배수 = 1 + (요리 단계 − 1) × skill
    //   풍미: 짐칸에 향신료(후추 등)가 있으면 + spice, 식자재(밀·어육·올리브유 등)가 있으면 + food — 차림이 바뀔 때 1통씩 쓴다
    // 조범실 (2026-10-21): 방마다 힘(1 + 항해술·운용술 단계)×충성 효율, 조범실끼리는 caps.rig(64)까지 더한다 → 속력 + 힘 × fx.rig(1/64), 최대 rigMax(+100%).
    //   예: 3단계 항해사 1명 +6.25% · 2명 +12.5% · 8명 +50% · 16명(조범실 16칸 — 중카락·대형 갤리온·갤리어스·보선·안택선) +100% = 최대 속력 2배
    //   growDays: 선실(조타실·파수대·부관실·갑판 포함)에서 지낸 날이 이만큼 쌓이면 그 방의 특기(G.CABINS grow) +1·+2·+3 — 3년·9년·27년 (특기는 3까지)
    // 자동 배치 (js/systems/crewauto.js): 자리마다의 기본값 — 기함 방 flag · 다른 배 선장 cap · 조타수·갑판·파수꾼 post · 다른 배 선실 berth (+ 그 자리에 맞는 정도). capW = 선장에 맞는 정도의 특기 무게
    // 조선 국왕의 동물 발견 하사와 궁중 기증 보상
    krBeasts: {
      kings: {
        '성종':   { taste: ['creature', 'treasure', 'geo', 'ruin'], report: 1.0, zoo: true, zooTrust: 15 },
        '연산군': { taste: ['creature', 'people', 'treasure'], report: 0.7, birdK: 2.5, legendBirdK: 3.5, zoo: true, zooTrust: 8, birdTrust: 25, hawkTrust: 30, reportBirdTrust: 5 },
        '숙종':   { taste: ['creature', 'people', 'ruin', 'geo'], report: 1.0, catK: 2.0, cats: true, catTrust: 30 }
      },
      report: { goldK: 0.6, fameBase: 100, fameK: 0.015, trust: 2 },   // 발견 때의 하사 — 한 종마다 금화 = 가치 × goldK × 임금 배율 · 탐험 명성 = (fameBase + 가치 × fameK) × 배율 · 신뢰 +trust
      zoo: { goldK: 0.25, so: 60, liveK: 1.5, keepsakeAt: 5 },                       // 동물원: 금화 = 가치 × goldK · 사교 명성 so · 새끼를 산 채로 바치면 ×liveK
      cat: { goldK: 0.5, so: 120, liveK: 1.5, keepsakeAt: 3 }
    },
    crewAuto: {
      flag: 1, cap: 1.5, post: 0.3, berth: 0.1, capW: { nav: 1, gun: 0.6, sword: 0.6, ship: 0.3 },
      // 통역은 지도 거리 12도 안의 도시에서 쓰는 말을 우선한다. 새로 통하는 말과 더 잘하는 단계를 따로 센다.
      nearby: 12, newLang: 0.6, langStep: 0.2, langMax: 3
    },
    //   subSlow: 방의 보조 특기(☆)도 는다 — 주 특기보다 이만큼 느리게 (1.2 = 3.6년·10.8년·32.4년 · 2026-11-06)
    cabins: { growDays: [1095, 3285, 9855], subSlow: 1.2, galleyMeal: { fat0: 0.1, fatTier: 0.08, disc0: 0.04, discTier: 0.04, messHas: 0.3, messPow: 0.1, home: 1.25, skill: 0.1, spice: 0.25, food: 0.1 },
      // 음악실 담당자가 소지한 악기 가운데 가장 높은 배율 하나. 방 기본 힘의 상한을 적용한 뒤 증폭한다.
      musicInstrument: { mult: 1.5, special: { rosenthal: { item: 'violin', mult: 3 }, little_mermaid: { item: 'nagak', mult: 3 } } },
      // 담당자가 전시한 화석·박제 한 점씩. 방에 어울리는 종류는 수련이나 말 익히기에 더 보탠다.
      decoration: { usual: 0.10, favored: 0.20, stat: 3,
        fossil: ['chart', 'account', 'sick', 'sculpt', 'studio', 'chapel', 'staff', 'interp', 'repair'],
        mount: ['deck', 'lookout', 'helm', 'rig', 'gun', 'marine', 'pen', 'galley', 'mess', 'rec', 'musicroom', 'adjutant', 'hold'] },
      slotDiv: 22, slotMin: 2, slotMax: 16, cap: 8, caps: { rig: 64 }, cols: 6, rigMax: 1.0, langDays: [90, 270, 730], farRate: 0.3,
      // 맞을 함포탄을 피할 확률. 조타실·조범실의 힘 1마다 더하고 포탄 한 발마다 판정한다.
      cannonDodge: { helm: 0.02, rig: 0.01, max: 0.25 },
      officerStudy: { skillRate: 0.5, langRate: 0.25 },   // 제독이 부관·경리·통역에게 배우는 하루치. 선실 주 특기(1)와 먼 방의 말(farRate)보다 느리다.
      interpRate: 2, interpAsk: 1,   // 통역관(통역으로 임명해 통역실에 둔 사람, 2026-10-25): 말을 배우는 속도 ×interpRate · 일행이 아는 말을 물어 가며 하루 interpAsk씩 (가르쳐 준 사람의 단계까지)
      fx: { lookout: 0.12, chart: 0.15, galley: 0.05, mess: 0.04, messD: 0.03, helm: 0.03, chapel: 0.06, rec: 0.05, deck: 0.04, sick: 0.07, rig: 0.015625, repair: 0.1, pen: 0.12,
        gun: 0.03, marine: 0.04, haggle: 0.03, wage: 0.02, feast: 1.5, songs: 1,
        musicroom: 0.07, staff: 0.03, staffDmg: 0.06 },
      // 창고 (2026-10-21): 방 하나마다 기함 짐칸(부피)을 배 본래 적재량 × per 만큼 늘린다. max칸까지만 센다(그 뒤 칸은 헛방).
      //   무게 한도(G.BALANCE.cargo.shipWt × 본래 적재량)는 그대로 — 향신료·비단처럼 가벼운 짐에만 쓸모가 크고 광석·금속은 무게에 먼저 걸린다.
      store: { per: 0.05, max: 4 },
      // 기함이 아닌 배의 창고 (2026-11-05 피드백 — 대항해시대4처럼 종선의 선실을 짐칸으로): 선실을 고친 칸마다 그 배 적재량 × per (칸 수 제한 없음, 무게 한도는 그대로).
      //   값은 창고 한 칸 값(G.CABIN.store.cost) 그대로, 공사 날은 칸마다 store.days × daysK (칸막이만 걷어 낸다). 창고 칸만큼 그 배에 머물 부하 자리는 준다.
      storeOther: { per: 0.03, daysK: 0.5 },
      // 요리실과 식당이 위·아래·왼쪽·오른쪽으로 맞닿으면 「따끈한 밥상」 (2026-11-02): 두 방의 피로·규율·별미 효과 × (1 + fx) · 요리실 차림 배율 + meal
      kitchen: { fx: 0.25, meal: 0.25 },
      // 입항한 항구의 흥정·후원 자금 교섭. 음악실 효과에 따라 아래 최대 보너스까지 적용한다.
      musicDeals: { fullAt: 5, haggleP: 0.10, haggleD: 0.05, sponsorP: 0.12, advance: 0.20 },
      // 음악실 앙상블 (2026-11-02): 맞닿은 음악실의 음악 특기자 min명부터. names = [사람 수, 이름] (그 수 이상이면 그 이름)
      //   mus = 음악 단계 합, spk = 웅변 단계 합 (충성 효율을 곱함), syn = 1 + size × (사람 − 2)
      //   하루 피로 −fat × (mus + spk/2) × syn (모두 합쳐 fatMax까지) · 하루 규율 +disc × (mus/2 + spk) × syn (discMax까지)
      //   입항한 도시에서 팔 때 유행의 몫(배수 − 1)을 +fad × (mus + spk) × syn 만큼 키운다. 피로·규율·유행의 기본값에 상한을 적용한 뒤 buff를 곱한다.
      ensemble: { min: 2, names: [[2, '듀엣'], [3, '트리오'], [4, '콰트로'], [5, '밴드'], [6, '그룹']], buff: { 2: 1.2, 3: 1.5, 4: 2.0, 5: 2.7 }, figBuff: { 5: 1.5 }, size: 0.15, fat: 0.05, disc: 0.03, fad: 0.03, fatMax: 1.2, discMax: 0.8, fadMax: 0.75 } },   // buff는 모든 선실 효과의 배율 · figBuff는 밴드의 선수상 배율
    // 화실·조각실 (js/systems/studio.js, 명작 표 js/data/masterworks.js). 방의 힘(1 + 그림·세공 단계)만큼 날마다 일이 쌓여 need가 차면 미술품·조각품 qty[단계]통을 짐칸에 싣는다.
    //   실존 화가·조각가는 따로 mwNeed만큼 쌓이면(힘 4면 90일) 명작 하나 — 값 = value[0] + 그 사람의 지명도 × value[1] (조각은 × sculptK), 사교 명성 = fame[0] + 지명도 × fame[1]
    //   예술가마다 그림·조각을 세 점씩 (js/data/masterworks.js). generic: 표에 없는 실존 화가가 남기는 명작 수
    studio: { need: 60, qty: [1, 1, 2, 3], mwNeed: 360, value: [3000, 5], sculptK: 1.2, fame: [40, 0.06], generic: 3, goodsSo: 2 },
    // 부하: 수는 제한이 없다. 재산이 급료 warnMonths달 치에 못 미치면 경리·부관이 경고한다. 충성 low 이하면 효율 lowEff, veryLow 이하면 veryLowEff.
    //   역할도 방도 없는 부하는 달마다 충성 −idleLoyal, 부관이 있으면 급료를 치른 달에 충성이 settle 아래인 부하 +adjutantLoyal. 술집에서 한턱 내면 모든 부하 충성 +treatLoyal.
    //   충성 0이면 떠나겠다고 나선다 — 붙잡을 확률 persuade + (매력−50)/200 + 웅변 × persuadeSpeech, 붙잡으면 충성 persuadeLoyal
    // 부하 후보 특기 늘리기 (js/data/renown.js): base = 모든 후보에게 얹는 단계, byTier[지명도 0~4] = 실존 인물에게 더, wander = 철새·고장 사람 [최소, 최대], wanderLucky = 한 단계 더 받을 확률, cap = 한 특기 최고 단계
    mateSkills: { base: 1, byTier: [0, 1, 2, 3, 4], wander: [1, 2], wanderLucky: 0.2, cap: 3 },
    mates: { warnMonths: 6, low: 40, lowEff: 0.75, veryLow: 20, veryLowEff: 0.5, idleLoyal: 2, adjutantLoyal: 1, settle: 70, treatLoyal: 3, persuade: 0.25, persuadeSpeech: 0.12, persuadeLoyal: 25 },
    // 해고: 0.5% 충성 서약. 함께한 기간 5년 미만이면 항구에 다시 등장, 재등용 급료 +25%(최소 +10).
    mateDismiss: { devotionChance: 0.005, devotionWage: 10, returnMaxDays: 1825, returnStayDays: 60, rehireRate: 0.25, rehireMin: 10 },
    // 해적 세기가 가득 차는 명성(예전 4000 — 첫해에 이미 가득 찼다), 해적선 수가 한 척 느는 명성 간격(예전 1200), 해적선 한 척을 꺾은 명성(예전 25)
    pirateFame: 8000, pirateCountFame: 2000, pirateFameGain: 40,
    supplyWarn: { critical: 7, toastGap: 10, toastDays: 15 },   // 항해 중 보급 경고: 창은 한 항해에 한 번 + 급할 때(남은 보급 critical일 아래) 한 번, 그 사이는 크게 벌어졌을 때만 귀퉁이 알림 (2026-10-25)
    // 사건 동료 솜씨 올리기 (js/systems/eventmates.js — 2026-12-11 사용자 요청): vet = 베테랑 — 특기가 적어도 min가지(모자라면 가까운 특기를 lv단계로 새로) · extra = 표시가 없어도 사건 동료로 치는 사람
    //   능력치 +: beauty 미형 여성(성인 여성) · warrior 군인·검객(군인, 검술 3, 검술 2 이상 선장) · genius 천재형(tone genius 또는 geniusIds) — 겹치면 큰 쪽 한 번, cap까지. 아이·늙은 사람은 능력치 그대로
    //   storyCrew = 술집의 이야기 속 동료(G.STORY_CREW)도 · greatTier = 이 지명도(3 명사·4 전설) 이상인 역사 속 위인도 같은 규칙으로 · geniusInt = 이 지력 이상이면 천재형 · warriorWords = 소개글에 이 말이 있으면 군인·검객(검술·포술·사격술 3도)
    //   only = 따로 정한 사람: all 단계로 except 를 뺀 모든 특기
    //   kinds = 사람마다 갈래를 정함(이순신은 천재형만) · set = 올린 뒤 능력치를 그 값으로 못박음(정약용·갈릴레오 지력 91)
    eventMates: { vet: { min: 5, lv: 2, wageK: 1.5 }, extra: ['leonardo', 'gutenberg', 'lucrezia_medici'], storyCrew: true, greatTier: 3, cap: 100,
      beauty: { cha: 10, str: 10 }, warrior: { mar: 10, str: 10 }, genius: { int: 10 }, geniusIds: ['leonardo', 'gutenberg', 'edison', 'zhuge_liang', 'newton'], geniusInt: 88, warriorWords: '장군|제독|장수|무장|무사|검객|검사|병사|군인|기사단|해적',
      only: { zhuge_liang: { all: 3, except: ['cook', 'art', 'music', 'sword'] },
        liu_bei: { all: 3, role: 'first', plus: ['nav', 'ops'] } },   // 유비: 부관 자리에서 발휘되는 특기(G.ROLE_SKILLS.first) 모두 + 항해술·운용술 3 (2026-12-15 사용자 요청)
      kinds: { h_yisunsin: ['genius'] }, set: { h_jeongyagyong: { int: 91 }, galileo: { int: 91 } } },
    sailingEstimate: {
      sampleDegrees: 3, minSpeed: 0.15, routeFactor: 1.15, approachDays: 0.6, observedWeight: 0.35,
      nearDegrees: 10, historyFactor: 3   // 가까운 항구인데 옛 기록이 거리 어림의 몇 배나 길면 짧은 뱃길이 있는지 확인
    },
    // 명성 칭호: 첫 이름은 0부터, 나머지는 같은 순서의 문턱 이상부터. 규칙·승급 알림·가이드북이 함께 쓴다.
    fameTitles: [5000, 20000, 60000, 150000, 400000, 650000, 1000000, 1500000, 2000000],
    fameTitleNames: ['무명의 항해자', '신참 모험가', '이름난 모험가', '저명한 항해가', '위대한 탐험가', '대항해자', '세계적인 대항해자', '전설의 대항해자', '바다의 영웅', '불멸의 항해자'],
    tradeFameDiv: 800,   // 교역 이익 이만큼에 교역 명성 1 (예전 2,500 — 교역만으로는 궁정·작위가 막히던 것)
    crewWage: { per: 2, unpaidDiscipline: 15, unpaidFatigue: 8 },   // 선원 한 사람 한 달 급료(닢 — 0.306의 6닢을 0.310에서 2닢으로 되돌림) · 못 치르면 규율 −15 · 피로 +8 (QA 2026-10-23)
    duelArmor: { k: 60, cap: 0.4 },   // 일기토 방어: 피해 × (1 − 방어/(방어+k)), 최대 cap까지만 줄인다 (예전: 방어×0.5를 빼서 방어 30이면 피해가 절반 넘게 줄던 것)
    duelCounter: { cost: 25, damage: 1.3, accuracy: 0.2 }, // 칼을 받아넘긴 뒤 한 번만 반격
    sailingSpeedK: 1.4,   // 바다에서 돛과 노로 나아가는 속력 배수
    oarK: 0.8,   // 노 젓는 속력 배수 (코라코라·소조 같은 노배가 돛배보다 빠르던 것 — QA 2026-10-23)
    taleWage: { from: 11, base: 20, per: 11, max: 250 },   // 품삯 = base + per×특기 합 (최대 max, 5닢 단위). from은 이야기에서 합류할 때만 적용
    // 식량·물이 떨어진 날 쓰러지는 선원의 비율 [최소, 최대]
    starve: [0.03, 0.07],
    // 모든 것을 잃고 고향에서 다시 시작할 때 받는 배 (잃은 기함이 더 싼 배였으면 그 배)
    restartShip: 'caravel',
    sponsorAudienceFame: [0, 0, 500, 1800, 8600, 30000],  // 세력 E~A 후원자 접견과 왕궁 알현
    palaceChamberlainFame: 20000,  // 알현을 거절할 때 이 명성부터 위병 대신 시종장이 응대한다
    // 후원자 신뢰의 상한 (sponsor.js, errand.js)
    trustMax: 100,
    // 후원자의 관심사 (sponsor.js): 관심사에 맞는 이야기는 선금 ×advance, 성공 보수·보고 사례 ×reward 로 후하게 쳐 준다.
    //   관심사 밖이라 시큰둥해도 웅변(특기)이 있으면 설득해 볼 수 있다 — 성공률 = persuade + 웅변 × persuadeSpeech + (매력−50) × persuadeCha
    //   + 신뢰 × persuadeTrust + 반응 점수 × persuadeScore (5%~90%). 설득해 낸 이야기는 보통 값 (관심사 덤 없음). 실패하면 신뢰 −failTrust
    sponsorTaste: { advance: 1.2, reward: 1.3, persuade: 0.2, persuadeSpeech: 0.18, persuadeCha: 0.006, persuadeTrust: 0.003, persuadeScore: 0.1, failTrust: 3 },
    // 후원자 계약 조건 교섭: 웅변은 성공률뿐 아니라 선금 증액 폭·기간 연장 때 남는 선금·연장 기간도 개선한다.
    sponsorNego: { base: 0.55, speech: 0.12, cha: 0.006, trust: 0.004, retry: 0.25, purser: 0.1, purserAcct: 0.05,
      moneySpeech: 0.04, timeKeepSpeech: 0.07, purserTimeKeepSpeech: 0.03, noCutSpeech: 2, extraYearSpeech: 3 },
    // 보급: 선원 한 사람이 하루에 먹고 마시는 양(통) — 식량·물 따로 (예전 0.04 → 0.025: 같은 짐칸으로 약 1.6배 오래)
    ration: 0.025,
    // 육상 탐험: 대원은 배의 식량·물을 쓰지 않고 그 고장에서 사 먹고 길잡이·짐꾼 삯을 낸다 — 하루 경비(금화)
    //   (base + perMan × 대원 수) × 탈것 보정(먹이·물 덜 드는 짐승은 싸다) × (1 + thirsty × 메마른 땅)
    //   못 내면 피로 +unpaidFatigue, 대원이 desert 확률로 떠난다. 물 긷기(야영)는 water × 하루 쓰는 양 × 땅의 물 많음
    // 항해·육상 탐험의 일일 피로와 규율, 이동 속력에 적용되는 강수 효과.
    arslan: { fleetNeed:3, fleetMax:10, wedDays:365, redoDays:40 },
    travelWeather: {
      landChance: .8, campShelter: .35, seaHeavyRainDiscipline: .4,
      snow: { polarLatitude:65, winterLatitude:44, coldTemperature:.26, winterTemperature:.52, iceCover:.65,
        sea: { speed:[.96,.76], rest:[.85,.68], fatigue:[1.3,3.2], discipline:[.15,.8] },
        land: { speed:[.94,.65], fatigue:[.8,2.5], discipline:[.12,.75] } },
      rain: { land: { speed:[.97,.80], fatigue:[.35,1.6], discipline:[0,.5] } }
    },
    // 바다 위 반란: 규율 < discipline 이고 피로 > fatigue 일 때 하루 chance 확률, 한 번 일어나면 cooldown일 동안 다시 안 일어난다 (sea.js)
    //   (예전: 규율 22 · 피로 70 · 하루 18%, 쉬는 날 없음)
    mutiny: { discipline: 15, fatigue: 80, chance: 0.06, cooldown: 40 },
    // 요리·음악 (부가 기술 — 제독이나 부하 누구든 가장 잘하는 사람의 단계, R.skillRead)
    //   바다: 하루 피로 −cookFatigue×요리, 규율 +musicDiscipline×음악 / 뭍: 하루 피로 −landCook×요리, 야영 쉬기 −restBonus×(요리+음악)
    //   발견물 가치: 교역품 +discValue×요리, 민족 +discValue×음악 / 발견의 여파: 교역품 피로 −impact×요리, 민족 규율 +impact×음악
    //   반란 교섭 「잔치」: 규율 +feastBase + feastPer×(요리+음악), 피로 −feastFatigue, 식량 하루치 × feastFood
    crewCare: { cookFatigue: 0.12, musicDiscipline: 0.15, landCook: 0.15, restBonus: 3, discValue: 0.08, impact: 2, feastBase: 12, feastPer: 6, feastFatigue: 10, feastFood: 2, mealShare: 0.6 },
    courtNewsDays: 60,
    knownRouteSurvey: { publicAt: { capegood: 14881201, indiaroute: 14990901 }, goldK: 0.1, fameK: 0.2 },
    tradeFleet: { stepYears: 5, start: 2, max: 12,
      homeDrop: 0.25, homeStock: 0.8, farRise: 0.12, farStock: 0.3, backDrop: 0.18, backStock: 0.5, backRise: 0.08,
      inland: 0.5, minMult: 0.55, maxMult: 1.5, near: 5, seaChance: 0.1 },
    rainNoticeDays: 30,
    elfEncounterCalmYears: 10,
    landCost: { base: 5, perMan: 1, thirsty: 0.5, unpaidFatigue: 6, desert: 0.25, water: [4, 8] },
    // 지도 조작: 커서를 캐릭터 둘레에 둔 때는 방향이 없는 것으로 친다. 멈춘 배의 탐색은 하루를 쓰고 망루 탐지 범위를 넓힌다.
    //   cityPickPx = 바다 지도에서 도시 표식을 누른 것으로 치는 반지름(그림·이름표도 함께), portLandPx = 항구 둘레 뭍을 누르면 그 항구로 가는 반지름(px)
    pointerControl: { seaDeadPx: 38, landDeadPx: 30, cityPickPx: 30, portLandPx: 70 },
    // 조작 감도 (설정 「조작 감도」, s.settings.ctrlSens — 없으면 보통). 마우스 따라가기와 방향키의 손맛
    //   seaDeadPx·landDeadPx = 배·탐험대 둘레에서 방향이 없는 것으로 치는 반지름(px) — 크면 커서 떨림에 덜 흔들린다
    //   seaTurn = 바다에서 마우스 따라가기·방향키(방위로 가기)가 침로를 돌리는 빠르기 — 둘이 같은 셈 (js/scenes/sea.js courseRate, 2026-11-11):
    //            라디안/게임 속 초 × 함대에서 가장 둔한 배의 키 × 배속(배속을 올려도 도는 반경이 같다), 0이면 곧바로(선체가 도는 빠르기만)
    //   landTurn = 뭍에서 마우스를 옮겼을 때 침로가 따라 도는 빠르기(라디안/실제 초, 0이면 곧바로)
    //   deadDeg = 커서가 이 각도(°)보다 덜 움직였으면 침로를 그대로 둔다 · arrowK = 손으로 키 잡기 방식에서 뱃머리를 돌리는 빠르기 배수 · leadK = 화면이 뱃머리 앞을 내다보는 정도 배수
    ctrlSens: {
      slow: { seaDeadPx: 70, landDeadPx: 55, seaTurn: 0.7, landTurn: 1.6, deadDeg: 12, arrowK: 0.7, leadK: 0.6 },
      normal: { seaDeadPx: 50, landDeadPx: 40, seaTurn: 1.5, landTurn: 3.5, deadDeg: 6, arrowK: 1, leadK: 1 },
      fast: { seaDeadPx: 38, landDeadPx: 30, seaTurn: 0, landTurn: 0, deadDeg: 0, arrowK: 1.3, leadK: 1 }
    },
    // 항해·육상 탐험 중 가까운 도시에 들어갈지 물었을 때 거절하면, 같은 도시의 물음을 실제 시간으로 이만큼 쉬었다가 다시 띄운다.
    landStart: { bankInset: .125 },   // 물에 걸친 성문·상륙 지점에서 마른 땅 안쪽으로 더 들어갈 거리(°)
    cityEntryPrompt: { cooldownMs: 30000 },   // 「지나간다」를 고른 뒤 같은 항구·성문을 다시 묻기까지 (실제 시간 ms) — 그 사이에도 도시를 직접 누르면 바로 들어간다
    // 입항 거리(°). 지협 양쪽의 파나마·포르토벨로는 부두까지 뭍에 막히지 않아야 한다.
    portEntry: { near: 0.55, arrival: 0.8, stalled: 0.6, clearApproach: { 210: true, 270: true } },
    seaSearch: { days: 1, senseBoost: 1.8, chartBonus: 1.2 },
    // 해상 괴물: 처치한 달·날부터 자료의 years년 뒤 새 해역에 재등장한다.
    dragonFire: { directK: 0.55, duration: 10, tick: 1, dotK: 0.08 }, // 거북선 용머리: 약한 직격 뒤 10초 연소. 중첩 없이 더 강한 불로 갱신한다.
    seaMonsters: {
      hpK: 4, spawnNear: [3, 9], spawnTries: 600, spawnMove: 18, spacing: 4,
      seaMargin: 1.2, openProbe: 0.7, newsRange: 15, sight: 5, meetRange: 0.6,
      avoidDays: 3, mapLen: 0.55, speed: 42, turn: 1.4, standOff: 380,
      surfaceSeconds: 22, diveSeconds: 1.6, hiddenSeconds: 7, emergeSeconds: 1.6,
      firstAttack: 3, volleySeconds: 6, rays: 16, shotRange: 1000, shotSpeed: 460,
      shotHpK: 0.055, shotRadius: 8, chargeSpeed: 235, chargeWindup: 1.2, chargeAimTurn: 3.5,
      chargeSeconds: 2.1, chargeRecovery: 3, ramHpK: 0.16, ramRadius: 30,
      hitRadiusK: 0.2, commonFame: 100, legendFame: 250,
      ghost: { hulls: ['galleon', 'frigate'], emergeSeconds: 3.2, gold: [80000, 150000] }
    },
    // 사건의 간격 (js/systems/pace.js): 항해·육상 탐험의 우연한 사건 사이 실제 시간 gapMs(ms), 같은 사건은 실제 시간 sameMs와 게임 날수 sameDays가 지나야 다시
    //   (하루가 실제로 1초 남짓이라 날수만으로는 화면에서 사건이 연달아 터진다). 폭풍·해적은 간격을 건너뛰되 같은 일은 sameMs 안에 되풀이되지 않는다
    eventPace: { gapMs: 40000, sameMs: 90000, sameDays: 30 },
    // 짐의 부피·무게 (js/systems/cargo.js). 1통 = 부피 1. wt = 1통의 무게(갈래별, wtGood가 있으면 그 값).
    // 배가 버티는 무게 = 짐칸 × shipWt. 선원 한 사람 crewWt, 대포 한 문 = 짐칸 차지(load) × gunWt + 포탄 shotWt, 식량·물 supWt, 자재 matWt
    // keep = 신선하게 파는 날수(갈래별, keepGood가 있으면 그 값, 0 = 상하지 않음). 넘으면 파는 값이 떨어져 두 배에서 decayMin,
    // 두 배를 넘기면 한 달에 rotMonth만큼 상해 없어진다
    cargo: {
      shipWt: 1.3, crewWt: 0.1, gunWt: 1.5, shotWt: 0.25, supWt: 1, matWt: 1.2,
      wt: { food: 1, drink: 1.2, spice: 0.5, lux: 0.6, fiber: 0.7, cloth: 0.6, ore: 3, metal: 2.5, gem: 0.3, craft: 0.9, arms: 1.8, misc: 1 },
      wtGood: { salt: 1.6, sugar: 1.1, coal: 2.4, mercury: 3.5, timber: 1.6, horses: 2, guns: 1.5, cannon: 3, glass: 1.1, porcelain: 1.1, faience: 1.2, carpet: 0.9, dye: 0.6, herbs: 0.5, hides: 0.9, fur: 0.5, ivory: 0.8 },
      keep: { food: 360, spice: 720, lux: 540 },
      keepGood: { fish: 150, beef: 120, dairy: 150, potato: 240, maize: 300, wheat: 420, rice: 480, beans: 420, olive: 480, palmoil: 480, sugar: 900, honey: 0, salt: 0, beer: 240, clove: 900, nutmeg: 900, horses: 300 },
      decayMin: 0.5, rotMonth: 0.06
    },
    // 교역소 물량과 값의 기울기 (큰 배로 많이 실어 나를수록 남게) — rules.js R.supply·onBuy·onSell·buyPrice·sellPrice
    // 재고 = stock[0] + stock[1] × 도시 크기 · 사면 품귀(dep)가 q / (dep[0] + dep[1] × 크기)만큼 늘고 사는 값 × (1 + depPrice × 품귀)
    // 팔면 포화(sat)가 q / (sat[0] + sat[1] × 크기)만큼 늘고 파는 값 × e^(−satPrice × 포화). 품귀·포화는 25일마다 절반으로
    //   살아 있는 경제(2026-10-07): 시장이 받아 줄 양(sat 분모)은 그 고장 산물이면 ×prodCap, 들여와 파는 물건이면 ×relayCap.
    //   받아 줄 양을 넘겨(포화 1 넘게) 팔면 값이 e^(−crash × (포화 − 1))만큼 더 떨어진다(폭락).
    //   한 번에 많이 팔면 같은 지역 spillDist도 안의 다른 항구에도 포화가 spill × (1 − 거리/spillDist)만큼 번진다(상인들이 남는 물건을 실어 돌린다)
    market: { stock: [80, 140], dep: [120, 160], depPrice: 0.45, sat: [160, 140], satPrice: 0.45, crash: 0.8, prodCap: 0.4, relayCap: 0.7, spill: 0.2, spillDist: 7 },
    // 중계무역 (자료 js/data/tradegoods.js RELAY · 규칙 rules.js R.relayMult·R.relayStockK): 산지가 아닌 큰 항구가 먼 곳의 물건을 들여와 판다
    //   사는 값 = 그 항구 시세 × buy (최소 산지 값 × floor) · 그 항구가 사 주는 값 = 시세 × sell
    //   유럽 바로 앞 중계항은 유럽 시장 값에 가깝게 판다: 사는 값 ≥ 이베리아 시세 × (nearCity[도시 이름] 또는 nearEU[이베리아까지 지역 거리])
    //   재고(살 수 있는 양) = 보통 재고 × stock × stockNear[이베리아까지 지역 거리] × stockCity[도시 이름] × stockGood[물건] — 수량은 여기서 맞춘다
    //   (2026-11-11 사용자 요청 — 베타 피드백 「알렉산드리아·베니스·이스탄불의 향신료·중국 도자기가 너무 싸고 너무 많다」.
    //    전: 알렉산드리아 후추 60닢 300통 → 리스본 243닢, 베니스 정향 366닢 → 리스본 725닢, 이스탄불 중국 도자기 435닢 → 리스본 893닢)
    relay: { buy: 0.8, sell: 0.6, floor: 1.15, stock: 0.6,
      // 중계품 매입 뒤 쌓이는 인상률. 보통 품귀와 각각 계산해 큰 쪽만 적용한다. 실제 입하량은 그대로다.
      pressure: { factor: 2, halfDays: 120, cap: 0.40 },
      nearEU: { 1: 0.8 },                                                     // 거리 1: 베니스·이스탄불·카파(지중해)·앤트워프(북유럽)
      nearCity: { '알렉산드리아': 0.62, '카이로': 0.62, '베이루트': 0.62 },          // 레반트·이집트 — 베네치아 갤리선이 향신료를 실어 가던 곳
      stockNear: { 1: 0.45 },
      stockCity: { '알렉산드리아': 0.45, '카이로': 0.45, '베이루트': 0.45 },
      stockGood: {} },
    // 이슬람 세력과의 싸움 (js/systems/relations.js G.Rel.faithFoe·fightNotoriety·faithFame — 2026-11-11 사용자 요청, 베타 피드백 「그라나다 사략함대를 막기만 했는데 악명 71」)
    //   기독교 나라의 제독이 이슬람 세력(nations, 또는 다스리는 도시가 절반 넘게 이슬람인 나라)의 배와 싸울 때:
    //   먼저 공격하면 악명 attack[배 갈래] (보통 군함 12 · 상선 8), 이기면 악명 win[배 갈래] (보통 5), 군함을 꺾으면 전투 명성 +winFame
    //   레판토 같은 큰 해전은 원래부터 악명이 없고 그 해전의 명성만 받는다 (G.Rel.afterBattle)
    faithFoe: { nations: ['그라나다 왕국', '오스만 제국', '맘루크 왕조'], attack: { navy: 3, merchant: 4 }, win: { navy: 0, merchant: 2 }, winFame: { navy: 10 } },
    // 토르데시야스·사라고사 조약 (js/systems/treaty.js, 자료 js/data/treaty.js): 새로 찾은 땅을 보고할 때 후원자 왕실의 몫이면 사례금 ×ownK,
    //   상대 왕실의 몫이면 ×otherK. 상대 왕실 반구의 상대 왕실 항구는 들어갈 수 없다 — 교섭 뇌물 bribe[0] + 크기 × bribe[1]
    treaty: { ownK: 1.15, otherK: 0.7, bribe: [1500, 600] },
    // 세상의 시장 사건 (js/systems/economy.js, 사건 표 js/data/econ.js): 하루 perDay 확률로 새 사건(동시에 max개까지), 처음에 seed개.
    //   전쟁(G.ECON_WARS)이 벌어지는 해에는 하루 warPerDay 확률로 그 나라 도시에 「전쟁」 사건. 사건 세기는 strength[0]~[1]배로 흔들린다.
    //   모자람 사건: 사는 값은 오른 몫의 buyShare만, 재고는 1 / (1 + 오른 몫 × stockK). 넘침: 재고 × (1 + 내린 몫 × glutStock).
    //   모자란 양 = (sat[0] + sat[1] × 크기) × needK × (배수 − 1) — 그만큼 팔아 채우면 값이 제자리로. 다른 상인들도 날마다 모자란 양의 npcFill씩 실어 온다.
    //   처음 rampIn 몫 동안 차츰 세지고 마지막 rampOut 몫 동안 차츰 가라앉는다.
    //   제독이 newsDist도 안에 있으면 사건이 일어날 때(조짐부터) 소식을 듣는다. 술집 소문은 rumorDist도 안의 사건, 한 번 들를 때 rumorAsk번(한 번에 rumorN가지)
    // 전설의 갑옷 (js/data/items.js legendCity · js/city/misc.js MK.legendTalk): 그 도시 시장 상인이 다시 자랑할 확률 hereAgain · 이웃 지역 시장에서 소문을 귀띔할 확률 rumor
    legendArmor: { hereAgain: 0.3, rumor: 0.3 },
    econ: { perDay: 0.1, max: 14, seed: 7, warPerDay: 0.02, strength: [0.85, 1.15], buyShare: 0.75, stockK: 1.2, glutStock: 1.5, needK: 0.6, rampIn: 0.12, rampOut: 0.3, newsDist: 12, rumorDist: 40, rumorAsk: 2, rumorN: 2, npcFill: 0.005,
      // 제독이 실어다 팔아 모자람이 풀림 (js/systems/economy.js E.sold): 남은 몫 fullLeft 아래면 「풀림」, 제독 몫이 partShare 넘으면 「한풀 꺾임」 · 그 도시 거리에서 localDays(꺾임 partDays)일, 이웃(hearDist도 · 같은 지역)에서 hearDays일 동안 이야기 · 도시마다 localTell/hearTell번까지
      relief: { fullLeft: 0.06, partShare: 0.4, localDays: 45, partDays: 25, hearDays: 90, hearDist: 22, localTell: 6, hearTell: 2, keepDays: 240, max: 30,
        localSure: 3, localLater: 0.5, hearChance: 0.45 } },   // 그 도시: 처음 localSure명은 꼭, 그 뒤엔 localLater · 이웃: hearChance
    // 육상 탐험: 식량·물은 쓰지 않고 금화 경비(landCost)만 나간다. 야영의 사냥·물 긷기(배의 식량·물 보급)는
    // 배(출발한 항구)가 near도 안에 보일 때만 할 수 있다 (js/systems/cargo.js G.Cargo.nearShip)
    // 주점 소문 (js/systems/tavernrumor.js): 한 주점이 품는 소문 n건, days일마다 새로, 가까움 무게의 실제 거리 눈금 geo(도), 온 세상이 떠드는 이야기 무게 hotK, 증거품 값 배율 evK
    tavernInfoLimit: 2,   // 한 번 들른 술집에서 계약·보물 지도 이야기를 물을 수 있는 횟수
    tavernRumor: { n: 3, days: 30, geo: 15, hotK: 3, evK: 1 },
    landPack: { near: 1.2 },
    // 회계 단계(R.skill('acct'), 0~3)의 혜택 (js/systems/blackmarket.js G.Acct): 한 번 들를 때 흥정 횟수 tries[단계](경리가 있으면 +puTry, 거절될 때마다 성공률 ×retryK),
    //   시장에서 후려치기 성공 뒤 결제 추가 협상 marketDeals회(성공률 marketDealChance, 추가 할인 marketDealDisc),
    //   배가 버티는 무게 +wt[단계], blackMarket 단계부터 크기 bmSize 이상 항구의 비밀 암시장 — 물건 bmItems가지(값 ×bmMarkup)·밀수품 bmGoods가지(산지 값 ×bmGoodMarkup),
    //   토르데시야스 조약 뒤에는 상대 왕실의 국기를 기간마다 bmFlags장 (js/systems/blackmarket.js BM.flag),
    //   bmPeriod일마다 바뀜, 거래마다 악명 +bmNoto
    // 흥정의 지력·매력 (js/city/trade.js T.haggleStat — 2026-11-08 사용자 요청): 지력·매력이 from 이하이면 예전 값 그대로(깎이지 않는다 — 지금 값이 바닥),
    //   from을 넘는 1점마다 성공률 +intP·chaP, 깎는 폭 +intD·chaD, 깎는 폭의 상한도 그만큼 올라간다. 경리가 있으면 제독과 경리 가운데 높은 쪽.
    //   일괄 거래 흥정은 한 번에 깎는 몫·상한에 깎는 폭 덤 × batchK, 시장 결제 추가 협상은 성공률 덤 × dealP · 깎는 폭 덤 × dealD
    haggleStat: { from: 50, top: 100, intP: 0.003, chaP: 0.004, intD: 0.0012, chaD: 0.0008, batchK: 0.5, dealP: 0.5, dealD: 0.3 },
    // 조선소 값 깎기 (js/city/shipyard.js Y.haggle — 2026-12-17 사용자 요청): 성공률·흥정 횟수는 교역소 값 깎기(T.haggleOdds·회계 단계)와 같고,
    //   깎는 폭은 교역소의 k배, 상한 cap(+귀족의 권한·지력·매력 덤 × k). 이번 입항 동안 배값·같은 배 짓기·개조비·수리비에 적용 — 배를 팔 때 값은 그대로
    yardHaggle: { k: 0.6, cap: 0.15 },
    acct: { tries: [1, 2, 2, 3], puTry: 1, retryK: 0.7, wt: [0, 0.04, 0.08, 0.12], marketDeals: [0, 1, 2, 3], marketDealChance: [0, 0.55, 0.7, 0.85], marketDealDisc: [0, 0.03, 0.05, 0.07], blackMarket: 3, bmSize: 2, bmItems: 3, bmFlags: 3, bmGoods: 2, bmMarkup: 1.5, bmGoodMarkup: 1.4, bmPeriod: 30, bmNoto: 1 },
    // 제독의 수명·생일 선물 (js/systems/lifespan.js): maxAge세 생일에 세상을 떠난다(아들이 있으면 뒤를 잇는다). warnFrom세부터 생일마다 귀띔.
    //   생일에 충성 giftLoyal 이상인 부하 가운데 가장 충성스러운 한 사람이 특기에 맞는 선물 하나(고맙다는 말에 충성 +giftLoyalUp),
    //   함께 배에 탄 아내·견습 아이도 선물 (아이와의 사이 +kidBond)
    life: { maxAge: 80, warnFrom: 75, giftLoyal: 90, giftLoyalUp: 2, kidBond: 3 },   // 이야기 엔딩 전에는 수명 제한을 적용하지 않는다
    // 해적의 소굴 (js/systems/pirate_lair.js · 자료 js/data/pirate_lairs.js — 2026-11-06 사용자 요청)
    //   kills: 한 바다에서 이름난 해적을 몇 명(서로 다른 사람) 무찌르면 소굴이 드러나나 · chiefs: 소굴을 지키는 두목 수(차례로 무찌른다)
    //   near: 소굴 앞바다(배를 대는 곳에서 °) · spawn: 두목 함대가 나타나는 거리(°) · cool: 두목 함대를 놓치거나 졌을 때 다시 나올 때까지(일)
    //   nextChief: 첫 두목을 이긴 뒤 둘째가 나오기까지(일) · ships·K: 두목 함대 척수(둘째 두목은 +1)·세기 · fame(해전 명성)·gold: 소굴을 손에 넣었을 때
    // 해적이 활동하는 바다 (js/systems/pirate_activity.js — 2026-11-07 사용자 요청)
    //   reports: 그 바다의 발견물이 몇 개 보고되어야 해적이 나타나기 시작하나 · start: 처음 빈도(본래의 몇 배) · rampYears: 본래 빈도가 될 때까지(년)
    //   always: 처음부터 활동하는 바다(왜구 · 바르바리 해적 · 모로코의 해적) · gate: 그 바다의 지리상 발견(이 발견물이 알려져야) · calmYears: 이름난 해적이 먼저 덤비지 않는 해(게임 시작부터)
    pirateAct: { reports: 5, start: 0.2, rampYears: 10, always: ['east', 'med', 'atl'], gate: { amer: 'westroute', ind: 'indiaroute', sea: 'malacca' }, calmYears: 5,
      truceDays: 90,   // 통행료를 내면 모든 바다에서 해적이 먼저 덤비지 않는 기간
      // 이야기 초반에는 통합 명성이 한도 이하일 때만 일반 해적과 순찰 함대의 출현 확률을 줄인다.
      story: { maxAct: 2, maxFame: 30000, rate: 0.2 },
      // 이름난 해적의 순찰: 일반 출현 확률 × rate, 출현 거리·배회 반경·추격 거리(°), 머무는 기간·조우 뒤 간격(일)
      patrol: { rate: 4, near: [1.8, 2.8], roam: 4, pursue: 1.5, days: 12, rest: 10 } },
    lair: { kills: 3, chiefs: 2, near: 2.5, spawn: [0.9, 1.6], cool: 20, nextChief: 2, ships: [4, 5], K: [0.75, 0.9], fame: 300, gold: 20000 },
    // 현상수배 벽보 · 해적 소문 · 해적 깃발 (js/systems/pirate_wanted.js — 2026-11-10 사용자 요청)
    //   현상금 = base × (역사 인물이면 hist) × (바다 하나 더할 때마다 +multi) — round 닢 단위. 벽보는 그 바다에서 지금 활약하는 이름난 해적 posters명까지.
    //   식당 소문: 들르는 동안 한 번, chance로 이름난 해적의 행방을 듣는다 (기한 days일, 앞바다 near°). 여급의 「이름난 해적의 소문」 사례금 기본값 maid.
    //   absorb: 무찌른 이름난 해적의 남은 무리를 같은 바다의 다른 해적이 흡수 — 한 해적이 max명까지. 한 명마다 배 +ships척 · 선원 +crew · 포술 +gun · 일기토 힘 +boss, 현상금 +흡수한 해적 현상금×bounty
    wanted: { base: 2000, hist: 2, multi: 0.2, round: 100, posters: 5, chance: 0.75, days: 12, maid: 650,
      absorb: { max: 2, ships: 1, crew: 0.08, gun: 0.1, boss: 4, bounty: 0.5 },
      // 토벌 보상 (2026-11-19 사용자 요청 「5만에서 10만 골드」): 현상금 = min × (역사 인물 hist) × (바다 하나 더할 때마다 +zone) + 흡수한 해적 한 명마다 min × abs, 많아야 max.
      //   예전의 base·hist·multi는 이 값이 없을 때(옛 조정값)만 쓴다. 이미 무찔러 장부에 적힌 현상금은 그대로 받는다.
      reward: { min: 50000, max: 100000, hist: 1.5, zone: 0.1, abs: 0.25 },
      // 나포한 해적의 체력·지력·무력·매력 범위와 항해·전투 특기. 기존 동료의 능력은 더 높은 쪽을 쓴다.
      recruit: { stats: [[72, 85], [62, 76], [80, 92], [56, 72]], skills: { nav: 2, ops: 3, gun: 2, sword: 2, shoot: 2, ship: 1 },
        specialties: [{ gun: 3, ship: 2 }, { sword: 3, shoot: 3 }, { nav: 3, gun: 3 }], wage: 240, loyalty: 60 },
      // 보물: 무찌르면 chance(역사 인물 +hist, 흡수 한 명마다 +abs, 많아야 max)로 그 해적의 궤짝에서 보물 하나 — 강한 해적이면 two 확률로 하나 더. 한 해적에 한 번 (js/data/pirate_loot.js)
      treasure: { chance: 0.35, hist: 0.25, abs: 0.15, max: 0.9, two: 0.3 },
      // 명검(공격 40~44): 강함(역사 인물 2 + 흡수한 수 + 더 다니는 바다 수)이 strong 이상인 해적 가운데 chance만큼이 찬다 — 해적마다 정해져 있다(id로 굴림).
      //   일기토에서 그 검으로 덤비고(두목 공격 = 검의 공격, 무력 str), 무찌르면 손에 넣는다. 한 해적에 한 번
      sword: { strong: 2, chance: 0.45, str: 88, skill: 2 } },
    voyagePlans: { noticeDays: 730, subscriptionDays: 730, deferDays: 30, investigationDays: 730,
      investigationGold: 600, investigationFame: 15, maxTasks: 3, firstGold: 1000, firstFame: 30,
      tradeQty: 8, tradeValue: 300, contactDays: 14, contactLevels: [1, 3, 6], archiveFame: 5,
      heirAge: 20, heirStat: 55, heirSkill: 1, inheritSkill: 0.5 },
    // 알림(갈색 쪽지 — js/ui/ui.js UI.toast): 보이는 시간 = baseMs + 글자 수×perChar (minMs~maxMs) · 같은 말 다시 띄우지 않는 시간 · 「지난 소식」에 남기는 수
    // 민족 발견물에서 나서는 동료 (js/systems/folkjoin.js): 민족 발견마다 chance로 · 품삯은 철새 셈의 payK배
    folkJoin: { chance: 0.03, payK: 0.8,
      haenyeo: { st: [85, 78, 66, 74], sk: { nav: 3, ops: 3, survey: 3, cook: 2, sci: 2 } } },
    notice: { baseMs: 900, perChar: 28, minMs: 1400, maxMs: 4000, bigMinMs: 5000, bigMaxMs: 8000, dismissMs: 180, repeatMs: 60000, bigRepeatMs: 10000, picQuietMs: 5000, keep: 40, recordKeep: 200, recordMax: 800 },
    // 거리 조작 안내는 게임 시작 후 석 달 안에만 보인다. 이후에는 설정의 키 설명을 쓴다.
    townControlsMonths: 3,
    // 대항해시대의 끝 (js/systems/eraend.js): 이날이 되면 세월이 멈추고 나레이션과 「항해의 끝」 결산으로 게임이 끝난다
    eraEnd: { y: 1701, m: 1, d: 1 },
    governorOffice: { cost:12000 },
    // 야영지에서 배 고치기 (js/scenes/land.js camp): 배가 보이는 곳(landPack.near)에서, 자재가 있을 때.
    //   days일 동안 날마다 배마다 최대 내구 × (perDay + perSkill × 조선 특기). 인원이 최저 승원 수보다 적으면 그 비율만큼 덜 고친다(crewFloor 아래로는 안 줄임).
    //   자재는 바다 위 수리와 같이 내구 1마다 matPerHp통. 하루마다 피로 +fatigue
    landRepair: { days: 2, perDay: 0.07, perSkill: 0.04, crewFloor: 0.3, fatigue: 3 },
    treasureHunt: { digDays: 1 },  // 보물 지도: 야영지에서 땅을 파는 데 드는 날
    // 같은 곳 맴돌며 야영하기 (js/systems/castaway.js): radius도 안을 한 야영지로 친다. 야영 사이가 gapDays일보다 벌어지면 처음부터.
    //   wilsonDays일 안에 wilsonCamps번 야영하면 「윌슨」 사건(한 번), 한 야영지에서 journalDays일 넘게 journalCamps번 넘게 야영하면 「표류기」(한 번).
    //   윌슨을 데리고 있으면 야영의 쉬기에서 피로가 wilsonRest 더 풀린다. 표류기를 지니면 야영 경비가 journalCost만큼 줄고 사냥·물 긷기가 journalFind배
    // 무덤 발견물의 일기토 (js/systems/tombduel.js · 사람과 대사는 js/data/tombguards.js):
    //   무덤지기(guard)에게 이기면 명성 × guardFame. 지거나 물러서면 retryDays일 동안 그 무덤에 다가가지 못한다(피로 +loseFatigue).
    //   도굴꾼(rob)을 이기면 명성 × robFame에 금화(발견 가치 × robLoot) — 지거나 물러서면 도굴꾼이 부장품(유물)을 들고 달아나 명성 × robbedFame.
    //   싸워 이기면 전투 명성 +battleFame. 무사의 능력은 발견의 어려움(pw) 1마다 statPerPw씩 세진다(pw 3 기준).
    // 가족 사건 (js/systems/familyevent.js · 대사 js/data/familyevents.js): 바다에서 아내와 seaChance(앞 장면에서 seaGap일 넘게),
    //   여급과의 데이트는 호감 dateAff부터 같은 사람과 dateGap일에 한 번, 고향 부두 마중은 dockDays일 넘게 떠났을 때 dockChance,
    //   집에 돌아온 장면은 returnDays일 넘게 떠났을 때, 집의 하루는 homeGap일에 한 번까지 homeChance, 해산 cradleDays일 앞이면 요람,
    //   배에 탄 아이와 항구의 장면은 portGap일에 한 번까지 portChance
    famEv: { seaChance: 0.06, seaGap: 20, dateAff: 40, dateGap: 7, dockDays: 120, dockChance: 0.7, returnDays: 45, homeChance: 0.5, homeGap: 25, cradleDays: 60, portChance: 0.2, portGap: 30 },
    tombDuel: { guardFame: 1.25, robFame: 1.1, robLoot: 0.08, robbedFame: 0.7, retryDays: 30, loseFatigue: 10, battleFame: 4, statPerPw: 0.04 },
    // 전설 속 인물 (js/systems/legends.js): 세 형제를 만나는 횟수 · 중국 술집에서 한 번 들른 사이 술을 사는 횟수 · 탁군 좌표·반지름(도)
    //   제갈량: 유비가 부관일 때 여관 들르는 횟수 · 달타냥: 프랑스 시장에서 사는 물건 수·빌려줄 돈 · 셰헤라자드: 이슬람 도서관에서 한 번 들른 사이 읽는 책 수 · 그 가운데 꼭 있어야 하는 책(scheBook, 『천일야화』)
    //   알라딘·알리바바: 오스만 교역소 출자 등급 · 알리바바는 부하가 aliBabaMates명을 넘어야(마흔 도적보다 많은 무리) · 부하가 된 뒤 처음 충성심
    fairy: { chance: 0.3, coolDays: 45, nearR: 2.5 },   // 숲에서 만나는 옛이야기의 아가씨: 날마다 확률·거절 뒤 쉬는 날·도시 근처 거리
    // 거리를 거니는 동료 (js/systems/matestroll.js · 2026-11-07): 공주·셰에라자드·엘리자베타·마녀가 일행에 있으면 입항마다 이 확률로 한 명이 거리에 나온다 (출항 전까지 그 한 명만)
    mateStroll: { chance: 0.1 },
    // 여급의 인사 — 이번 만남을 포함한 단골 기준과 호감에 따른 말씨
    maidGreeting: { regular: 4, fond: 20, dear: 50, close: 80 },
    // 여급과 혼인한 뒤 그 술집 (js/systems/maidswap.js · 2026-11-09 베타 피드백 #162): 부인이 그 술집에 들르는 확률(술집에 들어설 때)·다시 들르기까지 날수 ·
    //   새 여급에게 부인의 안부를 전하면 오르는 호감 (한 번 들른 사이 한 번)
    maidWife: { dropChance: 0.35, dropGap: 20, sisAff: 3 },
    legends: { meets: 3, drinks: 3, zhuoLon: 115.97, zhuoLat: 39.49, zhuoR: 0.45, innVisits: 3, dartBuys: 3, dartLoan: 2000, books: 10, scheBook: 'b_nights', investLv: 5, aliBabaMates: 40, loyal: 80 },
    castaway: { radius: 0.6, gapDays: 30, wilsonDays: 30, wilsonCamps: 10, journalDays: 90, journalCamps: 15, wilsonRest: 8, journalCost: 0.15, journalFind: 1.25 },
    // 잠입 (js/systems/sneak.js): 성공 가망 = 바탕(base) + 변장 + 말(못 하면 lang0, 단계마다 langLv) + 화술 × speech + 모국어 동료(native)
    //   − 악명 × noto(최대 notoMax) − 얼마 전(alertDays일 안) 들킨 일(alert). min~max로 자른다.
    //   터번: 이슬람 도시 turban(성지 turbanHoly) · 중국 항구 turbanChinaPort · 중국 내륙 turbanChina. 명나라 옷: mingrobe
    //   국기(조약 항구에서 그 나라 배 행세 — 암시장): flag
    //   들키면 confiscate 확률로 쓴 변장 도구 하나를 불태운다(1 = 언제나 — 여러 개 있으면 다음에 또 쓴다). 교섭으로 받은 통행 허가는 passDays일.
    //   med = 지중해 이슬람 항구로 치는 상자 [위도 남, 위도 북, 경도 서, 경도 동]. nonIslam = 이 나라가 다스리면 이슬람 도시라도 그냥 들어감
    // 남겨 둔 함대 (js/systems/strandfleet.js): 탐험대가 배에서 farDeg° 넘게 떨어진 항구에서 새 배를 지으면 원래 배는 그 자리에 남는다 —
    //   keepDays일 안에 findR° 안으로 찾으러 가면(출발 항구에 남겼으면 그 항구에 들어가면) 되찾고, 지나면 폐기. warn = 남은 날이 이만큼일 때 일러 줌
    // 오를레앙의 처녀 잔 (js/systems/joan.js): 못 본 척하거나 일기토에 지면 coolDays일 뒤에 다시 (태우기를 거절하면 그 두 배)
    joan: { coolDays: 30 },
    strand: { farDeg: 3, keepDays: 730, findR: 1.0, warn: [365, 90, 30] },
    // 난이도별로 흐르는 날 (2026-11-11 피드백 — 대항해시대 3의 「입항 10일」이 가혹했다): 배로 입항할 때는 흐르지 않고,
    // 성문으로 걸어 들어올 때와 출항할 때(출항 준비) 흐른다. js/scenes/city.js C.arrival · js/city/harbor.js H.depart (R.portDays)
    portDays: { easy: 1, normal: 3, original: 10, hell: 10 },
    // 도시 업무에 드는 시간. 게임 날짜로 계산하는 숙박·출항·훈련 등의 일수는 별도다.
    cityWork: {
      perHour: 5, escort: 90, restPerNight: 15, fullNights: 5,
      homeRest: { perDay: 50, maxDays: 30, quick: [1, 2, 3, 7, 30] },
      // 문을 여는 시각은 포함하고 닫는 시각부터는 입장을 막는다. 야시장은 도시마다 장날이 다르다.
      opening: { start: 8, end: 20, tavernEnd: 4, nightEnd: 3, marketPeriod: 3,
        always: ['home', 'inn', 'church', 'harbor', 'gate'], late: ['tavern', 'guild', 'library'] },
      // 기본 피로를 더하고 회복량을 뺀 뒤에만 0~100으로 제한한다.
      relief: { drink: 8, treat: 15, chat: 8, visitFriend: 14, saleGrowth: 10, pray: 10, heal: 15, street: 2 },
      persuasion: { easy: .65, hard: .35, success: 50 }, skillDays: 10,
      report: { contract: 50, existing: 5 },  // 시간을 포함한 최종 회복량. 기존 발견은 접수 건당 계산한다.
      hours: {
        free: 0, info: 1, talk: 1, recruit: 2, organize: 1, chores: 2,
        drink: 1, treat: 2, rumor: 1, poker: 3, company: 2,
        meal: 1, feast: 2, coffee: 1, bounty: 1,
        skim: 1, read: 2, study: 3, win: 2, lose: 6, flee: 1,
        chat: 1, visitFriend: 2, saleGrowth: 1, pray: 1, heal: 1,
        shortPitch: 1, pitch: 2, longPitch: 3,
        deal: 1, repair: 2, audience: 2, report: 2, training: 3, business: 1
      },
      // 별도 지정이 없는 업무. 항구와 성문에서는 정보 명령만 따로 시간을 매긴다.
      buildings: { harbor: 'free', gate: 'free', tavern: 'talk', restaurant: 'bounty',
        inn: 'talk', library: 'info', trade: 'deal', shipyard: 'repair', market: 'deal',
        palace: 'audience', mansion: 'audience', factory: 'company', company: 'company',
        guild: 'business', church: 'talk', exchange: 'deal', museum: 'info', gallery: 'info', zoo: 'info' }
    },
    songStudy: { visits: 3, days: 90, seaRange: 12, landRange: 20 },   // 바닷길 노래: 입항 횟수와 항해·육상 탐험 일수, 가장 가까운 고장까지의 각거리
    concertDice: {
      drops: [{ fame: 2500, count: 8, batch: 5 }, { fame: 1000, count: 7, batch: 4 },
        { fame: 300, count: 6, batch: 4 }, { fame: 0, count: 5, batch: 3 }],
      unlocks: { 8: [300, 2, 500], 12: [1000, 5, 2000], 20: [2500, 10, 5000] },
      firstDrop: .10, dropInterval: [1.14, 1.68], tapInterval: .16,
      instrumentCooldown: 3, stringDuration: 2,
      minimum: 0, firstCap: 1500, encoreCap: 3000, encoreAt: 50,
      cheerPer: 100, cheerSave: .10,
      blankChance: { 4: 1 / 4, 6: 2 / 6, 8: 3 / 8, 12: 5 / 12, 20: 9 / 20 },
      skilled: .07, room: .09, ensemble: [0, 0, .12, .20, .29, .39, .48, .56, .64],
      rescueMax: .95, instruments: { strings: [.25, .55], bow: [.40, .36], drum: [.12, .72], wind: [.30, .48] }
    },
    // 도크 (js/systems/dock.js): 모항 home척 · 다른 항구 other척까지. 모항이 아닌 도크에 keepDays일 넘게 두면 폐기. warn = 남은 날이 이만큼일 때 일러 줌
    dock: { home: 10, other: 3, keepDays: 730, warn: [90, 30] },
    discoveryValueStars: [0, 7000, 9000, 11000, 13000, 15000, 18000, 22000, 27000, 35000, 45000], // 발견 가치별 별빛 등급 하한
    sneak: { base: { holy: 0.1, islam: 0.4, closed: 0.25, treaty: 0.35, wanted: 0.3, ottoman: 0.4 },
      ottomanFee: { base: 1200, perSize: 600 }, // 교황령·신성로마제국에서 오스만 제독이 통행을 교섭할 때
      turban: 0.35, turbanHoly: 0.45, turbanChinaPort: 0.12, turbanChina: 0.04, mingrobe: 0.35, flag: 0.35,
      lang0: -0.1, langLv: 0.06, speech: 0.05, native: 0.1, noto: 0.003, notoMax: 0.2, alertDays: 30, alert: -0.15,
      min: 0.05, max: 0.95, confiscate: 1, passDays: 365, med: [29, 41.5, -6.5, 37],
      nonIslam: ['카스티야', '에스파냐', '아라곤', '포르투갈', '프랑스', '영국', '잉글랜드', '네덜란드', '프로이센', '독일 제국', '이탈리아 왕국', '구호기사단',
        '베네치아', '제노바', '러시아 제국', '러시아 차르국', '돈 코사크', '스텐카 라진 반란군', '푸가초프 반란군', '영국 동인도 회사', '네덜란드 동인도 회사',
        '시크 미슬 연맹', '시크 제국', '마라타 동맹', '청', '준가르 칸국', '알와 왕국'] },
    // 단서 겹치기 (js/systems/discovery.js): 다른 곳(다른 도시의 술집·교역소, 다른 후원자, 다른 책, 망루·원주민…)에서 같은 발견의 단서를 또 얻으면 겹친다.
    // 배열은 겹수(0~4)별 값. sense: 망루·정찰대가 알아채는 거리, find: 실제로 찾는 반경(바다·뭍), zone: 계약 목적지 원의 크기, fish: 낚시 희귀어 확률 덧셈
    // 단서 없이 찾기 (js/systems/discovery.js D.noClueChance): 단서가 없는 발견물은 찾는 반경 안에 든 날마다 이 확률로만 찾는다.
    // sea·land 기본 + 기술 1레벨마다 skill(바다 측량 / 뭍 역사학, 짐승·자연은 과학 절반) + 망루 표식 mark + 가운데 가까울수록 center + 배를 세우고 탐색 search, 최대 max
    // 조합 의뢰의 유예 (js/systems/quest.js): 기한이 지나면 의뢰 기한 × k일(최소 min·최대 max) 동안 「기한 지남」으로 남아 마치면 사례·명성 절반. 그 뒤 조합이 거둬들인다
    // 교역소 일괄 거래 (js/city/trade.js T.batch): 여러 품목을 골라 한꺼번에 사고팔 때, 결제 전에 회계 단계만큼(흥정 횟수 acct.tries) 「한꺼번에니 더 깎아/쳐 달라」.
    //   한 번에 깎이는 몫 = base + 회계 단계 × perAcct + 경리 purser(+경리 회계 × 0.005) + 물량(통 수 / bulkPer × bulkMax, 최대 bulkMax). 2차부터 ×0.7, 모두 합쳐 cap까지.
    //   성공 확률은 값 깎기와 같은 T.haggleOdds — 차수마다 ×fade, 거절당할 때마다 ×acct.retryK. 파는 쪽 웃돈은 깎는 몫 × sellK (들여온 물건·다른 곳에서 산 몫에만)
    // 항해 중 사건의 저절로 넘기기 (js/ui/ui.js UI.autoRun): 폭풍·바다의 사건·해일·맞바람 — 처음에는 기다리고, 같은 말·물음이 두 번째부터는 ms 동안 입력이 없으면 지난번처럼
    seaAuto: { on: true, ms: 5000 },
    batchDeal: { base: 0.03, perAcct: 0.015, purser: 0.015, bulkPer: 2000, bulkMax: 0.03, cap: 0.22, sellK: 0.7, fade: 0.8, floor: 0.8, ceil: 1.2 },   // floor·ceil: 값 깎기와 일괄 흥정을 합쳐 사는 값은 시세 ×0.8 아래로, 파는 값은 ×1.2 위로 가지 않는다 (QA 2026-10-23)
    questLate: { k: 0.5, min: 20, max: 60 },
    /* 의뢰(조합 의뢰·상선 호위·회사 임무)의 기한과 보수 (2026-11-07 베타 피드백 #156 「밀수 선단을 쫓다 기한이 끝난다」 — js/core/rules.js R.questDays·R.questDeadline·R.questFloor)
       · 날수는 직선거리가 아니라 실제 뱃길(G.Nav.path) ÷ 초심자 선속. 초심자 카라벨(상인·항해술 0·기본 선원)로 리스본에서 실제로 자동 항해해 잰 값:
         발렌시아 뱃길 13.1° 16일 · 런던 21.2° 24일 · 제노바 22.4° 30일 (예전 셈은 8·15·18일이었다)
       · 기한 = 뱃길 날수 × slack + port (보급·날씨·길 헤맴·입항 여유). 예전에 주던 기한보다 짧아지지는 않는다
       · 보수는 적어도 「기한 동안의 식량·물 값 × supplyK」 — 선원은 지금 선원·최저 인원·refCrew 가운데 큰 수로 센다
       · quarrySea·quarryBattle: 의뢰로 쫓는 배(회사 임무의 밀수선단·경쟁사 화물선, 왕명의 나포 대상)는 바다에서 초심자 선속의 quarrySea배로만 달아나고,
         해전에서는 배 속력이 quarryBattle배 — 짐을 가득 실은 배다. 한 번 누르면 붙을 때까지 따라간다 (js/scenes/sea.js chase) */
    quest: { refSpeed: 0.75, slack: 1.5, port: 10, supplyK: 3, refCrew: 40, quarrySea: 0.55, quarryBattle: 0.65 },
    // 늦게 나온 책의 필사본: 1700년 전부터 있던 발견물인데 실린 책이 모두 after년 뒤에 나오면, 그 가운데 첫 책을 from년부터 도서관에서 읽는다 (js/data/clues.js G.bookOpenY)
    bookEarly: { from: 1580, after: 1700 },
    // 거절해도 다시 찾아오는 사건(돈키호테·심청·포카혼타스·무굴 디우의 포술장)이 다시 묻기까지의 날 수 — 첫 거절 뒤 30일, 두 번째 90일, 세 번째 1년, 그 뒤로는 5년마다 (js/core/util.js U.reaskDays)
    reask: [30, 90, 365, 1825],
    // 유적에는 역사 유적과 건축물이 함께 든다. 미신·종교는 도감 갈래를 가로지르는 관심사다.
    discoveryClueKinds: ['geo', 'ruin', 'treasure', 'myth', 'faith'],
    noClueFind: { on: true, sea: 0.15, land: 0.18, skill: 0.04, mark: 0.12, center: 0.15, search: 0.25, max: 0.6 },
    birdRevisit: { years: 2, fameK: 0.10, radius: 0.65 }, // 조류·나비: 마지막 관찰로부터 2년 뒤 현장 재방문마다 최초 발견 명성의 10%
    chartSurvey: { max: 4 }, // 재탐사: 윤곽 → 강 → 산 → 지형. 시야 밖으로 나갔다 돌아와야 한 번 더 센다.
    clueStack: { max: 4, sense: [1, 1.4, 1.7, 2.0, 2.3], find: [1, 1, 1.2, 1.35, 1.5], zone: [1, 1, 0.72, 0.5, 0.34], fish: 0.75, stackW: 0.35 },
    chainStudyDays: 1,  // 앞선 발견 기록을 도서관 자료와 대조하는 데 드는 날
    // 발견의 여파: 발견 갈래에 따라 피로·규율이 즉시 달라진다 (discovery.js).
    // (예전의 '스트레스'는 피로 하나로 합쳤다 — 옛 저장의 스트레스는 불러올 때 절반을 피로에 더한다, main.js)
    discoveryImpact: {
      awe:     { fatigue: -16, discipline: 2 },
      triumph: { fatigue: -13, discipline: 5 },
      delight: { fatigue: -9,  discipline: 3 },
      wonder:  { fatigue: -7,  discipline: 2 },
      fear:    { fatigue: 14,  discipline: -4 },
      grief:   { fatigue: 4,   discipline: 3 },      // 숙연함 — 노예무역의 현장 같은 곳 (moredisc.js 고레 섬)
      rest:    { fatigue: -25, discipline: 8 }       // 휴양 — 휴양지 섬 40곳 (resortdisc.js · 2026-10-30): 감동보다 피로가 더 풀리고 규율이 오른다
    },
    // 발견의 여파로 규율이 0에, 피로가 100에 닿으면 규율 recover 이상·피로 100−recover 이하로 돌아올 때까지 야외 발견 반경이 줄어든다. (피로 0은 푹 쉰 상태라 벌칙 아님 — QA 2026-10-23)
    discoveryStrain: { recover: 10, findK: 0.35 },
    // 물은 식량보다 싸다 (보급값 × waterPrice). 자재(수리용 목재·밧줄·돛천): 한 통 값 = 보급값 × matPrice
    waterPrice: 0.5, matPrice: 3,
    // 바다 위 수리: 내구 1을 고치는 데 드는 자재(통). 새 게임은 자재 matStart통으로 시작
    //   선장이 없거나 조선기술이 낮은 배는 함대의 가장 좋은 조선기술 × seaRepairShare로 고친다 (1 = 기함과 같은 빠르기 · 2026-10-25)
    matPerHp: 0.4, matStart: 10, seaRepairShare: 1,
    // 보급에서 식량·물·자재를 줄이면(교역품 자리를 내려고) 이 항구 보급값 × supplyRefund 로 되판다
    supplyRefund: 0.5,
    tradeSupplyDays: 10,   // 교역 전에 보급을 권하는 남은 일수 (교역품 대체분 제외)
    // 테스트용 캐릭터(만들기 화면에서 이름 「이강희」 + 엔터): 능력치·행운(최대 99), 소지금, 첫 함대(배 ID — 앞의 것이 기함)
    // 모조품(js/systems/fakes.js): 값 = 발견물 가치 × priceK, 둘 다 바치면 사례금 × bothK·신뢰 +bothTrust, 들키면 벌금 = 사례금 × fineK 또는 옥살이 jailBase+세력×12+0~25일
    //   상인은 달마다 day일에만, 도시 등급(G.CityIcon.tier: 1 소도시·2 중도시·3 대도시·4 수도) minTier 이상에만 나오고, 한 번 나올 때 stock개만 판다
    fakes: { priceK: 0.12, bothK: 1.3, bothTrust: 10, fineK: 0.6, arrestBase: 0.3, jailBase: 20, day: 7, minTier: 2, stock: 2 },
    testChar: { stat: 99, luck: 99, gold: 999999999, look: 'ganghui', ships: ['geobukseon', 'galleon'] },   // look: 얼굴·반신상·걷는 그림·일기토 시트 이름 · gold: 소지금 최대(9억 9999만 9999닢)
    // 여관 허드렛일: 한 번에 최대 maxDays일. 하루에 명성이 famePerDay씩 내려가고(제독이 허드렛일을…), 그 고장 말을 익힌다 —
    // 말 단계(모름→기초→보통→능숙)마다 일한 날 langDays[지금 단계]일이 쌓이면 한 단계 오른다(지력이 높으면 빨리: 지력 50 기준)
    innWork: { maxDays: 90, restNights: 10, famePerDay: 1, langDays: [40, 80, 120], reliefGold: 3000 },   // reliefGold: 돈이 0이 되면 (최저가 배 1척 +) 이만큼 모일 때까지 날수 제한 없이 일한다 (2026-11-23)   // 석 달을 넘겨 일할 수 없다 — 여관에서 열흘 넘게 묵으면 다시 석 달 (2026-10-20)
    // 식당 한 끼: 값 = base + 도시 등급×size + 음식 등급×tier, 하루 한 번 피로·체력을 회복 (js/city/restaurant.js)
    //   minSize = 식당이 서는 가장 작은 도시 등급 (그보다 작아도 이름난 음식이 있으면 선다 — js/data/cuisine_place.js)
    restaurant: { base: 5, size: 3, tier: 4, rest: [0, 8, 13, 15], hp: [0, 1, 2, 3], minSize: 2, disc: [0, 2, 3, 4], so: [0, 1, 1, 2], first: { so: 4, rest: 4, disc: 2 } },   // disc: 규율이 오르는 만큼 · so: 사교 명성이 살짝(사교 배수 ×3 전) (음식 등급별, 2026-10-17)
    // 커피 메뉴 (js/systems/coffee.js · 2026-10-30): 커피를 한 번에 minQty통 넘게 팔면 그 문화권 식당에 메뉴 하나 · 한 잔 값 = base + 도시 크기×size + 등급×tier
    //   so: 등급별 사교 명성(화면에는 3배) · first: 처음 맛보는 메뉴에 더 얹는 명성 · rest: 풀리는 피로
    coffee: { minQty: 10, base: 4, size: 2, tier: 3, so: [0, 2, 3, 4], first: 8, rest: 7 },
    // 시세의 출렁임: 도시·품목 갈래마다 천천히 오르내린다 (최대 ± driftAmp, 주기 driftPeriod[0]~[1]일)
    driftAmp: [0.08, 0.15], driftPeriod: [70, 200],
    // 후원자의 대가 바뀔 때 (succession.js): 그 자리의 신뢰는 sponsorKeep만 남고, 제독의 자녀가 뒤를 이으면 모든 신뢰가 heirKeep만 남는다.
    // 유산: 떠난 사람과의 신뢰가 legacyTrust 이상이면 legacyBase + (신뢰 − legacyTrust)/60 확률로 물건·돈(재력 × 세력 × legacyGold)을 남긴다
    succession: { sponsorKeep: 0.5, heirKeep: 0.3, legacyTrust: 70, legacyBase: 0.35, legacyGold: 250,
      eldestRankDrop: 3, parentTrust: 70, heirFameRatio: 0.5 },
    // 가족 (family.js): 결혼 뒤 자택에 들르거나 쉴 때 conceive 확률로 아이가 생긴다(마지막 출산 뒤 gapDays일이 지나야).
    // 아이 수 (wives.js W.sexesOpen, 2026-10-24): 부인 한 사람에게 perMother명까지 · 아들은 모든 부인을 합쳐 sons명까지 · 딸은 부인마다 daughtersPer명까지
    // 배우자 (wives.js): 본처를 포함해 maxSpouses명까지. 옛 저장에 더 많아도 없애지는 않고 새 혼인만 막는다.
    // gestation일 뒤에 태어나고(쌍둥이 twins), adult세가 되면 뒤를 이을 수 있다. 가정교사는 한 아이에게 해마다 한 번, 값 eduCost닢
    // 유행 (js/systems/fad.js): window일 안에 같은 지역의 서로 다른 도시 need곳에서 같은 물건을 profit 이상 이익으로 팔면 chance 확률로 유행
    // → days일 동안 그곳에서 그 물건 값이 mult배 · 끝나면 같은 곳·같은 물건은 cooldown일 동안 쉰다
    // 자연재해 (js/systems/disaster.js · js/data/disasters.js)
    //  random: 이름 없는 재해의 잦기(배수, 0 = 역사 재해만) · localK: 탐험대가 재해가 잦은 땅을 걸을 때 더 잦게 · volcanoRate/volcanoNear: 화산 한 곳이 한 해에 터질 확률(멀리/곁에 있을 때)
    //  news: 이만큼(°) 안의 재해는 소식이 온다 · loss: 대원을 잃는 몫 [최소, 최대] × 세기 (한 번에 많아야 maxLoss) · flee: 조짐을 알아채 피하면 피해 배수 · hurt: 부하가 다칠 확률
    //  mitig: 운용술·의학 한 단계마다 피해를 줄이는 몫 · detect: 조짐을 알아챌 확률 (갈래별 기본 + 과학·측량·역사학 단계마다, 역사 재해는 역사학 2단계 이상이면 histBonus)
    //  tsuInland: 해안에서 이만큼(°) 넘게 들어와 있으면 해일이 닿지 않는다 · seaCoast: 바다에서 해안 이만큼 안이면 해일에 배가 상한다 · ship: 배가 상하는 몫(최대 내구 대비)
    //  cityDays: 재해를 입은 도시의 시장 값이 뛰는 날 · relief: 구호금 기본값 · stayFatigue: 재해 자취 안을 걸을 때 하루 피로(× 세기)
    disaster: { on: true, random: 1, localK: 4, volcanoRate: 0.012, volcanoNear: 0.5, news: 15,
      loss: { quake: [0.02, 0.07], volcano: [0.04, 0.14], landslide: [0.05, 0.15], tsunami: [0.08, 0.22], flood: [0.04, 0.12] },
      flee: 0.3, hurt: 0.35, maxLoss: 0.35, mitig: { ops: 0.08, med: 0.06 },
      detect: { quake: 0.03, volcano: 0.35, landslide: 0.25, tsunami: 0.25, flood: 0.4, sci: 0.12, survey: 0.1, hist: 0.1, nav: 0.05, histBonus: 0.2 },
      tsuInland: 0.3, seaCoast: 0.6, ship: [0.08, 0.3], cityDays: [60, 150], relief: 120, stayFatigue: 1.2,
      // 재해에 직접 닿았을 때 위험에 놓인 선원 중 잃는 몫. 세기·거리·대처와 운용술·의학을 반영한다.
      contactCrew: { quake: .055, landslide: .08, flood: .045, fire: .065, volcano: .095, tornado: .07, hurricane: .06, waterspout: .045 },
      ground: { warn: .92, contact: 1.35, sample: .022,
        quake: { warning: 1.05, life: 5.1, width: .057, reach: .95, fatigue: 14, discipline: 6, still: .5 },
        landslide: { warning: 1.05, life: 5.8, width: .065, reach: .78, speed: .52, rocks: 19, rate: .032, fatigue: 17, discipline: 7 },
        flood: { warning: .75, life: 6.9, width: .145, reach: .67, rainDays: .85, fatigue: 12, discipline: 5 },
        fire: { warning: .90, life: 9.5, width: .085, reach: .49, burnDays: 3.0, spreadSpeed: .20, rate: .031, fatigue: 16, discipline: 6 },
        volcano: { warning: 1.15, life: 13.5, width: .068, reach: 1.25, speed: .19, fatigue: 21, discipline: 9 } },
      // 이동 재해의 속도는 °/일, 남은 시간·유예는 게임 속 날로 센다.
      moving: { cooldown: 13, contact: 2.1,
        tornado: { rate:.032, lat:[12,61], months:[3,10], grounds:['grass','steppe','savanna','forest','jungle'],
          speed:[.16,.29], curve:.11, lead:[.95,1.65], warn:1.55, wrongSurface:1.1, fatigue:15, discipline:7 },
        hurricane: { rate:.021, lat:[7,41], months:[5,11], grounds:['sea'],
          speed:[.24,.43], curve:.065, lead:[1.8,3.15], warn:2.65, wrongSurface:5.8, fatigue:12, discipline:6, hull:.14 } } },
    // 해전 함대 명령 (js/scenes/battle.js — 기함을 뺀 배들)
    //  craneStep/craneMax: 학익진 날개 한 칸의 벌림(라디안)·가장 많이 벌리는 각 · craneR: 적에게서 사정거리의 몇 배 거리에 서는가
    //  envSpread: 우리 배들이 적을 감싼 각(라디안)이 이만큼(2척 / 3척 이상)이면 포위 · envelop: 포위한 적에게 포격 피해 + [2척, 3척 이상]
    //  focusR: 일제 공격에서 붙는 거리(사정거리 배수) · volley: 두 척 넘게 한 적을 함께 쏘면 피해 + · board: 선원이 적의 이만큼 배면 올라탄다
    //  gunR·gunKeep: 포격전에서 서는 거리와 물러나기 시작하는 거리(사거리 비율) · guardR: 호위하는 배가 기함에서 떨어진 거리 · slotR: 자리에 왔다고 보는 거리
    fleetOrders: { craneStep: 0.62, craneMax: 1.45, craneR: 0.72, envSpread: [1.6, 2.6], envelop: [0.2, 0.35], focusR: 0.55, volley: 0.15, board: 1.5, gunR: 0.82, gunKeep: .55, guardR: 120, slotR: 35 },
    // 시대의 유행·세상의 유행 (js/systems/era.js · js/data/eratrade.js)
    //  strength: 시대 수요 배수의 세기(1 = 자료 그대로) · worldPerYear: 저절로 이는 유행이 한 해에 몇 번 · worldMin: 그 시대 수요가 이만큼 넘는 물건만 · worldMult/worldDays: 그 유행의 값 배수·날
    //  discChance/discGoods/discMult/discDays: 발견이 알려졌을 때 유행이 일 확률·물건 수·배수·날 · spreadDays/spreadChance: 세상의 유행이 이웃 유럽 지역으로 번지는 때·확률
    era: { on: true, strength: 1, worldPerYear: 2.5, worldMin: 1.05, worldMult: 1.7, worldDays: [60, 120], discChance: 0.85, discGoods: 2, discMult: 2, discDays: [90, 150], spreadDays: 30, spreadChance: 0.4 },
    // 물가 — 가격 혁명 (js/data/pricelevel.js · R.priceLevel, 2026-11-19): 지역 물가 배수 L에서 갈래마다 1 + (L − 1) × 세기 × strength
    //  goods: 교역품·시장 물건 · food: 식량·물 (곡식이 더 많이 올랐다) · wage: 선원 품삯·동료 월급 (임금은 물가를 못 따라갔다)
    //  ship: 배값·수리·대포·삭구·자재 · inn: 여관 · invest: 출자 문턱 · on: false면 모두 1
    priceLevel: { on: true, strength: 1, goods: 1, food: 1.2, wage: 0.6, ship: 0.8, inn: 1, invest: 1 },
    fad: { profit: 0.3, need: 3, window: 90, chance: 0.3, mult: 3, days: 60,
      cooldown: 180 },
    // 자택에서 아이와 보내는 시간 (js/systems/homelife.js): 능력 상한 statMax · 특기를 익힐 확률 skillChance · 장부를 맡기면 지력×ledgerGold닢
    // · 가족 저녁의 피로 회복 dinnerRest · 사이가 cold 아래면 서먹한 첫마디(함께하면 +coldBonus) · 집을 longAway일 넘게 비웠다 오면 키 재기
    // · 생일 앞뒤 birthdayDays일 · 집에서 일이 생기는 간격 happenGap일·확률 happenChance · 바다에서 추억의 물건: 피로 keepFatigue부터 하루 keepChance, 피로 −keepRest
    homelife: { statMax: 90, skillChance: 0.6, quoteSkillMax: 1, ledgerGold: 4, dinnerRest: 10, cold: 30, coldBonus: 2, longAway: 300, birthdayDays: 10,
      happenGap: 20, happenChance: 0.55, keepChance: 0.03, keepRest: 4, keepFatigue: 25 },
    // 숨은 거처 (2026-11-05 사용자 요청 — wives.js W.lodgeAsk): 본부인이 자택에 있으면 둘째 부인부터는 총독 관저·빈 고향 자택에서 지내게 할 수 있다.
    // monthHome·monthGov: 달마다 본부인에게 들킬 확률(빈 자택 · 총독 관저) · visitWithWife: 본부인을 태우고 그 항구에 들어설 때
    // 들키면: 소지금+예금의 lossRate(적어도 lossMin닢)를 잃고, 본부인의 정 -love · coldDays일 동안 아이가 생기지 않고 배에 타지 않는다 · 숨은 부인은 본래 집으로(sideCold일 마음을 닫음)
    wives: { hideHome: 0.7, conceive: 0.3, maxSpouses: 12,
      // monthLair: 해적 본부에 데려온 부인을 본부인이 알아챌 달마다 확률 (외딴 해적 섬이라 0 — 본부인을 태우고 들어가면 visitWithWife)
      lodge: { monthHome: 0.06, monthGov: 0.03, monthLair: 0, visitWithWife: 0.5, lossRate: 0.25, lossMin: 30000, love: 40, coldDays: 180, sideCold: 120 } },
    kidVoy: { chance: 0.02, gap: 60 },   // 배에 탄 아이의 하루 (js/systems/kidvoyage.js): 바다 위 하루마다 일어날 확률 · 같은 아이는 며칠에 한 번까지
    // 아이가 자라는 길 (js/systems/kidgrow.js — 2026-11-10 「너무 강한 2세가 쉽게 탄생한다」):
    //   타고난 그릇 = 처음 능력 + potLo~potHi (타고난 재주 ±giftPot). 그릇 아래에서는 (그릇−지금)/room 확률(적어도 minP)로 +1, 그릇에 닿으면 breakP
    //   특기: 기본 확률 × lvK[지금 단계] × 지력(intK) · 어른(16) 전에는 skillMax까지 · 가정교사 tutorSkill · 견습 달마다 apprSkill
    //   해마다(6~15세) goodYear 「좋은 해」(능력 +1) · badYear 「힘든 해」(그해 저절로 자라지 않음) · 어머니에게서 말 momLang · 특기 momSkill (해마다 하나씩)
    kidEdu: { potLo: 6, potHi: 26, giftPot: 6, room: 12, minP: 0.25, breakP: 0.05, statMax: 90, skillMax: 2, lvK: [1, 0.55, 0.3], intK: [0.7, 1.3],
      tutorSkill: 0.7, readSkillMax: 2, apprSkill: 0.1, goodYear: 0.12, badYear: 0.1, momLang: 0.35, momSkill: 0.15 },
    // 어른이 된 자식과 함께 항해 · 독립 (js/systems/kidcrew.js): 배에 타지 않은 아들은 leaveAge에 집에 들르면 떠나고, 끝내 안 들르면 letterAge에 편지로 · 노자 purse
    kidCrew: { leaveAge: 31, letterAge: 33, purse: 3000 },
    family: { portraitChoices: 4, conceive: 0.35, gapDays: 300, perMother: 5, sons: 5, daughtersPer: 2, gestation: 266, twins: 0.03, adult: 16, heirYoung: 20, eduCost: 800,
      // 아이와 제독의 사이(0~100): 해산을 지켜보면 bondBorn, 놓치면 bondMissed에서 시작 · 집에 들르면 +bondVisit(보름에 한 번)
      // · 집을 비운 달마다 −bondAway(3살부터) · 견습으로 배에 타면 달마다 +bondAboard, 특기를 익힐 확률 apprenticeSkill
      // · 해산 한 달 앞(nearDays)이면 소식과 자택 「해산을 기다린다」 · 견습은 apprenticeAge살부터
      bondBorn: 60, bondMissed: 40, bondVisit: 3, bondAway: 1, bondAboard: 2, apprenticeSkill: 0.22, nearDays: 30, apprenticeAge: 12,
      // 물려받는 능력 (js/systems/family.js F.inherit · 2026-11-08 사용자 요청): 임신 때 부모의 능력을 능력마다 아버지 쪽 faW 비중으로 섞고 ±noise 흔들림·mean으로 pull만큼 당김
      // gift 확률로 한 능력 +giftAmt, 같은 확률로 한 능력 −giftAmt · 출산 나이: 어머니 momOld살부터 해마다 momPer(+momVery살부터 momVeryPer) · 아버지 dadOld살부터 dadPer
      // · 어머니가 momYoung살보다 어리면 해마다 youngPer → penMax까지, 능력마다 penChance 확률로 0.5~1.5배를 뺀다 · 타고난 능력은 lo~hi
      inherit: { faW: [0.3, 0.7], noise: 6, mean: 55, pull: 0.15, gift: 0.1, giftAmt: [5, 12], lo: 25, hi: 90,
        momYoung: 17, youngPer: 1.5, momOld: 35, momPer: 1.2, momVery: 40, momVeryPer: 1.5, dadOld: 45, dadPer: 0.6, penMax: 18, penChance: 0.75, momMax: 45 } },   // momMax: 어머니가 이 나이를 넘으면 아이가 생기지 않는다
    chinaCrew: { start: 1490, years: 10, count: 4 },  // 중국 항해사 24명을 한 번씩 배정한 뒤 새 순서로 다시 뽑는다.
    japanCrew: { start: 1550, years: 5, count: 2 },  // 일본 여성 항해사 10명을 두 명씩 배정하고 25년마다 새 순서로 섞는다.
    koreaCrew: { start: 1480, years: 3, count: 1 },  // 조선 여성 20명을 한 명씩 배정하고 60년마다 새 순서로 섞는다.
    windsaltCrew: { start: 1487, years: 10, count: 10, cycle: 40 },  // 유럽 남성 30명: 세 차례 배정·10년 휴식 뒤 재추첨, 고용한 동료는 제외한다.
    monsoonCrew: { gate: 'indiaroute', label: '인도항로', years: 5, count: 3, cycle: 40 }, // 발견일부터 8차례·최대 24명, 고용·혼인 중 제외.
    africanCrew: { gate: 'capegood', label: '희망봉', years: 5, count: 3, cycle: 40 },    // 인도양 명부와 별도로 추첨한다.
    // 각 지역을 직접 발견한 날부터 독립 순환. 작은 명부도 5년마다 최대 3명을 배정하고 40년마다 다시 섞는다.
    steppeCrew: { years: 5, count: 3, cycle: 40, ownOnly: true, repeatWithinCycle: true, groups: {
      UG: { label: '위구르 지역 발견물', cities: [137, 138, 311],
        gates: ['tianchi', 'huoyan', 'bezeklik', 'qocho', 'karez', 'idkah', 'folk_uyghur', 'hamimelon', 'populus', 'loulan', 'xiaohetomb'] },
      MN: { label: '몽골 지역 발견물', cities: [143, 144, 295, 296, 310],
        gates: ['genghis', 'erdenezuu', 'gobi', 'karakorumturtle', 'orkhon', 'xanadu', 'deerstone', 'dazhao', 'karabalgasun', 'khovsgol', 'bayanzag', 'snowleopard', 'eagle', 'bactrian', 'przewalski', 'argali', 'kulan', 'manul', 'seabuckthorn', 'kharakhoto', 'noinula', 'elsentasarkhai', 'khongoryn', 'orkhonfalls', 'folk_mongol', 'otgontenger', 'deluunboldog', 'avraga', 'sulde'] },
      TB: { label: '티베트 지역 발견물', cities: [139],
        gates: ['potala', 'kailash', 'manasarovar', 'guge', 'kalachakra', 'shambhala', 'jokhang', 'samye', 'tashilhunpo', 'ganden', 'sera', 'drepung', 'sakya', 'kumbum', 'gyantsekumbum', 'yarlung', 'namtso', 'yak', 'chiru', 'bncrane', 'himalwolf', 'shihtzu', 'folk_tibet', 'everest', 'qinghaihu'] },
      MJ: { label: '만주 지역 발견물', cities: [189, 312, 313, 314, 315],
        gates: ['folk_manchu', 'blackdragon', 'amurleopard', 'amurtiger', 'sikachi', 'niuheliang', 'janggunchong'] }
    } },
    // 철새(떠돌이 항해사, wanderers.js): 새 게임에 startN명, 해마다 perYear명이 새로 나타난다.
    // cycle년마다(epoch부터 센다: 1510·1540·1570…) 세대가 바뀐다 — 고용하지 않은 철새는 떠나고, 그 가운데 rebornMax명의 「다음 세대」가 나타난다.
    // 다음 세대는 이름이 늘 새로 붙고, 국적은 keepNation, 성별은 keepGender 확률로 그대로다 (얼굴·솜씨 갈래는 이어받는다).
    // 떠도는 고장: 제 나라 고장에 더해 farZone 확률로 먼 고장 하나를 더 다닌다. 마녀 전설(legend)은 한 세대에 legendMax명까지 소문이 돈다
    wander: { perYear: 5, startN: 12, cycle: 30, epoch: 1480, rebornMax: 30, keepNation: 0.55, keepGender: 0.7, farZone: 0.35, legendMax: 2, rumorStayDays: 59 },   // 행방을 들은 철새는 이 기간 같은 항구에 머문다. 다시 들어도 연장하지 않는다.
    // 마녀 모임: 조건은 누적. 첫 사건 뒤에는 gap일 간격, 각 사건은 days일 뒤 다시 열린다.
    coven: { gap: 3, luck: 5, luckMax: 99, fatigue: 25, discipline: 15, theftRate: 0.05, theftMax: 3000, maleLoyal: 20,
      oathCount: 13, freeCount: 16,
      stages: { curse: { count: 3, days: 30 }, potion: { count: 5, days: 20 }, new_fashion_party: { count: 7, days: 60 },
        charm: { count: 10, days: 30 }, coven_oath: { count: 13 }, wage_waiver: { count: 16 } } },
    // 고장 사람: 어느 5년 칸에도 고장(G.MATE_ZONES)마다 사람 사는 도시 수 × ratio명쯤의 항해사 후보가 있게, every해마다 세어 모자라면 그 고장 태생으로 채운다. extraLang: 다른 말 하나를 알 확률
    // 첫 도시에서는 새 항해를 시작할 때 한 번만, 바로 고용할 수 있는 사람이 startMin명에 모자란 만큼 채운다.
    regionFolk: { ratio: 0.8, every: 1, extraLang: 0.15, maxPerFill: 400, startMin: 5 },
    residentCourtshipTalks: 100,   // 같은 사서·수녀에게 직접 말을 건 횟수
    residentFriend: { talks: 30, newsChance: 0.35, healChance: 0.3 },   // 친해진 뒤 인물마다 하루 한 번 소식·무료 치료 여부를 정한다
    charVoice: { banter: 0.85, region: 2 },   // 인물 말투 보탬: 생물 발견 수다에서 제 말이 나올 확률 · 마을 사람 한 명이 섞어 쓰는 그 고장 이야기 수 (js/systems/voice.js · regiontalk.js)
    persona: { mateLine: 0.4, sponsorGreet: 0.6, sponsorChat: 0.6 },   // 얼굴 성격형 대사가 나올 확률: 항해사만의 한마디 · 후원자의 맞이 · 후원자의 한담 (js/systems/persona.js)
    // 동료가 말하면 호감이 오른다. 연애할 수 없는 사이의 친분은 애정과 따로 쌓는다.
    mateTalk: { chatLoyal: 1, chatAff: 2, drinkCost: 8, drinkLoyal: 2, drinkAff: 3, wedAff: 90, fortuneDays: 30,
      speechAff: 1, giftLoyal: 0.6, giftLoyalMin: 3, femaleFriendLoyal: 2,
      // 장비는 기존 평가액을 따른다. 도구·악기는 가격에 따라, 회수할 수 있는 장식은 동료별로 각 물품을 처음 맡길 때만.
      gear: { per: 250, min: 4, max: 30 }, tool: { per: 500, min: 2, max: 10 }, decorAff: 5 }
  };

  // 계절풍 바다 (바람 모델 R.wind와 안내 G.Monsoon이 함께 쓴다)
  // box: [서경계, 동경계, 남위계, 북위계] · sw: 남서 계절풍이 부는 날(1월 1일부터 센 날수 [시작, 끝]) — 나머지는 북동 계절풍
  // rim: 계절풍 안내를 들려줄 연안 항구의 범위(box를 넓힌 것) · tip: 항구에서 들려줄 뱃길 예
  G.MONSOON = [
    { id: 'india', name: '인도양', box: [40, 100, -5, 25], rim: [37, 103, -8, 28], sw: [130, 270], spdSW: 0.8, spdNE: 0.6,
      tip: { sw: '동아프리카·아라비아에서 인도·말라카로 건너기 좋다', ne: '인도에서 아라비아·동아프리카로 돌아가기 좋다' } },
    { id: 'scs', name: '남중국해', box: [100, 125, 0, 25], rim: [98, 127, -2, 27], sw: [130, 270], spdSW: 0.65, spdNE: 0.65,
      tip: { sw: '말라카에서 중국·일본 쪽으로 올라가기 좋다', ne: '중국에서 말라카·자바 쪽으로 내려가기 좋다' } }
  ];

  /* 대포. lv = 조선소의 조선 기술 등급(js/systems/ships.js SH.tech)이 이 이상이어야 그 조선소에서 단다 — 「기술 투자」로 올린다.
     load 무게(짐칸) · range 사정 · dmg 위력 · acc 명중 · reload 포술 1단계의 기본 장전 시간 · kill 선원 피해 배율(없으면 1) */
  G.NAVAL_YARDS = { ib: '이베리아', north: '북유럽', med: '지중해', africa: '아프리카', middle: '중동', india: '인도', east: '동아시아', southeast: '동남아', colony: '신대륙 개척지' };
  G.CANNONS = [
    { id: 'saker', name: '세이커포', price: 90, load: 1.0, range: 3, dmg: 3, acc: 0.62, reload: 6.96, lv: 1, ammo: 'bar', desc: '가볍고 값싼 포.' },
    { id: 'culverin', name: '캘버린포', yards: ['ib', 'north', 'med'], price: 260, load: 2.0, range: 5, dmg: 4, acc: 0.72, reload: 7.71, lv: 1, ammo: 'chain', desc: '먼 거리에서 명중을 노리는 포.' },
    { id: 'perrier', name: '페리에포', yards: ['north', 'med'], price: 180, load: 1.5, range: 4, dmg: 5, acc: 0.64, reload: 7.33, lv: 1, ammo: 'splinter', desc: '사거리와 화력의 균형이 좋다.' },
    { id: 'cannon', name: '카논포', price: 380, load: 3.0, range: 2, dmg: 9, acc: 0.58, reload: 8.45, lv: 1, ammo: 'round', desc: '사정은 짧지만 위력이 높다.' },
    { id: 'bsaker', name: '청동 세이커포', yards: ['ib', 'med'], price: 170, load: 0.9, range: 3, dmg: 4, acc: 0.68, reload: 6.89, lv: 2, ammo: 'star', desc: '청동으로 부어 쇠 세이커보다 가볍고 고르게 맞는다. 작은 배에 알맞다.' },
    { id: 'lculverin', name: '롱 캘버린포', yards: ['north', 'med'], price: 430, load: 2.4, range: 6, dmg: 5, acc: 0.74, reload: 8.00, lv: 3, ammo: 'heated', desc: '포신을 한껏 늘린 캘버린. 어느 대포보다 멀리서 먼저 쏜다.' },
    { id: 'pedrero', name: '페드레로포', yards: ['ib', 'med'], price: 230, load: 1.1, range: 2, dmg: 6, acc: 0.6, reload: 7.04, kill: 2, lv: 2, ammo: 'grape', desc: '갑판 위 선원을 노리는 사거리 짧은 포.' },
    { id: 'bcannon', name: '청동 카논포', yards: ['ib', 'med'], price: 560, load: 2.7, range: 3, dmg: 10, acc: 0.6, reload: 8.23, lv: 3, ammo: 'explosive', desc: '청동으로 다시 부은 카논. 쇠 카논보다 가볍고 조금 더 멀리 간다.' },
    { id: 'hcannon', name: '중카논포', yards: ['ib', 'north'], price: 820, load: 4.2, range: 3, dmg: 14, acc: 0.57, reload: 9.35, lv: 4, ammo: 'heavy', desc: '무겁고 장전이 느리지만 기본 위력이 가장 높다.' },
    // 2026-11-05 사용자 요청 「중거리 대포 중에 성능이 좋은 대포」: 사정 4(페리에포와 같은 중거리)에 위력·명중을 끌어올린 상급 포
    { id: 'demiculverin', name: '데미캘버린포', yards: ['ib', 'north'], price: 680, load: 2.1, range: 4, dmg: 8, acc: 0.7, reload: 7.78, lv: 4, ammo: 'carcass', desc: '페리에포와 사거리가 같으면서 위력과 명중이 높은 중거리 포.' },
    { id: 'demicannon', name: '데미캐논포', yards: ['ib', 'north', 'med'], price: 620, load: 2.5, range: 3, dmg: 11, acc: 0.62, reload: 8.25, lv: 3, ammo: 'round', desc: '중카논포보다 가볍고 근거리에서 선체를 노리기 좋은 포.' },
    { id: 'carronade', name: '캐로네이드포', yards: ['north'], price: 640, load: 1.6, range: 2, dmg: 12, acc: 0.62, reload: 7.41, kill: 1.3, lv: 5, ammo: 'canister', desc: '가볍고 장전이 빠른 근거리 주철포.' },
    { id: 'cheonja', name: '천자총통', yards: ['east'], nations: ['조선'], price: 480, load: 2.8, range: 4, dmg: 11, acc: 0.62, reload: 8.8, lv: 2, ammo: 'janggun', desc: '선체를 겨누는 조선의 중거리 대형 총통.' },
    { id: 'jija', name: '지자총통', yards: ['east'], nations: ['조선'], price: 290, load: 1.6, range: 3, dmg: 7, acc: 0.65, reload: 7.6, kill: 1.5, lv: 1, ammo: 'joran', desc: '갑판 선원에게 강한 조선의 중형 총통.' },
    { id: 'bulrangi', name: '불랑기포', yards: ['east'], nations: ['명', '조선'], price: 350, load: 1.4, range: 3, dmg: 5, acc: 0.66, reload: 4.5, kill: 1.2, lv: 2, ammo: 'japo', desc: '짧은 장전 주기로 계속 쏘는 포.' },
    { id: 'hongyi', name: '홍이포', yards: ['east'], nations: ['명', '청'], price: 780, load: 3.8, range: 5, dmg: 13, acc: 0.68, reload: 8.9, lv: 4, ammo: 'iron', desc: '긴 사거리와 높은 선체 위력을 가진 대포.' },
    { id: 'hojun', name: '호준포', yards: ['east'], nations: ['명', '조선'], price: 190, load: 0.8, range: 2, dmg: 4, acc: 0.60, reload: 6.2, kill: 1.6, lv: 1, ammo: 'buckshot', desc: '작은 배에서 가까운 적의 갑판을 겨누는 포.' },
    { id: 'oozutsu', name: '오오즈츠 (대통)', yards: ['east'], nations: ['일본'], price: 310, load: 1.3, range: 2, dmg: 8, acc: 0.64, reload: 7.9, kill: 1.3, lv: 2, ammo: 'hibiya', desc: '근거리에서 위력을 내는 일본의 포.' },
    { id: 'swahili', name: '스와힐리 해안포', yards: ['africa'], price: 210, load: 1.0, range: 3, dmg: 5, acc: 0.63, reload: 6.7, lv: 1, ammo: 'buckshot', desc: '아프리카 연안 조선소의 가벼운 포. 작은 배의 가까운 교전에 알맞다.' },
    { id: 'ottoman', name: '오스만 청동포', yards: ['middle'], price: 510, load: 2.5, range: 4, dmg: 9, acc: 0.65, reload: 8.4, lv: 2, ammo: 'iron', desc: '중동 조선소에서 다는 청동포. 중거리에서 선체를 노린다.' },
    { id: 'gujarat', name: '구자라트 청동포', yards: ['india'], price: 425, load: 1.8, range: 4, dmg: 7, acc: 0.69, reload: 7.7, lv: 2, ammo: 'heated', desc: '인도 연안의 포. 무게에 비해 사거리가 길고 명중률이 고르다.' },
    { id: 'lantaka', name: '란타카', yards: ['southeast'], price: 235, load: 0.8, range: 2, dmg: 4, acc: 0.64, reload: 5.8, kill: 1.5, lv: 1, ammo: 'grape', desc: '동남아 섬과 연안의 가벼운 청동 선회포. 장전이 빠르고 갑판에 강하다.' },
    { id: 'colonial_falconet', name: '개척지 팔코넷', yards: ['colony'], price: 160, load: 1.1, range: 3, dmg: 4, acc: 0.64, reload: 6.9, lv: 1, ammo: 'round', desc: '신대륙 개척지 조선소의 값싼 경포. 짐칸이 작은 배에도 달기 좋다.' }
  ];
  G.CANNON = {}; G.CANNONS.forEach(function (c) { G.CANNON[c.id] = c; });
  G.NAVAL_AMMO_GROUPS = [
    { name: '선체 격침 및 관통', ids: ['round', 'heavy', 'iron', 'explosive', 'janggun'] },
    { name: '기동력 및 마스트 파괴', ids: ['bar', 'chain', 'star'] },
    { name: '대인 살상 및 선원 제압', ids: ['grape', 'canister', 'splinter', 'joran', 'buckshot'] },
    { name: '화재 유발 및 특수 견제', ids: ['heated', 'carcass', 'hibiya', 'japo'] }
  ];
  // 게임 포탄의 효과. 한 배는 둥근 포탄 또는 장착한 포의 추천 포탄을 준비한다.
  G.NAVAL_AMMO = {
    round:     { name: '라운드 샷', hull: 1, desc: '선체를 겨누는 기본 포탄.' },
    bar:       { name: '바 샷', hull: 0.70, rig: 0.025, desc: '돛을 손상시켜 잠시 속력을 낮춘다.' },
    chain:     { name: '체인 샷', hull: 0.66, rig: 0.032, desc: '돛 손상으로 적의 움직임을 늦춘다.' },
    splinter:  { name: '스플린터 샷', hull: 0.88, crew: 1.45, desc: '선체 위력을 조금 줄이고 갑판 피해를 높인다.' },
    star:      { name: '스타 샷', hull: 0.75, crew: 1.20, rig: 0.016, desc: '돛과 갑판을 함께 노린다.' },
    grape:     { name: '그레이프 샷', hull: 0.65, crew: 1.85, desc: '갑판 선원에게 집중 피해를 준다.' },
    heated:    { name: '가열탄', hull: 0.88, burn: 0.38, desc: '명중한 배에 잠시 불이 붙는다.' },
    explosive: { name: '폭발탄', hull: 1.08, crew: 1.20, desc: '선체와 갑판에 함께 피해를 준다.' },
    heavy:     { name: '강화 라운드 샷', hull: 1.18, acc: 0.91, desc: '명중률이 낮아지는 대신 선체 위력이 높다.' },
    carcass:   { name: '카커스', hull: 0.72, burn: 0.70, desc: '직접 피해를 줄이고 화재를 오래 남긴다.' },
    canister:  { name: '캐니스터 샷', hull: 0.72, crew: 1.70, desc: '가까운 적의 갑판 선원을 노린다.' },
    janggun:   { name: '대장군전', hull: 1.14, acc: 0.94, desc: '선체에 강한 일격을 준다.' },
    joran:     { name: '조란탄', hull: 0.72, crew: 1.55, desc: '갑판 선원에게 강하다.' },
    japo:      { name: '자포 연사탄', hull: 0.92, reload: 0.88, desc: '위력을 조금 줄이고 다음 사격을 앞당긴다.' },
    iron:      { name: '철제 라운드 샷', hull: 1.10, desc: '선체 포격 위력을 높인다.' },
    buckshot:  { name: '산탄 철환', hull: 0.66, crew: 1.70, desc: '선체보다 갑판 피해가 크다.' },
    hibiya:    { name: '작렬 소이탄', hull: 0.81, burn: 0.55, desc: '명중 후 불을 붙여 추가 피해를 준다.' }
  };

  // figureheads: bonus keys: spd, hp, luck, storm, monster, morale, battle, curse — 실제 효과 글은 js/systems/figfx.js
  // 조선소에서 깎는 선수상은 그 조선소의 조선 기술 등급(lv, 「기술 투자」로 오른다) 이상이어야 판다 — 대포(G.CANNONS lv)와 같다 (2026-10-29)
  // 신화의 짐승 선수상은 조선소에서 팔지 않는다 — 위대한 발견의 유물로만 (js/data/figrelics.js) · 전설의 선수상은 전설의 바다 괴물을 무찔러야 (js/data/figlegend.js)
  G.FIGUREHEADS = [
    // ---- 1등급
    { id: 'falcon', name: '송골매상', price: 800, lv: 1, spd: 0.03, desc: '송골매가 날개치는 모습. 날쌘 새처럼 배가 가벼워진다.' },
    { id: 'horse', name: '마상', price: 1000, lv: 1, spd: 0.02, morale: 0.04, desc: '힘차게 달리는 말의 상.' },
    { id: 'swan', name: '백조상', price: 1100, lv: 1, storm: 0.06, desc: '더러움 없는 백조. 거친 날씨를 미리 알고 비켜 간다.' },
    { id: 'wolf', name: '이리상', price: 1300, lv: 1, battle: 0.04, morale: 0.03, desc: '무리를 이끄는 이리의 상.' },
    { id: 'turtle', name: '거북상', price: 1400, lv: 1, hp: 0.08, desc: '단단한 바다거북. 선체를 지켜 준다.' },
    { id: 'admiral', name: '제독상', price: 1500, lv: 1, morale: 0.1, desc: '위엄 있는 제독의 상. 선원의 규율이 오른다.' },
    { id: 'leopard', name: '표범상', price: 1600, lv: 1, battle: 0.05, desc: '사나운 표범. 해전에서 기세를 올린다.' },
    { id: 'owl', name: '올빼미상', price: 1700, lv: 1, storm: 0.05, luck: 0.03, desc: '밤을 지배하는 올빼미. 위험을 먼저 알아챈다.' },
    { id: 'dolphin', name: '돌고래상', price: 1800, lv: 1, spd: 0.04, storm: 0.03, desc: '뱃사람의 친구 돌고래.' },
    // ---- 2등급
    { id: 'seahorse', name: '해마상', price: 1900, lv: 2, spd: 0.03, hp: 0.03, desc: '꼬리를 감아 버티는 해마. 배가 흔들려도 곧게 선다.' },
    { id: 'crane', name: '두루미상', price: 1800, lv: 2, luck: 0.04, morale: 0.04, desc: '천 년을 산다는 두루미. 먼 뱃길에 탈이 없기를 빈다.' },
    { id: 'goldeagle', name: '검독수리상', price: 2000, lv: 2, battle: 0.05, spd: 0.02, desc: '높은 하늘에서 내리꽂는 검독수리. 해전에서 먼저 덮친다.' },
    { id: 'bear', name: '곰상', price: 2100, lv: 2, hp: 0.07, morale: 0.03, desc: '두 발로 일어선 큰 곰. 거친 파도에도 배가 버틴다.' },
    { id: 'shark', name: '상어상', price: 2600, lv: 2, battle: 0.08, desc: '바다의 자객. 해전에서 강하다.' },
    // ---- 3등급
    { id: 'tigerhead', name: '범 머리상', price: 3200, lv: 3, battle: 0.08, morale: 0.04, desc: '입을 벌린 범의 머리. 적 선원이 보기만 해도 움츠러든다.' },
    { id: 'orca', name: '범고래상', price: 3400, lv: 3, battle: 0.06, monster: 0.1, desc: '바다의 사냥꾼. 큰 바다 짐승도 범고래 앞에서는 물러난다.' },
    { id: 'stnicholas', name: '성 니콜라스상', price: 3500, lv: 3, storm: 0.1, morale: 0.05, desc: '뱃사람의 수호성인. 폭풍 속에서 기도하던 배를 건졌다고 전한다.' },
    { id: 'lion', name: '사자상', price: 3800, lv: 3, battle: 0.1, morale: 0.05, desc: '백수의 왕. 적을 위압한다.' },
    // ---- 4등급
    { id: 'whale', name: '백경상', price: 4500, lv: 4, hp: 0.12, spd: 0.02, desc: '바다의 왕자 흰 고래. 어떤 파도도 그 등을 넘지 못한다.' },
    { id: 'angel', name: '천사상', price: 5200, lv: 4, luck: 0.06, storm: 0.1, morale: 0.08, desc: '날개를 편 천사의 가호. 배에 깃든 저주를 풀 수 있다고 한다.' },
    { id: 'stellamaris', name: '바다의 별 성모상', price: 5600, lv: 4, storm: 0.1, luck: 0.05, morale: 0.05, desc: '별 관을 쓰고 아기를 안은 성모. 뱃사람들은 「바다의 별」이라 부르며 먼 뱃길을 맡긴다.' },
    // ---- 5등급
    { id: 'royalcrest', name: '왕실 문장상', price: 9000, lv: 5, battle: 0.08, morale: 0.1, luck: 0.04, desc: '왕관과 방패, 두 마리 사자를 새긴 왕실 문장. 왕의 배라는 표시라 선원들이 허리를 펴고 적도 함부로 덤비지 못한다.' },
    { id: 'michael', name: '대천사 미카엘상', price: 11000, lv: 5, battle: 0.1, storm: 0.12, morale: 0.1, desc: '창을 든 대천사. 뱃사람들이 마지막에 부르는 이름이다.' },
    // ---- 위대한 발견에서만 (js/data/figrelics.js 가 발견 유물로 잇는다) — great: 발견 id
    { id: 'fairy', name: '요정상', price: 3200, great: 'avalon', luck: 0.08, morale: 0.04, desc: '사과나무 섬의 요정을 깎은 상. 아발론의 물가에서 건졌다 — 요정이 따르는 배에는 행운이 따른다.' },
    { id: 'unicorn', name: '일각수상', price: 6200, great: 'unicorn', luck: 0.08, monster: 0.3, desc: '이마에 뿔 하나 달린 흰 짐승. 독과 괴물이 가까이 오지 않는다.' },
    { id: 'griffin', name: '그리핀상', price: 4800, great: 'persepolis', battle: 0.06, spd: 0.03, desc: '페르세폴리스 기둥머리의 날개 달린 짐승을 본뜬 상. 보물을 지키는 짐승이 뱃머리를 지킨다.' },
    { id: 'pegasus', name: '천마상', price: 6600, great: 'parthenon', spd: 0.07, luck: 0.03, desc: '파르테논 박공에서 떨어진 날개 달린 말 조각. 돛에 바람이 한 겹 더 실리는 듯하다.' },
    { id: 'siren', name: '세이렌상', price: 6400, great: 'troy', luck: 0.06, storm: 0.06, monster: 0.1, desc: '오디세우스를 홀리던 바다의 여인. 트로이의 폐허에서 나와 이제는 배를 위해 노래한다.' },
    { id: 'triton', name: '트리톤상', price: 8000, great: 'atlantis', storm: 0.12, spd: 0.03, monster: 0.1, desc: '소라고둥을 부는 바다신의 아들. 가라앉은 아틀란티스의 신전 앞에 서 있었다 — 고둥 소리에 파도가 가라앉는다.' },
    { id: 'qilin', name: '기린상', price: 6800, great: 'giraffe', luck: 0.1, morale: 0.05, desc: '정화의 함대가 명나라 황제에게 바친 「기린」. 성군이 날 때 나타나는 상서로운 짐승이라 큰 복이 따른다.' },
    { id: 'dragonking', name: '용상', price: 11000, great: 'blackdragon', battle: 0.12, storm: 0.08, monster: 0.2, desc: '흑룡강의 흑룡이 물고 있던 여의주를 문 용. 바다의 짐승과 비바람이 모두 길을 비킨다.' },
    { id: 'firebird', name: '불사조상', price: 10500, great: 'kyivsophia', hp: 0.1, luck: 0.08, morale: 0.08, desc: '슬라브 옛이야기의 불새. 키이우 성 소피아의 금빛 모자이크 아래 잠들어 있었다 — 부서져도 배가 다시 일어선다고 믿는다.' },
    { id: 'garuda', name: '가루다상', price: 11500, great: 'prambanan', spd: 0.06, battle: 0.06, monster: 0.4, desc: '프람바난 가루다 사당의 신조. 뱀을 잡아먹는 새라 바다뱀과 괴물이 가까이 오지 못한다.' },
    // ---- 전설: 전설의 바다 괴물을 무찌르면 (js/data/figlegend.js 가 덕·전설의 힘을 채운다)
    { id: 'goddess', name: '바다의 여신상', price: 9000, rare: true, legend: true, desc: '' },
    { id: 'seagod', name: '해신상', price: 12000, rare: true, legend: true, desc: '' },
    { id: 'demon', name: '마왕상', price: 6000, rare: true, legend: true, curse: true, desc: '' }
  ];
  G.FIGUREHEADS.forEach(function (f) { if (f.great) f.rare = true; });
  G.FIGUREHEAD = {}; G.FIGUREHEADS.forEach(function (f) { G.FIGUREHEAD[f.id] = f; });

  G.SHIP_NAMES = ['산티아고', '산마르코', '산안토니오', '산마르틴', '산세바스찬', '산조르디', '아르메리아', '루이자', '카타리나', '콘세프시온', '블랑카', '에레오노라', '요한나', '테레사', '디니스', '산타마리아', '후아나', '아순시온', '콘스탄시아', '베렌게라', '트리니다드', '빅토리아', '에스페란사', '산가브리엘', '산라파엘', '베리오', '핀타', '니냐', '플로르 데 라 마르', '보아 비아젱'];

  // 강의 통행·계절·보급. 폭과 수심은 강별 자료의 게임용 값이며 해상 속력은 바꾸지 않는다.
  G.BALANCE.terrainLevels={latNorth:55,latTemperate:35,mountain:1400,mountainSlope:.18,oasisGreen:.075,tree:[1000,2100,3200],snow:[2100,3300,4500],
    seasonalSnow:{latitude:55,cover:[.92,.92,.82,.66,.48,.20,.05,.04,.18,.42,.72,.90],scale:8,feather:.18,terrainThreshold:.55}};
  G.BALANCE.waterways = { freezeLatitude:54, winterMonths:[12,1,2], floodDays:7,
    freshRadius:0.18, refillDays:1.0, riverBaseSpeed:0.34, upstream:0.76, downstream:1.18,
    cargoLoss:0.035, crossingCooldown:1, harborDepth:8, harborTurn:600, harborProgressPad:.04,
    mounts:{walk:[.58,.22,.035],porter:[.66,.30,.02],horse:[.86,.58,.02],elephant:[.94,.74,.012],
      wagon:[.28,.035,.13],donkey:[.58,.30,.05],camel:[.60,.34,.045],llama:[.58,.32,.04],yak:[.68,.43,.025],reindeer:[.48,.18,.05]},
    shipDraft:{galleon:4.4,lgalleon:5.2,carrack:4.5,lcarrack:5.4,shipline:5.6,schooner:2.6,clipper:4.2,firstrate:6.2}, shipWidthSafety:2.2, shipTurnSafety:2.6 };

  /* 헬 난이도 (2026-12-11 사용자 요청) — 규칙은 js/systems/hell.js (G.Hell). settings.diff === 'hell'일 때만 쓴다 */
  G.BALANCE.hell = {
    gold: 1000,              // 처음 소지금 (보통 3000)
    // 해적: 나타나는 빈도 · 떼의 배 수(+) · 선원·포문·내구 배수 (선원·포문은 정원·포문 수를 넘지 않는다)
    pirateRate: 1.5, pirateShips: 1, pirateShipMax: 6, pirateCrew: 1.35, pirateGuns: 1.25, pirateHp: 1.25,
    // 육상 공격자: 뭍의 우연한 만남 빈도 · 적 머릿수 · 부대의 힘(pow)
    landEvent: 1.6, landN: 1.4, landPow: 1.25,
    sneak: 0.6,              // 잠입 가망 ×
    costK: 3,                // 교섭 비용 × (성문 수비대장 교섭·해적 통행료·도적에게 주는 돈·반란 교섭금)
    // 반란: 선원 반란 조건을 느슨하게 · 충성이 낮은 부하가 들고일어난다(바다에서 하루마다)
    mutiny: { discipline: 25, fatigue: 65, chanceK: 2 },
    rebelLoyal: 35, rebelChance: 0.03, rebelCooldown: 30, rebelCrew: 0.25,
    mateDeath: 0.1,          // 바다에서 선원이 죽은 날, 부하마다 죽을 가능성
    retireYears: 30,         // 이만큼 넘게 함께한 부하는 항구에 들어올 때마다 한 사람씩 배에서 내린다 (2026-12-11)
    leaveYears: 20,          // 늙어 내리는(몸이 상한) 부하·죽는 부하 사건(G.MateLeave): 이만큼 함께한 부하부터 — 한 해·평생 횟수·사이 날·선실 제한 없이
    // 죽음: 미니게임(유적 장치·포카·낚시)·일기토에서 지면 · 뭍에서 혼자 남으면 · 해전에서 지면 battleDeath만큼
    deadly: { duel: true, puzzle: true, poker: true, fishing: true },
    battleDeath: 0.8,
    wage: { line: 1000, add: 1000, mul: 3 },   // 부하 월급: 1000 이하면 +1000, 1000 넘으면 ×3
    disaster: 3,             // 자연재해(지진·해일·홍수·산사태·화산·폭풍) 피해 ×
    affK: 3,                 // 연애: 호감(하트)을 올리는 데 드는 노력 × (얻는 호감 ÷)
    jail: { sponsor: [60, 120], errand: [30, 60], quest: [20, 45], fame: 0.1 },   // 계약을 못 지키면 옥살이(일) · 명성을 잃는 비율
    // 덧붙인 어려움
    stormRate: 1.3,          // 폭풍 빈도 ×
    ration: 1.25,            // 식량·물 소비 ×
    scurvy: 0.7,             // 괴혈병이 시작되는 날 ×
    noAwe: true              // 거대한 보선의 위용에도 해적이 물러서지 않는다
  };
})(window.G = window.G || {});
