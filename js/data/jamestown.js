/* 제임스타운 이주 — 늪지의 요새 (사건은 js/systems/jamestown.js · G.Jamestown). 2026-12-10 사용자 요청 「제임스타운 이주 이벤트」
   메이플라워(js/systems/rovers.js)처럼 「물품 조달」과 「원주민과의 만남」으로 짠다. 여기에 버뮤다의 난파 · 굶주림의 시간 · 롤프의 담배 씨앗을 더했다.
   · 크리스토퍼 뉴포트 · 존 스미스 · 와훈세나카우(포와탄) · 오페찬카누 · 토머스 게이츠 · 조지 서머스 · 윌리엄 스트레이치 · 존 롤프 — 실제 인물
   · 신사 에드워드 — 지어낸 인물 (「금을 캐러 온 신사들」을 한 사람으로)
   · 포와탄의 딸 포카혼타스는 이 사건에 나오지 않는다 — 동료 사건(js/systems/pocahontas.js)이 따로 있고, 1607년의 그녀는 어린아이였다. 소식에서만 이름이 나온다.
   그림 주문서: images/legend-events/JAMESTOWN_PROMPT.md (그림이 없으면 장면 그림은 건너뛰고 얼굴은 코드 그림) */
(function (G) {
  'use strict';
  G.BALANCE = G.BALANCE || {};
  G.BALANCE.jamestown = G.BALANCE.jamestown || {
    london: 38, town: 250, wero: 236,                     // 런던 · 제임스타운 · 워로워코모코(포와탄의 마을)
    supply: { from: 16061001, to: 16061219, goods: { beef: 15, iron: 10 }, k: 1.5 },   // ① 세 척에 실을 소금 고기와 연장 쇠 — 값의 1.5배
    corn: { from: 16070615, to: 16080630, until: 16091004, copper: 5, glass: 5 },     // ② 첫 여름의 배고픔 → ③ 워로워코모코에서 구리나 유리구슬로 옥수수를 (스미스가 떠나기 전까지)
    bermuda: { from: 16090728, to: 16100509, box: [-65.2, -64.4, 32.0, 32.7], timber: 10 },   // ④ 버뮤다 — 시 벤처호의 난파 (바다)
    starve: { from: 16091101, to: 16100609, food: 30 },   // ⑤ 굶주림의 시간 — 식량 30일분
    tobacco: { from: 16120101, to: 16141231, until: 16151231, seed: 800, gold: 3000 },   // ⑥ 롤프의 담배 씨앗 — 에스파냐 카리브 항구에서 금화 800, 심으면 첫 수확의 몫
    fame: { supply: 30, corn: 60, ore: 20, bermuda: 80, landed: 60, starve: 150, tobacco: 60 },   // 오르기 전 값 (갈래 배수가 곱해진다)
    caribbean: [-90, -55, 5, 25]                          // 에스파냐 카리브 [서경, 동경, 남위, 북위] — 그때 카스티야·에스파냐 왕의 항구일 때
  };
  var F = G.HIST_FIG = G.HIST_FIG || {};
  var L = {
    jt_newport: { name: '크리스토퍼 뉴포트', title: '버지니아 회사 선단장 · 외팔이 사략선장', st: 'ne', role: 'captain', g: 'm', born: 1561,
      look: '40대, 햇볕에 그은 얼굴과 짧은 회색 수염, 오른팔 소매가 비어 있다(에스파냐와 싸우다 잃음), 바다 외투에 모자' },
    jt_smith: { face: 'portraits/sponsors/governors/smith', name: '존 스미스', title: '군인 · 탐험가 · 제임스타운의 의장', st: 'ne', role: 'soldier', g: 'm', born: 1580,
      look: '20대 후반, 텁수룩한 갈색 수염, 흉터 진 얼굴, 가죽 조끼와 가슴받이, 허리에 칼과 측량 수첩, 고집 센 눈' },
    jt_gent: { name: '신사 에드워드', title: '금을 캐러 온 신사', st: 'ne', role: 'merchant', g: 'm', fiction: true,
      look: '30대, 레이스 깃과 비단 조끼(이제는 진흙투성이), 부드러운 손에 반짝이는 흙 한 줌, 들뜬 눈' },
    jt_powhatan: { face: 'portraits/mates/h_powhatan', name: '와훈세나카우', full: '와훈세나카우 (포와탄)', title: '포와탄 연맹의 대추장', st: 'an', role: 'king', g: 'm', born: 1547,
      look: '60세, 큰 키와 다부진 몸, 희끗한 머리, 너구리 털가죽 망토와 진주·조개 구슬 목걸이, 나무 단상 위에 앉은 위엄' },
    jt_opech: { face: 'portraits/mates/h_opechancanough', name: '오페찬카누', title: '포와탄의 아우 · 파문키의 추장', st: 'an', role: 'soldier', g: 'm', born: 1554,
      look: '50대, 날카로운 얼굴, 한쪽 머리를 밀고 묶은 머리, 어깨의 매 깃털, 손에 활, 말수 적은 눈' },
    jt_gates: { name: '토머스 게이츠', title: '버지니아 총독 대리', st: 'ne', role: 'official', g: 'm', born: 1585,
      look: '40대, 군인 같은 곧은 자세, 짧은 턱수염, 바닷물에 바랜 가죽 외투, 손에 접은 특허장' },
    jt_somers: { name: '조지 서머스', title: '시 벤처호의 제독', st: 'ne', role: 'captain', g: 'm', born: 1554,
      look: '50대, 굵은 회색 수염, 둥근 얼굴, 소매 걷은 셔츠에 목수 망치, 쾌활한 뱃사람' },
    jt_strachey: { name: '윌리엄 스트레이치', title: '시 벤처호의 서기 · 글쟁이', st: 'ne', role: 'official', g: 'm', born: 1572,
      look: '30대 후반, 가는 얼굴과 뾰족한 수염, 잉크 묻은 손가락, 젖은 종이 묶음을 품에' },
    jt_rolfe: { name: '존 롤프', title: '정착민 · 담배 심는 사람', st: 'ne', role: 'merchant', g: 'm', born: 1585,
      look: '20대 후반, 조용하고 진지한 얼굴, 수수한 갈색 옷, 손에 흙 묻은 씨앗 주머니' },
    jt_smuggler: { name: '밀수꾼 디에고', title: '선창의 밀수꾼', st: 'ib', role: 'captain', g: 'm', fiction: true,
      look: '40대, 금니, 챙 넓은 모자, 소매 속에 감춘 작은 가죽 주머니' }
  };
  Object.keys(L).forEach(function (id) { if (!F[id]) { L[id].id = id; F[id] = L[id]; } });

  function addItem(it) { if (G.ITEMS && G.ITEM && !G.ITEM[it.id]) { G.ITEMS.push(it); G.ITEM[it.id] = it; } }
  addItem({ id: 'strachey_letter', name: '스트레이치의 편지 사본', kind: 'keepsake', price: 0, gv: 30, reg: [],
    desc: '버뮤다에 난파한 시 벤처호의 서기 윌리엄 스트레이치가 쓴 긴 편지의 사본. 바다를 뒤집은 폭풍, 「악마의 섬」이라 불리던 무인도의 거북과 돼지, 그 섬에서 지은 두 척의 배 이야기가 적혀 있다. 런던의 어느 극작가가 이 편지를 읽었다는 소문이 있다.' });
  addItem({ id: 'virginia_leaf', name: '버지니아 담배 첫 잎', kind: 'keepsake', price: 0, gv: 25, reg: [],
    desc: '존 롤프가 제임스타운에서 처음 거둔 단 담배 잎 한 묶음. 제독이 에스파냐 카리브 항구에서 몰래 사 온 씨앗에서 났다. 묶은 끈에 「바다 건너 온 씨앗에게 — J. R.」라는 쪽지가 매여 있다.' });
})(window.G = window.G || {});
