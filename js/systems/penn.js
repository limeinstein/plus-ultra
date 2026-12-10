/* 펜실베이니아 — 퀘이커교도의 「신성한 실험」 (G.Penn) 2026-12-10 사용자 요청 「신성한 실험 이벤트」
   찰스 2세는 해군 제독 윌리엄 펜 경에게 1만 6천 파운드를 빚지고 있었다. 1681년 3월 4일, 왕은 그 빚 대신 제독의 아들에게 델라웨어 강 서쪽의 넓은 땅을 내주었다.
   퀘이커인 아들 펜은 그 땅에서 「신성한 실험」을 하려 했다 — 모든 신앙을 받아들이고, 맹세를 강요하지 않으며, 땅은 원주민에게 값을 치르고 사는 나라.
   역사는 바뀌지 않는다 — 제독은 그 곁에서 함께한다. (사람·소지품·조정값: js/data/penn.js — G.BALANCE.penn)
   ■ 흐름
     ① 화이트홀의 빚 (1681.3.4~1682.9.15, 런던): 왕이 붙인 이름 「펜실베이니아」, 런던 탑에서 쓴 책, 소책자 「펜실베이니아 이야기」.
        첫 구매자가 된다(금화 1,000 → 토지 증서) / 소책자 꾸러미를 연말까지 암스테르담의 벤저민 펄리에게 / 지켜본다
     ② 웰컴호 (1682.8.1~9.15, 런던): 펜이 함께 건너 줄 배를 청한다 → 받으면 웰컴호가 상선 호위(js/systems/escort.js)처럼 함대를 따른다.
     ③ 천연두 (바다 — 웰컴호를 호위하는 동안, 떠난 지 10일 · 서경 25° 너머): 의사 토머스 윈, 앓는 이들 곁에 앉은 펜.
        약재 3통 / 퀘이커의 침묵 예배에 함께한다 / 내 선원을 웰컴호에 보내지 않는다
     ④ 형제애의 도시 (필라델피아 — 웰컴호와 함께 닿거나, 1682.10.28~1684.8.11 펜이 머무는 동안 들르면): 뉴캐슬의 흙과 잔가지, 토머스 홈의 바둑판 도시,
        강둑의 동굴 집, 큰 법. 동굴 사람들에게 목재 10통 / 지켜본다. 토지 증서가 있으면 시내의 내 대지를 받는다.
     ⑤ 느릅나무 아래의 약속 (필라델피아, ④ 뒤 · 펜이 머무는 동안): 셰커맥슨, 레나페의 추장 타마넨드. 모직물 10통 / 지켜본다 (북미토착어를 알면 직접 말을 건넨다)
     ⑥ 크레펠트의 열세 가족 (1683.5.1~7.20, 암스테르담 — 로테르담 대신): 파스토리우스와 크레펠트의 직공들. 태워서 연말까지 필라델피아에 → 저먼타운
     ⑦ 저먼타운의 청원 (1688.3.1~6.30, 필라델피아): 사람을 사고파는 일에 맞선 아메리카의 첫 청원. 증인으로 이름을 보탠다 / 내 배의 일을 고백한다(악명) / 장사는 장사
     소식 (만난 사람만 · 만나기 전 것은 접는다): 콘코드호 · 펜이 돌아감 · 청원 · 펜이 다시 옴 · 특권 헌장 · 채무자 감옥 · 펜의 죽음 · 걷기 매매 · 아미시
   ■ 장면 그림 (없으면 건너뜀): images/legend-events/pn_*.webp (pn_whitehall · pn_pox · pn_city · pn_elm · pn_krefeld · pn_germantown · pn_petition)
   ■ 저장: s.penn = { met, deed, pamphlet: 'carry'|'done'|'late', sail: 'carry'|'done'|'lost'|'no', pox, arrive: 'escort'|'visit', house, elm,
                     krefeld: 'carry'|'done'|'late'|'no', petition, told: {} } — 없으면 새로 만든다(옛 저장 호환) */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var PN = G.Penn = {};
  function S() { return G.Game && G.Game.state; }
  function K() { return (G.BALANCE && G.BALANCE.penn) || {}; }
  function today() { return U.dateNum(S().date); }
  var NEWS_AT = { concord: 16831006, leave: 16840812, petition: 16880418, back: 16991203, charter: 17011028, fleet: 17080115, death: 17180730, walking: 17370919, amish: 17371008 };
  function st() {
    var s = S(); if (!s) return null;
    if (!s.penn) s.penn = { told: {} };
    if (!s.penn.told) s.penn.told = {};
    return s.penn;
  }
  PN.state = st;
  /** 처음 만나는 날 — 그 전의 소식은 이미 지난 일로 접는다 */
  function meet() {
    var b = st(); if (b.met) return; b.met = 1;
    var t = today(); Object.keys(NEWS_AT).forEach(function (k) { if (t > NEWS_AT[k]) b.told[k] = 1; });
  }
  function cityNow() { var s = S(); return s && s.loc && s.loc.mode === 'city' ? s.loc.city : null; }
  function at(id) { return cityNow() === id; }
  function inWin(w) { var t = today(); return t >= w.from && t <= w.to; }
  function H(id) { return G.Hist ? G.Hist.speaker(id) : { name: id, lang: 3 }; }
  function me() { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
  function first() { return G.Scenes && G.Scenes.mateSpeaker ? G.Scenes.mateSpeaker('first') : { name: '부관', lang: 3 }; }
  var CAVE = { name: '강둑의 이주민', lang: 3 }, MATE = { name: '웰컴호의 항해사', lang: 3 }, CLERK = { name: '요크 공의 관리', lang: 3 }, LENAPE = { name: '레나페의 젊은이', lang: 15 };
  async function play(lines) {
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i]; if (!l || !l[1]) continue;
      var w = l[0], who = w && typeof w === 'object' ? w : w === 'P' ? me() : w === 'F' ? first() : w ? H(w) : {};
      await UI.say(l[1], who);
    }
  }
  function pic(key, title) { return G.FamEv && G.FamEv.showPic ? G.FamEv.showPic({ img: 'legend-events/' + key, title: title }) : null; }
  async function withPic(key, title, fn) { var pc = pic(key, title) || { stop: function () { return Promise.resolve(); } }; try { return await fn(); } finally { await pc.stop(); } }
  function refresh() { if (G.Game && G.Game.refreshHud) G.Game.refreshHud(); }
  function log(t) { G.State.log(t); }
  function fame(kind, key) { var n = (K().fame || {})[key] || 0; return n ? G.Fame.add(kind, n) : 0; }
  function trust(key) { var n = (K().trust || {})[key] || 0; if (n && G.Sponsor && G.SPONSOR && G.SPONSOR.en_penn) G.Sponsor.addTrust(G.Sponsor.rel('en_penn'), n); }
  function give(id) { if (R.hasItem && R.hasItem(id)) return true; return R.addItem ? R.addItem(id) !== false : false; }
  function has(id) { return !!(R.hasItem && R.hasItem(id)); }
  function drop(id) { if (R.removeItem) R.removeItem(id); }
  function qty(id) { var c = S().fleet.cargo || {}; return c[id] ? c[id].q || 0 : 0; }
  function take(id, n) { var c = S().fleet.cargo, cg = c && c[id]; if (!cg) return 0; n = Math.min(cg.q, n); if (R.takeCargoLots) R.takeCargoLots(cg, null, n, 0); cg.q -= n; if (cg.q <= 0) delete c[id]; return n; }
  function skill(id) { var b = R.skillBest ? R.skillBest(id) : { lv: R.skill ? R.skill(id) : 0 }; return (b && b.lv) || 0; }
  function lenape() { return R.lang ? R.lang(15) || 0 : 0; }   // 북미토착어
  function numToDate(n) { return { y: Math.floor(n / 10000), m: Math.floor(n / 100) % 100, d: n % 100 }; }
  function dayOf(n) { return S().day + (U.dayIndex(numToDate(n)) - U.dayIndex(S().date)); }
  function know(id) { var s = S(); if ((s.known || []).indexOf(id) < 0) { s.known.push(id); return true; } return false; }
  var LON = function () { return K().london; }, AMS = function () { return K().amsterdam; }, PHL = function () { return K().phila; };

  // ---------------------------------------------------------------- 웰컴호를 호위로 (js/systems/escort.js 의 「따라오는 배」 — 메이플라워와 같은 방식)
  function voyage() { var n = G.Escort && G.Escort.now(); return n && n.story === 'penn' ? n : null; }
  PN.voyage = voyage;
  function startEscort() {
    var s = S(), k = K(), E = G.Escort; if (!E || E.now()) return false;
    var tid = G.SHIP.fluyt ? 'fluyt' : 'carrack', t = G.SHIP[tid], sh = R.newShip(tid, '웰컴');
    sh.guns = { type: 'saker', n: Math.min(4, t.ports) }; sh.crew = Math.round((t.crew[0] + t.crew[1]) / 2); sh.escort = true;
    var e = E.st();
    e.now = { key: 'penn', story: 'penn', from: LON(), to: PHL(), good: 'woolcloth', name: '로버트 그리너웨이', ship: sh, days: 58, plan: 0, share: 0, fee: k.pay || 1200, supply: 0,
      start: s.day, due: dayOf(k.due), stage: 'out', q: null, cost: 0 };
    e.off = null;
    if (know(PHL())) UI.toast('펜이 해도에 델라웨어 강의 새 도시 자리를 적어 주었다.', 'map', 4200);
    if (G.ShipSprite) G.ShipSprite.want([tid]);
    return true;
  }
  function finishEscort() {
    var E = G.Escort, e = E.st(), s = S();
    e.now = null; e.off = null; e.cool = s.day + ((G.BALANCE.escort || {}).cool || 25); e.done = (e.done || 0) + 1;
    s.stats.escorts = (s.stats.escorts || 0) + 1;
  }
  (function hookEscort() {
    var E = G.Escort; if (!E || E._penn) return; E._penn = true;
    var oArr = E.arrival, oDaily = E.daily, oHtml = E.html, oStat = E.statusText, oFail = E.fail;
    E.arrival = async function (c) { var n = voyage(); if (n) { n.ship.hp = n.ship.maxHp; return; } return oArr.apply(this, arguments); };
    E.daily = function () {
      var n = voyage(); if (!n) return oDaily.apply(this, arguments);
      if (S().day > n.due && !n.warned) { n.warned = 1; return [{ icon: 'ship', text: '웰컴호의 펜이 근심한다 — 「겨울이 왔소. 앓고 난 사람들이 아직 배 안에 있소. 델라웨어 강으로 서두릅시다.」' }]; }
      return [];
    };
    E.statusText = function (n) { n = n || E.now(); if (n && n.story === 'penn') { var left = n.due - S().day; return '웰컴호와 필라델피아로 · ' + (left >= 0 ? '남은 ' + left + '일' : '겨울이 왔다'); } return oStat.apply(this, arguments); };
    E.html = function (bare) {
      var n = voyage(); if (!n) return oHtml.apply(this, arguments);
      return (bare ? '' : '<div class="sep"></div><h4 style="margin:0 0 8px">웰컴호 — 윌리엄 펜과 함께 대서양을 건넌다</h4>') + '<div class="kv">' +
        '<div>배</div><div><b>웰컴호</b> · 로버트 그리너웨이 선장 · 퀘이커 백여 명 (내구 ' + Math.round(n.ship.hp) + '/' + n.ship.maxHp + ')</div>' +
        '<div>할 일</div><div>델라웨어 강의 <b>필라델피아</b>까지 함께 간다 — 함대는 웰컴호보다 빨리 가지 못한다</div>' +
        '<div>삯</div><div>펜이 닿은 날 금화 ' + U.num(K().pay || 1200) + '닢</div></div>';
    };
    E.fail = function (why) {
      var n = voyage();
      if (n) { var b = st(); b.sail = 'lost'; log('웰컴호와 떨어졌다 — 배는 제 힘으로 델라웨어 강에 닿을 것이다.'); }
      return oFail.apply(this, arguments);
    };
  })();

  // ================================================================ 소식 (만난 사람만)
  PN.daily = function () {
    var b = st(), out = []; if (!b || !b.met) return out;
    var t = today(), told = b.told;
    function news(key, ok, icon, text) { if (!told[key] && t >= NEWS_AT[key] && ok) { told[key] = 1; out.push({ icon: icon, history: true, text: text }); } }
    news('concord', b.krefeld !== 'done' && b.krefeld !== 'carry', 'ship', '【콘코드호】 크레펠트의 리넨 직공 열세 집안이 콘코드호를 타고 필라델피아에 닿았다. 파스토리우스가 그들을 이끌고 강 위쪽 숲에 마을을 그었다 — 「저먼타운」. 독일 사람들의 첫 마을이다.');
    news('leave', true, 'ship', '【펜이 떠나다】 윌리엄 펜이 잉글랜드로 돌아갔다. 남쪽 메릴랜드의 볼티모어 경과 땅 경계를 두고 다툼이 붙어, 왕궁에서 직접 따져야 한다고 한다. 「곧 돌아오겠소」 — 그는 열다섯 해 동안 돌아오지 못한다.');
    news('petition', !b.petition, 'pray', '【저먼타운의 청원】 저먼타운의 퀘이커 넷이 모임에 청원서를 냈다. 「우리가 당하기 싫은 일을 남에게 하지 말라 했으니, 사람을 사고파는 일은 옳지 않다.」 모임은 「너무 무거운 일」이라며 윗모임으로 넘겼고, 청원은 서랍 속에 묻혔다.');
    news('back', true, 'ship', '【펜이 다시 오다】 윌리엄 펜이 열다섯 해 만에 필라델피아로 돌아왔다. 둘째 아내 해나와 젊은 비서 제임스 로건이 함께 왔다. 도시는 그 사이 이천 채가 넘는 집으로 불어났다.');
    news('charter', true, 'scroll', '【특권 헌장】 펜이 펜실베이니아에 새 헌장을 내렸다. 의회가 스스로 법을 만들고, 한 분 하느님을 믿는 이는 누구든 종교 때문에 괴롭힘을 받지 않는다. 펜은 다시 잉글랜드로 떠났다 — 이번이 마지막이다.');
    news('fleet', true, 'scroll', '【채무자 감옥】 윌리엄 펜이 런던의 플리트 채무자 감옥에 갇혔다. 오래 믿고 맡긴 집사 필립 포드가 장부를 속여 펜실베이니아를 통째로 담보로 잡아 두었다고 한다. 식민지의 영주가 빚 때문에 갇힌 것이다.');
    news('death', true, 'pray', '【윌리엄 펜】 윌리엄 펜이 잉글랜드 러셔콤에서 세상을 떠났다. 여섯 해 전 쓰러진 뒤로 말도 기억도 흐려져 있었다. 필라델피아의 레나페 사람들은 「오나스(깃털 — 펜이라는 이름의 뜻)」를 위해 슬픔의 띠를 보냈다고 한다.' + (b.elm === 'gift' ? ' 셰커맥슨의 느릅나무 아래 그대가 함께 앉았던 그 사람들이다.' : ''));
    news('walking', true, 'skull', '【걷기 매매】 펜의 아들들이 레나페 사람들에게 오래된 증서를 내밀었다. 「사람이 하루 반 동안 걸어간 만큼의 땅.」 그런데 미리 길을 닦고 가장 빠른 사내들을 뛰게 해, 하루 반 만에 백 킬로미터 넘게 갔다. 아버지가 맺은 약속이 아들들 손에서 부서졌다.');
    news('amish', true, 'ship', '【채밍 낸시호】 스위스와 팔츠의 아미시 집안들이 채밍 낸시호를 타고 필라델피아에 닿았다. 펜실베이니아의 「종교의 자유」를 듣고 온 이들이다. 독일 말을 쓰는 이 농부들을 영국 사람들은 「펜실베이니아 더치」라 부르게 된다.');
    return out;
  };

  // ================================================================ ① 화이트홀의 빚 (1681.3.4~1682.9.15, 런던)
  function meetOpen() { var b = st(); return !!(b && !b.met && at(LON()) && inWin(K().meet)); }
  async function whitehall() {
    var b = st(), s = S(), k = K(); meet();
    await withPic('pn_whitehall', '화이트홀의 빚 (1681)', function () { return play([
      [null, '런던의 부두 앞 퀘이커 집회소. 모자를 벗지 않은 사람들이 아무 말 없이 앉아 있다. 그 가운데 서른 몇 살의 덩치 큰 사내가 일어나 제독에게 다가온다. 그도 모자를 벗지 않는다.'],
      ['pn_penn', '그대가 바다를 건너다니는 선장이라 들었소. 나는 윌리엄 펜이오. 내 아버지는 해군 제독이었지 — 왕께서는 그분께 1만 6천 파운드를 빚지셨소. 아버지가 돌아가신 뒤, 나는 그 돈 대신 땅을 달라고 했소. 아메리카의 땅을.'],
      ['pn_penn', '나는 그 땅을 「실바니아(숲의 땅)」라 부르려 했소. 그런데 폐하께서 앞에 「펜」을 붙이셨지. 아버지를 기리는 거라고. …서기에게 스무 기니를 줄 테니 빼 달라고 했지만, 왕이 쓰신 글자는 아무도 지우지 못한다는군. 내 이름을 땅에 붙이다니, 허영으로 보일까 두렵소.'],
      ['F', '(작게) 제독님, 저 사람 런던 탑에 갇힌 적이 있습니다. 퀘이커라고, 거리에서 설교했다고요. 탑 안에서 책을 한 권 썼다는데 — 「십자가 없이 면류관 없다」던가.'],
      ['pn_penn', '잉글랜드에서 우리 퀘이커는 감옥을 들락거리오. 모자를 벗지 않는다고, 맹세하지 않는다고, 국교회에 십일조를 내지 않는다고. 그래서 바다 건너에서 한번 해 보려는 거요. 어떤 신앙이든 받아들이고, 맹세 대신 「예」와 「아니오」로 사는 나라. 나는 그것을 「신성한 실험」이라 부르오.'],
      ['pn_penn', '(작은 책자를 내밀며) 「펜실베이니아 이야기」요. 5천 에이커가 100파운드, 덤으로 강가 도시에 집 지을 자리 한 필지. 땅을 빌리면 백 에이커에 한 해 1페니. 누구든 와도 좋소 — 잉글랜드 사람이든, 웨일스 사람이든, 라인 강의 독일 사람이든.']
    ]); });
    var v = await UI.ask('윌리엄 펜의 「신성한 실험」 — 어떻게 하겠는가?', [
      { label: '첫 구매자가 된다 — 5천 에이커 (금화 ' + U.num(k.deed) + '닢)', value: 'deed', icon: 'coin', dis: s.player.gold < k.deed },
      { label: '소책자 꾸러미를 맡는다 — 연말까지 암스테르담의 벤저민 펄리에게', value: 'pamphlet', icon: 'scroll' },
      { label: '「좋은 실험이 되길 바라오」', value: 'watch' }], me());
    if (v === 'deed' && s.player.gold >= k.deed) {
      s.player.gold -= k.deed; give('pn_deed'); b.deed = 1; var so = fame('so', 'deed'); trust('deed');
      await play([['pn_penn', '(증서에 서명하며) 첫째 달 — 퀘이커는 달에 이교의 신 이름을 붙이지 않소. 그대는 이제 「첫 구매자」요. 강가 도시에 그대 몫의 대지가 기다릴 거요. 토머스 홈이 측량을 맡았소.']]);
      log('런던에서 윌리엄 펜을 만나 펜실베이니아의 땅 5천 에이커를 샀다. 덤으로 새 도시에 대지 한 필지. (금화 −' + U.num(k.deed) + ' · 사교 명성 +' + so + ')');
    } else if (v === 'pamphlet' && give('pn_pamphlet')) {
      b.pamphlet = 'carry';
      await play([['pn_penn', '로테르담의 벤저민 펄리는 내 오랜 벗이오. 요즘은 암스테르담의 책방들을 돌며 일을 보고 있지. 네덜란드 말, 독일 말로 옮겨 라인 강 마을마다 돌릴 거요. 거기 사람들도 우리만큼 박해받고 있으니.']]);
      UI.toast('「펜실베이니아 이야기」 꾸러미 — 연말까지 암스테르담의 벤저민 펄리에게', 'scroll', 5200);
      log('런던에서 윌리엄 펜을 만났다. 그가 찍은 소책자 「펜실베이니아 이야기」를 연말까지 암스테르담의 벤저민 펄리에게 가져다주기로 했다.');
    } else log('런던에서 퀘이커 윌리엄 펜을 만났다. 왕의 빚 대신 받은 아메리카의 땅에서 「신성한 실험」을 하겠다고 한다.');
    if (inWin(k.sail)) await sailAsk();
    refresh();
  }

  // ================================================================ ② 웰컴호 (1682.8.1~9.15, 런던)
  function sailOpen() { var b = st(); return !!(b && b.met && !b.sail && at(LON()) && inWin(K().sail)); }
  async function sailAsk() {
    var b = st(), k = K();
    if (G.Escort && G.Escort.now()) {
      await play([['pn_penn', '그대 함대는 이미 다른 배를 데리고 있군. 그 일을 마치고 9월 보름 전에 다시 오시오. 웰컴호는 딜 앞바다에서 바람을 기다리고 있을 거요.']]);
      UI.toast('웰컴호 — 지금 호위를 마치고 9월 15일까지 런던으로', 'ship', 5200);
      return;
    }
    await play([
      [null, '템스 강 어귀. 300톤짜리 배 웰컴호에 퀘이커 백여 명이 짐을 싣는다. 대부분 서식스에서 온 농부와 장인들이다. 펜이 갑판에서 손을 흔든다.'],
      ['pn_penn', '드디어 가오. 내 땅을 내 눈으로 보러. 함께 건너 줄 배가 있다면 마음이 놓이겠소 — 백 명의 목숨이 이 배 하나에 실려 있으니. 닿으면 삯은 넉넉히 치르겠소.']
    ]);
    var v = await UI.ask('웰컴호와 함께 대서양을 건너겠는가? (필라델피아까지 · 삯 금화 ' + U.num(k.pay) + '닢)', [
      { label: '함께 건넌다 — 웰컴호가 함대를 따른다', value: 'yes', icon: 'ship' },
      { label: '「내 항로는 다른 곳이오」', value: 'no' }], me());
    if (v === 'yes' && startEscort()) {
      b.sail = 'carry';
      await play([['pn_penn', '고맙소, 벗이여. 우리 퀘이커는 서로를 「벗」이라 부르오. 그대도 이제 그렇소.']]);
      UI.toast('웰컴호가 함대를 따른다 — 필라델피아로', 'ship', 5200);
      log('런던에서 윌리엄 펜의 웰컴호와 함께 대서양을 건너기로 했다. 퀘이커 백여 명이 탔다.');
    } else if (v === 'no') { b.sail = 'no'; log('런던에서 윌리엄 펜이 웰컴호와 함께 건너 줄 배를 청했지만 사양했다.'); }
    refresh();
  }

  // ---------------------------------------------------------------- 소책자를 펄리에게 (암스테르담)
  function pamphletOpen() { var b = st(); return !!(b && b.pamphlet === 'carry' && at(AMS()) && today() <= K().pamphletTo && has('pn_pamphlet')); }
  async function pamphletLand() {
    var b = st(); drop('pn_pamphlet'); b.pamphlet = 'done';
    await play([
      [null, '암스테르담 운하 옆 책방. 책 더미 사이에서 안경을 코끝에 건 사내가 꾸러미를 받아 끈을 푼다.'],
      ['pn_furly', '윌리엄의 글이군! 이걸 기다렸소. 네덜란드 말로 한 판, 독일 말로 한 판 — 프랑크푸르트와 크레펠트에는 메노파와 경건파 사람들이 있소. 땅 없고 핍박받는 이들이지. 이 종이가 그들에게 바다 건너 문을 열어 줄 거요.'],
      ['pn_furly', '나는 헌장 초안에도 손을 댔소. 윌리엄에게 편지를 쓰겠소 — 「양심의 자유」를 절대 빼지 말라고.']
    ]);
    var so = fame('so', 'pamphlet'); trust('pamphlet');
    log('윌리엄 펜의 「펜실베이니아 이야기」를 암스테르담의 벤저민 펄리에게 가져다주었다. 네덜란드어와 독일어로 옮겨져 라인 강 마을들에 돌 것이다. (사교 명성 +' + so + ')');
    refresh();
  }

  // ================================================================ ③ 천연두 (바다 — 웰컴호와 함께)
  function seaNow() { var l = S().loc; return l && l.mode === 'sea' && l.lon != null ? l : null; }
  function poxOpen() {
    var b = st(), n = voyage(), l = seaNow(), k = (K().sea || {}).pox; if (!b || !n || !l || !k || b.pox) return false;
    return S().day - n.start >= k[0] && l.lon <= k[1];
  }
  async function pox() {
    var b = st(), s = S(), k = K(); b.pox = 1;
    await withPic('pn_pox', '웰컴호의 천연두', function () { return play([
      [null, '대서양 한가운데. 웰컴호에서 노란 깃발이 오른다 — 병이 돌고 있다는 표시다. 작은 보트가 건너오고, 식초에 적신 손수건으로 입을 가린 사내가 올라탄다.'],
      ['pn_wynne', '나는 토머스 윈, 의사요. 천연두요. 떠날 때 누군가 몸에 지니고 탔던 거요. 벌써 열 명이 넘게 앓고, 여섯은 바다에 묻었소. 좁은 갑판 밑에서 백 명이 숨을 섞으니 어쩔 도리가 없소.'],
      ['pn_penn', '(갑판 밑 어둠 속, 앓는 아이 곁에 앉아 물수건을 짜며) 나는 어릴 적에 이 병을 앓았소. 그래서 다시 걸리지 않지. 내가 여기 앉아 있어야 하오. 이 사람들은 내 말을 믿고 집을 팔아 배에 올랐으니.'],
      [MATE, '(보트에서) 선장님, 저 배에 가까이 가시면 안 됩니다! 우리 선원들까지 옮으면 바다 한가운데서 두 배가 다 죽습니다!']
    ]); });
    var herbsOk = qty('herbs') >= k.herbs, med = skill('med');
    var v = await UI.ask('웰컴호의 천연두 — 어떻게 하겠는가?', [
      { label: '약재 ' + k.herbs + '통을 윈 의사에게 보낸다' + (med ? ' (의학 ' + med + ')' : ''), value: 'herbs', icon: 'heart', dis: !herbsOk },
      { label: '펜과 함께 퀘이커의 침묵 예배에 앉는다', value: 'silent', icon: 'pray' },
      { label: '내 선원은 웰컴호에 보내지 않는다', value: 'keep' }], me());
    b.pox = v;
    if (v === 'herbs' && herbsOk) {
      take('herbs', k.herbs); var so = fame('so', 'pox') + (med >= 2 ? G.Fame.add('ex', 30) : 0); trust('pox');
      await play([['pn_wynne', '열을 내리는 약, 상처를 씻을 약… 고맙소. 그래도 다 살리지는 못할 거요. 하지만 이 약이 없었다면 바다에 묻을 사람이 더 많았겠지.'],
        [null, '쉰여드레 뒤 델라웨어 강에 닿을 때까지, 웰컴호는 서른 사람 남짓을 바다에 묻었다. 백 명 가운데 셋에 하나.']]);
      log('대서양 한가운데 웰컴호에 천연두가 돌았다. 약재 ' + k.herbs + '통을 의사 토머스 윈에게 보냈다. 그래도 서른 남짓이 바다에 묻혔다. (명성 +' + so + ')');
    } else if (v === 'silent') {
      var f2 = skill('theo') ? fame('so', 'pox') : 0;
      await play([[null, '갑판 위, 아무도 말하지 않는다. 바람 소리와 앓는 소리뿐. 한참 뒤 펜이 일어나 짧게 말한다.'],
        ['pn_penn', '죽음은 바다를 건너는 일과 같소. 건너편에서 벗들이 기다리고 있지. …우리는 계속 가오.']]);
      log('대서양 한가운데 웰컴호에 천연두가 돌았다. 펜과 함께 퀘이커의 침묵 예배에 앉았다. 서른 남짓이 바다에 묻혔다.' + (f2 ? ' (사교 명성 +' + f2 + ')' : ''));
    } else {
      await play([['F', '옳은 판단입니다, 제독님. …그래도 밤마다 저 배에서 들려오는 기도 소리는 잊히지 않을 것 같습니다.']]);
      log('대서양 한가운데 웰컴호에 천연두가 돌았다. 우리 선원은 웰컴호에 보내지 않았다. 서른 남짓이 바다에 묻혔다.');
    }
    refresh();
  }

  // ================================================================ ④ 형제애의 도시 (필라델피아)
  function arriveOpen() {
    var b = st(); if (!b || b.arrive || !at(PHL())) return false;
    if (b.sail === 'carry' && voyage()) return true;
    return b.sail !== 'carry' && inWin(K().penn);
  }
  async function arrive() {
    var b = st(), s = S(), k = K(), esc = !!(b.sail === 'carry' && voyage()); meet();
    b.arrive = esc ? 'escort' : 'visit';
    await withPic('pn_city', '형제애의 도시 (1682)', function () { return play([
      esc ? [null, '델라웨어 강을 거슬러 오른다. 강가 언덕의 작은 마을 뉴캐슬에서 요크 공의 관리들이 웰컴호를 맞는다.'] : null,
      esc ? [CLERK, '(흙 한 줌에 잔가지를 꽂아 내밀고, 강물 한 그릇을 건네며) 옛 법대로 넘겨 드리오. 이 땅의 흙과 나무와 물을, 윌리엄 펜 영주께.'] : null,
      esc ? ['pn_penn', '(흙을 조금 덜어 제독의 손에 쥐여 주며) 이것은 그대 몫이오. 그대가 아니었다면 나는 이 흙을 받으러 오지 못했을지도 모르오.'] : null,
      [null, '델라웨어 강과 스쿨킬 강 사이의 좁은 땅. 강둑 곳곳에 구멍이 뚫려 있다 — 먼저 온 이주민들이 땅을 파고 지붕을 덮어 첫 겨울을 나는 동굴 집이다. 그 위 숲에는 말뚝이 줄지어 박혀 있다.'],
      ['pn_holme', '나는 측량 총감 토머스 홈이오. 보시오 — 두 강을 잇는 곧은 길과 그것을 가로지르는 길들. 바둑판이오. 가운데 큰 광장 하나, 네 귀퉁이에 작은 광장 넷. 런던처럼 골목이 얽히지 않게.'],
      ['pn_penn', '런던이 불타는 걸 보았소. 흑사병도. 그래서 집은 대지 한가운데 짓고, 둘레에는 정원과 과수원을 두오. 「불타지 않고 늘 건강한, 초록의 시골 마을」 — 그것이 내 도시요. 이름은 필라델피아, 그리스 말로 「형제의 사랑」.'],
      ['pn_penn', '그리고 법이오. 잉글랜드에는 사형으로 다스리는 죄가 이백 가지가 넘소. 여기서는 살인과 반역 둘뿐이오. 감옥은 벌주는 곳이 아니라 일을 배우는 곳. 한 분 하느님을 믿는 이라면 누구도 신앙 때문에 괴롭힘을 받지 않소. 맹세도 강요하지 않소.'],
      b.deed ? ['pn_holme', '(도면을 펼치며) 첫 구매자의 증서가 있군. 그대 대지는 여기, 강에서 세 번째 길 모퉁이요. 볕이 잘 드는 자리지.'] : null,
      [CAVE, '(동굴 입구에서 아이를 안은 여자가) 집을 지을 나무를 베러 숲에 들어가면 하루가 다 가요. 겨울이 오기 전에 지붕이라도 올려야 하는데.']
    ]); });
    var timberOk = qty('timber') >= k.timber;
    var v = await UI.ask('형제애의 도시 — 어떻게 하겠는가?', [
      { label: '동굴 사람들에게 목재를 내준다 (목재 ' + k.timber + '통)', value: 'timber', icon: 'hammer', dis: !timberOk },
      { label: '지켜본다', value: 'watch' }], me());
    if (v === 'timber' && timberOk) {
      take('timber', k.timber); b.house = 1; var f = fame('so', 'house');
      await play([[CAVE, '하느님이 보내신 나무예요! 이 아이가 첫 겨울을 땅굴이 아니라 지붕 밑에서 나겠네요.']]);
      log('필라델피아의 강둑 동굴에서 겨울을 나던 이주민들에게 목재 ' + k.timber + '통을 내주었다. (사교 명성 +' + f + ')');
    }
    var so = fame('so', 'arrive') + (b.deed ? fame('so', 'deed') : 0); trust('arrive');
    if (esc) {
      finishEscort(); b.sail = 'done';
      s.player.gold += k.pay || 1200; give('pn_turf');
      var ex = fame('ex', 'ex');
      log('윌리엄 펜의 웰컴호와 함께 대서양을 건너 델라웨어 강에 닿았다. 뉴캐슬에서 펜이 땅을 넘겨받고, 새 도시 필라델피아가 말뚝으로 그어졌다. (삯 금화 +' + U.num(k.pay || 1200) + ' · 사교 명성 +' + so + ' · 발견 명성 +' + ex + ')');
      UI.toast('형제애의 도시 — 금화 +' + U.num(k.pay || 1200) + ' · 뉴캐슬의 흙과 잔가지', 'scroll', 5600);
      if (G.Audio) G.Audio.sfx('discover');
    } else log('필라델피아에서 윌리엄 펜을 만났다. 토머스 홈이 그은 바둑판 도시와 강둑의 동굴 집, 사형을 두 가지로 줄인 「큰 법」. (사교 명성 +' + so + ')');
    refresh();
  }

  // ================================================================ ⑤ 느릅나무 아래의 약속 (필라델피아, 펜이 머무는 동안)
  function elmOpen() { var b = st(); return !!(b && b.arrive && !b.elm && at(PHL()) && today() <= K().penn.to && b.arriveDay !== S().day); }   // 웰컴호와 일찍 닿았으면 그날부터
  async function elm() {
    var b = st(), s = S(), k = K(), ln = lenape(); b.elm = 1;
    await withPic('pn_elm', '느릅나무 아래의 약속', function () { return play([
      [null, '도시 북쪽, 셰커맥슨. 강가에 아름드리 느릅나무 한 그루가 서 있다. 그 아래 레나페 사람들이 반달 모양으로 둘러앉았다. 가운데 사슴 가죽 망토를 두른 노인이 있다.'],
      ['pn_penn', '(무기도 칼도 차지 않은 채, 레나페 말로 더듬더듬 인사한 뒤) 나는 그대들을 「자식」이라 부르지 않겠소. 아버지는 때로 자식을 때리니까. 「형제」라고만 부르지도 않겠소. 형제도 다투니까. 우리는 한 살, 한 피요. 땅은 값을 치르고 사겠소. 그대들의 허락 없이는 한 뼘도 가지지 않겠소.'],
      ['pn_tamanend', '(오래 침묵한 뒤) 오나스 — 깃털이라는 뜻이오, 그대 이름이. 바다에서 온 이들은 늘 총을 먼저 내밀었소. 그대는 빈손으로 왔군. 좋소. 시내와 강이 흐르는 한, 해와 달과 별이 있는 한, 우리는 오나스와 그 자식들과 사랑 속에 살겠소.'],
      ln ? ['P', '(레나페 말로) 나는 바다를 건너는 사람이오. 이 약속을 바다 건너 사람들에게 전하겠소.'] : null,
      ln ? [LENAPE, '(놀라 눈을 크게 뜨고) 바다 사람이 우리 말을 하네! 할아버지, 이 사람도 깃털처럼 빈손이에요.'] : null,
      ['F', '(작게) 제독님, 흔히 이런 자리에는 선물이 오가지요. 레나페 사람들은 모직 담요와 옷감을 귀하게 여긴다고 합니다.']
    ]); });
    var clothOk = qty('woolcloth') >= k.cloth;
    var v = await UI.ask('느릅나무 아래 — 어떻게 하겠는가?', [
      { label: '모직물 ' + k.cloth + '통을 펜의 선물에 보탠다', value: 'gift', icon: 'people', dis: !clothOk },
      { label: '지켜본다', value: 'watch' }], me());
    b.elm = v;
    if (v === 'gift' && clothOk) {
      take('woolcloth', k.cloth); give('pn_wampum'); var so = fame('so', 'elm') + (ln ? G.Fame.add('so', 50) : 0); trust('elm');
      await play([['pn_tamanend', '(조개 구슬 띠를 끊어 한 토막을 건네며) 이 띠의 무늬를 보시오. 두 사람이 손을 잡고 있소. 그대도 이 손 가운데 하나요. 띠를 볼 때마다 오늘을 기억하시오.']]);
      log('셰커맥슨의 느릅나무 아래서 윌리엄 펜과 레나페의 추장 타마넨드가 약속을 맺었다. 모직물 ' + k.cloth + '통을 선물에 보태고 조개 구슬 띠 한 토막을 받았다. (사교 명성 +' + so + ')');
    } else {
      var f2 = ln ? G.Fame.add('so', 50) : 0;
      log('셰커맥슨의 느릅나무 아래서 윌리엄 펜과 레나페의 추장 타마넨드가 약속을 맺는 것을 보았다. 맹세도 문서도 없는 약속이었다.' + (f2 ? ' (사교 명성 +' + f2 + ')' : ''));
    }
    refresh();
  }

  // ================================================================ ⑥ 크레펠트의 열세 가족 (1683.5~7, 암스테르담) → 저먼타운
  function krefeldOpen() { var b = st(); return !!(b && b.met && !b.krefeld && at(AMS()) && inWin(K().krefeld)); }
  async function krefeld() {
    var b = st(), s = S(); b.krefeld = 'no';
    await withPic('pn_krefeld', '크레펠트의 열세 가족 (1683)', function () { return play([
      [null, '암스테르담의 부두. 라인 강을 따라 내려온 거룻배에서 사람들이 내린다. 물레와 베틀 부품, 아마씨 자루를 진 사람들. 아이들이 많다.'],
      ['pn_pastorius', '프란츠 다니엘 파스토리우스요. 프랑크푸르트의 법률가인데, 이 사람들의 대리인으로 먼저 땅을 사 두었소. ' + (b.pamphlet === 'done' ? '펄리가 옮긴 「펜실베이니아 이야기」를 읽었소 — 그대가 그 종이를 바다 건너 날라 왔다고 들었소. 그 종이 한 장이 이 사람들을 여기까지 데려왔소.' : '펜 영주의 소책자가 라인 강 마을까지 왔소. 그 종이 한 장이 이 사람들을 여기까지 데려왔소.')],
      ['pn_graeff', '우리는 크레펠트의 리넨 직공이오. 메노파였다가 퀘이커가 되었지. 그 뒤로는 어느 영주 밑에서도 편히 살 수 없었소. 열세 집, 서른세 사람이오. 콘코드호가 런던에서 떠난다는데, 거기까지 갈 뱃삯이 빠듯하오.'],
      ['pn_hanne', '(물레 바퀴를 꼭 안고) 아메리카에도 아마가 자라요? 엄마가 거기서도 실을 자을 수 있대요?']
    ]); });
    var v = await UI.ask('크레펠트의 열세 가족 — 어떻게 하겠는가?', [
      { label: '내 배에 태운다 — 연말까지 필라델피아에', value: 'carry', icon: 'ship' },
      { label: '「콘코드호에서 좋은 바람을 만나시오」', value: 'no' }], me());
    if (v === 'carry' && give('pn_krefeld')) {
      b.krefeld = 'carry'; know(PHL());
      await play([['pn_graeff', '…뱃삯 대신 첫 리넨을 드리겠소. 약속하오.']]);
      UI.toast('크레펠트의 열세 가족 — 연말까지 필라델피아로', 'ship', 5200);
      log('암스테르담에서 크레펠트의 리넨 직공 열세 집안을 태웠다. 연말까지 필라델피아에 내려 준다.');
    } else log('암스테르담에서 펜실베이니아로 떠나는 크레펠트의 리넨 직공 열세 집안을 만났다. 콘코드호를 타러 런던으로 간다고 한다.');
    refresh();
  }
  function germanOpen() { var b = st(); return !!(b && b.krefeld === 'carry' && at(PHL()) && today() <= K().krefeldTo && has('pn_krefeld')); }
  async function germantown() {
    var b = st(); drop('pn_krefeld'); b.krefeld = 'done';
    await withPic('pn_germantown', '저먼타운 (1683)', function () { return play([
      [null, '필라델피아 북서쪽, 숲 사이로 길게 뻗은 길 하나. 파스토리우스가 그 길 양쪽으로 말뚝을 박는다. 집마다 길에 면한 좁고 긴 땅.'],
      ['pn_pastorius', '이 마을 이름은 「저먼타운」이오. 마을의 문장도 정했소 — 세 잎 클로버. 포도나무, 아마, 베틀. 포도주와 리넨과 길쌈으로 사는 마을.'],
      ['pn_hanne', '여기 아마가 자라요! 엄마가 벌써 씨를 뿌렸어요!'],
      ['pn_graeff', '(곱게 접은 리넨 한 필을 내밀며) 약속한 첫 리넨이오. 배에서 짠 실로 여기서 짰소.']
    ]); });
    give('pn_linen'); var so = fame('so', 'krefeld'); trust('krefeld');
    log('크레펠트의 열세 집안을 필라델피아에 내려 주었다. 파스토리우스가 숲 속에 새 마을 저먼타운을 그었다. 독일 사람들의 첫 마을이다. (사교 명성 +' + so + ')');
    refresh();
  }

  // ================================================================ ⑦ 저먼타운의 청원 (1688.3~6, 필라델피아)
  function petitionOpen() { var b = st(); return !!(b && b.met && !b.petition && at(PHL()) && inWin(K().petition)); }
  async function petition() {
    var b = st(), s = S(), noto = s.player.notoriety || 0; b.petition = 'watch';
    await withPic('pn_petition', '저먼타운의 청원 (1688)', function () { return play([
      [null, '저먼타운의 작은 집. 촛불 아래 네 사람이 종이 한 장을 둘러싸고 앉아 있다. 파스토리우스가 제독을 보고 손짓한다.'],
      ['pn_pastorius', '마침 잘 왔소. 바다를 아는 사람의 눈이 필요하오. 우리는 모임에 이 청원을 내려 하오 — 사람을 사고파는 일에 대하여.'],
      ['pn_graeff', '이 땅에 와서 보니, 퀘이커라는 이들도 흑인을 사서 부리고 있소. 우리는 고향에서 신앙 때문에 쫓겨났소. 그런데 여기서 사람을 짐승처럼 사고파는 걸 본 거요. 우리가 당하기 싫은 일을 남에게 해도 되오?'],
      ['pn_pastorius', '유럽 사람들은 이 땅이 양심의 자유를 주는 곳이라 들었소. 그런데 퀘이커가 사람을 소처럼 사고판다는 소식이 가면 뭐라 하겠소? 펜 영주의 집에도 흑인 하인이 있다고 하오. 그래도 누군가는 처음으로 말해야 하오.'],
      noto > 0 ? ['F', '(작게) 제독님… 우리 배도 사람을 실어 나른 적이 있지요. 항구마다 소문이 났습니다.'] : null
    ]); });
    var opts = [{ label: '증인으로 이름을 보탠다', value: 'sign', icon: 'scroll' }];
    if (noto > 0) opts.push({ label: '내 배가 한 일을 고백하고 이름을 보탠다 (악명이 줄어든다)', value: 'confess', icon: 'pray' });
    opts.push({ label: '「장사는 장사요」', value: 'trade' });
    var v = await UI.ask('저먼타운의 청원 — 어떻게 하겠는가?', opts, me());
    b.petition = v;
    if (v === 'sign' || v === 'confess') {
      var so = fame('so', 'petition'), cut = 0;
      if (v === 'confess') { cut = Math.min(noto, 10); s.player.notoriety = noto - cut; }
      await play([
        v === 'confess' ? ['pn_pastorius', '(오래 제독을 바라본 뒤) …그 말을 하는 데 용기가 들었을 거요. 고백한 사람의 이름은 무겁소. 그래서 더 귀하오.'] : ['pn_pastorius', '고맙소. 바다 사람의 이름이 하나 있으면, 이것이 마을 직공들의 투정이 아니라는 걸 알 거요.'],
        [null, '청원은 저먼타운 모임에서 월례 모임으로, 다시 분기 모임으로 넘어갔다. 모두가 「너무 무겁고 어려운 일」이라며 윗모임으로 미뤘다. 마지막 모임은 아무것도 정하지 않았다.'],
        ['pn_graeff', '종이는 서랍에 들어갔소. 하지만 종이는 썩지 않소. 언젠가 누군가 서랍을 열 거요.']
      ]);
      log('저먼타운에서 사람을 사고파는 일에 맞선 청원서에 증인으로 이름을 보탰다' + (cut ? ' — 내 배가 사람을 실어 나른 일을 고백했다 (악명 −' + cut + ')' : '') + '. 모임들은 결정을 미뤘다. (사교 명성 +' + so + ')');
    } else {
      await play([['pn_pastorius', '(고개를 끄덕이며) 바다 사람다운 대답이오. 그래도 우리는 낼 거요.']]);
      log('저먼타운의 퀘이커들이 사람을 사고파는 일에 맞선 청원서를 쓰는 것을 보았다. 「장사는 장사」라고 했다.');
    }
    refresh();
  }

  // 날을 놓쳤다
  function missed() {
    var b = st(); if (!b) return;
    var t = today(), k = K();
    if (b.pamphlet === 'carry' && t > k.pamphletTo) { b.pamphlet = 'late'; drop('pn_pamphlet'); log('「펜실베이니아 이야기」 꾸러미는 다른 퀘이커 상인 편에 암스테르담으로 갔다.'); }
    if (b.krefeld === 'carry' && t > k.krefeldTo) { b.krefeld = 'late'; drop('pn_krefeld'); log('크레펠트의 열세 집안은 기다리다 못해 다른 배를 얻어 타고 필라델피아로 갔다.'); }
    if (b.sail === 'carry' && !voyage()) b.sail = 'lost';   // 호위가 다른 길로 끝났다
  }

  // ================================================================ 도시에 들어설 때 (js/scenes/city.js) · 바다에서 (js/scenes/sea.js)
  var CITY_STEPS = [[arriveOpen, arrive], [germanOpen, germantown], [elmOpen, elm], [petitionOpen, petition],
    [pamphletOpen, pamphletLand], [krefeldOpen, krefeld], [meetOpen, whitehall], [sailOpen, sailAsk]];
  PN.pending = function () { if (!S() || cityNow() == null) return false; missed(); return CITY_STEPS.some(function (x) { return x[0](); }); };
  PN.check = async function () {
    if (PN._busy) return false; PN._busy = true;
    try {
      for (var i = 0; i < CITY_STEPS.length; i++) if (CITY_STEPS[i][0]()) {
        await CITY_STEPS[i][1]();
        if (CITY_STEPS[i][1] === arrive) st().arriveDay = S().day;   // 느릅나무는 다음에 들를 때
        break;
      }
    } catch (e) { console.error(e); }
    PN._busy = false; refresh();
    return true;
  };
  PN.seaPending = function () { if (!S() || !seaNow() || !voyage()) return false; return poxOpen(); };
  PN.atSea = async function () {
    if (PN._busy) return false; PN._busy = true;
    try { if (poxOpen()) await pox(); } catch (e) { console.error(e); }
    PN._busy = false; refresh();
    return true;
  };
  PN.html = function () {
    var b = S() && S().penn; if (!b) return '';
    var li = [], t = today(), k = K();
    if (b.pamphlet === 'carry') li.push('연말까지 암스테르담 — 「펜실베이니아 이야기」 꾸러미를 벤저민 펄리에게');
    if (b.met && !b.sail && inWin(k.sail)) li.push('9월 15일까지 런던 — 펜이 웰컴호와 함께 건너 줄 배를 찾는다');
    if (b.arrive && !b.elm && t <= k.penn.to) li.push('필라델피아 — 펜이 레나페 사람들과 느릅나무 아래서 만난다');
    if (b.krefeld === 'carry') li.push('연말까지 필라델피아 — 크레펠트의 열세 가족을 내려 준다');
    if (!li.length) return '';
    return '<div class="sep"></div><h4 style="margin:0 0 8px">신성한 실험 — 펜실베이니아</h4><ul>' + li.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul>';
  };
  if (G.Court && G.Court.taskHtml && !G.Court._pennHtml) { G.Court._pennHtml = true; var th = G.Court.taskHtml; G.Court.taskHtml = function () { return th.apply(this, arguments) + PN.html(); }; }
  (function hookDaily() {
    var W = G.World; if (!W || W._penn) return;
    W._penn = true;
    var od = W.daily;
    W.daily = function () { var out = od.apply(this, arguments) || []; try { out = out.concat(PN.daily()); } catch (e) { console.error(e); } return out; };
  })();
  PN._t = { whitehall: whitehall, sailAsk: sailAsk, pamphletLand: pamphletLand, pox: pox, arrive: arrive, elm: elm, krefeld: krefeld, germantown: germantown, petition: petition, startEscort: startEscort };
})(window.G = window.G || {});
