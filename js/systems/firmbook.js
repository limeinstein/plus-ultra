/* 회사 장부 (G.FirmBook) — 2026-12-04 사용자 요청 「회사 장부를 일반 수첩과 별도로 · 재정 상태 · 동맹항 상태 · 교역로 상태 · 함대 상태 ·
   동맹항 관리를 지도 형태로 교역왕과 같은 구분(지역별)으로」
   ■ 열기: 총독부·해적 본부의 「회사 장부」 · 수첩 「계약·의뢰」의 회사 요약 아래 단추
   ■ 쪽: 재정 · 동맹항 지도 · 교역로 · 함대 · 경쟁사 · 연보 — 한 쪽에 한 가지씩 (화면이 길어지지 않게)
     · 재정: 회사 금고(본부 금고) · 지난달·12달 갈래별 수입/지출 · 달마다 순익 막대 · 함대별 순익 · 적자 경보
     · 동맹항 지도: 교역권(유럽·아프리카·인도·태평양·북방 유라시아·아메리카 — js/systems/tradeking.js) 단추로 바꿔 보는 해도.
       항구마다 누구의 동맹항인지 빛깔로, 우리 우호항은 고리로, 본부·지사는 별로. 아래 표에서 그 지역 항구에 곧바로 투자한다.
     · 교역로 · 함대 · 경쟁사(바다 소식·매물) · 연보
   ■ 아래 단추: 투자한다 · 해적단을 보낸다 · 인수 제안(n) · 닫기 */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var FM = G.Firm, FB = G.FirmBook = {};
  function K() { return G.BALANCE.firm; }
  function S() { return G.Game && G.Game.state; }
  function city(id) { return G.CITY_DATA[id]; }
  function cname(id) { var c = city(id); return c ? G.N(c.name) : G.I18N.tx('어느 항구'); }
  function num(n) { return U.num(Math.round(n || 0)); }
  function esc(t) { return U.esc(String(t == null ? '' : t)); }
  function txt(t) { return esc(G.I18N.tx(t)); }
  function pct(v) { return Math.round(v) + '%'; }
  function bar(v, cls, w) { return '<span style="display:inline-block;width:' + (w || 80) + 'px;vertical-align:middle">' + UI.bar(Math.max(0, Math.min(100, v)), 100, cls || '') + '</span>'; }
  function signed(v) { v = Math.round(v || 0); return (v > 0 ? '+' : v < 0 ? '−' : '') + U.num(Math.abs(v)); }
  function money(v) { v = Math.round(v || 0); return '<span style="color:' + (v < 0 ? '#8a1c1c' : v > 0 ? '#2f6b34' : 'inherit') + '">' + signed(v) + '</span>'; }
  function stars(n) { var s = FM.starOf(n); return '<span style="color:#b8860b;letter-spacing:1px">' + '★'.repeat(s) + '<span style="opacity:.25">' + '★'.repeat(5 - s) + '</span></span>'; }
  function chip(col) { return '<span style="display:inline-block;width:12px;height:12px;border-radius:2px;background:' + col + ';border:1px solid rgba(0,0,0,.4);vertical-align:-1px;margin-right:4px"></span>'; }
  var TABS = [['money', '재정'], ['map', '동맹항 지도'], ['routes', '교역로'], ['fleet', '함대'], ['rivals', '경쟁사'], ['annals', '연보']];
  var last = { tab: 'money', area: null };

  // ================================================================ 교역권 (교역왕과 같은 구분)
  var areaCache = {};
  FB.area = function (cid) {
    if (areaCache[cid] !== undefined) return areaCache[cid];
    var c = city(cid), a = c && G.TradeKing ? G.TradeKing.continent(c) : null;
    if (!a && c) {   // 지역이 없는 곳은 가장 가까운 도시를 따른다
      var best = null, bd = 1e9;
      G.CITY_DATA.forEach(function (x) { if (!x || x === c || x.region == null) return; var d = G.Geo.dist(c.lon, c.lat, x.lon, x.lat); if (d < bd) { bd = d; best = x; } });
      a = best ? G.TradeKing.continent(best) : 'eu';
    }
    areaCache[cid] = a;
    return a;
  };
  function areas() { return (G.TradeKing && G.TradeKing.CONTS) || []; }
  /** 이 교역권에서 다루는 항구: 영향력이 있거나 · 본부·지사 · 경쟁사가 자리 잡은 곳 */
  function portsIn(area) { return FM.portsInPlay().filter(function (cid) { return FB.area(cid) === area; }); }
  function owner(cid) {
    if (FM.tier(cid) === 2) return { me: true, col: FM.color(), name: FM.name() };
    var rid = FM.st().rally[cid], r = rid && FM.rivalById(rid);
    return r ? { r: r, col: FM.rivalColor(r), name: FM.rivalName(r) } : null;
  }

  // ================================================================ 쪽: 재정
  var CATS = [['squads', '함대 순익 (임금 포함)'], ['income', '상관 수익 (우호항·동맹항)'], ['defense', '본부·지사 사수'], ['invest', '투자'], ['ships', '배 구입·개조'], ['events', '사건'], ['acquire', '인수']];
  var INFO = [['bonus', '└ 그 가운데 단골 덤'], ['raid', '└ 그 가운데 습격 피해']];
  function pageMoney() {
    var f = FM.st(), H = f.book.hist, lastM = H[H.length - 1] || {}, y12 = H.slice(-12);
    var sum12 = function (k) { return U.sum(y12, function (h) { return h[k] || 0; }); };
    var incNow = U.sum(Object.keys(f.ally), function (cid) { return FM.portIncome(+cid); });
    var net12 = U.sum(y12, function (h) { return h.net || 0; });
    var cards = [
      ['회사 금고', num(FM.treasury()) + '닢', cname(f.base) + ' 본부 금고'],
      ['지난달 순익', money(lastM.net || 0) + '닢', lastM.ym ? Math.floor(lastM.ym / 100) + '년 ' + (lastM.ym % 100) + '월' : '아직 없음'],
      ['최근 ' + y12.length + '달 순익', money(net12) + '닢', '함대·상관 수익 − 지출'],
      ['상관 수익 (이번 달 어림)', G.T('+{gold}닢', { gold: num(incNow) }), '우호항·동맹항 ' + Object.keys(f.ally).length + '곳']
    ].map(function (c) { return '<div style="flex:1;border:1px solid rgba(110,80,40,.35);background:rgba(255,250,236,.45);padding:6px 10px"><div class="muted" style="font-size:14px">' + c[0] + '</div><div style="font-size:21px;font-weight:bold">' + c[1] + '</div><div class="muted" style="font-size:13px">' + esc(c[2]) + '</div></div>'; }).join('');
    var rows = CATS.map(function (k) { return '<tr><td>' + k[1] + '</td><td class="num">' + money(lastM[k[0]]) + '</td><td class="num">' + money(sum12(k[0])) + '</td></tr>'; }).join('') +
      INFO.map(function (k) { return '<tr class="muted"><td>' + k[1] + '</td><td class="num">' + signed(lastM[k[0]]) + '</td><td class="num">' + signed(sum12(k[0])) + '</td></tr>'; }).join('') +
      '<tr style="font-weight:bold"><td>합계</td><td class="num">' + money(lastM.net) + '</td><td class="num">' + money(net12) + '</td></tr>';
    // 달마다 순익 막대
    var mx = Math.max(1, Math.max.apply(null, y12.map(function (h) { return Math.abs(h.net || 0); })));
    var bars = y12.length ? '<div style="display:flex;align-items:flex-end;gap:4px;height:110px;border-bottom:1px solid #8a7450;margin-top:6px">' + y12.map(function (h) {
      var v = h.net || 0, hp = Math.round(Math.abs(v) / mx * 100);
      return '<div title="' + Math.floor(h.ym / 100) + '년 ' + (h.ym % 100) + '월 ' + signed(v) + '닢" style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;height:100%"><div style="height:' + Math.max(2, hp) + '%;background:' + (v < 0 ? '#a9463a' : '#5b9a5d') + '"></div></div>';
    }).join('') + '</div><div style="display:flex;gap:4px;font-size:12px" class="muted">' + y12.map(function (h) { return '<div style="flex:1;text-align:center">' + (h.ym % 100) + '월</div>'; }).join('') + '</div>' : '<div class="muted">한 달이 지나면 장부가 쌓인다.</div>';
    // 함대별
    var sq = FM.squads().map(function (q) {
      var pl = q.pl || [], three = U.sum(pl.slice(-3), function (v) { return v; }), alarm = FM.lossAlarm(q);
      return '<tr' + (alarm ? ' style="background:rgba(169,70,58,.12)"' : '') + '><td>' + txt(q.name) + '</td><td class="num">' + money(pl[pl.length - 1] || 0) + '</td><td class="num">' + money(three) + '</td><td>' +
        (alarm ? '<b style="color:#8a1c1c">적자 경보</b> <small>항로를 바꾸거나 해산을 생각</small>' : (q.lossM ? '<span style="color:#8a1c1c">적자 ' + q.lossM + '달째</span>' : '흑자')) + '</td></tr>';
    }).join('');
    var inv = Object.keys(f.inf).filter(function (cid) { return f.inf[cid].inv >= 1; }).map(function (cid) {
      cid = +cid; var e = f.inf[cid];
      return '<tr><td>' + esc(cname(cid)) + '</td><td class="num">' + Math.round(e.inv) + '점</td><td>' + FM.tierName(FM.tier(cid)) + '</td><td class="num">' + (FM.portIncome(cid) ? '+' + num(FM.portIncome(cid)) : '—') + '</td></tr>';
    }).join('');
    return '<div style="display:flex;gap:8px">' + cards + '</div>' +
      '<div style="display:flex;gap:16px;margin-top:10px"><div style="flex:1.1"><b>갈래별 수입·지출</b><table class="tbl" style="width:100%;font-size:15px"><tr><th>갈래</th><th class="num">지난달</th><th class="num">최근 12달</th></tr>' + rows + '</table></div>' +
      '<div style="flex:1"><b>달마다 순익</b>' + bars + '<div style="margin-top:8px"><b>함대별 순익</b> <small class="muted">(지난달 · 최근 석 달)</small></div><table class="tbl" style="width:100%;font-size:15px"><tr><th>함대</th><th class="num">지난달</th><th class="num">석 달</th><th>형편</th></tr>' + (sq || '<tr><td colspan="4" class="muted">함대가 없다</td></tr>') + '</table></div></div>' +
      (inv ? '<div style="margin-top:8px"><b>투자 지분</b> <small class="muted">— 지분은 달마다 1.5%씩 줄고, 우호항·동맹항이면 상관 수익으로 돌아온다</small><table class="tbl" style="width:100%;font-size:15px"><tr><th>항구</th><th class="num">지분</th><th>단계</th><th class="num">상관 수익/달</th></tr>' + inv + '</table></div>' : '');
  }

  // ================================================================ 쪽: 동맹항 지도
  var MW = 1000, MH = 330;
  function boxFor(area) {
    var L = portsIn(area).map(city).filter(Boolean);
    if (!L.length) L = G.CITY_DATA.filter(function (c) { return c && c.port && R.cityExists(c) && G.TradeKing.continent(c) === area && (c.size || 1) >= 3; });
    var lo0 = 1e9, lo1 = -1e9, la0 = 1e9, la1 = -1e9;
    L.forEach(function (c) { lo0 = Math.min(lo0, c.lon); lo1 = Math.max(lo1, c.lon); la0 = Math.min(la0, c.lat); la1 = Math.max(la1, c.lat); });
    if (!isFinite(lo0)) { lo0 = -20; lo1 = 40; la0 = 20; la1 = 60; }
    lo0 -= 5; lo1 += 5; la0 -= 4; la1 += 4;
    var span = Math.max(30, lo1 - lo0, (la1 - la0) * MW / MH), cx = (lo0 + lo1) / 2, cy = (la0 + la1) / 2, hs = span * MH / MW;
    return { lon0: cx - span / 2, lon1: cx + span / 2, lat0: Math.max(-75, cy - hs / 2), lat1: Math.min(80, cy + hs / 2) };
  }
  function drawMap(cv, area) {
    var box = boxFor(area), ctx = cv.getContext('2d');
    box.layers = G.DiscoverySign.paperLayers(cv, MW, MH);
    var base = G.Info.chartCanvas(MW, MH, box);
    ctx.drawImage(base, 0, 0);
    function px(lon, lat) { return [(lon - box.lon0) / (box.lon1 - box.lon0) * MW, (box.lat1 - lat) / (box.lat1 - box.lat0) * MH]; }
    var H = FM.homes(), f = FM.st();
    ctx.font = 'bold 13px ' + getComputedStyle(document.body).fontFamily;
    var drawn = [];
    portsIn(area).sort(function (a, b) { return (city(a).size || 1) - (city(b).size || 1); }).forEach(function (cid) {
      var c = city(cid), p = px(c.lon, c.lat); if (p[0] < -5 || p[0] > MW + 5 || p[1] < -5 || p[1] > MH + 5) return;
      var o = owner(cid), t = FM.tier(cid), rad = 4 + (c.size || 1) * 1.5;
      ctx.beginPath(); ctx.arc(p[0], p[1], rad, 0, 7);
      ctx.fillStyle = o ? o.col : 'rgba(240,230,205,.9)'; ctx.fill();
      ctx.lineWidth = t === 1 ? 3 : 1.4; ctx.strokeStyle = t === 1 ? FM.color() : '#2a1c0c'; ctx.stroke();
      if (H[cid]) {   // 본부·지사: 별
        ctx.fillStyle = '#f6d36a'; ctx.strokeStyle = '#3a2a10'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 4 : 9; ctx.lineTo(p[0] + Math.cos(a) * rr, p[1] - rad - 9 + Math.sin(a) * rr); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      if (f.warned[cid]) { ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 2; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(p[0], p[1], rad + 6, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
      drawn.push({ c: c, p: p, rad: rad, o: o });
    });
    // 이름 (겹치면 건너뛴다)
    var boxes = [];
    drawn.slice().sort(function (a, b) { return (b.o ? 1 : 0) - (a.o ? 1 : 0) || (b.c.size || 1) - (a.c.size || 1); }).forEach(function (d) {
      var name = G.N(d.c.name);
      var w = ctx.measureText(name).width, x = d.p[0] + d.rad + 3, y = d.p[1] + 4;
      if (x + w > MW) x = d.p[0] - d.rad - 3 - w;
      var bb = [x - 2, y - 13, w + 4, 17];
      if (boxes.some(function (o) { return bb[0] < o[0] + o[2] && bb[0] + bb[2] > o[0] && bb[1] < o[1] + o[3] && bb[1] + bb[3] > o[1]; })) return;
      boxes.push(bb);
      ctx.fillStyle = 'rgba(255,248,230,.78)'; ctx.fillRect(bb[0], bb[1], bb[2], bb[3]);
      ctx.fillStyle = d.o && d.o.me ? FM.color() : '#2a1c0c'; ctx.fillText(name, x, y);
    });
  }
  function pageMap(area) {
    var A = areas(), counts = {};
    A.forEach(function (a) { counts[a.id] = portsIn(a.id).filter(function (cid) { return FM.tier(cid) === 2; }).length; });
    var bar0 = '<div class="ck-cats" style="margin-bottom:6px">' + A.map(function (a) {
      var n = portsIn(a.id).length;
      return '<button type="button" class="ck-cat' + (a.id === area ? ' on' : '') + '" data-area="' + a.id + '">' + esc(a.name) + ' <small>동맹 ' + counts[a.id] + ' / ' + n + '</small></button>';
    }).join('') + '</div>';
    var L = portsIn(area).map(function (cid) { return { cid: cid, sh: FM.share(cid), t: FM.tier(cid) }; }).sort(function (a, b) { return b.t - a.t || b.sh - a.sh; });
    var present = {};
    L.forEach(function (x) { var o = owner(x.cid); if (o && o.r) present[o.r.id] = o.r; FM.shares(x.cid).list.slice(0, 1).forEach(function (y) { present[y.r.id] = y.r; }); });
    var legend = '<div style="font-size:14px;margin:4px 0">' + chip(FM.color()) + esc(FM.name()) + ' ' + txt('동맹항') + ' &nbsp; <span style="display:inline-block;width:10px;height:10px;border-radius:50%;border:3px solid ' + FM.color() + ';vertical-align:-1px"></span> ' + txt('우호항') + ' &nbsp; ★ ' + txt('본부·지사') + ' &nbsp; <span style="color:#c0392b">◌</span> ' + txt('위기') + ' &nbsp; ' +
      Object.keys(present).map(function (id) { return chip(FM.rivalColor(present[id])) + esc(FM.rivalName(present[id], true)); }).join(' &nbsp; ') + '</div>';
    var H = FM.homes();
    var rows = L.map(function (x) {
      var sh = FM.shares(x.cid), top = sh.list[0], aim = FM.alive().filter(function (r) { return (r.focus && r.focus.c === x.cid) || (r.focus2 && r.focus2.c === x.cid); });
      return '<tr><td>' + (H[x.cid] ? '★ ' : '') + esc(cname(x.cid)) + (H[x.cid] ? ' <small class="muted">' + (H[x.cid] === 'branch' ? '지사' : '본부') + '</small>' : '') + '</td><td>' + bar(x.sh, x.t === 2 ? 'green' : '') + ' <b>' + pct(x.sh) + '</b></td><td>' +
        (x.t === 2 ? '<b>동맹항</b>' : x.t === 1 ? '우호항' : '<span class="muted">일반</span>') + (FM.st().warned[x.cid] ? ' <b style="color:#8a1c1c">위기</b>' : '') + '</td><td><small>' +
        (top ? chip(FM.rivalColor(top.r)) + esc(FM.rivalName(top.r, true)) + ' ' + pct(top.v / sh.total * 100) : '<span class="muted">—</span>') + ' · ' + txt('현지 ' + pct(sh.local / sh.total * 100)) + '</small></td><td class="num">' + (FM.portIncome(x.cid) ? '+' + num(FM.portIncome(x.cid)) : '—') + '</td><td><small style="color:#8a1c1c">' +
        aim.map(function (r) { return esc(FM.rivalName(r, true)); }).join('·') + '</small></td><td><button type="button" class="btn small" data-invest="' + x.cid + '">투자</button></td></tr>';
    }).join('');
    return bar0 + '<div style="max-width:' + MW + 'px;border:1px solid #6a5232"><canvas class="fb-map" width="' + MW + '" height="' + MH + '" style="width:100%;display:block"></canvas></div>' + legend +
      '<table class="tbl" style="width:100%;font-size:15px"><tr><th>항구</th><th>우리 몫</th><th>단계</th><th>가장 센 경쟁사</th><th class="num">상관 수익/달</th><th>노리는 회사</th><th></th></tr>' + (rows || '<tr><td colspan="7" class="muted">이 지역에서는 아직 다투는 항구가 없다 — 상선대를 보내거나 장사하면 생긴다.</td></tr>') + '</table>';
  }

  // ================================================================ 쪽: 교역로 · 함대
  function pageRoutes() {
    var f = FM.st(), keys = Object.keys(f.routes).sort(function (a, b) { return f.routes[b].n - f.routes[a].n; });
    if (!keys.length) return '<div class="muted">아직 교역로가 없다 — 상선대에 항로를 정하면 생긴다. 바다(지역)를 넘는 항로도 된다.</div>';
    return '<div class="muted" style="font-size:14px;margin-bottom:4px">왕복 ' + K().route.stars.slice(1).join('·') + '번이면 ★2~5 (뱃길 ' + K().route.legDeg + '°가 한 왕복 — 짧은 항로는 덜 쌓인다) · 닿은 항구가 동맹항이면 두 배 · 끊기면 석 달마다 ★ 하나</div>' +
      '<table class="tbl" style="width:100%;font-size:15px"><tr><th>항로</th><th>단골</th><th class="num">뱃길</th><th>이익 덤</th><th class="num">지난달 순익</th><th>형편</th></tr>' + keys.map(function (key) {
        var rec = f.routes[key], why = FM.brokenWhy(rec), qs = FM.squadsOn(rec), next = K().route.stars[FM.starOf(rec.n)];
        var month = U.sum(qs, function (q) { return (q.pl || [])[(q.pl || []).length - 1] || 0; });
        var bonus = why ? '—' : '+' + Math.round(FM.bonusOf(rec) * 100) + '%' + (rec.boom && S().day < rec.boom ? ' <small>풍년</small>' : '');
        var areaTxt = FB.area(rec.a) !== FB.area(rec.b) ? ' <small class="tag">지역을 넘는 항로</small>' : '';
        return '<tr><td>' + esc(cname(rec.a)) + ' ⇄ ' + esc(cname(rec.b)) + areaTxt + '</td><td>' + stars(rec.n) + ' <small class="muted">' + (next != null ? '왕복 ' + Math.floor(rec.n) + '/' + next : '최고') + '</small></td><td class="num">' + (rec.len ? Math.round(rec.len) + '°' : '—') + '</td><td>' + bonus + '</td><td class="num">' + (qs.length ? money(month) : '—') + '</td><td>' +
          (!qs.length ? '<span class="muted">쉬는 중 <small>상선대를 보내면 이어진다 · 석 달마다 ★ 하나씩 잊힌다</small></span>' :
            why ? '<b style="color:#8a1c1c">끊김</b> <small>' + esc(FM.localText(why)) + '</small>' : '정상 <small class="muted">' + qs.map(function (q) { return txt(q.name); }).join('·') + '</small>') + '</td></tr>';
      }).join('') + '</table>';
  }
  function pageFleet() {
    var L = FM.squads();
    if (!L.length) return '<div class="muted">회사에 속한 상선대·해적단이 없다.</div>';
    var Lk = K().loss;
    return '<div class="muted" style="font-size:14px;margin-bottom:4px">배가 셋 아래로 줄면 적립금(임금 ' + G.BALANCE.squads.keepWage + '달치를 남기고)과 본부 금고로 곧바로 채우고, 본부 금고에 번 돈이 넉넉하면 배를 늘리거나 고친다(배는 부하 수만큼). 해적단은 털어 온 상선을 함대에 넣는다. ' +
      '상선대가 ' + Lk.alarm + '달 내리 적자거나 ' + Lk.block + '달째 출항하지 못하면 회사 서기가 더 남는 항로로 바꾼다.</div>' +
      '<table class="tbl" style="width:100%;font-size:15px"><tr><th>함대</th><th>선박</th><th class="num">부하</th><th class="num">적립금</th><th class="num">석 달 순익</th><th class="num">배에 쓴 돈</th><th>형편</th></tr>' + L.map(function (q) {
        var hp = U.sum(q.ships, function (s0) { return s0.hp; }) / Math.max(1, U.sum(q.ships, function (s0) { return s0.maxHp; })) * 100;
        var prob = G.Squads.problem(q), three = U.sum((q.pl || []).slice(-3), function (v) { return v; });
        var lastLog = (q.log || [])[0];
        return '<tr' + (FM.lossAlarm(q) ? ' style="background:rgba(169,70,58,.12)"' : '') + '><td><b>' + txt(q.name) + '</b><br><small class="muted">' + (q.kind === 'pirate' ? '해적단 · ' + esc(G.Ships.ZONE_NAME[q.zone] || '') : esc(q.route ? cname(q.route.a) + ' ⇄ ' + cname(q.route.b) : '항로 없음')) + '</small></td><td>' + q.ships.length + '척 / ' + G.Squads.shipCap(q) + ' ' + bar(hp, hp < 50 ? 'red' : '', 50) +
          (q.captured ? '<br><small class="muted">나포 ' + q.captured + '척</small>' : '') + '</td><td class="num">' + q.mates.length + '</td><td class="num">' + num(q.purse) + '</td><td class="num">' + money(three) + '</td><td class="num">' + num(q.capex || 0) + '</td><td>' +
          (prob ? '<b style="color:#8a1c1c">멈춤</b> <small>' + esc(prob) + '</small>' : FM.lossAlarm(q) ? '<b style="color:#8a1c1c">적자 경보</b>' : esc(G.Squads.statusText(q))) +
          (lastLog ? '<br><small class="muted">' + esc(FM.localText(lastLog.t)) + '</small>' : '') +
          (q.kind === 'merchant' ? ' <button type="button" class="btn small" data-route="' + esc(q.id) + '">항로를 바꾼다</button>' : '') + '</td></tr>';
      }).join('') + '</table>';
  }

  // ================================================================ 쪽: 경쟁사 · 연보
  var STN = ['체력', '지력', '무력', '매력'];
  function relation(r) {
    var t = [];
    if (FM.atWar(r, 'me')) t.push('<b style="color:#8a1c1c">전쟁 중인 나라</b>');
    if (r.lent) t.push(txt('제휴(돈을 빌려줌)')); else if (r.truce && S().day < r.truce) t.push(txt('휴전')); else if (r.real && G.Company.isMember(r.real)) t.push(txt('제독이 회원'));
    if (r.sale != null && FM.offers().indexOf(r) >= 0) t.push('<b>매물</b>');
    return t.join(' · ');
  }
  function pageRivals() {
    var here = FM.rivalsHere(), others = FM.alive().filter(function (r) { return here.indexOf(r) < 0; });
    function rowOf(r) {
      var boss = '';
      if (r.boss && G.MATE[r.boss]) {
        var d = G.MATE[r.boss], b0 = FM.baseStats(r.boss);
        boss = '<br><small>대표 <b>' + esc(d.name) + '</b> — ' + (d.st || []).map(function (v, i) { var up = b0 && b0.st[i] != null ? v - b0.st[i] : 0; return STN[i] + ' ' + v + (up ? '<span style="color:#2f6b34">(+' + up + ')</span>' : ''); }).join(' · ') + '</small>';
      }
      var keep = FM.keepPorts(r).map(cname).join('·'), aim = [r.focus, r.focus2].filter(Boolean).map(function (t) { return cname(t.c); }).join('·');
      return '<tr><td>' + chip(FM.rivalColor(r)) + '<b>' + esc(FM.rivalName(r)) + '</b><br><small class="muted">' + (r.real ? '역사의 특허 회사 · ' + esc(r.nation || '') : '가상의 회사 · ' + esc(r.nation || '') + ' · 본거지 ' + esc(cname(r.home))) + ' · ' + esc(K().moodName[r.mood] || '') + '</small>' + boss + '</td>' +
        '<td class="num">' + FM.fleets(r) + '</td><td>' + bar(r.vigor, r.vigor < 20 ? 'red' : '', 60) + ' ' + Math.round(r.vigor) + '</td><td class="num">' + FM.allyCount(r) + '</td><td><small>' + esc(keep || '—') + '</small></td><td><small>' + esc(aim || '—') + '</small></td><td><small>' + relation(r) + '</small></td></tr>';
    }
    var head = '<tr><th>회사</th><th class="num">상선대</th><th>기세</th><th class="num">동맹항</th><th>사수하는 항구</th><th>노리는 항구</th><th>관계</th></tr>';
    var offers = FM.offers().map(function (r) {
      return '<div style="padding:4px 0">' + chip(FM.rivalColor(r)) + '<b>' + esc(FM.rivalName(r)) + '</b> ' + (r.dead ? '(무너짐 — 남은 장부)' : '(기울어 매물)') + ' · 금화 ' + num(FM.acquirePrice(r)) + '닢 · 남은 날 ' + Math.max(0, K().rival.offerDays - (S().day - r.sale)) + '일 ' +
        '<button type="button" class="btn small" data-acq="' + r.id + '">살펴본다</button></div>';
    }).join('');
    var gone = FM.st().rivals.filter(function (r) { return r.dead; }).map(function (r) {
      var merge = r.merged && FM.rivalById(r.merged);
      var result = merge ? G.T('{rival}에 합병', { rival: FM.rivalName(merge, true) }) : G.I18N.tx(r.sold === 'me' ? '우리가 인수' : '무너짐');
      return esc(FM.rivalName(r)) + ' (' + Math.floor(r.dead / 10000) + ' · ' + esc(result) + ')';
    }).join(', ');
    var logs = FM.st().seaLog.slice(-12).reverse().map(function (x) { return '<div style="font-size:14px;border-bottom:1px dotted rgba(110,80,40,.3);padding:2px 0"><span class="muted">' + Math.floor(x.d / 10000) + '.' + (Math.floor(x.d / 100) % 100) + '</span> ' + esc(FM.localText(x.t)) + '</div>'; }).join('');
    return (offers ? '<div style="border:1px solid #b8860b;background:rgba(214,176,102,.15);padding:6px 10px;margin-bottom:8px"><b>매물</b> — 반년 안에 사지 않으면 그 바다의 역사 회사가 합병한다' + offers + '</div>' : '') +
      '<b>우리 바다의 경쟁사</b><table class="tbl" style="width:100%;font-size:15px">' + head + (here.map(rowOf).join('') || '<tr><td colspan="7" class="muted">없다</td></tr>') + '</table>' +
      (others.length ? '<details style="margin-top:6px"><summary><b>다른 바다의 회사</b> <small class="muted">(' + others.length + ' — 그 바다로 장사를 넓히면 맞붙는다)</small></summary><table class="tbl" style="width:100%;font-size:15px">' + head + others.map(rowOf).join('') + '</table></details>' : '') +
      (gone ? '<div class="muted" style="margin-top:6px;font-size:14px">사라진 회사: ' + gone + '</div>' : '') +
      '<div style="margin-top:8px"><b>바다 소식</b> <small class="muted">— 경쟁사끼리의 해적질·합병·동맹항 다툼</small>' + (logs || '<div class="muted">아직 없다</div>') + '</div>';
  }
  function pageAnnals() {
    var A = FM.st().annals.slice().reverse();
    return A.length ? A.map(function (a) {
      return '<div style="padding:6px 0;border-bottom:1px solid #d8c9a8;font-size:15px"><b style="font-size:17px">' + a.y + '년</b> — <b>' + esc(FM.localText(a.head)) + '</b><br>함대가 남긴 돈 ' + num(a.profit) + '닢' + (a.income != null ? ' · 상관 수익 ' + num(a.income) + '닢' : '') + ' · 동맹항 ' + a.allies + ' · 교역로 ' + a.routes + ' (★ ' + a.stars + ')' +
        (a.gained.length ? '<br>얻은 동맹항: ' + esc(a.gained.map(G.N).join(', ')) : '') + (a.lost.length ? '<br>잃은 동맹항: ' + esc(a.lost.map(G.N).join(', ')) : '') + (a.fell.length ? '<br>사라진 경쟁사: ' + esc(a.fell.map(FM.localText).join(', ')) : '') +
        (a.ev && a.ev.length ? '<br><small class="muted">' + esc(a.ev.map(FM.localText).join(' · ')) + '</small>' : '') + (a.rivals && a.rivals.length ? '<br><small class="muted">경쟁사 기세: ' + esc(a.rivals.map(FM.localText).join(' · ')) + '</small>' : '') + '</div>';
    }).join('') : '<div class="muted">아직 연보가 없다 — 해가 바뀌면 지난 한 해를 적는다.</div>';
  }

  // ================================================================ 창
  /** 회사 장부를 연다 (tab: 처음 볼 쪽) */
  FB.open = async function (c, tab) {
    if (!FM.founded()) return;
    if (tab) last.tab = tab;
    for (;;) {
      if (!FM.founded()) return;
      var out = []; FM.portsInPlay().forEach(function (cid) { out = out.concat(FM.evalPort(cid)); }); G.FirmUI.toastAll(out);
      if (!last.area) last.area = FB.area(FM.st().base) || 'eu';
      var pir = FM.squads().filter(function (q) { return q.kind === 'pirate'; }), offers = FM.offers();
      var buttons = [{ label: '투자한다', value: 'invest' }, { label: '해적단을 보낸다', value: 'harass', disabled: !pir.length }];
      if (offers.length) buttons.push({ label: '인수 제안 (' + offers.length + ')', value: 'acquire' });
      buttons.push({ label: '닫기', value: null, cls: 'navy' });
      var f = FM.st();
      var stamp = Math.floor(f.founded / 10000);
      var founded = city(f.base) ? G.T('{year}년 {port}에 세움', { year: stamp, port: cname(f.base) }) : G.T('{year}년 세움', { year: stamp });
      var head = '<div style="display:flex;align-items:center;gap:10px;font-size:19px;margin-bottom:6px"><span style="display:inline-block;width:26px;height:18px;background:' + FM.color() + ';border:1px solid #333"></span><b>' + esc(f.name) + '</b>' +
        '<span class="muted" style="font-size:15px">' + txt(FM.kind()) + ' · ' + esc(founded) + ' · ' + txt(S().date.y + '년 ' + S().date.m + '월') + ' · ' +
        txt('금고 ' + num(FM.treasury()) + '닢') + ' · ' + txt('동맹항 ' + FM.myAllies().length) + ' · ' + txt('교역로 ' + Object.keys(f.routes).length) + ' · ' + txt('함대 ' + FM.squads().length) + '</span></div>';
      var tabs = '<div class="ck-cats fb-tabs" style="margin-bottom:8px">' + TABS.map(function (t) { return '<button type="button" class="ck-cat' + (t[0] === last.tab ? ' on' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
      var win = UI.window({ title: '회사 장부 — ' + f.name, icon: 'book', width: 1120, height: 760, html: head + alerts() + tabs + '<div class="fb-page"></div>', buttons: buttons });
      win.el.classList.add('firm-book');
      var page = win.content.querySelector('.fb-page');
      var render = function () {
        var t = last.tab;
        page.innerHTML = t === 'money' ? pageMoney() : t === 'map' ? pageMap(last.area) : t === 'routes' ? pageRoutes() : t === 'fleet' ? pageFleet() : t === 'rivals' ? pageRivals() : pageAnnals();
        U.$$('.fb-tabs .ck-cat', win.content).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === t); });
        if (t === 'map') {
          var cv = page.querySelector('canvas.fb-map'); try { drawMap(cv, last.area); } catch (e) { console.error(e); }
          U.$$('[data-area]', page).forEach(function (b) { b.onclick = function () { last.area = b.getAttribute('data-area'); render(); }; });
        }
        U.$$('[data-invest]', page).forEach(function (b) { b.onclick = function () { win.close('inv:' + b.getAttribute('data-invest')); }; });
        U.$$('[data-acq]', page).forEach(function (b) { b.onclick = function () { win.close('acq:' + b.getAttribute('data-acq')); }; });
        U.$$('[data-route]', page).forEach(function (b) { b.onclick = function () { win.close('route:' + b.getAttribute('data-route')); }; });
      };
      U.$$('.fb-tabs .ck-cat', win.content).forEach(function (b) { b.onclick = function () { last.tab = b.getAttribute('data-tab'); if (G.Audio) G.Audio.sfx('page'); render(); win.content.scrollTop = 0; }; });
      render();
      FB._win = win;
      var v = await win.result;
      FB._win = null;
      if (v == null) return;
      if (v === 'invest') await G.FirmUI.investFlow();
      else if (v === 'harass') await G.FirmUI.harassFlow();
      else if (v === 'acquire') await G.FirmUI.acquireFlow();
      else if (String(v).indexOf('inv:') === 0) await G.FirmUI.investFlow(+String(v).slice(4));
      else if (String(v).indexOf('acq:') === 0) await G.FirmUI.acquireEvent(FM.rivalById(String(v).slice(4)), true);
      else if (String(v).indexOf('route:') === 0) { var rq = G.Squads.get(String(v).slice(6)); if (rq && G.Squads.routeWin) { var okR = await G.Squads.routeWin(rq); if (okR) { rq.lossM = 0; rq.pl = []; rq.blockM = 0; } } }
    }
  };
  function alerts() {
    var f = FM.st(), out = [];
    Object.keys(f.warned).forEach(function (cid) {
      var c = city(+cid);
      if (!c || !R.cityExists(c) || FM.tier(+cid) !== 2) { delete f.warned[cid]; return; }
      out.push('【동맹항 위기】 ' + c.name + ' ' + pct(FM.share(+cid)) + ' — ' + K().inf.allyOut + '% 밑이면 잃는다');
    });
    Object.keys(f.routes).forEach(function (key) { var rec = f.routes[key], why = FM.brokenWhy(rec); if (why && FM.squadsOn(rec).length) out.push('【교역로 끊김】 ' + cname(rec.a) + ' ⇄ ' + cname(rec.b) + ' — ' + why); });
    FM.squads().forEach(function (q) { if (FM.lossAlarm(q)) out.push('【적자 사업】 ' + q.name + ' — 여섯 달 넘게 적자'); });
    if (FM.offers().length) out.push('【매물】 ' + FM.offers().map(function (r) { return r.name; }).join(', ') + ' — 「경쟁사」 쪽에서 살펴본다');
    if (out.length > 4) out = out.slice(0, 4).concat(['… 그 밖에 ' + (out.length - 4) + '건']);
    return out.length ? '<div style="background:#f6e3d3;border:1px solid #c9a080;padding:4px 10px;margin:0 0 6px;font-size:15px">' + out.map(function (t) { return esc(FM.localText(t)); }).join('<br>') + '</div>' : '';
  }
  FB.page = function (t, area) { return t === 'money' ? pageMoney() : t === 'map' ? pageMap(area || 'eu') : t === 'routes' ? pageRoutes() : t === 'fleet' ? pageFleet() : t === 'rivals' ? pageRivals() : pageAnnals(); };   // 시험용

  // ================================================================ 수첩 「계약·의뢰」의 요약
  FM.html = function () {
    if (!FM.founded()) return '';
    var f = FM.st(), keys = Object.keys(f.routes), H = f.book.hist, lastM = H[H.length - 1] || {};
    var rv = FM.rivalsHere().slice(0, 3).map(function (r) { return esc(FM.rivalName(r)) + ' ' + Math.round(r.vigor); }).join(' · ');
    var summary = G.T('동맹항 {allies} · 교역로 {routes} · 금고 {gold}닢 · 지난달 {net}닢', {
      allies: FM.myAllies().length, routes: keys.length, gold: num(FM.treasury()), net: signed(lastM.net || 0)
    });
    return '<div class="sep"></div><div style="font-size:17px"><b>' + G.icon('seal') + ' ' + txt(f.name) + '</b> <span class="muted">' + esc(summary) + '</span> ' +
      '<button type="button" class="btn small" onclick="G.FirmBook.open()">' + txt('회사 장부를 연다') + '</button></div>' +
      (rv ? '<div style="font-size:15px" class="muted">' + txt('경쟁사 기세:') + ' ' + rv + '</div>' : '') +
      (Object.keys(f.warned).length ? '<div style="font-size:15px;color:#8a1c1c">' + txt('동맹항 위기:') + ' ' + Object.keys(f.warned).map(function (cid) { return esc(cname(+cid)); }).join(', ') + '</div>' : '');
  };
})(window.G = window.G || {});
