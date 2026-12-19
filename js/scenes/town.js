/* 거리 화면: 배경 그림 위에 건물 그림을 세워 놓고, 건물을 누르거나 오른쪽 메뉴에서 골라 들어간다.
   images/bg-styles(또는 backgrounds)와 images/exteriors 그림이 있는 도시에서만 켜진다. */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, A = G.Art, I = G.Img;
  var T = {};
  G.Town = T;

  var W = 1600, H = 900;
  var GROUND = 768;          // 건물이 서 있는 바닥선
  var WALK_TOP = 742;        // 앞쪽 길이 시작하는 높이
  var Light = G.TownLight, lightFx = G.FX.townLight;
  var MARGIN = 230;          // 거리 양 끝 여백
  var GAP = 12;              // 건물 사이 최소 간격 (닿지 않을 만큼만)
  var GAP_VAR = 16;          // 간격에 주는 들쭉날쭉함
  var HERO_H = 178;          // 주인공 키
  var WALK_V = 380;          // 가까운 건물로 걸어갈 때 빠르기 (px/초) — 뛰는 그림이 있을 때만
  var RUN_DIST = 420;        // 이보다 먼 건물은 뛰어간다 (뛰는 그림 characters/<이름>/run_N 이 있을 때)
  var RUN_V = 900;           // 뛰는 빠르기 (px/초). 아주 먼 건물은 1초 남짓에 닿도록 더 빨라진다
  var KEY_WALK_V = 300;      // ←→로 걸을 때 빠르기 (px/초)
  var KEY_RUN_V = 680;       // Shift를 누르고 뛸 때 빠르기 (px/초)
  var MOTION_COLS = 7, MOTION_ROWS = 7, MOTION_FRAMES = MOTION_COLS * MOTION_ROWS;

  // 건물 묶음과 같은 분류를 쓰는 거리 바닥. 패턴은 같아도 돌·흙·나무의 빛을 달리해
  // 어두운 남색·적갈색 제독 그림이 어느 고장에서도 바닥에 묻히지 않게 한다.
  var GROUND_STYLE = {
    iberia:    { name: '이베리아', kind: 'calcada',  top: '#d2bd93', mid: '#b79a70', bot: '#80664b', stone: '#cdb58a', alt: '#e0cfaa', accent: '#4f5252', joint: '#67533f', quay: 'stone' },
    espana:    { name: '에스파냐·식민', kind: 'cobble', top: '#c79e70', mid: '#a87955', bot: '#71513e', stone: '#b98c62', alt: '#d2ac7e', accent: '#7f3f32', joint: '#624638', quay: 'stone' },
    italy:     { name: '지중해', kind: 'fan',      top: '#d5b78f', mid: '#bc8668', bot: '#825a4d', stone: '#b96951', alt: '#d8bb91', accent: '#efe0bd', joint: '#745347', quay: 'stone' },
    france:    { name: '서·북유럽', kind: 'cobble', top: '#9d9990', mid: '#7c7973', bot: '#54524f', stone: '#85837d', alt: '#aaa69c', accent: '#556548', joint: '#454641', moss: true, quay: 'stone' },
    east:      { name: '동유럽', kind: 'cobble', top: '#999a99', mid: '#74787a', bot: '#4b5053', stone: '#7d8283', alt: '#a5a6a1', accent: '#58634e', joint: '#41484a', moss: true, quay: 'stone' },
    russia:    { name: '러시아', kind: 'slab',    top: '#a6a49c', mid: '#7b7c79', bot: '#515352', stone: '#8d8d88', alt: '#b5b2a8', accent: '#59615f', joint: '#474946', quay: 'stone' },
    arabia:    { name: '아랍·북아프리카', kind: 'mosaic', top: '#e0c593', mid: '#c39d6a', bot: '#876846', stone: '#d1b27f', alt: '#ead5aa', accent: '#8a493a', accent2: '#374e58', joint: '#7c603e', quay: 'stone' },
    ottoman:   { name: '오스만·레반트', kind: 'mosaic', top: '#d8c096', mid: '#b7926b', bot: '#795c45', stone: '#c8a77d', alt: '#e4d0aa', accent: '#7b3c35', accent2: '#315463', joint: '#71543e', quay: 'stone' },
    swahili:   { name: '동아프리카 해안', kind: 'coral', top: '#d8c49c', mid: '#b59b73', bot: '#77644d', stone: '#cbb58d', alt: '#e2d2ae', accent: '#87684b', joint: '#6f604d', quay: 'timber' },
    africa:    { name: '아프리카 내륙', kind: 'earth', top: '#bd8153', mid: '#9a603e', bot: '#68432f', stone: '#9b7458', alt: '#c19a74', accent: '#5c4b37', joint: '#5a3c2c', grass: '#687344', quay: 'timber' },
    india:     { name: '인도', kind: 'mosaic', top: '#cfaa78', mid: '#ad7957', bot: '#744e3e', stone: '#c49769', alt: '#e0c292', accent: '#8b3f3f', accent2: '#465b60', joint: '#6b4938', quay: 'stone' },
    seasia:    { name: '동남아시아', kind: 'earth', top: '#b88255', mid: '#91603f', bot: '#5e412f', stone: '#98775d', alt: '#c5a17b', accent: '#4d4838', joint: '#533a2b', grass: '#4f7041', quay: 'timber' },
    eastasia:  { name: '동아시아', kind: 'slab', top: '#a9a8a0', mid: '#858780', bot: '#585c58', stone: '#96978f', alt: '#b9b8ad', accent: '#4f5b59', joint: '#4e514c', moss: true, quay: 'stone' },
    japan:     { name: '일본', kind: 'slab', top: '#aaa69b', mid: '#827e75', bot: '#55534f', stone: '#918c81', alt: '#bab4a8', accent: '#5b5149', joint: '#4e4b47', moss: true, quay: 'timber' },
    steppe:    { name: '초원', kind: 'earth', top: '#b79a67', mid: '#96784e', bot: '#654f38', stone: '#8c8066', alt: '#baa982', accent: '#62573f', joint: '#58452f', grass: '#71804b', quay: 'timber' },
    volcanic:  { name: '메소아메리카', kind: 'volcanic', top: '#8c8273', mid: '#665f56', bot: '#413d38', stone: '#68645e', alt: '#938b7c', accent: '#a96f43', joint: '#35332f', moss: true, quay: 'stone' },
    andes:     { name: '안데스', kind: 'inca', top: '#b3a281', mid: '#8d7b60', bot: '#5f5142', stone: '#9f8d6d', alt: '#c2b18f', accent: '#6c5b46', joint: '#514538', quay: 'stone' },
    native:    { name: '북미 마을', kind: 'earth', top: '#aa8059', mid: '#856044', bot: '#594231', stone: '#89745e', alt: '#b09876', accent: '#5c4b3b', joint: '#4d392c', grass: '#657348', quay: 'timber' },
    pueblo:    { name: '푸에블로', kind: 'earth', top: '#c18e63', mid: '#9d694b', bot: '#694838', stone: '#a98267', alt: '#c7a181', accent: '#6e4f40', joint: '#5a3e31', grass: '#777045', quay: 'stone' }
  };
  var GROUND_BY_EXT = {
    iberia: 'iberia', espana: 'espana', france: 'france', italy: 'italy', easteurope: 'east', russia: 'russia',
    arabia: 'arabia', ottoman: 'ottoman', swahili: 'swahili', africa: 'africa', masai: 'africa', india: 'india',
    seasia: 'seasia', tropic: 'seasia', china: 'eastasia', korea: 'eastasia', japan: 'japan', steppe: 'steppe',
    aztec: 'volcanic', inca: 'andes', woodland: 'native', plains: 'steppe', pueblo: 'pueblo'
  };

  // 건물마다 화면에 그릴 높이
  var SIZE = { harbor: 405, shipyard: 385, trade: 360, market: 320, tavern: 345, inn: 352, church: 425,
    library: 365, restaurant: 350, palace: 430, mansion: 372, guild: 362, home: 340, house2: 310, estate: 372, gate: 372, inspector: 372, govhall: 445, museum: 380, gallery: 390, zoo: 360, tower: 400, company: 400, factory: 360, exchange: 410, lairhq: 380 };
  // 거리에 늘어서는 차례 (왼쪽 = 바다 쪽, 오른쪽 = 성문 쪽)
  var ORDER = ['harbor', 'skydoor', 'einstein', 'shipyard', 'trade', 'market', 'tavern', 'restaurant', 'inn', 'guild', 'library', 'museum', 'gallery', 'church', 'mansion', 'inspector', 'palace', 'zoo', 'tower', 'company', 'factory', 'exchange', 'lairhq', 'govhall', 'house2', 'estate', 'home', 'gate'];
  // 도시마다 거리 한쪽에 서 있는 볼거리 (발견물이면 눌러서 설명을 본다 — T.inspect)
  // 아직 전용 그림이 없는 건물은 비슷한 건물 그림을 좌우로 뒤집어 쓴다
  var SUBSTITUTE = { house2: 'home', estate: 'mansion', inspector: 'mansion', govhall: 'palace', restaurant: 'inn', museum: 'library', gallery: 'library', zoo: 'mansion', tower: 'gate', company: 'guild', factory: 'trade', exchange: 'mansion', lairhq: 'mansion' };   // lairhq: 해적 본부 (js/systems/pirate_lair.js)   // 특허 회사의 본부·상관·거래소 (js/systems/company.js)   // 런던 탑(js/systems/tudor.js)은 성문 그림   // 전용 그림이 없으면 닮은 건물을 뒤집어 쓴다
  var LANDMARKS = { 7: [['giralda', 0.60, 430], ['columns', 0.10, 250]] };
  // 발견물 자료(G.DISC)가 없는 볼거리의 설명
  var MARK_INFO = {
    giralda: { name: '히랄다 탑', desc: '세비야 대성당 곁에 우뚝 선 탑. 본디 12세기 알모하드 왕조가 세운 대모스크의 첨탑이었으나, 도시가 카스티야 왕국에 넘어간 뒤 대성당의 종탑이 되었다. 성당 안뜰에는 모스크 시절의 오렌지 나무 정원이 남아 있다.' },
    columns: { name: '로마의 기둥', desc: '세비야가 로마의 도시 히스팔리스였던 시절의 신전 기둥. 천 년이 넘도록 거리 한쪽에 서 있어, 사람들은 도시를 세웠다는 헤라클레스와 율리우스 카이사르의 이야기를 이 기둥에 얹어 들려준다.' }
  };
  // 단서를 얻은 건축 발견물은 건물 줄 사이 광장 한 칸에 세운다.
  var PLAZA = 46;            // 볼거리 양옆 광장 너비
  var MARK_MAXW = 820;       // 볼거리 그림이 이보다 넓으면 높이를 줄인다
  var MARK_SET = 10;
  var LANDMARK_MIN_H = 380;
  // 볼거리 그림 아래의 빈칸(옅은 그림자만 있는 곳)이 그림 높이의 몇 할인가 — 건물 발치를 바닥선에 맞춘다.
  // 픽셀을 읽을 수 있으면(웹판·아티팩트) 그림에서 바로 재고, file://처럼 못 읽으면 이 표를 쓴다 (images/landmarks 기준으로 잰 값)
  var LANDMARK_FOOT = {alhambra: 0.046, apostolic: 0.023, arsenal: 0.017, askia: 0.008, battersea: 0.019, bellasartes: 0.05, bigben: 0.031, biosphere: 0.073, bluemosque: 0.033, bolshoi: 0.046, byrsa: 0.015, casacontrat: 0.015, colosseum: 0.008, delhimosque: 0.025, djenne: 0.019, eiffel: 0.017, erdenezuu: 0.112, forbidden: 0.06, globe: 0.056, grandbazaar: 0.033, greatlib: 0.094, hagiasophia: 0.019, havana: 0.021, hue: 0.079, hwangnyong: 0.013, isfahanmosque: 0.046, jongmyo: 0.046, kilwa: 0.021, kremlin: 0.021, louvre: 0.048, maracana: 0.137, notredame: 0.006, orszaghaz: 0.019, parthenon: 0.031, pharos: 0.006, pisa: 0.019, porcelain: 0.033, potala: 0.075, redfort: 0.087, rockdome: 0.027, sankore: 0.015, sepulchre: 0.019, stbasil: 0.033, sydneyopera: 0.062, templomayor: 0.027, uffizi: 0.075, unhq: 0.023, versailles: 0.077, weiyang: 0.102, whitetower: 0.052, wisdom: 0.048, zimbabwe: 0.094,
    emille: 0.008, ayubuddha: 0.008, stele: 0.008, redsquare: 0.008, liberty: 0.008,
    panama: 0.008, cristo: 0.008, broadway: 0.008, eram: 0.008, sagrada: 0.008,
    nabawi: 0.008, kaaba: 0.008, tiantan: 0.008, dayanta: 0.008, huanghelou: 0.008,
    vittala: 0.008, umayyad: 0.008, topkapi: 0.008, siosepol: 0.008,
    jeronimos: 0.008, giralda: 0.008, stmartintours: 0.008, milanduomo: 0.008,
    sanmarco: 0.008, smmaggiore: 0.008, florenceduomo: 0.008, saintsernin: 0.008,
    edinburgh: 0.008, kyivsophia: 0.008, ironpagoda: 0.008, kinkakuji: 0.008,
    phrasisanphet: 0.008, vanmieu: 0.008, stpaulhill: 0.008, jokhang: 0.008,
    dazhao: 0.008, suleymaniye: 0.008, ibntulun: 0.008, idkah: 0.038, karez: 0.038};
  var LANDMARK_HEIGHT = {
    pharos: 500, hwangnyong: 460, hagiasophia: 400, djenne: 370, delhimosque: 370,
    potala: 360, isfahanmosque: 380, rockdome: 350, notredame: 410, templomayor: 390,
    apostolic: 400, whitetower: 370, askia: 390, stbasil: 430, belem: 400,
    pisa: 450, porcelain: 470, eiffel: 500, bigben: 460, biosphere: 360,
    unhq: 390, sydneyopera: 320, hue: 330,
    emille: 390, ayubuddha: 380, stele: 500, redsquare: 380, liberty: 500,
    panama: 380, cristo: 500, broadway: 380, eram: 380, sagrada: 480,
    nabawi: 390, kaaba: 380, tiantan: 400, dayanta: 480, huanghelou: 430,
    vittala: 380, umayyad: 390, topkapi: 380, siosepol: 380,
    jeronimos: 330, giralda: 460, stmartintours: 390, milanduomo: 400,
    sanmarco: 390, smmaggiore: 380, florenceduomo: 420, saintsernin: 380,
    edinburgh: 380, kyivsophia: 390, ironpagoda: 480, kinkakuji: 380,
    phrasisanphet: 390, vanmieu: 380, stpaulhill: 380, jokhang: 380,
    dazhao: 380, suleymaniye: 410, ibntulun: 380,
    jongmyo: 250, colosseum: 300, uffizi: 250, versailles: 250, orszaghaz: 250,
    maracana: 270, battersea: 290
  };

  var st = null;

  function S() { return G.Game.state; }
  function rngOf(c) { return U.makeRng(U.strHash('town' + c.id)); }

  /* 미래의 건물(1800년 이후): 발견하기 전까지는 거리에 신기루로 일렁이며 서 있고, 발견하면 흩어져 사라진다 (T.vanish) */
  function mirageNow(d) { return !!(d && G.Disc && G.Disc.mirageNow && G.Disc.mirageNow(d)); }
  var VANISH_MS = 2600;
  /** 신기루 건물이 흩어진다: 거리에서 천천히 옅어지며 위로 일렁이다 사라진다. 끝나면 풀린다 */
  T.vanish = function (id) {
    var m = st && st.marks.filter(function (x) { return x.id === id; })[0];
    if (!m) return Promise.resolve();
    m.vanish = performance.now(); st.dirty = true; st.baseKey = null;
    return new Promise(function (res) { setTimeout(res, VANISH_MS + 120); });
  };
  /** 전용 그림이 있는 도시 건축 발견물을, 이미 놓인 수동 볼거리와 덜 겹치는 자리에 더한다. */
  function landmarksFor(c, buildings) {
    var D = G.Disc;
    var entrances = G.FaithVenues.list(c).map(function (p) { return p.discovery || p.monument; });
    buildings.forEach(function (b) { if (b.site || b.discovery) entrances.push(b.site || b.discovery); });
    var out = (LANDMARKS[c.id] || []).filter(function (l) {
      var d = G.DISC[l[0]];
      return !entrances.includes(l[0]) && (!D.isBuilding(d) || D.inTown(d, buildings));
    }), seen = {}, used = [0, 1];
    entrances.forEach(function (id) { if (id) seen[id] = true; });
    out.forEach(function (l) { seen[l[0]] = true; used.push(l[1]); });
    (G.DISCOVERIES || []).filter(function (d) {
      return D.isBuilding(d) && d.city === c.id && !seen[d.id] && !d.noStreet &&
        D.inTown(d, buildings) && I.pick(streetLandmark(d.id));
    }).forEach(function (d) {
      var best = 0.5, bestGap = -1;
      for (var i = 1; i < 20; i++) {
        var p = i / 20, gap = Math.min.apply(null, used.map(function (x) { return Math.abs(x - p); }));
        if (gap > bestGap) { best = p; bestGap = gap; }
      }
      used.push(best); seen[d.id] = true;
      out.push([d.id, best, Math.max(LANDMARK_MIN_H, LANDMARK_HEIGHT[d.id] || 400)]);   // 거리 건물(320~430)보다 작아 보이지 않게
    });
    return out;
  }

  // ---------------------------------------------------------------- 만들기
  T.available = function (c) { return !!(I.count() && (I.pick(I.chain.bg(c)) || (I.extStyle && I.extStyle(c)))); };

  // 거리 전용 그림이 있으면 지도용 조감 그림보다 먼저 쓴다.
  function streetLandmark(id) {
    return ['exteriors/landmarks/' + id, 'exteriors/front/faith/' + id].concat(I.chain.landmark(id));
  }

  function loadedArt(chain, ready) {
    var hit = ready && ready[chain.join('\n')];
    if (hit && hit.img) return hit;
    for (var i = 0; i < chain.length; i++) {
      var backup = ready && ready[chain[i]];
      var img = backup && backup.img || I.get(chain[i]);
      if (img) return { key: chain[i], img: img };
    }
    return null;
  }

  function preloadStreet(chains) {
    var local = new Set();
    chains.forEach(function (chain) {
      var first = I.pick(chain);
      if (!first || I.get(first) || I.bundled(first)) return;
      var backup = chain.find(function (key) { return I.bundled(key) && I.has(key); });
      if (backup) local.add(backup);
    });
    // 외부의 전용 그림이 늦을 때에도 같은 고장 기본 외관을 먼저 쓸 수 있게 한다.
    var all = chains.concat(Array.from(local, function (key) { return [key]; }));
    var ready = Object.create(null), jobs = Object.create(null);
    all.forEach(function (chain) {
      var id = chain.join('\n');
      if (!jobs[id]) jobs[id] = I.resolve(chain).then(function (hit) { ready[id] = hit; });
    });
    return { ready: ready, done: Promise.all(Object.values(jobs)), wait: I.preload(all, 5000),
      pending: function () { return Object.keys(jobs).some(function (id) { return !(id in ready); }); } };
  }

  // 마을 전경에는 하늘과 땅도 들어 있다. 정면을 못 읽어도 이 그림을 거리에 세우지 않는다.
  function streetFacades(kind, c, arg) {
    return I.chain.exterior(kind, c, arg).filter(function (key) {
      return !/^plant-native-20261119\/exterior_/.test(I.path(key));
    });
  }

  // 거리 준비와 그리기에서 같은 후보를 쓴다. 빌려 쓰는 그림도 첫 방문에 읽혀야 한다.
  function streetExterior(kind, c, arg, site) {
    var direct = streetFacades(kind, c, arg);
    if (site) direct = streetLandmark(site).concat(direct);
    if (kind !== 'einstein' && I.extStyle(c) && A.cultureOf && A.cultureOf(c) !== 'europe') {
      // 고장 양식이 있는 도시에서는 유럽 공통 외관을 건너뛴다.
      direct = direct.filter(function (key) { return key !== 'exteriors/' + kind && key !== 'exteriors/front/' + kind; });
    }
    var substitute = SUBSTITUTE[kind];
    return { direct: direct, chain: substitute ? direct.concat(streetFacades(substitute, c, '')) : direct };
  }

  function patronBuilding(b) { return b.site || b.kind === 'palace' || b.kind === 'mansion' || b.kind === 'church'; }
  function streetLayout(c, buildings, landmarks) {
    return buildings.filter(patronBuilding).map(function (b) {
      return [b.kind, b.arg, b.site, b.name, I.pick(streetExterior(b.kind, c, b.arg, b.site).chain)].join(':');
    }).concat(landmarks.map(function (l) { return l[0]; })).join('|');
  }

  function streetChains(c, buildings, landmarks) {
    var chains = [I.chain.bg(c), I.chain.hero()];
    if (G.StreetFolk) {
      var residents = G.StreetFolk.roster(c);
      Object.keys(residents).forEach(function (type) {
        if (residents[type].walk) chains.push([residents[type].walk]);
      });
    }
    I.chain.heroWalk().forEach(function (k) { chains.push([k]); });
    ['walk', 'idle', 'stride_walk'].forEach(function (kind) { chains.push(I.chain.heroMotion(kind)); });   // 뛰기·뒷모습은 laterChains — 거리를 띄운 뒤 받는다
    buildings.forEach(function (b) {
      var homeTier = b.kind === 'home' && G.HomeBuilding ? G.HomeBuilding.tier() : 0;
      var homeKind = b.kind === 'home' && G.HomeBuilding ? G.HomeBuilding.baseKind(homeTier, c) : b.kind;
      chains.push(streetExterior(homeKind, c, homeKind === b.kind ? b.arg : '', b.site).chain);
      if (b.kind === 'home' && homeTier > 0 && (homeTier === 1 || homeTier === 3 || homeKind === 'home')) chains.push(I.chain.exterior('home', c, ''));
    });
    landmarks.forEach(function (l) { chains.push(streetLandmark(l[0])); });
    chains.push([groundKey(groundStyle(c).id)]);             // 지역 길바닥 그림
    return chains.concat(Light.chains(c));
  }
  /* 거리를 열 때 기다리지 않는 제독 동작 — 뛰기·뒷모습(문으로 들어가기)·뛰는 보폭. 첫 화면에서는 서 있거나 걷는 모습만 보이므로
     거리를 먼저 띄우고 뒤에서 받아, 다 받으면 그 자리에서 바꿔 끼운다(거리를 다시 짓지 않는다). 받기 전에는 예전처럼 걷는 그림으로 대신한다.
     그림 해상도는 그대로 — 기다리는 범위만 줄였다 (2026-12-11 입항 로딩 줄이기) */
  function laterChains() {
    var out = I.chain.heroRun().map(function (k) { return [k]; });
    ['run', 'back', 'stride_run'].forEach(function (kind) { out.push(I.chain.heroMotion(kind)); });
    return out;
  }
  function loadLater(c) {
    var list = laterChains().filter(function (ch) { var k = I.pick(ch); return k && !I.get(k); });
    if (!list.length) return;
    Promise.all(list.map(I.resolve)).then(function () {
      if (!st || st.city !== c) return;                 // 그 사이 다른 도시로 갔다
      st.heroMotion = heroMotionAtlases();
      st.runFrames = I.chain.heroRun().map(function (k) { return I.get(k); }).filter(Boolean);
      st.dirty = true;
    });
  }
  /** 항구에 다가갈 때 미리 받을 거리 그림 (js/core/images.js prefetchCity 'near') — 거리를 열 때 기다리는 것과 뒤에서 받는 것 모두 */
  T.streetKeys = function (c) {
    var buildings = G.Scenes.city.buildings(c), landmarks = landmarksFor(c, buildings);
    return streetChains(c, buildings, landmarks).concat(laterChains()).map(function (ch) { return I.pick(ch); }).filter(Boolean);
  };
  /** 도시의 거리를 준비한다. buildings: G.Scenes.city.buildings(c) */
  T.open = function (c, buildings) {
    var landmarks = landmarksFor(c, buildings), load = preloadStreet(streetChains(c, buildings, landmarks));
    return load.wait.then(function () {
      build(c, buildings, landmarks, load.ready);
      loadLater(c);
      // 늦게 읽힌 원화도 조립할 때까지 보존해, 그림 캐시가 비워져도 다시 세운다.
      if (load.pending()) {
        var mine = st;
        load.done.then(function () {
          if (st !== mine) return;                 // 그 사이 다른 도시로 갔다
          var keep = { hidden: st.hidden, onPick: st.onPick, hx: st.hero.x / Math.max(1, st.streetW), dir: st.hero.dir };
          build(c, buildings, landmarks, load.ready);
          st.hidden = keep.hidden; st.onPick = keep.onPick; st.hero.dir = keep.dir;
          st.hero.x = keep.hx * st.streetW; st.cam = st.camTo = clampCam(st.hero.x - W / 2); st.dirty = true;
        });
      }
      return st;
    });
  };
  T.close = function () { finishHeroGesture(); if (G.Audio && G.Audio.travel) { G.Audio.travel('townstep', 0); G.Audio.travel('run', 0); } st = null; };
  T.active = function () { return !!st; };
  T.runtime = function () { return st; };   // 시험용
  T.welcomeAnchor = function () {
    var k = G.Viewport.height / H;
    return st && !st.hidden ? [(st.hero.x - st.cam) * k, (GROUND + 34) * k, st.hero.dir] : null;
  };
  T.city = function () { return st && st.city; };
  T.hidden = function (v, buildings) {
    if (st && v != null) {
      if (v) finishHeroGesture();
      var back = st.hidden && !v;          // 건물에서 거리로 나왔다 — 거리를 오가는 사람이 바뀐다
      st.hidden = !!v; st.keys = {}; if (!st.hidden) { st.hero.fade = 1; st.hero.enterT = 0; st.hero.entering = false; st.dirty = true; }
      if (st.hidden && G.Audio && G.Audio.travel) { G.Audio.travel('townstep', 0); G.Audio.travel('run', 0); }
      if (back) spawnFolk();
      // 건물 안이나 거리 대화에서 새 단서를 얻으면 같은 입항 중에도 볼거리가 나타난다.
      var c = st.city;
      if (back && !buildings) buildings = G.Scenes.city.buildings(c);
      var landmarks = buildings && landmarksFor(c, buildings);
      var layoutChanged = buildings && st.layout !== streetLayout(c, buildings, landmarks);
      var homeChanged = back && G.HomeBuilding && st.homeTier !== G.HomeBuilding.tier();
      var colonyChanged = back && c.colonyNation && (st.bgKey !== c.bgKey || buildings.length !== st.buildingCount);
      if (layoutChanged || homeChanged || colonyChanged) {
        var old = st;
        var load = preloadStreet(streetChains(c, buildings, landmarks));
        load.done.then(function () {
          if (st !== old || st.hidden) return;
          var keep = { x: old.hero.x / Math.max(1, old.streetW), dir: old.hero.dir, onPick: old.onPick, cam: old.cam / Math.max(1, old.streetW) };
          build(c, buildings, landmarks, load.ready);
          st.onPick = keep.onPick; st.hero.dir = keep.dir;
          st.hero.x = keep.x * st.streetW; st.cam = st.camTo = clampCam(keep.cam * st.streetW); st.dirty = true;
        });
      }
      if (!st.hidden && (back || !st.base)) {
        // 정지 그림과의 연결을 끊고 첫 거리를 그린 뒤 대화나 메뉴를 띄운다.
        G.Game.setScene(null);
        draw();
      }
    }
    return st ? st.hidden : true;
  };

  /** 거리 배경 그림이 없는 도시는 도시 풍경을 흐릿한 뒤 배경으로 쓴다 */
  function cityBackdrop(c) {
    try { return G.Scenes.city.view(c, true); } catch (e) { return null; }
  }
  function prescale(img, h, flip) {
    var w = Math.max(1, Math.round((img.naturalWidth || img.width) * h / (img.naturalHeight || img.height)));
    var cv = A.canvas(w, h), ctx = cv.getContext('2d');
    if (flip) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(img, 0, 0, w, h);
    return cv;
  }

  /** 볼거리 그림: 거리 건물과 어울리게 — 위쪽은 하늘빛으로 아주 조금 흐리고(조금 뒤에 선 큰 건물), 발치는 그늘을 넣어 땅에 붙인다 */
  function markCanvas(img, h) {
    var cv = prescale(img, h), ctx = cv.getContext('2d'), ch = cv.height;
    ctx.save(); ctx.globalCompositeOperation = 'source-atop';
    var g = ctx.createLinearGradient(0, 0, 0, ch);
    g.addColorStop(0, 'rgba(255,246,228,.16)'); g.addColorStop(0.55, 'rgba(255,246,228,.04)');
    g.addColorStop(0.86, 'rgba(40,26,12,0)'); g.addColorStop(1, 'rgba(40,26,12,.30)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, ch);
    ctx.restore();
    return cv;
  }
  /** 거리 건물 그림 아래의 빈칸(그림 높이의 몇 할)을 잘라 낸다 — 표(G.EXT_FOOT)를 먼저, 없으면 픽셀을 읽어서(못 읽으면 그대로).
      빈칸이 TRIM_MIN(3%)보다 작으면 그대로 1을 돌려준다. 자르면 {cv, k: 옛 높이/새 높이} */
  var TRIM_MIN = 0.03, TRIM_KEEP = 0.008;
  function trimFoot(cv, key, site) {
    var h = cv.height, p = site ? footOf(cv, site) / h : G.EXT_FOOT ? (key && G.EXT_FOOT[key]) || 0 : null;
    if (p == null) {
      try {
        var w = cv.width, data = cv.getContext('2d').getImageData(0, 0, w, h).data, need = Math.max(2, w * 0.04 / 2), y;
        for (y = h - 1; y > h * 0.5; y--) { var n = 0; for (var x = 0; x < w; x += 2) if (data[(y * w + x) * 4 + 3] > 128) n++; if (n >= need) break; }
        p = (h - 1 - y) / h;
      } catch (e) { p = 0; }
    }
    if (!(p > TRIM_MIN)) return 1;
    var nh = Math.max(1, Math.round(h * (1 - p + TRIM_KEEP))), out = A.canvas(cv.width, nh);
    out.getContext('2d').drawImage(cv, 0, 0);
    return { cv: out, k: h / nh };
  }
  /** 그림 아래 빈칸의 높이(px): 알파가 뚜렷한 가장 아랫줄부터 그림 바닥까지 */
  function footOf(cv, id) {
    try {
      var w = cv.width, h = cv.height, data = cv.getContext('2d').getImageData(0, 0, w, h).data;
      for (var y = h - 1; y > h * 0.6; y--) for (var x = 0; x < w; x += 2) if (data[(y * w + x) * 4 + 3] > 40) return h - 1 - y;
      return 0;
    } catch (e) { return Math.round((LANDMARK_FOOT[id] || 0) * cv.height); }
  }
  /** 볼거리 그림의 아래 테두리: 열마다 알파가 뚜렷한 가장 아랫줄 [{x, y}] (그림 픽셀).
      조감(내려다본) 그림은 발치가 V자라 바닥선에 맞춰도 양옆이 하늘에 뜬다 — 이 테두리 밑을 길바닥으로 채운다(plazaCanvas).
      픽셀을 못 읽으면(file://) G.LANDMARK_BASE 표(tools/landmark_base.py — 그림 너비 48칸 · 높이 비율)를 쓴다 */
  function baseOf(cv, id) {
    var w = cv.width, h = cv.height, out = [];
    try {
      var data = cv.getContext('2d').getImageData(0, 0, w, h).data, step = Math.max(2, Math.round(w / 120));
      for (var x = 0; x < w; x += step) {
        for (var y = h - 1; y > h * 0.15; y--) if (data[(y * w + x) * 4 + 3] > 60) { out.push({ x: x, y: y }); break; }
      }
    } catch (e) {
      var t = G.LANDMARK_BASE && G.LANDMARK_BASE[id]; if (!t) return null;
      t.forEach(function (v, i) { if (v != null) out.push({ x: Math.round((i + 0.5) / t.length * w), y: Math.round(v * h) }); });
    }
    if (out.length < 3) return null;
    // 깃대·돛대처럼 가는 것이 튀지 않게 이웃 셋의 가운데 값으로 고른다
    return out.map(function (p, i) { var a = out[Math.max(0, i - 1)].y, b = p.y, c = out[Math.min(out.length - 1, i + 1)].y; return { x: p.x, y: Math.max(Math.min(a, b), Math.min(Math.max(a, b), c)) }; });
  }
  var PLAZA_RAMP = 72;       // 마당이 볼거리 양옆으로 비스듬히 내려와 길에 닿는 너비
  var MARK_PULL = 60;        // 조감 그림을 앞(아래)으로 당겨 발치 양옆이 길 위에 닿게 — 가장 많이 당기는 거리(px)
  /** 얼마나 앞으로 당기나: 발치 양옆 모서리(아래 테두리 중 가장 높은 곳)가 길 위로 내려오도록, MARK_PULL까지 */
  function pullOf(cv, base, foot) {
    if (!base) return 0;
    var gy = cv.height - (foot || 0), lift = 0; base.forEach(function (b) { lift = Math.max(lift, gy - b.y); });
    return lift < 26 ? 0 : Math.round(Math.min(MARK_PULL, lift - (GROUND - MARK_SET - WALK_TOP) + 4));
  }
  /** 조감 그림 발치 아래의 마당: 아래 테두리부터 바닥선까지를 그 고장 길바닥 무늬로 채우고, 건물 발치에 그늘을 둔다.
      돌려주는 그림은 볼거리 그림보다 양옆으로 PLAZA_RAMP씩 넓고, 위쪽 끝(oy)은 그림 좌표 */
  function plazaCanvas(cv, base, foot, ground, p, pull) {
    if (!base) return null;
    // 길 윗변(WALK_TOP)보다 조금 아래까지 — 앞으로 당긴 만큼(pull) 그림 좌표에서 길 윗변이 올라온다
    var gy = cv.height - (foot || 0) - (pull || 0) - (GROUND - MARK_SET - WALK_TOP) + 10;
    var lift = 0; base.forEach(function (b) { lift = Math.max(lift, gy - b.y); });
    var low = 0; base.forEach(function (b) { low = Math.max(low, b.y); });
    if (lift < 14) return null;                               // 남는 틈이 거의 없으면 그대로 둔다
    var R = PLAZA_RAMP, top = Math.max(0, Math.min.apply(null, base.map(function (b) { return b.y; })) - 6);
    var w = cv.width + R * 2, hh = Math.max(4, gy - top + 2), c2 = A.canvas(w, hh), ctx = c2.getContext('2d');
    var first = base[0], last = base[base.length - 1];
    function path() {
      ctx.beginPath();
      ctx.moveTo(first.x + R - Math.min(R, (gy - first.y) * 1.1), gy - top);
      base.forEach(function (b) { ctx.lineTo(b.x + R, b.y - top - 4); });   // 건물 뒤로 조금 파고들어 테두리 틈이 비치지 않게
      ctx.lineTo(last.x + R + Math.min(R, (gy - last.y) * 1.1), gy - top);
      ctx.closePath();
    }
    path();
    if (ground) {
      var pat = ctx.createPattern(ground, 'repeat');
      if (pat && pat.setTransform && window.DOMMatrix) pat.setTransform(new DOMMatrix().scale(0.8, 0.62));   // 멀리 보이는 땅 — 돌이 조금 작게
      ctx.fillStyle = pat || A.rgba(p.top, 1);
    } else ctx.fillStyle = A.rgba(p.top, 1);
    ctx.fill();
    ctx.save(); path(); ctx.clip();
    // 멀어질수록 하늘빛이 살짝 끼고(위쪽), 건물 발치에는 그늘
    var g = ctx.createLinearGradient(0, 0, 0, hh);
    g.addColorStop(0, 'rgba(255,246,228,.22)'); g.addColorStop(1, 'rgba(255,246,228,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, hh);
    try { ctx.filter = 'blur(5px)'; } catch (e) { /* 없으면 또렷한 그늘 */ }
    ctx.strokeStyle = 'rgba(40,26,12,.42)'; ctx.lineWidth = 12; ctx.lineJoin = 'round';
    ctx.beginPath(); base.forEach(function (b, i) { if (i) ctx.lineTo(b.x + R, b.y - top + 4); else ctx.moveTo(b.x + R, b.y - top + 4); }); ctx.stroke();
    ctx.filter = 'none';
    ctx.restore();
    // 양 끝을 길에 스며들게
    ctx.globalCompositeOperation = 'destination-out';
    var e = ctx.createLinearGradient(0, 0, w, 0), k = Math.min(0.2, R * 0.9 / w);
    e.addColorStop(0, 'rgba(0,0,0,1)'); e.addColorStop(k, 'rgba(0,0,0,0)'); e.addColorStop(1 - k, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = e; ctx.fillRect(0, 0, w, hh);
    c2.oy = top;
    return c2;
  }
  /** 볼거리가 서는 광장의 단: 그 고장 길바닥 돌빛으로 깐 낮은 단 (앞면·윗면·돌 줄눈) */
  function terraceCanvas(w, p) {
    // 길바닥과 같은 빛의 낮은 계단 한 단 — 무대처럼 튀지 않게 양 끝은 길바닥으로 스며든다
    w = Math.round(w); var th = 22, cv = A.canvas(w, th), ctx = cv.getContext('2d'), top = 11;
    var g = ctx.createLinearGradient(0, 0, 0, top);
    g.addColorStop(0, A.rgba(A.shade(p.top, 0.9), 1)); g.addColorStop(1, A.rgba(p.alt, 1));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(w - 8, 0); ctx.lineTo(w, top); ctx.lineTo(0, top); ctx.closePath(); ctx.fill();
    var f = ctx.createLinearGradient(0, top, 0, th);
    f.addColorStop(0, A.rgba(p.mid, 1)); f.addColorStop(1, A.rgba(A.shade(p.mid, 0.78), 1));
    ctx.fillStyle = f; ctx.fillRect(0, top, w, th - top);
    ctx.strokeStyle = A.rgba(p.joint, 0.4); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, top + 0.5); ctx.lineTo(w, top + 0.5); ctx.stroke();
    for (var x = 22; x < w; x += 52) { ctx.beginPath(); ctx.moveTo(x + 0.5, top + 2); ctx.lineTo(x + 0.5, th); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,248,232,.28)'; ctx.beginPath(); ctx.moveTo(8, 0.5); ctx.lineTo(w - 8, 0.5); ctx.stroke();
    // 양 끝을 투명하게 흐려 길에 스며들게
    ctx.globalCompositeOperation = 'destination-out';
    var e = ctx.createLinearGradient(0, 0, w, 0), k = Math.min(0.12, 60 / w);
    e.addColorStop(0, 'rgba(0,0,0,1)'); e.addColorStop(k, 'rgba(0,0,0,0)'); e.addColorStop(1 - k, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = e; ctx.fillRect(0, 0, w, th);
    return cv;
  }

  function build(c, buildings, landmarks, ready) {
    W = Math.max(1, Math.round(H * G.Viewport.width / G.Viewport.height));
    finishHeroGesture();
    var rng = rngOf(c);
    var backdrop = loadedArt(I.chain.bg(c), ready);
    var items = [];
    var order = {};
    ORDER.forEach(function (k, i) { order[k] = i; });
    buildings.slice().sort(function (a, b) { return (order[a.kind] == null ? 50 : order[a.kind]) - (order[b.kind] == null ? 50 : order[b.kind]); })
      .forEach(function (b) {
        var h = SIZE[b.kind] || 430;
        var homeTier = b.kind === 'home' && G.HomeBuilding ? G.HomeBuilding.tier() : 0;
        var drawingKind = b.kind === 'home' && G.HomeBuilding ? G.HomeBuilding.baseKind(homeTier, c) : b.kind;
        if (b.kind === 'home' && G.FX && G.FX.homeBuilding && G.FX.homeBuilding.heights) h = G.FX.homeBuilding.heights[homeTier] || h;
        var exterior = streetExterior(drawingKind, c, drawingKind === b.kind ? b.arg : '', b.site);
        var art = loadedArt(exterior.chain, ready), key = art && art.key, img = art && art.img;
        var flip = key && exterior.direct.indexOf(key) < 0 && b.kind !== 'govhall';
        var landmark = b.site && art && streetLandmark(b.site).includes(key);
        if (b.site === 'skydoor') h = G.FX.skyDoor.streetHeight;
        else if (b.kind === 'einstein') h = G.FX.skyDoor.portHeight;
        else if (landmark) h = Math.round(Math.min(Math.max(h, LANDMARK_HEIGHT[b.site] || LANDMARK_MIN_H), MARK_MAXW * img.naturalHeight / img.naturalWidth));
        var cv = img ? prescale(img, h, flip) : fallback(drawingKind, c, h, rng);
        if (!cv) return;
        // 그림 아래의 빈칸을 잘라 바닥선에 붙인다 (js/data/exteriorfoot.js — tools/exterior_foot.py): 아가데스 천막처럼 아래가 비면 떠 보였다
        var cut = img ? trimFoot(cv, key, landmark && key.indexOf('landmarks/') === 0 && b.site) : 1;
        if (cut !== 1) cv = cut.cv;
        var paper = Light.paper(key, img, cv, h, flip);
        // 문 자리 (js/data/exteriordoors.js — tools/exterior_doors.py): 제독은 문 앞에 서서 문턱까지만 걸어 들어간다
        var dr = key && G.EXT_DOORS && G.EXT_DOORS[key], door = dr ? { cx: flip ? 1 - dr[0] : dr[0], foot: dr[1] } : { cx: 0.5, foot: 0.97 };
        if (cut !== 1) door.foot = Math.min(0.995, door.foot * cut.k);
        if (b.kind === 'home' && homeTier > 0 && (homeTier === 1 || homeTier === 3 || drawingKind === 'home')) {
          var annexArt = loadedArt(I.chain.exterior('home', c, ''), ready);
          if (annexArt) {
            var annex = prescale(annexArt.img, Math.round(h * (homeTier === 1 ? 0.66 : homeTier === 2 ? 0.60 : homeTier === 3 ? 0.73 : 0.58)), false);
            var annexH = annex.height, annexCut = trimFoot(annex, annexArt.key);
            if (annexCut !== 1) annex = annexCut.cv;
            var side = Light.paper(annexArt.key, annexArt.img, annex, annexH, false);
            paper = Light.paperHome(cv, paper, annex, side, homeTier, door);
            var built = G.HomeBuilding.exterior(cv, annex, homeTier, door);
            cv = built.cv; door = built.door;
          }
        }
        items.push({ kind: b.kind, arg: b.arg, site: b.site, name: b.name, icon: b.icon, artKey: key || null,
          lights: !landmark && !homeTier, paper: paper, flip: flip, artH: h, cv: cv, w: cv.width, h: cv.height, x: 0, door: door });
      });
    // 볼거리(도시 건축 발견물): 건물 줄 사이 제자리(l[1] = 거리의 몇 할쯤)에 광장 한 칸을 비우고 선다 — 앞 건물에 가리거나 하늘에 뜨지 않게
    var gs = groundStyle(c).p;
    var marks = landmarks.map(function (l) {
      var art = loadedArt(streetLandmark(l[0]), ready), img = art && art.img;
      if (!img) return null;
      var h = l[2], w0 = (img.naturalWidth || img.width) * h / (img.naturalHeight || img.height);
      if (w0 > MARK_MAXW) h = Math.round(h * MARK_MAXW / w0);
      var d = (G.DISC && G.DISC[l[0]]) || null, info = MARK_INFO[l[0]] || null;
      var cv = markCanvas(img, h);
      var front = art.key.indexOf('exteriors/') === 0;
      var mirage = mirageNow(d);
      return {
        id: l[0], d: d, info: info, name: d ? d.name + (mirage ? ' (신기루)' : '') : info ? info.name : '',
        at: l[1], cv: cv, front: front, mirage: mirage,
        foot: front ? 0 : footOf(cv, l[0]), base: front ? null : baseOf(cv, l[0]),
        x: 0, y: front ? GROUND : GROUND - MARK_SET
      };
    }).filter(Boolean).sort(function (a, b) { return a.at - b.at; });
    var row = items.map(function (it) { return { it: it }; });
    marks.forEach(function (m, k) {
      // 항구(첫 건물) 앞과 성문(끝) 뒤는 피하고, 이미 넣은 볼거리 바로 옆도 피한다
      var at = U.clamp(Math.round(m.at * items.length), 1, Math.max(1, items.length - 1)), pos = 0, seen = 0;
      for (pos = 0; pos < row.length && seen < at; pos++) if (row[pos].it) seen++;
      while (pos < row.length && ((row[pos - 1] && row[pos - 1].m) || (row[pos] && row[pos].m))) pos++;
      row.splice(pos, 0, { m: m });
    });
    var x = MARGIN, ni = 0;
    row.forEach(function (r) {
      if (r.m) { x += PLAZA; r.m.x = x; x += r.m.cv.width + PLAZA; return; }
      var it = r.it;
      it.x = x;
      it.base = GROUND + Math.round((rng() - 0.5) * 8);
      if (it.site === 'skydoor') it.base -= G.FX.skyDoor.clearance;
      // 서로 닿지 않을 만큼만 띄워 다닥다닥 붙여 세운다
      it.lift = (ni++ % 2) ? 36 : 0;           // 이름표가 이웃과 겹치지 않도록 한 칸씩 올린다
      x += it.w + GAP + Math.round(rng() * GAP_VAR);
    });
    var streetW = Math.max(W, x - 56 + MARGIN);
    var ground = groundStrip(c, rng);
    marks.forEach(function (m) {
      if (m.front) return;   // 정면 그림은 자체 기단으로 길에 닿는다.
      m.pull = pullOf(m.cv, m.base, m.foot);
      if (!m.pull) m.terrace = terraceCanvas(m.cv.width + PLAZA * 1.4, gs);
      m.plaza = plazaCanvas(m.cv, m.base, m.foot, ground, gs, m.pull);
    });
    st = {
      layout: streetLayout(c, buildings, landmarks),
      bgKey: c.bgKey, buildingCount: buildings.length,
      city: c, items: items, marks: marks,
      scenery: backdrop && backdrop.key, props: Light.props(c, ready),
      streetW: streetW, homeTier: G.HomeBuilding ? G.HomeBuilding.tier() : 0,
      bg: backdrop ? backdrop.img : cityBackdrop(c), ground: ground, groundStyle: ground._style, hidden: false,
      cam: 0, camTo: 0, hover: null, focus: null, t: 0,
      hero: { x: items.length ? items[0].x + items[0].w / 2 : W / 2, to: null, dir: 1, walking: false, dist: 0, idleT: 0, fade: 1, enterT: 0, entering: false },
      heroFrames: heroFrames(), keys: {}, near: null, onPick: null,
      runFrames: I.chain.heroRun().map(function (k) { return I.get(k); }).filter(Boolean),
      heroMotion: heroMotionAtlases()
    };
    prepare();
    st.dirty = true;
    // 처음에는 항구(또는 첫 건물) 앞에서 시작
    st.cam = st.camTo = clampCam(st.hero.x - W / 2);
    spawnFolk();
  }
  /** 거리를 걷는 마을 사람 3~4명을 새로 풀어 놓는다 (js/systems/streetfolk.js) */
  function spawnFolk() {
    st.folks = [];
    try { if (G.StreetFolk && G.Game.state && G.Game.state.fleet) st.folks = G.StreetFolk.spawn(st.city, st.streetW, st.hero.x, GROUND, st.city.id + ':' + (st.visits = (st.visits || 0) + 1)); }
    catch (e) { st.folks = []; }   // 시험용 가짜 도시 등 — 거리 사람 없이도 거리는 열린다
    st.dirty = true;
  }
  T.folks = function () { return st ? st.folks || [] : []; };   // 시험용
  T._hero = function () { return st ? st.hero : null; };   // 시험용
  T.respawnFolk = function () { if (st) spawnFolk(); };
  /** 매 프레임 다시 계산하지 않도록 배경·덧칠·이름표를 미리 그려 둔다 */
  function prepare() {
    // 배경을 화면 크기에 맞춰 한 번만 확대해 둔다
    // 긴 거리에서도 하늘이 화면 위로 사라지지 않도록 원경 이동 폭에 상한을 둔다.
    var travel = Math.max(0, st.streetW - W);
    st.bgW = W + Math.round(Math.min(lightFx.farExtra * W, lightFx.farSpeed * travel));
    st.bgSpeed = travel ? (st.bgW - W) / travel : 0;
    st.bgCv = st.bgDay = st.light = null;
    if (st.bg) {
      var iw = st.bg.naturalWidth || st.bg.width, ih = st.bg.naturalHeight || st.bg.height;
      var scale = Math.max(st.bgW / iw, H / ih), dw = Math.round(iw * scale), dh = Math.round(ih * scale);
      var cv = A.canvas(st.bgW, H), cx = cv.getContext('2d');
      st.bgFrame = { x: (st.bgW - dw) / 2, w: dw, h: dh };
      try { cx.filter = 'blur(' + lightFx.farBlur + 'px)'; } catch (e) { /* 지원 안 하면 그냥 또렷하게 */ }
      cx.drawImage(st.bg, st.bgFrame.x - 4, -4, dw + 8, dh + 8);
      cx.filter = 'none';
      var hz = cx.createLinearGradient(0, 0, 0, dh);
      hz.addColorStop(0, 'rgba(255,250,238,0)'); hz.addColorStop(1, 'rgba(252,238,214,' + lightFx.haze + ')');
      cx.fillStyle = hz; cx.fillRect(0, 0, cv.width, cv.height);
      st.bgDay = st.bgCv = cv;
    }
    st.baseKey = st.baseSeen = null;
    st.tod = null;
  }
  /** 사람에게는 배경보다 약한 빛을 입힌다. 글자와 입장 안내보다 먼저 그린다. */
  function overlayFor(sun) {
    var cv = st.overlay && st.overlay.width === W ? st.overlay : A.canvas(W, H), ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,138,68,' + sun.warm * .08 + ')'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(12,28,65,' + sun.dark * .12 + ')'; ctx.fillRect(0, 0, W, H);
    A.vignette(ctx, W, H, lightFx.street.vignette);
    return cv;
  }
  function heroFrames() {
    var out = I.chain.heroWalk().map(function (k) { return I.get(k); }).filter(Boolean);
    if (out.length) return out;
    var k = I.pick(I.chain.hero()), im = k && I.get(k);
    return im ? [im] : [];
  }
  function heroMotionAtlases() {
    var out = {}, hm = heroMotionConfig(), skip = hm.skip || [];
    ['walk', 'run', 'back', 'idle', 'stride_walk', 'stride_run'].forEach(function (kind) {
      // 얼굴과 다른 사람(모자·옷이 다른 그림)으로 그려진 동작은 쓰지 않는다 — 그 생김새의 예전 걷는 그림으로 (js/data/heromotion.js skip)
      if (skip.indexOf(kind) >= 0) { out[kind] = null; return; }
      var k = I.pick(I.chain.heroMotion(kind));
      out[kind] = k && I.get(k);
    });
    return out;
  }
  function hasHeroGait(kind) {
    var motion = st.heroMotion, frames = kind === 'run' ? st.runFrames : st.heroFrames;
    return !!(motion[kind] || frames.length || (motion['stride_' + kind] && (heroMotionConfig().loops || {})[kind]));
  }
  function stopHero(hero) {
    hero.to = hero.walkV = hero.keyRun = null;
    hero.walking = hero.running = hero.free = false;
    hero.gaitPhase = hero.gaitKind = null;
  }
  function clampCam(x) { return U.clamp(x, 0, Math.max(0, st ? st.streetW - W : 0)); }

  // ---------------------------------------------------------------- 그림이 없는 건물은 코드로 그린다
  function fallback(kind, c, h, rng) {
    if (kind === 'gate') return paintGate(c, h, rng);
    return paintStalls(c, h, rng);
  }
  // 투명 외관에 전체 색 보정을 하면 빈 하늘까지 칠해져 사각형으로 보인다.
  // 이미 그려진 픽셀에만 색을 얹어 건물 바깥의 알파를 유지한다.
  function tintFallback(ctx, w, h, alpha) {
    ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = alpha;
    var g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#ffb070'); g.addColorStop(1, '#3c285a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.restore();
  }
  /** 성문: 성벽 한 구간과 두 망루, 가운데 아치 */
  function paintGate(c, h, rng) {
    var stl = A.STYLE[c.style] || A.STYLE.ib;
    var w = Math.round(h * 1.35), cv = A.canvas(w, h), ctx = cv.getContext('2d');
    var stone = A.mix(stl.walls[0], '#5f5138', 0.58);
    var dark = A.shade(stone, 0.78), light = A.shade(stone, 1.1);
    var wallTop = h * 0.30, towerTop = h * 0.10, tw2 = w * 0.235;
    function blocks(x, y, bw, bh, big) {
      var rh = big ? 26 : 20, rw = big ? 46 : 36;
      for (var yy = y; yy < y + bh; yy += rh) {
        var off = (Math.round((yy - y) / rh) % 2) * rw / 2;
        for (var xx = x - rw; xx < x + bw; xx += rw) {
          var bx = Math.max(x, xx + off), bw2 = Math.min(x + bw, xx + off + rw - 2) - bx;
          if (bw2 <= 0) continue;
          ctx.fillStyle = A.rgba(A.jitter(stone, rng, 16));
          ctx.fillRect(bx, yy, bw2, Math.min(rh - 2, y + bh - yy));
        }
      }
    }
    function merlons(x, y, bw, mw) {
      for (var mx = x; mx < x + bw - mw * 0.6; mx += mw * 1.9) {
        ctx.fillStyle = A.rgba(A.jitter(light, rng, 12));
        ctx.fillRect(mx, y - mw * 0.9, mw, mw * 0.95);
        ctx.fillStyle = A.rgba(dark, 0.25); ctx.fillRect(mx, y - 4, mw, 4);
      }
    }
    // 성벽
    ctx.fillStyle = A.rgba(dark); ctx.fillRect(w * 0.16, wallTop, w * 0.68, h - wallTop);
    blocks(w * 0.16, wallTop, w * 0.68, h - wallTop, true);
    merlons(w * 0.16, wallTop, w * 0.68, w * 0.035);
    ctx.fillStyle = A.rgba(dark, 0.35); ctx.fillRect(w * 0.16, wallTop, w * 0.68, 7);
    // 아치 통로
    var ax = w * 0.5, aw = w * 0.17, ay = h * 0.52;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ax - aw, h); ctx.lineTo(ax - aw, ay);
    ctx.quadraticCurveTo(ax, h * 0.30, ax + aw, ay); ctx.lineTo(ax + aw, h); ctx.closePath();
    ctx.fillStyle = '#1b130c'; ctx.fill();
    ctx.clip();
    var gl = ctx.createLinearGradient(0, h * 0.4, 0, h);
    gl.addColorStop(0, 'rgba(255,224,170,.10)'); gl.addColorStop(1, 'rgba(255,224,170,.26)');
    ctx.fillStyle = gl; ctx.fillRect(ax - aw, ay - 40, aw * 2, h);
    // 나무 문
    ctx.fillStyle = '#4a3320'; ctx.fillRect(ax - aw * 0.92, h * 0.58, aw * 1.84, h * 0.42);
    ctx.strokeStyle = 'rgba(26,16,8,.6)'; ctx.lineWidth = 3;
    for (var pl = 1; pl < 6; pl++) { ctx.beginPath(); ctx.moveTo(ax - aw * 0.92 + pl * aw * 0.31, h * 0.58); ctx.lineTo(ax - aw * 0.92 + pl * aw * 0.31, h); ctx.stroke(); }
    ctx.fillStyle = '#2e2116'; ctx.fillRect(ax - aw * 0.92, h * 0.66, aw * 1.84, 7); ctx.fillRect(ax - aw * 0.92, h * 0.86, aw * 1.84, 7);
    ctx.restore();
    // 아치 테두리 돌
    ctx.save();
    ctx.lineWidth = 15; ctx.strokeStyle = A.rgba(light);
    ctx.beginPath(); ctx.moveTo(ax - aw, h); ctx.lineTo(ax - aw, ay);
    ctx.quadraticCurveTo(ax, h * 0.30, ax + aw, ay); ctx.lineTo(ax + aw, h); ctx.stroke();
    ctx.restore();
    // 망루 둘
    [w * 0.02, w * 0.745].forEach(function (tx, i) {
      ctx.fillStyle = A.rgba(dark); ctx.fillRect(tx, towerTop, tw2, h - towerTop);
      blocks(tx, towerTop, tw2, h - towerTop, false);
      merlons(tx - 4, towerTop, tw2 + 8, w * 0.034);
      ctx.fillStyle = 'rgba(20,14,8,.75)';
      for (var s2 = 0; s2 < 2; s2++) ctx.fillRect(tx + tw2 * (0.32 + s2 * 0.34), h * (0.36 + s2 * 0.2), tw2 * 0.09, h * 0.1);
      ctx.fillStyle = 'rgba(30,20,10,.18)'; ctx.fillRect(tx + tw2 - 10, towerTop, 10, h - towerTop);
    });
    // 깃발
    ctx.fillStyle = '#8a1e1e'; ctx.fillRect(w * 0.79, h * 0.2, w * 0.05, h * 0.16);
    ctx.fillStyle = '#c9a030'; ctx.fillRect(w * 0.79, h * 0.2, w * 0.05, 5);
    ctx.beginPath(); ctx.moveTo(w * 0.79, h * 0.36); ctx.lineTo(w * 0.815, h * 0.33); ctx.lineTo(w * 0.84, h * 0.36); ctx.fillStyle = '#8a1e1e'; ctx.fill();
    tintFallback(ctx, w, h, 0.18);
    return cv;
  }
  /** 시장: 벽이 없는 천막 가판대 줄 (전용 그림이 없을 때) */
  function paintStalls(c, h, rng) {
    var w = Math.round(h * 1.5), cv = A.canvas(w, h), ctx = cv.getContext('2d');
    var cloth = [['#c0553a', '#9a3f2c'], ['#e6dcc0', '#c4b696'], ['#4d6f7a', '#38545e']];
    var n = 3, sw = w / (n + 0.35);
    for (var i = 0; i < n; i++) {
      var sx = 10 + i * (sw * 0.98), top = h * (0.30 + (i % 2) * 0.04), pole = h * 0.98;
      var col = cloth[(i + Math.floor(rng() * 3)) % 3];
      // 바닥 그림자
      ctx.fillStyle = 'rgba(40,26,12,.20)';
      ctx.beginPath(); ctx.ellipse(sx + sw * 0.45, pole, sw * 0.5, 14, 0, 0, 7); ctx.fill();
      // 기둥
      ctx.fillStyle = '#6b4c2c';
      ctx.fillRect(sx + 6, top + 10, 9, pole - top - 10);
      ctx.fillRect(sx + sw * 0.82, top + 10, 9, pole - top - 10);
      // 천막
      var g = ctx.createLinearGradient(sx, top, sx, top + h * 0.13);
      g.addColorStop(0, col[0]); g.addColorStop(1, col[1]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sx - 12, top + h * 0.10); ctx.quadraticCurveTo(sx + sw * 0.45, top - h * 0.03, sx + sw * 0.9 + 12, top + h * 0.10);
      ctx.lineTo(sx + sw * 0.9 + 12, top + h * 0.15); ctx.quadraticCurveTo(sx + sw * 0.45, top + h * 0.03, sx - 12, top + h * 0.15);
      ctx.closePath(); ctx.fill();
      // 천막 가장자리 물결
      ctx.fillStyle = col[1];
      for (var f = 0; f < 7; f++) {
        var fx = sx - 12 + f * (sw + 24) / 7;
        ctx.beginPath(); ctx.arc(fx + (sw + 24) / 14, top + h * 0.145, (sw + 24) / 14, 0, Math.PI); ctx.fill();
      }
      // 좌판
      ctx.fillStyle = '#8a6a44'; ctx.fillRect(sx - 4, h * 0.62, sw * 0.95, 12);
      ctx.fillStyle = '#6b4c2c'; ctx.fillRect(sx - 4, h * 0.62 + 12, sw * 0.95, 8);
      ctx.fillStyle = 'rgba(60,40,20,.55)'; ctx.fillRect(sx + 2, h * 0.68, sw * 0.86, h * 0.28);
      // 바구니와 과일
      for (var b = 0; b < 4; b++) {
        var bx = sx + 14 + b * sw * 0.21, by = h * 0.62;
        ctx.fillStyle = A.rgba(A.jitter('#b08a4e', rng, 16));
        ctx.beginPath(); ctx.ellipse(bx + 12, by - 4, 18, 9, 0, 0, 7); ctx.fill();
        for (var f2 = 0; f2 < 5; f2++) {
          ctx.fillStyle = A.rgba(A.jitter(['#c9622f', '#8fa63a', '#c9a030', '#8a3a2a', '#6a8a4a'][(b + f2) % 5], rng, 22));
          ctx.beginPath(); ctx.arc(bx + 3 + f2 * 5, by - 9 - (f2 % 2) * 4, 5.5, 0, 7); ctx.fill();
        }
      }
      // 자루와 통
      ctx.fillStyle = A.rgba(A.jitter('#a8916a', rng, 12));
      ctx.beginPath(); ctx.moveTo(sx + sw * 0.08, h * 0.99); ctx.quadraticCurveTo(sx + sw * 0.05, h * 0.86, sx + sw * 0.16, h * 0.87);
      ctx.quadraticCurveTo(sx + sw * 0.25, h * 0.88, sx + sw * 0.22, h * 0.99); ctx.closePath(); ctx.fill();
      ctx.fillStyle = A.rgba(A.jitter('#8a6236', rng, 12));
      ctx.fillRect(sx + sw * 0.62, h * 0.86, 38, 28);
      ctx.fillStyle = 'rgba(40,26,12,.45)'; ctx.fillRect(sx + sw * 0.62, h * 0.90, 38, 5);
    }
    tintFallback(ctx, w, h, 0.16);
    return cv;
  }

  /** 건물 묶음에 맞는 바닥 양식을 고른다. */
  function groundStyle(c) {
    var ext = I.extStyle && I.extStyle(c), id = GROUND_BY_EXT[ext];
    if (!id) {
      id = { ib: 'iberia', co: 'espana', ne: 'france', it: 'italy', gr: 'east', ru: 'russia',
        is: 'arabia', pe: 'arabia', af: 'africa', sw: 'swahili', tr: 'africa', 'in': 'india',
        se: 'seasia', cn: 'eastasia', kr: 'eastasia', jp: 'japan', st: 'steppe', az: 'volcanic',
        an: 'andes', na: 'native' }[c.style];
    }
    id = id || 'iberia';
    return { id: id, ext: ext || c.style, p: GROUND_STYLE[id] };
  }

  function poly(ctx, pts) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }

  /** 한 개의 돌을 위·옆면이 나뉘 다각형으로 그린다. */
  function facetStone(ctx, x, y, w, h, p, rng, sharp) {
    var d = Math.min(w, h) * (sharp ? 0.10 : 0.20);
    var pts = [[x + d * (0.55 + rng() * 0.45), y + rng() * d * 0.35],
      [x + w - d * (0.45 + rng() * 0.5), y + rng() * d * 0.45],
      [x + w - rng() * d * 0.45, y + h - d * (0.35 + rng() * 0.45)],
      [x + w - d * (0.5 + rng() * 0.4), y + h - rng() * d * 0.22],
      [x + d * (0.4 + rng() * 0.5), y + h - rng() * d * 0.30],
      [x + rng() * d * 0.4, y + d * (0.4 + rng() * 0.5)]];
    var col = A.jitter(rng() < 0.22 ? p.alt : p.stone, rng, 13);
    poly(ctx, pts); ctx.fillStyle = A.rgba(col, 0.98); ctx.fill();
    ctx.strokeStyle = A.rgba(p.joint, 0.55); ctx.lineWidth = 1.1; ctx.stroke();
    // 위쪽 받는 면과 아래쪽 그늘을 삼각면으로 나누어 폴리곤 느낌을 준다.
    ctx.fillStyle = 'rgba(255,245,218,.13)';
    poly(ctx, [pts[0], pts[1], [x + w * 0.52, y + h * 0.43], pts[5]]); ctx.fill();
    ctx.fillStyle = 'rgba(44,32,24,.13)';
    poly(ctx, [[x + w * 0.52, y + h * 0.43], pts[2], pts[3], pts[4]]); ctx.fill();
  }

  function cobbles(ctx, tw, th, p, rng, dense) {
    var y = -10, row = 0;
    while (y < th + 12) {
      var scale = 0.82 + Math.max(0, y) / th * 0.45;
      var hh = (dense ? 20 : 25) * scale, x = -(row % 2) * 28;
      while (x < tw + 50) {
        var ww = (dense ? 38 : 48) * scale * (0.82 + rng() * 0.38);
        facetStone(ctx, x, y, ww, hh, p, rng, false);
        if (p.moss && rng() < 0.13) {
          ctx.fillStyle = A.rgba(p.accent, 0.32); ctx.fillRect(x + ww * 0.2, y + hh - 2, ww * 0.42, 2);
        }
        x += ww + 3;
      }
      y += hh + 3; row++;
    }
  }

  function slabs(ctx, tw, th, p, rng, narrow) {
    var y = -8, row = 0;
    while (y < th + 12) {
      var scale = 0.86 + Math.max(0, y) / th * 0.35, hh = (narrow ? 26 : 34) * scale;
      var x = -(row % 2) * (narrow ? 42 : 64);
      while (x < tw + 100) {
        var ww = (narrow ? 82 : 122) * scale * (0.88 + rng() * 0.24);
        facetStone(ctx, x, y, ww, hh, p, rng, true); x += ww + 3;
      }
      y += hh + 3; row++;
    }
  }

  function fanPaving(ctx, tw, th, p, rng) {
    // 테라코타 벽돌을 반원으로 돌려 깔은 지중해 광장.
    ctx.fillStyle = A.rgba(p.stone); ctx.fillRect(0, 0, tw, th);
    ctx.strokeStyle = A.rgba(p.joint, 0.72); ctx.lineWidth = 2;
    for (var by = 18, r = 0; by < th + 62; by += 48, r++) {
      for (var bx = (r % 2) * 78 - 78; bx < tw + 90; bx += 156) {
        for (var ring = 20; ring <= 72; ring += 17) {
          ctx.beginPath(); ctx.arc(bx, by, ring, Math.PI, Math.PI * 2); ctx.stroke();
        }
        for (var a = 0; a <= 8; a++) {
          var ang = Math.PI + Math.PI * a / 8;
          ctx.beginPath(); ctx.moveTo(bx + Math.cos(ang) * 18, by + Math.sin(ang) * 18);
          ctx.lineTo(bx + Math.cos(ang) * 75, by + Math.sin(ang) * 75); ctx.stroke();
        }
      }
    }
    ctx.fillStyle = 'rgba(255,235,205,.10)';
    for (var i = 0; i < 90; i++) ctx.fillRect(rng() * tw, rng() * th, 5 + rng() * 12, 2 + rng() * 4);
  }

  function packedEarth(ctx, tw, th, p, rng) {
    // 다각형의 낮은 디딜돌을 넣은 다져진 흙길.
    for (var i = 0; i < 120; i++) {
      var x = rng() * tw, y = rng() * th, s = 1 + rng() * 4;
      ctx.fillStyle = rng() < 0.5 ? 'rgba(54,35,24,.18)' : 'rgba(255,220,165,.12)';
      ctx.fillRect(x, y, s * 1.7, s * 0.7);
    }
    for (var j = 0; j < 28; j++) {
      var px = rng() * tw, py = 8 + rng() * (th - 18), ss = 0.7 + py / th * 0.65;
      facetStone(ctx, px, py, (20 + rng() * 28) * ss, (8 + rng() * 10) * ss, p, rng, false);
    }
    if (p.grass) {
      ctx.strokeStyle = A.rgba(p.grass, 0.72); ctx.lineWidth = 1.4;
      for (var g = 0; g < 20; g++) {
        var gx = rng() * tw, gy = 10 + rng() * (th - 16);
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 4, gy - 8); ctx.moveTo(gx, gy); ctx.lineTo(gx + 1, gy - 10); ctx.moveTo(gx, gy); ctx.lineTo(gx + 5, gy - 6); ctx.stroke();
      }
    }
  }

  function calcadaAccent(ctx, tw, th, p) {
    // 작은 현무암을 물결로 넣은 포르투갈식 악센트.
    for (var x = -16; x < tw + 20; x += 14) {
      var y = th * 0.53 + Math.sin(x / 58) * 13;
      ctx.fillStyle = p.accent; poly(ctx, [[x, y], [x + 11, y - 2], [x + 13, y + 7], [x + 2, y + 9]]); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.10)'; poly(ctx, [[x, y], [x + 11, y - 2], [x + 7, y + 2], [x + 1, y + 4]]); ctx.fill();
    }
  }

  function mosaicBand(ctx, tw, th, p) {
    var y = Math.round(th * 0.43), s = 13;
    ctx.fillStyle = A.rgba(p.alt, 0.82); ctx.fillRect(0, y - 8, tw, 22);
    ctx.strokeStyle = A.rgba(p.joint, 0.45); ctx.lineWidth = 1; ctx.strokeRect(0, y - 8.5, tw, 22);
    for (var x = -s; x < tw + s; x += s * 2) {
      ctx.fillStyle = p.accent; poly(ctx, [[x + s, y - 6], [x + s * 2, y + 3], [x + s, y + 12], [x, y + 3]]); ctx.fill();
      ctx.fillStyle = p.accent2 || p.joint; poly(ctx, [[x + s, y - 1], [x + s * 1.45, y + 3], [x + s, y + 7], [x + s * 0.55, y + 3]]); ctx.fill();
    }
  }

  function quayEdge(ctx, tw, p, rng) {
    if (p.quay === 'timber') {
      ctx.fillStyle = '#493526'; ctx.fillRect(0, 0, tw, 15);
      for (var x = 0; x < tw; x += 68) {
        ctx.fillStyle = A.rgba(A.jitter('#78583a', rng, 10)); ctx.fillRect(x + 1, 1, 65, 11);
        ctx.fillStyle = 'rgba(255,230,180,.12)'; ctx.fillRect(x + 3, 2, 60, 2);
      }
    } else {
      ctx.fillStyle = A.rgba(A.shade(p.stone, 0.72)); ctx.fillRect(0, 0, tw, 16);
      ctx.strokeStyle = A.rgba(p.joint, 0.75); ctx.lineWidth = 1;
      for (var sx = 0; sx < tw; sx += 72) ctx.strokeRect(sx + 0.5, 0.5, 70, 14);
    }
  }

  /** 지역 길바닥 그림 키: images/street-ground/<양식>.webp — Codex 기준 그림(docs/art/regional-street-ground-reference.png)을
      tools/street_ground.py가 가로로 끝없이 이어지는 띠로 바꾼 것 */
  function groundKey(id) { return 'street-ground/' + id; }

  /** 앞쪽 길 — 지역 길바닥 그림이 있으면 그것을, 없으면 양식별 재료와 문양을 다각형으로 그린다. */
  function groundStrip(c, rng) {
    var th = H - WALK_TOP + 6, style = groundStyle(c), p = style.p;
    var key = I.pick([groundKey(style.id)]), img = key && I.get(key);
    if (img) return groundFromImage(img, th, style, p, c);
    var tw = 960, cv = A.canvas(tw, th), ctx = cv.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, th);
    g.addColorStop(0, p.top); g.addColorStop(0.45, p.mid); g.addColorStop(1, p.bot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, tw, th);

    if (p.kind === 'fan') fanPaving(ctx, tw, th, p, rng);
    else if (p.kind === 'slab') slabs(ctx, tw, th, p, rng, false);
    else if (p.kind === 'mosaic') { slabs(ctx, tw, th, p, rng, false); mosaicBand(ctx, tw, th, p); }
    else if (p.kind === 'earth') packedEarth(ctx, tw, th, p, rng);
    else if (p.kind === 'volcanic') cobbles(ctx, tw, th, p, rng, false);
    else if (p.kind === 'inca') slabs(ctx, tw, th, p, rng, true);
    else if (p.kind === 'coral') cobbles(ctx, tw, th, p, rng, true);
    else { cobbles(ctx, tw, th, p, rng, p.kind === 'calcada'); if (p.kind === 'calcada') calcadaAccent(ctx, tw, th, p); }

    if (c.port) quayEdge(ctx, tw, p, rng);
    groundShade(ctx, tw, th);
    A.applyGrain(ctx, tw, th, p.kind === 'earth' ? 0.075 : 0.05);
    cv._style = { id: style.id, name: p.name, exterior: style.ext, material: p.kind, port: !!c.port };
    return cv;
  }
  /** 그림 띠를 앞길 높이에 맞춰 한 장 그려 둔다(가로는 그림의 이음 주기 그대로 되풀이된다). */
  function groundFromImage(img, th, style, p, c) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    var tw = Math.max(16, Math.round(iw * th / ih)), cv = A.canvas(tw, th), ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, iw, ih, 0, 0, tw, th);
    groundShade(ctx, tw, th);
    cv._style = { id: style.id, name: p.name, exterior: style.ext, material: p.kind, port: !!c.port, image: groundKey(style.id) };
    return cv;
  }
  function groundShade(ctx, tw, th) {
    // 건물이 닿는 자리에만 엷은 그늘을 두어 투명 건물 그림이 바닥에 자연스럽게 붙어 보이게 한다.
    var sh = ctx.createLinearGradient(0, 0, 0, 68);
    sh.addColorStop(0, 'rgba(29,22,16,.48)'); sh.addColorStop(1, 'rgba(29,22,16,0)');
    ctx.fillStyle = sh; ctx.fillRect(0, 0, tw, 68);
    ctx.fillStyle = 'rgba(43,32,23,.34)'; ctx.fillRect(0, 0, tw, 3);
    // 인물 발에 대는 무늬는 선명하게, 아래쪽은 조금 어둡게 마감한다.
    var depth = ctx.createLinearGradient(0, th * 0.46, 0, th);
    depth.addColorStop(0, 'rgba(255,235,205,0)'); depth.addColorStop(1, 'rgba(42,30,24,.16)');
    ctx.fillStyle = depth; ctx.fillRect(0, th * 0.46, tw, th * 0.54);
  }

  // ---------------------------------------------------------------- 카메라·진행
  T.focusOn = function (kind, arg, site) {
    var it = T.item(kind, arg, site);
    if (!it) return Promise.resolve(null);
    st.focus = it;
    st.camTo = clampCam(it.x + it.w / 2 - W / 2);
    st.hero.to = doorX(it); st.hero.walkV = null;
    st.hero.walking = hasHeroGait('walk');
    st.dirty = true;
    return new Promise(function (res) {
      var t0 = performance.now();
      (function wait() {
        if (!st) return res(null);
        var near = st.hero.to == null || Math.abs(st.hero.x - st.hero.to) < 24;
        var still = Math.abs(st.cam - st.camTo) < 10;
        if ((near && still) || performance.now() - t0 > 1500) {
          stopHero(st.hero);
          finishHeroGesture();
          if (st.heroFrames.length || st.heroMotion.back) {           // 문 안으로 들어간다
            var enterFx = townHeroEnterFx();
            st.hero.enterT = 0; st.hero.fade = 1; st.hero.entering = true;
            st.hero.enterRise = doorRise(it);
            setTimeout(function () { if (st) { st.hero.entering = false; st.hero.enterT = 0; st.hero.fade = 1; } res(it); }, enterFx.sec * 1000);
          } else res(it);
          return;
        }
        requestAnimationFrame(wait);
      })();
    });
  };
  /** 문 가운데 (거리 좌표) */
  function doorX(it) { return it.x + it.w * ((it.door && it.door.cx) || 0.5); }
  /** 제독 발(GROUND+34)에서 문턱까지 — 이만큼만 올라가며 작아진다 (벽 위로 떠오르지 않게, 최대 G.FX.townHeroEnter.rise) */
  function doorRise(it) {
    var sill = it.base - it.h + it.h * ((it.door && it.door.foot) || 0.97);
    return U.clamp(GROUND + 34 - sill + 4, 0, townHeroEnterFx().rise);
  }
  /** 카메라만 그 건물로 돌린다 (제독은 걷지 않는다) — 개척 도시에 새 건물이 섰을 때 (js/systems/colony.js) */
  T.lookAt = function (kind, arg) { var it = T.item(kind, arg); if (!it) return null; st.camTo = clampCam(it.x + it.w / 2 - W / 2); st.dirty = true; return it; };
  /** 새로 선 건물을 금빛으로 반짝인다 (ms 동안) */
  T.highlight = function (kinds, ms) { if (!st) return; st.fresh = { kinds: kinds || [], until: performance.now() + (ms || 6000), t0: performance.now() }; st.dirty = true; };
  T.item = function (kind, arg, site) {
    if (!st) return null;
    for (var i = 0; i < st.items.length; i++) {
      var it = st.items[i];
      if (it.kind === kind && (arg == null || it.arg === arg) && (!site || it.site === site)) return it;
    }
    return null;
  };
  T.pan = function (dx) { if (st) st.camTo = clampCam(st.camTo + dx); };
  /** 말을 걸 사람 앞까지 제독이 걸어간다 (js/scenes/city.js C.chatFolk) */
  T.approach = function (f) {
    if (!st || st.hidden) return Promise.resolve();
    finishHeroGesture();
    var gap = ((G.FX && G.FX.streetFolk) || {}).talkGap || 95, side = st.hero.x <= f.x ? -1 : 1;
    var to = U.clamp(f.x + side * gap * (f.animal ? 0.8 : 1), 40, st.streetW - 40);
    st.hover = null;
    if (Math.abs(to - st.hero.x) < 12) { st.hero.dir = f.x > st.hero.x ? 1 : -1; st.dirty = true; return Promise.resolve(); }
    st.hero.to = to; st.hero.walkV = null; st.camTo = clampCam(to - W / 2);
    var mine = st;
    return new Promise(function (res) {
      var t0 = Date.now();
      // 닿으면 바로 (예전에는 hero.to가 비워지기만 기다려 늘 3.5초를 채웠다 — 걸음은 hero.x가 to에 닿으면 끝난다)
      (function wait() {
        var arrived = st === mine && (st.hero.to == null || Math.abs(st.hero.x - to) < 1);
        if (st !== mine || arrived || Date.now() - t0 > 3500) { if (st === mine) { stopHero(st.hero); st.hero.dir = f.x > st.hero.x ? 1 : -1; st.dirty = true; } res(); return; }
        setTimeout(wait, 30);
      })();
    });
  };

  function hitAt(x, y) {
    if (!st) return null;
    for (var i = st.items.length - 1; i >= 0; i--) {
      var it = st.items[i], sx = it.x - st.cam;
      if (x >= sx && x <= sx + it.w && y >= it.base - it.h - 46 && y <= it.base) return it;
    }
    return null;
  }
  /** 그 볼거리 앞으로 카메라와 제독을 옮긴다 */
  T.focusMark = function (id) {
    var m = st && st.marks.filter(function (x) { return x.id === id; })[0];
    if (!m) return Promise.resolve(null);
    var cx = m.x + m.cv.width / 2;
    st.camTo = clampCam(cx - W / 2);
    if (!st.hidden && st.hero.to == null && Math.abs(st.hero.x - cx) > 40) { st.hero.to = cx; st.hero.walkV = null; }   // 그 앞까지 걸어간다
    return new Promise(function (res) { setTimeout(res, 650); });
  };

  /* 거리 뒤편의 볼거리(발견물): 그림이 그려진 곳을 누르면 설명을 본다. 앞의 건물이 투명한 자리(하늘)일 때만 건물보다 먼저 잡힌다. */
  var MARK_PX = 1;           // 볼거리는 건물과 같은 깊이로 카메라를 따라 움직인다 (draw 와 같다)
  function solid(o, px, py) {
    if (o.alpha === undefined) { try { o.alpha = o.cv.getContext('2d').getImageData(0, 0, o.cv.width, o.cv.height).data; } catch (e) { o.alpha = null; } }
    if (!o.alpha) return true;             // file:// 처럼 픽셀을 읽을 수 없으면 네모 전체
    for (var dy = -6; dy <= 6; dy += 3) for (var dx = -6; dx <= 6; dx += 3) {
      var qx = Math.round(px + dx), qy = Math.round(py + dy);
      if (qx < 0 || qy < 0 || qx >= o.cv.width || qy >= o.cv.height) continue;
      if (o.alpha[(qy * o.cv.width + qx) * 4 + 3] > 40) return true;
    }
    return false;
  }
  function markAt(x, y) {
    if (!st) return null;
    for (var i = st.marks.length - 1; i >= 0; i--) {
      var m = st.marks[i]; if (!m.d && !m.info) continue;
      var sx = m.x - st.cam * MARK_PX, top = m.y - m.cv.height + (m.foot || 0) + (m.pull || 0);
      if (x < sx || x > sx + m.cv.width || y < top || y > top + m.cv.height) continue;
      if (solid(m, x - sx, y - top)) return m;
    }
    return null;
  }
  /** 이 자리에서 누를 것: 건물(이름표 포함)이 먼저, 건물 그림의 빈 하늘 너머로 보이는 볼거리는 볼거리 */
  function pickAt(x, y) {
    var fk = G.StreetFolk && st.folks ? G.StreetFolk.hit(st.folks, x, y, st.cam) : null;   // 거리를 걷는 사람이 먼저
    if (fk) return fk;
    var it = hitAt(x, y), m = markAt(x, y);
    if (it && m) { var py = y - (it.base - it.h); if (py >= 0 && !solid(it, x - (it.x - st.cam), py)) return m; return it; }
    return it || m;
  }
  /** 볼거리의 설명: 발견한 것은 발견 카드, 아직이면 그림과 설명에 「건물에 들어가 둘러보면 발견」 안내 */
  var inspecting = false;
  T.inspect = async function (m) {
    if (!st || inspecting || !m || (!m.d && !m.info)) return;
    inspecting = true; st.hover = null; st.dirty = true;
    try {
      var d = m.d;
      if (d && G.Disc.foundByMe(d.id)) await G.Scenes.discoveryCard(d, 0);
      else {
        var nm = d ? d.name : m.info.name, desc = d ? d.desc : m.info.desc, key = I.pick(I.chain.landmark(m.id));
        var html = '<div class="disc-card landmark-card"><div class="disc-head">' + (d ? 'LANDMARK' : 'SIGHT') + '</div><div class="lm-art"></div>' +
          '<div class="dname">' + U.esc(nm) + '</div>' +
          '<div class="center">' + (d ? '<span class="tag">' + (G.DISC_CATS[d.cat] || '') + '</span> ' : '') + '<span class="tag">' + U.esc(st.city.name) + '</span></div>' +
          '<div class="desc">' + U.esc(desc) + '</div>' +
          (d ? '<div class="lm-note">' + G.icon('boot') + '<span>거리 너머로 바라보기만 했다. 이 도시의 건물(교역소·시장·교회·왕궁…)에 들어가 가까이에서 둘러보면 발견으로 기록된다.</span></div>' : '') + '</div>';
        var win = UI.window({ title: nm, icon: 'star', width: 720, clickAny: true, html: html, buttons: [{ label: '확인', value: 1, cls: 'navy' }] });
        if (key) { var im = U.el('img'); im.alt = nm; im.src = I.src(key); win.content.querySelector('.lm-art').appendChild(im); }
        await win.result;
      }
    } catch (e) { console.error(e); }
    inspecting = false;
    if (st) st.dirty = true;
  };

  /** 볼거리를 누르거나 그 앞에서 ↑: 아직 찾지 않은 도시 건물 발견물이면 발견(city.lookAt), 그 밖에는 들여다보기 */
  T.lookMark = function (m) {
    if (!st || !m) return;
    if (G.Disc.isBuilding(m.d) && !G.Disc.foundByMe(m.id)) {
      if (st.onPick && G.Disc.inTown(m.d)) st.onPick('landmark', m.id);
      return;
    }
    T.inspect(m);
  };

  // ---------------------------------------------------------------- 입력
  /** 초반 거리 조작 안내의 표시 기간. 옛 저장은 경과 일수로 시작 날짜를 복원한다. */
  T.controlsHintAvailable = function () {
    var s = G.Game && G.Game.state;
    if (!s || !s.date) return false;
    // 이야기 모드는 준비 단계에서 수십 년을 넘기기도 한다. 그때 늘어난 day 대신 실제 이야기 시작일을 쓴다.
    var started = 0;
    [s.story, s.song, s.jhook, s.gold, s.arslan].forEach(function (t) {
      if (t && typeof t.started === 'number' && t.started <= U.dateNum(s.date)) started = Math.max(started, t.started);
    });
    var start = started ? { y: Math.floor(started / 10000), m: Math.floor(started / 100) % 100, d: started % 100 } : U.addDays(s.date, -Math.max(0, s.day || 0));
    var month = start.m - 1 + G.BALANCE.townControlsMonths, y = start.y + Math.floor(month / 12), m = month % 12 + 1;
    var end = { y: y, m: m, d: Math.min(start.d, U.daysInMonth(y, m)) };
    return U.dateNum(s.date) < U.dateNum(end);
  };
  /** 거리 클릭을 받는 투명한 판. onPick(kind, arg) 로 알려 준다. 뒤편의 볼거리를 누르면 T.inspect */
  T.catcher = function (onPick) {
    if (st) st.onPick = onPick;      // ↑ 키로 들어갈 때도 같은 길로
    var game = G.Game.state;
    if (st && T._toldKeysFor !== game && T.controlsHintAvailable()) { T._toldKeysFor = game; UI.toast('거리 — ←→ 걷기 · Shift 뛰기 · ↑ 건물에 들어가기 · 마우스: 가고 싶은 곳이나 건물을 누른다', 'boot'); }
    var el = U.el('div', 'towncatch');
    el.style.cssText = 'position:absolute;inset:0;z-index:4;cursor:default';
    var down = null, moved = 0;
    function pos(e) {
      var r = G.Game.canvases().scene.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H];
    }
    el.addEventListener('mousedown', function (e) { if (e.button === 0) { down = pos(e); moved = 0; } });
    el.addEventListener('mousemove', function (e) {
      if (!st) return;
      var p = pos(e);
      if (down) {
        var dx = p[0] - down[0];
        moved += Math.abs(dx);
        st.cam = st.camTo = clampCam(st.cam - dx);
        down = pos(e);
        el.style.cursor = 'grabbing';
        return;
      }
      st.hover = st.hidden ? null : pickAt(p[0], p[1]);
      el.style.cursor = st.hover ? (st.hover.spec ? 'pointer' : st.hover.cv && !st.hover.kind ? 'zoom-in' : 'pointer') : 'default';
    });
    el.addEventListener('mouseup', function (e) {
      // 왼쪽 단추로 여기서 누른 것만 — 우클릭으로 대화를 닫거나 건물을 나온 뒤의 mouseup, 다른 창에서 누르고 여기서 뗀 것으로 건물에 다시 들어가던 것 (QA 2026-10-23)
      if (e.button !== 0 || !down) { if (e.button === 0) down = null; return; }
      if (!st) { down = null; return; }
      var p = pos(e);
      var wasDrag = moved > 8;
      down = null; el.style.cursor = 'default';
      if (wasDrag) return;
      var it = st.hidden ? null : pickAt(p[0], p[1]);
      // 거리를 걷는 사람: 다가가 말을 건다 (city.chatFolk)
      if (it && it.spec) { onPick('folk', it); return; }
      // 아직 찾지 않은 도시 건물 발견물이면 눌러서 발견 (city.lookAt), 그 밖의 볼거리는 들여다보기
      if (it && !it.kind) T.lookMark(it);
      else if (it) onPick(it.kind, it.arg);
      else T.walkTo(st.cam + p[0]);          // 빈 거리: 그 자리로 걸어간다 (멀면 뛴다) — 카메라가 따라간다
    });
    el.addEventListener('mouseleave', function () { down = null; if (st) st.hover = null; });
    el.addEventListener('wheel', function (e) { e.preventDefault(); T.pan(e.deltaY > 0 ? 180 : -180); }, { passive: false });
    return el;
  };
  /** 거리의 한 자리로 걸어간다 (마우스로 빈 거리를 눌렀을 때). 건물에 들어가지는 않는다 — 들어가려면 건물을 누르거나 ↑ */
  T.walkTo = function (x) {
    if (!st || st.hidden || st.hero.entering) return;
    var h = st.hero; h.to = U.clamp(x, 40, st.streetW - 40); h.walkV = null; h.free = true; h.keyRun = null;
    h.walking = hasHeroGait('walk');
    st.focus = null; st.dirty = true;
  };
  /* 걷기: ←→(A·D)를 누르는 동안 제독이 그쪽으로 걷고, Shift를 함께 누르면 뛴다. 카메라가 따라간다.
     ↑(W)를 누르면 지금 서 있는 건물에 들어간다(건물을 누른 것과 같다). 마우스로 건물을 눌러도 그대로 걸어가 들어간다. */
  function keyName(e) {
    if (G.Keys.is(e, 'left')) return 'left';
    if (G.Keys.is(e, 'right')) return 'right';
    if (G.Keys.is(e, 'up') || G.Keys.is(e, 'confirm')) return 'up';      // ↑ 또는 Enter: 앞의 건물에 들어간다
    if (e.key === 'Shift') return 'shift';
    return null;
  }
  if (!T._keyHooked && typeof document !== 'undefined') {
    T._keyHooked = true;
    document.addEventListener('keyup', function (e) { var k = keyName(e); if (st && k) { st.keys[k] = false; if (k !== 'shift') st.keys.shift = !!e.shiftKey; } });
    window.addEventListener('blur', function () { if (st) st.keys = {}; });
  }
  /** 제독이 서 있는 자리의 건물 (문 앞) */
  function itemAtHero() {
    if (!st) return null;
    var x = st.hero.x, best = null, bd = 1e9;
    st.items.forEach(function (it) {
      var c = it.x + it.w / 2, d = Math.abs(x - c);
      if (d <= it.w * 0.45 && d < bd) { bd = d; best = it; }
    });
    st.marks.forEach(function (m) {          // 광장의 볼거리 앞에 서 있다
      if (!m.d && !m.info) return;
      var c = m.x + m.cv.width / 2, d = Math.abs(x - c);
      if (d <= m.cv.width * 0.4 && d < bd) { bd = d; best = m; }
    });
    return best;
  }
  T.onKey = function (e) {
    if (!st || st.hidden) return false;
    var k = keyName(e); if (!k) return false;
    st.keys.shift = !!e.shiftKey || (k === 'shift');
    if (k === 'left' || k === 'right') { st.keys[k] = true; st.hero.to = null; st.hero.walkV = null; st.hero.free = false; return true; }
    if (k === 'up') {
      var it = itemAtHero();
      if (it && !it.kind && !e.repeat) { st.keys = {}; T.lookMark(it); }          // 광장의 볼거리: 살펴본다 (찾지 않은 건물 발견물이면 발견)
      else if (it && st.onPick && !e.repeat) { st.keys = {}; st.onPick(it.kind, it.arg); }
      return true;
    }
    return k === 'shift';
  };

  // ---------------------------------------------------------------- 그리기
  T.update = function (dt) {
    if (!st || st.hidden) return;
    var target = G.Tutorial && G.Tutorial.streetTarget(st.city);
    var guide = target ? T.item(target.kind, target.arg) : null;
    if (guide !== st.guide) {
      st.guide = guide; st.guideAt = performance.now(); st.dirty = true;
      if (guide) T.lookAt(target.kind, target.arg);
    }
    st.t += dt;
    if (G.Audio && G.Audio.amb && Date.now() >= (st.ambAt || 0)) { st.ambAt = Date.now() + 300; G.Audio.amb({ harbor: 1 }); }   // 항구 바위에 찰싹이는 물결 (건물에 들어가면 사라진다)
    var moved = false;
    var k = 1 - Math.pow(0.0009, Math.min(0.05, dt));
    var d0 = st.camTo - st.cam;
    if (Math.abs(d0) > 0.3) { st.cam += d0 * k; moved = true; } else if (st.cam !== st.camTo) { st.cam = st.camTo; moved = true; }
    var hero = st.hero, oldX = hero.x, kd = (st.keys.right ? 1 : 0) - (st.keys.left ? 1 : 0);
    if (kd && hero.to == null && !hero.entering) {
      // 손으로 걷기·뛰기
      var run = !!st.keys.shift, v = run ? KEY_RUN_V : KEY_WALK_V, lo = 40, hi = st.streetW - 40;
      var nx = U.clamp(hero.x + kd * v * dt, lo, hi);
      hero.dist += Math.abs(nx - hero.x); hero.x = nx; hero.dir = kd;
      hero.walking = (kd > 0 ? nx < hi : nx > lo) && hasHeroGait('walk');
      hero.running = hero.walking && run && hasHeroGait('run'); hero.keyRun = run;
      st.camTo = clampCam(hero.x - W / 2);
      moved = true;
    } else if (hero.keyRun != null && hero.to == null) {
      stopHero(hero); moved = true;   // 손을 떼면 선다
    }
    var near = itemAtHero();
    if (near !== st.near) {
      st.near = near; moved = true;
      if (near && near.kind && G.Scenes.city.warm) G.Scenes.city.warm(near.kind, near.arg, near.site);   // 들어가기 전에 그 건물 안 그림을 먼저 받는다
    }
    if (hero.to != null) {
      // 멀리 갈수록 빨리 걷는다 (어느 건물이든 1초 안팎에 닿도록)
      // 뛰는 그림이 있으면: 가까운 건물은 걸어서, 먼 건물은 뛰어서 간다
      if (hero.walkV == null) {
        var far = Math.abs(hero.to - hero.x), canRun = hasHeroGait('run');
        hero.running = canRun && far > RUN_DIST;
        hero.walkV = !canRun ? Math.max(620, far * 1.6) : hero.running ? Math.max(RUN_V, far * 1.5) : WALK_V;
      }
      var d = hero.to - hero.x, sp = hero.walkV * dt;
      if (Math.abs(d) <= sp) {
        var followed = hero.free;
        hero.dist += Math.abs(d); hero.x = hero.to;
        stopHero(hero);              // 어느 목적지든 닿는 순간 바로 선다
        if (followed) st.camTo = clampCam(hero.x - W / 2);
      }
      else {
        hero.walking = hasHeroGait('walk');             // 말 걸기·볼거리 이동도 실제 움직이는 동안만 걷는다
        hero.x += Math.sign(d) * sp; hero.dist += sp; hero.dir = d > 0 ? 1 : -1;
      }
      if (hero.free) st.camTo = clampCam(hero.x - W / 2);
      moved = true;
    }
    if (hero.walking || hero.running) advanceHeroGait(hero, Math.abs(hero.x - oldX), dt);
    else hero.gaitPhase = hero.gaitKind = null;
    if (hero.entering) {
      var enterFx = townHeroEnterFx();
      hero.enterT = Math.min(1, hero.enterT + dt / enterFx.sec);
      hero.fade = 1 - smooth01((hero.enterT - enterFx.fadeAt) / Math.max(0.01, 1 - enterFx.fadeAt));
      moved = true;
    }
    if (G.Audio && G.Audio.travel) {
      var heroMoving = !!(hero.walking || hero.running || hero.entering), footKind = hero.running ? 'run' : 'townstep';
      G.Audio.travel(footKind, heroMoving ? (hero.running ? 1 : 0.55) : 0);   // 마을 돌길의 발걸음·달리기
    }
    if (st.hover !== st.drawnHover || st.focus !== st.drawnFocus) moved = true;
    if (!st.light || Light.sample(S()).key !== st.light.key) moved = true;
    var busyNow = !!(G.UI.busy && G.UI.busy()); if (busyNow !== st.drawnBusy) { st.drawnBusy = busyNow; moved = true; }   // 대화가 뜨고 닫힐 때 「↑ 들어가기」를 감추고 되살린다
    // 아무 입력이 없을 때에는 걷기 칸을 넘기지 않고, 발밑을 고정한 호흡만 낮은 빈도로 다시 그린다.
    var idleFx = townHeroIdleFx(), idle = !hero.walking && !hero.running && !hero.entering && hero.to == null;
    hero.idleT = idle ? (hero.idleT || 0) + dt : 0;                         // 멈추는 순간 원래 크기에서 호흡을 시작한다
    if (updateHeroGestures(dt, idle, busyNow || (G.Scenes.city.isBusy && G.Scenes.city.isBusy()))) moved = true;
    st.idleAcc = idle ? (st.idleAcc || 0) + dt : 0;
    var idleFps = hero.gesture ? G.FX.townHeroGestures.fps : idleFx.fps;
    if (idle && st.idleAcc >= 1 / idleFps) { st.idleAcc %= 1 / idleFps; moved = true; }
    // 거리를 걷는 사람들: 그들만 움직일 때는 초당 folkFps번만 다시 그린다 (거리 전체를 매 틀 다시 그리지 않게 — 끊김 방지)
    var folkMoved = !!(st.folks && st.folks.length && G.StreetFolk && G.StreetFolk.update(st.folks, dt, hero.x));
    st.folkAcc = (st.folkAcc || 0) + dt;
    // 신기루 건물: 일렁임은 초당 몇 번만, 흩어지는 동안은 매 틀 바탕을 다시 그린다 — 다 흩어지면 거리에서 뺀다
    if (st.marks.some(function (m) { return m.vanish; })) {
      st.baseKey = null; moved = true;
      st.marks = st.marks.filter(function (m) { return !(m.vanish && performance.now() - m.vanish > VANISH_MS); });
      if (st.near && st.near.cv && st.marks.indexOf(st.near) < 0 && st.items.indexOf(st.near) < 0) st.near = null;
      if (st.hover && st.hover.cv && st.marks.indexOf(st.hover) < 0 && st.items.indexOf(st.hover) < 0) st.hover = null;
    } else if (st.marks.some(function (m) { return m.mirage; })) {
      st.mirAcc = (st.mirAcc || 0) + dt;
      if (st.mirAcc > 0.12) { st.mirAcc = 0; st.baseKey = null; moved = true; }
    }
    if (!moved && !st.dirty) {
      if (!folkMoved || st.folkAcc < 1 / (((G.FX && G.FX.streetFolk) || {}).fps || 30)) return;      // 움직임이 없으면 다시 그리지 않는다
    }
    st.folkAcc = 0;
    st.dirty = false;
    draw();
  };
  T.redraw = function () { if (st) { st.dirty = true; st.baseKey = st.baseSeen = null; } };   // 바탕까지 다시
  /** 제독이 걷거나 뛰는 중, 또는 거리를 넘기는 중인가 — 그동안에는 뒤에서 하는 무거운 준비를 미룬다 (js/main.js Game.prewarmCity) */
  T.moving = function () {
    if (!st || st.hidden) return false;
    var h = st.hero;
    return !!(h.walking || h.running || h.entering || h.to != null || st.keys.left || st.keys.right || Math.abs(st.camTo - st.cam) > 0.3);
  };

  /* 거리의 바탕(하늘·길·볼거리·건물)은 카메라·눌린 것·시간대가 그대로면 한 장으로 기억해 두고 그대로 붙인다 —
     거리 사람·제독·이름표·하늘빛만 매번 그린다 (거리 사람이 걸어 다녀도 무겁지 않게) */
  function draw() {
    var ctx = G.Game.sceneCtx();
    var width = Math.max(1, Math.round(H * G.Viewport.width / G.Viewport.height));
    if (W !== width) {
      st.cam += (W - width) / 2; st.camTo += (W - width) / 2;
      W = width; st.cam = clampCam(st.cam); st.camTo = clampCam(st.camTo);
      st.base = null; prepare();
    }
    if (ctx.canvas.width !== W) ctx.canvas.width = W;
    var sun = Light.sample(S());
    st.tod = sun.phase;
    if (!st.light || sun.key !== st.light.key) {
      st.light = sun;
      Light.background(st, sun);
      st.overlay = overlayFor(sun);
      st.baseKey = st.baseSeen = null;
    }
    var cam = st.cam;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    var hv = st.hover && !st.hover.spec ? st.hover : null;     // 거리 사람에 마우스를 올린 것은 바탕을 바꾸지 않는다
    var bkey = Math.round(cam * 4) + '|' + (hv ? st.items.indexOf(hv) + ':' + st.marks.indexOf(hv) : '') + '|' + (st.focus ? st.items.indexOf(st.focus) : '') + '|' + (st.near ? st.items.indexOf(st.near) + ':' + st.marks.indexOf(st.near) : '') + '|' + (st.bgCv ? 1 : 0) + '|' + st.items.length;
    if (!st.base) { st.base = document.createElement('canvas'); st.base.width = W; st.base.height = H; st.baseKey = null; }
    // 걷거나 거리를 넘기는 동안에는 바탕이 매 틀 달라져 기억해 둘 것이 없다 — 화면에 바로 그려, 한 장을 그렸다가 다시 옮겨 붙이는 일을 던다.
    // 같은 바탕이 두 틀 이어지면(멈춰 섰다) 그때 한 장으로 기억해 두고 붙인다.
    if (st.baseKey === bkey) { ctx.clearRect(0, 0, W, H); ctx.drawImage(st.base, 0, 0); }
    else if (st.baseSeen === bkey) { drawBase(st.base.getContext('2d'), cam, hv); st.baseKey = bkey; ctx.clearRect(0, 0, W, H); ctx.drawImage(st.base, 0, 0); }
    else drawBase(ctx, cam, hv);
    st.baseSeen = bkey;
    drawFront(ctx, cam);
  }
  function drawBase(ctx, cam, hover) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // 앞쪽 길 (건물이 이 위에 선다)
    var gy = WALK_TOP, tw = st.ground.width;
    var start = -(((cam * 0.98) % tw) + tw) % tw;
    for (var gx = start; gx < W; gx += tw) ctx.drawImage(st.ground, gx, gy);
    // 볼거리(뒤쪽)
    st.marks.forEach(function (m) {
      var x = m.x - cam * MARK_PX;
      if (x + m.cv.width + PLAZA < -40 || x - PLAZA > W + 40) return;
      // 광장의 단과 발치 그늘 — 건물처럼 땅 위에 선다
      var ty0 = m.y - m.cv.height + (m.foot || 0) + (m.pull || 0), fy = m.y + (m.pull || 0);   // 앞으로 당긴 만큼 아래로
      if (m.plaza) ctx.drawImage(m.plaza, x - PLAZA_RAMP, ty0 + m.plaza.oy);   // 조감 그림 발치 아래 마당
      if (m.terrace) ctx.drawImage(m.terrace, Math.round(x + (m.cv.width - m.terrace.width) / 2), m.y - 11);
      ctx.save();
      ctx.fillStyle = 'rgba(40,26,12,.24)';
      ctx.beginPath(); ctx.ellipse(x + m.cv.width / 2, fy - 2, m.cv.width * 0.44, 10, 0, 0, 7); ctx.fill();
      ctx.restore();
      var ty = ty0;     // 그림 아래 빈칸만큼 내려 건물 발치를 바닥선에 (옅은 그림자는 길 위로)
      if (m.mirage || m.vanish) {                      // 신기루 건물: 옅게 일렁이고, 발견하면 흩어진다
        var vt = m.vanish ? Math.min(1, (performance.now() - m.vanish) / VANISH_MS) : 0;
        ctx.save();
        ctx.globalAlpha = (0.72 + 0.06 * Math.sin(st.t * 2.2)) * (1 - vt);
        var sk = Math.sin(st.t * 3.1) * 0.012 + vt * 0.05;
        ctx.setTransform(1, 0, sk, 1 + vt * 0.06, -sk * (ty + m.cv.height), -vt * 40 - vt * 0.06 * ty);
        if ('filter' in ctx) ctx.filter = 'sepia(.35) brightness(' + (1.08 + vt * 0.5).toFixed(2) + ') blur(' + (0.6 + vt * 6).toFixed(1) + 'px)';
        ctx.drawImage(m.cv, x, ty);
        ctx.restore();
        return;
      }
      ctx.drawImage(m.cv, x, ty);
      if (hover === m || st.near === m) {            // 누를 수 있는 볼거리: 살짝 밝힌다
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = hover === m ? 0.16 : 0.10;
        ctx.drawImage(m.cv, x, ty); ctx.restore();
      }
    });
    // 건물
    st.items.forEach(function (it) {
      var x = it.x - cam;
      if (x + it.w < -60 || x > W + 60) return;
      ctx.save();
      ctx.fillStyle = 'rgba(40,26,12,.22)';
      var shadowBase = it.site === 'skydoor' ? it.base + G.FX.skyDoor.clearance : it.base;
      ctx.beginPath(); ctx.ellipse(x + it.w / 2, shadowBase + 8, it.w * 0.42, 15, 0, 0, 7); ctx.fill();
      ctx.restore();
      ctx.drawImage(it.cv, x, it.base - it.h);
      if (hover === it || st.focus === it || st.near === it) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = hover === it ? 0.16 : 0.10;
        ctx.drawImage(it.cv, x, it.base - it.h);
        ctx.restore();
      }
    });
    Light.street(ctx, st, cam, W);
    ctx.save(); ctx.globalCompositeOperation = 'destination-over';
    if (st.bgCv) {
      var sx = Math.round(cam * st.bgSpeed);
      ctx.drawImage(st.bgCv, sx, 0, W, H, 0, 0, W, H);
    } else { ctx.fillStyle = st.light.dark > .5 ? '#16264a' : '#c8d4dc'; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
  }
  function drawFront(ctx, cam) {
    // 거리를 걷는 사람들 — 제독보다 뒤(위)에 선 사람, 제독, 앞에 선 사람 차례로
    var heroY = GROUND + 34, folks = (st.folks || []).slice().sort(function (a, b) { return a.y - b.y; });
    folks.forEach(function (f) { if (f.y <= heroY) G.StreetFolk.draw(ctx, f, cam, st.hover === f); });
    // 주인공 (그림이 있을 때만)
    drawHero(ctx, cam);
    folks.forEach(function (f) { if (f.y > heroY) G.StreetFolk.draw(ctx, f, cam, st.hover === f); });
    Light.front(ctx, st, cam, W);
    ctx.drawImage(st.overlay, 0, 0);
    // 건물 위의 상시 이름표는 그리지 않는다. 오른쪽 건물 메뉴와 문 앞의 입장 안내를 쓴다.
    // 이야기나 개척에서 짚어 준 건물과 튜토리얼의 다음 건물에 같은 금빛을 쓴다.
    var now = performance.now(), fresh = st.fresh && now < st.fresh.until ? st.fresh : null;
    if (fresh || st.guide) {
      st.items.forEach(function (it) {
        var guided = it === st.guide;
        if (!guided && (!fresh || fresh.kinds.indexOf(it.kind) < 0)) return;
        var x = it.x - cam; if (x + it.w < -60 || x > W + 60) return;
        var ft0 = (now - (guided ? st.guideAt : fresh.t0)) / 1000;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.18 + 0.12 * Math.sin(ft0 * 4);
        ctx.drawImage(it.cv, x, it.base - it.h);
        for (var k = 0; k < 9; k++) {
          var a = ft0 * 0.9 + k * 0.7, px = x + it.w * (0.12 + 0.76 * ((Math.sin(a * 1.7 + k) + 1) / 2)), py = it.base - it.h * (0.15 + 0.8 * ((Math.cos(a * 1.3 + k * 2) + 1) / 2));
          var r = 3 + 3 * ((Math.sin(a * 5 + k) + 1) / 2);
          ctx.globalAlpha = 0.55 + 0.45 * Math.sin(a * 6 + k);
          ctx.fillStyle = '#ffe9a8';
          ctx.beginPath(); ctx.moveTo(px, py - r * 2.2); ctx.lineTo(px + r * 0.5, py - r * 0.5); ctx.lineTo(px + r * 2.2, py); ctx.lineTo(px + r * 0.5, py + r * 0.5);
          ctx.lineTo(px, py + r * 2.2); ctx.lineTo(px - r * 0.5, py + r * 0.5); ctx.lineTo(px - r * 2.2, py); ctx.lineTo(px - r * 0.5, py - r * 0.5); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      });
      st.dirty = true;
    }
    // 거리 사람 이름표 (마우스를 올렸을 때)
    var hf = st.hover;
    if (hf && hf.spec) {
      var ft = hf.tag || (hf.tag = plaqueCanvas(hf.name + ' — 말 걸기', true));
      ctx.drawImage(ft, Math.round(hf.x - cam - ft.width / 2), Math.round(hf.y - hf.spec.h * hf.sc * (hf.animal ? 1.25 : 1.12) - ft.height));
    }
    // 볼거리 이름표 (건물처럼 늘 — 마우스를 올리거나 앞에 서면 「살펴보기」)
    st.marks.forEach(function (m) {
      if (!m.name) return;
      var x = m.x - cam * MARK_PX;
      if (x + m.cv.width < -60 || x > W + 60) return;
      var on = st.hover === m || st.near === m;
      var tg = on ? (m.tagOn || (m.tagOn = plaqueCanvas(m.name + ' — 살펴보기', true))) : (m.tag || (m.tag = plaqueCanvas(m.name, false)));
      ctx.drawImage(tg, Math.round(x + m.cv.width / 2 - tg.width / 2), Math.max(58, Math.round(m.y - m.cv.height + (m.foot || 0) + (m.pull || 0) - 10 - tg.height)));
    });
    // 문 앞에 서 있으면: ↑ 들어가기
    // 대화·창이 떠 있는 동안에는 감춘다 (이야기 프롤로그에서 「↑ 항구 들어가기」가 선 사람 발치에 걸려 있었다)
    if (st.near && !st.hero.entering && st.hero.to == null && !st.hidden && !(G.UI.busy && G.UI.busy())) enterPrompt(ctx, st.hero.x - cam, GROUND + 34 - HERO_H - 18, st.near);
    // 좌우로 더 갈 수 있다는 표시
    edge(ctx, cam > 6, true);
    edge(ctx, cam < st.streetW - W - 6, false);
    st.drawnHover = st.hover; st.drawnFocus = st.focus;
  }

  var promptFont = null;
  function enterPrompt(ctx, x, y, it) {
    var txt = '↑ ' + (it.label || it.name || '') + (it.kind ? ' 들어가기' : ' 살펴보기');
    if (it.kind) {
      var status = G.CityWork.business(it.kind);
      if (!status.open) txt = (it.label || it.name) + ' · 문 닫음 · ' + status.hours;
      else if (status.night) txt = '↑ ' + (it.label || it.name) + ' 야시장 들어가기';
    }
    ctx.save();
    ctx.font = promptFont || (promptFont = '700 20px ' + getComputedStyle(document.body).fontFamily);
    var w = ctx.measureText(txt).width + 26, h = 34;
    ctx.translate(Math.round(U.clamp(x - w / 2, 4, W - w - 4)), Math.round(y - h));
    ctx.fillStyle = 'rgba(28,18,8,.78)'; roundRect(ctx, 0, 0, w, h, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(227,198,141,.85)'; ctx.lineWidth = 1.5; roundRect(ctx, 0, 0, w, h, 8); ctx.stroke();
    ctx.fillStyle = '#f2e7cc'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 13, h / 2 + 1);
    ctx.restore();
  }
  function drawHero(ctx, cam) {
    var motion = st.heroMotion || {}, atlas = null, kind = '';
    var cfg = heroMotionConfig(), loopSet = cfg.loops || {};
    if (st.hero.entering && motion.back) { atlas = motion.back; kind = 'back'; }
    else if (st.hero.gesture && motion.idle) { atlas = motion.idle; kind = 'gesture'; }
    else if (st.hero.running && !st.hero.entering && hasHeroGait('run')) { atlas = loopSet.run && motion.stride_run || motion.run; kind = 'run'; }
    else if (st.hero.walking && loopSet.walk && motion.stride_walk) { atlas = motion.stride_walk; kind = 'walk'; }
    else if (motion.walk) { atlas = motion.walk; kind = 'walk'; }
    var run = !atlas && st.hero.running && st.runFrames.length && !st.hero.entering;
    var fr = run ? st.runFrames : st.heroFrames;
    if (atlas) {
      var loop = loopSet[kind];
      if (!loop || atlas !== motion['stride_' + kind]) loop = null;
      var count = loop ? loop.count : MOTION_FRAMES, ai;
      if (kind === 'back') ai = Math.min(count - 1, Math.floor(st.hero.enterT * count));
      else if (kind === 'gesture') ai = heroGestureFrame();
      else ai = st.hero.walking || st.hero.running ? heroGaitFrame(kind, count, false, loop) : heroIdleFrame();
      var cols = loop ? loop.cols : kind === 'gesture' ? G.FX.townHeroGestures.cols : MOTION_COLS;
      var rows = loop ? loop.rows : kind === 'gesture' ? G.FX.townHeroGestures.rows : MOTION_ROWS;
      var aw = (atlas.naturalWidth || atlas.width) / cols, ah = (atlas.naturalHeight || atlas.height) / rows;
      // 원본 칸 안의 발밑과 몸통 중심을 맞춘다. 좌우 반전 전의 원본 픽셀 단위다.
      var key = loop ? 'stride_' + kind : kind === 'gesture' ? 'idle' : kind;
      var align = cfg.align && cfg.align[key];
      var xy = align && align.w === aw && align.h === ah && align.xy.length >= 2 * (ai + 1) ? align.xy : null;
      var dx = xy ? xy[ai * 2] : 0, dy = xy ? xy[ai * 2 + 1] : 0;
      var enterFx = townHeroEnterFx(), enterEase = smooth01(st.hero.enterT);
      var h = HERO_H * (loop ? ah / (loop.baseHeight || 300) : kind === 'gesture' ? ah / G.FX.townHeroGestures.baseHeight : kind === 'back' ? 1 - (1 - enterFx.scale) * enterEase : 1), w = aw * h / ah;
      var rise = st.hero.enterRise != null ? st.hero.enterRise : enterFx.rise;
      var x = st.hero.x - cam, y = GROUND + 34 - (kind === 'back' ? rise * enterEase : 0);
      ctx.save();
      ctx.globalAlpha = st.hero.fade;
      var gait = xy || kind === 'back' || kind === 'gesture' || (loop && loop.fixedScale) ? { squash: 1, lift: 0 } : heroGaitPose(kind);
      var timing = loop || (xy && kind === 'run' && loopSet.run);
      var shadowLift = timing && timing.fixedScale && timing.lift ? timing.lift[Math.floor(ai * timing.count / count)] * HERO_H / (timing.baseHeight || 300) : gait.lift;
      var shadowW = (kind === 'back' ? h : HERO_H) * G.FX.heroGait.shadowRadius;
      A.drawGroundShadow(ctx, x, GROUND + 32, shadowW, G.FX.streetShadow.heroDepth, G.FX.streetShadow.hero, shadowLift + GROUND + 34 - y);
      ctx.translate(x, y - gait.lift);
      ctx.scale(st.hero.dir < 0 ? -1 : 1, heroIdleBreath() * gait.squash);
      ctx.drawImage(atlas, (ai % cols) * aw, Math.floor(ai / cols) * ah, aw, ah, (dx - aw / 2) * w / aw, (dy - ah) * h / ah, w, h);
      ctx.restore();
      return;
    }
    if (!fr.length || st.hero.fade <= 0.01) return;
    var fallbackKind = run ? 'run' : 'walk';
    var i = st.hero.walking || st.hero.running ? heroGaitFrame(fallbackKind, fr.length, true) : 0;
    var img = fr[i];
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    var h = HERO_H, w = iw * h / ih;
    // 낱장 여덟 장도 보폭 시트와 같은 그림이다. 일부만 도착했을 때는 번호를 추정하지 않는다.
    var single = cfg.align && cfg.align['stride_' + fallbackKind], cycle = loopSet[fallbackKind];
    var paired = single && cycle && cycle.count === fr.length && single.w === iw && single.h === ih;
    var shiftX = paired ? single.xy[i * 2] * w / iw : 0, shiftY = paired ? single.xy[i * 2 + 1] * h / ih : 0;
    var lift = paired && cycle.lift ? cycle.lift[i] * h / ih : 0;
    var x = st.hero.x - cam, y = GROUND + 34;
    ctx.save();
    ctx.globalAlpha = st.hero.fade;
    A.drawGroundShadow(ctx, x, y - 2, HERO_H * G.FX.heroGait.shadowRadius, G.FX.streetShadow.heroDepth, G.FX.streetShadow.hero, lift);
    ctx.translate(x, y);
    ctx.scale(st.hero.dir < 0 ? -1 : 1, heroIdleBreath());
    ctx.drawImage(img, shiftX - w / 2, shiftY - h, w, h);
    ctx.restore();
  }
  function smooth01(x) {
    x = U.clamp(x, 0, 1);
    return x * x * (3 - 2 * x);
  }
  function heroMotionConfig() { return (G.HERO_MOTION || {})[I.heroMotionLook()] || {}; }
  function heroGaitFx(kind) { return G.FX.heroGait[kind]; }
  /** 장면 시간 대신 실제로 이동한 거리로만 보행 자세를 넘긴다. */
  function advanceHeroGait(hero, distance, dt) {
    if (!distance || !dt || hero.entering) return;
    var kind = hero.running ? 'run' : 'walk', cfg = heroMotionConfig(), loops = cfg.loops || {};
    if (hero.gaitPhase == null) {
      hero.gaitPhase = heroIdleFrame() / MOTION_FRAMES;
      if (loops.walk && loops.walk.pose) {
        var start = cfg.walkStart || 0;
        var standing = loops.walk.fixedScale ? 0.25 : Math.max(0, heroIdleFrame() - start) / (MOTION_FRAMES - start) * loops.walk.cycles;
        hero.gaitPhase = gaitTimeAtPose(loops.walk, standing);
      }
    }
    // 걷기와 달리기의 시간 배분이 달라도 같은 쪽 발의 접지 진행도를 이어받는다.
    if (hero.gaitKind && hero.gaitKind !== kind && loops[hero.gaitKind] && loops[kind]) {
      hero.gaitPhase = gaitTimeAtPose(loops[kind], gaitPoseAtTime(loops[hero.gaitKind], hero.gaitPhase));
    }
    hero.gaitKind = kind;
    var fx = heroGaitFx(kind);
    // 두 주기짜리 기존 시트도 끝까지 재생하고, 걷기와 뛰기 사이에 같은 쪽 발을 이어받는다.
    hero.gaitPhase = (hero.gaitPhase + Math.min(distance / fx.stride, dt * fx.maxCycles)) % 2;
  }
  function gaitTimeFrame(loop, u) {
    var lo = 0, hi = loop.count;
    while (lo + 1 < hi) {
      var mid = (lo + hi) >> 1;
      if (loop.times[mid] <= u) lo = mid; else hi = mid;
    }
    return lo;
  }
  function gaitPoseAtTime(loop, phase) {
    if (!loop.pose) return phase;
    var u = (phase / loop.cycles) % 1, i = gaitTimeFrame(loop, u);
    var mix = (u - loop.times[i]) / (loop.times[i + 1] - loop.times[i]);
    return Math.floor(phase / loop.cycles) * loop.cycles + loop.pose[i] + (loop.pose[i + 1] - loop.pose[i]) * mix;
  }
  function gaitTimeAtPose(loop, pose) {
    if (!loop.pose) return pose;
    var local = pose % loop.cycles, lo = 0, hi = loop.count;
    while (lo + 1 < hi) {
      var mid = (lo + hi) >> 1;
      if (loop.pose[mid] <= local) lo = mid; else hi = mid;
    }
    var mix = (local - loop.pose[lo]) / (loop.pose[lo + 1] - loop.pose[lo]);
    return (Math.floor(pose / loop.cycles) * loop.cycles + (loop.times[lo] + (loop.times[lo + 1] - loop.times[lo]) * mix) * loop.cycles) % 2;
  }
  function heroGaitFrame(kind, count, legacy, loop) {
    var cfg = heroMotionConfig(), cycles = legacy ? 1 : (cfg[kind + 'Cycles'] || (kind === 'run' ? 2 : 1));
    if (loop) {
      var u = ((st.hero.gaitPhase || 0) / loop.cycles) % 1;
      // 발 디딤 순서의 시간표를 따르고 마지막→첫 칸도 같은 박자로 넘긴다.
      return gaitTimeFrame(loop, u);
    }
    var phase = (st.hero.gaitPhase || 0) / cycles;
    var start = legacy ? 0 : (cfg[kind + 'Start'] || 0);
    return start + Math.floor((phase % 1) * (count - start)) % (count - start);
  }
  /** 접지→내려앉기→발 교차→밀어 올리기. 걷기는 발밑을 유지하고 달리기는 밀어낸 뒤에만 뜬다. */
  function heroGaitPose(kind) {
    if (!st.hero.walking && !st.hero.running) return { squash: 1, lift: 0 };
    var phase = st.hero.gaitPhase || 0, loop = heroMotionConfig().loops;
    loop = loop && loop[kind];
    if (loop && st.heroMotion['stride_' + kind] && loop.pose) {
      phase = gaitPoseAtTime(loop, phase);
    }
    var fx = heroGaitFx(kind), p = (phase * 2) % 1, contact = G.FX.heroGait.supportEnd;
    var down = Math.sin(Math.PI * U.clamp(p / contact, 0, 1));
    var up = Math.sin(Math.PI * U.clamp((p - contact) / (1 - contact), 0, 1));
    return { squash: 1 - down * fx.down / HERO_H + (kind === 'walk' ? up * fx.rise / HERO_H : 0),
      lift: kind === 'run' ? up * fx.rise : 0 };
  }
  /** 서 있을 때 보여 줄 걷기 칸 — 두 발을 모은 칸 (js/data/heromotion.js · tools/player_motion_cycles.py). 예전엔 첫 칸이라 다리를 벌린 채 섰다 */
  function heroIdleFrame() { return heroMotionConfig().idle || 0; }
  function startHeroGesture(kind, target) {
    var hero = st.hero, fx = G.FX.townHeroGestures;
    var action = hero.gesture = { kind: kind, row: ['look', 'greet', 'stretch'].indexOf(kind),
      t: 0, seconds: fx.seconds[kind], target: target || null };
    if (target) {
      hero.dir = target.x < hero.x ? -1 : 1;
      hero.greeted = (hero.greeted || []).filter(function (r) { return r.npc !== target; });
      hero.greeted.push({ npc: target, until: st.t + fx.greetCooldown, near: true });
    }
    st.dirty = true;
    return action;
  }
  function finishHeroGesture() {
    if (!st || !st.hero.gesture) return;
    var hero = st.hero, gap = G.FX.townHeroGestures.interval;
    hero.gesture = null;
    hero.nextGestureAt = st.t + gap[0] + Math.random() * (gap[1] - gap[0]);
    st.dirty = true;
  }
  function updateHeroGestures(dt, idle, busy) {
    var hero = st.hero, fx = G.FX.townHeroGestures;
    if (!st.heroMotion.idle) return false;
    if (!idle || busy || st.keys.left || st.keys.right) {
      var cancelled = !!hero.gesture;
      finishHeroGesture();
      hero.nextGestureAt = st.t + fx.firstDelay;
      hero.greetCandidate = null; hero.greetDwell = 0;
      return cancelled;
    }
    (hero.greeted || []).forEach(function (r) {
      if (Math.abs(r.npc.x - hero.x) > fx.greetExit) r.near = false;
    });
    if (hero.gesture) {
      var action = hero.gesture;
      if (action.target && Math.abs(action.target.x - hero.x) > fx.greetExit) { finishHeroGesture(); return true; }
      var before = heroGestureFrame();
      action.t += dt;
      if (action.t >= action.seconds) { finishHeroGesture(); return true; }
      return before !== heroGestureFrame();
    }
    var target = null, distance = fx.greetRange;
    (st.folks || []).forEach(function (f) {
      // 멈춘 제독 곁을 지나가는 성인 이성에게만 인사한다. 대화에는 인사를 끼우지 않는다.
      var sex = f.spec && f.spec.sex;
      if (f.animal || !f.spec || f.spec.child || (sex !== 'm' && sex !== 'f') || sex === G.R.heroSex() ||
          f.state !== 'walk' || !(f.v > 0) || Math.abs(f.y - (GROUND + 34)) > fx.greetDepth) return;
      var record = (hero.greeted || []).filter(function (r) { return r.npc === f; })[0];
      if (record && (record.near || record.until > st.t)) return;
      var dx = Math.abs(f.x - hero.x);
      if (dx < distance) { target = f; distance = dx; }
    });
    if (target !== hero.greetCandidate) { hero.greetCandidate = target; hero.greetDwell = 0; }
    if (target) {
      hero.greetDwell = (hero.greetDwell || 0) + dt;
      if (hero.greetDwell >= fx.greetDwell) { startHeroGesture('greet', target); return true; }
    }
    if (hero.nextGestureAt == null) hero.nextGestureAt = st.t + fx.firstDelay;
    if (st.t >= hero.nextGestureAt) {
      var turn = hero.restTurn || 0;
      hero.restTurn = turn + 1;
      startHeroGesture(turn % 2 ? 'stretch' : 'look');
      return true;
    }
    return false;
  }
  function heroGestureFrame() {
    var action = st.hero.gesture, fx = G.FX.townHeroGestures, phase = action.t / action.seconds;
    for (var i = fx.keyTimes.length - 1; i > 0; --i) {
      if (phase >= fx.keyTimes[i]) return action.row * fx.frames + i;
    }
    return action.row * fx.frames;
  }
  function townHeroIdleFx() { return (G.FX && G.FX.townHeroIdle) || { fps: 12, sec: 2.4, scaleY: 0.004 }; }
  /** 발밑 피벗은 그대로 두고 머리만 1픽셀 안팎으로 오르내리는 숨결. 걷기·달리기·입장 중에는 적용하지 않는다. */
  function heroIdleBreath() {
    if (st.hero.walking || st.hero.running || st.hero.entering || st.hero.to != null || st.hero.gesture) return 1;
    var fx = townHeroIdleFx();
    return 1 + Math.sin((st.hero.idleT || 0) * Math.PI * 2 / fx.sec) * fx.scaleY;
  }
  function townHeroEnterFx() {
    return (G.FX && G.FX.townHeroEnter) || { sec: 0.58, rise: 96, scale: 0.62, fadeAt: 0.56 };
  }
  function plaqueCanvas(text, on) {
    var m = A.canvas(8, 8).getContext('2d');
    m.font = '600 21px "Nanum Myeongjo", serif';
    var pw = Math.ceil(m.measureText(text).width) + 30, ph = 34;
    var cv = A.canvas(pw + 4, ph + 4), ctx = cv.getContext('2d');
    ctx.font = '600 21px "Nanum Myeongjo", serif';
    ctx.globalAlpha = on ? 1 : 0.86;
    roundRect(ctx, 2, 2, pw, ph, 5);
    ctx.fillStyle = on ? '#f6ecd2' : '#e8dcbe';
    ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = on ? '#c8a35a' : '#9a7a44'; ctx.stroke();
    ctx.fillStyle = '#2a1d12'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 2 + pw / 2, 2 + ph / 2 + 1);
    return cv;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function edge(ctx, show, left) {
    if (!show) return;
    ctx.save();
    var x = left ? 0 : W - 90;
    var g = ctx.createLinearGradient(x, 0, x + (left ? 90 : -90) + (left ? 0 : 90), 0);
    g.addColorStop(left ? 0 : 1, 'rgba(20,12,6,.30)'); g.addColorStop(left ? 1 : 0, 'rgba(20,12,6,0)');
    ctx.fillStyle = g; ctx.fillRect(x, 0, 90, H);
    ctx.globalAlpha = 0.62;
    ctx.strokeStyle = '#f0e0bc'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    var cx = left ? 34 : W - 34, cy = H / 2, d = left ? -1 : 1;
    ctx.beginPath(); ctx.moveTo(cx - 9 * d, cy - 16); ctx.lineTo(cx + 9 * d, cy); ctx.lineTo(cx - 9 * d, cy + 16); ctx.stroke();
    ctx.restore();
  }
})(window.G = window.G || {});
