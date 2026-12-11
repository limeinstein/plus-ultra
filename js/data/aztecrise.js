/* 하나의 갈대의 해 — 제독이 이끄는 아즈텍 제국의 멸망 (2026-12-11 사용자 요청)
   「대항해시대3의 잉카 제국 멸망 이벤트를 바탕으로 대사와 내용을 살짝 변주한, 플레이어가 주도하는 아즈텍 제국 멸망 이벤트. 남자 동료 후보 한 명 —
    마지막에 모두 살려 달라고 애걸할 때 혼자 당당한 아즈텍 황태자. 금을 채우는 장면에서는 배에 빈 자리가 있으면 금을 가득 채울 수 있다.」
   사건은 js/systems/aztecrise.js. 코르테스가 이끄는 이야기(js/systems/aztec.js)와는 따로다 — 제독이 먼저 끝내면 그 이야기는 열리지 않는다.
   얼굴 그림: images/portraits/history/<id>.webp (384×384) · <id>_half.webp — 주문서 images/legend-events/AZTECRISE_PROMPT.md. 없으면 역할·양식으로 그린 얼굴.
   ※ 익스틀릴소치틀이 트라파로 내쫓겨 공물을 셌다는 것, 치말포포카를 「황태자」로 부른 것은 지어낸 설정이다(아즈텍의 왕위는 대를 물리지 않고 뽑았다). */
