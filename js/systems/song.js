/* 이야기 모드 「바닷길 노래」 진행기 (G.SongStory) — 자료·대사: js/data/song.js  2026-11-19 사용자 요청
   ■ 하는 일
     · 타이틀 「이야기 — 바닷길 노래」 (G.SONG.release 이후에만 보인다 — 미리 보기: 주소 ?song=1 또는 localStorage pu_song_preview=1)
       → 고정된 제독(김소영 · 조선 · 18세 · 한산도)과 동료 둘(황규·박월담), 사또 임처사의 맹선 「물마루」로 시작한다.
       저장 상태에 s.song = { act, beats: {사건 id: 날 번호}, rep: [배운 노래], venues: {도시: 날}, … } 이 붙는다. 없으면 아무것도 바꾸지 않는다.
     · 사건(G.SONG.beats)은 도시에 들어설 때(js/scenes/city.js) · 바다의 하루 끝(js/scenes/sea.js) · 발견했을 때 · 공연 뒤에 조건을 보고 하나씩 일어난다.
       대사에서 '?'가 붙은 동료의 줄은 그 동료가 배에 없으면 건너뛴다 — 순서를 바꿔 와도 이야기가 이어진다.
     · 바닷길 공연(SS.concert): 어느 도시에서든 「이 도시에서 할 일」 판의 맨 위 「바닷길 공연」 — 고장에 맞는 축제 그림이 무대가 되고,
       소영의 노래와 월담(거문고)·규(타악·저음 현악)·처사(아쟁·기타·바이올린)의 반주가 Web Audio로 흐른다. 관객·사례·사교 명성·선원 피로·규율,
       그 고장에서 처음 공연하면 그 고장 노래를 배운다(수첩 「소영의 지도」). 목소리를 잃은 동안은 열 수 없다.
     · 조선 사람 제독(nation 'KR'): R.nationName·R.nativeLang·R.isHomeNation 을 감싸 조선·조선어로. 명나라 항구는 사또가 준 노인(路引)으로 든다.
     · song: true 가 붙은 발견물·후원자·동료는 이 모드가 아니면 나오지 않는다. */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var SS = {}, D = G.SONG;
  G.SongStory = SS;
  if (!D) return;

  function S() { return G.Game && G.Game.state; }
  function T() { var s = S(); return s && s.song ? s.song : null; }
  function today() { return U.dayIndex(S().date); }
  function inCity() { var s = S(); return G.Game.sceneName === 'city' && s && s.loc.mode === 'city'; }
  function curCity() { var s = S(); return s && s.loc.mode === 'city' ? G.CITY_DATA[s.loc.city] : null; }
  function aboard(id) { var s = S(); return !!(s && s.mates.some(function (m) { return m.id === id; })); }
  SS.active = function () { return !!T(); };

  /** 타이틀에 단추를 보일 때가 되었나 (G.SONG.release · 미리 보기) */
  SS.released = function () {
    try { if (/[?&]song=1\b/.test(location.search || '')) return true; } catch (e) { /* */ }
    try { if (window.localStorage && localStorage.getItem('pu_song_preview') === '1') return true; } catch (e) { /* */ }
    var t = Date.parse(D.release); return !isNaN(t) && Date.now() >= t;
  };

  // ================================================================ 자료 등록 (읽어 들일 때 한 번)
  function register() {
    if (G.DISCOVERIES && G.DISC) {
      (D.discs || []).forEach(function (o) {
        if (G.DISC[o.id]) return;
        var d = {}; for (var k in o) d[k] = o[k];
        d.song = true; d.needHint = true;
        if (G.discClueInstall) G.discClueInstall(d);
        d.idx = G.DISCOVERIES.length; G.DISCOVERIES.push(d); G.DISC[d.id] = d;
      });
    }
    if (G.SPONSORS && D.sponsorData && !G.SPONSOR[D.sponsorData.id]) { G.SPONSORS.push(D.sponsorData); G.SPONSOR[D.sponsorData.id] = D.sponsorData; }
  }
  register();

  // ================================================================ 말하는 사람
  var MATE_OF = { W: 'sy_woldam', H: 'sy_hwanggyu', I: 'sy_imcheosa', IM: 'sy_imcheosa', HK: 'sy_hook', ML: 'sy_malindi', GW: 'gyeonwoo', JN: 'jiknyeo', JI: 'jina' };
  function mateWho(id, name) {
    var d = G.MATE[id]; if (!d) return { name: name || id };
    return { name: name || d.name, rigId: 'mate:' + id, portrait: G.Scenes.mateSpec(id), half: G.Img.chain.mateHalf(id), lang: 3, special: true };
  }
  function me() { var p = S().player; return { name: p.name, rigId: 'player', portrait: p.portrait, half: G.Img.chain.heroHalf() }; }
  function npcFace(seed, role, style, g, file, half) {
    var A = G.Art, sp = { lang: 3, rigId: 'npc:' + seed };
    try {
      var spec = A.npcSpec(seed, role || 'native', style || 'kr', g || 'm'), base = A.portraitKeys ? A.portraitKeys(spec) || [] : [];
      var face = file ? (file.indexOf('portraits/') === 0 ? file : 'portraits/' + (file.indexOf('/') >= 0 ? file : 'npc/' + file)) : null;
      sp.portrait = A.withImg(spec, (face ? [face] : []).concat(base));
      sp.half = (half ? [half] : face ? [face + '_half'] : []).concat(G.Img.chain.halfOf ? G.Img.chain.halfOf(base) : []);
    } catch (e) { /* 그림이 없어도 말은 한다 */ }
    return sp;
  }
  function who(k) {
    try {
      if (k === 'P') return me();
      if (k === 'N' || !k) return {};
      if (k === 'D') { var f = G.Story && G.Story.father ? G.Story.father() : npcFace('story_father', 'scholar', 'kr', 'm', 'story_father'); f.name = '도현 아저씨'; return f; }
      if (k === 'M') { var m = npcFace('song_mateus', 'captain', 'ib', 'm', 'portraits/player/navigator_white', 'characters/player_half_navigator_white'); m.name = '마테우스'; return m; }
      if (k === 'J') return mateWho('giacomo', '자코모');
      // 탈은 해당 대목의 배역으로만 고른다. 같은 인물의 대화 상대와 무릎상에도 적용한다.
      if (k === 'I' || k === 'IM') {
        var masked = k === 'IM', joined = aboard('sy_imcheosa'), t = T();
        var o = masked && G.Img.has('portraits/mates/sy_imcheosa_mask')
          ? npcFace('song_mask', 'soldier', 'kr', 'm', 'portraits/mates/sy_imcheosa_mask')
          : mateWho('sy_imcheosa');
        o.name = masked && !joined ? '하회탈의 악사' : joined || (t && t.beats && t.beats.a2_report != null) ? '임처사' : '사또 임처사';
        return o;
      }
      if (MATE_OF[k]) {
        if (k === 'JI' && !aboard('jina') && G.Hist) return G.Hist.speaker('wm_jina');
        return mateWho(MATE_OF[k]);
      }
      if (k === 'MA') return G.Hist ? G.Hist.speaker('wm_ma') : { name: '마대인' };
      if (k === 'DA') return G.MATE.d_artagnan ? mateWho('d_artagnan') : { name: '달타냥' };
      if (k === 'AB') return G.MATE.ali_baba ? mateWho('ali_baba') : { name: '알리바바' };
      var n = (D.npcs || {})[k];
      if (n) {
        // 전용 그림 images/portraits/npc/song_<키>(_half) 가 생기면 그것이 먼저 (없으면 n[4] 빌린 그림 → 코드 그림)
        var own = 'portraits/npc/song_' + k, has = G.Img && G.Img.has && G.Img.has(own);
        if (!n[1] && !has) return { name: n[0] };
        var sp = npcFace('song_' + k, n[1] || 'native', n[2] || 'kr', n[3] || 'f', has ? own : n[4]); sp.name = n[0]; return sp;
      }
    } catch (e) { console.error(e); }
    return { name: k };
  }
  SS.who = who;
  function repNames(translated) {
    var t = T();
    return ((t && t.rep) || []).map(function (k) {
      var r = D.concert.regions[k];
      return r ? '「' + (translated ? G.I18N.tx(r.song) : r.song) + '」' : '';
    }).filter(Boolean);
  }
  function chineseSongPack() {
    var I = G.I18N;
    return I && (I.lang === 'zh-Hans' || I.lang === 'zh-Hant') && I.packs[I.lang];
  }
  function fmt(t) {
    var s = S(), p = s.player, c = curCity();
    var pack = chineseSongPack(), city = c ? c.name : '항구', ship = (s.fleet.ships[0] || {}).name || D.ship, name = p.given || p.name;
    if (pack) {
      var tx = G.I18N.tx, localRep = repNames(true);
      var vars = { name: tx(name), city: tx(city), ship: tx(ship), rep: localRep.length ? localRep.join('、') + '。' : '' };
      t = String(t).split('\f').map(function (part) {
        return !/\{(?:leg|arm)\|/.test(part) && pack.text[G.I18N.norm(part)] != null ? G.T(part, vars) : part;
      }).join('\f');
    }
    if (String(t).indexOf('{leg|') >= 0) t = G.StoryText.format(t, {
      leg: aboard('gyeonwoo') ? G.MATE.gyeonwoo.name : aboard('sy_woldam') ? G.MATE.sy_woldam.name : G.T('선원 하나'),
      arm: aboard('sy_hwanggyu') ? G.MATE.sy_hwanggyu.name : G.T('다른 선원')
    });
    var rep = repNames();
    return String(t).replace(/\{name\}/g, name).replace(/\{city\}/g, city)
      .replace(/\{ship\}/g, ship)
      .replace(/\{rep\}/g, rep.length ? rep.join(', ') + '.' : '');
  }
  /* 대화 장면: 소영이 말할 때도 지금 마주한 사람과 둘이 선다 (G.Story 와 같은 규칙) */
  function speakerOf(l) { return Array.isArray(l) ? String(l[0]).replace(/^\?/, '') : l && l.ask ? (l.by || 'P') : null; }
  function partnerKey(lines, i) {
    var j, k;
    for (j = i - 1; j >= 0; j--) { k = speakerOf(lines[j]); if (!k || k === 'N') break; if (k !== 'P' && k !== 'Y') return k; }
    for (j = i + 1; j < lines.length; j++) { k = speakerOf(lines[j]); if (!k || k === 'N') break; if (k !== 'P' && k !== 'Y') return k; }
    return null;
  }
  function facing(k, lines, i) {
    var sp = who(k);
    if (k !== 'P') return sp;
    var pk = partnerKey(lines, i), pt = pk ? who(pk) : null;
    if (pt && pt.portrait) { sp.layout = 'duo'; sp.side = 'left'; sp.choiceSide = 'left'; sp.partner = pt; sp.emotion = 'neutral'; }
    return sp;
  }
  /** 고백을 들었는지와 동료가 배에 있는지에 따라 대사를 고른다. */
  function keep(l) {
    if (!Array.isArray(l)) return true;
    var c = l[2];
    if (c && ((c.done && !done(c.done)) || (c.not && done(c.not)))) return false;
    var k = String(l[0]); if (k.charAt(0) !== '?') return true;
    var id = MATE_OF[k.slice(1)]; return !id || aboard(id);
  }
  /** 시험·빨리 넘기기: 기다리는 연출(카드·노랫가락)을 건너뛴다 */
  function quick() { return !!(G.FX && G.FX.song && (G.FX.song.noWait || G.FX.song.fast)); }
  function sleep(ms) { return quick() ? Promise.resolve() : new Promise(function (r) { setTimeout(r, ms); }); }
  /** 대사 사이의 연출 줄: 제목 카드, 이벤트 샷, 노랫가락(sing), 음원(recording), 알림, 물품과 동료. */
  async function direct(ln, ctx) {
    if (ln.card) await SS.card(ln.card, ln.sub);
    if (ln.shot) await SS.shot(ln.shot, ctx);
    if (ln.shotEnd) await SS.shotEnd();
    if (ln.sing) await SS.hum(ln.sing, ln.solo);
    if (ln.recording) await SS.recordedScene(ln.recording);
    if (ln.toast) UI.toast(ln.toast[0], ln.toast[1] || 'scroll', 4200);
    if (ln.give) proGive();
    if (ln.join) proJoin(ln.join);
  }
  function isLine(l) { return Array.isArray(l) || !!(l && l.ask); }
  async function play(lines, ctx) {
    lines = (lines || []).filter(keep).map(function (l) { return Array.isArray(l) ? [String(l[0]).replace(/^\?/, ''), l[1], l[2]] : l; });
    var talk = lines.filter(isLine);     // 마주 선 사람을 찾을 때는 연출 줄을 빼고 본다
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i], ti = talk.indexOf(ln);
      if (ctx && ctx.onLine) { try { await ctx.onLine(lines, i); } catch (e) { console.error(e); } }
      if (Array.isArray(ln)) await UI.say(fmt(ln[1]), facing(ln[0], talk, ti));
      else if (ln && ln.ask) {
        var v = await UI.ask(fmt(ln.ask), ln.opts.map(function (o, k) { return { label: o[0], value: k }; }), facing(ln.by || 'P', talk, ti));
        var o = ln.opts[v == null ? 0 : v];
        if (Array.isArray(o[1])) await play(o[1]);
      }
      else if (ln) { try { await direct(ln, ctx); } catch (e) { console.error(e); } }
    }
  }
  SS.play = play;

  // ================================================================ 이벤트 샷 — 대화하는 동안 화면 위쪽 액자에 그 장면이 떠 있다 (2026-11-24)
  //   · 그린 원화가 있으면 그것을 (images/song/cuts/<이름>)
  //   · 없으면 그 자리의 그림(건물 안·거리·선실·발견물) + 그 장면 사람들의 무릎상 + 빛으로 꾸린다 (js/art/eventshot.js G.EventShot.compose)
  //   · 예전에는 원화를 따로 창으로 한 번 보여 주고 닫은 뒤 거리 배경 앞에서 대화했다 — 그림과 대화가 따로 놀았다.
  var CUTS = {
    prologue: ['song/cuts/prologue', '한산도, 1474년', '폭풍이 지나간 아침, 갯바위 아래의 낯선 사내.'],
    imcheosa_unmask: ['song/cuts/imcheosa_unmask', '선창 — 밥풀 두 톨', '하회탈을 벗은 임처사의 볼에 밥풀 두 톨이 붙어 있었다.'],
    qufu: ['song/cuts/qufu', '곡부 — 공부자의 사당', '이름이 지워지는 것을 두려워하는 사람들.'],
    longmen: ['song/cuts/longmen', '용문 — 십만 부처의 절벽', '노래를 하면 절벽이 한 박자 늦게 따라 부른다.'],
    todaiji: ['song/cuts/todaiji', '나라 — 도다이지', '사람 수로 세는 부처.'],
    lisbon: ['song/cuts/lisbon', '리스본 — 삐뚤어진 실밥', '처음 보는 얼굴인데, 오래 기다린 사람.'],
    atlantis: ['song/cuts/atlantis', '아틀란티스 — 마지막 소절', '끝맺지 못한 노래가 끝까지 갔다.'],
    malindi: ['song/cuts/malindi', '말린디 — 선창의 밀항자', '포도주 통 사이에서 우아한 손님을 만났다.'],
    hook: ['song/cuts/hook', '후크 — 해적섬을 되찾다', '폭풍 속에서 선장과 소리꾼이 함께 사람들을 구한다.'],
    jina: ['song/cuts/jina', '지나 — 장부 밖으로', '장부 너머의 세상을 보러 배에 오른다.'],
    gyeonwoo: ['song/cuts/gyeonwoo', '견우 — 항주의 오해', '두 동강 난 탁자 사이로 물음표투성이 지도가 펼쳐진다.'],
    jiknyeo: ['song/cuts/jiknyeo', '직녀 — 사카이의 바늘땀', '오해를 푼 뒤, 찢어진 돛을 함께 꿰맨다.'],
    tarzan: ['song/cuts/tarzan', '타잔 — 숲에서 내민 손', '작은 선물 하나가 낯선 이들의 거리를 좁힌다.'],
    rochefort: ['song/cuts/rochefort', '로슈포르 — 검은 망토와 암호 악보', '노래 속에 숨긴 암호를 읽는다.'],
    hook_piano: ['song/cuts/hook_piano', '후크 — 갈고리 선장의 밤 연주', '달빛 드는 선실, 건반 위로 흐르는 선장의 또 다른 가락.']
  };
  var curShot = null, curShotKey = '';
  function shotBg(o, c) {
    var K = G.Img.chain; c = c || curCity() || G.CITY_DATA[S().player.home];
    if (Array.isArray(o.bg)) return o.bg;
    if (o.place && c) return K.interior(o.place, c);
    if (!c) return [];
    if (o.bg === 'night') return K.city(c, 'night').concat(K.bg(c));
    return K.bg(c);
  }
  function castOf(list) {
    return (list || []).map(function (x) {
      var k = Array.isArray(x) ? x[0] : x, sp = who(k);
      return { half: (sp && sp.half) || [], x: Array.isArray(x) && x[1] != null ? x[1] : null, lead: !!(Array.isArray(x) && x[2]) };
    }).filter(function (x) { return G.Img.pick(x.half); });
  }
  /** 이벤트 샷을 띄운다. spec: 원화 이름(문자열) 또는 { title, img?, place|bg, cast, light }. 같은 그림이 이미 떠 있으면 그대로 둔다 */
  SS.shot = async function (spec, ctx) {
    if (!G.FamEv || !G.FamEv.showPic || !G.Img) return false;
    if (typeof spec === 'string') { var c0 = CUTS[spec]; if (!c0) return false; spec = { img: c0[0], title: c0[1] }; }
    var painted = spec.img && G.Img.has(spec.img) ? spec.img : null;
    var cast = painted ? [] : castOf(spec.cast), bg = painted ? [] : shotBg(spec, ctx && ctx.city);
    var key = painted || [G.Img.pick(bg) || '-', spec.light || '', spec.title || ''].concat(cast.map(function (x) { return G.Img.pick(x.half) + '@' + x.x + (x.lead ? '!' : ''); })).join('|');
    if (curShot && key === curShotKey) return true;
    if (!painted && !G.Img.pick(bg) && !cast.length) return false;      // 꾸릴 그림이 하나도 없다 — 대사만
    var hd = null;
    try {
      if (painted) hd = G.FamEv.showPic({ img: painted, title: spec.title, noStand: true,
        aboveDialog: spec.aboveDialog, objectFit: spec.aboveDialog ? 'contain' : undefined });
      else if (G.EventShot && G.EventShot.compose) {
        // 자리를 정하지 않은 사람은 고르게 벌려 세운다. 주인공이 없으면 가운데 사람
        var free = cast.filter(function (x) { return x.x == null; }), n = cast.length;
        cast.forEach(function (x, i) { if (x.x == null) x.x = n === 1 ? 0.56 : 0.3 + 0.53 * i / (n - 1); });
        if (n && !cast.some(function (x) { return x.lead; })) cast[n > 2 ? 1 : n - 1].lead = true;
        void free;
        var cv = await G.EventShot.compose({ bg: bg, cast: cast, light: spec.light || 'day', sparkle: false, bgY: spec.bgY });
        hd = G.FamEv.showPic({ canvas: cv, title: spec.title, noStand: true });
      }
    } catch (e) { console.error(e); }
    if (!hd || !hd.box) return false;
    hd.box.classList.add('song-shot');
    if (painted && spec.aboveDialog) hd.box.classList.add('song-insert');
    curShot = hd; curShotKey = key; SS._shots = (SS._shots || 0) + 1; SS._lastShot = { key: key, title: spec.title || '', painted: !!painted, cast: cast.length };
    if (hd.ready && !quick()) { try { await hd.ready; } catch (e) { /* */ } }
    return true;
  };
  SS.shotEnd = function () { var h = curShot; curShot = null; curShotKey = ''; return h ? h.stop() : Promise.resolve(); };
  SS.shotOn = function () { return !!curShot; };
  /** 원화를 큰 창으로 따로 본다 (수첩의 「특별 원화」) */
  SS.cut = function (id) {
    var c = CUTS[id], key = c && c[0];
    if (!c || !G.Img || !G.Img.has(key)) return Promise.resolve(false);
    var html = '<div class="story-cut-stage"><img class="story-cut-image" src="' + U.esc(G.Img.src(key)) + '" alt="' + U.esc(c[1]) + '">' +
      '<div class="story-cut-caption">' + U.esc(c[2]) + '</div></div>';
    var win = UI.window({ title: c[1], icon: 'scroll', width: 1180, parch: false, html: html, clickAny: true, buttons: [{ label: '이야기를 잇는다', value: true, cls: 'navy' }] });
    if (win.el && win.el.classList) win.el.classList.add('story-cut-win');
    return win.result;
  };
  SS.cutKeys = function () { return Object.keys(CUTS).map(function (id) { return CUTS[id][0]; }); };

  /** 제목 카드 — 때와 곳이 바뀔 때 화면을 잠깐 덮는다 (누르거나 Enter로 넘김) */
  SS.card = function (text, sub) {
    SS._cards = (SS._cards || 0) + 1;
    var root = document.getElementById('ui'); if (!root || quick()) return Promise.resolve();
    css();
    return new Promise(function (res) {
      var el = document.createElement('div'); el.className = 'song-card';
      el.innerHTML = '<div class="song-card-in"><i></i><b>' + U.esc(text) + '</b>' + (sub ? '<span>' + U.esc(sub) + '</span>' : '') + '<i></i></div>';
      root.appendChild(el);
      var done = false, t1 = null;
      function end() {
        if (done) return; done = true; clearTimeout(t1); window.removeEventListener('keydown', key, true);
        el.classList.remove('on'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); res(); }, 420);
      }
      function key(e) { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(); } }
      requestAnimationFrame(function () { el.classList.add('on'); });
      setTimeout(function () { el.onclick = end; window.addEventListener('keydown', key, true); }, 350);   // 앞 대사를 넘기던 손이 카드까지 넘기지 않게
      t1 = setTimeout(end, 2400);
    });
  };
  /** 대화 사이에 흐르는 노랫가락 (공연이 아닌 자리 — 주막의 밤·옛 기억). 다음 대사로 넘어가도 끝까지 흐르고 저절로 잦아든다 */
  var humStop = null;
  SS.hum = async function (sec, solo) {
    SS.humEnd();
    if (quick()) return;
    var ids = solo ? [] : band().map(function (x) { return x.id; }).filter(function (id) { return id === 'sy_hwanggyu'; });
    var AU = G.Audio, prev = AU && AU.want;
    try { if (AU && AU.stop) AU.stop(); } catch (e) { /* */ }
    var stopM = SS.music({ region: 'kr', seed: 7, sec: sec, voice: true, players: ids, soft: true });
    var stop = function () { stopM(); try { if (AU && prev && AU.music && !AU.want) AU.music(prev, true); } catch (e) { /* */ } };
    humStop = stop;
    setTimeout(function () { if (humStop === stop) SS.humEnd(); }, (sec + 1.5) * 1000);
    await sleep(900);
  };
  SS.humEnd = function () { if (humStop) { try { humStop(); } catch (e) { /* */ } humStop = null; } };

  function recording(id) { return G.SONG_RECORDINGS && G.SONG_RECORDINGS[id]; }
  /** 음원이 아직 없는 곡을 부를 때 대신 틀 소영의 음원 하나 — G.SONG_RECORDINGS 가운데 무작위(바로 앞에 튼 것은 피한다).
      곡 이름은 그대로 남긴다: 그 곡의 음원이 생기면 js/data/song.js concert.regions[…].recording 만 채우면 된다. */
  var lastStandIn = null;
  function standInRecording() {
    var ids = Object.keys(G.SONG_RECORDINGS || {});
    if (ids.length > 1 && lastStandIn) ids = ids.filter(function (id) { return id !== lastStandIn; });
    return ids.length ? (lastStandIn = ids[Math.floor(Math.random() * ids.length)]) : null;
  }
  function lyricsPanel(track) {
    return '<details class="song-recording-lyrics"><summary>가사 보기</summary><div>' +
      track.lyrics.map(function (verse) {
        var lines = verse.split('\n');
        if (G.SingAlong) lines = lines.map(G.SingAlong.lyricText);
        return '<p>' + lines.map(U.esc).join('<br>') + '</p>';
      }).join('') + '</div></details>';
  }
  /** 음원 한 곡을 틀고 끝·오류·건너뛰기 때 브라우저 재생을 모두 정리한다. */
  function playRecording(id, end, fail) {
    var audio = G.Audio && G.Audio.trackAudio('song-' + id);
    if (!audio) return null;
    var stopped = false, timer = setTimeout(failed, 12000);
    function playing() { clearTimeout(timer); }
    function stop() {
      if (stopped) return;
      stopped = true; clearTimeout(timer);
      audio.removeEventListener('playing', playing);
      audio.removeEventListener('ended', ended);
      audio.removeEventListener('error', failed);
      audio.pause(); audio.removeAttribute('src'); audio.load();
    }
    function ended() { if (!stopped) { stop(); end(); } }
    function failed() { if (!stopped) { stop(); fail(); } }
    audio.addEventListener('playing', playing);
    audio.addEventListener('ended', ended);
    audio.addEventListener('error', failed);
    try {
      var started = audio.play();
      if (started) started.catch(failed);
    } catch (e) { Promise.resolve().then(failed); }
    return { audio: audio, stop: stop };
  }
  SS.recordedScene = async function (id) {
    var track = recording(id); if (!track || quick()) return;
    SS.humEnd();
    var AU = G.Audio, prev = AU && AU.want;
    if (AU && AU.stop) AU.stop();
    css();
    // 투명한 입력 층에 기존 사건 그림과 자막을 함께 놓는다. 재생 중 거리 조작은 잠시 막는다.
    var layer = U.el('div', 'song-recording-layer'), captions = U.el('div', 'song-event-captions');
    var host = U.el('div', 'song-event-lines'), skip = U.el('button', 'song-event-skip');
    skip.type = 'button'; skip.textContent = G.T('노래 건너뛰기');
    var shot = curShot && !curShot.stopped && curShot.box, parent = shot && shot.parentNode;
    var next = shot && shot.nextSibling, focus = document.activeElement;
    if (parent) {
      layer.style.setProperty('--shot-top', shot.offsetTop + 'px');
      layer.style.setProperty('--shot-width', shot.offsetWidth + 'px');
      layer.appendChild(shot);
    }
    captions.appendChild(host); captions.appendChild(skip); layer.appendChild(captions);
    UI.modalRoot().appendChild(layer);
    var finish, finished = new Promise(function (resolve) { finish = resolve; });
    skip.onclick = function () { finish(); }; skip.focus({ preventScroll: true });
    var unkey = UI.pushKey(function (e) {
      if (G.Keys.is(e, 'cancel') || ((G.Keys.is(e, 'confirm') || G.Keys.is(e, 'confirmAlt')) && !host.contains(e.target))) {
        if (!e.repeat) finish();
        return true;
      }
      if (e.key === 'Tab') {
        var summary = host.querySelector('summary');
        (summary && document.activeElement === skip ? summary : skip).focus();
        return true;
      }
      return false;
    });
    var media, sing;
    function failed() {
      if (sing) { sing.dispose(); sing = null; }
      host.innerHTML = '<div role="status">' + U.esc(G.T('노래를 재생하지 못했습니다. 가사를 본 뒤 이야기를 이어갈 수 있습니다.')) + '</div>' + lyricsPanel(track);
      host.querySelector('details').open = true;
      skip.textContent = G.T('이야기를 이어간다');
    }
    try {
      sing = G.SingAlong && G.SingAlong.mount(host, track, { compact: true });
      media = playRecording(id, finish, failed);
      if (!media) failed();
      else if (sing) sing.bind(media.audio);
      await finished;
    } finally {
      unkey();
      if (sing) sing.dispose();
      if (media) media.stop();
      if (parent && shot.parentNode === layer) parent.insertBefore(shot, next && next.parentNode === parent ? next : null);
      layer.remove();
      if (focus && focus.isConnected) focus.focus({ preventScroll: true });
      if (AU && prev && AU.music && !AU.want) AU.music(prev, true);
    }
  };

  // ================================================================ 시작
  SS.begin = async function (skip) {   // skip: 이야기 고르기 지도에서 이미 골랐다
    await G.State.ready;
    var html = '<div style="font-size:18px;line-height:1.7"><b>1480년, 조선 한산도.</b> 여섯 해 전 폭풍이 지나간 아침, 열두 살 소녀가 갯바위 아래에서 낯선 사내를 건졌다. 사내는 세상 이야기와 물음표투성이 지도, 그리고 끝맺지 못한 노래 한 곡을 남기고 사라졌다.<br>' +
      '열여덟이 된 소리꾼 <b>' + U.esc(D.name) + '</b>는 재담꾼 <b>황규</b>, 낙방 선비 <b>박월담</b>과 함께 그가 들려준 세상을 직접 만나러 떠난다.' +
      '<div class="sep"></div><div class="muted" style="font-size:15px">제독·동료·첫 목적지가 정해진 채 시작합니다. 그 뒤로는 보통 항해와 같이 자유롭게 — 지도와 다음 갈 곳은 수첩 「소영의 지도」에서 봅니다.<br>' +
      '어느 도시에서든 「바닷길 공연」을 열면 그 도시가 공연장이 됩니다. 「아버지의 사진」과 같은 세상의 다른 이야기입니다.</div></div>';
    var v = skip ? 'go' : await UI.window({ title: '이야기 — ' + D.title, icon: 'scroll', width: 700, html: html,
      buttons: [{ label: '그만둔다', value: null }, { label: '이야기를 시작한다', value: 'go', cls: 'navy' }] }).result;
    if (v !== 'go') return;
    await G.Game.ensureGeo();
    SS.start();
    await UI.fade(function () { G.Game.go('city', { cityId: D.home, song: true }); });
  };
  /** 고정된 제독·동료로 새 상태를 만든다 (시험에서도 쓴다) */
  SS.start = function () {
    var sk = {}; G.SKILLS.forEach(function (x) { sk[x.id] = 0; });
    sk.music = 3; sk.speech = 2; sk.hist = 1; sk.art = 1;
    var lg = G.LANGS.map(function () { return 0; }); lg[14] = 3; lg[7] = 1; lg[13] = 1;
    var s = G.State.newGame({ name: D.name, given: D.given, surname: D.surname, nation: 'KR', job: 'digger', age: 18, birth: { m: 7, d: 7 },
      st: { str: 58, int: 64, mar: 46, cha: 90 }, sk: sk, lg: lg, diff: 'normal', gold: D.gold, ships: [D.shipType] });
    var p = s.player, home = G.CITY_DATA[D.home];
    p.g = D.g; p.home = D.home;
    s.loc = { mode: 'city', city: D.home, lon: home.lon, lat: home.lat, heading: Math.PI };
    s.visited = s.visited || {}; s.visited[D.home] = 1;     // 이야기를 시작한 고향 — 돌아와서 「처음으로 입항」이라 하지 않게
    s.fleet.ships[0].name = D.ship;
    try {
      var A = G.Art;
      p.portrait = A.withImg(A.portraitSpec({ seed: 'song_soyoung', culture: 'ea', g: 'f', age: 'young', cloth: '#3a3f55', beard: 0 }), ['portraits/player/' + D.look]);
      p.look = D.look;
    } catch (e) { console.error(e); }
    s.mates = [];
    (D.start.mates || []).forEach(function (id) { s.mates.push({ id: id, role: (D.roles || {})[id] || 'none', joined: 0, loyal: 90, ev: 1, from: D.home }); });
    // 아는 곳: 조선·명·일본의 항구 (이베리아는 아직 모른다)
    s.known = G.CITY_DATA.filter(function (c) { return (c.region === 6 || c.region === 9) && (c.port || c.lang === 14); }).map(function (c) { return c.id; });
    if (s.known.indexOf(D.home) < 0) s.known.push(D.home);
    if (G.State.chartInit) G.State.chartInit(s);
    [[128.5, 35, 7], [123, 31, 7], [134, 34, 6], [119, 25, 5]].forEach(function (r) { G.State.revealChart(r[0], r[1], r[2]); });
    s.log = (s.log || []).filter(function (l) { return !/모험의 첫걸음/.test(typeof l === 'string' ? l : (l && (l.t || l.text)) || ''); });
    p.items.push({ id: 'sy_map', kind: 'keepsake', name: '도현의 지도', desc: '여섯 해 전 갯바위에서 건진 사내가 그려 준 세상. 물음표와 「가게 되면 내 대신 보고 와 줘」라는 글씨가 군데군데. 이제 소영의 글씨가 하나씩 늘어 간다.', tale: true, song: true });
    s.song = { act: 1, beats: {}, rep: [], venues: {}, concerts: 0, crowd: 0, marks: {}, flags: {}, started: U.dateNum(s.date), startDay: U.dayIndex(s.date) };
    G.Game.state = s;
    G.State.log('도현 아저씨의 지도 한 장을 들고 ' + D.name + U.jx(D.name, '이/가') + ' 한산도에서 바다에 길을 내러 나섰다.');
    if (G.RegionFolk) G.RegionFolk.fillStart();
    return s;
  };

  /** 프롤로그 — 한산도를 걸으며 한 장면씩 (G.SONG.prologue.stages · 2026-11-24)
     ① 거리(1474년의 갯바위 → 1480년) → ② 자택(지도·끝맺지 못한 노래) → ③ 항구(황규·월담) → ④ 술집(주막의 밤) → ⑤ 한산 관아(사또·계약·노인) → ⑥ 항구(물마루호)
     저장 상태 s.song.pro = 끝낸 장면 수. 장면은 그 건물에 들어설 때(js/scenes/city.js C.visit → SS.enter) 일어나고, 끝나면 「다음 갈 곳」을 알린다.
     ⑥을 마치면 s.song.prologue = 1 — 그 전에는 출항·성문·바닷길 공연·다른 사건이 열리지 않는다. */
  function stages() { return (D.prologue && D.prologue.stages) || []; }
  SS.stage = function () { var t = T(); return t && !t.prologue ? stages()[t.pro || 0] || null : null; };
  function proGive() {
    var t = T(); if (!t || t.pass) return;
    t.pass = 1;
    SS.contract(D.first);
    SS.hint('sy_longmen');
    if (G.Game.refreshHud) G.Game.refreshHud();
  }
  function proJoin(id) {
    var s = S(); if (!G.MATE[id] || aboard(id)) return;
    s.mates.push({ id: id, role: (D.roles || {})[id] || 'none', joined: U.dateNum(s.date), loyal: 90, ev: 1, from: D.home });
    if (G.CrewAuto && G.CrewAuto.refresh) { try { G.CrewAuto.refresh(); } catch (e) { console.error(e); } }
    UI.toast(G.MATE[id].name + U.jx(G.MATE[id].name, '이/가') + ' 일행이 되었다.', 'people', 4200);
  }
  function proDone() {
    var t = T(), s = S(); if (!t || t.prologue) return;
    proGive(); (D.joinLater || []).forEach(proJoin);     // 장면이 도중에 끊겼어도 받을 것은 받는다
    t.pro = stages().length; t.prologue = 1; s.flags.prologue = true;
    G.Game.refreshHud();
  }
  /** 다음 갈 건물을 거리에서 금빛으로 짚어 준다 */
  function pointNext() {
    var st = SS.stage(), TW = G.Town;
    if (!st || !inCity() || !TW || !TW.active() || TW.hidden() || st.at === 'start') return;
    try { if (TW.lookAt) TW.lookAt(st.at); if (TW.highlight) TW.highlight([st.at], 14000); } catch (e) { console.error(e); }
  }
  async function runStage(c) {
    var t = T(), st = SS.stage(); if (!st) return null;
    var last = (t.pro || 0) + 1 >= stages().length;
    t.pro = (t.pro || 0) + 1;                 // 먼저 적는다 — 도중에 오류가 나도 같은 장면이 되풀이되지 않게
    SS._busy = true;
    try { await play(st.lines, { city: c }); } catch (e) { console.error(e); }
    try { await SS.shotEnd(); } catch (e) { console.error(e); }
    SS.humEnd(); SS._busy = false;
    if (st.id === 'sato') { proGive(); proJoin('sy_woldam'); }
    if (last) proDone();
    else if (st.next) {
      UI.toast('다음 — ' + st.next, 'star', 6200);
      setTimeout(pointNext, 900);
    }
    G.State.log('「' + D.title + '」 — ' + (PRO_LOG[st.id] || '이야기가 한 걸음 나아갔다.'));
    return st;
  }
  var PRO_LOG = { wake: '여섯 해 전 갯바위에서 건진 사내를 떠올렸다.', map: '도현 아저씨의 지도를 품에 넣고 집을 나섰다.', pier: '황규가 품삯 꾸러미를 들고 따라나섰다. 새 갓을 쓴 선비를 만났다.',
    night: '밤 부두에서 「바닷길」을 불렀다. 황규와 박월담이 섬 밖으로 소영의 노래를 전하기로 했다.', sato: '사또에게서 맹선 한 척과 노인(路引)을 받았다. 박월담이 일행이 되었다.', sail: '「물마루」호에 올랐다. 바다에 길을 내러.' };
  SS.prologue = async function (c) {     // 첫 장면 (이야기를 시작한 거리)
    var t = T(); if (!t || t.prologue || (t.pro || 0) > 0) return;
    await runStage(c);
  };
  /** 건물에 들어설 때 (js/scenes/city.js C.visit) — false 를 돌려주면 그 건물의 보통 일을 건너뛰고 거리로 나온다 */
  SS.enter = async function (c, kind) {
    var t = T(); if (!t || !c) return true;
    if (t.prologue) { if (kind !== 'gate') await cityBeat(c, { bld: kind }); return true; }   // 텀이 지난 사건은 건물·장소에 들를 때도 일어난다
    if (c.id !== D.home) return true;
    var st = SS.stage(); if (!st) { proDone(); return true; }
    if (st.at === 'start') { await runStage(c); st = SS.stage(); if (!st) return true; }   // 첫 장면을 못 본 채 불러온 저장
    if (st.at === kind) { await runStage(c); if (inCity() && G.Game.cityHud) G.Game.cityHud(); return !!st.stay; }
    var NY = (D.prologue && D.prologue.notYet) || {}, ln = NY[kind];
    if (ln && !Array.isArray(ln)) ln = ln[st.id];
    if (!ln) return true;                    // 교역소·조선소·여관·사당은 언제든 구경할 수 있다
    await UI.say(fmt(ln[1]), who(ln[0]));
    UI.toast('할 일 — ' + String(st.goal || '').replace(/<[^>]*>/g, ''), 'star', 4600);
    setTimeout(pointNext, 700);
    return false;
  };
  /** 사또와의 계약 (교섭 없이 정해진 조건). 다른 계약이 걸려 있으면 단서만 */
  SS.contract = function (id) {
    var s = S(), sp = G.SPONSOR[D.sponsor], d = G.DISC[id], o = D.contract;
    if (!sp || !d) return;
    if (s.contract) { SS.hint(id); return; }
    var due = U.addDays(s.date, o.years * 365);
    s.contract = { sponsor: sp.id, disc: d.id, advance: o.advance, reward: o.reward, valueK: G.Disc.valueK ? G.Disc.valueK(d) : 1, due: U.dateNum(due), start: U.dateNum(s.date), circ: false, loan: null };
    if (G.Disc.addHint(d.id, 'contract:' + sp.id)) UI.toast('단서를 얻었다: 「' + d.name + '」', 'scroll', 3600); else SS.hint(id);
    s.player.gold += o.advance;
    var rel = G.Sponsor.rel(sp.id); rel.met = 1; rel.trust = Math.max(rel.trust || 0, 40);
    G.State.log('사또 임처사와 「' + d.name + '」 탐색 계약을 맺었다. (선금 ' + o.advance + '닢, 기한 ' + U.fmtDate(due) + ')');
    UI.toast('계약 성립! 선금 ' + U.num(o.advance) + '닢을 받았다.', 'seal', 4000);
  };
  /** 이 이야기의 첫 계약으로 받는 곡부 공묘 단서 (옛 일지의 단서도 읽는다). */
  SS.hasFirstClue = function (id) {
    var s = S(), t = T();
    if (id !== D.first || !t || !t.prologue) return false;
    var c = s.contract, h = s.hints[id];
    return !!((c && c.sponsor === D.sponsor && c.disc === id) ||
      (h && (h.src === 'song' || h.src === 'contract:' + D.sponsor)));
  };
  /** 이야기가 직접 알려 주는 단서 (개척 단계를 건너뛴다) */
  SS.hint = function (id) {
    var s = S(), d = G.DISC[id]; if (!s || !d || G.Disc.foundByMe(id) || s.hints[id]) return false;
    s.hints[id] = { src: 'song', d: U.dateNum(s.date) };
    if (G.Explore) G.Explore.ver++;
    UI.toast('단서를 얻었다: 「' + d.name + '」', 'scroll', 3600);
    return true;
  };

  // ================================================================ 사건
  SS.beat = function (id) { return (D.beats || []).filter(function (b) { return b.id === id; })[0]; };
  function done(id) { var t = T(); return id === 'end' ? !!t.end : !!(t.beats && t.beats[id] != null); }
  function doneDay(id) { var t = T(); return id === 'end' ? (t.endDay || 0) : t.beats[id]; }
  SS.done = function (id) { return !!T() && done(id); };
  function voiceLost() { var t = T(), v = t && t.voice; return !!(v && !v.ok); }
  function voiceReady() { var t = T(), v = t && t.voice; return !!(v && !v.ok && today() >= v.back); }
  SS.voiceLost = voiceLost;
  function isMing(c) { return !!c && c.port && G.Story.cityOf(c, '명'); }
  function whereOk(b, c) {
    var w = b.where; if (w == null) return true; if (!c) return false;
    if (Array.isArray(w)) return w.indexOf(c.id) >= 0;
    if (w === 'home') return c.id === S().player.home;
    if (w === 'ming') return isMing(c);
    if (w === 'europe') return [0, 1, 2].indexOf(c.region) >= 0;
    if (w === 'atlantic') return [0, 1].indexOf(c.region) >= 0;      // 대서양 쪽 유럽: 이베리아·프랑스·북유럽 (지중해 동쪽은 아님)
    if (w === 'france') return [0, 1, 2].indexOf(c.region) >= 0 && G.Story.cityOf(c, '프랑스');
    if (w === 'americas') return c.region === 10;
    return false;
  }
  function ready(b, at, ctx) {
    var s = S(), t = T(); ctx = ctx || {};
    if (!t || !t.prologue || done(b.id) || b.at !== at) return false;
    if (b.opt && t.end) return false;                                  // 곁이야기는 아틀란티스(끝) 뒤에 새로 열리지 않는다 (QA: 귀향길의 4막 왜구)
    // 목소리를 잃은 동안에는 합동 공연과 고백을 미룬다. 돌아온 뒤 다시 만날 수 있다.
    if (b.act === 9 && b.opt && voiceLost()) return false;
    if (b.after && !b.after.every(done)) return false;
    if (b.gap && b.after && b.after.length) { var last = Math.max.apply(null, b.after.map(doneDay)); if (today() - last < b.gap) return false; }
    if (b.then && b.then.battle && G.StoryBattle.cooling && G.StoryBattle.cooling('song', b)) return false;   // 물러난 해전은 한동안 다시 걸리지 않는다
    if (!b.battles && at !== 'find' && at !== 'concert' && !(b.reported && ctx.report) && t.lastBeat != null && today() - t.lastBeat < (D.beatGap || 3)) return false;   // 사건 사이의 텀 (QA: 같은 날 연달아)
    if (b.disc && ctx.disc !== b.disc) return false;
    if (b.reported) { var st = s.disc[b.reported]; if (!(st && st.me && (st.reported || st.announced))) return false; }
    if (at === 'city' || at === 'concert') { if (!whereOk(b, ctx.city)) return false; }
    if (b.box) { var l = s.loc, x = b.box; if (l.mode !== 'sea' || l.lon < x[0] || l.lon > x[1] || l.lat < x[2] || l.lat > x[3]) return false; }
    if (b.battles && !G.StoryBattle.won('song', b)) return false;
    if (b.voice === 'back' && !voiceReady()) return false;
    return true;
  }
  // ---------------------------------------------------------------- 사건의 이벤트 샷 · 막 제목 · 맺음
  var ACTS = { 1: '중원', 2: '견우와 직녀', 3: '하회탈', 4: '왜구의 잔치', 5: '금봉호', 6: '돌 속의 도시', 7: '리스본', 8: '프랑스', 9: '다시 만난 마테우스', 10: '해적섬 · 목소리', 11: '아틀란티스', 12: '귀향' };
  // 원화가 없는 사건: 꾸린 장면의 제목 · 자리(place 건물 안 / bg 그림 열쇠) · 빛
  var SHOTS = {
    a1_report: { title: '한산 관아 — 돌 대신 이름 세 장', place: 'mansion' },
    a2_report: { title: '한산 관아 — 사또의 마지막 결재', place: 'mansion', light: 'dusk' },
    a3_stow: { title: '선창 — 하회탈의 악사', bg: ['cabins/hold', 'cabins/store'], light: 'night' },
    a4_wako: { title: '새벽 안개 — 왜구', bg: ['battle/rough-sea'], light: 'dusk' },
    a4_after: { title: '폭풍 뒤 — 밧줄', bg: ['battle/rough-sea'], light: 'night' },
    a5_contract: { title: '금봉호 — 독점 계약서' },
    a5_framed: { title: '부두 — 누명' },
    r2_letter: { title: '여관 — 월담의 연애 강독', place: 'inn', light: 'gold' },
    a9_mateus: { title: '부두 — 낯익은 뒷모습' },
    r4_same: { title: '같은 사람, 다른 기억', light: 'gold' },
    r6_mishap: { title: '합동 공연이 끝난 밤', bg: 'night', light: 'night' },
    r7_confess: { title: '제 입으로 하는 말', light: 'dusk' },
    r8_comfort: { title: '서투른 위로', place: 'inn', light: 'gold' },
    a10_hook: { title: '텅 빈 부두 — 갈고리 손의 신사' },
    a10_care: { title: '목소리 없는 선장' },
    a10_hum: { title: '여관 부엌 — 아주 작은 콧노래', place: 'inn' },
    a11_letter: { title: '도현의 편지', light: 'gold' },
    a11_farewell: { title: '갈라지는 두 배', light: 'dusk' },
    a12_home: { title: '한산도 — 작은 마당', light: 'gold' },
    r12_song: { title: '그 노래', bg: 'night', light: 'night' }
  };
  function segCast(lines, i) {
    var seen = [], j = i, k;
    if (Array.isArray(lines[j]) && lines[j][0] === 'N') j++;
    for (; j < lines.length; j++) {
      var l = lines[j];
      k = Array.isArray(l) ? l[0] : l && l.ask ? (l.by || 'P') : null;
      if (k === 'N') break;
      if (k && seen.indexOf(k) < 0) seen.push(k);
      if (l && l.ask) l.opts.forEach(function (o) { (Array.isArray(o[1]) ? o[1] : []).forEach(function (x) { if (Array.isArray(x) && x[0] !== 'N' && seen.indexOf(x[0]) < 0) seen.push(x[0]); }); });
    }
    var others = seen.filter(function (x) { return x !== 'P' && G.Img.pick((who(x) || {}).half || []); }).slice(0, 2);
    // 왼쪽 아래에는 말하는 사람의 얼굴이 서므로, 장면 속 사람들은 조금 오른쪽으로 모아 세운다
    var cast = (seen.indexOf('P') >= 0 || others.length < 2 ? [['P', others.length ? (others.length > 1 ? 0.3 : 0.38) : 0.56]] : []);
    others.forEach(function (x, n) { cast.push([x, others.length > 1 ? (cast.length && cast[0][0] === 'P' ? [0.57, 0.83][n] : [0.4, 0.76][n]) : 0.74, n === 0 ? 1 : 0]); });
    return others.length ? cast : null;
  }
  /** 사건 줄을 이벤트 샷과 함께 보여 준다. base: 원화 이름(문자열) 또는 꾸릴 장면 { title, place|bg, light }.
     꾸린 장면은 해설(N)로 끊기는 대목마다 그 대목에 나오는 사람들로 다시 선다 — 대화가 장면 단위로 끊긴다 */
  async function playScene(lines, base, ctx) {
    ctx = ctx || {};
    var c2 = { city: ctx.city };
    if (typeof base === 'string' || base.img) { await SS.shot(base, c2); await play(lines, c2); return; }   // 원화: 장면 내내 그대로
    var lastCast = null;
    c2.onLine = async function (ls, i) {
      // 대사에 지정한 원화는 그 줄부터 표시하고, 다음 해설이나 resumeCast에서 다시 무릎상으로 돌아간다.
      var l = ls[i], cue = Array.isArray(l) && l[2], cut = cue && CUTS[cue.cut];
      if (i > 0 && !(Array.isArray(l) && l[0] === 'N') && !cut && !(cue && cue.resumeCast)) return;
      var cast = segCast(ls, i) || lastCast; lastCast = cast;
      if (!cast && !base.bg && !base.place && !ctx.city) return;
      if (i > 0 && SS.shotOn()) await sleep(160);
      if (cut && G.Img.has(cut[0]) && await SS.shot({ img: cut[0], title: cut[1], aboveDialog: true }, c2)) return;
      await SS.shot({ title: base.title, place: base.place, bg: base.bg, light: base.light, cast: cast || [] }, c2);
    };
    await play(lines, c2);
  }
  function beatShot(b, ctx) {
    if (b.cut && CUTS[b.cut] && G.Img.has(CUTS[b.cut][0])) return b.cut;
    if (b.id === 'a7_lisbon' && G.Img.has(CUTS.lisbon[0])) return 'lisbon';
    var o = {}, sh = SHOTS[b.id] || {}, k; for (k in sh) o[k] = sh[k];
    if (b.at === 'concert' && ctx.city) { var art = ctx.concertArt || SS.concertArt(ctx.city); if (art) return { img: art, title: o.title || ctx.city.name }; }   // 공연 뒤 사건: 방금 쓴 무대 원화 위에서
    if (!o.title) o.title = ctx.city ? ctx.city.name : b.at === 'sea' ? '바다 위에서' : '';
    if (b.at === 'find' && ctx.disc && !o.bg) {
      var artId = G.Img.discoveryId(ctx.disc);
      o.bg = ['discovery-ends/' + artId, 'discoveries/' + artId];
    }
    if (b.at === 'sea' && !o.bg && !o.place) o.bg = ['cabins/deck', 'battle/rough-sea'];
    return o;
  }
  function plain(html) { return String(html || '').replace(/<[^>]*>/g, ''); }
  /** 사건 하나를 보여 주고 then 을 치른다 */
  async function run(b, ctx) {
    var t = T(), s = S(); ctx = ctx || {};
    t.beats[b.id] = today();          // 먼저 적는다 — 도중에 오류가 나도 같은 사건이 되풀이되지 않게
    t.lastBeat = today();
    var seen = t.actSeen || (t.actSeen = {});
    try {
      if (b.act && !seen[b.act] && ACTS[b.act] && b.act >= (t.act || 1)) { seen[b.act] = today(); await SS.card('제' + b.act + '막', ACTS[b.act]); }   // 막이 바뀔 때 제목 카드 (지나간 막은 뒤늦게 띄우지 않는다)
    } catch (e) { console.error(e); }
    if (b.act) t.act = Math.max(t.act || 1, b.act);
    try { await playScene(b.lines, beatShot(b, ctx), ctx); } catch (e) { console.error(e); }
    try { await SS.shotEnd(); } catch (e) { console.error(e); }
    var note = BEAT_LOG[b.id] || '이야기가 한 걸음 나아갔다.';
    UI.toast('「' + D.title + '」 — ' + note, 'scroll', 5600);      // 맺음: 이번 장면에서 일어난 일 한 줄
    await SS.apply(b.then || {}, ctx);
    if (b.id === 'a10_hum' && t.voice && !t.voice.ok) { t.voice.ok = true; UI.toast('소영의 목소리가 돌아왔다 — 다시 공연을 열 수 있다.', 'heart', 4800); }
    G.State.log('「' + D.title + '」 — ' + note);
    if (G.Game.refreshHud) G.Game.refreshHud();
    var th = b.then || {};
    if (!th.battle && !th.finale) { var g = plain(SS.guide()); if (g) setTimeout(function () { if (T()) UI.toast('다음 — ' + g, 'star', 6400); }, 1500); }   // 다음 갈 곳
  }
  var BEAT_LOG = {
    a1_qufu: '곡부 공묘에서 탁본 세 장과 제사 노래를 얻었다.', a1_longmen: '용문의 절벽이 노래를 한 박자 늦게 따라 불렀다.',
    a1_report: '사또 임처사에게 곡부를 보고했다. 다음은 왜국 나라의 큰절.', a2_hangzhou: '항주에서 견우의 오해를 샀다가, 편지의 장단을 찾아냈다.',
    a2_sakai: '사카이에서 견우와 직녀의 노래를 이어 붙였다. 두 사람이 동료가 되었다.', a2_todaiji: '도다이지 기둥 구멍에 끼었다.',
    a2_report: '사또가 물마루호를 소영에게 넘겨주고 사직했다.', a3_stow: '선창에서 탈을 벗은 임처사가 승선을 청했다. 넷이 처음 함께 연주했다.',
    a4_wako: '왜구가 지도를 노리고 덤벼들었다.', a4_after: '바다에 빠진 왜구에게 밧줄을 던졌다. 노래가 이겼다.',
    a5_contract: '금봉호의 독점 계약을 거절했다.', a5_framed: '금봉호와 함께 누명을 벗었다.', a5_jina: '지나가 장부를 들고 배에 올랐다.',
    a7_lisbon: '리스본 부두에서 소매를 꿰매 준 항해사를 만났다. 이름은 마테우스.', r2_letter: '월담의 연애 강독 — 첫 편지는 찢길 뻔했다.',
    a8_france: '프랑스 궁정의 음모에서 빠져나왔다. 노래는 내가 고른다.', a8_malindi: '선창에 숨은 말린디가 동료가 되었다.',
    a9_mateus: '마테우스가 도현 아저씨의 아들이었다. 두 노래가 가운데서 이어졌다.', r4_same: '같은 사람을 다르게 기억하는 두 사람.',
    r6_mishap: '월담과 자코모의 합작 사고.', r7_confess: '좋아한다는 말은 자기 입으로 했다.', r8_comfort: '잘해 보려던 사람들의 서투른 위로.',
    a10_hook: '후크와 손을 잡았다.', a10_storm: '해적섬을 되찾았다. 소영의 목소리가 나오지 않는다. 후크가 배에 올랐다.',
    a10_care: '목소리가 없어도 선장 노릇은 했다.', a10_hum: '목소리가 돌아왔다. 첫 음은 틀렸다.', a11_letter: '도현 아저씨가 미래에서 온 사람이었다.',
    a11_farewell: '마테우스와 웃으며 헤어졌다.', a12_home: '한산도의 작은 마당에서 공연했다.', r12_song: '그 노래를 다시 불렀다.'
  };
  SS.apply = async function (th, ctx) {
    var s = S(), t = T(), c = ctx.city || curCity();
    if (th.act) t.act = Math.max(t.act || 1, th.act);
    if (th.contract) SS.contract(th.contract);
    (th.hints || []).forEach(function (id) { SS.hint(id); });
    if (th.join) th.join.forEach(function (id) {
      if (!G.MATE[id] || aboard(id)) return;
      var nm = G.Legend && G.Legend.join ? G.Legend.join(id, c) : null;
      if (!nm) { nm = { id: id, role: 'none', joined: U.dateNum(s.date), loyal: 85, ev: 1 }; G.State.recruitMate(s, nm, 'event'); UI.toast(G.MATE[id].name + ' 동료가 되었다.', 'people', 3600); }
      nm.loyal = Math.max(nm.loyal || 0, 88);
      delete s.flags['gone_' + id];
    });
    if (th.gw) s.gw = { stage: 0, end: 'crew', aboard: ['gyeonwoo', 'jiknyeo'], song: 1 };   // 보통의 「견우와 직녀」 사건이 다시 열리지 않게 (js/systems/gyeonwoo.js)
    if (th.jina) { var w = s.wangMerch || (s.wangMerch = {}); w.jina = s.day; w.deals = Math.max(w.deals || 0, 3); w.met = Math.max(w.met || 0, 1); }
    if (th.endSponsor) t.noSponsor = 1;
    if (th.voiceLose) { t.voice = { lost: today(), back: today() + (D.voiceDays || 75), ok: false }; UI.toast('소영의 목소리가 나오지 않는다 — 한동안 공연을 열 수 없다.', 'heart', 5200); }
    if (th.fame && G.Fame) for (var k in th.fame) G.Fame.add(k, th.fame[k]);
    if (th.crew) { var beforeCrew = s.fleet.crew, cap = U.sum(s.fleet.ships, function (x) { return x.crewMax; }); s.fleet.crew = Math.min(cap, s.fleet.crew + th.crew); if (G.CrewOrigins) G.CrewOrigins.join(s, s.fleet.crew - beforeCrew); UI.toast('선원 ' + th.crew + '명이 갑판원이 되었다.', 'people', 3200); }
    if (th.flag) t.flags[th.flag] = today();
    if (th.atl) atlHints();
    if (th.battle) await startBattle(th.battle);
    if (th.finale) await finale();
  };
  async function startBattle(o) {
    var s = S(), t = T();
    t.battleMark = s.stats.battles || 0;
    var npc = { id: 'song_' + (o.label || 'pirate'), kind: o.kind || 'pirate', n: o.n || 2, K: 1, zone: G.Ships && G.Ships.zone ? G.Ships.zone(s.loc.lon, s.loc.lat) : 'east', hostile: true, label: o.label, names: o.names };
    G.StoryBattle.start('song', o, npc);
    await UI.fade(function () { G.Game.go('battle', { npc: npc }); });
  }
  /** 도시에 들어설 때 (js/scenes/city.js) — 프롤로그 또는 일어날 사건 하나 */
  SS.arrive = async function (c, arg) {
    var t = T(); if (!t) return false;
    arg = arg || {};
    if (!t.prologue) {
      if (!(t.pro > 0) && (arg.song || !arg.load)) { await SS.prologue(c); if (G.Game.cityHud) G.Game.cityHud(); return true; }   // 첫 장면
      setTimeout(pointNext, 1200);            // 도입부 도중에 이어하기: 다음 갈 곳을 다시 짚어 준다
      return false;
    }
    var s0 = S(); if (!s0.visited) s0.visited = {}; if (!s0.visited[D.home]) s0.visited[D.home] = 1;   // 이야기를 시작한 고향 — 돌아와서 「처음으로 입항」이라 하지 않게 (옛 저장도)
    if (arg.load) return false;
    if (arg.arrive) studyPort(c);
    return cityBeat(c, {});
  };
  /** 도시에서 일어날 사건 하나 (들어설 때 · 건물·장소에 들를 때 · 보고한 뒤) */
  async function cityBeat(c, ctx) {
    var t = T(); if (!t || !t.prologue || !c || SS._busy) return false;
    ctx.city = c;
    var b = (D.beats || []).filter(function (x) { return ready(x, 'city', ctx); })[0];
    if (!b) return false;
    SS._busy = true;
    try { await run(b, { city: c }); } catch (e) { console.error(e); } finally { SS._busy = false; }
    if (inCity() && G.Game.cityHud) G.Game.cityHud();
    return true;
  }
  SS.cityBeat = cityBeat;
  /** 바다의 하루 끝 (js/scenes/sea.js) */
  var STONE = ['angkor', 'borobudur', 'ajanta', 'ellora', 'petra', 'zimbabwe'];
  function actSixDue() {
    var t = T(), s = S(), seen = t && (t.actSeen || {});
    if (!t || seen[6] || (t.act || 1) >= 7 || !done('a3_stow')) return false;
    return s.loc.mode === 'sea' && s.loc.lon > 30 && s.loc.lon < 100;   // 동아시아를 떠나 남쪽·서쪽 바다로
  }
  async function actSix() {
    var t = T(), seen = t.actSeen || (t.actSeen = {});
    if (seen[6] || (t.act || 1) >= 7) return;
    seen[6] = today(); t.act = Math.max(t.act || 1, 6);
    try { await SS.card('제6막', ACTS[6]); } catch (e) { console.error(e); }
  }
  SS.seaPending = function () {
    G.StoryBattle.recover('song');
    var t = T(), s = S(); if (!t || !t.prologue || SS._busy || !s || s.loc.mode !== 'sea') return false;
    if (atlNear() || actSixDue()) return true;
    return (D.beats || []).some(function (b) { return ready(b, 'sea'); });
  };
  SS.atSea = async function () {
    if (SS._busy) return false; SS._busy = true;
    try {
      if (atlNear()) { await SS.ending(); return true; }
      if (actSixDue()) await actSix();
      var b = (D.beats || []).filter(function (x) { return ready(x, 'sea'); })[0];
      if (b) await run(b, {});
    } catch (e) { console.error(e); } finally { SS._busy = false; }
    return true;
  };
  /** 찾았을 때: 지도 표시의 장면 · find 사건 · 아틀란티스 */
  SS.onFind = async function (d) {
    var t = T(); if (!t || !d) return;
    var mk = D.markScenes[d.id], note = (D.marks || []).filter(function (m) { return m[0] === d.id; })[0];
    if (mk && !t.marks[d.id]) {
      t.marks[d.id] = today();
      if (STONE.indexOf(d.id) >= 0) await actSix();
      var artId = G.Img.discoveryId(d.id);
      try { await playScene(mk, { title: d.name + ' — 지도를 고쳐 쓰다', bg: ['discovery-ends/' + artId, 'discoveries/' + artId], light: 'gold' }, {}); } catch (e) { console.error(e); }
      try { await SS.shotEnd(); } catch (e) { console.error(e); }
      UI.toast('「' + d.name + '」 — 도현 아저씨의 지도를 고쳐 썼다.', 'scroll', 5200);
      G.State.log('「' + d.name + '」 — 도현 아저씨의 지도를 고쳐 썼다.');
    } else if (note && !t.marks[d.id]) t.marks[d.id] = today();
    var bs = (D.beats || []).filter(function (b) { return ready(b, 'find', { disc: d.id }); });
    for (var i = 0; i < bs.length; i++) { await run(bs[i], { disc: d.id }); t.marks[d.id] = t.marks[d.id] || today(); }
    if (d.id === D.endDisc && !t.end) {
      if (done('a11_letter')) await SS.ending();
      else if (!t.early) { t.early = today(); await UI.say(D.ending.early, {}); }
    }
    if (done('a11_letter') && !t.end && G.Story && G.Story.ATL_PATH && G.Story.ATL_PATH.indexOf(d.id) >= 0) atlHints();
  };
  function atlHints() { if (G.Story && G.Story.atlNext) G.Story.atlNext().forEach(function (id) { SS.hint(id); }); }
  function atlNear() {
    var t = T(), s = S(), d = G.DISC[D.endDisc];
    if (!t || t.end || !done('a11_letter') || !d || !G.Disc.foundByMe(d.id) || s.loc.mode !== 'sea') return false;
    return G.Geo.dist(s.loc.lon, s.loc.lat, d.lon, d.lat) < (d.r || 1.6) * 0.5;
  }

  // ================================================================ 끝 — 아틀란티스 · 귀향
  SS.ending = async function () {
    var s = S(), t = T(); if (!t || t.end) return;
    t.end = 'done'; t.endDay = today(); t.lastBeat = today();
    try { await SS.card('마지막 소절', '아틀란티스'); await SS.shot('atlantis'); await play(D.ending.meet); } catch (e) { console.error(e); }
    try { await SS.shotEnd(); } catch (e) { console.error(e); }
    var w = s.player.items.filter(function (it) { return it.id === 'sy_map'; })[0];
    if (w) w.desc = '도현 아저씨가 그려 준 세상 — 이제는 소영의 글씨가 훨씬 많다. 아직 비어 있는 한쪽이 남아 있다.';
    var endingEx = G.Fame ? G.Fame.add('ex', 900) : 0;
    var endingSo = G.Fame ? G.Fame.add('so', 300) : 0;
    G.State.log(D.ending.done + ' (탐험 명성 +' + endingEx + ' · 사교 명성 +' + endingSo + ')');
    var html = '<div style="font-size:19px;line-height:1.7">' + U.esc(D.ending.done) + '<br><span class="muted">걸린 날: ' + U.num(today() - (t.startDay || today())) + '일 · 공연 ' + (t.concerts || 0) + '번 · 배운 노래 ' + (t.rep || []).length + '곡</span>' +
      '<div class="sep"></div>「' + U.esc(D.song.last) + '」<div class="sep"></div>이제 공연에서 「' + U.esc(D.song.name) + '」를 끝까지 부를 수 있습니다. 고향 한산도가 기다립니다.</div>';
    await UI.window({ title: D.title + ' — 마지막 소절', icon: 'laurel', width: 700, html: html, buttons: [{ label: '항해를 이어 간다', value: 'ok', cls: 'navy' }] }).result;
    G.Game.refreshHud();
  };
  async function finale() {
    var t = T(); t.finale = today();
    var html = '<div style="font-size:19px;line-height:1.7"><b>「' + U.esc(D.title) + '」 — 끝</b><br>「내가 가 본 데부터 이야기해 줄게. 그다음은 네가 가서 알려 줘.」' +
      '<div class="sep"></div><span class="muted">공연 ' + (t.concerts || 0) + '번 · 관객 ' + U.num(t.crowd || 0) + '명 · 배운 노래 ' + (t.rep || []).length + '곡 · 고친 지도 ' + Object.keys(t.marks || {}).length + '곳</span>' +
      '<div class="sep"></div>이야기는 여기서 한 매듭을 짓습니다. 항해와 공연은 그대로 이어집니다.</div>';
    await UI.window({ title: D.title, icon: 'laurel', width: 680, html: html, buttons: [{ label: '항해를 이어 간다', value: 'ok', cls: 'navy' }] }).result;
  }

  // ================================================================ 바닷길 공연
  var PLAYERS = ['sy_woldam', 'sy_hwanggyu', 'sy_imcheosa'];
  var INSTRUMENTS = {
    geomungo: { name: '거문고', role: 'strings', family: 'strings' }, percussion: { name: '꽹과리·북', role: 'drum', family: 'drum' },
    bass: { name: '저음 비올', role: 'bass', family: 'bow', art: 'hwanggyu-bass' },
    djembe: { name: '젬베', role: 'djembe', family: 'drum', art: 'hwanggyu-djembe' },
    ajaeng: { name: '아쟁', role: 'bow', family: 'bow', art: 'imcheosa-ajaeng' },
    guitar: { name: '르네상스 기타', role: 'guitar', family: 'strings', art: 'imcheosa-guitar' },
    violin: { name: '바이올린', role: 'violin', family: 'bow', art: 'imcheosa-violin' }
  };
  function band(c, eventId) {
    var t = T(), region = c && regionKey(c), europe = !!(c && region !== 'kr' && region <= 2 && t &&
      (t.finale != null || t.flags && t.flags.europeBand));
    var parts = {
      sy_woldam: 'geomungo',
      sy_hwanggyu: europe ? 'bass' : c && region === 3 && c.lon < 15 ? 'djembe' : 'percussion',
      sy_imcheosa: europe ? (region === 2 && eventId !== 'encore' ? 'violin' : 'guitar') : 'ajaeng'
    };
    return PLAYERS.filter(aboard).map(function (id) { return { id: id, part: parts[id], instrument: INSTRUMENTS[parts[id]] }; });
  }
  function musicRoomPlayers(c, main) {
    var cabins = G.Cabins, guests = [], seen = new Set(main.map(function (x) { return x.id; }));
    var loaner = regionKey(c) === 'kr' || c.region >= 6 && c.region <= 9 ? 'geomungo' : 'guitar';
    cabins.rooms().forEach(function (room, i) {
      if (room !== 'musicroom') return;
      var m = cabins.occupant(i);
      if (!m || seen.has(m.id) || !G.MATE[m.id] || R.mateSkill(m, 'music') < 1) return;
      seen.add(m.id);
      var id = cabins.musicInstrument(m).item, item = G.ITEM[id];
      if (!item) { guests.push({ id: m.id, part: loaner, instrument: INSTRUMENTS[loaner] }); return; }
      var shape = item.shape || '';
      var family = /^(ajaeng|cello|crwth|doublebass|hurdygurdy|igil|kamancheh|rabab|rebec|rubab|spikefiddle|vielle|violin)$/.test(shape) ? 'bow'
        : /drum|bell|gong|clap|cymbal|mallet|timpani|castanet|^(agogo|bianzhong|cabasa|caxixi|claves|crotales|davul|ghanta|guiro|janggu|jing|kettlepair|kendang|kos|manjira|metalbars|moktak|pyeonjong|rattle|shekere|sistrum|suzu|tabla|tamtam|tanggu|tambourine|tingsha|triangle|unra|woodblock|xylophone|yonggo)$/.test(shape) ? 'drum'
        : /pipe|flute|horn|sax|trumpet|clarinet|organ|bassoon|tuba|^(accordion|bagpipe|bamboo|bugle|conch|cornett|crumhorn|euphonium|fife|harmonica|oboe|ocarina|piri|serpent|shawm|signalwhistle|suling|trombone)$/.test(shape) ? 'wind' : 'strings';
      guests.push({ id: m.id, part: 'room-' + id, instrument: { name: item.name, role: family, family: family } });
    });
    return guests;
  }
  function regionKey(c) { return c.lang === 14 || c.style === 'kr' ? 'kr' : c.region; }
  SS.regionKey = regionKey;
  /** 부르는 노래의 고장: 이베리아에서 포르투갈이 아닌 항구는 에스파냐 노래 (regions['0es']) — 음계·배움·무대 그림은 regionKey 그대로 */
  function songKey(c) { var rk = regionKey(c); return rk === 0 && D.concert.regions['0es'] && !(G.Story && G.Story.cityOf(c, '포르투갈')) ? '0es' : rk; }
  SS.songKey = songKey;
  function studyProgress(c, create) {
    var t = T(), key = regionKey(c);
    if (!create) return t.study && t.study[key] || { visits: 0, days: 0 };
    var study = t.study || (t.study = {});
    return study[key] || (study[key] = { visits: 0, days: 0 });
  }
  function learnLocal(c, progress) {
    var limit = G.BALANCE.songStudy, levels = S().player.lg;
    if (c.lang == null || levels[c.lang] >= 1 || progress.visits < limit.visits && progress.days < limit.days) return;
    levels[c.lang] = 1;
    var text = '소영이 ' + G.LANGS[c.lang] + ' 1단계를 익혔다.';
    G.State.log(text); UI.toast(text, 'scroll', 4400);
  }
  function studyPort(c) {
    var progress = studyProgress(c, !!c.port);
    if (c.port) progress.visits = Math.min(progress.visits + 1, G.BALANCE.songStudy.visits);
    learnLocal(c, progress);
  }
  /** 항해·육상 탐험 하루를 가까운 고장에 더한다. 먼바다와 도시에서 보낸 날은 세지 않는다. */
  SS.studyDay = function () {
    var t = T(), s = S(), l = s && s.loc;
    if (!t || !t.prologue || !l || l.mode !== 'sea' && l.mode !== 'land') return;
    var limit = G.BALANCE.songStudy, best = l.mode === 'sea' ? limit.seaRange : limit.landRange, nearest = null;
    G.CITY_DATA.forEach(function (c) {
      if (c.lang == null || l.mode === 'sea' && !c.port) return;
      var distance = G.Geo.dist(l.lon, l.lat, c.lon, c.lat);
      if (distance < best && (!R.cityExists || R.cityExists(c))) { best = distance; nearest = c; }
    });
    if (!nearest) return;
    var progress = studyProgress(nearest, true);
    progress.days = Math.min(progress.days + 1, limit.days);
    learnLocal(nearest, progress);
  };
  // 네 사람이 함께 있을 때만 네 명의 합주 원화를 쓴다 (그림에 탈 쓴 임처사가 있어, 그가 합류하는 3막 전에 보이면 안 된다).
  // 임처사가 오기 전(1~2막)의 셋 — 소영·황규·월담 — 은 초반용 원화 images/song/concerts/<지역>_trio 가 생기면 그것을 쓴다. 없으면 무릎상 무대.
  //   <지역> = kr(조선) · 0~10(G.REGIONS 번호) — 네 명 원화와 같은 이름에 _trio 만 붙인다. manifest에 올리면 코드 수정 없이 붙는다.
  SS.concertArt = function (c) {
    if (!c || !G.Img) return null;
    var key = 'song/concerts/' + regionKey(c);
    var full = PLAYERS.every(aboard), variants = [];
    // 카디를 모티브로 한 기존 지역 공연과 신규 공연을 함께 순환한다. 배에 없는 연주자는 그림에도 나오지 않는다.
    if (full) {
      if (G.Img.has(key)) variants.push(key);
      if (regionKey(c) === 'kr' && G.Img.has(key + '_fan_20261127')) variants.push(key + '_fan_20261127');
      if (D.concert.regions[regionKey(c)] && c.region <= 2 && regionKey(c) !== 'kr' && G.Img.has('song/concerts/europe_20261127')) variants.push('song/concerts/europe_20261127');
    } else if (aboard('sy_woldam') && aboard('sy_hwanggyu') && !aboard('sy_imcheosa')) {
      if (G.Img.has(key + '_trio')) variants.push(key + '_trio');
      if (regionKey(c) === 'kr' && G.Img.has(key + '_trio_20261127')) variants.push(key + '_trio_20261127');
    }
    if (variants.length) return variants[((T() && T().concerts) || 0) % variants.length];
    return null;
  };
  function concertEvent(c, v) {
    var t = T(), seen = t.concertEvents || {}, events = D.concertEvents;
    var duo = aboard('sy_woldam') && aboard('sy_hwanggyu'), fourth = aboard('sy_imcheosa');
    if (!duo || !events) return null;
    var id = c.id === D.home ? (fourth ? 'fan' : 'trio') :
      t.finale != null && fourth && c.region <= 2 && v === 'full' ? 'encore' : null;
    return id && seen[id] == null ? { id: id, data: events[id], art: 'crossings/' + events[id].art } : null;
  }
  /** 공연을 열 수 있나 {ok, why} */
  SS.canConcert = function (c) {
    var t = T(), K = D.concert; if (!t || !t.prologue || !c) return { ok: false, why: '' };
    if (voiceLost()) return { ok: false, why: '소영의 목소리가 아직 돌아오지 않았다' };
    if (!band().length) return { ok: false, why: '반주할 동료가 배에 없다' };
    if (c.lang != null && !(S().player.lg[c.lang] >= 1)) {
      var p = studyProgress(c), limit = G.BALANCE.songStudy;
      return { ok: false, why: G.LANGS[c.lang] + ' 1단계 필요 · 이 지역 항구 방문 ' + p.visits + '/' + limit.visits + '회 · 항해·탐험 ' + p.days + '/' + limit.days + '일' };
    }
    var now = today(), last = t.venues[c.id];
    if (last != null && now - last < K.cityGap) return { ok: false, why: '이 도시에서는 ' + (K.cityGap - (now - last)) + '일 뒤에 다시 열 수 있다', soon: true };
    if (t.lastConcert != null && now - t.lastConcert < K.rest) return { ok: false, why: '목을 쉬어야 한다 — ' + (K.rest - (now - t.lastConcert)) + '일 뒤', soon: true };
    return { ok: true };
  };
  function songChoices(c) {
    var t = T(), rk = songKey(c), out = [];
    var R0 = D.concert.regions;
    out.push({ id: 'kr', label: '「' + R0.kr.song + '」 — 고향 노래', k: rk === 'kr' ? 1.35 : 1.0 });
    if (rk !== 'kr' && t.rep.indexOf(rk) >= 0 && R0[rk]) out.push({ id: String(rk), label: '「' + R0[rk].song + '」 — 이 고장 노래 (배운 노래)', k: 1.35 });
    else if (rk !== 'kr' && R0[rk]) out.push({ id: 'learn', label: '「' + R0[rk].song + '」 — 이 고장 노래 배우기 (처음)', k: 1.15 });
    out.push(t.end ? { id: 'full', label: '「' + D.song.name + '」 — 마지막 소절까지', k: 1.5 } : { id: 'half', label: '「' + D.song.unfinished + '」 — 도현 아저씨와 만든', k: 1.12 });
    return out;
  }
  /** 「이 도시에서 할 일」 판의 줄 (js/scenes/city.js) */
  SS.todo = function (c) {
    var t = T(); if (!t || !c) return [];
    if (!t.prologue) {                        // 도입부: 다음 갈 건물 하나 (누르면 그리로 간다)
      var st0 = SS.stage();
      return st0 && st0.goal && c.id === D.home ? [{ kind: st0.at, arg: st0.at === 'mansion' && R.bldArg && G.SPONSOR[D.sponsor] ? R.bldArg(G.SPONSOR[D.sponsor]) : undefined, icon: 'star', hot: true, text: st0.goal }] : [];
    }
    var out = [], cc = SS.canConcert(c);
    if (cc.ok) out.push({ icon: 'star', hot: true, text: '바닷길 공연 — 오늘 밤 <b>' + U.esc(c.name) + '</b> 한가운데를 공연장으로', onClick: function () { return SS.concert(c); } });
    else if (cc.why && !cc.soon) out.push({ icon: 'heart', hot: false, text: '바닷길 공연 — ' + U.esc(cc.why), onClick: function () { G.Info.open('song'); } });
    var g = SS.guide();
    if (g) out.push({ icon: 'scroll', text: g + ' <span class="muted">(수첩 「소영의 지도」)</span>', onClick: function () { G.Info.open('song'); } });
    return out;
  };
  /** 지금 할 일 한 줄 (html) */
  SS.guide = function () {
    var t = T(); if (!t || !t.prologue) return '';
    if (t.finale) return '';
    if (done('a11_letter') && !t.end) return atlGuide();
    if (voiceLost()) { var vl = t.voice.back - today(); return vl > 0 ? '소영의 목소리가 돌아오기를 기다린다 — 앞으로 ' + vl + '일쯤 (항구를 오가거나 여관에서 쉬며)' : '목소리가 돌아올 때가 되었다 — 가까운 항구에 들러 본다'; }
    // 본줄기를 먼저, 곁이야기(opt)는 뒤에 덧붙인다 (QA: 항주를 건너뛰면 끝까지 「항주에 들러 본다」만 나오던 것)
    var cand = (D.beats || []).filter(function (x) { return x.guide && !done(x.id) && (!x.after || x.after.every(done)) && !(x.opt && t.end); });
    var main = cand.filter(function (x) { return !x.opt; })[0], side = cand.filter(function (x) { return x.opt; })[0];
    var txt = main ? mainGuide(main) : side ? U.esc(side.guide) : '';
    if (main && side) txt += ' <span class="muted">· 곁이야기: ' + U.esc(side.guide) + '</span>';
    if (txt) return txt;
    var next = (D.marks || []).filter(function (m) { return !G.Disc.foundByMe(m[0]); })[0];
    return next ? markGuide(next) : '';
  };
  function markGuide(m) { return '도현 아저씨의 지도 — <b>' + U.esc(G.DISC[m[0]] ? G.DISC[m[0]].name : m[0]) + '</b>: ' + U.esc(m[3]); }
  /** 보고할 발견물을 아직 못 찾았으면 보고 대신 찾으러 갈 곳 */
  function mainGuide(b) {
    if (b.reported && !G.Disc.foundByMe(b.reported)) { var m = (D.marks || []).filter(function (x) { return x[0] === b.reported; })[0]; if (m) return markGuide(m); }
    return U.esc(b.guide);
  }
  var ATL_WHERE = { knossos: '크레타 섬 안쪽 (뭍 탐험)', akrotiri: '테라 섬 남쪽 기슭 (뭍 탐험)', timaeus: '아테네 (도서관이나 종교 시설)', gibraltar: '지브롤터 해협 (바다)', gadir: '카디스 남동쪽 해안 (뭍 탐험)', azoresridge: '아소르스 제도 둘레 바다', atlantis: '아소르스 해저 고원 남동쪽 바다' };
  function atlGuide() {
    if (G.Disc.foundByMe(D.endDisc)) return '아틀란티스 — <b>' + ATL_WHERE.atlantis + '</b>의 그 자리로 다시 가면 도현 아저씨를 만날 수 있다';
    var nx = G.Story && G.Story.atlNext ? G.Story.atlNext() : [];
    if (!nx.length) return '편지의 실마리를 따라 아틀란티스로 (수첩 「단서」)';
    return '아틀란티스로 가는 다음 고리 — ' + nx.map(function (id) { return '<b>' + U.esc(G.DISC[id].name) + '</b>: ' + U.esc(ATL_WHERE[id] || ''); }).join(' · ');
  }

  // ---------------------------------------------------------------- 공연 음악 (Web Audio — 파일 없이 코드로)
  var SCALES = { kr: [0, 3, 5, 7, 10], 6: [0, 2, 4, 7, 9], 9: [0, 1, 5, 7, 8], 4: [0, 1, 4, 5, 7, 8, 10], 5: [0, 1, 4, 5, 7, 8, 11], 0: [0, 2, 4, 5, 7, 9, 11],
    1: [0, 2, 3, 5, 7, 9, 10], 2: [0, 2, 4, 5, 7, 9, 10], 3: [0, 2, 4, 7, 9], 7: [0, 2, 3, 7, 9], 8: [0, 2, 4, 7, 9], 10: [0, 3, 5, 7, 10] };
  function rng(seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  /** 공연 음악을 흘린다 → 멈추는 함수. o = {region, seed, sec, voice, players:[id…], instruments:{동료:악기}} */
  SS.music = function (o) {
    var AC = window.AudioContext || window.webkitAudioContext, noop = function () {};
    var st = S() && S().settings, vol = st && st.music != null ? st.music : (G.Audio && G.Audio.pref ? G.Audio.pref.music : 0.35);
    if (!AC || !(vol > 0.01)) return noop;
    var ctx; try { ctx = new AC(); } catch (e) { return noop; }
    try { if (ctx.state === 'suspended' && ctx.resume) ctx.resume(); } catch (e) { /* */ }
    var out = ctx.createGain(); out.gain.value = Math.min(1, vol * 1.4) * (o.soft ? 0.38 : 0.55); out.connect(ctx.destination);
    var noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = noise.getChannelData(0); for (var i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    var scale = SCALES[o.region] || SCALES.kr, r = rng(o.seed || 1), t0 = ctx.currentTime + 0.15;
    var tp0 = SS.tempo(o.region), east = tp0.east, beat = tp0.beat, sw = east ? 1.5 : 1;   // 동쪽은 굿거리처럼 셋잇단 느낌
    function f(m) { return 440 * Math.pow(2, (m - 69) / 12); }
    function deg(n) { var len = scale.length, oc = Math.floor(n / len); return scale[((n % len) + len) % len] + 12 * oc; }
    function env(g, t, a, peak, dur, rel) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + Math.max(a, dur - rel)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
    function voice(t, m, d, peak) {
      var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), lf = ctx.createOscillator(), lg = ctx.createGain(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
      o1.type = 'triangle'; o2.type = 'sine'; o1.frequency.value = f(m); o2.frequency.value = f(m) * 2;
      lf.frequency.value = 5.4; lg.gain.value = f(m) * 0.012; lf.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
      bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 0.6;
      var g2 = ctx.createGain(); g2.gain.value = 0.25; o2.connect(g2); g2.connect(bp); o1.connect(bp); bp.connect(g); g.connect(out);
      env(g, t, 0.07, peak || 0.36, d, Math.min(0.25, d * 0.4));
      [o1, o2, lf].forEach(function (x) { x.start(t); x.stop(t + d + 0.05); });
    }
    function pluck(t, m, dec, type, cut, peak) {
      var o1 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      o1.type = type || 'sawtooth'; o1.frequency.value = f(m); lp.type = 'lowpass'; lp.frequency.setValueAtTime(cut || 1400, t); lp.frequency.exponentialRampToValueAtTime(220, t + dec);
      o1.connect(lp); lp.connect(g); g.connect(out);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak || 0.3, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o1.start(t); o1.stop(t + dec + 0.05);
    }
    function bow(t, m, d, brightness, peak) {
      var o1 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      o1.type = 'sawtooth'; o1.frequency.value = f(m); lp.type = 'lowpass'; lp.frequency.value = brightness || 650; lp.Q.value = 2;
      o1.connect(lp); lp.connect(g); g.connect(out); env(g, t, 0.18, peak || 0.13, d, 0.3);
      o1.start(t); o1.stop(t + d + 0.05);
    }
    function hit(t, hi, skin, peak) {
      var src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = noise; fl.type = hi ? 'bandpass' : 'lowpass'; fl.frequency.value = hi ? (skin ? 1750 : 3600) : 180; fl.Q.value = hi ? (skin ? 1.4 : 4) : 0.8;
      src.connect(fl); fl.connect(g); g.connect(out);
      g.gain.setValueAtTime(peak || (hi ? 0.32 : 0.6), t); g.gain.exponentialRampToValueAtTime(0.0001, t + (hi ? 0.14 : 0.3));
      src.start(t); src.stop(t + 0.35);
      if (!hi) { var k = ctx.createOscillator(), kg = ctx.createGain(); k.frequency.setValueAtTime(120, t); k.frequency.exponentialRampToValueAtTime(48, t + 0.22); k.connect(kg); kg.connect(out); kg.gain.setValueAtTime(0.5, t); kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.28); k.start(t); k.stop(t + 0.3); }
    }
    var root = 62 + (east ? 0 : 2), bars = o.bars || Math.max(o.soft ? 2 : 4, Math.round((o.sec || 10) / (beat * 4))), intro = o.intro || 0, pos = 0, has = function (id) { return (o.players || []).indexOf(id) >= 0; };
    var instruments = o.instruments || {}, low = instruments.sy_hwanggyu === 'bass', skin = instruments.sy_hwanggyu === 'djembe';
    var guests = o.guests || [], guestGain = .10 / Math.sqrt(Math.max(1, guests.length));
    var melody = instruments.sy_imcheosa;
    var phrase = []; for (var n = 0, x = 4; n < 8; n++) { x += Math.round((r() - 0.5) * 3); x = Math.max(1, Math.min(9, x)); phrase.push({ d: x, len: r() < 0.3 ? 2 : 1 }); }
    for (var b = 0; b < bars; b++) {
      var bt = t0 + b * beat * 4;
      // 황규 — 낮은 현으로 강박을 받치거나, 북과 쇠 또는 젬베로 장단을 친다.
      if (has('sy_hwanggyu')) {
        if (low) {
          bow(bt, root - 24 + deg(b % 2 ? 2 : 0), beat * 1.8, 420);
          bow(bt + beat * 2, root - 24 + deg(b % 4 === 3 ? 4 : 0), beat * 1.8, 460);
        } else for (var q = 0; q < 4; q++) {
          hit(bt + q * beat, false, skin);
          if (q % 2 || b % 2 || b < intro) hit(bt + q * beat + beat * 0.5 * sw / 1.5, true, skin);
          if (b < intro && q === 3) hit(bt + q * beat + beat * 0.75, true, skin);
        }
      }
      // 거문고 (월담) — 마디 첫 박과 셋째 박에 낮은 술대
      if (has('sy_woldam')) { pluck(bt, root - 24 + deg(b % 2 ? 2 : 0), 1.3, 'sawtooth', 900, 0.28); pluck(bt + beat * 2, root - 12 + deg(b % 4 === 3 ? 4 : 2), 0.9, 'sawtooth', 1100, 0.18); }
      // 임처사 — 기타로 고른 박을 짚고, 바이올린이나 아쟁은 다른 높이에서 활을 긋는다.
      if (has('sy_imcheosa')) {
        if (melody === 'guitar') for (var gq = 0; gq < 4; gq++) pluck(bt + gq * beat, root - 12 + deg(gq % 2 ? 4 : 2), 0.5, 'triangle', 2200, 0.12);
        else if (melody === 'violin') {
          bow(bt + beat * 0.5, root + deg(b % 4 + 2), beat * 1.4, 1650);
          bow(bt + beat * 2.3, root + deg(b % 3 + 4), beat * 1.5, 1400);
        } else bow(bt, root - 12 + deg(b % 4 < 2 ? 0 : 4), beat * 3.9);
      }
      guests.forEach(function (guest, i) {
        var t = bt + beat * (1 + i % 3 * .6), m = root - 12 + deg((b + 2 * i) % 5);
        if (guest === 'bow') bow(t, m, beat * 1.25, 800, guestGain);
        else if (guest === 'drum') hit(t, true, true, guestGain);
        else if (guest === 'wind') voice(t, m + 12, beat, guestGain);
        else pluck(t, m, .55, 'triangle', 1450, guestGain);
      });
      // 노래 (소영)
      if (o.voice && b >= intro) for (var k = 0; k < 4; k++) {
        var nt = phrase[(pos++) % phrase.length], vary = b >= bars / 2 && k === 3 ? 2 : 0;
        if (b === bars - 1 && k === 3) { voice(bt + k * beat, root + deg(0), beat * 2.2); break; }
        voice(bt + k * beat, root + deg(nt.d + vary), beat * (nt.len > 1 ? 1.6 : 0.92));
      }
    }
    // 박수: 노래가 끝난 자리에서 잦아드는 손뼉 (고역 잡음 알갱이)
    if (o.applause) {
      var te = t0 + bars * beat * 4 + 0.15;
      for (var ci = 0; ci < 150; ci++) {
        var ct = te + Math.pow(Math.random(), 1.6) * 2.6, src2 = ctx.createBufferSource(), f2 = ctx.createBiquadFilter(), g2c = ctx.createGain();
        src2.buffer = noise; f2.type = 'bandpass'; f2.frequency.value = 1500 + Math.random() * 2200; f2.Q.value = 1.2;
        src2.connect(f2); f2.connect(g2c); g2c.connect(out);
        var pk = 0.16 * (1 - (ct - te) / 3.2);
        g2c.gain.setValueAtTime(Math.max(0.01, pk), ct); g2c.gain.exponentialRampToValueAtTime(0.0001, ct + 0.05);
        src2.start(ct, Math.random() * 0.5); src2.stop(ct + 0.07);
      }
    }
    var stopped = false;
    function close(fade) {
      try { out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setValueAtTime(out.gain.value, ctx.currentTime); out.gain.linearRampToValueAtTime(0, ctx.currentTime + fade); } catch (e) { /* */ }
      setTimeout(function () { try { ctx.close(); } catch (e) { /* */ } }, fade * 1000 + 200);
    }
    return function () {
      if (stopped) return; stopped = true;
      var endAt = t0 + bars * beat * 4, now = ctx.currentTime;
      if (o.applause && now > endAt - 0.3 && now < endAt + 2.4) setTimeout(function () { close(0.5); }, (endAt + 2.4 - now) * 1000);   // 박수가 울리는 동안에는 끊지 않는다
      else close(0.5);
    };
  };

  // ---------------------------------------------------------------- 공연장 화면
  var CSS = '.song-recording-lyrics{margin:12px 0}.song-recording-lyrics summary{cursor:pointer;font-weight:bold}.song-recording-lyrics div{max-height:250px;overflow:auto;line-height:1.65;padding:0 10px}.song-recording-lyrics p{margin:12px 0}' +
    '.song-stage.has-singalong .lyric{display:none}' +
    '.song-stage{position:relative;width:100%;height:560px;overflow:hidden;border-radius:6px;background:#0d0b14;font-family:inherit}' +
    '.song-stage .bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.52) saturate(.85)}' +
    '.song-stage .glow{position:absolute;left:8%;right:8%;bottom:70px;height:330px;background:radial-gradient(ellipse at 50% 100%,rgba(255,186,104,.34),rgba(255,186,104,0) 68%);pointer-events:none}' +
    '.song-stage .night{position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,8,30,.55),rgba(10,8,30,.1) 40%,rgba(0,0,0,.65))}' +
    '.song-stage .cast{position:absolute;left:0;right:0;bottom:126px;display:flex;justify-content:center;align-items:flex-end;gap:0}' +
    '.song-stage .who.drum{animation:songDrum .78s ease-in-out infinite alternate}.song-stage .who.strings{animation:songLean 2.6s ease-in-out infinite alternate}.song-stage .who.bow{animation:songLean 3.4s ease-in-out infinite alternate-reverse}.song-stage .who.singer{animation:songSing 2.1s ease-in-out infinite alternate;z-index:2}' +
    '@keyframes songDrum{from{transform:translateY(0) rotate(-1.2deg)}to{transform:translateY(-7px) rotate(1.4deg)}}' +
    '@keyframes songLean{from{transform:rotate(-1deg)}to{transform:rotate(1.2deg) translateY(-2px)}}' +
    '@keyframes songSing{from{transform:translateY(0) scale(1)}to{transform:translateY(-6px) scale(1.02)}}' +
    '.song-stage.bowing .who{animation:none;transform:translateY(14px);transition:transform .6s ease}.song-stage.bowing .who.lead{transform:translateY(20px) rotate(-1.5deg)}' +
    '.song-stage .phase{position:absolute;left:18px;top:20px;padding:1px 12px;font-size:13px;letter-spacing:.34em;color:#d8c28e;border-top:1px solid rgba(201,163,90,.5);border-bottom:1px solid rgba(201,163,90,.5);white-space:nowrap}' +
    '.song-stage.over .phase,.song-stage.over .lyric{opacity:0;transition:opacity .4s}' +
    '.song-stage .who{position:relative;display:flex;flex-direction:column;align-items:center;animation:songBob 1.6s ease-in-out infinite alternate}' +
    '.song-stage .who:nth-child(2n){animation-delay:.4s}.song-stage .who canvas{display:block;filter:drop-shadow(0 0 14px rgba(255,220,150,.35))}' +
    '.song-stage .who.lead canvas{filter:drop-shadow(0 0 22px rgba(255,236,190,.7))}' +
    '.song-stage .who span{margin-top:-4px;padding:1px 9px;background:rgba(20,12,6,.8);color:#f1dfb4;font-size:13px;border-radius:9px;white-space:nowrap}' +
    '@keyframes songBob{from{transform:translateY(0)}to{transform:translateY(-5px)}}' +
    '.song-stage .note{position:absolute;color:#ffe7a8;font-size:26px;text-shadow:0 0 8px #f90;pointer-events:none;animation:songNote 3.2s linear forwards}' +
    '@keyframes songNote{from{opacity:0;transform:translateY(0)}15%{opacity:1}to{opacity:0;transform:translateY(-260px) rotate(20deg)}}' +
    '.song-stage .cheer{position:absolute;padding:4px 12px;background:rgba(250,240,215,.94);color:#3a2610;border-radius:14px;font-size:16px;box-shadow:0 2px 8px rgba(0,0,0,.4);animation:songCheer 2.8s ease-out forwards;white-space:nowrap}' +
    '@keyframes songCheer{from{opacity:0;transform:translateY(12px) scale(.9)}15%{opacity:1;transform:none}80%{opacity:1}to{opacity:0;transform:translateY(-16px)}}' +
    '.song-stage .lyric{position:absolute;left:4%;right:4%;bottom:10px;z-index:2;text-align:center;color:#fff6dc;text-shadow:0 2px 8px #000,0 0 14px rgba(0,0,0,.7);pointer-events:none}' +
    '.song-stage .lyric .prev{height:22px;font-size:15px;color:rgba(255,246,220,.5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.song-stage .lyric .cur{font-size:24px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.song-stage .lyric .cur.in{animation:songLine .8s ease-out both}.song-stage .lyric .cur.cap{font-size:17px;color:#e6d3a2}' +
    '@keyframes songLine{from{opacity:0;transform:translateY(10px);letter-spacing:.22em}to{opacity:1;transform:none;letter-spacing:.03em}}' +
    '.song-stage .cheer.mine{background:rgba(255,238,196,.98);border:1px solid #b98a3a;font-weight:700;z-index:3}' +
    '.song-stage .result{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);min-width:460px;padding:18px 26px;background:rgba(244,232,204,.97);color:#2b1d0d;border:2px solid #9b7a3c;border-radius:8px;font-size:17px;line-height:1.65;box-shadow:0 8px 28px rgba(0,0,0,.6);z-index:6;animation:songPop .5s ease-out both}' +
    '@keyframes songPop{from{opacity:0;transform:translate(-50%,12px)}to{opacity:1;transform:translate(-50%,0)}}' +
    '.song-stage .result h4{margin:0 0 6px;font-size:21px}' +
    '.song-stage.performers-live .who{transform-origin:50% 87%}' +
    '.song-stage.performers-live.surge:not(.bowing) .drum{animation:songGong .63s cubic-bezier(.33,0,.62,1) infinite}' +
    '.song-stage.performers-live.surge:not(.bowing) .djembe{animation:songDrumHands .67s cubic-bezier(.33,0,.62,1) infinite}' +
    '.song-stage.performers-live.surge:not(.bowing) .strings{animation:songStrike 1.26s cubic-bezier(.2,.75,.3,1) infinite}' +
    '.song-stage.performers-live.surge:not(.bowing) .bow{animation:songBowStroke 1.85s ease-in-out infinite}' +
    '.song-stage.performers-live.surge:not(.bowing) .bass{animation:songBassDraw 1.85s ease-in-out infinite}' +
    '.song-stage.performers-live.surge:not(.bowing) .guitar{animation:songGuitarStrum .84s ease-in-out infinite}' +
    '.song-stage.performers-live.surge:not(.bowing) .violin{animation:songViolinDraw 1.26s ease-in-out infinite}' +
    '.song-stage.performers-live.surge:not(.bowing) .singer{animation:songReach 2.52s ease-in-out infinite}' +
    '@keyframes songGong{0%,100%{transform:translate(0,0) rotate(-3deg)}25%{transform:translate(-8px,-13px) rotate(-8deg)}45%{transform:translate(4px,5px) rotate(4deg)}75%{transform:translateY(-5px)}}' +
    '@keyframes songDrumHands{0%,100%{transform:translateY(-3px) rotate(0)}24%{transform:translate(-3px,5px) rotate(-3deg)}46%{transform:translateY(-4px)}73%{transform:translate(4px,5px) rotate(3deg)}}' +
    '@keyframes songStrike{0%,100%{transform:rotate(-5deg)}28%{transform:rotate(3deg) translateY(-4px)}48%{transform:rotate(-8deg) translateX(7px)}62%{transform:rotate(-3deg)}}' +
    '@keyframes songBowStroke{0%,100%{transform:rotate(2deg)}36%{transform:translateX(-9px) rotate(-6deg)}64%{transform:translateX(9px) rotate(5deg)}}' +
    '@keyframes songBassDraw{0%,100%{transform:rotate(-3deg)}38%{transform:translate(-10px,4px) rotate(-8deg)}72%{transform:translate(7px,-3px) rotate(4deg)}}' +
    '@keyframes songGuitarStrum{0%,100%{transform:rotate(-2deg)}27%{transform:translateY(-6px) rotate(3deg)}46%{transform:translateY(5px) rotate(-6deg)}72%{transform:rotate(1deg)}}' +
    '@keyframes songViolinDraw{0%,100%{transform:rotate(1deg)}32%{transform:translateX(-8px) rotate(-4deg)}65%{transform:translate(5px,-4px) rotate(6deg)}}' +
    '@keyframes songReach{0%,100%{transform:translateY(0) rotate(-3deg)}32%{transform:translate(-14px,-17px) rotate(-7deg)}60%{transform:translate(17px,-5px) rotate(4deg)}78%{transform:translate(8px,0) rotate(5deg)}}' +
    '@media (prefers-reduced-motion:reduce){.song-stage.performers-live .who,.song-stage.performers-live.surge:not(.bowing) .who{animation:none}}';
  CSS += '.song-card{position:absolute;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 45%,rgba(24,17,10,.88),rgba(4,3,6,.97));opacity:0;transition:opacity .4s ease;cursor:pointer}' +
    '.song-card.on{opacity:1}' +
    '.song-card-in{display:flex;flex-direction:column;align-items:center;gap:16px;color:#f3e3bd;text-align:center;transform:translateY(10px);transition:transform 1.1s ease}' +
    '.song-card.on .song-card-in{transform:none}' +
    '.song-card-in b{font-size:46px;letter-spacing:.2em;font-weight:700;text-shadow:0 2px 14px rgba(0,0,0,.85)}' +
    '.song-card-in span{font-size:21px;letter-spacing:.12em;color:#cdb98a}' +
    '.song-card-in i{display:block;width:300px;height:1px;background:linear-gradient(90deg,transparent,#c9a35a,transparent)}';
  var cssOn = false;
  function css() { if (cssOn) return; cssOn = true; var el = document.createElement('style'); el.id = 'song-css'; el.textContent = CSS; document.head.appendChild(el); }
  /** 그 고장의 빠르기 — 한 박·한 마디의 길이(초) */
  SS.tempo = function (region) {
    var east = region === 'kr' || region === 6 || region === 9;
    var tempo = east ? 76 : region === 3 || region === 10 ? 112 : 96;
    return { east: east, tempo: tempo, beat: 60 / tempo, bar: 240 / tempo };
  };
  /** 고른 곡의 이름 (공연 무대·싱어롱 자막의 제목) */
  function songTitle(v, rinfo) {
    if (v === 'full') return D.song.name;
    if (v === 'half') return D.song.unfinished;
    if (v === 'kr') return D.concert.regions.kr.song;
    return rinfo.song;
  }
  /** 부를 노래의 소절 넷 — 무대 위에 한 줄씩 뜬다 */
  function lyricLines(v, c, rinfo) {
    var K = D.concert, split = function (t) { return String(t).split(/\s*\/\s*/); };
    if (v === 'full') return split(D.song.last);
    if (v === 'half') return split(D.song.first);
    if (v === 'kr') return (K.regions.kr.lines || ['어기야 디야 — 한산도 물마루를 넘어간다']).slice();
    var tpl = v === 'learn' ? K.learnLines : K.localLines;
    var pack = chineseSongPack();
    return (tpl || []).map(function (t) {
      if (pack && pack.text[G.I18N.norm(t)] != null) return G.T(t, { song: G.I18N.tx(rinfo.song), city: c.name });
      return String(t).replace(/\{song\}/g, rinfo.song).replace(/\{city\}/g, c.name);
    });
  }
  /** 공연 — 여는 말 → 곡 고르기 → 무대(길놀이 · 네 소절 · 인사) → 결과 → 맺는 말 */
  SS.concert = async function (c) {
    c = c || curCity(); var t = T(), s = S(), K = D.concert;
    var chk = SS.canConcert(c); if (!chk.ok) { UI.toast('바닷길 공연 — ' + chk.why, 'heart', 3600); return false; }
    // 여는 말: 판을 벌이는 동료 한 사람 (곡을 고르기 전에 — 공연이 창 하나로 불쑥 시작하지 않게)
    var openers = (K.open || []).filter(function (x) { return aboard(x[0]); });
    if (openers.length) { var op = openers[Math.floor(Math.random() * openers.length)]; await UI.say(fmt(op[1]), mateWho(op[0])); }
    var choices = songChoices(c);
    var v = await UI.ask('오늘 밤 ' + c.name + '에서 무슨 노래를 부를까?', choices.map(function (o) { return { label: o.label, value: o.id }; }).concat([{ label: '오늘은 쉰다', value: null }]), me());
    if (v == null) return false;
    var pick = choices.filter(function (o) { return o.id === v; })[0];
    var event = concertEvent(c, v);
    var players = band(c, event && event.id), guests = musicRoomPlayers(c, players);
    if (event) await play(event.data.before, { city: c });
    var artKey = event && G.Img.has(event.art) ? event.art : SS.concertArt(c);
    var live = !!event || guests.length > 0 || players.some(function (x) { return ['bass', 'djembe', 'guitar', 'violin'].indexOf(x.part) >= 0; });
    var rk = regionKey(c), sk = songKey(c), rinfo = K.regions[sk] || K.regions.kr;
    var recordingId = (v === 'learn' || v === String(sk)) && rinfo.recording, track = recording(recordingId);
    // 음원이 없는 곡(고향 노래·바닷길 노래·음원 없는 고장 노래)은 소영의 음원 하나를 대신 튼다. 제목은 고른 곡 그대로 둔다.
    if (!track && !quick()) {
      recordingId = standInRecording(); track = recording(recordingId);
      if (track) track = Object.assign({}, track, { title: songTitle(v, rinfo), standIn: recordingId });
    }
    // 관객·사례
    var musicSum = U.sum(players, function (x) { return (G.MATE[x.id].sk || {}).music || 0; }) + (s.player.sk.music || 0);
    var fameK = 1 + Math.min(0.8, (s.player.fame || 0) / 4000);
    var repeatK = t.venues[c.id] != null ? 0.85 : 1;
    var crowd = Math.round((K.base + K.perSize * (c.size || 1)) * (0.55 + 0.15 * players.length + 0.03 * musicSum) * fameK * pick.k * repeatK * U.rf(0.9, 1.12));
    var gold = Math.round(crowd * K.ticket), so = Math.max(K.soFame[0], Math.min(K.soFame[1], Math.round(crowd / 110)));
    var learn = v === 'learn' && t.rep.indexOf(sk) < 0;
    // 무대의 흐름: 길놀이(반주만 한 마디) → 소절마다 한 마디 → 인사. 시간은 그 고장 빠르기에서 나온다 (시험: G.FX.song.sec 로 줄인다)
    var lines = lyricLines(v, c, rinfo), tp = SS.tempo(rk), INTRO = 1, OUTRO = 2.6;
    var natural = (INTRO + lines.length) * tp.bar + OUTRO, total = (G.FX && G.FX.song && G.FX.song.sec) || natural, kT = total / natural;
    var tIntro = INTRO * tp.bar * kT, tLine = tp.bar * kT, tSong = tIntro + lines.length * tLine;
    var leadWho = players.filter(function (x) { return x.id === 'sy_hwanggyu'; })[0] || players[0] || guests[0];
    var leadInstrument = leadWho && leadWho.instrument.name.split('·')[0];
    var introCap = leadWho ? G.MATE[leadWho.id].name + '의 ' + leadInstrument + U.jx(leadInstrument, '이/가') + ' 길을 연다 — 사람들이 하나둘 모여든다' : '사람들이 하나둘 모여든다';
    css();
    var html = '<div class="song-stage"><div class="night"></div><div class="glow"></div>' +
      '<div class="phase"></div>' +
      '<div class="cast"></div><div class="lyric"><div class="prev"></div><div class="cur"></div></div></div>';
    var finished = false, awaitingEncore = false, encore = false, dice, running = false, requested = false, shotTimer = null;
    var diceK = G.BALANCE.concertDice, diceFx = G.FX.concertDice;
    var win = UI.window({ title: '바닷길 공연 — ' + c.name, icon: 'star', width: 1150, parch: false, html: html, clickAny: false,
      onKey: function (e) { return dice && dice.key(e); },
      buttons: [
        { label: '공연 건너뛰기', value: 'ok', cls: 'navy', onClick: function () {
          if (!finished) { finish(awaitingEncore ? 'time' : 'skip'); return false; }
        } },
        { label: G.T('앵콜 공연'), value: 'encore', onClick: function () {
          if (awaitingEncore) startEncore();
          return false;
        } }
      ] });
    var stage = win.content.querySelector('.song-stage'), leadBox = null;
    win.el.classList.add('concert-dice-win');
    win.back.classList.add('concert-back');
    stage.classList.add('dice-concert');
    var titlePlate = win.el.querySelector('.title > span:not(.x)');
    titlePlate.classList.add('cd-title-plate');
    UI.attachDialogArt(titlePlate, 'nameplate');
    var place = document.createElement('span');
    place.className = 'cd-place';
    place.textContent = [s.date.y, s.date.m, s.date.d].join('.') + '　✦　' + G.T(G.subRegion(c) || G.REGIONS[c.region]);
    win.el.querySelector('.foot').prepend(place);
    var buttons = win.el.querySelectorAll('.foot button'), finishButton = buttons[0], encoreButton = buttons[1];
    buttons.forEach(function (button) { button.classList.add('cd-dialog-button'); UI.attachDialogArt(button, 'button'); });
    function labelButton(button, text) {
      var last = button.lastChild;
      if (last && last.nodeType === Node.TEXT_NODE) last.nodeValue = G.T(text);
    }
    encoreButton.hidden = encoreButton.disabled = true;
    var parts = {};
    players.forEach(function (x) { parts[x.id] = x.part; });
    dice = G.Games.concertDice.mount(stage, {
      state: s, players: players.concat(guests), leadPart: leadWho && leadWho.part, title: songTitle(v, rinfo), region: rk,
      canPlay: canPlay, onStart: startPerformance, onBlank: function () { finish('blank'); }
    });
    var shot = document.createElement('figure'), shotTitle = event ? event.data.title : c.name;
    shot.className = 'cd-shot'; shot.setAttribute('aria-hidden', 'true');
    var shotCaption = document.createElement('figcaption'); shotCaption.textContent = shotTitle;
    UI.attachDialogArt(shotCaption, 'nameplate');
    shot.appendChild(shotCaption); stage.appendChild(shot);
    if (artKey) {
      var shotImg = document.createElement('img'); shotImg.alt = ''; shotImg.src = G.Img.src(artKey);
      shot.prepend(shotImg);
    } else if (G.EventShot) {
      var castForShot = [{ half: G.Img.chain.heroHalf(), x: .50, lead: true }].concat(players.map(function (x, i) {
        return { half: G.Img.chain.mateHalf(x.id), x: [.23, .75, .87][i] };
      }));
      G.EventShot.compose({ bg: shotBg({ bg: 'night' }, c), cast: castForShot, light: 'night', sparkle: false }).then(function (cv) {
        if (cv && stage.isConnected) shot.prepend(cv);
      }, function () { /* 배경을 읽지 못하면 무대에서 공연을 이어 간다. */ });
    }
    // 싱어롱 자막: 음원이 흐르는 동안 지금 부르는 줄을 밝힌다 (무대 바닥의 예전 한 줄 가사 자리 — css/concert-dice.css)
    var sing = track && G.SingAlong ? G.SingAlong.mount(stage, track, { compact: true }) : null;
    function showShot(hold) {
      if (stage.dataset.concertShot || !shot.querySelector(':scope > img, :scope > canvas')) return;
      stage.dataset.concertShot = artKey || 'stage/' + c.id;
      SS._shots = (SS._shots || 0) + 1;
      SS._lastShot = { key: stage.dataset.concertShot, title: shotTitle, painted: !!artKey, cast: artKey ? 0 : players.length + 1 };
      shot.classList.add('on'); stage.classList.add('dice-shot');
      if (!hold) shotTimer = setTimeout(function () {
        shot.classList.remove('on'); stage.classList.remove('dice-shot');
      }, diceFx.shotSeconds * 1000);
    }
    try {
      if (live) stage.classList.add('performers-live');
      if (event) stage.dataset.concertEvent = event.id;
      // 이베리아의 에스파냐 쪽에서는 포르투갈의 탑과 십자 돛 대신 범선 관람석을 쓴다.
      var backdrop = ['song/concerts/harbor-night'].concat(G.Img.chain.city(c, 'night'), G.Img.chain.bg(c));
      if (sk !== '0es') backdrop.unshift('song/stages/' + rk);
      var bg = G.Img.make(backdrop, 1450, 630, function () {
        var x = document.createElement('canvas'); x.width = 1; x.height = 2;
        var g = x.getContext('2d'); g.fillStyle = '#171538'; g.fillRect(0, 0, 1, 2); return x;
      }, { fit: 'cover' });
      bg.className = 'bg'; stage.insertBefore(bg, stage.firstChild);
      var cast = stage.querySelector('.cast');
      var add = function (chain, label, lead, w, h, role) {
        var box = document.createElement('div'); box.className = 'who' + (lead ? ' lead' : '') + (role ? ' ' + role : '');
        var cv = G.Img.make(chain, w, h, function () { var x = document.createElement('canvas'); x.width = w; x.height = h; return x; }, { fit: 'contain' });
        box.appendChild(cv); var sp = document.createElement('span'); sp.textContent = label; box.appendChild(sp); return box;
      };
      var line = players.map(function (x) {
        var instrument = x.instrument, key = instrument.art && 'song/band/' + instrument.art;
        var art = key && G.Img.has(key) ? key : '';
        var panel = add(art ? [art] : G.Img.chain.mateHalf(x.id), G.MATE[x.id].name + ' · ' + instrument.name, false, 176, 264, instrument.role);
        panel.dataset.instrument = x.part;
        if (art) panel.dataset.instrumentArt = art;
        return panel;
      });
      leadBox = add(G.Img.chain.heroHalf(), s.player.given + ' · 소리', true, 214, 321, 'singer');
      var order = line.slice(0, 1).concat([leadBox]).concat(line.slice(1));
      order.forEach(function (x) { cast.appendChild(x); });
      var wings = ['left', 'right'].map(function (side) {
        var wing = document.createElement('div'); wing.className = 'cd-guest-wing cd-guest-' + side;
        return wing;
      });
      guests.forEach(function (x, i) {
        var label = G.MATE[x.id].name + ' · ' + x.instrument.name;
        var guest = add(G.Img.chain.mateHalf(x.id), label, false, 84, 126, x.instrument.role);
        guest.dataset.guest = x.id; guest.title = label;
        wings[i % 2].appendChild(guest);
      });
      wings.forEach(function (wing) { if (wing.childElementCount) cast.appendChild(wing); });
    } catch (e) { console.error(e); }
    // 음악
    var AU = G.Audio, prev = AU && AU.want;
    try { if (AU && AU.stop) AU.stop(); } catch (e) { /* */ }
    var stopMusic = function () {}, media = null;
    function startDice() {
      if (running) return;
      running = true;
      dice.begin(encore ? diceK.encoreCap : diceK.firstCap, media && media.audio, recordingId, tp.tempo);
    }
    function canPlay() {
      if (!running || finished || awaitingEncore) return false;
      if (media) return media.audio.currentTime > 0 && !media.audio.ended && media.audio.currentTime < media.audio.duration;
      return (Date.now() - t0) / 1000 < total;
    }
    function stopTrack() {
      running = false;
      if (sing) { sing.unbind(); stage.classList.remove('has-singalong'); }
      if (media) { media.stop(); media = null; }
      stopMusic();
      stopMusic = function () {};
    }
    function playGenerated() {
      t0 = Date.now();
      stopMusic = SS.music({ region: rk, seed: hash(c.id + ':' + v + ':' + (t.concerts || 0)), bars: INTRO + lines.length, intro: INTRO, applause: true, voice: true,
        players: players.map(function (x) { return x.id; }), instruments: parts, guests: guests.map(function (x) { return x.instrument.family; }) });
      setLine(-1);
      startDice();
    }
    function startEncore() {
      awaitingEncore = false; encore = true; encoreButton.hidden = encoreButton.disabled = true;
      labelButton(finishButton, '공연 건너뛰기');
      stage.classList.remove('bowing', 'over');
      shot.classList.remove('on');
      stage.classList.remove('dice-shot');
      bowed = false; shown = -2;
      playGenerated();
    }
    function songEnded() {
      if (finished || awaitingEncore) return;
      stopTrack();
      if (!encore && dice.score >= diceK.encoreAt) {
        awaitingEncore = true;
        dice.setTime(1);
        dice.stop('encore');
        stage.classList.add('bowing');
        phaseEl.textContent = G.T('앵콜 공연');
        labelButton(finishButton, '본공연으로 마친다');
        encoreButton.hidden = encoreButton.disabled = false;
      } else finish('time');
    }
    // 무대의 시간
    var phaseEl = stage.querySelector('.phase'),
      curEl = stage.querySelector('.lyric .cur'), prevEl = stage.querySelector('.lyric .prev');
    var t0 = Date.now();
    var timer = null, cheers = rinfo.cheer.slice(), shown = -2, cheered = {}, bowed = false;
    var PHASE = ['첫 소절', '둘째 소절', '셋째 소절', '끝 소절'];
    function setLine(i) {
      if (i === shown) return; shown = i;
      if (live) stage.classList.toggle('surge', i >= 0);
      if (i < 0) { phaseEl.textContent = '길놀이'; prevEl.textContent = ''; curEl.textContent = introCap; curEl.className = 'cur cap'; return; }
      phaseEl.textContent = lines.length === 4 ? PHASE[i] : (i + 1) + '째 소절';
      prevEl.textContent = i > 0 ? lines[i - 1] : '';
      curEl.className = 'cur'; void curEl.offsetWidth; curEl.textContent = '♪ ' + lines[i]; curEl.className = 'cur in';
    }
    function bubble(text, cls, x, y, ms) {
      var ch = document.createElement('div'); ch.className = cls; ch.textContent = text; ch.style.left = x + '%'; ch.style.bottom = y + 'px'; stage.appendChild(ch);
      setTimeout(function () { if (ch.parentNode) ch.parentNode.removeChild(ch); }, ms || 3000);
    }
    function frame() {
      if (finished || awaitingEncore) return;
      if (media) {
        var audio = media.audio, fraction = Number.isFinite(audio.duration) && audio.duration > 0 ? Math.min(1, audio.currentTime / audio.duration) : 0;
        if (fraction > 0) startDice();
        dice.setTime(fraction);
        if (fraction >= diceFx.shotAt) showShot(false);
        if (live) stage.classList.toggle('surge', audio.currentTime > 0);
        phaseEl.textContent = audio.currentTime > 0 ? '공연 중' : '재생 준비';
        if (sing) sing.tick();   // 화면 갱신(requestAnimationFrame)이 멈춘 탭에서도 자막이 따라오게
        return;
      }
      var el = (Date.now() - t0) / 1000;
      dice.setTime(el / total);
      if (el / total >= diceFx.shotAt) showShot(false);
      var li = el < tIntro ? -1 : Math.min(lines.length - 1, Math.floor((el - tIntro) / tLine));
      if (el < tSong) setLine(li);
      if (li >= 1 && !cheered[li] && cheers.length && el - tIntro - li * tLine > tLine * 0.35) { cheered[li] = 1; bubble(cheers.shift(), 'cheer', 8 + Math.random() * 62, 170 + Math.random() * 30, 3000); }   // 둘째 소절부터 추임새
      if (el > tIntro && Math.random() < 0.2) { var nt = document.createElement('div'); nt.className = 'note'; nt.textContent = Math.random() < 0.5 ? '♪' : '♫'; nt.style.left = (40 + Math.random() * 20) + '%'; nt.style.bottom = (330 + Math.random() * 60) + 'px'; stage.appendChild(nt); setTimeout(function () { if (nt.parentNode) nt.parentNode.removeChild(nt); }, 3300); }
      if (el >= tSong && !bowed) {                                 // 인사: 노래가 끝나고 박수
        bowed = true; stage.classList.add('bowing'); phaseEl.textContent = '인사';
        prevEl.textContent = lines[lines.length - 1]; curEl.className = 'cur cap'; curEl.textContent = '(박수가 터진다)';
        bubble(fmt(K.thanks || '고맙습니다!'), 'cheer mine', 34, 412, 2600 * Math.max(0.4, kT));
        if (cheers.length) bubble(cheers.shift(), 'cheer', 60, 190, 2600);
      }
      if (el >= total) songEnded();
    }
    function startPerformance() {
      if (finished || requested) return;
      requested = true;
      if (track && !quick()) media = playRecording(recordingId, songEnded, function () {
        media = null;
        if (sing) { sing.unbind(); stage.classList.remove('has-singalong'); }   // 음원이 없으면 예전처럼 소절 자막
        if (!finished) playGenerated();
      });
      if (media) {
        phaseEl.textContent = '재생 준비'; curEl.textContent = track.title;
        if (sing) { sing.bind(media.audio); stage.classList.add('has-singalong'); }
      } else playGenerated();
      timer = setInterval(frame, 100);
    }
    phaseEl.textContent = G.T('공연 준비');
    function finish(reason) {
      if (finished) return; finished = true; awaitingEncore = false; clearInterval(timer);
      if (reason === 'time') dice.setTime(1);
      dice.stop(reason); stopTrack();
      encoreButton.hidden = encoreButton.disabled = true;
      if (event && reason === 'blank') showShot(true);
      stage.classList.add('bowing', 'over');
      var res = document.createElement('div'); res.className = 'result';
      // 숫자와 단위를 함께 옮긴다. 따로 옮기면 인원 단위 「명」을 왕조 이름으로 읽을 수 있다.
      res.innerHTML = G.T('<h4>{city|이/가} 공연장이 되었다</h4>관객 <b>{crowd}</b>명 · 사례 금화 <b>{gold}</b>닢 · 사교 명성 <b>+{fame}</b><br>선원 피로 −{fatigue} · 규율 +{discipline}', {
        city: U.esc(c.name), crowd: U.num(crowd), gold: U.num(gold), fame: G.Fame ? G.Fame.mul('so', so) : 0, fatigue: K.fatigue, discipline: K.discipline
      }) +
        (learn ? '<br><b>새 노래를 배웠다 — 「' + U.esc(rinfo.song) + '」</b>' : '') +
        '<br><strong>' + G.T('최종 공연 점수 {score}점 · 환호 관객 {n}명', { score: U.num(dice.score), n: dice.fans }) + '</strong>';
      UI.attachDialogArt(res, 'panel');
      stage.appendChild(res);
      labelButton(finishButton, '무대를 정리한다');
    }
    if (G.FX.song && G.FX.song.noWait) finish('time');
    try {
      await win.result;
      if (!finished) finish(awaitingEncore ? 'time' : 'skip');
    } finally {
      clearTimeout(shotTimer);
      clearInterval(timer);
      stopTrack();
      if (sing) sing.dispose();
      dice.dispose();
    }
    try { if (AU && prev && AU.music) AU.music(prev, true); } catch (e) { /* */ }
    // 결과를 치른다
    s.player.gold += gold;
    var gainedSo = G.Fame ? G.Fame.add('so', so) : 0;
    s.fleet.fatigue = Math.max(0, (s.fleet.fatigue || 0) - K.fatigue);
    s.fleet.discipline = Math.min(100, (s.fleet.discipline || 0) + K.discipline);
    var now = today(); t.venues[c.id] = now; t.lastConcert = now; t.concerts = (t.concerts || 0) + 1; t.crowd = (t.crowd || 0) + crowd;
    if (learn) { t.rep.push(sk); UI.toast('새 노래를 배웠다 — 「' + rinfo.song + '」', 'scroll', 4200); }
    G.State.log(c.name + '에서 바닷길 공연을 열었다 — 관객 ' + U.num(crowd) + '명, 사례 ' + U.num(gold) + '닢.');
    if (event) {
      var seen = t.concertEvents || (t.concertEvents = {});
      seen[event.id] = now;
      G.State.log('「' + D.title + '」 — ' + event.data.title);
      await play(event.data.after, { city: c });
    }
    if (inCity() && G.Game.cityHud) { try { G.Game.cityHud(); } catch (e) { console.error(e); } }   // 「이 도시에서 할 일」을 다시 그린다
    if (G.Audio && G.Audio.sfx) G.Audio.sfx('coin');
    G.Game.refreshHud();
    // 맺는 말: 흩어지는 사람들 한 줄 · 동료 한 마디 · 공연 뒤 사건
    var bt = (D.beats || []).filter(function (x) { return ready(x, 'concert', { city: c }); })[0];
    if (!bt) {
      var outs = (K.close || []); if (outs.length) await UI.say(fmt(outs[(t.concerts - 1) % outs.length]), {});
      var cand = D.concert.after.filter(function (x) { return aboard(x[0]); });
      if (cand.length) { var pickL = cand[Math.floor(Math.random() * cand.length)]; await UI.say(pickL[1], mateWho(pickL[0])); }
    } else await run(bt, { city: c, concertArt: artKey });
    return { crowd: crowd, gold: gold, so: gainedSo, learn: learn, score: dice.score, cheering: dice.fans };
  };

  // ================================================================ 수첩 「소영의 지도」
  function landCanvas(w, h) {
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var ctx = cv.getContext('2d'), N = 72, Sx = -56, step = 3;
    ctx.fillStyle = '#efe2c2'; ctx.fillRect(0, 0, w, h);
    if (G.Geo && G.Geo.isLand) for (var y = 0; y < h; y += step) for (var x = 0; x < w; x += step) {
      var lon = -180 + (x + step / 2) / w * 360, lat = N - (y + step / 2) / h * (N - Sx);
      if (G.Geo.isLand(lon, lat)) { ctx.fillStyle = ((x * 7 + y * 13) % 5) ? '#c9ae7d' : '#bea172'; ctx.fillRect(x, y, step, step); }
    }
    var age = ctx.createRadialGradient(w / 2, h / 2, h / 4, w / 2, h / 2, w / 1.7);
    age.addColorStop(0, 'rgba(90,55,20,0)'); age.addColorStop(1, 'rgba(90,55,20,.32)'); ctx.fillStyle = age; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#765932'; ctx.lineWidth = 2; ctx.strokeRect(4, 4, w - 8, h - 8);
    return { cv: cv, px: function (lon, lat) { return [(lon + 180) / 360 * w, (N - lat) / (N - Sx) * h]; } };
  }
  SS.mapCanvas = function (w, h, host) {
    var m = landCanvas(w, h), ctx = m.cv.getContext('2d'), s = S(), t = T();
    var font = '"Nanum Myeongjo", "Noto Serif KR", serif';
    function label(tx, x, y, col, size) { ctx.font = '700 ' + (size || 12) + 'px ' + font; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(245,236,214,.92)'; ctx.strokeText(tx, x, y); ctx.fillStyle = col; ctx.fillText(tx, x, y); }
    var home = G.CITY_DATA[D.home], hp = m.px(home.lon, home.lat);
    // 지나온 표시를 점선으로 잇는다
    var pts = (D.marks || []).map(function (mk) { var d = G.DISC[mk[0]]; if (!d) return null; var pos = d.lon != null ? d : G.CITY_DATA[d.city]; return { id: mk[0], d: d, p: m.px(pos.lon, pos.lat), found: G.Disc.foundByMe(mk[0]) }; }).filter(Boolean);
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(120,40,30,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hp[0], hp[1]);
    pts.filter(function (x) { return x.found; }).forEach(function (x) { ctx.lineTo(x.p[0], x.p[1]); }); ctx.stroke(); ctx.setLineDash([]);
    var mist = ctx;
    if (host) {
      host.style.maxWidth = w + 'px';
      m.cv.style.width = '100%'; m.cv.style.height = 'auto';
      host.appendChild(m.cv);
      var layers = G.DiscoverySign.paperLayers(m.cv, w, h);
      layers.ground.drawImage(m.cv, 0, 0);
      ctx.clearRect(0, 0, w, h);
      mist = layers.mist;
      mist.canvas.hidden = pts.every(function (x) { return x.found; });
    }
    pts.forEach(function (x) {
      if (!x.found) { G.DiscoverySign.draw(mist, x.d, x.p[0], x.p[1], G.FX.discoverySign.chartMin); return; }
      ctx.beginPath(); ctx.arc(x.p[0], x.p[1], 5, 0, 7); ctx.fillStyle = '#8a1c10'; ctx.fill();
      label(x.d.name.split(' ')[0], x.p[0], x.p[1] - 9, '#5a160c', 11);
    });
    ctx.beginPath(); ctx.arc(hp[0], hp[1], 6, 0, 7); ctx.fillStyle = '#1e3552'; ctx.fill(); label('한산도', hp[0] + 2, hp[1] + 18, '#1e3552', 12);
    if (t && t.flags && t.flags.metMateus != null) { var lp = m.px(G.CITY_DATA[0].lon, G.CITY_DATA[0].lat); ctx.fillStyle = '#b0306a'; ctx.font = '16px serif'; ctx.textAlign = 'center'; ctx.fillText('♥', lp[0], lp[1] + 5); label('다시 올 곳', lp[0], lp[1] + 20, '#8a2050', 11); }
    if (t && t.end) { var ad = G.DISC[D.endDisc], ap = m.px(ad.lon, ad.lat); label('♪ 마지막 소절', ap[0], ap[1], '#1f5a34', 12); }
    return m.cv;
  };
  SS.page = function (el) {
    var s = S(), t = T(); if (!t) { el.innerHTML = '<div class="muted">이야기 모드가 아니다.</div>'; return; }
    var rows = (D.marks || []).map(function (mk) {
      var d = G.DISC[mk[0]], found = G.Disc.foundByMe(mk[0]), hinted = !!s.hints[mk[0]];
      var st = found ? '<span class="tag good-text">고쳐 씀</span>' : hinted ? '<span class="tag warn-text">단서 있음</span>' : '<span class="tag">?</span>';
      return '<tr><td><b>' + U.esc(d ? d.name : mk[0]) + '</b><div class="muted" style="font-size:13px">' + U.esc(mk[3]) + '</div></td>' +
        '<td style="font-size:14px">' + U.esc(mk[1]) + (found ? '<div style="color:#8a1c10;margin-top:3px">✎ ' + U.esc(mk[2]) + '</div>' : '') + '</td><td>' + st + '</td></tr>';
    }).join('');
    var mates = ['sy_hwanggyu', 'sy_woldam', 'sy_imcheosa', 'gyeonwoo', 'jiknyeo', 'jina', 'sy_malindi', 'sy_hook'].map(function (id) {
      var m = G.MATE[id]; return m ? '<span class="tag' + (aboard(id) ? ' good-text' : '') + '" style="margin:2px">' + U.esc(m.name) + (aboard(id) ? '' : ' …') + '</span>' : '';
    }).join('');
    var rep = ['<b>「' + U.esc(D.concert.regions.kr.song) + '」</b>'].concat(repNames()).concat(['<b>「' + U.esc(t.end ? D.song.name : D.song.unfinished) + '」</b>']).join(' · ');
    var voice = voiceLost() ? '<div class="bad-text" style="margin-top:6px">목소리가 아직 돌아오지 않았다' + (voiceReady() ? ' — 항구에 들르면 무언가 달라질지도' : '') + '</div>' : '';
    var g = SS.guide();
    el.innerHTML = '<div class="grid2" style="grid-template-columns:560px 1fr;gap:22px"><div>' +
      '<div class="song-map" title="도현의 지도 — 소영이 고쳐 쓰는 중"></div>' +
      '<div class="muted" style="font-size:14px;line-height:1.6;margin-top:8px">「가게 되면 내 대신 보고 와 줘.」 — 물음표는 아직 가 보지 못한 곳, 붉은 점은 소영이 직접 보고 고쳐 쓴 곳.</div>' +
      '<div class="sep"></div><h4 style="margin:0 0 6px">바닷길 공연</h4><div style="font-size:15px;line-height:1.7">' + G.T('공연 <b>{shows}</b>번 · 관객 <b>{crowd}</b>명 · 공연장이 된 도시 <b>{cities}</b>곳<br>부를 수 있는 노래 — ', {
        shows: t.concerts || 0, crowd: U.num(t.crowd || 0), cities: Object.keys(t.venues || {}).length
      }) + rep + voice + '</div>' +
      '<div class="sep"></div><h4 style="margin:0 0 6px">함께 가는 사람</h4><div>' + mates + '</div>' +
      (done('a3_stow') && G.Img && G.Img.has(CUTS.imcheosa_unmask[0]) ? '<button class="btn" data-song-unmask style="margin-top:10px">선창의 임처사 — 특별 원화</button> ' : '') +
      (aboard('sy_hook') && G.Img && G.Img.has('song/cuts/hook_piano') ? '<button class="btn" data-song-piano style="margin-top:10px">후크의 밤 연주 — 특별 원화</button>' : '') +
      '</div><div>' +
      (g ? '<div style="margin-bottom:10px"><b>지금 할 일</b> — ' + g + '</div>' : (t.end ? '<div style="margin-bottom:10px"><b>' + U.esc(D.song.name) + '</b> — 「' + U.esc(D.song.last) + '」</div>' : '')) +
      '<h4 style="margin:0 0 8px">도현 아저씨의 지도 <small class="muted">찾은 곳은 소영의 글씨로 고쳐 쓴다</small></h4>' +
      '<table class="tbl"><tr><th>곳</th><th>아저씨의 메모 · 소영의 글씨</th><th></th></tr>' + rows + '</table></div></div>';
    var unmask = el.querySelector('[data-song-unmask]'); if (unmask) unmask.onclick = function () { SS.cut('imcheosa_unmask'); };
    var piano = el.querySelector('[data-song-piano]'); if (piano) piano.onclick = function () { SS.cut('hook_piano'); };
    try { SS.mapCanvas(560, 300, el.querySelector('.song-map')); } catch (e) { console.error(e); }
  };

  // ================================================================ 게임 함수 감싸기
  function wrap(obj, name, fn) { var orig = obj && obj[name]; if (typeof orig !== 'function') return; obj[name] = fn(orig); obj[name]._song = true; }
  function install() {
    var DS = G.Disc, SP = G.Sponsor;
    if (DS) {
      wrap(DS, 'available', function (orig) { return function (d) { if (d && d.song && !T()) return false; return orig.apply(this, arguments); }; });
      wrap(DS, 'addHint', function (orig) { return function (id) { var d = G.DISC[id]; if (d && d.song && !T()) return false; return orig.apply(this, arguments); }; });
      wrap(DS, 'checkLand', function (orig) {
        return function () {
          var r = orig.apply(this, arguments);
          if (r && !T()) { if (r.hits) r.hits = r.hits.filter(function (d) { return !d.song; }); if (r.near && r.near.song) { r.near = null; r.nearDist = 99; } }
          return r;
        };
      });
      wrap(DS, 'find', function (orig) {
        return async function (d) {
          var r = await orig.apply(this, arguments);
          if (r !== false && T() && d) { try { await SS.onFind(d); } catch (e) { console.error(e); } }
          return r;
        };
      });
    }
    if (SP) wrap(SP, 'report', function (orig) {
      return async function () {
        var r = await orig.apply(this, arguments);
        try { var c = curCity(); if (T() && T().prologue && c && inCity()) await cityBeat(c, { report: true }); } catch (e) { console.error(e); }
        return r;
      };
    });
    if (SP) wrap(SP, 'present', function (orig) { return function (sp) { if (sp && sp.song && (!T() || T().noSponsor)) return false; return orig.apply(this, arguments); }; });
    if (G.Frontier) wrap(G.Frontier, 'mateReady', function (orig) { return function (m, y) { if (m && m.song && !T() && !(G.Story && G.Story.freeRecruit(m, y))) return false; return orig.apply(this, arguments); }; });
    // 조선 사람 제독
    if (R) {
      wrap(R, 'nationName', function (orig) { return function (n) { return n === 'KR' ? '조선' : orig.apply(this, arguments); }; });
      wrap(R, 'nativeLang', function (orig) { return function (n) { return n === 'KR' ? 14 : orig.apply(this, arguments); }; });
      wrap(R, 'isHomeNation', function (orig) { return function (c) { var s = S(); if (s && s.song && s.player.nation === 'KR') return (R.cityOwner ? R.cityOwner(c) : c.nation) === '조선'; return orig.apply(this, arguments);   /* 이 이야기에서만 — 만든 제독은 G.NATIONS.KR */ }; });
    }
    // 명나라 항구: 사또가 준 노인(路引)으로 든다
    var C = G.Scenes && G.Scenes.city;
    // 도입부를 마치기 전에는 떠나지 않는다 (항구는 SS.enter 가 먼저 막지만, 다른 길로 출항을 눌러도)
    if (C && C.B && C.B.harbor) wrap(C.B.harbor, 'depart', function (orig) {
      return async function () {
        var t = T();
        if (t && !t.prologue) { var ln = ((D.prologue || {}).notYet || {}).depart; if (ln) await UI.say(fmt(ln[1]), who(ln[0])); return false; }
        return orig.apply(this, arguments);
      };
    });
    if (C) wrap(C, 'entryCheck', function (orig) { return function (c) { var r = orig.apply(this, arguments), t = T(); if (r && r.reason === 'closed' && t && t.pass && isMing(c)) return null; return r; }; });
  }
  function boot() { try { install(); } catch (e) { console.error(e); } }
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot); else boot();
})(window.G = window.G || {});
