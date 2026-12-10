/* 메이플라워호의 항해 — 이주 (G.Mayflower) 2026-12-10 사용자 요청 「메이플라워호 이주 이벤트」
   잉글랜드 국교회를 떠나 네덜란드 레이던에 숨어 살던 분리파 사람들이 1620년 여름 스피드웰호로 델프스하번을 떠나, 사우샘프턴에서 메이플라워호와 만났다.
   스피드웰은 물이 새 두 번 돌아왔고, 메이플라워 혼자 102명을 싣고 66일 동안 대서양을 건넜다 — 갈라진 들보, 바다에 떨어진 사내, 바다에서 태어난 아이.
   버지니아로 가려던 배는 케이프 코드에 닿았고, 특허장 밖의 땅에서 사람들은 배에서 내리기 전 「스스로 법을 정하고 따르겠다」고 서명했다.
   이미 있는 메이플라워 사건(js/systems/rovers.js — 런던의 물자 · 플리머스의 첫 겨울 · 왐파노아그 · 추수 잔치)의 앞부분이다. 이 사건이 끝나면 그쪽이 이어진다.
   역사는 바뀌지 않는다 — 제독은 그 배 곁에서 함께 건넌다. (사람·소지품·조정값: js/data/mayflower.js — G.BALANCE.mayflower)
   ■ 흐름
     ① 레이던의 작별 (1620.6.1~7.31, 암스테르담 — 레이던·델프스하번이 게임에 없어서): 로빈슨 목사의 작별 설교. 숨어 있는 브루스터 장로를 몰래 태워 8월 말까지 사우샘프턴에 /
        목사의 교회에 희사 / 지켜본다
     ② 사우샘프턴의 두 배 (1620.8.1~9.30, 사우샘프턴): 새는 스피드웰, 조건을 바꾼 돈줄 웨스턴, 빚을 갚으려 버터를 파는 사람들 — 버터를 제값에 사 준다 / 지켜본다.
        존스 선장이 「함께 건너 줄 배」를 청한다 → 받으면 메이플라워호가 상선 호위(js/systems/escort.js)처럼 함대를 따른다 — 함대는 메이플라워보다 빨리 가지 못한다.
        (다른 상선을 호위하는 중이면 그 일을 마친 뒤 다시 들르면 된다)
     ③ 대서양 (바다 — 메이플라워를 호위하는 동안, 서쪽으로 갈수록):
        · 갈라진 들보 (떠난 지 14일 · 서경 20° 너머): 레이던의 쇠 나사로 들어 올린다(쇠 나사 손잡이) / 내 배의 목재로 덧댄다(목재 5통) / 돌아가자고 한다
        · 존 하울랜드 (6일 뒤 · 서경 30° 너머): 바다에 떨어진 사내 — 갈고리로 끌어올린다 / 내 선원이 밧줄을 몸에 묶고 뛰어든다(항해술)
        · 바다에서 태어난 아이 (6일 뒤 · 서경 45° 너머): 오셔너스 홉킨스와 죽은 소년 윌리엄 버튼 — 약재 2통으로 산모를 돌본다(배냇저고리 조각) / 기도한다 / 지켜본다
     ④ 케이프 코드의 서약 (뉴잉글랜드 플리머스에 메이플라워와 함께 닿으면): 특허장 밖의 땅, 「낯선 이들」의 불평, 메이플라워 서약 → 첫 마주침 · 옥수수 구덩이 · 플리머스 만.
        제독의 말: 함께 법을 정하라 / 선장의 법을 따르라 / 지켜본다 → 존스 선장의 삯 · 서약 사본 · 명성. 그 뒤 rovers.js의 「첫 겨울」로 이어진다.
        메이플라워를 잃거나 호위를 그만두면: 배는 제 힘으로 건넌다(역사대로) — 이 사건은 거기서 끝.
     소식 (만난 사람만): 혼자 떠난 메이플라워(1620.9.16) · 포춘호(1621.11.19) · 로빈슨 목사의 죽음(1625.3.11) · 큰 이주(1630.6.22)
   ■ 장면 그림 (없으면 건너뜀): images/legend-events/mf_*.webp (mf_leiden · mf_south · mf_beam · mf_howland · mf_born · mf_compact)
   ■ 저장: s.mayflower = { met, leiden: 'brewster'|'gift'|'watch', brewster: 'carry'|'done'|'late', south, butter, sail: 'carry'|'done'|'lost'|'no',
                          beam, beamDay, howland, howlDay, born, compact, told: {} } — 없으면 새로 만든다(옛 저장 호환) */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var MF = G.Mayflower = {};
  function S() { return G.Game && G.Game.state; }
  function K() { return (G.BALANCE && G.BALANCE.mayflower) || {}; }
  function today() { return U.dateNum(S().date); }
  var NEWS_AT = { speedwell: 16200916, fortune: 16211119, robinson: 16250311, great: 16300622 };
  function st() {
    var s = S(); if (!s) return null;
    if (!s.mayflower) {
      s.mayflower = { told: {} };
      var t0 = U.dateNum(s.date);
      Object.keys(NEWS_AT).forEach(function (k) { if (t0 > NEWS_AT[k]) s.mayflower.told[k] = 1; });
    }
    if (!s.mayflower.told) s.mayflower.told = {};
    return s.mayflower;
  }
  MF.state = st;
  function cityNow() { var s = S(); return s && s.loc && s.loc.mode === 'city' ? s.loc.city : null; }
  function at(id) { return cityNow() === id; }
  function inWin(w) { var t = today(); return t >= w.from && t <= w.to; }
  function H(id) { return G.Hist ? G.Hist.speaker(id) : { name: id, lang: 3 }; }
  function me() { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
  function first() { return G.Scenes && G.Scenes.mateSpeaker ? G.Scenes.mateSpeaker('first') : { name: '부관', lang: 3 }; }
  var CROWD = { name: '레이던 사람', lang: 3 }, MATE = { name: '메이플라워의 항해사', lang: 3 }, WIFE = { name: '엘리자베스 홉킨스', lang: 3 };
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
  function give(id) { if (R.hasItem && R.hasItem(id)) return true; return R.addItem ? R.addItem(id) !== false : false; }
  function has(id) { return !!(R.hasItem && R.hasItem(id)); }
  function drop(id) { if (R.removeItem) R.removeItem(id); }
  function qty(id) { var c = S().fleet.cargo || {}; return c[id] ? c[id].q || 0 : 0; }
  function take(id, n) { var c = S().fleet.cargo, cg = c && c[id]; if (!cg) return 0; n = Math.min(cg.q, n); if (R.takeCargoLots) R.takeCargoLots(cg, null, n, 0); cg.q -= n; if (cg.q <= 0) delete c[id]; return n; }
  function skill(id) { var b = R.skillBest ? R.skillBest(id) : { lv: R.skill ? R.skill(id) : 0 }; return (b && b.lv) || 0; }
  function numToDate(n) { return { y: Math.floor(n / 10000), m: Math.floor(n / 100) % 100, d: n % 100 }; }
  function dayOf(n) { return S().day + (U.dayIndex(numToDate(n)) - U.dayIndex(S().date)); }
  var AMS = function () { return K().leiden.city; }, SOUTH = function () { return K().south.city; }, PLY = function () { return K().plymouth; };

  // ---------------------------------------------------------------- 메이플라워호를 호위로 (js/systems/escort.js 의 「따라오는 배」를 그대로 쓴다)
  function voyage() { var n = G.Escort && G.Escort.now(); return n && n.story === 'mayflower' ? n : null; }
  MF.voyage = voyage;
  function startEscort() {
    var s = S(), k = K(), E = G.Escort; if (!E || E.now()) return false;
    var t = G.SHIP.carrack, sh = R.newShip('carrack', '메이플라워');
    sh.guns = { type: 'saker', n: Math.min(4, t.ports) }; sh.crew = Math.round((t.crew[0] + t.crew[1]) / 2); sh.escort = true;
    var e = E.st();
    e.now = { key: 'mayflower', story: 'mayflower', from: SOUTH(), to: PLY(), good: 'wheat', name: '크리스토퍼 존스', ship: sh, days: 66, plan: 0, share: 0, fee: k.jonesPay || 1500, supply: 0,
      start: s.day, due: dayOf(k.due), stage: 'out', q: null, cost: 0 };
    e.off = null;
    if ((s.known || []).indexOf(PLY()) < 0) { s.known.push(PLY()); UI.toast('존스 선장이 해도에 뉴잉글랜드의 만을 적어 주었다.', 'map', 4200); }
    if (G.ShipSprite) G.ShipSprite.want(['carrack']);
    return true;
  }
  function finishEscort() {
    var E = G.Escort, e = E.st(), s = S();
    e.now = null; e.off = null; e.cool = s.day + ((G.BALANCE.escort || {}).cool || 25); e.done = (e.done || 0) + 1;
    s.stats.escorts = (s.stats.escorts || 0) + 1;
  }
  (function hookEscort() {
    var E = G.Escort; if (!E || E._mayflower) return; E._mayflower = true;
    var oArr = E.arrival, oDaily = E.daily, oHtml = E.html, oStat = E.statusText, oFail = E.fail;
    // 항구에 들어서도 존스 선장은 물건을 싣지 않는다 — 플리머스에 닿으면 ④가 맡는다
    E.arrival = async function (c) { var n = voyage(); if (n) { n.ship.hp = n.ship.maxHp; return; } return oArr.apply(this, arguments); };
    E.daily = function () {
      var n = voyage(); if (!n) return oDaily.apply(this, arguments);
      if (S().day > n.due && !n.warned) { n.warned = 1; return [{ icon: 'ship', text: '메이플라워호의 존스 선장이 걱정한다 — 「겨울이 깊었소. 사람들이 배 안에서 앓고 있소. 어서 뉴잉글랜드로!」' }]; }
      return [];
    };
    E.statusText = function (n) { n = n || E.now(); if (n && n.story === 'mayflower') { var left = n.due - S().day; return '메이플라워호와 뉴잉글랜드 플리머스로 · ' + (left >= 0 ? '남은 ' + left + '일' : '겨울이 깊었다'); } return oStat.apply(this, arguments); };
    E.html = function (bare) {
      var n = voyage(); if (!n) return oHtml.apply(this, arguments);
      return (bare ? '' : '<div class="sep"></div><h4 style="margin:0 0 8px">메이플라워호 — 대서양을 함께 건넌다</h4>') + '<div class="kv">' +
        '<div>배</div><div><b>메이플라워호</b> · 크리스토퍼 존스 선장 · 102명 (내구 ' + Math.round(n.ship.hp) + '/' + n.ship.maxHp + ')</div>' +
        '<div>할 일</div><div><b>뉴잉글랜드 플리머스</b>까지 함께 간다 — 함대는 메이플라워보다 빨리 가지 못한다</div>' +
        '<div>삯</div><div>존스 선장이 닿은 날 금화 ' + U.num(K().jonesPay || 1500) + '닢</div></div>';
    };
    E.fail = function (why) {
      var n = voyage();
      if (n) {
        var b = st(); b.sail = 'lost';
        log('메이플라워호와 떨어졌다 — 배는 제 힘으로 바다를 건널 것이다. (' + ({ lost: '싸움 속에 놓쳤다', scatter: '함대가 흩어졌다', quit: '호위를 그만두었다', gone: '너무 늦었다' }[why] || why) + ')');
      }
      return oFail.apply(this, arguments);
    };
  })();

  // ================================================================ 소식 (만난 사람만)
  MF.daily = function () {
    var b = st(), out = []; if (!b || !b.met) return out;
    var t = today(), told = b.told;
    function news(key, ok, icon, text) { if (!told[key] && t >= NEWS_AT[key] && ok) { told[key] = 1; out.push({ icon: icon, history: true, text: text }); } }
    news('speedwell', b.sail !== 'carry' && b.sail !== 'done', 'ship', '【혼자 떠난 메이플라워】 물이 새는 스피드웰호가 두 번이나 돌아온 끝에 플리머스 항구에 남겨졌다. 스무 사람이 뭍에 내리고, 메이플라워호 혼자 102명을 싣고 대서양으로 나갔다. 레이던 사람들의 대리인 로버트 쿠시먼도 남았다.');
    news('fortune', true, 'ship', '【포춘호】 작은 배 포춘호가 서른다섯 사람을 더 싣고 플리머스에 닿았다. 로버트 쿠시먼이 타고 왔지만, 먹을 것도 옷도 거의 싣지 않아 마을은 또 겨울을 걱정한다. 런던의 상인들은 빚 장부부터 보냈다.');
    news('robinson', true, 'pray', '【로빈슨 목사】 레이던의 존 로빈슨 목사가 세상을 떠났다. 「곧 뒤따라가겠다」던 그는 끝내 바다를 건너지 못했다. 남은 교인들은 조금씩 뉴잉글랜드로 건너간다.');
    news('great', true, 'ship', '【큰 이주】 존 윈스럽이 이끄는 열한 척의 배가 매사추세츠 만에 닿았다. 「우리는 언덕 위의 도시가 될 것이다.」 열 해 동안 이만 명이 넘는 청교도가 뒤따를 것이다. 메이플라워의 작은 마을은 이제 큰 이주의 맏형이다.');
    return out;
  };

  // ================================================================ ① 레이던의 작별 (1620.6~7, 암스테르담)
  function leidenOpen() { var b = st(); return !!(b && !b.leiden && at(AMS()) && inWin(K().leiden)); }
  async function leiden() {
    var b = st(), s = S(), k = K(); b.met = 1;
    await withPic('mf_leiden', '레이던의 작별 (1620)', function () { return play([
      [null, '운하로 하루 거리의 레이던에서 온 사람들이 암스테르담의 부두 창고에 모였다. 잉글랜드 국교회를 떠나 열두 해 전 이 나라로 숨어든 「분리파」 신자들이다. 다음 달 델프스하번에서 작은 배 스피드웰호를 타고 떠난다.'],
      ['mf_robinson', '여러분, 하느님께서는 그분의 말씀에서 아직 더 많은 빛을 비추실 것입니다. 우리가 지금 아는 것에서 멈추지 마십시오. …저는 남은 이들과 함께 여기 있겠습니다. 곧 뒤따라가겠습니다.'],
      [CROWD, '(늙은 여자가 눈물을 닦으며) 네덜란드는 우리를 받아 주었지만, 아이들이 네덜란드 사람이 되어 가요. 잉글랜드 말도, 우리 믿음도 잊어버리고. 그래서 아메리카로 가는 거예요.'],
      ['rv_bradford', '우리는 순례자들이오. 이 땅의 아름다운 것들에 눈을 두지 않고, 하늘을 올려다보며 가는 사람들.'],
      [null, '창고 뒤편, 낡은 망토로 얼굴을 가린 흰 수염의 노인이 제독에게 다가온다. 손가락에 잉크가 묻어 있다.'],
      ['mf_brewster', '나는 윌리엄 브루스터, 이 교회의 장로요. 레이던에서 책을 찍었소 — 잉글랜드 왕의 주교들이 싫어하는 책을. 잉글랜드 대사의 사람들이 나를 찾고 있어서, 델프스하번 부두에는 얼굴을 내밀 수 없소. 그대 배에 숨어 사우샘프턴까지 갈 수 있겠소?']
    ]); });
    var v = await UI.ask('레이던의 작별 — 어떻게 하겠는가?', [
      { label: '브루스터 장로를 숨겨 태운다 — 8월 말까지 사우샘프턴에', value: 'brewster', icon: 'ship' },
      { label: '로빈슨 목사의 교회에 희사한다 (금화 300닢)', value: 'gift', icon: 'coin', dis: s.player.gold < 300 },
      { label: '작별을 지켜본다', value: 'watch' }], me());
    b.leiden = v;
    if (v === 'brewster' && give('mf_brewster')) {
      b.brewster = 'carry';
      await play([['mf_brewster', '하느님이 그대에게 갚으실 거요. 활자 상자 하나만 가져가겠소. 나머지는… 대사의 사람들이 이미 부쉈으니.']]);
      UI.toast('브루스터 장로의 짐 — 8월 말까지 사우샘프턴에', 'scroll', 5200);
      log('암스테르담에서 레이던의 분리파 사람들을 만났다. 쫓기는 인쇄공 윌리엄 브루스터 장로를 몰래 태웠다 — 8월 말까지 사우샘프턴으로.');
    } else if (v === 'gift' && s.player.gold >= 300) {
      s.player.gold -= 300; var so = fame('so', 'leiden');
      await play([['mf_robinson', '고맙습니다. 남는 사람들의 겨울 땔감이 되겠지요. 떠나는 이들을 위해서도, 남는 이들을 위해서도 기도하겠습니다.']]);
      log('레이던의 존 로빈슨 목사의 교회에 금화 300닢을 희사했다. (사교 명성 +' + so + ')');
    } else { b.leiden = 'watch'; log('암스테르담에서 아메리카로 떠나는 레이던의 분리파 사람들의 작별을 보았다.'); }
    refresh();
  }
  function brewsterOpen() { var b = st(); return !!(b && b.brewster === 'carry' && at(SOUTH()) && today() <= K().brewsterTo && has('mf_brewster')); }
  async function brewsterLand() {
    var b = st(); drop('mf_brewster'); b.brewster = 'done';
    await play([
      [null, '사우샘프턴의 부두. 망토를 쓴 노인이 배에서 내리자, 검은 옷의 사람들이 소리 없이 둘러싸 그를 안는다.'],
      ['rv_bradford', '장로님! 대사의 사람들이 레이던을 뒤졌다는 소식에 다들 잠을 못 잤습니다.'],
      ['mf_brewster', '바다의 손님 덕이오. 하느님은 늘 뜻밖의 배를 보내시지.']
    ]);
    var so = fame('so', 'brewster');
    log('윌리엄 브루스터 장로를 사우샘프턴의 일행에게 데려다주었다. (사교 명성 +' + so + ')');
    refresh();
  }

  // ================================================================ ② 사우샘프턴의 두 배 (1620.8~9)
  function southOpen() { var b = st(); return !!(b && !b.south && at(SOUTH()) && inWin(K().south)); }
  async function south() {
    var b = st(), s = S(), k = K(); b.met = 1; b.south = 1;
    var rs = s.rovers || {};
    await withPic('mf_south', '사우샘프턴의 두 배 (1620)', function () { return play([
      [null, '사우샘프턴의 부두. 큰 배 메이플라워호 곁에 작은 배 스피드웰호가 기대어 있다. 스피드웰의 선원들이 쉬지 않고 펌프질을 한다. 배 밑으로 물이 샌다.'],
      ['mf_jones', '나는 크리스토퍼 존스, 메이플라워의 선장이오. 포도주를 나르던 배요 — 그래서 짐칸에서 늘 단내가 나지. 이번에는 사람을 싣소. 백 명 남짓. …저 작은 배는 돛대를 너무 크게 올렸어. 바람을 받으면 이음매가 벌어지오.'],
      ['mf_weston', '(깃털 모자의 사내가 서류를 흔들며) 조건이 바뀌었소! 일곱 해 동안 일주일 내내 회사를 위해 일하고, 집과 밭도 회사 몫으로 나눈다. 서명하지 않으면 런던의 상인들은 한 푼도 더 내지 않소!'],
      ['mf_carver', '레이던에서 약속한 조건이 아니오. 일주일에 이틀은 제 밭을 갈기로 했소. 서명하지 않겠소.'],
      ['mf_weston', '그렇다면 알아서들 하시오. (모자를 쓰고 돌아선다)'],
      ['rv_cmartin', '(장부를 덮으며) …항구 빚을 갚을 돈이 없소. 배에 실은 버터를 팔아야겠소. 겨울에 먹을 것인데.' + (rs.supply === 'sold' ? ' 그나마 그대가 런던에서 넘겨준 밀과 맥주가 있어 다행이오.' : '')]
    ]); });
    var v = await UI.ask('사우샘프턴 — 어떻게 하겠는가?', [
      { label: '버터를 제값에 사 준다 — 그대로 배에 두라 하고 (금화 ' + U.num(k.butter) + '닢)', value: 'butter', icon: 'coin', dis: s.player.gold < k.butter },
      { label: '지켜본다', value: 'watch' }], me());
    if (v === 'butter' && s.player.gold >= k.butter) {
      s.player.gold -= k.butter; b.butter = 1; var so = fame('so', 'butter');
      await play([['rv_cmartin', '…빚은 갚았고 버터는 그대로 실려 있소. 이런 셈은 장부에 어떻게 적어야 하는지 모르겠군. 고맙소.']]);
      log('사우샘프턴에서 메이플라워 사람들이 빚을 갚으려 팔려던 버터 값을 대신 치르고, 버터는 배에 그대로 두게 했다. (금화 −' + U.num(k.butter) + ' · 사교 명성 +' + so + ')');
    } else log('사우샘프턴에서 메이플라워호와 물이 새는 스피드웰호를 보았다. 돈줄 웨스턴이 조건을 바꾸어 떠났다.');
    await sailAsk();
    refresh();
  }
  /** 존스 선장이 함께 건너 줄 배를 청한다 */
  function sailOpen() { var b = st(); return !!(b && b.south && !b.sail && at(SOUTH()) && inWin(K().south) && G.Escort && !G.Escort.now()); }
  async function sailAsk() {
    var b = st(), k = K();
    if (G.Escort && G.Escort.now()) {
      await play([['mf_jones', '그대 함대는 이미 다른 상선을 데리고 있군. 그 일을 마치고 9월이 가기 전에 다시 오시오. 우리는 아직 떠나지 못했을 테니.']]);
      UI.toast('메이플라워 — 지금 호위를 마치고 9월 말까지 사우샘프턴으로', 'ship', 5200);
      return;
    }
    await play([
      ['mf_jones', '스피드웰이 이 꼴이면 결국 메이플라워 혼자 가게 될 거요. 지금은 가을이오 — 대서양의 서풍이 거세지는 철이지. 함께 건너 줄 배가 있다면 마음이 놓이겠소.'],
      ['mf_jones', '버지니아 회사의 특허장은 허드슨강 어귀 북쪽까지요. 그쪽으로 가오. 내 배는 느리오 — 함께 가면 그대 배도 내 걸음에 맞춰야 할 거요. 닿으면 삯은 넉넉히 치르겠소.']
    ]);
    var v = await UI.ask('메이플라워호와 함께 대서양을 건너겠는가? (뉴잉글랜드 플리머스까지 · 삯 금화 ' + U.num(k.jonesPay) + '닢)', [
      { label: '함께 건넌다 — 메이플라워호가 함대를 따른다', value: 'yes', icon: 'ship' },
      { label: '「내 항로는 다른 곳이오」', value: 'no' }], me());
    if (v === 'yes' && startEscort()) {
      b.sail = 'carry';
      await play([['rv_bradford', '하느님께서 바다 위에 길동무를 주셨군요. 백두 명의 목숨이 그대 곁을 따라갑니다.']]);
      UI.toast('메이플라워호가 함대를 따른다 — 뉴잉글랜드 플리머스로', 'ship', 5200);
      log('사우샘프턴에서 메이플라워호와 함께 대서양을 건너기로 했다. 102명이 탔다.');
    } else if (v === 'no') { b.sail = 'no'; log('사우샘프턴에서 메이플라워호의 존스 선장이 함께 건너 줄 배를 청했지만 사양했다.'); }
    refresh();
  }

  // ================================================================ ③ 대서양 (바다)
  function seaNow() { var l = S().loc; return l && l.mode === 'sea' && l.lon != null ? l : null; }
  function seaStep(key, prevDay) {
    var b = st(), n = voyage(), l = seaNow(), k = (K().sea || {})[key]; if (!b || !n || !l || !k || b[key]) return false;
    return S().day - prevDay >= k[0] && l.lon <= k[1];
  }
  function beamOpen() { var n = voyage(); return !!(n && seaStep('beam', n.start)); }
  function howlandOpen() { var b = st(); return !!(b && b.beam && seaStep('howland', b.beamDay || 0)); }
  function bornOpen() { var b = st(); return !!(b && b.howland && seaStep('born', b.howlDay || 0)); }
  async function beam() {
    var b = st(), s = S(), k = K(), n = voyage(); b.beam = 1; b.beamDay = s.day;
    await withPic('mf_beam', '갈라진 들보', function () { return play([
      [null, '대서양 한가운데. 사흘째 서쪽에서 폭풍이 몰아친다. 신호 깃발이 오르더니 메이플라워호에서 작은 보트가 건너온다.'],
      [MATE, '선장님이 부르십니다! 배 한가운데의 큰 들보가 휘어 금이 갔습니다. 갑판에서 물이 새어 사람들 잠자리가 젖고 있어요.'],
      ['mf_jones', '(물이 뚝뚝 떨어지는 선실에서) 항해사들은 돌아가자고 하오. 반은 왔지. 배 밑은 단단하오 — 들보만 바로 세우면 되는데, 이 흔들림 속에서 그 무게를 무엇으로 들어 올리겠소?'],
      ['mf_hopkins', '(어둠 속에서 큰 소리로) 나는 열한 해 전 버뮤다에서 배가 부서지는 걸 겪었소! 들보가 나가면 배는 반으로 접히오!'],
      ['mf_brewster', b.brewster === 'done' ? '…선장, 레이던 사람들 짐에 큰 쇠 나사가 있소. 새 땅에서 집을 지으려 가져온 것이오. 내 인쇄기에도 그런 나사가 있었지.' : null],
      ['rv_bradford', b.brewster === 'done' ? null : '…선장, 우리 짐에 큰 쇠 나사가 있소. 레이던에서 집을 지으려 가져온 것이오.']
    ]); });
    var timberOk = qty('timber') >= k.timber;
    var v = await UI.ask('갈라진 들보 — 어떻게 하겠는가?', [
      { label: '레이던의 쇠 나사로 들보를 들어 올린다', value: 'screw', icon: 'hammer' },
      { label: '내 배의 목재로 기둥을 덧댄다 (목재 ' + k.timber + '통' + (skill('ship') ? ' · 조선기술 ' + skill('ship') : '') + ')', value: 'timber', icon: 'ship', dis: !timberOk },
      { label: '돌아가자고 한다', value: 'back' }], me());
    b.beam = v;
    if (v === 'screw') {
      give('mf_screw'); var f1 = fame('so', 'beam');
      await play([[null, '목수들이 쇠 나사를 들보 밑에 받치고 천천히 돌린다. 끼익 — 휘었던 들보가 제자리로 올라온다. 그 밑에 기둥을 세우고, 갑판의 틈에는 뱃밥을 메웠다.'],
        ['mf_jones', '하! 집 지을 나사로 배를 살렸군. 이 손잡이 하나는 그대가 가지시오 — 바다의 증인이니.']]);
      log('대서양 한가운데서 메이플라워호의 들보가 갈라졌다. 레이던 사람들의 쇠 나사로 들어 올렸다. (사교 명성 +' + f1 + ')');
    } else if (v === 'timber' && timberOk) {
      take('timber', k.timber); if (n) n.ship.hp = n.ship.maxHp;
      var f2 = fame('so', 'beam') + (skill('ship') ? G.Fame.add('ex', 30) : 0);
      await play([[null, '제독의 목수들이 보트로 목재를 실어 날라 휘어진 들보 밑에 굵은 기둥을 덧댄다. 메이플라워의 목수가 고개를 끄덕인다.'],
        ['mf_jones', '바다 위에서 배가 배를 고치는군. 이 빚은 뉴잉글랜드에서 갚겠소.']]);
      log('대서양 한가운데서 메이플라워호의 갈라진 들보를 내 배의 목재 ' + k.timber + '통으로 덧대어 고쳤다. (명성 +' + f2 + ')');
    } else {
      await play([['mf_jones', '(오래 생각하다가) …아니오. 돌아가는 길도 이만큼 멀고, 바람은 등 뒤에서 부오. 사람들 짐에 쇠 나사가 있다니 그걸로 들어 올려 보겠소. 가던 길을 가오.']]);
      log('대서양 한가운데서 메이플라워호의 들보가 갈라졌다. 돌아가자고 했지만 존스 선장은 쇠 나사로 들보를 들어 올리고 가던 길을 갔다.');
    }
    refresh();
  }
  async function howland() {
    var b = st(), s = S(); b.howland = 1; b.howlDay = s.day;
    await withPic('mf_howland', '바다에 떨어진 사내', function () { return play([
      [null, '또 폭풍이다. 메이플라워호는 돛을 다 내리고 바람에 몸을 맡긴 채 떠 있다. 그런데 갑판으로 기어 나온 젊은 사내 하나가 배가 기우는 순간 미끄러져 바다로 떨어졌다!'],
      [MATE, '(메이플라워에서 외치는 소리가 바람을 타고 온다) 사람이 빠졌다! 하울랜드다! 카버 나리의 하인이다!'],
      [null, '하얀 물보라 속에서 손 하나가 배에서 늘어진 윗돛 밧줄을 붙잡았다. 사내는 몇 길 물 밑까지 끌려 들어갔다가 밧줄을 놓지 않고 버틴다.']
    ]); });
    var nav = skill('nav');
    var v = await UI.ask('존 하울랜드를 어떻게 건지겠는가?', [
      { label: '「갈고리를 써라!」 — 메이플라워 사람들에게 외친다', value: 'hook', icon: 'people' },
      { label: '내 선원이 밧줄을 몸에 묶고 뛰어든다' + (nav ? ' (항해술 ' + nav + ')' : ''), value: 'dive', icon: 'ship' }], me());
    b.howland = v;
    if (v === 'dive' && nav < 2) { s.fleet.crew = Math.max(1, (s.fleet.crew || 1) - 1); }
    var f = fame('so', 'howland');
    await play([
      [null, v === 'hook' ? '메이플라워의 선원들이 밧줄을 당기고, 긴 갈고리로 사내의 옷깃을 걸어 갑판으로 끌어올렸다.' : nav >= 2 ? '제독의 선원이 파도를 읽고 뛰어들어 사내의 허리를 안았다. 두 사람이 함께 갑판으로 끌려 올라왔다.' : '제독의 선원이 뛰어들어 사내를 붙잡았지만, 파도에 휩쓸려 돌아오지 못했다. 사내는 갈고리에 걸려 갑판으로 끌려 올라왔다.'],
      ['mf_howland', '(물을 토하며) …살았다. 하느님, 저는 이 밧줄을 평생 잊지 않겠습니다. 살아서 땅에 닿으면 아이를 열 명 낳겠습니다.'],
      ['F', '저 사내, 오래 살 것 같습니다. 바다가 한 번 뱉어 낸 사람은 웬만해서는 다시 데려가지 않지요.']
    ]);
    log('대서양의 폭풍 속에서 메이플라워호의 존 하울랜드가 바다에 떨어졌다가 윗돛 밧줄을 붙잡고 살아났다' + (v === 'dive' && nav < 2 ? ' — 그를 건지려 뛰어든 선원 하나를 잃었다' : '') + '. (사교 명성 +' + f + ')');
    refresh();
  }
  async function born() {
    var b = st(), s = S(), k = K(); b.born = 1;
    await withPic('mf_born', '바다에서 태어난 아이', function () { return play([
      [null, '바다는 잔잔해졌지만 사람들은 지쳤다. 좁은 선실에서 두 달 가까이 지낸 사람들의 잇몸에서 피가 난다. 메이플라워에서 다시 보트가 건너온다.'],
      ['mf_hopkins', '내 아내가 아이를 낳았소! 아들이오. 바다 한가운데서 태어났으니 이름을 「오셔너스(바다)」라 지었소. …그런데 어미가 피를 많이 흘렸소.'],
      ['rv_bradford', '같은 날 새벽, 풀러 집안의 하인 소년 윌리엄 버튼이 숨을 거두었소. 땅을 사흘 앞두고. 바다에 묻었소. 한 생명이 가고, 한 생명이 왔소.']
    ]); });
    var herbsOk = qty('herbs') >= k.herbs, med = skill('med');
    var v = await UI.ask('바다에서 태어난 아이 — 어떻게 하겠는가?', [
      { label: '약재 ' + k.herbs + '통으로 산모를 돌본다' + (med ? ' (의학 ' + med + ')' : ''), value: 'herbs', icon: 'heart', dis: !herbsOk },
      { label: '함께 기도한다', value: 'pray', icon: 'pray' },
      { label: '지켜본다', value: 'watch' }], me());
    b.born = v;
    if (v === 'herbs' && herbsOk) {
      take('herbs', k.herbs); give('mf_oceanus'); var f = fame('so', 'born');
      await play([[WIFE, '(아이를 안고 희미하게 웃으며) 고마워요, 바다의 선장님. 이 아이 배냇저고리 한 조각을 드릴게요. 이 아이가 자라서 그대 이름을 듣게 할게요.']]);
      log('대서양 한가운데 메이플라워호에서 오셔너스 홉킨스가 태어났다. 약재로 산모를 돌보았다. (사교 명성 +' + f + ')');
    } else if (v === 'pray') {
      var f2 = skill('theo') ? fame('so', 'born') : 0;
      await play([['mf_brewster', b.brewster === 'done' ? '(장로가 시편을 읽기 시작한다) 「바다로 배를 타고 내려가 큰 물에서 일하는 자들은 여호와의 행하신 일과 그분의 기이한 일을 깊은 데서 보나니…」' : null],
        ['rv_bradford', b.brewster === 'done' ? null : '(시편을 읽는다) 「바다로 배를 타고 내려가 큰 물에서 일하는 자들은 그분의 기이한 일을 깊은 데서 보나니…」']]);
      log('대서양 한가운데 메이플라워호에서 오셔너스 홉킨스가 태어나고 소년 윌리엄 버튼이 숨졌다. 함께 기도했다.' + (f2 ? ' (사교 명성 +' + f2 + ')' : ''));
    } else log('대서양 한가운데 메이플라워호에서 오셔너스 홉킨스가 태어나고 소년 윌리엄 버튼이 숨졌다.');
    refresh();
  }

  // ================================================================ ④ 케이프 코드의 서약 → 플리머스 (메이플라워와 함께 닿으면)
  function compactOpen() { var b = st(); return !!(b && b.sail === 'carry' && voyage() && at(PLY())); }
  async function compact() {
    var b = st(), s = S(), k = K(); b.compact = 1;
    await withPic('mf_compact', '케이프 코드의 서약 (1620)', function () { return play([
      [null, '육지다! 모래 언덕이 길게 굽은 곶 — 케이프 코드. 존스 선장은 남쪽 허드슨강 어귀로 뱃머리를 돌렸지만, 모래톱과 거센 물살에 걸려 하마터면 배를 잃을 뻔했다. 배는 다시 곶 안쪽의 잔잔한 만으로 돌아와 닻을 내렸다.'],
      ['mf_hopkins', '여기는 버지니아 회사의 특허장 밖이오! 그렇다면 그 누구의 명령도 받을 까닭이 없소. 뭍에 오르면 우리 「낯선 이들」은 제 마음대로 하겠소!'],
      ['mf_carver', '(선실 한가운데 탁자에 종이 한 장을 펼치며) 그러니 내리기 전에 정합시다. 우리 모두가 하나의 「시민 정치체」로 묶이고, 다 함께 정한 법을 다 함께 따르기로.'],
      ['rv_bradford', '바다의 손님, 그대는 여러 나라의 법을 보았겠지. 한마디 해 주시오.']
    ]); });
    var v = await UI.ask('케이프 코드 — 서약을 앞둔 선실에서', [
      { label: '「배에서 내리기 전에, 모두가 따를 법을 함께 정하시오」', value: 'together', icon: 'scroll' },
      { label: '「바다에서는 선장이 왕이오 — 선장의 법을 따르시오」', value: 'captain', icon: 'ship' },
      { label: '지켜본다', value: 'watch' }], me());
    b.compact = v;
    await play([
      v === 'together' ? ['mf_brewster', '그대 말이 곧 이 종이에 적힌 말이오. 「…우리는 하느님과 서로의 앞에서 엄숙히 약속하고, 하나의 시민 정치체로 결합하며, 다 함께 정당하고 공평한 법을 만들어 따른다.」'] :
        v === 'captain' ? ['mf_jones', '(웃으며) 고맙지만 나는 봄이 오면 돌아가오. 내 법은 배 위에서만 통하지. 땅 위의 법은 저 사람들이 스스로 만들어야 하오.'] :
        [null, '촛불 아래서 사람들이 차례로 펜을 든다. 레이던에서 온 이들도, 런던에서 온 「낯선 이들」도.'],
      [null, '남자 마흔한 명이 서명했다. 스티븐 홉킨스도. 그날 그들은 존 카버를 첫 총독으로 뽑았다.'],
      ['mf_standish', '(몇 주 뒤, 화승총을 내리며) 곶을 뒤지다 모래 속에 묻힌 옥수수 바구니를 찾았소. 씨앗으로 가져왔지 — 주인을 만나면 값을 치를 거요. 그런데 다음 날 새벽 모래 언덕 너머에서 화살이 날아왔소. 나우셋 사람들이오. 다친 사람은 없었지.'],
      ['rv_bradford', '그리고 우리는 서쪽 만에서 좋은 물과 언덕이 있는 자리를 찾았소. 지도에 「플리머스」라고 적혀 있는 곳이오 — 우리가 마지막으로 떠나온 잉글랜드 항구와 같은 이름이지. 여기서 겨울을 나겠소.'],
      ['mf_jones', '약속한 삯이오. 그대 배가 곁에 없었다면 이 늙은 배가 그 들보와 폭풍을 견뎠을지 모르겠소. …겨울에는 사람들이 배 안에서 지낼 거요. 나도 봄까지 여기 머물겠소.']
    ]);
    finishEscort(); b.sail = 'done';
    s.player.gold += k.jonesPay || 1500;
    var so = fame('so', 'compact'), ex = fame('ex', 'ex');
    var got = give('mayflower_compact');
    // 같은 이야기의 다음 장(js/systems/rovers.js): 서약 소식은 이미 보았다
    if (G.Rovers && G.Rovers.state) { var rv = G.Rovers.state(); if (rv) rv.told.compact = 1; }
    log('메이플라워호와 함께 대서양을 건너 케이프 코드에 닿았다. 배에서 내리기 전 남자 마흔한 명이 「메이플라워 서약」에 서명했다. (삯 금화 +' + U.num(k.jonesPay || 1500) + ' · 사교 명성 +' + so + ' · 발견 명성 +' + ex + ')');
    UI.toast('메이플라워 서약 — 금화 +' + U.num(k.jonesPay || 1500) + (got ? ' · 서약 사본' : ''), 'scroll', 5600);
    if (G.Audio) G.Audio.sfx('discover');
    refresh();
  }

  // 날을 놓쳤다
  function missed() {
    var b = st(); if (!b) return;
    if (b.brewster === 'carry' && today() > K().brewsterTo) { b.brewster = 'late'; drop('mf_brewster'); log('브루스터 장로는 기다리다 못해 다른 배를 얻어 타고 사우샘프턴의 일행에게 갔다.'); }
    if (b.sail === 'carry' && !voyage()) b.sail = 'lost';   // 호위가 다른 길로 끝났다 (옛 저장·그만둠)
  }

  // ================================================================ 도시에 들어설 때 (js/scenes/city.js) · 바다에서 (js/scenes/sea.js)
  var CITY_STEPS = [[compactOpen, compact], [brewsterOpen, brewsterLand], [leidenOpen, leiden], [southOpen, south], [sailOpen, sailAsk]];
  var SEA_STEPS = [[beamOpen, beam], [howlandOpen, howland], [bornOpen, born]];
  MF.pending = function () { if (!S() || cityNow() == null) return false; missed(); return CITY_STEPS.some(function (x) { return x[0](); }); };
  MF.check = async function () {
    if (MF._busy) return false; MF._busy = true;
    try { for (var i = 0; i < CITY_STEPS.length; i++) if (CITY_STEPS[i][0]()) { await CITY_STEPS[i][1](); break; } } catch (e) { console.error(e); }
    MF._busy = false; refresh();
    return true;
  };
  MF.seaPending = function () { if (!S() || !seaNow() || !voyage()) return false; return SEA_STEPS.some(function (x) { return x[0](); }); };
  MF.atSea = async function () {
    if (MF._busy) return false; MF._busy = true;
    try { for (var i = 0; i < SEA_STEPS.length; i++) if (SEA_STEPS[i][0]()) { await SEA_STEPS[i][1](); break; } } catch (e) { console.error(e); }
    MF._busy = false; refresh();
    return true;
  };
  MF.html = function () {
    var b = S() && S().mayflower; if (!b) return '';
    var li = [];
    if (b.brewster === 'carry') li.push('8월 말까지 사우샘프턴으로 — 브루스터 장로를 일행에게');
    if (b.south && !b.sail && inWin(K().south)) li.push('9월 말까지 사우샘프턴 — 존스 선장이 함께 건너 줄 배를 찾는다');
    if (!li.length) return '';
    return '<div class="sep"></div><h4 style="margin:0 0 8px">메이플라워호</h4><ul>' + li.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul>';
  };
  if (G.Court && G.Court.taskHtml && !G.Court._mayflowerHtml) { G.Court._mayflowerHtml = true; var th = G.Court.taskHtml; G.Court.taskHtml = function () { return th.apply(this, arguments) + MF.html(); }; }
  (function hookDaily() {
    var W = G.World; if (!W || W._mayflower) return;
    W._mayflower = true;
    var od = W.daily;
    W.daily = function () { var out = od.apply(this, arguments) || []; try { out = out.concat(MF.daily()); } catch (e) { console.error(e); } return out; };
  })();
  MF._t = { leiden: leiden, brewsterLand: brewsterLand, south: south, sailAsk: sailAsk, beam: beam, howland: howland, born: born, compact: compact, startEscort: startEscort };
})(window.G = window.G || {});
