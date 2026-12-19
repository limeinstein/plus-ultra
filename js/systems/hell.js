/* 헬 난이도 (G.Hell) — 2026-12-11 사용자 요청. 조정값: js/data/base.js G.BALANCE.hell
   settings.diff === 'hell'일 때만 움직인다. 다른 난이도에서는 모든 배수가 1, 모든 판정이 「아무 일 없음」이다.

   ■ 적: 해적의 빈도·배 수·선원·포문·내구가 늘고(sea.js · battle.js), 뭍의 우연한 만남이 잦아지며 적 머릿수·힘이 는다(land.js · landwar.js).
   ■ 도시: 잠입 가망이 줄고(sneak.js), 교섭 비용(성문 수비대장·해적 통행료·도적·반란 교섭금)이 는다(H.cost).
   ■ 반란: 선원 반란 조건이 느슨해지고, 바다에서 충성이 낮은 부하가 들고일어난다(H.rebelToday → H.mateMutiny, sea.js crises).
   ■ 죽음 (모두 H.tick이 창 틈에 처리 — 부르는 쪽의 흐름이 끝난 뒤):
     · 바다에서 선원이 죽은 날, 부하마다 mateDeath 가능성으로 함께 죽는다 (H.crewDied → 부하 죽음)
     · 일기토에서 지면 싸운 사람이 죽는다 — 제독이면 게임 오버, 대신 싸운 부하면 그 부하 (duel.js)
     · 유적 장치를 못 풀면(포기는 무사)·포카에서 한 판이라도 지면·낚시에서 고기를 놓치면 제독이 죽는다
     · 뭍에서 탐험대가 다 쓰러져 제독 혼자 남으면 죽는다 (land.js returnToBase)
     · 해전에서 지면(lose·기함 상실) battleDeath 가능성으로 죽는다 (battle.js finish)
     제독의 죽음은 대를 잇지 않고 곧바로 「항해의 끝」(게임 오버).
   ■ 부하 월급: 1000 이하면 +1000, 넘으면 ×3 (rules.js R.mateWage) · 자연재해 피해 ×3 · 연애 호감 ÷3
   ■ 저장: 자동 저장 없음(state.js), 항해 일지는 모국 또는 작위를 받은 나라의 여관에서만 (H.canSave — city/misc.js)
   ■ 계약을 못 지키면 옥에 갇힌다: 후원자 계약·작은 일거리는 그 자리에서, 조합 의뢰는 다음에 도시에 들어갈 때 붙잡힌다.
   ■ 오래 함께한 부하 (2026-12-11): retireYears(30)년 넘게 함께한 부하는 항구에 들어올 때마다(입항 번호 R.stayNo) 한 사람씩 내린다 — 가장 오래된 사람부터, 한 번에 한 명.
     늙어 내리는 부하·죽는 부하 사건(js/systems/mateleave.js)은 leaveYears(20)년부터, 한 해·평생 횟수·사이 날·선실·위기 뒤 쉼 제한 없이 (MLV.weight·newMonth가 H.on을 본다).
   ■ 저장: s.hell = { dead: {cause, why} | null, pend: [{t:'mate', id, why} | {t:'jail', kind, name}], rebelAt, retiredPv: 마지막으로 하선을 살핀 입항 번호 } */
