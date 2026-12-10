/* 신비주의의 두 길 — 이븐 아라비의 무덤과 시르힌드의 셰이흐 (G.Sirhindi) 2026-12-10 사용자 요청 「신비주의 이벤트」
   16세기 말~17세기 초 인도의 신학자 아흐마드 시르힌디(1564~1624)는 이븐 아라비(1165~1240)의 「존재의 통일성(와흐다트 알 우주드)」을 비판하고,
   수피가 맛보는 하나 됨은 보는 이의 눈 속 일, 「보이는 것의 하나 됨(와흐다트 앗 슈후드)」이라 했다. 샤리아(율법)를 앞세운 신비주의다.
   역사는 바뀌지 않는다. 바뀌는 것은 제독이 어느 이야기를 듣고, 어떻게 대답했는가다. 어느 대답도 벌을 받지 않는다. (사람·물건: js/data/sirhindi.js)
   ■ 흐름
     ① 살리히야의 무덤 (1518~, 다마스쿠스 — 누구나): 셀림 1세가 지어 바친 이븐 아라비의 무덤. 무덤지기 데르비시가 「모든 것이 그분이다」와 파도·바다 이야기를 한다.
        금화 fususGold닢으로 『지혜의 보석』 사본(fusus_copy, 지력)을 사거나, 무덤에 희사하거나, 물러난다.
     ② 바키 빌라의 수도장 (1599~1603년 11월, 델리): 카불 출신 낙슈반디 스승 바키 빌라와, 순례 길에 들렀다 눌러앉은 서른다섯의 아흐마드.
        소리 없는 염송. 수도장에 희사할 수 있다.
     ③ 해와 별 (1604~1619년 5월, 델리 또는 라호르): 셰이흐가 뱃사람에게 묻는다 — 「해가 뜨면 별은 어떻게 되오?」
        별은 없다(우주드) / 가려 보이지 않을 뿐(슈후드 — 편지) / 해도와 바람(신학 theo단계 — 편지와 더 큰 명성) / 고개를 숙인다.
        그 뒤 「하메 우스트」와 「하메 아즈 우스트」, 「『보석』이 아니라 『말씀』」 이야기.
     ④ 괄리오르의 죄수 (1619년 6월~1620년 8월, 델리 — 셰이흐를 만난 사람만): 아들 무함마드 마숨이 감옥에 종이·먹·끼니를 넣을 돈을 청한다.
     소식 (만난 사람만): 바키 빌라의 죽음(1603.11) · 아크바르의 죽음(1605.10) · 괄리오르(1619) · 풀려남(1620, 도왔으면 명성) ·
           셰이흐의 죽음(1624.12.10, 두 길의 기념품을 다 지녔으면 명성)
   ■ 장면 그림 (없으면 건너뜀): images/legend-events/sirhindi_*.webp — images/legend-events/SIRHINDI_PROMPT.md
   ■ 저장: s.sirhindi = { dam, fusus, khan, met, talk, view: 'wujud'|'shuhud'|'none', jail: 'help'|'no', told: {} } — 없으면 새로 만든다(옛 저장 호환) */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var SH = G.Sirhindi = {};
  var DAMASCUS = 119, DELHI = 145, LAHORE = 146, PERSIAN = 6;
  var K = SH.K = {
    damFrom: 15180101, damTo: 17991231, khanFrom: 15990101, khanTo: 16031129,
    talkFrom: 16040101, talkTo: 16190531, jailFrom: 16190601, jailTo: 16200831,
    fususGold: 1500, alms: 100, khanGift: 500, jailGold: 800, theo: 2,
    fame: { fusus: 40, alms: 20, khanGift: 40, gone: 50, there: 100, chart: 140, jail: 60, free: 60, both: 50 }
  };
  function S() { return G.Game && G.Game.state; }
  function today() { return U.dateNum(S().date); }
  // 이미 지난 소식은 알린 것으로 친다 (옛 저장·늦게 시작한 판)
  var NEWS = ['baqi', 'akbar', 'jail', 'free', 'death'];
  var NEWS_AT = { baqi: 16031130, akbar: 16051027, jail: 16190615, free: 16200901, death: 16241210 };
  function st() {
    var s = S(); if (!s) return null;
    if (!s.sirhindi) {
      s.sirhindi = { told: {} };
      NEWS.forEach(function (k) { if (U.dateNum(s.date) > NEWS_AT[k]) s.sirhindi.told[k] = 1; });
    }
    s.sirhindi.told = s.sirhindi.told || {};
    return s.sirhindi;
  }
  function cityNow() { var s = S(); return s && s.loc && s.loc.mode === 'city' ? s.loc.city : null; }
  function H(id) { return G.Hist ? G.Hist.speaker(id) : { name: id, lang: 3 }; }
  function me() { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
  async function play(lines) { for (var i = 0; i < lines.length; i++) { var l = lines[i]; if (!l || !l[1]) continue; await UI.say(l[1], l[0] === 'P' ? me() : l[0] ? H(l[0]) : {}); } }
  function pic(key, title) { return G.FamEv && G.FamEv.showPic ? G.FamEv.showPic({ img: 'legend-events/' + key, title: title }) : { stop: function () { return Promise.resolve(); } }; }
  async function withPic(key, title, fn) { var pc = pic(key, title) || { stop: function () { return Promise.resolve(); } }; try { return await fn(); } finally { await pc.stop(); } }
  function refresh() { if (G.Game && G.Game.refreshHud) G.Game.refreshHud(); }
  function gold() { return S().player.gold || 0; }
  function pay(n) { S().player.gold = Math.max(0, gold() - n); }
  function fame(k, why) { var n = G.Fame.add('so', K.fame[k]); G.State.log(why + ' (사교 명성 +' + n + ')'); return n; }
  function has(id) { return (S().player.items || []).some(function (x) { return x.id === id; }); }
  /** 시르힌디를 만날 수 있는 도시 (③ 해와 별) */
  function talkCity(c) { return c === DELHI || c === LAHORE; }
  function theoOk() { return (R.skill ? R.skill('theo') : 0) >= K.theo; }
  function readsPersian() { return R.langBest ? R.langBest(PERSIAN).lv >= 1 : false; }

  // ================================================================ 날마다 — 소식 (만난 사람만)
  SH.daily = function () {
    var b = st(), out = []; if (!b || !b.met) return out;
    var t = today(), told = b.told;
    function news(key, ok, icon, text) { if (!told[key] && t >= NEWS_AT[key] && ok) { told[key] = 1; out.push({ icon: icon, history: true, text: text }); } }
    news('baqi', b.khan, 'skull', '【바키 빌라의 죽음】 델리 줌나 강가 수도장의 스승 흐와자 바키 빌라가 마흔 살에 세상을 떠났다. 겨우 몇 해 사이에 낙슈반디의 길을 힌두스탄에 뿌리내린 사람이었다. 제자들은 시르힌드의 아흐마드에게로 모인다.');
    news('akbar', true, 'scroll', '【아크바르의 죽음】 무굴 황제 아크바르가 아그라에서 세상을 떠났다. 모든 종교를 한자리에 모으려던 「모두와의 화해(술흐 이 쿨)」와 「신성한 믿음(딘 이 일라히)」도 그와 함께 저문다. 아들 살림이 「세상을 붙잡은 자」 자한기르라는 이름으로 즉위했다.');
    news('jail', true, 'castle', '【괄리오르】 자한기르 황제가 시르힌드의 셰이흐 아흐마드를 불러 괄리오르 성에 가두었다. 셰이흐의 편지 한 대목이 오만하다는 까닭이었다. 셰이흐는 감옥에서도 죄수들을 가르친다고 한다.');
    if (!told.free && t >= NEWS_AT.free) {
      told.free = 1;
      var tx = '【풀려난 셰이흐】 한 해 남짓 괄리오르 성에 갇혔던 셰이흐 아흐마드가 풀려났다. 황제는 그에게 옷과 돈을 내리고 한동안 군영에 머물게 했다.';
      if (b.jail === 'help') { var n = G.Fame.add('so', K.fame.free); tx += ' 셰이흐가 감옥에서 보낸 편지에 「바다 건너 손님이 넣어 준 종이에 쓴다」는 줄이 있었다는 이야기가 제독에게까지 들려왔다. (사교 명성 +' + n + ')'; }
      out.push({ icon: 'scroll', history: true, text: tx });
    }
    if (!told.death && t >= NEWS_AT.death) {
      told.death = 1;
      var tx2 = '【시르힌드의 셰이흐】 셰이흐 아흐마드 시르힌디가 고향 시르힌드에서 예순 살로 숨을 거두었다. 그가 남긴 편지 오백여 통은 『서간집(마크투바트)』으로 엮여 오스만에서 중앙아시아까지 읽힌다. 아들 무함마드 마숨이 가르침을 잇는다.';
      if (has('fusus_copy') && has('sirhindi_letter')) {
        var n2 = G.Fame.add('so', K.fame.both);
        tx2 += ' 제독의 짐에는 다마스쿠스의 『지혜의 보석』과 시르힌드의 편지가 나란히 있다. 하나는 「모든 것이 그분이다」, 하나는 「모든 것이 그분에게서 나왔다」 — 두 길을 다 들은 뱃사람은 드물다. (사교 명성 +' + n2 + ')';
      }
      out.push({ icon: 'skull', history: true, text: tx2 });
    }
    return out;
  };

  // ================================================================ ① 살리히야의 무덤 (1518~, 다마스쿠스)
  function damOpen() { var b = st(), t = today(); return !!(b && !b.dam && cityNow() === DAMASCUS && t >= K.damFrom && t <= K.damTo); }
  async function damascus() {
    var b = st(), t = today(), y = S().date.y; b.dam = 1;
    await withPic('sirhindi_tomb', '살리히야의 무덤', function () { return play([
      [null, '다마스쿠스 서북쪽 카시윤 산기슭의 살리히야. 오스만의 술탄 셀림이 이 도시를 얻은 뒤 지어 바친 모스크 곁에, 둥근 지붕을 인 작은 무덤이 있다. 돌계단을 내려가면 초록 천을 덮은 관 둘레에 기름등이 흔들린다.'],
      ['shamdervish', '여기 누운 분이 셰이흐 무히잇딘 이븐 아라비, 사람들은 「가장 큰 스승(셰이흐 알 아크바르)」이라 부르지. 안달루스의 무르시아에서 나서 메카를 거쳐, ' + (y - 1240) + '년 전에 이 다마스쿠스에서 숨을 거두셨소.'],
      ['shamdervish', '셰이흐께서는 말씀하셨소. 참으로 있는 것은 오직 하나, 하느님의 있음뿐이라고. 바다를 보시오. 파도가 일고 거품이 일지만, 파도가 바다 말고 다른 무엇이오? 우리도, 저 등불도, 그대의 배도 그 바다의 파도라오.'],
      ['shamdervish', '뒷사람들은 이 가르침을 「존재의 통일성(와흐다트 알 우주드)」이라 부르지. 셰이흐께서 손수 붙인 이름은 아니지만. 페르시아 말로는 한마디요 — 「하메 우스트」, 모든 것이 그분이다.'],
      t >= 16100101 ? ['shamdervish', '…헌데 힌두스탄의 시르힌드라는 고을에 셰이흐의 말을 반박하는 학자가 났다더군. 인도 상인들 편에 그런 소문이 오오.'] : null,
      t >= 16100101 && b.view === 'shuhud' ? ['P', '그 학자를 만나 보았습니다. 해가 뜨면 별이 보이지 않을 뿐, 사라진 게 아니라고 하더군요.'] : null,
      t >= 16100101 && b.view === 'shuhud' ? ['shamdervish', '허허, 별이라. 그 사람도 셰이흐를 큰 성자라 부른다지. 다투는 듯해도 둘 다 같은 해를 쳐다보는 게요.'] : null
    ]); });
    var v = await UI.ask('무덤지기가 품에 안은 두꺼운 사본을 쓰다듬는다. 「셰이흐의 『지혜의 보석』이오. 밤마다 한 장씩 베껴 두었지.」', [
      { label: '사본을 산다 — 금화 ' + U.num(K.fususGold) + '닢', value: 'buy', icon: 'scroll', dis: gold() < K.fususGold },
      { label: '무덤에 희사한다 — 금화 ' + U.num(K.alms) + '닢', value: 'alms', icon: 'coin', dis: gold() < K.alms },
      { label: '고개를 숙이고 물러난다', value: 'leave' }], me());
    if (v === 'buy' && gold() >= K.fususGold) {
      if (R.addItem('fusus_copy') === false) { await play([['shamdervish', '그대 짐이 가득 찼구려. 책이 들어갈 자리를 비우고 다시 오시오.']]); b.dam = 0; return; }
      pay(K.fususGold); b.fusus = 1;
      await play([['shamdervish', '첫 장 여백에 내 말을 하나 적어 두었소. 바다에서 파도를 볼 때마다 펴 보시오.']]);
      fame('fusus', '다마스쿠스 살리히야에서 이븐 아라비의 무덤을 찾고 『지혜의 보석』 사본을 얻었다.');
      UI.toast('『지혜의 보석』 사본 — 지력 +' + (G.ITEM.fusus_copy.statBonus.v), 'scroll', 5200);
    } else if (v === 'alms' && gold() >= K.alms) {
      pay(K.alms);
      await play([['shamdervish', '등잔 기름이 한 달은 가겠구려. 셰이흐께서 그대 뱃길을 비추시기를.']]);
      fame('alms', '다마스쿠스 살리히야의 이븐 아라비 무덤에 등잔 기름 값을 희사했다.');
    } else G.State.log('다마스쿠스 살리히야에서 이븐 아라비의 무덤을 보았다. 무덤지기는 「모든 것이 그분이다」라고 했다.');
    refresh();
  }

  // ================================================================ ② 바키 빌라의 수도장 (1599~1603.11, 델리)
  function khanOpen() { var b = st(), t = today(); return !!(b && !b.khan && cityNow() === DELHI && t >= K.khanFrom && t <= K.khanTo); }
  async function khanqah() {
    var b = st(); b.khan = 1; b.met = 1;
    await withPic('sirhindi_khanqah', '델리의 수도장', function () { return play([
      [null, '델리 성 밖, 줌나 강가의 작은 수도장(한카). 흙벽 방에 스무 남짓한 사람이 둘러앉아 눈을 감고 있다. 아무도 소리 내지 않는다. 숨소리와 강바람 소리뿐.'],
      ['baqibillah', '어서 오시오, 바다의 손님. 나는 카불에서 온 바키 빌라요. 우리 낙슈반디의 길에서는 하느님의 이름을 입이 아니라 마음으로 외운다오. 소리 없는 염송이지. 「무리 속에 있되 홀로 있으라」 — 우리 스승들의 말씀이오.'],
      [null, '방 한쪽, 서른대여섯의 사내가 유난히 꼿꼿이 앉아 있다. 흰 터번 아래 이마가 넓다.'],
      ['baqibillah', '저 사람은 시르힌드에서 온 아흐마드요. 메카로 순례를 떠나다 델리에 들렀다가 그만 눌러앉았지. 몇 달 만에 내가 몇 해 걸린 길을 걸었소. …저 사람은 등불이 될 거요. 온 힌두스탄을 비출.'],
      ['sirhindi', '스승님께서 과찬하십니다. (제독에게) 나는 아그라에서 황제의 학자들과 어울려 지냈소. 파이지, 아불 파즐… 다들 재주가 넘쳤지. 허나 황제의 「신성한 믿음」은 율법을 가볍게 여기는 길이었소. 나는 거기서 떠났소.'],
      ['sirhindi', '여기서 스승님께 배우는 것은 단 하나요. 하느님을 마음에 두되, 율법이라는 땅을 딛고 서는 것.']
    ]); });
    var v = await UI.ask('수도장의 끼니는 보리죽 한 그릇이다. 바키 빌라는 들어오는 희사를 그날로 가난한 이들에게 나눈다고 한다.', [
      { label: '수도장에 희사한다 — 금화 ' + U.num(K.khanGift) + '닢', value: 'give', icon: 'coin', dis: gold() < K.khanGift },
      { label: '조용히 앉아 있다가 물러난다', value: 'leave' }], me());
    if (v === 'give' && gold() >= K.khanGift) {
      pay(K.khanGift);
      await play([['baqibillah', '오늘 저녁 강가의 굶는 이들이 배불리 먹겠구려. 그대 이름을 마음으로 외우리다 — 소리 없이.']]);
      fame('khanGift', '델리 줌나 강가의 수도장에서 바키 빌라와 시르힌드의 아흐마드를 만나고 희사했다.');
    } else G.State.log('델리 줌나 강가의 수도장에서 낙슈반디 스승 바키 빌라와 시르힌드의 아흐마드를 만났다. 소리 없는 염송이었다.');
    refresh();
  }

  // ================================================================ ③ 해와 별 (1604~1619.5, 델리·라호르)
  function talkOpen() { var b = st(), t = today(); return !!(b && !b.talk && talkCity(cityNow()) && t >= K.talkFrom && t <= K.talkTo); }
  async function talk() {
    var b = st(), t = today(), c = cityNow(); b.talk = 1; b.met = 1;
    await withPic('sirhindi_stars', '해와 별', function () { return play([
      [null, (c === LAHORE ? '라호르' : '델리') + '의 금요 모스크 곁 작은 마드라사. 시르힌드에서 온 셰이흐가 며칠 머문다는 말에 학생과 상인, 군관까지 마당을 메웠다. 셰이흐의 무릎 곁에 편지 뭉치가 쌓여 있다.'],
      ['sirhindi', b.khan ? '델리의 수도장에서 본 바다의 손님이 아니오! 스승님께서는 그해 겨울에 세상을 떠나셨소. …앉으시오.' : '바다 건너 프랑크의 손님이라고? 나는 시르힌드의 아흐마드요. 앉으시오.'],
      ['sirhindi', (t < NEWS_AT.akbar ? '이 편지들은 황제의 장군과 대신들에게 보내는 것이오. 아크바르 황제의 궁정에서' : '이 편지들은 자한기르 황제의 장군과 대신들에게 보내는 것이오. 선황 아크바르 시절') + ' 율법(샤리아)이 많이 무너졌소. 이슬람의 첫 천 년이 지났으니 새로 세워야 한다고, 나는 쓰고 또 쓰오. 사람들은 나를 「둘째 천 년의 갱신자」라 부르지만, 나는 그저 종이오.'],
      b.dam ? ['P', '다마스쿠스에서 이븐 아라비의 무덤에 다녀왔습니다. 무덤지기는 「모든 것이 그분이다」라고 하더군요.'] : null,
      b.dam ? ['sirhindi', '셰이흐 알 아크바르는 큰 성자셨소. 나는 그분을 헐뜯지 않소. 나도 스승님 곁에서 그분이 맛본 것을 맛보았지 — 눈을 뜨나 감으나 오직 하나만 보이던 때가 있었소. …그런데 그 길에는 그다음이 있었소.']
        : ['sirhindi', '여기 모인 이들 가운데 많은 이가 다마스쿠스의 이븐 아라비, 「가장 큰 스승」의 가르침을 따르오. 참으로 있는 것은 하느님의 있음뿐이라는 — 「모든 것이 그분이다」. 나도 한때 그 맛을 보았소. …그런데 그 길에는 그다음이 있었소.'],
      ['sirhindi', '뱃사람에게 하나 묻겠소. 해가 뜨면 하늘의 별은 어떻게 되오?']
    ]); });
    var ok = theoOk();
    var v = await UI.ask('셰이흐가 대답을 기다린다. 마당의 학생들이 일제히 제독을 돌아본다.', [
      { label: '「해가 뜨면 별은 없습니다. 하늘에는 해 하나뿐이지요」', value: 'gone' },
      { label: '「별은 그대로 거기 있습니다. 해에 가려 안 보일 뿐」', value: 'there', icon: 'compass' },
      { label: '「바람만 믿고 해도를 버리면 배는 암초에 걸립니다」' + (ok ? '' : ' (신학 ' + K.theo + '단계)'), value: 'chart', icon: 'scroll', dis: !ok },
      { label: '「뱃사람은 별자리나 셀 줄 압니다」 — 고개를 숙인다', value: 'leave' }], me());
    if (v === 'chart' && !ok) v = 'there';
    if (v === 'leave' || v == null) {
      b.view = 'none';
      await play([['sirhindi', '겸손하구려. 별자리를 세는 사람이야말로 이 이야기를 알아들을 사람인데. …다음에 또 만납시다.']]);
      G.State.log('시르힌드의 셰이흐 아흐마드가 해와 별을 물었지만 대답하지 않았다.');
      refresh(); return;
    }
    if (v === 'gone') await play([['sirhindi', '그것이 셰이흐 알 아크바르의 길을 따르는 이들의 대답이오. 맞소, 해를 본 눈에는 별이 없지. 허나 그것은 눈의 일이오, 하늘의 일이 아니오. 별은 해가 질 때까지 제자리에서 기다리오.']]);
    else if (v === 'there') await play([['sirhindi', '(무릎을 치며) 바로 그것이오! 뱃사람이 마드라사의 학자보다 낫구려. 그대들은 한낮에도 별이 어디 있는지 알고서 뱃길을 잡지 않소.']]);
    else await play([['sirhindi', '(한참 제독을 바라보다가) …해도와 바람이라. 그렇소. 율법은 해도요, 체험은 바람이오. 바람 없이는 배가 가지 않지만, 해도 없이 바람만 믿는 배는 암초에 부서지오. 나는 그 말을 하려고 이 편지를 다 썼소.']]);
    await play([
      ['sirhindi', '수피가 오직 하느님만 보는 그 순간, 세상이 사라진 듯하오. 그 맛이 너무 달아서 「모든 것이 그분이다(하메 우스트)」라고 외치게 되지. 그러나 그것은 보는 이의 눈 속 일 — 「보이는 것의 하나 됨(와흐다트 앗 슈후드)」이오.'],
      ['sirhindi', '참된 말은 이렇소. 「모든 것이 그분에게서 나왔다(하메 아즈 우스트)」. 세상은 그분의 그림자요, 그분 자신이 아니오. 그 너머까지 간 수피는 다시 땅으로 돌아와 종이 되오. 기도하고, 율법을 지키고, 이웃을 돌보는 종.'],
      ['sirhindi', '그래서 나는 제자들에게 말하오. 「우리에게 필요한 것은 『보석(푸수스)』이 아니라 『말씀(나스스)』이다.」 셰이흐의 책보다 경전의 말씀이 먼저라는 뜻이오. …아랍 글자로는 첫 글자 하나 차이라 외우기 좋지.']
    ]);
    if (v === 'gone') {
      b.view = 'wujud';
      await play([['sirhindi', '그대가 틀렸다는 게 아니오. 그대는 아직 해를 보고 있는 거요. 언젠가 해가 지면 다시 이야기합시다.']]);
      fame('gone', '시르힌드의 셰이흐 아흐마드에게 「해가 뜨면 별은 없다」고 대답했다. 셰이흐는 이븐 아라비를 따르는 이들의 대답이라며 웃었다.');
      refresh(); return;
    }
    b.view = 'shuhud';
    var got = R.addItem('sirhindi_letter') !== false, self = readsPersian();
    await play([['sirhindi', got ? '이것을 가져가시오. 오늘 이야기를 편지로 적어 두었소. 바다에서 해가 뜰 때마다 별을 생각하시오.' : '편지를 써 주려 했더니 그대 짐이 가득하구려. 말로 가져가시오 — 해가 뜰 때마다 별을 생각하라고.']]);
    fame(v, '시르힌드의 셰이흐 아흐마드에게 「' + (v === 'chart' ? '해도 없이 바람만 믿으면 배는 암초에 걸린다' : '해가 떠도 별은 거기 있다') + '」고 대답했다.' + (got ? ' 셰이흐가 편지 한 통을 써 주었다.' : ''));
    if (got) UI.toast('시르힌디의 편지 — 지력 +' + G.ITEM.sirhindi_letter.statBonus.v + (self ? ' · 페르시아어 편지를 손수 읽었다' : ' · 페르시아어라 통역이 읽어 주었다'), 'scroll', 5600);
    refresh();
  }

  // ================================================================ ④ 괄리오르의 죄수 (1619.6~1620.8, 델리 — 만난 사람만)
  function jailOpen() { var b = st(), t = today(); return !!(b && b.met && !b.jail && cityNow() === DELHI && t >= K.jailFrom && t <= K.jailTo); }
  async function jail() {
    var b = st();
    await withPic('sirhindi_gwalior', '괄리오르의 죄수', function () { return play([
      [null, '델리의 마드라사 문 앞. 먹물 묻은 손가락으로 종이 꾸러미를 안은 젊은이가 제독을 알아보고 달려온다.'],
      ['masum', '바다의 손님이시지요? 아버지께 들었습니다. 저는 셰이흐 아흐마드의 아들 무함마드 마숨입니다. …아버지께서 괄리오르 성에 갇히셨습니다.'],
      ['masum', '자한기르 황제께서 아버지를 부르셨습니다. 편지 한 통에, 아버지께서 영적인 길에서 첫 칼리파 아부 바크르의 자리를 지나 더 높이 올랐다고 쓰신 대목이 문제가 되었지요. 전하는 말로는 아버지께서 황제 앞에서 이마를 땅에 대는 절을 끝내 하지 않으셨다고도 합니다. 「이마는 하느님께만 댄다」고.'],
      ['masum', '괄리오르는 남쪽으로 엿새 길입니다. 성의 문지기에게 은화를 쥐여 주면 종이와 먹, 끼니를 들여보낼 수 있습니다. 아버지는 감옥에서도 죄수들을 가르치신답니다. …도와주시겠습니까?']
    ]); });
    var v = await UI.ask('무함마드 마숨이 종이 꾸러미를 내민다.', [
      { label: '돕는다 — 금화 ' + U.num(K.jailGold) + '닢', value: 'help', icon: 'coin', dis: gold() < K.jailGold },
      { label: '황제의 일에 끼어들 수는 없다', value: 'no' }], me());
    if (v === 'help' && gold() >= K.jailGold) {
      pay(K.jailGold); b.jail = 'help';
      await play([['masum', '고맙습니다! 종이가 떨어져 아버지께서 벽에 글을 쓰신다고 들었습니다. 이걸로 편지를 몇 통은 더 쓰시겠지요.']]);
      fame('jail', '델리에서 무함마드 마숨에게 괄리오르 성에 갇힌 셰이흐 아흐마드의 종이·먹·끼니 값을 건넸다.');
    } else {
      b.jail = 'no';
      await play([['masum', '…아닙니다, 황제의 일에 끼시기 어려운 것은 압니다. 아버지께서는 「감옥도 하느님의 집」이라 하셨으니 괜찮으실 겁니다.']]);
      G.State.log('델리에서 셰이흐 아흐마드의 아들 무함마드 마숨을 만났다. 셰이흐가 괄리오르 성에 갇혔다고 한다.');
    }
    refresh();
  }

  // ================================================================ 도시에 들어설 때 · 수첩
  SH.pending = function () { var s = S(); if (!s) return false; var c = cityNow(); if (c !== DAMASCUS && c !== DELHI && c !== LAHORE) return false; return jailOpen() || talkOpen() || khanOpen() || damOpen(); };
  SH.check = async function () {
    if (SH._busy) return false; SH._busy = true;
    try {
      if (jailOpen()) await jail();
      else if (talkOpen()) await talk();
      else if (khanOpen()) await khanqah();
      else if (damOpen()) await damascus();
    } catch (e) { console.error(e); }
    SH._busy = false;
    return true;
  };
  SH.html = function () {
    var s = S(), b = s && s.sirhindi; if (!b || !b.met || b.talk) return '';
    var t = today(); if (t > K.talkTo) return '';
    return '<div class="sep"></div><h4 style="margin:0 0 8px">시르힌드의 셰이흐</h4><ul><li>' + U.esc((t < K.talkFrom ? '1604년부터 ' : '1619년 5월까지 ') + '델리나 라호르에서 셰이흐 아흐마드를 다시 만날 수 있다') + '</li></ul>';
  };
  if (G.Court && G.Court.taskHtml && !G.Court._sirhindiHtml) { G.Court._sirhindiHtml = true; var th = G.Court.taskHtml; G.Court.taskHtml = function () { return th.apply(this, arguments) + SH.html(); }; }
  (function hookDaily() {
    var W = G.World; if (!W || W._sirhindi) return;
    W._sirhindi = true;
    var od = W.daily;
    W.daily = function () { var out = od.apply(this, arguments) || []; try { out = out.concat(SH.daily()); } catch (e) { console.error(e); } return out; };
  })();
  SH._t = { damascus: damascus, khanqah: khanqah, talk: talk, jail: jail };
})(window.G = window.G || {});
