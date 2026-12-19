/* 이야기 원화: 사건 대화와 함께 보여 주고, 수첩에서 다시 펼친다. */
(function (G) {
  'use strict';
  var SA = G.StoryArt = {}, current = null;
  SA.show = async function (key, title) {
    if (!G.Img.has(key) || !G.FamEv) return false;
    if (current) await SA.end();
    current = G.FamEv.showPic({ img: key, title: title || '', noStand: true, objectFit: 'contain' });
    if (!current) return false;
    current.box.classList.add('story-art-shot');
    await current.ready;
    return true;
  };
  // 원화가 없는 장면은 그 자리의 배경과 사람들의 무릎상으로 꾸린다 (js/art/eventshot.js). 이야기마다 말하는 사람을 찾는 곳이 다르다.
  var TELLER = { arslan: 'Arslan', jhook: 'JHook', gold: 'GoldSea', photo: 'Story' }, staged = 0;
  function stageBg(o) {
    var K = G.Img.chain, s = G.Game && G.Game.state, loc = s && s.loc;
    if (Array.isArray(o.bg)) return o.bg;
    var c = G.CITY_DATA[o.city != null ? o.city : loc && loc.mode === 'city' ? loc.city : (s && s.player.home)];
    if (!c) return [];
    if (o.place) return K.interior(o.place, c);
    return o.bg === 'night' ? K.city(c, 'night').concat(K.bg(c)) : K.bg(c);
  }
  /** stage: { bg: [그림 열쇠] | 'city' | 'night', place: 건물 종류, city: 도시 번호, cast: [[말하는 기호, 가로 자리 0~1, 주인공인가]], light } */
  SA.stage = async function (mode, shot, beat) {
    var o = shot.stage, teller = G[TELLER[mode]], mine = ++staged;
    if (!G.EventShot || !G.EventShot.compose || !G.FamEv || !teller || !teller.who) return false;
    var bg = stageBg(o);
    var cast = (o.cast || []).map(function (c) {
      var sp = teller.who(c[0], beat);
      return { half: (sp && sp.half) || [], x: c[1], lead: !!c[2] };
    }).filter(function (c) { return G.Img.pick(c.half); });
    if (!G.Img.pick(bg) || !cast.length) return false;
    var cv = await G.EventShot.compose({ bg: bg, cast: cast, light: o.light || 'day', sparkle: false, bgY: o.bgY });
    if (mine !== staged) return false;   // 그리는 사이 다음 장면으로 넘어갔다
    if (current) await SA.end();
    current = G.FamEv.showPic({ canvas: cv, title: shot.title || '', noStand: true });
    if (!current || !current.box) { current = null; return false; }
    current.box.classList.add('story-art-shot');
    return true;
  };
  SA.end = function () { var h = current; current = null; staged++; return h ? h.stop() : Promise.resolve(); };
  /** 저장된 진행은 바꾸지 않고, 각 대사 원문에 맞는 장면을 보여 준다. */
  SA.line = async function (mode, beat, line, index) {
    var plan = (G.STORY_ART[mode] || {}).beats || {}, shots = plan[beat] || [];
    for (var j = 0; j < shots.length; j++) {
      var shot = shots[j], text = Array.isArray(line) ? line[1] : (line && line.ask) || '';
      if ((shot.at != null && shot.at === index) || (shot.text && text.indexOf(shot.text) >= 0)) {
        if (shot.stage) { try { await SA.stage(mode, shot, beat); } catch (e) { console.error(e); } }
        else await SA.show(shot.img, shot.title);
      }
    }
  };
  // 나이별 기본 초상은 일반 제독과 함께 고른다. 이야기에서 얻은 복장만 여기서 바꾼다.
  SA.costume = function (p, stage) {
    var s = G.Game && G.Game.state;
    p = p || (s && s.player);
    if (!s || !s.arslan || p !== s.player || p.generation > 1) return null;
    var beat = G.Arslan.currentBeat, suffix = stage === 'elderly' ? '_elderly' : stage === 'middle' ? '_thirties' : '';
    if (beat === 'f_eve' || beat === 'f_rome' || beat === 'f_bed') return 'portraits/story-player/arslan_cardinal' + suffix;
    if (s.arslan.beats && s.arslan.beats.a4_crown != null) return 'portraits/story-player/arslan_crown' + suffix;
    return null;
  };
  var mateYears = G.FX && G.FX.storyMateAge || {}, mateMode = Object.create(null);
  Object.keys(mateYears).forEach(function (mode) {
    Object.keys(mateYears[mode].ages).forEach(function (id) { mateMode[id] = mode; });
  });
  var original = { little_prince: 'portraits/npc/ar_LP', scheherazade: 'portraits/npc/ar_SH', jina: 'portraits/history/wm_jina' };
  SA.mateAge = function (id) {
    var mode = mateMode[id], first = mateYears[mode], s = G.Game && G.Game.state;
    if (!first || !s || !s[mode]) return null;
    return first.ages[id] + ((s.date && s.date.y || first.year) - first.year);
  };
  // 수첩에서는 나이를 직접 지정한다. 실제 항해에서는 해당 이야기의 연도만 읽는다.
  SA.matePair = function (id, age) {
    var mode = mateMode[id], first = mateYears[mode], I = G.Img;
    if (!first) return null;
    if (age == null) age = SA.mateAge(id);
    if (age == null) return null;
    if (id === 'giacomo') {
      var hero = { look: 'casanova' };
      return { img: I.pick(I.chain.heroPortrait(hero, age)), half: I.pick(I.chain.heroHalf(hero, age)) };
    }
    var limit = G.FX.heroPortraitAge;
    var stage = age < limit.teen ? 'child' : age < limit.adult ? 'teen' :
      age < limit.middle ? 'young' : age < limit.elderly ? 'mid' : 'old';
    var key = 'portraits/story-mates/' + id + '_' + stage;
    // 원래 나이에는 그 인물의 기존 원화를 쓴다. 새 파일 한쪽만 빠져도 둘을 함께 되돌린다.
    if (!I.has(key) || !I.has(key + '_half')) key = original[id] || 'portraits/mates/' + id;
    return I.has(key) && I.has(key + '_half') ? { img: key, half: key + '_half' } : null;
  };
  SA.mate = function (id) {
    var pair = SA.matePair(id);
    return pair && pair.img;
  };
  SA.speaker = function (mode, k) {
    var s = G.Game.state, key;
    if (mode === 'jhook' && k === 'JG' && s.date.y < 1553) key = 'portraits/npc/jh_JG_child';
    if (mode === 'gold' && k === 'JS') key = 'portraits/npc/gs_' + (s.gold && s.gold.act >= 15 ? 'JS99' : 'JS');
    if (mode === 'gold' && k === 'SY') key = 'portraits/story-player/soyoung_elderly';
    if (!key || !G.Img.has(key)) return null;
    return { name: k === 'JG' ? '제인 그레이' : k === 'JS' ? '제시카 후크' : '소영',
      rigId: 'npc:' + key, portrait: G.Art.withImg(G.Art.npcSpec(key, 'native', 'ne', 'f'), [key]), half: [key + '_half'] };
  };
  function galleryButton(host, title, label, shots, portraits, growth) {
    var open = document.createElement('button'); open.className = 'btn small';
    open.textContent = label + ' ' + shots.length + (portraits ? '쌍' : '장');
    open.onclick = function () {
      var w = G.UI.window({ title: title + ' · ' + label, icon: 'scroll', width: 1050, html: '<div class="story-art-gallery"></div>', buttons: [{ label: '닫는다', value: null }] });
      var root = w.content || w.el, grid = root.querySelector('.story-art-gallery');
      if (growth) grid.classList.add('story-mate-growth');
      shots.forEach(function (shot) {
        var b = document.createElement('button'); b.className = 'story-art-card';
        var im = document.createElement('img'); im.src = G.Img.src(shot.img); im.alt = shot.title; im.loading = 'lazy';
        var label = document.createElement('span'); label.textContent = shot.title;
        b.appendChild(im); b.appendChild(label); grid.appendChild(b);
        b.onclick = function () {
          var src = G.U.esc(G.Img.src(shot.img)), name = G.U.esc(shot.title);
          var html = portraits ? '<div class="story-portrait-pair"><img src="' + src + '" alt="' + name + ' 얼굴상"><img src="' + G.U.esc(G.Img.src(shot.half || shot.img + '_half')) + '" alt="' + name + ' 무릎상"></div>'
            : '<img style="display:block;width:100%;height:auto" src="' + src + '" alt="' + name + '">';
          G.UI.window({ title: shot.title, icon: 'scroll', width: portraits ? 840 : 1180, height: portraits ? 790 : undefined,
            html: html, buttons: [{ label: '닫는다', value: null }] });
        };
      });
    };
    host.appendChild(open);
  }
  SA.mateGallery = function (mode, host) {
    var data = G[mode.toUpperCase()], ages = G.FX.heroPortraitAge, shots = [];
    if (!data || !mateYears[mode]) return;
    Object.keys(G.storyMateJoins(data)).forEach(function (id) {
      var d = G.MATE[id];
      if (!d) return;
      [ages.child, ages.teen, ages.adult, ages.middle, ages.elderly].forEach(function (age) {
        var pair = SA.matePair(id, age);
        if (pair) shots.push({ title: d.name + ' · ' + age + '세', img: pair.img, half: pair.half });
      });
    });
    if (shots.length) galleryButton(host, data.title, '동료 성장 초상', shots, true, true);
  };
  SA.gallery = function (mode, host) {
    var d = G.STORY_ART[mode]; if (!d) return;
    galleryButton(host, d.title, '특별 원화', d.gallery, false);
    if (d.portraits) galleryButton(host, d.title, '인물 초상', d.portraits, true);
  };
})(window.G = window.G || {});
