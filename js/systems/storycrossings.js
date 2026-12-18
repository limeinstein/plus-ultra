/* 각 이야기 수첩에 다른 주인공과 이어지는 장면을 펼친다. 읽은 기록은 현재 이야기 안에 둔다. */
(function (G) {
  'use strict';
  var X = G.StoryCrossings = {}, D = G.STORY_CROSSINGS, U = G.U, UI = G.UI;
  var heroes = { story: G.STORY, song: G.SONG, jhook: G.JHOOK, gold: G.GOLD, arslan: G.ARSLAN };
  var cast = {
    MT: [heroes.story.name, 'captain', 'ib', 'm', 'portraits/player/navigator_white', 'characters/player_half_navigator_white'],
    SY: [heroes.song.name, 'native', 'kr', 'f', 'portraits/player/soyoung', 'characters/player_half_soyoung'],
    JS: [heroes.jhook.name, 'captain', 'ne', 'f', 'portraits/player/jessica', 'characters/player_half_jessica'],
    AD: [heroes.gold.name, 'merchant', 'ne', 'm', 'portraits/story-player/adrian', 'portraits/story-player/adrian_half'],
    AR: [heroes.arslan.name, 'captain', 'ot', 'm', 'portraits/story-player/arslan', 'portraits/story-player/arslan_half'],
    GC: ['자코모 카사노바', 'noble', 'it', 'm', 'portraits/player/casanova', 'characters/player_half_casanova'],
    AN: ['안셀무 신부', 'priest', 'ib', 'm', 'portraits/mates/anselmo'],
    SM: ['스미스', 'sailor', 'ne', 'm', 'portraits/mates/jh_smith'],
    EL: ['엘리너르 더비트', 'merchant', 'ne', 'f', 'portraits/pools/mates/nl/f/02']
  };
  var reading = false;
  function modeOf(s) { return s && Object.keys(D).find(function (mode) { return !!s[mode]; }); }
  function seen(t, scene) { return !!(t.crossings && t.crossings[scene.id]); }
  function heading(scene) { return scene.record ? '후대에 전해진 기록' : '항해 중의 만남'; }
  function available(t, scene) {
    return (!scene.after || t.crossings && t.crossings[scene.after]) &&
      (!scene.trace || (t.found || []).indexOf(scene.trace) >= 0) &&
      (!scene.beat || t.beats && t.beats[scene.beat] != null) &&
      (!scene.end || t.end === 'done') && (!scene.finale || t.finale != null);
  }
  function chapters(s, mode) {
    var t = s && s[mode];
    if (!t || !(t.prologue || t.end || t.finale != null)) return [];
    return D[mode].filter(function (scene) { return seen(t, scene) || available(t, scene); });
  }
  function speaker(id, scene) {
    if (id === 'N') return {};
    if (id === 'DH') return G.Story.father();
    var row = cast[id], face = row[4], half = row[5];
    if (id === 'JS' && scene.elderJessica) {
      face = 'portraits/npc/gs_JS'; half = face + '_half';
    }
    var portrait = G.Art.npcSpec('crossing_' + id, row[1], row[2], row[3]);
    if (face) G.Art.withImg(portrait, [face]);
    return { name: row[0], portrait: portrait, half: half ? [half] : [], rigId: 'story_crossing:' + id };
  }
  async function play(s, scene, lines) {
    for (var i = 0; i < lines.length && G.Game.state === s; i++) {
      var line = lines[i];
      if (Array.isArray(line)) await UI.say(line[1], speaker(line[0], scene));
      else {
        var choice = await UI.ask(line.ask, line.opts.map(function (option, index) {
          return { label: option[0], value: index };
        }), speaker(line.by, scene));
        var branch = line.opts[choice == null ? 0 : choice];
        if (branch) await play(s, scene, branch[1]);
      }
    }
  }
  async function read(s, mode, scene) {
    if (reading || G.Game.state !== s || chapters(s, mode).indexOf(scene) < 0) return;
    reading = true;
    var shown = false;
    try {
      if (scene.art && G.StoryArt) shown = await G.StoryArt.show('crossings/' + scene.art, scene.title);
      await play(s, scene, scene.lines);
      if (G.Game.state === s && !seen(s[mode], scene)) {
        var t = s[mode]; if (!t.crossings) t.crossings = {};
        t.crossings[scene.id] = true;
        G.State.log(heading(scene) + ' · ' + scene.title, 'D');
      }
    } finally {
      try { if (shown) await G.StoryArt.end(); }
      finally { reading = false; }
    }
  }
  X.page = function (el, mode) {
    var s = G.Game.state, host = U.el('section', 'story-crossings');
    function group(scenes) {
      if (!scenes.length) return;
      var title = U.el('h4'), table = U.el('table', 'tbl');
      title.textContent = heading(scenes[0]);
      host.append(title, table);
      scenes.forEach(function (scene) {
        var row = table.insertRow(), done = seen(s[mode], scene);
        row.insertCell().textContent = scene.record || (!done && scene.place) || heroes[scene.with].name;
        var button = U.el('button', 'btn small');
        button.type = 'button';
        button.textContent = scene.title;
        button.dataset.crossing = scene.id;
        button.onclick = async function () {
          button.disabled = true;
          try { await read(s, mode, scene); }
          catch (err) { console.error(err); }
          finally { if (host.isConnected) show(); }
        };
        row.insertCell().appendChild(button);
        row.insertCell().textContent = done ? '읽음' : '안 읽음';
      });
    }
    function show() {
      var open = chapters(s, mode);
      if (!open.length) return;
      host.replaceChildren();
      group(open.filter(function (scene) { return !scene.record; }));
      group(open.filter(function (scene) { return scene.record; }));
      host.appendChild(U.el('div', 'sep'));
      if (!host.parentNode) {
        if (mode === 'arslan') el.appendChild(host);
        else el.prepend(host);
      }
    }
    show();
  };
  X.todo = function (c) {
    var s = G.Game.state, mode = modeOf(s);
    if (!mode) return [];
    var scene = chapters(s, mode).find(function (item) { return !seen(s[mode], item) && item.ports.indexOf(c.id) >= 0; });
    return scene ? [{ icon: 'book', text: '이야기 수첩 — ' + U.esc(scene.title), onClick: function () { G.Info.open(mode); } }] : [];
  };
})(window.G = window.G || {});
