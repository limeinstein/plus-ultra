/* 제임스타운 이주 — 늪지의 요새 (G.Jamestown) 2026-12-10 사용자 요청 「제임스타운 이주 이벤트」
   1607년, 버지니아 회사의 세 척이 제임스 강의 늪지 섬에 잉글랜드 사람들을 내린다. 금을 찾으러 온 신사들, 굶주림과 열병, 포와탄 연맹과의 옥수수 거래,
   버뮤다에 난파한 보급선, 「굶주림의 시간」, 그리고 마침내 식민지를 살린(그리고 바꿔 놓은) 담배. 제독은 물자를 대고, 말을 잇고, 사람과 씨앗을 나른다.
   메이플라워(js/systems/rovers.js)처럼 「물품 조달」과 「원주민과의 만남」을 뼈대로 했다. (사람·조정값: js/data/jamestown.js)
   ■ 흐름
     ① 세 척의 짐 (런던, 1606.10~12.19): 뉴포트 선장이 소금 고기·연장 쇠를 찾는다 → 짐칸에 있으면 값의 k배로 넘긴다
     ② 첫 여름 (제임스타운, 1607.6.15~1608.6.30): 열병과 배고픔. 신사 에드워드의 「금 흙」을 살펴본다(세공·역사학·과학 1단계면 가짜 금을 알아본다).
        존 스미스가 워로워코모코의 대추장에게 구리나 유리구슬을 가져가 옥수수와 바꿔 달라 한다
     ③ 워로워코모코 (스미스가 떠나는 1609.10.4까지): 구리 copper통 또는 유리 glass통으로 옥수수 — 포와탄의 「사랑으로 얻을 것을 왜 힘으로 빼앗으려 하오」
        (대추장이 제독의 동료로 배에 있으면 아우 오페찬카누가 맞는다)
     ④ 버뮤다의 난파 (바다, 1609.7.28~1610.5.9): 시 벤처호 사람들 — 제임스타운으로 태워 간다 / 목재 timber통을 내준다 / 지나간다 (이레 뒤 다시)
        태웠으면 제임스타운에 들어설 때 게이츠·서머스·롤프가 내린다
     ⑤ 굶주림의 시간 (제임스타운, 1609.11~1610.6.9): 식량 food일분을 나눈다 / 줄 것이 없다
     ⑥ 롤프의 담배 (제임스타운, 1612~1614): 에스파냐 카리브 항구(그때 카스티야·에스파냐 왕의 항구)에서 밀수꾼에게 단 담배 씨앗(금화 seed)을 사서
        1615년 말까지 제임스타운으로 → 첫 수확의 몫(금화 gold) · 기념품 「버지니아 담배 첫 잎」
     소식 (함께한 사람만, 처음 함께한 날 앞의 것은 건너뜀): 세 척의 출항 · 제임스타운 · 포로가 된 스미스 · 요새의 불 · 「일하지 않는 자는」 · 시 벤처호 · 스미스의 귀국 ·
           굶주림의 시간 · 버뮤다에서 온 배 · 돌아선 배 · 롤프의 담배 · 포카혼타스의 납치와 혼례 · 첫 담배 짐 · 포카혼타스의 죽음 · 포와탄의 죽음 · 첫 의회 ·
           스무 남짓한 아프리카 사람들 · 1622년의 봉기 · 왕의 식민지 · 베이컨의 반란 · 윌리엄스버그
           (포카혼타스가 제독의 동료로 배에 있으면 그녀의 소식은 나오지 않는다)
   ■ 장면 그림 (없으면 건너뜀): images/legend-events/jt_*.webp — images/legend-events/JAMESTOWN_PROMPT.md
   ■ 저장: s.jt = { met, supply, corn, ore, berm, bermWait, starve, tob, told: {} } */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var JT = G.Jamestown = {};
  function K() { return G.BALANCE.jamestown; }
  function S() { return G.Game && G.Game.state; }
  function today() { return U.dateNum(S().date); }
  var NEWS_AT = {
    sail: 16061220, land: 16070514, captive: 16071230, fire: 16080107, president: 16080910, venture: 16090728, smithLeft: 16091004,
    starving: 16100201, gates: 16100523, turned: 16100610, rolfe: 16121001, capture: 16130415, wed: 16140405, cargo: 16140601,
    england: 16160612, gravesend: 16170321, powhatan: 16180401, assembly: 16190730, africans: 16190825, uprising: 16220322,
    royal: 16240524, bacon: 16760919, williamsburg: 16990601
  };
  JT.NEWS_AT = NEWS_AT;
  function st() {
    var s = S(); if (!s) return null;
    var b = s.jt || (s.jt = {});
    b.told = b.told || {};
    return b;
  }
  JT.state = st;
  function cityNow() { var s = S(); return s && s.loc && s.loc.mode === 'city' ? s.loc.city : null; }
  function H(id) { return G.Hist ? G.Hist.speaker('jt_' + id) : { name: id, lang: 3 }; }
  function me() { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
  function who(k) { return k === 'P' ? me() : !k ? {} : typeof k === 'object' ? k : H(k); }
  async function play(lines) { for (var i = 0; i < lines.length; i++) { var l = lines[i]; if (!l || !l[1]) continue; await UI.say(l[1], who(l[0])); } }
  function pic(key, title) { return G.FamEv && G.FamEv.showPic ? G.FamEv.showPic({ img: 'legend-events/' + key, title: title }) : null; }
  async function withPic(key, title, fn) { var pc = pic(key, title); try { return await fn(); } finally { if (pc) await pc.stop(); } }
  function refresh() { if (G.Game && G.Game.refreshHud) G.Game.refreshHud(); }
  function fame(k, n) { return G.Fame ? G.Fame.add(k, n) : 0; }
  function log(t) { G.State.log(t); }
  function num(n) { return U.num(n); }
  function qty(id) { var c = S().fleet.cargo || {}; return c[id] ? c[id].q || 0 : 0; }
  function take(id, n) { var c = S().fleet.cargo, cg = c && c[id]; if (!cg) return 0; n = Math.min(cg.q, n); if (R.takeCargoLots) R.takeCargoLots(cg, null, n, 0); cg.q -= n; if (cg.q <= 0) delete c[id]; return n; }
  function foodNeed(days) { return Math.ceil((R.dailyUse ? R.dailyUse() : 10) * days); }
  function inWin(k) { var t = today(); return t >= k.from && t <= k.to; }
  function mateRow(id) { return (S().mates || []).filter(function (m) { return m.id === id; })[0] || null; }
  /** 포카혼타스가 제독의 동료로 배에 있다 (js/systems/pocahontas.js) */
  function pocaAboard() { var s = S(); return !!((s.poca && s.poca.done) || mateRow('h_pocahontas')); }
  /** 대추장이 제독의 동료로 배에 있다 (지역 사람 h_powhatan) — 그러면 워로워코모코에서는 아우 오페찬카누가 맞는다 */
  function chiefAboard() { return !!mateRow('h_powhatan'); }
  function skipOld() { var b = st(), t = today(); Object.keys(NEWS_AT).forEach(function (k) { if (NEWS_AT[k] < t) b.told[k] = 1; }); }
  function join() { var b = st(); if (!b.met) { b.met = today(); skipOld(); } }

  // ================================================================ ① 세 척의 짐 (런던)
  function supplyOpen() { var b = st(); return !!(b && !b.supply && cityNow() === K().london && inWin(K().supply)); }
  async function supply() {
    var b = st(), k = K().supply, s = S();
    await withPic('jt_supply', '세 척의 짐 (1606)', function () { return play([
      [null, '런던 동쪽, 템스 강가의 블랙월 부두. 세 척의 배 — 큰 수전 콘스턴트호, 갓스피드호, 작은 피너스 디스커버리호 — 에 사람과 짐이 오른다. 「버지니아 회사」가 왕의 특허장을 받아 꾸린 선단이다.'],
      [null, '부두에 선 백여 명 가운데 셋에 하나는 레이스 깃을 단 「신사」다. 쟁기질을 해 본 사람은 몇 되지 않는다. 회사가 바라는 것은 금, 그리고 남쪽 바다로 빠지는 물길이다.'],
      ['newport', '(빈 오른쪽 소매를 펄럭이며) 크리스토퍼 뉴포트요, 이 선단의 선장이지. 에스파냐 놈들과 싸우다 팔 하나를 바다에 두고 왔소. 남은 팔로 이 배들을 신세계까지 끌고 갈 거요.'],
      ['newport', '그런데 회사의 장부쟁이들이 짐을 아꼈소. 넉 달 넘게 바다에 있을 텐데 소금 고기가 모자라고, 도착해서 나무를 베고 땅을 팔 연장 쇠도 모자라오. 소금 고기 ' + k.goods.beef + '통, 쇠 ' + k.goods.iron + '통 — 있다면 값을 넉넉히 치르겠소.'],
      ['smith', '(뒤에서 짐을 나르다 끼어들며) 금보다 도끼가 먼저요, 선장. 내 말 들으시오. 저 신사 양반들, 거기 가서 장갑부터 벗게 될 거요.']
    ]); });
    var ids = Object.keys(k.goods), ok = ids.every(function (id) { return qty(id) >= k.goods[id]; });
    var pay = Math.round(ids.reduce(function (a, id) { return a + k.goods[id] * ((G.GOOD[id] && G.GOOD[id].p) || 50) * k.k; }, 0));
    var v = await UI.ask('버지니아 선단에 실을 짐 — ' + ids.map(function (id) { return G.GOOD[id].name + ' ' + k.goods[id] + '통(지금 ' + qty(id) + ')'; }).join(' · '), [
      { label: '넘긴다 (금화 ' + num(pay) + '닢)', value: 'sell', icon: 'coin', dis: !ok },
      { label: ok ? '팔지 않는다' : '짐칸에 모자라다 — 다음에', value: 'no' }], who('newport'));
    if (v === 'sell' && ok) {
      ids.forEach(function (id) { take(id, k.goods[id]); }); s.player.gold += pay; b.supply = 'sold'; join();
      var tr = fame('tr', K().fame.supply);
      await play([['newport', '고맙소! 12월이면 떠나오. 카나리아 제도와 서인도를 거쳐 봄에는 버지니아에 닿을 거요. 신세계에서 다시 봅시다.']]);
      log('런던에서 버지니아 회사의 세 척에 ' + ids.map(function (id) { return G.GOOD[id].name + ' ' + k.goods[id] + '통'; }).join('과 ') + '을 넘겼다. (금화 +' + num(pay) + ' · 교역 명성 +' + tr + ')');
    } else if (!ok) {
      UI.toast('짐칸에 ' + ids.map(function (id) { return G.GOOD[id].name + ' ' + k.goods[id]; }).join('·') + '통이 있으면 12월 19일까지 런던에서 넘길 수 있다', 'ship', 5200);
    } else { b.supply = 'no'; log('런던에서 버지니아 선단에 짐을 팔지 않았다.'); }
    refresh();
  }

  // ================================================================ ② 첫 여름 (제임스타운) · ③ 워로워코모코
  function cornAskOpen() { var b = st(); return !!(b && !b.corn && cityNow() === K().town && inWin(K().corn)); }
  async function cornAsk() {
    var b = st(); join();
    await withPic('jt_fort', '늪지의 요새', function () { return play([
      [null, '제임스 강 한가운데의 낮은 섬. 세모꼴 나무 울타리 안에 오두막 몇 채와 돛천을 걸친 교회가 있다. 모기가 구름처럼 일고, 썰물 때 강물은 소금기로 짜다.'],
      [null, '울타리 그늘에 사람들이 누워 있다. 열병, 이질, 그리고 배고픔. 바다를 건너온 백여 명 가운데 벌써 여럿을 강가에 묻었다고 한다.'],
      ['smith', '(진흙투성이 장화로 다가오며) 바다의 선장! 존 스미스요. 런던 부두에서 봤던가? …보시오, 이게 「신세계」요. 신사들은 일하지 않고, 남은 보리는 바구미가 먹고, 강물은 우리를 죽이고 있소.'],
      ['gent', '(반짝이는 흙을 한 줌 들고 달려오며) 선장님! 보세요, 강가 모래에 금이 섞여 있어요! 배 한가득 실어 런던에 보내면 우린 모두 부자가 될 거예요. 선장님 배도 좀 빌려 주시죠!']
    ]); });
    var sk = R.skill ? Math.max(R.skill('craft'), R.skill('hist'), R.skill('sci')) : 0;
    var v = await UI.ask('신사 에드워드의 「금 흙」', [
      { label: '흙을 살펴본다 (세공·역사학·과학 — 지금 ' + sk + '단계)', value: 'look', icon: 'eye' },
      { label: '신사의 꿈은 신사에게 맡긴다', value: 'skip' }], me());
    if (v === 'look' && sk >= 1) {
      b.ore = 'saw';
      await play([
        [null, '제독은 흙을 손바닥에 펴 놓고 칼끝으로 긁었다. 반짝이는 조각은 칼에 부서져 가루가 되고, 불에 대자 유황 냄새를 풍겼다. 황철석과 운모 — 뱃사람들이 「바보의 금」이라 부르는 것이다.'],
        ['gent', '(얼굴이 하얘지며) 바, 바보의…? 그럼 우리가 여름 내내 판 게…'],
        ['smith', '(크게 웃으며) 하! 들었소, 신사 양반? 이제 그 삽으로 옥수수밭이나 파시오. 선장, 당신 덕에 배 한 척이 바보의 금 대신 쓸모 있는 삼나무 판자를 싣게 생겼소.']
      ]);
      log('제임스타운에서 신사들이 캐던 「금 흙」이 황철석과 운모라는 것을 알아보았다. (사교 명성 +' + fame('so', K().fame.ore) + ')');
    } else if (v === 'look') {
      b.ore = 'fooled';
      await play([[null, '제독은 흙을 들여다보았지만 금인지 아닌지 가려낼 수 없었다. 신사 에드워드는 「거 보세요!」 하며 다시 삽을 들었다.']]);
    } else b.ore = 'skip';
    await play([
      ['smith', '금 이야기는 그만하고. 내 말 들으시오. 이 강 위쪽에 「포와탄」이라 불리는 대추장이 있소 — 서른 부족을 거느린 와훈세나카우. 그의 마을 워로워코모코에는 옥수수 창고가 있소.'],
      ['smith', '그들은 구리와 푸른 유리구슬을 좋아하오. 구리 ' + K().corn.copper + '통이나 유리 ' + K().corn.glass + '통을 가져가서 옥수수와 바꿔 주시오. 총을 들고 빼앗으러 가자는 놈들도 있지만… 그러면 이 강에서 우리는 끝이오.']
    ]);
    var go = await UI.ask('스미스의 부탁 — 워로워코모코에서 옥수수를', [
      { label: '맡는다 — 구리 ' + K().corn.copper + '통이나 유리 ' + K().corn.glass + '통을 가지고 워로워코모코로', value: 'ask', icon: 'handshake' },
      { label: '거절한다', value: 'no' }], me());
    b.corn = go;
    if (go === 'ask') {
      log('제임스타운의 존 스미스에게서 부탁을 받았다 — 구리나 유리를 워로워코모코의 대추장에게 가져가 옥수수와 바꿔 달라고.');
      UI.toast('워로워코모코(제임스타운 가까운 요크 강가)로 — 구리 ' + K().corn.copper + '통 또는 유리 ' + K().corn.glass + '통', 'handshake', 6000);
    } else {
      await play([['smith', '…그렇다면 내가 직접 가야겠군. 작은 배 하나에 사람 몇을 태우고. 하느님이 돌봐 주시길.']]);
      log('제임스타운에서 스미스의 부탁을 거절했다.');
    }
    refresh();
  }
  function weroOpen() { var b = st(); return !!(b && b.corn === 'ask' && cityNow() === K().wero && today() <= K().corn.until); }
  async function wero() {
    var b = st(), k = K().corn, chief = chiefAboard() ? 'opech' : 'powhatan';
    var hasCu = qty('copper') >= k.copper, hasGl = qty('glass') >= k.glass;
    await withPic('jt_werowocomoco', '워로워코모코', function () { return play([
      [null, '요크 강가의 워로워코모코. 나무껍질을 덮은 긴 집들 사이로 연기가 오른다. 가장 큰 집 안쪽, 돗자리를 깐 단 위에 너구리 털가죽 망토를 두른 사람이 앉아 있다. 양옆으로 몸에 붉은 칠을 한 여인들과 전사들이 줄지어 섰다.'],
      chief === 'powhatan'
        ? ['powhatan', '바다에서 온 또 하나의 배로군. 강가 섬의 이방인들은 우리 숲에서 사냥하고, 우리 강에서 고기를 잡고, 이제 우리 옥수수까지 바라지. …그대는 무엇을 가져왔소?']
        : ['opech', '형님은 그대의 배에 계시지. 그러니 오늘은 내가 이 마을의 말을 하겠소. …섬의 이방인들은 배가 고프다지. 그대는 무엇을 가져왔소?']
    ]); });
    var v = await UI.ask((chief === 'powhatan' ? '와훈세나카우' : '오페찬카누') + '에게 무엇을 내놓을까?', [
      { label: '구리 ' + k.copper + '통 (지금 ' + qty('copper') + ')', value: 'copper', icon: 'coin', dis: !hasCu },
      { label: '푸른 유리구슬 — 유리 ' + k.glass + '통 (지금 ' + qty('glass') + ')', value: 'glass', icon: 'coin', dis: !hasGl },
      { label: hasCu || hasGl ? '오늘은 물러난다' : '내놓을 것이 없다 — 다음에', value: null }], me());
    if (v !== 'copper' && v !== 'glass') {
      await play([[chief, '빈손으로 온 손님에게도 물은 주지. 다음에는 말 말고 다른 것을 들고 오시오.']]);
      if (!hasCu && !hasGl) UI.toast('구리 ' + k.copper + '통이나 유리 ' + k.glass + '통을 싣고 다시 오자', 'handshake', 4500);
      return;
    }
    take(v, k[v]); b.corn = 'done'; join();
    await play(chief === 'powhatan' ? [
      [null, '구리판이 햇빛에 붉게 빛나자 전사들 사이에 웅성거림이 인다. 와훈세나카우가 손을 들자 여인들이 옥수수 자루와 말린 콩을 날라 온다.'],
      ['powhatan', '나는 늙었소. 내 백성이 세 번 죽고 세 번 다시 사는 것을 보았지. 그래서 전쟁과 평화가 어떻게 다른지 아오.'],
      ['powhatan', '그대들은 사랑으로 금방 얻을 수 있는 것을 왜 힘으로 빼앗으려 하오? 먹을 것을 주는 이를 왜 굶겨 죽이려 하오? 총과 칼을 내려놓고 오면, 우리는 기꺼이 옥수수를 나누겠소. 섬의 대장 스미스에게 그렇게 전하시오.'],
      [null, '그날 밤, 포와탄 사람들의 카누 여러 척이 옥수수를 싣고 강을 내려가 제임스타운 요새 앞에 닿았다.']
    ] : [
      ['opech', '(구리를 받아 들고 오래 바라보다가) 좋소. 옥수수를 보내겠소. …다만 기억하시오. 형님은 참을성이 많지만, 나는 그렇지 않소. 이방인들이 숲을 다 베어 내는 날, 그 참을성도 끝날 거요.'],
      [null, '그날 밤, 카누 여러 척이 옥수수를 싣고 강을 내려가 제임스타운 요새 앞에 닿았다.']
    ]);
    var so = fame('so', K().fame.corn);
    log('워로워코모코에서 ' + (v === 'copper' ? '구리 ' + k.copper : '유리 ' + k.glass) + '통을 ' + (chief === 'powhatan' ? '대추장 와훈세나카우' : '오페찬카누') + '에게 주고 옥수수를 얻어 제임스타운에 보냈다. (사교 명성 +' + so + ')');
    UI.toast('제임스타운에 옥수수가 닿았다 — 그 겨울을 넘길 수 있게 되었다', 'bread', 5200);
    refresh();
  }

  // ================================================================ ④ 버뮤다의 난파 (바다)
  JT.inBox = function (lon, lat) { var x = K().bermuda.box; return lon >= x[0] && lon <= x[1] && lat >= x[2] && lat <= x[3]; };
  JT.seaPending = function () {
    var s = S(), b = s && s.jt; if (!s || !s.loc || s.loc.mode !== 'sea') return false;
    if (b && b.berm) return false;
    if (b && b.bermWait && s.day < b.bermWait) return false;
    return inWin(K().bermuda) && JT.inBox(s.loc.lon, s.loc.lat);
  };
  JT.atSea = async function () {
    if (!JT.seaPending() || JT._busy) return false;
    JT._busy = true;
    try { await bermuda(); } catch (e) { console.error(e); } finally { JT._busy = false; }
    return true;
  };
  async function bermuda() {
    var b = st(), k = K().bermuda, hasT = qty('timber') >= k.timber;
    await withPic('jt_bermuda', '악마의 섬', function () { return play([
      [null, '버뮤다. 뱃사람들이 「악마의 섬」이라 부르며 피해 가는 암초의 섬이다. 그런데 바닷가에 연기가 오르고, 모래톱에 반쯤 부서진 큰 배가 걸려 있다. 뭍에는 오두막과 짓다 만 작은 배 두 척의 뼈대.'],
      ['somers', '(목수 망치를 든 채 바닷가로 뛰어나오며) 돛이다! 하느님 맙소사, 돛이야! …조지 서머스요, 시 벤처호의 제독. 버지니아로 가던 보급 선단의 기함이었소.'],
      ['gates', '토머스 게이츠, 버지니아의 총독 대리요. 폭풍이 사흘 밤낮 우리를 두들겼소. 배에 물이 차서 모두가 퍼냈지 — 신사도 죄수도 함께. 그러다 이 암초에 올라앉았소. 백오십 명이 하나도 죽지 않고 뭍에 올랐다는 게 기적이오.'],
      ['strachey', '(젖은 종이 묶음을 품에 안고) 이 섬은 악마의 섬이 아니라 낙원이었소, 선장. 거북과 돼지와 새가 넘쳐나지. 나는 이 모든 것을 적고 있소. …언젠가 런던 사람들이 이 이야기를 무대에서 보게 될지도 모르겠군.'],
      ['rolfe', '(조용히 다가와) 존 롤프입니다. 아내가 이 섬에서 딸을 낳았어요. 버뮤다라고 이름 지었지요. …제임스타운의 사람들이 우리를 기다리고 있을 텐데, 저 작은 배들은 아직 몇 달은 더 걸립니다.']
    ]); });
    var v = await UI.ask('버뮤다의 난파한 사람들 — 어떻게 할까?', [
      { label: '게이츠·서머스·롤프 일행을 태워 제임스타운으로 간다', value: 'carry', icon: 'ship' },
      { label: '목재 ' + k.timber + '통을 내주어 배를 마저 짓게 한다 (지금 ' + qty('timber') + ')', value: 'timber', icon: 'hammer', dis: !hasT },
      { label: '지금은 지나간다', value: null }], me());
    if (!v) {
      b.bermWait = S().day + 7;
      await play([['somers', '…그렇소. 바다 사람은 바다 사람의 길이 있지. 우리는 우리 손으로 배를 짓겠소.']]);
      return;
    }
    join();
    if (v === 'carry') {
      b.berm = 'carry';
      await play([[null, '백오십 명이 제독의 배와 반쯤 지은 작은 배에 나눠 탔다. 서머스는 섬에 남긴 돼지들에게 「다시 오마」 하고 손을 흔들었다.'], ['gates', '제임스타운으로 갑시다, 선장. 거기서 우리 사람들이 무엇을 겪고 있는지… 두렵소.']]);
      log('버뮤다에서 난파한 시 벤처호의 게이츠·서머스·롤프 일행을 태웠다. 제임스타운으로 간다.');
      UI.toast('시 벤처호 사람들을 제임스타운으로', 'ship', 5200);
    } else {
      take('timber', k.timber); b.berm = 'timber';
      await play([[null, '제독의 선원들이 목재를 뭍에 부리자 서머스가 망치를 높이 들어 환호했다. 작은 배 두 척 — 「딜리버런스(구원)」호와 「페이션스(인내)」호 — 의 뼈대에 판자가 붙기 시작한다.'], ['somers', '이 나무로 몇 주는 앞당기겠소! 은혜를 잊지 않으리다.']]);
      log('버뮤다에서 시 벤처호 사람들에게 목재 ' + k.timber + '통을 내주었다. 그들은 두 척의 작은 배를 짓고 있다.');
    }
    var ex = fame('ex', K().fame.bermuda);
    await play([['strachey', '선장, 이걸 가져가시오. 내 편지의 사본이오. 폭풍과 이 섬의 이야기를 모두 적었소. 런던에 닿으면 누구든 읽게 해 주시오.']]);
    var got = R.addItem ? R.addItem('strachey_letter') : false;
    UI.toast(got !== false ? '기념품 「스트레이치의 편지 사본」 (탐험 명성 +' + ex + ')' : '소지품이 가득 차 편지는 받지 못했다', 'scroll', 5200);
    refresh();
  }
  function landOpen() { var b = st(); return !!(b && b.berm === 'carry' && cityNow() === K().town); }
  async function landed() {
    var b = st(), t = today(); b.berm = 'landed';
    var starving = t >= K().starve.from && t <= K().starve.to;
    await play([
      [null, '시 벤처호 사람들이 제임스타운 부두에 내린다.' + (starving ? ' 그리고 그 자리에 얼어붙는다.' : '')],
      starving ? [null, '울타리는 무너지고 오두막은 땔감으로 뜯겨 나갔다. 해골 같은 사람들이 비틀거리며 나온다. 「배다… 배가 왔다…」'] : null,
      ['gates', starving ? '…이것이 버지니아란 말이오? 오백 명이 있다던 곳에… 몇이나 남았소?' : '살아 있구려, 다들. 하느님께 감사를. 선장, 당신이 아니었으면 우리는 아직 그 섬에서 판자를 깎고 있었을 거요.'],
      ['rolfe', '(땅에 무릎을 꿇고 흙을 쥐며) 이 땅에 뭔가를 심어야 해요. 사람이 살 수 있는 무언가를.']
    ]);
    var so = fame('so', K().fame.landed);
    log('시 벤처호의 게이츠·서머스·롤프 일행을 제임스타운에 내려 주었다. (사교 명성 +' + so + ')');
  }

  // ================================================================ ⑤ 굶주림의 시간
  function starveOpen() { var b = st(); return !!(b && !b.starve && cityNow() === K().town && inWin(K().starve)); }
  async function starve() {
    var b = st(), s = S(), k = K().starve, need = foodNeed(k.food), ok = (s.fleet.food || 0) >= need; join();
    await withPic('jt_starving', '굶주림의 시간', function () { return play([
      [null, '1609년에서 1610년으로 넘어가는 겨울. 제임스타운의 울타리 안은 조용하다. 너무 조용하다.'],
      [null, '스미스가 떠난 뒤 포와탄 사람들과의 거래는 끊겼고, 요새 밖으로 나간 사람은 돌아오지 않았다. 말과 개와 고양이를 잡아먹었고, 쥐와 뱀을 잡았고, 가죽 신발과 허리띠까지 삶아 먹었다. 그보다 더한 일도 있었다고, 살아남은 이들은 끝내 입을 열지 않는다.'],
      [null, '가을에 오백 명 가까이였던 사람들이 이제 몇십 명 남았다. 교회 문 앞에 앉아 있던 늙은이가 제독을 보고 손을 뻗는다. 「빵… 빵 한 조각만…」']
    ]); });
    var v = await UI.ask('굶주림의 시간 — 제임스타운', [
      { label: '식량 ' + k.food + '일분을 나눈다 (' + num(need) + ' · 지금 ' + num(Math.floor(s.fleet.food || 0)) + ')', value: 'food', icon: 'bread', dis: !ok },
      { label: '줄 것이 없다', value: 'no' }], me());
    if (v === 'food') {
      s.fleet.food -= need; b.starve = 'fed';
      await play([
        [null, '빵과 소금 고기, 말린 콩이 부두에 내려진다. 사람들은 처음에는 믿지 못하고 바라만 보다가, 이윽고 울면서 먹는다. 제독의 배 의원이 너무 급히 먹지 말라고 소리친다.'],
        [null, '봄까지 버틸 수 있는 몫은 아니다. 그래도 몇 사람은, 이 빵 덕분에 봄을 본다.']
      ]);
      var so = fame('so', K().fame.starve);
      log('굶주림의 시간에 제임스타운에 식량 ' + k.food + '일분을 나눴다. (사교 명성 +' + so + ')');
      UI.toast('제임스타운에 식량을 나눴다 — 사교 명성 +' + so, 'bread', 5200);
    } else {
      b.starve = 'no';
      await play([[null, '제독은 고개를 숙이고 부두를 떠났다. 뒤에서 누군가 다시 「빵…」 하고 불렀다.']]);
      log('굶주림의 시간에 제임스타운에 들렀지만 나눌 식량이 없었다.');
    }
    refresh();
  }

  // ================================================================ ⑥ 롤프의 담배
  function tobAskOpen() { var b = st(); return !!(b && !b.tob && cityNow() === K().town && inWin(K().tobacco)); }
  async function tobAsk() {
    var b = st(), knows = b.berm === 'landed' || b.berm === 'timber'; join();
    await withPic('jt_tobacco', '롤프의 담배밭', function () { return play([
      [null, '제임스타운 바깥, 강가의 작은 밭. 키 큰 풀 같은 잎이 줄지어 섰다. 존 롤프가 잎 하나를 따서 냄새를 맡더니 고개를 젓는다.'],
      ['rolfe', knows ? '선장! 버뮤다의 그 선장이군요. 다시 만나 반가워요.' : '바다의 선장이시군요. 존 롤프라 합니다. 이 밭을 일구는 사람이에요.'],
      ['rolfe', '이 땅의 사람들이 피우는 담배는 쓰고 거칠어서 런던 사람들은 쳐다보지도 않아요. 런던에서 비싸게 팔리는 건 에스파냐 사람들이 서인도에서 기르는 단 담배죠. 버지니아가 살 길은 금이 아니라 저 잎이에요.'],
      ['rolfe', '그런데 에스파냐 왕은 그 씨앗을 다른 나라 사람에게 팔면 죽인다고 했어요. …선장, 에스파냐 카리브 항구에서 그 씨앗을 구해 와 줄 수 있겠어요? 아바나든, 산토도밍고든, 카르타헤나든. 선창에는 늘 목숨보다 돈을 좋아하는 사람이 있으니까요.']
    ]); });
    var v = await UI.ask('롤프의 부탁 — 에스파냐의 단 담배 씨앗', [
      { label: '맡는다 — 에스파냐 카리브 항구에서 씨앗을 구해 ' + Math.floor(K().tobacco.until / 10000) + '년 말까지', value: 'ask', icon: 'leaf' },
      { label: '에스파냐의 법을 어기지 않는다', value: 'no' }], me());
    b.tob = v;
    if (v === 'ask') {
      log('제임스타운의 존 롤프에게서 부탁을 받았다 — 에스파냐 카리브 항구에서 단 담배 씨앗을 몰래 구해 달라고.');
      UI.toast('에스파냐 카리브 항구(아바나·산토도밍고·카르타헤나 …)에서 담배 씨앗을 — 금화 ' + num(K().tobacco.seed), 'leaf', 6000);
    } else {
      await play([['rolfe', '그래요… 위험한 일이죠. 다른 길을 찾아볼게요. 트리니다드로 가는 배가 있다던데.']]);
      log('롤프의 부탁을 거절했다.');
    }
    refresh();
  }
  function spanishCarib(id) {
    var c = id != null ? G.CITY_DATA[id] : null; if (!c || !c.port) return false;
    var x = K().caribbean; if (c.lon < x[0] || c.lon > x[1] || c.lat < x[2] || c.lat > x[3]) return false;
    var o = R.cityOwner(c); return o === '카스티야' || o === '에스파냐' || o === '아라곤';
  }
  JT.spanishCarib = spanishCarib;
  function seedOpen() { var b = st(); return !!(b && b.tob === 'ask' && today() <= K().tobacco.until && spanishCarib(cityNow())); }
  async function seed() {
    var b = st(), s = S(), cost = K().tobacco.seed, c = G.CITY_DATA[cityNow()];
    await play([
      [null, c.name + '의 선창. 어둑한 술집 구석에서 챙 넓은 모자를 쓴 사내가 제독의 탁자에 앉는다. 금니가 번쩍인다.'],
      ['smuggler', '잉글랜드 선장이 담배 씨앗을 찾는다는 소문이 돌더군. 이 항구에서 그 말을 크게 하면 목이 날아가오. …작게 하면 금화 ' + num(cost) + '닢이지.'],
      [null, '사내가 소매 속에서 손가락만 한 가죽 주머니를 꺼내 흔든다. 먼지 같은 씨앗 소리가 사각거린다.']
    ]);
    var v = await UI.ask('밀수꾼 디에고의 담배 씨앗', [
      { label: '산다 — 금화 ' + num(cost) + '닢 (지금 ' + num(s.player.gold || 0) + ')', value: 'buy', icon: 'coin', dis: (s.player.gold || 0) < cost },
      { label: '지금은 사지 않는다', value: null }], me());
    if (v !== 'buy') return;
    s.player.gold -= cost; b.tob = 'seed';
    await play([['smuggler', '거래 끝. 나는 당신을 본 적이 없고, 당신은 나를 본 적이 없소. 잘 가시오, 잉글랜드 선장.']]);
    log(c.name + '의 선창에서 밀수꾼에게 금화 ' + num(cost) + '닢을 주고 에스파냐의 단 담배 씨앗을 샀다.');
    UI.toast('담배 씨앗을 손에 넣었다 — ' + Math.floor(K().tobacco.until / 10000) + '년 말까지 제임스타운의 롤프에게', 'leaf', 5600);
    refresh();
  }
  function plantOpen() { var b = st(); return !!(b && b.tob === 'seed' && cityNow() === K().town && today() <= K().tobacco.until); }
  async function plant() {
    var b = st(), s = S(), gold = K().tobacco.gold; b.tob = 'done';
    await withPic('jt_harvest', '첫 수확', function () { return play([
      ['rolfe', '(가죽 주머니를 받아 들고 손바닥에 씨앗을 조금 쏟아 본다) …이거예요. 정말 이거예요, 선장!'],
      [null, '봄. 롤프는 씨앗을 모판에 뿌리고, 싹이 트자 강가 밭에 옮겨 심었다. 여름 내내 벌레를 잡고 곁순을 땄다. 가을에 잎을 따서 헛간에 매달아 말리자, 헛간 안에 단 냄새가 가득 찼다.'],
      ['rolfe', '런던의 상인들이 이 잎을 서인도 것과 견주어 보더니 값을 쳐 주었어요. 선장 몫이에요. 받으세요. …이 잎이 버지니아를 살릴 거예요. 다만 — 이 잎은 땅을 많이 먹어요. 해마다 새 땅이 필요할 거예요. 그 땅은… 누구의 땅일까요.']
    ]); });
    s.player.gold += gold;
    var tr = fame('tr', K().fame.tobacco);
    var got = R.addItem ? R.addItem('virginia_leaf') : false;
    log('에스파냐의 담배 씨앗을 제임스타운의 존 롤프에게 전했다. 첫 수확의 몫을 받았다. (금화 +' + num(gold) + ' · 교역 명성 +' + tr + ')');
    UI.toast(got !== false ? '롤프의 첫 담배 — 금화 +' + num(gold) + ' · 기념품 「버지니아 담배 첫 잎」' : '롤프의 첫 담배 — 금화 +' + num(gold) + ' (소지품이 가득 차 잎은 받지 못했다)', 'leaf', 6000);
    refresh();
  }

  // ================================================================ 소식 (함께한 사람만)
  JT.daily = function () {
    var b = st(), out = []; if (!b || !b.met) return out;
    var t = today(), told = b.told, poca = !pocaAboard();
    function news(key, ok, icon, text) { if (!told[key] && t >= NEWS_AT[key] && ok) { told[key] = 1; out.push({ icon: icon, history: true, text: text }); } }
    news('sail', true, 'ship', '【세 척의 출항】 수전 콘스턴트호·갓스피드호·디스커버리호가 백여 명을 싣고 런던을 떠났다. 뉴포트 선장이 이끄는 버지니아 회사의 첫 선단이다.' + (b.supply === 'sold' ? ' 짐칸에는 제독이 넘긴 소금 고기와 쇠가 실렸다.' : ''));
    news('land', true, 'flag', '【제임스타운】 버지니아 회사의 사람들이 제임스 강의 섬에 내려 요새를 짓기 시작했다. 왕의 이름을 따 「제임스타운」이라 부른다. 바다에서 잘 보이지 않고 배를 대기 좋은 곳이지만, 늪지라 물이 나쁘다.');
    news('captive', true, 'scroll', '【포로가 된 스미스】 옥수수를 구하러 강을 거슬러 오르던 존 스미스가 포와탄 사람들에게 붙잡혀 워로워코모코의 대추장 앞으로 끌려갔다가, 몇 주 뒤 풀려나 돌아왔다.' + (poca ? ' 훗날 그는 대추장의 어린 딸 포카혼타스가 제 머리를 감싸 살려 주었다고 적었다. 그 이야기가 참인지는 오늘날에도 다툼이 있다.' : ''));
    news('fire', true, 'skull', '【요새의 불】 제임스타운 요새에 불이 나 오두막과 창고, 돛천을 걸친 교회까지 타 버렸다. 한겨울이다.');
    news('president', true, 'scroll', '【일하지 않는 자는 먹지도 말라】 존 스미스가 식민지의 의장이 되어 규칙을 세웠다. 「일하지 않는 자는 먹지도 말라.」 신사들도 도끼를 들었다.' + (b.ore === 'saw' ? ' 바보의 금을 캐던 신사 에드워드도 이제 옥수수밭에 있다.' : b.ore === 'fooled' ? ' 런던으로 보낸 「금 흙」은 시금사들의 웃음거리가 되었다고 한다.' : ''));
    news('venture', true, 'ship', '【시 벤처호의 난파】 오백 명을 싣고 버지니아로 가던 보급 선단이 큰 폭풍을 만났다. 기함 시 벤처호는 버뮤다의 암초에 걸렸다. 총독 대리 게이츠와 서머스 제독, 존 롤프가 타고 있었다.');
    news('smithLeft', true, 'ship', '【스미스의 귀국】 배 위에서 화약 주머니가 터져 크게 다친 존 스미스가 잉글랜드로 돌아갔다. 그가 떠나자 포와탄 사람들과의 거래도 끊겼다.');
    news('starving', b.starve !== 'fed', 'skull', '【굶주림의 시간】 제임스타운에 끔찍한 겨울이 왔다. 요새 밖으로 나갈 수 없게 된 사람들이 말과 개와 쥐를 먹고, 가죽까지 삶아 먹었다. 가을에 오백 명 가까이였던 사람들이 봄에는 예순 남짓 남았다.');
    news('gates', true, 'ship', b.berm === 'landed'
      ? '【게이츠의 결정】 제독이 태워 온 게이츠 일행이 굶주린 제임스타운을 보고 끝내 식민지를 버리고 잉글랜드로 돌아가기로 했다.'
      : '【버뮤다에서 온 배】 게이츠와 서머스가 버뮤다에서 지은 작은 배 딜리버런스호와 페이션스호를 타고 제임스타운에 닿았다.' + (b.berm === 'timber' ? ' 제독이 내준 목재가 그 배의 판자가 되었다.' : '') + ' 살아남은 이들을 본 게이츠는 식민지를 버리고 돌아가기로 했다.');
    news('turned', true, 'flag', '【돌아선 배】 제임스타운을 버리고 강을 내려가던 배들이 강어귀에서 새 총독 델라웨어 경의 선단과 마주쳤다. 사람과 식량을 가득 실은 배들이었다. 떠나던 사람들은 뱃머리를 돌려 제임스타운으로 돌아갔다.' + (b.starve === 'fed' ? ' 제독이 나눈 빵으로 겨울을 넘긴 몇 사람도 그 배에 있었다.' : ''));
    news('rolfe', true, 'leaf', '【롤프의 담배】 존 롤프가 제임스타운에서 서인도의 단 담배를 기르기 시작했다.' + (b.tob === 'done' || b.tob === 'seed' ? ' 씨앗이 어디서 왔는지는 롤프와 어느 선장만 안다.' : ' 씨앗을 어디서 구했는지는 아무도 말하지 않는다.'));
    news('capture', poca, 'scroll', '【볼모가 된 포카혼타스】 잉글랜드의 새뮤얼 아걸 선장이 포와탄의 딸 포카혼타스를 꾀어 배에 태우고 볼모로 잡았다. 잡혀간 잉글랜드 사람들과 총을 돌려받기 위해서였다.');
    news('wed', poca, 'heart', '【포카혼타스와 롤프】 세례를 받고 「레베카」라는 이름을 얻은 포카혼타스가 존 롤프와 혼인했다. 포와탄은 혼례를 받아들였고, 몇 해 동안 강가에 평화가 이어진다. 사람들은 이를 「포카혼타스의 평화」라 부른다.');
    news('cargo', true, 'leaf', '【첫 담배 짐】 버지니아의 담배가 처음으로 배에 실려 런던에 닿았다. 금을 찾지 못한 식민지가 마침내 팔 것을 찾았다. 몇 해 뒤 제임스타운에서는 거리와 장터에까지 담배를 심는다.');
    news('england', poca, 'ship', '【런던의 레베카 롤프】 포카혼타스가 남편 롤프, 어린 아들과 함께 잉글랜드에 왔다. 버지니아 회사는 그녀를 「개화된 원주민」으로 내세워 투자자를 모은다. 그녀는 런던에서 오래전 죽은 줄 알았던 존 스미스를 다시 만났다.');
    news('gravesend', poca, 'heart', '【그레이브젠드】 고향으로 돌아가는 배에 오른 포카혼타스가 템스 강 하구의 그레이브젠드에서 병으로 세상을 떠났다. 스물한두 살이었다.');
    news('powhatan', true, 'scroll', chiefAboard()
      ? '【포와탄 연맹】 강가의 서른 부족은 이제 오페찬카누가 이끈다.'
      : '【대추장의 죽음】 포와탄 연맹의 대추장 와훈세나카우가 세상을 떠났다. 이제 그의 아우 오페찬카누가 연맹을 이끈다.' + (b.corn === 'done' ? ' 「사랑으로 얻을 것을 왜 힘으로 빼앗으려 하오」 — 제독이 들었던 그 말을 기억하는 이는 많지 않다.' : ''));
    news('assembly', true, 'scroll', '【첫 의회】 제임스타운의 교회에서 버지니아의 첫 의회가 열렸다. 총독과 함께 정착지마다 뽑힌 대표들이 법을 의논한다. 잉글랜드 사람들이 바다 건너에 세운 첫 대의 의회다.');
    news('africans', true, 'scroll', '【스무 남짓한 아프리카 사람들】 8월 말, 잉글랜드 사략선 화이트 라이언호가 제임스 강 어귀 포인트 컴퍼트에 닿아 「스무 남짓한」 아프리카 사람들을 식량과 맞바꿨다. 앙골라의 은동고에서 붙잡혀 포르투갈 노예선에 실렸다가 바다에서 빼앗긴 사람들이다. 잉글랜드의 북아메리카 식민지에 끌려온 첫 아프리카 사람들로 기록된다.');
    news('uprising', true, 'sword', '【1622년의 봉기】 오페찬카누가 이끄는 포와탄 사람들이 강가의 정착지들을 한날 한꺼번에 덮쳤다. 잉글랜드 사람 삼백사십여 명이 죽었다. 세례를 받은 포와탄 소년 하나가 미리 귀띔해 준 덕에 제임스타운은 문을 닫고 버텼다고 전한다. 그 뒤 이어진 보복은 더 길고 잔인했다.');
    news('royal', true, 'crown', '【왕의 식민지】 제임스 왕이 버지니아 회사의 특허장을 거두었다. 버지니아는 이제 왕이 직접 다스리는 식민지다.');
    news('bacon', true, 'skull', '【베이컨의 반란】 원주민과의 싸움과 총독의 정치에 불만을 품은 너새니얼 베이컨의 무리가 제임스타운을 불태웠다. 교회의 벽돌 탑만 남았다.');
    news('williamsburg', true, 'flag', '【윌리엄스버그】 버지니아의 의사당이 제임스타운에서 내륙의 미들 플랜테이션으로 옮겨 가고, 새 도시는 윌리엄스버그라 불린다. 늪지의 요새는 차츰 비어 간다.');
    return out;
  };

  // ================================================================ 도시에 들어설 때 · 수첩
  JT.pending = function () { var s = S(); if (!s || cityNow() == null) return false; return supplyOpen() || cornAskOpen() || weroOpen() || landOpen() || starveOpen() || tobAskOpen() || seedOpen() || plantOpen(); };
  JT.check = async function () {
    if (JT._busy) return false; JT._busy = true;
    try {
      if (supplyOpen()) await supply();
      if (landOpen()) await landed();
      if (starveOpen()) await starve();
      if (cornAskOpen()) await cornAsk();
      if (weroOpen()) await wero();
      if (tobAskOpen()) await tobAsk();
      if (seedOpen()) await seed();
      if (plantOpen()) await plant();
    } catch (e) { console.error(e); }
    JT._busy = false;
    return true;
  };
  JT.html = function () {
    var s = S(), b = s && s.jt; if (!b || !b.met) return '';
    var li = [], t = today(), k = K();
    if (b.corn === 'ask' && t <= k.corn.until) li.push('워로워코모코에서 옥수수를 — 구리 ' + k.corn.copper + '통 또는 유리 ' + k.corn.glass + '통 (스미스의 부탁)');
    if (b.berm === 'carry') li.push('시 벤처호 사람들을 제임스타운으로');
    if (b.tob === 'ask' && t <= k.tobacco.until) li.push('에스파냐 카리브 항구에서 단 담배 씨앗을 (금화 ' + num(k.tobacco.seed) + ' · 롤프의 부탁)');
    if (b.tob === 'seed' && t <= k.tobacco.until) li.push('담배 씨앗을 제임스타운의 롤프에게 — ' + Math.floor(k.tobacco.until / 10000) + '년 말까지');
    if (!li.length) return '';
    return '<div class="sep"></div><h4 style="margin:0 0 8px">제임스타운</h4><ul>' + li.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul>';
  };
  if (G.Court && G.Court.taskHtml && !G.Court._jtHtml) { G.Court._jtHtml = true; var th = G.Court.taskHtml; G.Court.taskHtml = function () { return th.apply(this, arguments) + JT.html(); }; }
  (function hookDaily() {
    var W = G.World; if (!W || W._jamestown) return;
    W._jamestown = true;
    var od = W.daily;
    W.daily = function () { var out = od.apply(this, arguments) || []; try { out = out.concat(JT.daily()); } catch (e) { console.error(e); } return out; };
  })();
  JT.hooked = true;
  JT._t = { supply: supply, cornAsk: cornAsk, wero: wero, bermuda: bermuda, landed: landed, starve: starve, tobAsk: tobAsk, seed: seed, plant: plant };
})(window.G = window.G || {});
