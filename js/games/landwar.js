/* 육상전 — 탐험대를 부대로 나누어 싸운다. 2026-10-23 크게 고침 — 자료는 js/data/landwarunits.js
   ■ 전장: 양쪽 모두 앞줄·가운데줄·뒷줄 세 줄, 줄마다 세 칸(위·가운데·아래). 근접 부대는 맨 앞줄끼리(옆 칸까지) 싸우고, 기병은 앞줄에서 뒷줄까지 파고들며,
     총·활은 두 줄 안, 포는 어디든 닿는다. 앞줄이 무너지면 다음 줄이 앞줄이 된다. 칸마다 언덕·숲·개울이 놓이고, 비·안개·더위가 싸움을 바꾼다
   ■ 병종 상성(가위바위보): 창병 > 기병 > 활·총·포 > 걷는 보병 … (G.LANDWAR.VS). 부대를 고르면 적 부대 위에 유리 ▲ · 불리 ▼ 가 뜬다
   ■ 차례: 부대마다 명령(공격·돌격·방어·전진·후퇴·대기)과 목표를 고르고 「진행」. 「모두 공격」「모두 방어」로 한 번에 할 수도 있고 「자동」도 있다.
     제독은 차례마다 특수 작전 하나(기습·함정·저격·작렬탄·일제 사격·함성)를 함께 쓸 수 있다 — 쓰고 나면 몇 차례 기다려야 다시 쓴다
   ■ 적의 다음 행동을 미리 보여 준다(돌격 → 총병 등). 적은 종류마다 성격이 다르다 — 원주민: 숲에서 매복·측면 · 도적: 약한 부대에 몰려들고 불리하면 달아난다 ·
     짐승: 우두머리가 울부짖으면 한꺼번에 돌진 · 수비대: 처음엔 진을 지키며 포격하다가 돌격
   ■ 땅마다 이름난 적 부대 (재규어 전사·예니체리·전투 코끼리·사무라이·신기전 …) · 동료 항해사를 부대 지휘관으로 (고유 솜씨, 일기토)
   ■ 싸움 전: 정찰(적 편성을 미리 본다) · 진형(횡대·종심·매복 대기) · 탐험 장비(화승총·창·흉갑 — js/systems/landkit.js) · 원주민과는 통역으로 말로 달래 보기
   ■ 싸우는 중: 판마다 한 번쯤 사건 (원군·적의 원군·소나기·안개·화약 부족·짐승 난입)
   ■ 끝: 결과 판 — 전리품·노획한 말·화승총·포로 (몸값을 받거나 풀어 준다 — 풀어 주면 그 땅 원주민이 반긴다)
   - 적 우두머리를 쓰러뜨리면 남은 적이 항복해 이긴다. 제독대가 무너지거나 대원이 2할 밑으로 줄면 진다 · 쓰러진 대원 일부는 의학 솜씨만큼 살아 돌아온다
   G.Games.landWar({ enemy: {name, kind: native|bandit|beast|garrison, n, leader, portrait(일기토 적장 얼굴 — 없으면 그 땅의 사람)}, party, terr, guns, flee, hold, halt, noHurt, fastEnd, skip })
     → {res: win|lose|flee|truce|skip, dead, back, left, leaderDown, held, spoils: {gold, horses, muskets, prisoners, ransom, freed}}
   - skip: 건너뛰기 확인 함수(비동기) — true를 돌려주면 보상·손실 없이 닫는다. 튜토리얼에서만 넘긴다.
   - hold: 「퇴각 판」 — 적의 차례를 hold번 버티면(제독대가 살아 있으면) 빠져나가 이긴다 (아즈텍의 슬픈 밤 — js/systems/aztec.js)
   - halt: {turn, banner, text, after} — 그 차례가 끝났을 때 아직 승부가 나지 않았으면 누군가 끼어들어 싸움이 멈춘다 (res 'truce') — 포카혼타스의 중재 (js/systems/pocahontas.js)
   ■ 2026-12-10 부대장 · 특기 · 전술 (자료: js/data/landwarskills.js · 조정값 G.BALANCE.landwar.units·gauge·cmdSt·tac)
     - 부대는 제독대 + 최대 6 — 부대마다 부하 한 명을 부대장으로 세운다(편성 때 「부대 ±」 · 「부대장 자동」, 지난 판의 부대장을 기억 S().landCmdr)
     - 부대장 능력치 → 병종 힘(cmdStat): 보병·기병 무력·체력 / 총병·포병 지력·무력 / 용기병 무력·지력 / 받는 피해 체력·매력
     - 특기 게이지(u.g): 차례마다 +1 · 적 부대가 퇴각하면 모든 부대장 +1 · 지력 80↑ 한 칸 찬 채 시작 — 값만큼 차면 쓴다(부대 창 「특기」 · 아래 특기 줄 · 「자동」은 알아서)
       펼치는 특기(응원·방패·치유·봉쇄·묶기·일사불란 …)는 우리 차례 처음에, 치는 특기(천리행·마상돌격 …)는 그 부대 차례에 (useSkill)
     - 공격 순서: 명령을 내린 순서대로 친다(부대 옆 번호) — 명령하지 않은 부대는 앞줄부터
     - 전술(orderTac · tacAtk · tacDef): 파이크 앤 샷 · 일제 사격 · 말과 천둥 · 적장 생포 · 카라콜(순서) / 장창 방진 · 테르시오 · 방책 사격 · 삼수병 · 원앙진 · 마차 요새 · 팔기 포위 · 산병 전술(편성) · 용기병(병종)
     - 적장도 특기 게이지가 있다(FOE) — 사자후(silence)를 맞으면 이번·다음 차례 적의 특기·특수 능력이 막힌다 */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R, I = G.Img;
  G.Games = G.Games || {};
  var W = 1000, H = 440, UNIT_PICK_RADIUS = 64;
  var LX = [410, 280, 150], LY = [140, 262, 384];   // 우리 편 줄(앞·가운데·뒤)의 x · 칸(위·가운데·아래)의 y — 적은 좌우를 뒤집는다
  var TYPES = {
    inf: { name: '보병', pow: 1.0, cls: 'pike', sk: 'sword' },
    cav: { name: '기병', up: '중장기병', pow: 1.45, cls: 'cav', sk: 'sword' },
    gun: { name: '총병', up: '머스킷총병', pow: 0.8, cls: 'missile', sk: 'shoot' },
    art: { name: '포병', up: '캐논포병', pow: 0.5, cls: 'art', sk: 'gun' },
    drg: { name: '용기병', up: '정예 용기병', pow: 0.85, cls: 'missile', sk: 'shoot', ride: true },   // 말을 타고 움직이고 내려서 쏜다 (2026-12-10)
    adm: { name: '제독대', up: '무적 제독대', pow: 1.35, cls: 'blade' }
  };
  G.LANDWAR_TYPES = TYPES;
  // 적: 부대 [이름, 병종, 힘, 그림], 우두머리 [이름, 힘]
  var FOES = {
    native: { units: [['전사', 'blade', 1.1, 'spear'], ['궁수', 'missile', 0.8, 'bow']], mix: [0, 0, 1], leader: ['족장', 1.6], col: ['#8a4a2a', '#c89060'] },
    bandit: { units: [['도적', 'blade', 1.15, 'blade'], ['총잡이', 'missile', 0.9, 'musket']], mix: [0, 0, 1], leader: ['두목', 1.7], col: ['#5a1e1a', '#3a3030'] },
    beast: { units: [['짐승 떼', 'beast', 1.35, 'beast']], mix: [0], leader: ['우두머리 짐승', 2.0], col: ['#5a4a3a', '#7a6a58'] },
    garrison: { units: [['창병', 'pike', 1.15, 'pike'], ['총병', 'missile', 0.95, 'musket'], ['포대', 'art', 0.5, 'cannon']], mix: [0, 1, 0, 1, 2], leader: ['수비대장', 1.7], col: ['#6a6a78', '#8a2a24'] }
  };
  var TERR_AMBUSH = { forest: 0.8, jungle: 0.85, mountain: 0.7, grass: 0.45, steppe: 0.4, desert: 0.3, snow: 0.35, tundra: 0.4, ice: 0.25 };
  var TERR_TRAP = { forest: 0.65, jungle: 0.7, mountain: 0.6, grass: 0.5, steppe: 0.45, desert: 0.4, snow: 0.55, tundra: 0.5, ice: 0.4 };
  var TERR_BG = { grass: ['#6f8a4a', '#51683a'], steppe: ['#a09a5a', '#7a7440'], desert: ['#d8b878', '#b89458'], forest: ['#46643a', '#2e4a2a'], jungle: ['#3a5a30', '#223a1e'],
    mountain: ['#8a8474', '#666050'], snow: ['#e8ecf0', '#c4ccd6'], tundra: ['#a8a888', '#84846a'], ice: ['#dfeaf2', '#b8ccdc'] };
  var TERR_NAME = { grass: '들판', steppe: '초원', desert: '사막', forest: '숲', jungle: '밀림', mountain: '산', snow: '눈밭', tundra: '툰드라', ice: '얼음 땅' };
  // 칸마다 놓이는 지형 — [위, 가운데, 아래] 가운데서 고른다 (hill: 언덕 · woods: 숲 · stream: 개울)
  var TERR_FEAT = { grass: ['hill', 'stream', null], steppe: ['hill', null, null], desert: ['hill', null, null], forest: ['woods', 'woods', null], jungle: ['woods', 'woods', 'stream'],
    mountain: ['hill', 'hill', 'woods'], snow: ['woods', null, null], tundra: ['stream', null, null], ice: [null, null, null] };
  var FEAT_NAME = { hill: '언덕', woods: '숲', stream: '개울' };
  var ACT = {
    attack: { name: '공격', icon: '⚔' }, shoot: { name: '사격', icon: '➶' }, bombard: { name: '포격', icon: '✸' }, charge: { name: '돌격', icon: '»' },
    guard: { name: '방어', icon: '◈' }, adv: { name: '전진', icon: '▶' }, back: { name: '후퇴', icon: '◀' }, wait: { name: '대기', icon: '·' },
    volley: { name: '일제 사격', icon: '➶' }, roar: { name: '울부짖음', icon: '!' }, flee: { name: '달아날 채비', icon: '…' }, duel: { name: '일기토를 청함', icon: '⚔' },
    haka: { name: '하카', icon: '!' }, ambush: { name: '매복 사격', icon: '➶' }, stun: { name: '발이 묶임', icon: '×' },
    fsk: { name: '특기', icon: '★' }, skill: { name: '특기', icon: '★' }
  };

  // 말풍선 — 싸움의 맛을 살리는 짧은 외침 (2026-10-23 연출)
  var SHOUT = {
    charge: ['돌격하라!', '앞으로!', '밀어붙여라!', '한꺼번에 쳐라!'], attack: ['베어라!', '쳐라!', '물러서지 마라!'], guard: ['버텨라!', '방패를 세워라!', '자리를 지켜라!'],
    shoot: ['쏴라!', '겨눠… 쏴!', '한 놈도 놓치지 마라!'], cheer: ['와아아!', '이겼다!', '제독 만세!'], flee: ['도망쳐라!', '살려 줘!', '물러나라!'],
    native: ['우와아아!', '아이야이야!', '조상의 이름으로!'], bandit: ['죽여라!', '몽땅 털어라!', '덤벼 봐라!'], beast: ['크르릉…', '캬아악!', '우우우…'], garrison: ['진을 지켜라!', '쏴라!', '한 걸음도 물러서지 마라!']
  };
  // 이름난 동료가 처음 싸움에 나설 때 외치는 말 — 없으면 「나를 따르라!」
  var CMDR_CRY = { guan_yu: '관운장이 여기 있다!', zhang_fei: '연인 장익덕이 여기 있다!', liu_bei: '백성을 지켜라!', zhuge_liang: '계책대로 움직여라.', d_artagnan: '하나는 모두를 위하여!',
    athos: '총사들이여, 검을!', porthos: '으하하, 덤벼라!', aramis: '침착하게 겨눠라.', drake: '엘 드라케가 간다!', barbarossa: '붉은 수염을 보아라!', joan_of_arc: '주님의 이름으로, 앞으로!',
    bokuden: '한 칼에 끝낸다.', don_quixote: '거인들이여, 각오하라!', sancho_panza: '나리, 저건 그냥 양 떼인데요!', marina: '물러서지 마세요!', tupac: '산이 우리 편이다!',
    kisk: '은동고를 위하여!', leonardo: '포각을 조금만 더…', peter_pan: '꼬끼오~!', pinocchio: '이번엔 진짜예요!', chaska: '바람이여, 불어라!', ahmad: '사막의 바람처럼!' };
  var OP_ICON = { ambush: '✦', trap: '⩚', snipe: '◎', shells: '✸', volley: '➶', cry: '⚑', roar: '‼' };
  function ART() { return G.LANDWAR_ART || null; }
  function S() { return G.Game.state; }
  function BL() { return (G.BALANCE && G.BALANCE.landwar) || {}; }
  function LD() { return G.LANDWAR || { VS: {}, SPECIAL: {}, MATE_SKILL: {}, EVENTS: [], ABILITY: {}, CLS_NAME: {} }; }
  /** 육상전은 선실 자리와 무관하게 제독과 모든 동료 가운데 가장 높은 솜씨를 쓴다. */
  function sk(id) { return R.skillRead ? R.skillRead(id) : R.skill(id); }
  function mountInfo() {
    var l = S().loc || {}, mt = l.mount || { id: 'walk', n: 0 }, id = mt.id, n = mt.n || 0;
    var ride = id === 'horse' || id === 'camel' ? n : id === 'elephant' ? n * 6 : 0;
    var pack = ['wagon', 'donkey', 'llama', 'yak', 'porter', 'camel', 'elephant'].indexOf(id) >= 0 && n > 0;
    return { id: id, ride: ride, pack: pack, name: id === 'elephant' ? '코끼리' : id === 'camel' ? '낙타' : '말' };
  }
  function upgraded(type) {
    if (type === 'adm') return sk('sword') >= 3 && sk('shoot') >= 3 && sk('gun') >= 3;
    var t = TYPES[type]; return !!(t.up && t.sk && sk(t.sk) >= 3);
  }
  function unitName(u) {
    if (u.side === 'en') return u.name;
    if (u.ally) return u.name || '사냥꾼';
    var t = TYPES[u.type]; return u.type === 'cav' && u.ride === '코끼리' ? (u.up ? '중장 코끼리대' : '코끼리대') : u.type === 'cav' && u.ride === '낙타' ? (u.up ? '중장 낙타 기병' : '낙타 기병') : (u.up && t.up ? t.up : t.name);
  }
  function clsOf(u) { return u.side === 'me' ? TYPES[u.type].cls : u.cls; }
  function reachOf(u) { var c = clsOf(u); return c === 'cav' ? 'cav' : c === 'missile' || c === 'horsearcher' ? 'shot' : c === 'art' ? 'art' : 'melee'; }
  function vsK(a, d) { var t = LD().VS[clsOf(a)]; return (t && t[clsOf(d)]) || 1; }
  function abil(u) { return !u.silenced && u.special && u.special.ability; }   // silenced: 사자후 같은 봉쇄 특기를 맞은 적 (2026-12-10)

  /** 우리 편 편성: 제독대 + 부대 (인원을 고르게 나눈다) */
  function formMine(P, guns) {
    var adm = Math.max(1, Math.min(12, Math.round(P * 0.12))), rest = Math.max(0, P - adm);
    var k = U.clamp(Math.floor(rest / 5), rest >= 3 ? 1 : 0, BL().units || 6), out = [];
    for (var i = 0; i < k; i++) {
      var n = Math.floor(rest / k) + (i < rest % k ? 1 : 0);
      out.push({ side: 'me', type: i % 2 ? 'gun' : 'inf', n: n, n0: n });
    }
    var mi = mountInfo(), cap = mi.ride;
    out.forEach(function (u) { if (u.type === 'inf' && cap >= u.n) { u.type = 'cav'; cap -= u.n; } });
    if (guns && out.length >= 2) out[out.length - 1].type = 'art';
    out.push({ side: 'me', type: 'adm', n: adm, n0: adm, leader: true });
    return out;
  }
  function allowed(units, u, type, guns) {
    if (u.type === 'adm') return type === 'adm';
    if (type === 'adm') return false;
    if (type === 'cav' || type === 'drg') {   // 기병·용기병은 탈것 수를 나눠 쓴다 — 용기병은 말·낙타만 (코끼리에서 내려 쏘지는 않는다)
      var mi = mountInfo(), used = 0; if (type === 'drg' && mi.id === 'elephant') return false;
      units.forEach(function (o) { if (o !== u && (o.type === 'cav' || o.type === 'drg')) used += o.n; }); return mi.ride - used >= u.n;
    }
    if (type === 'art') return guns && !units.some(function (o) { return o !== u && o.type === 'art'; });
    return true;
  }
  function formFoe(e, regKey) {
    // 새끼를 지키는 거대한 짐승 (js/systems/creatures.js G.Guardian): 혼자 나서는 우두머리 하나 — 힘(pow)이 크고 머릿수(n)가 체력이다
    if (e.giant) return [{ side: 'en', name: e.giant.name || e.leader || e.name, cls: 'beast', pow: e.giant.pow || 6, look: 'beast', n: Math.max(4, e.n), n0: Math.max(4, e.n), leader: true, giant: e.giant }];
    var F = FOES[e.kind] || FOES.bandit, n = Math.max(3, e.n), lead = Math.max(3, Math.round(n * 0.15)), rest = Math.max(2, n - lead);
    var k = U.clamp(Math.round(rest / 10), 2, 5), out = [];
    for (var i = 0; i < k; i++) {
      var m = Math.floor(rest / k) + (i < rest % k ? 1 : 0), ut = F.units[F.mix[i % F.mix.length]] || F.units[0];
      if (ut[3] === 'cannon' && n < 60) ut = F.units[0];
      out.push({ side: 'en', name: ut[0], cls: ut[1], pow: ut[2], look: ut[3], n: m, n0: m });
    }
    // 그 땅의 이름난 병사: 원주민·수비대와의 싸움에서 적이 20명을 넘으면 한 부대가 바뀐다
    var SP = regKey && LD().SPECIAL[regKey];
    if (SP && !e.noSpecial && (e.kind === 'native' || e.kind === 'garrison') && n >= 20 && out.length) {
      var idx = SP.cls === 'missile' || SP.cls === 'horsearcher' ? out.map(function (u) { return u.cls; }).lastIndexOf('missile') : 0;
      var o = out[idx >= 0 ? idx : 0];
      o.name = SP.name; o.cls = SP.cls; o.pow = SP.pow; o.special = SP; o.look = SP.cls === 'missile' || SP.cls === 'horsearcher' ? 'bow' : SP.cls === 'art' ? 'cannon' : 'spear';
    }
    var lLook = e.leaderLook || (e.kind === 'beast' ? 'beast' : 'chief');   // leaderLook: 짐승 떼를 사람이 이끌 때 'chief' (타잔 — js/systems/tarzan.js)
    out.push({ side: 'en', name: e.leader || F.leader[0], cls: lLook === 'beast' ? 'beast' : 'blade', pow: F.leader[1], look: lLook, n: lead, n0: lead, leader: true });
    return out;
  }

  G.Games.landWar = function (opt) {
    var s = S(), f = s.fleet, e = opt.enemy, terr = opt.terr || 'grass', guns = !!opt.guns, K = BL();
    var P0 = Math.max(1, opt.party);
    var here = s.loc || {}, LA = ART(), regKey = LA ? LA.regionOf(here.lon || 0, here.lat || 0) : null, reg = LA && regKey ? LA.regions[regKey] : null;
    var mine = formMine(P0, guns), foes = formFoe(e, regKey), Fk = FOES[e.kind] || FOES.bandit;
    if (G.Hell && !opt.practice) G.Hell.landFoes(foes);   // 헬: 적 부대의 힘 ×
    var enemyTier = U.clamp(Math.floor(Math.max(0, (e.n || 0) - 1) / 25), 0, 3);   // 1~25 · 26~50 · 51~75 · 76명 이상
    var foe0 = U.sum(foes, function (u) { return u.n; });
    var phase = 'form', over = false, busy = false, auto = false, skipping = false, sel = null, turnNo = 0, turnsDone = 0;
    var formation = 'line', scouted = false, scoutTried = false, revealed = false, hiddenMe = false, ambushBonus = 1, parleyTried = false;
    var used = {}, trapOn = false, stunEn = false, cryOn = false, ammoT = 0, fogT = 0, eventDone = false, roared = false, duelDone = false, onceUsed = {};
    var randDuel = null;   // 확률로 일어나는 일기토 — 우리 장수가 거는 쪽 {ours, foe} (planEnemy가 정하고 turn이 치른다)
    var HOLD = Math.max(0, opt.hold || 0), rounds = 0, captured = 0;
    // 부대장 특기 · 전술 (2026-12-10)
    var SKD = G.LANDWAR_SK || null, GK = K.gauge || {}, TK = K.tac || {}, MAXU = K.units || 6;
    var silenceT = 0, curse = null, shieldE = null, rallyE = null, foeRallyK = 0, foeG = 0, seqN = 0, hits = [], lootGold = 0, summoned = {}, trapK = 1, autoSk = false, skUsed = {};
    var fx = [], fxS = [], decals = [], fires = [], shakeT = 0, freezeT = 0, log = [], cam = null, finalRes = null, hover = null, formSaid = false;   // fxS: 화면에 붙는 연출(배너·차례 카드·번쩍임) · decals: 땅에 남는 자국
    var mi = mountInfo();
    mine.forEach(function (u) { if (u.type === 'cav') u.ride = mi.name; });
    var CBN = G.Cabins, STAFF = CBN ? CBN.fx('staff', 'staff') : 0, STAFF_DMG = 1 + (CBN ? CBN.fx('staff', 'staffDmg') : 0);   // 참모실의 힘 (G.BALANCE.cabins.fx.staff·staffDmg)
    // 전장의 지형 (칸마다) · 날씨
    var feat = (TERR_FEAT[terr] || [null, null, null]).slice();
    feat = U.shuffle ? U.shuffle(feat) : feat;
    var hillSide = feat.map(function () { return U.chance(0.5) ? 'me' : 'en'; });
    var weather = terr === 'desert' ? 'heat' : (G.Rain && G.Rain.raining && G.Rain.raining()) || (terr === 'jungle' && U.chance(0.35)) ? 'rain' : 'clear';
    var SPR = G.Sprites, SFX = (G.FX && G.FX.sprites) || {}, LFX = G.FX.landwar, WFX = G.LandWarFx, MFX = LFX.motion;
    var Pose=G.LandWarPose, fallen=[], motionClock=0, pending=[];
    var useSpr = !!(SPR && LA && reg) && SFX.battle !== false;
    var regionalHD = (G.LANDWAR_REGIONAL_HD || {})[regKey];
    var bgImg = null, bgChain = I && I.chain && I.chain.landWarBackground ? I.chain.landWarBackground(terr) : [];
    if (I && bgChain.length) I.resolve(bgChain).then(function (res) { if (res) bgImg = res.img; });
    if (useSpr) {
      var need = ['swordsmen', 'musketeers', 'cannons', 'officers', 'animals', 'crocodile'];
      if (e.kind === 'bandit' || e.kind === 'garrison') ['swordsmen_enemy', 'musketeers_enemy', 'cannons_enemy', 'officers_enemy'].forEach(function (id) { if (need.indexOf(id) < 0) need.push(id); });
      var preloadArt = regionalHD && e.kind === 'native' ? regionalHD : reg;
      ['m', 'r', 'l', 'c', 'bandit'].forEach(function (k) { if (preloadArt[k] && need.indexOf(preloadArt[k][0]) < 0) need.push(preloadArt[k][0]); });
      if (regionalHD) ['m', 'r', 'l'].forEach(function (k) { if (regionalHD[k] && need.indexOf(regionalHD[k][0]) < 0) need.push(regionalHD[k][0]); });
      ['cavalry_horse', 'cavalry_camel', 'cavalry_elephant'].forEach(function (id) { if (foes.some(function (u) { return u.cls === 'cav' || u.cls === 'elephant' || u.cls === 'horsearcher'; })) need.push(id); });
      if (SPR.meta('regional_mounts') && foes.some(function (u) { return u.special && (u.cls === 'cav' || u.cls === 'elephant' || u.cls === 'horsearcher'); })) need.push('regional_mounts');
      if (LA.cav[mi.name] && need.indexOf(LA.cav[mi.name]) < 0) need.push(LA.cav[mi.name]);
      if (e.giant && e.giant.sheet) need.push(e.giant.sheet);
      SPR.preload(need);
      foes.forEach(function (u) { if (u.special && u.special.party) SPR.partyReady(u.special.party); });
    }
    // 끝나면 시작할 때의 곡(장면·건물)으로 돌린다 — 늘 뭍 곡('land')으로 바꿔 도시·바다에서 맞지 않던 것 (QA 2026-10-23)
    var musicBack = G.Audio ? { want: G.Audio.want, place: G.Audio.place } : null;
    if (G.Audio) G.Audio.music('landwar');
    // 동료 지휘관 후보 (다치지 않은 부하)
    var cmdrPool = (s.mates || []).filter(function (m) { return G.MATE[m.id] && !(R.mateHurt && R.mateHurt(m)) && !(R.mateHidden && R.mateHidden(m)); });
    function mateRow(id) { return (s.mates || []).filter(function (m) { return m.id === id; })[0] || null; }
    function msk(u) { return u && u.cmdr ? LD().MATE_SKILL[u.cmdr] || null : null; }
    function anyMsk(kind) { return mine.filter(function (u) { var m = msk(u); return m && m.kind === kind && (u.n > 0 || u.leader); }).map(msk); }
    function kit() { return G.LandKit ? G.LandKit.cover : function () { return 0; }; }
    /** 부대장의 특기 {name, kind, cost, k, extra, desc, unique} */
    function skOf(u) { return u && u.cmdr && SKD && !u.ally ? SKD.of(u.cmdr) : null; }
    /** 부대장 능력치가 바꾸는 병종의 힘 — atk: 주는 피해 배수 · def: 받는 피해 배수 (G.BALANCE.landwar.cmdSt) */
    function cmdStat(u) {
      var out = { atk: 1, def: 1, main: '', sub: '' };
      if (!u || !u.cmdr || u.ally) return out;
      var row = mateRow(u.cmdr), d = G.MATE[u.cmdr]; if (!row || !d) return out;
      var st = R.mateStats ? R.mateStats(row).st : (d.st || []), C = K.cmdSt || {}, ty = u.type;
      var hp = st[0] || 50, it = st[1] || 50, mar = st[2] || 50, cha = st[3] || 50;
      var main = ty === 'gun' || ty === 'art' ? it : mar, sub = ty === 'gun' ? mar : ty === 'art' || ty === 'drg' ? it : hp;
      var ar = C.atk || [0.85, 1.6], dr = C.dk || [0.8, 1.15];
      out.atk = U.clamp(1 + (main - 50) * (C.main || 0.006) + (sub - 50) * (C.sub || 0.002), ar[0], ar[1]);
      out.def = U.clamp(1 - (hp - 50) * (C.def || 0.003) - (cha - 50) * (C.cha || 0.001), dr[0], dr[1]);
      out.main = ty === 'gun' || ty === 'art' ? '지력' : '무력'; out.sub = ty === 'gun' ? '무력' : ty === 'art' || ty === 'drg' ? '지력' : '체력';
      out.st = st;
      return out;
    }
    function isGunUnit(u) { return !!u && u.side === 'me' && (u.type === 'gun' || u.type === 'drg'); }
    function woodsy() { return terr === 'forest' || terr === 'jungle' || terr === 'mountain'; }
    /** 부대장 고르기 점수 — 그 병종에서 낼 힘 (능력치 · 솜씨 · 개별 특기) */
    function fitOf(m, type) {
      var cs = cmdStat({ type: type, cmdr: m.id, side: 'me' }), skId = (TYPES[type] && TYPES[type].sk) || 'sword', s0 = SKD ? SKD.of(m.id) : null;
      return cs.atk * (1 + R.mateSkill(m, skId) * ((K.cmdr || {}).sk || 0.07)) / cs.def + (s0 && s0.unique ? 0.08 : 0);
    }
    function troops() { return mine.filter(function (u) { return !u.leader && !u.ally; }); }
    /** 부대장 자동: 부대 × 부하 짝 가운데 힘이 큰 것부터 */
    function autoCmdr() {
      var us = troops(), pairs = [], usedM = {};
      us.forEach(function (u) { u.cmdr = null; u.g = 0; });
      us.forEach(function (u) { cmdrPool.forEach(function (m) { pairs.push([fitOf(m, u.type), u, m.id]); }); });
      pairs.sort(function (a, b) { return b[0] - a[0]; });
      pairs.forEach(function (p) { if (p[1].cmdr || usedM[p[2]]) return; p[1].cmdr = p[2]; usedM[p[2]] = 1; });
    }
    // 지난 판의 부대장 (S().landCmdr — 부대 순서대로, 옛 저장에는 없다). 없으면 알아서 맞춰 세운다
    (function () {
      var saved = s.landCmdr, ok = {}, usedM = {};
      cmdrPool.forEach(function (m) { ok[m.id] = 1; });
      if (Array.isArray(saved)) troops().forEach(function (u, i) { var id = saved[i]; if (id && ok[id] && !usedM[id]) { u.cmdr = id; usedM[id] = 1; } });
      else autoCmdr();
    })();

    return new Promise(function (resolve) {
      var html = '<div class="lwar"><div class="lw-stage"><canvas width="' + W + '" height="' + H + '"></canvas><div class="lw-pop" hidden></div></div>' +
        '<div class="lw-bar"><div class="lw-log"></div><div class="lw-btns"></div></div></div>';
      var win = UI.window({ title: '육상전 — ' + e.name, icon: 'sword', width: 1080, html: html, closable: false, pauseScene: true,
        help: ['우리 부대를 눌러 종류와 지휘관을 바꾼다 · 준비가 되면 「전투 개시」', '우리 부대를 눌러 명령 · Space 진행', '적 부대를 누르면 목표 · 빈 곳을 누르면 닫는다'] });
      var el = win.content, cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), btns = el.querySelector('.lw-btns'), logEl = el.querySelector('.lw-log');
      // 함선처럼 크게 그린 뒤 줄여 보여 준다. 전장과 클릭 좌표는 기존 1000×440이다.
      var pixelRatio = Math.max(1, LFX.resolution);
      cv.width = W * pixelRatio; cv.height = H * pixelRatio; ctx.scale(pixelRatio, pixelRatio); ctx.imageSmoothingQuality = 'high';
      var popEl = el.querySelector('.lw-pop'), unitNotes = new Map(), unitsEl = popEl;   // 부대 명령은 그림 위에 뜨는 작은 창에서 한다
      function say(t) { log.push(t); logEl.innerHTML = log.slice(-2).map(function (x, i, a) { return '<div' + (i < a.length - 1 ? ' class="old"' : '') + '>' + x + '</div>'; }).join(''); }
      function finishBattle(result) {
        if (!live) return;
        over = true; auto = false; live = false; wakeBattle(); win.close(result.res);
        if (G.Audio) {
          if (musicBack && musicBack.want && musicBack.want !== 'landwar') { if (G.Audio.setPlace) G.Audio.setPlace(musicBack.place, true); G.Audio.music(musicBack.want); }
          else G.Audio.music('land');
        }
        resolve(result);
      }
      function skipButton(row) {
        if (typeof opt.skip !== 'function') return;
        btn(row, '이 단계 건너뛰기', 'small ghost', async function () {
          if (skipping) return;
          var wasAuto = auto; auto = false; skipping = true;
          try {
            if (await opt.skip()) { finishBattle({ res: 'skip', dead: 0, back: 0, left: P0, leaderDown: false, spoils: {} }); return; }
          } finally { skipping = false; }
          auto = wasAuto;
          if (auto && !over) turn();
        }, false, '보상이나 손실 없이 튜토리얼의 다음 단계로 간다');
      }

      // ------------------------------------------------ 자리 (줄 · 칸)
      function alive(list) { return list.filter(function (u) { return u.n > 0; }); }
      function sideOf(u) { return u.side === 'me' ? mine : foes; }
      function minLine(list) { var a = alive(list); return a.length ? Math.min.apply(null, a.map(function (u) { return u.line; })) : 0; }
      function eff(u) { return u.line - minLine(sideOf(u)); }
      function cellFree(list, line, lane, except) { return !alive(list).some(function (u) { return u !== except && u.line === line && u.lane === lane; }); }
      function putAt(list, u, lines) {
        var order = [1, 0, 2];
        for (var li = 0; li < lines.length; li++) for (var j = 0; j < 3; j++) { var ln = order[j]; if (cellFree(list, lines[li], ln, u)) { u.line = lines[li]; u.lane = ln; return; } }
        u.line = 2; u.lane = 1;
      }
      function arrange() {
        mine.forEach(function (u) { u.line = null; });
        var rest = mine.filter(function (u) { return !u.leader; });
        var adm = mine.filter(function (u) { return u.leader; })[0];
        if (adm) { adm.line = 2; adm.lane = 1; }
        if (formation === 'deep') {
          rest.filter(function (u) { return u.type === 'inf' || u.type === 'cav' || u.ally; }).forEach(function (u) { putAt(mine, u, [0, 1, 2]); });
          rest.filter(function (u) { return u.type === 'gun' || u.type === 'drg'; }).forEach(function (u) { putAt(mine, u, [1, 2, 0]); });
          rest.filter(function (u) { return u.type === 'art'; }).forEach(function (u) { putAt(mine, u, [2, 1, 0]); });
        } else {
          rest.filter(function (u) { return u.type !== 'art'; }).forEach(function (u) { putAt(mine, u, [0, 1, 2]); });
          rest.filter(function (u) { return u.type === 'art'; }).forEach(function (u) { putAt(mine, u, [2, 1, 0]); });
        }
      }
      function arrangeFoes() {
        foes.forEach(function (u) { u.line = null; });
        var lead = foes.filter(function (u) { return u.leader; })[0];
        lead.line = e.kind === 'beast' ? 1 : 2; lead.lane = 1;
        foes.filter(function (u) { return !u.leader && reachOf(u) === 'melee' || (!u.leader && reachOf(u) === 'cav'); }).forEach(function (u) { putAt(foes, u, [0, 1, 2]); });
        foes.filter(function (u) { return !u.leader && reachOf(u) === 'shot'; }).forEach(function (u) { putAt(foes, u, [1, 0, 2]); });
        foes.filter(function (u) { return !u.leader && reachOf(u) === 'art'; }).forEach(function (u) { putAt(foes, u, [2, 1, 0]); });
      }
      arrange(); arrangeFoes();
      function home(u) { var me = u.side === 'me', x = LX[u.line], y = LY[u.lane]; return [me ? x : W - x, y]; }
      function place() { mine.concat(foes).forEach(function (u) { if (u.line == null) return; var p = home(u); u.tx = p[0]; u.ty = p[1]; if (u.x == null) { u.x = u.tx + (u.side === 'me' ? -160 : 160); u.y = u.ty; } }); }
      place();

      // ------------------------------------------------ 그리기
      function fig(x, y, look, col, k, face, t) {
        ctx.save(); ctx.translate(x, y); ctx.scale(face * k, k);
        var bob = Math.sin(t * 3 + x * 0.1) * 0.8;
        if (look === 'beast') {
          ctx.fillStyle = col[0]; ctx.beginPath(); ctx.ellipse(0, -8 + bob, 13, 6, 0, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.ellipse(12, -12 + bob, 6, 4.5, -0.3, 0, 7); ctx.fill();
          ctx.fillRect(-10, -4, 2.5, 8); ctx.fillRect(-4, -4, 2.5, 8); ctx.fillRect(4, -4, 2.5, 8); ctx.fillRect(9, -4, 2.5, 8);
          ctx.beginPath(); ctx.moveTo(15, -16 + bob); ctx.lineTo(17, -21 + bob); ctx.lineTo(13, -16 + bob); ctx.fill();
          ctx.restore(); return;
        }
        if (look === 'cav') {
          ctx.fillStyle = '#5a3a22'; ctx.beginPath(); ctx.ellipse(0, -12 + bob, 15, 7, 0, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.ellipse(15, -19 + bob, 5, 8, 0.5, 0, 7); ctx.fill();
          ctx.fillRect(-11, -7, 3, 11); ctx.fillRect(-5, -7, 3, 11); ctx.fillRect(5, -7, 3, 11); ctx.fillRect(10, -7, 3, 11);
          ctx.translate(0, -16);
        }
        if (look === 'cannon') {
          ctx.fillStyle = '#2a2a2e'; ctx.fillRect(-4, -12, 24, 7); ctx.fillStyle = '#6a4a2a'; ctx.beginPath(); ctx.arc(0, -4, 6, 0, 7); ctx.fill();
          ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.arc(0, -4, 2, 0, 7); ctx.fill();
          ctx.translate(-14, 0);
        }
        // 사람
        ctx.fillStyle = col[0]; ctx.fillRect(-4, -20 + bob, 8, 13);
        ctx.fillStyle = col[1]; ctx.fillRect(-4, -8 + bob, 3, 8); ctx.fillRect(1, -8 + bob, 3, 8);
        ctx.fillStyle = '#d8a878'; if (look === 'spear' || look === 'bow' || look === 'chief') ctx.fillStyle = '#8a5a3a';
        ctx.beginPath(); ctx.arc(0, -25 + bob, 4.5, 0, 7); ctx.fill();
        ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 1.6;
        if (look === 'sword' || look === 'blade' || look === 'cav' || look === 'adm') { ctx.strokeStyle = '#e8e8f0'; ctx.beginPath(); ctx.moveTo(4, -16 + bob); ctx.lineTo(13, -26 + bob); ctx.stroke(); }
        if (look === 'musket' || look === 'gunner') { ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-2, -16 + bob); ctx.lineTo(16, -19 + bob); ctx.stroke(); }
        if (look === 'spear' || look === 'pike') { ctx.strokeStyle = '#6a4a2a'; ctx.beginPath(); ctx.moveTo(3, -4 + bob); ctx.lineTo(8, -40 + bob); ctx.stroke(); ctx.fillStyle = '#ccc'; ctx.beginPath(); ctx.moveTo(8, -44 + bob); ctx.lineTo(10, -38 + bob); ctx.lineTo(6, -38 + bob); ctx.fill(); }
        if (look === 'bow') { ctx.strokeStyle = '#6a4a2a'; ctx.beginPath(); ctx.arc(6, -18 + bob, 9, -1.2, 1.2); ctx.stroke(); }
        if (look === 'chief') { ctx.fillStyle = '#e0b040'; for (var q = 0; q < 5; q++) { ctx.beginPath(); ctx.ellipse(-4 + q * 2, -32 + bob, 1.4, 5, (q - 2) * 0.3, 0, 7); ctx.fill(); } ctx.strokeStyle = '#e8e8f0'; ctx.beginPath(); ctx.moveTo(4, -16 + bob); ctx.lineTo(14, -24 + bob); ctx.stroke(); }
        if (look === 'adm') { ctx.fillStyle = '#1a1a2a'; ctx.fillRect(-6, -31 + bob, 12, 3); ctx.fillRect(-3, -35 + bob, 6, 4); }
        if (look === 'hat') { ctx.fillStyle = '#2a2020'; ctx.fillRect(-5, -30 + bob, 10, 3); }
        ctx.restore();
      }
      /** 우리 편 단계 (0~3): 보병 = 검술, 총병 = 사격술, 포병 = 포술, 제독대 = 세 솜씨의 평균 (셋 다 3이면 전설) */
      function tierOf(u) {
        var skill = LA.mine[u.type] && LA.mine[u.type][1];
        if (skill) return U.clamp(sk(skill), 0, 3);
        if (u.type === 'adm') return upgraded('adm') ? 3 : U.clamp(Math.floor((sk('sword') + sk('shoot') + sk('gun')) / 3), 0, 2);
        return 0;
      }
      /** 짐승 이름 → 시트와 줄. 몸이 긴 악어는 독립 시트다. */
      function beastSprite(nm) {
        var id = nm === 'crocodile' ? 'crocodile' : 'animals', row = SPR.row(id, nm);
        return row >= 0 ? { id: id, row: row, beast: 1 } : null;
      }
      function sprOf(u) {
        if (!useSpr) return null;
        var cacheType = u.type + '|' + (u.ride || '');
        if (u._spr !== undefined && u._sprType === cacheType) return u._spr;
        var me = u.side === 'me', r = null, L = null;
        if (me && u.type === 'cav') r = LA.cav[u.ride] ? { id: LA.cav[u.ride], row: tierOf(u), mounted: u.ride } : null;
        else if (me) { var mm = LA.mine[u.type]; if (mm) r = { id: mm[0], row: tierOf(u) }; }
        else if (u.special && u.cls === 'elephant') r = SPR.meta('regional_mounts') ? { id: 'regional_mounts', row: regKey === 'india' ? 1 : 2, mounted: '코끼리' } : { id: 'cavalry_elephant', row: Math.max(2, enemyTier), mounted: '코끼리' };
        else if (u.special && u.cls === 'cav') r = regKey === 'sahel' && SPR.meta('regional_mounts') ? { id: 'regional_mounts', row: 0, mounted: '말' } : { id: 'west_europe', row: SPR.row('west_europe', 'stradiot'), mounted: '말' };
        else if (u.special && u.cls === 'horsearcher' && regKey === 'persia' && SPR.meta('regional_mounts')) r = { id: 'regional_mounts', row: 3, mounted: '말' };
        else if (u.giant && u.giant.sheet && SPR.meta(u.giant.sheet)) r = { id: u.giant.sheet, row: 0, beast: 1, giant: u.giant.k || 2 };   // 거대한 짐승 (js/data/creatures.js cb_ 시트)
        else if (u.look === 'beast') {
          // e.beast: 이야기 사건의 짐승 이름들. 전용 시트가 없으면 그 고장 짐승을 쓴다.
          var names = [].concat(e.beast || []), bn = null;
          for (var bi = 0; bi < names.length; bi++) if (beastSprite(names[bi])) { bn = names[bi]; break; }
          r = beastSprite(bn || (u.leader ? reg.b[1] : reg.b[0]));
        }
        else if ((e.kind === 'bandit' || e.kind === 'garrison') && !u.special) {   // 그 땅의 이름난 병사(예니체리 등)는 아래 지역 시트를 쓴다
          var enemySheet = u.leader ? 'officers_enemy'
            : u.look === 'cannon' ? 'cannons_enemy'
            : u.look === 'musket' ? 'musketeers_enemy'
            : 'swordsmen_enemy';
          r = { id: enemySheet, row: enemyTier };
        }
        else {
          var localArt = regionalHD && e.kind === 'native' ? regionalHD : reg;
          L = u.special ? (localArt[u.special.look] || localArt.m)
            : u.leader ? localArt.l
            : u.look === 'cannon' ? (reg.c || reg.m)
            : u.look === 'bow' || u.look === 'musket' ? localArt.r
            : u.look === 'blade' && reg.bandit ? reg.bandit
            : localArt.m;
          if (L) r = { id: L[0], row: SPR.row(L[0], L[1]) };
        }
        if (r && r.id && !(r.row >= 0)) r = null;
        if (r && r.id) { var rm = SPR.meta(r.id); if (rm && rm.mounts && rm.mounts[r.row]) r.mounted = rm.mounts[r.row]; }
        u._spr = r; u._sprType = cacheType;
        return r;
      }
      function actOf(u) {
        if (u.fleeCount) return 'walk';
        if (u.n <= 0) return 'dead';
        if (u.act === 'blocked' && u.actT < MFX.hurtLife) return 'blocked';
        if (u.act === 'hurt' && u.actT < MFX.hurtLife) return 'hurt';
        if (u.rush && u.act === 'hurt') return 'back';
        if (u.rush && u.rush.t < LFX.chargeContact) return 'charge';
        if (u.act === 'attack' && u.actT < (u.actLife || LFX.attackLife) && (u.attackKind !== 'melee' || u.rush)) return 'attack';
        if (u.moveSpeed > MFX.stopSpeed || Math.abs(u.tx - u.x) + Math.abs(u.ty - u.y) > 4) return u.moveBack ? 'back' : 'walk';
        return u.stance==='guard'||(phase==='fight'&&!over&&u.ord&&!u.ord.auto&&u.ord.act!=='wait')?'ready':'idle';
      }
      function weaponOf(u) {
        var sp = sprOf(u), m = sp && sp.id && SPR.meta(sp.id);
        if (m && m.weapons && m.weapons[sp.row]) return m.weapons[sp.row];
        return u.side === 'me' ? u.type === 'gun' || u.type === 'drg' ? 'gun' : u.type === 'art' ? 'cannon' : 'sword' : u.look === 'musket' ? 'gun' : u.look === 'cannon' ? 'cannon' : u.look;
      }
      function spriteScale(u, sp) { return Pose.scale(sp); }
      function sprLayout(u, sp, x, y, face, count) {
        return Pose.layout(u,sp,x,y,face,weaponOf(u)==='cannon',count==null?u.fleeCount||u.n:count);
      }
      function shotOrigins(u, art) {
        var face = u.side === 'me' ? 1 : -1, sp = sprOf(u), sm = sp && sp.id && SPR.meta(sp.id);
        var port = sm && sm.ports && sm.ports[sp.row], scale = port ? spriteScale(u, sp) : 1;
        var units = sm ? sprLayout(u, sp, u.x, u.y, face) : [[u.x, u.y]];
        return units.map(function (p) {
          return [p[0] + face * (port ? port[0] * scale : art ? LFX.cannonForward : LFX.muzzleForward),
            p[1] + (port ? port[1] * scale : -(art ? LFX.cannonHeight : LFX.muzzleHeight))];
        });
      }
      function weaponMotion(weapon) {
        if (weapon === 'gun' || weapon === 'cannon') return weapon;
        if (weapon === 'bow' || weapon === 'crossbow') return 'bow';
        if (weapon === 'sling' || weapon === 'javelin' || weapon === 'boomerang' || weapon === 'blowpipe') return 'throw';
        if (weapon === 'spear' || weapon === 'lance' || weapon === 'taiaha') return 'thrust';
        return 'cut';
      }
      function beginAttack(u, kind, start, life) {
        u.act = 'attack'; u.actT = 0; u.attackKind = kind;
        u.attackStart = start || 0; u.actLife = life || LFX.attackLife;
      }
      function soldierPose(u, act, kind, sp, i, t) {
        return Pose.soldier(u,act,kind,sp||{},i,t);
      }
      function drawSprUnit(u, sp, x, y, face, t) {
        var act=actOf(u), kind=weaponMotion(weaponOf(u)), id=sp.id;
        if (sp.party ? !SPR.partyReady(sp.party) : !SPR.ready(id)) return sp.party?SPR.partyPending(sp.party):SPR.pending(id);
        var scale=sp.party?SFX.unitH/SPR.partyHeight(sp.party):spriteScale(u,sp);
        var layout=sprLayout(u,sp,x,y,face);
        var soldiers=layout.map(function (pair,i) {
          var p=soldierPose(u,act,kind,sp,i,t);
          var frames=sp.party?null:SPR.frames(id,sp.row,p.act);
          var moving=p.act==='walk'||p.act==='back'||p.act==='charge';
          var count=sp.party?SPR.partyFrames(sp.party):frames.length;
          var index=moving?Math.floor(p.time*count)%count:Math.max(0,Math.min(count-1,p.frame));
          return {x:pair[0],y:pair[1],pose:p,frame:sp.party?index:frames[index]};
        }).sort(function(a,b){return a.y-b.y;});
        soldiers.forEach(function(s) {
          if (!sp.party) Pose.shadow(ctx,sp,s.frame,s.x+face*s.pose.x,s.y,scale,face,1);
        });
        if (!sp.beast && !u.fleeCount && !u.rush) Pose.flag(ctx,u,x,y,face,t,sp.mounted?18:0);
        soldiers.forEach(function(s) {
          Pose.paint(ctx,sp,s.pose,s.frame,s.x,s.y,scale,face);
        });
        return true;
      }
      function rushOff(u) { return Pose.rush(u.rush); }
      function position(u) {
        var v=rushOff(u);return {x:u.x+v[0],y:u.y+v[1]};
      }
      function fallenRanks(u, n, hard) {
        var sp=sprOf(u), face=u.side==='me'?1:-1, origin=position(u), k=MFX.fall;
        var old=sprLayout(u,sp||{},origin.x,origin.y,face,u.n);
        var left=sprLayout(u,sp||{},origin.x,origin.y,face,u.n-n);
        // 살아남을 자리에 가장 가까운 병사를 빼고 나머지만 쓰러뜨린다.
        left.forEach(function(q){
          var best=0, near=Infinity;
          old.forEach(function(p,i){var d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<near){near=d;best=i;}});
          old.splice(best,1);
        });
        old.forEach(function(pair,i) {
          var mount=sp&&(sp.beast||sp.mounted), cannon=weaponOf(u)==='cannon';
          var d={sp:sp||{},x:pair[0],y:pair[1],face:face,hard:hard,cannon:cannon,me:u.side==='me',
            t:-i*k.scatter,duration:mount?k.mount:k.length,side:i%3===1?1:-1};
          fallen.push(d); if(fallen.length>k.limit)fallen.shift();
        });
      }
      function drawFallen(d) {
        var sp=d.sp, p=Pose.fall(d);
        if (!sp.id || !SPR.ready(sp.id)) {
          ctx.save();ctx.translate(d.x+p.x*d.face,d.y+p.y);ctx.globalAlpha=p.alpha;
          ctx.rotate(p.tilt*d.face);ctx.scale(1,p.height);
          fig(0,0,'sword',d.me?['#20457b','#cbb88e']:Fk.col,SFX.unitH/30,d.face,0);ctx.restore();return;
        }
        var k=Pose.scale(sp), fr=SPR.frames(sp.id,sp.row,p.act)[0];
        Pose.shadow(ctx,sp,fr,d.x+p.x*d.face,d.y,k,d.face,p.alpha*Math.max(0,1-d.t/d.duration));
        Pose.paint(ctx,sp,p,fr,d.x,d.y,k,d.face);
      }
      function drawUnit(u, t) {
        if (u.n <= 0 && !(u.fade > 0)) return;
        var me = u.side === 'me', face = me ? 1 : -1, ro = rushOff(u), x = u.x + ro[0], y = u.y + ro[1];
        if (u.fleeCount || (over && u.march && u.moveBack)) face = -face;
        if (u.cheer && u.n > 0) y -= Math.abs(Math.sin(t * 7 + u.lane * 1.7 + u.line)) * 9;   // 이겼다 — 펄쩍펄쩍
        var look = me ? (u.type === 'inf' ? 'sword' : u.type === 'gun' || u.type === 'drg' ? 'musket' : u.type === 'cav' ? 'cav' : u.type === 'art' ? 'cannon' : 'adm') : u.look;
        var col = me ? (u.type === 'adm' ? ['#1d3f7a', '#e8dcc0'] : u.ally ? ['#4a6a3a', '#d8ccb0'] : ['#2a4a7a', '#d8ccb0']) : Fk.col;
        var nf = U.clamp(Math.ceil(u.n / 4), 1, look === 'cav' || look === 'cannon' ? 3 : 6), k = SFX.unitH/30;
        ctx.save(); if (u.n <= 0) ctx.globalAlpha = Math.max(0, u.fade);
        if (me && hiddenMe && u.n > 0) ctx.globalAlpha = 0.55;   // 매복 중 (숨어 있다)
        ctx.fillStyle='rgba(15,18,15,.18)';ctx.beginPath();ctx.ellipse(x,y,46,7,0,0,7);ctx.fill();
        if (sel === u) { ctx.strokeStyle = 'rgba(120,220,255,' + (0.7 + 0.3 * Math.sin(t * 6)) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y + 4, 60, 16, 0, 0, 7); ctx.stroke(); }
        else if (hover === u && u.n > 0 && !over) { ctx.strokeStyle = me ? 'rgba(200,240,255,.55)' : 'rgba(255,200,170,.55)'; ctx.setLineDash([5, 4]); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y + 4, 58, 15, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
        if (sel && sel.ord && sel.ord.target === u) { ctx.strokeStyle = 'rgba(255,90,60,' + (0.6 + 0.3 * Math.sin(t * 6)) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y + 4, 60, 16, 0, 0, 7); ctx.stroke(); }
        var sp = sprOf(u);
        if (!(sp && drawSprUnit(u, sp, x, y, face, t))) {
          var act = actOf(u), kind = weaponMotion(weaponOf(u));
          for (var i = 0; i < nf; i++) {
            var fx0 = x + ((i % 3) - 1) * (look === 'cav' ? 30 : 17) - (i >= 3 ? 8 : 0), fy0 = y - (i >= 3 ? 14 : 0) + ((i % 3) === 1 ? 5 : 0);
            var p = soldierPose(u, act, kind, {mounted:look==='cav',beast:look==='beast'}, i, t);
            ctx.save(); ctx.translate(fx0 + p.x * face, fy0 + p.y); ctx.rotate(p.tilt * face); ctx.scale(1, p.height);
            fig(0, 0, look, col, k, face, t + i * MFX.stepPhase); ctx.restore();
          }
        }
        if(u.hitT>0){
          var glow=ctx.createRadialGradient(x,y-19,0,x,y-19,42);
          glow.addColorStop(0,'rgba(255,208,136,'+u.hitT+')');glow.addColorStop(1,'rgba(255,148,84,0)');
          ctx.globalCompositeOperation='lighter';ctx.fillStyle=glow;ctx.fillRect(x-42,y-61,84,84);
        }
        ctx.restore();
      }
      function drawName(u) {
        if(u.n<=0 || u.rush)return;
        var t=motionClock;
        var me=u.side==='me',face=me?1:-1,x=u.x,y=u.y, fam=FAM;
        var known=me||revealed||scouted;
        var label=(u.leader?'★ ':'')+(known?unitName(u):'적 부대')+' '+(known?u.n:'약 '+Math.max(5,Math.round(u.n/5)*5));
        ctx.font='700 13px '+fam;ctx.textAlign='center';
        var tw=Math.min(123,Math.ceil(ctx.measureText(label).width)+22);
        var left=x-tw/2, top=y+10, palette=MFX.colors;
        var ink=ctx.createLinearGradient(0,top,0,top+21);
        ink.addColorStop(0,palette[u.ally?'ally':u.side]);ink.addColorStop(1,me?'#101e30':'#351b1b');
        ctx.beginPath();ctx.moveTo(left+5,top);ctx.lineTo(left+tw-5,top);ctx.lineTo(left+tw,top+10);
        ctx.lineTo(left+tw-5,top+21);ctx.lineTo(left+5,top+21);ctx.lineTo(left,top+10);ctx.closePath();
        ctx.fillStyle=ink;ctx.fill();ctx.lineWidth=sel===u?1.7:.8;
        ctx.strokeStyle=sel===u?'#a8efff':u.leader?'#ffda87':'#bbab84';ctx.stroke();
        ctx.fillStyle=u.leader?'#ffe29e':'#fff6df';ctx.fillText(label,x,top+14,tw-14);
        ctx.fillStyle='rgba(14,17,20,.94)';ctx.fillRect(left+6,top+17,tw-12,3);
        ctx.fillStyle=me?'#72cbbc':'#f0966a';ctx.fillRect(left+6,top+17,(tw-12)*U.clamp(u.n/u.n0,0,1),2.5);
        // 지휘관 · 이름난 병사 · 독
        ctx.font = '600 11px ' + fam;
        var tag = me && u.cmdr && G.MATE[u.cmdr] ? '부대장 ' + G.MATE[u.cmdr].name.split(' ')[0] : (!me && known && u.special ? LD().ABILITY[u.special.ability] || LD().CLS_NAME[u.cls] || '' : '');
        if (tag) { var tw2 = ctx.measureText(tag).width + 8; ctx.fillStyle = me ? 'rgba(200,170,90,.9)' : 'rgba(150,60,40,.9)'; ctx.fillRect(x - tw2 / 2, y + 31, tw2, 13); ctx.fillStyle = '#1a1208'; ctx.fillText(tag, x, y + 41); }
        // 특기 게이지 (칸) — 우리 부대장 · 적장. 다 차면 금빛으로 깜빡인다
        var gs = me ? skOf(u) : (u.leader && known ? foeSk() : null);
        if (gs && phase === 'fight') {
          var gv = me ? (u.g || 0) : foeG, cells = Math.max(gs.cost, Math.min(gMax(), gv)), ready = gv >= gs.cost && !(!me && silenceT > 0), gy = y + (tag ? 50 : 37), gx0 = x - (cells * 11) / 2 + 5;
          for (var gi = 0; gi < cells; gi++) {
            ctx.beginPath(); ctx.arc(gx0 + gi * 11, gy, 4, 0, 7);
            ctx.fillStyle = gi < gv ? (ready ? 'rgba(255,214,90,' + (0.75 + 0.25 * Math.sin(t * 6)) + ')' : (me ? '#e8c060' : '#e07050')) : 'rgba(0,0,0,.45)'; ctx.fill();
            ctx.strokeStyle = gi < gs.cost ? 'rgba(255,240,200,.7)' : 'rgba(255,240,200,.3)'; ctx.lineWidth = 1; ctx.stroke();
          }
          if (me && u.useSk) { ctx.font = fontOf(800, 12); ctx.fillStyle = '#ffe08a'; ctx.fillText('★ ' + gs.name, x, gy + 16); }
        }
        if (!me && u.silenced && phase === 'fight') { ctx.font = fontOf(800, 11); ctx.fillStyle = '#c8c8ff'; ctx.fillText('봉쇄', x + 44, y + 8); }
        // 공격 순서 번호 (명령을 내린 부대는 금빛)
        if (me && phase === 'fight' && !busy && !over && acting(u)) {
          var ord = execOrder().filter(acting), oi = ord.indexOf(u);
          if (oi >= 0) { var bx0 = x - 58, by0 = y - 30, manual = u.ord && !u.ord.auto; ctx.beginPath(); ctx.arc(bx0, by0, 10, 0, 7); ctx.fillStyle = manual || u.useSk ? 'rgba(200,150,40,.95)' : 'rgba(30,50,80,.85)'; ctx.fill(); ctx.strokeStyle = '#fff2cc'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.font = fontOf(800, 12); ctx.fillStyle = '#fff6dc'; ctx.fillText(String(oi + 1), bx0, by0 + 4.5); }
        }
        if (u.poison > 0) { ctx.fillStyle = '#7ad04a'; ctx.fillText('독', x + 44, y - 4); }
        // 명령 · 적의 다음 행동
        var o = me ? u.ord : u.intent;
        var full = o && o.act && (hover === u || sel === u || (o.target && sel === o.target) || (!me && ['wait', 'adv', 'stun'].indexOf(o.act) < 0) || (me && !o.auto && !sel));
        if (phase === 'fight' && !over && o && o.act && (me || revealed) && !full && !busy) {
          // 덜 중요한 명령은 작은 동그라미 하나로 (부대를 고르거나 마우스를 올리면 자세히)
          var ai = (ACT[o.act] || ACT.attack).icon; ctx.font = fontOf(800, 13);
          ctx.fillStyle = me ? 'rgba(20,50,80,.8)' : 'rgba(90,30,20,.8)'; var ix = x - face * 50; ctx.beginPath(); ctx.arc(ix, y - 46, 10, 0, 7); ctx.fill(); ctx.fillStyle = '#fff2cc'; ctx.fillText(ai, ix, y - 41.5);   // 부대 옆에 붙여 다른 줄 이름표와 겹치지 않게
        }
        if (phase === 'fight' && !over && o && o.act && (me || revealed) && full && !(busy && me)) {
          var a = ACT[o.act] || ACT.attack, nm = a.icon + ' ' + (o.label ? '특기 «' + o.label + '»' : me && isGunUnit(u) && o.act === 'attack' ? '사격' : me && u.type === 'art' && o.act === 'attack' ? '포격' : a.name) + (o.target && o.target.n > 0 ? ' → ' + (o.target.side === 'me' ? unitName(o.target) : (revealed ? o.target.name : '적')) : '');
          ctx.font = '700 13px ' + fam; var tw3 = ctx.measureText(nm).width + 10;
          ctx.fillStyle = me ? 'rgba(20,50,80,.85)' : (o.act === 'charge' || o.act === 'roar' || o.act === 'volley' || o.act === 'ambush' || o.act === 'duel' || o.act === 'fsk' ? 'rgba(150,30,20,.92)' : 'rgba(90,30,20,.85)');
          ctx.fillRect(x - tw3 / 2, y - 84, tw3, 17); ctx.fillStyle = '#fff2cc'; ctx.fillText(nm, x, y - 71);
        }
        // 고른 우리 부대에서 본 상성
        if (!me && sel && sel.n > 0 && phase === 'fight' && known) {
          var v = vsK(sel, u);
          if (v >= 1.15 || v <= 0.87) { ctx.font = '800 18px ' + fam; ctx.fillStyle = v >= 1.15 ? '#7ae07a' : '#ff8a70'; ctx.fillText(v >= 1.15 ? '▲' : '▼', x - 46, y - 40); }
        }
      }
      // 재질·나무 원화는 전투별로 저장하고 물살·갈대·줄기·수관의 움직임을 갱신한다.
      var terrainArt = G.LandWarTerrain.create(terr, W, H);
      function drawField(t) {
        terrainArt.draw(ctx, feat, hillSide, LY, t);
        for (var ln = 0; ln < 3; ln++) {
          var ft = feat[ln], y = LY[ln];
          if (!ft) continue;
          var x = ft === 'hill' ? (hillSide[ln] === 'me' ? 280 : W - 280) : ft === 'stream' ? W / 2 + 53 : W / 2;
          var labelY=ft==='stream'?terrainArt.top(y)+12:ft==='hill'?y-23:y-50;
          if(ft==='hill') x=hillSide[ln]==='me'?56:W-56;
          var text = FEAT_NAME[ft] + (ft === 'hill' ? (hillSide[ln] === 'me' ? ' (우리 쪽)' : ' (적 쪽)') : '');
          ctx.save(); ctx.font = '700 12px ' + FAM; ctx.textAlign = 'center';
          var tw = ctx.measureText(text).width + 14;
          ctx.fillStyle = 'rgba(26,32,22,.66)'; rrect(x - tw / 2, labelY - 12, tw, 18, 7); ctx.fill();
          ctx.fillStyle = '#f6efd8'; ctx.fillText(text, x, labelY + 1); ctx.restore();
        }
      }
      function drawWeather(t) {
        if (weather === 'rain') { ctx.strokeStyle = 'rgba(200,220,255,.35)'; ctx.lineWidth = 1.2; for (var i = 0; i < 90; i++) { var x = (i * 97 + t * 400) % (W + 40) - 20, y = (i * 53 + t * 700) % H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 16); ctx.stroke(); } }
        if (fogT > 0) { ctx.fillStyle = 'rgba(230,232,236,.38)'; ctx.fillRect(0, 0, W, H); }
        if (weather === 'heat') { ctx.fillStyle = 'rgba(255,200,120,' + (0.05 + 0.02 * Math.sin(t * 2)) + ')'; ctx.fillRect(0, 0, W, H); }
      }
      function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); }
      function fontOf(w, px) { return w + ' ' + px + 'px ' + FAM; }
      var FAM = getComputedStyle(document.body).fontFamily;
      /** 땅에 남는 자국: 쓰러진 병사 · 포탄 구덩이 · 꽂힌 화살 */
      function drawDecals() {
        decals.forEach(function (d) {
          ctx.save(); ctx.translate(d.x, d.y); ctx.globalAlpha = d.a;
          if (d.kind === 'crater') { ctx.fillStyle = 'rgba(40,30,20,.45)'; ctx.beginPath(); ctx.ellipse(0, 0, 22, 7, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(90,70,40,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -1, 26, 9, 0, 0, 7); ctx.stroke(); }
          else if (d.kind === 'arrow') { ctx.strokeStyle = 'rgba(50,35,20,.7)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(d.r * 7, -9); ctx.stroke(); }
          else { ctx.rotate(d.r); ctx.fillStyle = d.me ? 'rgba(30,45,80,.55)' : 'rgba(80,35,25,.55)'; ctx.fillRect(-7, -2.5, 14, 5); ctx.fillStyle = 'rgba(60,40,30,.5)'; ctx.beginPath(); ctx.arc(9, 0, 3, 0, 7); ctx.fill(); }
          ctx.restore();
        });
      }
      function addDecal(kind, x, y, extra) { decals.push(Object.assign({ kind: kind, x: x, y: y, a: 1, r: U.rf(-0.6, 0.6) }, extra || {})); if (decals.length > 90) decals.shift(); }
      /** 말풍선 (부대 머리 위) */
      function bubble(u, text, life) {
        if (!u || opt.fastEnd) return;
        fx = fx.filter(function (b) { return !(b.kind === 'bubble' && b.u === u); });
        fx.push({ kind: 'bubble', u: u, text: text, t: 0, life: life || 1.6 });
      }
      function shout(u, kind, p) { if (u && (p == null || U.chance(p))) bubble(u, U.pick(SHOUT[kind] || SHOUT.attack)); }
      function drawWorldFx() {
        fx.forEach(function (e) {
          var k2 = e.t / e.life; if (e.t < 0) return;
          if (WFX && WFX.draw(ctx, e)) return;
          if (['ball', 'arrow', 'shot', 'stone', 'javelin', 'dart', 'boomerang'].indexOf(e.kind) >= 0) {
            var gx = e.x0 + (e.x1 - e.x0) * k2, gy = e.y0 + (e.y1 - e.y0) * k2;
            var arc = e.kind === 'ball' ? 120 : e.kind === 'shot' || e.kind === 'dart' ? 4 : e.kind === 'javelin' ? 32 : 60;
            var px = gx, py = gy - Math.sin(k2 * Math.PI) * arc;
            if (e.kind !== 'shot') { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(gx, gy + 26, e.kind === 'ball' ? 7 : 4, e.kind === 'ball' ? 2.5 : 1.5, 0, 0, 7); ctx.fill(); }   // 땅 그림자
            if (e.kind === 'ball') { ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(px, py, 5.5, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,160,60,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - (e.x1 - e.x0) * 0.04, py + 6); ctx.stroke(); }
            else if (e.kind === 'arrow' || e.kind === 'javelin' || e.kind === 'dart') {
              var ang = Math.atan2((e.y1 - e.y0) - Math.cos(k2 * Math.PI) * arc * Math.PI, e.x1 - e.x0), len = e.kind === 'javelin' ? 34 : e.kind === 'dart' ? 9 : 16;
              ctx.save(); ctx.translate(px, py); ctx.rotate(ang); ctx.strokeStyle = '#694d2c'; ctx.lineWidth = e.kind === 'javelin' ? 2 : 1.3;
              ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-len, 0); ctx.stroke(); ctx.fillStyle = '#cad2cb'; ctx.beginPath(); ctx.moveTo(3, 0); ctx.lineTo(-3, -2); ctx.lineTo(-3, 2); ctx.fill();
              if (e.kind === 'arrow') { ctx.strokeStyle = '#d6c49e'; ctx.beginPath(); ctx.moveTo(-len, -3); ctx.lineTo(-len + 5, 0); ctx.lineTo(-len, 3); ctx.stroke(); } ctx.restore();
            }
            else if (e.kind === 'stone') { ctx.fillStyle = '#81796b'; ctx.beginPath(); ctx.ellipse(px, py, 3.3, 2.5, k2 * 8, 0, 7); ctx.fill(); }
            else if (e.kind === 'boomerang') { ctx.save(); ctx.translate(px, py); ctx.rotate(k2 * Math.PI * 9); ctx.strokeStyle = '#ae7c41'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-8, -5); ctx.quadraticCurveTo(0, 2, 8, -5); ctx.stroke(); ctx.restore(); }
            else { ctx.strokeStyle = 'rgba(255,240,180,' + (1 - k2) + ')'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - (e.x1 - e.x0) * 0.06, py - (e.y1 - e.y0) * 0.06); ctx.stroke(); }
          } else if (e.kind === 'smoke') { ctx.fillStyle = 'rgba(232,232,226,' + 0.55 * (1 - k2) + ')'; ctx.beginPath(); ctx.arc(e.x + k2 * 26 * e.d, e.y - k2 * 18, 8 + k2 * 22, 0, 7); ctx.fill(); }
          else if (e.kind === 'dust') { ctx.fillStyle = 'rgba(170,150,110,' + 0.5 * (1 - k2) + ')'; ctx.beginPath(); ctx.arc(e.x + e.vx * e.t, e.y + e.vy * e.t, e.r * (1 + k2 * 1.4), 0, 7); ctx.fill(); }
          else if (e.kind === 'debris') { var dx = e.x + e.vx * e.t, dy = e.y + e.vy * e.t + 420 * e.t * e.t; ctx.fillStyle = 'rgba(60,45,30,' + (1 - k2) + ')'; ctx.fillRect(dx, dy, 3, 3); }
          else if (e.kind === 'flash') { ctx.fillStyle = 'rgba(255,230,140,' + (1 - k2) + ')'; ctx.beginPath(); ctx.arc(e.x, e.y, (e.r || 6) + k2 * 6, 0, 7); ctx.fill(); }
          else if (e.kind === 'boom') { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,' + Math.round(200 - k2 * 150) + ',80,' + (1 - k2) * 0.9 + ')'; ctx.beginPath(); ctx.arc(e.x, e.y, 10 + k2 * 44, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(80,70,60,' + 0.5 * (1 - k2) + ')'; ctx.beginPath(); ctx.arc(e.x, e.y - k2 * 34, 14 + k2 * 32, 0, 7); ctx.fill(); }
          else if (e.kind === 'clash') { ctx.strokeStyle = 'rgba(255,245,200,' + (1 - k2) + ')'; ctx.lineWidth = 2.5; for (var r = 0; r < 8; r++) { var a = r / 8 * 6.28 + e.seed; ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * 6, e.y + Math.sin(a) * 6); ctx.lineTo(e.x + Math.cos(a) * (14 + k2 * 26), e.y + Math.sin(a) * (14 + k2 * 26)); ctx.stroke(); } }
          else if (e.kind === 'slash') { ctx.strokeStyle = 'rgba(255,255,255,' + (1 - k2) + ')'; ctx.lineWidth = 4 * (1 - k2) + 1; ctx.beginPath(); ctx.arc(e.x, e.y, 30, e.a0, e.a0 + Math.min(1, k2 * 3) * 2.2); ctx.stroke(); }
          else if (e.kind === 'ring') { ctx.strokeStyle = 'rgba(' + e.col + ',' + (1 - k2) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(e.x, e.y + 4, 40 + k2 * 40, 12 + k2 * 12, 0, 0, 7); ctx.stroke(); }
          else if (e.kind === 'num') { ctx.font = fontOf(800, e.big ? 28 : 22); ctx.textAlign = 'center'; ctx.lineWidth = 4; var ny = e.y - k2 * 40 - (k2 < 0.15 ? (0.15 - k2) * 60 : 0); ctx.strokeStyle = 'rgba(0,0,0,' + (1 - k2) + ')'; ctx.strokeText(e.text, e.x, ny); ctx.fillStyle = 'rgba(' + e.col + ',' + (1 - k2) + ')'; ctx.fillText(e.text, e.x, ny); }
          else if (e.kind === 'word') {
            var sc = .7 + .3 * Math.min(1, k2 / .1);
            ctx.save(); ctx.translate(e.x, e.y - k2 * 6); ctx.scale(sc, sc);
            ctx.font = fontOf(900, 18); ctx.textAlign = 'center'; ctx.lineWidth = 3.5;
            ctx.globalAlpha = Math.min(1, (1-k2)*2);
            ctx.strokeStyle = '#3c180c'; ctx.strokeText(e.text, 0, 0, 146);
            ctx.fillStyle = 'rgb(255,' + (e.col || '220,60') + ')'; ctx.fillText(e.text, 0, 0, 146); ctx.restore();
          }
          else if (e.kind === 'spike') { ctx.fillStyle = 'rgba(90,60,30,' + (1 - k2) + ')'; for (var sp = 0; sp < 7; sp++) { var sx = e.x - 50 + sp * 16; ctx.beginPath(); ctx.moveTo(sx - 5, e.y + 8); ctx.lineTo(sx, e.y - 14 * Math.min(1, k2 * 4)); ctx.lineTo(sx + 5, e.y + 8); ctx.fill(); } }
          else if (e.kind === 'flag') { var al2 = 1 - k2 * 0.3; ctx.strokeStyle = 'rgba(60,40,20,' + al2 + ')'; ctx.lineWidth = 3; ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(Math.min(1.3, k2 * 4)); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -40); ctx.stroke(); ctx.fillStyle = e.me ? 'rgba(40,70,140,' + al2 + ')' : 'rgba(150,40,30,' + al2 + ')'; ctx.fillRect(0, -40, 22, 14); ctx.restore(); }
          else if (e.kind === 'pop') { var pk = Math.min(1, k2 * 5), py2 = e.u.y - 104 - Math.sin(Math.min(1, k2 * 4) * Math.PI) * 8; ctx.save(); ctx.globalAlpha = k2 > 0.7 ? (1 - k2) / 0.3 : 1; ctx.translate(e.u.x + 44, py2); ctx.scale(pk, pk); ctx.fillStyle = '#d83a20'; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = fontOf(900, 16); ctx.textAlign = 'center'; ctx.fillText('!', 0, 6); ctx.restore(); }
          else if (e.kind === 'bubble') {
            var u2=e.u, pos=position(u2), bx=pos.x, by=pos.y-79, pk2=Math.min(1,k2*6), al3=k2>.8?(1-k2)/.2:1;
            if (u2.n<=0) return;
            var sprite=sprOf(u2);
            if (sprite && (sprite.mounted || sprite.giant)) {
              by=Math.max(20,pos.y-101);
              // 기수 위로 공간이 모자라면 대열 옆으로 비킨다.
              if (pos.y>170) { bx+=u2.side==='me'?82:-82; by=pos.y-75; }
            }
            ctx.save(); ctx.globalAlpha = al3; ctx.translate(bx, by); ctx.scale(pk2, pk2);
            ctx.font = fontOf(800, 14); var bw = ctx.measureText(e.text).width + 18, me2 = u2.side === 'me';
            ctx.fillStyle = me2 ? 'rgba(255,252,240,.96)' : 'rgba(255,236,226,.96)'; ctx.strokeStyle = me2 ? '#2a4a7a' : '#8a2a1a'; ctx.lineWidth = 2;
            rrect(-bw / 2, -14, bw, 26, 9); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-6, 11); ctx.lineTo(0, 20); ctx.lineTo(6, 11); ctx.fill();
            ctx.fillStyle = '#1a1208'; ctx.textAlign = 'center'; ctx.fillText(e.text, 0, 5); ctx.restore();
          }
        });
      }
      /** 화면에 붙는 연출 — 카메라가 다가가도 잘리지 않는다 */
      function drawScreenFx() {
        fxS.forEach(function (e) {
          var k2 = e.t / e.life; if (e.t < 0) return;
          var al = k2 < 0.15 ? k2 / 0.15 : k2 > 0.75 ? (1 - k2) / 0.25 : 1;
          if (e.kind === 'banner') { ctx.font = fontOf(800, 38); ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,10,0,' + al + ')'; ctx.strokeText(e.text, W / 2, 70); ctx.fillStyle = 'rgba(255,226,140,' + al + ')'; ctx.fillText(e.text, W / 2, 70); }
          else if (e.kind === 'flashS') { ctx.fillStyle = 'rgba(' + (e.col || '255,255,255') + ',' + (1 - k2) * (e.a || 0.35) + ')'; ctx.fillRect(0, 0, W, H); }
          else if (e.kind === 'turn') {
            var ty = -30 + Math.min(1, k2 * 6) * 52; ctx.globalAlpha = al; ctx.font = fontOf(800, 20); ctx.textAlign = 'center';
            var tw = ctx.measureText(e.text).width + 40; ctx.fillStyle = 'rgba(20,14,8,.78)'; rrect(W / 2 - tw / 2, ty - 22, tw, 32, 16); ctx.fill();
            ctx.strokeStyle = 'rgba(220,180,90,.9)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#ffe2a0'; ctx.fillText(e.text, W / 2, ty); ctx.globalAlpha = 1;
          } else if (e.kind === 'vs') {
            var sl = Math.min(1, e.t / 0.35), ease = 1 - Math.pow(1 - sl, 3), out = k2 > 0.78 ? (k2 - 0.78) / 0.22 : 0;
            ctx.save(); ctx.globalAlpha = 1 - out;
            ctx.fillStyle = 'rgba(0,0,0,' + 0.35 * (1 - out) + ')'; ctx.fillRect(0, 0, W, H);
            var lx = -W / 2 + ease * W / 2, rx = W - ease * W / 2;
            ctx.fillStyle = 'rgba(28,52,96,.92)'; ctx.beginPath(); ctx.moveTo(lx, H / 2 - 64); ctx.lineTo(lx + W / 2 + 30, H / 2 - 64); ctx.lineTo(lx + W / 2 - 10, H / 2 + 54); ctx.lineTo(lx, H / 2 + 54); ctx.fill();
            ctx.fillStyle = 'rgba(120,28,20,.92)'; ctx.beginPath(); ctx.moveTo(rx + 30, H / 2 - 64); ctx.lineTo(rx + W / 2, H / 2 - 64); ctx.lineTo(rx + W / 2, H / 2 + 54); ctx.lineTo(rx - 10, H / 2 + 54); ctx.fill();
            ctx.textAlign = 'center'; ctx.fillStyle = '#f6ecd0'; ctx.font = fontOf(800, 28); ctx.fillText(e.a, lx + W / 4, H / 2 - 6); ctx.fillText(e.b, rx + W / 4 + 10, H / 2 - 6);
            ctx.font = fontOf(600, 16); ctx.fillStyle = 'rgba(246,236,208,.85)'; ctx.fillText(e.a2, lx + W / 4, H / 2 + 24); ctx.fillText(e.b2, rx + W / 4 + 10, H / 2 + 24);
            var vk = Math.min(1, Math.max(0, (e.t - 0.3) / 0.2)); ctx.save(); ctx.translate(W / 2 + 10, H / 2 - 4); ctx.scale(0.5 + vk * 0.5 + (1 - vk) * 1.5, 0.5 + vk * 0.5 + (1 - vk) * 1.5); ctx.globalAlpha = vk * (1 - out);
            ctx.font = fontOf(900, 54); ctx.lineWidth = 7; ctx.strokeStyle = '#1a0e04'; ctx.strokeText('VS', 0, 18); ctx.fillStyle = '#ffd860'; ctx.fillText('VS', 0, 18); ctx.restore();
            ctx.restore();
          }
        });
      }
      /** 전장의 차례·인원과 지금 적용 중인 전술 */
      function drawHud() {
        if (over) return;
        ctx.textAlign = 'left'; ctx.font = fontOf(700, 14);
        var txt;
        if (phase === 'fight') {
          var tot = U.sum(mine, function (u) { return u.n; }), et = U.sum(foes, function (u) { return u.n; });
          txt = '제 ' + turnNo + ' 차례 · 아군 ' + tot + ' · 적 ' + et + (weather === 'rain' ? ' · 비' : weather === 'heat' ? ' · 더위' : '') + (fogT > 0 ? ' · 안개' : '') + (HOLD ? ' · 빠져나가기까지 ' + Math.max(0, HOLD - rounds) : '');
        } else txt = (TERR_NAME[terr] || terr) + (weather === 'rain' ? ' · 비' : weather === 'heat' ? ' · 더위' : ' · 맑음') + ' · 아군 ' + P0 + ' · 적 ' + (scouted ? foe0 : '약 ' + Math.max(5, Math.round(foe0 / 5) * 5));
        var tw = ctx.measureText(txt).width + 22;
        ctx.fillStyle = 'rgba(16,12,8,.62)'; rrect(10, 10, tw, 26, 13); ctx.fill(); ctx.fillStyle = '#f2e7cc'; ctx.fillText(txt, 21, 28);
        // 갖춘 전술 · 특기 효과 (2026-12-10)
        var tl = formTactics().map(function (x) { return x; });
        if (rallyE) tl.push('응원 ×' + rallyE.k); if (shieldE) tl.push('방패 ×' + shieldE.k); if (curse) tl.push('적 약화'); if (silenceT > 0) tl.push('적 특기 봉쇄 ' + silenceT);
        if (tl.length) { ctx.font = fontOf(700, 12); var tt = '전술 · ' + tl.join(' · '), ttw = ctx.measureText(tt).width + 20; ctx.fillStyle = 'rgba(60,40,10,.66)'; rrect(10, 40, ttw, 21, 10); ctx.fill(); ctx.fillStyle = '#ffe2a0'; ctx.fillText(tt, 20, 55); }
      }
      function draw() {
        var t = motionClock;
        var bg = TERR_BG[terr] || TERR_BG.grass;
        ctx.save();
        if (shakeT > 0 && S().settings.shake !== false) ctx.translate(U.rf(-1, 1) * shakeT * 14, U.rf(-1, 1) * shakeT * 10);
        if (cam && cam.t > 0) { var z = 1 + (cam.z - 1) * Math.min(1, (cam.life - cam.t) / 0.25, cam.t / 0.3); ctx.translate(cam.x, cam.y); ctx.scale(z, z); ctx.translate(-cam.x, -cam.y); }
        if (bgImg && I) {
          terrainArt.background(ctx, bgImg);
          var shade = ctx.createLinearGradient(0, 0, 0, H);
          shade.addColorStop(0, 'rgba(10,14,20,.02)'); shade.addColorStop(0.62, 'rgba(18,12,8,.03)'); shade.addColorStop(1, 'rgba(18,10,6,.12)');
          ctx.fillStyle = shade; ctx.fillRect(-20, -20, W + 40, H + 40);
        } else {
          var horizon = LFX.terrain.floor.horizon / H;
          var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#9ab8d0'); g.addColorStop(horizon, '#c8d6d8'); g.addColorStop(horizon + .01, bg[0]); g.addColorStop(1, bg[1]);
          ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
          var rng = U.makeRng(11);
          for (var i = 0; i < 70; i++) { ctx.fillStyle = 'rgba(0,0,0,' + rng() * 0.07 + ')'; ctx.fillRect(rng() * W, H * 0.25 + rng() * H * 0.75, 3 + rng() * 20, 2); }
        }
        terrainArt.ground(ctx);
        drawField(t);
        drawDecals();
        WFX.drawFires(ctx, fires);
        // 적의 다음 행동이 겨누는 곳 (점선)
        if (phase === 'fight' && revealed && !over) {
          ctx.save(); ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t * 20; ctx.lineWidth = 1.5;
          alive(foes).forEach(function (u) { var o = u.intent; if (!o || !o.target || o.target.n <= 0) return; ctx.strokeStyle = 'rgba(255,110,80,' + (hover === u ? 0.9 : 0.4) + ')'; ctx.lineWidth = hover === u ? 2.5 : 1.5; ctx.beginPath(); ctx.moveTo(u.x, u.y - 30); ctx.lineTo(o.target.x, o.target.y - 30); ctx.stroke(); });
          if (sel && sel.ord && sel.ord.target && sel.ord.target.n > 0) { ctx.strokeStyle = 'rgba(120,220,255,.8)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(sel.x, sel.y - 30); ctx.lineTo(sel.ord.target.x, sel.ord.target.y - 30); ctx.stroke(); }
          ctx.restore();
        }
        fallen.forEach(drawFallen);
        mine.concat(foes).slice().sort(function (a,b) { return position(a).y-position(b).y; }).forEach(function (u) { drawUnit(u,t); });
        mine.concat(foes).forEach(drawName);
        drawWorldFx();
        drawWeather(t);
        ctx.restore();
        // 가장자리를 어둡게 (영화처럼)
        var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.62);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.28)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
        if (finalRes === 'win') { ctx.fillStyle = 'rgba(255,214,120,' + (0.1 + 0.04 * Math.sin(t * 2)) + ')'; ctx.fillRect(0, 0, W, H); }
        else if (finalRes === 'lose') { ctx.fillStyle = 'rgba(30,30,40,.35)'; ctx.fillRect(0, 0, W, H); }
        drawScreenFx();
        drawHud();
      }
      function banner(text, life) { fxS = fxS.filter(function (e) { return e.kind !== 'banner'; }); fxS.push({ kind: 'banner', text: text, t: 0, life: life || 1.3 }); }
      function flashScreen(col, a, life) { fxS.push({ kind: 'flashS', col: col, a: a, t: 0, life: life || 0.3 }); }
      function focus(x, y, life) { cam = { x: x, y: y, z: 1.28, t: life || 1.3, life: life || 1.3 }; }
      var last = performance.now(), live = true, drawClock = {};
      function loop() {
        if (!live) return;
        var now = performance.now();
        if (UI.scenePaused(win.back)) { last = now; requestAnimationFrame(loop); return; }
        if (!G.Game.frameDue(drawClock, now)) { requestAnimationFrame(loop); return; }
        var dt0 = Math.min(0.05, (now - last) / 1000); last = now;
        advance(dt0);
        draw();placePop();
        requestAnimationFrame(loop);
      }
      function advance(dt0) {
        var motionDt = dt0 * motionRate();
        var dt = cam && cam.t > 0 ? motionDt * 0.4 : motionDt;   // 결정적인 순간에는 느리게
        if (freezeT > 0) { freezeT -= motionDt; dt = 0; }     // 세게 맞는 순간 아주 잠깐 멈춘다 (타격감)
        if (cam) { cam.t -= motionDt; if (cam.t <= 0) cam = null; }
        motionClock+=dt;
        fallen=fallen.filter(function(d){
          d.t+=dt; return d.t<d.duration+MFX.fall.hold+MFX.fall.fade;
        });
        mine.concat(foes).forEach(function (u) {
          if (u.tx != null && dt > 0 && !u.rush && (u.n>0 || (u.fleeCount && u.fade>0))) {
            var sp = Math.min(1, dt * (u.march ? 1.6 : 4)), dx = (u.tx - u.x) * sp, dy = (u.ty - u.y) * sp;
            var distance = Math.hypot(dx, dy);
            u.x += dx; u.y += dy; u.walked = (u.walked || 0) + distance; u.moveSpeed = distance / dt;
            u.moveBack = dx / dt * (u.side === 'me' ? 1 : -1) < -MFX.backSpeed;
            if (u.march && Math.abs(u.tx - u.x) < 6) u.march = false;
          }
          if (u.hitT > 0) u.hitT = Math.max(0, u.hitT - dt * 2.5);
          if (u.rush) {
            if(u.rush.t<LFX.chargeContact+MFX.contactHold)aimRush(u);
            u.rush.t += dt;
            if (u.rush.t >= (u.rush.heavy?MFX.heavyLoad:MFX.load) && u.rush.t < LFX.chargeContact && (u.rush.dustAt == null || u.rush.t - u.rush.dustAt >= LFX.chargeDustGap)) {
              u.rush.dustAt = u.rush.t; var off = rushOff(u), face = u.side === 'me' ? 1 : -1;
              WFX.push(fx, { kind: 'dust', x: u.x + off[0] - face * 24, y: u.y + off[1] + 3, vx: -face * 30, vy: -5, r: clsOf(u) === 'elephant' ? 15 : 8, t: 0, life: LFX.dustLife });
            }
            if (u.rush.t > LFX.chargeLife) u.rush = null;
          }
          if (u.act) u.actT = (u.actT || 0) + dt;
          if (u.n <= 0 && u.fade > 0) u.fade = Math.max(0, u.fade - dt * 1.2);
        });
        fx.forEach(function (e) { if(e.target)trackRound(e);e.t += dt; }); fx = fx.filter(function (e) { return e.t < e.life; });
        wakeBattle();
        WFX.stepFires(fires, dt, weather === 'rain');
        fxS.forEach(function (e) { e.t += dt0; }); fxS = fxS.filter(function (e) { return e.t < e.life; });
        if (shakeT > 0) shakeT = Math.max(0, shakeT - dt * 2.2);

      }
      requestAnimationFrame(loop);
      G.Games._landDebug = { mine: mine, foes: foes, step: function (n) { for (var i = 0; i < (n || 1); i++) { mine.concat(foes).forEach(function (u) { if (u.tx != null) { u.x = u.tx; u.y = u.ty; } }); fx.forEach(function (e) { e.t += 0.1; }); } draw(); }, draw: draw, tier: tierOf, sprite: sprOf,
        state: function () { return { phase: phase, turn: turnNo, formation: formation, weather: weather, feat: feat, revealed: revealed, scouted: scouted, used: used, sel: sel, captured: captured }; },
        run: function () { return turn(); }, setOrder: function (u, act, tg) { setOrder(u, act, tg); }, plan: function () { planEnemy(); },
        advance:advance, clock:function(){return motionClock;}, fallen:function(){return fallen;}, position:position,
        pose:function(u,i){return soldierPose(u,actOf(u),weaponMotion(weaponOf(u)),sprOf(u),i||0,motionClock);},
        scale:spriteScale, motion: actOf, weapon: weaponOf, strike: strike, special: runSpecial, effects: function () { return fx; },
        fires: function () { return fires; }, close: function () { finishBattle({ res: 'skip', dead: 0, back: 0, left: P0, spoils: {} }); },
        // 부대장·특기·전술 (2026-12-10)
        skill: skOf, canSkill: function (u) { return canSkill(u); }, toggleSkill: function (u) { toggleSkill(u); }, useSkill: function (u) { return useSkill(u); }, cmdStat: cmdStat, tactics: function () { return formTactics(); },
        regroup: function (k) { regroup(k); }, autoCmdr: function () { autoCmdr(); }, execOrder: function () { return execOrder(); }, start: function () { start(); },
        fx2: function () { return { silenceT: silenceT, foeG: foeG, lootGold: lootGold, shield: shieldE, rally: rallyE, curse: curse, hits: hits.length, autoSk: autoSk, used: skUsed }; }, setAutoSk: function (v) { autoSk = !!v; }, setFoeG: function (v) { foeG = v; } };

      // ------------------------------------------------ 힘 계산
      function myMul(u) {
        var m = 1 - Math.min(0.5, f.fatigue / 250);
        if (u.ally) return m;
        if (u.type === 'inf' || u.type === 'adm') m *= 1 + sk('sword') * 0.08;
        if (u.type === 'cav') m *= (1 + sk('sword') * 0.08) * (1 + G.Mounts.combat(S().loc.mount, P0) * 0.6);
        if (u.type === 'gun') m *= 1 + sk('shoot') * 0.1;
        if (u.type === 'art') m *= 1 + sk('gun') * 0.1;
        if (u.type === 'drg') m *= (1 + sk('shoot') * 0.1) * (1 + G.Mounts.combat(S().loc.mount, P0) * 0.3);
        if (u.type === 'adm') m *= 1 + R.atk() / 40;
        if (u.up) m *= u.type === 'adm' ? 2 : 1.4;
        return m;
      }
      /** 지휘관이 더하는 힘 (부대 하나) */
      function cmdrK(u) {
        if (!u.cmdr) return 1;
        var m = mateRow(u.cmdr), d = G.MATE[u.cmdr]; if (!m || !d) return 1;
        var c = K.cmdr || {}, skId = (TYPES[u.type] && TYPES[u.type].sk) || 'sword';
        // 솜씨 한 단계마다 +7% × 부대장 능력치 (병종마다 주·보조 능력 — cmdStat). 예전엔 무력만 더했다
        var k = (1 + R.mateSkill(m, skId) * (c.sk || 0.07)) * cmdStat(u).atk;
        var ms = msk(u);
        if (ms) {
          var r = reachOf(u);
          if (ms.kind === 'melee' && (r === 'melee' || r === 'cav')) k *= ms.k * (ms.vs && ms.vs[e.kind] ? ms.vs[e.kind] / ms.k : 1);
          if (ms.kind === 'shot' && isGunUnit(u)) k *= ms.k;
          if (ms.kind === 'art' && u.type === 'art') k *= ms.k;
        }
        return k;
      }
      function allK() {
        var k = 1;
        anyMsk('all').forEach(function (ms) { if (!ms.region || ms.region.indexOf(regKey) >= 0) k *= ms.k; });
        if (cryOn) k *= 1.2;
        return k;
      }
      function kitK(u) {
        var cv = kit(), kk = K.kitK || {}, v = 1;
        if (isGunUnit(u)) v = 1 + (kk.musket || 0) * cv('musket', U.sum(mine.filter(function (x) { return isGunUnit(x) && x.n > 0; }), function (x) { return x.n; }));
        return v * gearK(u);
      }
      /** 지닌 발명품·무기 (2026-12-10 「레오나르도 다 빈치 발명품이 전장에서 효과 있게 · 화차」 — G.BALANCE.navalGear.land): 거북 전차 → 제독대 · 서른세 개의 총열 → 총병 · 신기전 화차 → 포병 */
      function gearK(u) {
        var LG = (G.BALANCE.navalGear || {}).land || {}, has1 = function (id) { return !!(R.hasItem && R.hasItem(id)); };
        if (u.type === 'adm' && has1('leo_tank')) return LG.tank || 1;
        if (u.type === 'gun' && has1('leo_organ')) return LG.organ || 1;
        if (u.type === 'art' && has1('hwacha')) return LG.hwacha || 1;
        return 1;
      }
      // ------------------------------------------------ 전술 (편성) — 조정값 G.BALANCE.landwar.tac
      function pikeSq(u) { return u.type === 'inf' && !u.ally && alive(mine).some(function (o) { return o !== u && o.type === 'inf' && !o.ally && o.line === u.line && Math.abs(o.lane - u.lane) === 1; }); }
      function tercioOn(u) { return isGunUnit(u) && alive(mine).some(function (o) { return o.type === 'inf' && ((o.line === u.line && Math.abs(o.lane - u.lane) === 1) || (o.line === u.line - 1 && o.lane === u.lane)); }); }
      function wonangOn(u) { var mx = TK.wonangMax || 12; return u.type === 'inf' && !u.ally && u.n <= mx && alive(mine).filter(function (o) { return o.type === 'inf' && !o.ally && o.n <= mx; }).length >= 2; }
      function cavN() { return alive(mine).filter(function (o) { return o.type === 'cav'; }).length; }
      function samsuOn() { var ts = {}; alive(mine).forEach(function (o) { if (!o.ally && o.type !== 'adm') ts[o.type] = 1; }); return Object.keys(ts).length >= 3; }
      function wagonOn() { return mountInfo().id === 'wagon' && (S().loc.mount || {}).n > 0; }
      /** 지금 갖춘 편성 전술 이름 (위 왼쪽 · 편성 안내) */
      function formTactics() {
        var out = [], al = alive(mine);
        if (al.some(pikeSq)) out.push('장창 방진');
        if (al.some(tercioOn)) out.push('테르시오');
        if (phase === 'fight' && al.some(function (u) { return isGunUnit(u) && u.ord && u.ord.act === 'guard'; })) out.push('방책 사격');
        if (samsuOn()) out.push('삼수병');
        if (al.some(wonangOn)) out.push('원앙진');
        if (wagonOn()) out.push('마차 요새');
        if (cavN() >= 2) out.push('팔기 포위');
        if (woodsy() && al.some(isGunUnit)) out.push('산병 전술');
        if (al.some(function (u) { return u.type === 'drg'; })) out.push('용기병');
        return out;
      }
      /** 우리 편이 칠 때 붙는 배수 — 편성 전술 · 응원 특기 */
      function tacAtk(att, def, ranged) {
        var k = 1;
        if (att.ally) return rallyE ? rallyE.k : 1;
        if (rallyE) k *= rallyE.k;
        if (samsuOn()) k *= TK.samsu || 1.1;
        if (!ranged && wonangOn(att)) k *= (TK.wonang || [1.2])[0];
        if (att.type === 'cav' && eff(def) >= 1 && cavN() >= 2) k *= TK.banner || 1.3;
        if (isGunUnit(att) && woodsy()) k *= (TK.ranger || [1.25])[0];
        return k;
      }
      /** 우리 편이 맞을 때 붙는 배수 — 부대장 체력·매력 · 편성 전술 · 방패 특기 */
      function tacDef(att, def, ranged) {
        var k = cmdStat(def).def, r = reachOf(att);
        if (def.type === 'inf' && clsOf(att) === 'cav' && pikeSq(def)) k *= TK.pikeSquare || 0.7;
        if ((r === 'melee' || r === 'cav') && tercioOn(def)) k *= TK.tercio || 0.6;
        if (wonangOn(def)) k *= (TK.wonang || [1, 0.9])[1];
        if (def.stance === 'guard' && wagonOn()) k *= TK.wagon || 0.7;
        if (ranged && isGunUnit(def) && woodsy()) k *= (TK.ranger || [1, 0.8])[1];
        if (shieldE) k *= shieldE.k;
        if (def.taunt) k *= def.taunt;
        return k;
      }
      /** 공격 순서 전술 — 같은 차례에 같은 적을 먼저 친 부대를 보고 정한다 (hits) */
      function orderTac(u, t, mode) {
        var out = { k: 1, names: [], noCounter: false, stun: false, capture: false };
        if (u.side !== 'me' || u.ally) return out;
        var prev = hits.filter(function (h) { return h.t === t && h.u !== u; }), r = reachOf(u);
        if ((r === 'melee' || r === 'cav') && prev.some(function (h) { return h.ranged; })) {
          out.k *= TK.pikeShot || 1.5; out.names.push('파이크 앤 샷');
          if (u.type === 'cav' && e.kind === 'native' && !t.leader) { out.stun = true; out.names.push('말과 천둥'); }
        }
        if (isGunUnit(u)) {
          var c = prev.filter(function (h) { return h.gun; }).length, sv = TK.salvo || [1.25, 1.5];
          if (c >= 1) { out.k *= c >= 2 ? sv[1] : sv[0]; out.names.push(c >= 2 ? '산단사격' : '일제 사격'); }
        }
        if (t.leader && prev.length) { out.k *= TK.capture || 1.5; out.capture = true; out.names.push('적장 생포'); }
        if (u.type === 'cav' && mode === 'attack' && (alive(mine).some(isGunUnit) || kit()('musket', u.n) >= 0.3)) { out.noCounter = true; out.names.push('카라콜'); }
        return out;
      }
      function powOf(u) {
        if (u.side === 'en') return u.pow;
        return TYPES[u.type].pow * myMul(u) * cmdrK(u) * kitK(u) * allK();
      }
      function isGunLike(u) { return u.side === 'me' ? (u.type === 'gun' || u.type === 'art' || u.type === 'drg') : (u.look === 'musket' || u.look === 'cannon' || u.cls === 'art' || (u.special && (u.special.ability === 'volley' || u.special.ability === 'rocket'))); }
      function dmgK(att, def) {
        var k = vsK(att, def), r = reachOf(att), ranged = r === 'shot' || r === 'art', ln = def.lane;
        if (def.stance === 'guard') k *= K.guard || 0.5;
        if (att.stance === 'charge') k *= (K.charge || [1.5])[0] * (att.chargeK || 1);
        if (def.stance === 'charge') k *= (K.charge || [1.5, 1.4])[1] * (def.chargeRisk || 1);
        if (ranged) {
          if (feat[ln] === 'woods') k *= K.woods || 0.7;
          if (feat[att.lane] === 'hill' && hillSide[att.lane] === att.side) k *= (K.hill || [1.25])[0];
          if (weather === 'rain') k *= isGunLike(att) ? ((K.rain || {}).gun || 0.5) : ((K.rain || {}).bow || 0.8);
          if (fogT > 0) k *= K.fog || 0.6;
        } else {
          if (feat[ln] === 'hill' && hillSide[ln] === def.side) k *= (K.hill || [1, 0.8])[1];
          if (feat[att.lane] === 'stream' || feat[ln] === 'stream') k *= K.stream || 0.7;
        }
        if (weather === 'heat') k *= Math.max(0.65, 1 - (K.heat || 0.05) * Math.max(0, turnNo - 1));
        if (att.side === 'me' && isGunUnit(att) && ammoT > 0) k *= 0.6;
        if (att.side === 'me' && turnNo === 1) k *= ambushBonus;
        if (def.side === 'me') {
          if (formation === 'deep' && clsOf(att) === 'cav') k *= (K.deep || {}).cav || 0.7;
          if (!ranged) { var cv = kit(); k *= 1 - ((K.kitK || {}).armor || 0.2) * cv('armor', U.sum(mine.filter(function (x) { return x.n > 0 && (x.type === 'inf' || x.type === 'cav' || x.type === 'adm'); }), function (x) { return x.n; })); }
          anyMsk('guardall').forEach(function (ms) { k *= ms.k; });
          var gm = msk(def); if (gm && gm.kind === 'guard') k *= gm.k;
          if (def.type === 'adm') k *= (1 - Math.min(0.5, R.def() / 30)) * (def.up ? 0.5 : 1);
        }
        if (att.side === 'me' && att.type === 'inf' && clsOf(def) === 'cav') k *= 1 + ((K.kitK || {}).pike || 0.4) * kit()('pike', U.sum(mine.filter(function (x) { return x.type === 'inf' && x.n > 0; }), function (x) { return x.n; }));
        if (def.side === 'en' && def.leader) { k *= 0.5; if (!att._cap && alive(foes).filter(function (u) { return !u.leader; }).length >= 2) k *= 0.5; }   // 우두머리는 날랜 호위병 — 다른 적이 둘 넘게 남아 있으면 더 단단하다 (적장 생포 전술이면 호위가 흩어진다)
        if (att.side === 'me' && turnNo === 1 && hakaT) k *= 0.85;
        if (att.side === 'me' && isGunUnit(att) && formation === 'deep') k *= (K.deep || {}).gun || 1.1;
        // 부대장 · 전술 · 특기 (2026-12-10)
        if (att.side === 'me') k *= tacAtk(att, def, ranged);
        if (def.side === 'me') k *= tacDef(att, def, ranged);
        if (att.side === 'en') { if (curse) k *= curse.k; if (att.weakT > 0) k *= 0.8; if (foeRallyK) k *= foeRallyK; }
        return k;
      }
      var hakaT = false;
      function kills(att, def, extra) {
        var base = Math.max(1, att.n) * powOf(att) * U.rf(0.2, 0.3) * dmgK(att, def) * (extra || 1);
        if (G.SkillCombos) base *= G.SkillCombos.factor(att.side === 'me' ? 'landPower' : 'landLoss');
        var n = Math.round(base); if (n < 1 && U.chance(base)) n = 1;
        return Math.min(def.n, n);
      }
      function hurt(u, n, big, volley) {
        if (!u || u.n<=0) return;
        var at=position(u);
        if (n<=0) {
          u.act='blocked';u.actT=0;
          fx.push({kind:'num',text:'막음',col:'200,220,255',x:at.x,y:at.y-50,t:0,life:.9});return;
        }
        n=Math.min(n,u.n);
        fallenRanks(u,n,big);
        u.n-=n;u.hitT=.28;u.hardHit=!!big;
        if (big && n >= 3) freezeT = Math.max(freezeT, 0.06);
        if (u.n <= 0) {
          u.n = 0; u.fade = 0; u.rush=null; fx.push({ kind: 'flag', x: at.x, y: at.y, me: u.side === 'me', t: 0, life: 2.4 });
          fx.push({ kind: 'word', text: u.side === 'me' ? unitName(u) + ' 무너짐' : u.name + ' 격파!', col: u.side === 'me' ? '170,150' : '220,60', x: at.x, y: at.y + 26, t: 0, life: 1.4 });
          if (u.side === 'en' && u.leader) { focus(at.x, at.y - 20, 1.4); flashScreen('255,240,200', 0.45, 0.5); }
          else if (u.side === 'en') { var nb2 = alive(foes).filter(function (x) { return !x.leader; })[0]; if (nb2) shout(nb2, 'flee', 0.5); }
          if (u.side === 'en' && !u.leader) routGain(u);
        }
        u.act = 'hurt'; u.actT = 0;
        // 같은 부대의 연속 명중은 한 숫자에 누적한다. 피해 판정과 움찔하는 동작은 매번 처리한다.
        var number=volley && volley.number;
        if (!number) {
          number={kind:'num',sum:0,col:u.side==='me'?'255,140,120':'255,236,160',x:at.x,y:at.y-52,big:big,t:0,life:1.1};
          fx.push(number);
          if (volley) volley.number=number;
        }
        number.sum+=n;number.text='−'+number.sum;
        shakeT = Math.min(1, shakeT + (big ? 0.5 : 0.18));
      }
      // ------------------------------------------------ 특기 게이지
      function gMax() { return GK.max || 5; }
      function addG(u, n) { if (!u || !u.cmdr || u.ally) return 0; var b = u.g || 0; u.g = Math.min(gMax(), b + n); return u.g - b; }
      /** 차례마다 한 칸 (적장도) */
      function gainTurn() {
        alive(mine).forEach(function (u) { addG(u, GK.turn == null ? 1 : GK.turn); });
        if (foeSk() && leaderOf()) foeG = Math.min(gMax(), foeG + (K.foeGauge == null ? 1 : K.foeGauge));
      }
      /** 적 부대가 퇴각(무너짐·달아남)하면 살아 있는 부대장 모두 게이지 한 칸 더 */
      function routGain(f) {
        if (over || phase !== 'fight') return;
        var got = 0;
        alive(mine).forEach(function (u) { if (addG(u, GK.rout == null ? 1 : GK.rout) > 0) { got++; fx.push({ kind: 'num', text: '기세 +1', col: '255,214,110', x: u.x, y: u.y - 96, t: -0.2, life: 1.2 }); } });
        if (got) say((f ? f.name + U.jx(f.name, '이/가') + ' 퇴각했다! ' : '') + '부대장들의 특기 게이지가 한 칸 더 찬다.');
      }
      /** 적 부대 하나를 겁에 질려 달아나게 한다 (퇴각) */
      function routFoe(f, why) {
        if (!f || f.n <= 0) return;
        f.fleeCount=f.n; f.n = 0; f.fade = 1; f.tx = (f.x || W) + 420; f.march = true; f.intent = { act: 'flee' };
        fx.push({ kind: 'word', text: (why || '도주') + '!', col: '220,60', x: f.x, y: f.y - 70, t: 0, life: 1.4 });
        shout(f, 'flee');
        routGain(f);
      }
      /** 치명타: 10%로 피해 ×1.5 — 화면이 번쩍이고 잠깐 멈춘다 */
      function crit(n, t) {
        if (n <= 0 || !U.chance(0.1)) return n;
        fx.push({ kind: 'word', text: '치명타!', x: t.x, y: t.y - 76, t: 0, life: 1 }); flashScreen('255,250,230', 0.3, 0.25); freezeT = 0.12;
        return Math.min(t.n, Math.max(n + 1, Math.round(n * 1.5)));
      }
      function canHit(a, d) {
        if (a.n <= 0 || d.n <= 0) return false;
        if (d.side === 'me' && hiddenMe) return false;
        var r = reachOf(a), da = eff(a), dd = eff(d), lane = Math.abs(a.lane - d.lane);
        if (r === 'melee') return da === 0 && dd === 0 && lane <= 1;
        if (r === 'cav') return da === 0 && dd <= 2 && (dd > 0 || lane <= 1);
        if (r === 'shot') return da + dd <= 2;
        return true;
      }
      function targetsOf(a) { return alive(a.side === 'me' ? foes : mine).filter(function (d) { return canHit(a, d); }); }
      /** 고를 만한 목표: 상성 · 우두머리 · 다친 정도 */
      function bestTarget(a, list) {
        if (!list.length) return null;
        return list.slice().sort(function (p, q) { return score(q) - score(p); })[0];
        function score(t) { return vsK(a, t) * (t.leader ? (alive(foes).filter(function (x) { return !x.leader; }).length >= 2 ? 0.45 : 1.6) : 1) * (1.3 - t.n / Math.max(1, t.n0) * 0.5); }
      }
      function motionRate() { return auto && busy ? LFX.autoMotionRate : 1; }
      function sleep(ms) { return new Promise(function (r) { setTimeout(r, opt.fastEnd ? Math.min(ms, 5) : ms / motionRate()); }); }
      // 동작과 화면을 함께 멈춘다. 배속·일시 정지·결정타 정지 중에도 명중 시각은 전투 시계를 쓴다.
      function waitBattle(test) {
        if(opt.fastEnd)return sleep(5);
        if(!live||over||test())return Promise.resolve();
        return new Promise(function(done){ pending.push({test:test,done:done}); });
      }
      function wakeBattle() {
        pending=pending.filter(function(w){
          if(live&&!over&&!w.test())return true;
          w.done();return false;
        });
      }
      function waitMotion(u,at) {
        return waitBattle(function(){return u.n<=0 || u.actT>=at;});
      }
      function waitProjectiles(list) {
        return waitBattle(function(){return list.every(function(e){return e.t>=e.life;});});
      }
      // 부대 앞뒤 줄 중 한 자리에 도착한다. 이동 중인 표적은 그림과 판정이 같은 지점을 따라간다.
      function sendRound(round,target,index) {
        var sp=sprOf(target),face=target.side==='me'?1:-1;
        var rank=sprLayout(target,sp||{},0,0,face);
        var point=rank[index%rank.length]||[0,0];
        var height=sp && sp.id ? Pose.height(sp) : SFX.unitH;
        round.target=target;round.dx=point[0];round.dy=point[1]-(round.kind==='ball'?Math.min(9,height*.4):height*.46);
        trackRound(round);
        // 연기나 파편이 많더라도 판정에 쓰는 비행체는 끝까지 보존한다.
        if(!WFX.push(fx,round))fx.push(round);
        return round;
      }
      function trackRound(round) {
        var pt=position(round.target);
        round.x1=pt.x+round.dx;round.y1=pt.y+round.dy;
      }
      async function salvo(u,targets,power,damage) {
        beginAttack(u,'ranged',0,LFX.attackLife+targets.length*LFX.volleyGap);
        await waitMotion(u,LFX.release);
        if(!live||over||u.n<=0)return;
        var muzzle=shotOrigins(u,true);
        var balls=targets.map(function(target,i) {
          var o=muzzle[i%muzzle.length], delay=i*LFX.volleyGap;
          WFX.muzzle(fx,o[0],o[1],1,true,delay);
          return sendRound({kind:'ball',x0:o[0],y0:o[1],t:-delay,life:LFX.cannonFlight},target,i);
        });
        if(G.Audio)G.Audio.sfx('cannon');
        for(var i=0;i<balls.length;i++){
          await waitProjectiles([balls[i]]);
          if(!live||over)return;
          var target=targets[i];
          if(target.n>0){
            battleBlast(target,power);
            addDecal('crater',target.x,target.y+8);
            hurt(target,damage(target),true);
          }
        }
      }
      function aimRush(u) {
        var r=u.rush, to=position(r.target), face=r.face;
        var distance=Math.max(0,(to.x-u.x)*face-r.gap);
        r.dx=face*distance;r.dy=to.y-u.y;
      }
      function front(u) {
        var face=u.side==='me'?1:-1, sp=sprOf(u);
        return Math.max.apply(null,sprLayout(u,sp||{},0,0,face).map(function(q){return q[0]*face;}));
      }
      function startRush(u,t,heavy,kind) {
        var face=u.side==='me'?1:-1;
        var gap=MFX.contactGap[heavy?'heavy':kind]||MFX.contactGap.cut;
        var r=u.rush={target:t,face:face,gap:gap+front(u)+front(t),heavy:heavy,t:0,
          curve:(u.lane-t.lane)*MFX.stagger};
        u.attackStart=LFX.chargeContact;u.actLife=LFX.chargeLife;
        aimRush(u);
        return r;
      }
      // ------------------------------------------------ 우리 편 명령
      function autoOrder(u) {
        var ts = targetsOf(u);
        if (u.leader) { var t0 = ts.length ? bestTarget(u, ts) : null; return t0 && eff(u) === 0 ? { act: 'attack', target: t0, auto: true } : { act: 'guard', auto: true }; }
        if (ts.length) return { act: 'attack', target: bestTarget(u, ts), auto: true };
        var r = reachOf(u);
        if (r === 'art') return { act: 'wait', auto: true };
        if (u.line > 0 && [0, 1, 2].some(function (ln) { return cellFree(mine, u.line - 1, ln, u); })) return { act: 'adv', auto: true };
        return { act: r === 'melee' || r === 'cav' ? 'guard' : 'wait', auto: true };
      }
      function setOrder(u, act, tg) {
        if (!u || u.n <= 0) return;
        var o = { act: act, auto: false };
        if (act === 'attack' || act === 'charge') {
          var ts = targetsOf(u);
          o.target = tg && ts.indexOf(tg) >= 0 ? tg : bestTarget(u, ts);
          if (!o.target) { say(unitName(u) + U.jx(unitName(u), '이/가') + ' 닿는 적이 없다 — 전진하거나 다른 명령을 고르자.'); return; }
          if (act === 'charge' && reachOf(u) !== 'melee' && reachOf(u) !== 'cav') o.act = 'attack';
        }
        if (act === 'adv' && u.line === 0) { say('이미 맨 앞줄이다.'); return; }
        if (act === 'back' && u.line === 2) { say('더 물러설 자리가 없다.'); return; }
        u.ord = o; u.seq = ++seqN;   // 명령을 내린 순서대로 친다 (부대 옆 번호)
      }
      /** 이번 차례에 칠 차례: 명령을 내린 부대(내린 순서) → 나머지는 앞줄부터 */
      function execOrder() {
        var al = alive(mine);
        var man = al.filter(function (u) { return u.ord && !u.ord.auto && u.seq; }).sort(function (a, b) { return a.seq - b.seq; });
        var rest = al.filter(function (u) { return man.indexOf(u) < 0; }).sort(function (a, b) { return a.line - b.line; });
        return man.concat(rest);
      }
      /** 이번 차례에 무언가를 하는 부대 — 번호를 붙인다 */
      function acting(u) { var a = mainAct(u); return u.useSk || a === 'attack' || a === 'charge' || (u.type === 'drg' && a === 'adv'); }
      function refreshOrders() { alive(mine).forEach(function (u) { var o = u.ord; if (!o || o.auto || ((o.act === 'attack' || o.act === 'charge') && !(o.target && canHit(u, o.target)))) u.ord = autoOrder(u); }); }

      // ------------------------------------------------ 적의 생각 (다음 차례에 할 일을 미리 정해 보여 준다)
      function weakest(list) { return list.slice().sort(function (a, b) { return a.n - b.n; })[0]; }
      function foeSk() { return SKD && !e.giant ? SKD.FOE[e.kind] || null : null; }
      function leaderOf() { return foes.filter(function (u) { return u.leader && u.n > 0; })[0] || null; }
      function planEnemy() {
        var al = alive(foes), tot = U.sum(al, function (u) { return u.n; });
        var woodsy = terr === 'forest' || terr === 'jungle' || terr === 'mountain';
        al.forEach(function (u) {
          if (stunEn) { u.intent = { act: 'stun' }; return; }
          if (u.stun > 0) { u.intent = { act: 'stun' }; return; }
          var ts = targetsOf(u), t = null, act = 'attack';
          if (ts.length) {
            if (e.kind === 'bandit') t = weakest(ts);
            else if (e.kind === 'native') t = ts.filter(function (x) { return x.type === 'gun' || x.type === 'art'; })[0] || ts.filter(function (x) { return x.lane !== 1; })[0] || weakest(ts);
            else if (e.kind === 'beast') t = U.pick(ts);
            else t = bestTarget(u, ts);
          }
          if (!t) {
            var r = reachOf(u);
            u.intent = r === 'art' || u.line === 0 ? { act: 'wait' } : { act: 'adv' };
            if (u.leader && u.intent.act === 'adv' && alive(foes).filter(function (x) { return !x.leader; }).length) u.intent = { act: 'wait' };   // 우두머리는 부하들 뒤에 있다
            return;
          }
          var ab = abil(u);
          if (e.kind === 'beast' && roared) act = 'charge';
          if (e.kind === 'garrison' && turnNo <= 2 && reachOf(u) === 'melee' && !u.leader) act = 'guard';
          if (e.kind === 'native' && turnNo === 1 && woodsy && reachOf(u) === 'shot' && !hiddenMe) act = 'ambush';
          if (ab === 'volley' && turnNo % 2 === 0) act = 'volley';
          if (ab === 'duel' && !duelDone && (t.cmdr || t.type === 'adm') && reachOf(u) === 'melee') act = 'duel';
          if (ab === 'haka' && turnNo === 1) act = 'haka';
          u.intent = { act: act, target: act === 'guard' || act === 'haka' ? null : t };
        });
        // 짐승의 우두머리: 세 차례마다 울부짖는다 → 다음 차례 모두 돌진
        var L = foes.filter(function (u) { return u.leader && u.n > 0; })[0];
        if (L && e.kind === 'beast' && !roared && turnNo % 3 === 2) L.intent = { act: 'roar' };
        // 도적: 불리하면 두목이 달아날 채비를 한다
        if (L && e.kind === 'bandit' && tot < foe0 * 0.35) L.intent = { act: 'flee' };
        // 적장 특기: 게이지가 차면 쓴다 — 봉쇄(사자후) 중에는 못 쓴다 (2026-12-10)
        var FS = foeSk();
        if (L && FS && foeG >= FS.cost && silenceT <= 0 && !(L.intent && (L.intent.act === 'flee' || L.intent.act === 'stun'))) L.intent = { act: 'fsk', label: FS.name };
        // 확률로 일어나는 일기토 (2026-11-05 사용자 요청 — 조정값 G.BALANCE.landwar.duel): 짐승이 아니면 차례마다 chance로
        //   적장(우두머리, 없으면 가장 큰 근접 부대의 장수)이 우리 장수(제독대·동료가 이끄는 부대)에게 일기토를 청한다. mine 비율만큼은 우리 장수가 먼저 건다.
        //   튜토리얼(opt.skip)·중재(halt)·퇴각 판(hold)에서는 없다 · 한 판에 한 번(duelDone) · 받지 않으면 부대끼리 싸운다 · 이기면 그 적 부대가 무너지고, 지면 우리 부대가 흔들린다 (maybeDuel)
        randDuel = null;
        var DK = K.duel || {};
        if (!duelDone && !opt.fastEnd && !opt.skip && !opt.halt && !HOLD && e.kind !== 'beast' && turnNo >= (DK.from || 2) && U.chance(DK.chance == null ? 0.12 : DK.chance)) {
          var champs = alive(mine).filter(function (u) { return u.type === 'adm' || (u.cmdr && mateRow(u.cmdr)); });
          var rivals = L && !(L.intent && L.intent.act === 'flee') ? [L] : alive(foes).filter(function (u) { return reachOf(u) === 'melee' || reachOf(u) === 'cav'; }).sort(function (a, b) { return b.n - a.n; });
          if (champs.length && rivals.length) {
            var ch = U.pick(champs), rv = rivals[0];
            if (U.chance(DK.mine == null ? 0.35 : DK.mine)) randDuel = { ours: ch, foe: rv };
            else rv.intent = { act: 'duel', target: ch, rand: true };
          }
        }
      }

      // ------------------------------------------------ 버튼
      function btn(parent, label, cls, fn, dis, tip, always) {
        var b = U.el('button', 'btn ' + (cls || ''), label);
        if (dis) { b.classList.add('disabled'); b.disabled = true; }
        if (tip) b.title = tip;
        b.onclick = function () { if (!skipping && (always || (!busy && !over))) fn(); };
        parent.appendChild(b); return b;
      }
      function formInfo() {
        var parts = ['<b>' + (TERR_NAME[terr] || terr) + '</b>'];
        var fts = feat.map(function (x, i) { return x ? ['위', '가운데', '아래'][i] + ' 칸 ' + FEAT_NAME[x] + (x === 'hill' ? (hillSide[i] === 'me' ? '(우리 쪽)' : '(적 쪽)') : '') : null; }).filter(Boolean);
        if (fts.length) parts.push(fts.join(' · '));
        parts.push(weather === 'rain' ? '비 — 총·포가 약하다' : weather === 'heat' ? '더위 — 차례가 갈수록 지친다' : '맑음');
        var kk = G.LandKit ? G.LandKit.summary(P0) : '';
        return parts.join(' · ') + (kk ? '<br><small>장비: ' + kk + '</small>' : '');
      }
      function foeSummary() {
        if (!scouted) return '적 편성은 아직 모른다 — 약 ' + Math.max(5, Math.round(foe0 / 5) * 5) + (e.kind === 'beast' ? '마리' : '명') + (scoutTried ? '' : ' (정찰하면 알 수 있다)');
        return '적: ' + foes.map(function (u) { return (u.leader ? '★' : '') + u.name + ' ' + u.n + (u.special ? ' — ' + u.special.desc : ''); }).join(' · ');
      }
      function scoutP() { return U.clamp(0.45 + sk('survey') * 0.12 + (G.Mounts.scout ? G.Mounts.scout(S().loc.mount, P0) * 0.3 : 0) + STAFF, 0.1, 0.95); }
      function ambushFormP() { return U.clamp((TERR_AMBUSH[terr] || 0.45) + sk('survey') * 0.04 + STAFF, 0.1, 0.95); }
      function maxTroops() { var rest = U.sum(troops(), function (u) { return u.n; }); return Math.max(1, Math.min(MAXU, Math.floor(rest / 2))); }
      /** 부대 수를 바꾼다 — 대원을 고르게 다시 나누고, 앞 부대들의 병종·부대장은 그대로 둔다 */
      function regroup(k) {
        var adm = mine.filter(function (u) { return u.leader; })[0], old = troops(), rest = U.sum(old, function (u) { return u.n; });
        k = U.clamp(k, 1, maxTroops()); if (k === old.length) return;
        var out = [], cap = mountInfo().ride, mi4 = mountInfo(), artSeen = false;
        for (var i = 0; i < k; i++) {
          var n = Math.floor(rest / k) + (i < rest % k ? 1 : 0), o = old[i];
          out.push({ side: 'me', type: o ? o.type : (i % 2 ? 'gun' : 'inf'), n: n, n0: n, cmdr: o ? o.cmdr : null });
        }
        out.forEach(function (u) {
          if (u.type === 'cav' || u.type === 'drg') { if (cap >= u.n && !(u.type === 'drg' && mi4.id === 'elephant')) { cap -= u.n; u.ride = mi4.name; } else u.type = 'inf'; }
          if (u.type === 'art') { if (artSeen || !guns) u.type = 'inf'; artSeen = true; }
          u.up = upgraded(u.type);
        });
        mine.length = 0; out.forEach(function (u) { mine.push(u); }); mine.push(adm);
        if (sel && mine.indexOf(sel) < 0) sel = null;
        arrange(); place(); formBar();
      }
      /** 전술 안내 창 — 병종 조합(편성)과 공격 순서 */
      function tacticsWindow() {
        var T = (SKD && SKD.TACTICS) || [], have = formTactics();
        var row = function (x) { return '<tr' + (have.indexOf(x.name) >= 0 ? ' class="on"' : '') + '><td><b>' + x.name + '</b></td><td>' + x.cond + '</td><td>' + x.eff + '</td><td><small>' + x.hist + '</small></td></tr>'; };
        var h = '<div class="lw-tac"><p>부대 옆 번호가 공격 순서다 — <b>명령을 내린 순서대로</b> 치고, 명령하지 않은 부대는 앞줄부터 친다. 같은 적을 어떤 순서로 치느냐에 따라 전술이 붙는다.</p>' +
          '<h4>공격 순서</h4><table class="gb-table"><tbody>' + T.filter(function (x) { return x.type === 'order'; }).map(row).join('') + '</tbody></table>' +
          '<h4>병종 조합 (편성)</h4><table class="gb-table"><tbody>' + T.filter(function (x) { return x.type !== 'order'; }).map(row).join('') + '</tbody></table>' +
          '<p><small>금빛 줄은 지금 갖춘 전술. 부대장의 특기 게이지는 차례마다 한 칸, 적 부대가 퇴각하면 한 칸 더 찬다.</small></p></div>';
        UI.window({ title: '육상전 전술', icon: 'sword', width: 820, html: h, buttons: [{ label: '닫기', value: 0 }] });
      }
      function formBar() {
        btns.innerHTML = '';
        var row = U.el('div', 'lw-row lw-main');
        var seg = U.el('div', 'lw-seg');
        [['line', '횡대', '앞줄에 셋 — 고르게 싸운다'], ['deep', '종심', '근접 부대를 앞에, 총병은 가운데, 포는 뒤 — 기병 돌격을 ×0.7로 받고 총병 ×1.1'], ['ambush', '매복 대기 <small>' + Math.round(ambushFormP() * 100) + '%</small>', '숨어서 기다린다 — 통하면 첫 차례에 적이 우리를 찾지 못하고 우리 공격 ×1.5 (숲·밀림·산에서 잘 통한다)']].forEach(function (x) {
          var b = btn(seg, x[1], 'small' + (formation === x[0] ? ' on' : ' ghost'), function () { formation = x[0]; arrange(); place(); formBar(); }, false, x[2]);
          if (formation === x[0]) b.classList.add('on');
        });
        row.appendChild(U.el('span', 'lw-lbl', '진형'));
        row.appendChild(seg);
        // 부대 수 (= 부대장 수, 최대 G.BALANCE.landwar.units) · 부대장 자동 · 전술 안내 (2026-12-10)
        var nT = troops().length, seg2 = U.el('div', 'lw-seg');
        btn(seg2, '−', 'small ghost', function () { regroup(nT - 1); }, nT <= 1, '부대를 하나 줄인다 (대원은 남은 부대에 나눈다)');
        seg2.appendChild(U.el('span', 'btn small ghost lw-cnt', '부대 ' + nT));
        btn(seg2, '+', 'small ghost', function () { regroup(nT + 1); }, nT >= maxTroops(), '부대를 하나 늘린다 — 부대마다 부대장을 세울 수 있다 (최대 ' + MAXU + ')');
        row.appendChild(seg2);
        if (cmdrPool.length) btn(row, '부대장 자동', 'small ghost', function () { autoCmdr(); unitBar(); formBar(); say('부대장을 병종에 맞춰 세웠다 — ' + troops().map(function (u) { return unitName(u) + ' ' + (u.cmdr ? G.MATE[u.cmdr].name.split(' ')[0] : '없음'); }).join(' · ')); }, false, '병종마다 능력치·솜씨가 맞는 부하를 부대장으로 세운다');
        btn(row, '전술', 'small ghost', tacticsWindow, false, '병종 조합과 공격 순서에 따라 붙는 전술 버프');
        btn(row, '정찰한다 <small>' + Math.round(scoutP() * 100) + '%</small>', 'small' + (scoutTried ? ' ghost' : ''), function () {
          scoutTried = true;
          if (U.chance(scoutP())) { scouted = true; say('정찰병이 돌아왔다 — ' + foeSummary()); foes.forEach(function (u) { if (u.special) fx.push({ kind: 'pop', u: u, t: 0, life: 1.6 }); }); }
          else say('정찰병이 적에게 들켜 쫓겨 왔다. 편성은 알아내지 못했다.');
          formBar();
        }, scoutTried, '측량 솜씨·탈것이 좋을수록 잘 된다 (한 번)');
        var parl = cmdrPool.some(function (m) { var k = LD().MATE_SKILL[m.id]; return k && k.kind === 'parley'; });   // 통역할 동료(마리나)가 함께 있으면
        if (parl && e.kind === 'native' && !parleyTried && opt.flee !== false) btn(row, '말로 달랜다', 'small', function () {
          parleyTried = true; var p = U.clamp(0.45 + sk('speech') * 0.1, 0.1, 0.9);
          if (U.chance(p)) { say('통역이 원주민의 말로 싸울 뜻이 없다고 전하자, 그들이 창을 내렸다.'); end('truce'); return; }
          say('말이 통하지 않았다. 원주민들이 함성을 지른다!'); alive(foes).forEach(function (u) { shout(u, 'native', 0.6); }); formBar();
        }, false, '통역할 동료가 있으면 싸움을 말로 멈춰 볼 수 있다');
        row.appendChild(U.el('span', 'lw-grow'));
        var go = U.el('button', 'btn red lw-go', '전투 개시'); go.onclick = start; row.appendChild(go);
        UI.keyHint(go, 'confirm confirmAlt');
        var fl = U.el('button', 'btn small ghost', '피한다'); fl.onclick = function () { tryFlee(true); }; if (opt.flee !== false) row.appendChild(fl);
        skipButton(row);
        btns.appendChild(row);
        if (!formSaid) {
          formSaid = true;
          var ft1 = formTactics();
          say((HOLD ? '<b>퇴각 판</b> — 적의 차례를 ' + HOLD + '번 버티면(제독대가 살아 있으면) 빠져나간다. 「2 모두 방어」로 버티자.<br>' : '') + formInfo() + '<br>' + foeSummary() + (ft1.length ? '<br><small>전술: ' + ft1.join(' · ') + '</small>' : ''));
        }
        unitBar();
      }
      mine.forEach(function (u) { u.up = upgraded(u.type); });

      function specials() {
        var art = alive(mine).some(function (u) { return u.type === 'art'; }), gunsN = alive(mine).filter(function (u) { return u.type === 'gun'; }).length, shells = R.hasItem('shells');
        var sch = U.sum(anyMsk('scheme'), function (ms) { return !ms.terr || ms.terr === terr ? ms.k : 0; }), snp = U.sum(anyMsk('snipe'), function (ms) { return ms.k; });
        var cool = K.cool || {}, coolCut = anyMsk('scheme').length ? 1 : 0, adm = mine.filter(function (u) { return u.leader; })[0];
        var tip2 = STAFF > 0 ? ' · 참모실 +' + Math.round(STAFF * 100) + '%, 피해 ×' + (Math.round(STAFF_DMG * 100) / 100) : '';
        var out = [
          { id: 'ambush', name: '기습', p: U.clamp((TERR_AMBUSH[terr] || 0.45) + sk('survey') * 0.04 + sch, 0.1, 0.95), tip: '숨어서 덮친다 — 적 모두를 치고 한 차례 발을 묶는다 (숲·밀림·산에서 잘 통한다)' },
          { id: 'trap', name: '함정', p: U.clamp((TERR_TRAP[terr] || 0.5) + sk('survey') * 0.05 + sch, 0.1, 0.95), tip: '함정을 판다 — 다음에 달려드는 적이 걸려 크게 다친다' },
          { id: 'snipe', name: '저격', p: U.clamp(0.18 + sk('shoot') * 0.12 + snp, 0.05, 0.9), tip: '솜씨 좋은 사수가 적 우두머리를 노린다' },
          { id: 'shells', name: '작렬탄', p: null, need: art && shells, tip: '포병이 작렬탄을 쏜다 — 적 전체에 큰 피해 (소지품의 작렬탄 1회를 쓴다)' },
          { id: 'volley', name: '일제 사격', p: null, need: gunsN >= 1, tip: '총병 모두가 한 적을 노려 한꺼번에 쏜다 (×1.3) — 고른 부대의 목표, 없으면 알아서' },
          { id: 'cry', name: '함성', p: null, need: adm && adm.n > 0, tip: '제독이 앞장서 함성을 지른다 — 이번 차례 우리 편 모두 +20%' }
        ];
        var roarU = mine.filter(function (u) { var m = msk(u); return m && m.kind === 'roar' && !onceUsed[u.cmdr] && u.n > 0; })[0];
        if (roarU) out.push({ id: 'roar', name: '호통', p: null, need: true, tip: msk(roarU).desc, u: roarU });
        out.forEach(function (x) {
          if (x.p != null && STAFF > 0) { x.p = Math.min(0.95, x.p + STAFF); x.tip += tip2; }
          var c = Math.max(1, (cool[x.id] || 3) - coolCut);
          x.wait = used[x.id] ? Math.max(0, used[x.id] + c - turnNo) : 0;
          x.ok = (x.need === undefined || !!x.need) && !x.wait;
        });
        return out;
      }
      function cmdBar() {
        btns.innerHTML = '';
        var row = U.el('div', 'lw-row lw-main');
        UI.keyHint(btn(row, '진행 ▶', 'gold lw-go', function () { turn(); }, false, '정한 명령대로 이번 차례를 치른다'), 'Space Enter');
        btn(row, '<span class="k">1</span>모두 공격', 'small red', function () { alive(mine).forEach(function (u) { u.ord = autoOrder(u); }); turn(); }, false, '부대마다 닿는 적을 알아서 골라 친다');
        btn(row, '<span class="k">2</span>모두 방어', 'small', function () { alive(mine).forEach(function (u) { u.ord = { act: 'guard', auto: true }; }); turn(); }, false, '받는 피해 ×0.5 — 달려든 적을 받아친다');
        row.appendChild(U.el('span', 'lw-sep'));
        var ops = U.el('div', 'lw-ops');
        specials().forEach(function (x, i) {
          var b = btn(ops, '<span class="k">' + (i + 3) + '</span><i>' + (OP_ICON[x.id] || '✦') + '</i><b>' + x.name + '</b>' + (x.p != null ? '<small>' + Math.round(x.p * 100) + '%</small>' : '') + (x.wait ? '<em>' + x.wait + '</em>' : ''),
            'lw-op' + (pendingSpecial === x.id ? ' on' : '') + (x.wait ? ' cool' : ''), function () { pickSpecial(x); }, !x.ok, x.name + ' — ' + x.tip + (x.wait ? ' (' + x.wait + '차례 뒤에 다시)' : '') + ' · 차례마다 하나를 부대 명령과 함께 쓴다');
          if (pendingSpecial === x.id) b.classList.add('on');
        });
        row.appendChild(ops);
        row.appendChild(U.el('span', 'lw-grow'));
        var ab = btn(row, auto ? '자동 멈춤' : '자동', 'small ghost', function () { auto = !auto; cmdBar(); if (auto && !busy) turn(); }, false, '「모두 공격」을 되풀이한다');
        if (auto) ab.classList.add('on');
        if (opt.flee !== false) btn(row, '후퇴', 'small ghost', function () { tryFlee(false); }, false, '싸움에서 빠져나간다 (실패하면 적이 뒤를 친다)');
        skipButton(row);
        btns.appendChild(row);
        // 부대장 특기 줄 — 게이지가 찬 특기를 눌러 이번 차례에 쓴다 (2026-12-10)
        var cu = alive(mine).filter(function (u) { return skOf(u); });
        if (cu.length) {
          var sr = U.el('div', 'lw-row lw-sks');
          sr.appendChild(U.el('span', 'lw-lbl', '특기'));
          cu.forEach(function (u) {
            var s0 = skOf(u), c = canSkill(u), g0 = u.g || 0, pips = '';
            for (var pi = 0; pi < Math.max(s0.cost, g0); pi++) pips += pi < g0 ? '●' : '○';
            var b = btn(sr, '<b>' + G.MATE[u.cmdr].name.split(' ')[0] + '</b> «' + s0.name + '» <small>' + pips + '</small>', 'small lw-sk' + (u.useSk ? ' on' : '') + (c.ok ? ' ready' : ''), function () { toggleSkill(u); }, !c.ok && !u.useSk,
              s0.name + ' (' + s0.cost + '칸) — ' + s0.desc + (c.ok ? '' : c.why ? ' · ' + c.why : ''));
            if (u.useSk) b.classList.add('on');
          });
          var asb = btn(sr, autoSk ? '특기 자동 끔' : '특기 자동', 'small ghost', function () { autoSk = !autoSk; cmdBar(); }, false, '게이지가 찬 특기를 차례마다 알아서 쓴다 (「자동」일 때는 늘 알아서)');
          if (autoSk) asb.classList.add('on');
          btns.appendChild(sr);
        }
        unitBar();
      }
      var pendingSpecial = null;
      function pickSpecial(x) {
        if (!x.ok) return; pendingSpecial = pendingSpecial === x.id ? null : x.id;
        say(pendingSpecial ? '<b>' + x.name + '</b> — 이번 차례에 함께 쓴다. 「진행」을 누르면 먼저 펼친다.' : x.name + ' — 쓰지 않는다.');
        cmdBar();
      }
      // ------------------------------------------------ 그림 위의 작은 명령 창 (부대를 누르면 그 부대 곁에 뜬다)
      var CLS_KO = { pike: '창병', blade: '칼잡이', cav: '기병', missile: '사격', horsearcher: '기마궁수', art: '포', beast: '짐승', elephant: '코끼리' };
      function matchLine(u) {
        // 지금 싸움에 나온 적 가운데 이 부대가 유리한 · 불리한 상대
        var good = [], bad = [];
        alive(foes).forEach(function (f) { if (!(revealed || scouted)) return; var v = vsK(u, f), w = vsK(f, u); if (v >= 1.15 && good.indexOf(f.name) < 0) good.push(f.name); if (w >= 1.2 && bad.indexOf(f.name) < 0) bad.push(f.name); });
        return (good.length ? '<span class="up">▲ ' + good.join('·') + '</span>' : '') + (bad.length ? '<span class="dn">▼ ' + bad.join('·') + '</span>' : '');
      }
      function popHead(u) {
        var cm = u.cmdr && G.MATE[u.cmdr], ms = msk(u), s0 = skOf(u), cs = cmdStat(u);
        return '<div class="lp-head"><b>' + unitName(u) + ' ' + u.n + '</b><small>' + (CLS_KO[clsOf(u)] || '') + (cm ? ' · 부대장 ' + cm.name.split(' ')[0] : '') + (ms ? ' «' + ms.name + '»' : '') + '</small></div>' +
          (cm && phase === 'form' ? '<div class="lp-cmd">공격 ×' + (Math.round(cs.atk * 100) / 100) + ' <small>(' + cs.main + ' ' + cs.st[cs.main === '지력' ? 1 : 2] + ')</small> · 받는 피해 ×' + (Math.round(cs.def * 100) / 100) + ' <small>(체력 ' + cs.st[0] + ')</small>' +
            (s0 ? '<br>특기 <b>«' + s0.name + '»</b> ' + s0.cost + '칸 — ' + s0.desc : '') + '</div>' : '');
      }
      function tile(parent, icon, label, on, fn, dis, tip) {
        var b = U.el('button', 'lp-act' + (on ? ' on' : ''), '<i>' + icon + '</i><span>' + label + '</span>');
        if (dis) { b.disabled = true; b.classList.add('dis'); }
        if (tip) b.title = tip;
        b.onclick = function (ev) { ev.stopPropagation(); if (!busy && !over && !dis) fn(); };
        parent.appendChild(b); return b;
      }
      function unitBar() {   // 부대 편성과 명령·상성이 바뀐 때 하단 요약도 갱신한다.
        syncUnitNotes();
        if (!sel || sel.n <= 0 || over || busy) { popEl.hidden = true; popEl.innerHTML = ''; return; }
        var u = sel; popEl.innerHTML = popHead(u); popEl.hidden = false;
        var row = U.el('div', 'lp-row');
        if (phase === 'form') {
          if (u.type !== 'adm') {
            var mi3 = mountInfo();
            [['inf', '⚔', '보병', '창과 칼 — 기병에 강하다'], ['gun', '➶', '총병', '두 줄 안을 쏜다 — 걷는 보병에 강하다'], ['cav', '»', '기병', mi3.ride ? mi3.name + ' ' + mi3.ride + '명분 — 적 뒷줄까지 파고든다 · 총·포에 강하다' : '말·낙타·코끼리가 있어야 한다'], ['art', '✸', '포병', guns ? '어디든 쏜다 — 한 부대만' : '포와 짐 나르는 짐승·마차가 있어야 한다'],
              ['drg', '⇉', '용기병', mi3.ride && mi3.id !== 'elephant' ? '말을 타고 두 줄까지 나아가 내려서 바로 쏜다 — 탈것을 기병과 나눠 쓴다' : '말·낙타가 있어야 한다']].forEach(function (x) {
              var ok = x[0] === u.type || allowed(mine, u, x[0], guns);
              tile(row, x[1], x[2], u.type === x[0], function () { u.type = x[0]; if (x[0] === 'cav' || x[0] === 'drg') u.ride = mountInfo().name; u.up = upgraded(u.type); u._spr = undefined; arrange(); place(); fx.push({ kind: 'ring', x: u.tx, y: u.ty, col: '120,220,255', t: 0, life: 0.5 }); unitBar(); }, !ok, x[3]);
            });
            popEl.appendChild(row);
            if (cmdrPool.length) {
              // 부대장 — 이 병종에 맞는 사람부터 (능력치·솜씨·특기). 무·지 = 무력·지력
              popEl.appendChild(U.el('div', 'lp-lbl', '부대장 <small>— 이 병종에 맞는 사람부터</small>'));
              var cr = U.el('div', 'lp-chips');
              var taken = {}; mine.forEach(function (o) { if (o !== u && o.cmdr) taken[o.cmdr] = unitName(o); });
              var none = U.el('button', 'lp-chip' + (!u.cmdr ? ' on' : ''), '없음'); none.onclick = function (ev) { ev.stopPropagation(); u.cmdr = null; unitBar(); }; cr.appendChild(none);
              cmdrPool.slice().sort(function (a, b) { return fitOf(b, u.type) - fitOf(a, u.type); }).forEach(function (m) {
                var d = G.MATE[m.id], k = LD().MATE_SKILL[m.id], tk = taken[m.id], s1 = SKD ? SKD.of(m.id) : null, st = R.mateStats ? R.mateStats(m).st : d.st;
                var c = U.el('button', 'lp-chip' + (u.cmdr === m.id ? ' on' : '') + (k || (s1 && s1.unique) ? ' star' : '') + (tk ? ' dis' : ''), d.name.split(' ')[0] + '<small>무' + st[2] + ' 지' + st[1] + (s1 ? ' · ' + s1.name : '') + '</small>');
                c.title = (s1 ? '특기 «' + s1.name + '» ' + s1.cost + '칸 — ' + s1.desc : '') + (k ? '\n솜씨 ' + k.name + ' — ' + k.desc : '') + '\n능력치·검술·사격·포술이 부대에 더해진다' + (tk ? ' (지금 ' + tk + ' 부대장)' : '');
                c.onclick = function (ev) { ev.stopPropagation(); if (tk) return; u.cmdr = m.id; u.cried = false; bubble(u, CMDR_CRY[m.id] || '맡겨 주십시오!', 1.4); unitBar(); };
                cr.appendChild(c);
              });
              popEl.appendChild(cr);
            }
          } else popEl.appendChild(U.el('div', 'lp-note', '제독이 이끄는 부대 — 무너지면 진다. 뒷줄 가운데에 선다.'));
        } else {
          var r = reachOf(u), o = u.ord || {};
          var acts = [['attack', r === 'shot' ? '➶' : r === 'art' ? '✸' : '⚔', r === 'shot' ? '사격' : r === 'art' ? '포격' : '공격', '목표를 친다 — 적 부대를 누르면 목표']];
          if (r === 'melee' || r === 'cav') acts.push(['charge', '»', '돌격', '세게 부딪친다 — 주는 피해 ×1.5, 받는 피해 ×1.4']);
          acts.push(['guard', '◈', '방어', '받는 피해 ×0.5 · 달려든 적을 받아친다'], ['adv', '▶', '전진', '한 줄 앞으로 (이번 차례는 싸우지 않는다)'], ['back', '◀', '후퇴', '한 줄 뒤로 — 다친 부대를 빼낸다'], ['wait', '·', '대기', '그대로 있는다']);
          if (u.type === 'drg') acts[acts.length - 3][3] = '두 줄까지 말을 달려 나가 내려서 바로 쏜다 (용기병)';
          acts.forEach(function (x) {
            var dis = (x[0] === 'adv' && u.line === 0) || (x[0] === 'back' && u.line === 2) || ((x[0] === 'attack' || x[0] === 'charge') && !targetsOf(u).length);
            tile(row, x[1], x[2], o.act === x[0], function () { setOrder(u, x[0], o.target); if (u.ord && !u.ord.auto) fx.push({ kind: 'ring', x: u.x, y: u.y, col: '120,220,255', t: 0, life: 0.45 }); unitBar(); }, dis, x[3] + (dis ? ' (지금은 안 된다)' : ''));
          });
          var s2 = skOf(u);
          if (s2) { var c2 = canSkill(u); var st2 = tile(row, '★', s2.name.length > 4 ? s2.name.slice(0, 4) + '…' : s2.name, !!u.useSk, function () { toggleSkill(u); unitBar(); }, !c2.ok && !u.useSk, '특기 «' + s2.name + '» ' + s2.cost + '칸 (지금 ' + (u.g || 0) + ') — ' + s2.desc + (c2.ok ? '' : c2.why ? ' · ' + c2.why : '')); st2.classList.add('lp-sk'); if (c2.ok) st2.classList.add('ready'); }
          popEl.appendChild(row);
          var ml = matchLine(u), tg = o.target && o.target.n > 0 ? '목표 <b>' + o.target.name + '</b>' : '';
          if (tg || ml) popEl.appendChild(U.el('div', 'lp-note', [tg, ml].filter(Boolean).join(' · ')));
        }
        placePop();
      }
      function placePop() {
        if (popEl.hidden || !sel) return;
        var kx = cv.clientWidth / W, ky = cv.clientHeight / H, ox = cv.offsetLeft, oy = cv.offsetTop;
        var x = sel.x * kx + ox, y = sel.y * ky + oy;
        var leftEdge = ox + 4, rightEdge = ox + cv.clientWidth - 4;
        if (phase === 'fight') {
          // 명령 창이 적 앞줄과 겹쳐 설명 보기나 목표 고르기를 막지 않게 한다.
          rightEdge = alive(foes).reduce(function (edge, foe) {
            var front = Math.min(foe.x, foe.tx == null ? foe.x : foe.tx);
            return Math.min(edge, ox + (front - UNIT_PICK_RADIUS) * kx);
          }, rightEdge);
          popEl.style.setProperty('--lw-pop-space', Math.max(0, rightEdge - leftEdge) + 'px');
        } else {
          popEl.style.removeProperty('--lw-pop-space');
        }
        var w = popEl.offsetWidth, h = popEl.offsetHeight;
        var left = U.clamp(x - w / 2, leftEdge, Math.max(leftEdge, rightEdge - w)), top = y - h - 96 * ky;
        if (top < oy + 4) top = y + 62 * ky;
        if (phase === 'form' && top + h > oy + cv.clientHeight - 4) top = Math.max(oy + 4, oy + cv.clientHeight - h - 4);   // 편성 때 부대장 칸이 붙어 길어진 창이 그림 밖(아래 단추 줄)으로 넘치지 않게 — 싸울 때는 적을 가리지 않게 예전 자리 그대로
        if (phase === 'fight') {
          popEl.style.left = '';
          popEl.style.right = Math.round(ox + cv.clientWidth - Math.min(left + w, rightEdge)) + 'px';
        } else {
          popEl.style.right = '';
          popEl.style.left = Math.round(left) + 'px';
        }
        popEl.style.top = Math.round(top) + 'px';
      }
      /** 하단에서 읽을 수 있는 부대 상태. 정찰하기 전의 적 편성은 감춘다. */
      function unitSummary(u) {
        var me = u.side === 'me', known = me || revealed || scouted, h = (u.leader ? '★ ' : '') + (known ? unitName(u) : '적 부대') + ' ' + (known ? u.n + (u.look === 'beast' ? '마리' : '명') : '');
        if (!known) return h + '\n정찰하면 편성을 알 수 있다';
        h += '\n' + (CLS_KO[clsOf(u)] || '') + (u.special ? ' · ' + u.special.desc : '');
        if (me) {
          var ms = msk(u), sk1 = skOf(u);
          if (u.cmdr && G.MATE[u.cmdr]) { var cs1 = cmdStat(u); h += '\n부대장 ' + G.MATE[u.cmdr].name + ' — 공격 ×' + (Math.round(cs1.atk * 100) / 100) + ' · 받는 피해 ×' + (Math.round(cs1.def * 100) / 100) + (ms ? ' · ' + ms.name + ': ' + ms.desc : ''); }
          if (sk1) h += '\n특기 «' + sk1.name + '» ' + (u.g || 0) + '/' + sk1.cost + '칸 — ' + sk1.desc;
          if (phase === 'fight') h += '\n' + matchLine(u).replace(/<[^>]+>/g, '');
        }
        else {
          var o = u.intent; if (phase === 'fight' && o && o.act) h += '\n다음: ' + (ACT[o.act] || ACT.attack).name + (o.target && o.target.n > 0 ? ' → ' + unitName(o.target) : '');
          if (sel && sel.side === 'me' && sel.n > 0) { var v = vsK(sel, u); h += '\n고른 ' + unitName(sel) + ' 기준: ' + (v >= 1.15 ? '유리' : v <= 0.87 ? '불리' : '보통') + (canHit(sel, u) ? '' : ' · 지금은 닿지 않는다'); }
          if (u.leader) h += '\n쓰러뜨리면 남은 적이 항복한다' + (alive(foes).filter(function (x) { return !x.leader; }).length >= 2 ? ' — 호위가 단단하다' : '');
          if (u.leader && foeSk()) h += '\n적장 특기 «' + foeSk().name + '» ' + foeG + '/' + foeSk().cost + '칸 — ' + foeSk().desc + (silenceT > 0 ? ' (봉쇄됨)' : '');
        }
        return h;
      }

      function syncUnitNotes() {
        var units = over ? [] : alive(mine).concat(alive(foes));
        unitNotes.forEach(function (node, unit) {
          if (units.indexOf(unit) < 0) { node.remove(); unitNotes.delete(unit); }
        });
        units.forEach(function (unit, i) {
          var node = unitNotes.get(unit);
          if (!node) {
            node = document.createElement('span'); node.hidden = true;
            unitNotes.set(unit, node); el.appendChild(node);
          }
          var known = unit.side === 'me' || revealed || scouted;
          node.dataset.summaryLabel = (i + 1) + '. ' + (known ? unitName(unit) : '적 부대');
          var text = unitSummary(unit);
          if (node.dataset.summaryText !== text) node.dataset.summaryText = text;
        });
      }

      // ------------------------------------------------ 시작
      function start() {
        if (phase !== 'form') return;
        phase = 'fight'; revealed = true; mine.forEach(function (u) { u.up = upgraded(u.type); });
        popEl.classList.add('lw-fight');
        if (formation === 'ambush') {
          if (U.chance(ambushFormP())) { hiddenMe = true; ambushBonus = K.ambushForm || 1.5; say('<b>매복이 먹혔다!</b> 적은 우리가 어디 있는지 모른다.'); }
          else { ambushBonus = 0.9; say('매복을 들켰다! 적이 먼저 자리를 잡는다.'); }
          formation = 'line';
        }
        log.length = 0;   // 편성 때의 안내는 지운다
        sel = null; unitBar();
        var adm0 = mine.filter(function (u) { return u.leader; })[0];
        fxS.push({ kind: 'vs', a: '제독 ' + S().player.name, a2: '탐험대 ' + P0 + '명' + (formation === 'deep' ? ' · 종심' : ''), b: e.name, b2: (e.kind === 'beast' ? '약 ' + foe0 + '마리' : '약 ' + foe0 + '명') + (foes.some(function (u) { return u.special; }) ? ' · ' + foes.filter(function (u) { return u.special; })[0].name : ''), t: 0, life: opt.fastEnd ? 0.05 : 1.9 });
        mine.forEach(function (u) { if (u.tx != null) { u.x = u.tx - 230; u.march = true; } });
        foes.forEach(function (u) { if (u.tx != null) { u.x = u.tx + 230; u.march = true; } });
        setTimeout(function () { if (over) return; banner('전투 개시!', 1.2); if (adm0) bubble(adm0, U.pick(['전군, 앞으로!', '겁내지 마라, 나를 따르라!', '한 사람도 잃지 않는다!']), 1.8); var f0 = alive(foes).filter(function (u) { return !u.leader; })[0]; if (f0) setTimeout(function () { shout(f0, e.kind); }, 500); }, opt.fastEnd ? 0 : 1500);
        var ups = mine.filter(function (u) { return u.up; }).map(unitName);
        var cms = mine.filter(function (u) { return u.cmdr && G.MATE[u.cmdr]; }).map(function (u) { return G.MATE[u.cmdr].name.split(' ')[0] + '(' + unitName(u) + ')'; });
        say('전투 개시!' + (ups.length ? ' <b>' + ups.join(' · ') + '</b> — 특기 덕에 강해졌다.' : '') + (cms.length ? ' 지휘: ' + cms.join(' · ') : ''));
        if (G.Audio) { G.Audio.sfx('drums'); setTimeout(function () { if (G.Audio) G.Audio.sfx('draw'); }, 900); setTimeout(function () { if (G.Audio) G.Audio.sfx('cheer'); }, 1500); }
        turnNo = 1;
        // 부대장 특기 게이지: 지력이 높으면 한 칸 찬 채로 시작 · 첫 차례 몫 (2026-12-10) — 이번 부대장을 다음 판에도 쓴다
        troops().forEach(function (u) { u.g = 0; if (u.cmdr) { var cs = cmdStat(u); if (cs.st && cs.st[1] >= (GK.intStart || 80)) u.g = 1; } });
        foeG = 0; gainTurn();
        s.landCmdr = troops().map(function (u) { return u.cmdr || null; });
        var ft0 = formTactics(); if (ft0.length) say('전술: <b>' + ft0.join(' · ') + '</b>');
        // 하카: 첫 차례 우리 편이 움츠러든다
        if (foes.some(function (u) { return abil(u) === 'haka'; })) { hakaT = true; say('적이 하카를 춘다 — 우렁찬 함성에 우리 편이 움츠러든다. (첫 차례 우리 공격 −15%)'); }
        planEnemy(); refreshOrders(); cmdBar();
        setTimeout(function () { if (!over && !busy && turnNo === 1) turnCard(); }, opt.fastEnd ? 0 : 2000);
      }

      // ------------------------------------------------ 한 차례
      function battleBlast(target, power) {
        WFX.blast(fx, target.x, target.y - 10, power);
        var fuel = LFX.groundFire.fuel[terr];
        if (!fuel || weather === 'rain' || terrainArt.wetAt(target.x, target.y)) return;
        WFX.ignite(fires, target.x, target.y + 10, fuel * power, 0);
        if (feat[target.lane] === 'woods') {
          var spreadX = target.x + LFX.groundFire.radius, spreadY = target.y - LFX.groundFire.radius * .45;
          if (!terrainArt.wetAt(spreadX, spreadY)) WFX.ignite(fires, spreadX, spreadY, fuel * power * .69, LFX.groundFire.spread);
        }
      }
      function contactFx(t, face, heavy, kind, seed) {
        var hit = { kind: kind === 'thrust' ? 'thrust' : 'slash', x: t.x - face * 10, y: t.y - 26,
          a0: face > 0 ? -2.4 : -.8, d: face, t: 0, life: .35 };
        fx.push({ kind: 'clash', x: hit.x, y: hit.y, seed: seed == null ? hit.x * .01 + hit.y * .03 : seed, t: 0, life: .45 });
        fx.push(hit);
        if (heavy) {
          fx.push({ kind: hit.kind, x: hit.x + face * 18, y: hit.y + 8, a0: face > 0 ? -1.9 : -1.2, d: face, t: -.08, life: .35 });
          shakeT = Math.min(1, shakeT + .35);
        }
        if (G.Audio) G.Audio.sfx('sword');
      }
      async function strike(u, t, mode, o) {
        if (u.n <= 0 || !t || t.n <= 0) return;
        var me = u.side === 'me', r = reachOf(u), look = me ? u.type : u.look, face = me ? 1 : -1;
        // o: {k 특기 배수, noCounter 받아치기 없음} · 공격 순서 전술 (파이크 앤 샷 · 일제 사격 · 적장 생포 · 카라콜 …)
        o = o || {};
        var tac = me && !u.ally ? orderTac(u, t, mode) : null, xk = (o.k || 1) * (tac ? tac.k : 1), noCtr = !!o.noCounter || !!(tac && tac.noCounter);
        u._cap = !!(tac && tac.capture);
        if (tac && tac.names.length) { fx.push({ kind: 'word', text: tac.names.join(' · ') + '!', col: '230,120', x: t.x, y: t.y - 118, t: 0, life: 1.4 }); say('<b>전술 «' + tac.names.join(' · ') + '»</b> — ' + unitName(u) + U.jx(unitName(u), '이/가') + ' ' + t.name + U.jx(t.name, '을/를') + ' 친다' + (tac.k > 1 ? ' (×' + (Math.round(tac.k * 100) / 100) + ')' : '')); }
        beginAttack(u, r === 'melee' || r === 'cav' ? 'melee' : 'ranged');
        // 지휘관의 첫 외침
        var cried = false;
        if (me && u.cmdr && !u.cried) { u.cried = cried = true; bubble(u, CMDR_CRY[u.cmdr] || '나를 따르라!', 1.8); }
        if (r === 'melee' || r === 'cav') {
          var heavy = mode === 'charge' || r === 'cav' || clsOf(u) === 'elephant' || (clsOf(u) === 'beast' && roared);
          var kind = weaponMotion(weaponOf(u));
          startRush(u,t,heavy,kind);
          if (heavy) for (var di = 0; di < 9; di++) fx.push({ kind: 'dust', x: u.x + U.rf(-34, 34), y: u.y + U.rf(-2, 10), vx: -face * U.rf(20, 60), vy: U.rf(-18, -4), r: U.rf(6, 12), t: -di * 0.035, life: 0.9 });
          if (!cried) { if (!me) shout(u, e.kind, 0.35); else if (mode === 'charge') shout(u, 'charge'); else shout(u, 'attack', 0.25); }
          if (G.Audio && (look === 'cav' || clsOf(u) === 'cav' || clsOf(u) === 'elephant')) G.Audio.sfx('horse');
          await waitMotion(u, LFX.chargeContact);
          if (!live || over || t.n<=0 || u.n<=0) return;
          if (trapOn && !me) { trapOn = false; fx.push({ kind: 'spike', x: u.x, y: u.y, t: 0, life: 1.2 }); var tk = Math.max(1, Math.round(u.n * Math.min(0.9, U.rf(0.25, 0.4) * STAFF_DMG * trapK))); trapK = 1; hurt(u, tk, true); fx.push({ kind: 'word', text: '함정!', col: '200,80', x: u.x, y: u.y - 76, t: 0, life: 1.1 }); say(u.name + U.jx(u.name, '이/가') + ' 함정에 걸렸다!'); if (u.n <= 0) return; }
          var targetPos=position(t);
          contactFx({x:targetPos.x-face*front(t),y:targetPos.y}, face, heavy, kind, U.rand()*6);
          var n = crit(kills(u, t, (mode === 'volley' ? 1.3 : 1) * xk), t);
          if (abil(u) === 'capture' && t.side === 'me') { var cp = Math.round(n * 0.35); captured += cp; if (cp) { say(u.name + U.jx(u.name, '이/가') + ' 우리 대원 ' + cp + '명을 사로잡아 끌고 간다!'); fx.push({ kind: 'word', text: '사로잡힘!', col: '200,80', x: t.x, y: t.y - 100, t: 0, life: 1.2 }); } }
          hurt(t, n, look === 'cav' || u.leader || u.stance === 'charge' || heavy);
          if (abil(u) === 'trample') { var nb = alive(sideOf(t)).filter(function (x) { return x !== t && x.line === t.line && Math.abs(x.lane - t.lane) === 1; })[0]; if (nb) { hurt(nb, Math.round(kills(u, nb) * 0.6), true); say(u.name + U.jx(u.name, '이/가') + ' 옆 부대까지 짓밟았다!'); } }
          if (abil(u) === 'poison' && t.n > 0) t.poison = 2;
          // 받아치기: 근접으로 맞은 부대가 근접 부대면 (방어 중이면 더 세게, 창병이 기병을 받으면 크게) — 치고 빠지는 부대는 받지 않는다
          //   방책 사격: 방어 자세의 우리 총병·용기병은 달려든 근접·기병을 받아쏜다 · 장창 방진: 나란히 선 보병은 기병을 더 세게 받는다 · 반격 특기(counterK)
          var tr = reachOf(t), stakes = isGunUnit(t) && t.stance === 'guard';
          if (t.n > 0 && u.n > 0 && (tr === 'melee' || tr === 'cav' || stakes) && abil(u) !== 'skirmish' && !noCtr) {
            var ck = stakes ? (TK.stakes || 0.6) : (K.counter || 0.45) * (t.stance === 'guard' ? 1.3 : 1);
            if (clsOf(t) === 'pike' && clsOf(u) === 'cav') { ck = K.pikeCounter || 0.8; if (pikeSq(t)) ck *= TK.pikeCounter || 1.5; }
            if (t.counterK) ck *= t.counterK;
            var cn = Math.round(kills(t, u) * ck);
            if (cn > 0) {
              await waitMotion(t,MFX.counterAt-MFX.counterLoad);
              if(!live||over||t.n<=0||u.n<=0)return;
              beginAttack(t, stakes?'ranged':'counter', MFX.counterLoad-LFX.release);
              await waitMotion(t,MFX.counterLoad);
              if(!live||over||t.n<=0||u.n<=0)return;
              if (stakes) { var port = shotOrigins(t, false)[0]; fx.push({ kind: 'word', text: '방책 사격!', col: '230,120', x: u.x, y: u.y - 76, t: 0, life: 1 }); WFX.muzzle(fx, port[0], port[1], -face, false, 0); if (G.Audio) G.Audio.sfx('gun'); }
              else {
                if (t.stance === 'guard') { fx.push({ kind: 'word', text: t.counterK ? '반격!' : '받아치기!', col: '230,120', x: t.x + face*MFX.guidon.offset, y: t.y - 61, t: 0, life: 1 }); if (t.side === 'me') shout(t, 'guard', 0.6); }
                var contact = rushOff(u);contact[0]+=face*front(u);
                contactFx({x:u.x+contact[0], y:u.y+contact[1]}, -face, false, weaponMotion(weaponOf(t)));
              }
              hurt(u, cn, false);
            }
          }
        } else {
          var weapon = weaponOf(u), art = clsOf(u) === 'art' || look === 'art' || look === 'cannon', bow = !art && weapon !== 'gun';
          // 겨눔·점화 장면이 먼저 나온 뒤 실제 포구에서 탄이 출발한다.
          await waitMotion(u, LFX.release);
          if(!live||over||u.n<=0||t.n<=0)return;
          var units = shotOrigins(u, art), origin = function (i) { return units[i]; };
          var projectiles = [];
          function launch(e) { projectiles.push(sendRound(e,t,projectiles.length)); }
          u.actLife+=LFX.volleyGap*(units.length-1);
          if (art) {
            u.actLife = LFX.release + LFX.cannonFlight + LFX.recovery;
            units.forEach(function (_, i) { var o = origin(i); WFX.muzzle(fx, o[0], o[1], face, true, i * LFX.volleyGap); launch({ kind: 'ball', x0: o[0], y0: o[1], t: -i * LFX.volleyGap, life: LFX.cannonFlight }); });
          } else if (bow) {
            var projectile = weapon === 'sling' ? 'stone' : weapon === 'javelin' ? 'javelin' : weapon === 'boomerang' ? 'boomerang' : weapon === 'blowpipe' ? 'dart' : 'arrow';
            for (var a = 0; a < units.length; a++) { var o = origin(a); launch({ kind: projectile, x0: o[0], y0: o[1], t: -a * LFX.volleyGap, life: LFX.bowFlight }); }
          }
          else {
            if (me && mode !== 'volley') shout(u, 'shoot', 0.35);
            units.forEach(function (_, i) { var o = origin(i); WFX.muzzle(fx, o[0], o[1], face, false, i * LFX.volleyGap); launch({ kind: 'shot', x0: o[0], y0: o[1], t: -i * LFX.volleyGap, life: LFX.gunFlight }); });
          }
          if (isGunLike(u) && clsOf(u) !== 'art') look = 'musket';
          if (G.Audio) { if (clsOf(u) === 'art') G.Audio.sfx('cannon'); else if (look === 'gun' || look === 'musket') G.Audio.sfx('gun'); }
          // 한 명령의 총피해는 한 번만 뽑는다. 화면에 닿은 순서만큼 나눠 적용한다.
          var total=0, paid=0, volley={};
          for(var j=0;j<projectiles.length;j++){
            var round=projectiles[j];
            await waitProjectiles([round]);
            if(!live||over||u.n<=0||t.n<=0)break;
            if(!j)total=crit(kills(u,t,(mode==='volley'?1.3:mode==='ambush'?1.4:1)*xk),t);
            var due=Math.round(total*(j+1)/projectiles.length);
            if(art){
              battleBlast({x:round.x1,y:round.y1+9,lane:t.lane},1);
              addDecal('crater',round.x1,round.y1+12);
              shakeT=Math.min(1,shakeT+.4);
            }else{
              WFX.push(fx,{kind:'dust',x:round.x1,y:round.y1+14,vx:face*12,vy:-6,r:5,t:0,life:.53});
              if(bow && (weapon==='bow'||weapon==='crossbow'||weapon==='javelin'))addDecal('arrow',round.x1,round.y1+18,{r:face});
            }
            if(due>paid || (!total && !j))hurt(t,due-paid,art,volley);
            paid=due;
          }
          if(!live||over)return;
          var ourRocket = u.side === 'me' && u.type === 'art' && R.hasItem && R.hasItem('hwacha');   // 신기전 화차를 지녔으면 우리 포병도 옆 부대까지 번진다 (2026-12-10)
          if (abil(u) === 'rocket' || ourRocket) { var spl = ourRocket ? ((G.BALANCE.navalGear || {}).land || {}).hwachaSplash || 0.35 : 0.35; alive(sideOf(t)).filter(function (x) { return x !== t; }).forEach(function (x) { battleBlast(x, .7); hurt(x, Math.round(kills(u, x) * spl), false); }); }
          if (abil(u) === 'poison' && t.n > 0) t.poison = 2;
        }
        if (me && !u.ally) hits.push({ u: u, t: t, ranged: r === 'shot' || r === 'art', gun: isGunUnit(u) });
        if (tac && tac.stun && t.n > 0) { t.stun = 1; t.intent = { act: 'stun' }; fx.push({ kind: 'word', text: '겁에 질림!', col: '180,220', x: t.x, y: t.y - 76, t: 0, life: 1.2 }); }
        u._cap = false;
        if(u.rush)await waitBattle(function(){return !u.rush||u.n<=0;});
        else await sleep(LFX.recovery*1000);
      }
      function moveUnit(u, dir) {
        var list = sideOf(u), nl = u.line + dir; if (nl < 0 || nl > 2) return false;
        var lanes = [u.lane, 1, 0, 2];
        for (var i = 0; i < lanes.length; i++) if (cellFree(list, nl, lanes[i], u)) { u.line = nl; u.lane = lanes[i]; return true; }
        return false;
      }
      /* 일기토 창의 적장 얼굴 (2026-11-06 사용자 QA — 비어 있었다): 사건이 정해 준 얼굴(enemy.portrait)이 있으면 그것,
         없으면 싸우는 땅(들어선 도시, 없으면 가장 가까운 도시)의 양식으로 그 무리에 맞는 사람 — 원주민 족장·수비대장·병사·도적 */
      function foeFace(u) {
        if (e.portrait) return e.portrait;
        if (u && u.look === 'beast') return null;   // 짐승 우두머리는 사람 얼굴이 없다
        try {
          var c = here.mode === 'city' && G.CITY_DATA[here.city] ? G.CITY_DATA[here.city] : null, best = 1e9;
          if (!c) Object.keys(G.CITY_DATA).forEach(function (k) { var x = G.CITY_DATA[k]; if (!x || x.lat == null) return; var d = Math.pow(x.lat - (here.lat || 0), 2) + Math.pow(x.lon - (here.lon || 0), 2); if (d < best) { best = d; c = x; } });
          var role = e.kind === 'native' || e.kind === 'beast' ? 'native' : e.kind === 'garrison' ? (u && u.leader ? 'captain' : 'soldier') : 'sailor';
          return G.Art.npcSpec('landduel:' + (e.name || '') + ':' + ((u && u.name) || ''), role, (c && c.style) || 'ib', 'm');
        } catch (err) { return null; }
      }
      async function maybeDuel(ours, theirs, challenger) {
        if (duelDone || !theirs || theirs.n <= 0 || !ours || ours.n <= 0) return false;
        var row = ours.cmdr ? mateRow(ours.cmdr) : null, d = ours.cmdr && G.MATE[ours.cmdr];
        if (!row && ours.type !== 'adm') return false;
        var who = d ? d.name : S().player.name, foeName = theirs.leader ? theirs.name : theirs.name + '의 장수';
        var v = await UI.ask((challenger === 'en' ? foeName + U.jx(foeName, '이/가') + ' 앞으로 나와 ' + who + '에게 일기토를 청한다!' : who + U.jx(who, '이/가') + ' ' + foeName + '에게 일기토를 건다!'), [{ label: '일기토를 받는다', value: 1 }, { label: '물러서지 않고 부대로 싸운다', value: 0 }], G.Scenes.mateSpeaker ? G.Scenes.mateSpeaker('first') : {});
        if (!v) return false;
        duelDone = true;
        var ms = msk(ours), weak = ms && ms.duel ? 1 - ms.duel / 100 : 1;
        var en = { name: foeName, portrait: foeFace(theirs), look: e.kind === 'bandit' ? 'brawler' : 'rival', str: Math.round(U.ri(68, 86) * weak), atk: Math.round(U.ri(9, 14) * weak), def: U.ri(3, 7), skill: 1, mar: Math.round(U.ri(65, 85) * weak), int: 50, cha: 50 };
        var res = await G.Games.duel(en, row ? { mate: row, place: 'land', fastEnd: opt.fastEnd } : { place: 'land', fastEnd: opt.fastEnd });
        if (G.Audio) G.Audio.music('landwar');   // 일기토가 끝나면 다시 육상전 곡
        if (res === 'win') {
          var cut = Math.max(1, Math.round(theirs.n * 0.7)); hurt(theirs, cut, true); focus(theirs.x, theirs.y - 20, 1.2); banner(who + ' 승리!', 1.3);
          say('<b>' + who + U.jx(who, '이/가') + ' 일기토에서 이겼다!</b> ' + theirs.name + U.jx(theirs.name, '이/가') + ' 무너진다.');
          if (G.Audio) G.Audio.sfx('cheer');
        } else if (res === 'lose') {
          hurt(ours, Math.max(1, Math.round(ours.n * 0.3)), true);
          if (row) { row.hurt = S().day + 30; say(who + U.jx(who, '이/가') + ' 일기토에서 쓰러졌다! (30일 동안 다쳐 능력이 절반이 된다)'); }
          else say('제독이 일기토에서 밀렸다! 부대가 흔들린다.');
        }
        return true;
      }
      async function runSpecial(id) {
        var sp = specials().filter(function (x) { return x.id === id; })[0]; if (!sp || !sp.ok) return;
        used[id] = turnNo;
        var ok = sp.p == null || U.chance(sp.p);
        if (id === 'ambush') {
          if (ok) { banner('기습!', 1.2); say('기습이 먹혔다! 적이 우왕좌왕한다.'); await sleep(300); alive(foes).forEach(function (t) { for (var a = 0; a < 3; a++) fx.push({ kind: 'arrow', x0: t.x - 260, y0: t.y - 120, x1: t.x + U.rf(-20, 20), y1: t.y - 14, t: -a * 0.06, life: 0.55 }); }); await sleep(560); alive(foes).forEach(function (t) { hurt(t, Math.max(1, Math.round(t.n * U.rf(0.15, 0.25) * STAFF_DMG)), false); }); stunEn = true; }
          else say('기습을 들켰다! 적이 먼저 달려든다.');
        } else if (id === 'trap') {
          if (ok) { trapOn = true; say('앞길에 함정을 팠다. 다음에 달려드는 적이 걸려들 것이다.'); banner('함정', 1); } else say('함정을 팔 틈이 없었다.');
        } else if (id === 'snipe') {
          var L = foes.filter(function (u) { return u.leader; })[0];
          var sniper = alive(mine).filter(function (u) { return u.type === 'gun'; })[0], point = [200, 180];
          if (sniper) { beginAttack(sniper, 'ranged'); await waitMotion(sniper, LFX.release); point = shotOrigins(sniper, false)[0]; }
          WFX.muzzle(fx, point[0], point[1], 1, false, 0);
          var bullet = { kind: 'shot', x0: point[0], y0: point[1], x1: L.x, y1: L.y - 24, t: 0, life: LFX.gunFlight };
          if(!live||over||L.n<=0)return;
          sendRound(bullet,L,0);
          if (!ok) { bullet.dx+=SFX.unitH; bullet.dy-=SFX.unitH; trackRound(bullet); }
          if (G.Audio) G.Audio.sfx('gun');
          await waitProjectiles([bullet]);
          if(!live||over||L.n<=0)return;
          if (ok) { var sn = Math.max(1, Math.round(L.n * (L.n <= 3 ? 1 : Math.min(1, 0.5 * STAFF_DMG)))); hurt(L, sn, true); say('저격 성공! ' + L.name + '에게 명중했다!'); }
          else {
            fx.push({kind:'num',text:'빗나감',col:'200,220,255',x:bullet.x1,y:bullet.y1,t:0,life:.9});
            say('저격이 빗나갔다...');
          }
        } else if (id === 'shells') {
          R.useCharge('shells');
          var art = alive(mine).filter(function (u) { return u.type === 'art'; })[0];
          banner('작렬탄!', 1.2);
          await salvo(art,alive(foes),1.15,function(t){return Math.max(1,Math.round(t.n*Math.min(.95,U.rf(.35,.5)*STAFF_DMG)));});
          say('작렬탄이 적진 한가운데서 터졌다!');
        } else if (id === 'volley') {
          var gs = alive(mine).filter(function (u) { return u.type === 'gun'; });
          var tg = (sel && sel.ord && sel.ord.target && sel.ord.target.n > 0) ? sel.ord.target : null;
          if (!tg) { var cand = []; gs.forEach(function (g) { cand = cand.concat(targetsOf(g)); }); tg = bestTarget(gs[0], cand); }
          if (!tg) { say('일제 사격 — 총이 닿는 적이 없다.'); return; }
          banner('일제 사격!', 1.1);
          for (var i = 0; i < gs.length; i++) { if (canHit(gs[i], tg)) { gs[i].ordDone = true; await strike(gs[i], tg, 'volley'); } }
          say('총병들이 한꺼번에 ' + tg.name + U.jx(tg.name, '을/를') + ' 쏘았다!');
        } else if (id === 'cry') {
          cryOn = true; banner('함성!', 1.1); if (G.Audio) G.Audio.sfx('cheer'); say('제독이 칼을 높이 들고 외친다 — 우리 편이 힘을 낸다! (이번 차례 +20%)');
        } else if (id === 'roar') {
          var ru = sp.u, t2 = alive(foes).filter(function (u) { return eff(u) === 0; })[0];
          onceUsed[ru.cmdr] = 1;
          if (t2) { t2.stun = 1; t2.intent = { act: 'stun' }; banner('호통!', 1.1); say(G.MATE[ru.cmdr].name + '의 호통에 ' + t2.name + U.jx(t2.name, '이/가') + ' 얼어붙었다!'); }
        }
      }
      // ------------------------------------------------ 부대장 특기 (2026-12-10 — 자료 js/data/landwarskills.js)
      function isAtkSk(s) { return !!s && SKD && SKD.ATTACK_KINDS.indexOf(s.kind) >= 0; }
      function freeCells() { var n = 0; for (var l = 0; l < 3; l++) for (var ln = 0; ln < 3; ln++) if (cellFree(mine, l, ln)) n++; return n; }
      function myTarget(u) { var tg = u.ord && u.ord.target; return tg && tg.n > 0 ? tg : null; }
      /** 지금 쓸 수 있는가 → {ok, why} */
      function canSkill(u) {
        var s = skOf(u); if (!s) return { ok: false, why: '부대장이 없다' };
        if (phase !== 'fight' || u.n <= 0) return { ok: false, why: '' };
        if ((u.g || 0) < s.cost) return { ok: false, why: '게이지 ' + (u.g || 0) + '/' + s.cost };
        var L = leaderOf(), foesN = alive(foes).length, why = '';
        switch (s.kind) {
          case 'burst': case 'cleave': case 'loot': case 'pincer': if (!targetsOf(u).length) why = '닿는 적이 없다'; break;
          case 'snipe': case 'duel': case 'leader': if (!L && s.kind !== 'leader') why = '적 우두머리가 없다'; break;
          case 'volley': if (!alive(mine).some(function (x) { return (isGunUnit(x) || x.type === 'art') && targetsOf(x).length; })) why = '쏠 총·포가 없다'; break;
          case 'focus': if (!alive(mine).some(function (x) { return targetsOf(x).length; })) why = '닿는 적이 없다'; break;
          case 'summon': if (summoned[u.cmdr]) why = '이번 싸움에 이미 불렀다'; else if (freeCells() < 1) why = '설 자리가 없다'; break;
          case 'heal': if (!alive(mine).some(function (x) { return !x.ally && x.n < x.n0; })) why = '다친 대원이 없다'; break;
          case 'fear': if (!alive(foes).some(function (x) { return !x.leader; })) why = '달아날 적 부대가 없다'; break;
          case 'gauge': if (!alive(mine).some(function (x) { return x !== u && x.cmdr && !x.ally; })) why = '다른 부대장이 없다'; break;
        }
        if (!foesN) why = '적이 없다';
        return { ok: !why, why: why };
      }
      /** 「자동」일 때 알아서 쓸지 */
      function wantSkill(u) {
        var s = skOf(u); if (!s || !canSkill(u).ok) return false;
        if (s.kind === 'heal') { var lost = U.sum(alive(mine), function (x) { return x.ally ? 0 : x.n0 - x.n; }), all = U.sum(alive(mine), function (x) { return x.ally ? 0 : x.n0; }); return lost >= all * 0.15; }
        if (s.kind === 'silence') { var FS = foeSk(); return alive(foes).some(function (x) { return x.special && x.special.ability; }) || (FS && foeG >= FS.cost - 1) || e.kind === 'beast'; }
        if (s.kind === 'shield' || s.kind === 'fort' || s.kind === 'taunt' || s.kind === 'counter') return alive(foes).some(function (f) { return f.intent && ['attack', 'charge', 'volley', 'ambush', 'fsk'].indexOf(f.intent.act) >= 0; });
        return true;
      }
      function toggleSkill(u) {
        var c = canSkill(u); if (!u.useSk && !c.ok) { if (c.why) say(unitName(u) + ' — ' + c.why); return; }
        u.useSk = !u.useSk;
        if (u.useSk) { if (u.ord && u.ord.auto) u.ord = Object.assign({}, u.ord, { auto: false }); u.seq = ++seqN; var s = skOf(u); say('<b>«' + s.name + '»</b> — 이번 차례에 쓴다. ' + s.desc); fx.push({ kind: 'ring', x: u.x, y: u.y, col: '255,214,110', t: 0, life: 0.6 }); }
        cmdBar();
      }
      /** 특기를 펼친다 — 펼치는 특기는 차례 처음, 치는 특기는 그 부대 차례에 */
      async function useSkill(u) {
        var s = skOf(u); u.useSk = false;
        if (!s || u.n <= 0 || !canSkill(u).ok || over) return false;
        u.g -= s.cost; skUsed[s.kind] = (skUsed[s.kind] || 0) + 1;
        var who = G.MATE[u.cmdr].name.split(' ')[0], k = s.k, tg = myTarget(u), L = leaderOf();
        banner(who + ' «' + s.name + '»', 1.3); bubble(u, s.name + '!', 1.6); flashScreen('255,226,150', 0.22, 0.3);
        fx.push({ kind: 'ring', x: u.x, y: u.y, col: '255,214,110', t: 0, life: 0.8 });
        say('<b>' + who + ' «' + s.name + '»</b> — ' + s.desc);
        if (G.Audio) G.Audio.sfx(isAtkSk(s) ? 'drums' : 'cheer');
        await sleep(350);
        var mode = mainAct(u) === 'charge' ? 'charge' : 'attack', i, t;
        switch (s.kind) {
          case 'leader':
            t = L || tg || bestTarget(u, alive(foes));
            if (t) await strike(u, t, 'charge', { k: k, noCounter: true }); break;
          case 'silence':
            silenceT = Math.max(silenceT, Math.round(k)); setSilence();
            if (L && L.intent && L.intent.act === 'fsk') say(L.name + U.jx(L.name, '이/가') + ' «' + L.intent.label + '»' + U.jx(L.intent.label + '»', '을/를') + ' 쓰려 했지만 호통에 눌려 쓰지 못했다!');
            alive(foes).forEach(function (f) { var a = f.intent && f.intent.act; if (['volley', 'duel', 'haka', 'ambush', 'fsk'].indexOf(a) >= 0) f.intent = { act: 'attack', target: f.intent.target }; if (a === 'roar') f.intent = { act: 'wait' }; });
            hakaT = false; roared = false;
            alive(foes).forEach(function (f) { fx.push({ kind: 'word', text: '봉쇄', col: '200,200', x: f.x, y: f.y - 70, t: 0, life: 1.2 }); });
            shakeT = Math.min(1, shakeT + 0.5); break;
          case 'focus': {
            var ft = tg && alive(mine).some(function (x) { return canHit(x, tg); }) ? tg : focusTarget(), crew = execOrder().filter(function (x) { return !x.ordDone && x.n > 0; });
            for (i = 0; i < crew.length; i++) {
              var m = crew[i]; if (!alive(foes).length || outcome()) break;
              if (!ft || ft.n <= 0) ft = focusTarget();
              if (!ft || !canHit(m, ft)) continue;
              if (m !== u) bubble(m, U.pick(['하나를 위하여!', '모두 함께!', '저 녀석이다!']), 1);
              await strike(m, ft, mainAct(m) === 'charge' ? 'charge' : 'attack', { k: k }); m.ordDone = true;
            }
            break;
          }
          case 'pierce': {
            var lanes = [0, 1, 2].map(function (ln) { return alive(foes).filter(function (f) { return f.lane === ln; }).sort(function (a, b) { return a.line - b.line; }); });
            lanes.sort(function (a, b) { return b.length - a.length || U.sum(b, function (x) { return x.n; }) - U.sum(a, function (x) { return x.n; }); });
            var row = lanes[0]; if (!row || !row.length) break;
            await strike(u, row[0], 'charge', { k: k, noCounter: true });
            for (i = 1; i < row.length; i++) {
              if (u.n <= 0 || outcome()) break; t = row[i]; if (t.n <= 0) continue;
              var pushKind=weaponMotion(weaponOf(u));
              beginAttack(u,'melee');
              startRush(u,t,true,pushKind);
              await waitMotion(u,LFX.chargeContact);
              if (!live || over || u.n<=0 || t.n<=0) break;
              var point=position(t);
              contactFx({x:point.x-front(t),y:point.y},1,true,pushKind,U.rand()*6);
              hurt(t, crit(kills(u, t, k), t), true);
              await waitBattle(function(){return !u.rush||u.n<=0;});
            }
            say(who + U.jx(who, '이/가') + ' 적 ' + row.length + '부대를 한 줄로 꿰뚫었다!');
            break;
          }
          case 'burst':
            t = tg && canHit(u, tg) ? tg : bestTarget(u, targetsOf(u));
            if (t) await strike(u, t, mode, { k: k, noCounter: true }); break;
          case 'cleave':
            t = tg && canHit(u, tg) ? tg : bestTarget(u, targetsOf(u)); if (!t) break;
            var nbs = alive(foes).filter(function (f) { return f !== t && f.line === t.line && Math.abs(f.lane - t.lane) === 1; });
            await strike(u, t, mode, { k: k });
            nbs.forEach(function (f) { if (f.n > 0 && u.n > 0) { fx.push({ kind: 'slash', x: f.x - 10, y: f.y - 24, a0: -2.4, t: 0, life: 0.35 }); hurt(f, crit(kills(u, f, k * 0.6), f), true); } });
            break;
          case 'volley': {
            var guns2 = alive(mine).filter(function (x) { return isGunUnit(x) || x.type === 'art'; });
            var vt = tg && guns2.some(function (x) { return canHit(x, tg); }) ? tg : mostHit(guns2);
            if (!vt) break;
            for (i = 0; i < guns2.length; i++) { if (vt.n <= 0) break; if (canHit(guns2[i], vt)) { await strike(guns2[i], vt, 'attack', { k: k }); guns2[i].ordDone = true; } }
            break;
          }
          case 'barrage':
            await salvo(u,alive(foes),1,function(f){return Math.max(1,Math.round(kills(u,f,k)));});
            break;
          case 'snipe':
            if (!L) break;
            beginAttack(u,'ranged');
            await waitMotion(u,LFX.release);
            if(!live||over||L.n<=0||u.n<=0)return;
            var origin=shotOrigins(u,false)[0];
            WFX.muzzle(fx,origin[0],origin[1],1,false,0);
            var bl=sendRound({kind:'shot',x0:origin[0],y0:origin[1],t:0,life:LFX.gunFlight},L,0);
            if(G.Audio)G.Audio.sfx('gun');
            await waitProjectiles([bl]);
            if(!live||over||L.n<=0)return;
            hurt(L,Math.max(1,Math.round(L.n*k)),true);focus(L.x,L.y-20,.9);
            break;
          case 'heal':
            alive(mine).forEach(function (x) { if (x.ally) return; var add = Math.round((x.n0 - x.n) * k); if (add > 0) { x.n += add; fx.push({ kind: 'num', text: '+' + add, col: '140,240,150', x: x.x, y: x.y - 52, t: 0, life: 1.2 }); } });
            break;
          case 'shield': shieldE = { k: Math.min(k, shieldE ? shieldE.k : 1), t: Math.max(1, shieldE ? shieldE.t : 0) }; alive(mine).forEach(function (x) { fx.push({ kind: 'ring', x: x.x, y: x.y, col: '140,200,255', t: 0, life: 0.9 }); }); break;
          case 'fort': shieldE = { k: Math.min(k, shieldE ? shieldE.k : 1), t: Math.max(2, shieldE ? shieldE.t : 0) }; alive(mine).forEach(function (x) { fx.push({ kind: 'ring', x: x.x, y: x.y, col: '200,170,110', t: 0, life: 0.9 }); }); break;
          case 'rally': rallyE = { k: Math.max(k, rallyE ? rallyE.k : 1), t: 1 }; alive(mine).forEach(function (x) { if (x !== u) shout(x, 'charge', 0.4); }); break;
          case 'stun': {
            var cand = alive(foes).slice().sort(function (a, b) { return (a === tg ? -1 : 0) - (b === tg ? -1 : 0) || (a.leader ? 1 : 0) - (b.leader ? 1 : 0) || b.n - a.n; });
            if (k >= 3) cand = alive(foes).filter(function (f) { return eff(f) === 0; });
            cand.slice(0, k >= 3 ? 9 : Math.round(k)).forEach(function (f) { f.stun = 1; f.intent = { act: 'stun' }; fx.push({ kind: 'word', text: '묶임!', col: '180,220', x: f.x, y: f.y - 70, t: 0, life: 1.2 }); });
            break;
          }
          case 'curse': curse = { k: Math.min(k, curse ? curse.k : 1), t: 2 }; alive(foes).forEach(function (f) { fx.push({ kind: 'ring', x: f.x, y: f.y, col: '170,90,200', t: 0, life: 1 }); }); break;
          case 'gauge': alive(mine).forEach(function (x) { if (x !== u && addG(x, k) > 0) fx.push({ kind: 'num', text: '기세 +' + k, col: '255,214,110', x: x.x, y: x.y - 96, t: 0, life: 1.2 }); }); break;
          case 'summon': {
            summoned[u.cmdr] = 1;
            var an = Math.max(4, Math.round(P0 * k)), au = { side: 'me', type: 'inf', ally: true, name: s.extra || '원군', n: an, n0: an, ord: null };
            mine.splice(mine.length - 1, 0, au); putAt(mine, au, [1, 0, 2]); au.up = false; place(); au.x = au.tx - 200; au.march = true;
            say((s.extra || '원군') + ' ' + an + U.jx(String(an), '이/가') + ' 달려왔다!');
            break;
          }
          case 'fear': {
            for (i = 0; i < Math.round(k); i++) { var v = alive(foes).filter(function (f) { return !f.leader; }).sort(function (a, b) { return a.n - b.n; })[0]; if (v) routFoe(v, '도주'); }
            break;
          }
          case 'loot': {
            t = tg && canHit(u, tg) ? tg : bestTarget(u, targetsOf(u)); if (!t) break;
            var before = t.n; await strike(u, t, mode, { k: k });
            var got = Math.max(0, before - t.n), lg = K.lootGold || [6, 12], gold = 0;
            for (i = 0; i < got; i++) gold += U.ri(lg[0], lg[1]);
            lootGold += gold; if (t.n > 0) t.weakT = 2;
            if (gold) { fx.push({ kind: 'num', text: '금화 +' + gold, col: '255,220,90', x: u.x, y: u.y - 96, t: 0, life: 1.4 }); say('금화 ' + gold + '닢을 빼앗았다!'); }
            break;
          }
          case 'pincer': {
            t = tg && canHit(u, tg) ? tg : bestTarget(u, targetsOf(u)); if (!t) break;
            var pt = alive(mine).filter(function (x) { return x !== u && !x.ordDone && canHit(x, t); }).sort(function (a, b) { return (Math.abs(a.line - u.line) + Math.abs(a.lane - u.lane)) - (Math.abs(b.line - u.line) + Math.abs(b.lane - u.lane)); })[0];
            await strike(u, t, mode, { k: k });
            if (pt && t.n > 0) { bubble(pt, '함께 친다!', 1); await strike(pt, t, mainAct(pt) === 'charge' ? 'charge' : 'attack', { k: k }); pt.ordDone = true; }
            break;
          }
          case 'raid': {
            var rc = alive(foes).slice().sort(function (a, b) { return (b === tg ? 9 : 0) - (a === tg ? 9 : 0) || eff(b) - eff(a) || ((reachOf(b) !== 'melee' ? 1 : 0) - (reachOf(a) !== 'melee' ? 1 : 0)) || (a.leader ? 1 : 0) - (b.leader ? 1 : 0); });
            t = rc[0]; if (!t) break;
            await strike(u, t, 'charge', { k: k, noCounter: true });
            if (t.n > 0) { t.stun = 1; t.intent = { act: 'stun' }; fx.push({ kind: 'word', text: '혼란!', col: '180,220', x: t.x, y: t.y - 76, t: 0, life: 1.1 }); }
            break;
          }
          case 'taunt': u.taunt = k; u.stance = 'guard'; u.ordDone = true; bubble(u, '이쪽이다, 덤벼라!', 1.4); break;
          case 'counter': u.counterK = k; u.stance = 'guard'; u.ordDone = true; break;
          case 'duel': {
            if (L && !duelDone && !opt.fastEnd && await maybeDuel(u, L, 'me')) break;
            t = L || tg || bestTarget(u, alive(foes)); if (t) await strike(u, t, 'charge', { k: k, noCounter: true });
            break;
          }
          case 'trap': trapOn = true; trapK = Math.max(trapK, k); banner('함정', 1); break;
        }
        if (isAtkSk(s)) u.ordDone = true;
        return true;
      }
      /** 일사불란의 표적: 우리 부대가 가장 많이 닿는 적 (같으면 작은 쪽 — 빨리 무너뜨린다) */
      function focusTarget() {
        var best = null, bc = -1;
        alive(foes).forEach(function (f) { var c = alive(mine).filter(function (x) { return canHit(x, f); }).length; if (c > bc || (c === bc && best && f.n < best.n)) { bc = c; best = f; } });
        return bc > 0 ? best : null;
      }
      function mostHit(list) {
        var best = null, bc = 0;
        alive(foes).forEach(function (f) { var c = list.filter(function (x) { return canHit(x, f); }).length; if (c > bc || (c === bc && best && f.n > best.n)) { bc = c; best = f; } });
        return best;
      }
      function setSilence() { foes.forEach(function (f) { f.silenced = silenceT > 0; }); }
      /** 적장 특기 (FOE) */
      async function foeSkill(L) {
        var FS = foeSk(); foeG = 0; if (!FS) return;
        banner(L.name + ' «' + FS.name + '»', 1.2); bubble(L, FS.name + '!', 1.4); say('<b>' + L.name + ' «' + FS.name + '»</b> — ' + FS.desc);
        if (G.Audio) G.Audio.sfx('drums');
        await sleep(300);
        if (FS.kind === 'rally') { foeRallyK = FS.k; alive(foes).forEach(function (f) { shout(f, e.kind, 0.5); }); }
        else if (FS.kind === 'backstab') { var w = weakest(alive(mine).filter(function (x) { return !x.ally; })) || weakest(alive(mine)); if (w) { await strike(L, w, 'charge', { k: FS.k }); } L.done = true; }
        else if (FS.kind === 'volley') {
          var sh = alive(foes).filter(function (f) { var r = reachOf(f); return r === 'shot' || r === 'art'; }), best = null, bc = 0;
          alive(mine).forEach(function (m) { var c = sh.filter(function (f) { return canHit(f, m); }).length; if (c > bc) { bc = c; best = m; } });
          for (var i = 0; best && i < sh.length; i++) { if (best.n <= 0) break; if (canHit(sh[i], best)) { await strike(sh[i], best, 'volley', { k: FS.k }); sh[i].done = true; } }
          L.done = true;
        }
      }
      function mainAct(u) { return u.ord ? u.ord.act : 'wait'; }
      async function turn() {
        if (busy || over || skipping || phase !== 'fight') return; busy = true;
        try {
          cmdBarLock();
          hits = []; alive(mine).forEach(function (u) { u.ordDone = false; });
          if (auto || autoSk) alive(mine).forEach(function (u) { if (!u.useSk && wantSkill(u)) { u.useSk = true; } });   // 「자동」: 게이지가 찬 특기를 알아서 쓴다
          // 0) 제독의 특수 작전
          if (pendingSpecial) { var ps = pendingSpecial; pendingSpecial = null; await runSpecial(ps); }
          // 1) 우리 편: 자세 · 움직임
          alive(mine).forEach(function (u) { var a = mainAct(u); u.stance = a === 'guard' ? 'guard' : a === 'charge' ? 'charge' : null; u.chargeK = 1; u.chargeRisk = 1;
            if (a === 'charge') { var ms = msk(u); if (ms && ms.kind === 'charge' && (!ms.once || !onceUsed[u.cmdr])) { u.chargeK = Math.max(1, ms.k / ((K.charge || [1.5])[0])); u.chargeRisk = ms.risk || 1; if (ms.once) onceUsed[u.cmdr] = 1; } } });
          alive(mine).forEach(function (u) {
            var a = mainAct(u);
            if (a === 'adv') {
              var mv = moveUnit(u, -1); if (!mv && !u.ord.auto) say(unitName(u) + ' — 앞에 자리가 없다.');
              if (u.type === 'drg') { if (mv) moveUnit(u, -1); u.drgGo = true; }   // 용기병: 두 줄까지 말을 달려 나가 내려서 쏜다
            } else if (a === 'back') moveUnit(u, 1);
          });
          place(); await sleep(300);
          // 1.5) 부대장 특기 — 펼치는 특기(응원·방패·치유·봉쇄·묶기·일사불란 …)는 우리 차례 처음에, 명령 순서대로
          var pre = execOrder().filter(function (u) { return u.useSk && !isAtkSk(skOf(u)); });
          for (var pi = 0; pi < pre.length; pi++) { if (over || outcome()) break; await useSkill(pre[pi]); }
          // 2) 우리 편 공격 (앞줄부터) — 확률로 우리 장수가 적장에게 일기토를 거는 차례면 먼저 (planEnemy randDuel)
          if (randDuel) { var rdm = randDuel; randDuel = null; if (!duelDone && rdm.ours.n > 0 && rdm.foe.n > 0) { bubble(rdm.ours, '나와라, 적장!', 1.4); await maybeDuel(rdm.ours, rdm.foe, 'me'); } }
          var order = execOrder();   // 명령을 내린 순서 → 나머지는 앞줄부터 (공격 순서 전술)
          for (var i = 0; i < order.length; i++) {
            var u = order[i], a = mainAct(u); if (u.ordDone) { u.ordDone = false; continue; }
            if (u.n <= 0 || !alive(foes).length || outcome()) break;
            if (u.useSk && isAtkSk(skOf(u))) { await useSkill(u); u.ordDone = false; continue; }
            if (u.type === 'drg' && u.drgGo) { u.drgGo = false; var dgt = bestTarget(u, targetsOf(u)); if (dgt) { bubble(u, '말에서 내려라 — 쏴라!', 1.2); await strike(u, dgt, 'attack', { k: TK.dragoon || 1.1 }); } continue; }
            if (a !== 'attack' && a !== 'charge') continue;
            var t = u.ord.target && canHit(u, u.ord.target) ? u.ord.target : bestTarget(u, targetsOf(u));
            if (!t) continue;
            if ((reachOf(u) === 'melee' || reachOf(u) === 'cav') && t.leader && u.cmdr && !duelDone && !opt.fastEnd) { if (await maybeDuel(u, t, 'me')) continue; }
            await strike(u, t, a);
          }
          hiddenMe = false;
          var r = outcome();
          if (!r) r = await enemyPhase();
          // 4) 독 · 시간
          [mine, foes].forEach(function (list) { alive(list).forEach(function (u) { if (u.poison > 0) { u.poison--; var pn = Math.max(1, Math.round(u.n * 0.06)); hurt(u, pn, false); } if (u.stun > 0) u.stun--; }); });
          if (ammoT > 0) ammoT--; if (fogT > 0) fogT--;
          cryOn = false; hakaT = false;
          alive(mine).concat(alive(foes)).forEach(function (u) { u.stance = null; u.taunt = 0; u.counterK = 0; u.useSk = false; u.drgGo = false; u.done = false; if (u.weakT > 0) u.weakT--; });
          // 특기 효과의 남은 차례
          [['shield', shieldE], ['rally', rallyE], ['curse', curse]].forEach(function (x) { if (x[1]) { x[1].t--; if (x[1].t <= 0) { if (x[0] === 'shield') shieldE = null; else if (x[0] === 'rally') rallyE = null; else curse = null; } } });
          if (silenceT > 0) { silenceT--; setSilence(); }
          foeRallyK = 0;
          r = r || outcome();
          place();
          if (r) return end(r);
          turnsDone++;
          if (opt.halt && turnsDone >= (opt.halt.turn || 2)) { auto = false; if (opt.halt.text) say(opt.halt.text); await sleep(600); return end('truce'); }
          // 5) 사건 (판마다 한 번쯤)
          if (!eventDone && turnNo >= 1 && turnNo <= 4 && U.chance((K.event || 0.55) / 3)) await runEvent();
          turnNo++;
          gainTurn();
          planEnemy(); refreshOrders();
          turnCard();
          var tot = U.sum(mine, function (u) { return u.n; }), et = U.sum(foes, function (u) { return u.n; });
          say('<b>' + turnNo + '번째 차례</b> — 아군 ' + tot + '명 · 적 ' + et + (e.kind === 'beast' ? '마리' : '명') + (weather === 'rain' ? ' · 비' : '') + (fogT > 0 ? ' · 안개' : '') + (HOLD ? ' · <b>빠져나가기까지 ' + Math.max(0, HOLD - rounds) + '차례</b>' : '') + ' — 적 위의 글이 적이 다음에 할 일이다.');
          busy = false; cmdBar();
          if (auto) setTimeout(function () { if (auto && !over) turn(); }, LFX.autoTurnGapMs);
        } catch (er) { console.error(er); busy = false; if (!over) cmdBar(); }
      }
      function turnCard() {
        fxS.push({ kind: 'turn', text: '제 ' + turnNo + ' 차례', t: 0, life: 1.3 });
        var loud = alive(foes).filter(function (u) { var a = u.intent && u.intent.act; return a === 'charge' || a === 'volley' || a === 'roar' || a === 'ambush' || a === 'duel' || a === 'flee' || a === 'fsk'; });
        loud.forEach(function (u, i) { fx.push({ kind: 'pop', u: u, t: -i * 0.12, life: 1.6 }); });
        if (loud.length) { var u0 = loud[0], a0 = u0.intent.act; bubble(u0, a0 === 'roar' ? '크아아아앙!' : a0 === 'flee' ? '여, 열세다…' : a0 === 'duel' ? '내 칼을 받아라!' : a0 === 'fsk' ? u0.intent.label + '!' : U.pick(SHOUT[e.kind] || SHOUT.attack), 1.6); }
      }
      function cmdBarLock() { [].forEach.call(btns.querySelectorAll('button'), function (b) { b.disabled = true; }); popEl.hidden = true; }
      async function enemyPhase() {
        if (stunEn) { stunEn = false; say('적은 발이 묶여 이번에는 움직이지 못한다.'); await sleep(300); if (HOLD) rounds++; return outcome(); }
        var al = alive(foes);
        // 우두머리 행동
        var L = al.filter(function (u) { return u.leader; })[0];
        if (L && L.intent && L.intent.act === 'flee') { say('<b>' + L.name + U.jx(L.name, '이/가') + ' 부하들을 버리고 달아났다!</b>'); fled = true; return 'win'; }
        if (L && L.intent && L.intent.act === 'roar') { roared = true; banner('울부짖음!', 1.1); if (G.Audio) G.Audio.sfx('growl'); say(L.name + U.jx(L.name, '이/가') + ' 울부짖는다 — 다음 차례에 짐승 떼가 한꺼번에 덤빈다! (방어로 받아라)'); }
        else if (roared && e.kind === 'beast') roared = false;
        // 적장 특기 (봉쇄 중이면 못 쓴다)
        if (L && L.intent && L.intent.act === 'fsk') {
          if (silenceT > 0) { say(L.name + U.jx(L.name, '이/가') + ' 특기를 쓰려 했지만 기세에 눌려 쓰지 못했다!'); L.intent = { act: 'attack' }; }
          else { L.intent = { act: 'wait' }; await foeSkill(L); if (outcome()) return outcome(); if (!L.done) L.intent = { act: 'attack' }; }
        }
        // 자세 · 움직임
        al.forEach(function (u) { var a = u.intent && u.intent.act; u.stance = a === 'guard' ? 'guard' : a === 'charge' ? 'charge' : null; if (a === 'adv') moveUnit(u, -1); });
        place(); await sleep(260);
        for (var j = 0; j < al.length; j++) {
          var u = al[j], it = u.intent || {}; if (u.n <= 0 || u.done || !alive(mine).length || outcome()) continue;
          if (['attack', 'charge', 'volley', 'ambush', 'duel'].indexOf(it.act) < 0) continue;
          if (it.rand) { if (!duelDone && it.target && it.target.n > 0 && await maybeDuel(it.target, u, 'en')) continue; it = { act: 'attack' }; }   // 확률로 청한 일기토 — 받지 않으면 그냥 친다
          var t = it.target && canHit(u, it.target) ? it.target : (function () { var ts = targetsOf(u); return ts.length ? (e.kind === 'bandit' ? weakest(ts) : bestTarget(u, ts)) : null; })();
          var tn = alive(mine).filter(function (m) { return m.taunt && canHit(u, m); })[0];   // 도발 특기: 닿으면 그 부대로 몰린다
          if (tn && it.act !== 'duel') t = tn;
          if (!t) continue;
          if (it.act === 'duel' && !opt.fastEnd) { if (await maybeDuel(t, u, 'en')) continue; }
          await strike(u, t, it.act);
        }
        // 방어하던 우리 근접 부대가 달려든 적을 받아친다 (strike 안에서) — 여기서는 버틴 차례를 센다
        if (HOLD) rounds++;
        return outcome();
      }
      var fled = false;
      async function runEvent() {
        eventDone = true;
        var ev = LD().EVENTS.filter(function (x) { return !x.need || (x.need === 'gun' && alive(mine).some(function (u) { return u.type === 'gun'; })); });
        if (weather === 'rain') ev = ev.filter(function (x) { return x.id !== 'rain'; });
        if (e.kind === 'beast' || opt.conquest) ev = ev.filter(function (x) { return x.id !== 'reinforce'; });   // 점령전의 증원군은 별도의 차수로 반드시 도착한다
        var x = U.weighted ? U.weighted(ev, function (q) { return q.w || 1; }) : U.pick(ev); if (!x) return;
        banner(x.banner, 1.3); say('<b>' + x.text + '</b>');
        if (x.id === 'allies') {
          var n = Math.max(3, Math.round(P0 * 0.15)), u = { side: 'me', type: 'inf', ally: true, name: '사냥꾼', n: n, n0: n, ord: null };
          mine.splice(mine.length - 1, 0, u); putAt(mine, u, [1, 0, 2]); u.up = false; place(); if (G.Audio) G.Audio.sfx('cheer');
        } else if (x.id === 'reinforce') {
          var F = Fk.units[0], m = Math.max(3, Math.round(foe0 * 0.2)), r = { side: 'en', name: F[0] + ' (원군)', cls: F[1], pow: F[2], look: F[3], n: m, n0: m };
          foes.splice(foes.length - 1, 0, r); putAt(foes, r, [2, 1, 0]); place(); if (G.Audio) G.Audio.sfx('drums');
        } else if (x.id === 'rain') weather = 'rain';
        else if (x.id === 'fog') fogT = 2;
        else if (x.id === 'ammo') ammoT = 2;
        else if (x.id === 'beasts') {
          [mine, foes].forEach(function (list) { var fr = alive(list).filter(function (u) { return eff(u) === 0; }), t = fr.length ? U.pick(fr) : null; if (t) hurt(t, Math.max(1, Math.round(t.n * U.rf(0.08, 0.14))), false); });
          if (G.Audio) G.Audio.sfx('growl');
        }
        await sleep(500);
      }
      function outcome() {
        var lead = foes.filter(function (u) { return u.leader; })[0], adm = mine.filter(function (u) { return u.leader; })[0];
        if ((!opt.conquest && lead.n <= 0) || !alive(foes).length) return 'win';
        if (adm.n <= 0) return 'lose';
        var tot = U.sum(mine, function (u) { return u.ally ? 0 : u.n; });
        if (tot < P0 * 0.2) return 'lose';
        if (HOLD && rounds >= HOLD) return 'win';
        return null;
      }
      async function tryFlee(before) {
        if (busy || over) return; busy = true;
        var p = (before ? 0.7 : 0.5) + (mountInfo().ride ? 0.15 : 0) - (e.kind === 'beast' ? 0.1 : 0);
        if (U.chance(p)) { say('싸움을 피해 물러났다.'); return end('flee'); }
        say('물러나지 못했다! 적이 뒤를 친다.');
        if (before) { phase = 'fight'; revealed = true; turnNo = 1; mine.forEach(function (u) { u.up = upgraded(u.type); }); planEnemy(); }
        for (var j = 0; j < foes.length; j++) { var u = foes[j]; if (u.n > 0 && !outcome()) { var ts = targetsOf(u); if (ts.length) await strike(u, bestTarget(u, ts), 'attack'); } }
        place(); var r = outcome(); if (r) return end(r);
        refreshOrders(); busy = false; cmdBar();
      }

      // ------------------------------------------------ 끝 — 결과 판
      function end(res) {
        over = true; auto = false; sel = null; popEl.hidden = true; finalRes = res;
        syncUnitNotes();
        var lead = foes.filter(function (u) { return u.leader; })[0];
        var leaderDown = lead.n <= 0;
        var held = res === 'win' && HOLD && rounds >= HOLD && !leaderDown;
        var remain = alive(foes).filter(function (u) { return !u.leader; });
        if (res === 'win' && remain.length) remain.forEach(function (u, i) { u.tx = (u.x || W) + 400; u.march = true; u.fade = 1; if (i < 2) shout(u, 'flee'); });
        if (res === 'win') { alive(mine).forEach(function (u, i) { u.cheer = true; if (i % 2 === 0) setTimeout(function () { shout(u, 'cheer'); }, 300 + i * 220); }); }
        if (res === 'lose') alive(mine).forEach(function (u) { u.tx = u.x - 300; u.march = true; });
        banner(res === 'win' ? (leaderDown ? lead.name + U.jx(lead.name, '을/를') + ' 쓰러뜨렸다!' : held ? '빠져나왔다!' : fled ? '적이 달아났다!' : '승리!') : res === 'lose' ? '패배...' : res === 'truce' ? ((opt.halt && opt.halt.banner) || '싸움이 멈추었다') : '후퇴', 2);
        if (res === 'win' && G.Audio) G.Audio.sfx('cheer');
        var allyN = U.sum(mine.filter(function (u) { return u.ally; }), function (u) { return u.n; });
        var left = U.sum(mine.filter(function (u) { return !u.ally; }), function (u) { return u.n; });
        var back0 = 0;
        if (res === 'win' && captured > 0) { back0 = captured; say('사로잡혀 갔던 대원 ' + captured + '명을 되찾았다!'); }
        left = Math.min(P0, left + back0);
        var dead = P0 - left;
        var back = res === 'flee' && dead === 0 ? 0 : Math.min(dead, Math.round(dead * U.clamp(0.25 + sk('med') * 0.15 + (R.stat('int') > 70 ? 0.05 : 0), 0, 1)));
        var adm = mine.filter(function (u) { return u.leader; })[0];
        if (G.Growth) G.Growth.land(res);
        if (!opt.noHurt) S().player.hp = Math.max(10, Math.round(S().player.hp - 40 * (1 - adm.n / adm.n0)));
        if (G.LandKit && dead > 0) G.LandKit.lose(dead / P0);
        // 전리품
        var sp = { gold: 0, horses: 0, muskets: 0, prisoners: 0, ransom: 0, freed: false };
        if (res === 'win' && !opt.conquest) {
          var nn = foe0, F = e.kind;
          if (F === 'bandit') sp.gold = nn * U.ri(8, 15) * (fled ? 0.5 : 1);
          if (F === 'garrison') sp.gold = nn * U.ri(5, 9);
          sp.gold = Math.round(sp.gold);
          if (foes.some(function (u) { return u.cls === 'cav' || u.cls === 'horsearcher'; }) || (F === 'bandit' && U.chance(0.35)) || (F === 'garrison' && U.chance(0.5))) sp.horses = U.ri(2, 4 + Math.floor(nn / 15));
          if (foes.some(function (u) { return u.look === 'musket'; })) sp.muskets = U.ri(3, 6 + Math.floor(nn / 10));
          if (leaderDown && F !== 'beast') sp.prisoners = Math.round(U.sum(remain, function (u) { return u.n; }) * (K.prisoners || 0.6));
          if (sp.muskets && G.LandKit) G.LandKit.add('musket', sp.muskets);
        }
        btns.innerHTML = ''; unitsEl.innerHTML = '';
        var lines = [];
        if (res === 'truce') lines.push('<b>' + ((opt.halt && opt.halt.after) || '양쪽 모두 무기를 내렸다.') + '</b>');
        else lines.push(res === 'win' ? (leaderDown ? '<b>' + lead.name + U.jx(lead.name, '이/가') + ' 쓰러지자 남은 적이 무기를 버렸다!</b>' : held ? '<b>끝까지 버텨 적을 뿌리치고 빠져나왔다!</b>' : fled ? '<b>적이 우두머리를 따라 흩어져 달아났다!</b>' : '<b>승리했다!</b>') : res === 'lose' ? '<b>패배했다...</b> 살아남은 대원들이 흩어져 물러났다.' : '싸움을 피해 물러났다.');
        if (dead) lines.push('쓰러진 대원 ' + dead + '명 가운데 ' + back + '명이 치료받고 일어섰다.');
        if (allyN) lines.push('도와준 사냥꾼들은 고맙다는 인사를 받고 제 길로 갔다.');
        var loot = [];
        if (sp.gold) loot.push('금화 ' + U.num(sp.gold) + '닢');
        if (sp.horses) loot.push('말 ' + sp.horses + '마리');
        if (sp.muskets) loot.push('화승총 ' + sp.muskets + '정 (탐험 장비에 더함)');
        if (loot.length) lines.push('전리품: ' + loot.join(' · '));
        // 약탈 특기로 싸우는 동안 빼앗은 금화 — 이기고 지는 것과 상관없이 곧바로 금고로 (sp.loot · 2026-12-10)
        if (lootGold > 0) { sp.loot = lootGold; S().player.gold += lootGold; if (G.Game.refreshHud) G.Game.refreshHud(); lines.push('약탈한 금화 ' + U.num(lootGold) + '닢을 챙겼다.'); }
        say(lines.join('<br>'));
        var done = function () { finishBattle({ res: res, dead: dead - back, back: back, left: left + back, leaderDown: leaderDown, held: !!held, spoils: sp }); };
        function okBtn() { var ok = U.el('button', 'btn navy', '확인'); ok.onclick = done; btns.appendChild(ok); }
        if (sp.prisoners > 0 && !opt.fastEnd) {
          var rate = K.ransom || [15, 30], ransom = Math.round(sp.prisoners * U.ri(rate[0], rate[1]) * (e.kind === 'native' ? 0.4 : 1));
          var pr = U.el('div', 'lw-row'); pr.appendChild(U.el('span', 'muted', '포로 ' + sp.prisoners + '명 — '));
          btns.appendChild(pr);
          btn(pr, '몸값을 받는다 <small>금화 ' + U.num(ransom) + '닢</small>', 'gold', function () { S().player.gold += ransom; sp.ransom = ransom; if (G.Game.refreshHud) G.Game.refreshHud(); say('포로들의 몸값으로 금화 ' + U.num(ransom) + '닢을 받았다.'); pr.remove(); okBtn(); }, false, '', true);
          btn(pr, '풀어 준다', 'ghost', function () {
            sp.freed = true; if (G.Fame) G.Fame.add('so', 2);
            if (e.kind === 'native' && regKey) { var fl = S().flags || (S().flags = {}); fl['lwFriend_' + regKey] = S().date.y; say('포로들을 풀어 주었다. 그 땅 사람들이 제독의 이름을 좋게 말할 것이다. (이 땅의 원주민이 한동안 우리를 반긴다)'); }
            else say('포로들을 풀어 주었다. 너그러운 제독이라는 소문이 돈다.');
            pr.remove(); okBtn();
          }, false, '', true);
        } else okBtn();
        if (opt.fastEnd) setTimeout(done, 50);
      }

      // 그림을 누르면: 우리 부대 → 고르고 명령 창을 띄운다 · 적 부대 → 고른 부대의 목표 · 빈 곳 → 닫는다
      function pick(ev) {
        var r = cv.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W, y = (ev.clientY - r.top) / r.height * H;
        var hit = null, bd = UNIT_PICK_RADIUS * UNIT_PICK_RADIUS;
        mine.concat(foes).forEach(function (u) { if (u.n <= 0) return; var d = (u.x - x) * (u.x - x) + (u.y - 22 - y) * (u.y - 22 - y) * 1.6; if (d < bd) { bd = d; hit = u; } });
        return hit;
      }
      cv.addEventListener('mousedown', function (ev) {
        if (over || busy) return;
        var hit = pick(ev);
        if (hit && win.summary.open && unitNotes.has(hit)) win.summary.selectItem(unitNotes.get(hit));
        if (!hit) { if (sel) { sel = null; unitBar(); } return; }
        if (hit.side === 'me') {
          if (phase === 'form' && hit.type === 'adm' && sel !== hit) { sel = hit; unitBar(); return; }
          sel = sel === hit ? null : hit; if (sel) fx.push({ kind: 'ring', x: hit.x, y: hit.y, col: '120,220,255', t: 0, life: 0.4 }); unitBar(); return;
        }
        if (phase !== 'fight') return;
        if (!sel || sel.n <= 0 || !canHit(sel, hit)) {
          var cand = alive(mine).filter(function (u) { return canHit(u, hit); }).sort(function (p, q) { return vsK(q, hit) - vsK(p, hit); })[0];
          if (!cand) { say(hit.name + ' — 지금 닿는 우리 부대가 없다. 부대를 전진시키자.'); return; }
          if (sel && sel.n > 0) say(unitName(sel) + U.jx(unitName(sel), '은/는') + ' ' + hit.name + '에게 닿지 않아 ' + unitName(cand) + U.jx(unitName(cand), '이/가') + ' 맡는다.');
          sel = cand;
        }
        setOrder(sel, sel.ord && sel.ord.act === 'charge' ? 'charge' : 'attack', hit);
        fx.push({ kind: 'ring', x: hit.x, y: hit.y, col: '255,110,80', t: 0, life: 0.5 });
        var v = vsK(sel, hit);
        say('<b>' + unitName(sel) + '</b> → ' + hit.name + (v >= 1.15 ? ' — <b class="good-text">유리</b>' : v <= 0.87 ? ' — <b class="warn-text">불리</b>' : '') + (hit.leader && alive(foes).filter(function (u) { return !u.leader; }).length >= 2 ? ' (우두머리는 호위가 단단하다 — 다른 적을 먼저)' : ''));
        unitBar();
      });
      cv.addEventListener('mousemove', function (ev) {
        var hit = over ? null : pick(ev);
        if (hit && hit !== hover && !busy && win.summary.open && unitNotes.has(hit)) win.summary.selectItem(unitNotes.get(hit));
        hover = hit; cv.style.cursor = hit ? 'pointer' : 'default';
      });
      cv.addEventListener('mouseleave', function () { hover = null; });
      var unkey = UI.pushKey(function (ev) {
        if (over) return false;
        var k = ev.key;
        if (phase === 'form' && (G.Keys.is(ev, 'confirm') || G.Keys.is(ev, 'confirmAlt'))) { start(); return true; }
        if (k === 'Escape' && sel) { sel = null; unitBar(); return true; }
        if (k === 'Tab' && (ev.shiftKey || (ev.target.closest && ev.target.closest('button, summary, select')))) return false;
        if (k === 'Tab' && phase === 'form') { var af = mine.filter(function (u) { return u.type !== 'adm'; }), j = af.indexOf(sel); sel = af[(j + 1) % af.length]; unitBar(); return true; }
        if (phase !== 'fight' || busy) return false;
        if (k === '1') { alive(mine).forEach(function (u) { u.ord = autoOrder(u); }); turn(); return true; }
        if (k === '2') { alive(mine).forEach(function (u) { u.ord = { act: 'guard', auto: true }; }); turn(); return true; }
        if (k === ' ' || k === 'Enter') { turn(); return true; }
        if (k === 'Tab') { var a = alive(mine), i = a.indexOf(sel); sel = a[(i + 1) % a.length]; unitBar(); return true; }
        var n = parseInt(k, 10); if (n >= 3 && n <= 9) { var x = specials()[n - 3]; if (x && x.ok) pickSpecial(x); return true; }
        return false;
      });
      win.result.then(function () { live = false; unkey(); });
      formBar();
    });
  };
})(window.G = window.G || {});
