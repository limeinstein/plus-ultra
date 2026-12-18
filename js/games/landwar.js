/* 가로형 육상전 — 좌우 3×3 편성, 자동 전투와 결과판. 규칙은 landwarboard.js에 둔다.
   차례마다 진격하기 전에 계략 한 장(화계·수계·낙석·유인·격려)을 고른다. 「계략 자동」이면 멈추지 않는다.
   landWar({enemy, party, terr, guns, flee, hold, halt, conquest, skip, practice, noHurt, fastEnd, wind, ploys})
   wind: 바람을 정해 둔다(tail·head·up·down·calm) · ploys: false면 계략 없이 예전처럼 자동으로만 싸운다 · fastEnd일 때 autoPloy로 자동 지휘('smart')를 켠다
   → {res, dead, back, left, leaderDown, held, spoils}. 정산한 금화에는 spoils.paid를 붙인다. */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, I = G.Img, B = G.LandBoard, K = G.BALANCE.landwar;
  var LFX = G.FX.landwar, grid = LFX.grid, W = grid.worldW, H = grid.worldH, LX = grid.x, LY = grid.y;
  // 계략과 타격 연출 (2026-12-18): 규칙 landwarploys.js · 그림 landwarployfx.js
  var PF = G.LandPloyFx, PL = G.LANDWAR_PLOYS, PK = K.ploy, PFX = LFX.ploy, HIT = PFX.hit;
  var unitName = B.name, clsOf = B.cls, sk = B.skillLevel, upgraded = B.upgraded;
  var ranks = ['전열', '중열', '후열', '지휘부'];
  G.Games = G.Games || {};
  var TERR_BG = { grass: ['#6f8a4a', '#51683a'], steppe: ['#a09a5a', '#7a7440'], desert: ['#d8b878', '#b89458'], forest: ['#46643a', '#2e4a2a'], jungle: ['#3a5a30', '#223a1e'],
    mountain: ['#8a8474', '#666050'], snow: ['#e8ecf0', '#c4ccd6'], tundra: ['#a8a888', '#84846a'], ice: ['#dfeaf2', '#b8ccdc'] };
  var TERR_NAME = { grass: '들판', steppe: '초원', desert: '사막', forest: '숲', jungle: '밀림', mountain: '산', snow: '눈밭', tundra: '툰드라', ice: '얼음 땅' };
  // 칸마다 놓이는 지형 — [위, 가운데, 아래] 가운데서 고른다 (hill: 언덕 · woods: 숲 · stream: 개울)
  var TERR_FEAT = { grass: ['hill', 'stream', null], steppe: ['hill', null, null], desert: ['hill', null, null], forest: ['woods', 'woods', null], jungle: ['woods', 'woods', 'stream'],
    mountain: ['hill', 'hill', 'woods'], snow: ['woods', null, null], tundra: ['stream', null, null], ice: [null, null, null] };
  var FEAT_NAME = { hill: '언덕', woods: '숲', stream: '개울' };

  G.Games.landWar = function (opt) {
    var s = G.Game.state, e = opt.enemy, terr = opt.terr || 'grass', LA = G.LANDWAR_ART, here = s.loc || {};
    var city = opt.cityId != null ? G.CITY_DATA.find(function (c) { return c.id === opt.cityId; }) : null;
    var spot = city || here, forceKey = G.LandForces.regionAt(spot.lon || 0, spot.lat || 0);
    var profile = G.LandForces.profiles[forceKey], regKey = profile.land || forceKey, reg = LA.regions[regKey], mi = B.mount();
    var siege = !!(opt.conquest || city || (e.kind === 'garrison' && here.mode === 'city'));
    var landscape = G.LandField.pick(opt.practice ? {} : s, regKey, siege, terr, spot);
    var phase = 'form', over = false, skipping = false, speed = 1, running = false;
    var battleFX = LFX.fieldBattle, wide = 1;
    var drag = null, hover = null, current = null, lastCounts = '', parleyTried = false;
    var fx = [], fxS = [], decals = [], fires = [], shakeT = 0, freezeT = 0, cam = null, finalRes = null;
    var enemyTier = U.clamp(Math.floor(Math.max(0, (e.n || 0) - 1) / 25), 0, 3);   // 1~25 · 26~50 · 51~75 · 76명 이상
    var feat = (TERR_FEAT[terr] || [null, null, null]).slice();
    if (siege) feat = feat.map(function (f) { return f === 'stream' ? null : f; });
    feat = U.shuffle ? U.shuffle(feat) : feat;
    if (!siege) feat = G.LandPloys.addWater(terr, feat);   // 개울이 없는 땅에도 물길이 지날 수 있다 (수계)
    var wind = opt.wind || G.LandPloys.pickWind();
    var hillSide = feat.map(function () { return U.chance(0.5) ? 'me' : 'en'; });
    var weather = terr === 'desert' ? 'heat' : (G.Rain && G.Rain.raining && G.Rain.raining()) || (terr === 'jungle' && U.chance(K.jungleRain)) ? 'rain' : 'clear';

    var board = B.create(opt, { region: regKey, forceKey: forceKey, terr: terr, feat: feat, hillSide: hillSide, weather: weather, wind: wind });
    board.autoSkills = opt.autoSkills == null ? !!opt.fastEnd : !!opt.autoSkills;
    board.autoPloy = opt.fastEnd ? opt.autoPloy || null : null;
    var mine = board.mine, foes = board.foes, sel = mine[0], Fk = B.foes[e.kind] || B.foes.bandit;
    var SPR = G.Sprites, SFX = (G.FX && G.FX.sprites) || {}, WFX = G.LandWarFx, MFX = LFX.motion;
    var field=null, crowdQueue=null, frontFX=battleFX.front, drill=frontFX.order;
    var Squad=G.LandSquad, Pose=G.LandWarPose, fallen=[], motionClock=0, pending=[];
    var Officers=G.LandOfficers, officer=LFX.officer, powder=LFX.powder, lastSound={};
    var air=[], realClock=0, lastVoice=-Infinity, lastImpact=-Infinity, impulse=LFX.impact;
    var chorus=LFX.chorus, responses=[], voices=new Set(), lastCry=-Infinity, cryLog=[], watching=null;
    var cold=['snow','tundra','ice'].includes(terr);
    // 계략: 진격 전에 고르는 동안 plan이 있다. autoPlan이면 자동 지휘가 고르고 멈추지 않는다.
    var usePloys = opt.ploys !== false && !opt.fastEnd;
    var autoPlan = !!s.settings.landAuto, plan = null, ployUi = null, laneHover = -1, punch = null, lastStop = -9, lastRout = -9, tally = null;
    var still=window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var useSpr = !!(SPR && LA && reg) && SFX.battle !== false;
    var regionalHD = (G.LANDWAR_REGIONAL_HD || {})[regKey];
    var bgImg = null;
    // 끝나면 시작할 때의 곡(장면·건물)으로 돌린다 — 늘 뭍 곡('land')으로 바꿔 도시·바다에서 맞지 않던 것 (QA 2026-10-23)
    var musicBack = G.Audio ? { want: G.Audio.want, place: G.Audio.place } : null;
    if (G.Audio) G.Audio.music('landwar');

    return new Promise(function (resolve) {
      var win = UI.window({ title: '육상전', icon: 'sword', width: 1348, closable: false, pauseScene: true, parch: false,
        html: '<div class="lwar"><div class="lw-stage"><canvas aria-label="아군과 적군의 전장"></canvas></div>' +
          '<div class="lw-bottom"><div class="lw-row lw-friendly" aria-label="아군 지휘관"></div><div class="lw-buffs"></div></div><div class="lw-editor"></div><div class="lw-ploys" hidden></div><div class="lw-log" hidden></div><div class="lw-btns"></div></div>',
        help: ['지난 전투의 편성을 이어 쓴다. 고치다가 「이전 편성」을 누르면 처음 배치로 돌아간다.',
          '일반 부대는 최소 ' + K.minTroops + '명씩 묶는다. 인원이 모자라면 모두 제독대에서 싸운다.',
          '아군을 누르면 병종과 부대장을 바꾼다. 끌어 놓으면 두 부대가 자리를 바꾼다.',
          '같은 계열이 3부대, 6부대일 때 강화된다. 무너진 부대는 세지 않는다.',
          '사기는 차례마다 3씩 찬다. 금빛으로 빛나는 아래쪽 부대장을 누르면 특기를 쓴다.',
          '차례마다 진격하기 전에 계략 한 장을 고른다. 군령은 차례가 끝날 때마다 ' + PK.turn + '씩 돌아온다.',
          '화계는 숲과 순풍에서 세고 역풍이면 우리 쪽으로 번진다. 수계는 개울에 둑을 쌓아 오래 가둘수록 세다. 낙석은 우리가 차지한 언덕에서 쓴다.',
          '유인한 적이나 묶인 적에게 쓰는 계략은 연환계로 더 세다. 「계략 자동」을 켜면 고르지 않고 싸운다.'] });
      win.el.classList.add('lw-window');
      var el = win.content, cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), btns = el.querySelector('.lw-btns');
      var editor = el.querySelector('.lw-editor'), logEl = el.querySelector('.lw-log'), buffs = el.querySelector('.lw-buffs');
      var ploysEl = el.querySelector('.lw-ploys');
      var title = win.el.querySelector('.title'), status = U.el('div', 'lw-status');
      var topRank = U.el('div','lw-row lw-hostile'), bottomRank = el.querySelector('.lw-friendly');
      topRank.setAttribute('aria-label','적군 지휘관');
      status.title = e.name + ' · ' + (siege ? '도시 공격' : '탐험') + ' · ' + (TERR_NAME[terr] || '들판');
      title.append(status,topRank);
      var portraits = new Map(), log = [], hintEl = null;
      // 함선처럼 크게 그린 뒤 줄여 보여 준다. 전장과 클릭은 같은 논리 좌표를 쓴다.
      var pixelRatio=0, observer=null, live=true;
      cv.style.aspectRatio = W + ' / ' + H;
      // 작은 창에서만 실제 표시 면적에 맞춘다. 전장의 논리 좌표와 확대 상한은 그대로다.
      function resizeField(){
        // 작은 화면에서는 창 전체에 확대·축소가 걸리므로 레이아웃 너비와 표시 너비가 다르다.
        var width=cv.getBoundingClientRect().width;
        if(!live||!width)return;
        var steps=LFX.render.scaleSteps;
        var ratio=U.clamp(Math.round(width*LFX.resolution/W*steps)/steps,1,LFX.resolution);
        if(pixelRatio===ratio)return;
        pixelRatio=ratio;cv.width=Math.round(W*ratio);cv.height=Math.round(H*ratio);
        ctx.scale(cv.width/W,cv.height/H);
        Squad.prepare(ctx,ratio);
      }

      function say(t) {
        log.push(t); if (log.length > 2) log.shift();
        logEl.innerHTML = log.map(function (x) { return '<div>' + U.esc(x) + '</div>'; }).join('');
        if (hintEl) hintEl.textContent = t;   // 싸우는 동안에는 계략 패 아래 한 줄로 보인다
      }
      function releaseField() {
        if (!live) return;
        live = false; wakeBattle();
        responses.length=0;
        voices.forEach(function (a) { if (!a.ended) a.pause(); });voices.clear();
        if (observer) observer.disconnect();
        window.removeEventListener('resize', resizeField);
        if (G.Games._landDebug && G.Games._landDebug.board === board) delete G.Games._landDebug;
        Squad.release(ctx); Officers.release(); portraits.clear(); bgImg = null;
      }
      function finishBattle(result) {
        if (!live) return;
        over = true; releaseField(); win.close(result.res);
        if (G.Audio) {
          if (musicBack && musicBack.want && musicBack.want !== 'landwar') { if (G.Audio.setPlace) G.Audio.setPlace(musicBack.place, true); G.Audio.music(musicBack.want); }
          else G.Audio.music('land');
        }
        resolve(result);
      }

      function skipBattle() {
        if (plan) { var waiting = plan.done; plan = null; over = true; waiting(); }
        finishBattle(board.settle('skip'));
      }
      function quietBattle() { return opt.fastEnd || !live || over; }
      /** 진격을 시작하면 병사 한 사람 한 사람의 발 위치를 전장 판(landwarfront.js)이 맡는다. 편성 칸과 판정은 그대로다. */
      function marchField() { field=G.LandFront(mine,foes,feat); }
      function place() {
        if (field) return;
        mine.concat(foes).forEach(function (u) {
          u.tx = u.side === 'me' ? LX[u.line] : W - LX[u.line]; u.ty = LY[u.lane];
          if (phase === 'form' || u.x == null) { u.x = u.tx; u.y = u.ty; }
        });
      }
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
        var skill = LA.mine[u.type === 'drg' ? 'gun' : u.type] && LA.mine[u.type === 'drg' ? 'gun' : u.type][1];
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
        else if (me) { var mm = LA.mine[u.type === 'drg' ? 'gun' : u.type]; if (mm) r = { id: mm[0], row: tierOf(u) }; }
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
        else if (u.local && Squad.cell(u).meta) {
          var cell = Squad.cell(u);
          r = { id:cell.id, row:cell.row };
        }
        else if (u.local && u.cls === 'horsearcher') r = { id:'india_central', row:SPR.row('india_central','horse_archer'), mounted:'말' };
        else if (u.local && u.cls === 'cav') r = { id:'west_europe', row:SPR.row('west_europe','stradiot'), mounted:'말' };
        else if ((e.kind === 'bandit' || e.kind === 'garrison') && !u.special && !u.local) {   // 그 땅의 이름난 병사(예니체리 등)는 아래 지역 시트를 쓴다
          var enemySheet = u.leader ? 'officers_enemy'
            : u.look === 'cannon' ? 'cannons_enemy'
            : u.look === 'musket' ? 'musketeers_enemy'
            : 'swordsmen_enemy';
          r = { id: enemySheet, row: enemyTier };
        }
        else {
          var localArt = regionalHD || reg;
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
        if (u.n <= 0) return 'dead';
        if (u.cheer) return 'victory';
        if (u.defeated) return 'defeat';
        if (u.retreat) return 'retreat';
        if (u.part) return 'aside';
        if (u.troop && u.rush && u.rush.t >= LFX.chargeContact) return 'attack';
        if (u.rush && u.rush.t >= LFX.chargeContact + MFX.contactHold) return 'back';
        if (u.fleeCount) return 'walk';
        if (u.act === 'blocked' && u.actT < MFX.hurtLife) return 'blocked';
        if (u.act === 'hurt' && u.actT < MFX.hurtLife) return 'hurt';
        if (u.rush && u.act === 'hurt') return 'back';
        if (u.rush && u.rush.t < LFX.chargeContact) return 'charge';
        if (u.act === 'attack' && u.actT < (u.actLife || LFX.attackLife) && (u.attackKind !== 'melee' || u.rush)) return 'attack';
        if (u.moveSpeed > MFX.stopSpeed || Math.abs(u.tx - u.x) + Math.abs(u.ty - u.y) > 4) return u.moveBack ? 'back' : 'walk';
        if (u.reloadUntil > realClock) return 'reload';
        return 'idle';
      }
      function weaponOf(u) {
        if (u.weapon) return u.weapon;
        var sp = sprOf(u), m = sp && sp.id && SPR.meta(sp.id);
        if (m && m.weapons && m.weapons[sp.row]) return m.weapons[sp.row];
        return u.side === 'me' ? u.type === 'gun' || u.type === 'drg' ? 'gun' : u.type === 'art' ? 'cannon' : 'sword' : u.look === 'musket' ? 'gun' : u.look === 'cannon' ? 'cannon' : u.look;
      }
      function spriteScale(u, sp) { return Pose.scale(sp); }
      function sprLayout(u, sp, x, y, face, count) {
        return Pose.layout(u,sp||{},x,y,face,weaponOf(u)==='cannon',count==null?u.fleeCount||u.n:count);
      }
      function shotOrigins(u, art) {
        var face = u.troop ? u.troop.face : u.side === 'me' ? 1 : -1, sp = sprOf(u), sm = sp && sp.id && SPR.meta(sp.id);
        if (Squad.cell(u) != null) {
          var pts = sprLayout(u,sp,u.x,u.y,face), end = art ? LFX.squad.gunPort : LFX.squad.shotPort;
          var rank = pts.map(function (p,i) {
            var k=u.troop?u.troop.rank[i].scale:1;
            return [p[0]+face*end[0]*k,p[1]-end[1]*k,i];
          });
          if (art) return [rank[1] || rank[0]];
          var shots = Officers.identity(u) ? rank.filter(function (p) { return p[2]!==Squad.leader(u); }) : rank;
          return shots.length ? shots : rank;
        }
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
        var agent=u.troop && u.troop.rank[i], p;
        if (agent && phase==='fight' && (act==='idle'||act==='walk'||act==='back')) {
          if (agent.paired) {
            // 맞닿은 앞줄: 한 번 치고 한 번 버틴다. 마주 선 적과 박자가 어긋나 서로 주고받는다
            var beat=(t/(battleFX.pairCycle*drill.bout.cycle)+agent.phase)%1*drill.bout.cycle;
            if (beat<1) p=Pose.soldier({ attackKind:'melee', actT:beat*battleFX.pairCycle, attackStart:MFX.meleeFollow },'attack',kind,sp||{},i,t);
            else p=Pose.soldier({ lungs:u.lungs,cold:u.cold,exertion:u.exertion,lane:u.lane,line:u.line,side:u.side },'ready',kind,sp||{},i,t);
          } else {
            p=Pose.soldier({ walked:agent.walk,moveSpeed:agent.pace,lungs:u.lungs,cold:u.cold,
              exertion:u.exertion,lane:u.lane,line:u.line,side:u.side },agent.pace>MFX.stopSpeed?'walk':'idle',kind,sp||{},i,t);
          }
        } else p=Pose.soldier(act==='reload'?{ reloadT:realClock-u.reloadFrom,lane:u.lane,line:u.line,side:u.side }:u,act,kind,sp||{},i,t);
        if (agent) p.scale=agent.scale;
        else if (u.miniatures) {
          var scale=battleFX.depthScale, depth=U.clamp((u.y-LY[0])/(LY[LY.length-1]-LY[0]),0,1);
          p.scale=scale[0]+(scale[1]-scale[0])*depth;
        }
        if (u.launchT>0 && i>0 && i<=u.launched && !u.rush) {
          var q=1-u.launchT/battleFX.launchLife, arc=Math.sin(q*Math.PI);
          p.x-=battleFX.launchDistance*arc; p.y-=battleFX.launchHeight*arc;
          p.tilt+=(i%2?1:-1)*arc; p.stage='flinch';
        }
        return p;
      }
      function drawSprUnit(u, sp, x, y, face, t) {
        var act=actOf(u), kind=weaponMotion(weaponOf(u)), id=sp.id;
        if (Squad.cell(u) != null) {
          var points = sprLayout(u,sp,x,y,face);
          var poses = points.map(function (_,i) { return soldierPose(u,act,kind,sp,i,t); });
          if (Squad.paint(ctx,u,face,points,poses,t,crowdQueue)) return true;
          // 오래 걸리는 원화를 기다리며 같은 부대의 옛 시트까지 다시 읽지 않는다.
          // 유예 시간이 지나면 이미 있는 코드 그림으로 표시하고 원화가 오면 교체한다.
          var loading=Squad.loading(u);
          if (loading) return false;
        }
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
      function rushOff(u) { return u.troop ? [0,0] : Pose.rush(u.rush); }
      function position(u) {
        var v=rushOff(u),k=u.shove;
        if(!k)return {x:u.x+v[0],y:u.y+v[1]};
        var p=k.t/k.life, peak=impulse.stop;
        var push=p<peak?1-Math.pow(1-p/peak,3):Math.pow((1-p)/(1-peak),2);
        return {x:u.x+v[0]+k.dx*push,y:u.y+v[1]-k.dy*Math.sin(Math.PI*Math.min(1,p*2))};
      }
      function fallenRanks(u, n, hard) {
        var sp=sprOf(u), face=u.side==='me'?1:-1, origin=position(u), k=MFX.fall;
        var old=sprLayout(u,sp||{},origin.x,origin.y,face,u.n).map(function (p,i) { return {p:p,i:i}; });
        var left=sprLayout(u,sp||{},origin.x,origin.y,face,u.n-n);
        // 살아남을 자리에 가장 가까운 병사를 빼고 나머지만 쓰러뜨린다.
        left.forEach(function(q){
          var best=0, near=Infinity;
          old.forEach(function(s,i){var d=Math.hypot(q[0]-s.p[0],q[1]-s.p[1]);if(d<near){near=d;best=i;}});
          old.splice(best,1);
        });
        old.forEach(function(s,i) {
          var mount=sp&&(sp.beast||sp.mounted), cannon=weaponOf(u)==='cannon' && (Squad.cell(u)==null || s.i===1);
          var launched=u.launchT>0&&!cannon&&!u.giant;
          var agent=u.troop&&u.troop.rank[s.i];
          var d={scale:agent&&agent.scale,region:u.region,cell:sp && Squad.cell(u) != null ? Squad.member(u,s.i) : null,sp:sp||{},x:s.p[0],y:s.p[1],face:agent?agent.face:face,hard:hard,cannon:cannon,me:u.side==='me',
            launched:launched,t:-i*k.scatter,duration:launched?battleFX.launchLife:mount?k.mount:k.length,side:i%3===1?1:-1};
          fallen.push(d); if(fallen.length>k.limit)fallen.shift();
        });
      }
      function drawFallen(d) {
        var sp=d.sp, p=Pose.fall(d);
        if (Squad.fall(ctx,d,p)) return;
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
        if (u.n <= 0 && !(u.fade > 0) || u.hiddenUntil > t) return;
        var me = u.side === 'me', face = me ? 1 : -1, at=position(u), x=at.x, y=at.y;
        if (u.defeated || u.retreat) face = -face;
        var look = me ? (u.type === 'inf' ? 'sword' : u.type === 'gun' || u.type === 'drg' ? 'musket' : u.type === 'cav' ? 'cav' : u.type === 'art' ? 'cannon' : 'adm') : u.look;
        var col = me ? (u.type === 'adm' ? ['#1d3f7a', '#e8dcc0'] : u.ally ? ['#4a6a3a', '#d8ccb0'] : ['#2a4a7a', '#d8ccb0']) : Fk.col;
        var k = SFX.unitH/30;
        ctx.save(); if (u.n <= 0) ctx.globalAlpha = Math.max(0, u.fade);
        if (!u.troop) { ctx.fillStyle='rgba(15,18,15,.18)';ctx.beginPath();ctx.ellipse(x,y,46,7,0,0,7);ctx.fill(); }
        if (sel === u) { ctx.strokeStyle = 'rgba(120,220,255,' + (0.7 + 0.3 * Math.sin(t * 6)) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y + 4, 60, 16, 0, 0, 7); ctx.stroke(); }
        var sp = sprOf(u);
        if (!(sp && drawSprUnit(u, sp, x, y, face, t))) {
          var act = actOf(u), kind = weaponMotion(weaponOf(u));
          sprLayout(u,sp||{mounted:look==='cav',beast:look==='beast'},x,y,face).forEach(function (at,i) {
            var officer=u.miniatures && i===Squad.leader(u);
            if (officer&&u.detached) return;
            var p = soldierPose(u,act,kind,{mounted:look==='cav',beast:look==='beast'},i,t);
            var figure=officer && !['cav','beast'].includes(look) ? 'adm' : look==='cannon' && i!==1 ? 'sword' : look;
            var scale=p.scale||1;
            ctx.save(); ctx.translate(at[0] + p.x * face, at[1] + p.y); ctx.rotate(p.tilt * face); ctx.scale(scale,scale*p.height);
            fig(0,0,figure,col,k,face,t+i*MFX.stepPhase); ctx.restore();
          });
        }
        if(u.hitT>0){
          var glow=ctx.createRadialGradient(x,y-19,0,x,y-19,42);
          glow.addColorStop(0,'rgba(255,208,136,'+u.hitT+')');glow.addColorStop(1,'rgba(255,148,84,0)');
          ctx.globalCompositeOperation='lighter';ctx.fillStyle=glow;ctx.fillRect(x-42,y-61,84,84);
        }
        if(u.shove && u.shove.t<impulse.flare)WFX.hitLight(ctx,x,y-27,u.shove.t/impulse.flare,me);
        ctx.restore();
      }
      // 재질·나무 원화는 전투별로 저장하고 물살·갈대·줄기·수관의 움직임을 갱신한다.
      var terrainArt = G.LandWarTerrain.create(terr, W, H);
      var fieldAlpha = siege ? .22 : .62;
      var marginX=W*(1/battleFX.overviewZoom-1)/2,marginY=H*(1/battleFX.overviewZoom-1)/2;
      var floorReady = false;
      var landscapeImage = G.LandField.load(landscape);
      var groundWork = terrainArt.prepare(function () { return live; }).then(function (ok) { floorReady = ok; });
      // 배경은 전투마다 새로 만들어진다. 카메라가 흔들릴 때 보이는 여백까지 맞춰 합성한다.
      var painting = Promise.all([landscapeImage, groundWork]).then(function (parts) {
        var img = parts[0];
        if (!live || !img) return;
        var pen = img.getContext('2d');
        pen.save(); pen.setTransform(img.width/(W+2*marginX),0,0,img.height/(H+2*marginY),0,0);
        pen.translate(marginX,marginY);
        var shade = pen.createLinearGradient(0, 0, 0, H);
        shade.addColorStop(0, 'rgba(10,14,20,.02)'); shade.addColorStop(0.62, 'rgba(18,12,8,.03)'); shade.addColorStop(1, 'rgba(18,10,6,.12)');
        pen.fillStyle = shade; pen.fillRect(-marginX,-marginY,W+2*marginX,H+2*marginY);
        pen.imageSmoothingQuality = 'low';
        terrainArt.compose(pen, feat, hillSide, LY, siege ? LFX.scenery.cityAlpha : LFX.scenery.groundAlpha, fieldAlpha);
        pen.restore(); bgImg = img;
      });
      I.wait(painting);
      function drawField(t) {
        ctx.save();
        ctx.globalAlpha = fieldAlpha;
        if (bgImg) terrainArt.motion(ctx, t);
        else terrainArt.draw(ctx, feat, hillSide, LY, t);
        ctx.restore();
        drawGrid();
      }
      function drawWeather(t) {
        if (weather === 'rain') { ctx.strokeStyle = 'rgba(200,220,255,.35)'; ctx.lineWidth = 1.2; for (var i = 0; i < 90; i++) { var x = (i * 97 + t * 400) % (W + 40) - 20, y = (i * 53 + t * 700) % H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 16); ctx.stroke(); } }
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
      function drawWorldFx() {
        fx.forEach(function (e) {
          var k2 = e.t / e.life; if (e.t < 0) return;
          if (PF.draw(ctx, e, fontOf)) return;
          if (WFX && WFX.draw(ctx, e)) return;
          if (Officers.draw(ctx,e)) return;
          if (['ball', 'arrow', 'shot', 'stone', 'javelin', 'dart', 'boomerang'].indexOf(e.kind) >= 0) {
            var gx = e.x0 + (e.x1 - e.x0) * k2, gy = e.y0 + (e.y1 - e.y0) * k2;
            var arc = e.kind === 'ball' ? 120 : e.kind === 'shot' || e.kind === 'dart' ? 4 : e.kind === 'javelin' ? 32 : 60;
            var px = gx, py = gy - Math.sin(k2 * Math.PI) * arc;
            if (e.kind==='ball'||e.kind==='shot') WFX.trail(ctx,e,k2,arc);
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
          else if (e.kind === 'clash') { var cz = e.size || 1, cn = e.size ? 5 : 8; ctx.strokeStyle = 'rgba(255,245,200,' + (1 - k2) + ')'; ctx.lineWidth = 2.5 * (e.size ? .6 : 1); for (var r = 0; r < cn; r++) { var a = r / cn * 6.28 + e.seed; ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * 6 * cz, e.y + Math.sin(a) * 6 * cz); ctx.lineTo(e.x + Math.cos(a) * (14 + k2 * 26) * cz, e.y + Math.sin(a) * (14 + k2 * 26) * cz); ctx.stroke(); } }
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
          if (e.kind === 'officer') { Officers.sign(ctx,e,fontOf);return; }
          if (e.kind === 'cut') { PF.cut(ctx, e, W, H, fontOf); return; }
          if (e.kind === 'rim') { PF.rim(ctx, e, W, H); return; }
          if (e.kind === 'banner') { ctx.font = fontOf(800, 38); ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,10,0,' + al + ')'; ctx.strokeText(e.text, W / 2, 70); ctx.fillStyle = 'rgba(255,226,140,' + al + ')'; ctx.fillText(e.text, W / 2, 70); }
          else if (e.kind === 'flashS') { ctx.fillStyle = 'rgba(' + (e.col || '255,255,255') + ',' + (1 - k2) * (e.a || 0.35) + ')'; ctx.fillRect(0, 0, W, H); }
          else if (e.kind === 'turn') {
            var ty = -30 + Math.min(1, k2 * 6) * 52; ctx.globalAlpha = al; ctx.font = fontOf(800, 20); ctx.textAlign = 'center';
            var tw = ctx.measureText(e.text).width + 40; ctx.fillStyle = 'rgba(20,14,8,.78)'; rrect(W / 2 - tw / 2, ty - 22, tw, 32, 16); ctx.fill();
            ctx.strokeStyle = 'rgba(220,180,90,.9)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#ffe2a0'; ctx.fillText(e.text, W / 2, ty); ctx.globalAlpha = 1;
          }
        });
      }
      function paintLandscape(view) {
        // 먼 풍경을 서로 맞닿은 띠로 나눠 능선에서 지면까지 서서히 같은 속도로 맞춘다.
        var mx=marginX,my=marginY;
        var w=W+2*mx,h=H+2*my,pan=view?(view.x-W/2)*frontFX.parallax:0;
        if (!pan || G.Game.fxLite) {ctx.drawImage(bgImg,-mx,-my,w,h);return;}   // 「가볍게」에서는 먼 풍경을 띠로 나누지 않는다
        var y=0;
        for (var i=0;i<=frontFX.bands;i++) {
          var f=i/frontFX.bands;
          var end=i===frontFX.bands?h:my+frontFX.horizon*(.68+.55*f);
          var dy=end-y;
          ctx.drawImage(bgImg,0,y*bgImg.height/h,bgImg.width,dy*bgImg.height/h,
            -mx+pan*(1-f),y-my,w,dy+.6);
          y=end;
        }
      }
      function draw() {
        var t = motionClock;
        var bg = TERR_BG[terr] || TERR_BG.grass;
        ctx.save();
        if (shakeT > 0 && !still && s.settings.shake !== false) {
          var kick = shakeT*shakeT, angle = (1-shakeT)*Math.PI;
          ctx.translate(W/2,H/2);ctx.scale(1+.021*kick,1+.021*kick);ctx.translate(-W/2,-H/2);
          ctx.translate(impulse.offset[0]*kick*Math.sin(5*angle),impulse.offset[1]*kick*Math.cos(7*angle));
        }
        var view=field && field.camera();
        if (view) {
          // 가까운 지면과 먼 능선의 이동량을 달리한다. 탄도와 지형 효과도 같은 시점으로 그린다.
          ctx.translate(W/2,H/2); ctx.scale(view.zoom,view.zoom);ctx.translate(-view.x,-H/2);
        }
        if (cam && cam.t > 0) { var z = 1 + (cam.z - 1) * Math.min(1, (cam.life - cam.t) / 0.25, cam.t / 0.3); ctx.translate(cam.x, cam.y); ctx.scale(z, z); ctx.translate(-cam.x, -cam.y); }
        if (punch) {   // 묵직한 타격: 맞은 곳으로 화면을 잠깐 당긴다
          var pk = 1 + punch.k * Math.sin(Math.PI * Math.min(1, punch.t / punch.life));
          ctx.translate(punch.x, punch.y); ctx.scale(pk, pk); ctx.translate(-punch.x, -punch.y);
        }
        if (bgImg) {
          paintLandscape(view);
        } else {
          var horizon = LFX.terrain.floor.horizon / H;
          var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#9ab8d0'); g.addColorStop(horizon, '#c8d6d8'); g.addColorStop(horizon + .01, bg[0]); g.addColorStop(1, bg[1]);
          ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
          var rng = U.makeRng(11);
          for (var i = 0; i < 70; i++) { ctx.fillStyle = 'rgba(0,0,0,' + rng() * 0.07 + ')'; ctx.fillRect(rng() * W, H * 0.25 + rng() * H * 0.75, 3 + rng() * 20, 2); }
          if (floorReady) terrainArt.ground(ctx);
        }
        drawField(t);
        drawDecals();
        drawPloyGround();
        WFX.drawFires(ctx, fires);
        WFX.drawClouds(ctx,air,false);
        fallen.forEach(drawFallen);
        drawFireTiles('back');
        foes.forEach(drawRing);
        crowdQueue=field?[]:null;
        mine.concat(foes).slice().sort(function (a,b) { return position(a).y-position(b).y; }).forEach(function (u) { drawUnit(u,t); });
        if (crowdQueue) { Squad.paintField(ctx,crowdQueue,t);crowdQueue=null; }
        drawFireTiles('front');
        WFX.drawClouds(ctx,air,true);
        mine.concat(foes).forEach(drawName);
        if (field) mine.concat(foes).forEach(drawDrill);
        drawWorldFx();
        if (!still) PF.wind(ctx, board.field.wind, realClock, W, H, LFX.terrain.floor.horizon + 46);
        drawWeather(t);
        drawPlan();
        ctx.restore();
        // 가장자리를 어둡게 (영화처럼)
        var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.62);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.28)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
        if (finalRes === 'win') { ctx.fillStyle = 'rgba(255,214,120,' + (0.1 + 0.04 * Math.sin(t * 2)) + ')'; ctx.fillRect(0, 0, W, H); }
        else if (finalRes === 'lose') { ctx.fillStyle = 'rgba(30,30,40,.35)'; ctx.fillRect(0, 0, W, H); }
        if(!still && s.settings.shake!==false && realClock-lastImpact<impulse.edgeLife){
          var edge=impulse.edge*(1-(realClock-lastImpact)/impulse.edgeLife);
          var rim=ctx.createRadialGradient(W/2,H/2,H*.32,W/2,H/2,W*.51);
          rim.addColorStop(0,'rgba(98,24,4,0)');rim.addColorStop(1,'rgba(185,43,8,'+edge+')');
          ctx.fillStyle=rim;ctx.fillRect(0,0,W,H);
        }
        if (phase !== 'end') PF.windSign(ctx, board.field.wind, W - 150, 24, realClock, fontOf, !!plan);
        drawScreenFx(); drawDrag();
      }
      // ------------------------------------------------ 계략: 전장 위 표시
      var tileSpot = {};
      /** 편성 칸의 자리. 진격한 뒤에는 그 칸의 부대가 지금 서 있는 곳이다(부대가 쓰러지면 마지막 자리). 판정은 편성 칸 그대로다 */
      function tileAt(side, line, lane) {
        var cell = { x: side === 'me' ? LX[line] : W - LX[line], y: LY[lane] };
        if (!field) return cell;
        var key = side + line + lane, u = (side === 'me' ? mine : foes).find(function (v) { return v.n > 0 && !v.leader && v.line === line && v.lane === lane; });
        if (u) tileSpot[key] = { x: u.x, y: u.y };
        return tileSpot[key] || { x: cell.x, y: laneY(lane) };
      }
      /** 싸움이 시작되면 세 길은 화면 안쪽으로 조금 모인다 (landwarfront.js) */
      function laneY(lane) { return field ? frontFX.lane[lane] : LY[lane]; }
      /** 그 길에 선 적 부대들이 차지한 폭 — 계략을 고를 때 빛나는 띠 */
      function laneSpan(lane) {
        if (!field) return { x0: W / 2 + 36, x1: W - 18, y: LY[lane] };
        var list = foes.filter(function (u) { return u.n > 0 && !u.leader && u.lane === lane; });
        if (!list.length) list = foes.filter(function (u) { return u.n > 0; });
        var a = Math.min.apply(null, list.map(function (u) { return u.x; })), b = Math.max.apply(null, list.map(function (u) { return u.x; }));
        return { x0: Math.max(18, a - 86), x1: Math.min(W - 18, Math.max(b + 86, a + 260)), y: laneY(lane) + 12 };
      }
      var riverSpot = {};
      /** 개울이 그 줄을 지나는 자리. 배경을 다 그리기 전에는 전장 가운데로 친다. */
      function riverX(lane) {
        if (riverSpot[lane] != null) return riverSpot[lane];
        var y = LY[lane] - 12, a = null, z = null;
        for (var x = W / 2 - 240; x <= W / 2 + 240; x += 6) if (terrainArt.wetAt(x, y)) { if (a == null) a = x; z = x; }
        if (a == null) return W / 2;
        return riverSpot[lane] = (a + z) / 2;
      }
      function drawPloyGround() {
        var st = board.ploy, band = grid.height;
        [0, 1, 2].forEach(function (ln) {
          if (st.wet.en[ln]) PF.wet(ctx, field ? 40 : W / 2 + 30, W - 30, laneY(ln) + (field ? 10 : 0), band, realClock, PFX.flood.wetAlpha * Math.min(1, .4 + st.wet.en[ln] / 2));
        });
        st.fire.forEach(function (f) { var p = tileAt(f.side, f.line, f.lane); PF.fireTile(ctx, p.x, p.y, realClock, f, board.field.wind, 'ground'); });
        if (st.stream >= 0 && phase !== 'end' && opt.ploys !== false) PF.dam(ctx, riverX(st.stream), LY[st.stream], band, Math.max(0, st.water), realClock, fontOf);
        foes.forEach(function (u) {   // 끌려 나온 적의 발밑
          if (!u.lured || u.n <= 0) return;
          var at = position(u);
          ctx.save(); ctx.strokeStyle = 'rgba(' + PF.tint.lure + ',' + (.6 + .3 * Math.sin(realClock * 6)) + ')'; ctx.lineWidth = 3; ctx.setLineDash([9, 6]); ctx.lineDashOffset = -realClock * 24;
          ctx.beginPath(); ctx.ellipse(at.x, at.y + 4, 62, 17, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        });
      }
      function drawFireTiles(part) {
        board.ploy.fire.forEach(function (f) { var p = tileAt(f.side, f.line, f.lane); PF.fireTile(ctx, p.x, p.y, realClock, f, board.field.wind, part); });
      }
      /** 줄마다의 지형 딱지 — 편성할 때와 계략을 고를 때만 보인다 */
      function drawLaneTags() {
        ctx.save(); ctx.font = fontOf(700, 13); ctx.textAlign = 'center';
        feat.forEach(function (f, ln) {
          if (!f || (f === 'stream' && opt.ploys !== false)) return;   // 개울은 둑의 물 표시가 대신한다
          var ours = hillSide[ln] === 'me', text = f === 'woods' ? '숲' : f === 'stream' ? '개울' : ours ? '언덕 · 아군' : '언덕 · 적';
          var col = f === 'woods' ? '#bfe6a0' : f === 'stream' ? '#a8dcf6' : ours ? '#ffe08a' : '#ffb39c';
          var x = f === 'stream' ? riverX(ln) : W / 2, y = LY[ln] - grid.above + 13, tw = ctx.measureText(text).width + 14;
          ctx.fillStyle = 'rgba(14,16,14,.74)'; rrect(x - tw / 2, y - 14, tw, 20, 6); ctx.fill();
          ctx.fillStyle = col; ctx.fillText(text, x, y);
        });
        ctx.restore();
      }
      function drawPlan() {
        if (phase === 'form') { drawLaneTags(); return; }
        if (!plan) return;
        drawLaneTags();
        var o = plan.sel && board.ployOptions().find(function (x) { return x.id === plan.sel; }), order = board.ploy.order;
        if (o && o.lanes) o.lanes.forEach(function (l) {
          var at = laneSpan(l.lane);
          PF.lane(ctx, at.x0, at.x1, at.y, grid.height, l, !!(order && order.id === o.id && order.lane === l.lane), laneHover === l.lane, realClock, fontOf);
        });
        else if (order && order.id === 'flood') {
          var f = board.ployOptions().find(function (x) { return x.id === 'flood'; });
          var river = laneSpan(f.streamLane);
          PF.lane(ctx, river.x0, river.x1, river.y, grid.height, { ok: true, grade: 'best', note: f.label, est: f.est || 0 }, true, false, realClock, fontOf);
        }
      }
      function banner(text, life) { fxS = fxS.filter(function (e) { return e.kind !== 'banner'; }); fxS.push({ kind: 'banner', text: text, t: 0, life: life || 1.3 }); }
      function flashScreen(col, a, life) { fxS.push({ kind: 'flashS', col: col, a: a, t: 0, life: life || 0.3 }); }
      var last = performance.now(), drawClock = {};
      function loop() {
        if (!live) return;
        var now = performance.now();
        if (skipping || UI.scenePaused(win.back)) { last = now; requestAnimationFrame(loop); return; }
        if (!G.Game.frameDue(drawClock, now)) { requestAnimationFrame(loop); return; }
        var elapsed = (now-last)/1000; last=now;
        advance(Math.min(.05,elapsed),elapsed);
        draw();
        requestAnimationFrame(loop);
      }
      function advance(dt0, elapsed) {
        var units=mine.concat(foes);
        var crowd=units.filter(function (u) { return u.n>0 && !u.giant; }).length;
        var wideTarget=phase==='fight' && crowd>=battleFX.overviewUnits && !cam ? battleFX.overviewZoom : 1;
        wide+=(wideTarget-wide)*Math.min(1,dt0*battleFX.overviewRate);
        realClock+=dt0;
        while (responses.length && responses[0].when<=realClock) {
          var reply=responses.shift();
          if (!quietBattle()) unitVoice(reply.u,'landCry',reply.volume);
        }
        WFX.stepClouds(air,dt0,weather==='rain');
        shakeT=Math.max(0,shakeT-dt0/impulse.recoil);
        var held=Math.min(dt0,freezeT);
        freezeT-=held;
        var motionDt = (dt0-held) * motionRate();
        var dt = cam && cam.t > 0 ? motionDt * 0.4 : motionDt;   // 결정적인 순간에는 느리게
        if (cam) { cam.t -= motionDt; if (cam.t <= 0) cam = null; }
        motionClock+=dt;
        // 지면에 남은 병사는 카메라가 움직여도 그 자리에서 사라진다.
        fallen=fallen.filter(function(d){
          d.t+=d.t<d.duration ? dt : dt0; return d.t<d.duration+MFX.fall.hold+MFX.fall.fade;
        });
        if (punch && (punch.t += dt0) >= punch.life) punch = null;
        board.ploy.fire.forEach(function (f) { f.age = (f.age || 0) + dt0; });
        if (field && phase==='fight') {
          field.step(dt,!!plan);
          skirmish(dt0);
          // 지금 공격하는 부대와 맞는 부대 사이를 본다. 4배속과 흔들림 끔에서는 화면을 당기지 않는다
          var near=watching && watching.u.n>0 && speed<4 ? drill.watch[speed>1?1:0] : 0;
          field.watch(near?(watching.u.x+watching.d.x)/2:null,near);
          field.follow(dt0,wide,still||s.settings.shake===false||!!plan);
        }
        units.forEach(function (u) {
          if (field && !still && phase==='fight' && u.n && !u.hiddenUntil && u.march && !u.rush && u.troop.rank.length) {
            var a=u.troop.rank[0];
            if (a.pace>frontFX.pace.gun && motionClock>=a.dust) {
              a.dust=motionClock+frontFX.dust*(1+a.phase);
              WFX.push(fx,{ kind:'dust',x:a.sx-a.face*12,y:a.sy,vx:-a.face*13,vy:-6,
                r:u.troop.horse?frontFX.hoofDust:frontFX.footDust,t:0,life:LFX.dustLife });
            }
          }
          if (u.troop && u.troop.filled) {       // 기병이 돌아와 섰다: 추진력이 찼다
            u.troop.filled=false; u.driveAt=realClock;
            if (!still && u.n) for (var puff=0;puff<4;puff++) WFX.push(fx,{ kind:'dust',x:u.x+(Math.random()-.5)*50,y:u.y+4,vx:-u.troop.sign*(10+Math.random()*20),vy:-8,r:frontFX.hoofDust,t:0,life:LFX.dustLife });
          }
          if (u.launchT>0) u.launchT=Math.max(0,u.launchT-dt);
          if (u.hiddenUntil && u.hiddenUntil<=motionClock) u.hiddenUntil=0;
          var b=LFX.breath;
          u.exertion=Math.max(0,(u.exertion||0)-dt0/b.settle);
          u.lungs=(u.lungs||0)+dt0*((1-u.exertion)/b.rest+u.exertion/b.winded);
          u.cold=cold;
          if(u.shove && (u.shove.t+=dt0)>=u.shove.life)u.shove=null;
          if ((!field || phase!=='fight') && u.tx != null && dt > 0 && !u.rush && (u.n>0 || (u.fleeCount && u.fade>0))) {
            var sp = Math.min(1, dt * (u.march ? 1.6 : 4)), dx = (u.tx - u.x) * sp, dy = (u.ty - u.y) * sp;
            var distance = Math.hypot(dx, dy);
            u.x += dx; u.y += dy; u.walked = (u.walked || 0) + distance; u.moveSpeed = distance / dt;
            u.moveBack = dx / dt * (u.side === 'me' ? 1 : -1) < -MFX.backSpeed;
            if (u.march && Math.abs(u.tx - u.x) < 6) u.march = false;
          }
          if (u.hitT > 0) u.hitT = Math.max(0, u.hitT - dt * 2.5);
          if (u.rush) {
            if(!field && u.rush.t<LFX.chargeContact+MFX.contactHold)aimRush(u);
            u.rush.t += dt;
            if (u.rush.t >= (u.rush.heavy?MFX.heavyLoad:MFX.load) && u.rush.t < LFX.chargeContact && (u.rush.dustAt == null || u.rush.t - u.rush.dustAt >= LFX.chargeDustGap)) {
              u.rush.dustAt = u.rush.t; var off = rushOff(u), face = u.side === 'me' ? 1 : -1;
              WFX.push(fx, { kind: 'dust', x: u.x + off[0] - face * 24, y: u.y + off[1] + 3, vx: -face * 30, vy: -5, r: clsOf(u) === 'elephant' ? 15 : 8, t: 0, life: LFX.dustLife });
            }
            if (u.rush.t >= (field?u.actLife:LFX.chargeLife)) u.rush = null;
          }
          if (u.act) u.actT = (u.actT || 0) + dt;
          if (u.n <= 0 && u.fade > 0) u.fade = Math.max(0, u.fade - dt * 1.2);
        });
        var landed=[];
        fx.forEach(function (e) {
          if(e.target)trackRound(e);
          // 계략과 타격 연출은 눈으로 읽을 수 있게 실제 시간(× 배속)으로 흐른다. 순간 멈춤 동안에는 함께 멈춘다.
          e.t += PF.REAL[e.kind] ? (dt0 - held) * speed : dt;
          if(e.kind==='flameJet' && !e.emitted && e.t>=0){
            e.emitted=true;
            WFX.cloud(air,e.cannon?'cannon':'shot',e.x,e.y,e.d,realClock);
          }
          if(e.target && e.t>=e.life)landed.push(e);
        });
        fx = fx.filter(function (e) { return e.t < e.life; });
        // 폭발이 새 파편을 넣을 때 아직 날아가는 탄의 시계를 건너뛰지 않는다.
        landed.forEach(landRound);
        wakeBattle();
        WFX.stepFires(fires, dt, weather === 'rain');
        fxS.forEach(function (e) { e.t += dt0; }); fxS = fxS.filter(function (e) { return e.t < e.life; });

      }
      requestAnimationFrame(loop);
      // 동작과 화면을 함께 멈춘다. 배속·일시 정지·결정타 정지 중에도 명중 시각은 전투 시계를 쓴다.
      function waitBattle(test) {
        if (quietBattle()) return Promise.resolve();
        if(!live||over||test())return Promise.resolve();
        return new Promise(function(done){ pending.push({test:test,done:done}); });
      }
      function wakeBattle() {
        pending=pending.filter(function(w){
          if(!quietBattle()&&!w.test())return true;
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
        round.slot=index%rank.length;round.height=round.kind==='ball'?Math.min(9,height*.4):height*.46;
        round.target=target;round.dx=point[0];round.dy=point[1]-round.height;
        trackRound(round);
        // 연기나 파편이 많더라도 판정에 쓰는 비행체는 끝까지 보존한다.
        if(!WFX.push(fx,round))fx.push(round);
        return round;
      }
      function trackRound(round) {
        var pt=position(round.target), rank=round.target.troop;
        var man=rank && rank.rank[round.slot];
        round.x1=pt.x+(man?man.sx-round.target.x:round.dx);
        round.y1=pt.y+(man?man.sy-round.target.y-round.height*man.scale:round.dy);
      }
      function aimRush(u) {
        var r=u.rush, to=position(r.target), face=r.face;
        var distance=Math.max(0,(to.x-u.x)*face-r.gap);
        r.dx=face*distance;r.dy=to.y-u.y;
      }
      function front(u) {
        var face=u.side==='me'?1:-1, sp=sprOf(u);
        if (u.troop && u.troop.rank.length) return Math.min(frontFX.frontage,Math.abs(u.troop.rank[0].sx-u.x));
        return Math.max.apply(null,[0].concat(sprLayout(u,sp||{},0,0,face).map(function(q){return q[0]*face;})));
      }
      function startRush(u,t,heavy,kind) {
        var face=u.side==='me'?1:-1;
        var gap=MFX.contactGap[heavy?'heavy':kind]||MFX.contactGap.cut;
        var r=u.rush={target:t,face:face,gap:gap+front(u)+front(t),heavy:heavy,t:0,
          curve:(u.lane-t.lane)*MFX.stagger};
        u.attackStart=LFX.chargeContact;u.actLife=LFX.chargeLife;
        if (field) {
          r.face=u.troop.face; r.dx=r.dy=0;
          u.actLife=LFX.chargeContact+MFX.contactHold;
        } else aimRush(u);
        return r;
      }
      function sound(name,level) {
        if (!G.Audio || !live || over || opt.fastEnd) return;
        if ((realClock-lastSound[name])*1000<powder.soundGapMs) return;
        lastSound[name]=realClock;
        G.Audio.sfx(name, null, (level || 1)*(speed>1?powder.fastVolume:1));
      }
      function human(u) {
        return u && u.n>0 && !u.giant && u.look!=='beast' && u.cls!=='beast';
      }
      // 부대마다 다른 목소리: 편성 칸에 따라 세 녹음 가운데 하나와 음높이가 정해진다 (코덱스 검토판 56cf766)
      function timbre(u) {
        var index=u.leader?K.units:B.slot(u);
        return { take:(index+(u.side==='en'?1:0))%3,
          rate:chorus.pitch[index%chorus.pitch.length]*(u.side==='me'?1:chorus.enemyPitch) };
      }
      function unitVoice(u,name,level) {
        if (!human(u) || !G.Audio || quietBattle()) return;
        var tone=timbre(u), rate=tone.rate+(Math.random()*2-1)*chorus.jitter;
        var gain=level*(u.side==='me'?1:chorus.far)*(speed>1?chorus.fast:1);
        cryLog.push({ t:realClock,name:name,side:u.side,slot:u.leader?K.units:B.slot(u),take:tone.take,rate:tone.rate,gain:gain });
        if (cryLog.length>60) cryLog.shift();
        if (!G.Audio.unitVoice) { sound(name,gain);return; }
        var a=G.Audio.unitVoice(name,tone.take,rate,gain);
        if (a) voices.add(a);
      }
      // 선창한 부대부터 서로 다른 목소리가 받아 외친다. 개전에는 셋이, 사기가 오를 때에는 둘이 외친다.
      function rally(lead,opening) {
        if (!human(lead) || quietBattle() || !G.Audio) return;
        var army=lead.side==='me'?mine:foes, levels=opening?chorus.call:chorus.reply;
        var calls=[lead], takes=[timbre(lead).take];
        army.forEach(function (u) {
          if (!human(u) || u===lead || calls.length>=levels.length) return;
          var key=timbre(u).take;
          if (!takes.includes(key)) { calls.push(u);takes.push(key); }
        });
        voices.forEach(function (a) {
          if (a.ended || a.paused) voices.delete(a);
          else a.volume*=chorus.duck;
        });
        lastVoice=lastCry=realClock;responses.length=0;
        unitVoice(lead,'landCry',levels[0]);
        for (var i=1;i<calls.length;i++)
          responses.push({when:realClock+chorus.delay[i],u:calls[i],volume:levels[i]});
        return calls;
      }
      // 개전: 아군이 먼저 우렁차게 외치고, 적진이 조금 뒤에 맞받아 외친다
      function battleCry() {
        var calls=rally(mine.find(human),true);
        if (!calls) return;
        var theirs=foes.filter(human), takes=[];
        theirs.forEach(function (u) {
          var key=timbre(u).take;
          if (takes.length>=chorus.call.length || takes.includes(key)) return;
          responses.push({when:realClock+chorus.answer+chorus.delay[takes.length],u:u,volume:chorus.call[takes.length]});
          takes.push(key);
        });
        responses.sort(function (a,b) { return a.when-b.when; });
      }
      // 한 부대의 소리를 낸다. 포탄 수나 병사 수만큼 재생하지 않는다.
      function voice(u,name,level) {
        var b=LFX.breath;
        if (!human(u) || quietBattle() || name==='landCry' && realClock-lastCry<chorus.quiet) return false;
        if (realClock-lastVoice<b.voiceGap || realClock-lastSound[name]<b.gaps[name]) return false;
        lastVoice=realClock;
        lastSound[name]=realClock;
        unitVoice(u,name,(level||1)*(name==='landCry'?1:chorus.effort));
        return true;
      }
      function impact() {
        if (speed!==1 || still || s.settings.shake===false || realClock-lastImpact<impulse.gap) return;
        lastImpact=realClock;shakeT=1;freezeT=impulse.hold;
      }
      // 그림 좌표에만 반동을 준다. 원래 진형과 다음 차례의 공격 거리는 유지한다.
      function recoil(u,heavy){
        if(still||s.settings.shake===false||opt.fastEnd)return;
        var i=heavy?1:0,d=u.side==='me'?-1:1;
        if(u.shove && u.shove.t<impulse.flare && (u.shove.heavy||!heavy))return;
        var room=Math.max(0,(d===1?W-u.x:u.x)-front(u)-18);
        u.shove={t:0,life:impulse.duration[i]/Math.sqrt(speed),heavy:heavy,
          dx:d*Math.min(room,impulse.shove[i]),dy:impulse.lift[i]};
        WFX.push(fx,{kind:'shards',x:u.x-d*front(u),y:u.y-26,d:d,big:heavy,t:0,life:impulse.burst});
      }
      function landRound(r) {
        if(r.kind==='ball'){
          battleBlast(r.x1,r.y1+9,r.target.lane,r.power);
          recoil(r.target,true);
          if(r.report)sound('landBlast',r.report);
          addDecal('crater',r.x1,r.y1+9);
          if(r.report===1)impact();
        }else if(r.kind==='shot'){
          WFX.push(fx,{kind:'leadHit',x:r.x1,y:r.y1,t:0,life:powder.impactLife});
        }else if(r.kind==='arrow')addDecal('arrow',r.x1,r.target.y);
      }
      function battleBlast(x, y, lane, power) {
        WFX.blast(fx, x, y - 10, power);
        WFX.cloud(air,'blast',x,y-10,0,realClock);
        var fuel = LFX.groundFire.fuel[terr];
        if (!fuel || weather === 'rain' || terrainArt.wetAt(x,y)) return;
        WFX.ignite(fires,x,y+10,fuel*power,0);
        if (feat[lane] === 'woods') {
          var spreadX = x + LFX.groundFire.radius, spreadY = y - LFX.groundFire.radius * .45;
          if (!terrainArt.wetAt(spreadX, spreadY)) WFX.ignite(fires, spreadX, spreadY, fuel * power * .69, LFX.groundFire.spread);
        }
      }
      // 맞닿은 앞줄이 겨루는 자리에 이따금 불꽃이 튀고 쇳소리가 난다 (피해 없음). 계략을 고르는 동안에는 소리를 내지 않는다
      var boutSound=0;
      function skirmish(dt) {
        var list=field.bouts(), b=drill.bout;
        if (!list.length || quietBattle()) return;
        boutSound-=dt;
        list.forEach(function (at) {
          if (!at.both || Math.random()>=b.spark*dt*(G.Game.fxLite?.5:1)) return;
          var jx=(Math.random()-.5)*26*at.scale, jy=(Math.random()-.5)*14*at.scale;
          fx.push({ kind: 'clash', size: b.sparkSize*at.scale, x: at.x+jx, y: at.y-24*at.scale+jy, seed: Math.random()*9, t: 0, life: b.sparkLife });
          if (boutSound<=0 && !plan) { boutSound=b.sound*(.8+Math.random()*.5); sound('landClash',b.level); }
        });
      }
      function contactFx(t, face, heavy, kind, seed) {
        var hit = { kind: kind === 'thrust' ? 'thrust' : 'slash', x: t.x - face * 10, y: t.y - 26,
          a0: face > 0 ? -2.4 : -.8, d: face, t: 0, life: .35 };
        fx.push({ kind: 'clash', x: hit.x, y: hit.y, seed: seed == null ? hit.x * .01 + hit.y * .03 : seed, t: 0, life: .45 });
        fx.push(hit);
        if (heavy) {
          fx.push({ kind: hit.kind, x: hit.x + face * 18, y: hit.y + 8, a0: face > 0 ? -1.9 : -1.2, d: face, t: -.08, life: .35 });
          impact();
        }
      }

      function rankPortrait(spec, size) {
        return G.Art.portraitCanvas(spec, size || 68, {compactFace:true});
      }
      function portrait(id) {
        if (!portraits.has(id)) portraits.set(id, rankPortrait(G.Scenes.mateSpec(id), 88));
        return portraits.get(id);
      }
      function label(u) {
        return u.cmdr ? G.MATE[u.cmdr].name : u.leader && u.side === 'me' ? s.player.name : unitName(u);
      }
      // 윗줄은 적 지휘부와 부대, 아랫줄은 제독·부관과 전열부터 세운 부대장이다.
      var faces = [], inspected = null;
      function officerFace(u, role) {
        if (role === '적장' && e.portrait) return rankPortrait(e.portrait);
        if (role === '적장' && u.face) return rankPortrait({ img:[u.face], noRole:true });
        if (role === '부장' && u.deputy) return rankPortrait({ img:[u.deputy.face], noRole:true });
        if (role === '제독') return rankPortrait(s.player.portrait || { img: I.chain.heroPortrait(s.player) });
        if (u.side === 'me' && u.cmdr) return portrait(u.cmdr);
        if (role === '부관') return U.el('span', 'lw-empty', '＋');
        var n = Squad.cell(u);
        if (n == null) return U.el('span', 'lw-empty', G.icon('skull'));
        if (role === '부장') n = e.kind === 'native' ? 21 : e.kind === 'bandit' ? 18 : 19;
        var thumb = U.el('canvas');
        thumb.width = thumb.height = 128;
        I.resolve([Squad.key(n)]).then(function (res) {
          if (!res) return;
          var c = thumb.getContext('2d'), span = u.cls === 'elephant' || u.cls === 'cav' || u.cls === 'art' ? 290 : 222;
          if (u.side === 'en') { c.translate(128,0); c.scale(-1,1); }
          Squad.thumbnail(c, res.img, n, span, u.region);
        });
        return thumb;
      }
      function makeRanks() {
        faces.length = 0; inspected = null;
        function row(container, army, ours) {
          container.replaceChildren();
          var head = army[army.length-1], members = army.slice(0,-1).sort(function (a,b) { return B.slot(a)-B.slot(b); });
          function card(u, role) {
            var officer = u.leader, aide = role === '부관' || role === '부장';
            var deputy = role === '부장' && u.deputy;
            var name = role === '제독' ? s.player.name : role === '부관' ? u.cmdr ? label(u) : '미배치' :
              role === '부장' ? deputy ? deputy.name : '부장' : label(u);
            var skill = deputy ? deputy.skill : aide ? null : u.skill, tag = officer ? role : String(B.slot(u)+1);
            if (u.clan && !e.leader) tag = deputy ? '주술사' : '추장';
            var box = U.el(ours ? 'button' : 'div', 'lw-face' + (officer ? ' lw-chief' : ''));
            var text = officer ? tag + ' · ' + name : name + ' · ' + ranks[u.line] + ' ' + (u.lane+1);
            if (ours && !officer) text += ' · ' + unitName(u);
            if (u.special) text += ' · ' + u.special.desc;
            if (skill) text += ' · ' + skill.name + ' (사기 ' + skill.cost + ') ' + skill.desc;
            if (role === '부장') text += ' · 적장과 지휘부 병력을 공유한다.';
            box.title = text;
            box.setAttribute('aria-label', text);
            box.appendChild(officerFace(u, role));
            box.appendChild(U.el('small','',U.esc(tag)));
            var val = U.el('em'), caption = U.el('span','lw-card-name'), gauge = U.el('i');
            box.append(val, caption, gauge);
            if (ours) box.onclick = function () {
              if (phase === 'form') { sel = u; form(); return; }
              if (phase === 'fight' && skill && board.request(u)) {
                say(name + ' · ' + skill.name + ' 준비'); refreshFaces();
              }
            };
            box.onmouseenter = function () { inspected = u; };
            box.onmouseleave = function () { if (inspected === u) inspected = null; };
            container.appendChild(box);
            faces.push({ box: box, u: u, actor: deputy || u, name: name, ours: ours, skill: skill, val: val, gauge: gauge, caption: caption });
          }
          card(head, ours ? '제독' : '적장');
          if (ours || (!e.giant && e.kind !== 'beast' && head.n > 1)) card(head, ours ? '부관' : '부장');
          members.forEach(function (u) { card(u, '부대장'); });
        }
        row(topRank, foes, false); row(bottomRank, mine, true); refreshFaces();
      }
      function refreshFaces() {
        faces.forEach(function (f) {
          var u = f.u, box = f.box, skill = f.skill, alive = u.n > 0, morale = f.actor.g || 0;
          var combat = phase === 'fight', queued = combat && alive && !!skill && !!u.requested;
          var ready = combat && f.ours && skill && !queued && board.canUse(u) && !board.outcome();
          var value = combat && skill ? morale + '/' + skill.cost : u.n;
          box.classList.toggle('is-ready', !!ready);
          box.classList.toggle('is-queued', queued);
          box.classList.toggle('is-lost', !alive);
          box.classList.toggle('is-current', u === current || u === sel);
          if (f.ours) box.disabled = phase !== 'form' && !ready;
          f.val.textContent = !alive ? '×' : queued ? '예약' : ready ? '발동' : value;
          f.caption.textContent = ready || queued ? skill.name : f.name;
          f.gauge.style.width = (alive ? 100*Math.min(1,combat && skill ? morale/skill.cost : u.n/u.n0) : 0) + '%';
          box.classList.toggle('has-gauge', !!(combat && skill));
        });
      }
      function drawGrid() {
        if (phase!=='form') return;
        ctx.save();
        ctx.textAlign = 'center'; ctx.font = fontOf(700, 15);
        [true, false].forEach(function (me) {
          var color = me ? '19,58,88' : '110,40,29';
          LX.forEach(function (xx, line) {
            var x = me ? xx : W - xx;
            if (phase === 'form') {
              ctx.fillStyle = 'rgba(' + color + ',.8)';
              rrect(x - 29, 74, 58, 22, 5); ctx.fill();
              ctx.fillStyle = line === 3 ? '#ffdc8c' : '#fff4df';
              ctx.fillText(ranks[line], x, 90);
            }
            LY.forEach(function (y, lane) {
              if (line === 3 && lane !== 1) return;
              var slot = line * K.ranks + lane;
              var highlight = me && (drag ? drag.to === slot : B.slot(sel) === slot);
              var active = inspected && inspected.line===line && inspected.lane===lane && (inspected.side==='me')===me;

              rrect(x - grid.width / 2, y - grid.above, grid.width, grid.height, 6);
              ctx.fillStyle = highlight ? 'rgba(255,210,95,.23)' : 'rgba(' + color + (phase === 'form' ? ',.15)' : ',.06)');
              ctx.fill();
              ctx.lineWidth = highlight || active ? 2.5 : 1;
              ctx.strokeStyle = highlight || active ? '#ffdf7c' : hover === slot && me ? '#fffff0' : 'rgba(255,242,192,.46)';
              ctx.stroke();
            });
          });
        });
        ctx.restore();
      }
      /** 차례 사이에 무엇을 하는지 읽히게: 총병·포병은 다시 재고, 기병은 크게 돌아 추진력을 채운다 */
      // 에워싸인 부대의 발밑 고리(먼저 그린다)와 일점사로 겨눈 부대의 조준 고리
      function drawRing(u) {
        if (u.n > 0 && u.ringed && phase === 'fight' && !u.defeated && !u.retreat) PF.ringMark(ctx, u.x, u.y, u.ringLevel || 1, realClock, u.troop && u.troop.rank[0] ? u.troop.rank[0].scale : 1);
      }
      function drawDrill(u) {
        if (u.n > 0 && board.aim === u && phase === 'fight' && !u.defeated && !u.retreat) {
          var az = u.troop && u.troop.rank[0] ? u.troop.rank[0].scale : 1;
          PF.aimMark(ctx, u.x, u.y - 78 * az, realClock, az);
        }
        if (!u.n || phase !== 'fight' || u.defeated || u.retreat || u.rush) return;
        var f = u.troop;
        if (u.reloadUntil > realClock) PF.reload(ctx, u, 1 - (u.reloadUntil - realClock) / drill.reload, realClock);
        else if (f.horse && (f.mode === 'wheel' || realClock - u.driveAt < .9)) PF.momentum(ctx, u.x, u.y - drill.momentum.lift * (f.rank[0] ? f.rank[0].scale : 1), f.mode === 'wheel' ? f.drive : 1, f.sign, realClock, realClock - u.driveAt);
      }
      function drawName(u) {
        if (!u.n || u.rush || u.defeated || u.retreat || (drag && drag.moved && drag.u === u)) return;
        if (phase!=='form' && !plan && !u.leader && u!==current && u!==inspected) return;
        var at=position(u), me = u.side === 'me', x = at.x, y = at.y + 9;
        var danger = u.stun ? '멈춤' : u.burn ? '화상' : u.poison ? '독' : u.ringed ? '포위' : u.lured ? '유인' : u.side === 'en' && board.silence ? '봉쇄' : '';
        ctx.save();
        ctx.fillStyle = me ? 'rgba(11,37,57,.95)' : 'rgba(68,22,20,.94)';
        if (phase !== 'form' && inspected !== u) {
          rrect(x-29,y,58,17,5);ctx.fill();
          ctx.font=fontOf(700,13);ctx.textAlign='center';ctx.fillStyle='#fffbe6';
          ctx.fillText(u.n,x,y+12,50);
          ctx.fillStyle=me?'#6defda':'#ffa284';ctx.fillRect(x-26,y+15,52*Math.min(1,u.n/u.n0),2);
          if (danger) { ctx.fillStyle='#672200';ctx.fillText(danger,x+45,y+11); }
          ctx.restore();return;
        }
        rrect(x - 56, y, 112, 24, 4); ctx.fill();
        ctx.lineWidth = 1; ctx.strokeStyle = u.leader || u === sel || u === inspected ? '#ffdf86' : 'rgba(255,235,195,.6)'; ctx.stroke();
        ctx.font = fontOf(700, 13); ctx.textAlign = 'left'; ctx.fillStyle = u.leader || u.up ? '#ffdb83' : '#fff6da';
        ctx.fillText((u.leader ? '' : B.slot(u)+1 + ' ') + unitName(u), x - 52, y + 15, 80);
        ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.fillText(u.n, x + 52, y + 15, 23);
        ctx.fillStyle = '#10181c'; ctx.fillRect(x - 53, y + 20, 106, 3);
        ctx.fillStyle = me ? '#63e3b4' : '#ff9771'; ctx.fillRect(x - 53, y + 20, 106 * Math.min(1, u.n / u.n0), 3);
        ctx.textAlign = 'left';
        if (danger) {
          ctx.fillStyle = '#7e2a14'; rrect(x + 20, y - 20, 35, 18, 4); ctx.fill();
          ctx.fillStyle = '#ffe399'; ctx.fillText(danger, x + 25, y - 7);
        }
        ctx.restore();
      }
      function drawDrag() {
        if (!drag || !drag.moved) return;
        ctx.save(); ctx.fillStyle = 'rgba(16,49,71,.95)'; ctx.strokeStyle = '#ffdf85'; ctx.lineWidth = 2;
        rrect(drag.x - 61, drag.y - 24, 122, 48, 6); ctx.fill(); ctx.stroke();
        ctx.font = fontOf(700, 16); ctx.textAlign = 'center'; ctx.fillStyle = '#fff4ca';
        ctx.fillText(unitName(drag.u), drag.x, drag.y - 3); ctx.fillText(label(drag.u), drag.x, drag.y + 17, 112); ctx.restore();
      }

      function motionRate() { return running ? LFX.autoMotionRate * speed : 1; }
      function pause(seconds) {
        var until = motionClock + seconds;
        return waitBattle(function () { return motionClock >= until; });
      }
      /** 계략 이름판처럼 읽을 틈은 실제 시간으로 잰다 (배속만큼 줄어든다) */
      function beat(seconds) {
        var until = realClock + seconds / speed;
        return waitBattle(function () { return realClock >= until; });
      }
      /** 잃은 비율로 타격의 무게를 정한다: 0 스침 · 1 보통 · 2 묵직 · 3 대파(무너짐 포함) */
      function blow(u, n) {
        var share = n / Math.max(1, u.n0);
        return n >= u.n || share >= HIT.share[2] ? 3 : share >= HIT.share[1] ? 2 : share >= HIT.share[0] || n >= 3 ? 1 : 0;
      }
      /** 순간 멈춤·흔들림·화면 당김. 2배속은 짧게 멈추고 4배속은 흔들리기만 한다. */
      function jolt(tier, x, y) {
        if (still || s.settings.shake === false || opt.fastEnd) return;
        shakeT = Math.max(shakeT, HIT.shake[tier]);
        if (speed > 2 || !tier) return;
        if (realClock - lastStop >= HIT.gap) {
          lastStop = lastImpact = realClock;
          freezeT = Math.max(freezeT, HIT.stop[tier] * (speed > 1 ? HIT.fast : 1));
        }
        if (!punch || punch.k <= HIT.zoom[tier]) punch = { x: x, y: y, k: HIT.zoom[tier], t: 0, life: HIT.zoomLife };
      }
      function hit(u, n) {
        if (quietBattle()) return;
        u.exertion=Math.max(u.exertion||0,.66);
        if (tally && tally.side !== u.side) { tally.n += n; tally.units++; tally.x += u.x; tally.y = Math.min(tally.y, u.y); }
        var at = position(u), tier = blow(u, n), big = tier >= 2 || n >= 3, me = u.side === 'me', face = me ? 1 : -1;
        fallenRanks(u, n, big);
        if (field) field.repel(u,current,n,big);
        recoil(u,big);
        jolt(tier, at.x, at.y - 30);
        u.act = 'hurt'; u.actT = 0; u.hitT = .28 + tier * .08; u.hardHit = big;
        u.hitN = (u.hitN || 0) + 1;
        fx.push({ kind: 'numPop', text: '−' + n, col: me ? '255,150,118' : tier >= 2 ? '255,214,96' : '255,240,170', size: HIT.num[tier],
          tag: tier === 3 && u.n > n ? '대파!' : '', x: at.x + ((u.hitN % 3) - 1) * 24, y: at.y - 46, dx: -face * 10, t: 0, life: 1.05 + tier * .1 });
        WFX.push(fx, { kind: 'hitSpark', x: at.x + face * 14, y: at.y - 30, d: -face, tier: tier, col: me ? '255,170,140' : '255,220,140', t: 0, life: .3 + tier * .06 });
        if (tier >= 2) WFX.push(fx, { kind: 'shock', x: at.x, y: at.y, s: tier === 3 ? 1 : .7, t: 0, life: .5 });
        if (u.n === n) {
          u.rush = null;
          fx.push({ kind: 'flag', x: at.x, y: at.y, me: me, t: 0, life: 2.4 });
          fx.push({ kind: 'stamp', text: me ? '무너짐' : '격파!', me: me, size: HIT.rout.size, x: at.x, y: at.y - 8, t: 0, life: HIT.rout.stamp });
          sound('landStamp', .9);
          // 적 부대가 무너지는 순간은 화면을 당겨 느리게 보여 준다 (1배속에서만, 잇따를 때는 한 번)
          if (!me && speed === 1 && !still && s.settings.shake !== false && realClock - lastRout > 1.6 && !(cam && cam.t > 0)) {
            lastRout = realClock; cam = { x: at.x, y: at.y - 30, z: HIT.rout.zoom, t: HIT.rout.life, life: HIT.rout.life };
          }
          if (u.leader) flashScreen('255,240,200', .4, .45);
        }
      }
      // ------------------------------------------------ 계략 연출. 닿는 순간에 돌아가면 전투판이 피해를 준다.
      function cutIn(id, title, sub) {
        fxS = fxS.filter(function (e) { return e.kind !== 'cut'; });
        fxS.push({ kind: 'cut', id: id, title: title, sub: sub || '', t: 0, life: PFX.cut.life });
        sound('landPloy');
      }
      function rim(col, a, life) { fxS.push({ kind: 'rim', col: col, a: a, t: 0, life: life || .7 }); }
      function ourLead(lane) {
        var list = mine.filter(function (u) { return u.n > 0; });
        return list.filter(function (u) { return u.lane === lane && !u.leader; }).sort(function (a, b) { return a.line - b.line; })[0] || list[list.length - 1];
      }
      function upwind(p) {
        var w = board.field.wind, step = LX[0] - LX[1];
        return { x: p.x + (w === 'tail' ? -step : w === 'head' ? step : 0), y: p.y + (w === 'up' ? LY[1] - LY[0] : w === 'down' ? LY[0] - LY[1] : 0) };
      }
      async function ployShow(info) {
        if (opt.fastEnd || !live || over) return;
        var id = info.id, windName = PL.WIND[board.field.wind], i;
        current = null;
        if (id === 'fire') {
          var tile = info.tiles[0], to = tileAt(tile.side, tile.line, tile.lane), from = ourLead(info.lane), FR = PFX.fire, shots = [];
          say('화계 — ' + PL.LANE[info.lane] + '에 불을 놓는다. ' + windName + ' · ' + PL.WIND_NOTE[info.wind]);
          cutIn('fire', '화계', (info.chain ? '연환계!　' : '') + (info.woods ? '숲이 불탄다' : windName + ' — ' + PL.WIND_NOTE[info.wind]));
          await beat(PFX.cut.lead);
          if (!live || over) return;
          for (i = 0; i < FR.arrows; i++) {
            var arrow = { kind: 'fireArrow', ploy: 1, x0: from.x + 20, y0: from.y - 40, x1: to.x + (Math.random() - .5) * 90, y1: to.y - 6 + (Math.random() - .5) * 26,
              arc: 100 + Math.random() * 60, t: -i * FR.arrowGap, life: FR.arrowFlight };
            fx.push(arrow); shots.push(arrow);
          }
          sound('landArrow'); voice(from, 'landCry');
          await waitProjectiles(shots);
          if (!live || over) return;
          fx.push({ kind: 'flameBurst', ploy: 1, x: to.x, y: to.y, s: 1, t: 0, life: FR.burst });
          sound('landFire'); rim(PF.tint.fire, .42, .8); jolt(2, to.x, to.y - 30);
        } else if (id === 'spread') {
          say(info.back ? '역풍! 불이 우리 쪽으로 번진다!' : '불이 ' + windName + '을 타고 번진다.');
          if (info.back) cutIn('spread', '역풍!', '불이 우리 쪽으로 번진다');
          info.tiles.forEach(function (f) {
            var p = tileAt(f.side, f.line, f.lane), q = upwind(p);
            fx.push({ kind: 'emberGust', ploy: 1, x0: q.x, y0: q.y, x1: p.x, y1: p.y, t: 0, life: .5 });
            fx.push({ kind: 'flameBurst', ploy: 1, x: p.x, y: p.y, s: .8, t: -.25, life: PFX.fire.burst });
          });
          sound('landFire', .8); rim(info.back ? '255,70,50' : PF.tint.fire, info.back ? .5 : .28, .7);
          await beat(.55);
        } else if (id === 'flood') {
          var FL = PFX.flood, x0 = field ? 30 : riverX(info.lane), lanes = [{ y: laneY(info.lane) + (field ? 14 : 0), k: 1 }];
          if (info.level >= 2) [info.lane - 1, info.lane + 1].forEach(function (ln) { if (ln >= 0 && ln <= 2) lanes.push({ y: laneY(ln) + (field ? 14 : 0), k: info.level >= 3 ? .82 : .58 }); });
          say('수계 — 둑을 터뜨린다! (' + info.level + '단)' + (info.doused ? ' 불이 꺼진다.' : ''));
          cutIn('flood', '수계', (info.chain ? '연환계!　' : '') + '둑이 터진다 · ' + info.level + '단');
          await beat(PFX.cut.lead);
          if (!live || over) return;
          sound('landFlood'); rim(PF.tint.flood, .46, 1.1); shakeT = 1;
          fx.push({ kind: 'floodFront', ploy: 1, x0: x0, x1: W + 280, lanes: lanes, band: FL.band, t: 0, life: (W + 280 - x0) / FL.speed });
          var wetFoes = info.targets.filter(function (u) { return u.n > 0; });
          var midX = wetFoes.length ? wetFoes.reduce(function (a, u) { return a + u.x; }, 0) / wetFoes.length : W - LX[1];
          await beat(Math.max(.2, (midX - x0) / FL.speed));
          if (!live || over) return;
          info.targets.forEach(function (u) { if (u.n > 0) WFX.push(fx, { kind: 'splash', x: u.x, y: u.y - 10, t: 0, life: .7 }); });
          sound('splash'); jolt(3, midX, laneY(info.lane) - 30);
        } else if (id === 'rock') {
          var R = PFX.rock, t0 = info.target, hx = Math.max(60, Math.min(W / 2 - 70, t0.x - 300)), hy = laneY(info.lane) - 96, rocks = [];
          say('낙석 — 언덕에서 바위를 굴린다!');
          cutIn('rock', '낙석', (info.chain ? '연환계!　' : '') + '언덕에서 바위를 굴린다');
          await beat(PFX.cut.lead);
          if (!live || over) return;
          for (i = 0; i < R.count; i++) {
            var boulder = { kind: 'boulder', ploy: 1, x0: hx - i * 26, y0: hy + (i % 2) * 22, x1: t0.x - front(t0) + 8 + (i % 2) * 22, y1: t0.y - 8 + (i - 1.5) * 9,
              v: i, size: R.size * (.8 + .4 * Math.random()), high: R.high, bounces: R.bounces, t: -i * .09, life: R.flight };
            fx.push(boulder); rocks.push(boulder);
          }
          sound('landRock');
          await waitProjectiles(rocks);
          if (!live || over) return;
          fx.push({ kind: 'shock', x: t0.x, y: t0.y, s: 1.2, col: '236,214,170', t: 0, life: .6 });
          for (i = 0; i < 12; i++) WFX.push(fx, { kind: 'dust', x: t0.x + (Math.random() - .5) * 90, y: t0.y - Math.random() * 30, vx: (Math.random() - .3) * 90, vy: -20 - Math.random() * 40, r: 9 + Math.random() * 9, t: 0, life: LFX.dustLife });
          WFX.push(fx, { kind: 'starburst', x: t0.x, y: t0.y, t: 0, life: 1.8 });
          sound('landBlast', .8); jolt(3, t0.x, t0.y - 30);
        } else if (id === 'lure') {
          var bait = ourLead(info.lane), prey = info.target;
          say('유인 — ' + unitName(prey) + '을(를) 끌어낸다. 두 차례 동안 받는 피해가 커진다.');
          cutIn('lure', '유인', unitName(prey) + ' — 거짓으로 물러난다');
          bubble(bait, '쫓아와 봐라!', 1.5);
          WFX.push(fx, { kind: 'pulse', x: prey.x, y: prey.y, col: PF.tint.lure, t: -.2, life: .9 });
          fx.push({ kind: 'pop', u: prey, t: -.2, life: 1.2 });
          sound('landCall'); await beat(PFX.cut.lead + .15);
        } else if (id === 'cheer') {
          say('격려 — 북을 울린다. 부대장 사기 +' + PK.cheer.gauge + ', 이번 차례 공격 ×' + PK.cheer.atk);
          cutIn('cheer', '격려', '북을 울려라!');
          mine.forEach(function (u, n) { if (u.n > 0) WFX.push(fx, { kind: 'pulse', x: u.x, y: u.y, col: PF.tint.cheer, t: -n * .04, life: .9 }); });
          if (G.Audio) G.Audio.sfx('drums');
          rally(mine.find(human),true);          // 북과 함께 온 진영이 외친다
          await beat(PFX.cut.lead + .15);
        } else if (id === 'ring') {
          var caught = info.target, how = info.level >= 3 ? '세 면에서 에워싼다' : info.level === 2 ? '두 면에서 조인다' : info.sides[0] === 'rear' ? '기병이 뒤로 돌아 친다' : '빈 옆줄에서 옆구리를 친다';
          say('포위 — ' + unitName(caught) + '을(를) ' + how + '. ' + PK.ring.turns + '차례 동안 받는 피해가 커진다.');
          cutIn('ring', '포위 ' + info.level + '면', (info.chain ? '연환계!　' : '') + unitName(caught) + ' — ' + how);
          info.strikers.forEach(function (su, n) {
            var side = info.sides[n], k = side === 'rear' ? (n % 2 ? 1 : -1) : side === 'up' ? -1 : 1;
            fx.push({ kind: 'ringArrow', ploy: 1, from: su, to: caught, bendX: side === 'rear' ? 150 : 40, bendY: k * (side === 'rear' ? 70 : 34), t: -n * .14, life: 1 });
          });
          fx.push({ kind: 'ringClose', ploy: 1, u: caught, scale: caught.troop && caught.troop.rank[0] ? caught.troop.rank[0].scale : 1, t: -.2, life: 1.1 });
          sound('landCall'); rim(PF.tint.ring, .3, .8);
          rally(info.strikers.find(human), false);
          await beat(PFX.cut.lead + .35);
        } else if (id === 'aim') {
          var marked = info.target;
          say('일점사 — ' + PL.LANE[info.lane] + '의 ' + unitName(marked) + '부터 친다. 그 줄을 뚫으면 군령을 돌려받는다.');
          cutIn('aim', '일점사', unitName(marked) + ' — 한 곳에 쏟아라!');
          fx.push({ kind: 'aimLock', ploy: 1, u: marked, scale: marked.troop && marked.troop.rank[0] ? marked.troop.rank[0].scale : 1, t: 0, life: .95 });
          sound('landCall'); rim(PF.tint.aim, .24, .7);
          await beat(PFX.cut.lead + .2);
        } else if (id === 'aimDone') {
          say('돌파! ' + PL.LANE[info.lane] + '이 뚫렸다 — 군령 +' + info.refund);
          cutIn('aim', '돌파!', PL.LANE[info.lane] + '이 뚫렸다 · 군령 +' + info.refund);
          rim(PF.tint.aim, .3, .7); rally(mine.find(human), false);
          await beat(.7);
        } else if (id === 'wind') {
          say('바람이 적진 쪽으로 돌았다 — 순풍.');
          cutIn('wind', '동남풍', '바람이 적진 쪽으로 돈다');
          fx.push({ kind: 'gust', ploy: 1, w: W, h: H, top: LFX.terrain.floor.horizon, t: 0, life: 1.1 });
          sound('sail'); await beat(.7);
        }
        refreshPloys();
      }
      // ------------------------------------------------ 계략 패 (진격 전에 한 장)
      function ployBar() {
        ploysEl.hidden = false; ploysEl.replaceChildren();
        var pips = U.el('div', 'lw-wit'), cards = U.el('div', 'lw-cards'), go = U.el('button', 'btn small red lw-advance'), map = {};
        pips.title = '군령 — 차례가 끝날 때마다 ' + PK.turn + '씩 돌아온다 (최대 ' + PK.max + '). 한 차례에 계략 하나.';
        ploysEl.append(pips, cards, go);
        PL.LIST.forEach(function (p, i) {
          var b = U.el('button', 'lw-ploy'); b.dataset.ploy = p.id;
          var icon = U.el('span', 'lw-ploy-mark', p.mark), name = U.el('b'), cost = U.el('i'), note = U.el('small');
          b.append(icon, name, cost, note);
          b.onclick = function () { choosePloy(p.id); };
          cards.appendChild(b); map[p.id] = { b: b, icon: icon, name: name, cost: cost, note: note, key: i + 1 };
        });
        go.onclick = advancePlan;
        ployUi = { pips: pips, map: map, go: go, marks: false };
        refreshPloys();
      }
      function bestNote(o) {
        var l = o.lanes && o.lanes.filter(function (x) { return x.ok; }).sort(function (a, b) { return (b.est - (b.risk || 0)) - (a.est - (a.risk || 0)); })[0];
        return l ? l.note : '';
      }
      function refreshPloys() {
        if (!ployUi || !live) return;
        var st = board.ploy, opts = board.ployOptions(), planning = !!plan, order = st.order;
        var dots = ''; for (var i = 0; i < st.max; i++) dots += '<i' + (i < st.pts ? ' class="on"' : '') + '></i>';
        ployUi.pips.innerHTML = '<span>군령 <b>' + st.pts + '</b></span><div>' + dots + '</div>';
        if (!ployUi.marks && PF.ready() && I.get(PF.keys.marks)) {   // 메달 그림이 오면 글자 대신 붙인다
          ployUi.marks = true;
          PL.LIST.forEach(function (p) { var cv = PF.markUrl(p.id); if (cv) ployUi.map[p.id].icon.replaceChildren(cv); });
        }
        opts.forEach(function (o) {
          var ui = ployUi.map[o.id], chosen = !!(planning && order && order.id === o.id), picking = !!(planning && plan.sel === o.id && !chosen);
          ui.name.textContent = o.label;
          ui.cost.textContent = o.cost; ui.cost.title = '군령 ' + o.cost;
          ui.note.textContent = chosen ? '✔ ' + (order.lane != null ? PL.LANE[order.lane] + '에 쓴다' : '이번 차례에 쓴다') : picking ? '전장에서 줄을 고르십시오' : o.ok ? (o.lanes ? bestNote(o) : o.note) : o.why;
          ui.b.disabled = !planning || (!o.ok && !chosen);
          ui.b.classList.toggle('is-off', !o.ok && !chosen); ui.b.classList.toggle('is-on', chosen); ui.b.classList.toggle('is-pick', picking);
          var good = o.ok && (o.id === 'flood' ? o.level >= 2 : !!(o.lanes && o.lanes.some(function (l) { return l.ok && l.grade === 'best'; })));
          var risky = o.ok && !!o.lanes && o.lanes.every(function (l) { return !l.ok || l.grade === 'risk'; });
          ui.b.classList.toggle('is-best', !!good); ui.b.classList.toggle('is-risk', !!risky);
          ui.b.title = ui.key + ' · ' + o.tip + (o.ok ? '' : ' — ' + o.why);
          ui.b.setAttribute('aria-pressed', String(chosen));
        });
        ployUi.go.textContent = planning ? (order ? '계략 쓰고 진격 ▶' : '진격 ▶') : '싸우는 중…';
        ployUi.go.disabled = !planning;
        ploysEl.classList.toggle('is-planning', planning);
      }
      function choosePloy(id) {
        if (!plan) return;
        var st = board.ploy, o = board.ployOptions().find(function (x) { return x.id === id; });
        if ((st.order && st.order.id === id) || (plan.sel === id && !st.order)) { board.orderPloy(null); plan.sel = null; refreshPloys(); return; }   // 다시 누르면 취소
        if (!o || !o.ok) return;
        board.orderPloy(null); plan.sel = null;
        if (o.lanes) {
          var open = o.lanes.filter(function (l) { return l.ok; });
          plan.sel = id;
          if (open.length === 1) board.orderPloy(id, open[0].lane);
        } else board.orderPloy(id);
        if (G.Audio) G.Audio.sfx('click');
        refreshPloys();
      }
      function chooseLane(lane) {
        if (!plan || !plan.sel) return false;
        if (!board.orderPloy(plan.sel, lane)) return false;
        if (G.Audio) G.Audio.sfx('click');
        refreshPloys(); return true;
      }
      /** 진격 전: 계략을 고를 때까지 기다린다 */
      function planPhase() {
        return new Promise(function (done) {
          plan = { sel: null, done: done };
          current = null; refresh(); refreshPloys();
          say(board.turn ? (board.turn + 1) + '번째 차례 — 계략을 고르고 진격하십시오.' : '첫 차례 — 지형과 바람을 살펴 계략을 고르십시오. 고르지 않고 진격해도 됩니다.');
        });
      }
      function advancePlan() {
        if (!plan) return;
        var done = plan.done; plan = null; laneHover = -1; cv.style.cursor = 'default';
        refreshPloys(); done();
      }
      function showOfficer(id, action, skill) {
        if (!skill && fxS.some(function (v) {return v.kind==='officer' && v.skill && v.t<v.life*.6;})) return;
        fxS=fxS.filter(function (v) {return v.kind!=='officer';});
        fxS.push({kind:'officer', id:id, name:id==='zhao_yun'?'원군 · 조운':current&&current.captain===id?s.player.name:G.MATE[id].name,
          skill:skill, action:action, t:0, life:skill?officer.skillSignLife:officer.signLife});
      }
      function closeUp(u,duration) {
        var time=duration||officer.zoomLife;
        if (speed===1 && !still && s.settings.shake!==false)
          cam={x:u.x,y:u.y-30,z:officer.zoom,t:time,life:time};
      }
      function commandAura(u,v,mode,delay) {
        WFX.push(fx,{kind:'command',id:Officers.identity(u),source:u===v,x:v.x,y:v.y,mode:mode,t:-(delay||0),life:officer.auraLife});
      }
      // 장수 혼자 나서는 특기는 포나 대형을 끌고 가지 않는다. 명중 순간에만 전투판에 제어를 돌려준다.
      async function sortie(u,id,targets) {
        var goal=targets[targets.length-1], x=goal.x-front(goal);
        var guest=id==='zhao_yun';
        if(guest){
          say('조운 · 구원 돌격 → '+unitName(goal));
          showOfficer(id,'구원 돌격',true);
        }else u.detached=true;
        closeUp(goal,officer.sortieZoomLife);
        fx.push({kind:'relief',id:id,x:guest?LX[3]:u.x+front(u),y:guest?LY[1]:u.y,
          mount:guest?0:id==='don_quixote'?1:G.LandCaptains.mount(u),
          toX:x-officer.reliefGap,toY:goal.y,t:0,life:officer.reliefRun+officer.reliefBack});
        sound(guest||id==='don_quixote'?'landCharge':'swingThrust');
        if(!voice(u,'landCry'))voice(u,'landEffort');
        await pause(officer.reliefRun);
        if(quietBattle())return;
        targets.forEach(function (d) {
          Officers.strike(fx,id,d.x-front(d),d.y-28);
          if (!still && !d.giant) {
            d.launchT=battleFX.launchLife;
            d.launched=Math.min(2,Math.ceil((d.n-1)/LFX.squad.represented));
          }
        });
        impact();
        sound('landClash');
      }
      function approach(u,v) {
        field.order(u,v);
        var until=motionClock+Math.max(frontFX.approach,Math.hypot(v.x-u.x,v.y-u.y)/
          (u.troop.gun?frontFX.gunRun:frontFX.charge));
        return waitBattle(function () { return field.ready(u,v) || motionClock>=until; });
      }
      function contactAt(u,d,face,heavy,kind,featured) {
        var dest={x:d.x-face*front(d),y:d.y}, gap=Infinity;
        if (field) u.troop.rank.forEach(function (a) {
          d.troop.rank.forEach(function (b) {
            var distance=Math.hypot(b.sx-a.sx,b.sy-a.sy);
            if (distance<gap) { gap=distance;dest={x:b.sx,y:b.sy};face=a.face; }
          });
        });
        contactFx(dest,face,heavy,kind);
        if (featured) Officers.strike(fx,Officers.actor(u),dest.x,dest.y-28);
        if (field && heavy && !still && !d.giant && (u.leader || u.troop.horse)) {
          d.launchT=battleFX.launchLife;
          d.launched=Math.min(2,d.troop.rank.length-1);
        }
      }
      async function followAttack(u,d) {
        if (!field || quietBattle()) return;
        u.rush=null; u.act='idle';
        await approach(u,d);
        if (quietBattle()) return;
        var kind=weaponMotion(weaponOf(u)), heavy=u.troop.horse;
        beginAttack(u,'melee');startRush(u,d,heavy,kind);
        await waitMotion(u,LFX.chargeContact);
        if (quietBattle()) return;
        contactAt(u,d,u.troop.face,heavy,kind,Officers.has(u));
        sound('landClash',heavy?1:.86);
      }
      async function strike(u, targets, mode) {
        if (quietBattle()) return;
        tally = { u: u, side: u.side, n: 0, units: 0, x: 0, y: H };
        watching = B.group(u)==='art' || targets.length>3 ? null : { u:u, d:targets[0] };   // 전체 포격은 넓게 본다
        current = u; refreshFaces();
        u.exertion=1;
        var featured=Officers.has(u), special=featured && u.skill && mode===u.skill.kind;
        var wind=special && mode==='barrage';
        var solo=special && ['leader','burst','pierce','raid','cleave'].includes(mode);
        u.openPath = wind||solo ? [] : field ? field.clearPath(u,targets) : board.clearPath(u,targets);
        if (u.openPath.length) await partRanks(u.openPath,true);
        if (quietBattle()) return;
        var face = u.troop ? u.troop.face : u.side === 'me' ? 1 : -1, g = B.group(u), weapon = weaponOf(u), art = g === 'art';
        var heavy = g === 'cav' || u.leader || u.cls === 'beast', first = targets[0];
        var action = { inf: '공격', gun: '일제 사격', cav: '돌진', art: '전체 포격', adm: '강타' }[g];
        if (g === 'gun' && u.weapon) action = ({ bow:'화살비', crossbow:'쇠뇌 사격', gun:'일제 사격', sling:'돌팔매', boomerang:'부메랑 투척', javelin:'투창', blowpipe:'독침' })[u.weapon] || action;
        var name = u.leader && u.side === 'me' ? s.player.name : label(u);
        say(name + ' · ' + (mode && u.skill && mode === u.skill.kind ? u.skill.name : action) + ' → ' +
          unitName(first) + (targets.length > 1 ? ' 외 ' + (targets.length - 1) + '부대' : ''));
        if (solo) { await sortie(u,Officers.actor(u),targets);return; }
        if (featured && !special && (u.leader||(u.skill&&u.skill.unique)||board.attackTrait(u))) showOfficer(Officers.actor(u),board.attackTrait(u)||action,false);
        if (g !== 'gun' && !art && !wind) {
          var kind = weaponMotion(weapon);
          if (field) {
            await approach(u,first);
            if (quietBattle()) return;
            face=u.troop.face;
          }
          beginAttack(u, 'melee'); startRush(u, first, heavy, kind);
          if (g === 'cav') sound('landCharge');
          if(!voice(u,'landCry'))voice(u,'landEffort');
          await waitMotion(u, LFX.chargeContact);
          if (quietBattle()) return;
          var contacts=field && !mode?[first]:targets;
          contacts.forEach(function (d) { contactAt(u,d,face,heavy,kind,featured); });
          sound('landClash', heavy?1:.86);
        } else {
          if(wind) art=true;
          var bow = weapon !== 'gun' && !art;
          var projectile = art ? 'ball' : !bow ? 'shot' :
            ({ sling: 'stone', javelin: 'javelin', boomerang: 'boomerang', blowpipe: 'dart' }[weapon] || 'arrow');
          var flight = art ? LFX.cannonFlight : bow ? LFX.bowFlight : LFX.gunFlight;
          if (field && !art && !bow) {
            await approach(u,first);
            if (quietBattle()) return;
            face=u.troop.face;
          }
          beginAttack(u, 'ranged', 0, Math.max(LFX.reloadAt,LFX.release + flight) + LFX.recovery);
          await waitMotion(u, LFX.release);
          if (quietBattle()) return;
          var ports = wind ? [[u.x+front(u),u.y-45]] : shotOrigins(u, art);
          var destinations = targets.slice();
          while (!art && destinations.length < ports.length) destinations.push(targets[destinations.length % targets.length]);
          var lastDelay=0;
          var shots = destinations.map(function (d, i) {
            var p = ports[i % ports.length];
            var delay=art?i*powder.salvoStep:(p[2]==null?i:p[2])*LFX.volleyGap;
            lastDelay=Math.max(lastDelay,delay);
            if (!bow && !wind) WFX.muzzle(fx,p[0],p[1],face,art,delay);
            var echo=i===destinations.length-1 && destinations.length>=powder.echoAfter;
            var report=i===0?1:echo?powder.echoVolume:0;
            return sendRound({kind:projectile,x0:p[0],y0:p[1],t:-delay,life:flight,
              report:report,power:wind?powder.windBlast:1,wind:wind},d,i);
          });
          u.actLife+=lastDelay;
          sound(wind?'sail':art?'landCannon':bow?'landArrow':'landVolley');
          await waitProjectiles(shots);
        }
      }
      async function partRanks(list, opening) {
        var t0 = motionClock;
        await waitBattle(function () {
          var k = Math.min(1, (motionClock - t0) / LFX.squad.sidestep);
          var fraction = k*k*(3-2*k);
          list.forEach(function (u) { u.part = opening ? fraction : 1 - fraction; });
          return k >= 1;
        });
      }
      /** 한 번의 공격이 여러 부대를 쳤으면 쓰러뜨린 수를 모아 크게 보여 준다 */
      function showTally(u) {
        var T = HIT.total, c = tally;
        if (!c || c.u !== u) return;
        tally = null;
        if (c.units < T.units || c.n < T.min) return;
        fx.push({ kind: 'numPop', text: '−' + c.n, tag: '합계', col: c.side === 'me' ? '255,206,84' : '255,128,104',
          size: Math.min(T.size[1], T.size[0] + c.n / T.per * (T.size[1] - T.size[0])), x: c.x / c.units, y: c.y - 84, t: -.12, life: 1.35 });
      }
      async function recover(u) {
        showTally(u);
        if (watching && watching.u===u) watching=null;
        if (u.detached) { await pause(officer.reliefBack);u.detached=false; }
        if (quietBattle()) return;
        await waitBattle(function () { return !u.rush && (u.act !== 'attack' || u.actT >= u.actLife); });
        if (field) {
          field.release(u);
          // 총병과 포병은 쏜 자리에서 다시 잰다 (다음 차례까지 이어진다)
          if (u.n > 0 && u.attackKind === 'ranged' && (u.troop.gun || u.troop.art)) { u.reloadFrom=realClock; u.reloadUntil=realClock+drill.reload; }
        }
        if (u.openPath && u.openPath.length) await partRanks(u.openPath,false);
        u.openPath = null; current = null; refreshFaces();
        if (u.n > 0) {
          u.act = 'idle'; u.exertion=1;
          if(u.side==='me')voice(u,'landBreath');
        }
        await pause(grid.impact);
      }
      var hooks = {
        // 병력이 줄지 않은 작은 타격은 짧게 받아낸다. 같은 공격에서 이미 입은 큰 피격은 유지한다.
        glance: function (u) {
          if (quietBattle() || u === current || actOf(u) === 'hurt') return;
          u.act = 'blocked'; u.actT = 0;
          // 총탄·포탄은 쓰러진 사람이 없어도 맞은 자리에 불티가 튄다 (빗나간 것처럼 보이지 않게)
          if (current && (B.group(current) === 'gun' || B.group(current) === 'art')) {
            var gf = u.side === 'me' ? 1 : -1;
            WFX.push(fx, { kind: 'hitSpark', x: u.x + gf * 14, y: u.y - 26, d: -gf, tier: 0, col: '235,225,200', t: 0, life: .26 });
          }
        },
        relief: function (u,target) { if (!quietBattle()) return sortie(u,'zhao_yun',[target]); },
        returnRelief: function () { return pause(officer.reliefBack); },
        attack: strike, follow:followAttack, recover: recover, refresh: refresh, hit: hit, ploy: ployShow, cancelled: function () { return !live || over; },
        heal: function (u, n) { if (!quietBattle()) fx.push({ kind: 'num', text: '+' + n, col: '130,255,171', x: u.x, y: u.y - 50, t: 0, life: 1.2 }); },
        changed: function (u) {
          if (!u.n) say(label(u) + (u.side === 'me' ? ' 부대가 무너졌다.' : ' 격파!'));
          refresh();
        },
        turn: async function (turn,raised) {
          if (quietBattle()) return;
          current = null; refresh();
          // 기세가 오를 때마다 함성: 사기가 오른 부대가 차례로 선창한다
          if (turn>1 && raised && raised.length) rally(raised[(turn-2)%raised.length],false);
          if (field) {
            // 차례의 첫머리: 양군이 대형을 지킨 채 한 걸음씩 다가선다. 다 멈춘 뒤에 공격이 시작된다.
            field.advance();
            var until=motionClock+drill.stride/frontFX.pace.inf*2;
            await waitBattle(function () { return field.settled() || motionClock>=until; });
            if (quietBattle()) return;
          }
          await pause(grid.opening);
        },
        skill: async function (u, skill, caster) {
          if (quietBattle()) return;
          say((caster || (u.captain?s.player.name:label(u))) + ' · ' + skill.name + '  ' + skill.desc);
          current = u; refreshFaces();
          if (Officers.has(u)) {
            showOfficer(Officers.actor(u),skill.name,true);
            u.signalUntil=motionClock+officer.skillLife;
            var mode=skill.kind, allies=['gauge','heal','rally','fort','shield'].includes(mode);
            if (allies) mine.forEach(function (v) {
              if (v.n>0 && v!==u && (mode==='heal' ? v.n-(v.support||0)<v.n0 : mode!=='gauge'||(v.skill && v.g<v.skill.cost)))
                commandAura(u,v,mode,Math.abs(u.x-v.x)/W);
            });
            if (mode==='focus' && board.targets(u)[0]) commandAura(u,board.targets(u)[0],'mark');
            commandAura(u,u,mode);
            if (!G.LANDWAR_SK.ATTACK_KINDS.includes(mode)) closeUp(u);
            if (['rally','gauge','focus','fort','shield','taunt'].includes(mode)) rally(u,false);
            else if (mode==='silence')voice(u,'landCry');
            sound(mode==='silence'?'landBlast':mode==='heal'?'duelRing':'landCall');
            await pause(mode==='barrage'||!G.LANDWAR_SK.ATTACK_KINDS.includes(mode)?officer.skillLife:grid.skill);
          } else {
            if(u.leader&&!caster&&Officers.identity(u)){
              u.signalUntil=motionClock+officer.skillLife;
              commandAura(u,u,skill.kind);
            }
            bubble(u,skill.name,1.45);sound('landCall');await pause(grid.skill);
          }
        }
      };
      function button(row, text, fn, cls, tip, off) {
        var btn = U.el('button', 'btn small ' + (cls || ''), U.esc(text));
        btn.onclick = fn; btn.disabled = !!off;
        if (tip) btn.title = tip;
        row.appendChild(btn); return btn;
      }
      function refresh() {
        refreshFaces();
        var stage = phase === 'form' ? '부대 편성' : over ? '전투 종료' : board.turn + '차례';
        var goal = opt.halt ? '중재' : board.hold ? board.hold + '차례 버티기' : opt.conquest ? '적 전멸' : '우두머리 격파';
        status.innerHTML = '<span class="lw-total">아군 ' + B.sum(mine) + '</span><b>' + stage + '</b>' +
          '<span class="lw-enemy"><span>' + U.esc(e.name) + '</span> ' + B.sum(foes) + '</span><small>' +
          (profile.name || reg.name) + ' ' + landscape.name + ' · ' + ({ rain: '비', clear: '맑음', heat: '더위' }[weather]) + ' · ' + PL.WIND[board.field.wind] + '　' + goal + '</small>';
        refreshPloys();
        var counts = board.counts(), key = JSON.stringify(counts);
        if (lastCounts === key) return;
        lastCounts = key;
        buffs.innerHTML = Object.keys(B.groups).map(function (g) {
          var info = B.groups[g], count = counts[g], level = count >= K.thresholds[1] ? 2 : count >= K.thresholds[0] ? 1 : 0;
          return '<div class="lw-level-' + level + '" title="' + info[1] + ' · 3부대 ' + info[2] + ' · 6부대 ' + info[3] + '">' +
            '<strong>' + info[0] + ' ' + count + '</strong><span>' + (level ? info[level + 1] : info[1]) + '</span>' +
            '<i>' + (level === 2 ? '6+' : count + '/' + K.thresholds[level]) + '</i></div>';
        }).join('');
      }

      function pickCommander(row, u, role) {
        var select = U.el('select', 'lw-commander');
        select.setAttribute('aria-label', role);
        select.appendChild(new Option(role + ' 없음', ''));
        board.pool.forEach(function (m) {
          var mate = G.MATE[m.id], other = mine.find(function (v) { return v !== u && v.cmdr === m.id; });
          var skill = G.LANDWAR_SK.of(m.id);
          var note = other ? ' ↔ ' + (other.leader ? '부관' : ranks[other.line] + (other.lane + 1)) : '';
          var entry = new Option(mate.name + ' · ' + (u.leader ? '무력 ' + G.R.mateStats(m).st[2] : skill.name) + note, m.id);
          entry.title = skill.desc; select.appendChild(entry);
        });
        select.value = u.cmdr || '';
        select.onchange = function () { board.assign(u, select.value); form(); };
        row.appendChild(U.el('span', 'lw-role', role)); row.appendChild(select);
      }
      function skipButton() {
        if (!opt.skip) return;
        button(btns, '이 단계 건너뛰기', async function () {
          if (skipping || over) return;
          skipping = true;
          try { if (await opt.skip()) skipBattle(); } finally { skipping = false; }
        }, 'ghost');
      }
      function form() {
        if (phase !== 'form' || over) return;
        mine.concat(foes).forEach(function (u) {
          u.miniatures=!u.giant && u.look!=='beast';
          u.figures=u.miniatures?LFX.squad.miniatures:LFX.squad.small;
        });
        var units=mine.concat(foes);
        Squad.preload(units); PF.want();
        // 지역 그림과 부대 그림이 있으면 옛 시트까지 풀지 않는다. 짐승과 특수 조우는 원래 시트를 쓴다.
        if(useSpr)units.forEach(function(u){
          if(Squad.cell(u)!=null)return;
          var sp=sprOf(u);
          if(sp&&sp.party)SPR.partyReady(sp.party);
          else if(sp&&sp.id)SPR.preload(sp.id);
        });
        place(); makeRanks(); refresh();
        btns.replaceChildren(); editor.replaceChildren();
        var adm = mine[mine.length - 1], count = mine.length - 1;
        var bar = U.el('div', 'lw-types'), note = U.el('div', 'lw-note');
        editor.append(bar, note);
        if (!sel.leader) {
          bar.appendChild(U.el('b', '', ranks[sel.line] + ' ' + (sel.lane + 1)));
          ['inf', 'gun', 'cav', 'art', 'drg'].forEach(function (type) {
            var info = B.groups[type === 'drg' ? 'gun' : type], ok = board.allowed(sel, type);
            var why = type === 'art' ? '짐 운송 수단과 배의 포 4문 필요' : type === 'drg' ? '부대 인원만큼 말이나 낙타 필요' : '부대 인원만큼 탈것 필요';
            var txt = unitName({ type: type, up: upgraded(type), ride: mi.name });
            var btn = button(bar, txt, function () { board.change(sel, type); form(); }, sel.type === type ? 'navy on' : '',
              ok ? info.slice(1).join(' → ') : why, !ok);
            btn.dataset.type = type; btn.setAttribute('aria-pressed', String(sel.type === type));
          });
          pickCommander(bar, sel, '부대장');
          var skill = sel.skill;
          note.textContent = skill ? skill.name + ' · 사기 ' + skill.cost + '　' + skill.desc : '부대장이 없어도 싸울 수 있습니다. 부대장을 두면 기력이 찰 때마다 특기를 씁니다.';
          if (board.callsRelief(sel)) note.textContent+='　촉 장수의 첫 일반 공격 뒤 조운이 전투당 한 번 돕습니다.';
        } else {
          var st = board.admiral();
          bar.appendChild(U.el('b', '', unitName(adm) + '　' + U.esc(s.player.name)));
          bar.appendChild(U.el('span', '', '체력 ' + st[0] + '　지력 ' + st[1] + '　무력 ' + st[2] + '　매력 ' + st[3]));
          note.textContent = '제독과 부관의 능력마다 높은 쪽의 두 배를 씁니다.　'+adm.skill.name+' · 사기 '+adm.skill.cost+'　'+adm.skill.desc;
        }
        pickCommander(bar, adm, '부관');
        function resize(n) { board.regroup(n); sel = mine[0]; form(); }
        button(btns, '−', function () { resize(count - 1); }, '', '부대 줄이기', count <= 1);
        btns.appendChild(U.el('b', '', count ? count + '부대' : '제독대만'));
        button(btns, '＋', function () { resize(count + 1); }, '', '부대 늘리기', count >= board.maxUnits);
        button(btns, '부대장 자동', function () { board.autoCmdr(); form(); }, '', '부관을 제외하고 병종과 지형에 맞는 솜씨와 특성이 있는 동료부터 배치합니다.');
        if (board.hasFormation) button(btns, '이전 편성', function () {
          board.restore(); sel = mine[0]; form();
        }, 'lw-restore', '지난 전투의 병종·자리·부대장·부관으로 되돌립니다.');
        btns.appendChild(U.el('span', 'lw-hint', '일반 부대 최소 ' + K.minTroops + '명 · 끌어서 자리 교환'));
        if (opt.flee !== false) {
          if (!parleyTried && e.kind === 'native' && board.pool.some(function (m) { return m.id === 'marina'; })) {
            button(btns, '말로 달랜다', function () {
              parleyTried = true;
              if (U.chance(K.parley + sk('speech') * K.speech)) end('truce');
              else { form(); noteMessage('말이 통하지 않았다.'); }
            });
          }
          button(btns, '피한다', function () {
            if (U.chance(K.flee + (mi.ride ? K.mountedFlee : 0) - (e.kind === 'beast' ? K.beastFlee : 0))) end('flee');
            else start(true);
          }, 'ghost');
        }
        skipButton();
        button(btns, '전투 개시', function () { start(false); }, 'red lw-go');
      }
      function noteMessage(text) { editor.querySelector('.lw-note').textContent = text; }
      function point(ev) {
        var box = cv.getBoundingClientRect(), x = (ev.clientX - box.left) * W / box.width, y = (ev.clientY - box.top) * H / box.height;
        var line = LX.findIndex(function (cx) { return Math.abs(cx - x) <= grid.width / 2; });
        var lane = LY.findIndex(function (cy) { return y >= cy - grid.above && y <= cy - grid.above + grid.height; });
        return { x: x, y: y, pos: lane < 0 || line < 0 || (line === K.ranks && lane !== 1) ? -1 : line * K.ranks + lane };
      }
      function laneAt(ev) {
        var box = cv.getBoundingClientRect(), y = (ev.clientY - box.top) * H / box.height;
        if (!field) return LY.findIndex(function (cy) { return y >= cy - grid.above - 2 && y <= cy - grid.above + grid.height + 2; });
        var view = field.camera(); y = (y - H / 2) / view.zoom + H / 2;      // 화면 → 전장
        var best = -1, gap = grid.height * .62;
        [0, 1, 2].forEach(function (ln) { var d = Math.abs(y - (laneY(ln) + 12 - grid.height * .18)); if (d < gap) { gap = d; best = ln; } });
        return best;
      }
      cv.onpointerdown = function (ev) {
        if (plan) { if (ev.button === 0 && plan.sel) chooseLane(laneAt(ev)); return; }
        if (phase !== 'form' || ev.button !== 0 || drag || skipping) return;
        var p = point(ev), u = mine.find(function (v) { return B.slot(v) === p.pos; });
        if (!u && p.pos >= 0 && !sel.leader) { board.move(sel, p.pos); form(); return; }
        if (!u) return;
        ev.preventDefault(); cv.setPointerCapture(ev.pointerId);
        drag = { id: ev.pointerId, u: u, from: p, to: p.pos }; sel = u;
      };
      cv.onpointermove = function (ev) {
        if (plan) { laneHover = plan.sel ? laneAt(ev) : -1; cv.style.cursor = laneHover >= 0 ? 'pointer' : 'default'; return; }
        if (phase !== 'form') return;
        var p = point(ev); hover = p.pos;
        if (drag && !drag.u.leader && ev.pointerId === drag.id) {
          drag.to = p.pos; drag.x = p.x; drag.y = p.y;
          drag.moved = Math.hypot(p.x - drag.from.x, p.y - drag.from.y) > 5;
        }
        cv.style.cursor = drag ? 'grabbing' : hover >= 0 ? 'grab' : 'default';
      };
      cv.onpointerup = function (ev) {
        if (!drag || ev.pointerId !== drag.id) return;
        board.move(drag.u, point(ev).pos); drag = null; form();
      };
      cv.onlostpointercapture = cv.onpointercancel = function () { if (drag) { drag = null; form(); } };
      cv.onpointerleave = function () { hover = null; laneHover = -1; };
      async function start(enemyFirst) {
        if (running || skipping || over || drag) return;
        running = true; phase = 'fight'; sel = hover = null;
        if (!opt.fastEnd) marchField();
        refresh();
        if (G.Audio && !opt.fastEnd) { G.Audio.sfx('draw'); G.Audio.sfx('drums'); }
        battleCry();
        board.save(); editor.hidden = true; logEl.hidden = !!opt.fastEnd ? false : true;
        cv.style.cursor = 'default'; btns.replaceChildren();
        hintEl = U.el('span', 'lw-hint lw-say', usePloys ? '계략을 고르고 진격(Space)　·　금빛 부대장을 누르면 특기 발동' : '차례마다 사기 +3　·　금빛 부대장을 누르면 특기 발동');
        btns.appendChild(hintEl);
        if (usePloys) ployBar();
        var auto = button(btns, '', function () { board.autoSkills = !board.autoSkills; showAuto(); });
        function showAuto() {
          auto.textContent = board.autoSkills ? '특기 자동' : '특기 직접';
          auto.title = board.autoSkills ? '직접 선택으로 전환' : '특기 자동 사용으로 전환';
          auto.setAttribute('aria-pressed', String(board.autoSkills));
          auto.classList.toggle('navy', board.autoSkills);
        }
        showAuto();
        var autoP = button(btns, '', function () {
          autoPlan = !autoPlan; s.settings.landAuto = autoPlan; showAutoPlan();
          if (autoPlan && plan) { board.orderPloy(null); advancePlan(); }
        });
        function showAutoPlan() {
          autoP.textContent = autoPlan ? '계략 자동' : '계략 직접';
          autoP.title = autoPlan ? '차례마다 멈춰 직접 고르기로 전환' : '멈추지 않고 자동 지휘에 맡기기로 전환';
          autoP.setAttribute('aria-pressed', String(autoPlan));
          autoP.classList.toggle('navy', autoPlan); autoP.classList.add('lw-autoplan');
          if (usePloys) board.autoPloy = autoPlan ? 'smart' : null;
        }
        showAutoPlan(); autoP.hidden = !usePloys;
        grid.speed.forEach(function (v) {
          var btn = button(btns, v + '배', function () {
            speed = v; btns.querySelectorAll('.on').forEach(function (x) { x.classList.remove('on'); });
            btn.classList.add('on');
          }, speed === v ? 'on' : '');
        });
        skipButton();
        say(enemyFirst ? '피하지 못했다. 적이 먼저 공격한다.' : '전투 개시');
        while (live && !over) {
          hooks.enemyOnly = !!enemyFirst;
          // 쓸 수 있는 계략이 하나도 없는 차례는 멈추지 않는다
          if (!enemyFirst && usePloys && !autoPlan && board.ployOptions().some(function (o) { return o.ok; })) { await planPhase(); if (!live || over) return; }
          enemyFirst = false;
          var result = await board.round(hooks);
          if (!live || over) return;
          if (result) { if (result!=='lose' || board.mine[board.mine.length-1].n>0) await pause(grid.end); if (live && !over) end(result); return; }
          await pause(LFX.autoTurnGapMs / 1000);
        }
      }
      function end(res) {
        if (over || !live) return;
        over = true; running = false; sel = current = null; phase = 'end'; finalRes = res;
        if (plan) { var waiting = plan.done; plan = null; waiting(); }
        ploysEl.hidden = true; hintEl = null;
        if (field) mine.concat(foes).forEach(function (u) {
          u.tx=u.x;u.ty=u.y;u.rush=null;u.detached=false;u.part=0;u.hiddenUntil=0;
          u.troop.aim=u.troop.enemy=null;u.troop.attackers.length=0;
          if (res==='win' || res==='lose') u.launchT=0;
          u.troop.rank.forEach(function (p) { p.ox=p.sx-u.x;p.oy=p.sy-u.y; });
        });
        fxS=fxS.filter(function (v) {return v.kind!=='officer' && v.kind!=='cut';});
        var r = board.settle(res), sp = r.spoils;
        var resultName = { win: r.held ? '돌파 성공' : '승리', lose: '패배', flee: '후퇴', truce: '휴전' }[res];
        if (res === 'win' || res === 'lose' || res === 'flee') {
          (res === 'win' ? foes : mine).forEach(function (u) {
            u.defeated = res !== 'flee' && !r.held; u.retreat = !u.defeated; u.march = true;
            u.tx = u.side === 'me' ? -LFX.squad.retreatRange : W + LFX.squad.retreatRange;
          });
        }
        if (res === 'win') {
          mine.forEach(function (u) { u.cheer = true; });
          if (G.Audio) G.Audio.sfx('cheer');
        }
        refresh(); banner(resultName, 2);
        editor.hidden = true; logEl.hidden = false; logEl.classList.add('lw-report');
        var loot = [];
        if (sp.gold) loot.push('금화 ' + U.num(sp.gold) + '닢' + (sp.loot ? ' (약탈 ' + sp.loot + ' 포함)' : '') + (sp.merit ? ' (전공 포상 ' + U.num(sp.merit) + ' 포함)' : ''));
        var mr = r.merit, merit = !mr || opt.practice ? '' : '<div class="lw-merit">전공 <span>' + '★★★'.slice(0, mr.stars) + '<i>' + '★★★'.slice(mr.stars) + '</i></span>' +
          (mr.ploys ? '　계략 적중 ' + mr.ploys + '번' + (mr.kills ? ' · 계략으로 쓰러뜨린 적 ' + mr.kills + '명' : '') : '　계략 없이 이겼다') + '</div>';
        (sp.goods || []).forEach(function (x) {
          loot.push(G.GOOD[x.id].name + ' ' + x.q + '통' + (x.sold ? ' (짐칸 부족으로 ' + x.sold + '통 처분 · ' + sp.sale + '닢 포함)' : ''));
        });
        (sp.items || []).forEach(function (x) { loot.push(x.name + (x.kept ? '' : ' (소지품 가득)')); });
        if (sp.horses) loot.push('말 ' + sp.horses + '마리');
        if (sp.muskets) loot.push('화승총 ' + sp.muskets + '정');
        var after = res === 'truce' && opt.halt ? opt.halt.after || opt.halt.text : '';
        logEl.innerHTML = '<b>' + resultName + '</b>　' + (opt.practice ? '모의전' :
          '쓰러짐 ' + r.fallen + '명　복귀 ' + r.back + '명 (의학 ' + r.med + ')　사망 ' + r.dead + '명　남은 대원 ' + r.left + '명') +
          merit + (loot.length ? '<div>전리품　' + U.esc(loot.join(' · ')) + '</div>' : '') + (after ? '<div>' + U.esc(after) + '</div>' : '');
        btns.replaceChildren();
        function done() { finishBattle(r); }
        function confirm() { btns.replaceChildren(); button(btns, '확인', done, 'navy'); }
        if (sp.prisoners && !opt.fastEnd) {
          var ransom = Math.round(sp.prisoners * U.ri(K.ransom[0], K.ransom[1]) * (e.kind === 'native' ? K.prizes.nativeRansom : 1));
          btns.appendChild(U.el('b', '', '포로 ' + sp.prisoners + '명'));
          button(btns, '몸값을 받는다 · 금화 ' + U.num(ransom) + '닢', function () {
            s.player.gold += ransom; sp.ransom = ransom; G.Game.refreshHud(); confirm();
          });
          button(btns, '풀어 준다', function () {
            sp.freed = true; G.Fame.add('so', 2);
            if (e.kind === 'native' && regKey) (s.flags || (s.flags = {}))['lwFriend_' + regKey] = s.date.y;
            confirm();
          });
        } else confirm();
        if (opt.fastEnd) done();
      }
      var unkey = UI.pushKey(function (ev) {
        if (ev.target && ev.target.tagName === 'SELECT') return false;
        if (phase === 'form' && (G.Keys.is(ev, 'confirm') || G.Keys.is(ev, 'confirmAlt'))) {
          if (ev.target && ev.target.closest && ev.target.closest('button')) return false;
          start(false); return true;
        }
        if (plan) {   // 계략 고르기: 1~7 패 · ↑↓ 줄 · Space/Enter 진격 · Esc 취소
          var num = '1234567'.indexOf(ev.key);
          if (num >= 0) { choosePloy(PL.LIST[num].id); return true; }
          if (plan.sel && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) {
            var now = board.ploy.order ? board.ploy.order.lane : ev.key === 'ArrowDown' ? -1 : 3;
            for (var step = 0; step < 3; step++) { now = (now + (ev.key === 'ArrowDown' ? 1 : 2)) % 3; if (chooseLane(now)) break; }
            return true;
          }
          if (ev.key === 'Escape' && (plan.sel || board.ploy.order)) { board.orderPloy(null); plan.sel = null; refreshPloys(); return true; }
          if (ev.key === ' ' || G.Keys.is(ev, 'confirm') || G.Keys.is(ev, 'confirmAlt')) {
            if (ev.target && ev.target.closest && ev.target.closest('button') && ev.key !== ' ') return false;
            advancePlan(); return true;
          }
        }
        if (phase === 'form' && ev.key === 'Tab' && ev.target.tagName !== 'BUTTON') {
          sel = mine[(mine.indexOf(sel) + 1) % mine.length]; form(); return true;
        }
        return false;
      });
      win.result.then(function () { releaseField(); unkey(); });
      G.Games._landDebug = {
        board: board, landscape: landscape, mine: mine, foes: foes, draw: draw, tier: tierOf, sprite: sprOf,
        state: function () { return { phase: phase, turn: board.turn, sel: sel, weather: weather, feat: feat, zoom: wide }; },
        step: function () { place(); draw(); }, advance: advance, clock: function () { return motionClock; },
        camera: function () { return field && field.camera(); },
        fallen: function () { return fallen; }, position: position, scale: spriteScale, motion: actOf, weapon: weaponOf,
        pose: function (u, i) { return soldierPose(u, actOf(u), weaponMotion(weaponOf(u)), sprOf(u), i || 0, motionClock); },
        effects: function () { return fx; }, fires: function () { return fires; }, clouds: function () { return air; },
        strike: function (u, t) { return board.attack(u, t ? [t] : board.targets(u), 1, hooks); },
        close: skipBattle, start: function () { return start(false); },
        cries: function () { return cryLog.slice(); }, front: function () { return field; }, now: function () { return realClock; },
        plan: function () { return plan; }, choose: choosePloy, lane: chooseLane, go: advancePlan, show: ployShow, wind: function () { return board.field.wind; }
      };
      if (!opt.fastEnd && G.Audio && G.Audio.prepareEffects)
        G.Audio.prepareEffects(['landCry','landEffort','landBreath','landClash','landCannon','landVolley','landBlast','landFire','landRock']);
      form();
      resizeField();
      window.addEventListener('resize',resizeField);
      if(window.ResizeObserver){
        observer=new ResizeObserver(resizeField);
        observer.observe(cv);
      }
    });
  };
})(window.G = window.G || {});
