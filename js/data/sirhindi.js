/* 신비주의의 두 길 — 이븐 아라비와 시르힌디 (1518~1624)에 나오는 사람들 — G.HIST_FIG 에 덧붙인다. 사건은 js/systems/sirhindi.js. 2026-12-10 사용자 요청
   얼굴 그림: images/portraits/history/<id>.webp (448×448) · <id>_half.webp (1024×1536 투명 무릎상) — images/legend-events/SIRHINDI_PROMPT.md
   그림이 없으면 역할(role)·양식(st: in 인도, is 이슬람·오스만)으로 그린 얼굴. 다마스쿠스의 데르비시는 지어낸 사람이다. */
(function (G) {
  'use strict';
  var F = G.HIST_FIG = G.HIST_FIG || {};
  var L = {
    sirhindi: { name: '아흐마드 시르힌디', full: '셰이흐 아흐마드 알 파루키 알 시르힌디', title: '시르힌드의 셰이흐 · 「둘째 천 년의 갱신자」', st: 'in', role: 'scholar', born: 1564,
      look: '40대, 마르고 곧은 몸, 가지런히 기른 검은 수염에 흰 가닥, 흰 무명 터번과 흰 겉옷, 깊고 조용한 눈, 손에 편지 묶음과 갈대 붓' },
    baqibillah: { name: '흐와자 바키 빌라', full: '흐와자 무함마드 바키 빌라', title: '델리의 낙슈반디 스승 · 카불 출신', st: 'in', role: 'priest', born: 1563,
      look: '30대 후반, 야윈 얼굴과 짧은 수염, 낡은 갈색 털옷 위에 흰 터번, 무릎 위에 손을 얹고 눈을 반쯤 감은 고요한 모습' },
    masum: { name: '무함마드 마숨', full: '흐와자 무함마드 마숨', title: '시르힌디의 셋째 아들', st: 'in', role: 'scholar', born: 1599,
      look: '스무 살 남짓, 앳된 얼굴에 옅은 수염, 흰 터번, 먹물 묻은 손가락으로 종이 꾸러미를 꼭 안은 모습' },
    shamdervish: { name: '살리히야의 데르비시', title: '이븐 아라비 무덤의 무덤지기', st: 'is', role: 'keeper', born: 1500,
      look: '60대, 햇볕에 그을린 주름진 얼굴, 길고 흰 수염, 기운 털옷과 높은 펠트 모자, 손때 묻은 두꺼운 사본을 품에 안음' }
  };
  Object.keys(L).forEach(function (id) { if (!F[id]) { L[id].id = id; F[id] = L[id]; } });
  G.SIRHINDI_FIGS = Object.keys(L);

  // 두 길의 기념품 (시장에서는 팔지 않는다) — 지력은 G.Sirhindi.K의 값과 같게 둔다
  if (G.ITEMS && G.ITEM) {
    [
      { id: 'fusus_copy', name: '『지혜의 보석』 사본', kind: 'keepsake', price: 0, gv: 22, reg: [], statBonus: { k: 'int', v: 6 },
        desc: '다마스쿠스 살리히야의 무덤지기가 베껴 준 이븐 아라비의 『지혜의 보석(푸수스 알 히캄)』. 스물일곱 예언자마다 한 장씩, 하느님의 이름이 사람과 세상에 어떻게 비치는지를 적었다. 첫 장 여백에 「파도는 바다가 아니라 할 수 있는가」라는 무덤지기의 메모가 있다.' },
      { id: 'sirhindi_letter', name: '시르힌디의 편지', kind: 'keepsake', price: 0, gv: 24, reg: [], statBonus: { k: 'int', v: 7 },
        desc: '시르힌드의 셰이흐 아흐마드가 페르시아어로 적어 준 편지 한 통. 그가 평생 쓴 『서간집(마크투바트)』과 같은 글씨다. 「모든 것이 그분이다」가 아니라 「모든 것이 그분에게서 나왔다」 — 해가 뜨면 별이 보이지 않을 뿐, 별이 사라진 것은 아니라는 뱃사람과의 이야기가 적혀 있다.' }
    ].forEach(function (it) { if (!G.ITEM[it.id]) { G.ITEMS.push(it); G.ITEM[it.id] = it; } });
  }
})(window.G = window.G || {});
