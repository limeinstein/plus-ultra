/* 황제와 울라마 — 목요일 밤의 예배당에서 「신의 하나됨」까지 (G.Ulama) 2026-12-10 사용자 요청
   「통치 권력과 울라마(종교학자)의 긴장: 오스만·사파비·무굴 대제국이 성장하며 군주 권력과 종교 법학자 집단의 역할이 조정되었다.
    무굴의 아크바르가 16세기 후반 행정·법적 절대주의를 시도했을 때 울라마 등 정통파의 반발에 부딪힌 사례가 대표적」
   무굴의 아크바르는 파테푸르 시크리에 「예배당(이바다트 하나)」을 짓고 학자들을 불러 토론시켰다. 학자들이 서로 헐뜯자 황제는 그들 모두를 믿지 않게 되었고,
   1579년 「마흐자르(무오류 칙령)」로 법학자들의 해석이 갈릴 때 황제가 고른다고 선언했다. 두 큰 학자는 서명한 뒤 메카 순례라는 이름으로 내쫓겼고,
   이듬해 자운푸르의 카지가 「황제에게 맞서도 된다」는 파트와를 내려 벵골·비하르가 들고일어났다. 같은 해 이스탄불에서는 거꾸로,
   셰이훌이슬람의 말에 술탄이 제 천문대를 허물었다. 역사는 바뀌지 않는다 — 바뀌는 것은 제독이 누구의 말을 들었고, 누구를 배에 태웠는가다.
   (사람·소지품·조정값: js/data/ulama.js — G.BALANCE.ulama)
   ■ 흐름
     ① 목요일 밤의 예배당 (1575.3.1~1579.6.25, 파테푸르 시크리): 네 줄로 앉은 귀족·사이이드·울라마·수피 앞에서 마흐둠 울물크와 압둔 나비가 서로를 헐뜯는다.
        황제가 제독에게 묻는다 — 「그대 나라에서는 왕과 사제 가운데 누가 위인가?」 → 왕(crown) / 하느님의 법(ulama) / 서로 다투는 동안 백성이 편하다(both)
     ② 무오류 칙령 (1579.6.26~12.31, 파테푸르 시크리): 황제가 몸소 설교단에 올랐다가 세 줄 만에 내려온 뒤, 셰이크 무바라크가 쓴 마흐자르에 학자들이 서명한다.
        밤에 마흐둠 울물크가 제독을 부른다. 황제 편 / 노학자 편 / 끼어들지 않음 → 이어 황제가 두 학자를 「메카 순례」로 보내며 뱃길을 맡긴다(받는다 / 사양).
     ③ 바닷길 둘:
        · 고아의 사절 (1579.9.1~11.16, 고아): 황제의 사절과 예수회 신부들 — 1580년 1월 말까지 디우에 내려 주면 사례 (역사에서는 수라트 — 게임에 없어 디우)
        · 디우의 두 노학자 (1580.1.1~6.30, 디우): ②를 못 보았어도 부두에서 순례선을 찾는 두 학자를 태울 수 있다
        · 메카 (1580.12.31까지): 두 학자를 내려 준다 — 뱃삯, 그리고 ②·①에서 학자 편이었으면 「노학자의 법학 필사본」
     ④ 별을 보는 탑 (1577.11.1~1580.1.21, 이스탄불): 타키 앗딘의 천문대와 1577년 꼬리별 · 셰이훌이슬람의 경고 → 관측 기록을 건넨다 / 셰이훌이슬람의 말을 듣는다 / 떠난다
        → 1580.1.22 소식: 술탄의 명으로 천문대를 허물었다 (오스만은 학자의 손을 들어 주었다)
     ⑤ 신의 하나됨 (1582.1.1~1585.8.31 파테푸르 시크리 · 1585.9.1~1590.12.31 라호르 — 누구나): 예배당의 토론은 끝났고 황제는 「타우히드 일라히」의 제자를 받는다.
        아불 파즐이 세 제국의 저울(이스탄불 · 카즈빈 · 파테푸르)을 이야기한다. 제자가 된다(샤스트) / 「제 믿음을 지키겠습니다」(만 싱처럼 정중히 사양)
     소식 (①~④ 가운데 하나라도 만난 사람): 이스마일 2세의 죽음(1577.11) · 설교단의 황제(1579.6) · 마흐자르(1579.9) · 신부들의 도착(1580.3) · 천문대 철거(1580.1) ·
           자운푸르의 파트와(1580.4) · 카불 입성(1581.8) · 두 노학자의 귀환(1582) · 아크바르의 죽음과 자한기르의 맹세(1605.10)
   ■ 장면 그림 (없으면 건너뜀): images/legend-events/ul_*.webp (ul_house · ul_mahzar · ul_goa · ul_mecca · ul_observatory · ul_tauhid)
   ■ 저장: s.ulama = { met, house, lean: 'crown'|'ulama'|'both'|'none', mahzar, fathers: 'carry'|'done'|'late'|'no', hajj: 'carry'|'done'|'late'|'no',
                      diuAsk, star: 'gift'|'seyh'|'leave', god: 'disciple'|'decline', told: {} } */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var UL = G.Ulama = {};
  var SIKRI = 341, LAHORE = 146, GOA = 150, DIU = 148, MECCA = 123, ISTANBUL = 112;
  var D = UL.D = {
    houseFrom: 15750301, houseTo: 15790625, mahzarFrom: 15790626, mahzarTo: 15791231, signed: 15790902,
    envoyFrom: 15790901, envoyTo: 15791116, fathersTo: 15800131,
    diuFrom: 15800101, diuTo: 15800630, hajjTo: 15801231,
    starFrom: 15771101, starTo: 15800121,
    godFrom: 15820101, sikriTo: 15850831, godTo: 15901231
  };
  var NEWS_AT = { ismail2: 15771125, khutba: 15790626, mahzar: 15790903, observatory: 15800122, jesuits: 15800304, fatwa: 15800410, kabul: 15810810, back: 15820615, akbarDies: 16051027 };
  function S() { return G.Game && G.Game.state; }
  function K() { return (G.BALANCE && G.BALANCE.ulama) || {}; }
  function today() { return U.dateNum(S().date); }
  function st() {
    var s = S(); if (!s) return null;
    if (!s.ulama) {
      s.ulama = { told: {} };
      var t0 = U.dateNum(s.date);
      Object.keys(NEWS_AT).forEach(function (k) { if (t0 > NEWS_AT[k]) s.ulama.told[k] = 1; });   // 이미 지난 소식은 알린 것으로 친다 (옛 저장·늦게 시작한 판)
    }
    if (!s.ulama.told) s.ulama.told = {};
    return s.ulama;
  }
  UL.state = st;
  function cityNow() { var s = S(); return s && s.loc && s.loc.mode === 'city' ? s.loc.city : null; }
  function at(id) { return cityNow() === id; }
  function H(id) { return G.Hist ? G.Hist.speaker(id) : { name: id, lang: 3 }; }
  function me() { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
  function first() { return G.Scenes && G.Scenes.mateSpeaker ? G.Scenes.mateSpeaker('first') : { name: '부관', lang: 3 }; }
  var ENVOY = { name: '황제의 사절', lang: 3 }, QUAY = { name: '디우의 항무관', lang: 3 }, STUDENT = { name: '천문대의 젊은 계산수', lang: 3 }, HERALD = { name: '궁정의 낭송관', lang: 3 };
  async function play(lines) {
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i]; if (!l || !l[1]) continue;
      var w = l[0], who = w && typeof w === 'object' ? w : w === 'P' ? me() : w === 'F' ? first() : w ? H(w) : {};
      await UI.say(l[1], who);
    }
  }
  function pic(key, title) { return G.FamEv && G.FamEv.showPic ? G.FamEv.showPic({ img: 'legend-events/' + key, title: title }) : null; }
  async function withPic(key, title, fn) { var pc = pic(key, title) || { stop: function () { return Promise.resolve(); } }; try { return await fn(); } finally { await pc.stop(); } }
  function refresh() { if (G.Game && G.Game.refreshHud) G.Game.refreshHud(); }
  function log(t) { G.State.log(t); }
  function fame(kind, key) { var n = (K().fame || {})[key] || 0; return n ? G.Fame.add(kind, n) : 0; }
  function give(id) { if (R.hasItem && R.hasItem(id)) return true; return R.addItem ? R.addItem(id) !== false : false; }
  function has(id) { return !!(R.hasItem && R.hasItem(id)); }
  function drop(id) { if (R.removeItem) R.removeItem(id); }
  function trust(id, n) { if (n && G.Sponsor && G.SPONSOR && G.SPONSOR[id] && G.Sponsor.addTrust && G.Sponsor.rel) G.Sponsor.addTrust(G.Sponsor.rel(id), n); }
  function delhi(key) { trust('in_delhi', (K().trust || {})[key] || 0); }
  function hint(id) { if (G.Disc && G.DISC && G.DISC[id] && G.Disc.foundByMe && !G.Disc.foundByMe(id) && G.Disc.addHint) G.Disc.addHint(id, 'lead:ulama'); }
  function nation() { var p = S().player || {}; return p.nation || ''; }
  function sideOf(b) { return b.lean === 'crown' ? 'crown' : b.lean === 'ulama' ? 'ulama' : 'none'; }

  // ================================================================ 소식 (만난 사람만 — 천문대 철거는 이스탄불을 본 사람에게도)
  UL.daily = function () {
    var b = st(), out = []; if (!b) return out;
    var t = today(), told = b.told, met = !!b.met;
    function news(key, ok, icon, text) { if (!told[key] && t >= NEWS_AT[key] && ok) { told[key] = 1; out.push({ icon: icon, history: true, text: text }); } }
    news('ismail2', met, 'skull', '【카즈빈의 샤】 사파비의 샤 이스마일 2세가 즉위한 지 한 해 남짓 만에 갑자기 숨졌다. 그는 금요 설교에서 앞선 칼리프들을 저주하는 관습을 누그러뜨리려다 시아파 학자들과 키질바시 장수들의 미움을 샀다고 한다. 페르시아에서는 학자들이 왕좌 곁에 단단히 섰다.');
    news('khutba', met && !b.mahzar, 'pray', '【설교단의 황제】 파테푸르 시크리의 금요 사원에서 황제 아크바르가 몸소 설교단에 올라 시인 파이지가 지은 시를 읊었다. 그러나 세 줄을 읽고 떨리는 목소리로 내려왔다고 한다. 설교는 본디 이맘의 일이다.');
    news('mahzar', met && !b.mahzar, 'scroll', '【마흐자르】 파테푸르 시크리의 학자들이 문서 하나에 도장을 찍었다. 「법학자들의 해석이 갈릴 때, 정의로운 이맘인 황제가 그 가운데 하나를 고르고, 백성에게 이로운 명을 내리면 모두가 따라야 한다.」 셰이훌이슬람 마흐둠 울물크와 종교 대신 압둔 나비도 서명했다.');
    news('observatory', met || b.star, 'castle', '【갈라타의 천문대】 이스탄불에서 술탄 무라드 3세가 타키 앗딘의 천문대를 허물라고 명했다. 셰이훌이슬람이 「하늘의 비밀을 엿보는 자리는 재앙을 부른다 — 꼬리별 뒤의 역병과 패전을 보라」고 아뢰었다고 한다. 술탄은 제 학자의 손을 들어 주었다.' + (b.star === 'gift' ? ' 그대가 건넨 관측 기록은 그 돌무더기 아래에 묻혔다.' : ''));
    news('jesuits', met && b.fathers !== 'done', 'church', '【검은 옷의 신부들】 고아에서 떠난 예수회 신부 로돌포 아콰비바 일행이 파테푸르 시크리에 닿았다. 황제는 그들을 예배당에 불러 울라마와 마주 앉혔다. 신부들은 여덟 권짜리 다국어 성서를 바쳤다고 한다.');
    news('fatwa', met, 'flag', '【자운푸르의 파트와】 자운푸르의 카지 물라 무함마드 야즈디가 「황제는 신앙을 버렸으니 그에게 맞서는 것은 옳다」는 파트와를 내렸다. 벵골과 비하르의 장수들이 들고일어나 카불의 미르자 하킴을 황제로 받들겠다고 한다.' + (b.lean === 'ulama' ? ' …마흐둠 울물크가 말했던 「학생들의 침」이 칼이 되었다.' : ''));
    news('kabul', met, 'castle', '【카불 입성】 황제 아크바르가 몸소 군대를 이끌고 인더스강을 건너 카불에 들어갔다. 미르자 하킴은 산으로 달아났다가 용서를 빌었다. 파트와를 내린 카지들은 야무나강을 건너는 배에서 「사고로」 물에 빠졌다는 소문이다.');
    news('back', met && b.hajj !== 'no', 'scroll', '【두 노학자의 귀환】 메카에서 돌아온 마흐둠 울물크가 구자라트에서 숨을 거두었다. 압둔 나비는 파테푸르 시크리로 불려 와 황제 앞에서 셈을 따지게 되었고, 감옥에 갇혔다.' + (b.hajj === 'done' ? ' 그대의 배에서 「오늘은 너그러워도 내일은 모른다」고 하던 그 말이 맞았다.' : ''));
    news('akbarDies', met && !(S().sirhindi && S().sirhindi.met), 'skull',   // 시르힌디 사건을 만난 사람에게는 그쪽 소식이 뜬다 (js/systems/sirhindi.js)
      '【아크바르의 죽음】 황제 아크바르가 아그라에서 세상을 떠났다. 그를 이은 자한기르는 즉위하기 전 귀족들에게 「이슬람의 법을 지키겠다」고 맹세했다고 한다. 칼은 거두어졌지만, 황제와 학자 사이의 저울은 다시 움직이기 시작했다.');
    return out;
  };

  // ================================================================ ① 목요일 밤의 예배당 (1575.3~1579.6.25, 파테푸르 시크리)
  function houseOpen() { var b = st(), t = today(); return !!(b && !b.house && at(SIKRI) && t >= D.houseFrom && t <= D.houseTo); }
  async function house() {
    var b = st(), t = today(); b.met = 1; b.house = 1;
    await withPic('ul_house', '목요일 밤의 예배당', function () { return play([
      [null, '파테푸르 시크리, 붉은 사암 궁전 뜰의 예배당(이바다트 하나). 목요일 해가 지면 등불 수백 개가 켜진다. 동쪽에는 귀족들, 서쪽에는 예언자의 자손들, 남쪽에는 울라마(법학자)들, 북쪽에는 수피들이 줄지어 앉았다.'],
      ['ul_akbar', '바다를 건너온 손님이로군. 앉으시오. 나는 글을 읽지 못하오 — 그래서 듣는다. 오늘 밤에도 이 나라에서 가장 많이 배운 사람들이 하느님의 법을 이야기할 것이오.'],
      ['ul_abdunnabi', '셰이훌이슬람께서는 해마다 섣달이 오면 재산을 부인께 넘겼다가 새해에 도로 받으신다지요. 자카트(가난한 이에게 내는 몫)를 한 푼도 안 내려고. 그것이 「나라의 스승」께서 가르치는 법입니까?'],
      ['ul_makhdum', t >= 15780101 ? '말조심하시오, 사드르. 마투라의 브라만을 「예언자를 모독했다」며 목 벤 것은 누구요? 폐하께서 망설이시는 틈에 칼부터 내린 그대야말로 피 묻은 법학자요!'
        : '말조심하시오, 사드르. 그대 밑의 관리들이 성직자 땅을 나눠 주며 뇌물을 받는다는 이야기는 온 아그라가 다 아오. 그대야말로 법을 팔아먹는 사람이오!'],
      ['ul_badauni', '(제독 곁에서 작게) …저 두 분이 이렇게 서로의 수염을 잡아 뜯는 동안, 폐하의 눈빛이 해마다 식어 가오. 울라마가 스스로 제 무덤을 파는 거요.'],
      ['ul_abulfazl', '(반대편에서 웃으며) 바다의 손님, 잘 보시오. 학자가 열이면 답도 열이오. 그렇다면 누가 그 열 가운데 하나를 골라야 하겠소?'],
      ['ul_akbar', '(손을 들어 두 사람을 멈추고 제독을 돌아본다) 그대에게 묻겠소. 그대의 나라에서는 왕과 사제 가운데 누가 위에 서 있소?']
    ]); });
    var n = nation(), y = S().date.y;
    var crownLine = n === 'EN' && y >= 1534 ? '잉글랜드의 왕은 교회의 머리이기도 합니다. 주교도 왕이 고릅니다.'
      : (n === 'ES' || n === 'PT') ? '로마 교황께서 저희 왕께 주교를 고를 권리를 내리셨습니다. 바다 건너 교회는 모두 왕이 세웁니다.'
      : '저희 왕은 하느님께 관을 받았다 하니, 땅 위에서는 그 누구에게도 무릎 꿇지 않습니다.';
    var v = await UI.ask('황제 아크바르의 물음 — 왕과 사제 가운데 누가 위인가?', [
      { label: '「왕이 위입니다」 — ' + crownLine, value: 'crown', icon: 'crown' },
      { label: '「하느님의 법이 위입니다. 사제는 그 법을 지키고, 왕도 그 법 아래 있습니다」', value: 'ulama', icon: 'pray' },
      { label: '「서로 다투는 동안에는 백성이 편합니다」', value: 'both', icon: 'people' }], me());
    b.lean = v;
    if (v === 'crown') await play([['ul_abulfazl', '(무릎을 치며) 들으셨습니까, 폐하! 바다 저편의 왕들도 그렇게 합니다.'], ['ul_makhdum', '(차갑게) 프랑크의 왕들이 무엇을 하든 우리에게는 쿠란과 하디스가 있소. 이방인의 풍습으로 법을 재지 마시오.'], ['ul_akbar', '…흥미롭군. 아불 파즐, 그 프랑크 왕들 이야기를 더 알아 오너라.']]);
    else if (v === 'ulama') await play([['ul_makhdum', '(처음으로 고개를 끄덕이며) 이방인이 오늘 밤 이 방에서 가장 바른 말을 하는군.'], ['ul_akbar', '하느님의 법이라… 그런데 그 법을 말하는 자가 저렇게 둘로 갈라져 서로를 이단이라 부르면, 나는 누구의 하느님의 법을 따라야 하오?'], ['ul_badauni', '(작게) …폐하께서 저 물음을 묻기 시작하셨다는 게 가장 무서운 일이오.']]);
    else await play([['ul_akbar', '(크게 웃으며) 하하! 비르발이 들었으면 그대를 사위로 삼으려 했겠군. 그렇다, 사자 두 마리가 싸우는 동안 사슴은 풀을 뜯지.'], ['ul_abulfazl', '…그러나 폐하, 사자가 지치면 사슴을 먹습니다.']]);
    var so = fame('so', 'house');
    log('파테푸르 시크리의 예배당에서 목요일 밤의 토론을 보았다. 황제 아크바르가 「왕과 사제 가운데 누가 위인가」를 물었다. (사교 명성 +' + so + ')');
    hint('ds_704');
    refresh();
  }

  // ================================================================ ② 무오류 칙령 (1579.6.26~12.31, 파테푸르 시크리)
  function mahzarOpen() { var b = st(), t = today(); return !!(b && !b.mahzar && at(SIKRI) && t >= D.mahzarFrom && t <= D.mahzarTo); }
  async function mahzar() {
    var b = st(), t = today(), signed = t >= D.signed; b.met = 1; b.mahzar = 1;
    await withPic('ul_mahzar', '무오류 칙령 (1579)', function () { return play([
      [null, '파테푸르 시크리의 금요 사원. 지난 금요일 황제가 몸소 설교단에 올라 시를 읊다가, 세 줄 만에 목소리가 떨려 내려왔다고 사람들이 수군거린다. 설교는 본디 이맘의 일이다.'],
      ['ul_mubarak', '(문서를 펼치며) 오래 생각한 끝에 적었소. 「종교의 일에서 법학자들의 해석이 서로 갈릴 때, 정의로운 이맘이신 폐하께서 그 가운데 백성에게 이로운 것을 고르신다. 또 쿠란에 어긋나지 않는 한, 폐하께서 새로 내리는 명은 모두가 따라야 한다.」'],
      ['ul_abulfazl', '아버지께서는 저 두 분에게 이단으로 몰려 집을 버리고 숨어 다니셨소. 이제 판결하는 자리는 학자의 터번이 아니라 왕관에 있소.'],
      [null, signed ? '문서 아래에 도장이 줄줄이 찍혀 있다. 셰이훌이슬람 마흐둠 울물크와 종교 대신 압둔 나비의 이름도 보인다. 두 사람의 도장은 다른 것보다 조금 흐리다.'
        : '학자들이 차례로 불려 들어간다. 셰이훌이슬람 마흐둠 울물크와 종교 대신 압둔 나비의 차례는 아직이다. 문 밖에서 두 사람이 처음으로 같은 표정을 짓고 있다.'],
      [null, '그날 밤, 사람 하나가 제독의 숙소 문을 두드린다. 흰 터번의 노인이다.'],
      ['ul_makhdum', signed ? '…나는 서명했소. 손으로는. 서명하지 않았다면 내일 아침 코끼리 길로 메카에 가는 몸이 되었겠지. 서명하고도 그리될지 모르오. 학생들은 내 얼굴에 침을 뱉을 테고.'
        : '도장을 찍지 않으면 나는 내일 아침 「순례」를 떠날 거요. 찍으면 내 학생들이 내 얼굴에 침을 뱉겠지. 이방인이여, 그대 나라 사제들은 이럴 때 어찌하오?'],
      ['ul_makhdum', '그대는 황제의 귀를 가진 손님이오. 황제가 법 위에 서면, 오늘은 너그러운 황제라도 내일은 아무도 모르오. …그 말을 전해 줄 수 있겠소?']
    ]); });
    var v = await UI.ask('무오류 칙령 — 제독은 무엇을 하겠는가?', [
      { label: '황제 편 — 「학자들이 서로 이단이라 부르니, 판결할 사람이 있어야 합니다」', value: 'crown', icon: 'crown' },
      { label: '노학자 편 — 황제께 그 말을 전한다', value: 'ulama', icon: 'scroll' },
      { label: '「외국 상인은 남의 나라 법에 끼어들지 않소」', value: 'none' }], me());
    var k = K();
    if (v === 'crown') {
      b.lean = 'crown'; delhi('crown');
      await play([['ul_makhdum', '…그렇군. 그대도 바람이 부는 쪽에 서는군. 탓하지 않소. 나도 평생 그렇게 살았으니.'], ['ul_akbar', '바다의 손님이 무엇이라 했는지 아불 파즐에게 들었소. 바다 건너 왕들도 그렇게 한다니, 내가 하늘 아래 홀로 고집을 부리는 건 아니로군.']]);
    } else if (v === 'ulama') {
      b.lean = 'ulama'; delhi('ulama');
      await play([['P', '폐하, 셰이훌이슬람께서 이렇게 말씀하셨습니다. 「황제가 법 위에 서면, 오늘은 너그러워도 내일은 아무도 모른다.」'],
        ['ul_akbar', '(한참 말이 없다가) …그 늙은이가 바다의 손님 입을 빌렸군. 그런데 그 「법」이 마투라의 브라만을 목 베었소. 그 「법」이 학자 열에 답 열을 냈소. 나는 그 열 가운데 하나를 고르겠다는 것뿐이오.'],
        ['ul_badauni', '(복도에서 제독의 소매를 잡으며) 용감한 말이었소. 이 궁정에서 그 말을 한 사람은 그대가 처음이오. 나는… 내 공책에만 적소.']]);
    } else {
      b.lean = b.lean || 'none';
      await play([['ul_makhdum', '…장사꾼답군. 물건은 팔아도 말은 팔지 않는다. 그것도 지혜요.']]);
    }
    var so = fame('so', 'mahzar');
    log('1579년 파테푸르 시크리 — 학자들이 황제 아크바르의 「마흐자르(무오류 칙령)」에 도장을 찍었다. 제독은 ' + (v === 'crown' ? '황제의 편에 섰다' : v === 'ulama' ? '셰이훌이슬람의 말을 황제에게 전했다' : '끼어들지 않았다') + '. (사교 명성 +' + so + ')');
    // 두 학자의 「순례」
    await play([
      ['ul_akbar', '그 두 사람은 오래 이 나라를 위해 일했소. 이제 하느님의 집에 가서 쉬게 하겠소. 메카로 — 길게, 아주 길게 순례하라고.'],
      ['ul_akbar', '바다의 손님, 그대 배는 아라비아까지 가오? 구자라트의 순례선은 포르투갈 사람들의 통행증(카르타즈)이 있어야 바다에 나간다지. 그대가 두 사람을 메카까지 모셔 주시오. 뱃삯은 내 금고에서 넉넉히 치르겠소.']
    ]);
    var h = await UI.ask('두 노학자를 메카까지 모시겠는가? (1580년 말까지 — 뱃삯 금화 ' + U.num(k.hajjGold || 3000) + '닢)', [
      { label: '모신다 — 「순례 허가장」을 받는다', value: 'take', icon: 'ship' },
      { label: '「제 배에는 자리가 없습니다」', value: 'no' }], me());
    if (h === 'take' && give('ul_hajj')) {
      b.hajj = 'carry';
      UI.toast('순례 허가장 — 1580년 말까지 메카로 두 노학자를', 'scroll', 5600);
      log('황제 아크바르가 마흐둠 울물크와 압둔 나비의 메카 순례 뱃길을 맡겼다. 1580년 말까지 메카로.');
    } else b.hajj = 'no';
    refresh();
  }

  // ================================================================ ③ 고아의 사절 (1579.9.1~11.16, 고아)
  function envoyOpen() { var b = st(), t = today(); return !!(b && !b.fathers && at(GOA) && t >= D.envoyFrom && t <= D.envoyTo); }
  async function envoy() {
    var b = st(); b.met = 1;
    await withPic('ul_goa', '고아의 사절 (1579)', function () { return play([
      [null, '고아 대성당 앞 광장. 무굴 차림의 사람들이 코끼리 대신 말 수십 필을 끌고 와 사람들을 모았다. 맨 앞의 사절이 비단에 싼 편지를 부왕청 서기에게 건넨다.'],
      [ENVOY, '세상의 왕 중의 왕, 잘랄 웃딘 아크바르 파디샤께서 고아의 성직자들에게 이르신다. 「학식 있는 신부 둘을 보내 주시오. 율법서와 복음서를 가지고. 내 궁정의 학자들과 마주 앉아 이야기하게.」'],
      ['ul_acquaviva', '(맨발에 가까운 낡은 신을 신은 젊은 신부가 앞으로 나온다) 저는 로돌포 아콰비바입니다. 주께서 문을 여셨습니다. 무굴의 황제가 세례를 받는다면, 그 나라 온 백성이 함께 받을 겁니다!'],
      ['F', '(작게) 제독, 저 신부님은 꿈이 너무 크군요. 그런데 그 황제는 자기 학자들과도 싸우는 중이라던데요.'],
      [ENVOY, '육로는 우기 끝이라 길이 진창이오. 바다로 구자라트 해안까지 신부님들을 모셔 줄 배를 찾고 있소. 거기서부터는 우리가 말로 모시겠소.']
    ]); });
    var v = await UI.ask('예수회 신부들을 디우까지 태우겠는가? (1580년 1월 말까지)', [
      { label: '태운다 — 「신부들의 초청장」을 받는다', value: 'take', icon: 'ship' },
      { label: '사양한다', value: 'no' }], me());
    if (v === 'take' && give('ul_fathers')) {
      b.fathers = 'carry';
      await play([['ul_acquaviva', '고맙습니다, 선장님. 우리 짐은 가볍습니다. 옷 몇 벌, 그리고 안트베르펜에서 찍은 여덟 권짜리 성서 — 히브리어·그리스어·라틴어·아람어로 나란히 적은 책이지요. 황제께 드릴 겁니다.']]);
      UI.toast('신부들의 초청장 — 1580년 1월 말까지 디우에', 'church', 5600);
      log('고아에서 무굴 황제의 사절을 만났다. 예수회 신부 로돌포 아콰비바 일행을 디우까지 태우기로 했다.');
    } else { b.fathers = 'no'; log('고아에서 무굴 황제의 사절이 예수회 신부들을 태울 배를 찾는 것을 보았다.'); }
    refresh();
  }
  function fathersOpen() { var b = st(); return !!(b && b.fathers === 'carry' && at(DIU) && today() <= D.fathersTo && has('ul_fathers')); }
  async function fathersLand() {
    var b = st(), s = S(), k = K(); drop('ul_fathers'); b.fathers = 'done';
    await play([
      [null, '디우의 부두. 무굴의 기병 열둘이 말을 세우고 기다리고 있다. 신부들이 검은 옷자락을 걷고 뭍에 오른다.'],
      ['ul_acquaviva', '여기서부터 마흔 날 넘게 말을 타야 한답니다. …선장님, 저 너머에서 무엇이 기다리든, 우리는 이야기하러 갑니다. 칼이 아니라 말로요. 그 황제도 그걸 바란다지요.'],
      [ENVOY, '바다의 손님, 파디샤께서 그대의 이름을 들으실 거요.']
    ]);
    s.player.gold += k.fathersGold || 1500; trust('pt_india', (k.trust || {}).fathers || 0); delhi('fathers');
    var so = fame('so', 'fathers');
    log('예수회 신부 로돌포 아콰비바 일행을 디우에 내려 주었다. 신부들은 무굴의 기병을 따라 파테푸르 시크리로 떠났다. (금화 +' + U.num(k.fathersGold || 1500) + ' · 사교 명성 +' + so + ')');
    UI.toast('신부들을 디우에 — 금화 +' + U.num(k.fathersGold || 1500), 'coin', 4800);
    hint('ds_704');
    refresh();
  }

  // ================================================================ ③ 디우의 두 노학자 (1580.1~6) · 메카 (1580년 말까지)
  function diuOpen() { var b = st(), t = today(); return !!(b && !b.hajj && !b.diuAsk && at(DIU) && t >= D.diuFrom && t <= D.diuTo); }
  async function diuAsk() {
    var b = st(), k = K(); b.met = 1; b.diuAsk = 1;
    await play([
      [null, '디우의 부두. 흰 터번의 노인 둘이 서로 등을 돌린 채 짐 더미 양쪽 끝에 앉아 있다. 둘 사이에 황제의 옥새가 찍힌 순례 허가장이 놓여 있다.'],
      [QUAY, '무굴 궁정의 가장 큰 학자 두 분이오. 셰이훌이슬람과 종교 대신. 황제께서 메카로 「순례」를 보내셨다는데… 포르투갈 통행증이 늦어 배를 못 구하고 있소. 둘이 한 배에 타는 것도 싫어하고.'],
      ['ul_abdunnabi', '이방인의 배라도 좋소. 저 사람과 다른 갑판이라면.'],
      ['ul_makhdum', '…같은 바다요, 사드르. 같은 황제에게 쫓겨났고.']
    ]);
    var h = await UI.ask('두 노학자를 메카까지 모시겠는가? (1580년 말까지 — 뱃삯 금화 ' + U.num(k.hajjGold || 3000) + '닢)', [
      { label: '모신다 — 「순례 허가장」을 받는다', value: 'take', icon: 'ship' },
      { label: '「제 배에는 자리가 없습니다」', value: 'no' }], me());
    if (h === 'take' && give('ul_hajj')) { b.hajj = 'carry'; UI.toast('순례 허가장 — 1580년 말까지 메카로 두 노학자를', 'scroll', 5600); log('디우에서 무굴의 두 노학자 마흐둠 울물크와 압둔 나비를 메카까지 모시기로 했다.'); }
    else b.hajj = 'no';
    refresh();
  }
  function meccaOpen() { var b = st(); return !!(b && b.hajj === 'carry' && at(MECCA) && today() <= D.hajjTo && has('ul_hajj')); }
  async function mecca() {
    var b = st(), s = S(), k = K(); drop('ul_hajj'); b.hajj = 'done';
    await withPic('ul_mecca', '메카 (1580)', function () { return play([
      [null, '메카. 카바를 둘러싼 흰 옷의 순례자들 사이로 두 노인이 천천히 걸어 들어간다. 바닷길 내내 서로 한마디도 나누지 않던 두 사람이다.'],
      ['ul_abdunnabi', '여기서는 파디샤가 명을 내리지 못하오. 메카의 샤리프와 학자들에게 알리겠소 — 힌두스탄의 황제가 설교단에 오르고, 해에 절하고, 학자를 내쫓았다고.'],
      ['ul_makhdum', '…나는 서명했소, 사드르. 그대도. 손으로. 하느님 앞에서 그 손을 어찌 씻겠소.'],
      ['ul_makhdum', '(제독을 돌아보며) 바다의 손님, 배 위에서 우리는 처음으로 같은 별을 보았소. 학자가 둘로 갈라지면 왕이 그 사이에 앉는다 — 내가 그걸 너무 늦게 알았소.']
    ]); });
    s.player.gold += k.hajjGold || 3000; delhi('hajj');
    var so = fame('so', 'hajj'), extra = '';
    if (sideOf(b) === 'ulama' || b.lean === 'both') {
      if (give('ul_fiqh')) { extra = ' · 노학자의 법학 필사본'; await play([['ul_makhdum', '이걸 가져가시오. 내 손으로 옮겨 적은 법학서요. 여백에 한 줄 적어 두었소. 그대가 황제에게 전해 주었던 그 말이오.']]); }
      var so2 = fame('so', 'ulama'); so += so2;
    }
    log('1580년 메카 — 무굴의 두 노학자 마흐둠 울물크와 압둔 나비를 순례지에 모셨다. (뱃삯 금화 +' + U.num(k.hajjGold || 3000) + ' · 사교 명성 +' + so + extra + ')');
    UI.toast('두 노학자를 메카에 — 금화 +' + U.num(k.hajjGold || 3000) + extra, 'coin', 5200);
    refresh();
  }
  // 날을 놓쳤다 — 다른 배가 모셨다
  function missed() {
    var b = st(), t = today(); if (!b) return;
    if (b.fathers === 'carry' && t > D.fathersTo) { b.fathers = 'late'; drop('ul_fathers'); log('예수회 신부들은 기다리다 못해 포르투갈 상선을 얻어 타고 수라트로 떠났다.'); }
    if (b.hajj === 'carry' && t > D.hajjTo) { b.hajj = 'late'; drop('ul_hajj'); log('무굴의 두 노학자는 기다리다 못해 구자라트의 순례선을 얻어 타고 메카로 떠났다.'); }
  }

  // ================================================================ ④ 별을 보는 탑 (1577.11~1580.1.21, 이스탄불)
  function starOpen() { var b = st(), t = today(); return !!(b && !b.star && at(ISTANBUL) && t >= D.starFrom && t <= D.starTo); }
  async function star() {
    var b = st(), t = today(); b.met = 1;
    await withPic('ul_observatory', '갈라타의 천문대', function () { return play([
      [null, '이스탄불 갈라타 언덕 꼭대기. 돌탑 둘레에 사람 키 몇 배나 되는 놋쇠 고리와 나무 사분의가 늘어서 있다. 서른 명 남짓한 계산수들이 등불 아래에서 숫자를 적는다.'],
      ['ul_taqi', '바다의 선장이시오? 반갑소. 나는 타키 앗딘, 술탄 폐하의 천문학자장이오. 사마르칸트의 울루그 벡 천문대 이래 이만한 관측소는 없었소. 저 기계 시계를 보시오 — 별이 지나는 때를 초까지 잽니다.'],
      ['ul_taqi', t < 15780601 ? '지난 11월에 서쪽 하늘에 꼬리가 하늘 반을 덮는 별이 떴소. 나는 폐하께 「이 별은 동쪽 페르시아를 이기는 승리의 징조」라고 아뢰었지.'
        : '재작년 꼬리별이 뜬 뒤 나는 폐하께 「페르시아를 이기는 징조」라고 아뢰었소. 그런데 원정은 길어지고, 도성에는 역병이 돌고, 대신들이 차례로 죽었소. …사람들이 이 탑을 손가락질하오.'],
      ['ul_seyh', '(계단 아래에서 올라오며) 타키 앗딘, 하늘의 비밀은 하느님의 것이오. 별자리를 재는 일은 점쟁이의 일이고, 이 탑이 선 뒤로 도성에 재앙이 끊이지 않았소. 셰이훌이슬람으로서 폐하께 아뢸 말이 있소.'],
      [STUDENT, '(제독에게 작게) 셰이훌이슬람께서 오시는 날이면 선생님이 밤새 잠을 못 주무세요. 술탄께서도 요즘은 그분 말씀을 들으신다는데…'],
      ['ul_taqi', '선장, 그대들은 바다에서 별을 보고 길을 찾지요. 그대 배의 관측 기록이 있다면 보여 주겠소? 남쪽 바다의 별은 우리가 볼 수 없소.']
    ]); });
    var v = await UI.ask('갈라타의 천문대 — 어떻게 하겠는가?', [
      { label: '배의 관측 기록을 타키 앗딘에게 건넨다', value: 'gift', icon: 'compass' },
      { label: '셰이훌이슬람의 말을 듣는다', value: 'seyh', icon: 'pray' },
      { label: '인사하고 언덕을 내려간다', value: 'leave' }], me());
    b.star = v;
    if (v === 'gift') {
      give('ul_zij'); var ex = fame('ex', 'star');
      await play([['ul_taqi', '(기록을 넘기며 눈을 빛낸다) 남십자… 이 별이 수평선에서 이만큼 높다고? 고맙소! 이건 내 관측표 한 장이오. 꼬리별이 지나간 자리를 날마다 찍었소. 이 탑이 언제까지 서 있을지 모르니, 바다 위에서 간직해 주시오.']]);
      log('이스탄불 갈라타의 천문대에서 타키 앗딘에게 배의 관측 기록을 건넸다. 「타키 앗딘의 관측표 한 장」을 받았다. (발견 명성 +' + ex + ')');
    } else if (v === 'seyh') {
      var so = fame('so', 'seyh');
      await play([['ul_seyh', '이방인이여, 그대 나라에서도 교회가 별을 재는 자를 의심하지 않소? 하늘을 재는 것과 하늘을 재판하는 것은 한 걸음 차이요. 학자가 그 걸음을 막지 않으면 누가 막겠소.'],
        ['ul_seyh', '술탄께서는 법을 만드시오(카눈). 그러나 그 법이 샤리아에 맞는지 말하는 것은 우리요. 그래서 이 제국이 이백 년을 버텼소.']]);
      log('이스탄불에서 셰이훌이슬람에게 갈라타 천문대에 대한 이야기를 들었다. (사교 명성 +' + so + ')');
    } else log('이스탄불 갈라타 언덕에서 타키 앗딘의 천문대를 보았다.');
    hint('ds_460');
    refresh();
  }

  // ================================================================ ⑤ 신의 하나됨 (1582~1585.8 파테푸르 시크리 · 1585.9~1590 라호르)
  function godCity() { var t = today(); return t <= D.sikriTo ? SIKRI : LAHORE; }
  function godOpen() { var b = st(), t = today(); return !!(b && !b.god && t >= D.godFrom && t <= D.godTo && at(godCity())); }
  async function god() {
    var b = st(), t = today(), lahore = godCity() === LAHORE; b.met = 1;
    var lines = [
      [null, lahore ? '라호르 성. 황제의 궁정은 서북쪽 국경을 지키러 이곳으로 옮겨 왔다. 새벽, 성벽 위 발코니에 황제가 나와 해를 바라보고, 아래 뜰의 사람들이 그 얼굴을 보며 하루를 시작한다.'
        : '파테푸르 시크리. 예배당의 등불은 꺼졌고, 목요일 밤의 토론은 더 열리지 않는다. 새벽, 황제가 발코니에 나와 해를 바라보고, 아래 뜰의 사람들이 그 얼굴을 보며 하루를 시작한다.'],
      ['ul_abulfazl', '오셨군, 바다의 손님. 폐하께서는 이제 「신의 하나됨(타우히드 일라히)」의 제자를 받으시오. 새 종교라고들 수군대지만, 실은 폐하께 목숨과 재산과 명예와 믿음을 바치겠다는 맹세요. 제자는 열여덟 명 남짓뿐이오.'],
      ['ul_badauni', '(복도 끝에서, 낮게) 열여덟 명. 그리고 수천의 학자가 등을 돌렸소. 자운푸르의 파트와를, 벵골의 반란을 기억하시오. 폐하는 칼로 이겼지만… 이 궁정에서 기도하는 사람은 이제 몰래 기도하오.']
    ];
    if (b.fathers === 'done' || b.fathers === 'late') lines.push(['ul_akbar', b.fathers === 'done' ? '그대가 태워 온 신부들이 내게 성모의 그림을 주었소. 나는 그 그림 앞에 절했지. 그런데 그들이 「무함마드는 거짓 예언자」라 하자 학자들이 칼을 뽑으려 했소. 불 속을 걸어 누가 옳은지 보자 했더니 신부들도 물러서더군. 결국 그들도 자기 답 하나만 옳다고 하오.' : '고아에서 온 신부들은 끝내 자기 답 하나만 옳다고 했소. 그것은 학자들과 다를 바 없었지.']);
    if (b.hajj === 'done') lines.push(['ul_akbar', '그대가 두 늙은이를 메카에 모셨다지. 마흐둠은 돌아오는 길에 죽었고, 압둔 나비는 메카에서 나를 헐뜯다 돌아와 셈을 따지는 중이오. …한 배가 신부들을 데려오고 학자들을 데려갔으니, 그대 배는 이 나라의 저울추였구려.']);
    else if (b.hajj === 'late') lines.push(['ul_akbar', '그 두 늙은이는 결국 다른 배를 타고 메카로 갔소. 마흐둠은 돌아오는 길에 죽었고, 압둔 나비는 셈을 따지는 중이오.']);
    lines.push(['ul_abulfazl', '바다의 손님, 세 제국의 저울을 생각해 보시오. 룸(오스만)에서는 술탄이 셰이훌이슬람을 임명하지만, 그 셰이훌이슬람의 말 한마디에 술탄이 제 천문대를 허물었소.' + (b.star === 'gift' ? ' 그대가 거기 관측 기록을 두고 왔다지.' : '')]);
    lines.push(['ul_abulfazl', '카즈빈(사파비)에서는 샤가 레바논 산골의 시아파 학자들을 불러 나라의 믿음을 세웠고, 이제 그 학자들의 후손이 왕좌 곁에서 「숨은 이맘의 대리인」을 자처하오. 샤 이스마일 2세는 그들을 누르려다 한 해 만에 죽었지.']);
    lines.push(['ul_abulfazl', '그리고 여기 — 폐하께서는 그 저울을 아예 왕관 쪽으로 기울이셨소. 오래갈지는 하느님만 아시겠지.']);
    lines.push(['ul_akbar', b.lean === 'ulama' ? '그대는 늙은 마흐둠의 말을 내게 전했던 사람이지. 미워하지 않소. 내 곁에는 「아니오」라 말하는 사람이 너무 적으니. …그래도 묻겠소. 나의 제자가 되겠소?'
      : b.lean === 'crown' ? '바다 건너 왕들도 그렇게 한다던 그대 말을 기억하오. 그렇다면 그대도 나와 같은 길을 걷겠소? 나의 제자가 되겠소?'
      : '바다의 손님, 그대는 여러 나라의 신을 보았을 테지. 모두 하나의 빛이라고 나는 믿소. 나의 제자가 되겠소?']);
    await withPic('ul_tauhid', '신의 하나됨', function () { return play(lines); });
    var v = await UI.ask('황제 아크바르의 물음 — 「나의 제자가 되겠소?」', [
      { label: '제자가 된다 — 황제 앞에 터번(모자)을 벗어 놓는다', value: 'disciple', icon: 'crown' },
      { label: '「폐하, 저는 제 믿음을 지키겠습니다」', value: 'decline', icon: 'pray' }], me());
    b.god = v;
    var so = fame('so', 'god');
    if (v === 'disciple') {
      delhi('disciple'); var got = give('ul_shast');
      await play([['ul_akbar', '(제독의 모자를 손수 다시 씌워 주며) 「알라후 아크바르.」 하느님은 위대하다 — 내 이름과 같은 말이지. 학자들은 이 말로 나를 헐뜯는다오. 이 샤스트를 다시오. 그대는 오늘부터 내 사람이오.'],
        ['ul_badauni', '(멀리서, 공책에 무언가를 적는다)']]);
      log((lahore ? '라호르' : '파테푸르 시크리') + '에서 황제 아크바르의 「신의 하나됨」 제자가 되었다. ' + (got ? '「샤스트 — 황제의 작은 초상」을 받았다. ' : '') + '(사교 명성 +' + so + ' · 델리 궁정의 신뢰)');
      UI.toast(got ? '샤스트 — 황제의 작은 초상 · 델리 궁정의 신뢰' : '소지품이 가득 차 샤스트는 받지 못했다 · 델리 궁정의 신뢰', 'crown', 5600);
    } else {
      delhi('decline');
      await play([['ul_akbar', '(뜻밖에 웃으며) 암베르의 라자 만 싱도 똑같이 말했소. 「힌두는 힌두로, 무슬림은 무슬림으로 폐하를 섬기겠습니다.」 그는 지금도 내 가장 믿음직한 장수요. 억지로 얻은 제자는 제자가 아니지.'],
        ['ul_badauni', '(지나가며, 아주 작게) …잘하셨소.']]);
      log((lahore ? '라호르' : '파테푸르 시크리') + '에서 황제 아크바르가 「신의 하나됨」의 제자가 되라 했으나 정중히 사양했다. 황제는 웃으며 받아들였다. (사교 명성 +' + so + ')');
    }
    hint('ds_704');
    refresh();
  }

  // ================================================================ 도시에 들어설 때 (js/scenes/city.js) · 수첩
  var STEPS = [[fathersOpen, fathersLand], [meccaOpen, mecca], [diuOpen, diuAsk], [envoyOpen, envoy], [houseOpen, house], [mahzarOpen, mahzar], [starOpen, star], [godOpen, god]];
  var CITIES = [SIKRI, LAHORE, GOA, DIU, MECCA, ISTANBUL];
  UL.pending = function () {
    if (!S()) return false; var c = cityNow(); if (CITIES.indexOf(c) < 0) return false;
    missed();
    return STEPS.some(function (x) { return x[0](); });
  };
  UL.check = async function () {
    if (UL._busy) return false; UL._busy = true;
    try { for (var i = 0; i < STEPS.length; i++) if (STEPS[i][0]()) { await STEPS[i][1](); break; } } catch (e) { console.error(e); }
    UL._busy = false; refresh();
    return true;
  };
  UL.html = function () {
    var b = S() && S().ulama; if (!b) return '';
    var t = today(), li = [];
    if (b.fathers === 'carry' && t <= D.fathersTo) li.push('1580년 1월 말까지 디우로 — 예수회 신부들을 내려 준다');
    if (b.hajj === 'carry' && t <= D.hajjTo) li.push('1580년 말까지 메카로 — 무굴의 두 노학자를 모신다');
    if (!li.length) return '';
    return '<div class="sep"></div><h4 style="margin:0 0 8px">황제와 울라마 — 바닷길</h4><ul>' + li.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul>';
  };
  if (G.Court && G.Court.taskHtml && !G.Court._ulamaHtml) { G.Court._ulamaHtml = true; var th = G.Court.taskHtml; G.Court.taskHtml = function () { return th.apply(this, arguments) + UL.html(); }; }
  (function hookDaily() {
    var W = G.World; if (!W || W._ulama) return;
    W._ulama = true;
    var od = W.daily;
    W.daily = function () { var out = od.apply(this, arguments) || []; try { out = out.concat(UL.daily()); } catch (e) { console.error(e); } return out; };
  })();
  UL._t = { house: house, mahzar: mahzar, envoy: envoy, fathersLand: fathersLand, diuAsk: diuAsk, mecca: mecca, star: star, god: god };
})(window.G = window.G || {});
