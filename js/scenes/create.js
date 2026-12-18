/* Character creation */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, A = G.Art, R = G.R;
  var C = {};
  G.Scenes.create = C;

  /* 제독이 고를 나라와 표시 순서는 js/data/base.js에 둔다.
     이름(남·여, 성은 같은 나라 집안의 것)·고향·모국어·첫 배가 나라마다 다르다 */
  function natOf() { return G.NATIONS[p.nation] || G.NATIONS.PT; }
  /** 그 나라에 어울리는 생김새가 정해져 있으면(G.NATIONS.look) 그 얼굴부터 보여 준다 — 얼굴을 직접 넘겨 고른 뒤로는 건드리지 않는다 */
  function natLook() {
    var L = natOf().look, id = L && L[p.g === 'f' ? 'f' : 'm']; if (!id || p.facePicked) return;
    var i = G.Img.heroFaces(p.g).indexOf('portraits/player/' + id); if (i >= 0) p.face = i;
  }
  var p;

  /* 이름과 성 — 한국식(성 한 글자이거나 남궁·제갈 같은 두 글자 성 + 한글 이름)이면 「성이름」, 그 밖은 「이름 성」으로 붙여 부른다 */
  var KO2 = ['남궁', '황보', '제갈', '선우', '독고', '사공', '서문', '동방', '어금', '망절', '강전', '소봉', '장곡'];
  function fullName(given, sur) {
    given = String(given || '').trim(); sur = String(sur || '').trim();
    if (!sur) return given; if (!given) return sur;
    var ko = /^[가-힣]+$/;
    return ko.test(given) && ko.test(sur) && given.length <= 3 && (sur.length === 1 || KO2.indexOf(sur) >= 0) ? sur + given : given + ' ' + sur;
  }
  C.fullName = fullName;
  /** 이름 목록의 「주앙 다 시우바」 → 이름 주앙, 성 다 시우바 */
  function splitName(full) {
    var i = full.indexOf(' '), n = i < 0 ? { given: full, surname: '' } : { given: full.slice(0, i), surname: full.slice(i + 1) };
    if (G.N && G.I18N && !G.I18N.isKo()) { n.given = G.N(n.given); n.surname = n.surname && G.N(n.surname); }   // 한국어가 아닌 언어: 이름 목록의 이름도 그 언어로 (주앙 → João — 2026-11-12 영어 QA)
    return n;
  }
  // 이름이나 성을 직접 고친 뒤에는 주사위를 눌러야 다시 추천 이름을 쓴다.
  function suggestName() {
    if (p.customName) return;
    var names = natOf().names, n = splitName(U.pick(names[p.g] || names.m));
    p.given = n.given; p.surname = n.surname; p.name = fullName(p.given, p.surname);
  }

  function rollStats() {
    var a = p.age - 18, r = U.rand;
    var jb = { explorer: { int: 3 }, digger: { int: 6, cha: 2 }, hunter: { str: 6 }, conq: { mar: 8 }, miss: { cha: 6 }, merchant: { cha: 4, int: 2 }, soldier: { mar: 6, str: 3 } }[p.job] || {};
    var z = G.zodiacOf(p.birth.m, p.birth.d);
    var st = {
      str: 62 - a * 0.9 + U.ri(-8, 8), int: 42 + a * 1.25 + U.ri(-8, 8), mar: 58 - a * 0.6 + U.ri(-8, 8), cha: 46 + a * 0.75 + U.ri(-8, 8)
    };
    for (var k in jb) st[k] += jb[k];
    st[z.stat] += 6;
    for (k in st) st[k] = Math.round(U.clamp(st[k], 12, 95));
    p.base = st; p.bon = { str: 0, int: 0, mar: 0, cha: 0 };
    calcStats();
  }
  /* 나이가 많을수록 보너스 점수가 많다
     · 능력 보너스(BAL.statPts + 나이 × statPerYear): 체력·지력·무력·매력에 직접 나눠 준다
     · 특기 점수 = 나이 몫(3 + (나이 − 18) ÷ 4) + 지식 보너스(지력 knowFrom부터 knowStep마다 +1, 최대 knowMax · 지력 knowTop(99) 이상이면 knowTopPts(+4)) — 지력에 보너스를 주면 특기 점수도 는다
     조정값: G.BALANCE.create */
  function BAL() { return (G.BALANCE && G.BALANCE.create) || { statPts: 4, statPerYear: 0.5, statMax: 99, knowFrom: 40, knowStep: 15, knowMax: 3, knowTop: 99, knowTopPts: 4 }; }
  function calcStats() { var st = {}; for (var k in p.base) st[k] = Math.min(BAL().statMax, p.base[k] + (p.bon[k] || 0)); p.st = st; }
  function statPoints() { return BAL().statPts + Math.floor((p.age - 18) * BAL().statPerYear); }
  function statSpent() { var n = 0; for (var k in p.bon) n += p.bon[k]; return n; }
  function agePoints() { return 3 + Math.floor((p.age - 18) / 4); }
  /** 지식 보너스: 지력이 높으면 특기를 더 익혀 시작한다 */
  function knowPoints(intel) {
    var b = BAL(), v = intel == null ? p.st.int : intel;
    if (b.knowTop != null && v >= b.knowTop) return b.knowTopPts != null ? b.knowTopPts : b.knowMax + 1;   // 지력 99~100: +4 (가장 높은 지력의 덤)
    return Math.max(0, Math.min(b.knowMax, Math.floor((v - b.knowFrom) / b.knowStep)));
  }
  /** 다음 지식 보너스 단계: {at: 그 지력, pts: 보너스} — 더 없으면 null */
  function knowNext() {
    var b = BAL(), kp = knowPoints();
    if (kp < b.knowMax) return { at: b.knowFrom + (kp + 1) * b.knowStep, pts: kp + 1 };
    if (b.knowTop != null && p.st.int < b.knowTop) return { at: b.knowTop, pts: b.knowTopPts != null ? b.knowTopPts : b.knowMax + 1 };
    return null;
  }
  C.bonus = function (age, intel) { var sv = p; p = { age: age, st: { int: intel } }; var r = { stat: statPoints(), age: agePoints(), know: knowPoints(intel) }; p = sv; return r; };
  function baseSkills() {
    var j = G.JOBS.filter(function (x) { return x.id === p.job; })[0];
    var sk = {}; G.SKILLS.forEach(function (s) { sk[s.id] = 0; });
    for (var k in j.skills) sk[k] = j.skills[k];
    return sk;
  }
  function baseLangs() {
    var lg = []; for (var i = 0; i < G.LANGS.length; i++) lg.push(0);
    var N = natOf(); lg[N.lang] = 3; lg[N.lang2] = 2;   // 모국어 능숙 + 이웃 말 보통 (포르투갈 ↔ 스페인어, 조선 → 중국어 …)
    return lg;
  }
  function points() { return agePoints() + knowPoints(); }
  function cost(lv) { return lv === 1 ? 1 : lv === 2 ? 2 : lv === 3 ? 3 : 0; }
  function spent() {
    var n = 0, b = baseSkills(), bl = baseLangs();
    G.SKILLS.forEach(function (s) { for (var l = b[s.id] + 1; l <= p.sk[s.id]; l++) n += cost(l); });
    for (var i = 0; i < p.lg.length; i++) for (var l2 = bl[i] + 1; l2 <= p.lg[i]; l2++) n += cost(l2);
    return n;
  }
  // 다시 굴리기·생일 변경으로 지력이 내려가도 고른 특기는 지우지 않는다. 출항 전에 다시 검사한다.
  function buildError() {
    var skN = G.SKILLS.filter(function (s) { return p.sk[s.id] > 0; }).length;
    var lgN = p.lg.filter(function (v) { return v > 0; }).length;
    if (skN > R.skillCap(p.st.int)) return '특기가 ' + skN + '개로 현재 한도 ' + R.skillCap(p.st.int) + '개를 넘습니다. 특기를 줄이거나 지력을 올리십시오.';
    if (lgN > R.langCap(p.st.int)) return '어학이 ' + lgN + '개로 현재 한도 ' + R.langCap(p.st.int) + '개를 넘습니다. 어학을 줄이거나 지력을 올리십시오.';
    if (spent() > points()) return '특기·어학 점수가 모자랍니다. 배분을 줄이거나 지력을 올리십시오.';
    return '';
  }
  function reset(keepStats) {
    p.sk = baseSkills(); p.lg = baseLangs();
    if (!keepStats) rollStats();
  }

  C.enter = function () {
    starting = false;
    UI.hud.hide();
    G.Game.showLayers(false, false, true);
    p = { name: '', given: '', surname: '', nation: 'PT', job: 'explorer', age: 22, birth: { m: 4, d: 12 }, diff: 'normal', face: 1, g: 'm',
      skipIntro: G.State.introSeen() || !!(G.Game.state && G.Game.state.flags && G.Game.state.flags.prologue) };
    suggestName();
    natLook();
    reset(false);
    render();
  };

  function render() {
    var previous = UI.screen().querySelector('.create'), scroll = previous ? previous.scrollTop : 0;
    var summaryOpen = previous && previous.querySelector('.selection-summary[open]');
    var focus = document.activeElement, restore = '';
    if (previous && previous.contains(focus) && focus.matches(':focus-visible')) {
      if (focus.dataset.g) restore = '[data-g="' + focus.dataset.g + '"][data-v="' + focus.dataset.v + '"]';
      else if (focus.id === 'age') restore = '#age';
    }
    UI.clearScreen();
    var zod = G.zodiacOf(p.birth.m, p.birth.d);
    var box = U.el('div', 'create');
    var next = knowNext(), ageHelp = [
      '(젊을수록 체력·무력, 나이 들수록 지력·매력과 보너스 점수)',
      G.T('나이 보너스 — 능력 점수') + ' ' + statPoints() + ' ' + G.T('· 특기 점수') + ' ' + agePoints(),
      G.I18N.tx('지식(지력 ' + p.st.int + ') 보너스 — 특기 점수') + ' +' + knowPoints() +
        (next ? ' ' + G.I18N.tx('(지력 ' + next.at + '이면 +' + next.pts + ')') : '')
    ];
    var capHelp = '특기 한도 ' + R.skillCap(p.st.int) + '개 · 어학 한도 ' + R.langCap(p.st.int) + '개 (지력에 따라)';
    var h = '';
    // column 1
    h += '<div class="col cr-admiral" style="width:330px"><div class="sect parch ornament-corners">' +
      '<div class="cr-head"><h4>제독</h4><div class="opt-row cr-sex">' + opt('sex', 'm', '남성', p.g !== 'f') + opt('sex', 'f', '여성', p.g === 'f') + '</div></div>' +   // 성별 — 제목 줄 오른쪽 (칸 높이를 늘리지 않는다)
      '<div style="display:flex;justify-content:center;margin:4px 0 6px"><div class="wood" style="padding:8px" id="pv"></div></div>' +
      '<div class="center" style="margin-bottom:8px"><button class="btn small" id="faceprev" title="앞의 얼굴">◀ 앞 얼굴</button> <button class="btn small" id="face" title="다음 얼굴">다음 얼굴 ▶</button>' + lookLine() +
      '<button class="btn small" id="faceall" style="margin-top:6px">얼굴 모두 보기 · 여성 ' + G.Img.heroFaces('f').length + ' · 남성 ' + G.Img.heroFaces('m').length + '</button></div>' +
      '<div class="flex" style="gap:8px;align-items:flex-end"><div style="flex:1.15;min-width:0"><label>이름</label><input type="text" id="nm" maxlength="12" style="width:100%" value="' + U.esc(p.given) + '"></div>' +
      '<div style="flex:1;min-width:0"><label>성</label><input type="text" id="sn" maxlength="12" style="width:100%" value="' + U.esc(p.surname) + '"></div>' +
      '<button class="btn small" id="rn" title="다른 이름">' + G.icon('dice') + '</button></div>' +
      '<div class="muted" id="fullnm" style="margin-top:4px;font-size:15px">불리는 이름: <b style="color:var(--ink)">' + U.esc(p.name) + '</b></div>' +
      '<div style="margin-top:8px"><label>생일</label><div class="flex"><select id="bm">' + mOpts() + '</select><span>월</span><select id="bd">' + dOpts() + '</select><span>일</span></div>' +
      '<div class="muted" style="margin-top:6px;font-size:16px">' + zod.name + ' — ' + { str: '체력', int: '지력', mar: '무력', cha: '매력' }[zod.stat] + '에 보너스</div></div>' +
      '<div style="margin-top:8px"><label for="age">나이 <b style="color:var(--ink)">' + p.age + '세</b></label>' +
      '<input type="range" id="age" min="18" max="40" value="' + p.age + '"></div>' +
      '</div></div>';
    // column 2
    h += '<div class="col" style="width:430px"><div class="sect parch ornament-corners"><h4>국적</h4><div class="opt-row cr-nat">' +
      G.NATION_ORDER.map(function (k) { return opt('nat', k, G.NATIONS[k].label, p.nation === k, G.NATIONS[k].desc); }).join('') + '</div></div>' +
      '<div class="sect parch ornament-corners cr-career"><h4>직업</h4><div class="opt-row">' +
      G.JOBS.map(function (j) { return opt('job', j.id, j.name, p.job === j.id, G.Career ? [j.desc, G.Career.hint(j.id)] : j.desc); }).join('') + '</div>' +
      '<div class="sep"></div><h4 class="cr-difficulty"><span>난이도</span>' +
      (p.diff === 'hell' ? '<button type="button" class="btn small" id="hellrules">헬 규칙 보기</button>' : '') + '</h4><div class="opt-row">' +
      opt('diff', 'easy', '쉬움', p.diff === 'easy', '출항·성문 출입에 1일(입항은 바로), 소지금 5000닢. 가볍게 즐기는 항해.') +
      opt('diff', 'normal', '보통', p.diff === 'normal', '출항·성문 출입에 3일(입항은 바로). 균형 잡힌 모험.') +
      opt('diff', 'original', '엄격 규칙', p.diff === 'original', '출항·성문 출입에 10일(입항은 바로), 저장은 자국 항구의 여관에서만. 옛 항해자의 고난 그대로.') +
      opt('diff', 'hell', '헬', p.diff === 'hell', '자동 저장 없음. 패배로 죽으면 대를 이을 수 없습니다.') + '</div>' +
      '<label style="display:block;margin-top:14px;font-size:16px"><input type="checkbox" id="skipintro"' + (p.skipIntro ? ' checked' : '') + '> 시작 안내 건너뛰기</label>' +
      '</div></div>';
    // column 3
    var pts = points(), used = spent();
    var sPts = statPoints(), sUsed = statSpent();
    h += '<div class="col" style="flex:1"><div class="sect parch ornament-corners"><div class="flex"><h4 style="flex:1">능력치</h4><span style="font-size:16px;margin-right:10px">보너스 <b style="color:' + (sPts - sUsed ? '#1e3552' : '#6a5a40') + '">' + (sPts - sUsed) + '</b> / ' + sPts + '</span><button class="btn small" id="roll">' + G.icon('dice') + '다시 굴리기</button></div>';
    G.STATS.forEach(function (s) {
      var bn = p.bon[s.id] || 0;
      h += '<div class="statrow cr-stat"><span>' + s.name + '</span>' + UI.bar(p.st[s.id], 100) + '<b style="text-align:right">' + p.st[s.id] + (bn ? '<small class="cr-bon">+' + bn + '</small>' : '') + '</b>' +
        '<button class="btn mini" data-st="' + s.id + '" data-d="-1">−</button><button class="btn mini" data-st="' + s.id + '" data-d="1">＋</button></div>';
    });
    h += '</div>';
    h += '<div class="sect parch ornament-corners cr-skills" style="flex:1"><div class="flex"><h4 style="flex:1">특기 · 어학</h4><span style="font-size:18px">남은 점수 <b style="color:' + (pts - used < 0 ? '#8a2a1e' : '#1e3552') + '">' + (pts - used) + '</b> / ' + pts + ' <small class="muted">(나이 ' + agePoints() + ' + 지식 ' + knowPoints() + ')</small></span></div>' +
      '<div class="skillgrid">';
    var b = baseSkills();
    G.SKILLS.forEach(function (s) {
      h += '<div class="skillrow"' + UI.summaryAttrs(s.name, s.desc) + '><span>' + s.name + '</span><span class="pips">' + pips(p.sk[s.id], b[s.id]) + '</span>' +
        '<button class="btn mini" data-sk="' + s.id + '" data-d="-1">−</button><button class="btn mini" data-sk="' + s.id + '" data-d="1">＋</button></div>';
    });
    h += '</div><div class="sep"></div><div class="skillgrid">';
    var bl = baseLangs();
    G.LANGS.forEach(function (l, i) {
      h += '<div class="skillrow"><span style="font-size:14px">' + l + '</span><span class="pips">' + pips(p.lg[i], bl[i]) + '</span>' +
        '<button class="btn mini" data-lg="' + i + '" data-d="-1">−</button><button class="btn mini" data-lg="' + i + '" data-d="1">＋</button></div>';
    });
    h += '</div><div class="cr-error warn-text" role="status" style="margin-top:8px;font-size:15px">' + buildError() + '</div></div></div><div class="cr-footer"><div class="flex" style="justify-content:flex-end;gap:12px"><button class="btn" id="back">' + G.icon('back') + '타이틀로</button><button class="btn navy" id="go" style="min-width:260px">' + G.icon('ship') + '출항 준비 완료</button></div></div>';
    box.innerHTML = h;
    var footer = box.querySelector('.cr-footer');
    var overview = [G.T('나이') + ' ' + p.age].concat(ageHelp, capHelp);
    box.querySelectorAll('.opt.on[data-summary-text]').forEach(function (option) {
      overview.push(option.dataset.summaryLabel + ' — ' + option.dataset.summaryText);
    });
    box.insertAdjacentHTML('afterbegin', UI.summaryNote('현재 설정', overview));
    UI.add(box);
    UI.selectionSummary(box, footer, { before: footer.firstElementChild, open: !!summaryOpen });
    if (scroll) box.scrollTop = scroll;
    // portrait
    var pv = box.querySelector('#pv');
    pv.appendChild(A.portraitCanvas(playerSpec(), 174));
    // events
    // 얼굴 고르기: ◀·▶ 모두 끝에 닿으면 반대쪽 끝으로 돌아간다 (마지막 다음은 처음, 처음 앞은 마지막) — 2026-10-17
    function stepFace(d) { var n = Math.max(1, G.Img.heroFaces(p.g).length); p.face = (((p.face || 0) + d) % n + n) % n; p.facePicked = true; render(); }
    box.querySelector('#face').onclick = function () { stepFace(1); };
    box.querySelector('#faceprev').onclick = function () { stepFace(-1); };
    box.querySelector('#faceall').onclick = chooseFace;
    var growth = box.querySelector('#lookgrowth');
    if (growth) growth.onclick = function () { showGrowth(growth.dataset.look); };
    var fullEl = box.querySelector('#fullnm b');
    function onName() {
      var given = box.querySelector('#nm').value, surname = box.querySelector('#sn').value;
      if (given !== p.given || surname !== p.surname) p.customName = true;
      p.given = given; p.surname = surname; p.name = fullName(given, surname);
      if (fullEl) fullEl.textContent = p.name;
    }
    ['#nm', '#sn'].forEach(function (q) {
      var field = box.querySelector(q);
      field.oninput = field.onchange = onName;
      field.onkeydown = function (e) {
        e.stopPropagation();
        // 테스트용: 이름이나 성 칸에 「이강희」(또는 성 이 + 이름 강희)를 치고 엔터 → 모든 능력 만렙, 소지금 10만, 거북선(기함)·갤리온으로 바로 시작
        if (e.key === 'Enter' && !e.isComposing) { onName(); if (isTestName()) { e.preventDefault(); startTest(); } }
      };
    });
    box.querySelector('#rn').onclick = function () { p.customName = false; suggestName(); render(); };
    box.querySelector('#skipintro').onchange = function (e) { p.skipIntro = e.target.checked; };
    var hellRules = box.querySelector('#hellrules');
    if (hellRules) hellRules.onclick = function () {
      UI.window({ title: '헬 난이도 규칙', width: 620,
        html: '<p><b>출항과 저장</b>　' + G.BALANCE.hell.gold + '닢으로 시작합니다. 자동 저장은 꺼지며 모국이나 작위를 받은 나라의 여관에서만 일지를 쓸 수 있습니다.</p>' +
          '<p><b>전투와 죽음</b>　해적과 도적이 더 자주 나타나고 강해집니다. 해전·일기토·미니게임에서 패배하면 죽을 위험이 크며, 이때는 대를 이을 수 없습니다.</p>' +
          '<p><b>부하와 선원</b>　부하도 죽을 수 있고 급료가 오릅니다. 선원은 더 쉽게 반란을 일으킵니다.</p>' +
          '<p><b>계약</b>　계약을 어기면 감옥에 갇힙니다.</p>', buttons: [{ label: '닫는다', value: null }] });
    };
    box.querySelector('#bm').onchange = function (e) { p.birth.m = +e.target.value; p.birth.d = Math.min(p.birth.d, U.daysInMonth(1460, p.birth.m)); rollStats(); render(); };
    box.querySelector('#bd').onchange = function (e) { p.birth.d = +e.target.value; rollStats(); render(); };
    box.querySelector('#age').onchange = function (e) { p.age = +e.target.value; reset(false); render(); };
    box.querySelector('#age').oninput = function (e) { box.querySelector('label[for="age"] b').textContent = e.target.value + '세'; };
    box.querySelector('#roll').onclick = function () { rollStats(); render(); };
    U.$$('[data-g]', box).forEach(function (el) {
      el.onclick = function () {
        var g = el.dataset.g, v = el.dataset.v;
        if (g === 'nat') { if (p.nation !== v) { p.nation = v; suggestName(); reset(true); natLook(); } }
        else if (g === 'sex') { if ((p.g === 'f' ? 'f' : 'm') !== v) { p.g = v; p.face = 0; p.facePicked = false; natLook(); suggestName(); } }
        else if (g === 'job') { p.job = v; reset(false); }
        else if (g === 'diff') p.diff = v;
        render();
      };
    });
    U.$$('[data-st]', box).forEach(function (el) {
      el.onclick = function () {
        var id = el.dataset.st, d = +el.dataset.d, bn = p.bon[id] || 0;
        if (d > 0) {
          if (statSpent() >= statPoints()) { UI.toast('나이 보너스 점수를 다 썼습니다. 나이가 많을수록 점수가 많습니다.', 'info'); return; }
          if (p.st[id] >= BAL().statMax) return;
        } else {
          if (bn <= 0) return;
          if (id === 'int') {        // 지력을 내리면 특기 점수·특기 한도가 줄어든다 — 이미 쓴 만큼은 남겨야 한다
            var ni = p.st.int - 1, np = agePoints() + knowPoints(ni);
            var nsk = G.SKILLS.filter(function (s) { return p.sk[s.id] > 0; }).length, nlg = p.lg.filter(function (x) { return x > 0; }).length;
            if (spent() > np || nsk > R.skillCap(ni) || nlg > R.langCap(ni)) { UI.toast('지력을 내리면 특기 점수나 한도가 모자랍니다. 특기·어학을 먼저 줄이십시오.', 'info'); return; }
          }
        }
        p.bon[id] = bn + d; calcStats(); render();
      };
    });
    U.$$('[data-sk]', box).forEach(function (el) {
      el.onclick = function () {
        var id = el.dataset.sk, d = +el.dataset.d, bs = baseSkills()[id];
        var nv = p.sk[id] + d;
        if (nv < bs || nv > 3) return;
        if (d > 0) {
          var cnt = G.SKILLS.filter(function (s) { return p.sk[s.id] > 0; }).length;
          if (p.sk[id] === 0 && cnt >= R.skillCap(p.st.int)) { UI.toast('지력이 부족해 더 많은 특기를 익힐 수 없습니다.', 'info'); return; }
          if (spent() + cost(nv) > points()) { UI.toast('남은 점수가 부족합니다.', 'info'); return; }
        }
        p.sk[id] = nv; render();
      };
    });
    U.$$('[data-lg]', box).forEach(function (el) {
      el.onclick = function () {
        var i = +el.dataset.lg, d = +el.dataset.d, bl2 = baseLangs()[i];
        var nv = p.lg[i] + d;
        if (nv < bl2 || nv > 3) return;
        if (d > 0) {
          var cnt = p.lg.filter(function (x) { return x > 0; }).length;
          if (p.lg[i] === 0 && cnt >= R.langCap(p.st.int)) { UI.toast('지력이 부족해 더 많은 언어를 익힐 수 없습니다.', 'info'); return; }
          if (spent() + cost(nv) > points()) { UI.toast('남은 점수가 부족합니다.', 'info'); return; }
        }
        p.lg[i] = nv; render();
      };
    });
    box.querySelector('#back').onclick = function () { G.Game.go('title'); };
    box.querySelector('#go').onclick = function () { onName(); return start(); };
    if (restore) box.querySelector(restore).focus({ preventScroll: true });
  }
  function pips(v, base) { var s = ''; for (var i = 1; i <= 3; i++) s += '<i class="' + (i <= base ? 'base' : i <= v ? 'on' : '') + '"></i>'; return s; }
  function opt(g, v, label, on, help) {
    return '<button type="button" class="opt' + (on ? ' on' : '') + '" data-g="' + g + '" data-v="' + v + '" aria-pressed="' + on + '"' +
      (help ? UI.summaryAttrs(label, help) : '') + '>' + U.esc(label) + '</button>';
  }
  function mOpts() { var s = ''; for (var m = 1; m <= 12; m++) s += '<option value="' + m + '"' + (m === p.birth.m ? ' selected' : '') + '>' + m + '</option>'; return s; }
  function dOpts() { var s = ''; for (var d = 1; d <= U.daysInMonth(1460, p.birth.m); d++) s += '<option value="' + d + '"' + (d === p.birth.d ? ' selected' : '') + '>' + d + '</option>'; return s; }
  function playerSpec() {
    var sp = A.portraitSpec({ seed: 'player' + p.face + p.nation, culture: natOf().culture || 'med', g: p.g === 'f' ? 'f' : 'm', age: p.age > 34 ? 'mid' : 'young', cloth: ['#1e3552', '#5a1e1e', '#2a3a2a', '#3a2a4a'][p.face % 4], beard: p.g === 'f' ? 0 : p.face % 3 });
    var face = G.Img.chain.player(p.face, p.g);
    if (face.length) face = G.Img.chain.heroPortrait({ look: face[0].slice('portraits/player/'.length) }, p.age);
    return A.withImg(sp, face);
  }
  C.playerSpec = playerSpec;
  /** 여성 외형도 바로 눈에 띄도록 남녀의 모든 선택지를 한 창에서 펼친다. */
  function chooseFace() {
    var win = UI.window({ title: '제독의 얼굴을 고른다', icon: 'people', width: 1040,
      html: '<div class="create-face-tabs"><button class="btn small" data-sex="all" aria-pressed="true">모두 ' + (G.Img.heroFaces('f').length + G.Img.heroFaces('m').length) + '명</button> <button class="btn small" data-sex="f">여성 ' + G.Img.heroFaces('f').length + '명</button> <button class="btn small" data-sex="m">남성 ' + G.Img.heroFaces('m').length + '명</button> <button class="btn small" data-sex="story">이야기 주인공</button></div><div class="create-face-gallery"></div>', buttons: [{ label: '닫는다', value: null }] });
    var grid = win.content.querySelector('.create-face-gallery');
    [p.g === 'f' ? 'f' : 'm', p.g === 'f' ? 'm' : 'f'].forEach(function (sex) {
      var faces = G.Img.heroFaces(sex);
      faces.forEach(function (key, i) {
        var id = key.slice('portraits/player/'.length), b = document.createElement('button');
        b.className = 'create-face-card' + (p.g === sex && p.face === i ? ' selected' : '');
        b.dataset.sex = sex; b.dataset.order = i * 2 + (sex === 'f' ? 0 : 1);
        var name = G.Img.heroName(id), story = G.Img.storyHeroName(id);
        b.setAttribute('data-look', id);
        var sp = A.withImg(A.portraitSpec({ g: sex, seed: id }), G.Img.chain.heroPortrait({ look: id }, p.age));
        b.appendChild(A.portraitCanvas(sp, 118));
        var label = document.createElement('span'); label.textContent = story || name; b.appendChild(label);
        if (story) {
          var detail = document.createElement('small'); detail.textContent = name; b.appendChild(detail);
        }
        b.onclick = function () {
          if (p.g !== sex) { p.g = sex; suggestName(); }
          p.face = i; p.facePicked = true; win.close(); render();
        };
        grid.appendChild(b);
      });
    });
    Array.prototype.slice.call(grid.children).sort(function (a, b) { return +a.dataset.order - +b.dataset.order; }).forEach(function (b) { grid.appendChild(b); });
    var tabs = win.content.querySelectorAll('.create-face-tabs button');
    tabs.forEach(function (tab) {
      tab.onclick = function () {
        var filter = tab.dataset.sex;
        tabs.forEach(function (other) { other.setAttribute('aria-pressed', other === tab); });
        grid.querySelectorAll('.create-face-card').forEach(function (card) {
          card.hidden = filter === 'story' ? !G.Img.STORY_HEROES[card.dataset.look] : filter !== 'all' && card.dataset.sex !== filter;
        });
        grid.scrollTop = 0;
      };
    });
  }
  /** 성장 초상은 시작 나이를 바꾸지 않고 얼굴과 무릎을 나란히 살펴볼 수 있다. */
  function showGrowth(id) {
    var ages = G.FX.heroPortraitAge;
    var win = UI.window({ title: (G.Img.storyHeroName(id) || G.Img.heroName(id)) + ' · 성장 모습', icon: 'people', width: 1000,
      html: '<div class="create-growth-gallery"></div>', buttons: [{ label: '닫는다', value: null }] });
    var grid = win.content.querySelector('.create-growth-gallery');
    [ages.child, ages.teen, ages.adult, ages.middle, ages.elderly].forEach(function (age) {
      var entry = document.createElement('figure'), label = document.createElement('figcaption');
      label.textContent = age + '세'; entry.appendChild(label); grid.appendChild(entry);
      var hero = { look: id };
      [G.Img.chain.heroPortrait(hero, age), G.Img.chain.heroHalf(hero, age)].forEach(function (chain, i) {
        var img = document.createElement('img');
        img.alt = label.textContent + (i ? ' 무릎상' : ' 얼굴상');
        entry.appendChild(img);
        G.Img.load(G.Img.pick(chain)).then(function (loaded) {
          if (!loaded) return;
          // 옛 정사각 원화가 섞인 경우 망토와 팔을 자르지 않고 다섯 무릎상의 높이를 맞춘다.
          if (i && loaded.naturalWidth === loaded.naturalHeight) {
            if (id === 'navigator_white') img.style.objectFit = 'cover';
            else grid.classList.add('square-bodies');
          }
          img.src = loaded.src;
        });
      });
    });
  }
  /** 고른 얼굴의 이름과 성장 모습 */
  function lookLine() {
    var faces = G.Img.heroFaces(p.g);
    if (!faces.length) return '';
    var i = ((p.face % faces.length) + faces.length) % faces.length, id = faces[i].slice('portraits/player/'.length);
    if (G.Img.hasHeroGrowth(id)) {
      var name = G.Img.heroName(id), story = G.Img.storyHeroName(id);
      return '<div class="look-name"><b>' + U.esc(name) +
        '</b> <button class="btn small" id="lookgrowth" data-look="' + id + '">성장 모습 보기</button>' +
        (story ? '<small>' + U.esc(story) + '</small>' : '') + '</div>';
    }
    return '<div class="look-name"><b>' + U.esc(G.Img.heroName(id)) + '</b> <span class="muted">' + (i + 1) + '/' + faces.length + '</span>' +
      (p.g === 'f' ? (G.Img.has('portraits/player-aged/' + id) ? '<small class="muted">' + (p.age >= 40 ? '40대 모습' : '마흔이 되면 40대 모습으로 바뀝니다') + '</small>' : '')   // 여성 생김새는 40대 그림이 있을 때만 알린다
        : '<small class="muted">' + (p.age >= 40 ? '40대 모습 — 수염이 난 얼굴' : '마흔이 되면 수염 난 40대 모습으로 바뀝니다') + '</small>') + '</div>';
  }

  // ---------------------------------------------------------------- 테스트용 캐릭터
  var TEST_NAME = '이강희', starting = false;
  /** 이름 칸이나 성 칸 어느 쪽에 「이강희」를 쳐도, 성 「이」 + 이름 「강희」로 쳐도 테스트용 캐릭터 */
  function isTestName() { return [p.given, p.surname, p.name].some(function (x) { return String(x || '').replace(/\s+/g, '') === TEST_NAME; }); }
  C.isTestName = function (given, sur) { var sv = p; p = { given: given, surname: sur, name: fullName(given, sur) }; var r = isTestName(); p = sv; return r; };
  function startTest() {
    if (starting) return;          // 한글 입력 중 엔터가 두 번 들어와도 한 번만
    var T = G.BALANCE.testChar;
    p.surname = '이'; p.given = '강희'; p.name = TEST_NAME;     // 테스트용 캐릭터는 늘 성 이 · 이름 강희
    p.st = {}; G.STATS.forEach(function (s) { p.st[s.id] = T.stat; });
    p.sk = {}; G.SKILLS.forEach(function (s) { p.sk[s.id] = 3; });
    p.lg = G.LANGS.map(function () { return 3; });
    p.g = T.look ? G.Img.heroLookSex(T.look) : 'm';   // 테스트용 캐릭터는 그 생김새의 성별로
    var fi = T.look ? G.Img.heroFaces(p.g).indexOf('portraits/player/' + T.look) : -1;
    if (fi >= 0) p.face = fi;      // 이강희 얼굴 그림 → 반신상·일기토 시트도 이강희 것
    var fleet = (T.ships || []).map(function (id) { return G.SHIP[id] ? G.SHIP[id].name : ''; }).filter(Boolean);
    UI.toast('테스트용 캐릭터: 모든 능력 만렙, 소지금 ' + T.gold.toLocaleString() + '닢' + (fleet.length ? ', 첫 함대 ' + fleet.join('·') : ''), 'info');
    start(true);
  }

  async function start(test) {
    if (starting) return;
    p.given = String(p.given || '').trim(); p.surname = String(p.surname || '').trim();
    p.name = fullName(p.given, p.surname);
    if (!p.given) { UI.toast('이름을 입력하세요.', 'info'); return; }
    var error = !test && buildError();
    if (error) { UI.toast(error, 'info'); return; }
    starting = true;
    if (!test) {
      var statLeft = statPoints() - statSpent(), skillLeft = points() - spent();
      if ((statLeft > 0 || skillLeft > 0) && !(await UI.confirm('아직 능력 점수 ' + statLeft + '점·특기 점수 ' + skillLeft + '점이 남아 있습니다. 남긴 점수는 시작 후 배분할 수 없습니다. 그대로 시작할까요?', '그대로 시작', '배분으로 돌아가기', '남은 보너스 점수'))) { starting = false; return; }
    }
    await G.Game.ensureGeo();
    var T = test ? G.BALANCE.testChar : null;
    var S = G.State.newGame({ name: p.name, nation: p.nation, job: p.job, age: p.age, birth: p.birth, st: p.st, sk: p.sk, lg: p.lg, diff: p.diff, g: p.g, byNation: true, gold: T ? T.gold : p.diff === 'easy' ? 5000 : p.diff === 'hell' ? ((G.BALANCE.hell || {}).gold || 1000) : 3000, ships: T ? T.ships : null });
    if (T) S.player.luck = T.luck;
    S.player.given = p.given; S.player.surname = p.surname;      // 부를 때는 S.player.name(붙인 이름)을 그대로 쓴다
    S.player.portrait = playerSpec();
    // 고른 얼굴 그림을 초상에 못 박아 둔다(얼굴 그림이 늘어 순서가 바뀌어도 그대로) — 그 이름이 제독의 생김새
    var faceKey = G.Img.chain.player(p.face, p.g);
    A.withImg(S.player.portrait, faceKey);
    S.player.look = faceKey.length ? faceKey[0].slice('portraits/player/'.length) : 'admiral';
    G.Game.state = S;
    if (p.skipIntro) { S.flags.prologue = true; G.State.markIntroSeen(); }
    await G.Game.launch('첫 항해를 준비하는 중…', function () { G.Game.go('city', { cityId: S.player.home, prologue: !p.skipIntro }); }, 'city');
  }
  C.exit = function () { };
})(window.G = window.G || {});
