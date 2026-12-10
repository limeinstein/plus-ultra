/* 자유의 바닷길 — 마이클 데니스 스카티의 탈출 (G.Runaway) 2026-12-10 사용자 요청
   (사람·조정값·기념품: js/data/runaway.js)
   ■ 흐름
     ① 제임스타운 부두의 밤 (1688~1763.2.9, 제임스타운에 들어서면): 담배 농장에서 도망친 마이클 데니스 스카티가 제독을 찾아온다.
        할머니는 1619년 앙골라에서 끌려왔다. 「남쪽 에스파냐 왕의 땅에 닿아 세례를 받으면 자유」라는 소문 — 아내 에스더와 딸 루스 없이는 가지 않는다.
        돕는다 / 거절한다(그 뒤 소식: 그레이트디즈멀 늪)
     ② 강가의 밤: 가족을 데리러 가다 감독관 해스킨스와 순찰대에게 걸린다 — 금화 bribe를 쥐여 준다 / 싸운다(육상전 patrol).
        지면 셋은 숲에 숨고, retry일 뒤 제임스타운에서 다시.
     ③ 바다: 셋을 태운 채 아메리카의 영국 항구에 들어서면 노예 사냥꾼 크로가 짐칸을 뒤지려 한다 — 뇌물 search / 버틴다(searchOK).
        들키면 셋은 끌려간다(사건 끝).
     ④ 자유: 세인트오거스틴(1763.2.9까지) 또는 아바나에 닿으면 세례와 자유. 1693년 칙령 뒤면 칙령을, 1738년 뒤 세인트오거스틴이면 모세 요새와
        프란시스코 메넨데스를 만난다. 사교 명성 · 악명 -infamyCut · 기념품 「마이클의 갈대 피리」.
     소식: [모두 — 제임스타운 이주를 함께했으면 그쪽 소식] 1619 포인트 컴퍼트 · [자유를 얻었으면] 칙령(1693) · 모세 요새(1738) · 스토노 봉기(1739) · 피의 모세(1740) · 플로리다를 떠나는 사람들(1763)
           [거절했으면] 그레이트디즈멀 늪(60일 뒤) · [들켰으면] 현상금 공고(30일 뒤)
   ■ 장면 그림 (없으면 건너뜀): images/legend-events/ra_*.webp
   ■ 저장: s.runaway = { met, refused, helped, lostAt, aboard, freed, freedAt, caught, searched, told: {} } */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var RA = G.Runaway = {};
  function K() { return G.BALANCE.runaway; }
  function S() { return G.Game && G.Game.state; }
  function today() { return U.dateNum(S().date); }
  function dayNo() { return U.dayIndex(S().date); }
  var NEWS_AT = { lion: 16190825, decree: 16931107, mose: 17380301, stono: 17390909, bloody: 17400626, leave: 17630801 };
  function st() {
    var s = S(); if (!s) return null;
    if (!s.runaway) { s.runaway = { told: {} }; Object.keys(NEWS_AT).forEach(function (k) { if (U.dateNum(s.date) > NEWS_AT[k]) s.runaway.told[k] = 1; }); }
    var b = s.runaway; b.told = b.told || {};
    return b;
  }
  RA.state = st;
  function cityNow() { var s = S(); return s && s.loc && s.loc.mode === 'city' ? s.loc.city : null; }
  function city(id) { return G.CITY_DATA && G.CITY_DATA[id]; }
  function H(id) { return G.Hist ? G.Hist.speaker('ra_' + id) : { name: id, lang: 3 }; }
  function me() { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
  function who(k) { return k === 'P' ? me() : k ? H(k) : {}; }
  async function play(lines) { for (var i = 0; i < lines.length; i++) { var l = lines[i]; if (!l || !l[1]) continue; await UI.say(l[1], who(l[0])); } }
  async function withPic(key, title, fn) { return G.Hist && G.Hist.withScene ? G.Hist.withScene(key, title, fn) : fn(); }
  function refresh() { if (G.Game && G.Game.refreshHud) G.Game.refreshHud(); }
  function log(t) { G.State.log(t); }
  function ruthAge() { var b = st(); return 8 + Math.max(0, S().date.y - Math.floor((b.met || today()) / 10000)); }
  /** 마이클이 기댈 수 있는 에스파냐 항구인가 */
  function refugeOk(id) { return id === K().refuge[1] || (id === K().refuge[0] && today() <= K().to); }
  RA.refugeOk = refugeOk;
  /** 노예 사냥꾼이 기다리는 항구: 아메리카(지역 10)의 영국 항구 */
  function english(id) {
    var c = city(id); if (!c || c.region !== 10) return false;
    var own = R.cityOwner ? R.cityOwner(c) : c.nation;
    return /잉글랜드|브리튼|영국/.test(String(own || c.nation));
  }
  RA.english = english;

  // ================================================================ 열린 때
  function meetOpen() { var b = st(), t = today(); return !!(b && !b.met && cityNow() === K().start && t >= K().from && t <= K().to); }
  function fetchOpen() { var b = st(); return !!(b && b.helped && !b.aboard && !b.freed && !b.caught && b.lostAt != null && cityNow() === K().start && dayNo() - b.lostAt >= K().retry && today() <= K().to); }
  function searchOpen() { var b = st(), c = cityNow(); return !!(b && b.aboard && c != null && !refugeOk(c) && english(c) && b.searched !== dayNo() + ':' + c && !(c === K().start && b.aboard === dayNo())); }
  function arriveOpen() { var b = st(), c = cityNow(); return !!(b && b.aboard && c != null && refugeOk(c)); }

  // ================================================================ ① 제임스타운 부두의 밤
  async function meet() {
    var b = st(), t = today(), s = S(); b.met = t;
    var slaver = G.Slave && G.Slave.title && G.Slave.title();
    var heard = t >= K().decree
      ? '남쪽 플로리다의 에스파냐 왕이 칙령을 내렸다고 들었소. 영국 사람들 땅에서 도망쳐 와 세례를 받는 이는 자유라고. 세인트오거스틴. 아니면 더 남쪽, 아바나.'
      : '몇 해 전 캐롤라이나에서 열한 사람이 작은 배를 타고 남쪽 세인트오거스틴까지 갔다 하오. 에스파냐 총독은 그들을 돌려보내지 않았다지. 세례를 받고 그 땅 사람이 되었다고.';
    await withPic('ra_dock', '제임스타운 부두의 밤', function () { return play([
      [null, '제임스타운. 담배 통이 산처럼 쌓인 부두에 등불 하나가 흔들린다. 선원들이 잠든 뒤, 누군가 통 사이 그늘에서 제독의 배 쪽으로 낮게 부른다.'],
      ['michael', '(그늘에서 한 걸음 나오며) 소리치지 마시오, 선장. 해칠 생각은 없소. 마이클 데니스 스카티라 하오. 강 위쪽 담배 농장에서 왔소. …도망쳐 왔다는 말이오.'],
      slaver ? ['michael', '(배 쪽을 보며 이를 악물고) 당신 배 짐칸에서 쇠사슬 냄새가 나는구려. 알고 왔소. 그래도 오늘 밤 이 부두에 남쪽으로 가는 배는 당신 것 하나뿐이오.'] : null,
      ['michael', '내 할머니는 1619년 여름, 앙골라에서 끌려왔소. 은동고 사람이었지. 포르투갈 배에 실렸다가 영국 사략선에 빼앗겨, 포인트 컴퍼트에 스무 몇 사람과 함께 내려졌소. 담배 몇 통과 바꿔서.'],
      ['michael', '할머니는 죽을 때까지 킴분두 자장가를 불렀소. 나는 그 말을 반도 모르오. 아는 건 담뱃잎 따는 법, 채찍 소리를 세는 법, 그리고 — 남쪽 이야기.'],
      ['michael', heard],
      ['michael', '혼자서는 가지 않겠소. 아내 에스더와 딸 루스가 아직 농장 오두막에 있소. 루스는 여덟 살이오. 내가 떠나면 둘은 강 아래로 팔려 갈 거요. 선장, 우리 셋을 남쪽에 내려 주시오. 가진 건 이 두 손뿐이지만, 배에서 무슨 일이든 하겠소.']
    ]); });
    var v = await UI.ask('마이클 데니스 스카티 — 세 사람을 숨겨 남쪽 에스파냐 항구로 데려간다?\n제임스타운의 법으로는 도망 노예를 숨기는 일이다. 들키면 그들은 끌려간다.', [
      { label: '돕겠다 — 오늘 밤 강 위쪽으로 가족을 데리러 간다', value: 'help', icon: 'heart' },
      { label: '거절한다 — 이 일에 끼어들 수 없다', value: 'no', icon: 'anchor' }], me());
    if (v !== 'help') {
      b.refused = t;
      await play([['michael', '(잠시 말없이 서 있다가) …알겠소. 오늘 밤 일은 없던 일이오. 나는 당신을 본 적이 없고, 당신도 나를 본 적이 없소.'], [null, '그는 담배 통 그늘 속으로 사라진다. 등불만 흔들린다.']]);
      log('제임스타운 부두에서 도망친 마이클 데니스 스카티의 부탁을 거절했다.');
      return;
    }
    b.helped = t;
    log('제임스타운 부두에서 담배 농장을 도망친 마이클 데니스 스카티를 만났다. 그와 아내·딸을 남쪽 에스파냐 땅까지 데려가기로 했다.');
    await bring();
  }

  // ================================================================ ② 강가의 밤
  async function fight(name, n, o) {
    var s = S(), L = G.Scenes && G.Scenes.land; if (!L || !L.landBattle) return 'win';
    var keep = s.loc.party; s.loc.party = Math.max(1, s.fleet.crew);
    try { return await L.landBattle(name, n, false, o || {}); }
    finally { if (keep != null) s.loc.party = keep; else delete s.loc.party; }
  }
  async function bring() {
    var b = st(), k = K(), s = S(), again = b.lostAt != null;
    await withPic('ra_river', '강가의 밤', function () { return play(again ? [
      ['michael', '(숲 가장자리에서) 왔구려, 선장! 에스더와 루스는 늪 가 사냥꾼 오두막에 숨어 있었소. 이번엔 개들이 냄새를 맡기 전에 강까지 가야 하오.'],
      [null, '셋이 거룻배로 기어오르는 순간, 강둑 위에서 다시 등불이 켜진다.']
    ] : [
      [null, '그믐밤. 제독의 거룻배가 노를 감싼 채 제임스 강을 거슬러 오른다. 농장 선착장 아래 갈대 속에서 머릿수건을 쓴 여인이 아이를 안고 기다린다.'],
      ['esther', '마이클! …이분이 그 선장이에요? (아이를 끌어안으며) 루스, 소리 내지 마. 이제 배를 탈 거야.'],
      ['ruth', '(조개껍데기를 꼭 쥐고 속삭이며) 아빠, 바다는 강보다 넓어요?'],
      ['michael', '훨씬 넓지, 루스. 그 끝에 우리 땅이 있단다.'],
      [null, '그때 강둑 위에서 사냥개가 짖는다. 등불 셋이 갈대를 가른다.']
    ]).then(function () { return play([
      ['haskins', '거기 서라! (채찍을 늘어뜨리며) 스카티, 네놈이 오두막을 비운 걸 모를 줄 알았나. 그리고 당신 — 남의 재산을 배에 싣는 선장이라. 총독이 들으면 배를 몰수하겠군.']
    ]); }); });
    var opts = [
      { label: '금화 ' + U.num(k.bribe) + '닢을 쥐여 주고 못 본 척하게 한다 (지금 ' + U.num(s.player.gold) + ')', value: 'bribe', icon: 'coin', dis: s.player.gold < k.bribe },
      { label: '순찰대와 맞선다 (육상전 · 순찰대 ' + k.patrol + ')', value: 'fight', icon: 'sword' }];
    var v = await UI.ask('감독관 해스킨스와 순찰대 — 사냥개가 짖는다', opts, me());
    if (v === 'bribe' && s.player.gold >= k.bribe) {
      s.player.gold -= k.bribe;
      await play([['haskins', '(금화 주머니 무게를 손으로 가늠하더니) …흠. 오늘 밤 강은 안개가 짙군. 아무것도 보이지 않았어. 개들도 그렇고.'], [null, '등불이 하나둘 멀어진다. 마이클이 숨을 길게 내쉰다.']]);
    } else {
      var r = await fight('농장 순찰대', k.patrol, { kind: 'garrison', guns: true, leader: '감독관 해스킨스', winText: '순찰대를 물리쳤다. 사냥개들이 꼬리를 말고 달아난다.' });
      if (r !== 'win') {
        b.lostAt = dayNo();
        await play([[null, '순찰대에 밀려 거룻배는 강 아래로 떠내려간다. 어둠 속에서 마이클이 외친다.'], ['michael', '선장! 우리는 숲으로 가겠소! 늪 가 사냥꾼 오두막 — 일주일 뒤에 다시 와 주시오!']]);
        log('제임스 강가에서 농장 순찰대에 밀려났다. 마이클 가족은 숲으로 숨었다.');
        UI.toast('밀려났다 — ' + k.retry + '일 뒤 제임스타운에 다시 들르면 마이클 가족을 데리러 갈 수 있다', 'sword', 5200);
        refresh(); return;
      }
    }
    b.aboard = dayNo(); b.lostAt = null;
    await play([
      [null, '마이클과 에스더, 루스가 짐칸 바닥 판자 밑 빈자리에 몸을 누인다. 담배 통이 그 위를 덮는다. 새벽 썰물에 배가 미끄러지듯 부두를 떠난다.'],
      ['michael', '(판자 틈으로) 선장, 남쪽으로. ' + (today() <= k.to ? '세인트오거스틴이든 아바나든, 에스파냐 깃발이 걸린 곳이면 되오.' : '플로리다는 이제 영국 땅이오. 아바나로 가 주시오.') + ' 그리고 영국 항구에는 되도록 들르지 마시오. 노예 사냥꾼들이 부두마다 공고를 들고 서 있으니.']
    ]);
    log('마이클 데니스 스카티와 아내 에스더, 딸 루스를 짐칸에 숨겨 태웠다.');
    UI.toast('마이클 가족을 태웠다 — ' + (today() <= k.to ? '세인트오거스틴이나 아바나' : '아바나') + '로. 아메리카의 영국 항구에서는 검문을 받는다', 'heart', 6000);
    refresh();
  }

  // ================================================================ ③ 영국 항구의 검문
  async function search() {
    var b = st(), k = K(), s = S(), c = city(cityNow());
    b.searched = dayNo() + ':' + c.id;
    await withPic('ra_search', '부두의 검문', function () { return play([
      [null, c.name + ' 부두. 배가 닿자마자 가죽 조끼의 사내가 현상금 공고를 펄럭이며 다가온다. 공고에는 서툰 그림과 함께 「도망 노예 — 사내 하나, 여자 하나, 계집아이 하나」.'],
      ['crow', '크로라 하오. 버지니아에서 셋이 달아났다더군. 남쪽으로 가는 배는 다 뒤져 보라는 주문이오. (짐칸 쪽으로 턱짓하며) 실례 좀 하겠소, 선장.']
    ]); });
    var v = await UI.ask('노예 사냥꾼 크로가 짐칸을 뒤지려 한다', [
      { label: '금화 ' + U.num(k.search) + '닢을 쥐여 주고 돌려보낸다 (지금 ' + U.num(s.player.gold) + ')', value: 'pay', icon: 'coin', dis: s.player.gold < k.search },
      { label: '버틴다 — 「내 배에 손대지 마시오」', value: 'hold', icon: 'anchor' }], me());
    if (v === 'pay' && s.player.gold >= k.search) {
      s.player.gold -= k.search;
      await play([['crow', '(주머니를 챙기며) 하긴, 담배 통 냄새밖에 안 나는 배로군. 좋은 항해 되시오.']]);
      log(c.name + ' 부두에서 노예 사냥꾼 크로에게 금화 ' + U.num(k.search) + '닢을 주고 검문을 넘겼다.');
      refresh(); return;
    }
    if (Math.random() < k.searchOK) {
      await play([[null, '크로가 짐칸에 내려와 담배 통 몇 개를 두드려 본다. 판자 밑에서 숨소리 하나 나지 않는다. 루스는 조개껍데기를 입에 물고 있었다.'], ['crow', '(투덜거리며 올라와) 흥, 운 좋은 줄 아시오.']]);
      log(c.name + ' 부두에서 노예 사냥꾼의 검문을 버텨 넘겼다.');
      return;
    }
    b.caught = today(); b.aboard = 0;
    await play([
      [null, '크로가 담배 통 하나를 굴리자 판자가 덜컹 울린다. 그 밑에서 아이의 기침 소리.'],
      ['crow', '(판자를 뜯어내며) 찾았다! 셋 다 그대로군. 현상금이 꽤 되겠어.'],
      ['michael', '(쇠고랑이 채워지며, 제독을 돌아보고) …선장 탓이 아니오. 여기까지 온 것만으로도 우리는 바다를 보았소. 루스가 바다를 보았소.'],
      ['ruth', '(울음을 삼키며) 아빠, 바다는 정말 넓었어요.']
    ]);
    log(c.name + ' 부두에서 노예 사냥꾼 크로에게 마이클 가족이 들켜 끌려갔다.');
    UI.toast('마이클 가족이 끌려갔다', 'skull', 5600);
    refresh();
  }

  // ================================================================ ④ 자유
  async function arrive() {
    var b = st(), k = K(), s = S(), cid = cityNow(), c = city(cid), t = today();
    var stAug = cid === k.refuge[0], decree = t >= k.decree, mose = stAug && t >= k.mose;
    b.freed = cid; b.freedAt = t; b.aboard = 0;
    var lines = [
      [null, c.name + '. 부두에 에스파냐 깃발이 펄럭인다. ' + (stAug ? '바다 쪽으로 회색 조개돌 요새 산마르코스가 버티고 섰다.' : '모로 요새의 대포가 항구 어귀를 내려다본다.') + ' 담배 통이 치워지고, 판자 밑에서 세 사람이 햇빛 속으로 올라온다.'],
      ['michael', '(눈을 가늘게 뜨고 부두를 둘러보며) 여기요? 정말 여기요, 선장?'],
      ['governor', stAug ? '(서재에서 두루마리를 펼치며) 영국 식민지에서 왔다고? ' + (decree ? '폐하의 칙령이 있소. 「영국 사람들의 땅에서 도망쳐 와 거룩한 가톨릭 신앙을 받아들이는 이는 자유인이 된다.」 그대들은 이제 누구의 재산도 아니오.' : '전에도 그런 이들이 왔지. 나는 그들을 돌려보내지 않았소. 마드리드에 편지를 보내 폐하의 뜻을 여쭈겠소. 답이 오기까지 그대들은 이 도시에서 삯을 받고 일하는 자유로운 일꾼이오.') : null],
      ['priest', stAug ? null : '(아바나 대성당 앞에서) 에스파냐 왕의 땅에 스스로 찾아와 세례를 청하는 이를 내치지 않소. 그대들을 노예로 넘기겠다는 영국 사람의 편지가 와도, 이 교회가 막아서겠소.'],
      ['priest', stAug ? '(세례 물그릇을 들고) 세례명을 고르시오. 미겔, 에스테르, 루트… 아니, 그대들이 쓰던 이름을 그대로 쓰시오. 하느님은 이름을 가리지 않으시니.' : null],
      mose ? ['menendez', '(푸른 민병대 외투를 입고 다가와) 프란시스코 메넨데스요. 나도 캐롤라이나에서 도망쳐 왔소. 북쪽으로 반 리그 가면 우리 마을, 모세 요새가 있소. 우리 손으로 지은 성벽이고, 우리 손으로 지키오. 마이클, 총을 잡을 줄 아시오? 배울 수 있소.'] : null,
      ['esther', '(루스를 끌어안고 처음으로 소리 내어 울며) 이제 아무도 우리를 팔 수 없어요. 아무도.'],
      ['michael', '(제독에게 갈대 피리를 내밀며) 배 밑에서 밤마다 깎은 거요. 할머니의 자장가를 불 수 있소. …선장, 당신이 실어 나른 것은 담배 통이 아니었소. 우리 셋의 남은 삶이었소. 이걸 받아 주시오.']
    ];
    await withPic('ra_freedom', '자유', function () { return play(lines); });
    var so = G.Fame ? G.Fame.add('so', k.fame) : 0;
    var before = s.player.notoriety || 0, cut = Math.min(before, k.infamyCut);
    if (cut) s.player.notoriety = before - cut;
    var got = R.addItem ? R.addItem('michael_flute') : false;
    log(c.name + '에서 마이클 데니스 스카티와 에스더, 루스가 세례를 받고 자유인이 되었다. (사교 명성 +' + so + (cut ? ' · 악명 -' + cut : '') + ')');
    UI.toast(got !== false ? '자유의 바닷길 — 기념품 「마이클의 갈대 피리」' : '자유의 바닷길 — 소지품이 가득 차 피리는 받지 못했다', 'heart', 6000);
    refresh();
  }

  // ================================================================ 소식
  RA.daily = function () {
    var b = st(), out = []; if (!b) return out;
    var t = today(), told = b.told, free = !!b.freed, stAug = b.freed === K().refuge[0], y = S().date.y;
    function news(key, at, ok, icon, text) { if (!told[key] && t >= at && ok) { told[key] = 1; out.push({ icon: icon, history: true, text: text }); } }
    news('lion', NEWS_AT.lion, !(S().jt && S().jt.met), 'ship',   // 제임스타운 이주(js/systems/jamestown.js)를 함께한 판은 그쪽 「스무 남짓한 아프리카 사람들」 소식으로
       '【포인트 컴퍼트】 8월 말, 잉글랜드 사략선 화이트 라이언호가 버지니아 포인트 컴퍼트에 닿아 아프리카인 스무 몇 사람을 식량과 바꾸어 내려놓았다. 앙골라 루안다에서 포르투갈 노예선에 실렸다가 바다에서 빼앗긴 은동고 사람들이다. 버지니아에 끌려온 첫 아프리카인들 — 남부의 담배·쌀 농장은 앞으로 수십만 명을 더 끌어오게 된다.');
    news('decree', NEWS_AT.decree, stAug && b.freedAt < NEWS_AT.decree, 'scroll', '【성역의 칙령】 에스파냐 왕 카를로스 2세가 칙령을 내렸다. 영국 식민지에서 도망쳐 와 가톨릭 신앙을 받아들이는 이는 모두 자유인이 된다. 세인트오거스틴의 마이클 데니스 스카티 가족은 이제 총독의 약속이 아니라 왕의 이름으로 자유다.');
    news('mose', NEWS_AT.mose, free, 'castle', '【모세 요새】 세인트오거스틴 북쪽에 도망쳐 온 이들의 마을 「그라시아 레알 데 산타 테레사 데 모세」가 섰다. 북아메리카에서 처음으로 법이 인정한 자유 흑인 마을이다. 만딩카 출신 프란시스코 메넨데스가 민병대를 이끈다.' + (stAug && ruthAge() <= 70 ? ' 그 성벽을 쌓은 이들 가운데 ' + ruthAge() + '살의 루스가 있다고 한다 — 아버지의 갈대 피리 노래를 아는 여인이다.' : ''));
    news('stono', NEWS_AT.stono, free, 'sword', '【스토노 봉기】 캐롤라이나 찰스턴 남쪽 스토노 강가에서 노예로 부려지던 이들이 들고일어나 「자유!」를 외치며 플로리다 쪽으로 행진했다. 대부분 붙잡혀 죽었다. 캐롤라이나는 노예를 더 옥죄는 법을 만들었다.');
    news('bloody', NEWS_AT.bloody, free, 'sword', '【피의 모세】 조지아의 오글소프가 이끄는 영국군이 모세 요새를 차지했다. 그러나 동트기 전, 메넨데스의 흑인 민병대와 에스파냐 군이 되치고 들어가 요새를 되찾았다.');
    news('leave', NEWS_AT.leave, free, 'ship', '【플로리다를 떠나는 사람들】 파리 조약으로 플로리다가 영국 땅이 되었다. 모세 요새 사람들은 영국의 노예가 되지 않으려 모두 배를 타고 쿠바로 떠났다. 마탄사스 가까이에 새 마을을 일군다고 한다.');
    if (b.refused) news('swamp', 0, dayNo() - U.dayIndex(dateOf(b.refused)) >= 60, 'scroll', '【그레이트디즈멀 늪】 제임스타운 부두에 「도망 노예 — 마이클 데니스 스카티」 현상금 공고가 붙었다가 몇 달 만에 비바람에 바랬다. 버지니아와 캐롤라이나 사이의 큰 늪, 그레이트디즈멀로 들어가 숨어 사는 이들이 있다는 소문이 돈다. 사냥개도 거기서는 냄새를 잃는다고.');
    if (b.caught) news('caught', 0, dayNo() - U.dayIndex(dateOf(b.caught)) >= 30, 'scroll', '【현상금 공고】 버지니아 신문 한 귀퉁이 — 「도망 노예 셋, 붙잡혀 주인에게 돌아옴. 사내 마이클은 강 아래 농장으로 팔림.」 사람들은 그가 언젠가 다시 달아날 거라고 수군거린다.');
    return out;
  };
  function dateOf(n) { return { y: Math.floor(n / 10000), m: Math.floor(n / 100) % 100, d: n % 100 }; }

  // ================================================================ 도시에 들어설 때 · 수첩
  RA.pending = function () { var s = S(); if (!s || cityNow() == null) return false; return meetOpen() || fetchOpen() || arriveOpen() || searchOpen(); };
  RA.check = async function () {
    if (RA._busy) return false; RA._busy = true;
    try {
      if (meetOpen()) await meet();
      else if (fetchOpen()) await bring();
      else if (arriveOpen()) await arrive();
      else if (searchOpen()) await search();
    } catch (e) { console.error(e); }
    RA._busy = false;
    return true;
  };
  RA.html = function () {
    var s = S(), b = s && s.runaway; if (!b || !b.helped || b.freed || b.caught) return '';
    var li = b.aboard
      ? ['마이클 · 에스더 · 루스를 짐칸에 숨겨 태우고 있다', (today() <= K().to ? '세인트오거스틴이나 아바나' : '아바나') + '에 닿으면 자유', '아메리카의 영국 항구에서는 노예 사냥꾼이 검문한다']
      : ['제임스타운 늪 가 오두막에 마이클 가족이 숨어 있다 — 다시 데리러 간다'];
    return '<div class="sep"></div><h4 style="margin:0 0 8px">자유의 바닷길 — 마이클 데니스 스카티</h4><ul>' + li.map(function (x) { return '<li>' + U.esc(x) + '</li>'; }).join('') + '</ul>';
  };
  if (G.Court && G.Court.taskHtml && !G.Court._raHtml) { G.Court._raHtml = true; var th = G.Court.taskHtml; G.Court.taskHtml = function () { return th.apply(this, arguments) + RA.html(); }; }
  (function hookDaily() {
    var W = G.World; if (!W || W._runaway) return;
    W._runaway = true;
    var od = W.daily;
    W.daily = function () { var out = od.apply(this, arguments) || []; try { out = out.concat(RA.daily()); } catch (e) { console.error(e); } return out; };
  })();
  RA._t = { meet: meet, bring: bring, search: search, arrive: arrive };
})(window.G = window.G || {});
