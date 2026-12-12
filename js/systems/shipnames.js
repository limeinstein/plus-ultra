/* 배 이름 붙이기 (G.ShipNames) — 자료: js/data/shipnames.js — 2026-12-13
   G.ShipNames.suggest(c): 조선소에서 새 배를 살 때 처음 들어 있는 이름.
     · 조선·동아시아 나라 제독(G.NATIONS[*].feast 고장 — 지금은 조선)이면 어디서 사든 제 나라 이름
     · 그 밖의 제독은 동아시아(조선·일본·명·대월) 조선소에서 사면 그 고장 이름, 다른 곳에서는 제 나라 이름(잉글랜드·네덜란드·오스만), 이베리아는 예전 목록
   천자문·천간 이름은 함대·도크에 이미 있는 글자를 건너뛰어 「몇 번째 배」인지 이어진다. 같은 이름은 피한다. */
(function (G) {
  'use strict';
  var U = G.U, SN = G.ShipNames = {};
  function S() { return G.Game && G.Game.state; }
  function D() { return G.SHIP_NAME_SETS; }
  /** 함대와 모든 도크에 있는 배 이름 */
  function used() {
    var s = S(), out = {}; if (!s) return out;
    (s.fleet && s.fleet.ships || []).forEach(function (sh) { out[sh.name] = 1; });
    Object.keys(s.moored || {}).forEach(function (k) { (s.moored[k] || []).forEach(function (sh) { out[sh.name] = 1; }); });
    return out;
  }
  SN.used = used;
  /** 이 도시 조선소의 고장: 'KR' 'JP' 'CN' 'VN' (그 밖은 null) */
  SN.regionOf = function (c) {
    if (!c) return null;
    if (c.style === 'kr') return 'KR';
    if (c.style === 'jp') return 'JP';
    if (c.style === 'cn') return c.nation === '대월' ? 'VN' : 'CN';
    return null;
  };
  function nextOf(list, make, u) { for (var i = 0; i < list.length; i++) { var n = make(list[i]); if (!u[n]) return n; } return null; }
  function pickFree(cands, u) { var free = cands.filter(function (n) { return n && !u[n] && n.length <= 12; }); return free.length ? U.pick(free) : null; }
  /** 고장(KR·JP·CN·VN)의 이름 하나 */
  SN.eastName = function (reg, c) {
    var d = D()[reg], u = used(); if (!d) return null;
    var kind = U.rand();
    if (reg === 'KR') {
      var base = c && c.style === 'kr' && c.port && U.chance(0.5) ? c.name : U.pick(d.bases);
      if (kind < 0.3) return pickFree(d.beasts, u) || SN.eastName(reg, null);                                        // 사신·영물
      if (kind < 0.5) return nextOf(d.thousand, function (ch) { return ch + '자'; }, u);                                // 천자·지자·현자 … (나라 배의 순번)
      if (kind < 0.65) return nextOf(d.thousand, function (ch) { return base + ' ' + ch + '자'; }, u);                  // 통영 지자
      if (kind < 0.75) return nextOf(d.stems, function (ch) { return base + ' ' + ch; }, u);                            // 좌수영 병 (천간 순번)
      if (kind < 0.9) return pickFree(d.ports.map(function (p) { return p + ' ' + U.pick(d.clans) + '선'; }), u);     // 강경 김씨선 (포구·선주)
      return pickFree(d.shrines, u);                                                                                     // 배서낭
    }
    if (reg === 'JP') return pickFree(d.heads.map(function (h) { return h + d.tail; }), u);
    if (reg === 'CN') {
      if (kind < 0.3) return pickFree(d.beasts, u);
      if (kind < 0.6) return pickFree(d.lucky, u);
      if (kind < 0.85) return pickFree(d.ports.map(function (p) { return p + ' ' + U.pick(d.lucky); }), u);
      return nextOf(d.thousand, function (ch) { return ch + '자'; }, u);
    }
    if (reg === 'VN') return pickFree(kind < 0.6 ? d.lucky : d.ports.map(function (p) { return p + ' ' + U.pick(d.lucky); }), u);
    return null;
  };
  /** 조선소 c에서 새 배를 살 때의 이름 */
  SN.suggest = function (c) {
    var s = S(), nat = s && s.player && s.player.nation, N = G.R && G.R.myNation ? G.R.myNation() : null;
    var mine = N && N.feast;   // 동아시아 나라의 제독: 어디서든 제 나라 이름
    var reg = mine || SN.regionOf(c), name = null;
    if (reg) name = SN.eastName(reg, c);
    if (!name && N && D()[nat] && D()[nat].length) name = pickFree(D()[nat], used());
    return name || U.pick(G.SHIP_NAMES);
  };
})(window.G = window.G || {});
