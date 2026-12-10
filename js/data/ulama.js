/* 황제와 울라마 — 무굴 아크바르의 무오류 칙령(1579)과 그 앞뒤 · 오스만 천문대의 철거(1580) — 사람·소지품·조정값 (사건: js/systems/ulama.js)
   2026-12-10 사용자 요청 「통치 권력과 울라마(종교학자)의 긴장: 오스만·사파비·무굴 대제국이 성장하며 군주 권력과 종교 법학자 집단의 역할이 조정되었다.
   무굴의 아크바르가 16세기 후반 행정·법적 절대주의를 시도했을 때 울라마 등 정통파의 반발에 부딪힌 사례」
   ■ 사람 (G.HIST_FIG): 아크바르 · 아불 파즐 · 셰이크 무바라크 · 마흐둠 울물크 · 셰이크 압둔 나비 · 바다우니 · 로돌포 아콰비바 신부 · 타키 앗딘 · 셰이훌이슬람 아흐메트 솀세딘
     얼굴: images/portraits/history/<id>.webp (아크바르는 델리 군주 그림 portraits/sponsors/regional/in_delhi_akbar 을 쓴다 · 없으면 코드 초상)
   ■ 소지품: 신부들의 초청장(ul_fathers — 팔 수 없다) · 순례 허가장(ul_hajj — 팔 수 없다) · 노학자의 법학 필사본(ul_fiqh) ·
             타키 앗딘의 관측표 한 장(ul_zij) · 샤스트 — 황제의 작은 초상(ul_shast) */
