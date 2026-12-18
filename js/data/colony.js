/* 개척 도시 — 자료·대사·조정값 (규칙: js/systems/colony.js)
   통합 명성이 200,000을 넘으면 제독의 나라 국왕이 부른다. 국왕은 나라가 진출한 바다 가운데 새 도시를 세울 곳을 고르게 한다.
     나라마다 전용 후보지가 있으며, 같은 장소는 두 나라에 배정하지 않는다.
   고른 곳(해도에 「○○ 개척지」)에 육로·해로로 도착하면 제독이 지은 이름으로 도시가 선다.
     1단계(세울 때) 항구·술집·교역소·여관 → 물자 ① 시장·교회 → 물자 ② 조합·감찰관 저택 → 물자 ③ 총독부
   물자는 곡물(밀)이나 목재를 실어 오는 일 세 번 (G.BALANCE.colony.qty). 총독부가 서면 제독이 총독이 되고, 아내와 아이들을 총독 관저로 모실 수 있다.
   통합 명성 400,000이면 또 하나 (G.BALANCE.colony.fame).
   자리(sites)의 위도·경도는 게임의 땅 지도(G.Geo)에서 뭍인 곳, dock은 바로 앞의 열린 바다다 (tools로 다시 잴 때: G.Geo.sdfRaw ≥ 0.4).
   그림을 넣으려면 images/events/colony/<장면>.webp (1600×900 또는 16:9) — 없으면 그 도시의 거리를 그대로 보여 준다. 주문서: tools/colony_art/PROMPT.md */
