/* 회오리바람이 실어 온 소녀 — 도로시 (만나는 일은 js/systems/dorothy.js). 2026-12-11 사용자 요청
   · 빨간 구두: 아메리카 시장(지역 10)에서 판다. 작은 발에 맞는 아이 신이다.
     게르다가 두고 간 「게르다의 빨간 구두」(js/data/snowqueen.js redshoes)도 같은 열쇠가 된다.
   · 도로시의 분홍 햇빛 모자: 도로시가 집으로 돌아가며 남긴 기념품 (시장에서 팔지 않음).
   · 바탕: L. 프랭크 바움 『오즈의 놀라운 마법사』(1900, 공유 저작물). 책에서 구두는 은 구두였고, 돌아오는 하늘길에서 벗겨져 사막에 떨어졌다.
     1939년 영화의 소품(반짝이 박힌 구두 등)과 영화 대사는 쓰지 않는다.
   조정값: G.BALANCE.dorothy */
(function (G) {
  'use strict';
  G.BALANCE = G.BALANCE || {};
  G.BALANCE.dorothy = G.BALANCE.dorothy || {
    disc: 'monumentrocks',   // 이 발견물을 내가 찾았어야 한다
    radius: 1.0,             // 발견물에서 이만큼(도) 안에서 야영하면
    coolDays: 30,            // 구두를 건네지 않으면 이만큼 지나 다시 (회오리바람이 다시 분다)
    fame: 12                 // 도로시를 집에 보내면 명성(탐험)
  };
  var ADD = [
    { id: 'redshoes_am', name: '빨간 구두', kind: 'gift', price: 900, gv: 8, reg: [10],
      desc: '누에바 에스파냐의 구두장이가 붉게 물들인 염소 가죽으로 지은 아이 구두. 어른 발에는 들어가지 않는다. 서쪽 풀바다의 하얀 돌기둥 근처에서 맨발의 아이 발자국을 보았다는 사냥꾼 이야기가 있다.' },
    { id: 'dorothy_bonnet', name: '도로시의 분홍 햇빛 모자', kind: 'special', price: 0, reg: [], rare: true,
      desc: '회오리바람을 타고 온 소녀가 집으로 돌아가며 떨어뜨린 분홍 천 모자. 챙이 넓어 평원의 햇빛을 가린다. 안쪽에 서툰 바느질로 「캔자스」라고 적혀 있다.' }
  ];
  if (G.ITEMS && G.ITEM) ADD.forEach(function (it) { if (!G.ITEM[it.id]) { G.ITEMS.push(it); G.ITEM[it.id] = it; } });
  /** 도로시의 발에 맞을 빨간 구두 (산 것 · 게르다의 것) */
  G.DOROTHY_SHOES = ['redshoes_am', 'redshoes'];
})(window.G = window.G || {});
