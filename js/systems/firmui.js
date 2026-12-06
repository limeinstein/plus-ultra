/* 제독의 무역회사 — 세우기 · 투자·해적단·인수 · 회사 사건 (G.FirmUI) — 규칙: js/systems/firm.js · 자료: js/data/firm.js · 장부 화면: js/systems/firmbook.js
   ■ 총독부 · 해적 본부 메뉴 「무역회사를 세운다」 / 「회사 장부」 (G.FirmBook.open — 재정 · 동맹항 지도 · 교역로 · 함대 · 경쟁사 · 연보)
   ■ 회사 사건 (G.FIRM_EVENTS): 달마다 monthP로 하나를 쌓는다 — 무게(w)로 고르고, 같은 사건은 cool일 안에 다시 오지 않으며,
     같은 대표의 만찬·같은 항구의 독점 계약은 한 판에 한 번. 드문 사건(rare: 특허장·구조 요청·창립 잔치)은 한 판에 1~2번.
     항구에 들어설 때 gap일 간격으로 하나씩 꺼낸다. 매물로 나온 회사의 인수 제안은 간격 없이 먼저(한 번) — 그 뒤로는 장부 「경쟁사」에서.
   ■ 제독의 섬·개척 도시·본부·지사에서는 「현지 군주의 독점 계약」「경쟁사의 값 후려치기」가 일어나지 않는다. */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var FM = G.Firm, FU = G.FirmUI = {};
  function K() { return G.BALANCE.firm; }
  function S() { return G.Game && G.Game.state; }
  function city(id) { return G.CITY_DATA[id]; }
  function cname(id) { var c = city(id); return c ? c.name : '어느 항구'; }
  function num(n) { return U.num(Math.round(n)); }
  function esc(t) { return U.esc(String(t == null ? '' : t)); }
  function hud() { if (G.Game && G.Game.cityHud) try { G.Game.cityHud(); } catch (e) { /* */ } }
  function pct(v) { return Math.round(v) + '%'; }
  /** 우리 회사 서기 — 그 항구 사람의 얼굴이지만 제독에게는 제독의 말로 알린다 (예전에는 항구의 말로 말해, 말을 모르는 항구에서 알아듣지 못했다) */
  function clerk() {
    var C = G.Scenes && G.Scenes.city, nm = G.T('{firm} 서기', { firm: G.I18N.tx(FM.name() || '회사') });
    try { if (C && C.city && C.city() && C.npc) { var o = C.npc('merchant', nm); o.lang = 3; o.li = null; return o; } } catch (e) { /* */ }
    return { name: nm, lang: 3 };
  }
  FU.clerk = clerk;
  function say(text) { return UI.say(text, clerk()); }
  function toastAll(list) { (list || []).forEach(function (o) { UI.toast(FM.localText(o.text), o.icon || 'seal', 6000); G.State.log(o.text); }); }
  FU.toastAll = toastAll;

  // ================================================================ 메뉴
  FU.menuItem = function (c) {
    var b = G.Squads && G.Squads.base(c); if (!b || b.type === 'company') return null;
    if (FM.founded()) {
      var f = FM.st(), warn = Object.keys(f.warned).length, offers = FM.offers().length;
      return { label: '회사 장부', icon: 'seal', sub: f.name + ' · 동맹항 ' + FM.myAllies().length + ' · 금고 ' + num(FM.treasury()) + '닢' + (warn ? ' · 위기 ' + warn : '') + (offers ? ' · 매물 ' + offers : ''), onClick: function () { return G.FirmBook.open(c); } };
    }
    var cf = FM.canFound(c);
    return { label: '무역회사를 세운다', icon: 'seal', sub: cf.ok ? (cf.early ? '동인도 회사보다 먼저' : '세울 수 있다') : '조건이 모자라다', dim: !cf.ok, onClick: function () { return FU.foundFlow(c); } };
  };

  // ================================================================ 세우기
  var HOW = '<div style="font-size:16px;line-height:1.6">' +
    '<b>회사는 숫자 셋으로 굴러간다.</b><br>' +
    '① <b>항구 영향력</b> — 항구마다 회사들의 몫. 직접 가서 팔고(제독이 팔면 세 배), 투자하고, 상선대가 드나들면 오른다. 30%면 <b>우호항</b>, 50%를 넘으면 <b>동맹항</b>(40% 밑이면 잃는다). 우호항·동맹항은 달마다 <b>상관 수익</b>을 회사 금고에 넣는다.<br>' +
    '② <b>교역로 ★</b> — 상선대가 같은 두 항구를 오갈수록 단골이 되어 이익이 +50%까지 는다. 끊기면 석 달마다 ★ 하나씩 떨어진다.<br>' +
    '③ <b>경쟁사 기세</b> — 역사의 특허 회사와, 술집에서 일자리를 기다리던 항해사들이 세운 회사가 제 항구를 지키며 남의 항구를 노리고, 서로 해적단을 보낸다.<br>' +
    '<small class="muted">본부는 회사 금고(본부 금고)로 저절로 지킨다. 기운 회사는 매물로 나오고, 사지 않으면 역사 회사가 합병한다. 모든 형편은 「회사 장부」에서.</small></div>';
  FU.HOW = HOW;
  FU.foundFlow = async function (c) {
    var cf = FM.canFound(c);
    if (!cf.ok) {
      await UI.alert('<div style="font-size:17px;line-height:1.6"><b>아직 회사를 세울 수 없습니다.</b><br>' + cf.why.map(function (w) { return '· ' + esc(w); }).join('<br>') + '</div><div class="sep"></div>' + HOW, '무역회사');
      return;
    }
    var ok = await UI.confirm('<div style="font-size:17px">' + esc(c.name) + '에 제독의 무역회사를 세우겠습니까?' + (cf.early ? '<br><b>동인도 회사가 서기 전 — 역사보다 먼저 세우는 회사입니다.</b>' : '') +
      '<br><small class="muted">상선대·해적단 ' + FM.squads().length + '개가 회사의 깃발 아래 모입니다 (지금처럼 움직이고, 이름표만 붙습니다).</small></div><div class="sep"></div>' + HOW, '세운다', '나중에', '무역회사');
    if (!ok) return;
    var defaultName = G.T('{port} 상회', { port: c.name });
    var name = await UI.prompt('회사 이름', defaultName, Math.max(16, defaultName.length));
    if (!name) return;
    var cols = K().colors;
    var col = await UI.choose('회사 깃발의 빛깔', cols.map(function (x) { return { html: '<span style="display:inline-block;width:28px;height:18px;background:' + x[0] + ';border:1px solid #333;vertical-align:middle;margin-right:10px"></span><span>' + x[1] + '</span>', value: x[0] }; }), { width: 420, cancel: false });
    if (!FM.found(c, name, col || cols[0][0])) return;
    hud();
    await say('「' + name + '」의 깃발이 ' + c.name + '에 올랐습니다! 상선대와 해적단이 회사의 이름으로 바다에 나갑니다.\f항구마다 우리 몫을 쌓아 동맹항을 늘리고, 같은 항로를 꾸준히 오가 단골을 만드십시오. 회사의 형편은 「회사 장부」에 모두 적어 두겠습니다.');
    toastAll(FM._foundNews); FM._foundNews = null;
    return G.FirmBook.open(c);
  };
  /** 옛 이름 — 회사 화면은 이제 회사 장부 */
  FU.screen = function (c) { return G.FirmBook.open(c); };

  // ================================================================ 투자 · 해적단 · 인수 (회사 장부의 단추)
  FU.investFlow = async function (preset) {
    var s = S(), f = FM.st(), k = K().inf, zs = FM.zones();
    var cid = preset;
    if (cid == null) {
      var ports = FM.portsInPlay().filter(function (id) { var c = city(id); return s.known.indexOf(id) >= 0 && (f.inf[id] || f.ally[id] || zs.indexOf(G.Ships.zone(c.lon, c.lat)) >= 0); })
        .map(function (id) { return { cid: id, sh: FM.share(id), t: FM.tier(id) }; })
        .sort(function (a, b) { return (f.warned[b.cid] ? 1 : 0) - (f.warned[a.cid] ? 1 : 0) || b.t - a.t || b.sh - a.sh; }).slice(0, 30);
      if (!ports.length) { await UI.alert('투자할 항구가 없습니다.', '투자'); return; }
      cid = await UI.choose('어느 항구에 투자할까', ports.map(function (x) {
        var top = FM.shares(x.cid).list[0];
        return { label: esc(cname(x.cid)) + (f.warned[x.cid] ? ' <b style="color:#8a1c1c">위기</b>' : ''), icon: x.t === 2 ? 'flag' : 'coin', value: x.cid,
          right: pct(x.sh) + ' · ' + FM.tierName(x.t) + (top ? ' · ' + esc(top.r.short || top.r.name) + ' ' + pct(top.v / FM.shares(x.cid).total * 100) : '') };
      }), { width: 760, text: '금화 ' + num(k.investDiv) + '닢이 영향력 1점의 <b>지분</b>입니다. 지분은 천천히 줄고, 우호항·동맹항이 되면 달마다 상관 수익으로 돌아옵니다.' });
      if (cid == null) return;
    }
    if (s.player.gold < k.investMin) { await UI.alert('소지금이 모자랍니다 (최소 ' + num(k.investMin) + '닢).', '투자'); return; }
    var pb = FM.payback(cid, 10000);
    var gold = await UI.number({ title: cname(cid) + '에 투자', text: '지금 우리 몫 ' + pct(FM.share(cid)) + ' — 금화 10,000닢이면 약 ' + pct(pb.after) + '로 오릅니다' +
      (pb.months ? ' (' + FM.tierName(pb.tier) + ' · 상관 수익 달마다 약 ' + num(pb.income) + '닢 · 약 ' + pb.months + '달이면 투자금이 돌아옴)' : ' (아직 우호항에 못 미침 — 수익 없음)') + '. (소지금 ' + num(s.player.gold) + '닢)',
      min: k.investMin, max: s.player.gold, value: Math.min(s.player.gold, 10000), unit: '닢' });
    if (!gold) return;
    var pts = FM.invest(cid, gold); if (!pts) return;
    var msg = FM.evalPort(cid); hud();
    UI.toast(cname(cid) + '에 금화 ' + num(gold) + '닢을 투자했다 — 우리 몫 ' + pct(FM.share(cid)) + '.', 'coin', 5000);
    toastAll(msg);
  };
  FU.harassFlow = async function () {
    var pir = FM.squads().filter(function (q) { return q.kind === 'pirate'; });
    if (!pir.length) { await UI.alert('회사에 해적단이 없습니다.', '해적단'); return; }
    var q = pir.length === 1 ? pir[0] : await UI.choose('어느 해적단을 보낼까', pir.map(function (x) {
      var n = FM.harassable(x).length, ready = FM.harassReady(x);
      return { label: esc(x.name), icon: 'skull', value: x.id, disabled: !n || !ready, right: G.Ships.ZONE_NAME[x.zone] + ' · ' + (!ready ? '이번 달에는 이미 나갔다' : n ? '노릴 경쟁사 ' + n : G.Squads.problem(x) || '그 바다에 경쟁사가 없다') };
    }), { width: 680 });
    if (q == null) return;
    if (typeof q !== 'object') q = G.Squads.get(q);
    if (!q) return;
    var list = FM.harassable(q);
    if (!FM.harassReady(q)) { await UI.alert(q.name + U.jx(q.name, '은/는') + ' 이번 달에 이미 나갔습니다.', '해적단'); return; }
    if (!list.length) { await UI.alert(G.Squads.problem(q) ? q.name + ' — ' + G.Squads.problem(q) : G.Ships.ZONE_NAME[q.zone] + '에는 노릴 경쟁사가 없습니다.', '해적단'); return; }
    var h = K().harass, s = S();
    var rid = await UI.choose(q.name + ' — 누구의 배를 털까', list.map(function (r) {
      var again = r.hitDay != null && s.day - r.hitDay < h.again;
      return { label: esc(FM.rivalName(r)), icon: 'skull', value: r.id, right: '기세 ' + Math.round(r.vigor) + ' · 상선대 ' + FM.fleets(r) + (again ? ' · 얼마 전 쳤다(효과 절반)' : '') + (r.real ? ' · 역사 회사' : '') };
    }), { width: 680, text: '그 회사의 기세가 ' + h.vigor[0] + '~' + h.vigor[1] + ' 떨어지고, 이 바다에서 쌓은 영향력이 ' + Math.round(h.cut * 100) + '% 깎입니다. 악명 +' + h.noto + ', ' + Math.round(h.expose * 100) + '%로 정체가 드러나면 악명이 더 오르고 그 나라의 적대가 오릅니다. 석 달 안에 같은 회사를 또 치면 효과가 절반입니다.' });
    if (rid == null) return;
    var r = FM.rivalById(rid), res = r && FM.harass(q, r);
    if (!res) return;
    await UI.alert('<div style="font-size:17px;line-height:1.6">' + esc(FM.localText(res.text)) + '</div>', '해적단');
    toastAll(res.fell);
  };
  FU.acquireFlow = async function () {
    var offers = FM.offers();
    if (!offers.length) { await UI.alert('지금 매물로 나온 회사가 없습니다.', '인수'); return; }
    var id = offers.length === 1 ? offers[0].id : await UI.choose('어느 회사를 인수할까', offers.map(function (r) {
      return { label: esc(FM.rivalName(r)), value: r.id, icon: 'seal', right: num(FM.acquirePrice(r)) + '닢 · 남은 날 ' + Math.max(0, K().rival.offerDays - (S().day - r.sale)) + '일' };
    }));
    if (id != null) await acquireEvent(FM.rivalById(id), true);
  };
  /** 인수 제안 — 무엇을 얻는지 보여 주고 묻는다 */
  async function acquireEvent(r, fromBook) {
    if (FM.offers().indexOf(r) < 0) return;
    r.offerSeen = true;
    var price = FM.acquirePrice(r), s = S(), alive = !r.dead, k = K().rival;
    var rts = (r.routes || []).map(function (rt) { var st0 = alive ? Math.max(2, rt.star) : Math.max(1, rt.star - 1); return G.N(cname(rt.a)) + '⇄' + G.N(cname(rt.b)) + ' ' + '★'.repeat(st0); }).join(', ');
    var left = Math.max(0, k.offerDays - (s.day - r.sale)), into = FM.mergerFor(r);
    var gets = [];
    if (r.home != null && city(r.home) && !FM.homes()[r.home]) gets.push(cname(r.home) + U.jx(cname(r.home), '이/가') + ' 우리 지사가 된다 (늘 지닌 영향력 · 사수 · 상관 수익 ×' + K().income.branchK + ')');
    if (rts) gets.push(G.T('교역로 {routes} — 상선대를 보내면 바로 이어진다', { routes: rts }));
    gets.push('이 회사가 쌓은 영향력을 그대로 넘겨받는다');
    if (alive && r.bossName) gets.push('대표 ' + r.bossName + U.jx(r.bossName, '이/가') + ' 우리 부하가 된다 (자리가 없으면 지사장으로 남아 지사 수익 ×1.2)');
    var offer = '제독님, 「' + r.name + '」' + U.jx(r.name, '이/가') + (alive ? ' 기울어 매물로 나왔습니다.' : ' 무너지고, 남은 장부와 배가 매물로 나왔습니다.') + ' 금화 ' + num(price) + '닢이면 넘기겠다고 합니다.';
    var closes = into ? left + '일 안에 사지 않으면 「' + into.name + '」' + U.jx(into.name, '이/가') + ' 합병합니다.' : left + '일 안에 사지 않으면 문을 닫습니다.';
    var text = FM.localText(offer) + '\f' + G.T('얻는 것: {benefits}.', { benefits: gets.map(FM.localText).join(' · ') }) + '\f' +
      FM.localText(closes) + (fromBook ? '' : ' ' + G.I18N.tx('회사 장부 「경쟁사」에서 다시 볼 수 있습니다.'));
    var v = await UI.ask(text, [{ label: '인수한다 (금화 ' + num(price) + '닢)', value: 'buy', dis: s.player.gold < price }, { label: '나중에', value: 'later' }], clerk());
    if (v !== 'buy') return;
    var res = FM.acquire(r);
    if (!res) return;
    hud();
    var result = [FM.localText('「' + r.name + '」의 장부가 이제 우리 것입니다.')];
    if (res.branch != null) result.push(FM.localText(cname(res.branch) + U.jx(cname(res.branch), '은/는') + ' 이제 우리 지사입니다.'));
    if (res.routes.length) result.push(G.T('넘겨받은 교역로: {routes}.', { routes: res.routes.map(function (rt) { return rt.split('⇄').map(G.N).join('⇄'); }).join(', ') }));
    var reply = !res.boss ? '' : res.boss.joined ? res.boss.name + ': 「제독의 회사라면 기꺼이. 제 장부도, 제 사람들도 이제 제독의 것입니다.」' : res.boss.name + U.jx(res.boss.name, '은/는') + ' 지사장으로 남아 지사를 맡기로 했습니다.';
    await say(result.join(' ') + (reply ? '\f' + FM.localText(reply) : ''));
  }
  FU.acquireEvent = acquireEvent;

  // ================================================================ 회사 사건
  function firmPorts(min) { var f = FM.st(); return Object.keys(f.inf).map(Number).filter(function (cid) { return ((f.inf[cid].me || 0) + (f.inf[cid].inv || 0)) >= (min || 0) && city(cid) && R.cityExists(city(cid)); }); }
  function prefer(list, c) { return c && list.indexOf(c.id) >= 0 ? c.id : U.pick(list); }
  function eraGold(v) { return Math.round(v * FM.era() / 100) * 100; }
  function memo(k) { return !!FM.st().evMemo[k]; }
  var NEED = {
    squadMate: function () {
      var qs = FM.squads().filter(function (q) { return q.mates.length; }), rs = FM.rivalsHere().filter(function (r) { return !FM.friendly(r); });
      if (!qs.length || !rs.length) return null;
      var q = U.pick(qs), m = U.pick(q.mates), d = G.MATE[m.id]; if (!d) return null;
      return { sq: q, m: m, mate: d.name, rival: U.pick(rs), gold: Math.max(1000, Math.round(R.mateWage(m.id, m) * 24)) };
    },
    allyPort: function (c) {
      var L = FM.myAllies().filter(function (cid) { return !FM.ownCity(cid) && !memo('mono:' + cid) && !(FM.st().inf[cid] && FM.st().inf[cid].mono); });
      if (!L.length) return null; var cid = prefer(L, c); return { port: cid, gold: eraGold(5000 + (city(cid).size || 1) * 3000) };
    },
    rivalBoss: function () { var L = FM.rivalsHere().filter(function (r) { return !r.real && r.boss && !FM.friendly(r) && !memo('dinner:' + r.id); }); if (!L.length) return null; var r = U.pick(L); return { rival: r, boss: r.bossName }; },
    anyPort: function (c) { var L = firmPorts(10).filter(function (cid) { return !memo('fire:' + cid); }); if (!L.length) return null; return { port: prefer(L, c), gold: eraGold(4000) }; },
    squad: function () { var L = FM.squads().filter(function (q) { return q.purse > 20000; }); if (!L.length) return null; var q = U.pick(L); return { sq: q, gold: Math.round(q.purse * 0.1) }; },
    route: function () {
      var f = FM.st(), L = Object.keys(f.routes).map(function (k) { return f.routes[k]; }).filter(function (rec) { return !FM.brokenWhy(rec) && FM.starOf(rec.n) >= 2 && !(rec.boom && S().day < rec.boom); });
      if (!L.length) return null; var rec = U.pick(L); return { route: rec, port: U.pick([rec.a, rec.b]) };
    },
    rivalAtAlly: function (c) {
      // 실제로 이 동맹항을 노리는 경쟁사가 있을 때만
      var L = FM.myAllies().filter(function (cid) { return !FM.ownCity(cid) && FM.alive().some(function (r) { return !FM.friendly(r) && ((r.focus && r.focus.c === cid) || (r.focus2 && r.focus2.c === cid)); }); });
      if (!L.length) return null;
      var cid = prefer(L, c), r = FM.alive().filter(function (x) { return !FM.friendly(x) && ((x.focus && x.focus.c === cid) || (x.focus2 && x.focus2.c === cid)); })[0];
      return { port: cid, rival: r, gold: eraGold(6000) };
    },
    rivalPirate: function () {
      var any = (G.Lair && G.Lair.heldCount && G.Lair.heldCount() > 0) || FM.squads().some(function (q) { return q.kind === 'pirate'; });
      var L = FM.rivalsHere().filter(function (r) { return !FM.friendly(r); });
      if (!any || !L.length) return null; return { rival: U.pick(L), gold: eraGold(8000) };
    },
    bigFirm: function () { var f = FM.st(); return !f.charter && FM.myAllies().length >= 4 ? { gold: eraGold(40000) } : null; },
    weakRival: function () { var L = FM.alive().filter(function (r) { return !r.real && r.vigor < 25 && !r.lent && !r.sale; }); if (!L.length) return null; var r = U.pick(L); return { rival: r, boss: r.bossName, gold: eraGold(20000) }; },
    jubilee: function () {
      var f = FM.st(), n = S().date.y - Math.floor(f.founded / 10000);
      if ((G.FIRM_JUBILEE || [5, 15]).indexOf(n) < 0 || f.told['jub' + n]) return null; return { n: n, gold: eraGold(5000) };
    }
  };
  FU.NEED = NEED;
  function evDef(id) { return G.FIRM_EVENTS.filter(function (e) { return e.id === id; })[0] || null; }
  function fill(t, ctx) {
    var vars = {
      firm: FM.name(), rival: ctx.rival && ctx.rival.name, port: cname(ctx.port),
      sq: ctx.sq && ctx.sq.name, gold: num(ctx.gold || 0),
      route: ctx.route ? cname(ctx.route.a) + '⇄' + cname(ctx.route.b) : '',
      boss: ctx.boss || (ctx.rival && ctx.rival.bossName), mate: ctx.mate, n: ctx.n
    };
    var I = G.I18N, pack = I.packs[I.lang];
    return String(t).split('\f').map(function (page) {
      if (pack && pack.text[I.norm(page)] != null) {
        var localized = Object.assign({}, vars, {
          rival: ctx.rival && FM.rivalName(ctx.rival),
          sq: G.I18N.tx(vars.sq),
          route: vars.route.split('⇄').map(G.N).join('⇄')
        });
        return G.T(page, localized);
      }
      var last = '';
      return page.replace(/\{([^}]+)\}/g, function (all, key) {
        if (key.indexOf('/') > 0) return U.jx(last, key);
        last = vars[key] == null ? '' : String(vars[key]);
        return last;
      });
    }).join('\f');
  }
  FU.fill = fill;
  function cooled(e) { var f = FM.st(), d = f.evLast[e.id]; return d == null || S().day - d >= K().event.cool; }
  function rareDone(e) {
    var f = FM.st();
    if (e.id === 'jubilee') return false;   // 해마다 조건(5·15주년)이 따로 막는다
    return !!f.evDone[e.id];
  }
  /** 달마다 (G.Firm.newMonth): 드문 사건을 먼저, 아니면 무게대로 하나를 쌓아 둔다 */
  FU.rollEvent = function () {
    var f = FM.st(), E = K().event;
    if (!FM.founded() || f.pend.length >= E.pend) return null;
    var inPend = function (id) { return f.pend.some(function (p) { return p.id === id; }); };
    // 드문 사건: 조건이 되면 달마다 rareP
    var rare = G.FIRM_EVENTS.filter(function (e) { return e.rare && !rareDone(e) && !inPend(e.id) && NEED[e.need] && NEED[e.need](null); });
    if (rare.length && U.chance(E.rareP)) { f.pend.unshift({ id: rare[0].id, day: S().day }); return rare[0].id; }
    if (!U.chance(E.monthP)) return null;
    var L = G.FIRM_EVENTS.filter(function (e) { return !e.rare && cooled(e) && !inPend(e.id) && NEED[e.need] && NEED[e.need](null); });
    if (!L.length) return null;
    var e = U.weighted(L, function (x) { return x.w || 1; });
    f.pend.push({ id: e.id, day: S().day });
    return e.id;
  };
  FU.arrival = async function (c) {
    if (!FM.founded() || !c) return;
    if (FM.st().inf[c.id] || FM.st().ally[c.id] || FM.homes()[c.id]) toastAll(FM.evalPort(c.id));
    await FU.runPending(c);
  };
  FU.runPending = async function (c) {
    var f = FM.st(), s = S(), E = K().event;
    f.pend = f.pend.filter(function (p) { return p.id !== 'acquire' && p.id !== 'rumor'; });   // 옛 일지: 인수 제안은 경쟁사 명부에서, 「술집의 소문」 사건은 없어졌다
    var offer = FM.offers().find(function (r) { return !r.offerSeen; });
    if (offer) { await acquireEvent(offer); return; }
    if (s.day - (f.evDay == null ? -9999 : f.evDay) < E.gap) return;
    while (f.pend.length) {
      var p = f.pend.shift();
      var e = evDef(p.id), ctx = e && NEED[e.need] && NEED[e.need](c);
      if (!ctx) continue;
      f.evDay = s.day; f.evLast[e.id] = s.day;
      if (e.rare && e.id !== 'jubilee') f.evDone[e.id] = s.day;
      await runEvent(e, ctx, c);
      return;
    }
  };
  /** 사건의 당사자: mate 우리 부하 · boss 경쟁사 대표(가상 회사 대표는 동료 그림이 있다) · 그 밖에는 이름만 (얼굴 없이 — 그림 속 사람이 그 사람이다) */
  function whoFor(by, ctx) {
    var id = by === 'mate' ? ctx.m && ctx.m.id : by === 'boss' ? ctx.rival && ctx.rival.boss : null;
    if (id) {
      var d = G.MATE[id]; if (!d) return clerk();
      return { name: d.name, portrait: G.Art.mateSpec(id), half: G.Img.chain.mateHalf ? G.Img.chain.mateHalf(id) : null, lang: 3 };
    }
    return by ? { name: fill(by, ctx), lang: 3 } : clerk();
  }
  FU.whoFor = whoFor;
  /** 결과 대사: 글 하나(서기) 또는 [[말하는 사람, 글], …] — 말하는 사람은 whoFor의 by */
  async function speak(res, ctx) {
    if (!res) return;
    if (typeof res === 'string') { await say(FM.localText(res)); return; }
    for (var i = 0; i < res.length; i++) await UI.say(FM.localText(res[i][1]), res[i][0] ? whoFor(res[i][0], ctx) : clerk());
  }
  async function runEvent(e, ctx, c) {
    var s = S(), f = FM.st();
    UI.toast(G.T('【{firm}】 {event}', { firm: FM.name(), event: G.I18N.tx(e.title) }), 'seal', 3000);
    var shot = G.FamEv && G.FamEv.showPic({ img: 'firm-events/' + e.id, title: e.title, noStand: true });
    try {
      if (!e.choices) {
        if (e.id === 'boom') { ctx.route.boom = s.day + 90; f.year.ev.push(e.title); }
        await say(fill(e.text, ctx));
        return;
      }
      if (e.text) await say(fill(e.text, ctx));
      if (e.say) await UI.say(fill(e.say, ctx), whoFor(e.by, ctx));
      var choices = e.choices.map(function (o) {
        var needGold = /\{gold\}/.test(o.label);
        return { label: fill(o.label, ctx), value: o.value, disabled: needGold && s.player.gold < (ctx.gold || 0) };
      });
      var v = await UI.ask(fill(e.ask || e.text, ctx), choices, e.askBy ? whoFor(e.askBy, ctx) : clerk());
      var res = OUT[e.id] ? OUT[e.id](v, ctx) : null;
      f.year.ev.push(e.title);
      hud();
      await speak(res, ctx);
    } finally {
      if (shot) await shot.stop();
    }
  }
  function pay(g) { var s = S(); if (s.player.gold < g) return false; s.player.gold -= g; FM.bookAdd('events', -g); return true; }
  function mult(cid, k) { var e = FM.st().inf[cid]; if (e) { e.me = Math.round((e.me || 0) * k * 100) / 100; if (e.inv) e.inv = Math.round(e.inv * k * 100) / 100; } }
  /* 결과 대사 — 글 하나면 서기가, [[by, 글], …]이면 그 사람이 말한다 (by: 'mate' · 'boss' · 이름 · null=서기).
     괄호 안의 셈(영향력·기세·악명 …)은 대화창 아래 작은 글씨로 내려간다 (UI.tidySpeech) */
  var OUT = {
    poach: function (v, x) {
      var m = x.m, q = x.sq;
      if (v === 'pay' && pay(x.gold)) {
        m.loyal = Math.min(100, (m.loyal || 70) + 15);
        return [['mate', '이렇게까지 해 주시다니… 떠날 생각은 접겠습니다. ' + q.name + U.jx(q.name, '은/는') + ' 제가 끝까지 맡겠습니다. (충성 +15)']];
      }
      if (v === 'trust' && (m.loyal || 70) >= 60) {
        m.loyal = Math.min(100, (m.loyal || 70) + 5);
        return [['mate', '제독께서 그리 말씀하시니 더 고민할 게 없군요. 저는 ' + FM.name() + '의 사람입니다. (충성 +5)']];
      }
      if (q.mates.length > q.ships.length && U.chance(v === 'let' ? 0.5 : 0.4)) {
        q.mates.splice(q.mates.indexOf(m), 1); if (G.Squads.reassign) G.Squads.reassign(q);
        if (G.MateMove && G.MateMove.locs && x.rival.home != null) G.MateMove.locs()[m.id] = x.rival.home;
        x.rival.vigor = Math.min(100, x.rival.vigor + 5);
        return [['mate', '…용서하십시오, 제독. 이런 기회는 다시 오지 않을 것 같습니다.'],
          [null, x.mate + U.jx(x.mate, '은/는') + ' 그날 밤 짐을 꾸려 「' + x.rival.name + '」' + U.jx(x.rival.name, '으로/로') + ' 떠났습니다. 술집에서 다시 마주칠지도 모릅니다. (「' + x.rival.name + '」 기세 +5)']];
      }
      m.loyal = Math.min(100, (m.loyal || 70) + 3);
      return [['mate', '며칠 밤을 고민했습니다. 그래도 ' + q.name + '에는 아직 제가 있어야 할 것 같습니다. (충성 +3)']];
    },
    monopoly: function (v, x) {
      FM.st().evMemo['mono:' + x.port] = 1;
      if (v !== 'yes' || !pay(x.gold)) return [['{port}의 사자', '아쉽구려. 군주께서 서운해하실 것이오.'], [null, '사자는 계약서를 말아 쥐고 돌아갔습니다.']];
      FM.addInv(x.port, 40); var e = FM.st().inf[x.port]; if (e) e.mono = 1; toastAll(FM.evalPort(x.port));
      return [['{port}의 사자', '현명한 결정이오. 군주의 도장은 바다의 어느 증서보다 무겁소.'],
        [null, '이제 ' + cname(x.port) + '의 장사는 우리 회사가 먼저입니다. 계약서는 금고 깊숙이 넣어 두었습니다. (영향력 ' + pct(FM.share(x.port)) + ' · 달마다 상관 수익 약 ' + num(FM.portIncome(x.port)) + '닢)']];
    },
    dinner: function (v, x) {
      FM.st().evMemo['dinner:' + x.rival.id] = 1;
      if (v === 'truce') {
        x.rival.truce = S().day + 365; x.rival.focus = null; x.rival.focus2 = null;
        return [['boss', '현명하시오. 한 해 동안 우리 배는 제독의 항구 앞에서 돛을 내리겠소. 자, 건배합시다.']];
      }
      x.rival.vigor = Math.min(100, x.rival.vigor + 3); x.rival.mood = 'bite';
      return [['boss', '…그렇다면 바다에서 봅시다, 제독. 다음에 마주칠 때는 잔 대신 장부를 들고 오겠소.'],
        [null, '「' + x.rival.name + '」' + U.jx(x.rival.name, '이/가') + ' 이제 우리 동맹항을 노릴 겁니다. 단단히 지켜야겠습니다. (기세 +3)']];
    },
    fire: function (v, x) {
      FM.st().evMemo['fire:' + x.port] = 1;
      if (v === 'build' && pay(x.gold)) return '새 창고에 들보가 올라가자 거래처들도 한시름 놓았습니다. ' + cname(x.port) + '의 장사는 그대로 이어집니다.';
      mult(x.port, 0.7); toastAll(FM.evalPort(x.port));
      return cname(x.port) + '의 창고 터는 잿더미로 남았습니다. 거래처 몇이 다른 회사로 옮겨 갔습니다. (영향력 ' + pct(FM.share(x.port)) + ')';
    },
    embezzle: function (v, x) {
      var q = x.sq, acct = G.Squads.best(q, 'acct');
      if (v === 'audit') {
        if (acct >= 2 || U.chance(0.5)) return '장부를 한 줄씩 짚어 가다 빈 돈의 행방을 찾았습니다. 몰래 빼돌리던 갑판장은 배에서 내리게 하고, 돈은 모두 되찾았습니다.' + (acct >= 2 ? ' (회계 ' + acct + ')' : '');
        q.purse = Math.max(0, q.purse - x.gold); FM.bookAdd('events', -x.gold);
        return '사흘 밤을 장부와 씨름했지만, 빈 돈은 끝내 나오지 않았습니다. 누구 짓인지도 모른 채 덮을 수밖에 없겠습니다. (' + q.name + ' 적립금 −' + num(x.gold) + '닢)';
      }
      q.purse = Math.max(0, q.purse - x.gold); FM.bookAdd('events', -x.gold);
      return '알겠습니다, 덮어 두겠습니다. 다만 한 번 샌 장부는 또 새기 마련입니다. (' + q.name + ' 적립금 −' + num(x.gold) + '닢)';
    },
    dumping: function (v, x) {
      if (v === 'fight' && pay(x.gold)) {
        FM.addMe(x.port, 15); var e = FM.st().inf[x.port]; if (e && e.r && e.r[x.rival.id]) e.r[x.rival.id] *= 0.7; toastAll(FM.evalPort(x.port));
        return '우리 가게도 값을 내리자 손님들이 돌아왔습니다. 「' + x.rival.name + '」' + U.jx(x.rival.name, '은/는') + ' 밑지는 장사를 오래 버티지 못하고 슬그머니 값을 올렸습니다. (영향력 ' + pct(FM.share(x.port)) + ')';
      }
      mult(x.port, 0.85); toastAll(FM.evalPort(x.port));
      return '값을 지키며 버텼지만 단골 몇은 그쪽으로 넘어갔습니다. 바람이 지나가길 기다릴 수밖에요. (영향력 ' + pct(FM.share(x.port)) + ')';
    },
    pirates: function (v, x) {
      if (v !== 'pay' || !pay(x.gold)) return [['이름 없는 해적 두목', '흥, 깨끗한 손으로 바다를 다 가질 수 있을 것 같소? 어디 두고 봅시다.'], [null, '사내는 바닥에 침을 뱉고 빗속으로 사라졌습니다.']];
      var s = S(); s.player.notoriety = (s.player.notoriety || 0) + 3;
      x.rival.vigor = Math.max(x.rival.real ? K().rival.realFloor : 0, x.rival.vigor - 12);
      if (x.rival.real) x.rival.lossF = (x.rival.lossF || 0) + 1; else x.rival.fleets = Math.max(0, (x.rival.fleets || 1) - 1);
      var out = []; if (!x.rival.real && x.rival.vigor <= 0) FM.collapse(x.rival, out); toastAll(out);
      return [['이름 없는 해적 두목', '거래 성사요. 석 달만 기다리시오.'],
        [null, '석 달 뒤, 「' + x.rival.name + '」의 상선대 하나가 해적에게 털려 항구에 묶였다는 소식이 들려왔습니다. 누가 시킨 일인지는 아무도 모릅니다. 아직은요. (기세 ' + Math.round(x.rival.vigor) + ' · 악명 +3)']];
    },
    charter: function (v, x) {
      if (v !== 'yes' || !pay(x.gold)) return [['궁정의 사자', '…폐하의 은혜를 마다하다니, 대담한 회사로군.'], [null, '특허장은 사양했습니다. 사자는 고개를 갸웃하며 돌아갔습니다.']];
      var f = FM.st(); f.charter = S().date.y;
      Object.keys(f.inf).forEach(function (cid) { mult(+cid, 1.15); });
      if (G.Fame) G.Fame.add('so', 400);
      return [['궁정의 사자', '폐하의 이름으로, ' + FM.name() + U.jx(FM.name(), '을/를') + ' 왕실 특허 회사로 삼노라.'],
        [null, '붉은 밀랍이 찍힌 특허장이 회사에 걸렸습니다! 이제 어느 항구에서든 ' + FM.name() + U.jx(FM.name(), '을/를') + ' 가볍게 보지 않을 겁니다. (모든 항구 영향력 +15%)']];
    },
    rescue: function (v, x) {
      if (v !== 'lend' || !pay(x.gold)) return x.boss + U.jx(x.boss, '은/는') + ' 말없이 고개를 숙이고 빗속으로 돌아갔습니다.';
      x.rival.lent = { y: S().date.y, gold: x.gold }; x.rival.vigor = Math.min(100, x.rival.vigor + 20); x.rival.focus = null; x.rival.focus2 = null;
      return [['boss', '이 은혜는 잊지 않겠소. 세 해 안에 이자를 붙여 갚으리다. 그리고 우리 배는 다시는 제독의 항구를 넘보지 않을 것이오. (세 해 뒤 금화 ' + num(Math.round(x.gold * 1.3)) + '닢을 은행으로)']];
    },
    jubilee: function (v, x) {
      FM.st().told['jub' + x.n] = 1;
      if (v === 'feast' && pay(x.gold)) {
        FM.squads().forEach(function (q) { q.mates.forEach(function (m) { m.loyal = Math.min(100, (m.loyal || 70) + 10); }); });
        if (G.Fame) G.Fame.add('so', 150);
        return '부두가 밤새 떠들썩했습니다! 노래와 웃음이 항구를 가득 채웠고, 상선대·해적단 사람들은 앞으로 십 년도 함께하자며 잔을 부딪쳤습니다. (모든 부하 충성 +10)';
      }
      return '창고 한편에서 조촐하게 잔을 나누었습니다. 소박했지만, 다들 웃는 얼굴이었습니다.';
    }
  };
  FU.OUT = OUT;

  // ================================================================ 걸기 (G.Firm.hook가 부른다)
  FU.hook = function (C) {
    if (FU.hooked) return; FU.hooked = true;
    function addItem(items, c) {
      items = items || []; var it = null;
      try { it = FU.menuItem(c); } catch (e) { console.error(e); }
      if (!it) return items;
      var at = -1; items.forEach(function (x, i) { if (x && /상선대/.test(x.label || '')) at = i; });
      if (at >= 0) items.splice(at + 1, 0, it); else items.push(it);
      return items;
    }
    var gm = C.B.govhall.menu;
    C.B.govhall.menu = function (c) { return addItem(gm.apply(this, arguments), c); };
    var lm = C.B.lairhq.menu;
    C.B.lairhq.menu = function (c) { return addItem(lm.apply(this, arguments), c); };
    var oa = C.arrival;
    C.arrival = async function (c) { var r0 = await oa.apply(this, arguments); try { await FU.arrival(c); } catch (e) { console.error(e); } return r0; };
  };
  if (FM.hooked && !FU.hooked) FU.hook(G.Scenes.city);
})(window.G = window.G || {});
