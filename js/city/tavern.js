/* 술집: 술, 한턱, 정보, 여급, 손님(동료·주정뱅이·결투·라이벌), 포카, 부하편성 */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R, A = G.Art, C = G.Scenes.city;
  function S() { return G.Game.state; }
  function roleName(m) { return R.roleName(m); }
  var T = { title: function(c){return G.FaithVenues.name('tavern',c,null,'술집');}, icon: 'mug', paint: 'tavern' };
  C.B.tavern = T;
  G.MAX_MATES = Infinity;   // 부하는 몇 명이든 들일 수 있다 (급료가 버거우면 경리·부관이 말린다 — G.Cabins.wageWarning). 옛 코드가 보던 값이라 남겨 둔다

  function master() { return C.npc('tavernkeeper', '술집 주인'); }
  function maidOf(c) { if (G.MaidSwap) return G.MaidSwap.at(c.id); return G.baseMaidAt ? G.baseMaidAt(c.id) : G.MAIDS.filter(function (m) { return m.city === c.id && (!m.from || !S() || S().date.y >= m.from); })[0] || null; }   // 지난 대 제독의 아내였던 여급 자리에는 새 여급 (js/systems/maidswap.js)
  T.maidOf = maidOf;
  T.maidSpeaker = function (m) {
    var c = G.CITY_DATA[m.city], o = { name: m.name, rigId: 'maid:' + m.id, portrait: A.maidSpec(m), half: G.Img.chain.maidHalf(m.id, c) };
    // 청혼을 받아들인 여급은 혼인하기까지 제독의 말을 익혔다 — 그 뒤로는 어디서나 제독의 말로 (통역 없이). 처음 알게 된 날을 적어 둔다 (헤어진 뒤에도)
    var st = S().maids && S().maids[m.id];
    if ((st && st.lgMe) || (R.isSpouse && R.isSpouse(m.id))) { if (st && !st.lgMe) st.lgMe = U.dateNum(S().date); o.lang = 3; return o; }
    o.lang = R.cityLang(c).lv; o.li = R.cityLang(c).li; return o;
  };
  T.playerSpeaker = function () { var p = S().player; return { name: p.name, rigId: 'player', portrait: p.portrait, half: G.Img.chain.heroHalf() }; };
  /** 마주 보는 대화: 왼쪽 제독 · 오른쪽 상대. 두 사람 다 무릎상(half)이 있으면 서 있는 모습으로 크게 */
  T.duo = function (who, emotion, asking) {
    var o = {}, k; for (k in who) o[k] = who[k];
    if (!o.half && o.portrait && A.portraitKeys) o.half = G.Img.chain.halfOf(A.portraitKeys(o.portrait));
    o.layout = 'duo'; o.side = 'right'; o.partner = T.playerSpeaker(); o.emotion = emotion || 'neutral';
    if (asking) o.choiceSide = 'left';
    return o;
  };
  /** 이름 있는 여급이 없는 도시의 그 지역 여급 */
  T.servantSpeaker = function (c) {
    return { name: '여급', lang: R.cityLang(c).lv, li: R.cityLang(c).li, rigId: 'npc:' + c.id + ':servant',
      portrait: A.withImg(A.npcSpec('svc' + c.id, 'maid', G.Img.folkStyle(c), 'f'), G.Img.chain.maidCity(c)),
      half: G.Img.chain.maidCityHalf(c) };   // 술집에 서 있는 그 여급의 무릎상 — 제독과 마주 서서 말한다
  };
  T.servant = async function (c) {
    var who = T.servantSpeaker(c);
    // 이 술집을 혼인으로 떠난 부인이 있으면 그 안부부터 (js/systems/maidswap.js)
    var sis = G.MaidSwap && G.MaidSwap.sisLine ? G.MaidSwap.sisLine(c) : '', cu0 = C.current();
    if (sis && cu0 && !cu0.sisAsked) { cu0.sisAsked = 1; await UI.say(sis, who); return; }
    var d = who.lang && U.chance(0.45) ? T.rumour(c, { stack: true }) : null;
    if (d) return tellDiscovery(c, d, 'maid', who);
    await UI.say(U.pick(['어서 오세요. 한잔 하고 가세요.', '먼 바다에서 오셨나 보네요.',
      '이 동네 술은 독하답니다. 천천히 드세요.', '오늘은 손님이 많네요. 자리 잡으시죠.',
      '뱃사람 이야기는 언제 들어도 재미있어요.']), who);
  };
  T.preload = function (c) {
    var m = maidOf(c);
    return m ? [G.Img.chain.maidHalf(m.id, c), G.Img.chain.maid(m.id, c)]
             : [G.Img.chain.maidCityHalf(c), G.Img.chain.maidCity(c)];
  };
  /** 술집 안에 여급이 서 있게 한다 (그림이 있을 때만). 눌러도 말을 걸 수 있다 */
  T.panel = function (c) {
    if (!G.Img || !G.Img.count()) return null;
    var m = maidOf(c);
    var chain = m ? G.Img.chain.maidHalf(m.id, c) : G.Img.chain.maidCityHalf(c);
    var key = G.Img.pick(chain); if (!key) return null;
    var who = m ? T.maidSpeaker(m) : T.servantSpeaker(c);
    return G.Residents.panel(who, m ? '여급 ' + m.name : '여급', function () { return m ? T.maid(c, m) : T.servant(c); }, true);
  };

  T.enter = async function (c) {
    var cur = C.current(); cur.looked = false; cur.drinks = 0; cur.asked = 0;
    var mn = G.Monsoon ? G.Monsoon.portNote(c) : null;
    if (G.SeaMonsters) await G.SeaMonsters.tell(c, master(), false);
    await C.say(master(), C.hail(c, 'tavern', ['어서 오게! 목을 축이고 가게.', '어서 오게. 오늘도 손님이 많군.', '뱃사람이라면 언제든 환영일세.']) + (mn ? '\f' + (mn.phase === 'sw' ? '요즘은 남서 계절풍이 한창이라 ' : '요즘은 북동 계절풍이라 ') + mn.zone.tip[mn.phase] + '더군. ' + mn.next.date.m + '월 ' + mn.next.date.d + '일 무렵이면 바람이 뒤집힐 걸세.' : ''));
    // 이 도시에 머무는 경쟁 탐험가를 처음 보면 주인이 귀띔한다 (콜론 — 리스본)
    var rv = T.rivalsStaying(c).filter(function (r) { return !r.atSea && !S().flags['seenRival_' + r.name]; })[0];
    if (rv) { S().flags['seenRival_' + rv.name] = 1; if (G.RIVAL_STAYS[rv.name].keeper) await C.say(master(), G.RIVAL_STAYS[rv.name].keeper); return; }
    // 이 술집에서 일하던 부인이 들른다 — 남편을 찾으러, 또는 배에 함께 와서 옛 일터를 둘러본다 (js/systems/maidswap.js MS.wifeDrop)
    if (G.MaidSwap && G.MaidSwap.wifeDrop) { try { if (await G.MaidSwap.wifeDrop(c)) return; } catch (e) { console.error(e); } }
    if (U.chance(0.45)) await T.encounter(c);
  };
  T.sub = function (c) { var m = maidOf(c); return m ? '여급 ' + U.j(m.name, '이/가') + ' 일하고 있다' : '뱃사람들로 북적인다'; };
  T.menu = function (c) {
    var cur = C.current(), m = maidOf(c), cand = T.hireList(c);   // 머무는 경쟁 탐험가(콜론)도 명부에 — 고용은 안 된다
    var tutorial = G.Tutorial && G.Tutorial.active();
    return [
      // 첫 항해에서 루카가 짚어 주는 단추는 그대로 둔다.
      tutorial ? { label: '술을 마신다', manual: true, work: 'drink', icon: 'mug', onClick: function () { return T.drink(c); } }
        : { label: '술을 주문한다', manual: true, range: ['drink', 'treat'], icon: 'mug', onClick: function () { return orderDrink(c); } },
      tutorial ? { label: '한턱 낸다', manual: true, work: 'treat', icon: 'coin', onClick: function () { return T.treat(c); } } : null,
      { label: '보너스를 지급한다', transaction: true, icon: 'coin', sub: T.bonusSub(), dim: !T.bonusOk(), onClick: function () { return T.bonus(c); } },   // 부하 충성 보너스 (금화 100만 닢부터 — 2026-10-28)
      G.Econ ? { label: '장사 소문을 듣는다', manual: true, icon: 'scales', sub: T.rumorSub(c), dim: T.rumorLeft(c) <= 0, onClick: function () { return T.rumor(c); } } : null,
      G.Disc.studyMenu('tavern', function (trail) { return C.say(master(), trail); }),
      G.Arslan && G.Arslan.tavernLeads(c).length ? { label: '〈달무리〉의 단서를 묻는다', icon: 'scroll', onClick: function () { return T.askStoryLead(c); } } : null,
      (function () {
        var k = T.infoContract(), tm = G.TreasureHunt && G.TreasureHunt.list().length;
        if ((!k && !tm) || (cur && cur.asked >= G.BALANCE.tavernInfoLimit)) return null;
        return { label: '정보를 듣는다', transaction: true, icon: 'scroll', sub: k ? '계약: ' + G.Errand.name(k) + (tm ? ' · 보물 지도' : '') : '보물 지도 이야기', onClick: function () { return T.info(c); } };
      })(),
      (function () { var tg = T.targets(c); return tg.length ? { label: '목표를 수소문한다', transaction: true, icon: 'map', sub: tg.length + '곳', onClick: function () { return T.askTarget(c); } } : null; })(),
      { label: '선원을 모은다', work: 'recruit', transaction: true, icon: 'people', sub: T.crewSub(), onClick: function () { return T.crew(c); } },
      { label: '항해사를 찾는다', work: 'recruit', icon: 'people', sub: cand.length + '명', onClick: function () { return T.hire(c); } },
      !cand.length && cur && !cur.looked ? { label: '손님을 둘러본다', icon: 'eye', onClick: function () { return T.look(c); } } : null,
      m ? { label: '여급과 이야기', work: 'visitFriend', icon: 'heart', sub: m.name, onClick: function () { return T.maid(c, m); } }
        : (G.Img && G.Img.pick(G.Img.chain.maidCity(c)) ? { label: '여급과 이야기', work: 'visitFriend', icon: 'heart', onClick: function () { return T.servant(c); } } : null),
      { label: '포커를 권한다', manual: true, work: 'poker', icon: 'dice', onClick: async function () {
        var mode = await UI.choose('포커를 권한다', [
          { label: '7포커를 권한다', icon: 'dice', value: 'stud' },
          { label: '5포커를 권한다', icon: 'dice', value: 'draw' }
        ]);
        if (mode) return G.Games.poker(c, mode);
      } },
      S().mates.length ? { label: '부하편성', work: 'organize', icon: 'people', sub: S().mates.length + '명', onClick: function () { return T.organize(); } } : null,
      G.MateTalk ? G.MateTalk.menuItem(c) : null
    ];
  };

  // ---------------------------------------------------------------- 선원 모집 (예전 항구의 「선원 수 조정」)
  /* 뱃사람은 술집에 모인다. 탐험대로 뭍길을 걸어 들어온 내륙 도시에서도 선원을 모아 탐험대를 채울 수 있다 (js/city/harbor.js H.crew) */
  T.crewSub = function () {
    var s = S(), lr = s.loc && s.loc.via === 'land' ? s.landReturn : null;
    return (lr ? '탐험대 ' + (lr.party || 0) + '명 · ' : '') + s.fleet.crew + '명 / ' + R.crewMin() + '~' + R.crewMax();
  };
  T.crew = async function (c) {
    var s = S(), lr = s.loc && s.loc.via === 'land' ? s.landReturn : null;
    if (C.langLv(c) === 0 && !lr) await C.say(master(), '말은 잘 안 통해도 일자리 찾는 뱃사람은 어디에나 있지. 손짓으로 불러 보게.');
    else await C.say(master(), lr ? U.pick(['내륙까지 걸어 들어온 탐험대라고? 길 떠날 사람이라면 이 술집에 몇 있지. 짐꾼 노릇도 마다하지 않을 걸세.', '뭍길을 따라 갈 사람을 찾나? 일거리 없는 떠돌이들이 저쪽 구석에 모여 있네.'])
      : U.pick(['배를 탈 사람을 찾나? 일거리를 기다리는 뱃사람들이 늘 여기 모여 있지.', '선원이라면 저기 모여 있는 친구들한테 말해 보게. 한 잔씩 사면 금방 모일 걸세.']));
    await C.B.harbor.crew(c);
  };

  // ---------------------------------------------------------------- 장사 소문 (살아 있는 경제 — js/systems/economy.js)
  /* 술 한 잔 값을 내면 주인이 요즘 장사꾼들 사이에 도는 이야기를 들려준다 — 「어느 도시에서 무슨 까닭으로 무엇이 모자란다/넘친다」.
     가까운 곳·아직 모르는 사건부터, 일어나기 전의 조짐도. 하루에 rumorAsk번 (G.BALANCE.econ) */
  // 나갔다 들어오면 하루가 흘러 또 들을 수 있던 것 — 이번 입항(R.sameStay)에도 rumorAsk번으로 막는다 (QA 2026-10-23)
  function rumorUsed(c) { var mk = R.market(c.id), r = mk.rum; return r && R.sameStay(r.day, r.pv) ? r.n : 0; }
  T.rumorLeft = function (c) { return ((G.BALANCE.econ || {}).rumorAsk || 2) - rumorUsed(c); };
  T.rumorSub = function (c) { var k = G.Econ.knownList().length; return T.rumorLeft(c) <= 0 ? '오늘은 다 들었다' : '술 한 잔 ' + drinkCost(c) + '닢' + (k ? ' · 아는 소식 ' + k : ''); };
  T.rumor = async function (c) {
    var s = S(), m = master(), K = G.BALANCE.econ || {}, price = drinkCost(c);
    if (C.langLv(c) === 0) { await C.say(m, '……?'); await C.mate('말이 통하지 않으니 장사 이야기는 들을 수가 없군요.'); return; }
    if (T.rumorLeft(c) <= 0) { await C.say(m, '오늘 들은 이야기는 그게 다일세. 며칠 지나면 새 배들이 새 소식을 싣고 오겠지.'); return; }
    if (s.player.gold < price) { await C.say(m, '술 한 잔도 못 시키는 손님한테 해 줄 이야기는 없네.'); return; }
    s.player.gold -= price;
    G.CityWork.spend('rumor');
    var mk = R.market(c.id); mk.rum = { day: s.day, pv: R.stayNo(), n: rumorUsed(c) + 1 };
    var list = G.Econ.rumors(c, K.rumorN || 2);
    if (!list.length) {
      // 사건이 없으면: 이 고장 특산물이 어디서 금값인지
      var sp = c.goods.filter(function (id) { return G.GOOD[id] && !R.isRelay(c, id); }).map(function (id) { var fr = C.B.trade.farRegions(id, c); return { id: id, r: fr[0].r, x: fr[0].m / 0.62 }; }).sort(function (a, b) { return b.x - a.x; })[0];
      await C.say(m, '요즘은 바다도 장터도 조용하네.' + (sp && sp.x >= 1.5 ? '\f그래도 장사꾼이라면 알아 두게. 여기서 흔한 ' + U.eul(G.GOOD[sp.id].name) + ' ' + G.REGIONS[sp.r] + '에 가져가면 여기 값의 ' + sp.x.toFixed(1) + '배는 받는다더군.' : ''));
      G.Game.refreshHud(); return;
    }
    var open = U.pick(['자, 한 잔 받게. 요즘 배들이 실어 오는 이야기를 들려주지.', '장사꾼들이 이 자리에서 떠드는 걸 들었네만—', '뱃사람들 입이 가볍더군. 들어 보게.']);
    await C.say(m, open + '\f' + list.map(function (e) { G.Econ.learn(e); return G.Econ.say(e, c); }).join('\f'));
    UI.toast('시장 소식 ' + list.length + '가지를 수첩(교역)에 적었다.', 'scales');
    G.Game.refreshHud();
  };

  // ---------------------------------------------------------------- drink / treat
  function drinkCost(c) { return 4 + c.size * 2; }
  function treatCost(c) { return Math.max(20, Math.round(S().fleet.crew * (1.5 + c.size * 0.5))); }
  async function orderDrink(c) {
    var order = await UI.choose('술을 주문한다', [
      { label: '술을 마신다', icon: 'mug', right: G.CityWork.cost('drink') + ' · 소문 · 금화 ' + U.num(drinkCost(c)) + '닢', value: 'drink' },
      { label: '한턱 낸다', icon: 'coin', right: G.CityWork.cost('treat') + ' · 규율·충성 · 금화 ' + U.num(treatCost(c)) + '닢', value: 'treat' }
    ], { width: 620 });
    if (order === 'drink') return T.drink(c);
    if (order === 'treat') return T.treat(c);
  }
  T.drink = async function (c) {
    var s = S(), cur = C.current(), price = drinkCost(c);
    if (s.player.gold < price) { await C.say(master(), '공짜로 마시게 할 술은 없다!'); return; }
    s.player.gold -= price; cur.drinks++;
    if (G.Audio) G.Audio.sfx('glasses');
    G.CityWork.spend('drink');
    if (cur.drinks >= 4 && U.chance(0.25 * (cur.drinks - 3) * (1 - R.stat('str') / 200))) {
      await UI.say('기분이 나쁘다......눈이 도는군~ ~우웩~', {});
      await C.say(master(), '손님, 괜찮습니까! 얼굴이 새파랍니다, 손님, 손님!');
      // 취해 쓰러진 사이 털린 돈: 지닌 돈의 10~30%이되 주머니에 넣고 다닐 만큼까지만 (큰 재산이 한 번에 수십만 닢씩 사라지던 것 — 베타 피드백 #87)
      if (U.chance(0.35)) { var lost = Math.min(Math.floor(s.player.gold * U.rf(0.1, 0.3)), 500 + c.size * 250); s.player.gold -= lost; await UI.say('정신을 잃었었군... 아무래도 여관 같군.\n돈을 도둑맞았다!! (금화 ' + U.num(lost) + '닢)', {}); }
      else if (U.chance(0.2)) { var got = U.ri(50, 400); s.player.gold += got; await UI.say('정신이 드는군..... 기억에 없는 돈을 쥐고 있었군! (금화 ' + got + '닢)', {}); }
      else await C.mate('제독! 이봐요, 제독! 괜찮습니까? ...오늘은 좀 과하셨습니다.');
      return C.leave();
    }
    await UI.say(U.pick(['꽤 맛있는 술이다!', '기분 좋군!', '맛있다! 살 것 같다.', '몸이 따뜻해졌다!']) + (cur.drinks === 3 ? '\n(술을 마시되, 너무 마시지는 말게.)' : ''), {});
    // 술잔을 나누다 보면 주인이 요즘 도는 이야기를 꺼낸다 (한 번 들르는 동안 한 번) — 큰 항로 이야기(리스본·세비야), 이 고장 동물
    if (cur.chatted || C.langLv(c) === 0) return;
    var lead = G.Frontier && G.Frontier.takeLead ? G.Frontier.takeLead(c.id, 'tavern') : null;
    if (lead) { cur.chatted = true; await C.say(master(), lead.text); UI.toast('단서를 얻었다: 「' + lead.disc.name + '」', 'scroll'); return; }
    if (G.TavernRumor && await G.TavernRumor.tellSpecial(c, master())) { cur.chatted = true; return; }   // 이 대륙·도시 주점에서만 듣는 특별 소문과 증거품
    if (G.Folk && await G.Folk.tavern(c, master())) { cur.chatted = true; return; }   // 부족 마을: 이 고장 사람들의 노래·춤
    if (G.Animals && await G.Animals.tavern(c, master())) cur.chatted = true;
  };
  /** 한턱을 받은 고용 부하들은 모두 제독에게 고마움을 느낀다. */
  T.treatLoyalty = function () {
    var s = S(), k = (G.BALANCE && G.BALANCE.mates) || {}, gain = k.treatLoyal == null ? 3 : k.treatLoyal, raised = 0;
    (s.mates || []).forEach(function (m) {
      var before = m.loyal == null ? 70 : m.loyal;
      m.loyal = Math.min(100, before + gain);
      if (m.loyal > before) raised++;
    });
    return { gain: gain, raised: raised };
  };
  T.treat = async function (c) {
    var s = S(), cost = treatCost(c);
    var ok = await UI.confirm('선원과 손님들에게 한턱 내면 금화 ' + U.num(cost) + '닢이 듭니다. 한턱 내겠습니까?', '한턱 낸다', '그만둔다');
    if (!ok) return;
    if (s.player.gold < cost) { await C.mate('제독, 안됐지만 빈털터리입니다!'); return; }
    s.player.gold -= cost;
    var cu0 = C.current(); if (cu0) cu0.treats = (cu0.treats || 0) + 1;   // 한 번 들른 사이에 산 술 (js/systems/legends.js)
    if (G.Audio) G.Audio.sfx('glasses');
    await UI.say('여~어, 주인! 여기에 있는 자들에게 한잔씩 돌리게.', { name: s.player.name, portrait: s.player.portrait });
    await C.mate(U.pick(['역시 제독! 그럼 사양하지 않겠습니다.', '제독 만세! 모두 잔을 들어라!']));
    s.fleet.discipline = Math.min(100, s.fleet.discipline + 12);
    G.CityWork.spend('treat');
    var loyal = T.treatLoyalty();
    G.Fame.add('so', 1);
    UI.toast('선원들의 사기가 올랐다. (규율 +12' + (loyal.raised ? ' · 부하 충성 +' + loyal.gain : '') + ')', 'mug');
    C.current().looked = false;
    if (U.chance(0.6)) await T.encounter(c, true);
  };

  // ---------------------------------------------------------------- 보너스 (2026-10-28 사용자 요청)
  /* 부하들의 충성을 한 번에 크게 올리는 보너스. 소지금이 금화(두카드) 100만 닢 이상일 때만 줄 수 있다 — 비싸지만 효과가 크다.
     · 전원에게: 기본 20만 + 충성이 100이 아닌 부하 한 사람마다 5만 → 그 부하들 충성 +30, 함대 규율 +20
     · 한 사람에게 특별 보너스: 15만 → 충성 +50
     조정값 G.BALANCE.mateBonus */
  function BK() {
    var b = (G.BALANCE && G.BALANCE.mateBonus) || {}, d = { minGold: 1000000, allBase: 200000, allPer: 50000, allLoyal: 30, oneCost: 150000, oneLoyal: 50, discipline: 20 };
    for (var k in d) if (b[k] == null) b[k] = d[k];
    return b;
  }
  T.bonusCfg = BK;
  function loyalOf(m) { return m.loyal == null ? 70 : m.loyal; }
  function bonusMates() { return (S().mates || []).filter(function (m) { return G.MATE[m.id] && !(R.mateHidden && R.mateHidden(m)); }); }
  T.bonusOk = function () { return S().player.gold >= BK().minGold && bonusMates().length > 0; };
  T.bonusSub = function () { var n = bonusMates().length; return S().player.gold < BK().minGold ? '소지금 금화 ' + U.num(BK().minGold) + '닢부터' : n ? '부하 ' + n + '명' : '부하가 없다'; };
  /** 전원 보너스의 값: 충성이 이미 100인 부하는 셈하지 않는다 */
  T.bonusAllCost = function () { var k = BK(), n = bonusMates().filter(function (m) { return loyalOf(m) < 100; }).length; return n ? k.allBase + k.allPer * n : 0; };
  function mateSp(m) { var d = G.MATE[m.id]; return { name: d.name, portrait: G.Scenes.mateSpec(m.id), half: G.Img.chain.mateHalf(m.id), lang: 3 }; }
  function raise(m, n) { var before = loyalOf(m); R.setLoyal(m, Math.min(100, before + n)); return loyalOf(m) - before; }
  T.bonus = async function (c) {
    var s = S(), p = s.player, k = BK(), list = bonusMates();
    if (!list.length) { UI.toast('보너스를 줄 부하가 없습니다.', 'people'); return; }
    if (p.gold < k.minGold) {
      await C.mate('제독, 보너스는 금고가 넉넉할 때나 하는 이야기입니다. 소지금이 금화 ' + U.num(k.minGold) + '닢(두카드)은 되어야 부하들 앞에서 체면이 섭니다.');
      return;
    }
    var allCost = T.bonusAllCost(), low = list.slice().sort(function (a, b) { return loyalOf(a) - loyalOf(b); });
    var v = await UI.choose('보너스 — 소지금 금화 ' + U.num(p.gold) + '닢', [
      { label: '부하 전원에게 보너스', right: allCost ? '금화 ' + U.num(allCost) + '닢' : '모두 충성 100', value: 'all', icon: 'people', disabled: !allCost || p.gold < allCost,
        desc: '충성이 100이 아닌 부하 ' + list.filter(function (m) { return loyalOf(m) < 100; }).length + '명의 충성 +' + k.allLoyal + ' · 함대 규율 +' + k.discipline + ' (기본 ' + U.num(k.allBase) + ' + 한 사람 ' + U.num(k.allPer) + ')' },
      { label: '한 사람에게 특별 보너스', right: '금화 ' + U.num(k.oneCost) + '닢', value: 'one', icon: 'heart', desc: '고른 부하 한 사람의 충성 +' + k.oneLoyal },
      { label: '그만둔다', value: null }
    ], { width: 620, text: '<span class="muted">충성이 낮은 부하: ' + low.slice(0, 4).map(function (m) { return U.esc(G.MATE[m.id].name) + ' ' + loyalOf(m); }).join(' · ') + '</span>' });
    if (!v) return;
    if (v === 'all') {
      if (!allCost || p.gold < allCost) return;
      if (!(await UI.confirm('부하 전원에게 보너스를 줍니다. 금화 ' + U.num(allCost) + '닢이 듭니다.', '준다', '그만둔다'))) return;
      p.gold -= allCost;
      var before = low.map(function (m) { return { m: m, b: loyalOf(m) }; }), up = 0, n = 0;
      list.forEach(function (m) { var g = raise(m, k.allLoyal); if (g > 0) { up += g; n++; } });
      s.fleet.discipline = Math.min(100, (s.fleet.discipline || 0) + k.discipline);
      if (G.Audio) G.Audio.sfx('prize');
      await UI.say('모두 들어라! 지금까지 이 함대를 지켜 준 너희에게 보너스를 내리겠다. 한 사람도 빠짐없이!', { name: p.name, portrait: p.portrait });
      var w = before[0];
      if (w && w.b < 50) await UI.say(U.pick(['…제독, 솔직히 다음 항구에서 내릴 생각이었습니다. 이런 대접을 받고 떠나면 사람이 아니지요.', '이렇게까지 해 주시다니… 앞으로 제독 곁을 지키겠습니다.']), mateSp(w.m));
      await C.mate(U.pick(['제독 만세! 이 함대에서 일하는 게 자랑스럽습니다!', '선원들 사이에도 소문이 퍼지겠군요. 제독은 공을 잊지 않는 분이라고!']));
      UI.toast('부하 ' + n + '명의 충성이 올랐다 (+' + k.allLoyal + ') · 규율 +' + k.discipline + ' · 금화 −' + U.num(allCost), 'coin', 5200);
      G.State.log('술집에서 부하 전원에게 보너스를 주었다 (금화 ' + U.num(allCost) + '닢 · 부하 ' + n + '명 충성 +' + k.allLoyal + ').');
    } else {
      var pick = await UI.choose('누구에게 특별 보너스를 줄까', low.map(function (m, i) {
        var d = G.MATE[m.id], full = loyalOf(m) >= 100;
        return { label: U.esc(d.name), right: '충성 ' + loyalOf(m) + (full ? ' · 이미 최고' : ' → ' + Math.min(100, loyalOf(m) + k.oneLoyal)), value: i, disabled: full, icon: 'heart' };
      }), { width: 560 });
      if (pick == null) return;
      var m = low[pick]; if (!m || p.gold < k.oneCost || loyalOf(m) >= 100) return;   // 막힌 줄도 누르면 고른 값이 온다 (UI.choose)
      p.gold -= k.oneCost;
      var b0 = loyalOf(m), g = raise(m, k.oneLoyal), sp = mateSp(m);
      if (G.Audio) G.Audio.sfx('prize');
      await UI.say(G.MATE[m.id].name + ', 그동안 수고 많았다. 이건 너만을 위한 보너스다.', { name: p.name, portrait: p.portrait });
      await UI.say(b0 < 40 ? '…저 같은 사람에게 이런 큰돈을요? 제독을 오해하고 있었나 봅니다. 이 은혜는 잊지 않겠습니다.' : b0 < 75 ? '이렇게 큰 보너스를… 감사합니다, 제독! 앞으로도 힘껏 모시겠습니다.' : '제독, 돈이 아니어도 저는 제독을 따릅니다. …그래도 기쁜 건 어쩔 수 없군요!', sp);
      UI.toast(G.MATE[m.id].name + '의 충성 ' + b0 + ' → ' + loyalOf(m) + ' · 금화 −' + U.num(k.oneCost), 'heart', 4800);
      G.State.log(G.MATE[m.id].name + '에게 특별 보너스를 주었다 (금화 ' + U.num(k.oneCost) + '닢 · 충성 +' + g + ').');
    }
    if (G.Game.refreshHud) G.Game.refreshHud();
  };

  // ---------------------------------------------------------------- information (rumours about discoveries)
  function askedOnChart(id) {
    var marks = S().marks, mark = marks && marks[id];
    return mark && (mark.mode === 'rumor' || mark.u != null);
  }
  // 같은 위치를 「정보를 듣는다」에서 다시 사지 않게 한다. 조달·측량·세계일주는 별도 안내가 있다.
  T.infoContract = function () {
    var k = S().contract;
    return k && k.disc && !k.circ && askedOnChart(k.disc) ? null : k;
  };
  /* 정보: 후원자와 계약을 맺었을 때만 — 그 계약(발견·해도 작성·물건 조달·세계일주)에 관한 이야기를 들려준다.
     무엇을 맡았는지 모르면 술집 주인도 들려줄 말이 없다. (가벼운 소문은 손님·동료·후원자에게서 따로 듣는다) */
  T.info = async function (c) {
    var s = S(), cur = C.current(), m = master(), k = s.contract;
    if (k && !T.infoContract()) return;
    if (C.langLv(c) === 0) { await C.say(m, '……?'); await C.mate('말이 통하지 않는 것만은 어쩔 수가 없군요.'); return; }
    if (!k) { await C.say(m, '정보라... 자네가 무슨 일을 맡았는지 알아야 그에 맞는 이야기를 해 주지. 먼저 후원자와 계약을 맺고 오게.'); return; }
    if (cur.asked >= G.BALANCE.tavernInfoLimit) { await C.say(m, '정보? 오늘은 더 이상 그런 것은 없네.'); return; }
    var price = 20 + c.size * 15;
    var v = await C.ask(m, '「' + G.Errand.name(k) + '」 일이라고? 자, 우리 가게 술을 마시면 아는 대로 가르쳐 주지. 한 잔에 금화 ' + price + '닢이네.', [{ label: '술을 산다', value: 1 }, { label: '그만둔다', value: 0 }]);
    if (!v) return;
    if (s.player.gold < price) { await C.say(m, '돈 먼저 지불하게.'); return; }
    s.player.gold -= price; cur.asked++;
    await C.say(m, T.contractInfo(c, k));
  };
  /** 계약한 일에 대해 이 도시 술집 주인이 아는 이야기 (단서·해도 표시도 함께 남긴다) */
  T.contractInfo = function (c, k) {
    var s = S(), t = k.task || {}, src = U.pick(['확실히 ', '그러고 보니 ', '이건 어떤 선원한테서 들은 이야기인데, ']);
    if (k.circ) {
      var left = ['capegood', 'malacca', 'newstrait'].filter(function (id) { return G.DISC[id] && !G.Disc.foundByMe(id); }).map(function (id) { return '「' + G.DISC[id].name + '」'; });
      return left.length ? '세계를 한 바퀴 돈다고? 배짱 좋군. ' + left.join('·') + U.jx(left[left.length - 1], '을/를') + ' 지나야 한 바퀴가 된다더군. 남쪽 바다는 폭풍이 거세니 배를 단단히 손보고 가게.'
        : '이제 남은 건 처음 떠난 항구로 무사히 돌아가는 것뿐이네. 여기까지 왔으면 거의 다 왔군.';
    }
    if (t.kind === 'survey') {
      if (t.done) return '그 바다의 해도는 이미 채웠군. 이제 후원자에게 가져가면 되겠네.';
      return T.whereText(c, { how: 'sea', lon: t.lon, lat: t.lat }) + '\f그 바다까지 배를 몰아 가서 해도를 채우게. 돌아오면 후원자에게 보여 줄 수 있지.';
    }
    if (t.kind === 'procure') {
      var g = G.GOOD[t.good], cargo = s.fleet.cargo[t.good], left = t.qty - (cargo ? cargo.q : 0);
      if (!g) return '어떤 물건인지 장부에서 이름을 다시 확인해 주겠나?';
      if (left <= 0) return U.j(g.name, '은/는') + ' 이미 ' + t.qty + '통을 채웠군. 후원자에게 가져가 계약을 마치게.';
      var sellers = G.CITY_DATA.filter(function (city) {
        if (!city || !R.cityExists(city) || !R.facilities(city).trade) return false;
        var level = s.invest && s.invest[city.id] ? R.investLv(city.id) : 0;
        return R.cityGoods(city, level).indexOf(t.good) >= 0;
      }).map(function (city) {
        return { city: city, dist: G.Geo.dist(c.lon, c.lat, city.lon, city.lat) };
      }).sort(function (a, b) { return a.dist - b.dist; }).slice(0, 3);
      if (!sellers.length) return U.j(g.name, '은/는') + ' 요즘 어느 교역소에서 파는지 모르겠네. 앞으로 ' + left + '통이 더 필요하군.';
      return U.j(g.name, '이/가') + ' 나오는 교역소라면 ' + sellers.map(function (x) { return x.city.name; }).join('·') + '에 있네. 장부에 한 통씩 줄을 그어 가며 채우게. 앞으로 ' + left + '통이면 되겠군.';
    }
    var d = G.DISC[k.disc];
    if (!d) return '그런 이야기는 들어 본 적이 없네.';
    if (d.chainStudy && !G.Disc.available(d)) return G.Disc.hintText(d) || '이곳의 실마리가 될 발견부터 기록해 보게.';
    G.Disc.addHint(d.id, 'contract:' + k.sponsor);
    if (d.how === 'city') {
      var cc = G.CITY_DATA[d.city], here = !cc ? '' : cc.id === c.id ? '바로 이 도시일세. ' : cc.name + '에 가면 ';
      if (d.by && G.Disc.artistAround && G.Disc.artistAround(d)) { var am = G.MATE[d.by]; return src + G.Disc.hintText(d) + ' 그걸 만든 ' + am.name + U.jx(am.name, '을/를') + ' 만나 이야기해 보게. 요즘 어디서 지내는지는 술집마다 소문이 다르더군.'; }
      if (G.Disc.isBuilding && G.Disc.isBuilding(d)) return src + G.Disc.hintText(d) + ' ' + here + '거리를 걷다 그 건물 앞에 가서 직접 보게.';
      return src + G.Disc.hintText(d) + ' ' + here + '건물들을 하나하나 둘러보면 눈에 띌 걸세.';
    }
    if (d.how === 'trade' || d.how === 'special' || d.lon == null) return src + G.Disc.hintText(d);
    T.markRumour(c, d);
    return src + G.Disc.hintText(d) + ' ' + T.whereText(c, d);
  };
  // ---------------------------------------------------------------- 현지 소문: 이미 아는 목표의 방향을 좁힌다
  // 책·소문이 '무엇이 있는가'를 알려 준다면, 그 고장 사람들은 '어느 쪽으로 며칠'을 알려 준다 (현지 소문)
  var ASK_RANGE = 24;
  /** 이 도시에서 물어볼 만한 목표: 단서가 있거나 계약한, 아직 못 찾은 곳 중 가까운 것 */
  T.targets = function (c) {
    var s = S(), ids = Object.keys(s.hints);
    if (s.contract && !s.contract.circ && s.contract.disc && ids.indexOf(s.contract.disc) < 0) ids.push(s.contract.disc);
    return ids.map(function (id) { return G.DISC[id]; }).filter(function (d) {
      if (!d || G.Disc.foundByMe(d.id) || d.how === 'trade' || d.how === 'city' || d.id === 'circum') return false;
      if (d.chainStudy && !G.Disc.available(d)) return false;
      // 수소문으로 해도에 올린 곳은 거리가 멀어 표시 범위가 넓어도 다시 묻지 않는다.
      if (d.wreck || askedOnChart(d.id)) return false;
      var at = G.Disc.position(d);
      return at && G.Geo.dist(c.lon, c.lat, at.lon, at.lat) <= ASK_RANGE;
    }).sort(function (a, b) {
      var ka = s.contract && s.contract.disc === a.id ? 0 : 1, kb = s.contract && s.contract.disc === b.id ? 0 : 1;
      var aa = G.Disc.position(a), bb = G.Disc.position(b);
      return ka - kb || G.Geo.dist(c.lon, c.lat, aa.lon, aa.lat) - G.Geo.dist(c.lon, c.lat, bb.lon, bb.lat);
    });
  };
  /** 이 도시에서 본 그곳의 방향·거리 (뭍길·뱃길 어림) */
  T.whereText = function (c, d) {
    var at = G.Disc.position(d);
    if (!at) return '최근에는 목격 소식이 없네. 항구에서 새 소식을 기다려 보게.';
    var land = d.how === 'land', dock = c.dock || [c.lat, c.lon];
    var from = land ? [c.lon, c.lat] : [dock[1], dock[0]], to = [at.lon, at.lat];
    var dist = G.Geo.dist(from[0], from[1], to[0], to[1]);
    var dir = U.dirName(Math.atan2(to[1] - from[1], G.Geo.wrapLon(to[0] - from[0])));
    var toward = dist < 0.05 ? '바로 이 근처' : '여기서 ' + dir + '쪽';
    var where, pl;
    if (land && (!c.port || dist <= 2.5) && G.LandNav && G.LandNav.clear(from, to)) {
      where = '성문을 나서 ' + (dist < 0.05 ? '가까운 곳을 살펴보게.' : dir + '쪽으로 뭍길을 잡게. 걸어서 ' + Math.max(1, Math.round(dist / 0.3)) + '일쯤일세.');
    } else if (!c.port) {
      where = land ? '목표는 ' + toward + '일세. 성문 밖에서 물을 건너지 않고 이어지는 길을 찾아보거나, 항구에서 배로 돌아가 상륙할 곳을 살펴보게.'
        : toward + ' 바다에 있네. 여기서는 항구까지 나가 배를 타고 그 해역으로 가게.';
    } else if (!land && dist < 0.8) {
      where = '바로 이 앞바다 이야기일세. 출항해서 ' + (dist < 0.05 ? '부두 가까운 물길' : dir + '쪽 물길') + '을 살펴보게.';
    } else {
      pl = G.Plan && G.Plan.expedition([dock[1], dock[0]], d, null);
      where = '목표는 ' + toward + '일세. ' + (pl ? '배를 타고 ' + pl.out + '일쯤 잡게.' : '뱃길은 해안선을 보고 잡게.');
      if (land) where += pl ? ' 해안에 배를 대고 뭍길로 ' + Math.max(1, pl.walk) + '일쯤 들어가면 되네.' : ' 근처에 닿으면 탐험대가 오를 수 있는 해안을 찾아보게.';
    }
    var terrain = land && G.Geo.terrain(at.lon, at.lat);
    var advice = { desert: ' 물통은 하나 더 챙기게. 모래뿐인 길이더군.', mountain: ' 산길에서는 해 지기 전에 쉴 곳을 잡아 두게.', jungle: ' 밀림에 들어가면 돌아올 길에 표식을 남겨 두게.' };
    return where + (advice[terrain] || '');
  };
  /** 해도에 그 방향을 표시한다 (이미 더 좁혀 두었으면 그대로) */
  T.markRumour = function (c, d) {
    if (d && d.chainStudy && !G.Disc.available(d)) return false;
    var at = G.Disc.position(d); if (!at) return false;
    var s = S(), dist = G.Geo.dist(c.lon, c.lat, at.lon, at.lat);
    var mk = s.marks || (s.marks = {}), u = U.clamp(dist * 0.15, 0.3, 1.2);
    if (!mk[d.id] || mk[d.id].u == null || mk[d.id].u > u) {
      mk[d.id] = { t: s.day, mode: 'rumor', u: u };
      if (G.Explore) G.Explore.ver++;
      UI.toast('해도에 「' + d.name + '」 쪽을 표시해 두었다.', 'map', 4000);
      return true;
    }
    return false;
  };
  T.askStoryLead = async function (c) {
    var leads = G.Arslan.tavernLeads(c);
    if (!leads.length) return;
    var picked = leads[0].id;
    if (leads.length > 1) {
      picked = await UI.choose('〈달무리〉의 어떤 이야기를 물을까?', leads.map(function (lead) {
        return { label: lead.label, right: lead.right, value: lead.id, icon: 'scroll' };
      }), { width: 700 });
    }
    var lead = G.Arslan.tavernLeads(c).find(function (x) { return x.id === picked; });
    if (!lead) return false;
    var speaker = master();
    if (!C.langLv(c)) {
      var translator = S().mates.some(function (m) { return m.id === 'ar_gulizar'; });
      if (translator) speaker = T.duo(G.Arslan.who('G'));
      else return C.mate('말이 통하면 저 주인에게도 물어볼 만하겠군요. 통역할 사람이 필요합니다.');
    }
    await C.say(speaker, lead.text);
  };
  T.askTarget = async function (c) {
    var s = S(), cur = C.current(), m = master();
    if (C.langLv(c) === 0) { await C.say(m, '……?'); await C.mate('말이 통하지 않으니 물어볼 수가 없군요.'); return; }
    var list = T.targets(c);
    if (!list.length) { await C.say(m, '그런 곳은 이 근처에서 들어 본 적이 없네.'); return; }
    var d = list[0];
    if (list.length > 1) {
      var i = await UI.choose('어느 곳을 물어볼까?', list.map(function (x, k) {
        var at = G.Disc.position(x), dist = G.Geo.dist(c.lon, c.lat, at.lon, at.lat);
        return { label: x.name + (s.contract && s.contract.disc === x.id ? ' ★계약' : ''), right: G.DISC_CATS[x.cat] + ' · ' + (dist < 8 ? '이 근처' : '조금 먼 곳'), value: k, icon: 'map', desc: G.Disc.hintText(x) };
      }), { width: 720 });
      if (i == null) return;
      d = list[i];
    }
    var price = 20 + c.size * 15;
    var v = await C.ask(m, '「' + d.name + '」에 대해서라? 한 잔 사면 아는 대로 말해 주지. 금화 ' + price + '닢이네.', [{ label: '술을 산다', value: 1 }, { label: '그만둔다', value: 0 }]);
    if (!v) return;
    if (s.player.gold < price) { await C.say(m, '돈 먼저 지불하게.'); return; }
    await C.say(m, '「' + d.name + '」 말인가? ' + T.whereText(c, d));
    if (S() !== s || !T.markRumour(c, d)) return;
    s.player.gold -= price;
    if (cur) cur.asked = (cur.asked || 0) + 1;
  };

  /** 아직 모르는 발견물 하나를 소문으로 고른다. 이야기 갈래(talk) 가운데 자연·생물·민족·근세 건물만 (교역품·보물은 교역소, 옛 것은 도서관).
      개척 단계(G.Frontier)가 닿은 것만,
      가까운 지역부터 — 명성이 오르면 먼 곳 이야기도. 맛보기·관문처럼 온 세상이 떠드는 이야기는 멀어도 돈다 */
  /** 주점 손님(술꾼·여급·이름난 여급)의 소문은 이 주점에 도는 3건 안에서만 (js/systems/tavernrumor.js G.TavernRumor) — 난이도 낮은 순·가까울수록·찾으면 새로·30일마다 새로.
      opts.stack이 없는 부르기(항해사 정보 등)는 예전처럼 T.rumourFree */
  T.rumour = function (c, opts) {
    if (opts && opts.stack && G.TavernRumor) return G.TavernRumor.next(c);
    return T.rumourFree(c, opts);
  };
  T.rumourFree = function (c, opts) {
    var src = 'tavern:' + c.id;
    var cand = G.TavernRumor.candidates(c, src);
    if (!(opts && opts.stack)) cand = cand.filter(function (d) { return !G.Disc.hasHint(d.id); });
    if (!cand.length) return null;
    return U.weighted(cand, function (d) {
      var w = 1 / (1 + G.REGION_DIST[c.region][d.reg]) * (d.pw <= 2 ? 2 : 1) * G.Disc.rumourW(d, src);
      return G.Frontier && G.Frontier.hot(d) ? w * 3 + 0.4 : w;
    });
  };
  function tellDiscovery(c, d, voice, who, m, written) {
    var s = S(), src = voice === 'mate' ? 'mate:' + m.id : voice === 'rival' ? 'rival' : 'tavern:' + c.id;
    var text = G.TavernRumor.clue(c, d, voice, m, written);
    return UI.say(text, who).then(function () {
      if (S() === s) G.Disc.noteHint(d, src, {
        record: 'evidence', title: d.name + ' 단서', body: text.split('\f').join('\n\n'), source: c.name + ' · ' + who.name
      });
    });
  }

  // ---------------------------------------------------------------- random guests
  T.look = async function (c) {
    var cur = C.current();
    if (cur.looked) { UI.toast('눈에 띄는 손님은 없다.', 'eye'); return; }
    cur.looked = true;
    await T.encounter(c, true);
  };
  T.candidates = function (c) {
    var s = S(), y = s.date.y;
    // 항해사는 저마다 한 도시에 머물다 한 달에 한 번 옮겨 다닌다(G.MateMove) — 지금 이 도시에 있는 사람만
    var pool = G.MateMove ? G.MateMove.here(c.id) : G.MATES.filter(function (m) { return m.reg.indexOf(c.region) >= 0; });
    return pool.filter(function (m) {
      if (s.mates.some(function (x) { return x.id === m.id; }) || s.flags['gone_' + m.id]) return false;
      if (G.MateDismiss && G.MateDismiss.returning(m.id)) return !(G.Elves && G.Elves.mateAway(m));
      // 해가 맞고, 그 사람이 활약한 바닷길이 알려진 뒤에야 나타난다
      return G.Frontier ? G.Frontier.mateReady(m, y) : (y >= m.y[0] && y <= m.y[1]);
    });
  };
  /** 술집 주인·여관 안주인의 귀띔: 근처 도시에 머문다는 항해사 (많아야 둘). 없으면 빈 글 */
  T.mateHint = function (c) {
    if (!G.MateMove) return '';
    var y = S().date.y;
    var near = G.MateMove.nearby(c, function (m) { return G.Frontier ? G.Frontier.mateReady(m, y) : (y >= m.y[0] && y <= m.y[1]); }).slice(0, 2);
    if (!near.length) return '';
    var by = [];   // 같은 도시면 한데 묶는다
    near.forEach(function (n) {
      if (G.MateKnow) G.MateKnow.know(n.m.id, n.c.id, 'rumor');   // 귀띔으로 들은 행방 (js/systems/mateknow.js)
      var left = G.MateMove.hear(n.m.id, n.c.id);
      if (left > 0) { by.push({ c: n.c, names: [n.m.name], left: left }); return; }
      var g = by.filter(function (b) { return b.c === n.c && !b.left; })[0]; if (g) g.names.push(n.m.name); else by.push({ c: n.c, names: [n.m.name] });
    });
    return '\n' + by.map(function (b) { var nm = b.names.join('·'); return U.j(nm, '은/는') + ' 요즘 ' + b.c.name + '에 머문다더군' + (b.left ? '. 앞으로 ' + b.left + '일 동안은 거기에 있을 걸세' : ''); }).join('. ') + (by.some(function (b) { return !b.left; }) ? '. 사람은 늘 옮겨 다니니, 한 달쯤 지나면 또 모르지.' : '.');
  };
  T.encounter = async function (c, force) {
    var cur = C.current(); cur.looked = true;
    var r = U.rand();
    var cands = T.candidates(c);
    if (cands.length && r < 0.45) return T.meetMate(c, U.pick(cands));
    if (r < 0.62) return T.drinker(c);
    if (r < 0.77) return T.challenger(c);
    if (r < 0.9 && T.rivalHere(c)) return T.rival(c);
    if (force) { UI.toast('오늘은 눈에 띄는 손님이 없다.', 'eye'); }
  };

  T.meetMate = async function (c, m) {
    var v = await UI.ask('[' + m.name + ']' + U.jx(m.name, '이/가') + ' 술을 마시고 있다.', [{ label: '말을 건다', value: 1 }, { label: '무시한다', value: 0 }], {});
    if (!v) return;
    await T.talkMate(c, m);
  };
  /** 그 시대 사람의 개인 작품: 그린(만든) 사람을 만나 이야기하면 그 작품을 발견한다 (G.Disc.checkPerson) */
  var ART_LINE = {
    monalisa: '피렌체의 한 부인을 그리고 있습니다. 벌써 몇 해째 붓을 놓지 못하고 있지요. 저 미소를 아직 다 옮기지 못했거든요.',
    lastsupper: '밀라노 수도원 식당 벽에 「너희 가운데 하나가 나를 팔리라」 하는 순간을 그렸습니다. 열두 사람의 얼굴이 저마다 다르게 놀라지요.',
    creation: '교황 성하께서 시스티나 예배당 천장을 맡기셨습니다. 날마다 비계 위에 누워 창세기를 그리느라 목이 굳어 버렸소.',
    david: '모두 버린 대리석 덩어리 속에 거인을 쓰러뜨릴 소년이 있었소. 나는 그를 꺼내 주었을 뿐이오.',
    birthvenus: '메디치 가문을 위해 바다에서 태어나는 여신을 그렸습니다. 조개껍데기를 타고 바람에 실려 뭍에 닿는 순간이지요.',
    pirireis: '내가 모은 지도들을 모두 겹쳐 한 장에 그렸소. 제노바 사람 콜롬보의 지도도 들어 있지. 서쪽 바다 건너 새 땅까지.',
    rakubowl: '물레를 쓰지 않고 손으로 빚게 했소. 검고 투박하지만, 손에 쥐면 차 한 잔이 온 세상이 되지.',
    tsukumonasu: '가지 모양의 작은 차통이오. 성 하나와 바꾸겠다는 사람도 있었지만, 다도의 마음은 값으로 매길 수 없소.',
    shahnameh: '샤 타흐마스프의 『샤나메』에 그림을 그려 넣는 일을 이끌고 있소. 영웅 로스탐의 이야기가 이백 장이 넘는 그림이 될 것이오.'
  };
  T.artWorks = async function (m) {
    if (!G.Disc || !G.Disc.checkPerson) return;
    var ds = G.Disc.checkPerson(m.id);
    for (var i = 0; i < ds.length; i++) {
      await UI.say(ART_LINE[ds[i].id] || ('제가 만든 「' + ds[i].name + '」' + U.jx(ds[i].name, '을/를') + ' 보여 드리지요.'), T.mateSpeaker(m));
      await G.Disc.find(ds[i], 'city');
    }
  };

  /** 서로 아는 말 가운데 가장 잘 통하는 것 — {lv:0~3, li:언어번호} */
  function comm(m) {
    var best = { lv: 0, li: -1 };
    for (var k in m.lg) {
      var lv = Math.min(m.lg[k], R.lang(+k));
      if (lv > best.lv || (lv > 0 && lv === best.lv && +k === m.nativeLang)) best = { lv: lv, li: +k };
    }
    return best;
  }
  T.comm = comm;
  /** 명부에서 지금 바로 고용할 수 있는 사람만 센다. 경쟁자와 이야기의 영입 제한도 구별한다. */
  T.hirable = function (c) {
    var s = S();
    return T.candidates(c).filter(function (m) {
      return s.player.fame >= m.fame && (m.pirateRecruit || comm(m).lv > 0) &&
        !(s.arslan && G.Arslan.refuses(m, s));
    });
  };
  T._mateCard = function (m, c) { return mateCard(m, c, function () {}); };   // 시험용
  T.mateSpeaker = function (m) {
    var cm = comm(m), li = cm.li;
    if (li < 0 && m.nativeLang != null) li = m.nativeLang;
    if (li < 0) for (var k in m.lg) { if (li < 0 || m.lg[k] > m.lg[li]) li = +k; }
    return { name: m.name, portrait: G.Scenes.mateSpec(m.id), half: G.Img.chain.mateHalf(m.id), lang: cm.lv, li: li >= 0 ? li : null };
  };
  function skillLine(m) {
    var out = [];
    for (var k in m.sk) { var d = G.SKILL_BY_ID[k]; if (d) out.push(d.name + ' ' + m.sk[k]); }
    return out.join(' · ');
  }
  function pips(n) { return '●●●'.slice(0, n) + '○○○'.slice(0, 3 - n); }

  /** 항해사 한 사람과 마주 앉는다 — 정보를 듣거나 고용한다 */
  T.talkMate = async function (c, m, quiet) {
    if (G.MateKnow && m && !m.rival && G.MATE[m.id]) G.MateKnow.know(m.id, c.id, 'met');
    await T.artWorks(m);     // 손님과 명부에서 만나는 사람 모두 본인이 만든 작품을 보여 준다.
    var who = T.duo(T.mateSpeaker(m));
    if (!quiet) await UI.say(m.desc, {});
    for (;;) {
      var w = await UI.ask('무슨 용건인가?', [{ label: '정보를 듣는다', value: 'info' }, { label: '능력치를 살펴본다', value: 'card' }, { label: '부하로 고용한다', value: 'hire' }, { label: '떠난다', value: null }], who);
      if (!w) return;
      if (w === 'info') { await T.mateInfo(c, m, who); continue; }
      if (w === 'card') { if (await T.showCard(c, m) === 'hire' && await T.hireMate(c, m, who)) return; continue; }   // 고용하기 전에 능력치·특기·말을 본다 (2026-10-20)
      if (await T.hireMate(c, m, who)) return;
    }
  };

  /* 항해사에게 듣는 이야기 (2026-10-11 사용자 규칙)
     · 그 사람이 아는 것만: 뱃사람이면 누구나 바다·땅 모양(지리·자연), 과학=생물·자연, 역사학=유적, 세공=보물, 회계·요리=교역품, 신학·음악·웅변=민족, 그리고 그 사람과 얽힌 발견(d.by)
     · 그 사람이 지금 머무는 지역(이 도시의 지역)의 이야기만
     · 한턱을 내야 입을 연다 · 한 번에 하나만 · 항해를 다녀와 다시 만나면 또 들을 수 있다 (s.sailNo — js/scenes/sea.js 출항 때 늘어난다) */
  var MATE_KNOWS = { sci: ['creature', 'nature'], hist: ['ruin'], craft: ['treasure'], acct: ['trade'], cook: ['trade'], theo: ['people'], music: ['people'], speech: ['people'] };
  T.mateKnows = function (m, c) {
    var s = S(), cats = { geo: 1, nature: 1 }, src = 'mate:' + m.id;
    for (var k in m.sk) if (m.sk[k] > 0 && MATE_KNOWS[k]) MATE_KNOWS[k].forEach(function (x) { cats[x] = 1; });
    return G.DISCOVERIES.filter(function (d) {
      if (d.how === 'trade' ? !d.regions || d.regions.indexOf(c.region) < 0 : d.reg !== c.region) return false;
      if (!(cats[d.cat] || d.by === m.id)) return false;                                // 그 사람이 아는 갈래만
      if (!G.TavernRumor.canTell(d, src)) return false;
      if (d.id === 'mu' || d.id === 'antpeople') return s.player.fame > 5000;
      return true;
    });
  };
  T.mateInfo = async function (c, m, who) {
    var s = S(), told = s.mateTold || (s.mateTold = {}), no = s.sailNo || 0;
    if (!comm(m).lv) { await C.mate('말이 한 마디도 통하지 않습니다. 통역을 구하거나 저 사람의 말을 익혀야겠습니다.'); return; }
    if (told[m.id] === no) { await UI.say(U.pick(['한 잔에 한 이야기면 값은 맞췄지. 바다에 한 번 나갔다 돌아오면 또 이야기하세.', '잔을 비우는 데야 잠깐이지만, 새 소식은 배가 실어 와야지. 다음 항해를 마치고 다시 들르게.']), who); return; }
    var cand = T.mateKnows(m, c);
    if (!cand.length) { await UI.say(U.pick(['이 바다라면 내가 해 줄 만한 이야기가 없군. 내가 아는 건 다른 데 이야기라서 말이야.', '글쎄, 이 근방 일이라면 나도 들은 게 없네.']), who); return; }
    var price = 15 + (c.size || 1) * 10;
    var v = await UI.ask('내 이야기가 듣고 싶나? 목이 칼칼한데, 한잔 사 주면 아는 걸 하나 말해 주지. (금화 ' + price + '닢)', [{ label: '한턱낸다', value: 1 }, { label: '그만둔다', value: 0 }], who);
    if (!v) return;
    if (S() !== s || told[m.id] === no) return;
    if (s.player.gold < price) { UI.toast('소지금이 모자랍니다.', 'coin'); return; }
    var src = 'mate:' + m.id;
    var d = U.weighted(cand.filter(function (x) { return G.TavernRumor.canTell(x, src); }),
      function (x) { return (x.by === m.id ? 3 : 1) * (x.pw <= 2 ? 2 : 1) * G.Disc.rumourW(x, src); });
    if (!d) { await UI.say('그 소식은 이미 자네 일지에 있군. 다음에 새 소식이 들어오면 들려주지.', who); return; }
    s.player.gold -= price; told[m.id] = no;
    if (G.Game.refreshHud) G.Game.refreshHud();
    await tellDiscovery(c, d, 'mate', who, m);
  };

  /** 고용 절차. 말은 일부만 통해도 되며, 덜 통할수록 처음 충성심이 낮다. 성사되면 true */
  T.hireMate = async function (c, m, who) {
    var s = S(), cm = comm(m);
    var storyCast = G.Story && G.Story.isFreeCast && G.Story.isFreeCast(m);
    if (G.Elves && G.Elves.mateAway(m)) return false;
    if (storyCast && (!c || T.candidates(c).indexOf(m) < 0)) return false;
    if (m.pirateRecruit && (!c || T.candidates(c).indexOf(m) < 0)) return false;
    if ((m.chinaRotation || m.japanRotation || m.koreaRotation || m.windsaltRotation || m.monsoonRotation || m.africanRotation || m.steppeRotation) && (!G.Frontier.mateReady(m) || s.flags['gone_' + m.id] || s.mates.some(function (x) { return x.id === m.id; }))) return false;
    if (!m.pirateRecruit && (m.windsaltRotation || m.monsoonRotation || m.africanRotation || m.steppeRotation) && (!c || G.MateMove.range(m.id).indexOf(c.id) < 0)) return false;
    who = who || T.duo(T.mateSpeaker(m));
    if (!cm.lv && !m.pirateRecruit) { await C.mate('말이 한 마디도 통하지 않습니다. 통역을 구하거나 저 사람의 말을 익혀야겠습니다.'); return false; }
    if (s.player.fame < m.fame) { await UI.say('자네 밑에서 일하라고? 미안하지만 아직 자네 이름은 들어 본 적이 없군. (필요 명성 ' + U.num(m.fame) + ')', who); return false; }
    var note = cm.lv >= 3 ? '' : !cm.lv ? '\n말은 통하지 않지만 손짓과 숫자로 품삯을 정할 수 있다.' : '\n' + G.LANGS[cm.li] + '가 ' + (cm.lv === 1 ? '조금' : '어지간히') + '밖에 통하지 않는다. 손짓을 섞으면 뜻은 전해지겠지만, 처음에는 마음을 다 열지 않을 것이다.';
    var ok = await UI.confirm(U.j(m.name, '을/를') + ' 월급 금화 ' + U.num(R.mateWage(m.id)) + '닢에 고용하겠습니까?' + note, '고용한다', '그만둔다');
    if (!ok) return false;
    // 급료가 버거우면 경리(없으면 부관)가 말린다 — 그래도 들일 수는 있다
    var warn = G.Cabins && G.Cabins.wageWarning(R.mateWage(m.id));   // 마녀 열여섯이 모이면 마녀는 무급 (js/systems/coven.js)
    if (warn) {
      await UI.say(warn.text, G.Cabins.warnSpeaker());
      if (!await UI.confirm('그래도 ' + U.j(m.name, '을/를') + ' 고용하겠습니까?', '고용한다', '그만둔다')) return false;
    }
    if (G.Elves && G.Elves.mateAway(m)) return false;
    if (storyCast && (S() !== s || T.candidates(c).indexOf(m) < 0)) return false;
    R.tidyCaptains();
    var role = G.ROLES.map(function (r) { return r.id; }).filter(function (rid) { return !s.mates.some(function (x) { return x.role === rid; }); })[0] || 'none';
    var nm = { id: m.id, role: role, joined: U.dateNum(s.date), loyal: 40 + cm.lv * 10, from: c.id };   // from: 처음 만난 도시 (둘째 부인의 집 — wives.js)
    if (m.pirateRecruit) nm.loyal = Math.max(nm.loyal, G.BALANCE.wanted.recruit.loyalty);
    if (role === 'none') { var free = s.fleet.ships.slice(1).filter(function (x) { return !R.captain(x); })[0]; if (free) { nm.role = 'captain'; nm.ship = free.uid; } }   // 빈 배가 있으면 선장으로
    if (!G.State.recruitMate(s, nm, 'tavern')) return false;
    role = nm;
    if (G.MateDismiss) G.MateDismiss.hired(nm);
    if (G.CrewAuto) G.CrewAuto.refresh();   // 기함의 빈 방이나 다른 배 자리에 능력에 맞게 (js/systems/crewauto.js)
    G.State.log(U.j(m.name, '이/가') + ' 동료가 되었다.');
    await UI.say(U.pick(['좋소, 당신과 함께 가지. 실망시키지 마시오.', '재미있겠군. 잘 부탁하오, 제독.', '당신의 배에 오르겠소. 세상 끝까지라도.']), who);
    UI.toast(m.name + ' 동료가 되었다. (' + roleName(role) + ')', 'people');
    if (cm.lv < 3) UI.toast('말이 다 통하지 않아 처음 충성심이 낮습니다.', 'info', 4200);
    if (G.Achieve && G.Achieve.afterHire) { try { await G.Achieve.afterHire(m.id); } catch (e) { console.error(e); } }   // 동료 업적 (일당 수집 완료 등)
    return true;
  };

  /** 술집·여관에서 손님을 뒤지지 않고 바로 항해사를 찾는다 — 능력치를 보고 고른다 */
  T.hire = async function (c, keeper) {
    var s = S();
    var list = function () { return keeper ? T.candidates(c) : T.hireList(c); };   // 술집 명부에는 머무는 경쟁 탐험가도 (여관 안주인은 모른다)
    var cands = list(), met = false;
    if (G.MateKnow) cands.forEach(function (x) { if (!x.rival && G.MATE[x.id]) G.MateKnow.know(x.id, c.id, 'met'); });   // 명부에서 본 항해사 (수첩 「철새」 · js/systems/mateknow.js)
    if (!cands.length) {
      var away = keeper ? null : T.rivalsStaying(c).filter(function (r) { return r.atSea; })[0];
      await C.say(keeper || master(), (!keeper ? '배를 타겠다는 사람 말인가? 지금 이 도시에는 눈에 띄는 자가 없군.' : keeper.name === '여관 주인' ? '배를 타겠다는 사람 말씀입니까? 지금 이 도시에는 눈에 띄는 사람이 없습니다.' : '배를 타겠다는 사람 말이에요? 지금 이 도시에는 눈에 띄는 사람이 없네요.') + T.mateHint(c) + (away && G.RIVAL_STAYS[away.name].away ? '\f' + G.RIVAL_STAYS[away.name].away : ''));
      return;
    }
    for (;;) {
      var cur = C.current(), canLook = !keeper && cur && cur.kind === 'tavern' && !cur.looked;
      var m = await pickMate(c, cands, canLook);
      if (m === 'look') return T.look(c);
      if (!m) return met;
      met = true;
      if (m.rival) await T.rivalTalk(c, m.rival);   // 이야기는 하지만 고용은 안 된다
      else await T.talkMate(c, m);
      cands = list();
      if (!cands.length || G.CityWork.tired()) return true;
    }
  };
  /** 「항해사를 찾는다」 명부: 고용할 수 있는 항해사 + 이 도시에 머무는 경쟁 탐험가(바다에 나가 있지 않을 때 — 고용할 수 없다) */
  T.hireList = function (c) {
    return T.candidates(c).concat(T.rivalsStaying(c).filter(function (r) { return !r.atSea; }).map(function (r) { return T.rivalCard(r.name); }));
  };
  /** 명부에 올릴 경쟁 탐험가 카드 (G.RIVAL_STAYS[이름].card) */
  T.rivalCard = function (nm) {
    var k = (G.RIVAL_STAYS[nm] || {}).card || {}, md = G.SeaFolk && G.SeaFolk.rivalMate ? G.SeaFolk.rivalMate(nm) || {} : {};   // 동료와 같은 사람이면 능력치·특기·말은 그 항해사의 것
    return { id: 'rival:' + nm, rival: nm, name: nm, g: k.g || md.g || 'm', y: k.y || md.y || [0, 0], st: k.st || md.st || [], sk: k.sk || md.sk || {}, lg: k.lg || md.lg || {}, fame: 0, wage: 0, desc: k.desc || md.desc || '' };
  };

  /** 항해사 명부: 왼쪽에 이름, 오른쪽에 능력치·특기·말. 고르면 그 사람을 돌려준다 */
  function pickMate(c, cands, canLook) {
    var s = S();
    var list = cands.slice().sort(function (a, b) {
      var al = s.player.fame < a.fame ? 1 : 0, bl = s.player.fame < b.fame ? 1 : 0;
      return al - bl || a.fame - b.fame;
    });
    var win = UI.window({
      title: '항해사를 찾는다', icon: 'people', width: 1180, height: 700, parch: false,
      clickAny: false, buttons: canLook ? [{ label: '손님을 둘러본다', icon: 'eye', value: 'look' }] : null,
      html: '<div class="hirebox"><div class="hire-list"></div><div class="hire-card parch"></div></div>'
    });
    var listEl = win.content.querySelector('.hire-list');
    var cardEl = win.content.querySelector('.hire-card');
    var sel = list[0];
    list.forEach(function (d) {
      var lock = !d.rival && s.player.fame < d.fame, cm = comm(d);
      var row = U.el('div', 'hire-row' + (lock ? ' lock' : ''),
        '<span class="nm"><span class="mb-face"></span>' + U.esc(d.name) + '</span>' +
        '<span class="rt">' + (d.rival ? '고용 불가' : lock ? '명성 ' + U.num(d.fame) : U.num(R.mateWage(d.id)) + '닢') + '</span>' +
        '<span class="sk">' + U.esc(skillLine(d)) + (cm.lv ? '' : d.pirateRecruit ? ' · 손짓으로 교섭' : ' · <b>말 안 통함</b>') + '</span>');
      row.querySelector('.mb-face').appendChild(A.portraitCanvas(d.rival ? A.rivalSpec(d.rival) : G.Scenes.mateSpec(d.id), 40));
      row.onclick = function () { sel = d; render(); };
      row.ondblclick = function () { win.close(d); };
      d._row = row;
      listEl.appendChild(row);
    });
    function render() {
      U.$$('.hire-row', listEl).forEach(function (e, i) { e.classList.toggle('on', list[i] === sel); });
      cardEl.innerHTML = '';
      cardEl.appendChild(mateCard(sel, c, function () { win.close(sel); }));
    }
    render();
    return win.result;
  }

  /** 술집에서 마주 앉은 사람의 인물 카드 (고용하기 전에 능력치·특기·말·필요 명성·월급을 본다) → 'hire' | null */
  T.showCard = function (c, m) {
    var win = UI.window({ title: m.name + ' — 인물 카드', icon: 'people', width: 820, parch: false, html: '<div class="hire-card parch mcard-solo"></div>' });
    var el = win.content.querySelector('.hire-card');
    el.appendChild(mateCard(m, c, function () { win.close('hire'); }, m.rival ? null : '부하로 고용한다', function () { win.close(null); }));
    return win.result;
  };
  var STATN = ['체력', '지력', '무력', '매력'];
  /** 인물 카드: 초상 · 능력치 · 특기 · 말 */
  function mateCard(m, c, onPick, pickLabel, onBack) {
    var s = S(), cm = comm(m), lock = s.player.fame < m.fame;
    var wrap = U.el('div', 'mcard');
    var head = U.el('div', 'mc-head');
    var pf = U.el('div', 'mc-face');
    try { pf.appendChild(A.portraitCanvas(m.rival ? A.rivalSpec(m.rival) : G.Scenes.mateSpec(m.id), 150)); } catch (e) { /* 그림이 없으면 비워 둔다 */ }
    head.appendChild(pf);
    head.appendChild(U.el('div', 'mc-id',
      '<div class="nm">' + U.esc(m.name) + (G.Bio ? G.Bio.link(m.name, '📜 이야기') : '') + '</div>' +
      '<div class="mt">' + (m.g === 'f' ? '여자' : '남자') + ' · ' + (m.rival ? U.esc((G.SeaFolk.rivalCity(m.rival) || {}).name || '') + '에 머묾' : G.MateMove ? (function (z) { return z + U.jx(z, '을/를') + ' 떠돎'; })(G.MateMove.zoneNames(m.id)) : m.reg.map(function (r) { return G.REGIONS[r]; }).join('·')) +
      ' · ' + (m.chinaRotation ? G.ChinaCrew.periodText(s.date.y) : m.japanRotation ? G.JapanCrew.periodText(s.date.y) : m.koreaRotation ? G.KoreaCrew.periodText(s.date.y) : m.windsaltRotation ? G.WindsaltCrew.periodText(s.date.y) : m.monsoonRotation ? G.MonsoonCrew.periodText(s.date.y) : m.africanRotation ? G.AfricanCrew.periodText(s.date.y) : m.steppeRotation ? G.SteppeCrew.periodText(m.id, s.date.y) : m.y[0] + '~' + m.y[1] + '년') + (m.renown ? ' · <span class="renown" title="실존 인물 — 지명도가 높을수록 특기가 많다">지명도 ' + '★'.repeat(m.renown) + ' ' + G.RENOWN_NAME[m.renown] + '</span>' : '') + '</div>' +
      (m.rival ? '<div class="mt"><b class="warn">고용할 수 없다</b> — 스스로 함대를 꾸려 발견을 다투는 경쟁 탐험가</div>' : '<div class="mt">필요 명성 <b>' + U.num(m.fame) + '</b>' + (lock ? ' <span class="warn">(모자람 — 지금 내 명성 ' + U.num(s.player.fame) + ')</span>' : '') +
      ' · 월급 <b>금화 ' + U.num(R.mateWage(m.id)) + '닢</b></div>') +
      '<div class="mc-desc">' + U.esc(m.desc || '') + '</div>'));
    wrap.appendChild(head);

    var cols = U.el('div', 'mc-cols');
    // 능력치
    var st = U.el('div', 'mc-col');
    st.innerHTML = '<h5>능력치</h5>' + (m.st || []).map(function (v, i) {
      return '<div class="statline"><span>' + STATN[i] + '</span><i class="bar"><i style="width:' + Math.min(100, v) + '%"></i></i><b>' + v + '</b></div>';
    }).join('');
    cols.appendChild(st);
    // 특기
    var sk = U.el('div', 'mc-col');
    var skl = G.SKILLS.filter(function (x) { return m.sk && m.sk[x.id]; });
    sk.innerHTML = '<h5>특기</h5>' + (skl.length ? skl.map(function (x) {
      return '<div class="pipline"><span>' + x.name + '</span><i>' + pips(m.sk[x.id]) + '</i></div>';
    }).join('') : '<div class="none">이렇다 할 특기가 없다</div>');
    cols.appendChild(sk);
    // 말
    var lg = U.el('div', 'mc-col wide');
    var keys = Object.keys(m.lg || {}).sort(function (a, b) {
      return m.lg[b] - m.lg[a] || Number(+b === m.nativeLang) - Number(+a === m.nativeLang);
    });
    lg.innerHTML = '<h5>말</h5>' + (keys.length ? keys.map(function (k) {
      var mine = R.lang(+k), lv = Math.min(m.lg[k], mine);
      return '<div class="pipline' + (lv ? ' ok' : '') + '"><span>' + G.LANGS[k] + '</span><i>' + pips(m.lg[k]) + '</i>' +
        '<em>' + (lv ? '통함 ' + G.LANG_LV[lv] : mine ? '내 ' + G.LANG_LV[mine] : '나는 모름') + '</em></div>';
    }).join('') : '<div class="none">—</div>');
    cols.appendChild(lg);
    wrap.appendChild(cols);

    var foot = U.el('div', 'mc-foot');
    var msg = m.rival ? '이야기는 나눌 수 있지만 부하로 들일 수는 없다.'
      : !cm.lv ? (m.pirateRecruit ? '손짓과 숫자로 품삯을 정할 수 있다.' : '말이 한 마디도 통하지 않아 이야기를 나눌 수 없다.')
      : lock ? '이름이 알려지면 그때 다시 찾아오자.'
      : cm.lv < 3 ? G.LANGS[cm.li] + '로 그럭저럭 뜻이 통한다. 처음에는 마음을 다 열지 않을 것이다.'
      : '말이 잘 통한다. 바로 이야기를 꺼내 볼 만하다.';
    foot.innerHTML = '<div class="mc-note">' + msg + '</div>';
    if (onBack) { var bk = U.el('button', 'btn ghost', '돌아간다'); bk.onclick = onBack; foot.appendChild(bk); }
    if (pickLabel !== null) {
      var btn = U.el('button', 'btn navy', pickLabel || '만나서 이야기한다');
      btn.onclick = onPick;
      if (pickLabel && (m.rival || (!cm.lv && !m.pirateRecruit) || lock)) { btn.classList.add('disabled'); btn.disabled = true; btn.title = !cm.lv ? '말이 통하지 않는다' : '명성이 모자란다'; }
      foot.appendChild(btn);
    }
    wrap.appendChild(foot);
    return wrap;
  }

  T.drinker = async function (c) {
    var s = S(), language = R.cityLang(c);
    var who = { name: '술 취한 선원', portrait: A.withImg(A.npcSpec('drunk' + c.id + s.day, 'sailor', G.Img.folkStyle(c)), G.Img.chain.npc('drunk', c)), lang: language.lv, li: language.li };
    var v = await UI.ask('술을 마시고 있는 남자가 있다.', [{ label: '한잔 산다', value: 1 }, { label: '무시한다', value: 0 }], {});
    if (!v) return;
    var price = 6 + c.size * 3;
    if (s.player.gold < price) { UI.toast('소지금이 모자랍니다.', 'coin'); return; }
    s.player.gold -= price;
    await UI.say(U.pick(['헤헤, 오늘 좋은 일이 있었는데 기분 좋으니 함께 마시자구.', '으음, 기분 좋군. 여, 자네 말일세. 해 둘 말이 있네.', '헤에, 너무 마셨나. 자네, 좀 더 마시고 싶으니 같이 마십시다.']), who);
    if (who.lang === 0) { await C.mate('무슨 말을 하는 건지 전혀 모르겠습니다.'); return; }
    var roll = U.rand();
    if (roll < 0.55) {
      var d = T.rumour(c, { stack: true });
      if (d) return tellDiscovery(c, d, 'drinker', who);
    }
    if (roll < 0.8) {
      // price tip
      var t = G.CITY_DATA[U.pick(s.known)], g = t && t.goods.length ? U.pick(t.goods) : null;
      if (g) { await UI.say(t.name + '에서는 ' + G.GOOD[g].name + U.j(G.GOOD[g].name, '이/가').slice(G.GOOD[g].name.length) + ' 싸게 팔린다더군. 한밑천 잡고 싶으면 가 보게.', who); return; }
    }
    await UI.say(U.pick(['바다는 말이야... 넓어... 끄윽.', '내가 젊었을 적에는 말이야, 폭풍 속에서 돛대를 붙잡고...', '쳇, 재미없군.']), who);
  };

  T.challenger = async function (c) {
    var s = S(), who = { name: '거친 사내', portrait: A.withImg(A.npcSpec('brawler' + c.id + s.day, 'soldier', G.Img.folkStyle(c)), G.Img.chain.npc('brawler', c)), lang: C.langLv(c), li: c.lang };
    await UI.say(U.pick(['거기 자네! 마음에 안 드는군, 나랑 결투하자.', '어이, 거기 겁쟁이! 바다의 사나이라면 검을 뽑아라.', '어이, 나보다 강한 놈을 찾고 있다네. 우선 나와 결투해 주겠나?']), who);
    await C.mate(U.pick(['제독, 상대하지 않는 편이 좋습니다.', '그런 말을 듣고 가만히 있을 수 없다. 제독! 해치웁시다.']));
    var px = G.Games.proxy(), pd = px && G.MATE[px.id];
    var v = await UI.ask('어떻게 할까?', [{ label: '도전을 받는다', value: 1 }].concat(pd ? [{ label: '부관 ' + pd.name + '에게 맡긴다', value: 2 }] : []).concat([{ label: '무시한다', value: 0 }]), { name: s.player.name, portrait: s.player.portrait });
    if (!v) { await UI.say(U.pick(['흥, 꼬리를 감추고 도망치긴가!', '겁쟁이! 너는 바다의 사나이가 아니다!', '싫다면 어쩔 수 없군.']), who); return; }
    if (v === 2) { await C.mate(U.pick(['제독께서 나서실 것까지 없습니다. 제가 상대하지요.', '이런 녀석은 제게 맡겨 두십시오.'])); await UI.say('흥, 부하를 내세우겠다고? 좋다, 누구든 덤벼라!', who); }
    else await UI.say('그럼 그래야지! 그래야 바다의 사나이다. 죽더라도 원망하지 말게.', who);
    var res = await G.Games.duel({ name: who.name, portrait: who.portrait, look: 'brawler', str: U.ri(45, 75), atk: U.ri(5, 12), def: U.ri(0, 5), skill: U.ri(0, 2), mar: U.ri(50, 75), int: U.ri(25, 50), cha: U.ri(30, 50) }, v === 2 ? { mate: px, place: 'tavern' } : { place: 'tavern' });
    var ld = G.Games.lastDuel || {}, fm = ld.mate, fd = fm && G.MATE[fm.id];
    if (res === 'win') {
      var prize = U.ri(100, 300) + c.size * 60; s.player.gold += prize;
      var line = ld.how === 'persuade' ? '...자네 말이 맞군. 내가 경솔했네. 사과의 뜻이야, 받아 두게.' : ld.how === 'capture' ? '놔, 놔라! ...알았어, 내가 졌다. 이거 가져가!' : ld.how === 'rout' ? '(허둥지둥 달아나며) 돈은 두고 간다!' : '크윽... 졌다. 자, 가져가라!';
      if (fm) { G.Fame.add('bt', 3); fm.loyal = Math.min(100, (fm.loyal || 70) + 5); await UI.say((ld.how === 'ko' ? '크윽... 부하가 이 정도라니. 자, 가져가라!' : line) + ' (금화 ' + prize + '닢)', who); }
      else { G.Fame.add('bt', 5); await UI.say(line + ' (금화 ' + prize + '닢)', who); }
      if (ld.secret) { s.player.notoriety += 1; UI.toast('술집에서 비밀무기를 꺼낸 일로 뒷말이 돈다. (악명 +1)', 'skull', 3500); }
    } else if (res === 'lose') {
      var loss = Math.min(Math.floor(s.player.gold * 0.1), 400 + c.size * 120); s.player.gold -= loss;   // 판돈보다 터무니없이 많이 잃지는 않는다
      if (fm) { fm.hurt = s.day + 20; await C.mate('면목 없습니다, 제독... 저 녀석, 보통 솜씨가 아니었습니다. (금화 ' + U.num(loss) + '닢을 빼앗겼다. ' + fd.name + U.jx(fd.name, '은/는') + ' 20일 동안 다쳐 능력이 절반이 된다)'); }
      else await C.mate('제독! 이봐요, 제독! 괜찮습니까? ...돈주머니가 가벼워졌군요. (금화 ' + U.num(loss) + '닢)');
    }
  };

  // rival explorers — duel to delay their discovery
  T.rivalHere = function (c) {
    var s = S(), y = s.date.y;
    return G.DISCOVERIES.filter(function (d) {
      if (!d.rival) return false;
      if (G.RIVAL_STAYS && G.RIVAL_STAYS[d.rival[2]]) return false;   // 머무는 도시가 있는 경쟁자는 그 도시 술집 「항해사를 찾는다」 명부에서 만난다 (T.rivalTalk)
      var st = s.disc[d.id]; if (st && (st.rival || st.me)) return false;
      if (G.SeaFolk && G.SeaFolk.rivalAtSea(d)) return false;   // 항해를 떠나 바다에 있다
      // 그 단계에 소문조차 돌지 않으면 (예: 향료제도도 모르는데 지팡그) 아직 나타나지 않는다
      var fr = G.Frontier && G.Frontier.of(d); if (fr && G.Frontier.state(fr.id).lv < 1) return false;
      var ry = d.rival[0] + (s.flags['delay_' + d.id] || 0);
      return ry - y >= 0 && ry - y <= 4 && G.REGION_DIST[c.region][0] <= 2;
    })[0] || null;
  };
  T.rival = async function (c) {
    var s = S(), d = T.rivalHere(c); if (!d) return;
    var nm = d.rival[2];
    var who = T.duo({ name: nm, portrait: A.rivalSpec(nm), half: G.Img.chain.rivalHalf(nm), lang: 3 }, 'neutral', true);
    await UI.say('항해자 같은 남자가 있다. …' + nm + '이라는 사람인 것 같다.', {});
    for (;;) {
      var v = await UI.ask('무슨 용건인가?', [{ label: '정보를 듣는다', value: 'info' }, { label: '일기토를 신청한다', value: 'duel' }, { label: '떠난다', value: null }], who);
      if (!v) return;
      if (v === 'info') { await tellDiscovery(c, d, 'rival', who); continue; }
      if (await T.rivalDuel(d, who)) return;
    }
  };
  /** 경쟁자에게 일기토 — 이기면 그 발견을 1~2년 늦춘다. 싸웠으면 true, 그만두었으면 false */
  T.rivalDuel = async function (d, who) {
    var s = S(), nm = d.rival[2];
    for (;;) {
      var px = G.Games.proxy(), pd = px && G.MATE[px.id];
      var fv = await UI.ask('일기토를 신청합니다. 누가 나섭니까?', [{ label: '내가 싸운다', value: 1 }].concat(pd ? [{ label: '부관 ' + pd.name + '에게 맡긴다', value: 2 }] : []).concat([{ label: '그만둔다', value: 0 }]), { name: s.player.name, portrait: s.player.portrait });
      if (!fv) return false;
      var res = await G.Games.duel({ name: nm, portrait: who.portrait, look: 'rival', str: 70, atk: 12, def: 6, skill: 2, mar: 72, int: 70, cha: 65, style: 'thrust' }, fv === 2 ? { mate: px, place: 'tavern' } : { place: 'tavern' });
      var ldr = G.Games.lastDuel || {}, fmr = ldr.mate, fdr = fmr && G.MATE[fmr.id];
      if (res === 'lose' && fmr) { fmr.hurt = s.day + 30; UI.toast(fdr.name + U.jx(fdr.name, '은/는') + ' 30일 동안 다쳐 능력이 절반이 된다.', 'skull', 4000); }
      if (res === 'win' && fmr) fmr.loyal = Math.min(100, (fmr.loyal || 70) + 5);
      if (res === 'win' && ldr.how === 'persuade') { await UI.say('...자네 말대로 서두를 일은 아니군. 이번 항해는 한 해쯤 미루겠네.', who); }
      if (res === 'win') {
        var yrs = U.ri(1, 2);
        s.flags['delay_' + d.id] = (s.flags['delay_' + d.id] || 0) + yrs;
        await UI.say(U.pick(['상처가 깊은 것 같군. 이러면 계획이 늦어져 버릴 텐데. 앞으로 조금인데.', '모처럼 단서를 잡았는데, 이런 일이... 운이 나쁘군.']), who);
        UI.toast(nm + '의 행동이 ' + yrs + '년 늦어졌습니다', 'hourglass', 4000);
      } else await UI.say('생각보다는 꽤 하는군. 하지만 이런 곳에서 쓰러질 수는 없지. 내게는 큰 꿈이 있다.', who);
      return true;
    }
  };

  // ---------------------------------------------------------------- 머무는 경쟁 탐험가 (G.RIVAL_STAYS, seafolk.js) — 고용할 수 없다
  /** 이 도시에 머무는 경쟁 탐험가 [{name, atSea}] */
  T.rivalsStaying = function (c) {
    var SF = G.SeaFolk; if (!SF || !SF.rivalCity || !G.RIVAL_STAYS) return [];
    return Object.keys(G.RIVAL_STAYS).filter(function (nm) {
      var at = SF.rivalCity(nm); if (!at || at.id !== c.id || !R.cityExists(at)) return false;
      if (SF.hiredRival && SF.hiredRival(nm)) return false;                                    // 옛 저장: 이미 부하로 둔 사람
      if (SF.rivalMate && SF.rivalMate(nm) && !SF.rivalBusy(nm)) return false;                 // 다툴 발견이 끝난 항해사는 고용할 수 있는 동료로 돌아간다
      return true;
    })
      .map(function (nm) { return { name: nm, atSea: SF.atSeaName(nm) }; });
  };
  function rivalWhen(d) { return (d.rival[0] + (S().flags['delay_' + d.id] || 0)) * 12 + d.rival[1]; }
  /** 그 경쟁자가 다음에 노리는 발견물 (아직 아무도 알리지 않은 것 가운데 가장 이른 것) */
  T.rivalTarget = function (nm) {
    var s = S();
    return G.DISCOVERIES.filter(function (d) {
      if (!d.rival || d.rival[2] !== nm) return false;
      var st = s.disc[d.id]; return !(st && (st.rival || st.reported || st.announced));
    }).sort(function (a, b) { return rivalWhen(a) - rivalWhen(b); })[0] || null;
  };
  /** 그 경쟁자가 마지막으로 노렸던 발견물과 결과 {d, by: 'rival'|'me'} (없으면 null) */
  T.rivalLast = function (nm) {
    var s = S(), out = null;
    G.DISCOVERIES.forEach(function (d) {
      if (!d.rival || d.rival[2] !== nm) return;
      var st = s.disc[d.id]; if (!st) return;
      var by = st.rival ? 'rival' : (st.reported || st.announced) ? 'me' : null;
      if (by && (!out || rivalWhen(d) > rivalWhen(out.d))) out = { d: d, by: by };
    });
    return out;
  };
  T.rivalTalk = async function (c, nm) {
    var s = S(), info = G.RIVAL_STAYS[nm] || {}, who = T.duo({ name: nm, portrait: A.rivalSpec(nm), half: G.Img.chain.rivalHalf(nm), lang: 3 });
    if (G.SeaFolk.atSeaName(nm)) { await C.say(master(), info.away || nm + '? 얼마 전에 배를 띄워 나갔네.'); return; }
    if (!s.flags['metRival_' + nm]) { s.flags['metRival_' + nm] = 1; await UI.say(info.intro || nm + '이오.', who); }
    for (;;) {
      var d = T.rivalTarget(nm), soon = d && rivalWhen(d) - (s.date.y * 12 + s.date.m) <= ((G.BALANCE.rivals && G.BALANCE.rivals.talk) || 36);   // 떠날 날이 가까우면 계획을 털어놓는다
      var v = await UI.ask('무슨 용건인가?', [
        { label: '정보를 듣는다', value: 'plan' },
        { label: '부하로 고용한다', value: 'hire' },
        soon ? { label: '일기토를 신청한다', value: 'duel' } : null,
        { label: '떠난다', value: null }].filter(Boolean), who);
      if (!v) return;
      if (v === 'hire') { await UI.say(info.hire || '나는 내 배를 몬다네.', who); UI.toast(nm + U.jx(nm, '은/는') + ' 고용할 수 없다 — 스스로 함대를 꾸려 발견을 다투는 경쟁자다.', 'compass', 4000); continue; }
      if (v === 'duel') { if (await T.rivalDuel(d, who)) return; continue; }
      var last = T.rivalLast(nm), plan = info.plan || {}, done = info.done || {};
      var bt = info.beaten && (typeof info.beaten === 'string' ? info.beaten : last && (info.beaten[last.d.id] || info.beaten._));
      if (last && last.by === 'me' && bt && !s.flags['rivalBeaten_' + last.d.id]) { s.flags['rivalBeaten_' + last.d.id] = 1; await UI.say(bt, who); }
      else if (last && last.by === 'rival' && done[last.d.id] && !s.flags['rivalDone_' + last.d.id]) { s.flags['rivalDone_' + last.d.id] = 1; await UI.say(done[last.d.id], who); }
      if (soon) {
        await tellDiscovery(c, d, 'rival', who, null, plan[d.id]);
      } else await UI.say(info.dream || '언젠가 더 먼 바다로 갈 거요.', who);
    }
  };

  // 호감은 달마다 줄어도 지난 만남은 남는다. 옛 일지에는 횟수 없이 호감이나 술을 산 날만 남기도 한다.
  function maidGreeting(c, m, st) {
    var k = G.BALANCE.maidGreeting, aff = st.aff, pv = R.stayNo();
    var known = st.met > 0 || aff > 0 || st.last != null || st.lastPv != null || st.tipDay != null || st.lgMe || st.greetPv != null;
    var friend = R.heroFemale() || R.isClergy(m), here = st.greetPv === pv, group;
    st.met++;
    if (st.giftThanks) group = !friend && aff >= k.close ? 'closeGift' : 'gift';
    else if (!known) group = friend ? 'welcome' : 'first';
    else if (friend && aff >= k.dear) group = 'confidante';
    else if (!friend && aff >= k.close) group = here ? 'closeHere' : 'close';
    else if (here) group = !friend && aff >= k.fond ? 'fondHere' : 'againHere';
    else if (aff >= k.dear) group = 'dear';
    else if (!friend && aff >= k.fond) group = 'fond';
    else if (st.met >= k.regular) group = 'regular';
    else group = friend ? 'friend' : 'again';

    st.greetPv = pv;
    delete st.giftThanks;
    var text = U.pickFresh('maid:' + m.id + ':' + group, G.MAID_GREETINGS[group]);
    // 새 대사가 아직 번역되지 않은 언어에서도 아는 사이에 초면 인사를 하지 않는다.
    if (G.I18N && !G.I18N.isKo() && !G.I18N.tr(text, true)) {
      if (!known) return '어서 오세요. 처음 뵙는 분이네요.';
      if (!friend && aff >= k.close) return '당신 얼굴을 보니 정말 기뻐요.';
      return aff >= k.dear ? '와 주셨군요! 기다리고 있었어요.' : '어머, 또 오셨네요!';
    }
    if (text.indexOf('{호칭}') >= 0) text = text.replace('{호칭}', (G.Court && G.Court.address(c)) || (friend ? '제독님' : '나으리'));
    return text;
  }
  T.maid = async function (c, m) {
    var s = S(), st = s.maids[m.id] || (s.maids[m.id] = { aff: 0, met: 0 }), who = T.maidSpeaker(m), like = G.LIKES[m.like];
    // 호감 값이 빠진 선물을 이미 건넨 옛 일지에는 호감이 null로 남을 수 있다.
    if (!Number.isFinite(st.aff)) st.aff = 0;
    if (!Number.isFinite(st.met) || st.met < 0) st.met = 0;
    function scene(emotion, asking) {
      var o = {}, k; for (k in who) o[k] = who[k];
      o.layout = 'duo'; o.side = 'right'; o.partner = T.playerSpeaker(); o.emotion = emotion || 'warm';
      if (asking) o.choiceSide = 'left';
      return o;
    }
    function say(text, emotion) { return UI.say(text, scene(emotion, false)); }
    function ask(text, choices) { return UI.ask(text, choices, scene('warm', true)); }
    if (s.player.wife === m.id) { await say('어머, 당신! 여기서 뭐 해요? 집에서 기다릴게요.', 'happy'); return; }
    if (G.Wives && G.Wives.of(m.id)) { await say('어머, 당신! 옛 일터에 잠깐 들렀어요. 집으로 와요, 기다릴게요.', 'happy'); return; }
    await say(maidGreeting(c, m, st), st.aff >= G.BALANCE.maidGreeting.dear ? 'happy' : 'warm');
    // 이 술집을 혼인으로 떠난 부인의 안부 — 한 번 들른 사이 한 번 (js/systems/maidswap.js)
    var sisW = G.MaidSwap && G.MaidSwap.prevWife ? G.MaidSwap.prevWife(c.id) : null, cuS = C.current();
    if (sisW && cuS && !cuS.sisAsked) { cuS.sisAsked = 1; await say(G.MaidSwap.sisLine(c), 'warm'); }
    if (G.MateKnow) { try { await G.MateKnow.deliver(c, m, say); } catch (e) { console.error(e); } }   // 부탁한 항해사의 행방 — 날이 찼으면 (js/systems/mateknow.js)
    for (;;) {
      var v = await ask(m.name + (G.R.heroFemale() ? ' — 친분 ' : ' — 호감 ') + heart(st.aff), [
        { label: '한잔 산다', value: 'drink' }, { label: '이야기한다', value: 'talk' }, { label: '선물한다', value: 'gift' },
        (function () { var cd = G.FamEv ? G.FamEv.canDate(m.id) : null; return cd ? { label: '함께 시간을 보낸다' + (cd.ok ? '' : ' (' + cd.why + ')'), value: 'date', dis: !cd.ok } : null; })(),
        G.MaidTip ? { label: '사례하고 소식을 묻는다' + (G.MaidTip.canAsk(st) ? '' : ' (호감이 더 있어야)'), value: 'tip', dis: !G.MaidTip.canAsk(st) } : null,
        G.MateKnow ? { label: '항해사의 행방을 부탁한다' + (G.MateKnow.seekSub(m) ? ' (' + G.MateKnow.seekSub(m) + ')' : ''), value: 'seek' } : null,   // 만났거나 인연이 있던 항해사 — 20일쯤 (js/systems/mateknow.js)   // 상선대·군함대·해적·철새의 행방 (js/systems/maidtip.js)
        sisW ? { label: sisW.name + '의 안부를 전한다', value: 'sis' } : null,
        G.R.heroFemale() || R.isClergy(m) ? null : { label: '청혼한다', value: 'wed', dis: !(st.aff >= 90) }, { label: '돌아간다', value: null }].filter(Boolean));
      if (!v) return;
      if (v === 'tip') { await G.MaidTip.ask(c, m, st, say); continue; }
      if (v === 'sis') { await G.MaidSwap.sisTalk(c, m, st, say); continue; }
      if (v === 'seek') { await G.MateKnow.seek(c, m, st, say); continue; }
      if (v === 'date') { await G.FamEv.date(c, m); continue; }      // 데이트 — 건배·춤·쪽지·난롯가·저녁 (familyevent.js)
      if (v === 'drink') {
        var pr = 10 + c.size * 5; if (s.player.gold < pr) { UI.toast('소지금이 모자랍니다.', 'coin'); continue; }
        // 술집을 나갔다 들어오면 하루가 흘러 호감을 또 올릴 수 있던 것 — 이번 입항(R.sameStay)에도 한 번으로 (QA 2026-10-23). 이미 마셨으면 술값을 받지 않는다
        var today = U.dateNum(s.date); if (st.last === today || (st.lastPv != null && st.lastPv === R.stayNo())) { await say('오늘은 벌써 많이 마셨어요. 또 와 주세요.', 'warm'); continue; }
        s.player.gold -= pr;
        st.last = today; st.lastPv = R.stayNo(); var gain = 2 + likeBonus(like); if (G.Hell) gain = G.Hell.aff(gain);   // 헬: 하트가 세 배 더디다
        st.aff = Math.min(100, st.aff + gain);
        await say(U.pick(['고마워요! 건배!', '어머, 저한테요? 잘 마실게요.', '당신이랑 마시니까 더 맛있네요.']), 'happy');
      } else if (v === 'talk') {
        if (st.aff < 30) await say(G.R.heroFemale() ? '손님들 이야기는 제가 다 듣고 있어요. 자주 들러 주시면 귀한 소식부터 알려 드릴게요.'
          : '저는 ' + like.name + ' 남자가 좋아요. ' + (m.like === 'generous' ? '역시 남자는 통이 커야죠.' : '그런 사람이 이상형이에요.'), 'warm');
        else {
          var d = who.lang && U.chance(0.5) ? T.rumour(c, { stack: true }) : null;
          if (d) await tellDiscovery(c, d, 'maid', scene('warm', false));
          else await say(U.pickFresh('maid:' + m.id, ['바다 너머에는 뭐가 있을까요? 언젠가 저도 가 보고 싶어요.', '항해 이야기 더 들려주세요!', '몸조심하세요. 바다는 무서운 곳이니까요.'].concat((G.Persona && G.Persona.npc(who)) || [])), 'warm');
        }
      } else if (v === 'gift') {
        // 아직 보고·발표하지 않은 발견의 유물(증거)은 선물로 내놓지 않는다
        var gifts = s.player.items.filter(function (it) { return R.affinityGift(it) && G.ITEM[it.id].kind === 'gift' && !G.ITEM[it.id].ring && !R.isProof(it); });
        if (!gifts.length) { UI.toast('선물할 장신구가 없습니다. 시장에서 살 수 있습니다.' + (s.player.items.some(function (it) { return G.ITEM[it.id] && G.ITEM[it.id].kind === 'gift' && R.isProof(it); }) ? ' (발견의 증거인 장신구는 보고·발표한 뒤에 선물할 수 있습니다)' : ''), 'info'); continue; }
        var bonus = likeBonus(like) + R.skill('craft');
        var options = gifts.map(function (it, i) {
          var item = G.ITEM[it.id], amount = item.gv + bonus;
          var gain = Math.min(100 - st.aff, G.Hell ? G.Hell.aff(amount) : amount);
          return { label: item.name + (G.RELIC && G.RELIC[it.id] ? ' <span class="tag">유물</span>' : ''),
            right: '♥' + (Math.round(gain * 100) / 100), value: i, gain: gain, icon: 'heart', thumb: G.Img.itemSrc(it) };
        });
        var gi = await UI.choose('선물', options, { width: 560, cls: 'maid-gifts' });
        if (gi == null) continue;
        var it = gifts[gi]; R.removeItemObject(it);
        st.aff += options[gi].gain;
        st.giftThanks = true;
        await say(U.pick(['어머, 이렇게 고운 걸 저에게요? 정말 고마워요!', '예뻐라! 소중히 간직할게요.']), 'happy');
      } else if (v === 'wed') {
        if (R.isClergy(m)) continue;
        if (!R.hasItem('ring')) { UI.toast('청혼하려면 약속 반지가 필요합니다.', 'ring'); continue; }
        if (G.R.heroFemale()) continue;
        if (s.player.wife) { if (G.Wives) { if (await G.Wives.proposeMaid(c, m, say)) return; continue; } UI.toast('이미 결혼했습니다.', 'ring'); continue; }   // 본처가 있으면 둘째 부인으로
        var ok = await UI.confirm(m.name + '에게 청혼하겠습니까?', '청혼한다', '그만둔다');
        if (!ok) continue;
        R.removeItem('ring');
        if (G.Outcome) await G.Outcome.show('propose', { sub: m.name + U.jx(m.name, '이/가') + ' 반지를 받아 주었다' });   // 결과 연출 (js/ui/outcome.js)
        await say('...정말요? 저, 저라도 괜찮다면... 네, 기꺼이!', 'shy');
        s.player.wife = m.id; st.aff = 100;
        if (G.Growth) G.Growth.once('wed', 'cha', 1, '혼인 — 한 집안의 가장이 되었다');   // 첫 혼인: 매력 +1 (js/systems/growth.js)
        G.State.log(m.name + U.j(m.name, '과/와').slice(m.name.length) + ' 결혼했다.');
        if (G.FamEv) { try { await G.FamEv.wedding({ id: m.id, city: c.id }); } catch (e) { console.error(e); } }   // 술집의 혼례 잔치
        if (G.Achieve && G.Achieve.afterWed) { try { await G.Achieve.afterWed(m.id); } catch (e2) { console.error(e2); } }
        // 부인은 더 이상 술집에서 일하지 않는다 — 새 여급(코덱스가 그린 새 얼굴부터, 없으면 기본 여급)이 선다 (js/systems/maidswap.js)
        var wn0 = ''; if (G.MaidSwap && G.MaidSwap.wed) { try { G.MaidSwap.wed(m.id, c.id); wn0 = G.MaidSwap.wedNote(c.id); } catch (e) { console.error(e); } }
        await UI.alert(m.name + U.j(m.name, '과/와').slice(m.name.length) + ' 결혼했다! 고향 ' + G.CITY_DATA[s.player.home].name + '의 자택에서 기다리고 있을 것이다.' + (wn0 ? '<br><small>' + wn0 + '</small>' : ''), '결혼');
        return;
      }
    }
  };
  function heart(a) { var n = Math.round(a / 20); return '♥♥♥♥♥'.slice(0, n) + '♡♡♡♡♡'.slice(0, 5 - n); }
  function likeBonus(like) {
    var p = S().player, k = like.stat;
    if (k === 'fame') return p.fame > 1500 ? 3 : p.fame > 400 ? 1 : 0;
    if (k === 'gold') return p.gold > 20000 ? 3 : p.gold > 6000 ? 1 : 0;
    if (k === 'bank') return p.bank > 20000 ? 3 : p.bank > 5000 ? 1 : 0;
    var v = R.stat(k) || 50; return v > 75 ? 3 : v > 60 ? 1 : 0;
  }

  // ---------------------------------------------------------------- companion roles
  T.organize = async function () {
    var s = S(), picked = false;
    for (;;) {
      R.tidyCaptains();
      if (!s.mates.length) { UI.toast('동료가 없습니다.', 'people'); return false; }
      if (G.CrewAuto) G.CrewAuto.refresh();   // 자리 없는 부하를 빈 자리에, 다른 배는 능력에 맞게 (js/systems/crewauto.js)
      var others = s.fleet.ships.length - 1, idleN = G.CrewAuto ? G.CrewAuto.idleCount() : 0;
      var head = [{ label: '기함 선실 — 방마다 부하를 배치한다', right: '선실 ' + (G.Cabins.rooms().length - 1) + '칸', value: 'cabin', icon: 'bed' },
        { label: '자동 배치 — 능력에 맞게 기함 선실과 다른 배 자리를 정한다', right: idleN ? '<span class="warn-text">대기 ' + idleN + '명</span>' : '', value: 'auto', icon: 'people' }];
      if (others > 0) head.push({ label: '다른 배의 사람들 — 선장·조타수·갑판·파수꾼·선실', right: others + '척 · 자동', value: 'others', icon: 'ship' });
      // 대기(자리 없음 — 달마다 충성이 떨어진다)는 붉은 바탕, 다른 배 사람은 푸른 바탕 (G.CabinView.rowClass) — 2026-10-28
      var i = await UI.choose('부하편성', head.concat(s.mates.map(function (m, k) { var d = G.MATE[m.id], rc = G.CabinView && G.CabinView.rowClass ? G.CabinView.rowClass(m) : ''; return { label: d.name + (rc === 'idle' ? ' <span class="cb-idle-tag">대기</span>' : ''), right: (rc === 'idle' ? '자리 없음 — 충성이 떨어진다' : G.Cabins.placeName(m)) + (G.Cabins.eff(m) < 1 ? ' · 충성 ' + Math.round(m.loyal) : ''), value: k, icon: 'people', cls: rc ? 'mate-' + rc : '', desc: (G.Cabins.skillText ? G.Cabins.skillText(m) : skillLine(d)) + ' — ' + d.desc }; })), { width: 640, text: '역할을 바꿀 동료를 고르십시오. 여기서 정하는 것은 <b>기함</b>의 부관·항해사·측량사·통역·경리 (한 명씩 — 경리는 회계로 교역소·시장·후원자 앞에서 값을 후려친다)입니다. 기함의 선장은 제독입니다.<br><small class="muted">기함 말고 다른 배의 선장·조타수·갑판·파수꾼·선실은 능력에 맞게 저절로 정해집니다 — 선장의 항해술·포술·검술·조선기술은 그 배에만 쓰이고, 나머지 자리는 충성이 떨어지지 않게 할 뿐입니다.</small>' });   // 특기는 선실에서 는 것(★)·충성이 낮아 덜 쓰는 것((본디 n))까지 — G.Cabins.skillText (2026-10-23 QA 26)
      if (i == null) return picked;
      picked = true;
      if (i === 'cabin') { await G.CabinView.open(); continue; }
      if (i === 'auto') { await G.CabinView.autoAll(); continue; }
      if (i === 'others') { await G.CabinView.showOthers(); continue; }
      var m = s.mates[i], d = G.MATE[m.id];
      var opts = G.ROLES.map(function (r) {
        var holder = s.mates.filter(function (x) { return x.role === r.id && x !== m; })[0];
        return { label: '기함 ' + r.name, right: holder ? G.MATE[holder.id].name + '와 교대' : '', value: r.id };
      });
      // 다른 배의 선장: 평소에는 능력에 맞게 저절로 정해지지만 손으로 정할 수도 있다 — 손으로 정하면 자동 배치가 바꾸지 않는다 (js/systems/crewauto.js · 2026-10-31 사용자 요청)
      if (G.CrewAuto) G.CrewAuto.others().forEach(function (sh) {
        var cap = G.CrewAuto.crewOf(sh).captain;
        opts.push({ label: U.esc(sh.name) + '호 선장', icon: 'crown', value: 'ocap:' + sh.uid,
          right: cap === m ? '지금 이 배의 선장' + (G.CrewAuto.locked(m) ? ' (손으로 정함)' : '') : cap ? G.MATE[cap.id].name + '와 교대' : '선장 없음' });
      });
      opts = opts.concat([{ label: '역할 없음', right: '현재 선실은 비워 두고 다른 빈자리로 저절로', value: 'none' }, { label: '해고한다', value: 'fire', icon: 'boot' }]);
      var v = await UI.choose(d.name + '의 역할', opts, { width: 600 });
      if (!v) continue;
      if (v === 'fire') {
        await G.MateDismiss.fire(m);
        continue;
      }
      if (String(v).indexOf('ocap:') === 0) {   // 다른 배의 선장으로 (손으로 정함)
        var osh = G.CrewAuto.shipByUid(v.slice(5));
        if (osh) { var prev = G.CrewAuto.setCaptain(osh.uid, m); UI.toast(d.name + U.jx(d.name, '이/가') + ' ' + osh.name + '호의 선장이 되었다.' + (prev ? ' ' + G.MATE[prev.id].name + ' → ' + G.Cabins.placeName(prev) : ''), 'crown', 4500); }
        continue;
      }
      T.assign(m, v);
    }
  };
  /** 역할을 맡긴다. 그 자리를 맡던 사람은 m이 하던 일을 넘겨받는다 */
  T.assign = function (m, v) {
    var s = S(), oldRole = m.role, oldShip = m.ship, oldRoom = m.room, other;
    delete m.autoInterp;   // 직접 다시 맡긴 통역은 다음 자동 배치에서도 그대로 둔다
    if (v === 'none' && G.Cabins && m.room != null) G.Cabins.vacate(m);
    if (v.indexOf('cap:') === 0) {
      var uid = v.slice(4);
      other = s.mates.filter(function (x) { return x !== m && x.role === 'captain' && x.ship === uid; })[0];
      m.role = 'captain'; m.ship = uid;
    } else {
      other = v === 'none' ? null : s.mates.filter(function (x) { return x !== m && x.role === v; })[0];
      m.role = v; delete m.ship;
    }
    if (other) { delete other.autoInterp; other.role = (oldRole === 'crew' ? 'none' : oldRole) || 'none'; if (oldRole === 'captain') other.ship = oldShip; else delete other.ship; }   // 다른 배의 조타수 등이었으면 대기로 — 다음 채우기 때 자리를 얻는다
    R.tidyCaptains();
    if (G.Cabins) G.Cabins.tidy();   // 부관·항해사·측량사·선장이 되면 선실을 비운다
    // m이 앉아 있던 선실은 자리를 바꾼 사람(밀려난 선장·부관 등)이 넘겨받는다 — 대기로 남지 않게 (2026-10-17)
    if (G.Cabins && other && oldRoom != null && m.room == null && other.room == null && (!other.role || other.role === 'none' || other.role === 'purser' || other.role === 'interp')) {
      var rt = G.Cabins.rooms()[oldRoom];
      if (rt && rt !== 'hold' && !G.Cabins.occupant(oldRoom)) G.Cabins.place(other, oldRoom);
    }
    // 경리는 기함에 회계실이 있으면 그 방에 앉는다 — 「기함 경리」로 맡겨도 회계실 덤(값 깎기·급료)이 끊기지 않게 (2026-10-18)
    if (G.Cabins) {
      var rms = G.Cabins.rooms(), ai = rms.indexOf('account'), pu = s.mates.filter(function (x) { return x.role === 'purser'; })[0];
      if (ai > 0 && pu && pu.room !== ai) {
        var occ = G.Cabins.occupant(ai), from = pu.room;
        G.Cabins.place(pu, ai);
        if (occ && occ !== pu && occ.room == null && from != null && from !== ai && rms[from] && rms[from] !== 'hold' && rms[from] !== 'account' && !G.Cabins.occupant(from)) G.Cabins.place(occ, from);
      }
    }
  };
})(window.G = window.G || {});
