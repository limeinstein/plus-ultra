/* 츠빙글리의 종교 개혁 — 소시지와 우유 수프 (사건은 js/systems/zwingli.js · G.Zwingli). 2026-12-10 사용자 요청
   · 무대: 베른(도시 55 — 츠빙글리의 후원자 자리 ch_zwingli가 있는 곳). 취리히는 지도에 없어서, 이야기 속에서 「베른에서 이틀 길」로 오간다.
   · 울리히 츠빙글리 — 대화 얼굴은 이미 있는 후원자 그림(portraits/sponsors/ch_zwingli)
   · 베르히톨트 할러(베른 대성당 설교자) · 크리스토프 프로샤우어(취리히 인쇄업자) · 안나 라인하르트(츠빙글리의 아내) ·
     요한 파버(콘스탄츠 주교 총대리) · 니클라우스 마누엘(베른의 화가·시인·의원) · 하인리히 불링거(뒤를 이은 이) — 실제 인물
   · 추크의 목동 요스트 — 지어낸 인물 (다섯 주 병사)
   그림(없으면 건너뜀): images/legend-events/zw_*.webp */
(function (G) {
  'use strict';
  G.BALANCE = G.BALANCE || {};
  G.BALANCE.zwingli = G.BALANCE.zwingli || {
    city: 55,                       // 베른
    from: 15190101,                 // 츠빙글리가 취리히 그로스뮌스터의 민중 사제가 된 해
    to: 15311010,                   // 카펠 전투 전날 — 이날이 지나면 사건이 닫힌다
    // ① 사순절의 소시지 — 1522년 사순절 첫 주일(3월 9일) 전까지
    sausageTo: 15220308, beef: 10,
    // ② 베른 시청의 논쟁 — 소시지 사건 뒤부터 베른 논쟁(1528.1.26)까지 · 인쇄할 종이를 만들 린네르
    debateFrom: 15220309, debateTo: 15280126, linen: 15, wrongMax: 2,
    // ③ 카펠의 우유 수프 — 첫 카펠 전쟁의 평화(1529.6.26)까지
    soupFrom: 15290101, soupTo: 15290625, dairy: 10, wheat: 10,
    // ④ 식량 봉쇄와 카펠 전투 — 봉쇄(1531.5.15)부터 전투 전날까지
    warFrom: 15310515, grain: 20, foes: 50,
    fame: { sausage: 100, debate: 200, soup: 250, grain: 150, kappel: 300 },
    trust: { sausage: 10, debate: 15, soup: 5, kappel: 20 }
  };
  var F = G.HIST_FIG = G.HIST_FIG || {};
  var L = {
    zw_zwingli: { name: '울리히 츠빙글리', title: '취리히 그로스뮌스터의 민중 사제', st: 'ne', role: 'priest', face: 'portraits/sponsors/ch_zwingli', born: 1484,
      look: '30대 후반, 둥글고 단단한 얼굴에 짧은 턱수염, 검은 사제 모자와 검은 겉옷, 손에 그리스어 신약 성서, 산골 사람다운 굵은 손' },
    zw_haller: { name: '베르히톨트 할러', title: '베른 대성당 설교자', st: 'ne', role: 'priest', born: 1492,
      look: '30대, 마른 몸에 조용한 눈, 검은 설교자 옷, 겁 많아 보이지만 말할 때는 또렷함' },
    zw_froschauer: { name: '크리스토프 프로샤우어', title: '취리히의 인쇄업자', st: 'ne', role: 'merchant', born: 1490,
      look: '30대, 잉크 묻은 앞치마와 걷어붙인 소매, 굵은 팔, 웃음 많은 얼굴, 귀에 꽂은 깃펜' },
    zw_anna: { name: '안나 라인하르트', title: '츠빙글리의 아내 (옛 귀족의 미망인)', st: 'ne', role: 'noble', g: 'f', born: 1484,
      look: '30대 후반 성인 여성, 차분하고 단정한 얼굴, 흰 머릿수건과 짙은 남색 옷, 곧은 눈빛' },
    zw_faber: { name: '요한 파버', title: '콘스탄츠 주교 총대리', st: 'ne', role: 'priest', born: 1478,
      look: '40대, 매끈하게 면도한 얼굴, 붉은 띠를 두른 검은 성직자 옷, 두꺼운 교회법 책을 낀 팔, 날카로운 말투' },
    zw_manuel: { name: '니클라우스 마누엘', title: '베른의 화가·시인·의원', st: 'ne', role: 'noble', born: 1484,
      look: '40대, 깃털 꽂은 넓은 모자, 화려한 슬래시 소매(용병 옷), 허리에 칼과 붓 주머니, 장난기 있는 눈' },
    zw_bullinger: { name: '하인리히 불링거', title: '젊은 설교자', st: 'ne', role: 'priest', born: 1504,
      look: '20대 후반, 갸름한 얼굴과 짧은 수염, 검은 설교자 옷, 공책을 꼭 쥔 손' },
    zw_jost: { name: '추크의 목동 요스트', title: '다섯 주의 병사', st: 'ne', role: 'soldier', fiction: true,
      look: '30대, 볕에 탄 얼굴, 투박한 미늘창, 허리에 나무 숟가락, 무릎까지 오는 가죽 각반' }
  };
  Object.keys(L).forEach(function (id) { if (!F[id]) { L[id].id = id; F[id] = L[id]; } });

  if (G.ITEMS && G.ITEM) {
    [
      { id: 'kappel_bowl', name: '카펠의 수프 그릇', kind: 'keepsake', price: 0, gv: 30, reg: [],
        desc: '1529년 여름, 카펠의 경계에서 두 편 병사가 함께 떠먹은 우유 수프 그릇. 다섯 주는 우유를, 취리히와 베른은 빵을 내놓았다. 그릇 가장자리에 누군가 칼끝으로 「자기 쪽 빵만 떠먹을 것」이라고 새겨 두었다.' },
      { id: 'zurich_bible', name: '취리히 성서 (프로샤우어 판)', kind: 'keepsake', price: 0, gv: 60, reg: [],
        desc: '1531년 취리히의 프로샤우어가 그림을 넣어 찍은 독일어 성서 한 권. 속표지 안쪽에 굵은 글씨로 「몸은 죽일 수 있어도 영혼은 죽이지 못한다」라고 적혀 있다. 카펠에서 돌아오지 못한 이가 마지막으로 남긴 말이라고 한다.' }
    ].forEach(function (it) { if (!G.ITEM[it.id]) { G.ITEMS.push(it); G.ITEM[it.id] = it; } });
  }
})(window.G = window.G || {});
