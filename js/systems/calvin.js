/* 칼뱅의 종교 개혁 — 책과 바다의 교회 (G.Calvin) 2026-12-10 사용자 요청 「칼뱅 중심의 종교 개혁 이벤트」
   쫓기던 젊은 법학도 장 칼뱅이 『그리스도교 강요』를 쓰고, 제네바를 「책과 학교와 피난민의 도시」로 만들어 프랑스·스코틀랜드·네덜란드,
   그리고 바다 건너 브라질에까지 사람을 보낸다. 제독은 그를 파리에서 빼내고, 금서를 프랑스의 숨은 교회로 나르고, 제네바 사람들을 남아메리카로 태워 간다.
   그늘도 함께 보인다 — 세르베투스의 화형과 카스텔리옹의 항의, 구아나바라 만에서 깨진 「박해 없는 땅」의 꿈. (사람·조정값: js/data/calvin.js)
   ■ 흐름
     ① 만남 — 둘 중 하나
        · 창문 밖의 홑이불 (파리, 1533.11.2~1536.6): 홑이불 줄을 타고 내려온 젊은 칼뱅. 왕의 집행관이 골목을 막는다.
          포도밭 일꾼 옷과 괭이 / 성문지기에게 금화 bribe / 집행관을 막아선다(육상전 guards명 — 지면 칼뱅 혼자 빠져나간다) / 모른 척
        · 칼뱅의 집 (스트라스부르크, 1536.3~1564.5): 파리에서 만나지 못했으면 여기서 처음 만난다
     ② 금서 꾸러미 (1539~1562.2): 칼뱅의 집에서 『그리스도교 강요』 꾸러미 books개를 받아 프랑스 왕의 도시 bookCities 가운데 서로 다른 곳의 숨은 교회에 넘긴다.
        성문에서 search 확률로 짐을 뒤진다 — 뇌물 / 웅변으로 둘러대기 / 내준다(꾸러미는 불태워진다). 모자라면 스트라스부르크에서 다시 받는다.
        다 넘기면 칼뱅의 편지 · 기념품 「『그리스도교 강요』 프랑스어판」 · 사교 명성 · 칼뱅의 신뢰
     ③ 샹펠의 불 (스트라스부르크, 1553.8.13~10.26): 카스텔리옹이 세르베투스를 살려 달라는 편지를 제네바로 날라 달라 한다 (나른다 / 거절한다 — 역사는 바뀌지 않는다)
     ④ 바다 건너의 교회 (루앙·스트라스부르크, 1556.9~1557.6): 제네바 목사 리시에와 젊은 장 드 레리 일행을 구아나바라 만(box)으로 태워 간다 — sailBy까지.
        만에 닿으면 빌가뇽의 「남극 프랑스」. 성찬 다툼 끝에 빌가뇽이 제네바 사람들을 내쫓는다 —
        제네바 사람들을 태워 돌아간다(기념품 「투피남바의 붉은 깃털」) / 빌가뇽 편에 선다(금화) / 지금은 물러난다
     소식 (만난 사람만, 만난 날 앞의 것은 건너뜀): 벽보 사건 · 『강요』 · 파렐의 저주 · 추방 · 혼례 · 귀환 · 교회 법령 · 이들레트의 죽음 · 샹펠의 불 · 카스텔리옹 ·
           녹스의 귀향 · 파리의 전국 대회 · 제네바 아카데미 · 콜리니 요새 · 제네바 성경 · 바시의 학살 · 칼뱅의 죽음 · [④] 구아나바라의 순교 · 레리의 여행기
   ■ 장면 그림 (없으면 건너뜀): images/legend-events/calv_*.webp — images/legend-events/CALVIN_PROMPT.md
   ■ 저장: s.calvin = { met, how, paris, carry, got, drop: {도시: 날}, lost, booksDone, serv, br: { phase: 'sail'|'done'|'no'|'missed', side, at }, told: {} } */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var CV = G.Calvin = {};
  function K() { return G.BALANCE.calvin; }
  function S() { return G.Game && G.Game.state; }
  function today() { return U.dateNum(S().date); }
  var NEWS_AT = {
    placards: 15341018, institutes: 15360301, farel: 15360801, expelled: 15380423, wedding: 15400815, back: 15410913, ordinances: 15411120,
    idelette: 15490329, drown: 15580209, servetus: 15531027, castellio: 15540301, knox: 15590502, synod: 15590525, academy: 15590605,
    coligny: 15600316, bible: 15600601, vassy: 15620301, death: 15640527, lery: 15780601
  };
  function st() {
    var s = S(); if (!s) return null;
    var b = s.calvin || (s.calvin = {});
    b.told = b.told || {}; b.drop = b.drop || {};
    return b;
  }
  CV.state = st;
  function cityNow() { var s = S(); return s && s.loc && s.loc.mode === 'city' ? s.loc.city : null; }
  function H(id) { return G.Hist ? G.Hist.speaker('jc_' + id) : { name: id, lang: 3 }; }
  function me() { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
  function who(k) { return k === 'P' ? me() : !k ? {} : typeof k === 'object' ? k : H(k); }
  async function play(lines) { for (var i = 0; i < lines.length; i++) { var l = lines[i]; if (!l || !l[1]) continue; await UI.say(l[1], who(l[0])); } }
  function pic(key, title) { return G.FamEv && G.FamEv.showPic ? G.FamEv.showPic({ img: 'legend-events/' + key, title: title }) : null; }
  async function withPic(key, title, fn) { var pc = pic(key, title); try { return await fn(); } finally { if (pc) await pc.stop(); } }
  function refresh() { if (G.Game && G.Game.refreshHud) G.Game.refreshHud(); }
  function fame(k, n) { return G.Fame ? G.Fame.add(k, n) : 0; }
  function log(t) { G.State.log(t); }
  function trust(n) { if (G.Sponsor && G.SPONSOR && G.SPONSOR.fr_calvin && n) G.Sponsor.addTrust(G.Sponsor.rel('fr_calvin'), n); }
  function city(id) { return G.CITY_DATA[id]; }
  function cname(id) { var c = city(id); return c ? c.name : '?'; }
  function age() { return S().date.y - 1509 - (S().date.m < 7 || (S().date.m === 7 && S().date.d < 10) ? 1 : 0); }
  function nDrop() { return Object.keys(st().drop).length; }
  /** 만난 날까지 지난 소식은 한꺼번에 쏟아지지 않게 건너뛴다 */
  function skipOld() { var b = st(), t = today(); Object.keys(NEWS_AT).forEach(function (k) { if (NEWS_AT[k] <= t) b.told[k] = 1; }); }
  /** 그때 칼뱅이 어디에 있었나 — 게임의 칼뱅 집(스트라스부르크)에 오는 까닭 */
  function where() {
    var t = today();
    if (t < 15380423) return '바젤과 제네바를 오가던 칼뱅이 스트라스부르크의 개혁가 마르틴 부처를 찾아와 머물고 있다.';
    if (t < 15410913) return '제네바에서 쫓겨난 칼뱅이 스트라스부르크에서 프랑스 피난민들의 작은 교회를 맡고 있다.';
    return '제네바의 칼뱅이 옛 회중인 스트라스부르크의 프랑스 피난민 교회를 보러 잠시 와 있다.';
  }

  // ================================================================ ① 만남 — 창문 밖의 홑이불 (파리)
  function parisOpen() { var b = st(), t = today(); return !!(b && !b.met && !b.paris && cityNow() === K().paris && t >= K().meetFrom && t <= K().meetTo); }
  function homeMeetOpen() { var b = st(), t = today(); return !!(b && !b.met && cityNow() === K().home && t >= K().homeFrom && t < K().death); }
  async function fight(name, n, o) {
    var s = S(), Ld = G.Scenes && G.Scenes.land; if (!Ld || !Ld.landBattle) return 'win';
    var keep = s.loc.party; s.loc.party = Math.max(1, s.fleet.crew);
    try { return await Ld.landBattle(name, n, false, Object.assign({ kind: 'garrison' }, o || {})); }
    finally { if (keep != null) s.loc.party = keep; else delete s.loc.party; }
  }
  async function paris() {
    var b = st(), s = S(), placard = today() >= NEWS_AT.placards; b.paris = 1;
    await withPic('calv_window', '창문 밖의 홑이불', function () { return play([
      [null, '파리, 생트주느비에브 언덕 아래 학생 하숙집 골목. 해 질 녘에 지나가는데 2층 창문에서 홑이불을 이어 묶은 줄이 스르르 내려온다.'],
      ['calvin', '(줄에 매달린 채) 거기, 아래 계신 분! 놀라지 마십시오. 도둑이 아닙니다… 쫓기는 사람일 뿐입니다.'],
      [null, '마르고 창백한 젊은이가 땅에 내려선다. 스물' + (['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱'][U.clamp(age() - 20, 1, 7)]) + ' 살쯤. 잉크 묻은 손가락으로 원고 뭉치를 품에 꼭 안았다.'],
      ['calvin', '장 칼뱅이라 합니다. 아버지 뜻대로 법학을 공부했지만… 지금은 성경을 공부합니다. 라틴어로도, 그리스어로도, 그리고 우리 프랑스 말로도.'],
      placard
        ? ['calvin', '며칠 전 밤, 누군가 파리 거리마다, 심지어 왕의 침실 문에까지 미사를 비난하는 벽보를 붙였습니다. 왕께서 노하셨지요. 이제 성경을 프랑스 말로 읽는 사람은 모두 벽보를 붙인 자가 됩니다.']
        : ['cop', '(창문에서 고개를 내밀며 낮게) 장, 서두르게! 나는 이미 들켰네. 만성절에 내가 대학에서 한 연설 — 사람은 행위가 아니라 믿음으로 의롭게 된다는 그 말이 국왕의 귀에 들어갔어. 자네가 함께 썼다는 것도.'],
      [null, '골목 끝에서 횃불이 흔들린다. 왕의 백합 문장을 단 푸른 겉옷의 사내가 지팡이를 들어 올린다.'],
      ['sergeant', '칼뱅이라는 자를 찾는다! 고등법원의 영장이다. 이 골목을 막아라!'],
      ['calvin', '성문만 빠져나가면 됩니다. …도와주시겠습니까, 선장? 드릴 것이 없습니다. 이 원고뿐입니다. 언젠가 책이 될.']
    ]); });
    var gold = s.player.gold || 0;
    var v = await UI.ask('젊은 칼뱅을 파리에서 빼낼까?', [
      { label: '포도밭 일꾼 옷과 괭이를 구해 입힌다 — 괭이를 멘 일꾼은 아무도 쳐다보지 않는다', value: 'vine', icon: 'scroll' },
      { label: '성문지기에게 금화 ' + U.num(K().bribe) + '닢을 쥐여 준다 (지금 ' + U.num(gold) + ')', value: 'bribe', icon: 'coin', dis: gold < K().bribe },
      { label: '집행관 앞을 막아선다 — 그 사이에 달아나게 (육상전 · ' + K().guards + '명)', value: 'fight', icon: 'sword' },
      { label: '모른 척 지나간다', value: 'no' }], me());
    if (v === 'no') {
      await play([[null, '제독은 고개를 돌려 골목을 빠져나왔다. 등 뒤에서 「저기다!」 하는 외침이 들렸지만, 그 젊은이가 붙잡혔다는 소문은 끝내 들리지 않았다.']]);
      log('파리의 골목에서 쫓기던 젊은 학자를 모른 척 지나쳤다.');
      return;
    }
    b.met = today(); b.how = v; skipOld();
    var lines;
    if (v === 'vine') {
      lines = [
        [null, '제독의 선원이 근처 포도밭 일꾼에게서 낡은 작업복과 괭이를 샀다. 칼뱅은 원고를 바구니 밑에 깔고 그 위에 빵을 얹었다.'],
        ['calvin', '(어색하게 괭이를 메며) 괭이는 생전 처음 쥐어 봅니다. 손이 펜보다 무겁군요.'],
        [null, '성문. 지친 일꾼들 사이에 섞여 나가는 마른 사내를 문지기는 쳐다보지도 않았다.']];
    } else if (v === 'bribe') {
      s.player.gold -= K().bribe;
      lines = [
        [null, '제독이 성문지기의 손에 묵직한 주머니를 쥐여 준다. 문지기는 무게를 가늠하더니 하품을 하며 등을 돌렸다.'],
        ['calvin', '(마차 짐칸에서 고개만 내밀고) 금화로 문이 열리다니… 이 세상의 성문은 하늘의 문과 참 다르군요.']];
    } else {
      lines = [[null, '제독이 골목 한가운데 버티고 선다. 「여기서부터는 못 지나간다.」 집행관 르루가 눈을 부릅뜬다.']];
    }
    await play(lines);
    var won = true;
    if (v === 'fight') {
      var r = await fight('고등법원의 집행관', K().guards, { kind: 'garrison', leader: '집행관 르루' });
      won = r === 'win';
      await play(won
        ? [['sergeant', '(지팡이를 놓치고 엉덩방아를 찧으며) 이… 이 일은 고등법원에 고하겠다!'], [null, '그 사이 칼뱅은 골목 뒤 포도밭 사이로 빠져나가 성문 밖에서 제독을 기다렸다.']]
        : [[null, '집행관의 순라꾼들에게 밀려 쓰러졌다. 그러나 그 소란 사이로 마른 그림자 하나가 포도밭 쪽으로 사라지는 것이 보였다.']]);
      if (!won) b.how = 'fled';
    }
    await play(won ? [
      ['calvin', '살았습니다. …선장, 저는 조용히 책을 읽고 쓰는 삶을 바랐습니다. 그런데 하느님께서는 저를 자꾸 길 위로 내모시는군요.'],
      ['calvin', '바젤로 가겠습니다. 거기서는 책을 찍어도 잡혀가지 않으니까요. 이 원고 — 박해받는 프랑스 형제들이 무엇을 믿는지 왕께 밝히는 책입니다. 다 쓰면 꼭 한 권 보내 드리겠습니다.'],
      [null, '칼뱅은 빵 바구니를 고쳐 메고 동쪽 길로 걸어갔다. 마른 등이 몇 번이나 기침으로 흔들렸다.']
    ] : [[null, '며칠 뒤, 바젤에서 온 짧은 편지가 제독에게 닿았다. 「그날 골목의 소란 덕분에 살았습니다. 이름도 묻지 못했군요. 하느님께서 갚아 주시길 — 장 칼뱅.」']]);
    var so = fame('so', K().fame.meet * (won ? 1 : 0.5));
    trust(K().trust.meet);
    log('파리에서 왕의 집행관에게 쫓기던 젊은 장 칼뱅을 ' + ({ vine: '포도밭 일꾼으로 꾸며', bribe: '성문지기에게 금화를 쥐여 주고', fight: '집행관을 막아서서', fled: '집행관과 맞붙은 소란 속에' })[b.how] + ' 빼냈다. (사교 명성 +' + so + ')');
    UI.toast('장 칼뱅을 만났다 — 훗날 스트라스부르크의 칼뱅 집에서 다시 만날 수 있다', 'book', 6000);
    refresh();
  }
  async function homeMeet() {
    var b = st(); b.met = today(); b.how = 'home'; skipOld();
    await withPic('calv_study', '칼뱅의 서재', function () { return play([
      [null, '스트라스부르크. ' + where() + ' 낮은 천장의 방, 책상마다 원고와 편지가 산처럼 쌓였다.'],
      ['calvin', '바다의 선장이시라고요? 반갑습니다. 장 칼뱅입니다. …앉으십시오. 의자 위의 책은 바닥에 내려놓으셔도 됩니다. 아니, 그 책은 말고. 그건 읽던 중이라.'],
      ['calvin', '저는 날마다 편지를 씁니다. 프랑스로, 잉글랜드로, 폴란드로. 붙잡힌 형제들에게, 왕들에게, 다투는 교회들에게. 펜이 제 칼이고 편지가 제 배입니다.'],
      ['calvin', '그런데 편지와 책은 혼자 바다를 건너지 못하지요. 선장 같은 분들이 필요합니다.']
    ]); });
    var so = fame('so', K().fame.meet);
    trust(K().trust.meet);
    log('스트라스부르크에서 장 칼뱅을 만났다. (사교 명성 +' + so + ')');
  }

  // ================================================================ ② 금서 꾸러미
  function booksWindow() { var t = today(); return t >= K().booksFrom && t <= K().booksTo && t < K().death; }
  function booksOfferOpen() { var b = st(); return !!(b && b.met && !b.booksDone && !(b.carry > 0) && cityNow() === K().home && booksWindow() && nDrop() < K().books); }
  async function booksOffer(metNow) {
    var b = st(), t = today(), need = K().books - nDrop(), again = !!b.got, calvinHere = t < 15410913 || !!metNow;
    var ed = t < 15410913 ? '리헬의 인쇄소에서 새로 찍은 라틴어판' : '칼뱅이 손수 프랑스어로 옮긴 판';
    if (calvinHere) await withPic('calv_books', '금서 꾸러미', function () { return play([
      [null, '칼뱅의 방. 창가에서 바느질하던 ' + (t >= NEWS_AT.wedding ? '아내 이들레트가 일어나 문을 닫는다.' : '피난민 소년이 눈치껏 문을 닫는다.')],
      t >= NEWS_AT.wedding ? ['idelette', '(낮게) 선장님, 이 사람은 몸이 약한데 밤마다 촛불을 켜고 써요. 그렇게 쓴 책이 저 상자에 들었어요. 부디 잘 부탁드려요.'] : null,
      ['calvin', again ? '지난번 꾸러미가 성문에서 불탔다는 소식을 들었습니다. 괜찮습니다. 종이는 또 찍으면 됩니다. 사람은 다시 찍을 수 없지만요. …' + need + '꾸러미를 더 드리겠습니다.'
        : '『그리스도교 강요』 — ' + ed + '입니다. 프랑스에서는 이 책을 가진 것만으로 불에 탑니다. 그래도 그 나라 형제들은 이 책을 기다립니다.'],
      again ? null : ['calvin', '프랑스 왕의 도시마다 몰래 모이는 「숨은 교회」가 있습니다. 직조공, 구두장이, 인쇄공, 과부들… 서로 다른 ' + need + '곳의 교회에 한 꾸러미씩만 넘겨 주십시오. 한 곳에 몰면 한 번에 다 잃습니다.'],
      again ? null : ['calvin', '성문에서 짐을 뒤질 수도 있습니다. 거짓말을 하라고는 못 하겠습니다만… 선장의 지혜를 믿겠습니다.']
    ]); });
    else await withPic('calv_books', '금서 꾸러미', function () { return play([
      [null, '스트라스부르크의 프랑스 피난민 교회 뒤뜰. 커다란 책 상자를 진 사내가 빠진 앞니를 드러내고 웃는다.'],
      ['antoine', '바다의 선장님이시죠? 제네바에서 왔습니다. 책 장수 앙투안이라고 하지요. 칼뱅 선생님 편지를 가져왔습니다.'],
      [null, '— 「선장께. 『그리스도교 강요』, 이번에는 우리 프랑스 말입니다. 라틴어를 모르는 직조공도, 구두장이도, 과부도 읽을 수 있게. 프랑스 왕의 도시 서로 다른 ' + need + '곳의 숨은 교회에 한 꾸러미씩 닿게 해 주십시오. — 장 칼뱅」'],
      ['antoine', again ? '지난번 것은 성문에서 불탔다면서요. 괜찮습니다, 제네바 인쇄소는 밤에도 돌아가니까. 자, ' + need + '꾸러미입니다.'
        : '우리 책 장수들은 등짐으로 알프스를 넘습니다. 잡히면 끝이지요. 선장님 배라면 훨씬 많이, 훨씬 멀리 가겠지요. 성문에서 짐을 뒤지면… 침착하게요.']
    ]); });
    b.carry = need; b.got = (b.got || 0) + 1;
    log('스트라스부르크에서 『그리스도교 강요』 꾸러미 ' + need + '개를 받았다. 프랑스 왕의 도시 서로 다른 ' + need + '곳의 숨은 교회에 넘겨야 한다.');
    UI.toast('금서 꾸러미 ' + need + '개 — 파리·루앙·투르·낭트·보르도·툴루즈·리옹·마르세유 가운데 서로 다른 곳의 숨은 교회로', 'book', 6500);
  }
  function deliverOpen() {
    var b = st(), c = cityNow(); if (!b || !b.met || b.booksDone || !(b.carry > 0) || c == null || !booksWindow()) return false;
    if (K().bookCities.indexOf(c) < 0 || b.drop[c]) return false;
    return R.cityOwner(city(c)) === '프랑스';
  }
  async function deliver() {
    var b = st(), s = S(), c = city(cityNow()), searched = U.chance(K().search);
    if (searched) {
      var cost = K().searchBribe[0] + (c.size || 1) * K().searchBribe[1], sp = R.skill ? R.skill('speech') : 0, odds = U.clamp(0.25 + sp * 0.2, 0.1, 0.85);
      var inspector = { name: c.id === K().paris ? '집행관 르루' : c.name + '의 성문 검사관', lang: 3, portrait: c.id === K().paris ? H('sergeant').portrait : undefined };
      await play([
        [null, c.name + ' 성문. 소르본의 금서 목록을 손에 든 검사관이 짐을 하나하나 들춘다.'],
        [inspector, '이 상자는 뭐요? 열어 보시오. …종이 냄새가 나는군. 요즘 제네바에서 흘러드는 독이 종이 모양을 하고 있다던데.']]);
      var v = await UI.ask(c.name + ' 성문 — 검사관이 짐을 뒤진다', [
        { label: '금화 ' + U.num(cost) + '닢을 쥐여 준다 (지금 ' + U.num(s.player.gold || 0) + ')', value: 'bribe', icon: 'coin', dis: (s.player.gold || 0) < cost },
        { label: '「항해 장부와 해도일 뿐이오」 — 말로 둘러댄다 (웅변 · ' + Math.round(odds * 100) + '%)', value: 'talk', icon: 'scroll' },
        { label: '꾸러미를 내준다', value: 'give' }], me());
      var lose = v === 'give';
      if (v === 'bribe') { s.player.gold -= cost; await play([[inspector, '(주머니를 품에 넣으며) …해도로군. 그래, 해도야. 지나가시오.']]); }
      else if (v === 'talk') {
        if (U.chance(odds)) await play([[null, '제독은 맨 위의 해도를 펼쳐 놓고 남쪽 바다의 괴물 이야기를 늘어놓았다. 검사관은 끝내 상자 바닥까지 손을 넣지 않았다.']]);
        else { lose = true; await play([[inspector, '해도 밑에 이건 뭐요? 『그리스도교…』 — 이것 보게! 이 책은 광장에서 태운다!']]); }
      }
      if (lose) {
        b.carry--; b.lost = (b.lost || 0) + 1;
        await withPic('calv_burn', '광장의 불', function () { return play([[null, '그날 저녁, ' + c.name + ' 광장에서 책이 불탔다. 사람들은 말없이 연기를 올려다보았다. 불길 속에서 종이 한 장이 날아올라 지붕 너머로 사라졌다.']]); });
        log(c.name + ' 성문에서 『그리스도교 강요』 꾸러미 하나를 빼앗겼다. 광장에서 불태워졌다. (남은 꾸러미 ' + b.carry + ')');
        UI.toast(b.carry > 0 ? '꾸러미 하나를 잃었다 — 남은 꾸러미 ' + b.carry + '개' : '꾸러미를 다 잃었다 — 스트라스부르크의 칼뱅 집에서 다시 받을 수 있다', 'book', 5200);
        refresh(); return;
      }
    }
    await withPic('calv_church', '숨은 교회', function () { return play([
      [null, '밤. ' + c.name + ' 변두리 직조공 거리의 다락방. 등잔 하나 아래 스무 남짓한 사람들이 바닥에 앉아 있다. 창에는 두꺼운 천을 쳤다.'],
      ['marguerite', '(문틈으로 제독을 들이며) 바다에서 오신 분이군요. 기다렸어요. …여러분, 책이 왔어요.'],
      [null, '꾸러미를 풀자 숨죽인 탄성이 인다. 구두장이가 떨리는 손으로 첫 장을 쓸어 본다. 누군가 아주 낮게 시편을 부르기 시작한다. 클레망 마로가 프랑스 말로 옮긴 노래다.'],
      ['marguerite', '우리는 라틴어를 몰라요. 신부님이 무어라 하시는지도 몰랐죠. 이제는 우리 말로 읽어요. 잡혀가도… 읽은 것은 빼앗기지 않아요.']
    ]); });
    b.carry--; b.drop[c.id] = today();
    var so = fame('so', K().fame.book);
    log(c.name + '의 숨은 교회에 『그리스도교 강요』 꾸러미를 넘겼다. (' + nDrop() + '/' + K().books + ' · 사교 명성 +' + so + ')');
    if (nDrop() >= K().books) await booksDone();
    else UI.toast('숨은 교회 ' + nDrop() + '/' + K().books + (b.carry > 0 ? ' — 남은 꾸러미 ' + b.carry + '개' : ' — 꾸러미가 없다. 스트라스부르크에서 다시 받자'), 'book', 4800);
    refresh();
  }
  async function booksDone() {
    var b = st(); b.booksDone = today(); b.carry = 0;
    var names = Object.keys(b.drop).map(function (id) { return cname(+id); }).join('·');
    await play([
      [null, '몇 주 뒤, 책 장수의 등짐에 섞여 편지 한 통이 닿았다.'],
      [null, '— 「선장께. ' + names + '에서 소식이 왔습니다. 책이 닿은 다락방마다 사람이 늘어, 이제는 목사를 보내 달라고 합니다. 책 세 꾸러미가 세 교회가 되었습니다.」'],
      [null, '— 「저는 늘 사람들이 성경을 제 말로 읽고, 제 머리로 생각하고, 서로 다스리는 교회를 꿈꾸었습니다. 그 꿈이 선장의 짐칸을 타고 건너갔습니다. 감사의 표시로 제 책 한 권을 보냅니다. 성문에서 칼끝에 찔린 자국은 지우지 않았습니다. — 장 칼뱅」']
    ]);
    var so = fame('so', K().fame.books); trust(K().trust.books);
    var got = R.addItem ? R.addItem('calvin_institutes') : false;
    log('『그리스도교 강요』를 ' + names + '의 숨은 교회에 날랐다. 칼뱅이 고맙다는 편지와 책 한 권을 보냈다. (사교 명성 +' + so + ')');
    UI.toast(got !== false ? '금서 꾸러미를 다 날랐다 — 기념품 「『그리스도교 강요』 프랑스어판」' : '금서 꾸러미를 다 날랐다 — 소지품이 가득 차 책은 받지 못했다', 'book', 6000);
  }

  // ================================================================ ③ 샹펠의 불 — 세르베투스와 카스텔리옹
  function servOpen() { var b = st(), t = today(); return !!(b && b.met && !b.serv && cityNow() === K().home && t >= K().servFrom && t <= K().servTo); }
  async function servetus() {
    var b = st();
    await withPic('calv_castellio', '바젤에서 온 학자', function () { return play([
      [null, '스트라스부르크의 여관. 해진 검은 옷의 학자가 제독의 탁자로 다가온다. 품에 원고 묶음을 안았다.'],
      ['castellio', '세바스티앵 카스텔리옹이라 하오. 한때 제네바에서 칼뱅과 함께 아이들을 가르쳤지요. 지금은 바젤에서 가난하게 책을 옮기며 삽니다.'],
      ['castellio', '제네바에서 스페인 의사 미겔 세르베투스가 붙잡혔소. 삼위일체를 부정하는 책을 썼다고. 가톨릭 쪽에서 이미 사형을 선고받고 달아난 사람인데, 하필 제네바 교회에 들어갔다가 칼뱅에게 알아보였소.'],
      ['castellio', '그를 불태우려 하오. 선장, 당신은 칼뱅을 아는 사람이라 들었소. 내 편지를 제네바로 날라 주시오. …나는 그의 가르침을 편들지 않소. 다만 묻고 싶소 — 생각이 다르다는 까닭으로 사람을 불태우는 것이 그리스도의 길이냐고.']
    ]); });
    var v = await UI.ask('카스텔리옹의 편지를 제네바의 칼뱅에게 날라 줄까?', [
      { label: '편지를 나른다 — 살려 달라는 청을 함께 전한다', value: 'plea', icon: 'scroll' },
      { label: '제네바 교회의 일에 끼어들지 않는다', value: 'silent' }], me());
    b.serv = v;
    if (v === 'plea') {
      await play([
        [null, '제독이 알프스 길을 넘어 제네바에 편지를 전하고, 열흘 뒤 칼뱅의 답장을 들고 돌아왔다. 글씨가 여느 때보다 더 빽빽했다.'],
        [null, '— 「선장께. 카스텔리옹의 편지는 읽었습니다. 저는 영혼을 죽이는 가르침은 몸을 죽이는 칼보다 무섭다고 믿습니다. 그 믿음은 바꿀 수 없습니다.」'],
        [null, '— 「다만 저는 시 의회에 불이 아니라 칼로 처형해 달라고 청했습니다. 고통을 덜게 하려고. 의회는 듣지 않았습니다. 이 일로 저를 미워하는 이가 많아지겠지요. 선장도 그중 하나라면… 그 또한 받아들이겠습니다. — 장 칼뱅」'],
        ['castellio', '(답장을 읽고 오래 말이 없다가) …고맙소, 선장. 사람은 살리지 못했지만, 물었다는 것은 남을 거요. 나는 이 일을 책으로 쓰겠소.']
      ]);
      var so = fame('so', K().pleaFame); trust(K().trust.plea);
      log('카스텔리옹의 편지를 제네바의 칼뱅에게 날랐다. 세르베투스를 살려 달라는 청은 받아들여지지 않았다. (사교 명성 +' + so + ')');
    } else {
      await play([['castellio', '(쓸쓸하게 웃으며) 그렇겠지요. 모두가 그렇게 말하오. 끼어들지 않겠다고. …그래서 불은 늘 꺼지지 않는 거요.']]);
      log('스트라스부르크에서 카스텔리옹의 부탁을 거절했다. 제네바의 일에는 끼어들지 않기로 했다.');
    }
    refresh();
  }

  // ================================================================ ④ 바다 건너의 교회 — 구아나바라 만
  function brOfferOpen() {
    var b = st(), t = today(), c = cityNow();
    return !!(b && b.met && !b.br && (c === K().rouen || c === K().home) && t >= K().brazilFrom && t <= K().brazilTo);
  }
  async function brOffer() {
    var b = st(), atRouen = cityNow() === K().rouen;
    await withPic('calv_genevans', '제네바 사람들', function () { return play([
      [null, atRouen ? '루앙 부두. 센 강을 따라 옹플뢰르로 내려갈 배를 찾는 검은 옷의 무리가 짐 꾸러미 위에 앉아 있다.' : '스트라스부르크. 칼뱅 집 앞마당에 먼 길을 떠날 차림의 사람들이 모여 있다.'],
      ['richier', '제네바 교회의 목사 피에르 리시에요. 우리는 열네 사람 — 목사 둘, 그리고 목수·구두장이·재단사 같은 장인들이오.'],
      ['richier', '브라질의 구아나바라 만에 빌가뇽 부제독이 「남극 프랑스」라는 요새를 세웠소. 그가 제네바에 편지를 보냈소 — 박해 없는 새 땅에 하느님의 말씀을 전할 목사를 보내 달라고. 해군 제독 콜리니 공도 뒤를 받치고 있소.'],
      ['lery', '(곱슬머리 청년이 끼어들며) 장 드 레리입니다, 구두장이요! 바다 건너엔 깃털로 몸을 꾸미는 사람들이 산다면서요? 앵무새가 사람 말을 한다면서요? 전부 적어 둘 거예요!'],
      [null, '— 칼뱅의 편지: 「선장. 이 사람들을 바다 건너로 데려다 주십시오. 유럽에서 쫓기는 우리가 처음으로 쫓지 않는 땅을 얻을지도 모릅니다. — 장 칼뱅」']
    ]); });
    var v = await UI.ask('제네바 사람 열넷을 구아나바라 만까지 태워 갈까?', [
      { label: '태워 간다 — 남위 23° · 서경 43° 언저리, ' + Math.floor(K().sailBy / 10000) + '년 말까지', value: 'go', icon: 'ship' },
      { label: '거절한다', value: 'no' }], me());
    if (v !== 'go') {
      b.br = { phase: 'no' };
      await play([['richier', '그렇다면 다른 배를 찾겠소. 하느님께서 바다 위에도 길을 내시겠지.']]);
      log('제네바 사람들을 브라질로 태워 가 달라는 부탁을 거절했다.');
      return;
    }
    b.br = { phase: 'sail', at: today() };
    log('제네바의 목사 리시에와 장 드 레리 일행 열넷을 태웠다. 브라질 구아나바라 만, 빌가뇽의 「남극 프랑스」로 간다.');
    UI.toast('제네바 사람들을 구아나바라 만(남위 23° · 서경 43° 언저리)으로 — ' + Math.floor(K().sailBy / 10000) + '년 말까지', 'ship', 6500);
  }
  CV.inBox = function (lon, lat) { var x = K().box; return lon >= x[0] && lon <= x[1] && lat >= x[2] && lat <= x[3]; };
  CV.seaPending = function () {
    var s = S(), b = s && s.calvin; if (!b || !b.br || b.br.phase !== 'sail' || !s.loc || s.loc.mode !== 'sea') return false;
    if (b.br.wait && s.day < b.br.wait) return false;
    return today() <= K().sailBy && CV.inBox(s.loc.lon, s.loc.lat);
  };
  CV.atSea = async function () {
    if (!CV.seaPending() || CV._busy) return false;
    CV._busy = true;
    try { await guanabara(); } catch (e) { console.error(e); } finally { CV._busy = false; }
    return true;
  };
  async function guanabara() {
    var b = st(), s = S(), first = !b.br.seen;
    if (first) {
      b.br.seen = 1;
      await withPic('calv_bay', '구아나바라 만', function () { return play([
        [null, '빵 덩어리처럼 솟은 바위산이 만의 어귀를 지킨다. 만 안쪽 작은 섬에 나무 울타리와 대포 몇 문 — 「콜리니 요새」다. 해안의 숲에서 붉은 깃털을 꽂은 투피남바 사람들이 카누를 저어 다가온다.'],
        ['villegagnon', '(부두에서 두 팔을 벌리며) 제네바의 형제들이여, 잘 왔소! 여기는 늙은 유럽의 화형대가 닿지 않는 땅이오. 하느님의 말씀을 있는 그대로 전해 주시오!'],
        [null, '이튿날, 섬의 오두막에서 예배가 열린다. 무릎 꿇은 군인들, 젖은 모래 냄새, 낯선 새소리 사이로 프랑스 말 시편이 울린다. 이 바다 건너 땅에서 처음 드리는 개혁파 예배다.'],
        ['lery', '(수첩에 정신없이 적으며) 선장님, 저 사람들 좀 보세요! 옷 대신 깃털을 입고, 우리보다 훨씬 깨끗이 씻어요. 우리를 「마이르」라고 불러요 — 프랑스 사람이란 뜻이래요.'],
        [null, '그러나 몇 주가 지나자 바람이 바뀐다. 성찬의 빵과 포도주를 두고 빌가뇽과 목사들이 다투기 시작한다. 포도주에 물을 섞어야 하는가, 빵은 참으로 그리스도의 몸인가 — 빌가뇽은 날마다 말을 바꾼다.'],
        ['villegagnon', '(탁자를 내리치며) 칼뱅은 이단자다! 제네바에서 온 자들은 내 요새에서 나가라! 내 섬에서는 내가 법이다!'],
        ['richier', '(짐을 꾸리며) 박해 없는 땅이라더니… 우리가 쫓겨 온 그 바다가 여기까지 따라왔구려.']
      ]); });
    } else await play([[null, '다시 구아나바라 만. 제네바 사람들은 뭍의 투피남바 마을에 얹혀살며 돌아갈 배를 기다리고 있다. 섬의 빌가뇽은 망원경으로 제독의 배를 지켜본다.']]);
    var v = await UI.ask('구아나바라 만 — 어떻게 할까?', [
      { label: '제네바 사람들을 다시 태워 프랑스로 돌아간다', value: 'home', icon: 'ship' },
      { label: '빌가뇽 편에 선다 — 요새에 물자를 대고 브라질나무 값을 받는다 (금화 ' + U.num(K().gold.stay) + ')', value: 'stay', icon: 'coin' },
      { label: '지금은 물러난다', value: null }], me());
    if (v === 'home') {
      b.br.phase = 'done'; b.br.side = 'home';
      await withPic('calv_return', '깃털과 수첩', function () { return play([
        [null, '제네바 사람들이 하나둘 제독의 배에 오른다. 투피남바 사람들이 카누를 타고 따라 나와 손을 흔든다.'],
        ['richier', '선장, 우리 가운데 몇은 섬으로 돌아가 빌가뇽에게 용서를 빌자고 했었소. 그랬다면… 살아 돌아가지 못했을 거요. 고맙소.'],
        ['lery', '(붉은 깃털 묶음을 내밀며) 선장님, 투피남바 친구들이 준 거예요. 저는 이 사람들을 「야만인」이라 부르는 유럽 사람들이 더 야만스럽다고 생각해요. 언젠가 이 바다와 이 사람들을 있는 그대로 적을 거예요.'],
        [null, '배는 넉 달 넘게 굶주림과 싸운 끝에 브르타뉴 해안에 닿았다. 제독은 그들을 내려 주고 다시 돛을 올렸다.']
      ]); });
      var so = fame('so', K().fame.brazil); trust(K().trust.brazil);
      var got = R.addItem ? R.addItem('lery_feather') : false;
      log('구아나바라 만에서 빌가뇽에게 쫓겨난 제네바 사람들을 태워 프랑스로 데려왔다. (사교 명성 +' + so + ')');
      UI.toast(got !== false ? '바다 건너의 교회 — 기념품 「투피남바의 붉은 깃털」' : '바다 건너의 교회 — 소지품이 가득 차 깃털은 받지 못했다', 'ship', 6000);
    } else if (v === 'stay') {
      b.br.phase = 'done'; b.br.side = 'stay'; s.player.gold += K().gold.stay;
      await play([
        ['villegagnon', '현명하오, 선장. 종교는 목사들 몫이고 요새는 군인 몫이지. 자, 브라질나무 값이오.'],
        ['lery', '(멀어지는 배를 바라보며) …선장님은 장사꾼이었군요. 그래도 적어 둘게요. 누가 무엇을 했는지.']
      ]);
      var so2 = fame('so', K().fame.stay);
      log('구아나바라 만에서 빌가뇽 편에 서서 요새에 물자를 댔다. 제네바 사람들은 뭍에 남았다. (금화 +' + U.num(K().gold.stay) + ' · 사교 명성 +' + so2 + ')');
    } else {
      b.br.wait = s.day + 7;
      await play([[null, '제독은 닻을 올렸다. 만을 한 바퀴 돌고 다시 오기로 한다.']]);
    }
    refresh();
  }

  // ================================================================ 소식 (만난 사람만)
  CV.daily = function () {
    var b = st(), out = []; if (!b || !b.met) return out;
    var t = today(), told = b.told, br = b.br || {}, saved = br.side === 'home', inBr = br.phase === 'done' || br.phase === 'sail' || br.phase === 'missed';
    if (br.phase === 'sail' && t > K().sailBy) { br.phase = 'missed'; out.push({ icon: 'ship', text: '제네바 사람들을 끝내 구아나바라 만까지 데려가지 못했다. 그들은 다른 배를 얻어 탔다고 한다.' }); }
    function news(key, ok, icon, text) { if (!told[key] && t >= NEWS_AT[key] && ok) { told[key] = 1; out.push({ icon: icon, history: true, text: text }); } }
    news('placards', true, 'scroll', '【벽보 사건】 하룻밤 사이에 파리와 여러 도시의 거리, 심지어 앙부아즈 성 국왕의 침실 문에까지 미사를 비난하는 벽보가 붙었다. 프랑수아 1세가 크게 노하여 개신교도를 잡아들이고 불태운다.');
    news('institutes', true, 'book', '【『그리스도교 강요』】 바젤에서 스물여섯 살의 장 칼뱅이 『그리스도교 강요』를 냈다. 박해받는 프랑스 형제들이 무엇을 믿는지 밝히는 편지를 프랑수아 1세에게 바치며 시작하는 책이다.' + (b.how && b.how !== 'home' ? ' 파리의 골목에서 품에 안고 달아나던 그 원고다.' : ''));
    news('farel', true, 'church', '【파렐의 저주】 하룻밤만 묵고 지나가려던 칼뱅을 제네바의 설교자 기욤 파렐이 찾아왔다. 「여기 남아 일하지 않는다면 하느님께서 당신의 조용한 공부를 저주하실 것이오!」 칼뱅은 떨면서 제네바에 남았다.');
    news('expelled', true, 'scroll', '【제네바에서 쫓겨나다】 성찬과 교회 규율을 두고 시 의회와 다투던 칼뱅과 파렐이 제네바에서 쫓겨났다. 칼뱅은 스트라스부르크로 가서 프랑스 피난민 교회를 맡는다.');
    news('wedding', true, 'heart', '【칼뱅의 혼례】 칼뱅이 리에주 출신 과부 이들레트 드 뷔르와 혼인했다. 친구들이 신붓감을 찾아 나섰을 때 칼뱅이 내건 조건은 아름다움이 아니라 「정숙하고, 검소하고, 참을성 있고, 내 건강을 돌봐 줄 사람」이었다고 한다.');
    news('back', true, 'church', '【제네바로 돌아가다】 시 의회가 거듭 간청하자 칼뱅이 제네바로 돌아왔다. 첫 설교에서 그는 쫓겨나기 전 마지막으로 풀이하던 성경 구절의 바로 다음 절부터 읽었다고 한다. 마치 아무 일도 없었던 것처럼.');
    news('ordinances', true, 'scroll', '【교회 법령】 제네바가 칼뱅의 「교회 법령」을 받아들였다. 목사·교사·장로·집사의 네 직분, 그리고 시민의 삶을 살피는 장로 법원(콘시스토리)이 생긴다. 춤과 도박과 술주정을 꾸짖는 엄한 도시가 된다.');
    news('idelette', true, 'heart', '【이들레트의 죽음】 칼뱅의 아내 이들레트가 오랜 병 끝에 세상을 떠났다. 칼뱅은 친구에게 「내 삶의 가장 좋은 동반자를 잃었다」고 적었다.');
    news('servetus', true, 'scroll', '【샹펠의 불】 삼위일체를 부정한 스페인 의사 미겔 세르베투스가 제네바 샹펠 언덕에서 불태워졌다. 칼뱅은 불 대신 칼로 처형해 달라고 청했으나 시 의회는 받아들이지 않았다.' + (b.serv === 'plea' ? ' 제독이 나른 카스텔리옹의 편지는 칼뱅의 책상 위에 펼쳐진 채였다고 한다.' : ''));
    news('castellio', true, 'book', '【이단은 박해해야 하는가】 바젤의 카스텔리옹이 가명으로 책을 내어 생각이 다른 사람을 죽이는 일에 맞섰다. 그 무렵 칼뱅을 반박하며 쓴 글에는 이런 줄이 있다 — 「사람을 죽이는 것은 교리를 지키는 것이 아니라, 사람을 죽이는 것이다.」');
    news('drown', br.side === 'stay' || br.phase === 'missed', 'scroll', '【구아나바라의 순교】 빌가뇽에게 용서를 빌러 섬으로 돌아간 제네바 사람 다섯이 재판에 넘겨졌다. 그 가운데 셋은 신앙을 버리지 않아 바위 위에서 바다로 던져졌다.' + (br.side === 'stay' ? ' 제독이 물자를 대 준 그 요새에서 일어난 일이다.' : ''));
    news('knox', true, 'ship', '【녹스의 귀향】 제네바에서 칼뱅에게 배운 존 녹스가 스코틀랜드로 돌아왔다. 그는 제네바를 「사도들의 시대 뒤 이 땅에 있었던 가장 완전한 그리스도의 학교」라고 불렀다.');
    news('synod', true, 'church', '【파리의 첫 전국 대회】 프랑스 곳곳의 개혁 교회 대표들이 파리에 몰래 모여 첫 전국 대회를 열고 함께 고백할 신앙을 정했다.' + (b.booksDone ? ' 제독이 나른 책 꾸러미가 닿았던 다락방 교회들도 대표를 보냈다.' : ''));
    news('academy', true, 'book', '【제네바 아카데미】 칼뱅이 제네바에 학교를 열었다. 첫 학장은 테오도르 드 베즈. 프랑스·잉글랜드·네덜란드·폴란드의 젊은이들이 배우러 와서 목사가 되어 고향으로 돌아간다.');
    news('coligny', inBr, 'sword', '【콜리니 요새의 함락】 포르투갈의 멤 드 사가 함대를 이끌고 구아나바라 만의 프랑스 요새를 쳐서 무너뜨렸다. 「남극 프랑스」의 꿈은 다섯 해 만에 끝났다. 몇 해 뒤 그 만의 기슭에 포르투갈 사람들이 도시를 세운다 — 리우데자네이루다.');
    news('bible', true, 'book', '【제네바 성경】 제네바로 피난 온 잉글랜드 사람들이 영어 성경을 펴냈다. 장과 절에 번호를 매기고 여백에 풀이를 단, 손에 쥐기 좋은 책이다. 뱃사람들의 궤짝에도 한 권씩 들어간다.');
    news('vassy', true, 'sword', '【바시의 학살】 기즈 공작의 군사들이 바시의 헛간에서 예배하던 개혁파 신자들을 덮쳤다. 프랑스에서 종교 전쟁이 시작된다. 사람들은 이제 프랑스의 개혁파를 「위그노」라 부른다.' + (b.booksDone ? ' 다락방의 교회들은 더 이상 숨지 않는다.' : ''));
    news('death', true, 'church', '【칼뱅의 죽음】 장 칼뱅이 제네바에서 쉰넷의 나이로 세상을 떠났다. 그의 뜻대로 묘비 없이 묻혀, 그 무덤이 어디인지 정확히 아는 사람은 없다.' + (b.how && b.how !== 'home' ? ' 파리의 골목에서 괭이를 메고 걷던 마른 등을 기억하는 사람은 이제 제독뿐일지도 모른다.' : ''));
    news('lery', inBr, 'book', '【브라질 땅 여행기】 장 드 레리가 『브라질 땅 여행기』를 냈다. 투피남바 사람들의 말과 노래, 잔치와 집을 편견 없이 그린 책으로, 유럽 사람들이 「야만」이라는 말을 다시 생각하게 만든다.' + (saved ? ' 책 속에는 굶주린 제네바 사람들을 태워 준 어느 선장의 이야기도 있다.' : ''));
    return out;
  };

  // ================================================================ 도시에 들어설 때 · 수첩
  CV.pending = function () { var s = S(); if (!s || cityNow() == null) return false; return parisOpen() || homeMeetOpen() || booksOfferOpen() || deliverOpen() || servOpen() || brOfferOpen(); };
  CV.check = async function () {
    if (CV._busy) return false; CV._busy = true;
    try {
      var metNow = false;
      if (parisOpen()) await paris();
      else if (homeMeetOpen()) { await homeMeet(); metNow = true; }
      if (servOpen()) await servetus();
      if (booksOfferOpen()) await booksOffer(metNow);
      else if (deliverOpen()) await deliver();
      if (brOfferOpen()) await brOffer();
    } catch (e) { console.error(e); }
    CV._busy = false;
    return true;
  };
  CV.html = function () {
    var s = S(), b = s && s.calvin; if (!b || !b.met) return '';
    var li = [], t = today();
    if (!b.booksDone && t <= K().booksTo && t < K().death && (b.carry > 0 || t >= K().booksFrom)) {
      var done = Object.keys(b.drop).map(function (id) { return cname(+id); });
      li.push('금서 꾸러미 — 숨은 교회 ' + done.length + '/' + K().books + (done.length ? ' (' + done.join('·') + ')' : '') + (b.carry > 0 ? ' · 남은 꾸러미 ' + b.carry : ' · 스트라스부르크에서 받는다'));
    }
    if (b.br && b.br.phase === 'sail') li.push('제네바 사람들을 구아나바라 만(남위 23° · 서경 43° 언저리)으로 — ' + Math.floor(K().sailBy / 10000) + '년 말까지');
    if (!li.length) return '';
    return '<div class="sep"></div><h4 style="margin:0 0 8px">칼뱅의 부탁</h4><ul>' + li.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul>';
  };
  if (G.Court && G.Court.taskHtml && !G.Court._calvinHtml) { G.Court._calvinHtml = true; var th = G.Court.taskHtml; G.Court.taskHtml = function () { return th.apply(this, arguments) + CV.html(); }; }
  (function hookDaily() {
    var W = G.World; if (!W || W._calvin) return;
    W._calvin = true;
    var od = W.daily;
    W.daily = function () { var out = od.apply(this, arguments) || []; try { out = out.concat(CV.daily()); } catch (e) { console.error(e); } return out; };
  })();
  CV.hooked = true;
  CV._t = { paris: paris, homeMeet: homeMeet, booksOffer: booksOffer, deliver: deliver, booksDone: booksDone, servetus: servetus, brOffer: brOffer, guanabara: guanabara };
})(window.G = window.G || {});
