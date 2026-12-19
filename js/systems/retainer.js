/* 가문의 가신 (G.Retainer) — 대사·조정값: js/data/retainer.js (G.RETAINER · G.BALANCE.retainer). 2026-12-18 사용자 요청
   「항해사의 교육과 가신화」 · 「스승이 후계자의 부관으로」 피드백. 적자·서자 구분은 넣지 않는다(사용자 결정).
   ■ 단계: 일반 항해사 → 신임(trustYears 함께 · 충성 trustLoyal↑ — 따로 적지 않고 그때그때 본다) → 가신(맹세) → 가신장(한 사람) → 원로(세대 교체 뒤)
     아내·남편·동생·배에 탄 자식은 가신이 되지 않는다.
   ■ 충성의 맹세: 신임하는 부하가 oathYears 함께하고 충성 oathLoyal↑이면 달마다 oathChance로 스스로 맹세를 청한다(도시·바다·뭍에서 다른 창이 없을 때).
     자택 「가문의 가신」에서 먼저 물을 수도 있다. 가신은 max명까지(원로 빼고).
   ■ 가신이 되면: 노후 귀향 없음 · 병·노환의 사망 위기 가능성 ×leaveK · 세대 교체 때 노장이어도 선대와 함께 내리지 않는다(js/systems/oldguard.js)
     · 가문의 교육 — 선실에서 특기를 익히는 속도 +eduK(지력 30→90) (js/systems/cabins.js CB.grow)
     · 급료가 밀린 달 충성은 unpaidDrop만 떨어지는 대신 서운함(sour)이 쌓인다(js/systems/world.js). 할 일 없이 idleMonths달, 다른 가신을 해고하면(js/systems/matedismiss.js)도 쌓인다.
       서운함이 sourEvent에 닿으면 「가신의 실망」 — 밀린 녹봉을 치르거나 · 기다려 달라 하거나(매력) · 일을 주겠다 하거나 · 맹세를 거둔다.
   ■ 가신장: 자택 메뉴에서 세운다(chiefYears 함께 · 맹세한 지 chiefSworn해). 아이의 스승이 되면 chiefTeach배로 가르친다.
   ■ 스승: 견습·항해사로 배에 탄 아이(mentorAge)에게 신임 이상인 부하를 스승으로 붙인다(배에 태울 때 · 자택 「가족」 · 「가문의 가신」).
     달마다 스승이 가장 잘하는 특기와 짝 특기(G.RETAINER_PAIR)·함께 자라는 능력·스승이 잘하는 말을 배운다(견습 때만 — 어른 항해사는 선실에서).
     스승이 다른 배의 선장이면 가르치지 못한다. 바다 위에서 넷의 사건이 차례로 — 처음 키 · 꾸중 · 옛이야기 · 스승을 넘어선 날.
   ■ 세대 교체(G.Family.succeed → RT.atSucceed): 뒤를 잇는 아이의 스승은 새 제독의 부관이 된다(처음 키를 잡던 날의 대사).
     선대의 가신장 · elderYears 넘게 섬긴 가신은 원로가 되고, 스승은 새 가신장이 된다. 가신은 모두 맹세대로 남는다.
   ■ 저장: s.retainer = {seq, last: 맹세 사건 날, dd: 바다 사건을 굴린 날, pend: [{kind: oath|sour|sea, id, ki}], book: [{id, name, y0, y1, gens: [대], top, how}]}
           m.vas = {r: v|c|e, y, day, gen, sour, owed, owedM, idle, why} · m.vasNo(다시 청할 날) · m.vasT(신임을 알렸다)
           아이 k.mentor = {id, y, mo, bond, step, last, helm} */
