/* 일기토 (duel) — 규칙·글·그림은 이 게임에서 새로 만들었다.
   · 무력과 검술로 저절로 겨루고, 처음에 「방침」을 고르며, 기세가 차면 「기술」을 쓴다
     방침: 결사돌진 · 강력공격 · 절대생포 · 호신중시
     기술: 일격필살 · 선제공격 · 패링 · 생포 · 거짓퇴각 · 비밀무기 · 유인 · 교체 · 설득 · 허보 · 호통 · 필살기
   · 갑판 위에서 두 사람이 칼을 겨루는 모습. 한 합마다 베기·찌르기·치기를 내고 상성이 있다
     찌르기 → 베기 → 치기 → 찌르기 (화살표 쪽을 이긴다). 상대가 노리는 수는 검술이 높을수록 잘 읽힌다
   G.Games.duel(enemy, opt) → 'win' | 'lose' | 'flee'  (자세한 결과는 G.Games.lastDuel)
     enemy: {name, portrait, str, atk, def, skill, mar, int, cha, style, look, sprite}
     opt: {mate: 대신 싸울 동료, place: 'deck'|'bridge'|'land'|'explore'|'city'|'tavern', sprite, noSwap} */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R, A = G.Art, I = G.Img;
  G.Games = G.Games || {};
  var W = 1060, H = 380;

  function duelFx() {
    return (G.FX && G.FX.duel) || { spriteSize: 230, idleFrame: 0, breathRate: 1.35, breathScale: 0.0018, shakeX: 10, shakeY: 6, shakeHit: 0.25, shakeBig: 0.6, shakeDecay: 2.5,
      flashHit: 0.10, flashTaken: 0.16, flashBig: 0.25, flashDecay: 6, hitMs: 220, hitLean: 0.045,
      downMs: [100, 380, 500, 280], downAngle: 1.45, downNarrow: 0.3, downSink: 0.18, downKnee: 0.36, downRest: 0.26, restTilt: 0.58, downHoldMs: 280,
      knockback: 8, downKnockback: 20, knockReturnMs: 260, hitParticles: 10, particleLife: 0.42 };
  }

  function defaultImpact() {
    return {
      hitstop:  { light: 45, adv: 60, heavy: 90, comboHit: 35, comboEnd: 110, ko: 140, koMe: 100, block: 30, parry: 70 },
      fastHitstop: 0.6,
      slowmo:   { scale: 0.35, ms: 280, zoom: 0.02 },
      timing: {
        slash:  { wind: 200, swing: 70, follow: 90,  recover: 140 },
        thrust: { wind: 260, swing: 45, follow: 80,  recover: 160 },
        bash:   { wind: 300, swing: 80, follow: 110, recover: 180, peakHold: 60 },
        windPull: 12
      },
      shake:    { light: 3, adv: 4, heavy: 7, ko: 11, koMe: 4, block: 1.5, parry: 5, taken: 4, comboHit: 2, max: 12, freq: 28, damp: 18 },
      knock: {
        slash:  { dx: [10, 26, 40], dy: [0, 0, -4],  rot: 0.07 },
        thrust: { dx: [14, 34, 50], dy: [0, 0, 0],   rot: -0.04, fold: 0.03 },
        bash:   { dx: [6, 14, 24],  dy: [5, 8, 0],   rot: 0.03, squash: 0.08 },
        rise:   { dx: [18, 30, 46], dy: [-10, -14, -18], rot: 0.09 },
        fastPart: 0.7, fastMs: 60, slideMs: 220, returnMs: 260
      },
      recoil:   { armor: 6, block: 8, parried: 26, parriedMs: 320, defBlock: 4 },
      flash:    { whiteMs: 40, fadeMs: 120, me: '255,214,204', foe: '255,255,255', outline: 2, screenMinGap: 330,
                  screenCrit: 0.18, screenParry: 0.18, screenComboEnd: 0.22, screenKo: 0.3, vignetteTaken: 0.22, vignetteKoMe: 0.45 },
      contact:  { slash: 0.60, thrust: 0.50, bash: 0.80, rise: 0.66, jitter: 6 },
      gapAfter: { block: 220, parry: 160 },
      streak:   { on: false, n: 3 },
      fastMotion: 0.58, minStopGap: 120,
      finish: { braceMs: 160, flyMs: 260, lift: 9, landingShake: 4, rivalPower: 1.1 },
      soundGap: 80, fxCap: 300
    };
  }

  // ---------------------------------------------------------------- 이름표
  var MOVE = { slash: '베기', thrust: '찌르기', bash: '치기' };
  var counter = G.BALANCE.duelCounter;
  var BEATS = { thrust: 'slash', slash: 'bash', bash: 'thrust' };      // 찌르기는 베기를, 베기는 치기를, 치기는 찌르기를 이긴다
  var COUNTER = { slash: 'thrust', bash: 'slash', thrust: 'bash' };    // 그 수를 이기는 수
  G.DUEL_MOVE = MOVE;
  var STANCE = {
    allout: { name: '결사돌진', en: 'À outrance', dmg: 1.3, taken: 1.35, spirit: 25, desc: '물러서지 않고 끝장을 본다. 주는 피해 +30%, 받는 피해 +35%, 기세 +25로 시작. 물러설 수 없다.' },
    strong: { name: '강력공격', en: 'Assault', dmg: 1.18, taken: 1.08, spirit: 10, desc: '힘껏 몰아친다. 주는 피해 +18%, 받는 피해 +8%.' },
    capture: { name: '절대생포', en: 'Quarter', dmg: 0.85, taken: 1.0, spirit: 10, desc: '칼등으로 쳐서 사로잡는다. 주는 피해 −15%, 생포가 쉬워지고(상대 체력 40% 이하), 상대가 체력 15% 아래로 떨어지거나 쓰러지면 사로잡는다.' },
    guard: { name: '호신중시', en: 'En garde', dmg: 0.85, taken: 0.65, spirit: 0, desc: '몸을 지키며 틈을 노린다. 받는 피해 −35%, 주는 피해 −15%, 막기 +12%. 언제든 물러설 수 있다.' }
  };
  G.DUEL_STANCE = STANCE;
  var SPECIAL = { slash: ['물리네', 'Moulinet', '칼을 풍차처럼 돌려 세 번 벤다'], thrust: ['플레슈', 'Flèche', '몸을 날려 번개처럼 찌른다 — 막기를 뚫는다'], bash: ['천둥 내려치기', 'Crushing blow', '온 힘으로 내려쳐 상대를 비틀거리게 한다'] };
  // 검술 3 전설은 장기별 공용 필살기 대신 자기만의 이름과 연출을 쓴다.
  var LEGEND_SPECIAL = {
    guan_yu: ['청룡언월', 'Green Dragon Sweep', '청룡도를 크게 휘둘러 초록 칼바람으로 쓸어 버린다'],
    zhang_fei: ['장판교 벽력', 'Bridge Thunder', '천지를 울리는 호통과 장팔사모의 일격을 함께 퍼붓는다'],
    d_artagnan: ['가스코뉴의 섬광', 'Gascon Flash', '번개 같은 연속 찌르기로 한순간에 빈틈을 꿰뚫는다'],
    athos: ['귀족의 십자검', 'Noble Cross', '흐트러짐 없는 두 번의 검격으로 십자 궤적을 새긴다'],
    aramis: ['성 미카엘의 기도', 'Saint Michael', '짧은 기도 뒤 보랏빛 검광을 실어 날카롭게 파고든다']
  };
  // 기술: cost 기세, once 한 번만, tip 설명
  var TECH = [
    { id: 'deathblow', name: '일격필살', en: 'Coup de grâce', cost: 50, tip: '한칼에 끝낸다. 상대가 많이 다쳤을수록(체력 45% 이하), 무력·검술이 높을수록 잘 된다. 빗나가면 크게 받아친다.' },
    { id: 'first', name: '선제공격', en: 'Stop-hit', cost: 15, tip: '다음 합에서 먼저 친다. 맞히면 상대의 반격이 절반.' },
    { id: 'flank', name: '패링', en: 'Parry & riposte', cost: counter.cost, tip: '상대의 칼을 받아넘기고 반격한다. 상성과 갑옷을 무시하고 피해 +' + Math.round((counter.damage-1)*100) + '%.' },
    { id: 'capture', name: '생포', en: 'Seize', cost: 20, tip: '칼을 쳐 떨어뜨리고 사로잡는다. 상대 체력 35% 이하(절대생포는 40%)에서.' },
    { id: 'feint', name: '거짓퇴각', en: 'Retreat feint', cost: 15, tip: '물러서는 척 끌어들여 되받아친다. 지력 대결.' },
    { id: 'secret', name: '비밀무기', en: 'Hidden steel', cost: 0, once: true, tip: '품에 숨긴 권총(사격술 1 이상)이나 단검. 한 번만. 떳떳하지 못해 구경꾼이 야유한다.' },
    { id: 'lure', name: '유인', en: 'Lure', cost: 15, tip: '밧줄·젖은 갑판으로 끌어들여 넘어뜨린다. 성공하면 상대가 한 합 쉰다.' },
    { id: 'swap', name: '교체', en: 'Second', cost: 0, once: true, tip: '동료와 바꾼다(한 번만). 새로 나서는 사람은 온전한 몸으로 싸운다.' },
    { id: 'persuade', name: '설득', en: 'Parley', cost: 30, tip: '칼을 내려놓으라고 설득한다. 상대가 지쳤을수록, 매력·웅변이 높을수록 잘 된다. 실패하면 상대가 격앙한다.' },
    { id: 'bluff', name: '허보', en: 'Ruse', cost: 15, tip: '「네 배에 불이 붙었다!」 거짓 소식으로 흔든다. 상대의 기세가 꺾이고 두 합 동안 덜 맞힌다.' },
    { id: 'roar', name: '호통', en: 'War cry', cost: 20, tip: '호통을 쳐 얼어붙게 한다. 많이 다친 상대는 달아나기도 한다.' },
    { id: 'special', name: '필살기', en: 'Signature', cost: 100, tip: '기세를 모두 써서 장기에 맞는 필살기를 쓴다.' }
  ];
  G.DUEL_TECH = TECH;
  function technique(f, tc) {
    return f.school.tech[tc.id] || tc.name;
  }
  function techDetail(f, tc) {
    if (f.school.id === 'eu') return tc.en;
    if (tc.id === 'flank') return f.school.name + ' · ' + f.school.guard;
    return f.school.name + (technique(f, tc) !== tc.name ? ' · ' + tc.name : '');
  }
  function specialOf(f, legend) {
    if (legend) return LEGEND_SPECIAL[legend];
    var sp = SPECIAL[f.style];
    return [f.school.special[f.style], f.school.id === 'eu' ? sp[1] : f.school.name, sp[2]];
  }

  /** 무기에 맞는 공격: 찌르는 검은 찌르기, 휜 칼은 베기, 무거운 날·곤봉·도끼는 치기 */
  var STYLE = { rapier: 'thrust', estoc: 'thrust', katar: 'thrust', kris: 'thrust', longinus: 'thrust',
    saber: 'slash', shamshir: 'slash', katana: 'slash', shotel: 'slash', firangi: 'slash', longsword: 'slash', excalibur: 'slash',
    twohand: 'bash', flamberge: 'bash', broadsword: 'bash', bastard: 'bash', guandao: 'bash', macuahuitl: 'bash' };
  G.Games.weaponStyle = function (id) {
    if (!id) return 'slash';
    if (STYLE[id]) return STYLE[id];
    var d = G.ITEM && G.ITEM[id], n = d ? d.name : '';
    if (d && d.style) return d.style;   // 물건에 적어 둔 공격 갈래 (암시장 명검 등)
    if (/도끼|곤봉|부메랑|라브리스/.test(n)) return 'bash';
    if (/단검|작살|창/.test(n)) return 'thrust';
    return 'slash';
  };

  /** 부관 등 동료가 싸울 때의 능력 (st: 체력·지력·무력·매력) */
  /** 「15(+4)」 — 지닌 물건이 더한 만큼을 괄호로 */
  function bt(v, b) { return b > 0 ? v + '(+' + b + ')' : String(v); }
  // 동료가 지닌 무기·갑옷·책·장신구도 결투에 든다 (2026-11-02 베타 피드백 「모건에게 검을 줬는데 결투 능력치가 그대로」 — rules.js R.mateGear·R.mateStats)
  G.Games.mateFighter = function (m) {
    var d = G.MATE[m.id], ms = R.mateStats ? R.mateStats(m) : null, gear = R.mateGear ? R.mateGear(m) : { atk: 0, def: 0 };
    var st = (ms && ms.st.length === 4 && ms.st[0] != null && ms.st) || (d && d.st) || [55, 50, 55, 50];
    return { name: d ? d.name : '부관', portrait: G.Scenes.mateSpec(m.id), weaponId:gear.weapon && gear.weapon.id, maxHp: Math.round(60 + st[0] * 0.6), atk: 3 + Math.round(st[2] / 10) + gear.atk, def: 1 + Math.floor(st[0] / 30) + gear.def,
      armorId: gear.armor && gear.armor.id, atkB: gear.atk, defB: gear.def, weapon: gear.weapon ? gear.weapon.name : null,
      skill: R.mateSkill(m, 'sword'), sword: R.mateSkill(m, 'sword'), might: st[2], int: st[1], cha: st[3], speech: R.mateSkill(m, 'speech') || 0, shoot: R.mateSkill(m, 'shoot') || 0,
      mar: st[2], style: 'slash', m: m, look: 'mate', sprite: (d && d.duelSprite) || null };   // duelSprite: 엘프 동료 (js/data/creaturelines.js)
  };
  /** 대신 싸울 부관 (기함의 부관이 있고 다치지 않았으면) */
  G.Games.proxy = function () {
    var s = G.Game.state, m = s.mates.filter(function (x) { return x.role === 'first'; })[0];
    return m && !R.mateHurt(m) ? m : null;
  };
  /** 교체해 나설 수 있는 사람 (다치지 않은 동료 중 가장 센 사람, 또는 제독) */
  function swapCandidate(cur) {
    var s = G.Game.state, best = null, bs = -1;
    s.mates.forEach(function (m) {
      if (R.mateHurt(m) || (cur.m && cur.m === m)) return;
      var f = G.Games.mateFighter(m), sc = f.might + f.sword * 12;
      if (sc > bs) { bs = sc; best = f; }
    });
    if (cur.m && s.player.hp >= 40) { var pf = playerFighter(); var ps = pf.might + pf.sword * 12; if (ps > bs) best = pf; }
    return best;
  }
  function playerFighter() {
    var s = G.Game.state, p = s.player;
    var f = { name: p.name, portrait: p.portrait, maxHp: Math.round(60 + R.stat('str') * 0.6), atk: R.atk(), def: R.def(), sword: p.sk.sword || 0, might: R.stat('mar'), int: R.stat('int'), cha: R.stat('cha'),
      armorId: p.equip.armor, atkB: p.equip.weapon && G.ITEM[p.equip.weapon] ? Math.max(0, R.atk() - 2) : 0, defB: R.def(),   // 맨손 공격 2·맨몸 방어 0에서 무기·갑옷이 더한 만큼
      speech: R.skill('speech'), shoot: R.skill('shoot'), style: G.Games.weaponStyle(p.equip.weapon), look: 'admiral', admiral: true };
    // 생김새에 맞는 전투원 시트(이강희 → duel/fighters/ganghui), 없으면 main_admiral
    var hk = G.Img && G.Img.pick(G.Img.chain.heroDuel());
    f.hero = hk ? hk.slice('duel/fighters/'.length) : 'main_admiral';
    f.hp = Math.max(8, Math.round(f.maxHp * p.hp / 100));
    return f;
  }

  G.Games.playerFighter = playerFighter;

  // ================================================================ 일기토
  G.Games.duel = function (enemy, opt) {
    opt = opt || {};
    var s = G.Game.state, p = s.player;
    var me = opt.mate ? G.Games.mateFighter(opt.mate) : playerFighter();
    if (me.hp == null) me.hp = me.maxHp;
    if (opt.sprite) me.sprite = opt.sprite;
    var look = enemy.look || (/해적|두목/.test(enemy.name) ? 'pirate' : /함장|수비|장교/.test(enemy.name) ? 'captain' : /사내|주정/.test(enemy.name) ? 'brawler' : 'rival');
    var style = enemy.style;
    if (!Object.prototype.hasOwnProperty.call(MOVE, style)) style = look === 'pirate' ? 'slash' : look === 'captain' ? 'thrust' : U.pick(Object.keys(MOVE));
    var en = { origin: enemy.region || enemy.nation, id: enemy.id, hist: enemy.hist, name: enemy.name, portrait: enemy.portrait, maxHp: Math.round(60 + (enemy.str || 60) * 0.6), atk: enemy.atk || 8, def: enemy.def || 2, sword: enemy.skill || 0, might: enemy.mar || 55 + (enemy.skill || 0) * 5,
      int: enemy.int || 45, cha: enemy.cha || 40, speech: 0, shoot: 0, style: style, look: look, sprite: enemy.sprite || null };
    en.g = enemy.g || enemy.sex;
    en.weaponId = enemy.weaponId;
    en.hp = en.maxHp;
    [me, en].forEach(function (f) { f.spirit = 20; f.x = 0; f.pose = 'idle'; f.pt = 0; f.stun = 0; f.dizzy = 0; f.flash = 0; f.used = {}; });
    me.side = 'me'; en.side = 'en';
    var place = opt.place || (G.Game.sceneName === 'battle' || G.Game.sceneName === 'sea' ? 'deck' : 'tavern');
    var art = G.DUEL_ART || {}, D = duelFx(), bgImg = null;
    var bridge = place === 'bridge', aboard = bridge || place === 'deck';
    var groundY = H*(bridge ? D.arena.bridge : D.arena.ground);
    var impact = D.impact || defaultImpact(), M = D.motion, motion = G.DuelMotion;
    var mix = M.sound, lastCheer = -Infinity;
    if (G.Audio && G.Audio.prepareEffects) G.Audio.prepareEffects(['duelVoiceM','duelVoiceF','duelSteel','duelSweep','duelCrowd','duelParry']);
    var result = G.Games.lastDuel = { how: null, stance: null, mate: opt.mate || null, swapped: null, secret: false };
    var stance = null, myNext = 'auto', enIntent = null, intentSeen = false, round = 0, over = false, busy = false, paused = false, fast = false;
    var flags = { first: false, feintMe: false, bluffEn: 0 };
    var freezeUntil = 0, lastStop = -Infinity, lastScreen = -Infinity, slowStart = 0, slowEnd = 0;
    var springs = [], shakeOffset = { x: 0, y: 0 }, vignette = 0, tintUntil = 0, saturation = 1;
    var fx = [], shakeT = 0, screenFlash = 0, screenFlashRgb = '255,244,220', logs = [], swapped = false;
    // 끝나면 시작할 때의 곡으로 돌린다 — 바다·해전이 아니면 늘 거리 곡('town')이라 뭍·무덤 등에서 맞지 않던 것 (QA 2026-10-23)
    var musicBack = G.Audio ? G.Audio.want : null;
    if (G.Audio) G.Audio.music('duel');   // 일기토 곡 (없으면 해전 곡의 코드 음악)

    return new Promise(function (resolve) {
      var html = '<div class="rduel">' +
        '<div class="rd-top"><div class="rd-side me"><div class="pp"></div><div class="info"><div class="nm"></div><div class="bar hp"><i></i><b></b></div><div class="bar sp"><i></i><b></b></div><div class="sub"></div></div></div>' +
        '<div class="rd-mid"><div class="rd-round"></div></div>' +
        '<div class="rd-side en"><div class="info"><div class="nm"></div><div class="bar hp"><i></i><b></b></div><div class="bar sp"><i></i><b></b></div><div class="sub"></div></div><div class="pp"></div></div></div>' +
        '<div class="rd-arena"><div class="rd-stage"><canvas width="' + W + '" height="' + H + '"></canvas><img class="rd-motion" alt="" aria-hidden="true"><div class="rd-cut-flash"></div><div class="rd-cut-title"><b></b><small></small></div></div><div class="rd-stance"></div></div>' +
        '<div class="rd-log"></div>' +
        '<div class="rd-ctrl"><div class="rd-moves"><div class="lbl">다음 수' + UI.summaryNote('다음 수', [G.T('찌르기') + ' → ' + G.T('베기') + ' → ' + G.T('치기') + ' → ' + G.T('찌르기'), '화살표 쪽을 이긴다']) + '<span class="intent"></span></div><div class="row"></div></div><div class="rd-techs"><div class="lbl">기술' + UI.summaryNote('기술', '기세를 쓴다') + '</div><div class="grid"></div></div><div class="rd-sys"></div></div></div>';
      var win = UI.window({ title: '일기토', icon: 'sword', width: 1120, html: html, closable: false, pauseScene: true });
      win.el.classList.add('duel-win');
      var el = win.content, cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), motionEl = el.querySelector('.rd-motion'), cutTitleEl = el.querySelector('.rd-cut-title'), cutFlashEl = el.querySelector('.rd-cut-flash');
      // 초상에 양식이 없으면 지금 있는 도시(바다면 가까운 도시)의 양식으로 전투원 그림을 고른다
      var hereStyle = (function () { var s0 = G.Game.state, c0 = s0 && s0.loc && G.CITY_DATA && G.CITY_DATA[s0.loc.city]; return c0 && c0.style; })();
      if (bridge) el.querySelector('.rduel').classList.add('on-bridge');
      var arena = G.DuelStage.create(ctx, place, W, H);
      function fighterSprite(f) {
        var id = art.pick ? art.pick(f, { style: hereStyle }) : (f.sprite || (art.byName && art.byName[f.name]) || (f.admiral ? 'main_admiral' : f.m ? 'first_mate' : art.byLook && art.byLook[f.look]));
        f.spriteId = id;
        f.school = G.DuelSchools.pick(f, hereStyle, p);
        f.method = G.DuelSchools.method(f,p);
        f.female = G.DuelSchools.female(f, p);
        if (!id || !I) return;
        var key = (art.fighterFiles && art.fighterFiles[id]) || ('duel/fighters/' + id);
        f.spriteKey = key;
        f.spriteImg = I.get(key);
        motion.loadSteps(f);
        I.load(key).then(function (im) { if (f.spriteId === id && im) f.spriteImg = im; });
        ['atk', 'react'].forEach(function (type) {
          var ext = 'duel/fighters_ext/' + id + '_' + type;
          if (I.has(ext)) I.load(ext).then(function (im) { if (f.spriteId === id) f[type + 'Sheet'] = im; });
        });
      }
      fighterSprite(me); fighterSprite(en);
      if (I && art.backgrounds) {
        var bgid = art.backgrounds[place] || art.backgrounds.tavern, bgkey = 'duel/backgrounds/' + bgid;
        bgImg = I.get(bgkey);
        I.load(bgkey).then(function (im) { if (im) bgImg = im; });
      }
      var fontFamily = getComputedStyle(document.body).fontFamily;
      var mask = document.createElement('canvas'), maskCtx = mask.getContext('2d');
      var strips = {};
      Object.keys(art.fx || {}).forEach(function (id) {
        var key = 'duel/fx/' + id;
        if (I && I.has(key)) I.load(key).then(function (im) { strips[id] = im; });
      });
      var logEl = el.querySelector('.rd-log');
      var motionFighter = null, motionToken = 0;
      function legendId(f) {
        var mid = f.m && f.m.id;
        if (mid && LEGEND_SPECIAL[mid]) return mid;
        return f.spriteId && LEGEND_SPECIAL[f.spriteId] ? f.spriteId : null;
      }
      function finisherKey(f, kind, extra) {
        var base = art.finishers && art.finishers.base || 'duel/finishers/';
        var cutins = art.finishers && art.finishers.cutins || 'duel/cutins/';
        // 일격필살·필살기·호통은 작은 전투 스프라이트가 아니라 인물별 전면 컷인을 쓴다.
        if (kind === 'deathblow' || kind === 'special' || kind === 'cutin') return f.spriteId ? cutins + f.spriteId : null;
        if (kind === 'roar') return base + (legendId(f) === 'zhang_fei' ? 'zhang_fei/roar' : 'common/roar');
        if (kind === 'secret') return base + 'common/secret_' + (extra ? 'gun' : 'dagger');
        return null;
      }
      async function startMotion(key, f, hideFighter, cutin, title, sub) {
        if (!key || !I || !I.has(key)) return false;
        var token = ++motionToken, im = await I.load(key);
        if (!live || !im || token !== motionToken) return false;
        motionFighter = hideFighter ? f : null;
        var cls = 'rd-motion ' + f.side;
        if (cutin) {
          // 원화가 바라보는 쪽이 상대 쪽과 다르면 뒤집는다 (나는 왼쪽에서 오른쪽을, 적은 오른쪽에서 왼쪽을 친다)
          var faceL = (art.finishers && art.finishers.cutinFaceLeft || []).indexOf(f.spriteId) >= 0;
          var flip = (f.side === 'en') !== faceL;
          cls += ' cutin' + (flip ? ' flip' : '') + ((f.side === 'en') !== flip ? ' from-r' : '');
        }
        motionEl.className = cls;
        motionEl.removeAttribute('src');
        void motionEl.offsetWidth; // 같은 GIF를 연달아 써도 첫 장면부터 다시 시작한다.
        motionEl.src = I.src(key);
        motionEl.classList.add('show');
        if (cutin) {
          cutTitleEl.querySelector('b').textContent = title || '';
          cutTitleEl.querySelector('small').textContent = sub || '';
          cutTitleEl.className = 'rd-cut-title ' + f.side + ' show';
          // 섬광 띠: 클래스를 뗐다 붙여야 같은 컷인을 연달아 써도 처음부터 다시 지나간다.
          cutFlashEl.className = 'rd-cut-flash ' + f.side; void cutFlashEl.offsetWidth; if (screenAllowed()) cutFlashEl.classList.add('show');
        }
        return true;
      }
      function stopMotion() {
        motionToken++;
        motionFighter = null;
        motionEl.classList.remove('show');
        motionEl.removeAttribute('src');
        cutTitleEl.classList.remove('show');
        cutFlashEl.classList.remove('show');
      }
      function setPortrait(f, sel) { var box = el.querySelector(sel + ' .pp'); box.innerHTML = ''; if (f.portrait) box.appendChild(A.portraitCanvas(f.portrait, 84)); }
      setPortrait(me, '.rd-side.me'); setPortrait(en, '.rd-side.en');
      function say(t) { logs.push(t); logEl.innerHTML = logs.slice(-2).map(function (x, i, a) { return '<div' + (i < a.length - 1 ? ' class="old"' : '') + '>' + x + '</div>'; }).join(''); }
      function gauges() {
        [[me, '.rd-side.me'], [en, '.rd-side.en']].forEach(function (x) {
          var f = x[0], b = el.querySelector(x[1]);
          b.querySelector('.bar.hp i').style.width = Math.max(0, f.hp / f.maxHp * 100) + '%'; b.querySelector('.bar.hp b').textContent = '체력 ' + Math.max(0, Math.round(f.hp)) + ' / ' + f.maxHp + (f.hp > 0 && motion.injury(f) ? ' · ' + G.DuelStage.marks[motion.injury(f)] : '');
          b.querySelector('.bar.sp i').style.width = f.spirit + '%'; b.querySelector('.bar.sp b').textContent = '기세 ' + Math.round(f.spirit);
        });
      }
      function bars() {
        gauges();
        [[me, '.rd-side.me'], [en, '.rd-side.en']].forEach(function (x) {
          var f = x[0], b = el.querySelector(x[1]);
          b.querySelector('.nm').innerHTML = U.esc(f.name) + (f.m ? ' <small>(동료)</small>' : '') + ' <small>· ' + G.DuelSchools.description(f) + '</small>';
          b.querySelector('.nm').title = G.DuelSchools.description(f)+' — '+({even:'거리를 지키며 막고 곧게 반격합니다.',quick:'잔걸음으로 파고들고 반걸음 비켜 흘립니다.',heavy:'뒷발에 힘을 모아 크게 휘두르고 정면에서 받습니다.'})[f.method];
          b.querySelector('.sub').innerHTML = '무력 ' + f.might + ' · 검술 ' + f.sword + ' · 공격 ' + bt(f.atk, f.atkB) + ' · 방어 ' + bt(f.def, f.defB) + ' · 장기 ' + f.school.moves[f.style] + (f === me && stance ? ' · <b>' + STANCE[stance].name + '</b>' : '');
        });
        el.querySelector('.rd-round').innerHTML = stance ? '제 ' + (round + 1) + ' 합' : '방침을 고르십시오';
      }
      function power(f) { return f.might + f.sword * 12 + f.atk * 1.5; }

      // ------------------------------------------------ 그림
      var live = true, last = performance.now();
      var ROPE = U.makeRng(5);
      function drawScene(t) {
        if (bgImg && I) {
          arena.backdrop(bgImg,t);
          return;
        }
        if (place === 'tavern') {
          var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a1a10'); g.addColorStop(0.62, '#4a3020'); g.addColorStop(0.63, '#5a3c22'); g.addColorStop(1, '#3a2614'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
          for (var b = 0; b < 12; b++) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(b * 92, 0, 6, H * 0.62); }
          for (var pl = 0; pl < 9; pl++) { ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.moveTo(0, H * 0.63 + pl * 16); ctx.lineTo(W, H * 0.63 + pl * 16); ctx.stroke(); }
          [140, 530, 920].forEach(function (lx) { var gl = ctx.createRadialGradient(lx, 60, 4, lx, 60, 150); gl.addColorStop(0, 'rgba(255,200,110,.55)'); gl.addColorStop(1, 'rgba(255,160,60,0)'); ctx.fillStyle = gl; ctx.fillRect(lx - 150, 0, 300, 220); ctx.fillStyle = '#ffd890'; ctx.fillRect(lx - 5, 50, 10, 16); });
          // 통·탁자
          [[70, 1], [990, 1], [210, 0], [850, 0]].forEach(function (o) { ctx.fillStyle = o[1] ? '#6a4020' : '#5a3418'; if (o[1]) { ctx.fillRect(o[0] - 26, H * 0.5, 52, 70); ctx.fillStyle = '#3a2210'; ctx.fillRect(o[0] - 26, H * 0.5 + 18, 52, 5); ctx.fillRect(o[0] - 26, H * 0.5 + 48, 52, 5); } else { ctx.fillRect(o[0] - 50, H * 0.58, 100, 10); ctx.fillRect(o[0] - 44, H * 0.58, 8, 50); ctx.fillRect(o[0] + 36, H * 0.58, 8, 50); } });
        } else {
          var sg = ctx.createLinearGradient(0, 0, 0, H * 0.5); sg.addColorStop(0, '#5a8ab8'); sg.addColorStop(1, '#c8dce4'); ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H * 0.5);
          // 구름
          ctx.fillStyle = 'rgba(255,255,255,.55)'; for (var c = 0; c < 5; c++) { var cx = ((c * 260 + t * 8) % (W + 300)) - 150, cy = 30 + (c % 3) * 22; ctx.beginPath(); ctx.ellipse(cx, cy, 70, 14, 0, 0, 7); ctx.ellipse(cx + 40, cy - 8, 40, 12, 0, 0, 7); ctx.fill(); }
          // 바다
          ctx.fillStyle = '#3a6a8a'; ctx.fillRect(0, H * 0.36, W, H * 0.2);
          ctx.strokeStyle = 'rgba(255,255,255,.35)'; for (var w2 = 0; w2 < 14; w2++) { var wx = (w2 * 83 + t * 20) % W; ctx.beginPath(); ctx.moveTo(wx, H * 0.4 + (w2 % 4) * 9); ctx.lineTo(wx + 22, H * 0.4 + (w2 % 4) * 9); ctx.stroke(); }
          // 오른쪽: 갈고리로 붙은 적선의 뱃전
          ctx.fillStyle = '#3a2618'; ctx.beginPath(); ctx.moveTo(W - 120, H * 0.3); ctx.lineTo(W, H * 0.26); ctx.lineTo(W, H * 0.6); ctx.lineTo(W - 150, H * 0.6); ctx.fill();
          ctx.strokeStyle = '#1a1008'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W - 60, H * 0.28); ctx.lineTo(W - 60, -10); ctx.stroke();
          // 돛대·돛·밧줄 (왼쪽 뒤)
          ctx.fillStyle = '#5a3a20'; ctx.fillRect(150, -10, 14, H * 0.58);
          ctx.fillStyle = '#efe4c8'; ctx.beginPath(); ctx.moveTo(60, 20); ctx.quadraticCurveTo(160, 35 + Math.sin(t) * 4, 260, 20); ctx.lineTo(268, 140); ctx.quadraticCurveTo(160, 160 + Math.sin(t) * 5, 52, 140); ctx.fill();
          ctx.strokeStyle = 'rgba(40,24,10,.6)'; ctx.lineWidth = 1.2; for (var r = 0; r < 6; r++) { ctx.beginPath(); ctx.moveTo(157, 0); ctx.lineTo(20 + r * 60 + ROPE() * 0, H * 0.46); ctx.stroke(); }
          // 뱃전 난간
          ctx.fillStyle = '#6a4424'; ctx.fillRect(0, H * 0.46, W - 150, 14);
          for (var bl = 0; bl < 22; bl++) { ctx.fillStyle = '#4a2c16'; ctx.fillRect(bl * 44 + 8, H * 0.46 + 14, 8, 30); }
          // 갑판
          var dg = ctx.createLinearGradient(0, H * 0.58, 0, H); dg.addColorStop(0, '#9a7040'); dg.addColorStop(1, '#6a4826'); ctx.fillStyle = dg; ctx.fillRect(0, H * 0.58, W, H * 0.42);
          ctx.strokeStyle = 'rgba(40,24,10,.35)'; ctx.lineWidth = 1; for (var pk = 0; pk < 8; pk++) { var py = H * 0.58 + pk * (pk + 4) * 2.2; ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(W, py); ctx.stroke(); }
          // 통·감긴 밧줄
          ctx.fillStyle = '#6a4020'; ctx.fillRect(40, H * 0.5, 44, 62); ctx.fillStyle = '#3a2210'; ctx.fillRect(40, H * 0.55, 44, 4); ctx.fillRect(40, H * 0.64, 44, 4);
          ctx.strokeStyle = '#b89a60'; ctx.lineWidth = 3; for (var rc = 0; rc < 4; rc++) { ctx.beginPath(); ctx.ellipse(960, H * 0.84, 34 - rc * 7, 10 - rc * 2, 0, 0, 7); ctx.stroke(); }
        }
        // 구경꾼 (난간·벽 앞에서 들썩인다)
        for (var k = 0; k < 16; k++) {
          var side = k < 8 ? 0 : 1, gx = side ? W - 330 + (k - 8) * 34 : 70 + k * 34, gy = H * (place === 'tavern' ? 0.6 : 0.56) + (k % 2) * 8;
          var hop = Math.max(0, Math.sin(t * (4 + k % 3) + k)) * (cheer[side] > 0 ? 6 : 1.5);
          ctx.fillStyle = side ? 'rgba(40,14,10,.85)' : 'rgba(14,24,44,.85)';
          ctx.beginPath(); ctx.ellipse(gx, gy - 22 - hop, 10, 18, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(gx, gy - 46 - hop, 7, 0, 7); ctx.fill();
          if (cheer[side] > 0) { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(gx + 6, gy - 34 - hop); ctx.lineTo(gx + 12, gy - 56 - hop); ctx.stroke(); }
        }
      }
      var cheer = [0, 0];
      var LOOK = {
        admiral: { coat: '#1d3f7a', trim: '#d9b45f', pants: '#e8dcc0', hat: 'tricorne', hatc: '#1a1a22', skin: '#e0b48a', hair: '#4a3020' },
        mate: { coat: '#4a5a2a', trim: '#c8b080', pants: '#cabb96', hat: 'cap', hatc: '#6a2a20', skin: '#d8a878', hair: '#2a1a10' },
        pirate: { coat: '#6a1a18', trim: '#e0c060', pants: '#2a2a2a', hat: 'bandana', hatc: '#b02820', skin: '#c89868', hair: '#1a1008', beard: 1 },
        captain: { coat: '#8a2420', trim: '#e8d8a0', pants: '#e8e0c8', hat: 'morion', hatc: '#a8b0b8', skin: '#e0b48a', hair: '#3a2410' },
        brawler: { coat: '#6a5030', trim: '#3a2a18', pants: '#4a3a28', hat: 'none', hatc: '#000', skin: '#d8a070', hair: '#3a2010', beard: 1, bare: 1 },
        rival: { coat: '#2a4a3a', trim: '#e0c890', pants: '#d8ccb0', hat: 'bicorne', hatc: '#161616', skin: '#e2b890', hair: '#6a4a2a' }
      };
      var attackColumns = motion.columns, attackRows = motion.rows;
      function smooth(q) { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); }
      /** 무릎을 굽힌 그림을 바닥에 붙여 천천히 기울인 뒤 실제 누운 그림으로 잇는다.
          외곽점으로 매 순간 바닥 접촉을 맞추므로 외투·장화가 땅 밑으로 내려가지 않는다. */
      function drawDown(f, L, k, progress) {
        var times = D.downMs, ms = Math.min(1, progress == null ? f.pt || 0 : progress) * downDuration() * 1000;
        var geo = L.cw / L.f === art.sheet.cell[0] && art.fallGeometry && art.fallGeometry[f.spriteId];
        var floor = geo ? geo.ground : L.py / L.f;
        function cell(col, bottom) {
          ctx.drawImage(f.spriteImg, col * L.cw, 2 * L.ch, L.cw, L.ch,
            -L.px * k, (floor - bottom - L.py / L.f) * L.f * k, L.cw * k, L.ch * k);
        }
        var hitBottom = geo ? geo.hit : L.py / L.f, kneeBottom = geo ? geo.knee : L.py / L.f;
        if (ms < times[0]) { cell(0, hitBottom); return; }
        if (ms < times[0] + times[1]) {
          var sit = smooth((ms - times[0]) / times[1]);
          // 머리와 팔이 반투명하게 두 벌로 겹치지 않게 한 번에 한 자세만 보인다.
          ctx.save(); ctx.translate(0, (floor - L.py / L.f) * L.f * k);
          ctx.scale(1, 1 - D.downSink * sit);
          // 정규 발밑으로 옮겨 줄인 뒤 원래 바닥 높이에 둔다.
          ctx.translate(0, -(floor - L.py / L.f) * L.f * k);
          if (sit < D.downKnee) cell(0, hitBottom);
          else cell(1, kneeBottom);
          ctx.restore(); return;
        }
        var fall = smooth((ms - times[0] - times[1]) / times[2]);
        // 빠른 착지에서 화면 갱신이 늦으면 무릎을 굽힌 채 기울어지는 구간을 통째로 건너뛸 수 있다.
        // 그때만 중간 자세를 한 번 보인다. 착지 시각과 실제 이동은 그대로 둔다.
        if (progress != null && !f.tiltShown && fall >= D.downRest / 2) {
          f.tiltShown = true;
          if (fall >= D.downRest) fall = D.downRest / 2;
        }
        if (fall === 1) { cell(2, geo && geo.restBottom || L.py / L.f); return; }
        if (geo && geo.restEdge && fall >= D.downRest) {
          // 쓰러지는 후반에는 무릎 자세를 작게 찌그러뜨리지 않는다.
          // 이미 다리를 편 원화의 크기는 유지하고, 남은 높이에 맞는 기울기를 찾는다.
          var upright = 0;
          geo.edge.forEach(function (v) { upright = Math.max(upright, -v[1]); });
          var targetHeight = upright * (1 - D.downSink) * (1 - fall) + geo.rest * fall;
          var lo = 0, hi = D.restTilt, tilt, high, low;
          for (var i = 0; i < 12; i++) {
            tilt = (lo + hi) / 2;
            var c = Math.cos(tilt), s = Math.sin(tilt);
            high = Infinity; low = -Infinity;
            for (var j = 0; j < geo.restEdge.length; j++) {
              var v = geo.restEdge[j], projected = s * v[0] + c * v[1];
              high = Math.min(high, projected); low = Math.max(low, projected);
            }
            if (low - high < targetHeight) lo = tilt; else hi = tilt;
          }
          ctx.save();
          ctx.translate(0, (floor - L.py / L.f - low) * L.f * k);
          ctx.rotate(tilt);
          ctx.drawImage(f.spriteImg, 2 * L.cw, 2 * L.ch, L.cw, L.ch, -L.px * k,
            -(geo.restBottom || L.py / L.f) * L.f * k, L.cw * k, L.ch * k);
          ctx.restore(); return;
        }
        if (fall < 1) {
          var angle = -D.downAngle * fall, cs = Math.cos(angle), sn = Math.sin(angle);
          var xs = 1 - (1 - D.downNarrow) * fall, ys = 1 - D.downSink * (1 - fall);
          var edge = geo ? geo.edge : [[-90, 0], [90, 0], [-90, -180], [90, -180]];
          var bottom = -Infinity, top = Infinity, left = Infinity, right = -Infinity, kneeHeight = 0;
          edge.forEach(function (v) {
            var x = cs * xs * v[0] - sn * ys * v[1], y = sn * xs * v[0] + cs * ys * v[1];
            bottom = Math.max(bottom, y); top = Math.min(top, y); left = Math.min(left, x); right = Math.max(right, x);
            kneeHeight = Math.max(kneeHeight, -v[1]);
          });
          // 기울어지는 중에도 머리가 위로 튀지 않고 바닥 쪽으로 계속 낮아진다.
          var height = kneeHeight * (1 - D.downSink) * (1 - fall) + (geo ? geo.rest : 60) * fall;
          var sink = height / Math.max(1, bottom - top);
          ctx.save();
          ctx.translate(-(left + right) * 0.5 * fall * L.f * k, (floor - L.py / L.f - bottom * sink) * L.f * k);
          ctx.scale(1, sink);
          ctx.rotate(angle); ctx.scale(xs, ys);
          ctx.drawImage(f.spriteImg, L.cw, 2 * L.ch, L.cw, L.ch,
            -L.px * k, -kneeBottom * L.f * k, L.cw * k, L.ch * k);
          ctx.restore();
        }
      }
      function drawSpriteFighter(f, bx, by, face, t) {
        var fr = motion.sample(f), img = fr[2] || f.spriteImg, L = art.layout(img);
        var geo = art.fallGeometry[f.spriteId], step = motion.stepFrame(f);
        // spriteSize = 원본 256px이 화면에서 차지하는 크기 (줄인 사본이면 그만큼 키운다)
        var k = motion.scale(f) / (L.f || 1), w = L.cw * k, h = L.ch * k, sx = fr[1] * L.cw, sy = fr[0] * L.ch;
        ctx.save(); ctx.translate(bx + f.x * face, by); ctx.scale(face * (step && step.flip ? -1 : 1), 1);
        if (bridge) {
          var slope = arena.slope(fighterX(f));
          ctx.translate(0,arena.board(fighterX(f)));
          ctx.transform(1,face*slope,0,1,0,0);
          if (geo && (step && step.source || f.pose === 'down' && (!f.preFall || f.fly)))
            ctx.translate(0,(art.sheet.pivot[1]-geo.ground)*L.f*k);
        }
        G.DuelStage.posture(ctx,f,t);
        if (step && step.source) {
          if (geo) ctx.translate(0, (geo.ground - art.sheet.pivot[1]) * L.f * k);
          motion.drawStep(ctx, f, step); ctx.restore(); return;
        }
        if (step) ctx.translate(0, -step.lift);
        if (f.pose === 'down' && (!f.preFall || f.fly)) {
          var airborne = f.preFall > 0 && f.fly;
          drawDown(f, L, k, airborne ? (1 - f.preFall / f.preTotal) * f.landingPt : null);
          if (f.flash > 0 && f.pt < 0.08) {
            resetMask(L.cw, L.ch); maskCtx.drawImage(f.spriteImg, 0, -2*L.ch);
            silhouette(f, -L.px*k, -L.py*k, w, h);
          }
          ctx.restore(); return;
        }
        if (f.pose === 'hit') {
          var recoil = Math.sin(Math.PI * Math.pow(Math.min(1, f.pt || 0), 0.55));
          ctx.transform(1, 0, D.hitLean * recoil, 1, 0, 0);
        }
        var measurements = G.DUEL_CHEST[f.spriteId];
        var offset = 3*((img === f.atkSheet ? 24 : img === f.reactSheet ? 48 : 0) + fr[0]*6 + fr[1]);
        if (geo && measurements && L.cw/L.f === art.sheet.cell[0]) {
          L.py = (measurements[offset+2] || geo.ground)*L.f;
          if (!bridge) ctx.translate(0, floorOffset(f));
        }
        var coat = G.DuelStage.surface(ctx,f,img,sx,sy,L,k,arena.wet,!s.settings || s.settings.duelInk !== false,material(f));
        ctx.drawImage(img, sx, sy, L.cw, L.ch, -L.px*k, -L.py*k, w, h);
        if (coat) coat();
        if (f.flash > 0) {
          resetMask(L.cw, L.ch);
          maskCtx.drawImage(img, -sx, -sy);
          silhouette(f, -L.px * k, -L.py * k, w, h, function () {
            ctx.drawImage(img, sx, sy, L.cw, L.ch, -L.px * k, -L.py * k, w, h);
          });
        }
        ctx.restore();
      }
      function resetMask(w, h) {
        if (mask.width !== Math.ceil(w) || mask.height !== Math.ceil(h)) { mask.width = Math.ceil(w); mask.height = Math.ceil(h); }
        maskCtx.globalCompositeOperation = 'source-over'; maskCtx.clearRect(0, 0, mask.width, mask.height);
      }
      function silhouette(f, x, y, w, h, repaint) {
        var F = impact.flash, alpha = Math.min(1, f.flash / F.fadeMs);
        maskCtx.globalCompositeOperation = 'source-atop';
        maskCtx.fillStyle = 'rgb(' + (f === me ? F.me : F.foe) + ')'; maskCtx.fillRect(0, 0, mask.width, mask.height);
        ctx.save(); ctx.globalAlpha = alpha * M.rig.rim;
        for (var i = 0; i < 8; i++) {
          var angle = i * Math.PI / 4;
          ctx.drawImage(mask, x + Math.cos(angle) * F.outline, y + Math.sin(angle) * F.outline, w, h);
        }
        ctx.globalAlpha = 1;
        if (repaint) repaint();
        ctx.globalAlpha = alpha * M.rig.flash;
        if (f.flash < F.fadeMs) ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(mask, x, y, w, h); ctx.restore();
      }
      /** 사람 그리기 (옆모습). face 1 = 오른쪽을 본다 */
      function drawFighter(f, bx, by, face, t) {
        ctx.save();
        var x = bx + face * f.x;
        ctx.translate(x + (f.kx || 0), by + (f.ky || 0));
        ctx.rotate(f.rot || 0);
        ctx.scale(1 + (f.sq || 0) * 0.4, 1 - (f.sq || 0));
        ctx.translate(-x, -by);
        paintFighter(f, bx, by, face, t);
        if (f.pose === 'bound' && strips.seize) {
          var knot = M.fx;
          drawEffect({ id: 'seize', dir: face, x: x, y: by - motion.height(f)*knot.knotY,
            scale: knot.knotScale, speed: 1, t: f.pt * M.bound / 1000 }, f.pt);
        }
        if (!f.spriteImg && f.flash > 0 && !(I && f.spriteKey && I.pending(f.spriteKey))) {
          resetMask(440, 320);
          var sceneCtx = ctx;
          try { ctx = maskCtx; paintFighter(f, 220 - f.x * face, 285, face, t); }
          finally { ctx = sceneCtx; }
          silhouette(f, x - 220, by - 285, 440, 320, function () { paintFighter(f, bx, by, face, t); });
        }
        ctx.restore();
      }
      function paintFighter(f, bx, by, face, t) {
        if (f.spriteImg) { drawSpriteFighter(f, bx, by, face, t); return; }
        if (f.spriteKey && I && I.pending(f.spriteKey)) return;   // 전투원 그림을 받는 중: 코드 그림을 내보이지 않고 기다린다
        var L = LOOK[f.look] || LOOK.brawler, k = f.pt, pose = f.pose;
        if (motion.moving[pose]) { if (pose === 'leave') face = -face; pose = 'run'; }
        if (pose === 'bound' || pose === 'yield' || pose === 'trip') pose = 'kneel';
        if (pose === 'parley' || pose === 'roar' || pose === 'bluff' || pose === 'victory') pose = 'shout';
        if (pose === 'seize' || pose === 'whiff' || pose === 'toss') pose = 'lunge';
        if (pose === 'ready' || pose === 'first' || pose === 'flourish') pose = 'windup';
        if (pose === 'resist' || pose === 'check' || pose === 'turn') pose = 'block';
        if (pose === 'dazed' || pose === 'startled') pose = 'hit';
        if (attackColumns[pose] != null) { k = (attackColumns[pose] + k) / 5; pose = pose === 'wind' ? 'windup' : 'lunge'; }
        if (pose === 'guard' || pose === 'guardHit' || pose === 'parry') pose = 'block';
        if (pose === 'rebound' || (f.preFall > 0 && !f.fly)) pose = 'hit';
        if (f.preFall > 0 && f.fly) k = (1 - f.preFall/f.preTotal) * f.landingPt;
        var bob = pose === 'idle' ? Math.sin(t * (D.breathRate || 1.35) + (face > 0 ? 0 : 1.5)) * 0.45 : 0;
        ctx.save(); ctx.translate(bx + f.x * face, by); ctx.scale(1.4, 1.4);
        if (pose === 'down') { var fallQ = smooth((k * downDuration() * 1000 - D.downMs[0]) / (D.downMs[1] + D.downMs[2])); ctx.translate(0, -10 * fallQ); ctx.rotate(-face * Math.PI / 2 * fallQ); }
        if (pose === 'kneel') ctx.translate(0, 22);
        ctx.scale(face, 1);
        // 다리
        var stepA = pose === 'run' ? Math.sin(t * 16) * 0.6 : pose === 'lunge' ? 0.7 : pose === 'hit' ? -0.3 : 0.28, legL = 46;
        ctx.strokeStyle = L.pants; ctx.lineWidth = 11; ctx.lineCap = 'round';
        if (pose === 'kneel') { ctx.beginPath(); ctx.moveTo(0, -60); ctx.lineTo(18, -30); ctx.lineTo(18, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -60); ctx.lineTo(-20, -22); ctx.lineTo(-40, -22); ctx.stroke(); }
        else { ctx.beginPath(); ctx.moveTo(0, -58 + bob); ctx.lineTo(Math.sin(stepA) * legL, -4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -58 + bob); ctx.lineTo(-Math.sin(stepA) * legL * 0.9, -4); ctx.stroke(); }
        ctx.fillStyle = '#1a120a'; if (pose !== 'kneel') { ctx.fillRect(Math.sin(stepA) * legL - 6, -10, 16, 10); ctx.fillRect(-Math.sin(stepA) * legL * 0.9 - 6, -10, 16, 10); }
        // 몸통 (외투)
        var lean = pose === 'lunge' ? 0.35 : pose === 'windup' ? -0.2 : pose === 'hit' ? -0.3 : pose === 'block' ? -0.08 : pose === 'shout' ? -0.12 : 0;
        ctx.save(); ctx.translate(0, -58 + bob); ctx.rotate(lean);
        ctx.fillStyle = L.coat; ctx.beginPath(); ctx.moveTo(-16, 4); ctx.lineTo(-13, -44); ctx.lineTo(13, -44); ctx.lineTo(18, 4); ctx.lineTo(24, 18); ctx.lineTo(-22, 18); ctx.closePath(); ctx.fill();
        if (L.bare) { ctx.fillStyle = '#e8dcc0'; ctx.fillRect(-9, -44, 18, 30); }
        ctx.strokeStyle = L.trim; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(0, 16); ctx.stroke();
        ctx.fillStyle = '#3a2410'; ctx.fillRect(-16, -12, 34, 5);
        // 머리
        ctx.fillStyle = L.skin; ctx.beginPath(); ctx.arc(2, -56, 11, 0, 7); ctx.fill();
        ctx.fillStyle = L.hair; ctx.beginPath(); ctx.arc(-2, -58, 11, Math.PI * 0.8, Math.PI * 1.9); ctx.fill();
        if (L.beard) { ctx.fillStyle = L.hair; ctx.beginPath(); ctx.arc(6, -49, 6, 0, Math.PI); ctx.fill(); }
        ctx.fillStyle = '#1a1008'; ctx.fillRect(8, -58, 2.5, 2.5);
        if (f.stun > 0 || f.dizzy > 0) { for (var st2 = 0; st2 < 3; st2++) { var sa = t * 4 + st2 * 2.1; ctx.fillStyle = '#ffe070'; ctx.beginPath(); ctx.arc(Math.cos(sa) * 16, -76 + Math.sin(sa) * 4, 3, 0, 7); ctx.fill(); } }
        // 모자
        ctx.fillStyle = L.hatc;
        if (L.hat === 'tricorne') { ctx.beginPath(); ctx.moveTo(-16, -63); ctx.lineTo(0, -76); ctx.lineTo(18, -63); ctx.lineTo(0, -66); ctx.fill(); ctx.strokeStyle = '#d9b45f'; ctx.lineWidth = 1.5; ctx.stroke(); }
        else if (L.hat === 'bicorne') { ctx.beginPath(); ctx.ellipse(1, -67, 18, 7, 0, Math.PI, 0); ctx.fill(); }
        else if (L.hat === 'bandana') { ctx.beginPath(); ctx.arc(1, -60, 12, Math.PI, 0); ctx.fill(); ctx.fillRect(-14, -60, 6, 12); }
        else if (L.hat === 'morion') { ctx.beginPath(); ctx.ellipse(1, -64, 17, 5, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(1, -66, 9, Math.PI, 0); ctx.fill(); ctx.fillRect(0, -80, 2, 8); }
        else if (L.hat === 'cap') { ctx.beginPath(); ctx.arc(1, -62, 11, Math.PI, 0); ctx.fill(); }
        // 팔과 칼
        var ang, reach = 1;
        if (pose === 'windup') ang = f.move === 'thrust' ? -0.1 : f.move === 'bash' ? -2.2 : -1.6;
        else if (pose === 'lunge') ang = f.move === 'thrust' ? 0 : f.move === 'bash' ? -2.2 + k * 2.8 : -1.5 + k * 2.3;
        else if (pose === 'block') ang = -1.25;
        else if (pose === 'hit') ang = -0.4;
        else if (pose === 'shout') ang = -2.3;
        else if (pose === 'shoot') ang = -0.05;
        else if (pose === 'down' || pose === 'kneel') ang = 0.9;
        else if (pose === 'run') ang = 0.6;
        else ang = -0.55 + Math.sin(t * 2) * 0.05;
        if (pose === 'lunge' && f.move === 'thrust') reach = 1.35;
        if (pose === 'lunge') ang += Math.atan2(f.armLift || 0, 100);
        ctx.save(); ctx.translate(4, -38); ctx.rotate(ang);
        ctx.strokeStyle = L.coat; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(26 * reach, 0); ctx.stroke();
        ctx.fillStyle = L.skin; ctx.beginPath(); ctx.arc(28 * reach, 0, 4.5, 0, 7); ctx.fill();
        if (pose === 'shoot') { ctx.fillStyle = '#3a2a1a'; ctx.fillRect(28, -4, 22, 6); ctx.fillStyle = '#6a4a2a'; ctx.fillRect(24, 0, 8, 10); }
        else {
          var sty = f.style, bl = sty === 'thrust' ? 64 : sty === 'bash' ? 50 : 56;
          ctx.translate(28 * reach, 0);
          ctx.fillStyle = '#c8a040'; ctx.fillRect(-2, -7, 5, 14);                                  // 코등이
          ctx.strokeStyle = '#e8ecf2'; ctx.lineWidth = sty === 'thrust' ? 2.5 : 4.5; ctx.lineCap = 'butt';
          ctx.beginPath(); ctx.moveTo(2, 0);
          if (sty === 'slash') ctx.quadraticCurveTo(bl * 0.6, -6, bl, -14); else ctx.lineTo(bl, 0);
          ctx.stroke();
          if (sty === 'bash') { ctx.fillStyle = '#c8ccd4'; ctx.beginPath(); ctx.moveTo(bl - 18, -3); ctx.lineTo(bl + 6, -12); ctx.lineTo(bl + 6, 10); ctx.lineTo(bl - 18, 5); ctx.fill(); }
          if (sty === 'thrust') { ctx.strokeStyle = '#c8a040'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 7, -1.2, 1.2); ctx.stroke(); }
        }
        ctx.restore();
        // 뒤쪽 팔 (찌르기 자세는 뒤로 든다)
        ctx.strokeStyle = L.coat; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-6, -38);
        if (f.style === 'thrust' && pose !== 'down' && pose !== 'kneel') ctx.lineTo(-24, -58); else ctx.lineTo(-14, -14);
        ctx.stroke();
        ctx.restore();
        ctx.restore();
      }
      function motionOn() {
        var enabled = s.settings && s.settings.shake;
        return enabled === true || (enabled !== false && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches));
      }
      function trace(type, fields) {
        var debug = G.Games.duelDebug;
        if (debug && debug.events) debug.events.push(Object.assign({ type: type, time: performance.now() }, fields));
      }
      function screenAllowed() {
        var now = performance.now();
        if (!motionOn() || now - lastScreen < impact.flash.screenMinGap) return false;
        lastScreen = now; return true;
      }
      function flashScreen(value, kind) {
        if (value && screenAllowed()) { screenFlash = value; trace('screen', { kind: kind, alpha: value }); }
      }
      function shake(amplitude, direction, vertical) {
        if (!motionOn()) return;
        springs.push({ at: performance.now(), dx: direction * amplitude, dy: vertical * amplitude });
        trace('shake', { x: direction * amplitude, y: vertical * amplitude });
      }
      function updateShake(now) {
        var x = 0, y = 0, S = impact.shake;
        springs = springs.filter(function (wave) {
          var age = (now - wave.at) / 1000, decay = Math.exp(-S.damp * age);
          var k = decay * Math.cos(2 * Math.PI * S.freq * age);
          x += k * wave.dx; y += k * wave.dy; return decay > 0.002;
        });
        shakeOffset.x = U.clamp(x, -S.max, S.max); shakeOffset.y = U.clamp(y, -S.max, S.max);
      }
      function pushBody(f, dx, dy, rot, sq, slide, projectile) {
        f.push = { age: 0, dx: dx, dy: dy, rot: rot, sq: sq, slide: slide, projectile: projectile,
          from: f.kx || 0, speed: fast ? impact.fastMotion : 1 };
      }
      function advanceFighter(f, dt) {
        var push = f.push, K = impact.knock;
        if (push) {
          push.age += dt * 1000 / push.speed;
          var slideMs = push.slide ? K.slideMs : 0, slideEnd = K.fastMs + slideMs;
          var slide = U.clamp((push.age - K.fastMs) / (slideMs || 1), 0, 1);
          var q = push.age < K.fastMs ? (push.slide ? K.fastPart : 1) * smooth(push.age / K.fastMs)
            : push.slide ? K.fastPart + (1 - K.fastPart) * (1 - (1 - slide) * (1 - slide)) : 1;
          var back = 1 - smooth((push.age - slideEnd) / K.returnMs);
          f.kx = (push.from * (1 - q) + push.dx * q) * back;
          f.ky = push.dy * q * back;
          f.rot = push.rot * q * back;
          f.sq = push.sq * q * back;
          if (push.slide && !push.dust && slide > 0 && !f.preFall && !push.projectile) {
            push.dust = true; footDust(f);
          }
          if (!back) f.push = null;
        }
        if (f.preFall > 0) {
          var elapsed = Math.min(dt, f.preFall);
          f.preFall = Math.max(0, f.preFall - elapsed);
          var phase = 1 - f.preFall / f.preTotal;
          if (f.fly) {
            f.ky = -impact.finish.lift * 4 * phase * (1 - phase);
            f.kx = f.finishDx * (1 - (1 - phase) * (1 - phase));
          } else f.kx += Math.sin(phase * Math.PI * 6);
          if (!f.preFall) {
            f.rot = f.sq = f.ky = 0; f.push = null;
            if (f.fly) {
              f.poseT = f.poseDur * (1 - f.landingPt); f.pt = f.landingPt;
              footDust(f); shake(impact.finish.landingShake, -faceOf(f), 0.45);
              sound('drop', 'duelDrop'); sound('land', 'duelLand'); sound('bass', 'thud', 0.45);
              trace('land', { side: f.side });
            }
          }
          dt -= elapsed;
        }
        if (f.poseT > 0) {
          f.poseT = Math.max(0, f.poseT - dt);
          f.pt = 1 - f.poseT / f.poseDur;
          if (f.pose === 'approach') {
            f.x = f.stepStart * (1 - motion.gait(f,f.pt,f.stepStart));
            if (!f.poseT) cue(f, 'ready', M.ready);
          }
          if (!f.poseT && f.pose === 'down' && f.hp <= 0 && !f.dropPlayed) {
            f.dropPlayed = true;
            if (f === en && !f.fly) { sound('land', 'duelLand'); sound('drop', 'duelDrop'); }
          }
          if (!f.poseT && !f.travel && attackColumns[f.pose] == null &&
            ['down','bound','yield','victory','accept','keep','leave','guard'].indexOf(f.pose) < 0) f.pose = 'idle';
        }
        if (f.travel) {
          var ease = f.pose === 'swing' ? Math.pow(f.pt, M.swingEase[f.variant]) :
            motion.moving[f.pose] ? f.pt : smooth(f.pt);
          ease = motion.travel(f,ease);
          f.x = f.travel.from + (f.travel.to - f.travel.from) * ease;
          // 몸을 압축했다가 앞발을 내딛는다. 휘두르기 시작할 때 이미 사정거리 일부를 좁혀 둔다.
          if (f.travel.coil) {
            var turn = motion.method(f).coil, low = f.travel.from-f.travel.coil, windPt = motion.phaseTime(f);
            if (f.female) {
              // ①  앞발을 심고 ② 뒷발을 끌어모아 짧게 멈춘 뒤 ③ 앞무릎을 펴며 파고든다.
              var g = M.gather, r = windPt, span = f.travel.to-f.travel.from;
              var plant = r<g.pivot ? g.plant*smooth(r/g.pivot) :
                g.plant+(1-g.plant)*smooth((r-g.pivot)/(1-g.pivot));
              f.x = f.travel.from + span*plant - f.travel.coil*g.arc*Math.sin(r*Math.PI*2);
            } else f.x = windPt<turn ? f.travel.from-f.travel.coil*smooth(windPt/turn) :
              low+(f.travel.to-low)*smooth((windPt-turn)/(1-turn));
          }
          f.armLift = f.travel.liftFrom + (f.travel.liftTo - f.travel.liftFrom) * ease;
          if (f.pose === 'swing') f.depth = -motion.track(f,simTime)[2]*M.rig.lift;
        } else if (f.tx != null) f.x += (f.tx - f.x) * Math.min(1, dt * 10);
        // 좁은 외나무다리에서는 발을 옆으로 빼지 않고 디딘 발을 축으로 돈다.
        f.lane = 0; f.pivot = 0;
        if (f.female && !bridge && f.pose !== 'contact') {
          var track = motion.track(f,simTime);
          if (track && track[6]) f.lane = track[6]*M.gather.depth*Math.sin(Math.PI*motion.phaseTime(f));
        }
        if (f.pose==='guard' || f.pose==='parry' || f.pose==='guardHit') {
          var slip = f.incoming==='bash' || f.incoming==='thrust';
          var angle = Math.sin(Math.PI*f.pt)*motion.method(f).brace;
          f.pivot = (slip ? 1 : -1)*angle*M.cut.pivot;
          if (!bridge && slip) f.lane -= angle*M.cut.sidestep;
        }
      }
      var simTime = 0, sleepers = [];
      function sceneWait(ms) { return new Promise(function (resolve) { sleepers.push({ end: simTime + ms, resolve: resolve }); }); }
      function draw() {
        var now = performance.now(), dt = Math.max(0, (now - last) / 1000);
        var start = Math.max(last, freezeUntil), moving = Math.max(0, now - start);
        var slowed = Math.max(0, Math.min(now, slowEnd) - Math.max(start, slowStart));
        var sdt = Math.min(0.05, (moving - slowed * (1 - impact.slowmo.scale)) / 1000);
        last = now; simTime += sdt * 1000;
        [me, en].forEach(function (f) {
          advanceFighter(f, sdt);
          f.flash = Math.max(0, (f.flash || 0) - dt * 1000);
        });
        cheer = cheer.map(function (c) { return Math.max(0, c - sdt); });
        if (G.Audio && G.Audio.amb) {
          var base = place==='tavern' || place==='city' ? mix.indoor : aboard ? mix.murmur : mix.field;
          var air = base+Math.min(1,Math.max(cheer[0],cheer[1]))*mix.rise;
          if (me.pose==='swing' || en.pose==='swing' || now<freezeUntil) air *= mix.duck;
          G.Audio.amb({duelPeople:!live || (paused && !busy) ? 0 : air});
        }
        updateShake(now);
        var t = simTime / 1000, slow = now >= slowStart && now < slowEnd;
        ctx.save();
        if (motionOn()) {
          ctx.translate(shakeOffset.x, shakeOffset.y);
          if (shakeT > 0) ctx.translate((Math.random() * 2 - 1) * shakeT * D.shakeX, (Math.random() * 2 - 1) * shakeT * D.shakeY);
          if (slow) {
            var zoom = 1 + impact.slowmo.zoom * Math.sin(Math.PI * (now - slowStart) / (slowEnd - slowStart));
            ctx.translate(W/2, H/2); ctx.scale(zoom, zoom); ctx.translate(-W/2, -H/2);
          }
        }
        arena.camera(me,en,sdt,motionOn(),t);
        ctx.save();
        if (slow || now < tintUntil) ctx.filter = 'saturate(' + (slow ? 0.7 : saturation) + ')';
        drawScene(t); ctx.restore();
        arena.air(t,false);
        var gy = groundY;
        [me, en].forEach(function (f) {
          if (motionFighter === f || (f.spriteKey && !f.spriteImg && I && I.pending(f.spriteKey))) return;
          var radius = f.spriteImg ? D.shadow.spriteRadius * motion.scale(f)*256/D.spriteSize : D.shadow.fallbackRadius;
          if (f.pose === 'down') radius *= D.shadow.downSpread;
          var step = motion.stepFrame(f);
          A.drawGroundShadow(ctx, fighterX(f), gy + (f.lane || 0) + D.shadow.y + floorOffset(f), radius, bridge ? D.arena.plankShadow : D.shadow.depth, D.shadow.opacity,
            (step ? step.lift : 0) - (f.ky || 0) - (f.depth || 0));
        });
        if (motionFighter !== me) drawFighter(me, posX(me), gy + (me.depth || 0) + (me.lane || 0), 1, t);
        if (motionFighter !== en) drawFighter(en, posX(en), gy + (en.depth || 0) + (en.lane || 0), -1, t);
        arena.air(t,true);
        var signal = M.wind[en.variant || en.move];
        if (en.pose === 'wind' && en.pt >= signal && motionFighter !== en) {
          var tip = weaponTip(en, 1), glow = (en.pt - signal) / (1 - signal);
          drawEffect({ id: 'glint', dir: -1, x: fighterX(en) - tip.x, y: gy + tip.y, t: glow * 0.21, speed: 1,
            tint: intentSeen ? { slash: '#ffd368', thrust: '#abecff', bash: '#ff9658' }[en.move] : null,
            scale: intentSeen ? 0.37 : 0.2 }, glow);
        }
        if (fx.length > impact.fxCap) {
          var excess = fx.length - impact.fxCap;
          fx = fx.filter(function (e) { if (excess > 0 && e.kind === 'hitParticle') { excess--; return false; } return true; });
          if (fx.length > impact.fxCap) fx.splice(0, fx.length - impact.fxCap);
        }
        fx.forEach(function (e) {
          if (now < freezeUntil && (e.kind === 'hitParticle' || e.contactNumber)) return;
          e.t += sdt; var q = e.t / e.life; if (q < 0 || q >= 1) return;
          if (e.kind === 'blade') {
            var user = e.fighter, tip = null;
            if (user.pose === 'swing' && user.pt < 1) {
              tip = weaponTip(user, user.pt >= M.extend[e.move] ? 3 : 2);
              tip.x = fighterX(user)+e.dir*tip.x;
              tip.y += groundY+(user.armLift || 0)+(user.depth || 0)+(user.lane || 0);
            }
            arena.trail(e,tip);
          }
          else if (e.kind === 'strip') drawEffect(e, q);
          else if (e.kind === 'hitParticle' && e.tile >= 0 && strips.debris_atlas) {
            var chips = strips.debris_atlas, width = chips.width / 12, size = e.r * 3;
            ctx.save(); ctx.translate(e.x + e.vx*e.t, e.y + e.vy*e.t + 90*e.t*e.t);
            ctx.rotate(q * (e.tile + 1)); ctx.globalAlpha = 1-q;
            ctx.drawImage(chips, e.tile*width, 0, width, chips.height, -size/2, -size/2, size, size); ctx.restore();
          }
          else if (e.kind === 'hitParticle') { ctx.fillStyle = 'rgba(' + e.col + ',' + (1 - q) + ')'; ctx.beginPath(); ctx.arc(e.x + e.vx * e.t, e.y + e.vy * e.t + 90 * e.t * e.t, e.r * (1 - q * 0.55), 0, 7); ctx.fill(); }
          else if (e.kind === 'num') { ctx.font = '800 ' + (e.big ? 34 : e.small ? 21 : 26) + 'px ' + fontFamily; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,' + (1 - q) + ')'; ctx.strokeText(e.text, e.x, e.y - q * 46); ctx.fillStyle = 'rgba(' + e.col + ',' + (1 - q) + ')'; ctx.fillText(e.text, e.x, e.y - q * 46); }
          else if (e.kind === 'bubble') { var al = q < 0.1 ? q * 10 : q > 0.85 ? (1 - q) / 0.15 : 1; ctx.font = '800 20px ' + fontFamily; var tw = ctx.measureText(e.text).width + 24; ctx.fillStyle = 'rgba(255,250,236,' + al * 0.95 + ')'; ctx.strokeStyle = 'rgba(40,24,10,' + al + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.rect(e.x - tw / 2, e.y - 40, tw, 32); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(e.x - 8, e.y - 8); ctx.lineTo(e.x, e.y + 6); ctx.lineTo(e.x + 8, e.y - 8); ctx.fill(); ctx.fillStyle = 'rgba(40,20,8,' + al + ')'; ctx.textAlign = 'center'; ctx.fillText(e.text, e.x, e.y - 17); }
          else if (e.kind === 'banner') { var ab = q < 0.12 ? q / 0.12 : q > 0.75 ? (1 - q) / 0.25 : 1; ctx.font = '800 40px ' + fontFamily; ctx.textAlign = 'center'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(20,10,0,' + ab + ')'; ctx.strokeText(e.text, W / 2, 62); ctx.fillStyle = 'rgba(255,222,130,' + ab + ')'; ctx.fillText(e.text, W / 2, 62); if (e.sub) { ctx.font = '700 18px ' + fontFamily; ctx.lineWidth = 4; ctx.strokeText(e.sub, W / 2, 90); ctx.fillStyle = 'rgba(255,240,210,' + ab + ')'; ctx.fillText(e.sub, W / 2, 90); } }
          else if (e.kind === 'smoke') { ctx.fillStyle = 'rgba(230,230,225,' + 0.6 * (1 - q) + ')'; ctx.beginPath(); ctx.arc(e.x + q * 20 * e.d, e.y - q * 16, 8 + q * 24, 0, 7); ctx.fill(); }
          else if (e.kind === 'flashS') { ctx.fillStyle = 'rgba(255,230,140,' + (1 - q) + ')'; ctx.beginPath(); ctx.arc(e.x, e.y, 10 + q * 8, 0, 7); ctx.fill(); }
        });
        fx = fx.filter(function (e) { return e.t < e.life; });
        if (shakeT > 0) shakeT = Math.max(0, shakeT - dt * D.shakeDecay);
        ctx.restore();
        if (screenFlash > 0 && motionOn()) { ctx.fillStyle = 'rgba(' + screenFlashRgb + ',' + screenFlash + ')'; ctx.fillRect(0, 0, W, H); }
        if (vignette > 0) {
          var rim = ctx.createRadialGradient(W/2, H/2, H * 0.4, W/2, H/2, W * 0.55);
          rim.addColorStop(0, 'transparent'); rim.addColorStop(1, 'rgba(146,20,12,' + vignette + ')');
          ctx.fillStyle = rim; ctx.fillRect(0, 0, W, H); vignette = Math.max(0, vignette - dt * 0.9);
        }
        sleepers = sleepers.filter(function (wait) { if (simTime + 0.01 < wait.end) return true; wait.resolve(); return false; });
        if (screenFlash > 0) screenFlash = Math.max(0, screenFlash - dt * D.flashDecay);
      }
      var drawClock = {};
      (function loop() {
        if (!live) return;
        if (UI.scenePaused(win.back)) last = performance.now();
        else if (G.Game.frameDue(drawClock, performance.now())) draw();
        requestAnimationFrame(loop);
      })();

      // ------------------------------------------------ 연출 도우미
      function sleep(ms) { return new Promise(function (r) { setTimeout(r, fast ? ms * 0.5 : ms); }); }
      function pose(f, name, dur) {
        f.pose = name; f.pt = 0; f.poseT = f.poseDur = dur || M.announce / 1000;
        f.stepStart = f.x; f.depth = 0;
        trace('pose', { side: f.side, name: name, move: f.variant || f.move });
      }
      function faceOf(f) { return f === me ? 1 : -1; }
      function fighterX(f) { return posX(f) + f.x * faceOf(f) + (f.kx || 0); }
      function floorOffset(f) {
        var geo = f.spriteImg && art.fallGeometry[f.spriteId];
        if (bridge) return arena.board(fighterX(f));
        return geo ? (geo.ground-art.sheet.pivot[1])*motion.scale(f) : 0;
      }
      function weaponTip(a, col) {
        var data = art.contact && art.contact[a.spriteId];
        var row = data && (a.atkSheet && data[attackRows[a.variant === 'rise' ? 'rise' : a.move]] || data.base);
        var ix = !a.atkSheet && col === 3 && a.variant === 'bash' && row && row[4] ? 4 : col;
        var tip = col===2 && G.DUEL_SWING[a.spriteId] ? G.DUEL_SWING[a.spriteId][attackRows[a.variant]] : row && row[ix];
        if (col === 3 && G.DUEL_EDGE[a.spriteId]) tip = G.DUEL_EDGE[a.spriteId][attackRows[a.variant]] || tip;
        var k = motion.scale(a);
        if (!tip || !a.spriteImg) return col === 1 ? { x: 35, y: -158 } : { x: 130, y: -120 };
        var fr = motion.sample({pose:col===3?'contact':col===2?'swing':'wind',pt:col===2?0:1,
          variant:a.variant, move:a.move, atkSheet:a.atkSheet, school:a.school, spriteId:a.spriteId, female:a.female});
        var body = G.DUEL_CHEST[a.spriteId], i = 3*((fr[2] ? 24 : 0)+fr[0]*6+fr[1]);
        var floor = body && body[i+2] || art.sheet.pivot[1];
        return { x: (tip[0] - art.sheet.pivot[0]) * k, y: (tip[1] - floor) * k + floorOffset(a) };
      }
      function contactPoint(a, b, mv, kind) {
        var dir = faceOf(a), data = art.contact && art.contact[b.spriteId];
        var height = b.spriteImg && data ? motion.height(b) : D.spriteSize * 0.9;
        var front = fighterX(b) - dir * height * 0.18, clash = kind !== 'hit';
        var guard = clash && b.spriteImg && (b.guardPoint || G.DUEL_GUARD[b.spriteId]), scale = motion.scale(b);
        if (guard) return { x:fighterX(b)-dir*guard[1]*scale, y:groundY+floorOffset(b)+(b.ky||0)+guard[2]*scale*(1-(b.guardSink||0)), front:front };
        var tip = weaponTip(a, 3), x = fighterX(a) + dir * tip.x;
        var offset = clash ? -12 : U.clamp((x - front) * dir, -10, 30);
        var jitter = clash ? 0 : (Math.random() * 2 - 1) * impact.contact.jitter;
        return { x: front + dir * offset, y: groundY + floorOffset(b) + (b.ky || 0) - height * (clash ? 0.65 : impact.contact[mv]) + jitter, front: front };
      }
      function material(f) {
        if (f.armorId) return f.armorId === 'leather' ? 'leather' : 'armor';
        var table = art.material || {};
        if ((table.armor || []).indexOf(f.spriteId) >= 0) return 'armor';
        return (table.leather || []).indexOf(f.spriteId) >= 0 ? 'leather' : 'cloth';
      }
      function effect(id, point, dir, scale, tint) {
        var spec = art.fx && art.fx[id], duration = spec ? spec.ms.reduce(function (a,b) { return a+b; }, 0) : 220;
        var speed = fast ? impact.fastMotion : 1;
        fx.push({ kind: 'strip', id: id, x: point.x, y: point.y, dir: dir, scale: scale, tint: tint,
          t: 0, life: duration * speed / 1000, speed: speed });
      }
      function blade(f, point, ms) {
        var speed = fast ? impact.fastMotion : 1;
        var from = weaponTip(f,1);
        fx.push({ fighter:f, startX:fighterX(f)+faceOf(f)*from.x, startY:groundY+from.y, kind:'blade', move:f.variant, region:motion.pathKey(f,f.variant), dir:faceOf(f), t:0,
          unit:motion.height(f)/175*M.rig.trail, turn:motion.method(f).turn, x:point.x, y:point.y, swing:ms*speed/1000,
          life:(ms+M.rig.afterglow)*speed/1000 });
      }
      function footDust(f) {
        effect(aboard ? 'dust_deck' : 'dust_feet', { x: fighterX(f), y: groundY }, -faceOf(f), 0.34);
      }
      function drawEffect(e, q) {
        var spec = art.fx && art.fx[e.id], img = strips[e.id];
        ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.dir * e.scale, e.scale);
        if (spec && img) {
          var i = 0, ms = e.t * 1000 / e.speed, cw = img.width / spec.frames;
          while (i < spec.frames-1 && ms >= spec.ms[i]) ms -= spec.ms[i++];
          ctx.globalCompositeOperation = spec.blend === 'lighter' ? 'lighter' : 'source-over';
          ctx.drawImage(img, i * cw, 0, cw, img.height, -spec.pivot[0], -spec.pivot[1], spec.cell[0], spec.cell[1]);
        } else {
          // 그림이 없어도 같은 접점에 수별 궤적·충격파를 그린다.
          ctx.globalAlpha = 1 - q; ctx.strokeStyle = e.tint || '#ffe3a7'; ctx.lineWidth = 4 + 3*(1-q);
          ctx.beginPath();
          if (e.id === 'trail_thrust') { ctx.moveTo(-330, 0); ctx.lineTo(0, 0); }
          else if (e.id.indexOf('trail_') === 0) {
            var dy = e.id === 'trail_slash_up' ? 125 : e.id === 'trail_slash_flat' ? 15 : -125;
            ctx.moveTo(-320, dy); ctx.quadraticCurveTo(-120, dy*1.55, 0, 0);
          } else if (/dust|blunt/.test(e.id)) ctx.ellipse(0, 0, 18 + q*72, 12 + q*38, 0, 0, 7);
          else if (e.id === 'ink_drops') {
            ctx.fillStyle = '#712e32';
            for (var j=0; j<4; j++) { ctx.beginPath(); ctx.arc(q*(j+1)*16, -Math.sin(j+1)*q*52, 3, 0, 7); ctx.fill(); }
          } else {
            var rays = e.id === 'clash_parry' ? 12 : 4;
            for (var k=0; k<rays; k++) {
              var angle = k * 2 * Math.PI / rays;
              ctx.moveTo(0,0); ctx.lineTo(Math.cos(angle)*(72-30*q), Math.sin(angle)*(72-30*q));
            }
          }
          ctx.stroke();
        }
        if (e.tint) {
          ctx.strokeStyle = e.tint; ctx.globalAlpha = 1 - q; ctx.lineWidth = 5; ctx.beginPath();
          ctx.moveTo(-32,0); ctx.lineTo(32,0); ctx.moveTo(0,-36); ctx.lineTo(0,36); ctx.stroke();
        }
        ctx.restore();
      }
      var lastSound = {};
      function sampleSound(key,index,rate,gain) {
        trace('audio',{key:key,index:index,rate:rate,gain:gain});
        if (G.Audio && G.Audio.unitVoice) G.Audio.unitVoice(key,index,rate,gain);
      }
      function swingSound(f,mv) {
        var n = f.cries || 0, heavy = motion.strongCut(f), tired = motion.injury(f)>=2;
        var rate = mix.variation[(n+(f===me ? 0 : 1))%3]*(tired ? mix.tired : 1);
        f.cries = n+1;
        sampleSound(f.female?'duelVoiceF':'duelVoiceM',heavy && !f.twice ? 2 : n%2,rate,heavy ? mix.effort : mix.voice);
        sampleSound('duelSweep',mv==='thrust'?1:heavy?2:0,rate,mix.air);
        sound('swing','swing'+mv[0].toUpperCase()+mv.slice(1),mix.floor);
      }
      function crowdSound(force) {
        if (!force && simTime-lastCheer<mix.cheerGap) return;
        lastCheer=simTime;
        sampleSound('duelCrowd',0,force ? 1.02 : .92,force ? mix.effort : mix.floor);
      }
      function steelSound(parry,mv) {
        sampleSound('duelSteel',parry ? 3 : 4,mv==='bash' ? .88 : 1.05,mix.steel);
        sound('contact',parry?'duelParry':'block',mix.metal);
        if (parry) crowdSound(false);
      }
      function sound(layer, name, gain) {
        var now = performance.now();
        if (!G.Audio || now - (lastSound[layer] == null ? -Infinity : lastSound[layer]) < impact.soundGap) return;
        lastSound[layer] = now; G.Audio.sfx(name, undefined, gain);
      }
      function downDuration() { return D.downMs.reduce(function (sum, ms) { return sum + ms; }, 0) / 1000; }
      function landingRemaining(f) { return (Math.max(0, f.poseT) + (f.preFall || 0)) * 1000 + Math.max(0, slowEnd - performance.now()); }
      function posX(f) { return W/2-faceOf(f)*M.exchange.halfGap; }
      function banner(text, sub) { fx = fx.filter(function (e) { return e.kind !== 'banner'; }); fx.push({ kind: 'banner', text: text, sub: sub, t: 0, life: 1.5 }); }
      function bubble(f, text) { fx.push({ kind: 'bubble', text: text, x: posX(f) + f.x * (f === me ? 1 : -1), y: groundY - 190, t: 0, life: 1.6 }); }
      function num(f, text, col, big, point, small) { var drift = U.rf(-12, 12); fx.push({ kind: 'num', text: text, col: col || '255,236,160', big: big, small: small, contactNumber: !!point, x: point ? point.x : posX(f) + drift, y: point ? point.y - 10 : groundY - 170, t: 0, life: 1.1 }); }
      function hitstop(level) {
        var now = performance.now(), ms = impact.hitstop[level] * (fast ? impact.fastHitstop : 1);
        if (now - lastStop < impact.minStopGap) return Promise.resolve();
        lastStop = now; freezeUntil = now + ms;
        trace('hitstop', { level: level, ms: ms });
        draw();
        return new Promise(function (resolve) { setTimeout(resolve, ms); });
      }
      function debris(a, point, mat, shield, seed) {
        // 기존 한 타의 장식 난수 순서를 지킨다. 꺼진 재질과 상한도 다음 합의 주사위를 바꾸지 않는다.
        for (var i = 0; i < D.hitParticles; i++) {
          var x = point.x + U.rf(-5,5), y = point.y + U.rf(-5,5);
          var vx = U.rf(-75,75), vy = U.rf(-95,20), r = U.rf(1.5,3.8), bright = U.chance(0.55);
          if (fx.length >= impact.fxCap || (mat === 'cloth' && i > 3)) continue;
          var col = mat === 'armor' ? (bright ? '255,236,184' : '246,141,59') : mat === 'cloth' ? '252,231,198' : '164,106,62';
          var group = shield ? 4 : mat === 'armor' ? 0 : mat === 'leather' ? 8 : -1;
          fx.push({ kind: 'hitParticle', x: x, y: y, vx: faceOf(a) * (vx + 38), vy: vy, r: r, col: col,
            tile: group < 0 ? -1 : group + ((i + Math.floor(seed * 4)) % 4), t: 0, life: D.particleLife });
        }
      }
      async function impactHit(a, b, d, opts) {
        draw();
        b.dropPlayed = false;
        var mv = opts.mv, point = opts.point, dir = faceOf(a), mat = material(b);
        var previous = motion.injury(b);
        d = Math.max(1, Math.round(d)); b.hp = Math.max(0, b.hp - d);
        if (previous < motion.injury(b)) {
          b.scars = b.scars || [];
          b.scars[previous] = { move: mv, y: (point.y - groundY - floorOffset(b))/motion.height(b) };
        }
        var dead = b.hp === 0, captured = dead && b === en && stance === 'capture';
        var ko = dead && !captured, F = impact.flash, K = impact.knock[mv];
        var level = ko ? (b === me ? 'koMe' : 'ko') : opts.combo ? (opts.last ? 'comboEnd' : 'comboHit')
          : opts.big ? 'heavy' : opts.adv > 0 ? 'adv' : 'light';
        var strong = level === 'heavy' || level === 'adv' || level === 'comboEnd', index = ko ? 2 : strong ? 1 : 0;
        b.matchup = opts.adv || 0;
        b.hardHit = strong || ko;
        b.flash = F.whiteMs + F.fadeMs; b.reaction = opts.projectile ? null : mv;
        b.preFall = 0; b.fly = false;
        var reactionMs = opts.projectile ? D.hitMs : M.reactionMs[strong ? 2 : b.matchup + 1];
        pose(b, captured ? 'bound' : ko ? 'down' : 'hit',
          (ko ? downDuration() : (captured ? M.bound : reactionMs) / 1000) * (fast ? 0.5 : 1));
        if (ko) {
          b.tiltShown = false;
          b.fly = b !== me && (mv === 'bash' || opts.big || opts.finisher);
          b.preFall = b.preTotal = (b.fly ? impact.finish.flyMs : impact.finish.braceMs) * (fast ? 0.5 : 1) / 1000;
          b.finishDx = dir * K.dx[2];
          b.landingPt = 1 - D.downMs[D.downMs.length - 1] / (downDuration() * 1000);
        }
        var deform = b.reactSheet ? 0.5 : 1;
        var scale = strong || dead ? 1 : M.recoilScale[b.matchup + 1];
        pushBody(b, dir*K.dx[index]*(level === 'comboHit' ? 0.6 : scale), K.dy[index],
          opts.projectile || dead ? 0 : dir*K.rot*deform, dead ? 0 : (K.squash || K.fold || 0)*deform, strong || ko, opts.projectile);
        if (opts.seed != null) debris(a, point, mat, false, opts.seed);
        effect(mv === 'thrust' ? 'impact_pierce' : mv === 'bash' ? 'impact_blunt' : 'impact_cut', point, dir, strong || ko ? 0.56 : 0.39);
        if (mat === 'cloth' && (!s.settings || s.settings.duelInk !== false)) effect('ink_drops', point, dir, 0.28);
        num(b, '−' + d, b === me ? '255,140,120' : '255,236,160', strong || ko, point, level === 'comboHit');
        a.spirit = Math.min(100, a.spirit + 10); b.spirit = Math.min(100, b.spirit + 4);
        gauges();
        cheer[b === me ? 1 : 0] = 1.2;
        trace('contact', { kind: 'hit', move: mv, level: level, adv: b.matchup, outcome: captured ? 'capture' : ko ? 'down' : 'hit',
          x: point.x, y: point.y, front: point.front, dir: dir, material: mat });
        var amplitude = (level === 'comboEnd' ? impact.shake.heavy : impact.shake[level])*mix.recoil;
        if (b === me && !ko && level !== 'comboHit') amplitude = Math.max(amplitude, impact.shake.taken);
        shake(amplitude, dir, mv === 'bash' ? 0.5 : b === me ? 0.4 : 0);
        if (b === me) {
          vignette = ko ? F.vignetteKoMe : F.vignetteTaken; trace('vignette', { alpha: vignette });
          if (strong || ko) { saturation = ko ? 0.5 : 0.8; tintUntil = performance.now() + (ko ? 600 : 150); }
        } else if (ko) { effect('ko_burst', point, dir, 0.5); trace('koBurst'); flashScreen(F.screenKo, level); }
        else if (level === 'comboEnd' || (opts.crit && !opts.combo)) flashScreen(opts.combo ? F.screenComboEnd : F.screenCrit, level);
        var gain = level==='comboHit' ? mix.combo : strong || ko ? mix.steel : 1;
        sampleSound('duelSteel',mat==='armor'?2:mat==='leather'?1:0,mv==='bash' ? .85 : 1,gain);
        sound('contact', 'hit' + mat[0].toUpperCase() + mat.slice(1), mix.metal*gain);
        sound('bass', ko ? 'thudKo' : 'thud', mix.slam*gain*(strong || ko?1:mix.floor));
        if (strong || ko || motion.strongCut(a)) crowdSound(ko);
        if (level === 'comboEnd') sound('ring', 'duelRing');
        if (ko && b === me) sound('drop', 'duelDrop');
        await hitstop(level);
        if (ko && b === en && (legendId(en) || en.look === 'rival' || enemy.duelBoss || power(en) >= power(me) * impact.finish.rivalPower)) {
          slowStart = performance.now(); slowEnd = slowStart + impact.slowmo.ms * (fast ? 0.5 : 1);
          trace('slowmo', { ms: slowEnd - slowStart, scale: impact.slowmo.scale });
        }
        return mat;
      }
      function other(f) { return f === me ? en : me; }
      function stK(f, key) { if (f !== me || !stance) return 1; return STANCE[stance][key]; }

      // ------------------------------------------------ 한 합
      function hitChance(a, b, adv) {
        var c = 0.62 + (a.sword - b.sword) * 0.06 + (a.might - b.might) / 250 + adv * 0.15;
        if (b === me && stance === 'guard') c -= 0.12;
        if (a === en && flags.bluffEn > 0) c -= 0.3;
        return U.clamp(c, 0.15, 0.95);
      }
      /** 방어: 피해 × (1 − 방어/(방어+k)), 줄이는 몫은 cap까지 (G.BALANCE.duelArmor — QA 2026-10-23) */
      function armorK(b) { var A = (G.BALANCE && G.BALANCE.duelArmor) || { k: 60, cap: 0.4 }, df = Math.max(0, b.def || 0); return 1 - Math.min(A.cap, df / (df + A.k)); }
      function dmgOf(a, b, adv, k) {
        var d = (6 + a.might * 0.12 + a.sword * 2.5 + a.atk * 0.7) * stK(a, 'dmg') * (adv > 0 ? 1.35 : adv < 0 ? 0.75 : 1) * U.rf(0.85, 1.15) * (k || 1) * armorK(b);
        d *= b === me && stance ? STANCE[stance].taken : 1;
        return Math.max(1, d);
      }
      function advOf(m1, m2) { return BEATS[m1] === m2 ? 1 : BEATS[m2] === m1 ? -1 : 0; }
      async function stage(a, name, ms, x, lift, coil) {
        var duration = ms * (fast ? impact.fastMotion : 1);
        if (x == null) x = a.x;
        pose(a, name, duration / 1000);
        a.travel = { from: a.x, to: x, coil:coil, liftFrom: a.armLift || 0, liftTo: lift || 0 }; a.tx = null;
        await sceneWait(duration);
        a.x = x; a.armLift = lift || 0; a.travel = null; a.depth = 0;
        if (attackColumns[name] == null && name !== 'leave') a.pose = 'idle';
      }
      function cue(f, name, ms) {
        pose(f, name, ms * (fast ? impact.fastMotion : 1) / 1000);
      }
      function gust(f) {
        var dir = faceOf(f);
        effect('sidestep', { x: fighterX(f) - dir * M.fx.windX, y: groundY - motion.height(f) * M.fx.windY }, dir, M.fx.slipScale);
        footDust(f);
      }
      async function miss(a, b, mv) {
        a.move = a.variant = mv;
        await Promise.all([stage(a, 'pursue', M.pursuit, M.pursuitX), stage(b, 'retreat', M.pursuit, M.feintX)]);
        await Promise.all([stage(a, 'whiff', M.whiff, M.whiffX), stage(b, 'turn', M.whiff)]);
        num(a, '헛침', '220,220,220');
        await Promise.all([stage(a, 'exposed', M.turn, 0), stage(b, 'return', M.turn, 0)]);
      }
      function target(a, b, kind) {
        var tip = weaponTip(a,3), dir = faceOf(a), scale = motion.scale(b);
        // 원화의 칼날을 따라 높이를 정한다. 막을 때는 그 높이와 가장 가까운 방어 자세를 고른다.
        var levels = b.spriteImg && G.DUEL_LEVELS[b.spriteId];
        b.guardPoint = null; b.guardSink = 0; b.incoming = a.variant;
        if (kind !== 'hit' && levels && a.spriteImg) {
          var desired = (tip.y-floorOffset(b)-(b.ky||0))/scale;
          b.guardPoint = levels.reduce(function (u,v) { return Math.abs(v[2]-desired)<Math.abs(u[2]-desired) ? v : u; });
          b.guardSink = U.clamp(1-desired/b.guardPoint[2],0,M.lowGuard);
        }
        var point = contactPoint(a, b, a.variant, kind), origin = posX(a)+(a.kx || 0);
        var x = U.clamp((point.x-origin)*dir-tip.x,0,M.reachLimit);
        var lift = U.clamp(point.y-groundY-tip.y,-68,58);
        if (a.spriteImg) {
          var foot = origin+dir*x, bladeY = groundY+tip.y;
          if (bridge) bladeY += arena.board(foot)-floorOffset(a)+arena.slope(foot)*dir*tip.x;
          point.y = kind === 'hit' ? bladeY : (point.y+bladeY)/2;
          lift = 0;
        }
        return { point:point, lift:lift, x:x };
      }
      /** 판정은 한 번만 뽑고, 그 결과를 다섯 구간에 걸쳐 보여 준다. */
      async function strike(a, mv, opts) {
        opts = opts || {};
        var b = other(a), adv = opts.noAdv ? 0 : advOf(mv, b.move || b.style);
        var hc = opts.sure ? 1 : hitChance(a, b, adv) + (opts.hitK || 0);
        var ok = b.stun > 0 || U.chance(hc), h, crit = false;
        if (ok) {
          h = dmgOf(a, b, adv, opts.k); crit = !opts.noCrit && U.chance(0.05 + a.sword * 0.03);
          if (crit) h *= 1.6;
          if (opts.ignoreArmor) h /= armorK(b);
        }
        var streakHeavy = false;
        if (opts.exchange && impact.streak.on) {
          a.hitStreak = ok ? (a.lastHitRound === round - 1 ? a.hitStreak + 1 : 1) : 0;
          if (ok) a.lastHitRound = round;
          streakHeavy = ok && a.hitStreak % Math.max(1, impact.streak.n) === 0;
        }
        var kind = ok ? 'hit' : adv < 0 || b.sword - a.sword >= 2 ? 'parry' : 'block';
        var combo = opts.combo, lastHit = combo && combo.i === combo.n - 1;
        a.move = mv; a.variant = lastHit ? 'rise' : mv;
        var dir = faceOf(a), timing = impact.timing[mv];
        var gapX = (fighterX(b)-fighterX(a))*dir - weaponTip(a,3).x - motion.height(b)*.18;
        a.twice = !combo && a.previous===mv && !a.twice; a.previous = mv;
        var method = motion.method(a), E = M.exchange;
        var stepX = a.x + Math.max(0,gapX)*(M.stepIn[a.variant]+method.advance+(a.twice?M.repeat.step:0)+(a.female ? M.gather.reach : 0));
        var beat = motion.rhythm(a,timing,kind,opts), wind = beat.wind, swing = beat.swing;
        b.guardPoint = null; b.guardSink = 0; b.incoming = a.variant;
        if (!ok) cue(b,'guard',wind+swing);
        else if (!b.stun && !combo && b.pose==='idle') cue(b,'read',wind+swing);
        trace('beat',{side:a.side,method:a.method,move:a.variant,wind:wind,swing:swing,gap:beat.gap,rest:beat.rest,total:beat.total,reply:!!opts.reply});
        await stage(a,'wind',wind,stepX,0,impact.timing.windPull*method.pull*(a.twice?M.repeat.pull:1));
        if (gapX > M.walk.stride*.5) footDust(a);
        var aim = target(a, b, kind), point = aim.point, lift = aim.lift, lunge = aim.x;
        swingSound(a,mv);
        blade(a,point,swing);
        await stage(a, 'swing', swing, lunge, lift);
        pose(a, 'contact', 1);
        var seed = U.rand(), recoil = 0, speed = fast ? impact.fastMotion : 1;
        if (ok) {
          var mat = await impactHit(a, b, h, { mv: a.variant, point: point, crit: crit, big: crit || opts.big || streakHeavy, adv: adv,
            combo: combo, last: lastHit, finisher: opts.finisher || combo, seed: seed });
          if (mat === 'armor') recoil = impact.recoil.armor;
          if (crit) bubble(a, '일섬!');
        } else {
          var parry = kind === 'parry', shield = art.material && art.material.shield.indexOf(b.spriteId) >= 0;
          pose(b, parry ? 'parry' : 'guardHit', impact.gapAfter[kind] * speed / 1000);
          pushBody(b, dir * (parry ? -10 : impact.recoil.defBlock)*motion.method(b).brace, 0, 0, 0, false);
          b.spirit = Math.min(100, b.spirit + 6);
          num(b, parry ? b.school.tech.flank+'!' : b.school.guard, parry && b === me ? '255,226,144' : '200,220,255', parry, point);
          effect(parry ? 'clash_parry' : 'clash_block', point, dir, parry ? 0.55 : 0.42);
          if (shield) {
            for (var chip = 0; chip < 3; chip++) fx.push({ kind: 'hitParticle', x: point.x, y: point.y, vx: dir*(35+chip*16),
              vy: -35-chip*18, r: 3, col: '168,113,67', tile: 4+(chip+Math.floor(seed*4))%4, t: 0, life: D.particleLife });
          }
          steelSound(parry,mv); if (shield) sound('shield','hitShield');
          if (parry) flashScreen(impact.flash.screenParry * (b === me ? 1 : 2/3), kind);
          shake(impact.shake[kind], dir, 0);
          trace('contact', { kind: kind, move: mv, adv: adv, x: point.x, y: point.y, dir: dir, front: point.front });
          await hitstop(kind); recoil = parry ? impact.recoil.parried : impact.recoil.block;
        }
        if (recoil) pushBody(a,-dir*recoil*mix.recoil,0,-dir*0.03,0,false);
        var gap = beat.gap, follow = beat.follow;
        var close = opts.opening && b.hp>0 ? Math.min(E.close,lunge*E.stay) : 0;
        if (kind === 'parry') {
          await stage(a,'rebound',gap,close);
        } else {
          await stage(a, 'follow', follow, lunge + (ok ? M.followX[a.variant]*method.reach : 0), lift * 0.5);
          var link = combo && !lastHit && ok && b.hp>0;
          await stage(a, 'recover', gap - follow, link ? lunge*M.link : close, 0);
        }
        pose(a,'idle',0.01);
        a.armLift = 0; a.tx = link || close ? null : 0;
        return { ok:ok, adv:adv, kind:kind, rest:beat.rest };
      }
      // 첫 칼을 다 거두기 전에 되받는다. 아낀 시간은 공방 뒤 서로 한 발씩 거리를 재는 데 쓴다.
      async function measure(ms) {
        if (ms<=0 || !me.hp || !en.hp) return;
        var E = M.exchange, back = ms*E.release;
        await Promise.all([me,en].map(async function (f) {
          await stage(f,'measure',back,-E.stepBack*motion.method(f).stride);
          await stage(f,'ready',ms-back,0);
        }));
      }
      function pickEnemyMove() {
        var rec = myHist.slice(-3), cnt = {}; rec.forEach(function (m) { cnt[m] = (cnt[m] || 0) + 1; });
        var fav = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
        if (fav && U.chance(0.2 + en.sword * 0.1)) return COUNTER[fav];
        return U.chance(0.5) ? en.style : U.pick(['slash', 'thrust', 'bash']);
      }
      var myHist = [];
      function prepareIntent() {
        enIntent = pickEnemyMove();
        intentSeen = U.chance(0.4 + me.sword * 0.14);
        var iEl = el.querySelector('.intent');
        iEl.innerHTML = intentSeen ? '— 상대가 <b>' + en.school.moves[enIntent] + '</b>' + U.jx(en.school.moves[enIntent], '을/를') + ' 노리는 듯하다 → <b>' + me.school.moves[COUNTER[enIntent]] + '</b>' + U.jx(me.school.moves[COUNTER[enIntent]], '이/가') + ' 유리' : '— 상대의 수가 읽히지 않는다';
        moveBtns();
      }
      function myMove() {
        if (myNext !== 'auto') return myNext;
        return intentSeen ? COUNTER[enIntent] : me.style;
      }
      /** 보통 합: 먼저 치는 쪽이 치고, 버티면 받아친다 */
      async function exchange() {
        var mv = myMove(), emv = enIntent || en.style;
        myHist.push(mv); me.move = mv; en.move = emv;
        var ini = me.might * 0.5 + me.sword * 10 + U.rf(0, 25) + (flags.first ? 60 : 0), eni = en.might * 0.5 + en.sword * 10 + U.rf(0, 25);
        var order = ini >= eni ? [me, en] : [en, me];
        var firstHit = false, spare = 0;
        say('제 ' + (round + 1) + ' 합 — ' + (me.m ? U.esc(me.name) : '나') + ': <b>' + me.school.moves[mv] + '</b> · ' + U.esc(en.name) + ': <b>' + en.school.moves[emv] + '</b>' + (advOf(mv, emv) > 0 ? ' <span class="good-text">상성 유리!</span>' : advOf(mv, emv) < 0 ? ' <span class="warn-text">상성 불리</span>' : ''));
        for (var i = 0; i < 2; i++) {
          var a = order[i], b = other(a);
          if (a.hp <= 0 || b.hp <= 0) break;
          if (a.stun > 0) { a.stun--; bubble(a, '...!'); await stage(a, 'dazed', M.dazed, 0); continue; }
          if (a === en && flags.feintMe) {                                   // 거짓퇴각에 걸려 헛친다
            flags.feintMe = false; await miss(a, me, emv);
            await strike(me, mv, { k: 1.5, sure: true, big: true }); continue;
          }
          var k = 1;
          if (i === 1 && firstHit && flags.first && a === en) k = 0.5;
          var r = await strike(a, a === me ? mv : emv, { k:k,exchange:true,opening:i===0 && !b.stun && !flags.feintMe,
            reply:i===1 && spare>0,hitK:a===me && flags.first ? 0.25 : 0 });
          spare += r.rest;
          if (i === 0 && r.ok) firstHit = true;
        }
        await measure(spare);
        flags.first = false;
        if (flags.bluffEn > 0) flags.bluffEn--;
        me.spirit = Math.min(100, me.spirit + 3); en.spirit = Math.min(100, en.spirit + 3);
      }

      // ------------------------------------------------ 기술
      function techOk(tc, f) {
        f = f || me; var o = other(f);
        if (f.used[tc.id] && tc.once) return false;
        if (f.spirit < tc.cost) return false;
        if (tc.id === 'deathblow') return o.hp <= o.maxHp * 0.45 || f.might >= 80;
        if (tc.id === 'capture') return o.hp <= o.maxHp * (f === me && stance === 'capture' ? 0.4 : 0.35);
        if (tc.id === 'persuade') return o.hp <= o.maxHp * 0.5 || o.spirit <= 20;
        if (tc.id === 'swap') return f === me && !opt.noSwap && !swapped && !!swapCandidate(me);
        return true;
      }
      async function useTech(id, f) {
        f = f || me; var o = other(f), tc = TECH.filter(function (x) { return x.id === id; })[0];
        f.spirit -= tc.cost; f.used[id] = (f.used[id] || 0) + 1;
        var who = f === me ? (me.m ? U.esc(me.name) : '제독') : U.esc(en.name);
        var title = technique(f,tc);
        var subtitle = techDetail(f, tc);
        banner(title, (f === me ? '' : U.esc(en.name) + ' — ') + subtitle);
        await sleep(M.announce);
        var pr = function (base) { return U.clamp(base, 0.05, 0.95); };
        var dir = faceOf(f);
        if (id === 'deathblow') {
          var p1 = pr(0.3 + (power(f) - power(o)) / 150 + (1 - o.hp / o.maxHp) * 0.35 + (f === me && stance === 'allout' ? 0.1 : 0));
          var deathMotion = await startMotion(finisherKey(f, 'deathblow'), f, true, true, '일격필살', (f === me ? (me.m ? me.name : '제독') : en.name) + ' — ' + f.school.moves[f.style]);
          if (deathMotion) { await sleep(M.cutin); stopMotion(); }
          f.move = f.variant = f.style;
          await stage(f, 'wind', M.flourish, -impact.timing.windPull);
          var aim = target(f, o, 'hit'), deathPoint = aim.point;
          swingSound(f,f.style);
          blade(f,deathPoint,impact.timing[f.style].swing);
          await stage(f, 'swing', impact.timing[f.style].swing, aim.x, aim.lift);
          pose(f, 'contact', 1);
          var deathHit = U.chance(p1);
          var wardD = deathHit && o === me && !me.m && G.Ward ? G.Ward.item('deathblow') : null;   // 수호 유물(아이아스의 방패): 일격필살이 방패에 걸린다
          if (wardD) deathHit = false;
          if (deathHit) { await impactHit(f, o, Math.max(o.hp, o.maxHp * 0.6), { mv: f.style, point: deathPoint, big: true, finisher: true }); say(who + '의 일격필살! 단칼에 베어 넘겼다!'); }
          else if (wardD) {
            effect('clash_block', deathPoint, dir, 0.42); cue(o, 'guardHit', M.resist);
            num(o, '막음', '255,226,150'); bubble(o, '어림없다!');
            say(who + '의 일격필살이 ' + wardD.name + '에 걸려 멈췄다! 크게 빈틈을 드러냈다.');
          } else {
            cue(o, 'check', M.resist); num(o, '빗나감', '220,220,220');
            say(who + '의 일격필살이 빗나갔다! 크게 빈틈을 드러냈다.');
          }
          await stage(f, deathHit ? 'follow' : 'exposed', M.turn, aim.x, aim.lift * M.pullBack);
          await stage(f, 'recover', M.recover, 0);
          if (!deathHit) await strike(o, o.style, { k: 1.4, sure: true, big: true });
        } else if (id === 'first') {
          flags.first = f === me; bubble(f, '먼저 간다!');
          say(who + U.jx(f === me && !me.m ? '제독' : f.name, '이/가') + ' 칼끝을 겨누며 선수를 노린다.');
          await stage(f, 'first', M.first, M.offerX);
          if (f === en) await strike(en, en.style, { hitK: 0.25 });
          else await stage(f, 'release', M.turn, 0);
        } else if (id === 'flank') {
          // 예전 기술 ID를 유지한다. 도발에 응한 상대의 칼을 받아낸 뒤 반격만 한 번 판정한다.
          if (!o.stun) {
            o.move = o.variant = f === me ? enIntent || o.style : myMove();
            f.incoming = o.variant; o.twice = false;
            await Promise.all([stage(f,'flank',M.bind,M.bindX*motion.method(f).bind),stage(o,'wind',M.bind,-impact.timing.windPull)]);
            var bind = target(o,f,'parry'), approach = impact.timing[o.move].swing;
            swingSound(o,o.move);
            blade(o,bind.point,approach);
            await Promise.all([stage(o,'swing',approach,bind.x,bind.lift),stage(f,'guard',approach)]);
            pose(o,'contact',1); cue(f,'parry',M.releaseBlade);
            effect('clash_parry',bind.point,dir,.55);
            steelSound(true,o.move); shake(impact.shake.parry*mix.recoil,dir,0);
            trace('bind',{ side:f.side, region:f.school.id, x:bind.point.x, y:bind.point.y });
            await hitstop('parry');
            await stage(o,'rebound',M.releaseBlade*M.exchange.deflect,0);
          }
          var reply = await strike(f,f.school.reply,{ noAdv:true,k:counter.damage,hitK:counter.accuracy,ignoreArmor:true,reply:!o.stun });
          await measure(reply.rest+(o.stun?0:M.releaseBlade*(1-M.exchange.deflect)));
          say(who + '의 ' + title + ' — ' + f.school.moves[f.school.reply] + (reply.ok ? ' 적중!' : ' 방어에 막혔다.'));
        } else if (id === 'capture') {
          var p2 = pr(0.35 + (f.might - o.might) / 120 + (f === me && stance === 'capture' ? 0.2 : 0) + (1 - o.hp / o.maxHp) * 0.3);
          f.move = f.variant = 'bash';
          cue(o, 'guard', M.seize);
          await stage(f, 'seize', M.seize, M.seizeX);
          effect('clash_block', contactPoint(f, o, 'bash', 'block'), dir, 0.34);
          if (U.chance(p2)) {
            cue(o, 'bound', M.bound); bubble(o, '크윽... 졌다');
            await stage(f, 'lock', M.lock);
            say(who + U.jx(f === me && !me.m ? '제독' : f.name, '이/가') + ' 칼을 쳐 떨어뜨리고 ' + U.esc(o.name) + U.jx(o.name, '을/를') + ' 사로잡았다!');
            await stage(f, 'release', M.release, M.offerX);
            end(f === me ? 'capture' : 'captured'); return 'end';
          }
          say('생포에 실패했다! ' + U.esc(o.name) + U.jx(o.name, '이/가') + ' 뿌리치고 받아친다.');
          await Promise.all([stage(o, 'resist', M.resist), stage(f, 'rebound', M.resist, 0)]);
          await strike(o, o.style, { k: 1.2 });
        } else if (id === 'feint') {
          var p3 = 0.5 + (f.int - o.int) / 150;
          gust(f); await stage(f, 'retreat', M.feint, M.feintX);
          if (U.chance(f === me ? pr(p3) : p3)) {
            if (f === me) {
              flags.feintMe = true; bubble(o, '거기 서라!');
              say(U.esc(o.name) + U.jx(o.name, '이/가') + ' 물러서는 척에 속아 쫓아온다 — 다음에 헛친다!');
              await stage(f, 'turn', M.turn);
              await stage(f, 'return', M.recover, 0);
            } else {
              say(U.esc(en.name) + U.jx(en.name, '이/가') + ' 물러서는 척한다 — 쫓아 들어가다 헛쳤다!');
              await miss(o, f, myMove());
              await strike(f, f.style, { k: 1.4, sure: true, big: true });
            }
          } else {
            if (f === me) {
              f.spirit = Math.max(0, f.spirit - 10); o.spirit = Math.min(100, o.spirit + 10);
              say(U.esc(o.name) + U.jx(o.name, '은/는') + ' 속지 않았다.');
            } else say(U.esc(en.name) + '의 거짓퇴각을 알아챘다.');
            await Promise.all([stage(o, 'check', M.resist), stage(f, 'return', M.resist, 0)]);
          }
        } else if (id === 'secret') {
          var gun = f === me ? f.shoot >= 1 : (en.look === 'pirate' || en.look === 'captain') && U.chance(0.6);
          var secretMotion = await startMotion(finisherKey(f, 'secret', gun), f, false);
          if (!gun && G.Audio) G.Audio.sfx('draw');
          await stage(f, 'draw', M.secretDraw);
          if (gun) { fx.push({ kind: 'flashS', x: posX(f) + (f === me ? 60 : -60), y: groundY - 56, t: 0, life: 0.2 }); for (var sm = 0; sm < 3; sm++) fx.push({ kind: 'smoke', x: posX(f) + (f === me ? 66 : -66), y: groundY - 56, d: f === me ? 1 : -1, t: -sm * 0.05, life: 1.4 }); if (G.Audio) G.Audio.sfx('gun'); }
          await stage(f, gun ? 'shoot' : 'toss', M.secretThrow, M.offerX);
          var dd = o.maxHp * U.rf(gun ? 0.22 : 0.16, gun ? 0.3 : 0.22);
          var wardG = o === me && !me.m && G.Ward ? G.Ward.item('gun') : null;   // 수호 유물(아이기스): 탄환·던진 단검이 튕겨 나간다
          if (wardG) { effect('clash_block', contactPoint(f, o, 'thrust', 'block'), faceOf(f), 0.42); pose(o, 'block', 0.4); num(o, '막음', '255,226,150'); }
          else await impactHit(f, o, dd, { mv: 'thrust', point: contactPoint(f, o, 'thrust', 'hit'), big: true, projectile: true });
          result.secret = result.secret || f === me;
          bubble(o, gun ? '비겁한 놈!' : '단검이라니!'); say(who + U.jx(f === me && !me.m ? '제독' : f.name, '이/가') + ' 품에서 ' + (gun ? '권총을 꺼내 쏘았다!' : '단검을 던졌다!') + (wardG ? ' 그러나 ' + (gun ? '탄환' : '단검') + U.jx(gun ? '탄환' : '단검', '이/가') + ' ' + wardG.name + '에 맞고 튕겨 나갔다!' : '') + ' 구경꾼들이 야유한다.');
          cheer[f === me ? 0 : 1] = 0; cheer[f === me ? 1 : 0] = 1.5;
          await stage(f, 'pocket', M.secretRecover, 0);
          if (secretMotion) stopMotion();
          if (o.preFall > 0) await sceneWait((o.preFall + 0.02) * 1000);
        } else if (id === 'lure') {
          var p4 = pr(0.45 + (f.int - o.int) / 150 + (aboard ? 0.08 : 0));
          await stage(f, 'lure', M.lure, M.lureX);
          if (U.chance(p4)) {
            o.stun = 1; o.spirit = Math.max(0, o.spirit - 10);
            await stage(o, 'pursue', M.pursuit, M.pursuitX);
            footDust(o); bubble(o, bridge ? '발이 미끄러진다!' : aboard ? '으악, 밧줄이!' : '어이쿠!');
            say(U.esc(o.name) + U.jx(o.name, '이/가') + (bridge ? ' 젖은 널빤지에서 발을 헛디뎠다!' : aboard ? ' 젖은 갑판에 미끄러져 밧줄에 걸려 넘어졌다!' : place === 'tavern' ? ' 의자에 걸려 넘어졌다!' : ' 발을 헛디뎌 넘어졌다!') + ' (한 합 쉰다)');
            await stage(o, 'trip', M.trip, M.staggerX);
            await Promise.all([stage(f, 'return', M.recover, 0), stage(o, 'dazed', M.recover, 0)]);
          } else {
            say(U.esc(o.name) + U.jx(o.name, '은/는') + ' 유인에 넘어가지 않았다.');
            await Promise.all([stage(o, 'check', M.resist), stage(f, 'return', M.resist, 0)]);
          }
        } else if (id === 'swap') {
          var nf = swapCandidate(me); swapped = true; result.swapped = nf.m || 'admiral';
          var oldM = me.m;
          await stage(me, 'leave', M.leave, M.exitX);
          // 물러난 사람: 다친 만큼 기록
          if (oldM) { if (me.hp < me.maxHp * 0.5) oldM.hurt = G.Game.state.day + 10; }
          else G.Game.state.player.hp = U.clamp(Math.round(100 * me.hp / me.maxHp), 5, 100);
          var keep = { spirit: Math.max(20, me.spirit * 0.5), used: me.used };
          Object.keys(me).forEach(function (kk) { if (kk !== 'side') delete me[kk]; });
          Object.assign(me, nf, { side: 'me', spirit: keep.spirit, used: keep.used, x: M.exitX, tx: null, pose: 'idle', pt: 0, stun: 0, dizzy: 0, flash: 0 });
          fighterSprite(me);
          if (me.hp == null) me.hp = me.maxHp;
          result.mate = nf.m || null;
          setPortrait(me, '.rd-side.me'); bars(); moveBtns(); techBtns();
          if (me.spriteKey) await I.load(me.spriteKey);
          await stage(me, 'enter', M.entry, 0); footDust(me); bubble(me, '제가 상대하겠습니다!');
          say('<b>' + U.esc(nf.name) + '</b>' + U.jx(nf.name, '이/가') + ' 대신 나섰다! (무력 ' + nf.might + ' · 검술 ' + nf.sword + ')');
          await stage(me, 'ready', M.settle);
        } else if (id === 'persuade') {
          var p5 = pr(0.2 + (f.cha - 50) / 150 + (f.speech || 0) * 0.1 + (1 - o.hp / o.maxHp) * 0.3 - (o.look === 'rival' ? 0.15 : 0));
          bubble(f, U.pick(['칼을 거두시오! 더 피를 볼 것 없소.', '이만하면 됐소. 항복하시오.', '당신 같은 사람을 잃기는 아깝소.']));
          cue(o, 'listen', M.listen);
          effect('parley', { x: fighterX(f) + dir*M.fx.voiceX, y: groundY - motion.height(f)*M.fx.voiceY }, dir, M.fx.voiceScale);
          await stage(f, 'parley', M.parley, M.offerX);
          var p5ok = U.chance(p5); if (f === me && !me.m && G.Growth) G.Growth.persuade(p5ok, p5ok ? '설득 경험 — 칼을 거두게 했다' : null);
          if (p5ok) { cue(o, 'yield', M.yield); bubble(o, '...알았다. 내가 졌소.'); say(U.esc(o.name) + U.jx(o.name, '이/가') + ' 칼을 내려놓았다!'); end(f === me ? 'persuade' : 'persuaded'); return 'end'; }
          o.spirit = Math.min(100, o.spirit + 25); bubble(o, '웃기지 마라!'); say('설득이 먹히지 않았다. ' + U.esc(o.name) + U.jx(o.name, '이/가') + ' 더욱 격앙했다! (상대 기세 +25)');
          await Promise.all([stage(o, 'roar', M.roar), stage(f, 'release', M.release, 0)]);
        } else if (id === 'bluff') {
          var p6 = pr(0.45 + (f.int - o.int) / 120);
          bubble(f, aboard ? U.pick(['네 배에 불이 붙었다!', '저기 해군이 온다!', '네 부하들이 달아난다!']) : U.pick(['경비대가 온다!', '네 지갑이 없어졌다!']));
          await stage(f, 'bluff', M.bluff);
          if (U.chance(p6)) { o.spirit = Math.max(0, o.spirit - 30); if (f === me) flags.bluffEn = 2; bubble(o, '뭐, 뭐라고?!'); say(U.esc(o.name) + U.jx(o.name, '이/가') + ' 허보에 흔들렸다! (기세 −30, 두 합 동안 덜 맞힌다)'); await stage(o, 'startled', M.dazed); }
          else { bubble(o, '어림없다!'); say(U.esc(o.name) + U.jx(o.name, '은/는') + ' 흔들리지 않았다.'); await stage(o, 'check', M.resist); }
        } else if (id === 'roar') {
          var p7 = pr(0.4 + (f.might + f.cha - o.might - o.int) / 250);
          var shout = U.pick(['물러서라!!', '덤벼라, 이 겁쟁이!', '누구 앞이라고!']);
          // 호통: 먼저 인물 컷인이 화면을 덮고 고함을 띄운 뒤, 원래의 호통 기운(roar GIF)이 퍼진다
          if (await startMotion(finisherKey(f, 'cutin'), f, true, true, '호통', shout)) { shakeT = 0.35; await sleep(M.cutin); stopMotion(); }
          var roarMotion = await startMotion(finisherKey(f, 'roar'), f, false);
          bubble(f, shout);
          shakeT = 0.5; await stage(f, 'roar', M.roar);
          if (roarMotion) stopMotion();
          var wardR = o === me && !me.m && G.Ward ? G.Ward.item('roar') : null;   // 수호 유물(만파식적): 호통에 흔들리지 않는다
          if (wardR) { f.spirit = Math.max(0, f.spirit - 5); bubble(o, '……'); say('귓가에 ' + wardR.name + ' 소리가 감도는 듯하다 — 제독은 호통에 조금도 흔들리지 않았다.'); }
          else if (U.chance(p7)) {
            if (o.hp <= o.maxHp * 0.25 && f === me) { bubble(o, '히익!'); say(U.esc(o.name) + U.jx(o.name, '이/가') + ' 호통에 겁을 먹고 달아났다!'); await stage(o, 'leave', M.leave, M.exitX); end('rout'); return 'end'; }
            o.stun = 1; o.spirit = Math.max(0, o.spirit - 20); bubble(o, '...!'); say(U.esc(o.name) + U.jx(o.name, '이/가') + ' 호통에 얼어붙었다! (한 합 쉰다, 기세 −20)');
            await stage(o, 'dazed', M.dazed);
          } else { f.spirit = Math.max(0, f.spirit - 5); say(U.esc(o.name) + U.jx(o.name, '은/는') + ' 코웃음을 쳤다.'); }
          if (!o.stun) await stage(o, 'resist', M.resist);
        } else if (id === 'special') {
          var sp = specialOf(f,legendId(f)); banner(sp[0] + '!', sp[1] + ' — ' + sp[2]);
          var specialMotion = await startMotion(finisherKey(f, 'special'), f, true, true, sp[0], sp[1]);
          if (specialMotion) { await sleep(M.cutin); stopMotion(); }
          else await stage(f, 'flourish', M.flourish);
          if (f.style === 'slash') { for (var h3 = 0; h3 < 3 && o.hp > 0; h3++) await strike(f, 'slash', { k: 0.75, sure: !(o === me && stance === 'guard' && U.chance(0.3)), noAdv: true, combo: { i: h3, n: 3 }, big: h3 === 2 }); }
          else if (f.style === 'thrust') await strike(f, 'thrust', { k: 2.4, sure: true, noAdv: true, ignoreArmor: true, big: true });
          else { await strike(f, 'bash', { k: 2.0, sure: !(o === me && stance === 'guard' && U.chance(0.3)), noAdv: true, big: true }); if (o.hp > 0) { o.stun = 1; say(U.esc(o.name) + U.jx(o.name, '이/가') + ' 비틀거린다!'); } }
          f.tx = 0;
        }
        bars();
        return null;
      }
      /** 상대(적)가 기술을 쓸까 */
      function enemyTech() {
        var cands = [];
        if (techOk(TECH[11], en)) cands.push(['special', 1]);
        if (techOk(TECH[0], en) && me.hp <= me.maxHp * 0.35) cands.push(['deathblow', 0.6]);
        if (techOk(TECH[10], en) && U.chance(0.25)) cands.push(['roar', 0.35]);
        if (techOk(TECH[1], en) && U.chance(0.2)) cands.push(['first', 0.3]);
        if (techOk(TECH[4], en) && U.chance(0.12)) cands.push(['feint', 0.3]);
        if (en.look === 'pirate' && !en.used.secret && en.hp < en.maxHp * 0.4 && U.chance(0.35)) cands.push(['secret', 0.5]);
        for (var i = 0; i < cands.length; i++) if (U.chance(cands[i][1])) return cands[i][0];
        return null;
      }

      // ------------------------------------------------ 흐름
      var queued = null, timer = null;
      async function step() {
        if (over || busy || paused || !stance) return;
        busy = true; clearTimeout(timer);
        try {
          var r = null;
          if (queued) { var q = queued; queued = null; r = await useTech(q); }
          else {
            var et = enemyTech();
            if (et) r = await useTech(et, en);
            else await exchange();
          }
          if (r) return;
          if (en.hp <= 0) return end(stance === 'capture' ? 'capture' : 'ko');
          if (stance === 'capture' && en.hp <= en.maxHp * 0.15 && me.hp > 0) {
            bubble(en, '그, 그만! 항복한다!'); say(U.esc(en.name) + U.jx(en.name, '이/가') + ' 무릎을 꿇었다 — 사로잡았다!');
            return end('capture');
          }
          if (me.hp <= 0) return end('lose');
          round++; bars();
          prepareIntent(); techBtns();
        } catch (e) { console.error(e); }
        busy = false;
        schedule();
      }
      function schedule() { clearTimeout(timer); if (!over && !paused && stance) timer = setTimeout(step, fast ? 650 : 1400); }
      function end(how) {
        if (over) return; over = true; clearTimeout(timer); busy = true;
        bars();
        var winHow = { ko: 1, capture: 1, persuade: 1, rout: 1 };
        var res = winHow[how] ? 'win' : how === 'flee' ? 'flee' : 'lose';
        result.how = how === 'captured' || how === 'persuaded' ? 'lose' : how; result.stance = stance;
        if (['capture','captured','persuade','persuaded'].indexOf(how) >= 0) sound('drop', 'duelDrop');
        if (res !== 'flee') {
          var winner = res === 'win' ? me : en, loser = other(winner);
          var bound = how === 'capture' || how === 'captured', conceded = how === 'persuade' || how === 'persuaded';
          if (bound && loser.pose !== 'bound') cue(loser, 'bound', M.bound);
          if (conceded && loser.pose !== 'yield') cue(loser, 'yield', M.yield);
          if (!bound && !conceded && how !== 'rout' && loser.pose !== 'down') pose(loser, 'down', downDuration() * (fast ? 0.5 : 1));
          cue(winner, bound ? 'keep' : conceded ? 'accept' : 'victory', M.victory);
          cheer[winner === me ? 0 : 1] = 3;
          banner({ ko: '승리!', capture: '생포!', persuade: '설득 성공!', rout: '상대가 달아났다!' }[how] || '패배...');
        } else banner('물러섰다');
        if (!me.m && me.admiral) p.hp = U.clamp(Math.round(100 * me.hp / me.maxHp), 5, 100);
        if (res === 'lose' && G.Hell) G.Hell.lost('duel', me.m || null);   // 헬: 일기토에서 지면 싸운 사람이 죽는다 (js/systems/hell.js)
        if (!me.m && me.admiral && G.Growth) G.Growth.duel(res);   // 제독이 직접 칼을 맞댄 일기토만 경험이 된다 (js/systems/growth.js)
        say(res === 'win' ? '<span class="good-text">' + ({ ko: U.esc(en.name) + U.jx(en.name, '이/가') + ' 쓰러졌다!', capture: U.esc(en.name) + U.jx(en.name, '을/를') + ' 사로잡았다!', persuade: U.esc(en.name) + U.jx(en.name, '이/가') + ' 칼을 거두었다!', rout: U.esc(en.name) + U.jx(en.name, '이/가') + ' 달아났다!' }[how]) + '</span>'
          : res === 'lose' ? '<span class="warn-text">' + (me.m ? U.esc(me.name) + U.jx(me.name, '이/가') : '제독이') + ' 쓰러지고 말았다...</span>' : '싸움을 피해 물러섰다.');
        el.querySelector('.rd-ctrl').classList.add('done');
        var falling = [me, en].filter(function (f) { return ['down','bound','yield'].indexOf(f.pose) >= 0; })[0];
        var closeDelay = Math.max(opt.fastEnd ? 60 : 1900, falling ? landingRemaining(falling) + D.downHoldMs : 0,
          winner ? winner.poseT * 1000 : 0);
        setTimeout(function closeAfterLanding() {
          // 느린 기기에서도 마지막 타격 뒤의 착지가 잘리지 않게 실제 재생 완료를 기다린다.
          if (live && ((falling && (falling.poseT > 0 || falling.preFall > 0)) || (winner && winner.poseT > 0))) {
            setTimeout(closeAfterLanding, Math.max(50, D.downHoldMs)); return;
          }
          live = false; win.close(res);
          if (G.CityWork && G.Game.sceneName === 'city') G.CityWork.spend(res);
          if (G.Audio) G.Audio.music(musicBack && musicBack !== 'duel' ? musicBack : G.Game.sceneName === 'sea' || G.Game.sceneName === 'battle' ? 'sea' : 'town');
          resolve(res);
        }, closeDelay);
      }

      // ------------------------------------------------ 조작
      function moveBtns() {
        var row = el.querySelector('.rd-moves .row'); row.innerHTML = '';
        [['auto', '자동'], ['slash', '베기'], ['thrust', '찌르기'], ['bash', '치기']].forEach(function (m, i) {
          var good = m[0] !== 'auto' && intentSeen && COUNTER[enIntent] === m[0];
          var b = U.el('button', 'btn small' + (myNext === m[0] ? ' on' : '') + (good ? ' good' : ''), '<span class="shortcut-label">' + i + ' </span>' + (me.school.moves[m[0]] || m[1]) + (m[0] === me.style ? ' <small>장기</small>' : '') + (m[0] !== 'auto' ? ' <small class="en">' + MOVE[m[0]] + '</small>' : ''));
          b.title = m[0] === 'auto' ? '읽히면 상성으로, 아니면 장기로 친다' : me.school.moves[m[0]] + ' — ' + en.school.moves[BEATS[m[0]]] + U.jx(en.school.moves[BEATS[m[0]]], '을/를') + ' 이기고 ' + en.school.moves[COUNTER[m[0]]] + '에 진다';
          b.onclick = function () { myNext = m[0]; moveBtns(); };
          row.appendChild(b);
        });
      }
      function techBtns() {
        var grid = el.querySelector('.rd-techs .grid'); grid.innerHTML = '';
        TECH.forEach(function (tc) {
          var ok = techOk(tc) && !over, lbl = technique(me,tc);
          var b = U.el('button', 'btn small tech' + (queued === tc.id ? ' on' : '') + (ok ? '' : ' disabled'), lbl + (tc.cost ? '<i>' + tc.cost + '</i>' : '<i>1회</i>'));
          var nowSpecial = specialOf(me,legendId(me));
          b.dataset.tech = tc.id;
          b.title = lbl + ' (' + techDetail(me, tc) + ') — ' + tc.tip +
            (tc.id === 'flank' ? ' 반격은 ' + me.school.moves[me.school.reply] + '.' : '') + (tc.id === 'special' ? ' 지금: 「' + nowSpecial[0] + '」 — ' + nowSpecial[2] : '') + (tc.id === 'swap' && swapCandidate(me) ? ' 나설 사람: ' + swapCandidate(me).name : '');
          if (!ok) b.disabled = true;
          b.onclick = function () { if (!techOk(tc)) return; queued = queued === tc.id ? null : tc.id; techBtns(); if (!busy) { clearTimeout(timer); step(); } };
          grid.appendChild(b);
        });
      }
      function sysBtns() {
        var sys = el.querySelector('.rd-sys'); sys.innerHTML = '';
        var pb = U.el('button', 'btn small ghost', (paused ? '계속' : '멈춤') + '<span class="shortcut-label"> (Space)</span>'); pb.onclick = function () { paused = !paused; sysBtns(); if (!paused) schedule(); else clearTimeout(timer); }; sys.appendChild(pb);
        var fb = U.el('button', 'btn small ghost' + (fast ? ' on' : ''), '빠르게'); fb.onclick = function () { fast = !fast; sysBtns(); }; sys.appendChild(fb);
        var fl = U.el('button', 'btn small ghost', '물러선다<span class="shortcut-label"> (Esc)</span>');
        if (stance === 'allout') { fl.classList.add('disabled'); fl.title = '결사돌진이라 물러설 수 없다'; }
        fl.onclick = async function () {
          if (over || busy || stance === 'allout') return;
          if (!stance) return end('flee');
          busy = true; clearTimeout(timer);
          if (stance === 'guard' || U.chance(0.6)) { await stage(me, 'leave', M.leave, M.exitX); return end('flee'); }
          await stage(me, 'retreat', M.fleeFail, M.recoilX);
          await stage(me, 'turn', M.turn, 0);
          say('물러서지 못했다! 등 뒤를 노린다!'); await strike(en, en.style, { k: 1.2 }); busy = false; bars();
          if (me.hp <= 0) return end('lose'); schedule();
        };
        sys.appendChild(fl);
      }
      /** 싸우기 전에 방침을 고른다 */
      function stancePanel() {
        var box = el.querySelector('.rd-stance');
        box.innerHTML = '<div class="st-h">방침을 고르십시오</div><div class="st-cmp">' +
          '<div><b>' + U.esc(me.name) + '</b> 무력 ' + me.might + ' · 검술 ' + me.sword + ' · 공격 ' + bt(me.atk, me.atkB) + ' · 방어 ' + bt(me.def, me.defB) + ' · ' + me.school.name + ' · 장기 ' + me.school.moves[me.style] + '</div>' +
          '<div><b>' + U.esc(en.name) + '</b> 무력 ' + en.might + ' · 검술 ' + en.sword + ' · 공격 ' + bt(en.atk, en.atkB) + ' · 방어 ' + bt(en.def, en.defB) + ' · ' + en.school.name + ' · 장기 ' + en.school.moves[en.style] + '</div></div><div class="st-row"></div>';
        var row = box.querySelector('.st-row');
        Object.keys(STANCE).forEach(function (k, i) {
          var S2 = STANCE[k], cell = U.el('div', 'st-option');
          var b = U.el('button', 'btn st-btn' + (k === 'allout' ? ' red' : k === 'guard' ? ' navy' : ''), '<b><span class="shortcut-label">' + (i + 1) + '. </span>' + S2.name + '</b>' + (k === 'allout' ? '<small>물러설 수 없다</small>' : ''));
          b.dataset.summaryLabel = S2.name; b.dataset.summaryText = [S2.en, S2.desc].join('\n');
          b.onclick = function () { chooseStance(k); };
          cell.prepend(b); row.appendChild(cell);
        });
      }
      function chooseStance(k) {
        if (stance) return;
        stance = k; me.spirit = Math.min(100, me.spirit + STANCE[k].spirit);
        el.querySelector('.rd-stance').classList.add('gone');
        [me, en].forEach(function (f) {
          f.x = M.readyX; f.tx = null; cue(f, 'approach', M.approach);
        });
        banner(STANCE[k].name, STANCE[k].en);
        if (G.Audio) G.Audio.sfx('draw');                           // 일기토 시작: 칼을 뽑는다
        say('방침: <b>' + STANCE[k].name + '</b> — ' + STANCE[k].desc);
        bars(); prepareIntent(); techBtns(); sysBtns();
        timer = setTimeout(step, 1100);
      }
      var unkey = UI.pushKey(function (e) {
        if (over) return false;
        var n = parseInt(e.key, 10);
        if (!stance) { if (n >= 1 && n <= 4) { chooseStance(Object.keys(STANCE)[n - 1]); return true; } if (G.Keys.is(e, 'cancel')) { end('flee'); return true; } return false; }
        if (n >= 0 && n <= 3) { myNext = ['auto', 'slash', 'thrust', 'bash'][n]; moveBtns(); return true; }
        if (e.key === ' ') { el.querySelector('.rd-sys .btn').click(); return true; }
        if (G.Keys.is(e, 'cancel')) { el.querySelectorAll('.rd-sys .btn')[2].click(); return true; }
        return false;
      });
      win.result.then(function () {
        live = false; unkey(); clearTimeout(timer);
        if (G.Audio && G.Audio.amb) G.Audio.amb({duelPeople:0});
      });
      G.Games._duelDebug = { me: me, en: en, flags: flags, strike: strike, get shake() { return shakeOffset; }, get freeze() { return Math.max(0, freezeUntil - performance.now()); }, choose: chooseStance, use: async function (id) { for (var i = 0; i < 200 && busy && !over; i++) await new Promise(function (r) { setTimeout(r, 30); }); if (over) return; queued = id; clearTimeout(timer); await step(); for (var j = 0; j < 200 && busy && !over; j++) await new Promise(function (r) { setTimeout(r, 30); }); }, step: step, useTech: useTech, techOk: function (id) { return techOk(TECH.filter(function (x) { return x.id === id; })[0]); }, get over() { return over; }, set fast(v) { fast = v; } };
      bars(); stancePanel(); moveBtns(); techBtns(); sysBtns();
      if (opt.stance) chooseStance(opt.stance);
    });
  };
})(window.G = window.G || {});