(function (G) {
  'use strict';
  G.BALANCE = G.BALANCE || {};
  G.BALANCE.colony = G.BALANCE.colony || {
    fame: [200000, 400000],   // 제독마다 남은 후보지에서 한 곳씩 고를 수 있는 통합 명성
    grant: 20000,             // 국왕이 내리는 개척 자금 (금화)
    foundFame: 3000,          // 도시를 세웠을 때의 명성 (탐험)
    goods: ['wheat', 'timber'],   // 개척민이 청하는 물자: 곡물(밀)·목재 가운데 하나
    qty: [40, 70, 100],       // 물자 ①②③ 의 양 (통)
    pay: 1.6,                 // 물자 값을 이만큼 곱해 국왕의 금고에서 치러 준다 (본국 시세 기준)
    fame3: [1500, 2500, 4000],    // 물자를 넘길 때마다의 명성 (교역)
    gap: 10,                  // 물자를 넘긴 뒤 다음 청이 오기까지 (일)
    near: 15,                 // 「진출한 바다」: 자리에서 이 거리(°) 안에 우리 나라 도시가 있거나
    seen: 12,                 // 제독이 들러 본 도시가 이 거리(°) 안에 있으면 고를 수 있다
    govFame: 6000,            // 총독에 오를 때의 명성 (사교)
    rewardItem: 'african_lion_ring',  // 총독부를 완공하고 본국에 돌아오면 도시마다 하나
    idBase: 1000              // 개척 도시의 도시 번호 (자료의 도시 번호와 겹치지 않게 1000번부터)
  };
  /* 개척지. nat: 그 나라만 고를 수 있다 · area: 큰 지역(G.REGIONS) · ref: 거리 배경·교역품을 빌려 오는 이웃 식민 도시 · goods: 처음 시장에 나오는 교역품 */
  G.COLONY_SITES = [
    { key: 'carib', nat: 'ES', shore: 'tropical', area: 10, name: '카리브 해 — 트리니다드 섬', place: '트리니다드', lat: 10.65, lon: -61.51, dock: [10.596, -61.569], ref: 197,
      goods: ['sugar', 'tobacco', 'cacao', 'timber'], desc: '남아메리카 북쪽 끝에 붙은 큰 섬. 오리노코 강 어귀와 진주 해안을 내려다본다.' },
    { key: 'gulf', nat: 'ES', shore: 'green', area: 10, name: '멕시코 만 북쪽 기슭', place: '갤버스턴 만', lat: 29.311, lon: -94.783, dock: [29.311, -94.703], ref: 265,
      goods: ['hides', 'beef', 'timber', 'cotton'], desc: '누에바 에스파냐 북쪽의 넓은 들과 모래섬. 소와 말을 놓아 기르기 좋다.' },
    { key: 'plata', nat: 'ES', shore: 'green', area: 10, name: '라플라타 강 어귀', place: '몬테비데오 언덕', lat: -34.9, lon: -56.19, dock: [-34.917, -56.268], ref: 217,
      goods: ['hides', 'beef', 'wheat', 'wool'], desc: '부에노스아이레스 맞은편의 언덕진 포구. 대서양에서 강으로 드는 배를 지킨다.' },
    { key: 'calif', nat: 'ES', shore: 'dry', area: 10, name: '태평양 — 캘리포니아 해안', place: '산디에고 만', lat: 32.72, lon: -117.17, dock: [32.757, -117.284], ref: 205,
      goods: ['hides', 'fur', 'timber', 'wheat'], desc: '마닐라 갤리온이 돌아오는 길목의 잔잔한 만. 북쪽 바다로 나아가는 디딤돌.' },
    { key: 'chile', nat: 'ES', shore: 'green', area: 10, name: '태평양 — 칠레 남부', place: '발디비아 강 어귀', lat: -39.749, lon: -73.337, dock: [-39.601, -73.471], ref: 276,
      goods: ['timber', 'wheat', 'silver', 'wool'], desc: '숲이 바다까지 내려온 남쪽 끝의 강 어귀. 마젤란 해협으로 가는 배가 쉬어 간다.' },
    { key: 'guinea', nat: 'PT', shore: 'tropical', area: 3, name: '서아프리카 — 기니 해안', place: '비사우', lat: 11.881, lon: -15.566, dock: [11.834, -15.631], ref: 91,
      goods: ['ivory', 'pepper', 'rice', 'gold'], desc: '강줄기가 얽힌 낮은 해안. 내륙과 오가는 강배가 모인다.' },
    { key: 'angola', nat: 'PT', shore: 'dry', area: 3, name: '남서아프리카 — 앙골라 해안', place: '벵겔라', lat: -12.58, lon: 13.41, dock: [-12.491, 13.33], ref: 100,
      goods: ['ivory', 'copper', 'salt', 'palmoil'], desc: '루안다에서 남쪽으로 내려간 마른 해안. 구리와 소금을 캐는 고원으로 길이 난다.' },
    { key: 'delagoa', nat: 'PT', shore: 'tropical', area: 3, name: '동아프리카 — 델라고아 만', place: '로렌수마르케스', lat: -25.95, lon: 32.581, dock: [-25.95, 32.661], ref: 102,
      goods: ['ivory', 'gold', 'hides', 'timber'], desc: '희망봉을 돌아 인도로 가는 배가 물을 긷는 넓은 만. 상아와 금이 내륙에서 내려온다.' },
    { key: 'bombay', nat: 'PT', shore: 'tropical', area: 5, name: '인도 서해안 — 봄베이 섬', place: '봄베이', lat: 18.944, lon: 72.826, dock: [18.984, 72.756], ref: 150,
      goods: ['cotton', 'cottoncloth', 'pepper', 'dye'], desc: '일곱 개 섬이 둘러싼 깊은 항구. 고아와 디우 사이에서 바람을 피하기 좋다.' },
    { key: 'coromandel', nat: 'PT', shore: 'tropical', area: 5, name: '인도 동해안 — 코로만델', place: '마드라스', lat: 13.08, lon: 80.29, dock: [13.08, 80.41], ref: 154,
      goods: ['cottoncloth', 'dye', 'gems', 'rice'], desc: '사도 성 토마스의 무덤이 있다는 모래 해안. 면포와 쪽빛 물감이 모인다.' },
    { key: 'timor', nat: 'PT', shore: 'tropical', area: 8, name: '동남아시아 — 티모르 섬', place: '딜리', lat: -8.562, lon: 125.564, dock: [-8.515, 125.629], ref: 172,
      goods: ['sandalwood', 'clove', 'honey', 'rice'], desc: '백단향 숲으로 이름난 섬. 향료 제도에서 남쪽으로 내려가면 닿는다.' },
    { key: 'macassar', nat: 'PT', shore: 'tropical', area: 8, name: '동남아시아 — 셀레베스 섬', place: '마카사르', lat: -5.13, lon: 119.41, dock: [-5.011, 119.303], ref: 171,
      goods: ['nutmeg', 'rice', 'gold', 'timber'], desc: '향료 제도와 말라카 사이의 바닷길 한가운데. 부기스 사람들의 배가 드나든다.' },
    { key: 'lampung', nat: 'NL', shore: 'tropical', area: 8, name: '수마트라 남부 — 람풍 만', place: '람풍 만', lat: -5.7, lon: 105.58, dock: [-5.76, 105.51], ref: 168,
      goods: ['pepper', 'rice', 'timber'], desc: '순다 해협을 건너온 배들이 후추를 싣는 만이다.' },
    { key: 'saldanha', nat: 'NL', shore: 'dry', area: 3, name: '아프리카 남서안 — 살다냐 만', place: '살다냐 만', lat: -33.04, lon: 17.94, dock: [-33.09, 17.88], ref: 101,
      goods: ['fish', 'salt', 'hides'], desc: '희망봉 북쪽에 바람을 피하고 물자를 모을 만이 있다.' },
    { key: 'nagapattinam', nat: 'NL', shore: 'tropical', area: 5, name: '인도 코로만델 남부 — 나가파티남', place: '나가파티남', lat: 10.76, lon: 79.84, dock: [10.76, 79.94], ref: 154,
      goods: ['cottoncloth', 'dye', 'rice'], desc: '카베리강 삼각주의 쌀과 면포가 벵골만으로 나간다.' },
    { key: 'hirado', nat: 'NL', shore: 'green', area: 9, name: '동북아시아 규슈 서안 — 히라도', place: '히라도', lat: 33.36, lon: 129.55, dock: [33.47, 129.55], ref: 191,
      goods: ['porcelain', 'copper', 'fish'], desc: '규슈와 대륙 사이를 오가는 배들이 섬의 포구에 모인다.' },
    { key: 'lookout', nat: 'EN', shore: 'green', area: 10, name: '북아메리카 캐롤라이나 — 룩아웃 곶', place: '룩아웃 곶', lat: 34.67, lon: -76.54, dock: [34.59, -76.5], ref: 250,
      goods: ['timber', 'fish', 'tobacco'], desc: '대서양을 향해 굽은 모래톱 너머로 연안 뱃길이 이어진다.' },
    { key: 'stann', nat: 'EN', shore: 'tropical', area: 10, name: '중앙아메리카 벨리즈 연안 — 스탠크리크', place: '스탠크리크', lat: 16.96, lon: -88.28, dock: [16.96, -88.2], ref: 271,
      goods: ['timber', 'dye', 'cacao'], desc: '카리브해로 흐르는 강을 따라 내륙에서 벌목한 나무가 내려온다.' },
    { key: 'twofold', nat: 'EN', shore: 'green', area: 8, name: '호주 남동해안 — 투폴드 만', place: '투폴드 만', lat: -37.07, lon: 149.91, dock: [-37.07, 150.07], ref: 282,
      goods: ['fish', 'timber', 'hides'], desc: '두 갈래로 나뉜 만 안쪽에 남동해안을 오가는 배가 닻을 내린다.' },
    { key: 'balasore', nat: 'EN', shore: 'tropical', area: 5, name: '인도 벵골만 서안 — 발라소르 연안', place: '발라소르 연안', lat: 21.47, lon: 87.03, dock: [21.38, 87.12], ref: 157,
      goods: ['cottoncloth', 'rice', 'salt'], desc: '벵골만을 따라 오디샤의 쌀과 직물이 오가는 해안이다.' },
    { key: 'inebolu', nat: 'OT', shore: 'green', area: 2, name: '흑해 남안 — 이네볼루', place: '이네볼루', lat: 41.97, lon: 33.76, dock: [42.06, 33.76], ref: 115,
      goods: ['timber', 'fish', 'wheat'], desc: '아나톨리아 북쪽 산지의 목재를 흑해로 내보낼 수 있다.' },
    { key: 'derna', nat: 'OT', shore: 'dry', area: 3, name: '북아프리카 지중해안 — 데르나', place: '데르나', lat: 32.74, lon: 22.64, dock: [32.83, 22.64], ref: 78,
      goods: ['olive', 'salt', 'hides'], desc: '키레나이카의 골짜기가 바다와 만나 동지중해 연안 항해의 쉼터가 된다.' },
    { key: 'qusayr', nat: 'OT', shore: 'dry', area: 4, name: '홍해 이집트 연안 — 쿠사이르', place: '쿠사이르', lat: 26.1, lon: 34.27, dock: [26.15, 34.37], ref: 78,
      goods: ['wheat', 'salt', 'cotton'], desc: '나일강 유역에서 사막을 건너온 짐을 홍해의 배에 싣는 포구다.' },
    { key: 'mocha', nat: 'OT', shore: 'dry', area: 4, name: '아라비아 남서안 — 모카', place: '모카', lat: 13.32, lon: 43.24, dock: [13.32, 43.11], ref: 124,
      goods: ['coffee', 'cottoncloth', 'salt'], desc: '예멘 고지의 커피가 내려오는 항구로 홍해 입구가 가깝다.' },
    { key: 'jinzhou', nat: 'KR', shore: 'green', area: 6, name: '서만주 요서 연안 — 금주 만', place: '금주 만', lat: 40.82, lon: 121.07, dock: [40.77, 121.12], ref: 189,
      goods: ['wheat', 'hides', 'salt'], desc: '요서의 평야와 발해 북쪽 물길이 만나는 포구다.' },
    { key: 'bodega', nat: 'KR', shore: 'green', area: 10, name: '아메리카 서해안 — 보데가 만', place: '보데가 만', lat: 38.31, lon: -123.01, dock: [38.31, -123.09], ref: 244,
      goods: ['fish', 'fur', 'timber'], desc: '북캘리포니아의 숲과 바닷가 사이로 태평양을 건넌 배가 들어온다.' },
    { key: 'essington', nat: 'KR', shore: 'tropical', area: 8, name: '호주 북부 코버그 반도 — 에싱턴 만', place: '에싱턴 만', lat: -11.28, lon: 132.13, dock: [-11.2, 132.14], ref: 282,
      goods: ['fish', 'timber', 'hides'], desc: '아라푸라해를 건너면 반도 안으로 깊이 들어간 만에 닿는다.' },
    { key: 'fundy', nat: 'FR', shore: 'green', area: 10, name: '북아메리카 아카디아 — 펀디 만', place: '펀디 만', lat: 45.4, lon: -64.91, dock: [45.46, -64.94], ref: 249,
      goods: ['fur', 'fish', 'timber'], desc: '밀물과 썰물의 차가 큰 만으로 모피와 목재를 실은 배가 드나든다.' },
    { key: 'kourou', nat: 'FR', shore: 'tropical', area: 10, name: '남아메리카 기아나 — 쿠루강 어귀', place: '쿠루강 어귀', lat: 5.16, lon: -52.65, dock: [5.27, -52.57], ref: 280,
      goods: ['cacao', 'timber', 'sugar'], desc: '강을 따라 기아나의 숲에서 대서양으로 나오는 길목이다.' },
    { key: 'dauphin', nat: 'FR', shore: 'tropical', area: 3, name: '마다가스카르 남동안 — 도팽 만', place: '도팽 만', lat: -25.01, lon: 47, dock: [-25.09, 47], ref: 103,
      goods: ['rice', 'hides', 'timber'], desc: '마다가스카르 남동쪽 산기슭에서 인도양을 향해 열린 포구다.' },
    { key: 'godavari', nat: 'FR', shore: 'tropical', area: 5, name: '인도 고다바리 삼각주 — 고다바리강 어귀', place: '고다바리강 어귀', lat: 16.76, lon: 82.33, dock: [16.86, 82.41], ref: 157,
      goods: ['rice', 'cottoncloth', 'dye'], desc: '강물이 여러 갈래로 갈라지는 벵골만 연안에 면포와 쌀이 모인다.' }
  ];
  /* 성장한 항구의 양식과 나라마다 따로 그린 생활 건물. */
  G.COLONY_ART = {
    ES: { exterior: 'espana', culture: 'europe', building: 'market' },
    PT: { exterior: 'iberia', culture: 'europe', building: 'guild' },
    NL: { exterior: 'france', culture: 'europe', building: 'trade' },
    EN: { exterior: 'france', culture: 'europe', building: 'tavern' },
    FR: { exterior: 'france', culture: 'europe', building: 'inn' },
    OT: { exterior: 'ottoman', culture: 'islam', building: 'restaurant' },
    KR: { exterior: 'korea', culture: 'eastasia', building: 'tavern' }
  };
  /* 단계마다 서는 건물 (kind는 거리·메뉴에서 쓰는 건물 이름) */
  G.COLONY_STAGES = [
    { name: '개척지', builds: ['harbor'] },
    { name: '개척 마을', builds: ['harbor', 'tavern', 'trade', 'inn'] },
    { name: '개척 도시', builds: ['market', 'church'] },
    { name: '식민 도시', builds: ['guild', 'inspector'] },
    { name: '총독령 도시', builds: ['govhall'] }
  ];
  G.COLONY_BUILD_NAMES = { harbor: '항구', tavern: '술집', trade: '교역소', inn: '여관', market: '시장', church: '교회', guild: '조합', inspector: '감찰관 저택', govhall: '총독부', home: '총독 관저' };
  /* 대사 — {name} 제독 · {king} 국왕 · {city} 왕궁의 도시 · {colony} 개척 도시 · {place} 개척지 · {good} 물자 · {qty} 양 */
  G.COLONY_LINES = {
    kr: {
      praise: '{towns}에 총독부까지 섰다니 기쁘구나. 경이 부지런히 물자를 날라 백성이 자리를 잡았다. 그 공을 기려 {item}{item~을/를} 내리노라.',
      plea: '{name}, 경이 살핀 물길을 따라 백성이 새로 터를 잡을 곳을 정하려 한다.\f경이 앞장서서 고을 하나를 일구도록 하라. 조정에서 개척민과 목수를 보내겠다.',
      again: '경이 일군 고을에서 좋은 소식이 들리더구나. 고을 하나를 더 맡아 보겠는가?',
      ask: '어디에 터를 잡는 것이 좋겠는가?',
      later: '백성이 대대로 살아갈 땅이니 찬찬히 살피고 다시 아뢰어라.',
      chosen: '{place}{place~이라/라}… 경의 뜻이 참으로 좋구나. 금화 {grant}닢을 내리겠다.\f개척민들이 먼저 배에 올랐다. 경도 어서 그리로 가서 백성을 보살피고 고을 이름을 지어 주어라.'
    },
    krQueen: {
      praise: '{towns}에 총독부가 섰다는 기별을 받았어요. 경 덕에 먼 곳에 간 백성들이 마음 놓고 살게 됐군요. 그 공을 기려 {item}{item~을/를} 내리겠어요.',
      plea: '{name}, 바다 건너에 백성들이 새로 터를 잡고 살 고을을 일궈 주세요. 조정에서 개척민과 목수를 보내겠어요.',
      again: '경이 일군 고을에서 반가운 기별이 왔어요. 한 곳 더 맡아 주겠어요?',
      ask: '경이 보기에는 어디가 좋을까요?',
      later: '백성들이 살 땅이니 잘 살펴보고 다시 들르세요.',
      chosen: '{place}{place~이라/라}… 좋은 곳을 골랐군요. 금화 {grant}닢을 내리겠어요.\f개척민들이 먼저 떠났어요. 경도 그리로 가서 백성을 보살피고 고을에 이름을 지어 주세요.'
    },
    praise: '{towns}에 총독부까지 섰다지. 천막 몇 동뿐이던 포구를 어엿한 도시로 키웠군. 참으로 수고했네, 제독. 이 {item}{item~을/를} 받게.',
    councilPraise: '{towns}에 총독부가 섰다는 소식에 참사위원들이 모두 박수를 쳤소. 그대가 큰일을 해냈소. 시를 대표해 {item}{item~을/를} 드리리다.',
    councilNews: '{seat}에서 전갈이 왔다. 바다 건너에 새 도시를 세울 일로 {name} 제독을 찾는다.',
    councilPlea: '시 참사회에서 그대에게 개척을 맡기기로 했소. 우리 배가 다녀온 바다에서 새 도시를 세울 터를 골라 주시오.',
    news: '{king}의 궁정에서 전령이 왔다 — 바다 너머에 왕국의 새 도시를 세울 사람을 찾으신다며, 명성 높은 {name} 제독을 {city} 왕궁으로 부르신다.',
    newsAgain: '{king}께서 다시 {name} 제독을 찾으신다 — 또 하나의 새 도시를 맡기고 싶으시다는 전갈이다. {city} 왕궁으로.',
    herald: '{name} 제독이시지요! 전하께서 새 도시의 일로 찾으십니다. 왕궁으로 드십시오.',
    plea: ['어서 오게, {name}. 그대의 이름은 이제 궁정 바깥의 바다에서도 들리네.\f우리 왕국의 깃발이 닿은 먼 바다에, 그대 손으로 도시 하나를 세워 주게.',
      '땅은 그대가 고르게. 우리 배가 드나드는 바다 가운데서 말일세. 개척민과 목수는 내가 딸려 보내지.'],
    again: '그대가 세운 도시 소식은 늘 반갑게 듣고 있네. 바다는 넓고, 우리 깃발이 설 자리는 아직 많지. 하나 더 맡아 주겠나?',
    ask: '새 도시를 세울 곳을 고르겠습니까?',
    later: '…서두를 일은 아니지. 마음이 정해지면 다시 오게.',
    chosen: '{place}{place~이라/라}… 좋은 눈일세. 개척 자금으로 금화 {grant}닢을 내리겠네.\f개척민을 태운 배가 먼저 떠났으니, 그대도 그리로 가서 개척민을 만나게. 도시의 이름은 그대가 짓게.',
    pending: '{place}의 소식은 아직인가? 개척민들이 그대를 기다리고 있을 걸세.',
    // 도시를 세운다
    landMate: '제독, 저기 해안에 깃발이 보입니다! 먼저 온 개척민들이 천막을 치고 기다리고 있습니다.',
    settler: ['제독님! 오시기만을 손꼽아 기다렸습니다. 목수들과 함께 터를 닦아 두었습니다.', '부두와 창고 자리, 그리고 사람들이 모일 술집과 여관 자리를 잡아 두었지요.\f이제 이 도시의 이름만 지어 주시면 됩니다!'],
    nameAsk: '새 도시의 이름을 지어 주십시오',
    named: '「{colony}」! 좋은 이름입니다. 오늘부터 이곳은 {colony}입니다!',
    cheer: '{colony} 만세! {name} 제독 만세!',
    founded: '{place}에 새 도시 「{colony}」{colony~을/를} 세웠다.',   // {key~조사}: 받침에 맞는 조사 (js/systems/colony.js fill)
    // 물자
    ask1: '제독님, 개척민들이 첫 겨울을 나려면 {good} {qty}통이 있어야 합니다. 가져다주시면 시장과 {shrine}{shrine~을/를} 세우겠습니다.',
    ask2: '도시가 자리를 잡아 갑니다! 이번에는 {good} {qty}통이 필요합니다 — 상인 조합과 감찰관 나리의 저택을 지을 겁니다.',
    ask3: '마지막입니다, 제독님. {good} {qty}통이면 총독부를 세울 수 있습니다. 그러면 이 도시도 어엿한 총독령이 됩니다!',
    askNews: '{colony}에서 소식이 왔다 — 개척민들이 {good} {qty}통을 청한다.',
    thanks: ['이것이면 넉넉합니다! 정말 고맙습니다, 제독님.', '목수들이 벌써 들떠 있습니다. 내일부터 바로 짓기 시작하지요.'],
    built: '{colony}에 {list}{jx} 섰다.',
    // 총독
    govAsk: '총독부가 섰습니다. 본국에서 보낸 임명장이 와 있습니다 — 제독께서 {colony}의 첫 총독이 되실 차례입니다.',
    govYes: '{colony}의 총독, {name} 각하! 이 도시의 사람들을 잘 이끌어 주십시오.',
    govLog: '{colony}의 총독이 되었다.',
    famMove: '아내와 아이들을 {colony}의 총독 관저로 모셨다. 이제 이곳이 가족이 기다리는 집이다.',
    famBack: '가족이 고향 {home}의 집으로 돌아갔다.',
    // 감찰관
    inspector: ['본국에서 온 감찰관일세. 개척 자금을 어디에 썼는지 살피는 것이 내 일이지.', '총독부가 서면 이 도시도 어엿한 총독령이 되네. 그때까지는 내가 장부를 맡아 두지.'],
    inspectorGov: ['총독 각하, 장부는 깨끗합니다. 세금도 제때 걷히고 있지요.', '본국에서도 {colony}의 이야기를 듣고들 있습니다. 바다 너머에서 이만큼 자란 도시는 드물지요.']
  };
})(window.G = window.G || {});
