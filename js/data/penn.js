/* 펜실베이니아 — 퀘이커교도의 「신성한 실험」 (사건: js/systems/penn.js · G.Penn) 2026-12-10 사용자 요청 「신성한 실험 이벤트」
   1681년 찰스 2세가 해군 제독 윌리엄 펜 경에게 진 빚 1만 6천 파운드 대신 그 아들 윌리엄 펜에게 델라웨어 강 서쪽 땅을 내주었다.
   펜은 1682년 웰컴호로 건너와 「형제애의 도시」 필라델피아를 짓고, 이 식민지를 「신성한 실험」이라 불렀다.
   ■ 무대: 런던(38) · 암스테르담(24 — 로테르담이 지도에 없어서, 벤저민 펄리의 가게와 크레펠트 사람들이 배를 기다린 곳으로 쓴다) · 필라델피아(263, 1682년부터)
   ■ 사람 (G.HIST_FIG): 윌리엄 펜(얼굴 = 이미 있는 후원자 그림 portraits/sponsors/en_penn) · 벤저민 펄리 · 토머스 윈 · 토머스 홈 · 타마넨드 ·
     프란츠 다니엘 파스토리우스 · 아브라함 오프 덴 흐라프 — 모두 실제 인물. 크레펠트의 아이 「핸네」만 지어냈다.
   ■ 소지품: 「펜실베이니아 이야기」 꾸러미(pn_pamphlet — 팔 수 없다) · 크레펠트의 열세 가족(pn_krefeld — 팔 수 없다) ·
     기념품: 첫 구매자의 토지 증서(pn_deed) · 뉴캐슬의 흙과 잔가지(pn_turf) · 느릅나무 아래의 조개 구슬 띠(pn_wampum) · 저먼타운의 리넨(pn_linen)
   그림(없으면 건너뜀): images/legend-events/pn_*.webp */
