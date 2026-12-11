/* 태양의 술 장식 — 제독이 이끄는 잉카의 운명 (G.IncaSun, js/systems/incasun.js) 2026-12-11 사용자 요청
   쿠라 오클로는 쿠스코에서 손잡는 코야, 루미냐위는 카하마르카 승리 뒤 영입할 수 있는 장군이다.
   - 쿠라 오클로 (h_curaocllo, 여): 쿠스코의 결전(2장) 뒤에 — 얼굴은 이미 있는 portraits/history/curaocllo(+_half)를 쓴다.
   - 루미냐위 (h_rumi, 남): 카하마르카에서 피사로를 물리친 뒤(3장) — 얼굴 portraits/mates/h_rumi (없으면 안데스 군인 얼굴을 코드로 그림).
     초상과 장면 원화 제작 기록: art_sources/incasun-20261211/README.md */
(function (G) {
  'use strict';
  var F = G.HIST_FIG = G.HIST_FIG || {};
  var L = {
    huascar: { name: '와스카르', title: '사파 잉카 · 쿠스코의 열두째 잉카', st: 'an', role: 'king', born: 1503, look: '20대 후반, 창백하고 날카로운 얼굴, 이마에 붉은 술 장식(마스카파이차), 금실 운쿠, 의심 많은 눈' },
    rumi: { name: '루미냐위', title: '「돌의 눈」 · 아타우알파의 장군', st: 'an', role: 'soldier', mate: 'h_rumi', born: 1490, look: '40대, 한쪽 눈이 흐린 단단한 얼굴, 긴 검은 머리에 묶은 깃털, 한 어깨에 두른 짙은 갈색 망토, 청록색 귀걸이와 별 모양 청동 곤봉' },
    quizquiz: { name: '키스키스', title: '아타우알파의 장군', st: 'an', role: 'soldier', born: 1485, look: '40대 후반, 거친 얼굴, 깃털 투구, 누비 갑옷, 긴 창' }
  };
  Object.keys(L).forEach(function (id) { if (!F[id]) { L[id].id = id; F[id] = L[id]; } });

  // ── 동료 (사건 인물 — 술집에는 나오지 않는다. 베테랑 특기·능력치 보정은 js/systems/eventmates.js가 읽을 때 더한다)
  var MATES = [
    { id: 'h_curaocllo', name: '쿠라 오클로', g: 'f', style: 'an', role: 'soldier', tone: 'plain', age: 'young',
      st: [72, 70, 76, 86], sk: { shoot: 2, sword: 1, speech: 2, survey: 1 }, lg: { 11: 3 }, fame: 800, wage: 110, y: [1527, 1575], reg: [10],
      face: 'portraits/history/curaocllo', noWander: '잉카 왕실의 코야', native: true, eventOnly: true,
      desc: '와이나 카팍의 딸, 잉카 왕실의 코야. 두 갈래로 땋은 검은 머리에 돌팔매를 허리에 감고 다닌다. 형제들의 싸움 속에서 왕실 여인들을 지키려 맨 앞에 섰던 사람. 쿠스코의 성벽에서 제독과 함께 싸웠다.' },
    { id: 'h_rumi', name: '루미냐위', g: 'm', style: 'an', role: 'soldier', tone: 'plain', age: 'adult',
      st: [86, 66, 90, 60], sk: { sword: 3, ops: 2, survey: 1, shoot: 1 }, lg: { 11: 3 }, fame: 900, wage: 130, y: [1527, 1575], reg: [10],
      native: true, eventOnly: true,
      desc: '「돌의 눈」이라 불리는 아타우알파의 장군. 한쪽 눈에 흰 막이 끼었지만 산길의 돌 하나도 놓치지 않는다. 툼베스에서 처음 칼을 맞대고, 카하마르카에서 함께 피사로를 몰아낸 뒤 바다 너머를 보겠다며 따라나섰다.' }
  ];
  if (G.MATES && G.MATE) MATES.forEach(function (m) { if (!G.MATE[m.id]) { G.MATES.push(m); G.MATE[m.id] = m; } });
  if (G.BIOS) {
    if (!G.BIOS['쿠라 오클로']) G.BIOS['쿠라 오클로'] = '잉카 황제 와이나 카팍의 딸이자 망코 잉카의 누이·왕비(코야). 1536년 망코의 반란 때 함께 싸웠고, 1539년 에스파냐 사람들에게 붙잡혀 처형되었다.';
    if (!G.BIOS['루미냐위']) G.BIOS['루미냐위'] = '아타우알파의 장군. 1533년 아타우알파가 처형된 뒤 키토에서 에스파냐에 맞서 싸우다 1535년 붙잡혀 처형되었다. 그가 산속에 잉카의 황금을 숨겼다는 전설이 지금도 전한다(얀가나테스의 보물).';
  }
  G.INCASUN_FIGS = Object.keys(L);
})(window.G = window.G || {});
