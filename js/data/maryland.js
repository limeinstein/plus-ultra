/* 메릴랜드 이주 — 가톨릭교도의 피난처 (사건: js/systems/maryland.js · G.Maryland) 2026-12-10 사용자 요청 「메릴랜드 이주 이벤트」
   1632년 찰스 1세가 가톨릭으로 개종한 볼티모어 경 조지 캘버트에게 체서피크 만 북쪽 땅의 특허장을 내렸고(특허장이 나오기 두 달 전 조지는 세상을 떠났다),
   아들 세실 캘버트(2대 볼티모어 경)가 개척을 꾸렸다. 1633년 11월 22일 아크호와 도브호가 와이트섬 카우스를 떠나, 1634년 3월 25일 포토맥 강의 성 클레멘트 섬에 닿았다.
   ■ 사람 (G.HIST_FIG): 세실 캘버트 · 레너드 캘버트 · 앤드루 화이트 신부 · 토머스 콘월리스 · 존 하비 경 · 헨리 플리트 · 윌리엄 클레이본 ·
     와나스(피스카타웨이의 타약) · 야오코마코의 웨로언스(이름이 전하지 않는다) · 윌리엄 스톤 · 마거릿 브렌트 · 윌리엄 듀랜드 — 모두 실제 인물
   ■ 소지품: 화이트 신부 일행(md_jesuits — 팔 수 없다) · 화이트 신부의 항해기 사본(md_relation) · 로노크 조개 구슬 한 줄(md_roanoke) · 종교 관용법 사본(md_toleration)
   그림 주문서: images/legend-events/MARYLAND_PROMPT.md (그림이 없으면 장면 그림은 건너뛰고 얼굴은 코드 그림) */
