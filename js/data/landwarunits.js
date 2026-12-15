/* 육상전 병종 상성·지역 부대·부대장의 상시 효과. 조정값은 js/data/base.js에 둔다. */
(function (G) {
  'use strict';
  var VS = {
    pike:        { pike: 1, blade: 0.9, cav: 1.6, missile: 1.1, horsearcher: 1.3, art: 1.2, beast: 1.1, elephant: 1.2 },
    blade:       { pike: 1.2, blade: 1, cav: 0.85, missile: 1.3, horsearcher: 0.9, art: 1.3, beast: 1, elephant: 0.7 },
    cav:         { pike: 0.6, blade: 1.15, cav: 1, missile: 1.6, horsearcher: 1.2, art: 1.8, beast: 0.85, elephant: 0.6 },
    missile:     { pike: 1.25, blade: 1.2, cav: 0.85, missile: 1, horsearcher: 0.8, art: 1, beast: 1.3, elephant: 1.2 },
    horsearcher: { pike: 1.2, blade: 1.2, cav: 0.9, missile: 1.1, horsearcher: 1, art: 1.1, beast: 1.1, elephant: 1 },
    art:         { pike: 1.3, blade: 1.3, cav: 0.8, missile: 1.1, horsearcher: 0.7, art: 1, beast: 1.2, elephant: 1.5 },
    beast:       { pike: 0.9, blade: 1, cav: 1.1, missile: 1.3, horsearcher: 1, art: 1.3, beast: 1, elephant: 0.6 },
    elephant:    { pike: 1.2, blade: 1.4, cav: 1.5, missile: 1.3, horsearcher: 1.1, art: 1.1, beast: 1.4, elephant: 1 }
  };
  var CLS_NAME = { pike: '창병', blade: '근접', cav: '기병', missile: '사격', horsearcher: '기마궁수', art: '포', beast: '짐승', elephant: '코끼리' };

  // 땅마다 이름난 병사 — look: 그림 줄 (m 근접 · r 원거리 · l 우두머리 그림), party: 탐험대 질주 시트를 빌린다
  var SPECIAL = {
    iberia:    { name: '테르시오 창병', cls: 'pike', pow: 1.3, look: 'm', desc: '창과 총을 섞어 세운 에스파냐의 방진 — 기병이 뚫지 못한다' },
    weurope:   { name: '란츠크네히트', cls: 'pike', pow: 1.3, look: 'm', desc: '긴 창과 양손검을 든 독일 용병' },
    eeurope:   { name: '스트라디오트 경기병', cls: 'cav', pow: 1.3, look: 'm', ability: 'skirmish', desc: '발칸의 날랜 기병 — 치고 빠진다' },
    russia:    { name: '스트렐치 총병', cls: 'missile', pow: 1.15, look: 'r', ability: 'volley', desc: '도끼창을 세워 받치고 쏘는 모스크바의 총병' },
    ottoman:   { name: '예니체리', cls: 'missile', pow: 1.3, look: 'r', ability: 'volley', desc: '술탄의 상비 보병 — 총을 잘 쏘고 칼도 잘 쓴다' },
    persia:    { name: '키질바시 기마궁수', cls: 'horsearcher', pow: 1.2, look: 'r', ability: 'skirmish', desc: '말 위에서 활을 쏘고 빠지는 붉은 모자의 전사' },
    afghan:    { name: '초원의 기마궁수', cls: 'horsearcher', pow: 1.2, look: 'r', ability: 'skirmish', desc: '말을 탄 채 돌아서며 활을 쏜다' },
    india:     { name: '전투 코끼리', cls: 'elephant', pow: 1.7, look: 'party', party: 'elephant_charge', ability: 'trample', desc: '등에 망루를 얹은 코끼리 — 앞줄을 짓밟는다. 불과 포에 놀란다' },
    thai:      { name: '아유타야 코끼리 부대', cls: 'elephant', pow: 1.6, look: 'party', party: 'elephant_charge', ability: 'trample', desc: '왕의 코끼리 부대 — 앞줄을 짓밟는다' },
    vietnam:   { name: '대월 화창병', cls: 'missile', pow: 1.15, look: 'r', desc: '불을 뿜는 창을 쓰는 병사' },
    china:     { name: '명의 화기수', cls: 'missile', pow: 1.2, look: 'r', ability: 'volley', desc: '불화살과 화총을 함께 쏘는 명의 병사' },
    korea:     { name: '신기전 화차', cls: 'art', pow: 0.9, look: 'r', ability: 'rocket', desc: '한 번에 수십 발의 불화살을 날리는 조선의 수레' },
    japan:     { name: '사무라이', cls: 'blade', pow: 1.45, look: 'l', desc: '단단한 갑옷을 두른 무사' },
    malay:     { name: '크리스 전사', cls: 'blade', pow: 1.25, look: 'm', ability: 'poison', desc: '독을 바른 물결 모양 칼' },
    java:      { name: '독침 사냥꾼', cls: 'missile', pow: 1.0, look: 'r', ability: 'poison', desc: '대롱으로 독침을 분다' },
    moluccas:  { name: '독침 사냥꾼', cls: 'missile', pow: 1.0, look: 'r', ability: 'poison', desc: '대롱으로 독침을 분다' },
    wafrica:   { name: '독화살 궁수', cls: 'missile', pow: 1.05, look: 'r', ability: 'poison', desc: '화살촉에 독을 바른다' },
    sahel:     { name: '송가이 기병', cls: 'cav', pow: 1.35, look: 'm', desc: '사막을 달리는 누빈 갑옷의 기병' },
    congo:     { name: '독화살 궁수', cls: 'missile', pow: 1.05, look: 'r', ability: 'poison', desc: '화살촉에 독을 바른다' },
    ethiopia:  { name: '방패 창병', cls: 'pike', pow: 1.25, look: 'm', desc: '쇠가죽 방패를 든 고원의 창병' },
    swahili:   { name: '해안의 궁수', cls: 'missile', pow: 1.05, look: 'r', ability: 'poison', desc: '독을 바른 화살' },
    mexico:    { name: '재규어 전사', cls: 'blade', pow: 1.35, look: 'm', ability: 'capture', desc: '흑요석 칼을 든 정예 — 적을 죽이지 않고 사로잡아 간다' },
    maya:      { name: '마야 창병', cls: 'pike', pow: 1.15, look: 'm', desc: '흑요석 창을 든 전사' },
    caribbean: { name: '독화살 궁수', cls: 'missile', pow: 1.0, look: 'r', ability: 'poison', desc: '만치닐 나무의 독을 바른 화살' },
    andes:     { name: '잉카 투석병', cls: 'missile', pow: 1.15, look: 'r', desc: '돌팔매로 투구를 깨뜨린다' },
    amazon:    { name: '독화살 궁수', cls: 'missile', pow: 1.05, look: 'r', ability: 'poison', desc: '쿠라레 독을 바른 화살' },
    woodland:  { name: '숲의 전사', cls: 'blade', pow: 1.2, look: 'm', desc: '나무 사이에서 소리 없이 덮친다' },
    plains:    { name: '초원의 전사', cls: 'blade', pow: 1.2, look: 'm', desc: '풀숲에 몸을 숨기고 기다린다' },
    pueblo:    { name: '푸에블로 궁수', cls: 'missile', pow: 1.05, look: 'r', desc: '절벽 마을을 지키는 궁수' },
    northwest: { name: '나무 갑옷 전사', cls: 'blade', pow: 1.25, look: 'm', desc: '나무 판자 갑옷을 입은 전사' },
    maori:     { name: '하카 전사', cls: 'blade', pow: 1.3, look: 'm', ability: 'haka', desc: '싸움 앞에 하카를 추어 적을 움츠러들게 한다' },
    polynesia: { name: '상어 이빨 전사', cls: 'blade', pow: 1.2, look: 'm', desc: '상어 이빨을 박은 곤봉' },
    micronesia:{ name: '돌팔매 전사', cls: 'missile', pow: 1.0, look: 'r', desc: '돌팔매질에 능하다' },
    papua:     { name: '독화살 궁수', cls: 'missile', pow: 1.0, look: 'r', ability: 'poison', desc: '독을 바른 화살' },
    australia: { name: '부메랑 사냥꾼', cls: 'missile', pow: 1.0, look: 'r', desc: '돌아오는 몽둥이를 던진다' }
  };
  var ABILITY = { capture: '사로잡기', poison: '독', trample: '짓밟기', skirmish: '치고 빠지기', volley: '일제 사격', rocket: '불화살 수레', haka: '함성' };

  // 이름난 동료 — kind: melee 근접 · shot 사격 · art 포 · all 모든 부대 · scheme 계략 · duel 일기토. k: 배수 · once: 한 번만 쓰는 솜씨
  var MATE_SKILL = {
    guan_yu:      { name: '청룡언월도', kind: 'melee', k: 1.4, duel: 25, desc: '근접 ×1.4' },
    zhang_fei:    { name: '장팔사모', kind: 'melee', k: 1.3, desc: '근접 ×1.3' },   // 예전 「장판교의 호통」(한 번 묶기)은 특기 「사자후」로 옮김 (2026-12-10)
    liu_bei:      { name: '인덕', kind: 'guardall', k: 0.9, desc: '모든 부대가 받는 피해 −10%' },
    zhuge_liang:  { name: '팔진도', kind: 'scheme', k: 0.2, desc: '지휘 부대 공격 +20%' },
    d_artagnan:   { name: '가스코뉴의 검', kind: 'melee', k: 1.25, desc: '근접 ×1.25' },   // 예전 「하나를 위하여」(한 번 돌격 ×2)는 특기 「일사불란」으로 옮김
    athos:        { name: '총사의 검', kind: 'melee', k: 1.2, desc: '근접 ×1.2' },
    porthos:      { name: '장사의 힘', kind: 'melee', k: 1.25, desc: '근접 ×1.25' },
    aramis:       { name: '총사의 냉정', kind: 'shot', k: 1.2, desc: '사격 ×1.2' },
    drake:        { name: '일제 사격', kind: 'shot', k: 1.4, desc: '사격 ×1.4' },
    barbarossa:   { name: '붉은 수염의 돌격', kind: 'melee', k: 1.3, vs: { bandit: 1.5 }, desc: '근접 ×1.3 (도적에게는 ×1.5)' },
    joan_of_arc:  { name: '오를레앙의 깃발', kind: 'all', k: 1.15, desc: '모든 부대 공격 +15%' },
    bokuden:      { name: '검성', kind: 'melee', k: 1.4, duel: 35, desc: '근접 ×1.4' },
    don_quixote:  { name: '돌격하라!', kind: 'charge', once: false, k: 1.8, risk: 1.3, desc: '지휘 부대의 돌격 ×1.8 (대신 더 다친다)' },
    sancho_panza: { name: '알뜰한 종자', kind: 'guard', k: 0.8, desc: '지휘 부대가 받는 피해 −20%' },
    marina:       { name: '통역', kind: 'parley', desc: '원주민과의 싸움 — 첫 차례 전에 말로 싸움을 멈출 수 있다' },
    tupac:        { name: '산의 길', kind: 'scheme', k: 0.15, terr: 'mountain', desc: '산에서 지휘 부대 공격 +15%' },
    kisk:         { name: '은동고의 여왕', kind: 'all', k: 1.15, region: ['wafrica', 'congo', 'sahel', 'swahili', 'ethiopia'], desc: '아프리카에서 모든 부대 +15%' },
    leonardo:     { name: '대포 설계', kind: 'art', k: 1.35, desc: '포 ×1.35' },
    peter_pan:    { name: '하늘의 아이', kind: 'shot', k: 1.25, desc: '사격 ×1.25' },
    chaska:       { name: '바람의 노래', kind: 'all', k: 1.1, region: ['andes', 'amazon'], desc: '안데스에서 모든 부대 공격 +10% — 바람을 부르는 노래' },
    pinocchio:    { name: '목수의 아들', kind: 'guard', k: 0.85, desc: '지휘 부대가 받는 피해 −15% (방책을 뚝딱 세운다)' },
    ahmad:        { name: '사막의 전사', kind: 'melee', k: 1.25, desc: '근접 ×1.25' }
  };

  G.LANDWAR = { VS: VS, CLS_NAME: CLS_NAME, SPECIAL: SPECIAL, ABILITY: ABILITY, MATE_SKILL: MATE_SKILL };
})(window.G = window.G || {});
