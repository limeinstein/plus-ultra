/* 츠빙글리의 종교 개혁 — 소시지와 우유 수프 (G.Zwingli) 2026-12-10 사용자 요청
   베른(도시 55)에 들를 때마다 취리히의 개혁가 울리히 츠빙글리를 돕는다. 취리히는 지도에 없어서 「베른에서 이틀 길」로 이야기 속에서 오간다.
   (사람·조정값·기념품: js/data/zwingli.js)
   ■ 흐름 (베른, 1519~1531.10.10)
     만남: 베른 대성당 설교자 베르히톨트 할러가 취리히에서 온 츠빙글리를 소개한다 (마리냐노의 군목, 「성서만」).
     그 뒤 들를 때마다 「개혁 수첩」 — 그때 열린 일만 보인다. 순서는 날짜를 따른다.
       ① 사순절의 소시지 (~1522.3.8) 쇠고기 beef: 프로샤우어의 인쇄공들에게 — 츠빙글리는 먹지 않는다
       ② 베른 시청의 논쟁 (1522.3.9~1528.1.26) 린네르 linen(인쇄할 종이) → 콘스탄츠 총대리 요한 파버와 세 물음.
          wrongMax번 틀리면 그날은 끝(다음에 다시)
       ③ 카펠의 우유 수프 (1529.1.1~6.25) 유제품 dairy + 밀 wheat: 두 편 병사가 한 솥을 떠먹고 싸움이 멎는다 — 기념품 「카펠의 수프 그릇」
       ④ 식량 봉쇄 (1531.5.15~10.10) 밀 grain: 굶는 다섯 주 산골에 몰래 밀을 나른다
       ⑤ 카펠 전투 (1531.5.15~10.10): 다섯 주 연합군 foes명과 육상전. 이기든 지든 츠빙글리는 돌아오지 못한다(역사).
          이기면 그의 마지막 말을 듣고 기념품 「취리히 성서 (프로샤우어 판)」
     소식 (만난 사람만): 흑사병(1519) · 소시지(1522) · 67개조(1523) · 혼례(1524) · 흰 벽의 교회(1524) · 다시 받는 세례(1525) ·
           나무 잔의 성찬(1525) · 리마트 강(1527) · 베른 논쟁(1528) · 카펠의 평화(1529) · 마르부르크 회담(1529) ·
           식량 봉쇄(1531) · 취리히 성서(1531) · [전투에 가지 않았으면] 카펠 전투(1531.10.11) · 불링거(1531.12)
   ■ 장면 그림 (없으면 건너뜀): images/legend-events/zw_*.webp
   ■ 저장: s.zwingli = { met, sausage, paper, debate, wrong, wrongDay, soup, grain, kappel: 'win'|'lose', seen: {}, told: {} } */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var ZW = G.Zwingli = {};
  function K() { return G.BALANCE.zwingli; }
  function S() { return G.Game && G.Game.state; }
  function today() { return U.dateNum(S().date); }
  function dayNo() { return U.dayIndex(S().date); }
  var NEWS = ['plague', 'sausage', 'theses', 'wed', 'images', 'baptism', 'supper', 'manz', 'bern', 'peace', 'marburg', 'blockade', 'bible', 'kappel', 'bullinger'];
  var NEWS_AT = { plague: 15190901, sausage: 15220309, theses: 15230129, wed: 15240402, images: 15240620, baptism: 15250121, supper: 15250413, manz: 15270105,
    bern: 15280207, peace: 15290626, marburg: 15291004, blockade: 15310515, bible: 15310801, kappel: 15311011, bullinger: 15311209 };
  function st() {
    var s = S(); if (!s) return null;
    if (!s.zwingli) { s.zwingli = { told: {}, seen: {} }; NEWS.forEach(function (k) { if (U.dateNum(s.date) > NEWS_AT[k]) s.zwingli.told[k] = 1; }); }
    var b = s.zwingli; b.told = b.told || {}; b.seen = b.seen || {};
    return b;
  }
  ZW.state = st;
  function cityNow() { var s = S(); return s && s.loc && s.loc.mode === 'city' ? s.loc.city : null; }
  function H(id) { return G.Hist ? G.Hist.speaker('zw_' + id) : { name: id, lang: 3 }; }
  function me() { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
  function who(k) { return k === 'P' ? me() : k ? H(k) : {}; }
  async function play(lines) { for (var i = 0; i < lines.length; i++) { var l = lines[i]; if (!l || !l[1]) continue; await UI.say(l[1], who(l[0])); } }
  async function withPic(key, title, fn) {
    if (G.Hist && G.Hist.withScene) return G.Hist.withScene(key, title, fn);
    return fn();
  }
  function refresh() { if (G.Game && G.Game.refreshHud) G.Game.refreshHud(); }
  function fame(n) { return G.Fame ? G.Fame.add('so', n) : 0; }
  function trust(n) { if (n && G.Sponsor && G.SPONSOR && G.SPONSOR.ch_zwingli) G.Sponsor.addTrust(G.Sponsor.rel('ch_zwingli'), n); }
  function log(t) { G.State.log(t); }
  function q(id) { var c = S().fleet.cargo || {}; return c[id] ? c[id].q || 0 : 0; }
  function take(id, n) { var c = S().fleet.cargo; if (!c || !c[id]) return 0; var t = Math.min(n, c[id].q); c[id].q -= t; if (c[id].q <= 0) delete c[id]; return t; }
  function gname(id) { return G.GOOD && G.GOOD[id] ? G.GOOD[id].name : id; }

  // ================================================================ 일거리 — 열린 때 · 준비됐는가
  function inWin(t, a, z) { return t >= a && t <= z; }
  function open() {
    var b = st(), t = today(), k = K(), out = [];
    if (!b || !b.met || b.kappel || t > k.to) return out;
    if (!b.sausage && t <= k.sausageTo) out.push('sausage');
    if (!b.debate && inWin(t, k.debateFrom, k.debateTo)) out.push('debate');
    if (!b.soup && inWin(t, k.soupFrom, k.soupTo)) out.push('soup');
    if (!b.grain && inWin(t, k.warFrom, k.to)) out.push('grain');
    if (inWin(t, k.warFrom, k.to)) out.push('kappel');
    return out;
  }
  ZW.open = open;
  function ready(task) {
    var b = st(), k = K();
    if (task === 'sausage') return q('beef') >= k.beef;
    if (task === 'debate') return b.wrongDay === dayNo() ? false : !!b.paper || q('linen') >= k.linen;
    if (task === 'soup') return q('dairy') >= k.dairy && q('wheat') >= k.wheat;
    if (task === 'grain') return q('wheat') >= k.grain;
    if (task === 'kappel') return true;
    return false;
  }
  function meetOpen() { var b = st(), t = today(); return !!(b && !b.met && cityNow() === K().city && t >= K().from && t <= K().to); }
  /** 수첩을 펼칠 까닭: 처음 열린 일이 있거나, 짐이 갖춰진 일이 있다 */
  function bookOpen() { var b = st(); if (!b || !b.met || cityNow() !== K().city) return false; return open().some(function (k) { return !b.seen[k] || ready(k); }); }

  // ================================================================ 만남
  async function meet() {
    var b = st(), t = today(); b.met = t;
    NEWS.forEach(function (k) { if (t > NEWS_AT[k]) b.told[k] = 1; });   // 만나기 전의 소식은 몰아서 알리지 않는다
    await withPic('zw_meet', '베른의 손님', function () { return play([
      [null, '베른. 아레 강이 굽이도는 사암 언덕 위의 도시. 짓다 만 대성당 옆 설교자 숙소에서 마른 설교자 하나가 제독을 맞는다.'],
      ['haller', '베르히톨트 할러입니다, 이 대성당에서 설교를 하지요. 바다를 건너오셨다고요? 마침 취리히에서 손님이 와 계십니다. 요즘 이 도시 사람들 모두 그분 이야기를 해요.'],
      ['zwingli', '울리히 츠빙글리요. 취리히 그로스뮌스터의 민중 사제지. (굵은 손으로 악수를 청하며) 글라루스 산골에서 양을 치며 자랐소. 바다는 책에서만 보았구려.'],
      ['zwingli', '젊어서 군목으로 마리냐노 싸움터에 따라간 적이 있소. 스위스 젊은이 수천이 남의 나라 왕의 돈을 받고 남의 땅에서 죽었지. 그날 알았소 — 돈에 팔린 피는 하느님의 뜻이 아니라는 것을.'],
      ['zwingli', '그래서 나는 설교단에 성서만 펼치오. 교황의 법도, 주교의 규칙도 아니고. 성서에 없는 짐이라면 사람 어깨에서 내려 주어야 하오.'],
      ['haller', '(목소리를 낮추며) 위험한 말씀이지요. 콘스탄츠 주교가 벌써 사람을 보내 살피고 있어요. 그래도 베른에도 귀를 여는 이가 많습니다.'],
      ['zwingli', '선장, 짐을 나르는 일에 밝은 분이구려. 말씀을 퍼뜨리는 것도 결국 짐이오 — 종이, 먹을거리, 그리고 사람. 베른에 들를 때마다 나를 좀 도와주시겠소? 취리히는 여기서 이틀 길이오.']
    ]); });
    log('베른에서 설교자 베르히톨트 할러의 소개로 취리히의 개혁가 울리히 츠빙글리를 만났다. 베른에 들를 때마다 그를 돕기로 했다.');
    UI.toast('개혁 수첩 — 베른에 들를 때마다 그때 열린 일을 도울 수 있다', 'scroll', 5600);
    await book();
  }

  // ================================================================ 개혁 수첩
  function label(task) {
    var b = st(), k = K();
    if (task === 'sausage') return { label: '① 사순절의 소시지 — 취리히 인쇄공들에게 쇠고기를 (쇠고기 ' + k.beef + ' · 지금 ' + q('beef') + ')', icon: 'mug' };
    if (task === 'debate') return b.paper
      ? { label: '② 베른 시청의 논쟁 — 콘스탄츠 총대리와 맞선다' + (b.wrongDay === dayNo() ? ' (오늘은 그만 — 다음에 다시)' : ''), icon: 'book' }
      : { label: '② 논쟁의 종이 — 프로샤우어에게 린네르를 (린네르 ' + k.linen + ' · 지금 ' + q('linen') + ') → 베른 시청의 논쟁', icon: 'book' };
    if (task === 'soup') return { label: '③ 카펠의 우유 수프 — 두 군대 사이에 솥을 건다 (유제품 ' + k.dairy + ' · 지금 ' + q('dairy') + ' / 밀 ' + k.wheat + ' · 지금 ' + q('wheat') + ')', icon: 'handshake' };
    if (task === 'grain') return { label: '④ 봉쇄된 산골에 몰래 밀을 나른다 (밀 ' + k.grain + ' · 지금 ' + q('wheat') + ')', icon: 'heart' };
    if (task === 'kappel') return { label: '⑤ 카펠로 간다 — 츠빙글리와 취리히 군을 따라 (육상전 · 다섯 주 연합군 ' + k.foes + ')', icon: 'sword' };
    return { label: task };
  }
  async function book() {
    var b = st();
    for (var guard = 0; guard < 8; guard++) {
      var list = open(); if (!list.length) return;
      list.forEach(function (k) { b.seen[k] = 1; });
      var opts = list.map(function (k) { var l = label(k); return { label: l.label, value: k, icon: l.icon, dis: !ready(k) }; });
      opts.push({ label: '오늘은 여기까지', value: 'later' });
      var v = await UI.ask('개혁 수첩 — 츠빙글리를 돕는다 (' + S().date.y + '년)', opts, me());
      if (v === 'sausage') await sausage();
      else if (v === 'debate') { if (!b.paper) await paper(); if (b.paper && b.wrongDay !== dayNo()) await debate(); }
      else if (v === 'soup') await soup();
      else if (v === 'grain') await grain();
      else if (v === 'kappel') { await kappel(); return; }
      else return;
    }
  }

  // ================================================================ ① 사순절의 소시지
  async function sausage() {
    var b = st(), k = K(); take('beef', k.beef); b.sausage = today();
    await withPic('zw_sausage', '사순절의 소시지', function () { return play([
      [null, '이틀 길 끝의 취리히, 리마트 강가의 인쇄소. 압착기 넷이 쉬지 않고 삐걱거리고, 잉크 냄새가 골목까지 번진다.'],
      ['froschauer', '크리스토프 프로샤우어요! 프랑크푸르트 장에 낼 바울 서신을 찍느라 일꾼들이 밤낮없이 판을 돌리고 있소. 그런데 곧 사순절이오 — 마흔 날 동안 죽과 말린 생선만 먹고 저 무거운 압착기를 돌리라니, 팔이 떨어지겠소.'],
      ['zwingli', '금식은 사람이 만든 규칙이오. 성서 어디에도 사순절에 고기를 먹지 말라는 말은 없소. 입으로 들어가는 것이 사람을 더럽히는 게 아니라고, 주님께서 이미 말씀하셨지.'],
      [null, '제독이 쇠고기 ' + k.beef + '통을 부린다. 인쇄소 부엌에서 일꾼들이 고기를 다지고 창자에 채워 굴뚝 연기에 매단다. 굵은 훈제 소시지 두 줄.'],
      ['froschauer', '사순절 첫 주일에 이걸 썰겠소. 일꾼들이 먹고 힘을 내야 성서가 찍혀 나오지! (소시지를 툭 치며) 콘스탄츠 주교님은 모르시는 게 좋겠고.'],
      ['zwingli', '나는 먹지 않겠소. 내가 먹으면 사람들은 「츠빙글리가 시켜서 먹었다」 할 테니. 대신 이 일로 누가 붙잡혀 가면 설교단에서 변호하겠소 — 음식은 사람이 고를 수 있다고.']
    ]); });
    var so = fame(k.fame.sausage); trust(k.trust.sausage);
    log('취리히의 인쇄업자 프로샤우어에게 쇠고기 ' + k.beef + '통을 건넸다. 사순절 첫 주일에 인쇄공들이 먹을 훈제 소시지가 되었다. (사교 명성 +' + so + ')');
    UI.toast('사순절의 소시지 — 츠빙글리는 먹지 않고 지켜보기로 했다', 'mug', 4800);
    refresh();
  }

  // ================================================================ ② 논쟁의 종이 · 베른 시청의 논쟁
  async function paper() {
    var b = st(), k = K(); if (q('linen') < k.linen) return;
    take('linen', k.linen); b.paper = today();
    await play([
      ['froschauer', '린네르 ' + k.linen + '통! 이걸 넝마로 찧어 물에 풀면 좋은 종이가 나오오. 츠빙글리 선생의 논제를 찍어 베른 의원들 손에 하나씩 쥐여 줍시다. 말은 귀를 지나가지만 종이는 탁자 위에 남지.'],
      ['zwingli', '종이가 생겼으니 이제 말할 차례요. 베른 시청에서 콘스탄츠 주교가 보낸 이와 맞서기로 했소. 선장, 곁에 서 주시오.']
    ]);
    log('프로샤우어에게 린네르 ' + k.linen + '통을 건넸다. 츠빙글리의 논제를 찍을 종이가 되었다.');
  }
  var QS = [
    { q: '파버: 「천 년을 지켜 온 교회의 관습을 설교자 하나가 뒤집겠다는 거요? 그대는 무엇으로 옳고 그름을 가리겠소?」', a: 'bible',
      opts: [['bible', '성서로 — 성서에 비추어 맞지 않으면 관습이라도 내려놓는다'], ['council', '공의회의 결정으로'], ['bishop', '주교의 판단으로'], ['vote', '의원들의 머릿수로']],
      ok: '성서요. 공의회도 서로 엇갈린 적이 많았고, 주교도 사람이오. 하느님의 말씀만은 엇갈리지 않소. 성서에 있는 것을 보이면 나는 물러서겠소 — 파버 총대리께서도 그리하시겠소?',
      no: { council: '공의회끼리도 서로 다른 말을 했소. 어느 공의회를 따르겠소? 그 공의회는 무엇을 보고 정했겠소?', bishop: '주교도 사람이오. 사람의 판단 위에 무엇이 있어야 하겠소?', vote: '의원들은 이 논쟁을 듣고 정할 사람들이오. 그들이 무엇을 보고 정하게 해야겠소?' } },
    { q: '파버: 「지난 사순절, 취리히 인쇄소에서 고기를 먹은 자들은 교회의 금식을 깬 죄인이 아니오?」', a: 'food',
      opts: [['food', '입으로 들어가는 음식이 사람을 더럽히지 않는다 — 금식은 자유로 지키는 것'], ['punish', '죄인이니 벌을 받아야 한다'], ['small', '작은 죄이니 눈감아 주자'], ['pay', '돈을 내고 면제를 받았으면 괜찮다']],
      ok: '그렇소. 금식하고 싶은 이는 기쁘게 금식하면 되오. 다만 그것을 법으로 묶어 벌을 주면 사람의 규칙이 하느님의 말씀 위에 서게 되오.',
      no: { punish: '무슨 법으로 벌하겠소? 그 법이 성서에 있소?', small: '작은 죄라고 하면 여전히 죄라는 말이 되오. 성서는 음식을 두고 무어라 했소?', pay: '돈을 내면 괜찮다니 — 그러면 금식은 하느님의 일이 아니라 돈궤의 일이 되오.' } },
    { q: '파버: 「스위스 산골은 프랑스 왕과 교황이 주는 연금으로 먹고사오. 그대는 왜 용병을 막는가?」', a: 'blood',
      opts: [['blood', '돈에 팔려 남의 싸움에 피를 흘리게 하는 연금이 나라를 썩히고 과부를 만든다'], ['lose', '스위스 용병이 요즘 자꾸 지니까'], ['pope', '교황에게만 보내야 하니까'], ['wage', '삯이 너무 적으니까']],
      ok: '마리냐노에서 나는 보았소. 연금을 받은 우두머리들은 살지고, 산골 어머니들은 아들을 잃었소. 남의 왕을 위해 흘린 피로 사는 나라는 하느님 앞에 설 수 없소.',
      no: { lose: '이겼다면 괜찮았겠소? 이기든 지든 누가 그 피를 흘리오?', pope: '교황의 돈도 돈이오. 누구에게 팔든 피는 피요.', wage: '삯을 더 받으면 피가 깨끗해지오? 문제는 값이 아니라 팔린다는 것이오.' } }
  ];
  async function debate() {
    var b = st(), k = K(); b.wrong = 0;
    await withPic('zw_debate', '베른 시청의 논쟁', function () { return play([
      [null, '베른 시청 큰방. 의원 이백 명이 긴 의자를 메우고, 창가에는 시민들이 까치발을 선다. 의원들 손에는 갓 찍은 논제 종이가 한 장씩 들려 있다.'],
      ['faber', '요한 파버, 콘스탄츠 주교님의 총대리요. (두꺼운 책을 탁자에 내려놓으며) 취리히의 사제께서 교회를 고쳐 쓰겠다니, 어디 들어 봅시다.'],
      ['zwingli', '(제독에게 낮게) 선장, 저 사람은 말이 빠르오. 내가 숨 고를 때 당신이 먼저 답을 고르시오. 틀리면 내가 바로잡겠소.']
    ]); });
    for (var i = 0; i < QS.length; i++) {
      var Q = QS[i], solved = false;
      while (!solved) {
        var v = await UI.ask(Q.q, Q.opts.map(function (o) { return { label: o[1], value: o[0] }; }), me());
        if (v === Q.a) { solved = true; await play([['zwingli', Q.ok]]); }
        else {
          b.wrong++;
          await play([['zwingli', Q.no[v] || '다시 생각해 보시오.']]);
          if (b.wrong >= k.wrongMax) {
            b.wrongDay = dayNo();
            await play([['faber', '(웃으며) 취리히 사제의 곁에 선 뱃사람도 갈피를 못 잡는구려.'], ['haller', '오늘은 의원들의 귀가 닫혔어요. 다음에 들르시면 다시 자리를 마련하겠습니다.']]);
            log('베른 시청에서 츠빙글리와 함께 콘스탄츠 총대리 파버와 맞섰지만 말이 엇갈렸다. 다음에 다시 하기로 했다.');
            UI.toast('논쟁이 엇갈렸다 — 베른에 다시 들르면 다시 맞설 수 있다', 'book', 4800);
            return;
          }
        }
      }
    }
    b.debate = today();
    await play([
      [null, '파버가 책을 덮는다. 「성서로 가리자면 나도 할 말이 있소만… 오늘은 여기까지.」 그가 자리를 뜨자 의원석이 웅성거린다.'],
      ['haller', '(눈시울을 붉히며) 이 시청에서 성서가 이렇게 크게 읽힌 날은 처음입니다. 베른이 움직일 거예요. 오늘이 아니어도 머지않아.'],
      ['zwingli', '선장, 고맙소. 종이는 당신 배가 날랐고 답은 당신 입이 골랐구려. 이 일은 취리히 한 곳의 일이 아니오.']
    ]);
    var so = fame(k.fame.debate); trust(k.trust.debate);
    log('베른 시청에서 츠빙글리와 함께 콘스탄츠 총대리 요한 파버와 맞섰다. 「성서로 가린다」는 말에 의원들이 귀를 기울였다. (사교 명성 +' + so + ')');
    UI.toast('베른 시청의 논쟁 — 파버가 물러났다', 'book', 5000);
    refresh();
  }

  // ================================================================ ③ 카펠의 우유 수프
  async function soup() {
    var b = st(), k = K(); take('dairy', k.dairy); take('wheat', k.wheat); b.soup = today();
    await withPic('zw_soup', '카펠의 우유 수프', function () { return play([
      ['manuel', '니클라우스 마누엘이오, 베른 의회에서 나왔소. 그림도 그리고 연극도 쓰지. 젊어서는 용병이었고. …취리히 군과 다섯 주 군이 카펠 들판에서 마주 섰소. 츠빙글리 선생은 지금 치자 하고, 베른은 형제끼리 피를 보고 싶지 않소.'],
      ['manuel', '선장, 들어 보시오. 우리 쪽은 빵이 넉넉한데 건너편 다섯 주 병사들은 우유밖에 없다더군. 배고픈 군대는 싸우고 싶어 하오. 배부른 군대는… 글쎄, 낮잠을 자고 싶어 하지.'],
      [null, '제독의 수레가 경계에 닿는다. 유제품 ' + k.dairy + '통과 밀 ' + k.wheat + '통. 들판 한가운데, 두 편 사이 경계선 위에 커다란 솥이 걸린다. 건너편에서 다섯 주 병사들이 우유 통을 지고 조심조심 다가온다.'],
      ['jost', '(나무 숟가락을 들고) 추크의 요스트요. 경계선이 솥 한가운데로 지나가오. 자기 쪽 것만 떠먹으시오! …어이, 거기 취리히 양반, 당신 빵 조각이 우리 쪽으로 넘어왔소.'],
      [null, '두 편 병사가 한꺼번에 웃음을 터뜨린다. 한 솥을 떠먹는 사람들은 서로를 찌르지 못한다. 그날 저녁 카펠 들판에서는 창 대신 숟가락이 부딪쳤다.'],
      ['zwingli', '(굳은 얼굴로 솥을 바라보며) 이 평화는 싸움을 미룰 뿐이오. 저들은 오스트리아와 손을 잡았소. 언젠가 이 평화를 후회할 날이 올 거요.'],
      ['zwingli', '…그래도 선장, 저 웃음소리는 내가 설교단에서 끝내 만들지 못한 것이오. 오늘만은 당신이 옳았구려.']
    ]); });
    var so = fame(k.fame.soup); trust(k.trust.soup);
    var got = R.addItem ? R.addItem('kappel_bowl') : false;
    log('카펠 들판에서 취리히·베른 군과 다섯 주 군 사이에 우유 수프 솥을 걸었다. 두 편이 한 솥을 떠먹고 싸움이 멎었다. (사교 명성 +' + so + ')');
    UI.toast(got !== false ? '카펠의 우유 수프 — 기념품 「카펠의 수프 그릇」' : '카펠의 우유 수프 — 소지품이 가득 차 그릇은 받지 못했다', 'handshake', 5600);
    refresh();
  }

  // ================================================================ ④ 식량 봉쇄 — 산골에 밀을
  async function grain() {
    var b = st(), k = K(); take('wheat', k.grain); b.grain = today();
    await withPic('zw_grain', '봉쇄된 산골', function () { return play([
      ['haller', '취리히와 베른이 다섯 주에 곡식과 소금을 팔지 않기로 했어요. 싸우지 않고 굶겨서 굴복시키자는 거지요. 베른 의회의 생각이었어요.'],
      ['zwingli', '나는 이 봉쇄가 마음에 들지 않소. 굶주린 사람은 무릎을 꿇지 않소 — 이를 갑니다. 차라리 칼을 맞대는 것이 정직하오. 그러나 의회가 정한 일이오.'],
      [null, '밤. 제독의 짐말들이 밀 ' + k.grain + '통을 지고 추크로 넘어가는 산길을 오른다. 국경 마을 어귀에서 낯익은 얼굴이 횃불을 든다.'],
      ['jost', '선장, 당신이오? 카펠의 그 솥…! (자루를 받아 들며) 마을에 빵 냄새가 사라진 지 석 달이오. 아이들이 풀죽을 먹고 있었소.'],
      ['jost', '이 일은 잊지 않겠소. 싸움터에서 만나더라도, 당신 얼굴은 기억하겠소.']
    ]); });
    var so = fame(k.fame.grain);
    log('식량 봉쇄로 굶주리는 다섯 주 산골 마을에 밤길로 밀 ' + k.grain + '통을 날랐다. (사교 명성 +' + so + ')');
    UI.toast('봉쇄된 산골에 밀을 날랐다', 'heart', 4600);
    refresh();
  }

  // ================================================================ ⑤ 카펠 전투
  async function fight(name, n, o) {
    var s = S(), L = G.Scenes && G.Scenes.land; if (!L || !L.landBattle) return 'win';
    var keep = s.loc.party; s.loc.party = Math.max(1, s.fleet.crew);
    try { return await L.landBattle(name, n, false, o || {}); }
    finally { if (keep != null) s.loc.party = keep; else delete s.loc.party; }
  }
  async function kappel() {
    var b = st(), k = K();
    await withPic('zw_kappel', '카펠로', function () { return play([
      [null, '1531년 가을. 다섯 주가 칼을 뽑았다. 칠천이 넘는 군대가 카펠로 내려온다는 소식에 취리히는 허둥지둥 사람을 모은다. 츠빙글리는 군목으로 취리히의 깃발 곁에 선다.'],
      ['anna', '안나 라인하르트예요, 이이의 아내지요. (츠빙글리의 투구 끈을 매어 주며) 오늘 남편과 아들 게롤트, 그리고 제 오라비가 같은 길로 나가요. 선장, 부탁드려요. 한 사람이라도 돌려보내 주세요.'],
      ['zwingli', '안나, 울지 마오. 하느님의 일은 몸이 쓰러져도 서 있소. (제독에게) 선장, 우리는 겨우 이천이오. 알비스 고개를 넘으면 해가 질 거요. 뒤를 맡아 주겠소?']
    ]); });
    var r = await fight('다섯 주 연합군', k.foes, { kind: 'garrison', leader: '다섯 주의 대장', winText: '카펠 언덕의 한쪽 날개를 지켜 냈다.' });
    if (r === 'win') {
      b.kappel = 'win';
      await withPic('zw_pear', '배나무 아래', function () { return play([
        [null, '제독의 사람들은 한쪽 날개를 지켜 냈다. 그러나 해 질 녘, 취리히 군의 다른 쪽이 무너졌다. 무리 사이를 헤집고 나아간 제독은 언덕 아래 배나무 곁에서 쓰러진 츠빙글리를 찾는다.'],
        ['zwingli', '(가쁜 숨으로) 선장… 왔구려. 게롤트는… 아니, 묻지 않겠소. (하늘을 보며) 저들은 몸은 죽일 수 있어도… 영혼은 죽이지 못하오.'],
        ['zwingli', '안나에게… 그리고 프로샤우어에게 전해 주시오. 성서를 계속 찍으라고. 사람 손에 쥐여 주라고. 그거면 되오.'],
        [null, '다섯 주 병사들이 횃불을 들고 들판을 뒤진다. 제독은 남은 사람들을 이끌고 물러날 수밖에 없었다. 츠빙글리는 그날 밤을 넘기지 못했다.'],
        ['bullinger', '(며칠 뒤 취리히에서) 하인리히 불링거입니다. 선생님의 마지막 말을 들으셨다고요. …프로샤우어 씨가 이것을 전해 드리랍니다. 올해 마침내 다 찍어 낸 취리히 성서예요. 선생님이 당신께 드리고 싶어 하셨을 겁니다.'],
        ['anna', '(검은 옷을 입고) 돌아온 사람은 없지만, 돌아온 말은 있네요. 고마워요, 선장.']
      ]); });
      var so = fame(k.fame.kappel); trust(k.trust.kappel);
      var got = R.addItem ? R.addItem('zurich_bible') : false;
      log('카펠 전투(1531)에서 다섯 주 연합군과 싸워 한쪽 날개를 지켰지만 츠빙글리는 쓰러졌다. 배나무 아래에서 그의 마지막 말을 들었다. (사교 명성 +' + so + ')');
      UI.toast(got !== false ? '카펠 전투 — 기념품 「취리히 성서 (프로샤우어 판)」' : '카펠 전투 — 소지품이 가득 차 성서는 받지 못했다', 'book', 6000);
    } else {
      b.kappel = 'lose';
      await play([
        [null, '다섯 주의 미늘창이 비탈을 쓸어내린다. 제독의 사람들도 밀려 알비스 고개 너머로 물러난다. 어둠 속에서 누군가 외친다. 「츠빙글리가 쓰러졌다!」'],
        ['anna', '(취리히 성문에서, 돌아오는 이들의 얼굴을 하나하나 살피며) …아무도, 아무도 없네요.']
      ]);
      log('카펠 전투(1531)에서 다섯 주 연합군에 밀려 물러났다. 츠빙글리는 돌아오지 못했다.');
      UI.toast('카펠 전투 — 물러났다. 츠빙글리는 돌아오지 못했다', 'sword', 5600);
    }
    refresh();
  }

  // ================================================================ 소식 (만난 사람만)
  ZW.daily = function () {
    var b = st(), out = []; if (!b || !b.met) return out;
    var t = today(), told = b.told, s = S();
    function news(key, ok, icon, text) { if (!told[key] && t >= NEWS_AT[key] && ok) { told[key] = 1; out.push({ icon: icon, history: true, text: text }); } }
    news('plague', true, 'scroll', '【취리히의 흑사병】 취리히에 흑사병이 돌아 넷 가운데 하나가 죽었다. 앓는 이들 곁을 지키던 츠빙글리도 쓰러졌다가 겨우 일어났다. 그는 앓던 동안의 기도를 노래로 지었다. 「주여, 뜻대로 하소서. 나는 당신의 그릇이니.」');
    news('sausage', true, 'mug', '【사순절의 소시지】 사순절 첫 주일, 취리히 인쇄업자 프로샤우어의 집에서 일꾼들이 훈제 소시지를 썰어 나눠 먹었다. 그 자리에 있던 츠빙글리는 먹지 않았지만, 두 주 뒤 「음식을 고를 자유」를 설교했다.' + (b.sausage ? ' 그 소시지는 바다에서 온 선장의 쇠고기로 만든 것이었다.' : ''));
    news('theses', true, 'book', '【67개조】 취리히 시청에서 첫 공개 논쟁이 열렸다. 츠빙글리는 67개조를 내걸고 콘스탄츠 주교의 총대리 요한 파버와 맞섰다. 시 의회는 「츠빙글리는 성서대로 설교를 이어 가라」고 정했다.');
    news('wed', true, 'heart', '【츠빙글리의 혼례】 츠빙글리가 미망인 안나 라인하르트와 그로스뮌스터에서 드러내 놓고 혼인했다. 사제가 아내를 맞았다는 소식에 콘스탄츠 주교청이 들끓는다.');
    news('images', true, 'church', '【흰 벽의 교회】 취리히 시 의회의 명으로 교회마다 성상과 그림이 치워지고 벽이 하얗게 칠해졌다. 츠빙글리는 「사람은 그림이 아니라 말씀으로 배운다」고 했다.');
    news('baptism', true, 'scroll', '【다시 받는 세례】 츠빙글리의 젊은 제자였던 콘라트 그레벨이 어른에게 다시 세례를 주었다. 「아기 세례는 성서에 없다」는 것이다. 사람들은 이들을 「재세례파」라 부른다. 츠빙글리와 그들의 길이 갈라졌다.');
    news('supper', true, 'church', '【나무 잔의 성찬】 취리히에서 미사가 그치고, 처음으로 나무 잔과 나무 접시로 성찬을 나누었다. 빵과 포도주는 주님을 기억하는 표지라고 츠빙글리는 가르친다.');
    news('manz', true, 'scroll', '【리마트 강】 취리히 시 의회가 재세례파 펠릭스 만츠를 리마트 강에 빠뜨려 죽였다. 개혁을 함께 시작한 이들이 서로를 벌하기에 이르렀다.');
    news('bern', true, 'book', '【베른 논쟁】 베른에서 스무 날 가까이 공개 논쟁이 열렸다. 츠빙글리가 직접 와서 말했고, 베른은 개혁을 받아들였다.' + (b.debate ? ' 몇 해 전 시청에서 콘스탄츠 총대리를 물러서게 한 논쟁을 기억하는 의원이 많았다.' : ''));
    news('peace', true, 'handshake', b.soup
      ? '【카펠의 평화】 취리히와 다섯 주가 카펠에서 평화를 맺었다. 우유 수프 솥 이야기는 벌써 노래가 되어 스위스 산골을 돈다.'
      : '【카펠의 우유 수프】 카펠 들판에서 취리히 군과 다섯 주 군이 마주 섰다가 싸우지 않았다. 다섯 주 병사들이 우유를, 취리히 병사들이 빵을 내어 경계선 위의 솥에서 함께 떠먹었다고 한다. 곧 평화가 맺어졌다.');
    news('marburg', true, 'church', '【마르부르크 회담】 헤센의 방백이 루터와 츠빙글리를 마르부르크 성에 불러 앉혔다. 두 사람은 열다섯 가지 가운데 열넷에 뜻을 모았지만, 마지막 하나 — 성찬의 빵이 참으로 그리스도의 몸인가 — 에서 갈라섰다. 루터는 탁자에 분필로 「이것은 내 몸이다」라고 써 놓고 물러서지 않았다.' + (s && s.reform && s.reform.solved ? ' 마그데부르크에서 루터와 술잔을 나눈 선장이라면, 두 사람이 마주 앉은 모습이 궁금했을 것이다.' : ''));
    news('blockade', true, 'coin', '【식량 봉쇄】 취리히와 베른이 다섯 주에 곡식과 소금을 팔지 않기로 했다. 산골 주들의 장터가 텅 비었다.');
    news('bible', true, 'book', '【취리히 성서】 취리히의 프로샤우어가 그림을 넣은 독일어 성서를 다 찍어 냈다. 츠빙글리와 동료들이 함께 옮긴 것이다.');
    news('kappel', !b.kappel, 'sword', '【카펠 전투】 10월 11일, 다섯 주 연합군이 카펠에서 취리히 군을 무찔렀다. 군목으로 따라나선 츠빙글리가 쓰러졌다. 그의 의붓아들 게롤트와 처남도 돌아오지 못했다.');
    news('bullinger', true, 'church', '【불링거】 스물일곱 살의 하인리히 불링거가 츠빙글리의 뒤를 이어 그로스뮌스터의 설교자가 되었다. 취리히의 개혁은 멈추지 않았다.' + (b.kappel === 'win' ? ' 그는 배나무 아래의 마지막 말을 전한 선장의 이야기를 오래 기억했다.' : ''));
    return out;
  };

  // ================================================================ 도시에 들어설 때 · 수첩
  ZW.pending = function () { var s = S(); if (!s || cityNow() !== K().city) return false; return meetOpen() || bookOpen(); };
  ZW.check = async function () {
    if (ZW._busy) return false; ZW._busy = true;
    try {
      if (meetOpen()) await meet();
      else if (bookOpen()) {
        await play([['zwingli', st().kappel ? '' : today() >= K().warFrom ? '선장, 와 주었구려. 산골 쪽 하늘이 어둡소.' : '왔구려, 선장! 이번엔 무엇을 싣고 왔소?']]);
        await book();
      }
    } catch (e) { console.error(e); }
    ZW._busy = false;
    return true;
  };
  ZW.html = function () {
    var list = open(); if (!list.length) return '';
    return '<div class="sep"></div><h4 style="margin:0 0 8px">개혁 수첩 — 츠빙글리 (베른)</h4><ul>' + list.map(function (k) { return '<li>' + U.esc((ready(k) ? '· ' : '… ') + label(k).label) + '</li>'; }).join('') + '</ul>';
  };
  if (G.Court && G.Court.taskHtml && !G.Court._zwHtml) { G.Court._zwHtml = true; var th = G.Court.taskHtml; G.Court.taskHtml = function () { return th.apply(this, arguments) + ZW.html(); }; }
  (function hookDaily() {
    var W = G.World; if (!W || W._zwingli) return;
    W._zwingli = true;
    var od = W.daily;
    W.daily = function () { var out = od.apply(this, arguments) || []; try { out = out.concat(ZW.daily()); } catch (e) { console.error(e); } return out; };
  })();
  ZW._t = { meet: meet, book: book, sausage: sausage, paper: paper, debate: debate, soup: soup, grain: grain, kappel: kappel };
})(window.G = window.G || {});