(function (G) {
  'use strict';
  var F = G.HIST_FIG = G.HIST_FIG || {};
  var L = {
    md_cecil: { name: '세실 캘버트', full: '세실 캘버트 (2대 볼티모어 경)', title: '메릴랜드의 영주 · 2대 볼티모어 경', st: 'ne', role: 'noble', g: 'm', born: 1605,
      look: '20대 후반, 갸름한 얼굴과 단정한 콧수염, 검은 비단 더블릿에 넓은 레이스 깃, 손에 붉은 봉랍이 달린 특허장, 피곤하지만 단단한 눈' },
    md_leonard: { name: '레너드 캘버트', title: '세실의 아우 · 메릴랜드의 첫 총독', st: 'ne', role: 'noble', g: 'm', born: 1606,
      look: '20대 후반, 형을 닮은 얼굴에 짧은 턱수염, 가죽 조끼 위에 칼띠, 바닷바람에 젖은 망토, 조심스러운 눈' },
    md_white: { name: '앤드루 화이트', title: '예수회 신부 · 『메릴랜드 항해기』를 쓴 사람', st: 'ne', role: 'priest', g: 'm', born: 1579,
      look: '50대 중반, 흰 머리가 섞인 짧은 머리, 검은 수단 위에 평민의 회색 외투(신분을 숨긴 차림), 잉크 묻은 손가락, 라틴어 일지 한 권' },
    md_cornwallis: { name: '토머스 콘월리스', title: '메릴랜드의 위원 · 군사 지휘관', st: 'ne', role: 'soldier', g: 'm', born: 1605,
      look: '30세 무렵, 큰 키와 넓은 어깨, 가슴받이 갑옷과 넓은 챙 모자, 허리에 칼과 권총, 거침없는 말투' },
    md_harvey: { name: '존 하비 경', title: '버지니아 총독', st: 'ne', role: 'official', g: 'm', born: 1582,
      look: '50대, 붉은 얼굴과 희끗한 뾰족 수염, 금단추 외투, 왕의 편지를 들고 의회 사람들 눈치를 보는 총독' },
    md_fleet: { name: '헨리 플리트', title: '포토맥 강의 모피 상인 · 통역', st: 'ne', role: 'merchant', g: 'm', born: 1600,
      look: '30대 중반, 햇볕에 탄 얼굴, 사슴가죽 조끼와 비버 털모자, 목에 조개 구슬 한 줄, 원주민 말을 섞어 쓰는 사람' },
    md_claiborne: { name: '윌리엄 클레이본', title: '켄트섬 교역소의 주인 · 버지니아의 의원', st: 'ne', role: 'merchant', g: 'm', born: 1600,
      look: '30대 중반, 날카로운 얼굴과 짙은 콧수염, 검은 외투에 비버 모자, 장부와 칼을 함께 찬 사내' },
    md_wannas: { name: '와나스', title: '피스카타웨이의 타약(큰 추장)', st: 'an', role: 'king', g: 'm',
      look: '40대, 머리 한쪽을 밀고 길게 땋은 머리, 사슴가죽 망토와 구리 목걸이, 가슴에 조개 구슬, 말을 아끼는 눈' },
    md_yaoco: { name: '야오코마코의 웨로언스', title: '세인트메리스 강가 마을의 추장', st: 'an', role: 'king', g: 'm',
      look: '50대, 주름진 얼굴에 붉은 물감, 칠면조 깃털 망토, 손에 활, 북쪽을 자주 돌아보는 눈 — 서스퀘해녹 사람들의 습격에 지친 마을의 우두머리' },
    md_stone: { name: '윌리엄 스톤', title: '메릴랜드 총독 · 개신교도', st: 'ne', role: 'official', g: 'm', born: 1603,
      look: '40대 중반, 둥근 얼굴, 수수한 검은 옷에 흰 깃, 손에 의회 문서, 양쪽 눈치를 살피는 중재자' },
    md_brent: { name: '마거릿 브렌트', title: '지주 · 레너드 캘버트의 유언 집행인', st: 'ne', role: 'noble', g: 'f', born: 1601,
      look: '40대 후반, 꼿꼿한 자세, 짙은 녹색 드레스와 흰 레이스 깃, 허리에 열쇠 꾸러미, 장부를 낀 팔, 물러서지 않는 눈' },
    md_durand: { name: '윌리엄 듀랜드', title: '버지니아에서 쫓겨 온 청교도 장로', st: 'ne', role: 'priest', g: 'm',
      look: '40대, 검은 옷과 높은 모자, 짧게 깎은 머리, 손때 묻은 성경, 가톨릭 영주의 땅이 어색한 얼굴' }
  };
  Object.keys(L).forEach(function (id) { if (!F[id]) { L[id].id = id; F[id] = L[id]; } });
  G.MARYLAND_FIGS = Object.keys(L);

  function addItem(it) { if (G.ITEMS && G.ITEM && !G.ITEM[it.id]) { G.ITEMS.push(it); G.ITEM[it.id] = it; } }
  addItem({ id: 'md_jesuits', name: '화이트 신부 일행', kind: 'special', price: 0, reg: [], rare: true, noSell: true,
    desc: '예수회의 앤드루 화이트 신부와 존 올섬 신부, 토머스 저베이스 수사. 가톨릭 신부는 왕의 최고권 서약을 할 수 없어 런던에서 아크호에 오르지 못했다. 팔 수 없다 — 와이트섬 카우스(사우샘프턴)에서 아크호에 몰래 태운다.' });
  addItem({ id: 'md_relation', name: '화이트 신부의 항해기 사본', kind: 'keepsake', price: 0, gv: 30, reg: [], rare: true,
    desc: '앤드루 화이트 신부가 라틴어로 적은 아크호와 도브호의 항해 일지를 옮겨 적은 것. 카우스의 출항, 두 개의 불빛을 켠 채 사라진 도브호, 성 클레멘트 섬의 십자가가 적혀 있다. 한 줄에 「바다의 손님이 우리 곁을 지켰다」.' });
  addItem({ id: 'md_roanoke', name: '로노크 조개 구슬 한 줄', kind: 'keepsake', price: 0, gv: 20, reg: [], rare: true,
    desc: '야오코마코의 웨로언스가 마을을 넘기는 날 제독에게 건넨 흰 조개 구슬 한 줄. 체서피크의 사람들은 이 구슬(로노크)을 돈처럼 썼다. 제독이 보탠 천과 쇠의 값을 「바르게 받았다」는 표시다.' });
  addItem({ id: 'md_toleration', name: '종교 관용법 사본', kind: 'keepsake', price: 0, gv: 30, reg: [], rare: true,
    desc: '1649년 4월 세인트메리스의 의회가 통과시킨 「종교에 관한 법」의 사본. 삼위일체를 믿는 그리스도인은 누구도 믿음 때문에 괴롭힘받지 않는다 — 그러나 그것을 부정하는 자는 죽음으로 벌한다. 북아메리카에서 가장 이른 종교 자유의 법 가운데 하나, 그리고 그 한계.' });

  G.BALANCE = G.BALANCE || {};
  G.BALANCE.maryland = G.BALANCE.maryland || {
    london: { city: 38, from: 16330801, to: 16331031 },          // ① 런던 — 세실 캘버트의 특허장, 그레이브젠드의 서약
    jesuitTo: 16331121,                                           // 화이트 신부 일행을 카우스(사우샘프턴)까지 데려다줄 기한 — 출항 하루 전
    cowes: { city: 39, from: 16331001, to: 16331130 },            // ② 와이트섬 카우스 → 게임에서는 사우샘프턴
    town: 258, jamestown: 250, due: 16340531,                     // 세인트메리스 · 포인트 컴포트(제임스타운) · 호위 기한
    gift: 400,                                                    // 런던 — 연장과 천 값을 보탠다
    arkPay: 1800,                                                 // 레너드 캘버트가 치르는 호위 삯
    fleetPay: 300,                                                // 헨리 플리트의 길잡이 삯을 제독이 치른다
    sea: { dove: [3, -6], wine: { from: 16331224, to: 16340115, lon: -20 }, barbados: [-60.6, -58.8, 12.6, 13.8] },   // 폭풍 [떠난 지 날, 이 경도보다 서쪽] · 성탄의 포도주 · 바베이도스 [서경, 동경, 남위, 북위]
    barbados: { q: 10 },                                          // 바베이도스 — 밀이나 옥수수 10통을 제값에 넘긴다
    herbs: 2,                                                     // 성탄 뒤의 열병 — 약재
    purchase: { woolcloth: 10, iron: 10 },                        // 야오코마코 마을 값 — 모직물 또는 쇠(도끼·괭이) 10통
    poco: { from: 16350401, to: 16350522 },                       // ⑤ 포코모크 강의 싸움 (1635.4.23) — 세인트메리스
    tol: { from: 16490301, to: 16490421 },                        // ⑥ 종교 관용법 (1649.4.21) — 세인트메리스
    fame: { gift: 60, jesuit: 80, dove: 40, wine: 60, barbados: 50, fleet: 40, arrive: 200, ex: 120, purchase: 100, pocoBt: 80, pocoSo: 30, tol: 250 }   // 오르기 전 값 (갈래 배수가 곱해진다)
  };
})(window.G = window.G || {});
