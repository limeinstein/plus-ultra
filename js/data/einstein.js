/* 라임 칵테일과 바이올린 — 아인슈타인의 문 (사건: js/systems/einstein.js · G.Einstein) 2026-12-11 사용자 요청
   아이비리그 여덟 대학(js/data/amer1630.js의 신기루 발견물)을 모두 찾으면, 항구 도시 거리의 항구 건물 곁에 문 하나만 서 있는 「건물」이 생긴다.
   문을 열면 아인슈타인이 라임 칵테일을 마시며 기다리고 있다. 대사의 큰 줄기는 사용자가 정한 글 그대로다.
   ■ 사람 (G.HIST_FIG): einstein — 기존 알베르트 아인슈타인 얼굴과 무릎상.
   ■ 소지품: einstein_violin 아인슈타인의 바이올린 — 악기, 매력 +10 (statBonus), 팔 수 없다.
   ■ 그림: 문 images/exteriors/einstein.webp (Codex가 그린 흰 문 — 사용자가 2026-12-11 건넴).
          방 안은 흰 책과 라임 칵테일이 있는 순백의 서재.
   ■ 조정값: G.BALANCE.einstein */
(function (G) {
  'use strict';
  var F = G.HIST_FIG = G.HIST_FIG || {};
  if (!F.einstein) F.einstein = { id: 'einstein', name: '아인슈타인', full: '알베르트 아인슈타인', title: '문 너머의 물리학자', st: 'ne', role: 'scholar', g: 'm', born: 1879,
    face: 'portraits/history/albert_einstein',
    look: '사방으로 뻗친 흰 머리와 덥수룩한 흰 콧수염, 장난기 어린 눈, 상아색 튜닉과 금실로 수놓은 청록색 망토. 안락의자 곁에 바이올린을 두고 라임을 얹은 푸른 잔을 든다.' };

  function addItem(it) { if (G.ITEMS && G.ITEM && !G.ITEM[it.id]) { G.ITEMS.push(it); G.ITEM[it.id] = it; } }
  addItem({ id: 'einstein_violin', name: '아인슈타인의 바이올린', kind: 'instrument', price: 0, gv: 40, reg: [], rare: true, noSell: true,
    shape: 'violin', strings: 4, statBonus: { k: 'cha', v: 10 },
    desc: '문 너머의 방에서 아인슈타인이 건넨 바이올린. 그는 이 악기를 「리나」라고 불렀다. 생각이 막힐 때마다 켰다는 줄에는 송진 가루가 하얗게 앉아 있다. 팔 수 없다.' });

})(window.G = window.G || {});