(function (G) {
  'use strict';
  var U = G.U;
  var RT = G.Retainer = {};
  function S() { return G.Game && G.Game.state; }
  function K() { return G.BALANCE.retainer; }
  function D() { return G.RETAINER; }
  function R() { return G.R; }
  function F() { return G.Family; }
  function st() { var s = S(); var o = s.retainer || (s.retainer = { seq: 0, last: null, dd: null, pend: [], book: [] }); if (!o.pend) o.pend = []; if (!o.book) o.book = []; return o; }
  RT.st = st;
  function fill(t, o) {
    return String(t).replace(/\{(\w+)(?::([^}]+))?\}/g, function (all, key, pair) {
      if (o[key] == null) return all;
      var w = String(o[key]); return pair ? U.j(w, pair) : w;
    });
  }
  RT.fill = fill;
  function row(id) { return ((S() && S().mates) || []).filter(function (m) { return m.id === id; })[0] || null; }
  function years(m) { return G.MateLeave ? G.MateLeave.years(m) : 0; }
  function loyal(m) { return m.loyal == null ? 70 : m.loyal; }
  function gen() { var p = S().player; return (p && p.generation) || 1; }
  function nm(id) { var d = G.MATE[id]; return d ? d.name : id; }
  function isWife(id) { var p = S().player; return p.wife === id || !!(G.Wives && G.Wives.of && G.Wives.of(id)) || !!(G.Husbands && G.Husbands.is && G.Husbands.is(id)); }
  function stat(m, i) { var d = G.MATE[m.id], st0 = R().mateStats && d && d.st ? R().mateStats(m).st : (d && d.st) || [50, 50, 50, 50]; return st0[i] || 50; }
  function lerp(a, b, t) { return a + (b - a) * U.clamp(t, 0, 1); }
  function tut() { return !!(G.Tutorial && G.Tutorial.active && G.Tutorial.active()); }

  // ---------------------------------------------------------------- 누구
  /** 가신이 될 수 있는 사람인가 (아내·남편·동생·자식 · 정의 없는 사람은 아니다) */
  RT.eligible = function (m) { var d = m && G.MATE[m.id]; return !!(d && !d.sib && !isWife(m.id) && !(R().mateHidden && R().mateHidden(m))); };
  RT.rank = function (m) {
    if (!m) return null;
    if (m.vas && m.vas.r) return m.vas.r;
    return RT.trusted(m) ? 't' : null;
  };
  RT.trusted = function (m) { return RT.eligible(m) && years(m) >= K().trustYears && loyal(m) >= K().trustLoyal; };
  /** 맹세한 가신 (가신·가신장) */
  RT.sworn = function (m) { return !!(m && m.vas && (m.vas.r === 'v' || m.vas.r === 'c')); };
  /** 가문의 사람 (가신·가신장·원로) */
  RT.house = function (m) { return !!(m && m.vas && m.vas.r); };
  RT.count = function () { return (S().mates || []).filter(RT.sworn).length; };
  RT.chief = function () { return (S().mates || []).filter(function (m) { return m.vas && m.vas.r === 'c'; })[0] || null; };
  RT.canOath = function (m) {
    var s = S(), k = K();
    return RT.trusted(m) && !m.vas && years(m) >= k.oathYears && loyal(m) >= k.oathLoyal && !(m.vasNo && s.day < m.vasNo);
  };
  RT.canChief = function (m) {
    var s = S(), k = K();
    return !!(m && m.vas && m.vas.r === 'v' && years(m) >= k.chiefYears && s.date.y - (m.vas.y || s.date.y) >= k.chiefSworn);
  };
  RT.rankName = function (m) { var r = RT.rank(m); return r ? D().rank[r] : ''; };
  /** 수첩 「동료」의 꼬리표 */
  RT.tag = function (m) {
    var r = RT.rank(m); if (!r) return '';
    var t = D().rank[r], tip = D().rankDesc[r];
    if (RT.sworn(m) && m.vas.sour) t += ' · 서운함 ' + m.vas.sour;
    var kid = RT.pupilOf(m);
    var out = '<span class="tag" title="' + U.esc(tip) + '">' + U.esc(t) + '</span>';
    if (kid) out += '<span class="tag" title="이 아이의 스승 — 견습으로 배에 탄 동안 달마다 가르친다">스승 · ' + U.esc(F().given(kid) || kid.name) + '</span>';
    return out;
  };
  /** 이 사람이 스승인 아이 */
  RT.pupilOf = function (m) {
    var p = S().player; if (!m || !p || !p.kids) return null;
    return p.kids.filter(function (k) { return k.mentor && k.mentor.id === m.id && !k.lost; })[0] || null;
  };

  // ---------------------------------------------------------------- 다른 체계가 묻는 값
  /** 가문의 교육 — 선실 수련 배수 (js/systems/cabins.js) */
  RT.growK = function (m) {
    if (!RT.house(m)) return 1;
    var k = K(), it = stat(m, 1);
    return 1 + lerp(k.eduK[0], k.eduK[1], (it - k.eduInt[0]) / (k.eduInt[1] - k.eduInt[0]));
  };
  /** 병·노환에 따른 사망 위기 배수 (js/systems/mateleave.js) */
  RT.leaveK = function (m) { var r = m && m.vas && m.vas.r; return r ? (K().leaveK[r] == null ? 1 : K().leaveK[r]) : 1; };
  /** 급료를 못 치른 달 떨어지는 충성 (js/systems/world.js) — 가신은 덜 떨어지는 대신 서운함이 쌓인다(RT.newMonth) */
  RT.unpaidDrop = function (m) { return RT.house(m) ? K().unpaidDrop : 20; };
  /** 세대 교체 때 선대와 함께 내리지 않는 사람 (js/systems/oldguard.js) — 가문의 사람과 뒤를 잇는 아이의 스승 */
  RT.stays = function (m, k) { return RT.house(m) || !!(k && k.mentor && m && k.mentor.id === m.id); };

  // ---------------------------------------------------------------- 가문의 기록
  function bookOf(id) { var b = st().book; for (var i = b.length - 1; i >= 0; i--) if (b[i].id === id && !b[i].y1) return b[i]; return null; }
  function bookOpen(m) {
    var b = bookOf(m.id);
    if (!b) { b = { id: m.id, name: nm(m.id), y0: S().date.y, gens: [gen()], top: m.vas.r }; st().book.push(b); }
    var order = 'tvce'; if (order.indexOf(m.vas.r) > order.indexOf(b.top)) b.top = m.vas.r;
    if (b.gens.indexOf(gen()) < 0) b.gens.push(gen());
    return b;
  }
  function bookClose(id, how) { var b = bookOf(id); if (b) { b.y1 = S().date.y; b.how = how || 'gone'; } }
  /** 맹세를 했던 사람이 함대에 없으면 기록을 닫는다 */
  RT.sync = function () {
    var s = S(); if (!s || !s.retainer) return;
    st().book.forEach(function (b) { if (!b.y1 && !row(b.id)) { b.y1 = s.date.y; b.how = b.how || 'gone'; } });
  };

  // ---------------------------------------------------------------- 달마다 (js/systems/world.js W.newMonth — 급료를 셈한 뒤)
  RT.newMonth = function (paid) {
    var s = S(), out = [], k = K(); if (!s || !s.mates || s.regency) return out;
    RT.sync();
    var o = st(), settle = ((G.BALANCE.mates || {}).settle) || 70;
    s.mates.forEach(function (m) {
      if (!RT.eligible(m)) return;
      if (!m.vas) {
        if (!m.vasT && RT.trusted(m)) { m.vasT = 1; out.push({ icon: 'people', text: fill(D().yearNote, { name: nm(m.id) }) }); }
        return;
      }
      var v = m.vas;
      if (!paid && RT.sworn(m)) { v.sour = (v.sour || 0) + 1; v.owed = (v.owed || 0) + R().mateWage(m.id); v.owedM = (v.owedM || 0) + 1; v.why = 'unpaid'; }
      else if (loyal(m) < k.settle) R().setLoyal(m, loyal(m) + 1);
      var idle = (!m.role || m.role === 'none') && m.room == null;
      if (idle && v.r !== 'e') { v.idle = (v.idle || 0) + 1; if (v.idle >= k.idleMonths) { v.idle = 0; v.sour = (v.sour || 0) + 1; if (v.why !== 'unpaid') v.why = 'idle'; } }
      else v.idle = 0;
      if (v.r === 'e' && loyal(m) < k.elderFloor) R().setLoyal(m, k.elderFloor);
      if (RT.sworn(m) && (v.sour || 0) > 0 && (v.sour >= k.sourEvent || loyal(m) < k.sourLoyal) && !o.pend.some(function (x) { return x.kind === 'sour' && x.id === m.id; })) o.pend.push({ kind: 'sour', id: m.id });
    });
    // 원로가 배에 있으면 부하들이 마음을 붙든다 (부관과 같은 결 — 한 달에 한 번)
    if (paid && s.mates.some(function (m) { return m.vas && m.vas.r === 'e' && m.role !== 'captain'; }))
      s.mates.forEach(function (m) { if (!(m.vas && m.vas.r === 'e') && loyal(m) < settle) R().setLoyal(m, loyal(m) + 1); });
    // 맹세를 청하러 온다
    if (!tut() && RT.count() < k.max && !o.pend.some(function (x) { return x.kind === 'oath'; }) && (o.last == null || s.day - o.last >= k.oathGap)) {
      var c = s.mates.filter(RT.canOath).sort(function (a, b) { return years(b) - years(a); })[0];
      if (c && U.chance(k.oathChance)) o.pend.push({ kind: 'oath', id: c.id });
    }
    // 스승
    (s.player.kids || []).forEach(function (kd) { teach(kd, out); });
    return out;
  };

  // ---------------------------------------------------------------- 스승
  function skills(m) {
    return (G.SKILLS || []).map(function (x) { return { id: x.id, lv: R().mateSkill(m, x.id) }; }).filter(function (x) { return x.lv > 0; })
      .sort(function (a, b) { return b.lv - a.lv; });
  }
  RT.topSkill = function (m) { var l = skills(m); return l[0] || null; };
  function skName(id) { return (G.SKILL_BY_ID[id] || {}).name || id; }
  function kidLangCap(kd) { return F().kidAge(kd) < (((G.BALANCE.family || {}).adult) || 16) ? 2 : 3; }
  /** 스승의 말 가운데 아이가 배울 수 있는 것 */
  function langsFor(m, kd) {
    var out = [], cap = kidLangCap(kd); kd.lg = kd.lg || {};
    (G.LANGS || []).forEach(function (n, li) { var ml = R().mateLang(m, li); if (ml >= 2 && (kd.lg[li] || 0) < Math.min(ml, cap)) out.push(li); });
    return out;
  }
  /** 「항해술 3 · 측량 2 · 아랍어」 — 이 사람에게 맡기면 배우는 것 */
  RT.teachList = function (m, kd) {
    var t = RT.topSkill(m), out = [];
    function note(id, cap) { return kd && G.KidGrow ? G.KidGrow.skillNote(kd, id, cap) : ''; }
    if (t) {
      out.push(skName(t.id) + ' ' + t.lv + note(t.id, t.lv));
      var pr = G.RETAINER_PAIR[t.id];
      if (pr) out.push(skName(pr) + note(pr, Math.max(1, R().mateSkill(m, pr))));
    }
    if (kd) langsFor(m, kd).slice(0, 2).forEach(function (li) { out.push(G.LANGS[li]); });
    return out.join(' · ');
  };
  RT.kidOk = function (kd) { var a = F().kidAge(kd), r = K().mentorAge; return !!(kd && kd.aboard && !kd.lost && !kd.unnamed && a >= r[0] && a <= r[1]); };
  RT.mentorCands = function (kd) {
    return (S().mates || []).filter(function (m) { return (RT.trusted(m) || RT.house(m)) && m.role !== 'captain' && !(kd && kd.mateId === m.id); })
      .sort(function (a, b) { var ra = 'tvce'.indexOf(RT.rank(a)), rb = 'tvce'.indexOf(RT.rank(b)); return (rb - ra) || (((RT.topSkill(b) || {}).lv || 0) - ((RT.topSkill(a) || {}).lv || 0)) || (years(b) - years(a)); });
  };
  function teach(kd, out) {
    var mt = kd.mentor; if (!mt || kd.lost) return;
    var m = row(mt.id);
    if (!m) { out.push({ icon: 'people', text: fill(D().mentor.gone, { k: F().given(kd) || kd.name, name: nm(mt.id) }) }); delete kd.mentor; return; }
    if (!kd.aboard) return;
    var k = K(), KG = G.KidGrow, kn = F().given(kd) || kd.name, mn = nm(m.id);
    mt.mo = (mt.mo || 0) + 1; mt.bond = Math.min(100, (mt.bond || 0) + k.bond);
    R().setLoyal(m, Math.min(100, loyal(m) + k.mentorLoyal));
    if (kd.crew || m.role === 'captain' || !KG) return;   // 어른 항해사는 선실에서 · 다른 배의 선장은 가르치지 못한다
    var base = k.teach * (m.vas && m.vas.r === 'c' ? k.chiefTeach : 1), list = skills(m);
    kd.sk = kd.sk || {};
    for (var i = 0; i < Math.min(2, list.length); i++) {
      var x = list[i]; if ((kd.sk[x.id] || 0) >= x.lv) continue;
      var b0 = kd.sk[x.id] || 0;
      if (KG.skill(kd, x.id, base, x.lv)) out.push({ icon: 'star', text: fill(D().mentor.learn, { k: kn, name: mn, what: skName(x.id), lv: skName(x.id) + ' ' + b0 + ' → ' + kd.sk[x.id] }) });
      break;
    }
    var top = list[0];
    if (top) {
      var pr = G.RETAINER_PAIR[top.id];
      if (pr && G.SKILL_BY_ID[pr]) { var b1 = kd.sk[pr] || 0, cap = Math.max(1, R().mateSkill(m, pr)); if (KG.skill(kd, pr, base * k.pairK, cap)) out.push({ icon: 'star', text: fill(D().mentor.learn, { k: kn, name: mn, what: skName(pr), lv: skName(pr) + ' ' + b1 + ' → ' + kd.sk[pr] }) }); }
      if (U.chance(k.statP)) KG.stat(kd, G.RETAINER_STAT[top.id] || 'int', 1);
    }
    var ls = langsFor(m, kd);
    if (ls.length && U.chance(k.langP)) {
      var li = U.pick(ls); kd.lg[li] = (kd.lg[li] || 0) + 1;
      out.push({ icon: 'chat', text: fill(D().mentor.learnLang, { k: kn, name: mn, what: G.LANGS[li], lv: G.LANG_LV[kd.lg[li]] }) });
    }
  }
  /** 스승을 정한다 — 배에 태울 때 · 가족 · 가문의 가신 메뉴 */
  RT.pickMentor = async function (kd) {
    var UI = G.UI, M = D().mentor, k = K(), kn = F().given(kd) || kd.name;
    if (!RT.kidOk(kd)) return false;
    var cands = RT.mentorCands(kd);
    if (!cands.length) { await UI.alert(fill(M.noCand, { k: kn, ty: k.trustYears, tl: k.trustLoyal }), '스승'); return false; }
    var cur = kd.mentor && row(kd.mentor.id);
    var opts = cands.slice(0, 6).map(function (m) {
      var r = RT.rank(m);
      return { label: nm(m.id) + ' (' + D().rank[r] + ' · ' + years(m) + '년)' + (cur === m ? ' — 지금 스승' : '') + ' — ' + (RT.teachList(m, kd) || '특기 없음'), value: m.id, dis: cur === m };
    });
    opts.push({ label: M.none, value: null });
    var v = await UI.ask(fill(M.pickAsk, { k: kn }), opts, kidSp(kd));
    if (!v) return false;
    var m = row(v); if (!m) return false;
    var x = vars(kd, m);
    if (cur && cur !== m) await UI.say(fill(D().mentor.change, Object.assign({}, x, { old: nm(cur.id) })), {});
    var adult = F().kidAge(kd) >= (((G.BALANCE.family || {}).adult) || 16);
    var reply = adult ? M.sayAdult : G.MATE[m.id].g === 'f' ? M.sayF : M.say[2];
    await shotLines('mentor', M.title, M.say.slice(0, 2).concat(reply), m, x, kd);
    kd.mentor = { id: m.id, y: S().date.y, mo: 0, bond: 10, step: 0, last: S().day };
    G.State.log(fill(M.log, x));
    if (G.Game.refreshHud) G.Game.refreshHud();
    return true;
  };
  /** 견습으로 태울 때 권한다 (js/systems/family.js) */
  RT.offerMentor = async function (kd) {
    if (!RT.kidOk(kd) || kd.mentor || !RT.mentorCands(kd).length) return false;
    return RT.pickMentor(kd);
  };

  // ---------------------------------------------------------------- 말
  function mateSp(id) { var d = G.MATE[id]; return { name: d.name, portrait: G.Scenes.mateSpec(id), half: G.Img.chain.mateHalf(id), lang: 3 }; }
  function kidSp(kd) { return G.HomeLife && G.HomeLife.speaker ? G.HomeLife.speaker(kd, true) : { name: kd.name, portrait: F().kidSpec ? F().kidSpec(kd) : null, lang: 3 }; }
  function meSp() { var p = S().player; return { name: p.name, portrait: p.portrait, half: G.Img.chain.heroHalf ? G.Img.chain.heroHalf() : null, lang: 3 }; }
  async function lines(list, id, o, kd) {
    list = [].concat(list || []);
    for (var i = 0; i < list.length; i++) {
      var l = list[i], who = l.slice(0, 2), t = fill(l.slice(2), o);
      if (who === 'm:' && id && G.MATE[id]) await G.UI.say(t, mateSp(id));
      else if (who === 'k:' && kd) await G.UI.say(t, kidSp(kd));
      else if (who === 'p:') await G.UI.say(t, meSp());
      else await G.UI.say(t, {});
    }
  }
  RT.lines = lines;
  // 그림의 왼쪽부터 맹세는 제독·가신, 수업과 부관 임명은 스승·제자 순서다.
  async function shotLines(kind, title, list, m, x, kd) {
    var sex = G.MATE[m.id].g === 'f' ? 'f' : 'm';
    var pair = kd ? sex + (kd.sex === 'f' ? 'f' : 'm') : R().heroSex() + sex;
    var key = 'family-events/retainer/' + kind + '_' + pair;
    var pic = G.FamEv && G.FamEv.showPic && G.Img && G.Img.has(key) &&
      G.FamEv.showPic({ img: key, title: title, noStand: true, aboveDialog: true, objectFit: 'contain' });
    try { await lines(list, m.id, x, kd); }
    finally { if (pic) await pic.stop(); }
  }
  function vars(kd, m) {
    var s = S(), p = s.player, fl = s.fleet && s.fleet.ships && s.fleet.ships[0], t = m ? RT.topSkill(m) : null;
    return { me: p.name, name: m ? nm(m.id) : '', yrs: m ? years(m) : 0, k: kd ? (F().given(kd) || kd.name) : '', young: kd && kd.sex === 'f' ? '아가씨' : '도련님',
      pw: R().heroParent(p), ship: fl ? fl.name : '', skill: t ? skName(t.id) : '항해', heir: F().heirs ? ((F().heirs()[0] || {}).name || '') : '', max: K().max };
  }

  // ---------------------------------------------------------------- 사건: 충성의 맹세
  function swear(m) {
    var s = S();
    m.vas = { r: 'v', y: s.date.y, day: s.day, gen: gen(), sour: 0, owed: 0, owedM: 0, idle: 0 };
    delete m.vasNo;
    R().setLoyal(m, Math.min(100, loyal(m) + K().oathLoyalUp));
    bookOpen(m);
  }
  RT.swear = swear;
  RT.oath = async function (m, manual) {
    var s = S(), UI = G.UI, O = D().oath, x = vars(null, m);
    st().last = s.day;
    await lines(manual ? O.manual : U.pick(O.open), m.id, x);
    var full = RT.count() >= K().max;
    var v = await UI.ask(fill(O.ask, x), [{ label: O.yes + (full ? ' ' + fill(O.full, x) : ''), value: 'yes', dis: full }, { label: O.later, value: 'later' }], mateSp(m.id));
    if (v === 'yes' && !full) {
      swear(m);
      await shotLines('oath', O.title, U.pick(O.yesSay), m, x);
      var h = F().heirs ? F().heirs()[0] : null;
      if (h && !(G.Story && G.Story.noHeirs && G.Story.noHeirs(s))) await lines([O.heirSay], m.id, Object.assign({}, x, { heir: h.name }));
      G.State.log(fill(O.log, x));
      UI.toast(nm(m.id) + ' — 가문의 가신이 되었다.', 'heart', 4500);
    } else {
      m.vasNo = s.day + K().oathLater;
      await lines(O.laterSay, m.id, x);
      G.State.log(fill(O.logLater, x));
    }
    if (G.Game.refreshHud) G.Game.refreshHud();
    return v === 'yes';
  };

  // ---------------------------------------------------------------- 사건: 가신의 실망
  function breakOath(m, how) {
    delete m.vas; m.vasNo = S().day + K().oathBroken; m.vasT = 1;
    bookClose(m.id, how || 'broke');   // 스승 자리는 그대로 둔다 — 아이와의 정은 맹세와 따로
  }
  RT.sour = async function (m) {
    var s = S(), UI = G.UI, Q = D().sour, v0 = m.vas, k = K(); if (!RT.sworn(m)) return;
    var why = v0.why || 'unpaid', x = Object.assign(vars(null, m), { owedM: v0.owedM || 1, who: v0.who || '동료', gold: U.num(v0.owed || 0) });
    await lines(why === 'fired' ? Q.fired : why === 'idle' ? Q.idle : Q.unpaid, m.id, x);
    var opts = [];
    if ((v0.owed || 0) > 0) opts.push({ label: fill(Q.pay, x), value: 'pay', dis: s.player.gold < v0.owed });
    if (why === 'idle') opts.push({ label: Q.work, value: 'work' });
    opts.push({ label: Q.wait, value: 'wait' }, { label: Q.free, value: 'free' });
    var v = await UI.ask(fill(Q.ask, x), opts, mateSp(m.id));
    if (v === 'pay' && s.player.gold >= v0.owed) {
      s.player.gold -= v0.owed; v0.owed = 0; v0.owedM = 0; v0.sour = 0; delete v0.why; R().setLoyal(m, loyal(m) + 15);
      await lines(Q.paySay, m.id, x); G.State.log(fill(Q.log, x));
    } else if (v === 'work' || v === 'wait') {
      var cha = R().stat ? R().stat('cha') : 50, p = lerp(k.waitP[0], k.waitP[1], (cha - 30) / 60);
      if (v === 'work') p = Math.min(0.95, p + 0.15);
      if (U.chance(p)) { v0.sour = Math.max(0, (v0.sour || 0) - 1); v0.idle = 0; R().setLoyal(m, loyal(m) + 5); await lines(Q.waitOk, m.id, x); G.State.log(fill(Q.log, x)); }
      else { await lines(Q.waitNo, m.id, x); breakOath(m, 'broke'); R().setLoyal(m, loyal(m) - 10); G.State.log(fill(Q.logBroke, x)); UI.toast(nm(m.id) + ' — 가문에 한 맹세를 거두었다.', 'boot', 5000); }
    } else {
      await lines(Q.freeSay, m.id, x); breakOath(m, 'freed'); G.State.log(fill(Q.logBroke, x));
    }
    if (G.Game.refreshHud) G.Game.refreshHud();
  };
  /** 가신을 해고했다 (js/systems/matedismiss.js) — 남은 가신들이 실망한다 */
  RT.fired = function (id) {
    var s = S(), name = nm(id), k = K();
    bookClose(id, 'fire');
    (s.mates || []).forEach(function (m) {
      if (!RT.sworn(m)) return;
      m.vas.sour = (m.vas.sour || 0) + 1; m.vas.why = 'fired'; m.vas.who = name; R().setLoyal(m, loyal(m) - k.firedLoyal);
      if (m.vas.sour >= k.sourEvent && !st().pend.some(function (x) { return x.kind === 'sour' && x.id === m.id; })) st().pend.push({ kind: 'sour', id: m.id });
    });
  };
  RT.fireNote = function (m) { return RT.sworn(m) ? fill(D().fireWarn, { name: nm(m.id) }) : ''; };

  // ---------------------------------------------------------------- 사건: 바다 위의 스승과 아이
  function seaStep(kd, m) {
    var mt = kd.mentor, ev = D().sea[mt.step || 0]; if (!ev) return null;
    if (ev.need === 'pass') { var t = RT.topSkill(m); if (!t || ((kd.sk || {})[t.id] || 0) < t.lv) return null; }
    return ev;
  }
  function seaRoll() {
    var s = S(), k = K(), p = s.player;
    (p.kids || []).forEach(function (kd, ki) {
      var mt = kd.mentor; if (!mt || !kd.aboard || kd.lost) return;
      var m = row(mt.id); if (!m || m.role === 'captain') return;
      if (s.day - (mt.last || 0) < k.seaGap || !seaStep(kd, m)) return;
      if (st().pend.some(function (x) { return x.kind === 'sea'; })) return;
      if (U.chance(k.seaChance)) st().pend.push({ kind: 'sea', id: m.id, ki: ki });
    });
  }
  RT.seaEvent = async function (kd, m) {
    var UI = G.UI, ev = seaStep(kd, m); if (!ev) return false;
    var mt = kd.mentor, t = RT.topSkill(m), kind = (t && G.RETAINER_KIND[t.id]) || 'other', x = vars(kd, m);
    mt.last = S().day;
    await UI.say('— ' + ev.title + ' —', {});
    await lines(ev.lines[kind] || ev.lines.any || ev.lines.other, m.id, x, kd);
    var v = await UI.ask(fill(ev.ask, x), ev.opts.map(function (o, i) { return { label: fill(o.label, x), value: i }; }), mateSp(m.id));
    var o = ev.opts[v] || ev.opts[0], fx = o.fx || {}, KG = G.KidGrow;
    if (fx.pbond) F().addBond(kd, fx.pbond);
    if (fx.mbond) mt.bond = U.clamp((mt.bond || 0) + fx.mbond, 0, 100);
    if (fx.mloyal) R().setLoyal(m, loyal(m) + fx.mloyal);
    ['str', 'int', 'mar', 'cha'].forEach(function (a) { if (fx[a] && KG) KG.stat(kd, a, fx[a]); });
    if (fx.sk && KG) KG.skill(kd, fx.sk, 0.6);
    await lines(o.say, m.id, x, kd);
    if (ev.id === 'helm') mt.helm = 1;
    mt.step = (mt.step || 0) + 1;
    G.State.log(x.k + ' · ' + ev.title + ' (스승 ' + x.name + ')');
    return true;
  };

  // ---------------------------------------------------------------- 화면 틈에 (main.js loop)
  function ready() {
    var s = S(), g = G.Game, UI = G.UI;
    if (!s || !s.player || UI.busy() || RT.running === s) return false;
    if (G.MateLeave && G.MateLeave.running === s) return false;
    if (G.Hell && G.Hell.running === s) return false;
    if (G.Life && G.Life.running === s) return false;
    if (['city', 'sea', 'land'].indexOf(g.sceneName) < 0 || tut() || s.regency) return false;
    var rt = g.scene && g.scene.runtime ? g.scene.runtime() : null;
    if (rt && rt.busy) return false;
    if (g.sceneName === 'city' && G.Scenes.city.busy && G.Scenes.city.busy()) return false;
    return true;
  }
  RT.tick = function () {
    var s = S(); if (!s || !s.player || !s.mates) return;
    // 바다 위 하루마다 한 번 — 스승이 있는 아이가 배에 탔을 때만
    if (G.Game.sceneName === 'sea' && (s.player.kids || []).some(function (kd) { return kd.mentor && kd.aboard; })) {
      var o = st(); if (o.dd !== s.day) { o.dd = s.day; try { seaRoll(); } catch (e) { console.error(e); } }
    }
    if (!s.retainer || !s.retainer.pend.length || !ready()) return;
    RT.running = s;
    var e = s.retainer.pend.shift();
    (async function () {
      try {
        var m = row(e.id);
        if (m && e.kind === 'oath' && RT.canOath(m)) await RT.oath(m, false);
        else if (m && e.kind === 'sour') await RT.sour(m);
        else if (m && e.kind === 'sea') { var kd = (s.player.kids || [])[e.ki]; if (kd && kd.mentor && kd.mentor.id === m.id) await RT.seaEvent(kd, m); }
      } catch (err) { console.error(err); }
      if (RT.running === s) RT.running = null;
    })();
  };

  // ---------------------------------------------------------------- 자택 「가문의 가신」
  RT.menuItem = function (c) {
    var s = S(); if (!s || !s.mates) return null;
    var house = s.mates.filter(RT.house), tr = s.mates.filter(function (m) { return !m.vas && RT.trusted(m); });
    if (!house.length && !tr.length && !(s.retainer && s.retainer.book.length)) return null;
    return { label: D().menu, icon: 'people', sub: '가신 ' + RT.count() + '/' + K().max + (house.length > RT.count() ? ' · 원로 ' + (house.length - RT.count()) : '') + ' · 신임 ' + tr.length, onClick: function () { return RT.menu(c); } };
  };
  function tableHtml() {
    var s = S(), k = K();
    var ppl = s.mates.filter(function (m) { return RT.rank(m); }).sort(function (a, b) { return ('tvce'.indexOf(RT.rank(b)) - 'tvce'.indexOf(RT.rank(a))) || (years(b) - years(a)); });
    var rows = ppl.map(function (m) {
      var r = RT.rank(m), v = m.vas || {}, kid = RT.pupilOf(m), edu = RT.house(m) ? ' · 가문의 교육 +' + Math.round((RT.growK(m) - 1) * 100) + '%' : '';
      var warn = (v.sour ? ' <span class="tag" style="background:#8a3a2a">서운함 ' + v.sour + '</span>' : '') + (v.owed ? ' <span class="muted">밀린 녹봉 ' + U.num(v.owed) + '닢</span>' : '');
      var note = r === 't' ? (RT.canOath(m) ? '맹세를 받을 수 있다' : '맹세까지 ' + Math.max(0, k.oathYears - years(m)) + '년 · 충성 ' + k.oathLoyal + '↑') : RT.canChief(m) ? '가신장을 맡길 수 있다' : '';
      return '<tr><td style="width:64px"><span class="tag" title="' + U.esc(D().rankDesc[r]) + '">' + D().rank[r] + '</span></td><td><b>' + U.esc(nm(m.id)) + '</b> <span class="muted">함께한 ' + years(m) + '년 · 충성 ' + loyal(m) + edu + '</span>' + warn +
        '<div class="muted" style="font-size:13px">' + U.esc(RT.teachList(m) || '특기 없음') + (kid ? ' · 스승 — ' + U.esc(F().given(kid) || kid.name) : '') + (note ? ' · ' + note : '') + '</div></td></tr>';
    }).join('');
    return '<div class="muted" style="margin-bottom:8px">오래 함께하고 믿을 만한 부하는 「신임」이 되고, 가문에 맹세하면 「가신」이 됩니다. 가신·가신장·원로는 나이가 들어도 귀향하지 않고 세대가 바뀌어도 함대에 남습니다. ' +
      '급료가 밀리거나 일을 받지 못하면 실망합니다.</div><div style="max-height:46vh;overflow:auto"><table class="tbl">' + (rows || '<tr><td class="muted">아직 신임하는 부하가 없다.</td></tr>') + '</table></div>';
  }
  RT.menu = async function (c) {
    var UI = G.UI, s = S();
    for (;;) {
      var oathC = s.mates.filter(RT.canOath), chiefC = s.mates.filter(RT.canChief);
      var kids = (s.player.kids || []).filter(RT.kidOk);
      var btns = [];
      if (oathC.length) btns.push({ label: '맹세를 받는다', value: 'oath' });
      if (chiefC.length) btns.push({ label: '가신장을 세운다', value: 'chief' });
      if (kids.length) btns.push({ label: '스승을 정한다', value: 'mentor' });
      if (st().book.length) btns.push({ label: '가문의 기록', value: 'book' });
      btns.push({ label: '닫는다', value: null, cls: 'navy' });
      var w = UI.window({ title: D().menu, icon: 'people', width: 760, html: tableHtml(), buttons: btns });
      var v = await w.result;
      if (!v) return;
      if (v === 'oath') {
        var pick = oathC.length === 1 ? oathC[0].id : await UI.ask('누구의 맹세를 받을까?', oathC.map(function (m) { return { label: nm(m.id) + ' (함께한 ' + years(m) + '년 · 충성 ' + loyal(m) + ')', value: m.id }; }).concat([{ label: '그만둔다', value: null }]), {});
        if (pick && row(pick)) await RT.oath(row(pick), true);
      } else if (v === 'chief') await RT.appoint(chiefC);
      else if (v === 'mentor') {
        var kd = kids[0];
        if (kids.length > 1) {
          var ix = await UI.ask('누구의 스승을 정할까?', kids.map(function (x, i) { return { label: x.name + (x.mentor && row(x.mentor.id) ? ' — 지금 스승 ' + nm(x.mentor.id) : ''), value: i }; }).concat([{ label: '그만둔다', value: -1 }]), {});
          kd = ix >= 0 ? kids[ix] : null;
        }
        if (kd) await RT.pickMentor(kd);
      } else if (v === 'book') await RT.showBook();
    }
  };
  RT.appoint = async function (cands) {
    var UI = G.UI, C = D().chief;
    var id = await UI.ask(C.pickHead, cands.map(function (m) { return { label: nm(m.id) + ' (함께한 ' + years(m) + '년 · 충성 ' + loyal(m) + ' · ' + (RT.teachList(m) || '특기 없음') + ')', value: m.id }; }).concat([{ label: '그만둔다', value: null }]), {});
    var m = id && row(id); if (!m) return false;
    var old = RT.chief();
    if (old && old !== m) {
      if (!(await UI.confirm(fill(C.replace, { old: nm(old.id) }), '바꾼다', '그만둔다'))) return false;
      old.vas.r = 'v'; old.vas.sour = (old.vas.sour || 0) + 1; old.vas.why = old.vas.why || 'idle';
      await lines([C.oldSay], old.id, vars(null, old));
    }
    m.vas.r = 'c'; R().setLoyal(m, Math.min(100, loyal(m) + K().chiefLoyalUp)); bookOpen(m);
    await shotLines('oath', C.title, C.say, m, vars(null, m));
    G.State.log(fill(C.log, { name: nm(m.id) }));
    return true;
  };
  RT.showBook = async function () {
    var b = st().book.slice().reverse(), RK = D().rank;
    var how = { gone: '떠남', fire: '해고', broke: '맹세를 거둠', freed: '맹세를 풀어 줌' };
    var html = '<div style="max-height:52vh;overflow:auto"><table class="tbl">' + b.map(function (x) {
      return '<tr><td><b>' + U.esc(x.name) + '</b> <span class="tag">' + (RK[x.top] || '가신') + '</span></td><td class="muted">' + x.gens.map(function (g) { return g + '대'; }).join('·') + ' 제독을 섬김</td><td class="muted">' + x.y0 + '년 맹세' + (x.y1 ? ' — ' + x.y1 + '년 ' + (how[x.how] || '') : ' — 지금도 함께') + '</td></tr>';
    }).join('') + '</table></div>';
    await G.UI.alert(html, '가문의 기록');
  };

  // ---------------------------------------------------------------- 세대 교체 (js/systems/family.js F.succeed — G.OldGuard.atSucceed 다음, 새 제독으로 바뀌기 전)
  RT.atSucceed = async function (p, kd, forced) {
    var s = S(), UI = G.UI, Sc = D().succeed, k = K();
    RT.sync();
    var mt = kd && kd.mentor, mentor = mt && row(mt.id);
    var o = { old: p.name, heir: kd.name, young: kd.sex === 'f' ? '아가씨' : '도련님' };
    // 스승 → 새 제독의 부관
    if (mentor) {
      o.name = nm(mentor.id);
      // 은퇴한 선대와의 작별이 끝나면 새 제독과 스승을 비춘다. 장례 뒤에는 처음부터 두 사람뿐이다.
      if (!forced) await lines(mt.helm ? Sc.mentor : Sc.mentorNoHelm, mentor.id, o, kd);
      await shotLines('aide', Sc.title, forced ? Sc.mentorForced.concat(Sc.heirSay) : [Sc.heirSay], mentor, o, kd);
      try { if (mentor.role !== 'first') { var T = G.Scenes && G.Scenes.city && G.Scenes.city.B && G.Scenes.city.B.tavern; if (T && T.assign) T.assign(mentor, 'first'); else mentor.role = 'first'; } } catch (e) { console.error(e); mentor.role = 'first'; }
      R().setLoyal(mentor, Math.max(loyal(mentor), 90));
      var calm = (G.BALANCE.oldGuard && G.BALANCE.oldGuard.aideCalm) || 1825;
      mentor.leaveCd = Math.max(mentor.leaveCd || 0, (s.day || 0) + calm);
      G.State.log(fill(Sc.mentorLog, o));
    }
    // 원로 · 가신
    var elders = [], vass = [], ng = gen() + 1;
    (s.mates || []).forEach(function (m) {
      if (!RT.house(m)) return;
      var v = m.vas;
      if (m === mentor) { /* 스승은 원로로 물러나지 않고 새 제독의 가신장이 된다 (아래) */ }
      else if (v.r === 'c' || (v.r === 'v' && years(m) >= k.elderYears)) { v.r = 'e'; elders.push(m); }
      else if (v.r === 'v') vass.push(m);
      var b = bookOpen(m); if (b.gens.indexOf(ng) < 0) b.gens.push(ng);
    });
    var newChief = null;
    if (mentor) {
      if (!mentor.vas) { swear(mentor); var bb = bookOf(mentor.id); if (bb && bb.gens.indexOf(ng) < 0) bb.gens.push(ng); vass = vass.filter(function (x) { return x !== mentor; }); }
      mentor.vas.r = 'c'; bookOpen(mentor); newChief = mentor; vass = vass.filter(function (x) { return x !== mentor; });
    }
    var parts = [];
    if (elders.length) parts.push(fill(Sc.elders, { names: elders.map(function (m) { return nm(m.id); }).join('·'), heir: kd.name }));
    if (vass.length) parts.push(fill(Sc.vassals, { names: vass.map(function (m) { return nm(m.id); }).join('·') }));
    if (newChief) parts.push(fill(Sc.chiefNew, { name: nm(newChief.id) }));
    if (elders.length && !forced) await lines([Sc.elderSay], elders[0].id, o, kd);
    if (parts.length) await UI.alert(parts.join('<br>'), '가문의 가신');
    parts.forEach(function (t) { G.State.log(t); });
  };
})(window.G = window.G || {});
