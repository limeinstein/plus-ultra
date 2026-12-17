/* 그 고장 이야기 (G.RegionTalk) — 건물의 마을 사람이 성격형 한담 사이에 제 고장 이야기를 섞는다 (2026-12-18 사용자 요청 「NPC들은 각 성격과 지역성을 남겨줘」)
   · 자료: js/data/regiontalk.js (G.REGION_TALK) — 나라·고장 묶음마다 [하십시오체, 해요체] 한 쌍씩
   · 누가: 한 사람은 늘 같은 이야기 몇 가지만 한다(얼굴 이름으로 고른다). 말씨는 그 얼굴의 성격형대로 바꾼다 (G.DiscVoice.conv)
     — 같은 얼굴은 어느 자리에서든 같은 성격(js/systems/persona.js), 고장 이야기는 그 위에 얹는 한 겹이다
   · 아이 얼굴·성직자·묶음이 없는 고장(여러 사회를 한 말버릇으로 묶지 않으려고 비워 둔 곳)은 고장 이야기를 하지 않는다
   · 쓰는 곳: js/city/residents.js smallTalk. 조정값: G.BALANCE.charVoice.region (한 사람이 섞어 쓰는 고장 이야기 수)
   · 다른 언어에서는 번역이 들어온 뒤부터 */
(function (G) {
  'use strict';
  var U = G.U, RT = {};
  G.RegionTalk = RT;
  // 손님 앞에서의 말씨: 성격형의 기본 말씨가 반말이면 남자는 하오체, 여자는 해요체로 손님을 맞는다 (성격형 npc 대사와 같게)
  var REG = { m: { sp: 'sp', yo: 'yo', hao: 'hao', hage: 'hage', ban: 'hao' }, f: { sp: 'sp', yo: 'yo', hao: 'hao', hage: 'hage', ban: 'yo' } };
  function has(a, v) { return !a || a.indexOf(v) >= 0; }
  /** 그 도시의 묶음 — 나라와 고장이 함께 맞는 첫 묶음 */
  RT.groupOf = function (c) {
    var T = G.REGION_TALK; if (!T || !c) return null;
    for (var i = 0; i < T.length; i++) if ((T[i].n || T[i].r) && has(T[i].n, c.nation) && has(T[i].r, c.region)) return T[i];
    return null;
  };
  function speaks(g) { var I = G.I18N; return !I || I.isKo() || I.tr(g.lines[0][0], true) != null; }
  /** 그 사람이 하는 고장 이야기 (제 말씨로 바꾼 글) — 없으면 null */
  RT.lines = function (c, who) {
    var g = RT.groupOf(c); if (!g || !who || who.clergy || !speaks(g)) return null;
    var p = G.Persona && G.Persona.of(who.portrait); if (!p || /^child_/.test(p.type)) return null;
    var n = (G.BALANCE.charVoice || {}).region; n = n == null ? 2 : n; if (n <= 0) return null;
    var reg = (REG[p.g === 'f' ? 'f' : 'm'] || {})[p.reg] || (p.g === 'f' ? 'yo' : 'hao');
    var seed = Math.abs(U.strHash('rt:' + (who.rigId || who.name || '') + ':' + c.id)), L = g.lines, out = [];
    for (var i = 0; i < L.length && out.length < n; i++) {
      var pair = L[(seed + i * 3) % L.length], t = G.DiscVoice ? G.DiscVoice.conv(pair, reg) : pair[1];
      if (out.indexOf(t) < 0) out.push(t);
    }
    return out;
  };
})(window.G = window.G || {});
