/* 자유의 바닷길 — 마이클 데니스 스카티의 탈출 (사건은 js/systems/runaway.js · G.Runaway). 2026-12-10 사용자 요청
   1619년 버지니아에 처음 아프리카인이 끌려온 뒤, 남부 담배·쌀 농장의 일손을 채우려 수십만 명이 강제로 실려 왔다.
   · 무대: 제임스타운(도시 250, 버지니아) → 바다 → 스페인령 플로리다 세인트오거스틴(246) 또는 아바나(196)
   · 역사: 1687년 캐롤라이나에서 도망친 열한 사람이 세인트오거스틴에 닿았고, 1693년 11월 7일 에스파냐 왕 카를로스 2세가
     「영국 식민지에서 도망쳐 와 세례를 받는 이는 자유」라고 정했다. 1738년 그들의 마을 그라시아 레알 데 산타 테레사 데 모세(모세 요새)가 섰다.
   · 마이클 데니스 스카티 · 아내 에스더 · 딸 루스 · 감독관 해스킨스 · 노예 사냥꾼 크로 — 지어낸 인물 (이름은 사용자 요청)
   · 프란시스코 메넨데스 — 실제 인물 (만딩카 출신, 캐롤라이나에서 도망쳐 모세 요새 흑인 민병대를 이끈 대장)
   그림(없으면 건너뜀): images/legend-events/ra_*.webp */
(function (G) {
  'use strict';
  G.BALANCE = G.BALANCE || {};
  G.BALANCE.runaway = G.BALANCE.runaway || {
    start: 250,                    // 제임스타운
    refuge: [246, 196],            // 세인트오거스틴(1763.2.9까지) · 아바나
    from: 16880101,                // 1687년 첫 도망자들이 세인트오거스틴에 닿은 이듬해부터
    to: 17630209,                  // 파리 조약(1763.2.10) 전날 — 이날 뒤에는 플로리다가 영국 땅
    decree: 16931107,              // 카를로스 2세의 칙령
    mose: 17380301,                // 모세 요새
    bribe: 1500,                   // 감독관에게 쥐여 줄 금화
    patrol: 20,                    // 순찰대
    retry: 7,                      // 순찰대에 지면 며칠 뒤 다시
    search: 600,                   // 검문하는 노예 사냥꾼에게 줄 뇌물
    searchOK: 0.6,                 // 버텼을 때 들키지 않을 몫
    fame: 200,                     // 사교 명성 (G.Fame 배수 전)
    infamyCut: 15                  // 악명이 이만큼 준다
  };
  var F = G.HIST_FIG = G.HIST_FIG || {};
  var L = {
    ra_michael: { name: '마이클 데니스 스카티', title: '제임스 강 담배 농장에서 도망친 이', st: 'af', role: 'sailor', g: 'm', fiction: true,
      look: '30대 초, 넓은 어깨와 단단한 팔, 담뱃진이 밴 손, 해진 린넨 셔츠, 손목에 쇠고랑 자국, 낮지만 또렷한 목소리와 곧은 눈빛' },
    ra_esther: { name: '에스더', title: '마이클의 아내', st: 'af', role: 'maid', g: 'f', fiction: true,
      look: '20대 후반 성인 여성, 머릿수건, 거친 무명 치마, 아이를 감싸 안은 팔, 지친 얼굴에 굳은 입매' },
    ra_ruth: { name: '루스', title: '마이클의 딸', st: 'af', role: 'maid', g: 'f', fiction: true,
      look: '여덟 살 남짓 아이, 짧게 땋은 머리, 아버지의 셔츠를 고쳐 만든 옷, 손에 쥔 조개껍데기' },
    ra_haskins: { name: '감독관 해스킨스', title: '농장 감독관', st: 'ne', role: 'official', g: 'm', fiction: true,
      look: '40대, 챙 넓은 모자, 채찍과 등불, 사냥개 두 마리의 줄을 쥔 손, 가는 눈' },
    ra_crow: { name: '노예 사냥꾼 크로', title: '도망 노예를 쫓는 자', st: 'ne', role: 'soldier', g: 'm', fiction: true,
      look: '30대, 수염이 덥수룩한 얼굴, 가죽 조끼와 쇠고랑 꾸러미, 손에 든 현상금 공고' },
    ra_governor: { name: '세인트오거스틴 총독', title: '에스파냐 왕의 플로리다 총독', st: 'ib', role: 'official', g: 'm', fiction: true,
      look: '50대, 흰 러프 깃, 검은 벨벳 옷, 산마르코스 요새를 등진 서재, 칙령 두루마리' },
    ra_priest: { name: '프란치스코회 신부', title: '세인트오거스틴의 사제', st: 'ib', role: 'priest', g: 'm', fiction: true,
      look: '50대, 갈색 수도복과 밧줄 띠, 맨발에 샌들, 세례 물그릇을 든 손' },
    ra_menendez: { name: '프란시스코 메넨데스', title: '모세 요새 흑인 민병대 대장', st: 'af', role: 'soldier', g: 'm', born: 1700,
      look: '30대 후반, 만딩카 출신, 짧은 수염, 에스파냐 민병대 푸른 외투와 머스킷, 허리에 칼, 위엄 있는 자세' }
  };
  Object.keys(L).forEach(function (id) { if (!F[id]) { L[id].id = id; F[id] = L[id]; } });

  if (G.ITEMS && G.ITEM && !G.ITEM.michael_flute) {
    var it = { id: 'michael_flute', name: '마이클의 갈대 피리', kind: 'keepsake', price: 0, gv: 40, reg: [],
      desc: '제임스타운에서 남쪽 바다로 달아나던 밤들에 마이클 데니스 스카티가 갑판 밑에서 깎은 갈대 피리. 1619년 앙골라에서 끌려온 그의 할머니가 부르던 킴분두 자장가를 분다. 피리 몸통에 「자유를 실어 나른 선장에게」라고 서툴게 새겨져 있다.' };
    G.ITEMS.push(it); G.ITEM[it.id] = it;
  }
})(window.G = window.G || {});