(function (G) {
  'use strict';
  var F = G.HIST_FIG = G.HIST_FIG || {};
  function fig(id, o) { if (!F[id]) { o.id = id; F[id] = o; } }
  fig('ul_akbar', { name: '아크바르', full: '잘랄 웃딘 무함마드 아크바르', title: '무굴 제국의 황제 · 파디샤', st: 'in', role: 'king', born: 1542,
    face: 'portraits/sponsors/regional/in_delhi_akbar',
    look: '30대 후반, 넓은 어깨, 짧게 다듬은 콧수염만 기른 얼굴, 옆으로 기울여 감은 라지푸트식 터번과 진주 목걸이, 흰 무명 겉옷 — 글은 읽지 못하지만 듣는 귀가 날카롭다' });
  fig('ul_abulfazl', { face: 'portraits/mates/h_abulfazl', name: '아불 파즐', title: '황제의 벗 · 궁정 학자', st: 'in', role: 'scholar', born: 1551,
    look: '20대 후반, 둥근 얼굴에 짧은 검은 수염, 흰 터번, 손가락에 잉크 얼룩, 웃음기 어린 눈' });
  fig('ul_mubarak', { name: '셰이크 무바라크', title: '아불 파즐의 아버지 · 법학자', st: 'in', role: 'scholar', born: 1505,
    look: '70대, 길고 흰 수염, 소박한 흰 옷, 오래 핍박받은 사람의 조용한 눈' });
  fig('ul_makhdum', { name: '마흐둠 울물크', full: '물라 압둘라 술탄푸리', title: '셰이훌이슬람 · 「나라의 스승」', st: 'in', role: 'priest', born: 1500,
    look: '70대 후반, 크고 흰 터번, 눈썹까지 센 흰 수염, 금실 수놓은 두꺼운 겉옷, 손에 묵주 — 법에는 엄하고 재물에는 너그럽다는 소문' });
  fig('ul_abdunnabi', { name: '셰이크 압둔 나비', title: '사드르 웃수두르 · 제국의 종교 대신', st: 'in', role: 'priest', born: 1510,
    look: '60대, 마른 몸, 꼿꼿한 등, 검은 수염에 흰 가닥, 수수한 흰 옷 — 황제가 한때 그의 신발을 들어 주었다' });
  fig('ul_badauni', { name: '바다우니', full: '압둘 카디르 바다우니', title: '궁정의 낭송관 · 정통파 역사가', st: 'in', role: 'scholar', born: 1540,
    look: '30대 후반, 가는 얼굴, 단정한 수염, 소매 속에 몰래 적는 작은 공책' });
  fig('ul_acquaviva', { name: '로돌포 아콰비바', title: '예수회 신부 · 무굴 궁정의 첫 사절', st: 'it', role: 'priest', born: 1550,
    look: '20대 후반, 창백하고 여윈 얼굴, 검은 수단, 맨발에 가까운 낡은 신, 가슴에 작은 십자가' });
  fig('ul_taqi', { name: '타키 앗딘', title: '오스만 술탄의 천문학자장', st: 'is', role: 'scholar', born: 1526,
    look: '50대, 흰 터번, 회색 수염, 손에 놋쇠 아스트롤라베, 밤샘으로 붉어진 눈' });
  fig('ul_seyh', { name: '셰이훌이슬람 아흐메트 솀세딘', title: '오스만 제국의 셰이훌이슬람', st: 'is', role: 'priest', born: 1515,
    look: '60대, 둥글고 커다란 흰 터번, 길고 흰 수염, 녹색 겉옷, 단단히 다문 입' });
  G.ULAMA_FIGS = ['ul_akbar', 'ul_abulfazl', 'ul_mubarak', 'ul_makhdum', 'ul_abdunnabi', 'ul_badauni', 'ul_acquaviva', 'ul_taqi', 'ul_seyh'];
  // 권력자는 부하 후보가 아니다 (AGENTS.md 8) — G.MATES 에는 넣지 않는다.

  if (G.ITEMS && G.ITEM) {
    var add = function (it) { if (!G.ITEM[it.id]) { G.ITEMS.push(it); G.ITEM[it.id] = it; } };
    add({ id: 'ul_fathers', name: '신부들의 초청장', kind: 'special', price: 0, reg: [], rare: true, noSell: true,
      desc: '무굴 황제 아크바르가 고아의 대주교에게 보낸 초청장. 「학식 있는 신부 둘을 보내 주시오. 율법서와 복음서도 함께.」 신부 일행을 배에 태웠다 — 팔 수 없다. 디우에 내려 준다.' });
    add({ id: 'ul_hajj', name: '순례 허가장', kind: 'special', price: 0, reg: [], rare: true, noSell: true,
      desc: '황제의 옥새가 찍힌 메카 순례 허가장. 셰이훌이슬람 마흐둠 울물크와 종교 대신 압둔 나비가 「성지로 떠난다」 — 돌아오라는 말은 없다. 팔 수 없다. 메카까지 모신다.' });
    add({ id: 'ul_fiqh', name: '노학자의 법학 필사본', kind: 'keepsake', price: 0, gv: 30, reg: [], rare: true,
      desc: '마흐둠 울물크가 메카의 바람 속에서 건넨 하나피 법학서 필사본. 여백에 떨리는 글씨로 「법 위에 선 왕은 오늘은 너그러워도 내일은 아무도 모른다」라고 적혀 있다.' });
    add({ id: 'ul_zij', name: '타키 앗딘의 관측표 한 장', kind: 'keepsake', price: 0, gv: 30, reg: [], rare: true,
      desc: '이스탄불 갈라타 언덕의 천문대에서 적은 별 위치표 한 장. 1577년 꼬리별의 자리가 날마다 붉은 점으로 찍혀 있다. 천문대는 이제 없다.' });
    add({ id: 'ul_shast', name: '샤스트 — 황제의 작은 초상', kind: 'keepsake', price: 0, gv: 40, reg: [], rare: true,
      desc: '아크바르가 「신의 하나됨(타우히드 일라히)」의 제자에게 내린 표. 터번에 다는 작은 금 고리에 황제의 얼굴을 그린 상아 조각이 달려 있다. 뒷면에 「알라후 아크바르」.' });
  }

  G.BALANCE = G.BALANCE || {};
  G.BALANCE.ulama = G.BALANCE.ulama || {
    fathersGold: 1500,       // ③ 신부들을 디우에 내려 준 사례 (고아 부왕청)
    hajjGold: 3000,          // ③ 두 노학자를 메카까지 모신 뱃삯 (황제의 금고)
    trust: { crown: 12, ulama: -4, fathers: 6, hajj: 8, disciple: 15, decline: 5 },   // 델리 궁정(in_delhi)의 신뢰
    fame: { house: 60, mahzar: 80, fathers: 80, hajj: 150, ulama: 60, star: 80, seyh: 40, god: 200 }
  };
})(window.G = window.G || {});
