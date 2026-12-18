/* 태양의 술 장식 — 제독이 이끄는 잉카의 운명 (G.IncaSun) 2026-12-11 사용자 요청
   ■ 흐름 (사람: js/data/incasun.js)
     1장 툼베스의 북소리 (1527.1.1~1532.4.30, 툼베스): 잉카 수비대와 육상전(루미냐위) → 이기면 아타우알파의 제안
         (가) 힘을 빌려준다 → side 'prince' (나) 쿠스코의 황제에게 알린다 → side 'emperor' (다) 어느 편에도 서지 않는다 → 역사대로
         지거나 물러나면 보름 뒤 다시 들어올 때 또.  피사로의 동업자(incaFall.side 'partner')에게는 열리지 않는다.
     2장 세상의 배꼽 (1장 뒤 ~1532.11.15, 쿠스코): 와스카르의 군대(prince) / 아타우알파의 북부군(emperor)과 육상전
         → 진 형제가 와이나 카팍의 예언(열두째 잉카 때 바다 건너 낯선 자들이 나라를 거둔다)을 말한다
         → 【쿠스코의 동맹】 쿠라 오클로: prince는 왕실 여인들을 지켜 주면, emperor는 성벽에서 함께 싸운 뒤 청하면 합류
         → 코리칸차의 술 장식: (가) 예언을 깨뜨린다 — 아타우알파에게 씌운다(prince) / 형제를 화해시킨다(emperor) → 3장 기다림
                               (나) 예언을 이룬다 — 술 장식을 거두고 우리 깃발 아래 둔다 → 근위대와 육상전 → 이기면 【멸망】
         지면 역사대로 (2장·배신 모두).
     3장 카하마르카의 해 질 녘 (존속을 고른 뒤 1532.5.1~11.16, 툼베스·찬찬·카하마르카 — 2장이 8월 뒤에 끝나면 곧바로):
         피사로 원정대와 육상전 → 이기면 【존속】, 【남자 동료】 루미냐위 합류. 지거나 11월 16일까지 오지 않으면 역사대로.
   ■ 결말이 세상에 미치는 것
     멸망(fall): 잉카 땅 9곳(키토·툼베스·찬찬·리마·쿠스코·나스카·포토시·빌카밤바·카하마르카)을 제독의 나라 점령지로(s.conquests — 점령 시스템과 같은 꼴),
                 넉 달 뒤 본국 항구에 「잉카의 황금」 시장 사건, 1533년 쿠스코 역사 소식·페루 총독(피사로)은 바뀜. 쿠라 오클로는 떠난다.
     존속(saved): 그 9곳은 1900년까지 「잉카 제국」, 잉카 궁정은 쿠스코에 그대로(사파 잉카 = 아타우알파 또는 와스카르 → 1556 망코 → 1574 투팍 아마루),
                 도시 주인 바뀜 소식·1533년 쿠스코 함락 소식·페루 총독 자리는 없다. 잉카의 황금·가격혁명 소식도 없다.
     역사대로(history): 아무것도 바꾸지 않고 incafall.js가 이어 간다.
   ■ 저장: s.incaSun = { t1, cool, side: 'prince'|'emperor'|'none', a2, coya, fate: 'ally'|'betray', emp, a3, rumi, end: 'fall'|'saved'|'history',
                          why, endDay, owner, told: {} }
   ■ 장면 그림 (없으면 건너뜀): images/legend-events/incasun_*.webp — art_sources/incasun-20261211/README.md */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var IS = G.IncaSun = {};
  function S() { return G.Game && G.Game.state; }
  var TUMBES = 220, CHANCHAN = 221, CUSCO = 223, CAJAMARCA = 344, SEVILLE = 7, LISBON = 0;
  var INCA_CITIES = IS.CITIES = [219, 220, 221, 222, 223, 224, 225, 343, 344];
  var K = IS.K = {
    from: 15270101, t1To: 15320430, a2To: 15321115, a3From: 15320501, a3Up: 15320801, capture: 15321116,
    t1N: 60, a2N: 120, betrayN: 140, pizarroN: 80, retryDays: 15,
    fallGold: 30000, fallFame: 1200, fallNoto: 15, savedGold: 8000, savedSo: 400, savedBt: 300, a2Bt: 150, goldGlutDays: 120
  };
  function st() {
    var s = S(); if (!s) return null;
    if (!s.incaSun) {
      s.incaSun = { told: {} };
      if (U.dateNum(s.date) > K.capture) { s.incaSun.end = 'history'; s.incaSun.why = 'old'; }   // 1532년 11월 뒤의 옛 저장은 역사대로
    }
    if (!s.incaSun.told) s.incaSun.told = {};
    return s.incaSun;
  }
  function peek() { var s = S(); return s && s.incaSun || null; }
  function today() { return U.dateNum(S().date); }
  function cityNow() { var s = S(); return s && s.loc && s.loc.mode === 'city' ? s.loc.city : null; }
  function H(id) { return G.Hist ? G.Hist.speaker(id) : { name: id, lang: 3 }; }
  function me() { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
  async function play(lines) {
    for (var i = 0; i < lines.length; i++) { var l = lines[i]; if (!l) continue; await UI.say(l[1], l[0] === 'P' ? me() : l[0] ? H(l[0]) : {}); }
  }
  function pic(key, title) { return G.FamEv && G.FamEv.showPic ? G.FamEv.showPic({ img: 'legend-events/' + key, title: title }) : { stop: function () { return Promise.resolve(); } }; }
  async function withPic(key, title, fn) {
    var has = G.Img && G.Img.has && G.Img.has('legend-events/' + key);
    if (!has) return fn();
    var pc = pic(key, title); try { return await fn(); } finally { await pc.stop(); }
  }
  function log(t) { G.State.log(t); }
  function refresh() { if (G.Game && G.Game.refreshHud) G.Game.refreshHud(); }
  function fame(cat, n) { return G.Fame ? G.Fame.add(cat, n) : 0; }
  function notoriety(n, why) { var p = S().player; p.notoriety = (p.notoriety || 0) + n; UI.toast(why + ' (악명 +' + n + ')', 'skull', 4200); }
  function keepsake(id, name, desc) {
    var p = S().player; if (p.items.some(function (x) { return x.id === id; })) return;
    p.items.push({ id: id, kind: 'keepsake', name: name, desc: desc });
  }
  function hint(id) { if (G.Disc && G.DISC && G.DISC[id] && !G.Disc.foundByMe(id) && G.Disc.addHint) G.Disc.addHint(id, 'lead:incasun'); }
  function trust(id, n) { if (!G.Sponsor || !G.SPONSOR || !G.SPONSOR[id]) return; var r = G.Sponsor.rel(id); if (r.met || n > 0) G.Sponsor.addTrust(r, n); }
  function crownTrust(n) { ['es_crown', 'es_panama'].forEach(function (id) { trust(id, n); }); }
  function ownerName() {
    var s = S();
    return R.myOwnerName ? R.myOwnerName(s.date.y) : s.player.nation === 'PT' ? '포르투갈' : s.date.y < 1516 ? '카스티야' : '에스파냐';
  }
  function hasMate(id) { return (S().mates || []).some(function (x) { return x.id === id; }); }
  function joinMate(id, loyal) {
    var s = S(), m = G.MATE && G.MATE[id]; if (!m || hasMate(id)) return false;
    s.flags = s.flags || {}; delete s.flags['gone_' + id];
    if (R.tidyCaptains) R.tidyCaptains();
    var role = G.ROLES.map(function (r) { return r.id; }).filter(function (rid) { return !s.mates.some(function (x) { return x.role === rid; }); })[0] || 'none';
    var nm = { id: id, role: role, ev: 1, joined: today(), loyal: loyal || 75, from: cityNow() };   // ev: 사건으로 얻은 부하 (js/systems/mateleave.js)
    if (role === 'none') { var free = s.fleet.ships.slice(1).filter(function (x) { return !R.captain(x); })[0]; if (free) { nm.role = 'captain'; nm.ship = free.uid; } }
    if (!G.State.recruitMate(s, nm, 'event')) return false;
    if (G.CrewAuto) G.CrewAuto.refresh();
    log(U.j(m.name, '이/가') + ' 동료가 되었다.');
    UI.toast(m.name + ' 동료가 되었다. (' + (R.roleName ? R.roleName(nm) : nm.role) + ')', 'people', 5000);
    return true;
  }
  function leaveMate(id) {
    var s = S(), i = -1; (s.mates || []).forEach(function (x, k) { if (x.id === id) i = k; });
    if (i < 0) return false;
    s.mates.splice(i, 1); s.flags = s.flags || {}; s.flags['gone_' + id] = 1;
    if (R.tidyCaptains) R.tidyCaptains();
    return true;
  }
  /** 도시 안에서 뭍의 싸움 — 함대의 선원으로 (incafall.js fight와 같은 꼴, 적장 이름을 붙인다) */
  async function fight(name, n, kind, o) {
    var s = S(), L = G.Scenes && G.Scenes.land; if (!L || !L.landBattle) return 'win';
    var keep = s.loc.party; s.loc.party = Math.max(1, s.fleet.crew);
    try { return await L.landBattle(name, n, false, Object.assign({ kind: kind, guns: kind === 'garrison' }, o || {})); }
    finally { if (keep != null) s.loc.party = keep; else delete s.loc.party; }
  }
  function finish(end, why) {
    var b = st(); b.end = end; b.why = why; b.endDay = today();
    if (end === 'saved') syncCourt();
    refresh();
  }
  /** 이 줄이 역사(incafall.js)를 막고 있는가: 형제의 싸움에 끼어든 동안 · 멸망·존속으로 끝난 뒤 */
  IS.engaged = function () { var b = peek(); return !!(b && !b.end && (b.side === 'prince' || b.side === 'emperor')); };
  IS.fate = function () { var b = peek(); return b && (b.end === 'fall' || b.end === 'saved') ? b.end : null; };
  IS.blocksHistory = function () { return IS.engaged() || !!IS.fate(); };
  IS.saved = function () { return IS.fate() === 'saved'; };
  IS.fallen = function () { return IS.fate() === 'fall'; };

  // ================================================================ 1장 툼베스의 북소리
  function partnerOfPizarro() { var s = S(); return !!(s.incaFall && s.incaFall.side === 'partner'); }
  function t1Open() {
    var b = st(), t = today(), s = S();
    if (!b || b.end || b.side || cityNow() !== TUMBES || t < K.from || t > K.t1To || partnerOfPizarro()) return false;
    return !(b.cool && s.day < b.cool);
  }
  async function tumbes() {
    var b = st(), s = S(), t = today(), again = !!b.met; b.met = 1;
    await withPic('incasun_tumbes', '툼베스의 북소리', function () { return play([
      [null, again ? '툼베스. 또 북이 운다. 부두 끝 돌담 위에서 그 사내 — 한쪽 눈이 흰 장수가 이쪽을 내려다본다.'
        : '툼베스. 돌로 쌓은 집들 너머 태양의 집 지붕이 번쩍인다. 그런데 배를 대자마자 북소리가 울리고, 창과 돌팔매를 든 사람들이 부두를 에워싼다.'],
      t >= 15280401 ? [null, '몇 해 전에도 수염 난 자들의 배가 이 앞바다에 들렀다고 한다. 그들은 금 그릇을 보고 눈빛이 달라졌고, 떠날 때 소년 둘을 데려갔다.'] : null,
      ['rumi', '바다에서 온 낯선 자들이다! 북쪽 땅의 주인께서 이르셨다 — 다시 오면 바다로 돌려보내라고. 활을 당겨라, 돌을 재어라!'],
      [null, '(뱃사람 하나가 속삭인다) 제독님, 저 장수 눈 좀 보십쇼. 한쪽이 돌처럼 하얗습니다. 저 사람들은 그를 「돌의 눈」이라 부르는 모양입니다.']
    ]); });
    var v = await UI.ask('툼베스의 잉카 수비대가 길을 막는다.', [
      { label: '맞서 싸운다', value: 'fight' },
      { label: '배로 물러난다 (다음에 다시 온다)', value: 'back' }], me());
    if (v !== 'fight') {
      b.cool = s.day + K.retryDays;
      await play([[null, '제독은 사람들을 배로 물렸다. 부두의 북소리는 배가 곶을 돌 때까지 그치지 않았다.']]);
      log('툼베스에서 잉카 수비대가 길을 막아 배로 물러났다.');
      return;
    }
    var res = await fight('툼베스의 잉카 수비대', K.t1N, 'native', { leader: '루미냐위', winText: '툼베스의 수비대가 물러섰다' });
    if (res !== 'win') {
      b.cool = s.day + K.retryDays;
      await play([[null, '돌팔매가 비처럼 쏟아졌다. 제독의 사람들은 부두까지 밀려나 배에 올랐다.']]);
      log('툼베스에서 잉카 수비대와 싸웠지만 물러났다.');
      return;
    }
    b.t1 = t;
    await play([
      [null, '싸움이 멎자 수비대 뒤편에서 금으로 꾸민 가마가 내려온다. 가마에서 내린 사내의 이마에는 아무것도 없다. 그런데도 둘레의 사람들이 모두 무릎을 꿇는다.'],
      ['atahualpa', '…돌의 눈이 등을 보이는 것은 처음 본다. 너희의 번개 막대기는 소문보다 무섭구나.'],
      ['atahualpa', '나는 아타우알파. 와이나 카팍의 아들이자 키토의 주인이다. 아버지께서 북쪽 땅에서 얼굴에 고름이 돋는 병으로 돌아가실 때, 그 곁을 지킨 것은 나였다.'],
      ['atahualpa', '그런데 붉은 술 장식은 쿠스코에 앉아 있던 형 와스카르의 머리에 얹혔다. 형은 나를 믿지 않는다. 내가 보낸 사신들을 욕보여 돌려보냈고, 이제는 군대를 북쪽으로 보낸다 한다.'],
      ['atahualpa', '이왕 이렇게 된 바에야 — 나는 쿠스코로 내려가겠다. 형의 나라를 무너뜨리고, 술 장식은 내 손으로 쓰겠다.'],
      ['atahualpa', '바다의 사람이여. 그 번개를 내게 빌려라. 쿠스코 앞 들판에서 내 장군들과 나란히 서 다오. 네가 바라는 것은 무엇이든 주마.'],
      ['rumi', '(피 묻은 어깨를 누르며) 주인님, 이 낯선 자들을 믿으시렵니까. 저들은 금을 보는 눈이 우리와 다릅니다.']
    ]);
    var c = await UI.ask('왕위를 잇지 못한 왕자 아타우알파가 쿠스코의 형을 치는 데 힘을 빌려 달라고 한다.', [
      { label: '힘을 빌려준다 — 쿠스코로 간다', value: 'prince' },
      { label: '형제의 싸움에 칼을 빌려줄 수는 없다 — 쿠스코의 황제에게 알린다', value: 'emperor' },
      { label: '어느 편에도 서지 않는다', value: 'none' }], me());
    b.side = c === 'prince' || c === 'emperor' ? c : 'none';
    if (b.side === 'prince') {
      await play([
        ['atahualpa', '좋다! 키스키스와 찰쿠치막이 군대를 이끌고 남쪽으로 내려간다. 쿠스코 앞 들판에서 다시 보자.'],
        ['rumi', '…주인님의 뜻이라면. 낯선 자여, 쿠스코의 돌길에서는 등 뒤를 조심하시오. 그 도시는 돌 하나하나가 와스카르의 편이오.']
      ]);
      log('툼베스에서 잉카 수비대를 물리쳤다. 왕자 아타우알파가 쿠스코의 형 와스카르를 치는 데 힘을 빌려 달라 하여 받아들였다.');
      UI.toast('아타우알파의 편 — 1532년 11월 중순 전에 쿠스코로', 'scroll', 6000);
    } else if (b.side === 'emperor') {
      await play([
        ['atahualpa', '…그렇다면 너는 오늘부터 내 적이다. 가라. 쿠스코에 가서 형에게 전해라 — 북쪽의 군대가 내려간다고.'],
        ['rumi', '다음에 만날 때는 오늘처럼 물러서지 않겠다, 바다의 사람.']
      ]);
      log('툼베스에서 잉카 수비대를 물리쳤다. 왕자 아타우알파의 청을 거절하고, 쿠스코의 황제 와스카르에게 알리러 가기로 했다.');
      UI.toast('와스카르의 편 — 1532년 11월 중순 전에 쿠스코로', 'scroll', 6000);
    } else {
      await play([['atahualpa', '바다의 사람은 바다로 돌아가라. 이 땅의 일은 이 땅의 사람이 정한다.']]);
      finish('history', 'neutral');
      log('툼베스에서 잉카 수비대를 물리쳤다. 왕자 아타우알파의 청에 어느 편에도 서지 않겠다고 답했다.');
    }
    fame('bt', 40); hint('inca'); refresh();
  }

  // ================================================================ 2장 세상의 배꼽
  function a2Open() { var b = st(); return !!(b && !b.end && (b.side === 'prince' || b.side === 'emperor') && !b.a2 && cityNow() === CUSCO && today() <= K.a2To); }
  async function cusco() {
    var b = st(), prince = b.side === 'prince';
    var ok = await withPic('incasun_cusco_field', '쿠스코 앞 들판', function () { return prince ? cuscoPrince() : cuscoEmperor(); });
    if (!ok) return;
    var res = await fight(prince ? '와스카르의 쿠스코 군' : '아타우알파의 북부군', K.a2N, 'native', { leader: prince ? '아토크' : '키스키스', winText: prince ? '쿠스코 군이 무너졌다' : '북부군이 물러갔다' });
    b.a2 = res === 'win' ? 'win' : 'lose';
    if (b.a2 !== 'win') {
      await play(prince
        ? [[null, '제독의 사람들은 쿠스코의 돌담 앞에서 밀려났다. 그래도 아타우알파의 장군들은 제독 없이 싸움을 이어 갔고, 이듬해 봄 와스카르는 북부군에게 사로잡혔다고 한다.']]
        : [[null, '북부군의 창끝이 제독의 사람들을 골짜기 밖으로 밀어냈다. 그 뒤 와스카르는 아푸리막 강가에서 사로잡혔다고 한다. 형제의 싸움은 제독 없이 끝났다.']]);
      finish('history', 'a2lose');
      log('쿠스코 앞 들판에서 ' + (prince ? '와스카르의 군대' : '아타우알파의 북부군') + '와 싸웠지만 물러났다. 잉카 형제의 싸움은 제독 없이 끝났다.');
      return;
    }
    var bt = fame('bt', K.a2Bt);
    log('쿠스코 앞 들판에서 ' + (prince ? '아타우알파의 편에 서서 와스카르의 군대' : '와스카르의 편에 서서 아타우알파의 북부군') + '를 무너뜨렸다. (전투 명성 +' + bt + ')');
    await prophecy();
    await coya();
    await fate();
  }
  async function cuscoPrince() {
    await play([
      [null, '쿠스코 — 「세상의 배꼽」. 네 지방으로 뻗은 길이 모두 이 도시의 광장에서 시작한다. 오늘 그 길들 위로 북부군의 깃발이 내려와 있다.'],
      ['quizquiz', '바다의 사람인가. 주인께서 말씀하셨다. 너희 번개는 쿠스코 군의 앞줄을 맡는다. 우리는 그 틈으로 들어간다.'],
      ['huascar', '(성벽 위 가마에서) 키토의 반쪽짜리 왕이 바다의 도적까지 끌고 왔구나! 태양의 아들이라는 이름이 부끄럽지도 않으냐!'],
      ['villacumu', '태양의 신전 앞에서 형제가 서로의 피를 흘리는구나. 태양께서 오늘을 기억하실 것이다.']
    ]);
    var v = await UI.ask('쿠스코 앞 들판 — 와스카르의 군대가 내려온다.', [
      { label: '아타우알파의 군대와 나란히 싸운다', value: 'go' },
      { label: '끝내 물러난다 (아타우알파와의 약속을 버린다)', value: 'leave' }], me());
    if (v === 'go') return true;
    await play([['quizquiz', '…바다의 사람은 바다의 바람처럼 마음이 바뀌는군. 주인께 그대로 전하겠다.']]);
    finish('history', 'a2leave');
    log('쿠스코 앞 들판에서 아타우알파와의 약속을 버리고 물러났다.');
    return false;
  }
  async function cuscoEmperor() {
    await play([
      [null, '쿠스코 — 「세상의 배꼽」. 금판을 두른 태양의 신전 코리칸차 앞에서, 금실 옷의 사내가 가마 위에 앉아 제독을 내려다본다.'],
      ['huascar', '키토의 아우가 군대를 일으켰다고? …바다의 사람, 너는 무엇을 바라고 그 말을 전하러 산을 넘어왔느냐.'],
      ['P', '형제가 서로를 물어뜯으면, 바다 건너에서 더 큰 늑대가 옵니다. 저는 그 늑대들을 압니다.'],
      ['huascar', '…아버지께서 돌아가시기 전에도 북쪽에서 그런 꿈을 꾸셨다지. 좋다. 북부군이 아푸리막 골짜기를 건너온다. 네 번개를 성벽 앞에 세워라.'],
      ['curaocllo', '(성벽 위에서 돌팔매 끈을 감으며) 쿠스코의 길과 물길은 우리가 압니다. 이방인, 당신 사람들이 앞을 막으면 내가 계단밭의 돌팔매꾼들을 이끌겠습니다.']
    ]);
    var v = await UI.ask('쿠스코 — 아타우알파의 북부군이 골짜기를 건너온다.', [
      { label: '와스카르의 성벽 앞에 선다', value: 'go' },
      { label: '끝내 물러난다 (형제의 싸움에서 손을 뗀다)', value: 'leave' }], me());
    if (v === 'go') return true;
    await play([['huascar', '경고만 던지고 달아나는구나. 바다의 사람들은 다 그런가.']]);
    finish('history', 'a2leave');
    log('쿠스코에서 와스카르에게 북부군을 알렸지만, 싸움에서는 손을 떼고 물러났다.');
    return false;
  }
  /** 진 형제가 와이나 카팍의 예언을 말한다 (원작: 황제가 「옛 전설이 맞았다」며 죽는 대목을 앞당겨 갈림길로) */
  async function prophecy() {
    var b = st(), prince = b.side === 'prince';
    await withPic('incasun_prophecy', '열두째 잉카', function () { return play(prince ? [
      [null, '해 질 녘, 쿠스코 군이 무너졌다. 사로잡힌 와스카르가 밧줄에 묶여 코리칸차 앞마당으로 끌려 나온다.'],
      ['huascar', '…아버지 와이나 카팍께서 숨을 거두시기 전에 말씀하셨다. 열두째 잉카의 때에, 바다 건너에서 수염 난 낯선 자들이 와서 이 나라를 거두리라고.'],
      ['huascar', '나는 열두째 잉카다. 아우는 그 예언을 웃었지. 그런데 보아라 — 그 낯선 자가 아우의 손을 잡고 여기 서 있다.'],
      ['atahualpa', '(제독을 돌아보며) 형의 헛소리다. …그렇지 않으냐, 바다의 사람?']
    ] : [
      [null, '해 질 녘, 북부군이 골짜기 너머로 무너졌다. 사로잡힌 아타우알파가 밧줄에 묶여 코리칸차 앞마당으로 끌려 나온다.'],
      ['atahualpa', '…형, 아버지의 말씀을 기억하시오? 열두째 잉카의 때에 바다 건너에서 수염 난 낯선 자들이 와서 이 나라를 거두리라고.'],
      ['atahualpa', '형이 열두째 잉카요. 나는 그 예언을 비웃었지. 그런데 보시오 — 그 낯선 자가 형의 성벽 앞에 서 있었소.'],
      ['huascar', '(제독을 돌아보며) 아우의 헛소리다. …그렇지 않으냐, 바다의 사람?']
    ]); });
  }
  /** 【쿠스코의 동맹】 쿠라 오클로 — 2장 */
  async function coya() {
    var b = st(), prince = b.side === 'prince';
    if (prince) {
      await play([
        [null, '밤. 북부군의 병사들이 와스카르의 처첩과 아이들, 쿠스코의 왕족들을 줄지어 끌고 나간다. 키스키스는 와스카르의 핏줄을 남기지 말라는 명을 받았다고 한다.'],
        [null, '그 줄 앞을 한 젊은 여인이 막아선다. 두 갈래로 땋은 검은 머리, 손에는 돌팔매 끈.'],
        ['curaocllo', '나는 쿠라 오클로, 와이나 카팍의 딸이다. 이 아이들은 네 주인의 조카들이다. 데려가려거든 나부터 돌로 쳐라!'],
        ['quizquiz', '비키시오, 코야. 주인의 명이오.']
      ]);
      var v = await UI.ask('키스키스의 병사들이 왕실 여인과 아이들을 끌고 가려 한다.', [
        { label: '사람들을 이끌고 그 앞을 막아선다', value: 'guard' },
        { label: '잉카의 일이다 — 끼어들지 않는다', value: 'away' }], me());
      if (v !== 'guard') {
        b.coya = 'no';
        await play([[null, '제독은 등을 돌렸다. 그날 밤 쿠스코의 골목에서 울음소리가 오래 들렸다. 쿠라 오클로가 어떻게 되었는지는 아무도 말해 주지 않았다.']]);
        log('쿠스코에서 북부군이 와스카르의 왕족을 끌고 가는 것을 막지 않았다.');
        return;
      }
      await play([
        [null, '제독의 사람들이 총을 들고 여인들 앞에 늘어섰다. 키스키스의 병사들이 머뭇거린다. 이윽고 아타우알파가 횃불을 들고 나타났다.'],
        ['atahualpa', '…바다의 사람이 청하니, 오늘 밤은 피를 거둔다. 키스키스, 물러나라. 형의 핏줄은 이 도시에서 조용히 살게 하라.'],
        ['curaocllo', '(돌팔매를 내리며) 왜 우리를 지켰습니까. 당신은 내 오라버니의 적 편에 서서 왔는데.'],
        ['P', '형제의 싸움은 끝났습니다. 아이들까지 그 값을 치를 까닭은 없습니다.'],
        ['curaocllo', '…좋습니다. 이 빚을 갚겠습니다. 쿠스코에서 당신과 뜻을 함께하겠습니다. 바다 너머에서 온 사람이 이 나라에 무엇을 하는지, 내 눈으로 똑똑히 보겠습니다.']
      ]);
    } else {
      await play([
        [null, '싸움이 끝난 성벽 위. 돌팔매꾼들을 이끌던 젊은 여인이 피 묻은 끈을 풀며 제독에게 다가온다.'],
        ['curaocllo', '나는 쿠라 오클로, 와이나 카팍의 딸입니다. 오늘 보았습니다. 돌팔매로는 당신들의 번개를 이길 수 없다는 것을.'],
        ['curaocllo', '아버지의 예언이 참이라면, 바다 너머에서 더 많은 수염 난 자들이 올 겁니다. 나는 쿠스코를 지키겠습니다. 다시 적이 오면 함께 싸워 주시겠습니까?']
      ]);
      var w = await UI.ask('쿠라 오클로가 쿠스코를 함께 지키자고 한다.', [
        { label: '뜻을 함께한다', value: 'yes' },
        { label: '약속하지 않는다', value: 'no' }], me());
      if (w !== 'yes') {
        b.coya = 'no';
        await play([['curaocllo', '…그렇다면 여기서 기다리지요. 그들이 오는 날, 나는 이 성벽 위에 있을 겁니다.']]);
        return;
      }
      await play([['curaocllo', '고맙습니다. 당신이 돌아올 때까지 이 성벽을 지키겠습니다.']]);
    }
    b.coya = 'ally';
    log('쿠라 오클로와 쿠스코를 지키기로 약속했다.');
  }
  /** 코리칸차의 술 장식 — 멸망이냐 존속이냐 */
  async function fate() {
    var b = st(), prince = b.side === 'prince', s = S(), owner = ownerName();
    await withPic('incasun_fringe', '코리칸차의 술 장식', function () { return play([
      [null, '이튿날 아침, 태양의 신전 코리칸차. 금판을 두른 벽 앞, 금 쟁반 위에 붉은 술 장식이 놓여 있다. 사파 잉카만이 쓰는 마스카파이차다.'],
      [null, '잉카의 군대는 싸움에 지쳐 흩어져 있고, 광장은 제독의 사람들이 총을 들고 지키고 있다. 신전 안의 모든 눈이 술 장식이 아니라 제독을 본다.'],
      prince ? ['atahualpa', '자, 바다의 사람. 약속대로 그것을 내 머리에 얹어라. 그러면 네가 바라는 것은 무엇이든 주마.']
        : ['huascar', '아우는 묶였고 나라는 다시 하나다. 바다의 사람, 네가 지켜 준 술 장식이다. 아우를 어찌할지 네 말을 들어 보마.'],
      ['villacumu', '(낮게) 이방인이여, 그대 손이 지금 이 나라의 운명을 쥐고 있다. 예언을 이룰 손인가, 깨뜨릴 손인가.']
    ]); });
    var v = await UI.ask('코리칸차 — 붉은 술 장식 앞에서 (잉카 제국의 운명)', [
      prince ? { label: '약속대로 술 장식을 아타우알파에게 씌운다 — 예언을 깨뜨린다 (잉카 존속)', value: 'ally' }
        : { label: '형제를 화해시킨다 — 와스카르는 쿠스코, 아타우알파는 키토 — 예언을 깨뜨린다 (잉카 존속)', value: 'ally' },
      { label: '술 장식을 거둔다 — 이 나라를 ' + owner + '의 깃발 아래 둔다 — 예언을 이룬다 (잉카 멸망)', value: 'betray' }], me());
    b.fate = v === 'betray' ? 'betray' : 'ally'; b.fateDay = today();
    if (b.fate === 'ally') return ally();
    return betray();
  }
  async function ally() {
    var b = st(), prince = b.side === 'prince', t = today();
    b.emp = prince ? 'atahualpa' : 'huascar';
    await play(prince ? [
      [null, '제독이 붉은 술 장식을 들어 아타우알파의 이마에 얹었다. 신전 밖에서 함성이 터진다. 소라 나팔이 네 지방을 향해 울린다.'],
      ['atahualpa', '열두째 잉카가 아니라 열셋째다. 형의 예언은 틀렸다. …형은 죽이지 않겠다. 바다의 사람이 아이들을 지켜 준 밤처럼.'],
      ['huascar', '(묶인 채로) …아우야, 그 낯선 자를 끝까지 믿을 수 있겠느냐.']
    ] : [
      [null, '제독의 말에 따라 아타우알파의 밧줄이 풀렸다. 형제는 코리칸차의 금벽 앞에서 한 잔의 치차를 나누어 마셨다. 붉은 술 장식은 와스카르의 이마에, 키토는 아타우알파에게.'],
      ['huascar', '…아버지의 나라가 둘로 쪼개질 뻔했구나. 바다의 사람, 네 말이 옳았다.'],
      ['atahualpa', '형, 북쪽 바다는 내가 지키겠소. 바다의 사람이 말한 늑대들이 온다면 — 툼베스가 먼저 볼 테니.']
    ]);
    await play([
      ['villacumu', '예언은 깨졌다. 그러나 예언이 말한 자들은 아직 오지 않았다. 이방인이여, 그들이 오는 날 그대는 어디에 있겠는가.'],
      ['P', '그들이 오면 저는 해안에 있겠습니다. 카하마르카로 오르는 길에서 만납시다.']
    ]);
    trust('in_inca', 25);
    log('쿠스코 코리칸차에서 ' + (prince ? '아타우알파에게 붉은 술 장식을 씌웠다' : '와스카르와 아타우알파를 화해시켰다') + '. 바다 건너의 정복자들이 오면 카하마르카에서 함께 막기로 했다.');
    UI.toast('예언을 깨뜨렸다 — 1532년 수염 난 자들이 오면 툼베스·찬찬·카하마르카로', 'scroll', 6400);
    refresh();
    if (t >= K.a3Up && t <= K.capture) {   // 피사로가 이미 산으로 오르고 있다 — 곧바로 카하마르카로
      await play([[null, '그때 파발꾼(차스키)이 숨을 몰아쉬며 신전으로 뛰어든다. 북쪽 해안에 내린 수염 난 자들이 산길로 카하마르카를 향해 오른다는 소식이다.']]);
      await cajamarca(true);
    }
  }
  async function betray() {
    var b = st(), prince = b.side === 'prince', owner = ownerName(), s = S();
    var victim = prince ? 'atahualpa' : 'huascar';
    await play(prince ? [
      ['P', '이 술 장식은 이제 ' + owner + '의 것이오. 사람들은 무기를 내려놓으시오.'],
      ['atahualpa', '…무엇이라? 바다의 사람, 네가 지금 무슨 말을 하는지 알고 있느냐!'],
      ['rumi', '그럴 줄 알았다! 주인님, 물러서십시오! 돌의 눈이 저 도적들을 신전 밖으로 쓸어내겠습니다!']
    ] : [
      ['P', '이 술 장식은 이제 ' + owner + '의 것이오. 사람들은 무기를 내려놓으시오.'],
      ['huascar', '…성벽을 지켜 준 손이 이제 내 목을 조르는구나. 근위대! 이 낯선 자들을 쳐라!']
    ]);
    if (b.coya === 'ally' || b.coya === 'join') {
      await play([
        ['curaocllo', '당신은…! 바다 건너에서 온 사람이 이 나라에 무엇을 하는지 똑똑히 보겠다고 했지요. 이제 보았습니다.'],
        ['curaocllo', '빚은 여기까지입니다. 나는 내 사람들 곁으로 돌아갑니다. 다음에 만나면 당신은 내 돌팔매의 과녁입니다.']
      ]);
      if (b.coya === 'join') leaveMate('h_curaocllo');
      b.coya = 'left';
      log('쿠라 오클로가 제독을 떠났다.');
    }
    notoriety(5, '잉카의 신전에서 약속을 깨뜨렸다');
    var res = await fight(prince ? '아타우알파의 근위대' : '쿠스코 왕실 근위대', K.betrayN, 'native', { leader: prince ? '루미냐위' : '와스카르의 근위대장', winText: '근위대가 무너졌다' });
    if (res !== 'win') {
      await play([
        [null, '근위대의 곤봉과 돌이 신전 마당을 휩쓸었다. 제독의 사람들은 쿠스코의 골목으로 쫓겨나, 이틀 밤을 걸어 산을 내려왔다.'],
        ['villacumu', '(멀리서) 예언을 이루려던 손이 예언에게 물렸구나.']
      ]);
      trust('in_inca', -40);
      finish('history', 'betrayLose');
      log('쿠스코에서 잉카를 손에 넣으려 했지만 근위대에 쫓겨났다. 잉카의 운명은 제독의 손을 떠났다.');
      return;
    }
    await withPic('incasun_fall', '열두째 잉카의 끝', function () { return play([
      [null, prince ? '근위대가 무너졌다. 루미냐위는 남은 사람들을 이끌고 북쪽 산으로 사라졌다. 키토 쪽 산속에 잉카의 황금을 묻었다는 소문이 뒤따랐다.'
        : '근위대가 무너졌다. 소식을 들은 아타우알파의 장군 루미냐위는 키토로 물러나 산길을 끊었다. 북쪽 산속에 잉카의 황금을 묻었다는 소문이 뒤따랐다.'],
      [null, (prince ? '아타우알파' : '와스카르') + '는 코리칸차의 금벽에 기대어 쓰러져 있다. 붉은 술 장식은 제독의 손에 있다.'],
      [victim, '…아버지의 예언이 맞았구나. 열두째 잉카에서 끝난다더니, 바다의 사람은 정말로 왔다. 우리는 서로를 물어뜯느라 그 발소리를 듣지 못했다.'],
      [victim, '태양이시여, 당신의 아들들을 거두소서. 이 나라의 길과 창고와 매듭은… 이제 저 낯선 자들의 것입니다.'],
      [null, '그 밤 사파 잉카는 숨을 거두었다. 이튿날 쿠스코의 탑마다 ' + owner + '의 깃발이 올랐다. 네 지방의 나라 타완틴수유는 그렇게 무너졌다.']
    ]); });
    conquer(owner);
    var p = s.player; p.gold += K.fallGold;
    var bt = fame('bt', K.fallFame);
    notoriety(K.fallNoto, '잉카 제국을 무너뜨렸다');
    var seat = G.Dominion && G.Dominion.SEAT && G.Dominion.SEAT[owner]; if (seat) trust(seat, 15);
    trust('in_inca', -100);
    keepsake('incasun_fringe', '사파 잉카의 붉은 술 장식', '잉카 황제만이 이마에 두르던 붉은 술 장식(마스카파이차). 코리칸차의 금 쟁반에서 거두었다. 「열두째 잉카에서 끝난다」는 예언을 이룬 손이 쥐고 있다.');
    finish('fall', prince ? 'prince' : 'emperor');
    st().told.fallDay = s.day;
    hint('inca');
    G.State.logHistory('쿠스코 코리칸차에서 잉카의 술 장식을 거두고 근위대를 무너뜨렸다. 잉카 제국이 무너지고 그 땅이 ' + owner + '의 영토가 되었다. (금화 +' + U.num(K.fallGold) + ' · 전투 명성 +' + bt + ')', 'changed');
    UI.toast('잉카 제국 멸망 — 쿠스코·툼베스·키토 등이 ' + owner + '의 영토로', 'castle', 7000);
    refresh();
  }
  /** 멸망: 잉카 땅을 제독의 나라 점령지로 (js/systems/conquest.js의 저장 꼴) */
  function conquer(owner) {
    var s = S(), h = s.conquests || (s.conquests = {}), d = s.date;
    INCA_CITIES.forEach(function (id) {
      var c = G.CITY_DATA[id]; if (!c) return;
      h[id] = { owner: owner, from: (G.Dominion && G.Dominion.ownerAt(c, d.y, d.m)) || c.nation, date: { y: d.y, m: d.m, d: d.d }, day: s.day, incasun: 1 };
    });
    st().owner = owner;
  }

  // ================================================================ 3장 카하마르카의 해 질 녘 (존속)
  function a3Waiting() { var b = st(); return !!(b && !b.end && b.fate === 'ally' && !b.a3); }
  function a3Open() {
    var t = today(), c = cityNow(), b = st();
    if (!a3Waiting() || t < K.a3From || t > K.capture) return false;
    if (c === CAJAMARCA) return true;
    if (c !== TUMBES && c !== CHANCHAN) return false;
    return t >= K.a3Up || !b.told.landed;
  }
  async function a3Entry() {
    var t = today();
    if (t < K.a3Up && cityNow() !== CAJAMARCA) {   // 아직 해안 — 산미겔
      st().told.landed = 1;
      await play([
        [null, '해안에 낯선 배 세 척. 수염 난 자들이 툼베스 남쪽에 나무 울타리를 두르고 「산미겔」이라는 마을을 세우고 있다. 말 울음소리가 바닷바람에 섞여 온다.'],
        ['atahualpa', '(전갈로 온 말) 바다의 사람, 네가 말한 늑대들이 왔다. 백육십 남짓, 말이 예순. 여름이 끝나면 산으로 오를 것이다. 카하마르카에서 기다리겠다.']
      ]);
      UI.toast('피사로의 원정대 — 1532년 8월~11월 16일, 카하마르카(또는 툼베스·찬찬)로', 'scroll', 6000);
      return;
    }
    await cajamarca(false);
  }
  async function cajamarca(chained) {
    var b = st(), emp = b.emp || 'atahualpa';
    await withPic('incasun_cajamarca', '카하마르카의 해 질 녘 (1532)', function () { return play([
      chained ? [null, '제독은 밤낮으로 잉카의 길을 달려 북쪽으로 올랐다. 길마다 놓인 돌 창고와 파발꾼의 집이 숨을 돌리게 해 주었다.'] : null,
      [null, '카하마르카. 골짜기 건너 온천 둘레에 잉카의 하얀 천막이 산비탈을 덮었다. 도시 한가운데 광장은 긴 돌집들에 둘러싸여 있고 — 그 돌집들 안에 수염 난 자들이 말과 대포를 숨겼다.'],
      ['atahualpa', emp === 'atahualpa' ? '바다의 사람. 저들이 내일 광장에서 나를 보자 한다. 사제가 책 한 권을 들고 나온다더군.' : '형님(와스카르)께서 북쪽 일은 나와 너에게 맡기셨다. 저들이 내일 광장에서 나를 보자 한다. 사제가 책 한 권을 들고 나온다더군.'],
      ['P', '그 책은 핑계입니다. 광장 둘레 돌집마다 기병이 숨어 있고, 탑 위에는 대포가 있습니다. 「산티아고」 소리가 나면 모두 뛰쳐나옵니다. 가마에서 내리지 마십시오.'],
      ['atahualpa', '…툼베스에서 내 장군을 물리친 사람의 말이다. 믿는다. 그렇다면 광장은 비워 두고, 저들의 숨은 집을 먼저 치자. 돌의 눈, 바다의 사람과 함께 가라.'],
      ['rumi', '드디어 같은 편에 서는군, 바다의 사람. 툼베스의 빚은 오늘 갚겠소.'],
      ['pizarro', '(돌집 안에서) …광장이 비었다고? 누가 우리 계획을 흘렸나! 펠리피요, 네가 입을 놀렸느냐! …좋다, 산티아고! 모두 나가라!']
    ]); });
    var res = await fight('피사로의 원정대', K.pizarroN, 'garrison', { leader: '프란시스코 피사로', guns: true, winText: '피사로의 원정대가 무너졌다' });
    b.a3 = res === 'win' ? 'win' : 'lose';
    if (b.a3 !== 'win') {
      await play([
        [null, '방울을 단 말들이 돌집에서 쏟아져 나왔고, 대포 소리에 잉카의 군사들이 흩어졌다. 혼란 속에서 사파 잉카의 가마가 넘어졌다.'],
        [null, '해가 졌을 때 ' + (emp === 'atahualpa' ? '아타우알파' : '아타우알파와 그를 따르던 북쪽의 귀족들') + '는 피사로의 포로였다. 예언은 늦게, 그러나 끝내 찾아왔다.']
      ]);
      finish('history', 'a3lose');
      log('카하마르카에서 피사로의 원정대와 싸웠지만 졌다. 잉카의 운명은 역사대로 흘러간다.');
      return;
    }
    await withPic('incasun_saved', '예언이 깨진 날', function () { return play([
      [null, '숨은 돌집들이 차례로 무너졌다. 말들은 좁은 골목에서 돌팔매에 놀라 날뛰었고, 대포는 탑 위에서 한 번 울린 뒤 잠잠해졌다.'],
      [null, '피사로는 손에 깊은 상처를 입고 남은 사람들과 함께 해안으로 달아났다. 며칠 뒤 산미겔의 울타리는 텅 비었고, 배 세 척은 북쪽 파나마로 사라졌다.'],
      ['pizarro', '(해안으로 물러나며) 이 산은 내 것이 아니었던가 보군. …바다의 제독, 그대의 얼굴은 잊지 않겠다.'],
      ['atahualpa', '열두째 잉카의 예언은 끝났다. 바다의 사람, 너는 이 나라를 두 번 구했다. 한 번은 형제의 칼에서, 한 번은 바다의 늑대에게서.'],
      ['villacumu', '(전갈로 온 쿠스코의 말) 태양께서 네 지방의 나라를 다시 비추신다. 바다의 사람에게 태양의 원반을 내리라 하셨다.']
    ]); });
    var s = S(); s.player.gold += K.savedGold;
    var so = fame('so', K.savedSo), bt = fame('bt', K.savedBt);
    keepsake('incasun_sun', '태양의 금 원반', '사파 잉카가 카하마르카에서 피사로를 물리친 제독에게 내린 손바닥만 한 금 원반. 태양 인티의 얼굴이 새겨져 있다. 녹이면 금 한 덩이지만, 이것을 가진 사람은 잉카의 길 어디서나 손님으로 맞는다.');
    trust('in_inca', 40); crownTrust(-10);
    finish('saved', emp);
    hint('inca');
    G.State.logHistory('카하마르카에서 사파 잉카와 함께 피사로의 원정대를 물리쳤다. 잉카 제국은 무너지지 않았다. (금화 +' + U.num(K.savedGold) + ' · 사교 명성 +' + so + ' · 전투 명성 +' + bt + ')', 'changed');
    UI.toast('잉카 제국 존속 — 예언이 깨졌다', 'sun', 7000);
    await rumiJoin();
    refresh();
  }
  /** 【남자 동료】 루미냐위 — 3장 */
  async function rumiJoin() {
    var b = st();
    await play([
      ['rumi', '바다의 사람. 나는 평생 이 산과 저 길을 지켰소. 오늘 처음으로, 저 바다 너머에서 무엇이 오는지 궁금해졌소.'],
      ['rumi', '주인께 허락을 받았소 — 바다 너머를 보고 와서 이 나라에 알리라 하셨소. 당신의 배에 나를 태우겠소?']
    ]);
    var v = G.Arslan && G.Arslan.rejectJoin(G.MATE.h_rumi) ? 'no' : await UI.ask('「돌의 눈」 루미냐위가 배에 오르겠다고 한다.', [
      { label: '함께 가자고 한다', value: 'yes' },
      { label: '이 산을 지켜 달라고 한다', value: 'no' }], me());
    if (v !== 'yes') {
      b.rumi = 'no';
      await play([['rumi', '…그것도 옳은 말이오. 툼베스의 부두에 오거든 북을 두 번 치시오. 내가 내려가겠소.']]);
      return;
    }
    b.rumi = 'join';
    await play([['rumi', '좋소. 바다 위에서도 돌의 눈은 아무것도 놓치지 않을 거요.']]);
    joinMate('h_rumi', 80);
  }

  // ================================================================ 날마다 — 소식
  function lateMiss(b, t, out) {
    // 2장을 놓쳤다 — 형제의 싸움은 제독 없이 끝난다
    if (!b.end && (b.side === 'prince' || b.side === 'emperor') && !b.a2 && t > K.a2To) {
      finish('history', 'a2miss');
      out.push({ icon: 'scroll', text: '쿠스코의 일은 제독 없이 끝났다. 아타우알파의 장군들이 와스카르를 사로잡았고, 북쪽의 왕자는 카하마르카로 내려가 바다에서 온 자들을 만나기로 했다 한다.' });
      return;
    }
    // 3장을 놓쳤다 — 역사대로
    if (a3Waiting() && t > K.capture) {
      b.a3 = 'miss'; finish('history', 'a3miss');
      out.push({ icon: 'skull', history: true, historyType: 'player', text: '【카하마르카】 제독은 카하마르카에 오지 않았다. 경고를 들었던 사파 잉카도 끝내 광장으로 들어섰고, 숨어 있던 피사로의 기병과 대포가 쏟아져 나왔다. 아타우알파가 사로잡혔다 — 예언은 늦게, 그러나 끝내 찾아왔다.' });
    }
  }
  IS.daily = function () {
    var s = S(), out = []; if (!s) return out;
    var b = st(), t = today(), told = b.told;
    lateMiss(b, t, out);
    function news(key, when, ok, icon, text) { if (!told[key] && t >= when && ok) { told[key] = 1; out.push({ icon: icon, history: true, historyType: 'changed', text: text }); } }
    if (b.end === 'fall') {
      var own = b.owner || '제독의 나라';
      news('fallPizarro', 15320515, true, 'scroll', b.endDay < 15320515
        ? '【툼베스】 프란시스코 피사로의 배 세 척이 툼베스 앞바다에 닿았다. 그러나 툼베스의 성채에는 이미 ' + own + '의 깃발이 걸려 있었다. 피사로는 빈손으로 파나마로 돌아갔다 한다.'
        : '【산미겔】 툼베스 남쪽에 울타리를 두르고 산으로 오를 때를 기다리던 피사로는, 쿠스코에 ' + own + '의 깃발이 올랐다는 소식을 듣고 울타리를 거두어 파나마로 돌아갔다 한다.');
      if (told.fallDay == null) told.fallDay = s.day;
      if (!told.gold && s.day - told.fallDay >= K.goldGlutDays) {
        {
          told.gold = 1;
          var home = s.player.nation === 'PT' ? LISBON : SEVILLE;
          if (G.Econ && G.Econ.start && G.Econ.DEF && G.Econ.DEF.incagold) { try { var e = G.Econ.start('incagold', home, { k: 1 }); if (e) e.told = 'on'; } catch (er) { console.error(er); } }
          out.push({ icon: 'coin', history: true, historyType: 'changed', text: '【잉카의 황금】 쿠스코의 금판과 금 정원을 녹인 금괴가 ' + (home === LISBON ? '리스본' : '세비야') + '에 들어왔다. 금괴가 산처럼 쌓여 둘레 큰 도시들에서 금값이 뚝 떨어진다. 사람들은 처음으로 「금이 흔한 세상」을 본다.' });
        }
      }
    }
    if (b.end === 'saved') {
      news('savedPotosi', 15450601, true, 'coin', '【포토시】 잉카의 광부들이 남쪽 높은 산에서 온통 은으로 된 산을 찾았다. 은은 잉카의 길을 따라 쿠스코의 창고로 간다. 바다 건너에서는 아무도 그 산의 이름을 모른다.');
      news('savedPeace', 15340601, true, 'sun', '【인티 라이미】 쿠스코에서 태양의 축제가 열렸다. 카하마르카 뒤로 바다 건너의 정복자는 다시 오지 않았고, 네 지방의 나라 타완틴수유는 여전히 산과 바다 사이에 있다.');
    }
    return out;
  };

  // ================================================================ 세상에 미치는 것 — 도시 주인 · 궁정 · 역사 소식 · 페루 총독
  var D = G.Dominion;
  if (D && !D._incasun) {
    D._incasun = true;
    var dOwner = D.owner, dOwnerAt = D.ownerAt, dChanges = D.changesIn, dLeader = D.leader;
    function idOf(c) { return c && c.id != null ? c.id : c; }
    D.owner = function (c) {
      if (IS.saved() && INCA_CITIES.indexOf(idOf(c)) >= 0) { var s = S(), held = s && s.conquests && s.conquests[idOf(c)]; if (!held) return '잉카 제국'; }
      return dOwner.apply(this, arguments);
    };
    D.ownerAt = function (c, y, m) {
      if (IS.saved() && INCA_CITIES.indexOf(idOf(c)) >= 0) return '잉카 제국';
      return dOwnerAt.apply(this, arguments);
    };
    D.changesIn = function () {
      var out = dChanges.apply(this, arguments);
      if (!IS.fate()) return out;
      return out.filter(function (x) { return INCA_CITIES.indexOf(x.c.id) < 0; });
    };
    D.leader = function (n, y) {
      if (IS.saved() && (n === '잉카 제국' || n === '신잉카국')) { var r = savedRuler(y); if (r) return r; }
      return dLeader.apply(this, arguments);
    };
  }
  // 존속한 잉카의 사파 잉카 (궁정 holders와 같은 이름)
  function savedReigns() {
    var b = peek(), emp = b && b.emp || 'atahualpa', at = b && b.endDay || 15321116;
    var rows = [[1480, 1493, 'topa', '투팍 잉카 유팡키'], [1493, 1527, 'huayna', '와이나 카팍']];
    if (emp === 'atahualpa') {
      var cr = Math.min(b && b.fateDay || at, 15321116);
      rows.push([1527, cr, 'huascar', '와스카르'], [cr, 1556, 'atahualpa', '아타우알파']);
    } else rows.push([1527, 1556, 'huascar', '와스카르']);
    rows.push([1556, 1574, 'manco', '망코 잉카 유팡키'], [1574, 1620, 'tupac1', '투팍 아마루 1세'], [1620, 1901, 'sapa', '사파 잉카']);
    return rows;
  }
  function stamp(n) { return n < 10000 ? n * 10000 + 101 : n < 1000000 ? n * 100 + 1 : n; }
  function dnum(date) { return date ? date.y * 10000 + (date.m || 1) * 100 + (date.d || 1) : 14800101; }
  function savedRuler(y) {
    var s = S(), date = y && typeof y === 'object' ? y : s && s.date && (y == null || y === s.date.y) ? s.date : { y: y || 1480, m: 6, d: 1 };
    var day = dnum(date), row = savedReigns().filter(function (r) { return stamp(r[0]) <= day && day < stamp(r[1]); })[0];
    if (!row) return null;
    return { name: row[3] === '사파 잉카' ? null : row[3], title: '사파 잉카', text: row[3] === '사파 잉카' ? '잉카 제국의 사파 잉카' : '사파 잉카 ' + row[3] };
  }
  var RP = G.RegionalPalaces;
  if (RP && RP.nationalLeader && !RP._incasun) {
    RP._incasun = true;
    var nl = RP.nationalLeader;
    RP.nationalLeader = function (nation, date) {
      if (IS.saved() && (nation === '잉카 제국' || nation === '신잉카국')) { var r = savedRuler(date || null); if (r && r.name) return { name: r.name, title: r.title, text: r.name }; }
      return nl.apply(this, arguments);
    };
  }
  // 잉카 궁정: 존속이면 쿠스코에 머물고 사파 잉카가 이어진다 (js/data/regionalpalaces.js가 만든 자리를 바꿔 끼운다 — 다른 저장을 불러오면 되돌린다)
  var court = G.REGIONAL_COURTS && G.REGIONAL_COURTS.in_inca, king = G.SPONSOR && G.SPONSOR.in_inca;
  var ORIG = court && king ? { loc: court.locations, reigns: court.reigns, holders: king.holders, adv: [] } : null;
  if (ORIG) for (var ai = 1; ai <= 8; ai++) { var asp = G.SPONSOR['in_inca_court' + ai]; if (asp) ORIG.adv.push([asp, asp.holders]); }
  var courtMode = 'hist';
  function syncCourt() {
    if (!ORIG || !G.CourtHistory || !G.CourtHistory.time) return;
    var b = peek(), mode = IS.saved() ? 'saved:' + (b.emp || '') + ':' + (b.fateDay || '') : 'hist';
    if (mode === courtMode) return;
    courtMode = mode;
    function gt(n) { n = stamp(n); return G.CourtHistory.time({ y: Math.floor(n / 10000), m: Math.floor(n / 100) % 100, d: n % 100 }); }
    if (mode === 'hist') {
      court.locations = ORIG.loc; court.reigns = ORIG.reigns; king.holders = ORIG.holders;
      ORIG.adv.forEach(function (a) { a[0].holders = a[1]; });
    } else {
      var rows = savedReigns();
      court.locations = [[1480, CUSCO, 'cusco']];
      court.reigns = rows.map(function (r) { return [r[0], r[1], r[2], r[3]]; });
      king.holders = rows.map(function (r) { return [gt(r[0]), gt(r[1]), r[3], 'regional/in_inca_' + r[2], 'x', 'm']; });
      ORIG.adv.forEach(function (a) { var o = a[1][0]; a[0].holders = [[gt(1480), gt(1901), o[2], o[3], o[4], o[5]]]; });
    }
    if (G.RULERS && G.RULERS.in_inca) G.RULERS.in_inca = king.holders;
  }
  IS.syncCourt = syncCourt;
  if (ORIG) {
    [king].concat(ORIG.adv.map(function (a) { return a[0]; })).forEach(function (sp) {
      ['city', 'place'].forEach(function (prop) {
        var dsc = Object.getOwnPropertyDescriptor(sp, prop); if (!dsc || !dsc.get) return;
        Object.defineProperty(sp, prop, { enumerable: true, configurable: true, get: function () { syncCourt(); return dsc.get.call(this); } });
      });
    });
  }
  var SP = G.Sponsor;
  if (SP && !SP._incasun) {
    SP._incasun = true;
    var spHolder = SP.holder, spIdx = SP.holderIndex;
    if (spIdx) SP.holderIndex = function (sp) { if (sp && sp.regionalCourt === 'in_inca') syncCourt(); return spIdx.apply(this, arguments); };
    SP.holder = function (sp) {
      if (sp && sp.regionalCourt === 'in_inca') syncCourt();
      var h = spHolder.apply(this, arguments);
      if (sp && sp.id === 'es_peru' && h) {
        if (IS.saved()) return null;   // 정복이 없었다 — 페루 총독도 없다
        if (IS.fallen() && /피사로/.test(h)) { var b = peek(); return b && /에스파냐|카스티야/.test(b.owner || '') ? '페루 총독' : null; }
      }
      return h;
    };
  }
  // 1533년 11월 「에스파냐가 쿠스코에 입성했다」 역사 소식 (js/data/people.js HISTORY)
  (G.HISTORY || []).forEach(function (h) {
    if (h.y !== 1533 || !h.city || h.city[0] !== CUSCO || h._incasun) return;
    var text = h.text, city = h.city, quiet = h.quiet, img = h.img;
    h._incasun = true;
    Object.defineProperty(h, 'img', { configurable: true, enumerable: true, get: function () { return IS.saved() ? 'legend-events/incasun_saved' : img; } });
    Object.defineProperty(h, 'historyType', { configurable: true, get: function () { return IS.fate() ? 'changed' : 'world'; } });
    Object.defineProperty(h, 'text', { configurable: true, enumerable: true, get: function () {
      if (IS.saved()) return '쿠스코에서는 올해도 사파 잉카가 태양의 축제를 연다. 카하마르카에서 물러난 바다 건너의 정복자는 다시 오지 않았다.';
      if (IS.fallen()) return '쿠스코는 이제 ' + ((peek() || {}).owner || '제독의 나라') + '의 도시다. 잉카의 마지막 술 장식은 바다를 건넜다.';
      return text;
    } });
    Object.defineProperty(h, 'city', { configurable: true, enumerable: true, get: function () { return IS.fate() ? null : city; } });
    Object.defineProperty(h, 'quiet', { configurable: true, enumerable: true, get: function () { return IS.fallen() ? true : quiet; } });
  });

  // ================================================================ 역사(incafall.js)와 맞물리기 · 도시에 들어설 때 · 할 일 판
  IS.pending = function () { var s = S(); if (!s) return false; return t1Open() || a2Open() || a3Open(); };
  IS.check = async function () {
    if (IS._busy) return false; IS._busy = true;
    try {
      if (t1Open()) await tumbes();
      else if (a2Open()) await cusco();
      else if (a3Open()) await a3Entry();
    } catch (e) { console.error(e); }
    IS._busy = false;
    return true;
  };
  var IF = G.IncaFall;
  if (IF && !IF._incasun) {
    IF._incasun = true;
    var ifPending = IF.pending, ifCheck = IF.check, ifDaily = IF.daily, ifHtml = IF.html;
    IF.pending = function () { return IS.pending() || (!IS.blocksHistory() && ifPending.apply(this, arguments)); };
    IF.check = async function () {
      if (IS.pending()) { var s = S(); IF.evDay = U.dayIndex(s.date); return IS.check(); }   // 같은 입항의 포카혼타스는 다음으로 (incafall.js와 같이)
      if (IS.blocksHistory()) return false;
      return ifCheck.apply(this, arguments);
    };
    IF.daily = function () { var mine = IS.daily(); return IS.blocksHistory() ? mine : ifDaily.apply(this, arguments).concat(mine); };
    IF.html = function () { return IS.html() + (IS.blocksHistory() ? '' : ifHtml.apply(this, arguments)); };
  } else if (G.World || G.W) {
    // incafall.js가 없으면 스스로 걸 곳이 없다 — 시험용 (index.html은 늘 incafall.js 다음에 읽는다)
  }
  IS.html = function () {
    var b = peek(); if (!b || b.end || !b.side || b.side === 'none') return '';
    var t = today(), li = [];
    if (!b.a2) li.push((b.side === 'prince' ? '아타우알파의 편 — ' : '와스카르의 편 — ') + '1532년 11월 15일까지 쿠스코로 (형제의 결전)');
    else if (a3Waiting()) li.push(t < K.a3From ? '1532년 수염 난 자들이 오면 툼베스·찬찬·카하마르카로 (11월 16일까지)' : '피사로의 원정대 — 11월 16일까지 카하마르카(또는 툼베스·찬찬)로');
    if (!li.length) return '';
    return '<div class="sep"></div><h4 style="margin:0 0 8px">태양의 술 장식 — 잉카의 운명</h4><ul>' + li.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul>';
  };
  // 거리의 소문 (js/data/eventrumors.js) — 옛 「잉카」 소문은 이 줄이 역사를 막는 동안 조용히
  if (G.EVENT_RUMORS && !G.EVENT_RUMORS.some(function (r) { return r.id === 'incasun'; })) {
    G.EVENT_RUMORS.forEach(function (r) {
      if (r.id !== 'inca' || typeof r.text !== 'function' || r._incasun) return;
      var tx = r.text; r._incasun = true; r.text = function (s) { return IS.blocksHistory() ? [] : tx.apply(this, arguments); };
    });
    G.EVENT_RUMORS.push({ id: 'incasun', near: [[-79.5, 9.0], [-77.0, -12.0], [-80.46, -3.56]], r: 14, d: [15270101, 15321116], text: function (s) {
      var b = s.incaSun || {}, t = s.date.y * 10000 + s.date.m * 100 + s.date.d, out = [];
      if (b.end) return out;
      if (!b.side && t <= K.t1To && !(s.incaFall && s.incaFall.side === 'partner')) out.push({ y: '남쪽 산속 나라 바닷가 마을에서는 바다에서 온 사람을 보면 북부터 친대요. 그 북을 이기는 사람에게 누가 말을 건다나요.',
        o: '남쪽 산속 나라 바닷가 마을에서는 바다에서 온 사람을 보면 북부터 친다더군. 그 북을 이기는 사람에게 누가 말을 건다나.' });
      if ((b.side === 'prince' || b.side === 'emperor') && !b.a2) out.push({ y: '남쪽 산속 나라의 형제가 서울 앞 들판에서 맞붙는대요.', o: '남쪽 산속 나라의 형제가 서울 앞 들판에서 맞붙는다더군.' });
      if (b.fate === 'ally' && !b.a3) out.push({ y: '파나마에서 늙은 군인이 남쪽으로 떠날 배를 모은대요. 산속 나라의 왕이 바다 사람 하나를 기다린다나요.', o: '파나마에서 늙은 군인이 남쪽으로 떠날 배를 모은다더군. 산속 나라의 왕이 바다 사람 하나를 기다린다나.' });
      return out;
    } });
  }
  // 할 일 판: incafall.js가 G.Court.taskHtml에 IF.html을 이미 붙였다 — 위에서 IF.html에 이 줄을 얹었으니 따로 붙이지 않는다
  if (!(IF && IF._incasun) && G.Court && G.Court.taskHtml && !G.Court._incasunHtml) { G.Court._incasunHtml = true; var th = G.Court.taskHtml; G.Court.taskHtml = function () { return th.apply(this, arguments) + IS.html(); }; }
  IS._t = { tumbes: tumbes, cusco: cusco, cajamarca: cajamarca, a3Entry: a3Entry, t1Open: t1Open, a2Open: a2Open, a3Open: a3Open, savedReigns: savedReigns, st: st };
})(window.G = window.G || {});
