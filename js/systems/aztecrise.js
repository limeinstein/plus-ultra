/* 하나의 갈대의 해 — 제독이 이끄는 아즈텍 제국의 멸망 (G.AztecRise) 2026-12-11 사용자 요청
   대항해시대3의 잉카 제국 멸망 이벤트(툼베스에 들어서면 싸움 → 왕위를 빼앗긴 황제의 동생이 「이왕 이렇게 된 바에야」 힘을 빌려 달라 함 →
   수도의 군대와 싸움 → 황제가 「오래된 전설이 맞았다」며 숨짐 → 그 나라 도시들이 제독 나라의 땅이 됨)을 아즈텍으로 옮겨 조금 바꿨다.
   코르테스가 이끄는 「호수 위의 도시」(js/systems/aztec.js)와는 따로 — 코르테스보다 먼저 끝내면 그 이야기는 열리지 않는다.
   ■ 흐름 (사람·동료·기념품: js/data/aztecrise.js, 조정값 G.BALANCE.aztecRise)
     ① 트라파의 공물 창고 (1515.7.1~1519.4.20, 트라파 203 — 아직 코르테스 이야기에서 편을 고르지 않았을 때): 공물 수비대가 덮친다 → 육상전.
        지거나 물러서면 30일 뒤 다시. 이기면 수비대장 익스틀릴소치틀(텍스코코의 왕자, 왕위를 빼앗기고 이 산골로 쫓겨남)이
        「이왕 이렇게 된 바에야 메시카를 무너뜨리겠다」며 힘을 빌려 달라 한다 — 빌려준다 / 거절한다(이야기 끝, 역사대로 코르테스 편으로 간다).
     ② 호수 위의 도시 (빌려주었으면 ~1519.11.7, 테노치티틀란 200): 둑길에서 쿠이틀라우아크가 「깃털 달린 뱀이냐」 묻는다(대답은 황제의 마지막 말을 바꾼다)
        → 익스틀릴소치틀의 전사들이 북쪽 둑길을 맡고 → 남쪽 둑길(독수리 전사) · 대신전 계단(재규어 전사) 두 판. 지거나 물러서면 15일 뒤 그 판부터.
        기한을 넘기면 익스틀릴소치틀은 다른 하얀 사람(코르테스)과 손잡고, 코르테스 이야기가 다시 열린다.
     ③ 하나의 갈대의 해: 지붕에서 돌에 맞은 목테수마가 열 해 동안의 흉조를 들려주고 「오래된 노래가 맞았다」며 숨진다.
     ④ 아샤야카틀 궁의 봉한 방: 빈 짐칸만큼(부피·무게 G.Cargo.room) 금을 가득 싣는다. 자리가 모자라면 「배를 비우고 다시 온다」 — 1521.8.12까지.
     ⑤ 무릎 꿇은 사람들: 귀족들이 목숨을 빌 때 혼자 서 있는 황태자 치말포포카 — 배에 태운다(동료) / 모두 풀어 준다(90일 뒤 트라파에서 다시 만나 동료로 맞을 수 있다).
     ⑥ 끝: 테노치티틀란·트라파·미틀라(그리고 뒷날의 멕시코)가 제독 나라의 땅(s.conquests) · 전투 명성 · 악명 · 흑요석 거울.
        아즈텍 황제 후원자 자리는 빈다. 코르테스 이야기의 소식·장(章)은 닫힌다(s.aztec.side = 'player').
   ■ 저장: s.aztecRise = { met, cool, refused, ally, allyDay, azPrev, god, wave1, won, wonAt, wonDay, omen, vault: 'loaded'|'later', gold,
                           prince: 'mate'|'free'|'gone', freeDay, final, lapsed, told: {} }
   ■ 장면 그림: images/legend-events/aztecrise_*.webp 여섯 장. 원화·제작 기록: art_sources/aztecrise-20261211/README.md */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var AR = G.AztecRise = {};
  var TENOCH = 200, MEXICO = 201, TRAPA = 203, MITLA = 204;
  AR.CITY = { TENOCH: TENOCH, MEXICO: MEXICO, TRAPA: TRAPA, MITLA: MITLA };
  function K() { return (G.BALANCE && G.BALANCE.aztecRise) || {}; }
  function S() { return G.Game && G.Game.state; }
  function st() { var s = S(); if (!s) return null; return s.aztecRise || (s.aztecRise = { told: {} }); }
  function today() { return U.dateNum(S().date); }
  function dayNow() { return U.dayIndex(S().date); }
  function dateText(dn) { return U.fmtDate({ y: Math.floor(dn / 10000), m: Math.floor(dn / 100) % 100, d: dn % 100 }); }
  function idxOf(dn) { return U.dayIndex({ y: Math.floor(dn / 10000), m: Math.floor(dn / 100) % 100, d: dn % 100 }); }
  function cityNow() { var s = S(); return s && s.loc && s.loc.mode === 'city' ? s.loc.city : null; }
  function H(id) { return G.Hist ? G.Hist.speaker(id) : { name: id, lang: 3 }; }
  function me() { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
  async function play(lines) {
    for (var i = 0; i < lines.length; i++) { var l = lines[i]; if (!l || !l[1]) continue; await UI.say(l[1], l[0] === 'P' ? me() : l[0] ? H(l[0]) : {}); }
  }
  function pic(key, title) { return G.FamEv && G.FamEv.showPic ? G.FamEv.showPic({ img: 'legend-events/' + key, title: title }) : { stop: function () { return Promise.resolve(); } }; }
  async function withPic(key, title, fn) { var pc = pic(key, title); try { return await fn(); } finally { await pc.stop(); } }
  function refresh() { if (G.Game && G.Game.refreshHud) G.Game.refreshHud(); }
  function log(t) { G.State.log(t); }
  function hasMate(id) { return S().mates.some(function (x) { return x.id === id; }); }
  function sized(k) { var c = Math.max(1, S().fleet.crew || 1); return U.clamp(Math.round(c * k[0]), k[1], k[2]); }
  function notoriety(n, why) { var p = S().player; p.notoriety = (p.notoriety || 0) + n; UI.toast(why + ' (악명 +' + n + ')', 'skull', 4200); }
  function keepsake(id) {
    var p = S().player; if (p.items.some(function (x) { return x.id === id; })) return false;
    if (R.addItem && G.ITEM && G.ITEM[id]) { R.addItem(id); return true; }
    var it = G.ITEM && G.ITEM[id]; p.items.push({ id: id, kind: 'keepsake', name: it ? it.name : id, desc: it ? it.desc : '' }); return true;
  }
  /** 코르테스 이야기에서 이미 편을 골랐는가 (그러면 이 이야기는 열리지 않는다) */
  function azTaken() { var a = S().aztec; return !!(a && ((a.side && a.side !== 'player') || (a.end && a.end !== 'player'))); }

  /** 사건으로 부하가 된다 (js/systems/aztec.js joinMate와 같은 방식) */
  function joinMate(id, loyal) {
    var s = S(), m = G.MATE && G.MATE[id]; if (!m || hasMate(id)) return false;
    delete s.flags['gone_' + id];
    if (R.tidyCaptains) R.tidyCaptains();
    var role = G.ROLES.map(function (r) { return r.id; }).filter(function (rid) { return !s.mates.some(function (x) { return x.role === rid; }); })[0] || 'none';
    var nm = { id: id, role: role, ev: 1, joined: today(), loyal: loyal || 60, from: cityNow() };
    if (role === 'none') { var free = s.fleet.ships.slice(1).filter(function (x) { return !R.captain(x); })[0]; if (free) { nm.role = 'captain'; nm.ship = free.uid; } }
    if (!G.State.recruitMate(s, nm, 'event')) return false;
    if (G.CrewAuto) G.CrewAuto.refresh();
    log(U.j(m.name, '이/가') + ' 동료가 되었다.');
    UI.toast(m.name + ' 동료가 되었다. (' + (R.roleName ? R.roleName(nm) : nm.role) + ')', 'people', 5000);
    return true;
  }
  /** 도시 안에서 뭍의 싸움 — 함대의 선원으로 (aztec.js fight와 같다) */
  async function fight(name, n, o) {
    o = o || {};
    var s = S(), L = G.Scenes && G.Scenes.land; if (!L || !L.landBattle) return 'win';
    var keep = s.loc.party; s.loc.party = Math.max(1, s.fleet.crew);
    try { return await L.landBattle(name, n, false, { kind: o.kind || 'native', guns: !!o.guns, leader: o.leader, winText: o.winText }); }
    finally { if (keep != null) s.loc.party = keep; else delete s.loc.party; }
  }

  // ================================================================ 코르테스 이야기 닫기 · 다시 열기
  var AZ_STEPS = ['rumor', 'sea', 'vc', 'tlax', 'aud', 'cemp', 'mass', 'noche', 'otumba', 'pox', 'lake'];
  var AZ_NEWS = ['sail', 'enter', 'narvaez', 'toxcatl', 'moct', 'noche', 'otumba', 'pox', 'cuitla', 'war', 'brig', 'crown', 'mexico'];
  /** 손을 잡은 동안: 코르테스 이야기의 장면을 잠근다 (소식은 그대로 — 기한을 넘기면 되돌린다) */
  function holdAztec(b) {
    var s = S();
    b.azPrev = s.aztec ? JSON.parse(JSON.stringify(s.aztec)) : null;
    var a = s.aztec || (s.aztec = { told: {} }); a.told = a.told || {};
    AZ_STEPS.forEach(function (k) { if (!a[k]) a[k] = 'rise'; });
    a.side = 'player'; a.lock = 1;
  }
  function releaseAztec(b) {
    var s = S(), told = (s.aztec && s.aztec.told) || {};
    if (b.azPrev) { s.aztec = b.azPrev; s.aztec.told = Object.assign(s.aztec.told || {}, told); }
    else if (Object.keys(told).length) s.aztec = { told: told };   // 소식은 이미 알린 것으로 — 장면은 처음부터 다시 열린다
    else delete s.aztec;
    delete b.azPrev;
  }
  /** 제독이 끝냈다: 코르테스 이야기의 소식과 장면을 모두 닫는다 */
  function closeAztec() {
    var s = S(), a = s.aztec || (s.aztec = { told: {} }); a.told = a.told || {};
    AZ_STEPS.forEach(function (k) { if (!a[k]) a[k] = 'rise'; });
    AZ_NEWS.forEach(function (k) { a.told[k] = 1; });
    a.side = 'player'; a.lock = 1; a.end = 'player'; a.endDay = dayNow();
  }

  // ================================================================ ① 트라파의 공물 창고
  function tlapaOpen() {
    var b = st(), k = K(); if (!b || cityNow() !== TRAPA) return false;
    if (b.ally || b.refused || b.won || azTaken()) return false;
    var t = today(); if (t < k.from || t > k.meetTo) return false;
    return !(b.cool && dayNow() < b.cool);
  }
  async function tlapa() {
    var b = st(), s = S(), k = K(), again = !!b.met; b.met = 1;
    var go = await withPic('aztecrise_tlapa', '트라파의 공물 창고', async function () {
      if (again) await play([
        [null, '트라파. 계단밭 위 공물 창고의 돌담에 지난번 싸움의 화살 자국이 그대로 남아 있다. 망루의 북이 다시 울린다.'],
        ['ixtlil', '(망루 위에서) 또 왔구나, 하얀 얼굴. 이번에는 돌아가지 못할 것이다.']
      ]);
      else await play([
        [null, '트라파. 산비탈 계단밭 사이로 돌담을 두른 공물 창고가 늘어서 있다. 면 망토 더미, 카카오 자루, 금가루를 채운 깃대 대롱이 지붕 아래까지 쌓였다.'],
        [null, '창고 앞에서 꽃다발 지팡이를 짚고 서 있던 관리가 제독 일행을 보자 지팡이를 떨어뜨린다.'],
        ['ar_calpixqui', '하, 하얀 얼굴! 동쪽 바다에서 온 자들이다! 황제 폐하의 명이다 — 수염 난 하얀 자를 보면 붙잡아 호수의 도시로 보내라!'],
        [null, '망루에서 소라 나팔과 북이 울린다. 솜 갑옷을 입은 전사들이 흑요석 날을 박은 나무 칼(마쿠아우이틀)을 들고 쏟아져 나온다. 그 뒤로 독수리 깃 망토를 두른 젊은 대장이 서 있다.'],
        ['ixtlil', '물러서지 마라! 공물 한 자루라도 빼앗기면 호수의 도시는 우리 목을 거둔다. 저 하얀 자들도 공물로 바쳐 버려라!']
      ]);
      return UI.ask('트라파의 공물 수비대가 덮쳐 온다.', [
        { label: '맞서 싸운다', value: 'fight' },
        { label: '싸우지 않고 물러난다 (' + k.cool + '일 뒤에 다시)', value: 'back' }], me());
    });
    if (go !== 'fight') { b.cool = dayNow() + k.cool; log('트라파의 공물 수비대를 피해 물러났다.'); refresh(); return; }
    var res = await fight('트라파의 공물 수비대', sized(k.garrison), { leader: '익스틀릴소치틀', winText: '트라파의 공물 수비대를 물리쳤다' });
    if (res !== 'win') {
      b.cool = dayNow() + k.cool;
      await play([['ixtlil', '(창고 돌담 위에서) 천둥 막대도 별것 아니구나! 다시 오너라, 하얀 얼굴 — 그때는 호수의 신전 계단을 오르게 해 주마.']]);
      log('트라파의 공물 수비대에게 밀려 물러났다.'); refresh(); return;
    }
    await pact(b, s);
  }
  async function pact(b, s) {
    var k = K();
    var v = await withPic('aztecrise_pact', '흑요석이 꺾인 자리', async function () {
      await play([
        [null, '싸움이 끝난 공물 창고 앞. 젊은 대장이 부러진 마쿠아우이틀을 짚고 무릎을 세운다. 이마에서 흐른 피가 독수리 깃을 적셨다.'],
        ['ixtlil', '…하, 하하. 천둥을 쥐고 사슴을 타는 자들이라더니, 소문이 맞았구나. 쏴라. 어차피 나는 이 먼 남쪽 골짜기에서 남의 공물 자루나 세다 죽을 몸이었다.'],
        ['P', '창고지기치고는 칼이 너무 날카롭다. 너는 누구냐?'],
        ['ixtlil', '나는 익스틀릴소치틀. 텍스코코의 시인왕 네사우알필리의 아들이다. 아버지가 돌아가셨을 때 호수 동쪽의 왕좌는 내 것이어야 했다.'],
        ['ixtlil', '그런데 호수의 목테수마가 제 누이의 아들 카카마를 그 자리에 앉혔다. 나를 이 산골로 보내면서 말하더군. 「공물이나 세어라. 셈이 맞으면 목숨은 붙어 있을 것이다.」'],
        ['ixtlil', '(공물 그림 장부를 내던지며) 삼 년이다. 텍스코코의 왕자가 남의 카카오 자루를 세며 산 것이 삼 년이다.'],
        ['ixtlil', '…바다의 사람. 이왕 이렇게 된 바에야, 나는 메시카를 무너뜨리겠다. 네 천둥 막대와 네 사슴을 빌려 다오.'],
        ['ixtlil', '호수의 왕좌를 무너뜨리면 목테수마의 금은 모두 네 것이다. 땅은 네 왕에게 바치겠다. 나는 텍스코코만 돌려받으면 된다. 아콜우아의 전사들이 산속에서 내 북소리를 기다리고 있다.']
      ]);
      return UI.ask('텍스코코의 왕자 익스틀릴소치틀이 메시카를 무너뜨리는 데 힘을 빌려 달라고 한다.', [
        { label: '힘을 빌려준다 — 호수의 도시를 친다', value: 'ally' },
        { label: '남의 나라를 무너뜨리는 일에는 끼지 않겠다 — 거절한다', value: 'no' }], me());
    });
    if (v === 'ally') {
      b.ally = 1; b.allyDay = dayNow(); holdAztec(b);
      keepsake('az_tlapa_tally');
      await play([
        ['ixtlil', '좋다! 그럼 호수의 도시에서 만나자. 내 전사들은 텍스코코 쪽 북쪽 둑길에 카누를 숨겨 두고 기다리겠다. 네가 남쪽 둑길에 들어서는 날, 북이 울릴 것이다.'],
        ['ixtlil', '다만 「하나의 갈대」의 해가 저물기 전에 와라. 사제들은 그 해에 동쪽에서 누가 온다고 노래한다. 동쪽 바다에 다른 하얀 사람들의 배가 보였다는 말도 있다. …늦으면, 나는 그자들과 손을 잡을지도 모른다.'],
        ['ixtlil', '이 장부는 가져가라. 내가 세어 온 메시카의 공물이다. 이제 셈은 끝났다.']
      ]);
      G.Fame.add('so', 30);
      log('트라파에서 텍스코코의 왕자 익스틀릴소치틀과 손을 잡았다. ' + dateText(K().allyTo) + '까지 테노치티틀란의 남쪽 둑길로 간다.');
      UI.toast('익스틀릴소치틀과 손을 잡았다 — 테노치티틀란으로 (' + dateText(k.allyTo) + '까지)', 'people', 6000);
    } else {
      b.refused = 1;
      await play([
        ['ixtlil', '…그런가. 칼을 이긴 자가 왕좌는 싫다는구나. 이상한 바다의 사람이다.'],
        ['ixtlil', '그렇다면 언젠가 다른 하얀 사람이 이 말을 듣게 되겠지. 그자는 너처럼 거절하지 않을 것이다.']
      ]);
      log('트라파에서 익스틀릴소치틀의 손을 뿌리쳤다. 그는 남은 전사들을 이끌고 북쪽 산으로 사라졌다.');
    }
    refresh();
  }

  // ================================================================ ② 호수 위의 도시 — 둑길과 대신전
  function tenochOpen() {
    var b = st(); if (!b || cityNow() !== TENOCH || !b.ally || b.won || b.lapsed) return false;
    if (today() > K().allyTo) return false;
    return !(b.cool && dayNow() < b.cool);
  }
  async function tenoch() {
    var b = st(), s = S(), k = K();
    if (!b.wave1) {
      var first = b.god == null;
      await withPic('aztecrise_causeway', '남쪽 둑길', async function () {
        await play([
          [null, '테노치티틀란. 남쪽 둑길 끝, 호수 한가운데에 하얀 도시가 떠 있다. 쌍둥이 신전을 얹은 대피라미드 꼭대기에서 검은 연기가 오른다.'],
          [null, first ? '둑길 한가운데에 깃털 가마가 멈춘다. 독수리 머리 투구를 쓴 사내가 내려선다 — 황제의 아우, 이스타팔라파의 군주 쿠이틀라우아크다.' : '둑길 위에 독수리 전사들이 다시 늘어섰다. 쿠이틀라우아크가 흑요석 칼끝으로 제독을 가리킨다.']
        ]);
        if (first) {
          await play([['cuitlahuac', '형님께서 너희가 무엇이냐 물으라 하셨다. 동쪽 바다로 떠났던 깃털 달린 뱀, 케찰코아틀이 돌아온 것이냐. 아니면 그저 금에 굶주린 사람이냐.']]);
          var g = await UI.ask('쿠이틀라우아크가 묻는다 — 「너는 신이냐?」', [
            { label: '「나는 신이 아니다. 바다를 건너온 사람이다.」', value: 0 },
            { label: '「깃털 달린 뱀이 돌아왔다고 황제에게 전하라.」', value: 1 }], me());
          b.god = g ? 1 : 0;
          await play([g
            ? ['cuitlahuac', '…형님이 그 말을 들으면 무릎이 꺾이겠지. 그러나 나는 꺾이지 않는다. 신이라면 흑요석에 베여도 피를 흘리지 않겠지. 어디 보자.']
            : ['cuitlahuac', '정직하군. 정직한 사람이 텍스코코의 배신자와 손을 잡았는가? 메시카는 사람과는 싸울 줄 안다.']]);
        }
        await play([
          ['cuitlahuac', '독수리와 재규어여! 둑길을 지켜라! 한 걸음도 호수의 도시에 들이지 마라!'],
          [null, '그때 북쪽 둑길 너머에서 북소리가 울린다. 갈대숲에서 카누 수백 척이 쏟아져 나온다 — 아콜우아의 붉은 띠를 맨 전사들이다.'],
          ['ixtlil', '바다의 사람! 북쪽 둑길은 내가 맡는다! 남쪽을 뚫어라 — 신전 계단에서 만나자!']
        ]);
      });
      var r1 = await fight('남쪽 둑길의 독수리 전사', sized(k.causeway), { leader: '쿠이틀라우아크', winText: '남쪽 둑길을 뚫었다' });
      if (r1 !== 'win') { b.cool = dayNow() + k.retry; await play([['ixtlil', '(멀리서 소라 나팔로) 물러서라, 바다의 사람! 북쪽 둑길은 내가 붙잡아 두겠다. 다시 와라 — 하나의 갈대의 해가 저물기 전에!']]); log('테노치티틀란 남쪽 둑길에서 밀려났다.'); refresh(); return; }
      b.wave1 = 1;
      if (!(await UI.confirm('둑길이 뚫렸다. 대신전 계단 아래에 재규어 전사들이 모여든다. 이대로 신전까지 밀고 들어가겠는가?', '밀고 들어간다', '물러나 다시 온다'))) {
        b.cool = dayNow() + k.retry; log('테노치티틀란의 남쪽 둑길을 뚫었지만 대신전 앞에서 물러났다.'); refresh(); return;
      }
    } else {
      await play([[null, '테노치티틀란. 남쪽 둑길은 지난 싸움 뒤 익스틀릴소치틀의 전사들이 지키고 있다. 대신전 계단 아래에 재규어 전사들이 다시 늘어섰다.']]);
    }
    await play([[null, '대신전의 계단 아래. 얼룩무늬 가죽을 뒤집어쓴 재규어 전사들이 방패를 맞대고 늘어선다. 꼭대기의 큰북이 하늘을 찢을 듯 울린다.']]);
    var r2 = await fight('대신전 계단의 재규어 전사', sized(k.temple), { leader: '재규어 전사 대장', winText: '대신전 계단을 올랐다' });
    if (r2 !== 'win') { b.cool = dayNow() + k.retry; log('테노치티틀란 대신전 계단 아래에서 밀려났다.'); refresh(); return; }
    b.won = 1; b.wonAt = today(); b.wonDay = dayNow(); delete b.cool;
    closeAztec(); delete b.azPrev;
    await afterWin(b, s);
  }

  // ================================================================ ③ ~ ⑥ 이긴 뒤 (저장 뒤에 불러와도 남은 장면부터)
  async function afterWin(b, s) {
    if (!b.omen) await omen(b);
    if (!b.vault) await vault(b, s, false);
    if (!b.prince) await prince(b, s);
    if (!b.final) finish(b, s);
  }
  async function omen(b) {
    b.omen = 1;
    await withPic('aztecrise_omen', '하나의 갈대의 해', function () { return play([
      [null, '대신전 꼭대기. 피 묻은 돌 제단 곁에 늙은 황제가 앉아 있다. 싸움 중에 지붕에 올라 백성을 달래다 날아든 돌에 맞았다고 한다. 청록 모자이크 관은 벗어 무릎 위에 놓았다.'],
      ['moctezuma', '앉아라, 바다의 사람. 나는 열 해 전부터 이 날을 알고 있었다.'],
      ['moctezuma', '한밤의 하늘에 불기둥이 섰다. 우이칠로포치틀리의 신전이 아무도 불을 지르지 않았는데 타올랐다. 바람 한 점 없는 날 호수가 끓어 넘쳐 집들을 쓸어 갔다.'],
      ['moctezuma', '밤마다 한 여인이 거리를 헤매며 울었지. 「내 아이들아, 우리는 멀리 떠나야 한다. 너희를 어디로 데려가야 하느냐.」'],
      ['moctezuma', '어부들이 잿빛 두루미 한 마리를 잡아 왔다. 그 새의 머리에 거울이 박혀 있었다. 거울 속에 사슴을 타고 바다를 건너오는 사람들이 보였다. …바로 너희였다.'],
      b.god
        ? ['moctezuma', '아우는 네가 깃털 달린 뱀이라 했다지. 아니다. 케찰코아틀은 텍스코코의 배신자를 데리고 오지 않는다. …그래도 오래된 노래는 맞았다. 「하나의 갈대의 해, 동쪽에서 온 자가 왕좌를 거둔다.」']
        : ['moctezuma', '너는 스스로 신이 아니라고 했다더군. 그 말이 더 무섭다. 신이 아닌 사람이 오래된 노래를 이루었으니. 「하나의 갈대의 해, 동쪽에서 온 자가 왕좌를 거둔다.」'],
      ['moctezuma', '조상들의 노래가 맞았다. 노래를 들은 자가 노래를 거스를 수는 없다. …이 거울은 네가 가져가라. 나는 더 보지 않아도 된다.'],
      ['moctezuma', '내 백성을 부탁한다. 그리고… 내 아들은 무릎을 꿇지 않을 것이다. 그 아이를 탓하지 마라.'],
      [null, '황제는 눈을 감았다. 대신전의 큰북이 멈추었다. 호수 위로 저녁 바람이 지나간다. — 목테수마 2세가 숨을 거두었다.']
    ]); });
    keepsake('az_omen_mirror');
    log('테노치티틀란 대신전에서 목테수마 2세가 「하나의 갈대의 해」의 노래가 맞았다며 숨을 거두었다.');
  }

  /** 금을 실을 수 있는 칸 — 부피와 무게 가운데 먼저 걸리는 쪽 (js/systems/cargo.js CG.room) */
  function goldRoom() {
    var f = S().fleet, id = 'gold'; if (!G.GOOD || !G.GOOD[id]) return { n: 0, why: 'none' };
    var kindOk = !!f.cargo[id] || Object.keys(f.cargo).length < (R.maxKinds ? R.maxKinds() : 99);
    if (!kindOk) return { n: 0, why: 'kinds' };
    var n = G.Cargo && G.Cargo.room ? G.Cargo.room(id) : Math.max(0, Math.floor(R.free ? R.free() : 0));
    return { n: Math.max(0, n), why: n > 0 ? '' : 'full' };
  }
  AR.goldRoom = goldRoom;
  function loadGold(n) {
    var s = S(), f = s.fleet, id = 'gold'; if (!(n > 0)) return 0;
    var cg = f.cargo[id];
    if (cg) { R.addCargoLot(cg, 'x', n, 0); cg.cost = Math.round(cg.cost * cg.q / (cg.q + n)); cg.q += n; }
    else { f.cargo[id] = { q: n, cost: 0, from: null, d: s.day, prize: true, lots: { x: { q: n, cost: 0 } } }; }
    return n;
  }
  AR.loadGold = loadGold;
  function vaultOpen() {
    var b = st(); return !!(b && cityNow() === TENOCH && b.won && b.final && b.vault === 'later' && today() <= K().vaultTo);
  }
  async function vault(b, s, back) {
    var rm = goldRoom(), gp = (G.GOOD.gold && G.GOOD.gold.p) || 175;
    await withPic('aztecrise_vault', '아샤야카틀 궁의 봉한 방', async function () {
      if (back) await play([[null, '아샤야카틀의 궁. 익스틀릴소치틀의 전사가 지키던 봉한 방의 회벽을 다시 허문다. 어둠 속에서 누런 빛이 번진다.']]);
      else await play([
        ['ixtlil', '(피 묻은 얼굴로 웃으며) 이리 와라, 바다의 사람. 목테수마의 아버지 아샤야카틀의 궁이다. 이 벽을 봐라 — 새로 바른 회벽이다. 메시카는 보물을 벽 속에 묻는다.'],
        [null, '전사들이 돌망치로 회벽을 허물자 어둠 속에서 누런 빛이 번진다. 수레바퀴만 한 금 원반, 금 목걸이, 금가루를 채운 깃대 대롱, 금으로 빚은 새와 물고기와 옥수수 이삭… 방 하나가 천장까지 가득하다.'],
        ['ixtlil', '약속대로다. 네 배에 실을 수 있는 만큼 실어 가라. 남는 것은 네 왕의 몫으로 다시 봉해 두겠다.']
      ]);
    });
    var opts = [], q;
    if (rm.n > 0) {
      q = '봉한 방의 금 — 빈 짐칸 ' + U.num(rm.n) + '통 (금 1통 ≈ ' + U.num(gp) + '닢)';
      opts.push({ label: '빈 짐칸을 금으로 가득 채운다 (금 ' + U.num(rm.n) + '통)', value: 'load' });
      if (today() <= K().vaultTo) opts.push({ label: '짐을 비운 배로 다시 와서 더 싣는다 (' + dateText(K().vaultTo) + '까지 봉해 둔다)', value: 'later' });
    } else {
      q = rm.why === 'kinds' ? '봉한 방의 금 — 짐칸에 실은 물건 가짓수가 꽉 차 금을 실을 자리가 없다' : '봉한 방의 금 — 짐칸에 빈자리가 없다';
      opts.push({ label: '짐을 비운 배로 다시 온다 (' + dateText(K().vaultTo) + '까지 봉해 둔다)', value: 'later' });
      if (back) opts.push({ label: '금은 포기한다 — 방을 왕의 몫으로 봉한다', value: 'give' });
    }
    var v = await UI.ask(q, opts, me());
    if (v === 'load') {
      var n = loadGold(rm.n); b.vault = 'loaded'; b.gold = (b.gold || 0) + n;
      await play([[null, '선원들이 금 원반과 대롱을 바구니에 담아 둑길을 오간다. 하룻밤 사이에 배의 짐칸이 누런 빛으로 가득 찼다. 흘수가 한 뼘이나 내려앉았다.']]);
      log('아샤야카틀 궁의 봉한 방에서 금 ' + U.num(n) + '통을 빈 짐칸에 가득 실었다.');
      UI.toast('금 ' + U.num(n) + '통을 실었다 — 짐칸이 금으로 가득 찼다', 'coin', 6000);
    } else if (v === 'give') {
      b.vault = 'given';
      log('아샤야카틀 궁의 봉한 방을 왕의 몫으로 다시 봉했다.');
    } else {
      b.vault = 'later';
      await play([['ixtlil', '좋을 대로. 방은 내 전사들이 지킨다. 짐칸을 비우고 다시 와라 — 호수의 도시가 서 있는 동안은.']]);
      log('아샤야카틀 궁의 봉한 방을 다시 봉해 두었다. 짐칸을 비우고 ' + dateText(K().vaultTo) + '까지 테노치티틀란에 다시 오면 금을 실을 수 있다.');
    }
    refresh();
  }

  async function prince(b, s) {
    var v = await withPic('aztecrise_prince', '무릎 꿇은 사람들', async function () {
      await play([
        [null, '궁의 뜰. 붙잡힌 메시카의 귀족들이 돌바닥에 이마를 대고 엎드려 있다. 깃털 장식이 흐트러지고, 누군가는 금 팔찌를 풀어 앞에 내밀고 있다.'],
        ['ar_noble', '바다의 주인이시여, 목숨만은! 금이든 카카오든, 땅이든 딸이든 드리겠습니다! 무엇이든 말씀만 하십시오!'],
        ['ar_noble2', '저는, 저는 처음부터 하얀 분들을 맞아들이자고 아뢰었습니다! 황제께서 듣지 않으셨을 뿐, 저는 아무 죄가 없습니다!'],
        [null, '엎드린 등들 사이에 단 한 사람만 서 있다. 스물 남짓한 젊은이. 이마에 청록 띠, 등에는 아버지의 것과 같은 케찰 깃털. 두 손은 등 뒤로 묶였지만 턱은 들려 있다.'],
        ['ixtlil', '목테수마의 맏아들 치말포포카다. 「연기 나는 방패」. 메시카가 다음 틀라토아니로 길러 온 황태자지. …바다의 사람, 저자는 살려 두면 안 된다. 저 눈을 봐라.'],
        ['chimalpopoca', '텍스코코의 배신자는 말이 많구나. 바다의 사람, 너에게 하나만 말하겠다.'],
        ['chimalpopoca', '메시카의 아들은 무릎을 꿇어 목숨을 빌지 않는다. 아버지는 하늘의 뜻이라 하셨다. 나는 하늘에게 묻지 않겠다.'],
        ['chimalpopoca', '죽이려거든 서 있는 나를 죽여라. 엎드린 자의 등을 찌르는 것은 전사의 일이 아니다.'],
        ['ar_noble', '와, 왕자님, 제발…! 무릎을 꿇으십시오! 저분의 노여움을 사면 우리 모두…!'],
        ['chimalpopoca', '꿇는 것은 네 무릎이다. 내 것은 아니다.']
      ]);
      if (G.Arslan && G.Arslan.refuses(G.MATE.az_chimal)) return 'free';
      return UI.ask('엎드린 귀족들 사이에 홀로 서 있는 황태자 치말포포카 — 어떻게 하겠는가?', [
        { label: '「너 같은 사내라면 내 배에 태우겠다」 — 황태자를 동료로 맞는다 (귀족들도 살려 준다)', value: 'mate' },
        { label: '「모두 살려 주겠다. 너도 가라」 — 황태자를 풀어 준다', value: 'free' }], me());
    });
    if (v === 'mate') {
      b.prince = 'mate';
      await play([
        ['chimalpopoca', '…나를 살려 주고, 사슬 대신 배를 주겠다는 건가.'],
        ['chimalpopoca', '좋다. 그러나 너를 주인이라 부르지는 않겠다. 메시카의 아들은 진 빚을 반드시 갚는다. 네 배가 바다에 떠 있는 동안 나는 네 곁에 서겠다 — 빚을 다 갚는 날까지.'],
        ['ixtlil', '(코웃음 치며) 후회할 거다, 바다의 사람. 독수리 새끼를 품에 넣는 셈이니. …나는 텍스코코로 돌아간다. 약속은 지켰다.']
      ]);
      joinMate('az_chimal', K().loyal);
    } else {
      b.prince = 'free'; b.freeDay = dayNow();
      await play([
        ['chimalpopoca', '목숨을 빚졌다. 잊지 않겠다. …그러나 다음에 만날 때도 나는 메시카의 아들일 것이다.'],
        [null, '황태자는 엎드린 귀족들을 하나하나 일으켜 세우고는, 돌아보지 않고 남쪽 둑길로 걸어 나갔다.'],
        ['ixtlil', '…독수리 새끼를 놓아주는구나. 언젠가 남쪽 산에서 연기가 오를 거다.']
      ]);
      log('테노치티틀란에서 황태자 치말포포카와 메시카의 귀족들을 모두 풀어 주었다. 황태자는 남쪽 산으로 떠났다.');
    }
  }

  function finish(b, s) {
    b.final = 1;
    var k = K(), owner = R.myOwnerName ? R.myOwnerName(s.date.y) : (s.player.nation === 'PT' ? '포르투갈' : s.date.y < 1516 ? '카스티야' : '에스파냐');
    var held = s.conquests || (s.conquests = {}), names = [];
    [TENOCH, TRAPA, MITLA, MEXICO].forEach(function (id) {
      var c = G.CITY_DATA[id]; if (!c) return;
      var from = R.cityOwner ? R.cityOwner(c) : c.nation;
      held[id] = { owner: owner, from: from, date: { y: s.date.y, m: s.date.m, d: s.date.d }, day: s.day, by: 'aztecrise' };
      if (id !== MEXICO) names.push(c.name);
    });
    var bt = G.Fame ? G.Fame.add('bt', k.fame) : 0;
    s.player.notoriety = (s.player.notoriety || 0) + k.noto;
    G.State.logHistory('아즈텍 제국이 무너졌다. ' + names.join('·') + U.jx(names.join('·'), '이/가') + ' ' + owner + '의 영토가 되었다. (전투 명성 +' + U.num(bt) + ' · 악명 +' + k.noto + ')', 'changed');
    UI.toast('아즈텍 제국의 멸망 — ' + names.join('·') + U.jx(names.join('·'), '이/가') + ' ' + owner + ' 영토로' + (b.gold ? ' · 금 ' + U.num(b.gold) + '통' : ''), 'crown', 7000);
    refresh();
  }

  // 풀어 준 황태자를 트라파에서 다시 만난다
  function againOpen() {
    var b = st(); return !!(b && cityNow() === TRAPA && b.prince === 'free' && b.freeDay != null && dayNow() >= b.freeDay + K().freeAgain && !hasMate('az_chimal') && S().date.y < 1570);
  }
  async function again() {
    var b = st();
    var v = await withPic('aztecrise_tlapa', '산골의 연기', async function () {
      await play([
        [null, '트라파. 공물 창고는 비었고 돌담 위로 옥수수 줄기가 자랐다. 계단밭 끝에서 한 줄기 연기가 오른다. 그 곁에 케찰 깃털을 꽂은 젊은이가 서 있다.'],
        ['chimalpopoca', '바다의 사람. 남쪽 산을 돌아보고 왔다. 메시카의 사람들은 밭을 갈고 있고, 아무도 나를 틀라토아니라 부르지 않더군. 그것으로 됐다.'],
        ['chimalpopoca', '…그런데 빚은 아직 그대로다. 메시카의 아들은 진 빚을 안고 늙지 않는다. 네 배에 자리가 있다면 — 나는 네 곁에 서겠다. 주인으로는 부르지 않겠지만.']
      ]);
      if (G.Arslan && G.Arslan.refuses(G.MATE.az_chimal)) { await G.Arslan.refuse(); return 'no'; }
      return UI.ask('황태자 치말포포카가 배에 오르겠다고 한다.', [
        { label: '배에 태운다', value: 'mate' },
        { label: '「빚은 없다. 네 산을 지켜라」 — 사양한다', value: 'no' }], me());
    });
    if (v === 'mate') { b.prince = 'mate'; joinMate('az_chimal', K().loyal); }
    else { b.prince = 'gone'; await play([['chimalpopoca', '…그렇다면 이 연기가 꺼지지 않게 지키겠다. 잘 가라, 바다의 사람.']]); log('트라파에서 치말포포카와 작별했다.'); }
    refresh();
  }

  // ================================================================ 날마다 — 소식
  AR.daily = function () {
    var s = S(), b = s && s.aztecRise, out = []; if (!b) return out;
    var t = today(), d = dayNow(), told = b.told || (b.told = {});
    function news(key, ok, icon, text) { if (!told[key] && ok) { told[key] = 1; out.push({ icon: icon, history: true, historyType: b.won ? 'changed' : 'player', text: text }); } }
    // 기한을 넘겼다 — 익스틀릴소치틀은 다른 하얀 사람과 손잡는다, 코르테스 이야기가 다시 열린다
    if (b.ally && !b.won && !b.lapsed && t > K().allyTo) {
      b.lapsed = 1; releaseAztec(b);
      out.push({ icon: 'scroll', history: true, historyType: 'player', text: '【북쪽 둑길의 북】 하나의 갈대의 해가 저물도록 제독은 오지 않았다. 텍스코코의 왕자 익스틀릴소치틀이 동쪽 바다에서 온 다른 하얀 사람 — 코르테스라는 사내와 손을 잡았다는 소문이 돈다.' });
    }
    if (b.won) {
      var owner = (s.conquests && s.conquests[TENOCH] && s.conquests[TENOCH].owner) || '제독의 나라';
      var when = b.wonAt < 15190218 ? idxOf(15190218) : b.wonAt < 15190421 ? idxOf(15190421) : (b.wonDay || 0) + 25;
      news('cortes', d >= when, 'sail', b.wonAt < 15190218
        ? '【코르테스의 닻】 쿠바의 에르난 코르테스가 서쪽 황금 왕국을 치려고 배 열한 척을 꾸렸다가, 호수의 도시에 이미 ' + owner + '의 깃발이 섰다는 소식에 닻을 내렸다. 총독 벨라스케스와 크게 다퉜다고 한다.'
        : '【코르테스의 닻】 코르테스의 배들이 멕시코 만 바닷가에 닿았으나, 호수의 도시에는 이미 ' + owner + '의 깃발이 서 있었다. 그는 금 몇 조각을 사들이고 쿠바로 돌아갔다고 한다.');
      news('city', t >= 15210813, 'scroll', '【새 도시】 ' + owner + '의 총독이 무너진 호수의 도시를 허물고 그 돌로 새 도시를 짓기 시작했다. 사람들은 이 도시를 「멕시코」라 부른다. 대신전 자리에는 성당이 선다.');
    }
    if (b.refused) news('ixtlil', t >= 15201201, 'scroll', '【텍스코코의 왕자】 트라파의 산골에서 만났던 젊은 대장 익스틀릴소치틀이 코르테스라는 하얀 사람에게 아콜우아의 전사와 카누를 보탰다고 한다. 그는 끝내 다른 하얀 사람에게서 그 말을 들어 주었다.');
    return out;
  };

  // ================================================================ 아즈텍 황제 후원자 자리 — 제독이 무너뜨린 뒤로는 빈다 (js/systems/sponsor.js SP.holder)
  function wrapSponsor() {
    var SP = G.Sponsor; if (!SP || !SP.holder || SP._aztecRise) return; SP._aztecRise = true;
    var hd = SP.holder;
    SP.holder = function (sp, date) {
      if (sp && sp.id === 'az_king') { var s = S(), b = s && s.aztecRise; if (b && b.won && b.wonAt) { var dt = date || s.date; if (U.dateNum(dt) >= b.wonAt) return null; } }
      return hd.apply(this, arguments);
    };
    SP.VACANCY = SP.VACANCY || {};
    if (!SP.VACANCY.az_king) SP.VACANCY.az_king = [[1515, 1700, '호수의 왕좌는 비었습니다. 목테수마 폐하께서 「하나의 갈대의 해」에 숨을 거두신 뒤로, 이 궁은 바다 건너 나라의 총독이 다스립니다.']];
  }
  function hookDaily() {
    var W = G.World; if (!W || !W.daily || W._aztecRise) return; W._aztecRise = true;
    var od = W.daily;
    W.daily = function () { var out = od.apply(this, arguments) || []; try { out = out.concat(AR.daily()); } catch (e) { console.error(e); } return out; };
  }
  AR.init = function () { wrapSponsor(); hookDaily(); };
  AR.init();

  // ================================================================ 도시에 들어설 때 · 수첩
  function restOpen() { var b = st(); return !!(b && cityNow() === TENOCH && b.won && !b.final); }
  AR.pending = function () {
    var s = S(); if (!s || cityNow() == null) return false;
    AR.init();
    return restOpen() || tlapaOpen() || tenochOpen() || vaultOpen() || againOpen();
  };
  AR.check = async function () {
    if (AR._busy) return false; AR._busy = true;
    var s = S();
    try {
      if (restOpen()) await afterWin(st(), s);
      else if (tenochOpen()) await tenoch();
      else if (vaultOpen()) await vault(st(), s, true);
      else if (tlapaOpen()) await tlapa();
      else if (againOpen()) await again();
    } catch (e) { console.error(e); }
    AR._busy = false;
    return true;
  };
  AR.html = function () {
    var s = S(), b = s && s.aztecRise; if (!b) return '';
    var t = today(), li = [];
    if (b.ally && !b.won && !b.lapsed && t <= K().allyTo) li.push(dateText(K().allyTo) + '까지 테노치티틀란 — 남쪽 둑길 (익스틀릴소치틀이 북쪽 둑길에서 기다린다)');
    if (b.won && b.vault === 'later' && t <= K().vaultTo) li.push(dateText(K().vaultTo) + '까지 테노치티틀란 — 아샤야카틀 궁의 봉한 방 (짐칸을 비워서)');
    if (b.prince === 'free' && b.freeDay != null && dayNow() >= b.freeDay + K().freeAgain && !hasMate('az_chimal')) li.push('트라파 — 계단밭 끝에서 오르는 연기');
    if (!li.length) return '';
    return '<div class="sep"></div><h4 style="margin:0 0 8px">하나의 갈대의 해</h4><ul>' + li.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul>';
  };
  if (G.Court && G.Court.taskHtml && !G.Court._aztecRiseHtml) { G.Court._aztecRiseHtml = true; var th = G.Court.taskHtml; G.Court.taskHtml = function () { return th.apply(this, arguments) + AR.html(); }; }
  AR._t = { tlapa: tlapa, pact: pact, tenoch: tenoch, omen: omen, vault: vault, prince: prince, finish: finish, again: again, holdAztec: holdAztec, releaseAztec: releaseAztec, closeAztec: closeAztec };
  AR._open = { tlapa: tlapaOpen, tenoch: tenochOpen, vault: vaultOpen, again: againOpen, rest: restOpen };
})(window.G = window.G || {});
