/* 메이플라워호의 항해 — 레이던의 작별 · 사우샘프턴의 두 배 · 대서양 66일 · 케이프 코드의 서약 — 사람·소지품·조정값 (사건: js/systems/mayflower.js)
   2026-12-10 사용자 요청 「메이플라워호 이주 이벤트」.
   이미 있는 메이플라워 사건(js/systems/rovers.js — 런던의 물자 · 플리머스의 첫 겨울 · 왐파노아그 · 추수 잔치)의 「앞」, 배가 바다를 건너는 이주 그 자체를 맡는다.
   브래드퍼드(rv_bradford)·크리스토퍼 마틴(rv_cmartin)은 js/data/rovers.js 의 사람을 그대로 쓴다.
   ■ 사람 (G.HIST_FIG): 존 로빈슨 목사 · 윌리엄 브루스터 장로 · 크리스토퍼 존스 선장 · 토머스 웨스턴 · 로버트 쿠시먼 · 존 카버 · 마일스 스탠디시 · 스티븐 홉킨스 · 존 하울랜드
   ■ 소지품: 브루스터의 짐(mf_brewster — 팔 수 없다) · 레이던의 쇠 나사(mf_screw — 기념품) · 바다에서 태어난 아이의 배냇저고리 한 조각(mf_oceanus) */
(function (G) {
  'use strict';
  var F = G.HIST_FIG = G.HIST_FIG || {};
  function fig(id, o) { if (!F[id]) { o.id = id; F[id] = o; } }
  fig('mf_robinson', { name: '존 로빈슨', title: '레이던 분리파 교회의 목사', st: 'ne', role: 'priest', born: 1576,
    look: '40대 중반, 검은 옷과 흰 칼라, 짧게 다듬은 수염, 부드럽지만 지친 눈 — 끝내 바다를 건너지 못한 목자' });
  fig('mf_brewster', { name: '윌리엄 브루스터', title: '분리파의 장로 · 레이던의 인쇄공', st: 'ne', role: 'priest', born: 1566,
    look: '50대, 흰 수염, 낡은 검은 망토로 얼굴을 반쯤 가린 차림, 잉크 묻은 손가락 — 잉글랜드 대사의 사람들에게 쫓기는 몸' });
  fig('mf_jones', { name: '크리스토퍼 존스', title: '메이플라워호의 선장', st: 'ne', role: 'captain', born: 1570,
    look: '50세, 바닷바람에 그을린 얼굴, 회색 수염, 털모자와 두꺼운 모직 외투, 포도주 장사로 굳은 셈 빠른 눈' });
  fig('mf_weston', { name: '토머스 웨스턴', title: '런던의 상인 모험가 · 이주의 돈줄', st: 'ne', role: 'merchant', born: 1584,
    look: '30대 중반, 깃털 모자와 비단 더블릿, 반지 낀 손, 웃지만 셈하는 입' });
  fig('mf_cushman', { name: '로버트 쿠시먼', title: '레이던 사람들의 대리인', st: 'ne', role: 'merchant', born: 1577,
    look: '40대, 수수한 갈색 옷, 피곤한 얼굴, 품에 계약서 뭉치' });
  fig('mf_carver', { name: '존 카버', title: '메이플라워호 사람들의 지도자 · 첫 총독', st: 'ne', role: 'noble', born: 1584,
    look: '30대 후반, 단정한 검은 옷, 넓은 흰 깃, 차분하고 단단한 얼굴' });
  fig('mf_standish', { name: '마일스 스탠디시', title: '이주민들의 군사 대장', st: 'ne', role: 'soldier', born: 1584,
    look: '30대 중반, 작은 키에 붉은 수염, 가슴받이 갑옷과 긴 칼, 화승총' });
  fig('mf_hopkins', { name: '스티븐 홉킨스', title: '「낯선 이들」 가운데 하나 · 버뮤다 난파를 겪은 사람', st: 'ne', role: 'sailor', born: 1581,
    look: '30대 후반, 거친 얼굴, 짧은 머리, 가죽 조끼, 큰 소리로 말하는 사람' });
  fig('mf_howland', { name: '존 하울랜드', title: '존 카버의 하인', st: 'ne', role: 'sailor', born: 1592,
    look: '20대 후반, 큰 키, 젖은 금발, 소금물에 튼 손' });
  G.MAYFLOWER_FIGS = ['mf_robinson', 'mf_brewster', 'mf_jones', 'mf_weston', 'mf_cushman', 'mf_carver', 'mf_standish', 'mf_hopkins', 'mf_howland'];

  if (G.ITEMS && G.ITEM) {
    var add = function (it) { if (!G.ITEM[it.id]) { G.ITEMS.push(it); G.ITEM[it.id] = it; } };
    add({ id: 'mf_brewster', name: '브루스터 장로의 짐', kind: 'special', price: 0, reg: [], rare: true, noSell: true,
      desc: '레이던의 인쇄공 윌리엄 브루스터와 그의 활자 상자. 잉글랜드 왕의 주교들을 비판하는 책을 찍어 쫓기는 몸이다. 팔 수 없다 — 사우샘프턴에서 일행에게 데려다준다.' });
    add({ id: 'mf_screw', name: '레이던의 쇠 나사', kind: 'keepsake', price: 0, gv: 25, reg: [], rare: true,
      desc: '대서양 한가운데서 갈라진 메이플라워호의 큰 들보를 들어 올린 쇠 나사의 손잡이 하나. 레이던 사람들이 집 짓는 데 쓰려고 가져온 것이었다.' });
    add({ id: 'mf_oceanus', name: '바다에서 태어난 아이의 배냇저고리 한 조각', kind: 'keepsake', price: 0, gv: 20, reg: [], rare: true,
      desc: '대서양 한가운데 메이플라워호 선실에서 태어난 오셔너스 홉킨스의 배냇저고리에서 떼어 준 리넨 조각. 「바다(오셔너스)」라는 이름이 수놓여 있다.' });
  }

  G.BALANCE = G.BALANCE || {};
  G.BALANCE.mayflower = G.BALANCE.mayflower || {
    leiden: { city: 24, from: 16200601, to: 16200731 },          // 레이던·델프스하번 → 게임에서는 암스테르담
    brewsterTo: 16200831,                                         // 사우샘프턴까지 브루스터를 데려다줄 기한
    south: { city: 39, from: 16200801, to: 16200930 },            // 사우샘프턴 — 스피드웰의 물, 웨스턴의 조건
    plymouth: 253, due: 16210228,                                 // 뉴잉글랜드 플리머스 · 호위 기한
    butter: 600,                                                  // 항구 빚을 갚으려고 팔려던 버터를 제값에 사 준다
    jonesPay: 1500,                                               // 존스 선장이 치르는 호위 삯
    timber: 5, herbs: 2,                                          // 들보를 덧댈 목재 · 산모를 돌볼 약재
    sea: { beam: [14, -20], howland: [6, -30], born: [6, -45] },  // [앞 사건에서 지난 날, 이 경도보다 서쪽]
    fame: { leiden: 50, brewster: 80, butter: 60, beam: 80, howland: 60, born: 60, compact: 200, ex: 120 }
  };
})(window.G = window.G || {});
