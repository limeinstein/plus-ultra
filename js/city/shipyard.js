/* 조선소: 구입, 매각, 수리, 개조 */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R, A = G.Art, C = G.Scenes.city;
  function S() { return G.Game.state; }
  var Y = { title: function (c) { return c && c.lair ? '선박 수리소' : '조선소'; }, icon: 'hammer', paint: 'shipyard' };
  C.B.shipyard = Y;
  function keeper() { return C.npc('shipwright', '조선소 목수'); }
  Y.resident = keeper;

  var SH = function () { return G.Ships; };
  var HANSA = [44, 45, 46, 56, 57, 58, 65], DUTCH = [22, 23, 24], ENGLAND = [38, 39, 40];
  var BARBARY = [81, 82, 83, 85], MED_ISLAM = [78, 118, 121], MED_SPAIN = [9, 11, 12, 13];
  var MALABAR = [151, 152, 154], JAVA = [160, 167, 168, 169], MOLUCCA = [171, 172], NORTH_CN = [177, 189], INCA = [220, 221];
  /** 이 항구의 통상 선박과 연구를 마친 선박. 기술 등급과 보유 제한은 Y.locked로 확인한다. */
  Y.types = function (c, year) {
    var y = year == null ? S().date.y : year, own = R.cityOwner(c), iber = R.iberOwner(own);
    var r = c.region, id = c.id, out = [];
    function add(k) { var t = G.SHIP[k]; if (t && (!t.from || y >= t.from) && out.indexOf(k) < 0) out.push(k); }
    function iberian() { add('barca'); add('caravel'); add('lcaravel'); add('carrack'); if (y >= 1530) add('galleon'); }   // 1520년 이후의 배는 10년 당김 (예전 1540)
    if (r === 0) {
      if (c.rel === 'I') { add('tartane'); add('fusta'); add('galley'); }
      else {
        add('barca'); add('cog'); add('caravel'); add('pinnace'); add('lcaravel'); add('carrack'); add('lcarrack'); if (y >= 1500) add('hcarrack');
        add('galleon'); if (id === 0 || id === 7) add('lgalleon');
        if (MED_SPAIN.indexOf(id) >= 0) { add('tartane'); add('galley'); }
      }
    } else if (r === 1) {
      if (HANSA.indexOf(id) >= 0) { add('cog'); add('hulk'); add('carrack'); add('lcarrack'); add('fluyt'); }
      else {
        add('cog'); add('pinnace'); add('carrack'); add('lcarrack'); if (y >= 1510) add('hcarrack'); if (y >= 1530) add('galleon');   // 북유럽 갤리온: 예전 1540 → 10년 당김
        if (DUTCH.indexOf(id) >= 0) add('fluyt');
        if (DUTCH.indexOf(id) >= 0 || ENGLAND.indexOf(id) >= 0 || c.nation === '프랑스') add('frigate');
      }
    } else if (r === 2) {
      if (BARBARY.indexOf(id) >= 0) { add('fusta'); add('tartane'); add('galley'); add('xebec'); }
      else if (c.rel === 'I' || own === '오스만 제국') { add('fusta'); add('tartane'); add('galley'); add('carrack'); if (id === 112) add('galleass'); }
      else {
        add('tartane'); add('galley'); add('caravel'); add('carrack'); add('lcarrack'); if (y >= 1525) add('galleon');   // 지중해 갤리온: 예전 1535 → 10년 당김
        if (id === 28 || id === 29) add('greatgalley'); if (id === 29) add('galleass');
      }
    } else if (r === 3) {
      if (c.style === 'sw') { add('dhow'); add('sambuk'); }
      else if (BARBARY.indexOf(id) >= 0) { add('fusta'); add('tartane'); }
      if (iber || R.AFRICA_ATLANTIC_YARDS.indexOf(id) >= 0) { add('barca'); add('caravel'); }
      if (iber) add('carrack');
    } else if (r === 4) {
      if (MED_ISLAM.indexOf(id) >= 0) { add('fusta'); add('tartane'); add('galley'); }
      else { add('sambuk'); add('dhow'); add('baghlah'); }
      if (iber) iberian();
    } else if (r === 5) {
      add('dhow'); if (MALABAR.indexOf(id) >= 0) add('parau'); add('baghlah');
      if (iber) { iberian(); add('fusta'); }
    } else if (r === 6) {
      if (c.style === 'kr') { add('maengseon'); add('panokseon'); add('geobukseon'); }
      else { add('junk'); if (NORTH_CN.indexOf(id) >= 0) add('shachuan'); add('ljunk'); add('baochuan'); if (iber) iberian(); }
    } else if (r === 8) {
      if (MOLUCCA.indexOf(id) >= 0) add('korakora');
      else { if (c.rel === 'I') add('dhow'); add('junk'); if (JAVA.indexOf(id) >= 0) add('jong'); }
      if (iber) { iberian(); add('fusta'); }
    } else if (r === 9) { add('kobaya'); add('sekibune'); add('junk'); add('atakebune'); }
    else if (r === 10) {
      if (c.rel === 'N') { if (INCA.indexOf(id) >= 0) add('balsa'); }
      else { add('barca'); add('caravel'); add('pinnace'); add('lcaravel'); add('carrack'); add('galleon'); if (id === 196 || id === 205) add('lgalleon'); }
    }
    if (r === 1 && c.port) {
      if (DUTCH.indexOf(id) >= 0 || ENGLAND.indexOf(id) >= 0) { add('sloop'); add('ketch'); if (c.size >= 2) add('eastindiaman'); }
      if (c.size >= 2 && (DUTCH.indexOf(id) >= 0 || ENGLAND.indexOf(id) >= 0 || c.nation === '프랑스')) add('shipline');
      if ([64, 67, 68].indexOf(id) >= 0 || c.style === 'ru') add('koch');
    }
    if (r === 10 && c.port && c.rel !== 'N') { add('sloop'); if (c.lat >= 30) add('ketch'); }
    if (r === 5 && (id === 150 || MALABAR.indexOf(id) >= 0)) add('ghurab');
    if (r === 6 && c.style === 'kr') add('jounseon');
    if (r === 9 && c.port) add('bezaisen');
    if (r === 8 && [169, 171, 172].indexOf(id) >= 0) add('padewakang');
    // 연도 지정 조회는 통상 건조표다. 완성한 설계는 해당 연구항의 실제 구입에만 더한다.
    if (year == null && G.YardResearch) G.YardResearch.projects(c).forEach(function (k) {
      if (G.SHIP[k] && G.YardResearch.done(c, k) && out.indexOf(k) < 0) out.push(k);
    });
    // 등급 순으로
    return out.sort(function (a2, b2) { return G.SHIP[a2].lv - G.SHIP[b2].lv; });
  };
  /** 지금 지을 수 없으면 까닭을, 지을 수 있으면 null — 조선 기술 등급 */
  Y.locked = function (c, id) {
    var t = G.SHIP[id], tech = SH().tech(c);
    var lock = G.YardResearch ? G.YardResearch.lock(c, id) : null;
    if (t.lv > tech) return '조선 기술 ' + t.lv + '등급 필요 (현재 ' + tech + '등급)' + (lock ? ' · ' + lock : ' · 기술 투자에서 조건을 확인하세요.');
    return lock;
  };
  /** 배값: 이 고장 배가 아니면 비싸고, 목재값이 붙고, 목재 시장이 있으면 싸다 */
  Y.priceOf = function (c, id, opt) {
    var t = G.SHIP[id], k = SH().cityYards(c).indexOf(t.cult) >= 0 ? 1 : 1.2;
    if (t.special) k *= 1 + G.YardResearch.specialOrder(id).extra;
    if (!opt) { var lw = SH().localWood(c); opt = { k: G.TIMBER[lw.id].price * lw.k }; }
    return Math.round(t.price * k * opt.k * (SH().timberMarket(c) ? 0.92 : 1) * (SH().techBonus(c) ? 1 - G.BALANCE.yard.discount : 1) * R.priceLevel(c, 'ship') * Y.hagK(c) / 10) * 10;   // 물가 (js/data/pricelevel.js) · 값 깎기
  };
  Y.specialPriceNote = function (id) {
    var order = G.YardResearch.specialOrder(id);
    return '가문 보유 ' + order.count + '척 · ' + (order.extra ? '선체값 +' + Math.round(order.extra * 100) + '%' : '추가 비용 없음');
  };
  function hpWith(t, wid) { return Math.round(t.hp * (G.TIMBER[wid] ? G.TIMBER[wid].hp : 1)); }

  Y.enter = async function (c) {
    var Q = G.YardResearch, plan = Q && Q.plan();
    if (plan && Q.invite(c)) {
      await C.say(keeper(), G.CITY_DATA[plan.city].name + '에서 ' + Q.item(plan.id).name + ' 설계를 맡길 사람을 찾는다고? 내가 가겠네. 이 초빙장을 그곳 목수에게 건네 주게.');
      UI.toast('장인을 초빙했습니다. 수첩의 계약·의뢰에서 재료를 확인하세요.', 'hammer');
      return;
    }
    await C.say(keeper(), c.lair ? '수리할 배를 보여 주십시오. 여기서 고쳐 다시 바다에 띄울 수 있습니다.' : C.hail(c, 'shipyard', ['어서 오게. 배가 필요한가?', '우리 조선소의 배는 튼튼하기로 소문났지.', '수리할 배가 있으면 맡겨 주게.'])); };
  Y.help = function (c) { return c && c.lair ? '손상된 배를 고칩니다' : '배를 사고팔고 고칩니다'; };
  Y.menu = function (c) {
    var dmg = S().fleet.ships.some(function (s) { return s.hp < s.maxHp; });
    var repair = { label: '수리', transaction: true, icon: 'tools', sub: dmg ? '손상 있음' : '', onClick: function () { return Y.repair(c); } };
    if (c.lair) return [repair];
    var twins = copySources(c), hr = hagRec(c);
    return [
      { label: '구입', transaction: true, icon: 'ship', onClick: function () { return Y.buy(c); } },
      { label: '매각', transaction: true, icon: 'coin', onClick: function () { return Y.sell(c); } },
      repair,
      { label: '개조', transaction: true, icon: 'gear', onClick: function () { return Y.refit(c); } },
      { label: '기함 변경', work: 'free', icon: 'flag', sub: '기함 ' + U.esc(S().fleet.ships[0] ? S().fleet.ships[0].name : '') + '호', dim: S().fleet.ships.length < 2, onClick: function () { return C.B.harbor.changeFlag(); } },   // 항구 「함대편성」의 기함 변경과 같다 (2026-10-31)
      { label: '기술 투자', transaction: true, icon: 'coin', sub: '조선 기술 ' + SH().tech(c) + '등급', onClick: function () { return Y.invest(c); } },
      // 새 명령은 끝에 붙인다 — 예전 명령의 바로가기 번호(1~6)가 바뀌지 않게 (2026-12-17)
      { label: '같은 배 짓기', transaction: true, icon: 'ship', sub: twins.length ? '여기서 지은 배 ' + twins.length + '척' : '', onClick: function () { return Y.copy(c); } },
      // 값 깎기: 성공하면 깎은 몫을 보이고, 끝내 거절당하면 교역소처럼 감춘다
      { label: R.purser() ? '값 후려치기' : '값 깎기', icon: 'scales', dim: !!(hr && hr.done && !hr.ok), onClick: function () { return Y.haggle(c); },
        sub: hr && hr.ok ? '성공 −' + Math.round(hr.disc * 100) + '%' : hr && hr.n && !hr.done ? '남은 흥정 ' + Math.max(0, hagMax() - hr.n) + '번' : '' }
    ];
  };
  Y.panel = function () { return G.Info.fleetPanel(); };

  // ---------------------------------------------------------------- buy
  function woodNote(c) {
    var lw = SH().localWood(c), w = G.TIMBER[lw.id], mk = SH().timberMarket(c), lv = R.investLv(c.id);
    var tb = SH().techBonus(c);
    var h = '<div class="woodnote">' + G.icon('gear') + '조선 기술 <b>' + SH().tech(c) + '등급</b> <small>(기본 ' + SH().techBase(c) + (tb ? ' + 투자 ' + tb + ' · 투자자 할인 ' + Math.round(G.BALANCE.yard.discount * 100) + '%' : '') + ')</small> · ' +
      G.icon('hammer') + '목재: <b>' + w.name + '</b> <small>(' + SH().woodLine(w) + ')</small>' +
      (mk ? ' · <span class="tag">목재 시장</span> 배값 8% 할인' : '') + ' · 사업 투자 ' + lv + '등급' + hagTag(c);
    var hint = SH().woodHint(c);
    return h + (hint ? UI.summaryNote('목재', hint) : '') + '</div>';
  }
  function shipCardHtml(c, id, lw) {
    var t = G.SHIP[id], lock = Y.locked(c, id), foreign = SH().cityYards(c).indexOf(t.cult) < 0;
    var flag = S().fleet.ships[0], reserve = Math.round(Y.priceOf(c, id) * G.BALANCE.commerce.operatingReserve);
    var notes = [t.feat, t.desc];
    if (flag) {
      var ship = G.SHIP[flag.type], cabins = G.Cabins;
      var comparison = [
        G.T('짐칸') + ' ' + R.shipCargoCap(flag) + ' → ' + newShipCap(t),
        G.T('최대 포문') + ' ' + ship.ports + ' → ' + t.ports
      ];
      if (cabins) comparison.push(G.T('선실') + ' ' + cabins.slots(flag) + ' → ' + cabins.slotsOf(id));
      notes.unshift(G.T('기함') + ' ' + flag.name + ' → ' + G.T(t.name) + '\n' + comparison.join(' · '));
    }
    notes.push(G.T('권장 여유자금') + ' ' + U.num(reserve) + G.T('닢'),
      '화물·보급·급료 준비, 실제 비용은 항로·선원에 따라 다릅니다');
    return '<div tabindex="0" role="button"' + UI.summaryAttrs(t.name, notes) + ' class="shipcard' + (lock ? ' locked' : ' click') + '" data-id="' + id + '"' + (lock ? '' : ' style="cursor:pointer"') + '><div class="pic" data-t="' + id + '"></div><div>' +
      '<div class="flex"><b style="font-size:22px">' + t.name + '</b><span class="right big-num">' + U.num(Y.priceOf(c, id)) + '<small style="font-size:15px">닢</small></span></div>' +
      '<div class="traits"><span class="trait lvchip">' + t.lv + '등급</span>' + SH().traitChips(t) + '<span class="cult">' + G.SHIP_CULT[t.cult] + '의 배' + (foreign ? ' · 이 고장 배가 아님(값 +20%)' : '') + '</span></div>' +
      '<div class="kv" style="font-size:16px;grid-template-columns:auto 1fr auto 1fr auto 1fr"><div>적재량</div><div>' + t.cap + '통 <small class="muted" title="처음 다는 사커 대포의 무게를 뺀 실제 짐칸">(짐칸 ' + newShipCap(t) + ')</small></div><div>내구력</div><div>' + hpWith(t, lw) + (hpWith(t, lw) !== t.hp ? ' <small class="muted">(기본 ' + t.hp + ')</small>' : '') + '</div><div>선원</div><div>' + t.crew[0] + '~' + t.crew[1] + '명</div>' +
      '<div>포문</div><div>' + t.ports + '문</div><div>돛</div><div>' + A.shipRigLabel(id) + '</div><div>속도</div><div>' + stars(t.spd) + '</div>' + upwindCell(t) + (t.oar ? '<div>노</div><div>' + stars(t.oar + 0.35) + '</div>' : '') + cabinCell(id) + '</div>' +
      (t.special ? '<div class="muted">' + Y.specialPriceNote(id) + '</div>' : '') +
      (lock ? '<div class="warn-text" style="margin-top:6px">' + G.icon('seal') + lock + '</div>' : '') +
      '</div></div>';
  }
  /** 선실 칸 수 — 기함으로 쓸 때 부하를 둘 방 (지금 기함보다 적으면 붉게) · 2026-11-05 피드백 */
  function cabinCell(id) {
    var CBx = G.Cabins; if (!CBx || !CBx.slotsOf) return '';
    var n = CBx.slotsOf(id), fl = S().fleet.ships[0], m = fl ? CBx.slots(fl) : 0, d = n - m;
    var cmp = !fl ? '' : d < 0 ? ' <small class="warn-text">(기함 ' + U.esc(fl.name) + '호보다 ' + (-d) + '칸 적음)</small>' : d > 0 ? ' <small class="good-text">(기함보다 ' + d + '칸 많음)</small>' : ' <small class="muted">(기함과 같음)</small>';
    return '<div title="기함으로 쓰면 부하를 배치할 방 수 · 종선이면 창고로 고쳐 짐칸을 늘릴 수 있다">선실</div><div>' + n + '칸' + cmp + '</div>';
  }
  async function launch(c, sh) {
    if (!G.YardResearch.launch(c, sh)) return false;
    var lines = {
      schooner: '제독이 그려 온 해도에 물이 얕아 끝내 돌아섰다고 적힌 만이 있더군. 이번엔 저 배로 들어가 보게.',
      clipper: '짐을 삼백 통 덜 싣겠다고 하니 다들 웃더군. 그 배가 두 번째 짐을 싣고 돌아오면 알겠지.',
      firstrate: '포를 백 문까지 늘릴 수 있게 만들었네. 적을 쫓을 배는 따로 데려가게. 저 녀석은 포격을 견디는 배니까.'
    };
    var i = S().fleet.ships.indexOf(sh);
    await C.say(keeper(), lines[sh.type] + (i < 0 ? ' 함대가 가득 차 도크에 맡겼네. 편입한 뒤 항구에서 기함으로 삼게.' :
      i === 0 ? ' 새 함대의 기함으로 삼았네.' : ''));
    if (i > 0) await C.B.harbor.changeFlag(sh);
    return true;
  }
  Y.buy = async function (c) {
    var s = S(), types = Y.types(c);
    var nextShip = G.YardResearch.nextShip(c);
    if (!types.length) { await C.say(keeper(), '미안하네, 이 고장에서는 큰 배를 짓지 않네. 수리라면 해 주지.'); return; }
    var picked = null, comparing = false, lw = SH().localWood(c).id;
    var html = woodNote(c) + '<div class="scroll" style="max-height:560px">' + types.map(function (id) { return shipCardHtml(c, id, lw); }).join('') + '</div>';
    // 배를 누르면 도움말(역사·게임 설정) → 「이 배를 산다」를 눌러야 산다. 「다른 배를 본다」면 목록으로 (2026-11-08 사용자 요청)
    for (;;) {
      var win = UI.window({ clickAny: false, summary: { label: '선박 비교', open: comparing,
        initial: picked ? '.shipcard[data-id="' + picked + '"]' : '.shipcard',
        action: { label: '선박 상세', match: '.shipcard', run: function (card) { comparing = true; picked = card.dataset.id; win.close('pick'); } } },
        title: '배 구입 — 소지금 ' + U.num(s.player.gold) + '닢', icon: 'ship', width: 900, html: html,
        buttons: (nextShip ? [{ label: '다음 선박 연구', value: 'study' }] : []).concat([{ label: '돌아간다', value: null }]),
        onBuild: function (el, w) {
          U.$$('.pic', el).forEach(function (p) { p.appendChild(A.shipCard(p.dataset.t, 220, 120)); });
          U.$$('.shipcard', el).forEach(function (d) { d.style.cursor = 'pointer'; d.onclick = function () {
            if (w.summary && w.summary.open) { w.summary.selectItem(d); return; }
            comparing = false; picked = d.dataset.id; w.close('pick');
          };
          d.onkeydown = function (e) {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); d.click(); }
          }; });
        } });
      var choice = await win.result;
      if (choice === 'study') {
        await Y.invest(c, nextShip);
        return Y.buy(c);
      }
      if (choice !== 'pick') return;
      var action = await Y.shipHelp(c, picked, { buy: true });
      if (action === 'buy') break;
      if (action === 'invest') {
        await Y.invest(c, picked);
        return Y.buy(c);
      }
    }
    var t = G.SHIP[picked];
    // 목재 고르기
    var opts = SH().woodOptions(c, picked), opt = opts[0];
    if (opts.length > 1) {
      var HOW = { local: '이 고장 목재', near: '가까운 고장에서 들여옴', world: '먼 나라에서 들여옴', cargo: '싣고 온 목재' };
      var v = await UI.choose(t.name + '에 쓸 목재', opts.map(function (o, i) {
        var w = G.TIMBER[o.id];
        return { label: w.name, right: '금화 ' + U.num(Y.priceOf(c, picked, o)) + '닢', value: i, icon: o.how === 'cargo' ? 'sack' : 'hammer',
          desc: HOW[o.how] + (o.src != null ? ' (산지: ' + G.CITY_DATA[o.src].name + ')' : '') + (o.how === 'cargo' ? ' — 목재 ' + o.need + '통을 쓴다' : '') + ' · 내구력 ' + hpWith(t, o.id) + ' · ' + SH().woodLine(w) + ' — ' + w.desc };
      }), { width: 760, text: '목재에 따라 배의 내구력과 속도, 나중의 수리비가 달라집니다.' });
      if (v == null) return;
      opt = opts[v];
    }
    var price = Y.priceOf(c, picked, opt), wood = G.TIMBER[opt.id];
    if (s.player.gold < price) { await C.say(keeper(), '그렇다면 금화 ' + U.num(price) + '닢 필요하네. 돈이 모자라는군.'); return; }
    // 탐험대가 배에서 멀리 떨어진 항구: 새 배로 여기서 떠날지 — 남겨 둔 배는 2년 안에 찾으러 가지 않으면 폐기 (js/systems/strandfleet.js)
    var far = G.Strand ? G.Strand.farFrom(c) : null;
    if (far) {
      var fv = await C.mateAsk(G.Strand.askText(c, far), [{ label: '새 배를 지어 여기서 떠난다', value: 'go' }, { label: '그만둔다', value: null }]);
      if (fv !== 'go') return;
    }
    // 함대가 가득 차면 새 배는 이 항구 도크로 — 도크도 가득이면 살 수 없다 (js/systems/dock.js)
    if (!far && s.fleet.ships.length >= G.MAX_SHIPS && G.Dock && G.Dock.full(c)) { await C.say(keeper(), '함대도 가득 찼고 이 항구 도크도 ' + G.Dock.note(c) + '로 꽉 찼네. ' + (G.Dock.isHome(c) ? '모항 도크라도 ' + G.Dock.cap(c) + '척까지라네.' : '모항이 아닌 항구의 도크는 ' + G.Dock.cap(c) + '척까지만 맡아 주지 — 모항 도크는 ' + (G.BALANCE.dock && G.BALANCE.dock.home || 10) + '척까지라네.') + ' 배를 하나 팔거나 도크에서 빼고 오게나.'); return; }
    if (!(await UI.confirm(wood.name + U.jx(wood.name, '으로/로') + ' 지은 ' + t.name + U.jx(t.name, '을/를') + ' 금화 ' + U.num(price) + '닢에 사겠습니까? (내구력 ' + hpWith(t, opt.id) + ')', '산다', '그만둔다'))) return;
    var suggested = G.ShipNames ? G.ShipNames.suggest(c) : U.pick(G.SHIP_NAMES);
    var name = await UI.prompt(G.YardResearch.first(picked) ? '가문 최초의 ' + t.name + '에 어떤 이름을 붙이겠나?' : '새 배의 이름', suggested, 12);
    if (!name) name = suggested;
    if (t.special && (s.loc.mode !== 'city' || s.loc.city !== c.id)) return;
    if (s !== S() || Y.types(c).indexOf(picked) < 0 || Y.locked(c, picked) || s.player.gold < price || Y.priceOf(c, picked, opt) !== price) return;
    s.player.gold -= price;
    if (opt.how === 'cargo') SH().useCargoWood(opt.id, opt.need);
    var sh = R.newShip(picked, name, opt.id); sh.paidPrice = price; sh.built = c.id;   // 지은 곳 — 「같은 배 짓기」는 이 도시 조선소에서만 (2026-12-17)
    if (G.ShipSprite) G.ShipSprite.want([sh.type]);
    if (far) {
      await G.Strand.leaveAndBoard(c, sh, far);
      G.State.log(c.name + '에서 ' + wood.name + U.jx(wood.name, '으로/로') + ' 지은 ' + t.name + ' ' + name + '호를 샀다.');
      if (!t.special || !await launch(c, sh)) await C.say(keeper(), '먼 길을 걸어온 사람들이군. 이 배라면 집까지 데려다줄 걸세. 행운을 비네!');
      await C.mate(name + '호로 함대를 새로 꾸렸습니다. 이 항구에서 출항할 수 있습니다 — 보급을 잊지 마십시오. 남겨 둔 배는 ' + Math.round(((G.BALANCE.strand || {}).keepDays || 730) / 365) + '년 안에 찾으러 가면 되찾습니다.');
      return;
    }
    if (s.fleet.ships.length < G.MAX_SHIPS) { s.fleet.ships.push(sh); UI.toast(name + '호가 함대에 편입되었다.', 'ship'); }
    else { G.Dock.put(c, sh); UI.toast(name + '호는 이 항구 도크에 맡겼다. (함대가 가득 참 · ' + G.Dock.note(c) + ')', 'anchor'); }
    G.State.log(c.name + '에서 ' + wood.name + U.jx(wood.name, '으로/로') + ' 지은 ' + t.name + ' ' + name + '호를 샀다.');
    if (t.special && await launch(c, sh)) return;
    await C.say(keeper(), opt.how === 'local' ? '고맙네! 좋은 배일세. 아껴 주게나.' : '먼 곳의 ' + wood.name + U.jx(wood.name, '으로/로') + ' 지었네. 좋은 나무는 배를 오래 살게 하지.');
  };
  /** 구입 카드의 맞바람 칸: 강함·보통·약함 (사각돛 배는 「개조」로 보강할 수 있다고 알려 준다) */
  function upwindCell(t) {
    if (!R.typeUpwind) return '';
    var u = R.typeUpwind(t.type || t.id, 0), w = R.upwindWord(u), col = w === '강함' ? '#2e6a36' : w === '약함' ? '#8a2a1e' : 'inherit';
    var tip = u.row ? '노를 저어 바람과 상관없이' : w === '약함' ? '사각돛이 많아 맞바람에 느리다 — 「개조」에서 삭구 개량·돛 바꾸기로 보강' : w === '보통' ? '맞바람에 그럭저럭 — 삭구 개량으로 보강' : '삼각돛·살돛으로 맞바람에 강하다';
    return '<div>맞바람</div><div title="' + tip + '" style="color:' + col + '">' + w + (u.row ? ' (노)' : '') + '</div>';
  }
  function stars(v) { var n = Math.round((v - 0.9) / 0.14); n = U.clamp(n, 1, 5); return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n); }

  /* 교체·개조 화면마다 적재량과 내구력을 보인다 (2026-11-08 사용자 요청)
     적재량 = 실제로 짐을 싣는 칸 (R.shipCargoCap: 선체 적재량 − 대포 무게 + 창고). 바뀌는 개조는 「지금 → 바꾼 뒤」로 */
  function storeOf(sh) { return G.Cabins && G.Cabins.storeBonus ? Math.round(G.Cabins.storeBonus(sh)) : 0; }
  function capHp(sh) {
    var st = storeOf(sh);
    return '적재량 <b>' + U.num(R.shipCargoCap(sh)) + '</b>통 <small class="muted">(선체 ' + U.num(sh.cap) + ' − 대포 ' + U.num(Math.round(R.gunLoad(sh))) + (st ? ' + 창고 ' + U.num(st) : '') + ')</small> · 내구력 <b' + (sh.hp < sh.maxHp ? ' class="warn-text"' : '') + '>' + Math.round(sh.hp) + '/' + sh.maxHp + '</b>';
  }
  Y.capHp = capHp;
  /** 고쳐 본 뒤의 적재량: 바뀔 값(patch)을 잠깐 씌워 재고 되돌린다 */
  function capIf(sh, patch) {
    var keep = {}; Object.keys(patch).forEach(function (k) { keep[k] = sh[k]; sh[k] = patch[k]; });
    try { return R.shipCargoCap(sh); } finally { Object.keys(keep).forEach(function (k) { sh[k] = keep[k]; }); }
  }
  function capArrow(a, b, plain) {
    if (a === b) return '적재량 ' + U.num(a) + '통 그대로';
    var next = U.num(b);
    // 선택 요약은 글자로만 표시한다. 개조 확인 창에서는 바뀐 수치에 색을 입힌다.
    if (!plain) next = '<b class="' + (b < a ? 'warn-text' : 'good-text') + '">' + next + '</b>';
    return '적재량 ' + U.num(a) + ' → ' + next + '통';
  }
  function hpArrow(sh, to) { return to == null || to === sh.maxHp ? '내구력 ' + Math.round(sh.hp) + '/' + sh.maxHp + ' 그대로' : '내구력 ' + sh.maxHp + ' → <b class="' + (to < sh.maxHp ? 'warn-text' : 'good-text') + '">' + to + '</b>'; }
  /** 새 배가 처음 다는 대포(사커 4문)를 뺀 실제 짐칸 — R.newShip과 같은 셈 */
  function newShipCap(t) { var g = G.CANNON.saker; return Math.max(0, Math.floor(t.cap - Math.min(4, t.ports) * (g ? g.load : 1))); }

  /* ---------------------------------------------------------------- 배 도움말 (2026-11-08 사용자 요청)
     조선소 「배 구입」에서 배를 누르면 — 그 배의 역사 이야기(js/data/shiphist.js)와 게임 설정(js/data/ships.js의 수치)을 함께 보인다.
     「개조」의 배 메뉴에도 「이 배 도움말」. opt: {buy: 구입 단추를 보일지, sh: 가진 배(지금 상태도 함께)} → 'buy' | null */
  Y.shipHelp = function (c, id, opt) {
    opt = opt || {};
    var t = G.SHIP[id], h = (G.SHIP_HIST || {})[id] || {}, lw = c ? SH().localWood(c).id : null, sh = opt.sh;
    var sailNm = function (k) { return { sq: '사각돛', lat: '삼각돛', bat: '대나무 살 돛' }[k] || k; };
    var startPorts = Math.min(t.ports, Math.max(4, Math.round(t.ports * 0.5)));
    var when = t.special ? G.BALANCE.yard.special[id].start + '년부터 특별 설계 · ' + G.BALANCE.yard.specialIntervalDays + '일 간격' : t.from || t.to ? (t.from ? t.from + '년부터' : '') + (t.to ? (t.from ? ' ' : '') + t.to + '년까지' : '') : '처음부터';
    var row = function (k, v) { return '<div>' + k + '</div><div>' + v + '</div>'; };
    var kv = '<div class="kv shiphelp-kv" style="font-size:16px;grid-template-columns:auto 1fr auto 1fr">' +
      row('등급', t.lv + '등급 <small class="muted">(조선 기술 ' + t.lv + '등급 이상)</small>') + row('문화권', G.SHIP_CULT[t.cult] + '의 배 <small class="muted">(다른 문화권 조선소는 수리비가 비싸다)</small>') +
      row('나오는 때', when) + row('파는 곳', U.esc(t.where || '—')) +
      row('적재량', t.cap + '통 <small class="muted">(처음 다는 사커 ' + Math.min(4, t.ports) + '문을 빼면 짐칸 ' + newShipCap(t) + '통)</small>') +
      row('내구력', t.hp + (lw && hpWith(t, lw) !== t.hp ? ' <small class="muted">(이 조선소 목재로는 ' + hpWith(t, lw) + ')</small>' : '') + ' <small class="muted">— 목재에 따라 달라진다</small>') +
      row('선원', t.crew[0] + '~' + t.crew[1] + '명') + row('포문', '최대 ' + t.ports + '문 <small class="muted">(새 배는 ' + startPorts + '문)</small>') +
      row('돛 성능', t.sails.map(sailNm).join(' · ') + ' <small class="muted">(돛대 최대 ' + t.maxMast + ')</small>') + row('속도', stars(t.spd) + ' <small class="muted">(' + t.spd.toFixed(2) + '°/일)</small>') +
      (t.oar ? row('노', stars(t.oar + 0.35) + ' <small class="muted">(' + t.oar.toFixed(2) + '°/일 — 바람이 없어도)</small>') : '') + row('선회', '×' + t.turn) +
      upwindCell(t) + cabinCell(id) +
      (c ? row('값', '금화 ' + U.num(Y.priceOf(c, id)) + '닢 <small class="muted">(' + (t.special ? Y.specialPriceNote(id) : '이 조선소') + ')</small>') : row('기본 값', '금화 ' + U.num(t.price) + '닢')) +
      '</div>';
    var traits = t.traits.length ? '<div class="shiphelp-traits" style="font-size:15px;line-height:1.6;margin-top:8px">' + t.traits.map(function (k) { var d = G.SHIP_TRAITS[k]; return d ? '<div><span class="trait">' + d.name + '</span> ' + d.desc + '</div>' : ''; }).join('') + '</div>' : '';
    var now = sh ? '<div class="woodnote" style="margin-top:10px">' + G.icon('ship') + ' <b>' + U.esc(sh.name) + '호</b> 지금 — ' + capHp(sh) + ' · ' + ((G.CANNON[sh.guns.type] || {}).name || '대포') + ' ' + sh.guns.n + '/' + sh.ports + '문</div>' : '';
    var html = '<div class="shiphelp" style="display:grid;grid-template-columns:300px 1fr;gap:16px;align-items:start">' +
      '<div><div class="pic" data-t="' + id + '"></div><div class="traits" style="margin-top:6px"><span class="trait lvchip">' + t.lv + '등급</span>' + SH().traitChips(t) + '</div>' +
      '<div class="muted" style="font-size:15px;margin-top:6px">' + U.esc(t.feat || '') + '</div>' +
      (opt.buy ? '<button class="btn small navy ship-preview" style="margin-top:8px">' + G.icon('ship') + '배 외관</button> ' +
        '<small class="muted">' + A.shipRigLabel(id) + '</small>' : '') + '</div>' +
      '<div><h3 style="margin:0 0 4px">역사' + (h.era ? ' <small class="muted" style="font-weight:400">' + h.era + '</small>' : '') + '</h3>' +
      '<div style="font-size:17px;line-height:1.65">' + (h.hist || t.desc) + '</div>' +
      (h.known ? '<div style="font-size:16px;line-height:1.6;margin-top:6px">' + G.icon('scroll') + ' ' + h.known + '</div>' : '') + '</div></div>' +
      '<h3 style="margin:14px 0 4px">게임에서</h3><div class="muted" style="font-size:16px;margin-bottom:6px">' + t.desc + '</div>' + kv + traits + now;
    var lock = opt.buy && c ? Y.locked(c, id) : null;
    var btns = (opt.buy ? [lock ? { label: '기술 투자·연구', value: 'invest' } : { label: '이 배를 산다', value: 'buy', cls: 'primary' }] : []).concat([{ label: opt.buy ? '다른 배를 본다' : '닫기', value: null }]);
    var win = UI.window({ title: '배 도움말 — ' + t.name, icon: 'ship', width: 940, html: '<div class="scroll" style="max-height:620px">' + html + (lock ? '<div class="warn-text" style="margin-top:8px">' + G.icon('seal') + lock + '</div>' : '') + '</div>', buttons: btns,
      onBuild: function (el) {
        U.$$('.pic', el).forEach(function (pc) { pc.appendChild(A.shipCard(pc.dataset.t, 300, 165, null, sh || null)); });
        var preview = el.querySelector('.ship-preview');
        if (preview) preview.onclick = function () { G.CabinView.exterior(id); };
      } });
    return win.result;
  };

  // 기술 투자와 연구 화면은 yardwork.js에서 연다.

  // ---------------------------------------------------------------- sell
  Y.sell = async function (c) {
    var s = S(), dock = C.B.harbor.moored(c);
    var list = s.fleet.ships.slice(1).concat(dock).filter(function (x) { return !x.loan; });
    if (!list.length) { await C.say(keeper(), s.fleet.ships.some(function (x) { return x.loan; }) && s.fleet.ships.length > 1 ? '빌린 배는 팔 수 없네. 주인에게 돌려줘야 할 배 아닌가.' : s.fleet.ships.length ? '기함까지 팔면 자네는 뭘 타고 다니려나? 팔 수 있는 배가 없네.' : '팔 배가 없지 않은가.'); return; }
    var i = await UI.choose('매각할 배', list.map(function (sh, k) { return { label: U.esc(sh.name) + '호 (' + G.SHIP[sh.type].name + ')', right: '금화 ' + U.num(R.shipValue(sh)) + '닢', value: k, icon: 'ship' }; }), { width: 640 });
    if (i == null) return;
    var sh = list[i], v = R.shipValue(sh);
    if (!(await UI.confirm(sh.name + '호를 금화 ' + U.num(v) + '닢에 팔겠습니까?' + G.FigFx.departureNote(sh), '판다', '그만둔다'))) return;
    var fi = s.fleet.ships.indexOf(sh); if (fi >= 0) s.fleet.ships.splice(fi, 1); else dock.splice(dock.indexOf(sh), 1);
    if (G.FigFx) G.FigFx.salvage(sh);   // 분리할 수 있는 선수상을 돌려받는다
    s.player.gold += v;
    C.B.harbor.trimCrew();
    UI.toast(sh.name + '호를 팔았다. (금화 ' + U.num(v) + '닢)', 'coin');
  };

  // ---------------------------------------------------------------- repair
  /** 수리비: 낯선 문화권의 배는 비싸고, 목재·꿰맨 선체에 따라 달라진다 */
  function repairCost(sh, c) {
    if (!c || typeof c !== 'object') c = S().loc.city != null ? G.CITY_DATA[S().loc.city] : null;
    return Math.ceil((sh.maxHp - sh.hp) * G.SHIP[sh.type].price / sh.maxHp * 0.32 * SH().repairK(sh, c) * (c ? R.priceLevel(c, 'ship') * Y.hagK(c) : 1));
  }
  Y.repairCost = repairCost;
  Y.repair = async function (c) {
    var s = S(), list = s.fleet.ships.concat(C.B.harbor.moored(c)).filter(function (sh) { return sh.hp < sh.maxHp; });
    if (!list.length) { await C.say(keeper(), '고칠 곳이 하나도 없군. 좋은 상태일세.'); return; }
    var rc = function (sh) { return repairCost(sh, c); };
    var tot = U.sum(list, rc);
    var odd = list.filter(function (sh) { return SH().cityYards(c).indexOf(G.SHIP[sh.type].cult) < 0; });
    var opts = [{ label: '전부 수리', right: '금화 ' + U.num(tot) + '닢', value: -1, icon: 'tools' }].concat(list.map(function (sh, i) { var w = SH().wood(sh); return { label: U.esc(sh.name) + '호', right: Math.round(sh.hp) + '/' + sh.maxHp + ' · 금화 ' + U.num(rc(sh)) + '닢', value: i, icon: 'ship', desc: G.SHIP[sh.type].name + (w ? ' · ' + w.name : '') + (odd.indexOf(sh) >= 0 ? ' · 이 고장에 낯선 배라 수리비 1.5배' : '') + (SH().has(sh, 'sewn') ? ' · 꿰맨 선체라 수리가 싸다' : '') }; }));
    var v = await UI.choose('수리', opts, { width: 660, text: odd.length ? '이 조선소 목수들은 ' + odd.map(function (sh) { return G.SHIP_CULT[G.SHIP[sh.type].cult]; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join('·') + ' 배에 익숙하지 않아 수리비가 더 듭니다.' : '' });
    if (v == null) return;
    var targets = v === -1 ? list : [list[v]], cost = U.sum(targets, rc);
    if (s.player.gold < cost) { await C.say(keeper(), '그거라면 금화 ' + U.num(cost) + '닢 필요하네. 돈이 모자라는군.'); return; }
    s.player.gold -= cost; targets.forEach(function (sh) { sh.hp = sh.maxHp; });
    await C.say(keeper(), '완벽하게 수리했네. 새 배나 다름없을 걸세.');
  };

  // ---------------------------------------------------------------- refit
  Y.refit = async function (c) {
    var s = S();
    var list = s.fleet.ships.concat(C.B.harbor.moored(c));
    if (!list.length) return;
    // 여러 척 한꺼번에 개조 (2026-11-04 사용자 요청 — 종선도 같이 강화해야 함대 속력이 떨어지지 않는다)
    var own = list.filter(function (x) { return !x.loan; });
    // 배마다 지금 개조 상태를 수첩 「함대」 표처럼 자세히 (2026-11-07 사용자 요청): 선종·선장·목재·내구·적재·대포·돛·삭구·선수상 + 특징
    var i = await UI.choose('개조할 배', (own.length >= 2 ? [{ label: '여러 척 한꺼번에 개조', right: '돛 · 대포 · 삭구', value: -1, icon: 'gear', desc: '배를 골라 같은 개조를 한 번에 합니다' }] : []).concat(list.map(function (x, k) {
      return { label: U.esc(x.name) + '호', right: G.SHIP[x.type].name + ' · 내구 ' + Math.round(x.hp) + '/' + x.maxHp, value: k, cls: 'yship', html: shipRow(x, s, list) };
    })), { width: 1260, head: YHEAD, cls: 'yships' });
    if (i == null) return;
    if (i === -1) return Y.batch(c);
    var sh = list[i];
    if (sh.loan) { await C.say(keeper(), '빌린 배는 함부로 뜯어고칠 수 없네. 돌려줄 때 원래 모습 그대로여야 하지 않겠나. 수리라면 해 주지.'); return; }
    for (;;) {
      var t = G.SHIP[sh.type];
      var v = await UI.choose(sh.name + '호 개조', [
        { label: '대포', right: (G.CANNON[sh.guns.type] || {}).name + ' ' + sh.guns.n + '/' + sh.ports + '문', value: 'gun', icon: 'cannon', thumb: navalArt('gun', sh.guns.type) },
        { label: '주력 포탄', right: (G.NAVAL_AMMO[sh.guns.ammo] || G.NAVAL_AMMO.round).name, value: 'ammo', icon: 'cannon', thumb: navalArt('ammo', G.NAVAL_AMMO[sh.guns.ammo] ? sh.guns.ammo : 'round'), disabled: sh.guns.n <= 0 },
        { label: '돛', right: sh.sails.map(function (k) { return { sq: '사각', lat: '삼각', bat: '살돛' }[k] || k; }).join('·'), value: 'sail', icon: 'sail' },
        { label: '돛 모양·문양', right: G.SailDesign.label(sh), value: 'design', icon: 'sail', desc: '돛 모양과 문양을 바꿉니다. 깃발 등급이 높을수록 이 배의 속력이 오릅니다.' },
        { label: '돛 색깔', right: A.sailColorName(sh.sailColor), value: 'dye', icon: 'sail', desc: '미리 보고 고릅니다 · 배마다 저장됩니다' },
        { label: '삭구 개량 (맞바람)', right: rigLabel(sh), value: 'rig', icon: 'gear' },
        { label: '포문 증설', right: sh.ports + '/' + t.ports + '문', value: 'port', icon: 'plus', disabled: sh.ports >= t.ports },
        { label: '선수상', right: sh.fig ? G.FIGUREHEAD[sh.fig].name : '없음', value: 'fig', icon: 'feather', thumb: G.Img.figureheadSrc(sh.fig), desc: sh.fig && G.FigFx ? G.FigFx.short(G.FIGUREHEAD[sh.fig]) : '' },
        { label: '선체 다시 짓기 (목재)', right: (SH().wood(sh) || { name: '보통 목재' }).name, value: 'wood', icon: 'hammer' },
        { label: '선명 변경', right: sh.name, value: 'name', icon: 'scroll' },
        { label: '이 배 도움말', right: t.name + '의 역사와 설정', value: 'help', icon: 'book' }
      ].concat(sh === s.fleet.ships[0] && G.CabinView ? [{ label: '선실 개조', right: '선실 ' + (G.Cabins.rooms().length - 1) + '칸', value: 'cabin', icon: 'bed' }]
        : G.Cabins && G.Cabins.setStore ? [{ label: '선실 → 창고 개조', right: '창고 ' + G.Cabins.storeCount(sh) + '/' + G.Cabins.slots(sh) + '칸 · 짐칸 +' + U.num(G.Cabins.otherStoreBonus(sh, G.Cabins.storeCount(sh))) + '통', value: 'store', icon: 'chest',
            desc: '기함이 아닌 배의 선실을 창고로 고쳐 짐칸을 늘린다 (한 칸마다 적재량의 ' + Math.round(storeK().per * 100) + '%). 창고로 고친 칸에는 부하가 머물지 않는다.' }] : []), { width: 640, text: capHp(sh) + '<br>소지금 ' + U.num(s.player.gold) + '닢' });
      if (v == null) return;
      if (v === 'help') { await Y.shipHelp(c, sh.type, { sh: sh }); continue; }
      if (v === 'cabin') await G.CabinView.open({ yard: c });
      else if (v === 'store') await refitStore(c, sh);
      else if (v === 'gun') await refitGuns(c, sh);
      else if (v === 'ammo') await refitAmmo(sh);
      else if (v === 'sail') await refitSails(c, sh);
      else if (v === 'dye') await Y.dyeSails(c, sh);
      else if (v === 'design') await Y.sailWorkshop(c, sh);
      else if (v === 'rig') await refitRig(c, sh);
      else if (v === 'port') await refitPorts(c, sh);
      else if (v === 'fig') await refitFig(c, sh);
      else if (v === 'wood') await refitWood(c, sh);
      else if (v === 'name') { var nm = await UI.prompt('새 이름', sh.name, 12); if (nm) { sh.name = nm; UI.toast('선명을 ' + nm + '호로 바꾸었다.', 'scroll'); } }
    }
  };
  /* 「개조할 배」 목록의 한 줄 — 수첩 「함대」 표(js/ui/info.js PAGES.fleet)와 같은 칸에 삭구를 더했다. 둘째 줄은 배의 특징과 맡긴 곳·창고 */
  // 색을 고르는 동안에는 미리보기만 바꾼다. 적용할 때 소유권·잔액을 다시 확인한다.
  function DYE_COST(c,sh,current){return G.SailDesign.quote(c,sh,Object.assign({},sh,{sailColor:current?null:'#435d87'})).total;}
  Y.dyeSails = async function (c, sh) {
    var s = S(), owned = function () { return s.fleet.ships.concat(C.B.harbor.moored(c)).indexOf(sh) >= 0 && !sh.loan; };
    if (!owned()) return;
    var current = A.validSailColor(sh.sailColor) ? sh.sailColor.toLowerCase() : null, picked = current;
    var cost = DYE_COST(c,sh,current);
    var palette = G.FX.sailColors;
    var win = UI.window({ title: sh.name + '호 — 돛 색깔', icon: 'sail', width: 660,
      html: '<p>색을 고르면 이 배의 돛에 미리 보입니다. 적용 비용 ' + U.num(cost) + '닢 · 소지금 ' + U.num(s.player.gold) + '닢</p>' +
        '<canvas class="sail-dye-preview" width="580" height="320" style="display:block;width:100%;height:auto" aria-label="돛 색깔 미리보기"></canvas>' +
        '<div class="sail-dye-colors" style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0">' + palette.map(function (p, i) {
          return '<button type="button" class="btn" data-dye="' + i + '" aria-pressed="false"><span style="display:inline-block;width:15px;height:15px;vertical-align:middle;border:1px solid currentColor;background:' + (p.color || '#e4d6b8') + '"></span> ' + p.name + '</button>';
        }).join('') + '</div><label>직접 고르기 <input class="sail-dye-custom" type="color" value="' + (current || '#f1e6cc') + '"></label> <b class="sail-dye-name"></b>',
      buttons: [{ label: '이 색으로 적용', value: 'apply', onClick: function () {
        if (picked !== current && s.player.gold < cost) { UI.toast('염색할 금화가 모자랍니다.', 'coin'); return false; }
      } }, { label: '그만둔다', value: null, cls: 'navy' }],
      onBuild: function (el) {
        var cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), custom = el.querySelector('input');
        function preview() {
          ctx.fillStyle = '#193b4b'; ctx.fillRect(0, 0, cv.width, cv.height);
          var look = A.shipLook(sh.type, { sails: sh.sails, sailShape: sh.sailShape, sailDesign: sh.sailDesign, sailInk: sh.sailInk, sailColor: picked, flag: '#315c99', rig: { fill: .9, brace: .15, lee: 1 } });
          if (!G.Ship3D || !G.Ship3D.draw(ctx, cv.width / 2, cv.height * .88, .55, 200, look, 1.25)) {
            A.shipSide(ctx, cv.width / 2, cv.height * .78, 1.35, look, U.makeRng(1), 1);
          }
          el.querySelector('.sail-dye-name').textContent = A.sailColorName(picked);
          U.$$('[data-dye]', el).forEach(function (b) { var on = palette[+b.dataset.dye].color === picked; b.setAttribute('aria-pressed', String(on)); b.style.outline = on ? '2px solid currentColor' : ''; });
        }
        U.$$('[data-dye]', el).forEach(function (b) { b.onclick = function () { picked = palette[+b.dataset.dye].color; if (picked) custom.value = picked; preview(); }; });
        custom.oninput = function () { if (A.validSailColor(custom.value)) { picked = custom.value.toLowerCase(); preview(); } };
        preview();
      } });
    if ((await win.result) !== 'apply' || picked === current || !owned() || s.player.gold < cost) return;
    s.player.gold -= cost;
    if (picked) sh.sailColor = picked; else delete sh.sailColor;
    G.State.log(sh.name + '호의 돛을 ' + A.sailColorName(picked) + '으로 바꾸었다. (' + U.num(cost) + '닢)');
    UI.toast(sh.name + '호 — 돛 색깔: ' + A.sailColorName(picked), 'sail');
  };
  var YHEAD = '<div class="yhead"><span>선명</span><span>선종</span><span>선장</span><span>목재</span><span class="n">내구력</span><span class="n">적재량</span><span>대포</span><span>돛</span><span>삭구</span><span>선수상</span></div>';
  var SAIL_MARK = { sq: '□', lat: '△', bat: '▤' };
  function shipRow(sh, s, list) {
    var t = G.SHIP[sh.type], w = SH().wood(sh), fig = sh.fig && G.FIGUREHEAD[sh.fig], inFleet = s.fleet.ships.indexOf(sh) >= 0;
    var tag = sh === s.fleet.ships[0] ? '<span class="tag">기함</span>' : !inFleet ? '<span class="tag">계류</span>' : sh.loan ? '<span class="tag">빌린 배</span>' : '';
    var gun = G.CANNON[sh.guns.type] || {}, sails = sh.sails.map(function (k) { return SAIL_MARK[k] || '?'; }).join('');
    var sailTitle = sh.sails.map(function (k) { return { sq: '사각', lat: '삼각', bat: '살돛' }[k] || k; }).join(' · ');
    var hurt = sh.hp < sh.maxHp;
    var extra = [];
    if (sh.sailShape || sh.sailDesign) extra.push('돛 장식: ' + G.SailDesign.label(sh));
    if (sh.sailColor) extra.push('돛 색깔: ' + A.sailColorName(sh.sailColor));
    if (sh.ports < t.ports) extra.push('포문 ' + sh.ports + '/' + t.ports + '문 (늘릴 수 있음)');
    if (G.Cabins && G.Cabins.storeCount && sh !== s.fleet.ships[0] && G.Cabins.storeCount(sh)) extra.push('선실 창고 ' + G.Cabins.storeCount(sh) + '/' + G.Cabins.slots(sh) + '칸');
    if (w) extra.push(w.name + ' — ' + SH().woodLine(w));
    return '<div class="yrow">' +
      '<span class="nm">' + tag + '<b>' + U.esc(sh.name) + '</b></span>' +
      '<span>' + t.name + '</span>' +
      '<span>' + U.esc(inFleet ? R.captainName(sh) : '—') + '</span>' +
      '<span' + (w ? ' title="' + U.esc(w.name + ' — ' + SH().woodLine(w)) + '"' : '') + '>' + (w ? w.name : '<span class="muted">—</span>') + '</span>' +
      '<span class="n' + (hurt ? ' warn-text' : '') + '">' + Math.round(sh.hp) + '/' + sh.maxHp + '</span>' +
      '<span class="n">' + U.num(R.shipCargoCap(sh)) + '</span>' +
      '<span>' + (gun.name || '대포') + ' ' + sh.guns.n + '/' + sh.ports + '</span>' +
      '<span class="sl" title="' + sailTitle + '">' + sails + '</span>' +
      '<span title="' + U.esc('삭구 개량: ' + rigLabel(sh)) + '">' + rigLabel(sh) + '</span>' +
      '<span' + (fig && G.FigFx ? ' title="' + U.esc(G.FigFx.plain(fig)) + '"' : '') + '>' + (fig ? fig.name + (fig.legend ? ' ★' : '') : '—') + '</span>' +
      '</div><div class="traits ysub">' + SH().traitChips(sh) + '<span class="cult">' + (t.feat || '') + '</span>' +
      (extra.length ? '<span class="yx">' + extra.join(' · ') + '</span>' : '') + '</div>';
  }
  // ---------------------------------------------------------------- 여러 척 한꺼번에 개조 (2026-11-04 사용자 요청)
  // 개조 → 「여러 척 한꺼번에 개조」: 배를 골라(빌린 배는 빠진다) 돛 · 대포 · 삭구를 한 번에. 배마다 값을 보여 주고 한 번 묻는다.
  // 할 수 없는 배(조선 기술이 모자람 · 짐이 너무 많음 · 다 해 둠)는 까닭을 적고 건너뛴다. 값은 한 척씩 개조할 때와 같다.
  function sailTxt(sh) { return sh.sails.map(function (k) { return { sq: '사각', lat: '삼각', bat: '살돛' }[k] || k; }).join('·'); }
  function gunTxt(sh) { return ((G.CANNON[sh.guns.type] || {}).name || '대포') + ' ' + sh.guns.n + '/' + sh.ports + '문'; }
  Y.batch = async function (c) {
    var s = S(), all = s.fleet.ships.concat(C.B.harbor.moored(c)).filter(function (x) { return !x.loan; });
    if (all.length < 2) return;
    var sel = all.map(function () { return true; });
    for (;;) {
      var html = '<div class="muted" style="font-size:16px;margin-bottom:8px">개조할 배를 고르고 아래 단추를 누르십시오. 고른 배 모두에 같은 개조를 합니다. 종선도 함께 손보아야 함대가 가장 느린 배에 발이 묶이지 않습니다. (빌린 배는 뺍니다)</div>' +
        '<table class="tbl"><tr><th></th><th>선명</th><th>선종</th><th>돛</th><th>대포</th><th>삭구</th></tr>' +
        all.map(function (sh, k) {
          var tag = sh === s.fleet.ships[0] ? ' <span class="tag">기함</span>' : s.fleet.ships.indexOf(sh) < 0 ? ' <span class="tag">계류</span>' : '';
          return '<tr class="click" data-i="' + k + '"><td class="pick"><input type="checkbox" class="ypick" data-i="' + k + '"' + (sel[k] ? ' checked' : '') + '></td><td><b>' + U.esc(sh.name) + '</b>' + tag + '</td><td>' + G.SHIP[sh.type].name + '</td><td>' + sailTxt(sh) + '</td><td>' + gunTxt(sh) + '</td><td>' + rigLabel(sh) + '</td></tr>';
        }).join('') + '</table>';
      var need = function () { if (!sel.some(Boolean)) { UI.toast('개조할 배를 하나 이상 고르십시오.', 'info'); return false; } };
      var v = await UI.window({ title: '여러 척 한꺼번에 개조 — 소지금 ' + U.num(s.player.gold) + '닢', icon: 'gear', width: 940, html: html, buttons: [
        { label: '돛 일괄 변경', value: 'sail', onClick: need }, { label: '대포 일괄 변경', value: 'gun', onClick: need }, { label: '삭구 일괄 개량', value: 'rig', onClick: need }, { label: '선실 → 창고', value: 'store', onClick: need }, { label: '돌아간다', value: null, cls: 'navy' }],
        onBuild: function (el) {
          U.$$('.ypick', el).forEach(function (cb) { cb.onclick = function (e) { e.stopPropagation(); sel[+cb.dataset.i] = cb.checked; }; });
          U.$$('tr.click', el).forEach(function (tr) { tr.onclick = function () { var k = +tr.dataset.i, cb = tr.querySelector('.ypick'); sel[k] = !sel[k]; cb.checked = sel[k]; }; });
        } }).result;
      if (!v) return;
      var ships = all.filter(function (x, k) { return sel[k]; });
      if (!ships.length) continue;
      if (v === 'sail') await batchSails(c, ships); else if (v === 'gun') await batchGuns(c, ships); else if (v === 'rig') await batchRig(c, ships); else if (v === 'store') await batchStore(c, ships);
    }
  };
  /** 배마다 할 일을 보여 주고 묻는다 — lines: [{sh, text, cost, skip}] */
  function planConfirm(title, lines) {
    var tot = U.sum(lines, function (l) { return l.skip ? 0 : l.cost; });
    var body = lines.map(function (l) { return (l.skip ? '<span class="muted">· ' : '· ') + '<b>' + U.esc(l.sh.name) + '호</b> — ' + l.text + (l.skip ? '</span>' : (l.cost > 0 ? ' · 금화 ' + U.num(l.cost) + '닢' : l.cost < 0 ? ' · 환급 ' + U.num(-l.cost) + '닢' : '')); }).join('<br>');
    return { tot: tot, ask: function () { return UI.confirm('<b>' + title + '</b><br>' + body + '<br><br>' + (tot >= 0 ? '모두 금화 <b>' + U.num(tot) + '</b>닢' : '모두 환급 <b>' + U.num(-tot) + '</b>닢') + ' · 소지금 ' + U.num(S().player.gold) + '닢', '개조한다', '그만둔다'); } };
  }
  async function batchDone(title, done, skipped) {
    UI.toast(title + ' — ' + done.length + '척' + (skipped.length ? ' (' + skipped.length + '척 건너뜀)' : ''), 'gear', 4200);
    if (skipped.length) await C.mate(skipped.join('<br>'));
    else if (done.length) await C.say(keeper(), U.pick(['다 됐네. 함대가 한 몸처럼 움직일 걸세.', '모두 손봤네. 이제 느린 배 때문에 기다릴 일은 줄겠지.', '한꺼번에 하니 일꾼들도 신이 났다네.']));
  }
  async function batchSails(c, ships) {
    var s = S(), price = function(sh){ return G.SailDesign.legacyCost(c,sh); }, kinds = sailKinds(c);
    var choices = kinds.slice(); if (kinds.indexOf('lat') >= 0) choices.push('mix');
    function want(sh, i, k) { return k === 'mix' ? (i === 0 && sh.sails.length > 1 ? 'lat' : 'sq') : k; }
    function count(sh, k) { if(sh.type==='geobukseon')return 0; if(sh.sailShape)return sh.sails.length; var n = 0; sh.sails.forEach(function (x, i) { if (x !== want(sh, i, k)) n++; }); return n; }
    var k = await UI.choose('돛 일괄 변경 — ' + ships.length + '척 (배 크기에 따라 비용 산정)', choices.map(function (x) {
      var n = U.sum(ships, function (sh) { return count(sh, x); }), total=U.sum(ships,function(sh){return count(sh,x)*price(sh);});
      return { label: x === 'mix' ? '앞 돛대는 삼각돛, 나머지는 사각돛' : '모든 돛대를 ' + G.SAIL_NAME[x] + U.jx(G.SAIL_NAME[x], '으로/로'), right: n ? n + '개 · 금화 ' + U.num(total) + '닢' : '이미 모두 그렇다',
        value: x, icon: 'sail', disabled: !n, desc: x === 'mix' ? '순풍과 맞바람의 절충 — 돛대가 하나뿐인 배는 사각돛' : '' };
    }), { width: 680, text: '사각돛은 순풍에서 빠르고, 삼각돛은 옆바람과 맞바람에 강합니다.' + (kinds.length > 2 ? ' 대나무 살 돛은 그 사이입니다.' : '') });
    if (!k) return;
    var lines = ships.map(function (sh) { var n = count(sh, k); return { sh: sh, n: n, cost: n * price(sh), skip: !n, text: n ? sailTxt(sh) + ' → ' + sh.sails.map(function (x, i) { return { sq: '사각', lat: '삼각', bat: '살돛' }[want(sh, i, k)]; }).join('·') : '바꿀 돛이 없다' }; });
    var pc = planConfirm('돛 일괄 변경', lines);
    if (pc.tot > s.player.gold) { await C.say(keeper(), '금화 ' + U.num(pc.tot) + '닢 필요하네. 돈이 모자라는군.'); return; }
    if (!(await pc.ask())) return;
    var done = [];
    lines.forEach(function (l) { if (l.skip) return; delete l.sh.sailShape; l.sh.sails = l.sh.sails.map(function (x, i) { return want(l.sh, i, k); }); s.player.gold -= l.cost; done.push(l.sh); });
    await batchDone('돛을 바꾸었다', done, []);
  }
  /** 대포 1문 값: 물가(배 갈래)를 따른다 — 지금 있는 조선소 */
  function gp(g, raw) { var c = here(); return Math.round(g.price * (c ? R.priceLevel(c, 'ship') * (raw ? 1 : Y.hagK(c)) : 1)); }   // raw: 값 깎기 전 (떼어낸 대포를 사들이는 값 — 값 깎기가 파는 값을 내리지 않게)
  function gunYard(c) {
    if (c.region === 2 && c.nation === '오스만 제국') return 'middle';
    if (BARBARY.indexOf(c.id) >= 0) return 'africa';
    if (c.region === 10) return c.founded > 0 && c.rel !== 'N' ? 'colony' : null;
    if (c.region === 8 && c.style === 'ne') return null;   // 같은 권역 번호의 오세아니아 개척지는 제외
    return ['ib', 'north', 'med', 'africa', 'middle', 'india', 'east', null, 'southeast', 'east'][c.region];
  }
  function gunAtYard(c, g) {
    if (!c) return true;
    return (!g.yards || g.yards.indexOf(gunYard(c)) >= 0) && (!g.nations || g.nations.indexOf(R.cityOwner(c)) >= 0);
  }
  /** 이 조선소 대포 목록: 그 지역 대포만 보인다 — 다른 지역 대포는 배에 지금 달린 것(keep)만 남긴다 (2026-12-11) */
  function gunList(c, keep) {
    return G.CANNONS.filter(function (g) { return gunAtYard(c, g) || (keep && keep.indexOf(g.id) >= 0); });
  }
  function gunLock(c, g) {
    if (!gunAtYard(c, g)) return (g.nations || g.yards.map(function (key) { return G.NAVAL_YARDS[key]; })).join('·') + ' 조선소에서 장착';
    return g.lv > SH().tech(c) && !G.YardResearch.gear(c, g.id) ? '조선 기술 ' + g.lv + '등급 필요' : '';
  }
  function loadGuns(sh, type, n) {
    var ammo = sh.guns.ammo;
    sh.guns = { type: type, n: n };
    if (ammo) sh.guns.ammo = ammo;
  }
  function gunDesc(g) {
    return g.desc + ' · ' + gunStats(g);
  }
  function gunStats(g) {
    return '기본가 ' + U.num(g.price) + '닢/문 · 무게 ' + g.load.toFixed(1) + '/문 · 사거리 ' + g.range + ' (' + R.navalGunRange(g) + ')' +
      ' · 위력 ' + g.dmg + ' · 명중 ' + Math.round(g.acc * 100) + '% · 재장전 ' + g.reload.toFixed(2) + '초 · 선원 피해 ×' + (g.kill || 1);
  }
  function navalArt(kind, id) {
    var key = 'items/naval_' + kind + '_' + id;
    return G.Img.has(key) ? G.Img.src(key) : null;
  }
  function recommendedShot(g) {
    var shot = navalArt('ammo', g.ammo);
    return '<small class="yard-gun-shot">' + (shot ? '<img src="' + shot + '" alt="">' : '') + '추천 · ' + G.NAVAL_AMMO[g.ammo].name + '</small>';
  }
  function gunLabel(g, current) {
    return g.name + ' <span class="tag">기술 ' + g.lv + '</span>' +
      (current ? ' <span class="tag">지금</span>' : '') + recommendedShot(g) +
      '<small class="yard-ammo-desc">명중 ' + Math.round(g.acc * 100) + '% · 장전 ' + g.reload.toFixed(2) + '초 · 선원 피해 ×' + (g.kill || 1) + '</small>';
  }
  function gunPreview(g) {
    var gun = navalArt('gun', g.id);
    return '<div class="yard-gun-preview">' + (gun ? '<img class="choice-thumb" src="' + gun + '" alt="' + U.esc(g.name) + '">' : '') +
      '<div>' + U.esc(gunDesc(g)) + recommendedShot(g) + '</div></div>';
  }
  async function refitAmmo(sh) {
    var ammo = G.NAVAL_AMMO, groups = G.NAVAL_AMMO_GROUPS;
    var current = ammo[sh.guns.ammo] || ammo.round, gun = G.CANNON[sh.guns.type] || G.CANNON.saker;
    var ix = await UI.choose('주력 포탄 갈래', groups.map(function (group, i) {
      return { label: group.name, value: i, right: group.ids.length + '종', icon: 'cannon', thumb: navalArt('ammo', group.ids[0]) };
    }), { text: '현재 ' + current.name + ' · ' + gun.name + ' 추천 ' + ammo[gun.ammo].name });
    if (ix == null) return;
    var id = await UI.choose(groups[ix].name, groups[ix].ids.map(function (id) {
      var tags = [];
      if (id === gun.ammo) tags.push('추천');
      if (ammo[id] === current) tags.push('현재');
      return { label: ammo[id].name + '<small class="yard-ammo-desc">' + U.esc(ammo[id].desc) + '</small>', value: id,
        icon: 'cannon', thumb: navalArt('ammo', id), cls: 'yard-naval-choice', right: tags.join(' · ') };
    }), { text: sh.name + '호가 해전에서 쓸 주력 포탄을 정합니다.' });
    if (!id) return;
    sh.guns.ammo = id;
    UI.toast(sh.name + '호 주력 포탄 — ' + ammo[id].name, 'cannon');
  }
  function gunCost(sh, ty, n) {
    var g = G.CANNON[ty], old = G.CANNON[sh.guns.type], cur = sh.guns.n;
    var refund = function (x) { return old ? Math.floor(gp(old, true) * 0.5 * x) : 0; };
    return ty === sh.guns.type ? Math.max(0, n - cur) * gp(g) - (n < cur ? refund(cur - n) : 0) : n * gp(g) - refund(cur);
  }
  async function batchGuns(c, ships) {
    var s = S();
    if (!gunList(c).length) { await C.say(keeper(), '이 조선소에서는 부어 다는 대포가 없네.'); return; }
    var ty = await UI.choose('대포 일괄 변경 — ' + ships.length + '척', gunList(c).map(function (g) {
      var lock = gunLock(c, g);
      return { label: gunLabel(g), right: lock || '1문 ' + gp(g) + '닢 · 사정 ' + g.range + ' · 위력 ' + g.dmg + ' · 무게 ' + g.load,
        value: g.id, desc: gunDesc(g), icon: 'cannon', thumb: navalArt('gun', g.id), cls: 'yard-naval-choice', disabled: !!lock };
    }), { width: 760, text: '고른 배 모두에 같은 대포를 답니다. 떼어낸 대포는 반값에 사들입니다. 이 조선소의 조선 기술은 ' + SH().tech(c) + '등급입니다.' });
    if (!ty) return;
    var g = G.CANNON[ty], maxP = Math.max.apply(null, ships.map(function (sh) { return sh.ports; }));
    var mode = await UI.choose(g.name + ' — 배마다 몇 문', [
      { label: '포문을 가득 채운다', right: '배마다 포문 수만큼', value: 'full', icon: 'cannon' },
      { label: '지금 탑재한 수 그대로 종류만 바꾼다', value: 'same', icon: 'cannon' },
      { label: '수를 정한다', right: '포문보다 많으면 포문 수만큼', value: 'num', icon: 'cannon' }], { width: 620, text: gunPreview(g) });
    if (!mode) return;
    var fix = null;
    if (mode === 'num') { fix = await UI.number({ title: g.name + ' — 배마다 몇 문', text: gunPreview(g), min: 0, max: maxP, value: maxP, unit: '문' }); if (fix == null) return; }
    var lines = ships.map(function (sh) {
      var n = mode === 'full' ? sh.ports : mode === 'same' ? Math.min(sh.ports, sh.guns.n) : Math.min(sh.ports, fix);
      var same = ty === sh.guns.type && n === sh.guns.n;
      return { sh: sh, n: n, cost: same ? 0 : gunCost(sh, ty, n), skip: same, text: same ? '이미 ' + g.name + ' ' + n + '문' : gunTxt(sh) + ' → ' + g.name + ' ' + n + '/' + sh.ports + '문 · ' + capArrow(R.shipCargoCap(sh), capIf(sh, { guns: { type: ty, n: n } })) };
    });
    if (lines.every(function (l) { return l.skip; })) { UI.toast('바꿀 배가 없습니다.', 'info'); return; }
    var pc = planConfirm('대포 일괄 변경', lines);
    if (pc.tot > s.player.gold) { await C.say(keeper(), '금화 ' + U.num(pc.tot) + '닢 필요하네. 돈이 모자라는군.'); return; }
    if (!(await pc.ask())) return;
    var done = [], skipped = [];
    lines.forEach(function (l) {
      if (l.skip) return;
      var sh = l.sh, capAfter = Math.floor(sh.cap - l.n * g.load);
      if (s.fleet.ships.indexOf(sh) >= 0 && R.used() > R.fleetCap() - R.shipCargoCap(sh) + Math.max(0, capAfter)) { skipped.push(sh.name + '호 — 짐이 너무 많아 대포를 더 실을 수 없습니다.'); return; }
      if (l.cost > s.player.gold) { skipped.push(sh.name + '호 — 돈이 모자랍니다.'); return; }
      s.player.gold -= l.cost; loadGuns(sh, ty, l.n); done.push(sh);
    });
    await batchDone(g.name + U.jx(g.name, '을/를') + ' 달았다', done, skipped);
  }
  function rigPrice(sh, i, c) { c = c || here(); return Math.round(G.SHIP[sh.type].price * rigTiers()[i].cost * (c ? R.priceLevel(c, 'ship') * Y.hagK(c) : 1) / 10) * 10; }
  async function batchRig(c, ships) {
    var s = S(), T = rigTiers(), tech = SH().tech(c);
    var mode = await UI.choose('삭구 일괄 개량 — ' + ships.length + '척', [
      { label: '한 단씩 올린다', value: 'one', icon: 'gear' },
      { label: '이 조선소에서 할 수 있는 데까지 올린다', right: '조선 기술 ' + tech + '등급', value: 'max', icon: 'gear' }], { width: 640,
      text: '바람을 거슬러 오르는 힘을 키웁니다(앞삼각돛 → 돛 재단·밧줄 → 용골). 사각돛이 많은 배일수록 효과가 큽니다. 값은 배값에 따라 다릅니다.' });
    if (!mode) return;
    var lines = ships.map(function (sh) {
      var from = sh.rig || 0, to = from, cost = 0, why = '';
      while (to < T.length) {
        if (tech < T[to].lv) { why = (to + 1) + '단은 조선 기술 ' + T[to].lv + '등급 필요'; break; }
        cost += rigPrice(sh, to); to++;
        if (mode === 'one') break;
      }
      if (from >= T.length) why = '다 해 둠';
      var capTo = sh.cap; for (var ri = from; ri < to; ri++) if (T[ri].cap) capTo = Math.round(capTo * (1 + T[ri].cap));
      return { sh: sh, from: from, to: to, cost: cost, skip: to === from, text: to === from ? why : rigLabel(sh) + ' → ' + to + '단 · ' + T[to - 1].name + (why && mode === 'max' ? ' (' + why + ')' : '') + (capTo !== sh.cap ? ' · ' + capArrow(R.shipCargoCap(sh), capIf(sh, { cap: capTo })) : '') };
    });
    if (lines.every(function (l) { return l.skip; })) { await C.say(keeper(), '고른 배들은 이 조선소에서 더 손볼 삭구가 없네. ' + (lines[0] ? lines[0].text : '')); return; }
    var pc = planConfirm('삭구 일괄 개량', lines);
    if (pc.tot > s.player.gold) { await C.say(keeper(), '금화 ' + U.num(pc.tot) + '닢 필요하네. 돈이 모자라는군.'); return; }
    if (!(await pc.ask())) return;
    var done = [], skipped = [];
    lines.forEach(function (l) {
      if (l.skip) return;
      var sh = l.sh;
      for (var i = l.from; i < l.to; i++) {
        var r = T[i], price = rigPrice(sh, i);
        if (price > s.player.gold) { skipped.push(sh.name + '호 — ' + (i + 1) + '단: 돈이 모자랍니다.'); break; }
        if (r.cap) {
          var capAfter = Math.round(sh.cap * (1 + r.cap));
          if (s.fleet.ships.indexOf(sh) >= 0 && R.used() > R.fleetCap() - R.shipCargoCap(sh) + Math.max(0, capAfter - R.gunLoad(sh))) { skipped.push(sh.name + '호 — ' + (i + 1) + '단: 짐이 너무 많아 용골에 바닥짐을 더 실을 수 없습니다.'); break; }
          sh.cap = capAfter;
        }
        s.player.gold -= price; sh.rig = i + 1; sh.rigPaid = (sh.rigPaid || 0) + price;
      }
      if ((sh.rig || 0) > l.from) done.push(sh);
    });
    await batchDone('삭구를 개량했다', done, skipped);
  }
  Y._batch = { sails: batchSails, guns: batchGuns, rig: batchRig, gunCost: gunCost };   // 시험용
  Y._gunList = gunList;   // 시험용

  /** 이 조선소에서 부어 달 수 있는 대포인가 — 조선 기술 등급(기술 투자로 오른다)이 대포의 lv 이상이어야 한다 */
  Y.gunAtYard = gunAtYard;
  Y.figOk = function (c, f) { return (f.lv || 1) <= SH().tech(c) || G.YardResearch.gear(c, f.id); };
  Y.gunOk = function (c, g) { return !gunLock(c, g); };
  /** 조선 기술 lv등급이 되면 새로 달 수 있는 대포·선수상 이름 (투자 안내용) */
  Y.gearAt = function (lv, c) {
    var g = G.CANNONS.filter(function (x) { return x.lv === lv && gunAtYard(c, x); }).map(function (x) { return x.name; });
    var f = G.FIGUREHEADS.filter(function (x) { return !x.rare && !x.relic && (x.lv || 1) === lv; }).map(function (x) { return x.name; });
    return lv > 1 ? g.concat(f).join('·') : '';
  };
  async function refitGuns(c, sh) {
    var s = S(), tech = SH().tech(c);
    var more = G.CANNONS.filter(function (g) { return gunAtYard(c, g) && !Y.gunOk(c, g); });
    var cap0 = R.shipCargoCap(sh), n0 = Math.min(sh.ports, sh.guns.n || 4);
    var ty = await UI.choose('대포 종류', gunList(c, [sh.guns.type]).map(function (g) {
      var lock = gunLock(c, g), ok = !lock, mine = g.id === sh.guns.type;
      return { label: gunLabel(g, mine),
        right: (ok || mine ? '1문 ' + gp(g) + '닢 · 사정 ' + g.range + ' · 위력 ' + g.dmg + ' · 무게 ' + g.load : lock) + ' · <span title="' + n0 + '문을 달 때의 적재량">적재 ' + U.num(capIf(sh, { guns: { type: g.id, n: n0 } })) + '통</span>',
        value: g.id, desc: gunDesc(g) + (!ok && mine ? ' — 이 조선소에서는 줄이거나 떼어낼 수만 있다' : '') + ' · ' + n0 + '문이면 ' + capArrow(cap0, capIf(sh, { guns: { type: g.id, n: n0 } }), true),
        icon: 'cannon', thumb: navalArt('gun', g.id), cls: 'yard-naval-choice', disabled: !ok && !mine };
    }), { width: 760, text: sh.name + '호 — ' + capHp(sh) + '<br>같은 종류로 수를 바꾸거나 다른 종류로 바꿔 달 수 있습니다. 떼어낸 대포는 반값에 사들입니다. 대포가 무거울수록 짐칸이 줄어듭니다 (오른쪽 「적재」는 ' + n0 + '문을 달 때).' +
      (more.length ? ' 이 조선소의 조선 기술은 <b>' + tech + '등급</b> — 「기술 투자」로 올리면 ' + more.map(function (g) { return g.name; }).join('·') + U.jx(more[more.length - 1].name, '을/를') + ' 부어 달 수 있습니다.' : '') });
    if (!ty) return;
    var g = G.CANNON[ty], old = G.CANNON[sh.guns.type];
    var refund = function (n) { return old ? Math.floor(gp(old, true) * 0.5 * n) : 0; };
    var n = await UI.number({ title: g.name + ' 탑재 수', text: gunPreview(g), min: 0, max: Y.gunOk(c, g) ? sh.ports : sh.guns.n, value: ty === sh.guns.type ? sh.guns.n : Math.min(sh.ports, sh.guns.n || 4), unit: '문',
      info: function (k) {
        var cost = ty === sh.guns.type ? Math.max(0, k - sh.guns.n) * gp(g) - (k < sh.guns.n ? refund(sh.guns.n - k) : 0) : k * gp(g) - refund(sh.guns.n);
        return (cost >= 0 ? '비용 ' + U.num(cost) : '환급 ' + U.num(-cost)) + '닢 · ' + capArrow(R.shipCargoCap(sh), capIf(sh, { guns: { type: ty, n: k } })) + ' · ' + hpArrow(sh);
      } });
    if (n == null) return;
    var cost = ty === sh.guns.type ? Math.max(0, n - sh.guns.n) * gp(g) - (n < sh.guns.n ? refund(sh.guns.n - n) : 0) : n * gp(g) - refund(sh.guns.n);
    if (cost > s.player.gold) { await C.say(keeper(), '돈이 모자라는군.'); return; }
    var capAfter = Math.floor(sh.cap - n * g.load);
    var usedNow = R.used(), capNow = R.fleetCap();
    if (S().fleet.ships.indexOf(sh) >= 0 && usedNow > capNow - R.shipCargoCap(sh) + Math.max(0, capAfter)) { await C.mate('제독, 짐이 너무 많아서 대포를 더 실을 수 없습니다.'); return; }
    s.player.gold -= cost; loadGuns(sh, ty, n);
    UI.toast(sh.name + '호에 ' + g.name + ' ' + n + '문을 탑재했다.', 'cannon');
  }
  /** 이 조선소에서 달 수 있는 돛: 동아시아 조선소는 대나무 살 돛도 단다 */
  function sailKinds(c) { var y = SH().cityYards(c); return y.indexOf('ea') >= 0 || y.indexOf('sa') >= 0 ? ['sq', 'lat', 'bat'] : ['sq', 'lat']; }
  async function refitSails(c, sh) {
    if(sh.type==='geobukseon'){await C.say(keeper(),'거북선은 덮개와 돛 접기 구조 때문에 선종 고유 범장을 유지하네. 색과 문양은 바꿀 수 있지.');return;}
    var s = S(), price = G.SailDesign.legacyCost(c, sh), kinds = sailKinds(c);
    for (;;) {
      var opts = sh.sails.map(function (k, i) { var nx = kinds[(kinds.indexOf(k) + 1) % kinds.length] || 'sq'; return { label: (i + 1) + '번 돛대', right: G.SAIL_NAME[k] + ' → ' + G.SAIL_NAME[nx], value: i, icon: 'sail' }; });
      var i = await UI.choose('돛 바꾸기 (1개 ' + price + '닢)', opts, { width: 620, text: sh.name + '호 — ' + capHp(sh) + ' <small class="muted">(돛을 바꿔도 그대로)</small><br>사각돛은 순풍에서 빠르고, 삼각돛은 옆바람과 맞바람에 강합니다.' + (kinds.length > 2 ? ' 대나무 살 돛은 그 사이 — 어느 바람에나 무난하고 폭풍에 빨리 줄일 수 있습니다.' : '') });
      if (i == null) return;
      if (s.player.gold < price) { await C.say(keeper(), '돈이 모자라는군.'); return; }
      var cur = kinds.indexOf(sh.sails[i]);
      s.player.gold -= price; delete sh.sailShape; sh.sails[i] = kinds[(cur + 1) % kinds.length] || 'sq';
      UI.toast((i + 1) + '번 돛대를 ' + G.SAIL_NAME[sh.sails[i]] + U.jx(G.SAIL_NAME[sh.sails[i]], '으로/로') + ' 바꾸었다.', 'sail');
    }
  }
  /** 삭구 개량 단계 이름 */
  function rigTiers() { return (G.BALANCE && G.BALANCE.rigging) || []; }
  function rigLabel(sh) { var n = sh.rig || 0, T = rigTiers(); return n ? n + '단 · ' + T[n - 1].name : '안 함'; }
  /** 맞바람 속력 비교 글: 지금 → 개량 뒤 (돛·삭구가 같은 배 종류 기준) */
  function upTxt(sh, lvl) {
    var t = G.SHIP[sh.type], sails = sh.sails, tk = R.tackK ? R.tackK() : 0.92, up = 0;
    for (var th = 25; th <= 75; th += 10) { var rad = th * Math.PI / 180, rel = Math.PI - rad; up = Math.max(up, t.spd * (1 + (sh.spdMod || 0)) * R.sailThrust(sails, rel) * R.rigK(sails, lvl, rel) * Math.cos(rad) * tk); }
    return (up * 0.846 * R.flagSpeedK(sh)).toFixed(2);
  }
  /** 삭구 개량 (G.BALANCE.rigging): 한 단씩 차례로 — 앞삼각돛 → 돛 재단·밧줄 → 용골 */
  async function refitRig(c, sh) {
    var s = S(), t = G.SHIP[sh.type], T = rigTiers(), tech = SH().tech(c);
    for (;;) {
      var n = sh.rig || 0;
      var opts = T.map(function (r, i) {
        var price = rigPrice(sh, i, c), done = i < n, next = i === n, lock = next && tech < r.lv;
        var before = next && r.cap ? R.shipCargoCap(sh) : null;
        var after = next && r.cap ? capIf(sh, { cap: Math.round(sh.cap * (1 + r.cap)) }) : null;
        var capTxt = r.cap ? ' · 적재 ' + (next ? U.num(before) + '→' + U.num(after) + '통' : (r.cap > 0 ? '+' : '') + Math.round(r.cap * 100) + '%') : '';
        return { label: (i + 1) + '단 · ' + r.name, right: (done ? '해 둠' : next ? (lock ? '조선 기술 ' + r.lv + '등급 필요' : '금화 ' + U.num(price) + '닢') : '앞 단계를 먼저') + capTxt,
          value: i, icon: done ? 'check' : 'gear', disabled: !next || lock,
          desc: r.desc + (r.cap ? ' (적재량 ' + Math.round(r.cap * 100) + '%' + (next ? ' — ' + capArrow(before, after, true) : '') + ')' : '') + (next ? ' — 맞바람 속력 ' + upTxt(sh, n) + ' → ' + upTxt(sh, n + 1) + '°/일 (무역풍 세기)' : '') };
      });
      var i = await UI.choose(sh.name + '호 삭구 개량', opts, { width: 720,
        text: sh.name + '호 — ' + capHp(sh) + '<br>바람을 거슬러 오르는 힘을 키웁니다. 사각돛이 많은 배일수록 효과가 크고(삼각돛·살돛뿐인 배는 절반), 순풍 속력은 그대로입니다. 이 조선소의 조선 기술은 ' + tech + '등급입니다. 소지금 ' + U.num(s.player.gold) + '닢.' });
      if (i == null) return;
      var r = T[i], price = rigPrice(sh, i, c);
      if (i !== (sh.rig || 0)) return;
      if (s.player.gold < price) { await C.say(keeper(), '금화 ' + U.num(price) + '닢 필요하네. 돈이 모자라는군.'); return; }
      if (r.cap) {
        var capAfter = Math.round(sh.cap * (1 + r.cap));
        if (S().fleet.ships.indexOf(sh) >= 0 && R.used() > R.fleetCap() - R.shipCargoCap(sh) + Math.max(0, capAfter - R.gunLoad(sh))) { await C.mate('제독, 짐이 너무 많아 용골에 바닥짐을 더 실을 수 없습니다. 짐을 조금 내린 뒤에 하십시오.'); return; }
        sh.cap = capAfter;
      }
      s.player.gold -= price; sh.rig = i + 1; sh.rigPaid = (sh.rigPaid || 0) + price;
      UI.toast(sh.name + '호: ' + r.name + ' — 삭구 ' + sh.rig + '단', 'gear');
      await C.say(keeper(), U.pick(['다 됐네. 이제 바람을 안고도 제법 버틸 걸세.', '단단히 손봤네. 맞바람에서 차이를 느낄 게야.', '좋은 배가 더 좋아졌군. 바람이 앞에서 불어도 겁낼 것 없네.']));
    }
  }
  /** 선체 다시 짓기: 다른 목재로 판자를 갈아 내구력을 바꾼다 */
  async function refitWood(c, sh) {
    var s = S(), t = G.SHIP[sh.type];
    if (SH().cityYards(c).indexOf(t.cult) < 0) { await C.say(keeper(), t.name + U.jx(t.name, '은/는') + ' 우리가 다뤄 본 적 없는 배일세. 선체를 뜯어 다시 짓는 건 그 배를 짓는 고장에 가서 하게.'); return; }
    var opts = SH().woodOptions(c, sh.type).filter(function (o) { return o.id !== sh.wood; });
    if (!opts.length) { await C.say(keeper(), '지금 쓰는 목재 말고는 들일 나무가 없네. ' + SH().woodHint(c)); return; }
    var cost = function (o) { return Math.round(t.price * 0.4 * o.k * R.priceLevel(c, 'ship') * Y.hagK(c) / 10) * 10; };
    var v = await UI.choose(sh.name + '호 선체 다시 짓기', opts.map(function (o, i) {
      var w = G.TIMBER[o.id], hp = Math.round(t.hp * w.hp);
      return { label: w.name, right: '금화 ' + U.num(cost(o)) + '닢 · ' + hpArrow(sh, hp), value: i, icon: o.how === 'cargo' ? 'sack' : 'hammer', desc: SH().woodLine(w) + (o.how === 'cargo' ? ' · 싣고 온 목재 ' + o.need + '통' : '') + ' — ' + w.desc };
    }), { width: 720, text: sh.name + '호 — ' + capHp(sh) + ' <small class="muted">(적재량은 목재와 상관없이 그대로)</small><br>판자를 모두 갈아 다시 짓습니다. 배값의 40% 정도가 듭니다. 지금 손상은 비율대로 남습니다.' });
    if (v == null) return;
    var o = opts[v], w = G.TIMBER[o.id], price = cost(o);
    if (s.player.gold < price) { await C.say(keeper(), '금화 ' + U.num(price) + '닢 필요하네. 돈이 모자라는군.'); return; }
    s.player.gold -= price;
    if (o.how === 'cargo') SH().useCargoWood(o.id, o.need);
    var old = SH().wood(sh), ratio = sh.hp / sh.maxHp;
    sh.spdMod = (sh.spdMod || 0) - (old ? old.spd : 0) + w.spd;
    sh.maxHp = Math.max(1, Math.round(t.hp * w.hp)); sh.hp = Math.max(1, Math.round(sh.maxHp * ratio)); sh.wood = o.id;
    UI.toast(sh.name + '호를 ' + w.name + U.jx(w.name, '으로/로') + ' 다시 지었다. (내구력 ' + sh.maxHp + ')', 'hammer');
  }
  // ---------------------------------------------------------------- 기함이 아닌 배의 선실 → 창고 (2026-11-05 피드백 — 대항해시대4처럼)
  // 한 칸마다 값 G.CABIN.store.cost, 공사 날 store.days × storeOther.daysK. 창고를 빈 선실로 되돌리는 것은 값이 들지 않는다.
  // 기함은 「선실 개조」 화면에서 방마다 고친다 (창고는 4칸까지 센다). 이 배가 나중에 기함이 되면 창고 칸은 그대로 창고다.
  function storeK() { var b = (G.BALANCE.cabins || {}), o = b.storeOther || {}, c0 = G.CABIN.store || {}; return { per: o.per != null ? o.per : 0.03, cost: Math.round((c0.cost || 1200) * Y.hagK() / 10) * 10, days: (c0.days || 2) * (o.daysK != null ? o.daysK : 0.5) }; }
  function storeDays(n) { return n > 0 ? Math.max(1, Math.ceil(n * storeK().days)) : 0; }
  /** 창고를 to칸으로 맞추면: 값·날·짐칸 변화·쫓겨날 부하 수 */
  function storePlan(sh, to) {
    var CBx = G.Cabins, cur = CBx.storeCount(sh), add = Math.max(0, to - cur), k = storeK();
    var dCap = CBx.otherStoreBonus(sh, to) - CBx.otherStoreBonus(sh, cur);
    var lodgers = G.CrewAuto ? G.CrewAuto.crewOf(sh).cabin.length : 0, berths = CBx.slots(sh) - to;
    return { cur: cur, to: to, add: add, cost: add * k.cost, days: storeDays(add), dCap: dCap, out: Math.max(0, lodgers - berths) };
  }
  function storeApply(list) {
    var s = S(), days = 0;
    list.forEach(function (x) { G.Cabins.setStore(x.sh, x.p.to); s.player.gold -= x.p.cost; days = Math.max(days, x.p.days); });
    if (R.tidyCaptains) R.tidyCaptains();
    if (G.CrewAuto && G.CrewAuto.refresh) G.CrewAuto.refresh();
    G.Game.refreshHud && G.Game.refreshHud();
    return days;
  }
  async function refitStore(c, sh) {
    var s = S(), CBx = G.Cabins, N = CBx.slots(sh), cur = CBx.storeCount(sh), k = storeK();
    if (sh === s.fleet.ships[0]) return;
    var n = await UI.number({ title: sh.name + '호 — 선실을 창고로 (한 칸 ' + U.num(k.cost) + '닢)', min: 0, max: N, value: N, unit: '칸',
      text: G.SHIP[sh.type].name + '의 선실 ' + N + '칸 가운데 몇 칸을 창고로 쓸지 정하십시오. 지금 창고 ' + cur + '칸.<br><small class="muted">창고 한 칸마다 짐칸이 적재량(' + U.num(G.SHIP[sh.type].cap) + '통)의 ' + Math.round(k.per * 100) + '%씩 늡니다. 무게 한도는 그대로입니다. 창고로 고친 칸에는 부하가 머물지 않고, 창고를 빈 선실로 되돌리는 데는 돈이 들지 않습니다.</small>',
      info: function (v) { var p = storePlan(sh, v); return capArrow(R.shipCargoCap(sh), R.shipCargoCap(sh) + p.dCap) + ' · ' + (p.cost ? '금화 ' + U.num(p.cost) + '닢 · 공사 ' + p.days + '일' : '비용 없음') + (p.out ? ' · <span class="warn-text">이 배 선실의 부하 ' + p.out + '명은 대기로</span>' : ''); } });
    if (n == null || n === cur) return;
    var p = storePlan(sh, n);
    if (s.player.gold < p.cost) { await C.say(keeper(), '돈이 모자라는군.'); return; }
    if (p.dCap < 0 && R.used() > R.fleetCap() + p.dCap) { await C.say(keeper(), '짐이 꽉 차 있어 창고를 뜯어낼 수 없네. 짐을 ' + U.num(Math.ceil(R.used() - R.fleetCap() - p.dCap)) + '통 덜어 내고 오게.'); return; }
    if (p.cost && !(await UI.confirm(sh.name + '호의 선실 ' + p.add + '칸을 창고로 고치겠습니까? (금화 ' + U.num(p.cost) + '닢 · 공사 ' + p.days + '일 · 짐칸 +' + U.num(p.dCap) + '통)', '고친다', '그만둔다'))) return;
    var days = storeApply([{ sh: sh, p: p }]);
    if (days) await UI.fade(function () { return G.Game.passDays(days, true); });
    UI.toast(sh.name + '호 — 창고 ' + n + '/' + N + '칸 · 짐칸 ' + (p.dCap >= 0 ? '+' : '') + U.num(p.dCap) + '통', 'chest', 4200);
    if (p.add) await C.say(keeper(), U.pick(['칸막이를 걷어 내고 선반을 짰네. 이제 그 배는 통째로 짐배일세.', '선실 자리에 고정 끈과 선반을 달았네. 짐이 꽤 더 들어갈 걸세.']));
  }
  async function batchStore(c, ships) {
    var s = S(), list = ships.filter(function (sh) { return sh !== s.fleet.ships[0]; });
    var lines = ships.map(function (sh) {
      if (sh === s.fleet.ships[0]) return { sh: sh, cost: 0, skip: true, text: '기함은 「선실 개조」에서 방마다 고친다' };
      var p = storePlan(sh, G.Cabins.slots(sh));
      return { sh: sh, p: p, cost: p.cost, skip: !p.add, text: p.add ? '선실 ' + p.add + '칸 → 창고 (창고 ' + p.to + '칸) · 짐칸 +' + U.num(p.dCap) + '통 · ' + p.days + '일' + (p.out ? ' · 부하 ' + p.out + '명 대기로' : '') : '이미 모든 선실이 창고' };
    });
    var todo = lines.filter(function (l) { return !l.skip; });
    if (!todo.length) { await C.say(keeper(), list.length ? '고른 배들은 선실이 이미 모두 창고일세.' : '기함의 선실은 「선실 개조」에서 방마다 고치게.'); return; }
    var pc = planConfirm('선실 → 창고 — 기함이 아닌 배의 선실을 모두 창고로', lines);
    if (s.player.gold < pc.tot) { await C.say(keeper(), '돈이 모자라는군. 모두 금화 ' + U.num(pc.tot) + '닢이 드네.'); return; }
    if (!(await pc.ask())) return;
    var days = storeApply(todo);
    if (days) await UI.fade(function () { return G.Game.passDays(days, true); });
    await batchDone('선실 → 창고', todo.map(function (l) { return l.sh; }), []);
  }
  async function refitPorts(c, sh) {
    var s = S(), t = G.SHIP[sh.type], price = portPrice(c);
    var n = await UI.number({ title: '포문 증설 (1문 ' + price + '닢)', text: sh.name + '호 — ' + capHp(sh) + '<br><small class="muted">포문만 뚫으면 적재량은 그대로 — 대포를 달면 그 무게만큼 줄어든다</small>', min: 1, max: t.ports - sh.ports, value: Math.min(2, t.ports - sh.ports), unit: '문', info: function (k) { return '비용 ' + U.num(k * price) + '닢 · 포문 ' + sh.ports + ' → ' + (sh.ports + k) + '문'; } });
    if (!n) return;
    if (s.player.gold < n * price) { await C.say(keeper(), '돈이 모자라는군.'); return; }
    s.player.gold -= n * price; sh.ports += n; UI.toast('포문을 ' + n + '문 늘렸다.', 'plus');
  }
  async function refitFig(c, sh) {
    if (sh.loan) return;
    var s = S();
    // 조선 기술 등급(기술 투자로 오른다)이 선수상의 lv 이상이면 깎아 준다 — 대포와 같다 (2026-10-29). 그 위 등급은 잠긴 채 보인다
    var shop = G.FIGUREHEADS.filter(function (f) { return !f.rare && !f.relic; });
    var sold = shop.filter(function (f) { return Y.figOk(c, f); });
    var later = shop.filter(function (f) { return !Y.figOk(c, f); });
    sold.sort(function (a, b) { return (b.lv || 1) - (a.lv || 1) || a.price - b.price; });   // 기술 투자로 늘어난 선수상을 위에
    later.sort(function (a, b) { return (a.lv || 1) - (b.lv || 1) || a.price - b.price; });
    var FX = G.FigFx, mounted = sh.fig, current = G.FIGUREHEAD[mounted];
    if (FX.bound(sh)) {
      await C.say(keeper(), current.name + U.jx(current.name, '은/는') + ' 이 배에 영구 귀속되어 떼거나 교체할 수 없네.'); return;
    }
    var mine = s.player.items.map(function (it) {
      var def = G.ITEM[it.id], fig = def && def.kind === 'fig' && G.FIGUREHEAD[def.figureId || it.id];
      return { it: it, fig: fig };
    }).filter(function (x) { return x.fig; });
    if (!sold.length && !mine.length && !current) { await C.say(keeper(), '지금은 선수상이 하나도 없네.'); return; }
    var opts = [];
    function option(f, value, kind, cost, label) {
      opts.push({ f: f, value: value, kind: kind, cost: cost, label: label || f.name, bind: FX.willBind(sh, f) });
    }
    if (current) option(current, '_off', '장착 중', 0, current.name + ' · 선수상 떼어내기');
    mine.forEach(function (x, k) {
      option(x.fig, 'my' + k, '보유 ' + R.itemQty(x.it) + '개', mountFee(c), x.fig.name + (R.isProof(x.it) ? ' · 발견 증거' : ''));
    });
    sold.forEach(function (f) { option(f, f.id, '새로 제작', figPrice(c, f)); });
    later.forEach(function (f) { option(f, '_lock', '기술 ' + f.lv + '등급 필요', figPrice(c, f)); });
    var pick = await Y.figureChoice(c, sh, opts);
    if (!pick || pick.value === '_lock' || s !== S() || sh.fig !== mounted || sh.loan || FX.bound(sh)) return;
    var v = pick.value;
    if (v === '_off') { FX.salvage(sh); return; }
    if (String(v).indexOf('my') === 0) {
      var x = mine[+String(v).slice(2)], rf = x.fig;
      var fee = mountFee(c);
      if (s.player.gold < fee) { await C.say(keeper(), '다는 품삯 ' + U.num(fee) + '닢은 받아야겠네.'); return; }
      if (R.isProof(x.it) && !(await UI.confirm(rf.name + U.jx(rf.name, '은/는') + ' 아직 보고·발표하지 않은 「' + G.DISC[x.it.disc].name + '」 발견의 증거입니다. 배에 달면 증거로 내보일 수 없습니다. 그래도 달겠습니까?', '단다', '그만둔다'))) return;
      if (FX.willBind(sh, rf) && !(await UI.confirm(rf.name + U.jx(rf.name, '을/를') + ' 달면 이 배에 영구 귀속됩니다. 떼거나 바꿀 수 없으며, 배를 팔거나 파기하면 함께 사라집니다. 달겠습니까?', '귀속하여 단다', '그만둔다'))) return;
      if (s !== S() || sh.fig !== mounted || sh.loan || FX.bound(sh) || fee !== pick.cost || fee !== mountFee(c) ||
          s.player.gold < fee || !R.removeItemObject(x.it)) return;
      if (sh.fig) FX.salvage(sh);
      s.player.gold -= fee; sh.fig = rf.id;
      if (FX.willBind(sh, rf)) sh.boundFigure = rf.id;
      UI.toast(sh.name + '호에 ' + rf.name + U.jx(rf.name, '을/를') + ' 달았다.', 'feather', 4200);
      return;
    }
    var f = G.FIGUREHEAD[v], fp = figPrice(c, f);
    if (!Y.figOk(c, f) || fp !== pick.cost) return;
    if (s.player.gold < fp) { await C.say(keeper(), '돈이 모자라는군.'); return; }
    if (sh.fig) FX.salvage(sh);
    s.player.gold -= fp; sh.fig = v; UI.toast(sh.name + '호에 ' + f.name + U.j(f.name, '을/를').slice(f.name.length) + ' 달았다. ' + (FX ? FX.short(f) : f.desc), 'feather');
  }
  // ---------------------------------------------------------------- 값 깎기 (2026-12-17 사용자 요청)
  /* 교역소 값 깎기와 같은 성공률(T.haggleOdds — 회계·경리·말·지력·매력·귀족의 권한)과 흥정 횟수(회계 단계 · 거절당할수록 목수가 굳어진다)를 쓴다.
     배는 값이 커서 몇 %만 빠져도 금화 수천 닢이므로 깎는 폭은 교역소의 G.BALANCE.yardHaggle.k배, 상한 cap.
     성공하면 이번 입항 동안 이 조선소의 배값·같은 배 짓기·개조비(돛·대포·삭구·포문·선체·창고·선수상)·수리비가 그만큼 싸다.
     배를 팔 때 값, 떼어낸 대포를 사들이는 값, 기술 투자는 그대로다. 기록: s.yardHag = {city, day, pv, n, ok, disc, done} (옛 저장에는 없다 — 없으면 흥정 전) */
  function YH() { var b = (G.BALANCE && G.BALANCE.yardHaggle) || {}; return { k: b.k == null ? 0.6 : b.k, cap: b.cap == null ? 0.15 : b.cap }; }
  function here() { var s = S(); return s && s.loc && s.loc.city != null ? G.CITY_DATA[s.loc.city] : null; }
  function hagRec(c) { var s = S(), h = s && s.yardHag; return c && h && h.city === c.id && R.sameStay(h.day, h.pv) ? h : null; }
  function hagMax() { var T = C.B.trade; return T && T.hagMax ? T.hagMax() : 1; }
  /** 이 조선소의 값 배수 — 값 깎기에 성공한 입항이면 1 − 깎은 몫, 아니면 1 */
  Y.hagK = function (c) { if (!c || typeof c !== 'object') c = here(); var h = hagRec(c); return h && h.ok ? 1 - h.disc : 1; };
  function hagTag(c) { var h = hagRec(c); return h && h.ok ? ' · <span class="tag good-text">값 깎기 −' + Math.round(h.disc * 100) + '%</span>' : ''; }
  function kPrice(c, v, round) { var k = Y.hagK(c); return k === 1 ? v : round ? Math.round(v * k / round) * round : Math.round(v * k); }
  function portPrice(c) { return kPrice(c, 250); }          // 포문 1문
  function mountFee(c) { return kPrice(c, 150); }           // 가진 선수상을 다는 품삯
  function figPrice(c, f) { return kPrice(c, f.price, 10); }
  Y.haggle = async function (c) {
    var s = S(), T = C.B.trade, k = keeper(), h = hagRec(c), used = h ? h.n || 0 : 0, max = hagMax();
    function keep(o) { s.yardHag = Object.assign({ city: c.id, day: s.day, pv: R.stayNo(), n: used }, o); }
    if (h && h.done) { await C.say(k, h.ok ? '이미 넉넉히 빼 주지 않았나. 더 깎으면 목수들 품삯이 안 나오네.' : '값은 아까 말한 그대로일세.'); return; }
    if (used >= max) { keep({ ok: false, done: true }); await C.say(k, '오늘은 흥정할 만큼 하지 않았나. 값은 그대로일세.'); return; }
    if (!T || !T.haggleOdds) return;
    if (C.langLv(c) === 0) { used++; keep({ ok: false, done: true }); await C.mate('말이 통하지 않는 것만은 어쩔 수가 없군요.'); return; }
    var o = T.haggleOdds(c), pu = o.pu;
    if (pu) await UI.say(U.pick(['목재 시세와 품삯을 따져 보니 이 값엔 웃돈이 붙었소. 거품은 빼시오.', '앞으로 수리와 개조도 다 여기 맡기겠소. 그러니 셈을 다시 하시오.', '현금으로 한꺼번에 치르겠소. 장부대로라면 이보다 한참 싸야 하오.']), G.Scenes.mateSpeaker('purser'));
    else await C.me(U.pick(['목수 양반, 값을 조금만 덜어 주게. 배는 앞으로도 여기서 짓겠네.', '나무값에 품삯을 너무 얹은 것 아닌가. 이 고장 시세는 나도 아네.', '한두 척으로 끝낼 사이가 아니지 않나. 값을 좀 보아 주게.']));
    var K = (G.BALANCE && G.BALANCE.acct) || {};
    var ok = U.chance(o.p * Math.pow(K.retryK == null ? 0.7 : K.retryK, used));
    used++;
    if (!ok && used < max) {
      keep({});
      await C.say(k, U.pick(['허, 그 값으론 용골도 못 깎네.', '목수 스무 명 품삯이 걸린 일일세. 어림없지.', '나무값이 얼마나 올랐는지 모르는 소리군.']));
      UI.toast('흥정이 거절당했다 — 오늘 ' + (max - used) + '번 더 흥정할 수 있다 (회계 ' + (G.Acct ? G.Acct.lv() : 0) + (pu ? ' · 경리 +1' : '') + '). 거절당할수록 목수가 굳어진다.', 'scales', 4600);
      return;
    }
    if (!ok) {
      keep({ ok: false, done: true });
      await C.say(k, U.pick(['값을 깎으려거든 다른 조선소에 가 보게. 이 값도 빠듯하네.', '싫으면 그만두게. 배는 아무 데서나 짓는 게 아닐세.']));
      return;
    }
    var Q = YH(), top = Q.cap + ((o.noble ? o.noble.disc : 0) + o.stat.d) * Q.k;
    var disc = Math.max(0.01, Math.min(top, (o.disc + 0.01 * (used - 1) + U.rf(0, 0.04)) * Q.k));   // 끈질기게 흥정해 얻으면 조금 더 깎인다 (교역소와 같다)
    disc = Math.round(disc * 1000) / 1000;
    keep({ ok: true, disc: disc, done: true });
    if (G.Growth) G.Growth.haggle();
    await C.say(k, o.noble && !pu ? o.noble.adr + '께서 맡기시는 배라면 품삯을 덜어 드려야지요.' : U.pick(pu ? ['장부까지 들이밀다니… 알았네, 그 값에 해 주지.', '자네 경리는 나무 옹이까지 세는 사람이군. 좋아, 빼 주지.'] : ['허허, 자네한테는 못 당하겠군. 이번 일은 품삯을 좀 덜 받지.', '좋아, 단골 삼아 빼 주지. 대신 배는 아끼게나.']));
    UI.toast('조선소 값 깎기 성공' + (pu ? '(경리 ' + pu.name + ')' : '') + (o.noble ? '(귀족의 권한 — ' + o.noble.title.ko + ')' : '') + '! 이번 입항 동안 배값·개조비·수리비 −' + Math.round(disc * 100) + '%' + (T.statNote ? T.statNote(o.stat) : ''), 'scales', 4800);
  };

  // ---------------------------------------------------------------- 같은 배 짓기 (2026-12-17 사용자 요청 · 카페 제안 #263)
  /* 이 조선소에서 지은 내 배와 똑같은 배를 개조까지 한꺼번에 주문한다.
     · 값 = 배값 + 개조를 하나씩 할 때와 같은 값(값 깎기 포함). 공사 날 = 날이 드는 개조(선실 → 창고)의 날. 여러 척은 함께 지으므로 날은 한 척과 같다.
     · 지은 곳: 「구입」으로 산 배에 sh.built(도시 번호)를 적는다. 옛 저장의 배는 일지 「○○에서 … 지은 (선종) (이름)호를 샀다.」로 찾아 적는다.
       이름을 바꿨거나 일지에서 밀려난 옛 배, 나포·선물로 얻은 배는 지은 곳을 모르므로 고를 수 없다.
     · 옮기는 것: 목재·포문·대포와 주력 포탄·돛(모양·문양·색·돛대별 돛)·삭구·선실 창고·선수상. 이 조선소에서 지금 할 수 없는 것은 까닭을 적고 뺀다.
     · 선수상은 이 조선소에서 깎는 것(조선 기술 등급 안)만 새로 깎아 단다. 유물·전설처럼 소지품으로만 얻는 선수상은 달지 않는다.
     · 기함의 선실 배치(방 갈래)는 옮기지 않는다 — 새 배는 종선으로 들어가고 창고 칸 수만 따른다. 선명은 새로 정한다. */
  function builtAt(sh) {
    if (!sh) return null;
    if (sh.built != null) return sh.built;
    var t = G.SHIP[sh.type], log = (S() && S().log) || [];
    if (!t || !sh.name) return null;
    var tail = ' 지은 ' + t.name + ' ' + sh.name + '호를 샀다.';
    for (var i = log.length - 1; i >= 0; i--) {
      var x = log[i] && log[i].t;
      if (typeof x !== 'string' || x.length <= tail.length || x.slice(-tail.length) !== tail) continue;
      var at = x.indexOf('에서 '); if (at <= 0) continue;
      var nm = x.slice(0, at);
      for (var j = 0; j < G.CITY_DATA.length; j++) { var cd = G.CITY_DATA[j]; if (cd && cd.name === nm) { sh.built = cd.id; return cd.id; } }
    }
    return null;
  }
  Y.builtAt = builtAt;
  /** 내 배 전부 — 함대와 모든 항구의 도크 (빌린 배 빼고) */
  function ownedShips() {
    var s = S(), out = s.fleet.ships.slice(), m = s.moored || {};
    Object.keys(m).forEach(function (k) { (m[k] || []).forEach(function (sh) { if (out.indexOf(sh) < 0) out.push(sh); }); });
    return out.filter(function (sh) { return sh && !sh.loan && G.SHIP[sh.type]; });
  }
  function copySources(c) { return c ? ownedShips().filter(function (sh) { return builtAt(sh) === c.id; }) : []; }
  Y.copySources = copySources;
  /** 똑같이 지을 계획: {proto: 새 배(개조를 마친 모습), lines: [{name, text, cost}], notes: [뺀 것의 까닭], each: 한 척 값, days, wood, base, lock} */
  function copyPlan(c, sh) {
    var s = S(), t = G.SHIP[sh.type], tech = SH().tech(c), P = { sh: sh, lines: [], notes: [], each: 0, days: 0 };
    function line(name, text, cost) { P.lines.push({ name: name, text: text, cost: cost }); P.each += cost; }
    if (Y.types(c).indexOf(sh.type) < 0) { P.lock = '이 조선소에서는 지금 ' + t.name + U.jx(t.name, '을/를') + ' 짓지 않습니다'; return P; }
    var lk = Y.locked(c, sh.type); if (lk) { P.lock = lk; return P; }
    // 목재 — 같은 목재를 들일 수 있으면 그것으로 (싣고 온 목재보다 사들이는 목재를 먼저)
    var opts = SH().woodOptions(c, sh.type), o = null;
    if (sh.wood) o = opts.filter(function (x) { return x.id === sh.wood && x.how !== 'cargo'; })[0] || opts.filter(function (x) { return x.id === sh.wood; })[0] || null;
    if (!o) {
      o = opts[0];
      var lw = G.TIMBER[o.id].name, old = sh.wood && G.TIMBER[sh.wood];
      P.notes.push(old ? old.name + U.jx(old.name, '을/를') + ' 이 조선소에서 구할 수 없어 ' + lw + U.jx(lw, '으로/로') + ' 짓습니다 (내구력이 달라질 수 있습니다).' : '목재 기록이 없어 이 고장 ' + lw + U.jx(lw, '으로/로') + ' 짓습니다.');
    }
    var w = G.TIMBER[o.id], ns = R.newShip(sh.type, sh.name, o.id);
    P.wood = o; P.base = Y.priceOf(c, sh.type, o); P.proto = ns;
    line('선체', t.name + ' · ' + w.name + (o.how === 'cargo' ? ' (싣고 온 목재 ' + o.need + '통)' : '') + ' · 내구력 ' + ns.maxHp +
      (t.special ? ' · ' + Y.specialPriceNote(t.id) : ''), P.base);
    // 포문
    var ports = Math.min(t.ports, sh.ports);
    if (ports > ns.ports) line('포문 증설', '포문 ' + ns.ports + ' → ' + ports + '문', (ports - ns.ports) * portPrice(c));
    ns.ports = ports;
    // 대포와 주력 포탄
    var g = G.CANNON[sh.guns.type], gn = Math.min(ns.ports, sh.guns.n || 0), g0 = G.CANNON[ns.guns.type];
    if (ns.guns.n > ns.ports) ns.guns.n = ns.ports;
    if (g && (g.id !== ns.guns.type || gn !== ns.guns.n)) {
      var gl = gunLock(c, g);
      if (gl && (g.id !== ns.guns.type || gn > ns.guns.n)) P.notes.push(g.name + U.jx(g.name, '은/는') + ' 이 조선소에서 달 수 없어(' + gl + ') ' + g0.name + ' ' + ns.guns.n + '문으로 짓습니다.');
      else { var gc = gunCost(ns, g.id, gn); line('대포', g0.name + ' ' + ns.guns.n + '문 → ' + g.name + ' ' + gn + '/' + ns.ports + '문' + (gc < 0 ? ' (떼어낸 대포는 반값에 사들임)' : ''), gc); loadGuns(ns, g.id, gn); }
    }
    if (sh.guns.ammo && G.NAVAL_AMMO[sh.guns.ammo]) ns.guns.ammo = sh.guns.ammo;
    // 돛 모양·문양·색 (돛 작업실과 같은 값)
    var D = G.SailDesign;
    if (D) {
      var want = { sailShape: sh.sailShape || 'native', sailDesign: sh.sailDesign || 'plain', sailInk: sh.sailInk || null, sailColor: sh.sailColor || null };
      var q = D.quote(c, ns, want);
      if (q.blocked) P.notes.push(q.blocked);
      else if (q.total) {
        var p = q.next;
        [['sailShape', p.shape === 'native' ? null : p.shape], ['sailDesign', p.design === 'plain' ? null : p.design], ['sailInk', p.ink], ['sailColor', p.color]].forEach(function (a) { if (a[1]) ns[a[0]] = a[1]; else delete ns[a[0]]; });
        var form = D.shape(p.shape); if (form.kind) ns.sails = ns.sails.map(function () { return form.kind; });
        line('돛 모양·문양', [p.shape !== 'native' ? '모양 ' + D.shape(p.shape).name : '', p.design !== 'plain' ? '문양 ' + D.design(p.design).name : '', p.color ? '바탕 ' + A.sailColorName(p.color) : ''].filter(Boolean).join(' · ') || q.lines.map(function (l) { return l.name; }).join(' · '), q.total);
      }
    }
    // 돛대마다의 돛 (돛 모양을 따로 정하지 않은 배)
    if (!ns.sailShape && sh.type !== 'geobukseon') {
      var kinds = sailKinds(c), per = D ? D.legacyCost(c, ns) : 0, changed = 0, miss = [], before = sailTxt(ns);
      ns.sails = ns.sails.map(function (k, i) {
        var x = sh.sails[i]; if (!x || x === k) return k;
        if (kinds.indexOf(x) < 0) { miss.push((i + 1) + '번 돛대 ' + (G.SAIL_NAME[x] || x)); return k; }
        changed++; return x;
      });
      if (changed) line('돛', before + ' → ' + sailTxt(ns) + ' (' + changed + '개)', changed * per);
      if (miss.length) P.notes.push(miss.join('·') + U.jx(miss[miss.length - 1], '은/는') + ' 이 조선소에서 달 수 없어 원래 돛으로 둡니다.');
    }
    // 삭구 개량 — 이 조선소의 조선 기술 등급까지
    var T = rigTiers(), rg = Math.min(sh.rig || 0, T.length), rc = 0, rd = 0;
    for (var i = 0; i < rg; i++) {
      if (tech < T[i].lv) { P.notes.push('삭구 ' + (i + 1) + '단 이상은 조선 기술 ' + T[i].lv + '등급이 있어야 해서 ' + (i ? i + '단까지만 합니다.' : '삭구는 그대로 둡니다.')); break; }
      rc += rigPrice(ns, i, c); if (T[i].cap) ns.cap = Math.round(ns.cap * (1 + T[i].cap)); rd = i + 1;
    }
    if (rd) { ns.rig = rd; ns.rigPaid = rc; line('삭구 개량', rd + '단 · ' + T[rd - 1].name, rc); }
    // 선실 → 창고 (날이 드는 개조)
    var CBx = G.Cabins;
    if (CBx && CBx.setStore && CBx.storeCount) {
      var st = Math.min(CBx.storeCount(sh), CBx.slots(ns));
      if (st > 0) { CBx.setStore(ns, st); P.days = Math.max(P.days, storeDays(st)); line('선실 → 창고', st + '칸 · 짐칸 +' + U.num(CBx.otherStoreBonus(ns, st)) + '통 · 공사 ' + storeDays(st) + '일', st * storeK().cost); }
      if (sh === s.fleet.ships[0]) P.notes.push('기함의 선실 배치는 옮기지 않습니다. 새 배는 종선으로 들어가고 창고 칸 수만 따릅니다.');
    }
    // 선수상 — 이 조선소에서 깎는 것만. 소지품으로 단 선수상(유물·전설·희귀)은 달지 않는다 (2026-12-17 사용자 요청)
    var f = sh.fig && G.FIGUREHEAD[sh.fig];
    if (f) {
      var shop = !f.rare && !f.relic && !(G.FigFx && G.FigFx.willBind(ns, f));
      if (shop && Y.figOk(c, f)) { ns.fig = f.id; line('선수상', f.name, figPrice(c, f)); }
      else P.notes.push('선수상 ' + f.name + U.jx(f.name, '은/는') + (shop ? ' 조선 기술 ' + f.lv + '등급이 되어야 깎을 수 있어' : ' 조선소에서 깎지 않는 것(소지품으로 단 것)이라') + ' 달지 않습니다.');
    }
    return P;
  }
  Y._copyPlan = copyPlan;   // 시험용
  /** 지금 몇 척까지 지을 수 있나 — 함대 빈자리 + 이 항구 도크 빈자리 · 소지금 · 싣고 온 목재 */
  function copyRoom(c) { return Math.max(0, G.MAX_SHIPS - S().fleet.ships.length) + (G.Dock ? G.Dock.free(c) : 0); }
  function copyMax(c, P) {
    var cash = P.each > 0 ? Math.floor(S().player.gold / P.each) : 99;
    var wood = P.wood.how === 'cargo' ? Math.floor((SH().cargoWoods()[P.wood.id] || 0) / P.wood.need) : 99;
    var max = Math.max(0, Math.min(copyRoom(c), cash, wood));
    return G.SHIP[P.sh.type].special ? Math.min(1, max) : max;
  }
  function copySheet(P) {
    return '<table class="tbl" style="width:100%;font-size:16px">' + P.lines.map(function (l) {
      return '<tr><td style="white-space:nowrap">' + U.esc(l.name) + '</td><td>' + U.esc(l.text) + '</td><td class="num" style="white-space:nowrap">' + (l.cost < 0 ? '환급 ' + U.num(-l.cost) : U.num(l.cost)) + '닢</td></tr>';
    }).join('') + '<tr><td colspan="2"><b>한 척</b>' + (P.days ? ' · 공사 ' + P.days + '일' : ' · 바로 받음') + '</td><td class="num" style="white-space:nowrap"><b>' + U.num(P.each) + '닢</b></td></tr></table>' +
      (P.notes.length ? '<div class="muted" style="font-size:15px;margin-top:8px">' + P.notes.map(function (n) { return '· ' + U.esc(n); }).join('<br>') + '</div>' : '');
  }
  function placeNote(c, n) { var free = Math.max(0, G.MAX_SHIPS - S().fleet.ships.length); return n > free ? ' · ' + (n - free) + '척은 이 항구 도크로' : ''; }
  Y.copy = async function (c) {
    var s = S(), k = keeper();
    if (G.Strand && G.Strand.farFrom(c)) { await C.say(k, '배를 두고 먼 길을 걸어왔다면 먼저 「구입」에서 새 배를 지어 함대를 꾸리게. 같은 배를 더 짓는 건 그다음 일일세.'); return; }
    var list = copySources(c);
    if (!list.length) { await C.say(k, '우리 조선소에서 지은 자네 배가 지금은 없군. 여기서 산 배가 함대나 도크에 있어야 치수를 따서 똑같이 지어 줄 수 있네.'); return; }
    var plans = list.map(function (sh) { return copyPlan(c, sh); }), hr = hagRec(c);
    var i = await UI.choose('같은 배 짓기 — 소지금 ' + U.num(s.player.gold) + '닢', plans.map(function (P, n) {
      var what = P.lock ? '' : P.lines.slice(1).map(function (l) { return l.name; }).join(' · ');
      return { label: U.esc(P.sh.name) + '호', right: P.lock ? U.esc(P.lock) : '1척 금화 ' + U.num(P.each) + '닢' + (P.days ? ' · 공사 ' + P.days + '일' : ''), value: n, icon: 'ship', disabled: !!P.lock,
        desc: G.SHIP[P.sh.type].name + (P.lock ? '' : ' — ' + (what || '개조 없음')) + (P.notes.length ? ' · 빼는 것 ' + P.notes.length + '가지' : '') };
    }), { width: 760, text: '이 조선소에서 지은 배와 똑같은 배를 개조까지 한 번에 짓습니다. 값은 배값에 개조를 하나씩 할 때의 값을 더한 것입니다' + (hr && hr.ok ? ' (값 깎기 −' + Math.round(hr.disc * 100) + '% 적용)' : '') + '.<br><small class="muted">선수상은 이 조선소에서 깎는 것만 새로 깎아 답니다. 소지품으로 단 선수상은 달지 않습니다. 배 이름은 새로 정합니다.</small>' });
    if (i == null || !plans[i] || plans[i].lock) return;
    var P = plans[i], t = G.SHIP[P.sh.type], max = copyMax(c, P);
    if (max < 1) {
      if (copyRoom(c) < 1) await C.say(k, '함대도 가득 찼고 이 항구 도크도 ' + G.Dock.note(c) + '로 꽉 찼네. 배를 하나 팔거나 도크에서 빼고 오게나.');
      else if (P.wood.how === 'cargo') await C.say(k, '싣고 온 ' + G.TIMBER[P.wood.id].name + U.jx(G.TIMBER[P.wood.id].name, '이/가') + ' 모자라네. 한 척에 ' + P.wood.need + '통은 있어야 하지.');
      else await C.say(k, '한 척에 금화 ' + U.num(P.each) + '닢일세. 돈이 모자라는군.');
      return;
    }
    var n = 1;
    if (max > 1) {
      n = await UI.number({ title: P.sh.name + '호와 같은 ' + t.name + ' — 몇 척', min: 1, max: max, value: 1, unit: '척', width: 620,
        text: '한 척 금화 ' + U.num(P.each) + '닢' + (P.days ? ' · 공사 ' + P.days + '일 (여러 척을 함께 짓는다)' : '') + ' · 지을 수 있는 배 ' + max + '척',
        info: function (v) { return '모두 금화 ' + U.num(P.each * v) + '닢 · 남는 돈 ' + U.num(s.player.gold - P.each * v) + '닢' + placeNote(c, v); } });
      if (typeof n !== 'number' || !isFinite(n) || n < 1 || n > max) return;
      n = Math.floor(n);
    }
    var tot = P.each * n;
    var ok = await UI.window({ title: '같은 배 짓기 — ' + P.sh.name + '호와 같은 ' + t.name, icon: 'ship', width: 820,
      html: copySheet(P) + '<div style="font-size:19px;margin-top:12px"><b>' + n + '척</b> · 모두 금화 <b>' + U.num(tot) + '</b>닢' + (P.days ? ' · 공사 ' + P.days + '일' : '') + placeNote(c, n) + ' · 소지금 ' + U.num(s.player.gold) + '닢</div>',
      buttons: [{ label: '그만둔다', value: false, keys: 'cancel Escape' }, { label: '주문한다', value: true, cls: 'navy' }] }).result;
    if (!ok) return;
    var suggested = G.ShipNames ? G.ShipNames.suggest(c) : U.pick(G.SHIP_NAMES);
    var name = await UI.prompt(n > 1 ? '새 배들의 이름 (뒤에 번호를 붙입니다)' : '새 배의 이름', suggested, 12);
    if (!name) name = suggested;
    // 이름을 묻는 동안 바뀐 것이 없는지 다시 본다
    if (t.special && (s !== S() || s.loc.mode !== 'city' || s.loc.city !== c.id || Y.locked(c, t.id) ||
      copySources(c).indexOf(P.sh) < 0 || Y.priceOf(c, t.id, P.wood) !== P.base)) return;
    if (s.player.gold < tot || copyRoom(c) < n || copyMax(c, P) < n) { await C.say(k, '셈이 맞지 않는군. 다시 주문하게.'); return; }
    var made = [], docked = 0;
    for (var m = 0; m < n; m++) {
      var Pm = copyPlan(c, P.sh), ns = Pm.proto;
      ns.name = n > 1 ? name + ' ' + (m + 1) : name; ns.paidPrice = Pm.base; ns.built = c.id;
      if (s.fleet.ships.length < G.MAX_SHIPS) s.fleet.ships.push(ns);
      else { G.Dock.put(c, ns); docked++; }
      made.push(ns);
    }
    s.player.gold -= tot;
    if (P.wood.how === 'cargo') SH().useCargoWood(P.wood.id, P.wood.need * n);
    if (t.special) G.YardResearch.launch(c, made[0]);
    if (G.ShipSprite) G.ShipSprite.want([P.sh.type]);
    var names = made.map(function (x) { return x.name + '호'; }).join('·');
    G.State.log(c.name + '에서 ' + P.sh.name + '호와 같은 ' + t.name + ' ' + names + U.jx(names, '을/를') + ' 지었다. (금화 ' + U.num(tot) + '닢' + (P.days ? ' · 공사 ' + P.days + '일' : '') + ')');
    if (P.days) await UI.fade(function () { return G.Game.passDays(P.days, true); });
    G.Game.refreshHud && G.Game.refreshHud();
    UI.toast(names + U.jx(names, '을/를') + ' 지었다.' + (docked ? ' (' + docked + '척은 이 항구 도크 · ' + G.Dock.note(c) + ')' : ''), 'ship', 4800);
    await C.say(k, U.pick(['치수는 처음 지은 배에서 그대로 땄네. 형제 배라 해도 믿을 걸세.', '도면이 남아 있으니 일이 빨랐지. 돛 하나 밧줄 하나까지 똑같네.']));
  };
})(window.G = window.G || {});
