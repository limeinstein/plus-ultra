/* 토마스 에디슨 (동명이인) — 뉴욕 술집 창고의 폭발 (G.Edison) 2026-12-11 사용자 요청. 사람·말투는 js/data/edison.js
   ■ 조건: 뉴욕(G.BALANCE.edison.city)이 있고, 신기루 「웨스트오렌지 연구소 (1887)」를 찾은 상태로 뉴욕 술집에 들어선다
   ■ 흐름: 술집 뒤 창고가 폭발한다 — 몽둥이를 든 술집 주인에게 쫓기는 그을음투성이 젊은이가 제독 일행 쪽으로 뛰어든다.
          · 일행 사이에 숨겨 준다 → 주인이 지나간 뒤 젊은이가 이름을 밝히고(토마스 에디슨, 연금술사) 배에 태워 달라고 한다 → 태우면 동료
          · 주인에게 넘긴다 / 못 본 척한다 → 창고 값을 갚을 때까지 접시를 닦는다. coolDays일 뒤 뉴욕 술집에 들르면 또 창고를 태워 먹고 쫓긴다 (같은 장면)
          · 숨겨 줬지만 태우지 않았다 → coolDays일 뒤 뉴욕 술집에서 다시 청한다 (짧게)
   ■ 웨스트오렌지 연구소를 아직 못 찾았으면 뉴욕 술집 주인이 한 번 귀띔한다 — 「불꽃 없는 등불의 일터」 이야기만 하는 하숙생
   · 장면 그림 (없으면 건너뜀): images/legend-events/edison_storeroom.webp · edison_hidden.webp
   · 저장: s.edison = { met: 쫓기는 걸 본 수, hid: 숨겨 준 날번호, cool: 다시 만날 수 있는 날번호, done: 합류한 날번호 }
   조정값: G.BALANCE.edison */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var ED = G.Edison = {};
  var ID = 'edison';
  function S() { return G.Game && G.Game.state; }
  function K() { return (G.BALANCE && G.BALANCE.edison) || {}; }
  function st() { var s = S(); return s.edison || (s.edison = {}); }
  ED.state = st;
  function row() { return S().mates.filter(function (x) { return x.id === ID; })[0] || null; }
  function me() { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
  function ed(emo) { return G.Legend && G.Legend.speaker ? G.Legend.speaker(ID, emo) : { name: '토마스 에디슨', portrait: G.Art.mateSpec(ID), lang: 3 }; }
  function boy(emo) { var o = ed(emo), k, out = {}; for (k in o) out[k] = o[k]; out.name = '그을음투성이 젊은이'; return out; }   // 이름을 밝히기 전
  function first() { return G.Scenes.mateSpeaker('first'); }
  function keeper() {
    var CC = G.Scenes.city, sp = { name: '술집 주인' };
    try { if (CC && CC.npc && CC.current && CC.current()) sp = CC.npc('tavernkeeper', '술집 주인'); } catch (e) { /* 도시 밖 */ }
    return sp;
  }
  function narrate(t) { return UI.say(t, {}); }
  function pic(key, title) { return G.FamEv && G.FamEv.showPic ? G.FamEv.showPic({ img: 'legend-events/' + key, title: title }) : null; }

  // ---------------------------------------------------------------- 조건
  /** 웨스트오렌지 연구소 신기루를 찾았는가 */
  ED.sawLab = function () { var s = S(), d = s && s.disc && s.disc[K().disc || 'westorange']; return !!(d && d.me); };
  /** 아직 이 일이 일어날 수 있는가 (곳·발견은 따로) */
  ED.ready = function () {
    var s = S(); if (!s || !G.MATE[ID] || row() || s.flags['gone_' + ID]) return false;
    var e = st(); if (e.done) return false;
    return !(e.cool > s.day);
  };
  ED.isCity = function (c) { return !!c && c.id === (K().city != null ? K().city : 255); };

  // ---------------------------------------------------------------- 쫓기는 젊은이
  async function chase(c) {
    var s = S(), e = st(), pc = null, again = (e.met || 0) > 0;
    e.met = (e.met || 0) + 1;
    try {
      await narrate('술집 문을 밀자마자 뒤뜰 쪽에서 「쾅!」 하는 소리가 터졌다. 창문이 덜컹거리고, 매캐한 연기와 함께 그을린 나무 조각이 마당으로 쏟아진다.');
      pc = pic('edison_storeroom', '불탄 창고');
      await UI.say(again ? '이놈! 접시 닦아서 창고 값 갚겠다더니 또 태워 먹어?! 오늘은 정말 가만 안 둔다!' : '이놈! 거기 서라! 창고를 통째로 태워 먹고 어딜 도망가! 포도주 통 지키겠다던 놈이 통째로 구워 놨구나!', keeper());
      if (pc) { await pc.stop(); pc = null; }
      await narrate('머리털이 빗자루처럼 곤두서고 얼굴이 숯검정이 된 젊은이 하나가 탁자 사이를 뛰어오더니, 제독 일행이 둘러앉은 자리로 곧장 미끄러져 들어왔다.');
      await UI.say('쉿! 바다 양반들, 잠깐만 숨겨 주시오! 나는 실패하지 않았소 — 아직 성공하지 못했을 뿐이오. 저 주인장은 그 차이를 모르지만!', boy('surprised'));
      await UI.say('제독, 이 젊은이를 어쩔까요? 주인이 몽둥이를 들고 이리 옵니다.', first());
      var v = await UI.ask('몽둥이를 든 술집 주인이 다가온다. 젊은이는 탁자 밑에서 두 손을 모으고 있다.', [
        { label: '일행 사이에 숨겨 준다', value: 'hide' },
        { label: '술집 주인에게 넘긴다', value: 'give' },
        { label: '못 본 척한다', value: 'none' }], Object.assign(me(), { cancel: false }));
      if (v !== 'hide') {
        if (v === 'give') {
          await narrate('젊은이의 뒷덜미를 잡아 일으켜 주인 앞에 내밀었다.');
          await UI.say('고맙소, 뱃사람 양반. 이 녀석은 창고 값을 다 갚을 때까지 부엌에서 접시를 닦아야겠소. 한 백 년쯤 걸리겠지!', keeper());
        } else {
          await narrate('일행이 술잔만 들여다보는 사이, 주인이 탁자 밑으로 손을 뻗어 젊은이를 끌어냈다.');
          await UI.say('잡았다! 창고 값을 다 갚을 때까지 부엌에서 한 발짝도 못 나간다!', keeper());
        }
        await UI.say('두고 보시오! 언젠가 다들 내가 천재인 걸 알게 될 거요! 나는 실패하지 않았소오오…!', boy('angry'));
        e.cool = s.day + (K().coolDays || 30);
        G.State.log(c.name + ' 술집에서 창고를 태워 먹고 쫓기던 젊은이를 숨겨 주지 않았다.');
        return false;
      }
      // 숨겨 준다
      pc = pic('edison_hidden', '선원들 틈에 숨은 젊은이');
      await narrate('선원들이 어깨를 맞대고 바짝 둘러앉았다. 누군가 젊은이 위로 외투를 덮어 씌우고, 누군가 술잔을 높이 들어 뱃노래를 시작했다.');
      await UI.say('거기 뱃사람들! 머리가 터진 빗자루 같은 놈 하나 못 봤소? 얼굴이 굴뚝 속처럼 시커먼 놈 말이오!', keeper());
      await UI.ask('주인이 일행을 훑어본다.', [
        { label: '「뒷문으로 달아나더군」', value: 1 },
        { label: '「못 봤소. 한잔 하겠소?」', value: 2 }], Object.assign(me(), { cancel: false }));
      await UI.say('…쳇! 이번에 잡으면 그 연금술인지 뭔지 하는 놈의 손가락을 전부 접시 닦는 데 쓰게 할 테다!', keeper());
      await narrate('주인이 투덜거리며 뒷문 쪽으로 뛰쳐나가자, 외투 밑에서 젊은이가 그을린 얼굴을 쏙 내밀었다.');
      if (pc) { await pc.stop(); pc = null; }
      e.hid = s.day;
      if (G.Fame && G.Fame.add) G.Fame.add('so', 2);
      await UI.say('고맙소! 목숨을 건졌소. 나는 토마스 에디슨이오. 연금술사요. …아, 납을 금으로 바꾸는 그런 흔한 연금술사가 아니오.', ed('happy'));
      await UI.say('몇 해 전 서쪽 늪지에서 신기루를 보았소. 밤인데도 창마다 불꽃 없는 등불이 줄지어 빛나는 붉은 벽돌 일터였소.\f…제독도 그 일터를 보았다고? 하! 역시 내가 헛것을 본 게 아니었구려!', ed());
      await UI.say('그 등불을 만들려고 창고에서 실험을 했소. 이번이 아흔아홉 번째였소. 천재는 1%의 영감과 99%의 땀으로 이루어지는 법이니, 이제 한 번만 더 하면 되오.', ed());
      await UI.say('제독, 이 친구가 외투 밑에 숨어 있던 그 잠깐 사이에 제 고장 난 나침반을 고쳐 놓았습니다. …천재인지 미치광이인지는 모르겠지만, 손재주 하나는 비상합니다.', first());
      return await offer(c, false);
    } finally { if (pc) await pc.stop(); }
  }

  /** 배에 태워 달라고 청한다 (again: 숨겨 준 뒤 다시 찾아왔을 때) */
  async function offer(c, again) {
    var s = S(), e = st();
    if (again) {
      await narrate('술집 구석에서 손가락마다 붕대를 감은 젊은이가 벌떡 일어나 다가왔다. 그날 숨겨 준 그 연금술사다.');
      await UI.say('제독! 기다렸소. 그동안 접시를 삼천 장 닦았소. 그사이에 접시 닦는 기계를 설계했는데, 주인장이 그것도 태울까 봐 못 만들게 하더군. 내가 천재인 걸 못 알아보는군.', ed());
    }
    await UI.say('나를 배에 태워 주시오. 바다 위라면 창고를 태워도 몽둥이 들고 쫓아올 주인이 없지 않소!\f장부 셈, 해도 그리기, 배 고치기, 사람 다루기, 흥정, 그림, 노래 — 시키면 다 하오. 다들 내가 천재인 걸 못 알아보지만, 제독은 다르리라 믿소.', ed('happy'));
    var ok = await UI.ask('토마스 에디슨이 항해사로 함께 가겠다고 한다. (' + G.wageNote(ID) + ')', [
      { label: '배에 태운다', value: 1 },
      { label: '다음에 — 뉴욕에 남아 있으라', value: 0 }], Object.assign(me(), { cancel: false }));
    if (!ok) {
      await UI.say('흥, 제독도 내가 천재인 걸 못 알아보는군. …뭐, 실패는 아니오. 아직 성공하지 못했을 뿐이오. 다음에 이 술집에 오면 또 청하겠소.', ed('angry'));
      e.cool = s.day + (K().coolDays || 30);
      return false;
    }
    var nm = G.Legend && G.Legend.join ? G.Legend.join(ID, c) : null;
    if (!nm && !row()) { G.State.recruitMate(s, { id: ID, role: 'none', ev: 1, joined: U.dateNum(s.date), loyal: K().loyal || 85 }, 'event'); nm = row(); }
    if (!nm) return false;
    if (K().loyal) nm.loyal = Math.max(nm.loyal || 0, K().loyal);
    e.done = s.day;
    G.State.log(c.name + ' 술집에서 창고를 태워 먹고 쫓기던 젊은 연금술사 토마스 에디슨을 숨겨 주었다. 에디슨이 동료가 되었다.');
    UI.toast('토마스 에디슨 — 만능 천재 (' + G.wageNote(ID) + ')', 'heart', 4600);
    if (G.Achieve && G.Achieve.afterHire) { try { await G.Achieve.afterHire(ID); } catch (er) { console.error(er); } }
    await UI.say('좋소! 오늘은 역사에 남을 날이오. 제독이 천재를 알아본 날이니까. 짐은 공책 한 권하고 그을린 유리알 몇 개뿐이오 — 아, 화약은 조금 있소. 조금만.', ed('happy'));
    return true;
  }

  // ---------------------------------------------------------------- 술집 주인의 귀띔 (웨스트오렌지 연구소를 아직 못 찾았을 때 한 번)
  async function hint(c) {
    var s = S(); if (s.flags.edisonHint || ED.sawLab()) return;
    s.flags.edisonHint = 1;
    await UI.say('요즘 우리 창고를 빌려 쓰는 하숙생 녀석 때문에 골치라네. 서쪽 늪지에서 「불꽃 없는 등불의 일터」를 봤다나 뭐라나, 밤새 창고에서 펑펑 연기만 피워.\f자네도 그 늪지에 가서 그런 걸 보게 되면 말해 주게. 그 녀석 말이 정말인지 아닌지 나도 궁금하니까.', keeper());
  }

  /** 뉴욕 술집에 들어설 때 (js/city/tavern.js T.enter를 감싼다) — 일이 일어나면 true */
  ED.onTavern = async function (c) {
    if (!ED.isCity(c) || !ED.ready()) return false;
    if (!ED.sawLab()) { await hint(c); return false; }
    return st().hid ? offer(c, true).then(function () { return true; }) : chase(c).then(function () { return true; });
  };

  ED.install = function () {
    var CC = G.Scenes && G.Scenes.city, B = CC && CC.B; if (!B || !B.tavern || ED._inst) return;
    var f = B.tavern.enter; if (typeof f !== 'function') return;
    ED._inst = true;
    B.tavern.enter = async function (c) {
      // 창고가 터지는 날에는 주인이 인사할 틈이 없다 — 그 장면으로 들어선다 (손님 만남은 건너뛴다)
      var hit = false;
      try { hit = ED.isCity(c) && ED.ready() && ED.sawLab(); } catch (er) { console.error(er); }
      if (hit) {
        var cur = CC.current && CC.current(); if (cur) { cur.looked = false; cur.drinks = 0; cur.asked = 0; }
        try { await ED.onTavern(c); } catch (er) { console.error(er); }
        return;
      }
      var r = await f.apply(this, arguments);
      try { if (r !== false && CC.current && CC.current() && CC.current().kind === 'tavern') await ED.onTavern(c); } catch (er) { console.error(er); }
      return r;
    };
    for (var k in f) if (Object.prototype.hasOwnProperty.call(f, k)) B.tavern.enter[k] = f[k];
  };
  ED.install();
})(window.G = window.G || {});
