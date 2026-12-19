/* 교역소: 구입, 매각, 회화, 값 깎기 */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R, C = G.Scenes.city;
  function S() { return G.Game.state; }
  var T = { title: '교역소', icon: 'scales', paint: 'trade' };
  C.B.trade = T;
  var GOOD_COL = { food: '#c9a860', drink: '#8a2a3a', spice: '#b5652a', lux: '#5a3a24', fiber: '#e8e0cc', cloth: '#6a4a9a', ore: '#6a6a70', metal: '#e0c050', gem: '#3a8a9a', craft: '#9a6a4a', arms: '#3a3a44', misc: '#7a8a4a' };
  G.goodDot = function (id) {
    var g = G.GOOD[id], key = g && G.Img && G.Img.chain.good ? G.Img.pick(G.Img.chain.good(g)) : null;
    if (key) return '<span class="goodico pic"><img src="' + G.Img.src(key) + '" alt=""></span>';
    return '<span class="goodico" style="background:' + (GOOD_COL[g.cat] || '#888') + '"></span>';
  };

  function keeper() { return C.npc('trader', '교역소 주인'); }
  T.resident = keeper;
  // 팔거나 새로 살 교역품에 기대지 않고, 실제 실어 둔 식량·물을 먼저 살핀다.
  T.checkSupply = async function (c) {
    var f = S().fleet, H = C.B.harbor;
    if (!c.port || !f.ships.length || !f.crew || !H || !H.supply) return;
    var use = R.dailyUse(), food = Math.floor(f.food / use + 1e-6), water = Math.floor(f.water / use + 1e-6);
    var limit = G.BALANCE.tradeSupplyDays;
    if (Math.min(food, water) > limit) return;
    var go = await C.mateAsk('제독, 실어 둔 식량은 ' + food + '일분, 물은 ' + water + '일분입니다. 보급이 ' + limit + '일분 이하라 교역품부터 채우면 보급할 자리가 모자랄 수 있습니다. 먼저 보급하시겠습니까?',
      [{ label: '먼저 보급한다', value: true }, { label: '교역을 계속한다', value: false }], R.purser() ? 'purser' : 'first');
    if (go) await H.supply(c);
  };
  async function blocked(c, id, side) {
    var why = G.Sakoku && G.Sakoku.tradeBlock(c, id, side);
    if (!why && id && side === 'buy' && G.Prohibition) why = G.Prohibition.buyBlock(c, id);   // 금주령: 술은 들이지 않는다 (js/systems/prohibition.js)
    if (!why) return false;
    await C.say(keeper(), why); return true;
  }
  T.enter = async function (c) {
    var cur = C.current(), mk0 = R.market(c.id); cur.talked = false;
    // 같은 날 다시 들어와도 값 깎기를 새로 굴릴 수 없다 (나갔다 들어오기만 하면 되던 것)
    // 들어갈 때마다 하루가 흘러 날짜만으로는 막히지 않던 것 — 이번 입항(R.sameStay)이면 이어 쓴다 (QA 2026-10-23)
    var same = mk0.hag && R.sameStay(mk0.hag.day, mk0.hag.pv);
    cur.haggle = same ? mk0.hag.h : null;
    cur.hagN = same ? (mk0.hag.n || (mk0.hag.h ? 99 : 0)) : 0;   // 이번에 이 교역소에서 흥정한 횟수 (회계 단계만큼 할 수 있다 — 일괄 거래 흥정과 나눠 쓴다)
    if (G.Ledger) G.Ledger.record(c);
    await T.checkSupply(c);
    var lv = C.langLv(c);
    await C.say(keeper(), lv === 0 ? '어서 오게. 무엇을 찾나?' : C.hail(c, 'trade', ['어서 오게. 좋은 물건이 들어와 있다네.', '어서 오게! 오늘은 무엇을 사겠나?', '팔 물건이 있으면 보여 주게.']));
    if (G.Escort) { try { await G.Escort.atTrade(c); } catch (e) { console.error(e); } }   // 가끔 상인이 다가와 호위를 청한다
  };
  T.sub = function (c) { var m = R.market(c.id); return m.ev ? '시세: ' + m.ev : ''; };
  T.help = function () { return '물건을 사고팝니다'; };
  T.menu = function (c) {
    var cur = C.current(), h = cur && cur.haggle;
    var iv = R.investTick(c), lv = R.investLv(c.id), div = Math.floor(iv.div);
    var debts = G.Quest ? G.Quest.debtAt(c) : [];
    return [
      { label: '구입', transaction: true, icon: 'coin', onClick: function () { return T.buy(c); } },
      { label: '매각', sales: true, manual: true, icon: 'sack', sub: R.cargoQty() ? R.cargoQty() + '통' : '', onClick: function () { return T.sell(c); } },
      c.port ? { label: '보급', work: 'free', icon: 'bread', sub: '식량·물을 먼저 싣는다', onClick: function () { return C.B.harbor.supply(c); } } : null,
      { label: '투자', transaction: true, icon: 'seal', sub: lv ? '출자 ' + lv + '등급' + (div >= 1 ? ' · 배당 ' + U.num(div) + '닢' : '') : '', onClick: function () { return T.invest(c); } },
      G.VoyagePlans ? { label: '탐험·교역 계획', work: 'free', icon: 'map', sub: '거래처 정보·역사적 교역 기회', onClick: function () { return G.VoyagePlans.open(); } } : null,
      { label: '회화', work: 'chat', icon: 'people', onClick: function () { return T.talk(c); } },
      { label: '시세', icon: 'chart', sub: R.market(c.id).ev ? R.market(c.id).ev : '품목 갈래별 값', onClick: function () { return T.quotes(c); } },
      { label: R.purser() ? '값 후려치기' : '값 깎기', icon: 'scales', sub: h ? (h.ok ? '성공' : '실패') : (T.hagLeft(c) < T.hagMax() ? '남은 흥정 ' + T.hagLeft(c) + '번' : R.purser() ? '경리 ' + R.purser().name : G.Court && G.Court.haggle(c) ? '귀족의 권한' : G.Acct && T.hagMax() > 1 ? '흥정 ' + T.hagMax() + '번' : ''), dim: !!h, onClick: function () { return T.haggle(c); } },
      G.BlackMarket && G.BlackMarket.menuItem(c),
      debts.length ? { label: '빚을 받으러 간다', icon: 'scroll', sub: debts[0].who, onClick: function () { return T.debt(c, debts[0]); } } : null,
      G.Escort ? G.Escort.menuItem(c) : null     // 호위를 청하는 상인 · 호위 중인 상인 (js/systems/escort.js)
    ];
  };
  T.panel = function () { return G.Info.fleetPanel({ compact: true }); };

  function where(b) {
    if (!b) return '<span class="muted">—</span>';
    var ag = b.age;
    return U.num(b.price) + ' <small class="muted">' + G.CITY_DATA[b.city].name + (ag > 60 ? ' · ' + ag + '일 전' : '') + '</small>';
  }
  function hag() { var cur = C.current(); return cur && cur.haggle && cur.haggle.ok && cur.haggle.buy ? cur.haggle : null; }   // 값 깎기에 성공했을 때만
  // 값 깎기는 사는 값을 올리거나 파는 값을 내리는 일이 없다 (예전: 실패 벌칙 ×1.03이 「후려쳤더니 값이 오른」 것처럼 보였다)
  function duty(c) { return G.Court ? G.Court.duty(c) : 0; }   // 면세증: 그 나라 항구에서 관세만큼 싸게 사고 비싸게 판다 (js/systems/court.js)
  /** 유럽 시장의 시대 수요 꼬리표 (js/systems/era.js) — 오르면 ▲, 내리면 ▼ */
  function eraTag(c, id) {
    if (!G.Era) return '';
    var v = G.Era.mult(c, id); if (v < 1.15 && v > 0.87) return '';
    var nt = G.Era.marketNote ? G.Era.marketNote(c, id) : (G.ERA_DEMAND[id] || {}).note || '';
    return ' <span class="tag ' + (v >= 1 ? 'era-up' : 'era-down') + '" title="' + U.esc('이 시장의 시대 수요 ×' + v.toFixed(2) + (nt ? ' — ' + nt : '')) + '">시대 ' + (v >= 1 ? '▲' : '▼') + '</span>';
  }
  function supplyCell(c, id) {
    var info = R.supplyInfo(c, id);
    if (!info.cap) return '<span class="muted">거래 중단</span>';
    return '<b>' + info.qty + '</b><small class="muted" style="display:block;white-space:nowrap" title="' +
      U.esc('공급 한도 ' + info.cap + '통 · 가득 회복까지 ' + info.fullDays + '일. 날짜가 지나야 입하하며, 같은 날 재방문으로 새 물량이 생기지 않습니다.') + '">하루 +' + info.perDay.toFixed(1) + '통</small>';
  }
  function sourceTag(c, id) {
    var k = G.Era && G.Era.source ? G.Era.source(c, id) : 1;
    if (k > 1.15) return ' <span class="tag era-up" title="산지의 전란·교역 독점으로 공급이 줄어 매입가가 높고 재고가 적다. 중계항도 영향을 받는다.">공급 부족</span>';
    if (k < 0.9) return ' <span class="tag era-down" title="수출 생산이 늘어 매입가가 내리고 재고가 넉넉해졌다.">생산 확대</span>';
    return '';
  }
  /** 살아 있는 경제의 꼬리표 (js/systems/economy.js · js/data/econ.js): 세상의 시장 사건 ▲▼ */
  function evTag(c, id) { return (G.Econ ? G.Econ.tag(c, id) : '') + (G.TradeFleet ? G.TradeFleet.tag(c, id) : ''); }   // + 교역 항로의 상선대 ▼▲ (js/systems/tradefleets.js)
  function relayTag(c, id) {
    if (!R.isRelay(c, id)) return '';
    var rise = Math.round(R.buyRise(c, id) * 100), k = G.BALANCE.relay.pressure;
    var note = '산지 ' + G.TradeGoods.originRegions(id).join('·') + '에서 들여온 물건입니다. 많이 사면 다음 매입가가 오릅니다. 중계품 인상분은 ' + k.halfDays + '일마다 절반으로 줄어듭니다.';
    return ' <span class="tag relay" title="' + U.esc(note) + '">중계' + (rise ? ' · 품귀 +' + rise + '%' : '') + '</span>';
  }
  /** 이 물건이 가장 비싸게 팔리는 지역들 (산지에서 먼 곳): [{r, m}] 큰 순 */
  function farRegions(id, c) {
    var L = G.REGIONS.map(function (n, r) { return { r: r, m: R.regionalMult(id, r) }; });
    if (c && G.Frontier && G.Frontier.heard) { var H = L.filter(function (x) { return x.r !== c.region && G.Frontier.heard(c, x.r); }); L = H.length ? H : L.filter(function (x) { return x.r === c.region; }); }   // 이 도시 상인이 아는 곳만 (제 고장 문화권은 빼고, 항로가 알려지기 전의 일본·명·인도·아메리카는 말하지 않는다)
    return L.sort(function (a, b) { return b.m - a.m; });
  }
  T.farRegions = farRegions;
  /** 구입 창: 이 고장 특산물이면 「특산」 — 멀리 가면 몇 배에 팔리는지 */
  function specTag(c, id) {
    if (!R.sells(c, id) || R.isRelay(c, id)) return '';
    var fr = farRegions(id, c), x = fr[0].m / 0.62;
    if (x < 1.5) return ' <span class="tag spec" title="이 고장에서 나는 물건이라 싸고 재고가 넉넉하다. 어디서나 흔한 물건이라 멀리 가져가도 크게 남지는 않는다.">특산</span>';
    return ' <span class="tag spec" title="' + U.esc('이 고장에서 나는 물건이라 싸고 재고가 넉넉하다. 산지에서 먼 ' + fr.slice(0, 2).map(function (x) { return G.REGIONS[x.r]; }).join('·') + '에서는 산지 값의 약 ' + x.toFixed(1) + '배에 팔린다 (시세·사건에 따라 다름).') + '">특산 ×' + x.toFixed(1) + '</span>';
  }
  /** 매각 창: 산지에서 먼 곳이면 「귀함」, 그 물건이 나는 고장이면 「산지」 */
  function rareTag(c, id) {
    if (R.isRelay(c, id)) return '';
    if (R.sells(c, id)) return ' <span class="tag cheap" title="이 물건이 나는 고장이라 흔하다 — 팔아도 헐값이고, 조금만 팔아도 값이 곤두박질친다.">산지</span>';
    var m = R.regionalMult(id, c.region);
    return m >= 1.6 ? ' <span class="tag rare" title="' + U.esc('산지에서 멀리 떨어진 고장이라 이 물건이 귀하다 — 기준 값의 약 ' + m.toFixed(1) + '배') + '">귀함</span>' : '';
  }
  /** 이 시장이 값이 무너지기 전에 더 받아 줄 양 (포화 1까지) — 모자람 사건이 있으면 그 모자란 양도 */
  function demandCell(c, id, parts) {
    var mk = R.market(c.id), sat = mk.g[id] ? mk.g[id].sat : 0, cap = R.satCap(c, id);
    var need = G.Econ ? G.Econ.needAt(c, id) : 0;
    if (need >= 10) return '<span class="up" title="세상의 시장 사건으로 이 물건이 모자라다 — 그만큼 채워질 때까지 값이 높다">모자람 ' + U.num(Math.round(need / 10) * 10) + '통</span>';
    // 여러 산지가 섞이면 실제로 넘기는 순서에 맞춰 직송분만 더 받아 준다.
    var left = Math.max(0, cap * (1 - sat)), room = 0;
    parts.forEach(function (part, i) {
      var load = R.marketLoad(1, part.direct ? 1 : 0);
      var n = Math.min(i === parts.length - 1 ? Infinity : part.q, left / load);
      room += n; left = Math.max(0, left - n * load);
    });
    room = Math.round(room / 10) * 10;
    var lbl = sat >= 1 ? '<span class="up" title="이미 받아 줄 양을 넘었다 — 팔수록 값이 무너진다">넘침</span>' : sat >= 0.5 ? '<span class="muted" title="최근 이 물건이 많이 들어왔다">많음 · 약 ' + U.num(room) + '통</span>' : '<span title="이만큼까지는 값이 완만하게 떨어지고, 넘기면 폭락한다">약 ' + U.num(room) + '통</span>';
    return lbl;
  }
  function relK(c, k) { return G.Rel ? G.Rel.priceK(c, k) : 1; }   // 나라 사이의 관계: 동맹·우호면 이득, 냉랭하면 손해 (js/systems/relations.js)
  function buyP(c, id) { var p = R.buyPrice(c, id); var h = hag(), d = duty(c); if (d) p = Math.max(1, Math.round(p * (1 - d))); var rk = relK(c, 'buy'); if (rk !== 1) p = Math.max(1, Math.round(p * rk)); return h ? Math.max(1, Math.round(p * Math.min(1, h.buy))) : p; }
  // 파는 값 웃돈은 이 도시가 팔지 않는 물건(들여온 물건)에만 — 깎아서 산 그 자리 물건을 웃돈 받고 되팔아 남기던 것을 막는다
  function sellP(c, id) { if (G.Prohibition && G.Prohibition.zero(c, id)) return 0;   // 금주령: 술은 0닢
    var p = R.sellPrice(c, id); var h = hag(), d = duty(c); p = h && !R.sells(c, id) ? Math.round(p * Math.max(1, h.sell)) : p;
    if (d && !R.sells(c, id)) p = Math.round(p * (1 + d));
    var rk = relK(c, 'sell'); if (rk !== 1) p = Math.max(1, Math.round(p * rk));
    var cg = S().fleet.cargo[id]; if (G.Cargo && cg) p = Math.max(1, Math.round(p * G.Cargo.fresh(id, cg)));   // 오래 묵은 먹을거리·향신료는 값이 떨어진다
    return p; }
  /** 이 도시에서 산 몫 {q, cost} (없으면 null) — 그 몫은 산 값보다 비싸게 팔 수 없다 */
  function ownLot(c, id) { var cg = S().fleet.cargo[id]; if (!cg) return null; var o = R.cargoLots(cg)[c.id]; return o && o.q > 0 ? o : null; }
  T.ownLot = ownLot;
  function keepHag(c, h) { var cur = C.current(); R.market(c.id).hag = { day: R.S().day, pv: R.stayNo(), h: h, n: cur ? cur.hagN || 0 : 0 }; return h; }
  /** 흥정 횟수: 회계 단계에 따라 (G.Acct.tries) · 오늘 남은 횟수 */
  T.hagMax = function () { return G.Acct ? G.Acct.tries() : 1; };
  T.hagLeft = function (c) { var cur = C.current(); return Math.max(0, T.hagMax() - ((cur && cur.hagN) || 0)); };
  T.buyP = buyP; T.sellP = firstPrice;

  /** 구입·매각 표: 줄을 누르면 그 품목 하나를 사고팔고, 왼쪽 네모를 누르면 일괄 거래에 고른다 */
  function pickWire(el, w, sel, onPick, unit) {
    U.$$('tr.click', el).forEach(function (tr) {
      tr.onclick = function (e) { if (e && e.target && e.target.closest && e.target.closest('td.pick')) return; onPick(tr.dataset.id); w.close('pick'); };
    });
    U.$$('input.bpick', el).forEach(function (cb) { cb.onclick = function (e) { e.stopPropagation(); sel[cb.dataset.id] = cb.checked; }; });
    U.$$('td.pick', el).forEach(function (td) { td.onclick = function (e) { if (e.target === td) { var cb = td.querySelector('input'); cb.checked = !cb.checked; sel[cb.dataset.id] = cb.checked; cb.dispatchEvent(new Event('change')); } }; });
    // 전체 선택·전체 해제·찾기 (2026-10-28): 모두 고른 뒤 팔지 않을 것만 끄고 「고른 것 한꺼번에」
    var bar = el.querySelector('.ck-bar');
    if (bar) UI.checkTools(bar, {
      rows: function () { return U.$$('tr.click', el); }, box: function (r) { return r.querySelector('input.bpick'); },
      text: function (r) { var g = G.GOOD[r.dataset.id]; return g ? g.name + ' ' + (G.GOOD_CATS[g.cat] || '') : ''; }, placeholder: '품목·분류로 찾기', unit: unit || '가지',
      onSet: function (b, v) { sel[b.dataset.id] = v; }
    });
  }

  // ---------------------------------------------------------------- buy
  T.buy = async function (c) {
    if (await blocked(c, null, 'buy')) return;
    var s = S(), sel = {};
    for (;;) {
      // 이 항구에 직접 심은 특산물은 신대륙 교역이 열리기 전에도 바로 살 수 있다.
      var planted = G.PlantTrade ? G.PlantTrade.planted(c) : [];
      var goods = R.cityGoods(c).filter(function (id) {
        var g = G.GOOD[id];
        return g && (!g.nw || c.region === 10 || s.date.y >= 1520 || planted.indexOf(id) >= 0);
      });
      var rows = goods.map(function (id) {
        var g = G.GOOD[id], have = s.fleet.cargo[id] ? s.fleet.cargo[id].q : 0;
        var bs = G.Ledger ? G.Ledger.bestSell(id, c.id) : null, gain = bs ? bs.price - buyP(c, id) : null;
        var relay = relayTag(c, id), ban = G.Prohibition && G.Prohibition.banned(c, id);   // 금주령에 걸린 술은 비활성 (누를 수 없다)
        return (ban ? '<tr class="muted" style="opacity:.55" data-id="' + id + '"><td></td>' : '<tr class="click" data-id="' + id + '"><td class="pick"><input type="checkbox" class="bpick" data-id="' + id + '"' + (sel[id] ? ' checked' : '') + ' title="골라서 한꺼번에 산다"></td>') + '<td>' + G.goodDot(id) + '<b>' + g.name + '</b>' + (ban ? G.Prohibition.buyTag(c, id) : '') + relay + specTag(c, id) + (G.Fad && G.Fad.at(c, id) ? ' <span class="tag" title="유행하는 물건 — 값이 뛰었다">유행</span>' : '') + eraTag(c, id) + sourceTag(c, id) + evTag(c, id) + '</td><td class="muted">' + G.GOOD_CATS[g.cat] + (G.Cargo ? ' <small title="1통의 무게 — 배가 버티는 무게에 들어간다">· 무게 ' + G.Cargo.wt(id) + '</small>' : '') + '</td><td class="num">' + U.num(buyP(c, id)) + '</td><td class="num">' + supplyCell(c, id) + '</td><td class="num">' + (have || '') + '</td>' +
          '<td class="num wrap">' + where(bs) + '</td><td class="num ' + (gain > 0 ? 'down' : 'up') + '">' + (gain == null ? '' : (gain > 0 ? '+' : '') + U.num(gain)) + '</td></tr>';
      }).join('');
      var html = '<div class="flex" style="margin-bottom:10px;font-size:17px"><span>소지금 <b>' + U.num(s.player.gold) + '</b>닢</span><span class="right">적재 여유 <b>' + Math.max(0, Math.floor(R.freeVol())) + '</b>통' + (G.Cargo ? ' · 무게 여유 <b>' + Math.max(0, Math.floor(G.Cargo.wfree())) + '</b>' : '') + ' · 품목 ' + Object.keys(s.fleet.cargo).length + '/' + R.maxKinds() + '</span></div>' +
        '<div class="ck-bar"></div><div class="ck-scroll"><table class="tbl"><tr><th title="골라서 한꺼번에 산다">✓</th><th>품목</th><th>분류</th><th class="num">가격(1통)</th><th class="num">재고</th><th class="num">보유</th><th class="num">알려진 최고 매각가</th><th class="num">1통 이익</th></tr>' + rows + '</table></div>' +
        (hag() ? '<div class="good-text" style="margin-top:8px">값 깎기에 성공해 ' + Math.round((1 - hag().buy) * 100) + '% 싸게 살 수 있습니다.</div>' : '') +
        (duty(c) ? '<div class="good-text" style="margin-top:6px">면세증 — 관세 없이 ' + Math.round(duty(c) * 100) + '% 싸게 삽니다. 들여온 물건은 ' + Math.round(duty(c) * 100) + '% 비싸게 팝니다.</div>' : '') + (G.Rel ? G.Rel.tradeNote(c) : '');
      var picked = null;
      var win = UI.window({ title: '구입 — ' + c.name, icon: 'coin', width: 1080, html: html,
        help: '입하는 품목마다 다릅니다. 일반품은 빠르게, 희귀품은 천천히 회복합니다. 생산시설·상관 투자로 공급을 늘릴 수 있습니다. 매각가는 들러 본 교역소의 기록입니다. 교역소에 들를 때마다 시세 수첩이 새로 적힙니다.' + (R.cityGoods(c).some(function (id) { return R.isRelay(c, id); }) ? ' 「중계」는 이 항구가 먼 산지에서 들여온 물건이라 산지보다 비쌉니다.' : '') + ' 「특산 ×N」은 이 고장 산물 — 산지에서 먼 곳에서는 약 N배에 팔립니다. ▲▼는 세상의 시장 사건(가뭄·전쟁·풍작…)으로 모자라거나 넘치는 물건입니다.',
        buttons: [{ label: '고른 것 한꺼번에 산다', value: 'batch', cls: 'green', icon: 'coin' }, { label: '입하를 기다린다 (' + G.BALANCE.commerce.supplyWaitDays + '일)', value: 'wait' }, { label: '돌아간다', value: null }],
        onBuild: function (el, w) { pickWire(el, w, sel, function (id) { picked = id; }); } });
      var v = await win.result;
      if (v === 'wait') {
        if (!(await UI.confirm('입하를 기다리며 ' + G.BALANCE.commerce.supplyWaitDays + '일을 보냅니다. 그동안 급료와 왕명 기한도 흐릅니다.', '기다린다', '그만둔다'))) continue;
        var msgs = []; await UI.fade(async function () { msgs = await G.Game.passDays(G.BALANCE.commerce.supplyWaitDays, true); });
        (msgs || []).forEach(function (m) { UI.toast(m.text, m.icon); }); G.Game.refreshHud();
        if ((s.life && s.life.end) || (G.EraEnd && G.EraEnd.over(s))) return;
        continue;
      }
      if (v === 'batch') {
        var bs2 = Object.keys(sel).filter(function (id) { return sel[id] && goods.indexOf(id) >= 0; });
        if (!bs2.length) { UI.toast('한꺼번에 살 품목을 먼저 고르십시오 (줄 왼쪽의 네모를 누름).', 'info', 4200); continue; }
        if (await T.batch(c, 'buy', bs2)) sel = {};
        continue;
      }
      if (v !== 'pick' || !picked) return;
      await buyOne(c, picked);
    }
  };
  /** 짐칸이 꽉 찼을 때: 식량·물·자재를 덜어 자리를 만들지 묻고, 그러면 보급 창을 연다. 덜어 냈으면 true */
  async function offerUnload(c, want) {
    var f = S().fleet, prov = Math.floor(f.food + f.water + (f.mat || 0)), H = G.Scenes.city.B.harbor;
    if (!c.port || !H || !H.supply || prov < 1) return false;
    var r = G.BALANCE && G.BALANCE.supplyRefund != null ? G.BALANCE.supplyRefund : 0.5;
    var go = await C.mateAsk('제독, 짐칸이 꽉 찼습니다. 실어 둔 식량·물·자재(' + U.num(prov) + '통)를 조금 내려 자리를 만들까요? 내린 것은 이 항구 보급값의 ' + Math.round(r * 100) + '%에 되팝니다.',
      [{ label: '식량·물을 줄인다', value: true }, { label: '그만둔다', value: false }]);
    if (!go) return false;
    var res = await H.supply(c, { need: want });
    return !!(res && res.down && res.down.length && R.free() > 0);
  }
  T.offerUnload = offerUnload;
  async function buyOne(c, id) {
    if (await blocked(c, id, 'buy')) return;
    var s = S(), g = G.GOOD[id], price = buyP(c, id), f = s.fleet;
    if (!f.cargo[id] && Object.keys(f.cargo).length >= R.maxKinds()) { await C.say(keeper(), '자네 배에는 더 이상 다른 종류의 짐을 실을 곳이 없어 보이는군. (품목 ' + R.maxKinds() + '종까지)'); return; }
    var stock = R.supply(c, id), free = G.Cargo ? G.Cargo.room(id) : Math.max(0, R.free()), byGold = Math.floor(s.player.gold / price);
    var mx = Math.min(stock, free, byGold);
    if (mx <= 0) {
      // 짐칸(또는 무게)이 꽉 찼으면: 식량·물·자재를 덜어 자리를 만들 수 있게 보급 창을 바로 연다 (js/city/harbor.js H.supply)
      if (!free && stock > 0 && byGold > 0 && await offerUnload(c, Math.min(stock, byGold))) return buyOne(c, id);
      if (!free && G.Cargo && G.Cargo.heavyBound(id)) await C.mate('제독, 짐칸은 남았지만 배가 더 무게를 버티지 못합니다. ' + g.name + U.jx(g.name, '은/는') + ' 1통에 무게 ' + G.Cargo.wt(id) + '입니다.');
      else if (!free) await C.mate('제독, 더 이상 실을 여유가 없습니다.');
      else if (!byGold) await C.say(keeper(), '가난한 사람에게는 볼일 없네!');
      else await C.say(keeper(), '미안하네, 지금 물건이 떨어지고 없네.');
      return;
    }
    if (G.Slave && G.Slave.is(id) && !(await G.Slave.confirm(c))) return;   // 노예 무역: 처음에는 부관이 말린다
    var q = await UI.number({ title: g.name + ' 구입', text: '1통에 금화 ' + U.num(price) + '닢. 몇 통 사겠습니까?' + (G.Cargo && G.Cargo.heavyBound(id) && free <= Math.min(stock, byGold) ? ' (무게 ' + G.Cargo.wt(id) + ' — 배가 버티는 무게까지 ' + free + '통)' : ''), min: 1, max: mx, value: mx, unit: '통',
      info: function (n) { return '합계 금화 <b>' + U.num(n * price) + '</b>닢 · 남는 돈 ' + U.num(s.player.gold - n * price) + '닢'; } });
    if (!q) return;
    applyBuy(c, id, q, price);
    UI.toast(g.name + ' ' + q + '통을 샀다. (금화 ' + U.num(q * price) + '닢)', 'coin');
    if (G.Audio) G.Audio.sfx('coin');
    G.Game.refreshHud();
    var ds = G.Disc.checkTrade(id, c);
    for (var i = 0; i < ds.length; i++) await G.Disc.find(ds[i], 'trade');
  }
  /** 값을 치르고 짐칸에 싣는다 (낱개 구입·일괄 구입이 함께 쓴다) */
  function applyBuy(c, id, q, price) {
    var s = S(), f = s.fleet;
    s.player.gold -= q * price;
    var cg = f.cargo[id];
    if (cg) { R.addCargoLot(cg, c.id, q, price); cg.cost = Math.round((cg.cost * cg.q + price * q) / (cg.q + q)); cg.d = Math.round((cg.d * cg.q + s.day * q) / (cg.q + q)); cg.q += q; }   // 산 곳마다 따로 적는다 (R.cargoLots)
    else { f.cargo[id] = { q: q, cost: price, from: c.id, d: s.day }; R.cargoLots(f.cargo[id]); }
    if (id === 'timber' && G.Ships) G.Ships.noteTimber(c, q, cg ? cg.q - q : 0);     // 목재는 산지를 적어 둔다 (조선소에서 쓴다)
    R.onBuy(c, id, q);
    s.stats.trades++;
    if (G.Growth) G.Growth.buy(q * price);   // 거래 경험 (js/systems/growth.js)
    if (G.Slave && G.Slave.is(id)) G.Slave.onBuy(c, q);   // 노예 무역: 악명·「노예 상인」
    if (G.Hostile) G.Hostile.trade(c, q * price);   // 그 나라와 교역하면 적대가 줄어든다
    if (G.VoyagePlans) G.VoyagePlans.trade(c, q, q * price);
    if (G.Ledger) G.Ledger.record(c);
    G.Game.refreshHud();
  }
  T.applyBuy = applyBuy;

  // ---------------------------------------------------------------- 매각
  /** 구입처별로 원가를 덜어 내는 순서와 맞춘다. 구입 기록이 없거나 무료로 얻은 짐은 직송에서 뺀다. */
  function saleParts(c, id, cg) {
    if (!cg) return [];
    var lots = R.cargoLots(cg), own = lots[c.id];
    var parts = R.cargoAwayKeys(lots, c.id).map(function (key) {
      var lot = lots[key];
      return { q: lot.q, direct: lot.cost > 0 && R.directTrade(G.CITY_DATA[key], c, id) };
    });
    if (own) parts.push({ q: own.q, own: true, cost: own.cost });
    return parts;
  }
  function partPrice(p, part) {
    if (part && part.own) return Math.min(p, part.cost);
    return part && part.direct ? R.directPrice(p) : p;
  }
  function firstPrice(c, id, parts) {
    return partPrice(sellP(c, id), (parts || saleParts(c, id, S().fleet.cargo[id]))[0]);
  }
  function directNote(q) {
    var k = G.BALANCE.directTrade;
    return q ? ' <span class="tag spec" title="산지에서 직접 사 온 몫은 시장이 ' + Math.round(k.demand * 100) + '% 더 받아 줍니다.">산지 직송 ' + U.num(q) + '통 · +' + Math.round(k.premium * 100) + '%</span>' : '';
  }
  T.sell = async function (c) {
    if (await blocked(c, null, 'sell')) return;
    var s = S(), soldAny = false, sel = {};
    for (;;) {
      if (soldAny && (G.CityWork.tired() || G.Game.timeStopped())) return;
      var ids = Object.keys(s.fleet.cargo);
      if (!ids.length) {
        // 방금 짐을 다 판 뒤라면 「무엇을 팔겠다는 건가?」가 아니라 거래를 마무리하는 말 (처음부터 빈 짐칸일 때만 그 말)
        if (soldAny) { await C.me(U.pick(['실어 온 짐은 이것으로 다 넘겼소. 셈이 깔끔해서 좋군.', '짐칸이 텅 비었군. 좋은 값에 잘 넘겼소.', '이것으로 짐은 다 팔았소. 다음에도 좋은 물건을 실어 오지.'])); return; }
        await C.say(keeper(), '응? 도대체 무엇을 팔겠다는 건가?'); return;
      }
      var rows = ids.map(function (id) {
        var cg = s.fleet.cargo[id], g = G.GOOD[id], parts = saleParts(c, id, cg), p = firstPrice(c, id, parts), own = ownLot(c, id);
        var direct = U.sum(parts, function (part) { return part.direct ? part.q : 0; });
        var pr = cg.cost > 0 ? (p - cg.cost) / cg.cost : null;
        var profitCell = pr === null ? '<td class="num muted" title="구입 비용이 없어 이익률을 셀 수 없습니다.">—</td>' :
          '<td class="num ' + (pr >= 0 ? 'down' : 'up') + '">' + (pr >= 0 ? '+' : '') + Math.round(pr * 100) + '%</td>';
        var ownTag = own ? ' <span class="tag warn-text" title="' + U.esc('이 교역소에서 산 ' + own.q + '통은 산 값(1통 ' + U.num(own.cost) + '닢)보다 비싸게 팔 수 없습니다 — 깎아 사서 그 자리에서 되팔아 남길 수는 없습니다. 다른 곳에서 산 몫부터 팝니다.') + '">여기서 산 ' + own.q + '통 · 산 값까지만</span>' : '';
        ownTag += directNote(direct);
        if (G.Prohibition) ownTag += G.Prohibition.sellTag(c, id);   // 금주령: 0닢
        var spoil = g.life ? Math.max(0, g.life - (s.day - cg.d)) : null, fs = G.Cargo ? G.Cargo.state(id, cg) : null;
        if (G.Cargo) spoil = null;   // 보관은 G.Cargo.state (값이 떨어지는 날·상함)
        var bs = G.Ledger ? G.Ledger.bestSell(id, c.id) : null;
        var better = bs && bs.price > p * 1.08;
        return '<tr class="click" data-id="' + id + '"><td class="pick"><input type="checkbox" class="bpick" data-id="' + id + '"' + (sel[id] ? ' checked' : '') + ' title="골라서 한꺼번에 판다"></td><td>' + G.goodDot(id) + '<b>' + g.name + '</b>' + (G.Fad && G.Fad.at(c, id) ? ' <span class="tag" title="' + U.esc('이 나라·지역에서 유행하는 물건 — 값이 ' + G.Fad.mult(c, id) + '배' + (G.Fad.at(c, id).why ? ' (' + G.Fad.at(c, id).why + ')' : '')) + '">유행 · ' + (G.Fad.at(c, id).until - s.day) + '일</span>' : '') + rareTag(c, id) + eraTag(c, id) + evTag(c, id) + (spoil != null && spoil < 30 ? ' <span class="warn-text" style="font-size:14px">(' + spoil + '일 후 상함)</span>' : '') + (fs && fs.text ? ' <span class="' + (fs.f < 1 ? 'warn-text' : 'muted') + '" style="font-size:14px" title="산 지 ' + fs.age + '일 · 신선하게 파는 기간 ' + fs.keep + '일">(' + fs.text + ')</span>' : '') + ownTag + '</td><td style="font-size:14px">' + U.esc(R.cargoFromText(cg)) + '</td><td class="num">' + cg.q + '</td><td class="num">' + U.num(cg.cost) + '</td><td class="num"><b>' + U.num(p) + '</b></td>' + profitCell +
          '<td class="num" style="font-size:14px">' + demandCell(c, id, parts) + '</td><td class="num wrap' + (better ? ' warn-text' : '') + '">' + (bs ? where(bs) : '<span class="muted">—</span>') + '</td></tr>';
      }).join('');
      var html = dealNote(c) + '<div class="ck-bar"></div><div class="ck-scroll"><table class="tbl"><tr><th title="골라서 한꺼번에 판다">✓</th><th>품목</th><th>산 곳</th><th class="num">수량</th><th class="num">산 값</th><th class="num">여기 시세</th><th class="num" title="현재 시세와 평균 매입가를 비교한 값">시세 이익률</th><th class="num" title="값이 무너지기 전에 이 시장이 더 받아 줄 양">받아 줄 양</th><th class="num">다른 곳 최고가</th></tr>' + rows + '</table></div>';
      var picked = null;
      var win = UI.window({ title: '매각 — ' + c.name, icon: 'sack', width: 1140, html: html,
        help: '이 교역소에서 산 물건은 산 값보다 비싸게 되팔 수 없습니다(「여기서 산」 표시 — 다른 곳에서 산 몫부터 팝니다). 같은 물건을 한꺼번에 많이 팔면 값이 떨어지고, 「받아 줄 양」을 넘기면 폭락합니다(이웃 항구 값도 조금 떨어집니다). 그 물건이 나는 고장(「산지」)은 조금만 받아 줍니다. 산지에서 멀리 떨어진 곳(「귀함」)일수록 비싸게 팔립니다. 먹을거리·향신료·기호품은 오래 실어 두면 묵어서 값이 떨어지고, 더 오래되면 상해 줄어듭니다.',
        buttons: [{ label: '고른 것 한꺼번에 판다', value: 'batch', cls: 'green', icon: 'sack' }, { label: '모두 판다', value: 'all', cls: 'green' }, { label: '돌아간다', value: null }],
        onBuild: function (el, w) { pickWire(el, w, sel, function (id) { picked = id; }); } });
      var v = await win.result;
      if (v === 'batch') {
        var bs3 = Object.keys(sel).filter(function (id) { return sel[id] && s.fleet.cargo[id]; });
        if (!bs3.length) { UI.toast('한꺼번에 팔 짐을 먼저 고르십시오 (줄 왼쪽의 네모를 누름).', 'info', 4200); continue; }
        if (await T.batch(c, 'sell', bs3)) { sel = {}; soldAny = true; }
        continue;
      }
      if (v === 'all') {
        var all = ids.reduce(function (sum, id) {
          var es = estimate(c, id, s.fleet.cargo[id].q);
          sum.total += es.total; sum.profit += es.profit; sum.directQty += es.directQty; return sum;
        }, { total: 0, profit: 0, directQty: 0 });
        if (!(await UI.confirm('실은 짐을 모두 팔겠습니까?<br>' + (G.Prohibition ? G.Prohibition.allNote(c, ids) : '') + saleNote(all.total, all.profit) + directNote(all.directQty) + dealNote(c, all.profit)))) continue;
        var tot = 0, profit = 0; ids.forEach(function (id) { var sold = sellQty(c, id, s.fleet.cargo[id].q); tot += sold.total; profit += sold.profit; });
        UI.toast('짐을 모두 팔아 금화 ' + U.num(tot) + '닢을 받았다.', 'coin');
        tradePaid(profit, tot); soldAny = true;
        await bigDeal(c, profit);
        continue;
      }
      if (v !== 'pick' || !picked) return;
      var cg = s.fleet.cargo[picked], g = G.GOOD[picked];
      if (G.Prohibition && !(await G.Prohibition.confirmDump(c, picked))) continue;   // 금주령: 0닢에 넘길지 되묻는다
      var q = await UI.number({ title: g.name + ' 매각', text: '몇 통 팔겠습니까? (지금 시세 1통 ' + U.num(firstPrice(c, picked)) + '닢)', min: 1, max: cg.q, value: cg.q, unit: '통',
        info: function (n) { var es = estimate(c, picked, n); return saleNote(es.total, es.profit) + directNote(es.directQty) + (n > 1 ? '<br>첫 통 ' + U.num(es.first) + '닢 · 마지막 통 ' + U.num(es.last) + '닢' : '') + dealNote(c, es.profit); } });
      if (!q) continue;
      var sold = sellQty(c, picked, q);
      UI.toast(g.name + ' ' + q + '통을 팔아 금화 ' + U.num(sold.total) + '닢을 받았다.', 'coin');
      tradePaid(sold.profit, sold.total); soldAny = true;
      await bigDeal(c, sold.profit);
    }
  };
  /** 한 번의 매각 이익 → 대륙의 「대단한 거래」·「교역왕」 (js/systems/tradeking.js) */
  async function bigDeal(c, profit) { if (G.TradeKing) { try { await G.TradeKing.sold(c, profit); } catch (e) { console.error(e); } } }
  function tradePaid(profit, total) {
    G.CityWork.sale(total, profit);
    if (G.Audio) G.Audio.sfx('unload');
    if (profit > 0 && G.TradeFX) setTimeout(function () { if (G.TradeFX) G.TradeFX.profit(profit); }, 260);
    else setTimeout(function () { if (G.Audio) G.Audio.sfx('coin'); }, 620);
  }
  function saleNote(total, profit) {
    return '받을 돈 <b>' + U.num(total) + '닢</b> · 이번 매각 이익 <b>' + U.num(profit) + '닢</b>';
  }
  function dealNote(c, profit) {
    var TK = G.TradeKing;
    if (!TK) return '';
    return '<div class="muted" style="margin:6px 0">' + U.esc(TK.saleNote(c, profit)) + '</div>';
  }
  /** 물량에 따른 시세 하락과 이곳에서 산 물건의 되팔기 한도를 같은 방식으로 셈한다. */
  function salePrice(c, id, q, cg) {
    var parts = saleParts(c, id, cg), i = 0, directQty = 0;
    var total = 0, otherTotal = 0, otherSold = 0, left = q, chunk = Math.max(1, Math.ceil(q / 10)), first = firstPrice(c, id, parts), last = first;
    while (left > 0) {
      var n = Math.min(chunk, left), p = sellP(c, id), rest = n, direct = 0;
      // 열 번으로 나눠 시세를 갱신하되, 한 덩이에 섞인 구입처별로 웃돈과 포화를 따로 센다.
      while (rest > 0) {
        var part = parts[i], take = part ? Math.min(rest, part.q) : rest;
        last = partPrice(p, part); total += last * take;
        if (!part || !part.own) { otherTotal += last * take; otherSold += take; }
        if (part && part.direct) direct += take;
        if (part) { part.q -= take; if (!part.q) i++; }
        rest -= take;
      }
      R.onSell(c, id, n, direct); directQty += direct; left -= n;
    }
    return { total: total, first: first, last: last, otherTotal: otherTotal, otherSold: otherSold, directQty: directQty };
  }
  function estimate(c, id, q) {
    var m = R.market(c.id), original = m.g[id];
    var snap = G.Econ ? G.Econ.snap(c) : null, cg = S().fleet.cargo[id];
    if (original) m.g[id] = Object.assign({}, original);
    try {
      var copy = cg ? U.clone(cg) : null, priced = salePrice(c, id, q, copy);
      priced.profit = priced.total - (copy ? R.takeCargoLots(copy, c.id, priced.otherSold, q - priced.otherSold) : 0);
      return priced;
    } finally {
      if (original) m.g[id] = original; else delete m.g[id];
      if (G.Econ) G.Econ.restore(c, snap);
    }
  }
  T.estimate = estimate;
  function sellQty(c, id, q) {
    var s = S(), cg = s.fleet.cargo[id]; if (!cg) return { total: 0, profit: 0, otherTotal: 0 };
    var priced = salePrice(c, id, q, cg), total = priced.total, oSold = priced.otherSold;
    R.spill(c, id, q);      // 남는 물건은 상인들이 이웃 항구로 실어 돌린다
    // 모자람 사건: 이번에 실어다 판 것으로 모자람이 풀렸나 — 풀렸으면 적어 두고 거리에 소문이 돈다 (js/systems/economy.js E.sold → js/systems/streetfolk.js)
    var relief = G.Econ && G.Econ.sold ? G.Econ.sold(c, id, q) : [];
    relief.forEach(function (rec, i) { setTimeout(function () { UI.toast(G.Econ.reliefToast(rec), 'scales', 8000); }, 900 + i * 400); });
    var lots = R.cargoLots(cg);
    var imported = oSold === q && Object.keys(lots).every(function (k) { return !lots[k].q || (k !== 'x' && +k !== c.id && lots[k].cost > 0); }) && !(G.Slave && G.Slave.is(id));
    var cost0 = cg.cost, paid = R.takeCargoLots(cg, c.id, oSold, q - oSold);
    var profit = total - paid;
    s.player.gold += total; s.stats.profit += profit; s.stats.trades++; if (G.YardResearch) G.YardResearch.remember();
    var careerBonus = G.Career ? G.Career.tradeBonus(profit, imported) : 0;
    if (G.Growth) G.Growth.sell(profit);   // 거래 경험 — 이익이 클수록 (js/systems/growth.js)
    // 유행: 같은 물건을 같은 지역의 여러 도시에서 이익 내고 팔았다 (js/systems/fad.js)
    var fad = G.Fad ? G.Fad.sold(c, id, q, total, cost0) : null;
    if (fad) UI.toast(G.Fad.where(fad) + '에서 ' + G.GOOD[id].name + U.jx(G.GOOD[id].name, '이/가') + ' 유행을 탔다! ' + (fad.until - fad.since) + '일 동안 값이 ' + G.Fad.mult(c, id) + '배로 뛴다.', 'star', 7000);
    if (G.Hostile) G.Hostile.trade(c, total);
    if (G.VoyagePlans) G.VoyagePlans.trade(c, q, total);
    if (G.Firm) G.Firm.onSale(c, id, q);
    if (G.Prohibition) G.Prohibition.onSell(c, id, q);   // 금주령 중 0닢에 넘긴 술 — 뒤에 몰래 사려는 상인이 찾아온다
    if (G.Slave && G.Slave.is(id)) G.Slave.onSell(c, q);   // 노예 무역: 악명·「노예 상인」
    // 커피를 팔면 그 문화권 식당에 커피 메뉴가 하나씩 생긴다 (js/systems/coffee.js)
    var cafe = G.Coffee ? G.Coffee.sold(c, id, q) : null;
    if (cafe) UI.toast(G.Coffee.soldText(c, cafe), 'mug', 7000);
    if (profit > 0) {
      var tfame = profit / G.BALANCE.tradeFameDiv;
      G.Fame.add('tr', Math.floor(tfame) + (U.chance(tfame % 1) ? 1 : 0));   // 남은 몫도 그만큼의 확률로 지급한다.
    }
    cg.q -= q; if (cg.q <= 0) delete s.fleet.cargo[id];
    if (G.Ledger) G.Ledger.record(c);
    G.Game.refreshHud();
    return { total: total, profit: profit, otherTotal: priced.otherTotal, directQty: priced.directQty, careerBonus: careerBonus, relief: relief };
  }
  T.sellQty = sellQty;

  // ---------------------------------------------------------------- talk
  T.talk = async function (c) {
    var s = S(), cur = C.current(), k = keeper();
    if (cur.talked) { await C.say(k, '오늘은 해 줄 이야기가 더 없네. 다음에 또 들르게.'); return; }
    cur.talked = true;
    var m = R.market(c.id);
    var lines = [];
    if (m.ev) lines.push('요즘 이 마을은 ' + U.j(m.ev, '이라/라') + ' 물건 값이 들쭉날쭉하다네.');
    // 세상의 시장 사건: 이 고장에 걸린 것, 없으면 가까운 곳 소문 하나 (js/systems/economy.js)
    if (G.Econ) {
      var evs = G.Econ.activeAt(c.id), ev1 = evs[0] || G.Econ.rumors(c, 1)[0];
      if (ev1) { lines.push(evs[0] ? '요즘 이 고장은 ' + G.Econ.say(ev1, c) : '장사꾼들 사이에 도는 이야기일세. ' + G.Econ.say(ev1, c)); G.Econ.learn(ev1); }
    }
    if (G.Fad) {
      var fads = G.Fad.list().filter(function (x) { return G.Fad.at(c, x.g) === x.f; });
      var mineF = fads.filter(function (x) { return x.src === 'me'; }), worldF = fads.filter(function (x) { return x.src !== 'me'; });
      if (mineF.length) lines.push('요즘 이 고장에서는 ' + mineF.map(function (x) { return x.name; }).join('·') + U.jx(mineF[mineF.length - 1].name, '이/가') + ' 없어서 못 판다네. 누가 자꾸 들여와 팔더니 유행이 됐지. 한 ' + mineF[0].left + '일은 더 갈 걸세.');
      if (worldF.length) lines.push(worldF.map(function (x) { return (x.why ? x.why + U.jx(x.why, '으로/로') + ' ' : '') + x.name; }).join(', ') + U.jx(worldF[worldF.length - 1].name, '이/가') + ' 유행이라 값이 ' + worldF[0].m + '배는 뛰었지. 한 ' + worldF[0].left + '일은 갈 걸세.');
      if (!fads.length) {
        var fb = G.BALANCE.fad;
        lines.push('같은 지역에서 같은 물건을 산 값보다 ' + Math.round(fb.profit * 100) + '% 이상 비싸게 팔아 보게. ' + fb.window + '일 안에 서로 다른 도시 ' + fb.need + '곳 이상에서 그렇게 팔면, 그때부터 조건을 채운 거래마다 ' + Math.round(fb.chance * 100) + '% 확률로 유행이 날 수 있지.\f같은 날 같은 도시에서 나눠 팔거나, 한 번 입항해 머무는 동안 거듭 판 것은 한 번으로 치네. 유행이 나면 ' + fb.days + '일 동안 값이 ' + fb.mult + '배로 뛰지. 유행이 끝난 뒤에는 ' + fb.cooldown + '일 동안 같은 곳에서 같은 물건의 유행이 다시 나지 않는다네.');
      }
    }
    // 유럽 시장의 시대 수요: 지금 이 고장에서 값이 크게 오른 물건
    if (G.Era && G.Era.EUROPE.indexOf(c.region) >= 0) {
      var ups = Object.keys(G.ERA_DEMAND).filter(function (id) { return G.GOOD[id] && G.Era.mult(c, id) >= 1.3; }).sort(function (a, b) { return G.Era.mult(c, b) - G.Era.mult(c, a); }).slice(0, 3);
      if (ups.length) lines.push('요즘 이 고장 사람들이 찾는 건 ' + ups.map(function (id) { return G.GOOD[id].name; }).join('·') + '일세. 세상이 바뀌니 입맛도 바뀌는 게지.');
    }
    // a trade tip: something sold here that fetches a good price in a known city
    var best = null;
    c.goods.forEach(function (id) {
      s.known.forEach(function (cid) {
        var t = G.CITY_DATA[cid]; if (!t.port || t.id === c.id || !R.cityExists(t)) return;
        if (G.Frontier && G.Frontier.heard && !G.Frontier.heard(c, t)) return;   // 항로가 알려지지 않은 먼 땅은 이 상인도 모른다
        var gain = R.sellPrice(t, id) / Math.max(1, R.buyPrice(c, id));
        if (!best || gain > best.gain) best = { id: id, city: t, gain: gain };
      });
    });
    if (best && best.gain > 1.25) lines.push('여기서 산 ' + U.eul(G.GOOD[best.id].name) + ' ' + best.city.name + '에 가져가면 꽤 좋은 값을 받는다더군.');
    // 교역소의 이야기: 교역품과 보물(책에 실리지 않은 명화·도자기·보석 — 상인과 수집가가 아는 것). 옛 보물은 도서관 사료로 (js/data/clues.js)
    var fame = s.player.fame, maxD = fame < 300 ? 1 : fame < 1500 ? 2 : fame < 3500 ? 3 : 5;
    var cand = G.DISCOVERIES.filter(function (d) {
      if ((d.how !== 'trade' && d.cat !== 'treasure') || G.Disc.foundByMe(d.id) || !G.Disc.rumourW(d, 'trade:' + c.id) || !G.Disc.available(d) || !G.Disc.clueOk(d, 'trade')) return false;   // 아는 이야기는 다른 교역소에서 들으면 겹친다
      if (G.Frontier && G.Frontier.hot(d)) return true;   // 맛보기: 새 항로 소문을 여는 이야기라 먼 땅이어도 한다
      var hd = function (r) { return !G.Frontier || !G.Frontier.heard || G.Frontier.heard(c, r); };   // 이 상인이 아는 땅의 이야기만 (항로가 알려지기 전의 명·일본·인도·아메리카는 빼고)
      if (d.how === 'trade') return d.regions.some(function (r) { return G.REGION_DIST[c.region][r] <= 2; }) && d.regions.every(hd);
      return G.Disc.built(d) && G.REGION_DIST[c.region][d.reg] <= Math.max(1, maxD - 1) && hd(d.reg);   // 보물은 가까운 데 것부터, 이름이 나면 먼 데 것도
    });
    if (cand.length && U.chance(0.7)) {
      // 맛보기(유럽까지 흘러든 향료)를 먼저 이야기한다, 그다음은 교역품 6 : 보물 4
      var hot = cand.filter(function (x) { return G.Frontier && G.Frontier.hot(x); });
      var goods = cand.filter(function (x) { return x.how === 'trade'; }), jewels = cand.filter(function (x) { return x.how !== 'trade'; });
      var pool = hot.length && U.chance(0.7) ? hot : !jewels.length ? goods : !goods.length ? jewels : U.chance(0.6) ? goods : jewels;
      var d = U.weighted(pool, function (x) { return G.Disc.rumourW(x, 'trade:' + c.id); });
      lines.push((G.Disc.hasHint(d.id) ? '자네도 들었을지 모르겠네만, 여기서도 다들 하는 이야기지. ' : d.how === 'trade' ? '그러고 보니 ' : '물건 보는 눈이 있는 손님들 사이에 이런 이야기가 돈다네. ') + G.Disc.hintText(d));
      G.Disc.noteHint(d, 'trade:' + c.id);
    }
    if (!lines.length) lines.push(U.pick(['요즘은 장사가 영 시원찮군.', '바닷길이 험해서 물건이 잘 들어오지 않는다네.', '좋은 물건은 먼 곳에서 온다네. 자네 같은 뱃사람 덕분이지.']));
    await C.say(k, lines.join('\f'));
  };

  // ---------------------------------------------------------------- 투자
  var LVNAME = ['없음', '출자자', '단골 출자자', '주요 출자자', '대주주', '조합 명예회원'];
  T.invest = async function (c) {
    var s = S(), k = keeper(), cfg = G.BALANCE.commerce;
    for (;;) {
      var iv = R.investTick(c), lv = R.investLv(c.id), div = Math.floor(iv.div), next = R.investNext(c.id), levels = R.investLevels(c.id);
      var baseGoods = R.cityGoods(c, 0);
      var preview = R.cityGoods(c, 4).filter(function (id) { return baseGoods.indexOf(id) < 0; });
      var extras = preview.map(function (id, i) { var needLv = i ? 4 : 2; return G.GOOD[id].name + ' (' + needLv + '등급 · 누적 ' + U.num(levels[needLv]) + '닢' + (lv >= needLv ? ' · 개방' : '') + ')'; }).join('<br>');
      var projects = cfg.projects, buttons = [{ label: '돌아간다', value: null }, { label: '배당을 받는다', value: 'take' }, { label: '출자한다', value: 'put', cls: 'navy' }];
      var html = '<nav class="invest-index"><button type="button" class="btn navy" data-invest-page="capital">출자</button>' +
        '<button type="button" class="btn navy" data-invest-page="works">도시 사업</button></nav>' +
        '<div class="invest-spread"><section data-invest-section="capital"><h4>출자</h4><div class="kv"><div>누적 출자</div><div>' + U.num(iv.amt) + '닢 · ' + lv + '등급 ' + LVNAME[lv] + '</div>' +
        '<div>다음 등급</div><div>' + (next == null ? '최고 등급' : U.num(next) + '닢 추가') + '</div>' +
        '<div>거래 우대</div><div>매입 ' + Math.round((1 - R.investBuyMult(c.id)) * 100) + '% 할인 · 매각 ' + Math.round((R.investSellMult(c.id) - 1) * 100) + '% 우대</div>' +
        '<div>쌓인 배당</div><div>' + U.num(div) + '닢</div></div></section>' +
        '<section data-invest-section="works"><h4>도시 사업</h4><ul class="invest-works">';
      Object.keys(projects).forEach(function (key) {
        var def = projects[key], cost = R.projectCost(c, key);
        var grow = def.name + ' 확장', label = G.T ? G.T(grow) : grow;
        html += '<li><div><b>' + def.name + '</b><small>' + R.projectLv(c, key) + '/' + def.costs.length + '</small></div>' +
          '<div class="invest-work-cost">' + (cost == null ? '완공' : U.num(cost) + '닢') + '</div>' +
          (cost == null ? '' : '<button type="button" class="btn small" data-invest-project="' + key + '" aria-label="' +
            U.esc(label) + '"' + (lv < 1 ? ' disabled' : '') + '>' + U.esc(label === grow ? '확장' : label) + '</button>') +
          '<p>' + def.desc + '</p></li>';
      });
      html += '</ul><div class="invest-goods"><b>품목 확장 계획</b><span>' + (extras || '추가 품목 없음') + '</span></div></section></div>' +
        '<p class="invest-note muted">출자금과 시설 공사비는 돌려받지 못합니다. 출자는 거래 우대·품목 확장·배당, 시설 공사는 물량에 쓰입니다. 시설은 출자 1등급부터 각각 세 단계까지 짓습니다. 동맹항 업적은 국가 간 정식 동맹으로만 늘어납니다.</p>';
      var title = c.name + ' 출자·도시 사업';
      var win = UI.window({ title: title, width: 900, html: html, buttons: buttons });
      win.el.classList.add('invest-book');
      G.Info.folioSkin(win, title);
      win.content.querySelectorAll('[data-invest-page]').forEach(function (button) {
        button.onclick = function () {
          win.content.querySelector('[data-invest-section="' + button.dataset.investPage + '"]').scrollIntoView({ block: 'nearest' });
        };
      });
      win.content.querySelectorAll('[data-invest-project]').forEach(function (button) {
        button.onclick = function () { if (!button.disabled) win.close(button.dataset.investProject); };
      });
      var v = await win.result; if (!v) return;
      if (projects[v]) {
        var price = R.projectCost(c, v);
        if (price == null || lv < 1) continue;
        if (s.player.gold < price) { UI.toast('공사비가 모자랍니다.', 'coin'); continue; }
        if (!(await UI.confirm(projects[v].name + '을 한 단계 확장합니다. 공사비 ' + U.num(price) + '닢 · 남는 금화 ' + U.num(s.player.gold - price) + '닢.<br>' + projects[v].desc, '확장한다', '그만둔다'))) continue;
        if (R.buildProject(c, v)) { G.State.log(c.name + ' ' + projects[v].name + ' ' + R.projectLv(c, v) + '단계 완공.'); UI.toast(projects[v].name + ' 확장 완료', 'seal'); G.Game.refreshHud(); }
        continue;
      }
      if (v === 'take') {
        div = R.takeDividend(c);
        if (div < 1) { UI.toast('아직 받을 배당이 없습니다.', 'coin'); continue; }
        s.player.gold += div; G.State.log(c.name + ' 교역소 배당 ' + U.num(div) + '닢을 받았다.'); G.Game.refreshHud(); continue;
      }
      if (v !== 'put') continue;
      var max = Math.min(s.player.gold, cfg.putMax);
      if (max < 1000) { await C.say(k, '출자는 금화 1,000닢부터 받네.'); continue; }
      var n = await UI.number({ title: '출자', text: '도시 규모와 개방할 희귀품 사업에 따라 출자 문턱이 다릅니다. 낸 돈은 돌려받지 못합니다.', min: 1000, max: max,
        value: Math.min(max, next || 1000), unit: '닢', quick: [{ label: '1만', value: 10000 }, { label: '다음 등급', value: Math.min(max, next || max) }],
        info: function (d) { var l = lv; levels.forEach(function (a, i) { if (iv.amt + d >= a) l = Math.max(l, i); }); return '출자 뒤 ' + l + '등급 · 남는 금화 ' + U.num(s.player.gold - d) + '닢'; } });
      if (!n || n < 1000 || n > max || s.player.gold < n) continue;
      R.market(c.id); s.player.gold -= n; iv.amt += n;
      var ifame = n / cfg.fameDiv; G.Fame.add('tr', Math.floor(ifame) + (U.chance(ifame % 1) ? 1 : 0));
      s.stats.invested = (s.stats.invested || 0) + n;
      G.State.log(c.name + ' 교역소에 금화 ' + U.num(n) + '닢을 출자했다.');
      UI.toast(c.name + ' 출자 ' + R.investLv(c.id) + '등급 · ' + LVNAME[R.investLv(c.id)], 'seal'); G.Game.refreshHud();
    }
  };

  // ---------------------------------------------------------------- 빚 독촉
  T.debt = async function (c, q) {
    var s = S(), who = { name: q.who, portrait: G.Art.withImg(G.Art.npcSpec('debt' + q.key, 'merchant', G.Img.folkStyle(c)), G.Img.chain.npc('trader', c)), lang: C.langLv(c), li: c.lang };
    await UI.say('조합이 일러 준 집을 찾아갔다. ' + q.who + U.jx(q.who, '은/는') + ' 반갑지 않은 얼굴이다.', {});
    await UI.say(U.pick(['또 조합에서 보냈나? 지금은 돈이 없네.', '아이고, 그 이야기라면 다음 달에...', '누가 보냈는지 알겠군. 돌아가게.']), who);
    for (;;) {
      var v = await UI.ask('어떻게 할까?', [
        { label: '좋게 타이른다', value: 'talk' },
        { label: '윽박지른다', value: 'push' },
        { label: '오늘은 물러난다', value: null }], { name: s.player.name, portrait: s.player.portrait });
      if (!v) return;
      var lv = C.langLv(c);
      if (!lv) { await C.mate('말이 통하지 않아 이야기가 되지 않습니다.'); return; }
      var p = v === 'talk'
        ? 0.24 + R.skill('speech') * 0.16 + R.skill('acct') * 0.07 + (R.stat('cha') - 50) * 0.005 + (lv - 1) * 0.07
        : 0.22 + R.skill('sword') * 0.12 + (R.stat('mar') - 50) * 0.006 + (s.player.notoriety / 260);
      if (G.SkillCombos) p += G.SkillCombos.bonus('debt');
      var dOk = U.chance(U.clamp(p, 0.1, 0.9));
      if (G.Growth) { if (v === 'talk') G.Growth.persuade(dOk, dOk ? '설득 경험 — 빚을 받아 냈다' : null); else G.Growth.gain('duel', dOk ? 6 : 2, '일기토 경험 — 윽박질렀다'); }
      if (dOk) {
        q.collected = true;
        await UI.say(v === 'talk'
          ? '...알았네, 알았어. 조합에는 잘 말해 주게. 여기 있네.'
          : '아, 알겠네! 그만하게! 돈은 줄 테니...', who);
        UI.toast('빚 ' + U.num(q.amount) + '닢을 받았다. ' + G.CITY_DATA[q.to].name + ' 조합으로 돌아가자.', 'scroll', 5200);
        G.State.log(q.who + '에게서 빚 ' + U.num(q.amount) + '닢을 받아 냈다.');
        if (v === 'push') s.player.notoriety += 2;
        return;
      }
      await UI.say(v === 'talk' ? '말은 고맙네만, 없는 돈은 못 주네.' : '허! 나를 치기라도 하겠다는 건가?', who);
      if (v === 'push') { s.player.notoriety += 1; }
      var again = await UI.confirm('한 번 더 해 보겠습니까?', '해 본다', '물러난다');
      if (!again) return;
    }
  };

  // ---------------------------------------------------------------- 시세 (시세표)
  /** 품목 갈래마다 이 도시의 시세(보통 = 100%)와 스무 날 전보다 오르내림, 시장 사건, 시장 물건 값, 시세 수첩에 적힌 다른 도시 */
  function idxCell(v, prev) {
    var col = v >= 115 ? '#a3321e' : v >= 105 ? '#b8662a' : v <= 85 ? '#1f6b3a' : v <= 95 ? '#3d7a4a' : '#4a3b2c';
    var arrow = prev == null ? '' : v - prev >= 3 ? ' <small style="color:#a3321e">▲</small>' : prev - v >= 3 ? ' <small style="color:#1f6b3a">▼</small>' : ' <small class="muted">―</small>';
    return '<span style="color:' + col + ';font-weight:700">' + v + '%</span>' + arrow;
  }
  function bar(v) { var w = Math.max(4, Math.min(100, (v - 60) * 1.25)); return '<span class="qbar"><span style="width:' + w + '%;background:' + (v >= 105 ? '#b8662a' : v <= 95 ? '#3d7a4a' : '#8a7a5a') + '"></span></span>'; }
  T.quoteTable = function (c) {
    var s = S(), m = R.market(c.id), cats = Object.keys(G.GOOD_CATS);
    var here = cats.map(function (k) {
      var v = Math.round(R.catIndex(c, k) * 100), was = Math.round(R.drift(c.id, k, s.day - 20) * 100 * (R.catIndex(c, k) / R.drift(c.id, k)));
      var ours = G.GOODS.filter(function (g) { return g.cat === k && R.sells(c, g.id); }).map(function (g) { return g.name; });
      return '<tr><td><b>' + G.GOOD_CATS[k] + '</b>' + (ours.length ? '<div class="muted" style="font-size:12px">이 도시 산물: ' + ours.slice(0, 3).join('·') + (ours.length > 3 ? ' 외' : '') + '</div>' : '') + '</td><td>' + bar(v) + '</td><td class="num">' + idxCell(v, was) + '</td></tr>';
    }).join('');
    var items = Object.keys(R.ITEM_CATS).map(function (kind) {
      var v = Math.round(U.sum(R.ITEM_CATS[kind], function (k) { return R.catIndex(c, k); }) / R.ITEM_CATS[kind].length * 100);
      return '<span class="chip">' + G.ITEM_KIND[kind] + ' ' + idxCell(v) + '</span>';
    }).join(' ');
    var others = G.Ledger ? G.Ledger.quoteRows(c.id, 8) : [];
    var otherHtml = others.length ? '<table class="tbl quotes" style="margin-top:6px"><tr><th>도시</th>' + cats.map(function (k) { return '<th class="num" style="font-size:12px">' + G.GOOD_CATS[k] + '</th>'; }).join('') + '</tr>' +
      others.map(function (o) { return '<tr><td>' + G.CITY_DATA[o.city].name + '<div class="muted" style="font-size:11px">' + (o.age ? o.age + '일 전' : '오늘') + (o.ev ? ' · ' + o.ev : '') + '</div></td>' + cats.map(function (k) { return '<td class="num" style="font-size:13px">' + idxCell(o.ci[k]) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>'
      : '<div class="muted">아직 다른 도시의 시세를 적어 둔 것이 없습니다. 교역소에 들를 때마다 시세 수첩에 적힙니다.</div>';
    return '<div style="display:flex;gap:22px;align-items:flex-start"><div style="flex:0 0 440px">' +
      (m.ev ? '<div class="plan-note" style="margin-bottom:6px"><b>' + m.ev + '</b> — 이 도시에 일이 벌어져 값이 크게 흔들리고 있습니다 (' + Math.max(0, m.evEnd - s.day) + '일쯤 더)</div>' : '') +
      econNote(c) +
      '<table class="tbl quotes"><tr><th>갈래</th><th></th><th class="num">시세' + UI.summaryNote('시세', '100% = 보통 값. 시세는 도시마다 품목 갈래별로 천천히 오르내리고, 시장 사건(풍작·기근·전쟁·축제·호경기…)이 겹칩니다. 화살표는 스무 날 전과 견준 것.') + '</th></tr>' + here + '</table>' +
      '<div style="margin-top:8px;font-size:15px">시장 물건 값: ' + items + '</div></div>' +
      '<div style="flex:1;min-width:0"><div style="font-weight:700;margin-bottom:2px">다른 도시 (시세 수첩)</div>' + otherHtml + '</div></div>';
  };
  /** 시세 창: 이 도시에 걸린 세상의 시장 사건과, 이 도시 특산물이 비싸게 팔리는 곳 */
  function econNote(c) {
    var out = '';
    if (G.Econ) G.Econ.activeAt(c.id).forEach(function (e) { G.Econ.learn(e); out += '<div class="plan-note" style="margin-bottom:6px"><b>' + U.esc(G.Econ.title(e)) + '</b> — ' + U.esc(G.Econ.say(e, c)) + '</div>'; });
    var sp = c.goods.filter(function (id) { return G.GOOD[id] && !R.isRelay(c, id); }).map(function (id) { var fr = farRegions(id, c); return { id: id, fr: fr, x: fr[0].m / 0.62 }; })
      .filter(function (o) { return o.x >= 1.5; }).sort(function (a, b) { return b.x - a.x; }).slice(0, 4);
    if (sp.length) out += '<div style="font-size:15px;margin-bottom:6px"><b>이 고장 산물이 비싸게 팔리는 곳</b> ' + sp.map(function (o) { return '<span class="chip">' + G.goodDot(o.id) + G.GOOD[o.id].name + ' → ' + o.fr.slice(0, 2).map(function (x) { return G.REGIONS[x.r]; }).join('·') + ' <small>×' + o.x.toFixed(1) + '</small></span>'; }).join(' ') + '</div>';
    return out;
  }
  T.quotes = async function (c) {
    await UI.window({ title: c.name + ' 시세', icon: 'chart', width: 1360, html: T.quoteTable(c), buttons: [{ label: '닫는다', value: 1, cls: 'navy' }] }).result;
  };

  // ---------------------------------------------------------------- haggle
  /** 값 깎기. 경리(R.purser)가 있으면 경리가 나서서 값을 후려친다 — 성공률·깎는 폭이 커지고, 한 번 거절당해도 한 번 더 밀어붙일 수 있다.
      결과는 이번 방문 동안 사는 값 ×buy, 파는 값 ×sell (cur.haggle) */
  // ---------------------------------------------------------------- 일괄 거래 (2026-10-19)
  /* 구입·매각 창에서 여러 품목을 골라 한꺼번에 사고판다. 결제 전에 회계 단계만큼 「한꺼번에 사니 값을 더 깎아 달라 / 더 쳐 달라」고
     흥정할 수 있다(1차·2차·3차 — 회계 0~1단계 1번 · 2단계 2번 · 3단계 3번, 경리가 있으면 +1). 흥정은 실패할 수 있고,
     거절당할수록 주인이 굳어진다(성공 확률 ×retryK). 실패해도 그때까지 깎은 값은 그대로다.
     · 사는 값: 품목 값(값 깎기·면세·관계가 이미 들어간 값)에서 일괄 할인만큼 더 싸게
     · 파는 값: 이 도시가 팔지 않는 물건(들여온 물건)의, 다른 곳에서 산 몫에만 웃돈 — 깎아 사서 그 자리에서 되팔아 남기지 못하게(낱개 흥정과 같은 규칙)
     조정값 G.BALANCE.batchDeal */
  function BD(c) {
    var d = { base: 0.03, perAcct: 0.015, purser: 0.015, bulkPer: 2000, bulkMax: 0.03, cap: 0.22, sellK: 0.7, fade: 0.8 }, b = (G.BALANCE && G.BALANCE.batchDeal) || {}, o = {}, k; for (k in d) o[k] = b[k] == null ? d[k] : b[k];
    o.cap += T.haggleStat(c).batchD;
    return o;
  }
  /** 한 번 흥정에서 깎이는 몫: 회계·경리·물량(통 수)에 따라 */
  T.batchStep = function (c, qtyTotal) {
    var K = BD(c), acct = R.skill('acct'), pu = R.purser();
    return K.base + acct * K.perAcct + (pu ? K.purser + (pu.acct || 0) * 0.005 : 0) + Math.min(K.bulkMax, (qtyTotal || 0) / K.bulkPer * K.bulkMax) + T.haggleStat(c).batchD;
  };
  /** 이번 입항 동안의 일괄 흥정 상태 {buy·sell: 얻은 할인/웃돈 몫, used, fails} — 입항이 바뀌면 새로 */
  function batState(c) {
    var mk = R.market(c.id), b = mk.bat;
    if (!b || !R.sameStay(b.day, b.pv)) b = mk.bat = { day: S().day, pv: R.stayNo(), buy: 0, sell: 0, used: 0, fails: 0 };
    return b;
  }
  /** 일괄 흥정 상한: 낱개 값 깎기(h.buy·h.sell)와 곱으로 겹쳐 41%까지 되던 것 — 합쳐서 K.cap(파는 쪽은 K.cap×sellK)을 넘지 않게 (QA 2026-10-23) */
  function batchCap(buy, K) {
    var h = hag(); if (!h) return K.cap;
    if (buy) return Math.max(0, Math.min(K.cap, 1 - (1 - K.cap) / Math.min(1, h.buy)));
    return Math.max(0, Math.min(K.cap, ((1 + K.cap * K.sellK) / Math.max(1, h.sell || 1) - 1) / K.sellK));
  }
  T.batchCap = function (buy) { return batchCap(buy, BD()); };
  /** 일괄 거래에서 흥정할 수 있는 횟수 (회계 단계 · 경리) */
  T.batchTries = function () { return T.hagMax(); };
  /** 일괄 구입: 고른 품목의 기본 수량 — 짐칸·무게·돈·재고·품목 수 안에서 고르게 나눈다 */
  function planBuy(c, ids) {
    var s = S(), q = {}, freeV = Math.floor(R.freeVol()), freeW = G.Cargo ? G.Cargo.wfree() : 1e12, gold = s.player.gold;
    var kinds = Object.keys(s.fleet.cargo).length, maxK = R.maxKinds();
    var ok = ids.filter(function (id) { if (s.fleet.cargo[id]) return true; if (kinds < maxK) { kinds++; return true; } return false; });
    // 기본 수량을 나눌 동안 시세와 재고는 변하지 않는다. 한 통마다 시장 전체를 다시 조회하지 않는다.
    var offers = ok.map(function (id) {
      q[id] = 0;
      return { id: id, p: buyP(c, id), w: G.Cargo ? G.Cargo.wt(id) : 0, supply: R.supply(c, id) };
    });
    var moved = true, guard = 0;
    while (moved && guard++ < 20000) {
      moved = false;
      offers.forEach(function (o) {
        if (q[o.id] < o.supply && freeV >= 1 && freeW >= o.w && gold >= o.p) { q[o.id]++; freeV--; freeW -= o.w; gold -= o.p; moved = true; }
      });
    }
    return { q: q, skipped: ids.filter(function (id) { return ok.indexOf(id) < 0; }) };
  }
  /** 일괄 구입 수량이 실을 수 있고 치를 수 있는가 — 안 되면 까닭 */
  function checkBuy(c, rows, disc) {
    var s = S(), vol = 0, wt = 0, cost = 0;
    rows.forEach(function (r) { vol += r.q; wt += r.q * (G.Cargo ? G.Cargo.wt(r.id) : 0); cost += r.q * Math.max(1, Math.round(r.p * (1 - disc))); });
    if (vol > Math.floor(R.freeVol())) return '짐칸이 모자랍니다 (여유 ' + Math.floor(R.freeVol()) + '통)';
    if (G.Cargo && wt > G.Cargo.wfree() + 1e-9) return '배가 버티는 무게를 넘습니다 (여유 ' + Math.floor(G.Cargo.wfree()) + ')';
    if (cost > s.player.gold) return '소지금이 모자랍니다';
    var bad = rows.filter(function (r) { return r.q > R.supply(c, r.id); })[0];
    if (bad) return G.GOOD[bad.id].name + ' 재고가 ' + R.supply(c, bad.id) + '통뿐입니다';
    return null;
  }
  /** 일괄 거래 창. mode = 'buy' | 'sell', ids = 고른 품목 */
  T.batch = async function (c, mode, ids) {
    if (await blocked(c, null, mode)) return false;
    var s = S(), buy = mode === 'buy', k = keeper();
    ids = ids.filter(function (id) { return G.GOOD[id] && (buy || s.fleet.cargo[id]) && !(G.Sakoku && G.Sakoku.tradeBlock(c, id, mode)) && !(buy && G.Prohibition && G.Prohibition.banned(c, id)); });
    if (!ids.length) return false;
    if (buy && G.Slave && ids.some(function (id) { return G.Slave.is(id); }) && !(await G.Slave.confirm(c))) ids = ids.filter(function (id) { return !G.Slave.is(id); });
    if (!ids.length) return false;
    var plan = buy ? planBuy(c, ids) : null, qty = {};
    if (buy) { ids = Object.keys(plan.q); ids.forEach(function (id) { qty[id] = plan.q[id]; }); }
    else ids.forEach(function (id) { qty[id] = s.fleet.cargo[id].q; });
    // 창을 닫았다 다시 열면 흥정이 처음부터 다시 되던 것 — 이번 입항 동안 R.market(c.id).bat에 남겨 이어 쓰고, 횟수는 낱개 흥정(cur.hagN)과 나눠 쓴다 (QA 2026-10-23)
    var cur = C.current(), bs = batState(c), max = T.batchTries(), K = BD(c), lines = [];
    if (!cur) { var mh = R.market(c.id).hag, mSame = mh && R.sameStay(mh.day, mh.pv); cur = { haggle: mSame ? mh.h : null, hagN: mSame ? (mh.n || (mh.h ? 99 : 0)) : 0 }; }   // 교역소 밖에서 불렀을 때는 남겨 둔 흥정 기록으로
    var capE = batchCap(buy, K), used = bs.used || 0, fails = bs.fails || 0, disc = Math.min(capE, bs[mode] || 0);
    function keepBat() { bs.used = used; bs.fails = fails; bs[mode] = disc; R.market(c.id).hag = { day: S().day, pv: R.stayNo(), h: cur.haggle || null, n: cur.hagN || 0 }; }
    var talkOK = C.langLv(c) > 0;
    function batchBonus(id, otherTotal) { return R.sells(c, id) ? 0 : Math.round(otherTotal * disc * K.sellK); }
    function quote(id) {
      var n = Math.max(0, Math.floor(qty[id] || 0));
      if (buy) { var p = buyP(c, id); return { id: id, q: n, p: p, sub: n * Math.max(1, Math.round(p * (1 - disc))), base: n * p }; }
      var es = n ? estimate(c, id, n) : { total: 0, profit: 0, otherTotal: 0 }, cg = s.fleet.cargo[id];
      var bonus = batchBonus(id, es.otherTotal);
      return { id: id, q: n, p: n ? Math.round(es.total / n) : firstPrice(c, id), sub: es.total + bonus, base: es.total, profit: es.profit + bonus, directQty: es.directQty || 0, bonus: bonus, max: cg.q, noBonus: R.sells(c, id) || !es.otherTotal };
    }
    function subtotal(r) { return U.num(r.sub) + (r.bonus ? ' <small class="down">(+' + U.num(r.bonus) + ')</small>' : ''); }
    function amount() { return '<b>' + U.num(tot) + '</b>' + (disc && tot !== base ? ' <s class="muted">' + U.num(base) + '</s>' : ''); }
    function proceeds() { return '<div style="margin-top:8px">이번 매각 이익 <b>' + U.num(estimatedProfit) + '닢</b>' + directNote(U.sum(rs, function (r) { return r.directQty; })) + '</div>' + dealNote(c, estimatedProfit); }
    var rs, tot, base, nq, estimatedProfit, why, step;
    function sum() {
      tot = base = nq = estimatedProfit = 0;
      rs.forEach(function (r) { tot += r.sub; base += r.base; nq += r.q; estimatedProfit += r.profit || 0; });
      why = buy ? checkBuy(c, rs, disc) : null;
      step = T.batchStep(c, nq);
    }
    for (;;) {
      rs = ids.map(quote);
      sum();
      var pay = { id: 'pay', label: buy ? '산다' : '판다', value: 'go', cls: 'green', disabled: !!why || !nq };
      var left = Math.max(0, max - (cur.hagN || 0));
      var html = '<div class="flex" style="margin-bottom:8px;font-size:17px"><span>소지금 <b>' + U.num(s.player.gold) + '</b>닢</span><span class="right">' +
        (buy ? '적재 여유 <b>' + Math.max(0, Math.floor(R.freeVol())) + '</b>통' + (G.Cargo ? ' · 무게 여유 <b>' + Math.max(0, Math.floor(G.Cargo.wfree())) + '</b>' : '') : '고른 짐 ' + ids.length + '가지') + '</span></div>' +
        '<table class="tbl batch"><tr><th>품목</th><th class="num">' + (buy ? '1통 값' : '1통 평균') + '</th><th class="num">수량</th><th class="num">' + (buy ? '치를 돈' : '받을 돈') + '</th></tr>' +
        rs.map(function (r) {
          var g = G.GOOD[r.id], mx = buy ? R.supply(c, r.id) : r.max;
          return '<tr><td>' + G.goodDot(r.id) + '<b>' + g.name + '</b>' + (!buy && G.Prohibition ? G.Prohibition.sellTag(c, r.id) : '') + (!buy && disc ? ' <small class="muted bq-no-bonus"' + (r.noBonus ? '' : ' hidden') + ' title="이 도시에서 나는 물건이거나 이 교역소에서 산 몫 — 웃돈 없이 시세대로">웃돈 없음</small>' : '') + '</td>' +
            '<td class="num">' + U.num(buy ? Math.max(1, Math.round(r.p * (1 - disc))) : r.p) + (buy && disc ? ' <s class="muted">' + U.num(r.p) + '</s>' : '') + '</td>' +
            // 수량을 바꿀 때 막대와 숫자 칸은 그대로 두고 금액만 고친다.
            '<td class="num"><div class="bqwrap"><input type="range" class="bqr" data-id="' + r.id + '" min="0" max="' + mx + '" value="' + Math.min(r.q, mx) + '" title="끌어서 수량을 정한다">' +
            '<input type="number" class="bq" data-id="' + r.id + '" min="0" max="' + mx + '" value="' + r.q + '" style="width:84px;text-align:right;font:inherit"> <small class="muted">/ ' + U.num(mx) + '</small></div></td>' +
            '<td class="num">' + subtotal(r) + '</td></tr>';
        }).join('') +
        '<tr><td colspan="3" class="num"><b>합계</b>' + (disc ? ' <span class="good-text">일괄 흥정 ' + (buy ? '−' : '+') + Math.round(disc * (buy ? 100 : 100 * K.sellK)) + '%</span>' : '') + '</td><td class="num bq-total">' + amount() + '</td></tr></table>' +
        (buy ? '' : '<div class="bq-profit">' + proceeds() + '</div>') +
        (plan && plan.skipped.length ? '<div class="warn-text" style="margin-top:6px">배에 실을 수 있는 품목 수(' + R.maxKinds() + '종)를 넘어 뺐습니다: ' + plan.skipped.map(function (id) { return G.GOOD[id].name; }).join('·') + '</div>' : '') +
        '<div class="warn-text bq-warning" style="margin-top:6px"' + (why ? '' : ' hidden') + '>' + (why || '') + '</div>' +
        '<div class="muted" style="margin-top:8px;font-size:15px">' + (talkOK ? '결제 전에 「한꺼번에 ' + (buy ? '사니 더 깎아 달라' : '넘기니 더 쳐 달라') + '」고 흥정할 수 있습니다 — 회계 ' + (G.Acct ? G.Acct.lv() : 0) + (R.purser() ? ' · 경리 ' + R.purser().name : '') + ' · 남은 흥정 ' + left + '번 (한 번에 약 <span class="bq-step">' + Math.round(step * (buy ? 100 : 100 * K.sellK)) + '%</span>). 거절당해도 그때까지 깎은 값은 그대로입니다.' : '말이 통하지 않아 흥정은 할 수 없습니다.') +
        (talkOK && capE < K.cap - 1e-9 ? '<br>값 깎기로 이미 ' + (buy ? '깎은' : '더 받는') + ' 몫과 합쳐 ' + Math.round(K.cap * (buy ? 100 : 100 * K.sellK)) + '%를 넘지 않게 — 일괄 흥정은 ' + (capE > 1e-9 ? Math.round(capE * (buy ? 100 : 100 * K.sellK)) + '%까지' : '더 할 수 없습니다') + '.' : '') +
        (lines.length ? '<br>' + lines.join(' · ') : '') + '</div>';
      var win = UI.window({ title: (buy ? '일괄 구입' : '일괄 매각') + ' — ' + c.name, icon: buy ? 'coin' : 'sack', width: 820, html: html,
        buttons: [
          talkOK && left > 0 && disc < capE - 1e-9 ? { label: '흥정한다 (' + (used + 1) + '차)', value: 'deal', cls: '' } : null,
          pay,
          { label: '돌아간다', value: null }
        ].filter(Boolean),
        onBuild: function (el, w) {
          var warning = el.querySelector('.bq-warning'), total = el.querySelector('.bq-total'), profitEl = el.querySelector('.bq-profit');
          var percent = el.querySelector('.bq-step');
          U.$$('input.bqr', el).forEach(function (rg, i) {
            var row = rg.closest('tr'), fld = row.querySelector('input.bq'), id = rg.dataset.id;
            function change(input, commit) {
              var n = Math.max(0, Math.min(+input.max || 0, Math.floor(+input.value || 0)));
              if (input !== fld || commit) fld.value = n;
              if (input !== rg) rg.value = n;
              if (qty[id] === n) return;
              // 수량을 놓자마자 결제해도 화면에 보이는 값으로 거래해야 한다.
              qty[id] = n;
              var r = rs[i] = quote(id);
              sum();
              if (!buy) {
                row.cells[1].textContent = U.num(r.p);
                if (disc) row.querySelector('.bq-no-bonus').hidden = !r.noBonus;
                profitEl.innerHTML = proceeds();
              }
              row.cells[3].innerHTML = subtotal(r);
              total.innerHTML = amount();
              if (percent) percent.textContent = Math.round(step * (buy ? 100 : 100 * K.sellK)) + '%';
              warning.hidden = !why; warning.textContent = why || '';
              pay.disabled = w.pay.disabled = !!why || !nq;
              w.pay.classList.toggle('disabled', pay.disabled);
            }
            rg.oninput = rg.onchange = function () { change(rg, true); };
            fld.oninput = function () { change(fld, false); };
            fld.onchange = function () { change(fld, true); };
            rg.onkeydown = fld.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Enter') change(this, true); };
          });
        } });
      var v = await win.result;
      if (v === 'deal') {
        used++; cur.hagN = (cur.hagN || 0) + 1;
        var odds = T.haggleOdds(c), p = odds.p * Math.pow(K.fade, used - 1 - fails) * Math.pow((G.BALANCE && G.BALANCE.acct && G.BALANCE.acct.retryK) || 0.7, fails);
        var pu = R.purser();
        if (pu) await UI.say(U.pick(buy ? ['이만큼 한꺼번에 사 가는 손님이 흔하지 않을 텐데요. 셈을 다시 해 주시오.', '여러 가지를 통째로 사겠소. 운임 몫만큼은 빼 주시오.'] : ['이만큼 한꺼번에 넘기면 주인장도 수고를 던 셈이오. 값을 조금 더 쳐 주시오.', '여러 가지를 통째로 넘기겠소. 장부를 다시 보시오.']), G.Scenes.mateSpeaker('purser'));
        else await C.me(U.pick(buy ? ['이만큼 한꺼번에 사 가니 값을 좀 더 깎아 주게.', '여러 가지를 통째로 사겠네. 셈을 다시 해 주게.'] : ['이만큼 한꺼번에 넘기니 값을 좀 더 쳐 주게.', '여러 가지를 통째로 넘기겠네. 셈을 다시 해 주게.']));
        if (U.chance(p)) {
          var add = T.batchStep(c, nq) * (used > 1 ? 0.7 : 1);
          disc = Math.min(capE, disc + add);
          if (G.Growth) G.Growth.haggle();
          await C.say(k, U.pick(used > 1 ? ['허허, 끈질기군. 좋아, 조금 더 해 주지.', '알았네, 알았어. 이게 정말 마지막일세.'] : ['한꺼번에라면야… 좋아, 그렇게 하지.', '통째로라니 나쁘지 않군. 셈을 다시 해 보지.']));
          lines.push(used + '차 흥정 성공 ' + (buy ? '−' : '+') + Math.round(add * (buy ? 100 : 100 * K.sellK)) + '%');
          UI.toast(used + '차 흥정 성공 — 일괄 ' + (buy ? '할인 −' : '웃돈 +') + Math.round(disc * (buy ? 100 : 100 * K.sellK)) + '%', 'scales');
        } else {
          fails++;
          await C.say(k, U.pick(['그 값에는 못 하네.', '어림없는 소리 말게. 이미 싸게 쳐 주었네.', '그만 졸라도 되네. 값은 그대로일세.']));
          lines.push(used + '차 흥정 실패');
          UI.toast(used + '차 흥정이 거절당했다 — 값은 그대로' + (max - cur.hagN > 0 ? ' · ' + (max - cur.hagN) + '번 더 해 볼 수 있다 (거절당할수록 주인이 굳어진다)' : ''), 'scales', 4200);
        }
        keepBat();
        continue;
      }
      if (v !== 'go') return false;
      // 결제
      rs = ids.map(quote);
      if (buy) {
        if (checkBuy(c, rs, disc)) continue;
        var paid = 0, got = [];
        rs.forEach(function (r) { if (!r.q) return; var up = Math.max(1, Math.round(r.p * (1 - disc))); applyBuy(c, r.id, r.q, up); paid += up * r.q; got.push(G.GOOD[r.id].name + ' ' + r.q + '통'); });
        UI.toast(got.join(' · ') + '을 한꺼번에 샀다. (금화 ' + U.num(paid) + '닢' + (disc ? ', 일괄 할인 ' + Math.round(disc * 100) + '%' : '') + ')', 'coin', 5200);
        if (G.Audio) G.Audio.sfx('coin');
        G.Game.refreshHud();
        for (var gi = 0; gi < rs.length; gi++) { if (!rs[gi].q) continue; var ds = G.Disc.checkTrade(rs[gi].id, c); for (var di = 0; di < ds.length; di++) await G.Disc.find(ds[di], 'trade'); }
        return true;
      }
      var tot2 = 0, profit = 0, bonusAll = 0;
      rs.forEach(function (r) {
        if (!r.q || !s.fleet.cargo[r.id]) return;
        var sold = sellQty(c, r.id, Math.min(r.q, s.fleet.cargo[r.id].q));
        var bon = batchBonus(r.id, sold.otherTotal);
        if (bon) { s.player.gold += bon; s.stats.profit += bon; if (G.YardResearch) G.YardResearch.remember(); }
        tot2 += sold.total + bon; profit += sold.profit + bon; bonusAll += bon;
      });
      G.Game.refreshHud();
      UI.toast('짐 ' + rs.filter(function (r) { return r.q; }).length + '가지를 한꺼번에 팔아 금화 ' + U.num(tot2) + '닢을 받았다.' + (bonusAll ? ' (일괄 웃돈 +' + U.num(bonusAll) + ')' : ''), 'coin', 5200);
      tradePaid(profit, tot2);
      await bigDeal(c, profit);
      return true;
    }
  };

  /** 흥정의 지력·매력 (G.BALANCE.haggleStat): 지력·매력이 from(50) 이하이면 덤 0 — 예전 값이 바닥이고, 넘는 만큼 성공률(p)·깎는 폭(d)이 커진다.
      경리가 있으면 지력·매력 저마다 제독과 경리 가운데 높은 쪽으로 (장부를 따지는 사람과 말을 붙이는 사람이 나눠 맡는다).
      batchD: 일괄 거래 흥정 한 번의 덤·상한 덤, dealP·dealD: 시장 결제 추가 협상의 성공률·깎는 폭 덤 */
  T.haggleStat = function (c) {
    var K = (G.BALANCE && G.BALANCE.haggleStat) || {}, from = K.from == null ? 50 : K.from, top = K.top || 100;
    function v(k, i) {
      var me = R.stat(k) || 0, pu = R.purser(), mv = 0;
      if (pu && pu.m && R.mateStats) { var ms = R.mateStats(pu.m).st; mv = (ms && ms[i]) || 0; }
      return Math.max(me, mv);
    }
    var iv = v('int', 1), cha = v('cha', 3), oi = Math.max(0, Math.min(top, iv) - from), oc = Math.max(0, Math.min(top, cha) - from);
    var p = oi * (K.intP == null ? 0.003 : K.intP) + oc * (K.chaP == null ? 0.004 : K.chaP);
    var d = oi * (K.intD == null ? 0.0012 : K.intD) + oc * (K.chaD == null ? 0.0008 : K.chaD);
    var music = G.Cabins ? G.Cabins.musicDeals(c || C.city()) : { p: 0, d: 0 };
    var totalP = p + music.p, totalD = d + music.d;
    return { int: iv, cha: cha, p: totalP, d: totalD, statP: p, statD: d, music: music,
      batchD: totalD * (K.batchK == null ? 0.5 : K.batchK), dealP: totalP * (K.dealP == null ? 0.5 : K.dealP), dealD: totalD * (K.dealD == null ? 0.3 : K.dealD) };
  };
  T.haggleOdds = function (c) {
    var acct = R.skill('acct'), lv = C.langLv(c), pu = R.purser(), hs = T.haggleStat(c);
    // 매력이 50보다 낮아도 깎이지 않는다 — 지력·매력은 덤만 더한다 (T.haggleStat)
    var p = 0.25 + acct * 0.17 + (lv - 1) * 0.08 + hs.p + (pu ? 0.12 + pu.acct * 0.05 : 0) + (G.Cabins ? G.Cabins.fx('account', 'haggle') : 0) + (G.SkillCombos ? G.SkillCombos.bonus('haggle') : 0);
    var disc = 0.04 + acct * 0.03 + (pu ? 0.02 + pu.acct * 0.015 : 0) + hs.d;
    // 귀족의 권한: 작위가 있으면 유럽·이슬람 도시에서 더 잘, 더 많이 깎인다 (js/systems/court.js)
    var nb = G.Court ? G.Court.haggle(c) : null;
    if (nb) { p += nb.p; disc += nb.disc; }
    return { p: U.clamp(p, 0.08, pu || nb ? 0.95 : 0.92), disc: disc, pu: pu, noble: nb, stat: hs };
  };
  T.haggle = async function (c) {
    var cur = C.current(), k = keeper();
    if (cur.haggle) { await C.say(k, cur.haggle.ok ? '이미 충분히 깎아 주지 않았나!' : '더 이상 할 말 없네.'); return; }
    if ((cur.hagN || 0) >= T.hagMax()) { await C.say(k, '오늘은 흥정할 만큼 하지 않았나. 값은 그대로일세.'); return; }   // 일괄 거래에서 흥정을 다 썼다 (같은 한도를 나눠 쓴다)
    if (C.langLv(c) === 0) { await C.mate('말이 통하지 않는 것만은 어쩔 수가 없군요.'); cur.haggle = keepHag(c, { ok: false }); return; }
    var o = T.haggleOdds(c), pu = o.pu, puSp = pu ? G.Scenes.mateSpeaker('purser') : null;
    if (pu) await UI.say(U.pick(['주인장, 장부를 좀 봅시다. 지난달 시세가 이보다 한참 쌌소. 이 값이면 우리는 옆 가게로 가겠소.', '이 물건 값에 운임과 관세를 다 얹었구려. 우리가 통째로 사 줄 테니 거품은 빼시오.', '현금으로 한꺼번에 치르겠소. 그러니 셈을 다시 하시오 — 한 푼도 허투루 낼 생각 없소.']), puSp);
    else await C.me(U.pick(['주인장, 조금만 싸게 해 주게. 앞으로도 자주 들를 테니.', '이 값은 너무 비싸지 않은가. 옆 가게는 더 싸던데.', '많이 살 테니 값을 좀 깎아 주게.']));
    // 회계 단계만큼 흥정할 수 있다 — 거절당할 때마다 주인이 굳어진다 (G.BALANCE.acct.retryK)
    var used = cur.hagN || 0, max = T.hagMax(), K = (G.BALANCE && G.BALANCE.acct) || {};
    var ok = U.chance(o.p * Math.pow(K.retryK == null ? 0.7 : K.retryK, used));
    cur.hagN = used + 1;
    if (!ok && cur.hagN < max) {
      R.market(c.id).hag = { day: S().day, pv: R.stayNo(), h: null, n: cur.hagN };
      await C.say(k, U.pick(['허, 그 값에는 못 주네.', '어림없는 소리 말게.', '그 값이면 내가 밑지네.']));
      if (await osaHelp(c, cur)) return;   // 모항이면 소꿉친구가 나타나 거든다 (js/systems/osa.js)
      UI.toast('흥정이 거절당했다 — 오늘 ' + (max - cur.hagN) + '번 더 흥정할 수 있다 (회계 ' + (G.Acct ? G.Acct.lv() : 0) + (pu ? ' · 경리 +1' : '') + '). 거절당할수록 주인이 굳어진다.', 'scales', 4600);
      return;
    }
    if (ok && used) o.disc += 0.01 * used;   // 끈질기게 흥정해 얻으면 조금 더 깎인다
    if (ok) {
      var disc = Math.min(0.25 + (o.noble ? o.noble.disc : 0) + o.stat.d, o.disc + U.rf(0, 0.04));   // 지력·매력의 덤만큼 상한도 올라간다
      cur.haggle = keepHag(c, { ok: true, buy: 1 - disc, sell: 1 + disc * (pu ? 0.7 : 0.6) });
      if (G.Growth) G.Growth.haggle();
      await C.say(k, o.noble && !pu ? U.pick([o.noble.adr + '의 청을 어찌 물리치겠습니까. 특별히 그 값에 드리지요.', o.noble.adr + '께서 찾아 주신 것만도 영광입니다. 값은 넉넉히 빼 드리겠습니다.']) : U.pick(pu ? ['자네 경리는 무서운 사람이군… 알았네, 그 값에 주지.', '장부까지 들이밀다니! 좋아, 이번만일세.'] : ['허허, 자네한테는 못 당하겠군. 좋아, 특별히 싸게 해 주지.', '자네, 보는 눈이 있군. 득 보는 걸세.', '알았네, 알았어. 이번만일세.']));
      UI.toast('값 깎기 성공' + (pu ? '(경리 ' + pu.name + ')' : '') + (o.noble ? '(귀족의 권한 — ' + o.noble.title.ko + ')' : '') + '! 사는 값 -' + Math.round(disc * 100) + '%, 들여온 물건 파는 값 +' + Math.round(disc * (pu ? 70 : 60)) + '%' + statNote(o.stat), 'scales');
    } else if (!cur.haggle) {
      cur.haggle = keepHag(c, { ok: false });
      await C.say(k, U.pick(['어림없는 소리! 이 값도 밑지고 파는 걸세.', '싫으면 다른 데 가 보게.', '값을 깎으려거든 장사를 좀 더 배우고 오게.']));
      await osaHelp(c, cur);
    }
  };
  /** 알림 꼬리: 지력·매력이 보탠 몫 */
  function statNote(hs) {
    if (!hs) return '';
    function note(label, p, d) {
      return p > 0.0005 || d > 0.0005 ? ' (' + label + ' — 성공률 +' + Math.round(p * 100) + '%p, 깎는 폭 +' + Math.round(d * 1000) / 10 + '%p)' : '';
    }
    return note('지력 ' + hs.int + '·매력 ' + hs.cha, hs.statP, hs.statD) + (hs.music ? note('음악실', hs.music.p, hs.music.d) : '');
  }
  T.statNote = statNote;
  /** 모항에서 흥정이 막혔을 때 소꿉친구가 나타나 거든다 — 거들었으면 이번 방문의 값 깎기를 이룬 것으로 (js/systems/osa.js) */
  async function osaHelp(c, cur) {
    if (!G.Osa || !G.Osa.haggleHelp) return false;
    var oh = null; try { oh = await G.Osa.haggleHelp(c, 'trade'); } catch (e) { console.error(e); }
    if (!oh) return false;
    cur.haggle = keepHag(c, { ok: true, buy: 1 - oh.disc, sell: 1 + oh.disc * 0.6, osa: true });
    return true;
  }
})(window.G = window.G || {});