(function (G) {
  'use strict';
  var F = G.HIST_FIG = G.HIST_FIG || {};
  function fig(id, o) { if (!F[id]) { o.id = id; F[id] = o; } }
  fig('pn_penn', { name: '윌리엄 펜', title: '퀘이커 · 펜실베이니아 영주', st: 'ne', role: 'noble', face: 'portraits/sponsors/en_penn', born: 1644,
    look: '30대 후반, 살집 있는 둥근 얼굴, 가발 없이 어깨까지 내린 갈색 머리, 장식 없는 짙은 회색 외투, 모자를 벗지 않는 퀘이커의 버릇, 온화하지만 고집 센 눈' });
  fig('pn_furly', { name: '벤저민 펄리', title: '로테르담의 퀘이커 상인 · 펜의 대리인', st: 'ne', role: 'merchant', born: 1636,
    look: '40대 중반, 책 더미 사이의 상인, 수수한 갈색 옷, 코끝에 걸친 안경, 여러 나라 말이 섞인 말투' });
  fig('pn_wynne', { name: '토머스 윈', title: '웰컴호에 탄 웨일스의 의사', st: 'ne', role: 'priest', born: 1627,
    look: '50대, 웨일스 사람다운 단단한 몸, 소매를 걷은 검은 옷, 식초 냄새 나는 손수건, 지친 눈' });
  fig('pn_holme', { name: '토머스 홈', title: '펜실베이니아 측량 총감', st: 'ne', role: 'noble', born: 1624,
    look: '50대 후반, 흰 머리, 햇볕에 그을린 얼굴, 어깨에 멘 측량 사슬, 손에 둘둘 만 도면' });
  fig('pn_tamanend', { name: '타마넨드', title: '레나페(델라웨어) 사람들의 추장', st: 'an', role: 'native', born: 1628,   // 태어난 해는 알려져 있지 않다 — 어림
    look: '50대, 곧은 등, 어깨에 두른 사슴 가죽 망토, 이마에 두른 조개 구슬 띠, 느리고 무게 있는 말투' });
  fig('pn_pastorius', { name: '프란츠 다니엘 파스토리우스', title: '프랑크푸르트의 법률가 · 독일 사람들의 대리인', st: 'ne', role: 'noble', born: 1651,
    look: '30대 초반, 마른 얼굴에 학자의 눈, 단정한 검은 옷과 흰 깃, 라틴어·독일어·영어가 뒤섞인 공책' });
  fig('pn_graeff', { name: '아브라함 오프 덴 흐라프', title: '크레펠트의 리넨 직공', st: 'ne', role: 'merchant', born: 1649,
    look: '30대, 굵은 손마디, 실밥이 묻은 갈색 조끼, 말수 적고 곧은 얼굴' });
  fig('pn_hanne', { name: '크레펠트의 아이 핸네', title: '직공의 딸', st: 'ne', role: 'peasant', g: 'f', fiction: true,
    look: '열 살 남짓한 아이, 흰 머릿수건, 양모 숄, 품에 안은 작은 물레 바퀴' });
  G.PENN_FIGS = ['pn_penn', 'pn_furly', 'pn_wynne', 'pn_holme', 'pn_tamanend', 'pn_pastorius', 'pn_graeff', 'pn_hanne'];

  if (G.ITEMS && G.ITEM) {
    var add = function (it) { if (!G.ITEM[it.id]) { G.ITEMS.push(it); G.ITEM[it.id] = it; } };
    add({ id: 'pn_pamphlet', name: '「펜실베이니아 이야기」 꾸러미', kind: 'special', price: 0, reg: [], rare: true, noSell: true,
      desc: '윌리엄 펜이 새 식민지를 알리려 찍은 소책자 한 꾸러미. 땅값과 법, 종교의 자유를 적었다. 암스테르담의 벤저민 펄리에게 가면 네덜란드어와 독일어로 옮겨 라인 강 마을들에 돌린다. 팔 수 없다.' });
    add({ id: 'pn_krefeld', name: '크레펠트의 열세 가족', kind: 'special', price: 0, reg: [], rare: true, noSell: true,
      desc: '라인 강가 크레펠트에서 온 리넨 직공 열세 집안, 서른세 사람. 메노파였다가 퀘이커가 된 이들이다. 연말까지 필라델피아에 내려 준다. 팔 수 없다.' });
    add({ id: 'pn_deed', name: '첫 구매자의 토지 증서', kind: 'keepsake', price: 0, gv: 35, reg: [], rare: true,
      desc: '1681년 런던에서 윌리엄 펜과 맺은 증서. 5천 에이커를 100파운드에, 덤으로 필라델피아 시내의 대지 한 필지. 펜의 서명 옆에 퀘이커식으로 「첫째 달」이라고 날짜가 적혀 있다.' });
    add({ id: 'pn_turf', name: '뉴캐슬의 흙 한 줌과 잔가지', kind: 'keepsake', price: 0, gv: 20, reg: [], rare: true,
      desc: '1682년 가을, 델라웨어 강가 뉴캐슬에서 요크 공의 관리들이 윌리엄 펜에게 땅을 넘기며 건넨 흙 한 줌과 잔가지, 강물 한 그릇. 펜이 그 가운데 조금을 덜어 바다의 손님에게 주었다.' });
    add({ id: 'pn_wampum', name: '느릅나무 아래의 조개 구슬 띠', kind: 'keepsake', price: 0, gv: 45, reg: [], rare: true,
      desc: '셰커맥슨의 큰 느릅나무 아래서 레나페 사람들이 건넨 왐펌 띠의 한 토막. 흰 조개 바탕에 두 사람이 손을 맞잡은 무늬가 보랏빛으로 들어 있다. 맹세도 하지 않았고 깨지지도 않은 약속이었다고, 훗날 유럽의 한 작가가 썼다.' });
    add({ id: 'pn_linen', name: '저먼타운의 리넨', kind: 'keepsake', price: 0, gv: 25, reg: [], rare: true,
      desc: '1683년 크레펠트에서 온 직공들이 새 마을 저먼타운에서 처음 짠 리넨 한 필. 가장자리에 세 잎 클로버 — 포도나무, 아마, 베틀 — 가 수놓여 있다.' });
  }

  G.BALANCE = G.BALANCE || {};
  G.BALANCE.penn = G.BALANCE.penn || {
    london: 38, amsterdam: 24, phila: 263,
    meet: { from: 16810304, to: 16820915 },          // ① 화이트홀의 빚 — 특허장(1681.3.4)부터 웰컴호가 떠날 때까지
    sail: { from: 16820801, to: 16820915 },          // ② 웰컴호 — 펜이 함께 건너 줄 배를 청한다
    pamphletTo: 16821231,                            //   소책자를 암스테르담의 펄리에게 가져다줄 기한
    deed: 1000,                                      //   5천 에이커 = 100파운드 → 금화
    due: 16830131, pay: 1200,                        //   웰컴호 호위 기한 · 삯
    sea: { pox: [10, -25] },                         // ③ 천연두 — [떠난 지 날, 이 경도보다 서쪽]
    herbs: 3, timber: 10, cloth: 10,                 //   약재 · 동굴 사람들의 집 · 레나페에게 줄 모직물
    penn: { from: 16821028, to: 16840811 },          // ④⑤ 펜이 필라델피아에 머문 때 (1684.8.12 잉글랜드로)
    krefeld: { from: 16830501, to: 16830720 },       // ⑥ 크레펠트의 열세 가족 — 콘코드호가 떠나기 전 (1683.7.24)
    krefeldTo: 16831231,
    petition: { from: 16880301, to: 16880630 },      // ⑦ 저먼타운의 청원 (1688.4.18)
    fame: { deed: 60, pamphlet: 80, pox: 100, arrive: 150, house: 80, elm: 200, krefeld: 150, petition: 150, ex: 100 },
    trust: { deed: 10, pamphlet: 8, pox: 10, arrive: 10, elm: 15, krefeld: 10 }
  };
})(window.G = window.G || {});
