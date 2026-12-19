/* Information screens: admiral, fleet, items, discoveries, hints, contract, sea chart, log, settings. */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R, A = G.Art;
  var I = {};
  G.Info = I;
  function S() { return G.Game.state; }

  // ---------------------------------------------------------------- compact fleet panel (left side in buildings)
  I.fleetPanel = function (opts) {
    opts = opts || {};
    var s = S(), f = s.fleet;
    var el = U.el('div', 'fleetpanel wood brass-frame');
    el.dataset.compact = opts.compact ? '1' : '0';
    var h = '<div class="fp-h">' + G.icon('ship') + '함대 현황</div>';
    if (!opts.compact) {
      h += f.ships.map(function (sh, i) {
        return '<div class="fp-ship"><div class="flex"><b>' + (i === 0 ? '★ ' : '') + U.esc(sh.name) + '</b><span class="right cream-muted">' + G.SHIP[sh.type].name + '</span></div>' + UI.bar(sh.hp, sh.maxHp, sh.hp / sh.maxHp < 0.4 ? 'red dark' : 'green dark') + '</div>';
      }).join('') || '<div class="cream-muted">배가 없습니다</div>';
      if (G.Escort) h += G.Escort.panelHtml();   // 호위하는 상선
      if (G.Strand) h += G.Strand.panelHtml();   // 남겨 둔 함대 (js/systems/strandfleet.js)
      if (G.Company) h += G.Company.panelHtml();   // 회사의 귀환 대선단 (js/systems/company.js)
    }
    var days = f.ships.length ? Math.min(R.daysOfFood(), R.daysOfWater()) : 0;
    h += '<div class="fp-kv">' +
      '<div>선원</div><div>' + f.crew + ' <small>(최저 ' + R.crewMin() + ' / 최대 ' + R.crewMax() + ')</small></div>' +
      '<div>항해 가능</div><div>' + (f.crew ? days + '일분' : '—') + '</div>' +
      '<div>식량</div><div title="' + U.esc(G.Game.hud.supply('food').tip) + '">' + G.Game.hud.supply('food').text + '</div>' +
      '<div>물</div><div title="' + U.esc(G.Game.hud.supply('water').tip) + '">' + G.Game.hud.supply('water').text + '</div>' +
      '<div>적재</div><div>' + R.used() + ' / ' + R.fleetCap() + '통</div>' +
      '<div>소지금</div><div>' + U.num(s.player.gold) + '닢</div></div>';
    var ids = Object.keys(f.cargo);
    if (ids.length) h += '<div class="fp-cargo">' + ids.map(function (id) { return '<span title="' + U.esc('산 곳: ' + R.cargoFromText(f.cargo[id])) + '">' + G.goodDot(id) + G.GOOD[id].name + ' ' + f.cargo[id].q + '</span>'; }).join('') + '</div>';
    el.innerHTML = h;
    return el;
  };
  I.refreshFleetPanels = function () {
    U.$$('.fleetpanel').forEach(function (el) {
      el.parentNode.replaceChild(I.fleetPanel({ compact: el.dataset.compact === '1' }), el);
    });
  };

  // ---------------------------------------------------------------- main info window with tabs
  var TABS = [['admiral', '제독'], ['fleet', '함대'], ['mates', '동료'], ['wander', '철새'], ['items', '소지품'], ['disc', '발견물'], ['hints', '단서'], ['achv', '업적'], ['contract', '계약·의뢰'], ['trade', '교역 수첩'], ['politics', '유럽 정세'], ['map', '해도'], ['log', '일지']];
  // 「설정」은 수첩 밖의 따로 된 창 (하단 메뉴 맨 오른쪽 단추 — I.settings). 옛 호출 I.open('menu')도 설정 창을 연다
  var lastTab = null, lastTabOf = null;   // 탭을 정하지 않고 열면(하단 메뉴 「수첩」) 지난번에 보던 탭 — 바다·뭍·도시 어디서 열어도 같다
  // 수첩 탭마다의 단축키 (2026-10-30) — 기본은 없음. 설정 「키보드 설정」에서 정한다 (G.Keys, js/ui/ui.js)
  TABS.forEach(function (t) { if (G.Keys && G.Keys.register) G.Keys.register({ id: 'nb_' + t[0], label: '수첩 — ' + t[1], desc: '수첩을 「' + t[1] + '」 탭으로 열기 · 열려 있으면 그 탭으로', group: 'notebook' }); });
  /** 다음에 탭을 정하지 않고 열 때(하단 「수첩」 단추) 펼칠 탭 — 탭 단축키가 단추를 누르기 전에 맞춘다 */
  I.preset = function (tab) { lastTab = tab; lastTabOf = S(); };
  /** 해도 장부의 양피지와 남색 명패를 올린다. 제목은 창마다 넣는다. */
  I.folioSkin = function (win, label, emblem) {
    win.el.classList.add('notebook-win');
    var art = U.el('span', 'nb-paper'), im = new Image(); art.setAttribute('aria-hidden', 'true'); im.alt = ''; im.draggable = false;
    if (G.Img && G.Img.has('ui/notebook/folio')) { im.src = G.Img.src('ui/notebook/folio'); art.appendChild(im); win.el.insertBefore(art, win.el.firstChild); }
    var title = win.el.querySelector(':scope > .title'), plaque = title.querySelector('span:not(.x)'), icon = title.querySelector(':scope > svg');
    if (icon) icon.remove();
    var mark = emblem ? G.icon(emblem) : '';
    plaque.className = 'nb-titleplate'; plaque.innerHTML = mark + '<span>' + U.esc(label) + '</span>' + mark;
    if (G.Img && G.Img.has('ui/dialogue/nameplate')) {
      var rect = G.FX.dialogPanel.art.nameplate, surface = U.el('span', 'nb-plaque-art'), plate = new Image();
      surface.setAttribute('aria-hidden', 'true'); plate.alt = ''; plate.src = G.Img.src('ui/dialogue/nameplate');
      plate.style.cssText = 'width:' + rect[0] / rect[4] * 100 + '%;height:' + rect[1] / rect[5] * 100 + '%;left:' + -rect[2] / rect[4] * 100 + '%;top:' + -rect[3] / rect[5] * 100 + '%;';
      surface.appendChild(plate); plaque.insertBefore(surface, plaque.firstChild);
    }
  };
  function notebookSkin(win, count, key) {
    var f = G.FX && G.FX.notebook || {};
    I.folioSkin(win, G.T ? G.T('항해 수첩') : '항해 수첩', 'ship');
    win.el.style.setProperty('--nb-tabs', count);
    ['Left', 'Right', 'Top', 'Bottom'].forEach(function (side) { if (f['pad' + side] != null) win.el.style.setProperty('--nb-pad-' + side.toLowerCase(), f['pad' + side] + 'px'); });
    var plaque = win.el.querySelector('.nb-titleplate');
    plaque.parentNode.insertBefore(U.el('small', 'nb-key', G.icon('book') + (key === '없음' ? '' : U.esc(key) + ' — ' + U.esc(G.T ? G.T('열기·닫기') : '열기·닫기'))), plaque);
  }
  I.open = function (tab) {
    if (tab === 'menu') return I.settings();
    // 지난번 탭은 같은 항해(저장)에서만 — 다른 저장을 불러오면, 또는 지금 수첩에 없는 탭(이야기 모드의 「아버지의 사진」 등)이면 제독 탭 (QA 2026-10-23)
    if (lastTabOf !== S()) lastTab = null;
    var tabList = TABS.concat(S().story && G.Story ? [['story', G.Story.photoName ? G.Story.photoName() : '아버지의 사진']] : []);   // 이야기 모드 (js/systems/story.js)
    if (S().song && G.SongStory) tabList = tabList.concat([['song', '소영의 지도']]);
    if (S().jhook && G.JHook) tabList = tabList.concat([['jhook', '해적여제']]);
    if (S().arslan && G.Arslan) tabList = tabList.concat([['arslan', '돌아오는 배']]);   // 「돌아오는 배의 값」 (js/systems/arslan.js)
    if (S().gold && G.GoldSea) tabList = tabList.concat([['gold', '황금의 바다']]);   // 「황금의 바다」 (js/systems/gold.js)   // 「해적여제」 (js/systems/jhook.js)   // 「바닷길 노래」 (js/systems/song.js)
    if (!tab && lastTab && !tabList.some(function (t) { return t[0] === lastTab; })) lastTab = null;
    tab = tab || lastTab || 'admiral';
    var nbKey = G.Keys ? G.Keys.label('notebook') : '없음';
    var book = G.FX && G.FX.notebook || {};
    var win = UI.window({ title: '항해 수첩', icon: 'book', width: book.width || 1180, height: book.height || 780, html: '',
      // 수첩 단축키로 닫고, 탭 단축키로 그 탭으로 넘어간다 (글을 쓰는 칸에서는 받지 않는다)
      onKey: function (e) {
        var t = e.target; if (e.repeat || (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return false;
        if (G.Keys.is(e, 'notebook')) { win.close(null); return true; }
        var hit = tabList.filter(function (x) { return G.Keys.is(e, 'nb_' + x[0]); })[0];
        if (hit) { if (G.Audio) G.Audio.sfx('page'); win.goTab(hit[0]); return true; }
        return false;
      } });
    notebookSkin(win, tabList.length, nbKey);
    if (G.Audio) G.Audio.sfx('book');                               // 수첩을 편다
    if (win.result && win.result.then) win.result.then(function () { if (G.Audio) G.Audio.sfx('bookClose'); });   // 덮는다
    var tabs = U.el('div', 'tabs');
    tabList.forEach(function (t) {
      var b = U.el('button', 'tab' + (t[0] === tab ? ' on' : ''), t[1]); b.type = 'button'; b.dataset.k = t[0];
      if (G.Keys.action('nb_' + t[0])) UI.keyHint(b, 'nb_' + t[0]);
      b.onclick = function () { U.$$('.tab', tabs).forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); if (G.Audio) G.Audio.sfx('page'); show(t[0]); };
      tabs.appendChild(b);
    });
    win.el.insertBefore(tabs, win.content);
    function show(k) { lastTab = PAGES[k] ? k : 'admiral'; lastTabOf = S(); win.el.dataset.tab = lastTab; win.content.innerHTML = ''; win.content.scrollTop = 0; (PAGES[k] || PAGES.admiral)(win.content, win); }
    win.goTab = function (k) { U.$$('.tab', tabs).forEach(function (x) { x.classList.toggle('on', x.dataset.k === k); }); show(k); };   // 해도의 단서 문양 → 「단서」 (I.showHint)
    show(tab);
    return win.result;
  };
  /** 설정 창 (난이도·소리·화질·글씨 크기·자동 저장·키보드·타이틀로) */
  I.settings = function () {
    var win = UI.window({ title: '설정', icon: 'gear', width: 1000, height: 780, html: '' });
    PAGES.menu(win.content, win);
    return win.result;
  };
  /** 하단 메뉴 맨 오른쪽의 「설정」 단추 (바다·뭍·도시가 함께 쓴다). guard() 가 false면 누르지 않은 것으로 친다 */
  I.settingsButton = function (cls, guard, before, after) {
    var b = U.el('button', 'btn bar-settings ' + (cls || ''), G.icon('gear') + '설정');
    b.title = '설정 — 소리·화질·글씨 크기·키보드·타이틀로';
    b.onclick = function (e) {
      e.stopPropagation(); b.blur();
      if (UI.busy() || (guard && !guard())) return;
      if (before) before();
      I.settings().then(function () { if (after) after(); });
    };
    return b;
  };
  var PAGES = {};
  function storyPage(el, mode, system) {
    if (!system) return;
    system.page(el);
    if (G.StoryArt && G.StoryArt.mateGallery) G.StoryArt.mateGallery(mode, el);
    if (G.StoryCrossings) G.StoryCrossings.page(el, mode);
  }
  PAGES.story = function (el) { storyPage(el, 'story', G.Story); };
  PAGES.song = function (el) { storyPage(el, 'song', G.SongStory); };
  PAGES.jhook = function (el) { storyPage(el, 'jhook', G.JHook); };
  PAGES.gold = function (el) { storyPage(el, 'gold', G.GoldSea); };
  PAGES.arslan = function (el) { storyPage(el, 'arslan', G.Arslan); };

  function pips(v, mx) { var h = '<span class="pips">'; for (var i = 1; i <= (mx || 3); i++) h += '<i class="' + (i <= v ? 'on' : '') + '"></i>'; return h + '</span>'; }
  I.pips = pips;
  /** 제독 본인 단계(own)는 빨강, 동료·통역으로 올라간 단계(eff까지)는 파랑 (2026-11-10 사용자 요청) */
  function pipsOwn(own, eff, mx) { var h = '<span class="pips">'; for (var i = 1; i <= (mx || 3); i++) h += '<i class="' + (i <= own ? 'on own' : i <= eff ? 'on' : '') + '"></i>'; return h + '</span>'; }
  I.pipsOwn = pipsOwn;

  // 데이트한 상대와 서로 마음을 확인한 주민을 싣는다. 배우자와 왕자 항목의 중복은 피한다.
  function loverRows(s) {
    var p = s.player, dates = (p.famEv && p.famEv.dates) || {};
    function entry(name, aff) { return '<div>' + U.esc(name) + ' ' + G.Family.loveHearts(aff || 0) + '</div>'; }
    var list = Object.keys(dates).map(function (key) {
      var mate = key.indexOf('mate:') === 0, id = mate ? key.slice(5) : key;
      if (key === '_wife' || p.wife === id || (G.Wives && G.Wives.of(id)) || (p.ballPrinceTies && p.ballPrinceTies[id])) return '';
      if (mate && G.Husbands && G.Husbands.is(id)) return '';
      var who = mate ? G.MATE[id] : G.MAID[id];
      var row = mate ? s.mates.find(function (m) { return m.id === id; }) : s.maids && s.maids[id];
      if (!who || !row || (mate && R.mateHidden && R.mateHidden(row))) return '';
      var pair = mate && G.Romance && G.Romance.pairOf(id);
      if (pair && (pair.stage === 'wed' || pair.stage === 'lover')) return '';
      return entry(who.name, row.aff);
    });
    Object.keys(p.residentTalks || {}).forEach(function (key) {
      var resident = p.residentTalks[key];
      if (resident.name) list.push(entry(resident.name, resident.aff));
    });
    return list.join('');
  }
  function familyRows(s) {
    var p = s.player, lovers = loverRows(s);
    var spouse;
    if (p.wife) {
      spouse = U.esc(G.Family.wifeName()) + ' ' + G.Family.loveHearts(p.wifeLove);
      if (p.preg && p.preg.told) {
        var months = Math.max(1, Math.round((p.preg.due - s.day) / 30));
        spouse += ' <small class="muted">(아기를 가짐 · ' + months + '달 뒤)</small>';
      }
      if (G.Wives) spouse += G.Wives.infoWife();
    } else {
      spouse = ((G.Husbands && G.Husbands.info()) || '없음') + (G.Mother ? G.Mother.info() : '');
    }
    var children = (p.kids || []).map(function (k) {
      var title = k.st && G.Family.kidStatLine ? ' title="' + U.esc(G.Family.kidStatLine(k)) + '"' : '';
      var detail = G.Family.kidAge(k) + '세' + (k.sex === 'f' ? ' 딸' : ' 아들') + (k.aboard ? ' · 견습' : '');
      if (G.SeaNest) detail += G.SeaNest.tag(k);
      if (G.Peter) detail += G.Peter.tag(k);
      if (G.KidVoy) detail += G.KidVoy.tag(k);
      if (k.married) detail += k.married.kind === 'away' ? ' · 집을 떠남' : ' · 출가 — ' + U.esc(k.married.title);
      if (G.Wives) detail += G.Wives.kidTag(k);
      return '<div><span' + title + '>' + U.esc(G.Family.kidName(k)) + '</span> <small class="muted">' +
        detail + '</small>' + (k.unnamed ? '' : ' ' + G.Family.bondHearts(k)) + '</div>';
    }).join('');
    function row(label, html) { return '<div>' + label + '</div><div class="family-members">' + (html || '없음') + '</div>'; }
    return row('배우자', spouse) + (lovers ? row('연인', lovers) : '') +
      (G.Wives && G.Wives.infoElders ? G.Wives.infoElders() : '') + row('자녀', children);
  }
  PAGES.admiral = function (el) {
    var s = S(), p = s.player, job = G.JOBS.filter(function (j) { return j.id === p.job; })[0];
    var z = G.zodiacOf(p.born.m, p.born.d), marriageTitles = G.Husbands ? G.Husbands.marriageTitles() : [];
    var html = '<div class="grid2" style="grid-template-columns:260px 1fr;gap:26px"><div><div class="pc"></div>' +
      '<div class="center" style="margin-top:10px;font-size:26px;font-weight:800">' + U.esc(p.name) + '</div>' +
      '<div class="center muted">' + R.nationName(p.nation) + ' · ' + (job ? job.name : '') + (p.generation > 1 ? ' · ' + p.generation + '대' : '') + '</div>' +
      '<div class="center" style="margin-top:10px"><span class="tag">' + R.fameTitle(p.fame) + '</span>' + (G.Slave ? G.Slave.html() : '') + '</div>' +
      (G.Court && G.Court.best() ? '<div class="center" style="margin-top:6px">' + G.Court.titlesHtml() + '</div>' : '') + '</div><div>' +
      '<div class="kv" style="grid-template-columns:110px 1fr 110px 1fr">' +
      (marriageTitles.length ? '<div>혼인 호칭</div><div style="grid-column:span 3">' + marriageTitles.map(U.esc).join(' · ') + '</div>' : '') +
      '<div>나이</div><div>' + R.age() + '세 (' + p.born.m + '월 ' + p.born.d + '일생 · ' + z.name + ')</div><div>' + (p.generation > 1 ? '본인 명성' : '명성') + '</div><div>' + U.num(p.fame) + '</div>' +
      (p.generation > 1 ? '<div>가문 명성</div><div style="grid-column:span 3">' + U.num(G.Fame.family()) + ' <span class="muted">선대와 본인의 명성을 합한 값</span></div>' : '') +
      '<div>소지금</div><div>' + U.num(p.gold) + '닢</div><div>예금</div><div>' + U.num(p.bank) + '닢</div>' +
      '<div>악명</div><div>' + U.num(p.notoriety) + '</div><div>건강</div><div>' + Math.round(p.hp) + ' / 100</div>' +
      (G.Fame ? '<div>명성 갈래</div><div style="grid-column:span 3">' + G.Fame.html() + '</div>' : '') +
      (G.Court ? '<div>작위</div><div style="grid-column:span 3">' + G.Court.titlesHtml() + (G.Court.perkText() ? '<div class="muted" style="font-size:14px;margin-top:2px">' + G.Court.perkText() + '</div>' : '') + (G.Court.papersHtml() ? '<div style="margin-top:3px">' + G.Court.papersHtml() + '</div>' : '') + '</div>' : '') +
      (G.Hostile ? '<div>적대</div><div style="grid-column:span 3">' + G.Hostile.html() + '</div>' : '') +
      (G.RoyalCourtship ? G.RoyalCourtship.info() : '') +
      (G.Ball ? G.Ball.princeInfo() : '') +
      '<div>무기</div><div>' + (p.equip.weapon ? G.ITEM[p.equip.weapon].name + ' (공격 ' + G.ITEM[p.equip.weapon].atk + ')' : '없음') + '</div><div>방어구</div><div>' + (p.equip.armor ? G.ITEM[p.equip.armor].name + ' (방어 ' + G.ITEM[p.equip.armor].def + ')' : '없음') + '</div>' +
      familyRows(s) + '</div>' +
      (G.Career ? G.Career.html() : '') + '<div class="sep"></div><div class="grid2">' +
      '<div><h4 style="margin:0 0 8px">능력치</h4>' + G.STATS.map(function (st) { var bo = R.statBonus ? R.statBonus(st.id) : 0, src = bo ? R.statSource(st.id) : '';   // 지닌 물건이 올린 만큼은 「67(+7)」, 마우스를 올리면 그 물건
        return '<div class="statrow"' + (src ? ' title="' + U.esc(src + ' — ' + st.name + ' +' + bo + ' (같은 능력치는 가장 높은 물건 하나만)') + '"' : '') + '><span>' + st.name + '</span>' + UI.bar(p.st[st.id] + bo, 100, 'gold') + '<b>' + (R.statText ? R.statText(p.st[st.id], bo) : p.st[st.id]) + '</b></div>'; }).join('') + '</div>' +
      '<div><h4 style="margin:0 0 8px">특기 <small class="muted">(동료 포함 실효 수준 · <span class="pips pips-key"><i class="on own"></i></span> 제독 본인 · <span class="pips pips-key"><i class="on"></i></span> 동료로 올린 것)</small></h4>' +
      '<p class="muted">제독은 부관·경리·통역과 지내며 특기와 말을 조금씩 배웁니다.</p><div class="skillgrid" style="grid-template-columns:1fr 1fr">' +
      G.SKILLS.map(function (sk) { var own = p.sk[sk.id] || 0, eff = R.skill(sk.id); return '<div class="flex" style="font-size:16px;gap:6px" title="' + sk.desc + '"><span style="width:70px">' + sk.name + '</span>' + pipsOwn(own, eff) + '</div>'; }).join('') + '</div></div></div>' +
      '<div class="sep"></div><h4 style="margin:0 0 8px">숨은 능력 <small class="muted">(제독 본인의 3단계 특기 조합)</small></h4>' + (G.SkillCombos ? G.SkillCombos.html() : '') +
      '<div class="sep"></div><h4 style="margin:0 0 8px">언어</h4><div style="display:flex;flex-wrap:wrap;gap:6px 18px;font-size:16px">' +
      G.LANGS.map(function (l, i) { var own = p.lg[i] || 0, eff = R.lang(i); if (!eff) return ''; return '<span>' + l + ' ' + pipsOwn(own, eff) + (eff > own ? '<small class="muted"> 통역</small>' : '') + '</span>'; }).join('') + '</div>' +
      interpBook() + '</div></div>';
    if (G.Growth) html += G.Growth.html();   // 경험과 성장 (js/systems/growth.js)
    el.innerHTML = html;
    if (G.SeaNest) { var nestBox = el.querySelector('.kv'); G.SeaNest.infoButton(nestBox ? nestBox.parentNode : el, function () { PAGES.admiral(el); }); }   // 여성 제독: 배 위의 아이들 — 돌보기 (js/systems/seanest.js)
    var pc = el.querySelector('.pc');
    if (pc) {
      var half = G.Img.pick(G.Img.chain.heroHalf());
      if (half) {
        // 반신상 그림이 있으면 그것을 보여 준다
        var hc = A.canvas(520, 520); hc.style.width = '260px'; hc.style.height = '260px';
        var chain = G.Img.chain.heroHalf();
        G.Img.preload([chain], 2500).then(function () { G.Img.applyHeroHalf(hc, chain); });
        pc.appendChild(hc);
      } else if (p.portrait) pc.appendChild(A.portraitCanvas(p.portrait, 260));
    }
  };

  PAGES.fleet = function (el) {
    var s = S(), f = s.fleet;
    var strain = G.Disc && G.Disc.strainState ? G.Disc.strainState(true) : null;
    var strainHtml = '';
    if (strain) {
      var need = [];
      if (strain.discipline) need.push('규율 ' + Math.round(f.discipline) + '→' + strain.recover + ' 이상');
      if (strain.fatigue) need.push('피로 ' + Math.round(f.fatigue) + '→' + (100 - strain.recover) + ' 이하');   // 피로는 내려와야 풀린다 (QA 2026-10-23)
      strainHtml = '<div class="card" style="margin-bottom:12px"><b class="warn-text">발견 난조</b> — 발견의 여파가 가라앉지 않았다. ' + need.join(' · ') + '이 될 때까지 야외 발견 반경 <b>' + Math.round(strain.findK * 100) + '%</b></div>';
    }
    var html = '<div class="grid3" style="margin-bottom:12px">' +
      box('선원', f.crew + '명', '최저 ' + R.crewMin() + ' · 최대 ' + R.crewMax()) +
      box('식량 / 물', Math.floor(f.food) + ' / ' + Math.floor(f.water) + '통', f.crew ? '약 ' + Math.min(R.daysOfFood(), R.daysOfWater()) + '일분' : '') +
      box('적재', R.used() + ' / ' + R.fleetCap() + '통', '교역품 ' + R.cargoQty() + '통 · ' + Object.keys(f.cargo).length + '/' + R.maxKinds() + '종' + (G.Cargo ? ' · 무게 ' + G.Cargo.wtText() : '')) +
      box('피로', Math.round(f.fatigue) + '%', UI.bar(f.fatigue, 100, 'red')) +
      box('규율', Math.round(f.discipline) + '%', UI.bar(f.discipline, 100, 'green')) +
      box('항해', (f.daysOut || 0) + '일째', (f.scurvy > 0 ? '<span class="warn-text">괴혈병 ' + Math.round(f.scurvy) + '</span>' : '건강') + (s.flags.limeActive > 0 ? ' · 라임 예방 ' + s.flags.limeActive + '일' : '') + (R.ratGuard() ? ' · 고양이가 쥐 피해 예방' : '')) + '</div>' + strainHtml +
      '<table class="tbl"><tr><th></th><th>선명</th><th>선종</th><th>선장</th><th>목재</th><th class="num">내구력</th><th class="num">적재량</th><th>대포</th><th>돛</th><th>선수상</th></tr>' +
      f.ships.map(function (sh, i) {
        var w = G.Ships.wood(sh);
        return '<tr><td>' + (i === 0 ? '<span class="tag">기함</span>' : '') + '</td><td><b>' + U.esc(sh.name) + '</b>' + (sh.loan ? ' <small class="muted">(빌린 배)</small>' : '') + '</td><td>' + G.SHIP[sh.type].name + '</td><td>' + U.esc(R.captainName(sh)) + '</td><td>' + (w ? w.name : '<span class="muted">—</span>') + '</td><td class="num">' + Math.round(sh.hp) + '/' + sh.maxHp + '</td><td class="num">' + R.shipCargoCap(sh) + '</td><td>' + (G.CANNON[sh.guns.type] || {}).name + ' ' + sh.guns.n + '/' + sh.ports + '</td><td>' + sh.sails.map(function (k) { return k === 'sq' ? '□' : k === 'bat' ? '▤' : '△'; }).join('') + '</td><td' + (sh.fig && G.FigFx ? ' title="' + U.esc(G.FigFx.plain(G.FIGUREHEAD[sh.fig])) + '"' : '') + '>' + (sh.fig ? G.FIGUREHEAD[sh.fig].name + (G.FIGUREHEAD[sh.fig].legend ? ' ★' : '') : '—') + '</td></tr>' +
          '<tr class="sub"><td></td><td colspan="9"><div class="traits">' + G.Ships.traitChips(sh) + '<span class="cult">' + G.SHIP[sh.type].feat + '</span></div></td></tr>';
      }).join('') + '</table>' + speedReport() + (G.FigFx ? G.FigFx.fleetHtml() : '');
    var ids = Object.keys(f.cargo);
    html += '<div class="sep"></div><h4 style="margin:0 0 8px">적재 교역품</h4>' + (ids.length ? '<table class="tbl"><tr><th>품목</th><th class="num">수량</th><th class="num">산 값</th><th>산 곳</th></tr>' + ids.map(function (id) { var c = f.cargo[id]; return '<tr><td>' + G.goodDot(id) + G.GOOD[id].name + '</td><td class="num">' + c.q + '</td><td class="num">' + U.num(c.cost) + '</td><td>' + U.esc(R.cargoFromText(c)) + '</td></tr>'; }).join('') + '</table>' : '<div class="muted">없음</div>');
    if (s.moored) {
      var ms = []; for (var cid in s.moored) s.moored[cid].forEach(function (sh) { ms.push(U.esc(sh.name) + '호 (' + G.SHIP[sh.type].name + ') — ' + G.CITY_DATA[cid].name + (G.Dock ? ' <span class="muted">· ' + G.Dock.leftText(+cid, sh) + '</span>' : '')); });
      if (ms.length) html += '<div class="sep"></div><h4 style="margin:0 0 8px">도크에 맡긴 배</h4><div style="font-size:17px;line-height:1.7">' + ms.join('<br>') + '</div>';
    }
    el.innerHTML = html;
    cabinButton(el, true);
  };
  /** 「기함 선실」 단추: 선실 화면(js/ui/cabinview.js)을 열고, 닫으면 이 쪽을 다시 그린다 */
  function cabinButton(el, top) {
    if (!G.CabinView || !S().fleet.ships.length) return;
    var b = U.el('button', 'btn navy', G.icon('bed') + ' 기함 선실 — 부하 배치');
    b.style.margin = top ? '0 0 12px' : '10px 0 0';
    b.onclick = function () { G.CabinView.open().then(function () { if (el.isConnected) (top ? PAGES.fleet : PAGES.mates)(el); }); };
    if (top) el.insertBefore(b, el.firstChild); else el.appendChild(b);
  }
  function box(k, v, sub) { return '<div class="parch" style="padding:10px 14px;background:rgba(255,250,236,.35);box-shadow:none;border:1px solid rgba(110,80,40,.3)"><div class="muted" style="font-size:15px">' + k + '</div><div class="big-num">' + v + '</div><div style="font-size:14px" class="muted">' + (sub || '') + '</div></div>'; }

  /** 함대 속력 풀이: 배마다의 평균 선속과 편대 보정 */
  function speedReport() {
    var rp = R.fleetReport(); if (!rp) return '';
    var pct = function (x) { return (x >= 0 ? '+' : '−') + Math.abs(Math.round(x * 1000) / 10) + '%'; };
    var h = '<div class="sep"></div><h4 style="margin:0 0 6px">함대 속력 <small class="muted">(바람을 고르게 받을 때의 평균)</small></h4>' +
      '<table class="tbl speedtbl"><tr><th>선명</th><th>선장</th><th class="num">조함</th><th class="num">짐</th><th class="num">평균 선속</th><th></th></tr>' +
      rp.each.map(function (e) {
        var slow = e.sh === rp.slow && rp.each.length > 1;
        var flag = R.flagSpeedK(e.sh) - 1;
        return '<tr' + (slow ? ' class="sel"' : '') + '><td><b>' + U.esc(e.sh.name) + '</b>' +
          (flag ? '<br><small>깃발 ' + pct(flag) + '</small>' : '') + '</td><td>' + U.esc(e.cap) + '</td><td class="num">' + pct(e.hand - 1) + '</td><td class="num">' + Math.round(e.share * 100) + '%</td><td class="num">' + e.v.toFixed(2) + '°/일</td><td>' + (slow ? '<span class="tag">가장 느림</span>' : '') + '</td></tr>';
      }).join('') + '</table>';
    if (rp.each.length > 1) {
      h += '<div class="plan-note" style="margin-top:6px">함대는 편대를 지켜 가장 느린 ' + U.esc(rp.slow.name) + '호(' + rp.vmin.toFixed(2) + ')에 맞춥니다. ' +
        '예인 보조 +' + rp.assist.toFixed(2) + ' (운용술 ' + rp.ops + ') · 편대 유지 ' + pct(-rp.drag) + ' → <b>' + rp.v.toFixed(2) + '°/일</b>. ' +
        '짐은 빠른 배부터 싣고, 선장의 항해술 1마다 그 배가 3.5% 빨라집니다 (선장이 없으면 −4%).</div>';
    } else h += '<div class="plan-note" style="margin-top:6px">배가 한 척이면 그 배의 선속이 곧 함대 속력입니다. 두 척 이상이면 가장 느린 배에 맞추되, 운용술로 예인 보조를 받고 편대 유지 부담을 줄입니다.</div>';
    return h;
  }
  /** 통역 장부 (통역으로 임명해 통역실에 둔 통역관이 있을 때): 말마다 누가 아는지 — 통역관이 직접 · ○○에게 물어 (2026-10-25) */
  function interpBook() {
    var CB = G.Cabins, ci = CB && CB.chiefInterp ? CB.chiefInterp() : null; if (!ci) return '';
    var nm = G.MATE[ci.id].name, book = CB.langBook() || [];
    return '<div class="ibook"><b>통역 장부</b> <small class="muted">— 통역관 ' + U.esc(nm) + U.jx(nm, '이/가') + ' 통역실에서 일행이 아는 말을 모아 옮긴다 (모르는 말은 아는 사람에게 물어서 · 말을 빨리 배운다)</small><div class="ibook-list">' +
      book.map(function (e) { return '<span>' + G.LANGS[e.li] + ' ' + pips(e.lv) + ' <small class="muted">' + (e.src === 'self' ? '직접' : U.esc(e.name) + '에게 물어' + (e.own ? ' (스스로 ' + e.own + ')' : '')) + '</small></span>'; }).join('') + '</div></div>';
  }
  PAGES.mates = function (el) {
    R.tidyCaptains();
    if (G.CrewAuto) G.CrewAuto.refresh();
    G.MateBook.mount(el);
  };

  /** 철새 명부: 지금 항구를 떠도는 떠돌이 항해사와 마녀 (소문으로 들은 머무는 곳) */
  PAGES.wander = function (el) {
    if (G.MateKnow) return G.MateKnow.page(el);   // 소식을 아는 항해사만 · 들은 그때의 곳 (js/systems/mateknow.js)
    var s = S(), y = s.date.y, hired = {};
    s.mates.forEach(function (m) { hired[m.id] = 1; });
    var ready = function (m) { return G.Frontier ? G.Frontier.mateReady(m, y) : true; };
    var list = G.MATES.filter(function (m) { return (m.wd || m.witch) && !hired[m.id] && !s.flags['gone_' + m.id] && ready(m); });
    var c = G.BALANCE.wander || {}, gen = G.Wander ? G.Wander.genOf(y) : 0, ep = (c.epoch || 1480) + (gen + 1) * (c.cycle || 30);
    el.innerHTML = '<div class="muted" style="margin-bottom:10px;font-size:16px">철새는 역사책에 이름이 없는 떠돌이 항해사입니다. 해마다 ' + (c.perYear || 5) + '명씩 새로 항구에 나타나고, ' + (c.cycle || 30) + '년마다 세대가 바뀌어 이름·국적·성별이 달라진 다음 세대가 나타납니다 (다음 세대: ' + ep + '년). 얼굴이 겹치는 사람도 있습니다. 마녀는 전설 속 마녀와 15~17세기에 마녀로 몰렸던 여인들입니다. 철새의 행방을 들으면 그날부터 ' + c.rumorStayDays + '일 동안 그 항구에 머뭅니다. 같은 정보를 다시 들어도 기간은 늘어나지 않습니다.</div>' +
      '<table class="tbl"><tr><th></th><th>이름</th><th>국적·갈래</th><th>특기</th><th>명성</th><th>월급</th><th>머무는 곳</th></tr></table>';
    var tb = el.querySelector('table');
    list.sort(function (a, b) { return (b.witch ? 1 : 0) - (a.witch ? 1 : 0) || a.fame - b.fame; });
    list.forEach(function (m) {
      var at = G.MateMove && G.MateMove.where(m.id);
      var left = G.MateMove ? G.MateMove.rumorStayLeft(m.id) : 0;
      var tr = U.el('tr', '', '<td class="pp"></td><td><b>' + U.esc(m.name) + '</b>' + (G.Bio ? G.Bio.link(m.name) : '') + ' <small class="muted">' + (m.g === 'f' ? '여' : '남') + '</small></td>' +
        '<td>' + (m.witch ? '<span class="tag">' + (m.legend ? '전설의 마녀' : '마녀') + '</span>' : U.esc(m.natName + ' · ' + m.typeName) + (m.prevName ? ' <small class="muted">(' + (m.gen + 1) + '세대)</small>' : '')) + '</td>' +
        '<td>' + Object.keys(m.sk).map(function (k) { return G.SKILL_BY_ID[k].name + ' ' + m.sk[k]; }).join(' · ') + '</td>' +
        '<td>' + U.num(m.fame) + '</td><td>' + R.mateWage(m.id) + '닢</td><td>' + (at ? U.esc(at.name) : '—') + (left ? '<br><small class="muted">체류 ' + left + '일 남음</small>' : '') + '</td>');
      try { tr.querySelector('.pp').appendChild(A.portraitCanvas(G.Scenes.mateSpec(m.id), 48)); } catch (e) { /* 그림 없음 */ }
      tb.appendChild(tr);
    });
    if (!list.length) el.appendChild(U.el('div', 'muted', '지금은 소문난 철새가 없습니다.'));
  };

  /** 소지품·자택 보관함에서 같은 정보를 표시한다. 보관 중에는 장비·읽기 효과를 실행하지 않는다. */
  I.itemInfo = function (it) {
    var d = G.ITEM[it.id] || {}, rl = G.RELIC && G.RELIC[it.id], kind = d.kind || it.kind || (rl && rl.kind) || '';
    var figure = kind === 'fig' && G.FIGUREHEAD[d.figureId || it.id];
    var stat = kind === 'weapon' ? '공격 ' + d.atk : kind === 'armor' ? '방어 ' + d.def : kind === 'gift' && d.gv ? '호감 ' + d.gv : kind === 'mgift' && d.gv ? '남자 선물 ' + d.gv : '';
    if (d.navTool && G.ITEM[d.navTool]) stat += (stat ? ' · ' : '') + '항해 도구: ' + G.ITEM[d.navTool].name;
    var ist = R.itemStatText && it.id !== 'leo_notebook' ? R.itemStatText(it.id) : ''; if (ist) stat = stat ? stat + ' · ' + ist : ist;   // 거울 글씨 공책의 지력은 발명품 설명에서 안내한다.
    var tags = (R.isProof(it) ? ' <span class="tag warn-text">「' + U.esc(G.DISC[it.disc] ? G.DISC[it.disc].name : '') + '」 증거</span>' : rl ? ' <span class="tag">내 물품</span>' : '') + (it.read ? ' <span class="tag">읽음</span>' : '') + (G.FigFx && figure ? G.FigFx.tag(figure) : '') + (function () { var b = R.buysOf ? R.buysOf(it) : {}, ks = Object.keys(b).filter(function (k) { return G.CITY_DATA[k]; }); if (!ks.length && it.from != null && G.CITY_DATA[it.from]) return ' <small class="muted">' + G.CITY_DATA[it.from].name + '에서 삼</small>'; return ks.length ? ' <small class="muted">' + ks.map(function (k) { return G.CITY_DATA[k].name; }).join('·') + '에서 삼' + (ks.length === 1 ? ' · ' + U.num(b[ks[0]]) + '닢' : '') + '</small>' : ''; })();
    var ob = rl && rl.real && rl.real.obj;
    var extra = (ob ? '<div class="muted" style="font-size:13px">실존 유물 — ' + U.esc(ob.museum) + (ob.no ? ' ' + U.esc(ob.no) : '') + '</div>' : '') + (figure ? (G.FigFx ? G.FigFx.html(figure, true) : '') + '<div class="muted" style="font-size:14px">조선소의 「개조 → 선수상」에서 배에 달 수 있다 (품삯 150닢).</div>' : '');
    var val = rl ? '<div class="muted" style="font-size:14px">값 ' + U.num(G.Disc.relicValue(it)) + '닢' + (stat ? ' · ' + stat : '') + '</div>' : stat ? '<div class="muted" style="font-size:14px">' + stat + '</div>' : '';
    var itemDesc = it.id === 'photo' && G.STORY && G.STORY.photo ? G.STORY.photo.desc : (it.desc || d.desc || '');
    if (d.invention && G.Leo) {
      var effect = G.Leo.effectText(it.id);
      if (effect) extra += '<div class="up"><b>' + (it.id === 'leo_notebook' ? '' : G.T('제독이 지니면') + ' · ') + U.esc(effect) + '</b></div>';
    }
    return { kind: kind, kindName: rl && R.isProof(it) ? '미보고 유물' : G.ITEM_KIND[kind] || (kind === 'keepsake' ? '소중한 물건' : '') || (G.RELIC_KIND && G.RELIC_KIND[kind]) || '그 밖',
      tags: tags, remaining: it.n > 1 ? ' <small class="muted">(남은 사용 ' + it.n + '회)</small>' : '',
      description: U.esc(itemDesc) + val + extra };
  };

  // 긴 목록 중간에서 조건을 바꾸면 첫 결과까지 올린다. 위쪽 설명을 보고 있을 때는 그대로 둔다.
  function firstResult(el, list, bar) {
    if (!el.scrollTop) return;
    var view = el.getBoundingClientRect();
    var covered = bar.getBoundingClientRect().bottom - list.getBoundingClientRect().top;
    if (covered > 0 && view.height) el.scrollTop -= Math.ceil(covered * el.offsetHeight / view.height);
  }

  PAGES.items = function (el, win) {
    var s = S(), p = s.player;
    function mountUnit(id) { return id === 'porter' ? '패' : (id === 'wagon' || id === 'reindeer') ? '대' : '필'; }
    /** 탈것은 손에 드는 소지품 칸을 차지하지 않는 재사용 이동 장비다. 현재 탐험대와 도시별 마구간 보관분을 한눈에 보여 준다. */
    function mountGear() {
      if (!G.Mounts) return '';
      var list = [], active = s.loc && s.loc.mode === 'land' ? s.loc.mount : s.landReturn && s.landReturn.mount;
      if (active && active.id !== 'walk' && active.n > 0) list.push({ mt: active, at: '탐험대에서 사용 중', active: true });
      Object.keys(s.stable || {}).forEach(function (cid) {
        var mt = s.stable[cid], c = G.CITY_DATA[+cid];
        if (mt && mt.id !== 'walk' && mt.n > 0) list.push({ mt: mt, at: (c ? c.name : '도시') + ' 성문 마구간' });
      });
      var cards = list.length ? list.map(function (o) {
        var m = G.Mounts.get(o.mt.id), best = G.Mounts.best(o.mt.id), tn = best.terr && G.MOUNT_TERR_NAME[best.terr];
        var reuse = m.hire ? '이번 탐험 동안 고용한 지원 인력으로, 귀환하면 품삯을 받고 돌아간다.' : '도시로 귀환하면 마구간에 보관되어 다음 탐험에 다시 쓸 수 있다.';
        return '<div class="mount-item' + (o.active ? ' active' : '') + '"><div class="mi-icon">' + G.icon('horse') + '</div><div class="mi-body"><div><b>' + U.esc(m.name) + ' ×' + o.mt.n + mountUnit(o.mt.id) + '</b> <span class="tag">' + (m.hire ? '지원 인력' : '이동 장비') + '</span>' + (o.active ? ' <span class="tag on">장비 중</span>' : '') + '</div><div class="mi-at">' + U.esc(o.at) + '</div><small>' + (tn ? tn + '에서 걸음 ×' + best.v.toFixed(1) + ' · ' : '') + reuse + '</small></div></div>';
      }).join('') : '<div class="muted">보유한 이동 장비가 없습니다. 도시 성문의 마구간에서 말·당나귀 같은 탈것을 사면 이곳에 표시됩니다.</div>';
      return '<div class="mount-gear"><h4>이동 장비 <small>소지품 칸을 쓰지 않음</small></h4><div class="mount-items">' + cards + '</div><div class="mount-rule">말·당나귀 같은 탈것은 소모품이 아닙니다. 탐험 중 쓰러진 수량만 잃고, 살아 돌아온 탈것은 출발한 도시 마구간에 자동으로 맡겨져 재사용됩니다. 다른 도시에서 쓰려면 그 도시 마구간에서 따로 마련해야 합니다.</div></div>';
    }
    // 종류 단추·정렬·고정(📌) (2026-10-29 피드백) — js/ui/sortfilter.js. 버리거나 장비해 다시 그려도 스크롤 자리는 그대로
    var ist = I._itemSt || (I._itemSt = { cat: '', sort: 'own' }), query = '';
    function render(top) {
      var scr = G.scrollParent ? G.scrollParent(el) : null, y0 = scr ? scr.scrollTop : 0;
      var nRel = p.items.filter(function (it) { return G.RELIC && G.RELIC[it.id] && R.isProof(it); }).length;
      var fk = G.Fakes ? G.Fakes.list() : [];       // 모조품 (js/systems/fakes.js) — 짐 칸은 차지하지 않는다
    var fakeHtml = fk.length ? '<div class="mount-gear"><h4>모조품 <small>보고할 때 증거로 내밀 수 있다 · 들키면 벌금이나 옥살이</small></h4><div class="muted">' + fk.map(function (d) { return '「' + U.esc(d.name) + '」' + (G.Fakes.count(d.id) > 1 ? ' ×' + G.Fakes.count(d.id) : '') + (G.Disc.foundByMe(d.id) ? ' <span class="tag">진짜도 가짐</span>' : ''); }).join(' · ') + '</div></div>' : '';
    el.innerHTML = mountGear() + fakeHtml + '<div class="muted" style="margin:14px 0 10px">소지품 ' + R.slotsUsed() + '/' + R.ITEM_MAX + (R.slotsUsed() > R.ITEM_MAX ? ' <b class="warn-text">(넘침 — 새 물건을 받지 못한다)</b>' : '') + ((p.storage || []).length ? ' · 자택 보관함 ' + p.storage.length + '점' : '') + ' · 발견의 증거는 칸을 차지하지 않는다 (보고·발표하면 차지한다)' + (nRel ? ' · 미보고 유물 ' + nRel + '점 — 보고 후 돌려받거나 항구에서 발표한 유물은 내 물품에 종류별로 표시됩니다.' : '') + '</div>' + (G.ItemCat ? G.ItemCat.barHtml(p.items, ist) : '') + '<table class="tbl items-tbl"><tr><th></th><th>이름</th><th>종류</th><th>설명</th><th></th></tr>' +
        (G.ItemCat ? G.ItemCat.view(p.items, ist) : p.items.map(function (it, i) { return { it: it, i: i }; })).map(function (x) {
          var it = x.it, i = x.i;
          var d = G.ITEM[it.id] || {}, kind = d.kind || it.kind, rl = G.RELIC && G.RELIC[it.id];
          var eq = (kind === 'weapon' && p.equip.weapon === it.id) || (kind === 'armor' && p.equip.armor === it.id);
          var act = kind === 'weapon' || kind === 'armor' ? (eq ? '<span class="tag">장비 중</span>' : '<button class="btn small" data-eq="' + i + '">장비</button>') : '';
          if (kind === 'medicine') act += ' <button class="btn small green" data-med="' + i + '"' + (p.hp >= 100 ? ' disabled' : '') + '>사용 · 건강 +' + d.heal + '</button>';
          if (it.id === 'photo' && G.Story && G.Story.showPhoto) act += ' <button class="btn small" data-story-photo="' + i + '">사진을 본다</button>';
          if (rl && (rl.kind === 'book' || rl.lead)) act += ' <button class="btn small" data-read="' + i + '">' + (it.read ? '다시 본다' : '읽는다') + '</button>';
          var detail = I.itemInfo(it);
          return '<tr><td class="ic" data-ic="' + i + '"></td><td>' + (G.ItemPin ? G.ItemPin.button(it) + ' ' : '') + '<b>' + U.esc(G.I18N.itemLabel(it, R.itemName(it))) + '</b>' + (R.itemQty(it) > 1 ? ' ×' + R.itemQty(it) : '') + detail.remaining + detail.tags + '</td><td>' + detail.kindName + '</td><td style="font-size:16px">' + detail.description + '</td><td style="white-space:nowrap">' + act + (eq ? '' : ' <button class="btn small red" data-del="' + i + '">버림</button>') + '</td></tr>';
        }).join('') + '</table>';
      if (G.ItemCat) G.ItemCat.wireBar(el, ist, render);
      if (G.ItemPin) G.ItemPin.wire(el, function () { render(); });
      // 유물은 작은 그림을 곁들인다 (images/relics/ID 가 있으면 그 그림)
      U.$$('[data-ic]', el).forEach(function (td) {
        var it = p.items[+td.dataset.ic], d = G.ITEM[it.id], rl = G.RELIC && G.RELIC[it.id], art = rl || d;
        if (it.id === 'photo' && G.Story && G.Story.photoPendant) { G.Story.photoPendant(td); return; }
        if (!art && (it.kind === 'evidence' || it.kind === 'clue')) art = { id: 'ev_' + (it.disc || it.sp), name: it.name || '해도', kind: 'book' };   // clue = 주점에서 산 증거품 (G.TavernRumor)   // 발견 증거품(해도·지도): 말아 둔 해도 그림
        if (art && A.relicArt) {
          var chain = rl ? G.Img.chain.relic(rl) : d ? G.Img.chain.item(d) : ['items/evidence_' + (it.disc || it.sp)];
          var cv = G.Img.make(chain, 96, 96, function () { return A.relicArt(art, 96, 96); }, { fit: 'contain' });
          cv.className = 'relic-ic'; td.appendChild(cv);
        }
      });
      U.$$('[data-med]', el).forEach(function (b) { b.onclick = function () { var it = p.items[+b.dataset.med]; if (it) { var n = R.useMedicine(it.id); if (n) UI.toast('건강을 ' + n + ' 회복했다.', 'heart'); render(); } }; });
      U.$$('[data-eq]', el).forEach(function (b) { b.onclick = function () { var it = p.items[+b.dataset.eq], d = G.ITEM[it.id]; p.equip[d.kind === 'weapon' ? 'weapon' : 'armor'] = it.id; if (G.Audio) G.Audio.sfx(d.kind === 'weapon' ? 'draw' : 'equip'); render(); }; });
      U.$$('[data-story-photo]', el).forEach(function (b) { b.onclick = function () { G.Story.showPhoto(); }; });
      U.$$('[data-read]', el).forEach(function (b) { b.onclick = async function () { await G.Disc.readRelic(p.items[+b.dataset.read]); render(); }; });
      U.$$('[data-del]', el).forEach(function (b) { b.onclick = async function () {
        var it = p.items[+b.dataset.del], nm = R.itemName(it);
        var warn = it.kind === 'evidence' ? '<br><span class="warn-text">발견을 보고할 때 건넬 증거품입니다. 버리면 후원자가 반만 믿어 사례금이 줄어듭니다.</span>'
          : R.isProof(it) ? '<br><span class="warn-text">「' + U.esc(G.DISC[it.disc].name) + '」 발견의 증거인 유물입니다. 버리면 증거가 모자라 사례금과 명성이 줄 수 있고, 다시 구할 수 없습니다.</span>'
          : G.RELIC && G.RELIC[it.id] ? '<br><span class="warn-text">다시 구할 수 없는 유물입니다. 시장에 팔면 금화 ' + U.num(G.Disc.relicValue(it)) + '닢을 받을 수 있습니다.</span>' : '';
        if (await UI.confirm(nm + (R.itemQty(it) > 1 ? ' 한 개를' : U.jx(nm, '을/를')) + ' 버리겠습니까?' + warn)) { R.removeItemObject(it); render(); }
      }; });
      if (G.ItemCat) {
        var bar = el.querySelector('.icf-bar'), table = el.querySelector('.items-tbl');
        // 입력하는 동안 그림과 단추를 다시 만들지 않는다. 장비·사용·버림은 원래 번호를 유지한다.
        var rows = Array.from(table.rows).slice(1), empty = table.insertRow().insertCell(), lines = [];
        empty.colSpan = 5; empty.className = 'muted';
        function filterItems(value) {
          query = value;
          var matches = G.ListSearch.matchFolded(query), count = 0;
          rows.forEach(function (row, i) {
            if (query && !lines[i]) {
              var c = row.cells;
              lines[i] = G.ListSearch.fold(c[1].textContent + ' ' + c[2].textContent + ' ' + c[3].textContent);
            }
            var hidden = !!query && !matches(lines[i]);
            if (row.hidden !== hidden) row.hidden = hidden;
            if (!hidden) count++;
          });
          empty.parentNode.hidden = count > 0;
          empty.textContent = query || ist.cat ? '조건에 맞는 소지품이 없습니다.' : '소지품이 없습니다.';
          bar.querySelector('.icf-count').textContent = count + '건';
        }
        G.ListSearch.wire(bar, function (value) { firstResult(el, table, bar); filterItems(value); }).value = query;
        filterItems(query);
      }
      if (scr) scr.scrollTop = y0;
      if (top && bar) firstResult(el, table, bar);
    }
    render();
  };

  PAGES.disc = function (el) {
    var s = S();
    var list = G.Disc.forVoyage(), mine = list.filter(function (d) { return G.Disc.foundByMe(d.id); });
    var html = '<div class="flex" style="margin-bottom:10px"><b style="font-size:20px">발견물 ' + mine.length + ' / ' + list.length + '</b><span class="right muted">해도 작성 ' + (G.State.chartPercent() * 100).toFixed(1) + '%</span></div>' + (G.Carto ? G.Carto.statusHtml() : '');
    var cats = Object.keys(G.DISC_CATS), regions = [], byId = {};
    list.forEach(function (d) {
      var region = byId[d.id] = G.Disc.regName(d) || '기타';
      if (regions.indexOf(region) < 0) regions.push(region);
    });
    regions.sort(function (a, b) { return a.localeCompare(b, 'ko'); });
    var filter = I._discSt || (I._discSt = { cat: '', region: '', status: 'mine', sort: 'cat' });
    function select(key, label, options) {
      return '<label class="ck-sortl">' + label + '<select data-disc-filter="' + key + '">' + options.map(function (o) {
        return '<option value="' + U.esc(o[0]) + '"' + (filter[key] === o[0] ? ' selected' : '') + '>' + U.esc(o[1]) + '</option>';
      }).join('') + '</select></label>';
    }
    el.innerHTML = html + frontierBoard() + '<div class="disc-filters">' + G.ListSearch.input('발견물', '이름·별칭·분야·지역 검색') +
      select('cat', '분야', [['', '전체']].concat(cats.map(function (k) { return [k, G.DISC_CATS[k]]; }))) +
      select('region', '지역', [['', '전체']].concat(regions.map(function (r) { return [r, r]; }))) +
      select('status', '상태', [['mine', '내 발견물'], ['pending', '미보고'], ['done', '보고·발표 완료'], ['all', '전체 (미발견 포함)']]) +
      select('sort', '정렬', [['cat', '분야별'], ['region', '지역별'], ['name', '이름순'], ['nameDesc', '이름 역순'], ['recent', '최근 발견순'], ['oldest', '오래된 발견순']]) +
      '<small class="disc-count" role="status"></small></div><div class="disc-results"></div>';
    var results = el.querySelector('.disc-results'), bar = el.querySelector('.disc-filters');
    // 검색 중에는 이 탭에서 한 번 만든 카드와 정렬 순서를 쓴다. 탭을 다시 열면 일지를 새로 읽는다.
    var cards = Object.create(null), lines = Object.create(null), sections = Object.create(null), sorted, order;
    function card(d) {
      if (cards[d.id]) return cards[d.id];
      var st = s.disc[d.id] || {};
      if (!st.me && !st.rival) return cards[d.id] = U.el('div', 'card off', '<b>？？？</b>');
      var name = '<b>' + U.esc(d.name) + '</b>' + (d.aka ? '<div class="muted" style="font-size:13px">' + U.esc(d.aka) + (s.nameBy && s.nameBy[d.id] === 'me' ? ' — 제독이 이름을 붙임' : '') + '</div>' : '');
      if (!st.me) return cards[d.id] = U.el('div', 'card off', name + '<div class="muted">' + U.esc(st.rival) + ' 발견</div>');
      var status = st.reported ? '보고 완료' : st.announced ? '발표 완료' : G.Disc.requiresReportContract(d) ? '미보고 · 후원자 계약 전용' : '미보고';
      var node = U.el('div', 'card', name + '<div class="muted" style="font-size:14px">' +
        G.DISC_CATS[d.cat] + ' · ' + U.esc(byId[d.id]) + '<br>' + status +
        (G.RELICS && G.RELICS[d.id] ? ' · 유물 ' + G.RELICS[d.id].length : '') + (st.left && st.left.length ? ' · 두고 온 것 있음' : '') + '</div>');
      node.dataset.d = d.id;
      return cards[d.id] = node;
    }
    function ordered(sort) {
      // 분야·지역은 묶음만 다르고 그 안의 순서는 같다.
      var key = sort === 'region' ? 'cat' : sort;
      if (key === order) return sorted;
      order = key;
      var empty = {};
      sorted = list.slice().sort(function (a, b) {
        var x = s.disc[a.id] || empty, y = s.disc[b.id] || empty;
        var known = Number(!!(y.me || y.rival)) - Number(!!(x.me || x.rival));
        if (known || !(x.me || x.rival)) return known;
        if (sort === 'nameDesc') return b.name.localeCompare(a.name, 'ko');
        if (sort !== 'name') {
          var diff = Number(!!y.me) - Number(!!x.me) || Number(!!y.rival) - Number(!!x.rival) ||
            (sort === 'recent' || sort === 'oldest' ? ((y.found || 0) - (x.found || 0)) * (sort === 'recent' ? 1 : -1) : 0);
          if (diff) return diff;
        }
        return a.name.localeCompare(b.name, 'ko');
      });
      return sorted;
    }
    var search = G.ListSearch.wire(bar, refresh);
    function render() {
      var groups = {}, count = 0, sort = filter.sort, query = search.value.trim();
      var matches = G.ListSearch.matchFolded(query);
      ordered(sort).forEach(function (d) {
        if (filter.cat && filter.cat !== d.cat || filter.region && filter.region !== byId[d.id]) return;
        var found = G.Disc.foundByMe(d.id), st = s.disc[d.id] || {}, done = st.reported || st.announced;
        // 이름이 물음표인 발견물은 검색으로도 알아낼 수 없다.
        if (query) {
          if (!st.me && !st.rival) return;
          if (!lines[d.id]) lines[d.id] = G.ListSearch.fold([d.name, d.aka, G.DISC_CATS[d.cat], byId[d.id]].join(' '));
          if (!matches(lines[d.id])) return;
        }
        var k = sort === 'region' ? byId[d.id] : sort === 'cat' ? d.cat : sort;
        var group = groups[k] || (groups[k] = { total: 0, found: 0, rows: [] });
        group.total++;
        if (found) group.found++;
        if (filter.status !== 'all' && (!found || filter.status === 'pending' && done || filter.status === 'done' && !done)) return;
        group.rows.push(card(d));
        count++;
      });
      bar.querySelector('.disc-count').textContent = count + '건';
      var next = [];
      (sort === 'cat' ? cats : sort === 'region' ? regions : [sort]).forEach(function (k) {
        var g = groups[k];
        if (!g || !g.rows.length) return;
        var title = sort === 'cat' ? G.DISC_CATS[k] : sort === 'region' ? k : bar.querySelector('[data-disc-filter="sort"]').selectedOptions[0].textContent;
        var section = sections[k] || (sections[k] = { heading: U.el('h4'), grid: U.el('div', 'cardgrid') });
        section.heading.innerHTML = U.esc(title) + ' <small class="muted">발견 ' + g.found + '/' + g.total + '</small>';
        G.ListSearch.showRows(section.grid, g.rows);
        next.push(section.heading, section.grid);
      });
      if (!next.length) next.push(U.el('p', 'muted', '조건에 맞는 발견물이 없습니다. ' +
        (query ? '이름이 공개된 발견물만 검색할 수 있습니다.' : '미발견 항목은 상태에서 「전체」를 고르면 볼 수 있습니다.')));
      G.ListSearch.showRows(results, next);
    }
    function refresh() { firstResult(el, results, bar); render(); }
    U.$$('select', bar).forEach(function (sel) {
      sel.onkeydown = function (ev) { ev.stopPropagation(); };
      sel.onchange = function () {
        filter[sel.dataset.discFilter] = sel.value;
        refresh();
      };
    });
    results.onclick = function (ev) {
      var c = ev.target.closest('[data-d]');
      if (c) G.Scenes.discoveryCard(G.DISC[c.dataset.d], 0);
    };
    render();
  };

  /** 개척 현황: 길마다 단계가 어디까지 열렸는지, 다음 목표는 무엇인지 */
  function frontierBoard() {
    if (!G.Frontier || !G.FRONTIERS) return '';
    var open = G.DISCOVERIES.filter(function (d) { return !G.Disc.foundByMe(d.id) && G.Disc.available(d); }).length;
    var h = '<div class="frboard"><div class="fr-title">개척 현황 <small class="muted">— 지금 단서를 들을 수 있는 미발견 발견물 ' + open + '곳. 앞 단계가 알려질수록 더 먼 곳, 더 무거운 발견물의 단서가 열립니다. 칸에 마우스를 올리면 다음 조건이 보입니다.</small></div>';
    ['home', 'east', 'west'].forEach(function (road) {
      var fs = G.Frontier.steps().filter(function (f) { return f.road === road; });
      h += '<div class="fr-row"><span class="fr-road">' + G.ROADS[road] + '</span><div class="fr-chips">' +
        fs.map(function (f, i) {
          var st = G.Frontier.status(f.id);
          return (i && road !== 'home' ? '<span class="fr-arrow">›</span>' : '') +
            '<div class="fr-chip lv' + st.lv + (st.t2 ? ' t2' : '') + (st.t3 ? ' t3' : '') + '" title="' + U.esc(st.next) + '"><b>' + f.name + '</b><small>' + st.label + ' · ' + st.found + '/' + st.total + '</small></div>';
        }).join('') + '</div></div>';
    });
    var goals = G.Frontier.goals();
    if (goals.length) h += '<div class="fr-goals">' + goals.map(function (g) { return '<div><b>' + G.ROADS[g.road] + ' 다음 목표 — 〈' + g.st.name + '〉</b> ' + U.esc(g.st.next) + '</div>'; }).join('') + '</div>';
    return h + '</div>';
  }
  I.frontierBoard = frontierBoard;

  PAGES.achv = function (el) { if (G.Achieve) G.Achieve.page(el); };
  function researchRoutes() {
    var routes = G.RESEARCH_CHAINS, D = G.Disc;
    var started = routes.filter(function (route) { return route.root.concat(route.ids).some(D.foundByMe); });
    if (!started.length) return '';
    var done = 0;
    var list = started.map(function (route) {
      var ids = route.root.concat(route.ids), found = ids.filter(D.foundByMe).length;
      if (found === ids.length) done++;
      var steps = ids.map(function (id) {
        var d = G.DISC[id], nm = U.esc(d.name);
        if (D.foundByMe(id)) return '<span class="ch-s ok">✓ ' + nm + '</span>';
        if (!d.chainStudy || !D.chainUnlocked(d)) return '<span class="ch-s lock">？？？</span>';
        return '<span class="ch-s hint">' + nm + (D.studied(d) ? ' (현장 조사)' : d.chainSource === 'tavern' ? ' (술집)' : ' (도서관)') + '</span>';
      });
      return '<div class="hint-item ch-row"><div class="flex"><span class="nm">' + U.esc(route.name) + '</span><span class="right muted">' + found + ' / ' + ids.length + '</span></div><div class="ch-steps">' + steps.join(' → ') + '</div></div>';
    });
    return '<details class="hint-item research-routes"><summary>연계 발견 진행 · ' + done + ' / ' + routes.length + '그룹 완료</summary>' + list.join('') + '</details>';
  }
  PAGES.hints = function (el) {
    var s = S(), ids = Object.keys(s.hints).filter(G.Disc.hasHint), routes = researchRoutes();
    if (!ids.length) { el.innerHTML = routes + '<div class="muted">아직 단서가 없습니다. 옛 유적·옛 보물·전설·지리는 도서관 사료에서, 자연·생물·민족은 술집의 소문에서, 교역품과 보물은 교역소 주인에게서, 그 밖에 후원자의 취향에 맞는 이야기는 후원자에게서 들을 수 있습니다. 같은 발견의 단서를 다른 곳에서 또 들으면 단서가 겹쳐(최대 4겹) 망루가 더 멀리서 알아채고 찾기가 쉬워집니다.</div>'; return; }
    el.innerHTML = routes + ids.map(function (id) {
      var d = G.DISC[id];
      var st = s.disc[id];
      var kind = d.chainStudy ? (G.Disc.studied(d) ? '현장 단서' : d.chainSource === 'tavern' ? '술집 수소문' : '기록 대조 필요') : G.CLUE && G.CLUE_NAME[G.Disc.clue(d)];
      return '<div class="hint-item" data-hid="' + id + '"><div class="flex"><span class="nm">' + d.name + '</span><span class="tag">' + G.DISC_CATS[d.cat] + '</span>' + (kind ? '<span class="tag">' + kind + '</span>' : '') + (st && st.rival ? '<span class="tag warn-text">' + U.esc(st.rival) + ' 선점</span>' : '') + (G.Disc.hintLv(id) > 1 ? '<span class="tag good-text">단서 ' + G.Disc.hintLv(id) + '겹</span>' : '') + '<span class="right muted" style="font-size:14px">' + G.Disc.hintSrcs(id).map(srcName).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(' · ') + '</span></div><div class="tx">' + U.esc(G.Disc.hintText(d)) + '</div></div>';
    }).join('');
    // 해도에서 「단서 보기」로 왔으면 그 단서로 내려가 잠깐 빛낸다 (I.focusHint)
    var fid = I.focusHint; I.focusHint = null;
    var it = fid && el.querySelector('.hint-item[data-hid="' + fid + '"]');
    if (it) { it.classList.add('hl'); setTimeout(function () { try { it.scrollIntoView({ block: 'center' }); } catch (e) { /* 옛 브라우저 */ } }, 30); }
  };
  /** 단서 하나를 수첩 「단서」에서 보여 준다 — 수첩이 열려 있으면(win.goTab) 그 수첩에서, 아니면 새로 연다 */
  I.showHint = function (id, win) {
    I.focusHint = id;
    if (win && win.goTab) { win.goTab('hints'); return null; }
    return I.open('hints');
  };
  I.srcName = function (src) { return srcName(src); };   // 해도에 표시할 단서 출처 (js/systems/explore.js X.markerInfo)
  function srcName(src) {
    if (!src) return '';
    var p = String(src).split(':');
    if (p[0] === 'resident') { var city = G.CITY_DATA[p[1].split('/')[0]]; return (city ? city.name + ' ' : '') + (p[2] || '주민'); }
    if (p[0] === 'book') { var b = G.BOOKS.filter(function (x) { return x.id === p[1]; })[0]; return b ? b.title : '책'; }
    if (src === 'harbor:wreck') return '항구의 난파선 소문';
    if (p[0] === 'tavern') return (G.CITY_DATA[p[1]] ? G.CITY_DATA[p[1]].name + ' ' : '') + '술집의 소문';
    if (p[0] === 'trade') return (G.CITY_DATA[p[1]] ? G.CITY_DATA[p[1]].name + ' ' : '') + '교역소';
    if (p[0] === 'monster') return (G.CITY_DATA[p[1]] ? G.CITY_DATA[p[1]].name + ' ' : '') + '괴물 목격 소식';
    if (p[0] === 'mate') return '동료의 이야기';
    if (p[0] === 'chain' && G.DISC[p[1]]) return '「' + G.DISC[p[1]].name + '」에서 이어진 실마리';
    if (p[0] === 'relic' && G.RELIC && G.RELIC[p[1]]) return '「' + G.RELIC[p[1]].name + '」에 적힌 이야기';
    var SRC = { sponsor: '후원자의 이야기', contract: '후원자 계약', rival: '경쟁자에게서', lookout: '망루·정찰대', bottle: '병 속 편지', hail: '지나가던 배',
      native: '원주민', nomad: '유목민', local: '고장 사람의 이야기', town: '거리의 마을 사람', lead: '큰 항로 이야기', story: '아버지의 자취', legacy: '선대의 연구 노트', witch: '점쟁이', monster: '항구의 괴물 목격 소식', ghost: '유령선의 항해 일지', map: '보물 지도 조각' };
    return SRC[p[0]] || '';
  }

  /** 계약·의뢰의 후원자 표. 원래 차례와 신뢰·성공 기록은 건드리지 않는다. */
  function sponsorList(el, ids) {
    var records = S().sponsors, key = '', desc = false;
    var rows = ids.filter(function (id) { return G.SPONSOR[id]; }).map(function (id) {
      var sp = G.SPONSOR[id], rel = records[id], city = G.CITY_DATA[sp.city];
      var name = G.Sponsor.holderName(sp), grade = G.POWER_NAME[sp.pw], label = G.cityName(city);
      // 도시 이름은 화면에 보이는 이름으로 정렬하되 원래 이름도 찾을 수 있게 한다.
      return { name: name, title: sp.title, city: label, power: sp.pw, grade: grade,
        text: G.ListSearch.fold([name, sp.title, city.name, grade, label !== city.name ? label : ''].join(' ')),
        trust: Math.round(rel.trust || 0), done: rel.done || 0 };
    });
    var columns = [['name', '후원자'], ['city', '도시'], ['power', '세력'], ['trust', '신뢰'], ['done', '성공']];
    var table = U.el('table', 'tbl sponsor-list');
    table.innerHTML = '<colgroup><col><col class="sponsor-city"><col span="3" class="sponsor-stat"></colgroup>' +
      '<thead><tr><td colspan="5"><div class="sponsor-tools">' +
      G.ListSearch.input('후원자', '이름·직함·도시·세력 검색') +
      '<label class="ck-sortl">세력 <select><option value="">전체</option>' +
      G.POWER_NAME.slice(1).reverse().map(function (grade) { return '<option>' + grade + '</option>'; }).join('') +
      '</select></label><button type="button" class="btn small">초기화</button><small role="status"></small></div></td></tr><tr>' +
      columns.map(function (col) {
        return '<th scope="col"' + (col[0] === 'trust' || col[0] === 'done' ? ' class="num"' : '') +
          '><button type="button" data-sort="' + col[0] + '" title="' + col[1] + ' 정렬">' + col[1] + '</button></th>';
      }).join('') + '</tr></thead><tbody></tbody>';
    el.appendChild(table);
    var bar = table.querySelector('.sponsor-tools'), power = bar.querySelector('select');
    var search = G.ListSearch.wire(bar, refresh), headers = U.$$('th button', table);
    function render() {
      var matches = G.ListSearch.matchFolded(search.value), grade = power.value;
      var shown = rows.filter(function (r) {
        return (!grade || r.grade === grade) && matches(r.text);
      });
      if (key) shown.sort(function (a, b) {
        var cmp = key === 'name' || key === 'city' ? a[key].localeCompare(b[key], 'ko') : a[key] - b[key];
        return (desc ? -cmp : cmp) || a.city.localeCompare(b.city, 'ko') || a.name.localeCompare(b.name, 'ko');
      });
      headers.forEach(function (b) {
        if (b.dataset.sort === key) b.parentNode.setAttribute('aria-sort', desc ? 'descending' : 'ascending');
        else b.parentNode.removeAttribute('aria-sort');
      });
      bar.querySelector('small').textContent = shown.length + ' / ' + rows.length + '명';
      if (shown.length) G.ListSearch.showRows(table.tBodies[0], shown.map(function (r) {
        if (!r.row) r.row = U.el('tr', '', '<td>' + U.esc(r.name) + ' <small class="muted">' + U.esc(r.title) + '</small></td><td>' +
          U.esc(r.city) + '</td><td>' + r.grade + '</td><td class="num">' + r.trust + '</td><td class="num">' + r.done + '</td>');
        return r.row;
      }));
      else table.tBodies[0].innerHTML = '<tr><td colspan="5" class="muted">조건에 맞는 후원자가 없습니다.</td></tr>';
    }
    function refresh() { firstResult(el, table.tBodies[0], table.tHead); render(); }
    table.tHead.onkeydown = function (e) {
      if (e.target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) e.stopPropagation();
    };
    headers.forEach(function (b) {
      b.onclick = function () {
        var next = b.dataset.sort;
        desc = next === key ? !desc : next !== 'name' && next !== 'city';
        key = next;
        refresh();
      };
    });
    power.onchange = refresh;
    power.onkeydown = function (e) { e.stopPropagation(); };
    bar.querySelector('button').onclick = function () { key = power.value = search.value = ''; refresh(); };
    render();
  }

  PAGES.contract = function (el, win) {
    var s = S(), k = s.contract;
    var html = '';
    if (k) {
      var sp = G.SPONSOR[k.sponsor], d = G.DISC[k.disc], tk = k.task;
      var due = { y: Math.floor(k.due / 10000), m: Math.floor(k.due / 100) % 100, d: k.due % 100 };
      html += '<h4 style="margin:0 0 8px">진행 중인 계약</h4><div class="kv"><div>후원자</div><div>' + G.Sponsor.holderName(sp) + ' (' + sp.title + ', ' + G.CITY_DATA[sp.city].name + ')</div>' +
        '<div>목적</div><div><b>' + U.esc(G.Errand.name(k)) + '</b>' + (k.small ? ' <span class="tag">작은 계약</span>' : '') + '</div><div>기한</div><div>' + U.fmtDate(due) + (U.dateNum(s.date) > k.due ? ' <span class="warn-text">(기한 초과)</span>' : '') + '</div>' +
        '<div>선금</div><div>' + U.num(k.advance) + '닢</div><div>성공 보수</div><div>' + U.num(k.reward) + '닢' + (tk && tk.fame ? ' · 명성 +' + G.Fame.mul(tk.kind === 'procure' ? 'tr' : 'ex', tk.fame) : '') + '</div>' +
        '<div>상태</div><div>' + (G.Errand.done(k) ? '<span class="good-text">' + G.Errand.status(k) + '</span>' : G.Errand.status(k)) + '</div></div>' +
        (tk && tk.kind !== 'confirm' ? '<div class="hint-item" style="margin-top:10px"><div class="tx">' + U.esc(tk.desc || '') + (sp && G.Sponsor.audienceNeed(sp) > s.player.fame ? ' (후원자를 만날 명성이 모자라면 집사에게 보고합니다)' : '') + '</div></div>' : d && !k.circ ? '<div class="hint-item" style="margin-top:10px"><div class="tx">' + U.esc(G.Disc.hintText(d)) + '</div></div>' : '') +
        (k.loan ? '<div class="muted" style="margin-top:6px;font-size:15px">빌린 배: ' + U.esc(k.loanName || '') + '호 — 정산할 때 돌려줍니다. 잃으면 배값을 물어야 합니다.</div>' : '') +
        (G.Plan && !tk && !G.Disc.foundByMe(k.disc) ? G.Plan.html(G.Plan.forContract()) : '');
    } else html += '<div class="muted">진행 중인 계약이 없습니다. 단서를 모아 왕궁이나 저택의 후원자를 찾아가 모험을 제안하십시오. 아직 이름이 없으면 후원자(또는 집사)에게 「작은 일거리」를 청해 해도 작성·물자 조달·소문 확인부터 시작할 수 있습니다.</div>';
    // 왕명 (js/systems/court.js)
    if (G.Princess) html += G.Princess.html();   // 국왕의 특명 — 사라진 왕녀
    if (G.Colony) html += G.Colony.html();       // 개척 도시
    if (G.Glory) html += G.Glory.html();         // 명예혁명 — 해협·런던·프랑스
    if (G.Sky) html += G.Sky.html();             // 하늘을 재는 사람들 — 나침반과 망원경
    if (G.Kongo) html += G.Kongo.html();         // 포르투갈과 콩고 — 강가의 돌기둥 · 주앙 1세의 세례
    if (G.Teppo) html += G.Teppo.html();         // 철포 삼백 자루 — 총 300을 사카이로
    if (G.Gyeonwoo) html += G.Gyeonwoo.html();   // 견우와 직녀 — 항주 → 사카이 → 한산도
    if (G.Court) html += G.Court.taskHtml();
    if (G.VoyagePlans) html += G.VoyagePlans.summaryHtml();
    if (G.Squads) html += G.Squads.html();   // 총독부·해적 본부의 상선대·해적단 (js/systems/squads.js)
    if (G.Firm) html += G.Firm.html();       // 제독의 무역회사 — 동맹항·교역로·경쟁사 (js/systems/firm.js)
    if (G.Lair) html += G.Lair.html();   // 해적의 소굴: 바다마다 무찌른 이름난 해적·찾은 소굴·손에 넣은 섬 (js/systems/pirate_lair.js)
    if (G.Escort) html += G.Escort.html();     // 상선 호위
    if (G.TreasureHunt) html += G.TreasureHunt.html();   // 조합의 보물 지도 — 「지도를 펼친다」
    if (G.LittlePrince) html += G.LittlePrince.html();   // 별에서 온 소년의 지도 (js/systems/littleprince.js)
    // 조합 의뢰
    var qs = G.Quest ? G.Quest.list() : [];
    html += '<div class="sep"></div><h4 style="margin:0 0 8px">맡은 조합 의뢰</h4>';
    if (qs.length) {
      html += '<table class="tbl"><tr><th>의뢰</th><th>종류</th><th>보고할 곳</th><th class="num">사례금</th><th class="num">남은 날</th></tr>' +
        qs.map(function (q) {
          var left = G.Quest.remain(q);
          var prog = q.kind === 'pirate' ? ' (' + (q.got || 0) + '/' + q.qty + ')' : q.kind === 'debt' ? (q.collected ? ' (받아 왔다)' : ' (' + G.CITY_DATA[q.at].name + '으로)') : '';
          return '<tr><td>' + U.esc(q.title) + prog + '</td><td>' + G.Quest.KINDS[q.kind].name + '</td><td>' + G.CITY_DATA[q.to].name + '</td><td class="num">' + U.num(q.pay) + '</td><td class="num' + (left < 3 ? ' warn-text' : '') + '">' + (left < 0 ? '지남' : left) + '</td></tr>';
        }).join('') + '</table>';
    } else html += '<div class="muted">맡은 의뢰가 없습니다. 조합에서 의뢰를 살펴보십시오.</div>';
    // 투자
    var inv = Object.keys(s.invest || {}).filter(function (id) { return s.invest[id].amt > 0; });
    if (inv.length) {
      html += '<div class="sep"></div><h4 style="margin:0 0 8px">출자한 교역소</h4><table class="tbl"><tr><th>도시</th><th class="num">낸 돈</th><th>등급</th><th class="num">쌓인 배당</th></tr>' +
        inv.sort(function (a, b) { return s.invest[b].amt - s.invest[a].amt; }).map(function (id) {
          var iv = s.invest[id];
          return '<tr><td>' + G.CITY_DATA[id].name + '</td><td class="num">' + U.num(iv.amt) + '</td><td>' + R.investLv(+id) + '등급</td><td class="num">' + U.num(Math.floor(iv.div)) + '</td></tr>';
        }).join('') + '</table>';
    }
    var met = Object.keys(s.sponsors || {});
    if (met.length) html += '<div class="sep"></div><h4 style="margin:0 0 8px">알고 지내는 후원자</h4>';
    el.innerHTML = html;
    if (met.length) sponsorList(el, met);
    var yard = G.Scenes.city.B.shipyard;
    if (yard && yard.researchNotes) yard.researchNotes(el, win);
  };

  /** 수첩 교역: 소비시장의 시대 수요 (js/systems/era.js) — 많이 찾는 것·덜 찾는 것·곧 오를 것 */
  function eraBox() {
    if (!G.Era) return '';
    var L = G.Era.list(), RN = G.REGIONS;
    var up = L.filter(function (x) { return x.hi >= 1.15; }).sort(function (a, b) { return b.hi - a.hi; }).slice(0, 8);
    var down = L.filter(function (x) { return x.lo <= 0.87; }).sort(function (a, b) { return a.lo - b.lo; }).slice(0, 5);
    var soon = L.filter(function (x) { return x.trend >= 0.15; }).sort(function (a, b) { return b.trend - a.trend; }).slice(0, 4);
    function chip(x, v, r, cls) { return '<span class="era-chip ' + cls + '" title="' + U.esc(x.note) + '">' + G.goodDot(x.g) + x.name + ' <small>×' + v.toFixed(2) + (r != null && x.hi - x.lo > 0.02 ? ' ' + (v === x.hi ? x.bestName : x.worstName) : '') + '</small></span>'; }
    return '<div class="era-box"><b>' + G.icon('scales') + ' 소비시장의 시대 수요 (' + S().date.y + '년)</b> <small class="muted">— 도시·지역과 시대에 따라 달라지는 소비 수요. 이름 위에 마우스를 올리면 까닭</small>' +
      (up.length ? '<div class="era-row"><span class="era-lbl up">많이 찾는다</span>' + up.map(function (x) { return chip(x, x.hi, x.best, 'up'); }).join('') + '</div>' : '') +
      (down.length ? '<div class="era-row"><span class="era-lbl down">덜 찾는다</span>' + down.map(function (x) { return chip(x, x.lo, x.worst, 'down'); }).join('') + '</div>' : '') +
      (soon.length ? '<div class="era-row"><span class="era-lbl soon">곧 오른다</span>' + soon.map(function (x) { return chip(x, x.hi + x.trend, null, 'soon'); }).join('') + '<small class="muted"> (10년 뒤)</small></div>' : '') + '</div>';
  }
  PAGES.politics = function (el) { if (G.Rel) G.Rel.page(el); };   // 유럽 나라들 사이의 관계 (js/systems/relations.js)
  PAGES.trade = function (el) {
    var s = S();
    var econ = G.Econ ? G.Econ.box() : '';
    if (G.TradeFleet) econ += G.TradeFleet.box();   // 교역 항로의 상선대 (js/systems/tradefleets.js)
    if (G.Company) econ = G.Company.box() + econ;   // 특허 회사: 계급·주식·회사 일 (js/systems/company.js)
    if (!G.Ledger || !G.Ledger.count()) { el.innerHTML = econ + eraBox() + '<div class="muted">아직 적어 둔 시세가 없습니다. 교역소에 들를 때마다 그 도시의 사는 값·파는 값이 이 수첩에 적힙니다.</div>'; return; }
    var rows = G.Ledger.table();
    var br = G.Ledger.bestRoute();
    var fads = G.Fad ? G.Fad.list() : [];
    function cell(b) { return b ? U.num(b.price) + ' <small class="muted">' + G.CITY_DATA[b.city].name + (b.age > 60 ? ' · ' + b.age + '일 전' : '') + '</small>' : '<span class="muted">—</span>'; }
    var html = '<div class="flex" style="margin-bottom:10px"><b style="font-size:18px">들러 본 교역소 ' + G.Ledger.count() + '곳의 기록</b>' +
      (br ? '<span class="right good-text">가장 남는 장사: ' + G.CITY_DATA[br.buy].name + '의 ' + G.GOOD[br.good].name + ' → ' + G.CITY_DATA[br.sell].name + ' (1통 +' + U.num(br.gain) + ')</span>' : '') + '</div>' +
      (fads.length ? '<div class="good-text" style="margin:-2px 0 10px;font-size:16px">' + G.icon('star') + ' 지금 유행: ' + fads.map(function (x) { return x.where + '의 <b>' + x.name + '</b> (값 ' + x.m + '배 · ' + x.left + '일 남음' + (x.src === 'me' ? '' : ' · ' + U.esc(x.why || '세상의 유행')) + ')'; }).join(' · ') + '</div>' : '') +
      econ + eraBox() +
      '<table class="tbl"><tr><th>교역품</th><th class="num">가장 싸게 사는 곳</th><th class="num">가장 비싸게 파는 곳</th><th class="num">1통 차익</th></tr>' +
      rows.map(function (r) {
        return '<tr><td>' + G.goodDot(r.id) + r.name + '</td><td class="num">' + cell(r.buy) + '</td><td class="num">' + cell(r.sell) + '</td><td class="num ' + (r.gain > 0 ? 'down' : '') + '">' + (r.gain != null ? (r.gain > 0 ? '+' : '') + U.num(r.gain) : '') + '</td></tr>';
      }).join('') + '</table>' +
      '<div class="muted" style="margin-top:8px;font-size:14px">' + G.Ledger.OLD + '일이 넘은 기록은 믿을 수 없어 빼고 보여 줍니다. 한 번에 많이 팔면 값이 떨어지니 여러 곳에 나누어 파십시오.</div>';
    el.innerHTML = html;
  };
  PAGES.log = function (el) {
    var s = S();
    el.innerHTML = '<div style="font-size:17px;line-height:1.75">' + s.log.slice().reverse().map(function (l) {
      var y = Math.floor(l.d / 10000), m = Math.floor(l.d / 100) % 100, d = l.d % 100;
      return '<div class="flex" style="align-items:flex-start;border-bottom:1px solid rgba(90,65,35,.15);padding:4px 0"><span class="muted" style="width:150px;flex:0 0 150px">' + y + '. ' + m + '. ' + d + '.</span><span>' + U.esc(l.t) + '</span></div>';
    }).join('') + '</div>';
  };

  PAGES.map = function (el, win) {
    el.innerHTML = '<div class="flex" style="margin-bottom:8px"><span class="muted">거듭 지나온 길이 자세해집니다: 윤곽 → 강 → 산 → 지형. 휠로 확대·축소하고 끌어서 옮깁니다.</span><span class="right muted">해도 작성 ' + (G.State.chartPercent() * 100).toFixed(1) + '%</span></div><div class="mapbox"></div>';
    G.ChartView.mount(el.querySelector('.mapbox'), { w: 1100, h: 560, onHint: function (id) { I.showHint(id, win); } });
    // 이어진 항로: 한 항구에서 출항해 다른 항구에 곧장 입항하면 자동항해가 열린다
    var list = G.Routes ? G.Routes.list() : [];
    var h = '<div class="sep"></div><h4 style="margin:0 0 6px">항로 경험 <small class="muted">— 한 항구에서 출항해 다른 항구에 곧장(다른 항구에 들르지 않고) 입항하면 두 항구 사이의 자동항해가 열립니다(오는 길도). 자동항해 중 손으로 몰면 풀리고, 다음 항구에 들어간 뒤 그 항구와 이어진 항로에서 다시 쓸 수 있습니다.</small></h4>';
    if (!list.length) h += '<div class="muted">아직 항구와 항구 사이를 오간 적이 없습니다. 익숙하지 않은 항로도 바닷길을 따라가지만(배속은 그대로) — 한 번 다녀오면 자동항해가 열립니다. 뭍에 막히면 바다를 눌러 돌아가야 합니다.</div>';
    else h += '<table class="tbl"><tr><th>항로</th><th class="num">오간 횟수</th><th class="num">가장 빠른 항해</th><th>자동항해</th></tr>' + list.map(function (r) {
      return '<tr' + (r.open ? ' class="sel"' : '') + '><td><b>' + G.CITY_DATA[r.a].name + ' – ' + G.CITY_DATA[r.b].name + '</b>' + (r.long ? ' <small class="muted">장거리</small>' : '') + '</td><td class="num">' + r.n + '번</td><td class="num">' + (r.best ? r.best + '일' : '—') + '</td><td>' + (r.open ? '<span class="tag">열림</span>' : '<span class="muted">' + (r.need - r.n) + '번 더</span>') + '</td></tr>';
    }).join('') + '</table>';
    el.insertAdjacentHTML('beforeend', h);
  };

  // ---------------------------------------------------------------- parchment sea chart (2D)
  /** 탐사 단계에 맞춰 그리는 양피지 해도. 작은 지도도 같은 판을 쓴다. */
  I.chartTerrain = function (w, h, box) { return G.ChartArt.terrain(w, h, box); };
  /** draws the explored chart. opts: {lon0, lat0, lon1, lat1, marks:[{lon,lat,color,label}], ship:{lon,lat,heading}, labels:true 이면 도시 이름} */
  I.chartCanvas = function (w, h, opts) {
    opts = opts || {};
    var box = { lon0: opts.lon0 != null ? opts.lon0 : -180, lon1: opts.lon1 != null ? opts.lon1 : 180, lat0: opts.lat0 != null ? opts.lat0 : -75, lat1: opts.lat1 != null ? opts.lat1 : 80, reveal: !!opts.reveal };
    var cv = I.chartTerrain(w, h, box), ctx = cv.getContext('2d');
    G.ChartArt.finish(ctx, w, h);
    I.chartOverlay(ctx, w, h, box, opts);
    // vignette border
    var g2 = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.max(w, h) * 0.7);
    g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(90,60,20,.35)'); ctx.fillStyle = g2; ctx.fillRect(0, 0, w, h);
    return cv;
  };
  /** 해도 위의 도시·표식·배 (작은 지도용 — 이름은 labels:true일 때만) */
  I.chartOverlay = function (ctx, w, h, box, opts) {
    var s = S(), lon0 = box.lon0, lon1 = box.lon1, lat0 = box.lat0, lat1 = box.lat1;
    if (opts.layers) {
      opts.layers.ground.drawImage(ctx.canvas, 0, 0);
      ctx.clearRect(0, 0, w, h);
    }
    var currentCity = !opts.ship && s.loc.mode === 'city' ? G.CITY_DATA[s.loc.city] : null, positionMarked = false;
    function px(lon, lat) {
      // 날짜 변경선을 걸친 작은 해도에도 맞은편 경도의 항구·단서를 표시한다.
      var dx = lon - lon0;
      if (lon0 < -180 || lon1 > 180) dx = G.Geo.wrapLon(lon - (lon0 + lon1) / 2) + (lon1 - lon0) / 2;
      return [dx / (lon1 - lon0) * w, (lat1 - lat) / (lat1 - lat0) * h];
    }
    var fs = Math.max(9, Math.round(w / 110));
    ctx.font = fs + 'px ' + getComputedStyle(document.body).fontFamily;
    s.known.forEach(function (id) {
      var c = G.CITY_DATA[id]; if (!c || !R.cityExists(c)) return;
      var p = px(c.lon, c.lat); if (p[0] < 0 || p[0] > w || p[1] < 0 || p[1] > h) return;
      var here = c === currentCity;
      var radius = G.ChartView.drawCity(ctx, c, p[0], p[1], G.FX.chart.city.miniScale, false, here);
      if (here) positionMarked = true;
      if (opts.labels === true && (c.size >= 3 || w > 900)) { ctx.fillStyle = 'rgba(40,25,10,.85)'; ctx.fillText(c.name, p[0] + radius + 2, p[1] - 3); }
    });
    (opts.marks || []).forEach(function (m) {
      var p = px(m.lon, m.lat); ctx.strokeStyle = m.color || '#b01e1e'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(p[0] - 6, p[1] - 6); ctx.lineTo(p[0] + 6, p[1] + 6); ctx.moveTo(p[0] + 6, p[1] - 6); ctx.lineTo(p[0] - 6, p[1] + 6); ctx.stroke();
      if (m.label) { ctx.fillStyle = m.color || '#b01e1e'; ctx.fillText(m.label, p[0] + 8, p[1] + 4); }
    });
    var shipPos = opts.ship || (s.loc.mode !== 'city' ? s.loc : G.CITY_DATA[s.loc.city]);
    I.chartMarks(ctx, px, fs, lon1 - lon0, w, h, shipPos, opts);
    if (shipPos && !positionMarked) {
      var sp = px(shipPos.lon, shipPos.lat);
      ctx.fillStyle = '#1e3552'; ctx.strokeStyle = '#f2e7cc'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sp[0], sp[1], 5, 0, 7); ctx.fill(); ctx.stroke();
    }
  };
  /** 망루·정찰대가 본 연기 물음표와 계약 목표 부근을 해도에 그린다. */
  I.chartMarks = function (ctx, px, fs, spanLon, w, h, shipPos, opts) {
    var s = S(), drawn = [];   // 해도에서 가리키거나 누를 문양의 중심.
    opts = opts || {};
    var mist = opts.layers && opts.layers.mist;
    if (mist) mist.clearRect(0, 0, w, h);
    if (!opts.noMarks && G.Explore && shipPos) {
      var f = G.FX.discoverySign, radius = G.DiscoverySign.chartRadius(U.clamp(fs * f.chartScale, f.chartMin, f.chartMax));
      G.Explore.markers(shipPos.lon, shipPos.lat, 'sea').forEach(function (m) {
        var p = px(G.Geo.wrapLon(m.lon), m.lat); if (p[0] < -radius || p[0] > w + radius || p[1] < -radius || p[1] > h + radius) return;
        drawn.push({ m: m, x: p[0], y: p[1], radius:radius });
        G.DiscoverySign.drawChart(mist || ctx, m.d, p[0], p[1], radius);
      });
    }
    if (mist) mist.canvas.hidden = drawn.length === 0;
    if (s.contract && !opts.noTarget && s.contract.task && s.contract.task.kind === 'survey' && !s.contract.task.done) {
      var sv = px(s.contract.task.lon, s.contract.task.lat);
      ctx.strokeStyle = 'rgba(30,80,150,.85)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(sv[0], sv[1], 12, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
    if (s.contract && !opts.noTarget) {
      var dd = G.DISC[s.contract.disc], at = G.Disc.position(dd);
      if (dd && at && dd.how !== 'trade' && !(at.lat === 0 && at.lon === 0) && G.Disc.hasHint(dd.id) &&
          !drawn.some(function (q) { return q.m.d.id === dd.id; })) {
        var tp = px(at.lon, at.lat);
        ctx.strokeStyle = 'rgba(176,30,30,.8)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(tp[0], tp[1], 14, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    return drawn;
  };
  I.invalidateLand = function () { landRaster = null; };

  // ---------------------------------------------------------------- settings / system
  PAGES.menu = function (el, win) {
    var s = S(), st = s.settings;
    G.Keys.ensure(st);
    G.State.rememberSettings(st);
    var kl = function (a) { return G.Keys.label(a, st); };
    var resAuto = !(typeof st.res === 'number' && st.res > 0), fxAuto = st.fx !== 'full' && st.fx !== 'lite', perfText = G.Perf ? G.Perf.describe() : '';
    var diffName = { easy: '쉬움', normal: '보통', original: '엄격 규칙', hell: '헬' }[st.diff] || st.diff;
    el.innerHTML = '<div class="flex" style="gap:12px">' +
      (st.diff === 'easy' ? '<button class="btn navy" data-act="save">항해 일지 기록</button>' : '') +
      '<button class="btn" data-act="title">타이틀로 돌아가기</button>' + (G.Credits ? '<button class="btn ghost" data-act="credits">만든 사람들 · 출처</button>' : '') + '</div><div class="sep"></div>' +
      '<div class="kv" style="grid-template-columns:160px 1fr;align-items:center">' +
      '<div>난이도</div><div>' + diffName + ' <small class="muted">(' + (st.diff === 'hell' ? '자동 저장 없음 · 저장은 모국·작위를 받은 나라의 여관에서만' : st.diff === 'original' ? '저장은 모국 도시의 여관에서만' : st.diff === 'easy' ? '어디서나 저장 가능' : '저장은 여관에서') + ')</small></div>' +
      '<div>효과음</div><div><input type="range" min="0" max="100" data-k="sound" value="' + Math.round((st.sound != null ? st.sound : 0.5) * 100) + '"></div>' +
      '<div>음악</div><div><input type="range" min="0" max="100" data-k="music" value="' + Math.round((st.music != null ? st.music : 0.35) * 100) + '"></div>' +
      (UI.fs && UI.fs.can() ? '<div>전체 화면</div><div><div class="opt-row"><div class="opt' + (UI.fs.on() ? ' on' : '') + '" data-fs="1">켬</div><div class="opt' + (UI.fs.on() ? '' : ' on') + '" data-fs="0">끔</div></div>' +
        '<small class="muted">F11로도 켜고 끕니다. 게임이 켠 전체 화면에서는 마우스를 맨 위로 올려도 브라우저 메뉴가 내려오지 않습니다.</small></div>' : '') +
      // 화질·그림 효과: 고르지 않았으면 「자동」 — 이 기기에서 잰 그리기 속도에 맞춘다 (js/core/perf.js)
      '<div>화질</div><div><div class="opt-row"><div class="opt' + (resAuto ? ' on' : '') + '" data-res="auto">자동</div><div class="opt' + (!resAuto && st.res < 1 ? ' on' : '') + '" data-res="0.7">빠름</div><div class="opt' + (!resAuto && st.res >= 1 ? ' on' : '') + '" data-res="1">보통</div></div>' +
        (perfText ? '<small class="muted">' + U.esc(perfText) + '</small>' : '') + '</div>' +
      '<div>그림 효과</div><div><div class="opt-row"><div class="opt' + (fxAuto ? ' on' : '') + '" data-fxq="auto">자동</div><div class="opt' + (st.fx === 'full' ? ' on' : '') + '" data-fxq="full">가득</div><div class="opt' + (st.fx === 'lite' ? ' on' : '') + '" data-fxq="lite">가볍게</div></div>' +
        '<small class="muted">가볍게: 3D 배의 그림자와 촘촘히 그리기, 바다·육지의 숲·바위 미니어처를 줄입니다. 화면이 끊기거나 기기가 뜨거울 때 고르십시오. 자동은 느린 기기에서 배의 그림자와 촘촘히 그리기만 줄이고 산과 숲은 그대로 그립니다.</small></div>' +
      (G.Display ? G.Display.panelHtml() : '') +   // 글자 크기(DEFAULT·제안값)·글꼴·렌더링 (js/ui/display.js, 2026-10-18)
      '<div>자동 저장</div><div class="opt-row"><div class="opt' + (st.autosave !== false ? ' on' : '') + '" data-as="1">켬</div><div class="opt' + (st.autosave === false ? ' on' : '') + '" data-as="0">끔</div></div>' +
      '<div>일지를 파일로도</div><div><div class="opt-row"><div class="opt' + (st.saveFile ? ' on' : '') + '" data-sf="1">켬</div><div class="opt' + (!st.saveFile ? ' on' : '') + '" data-sf="0">끔</div></div>' +
        '<small class="muted">여관·자택에서 일지를 기록할 때 같은 일지를 파일(.json)로도 내려받습니다. 브라우저를 닫을 때 사이트 데이터를 지우는 설정이거나 PC 정리 프로그램이 인터넷 사용 흔적을 지우면 브라우저 안의 일지가 사라지니, 그럴 때는 켜 두고 「항해 일지 불러오기 → 파일에서 불러오기」로 이어 가십시오.</small></div>' +
      '<div>일기토 먹방울</div><div class="opt-row"><div class="opt' + (st.duelInk !== false ? ' on' : '') + '" data-ink="1">켬</div><div class="opt' + (st.duelInk === false ? ' on' : '') + '" data-ink="0">끔</div></div>' +
      '<div>전투 화면 흔들림·번쩍임</div><div class="opt-row"><div class="opt' + (st.shake !== false ? ' on' : '') + '" data-sh="1">켬</div><div class="opt' + (st.shake === false ? ' on' : '') + '" data-sh="0">끔</div></div>' +
      '<div>발견 소식을 가족 편지로 받기</div><div class="opt-row"><div class="opt' + (st.discoveryLetters ? ' on' : '') + '" data-dsl="1">켬</div><div class="opt' + (!st.discoveryLetters ? ' on' : '') + '" data-dsl="0">끔</div></div>' +
      '<div>발견 때 부하들의 수다</div><div class="opt-row"><div class="opt' + (st.banter !== false ? ' on' : '') + '" data-bt="1">켬</div><div class="opt' + (st.banter === false ? ' on' : '') + '" data-bt="0">끔</div></div>' +
      '<div>알림</div><div><div class="opt-row">' + [['normal', '보통 크기'], ['small', '작게']].map(function (o) { return '<div class="opt' + ((st.noticeSize || 'normal') === o[0] ? ' on' : '') + '" data-nsz="' + o[0] + '">' + o[1] + '</div>'; }).join('') + '</div>' +
        '<div class="opt-row" style="margin-top:4px">' + [['auto', '장면에 맞춰'], ['top', '늘 위'], ['bottom', '늘 아래']].map(function (o) { return '<div class="opt' + ((st.noticePos || 'auto') === o[0] ? ' on' : '') + '" data-npos="' + o[0] + '">' + o[1] + '</div>'; }).join('') + '</div>' +
        '<div class="opt-row" style="margin-top:4px"><div class="opt' + (!st.noticeHideLine ? ' on' : '') + '" data-nhl="0">여느 소식도 띄움</div><div class="opt' + (st.noticeHideLine ? ' on' : '') + '" data-nhl="1">큰 일만 띄움</div></div>' +
        '<small class="muted">기본은 왼쪽 빈 공간에 표시합니다. 알림을 끌어서 옮기면 이 기기에 위치를 기억하며, 오른쪽 클릭으로 기본 위치로 되돌립니다. 그냥 누르면 닫힙니다. 대화 중 소식은 모아 두었다가 끝나면 띄우며, 지난 소식은 윗줄 왼쪽 나침반에 남습니다.</small></div>' +
      '<div>항해 상태판</div><div><div class="opt-row"><div class="opt' + (!st.statusOpen ? ' on' : '') + '" data-sop="0">한 줄로 접기</div><div class="opt' + (st.statusOpen ? ' on' : '') + '" data-sop="1">늘 펼침</div></div>' +
        '<small class="muted">접으면 목적지·도착·보급 한 줄만 — 마우스를 올리거나 누르면 속력·진로·항해 날수까지 펼칩니다.</small></div>' +
      '<div>바다의 방향키</div><div><div class="opt-row"><div class="opt' + (st.keyMode !== 'helm' ? ' on' : '') + '" data-km="dir">방위로 가기</div><div class="opt' + (st.keyMode === 'helm' ? ' on' : '') + '" data-km="helm">손으로 키 잡기</div></div>' +
        '<small class="muted">' + (st.keyMode === 'helm' ? kl('up') + ' 누르는 동안 나아감 · ' + kl('left') + '/' + kl('right') + ' 뱃머리 돌리기 · ' + kl('down') + ' 멈춤 · ' + kl('confirmAlt') + ' 순항/정지' : kl('up') + ' 북 · ' + kl('down') + ' 남 · ' + kl('left') + ' 서 · ' + kl('right') + ' 동 (두 키 동시 입력은 대각선) · ' + kl('confirmAlt') + ' 정지') + '</small></div>' +
      '<div>마우스 따라가기</div><div><div class="opt-row"><div class="opt' + (st.mouseFollow ? ' on' : '') + '" data-mf="1">켬</div><div class="opt' + (!st.mouseFollow ? ' on' : '') + '" data-mf="0">끔</div></div>' +
        '<small class="muted">바다·육상 탐험 — 켜면 가려는 쪽을 한 번 누른 뒤로는 마우스를 옮기는 대로 방향을 틉니다 · 끄면 누른 곳까지 갑니다 · 수첩 옆 단추나 ' + kl('mouseFollow').replace(/^(왼쪽|오른쪽) /, '') + '로도 바꿉니다</small></div>' +
      '<div>조작 감도</div><div><div class="opt-row">' + [['slow', '느리게'], ['normal', '보통'], ['fast', '빠르게']].map(function (o) { return '<div class="opt' + (G.Ctrl.sensId() === o[0] ? ' on' : '') + '" data-cs="' + o[0] + '">' + o[1] + '</div>'; }).join('') + '</div>' +
        '<small class="muted">' + ({ slow: '마우스를 옮겨도 뱃머리·발걸음이 천천히 따라 돌고, 커서 떨림과 작은 움직임은 무시합니다 · 방향키로 도는 것도 느리게', normal: '마우스를 옮기면 침로가 부드럽게 따라 돕니다', fast: '마우스를 옮기면 곧바로 그쪽으로 · 방향키로 도는 것도 빠르게 (예전 손맛)' })[G.Ctrl.sensId()] + '</small></div>' +
      '<div>입항·성문 물음</div><div><div class="opt-row">' + [['notify', '알림만'], ['stop', '멈췄을 때만 묻기'], ['ask', '항상 묻기']].map(function (o) { return '<div class="opt' + (G.Ctrl.portAsk() === o[0] ? ' on' : '') + '" data-pa="' + o[0] + '">' + o[1] + '</div>'; }).join('') + '</div>' +
        '<small class="muted">' + ({ notify: '항구·성문 곁을 지나면 창 없이 알리기만 합니다 — 들어가려면 ' + kl('confirm') + '나 「입항」·「도시에 들어간다」 단추', stop: '지나갈 때는 알리기만 하고, 그 곁에 멈춰 서면 들어갈지 묻습니다', ask: '항구·성문 곁에 닿을 때마다 들어갈지 묻습니다 (예전 방식)' })[G.Ctrl.portAsk()] + '</small></div>' +
      '<div>맞바람 지그재그</div><div><div class="opt-row">' + [['off', '곧게 가기'], ['open', '먼바다에서만'], ['on', '언제나']].map(function (o) { return '<div class="opt' + (G.Ctrl.tackMode() === o[0] ? ' on' : '') + '" data-tk="' + o[0] + '">' + o[1] + '</div>'; }).join('') + '</div>' +
        '<small class="muted">' + ({ off: '자동항해·침로가 맞바람이어도 좌우로 꺾지 않고 곧게 갑니다 — 맞바람이라 느린 것은 같고, 도착하는 날도 지그재그와 같습니다', open: '사방이 트인 먼바다에서만 좌우로 번갈아 거슬러 오르고, 뭍·섬이 가까우면 곧게 갑니다', on: '맞바람이면 언제나 좌우로 번갈아 거슬러 오릅니다 (예전 방식 — 해안 가까이에서는 다리가 뭍에 걸릴 수 있습니다)' }[G.Ctrl.tackMode()]) + '</small></div>' +
      '<div>키보드 설정</div><div><div class="keybind-grid">' + G.Keys.actions.map(function (a, ai, all) {
        var head = a.group === 'notebook' && !(all[ai - 1] && all[ai - 1].group === 'notebook') ?
          '<div class="keybind-sub"><b>수첩 탭 바로가기</b><small>기본은 없음 — 정해 두면 수첩이 닫혀 있을 때는 그 탭으로 열고, 열려 있을 때는 그 탭으로 넘어갑니다</small></div>' : '';
        var none = !st.keys[a.id];
        return head + '<div class="keybind-row' + (none ? ' none' : '') + '"><span><b>' + U.esc(a.label) + '</b><small>' + U.esc(a.desc) + '</small></span>' +
          (a.optional && !none ? '<button class="btn small ghost keybind-clr" data-keyclr="' + a.id + '" title="이 단축키를 뺍니다">빼기</button>' : '') +
          '<button class="btn small keybind-btn" data-keyact="' + a.id + '">' + U.esc(G.Keys.label(a.id, st)) + '</button></div>';
      }).join('') + '</div><div class="flex" style="gap:8px;margin-top:8px"><button class="btn small ghost" data-act="keyreset">기본 키로 되돌리기</button><small class="muted">바꿀 항목을 누른 뒤 새 키를 누르십시오. 이미 쓰는 키를 고르면 두 항목의 키가 서로 바뀝니다. 수첩 단축키는 「빼기」로 뺄 수 있습니다(키를 기다릴 때 Delete도 뺍니다).</small></div></div>' +
      '</div>';
    U.$$('input[type=range]', el).forEach(function (r) { r.oninput = function () { st[r.dataset.k] = r.value / 100; G.State.rememberSettings(st); if (G.Audio) G.Audio.setVolume(); }; });
    U.$$('[data-fs]', el).forEach(function (o) { o.onclick = function () { var want = o.dataset.fs === '1'; (want === UI.fs.on() ? Promise.resolve() : want ? UI.fs.enter() : UI.fs.exit()).then(function () { setTimeout(function () { PAGES.menu(el, win); }, 120); }); }; });
    U.$$('[data-res]', el).forEach(function (o) { o.onclick = function () {
      if (o.dataset.res === 'auto') G.State.forgetSetting(st, 'res'); else { st.res = +o.dataset.res; G.State.rememberSettings(st); }
      G.Game.fit(); G.Game.applyFx(); PAGES.menu(el, win);
    }; });
    U.$$('[data-fxq]', el).forEach(function (o) { o.onclick = function () {
      if (o.dataset.fxq === 'auto') G.State.forgetSetting(st, 'fx'); else { st.fx = o.dataset.fxq === 'lite' ? 'lite' : 'full'; G.State.rememberSettings(st); }
      G.Game.applyFx(); PAGES.menu(el, win);
    }; });
    if (G.Display) G.Display.bind(el, function () { PAGES.menu(el, win); });
    U.$$('[data-as]', el).forEach(function (o) { o.onclick = function () { st.autosave = o.dataset.as === '1'; PAGES.menu(el, win); }; });
    U.$$('[data-sf]', el).forEach(function (o) { o.onclick = function () { st.saveFile = o.dataset.sf === '1'; G.State.rememberSettings(st); PAGES.menu(el, win); }; });
    U.$$('[data-ink]', el).forEach(function (o) { o.onclick = function () { st.duelInk = o.dataset.ink === '1'; PAGES.menu(el, win); }; });
    U.$$('[data-sh]', el).forEach(function (o) { o.onclick = function () { st.shake = o.dataset.sh === '1'; PAGES.menu(el, win); }; });
    U.$$('[data-dsl]', el).forEach(function (o) { o.onclick = function () { st.discoveryLetters = o.dataset.dsl === '1'; G.State.rememberSettings(st); PAGES.menu(el, win); }; });
    U.$$('[data-bt]', el).forEach(function (o) { o.onclick = function () { st.banter = o.dataset.bt === '1'; PAGES.menu(el, win); }; });
    U.$$('[data-nsz]', el).forEach(function (o) { o.onclick = function () { st.noticeSize = o.dataset.nsz; G.State.rememberSettings(st); if (UI.noticeSettings) UI.noticeSettings(); UI.toast('알림을 이 크기로 띄웁니다.', 'info', 2600, { tier: 'line' }); PAGES.menu(el, win); }; });
    U.$$('[data-npos]', el).forEach(function (o) { o.onclick = function () { st.noticePos = o.dataset.npos; G.State.rememberSettings(st); if (UI.noticeSettings) UI.noticeSettings(); PAGES.menu(el, win); }; });
    U.$$('[data-nhl]', el).forEach(function (o) { o.onclick = function () { st.noticeHideLine = o.dataset.nhl === '1'; G.State.rememberSettings(st); PAGES.menu(el, win); }; });
    U.$$('[data-sop]', el).forEach(function (o) { o.onclick = function () { st.statusOpen = o.dataset.sop === '1'; G.State.rememberSettings(st); if (UI.noticeSettings) UI.noticeSettings(); PAGES.menu(el, win); }; });
    U.$$('[data-km]', el).forEach(function (o) { o.onclick = function () { st.keyMode = o.dataset.km; PAGES.menu(el, win); }; });
    U.$$('[data-mf]', el).forEach(function (o) { o.onclick = function () { st.mouseFollow = o.dataset.mf === '1'; PAGES.menu(el, win); }; });
    U.$$('[data-cs]', el).forEach(function (o) { o.onclick = function () { st.ctrlSens = o.dataset.cs; PAGES.menu(el, win); }; });
    U.$$('[data-pa]', el).forEach(function (o) { o.onclick = function () { st.portAsk = o.dataset.pa; PAGES.menu(el, win); }; });
    U.$$('[data-tk]', el).forEach(function (o) { o.onclick = function () { st.tackMode = o.dataset.tk; PAGES.menu(el, win); }; });
    U.$$('[data-keyact]', el).forEach(function (o) { o.onclick = function () {
      var action = o.dataset.keyact, old = o.textContent;
      o.textContent = '새 키를 누르세요…'; o.dataset.waitKey = '1'; o.classList.add('navy');
      var off = UI.pushKey(function (e) {
        if (e.repeat) return true;
        var code = G.Keys.code(e); if (!code) return true;
        if ((code === 'Delete' || code === 'Backspace') && G.Keys.optional(action)) { G.Keys.clear(st, action); off(); G.State.rememberSettings(st); PAGES.menu(el, win); return true; }
        var r = G.Keys.bind(st, action, code);
        if (r && r.blocked) { var ba = G.Keys.action(r.blocked); UI.toast('그 키는 「' + (ba ? ba.label : r.blocked) + '」에 쓰고 있어 바꿀 수 없습니다 — 다른 키를 고르십시오.', 'info', 3600); }
        off(); G.State.rememberSettings(st); PAGES.menu(el, win); return true;
      });
      o.onblur = function () { if (o.isConnected && o.dataset.waitKey === '1') {   // 글자로 견주지 않는다 — 영어 화면에서는 「새 키를 누르세요…」가 옮겨져 있다 (2026-11-12 영어 QA)
        delete o.dataset.waitKey; off(); o.textContent = old; o.classList.remove('navy'); } };
    }; });
    U.$$('[data-keyclr]', el).forEach(function (o) { o.onclick = function () { G.Keys.clear(st, o.dataset.keyclr); G.State.rememberSettings(st); PAGES.menu(el, win); }; });
    var kr = el.querySelector('[data-act=keyreset]'); if (kr) kr.onclick = function () { G.Keys.reset(st); PAGES.menu(el, win); };
    var sv = el.querySelector('[data-act=save]'); if (sv) sv.onclick = async function () { await I.saveMenu(); };
    var cr = el.querySelector('[data-act=credits]'); if (cr) cr.onclick = function () { G.Credits.open(); };   // js/ui/credits.js
    el.querySelector('[data-act=title]').onclick = async function () {
      if (await UI.confirm('저장하지 않은 진행은 사라집니다. 타이틀로 돌아가겠습니까?')) { win.close(null); UI.fade(function () { G.Game.go('title'); }); }
    };
  };

  I.saveMenu = async function () {
    var opts = [];
    G.State.JOURNAL_SLOTS.forEach(function (slot, i) { var m = G.State.meta(slot); opts.push({ label: '여관 일지 ' + (i + 1) + (m ? ' — ' + U.esc(m.name) + ' · ' + m.date + ' · ' + U.esc(m.place) : ' — (비어 있음)'), value: slot, icon: 'book' }); });
    var slot = await UI.choose('항해 일지에 기록', opts, { width: 760 });
    if (slot == null) return false;
    var no = G.State.JOURNAL_SLOTS.indexOf(slot) + 1;
    if (G.State.meta(slot) && !(await UI.confirm('여관 일지 ' + no + '에 덮어쓰겠습니까?'))) return false;
    var r = await G.State.saveAsync(slot);
    if (r.ok) {
      // 저장 알림은 「1480년 5월 1일 이강희 리스본 저장되었습니다.」 한 줄만 (사용자 요청 2026-11-07)
      UI.toast(G.State.savedLine(r.meta || G.State.meta(slot)), 'book', 4000, { tier: 'big' });   // 여느 소식(한 줄 접힘)이 아니라 끝까지 보이게
      // 「여관 일지를 파일로도 남기기」를 켰으면 같은 일지를 파일로도 내려받는다 — 브라우저가 닫을 때 사이트 데이터를 지워도 남게
      if (G.Game.state.settings && G.Game.state.settings.saveFile) { try { G.State.exportSlot(r.slot || slot); } catch (e) { console.warn(e); } }
    }
    else if (await UI.confirm('기록하지 못했습니다 — ' + r.msg + '<br>지금 진행을 파일로 내려받아 둘까요?', '파일로 내려받기', '그만둔다', '항해 일지')) {
      // 브라우저에 남기지 못했어도 파일로는 남긴다
      var nm = G.State.exportNow();
      UI.toast(nm ? '일지를 내려받았습니다: ' + nm : '내려받지도 못했습니다. 브라우저 설정에서 이 사이트의 저장을 허용해 주십시오.', 'save', 7000);
      return !!nm;
    }
    return r.ok;
  };
})(window.G = window.G || {});