(function (G) {
  'use strict';
  var F = G.HIST_FIG = G.HIST_FIG || {};
  var L = {
    ixtlil: { name: '익스틀릴소치틀', title: '텍스코코의 왕자 · 트라파의 공물 수비대장', st: 'az', role: 'noble', born: 1500, look: '스물 안팎, 날카로운 눈과 굳게 다문 입, 독수리 깃 망토와 흑요석 귀마개, 허리에 아콜우아 왕가의 붉은 띠, 손에 마쿠아우이틀' },
    chimalpopoca: { name: '치말포포카', title: '목테수마의 맏아들 · 메시카의 황태자', st: 'az', role: 'noble', mate: 'az_chimal', born: 1499, look: '스물 남짓, 곧은 콧날과 꼿꼿한 목, 이마에 청록 띠, 등에 케찰 깃털, 묶인 손으로도 턱을 든 젊은이' },
    ar_calpixqui: { name: '공물 관리', title: '트라파의 칼피스키', st: 'az', role: 'merchant', born: 1470, look: '50대, 꽃다발 지팡이와 부채, 공물 그림 장부를 낀 팔, 겁먹은 눈' },
    ar_noble: { name: '메시카 귀족', title: '테노치티틀란의 귀족', st: 'az', role: 'noble', born: 1475, look: '40대, 깃털 장식이 흐트러진 머리, 돌바닥에 이마를 댄 채 떨리는 등' },
    ar_noble2: { name: '늙은 귀족', title: '황제의 옛 자문', st: 'az', role: 'priest', born: 1455, look: '60대, 흰 망토, 주름진 손을 모아 비는 모습' }
  };
  Object.keys(L).forEach(function (id) { if (!F[id]) { L[id].id = id; F[id] = L[id]; } });
  G.AZTECRISE_FIGS = Object.keys(L);

  // 조정값
  G.BALANCE = G.BALANCE || {};
  G.BALANCE.aztecRise = {
    from: 15150701,      // 네사우알필리가 죽고(1515) 텍스코코의 왕위가 카카마에게 간 뒤
    meetTo: 15190420,    // 코르테스가 베라크루스에 닿기 전날까지 트라파에서 만난다
    allyTo: 15191107,    // 「하나의 갈대의 해」가 저물기 전 — 코르테스가 호수의 도시에 들어가기 전날
    vaultTo: 15210812,   // 봉한 방은 호수의 도시가 남아 있는 동안
    cool: 30,            // 트라파 싸움에 지거나 물러서면
    retry: 15,           // 둑길 싸움에 지거나 물러서면
    freeAgain: 90,       // 풀어 준 황태자를 트라파에서 다시 만나기까지
    garrison: [0.8, 25, 160],   // 트라파 수비대 = 선원 × 0.8 (25~160)
    causeway: [0.7, 30, 220],   // 남쪽 둑길 (익스틀릴소치틀의 전사들이 북쪽에서 절반을 붙잡아 둔 뒤)
    temple: [0.5, 20, 160],     // 대신전 계단
    fame: 400, noto: 10, loyal: 60
  };

  // 동료 후보 — 혼자 무릎을 꿇지 않은 황태자
  var M = { id: 'az_chimal', name: '치말포포카', short: '치말포포카', g: 'm', style: 'az', role: 'soldier', tone: 'noble', age: 'young',
    face: 'portraits/history/chimalpopoca',
    st: [86, 70, 84, 82], sk: { sword: 3, shoot: 2, ops: 2, speech: 2, hist: 1 }, lg: { 11: 3 },
    desc: '목테수마 2세의 맏아들. 이름은 「연기 나는 방패」. 귀족 자제의 학교 칼메칵에서 독수리 전사의 칼과 사제의 노래를 함께 배웠고, 메시카가 다음 틀라토아니로 길러 온 황태자였다. 호수의 도시가 무너진 날, 돌바닥에 엎드려 목숨을 비는 귀족들 사이에서 혼자 서 있었다. 제독을 주인이라 부르지 않는다 — 「빚을 다 갚을 때까지 곁에 설 뿐이다.」 처음 본 바다 앞에서도 놀란 얼굴을 하지 않으려 애쓴다.' };
  M.eventOnly = true; M.fame = 0; M.y = [1500, 1570]; M.reg = []; M.skBoost = 1;
  M.wage = G.taleWage ? G.taleWage(M) : 0;
  if (G.MATES && G.MATE && !G.MATE[M.id]) { G.MATES.push(M); G.MATE[M.id] = M; }

  // 기념품
  var IT = [
    { id: 'az_omen_mirror', name: '목테수마의 흑요석 거울', kind: 'keepsake', price: 0, gv: 24, reg: [],
      desc: '목테수마 2세가 마지막 날 무릎에 올려 두었던 둥근 흑요석 거울. 들여다보면 제 얼굴보다 검은 물이 먼저 보인다. 황제는 열 해 동안 이 거울 속에서 「바다를 건너오는 사람들」을 보았다고 했다.' },
    { id: 'az_tlapa_tally', name: '트라파의 공물 그림 장부', kind: 'keepsake', price: 0, gv: 12, reg: [],
      desc: '용설란 종이를 병풍처럼 접어 마을마다 바칠 면 망토·카카오 자루·금가루 대롱의 수를 그림으로 적은 장부. 익스틀릴소치틀이 삼 년 동안 세어 온 것이다. 마지막 장에는 숫자 대신 부서진 왕관이 그려져 있다.' }
  ];
  IT.forEach(function (it) { if (G.ITEMS && G.ITEM && !G.ITEM[it.id]) { G.ITEMS.push(it); G.ITEM[it.id] = it; } });

  // 짧은 인물 이야기 (이름을 누르면 G.Bio.show)
  var B = G.BIOS = G.BIOS || {};
  var BIO = {
    '익스틀릴소치틀': '텍스코코의 왕 네사우알필리의 아들. 1515년 아버지가 죽자 목테수마가 그의 형 카카마를 왕으로 세웠고, 그는 이에 맞서 산으로 들어가 따로 세력을 모았다. 역사에서는 뒷날 코르테스와 손을 잡고 테노치티틀란 포위에 아콜우아의 전사와 카누를 보탰다.',
    '치말포포카': '목테수마 2세의 아들. 이름은 「연기 나는 방패」라는 뜻이다. 역사에서는 1520년 「슬픈 밤」에 에스파냐 사람들과 함께 도시를 빠져나가다 둑길에서 목숨을 잃었다고 전한다.'
  };
  Object.keys(BIO).forEach(function (k) { if (!B[k]) B[k] = BIO[k]; });
})(window.G = window.G || {});