(function (G) {
  'use strict';
  var H = G.Hell = {}, U = G.U;
  function S() { return G.Game && G.Game.state; }
  function K() { return (G.BALANCE && G.BALANCE.hell) || {}; }
  function UI() { return G.UI; }
  function hs() { var s = S(); if (!s.hell) s.hell = { dead: null, pend: [] }; if (!s.hell.pend) s.hell.pend = []; return s.hell; }
  function tut() { return !!(G.Tutorial && G.Tutorial.active && G.Tutorial.active()); }

  H.on = function (s) { s = s || S(); return !!(s && s.settings && s.settings.diff === 'hell'); };
  /** 헬일 때 조정값(없으면 d, 그것도 없으면 1), 아니면 1 */
  H.k = function (key, d) { if (!H.on()) return 1; var v = K()[key]; return v == null ? (d == null ? 1 : d) : v; };
  /** 교섭 비용 */
  H.cost = function (n) { return H.on() ? Math.round(n * (K().costK || 1)) : n; };
  /** 연애 호감 */
  H.aff = function (n) { return H.on() && n > 0 ? Math.round(n / (K().affK || 1) * 100) / 100 : n; };
  /** 부하 월급 */
  H.wage = function (w) {
    if (!H.on() || !(w > 0)) return w;
    var W = K().wage || { line: 1000, add: 1000, mul: 3 };
    return w <= W.line ? w + W.add : Math.round(w * W.mul);
  };
  /** 이 미니게임·일기토에서 지면 죽는가 */
  H.deadly = function (kind) { return H.on() && !tut() && !!(K().deadly || {})[kind]; };
  /** 지금 죽음이 기다리고 있는가 (저장을 막는다) */
  H.doomed = function () { var s = S(); return !!(s && s.hell && s.hell.dead); };

  // ---------------------------------------------------------------- 해적 · 뭍의 적
  H.pirateN = function (n) { if (!H.on()) return n; return Math.min(K().pirateShipMax || 6, n + (K().pirateShips || 0)); };
  /** 해전의 해적선 한 척을 세게 (battle.js enemyFleet) — t: G.SHIP 자료 */
  H.pirateShip = function (sh, t) {
    if (!H.on() || !sh) return sh;
    var k = K();
    sh.crew = Math.min(sh.crewMax || sh.crew, Math.round(sh.crew * (k.pirateCrew || 1)));
    if (sh.guns && t && t.ports > 0) sh.guns.n = Math.min(t.ports, Math.max(1, Math.round(sh.guns.n * (k.pirateGuns || 1))));
    sh.hp = sh.maxHp = Math.round(sh.maxHp * (k.pirateHp || 1));
    return sh;
  };
  H.landN = function (n) { return H.on() ? Math.max(1, Math.round(n * (K().landN || 1))) : n; };
  /** 육상전 적 부대의 힘 (landwar.js) */
  H.landFoes = function (foes) { if (!H.on() || !foes) return; var k = K().landPow || 1; foes.forEach(function (u) { if (u && u.pow) u.pow = Math.round(u.pow * k * 100) / 100; }); };
  /** 선원 반란 조건 (sea.js crises) */
  H.mutiny = function (MU) {
    if (!H.on()) return MU;
    var m = K().mutiny || {};
    return { discipline: Math.max(MU.discipline, m.discipline || 0), fatigue: Math.min(MU.fatigue, m.fatigue == null ? MU.fatigue : m.fatigue), chance: MU.chance * (m.chanceK || 1), cooldown: MU.cooldown };
  };

  // ---------------------------------------------------------------- 잠입 (sneak.js SN.chance)
  H.sneak = function (p, parts) {
    if (!H.on()) return p;
    var dv = -Math.round(p * (1 - (K().sneak == null ? 1 : K().sneak)) * 100) / 100;
    if (dv < 0) parts.push(['헬 — 어디나 경비가 삼엄하다', dv]);
    return p + dv;
  };

  // ---------------------------------------------------------------- 저장 (city/misc.js INN.canSave)
  /** 이 도시를 다스리는 나라에서 작위를 받았는가 */
  H.titledAt = function (c) {
    var s = S(), R = G.R; if (!c || !s || !s.court || !s.court.titles || !G.COURT) return false;
    var own = R.cityOwner(c);
    return Object.keys(s.court.titles).some(function (k) { var r = G.COURT.realms[k]; return s.court.titles[k] > 0 && r && (r.lands || []).indexOf(own) >= 0; });
  };
  H.canSave = function (c) { if (H.doomed()) return false; return G.R.isHomeNation(c) || H.titledAt(c); };

  // ---------------------------------------------------------------- 부하의 죽음
  /** 죽거나 반란을 일으킬 수 있는 부하인가 — 아내·남편·동생·이야기의 사람은 빼고 */
  function mortal(m) {
    var s = S(), d = m && G.MATE[m.id]; if (!d) return false;
    if (m.id === s.player.wife || d.sib || d.minor) return false;
    if (G.Husbands && G.Husbands.is && G.Husbands.is(m.id)) return false;
    if (G.Wives && G.Wives.of && G.Wives.of(m.id)) return false;
    if (G.MateLeave && G.MateLeave.storyMate && G.MateLeave.storyMate(m.id)) return false;
    return true;
  }
  H.mortal = mortal;
  /** 바다에서 선원 n명이 죽은 날 (sea.js runDay·폭풍) — 부하마다 mateDeath 가능성 */
  H.crewDied = function (n, why) {
    if (!H.on() || tut() || !(n > 0)) return 0;
    var s = S(), o = hs(), p = K().mateDeath || 0, k = 0;
    s.mates.forEach(function (m) {
      if (!mortal(m) || o.pend.some(function (x) { return x.t === 'mate' && x.id === m.id; })) return;
      if (U.chance(p)) { o.pend.push({ t: 'mate', id: m.id, why: why || 'crew' }); k++; }
    });
    return k;
  };
  function speaker(id) { var d = G.MATE[id]; return { name: d.name, portrait: G.Scenes.mateSpec(id), half: G.Img.chain.mateHalf ? G.Img.chain.mateHalf(id) : null, lang: 3 }; }
  var MATE_WHY = {
    crew: ['{name:이/가} 쓰러진 선원들을 돌보다 같은 병에 걸려 숨을 거두었다.', '{name:이/가} 굶주림과 병을 이기지 못하고 해먹에서 일어나지 못했다.', '{name:이/가} 마지막 물을 선원에게 건네고 눈을 감았다.'],
    storm: ['{name:이/가} 폭풍 속에서 밧줄을 붙잡다 파도에 휩쓸려 사라졌다.'],
    duel: ['{name:이/가} 일기토에서 쓰러진 채 끝내 일어나지 못했다.']
  };
  function fillName(t, id) { var nm = G.MATE[id].name; return t.replace(/\{name:([^}]+)\}/g, function (_, j) { return U.j(nm, j); }).replace(/\{name\}/g, nm); }
  /** 부하를 죽음으로 함대에서 뺀다 (이별 기록은 G.MateLeave와 같은 꼴) */
  H.killMate = function (id, line) {
    var s = S(), d = G.MATE[id]; if (!d || !s.mates.some(function (m) { return m.id === id; })) return false;
    if (G.MateLeave && G.MateLeave.leaveNow) G.MateLeave.leaveNow(id, 'death');
    else { s.mates = s.mates.filter(function (m) { return m.id !== id; }); s.flags['gone_' + id] = 1; }
    if (G.Cabins && G.Cabins.tidy) try { G.Cabins.tidy(); } catch (e) { console.error(e); }
    if (line) G.State.log(line);
    return true;
  };
  async function playMates(list) {
    var s = S(), rows = [];
    list.forEach(function (x) {
      if (!s.mates.some(function (m) { return m.id === x.id; })) return;
      var t = fillName(U.pick(MATE_WHY[x.why] || MATE_WHY.crew), x.id);
      if (H.killMate(x.id, t)) rows.push({ id: x.id, t: t });
    });
    if (!rows.length) return;
    if (G.Audio) try { G.Audio.sfx('drop'); } catch (e) { /* 소리 없음 */ }
    await UI().alert(rows.map(function (r) { return '<div style="margin:6px 0">' + U.esc(r.t) + '</div>'; }).join('') +
      '<div class="muted" style="margin-top:10px;font-size:15px">헬 — 선원이 죽어 나가는 바다에서는 부하도 살아남지 못한다.</div>', '부하를 잃었다');
    if (G.Game.refreshHud) G.Game.refreshHud();
  }

  // ---------------------------------------------------------------- 제독의 죽음
  var DEATH = {
    duel: ['칼끝이 가슴을 꿰뚫었다. 제독은 다시 일어나지 못했다.', 'mutiny'],
    puzzle: ['장치가 무너져 내리며 유적이 일행을 삼켰다. 제독은 돌 더미 아래에 잠들었다.', 'abandoned'],
    poker: ['판돈을 갚지 못한 그날 밤, 제독은 술집 뒷골목에서 칼을 맞았다.', 'mutiny'],
    fishing: ['거대한 고기가 줄을 끌고 깊은 곳으로 내달렸다. 줄을 놓지 못한 제독은 뱃전 너머로 사라졌다.', 'peace_sea'],
    alone: ['탐험대가 모두 쓰러졌다. 홀로 남은 제독은 끝내 돌아갈 길을 찾지 못했다.', 'abandoned'],
    pirate: ['배가 불타며 가라앉는다. 제독은 마지막까지 기함의 갑판을 떠나지 않았다.', 'pirate'],
    navy: ['군함의 포탄이 기함의 고물을 부쉈다. 제독은 깃발과 함께 바다에 잠겼다.', 'navy']
  };
  /** 제독의 죽음을 맡겨 둔다 — H.tick이 창 틈에 「항해의 끝」을 띄운다 */
  H.kill = function (why) {
    if (!H.on() || tut()) return false;
    var o = hs(); if (o.dead) return true;
    o.dead = { why: why, cause: (DEATH[why] || [null, 'peace_sea'])[1] };
    return true;
  };
  /** 미니게임·일기토에서 졌다. mate: 대신 싸운 부하(일기토) — 그 부하가 죽는다. 제독이 죽으면 true */
  H.lost = function (kind, mate) {
    if (!H.deadly(kind)) return false;
    if (mate && mate.id) { var o = hs(); if (mortal(mate) && !o.pend.some(function (x) { return x.t === 'mate' && x.id === mate.id; })) o.pend.push({ t: 'mate', id: mate.id, why: 'duel' }); return false; }
    return H.kill(kind);
  };
  /** 뭍에서 탐험대가 다 쓰러졌다 (land.js returnToBase(wiped)) — 죽음을 맡겼으면 true */
  H.alone = function () {
    if (!H.on() || tut()) return false;
    UI().toast('탐험대가 모두 쓰러졌다. 제독 혼자 남았다…', 'skull', 5000);
    return H.kill('alone');
  };
  /** 해전에서 졌다 (battle.js finish) */
  H.battleLost = function (npc) {
    if (!H.on() || tut() || !npc || npc.olympianTrial || npc.tut) return false;
    if (U.chance(K().battleDeath == null ? 0.8 : K().battleDeath)) return H.kill(npc.kind === 'navy' ? 'navy' : 'pirate');
    UI().toast('헬 — 부서진 배 조각을 붙잡고 간신히 목숨을 건졌다.', 'skull', 5500);
    return false;
  };
  /** 지면 죽는 미니게임을 시작하기 전에 묻는다 — 그만두면 false */
  H.warn = async function (kind) {
    if (!H.deadly(kind)) return true;
    var t = { poker: '헬 — 이 술집의 포카는 목숨을 건 내기다. 한 판이라도 지면 살아서 나가지 못한다.', fishing: '헬 — 고기를 한 번이라도 놓치면 줄에 끌려 바다에 빠진다.' }[kind] || '헬 — 지면 목숨을 잃는다.';
    return UI().confirm(t + '<br>그래도 하겠습니까?', '한다', '그만둔다');
  };
  async function die() {
    var s = S(), o = hs(), dd = o.dead, row = DEATH[dd.why] || ['제독의 항해가 여기서 끝났다.', dd.cause];
    o.pend = []; dd.done = true;   // 한 번만 (저장은 계속 막힌다 — H.doomed)
    G.State.log(row[0]);
    await UI().alert('<div style="font-size:19px;line-height:1.7">' + U.esc(row[0]) + '</div><div class="muted" style="margin-top:10px">헬 — 뒤를 이을 사람 없이 항해가 끝난다.</div>', '제독의 죽음');
    if (G.Ending) {
      if (G.Ending.noteDeath) G.Ending.noteDeath(dd.cause);
      s.player.deathScene && (s.player.deathScene.shown = true);
      await G.Ending.show('death', dd.cause);
    }
  }

  // ---------------------------------------------------------------- 계약을 어기면 옥살이
  var JAIL_WHY = { sponsor: '후원자와의 계약 「{name}」을 지키지 못한 죄', errand: '맡은 일거리 「{name}」을 끝내지 못한 죄', quest: '조합 의뢰 「{name}」을 저버린 죄' };
  /** 바로 옥에 갇힌다 (후원자 계약·작은 일거리 — 궁정·저택에서) */
  H.breach = async function (kind, name) {
    if (!H.on() || tut()) return false;
    await H.jail(kind, name);
    return true;
  };
  /** 다음에 도시에 들어갈 때 붙잡힌다 (조합 의뢰 — 날이 지나며 거둬들여지거나 포기할 때) */
  H.queueBreach = function (kind, name) {
    if (!H.on() || tut()) return false;
    hs().pend.push({ t: 'jail', kind: kind, name: name });
    return true;
  };
  H.jail = async function (kind, name) {
    var s = S(), p = s.player, J = K().jail || {}, rg = J[kind] || [30, 60], days = U.ri(rg[0], rg[1]);
    var why = (JAIL_WHY[kind] || '계약 「{name}」을 어긴 죄').replace('{name}', name || '계약').replace(/「([^」]*)」을/, function (m, x) { return '「' + x + '」' + U.jx(x, '을/를'); });
    p.jailed = (p.jailed || 0) + 1;
    var lost = Math.round((p.fame || 0) * (J.fame || 0));
    if (lost) { if (G.Fame) lost = -G.Fame.add(null, -lost); else p.fame -= lost; }
    if (G.Audio) try { G.Audio.sfx('drop'); } catch (e) { /* 소리 없음 */ }
    await UI().alert(U.esc(why) + '로 붙잡혔다.<br>' + days + '일 동안 옥에 갇힌다.', '투옥');
    await UI().fade(function () { return G.Game.passDays(days, true); });
    if (G.Life && G.R.age && G.Life.maxAge && G.R.age() >= G.Life.maxAge() && !(G.EraEnd && G.EraEnd.over(s))) {
      await UI().say('돌벽 안에서 긴 세월을 보낸 제독은 끝내 아침의 빛을 보지 못했다.', {});
      return G.Family.retire(true, 'prison');
    }
    G.State.log(why + '로 ' + days + '일 동안 옥살이를 했다.' + (lost ? ' (명성 −' + lost + ')' : ''));
    await UI().alert(days + '일 만에 옥에서 풀려났다.' + (lost ? '<br>명성 −' + U.num(lost) : ''), '석방');
    if (G.Game.refreshHud) G.Game.refreshHud();
  };

  // ---------------------------------------------------------------- 충성이 낮은 부하의 반란 (sea.js crises — 바다의 하루)
  /** 오늘 들고일어날 부하 (없으면 null) — 충성이 가장 낮은 사람 */
  H.rebelToday = function () {
    if (!H.on() || tut()) return null;
    var s = S(), o = hs(), k = K();
    if (o.rebelAt != null && s.day < o.rebelAt) return null;
    var c = s.mates.filter(function (m) { return mortal(m) && !m.devoted && (m.loyal == null ? 70 : m.loyal) < (k.rebelLoyal || 35) && !(G.R.mateHurt && G.R.mateHurt(m)); })
      .sort(function (a, b) { return (a.loyal || 0) - (b.loyal || 0); })[0];
    if (!c || !U.chance(k.rebelChance || 0)) return null;
    o.rebelAt = s.day + (k.rebelCooldown || 30);
    return c;
  };
  /** 반란자가 선원·배를 데리고 떠난다 */
  function rebelGone(m, crewK) {
    var s = S(), f = s.fleet, d = G.MATE[m.id], gone = Math.max(1, Math.round(f.crew * crewK)), ship = null;
    f.crew = Math.max(1, f.crew - gone);
    if (f.ships.length > 1) { ship = f.ships[f.ships.length - 1]; f.ships.splice(f.ships.length - 1, 1); }
    if (G.MateLeave && G.MateLeave.leaveNow) G.MateLeave.leaveNow(m.id, 'other', 'mutiny', { why: '반란을 일으키고' });
    else s.mates = s.mates.filter(function (x) { return x.id !== m.id; });
    if (G.Cabins && G.Cabins.tidy) try { G.Cabins.tidy(); } catch (e) { console.error(e); }
    if (G.R.tidyCaptains) G.R.tidyCaptains();
    if (G.Scenes.city && G.Scenes.city.B && G.Scenes.city.B.harbor && G.Scenes.city.B.harbor.trimCrew) G.Scenes.city.B.harbor.trimCrew();
    var t = d.name + U.jx(d.name, '이/가') + ' 선원 ' + gone + '명' + (ship ? '과 ' + ship.name + '호' : '') + U.jx(ship ? ship.name + '호' : '명', '을/를') + ' 데리고 떠났다.';
    G.State.log(t);
    return t;
  }
  H.mateMutiny = async function (m) {
    var s = S(), f = s.fleet, d = G.MATE[m.id], sp = speaker(m.id), k = K();
    await UI().say(U.pick(['당신 밑에서 이 바다를 더는 못 건너겠소! 이 배는 이제 내가 몬다!', '선원들은 이미 내 편이오. 순순히 키를 넘기시오!', '굶주리고 지친 사람들을 언제까지 끌고 다닐 셈이오? 오늘로 끝이오!']), sp);
    var px = G.Games && G.Games.proxy ? G.Games.proxy() : null; if (px && px.id === m.id) px = null;
    var pd = px && G.MATE[px.id], pay = H.cost(f.crew * 5 + G.R.mateWage(m.id) * 3);
    var opts = [{ label: '금화를 내밀어 달랜다 (금화 ' + U.num(pay) + '닢)', value: 'pay', dis: s.player.gold < pay },
      { label: '말로 설득한다 (말솜씨·매력)', value: 'talk' },
      { label: d.name + U.jx(d.name, '과/와') + ' 일기토로 결판을 낸다', value: 'duel' }];
    if (pd) opts.push({ label: '부관 ' + pd.name + '에게 일기토를 맡긴다', value: 'proxy' });
    var v = await UI().ask(d.name + U.jx(d.name, '이/가') + ' 반란을 일으켰다! (충성 ' + Math.round(m.loyal || 0) + ')', opts, G.Scenes.mateSpeaker('first'));
    if (v === 'pay' && s.player.gold >= pay) {
      s.player.gold -= pay; G.R.setLoyal(m, Math.max(m.loyal || 0, 45));
      await UI().say('…좋소, 이번만은 칼을 거두겠소. 다음은 없을 거요.', sp);
      UI().toast(d.name + U.jx(d.name, '이/가') + ' 금화 ' + U.num(pay) + '닢을 받고 물러섰다. (충성 ' + Math.round(m.loyal) + ')', 'coin', 5000);
      return;
    }
    if (v === 'talk' || v === 'pay') {
      var ok = U.chance(0.25 + G.R.skill('speech') * 0.1 + G.R.stat('cha') / 300);
      if (G.Growth) G.Growth.persuade(ok, ok ? '설득 경험 — 반란을 일으킨 부하를 달랬다' : null);
      if (ok) { G.R.setLoyal(m, (m.loyal || 0) + 20); await UI().say('…제독의 말이 맞소. 내가 성급했소.', sp); UI().toast(d.name + U.jx(d.name, '을/를') + ' 설득했다. (충성 ' + Math.round(m.loyal) + ')', 'people', 5000); return; }
      await UI().say('말로는 이제 아무것도 안 바뀌오. 잘 있으시오, 제독.', sp);
      await UI().alert(rebelGone(m, k.rebelCrew || 0.25), '반란');
      return;
    }
    // 일기토 — 지면 싸운 사람이 죽는다 (duel.js → H.lost)
    var mf = G.Games.mateFighter(m);
    var foe = { name: d.name, portrait: mf.portrait, look: 'rival', str: Math.round((mf.maxHp - 60) / 0.6), atk: mf.atk, def: mf.def, skill: mf.sword, mar: mf.mar, int: mf.int, cha: mf.cha, style: mf.style };
    var res = await G.Games.duel(foe, v === 'proxy' ? { mate: px, place: 'deck' } : { place: 'deck' });
    if (res === 'win') {
      f.discipline = Math.min(100, f.discipline + 30);
      H.killMate(m.id, d.name + U.jx(d.name, '이/가') + ' 반란을 일으켰다가 일기토에서 쓰러졌다.');
      await UI().alert(d.name + U.jx(d.name, '이/가') + ' 갑판 위에 쓰러졌다. 선원들은 말없이 제자리로 돌아갔다. (규율 +30)', '반란 진압');
    } else if (res === 'flee' || (res === 'lose' && v === 'proxy')) {
      await UI().alert(rebelGone(m, k.rebelCrew || 0.25), '반란');
    }
    if (G.Game.refreshHud) G.Game.refreshHud();
  };

  // ---------------------------------------------------------------- 오래 함께한 부하의 하선 (항구에 들어올 때마다 한 사람)
  var RETIRE = {
    come: ['n:{city}의 부두. {name:이/가} 낡은 궤짝 하나를 어깨에 메고 갑판에 섰다.', 'm:제독, 함께한 지 {yrs}년이 되었습니다. 이 항구에서 내리겠습니다.', 'm:바다는 이제 젊은 사람들 몫입니다. 제 몫의 바람은 다 탔습니다.'],
    gift: '{name}에게 퇴직금을 건넨다 (금화 {gift}닢)', go: '악수를 나누고 보낸다',
    giftSay: ['m:…이렇게까지 챙겨 주시다니. 제독의 이름은 죽을 때까지 잊지 않겠습니다.'],
    goSay: ['m:고맙습니다, 제독. 부디 순풍만 만나시길.'],
    log: '{name:이/가} 함께한 {yrs}년의 항해를 마치고 {city}에서 배를 내렸다.'
  };
  /** 하선할 부하 — 30년 넘게 함께한 사람 가운데 가장 오래된 사람 (없으면 null) */
  H.retiree = function () {
    if (!H.on() || tut()) return null;
    var s = S(), MLV = G.MateLeave; if (!MLV || !MLV.years || s.regency) return null;
    var Y = K().retireYears || 30;
    return s.mates.filter(function (m) { return mortal(m) && MLV.years(m) >= Y && MLV.canRetire(m) && !(G.HeirPlan && G.HeirPlan.pledged && G.HeirPlan.pledged(m)); })
      .sort(function (a, b) { return MLV.years(b) - MLV.years(a); })[0] || null;
  };
  async function retire(m) {
    var s = S(), MLV = G.MateLeave, d = G.MATE[m.id], c = G.CITY_DATA[s.loc.city], yrs = MLV.years(m), sp = speaker(m.id);
    var w = { city: c ? c.name : '항구', yrs: yrs };
    var f = function (t) { return MLV.fill ? MLV.fill(t, m.id, w) : t.replace('{name}', d.name); };
    var say = async function (list) { for (var i = 0; i < list.length; i++) { var l = list[i]; await UI().say(f(l.slice(2)), l.slice(0, 2) === 'm:' ? sp : {}); } };
    var spouse = MLV.spouseOf ? MLV.spouseOf(m.id) : null;
    await say(RETIRE.come);
    var gift = Math.round(G.R.mateBaseWage(m.id) * ((G.BALANCE.commerce || {}).mateWageK || 1) * ((G.BALANCE.mateLeave || {}).severance || 12));
    var v = await UI().ask(f('{name}에게 무엇을 해 줄까?') + (MLV.spouseNote ? MLV.spouseNote(m.id, spouse) : ''), [
      { label: f(RETIRE.gift.replace('{gift}', U.num(gift))), value: 'gift', dis: !(gift > 0) || s.player.gold < gift },
      { label: RETIRE.go, value: 'go' }], G.Scenes.mateSpeaker('first'));
    if (v === 'gift' && gift > 0 && s.player.gold >= gift) { s.player.gold -= gift; await say(RETIRE.giftSay); } else await say(RETIRE.goSay);
    if (MLV.leaveNow) MLV.leaveNow(m.id, 'other', 'retire', { why: '긴 항해를 마치고' });
    else s.mates = s.mates.filter(function (x) { return x.id !== m.id; });
    if (G.Cabins && G.Cabins.tidy) try { G.Cabins.tidy(); } catch (e) { console.error(e); }
    G.State.log(f(RETIRE.log));
    if (spouse && MLV.follow) await MLV.follow(m.id, 'other', { spouse: spouse });
    UI().toast(d.name + U.jx(d.name, '이/가') + ' 배에서 내렸다. 함께한 ' + yrs + '년.', 'boot', 6000);
    if (G.Game.refreshHud) G.Game.refreshHud();
  }

  // ---------------------------------------------------------------- 창 틈에 (main.js loop)
  function ready() {
    var s = S(), g = G.Game, U2 = UI();
    if (!s || !s.player || !s.hell || H.running === s || U2.busy()) return false;
    if (['city', 'sea', 'land'].indexOf(g.sceneName) < 0) return false;
    if (G.MateLeave && G.MateLeave.running === s) return false;
    if (G.Life && G.Life.running === s) return false;
    var rt = g.scene && g.scene.runtime ? g.scene.runtime() : null;
    if (rt && rt.busy) return false;
    var CS = G.Scenes.city; if (g.sceneName === 'city' && CS && CS.isBusy && CS.isBusy()) return false;
    return true;
  }
  H.tick = function () {
    var s = S();
    if (!s || !H.on(s)) return;
    var o = s.hell || (s.hell = { dead: null, pend: [] }), inCity = G.Game.sceneName === 'city', pv = G.R.stayNo ? G.R.stayNo() : null;
    if (!o.pend) o.pend = [];
    var cc = inCity && s.loc ? G.CITY_DATA[s.loc.city] : null;
    var visit = !!(cc && cc.port) && pv != null && o.retiredPv !== pv;   // 이번 입항(항구)에서 아직 하선을 살피지 않았다
    if ((!o.dead && !o.pend.length && !visit) || !ready()) return;
    var job = null;
    if (o.dead) { if (o.dead.done) return; job = die; }
    else {
      var mates = o.pend.filter(function (x) { return x.t === 'mate'; });
      if (mates.length) { o.pend = o.pend.filter(function (x) { return x.t !== 'mate'; }); job = function () { return playMates(mates); }; }
      else if (visit) { o.retiredPv = pv; var rm = H.retiree(); if (rm) job = function () { return retire(rm); }; else return; }   // 한 번 입항에 한 사람만
      else if (inCity && o.pend.length) { var j = o.pend.shift(); job = function () { return H.jail(j.kind, j.name); }; }
    }
    if (!job) return;
    H.running = s;
    (async function () {
      try { await job(); } catch (e) { console.error(e); }
      if (H.running === s) H.running = null;
    })();
  };
})(window.G = window.G || {});
