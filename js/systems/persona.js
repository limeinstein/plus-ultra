/* 성격형 (G.Persona) — 얼굴 그림 하나에 성격형 하나.
   · 같은 얼굴이면 항해사·후원자·마을 사람 어느 자리에서든 같은 성격으로 말한다. 자리에 따라 말씨(하오·하게·하십시오·해요)만 바뀐다.
   · 자료: js/data/personas.js·personas_f.js (성격과 대사) · js/data/facepersona.js (얼굴 → 성격형, tools/face_persona.cjs가 만든다)
     · js/data/matelines.js (항해사 한 사람만의 한마디). 조정값: G.BALANCE.persona
   · 표에 없는 새 얼굴은 그림 이름으로 정한다 — 그래서 표를 고치기 전에도 같은 얼굴은 늘 같은 성격이다.
   · 쓰는 곳: banter.js(toneOf) · voice.js(of·chat) · sponsor.js(again·small) · city/residents.js · city/tavern.js */
(function (G) {
  'use strict';
  var U = G.U, PS = {}, table = null;
  G.Persona = PS;
  function P() { return G.PERSONAS || {}; }
  function cfg() { return (G.BALANCE && G.BALANCE.persona) || {}; }
  PS.chance = function (k) { var v = cfg()[k]; return U.chance(v == null ? 0.5 : v); };

  /** 그림 파일 → 얼굴 이름 (portraits/ 와 확장자를 뗀 것) */
  PS.faceName = function (file) { return file ? String(file).replace(/^.*?portraits\//, '').replace(/\.\w+$/, '') : null; };
  /** 초상 정보가 지금 실제로 보여 줄 그림의 얼굴 이름 */
  PS.faceOf = function (spec) {
    var A = G.Art, I = G.Img; if (!spec || !A || !A.portraitKeys || !I) return null;
    var k = I.pick(A.portraitKeys(spec));
    return k ? PS.faceName(I.path(k)) : null;
  };
  function map() {
    if (table) return table;
    table = {};
    var F = G.FACE_PERSONA || {};
    Object.keys(F).forEach(function (key) { F[key].split('|').forEach(function (f) { if (f) table[f] = key; }); });
    return table;
  }
  /** 얼굴 이름 → 성격형 키. 표에 없으면 성별이 맞는 성격형 가운데 그림 이름으로 하나 (아이·노인 성격은 빼고) */
  PS.keyOf = function (face, g) {
    if (!face) return null;
    var k = map()[face]; if (k && P()[k]) return k;
    var sex = /\/f\/|_f$/.test(face) ? 'f' : /\/m\/|_m$/.test(face) ? 'm' : g === 'f' ? 'f' : 'm';
    var L = Object.keys(P()).filter(function (x) { var p = P()[x]; return p.g === sex && !/^(old|child)_/.test(p.type); }).sort();
    return L.length ? L[Math.abs(U.strHash('persona:' + face)) % L.length] : null;
  };
  PS.of = function (spec) { var k = PS.keyOf(PS.faceOf(spec), spec && spec.g); return k ? P()[k] : null; };

  /** 다섯 이야기(아버지의 사진·아르슬란·제시카 후크·황금의 바다·바닷길 노래)의 주인공과 동료는 말투표가 따로 있다 (docs/이야기_말투표.md) — 성격형을 씌우지 않는다 */
  G.PERSONA_KEEP = /^(story|ar|jh|gs|sy)_/;
  PS.kept = function (id) { return G.PERSONA_KEEP.test(id); };
  /** 성격형 대사를 쓸 수 있나. 다른 언어에서는 그 대사의 번역이 들어온 뒤부터 — 그 전에는 번역된 예전 말투로 (갈래는 얼굴대로) */
  PS.speaks = function () { var I = G.I18N; return !I || I.isKo() || I.tr(P().oath.greet.mid[0], true) != null; };
  /** 부하의 성격형 */
  PS.mate = function (id) { return !PS.kept(id) && G.Art && G.Art.mateSpec ? PS.of(G.Art.mateSpec(id)) : null; };
  /** 그 항해사만의 한마디 */
  PS.mateLine = function (id) { return (PS.speaks() && (G.MATE_LINES || {})[id]) || null; };

  // 후원자의 말씨 (js/data/sponsorvoice.js의 갈래 → 성격형 lord의 말씨)
  var LORD_REG = { king: 'hao', scholar: 'hao', priest: 'hao', noble: 'hage', eastKing: 'hage', merchant: 'sp', official: 'sp', queen: 'yo', eastQueen: 'yo' };
  /** 후원자의 성격이 드러나는 [맞이, 한담, 한담]. 성격형에 그 말씨가 없으면 null — 부르는 쪽은 원래 말투를 쓴다 */
  PS.lord = function (spec, voiceKey) { var p = PS.speaks() && PS.of(spec); return (p && p.lord && p.lord[LORD_REG[voiceKey]]) || null; };

  /** 마을 사람의 한담. 성직자에게는 점잖은 하오체 한담을 쓴다 */
  PS.npc = function (who) {
    var p = PS.speaks() && PS.of(who && who.portrait); if (!p) return null;
    if (who.clergy) return p.g === 'm' && p.lord ? p.lord.hao.slice(1) : null;
    return p.npc || null;
  };
})(window.G = window.G || {});
