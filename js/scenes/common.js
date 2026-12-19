/* Shared scene helpers: companion speakers, discovery card with painted vignette, resume. */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, A = G.Art, R = G.R;
  var SC = G.Scenes;
  function S() { return G.Game.state; }

  SC.mateSpec = function (id) { return A.mateSpec(id); };
  /** speaker object for the companion in a given fleet role (falls back to any mate / boatswain) */
  SC.mateSpeaker = function (role) {
    var s = S(), m = null;
    if (s) { m = s.mates.filter(function (x) { return x.role === role; })[0] || s.mates.filter(function (x) { return x.role === 'first'; })[0] || s.mates[0]; }
    if (!m) return { name: '갑판장', portrait: A.withImg(A.npcSpec('boatswain', 'sailor', 'ib'), G.Img.chain.npc('boatswain')), lang: 3 };
    var d = G.MATE[m.id];
    return { name: d.name, portrait: SC.mateSpec(m.id), half: G.Img.chain.mateHalf(m.id), lang: 3 };
  };

  // ---------------------------------------------------------------- 실제 자료 (tools/heritage → G.HERITAGE)
  function link(url, text) { return url ? '<a href="' + U.esc(url) + '" target="_blank" rel="noopener">' + U.esc(text) + '</a>' : U.esc(text); }
  /** 출처 한 줄: 설명·자료·사진이 어디서 왔는지 (재사용 조건 표시) */
  SC.realCredit = function (H) {
    if (!H) return '';
    var p = [], wrote = SC.realText(H);
    if (H.whc) p.push(link(H.whc.url, 'UNESCO 세계유산센터') + ' (CC BY-SA 3.0 IGO)');
    // 위키백과는 그 글로 다시 쓴 설명·기록이 카드에 있을 때만 단다 — 게임에서 새로 쓴 설명 밑에 위키 출처가 붙어 보이던 것 (2026-12-17 제보 #266, 파르테논 신전)
    if (H.wiki && wrote) p.push(link(H.wiki.url, '위키백과') + ' (CC BY-SA 4.0)');
    if (H.bio) p.push(link(H.bio.url, 'GBIF.org'));
    if (H.sea) p.push(link(H.sea.url, 'OBIS'));
    if (H.obj) p.push(link(H.obj.url, H.obj.museum) + ' (CC0)');
    // 「그림이 참고한 원본 사진」(작가·라이선스, 2026-11-04 저작권 QA)은 발견 카드에 적지 않고 도감 「실제 자료」(js/catalog.js realHtml)와
    // 제작진·출처(js/ui/credits.js)에만 둔다 — 설명 밑의 Wikimedia Commons가 설명의 위키 출처처럼 보이던 것 (2026-12-17 제보 #266, 사용자 결정)
    if (!p.length) return '';
    return '<div class="real-credit">자료: ' + p.join(' · ') + (wrote ? ' — 한국어 글은 이를 바탕으로 새로 씀' : '') + '</div>';
  };
  /** 실제 자료로 다시 쓴 글(설명·세계유산 기록·이야기)이 화면에 나오는가 — 없으면 설명은 게임에서 새로 쓴 글이다 */
  SC.realText = function (H) { return !!(H && (H.desc || H.record || (H.lore && H.lore.length))); };
  /** 세계유산 등재 기준: 자료의 「c1, c3」 → 「i·iii」 (유네스코 표기 · 설명글의 「기준 i·iv」와 같은 꼴, 2026-12-11 QA) */
  SC.whcCrit = function (c) {
    var R = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'];
    return String(c || '').split(/\s*[,·]\s*/).map(function (x) { var m = /^[cn]?(\d+)$/i.exec(x.trim()); return m && R[+m[1]] || x.trim(); }).filter(Boolean).join('·');
  };
  /** 발견물의 실제 모습: 세계유산 등재·생물 분류·소장품 — 발견 카드와 수첩에서 쓴다 */
  SC.realInfo = function (H) {
    if (!H) return '';
    var tags = [], out = '';
    if (H.whc) tags.push('<span class="tag whc">UNESCO 세계유산' + (H.whc.year ? ' · ' + H.whc.year + '년 등재' : '') + '</span>' + (H.whc.crit ? '<span class="tag">기준 ' + U.esc(SC.whcCrit(H.whc.crit)) + '</span>' : '') + (H.whc.danger ? '<span class="tag warn-text">위험에 처한 유산</span>' : ''));
    if (H.bio) tags.push('<span class="tag"><i>' + U.esc(H.bio.sci) + '</i></span>' + (H.bio.family ? '<span class="tag">' + U.esc(H.bio.family) + '</span>' : '') + (H.bio.records ? '<span class="tag">관찰 기록 ' + U.num(H.bio.records) + '건</span>' : '') + (H.bio.extinct ? '<span class="tag warn-text">멸종</span>' : ''));
    if (H.sea) tags.push('<span class="tag">바다 기록 ' + U.num(H.sea.records || 0) + '건' + (H.sea.depth ? ' · 깊이 ' + H.sea.depth[0] + '–' + H.sea.depth[2] + 'm' : '') + '</span>');
    if (H.obj) tags.push('<span class="tag">' + U.esc(H.obj.museum) + ' 소장</span>');
    if (H.legend) tags.push('<span class="tag">전설</span>');
    if (tags.length) out += '<div class="center real-tags">' + tags.join(' ') + '</div>';
    if (H.record) out += '<div class="real-record"><b>' + (H.whc ? '세계유산 기록' : H.legend ? '전설의 배경' : '오늘날의 기록') + '</b> ' + U.esc(H.record) + '</div>';
    if (H.lore && H.lore.length) out += H.lore.map(function (t) { return '<div class="real-lore">' + U.esc(t) + '</div>'; }).join('');
    if (H.obj && H.obj.title) out += '<div class="real-obj">' + link(H.obj.url, H.obj.title) + [H.obj.date, H.obj.culture, H.obj.no ? '소장 번호 ' + H.obj.no : ''].filter(Boolean).map(function (x) { return ' · ' + U.esc(x); }).join('') + '</div>';
    return out + SC.realCredit(H);
  };

  /** big discovery announcement card */
  function discoveryMotionMs(d) {
    var fx = (G.FX && G.FX.reveal) || {};
    if (d && d.plant) return fx.plantPlayMs || 8400;
    return d && (d.cat === 'treasure' || d.cat === 'trade') && !d.natural ? (fx.treasurePlayMs || 8400) : (fx.playMs || 5000);
  }
  function discoveryGifMs(d) {
    var fx = (G.FX && G.FX.reveal) || {};
    if (d && d.plant) return fx.plantGifMs || 8400;
    return d && (d.cat === 'treasure' || d.cat === 'trade') && !d.natural ? (fx.treasureGifMs || 8400) : (fx.gifMs || 9820);
  }
  /** 발견 그림 요소. 장면 판이나 GIF가 있으면 움직임을 살리고, 나머지는 기존 Canvas 교체 체계를 쓴다. */
  SC.discoveryPicture = function (d, chain) {
    chain = chain || G.Img.chain.discovery(d);
    var picked = G.Img.pick(chain), file = picked && G.Img.file(picked), art;
    var animatedCat = d.cat === 'geo' || d.cat === 'ruin' || d.cat === 'nature' || d.natural || d.cat === 'creature' || d.cat === 'treasure' || d.cat === 'trade' || d.cat === 'people';   // 민족: 그림이 들어오면 바로 움직인다
    if (animatedCat && G.Reel && G.Reel.has(d)) {
      art = G.Reel.element(d, { cls: 'disc-build-gif', w: 1152, h: 512, ms: discoveryMotionMs(d) });
      art.setAttribute('aria-label', d.name);
      return art;
    }
    if (animatedCat && file && G.Img.isAnim(picked)) {
      art = document.createElement('img');
      art.className = 'disc-build-gif'; art.src = G.Img.src(picked);
      art.alt = d.fossil ? d.name + ' 표본의 세부를 확대경으로 살펴보는 장면' : d.cat === 'geo' ? d.name + ' 항해 장면과 고지도 위의 발견 항로' :
        d.cat === 'ruin' ? d.name + ' 7단계 복원과 360도 상공 회전' :
        d.cat === 'creature' ? (d.plant ? d.name + ' 유화가 실사 풍경으로 살아나는 장면' : G.RevealTalk.kind(d) === 'creature' ? d.name + ' 새끼 등장과 성체 보호 장면' : d.name) :
          d.cat === 'treasure' && !d.natural ? d.name + ' 암흑 속 박물관 조명과 360도 2회전' : d.cat === 'trade' ? d.name + ' — 등불 켜진 시장 좌판으로 다가가는 장면' : d.name + ' 일출부터 밤까지 이어지는 파노라마';
      return art;
    }
    // 장면 그림이 없는 교역품은 교역품 그림을 시장 좌판 빛 위에 놓는다
    if (d.cat === 'trade' && d.good && G.GOOD[d.good] && G.Img.chain.good) {
      var good = G.GOOD[d.good], goodChain = G.Img.chain.good(good);
      if (G.Img.pick(goodChain)) return G.Img.make(goodChain, 720, 320, function () { return A.discoveryArt(d, 720, 320); }, {
        fit: 'contain',
        post: function (ctx, w, h) {
          ctx.globalCompositeOperation = 'destination-over';
          var bg = ctx.createRadialGradient(w / 2, h * 0.42, 20, w / 2, h / 2, w * 0.62);
          bg.addColorStop(0, '#7c5633'); bg.addColorStop(0.55, '#392315'); bg.addColorStop(1, '#120b08');
          ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
          ctx.globalCompositeOperation = 'source-over';
          A.vignette(ctx, w, h, 0.58);
        }
      });
    }
    return G.Img.make(chain, 720, 320, function () { return A.discoveryArt(d, 720, 320); });
  };
  /** 발견 카드 아래의 유물 줄: 새로 찾았을 때는 손에 넣은 것, 수첩에서 볼 때는 지금 어디에 있는지 */
  SC.relicStrip = function (d, relics) {
    var all = G.RELICS && G.RELICS[d.id]; if (!all || !all.length) return '';
    var s = G.Game.state, st = s.disc[d.id] || {}, mine = st.me;
    var list = relics || (mine ? all : null); if (!list || !list.length) return '';
    function where(r) {
      if (relics) return G.RELIC_KIND[r.kind] + ' · 값 ' + U.num(r.price) +
        (R.decorKind(r) ? ' · 선실 담당자에게 장식으로 전달 가능' : '');
      var it = s.player.items.filter(function (x) { return x.id === r.id; })[0];
      if (it) return R.isProof(it) ? '소지 중 (증거)' : '소지 중';
      if (R.decorKind(r)) {
        var holder = s.mates.find(function (m) { return R.mateItems(m).some(function (x) { return x.id === r.id; }); });
        if (holder && G.MATE[holder.id]) {
          var room = G.Cabins.roomOf(holder), active = G.Cabins.display(holder, room)[R.decorKind(r)];
          return U.esc(G.MATE[holder.id].name) + (active && active.id === r.id ? ' · ' + G.CABIN[room].name + ' 전시 중' : ' · 보관 중');
        }
      }
      if (st.left && st.left.indexOf(r.id) >= 0) return '그 자리에 두고 옴';
      if ((st.relics || []).indexOf(r.id) < 0) return '손에 넣지 못함';
      if (s.fleet.ships.some(function (sh) { return sh.fig === r.id; })) return '배에 달았다';
      return st.reported && st.gaveTo ? '후원자에게 바침' : '손을 떠남';
    }
    return '<div class="relic-strip"><div class="rs-head">' + (relics ? '손에 넣은 유물 — 발견의 증거가 됩니다' : '이 발견의 유물') + '</div><div class="rs-row">' +
      list.map(function (r) { var ob = r.real && r.real.obj; return '<div class="rs-item" data-relic="' + r.id + '"><b>' + U.esc(r.name) + '</b><small>' + where(r) + '</small>' + (ob ? '<small class="rs-museum">' + U.esc(ob.museum) + '</small>' : '') + '</div>'; }).join('') + '</div>' +
      (relics ? '<div class="rs-note">' + (G.Disc.requiresReportContract(d) ? '이 발견은 후원자와 계약을 맺고 보고할 때 증거를 제출합니다.' : '후원자에게 보고하면 증거로 바치고, 항구에서 스스로 발표하면 제독의 것이 됩니다.') + '</div>' : '') + '</div>';
  };
  /** 민족 발견물의 풍속 칸 — 노래·춤·악기·음식·무예 (js/data/folkdisc.js) */
  SC.folkInfo = function (d) {
    var f = d && d.folk; if (!f) return '';
    var rows = (G.FOLK_LABEL || []).filter(function (k) { return f[k[0]]; });
    if (!rows.length) return '';
    return '<div class="disc-folk"><div class="df-title">' + G.icon('people') + '<b>풍속</b></div><dl>' +
      rows.map(function (k) { return '<dt>' + k[1] + '</dt><dd>' + U.esc(f[k[0]]) + '</dd>'; }).join('') + '</dl></div>';
  };
  SC.discoveryCard = async function (d, fame, relics) {
    var s = S();
    // 매머드·검치호는 발견 순간의 동물 장면에 이어 기록 카드에서 보존 표본을 보여 준다.
    var subject = d.fossilExhibit || d, chain = G.Img.chain.discovery(subject);
    if (G.Img.pick(chain)) await G.Img.preload([chain], 1500);
    // 애니메이션 GIF를 Canvas에 그리면 한 프레임만 남는다. 움직이는 발견 그림은 원본 <img>나 장면 판으로 올린다.
    var art = SC.discoveryPicture(subject, chain);
    var impact = s.disc[d.id] && s.disc[d.id].impact;
    function delta(n) { return (n > 0 ? '+' : '') + n; }
    var impactHtml = impact ? '<div class="disc-impact ' + impact.key + '"><div class="di-title">' + G.icon(impact.icon || 'star') + '<b>발견의 여파 · ' + U.esc(impact.name) + '</b></div><div class="di-line">' + U.esc(impact.line) + '</div><div class="di-stats"><span>피로 ' + delta(impact.fatigue) + '</span><span>규율 ' + delta(impact.discipline) + '</span></div></div>' : '';
    var mir = G.Disc.isMirageFind && G.Disc.isMirageFind(d);   // 미래의 건물을 신기루로 본 발견
    var html = '<div class="disc-card' + (mir ? ' mirage-find' : '') + '"><div class="disc-head">' + (mir ? '신기루' : '발견') + '</div><div class="art"></div>' +
      (d.fossilExhibit ? '<div class="center">' + U.esc(subject.name) + '</div>' : '') + '<div class="dname">' + U.esc(d.name) + '</div>' +
      '<div class="center"><span class="tag">' + (G.DISC_CATS[d.cat] || '') + '</span> <span class="tag">' + (d.how === 'trade' ? '교역품' : G.Disc.regName(d) || '') + '</span> <span class="tag">' + (G.Disc.valueTag ? G.Disc.valueTag(d) : '가치 ' + U.num(d.val)) + '</span>' + (mir ? ' <span class="tag mirage-tag">신기루 · ' + d.built + '년에 세워진다</span>' : '') + '</div>' +
      '<div class="desc">' + U.esc(d.desc) + '</div>' + (mir ? '<div class="desc mirage-note">눈앞에 떠오른 것은 아직 세상에 없는 ' + (d.cat === 'ruin' ? '건물' : '모습') + '이다. 아지랑이처럼 일렁이다 이내 흩어질 것이다. 손에 넣을 것은 없고, 신기루를 본 기록만 남는다.</div>' : '') + SC.folkInfo(d) + impactHtml + SC.realInfo(d.real) +
      (fame ? '<div class="center big" style="color:#6a3a14">명성 +' + U.num(fame) + '</div>' : '') + SC.relicStrip(d, relics) + '</div>';
    var win = UI.window({ title: mir ? '신기루 — 미래의 발견' : fame ? '새로운 발견' : d.name, icon: 'star', width: 780, clickAny: true, html: html, buttons: [!fame && G.DiscStories && G.DiscStories.enabled(d) && G.DiscStories.has(d) && G.Disc.foundByMe(d.id) ? { label: '현장 이야기', value: 'story', dis: !G.DiscStories.at(d) } : null,
      !fame && G.FolkJoin && G.FolkJoin.canMeet(d) ? { label: '해녀들을 만난다', value: 'folk' } : null, { label: '확인', value: 1, cls: 'navy' }].filter(Boolean) });
    win.content.querySelector('.art').appendChild(art);
    U.$$('[data-relic]', win.content).forEach(function (el) {
      var r = G.RELIC[el.dataset.relic]; if (!r || !A.relicArt) return;
      el.insertBefore(G.Img.make(G.Img.chain.relic(r), 112, 112, function () { return A.relicArt(r, 112, 112); }), el.firstChild);
    });
    var answer = await win.result;
    if (answer === 'story') { await G.DiscStories.play(d); return SC.discoveryCard(d, 0); }
    if (answer === 'folk') { await G.FolkJoin.meet(d); return SC.discoveryCard(d, 0); }
    return answer;
  };

  // ---------------------------------------------------------------- 지리·유적·자연 경관·동물·보물 발견 연출
  /* 화면(탐험 지도·거리)이 살짝 어두워지고 발견 GIF만 빛나며 움직인다 → 마지막 장면에서 멈추고
     「○○ 발견」이 크게 빛나며 떠오른다 → 제독과 부하들이 이야기한다. 유적은 그림·세공에 밝은 사람이
     자세히 기록하면 명성이 더 오른다(D.recordParts). 자연 경관은 화가가 지형과 빛을 기록한다.
     GIF를 멈출 수 없어 마지막 장면은 images/discovery-ends/ID.jpg로 바꿔 끼운다. */
  //   장면 판(images/discovery-sheets/ID.webp)이 있으면 그것을 Canvas로 돌린다(G.Reel) — GIF보다 가볍고, 빠르기를 게임이 정하며,
  //   다시 받지 않고 처음부터 돌릴 수 있다. 없으면 예전처럼 GIF를 <img>로.
  function revealKeys(d) {
    if (d.cat !== 'geo' && d.cat !== 'ruin' && d.cat !== 'nature' && !d.natural && d.cat !== 'creature' && d.cat !== 'treasure' && d.cat !== 'trade' && d.cat !== 'people') return null;
    var sheet = G.Reel ? G.Reel.key(d) : null;
    var chain = G.Img.chain.discovery(d), picked = G.Img.pick(chain), file = picked && G.Img.file(picked);
    var gif = file && G.Img.isAnim(picked) ? picked : null;
    if (!sheet && !gif) return null;
    var end = G.Img.pick(['discovery-ends/' + G.Img.discoveryId(d.id)]);
    return { sheet: sheet, gif: gif, end: end };
  }
  SC.hasReveal = function (d) { return !!revealKeys(d); };
  /** 장면 그림(GIF·장면 판)이 아직 없는 발견물: 발견 카드 뒤에 부하들의 관찰과 바람만 들려준다 (js/systems/discvoice.js) — 2026-10-28 */
  SC.discoveryVoices = async function (d) {
    if (G.DiscStories && await G.DiscStories.play(d)) return 1;
    var dvl = G.DiscVoice ? G.DiscVoice.reveal(d) : [], used = {};   // 1~3명 무작위 (DV.count)
    for (var i = 0; i < dvl.length; i++) { used[dvl[i].m.id] = 1; await UI.say(dvl[i].text, { name: dvl[i].d.name, portrait: SC.mateSpec(dvl[i].m.id), lang: 3 }); }
    var w = G.DiscVoice && G.DiscVoice.wish ? G.DiscVoice.wish(d) : null;
    if (w) await UI.say(w.text, { name: w.d.name, portrait: SC.mateSpec(w.m.id), lang: 3 });
    var fam = G.FamVoice ? G.FamVoice.reveal(d) : [];   // 배에 함께 탄 아내·자식 (js/systems/famvoice.js)
    for (var fi = 0; fi < fam.length; fi++) await UI.say(fam[fi].text, fam[fi].speaker);
    return dvl.length + (w ? 1 : 0) + fam.length;
  };
  SC._lineFor = function (kind, lv, d) { return lineFor(kind, lv, d); };   // 시험용 (tests/reveal_talk_smoke.js)
  /** 그 기술을 가장 잘하는 사람: {lv, speaker, me} (제독 자신일 수도 있다) */
  function bestHand(id) {
    var s = S(), p = s.player, best = { lv: p.sk[id] || 0, speaker: { name: p.name, portrait: p.portrait }, me: true };
    s.mates.forEach(function (m) {
      var d = G.MATE[m.id]; if (!d) return;
      var lv = R.mateSkill(m, id);
      if (lv > best.lv) best = { lv: lv, speaker: { name: d.name, portrait: SC.mateSpec(m.id), lang: 3 }, me: false };
    });
    return best;
  }
  /** 발견 설명과 실제 자료에서 그 시대 사람이 말할 수 있는 문장만 (오늘날의 연도·등재 이야기는 뺀다) */
  function periodSentences(d) {
    var y = S().date.y, out = [];
    function ok(t) {
      if (/세계유산|등재|오늘날|실제로는|박물관|발굴 조사|성분 조사/.test(t)) return false;
      var yrs = t.match(/\d{4}/g) || []; return !yrs.some(function (x) { return +x > y; });
    }
    function split(t) { return String(t || '').split(/(?<=[.。!?])\s+/).map(function (x) { return x.trim(); }).filter(Boolean); }
    split(d.desc).forEach(function (t) { if (ok(t)) out.push(t); });
    var H = d.real || {};
    (H.lore || []).forEach(function (l) { split(l).forEach(function (t) { if (ok(t) && out.indexOf(t) < 0) out.push(t); }); });
    return out;
  }
  /** 발견 순간의 말은 짧게 (2026-11-16): 첫마디는 두 문장까지, 설명을 옮겨 읽는 「…」 인용은 한 문장(70자 안)만 — 책을 읽어 주듯 늘어지지 않게 */
  var TRIM = G.FX.revealTalk;
  function sentencesOf(t) { return String(t || '').split(/(?<=[.。!?…])\s+/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function trimLine(t) {
    var parts = String(t || '').split('\f'), head = sentencesOf(parts[0]).slice(0, TRIM.head).join(' '), quote = '';
    for (var i = 1; i < parts.length && !quote; i++) {
      var m = /「([^」]*)」/.exec(parts[i]); if (!m) continue;
      var first = sentencesOf(m[1])[0] || '';
      if (first && first.length <= TRIM.quote) quote = '「' + first + '」';
    }
    return head + (quote ? '\f' + quote : '');
  }
  function lineFor(kind, lv, d) {
    var text = trimLine(lineFor0(kind, lv, d)), i18n = G.I18N;
    if (!i18n || (i18n.lang !== 'zh-Hans' && i18n.lang !== 'zh-Hant')) return text;
    var parts = text.split('\f'), quote = parts[1];
    if (!quote || i18n.tr(quote, true) || !String(d.desc || '').trim().startsWith(quote.slice(1, -1))) return text;
    // 첫 문장 인용은 번역된 설명에서 가져온다. 다른 시대의 기록은 기존 선별을 그대로 따른다.
    var translated = i18n.tr(d.desc, true), first = translated && /^[^。！？!?]+[。！？!?]?/.exec(translated.trim());
    return first ? parts[0] + '\f「' + first[0] + '」' : text;
  }
  function lineFor0(kind, lv, d) {
    var sent = periodSentences(d), subject = G.RevealTalk.kind(d);
    // 화석과 난파선은 보물(세공·금빛)이나 유적(기둥·지붕선)의 말 대신 그에 맞는 말을 한다 (2026-12-13)
    var f1 = sent.length ? '\f「' + sent[0] + '」' : '', f2 = sent.length ? '\f「' + sent.slice(0, 2).join(' ') + '」' : '';
    if (subject === 'fossil') {
      if (kind === 'sci') {
        if (lv >= 3) return '생김새와 마디, 무늬를 하나하나 세어 적겠습니다. 오늘 사는 어느 생물과 닮았고 어디가 다른지 견주어 보면, 이것이 어떻게 살았는지 짐작이 갑니다.' + f2;
        if (lv >= 2) return '크기를 재고, 오늘 사는 어느 생물과 닮았는지 견주어 적어 두겠습니다.' + f1;
        return '돌 속에 남은 생김새만이라도 적어 두겠습니다.';
      }
      if (kind === 'art') {
        if (lv >= 3) return '돌에 찍힌 그대로, 마디 하나 무늬 하나의 자리와 크기를 맞춰 채색 도판으로 남기겠습니다.' + (sent.length ? '\f「' + sent.join(' ') + '」' : '') + '\f이만한 그림이면 돌을 보지 못한 학자도 믿을 겁니다.';
        if (lv >= 2) return '돌 속에 놓인 모양과 크기를 재어 그려 두겠습니다.' + f2;
        return '생김새만이라도 화첩에 옮겨 두겠습니다.' + f1;
      }
      if (lv >= 3) return '돌결을 따라 끌을 대면 표본을 상하지 않고 떼어 낼 수 있겠습니다. 갈라진 데는 아교로 붙이고, 짚과 천으로 싸서 옮기지요.';
      if (lv >= 2) return '결을 따라 조심히 떼어 내겠습니다. 부서진 조각도 하나 빠짐없이 챙기지요.';
      return '깨지지 않게 흙째로 떠서 옮기겠습니다.';
    }
    if (d.wreck) {
      if (kind === 'art') {
        if (lv >= 3) return '뱃전의 곡선과 늑골 사이 간격을 재어, 물속에 누워 있던 모습 그대로 채색 도판으로 남기겠습니다.' + (sent.length ? '\f「' + sent.join(' ') + '」' : '');
        if (lv >= 2) return '선체의 길이와 늑골 수를 재어 그려 두겠습니다.' + f2;
        return '배의 윤곽만이라도 화첩에 옮겨 두겠습니다.' + f1;
      }
      if (lv >= 3) return '늑골을 이은 쇠못과 나무못, 널빤지를 겹친 방식까지 살피겠습니다. 어느 고장 조선소에서 어떻게 지은 배인지 짐작이 갑니다.';
      if (lv >= 2) return '널빤지를 이은 솜씨가 예사롭지 않습니다. 물이 새던 자리를 찾아 적어 두겠습니다.';
      return '부서진 데와 성한 데만이라도 적어 두지요.';
    }
    // 아틀라스는 일반 동물의 번식·먹이·털을 관찰하는 대상이 아니다.
    if (d.id === 'titan') {
      if (kind === 'sci') {
        if (lv >= 3) return '거인의 어깨처럼 솟은 산줄기와 봉우리마다 걸린 구름을 함께 기록하겠습니다. 하늘을 떠받친다는 전승이 이 지형과 어떻게 이어지는지도 살펴보겠습니다.';
        if (lv >= 2) return '산줄기의 높낮이와 구름이 걸리는 자리를 살피겠습니다. 아틀라스가 돌이 되어 산맥이 되었다는 이야기도 함께 적어 두지요.';
        return '눈앞의 형상과 이 고장의 전승을 나란히 적어 두겠습니다.';
      }
      if (lv >= 3) return '하늘을 짊어진 거대한 어깨와 구름에 잠긴 산봉우리를 한 화폭에 담겠습니다. 빛과 그림자로 그 무게와 장엄함을 전하겠습니다.';
      if (lv >= 2) return '거인의 윤곽과 산줄기가 이어지는 모습, 구름의 빛깔을 함께 그려 두겠습니다.';
      return '하늘을 떠받친 듯한 거인의 윤곽부터 화첩에 옮겨 두겠습니다.';
    }
    if (kind === 'cook') {      // 교역품 × 요리
      if (lv >= 3) return '맛을 보니 알겠습니다. 이것 하나면 궁정의 식탁도 시장의 좌판도 사로잡을 수 있습니다. 어떻게 다루고 무엇과 곁들이는지까지 적어 두면, 들여올 값어치가 훨씬 높게 매겨질 겁니다.' + (sent.length ? '\f「' + sent.slice(0, 2).join(' ') + '」' : '');
      if (lv >= 2) return '향과 맛, 다듬는 법을 기록해 두겠습니다. 쓰임을 알면 사려는 사람도 늘어나지요.' + (sent.length ? '\f「' + sent[0] + '」' : '');
      return '조금 맛을 보았습니다. 어디에 쓰면 좋을지 짐작이 갑니다. 적어 두지요.';
    }
    if (kind === 'music') {     // 민족 × 음악
      if (lv >= 3) return '저들의 북장단에 가락을 맞추었더니 경계하던 얼굴이 풀립니다. 노래를 주고받는 사이 이야기와 풍습을 하나하나 들을 수 있었습니다.' + (sent.length ? '\f「' + sent.slice(0, 2).join(' ') + '」' : '');
      if (lv >= 2) return '우리 노래를 한 곡 들려주자 저들도 답가를 불러 주었습니다. 마음이 열린 덕에 더 많은 것을 알게 되었습니다.' + (sent.length ? '\f「' + sent[0] + '」' : '');
      return '피리를 꺼내 한 소절 불었더니 아이들이 먼저 다가옵니다. 말이 통하지 않아도 노래는 통하는군요.';
    }
    /* 교역품·보물·민족·바다(지리)는 그림·세공에 밝은 사람의 말도 그 갈래에 맞게 — 예전엔 유적의 말(「기둥 사이 간격과 지붕선」·「어떻게 지었는지」)이 나왔다 (2026-10-19) */
    var q1 = sent.length ? '\f「' + sent[0] + '」' : '', q2 = sent.length ? '\f「' + sent.slice(0, 2).join(' ') + '」' : '';
    if (d.cat === 'trade') {
      var tk = G.RevealTalk && G.RevealTalk.tradeKind ? G.RevealTalk.tradeKind(d) : 'hand';
      if (tk === 'grave') {
        if (kind === 'art') return lv >= 2 ? '이 광경을 있는 그대로 그려 두겠습니다. 잊혀서는 안 될 일입니다.' : '차마 붓이 나가지 않습니다만… 윤곽만이라도 남겨 두겠습니다.';
        return lv >= 2 ? '사슬과 낙인의 생김새, 몇 사람이 어디로 실려 가는지 적어 두겠습니다. 언젠가 누군가는 이 일을 따져 물을 겁니다.' : '보고 들은 것만이라도 적어 두겠습니다.';
      }
      if (kind === 'art') {
        if (lv >= 3) return '생김새와 빛깔, 갈무리해 둔 모습까지 채색 도판으로 남기겠습니다. 처음 보는 사람도 한눈에 알아볼 수 있게요.' + q2;
        if (lv >= 2) return '생김새와 빛깔이 드러나게 그려 두겠습니다. 장사꾼들에게 보여 주기 좋을 겁니다.' + q1;
        return '눈에 띄는 생김새만이라도 화첩에 옮겨 두겠습니다.';
      }
      if (tk === 'scent') {
        if (lv >= 3) return '향의 짙기와 오래가는 정도, 섞인 것이 있는지까지 가려 보았습니다. 진짜와 가짜를 가르는 법을 적어 두겠습니다.' + q2;
        if (lv >= 2) return '향이 맑고 오래가는 것이 상품입니다. 가려내는 법을 적어 두겠습니다.' + q1;
        return '섞인 것이 없는지 가려내는 법만이라도 적어 두지요.';
      }
      if (tk === 'spice' || tk === 'taste') {
        if (lv >= 3) return '빛깔과 마른 정도로 상품을 가려내는 법을 적어 두겠습니다. 오래 실어 가도 상하지 않게 갈무리하는 법까지요.' + q2;
        if (lv >= 2) return '잘 마른 것과 덜 마른 것을 가려내는 법을 적어 두겠습니다.' + q1;
        return '상한 것을 가려내는 법만이라도 적어 두지요.';
      }
      if (lv >= 3) return '결과 무게, 빛을 받을 때의 윤기까지 따져 보았습니다. 어떤 장인의 손을 거치면 값이 얼마로 뛸지 짐작이 갑니다. 상품과 하품을 가르는 법도 적어 두지요.' + q2;
      if (lv >= 2) return '상품과 하품을 가르는 법을 적어 두겠습니다. 속아서 사는 일은 없을 겁니다.' + q1;
      return '좋은 것과 나쁜 것을 가리는 법만이라도 적어 두지요.';
    }
    if (d.cat === 'treasure') {
      if (kind === 'art') {
        if (lv >= 3) return '빛이 떨어지는 결과 새김의 깊이까지 살려 채색 도판으로 남기겠습니다.' + (sent.length ? '\f「' + sent.join(' ') + '」' : '') + '\f이만한 그림이면 실물을 보지 못한 사람도 믿을 겁니다.';
        if (lv >= 2) return '생김새와 새김무늬, 크기를 재어 그려 두겠습니다.' + q2;
        return '생김새만이라도 화첩에 옮겨 두겠습니다.' + q1;
      }
      if (lv >= 3) return '쓰인 재료와 세공 솜씨를 하나하나 적어 두겠습니다. 새김의 깊이, 금을 입힌 두께, 장인이 쓴 연장까지 살피면 어느 고장 장인의 솜씨인지 짐작이 갑니다.';
      if (lv >= 2) return '새김과 마감에 빈틈이 없군요. 장인의 연장 자국까지 고스란히 남아 있습니다. 재어서 적어 두겠습니다.';
      return '다듬은 솜씨가 예사롭지 않습니다. 눈에 띄는 장식만이라도 적어 두지요.';
    }
    if (d.cat === 'people') {
      if (kind === 'art') {
        if (lv >= 3) return '옷차림과 몸에 새긴 무늬, 사는 집과 연장까지 한 장에 담겠습니다. 이 그림이면 먼 나라 사람도 이들의 삶을 떠올릴 겁니다.' + q2;
        if (lv >= 2) return '옷차림과 장신구, 사는 집의 생김새를 그려 두겠습니다.' + q1;
        return '얼굴과 옷차림만이라도 화첩에 옮겨 두겠습니다.';
      }
      if (lv >= 3) return '저들이 쓰는 연장과 장신구를 살펴보았습니다. 무엇으로 어떻게 만드는지 하나하나 적어 두겠습니다. 우리 장인들도 배울 것이 있습니다.' + q1;
      if (lv >= 2) return '장신구와 연장의 짜임을 적어 두겠습니다. 솜씨가 예사롭지 않습니다.';
      return '눈에 띄는 장신구만이라도 적어 두지요.';
    }
    if (d.cat === 'geo') {
      if (lv >= 3) return '물가의 생김새와 곶의 방향, 물빛이 바뀌는 자리까지 해도에 옮기겠습니다. 다음에 오는 배는 헤매지 않을 겁니다.' + q2;
      if (lv >= 2) return '해안선과 눈에 띄는 산봉우리를 그려 두겠습니다. 뱃길을 찾는 표지가 될 겁니다.' + q1;
      return '해안의 윤곽만이라도 화첩에 옮겨 두겠습니다.';
    }
    if (d.cat === 'creature' && subject !== 'nature') {
      if (subject === 'legend') {
        if (kind === 'sci') return '이 고장에서 들은 이야기와 직접 본 모습을 나란히 적어 두겠습니다.' + q1;
        return '이야기로만 듣던 모습을 주위 풍경과 함께 화첩에 담겠습니다.' + q1;
      }
      if (subject === 'plant' && G.Disc.plantKind(d) !== 'fungus') {
        if (kind === 'sci') {
          if (lv >= 3) return '줄기와 잎맥, 꽃과 열매, 뿌리가 땅과 물을 붙드는 모습까지 차례로 적겠습니다. 사는 땅의 빛과 습기도 함께 살피면 이 식물이 어떻게 살아가는지 밝힐 수 있습니다.\f' + (sent.length ? '「' + sent.join(' ') + '」' : '');
          if (lv >= 2) return '잎과 줄기의 생김새, 뿌리 내린 땅, 빛을 받는 방향을 함께 기록하겠습니다.' + (sent.length ? '\f「' + sent.slice(0, 2).join(' ') + '」' : '');
          return '손대지 말고 잎과 줄기, 자라는 자리부터 찬찬히 적어 두겠습니다.' + (sent.length ? '\f「' + sent[0] + '」' : '');
        }
        if (lv >= 3) return '빈 화폭에 먼 풍경부터 깔고, 줄기와 잎을 한 획씩 세운 뒤 마지막 빛까지 얹겠습니다. 살아 숨 쉬는 이 모습을 그대로 전할 수 있을 겁니다.';
        if (lv >= 2) return '잎과 꽃의 빛깔, 줄기의 결, 주위 풍경이 함께 드러나도록 그려 두겠습니다.';
        return '시들기 전에 윤곽과 빛깔부터 화첩에 옮겨 두겠습니다.';
      }
      if (subject !== 'creature') {
        if (kind === 'sci') return '어디서 보았는지, 생김새는 어떤지 적어 두겠습니다.' + q1;
        return '가까이서 살펴보고 빛깔과 무늬를 그려 두겠습니다.' + q1;
      }
      if (kind === 'sci') {
        if (lv >= 3) return '새끼의 생김새와 움직임, 성체가 뒤를 지키는 습성까지 차례로 적겠습니다. 털과 비늘, 발자국도 견주어 보면 이 동물이 어떻게 살아가는지 밝혀낼 수 있습니다.\f' + (sent.length ? '「' + sent.join(' ') + '」' : '');
        if (lv >= 2) return '새끼와 성체의 크기, 먹이 흔적, 사는 곳을 함께 기록하겠습니다.' + (sent.length ? '\f「' + sent.slice(0, 2).join(' ') + '」' : '');
        return '놀라게 하지 말고 생김새와 움직임부터 찬찬히 적어 두겠습니다.' + (sent.length ? '\f「' + sent[0] + '」' : '');
      }
      if (lv >= 3) return '새끼의 코와 눈빛부터 뒤에 선 성체의 위엄까지 한 장에 담겠습니다. 이 그림이면 먼 나라 사람도 살아 있는 모습을 떠올릴 겁니다.';
      if (lv >= 2) return '털과 비늘의 빛깔, 새끼와 성체의 크기 차이가 드러나도록 그려 두겠습니다.';
      return '움직이기 전에 얼굴과 윤곽부터 화첩에 옮겨 두겠습니다.';
    }
    if (d.cat === 'nature' || d.natural) {
      if (lv >= 3) return '빛이 옮겨 가는 방향과 바위·물·구름의 빛깔까지 살려 채색 도판으로 남기겠습니다.\f' + (sent.length ? '「' + sent.join(' ') + '」\f' : '') + '— 이 광경을 보지 못한 학자도 지형을 헤아릴 수 있을 겁니다.';
      if (lv >= 2) return '산줄기의 높낮이와 물길의 폭을 재어, 눈앞의 넓이와 깊이가 드러나게 그려 두겠습니다.' + (sent.length ? '\f「' + sent.slice(0, 2).join(' ') + '」' : '');
      return '멀리 보이는 윤곽과 빛깔만이라도 화첩에 옮겨 두겠습니다.' + (sent.length ? '\f「' + sent[0] + '」' : '');
    }
    if (kind === 'art') {
      if (lv >= 3) return '빛이 기우는 방향과 그림자의 깊이까지 살려 채색 도판으로 남기겠습니다.\f' + (sent.length ? '「' + sent.join(' ') + '」\f' : '') + '— 이만한 기록이면 학자들도 앞다투어 들여다볼 겁니다.';
      if (lv >= 2) return '기둥 사이 간격과 지붕선의 기울기까지 재어, 비례를 맞춰 그려 두겠습니다.' + (sent.length ? '\f「' + sent.slice(0, 2).join(' ') + '」' : '');
      return '대강의 윤곽이라도 화첩에 옮겨 두겠습니다.' + (sent.length ? '\f「' + sent[0] + '」' : '');
    }
    if (lv >= 3) return '쓰인 재료와 짜 맞춘 방식을 하나하나 적어 두겠습니다. 이음새의 각도, 장식의 두께, 장인이 쓴 연장까지 — 어느 고장의 장인이 어떻게 지었는지 짐작이 갑니다.';
    if (lv >= 2) return '이음새와 장식의 마감에 빈틈이 없군요. 장인의 연장 자국까지 고스란히 남아 있습니다. 재어서 적어 두겠습니다.';
    return '다듬은 솜씨가 예사롭지 않습니다. 눈에 띄는 장식만이라도 적어 두지요.';
  }
  SC.discoveryReveal = async function (d, fame) {
    var keys = revealKeys(d); if (!keys) return false;
    var FX = (G.FX && G.FX.reveal) || {}, W = Math.round(576 * (FX.scale || 1.9)), H = Math.round(256 * (FX.scale || 1.9));
    var treasure = d.cat === 'treasure' && !d.natural, playMs = discoveryMotionMs(d);
    var el = U.el('div', 'reveal' + (treasure ? ' treasure' : ''));
    el.style.setProperty('--rv-dim', FX.dim != null ? FX.dim : 0.62);
    el.style.setProperty('--rv-dim-ms', (FX.dimMs || 900) + 'ms');
    el.innerHTML = '<div class="rv-dim"></div><div class="rv-rays"></div>' +
      '<div class="rv-frame" style="width:' + W + 'px;height:' + H + 'px">' + (keys.sheet ? '<canvas class="rv-reel" width="1152" height="512"></canvas>' : '<img class="rv-gif" alt="">') + '<img class="rv-end" alt=""></div>' +
      '<div class="rv-title"><b>' + U.esc(d.name) + '</b> 발견</div><div class="rv-skip">누르면 건너뜁니다</div>';
    // 화면 층(#screen) 위, 대화창 층 아래 — 윗줄 HUD와 지도 이름표까지 함께 어두워진다
    var uiRoot = document.getElementById('ui'); if (uiRoot) uiRoot.appendChild(el); else UI.add(el);
    var reel = null, faceTalk = false;
    try {
    var gif = el.querySelector('.rv-gif'), end = el.querySelector('.rv-end'), L = null;
    if (keys.end) end.src = G.Img.src(keys.end);
    if (keys.sheet) {
      // 미리 받아 두었으면(G.Reel.prefetch) 곧바로, 아니면 받는 동안 화면부터 어두워진다
      L = G.Reel.now(keys.sheet);
      if (!L) {
        setTimeout(function () { el.classList.add('on'); }, 30);
        L = await G.Img.wait(G.Reel.load(keys.sheet), FX.loadWaitMs || 2500);   // 느린 연결에서도 연출을 건너뛰지 않고 판을 기다린다
      }
      setTimeout(function () { el.classList.add('on'); }, 30);
      if (L) reel = G.Reel.play(el.querySelector('.rv-reel'), L, { ms: playMs });
    } else {
      // 이미 한 번 불러 둔 GIF도 처음 장면부터 돌도록 새로 불러온다 (파일 주소일 때만 — 한 파일짜리 판의 data: 주소는 그대로)
      var src = G.Img.src(keys.gif); if (!/^(data|blob):/.test(src)) src += (src.indexOf('?') < 0 ? '?' : '&') + 'rv=' + Date.now();
      var loaded = G.Img.wait(new Promise(function (r) { gif.onload = r; gif.onerror = r; }), FX.loadWaitMs || 2500);
      gif.src = src;
      await loaded;
      setTimeout(function () { el.classList.add('on'); }, 30);
    }
    // 연출이 끝날 때까지 — 누르거나 Enter·Space·Esc면 곧장 마지막 장면으로
    await new Promise(function (resolve) {
      var wait = reel ? null : setTimeout(fin, (L === null && keys.sheet ? 600 : discoveryGifMs(d) + 80)), done = false;
      if (reel) reel.done.then(fin);
      function fin() { if (done) return; done = true; if (wait) clearTimeout(wait); if (reel) reel.finish(); unkey(); el.removeEventListener('click', fin); resolve(); }
      var unkey = UI.pushKey(function (e) { if (G.Keys.is(e, 'confirm') || G.Keys.is(e, 'confirmAlt') || G.Keys.is(e, 'cancel')) { fin(); return true; } return true; });
      el.addEventListener('click', fin);
    });
    if (keys.end && !reel) el.classList.add('ended');      // 마지막 장면에서 멈춤 (장면 판은 스스로 마지막 장면에서 멈춰 있다)
    el.classList.add('titled');
    if (G.Audio) G.Audio.sfx('discover');
    await U.sleep(FX.titleMs || 1600);
    el.classList.add('talk');
    // 발견물 그림이 떠 있는 동안에는 사람을 무릎상으로 세우지 않는다 — 그림이 사람을 가리므로, 대화창 안의 얼굴(흉상)로 말한다 (js/ui/ui.js dialogShell scenepic-on)
    if (uiRoot && !uiRoot.classList.contains('scenepic-on')) { uiRoot.classList.add('scenepic-on'); faceTalk = true; }
    // ---- 대화
    var s = S(), p = s.player, me = { name: p.name, portrait: p.portrait };
    var lead = SC.mateSpeaker('first');
    // 세계일주: 모항으로 돌아온 순간 — 발견물 앞에서 외치는 말이 아니라 귀향의 말
    if (d.id === 'circum') {
      var homeC = G.CITY_DATA[p.home] || {}, crew = s.fleet && s.fleet.ships ? s.fleet.ships.reduce(function (a, sh) { return a + (sh.crew || 0); }, 0) : 0;
      await UI.say(U.pick(['제독, ' + (homeC.name || '모항') + '의 등대가 보입니다! 해가 지는 쪽으로 떠나 해가 뜨는 쪽에서 돌아왔습니다!', '저 언덕, 저 종탑… ' + (homeC.name || '모항') + '입니다, 제독. 우리는 정말로 지구를 한 바퀴 돌았습니다!']), lead);
      await UI.say(U.pick(['출항하던 날의 바다로 돌아왔구나. 살아서 이 부두를 밟은 ' + (crew ? crew + '명 ' : '') + '모두가 이 항로의 증인이다.', '세상은 둥글었다. 이제 아무도 그 말을 비웃지 못할 것이다.']), me);
      el.classList.add('out'); await U.sleep(450); if (el.parentNode) el.parentNode.removeChild(el);
      return true;
    }
    if (G.DiscStories && G.DiscStories.enabled(d) && G.DiscStories.has(d)) {
      await G.DiscStories.play(d);
    } else {
    // 외침과 대답: 발견 갈래와 그때의 사정에 따라, 바로 앞에 나온 말은 피해서 (js/data/revealtalk.js)
    var RT = G.RevealTalk, rctx = RT ? RT.context(d) : null;
    var personal = G.WORK_KIN && G.WORK_KIN[d.id] && G.DiscVoice && G.DiscVoice.kin(d);
    if (personal) {
      await UI.say(personal.text, { name: personal.d.name, portrait: SC.mateSpec(personal.m.id), lang: 3 });
    } else {
      await UI.say(RT ? RT.shout(d, rctx) : '제독, 보십시오! 저것이 바로 소문으로만 듣던 ' + d.name + '입니다!', lead);
      await UI.say(RT ? RT.reply(d, rctx) : '마침내 찾았구나. 먼 길을 함께 와 준 덕분이다.', me);
    }
    var aLine = RT && RT.animal(d);
    if (aLine) await UI.say(aLine, lead);
    // 학문으로 기록할 수 있는 전설·화석도 있다. 새끼를 관찰하는 대사와는 따로 가린다.
    var natural = d.cat === 'nature' || d.natural, creature = d.cat === 'creature' && !G.Disc.isPlant(d);
    var art = bestHand('art'), science = creature || d.fossil ? bestHand('sci') : { lv: 0 }, craft = (natural || creature || d.cat === 'geo') ? { lv: 0 } : bestHand('craft'), rec = G.Disc.recordParts ? G.Disc.recordParts(d) : { k: 1 };
    var cook = d.cat === 'trade' && (!RT || !RT.edible || RT.edible(d)) ? bestHand('cook') : { lv: 0 }, music = d.cat === 'people' ? bestHand('music') : { lv: 0 };
    // 그 발견물만의 관찰을 특기가 맞는 부하들이 저마다의 말투로 (js/systems/discvoice.js · js/data/discfacts_1~8.js) — 관찰이 나온 특기는 예전 갈래 말을 건너뛴다
    // 입을 여는 부하는 이번에 1~3명 (DV.count) — 관찰 말이 모자라면 남은 자리만큼 예전 갈래 말(그림·과학·세공·요리·음악)이 채운다
    var talkN = G.DiscVoice && G.DiscVoice.count ? G.DiscVoice.count() : 2;
    var said = {}, dvl = G.DiscVoice ? G.DiscVoice.reveal(d, talkN) : [], room = Math.max(0, talkN - dvl.length);
    function take() { if (room <= 0) return false; room--; return true; }
    for (var dvi = 0; dvi < dvl.length; dvi++) {
      var dv = dvl[dvi];
      if (personal && dv.kin) continue;
      said[dv.sk] = 1;
      await UI.say(dv.text, { name: dv.d.name, portrait: SC.mateSpec(dv.m.id), lang: 3 });
    }
    // 그 발견물을 본 부하의 바람 (아메리카 대학의 신기루 — 「나 같은 사람들도 배울 수 있는 학교라니…」 js/data/amer1630.js)
    var wsh = G.DiscVoice && G.DiscVoice.wish ? G.DiscVoice.wish(d) : null;
    if (wsh) await UI.say(wsh.text, { name: wsh.d.name, portrait: SC.mateSpec(wsh.m.id), lang: 3 });
    if (science.lv && !said.sci && take()) await UI.say(lineFor('sci', science.lv, d), science.speaker);
    if (art.lv && (!said.art || art.lv >= 2 && !dvl.length) && take()) await UI.say(lineFor('art', art.lv, d), art.speaker);
    if (craft.lv && !said.craft && !dvl.length && take()) await UI.say(lineFor('craft', craft.lv, d), craft.speaker);
    if (cook.lv && !said.cook && !dvl.length && take()) await UI.say(lineFor('cook', cook.lv, d), cook.speaker);
    if (music.lv && !said.music && !dvl.length && take()) await UI.say(lineFor('music', music.lv, d), music.speaker);
    if (!art.lv && !science.lv && !craft.lv && !cook.lv && !music.lv && !dvl.length) { var ns = RT ? RT.noSkill(d) : null; if (ns) await UI.say(ns, lead); }
    // 배에 함께 탄 아내·자식도 저마다 5% 확률로 한마디 — 아내는 사랑 이야기, 아이는 나이에 맞게 (js/systems/famvoice.js · js/data/discfam_1~8.js)
    var fam = G.FamVoice ? G.FamVoice.reveal(d) : [];
    for (var fvi = 0; fvi < fam.length; fvi++) await UI.say(fam[fvi].text, fam[fvi].speaker);
    if (rec.k > 1.0001) {
      var extra = Math.round(fame - fame / rec.k);
      var recW = art.lv && craft.lv ? '그림과 기록' : art.lv ? '그림' : '기록';
      await UI.say(U.pickFresh('reveal:record', ['이만큼 자세한 ' + recW + '이라면 유럽의 학자와 궁정도 믿지 않을 수 없겠지요.', '이 ' + recW + '을 보면 의심하던 사람들도 입을 다물 겁니다.', '돌아가서 이 ' + recW + '을 펼치면 궁정이 한동안 시끄럽겠습니다.']), lead);
      if (extra > 0) UI.toast('현장 기록 — ' + (art.lv ? '그림 ' + art.lv + '단계' : '') + (art.lv && craft.lv ? ' · ' : '') + (craft.lv ? '세공 ' + craft.lv + '단계' : '') + ' · 명성 +' + U.num(extra) + ' 더', 'star', 4200);
    }
    }
    el.classList.add('out');
    await U.sleep(450);
    if (el.parentNode) el.parentNode.removeChild(el);
    return true;
    } finally {
      if (reel && reel.stop) reel.stop();
      if (faceTalk && uiRoot) uiRoot.classList.remove('scenepic-on');
      if (el.parentNode) el.parentNode.removeChild(el);
    }
  };

  /** 보고·발표 자리에서 발견물 그림을 다시 띄운다 (js/systems/pitch.js) — 발견 때의 장면 판·GIF를 처음부터 다시 돌리며
      그 앞에서 후원자·부하의 대화가 이어진다 (기다리지 않는다: 그림이 도는 동안 대화창이 뜬다). 그림이 없으면 null.
      opts.title: 제목 꼬리말('보고'·'발표'). 돌려주는 값의 close()로 걷는다. */
  SC.discoveryShow = function (d, opts) {
    opts = opts || {};
    var keys = d ? revealKeys(d) : null; if (!keys) return null;
    var FX = (G.FX && G.FX.reveal) || {}, W = Math.round(576 * (FX.scale || 1.9)), H = Math.round(256 * (FX.scale || 1.9));
    var treasure = d.cat === 'treasure' && !d.natural;
    var el = U.el('div', 'reveal report talk' + (treasure ? ' treasure' : ''));
    el.style.setProperty('--rv-dim', FX.reportDim != null ? FX.reportDim : 0.5);
    el.style.setProperty('--rv-dim-ms', '500ms');
    /* 어둡게 까는 막(el)은 대화하는 사람들 뒤에, 그림·제목(top)은 사람들 위에 — 얼굴은 가리지 않고 아래 끝이 이름표 10px 위 (place) */
    var top = U.el('div', 'reveal report talk rv-top unplaced' + (treasure ? ' treasure' : ''));
    el.innerHTML = '<div class="rv-dim"></div>';
    top.innerHTML = '<div class="rv-frame" style="width:' + W + 'px;height:' + H + 'px">' + (keys.sheet ? '<canvas class="rv-reel" width="1152" height="512"></canvas>' : '<img class="rv-gif" alt="">') + '<img class="rv-end" alt=""></div>' +
      '<div class="rv-title"><b>' + U.esc(d.name) + '</b> ' + U.esc(opts.title || '보고') + '</div>';
    var uiRoot = document.getElementById('ui'); if (uiRoot) { uiRoot.appendChild(el); uiRoot.appendChild(top); } else { UI.add(el); UI.add(top); }
    var end = top.querySelector('.rv-end'), reel = null, dead = false, timer = 0;
    if (keys.end) end.src = G.Img.src(keys.end);
    function ended() { if (!dead && keys.end) top.classList.add('ended'); }
    function place() {
      var info = UI.stageInfo; if (dead || !info) return;
      var root = top.parentNode, Wui = (root && root.offsetWidth) || 1600, faces = info.faces || [];
      var AR = 576 / 256, M = FX.reportFaceGap != null ? FX.reportFaceGap : 8, gap = FX.reportNameGap != null ? FX.reportNameGap : 10;
      var bottom = info.nameTop - gap, topMin = FX.reportTopMin || 64, maxW = Math.min(FX.reportMaxW || 900, Wui - 40), minW = FX.reportMinW || 280;
      var cx = Wui / 2;
      if (faces.length >= 2) { var fs = faces.slice().sort(function (a, b) { return a.left - b.left; }); cx = (fs[0].right + fs[fs.length - 1].left) / 2; }
      function fits(x, y, w, h) { return y >= topMin && faces.every(function (f) { return x + w <= f.left - M || x >= f.right + M || y + h <= f.top - M || y >= f.bottom + M; }); }
      var best = null;
      [cx, Wui / 2].some(function (c) {
        for (var w = maxW; w >= minW; w -= 10) {
          var h = w / AR, x = U.clamp(c - w / 2, 10, Wui - w - 10), y = bottom - h;
          if (fits(x, y, w, h)) { best = { x: x, y: y, w: w, h: h }; return true; }
        }
        return false;
      });
      if (!best) { var w0 = minW, h0 = w0 / AR; best = { x: U.clamp(cx - w0 / 2, 10, Wui - w0 - 10), y: Math.max(topMin, bottom - h0), w: w0, h: h0 }; }   // 자리가 아주 좁으면 가장 작게
      var fr = top.querySelector('.rv-frame'), ti = top.querySelector('.rv-title'), fst = fr.style;
      fst.left = Math.round(best.x) + 'px'; fst.top = Math.round(best.y) + 'px'; fst.width = Math.round(best.w) + 'px'; fst.height = Math.round(best.h) + 'px'; fst.transform = 'none';
      var tst = ti.style; tst.left = Math.round(best.x + best.w / 2) + 'px'; tst.right = 'auto'; tst.transform = 'translateX(-50%)'; tst.margin = '0';
      tst.top = Math.round(best.y + best.h - (ti.offsetHeight || 46) - 10) + 'px';   // 제목 띠는 그림 아래쪽 안에
      top.style.zIndex = info.actorsOnTop ? 61 : 14;   // 사람들이 대화창 층에 서 있으면 그 위로
      top.classList.remove('unplaced');
      top._placed = best;
    }
    document.addEventListener('pu-dlg-layout', place);
    var showTimer = setTimeout(function () { top.classList.remove('unplaced'); }, 1500);   // 대화가 늦게 열려도 그림은 보인다
    place();
    if (keys.sheet) {
      var go = function (L) { if (dead || !L) { if (!L) ended(); return; } reel = G.Reel.play(top.querySelector('.rv-reel'), L, { ms: discoveryMotionMs(d) }); };
      var L0 = G.Reel.now(keys.sheet);
      if (L0) go(L0); else G.Img.wait(G.Reel.load(keys.sheet), FX.loadWaitMs || 2500).then(go, function () { ended(); });
    } else {
      var gif = top.querySelector('.rv-gif'), src = G.Img.src(keys.gif);
      if (!/^(data|blob):/.test(src)) src += (src.indexOf('?') < 0 ? '?' : '&') + 'rv=' + Date.now();
      gif.src = src;
      timer = setTimeout(ended, discoveryGifMs(d) + 80);
    }
    setTimeout(function () { if (!dead) { el.classList.add('on', 'titled'); top.classList.add('on', 'titled'); } }, 30);
    return {
      el: el, top: top, place: place,
      close: async function () {
        if (dead) return; dead = true; clearTimeout(timer); clearTimeout(showTimer);
        document.removeEventListener('pu-dlg-layout', place);
        if (reel && reel.stop) reel.stop();
        el.classList.add('out'); top.classList.add('out'); await U.sleep(380);
        if (el.parentNode) el.parentNode.removeChild(el);
        if (top.parentNode) top.parentNode.removeChild(top);
      }
    };
  };

  /** 보고·발표 자리 (js/systems/pitch.js): 발견물 그림을 사람들 없이 혼자 처음부터 다시 돌린다 — 끝나거나 누르면 걷히고,
      그 뒤에 후원자·부하들이 나와 이야기한다. (QA 2026-10-16 — 그림이 도는 동안 뒤에서 사람들이 번갈아 들고 나며 그림 자리가 흔들려 정신 사나웠다)
      opts.title: 제목 꼬리말('보고'·'발표'). 그림이 없으면 false */
  SC.discoveryReplay = async function (d, opts) {
    opts = opts || {};
    var keys = d ? revealKeys(d) : null; if (!keys) return false;
    var FX = (G.FX && G.FX.reveal) || {}, W = Math.round(576 * (FX.scale || 1.9)), H = Math.round(256 * (FX.scale || 1.9));
    var treasure = d.cat === 'treasure' && !d.natural, playMs = discoveryMotionMs(d);
    var el = U.el('div', 'reveal replay' + (treasure ? ' treasure' : ''));
    el.style.setProperty('--rv-dim', FX.dim != null ? FX.dim : 0.62);
    el.style.setProperty('--rv-dim-ms', '500ms');
    el.innerHTML = '<div class="rv-dim"></div>' +
      '<div class="rv-frame" style="width:' + W + 'px;height:' + H + 'px">' + (keys.sheet ? '<canvas class="rv-reel" width="1152" height="512"></canvas>' : '<img class="rv-gif" alt="">') + '<img class="rv-end" alt=""></div>' +
      '<div class="rv-title"><b>' + U.esc(d.name) + '</b> ' + U.esc(opts.title || '보고') + '</div><div class="rv-skip">누르면 넘어갑니다</div>';
    var uiRoot = document.getElementById('ui'); if (uiRoot) uiRoot.appendChild(el); else UI.add(el);
    var reel = null;
    /** 누르거나 키를 누르거나 ms가 지나면 끝나는 기다림 → {done: Promise, fin()} */
    function waitTap(ms, onFin) {
      var w = {}, done = false, wait = null, unkey = null;
      w.done = new Promise(function (resolve) {
        w.fin = function () { if (done) return; done = true; if (wait) clearTimeout(wait); if (unkey) unkey(); el.removeEventListener('click', w.fin); if (onFin) onFin(); resolve(); };
      });
      if (ms != null) wait = setTimeout(w.fin, ms);
      unkey = UI.pushKey(function (e) { if (G.Keys.is(e, 'confirm') || G.Keys.is(e, 'confirmAlt') || G.Keys.is(e, 'cancel')) w.fin(); return true; });
      el.addEventListener('click', w.fin);
      return w;
    }
    try {
      var gif = el.querySelector('.rv-gif'), end = el.querySelector('.rv-end'), L = null;
      if (keys.end) end.src = G.Img.src(keys.end);
      if (keys.sheet) {
        L = G.Reel.now(keys.sheet);
        if (!L) { setTimeout(function () { el.classList.add('on'); }, 30); L = await G.Img.wait(G.Reel.load(keys.sheet), FX.loadWaitMs || 2500); }
        setTimeout(function () { el.classList.add('on'); }, 30);
        if (L) reel = G.Reel.play(el.querySelector('.rv-reel'), L, { ms: playMs });
      } else {
        var src = G.Img.src(keys.gif); if (!/^(data|blob):/.test(src)) src += (src.indexOf('?') < 0 ? '?' : '&') + 'rv=' + Date.now();
        var loaded = G.Img.wait(new Promise(function (r) { gif.onload = r; gif.onerror = r; }), FX.loadWaitMs || 2500);
        gif.src = src;
        await loaded;
        setTimeout(function () { el.classList.add('on'); }, 30);
      }
      // 연출이 끝날 때까지 (누르거나 Enter·Space·Esc면 곧장 마지막 장면으로)
      var tap = waitTap(reel ? null : (L === null && keys.sheet ? 600 : discoveryGifMs(d) + 80), function () { if (reel) reel.finish(); });
      if (reel) reel.done.then(tap.fin);
      await tap.done;
      if (keys.end && !reel) el.classList.add('ended');
      el.classList.add('titled');
      await waitTap(FX.replayTitleMs || 1400).done;       // 제목을 잠깐 보여 주고 걷는다 (눌러서 넘길 수 있다)
      el.classList.add('out');
      await U.sleep(420);
    } catch (e) { console.error(e); }
    finally {
      if (reel && reel.stop) reel.stop();
      if (el.parentNode) el.parentNode.removeChild(el);
    }
    return true;
  };

  // ---------------------------------------------------------------- resume from a loaded save
  G.Game.resume = function () {
    if (G.Colony) G.Colony.apply();      // 이 일지의 개척 도시를 도시 자료에 넣는다 (다른 것보다 먼저 — 개척 도시에 머물던 일지)
    if (G.Lair) G.Lair.apply();          // 이 일지에서 찾은 해적 소굴 (js/systems/pirate_lair.js — 소굴에 머물던 일지)
    if (G.Wanted) G.Wanted.applyRecruits();
    if (G.ColonySp) G.ColonySp.apply();   // 식민지의 후원자 (개척 도시 다음 — js/systems/colonysponsor.js)
    if (G.Names) G.Names.apply();
    if (G.Wander) G.Wander.apply();      // 철새 — 옛 저장에는 처음 불러올 때 생긴다
    if (G.Siblings) G.Siblings.apply();   // 동생 항해사 (js/systems/siblings.js)
    if (G.Family && G.Family.fixNames) G.Family.fixNames();   // 아이는 아버지의 성을 따른다 — 성이 빠진 채 지어진 이름에 성을 붙인다 (2026-10-26)
    var s = G.Game.state;
    if (!s.settings) s.settings = { diff: 'normal', speed: 1 };
    if (s.fleet && s.fleet.mat == null) s.fleet.mat = (G.BALANCE && G.BALANCE.matStart) || 10;   // 자재가 생기기 전 저장 파일
    // 불러오는 그림을 띄운 채 바다·탐험·도시를 미리 준비하고 들어간다 (js/ui/loader.js · main.js Game.launch)
    return G.Game.launch('항해 일지를 펼치는 중…', function () {
      if (s.battle) G.Game.go('battle', { battle: s.battle });
      else if (s.loc.mode === 'sea') G.Game.go('sea', { resume: true });
      else if (s.loc.mode === 'land' && G.Scenes.land) G.Game.go('land', { resume: true });
      else G.Game.go('city', { cityId: s.loc.city, load: true });
    }, s.battle ? 'battle' : s.loc.mode);
  };
})(window.G = window.G || {});
