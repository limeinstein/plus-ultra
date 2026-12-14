/* 짐승을 아끼는 조선의 세 임금 (G.KrBeasts) — 성종 · 연산군 · 숙종. 2026-12-14 사용자 요청
   목록·조정값·대사: js/data/krbeasts.js (G.KR_BEASTS · G.BALANCE.krBeasts)
   ■ 좋아하는 발견: 세 임금이 다스리는 동안 조선 국왕(kr_king)의 taste 가 임금별 목록이 된다 (생물이 첫째)
   ■ 경복궁 메뉴 (G.Court.palaceItems 를 감싼다)
     · 대궐 동물원 (성종·연산군) — 찾은 동물이나 소지품의 새끼를 바친다 → 신뢰 크게 · 금화 · 사교 명성. 한 종은 한 번(임금이 바뀌어도 동물원은 남는다)
     · 금묘의 벗을 바친다 (숙종) — 고양이 발견물이나 새끼 고양이 → 신뢰 크게
   ■ 처음 알현할 때 임금이 먼저 이야기를 꺼낸다 (G.Court.onEnter 앞)
   ■ 발견 때의 하사 (G.Disc.find 뒤): 알현한 임금이 다스리는 동안 동물(식물·귀신 빼고)을 찾으면 그 자리에서 금화·탐험 명성·신뢰. 한 임금에게 한 종 한 번.
     알현 전이면 「알현하면 상을 받는다」 알림만
   ■ 저장: s.krBeasts = { told: {임금: {상을 받은 발견 id: 1}}, zoo: {발견 id: {y, k, live}}, cats: {발견 id: {y, live}}, intro: {임금: 1}, keep: {임금: 1} } */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var KB = G.KrBeasts = {};
  var KING = 'kr_king';
  function S() { return G.Game && G.Game.state; }
  function K() { return G.BALANCE.krBeasts; }
  function L() { return G.KR_BEASTS; }
  function SP() { return G.Sponsor; }
  function st() {
    var s = S(); if (!s) return null;
    var o = s.krBeasts || (s.krBeasts = {});
    ['told', 'zoo', 'cats', 'intro', 'keep'].forEach(function (k) { if (!o[k]) o[k] = {}; });
    return o;
  }
  KB.state = st;

  // ---------------------------------------------------------------- 누구인가 · 무엇인가
  /** 지금 이 왕궁의 임금이 세 임금 가운데 하나면 그 이름 */
  KB.who = function (sp) {
    if (!sp || sp.id !== KING || !S() || !SP()) return null;
    var n = SP().holder(sp);
    return n && K().kings[n] ? n : null;
  };
  KB.now = function () { return KB.who(G.SPONSOR && G.SPONSOR[KING]); };
  function isPlant(d) { return G.Court && G.Court.isPlant ? G.Court.isPlant(d) : !!(d && d.plant); }
  KB.isBeast = function (d) { return !!d && d.cat === 'creature' && !isPlant(d) && !L().notBeast[d.id]; };
  KB.isLegend = function (d) { return !!d && !!(d.legendBeast || (d.real && d.real.legend) || L().legend[d.id] || L().legendBirds[d.id]); };
  KB.isLegendBird = function (d) { return !!d && !!L().legendBirds[d.id]; };
  KB.isBird = function (d) { return KB.isBeast(d) && !!(L().birds[d.id] || L().legendBirds[d.id] || (G.Birds && G.Birds.isBird && G.Birds.isBird(d))); };
  KB.isHawk = function (d) { return !!d && !!L().hawks[d.id]; };
  KB.isCat = function (d) { return !!d && !!L().cats[d.id]; };
  /** 대궐 동물원에 들일 수 있는 짐승 (전설·화석·큰 바다 생물·낚시 물고기 빼고) */
  KB.zooOk = function (d) { return KB.isBeast(d) && !KB.isLegend(d) && !L().noZoo[d.id] && !d.fish && !d.seaDisc; };
  function found(d) { return G.Disc.foundByMe(d.id); }
  function foundOn(d) { var x = S().disc[d.id]; return (x && x.found) || 0; }
  function nm(d) { return d.name; }
  function fill(t, d) { var n = nm(d); return t.replace(/\{nj\}/g, n + U.jx(n, '을/를')).replace(/\{n\}/g, n).replace(/\{me\}/g, S().player.name); }
  function line(name, key, d) { var a = (L().lines[name] || {})[key]; if (!a) return ''; if (Array.isArray(a)) a = U.pick(a); return d ? fill(a, d) : a; }
  function rk() { return G.Disc && G.Disc.rewardK ? G.Disc.rewardK('gold') : 1; }
  function r100(v) { return Math.round(v / 100) * 100; }

  // 그림을 읽을 수 없을 때도 대사와 하사는 그대로 이어간다.
  async function sayShot(name, stage, text, who) {
    var shot = L().shots[name][stage], I = G.Img, F = G.FamEv;
    if (!shot || !F || !F.showPic || !I || !I.has(shot.img) || !await I.wait(I.load(shot.img))) return UI.say(text, who);
    var pic = F.showPic({ img: shot.img, title: shot.title, noStand: true, objectFit: 'contain' });
    // 원화에 그린 임금과 동물을 대화 초상으로 가리지 않는다.
    if (pic && pic.box) {
      pic.box.style.transformOrigin = 'center top';
      pic.box.style.scale = G.FX.krBeastsShot.scale;
      who = Object.assign({}, who, { noFace: true, noStand: true, portrait: null, layout: null, partner: null });
    }
    try { return await UI.say(text, who); }
    finally { if (pic) await pic.stop(); }
  }

  // ---------------------------------------------------------------- 좋아하는 발견 (taste)
  (function tasteHook() {
    var sp = G.SPONSOR && G.SPONSOR[KING]; if (!sp) return;
    var base = sp.taste;
    try {
      Object.defineProperty(sp, 'taste', { configurable: true, enumerable: true,
        get: function () { var n = null; try { n = KB.who(sp); } catch (e) { n = null; } var c = n && K().kings[n]; return c && c.taste ? c.taste : base; },
        set: function (v) { base = v; } });
    } catch (e) { /* 그대로 */ }
  })();

  // ---------------------------------------------------------------- 발견 때의 하사
  /** 한 종의 값 배율 (연산군: 새·전설의 새 / 숙종: 고양이) */
  KB.mult = function (name, d) {
    var c = K().kings[name] || {};
    if (name === '연산군') return KB.isLegendBird(d) ? c.legendBirdK || 1 : KB.isBird(d) ? c.birdK || 1 : c.report || 1;
    if (c.catK && KB.isCat(d)) return c.catK;
    return c.report || 1;
  };
  KB.reportReward = function (name, d) {
    var R0 = K().report, k = KB.mult(name, d);
    return { gold: Math.max(500, r100(d.val * R0.goldK * k * rk())), fame: Math.round((R0.fameBase + d.val * R0.fameK) * k) };
  };
  /** 발견 때의 하사: 알현해 이야기를 들은 임금이 다스리는 동안 동물을 찾으면 그 자리에서 금화·탐험 명성·신뢰 (한 임금에게 한 종 한 번) */
  KB.reward = function (d) {
    var n = KB.now(); if (!n || !KB.isBeast(d) || !G.Disc.foundByMe(d.id)) return null;
    var o = st(); if (!o.intro[n]) return null;
    var told = o.told[n] || (o.told[n] = {}); if (told[d.id]) return null;
    var sp = G.SPONSOR[KING], c = K().kings[n], s = S(), r = KB.reportReward(n, d);
    var trust = K().report.trust + (n === '연산군' && KB.isBird(d) ? c.reportBirdTrust || 0 : 0);
    told[d.id] = 1;
    s.player.gold += r.gold;
    var got = G.Fame.add('ex', r.fame);
    SP().addTrust(SP().rel(sp.id), trust);
    if (G.Game.refreshHud) G.Game.refreshHud();
    var nj = n + U.jx(n, '이/가'), q = '「' + d.name + '」';
    var how = n === '연산군' ? (KB.isLegendBird(d) ? '하늘이 내린 새라며 침전에 그림을 걸게 하고' : KB.isBird(d) ? '새 소식에 기뻐 날뛰며' : '새가 아니라 시큰둥해하면서도')
      : n === '숙종' && KB.isCat(d) ? '금묘를 쓰다듬으며 기뻐하고' : '기뻐하며';
    var txt = nj + ' ' + q + ' 발견 소식을 듣고 ' + how + ' 상을 내렸다 — 금화 ' + U.num(r.gold) + '닢 · 탐험 명성 +' + U.num(got) + ' · 신뢰 +' + trust;
    G.State.log(txt);
    return { gold: r.gold, fame: got, trust: trust, text: txt };
  };

  // ---------------------------------------------------------------- 대궐 동물원 (성종 · 연산군)
  function relicDisc(it) { var r = it && G.RELIC && G.RELIC[it.id]; return r && r.kind === 'animal' ? G.DISC[r.relic] : null; }
  /** 바칠 수 있는 것: 찾아낸 짐승 {d} · 소지품의 새끼 {d, it} — 동물원에 아직 없는 종만 */
  KB.zooCands = function () {
    var o = st(), out = [], seen = {};
    (S().player.items || []).forEach(function (it) {
      if (!it || it.evidence) return;
      var d = relicDisc(it);
      if (d && KB.zooOk(d) && !o.zoo[d.id] && !seen[d.id]) { seen[d.id] = 1; out.push({ d: d, it: it }); }
    });
    G.DISCOVERIES.forEach(function (d) { if (KB.zooOk(d) && found(d) && !o.zoo[d.id] && !seen[d.id]) out.push({ d: d }); });
    return out;
  };
  function keeper() {
    try { return G.Scenes.city.npc('keeper', '장원서 관원'); } catch (e) { return { name: '장원서 관원', lang: 3 }; }
  }
  function discPic(d) { try { var k = G.Img && G.Img.pick ? G.Img.pick(G.Img.chain.discovery(d)) : null; return k ? G.Img.src(k) : null; } catch (e) { return null; } }
  KB.zooTrust = function (name, d, live) {
    var c = K().kings[name] || {}, t = c.zooTrust || 0;
    if (name === '연산군' && KB.isBird(d)) t = KB.isHawk(d) ? c.hawkTrust || c.birdTrust : c.birdTrust;
    return Math.round(t * (live ? K().zoo.liveK : 1));
  };
  KB.zooVisit = async function (sp) {
    var n = KB.who(sp); if (!n) return;
    for (;;) {
      var o = st(), have = KB.zooCands().length, inZoo = Object.keys(o.zoo).length;
      var v = await UI.choose('대궐 동물원', [
        { value: 'walk', icon: 'eye', label: '<b>동물원을 둘러본다</b><br><small class="muted">' + (inZoo ? '제독이 바친 짐승 ' + inZoo + '종' : '아직 제독이 바친 짐승이 없다') + '</small>' },
        { value: 'give', icon: 'horse', label: '<b>짐승을 바친다</b><br><small class="muted">' + (have ? '바칠 수 있는 것 ' + have + '종 (찾아낸 짐승 · 데려온 새끼)' : '지금 바칠 짐승이 없다') + '</small>' }
      ], { width: 640, icon: 'horse', text: n === '연산군' ? '연산군은 새를 바칠 때 가장 기뻐한다. 매·수리는 응방으로 간다.' : '성종은 짐승 한 종 한 종을 몹시 반긴다. 산 새끼를 데려오면 더 기뻐한다.' });
      if (!v) return;
      if (v === 'walk') await KB.zooShow();
      else await KB.zooGive(sp);
    }
  };
  KB.zooShow = function () {
    var o = st(), ids = Object.keys(o.zoo);
    if (!ids.length) return UI.say('빈 우리들이 줄지어 있습니다. 제독께서 데려오실 먼 땅의 짐승을 위해 비워 두었지요.', keeper());
    var html = '<div class="mu-sub muted">경복궁 후원 · 장원서가 돌본다 · ' + U.esc(S().player.name) + ' 제독이 바친 짐승 ' + ids.length + '종</div><div class="mu-grid">' + ids.map(function (id) {
      var d = G.DISC[id], r = o.zoo[id]; if (!d) return '';
      var src = discPic(d);
      return '<div class="mu-card"><div class="mu-pic">' + (src ? '<img alt="" src="' + src + '">' : G.icon('horse')) + '</div><div class="mu-name">' + U.esc(d.name) + '</div>' +
        '<div class="mu-meta">' + (r.y || '') + '년 · ' + U.esc(r.k || '') + (r.live ? ' · 산 채로' : '') + (KB.isBird(d) ? ' · 새' : '') + '</div><div class="mu-desc">' + U.esc(d.desc || '') + '</div></div>';
    }).join('') + '</div>';
    return UI.window({ title: '대궐 동물원', icon: 'horse', width: 1040, html: html, buttons: [{ label: '돌아간다', value: true, cls: 'navy' }] }).result;
  };
  KB.zooGive = async function (sp) {
    var n = KB.who(sp); if (!n) return 0;
    var o = st(), s = S(), who = SP().speaker(sp), Z = K().zoo, cnt = 0;
    for (;;) {
      var left = KB.zooCands();
      if (!left.length) { if (!cnt) await UI.say('지금은 바치실 짐승이 없으시군요. 먼 땅에서 짐승을 찾거나, 새끼를 데려오시면 그때 우리를 마련하겠습니다.', keeper()); return cnt; }
      if (n === '연산군') left.sort(function (a, b) { return (KB.isBird(b.d) ? 1 : 0) - (KB.isBird(a.d) ? 1 : 0); });
      var opts = left.map(function (x) {
        var src = discPic(x.d), tr = KB.zooTrust(n, x.d, !!x.it);
        return { value: x, icon: src ? { src: src, icon: 'horse' } : 'horse', right: '신뢰 +' + tr,
          label: '<b>' + U.esc(x.d.name) + (x.it ? ' (산 새끼)' : '') + '</b><br><small class="muted">' + (KB.isBird(x.d) ? '새 · ' : '') + (x.it ? '소지품의 새끼를 산 채로 넘긴다' : '그림과 기록을 넘기면 사람을 보내 데려온다') + '</small>' };
      });
      var v = await UI.choose('대궐 동물원에 바친다' + (cnt ? ' (' + cnt + '종 바침)' : ''), opts, { width: 760, icon: 'horse', text: '한 종마다 임금의 신뢰가 크게 오르고, 금화와 사교 명성을 받는다.' });
      if (!v) return cnt;
      var d = v.d, live = !!v.it;
      if (live) R.removeItemObject(v.it);
      o.zoo[d.id] = { y: s.date.y, k: n, live: live ? 1 : 0 };
      cnt++;
      var tr = KB.zooTrust(n, d, live), gold = r100(d.val * Z.goldK * (live ? Z.liveK : 1) * rk()) * (n === '연산군' && KB.isBird(d) ? 2 : 1);
      var key = n === '연산군' ? (KB.isHawk(d) ? 'zooHawk' : KB.isBird(d) ? 'zooBird' : 'zooOne') : live ? 'zooLive' : 'zooOne';
      var count = giftCount(o, n);
      if (count === 1 && (n !== '연산군' || KB.isBird(d))) await sayShot(n, 'welcome', line(n, key, d), who);
      else await UI.say(line(n, key, d), who);
      SP().addTrust(SP().rel(sp.id), tr);
      s.player.gold += gold;
      var so = G.Fame.add('so', Math.round(Z.so * (live ? Z.liveK : 1)));
      G.Game.refreshHud();
      var txt = '대궐 동물원에 「' + d.name + '」' + U.jx('「' + d.name + '」', '을/를') + ' 바쳤다 — ' + n + '의 신뢰 +' + tr + ' · 금화 ' + U.num(gold) + '닢 · 사교 명성 +' + so;
      G.State.log(txt); UI.toast(txt, 'horse', 5200);
      await keepsake(sp, n, count);
    }
  };
  /** 기념품: 성종 = 동물원 5종 · 연산군 = 그가 받은 새 5종 · 숙종 = 고양이 3종 */
  function giftCount(o, n) {
    return n === '숙종' ? Object.keys(o.cats).length
      : Object.keys(o.zoo).filter(function (k) { var z = o.zoo[k]; return z.k === n && (n !== '연산군' || KB.isBird(G.DISC[k])); }).length;
  }
  async function keepsake(sp, n, have) {
    var o = st(); if (o.keep[n]) return;
    var id = n === '성종' ? 'kr_seongjong_brush' : n === '연산군' ? 'kr_yeonsan_feather' : 'kr_geummyo_bell';
    var need = n === '숙종' ? K().cat.keepsakeAt : K().zoo.keepsakeAt;
    if (have < need) return;
    o.keep[n] = 1;
    await sayShot(n, 'keepsake', line(n, 'keepsake'), SP().speaker(sp));
    var ok = R.addItem ? R.addItem(id) : false; if (!ok) S().player.items.push({ id: id });
    var it = G.ITEM[id];
    G.State.log(n + '에게서 「' + it.name + '」' + U.jx('「' + it.name + '」', '을/를') + ' 받았다.');
    UI.toast('「' + it.name + '」' + U.jx('「' + it.name + '」', '을/를') + ' 받았다', 'star', 5000);
  }

  // ---------------------------------------------------------------- 금묘의 벗 (숙종)
  KB.catCands = function () {
    var o = st(), out = [], seen = {};
    (S().player.items || []).forEach(function (it) {
      if (!it || it.evidence) return;
      var d = relicDisc(it);
      if (d && KB.isCat(d) && !o.cats[d.id] && !seen[d.id]) { seen[d.id] = 1; out.push({ d: d, it: it }); }
    });
    G.DISCOVERIES.forEach(function (d) { if (KB.isCat(d) && found(d) && !o.cats[d.id] && !seen[d.id]) out.push({ d: d }); });
    return out;
  };
  KB.catTrust = function (live) { return Math.round((K().kings['숙종'].catTrust || 0) * (live ? K().cat.liveK : 1)); };
  KB.catGive = async function (sp) {
    var n = KB.who(sp); if (n !== '숙종') return 0;
    var o = st(), s = S(), who = SP().speaker(sp), Cc = K().cat, cnt = 0;
    for (;;) {
      var left = KB.catCands();
      if (!left.length) {
        if (!cnt) await UI.say(Object.keys(o.cats).length ? '금묘는 벗들과 잘 지내고 있소. 또 다른 고양이를 보거든 데려와 주시오.' : '아직 고양이를 찾지 못하였소? 시암의 왕궁, 페르시아의 귀족 집, 앙카라 고원에 이름난 고양이가 있다 들었소. …금묘가 기다리오.', who);
        return cnt;
      }
      var opts = left.map(function (x) {
        var src = discPic(x.d);
        return { value: x, icon: src ? { src: src, icon: 'horse' } : 'horse', right: '신뢰 +' + KB.catTrust(!!x.it),
          label: '<b>' + U.esc(x.d.name) + (x.it ? ' (새끼 고양이)' : '') + '</b><br><small class="muted">' + (x.it ? '품에 안고 온 새끼를 금묘에게' : '그림과 기록을 올리면 사람을 보내 데려온다') + '</small>' };
      });
      var v = await UI.choose('금묘의 벗을 바친다' + (cnt ? ' (' + cnt + '마리 바침)' : ''), opts, { width: 760, icon: 'horse', text: '금묘의 벗이 생길 때마다 숙종의 신뢰가 크게 오른다.' });
      if (!v) return cnt;
      var d = v.d, live = !!v.it;
      if (live) R.removeItemObject(v.it);
      o.cats[d.id] = { y: s.date.y, live: live ? 1 : 0 };
      cnt++;
      var count = giftCount(o, n), greeting = line(n, live ? 'catLive' : 'catOne', d);
      if (count === 1) await sayShot(n, 'welcome', greeting, who);
      else await UI.say(greeting, who);
      var tr = KB.catTrust(live), gold = r100(d.val * Cc.goldK * (live ? Cc.liveK : 1) * rk());
      SP().addTrust(SP().rel(sp.id), tr);
      s.player.gold += gold;
      var so = G.Fame.add('so', Math.round(Cc.so * (live ? Cc.liveK : 1)));
      G.Game.refreshHud();
      var txt = '금묘의 벗으로 「' + d.name + '」' + U.jx('「' + d.name + '」', '을/를') + ' 바쳤다 — 숙종의 신뢰 +' + tr + ' · 금화 ' + U.num(gold) + '닢 · 사교 명성 +' + so;
      G.State.log(txt); UI.toast(txt, 'horse', 5200);
      if (count >= L().catsTotal) await sayShot(n, 'rest', L().shots[n].rest.text, {});
      await keepsake(sp, n, count);
    }
  };
  L().catsTotal = Object.keys(L().cats).length;

  // ---------------------------------------------------------------- 왕궁 메뉴 · 첫 알현 · 발견 알림
  KB.items = function (sp) {
    var n = KB.who(sp); if (!n) return [];
    var c = K().kings[n], out = [];
    if (c.zoo) { var zc = KB.zooCands().length, zn = Object.keys(st().zoo).length; out.push({ label: '대궐 동물원', icon: 'horse', sub: zc ? '바칠 수 있는 것 ' + zc + '종' + (zn ? ' · 있는 짐승 ' + zn + '종' : '') : zn ? '있는 짐승 ' + zn + '종' : '', onClick: function () { return KB.zooVisit(sp); } }); }
    if (c.cats) { var cc = KB.catCands().length, cn = Object.keys(st().cats).length; out.push({ label: '금묘의 벗을 바친다', icon: 'heart', sub: cc ? '바칠 수 있는 고양이 ' + cc + '마리' : cn ? '금묘의 벗 ' + cn + '마리' : '고양이를 찾아 오시오', dim: !cc, onClick: function () { return KB.catGive(sp); } }); }
    return out;
  };
  KB.intro = async function (sp) {
    var n = KB.who(sp); if (!n) return;
    var o = st(); if (o.intro[n]) return;
    o.intro[n] = 1;
    await sayShot(n, 'intro', line(n, 'intro'), SP().speaker(sp));
    UI.toast(n + U.jx(n, '은/는') + ' 짐승' + (n === '연산군' ? ', 무엇보다 새' : n === '숙종' ? '과 고양이' : '') + '를 몹시 아낀다 — 이제부터 짐승을 찾을 때마다 후한 상을 내린다', 'horse', 6000);
  };
  KB.afterFind = function (d) {
    if (!S() || !KB.isBeast(d) || !G.Disc.foundByMe(d.id)) return;
    var n = KB.now(); if (!n) return;
    var r = KB.reward(d), msg = r ? r.text : null;
    if (!msg && !st().intro[n]) msg = n === '연산군' ? (KB.isBird(d) ? '새에 미친 연산군 — 경복궁에서 알현하면 그 뒤로 찾는 새마다 큰 상을 받는다' : null)
      : n + U.jx(n, '은/는') + ' 짐승을 몹시 아낀다 — 경복궁에서 알현하면 그 뒤로 찾는 짐승마다 후한 상을 받는다';
    if (msg) setTimeout(function () { UI.toast(msg, n === '연산군' ? 'feather' : 'horse', 6000); }, 2200);
  };

  (function hooks() {
    var CT = G.Court;
    if (CT && CT.palaceItems) {
      var pi = CT.palaceItems;
      CT.palaceItems = function (sp) { var out = pi.apply(this, arguments) || []; try { if (KB.who(sp)) out = KB.items(sp).concat(out); } catch (e) { console.error(e); } return out; };
    }
    if (CT && CT.onEnter) {
      var oe = CT.onEnter;
      CT.onEnter = async function (sp) { try { await KB.intro(sp); } catch (e) { console.error(e); } return oe.apply(this, arguments); };
    }
    var D = G.Disc;
    if (D && D.find) {
      var fd = D.find;
      D.find = async function (d) { var r = await fd.apply(this, arguments); try { if (r !== false) KB.afterFind(d); } catch (e) { console.error(e); } return r; };
    }
  })();
})(window.G = window.G || {});
