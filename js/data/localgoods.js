/* 도시별 교역품 보정. 시세 수첩의 기존 순번을 보존하려고 식물 교역품 뒤에 읽는다. */
(function (G) {
  'use strict';
  var TG = G.TradeGoods;
  var porcelain = G.GOOD.porcelain;
  var celadon = {
    id: 'celadon', name: '고려 청자', cat: porcelain.cat, p: porcelain.p,
    life: porcelain.life, el: porcelain.el, noInvest: true, idx: G.GOODS.length
  };
  G.GOODS.push(celadon);
  G.GOOD.celadon = celadon;
  G.GOOD_DEMAND.celadon = Object.assign({}, G.GOOD_DEMAND.porcelain);

  // 기본 특산과 출자품 모두 해당 도시에서 그 물건이 나올 때만 바꾼다.
  // 개척으로 추첨 결과가 달라져도 다른 품목과 중계품은 그대로 둔다.
  var local = TG.localGoods = {
    18: { rice: 'wheat' },          // 보르도
    23: { olive: 'linen' },         // 앤트워프
    42: { olive: 'woolcloth' },     // 에든버러
    65: { olive: 'wool' },          // 비즈비
    67: { rice: 'iron' },           // 오슬로

    190: { porcelain: 'celadon' },  // 한양
    227: { porcelain: 'celadon' },  // 경주
    228: { palmoil: 'beans' },      // 평양
    337: { palmoil: 'hemp' },       // 영양

    3: { palmoil: 'timber' },       // 빌바오
    7: { palmoil: 'faience' },      // 세빌리아
    30: { palmoil: 'leathergoods' }, // 피렌체
    34: { palmoil: 'wheat' },       // 나폴리
    48: { coral: 'woolcloth' },     // 프랑크푸르트
    53: { coral: 'art' },           // 프라하
    75: { palmoil: 'wine' },        // 파마가스타
    97: { olive: 'timber' },        // 산호르헤
    103: { olive: 'fish' },         // 모잠비크
    108: { olive: 'fish' },         // 말린디
    112: { palmoil: 'leathergoods' }, // 이스탄불
    120: { palmoil: 'leathergoods' }, // 예루살렘
    179: { palmoil: 'silkraw' },    // 무창
    321: { palmoil: 'hides' },      // 유카기르 마을
    340: { olive: 'leathergoods' }, // 아그라
    345: { olive: 'cotton' }        // 참파네르
  };
  Object.keys(local).forEach(function (cid) {
    var c = G.CITY_DATA[cid];
    if (c) c.goods = c.goods.map(function (id) { return local[cid][id] || id; });
  });

  // 이미 산 짐과 매입 원가는 남긴다. 바뀐 가격은 다음 방문에 다시 기록한다.
  TG.migrateLocalGoods = function (s) {
    Object.keys(local).forEach(function (cid) {
      var row = s.ledger && s.ledger[cid];
      if (!row || !row.b) return;
      Object.keys(local[cid]).forEach(function (id) {
        if (row.b[id] == null) return; // 출자 전의 시세 기록은 그대로 둔다.
        delete row.b[id];
        if (row.s) {
          row.s[G.GOOD[id].idx] = null;
          row.s[G.GOOD[local[cid][id]].idx] = null;
        }
      });
    });
    // 상선대가 다음에 살 품목만 바꾸고 항해 중인 화물은 유지한다.
    (s.squads && s.squads.list || []).forEach(function (q) {
      var r = q && q.route;
      if (!r) return;
      if (local[r.a] && local[r.a][r.ga]) r.ga = local[r.a][r.ga];
      if (local[r.b] && local[r.b][r.gb]) r.gb = local[r.b][r.gb];
    });
  };

  var names = {
    en: 'Goryeo Celadon', ja: '高麗青磁', 'zh-Hans': '高丽青瓷', 'zh-Hant': '高麗青瓷',
    es: 'Celadón de Goryeo', pt: 'Celadon de Goryeo', fr: 'Céladon de Goryeo',
    de: 'Goryeo-Seladon', vi: 'Gốm men ngọc Goryeo'
  };
  if (G.I18N) Object.keys(names).forEach(function (lang) {
    G.I18N.add(lang, { good: { celadon: names[lang] } });
  });
})(window.G = window.G || {});
