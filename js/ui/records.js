/* 증거·역사 소식은 자동으로 화면을 덮지 않고 상단의 새 기록 배지에 모은다. */
(function (G) {
  'use strict';
  var R = G.Records = {}, U = G.U, view = null;
  function state() { return G.Game && G.Game.state; }
  function store() {
    var s = state(); if (!s) return null;
    if (!s.noticeRecords || !Array.isArray(s.noticeRecords.items)) s.noticeRecords = { seq: 0, items: [] };
    return s.noticeRecords;
  }
  function plain(t) { return String(t == null ? '' : t).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''); }
  var histories = {
    world:   { name: '세계 정세', hint: '실제 역사에 따른 사건과 세계 정세' },
    rival:   { name: '라이벌', hint: '라이벌의 출항과 탐험, 발견 발표' },
    player:  { name: '내가 만든 역사', hint: '내가 연 항로와 최초 발표, 의뢰와 활동' },
    changed: { name: '변화된 역사', hint: '실제 역사와 다른 결말과 그 뒤에 이어진 변화' }
  };
  var types = Object.keys(histories), rivalLines;
  // 예전 일지는 머리말이 빠진 원문만 남는다. 같은 문구에 제독의 진행 상황이 붙기도 한다.
  function rivalReport(t) {
    if (!rivalLines) {
      rivalLines = [];
      Object.keys(G.RIVAL_NEWS || {}).forEach(function (id) {
        G.RIVAL_NEWS[id].forEach(function (n) { rivalLines.push(G.UI.tidyNews ? G.UI.tidyNews(n[1]) : n[1]); });
      });
    }
    return rivalLines.some(function (line) { return t.indexOf(line) === 0; });
  }
  // 갈래가 없는 예전 기록과 일부 이야기 소식만 원문으로 판별한다. 현재의 진행 상태로 옛 결말을 바꾸지 않는다.
  function historyType(e) {
    if (types.indexOf(e.historyType) >= 0) return e.historyType;
    if (e.rivalAnnouncement) return 'rival';
    var t = plain(e.text).replace(/^【[^】]+】\s*|^(?:소식|소문):\s*/, '');
    if (/찾아 (?:곧 떠난다고|떠날 채비를)|」의 발견을 곧 발표|첫 발표의 공은|그의 발표가 나올/.test(t) ||
        /」의 발견을 발표했다\. (?:제독|발표 기록)|」[을를] 쫓는 것이 틀림없다|의 발표로\)|^아메리고 베스푸치가 .*\/3\)/.test(t) || rivalReport(t)) return 'rival';
    if (/쿠스코에서는 올해도|피사로는 빈손으로|쿠스코에 .+의 깃발이 올랐|쿠스코의 금판과 금 정원|은은 잉카의 길|카하마르카 뒤로/.test(t) ||
        /호수의 도시에.+의 깃발|의 총독이 무너진 호수의 도시|강화도가 버틴다|화약은 맺었되 무릎은 꿇지 않았다/.test(t) ||
        /논개는 진주에 없었다|금부도사가 찾아간 곳에 그는 없었다|숙용 장녹수는 그 밤|란마루의 주검도 찾지 못했다/.test(t) ||
        /사비에르는 여전히 제독의 배|셰익스피어가 그 묘비명|그 여인은 그날 이미 제독의 배|마지막 항해를 마치고 런던에 내린/.test(t) ||
        /맏이 임해군은 그해 봄|맏왕자 임해군」이라 자칭|사라진 맏이 임해군|그러나 교동도 섬사람들은|나는 궁궐 담 밑의 거지/.test(t) ||
        /^바다의 새 얼굴|^한 세대가 흘렀다|^새 식민지에 본국의|의 상선대가? \d+함대|」의 소식이 퍼지자|의 술집에 나타났다고/.test(t)) return 'changed';
    if (/항로를 익혔다|^이어진 항로망|^최초 발표 |^들은 소식 확인|^〈|의 단서를 모을 수 있게/.test(t) ||
        /도크에 맡겨 둔|남겨 두었던 .+폐기되었다|통합 명성|이제 사략선장이 아니다|그대의 .+주에|동업자의 몫이라며/.test(t) ||
        /이방인 선장|제독의 (?:배|품)|제독이 (?:처음|런던|술잔|부두)|제독을 부르|제독은 .+오지 않았다/.test(t)) return 'player';
    return 'world';
  }
  function tag(e) {
    if (e.kind !== 'history') return '증거·단서';
    var type = historyType(e);
    return '<span class="record-tag" data-history="' + type + '" title="' + histories[type].hint + '">' + histories[type].name + '</span>';
  }
  // 원문의 앞부분을 제목으로 쓴 역사 소식은 첫 문장을 한 번만 보여 준다.
  function autoTitle(e) {
    return e.kind === 'history' && e.title && e.text.indexOf(e.title.replace(/…$/, '')) === 0;
  }
  function headline(e) {
    if (!autoTitle(e)) return '';
    var sentence = e.title.match(/^.*?[.!?](?=\s|$)/);
    return sentence ? sentence[0] : '';
  }
  function source() {
    var s = state(), l = s && s.loc, c = l && l.mode === 'city' && G.CITY_DATA[l.city];
    return c ? c.name : l && l.mode === 'sea' ? '항해 중' : l && l.mode === 'land' ? '육상 탐험 중' : '';
  }
  function dateText(n) { return n ? U.fmtDate({ y: Math.floor(n / 10000), m: Math.floor(n / 100) % 100, d: n % 100 }) : ''; }
  function imageSrc(img) {
    if (!img || typeof img !== 'string') return '';
    if (G.Img && G.Img.has(img)) return G.Img.src(img);
    return /^(images\/|data:image\/|https?:\/\/|file:\/\/)/.test(img) ? img : '';
  }
  R.items = function () { var st = store(); return st ? st.items.slice() : []; };
  R.unread = function () { return R.items().filter(function (e) { return !e.read; }).length; };
  R.refresh = function () {
    var b = document.querySelector('.record-badge'); if (!b) return;
    var items = R.items(), n = R.unread(), text = n ? '새 기록 ' + n + '건' : '기록함';
    b.hidden = !items.length; b.classList.toggle('has-unread', n > 0);
    b.setAttribute('aria-label', text + ' — 증거와 역사 기록 열기');
    var t = b.querySelector('.record-number'), tip = b.querySelector('.record-tooltip'), number = n ? String(n) : '';
    var changed = t.textContent !== number || tip.textContent !== text;
    t.textContent = number; t.hidden = !n; tip.textContent = text;
    if (changed && G.UI.fitHud) G.UI.fitHud();
  };
  R.mount = function (hud) {
    if (!hud || hud.querySelector('.record-badge')) { R.refresh(); return; }
    var anchor = hud.querySelector('.notice-btn'); if (!anchor) return;
    var b = U.el('button', 'record-badge', G.icon('scroll') + '<span class="record-number" aria-hidden="true"></span><span class="record-tooltip" id="record-badge-tip" role="tooltip"></span>');
    b.style.setProperty('--record-font', G.FX.recordBadge.font + 'px'); b.style.setProperty('--record-height', G.FX.recordBadge.height + 'px');
    b.type = 'button'; b.setAttribute('aria-describedby', 'record-badge-tip');
    b.setAttribute('aria-live', 'polite'); b.setAttribute('aria-atomic', 'true');
    b.onclick = function (e) { e.stopPropagation(); if (!G.UI.busy()) R.open(); };
    b.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) b.click(); }
    });
    anchor.insertAdjacentElement('afterend', b); R.refresh();
  };
  function trim() {
    var st = store(), keep = G.BALANCE.notice.recordKeep, read = st.items.filter(function (e) { return e.read; });
    if (read.length > keep) {
      var remove = read.slice(0, read.length - keep);
      st.items = st.items.filter(function (e) { return remove.indexOf(e) < 0; });
    }
    // 오랜 항해의 기록함은 오래된 역사 소식부터 정리한다.
    var over = st.items.length - G.BALANCE.notice.recordMax;
    if (over > 0) {
      var drop = new Set();
      st.items.forEach(function (e) { if (drop.size < over && e.kind === 'history') drop.add(e); });
      st.items.forEach(function (e) { if (drop.size < over) drop.add(e); });
      st.items = st.items.filter(function (e) { return !drop.has(e); });
    }
  }
  R.add = function (kind, entry) {
    var s = state(), st = store(); if (!s || !st || !entry || !entry.text) return null;
    kind = kind === 'history' ? 'history' : 'evidence';
    var text = plain(entry.text), date = entry.date || U.dateNum(s.date);
    var origin = plain(entry.source || (kind === 'history' ? '세상의 소식' : source()));
    var key = entry.key || kind + '|' + date + '|' + origin + '|' + text;
    var old = st.items.filter(function (e) { return e.key === key; })[0];
    if (old) return old;
    st.seq = Math.max(st.seq || 0, st.items.reduce(function (n, e) { return Math.max(n, e.id || 0); }, 0)) + 1;
    var title = plain(entry.title || text.split('\n')[0]), chars = G.FX.recordBadge.titleChars;
    var e = { id: st.seq, key: key, kind: kind, date: date, title: title.length > chars ? title.slice(0, chars) + '…' : title, text: text,
      img: typeof entry.img === 'string' ? entry.img : '', source: origin, read: false };
    if (kind === 'history') e.historyType = historyType(entry);
    st.items.push(e); trim(); R.refresh();
    if (view && view.win.el.isConnected) view.render();
    return e;
  };
  R.addNews = function (news) {
    (news || []).forEach(function (m) {
      if (!m || !m.text) return;
      R.add('history', { text: m.text, title: m.title, img: m.img || (m.icon && m.icon.src), source: m.source, date: m.recordDate, historyType: historyType(m) });
    });
  };
  /** 예전 알림 호출도 같은 기록 경로로 모은다. 위험·조작 결과의 일반 알림은 그대로 둔다. */
  R.captureToast = function (text, icon, opt) {
    if (!state()) return false;
    opt = opt || {};
    var t = plain(text), picture = icon && typeof icon === 'object' && icon.src;
    var evidence = /^(단서를 얻었다|단서가 겹쳤다|단서 「|증거 등급|현장 기록|후원자에게 바쳤다|돌려받았다|보물 지도의 증거)/.test(t);
    if (!opt.record && !evidence && !picture) return false;
    var body = opt.body || t;
    // 물건 그림 알림은 해당 물건의 설명도 함께 보관한다.
    if (picture && !opt.body && G.R && state() && state().player) {
      var item = (state().player.items || []).filter(function (it) { return t.indexOf(G.R.itemName(it)) >= 0; }).slice(-1)[0];
      var def = item && (G.ITEM[item.id] || (G.RELIC && G.RELIC[item.id])), desc = item && (item.desc || (def && def.desc));
      if (desc) body += '\n\n' + desc;
    }
    R.add(opt.record === 'history' ? 'history' : 'evidence', { text: body, title: opt.title || t, img: opt.img || picture, source: opt.source, key: opt.recordKey, date: opt.date, historyType: opt.historyType });
    return true;
  };
  R.open = function () {
    if (view && view.win.el.isConnected) return view.win.result;
    if (G.UI.busy()) return Promise.resolve(null);
    var filter = 'all', picked = new Set(), oldest = false, selected = null, visible = [];
    var choices = types.map(function (type) {
      var h = histories[type];
      return '<button type="button" data-pick="' + type + '" data-history="' + type + '" title="' + h.hint + '">' +
        '<span class="record-check" aria-hidden="true"></span>' + h.name + (type === 'world' ? ' (실제 역사)' : '') +
        '<span class="record-total"></span></button>';
    }).join('');
    var win = G.UI.window({ title: '증거·역사 기록함', icon: 'scroll', width: 1080, height: 650, pauseScene: true, clickAny: false,
      html: '<div class="record-browser"><div class="record-filters"><button type="button" data-filter="all">전체</button><button type="button" data-filter="evidence">증거·단서</button><button type="button" data-filter="history">역사</button>' +
        '<span class="record-count" aria-live="polite"></span><button type="button" class="record-order"></button></div>' +
        '<div class="record-history" role="group" aria-label="역사 갈래 복수 선택" hidden><button type="button" data-pick="all">역사 전체</button>' +
        choices + '<span class="record-help">복수 선택 가능</span></div>' +
        '<div class="record-columns"><div class="record-list" role="list" aria-label="기록 목록" tabindex="0" data-native-scroll></div><article class="record-detail" tabindex="0" data-native-scroll aria-label="기록 원문"></article></div></div>',
      buttons: [{ label: '모두 읽음', id: 'readList', value: 'read', onClick: function () { visible.forEach(function (e) { e.read = true; }); trim(); R.refresh(); render(); return false; } }, { label: '닫기', value: null, cls: 'navy' }],
      onClose: function () { view = null; R.refresh(); } });
    var list = win.content.querySelector('.record-list'), detail = win.content.querySelector('.record-detail');
    var group = win.content.querySelector('.record-history'), order = win.content.querySelector('.record-order');
    function renderDetail() {
      if (!selected) { detail.innerHTML = '<div class="record-empty">왼쪽에서 기록을 고르면 원문과 그림을 볼 수 있습니다.<br>아직 읽지 않은 기록은 배지에 남습니다.</div>'; return; }
      var img = imageSrc(selected.img), lead = headline(selected);
      var picture = img ? '<img class="record-picture" src="' + U.esc(img) + '" alt="' + U.esc(lead || selected.title) + '">' : '';
      var meta = '<div class="record-meta">' + tag(selected) + U.esc(' · ' + dateText(selected.date) + (selected.source ? ' · ' + selected.source : '')) + '</div>';
      if (autoTitle(selected)) {
        detail.innerHTML = meta + '<div class="record-text record-story">' +
          (lead ? '<strong class="record-lead">' + U.esc(lead) + '</strong>' : '') +
          U.esc(selected.text.slice(lead.length)) + '</div>' + picture;
      } else {
        detail.innerHTML = meta + '<h3>' + U.esc(selected.title) + '</h3>' + picture + '<div class="record-text">' + U.esc(selected.text) + '</div>';
      }
      detail.scrollTop = 0;
    }
    function pressed(b, on) {
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    }
    function render(reset) {
      var y = reset ? 0 : list.scrollTop, counts = {}, unread = 0;
      visible = R.items().filter(function (e) {
        if (filter !== 'all' && e.kind !== filter) return false;
        if (filter === 'history') {
          var type = historyType(e);
          counts[type] = (counts[type] || 0) + 1;
          if (picked.size && !picked.has(type)) return false;
        }
        if (!e.read) unread++;
        return true;
      });
      visible.sort(function (a, b) { return (oldest ? 1 : -1) * (a.date - b.date || a.id - b.id); });
      if (selected && visible.indexOf(selected) < 0) { selected = null; renderDetail(); }
      list.innerHTML = visible.map(function (e) { return '<button type="button" class="record-row' + (!e.read ? ' unread' : '') + (selected === e ? ' selected' : '') + '" data-record-id="' + e.id + '" aria-pressed="' + (selected === e) + '">' +
        '<span class="record-row-meta">' + tag(e) + (!e.read ? ' · 새 기록' : '') + ' · ' + U.esc(dateText(e.date)) + '</span><span class="record-row-title">' + U.esc(headline(e) || e.title) + '</span></button>'; }).join('') || '<div class="record-empty">이 갈래의 기록이 없습니다.</div>';
      list.scrollTop = y;
      win.content.querySelector('.record-count').textContent = visible.length + '건 중 안 읽음 ' + unread + '건';
      win.readList.textContent = filter === 'all' ? '모두 읽음' : '목록 모두 읽음';
      order.textContent = oldest ? '↑ 오래된순' : '↓ 최신순';
      order.title = oldest ? '최신 기록부터 보기' : '오래된 기록부터 보기';
      group.hidden = filter !== 'history';
      win.content.querySelectorAll('[data-filter]').forEach(function (b) { pressed(b, b.dataset.filter === filter); });
      if (!group.hidden) group.querySelectorAll('[data-pick]').forEach(function (b) {
        var type = b.dataset.pick;
        pressed(b, type === 'all' ? !picked.size : picked.has(type));
        if (type !== 'all') b.querySelector('.record-total').textContent = counts[type] || 0;
      });
    }
    win.content.addEventListener('click', function (ev) {
      var row = ev.target.closest('[data-record-id]'), tab = ev.target.closest('[data-filter]'), pick = ev.target.closest('[data-pick]');
      if (tab) { filter = tab.dataset.filter; render(true); }
      if (pick) {
        var type = pick.dataset.pick;
        if (type === 'all') picked.clear();
        else if (picked.has(type)) picked.delete(type);
        else picked.add(type);
        render(true);
      }
      if (ev.target === order) { oldest = !oldest; render(true); }
      if (row) {
        selected = visible.find(function (e) { return String(e.id) === row.dataset.recordId; });
        if (selected) { selected.read = true; R.refresh(); render(); renderDetail(); list.querySelector('.selected').focus({ preventScroll: true }); }
      }
    });
    win.content.addEventListener('keydown', function (ev) {
      var b = ev.target.closest('button');
      if (b && (ev.key === 'Enter' || ev.key === ' ' || ev.code === 'Space')) { ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat) b.click(); }
    });
    view = { win: win, render: render }; render(); renderDetail();
    return win.result;
  };
})(window.G = window.G || {});
