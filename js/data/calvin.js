/* 칼뱅의 종교 개혁 — 책과 바다의 교회 (사건은 js/systems/calvin.js). 2026-12-10 사용자 요청 「칼뱅 중심의 종교 개혁 이벤트」
   · 장 칼뱅 — 대화 얼굴은 이미 있는 후원자 그림(portraits/sponsors/fr_calvin). 게임에는 제네바가 없어서 후원자 자리처럼
     스트라스부르크(도시 49 — 칼뱅이 1538~1541년 프랑스 피난민 교회를 맡았던 곳)를 칼뱅의 집으로 쓴다.
   · 니콜라 콥 · 이들레트 드 뷔르 · 세바스티앵 카스텔리옹 · 니콜라 뒤랑 드 빌가뇽 · 장 드 레리 · 피에르 리시에 — 실제 인물
   · 왕의 집행관 르루 · 책 장수 앙투안 브룅 · 숨은 교회의 마르그리트 — 지어낸 인물
   그림 주문서: images/legend-events/CALVIN_PROMPT.md (그림이 없으면 장면 그림은 건너뛰고 얼굴은 코드 그림) */
(function (G) {
  'use strict';
  G.BALANCE = G.BALANCE || {};
  G.BALANCE.calvin = G.BALANCE.calvin || {
    paris: 14,                         // ① 창문 밖의 홑이불 — 파리
    home: 49,                          // 칼뱅의 집 (스트라스부르크, 후원자 fr_calvin과 같은 자리)
    rouen: 15,                         // ④ 옹플뢰르 가까운 루앙 — 브라질로 갈 제네바 사람들이 기다린다
    meetFrom: 15331102, meetTo: 15360630,   // 콥의 만성절 연설 다음 날 ~ 칼뱅이 프랑스를 떠난 해
    homeFrom: 15360301, death: 15640527,    // 『그리스도교 강요』가 나온 달부터 스트라스부르크에서도 만날 수 있다 · 칼뱅이 죽은 날
    bribe: 600,                        // ① 성문지기에게 쥐여 줄 금화
    guards: 8,                         // ① 왕의 집행관과 순라꾼
    booksFrom: 15390101, booksTo: 15620228,   // ② 금서 나르기 (스트라스부르크 리헬 판 1539 ~ 바시 학살 전날)
    books: 3,                          // 숨은 교회 세 곳에 한 꾸러미씩
    bookCities: [14, 15, 16, 17, 18, 19, 20, 21],   // 파리·루앙·투르·낭트·보르도·툴루즈·리옹·마르세유 (그때 프랑스 왕의 도시일 때만)
    search: 0.35,                      // 성문에서 짐을 뒤질 확률
    searchBribe: [400, 300],           // 뒤질 때 뇌물 = 400 + 도시 크기 × 300
    servFrom: 15530813, servTo: 15531026,     // ③ 세르베투스가 제네바에서 붙잡힌 날 ~ 화형 전날
    brazilFrom: 15560901, brazilTo: 15570630, // ④ 제네바 사람들을 태울 수 있는 때 (실제 배는 1556년 11월 옹플뢰르를 떠났다)
    sailBy: 15581231,                  // 이날까지 구아나바라 만에 닿아야 한다
    box: [-43.6, -42.8, -23.2, -22.6], // 구아나바라 만 [서경, 동경, 남위, 북위]
    fame: { meet: 60, book: 40, books: 200, brazil: 300, stay: 80 },   // 사교 명성 (오르기 전 값 — G.Fame.MUL.so가 곱해진다)
    trust: { meet: 10, books: 15, brazil: 12, plea: -4 },              // 후원자 fr_calvin의 신뢰 (plea: 세르베투스를 살려 달라는 편지를 나르면 칼뱅은 조금 언짢아한다)
    pleaFame: 30,                      // ③ 편지를 나르면 사교 명성 (오르기 전 값)
    gold: { stay: 4000 }               // ④ 빌가뇽 편에 서면 받는 몫
  };
  var F = G.HIST_FIG = G.HIST_FIG || {};
  var L = {
    jc_calvin: { name: '장 칼뱅', title: '프랑스 출신 개혁파 신학자', st: 'ne', role: 'priest', face: 'portraits/sponsors/fr_calvin', born: 1509,
      look: '마르고 창백한 얼굴, 길고 뾰족한 검은 수염, 깊게 꺼진 눈, 검은 학자 모자와 모피 깃 검은 가운, 잉크 묻은 손가락, 늘 기침을 참는 표정' },
    jc_cop: { name: '니콜라 콥', title: '파리 대학 학장', st: 'ne', role: 'official', g: 'm', born: 1501,
      look: '30대 초, 둥근 얼굴에 짧은 수염, 학장의 붉은 가운과 모자, 쫓기는 사람의 불안한 눈' },
    jc_sergeant: { name: '집행관 르루', title: '파리 고등법원의 집행관', st: 'ne', role: 'soldier', g: 'm', fiction: true,
      look: '40대, 매부리코와 굵은 콧수염, 왕의 백합 문장이 수놓인 푸른 겉옷, 손에 체포 영장과 지팡이' },
    jc_idelette: { name: '이들레트 드 뷔르', title: '칼뱅의 아내 · 리에주 출신 피난민', st: 'ne', role: 'maid', g: 'f', born: 1500,
      look: '30대 후반 성인 여성, 차분하고 다정한 얼굴, 흰 두건과 짙은 갈색 옷, 앞치마에 실 꾸러미' },
    jc_antoine: { name: '책 장수 앙투안 브룅', title: '제네바에서 온 떠돌이 책 장수(콜포르퇴르)', st: 'ne', role: 'captain', g: 'm', fiction: true,
      look: '30대, 햇볕에 그을린 얼굴, 등에 진 커다란 책 상자, 닳은 가죽 장화, 웃을 때 빠진 앞니' },
    jc_marguerite: { name: '마르그리트', title: '숨은 교회의 집사 · 직조공 과부', st: 'ne', role: 'maid', g: 'f', fiction: true,
      look: '40대 성인 여성, 손마디가 굵은 직조공의 손, 수수한 회색 옷과 흰 두건, 등잔을 든 조심스러운 모습' },
    jc_castellio: { name: '세바스티앵 카스텔리옹', title: '바젤의 인문학자 · 칼뱅의 옛 동료', st: 'ne', role: 'priest', g: 'm', born: 1515,
      look: '30대 후반, 가난한 학자의 해진 검은 옷, 온화하지만 단호한 눈, 품에 원고 묶음' },
    jc_villegagnon: { name: '빌가뇽', full: '니콜라 뒤랑 드 빌가뇽', title: '프랑스 해군 부제독 · 「남극 프랑스」의 사령관', st: 'ne', role: 'captain', g: 'm', born: 1510,
      look: '40대, 넓은 어깨와 짧게 깎은 수염, 몰타 기사단의 흰 십자가가 달린 검은 갑옷 위 외투, 칼자루를 쥔 손, 의심 많은 눈' },
    jc_lery: { name: '장 드 레리', title: '제네바에서 온 젊은 구두장이 · 훗날의 여행기 작가', st: 'ne', role: 'captain', g: 'm', born: 1536,
      look: '스물한 살 청년, 곱슬머리와 갓 난 수염, 소매를 걷은 장인의 옷, 허리에 작은 수첩과 깃펜' },
    jc_richier: { name: '피에르 리시에', title: '제네바가 보낸 목사', st: 'ne', role: 'priest', g: 'm',
      look: '50대, 희끗한 수염, 검은 목사복과 흰 깃, 손에 작은 시편 책' }
  };
  Object.keys(L).forEach(function (id) { if (!F[id]) { L[id].id = id; F[id] = L[id]; } });

  if (G.ITEMS && G.ITEM && !G.ITEM.calvin_institutes) {
    var it = { id: 'calvin_institutes', name: '『그리스도교 강요』 프랑스어판', kind: 'keepsake', price: 0, gv: 40, reg: [],
      desc: '칼뱅이 손수 프랑스어로 옮긴 『그리스도교 강요』 한 권. 표지 안쪽에 작고 빽빽한 글씨로 「책 세 꾸러미가 세 교회가 되었습니다. 바다의 형제에게 — 장 칼뱅」이라고 적혀 있다. 프랑스 성문지기들의 칼끝에 찔린 자국이 책등에 남아 있다.' };
    G.ITEMS.push(it); G.ITEM[it.id] = it;
  }
  if (G.ITEMS && G.ITEM && !G.ITEM.lery_feather) {
    var it2 = { id: 'lery_feather', name: '투피남바의 붉은 깃털', kind: 'keepsake', price: 0, gv: 30, reg: [],
      desc: '구아나바라 만에서 장 드 레리가 건넨 붉은 앵무새 깃털 묶음. 투피남바 사람들이 잔치 때 몸에 꽂는 것이라 한다. 레리는 「언젠가 이 바다와 이 사람들을 있는 그대로 적겠다」고 했다.' };
    G.ITEMS.push(it2); G.ITEM[it2.id] = it2;
  }
})(window.G = window.G || {});
