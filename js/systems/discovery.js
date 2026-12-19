/* Discoveries: hints, finding, rivals, announcements. */
(function (G) {
  'use strict';
  var U = G.U, R = G.R, UI = G.UI;
  var D = {};
  G.Disc = D;
  function S() { return G.Game.state; }

  /** 이 항해에서 찾을 수 있는 전체 목록. 다른 이야기의 전용 흔적은 완주 분모에서도 뺀다. */
  D.forVoyage = function () {
    var s = S();
    return G.DISCOVERIES.filter(function (d) { return (!d.song || (s && s.song)) && (!d.tale || (s && s.story)); });
  };

  D.state = function (id) { return S().disc[id] || null; };
  D.position = function (d) {
    if (!d) return null;
    if (G.SeaMonsters && G.SeaMonsters.is(d.id)) return G.SeaMonsters.position(d.id);
    return d.lon != null && d.lat != null ? { lon: d.lon, lat: d.lat } : null;
  };
  function songClue(d) { return !!(d && G.SongStory && G.SongStory.hasFirstClue(d.id)); }
  D.hintText = function (d) {
    if (d && d.chainStudy && !songClue(d)) {
      if (!D.chainUnlocked(d)) return '';
      if (D.studied(d)) {
        var place = d.moved && d.hint || d.chainStudy; // 허물어진 건물은 지금 남은 터로 안내한다.
        return place + (d.how === 'sea' && place.indexOf('「탐색」') < 0 ? ' 그 해역에서 배를 세우고 「탐색」을 하자.' : '');
      }
      return G.chainLine(d.id) + (d.chainSource === 'tavern' ? ' 술집에서 「탐험 단서를 수소문한다」를 골라 보자.' : ' 도서관에서 「발견 기록 대조」를 해 보자.');
    }
    var routes = G.JoseonRoutes;
    if (d && routes && routes.home(S()) != null && routes.hints[d.id]) return routes.hints[d.id];
    return d && G.SeaMonsters && G.SeaMonsters.is(d.id) ? G.SeaMonsters.hintText(d) : (d && d.hint) || '';
  };
  /** 발견물이 있는 고장 이름 (보이는 이름만). 문화권(reg)에는 태평양·오세아니아 갈래가 없어
      폴리네시아·멜라네시아·미크로네시아·오스트레일리아의 발견물이 「아메리카」「동남아시아」로 보이던 것을 바로잡는다. 교역·거리 셈은 그대로 reg를 쓴다 */
  D.regName = function (d, short) {
    if (!d) return '';
    var lon = d.lon, lat = d.lat;
    // 동아시아(지역 6·9): 조선은 중국의 일부가 아니다 — 도시에 있는 발견물은 그 도시의 갈래, 나머지는 좌표로 「동아시아 · 조선 / 중국 / 일본」.
    // short 이면 「조선」「중국」「일본」만 (「조선 땅 깊숙이」「조선에서 찾은」처럼 말 속에 넣을 때) (2026-10-23)
    if (d.how !== 'trade' && G.EAST_ASIA && G.EAST_ASIA.indexOf(d.reg) >= 0) {
      var dc = d.city != null && G.CITY_DATA ? G.CITY_DATA[d.city] : null;
      var sub = dc && dc.region === d.reg && G.subRegion ? G.subRegion(dc) : G.subRegionAt ? G.subRegionAt(d.reg, lon, lat) : null;
      if (sub) return short ? sub : '동아시아 · ' + sub;
    }
    if (d.how !== 'city' && d.how !== 'trade' && isFinite(lon) && isFinite(lat)) {
      var pac = lat > -56 && lat < 30 && (lon >= 145 || lon <= -140);                     // 태평양 한가운데 섬들 (괌·폰페이·하와이·사모아·뉴질랜드…)
      var east = lat <= -10 && lat > -56 && lon <= -100 && lon > -140;                     // 라파누이처럼 남동 태평양의 외딴 섬
      var aus = lat <= -10 && lat > -46 && lon >= 112 && lon < 155;                         // 오스트레일리아
      if (pac || east || aus) return '오세아니아';
    }
    return G.REGIONS[d.reg] || '';
  };
  D.foundByMe = function (id) { var d = S().disc[id]; return !!(d && d.found && d.me); };
  /** 경쟁자가 먼저 발표했다 (제독은 아직 못 찾음) — 최초 발표 계약과는 별개로 단서·재조사·연쇄를 계속할 수 있다 (2026-10-23) */
  D.taken = function (id) { var d = S().disc[id]; return !!(d && d.rival && !d.me); };
  D.hasHint = function (id) { return !!S().hints[id] && D.chainUnlocked(G.DISC[id]); };
  /** 단서의 갈래: 'talk'(주점·교역소·후원자의 이야기) · 'book'(도서관 사료) — js/data/clues.js */
  D.clue = function (d) { return d && G.CLUE && G.CLUE[d.id] || 'talk'; };
  var TALK_SRC = /^(tavern|trade|sponsor|resident)(:|$)/, BOOK_SRC = /^book(:|$)/;
  /** 이 출처(src 또는 'tavern'·'trade'·'sponsor'·'book')에서 이 발견의 단서가 나올 수 있는가.
      그 밖의 출처(계약·큰 항로·유물·연쇄·유산·부하·원주민·항해 소식…)는 갈래와 상관없다.
      지금 온 세상이 떠드는 이야기(맛보기·차례가 된 관문)는 어디서나 들린다. */
  D.clueOk = function (d, src) {
    if (!d) return true;
    var sr = String(src || ''), want = TALK_SRC.test(sr) ? 'talk' : BOOK_SRC.test(sr) ? 'book' : null;
    if (!want) return true;
    if (G.Frontier && G.Frontier.hot && G.Frontier.hot(d)) return true;
    if (want === 'talk' && G.cityMirageRumor(d)) return true;
    return D.clue(d) === want;
  };
  /* 단서 겹치기 — 이미 단서가 있는 발견을 다른 곳(다른 도시의 술집·교역소, 다른 후원자·책, 망루·원주민…)에서 또 들으면 겹친다(최대 4겹).
     겹칠수록 망루가 멀리서 알아채고, 찾는 반경이 넓어지고, 계약 목적지 원이 좁아진다 (G.BALANCE.clueStack). 같은 곳에서 거듭 들은 것은 겹치지 않는다. */
  function CS() { return (G.BALANCE && G.BALANCE.clueStack) || { max: 4, sense: [1, 1.4, 1.7, 2.0, 2.3], find: [1, 1, 1.2, 1.35, 1.5], zone: [1, 1, 0.72, 0.5, 0.34], fish: 0.75, stackW: 0.35 }; }
  D.clueStack = CS;
  function srcKey(src) { return String(src || '').split(':').slice(0, 2).join(':'); }
  /** 단서 겹수: 0(없음) ~ 4 */
  D.hintLv = function (id) { var h = S().hints[id]; return D.hasHint(id) ? Math.min(CS().max, 1 + (h.more ? h.more.length : 0)) : 0; };
  D.hintSrcs = function (id) { var h = S().hints[id]; return D.hasHint(id) ? [h.src].concat((h.more || []).map(function (x) { return x.src; })) : []; };
  /** 이 출처에서 들으면 단서가 하나 더 겹치는가 (이미 단서가 있고, 아직 찾지 않았고, 그 출처에서는 처음) */
  D.canStack = function (id, src) {
    if (!D.hasHint(id) || D.foundByMe(id) || D.hintLv(id) >= CS().max || /^mirage/.test(String(src || ''))) return false;
    var d = G.DISC[id];
    if (d && d.chainStudy && !D.studied(d)) return false;
    var k = srcKey(src); return D.hintSrcs(id).every(function (x) { return srcKey(x) !== k; });
  };
  /** 겹수에 따른 값 (kind: sense·find·zone) */
  D.maxClueK = function (kind) { return Math.max.apply(null, CS()[kind] || [1]); };
  D.clueK = function (id, kind) { var a = CS()[kind] || [1]; return a[Math.min(D.hintLv(id), a.length - 1)]; };
  D.lastMore = null;
  /** 단서를 적는다. 아직 개척 단계가 닿지 않은 발견물은 받지 않는다 (G.Frontier).
      새 단서면 true. 이미 있던 단서가 겹쳤으면 false를 돌려주고 D.lastMore = id (D.noteHint가 알려 준다) */
  D.addHint = function (id, src) {
    var s = S(); D.lastMore = null; if (D.foundByMe(id)) return false;
    var d0 = G.DISC[id], sr = String(src || '');
    if (!D.chainUnlocked(d0)) return false;
    if (d0 && d0.chainStudy && !D.studied(d0) && sr.indexOf('chain:') !== 0) return false;
    // 실제 항구 목격은 책 전용·개척 단계와 무관한 단서다. 다른 발견물에는 적용하지 않는다.
    var monsterNews = G.SeaMonsters && G.SeaMonsters.is(id) && /^monster:\d+:\d+$/.test(sr);
    if (s.hints[id] && !D.canStack(id, sr)) return false;
    if (d0 && d0.bookOnly && !monsterNews && !/^(book|relic|chain|contract|lead|legacy|rival)/.test(sr)) return false;   // 전설·희귀 동물·공룡: 책에서만
    if (d0 && !D.clueOk(d0, sr)) return false;                                                    // 주점·교역소·후원자의 이야기 ↔ 도서관 사료 (js/data/clues.js)
    var here = d0 && (d0.animal || d0.folkLocal || d0.plantLocal) && /^(local|town):/.test(sr) && D.built(d0);   // 그 고장에 와서 들은 동물·부족 이야기
    if (G.Frontier && d0 && !here && !monsterNews && !G.Frontier.canHint(d0, src)) return false;
    if (s.hints[id]) {
      (s.hints[id].more = s.hints[id].more || []).push({ src: src, d: U.dateNum(s.date) });
      D.lastMore = id;
      if (G.Explore) G.Explore.ver++;
      if (d0 && G.State && G.State.log) G.State.log('「' + d0.name + '」의 단서가 겹쳤다 — 단서 ' + D.hintLv(id) + '겹');
      return false;
    }
    s.hints[id] = { src: src, d: U.dateNum(s.date) }; return true;
  };
  /** 대화에서 단서를 들었을 때: 적고 알린다. 'new' · 'more'(겹침) · null */
  D.noteHint = function (d, src, record) {
    if (!d) return null;
    var where = /^(tavern|rumor)/.test(src || '') ? '술집' : /^(town|local)/.test(src || '') ? '마을 사람' : /^sponsor/.test(src || '') ? '후원자' : /^book/.test(src || '') ? '도서관' : '';
    var opt = record || { record: 'evidence', title: d.name + ' 단서', body: D.hintText(d), source: where };
    if (D.addHint(d.id, src)) { UI.toast('단서를 얻었다: 「' + d.name + '」', 'scroll', null, opt); return 'new'; }
    if (D.lastMore === d.id) { UI.toast('단서가 겹쳤다: 「' + d.name + '」 — 단서 ' + D.hintLv(d.id) + '겹, 찾기가 쉬워졌다', 'scroll', 4200, record || { record: 'evidence', title: d.name + ' 단서 보강', body: D.hintText(d) + '\n\n단서 ' + D.hintLv(d.id) + '겹으로 보강했다.', source: where }); return 'more'; }
    return null;
  };
  /** 소문 후보에 넣을 수 있는가: 아직 단서가 없거나, 이 출처에서 들으면 겹친다. 무게(겹칠 것은 가볍게) */
  D.rumourW = function (d, src) { return !S().hints[d.id] ? 1 : D.canStack(d.id, src) ? CS().stackW : 0; };
  /** 세워진 건물인가 (불가사의의 built 해) */
  /** 앞 고리를 모두 찾았는가 (꼬리에 꼬리를 무는 발견 — 열리기 전에는 그 자리에 가도 찾지 못한다) */
  D.equinoxMet = function (d) {
    if (!d || !d.needEquinox) return true;
    var s = S(), q = G.BALANCE.discStory.equinox;
    return !!(s && s.date && q.months.indexOf(s.date.m)>=0 && Math.abs(s.date.d-q.day)<=q.range);
  };
  D.needMet = function (d) {
    if (!d) return true;
    var routeReady = songClue(d) || ((!d.need || d.need.every(D.foundByMe)) && (!d.chainStudy || D.studied(d)));
    return routeReady && (!d.needRelic || D.hasRelic(d.needRelic)) && D.equinoxMet(d);
  };
  D.chainUnlocked = function (d) { return !d || !d.chainStudy || ((songClue(d) || d.need.every(D.foundByMe)) && D.built(d) && D.opened(d)); };
  D.studied = function (d) { var h = S().hints[d.id]; return songClue(d) || !!(h && h.studied); };
  /** 후속 단서가 없는 옛 일지도 앞선 발견 기록으로 이어 간다. */
  D.studyReady = function (d) {
    return !!(d && d.chainStudy && !D.foundByMe(d.id) && !D.studied(d) && D.chainUnlocked(d) && frontierAvailable(d));
  };
  D.finishStudy = function (d, source) {
    if (!D.studyReady(d) || d.chainSource !== source) return false;
    var s = S();
    if (!s.hints[d.id] && !D.addHint(d.id, 'chain:' + d.need[d.need.length - 1])) return false;
    s.hints[d.id].studied = true;
    if (G.Explore) G.Explore.ver++;
    G.State.log((source === 'tavern' ? '술집에서 수소문해 ' : '도서관에서 기록을 대조해 ') + '「' + d.name + '」의 현장 단서를 확인했다.');
    return true;
  };
  D.studyMenu = function (source, say) {
    var pending = Object.keys(G.DISC_CHAIN).map(function (id) { return G.DISC[id]; })
      .filter(function (d) { return d && d.chainSource === source && D.studyReady(d); });
    if (!pending.length) return null;
    var tavern = source === 'tavern', place = tavern ? '술집' : '도서관';
    var label = tavern ? '탐험 단서를 수소문한다' : '발견 기록 대조';
    return { label: label, icon: 'scroll', sub: '살펴볼 실마리 ' + pending.length + '건', onClick: async function () {
      var days = G.BALANCE.chainStudyDays;
      var id = await UI.choose(label, pending.map(function (d) {
        return { label: d.name, value: d.id, icon: 'scroll', desc: G.chainLine(d.id) };
      }), { text: (tavern ? '앞선 발견을 아는 뱃사람과 길잡이를 찾아 이야기를 듣습니다.' : '앞선 발견 기록을 도서관의 자료와 대조합니다.') + ' 한 건에 ' + days + '일이 걸립니다.' });
      var d = id && G.DISC[id];
      if (!D.studyReady(d) || d.chainSource !== source) return;
      var s = S(), day = s.day;
      await G.Game.passDays(days, true);
      G.Game.refreshHud();
      if (s !== S() || s.day - day < days || !D.finishStudy(d, source)) return;
      var trail = D.hintText(d);
      UI.toast('현장 단서를 확인했다: 「' + d.name + '」', 'scroll', null, { record: 'evidence', title: d.name + ' 현장 단서', body: trail, source: place });
      await say(trail);
    } };
  };
  /** 그 유물을 손에 넣은 적이 있는가 — 소지품·자택 보관함에 있거나, 발견 때 챙겼던 기록 (팔거나 기증해도 남는다) */
  D.hasRelic = function (rid) {
    var s = S(); if (!s || !rid) return false;
    var p = s.player || {}, has = function (a) { return (a || []).some(function (it) { return it && it.id === rid; }); };
    if (has(p.items) || has(p.storage)) return true;
    var r = G.RELIC && G.RELIC[rid], st = r && s.disc && s.disc[r.relic];
    return !!(st && st.relics && st.relics.indexOf(rid) >= 0);
  };
  /** 유물을 손에 넣었을 때: 그 유물이 여는 발견물(G.NEED_RELIC)의 실마리를 그 자리에서 얻는다 */
  D.relicOpens = async function (rid) {
    var opens = Object.keys(G.NEED_RELIC || {}).filter(function (id) { return G.NEED_RELIC[id] === rid && G.DISC[id] && !D.foundByMe(id); });
    if (!opens.length) return;
    var r = G.RELIC && G.RELIC[rid], sp = G.Scenes.mateSpeaker(R.skill('hist') ? 'surveyor' : 'first');
    await UI.say((r ? '「' + r.name + '」' : '이 유물') + U.jx(r ? r.name : '유물', '을/를') + ' 펼치자 네 방위를 지키는 신수의 자취가 드러난다. 이제 사신이 깃든 곳을 알아볼 수 있다.', sp);
    var got = [];
    for (var i = 0; i < opens.length; i++) {
      var id = opens[i];
      if (D.addHint(id, 'relic:' + rid)) { got.push(G.DISC[id].name); if (G.RELIC_OPEN_LINE && G.RELIC_OPEN_LINE[id]) await UI.say(G.RELIC_OPEN_LINE[id], sp); }
    }
    if (got.length) UI.toast('단서를 얻었다: ' + got.map(function (n) { return '「' + n + '」'; }).join(' '), 'scroll', 5200);
  };
  /* 미래의 건물 (2026-10-18): 1700년 이후에 세워질 건물(유적)은 그 자리·그 도시에 가면 언제든 「신기루로 본 발견」으로 끝난다.
     아직 없는 것을 잠깐 본 것이라 유물·노획은 없고, 발견 명성·가치는 거리·위치에 비해 적다 (G.BALANCE.mirage.futureK).
     도시 안 건물은 발견하기 전까지 거리에 일렁이며 서 있다가, 발견하는 순간 흩어져 사라진다 (js/scenes/town.js T.vanish).
     2026-11-01: 게임이 1700년에 끝나므로 기준을 1700년으로 낮추고, 건물만이 아니라 생물(견종·공룡)·자연(쉬르트세이)도 세상에 나온 해(built)가 그 뒤면 신기루로 본다. */
  function MC() { return (G.BALANCE && G.BALANCE.mirage) || {}; }
  D.isFuture = function (d) { return !!(d && d.built && (d.alwaysMirage || d.built >= (MC().future || 1700))); };   // alwaysMirage: 세운 해와 상관없이 늘 신기루로 본다 (아메리카의 대학 — js/data/amer1630.js)
  /** 지금은 아직 세워지지 않은 미래의 건물인가 (그 해가 지나면 여느 발견물) */
  D.mirageNow = function (d) { return D.isFuture(d) && (d.alwaysMirage || S().date.y < d.built); };
  /** 도시의 건물은 신기루도 단서가 필요하다. 야외 신기루의 출현 조건은 그대로 둔다. */
  D.clueRequired = function (d) {
    if (D.isBuilding(d)) return true;
    return !!d && !D.isFuture(d) && (G.tasteHit(G.BALANCE.discoveryClueKinds, d) || !!(G.SEA_MONSTERS && G.SEA_MONSTERS[d.id]));
  };
  D.hasFieldClue = function (d) {
    if (d && d.wreck) return G.Shipwrecks.ready(d.id);
    if (d && d.chainStudy && !D.needMet(d)) return false;
    return !D.clueRequired(d) || D.hasHint(d.id) || songClue(d);
  };
  /** 신기루로 본 발견인가 (이미 찾았으면 찾을 때의 기록, 아니면 지금 해) */
  D.isMirageFind = function (d) { var st = d && S().disc[d.id]; return st && st.me ? !!st.mirage : D.mirageNow(d); };
  D.mirageK = function (d) { return D.isMirageFind(d) ? (MC().futureK || 0.2) : 1; };
  /** 그 해가 되어야 증거가 나오고 찾을 수 있는 발견물인가 (d.openY — 미스터리 유적은 1600년부터, js/data/mysterydisc.js) */
  D.opened = function (d) { var s = S(); return !d || !d.openY || !s || s.date.y >= d.openY; };
  /** 도시의 신기루 — 도시 안에 아직 세워지지 않은 미래의 건물 (2026-10-29 사용자 요청: 1485년까지는 나오지 않고, 그 뒤로는 입항할 때 10% 확률로 나온다) */
  D.cityMirage = function (d) { return !!(d && D.isBuilding(d) && D.mirageNow(d)); };
  /** 이번 입항(s.portVisit)에 이 도시에 신기루가 떴는가 — 입항마다 도시별로 한 번 굴린다 (이어하기는 같은 입항이라 그대로) */
  D.mirageRoll = function (cityId) {
    var s = S(); if (!s) return false;
    var v = s.portVisit || 0, r = s.mirageVisit;
    if (!r || r.v !== v) r = s.mirageVisit = { v: v, c: {} };
    if (r.c[cityId] == null) r.c[cityId] = U.chance(MC().cityChance != null ? MC().cityChance : 0.1) ? 1 : 0;
    return !!r.c[cityId];
  };
  function discoveryCityExists(cityId) {
    var city = G.CITY_DATA[cityId];
    return !!(city && R.cityExists(city));
  }
  /** 거리와 도시 메뉴에 함께 적용한다. 기본 시설은 문이 열려 있으면 단서 없이도 들어간다. */
  D.inTown = function (d, buildings) {
    if (!d || !discoveryCityExists(d.city) || !D.built(d)) return false;
    if (!D.isBuilding(d)) return true;
    if (D.cityMirage(d)) return !D.foundByMe(d.id) && D.mirageRoll(d.city) && D.hasFieldClue(d);
    if (D.foundByMe(d.id) || D.hasFieldClue(d)) return true;
    return (buildings || G.Scenes.city.buildings(G.CITY_DATA[d.city])).some(function (b) { return b.discovery === d.id; });
  };
  D.built = function (d) {
    if (d && d.goneOn && U.dateNum(S().date) >= d.goneOn) return false;
    if (d && d.goneY && S().date.y >= d.goneY && !D.foundByMe(d.id)) return false;   // 허물어져 사라졌다 — 그 전에 찾지 못하면 찾을 수 없다 (셉티조디움 1588 · 콘스탄티누스 욕장 1605 — js/data/heritage1030disc.js)
    if (d && D.cityMirage(d) && S().date.y < (MC().cityFrom || 1486)) return false;   // 도시의 신기루는 1485년까지 나오지 않는다 (소문·단서도)
    if (d && (d.openY || d.mirageFrom) && S().date.y < (d.openY || d.mirageFrom)) return false;   // 아직 드러나지 않았다 (openY: 그 해부터 · mirageFrom: 그 해부터 신기루로) — 2026-10-28
    return !d || !d.built || S().date.y >= d.built || (D.isFuture(d) && !(d.mirageFrom && S().date.y < d.mirageFrom));
  };   // mirageFrom: 그 해 전에는 신기루로도 보이지 않는다 (js/data/miragedisc.js — 1610년부터)
  /** 지금 단서를 들을 수 있는 발견물인가 */
  function frontierAvailable(d) { return !G.Frontier || G.Frontier.available(d); }
  D.available = function (d) {
    if (songClue(d)) return D.chainUnlocked(d) && D.needMet(d);
    return (!d || !d.chainStudy || (D.chainUnlocked(d) && D.studied(d))) && frontierAvailable(d);
  };
  /** 그림·세공이 발견물의 값어치를 올린다 — 제독이든 부하든(역할·배 상관없이) 가장 잘하는 사람의 솜씨.
      그림: 단계마다 +6% (무엇이든 그려 남긴 기록이 값을 더한다), 세공: 보물·유적·민족(공예)은 단계마다 +7%, 그 밖은 +3%.
      발견 명성·보고 사례금·명명 하사금·보물 노획에 쓰인다 (선금·후원자 관심은 원래 값). */
  /* 요리: 교역품(trade) 발견은 단계마다 +8% (맛과 쓰임을 알아보고 팔 길을 연다), 음악: 민족(people) 발견은 단계마다 +8% (노래와 춤으로 마음을 연다) */
  D.VALUE_K = { art: 0.06, craft: 0.07, craftOther: 0.03, cook: 0.08, music: 0.08 };
  function rd(id) { return R.skillRead ? R.skillRead(id) : R.skill(id); }
  D.valueParts = function (d) {
    var art = rd('art'), craft = rd('craft');
    var hand = d && (d.cat === 'treasure' || d.cat === 'ruin' || d.cat === 'people');
    var ka = art * D.VALUE_K.art, kc = craft * (hand ? D.VALUE_K.craft : D.VALUE_K.craftOther);
    // 요리는 교역품(향신료·작물), 음악은 민족(노래·춤·의식)의 값어치를 알아본다
    var CK = ((G.BALANCE && G.BALANCE.crewCare) || {}).discValue || 0.08;
    // 요리는 맛을 볼 수 있는 교역품(향신료·먹고 마시는 것)만 — 상아·비취·융단·향료는 세공(kc)이 알아본다 (2026-10-19)
    var edible = d && d.cat === 'trade' && (!G.RevealTalk || !G.RevealTalk.edible || G.RevealTalk.edible(d));
    var care = edible ? 'cook' : d && d.cat === 'people' ? 'music' : null;
    var cv = care ? (R.skillRead ? R.skillRead(care) : R.skill(care)) : 0, kk = cv * CK;
    var combo = G.SkillCombos ? G.SkillCombos.bonus('discoveryReward') : 0;
    return { art: art, craft: craft, ka: ka, kc: kc, care: care, kk: kk, combo: combo, careWho: care && R.skillBest ? R.skillBest(care).who : null,
      k: (1 + ka + kc + kk) * (1 + combo), artWho: R.skillBest ? R.skillBest('art').who : null, craftWho: R.skillBest ? R.skillBest('craft').who : null };
  };
  D.valueK = function (d) { return D.valueParts(d).k; };
  D.value = function (d) { return Math.round(d.val * D.valueK(d) * D.mirageK(d)); };
  // 별은 현재 발견 가치로만 매긴다. 증거의 등급과 후원자별 사례금은 따로 표시한다.
  var valueColors = ['무색', '흰색', '분홍색', '진한 분홍색', '핫 핑크', '빨강', '어두운 빨강', '동', '은', '금', '빛나는 금'];
  D.valueStar = function (d) {
    var v = D.value(d), limits = G.BALANCE.discoveryValueStars, i = 0;
    while (i + 1 < limits.length && v >= limits[i + 1]) i++;
    var tip = '발견 가치 ' + U.num(v) + ' · ' + (i + 1) + '/' + limits.length + '단계 (' + valueColors[i] + ')';
    return '<span class="disc-value dv-' + (i + 1) + '" role="img" aria-label="' + tip + '" title="' + tip + '"><span>' +
      (i ? '★' : '☆') + '</span><sup>' + (i + 1) + '</sup></span> ';
  };
  D.rewardK = function (kind) { var r = G.BALANCE && G.BALANCE.discoveryReward; return (r && r[kind]) || 1; };   // 발견 보상 배수 (G.BALANCE.discoveryReward — 2026-11-10 1.8배)
  D.fameFor = function (d) { var combo = G.SkillCombos ? G.SkillCombos.bonus('discoveryReward') : 0; return Math.round((D.value(d) / 26 + d.pw * 30 * D.mirageK(d) * (1 + combo)) * D.rewardK('fame') * D.bioK(d) * D.homeK(d)); };
  /** 고향 문화권에 따른 명성 배수 (G.BALANCE.homeFame, 2026-11-24 사용자 요청)
      처음 국적이 유럽(오스만 포함)이냐 동아시아냐에 따라, 고향 사람들이 이미 아는 것은 명성이 낮고 처음 듣는 먼 문명의 것은 높다.
      예: 조선 제독에게 불국사 ×0.55 · 카르낙 거석군·로마 유적 ×1.4 / 유럽 제독에게는 거꾸로.
      국적은 새 게임 때 s.originNation에 적어 두고(후계자도 이어 감), 옛 저장은 지금 국적으로 판단한다.
      생물(creature)은 이미 고향에서 떨어진 거리로 명성을 매기므로(D.bioK) 빼고, 갈래를 정할 수 없는 국적이면 ×1. */
  D.homeSphere = function () {
    var K = G.BALANCE && G.BALANCE.homeFame, s = S();
    if (!K || !s || !s.player) return null;
    var n = s.originNation || s.player.nation;
    if (K.nations && K.nations[n]) return K.nations[n];
    var hc = G.CITY_DATA[s.player.home], r = hc ? hc.region : null;   // 표에 없는 국적: 고향 도시의 지역으로
    return r == null ? null : K.regionSphere && K.regionSphere[r] || null;
  };
  D.homeParts = function (d) {
    var K = G.BALANCE && G.BALANCE.homeFame, sp = D.homeSphere();
    var routes = G.JoseonRoutes, home = routes && routes.home(S());
    if (home != null && d && routes.has(d.id)) {
      var points = routes.points(home, d.id), distance = 0, rule = G.BALANCE.joseonRouteFame;
      for (var i = 1; i < points.length; i++) {
        var a = points[i - 1], b = points[i];
        distance += G.Geo.dist(a[0], a[1], b[0], b[1]);
      }
      return { sphere: sp, port: home, k: Math.min(rule.max, rule.base + distance * rule.perDegree) };
    }
    if (!K || !sp || !d || d.reg == null || (K.skip && K.skip[d.cat])) return { sphere: sp, k: 1 };
    var k = K[sp] && K[sp][d.reg];
    return { sphere: sp, k: k == null ? 1 : k };
  };
  D.homeK = function (d) { return D.homeParts(d).k; };
  /** 동물·식물(생물) 발견의 명성 배수 — 고향에서 멀고 희귀할수록 (G.BALANCE.bioFame, 2026-11-19). 생물이 아니면 1 */
  D.bioParts = function (d) {
    var K = G.BALANCE && G.BALANCE.bioFame, s = S();
    if (!K || !d || d.cat !== 'creature' || d.how === 'city' || d.id === 'ghost-ship') return { dist: 0, rare: 0, k: 1 };
    var hc = s && s.player && G.CITY_DATA[s.player.home], dd = hc && d.lon != null ? G.Geo.dist(hc.lon, hc.lat, d.lon, d.lat) : 0;
    var dk = Math.min(K.dist.max, dd * K.dist.per);
    var rk = (K.pw[Math.max(0, Math.min(K.pw.length - 1, d.pw || 0))] || 0) + (d.bookOnly ? K.book : 0) + (d.legendBeast ? K.legend : 0);
    return { dist: Math.round(dd), distK: dk, rare: rk, k: (1 + dk) * (1 + rk) };
  };
  D.bioK = function (d) { return D.bioParts(d).k; };   // 숨은 능력의 「발견 명성 +N%」가 pw 몫에도 같이 붙게
  /** 현장 기록 보너스 — 유적은 그림(정밀한 도판)·세공(짜임·재료 기록)에 밝은 사람이 있으면 명성이 더 오른다.
      값어치(D.value)와 따로, 명성에만 곱한다. 발견 순간·후원자 보고·늦은 보고에 모두 쓴다. d 없이 부르면 1(옛 호출과 호환). */
  D.RECORD_K = { art: 0.05, craft: 0.04 };
  D.recordParts = function (d) {
    if (!d || d.cat !== 'ruin') return { art: 0, craft: 0, k: 1 };
    var art = R.skillRead ? R.skillRead('art') : R.skill('art'), craft = R.skillRead ? R.skillRead('craft') : R.skill('craft');
    return { art: art, craft: craft, k: 1 + art * D.RECORD_K.art + craft * D.RECORD_K.craft };
  };
  D.artBonus = function (d) { return D.recordParts(d).k; };
  /** 발견 카드의 「가치」 칸: 올린 값과 그 까닭 */
  D.valueTag = function (d) {
    var v = D.valueParts(d); if (v.k <= 1.0001) return '가치 ' + U.num(d.val);
    var why = []; if (v.ka) why.push('그림' + (v.artWho ? '·' + v.artWho : '') + ' +' + Math.round(v.ka * 100) + '%'); if (v.kc) why.push('세공' + (v.craftWho ? '·' + v.craftWho : '') + ' +' + Math.round(v.kc * 100) + '%'); if (v.kk) why.push((v.care === 'cook' ? '요리' : '음악') + (v.careWho ? '·' + v.careWho : '') + ' +' + Math.round(v.kk * 100) + '%'); if (v.combo) why.push('숨은 능력 +' + Math.round(v.combo * 100) + '%');
    return '가치 ' + U.num(D.value(d)) + ' <small>(' + why.join(', ') + ')</small>';
  };

  // ---------------------------------------------------------------- 식물 (2026-10-29 — 나무·꽃을 찾았는데 짐승을 만난 말이 나오던 것)
  /* 식물 발견물은 분류가 생물(creature)이라, 발견하는 순간의 말(「저기 이상한 생물이 있습니다! 조심하십시오!」「저런 짐승은 처음 봅니다」)·
     후원자의 반응(「그런 짐승이…」)·부하들의 수다(열매 나무를 「머리에 꽂아 보자」)가 짐승 기준으로 나왔다. 아래로 가려 식물의 말을 쓴다. */
  var PLANT_EXTRA = { bullocho: 1 };                                             // plant 표시는 없지만 식물 (불로초 — 붉은 영지)
  var PLANT_KIND = {
    flower: { maehwa: 1, orchid: 1, chrysanthemum: 1, azalea: 1, tulip: 1, rose: 1, whiterose: 1, bluerose: 1, sakura: 1, lotus: 1, rafflesia: 1, welwitschia: 1, papyrus: 1, carnivplant: 1 },
    cactus: { nopal: 1, saguaro: 1, goldenbarrel: 1 },
    fungus: { bullocho: 1 },
    tree: { bamboo: 1, redpine: 1, corkoak: 1, majoroak: 1, stonepine: 1, gumarabic: 1, cedar: 1, teak: 1, ginkgo: 1, populus: 1, camphor: 1, brazilwood: 1,
      rubber: 1, sequoia: 1, mangrove: 1, startower: 1 }
  };
  /** 식물 발견물인가 (나무·꽃·열매·선인장·버섯) */
  D.isPlant = function (d) { return !!d && d.cat === 'creature' && !!(d.plant || PLANT_EXTRA[d.id]); };
  /** 식물의 갈래: tree 나무 · fruit 열매 · flower 꽃 · cactus 선인장 · fungus 버섯 (식물이 아니면 null) */
  D.plantKind = function (d) {
    if (!D.isPlant(d)) return null;
    if (d.cactus) return 'cactus'; if (d.tree) return 'tree'; if (d.flower) return 'flower';   // 식물 자료의 표시 (js/data/plantdisc.js)
    for (var k in PLANT_KIND) if (PLANT_KIND[k][d.id]) return k;
    return G.PLANT_CROP && G.PLANT_CROP[d.id] ? 'fruit' : /나무|송|목$/.test(d.name || '') ? 'tree' : 'fruit';
  };
  var PLANT_WORD = { tree: '나무', fruit: '열매', flower: '꽃', cactus: '선인장', fungus: '버섯' };
  D.plantWord = function (d) { return PLANT_WORD[D.plantKind(d)] || '식물'; };

  // ---------------------------------------------------------------- 발견의 여파 (감정 변화)
  var IMPACT = {
    awe:     { name: '감동', icon: 'star', line: '눈앞의 광경에 긴 여정의 고단함을 잠시 잊었다.' },
    triumph: { name: '성취감', icon: 'laurel', line: '해냈다는 기쁨에 탐험대의 사기가 크게 올랐다.' },
    delight: { name: '흥분', icon: 'chest', line: '귀한 발견을 손에 넣었다는 기쁨이 대원들에게 번졌다.' },
    wonder:  { name: '경이', icon: 'compass', line: '처음 보는 존재를 마주한 놀라움이 마음을 환기했다.' },
    fear:    { name: '공포', icon: 'skull', line: '기괴하고 두려운 광경이 대원들의 마음에 오래 남았다.' },
    grief:   { name: '숙연함', icon: 'skull', line: '사람이 사람을 사고판 자리 앞에서 대원들은 한동안 말을 잃었다. 웃고 떠드는 이가 없었다.' },
    rest:    { name: '휴양', icon: 'sun', line: '맑은 바다와 고운 모래, 그늘진 나무 아래에서 대원들이 모처럼 몸과 마음을 쉬었다. 웃음소리가 다시 갑판에 돌아왔다.' }   // 휴양지 섬 (js/data/resortdisc.js · 2026-10-30)
  };
  var FEAR_IDS = { bermuda: 1, f_giantsquid: 1, tarantula: 1, roc: 1, minotaur: 1, cannibal: 1, crystalskull: 1, antarctic: 1 };
  function strainCfg() { return (G.BALANCE && G.BALANCE.discoveryStrain) || { recover: 10, findK: 0.35 }; }
  /** 발견의 여파로 규율이 0에, 피로가 100에 닿은 것만 기억한다. 규율이 10 이상, 피로가 90 이하로 돌아오면 다시 평소 발견 반경으로 돌아간다. */
  D.strainState = function (quiet) {
    var s = S(), q = s.flags && s.flags.discoveryStrain;
    if (!q) return null;
    var f = s.fleet, need = strainCfg().recover || 10;
    // 옛 저장은 피로 0(푹 쉰 상태)을 난조로 적었다 — 피로가 극에 달한 게 아니면 조용히 풀어 준다 (QA 2026-10-23)
    if (q.v !== 2) { if (q.fatigue && (f.fatigue || 0) < 100) q.fatigue = false; q.v = 2; if (!q.discipline && !q.fatigue) { delete s.flags.discoveryStrain; return null; } }
    if (q.discipline && f.discipline >= need) q.discipline = false;
    // 피로는 클수록 나쁘다 — 100에 닿았던 피로가 100−recover 이하로 내려오면 풀린다 (QA 2026-10-23)
    if (q.fatigue && (f.fatigue || 0) <= 100 - need) q.fatigue = false;
    if (!q.discipline && !q.fatigue) {
      delete s.flags.discoveryStrain;
      if (!quiet) UI.toast('탐험대가 마음을 추슬렀다 — 발견물을 다시 평소처럼 찾을 수 있다.', 'compass', 4200);
      return null;
    }
    return { discipline: !!q.discipline, fatigue: !!q.fatigue, recover: need, findK: strainCfg().findK || 0.35 };
  };
  D.findK = function (quiet) { var q = D.strainState(quiet); return q ? q.findK : 1; };
  /* 단서 없이 찾기: 단서(술집·책·후원자·원주민… s.hints)가 없는 발견물은 그 자리를 지나가도 늘 찾지는 못한다.
     찾는 반경 안에 든 날마다 한 번 굴린다 — 가운데에 가까울수록, 망루가 먼저 알아챈 것(표식)일수록, 측량·역사학(뭍의 짐승·자연은 과학도)이 높을수록,
     배를 세우고 주변을 탐색할수록 잘 찾는다. 단서가 한 겹이라도 있으면 예전처럼 반경에 들면 찾는다. 조정값 G.BALANCE.noClueFind */
  function NCF() { return (G.BALANCE && G.BALANCE.noClueFind) || { on: true, sea: 0.15, land: 0.18, skill: 0.04, mark: 0.12, center: 0.15, search: 0.25, max: 0.6 }; }
  D.noClueChance = function (d, mode, dist, r, search) {
    if (!D.hasFieldClue(d)) return 0;
    if (G.AnimalTracking && G.AnimalTracking.is(d)) return 1; // 흔적 끝의 동물을 직접 마주쳤으면 놓치지 않는다.
    var K = NCF(); if (K.on === false || !d || S().hints[d.id]) return 1;
    var lv = mode === 'sea' ? R.skill('survey') : R.skill('hist') + (d.cat === 'creature' || d.cat === 'nature' ? R.skill('sci') * 0.5 : 0);
    var p = (mode === 'sea' ? K.sea : K.land) + lv * K.skill + (S().marks && S().marks[d.id] ? K.mark : 0)
      + (r > 0 ? K.center * Math.max(0, 1 - dist / r) : 0) + (search ? K.search : 0);
    return Math.max(0.05, Math.min(K.max, p));
  };
  D.noClueRoll = function (d, mode, dist, r, search) { var p = D.noClueChance(d, mode, dist, r, search); return p >= 1 || (p > 0 && U.chance(p)); };
  /** 데이터에 impact를 따로 적으면 그것을 우선하고, 없으면 발견 갈래와 설명으로 정한다. */
  D.impactKind = function (d) {
    if (d.impact && IMPACT[d.impact]) return d.impact;
    if (d.fossil) return 'awe';                                       // 화석 앞에서는 보물을 얻은 기쁨이 아니라 아득한 세월에 대한 경외 (2026-12-13)
    var scary = /악마|유령|식인|사람을 먹|배를 삼키|배를 바다 밑|독이 있어|괴물의 울부짖음/.test((d.name || '') + ' ' + (d.desc || ''));
    if (FEAR_IDS[d.id] || ((d.cat === 'creature' || d.cat === 'people' || d.cat === 'nature') && scary)) return 'fear';
    if (d.cat === 'geo') return 'triumph';
    if (d.cat === 'treasure' || d.cat === 'trade') return 'delight';
    if (D.isPlant(d)) return 'awe';                                   // 나무·꽃 앞에서는 「처음 보는 존재」가 아니라 감동 (2026-10-29)
    if (d.cat === 'creature' || d.cat === 'people') return 'wonder';
    return 'awe';
  };
  /** 발견 직후 한 번만 피로·규율에 반영한다. 실제로 달라진 수치를 저장해 도감에서도 당시 여파를 볼 수 있다. */
  D.applyImpact = function (d, st) {
    st = st || (S().disc[d.id] || (S().disc[d.id] = {}));
    if (st.impact) return st.impact;
    var s = S(), f = s.fleet, key = D.impactKind(d), meta = IMPACT[key], tab = (G.BALANCE && G.BALANCE.discoveryImpact) || {}, v = tab[key] || {};
    var before = { fatigue: f.fatigue || 0, discipline: f.discipline == null ? 80 : f.discipline };
    // 교역품은 요리사가 그 맛을 나누어 피로를, 민족은 음악가가 함께 어울려 규율을 더 붙든다
    var CI = ((G.BALANCE && G.BALANCE.crewCare) || {}).impact || 2;
    var xf = d.cat === 'trade' && !(G.Slave && G.Slave.is(d.good)) && (!G.RevealTalk || !G.RevealTalk.edible || G.RevealTalk.edible(d)) ? -R.skillRead('cook') * CI : 0, xd = d.cat === 'people' ? R.skillRead('music') * CI : 0;
    // 난파선의 피로는 발견할 때가 아니라 선체를 수습할 때 한 번 더한다.
    f.fatigue = d.wreck ? before.fatigue : U.clamp(before.fatigue + (v.fatigue || 0) + xf, 0, 100);
    f.discipline = U.clamp(before.discipline + (v.discipline || 0) + xd, 0, 100);
    st.impact = {
      key: key, name: meta.name, icon: meta.icon, line: meta.line,
      fatigue: Math.round(f.fatigue - before.fatigue), discipline: Math.round(f.discipline - before.discipline)
    };
    // 이미 규율 0·피로 100이던 것은 제외하고, 이번 발견의 여파가 실제로 그 끝에 닿게 한 경우만 잠근다.
    // 피로는 클수록 나쁜 값이라 0(푹 쉰 상태)이 아니라 100에 닿을 때 난조가 된다 (QA 2026-10-23)
    var zeroDiscipline = before.discipline > 0 && f.discipline <= 0;
    var zeroFatigue = before.fatigue < 100 && f.fatigue >= 100;
    if (zeroDiscipline || zeroFatigue) {
      var flags = s.flags || (s.flags = {});
      var strain = flags.discoveryStrain || (flags.discoveryStrain = { discipline: false, fatigue: false, d: U.dateNum(s.date), v: 2 });
      strain.v = 2;
      strain.discipline = strain.discipline || zeroDiscipline;
      strain.fatigue = strain.fatigue || zeroFatigue;
      st.impact.strain = { discipline: zeroDiscipline, fatigue: zeroFatigue };
    }
    return st.impact;
  };

  /** player discovers d (object). returns promise after showing the event */
  D.find = async function (d, how, door) {
    if (d.wreck && (how !== 'wreckFishing' || !G.Shipwrecks.atSite(d.id))) return false;
    // 실제로 문을 연 건물은 눈앞에서 확인한다. 같은 도시의 보물이나 야외 답사는 원래 조사를 거친다.
    if (how === 'city' && door && door.discovery === d.id) {
      if (!D.built(d) || D.mirageNow(d) || !D.equinoxMet(d) || (d.how === 'city' && d.city !== S().loc.city)) return false;
    } else if (!D.hasFieldClue(d) || !D.chainUnlocked(d) || ((d.needEquinox || d.chainStudy) && !D.needMet(d))) return false;
    if (G.VoyagePlans) G.VoyagePlans.state();
    var s = S();
    var st = s.disc[d.id] || (s.disc[d.id] = {});
    if (st.me) return false;
    if (st.rival) setTimeout(function () { UI.toast('「' + d.name + '」' + U.jx(d.name, '은/는') + ' 이미 ' + st.rival + U.jx(st.rival, '이/가') + ' 발표했다 — 뒤늦은 발견이라 명성은 덜하다.', 'flag', 4800); }, 600);   // 경쟁자가 발표한 뒤에도 찾을 수 있다 (2026-10-23)
    // 무덤 발견물: 그 고장의 무사가 나와 앞을 막는다 — 무덤지기에게 지면 이번에는 찾지 못하고, 도굴꾼에게 지면 부장품을 잃는다 (js/systems/tombduel.js)
    var tomb = { fameK: 1, stolen: false };
    if (G.TombDuel && how !== 'special' && how !== 'trade' && G.TombDuel.pending(d)) {
      tomb = await G.TombDuel.meet(d, how);
      if (!tomb.go) return false;
    }
    // 괴물이 앞을 막는다: 리치·흡혈귀·늑대인간·해골 기사·트롤·미노타우로스·예티·엘프와의 일기토 (js/systems/creatures.js)
    if (G.Monsters && how !== 'special' && how !== 'trade') {
      var mon = d.id === 'minotaur' && G.Games && G.Games.mazeMonsterResult && G.Games.mazeMonsterResult(d.id);
      if (!mon && G.Monsters.pending(d)) mon = await G.Monsters.meet(d, how);
      if (mon) {
        if (!mon.go) return false;
        tomb.fameK = (tomb.fameK || 1) * (mon.fameK || 1);
        if (mon.noRelic) tomb.stolen = true;   // 해골 기사에게 거짓말을 했다 — 탑의 은잔은 그대로 둔다
      }
    }
    var mir = D.mirageNow(d);                                  // 미래의 건물: 신기루로 본 발견
    // 경쟁자가 먼저 연 항로의 철새 주기는 뒤늦은 직접 발견으로 다시 시작하지 않는다.
    if (d.id === G.BALANCE.monsoonCrew.gate && G.MonsoonCrew) G.MonsoonCrew.rememberDiscovery();
    if (d.id === G.BALANCE.africanCrew.gate && G.AfricanCrew) G.AfricanCrew.rememberDiscovery();
    st.found = U.dateNum(s.date); st.me = true; st.evidence = true;
    if (G.Explore) G.Explore.ver++;   // 발견과 동시에 항해·육상 지도 단서를 갱신한다.
    if (how === 'city' && d.how === 'land' && s.loc && s.loc.mode === 'city' && G.Animals && G.Animals.townAt(d, s.loc.city)) st.petTown = s.loc.city;
    if (G.SteppeCrew) G.SteppeCrew.rememberDiscovery(d.id); // 해당 지역의 첫 직접 발견일을 즉시 보존한다.
    if (d.clue && d.clue !== d.name) setTimeout(function () { UI.toast('단서 「' + d.clue + '」의 정체 — ' + d.name, 'scroll', 5200); }, 400);   // 이제부터는 발견물 이름으로 (js/data/cluenames.js)
    if (mir) st.mirage = 1;
    s.stats.found++; if (G.YardResearch) G.YardResearch.remember();
    D.collectionReward(s.stats.found);
    if (G.Encyc) { try { G.Encyc.onFind(d); } catch (e) { console.error(e); } }   // 발견물 백과사전: 한 갈래를 다 채우면 포상 (js/systems/encyclopedia.js)
    delete s.hints[d.id];
    var fame = Math.round(D.fameFor(d) * (st.rival ? 0.45 : 0.75) * D.artBonus(d) * (tomb.fameK || 1) * (G.AnimalTracking && G.AnimalTracking.fameK ? G.AnimalTracking.fameK(d) : 1));   // 발자국을 끝까지 따라와 찾았다 (js/art/animal_tracking.js)
    if (G.AnimalTracking && G.AnimalTracking.is(d) && G.AnimalTracking.progress(d) >= 0.6) setTimeout(function () { UI.toast('발자국을 끝까지 따라와 찾아냈다 — 명성이 더 오른다.', 'paw', 4800); }, 900);
    if (G.Career) fame += G.Career.discoveryFame(d, fame);
    var foundFame = G.Fame.add('ex', fame);
    var bp = D.bioParts(d);   // 먼 땅의 희귀한 생물일수록 명성이 더 오른다 (G.BALANCE.bioFame)
    if (bp.k >= 1.15) setTimeout(function () { UI.toast((bp.distK >= 0.15 && bp.rare >= 0.15 ? '고향에서 먼 땅의 희귀한 생물' : bp.distK >= bp.rare ? '고향에서 먼 땅의 생물' : '희귀한 생물') + ' — 명성 ×' + bp.k.toFixed(2), 'star', 4800); }, 1300);
    var hp = D.homeParts(d), hName = G.BALANCE.homeFame && G.BALANCE.homeFame.names ? G.BALANCE.homeFame.names[hp.sphere] : '';   // 고향 문화권에서 이미 아는 것인가, 처음 듣는 것인가 (G.BALANCE.homeFame)
    if (hp.port != null) setTimeout(function () { UI.toast(G.CITY_DATA[hp.port].name + '에서 이은 뱃길의 길이 — 명성 ×' + hp.k.toFixed(2), 'scroll', 4800); }, 1700);
    else if (hp.k <= 0.9) setTimeout(function () { UI.toast((hName || '고향') + '에서는 이미 널리 알려진 것이라 — 명성 ×' + hp.k.toFixed(2), 'scroll', 4800); }, 1700);
    else if (hp.k >= 1.1) setTimeout(function () { UI.toast((hName || '고향') + ' 사람들은 들어 본 적 없는 먼 문명의 것 — 명성 ×' + hp.k.toFixed(2), 'star', 4800); }, 1700);
    if (G.Birds) G.Birds.record(d, foundFame);
    if (G.DiscoveryProofs) G.DiscoveryProofs.markFound(d.id, st);
    // 증거품: 해도·현장 기록은 소지품으로 챙긴다 — 보고·발표할 때 건넨다 (잃으면 믿어 주지 않는다)
    if (d.evidence && !s.player.items.some(function (it) { return it.kind === 'evidence' && it.disc === d.id; })) {
      s.player.items.push({ id: 'evidence', kind: 'evidence', evidence: true, name: d.evidence, disc: d.id,
        proofRecord:d.proofKind === 'record',
        desc: d.proofDesc || ('「' + d.name + '」의 발견을 증명한다. 후원자에게 보고하거나 항구에서 발표할 때 건넨다.') });
    }
    // 발견 유물: 그 자리에서 보물·장신구·무기·서적·선수상 같은 것을 손에 넣는다 — 발견의 증거가 된다
    var rel = tomb.stolen ? [] : D.relicsOf(d.id).filter(function (r) { return !mir || r.mirageOk; }), got = [];   // mirageOk: 신기루로 본 공룡이라도 땅속의 화석은 손에 넣는다 (js/data/discrelics.js)   // 신기루에서는 손에 넣을 것이 없다   // 도굴꾼이 부장품을 들고 달아났으면 손에 넣을 것이 없다
    // 유물이 없는 보물·유적 발견은 예전처럼 값나가는 것을 조금 챙긴다 (세공 솜씨만큼 더)
    var loot = 0;
    if (!rel.length && !tomb.stolen && !mir && (d.cat === 'treasure' || d.cat === 'ruin')) {
      loot = Math.round(D.value(d) * (0.05 + (R.skillRead ? R.skillRead('craft') : R.skill('craft')) * 0.02) * (st.rival ? 0.5 : 1) * D.rewardK('gold'));
      if (loot > 0) s.player.gold += loot;
    }
    G.State.log(d.name + U.j(d.name, '을/를').slice(d.name.length) + (mir ? ' 신기루로 보았다. 아직 세상에 없는 것이 잠시 떠올랐다가 흩어졌다. (발견으로 기록)' : ' 발견했다.'));
    if (how === 'city' && G.AnimalEncounter) await G.AnimalEncounter.welcomeCity(d);
    if (G.Audio) G.Audio.sfx('discover');
    // 유적은 복원 GIF가 빛나며 돌고, 「○○ 발견」과 함께 제독·부하의 대화가 이어진다 (그림·세공 솜씨만큼 자세히)
    var revealed = !!(G.Scenes.hasReveal && G.Scenes.hasReveal(d));
    if (G.Scenes.discoveryReveal) { try { await G.Scenes.discoveryReveal(d, fame); } catch (e) { console.error(e); } }
    var impact = D.applyImpact(d, st);
    if (G.Career) G.Career.afterDiscovery(d);
    // 칸이 남는 만큼 먼저 챙기고, 모자라면 카드를 본 뒤에 무엇을 버릴지 묻는다
    var wait = [];
    rel.forEach(function (r) { if (R.addItem(r.id, { disc: d.id })) got.push(r); else wait.push(r); });
    st.relics = got.map(function (r) { return r.id; });
    await G.Scenes.discoveryCard(d, fame, got.concat(wait));
    // 유물이 여는 발견 (강서대묘의 사신도 → 사신): 손에 넣은 유물마다 (칸이 모자라 두고 간 것은 나중에 챙길 때 — D.takeRelic)
    for (var go = 0; go < got.length; go++) { try { await D.relicOpens(got[go].id); } catch (e) { console.error(e); } }
    // 장면 그림이 없는 발견물도 부하들이 그 발견물의 관찰·바람을 말한다 (아메리카 1630년의 발견물·대학의 신기루 — js/data/amer1630.js)
    if (!revealed && G.Scenes.discoveryVoices) { try { await G.Scenes.discoveryVoices(d); } catch (e) { console.error(e); } }
    // 보는 사이 흩어져 사라진다 — 거리에서 본 도시 건물은 거리의 그림이 흩어지므로(city.lookAt → Town.vanish) 따로 띄우지 않는다
    var inTown = how === 'city' && G.Town && G.Town.active && G.Town.active() && !G.Town.hidden();
    if (mir && !inTown && G.Mirage && G.Mirage.vanish) await G.Mirage.vanish(d);
    UI.toast('발견의 여파 · ' + impact.name + ' — 피로 ' + (impact.fatigue > 0 ? '+' : '') + impact.fatigue + ' · 규율 ' + (impact.discipline > 0 ? '+' : '') + impact.discipline, impact.icon, 5200);
    if (impact.strain) {
      var sc = strainCfg(), rc = sc.recover || 10, low = [];
      if (impact.strain.discipline) low.push('규율이 바닥났다 (' + rc + ' 이상으로 돌아올 때까지)');
      if (impact.strain.fatigue) low.push('피로가 극에 달했다 (' + (100 - rc) + ' 이하로 내려올 때까지)');   // 피로 100이 난조 (QA 2026-10-23)
      UI.toast(low.join(' · ') + ' — 그동안 발견물을 찾기 어렵다.', 'compass', 6200);
    }
    if (loot > 0) UI.toast('값나가는 것을 챙겼다 — 금화 ' + U.num(loot) + '닢', 'coin', 4200);
    for (var wi = 0; wi < wait.length; wi++) await D.takeRelic(d, wait[wi]);
    // 증거의 등급: 그 자리에서 무엇을 남겼는가 (실물·정밀 도판·해도·스케치·구술 기록)
    if (d.id === 'circum' && G.Growth) { G.Growth.once('circum_str', 'str', 1, '세계를 한 바퀴 돌았다'); G.Growth.once('circum_int', 'int', 1, '세계를 한 바퀴 돌았다'); }
    if (d.id !== 'circum') {
      st.grade = D.drawGrade(d);
      var gNow = D.gradeOf(d), GT = { real: '유물을 손에 넣었다 — 무엇보다 확실한 증거', plate: '그림에 밝은 이가 정밀한 도판을 남겼다', chart: '해도에 똑똑히 그려 두었다',
        sketch: '서툰 스케치뿐 — 후원자가 미심쩍어할 수 있다', word: '그림 한 장 없이 말과 기록뿐 — 후원자가 의심할 수 있다. 그림에 밝은 부하를 두자' };
      if (!mir) UI.toast('증거 등급 「' + gNow.name + '」 — ' + GT[gNow.key], gNow.key === 'word' || gNow.key === 'sketch' ? 'scroll' : 'seal', 5200);   // 신기루는 등급을 알리지 않는다
    }
    // 동물·식물: 부하들이 한마디씩 주고받는다 (말투별 — js/systems/banter.js)
    if (G.Banter && d.cat === 'creature' && !(G.DiscStories && G.DiscStories.enabled(d) && G.DiscStories.has(d))) { try { await G.Banter.play(d); } catch (e) { console.error(e); } }
    if (rel.length && !s.flags.relicTip) {
      s.flags.relicTip = 1;
      await UI.say(U.pick(['제독, 이걸 보십시오. 이만한 물건이 있으면 누구도 우리 말을 의심하지 못할 겁니다. 후원자께 바칠지, 우리가 지니고 있다가 팔지는 제독께서 정하십시오.', '이건 잘 싸 두겠습니다, 제독. 궁정에 내놓으면 더할 나위 없는 증거가 되겠지만, 시장에 내놓아도 값이 꽤 나갈 겁니다.']), G.Scenes.mateSpeaker(R.skill('hist') ? 'surveyor' : 'first'));
      UI.toast('후원자에게 바친 유물 중 서적은 항상 돌려받아 소지품에서 읽을 수 있다. 항구에서 직접 발표하면 모든 유물을 갖는다.', 'chest', 6500);
    }
    // 곶·해협·항로·대륙: 처음 찾은 사람이 이름을 붙인다
    if (G.Names) await G.Names.offer(d);
    // contract check
    if (s.contract && s.contract.disc === d.id) {
      await UI.say('제독, 이것이 바로 후원자께서 찾던 것입니다! 기한 안에 ' + G.CITY_DATA[G.SPONSOR[s.contract.sponsor].city].name + U.j(G.CITY_DATA[G.SPONSOR[s.contract.sponsor].city].name, '으로/로').slice(G.CITY_DATA[G.SPONSOR[s.contract.sponsor].city].name.length) + ' 돌아가 보고합시다.', G.Scenes.mateSpeaker('first'));
    }
    // 발견의 연쇄: 이것을 찾아서 뒤의 발견물 실마리가 풀렸다
    if (G.DISC_CHAIN) {
      for (var nid in G.DISC_CHAIN) {
        var nd = G.DISC[nid];
        if (!nd || G.DISC_CHAIN[nid].indexOf(d.id) < 0 || D.foundByMe(nid)) continue;
        if (!frontierAvailable(nd)) continue;
        if (D.addHint(nid, 'chain:' + d.id)) {
          // 중국에서 열리는 민족 단서처럼 연쇄 전용 문장이 없으면 수첩의 단서를 읽는다.
          var tip = (nd.chainStudy ? D.hintText(nd) : G.chainLine(nid) || D.hintText(nd)) || '';
          if (tip.trim()) await UI.say(tip, G.Scenes.mateSpeaker(R.skill('hist') ? 'surveyor' : 'first'));
          UI.toast('단서를 얻었다: 「' + nd.name + '」', 'scroll', 4200);
        }
      }
    }
    // 이 발견으로 새 단계가 열렸으면 알린다
    if (G.Frontier) { var fm = G.Frontier.tick(); if (fm.length && G.Scenes.city && G.Scenes.city.news) await G.Scenes.city.news(fm); }
    // 발견의 주제 조합으로 이룬 업적 (js/systems/achieve.js)
    if (G.Achieve) { try { await G.Achieve.afterFind(d); } catch (e) { console.error(e); } }
    // 민족 발견 뒤 동행 제안 (js/systems/folkjoin.js)
    if (G.OlympianApostles) G.OlympianApostles.afterFind(d);
    if (G.FolkJoin) { try { await G.FolkJoin.afterFind(d); } catch (e) { console.error(e); } }
    if (G.Birds) G.Birds.onFind(d);
    G.Game.refreshHud && G.Game.refreshHud();
    return true;
  };

  // ---------------------------------------------------------------- 증거의 등급 (G4)
  /* 실물(유물을 손에 넣었다) · 정밀 도판(그림 2단계 이상) · 해도(해도·지도 증거품) · 스케치(그림 1단계) · 구술 기록(그림 없이 말뿐)
     보물·유적·민족은 세공 솜씨도 반쯤 쳐 준다 (본을 뜨고 모형을 깎는다). 교역품은 견본을 실어 오므로 실물.
     후원자 보고·늦은 보고의 사례금·명성에 곱하고, 스케치·구술이면 후원자가 미심쩍어할 수 있다 (G.Sponsor.doubt). */
  D.GRADES = {
    real:   { name: '실물', k: 1.05, rank: 4 },
    plate:  { name: '정밀 도판', k: 1.05, rank: 3 },
    chart:  { name: '해도', k: 1, rank: 2 },
    sketch: { name: '스케치', k: 0.95, rank: 1 },
    word:   { name: '구술 기록', k: 0.9, rank: 0 }
  };
  /** 지금 일행의 솜씨로 남길 수 있는 기록의 등급 (실물 제외) */
  D.drawGrade = function (d) {
    if (!d) return 'word';
    if (d.how === 'trade') return 'real';
    var art = rd('art'), craft = rd('craft'), hand = d.cat === 'treasure' || d.cat === 'ruin' || d.cat === 'people';
    var lv = art + (hand ? craft * 0.5 : 0);
    if (lv >= 2) return 'plate';
    if (d.evidence) return 'chart';
    return lv >= 1 ? 'sketch' : 'word';
  };
  /** 이 발견의 증거 등급 {key,name,k}. 유물(서적 아닌 것)을 지니고 있으면 실물.
      regrade: 그동안 그림에 밝은 사람이 생겼으면 기억을 더듬어 다시 그린다 (기록을 올린다) */
  D.gradeOf = function (d, regrade) {
    var st = S().disc[d.id] || {};
    var hasReal = D.proofItems(d.id).some(function (it) { var r = G.RELIC && G.RELIC[it.id]; return r && r.kind !== 'book'; });
    // 증거 등급이 생기기 전에 찾은 발견(옛 저장 — st.grade 없음): 그때 일행이 남긴 기록을 알 수 없으니 「해도」로 본다.
    // 지금 일행의 솜씨로 매기면 그때 화가가 있었어도 「구술」로 깎이고 의심을 받는다 (QA 2026-10-10). 더 나은 솜씨가 있으면 아래에서 올린다
    var legacy = !st.grade && st.me && d.id !== 'circum';
    var key = hasReal ? 'real' : (st.grade && D.GRADES[st.grade] && st.grade !== 'real' ? st.grade : legacy ? 'chart' : D.drawGrade(d));
    if (!hasReal) {
      var now = D.drawGrade(d);
      if (D.GRADES[now].rank > D.GRADES[key].rank) {
        if (regrade && st.grade && st.grade !== now) {
          var who = R.skillBest ? R.skillBest('art').who : null;
          UI.toast((who ? who + U.jx(who, '이/가') + ' ' : '') + '기억을 더듬어 「' + d.name + '」' + U.jx(d.name, '을/를') + ' 다시 그렸다 — 증거 「' + D.GRADES[now].name + '」', 'book', 5200);
        }
        key = now;
        if (regrade) st.grade = now;
      }
    }
    var g = D.GRADES[key];
    return { key: key, name: g.name, k: g.k };
  };

  // ---------------------------------------------------------------- 발견 유물·증거
  D.relicsOf = function (id) { return (G.RELICS && G.RELICS[id]) || []; };
  /** 보고·발표할 때 증거를 보여야 하는 발견인가 (해도·지도 증거품이나 유물이 있는 발견) */
  // 나중에 기록물을 더한 이야기 발견물은 옛 저장에 증거품이 없어도 보고할 수 있다.
  D.needsProof = function (d) { return !!(d && ((d.evidence && !d.proofOptional) || D.relicsOf(d.id).length)); };
  /** 이 발견의 증거로 쓸 수 있는 소지품 (아직 쓰지 않은 해도·지도와 유물) */
  // 선실에 맡긴 표본도 보고할 때 같은 실물 한 점을 제시한다.
  D.proofItems = function (id) {
    var s = S(), matches = function (it) { return it.disc === id && R.isProof(it); };
    var list = s.player.items.filter(matches);
    if (!D.relicsOf(id).some(R.decorKind)) return list;
    (s.mates || []).forEach(function (m) { R.mateItems(m).forEach(function (it) { if (matches(it) && R.decorKind(it)) list.push(it); }); });
    return list;
  };
  D.hasProof = function (id) { return D.proofItems(id).length > 0; };
  /* 증거품 미리 보기 (2026-11-11 피드백 — 「보고할 때 넘어갈 증거품을 미리 보고 싶다」)
     보고·발표 목록(항구 발표 · 후원자 한 건 보고 · 일괄 보고)의 줄 끝에 이 발견의 증거품을 작은 그림으로 붙인다.
     마우스를 올리면 큰 그림과 이름 · 넘어가는 곳(해도소·후원자·제독)이 화면 구석에 잠깐 뜬다 — 목록을 가리지 않게 마우스 반대쪽에.
     mode: 'announce'(스스로 발표) | 'report'(후원자에게 보고) */
  var thumbCache = {};
  /** 증거품 그림 주소: 사람이 그린 그림(images/)이 있으면 그 파일, 없으면 코드로 그린 유물·말아 둔 해도 그림 */
  D.proofSrc = function (it) {
    var rl = G.RELIC && G.RELIC[it.id], d = G.ITEM && G.ITEM[it.id];
    var chain = rl ? G.Img.chain.relic(rl) : d && it.kind !== 'evidence' ? G.Img.chain.item(d) : ['items/evidence_' + (it.disc || it.sp)];
    var key = G.Img && G.Img.pick(chain);
    if (key) return G.Img.src(key);
    var art = rl || (it.kind === 'evidence' || it.kind === 'clue' || !d ? { id: 'ev_' + (it.disc || it.sp || it.id), name: it.name || '해도', kind: 'book' } : d);
    var ck = art.id + '|' + (art.name || '');
    if (!thumbCache[ck] && G.Art && G.Art.relicArt) { try { thumbCache[ck] = G.Art.relicArt(art, 160, 160).toDataURL(); } catch (e) { thumbCache[ck] = null; } }
    return thumbCache[ck] || null;
  };
  /** 이 증거품이 보고·발표 뒤 어디로 가는가 */
  D.proofFate = function (it, mode) {
    var rl = G.RELIC && G.RELIC[it.id];
    var d = G.DISC && G.DISC[it.disc];
    if (mode === 'announce') return it.evidence ? (it.proofRecord || d && d.proofKind === 'record' ? '발표하면 왕실 기록 보관소에 넘긴다' : '발표하면 왕실 해도소에 넘긴다') : '발표해도 제독이 갖는다 (팔거나 쓸 수 있다)';
    if (it.evidence) return '보고하면 후원자에게 넘긴다';
    if (G.relicAlwaysReturned(rl)) return '후원자에게 보여 주고 돌려받는다';
    return rl && rl.lead ? '후원자에게 바치지만 돌려받기도 한다' : '보고하면 후원자에게 넘긴다';
  };
  /** 목록 줄에 붙일 작은 그림 줄 (HTML) — 증거품이 없으면 '' */
  D.proofThumbs = function (id, mode) {
    var list = D.proofItems(id);
    if (!list.length) return '';
    return '<span class="proof-th">' + list.map(function (it) {
      var src = D.proofSrc(it), nm = R.itemName(it), kind = it.evidence ? '증거품' : '유물';
      var data = ' data-pv-src="' + U.esc(src || '') + '" data-pv-name="' + U.esc(nm) + '" data-pv-kind="' + kind + '" data-pv-fate="' + U.esc(D.proofFate(it, mode)) + '"';
      return src ? '<img class="pt' + (it.evidence ? ' ev' : '') + '" src="' + U.esc(src) + '" alt="' + U.esc(nm) + '" title=""' + data + '>'
        : '<span class="pt none" title=""' + data + '>' + U.esc(nm.slice(0, 2)) + '</span>';
    }).join('') + '</span>';
  };
  // 마우스를 올리면 크게 (하나의 떠 있는 카드 — 목록 창의 스크롤에 잘리지 않게 body에 둔다)
  (function () {
    var card = null;
    function hide() { if (card) card.style.display = 'none'; }
    function show(el) {
      if (!card) { card = document.createElement('div'); card.className = 'proof-peek'; document.body.appendChild(card); }
      var src = el.getAttribute('data-pv-src');
      card.innerHTML = (src ? '<img src="' + U.esc(src) + '" alt="">' : '') + '<div><b>' + U.esc(el.getAttribute('data-pv-name')) + '</b> <small>' + U.esc(el.getAttribute('data-pv-kind')) + '</small>' +
        '<div class="pf">' + U.esc(el.getAttribute('data-pv-fate')) + '</div></div>';
      card.style.display = 'flex';
      // 그림 줄 전체의 바깥(오른쪽, 모자라면 왼쪽)에 붙인다 — 곁의 다른 증거품 그림을 가리지 않게
      var W = window.innerWidth, H = window.innerHeight, cw = card.offsetWidth, chh = card.offsetHeight;
      var grp = (el.closest('.proof-th') || el).getBoundingClientRect();
      var x = grp.right + 12 + cw <= W - 8 ? grp.right + 12 : grp.left - cw - 12;
      card.style.left = Math.max(8, Math.min(W - cw - 8, x)) + 'px';
      card.style.top = Math.max(8, Math.min(H - chh - 8, grp.top + grp.height / 2 - chh / 2)) + 'px';
    }
    document.addEventListener('mouseover', function (ev) { var el = ev.target && ev.target.closest && ev.target.closest('[data-pv-name]'); if (el) show(el); else hide(); });
    document.addEventListener('mousedown', hide, true);
    document.addEventListener('keydown', hide, true);
  })();
  /** 소지품이 가득 찬 채 유물을 찾았다: 무엇을 버리고 챙길지, 두고 갈지 (두고 가면 다시 와서 가져갈 수 있다) */
  D.takeRelic = async function (d, r) {
    var s = S(), st = s.disc[d.id] || (s.disc[d.id] = {});
    for (;;) {
      if (R.addItem(r.id, { disc: d.id })) { (st.relics = st.relics || []).push(r.id); UI.toast(r.name + U.jx(r.name, '을/를') + ' 챙겼다.', { src: G.Img.itemSrc(r), icon: 'chest' }); try { await D.relicOpens(r.id); } catch (e) { console.error(e); } return true; }
      var list = s.player.items.map(function (it, i) { return { it: it, i: i }; }).filter(function (x) { return !R.isProof(x.it); });
      var v = await UI.choose('소지품이 가득 찼습니다', list.map(function (x, k) {
        var dd = G.ITEM[x.it.id] || {};
        return { label: '버린다: ' + U.esc(R.itemName(x.it)), right: G.ITEM_KIND[dd.kind || x.it.kind] || '', value: k, icon: 'chest', thumb: G.Img.itemSrc(x.it) };
      }).concat([{ label: '두고 간다', right: '다시 오면 가져갈 수 있다', value: 'leave', icon: 'boot' }]),
        { width: 620, text: '「' + r.name + '」' + U.jx(r.name, '을/를') + ' 챙기려면 소지품 하나를 버려야 합니다. (' + (G.ITEM_KIND[r.kind] || '') + ' · 값 ' + U.num(r.price) + '닢)' });
      if (v == null || v === 'leave') {
        (st.left = st.left || []).push(r.id);
        UI.toast(r.name + U.jx(r.name, '을/를') + ' 그 자리에 두었다. 다시 오면 가져갈 수 있다.', 'boot', 4200);
        return false;
      }
      var x = list[v], nm = R.itemName(x.it);
      if (s.player.equip.weapon === x.it.id) s.player.equip.weapon = null;
      if (s.player.equip.armor === x.it.id) s.player.equip.armor = null;
      R.removeItemObject(x.it);
      UI.toast(nm + U.jx(nm, '을/를') + ' 버렸다.', 'chest');
    }
  };
  /** 두고 온 유물이 있는 발견물 가운데 지금 닿은 곳 (how: land/sea/city) */
  D.leftHere = function (how, lon, lat, cityId) {
    var s = S();
    return G.DISCOVERIES.filter(function (d) {
      var st = s.disc[d.id]; if (!st || !st.me || !st.left || !st.left.length) return false;
      if (st.petTown != null) return how === 'city' && st.petTown === cityId;
      if (how === 'city') return d.how === 'city' && d.city === cityId;
      if (d.how === 'city' || d.how === 'trade' || d.lon == null) return false;
      var near = how === 'sea' ? (d.how === 'sea' || d.how === 'special') : d.how === 'land';
      return near && G.Geo.dist(lon, lat, d.lon, d.lat) < (d.r || 0.5) * 1.5;
    });
  };
  /** 두고 온 유물을 가지러 왔다 */
  D.pickupLeft = async function (d) {
    var st = S().disc[d.id], ids = (st.left || []).slice();
    st.left = [];
    await UI.say('「' + d.name + '」에 두고 갔던 것이 그대로 있습니다: ' + ids.map(function (id) { return G.RELIC[id] ? G.RELIC[id].name : id; }).join(', '), G.Scenes.mateSpeaker('first'));
    for (var i = 0; i < ids.length; i++) if (G.RELIC[ids[i]]) await D.takeRelic(d, G.RELIC[ids[i]]);
  };
  /** 스스로 발표: 해도·지도 증거품은 왕실 해도소에 넘기고, 유물은 제독의 것이 된다 (done → 팔거나 써도 된다) */
  D.keepRelics = function (id) {
    var kept = [];
    D.proofItems(id).forEach(function (it) { if (!it.evidence && G.RELIC[it.id]) { it.done = true; kept.push(it); } });
    return kept;
  };
  /** 유물의 값 (세공 솜씨가 좋으면 제값을 더 받아 낸다) */
  D.relicValue = function (it) {
    var r = G.RELIC[it.id]; if (!r) return 0;
    return Math.round(r.price * (1 + (R.skillRead ? R.skillRead('craft') : R.skill('craft')) * 0.08) / 10) * 10;
  };
  /** 서적·지도를 읽는다: 이어지는 발견의 단서를 얻는다 (없으면 가까운 고장의 발견 하나). 처음 한 번만 */
  D.readRelic = async function (it) {
    var s = S(), r = G.RELIC[it.id]; if (!r) return;
    var who = G.Scenes.mateSpeaker(R.skill('hist') ? 'surveyor' : 'first');
    if (it.read) { await UI.say('이미 읽은 것입니다. 적힌 이야기는 수첩에 옮겨 두었습니다.', who); return; }
    var work = G.WORK_KIN && G.WORK_KIN[r.relic] && G.DiscVoice && G.DiscVoice.kin(G.DISC[r.relic]);
    if (work) await UI.say(work.text, { name: work.d.name, portrait: G.Scenes.mateSpec(work.m.id), lang: 3 });
    it.read = true;
    var ids = (r.lead || []).filter(function (id) { return G.DISC[id] && !D.foundByMe(id) && !s.hints[id]; });
    if (!ids.length) {
      var reg = G.DISC[r.relic] ? G.DISC[r.relic].reg : -1;
      var pool = G.DISCOVERIES.filter(function (d) { return d.reg === reg && d.how !== 'trade' && d.how !== 'special' && !D.foundByMe(d.id) && !s.hints[d.id] && D.available(d); });
      if (pool.length) ids = [pool[Math.abs(U.strHash(it.id + (s.player.name || ''))) % pool.length].id];
    }
    var got = ids.filter(function (id) { return D.addHint(id, 'relic:' + r.id); });
    if (!got.length) { await UI.say('「' + r.name + '」' + U.jx(r.name, '을/를') + ' 꼼꼼히 읽었지만, 이미 아는 이야기뿐입니다.', who); return; }
    await UI.say('「' + r.name + '」' + U.jx(r.name, '을/를') + ' 읽어 보니 이런 대목이 있습니다.\n\n' + got.map(function (id) { return G.DISC[id].hint; }).join('\n'), who);
    UI.toast('단서를 얻었다: ' + got.map(function (id) { return '「' + G.DISC[id].name + '」'; }).join(', '), 'scroll', 4200);
  };

  /** 발견을 일정 수 모을 때마다 모국 왕실이 포상한다 */
  var COLLECT = [5, 12, 25, 40, 60, 85, 115, 150, 186];
  D.collectionReward = function (n) {
    var s = S();
    if (COLLECT.indexOf(n) < 0) return;
    var gold = n * 400, fame = n * 6;
    s.player.gold += gold; G.Fame.add('ex', fame);
    var king = G.R.myCrown ? G.R.myCrown() : s.player.nation === 'ES' ? '에스파냐 왕실' : '포르투갈 왕실';
    setTimeout(function () { UI.toast('발견 ' + n + '가지 달성! ' + king + '에서 포상금 금화 ' + U.num(gold) + '닢을 보내왔다. (명성 +' + fame + ')', 'crown', 6500); }, 900);
    G.State.log('발견 ' + n + '가지를 모았다. ' + king + '의 포상 (금화 ' + U.num(gold) + ', 명성 +' + fame + ')');
  };

  /** 늦은 발표: 먼저 찾아 두고도 알리지 않는 사이 경쟁자가 발표했으면, 이제 알려도 명성은 이만큼만 받는다 */
  D.LATE_FAME = 0.5;
  /** 먼저 찾아 두고도 경쟁자보다 늦게 알린 보고의 사례금(금화) 비율 */
  D.LATE_GOLD = (G.BALANCE && G.BALANCE.rivals && G.BALANCE.rivals.lateGold) || 0.5;
  D.isChartSurvey = function (id, state) {
    var s = state || S(), rule = G.BALANCE.knownRouteSurvey, at = rule.publicAt[id];
    if (!at || !s || !s.disc) return false;
    var st = s.disc[id];
    var today = U.dateNum(s.date);
    return !!(st && st.me && ((st.found || today) >= at || (st.rival && today >= at)));
  };
  D.isLate = function (id) {
    var st = S().disc[id], d = G.DISC[id]; if (!st || !st.me) return false;
    if (st.late) return true;
    // 예전 기록: 경쟁자 발표일보다 먼저 찾았고 경쟁자가 발표했으면 늦은 발표로 본다
    return !!(st.rival && d && d.rival && st.found && st.found < d.rival[0] * 10000 + d.rival[1] * 100 + (d.rivalDay || 1));
  };

  /* 발견물끼리(그리고 도시와) 너무 붙어 있으면 조금씩 떼어 놓는다 — 해도·지도의 표식과 탐지가 겹치지 않게.
     뭍의 것은 뭍에, 바다의 것은 바다에 둔다. 처음 자리는 d.lat0·d.lon0에 남긴다.
     지도(G.Geo)가 준비되면 한 번 (main.js Game.ensureGeo). 늘 같은 결과(무작위 없음). */
  D.SPREAD = {
    min: 0.34,     // 뭍·바다 발견물끼리 이만큼(도)은 떨어져 있게
    city: 0.2,     // 도시와도 이만큼
    maxMove: 0.6,  // 처음 자리에서 이보다 멀리 옮기지 않는다
    rounds: 40,    // 되풀이 횟수 (겹친 무리가 풀릴 때까지)
    shoreStep: 0.025, shoreMax: 0.9, shoreMargin: 0.12,
    townMax: 0.25, townSpacing: 0.003
  };
  /** 원래 위치가 잘못된 지형에 놓였을 때만 주변에서 같은 종류의 지형을 찾는다. */
  function shorePoint(lon, lat, land, accepts) {
    var Geo = G.Geo, p = D.SPREAD, scale = Math.max(0.1, Math.cos(lat * Math.PI / 180));
    for (var r = p.shoreStep; r <= p.shoreMax + 1e-9; r += p.shoreStep) {
      for (var i = 0; i < 32; i++) {
        var a = i * Math.PI / 16, x = Geo.wrapLon(lon + r * Math.cos(a) / scale), y = lat + r * Math.sin(a);
        if (Math.abs(y) < 90 && (land ? 1 : -1) * Geo.sdf(x, y) >= p.shoreMargin && (!accepts || accepts(x, y))) return [x, y];
      }
    }
    return null;
  }
  D.spread = function () {
    if (D._spread || !G.Geo || !G.Geo.ready) return D._spread || 0;
    var P = D.SPREAD, Geo = G.Geo, wrap = Geo.wrapLon || function (v) { return v; };
    var L = G.DISCOVERIES.filter(function (d) { return (d.how === 'land' || d.how === 'sea') && Number.isFinite(d.lat) && Number.isFinite(d.lon); });
    var centers = {}, townPoints = [];
    var craters = G.LANDSCAPE_CRATERS || {};
    G.DISCOVERIES.forEach(function (d) {
      if (!Number.isFinite(d.lon) || !Number.isFinite(d.lat) || ['land', 'sea', 'city'].indexOf(d.how) < 0) return;
      d.lat0 = d.lat; d.lon0 = d.lon;
      if (craters[d.id]) { d.lon = craters[d.id].lon; d.lat = craters[d.id].lat; }
      var land = d.how !== 'sea';
      var town = d.how === 'city' && (G.CITY_DATA || [])[d.city], pt;
      function free(x, y) { return !townPoints.some(function (p) { return Geo.dist(x, y, p[0], p[1]) < P.townSpacing; }); }
      if (town && (!Geo.isLand(d.lon, d.lat) || Geo.dist(town.lon, town.lat, d.lon, d.lat) > P.townMax || !free(d.lon, d.lat))) {
        pt = shorePoint(town.lon, town.lat, true, free);
      } else if (Geo.isLand(d.lon, d.lat) !== land) pt = shorePoint(d.lon, d.lat, land);
      if (pt) { d.lon = pt[0]; d.lat = pt[1]; }
      if (town) {
        townPoints.push([d.lon, d.lat]);
      }
      centers[d.id] = [d.lon, d.lat];
    });
    // 유적·자연은 이름난 자리라 덜 움직이고, 보물·동물·사람은 더 움직인다
    function mob(d) { return d.cat === 'ruin' || d.cat === 'nature' || d.cat === 'geo' ? 0.35 : 1; }
    function fits(d, lon, lat) {
      var center = centers[d.id];
      if (Geo.dist(lon, lat, center[0], center[1]) > P.maxMove || lat > 85 || lat < -85) return false;
      return Geo.isLand(lon, lat) === (d.how === 'land');
    }
    function push(d, ang, dist) {   // 막히면 조금씩 옆으로 꺾어 본다
      for (var t = 0; t < 9; t++) {
        var a = ang + (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 0.45;
        var lon = wrap(d.lon + Math.cos(a) * dist), lat = d.lat + Math.sin(a) * dist;
        if (fits(d, lon, lat)) { d.lon = lon; d.lat = lat; return true; }
      }
      return false;
    }
    function angOf(a, b) {
      var dx = wrap(b.lon - a.lon), dy = b.lat - a.lat;
      return dx * dx + dy * dy > 1e-8 ? Math.atan2(dy, dx) : (Math.abs(U.strHash(a.id + '|' + b.id)) % 360) * Math.PI / 180;
    }
    var cities = (G.CITY_DATA || []).filter(function (c) { return c && Number.isFinite(c.lon) && Number.isFinite(c.lat); });
    for (var r = 0; r < P.rounds; r++) {
      var any = false;
      for (var i = 0; i < L.length; i++) {
        var a = L[i];
        for (var j = i + 1; j < L.length; j++) {
          var b = L[j];
          if (Math.abs(a.lat - b.lat) >= P.min) continue;   // 위도만으로 이미 멀면 경도와 거리를 계산할 필요가 없다.
          var dd = Geo.dist(a.lon, a.lat, b.lon, b.lat);
          if (dd >= P.min) continue;
          if (craters[a.id] && craters[b.id]) continue;
          any = true;
          var ang = angOf(a, b), need = P.min - dd + 0.004, ma = mob(a), mb = mob(b);
          if (craters[a.id]) { push(b, ang, need); continue; }
          if (craters[b.id]) { push(a, ang + Math.PI, need); continue; }
          if (!push(b, ang, need * mb / (ma + mb))) push(a, ang + Math.PI, need);
          else push(a, ang + Math.PI, need * ma / (ma + mb));
        }
        if (craters[a.id]) continue;
        for (var k = 0; k < cities.length; k++) {
          var c = cities[k];
          if (Math.abs(a.lat - c.lat) >= P.city) continue;
          var dc = Geo.dist(a.lon, a.lat, c.lon, c.lat);
          if (dc >= P.city) continue;
          any = true; push(a, angOf(c, a), P.city - dc + 0.004);
        }
      }
      if (!any) break;
    }
    D._spread = L.filter(function (d) { return d.lat !== d.lat0 || d.lon !== d.lon0; }).length || -1;
    return D._spread;
  };

  /** rival timeline: called daily */
  D.rivals = function () {
    var s = S(), out = [];
    G.DISCOVERIES.forEach(function (d) {
      if (!d.rival) return;
      var st = s.disc[d.id];
      if (st && (st.rival || st.reported || st.announced)) return;
      if (G.SeaFolk && G.SeaFolk.hiredRival && G.SeaFolk.hiredRival(d.rival[2])) return;   // 옛 저장: 그 사람을 이미 부하로 두었다
      var crop = /^t_(tobacco|maize)$/.test(d.id), coastYear = 1492 + (s.flags.delay_westroute || 0);
      if (crop && U.dateNum(s.date) < coastYear * 10000 + 1012) return;
      var ry = d.rival[0] + (s.flags['delay_' + d.id] || 0), rm = d.rival[1];
      if (crop) ry = Math.max(ry, coastYear);
      var rivalDate = ry * 10000 + rm * 100 + (d.rivalDay || 1);
      var left = (ry * 12 + rm) - (s.date.y * 12 + s.date.m);
      var mine = D.foundByMe(d.id);
      // 경쟁자의 항해 소식 (G8): 「엘카노 함대가 아프리카 남단을 돌았다」처럼 발표가 다가오는 것을 알린다. 지나간 단계는 건너뛰고 가장 최근 것 하나만
      var news = G.RIVAL_NEWS && G.RIVAL_NEWS[d.id], kk = s.contract;
      var watching = mine || D.hasHint(d.id) || (D.chainUnlocked(d) && kk && (kk.disc === d.id || (kk.circ && d.id === 'circum')));
      if (news && left > 0) {
        var stage = -1;
        for (var ni = 0; ni < news.length; ni++) if (left <= news[ni][0]) stage = ni;
        var was = s.flags['rn_' + d.id] == null ? -1 : s.flags['rn_' + d.id];
        if (stage > was) {
          s.flags['rn_' + d.id] = stage;
          // 큰 발견(세력 4 이상)은 누구나 듣고, 그 밖은 단서·계약을 가진 제독만 귀를 기울인다
          if (!(d.pw >= 4 || watching) && G.Journal) G.Journal.add(news[stage][1], 'A');   // 알림은 띄우지 않아도 일지에는 남긴다 (2026-10-23)
          if (d.pw >= 4 || watching) out.push({ icon: 'ship', history: true, historyType: 'rival', text: news[stage][1] + (watching && !mine ? ' — 「' + d.name + '」' + U.jx(d.name, '을/를') + ' 쫓는 제독에게는 반갑지 않은 소식이다.' : mine ? ' — 「' + d.name + '」' + U.jx(d.name, '은/는') + ' 이미 제독이 찾아 두었다. 서둘러 알려야 한다!' : '') });
        }
      } else if (!news && watching && !mine && left > 0 && left <= 4 && d.pw >= 2 && (d.how === 'sea' || d.how === 'land') && !s.flags['rn_' + d.id]) {
        // 따로 적은 소식이 없는 발견: 단서를 쥔 제독에게만 한 번, 경쟁자의 배가 그 바다에서 보였다는 소문
        s.flags['rn_' + d.id] = 1;
        out.push({ icon: 'ship', history: true, historyType: 'rival', text: '소문: ' + d.rival[2] + (d.how === 'land' ? ' 일행이 ' + D.regName(d, true) + ' 땅 깊숙이 들어가는 것을 보았다는 사람이 있다. ' : '의 배가 ' + D.regName(d, true) + ' 쪽 바다에서 보였다고 한다. ') + '「' + d.name + '」' + U.jx(d.name, '을/를') + ' 쫓는 것이 틀림없다.' });
      }
      // 발표 lead달 전: 그 경쟁자가 떠날 채비를 한다는 소문과 함께 단서가 돈다 (제독이 먼저 찾을 수 있게)
      var lead = (G.BALANCE.rivals && G.BALANCE.rivals.lead) || 12;
      if (G.RIVAL_STAYS && G.RIVAL_STAYS[d.rival[2]] && left > 8 && left <= lead && !mine && !s.flags['prep_' + d.id] && (!d.chainStudy || D.available(d))) {
        s.flags['prep_' + d.id] = 1;
        var pc = G.SeaFolk && G.SeaFolk.rivalCity ? G.SeaFolk.rivalCity(d.rival[2]) : null;
        var gotH = D.addHint(d.id, 'rival');
        out.push({ icon: 'hourglass', history: true, historyType: 'rival', text: U.j(d.rival[2], '이/가') + ' 「' + d.name + '」' + U.jx(d.name, '을/를') + ' 찾아 떠날 채비를 한다고 한다.' + (pc ? ' 지금은 ' + pc.name + '에 머물고 있다.' : '') + ' ' + G.Disc.hintText(d) + (gotH ? ' 이 이야기는 단서로 적어 두었다.' : '') + ' ' + U.howLong(left * 30) + ' 뒤면 그의 발표가 나올 거라는 말이 돈다.' });
      }
      if (left > 0 && left <= 8 && D.hasHint(d.id) && !mine && !s.flags['warn_' + d.id]) {
        s.flags['warn_' + d.id] = 1;
        out.push({ icon: 'hourglass', history: true, historyType: 'rival', text: U.j(d.rival[2], '이/가') + ' 「' + d.name + '」' + U.jx(d.name, '을/를') + ' 찾아 곧 떠난다고 한다. 그가 먼저 발표하면 첫 발표의 공은 그에게 돌아간다. 제독도 뒤에 다시 조사해 발견을 보고할 수 있다. 남은 때는 ' + U.howLong(left * 30) + '이다.' });
      }
      // 찾아 두고 아직 알리지 않았다: 경쟁자가 발표하기 전에 알리라고 일러 준다
      if (left > 0 && left <= 8 && mine && !s.flags['warnf_' + d.id]) {
        s.flags['warnf_' + d.id] = 1;
        var reportTo = D.requiresReportContract(d) ? '계약한 후원자에게 보고' : '후원자에게 알리거나 항구에서 발표';
        out.push({ icon: 'hourglass', history: true, historyType: 'rival', text: U.j(d.rival[2], '이/가') + ' 「' + d.name + '」의 발견을 곧 발표한다고 한다. 제독이 먼저 찾아 두었지만, 그보다 먼저 ' + reportTo + '하지 않으면 공도 사례도 반쪽이 된다. 남은 때는 ' + U.howLong(left * 30) + '이다.' });
      }
      if (U.dateNum(s.date) >= rivalDate) {
        st = s.disc[d.id] || (s.disc[d.id] = {});
        st.rival = d.rival[2];
        if (st.me) st.late = true;               // 먼저 찾았지만 알리지 않았다 → 늦은 발표
        else {                                   // 발표 기록이 후발 탐험가의 재조사 단서가 된다. 이미 맺은 계약도 유지한다.
          var kc = s.contract && s.contract.disc === d.id && !s.contract.circ ? s.contract : null;
          D.addHint(d.id, 'rival-report:' + d.id);
          if (kc) out.push({ icon: 'seal', text: '「' + d.name + '」' + U.jx(d.name, '은/는') + ' ' + d.rival[2] + '의 발표로 세상에 알려졌지만, 후원자와 맺은 계약은 그대로다. 기한 안에 찾아 보고하면 사례금을 받는다 (명성은 뒤늦은 몫).' });
        }
        if (!st.found) st.found = U.dateNum(s.date);
        var at = G.SeaFolk && G.SeaFolk.rivalCity ? G.SeaFolk.rivalCity(d.rival[2]) : null, wh = at ? at.name + '에서 ' : '';   // 머무는 도시가 있는 경쟁자는 그곳에서 발표
        var nn = G.Names ? G.Names.onRival(d) : null, oldName = G.Names && G.DISC[d.id].aka ? G.DISC[d.id].aka : d.name;
        if (d.id === 'capegood') wh = st.me ? '' : '리스본에 돌아와 ';
        var announcement = d.rival[2] + U.jx(d.rival[2], '이/가') + ' ' + wh + '「' + oldName + '」의 발견을 발표했다. ';
        var followUp = st.me ? '제독이 먼저 찾아 두고도 알리지 않았다. 이제 보고하면 명성과 사례금을 절반만 받는다.' :
          d.chainStudy && !D.available(d) ? '제독은 앞선 발견에서 실마리를 얻고 현장 단서를 확인해야 재조사할 수 있다.' :
          '발표 기록을 따라 직접 탐험하고 보고할 수 있다. 단서를 수첩에 남겼다.';
        out.push({ icon: 'laurel', rivalAnnouncement: true, historyType: 'rival', text: announcement + followUp + (nn ? ' ' + nn : '') });
        G.State.log(announcement + followUp);
      }
    });
    return out;
  };

  D.requiresReportContract = function (d) { return d.cat === 'geo' && !G.INTERESTS.myth.has(d); };
  function pendingReport(d) {
    var st = S().disc[d.id];
    return !!(st && st.me && !st.reported && !st.announced);
  }
  D.canAnnounce = function (d) { return !!d && !D.requiresReportContract(d) && pendingReport(d); };
  D.unreported = function () { return G.DISCOVERIES.filter(pendingReport); };
  D.freeReports = function () { return G.DISCOVERIES.filter(D.canAnnounce); };

  /** 계약 없이 항구에서 발표하면 명성을 얻는다. */
  D.announce = function (id, mul) {
    var s = S(), d = G.DISC[id], st = s.disc[id];
    if (!D.canAnnounce(d)) return 0;
    st.announced = true;
    var fame = D.isLate(id) ? Math.round(D.fameFor(d) * 0.9 * D.LATE_FAME) : Math.round(D.fameFor(d) * (st.rival ? 0.35 : 0.9));
    // 증거(해도·지도, 유물)를 내보이면 제값, 없으면 덜 믿는다. 해도·지도는 왕실 해도소에 넘기고, 유물은 제독이 갖는다
    var proof = D.hasProof(id);
    if (d.evidence && G.Sponsor && G.Sponsor.takeEvidence) G.Sponsor.takeEvidence(id);
    var kept = D.keepRelics(id);
    if (D.needsProof(d) && !proof) fame = Math.round(fame * 0.8);
    if (mul > 0 && mul !== 1) fame = Math.round(fame * mul);       // 부하들이 값어치를 띄웠다 (js/systems/pitch.js)
    D.lastAnnounce = { kept: kept, noProof: D.needsProof(d) && !proof };
    if (D.isChartSurvey(id)) fame = Math.round(fame * G.BALANCE.knownRouteSurvey.fameK);
    G.Fame.add('ex', fame);
    if (G.VoyagePlans) G.VoyagePlans.first(d);
    G.State.log('「' + d.name + '」의 ' + (D.isChartSurvey(id) ? '항로 재조사 결과를' : '발견을') + ' 발표했다. (명성 +' + fame + (D.isLate(id) ? ', 늦은 발표라 절반' : '') + (kept.length ? ', 유물 ' + kept.map(function (it) { return R.itemName(it); }).join('·') + U.jx(R.itemName(kept[kept.length - 1]), '은/는') + ' 제독의 것' : '') + ')');
    return fame;
  };

  // ---------------------------------------------------------------- checks while moving
  /** at sea: check sea discoveries near position */
  /* 하루 한 개: 한자리(1.5° 안)에서 하루에 발견물이 둘 이상 나오지 않는다. 여럿이 한꺼번에 닿으면 가장 가까운 하나만,
     나머지는 이튿날부터 (그 자리에 머물거나 지나가면) 하나씩. 자리를 크게 옮기면 그날 또 찾을 수 있다. */
  D.DAY_SPOT = 1.5;
  function dayCapped(lon, lat) {
    var t = S().discDay; if (!t) return false;
    return t.k === U.dayIndex(S().date) && G.Geo.dist(lon, lat, t.lon, t.lat) < D.DAY_SPOT;
  }
  function oneToday(hits, lon, lat) {
    if (!hits.length) return hits;
    var prev = S().discDay;
    // 한 섬에서 바로 이어지는 발견은 자료에 sameDayAfter를 적은 경우에만 같은 날 한 번 더 찾는다.
    // 라파누이의 모아이를 살핀 뒤 그 자리에서 롱고롱고 목판을 찾는 흐름이 이에 해당한다.
    if (dayCapped(lon, lat)) {
      hits = hits.filter(function (d) { return d.sameDayAfter && D.foundByMe(d.sameDayAfter) && (!prev.id || prev.id === d.sameDayAfter); });
      if (!hits.length) return [];
    }
    var best = hits.slice().sort(function (a, b) {
      var da = a.lon == null ? 99 : G.Geo.dist(lon, lat, a.lon, a.lat), db = b.lon == null ? 99 : G.Geo.dist(lon, lat, b.lon, b.lat);
      return da - db;
    })[0];
    S().discDay = { k: U.dayIndex(S().date), lon: lon, lat: lat, id: best.id };
    return [best];
  }
  D.dayCapped = dayCapped;
  D.checkSea = function (lon, lat, opt) {
    var s = S(), hits = [], findK = D.findK(), search = !!(opt && opt.search);
    var maxFind = D.maxClueK('find') * findK;
    G.DISCOVERIES.forEach(function (d) {
      if (Math.abs(d.lat-lat) >= d.r * maxFind) return;
      if ((d.how !== 'sea' && !(d.how === 'special' && G.AnimalTracking && G.AnimalTracking.is(d))) || D.foundByMe(d.id) || !D.needMet(d) || !D.opened(d)) return;   // 동물은 물결 흔적 끝에서도 발견한다.
      if (d.chainStudy && !search) return;   // 기록에서 확인한 바위섬은 배를 멈추고 탐색한다.
      if (G.SeaMonsters && G.SeaMonsters.is(d.id)) return;  // 괴물은 저장된 실제 출몰 자리에서 마주쳐 발견한다.
      if (G.TombDuel && G.TombDuel.blocked(d)) return;          // 무덤지기에게 밀려났다 — 날이 지나야 다시
      if (G.Monsters && G.Monsters.blocked(d)) return;          // 괴물에게 밀려났다 — 날이 지나야 다시
      var dist = G.Geo.dist(lon, lat, d.lon, d.lat), r = d.r * D.clueK(d.id, 'find') * findK;
      if (G.AnimalTracking) r = G.AnimalTracking.radius(d, r);
      if (dist >= r) return;   // 단서가 겹칠수록 넓게, 여파로 수치가 바닥나면 좁게
      if (!D.built(d)) { if (G.Mirage) G.Mirage.see(d); return; }   // 아직 세워지지 않았다 — 1600년부터는 신기루로 보인다
      if (!D.noClueRoll(d, 'sea', dist, r, search)) return;     // 단서가 없으면 그날 못 보고 지나칠 수 있다
      hits.push(d);
    });
    // special geography conditions
    function sp(id) { var d = G.DISC[id]; if (!D.foundByMe(id) && D.hasFieldClue(d) && D.needMet(d) && (findK >= 1 || U.chance(findK))) hits.push(d); }
    if (lat < -34.2 && lon > 16 && lon < 30) sp('capegood');
    var joseon = G.JoseonRoutes && G.JoseonRoutes.home(s) != null;
    if (lon > -86 && lon < -60 && lat > 10 && lat < 27 && (s.flags.fromEurope || joseon)) sp('westroute');
    if (lon > 72 && lon < 78 && lat > 8 && lat < 20 && (s.flags.viaCape || joseon)) sp('indiaroute');
    if (lat < -62) { sp('antarctic'); if (lon > -75 && lon < -45) sp('antpeople'); }
    if (!G.AnimalTracking && lat < -40 && lon > -20 && lon < 110 && U.chance(0.02)) sp('albatross');
    if (!G.AnimalTracking && G.Geo.dist(lon, lat, 43.3, -11.7) < 1.5 && U.chance(0.05)) sp('coelacanth');
    var winter = s.date.m >= 10 || s.date.m <= 3;
    if (lat > 62 && winter && U.chance(0.03)) sp('aurora');
    var mu = G.DISC.mu, mp = D.position(mu);
    if (mp && G.Geo.dist(lon, lat, mp.lon, mp.lat) < mu.r && D.hasHint('mu')) sp('mu');
    return oneToday(hits.filter(function (x, i) { return x && hits.indexOf(x) === i; }), lon, lat);
  };
  /** on land expedition */
  D.checkLand = function (lon, lat, opt) {
    var hits = [], near = null, nearD = 99, findK = D.findK(), search = !!(opt && opt.search);
    var hist=1+R.skill('hist')*.25, sci=1+R.skill('sci')*.2, maxFind=D.maxClueK('find')*findK;
    G.DISCOVERIES.forEach(function (d) {
      if (d.how !== 'land') return;
      var moving=G.AnimalTracking && G.AnimalTracking.is(d);
      var base=d.r*hist*(d.cat==='creature'||d.cat==='nature'?sci:1);
      // 멀리 있어도 가장 가까운 후보는 돌려준다. 발자국이 움직인 동물은 실제 좌표로 비교한다.
      if (!moving && Math.abs(d.lat-lat)>=Math.max(nearD,base*maxFind)) return;
      if (D.foundByMe(d.id) || !D.needMet(d) || !D.opened(d)) return;   // 아직 드러나지 않은 수수께끼(openY 전)는 없다
      if (G.TombDuel && G.TombDuel.blocked(d)) return;          // 무덤지기에게 밀려났다 — 날이 지나야 다시
      if (G.Monsters && G.Monsters.blocked(d)) return;          // 괴물에게 밀려났다 — 날이 지나야 다시
      var animalPos = moving ? G.AnimalTracking.position(d) : d;
      var dist = G.Geo.dist(lon, lat, animalPos.lon, animalPos.lat);
      if (dist>=nearD && dist>=base*maxFind) return;
      var r = base * D.clueK(d.id, 'find') * findK;
      if (G.AnimalTracking) r = G.AnimalTracking.radius(d, r);
      if (!D.built(d)) { if (dist < r && G.Mirage) G.Mirage.see(d); return; }   // 신기루
      if (dist < r && D.noClueRoll(d, 'land', dist, r, search)) hits.push(d);   // 단서가 없으면 그날 못 찾고 지나칠 수 있다
      else if (dist < nearD) { nearD = dist; near = d; }
    });
    if (near && G.Reel && nearD < Math.max(1.2, near.r * 4)) G.Reel.prefetch(near);   // 가까워지면 발견 장면 판을 미리 받아 둔다
    return { hits: oneToday(hits, lon, lat), near: near, nearDist: nearD };
  };
  /** 그 작품을 남긴 사람을 지금 만날 수 있는가 (살아서 활약하는 해이고, 떠나지 않았다) */
  D.artistAround = function (d) {
    var m = d && d.by && G.MATE && G.MATE[d.by], s = S(); if (!m) return false;
    var y = s.date.y; return y >= m.y[0] && y <= m.y[1] && !s.flags['gone_' + m.id];
  };
  D.artistWorking = function (d) { return D.artistAround(d) && S().date.y >= (d.byFrom || 0); };
  /** 그 사람을 만났을 때 찾는 작품들 — 작업을 시작한 해부터 */
  D.checkPerson = function (mateId) {
    return G.DISCOVERIES.filter(function (d) { return d.by === mateId && !D.foundByMe(d.id) && D.artistWorking(d) && D.hasFieldClue(d); });
  };
  /** 도시 안 건물 발견물은 해당 시설에 들어가거나 거리의 볼거리를 살펴봐야 찾는다. */
  D.isBuilding = function (d) { return d && d.how === 'city' && d.cat === 'ruin'; };
  D.cityBuildings = function (cityId, buildings) {
    if (!discoveryCityExists(cityId)) return [];
    buildings = buildings || G.Scenes.city.buildings(G.CITY_DATA[cityId]);
    return G.DISCOVERIES.filter(function (d) { return D.isBuilding(d) && d.city === cityId && !D.foundByMe(d.id) && D.inTown(d, buildings); });
  };
  D.checkCity = function (cityId, kind) {
    if (!discoveryCityExists(cityId)) return [];
    return G.DISCOVERIES.filter(function (d) {
      if (!(G.Animals ? G.Animals.townAt(d, cityId) : d.how === 'city' && d.city === cityId) || D.foundByMe(d.id) || !D.needMet(d) || !D.opened(d)) return false;
      if (D.isBuilding(d)) return false;                        // 건물은 눌러서 (D.cityBuildings)
      if (kind && d.cityInside && d.cityInside.indexOf(kind) < 0) return false;
      if (d.by && D.artistAround(d)) return false;              // 작가가 살아 있으면 그 사람을 만나서 (D.checkPerson)
      if ((d.needHint || d.how !== 'city') && !S().hints[d.id]) return false;        // 동물: 이야기를 듣고 나서야 거리에서 알아본다
      if (!D.built(d)) { if (G.Mirage && D.mirageRoll(cityId)) G.Mirage.see(d); return false; }   // 신기루 — 입항할 때 cityChance 확률로
      return D.hasFieldClue(d);
    });
  };
  /** 이 도시에서 찾을 수 있는 발견물의 장면 판을 미리 받는다 (입항하기 전에 — 도시에 들어서는 동안 받아진다) */
  D.prefetchCity = function (cityId) {
    if (!G.Reel || !discoveryCityExists(cityId)) return;
    G.DISCOVERIES.forEach(function (d) { if ((G.Animals ? G.Animals.townAt(d, cityId) : d.how === 'city' && d.city === cityId) && !D.foundByMe(d.id) && D.built(d)) G.Reel.prefetch(d); });
  };
  D.checkTrade = function (goodId, city) {
    return G.DISCOVERIES.filter(function (d) { return d.how === 'trade' && d.good === goodId && d.regions.indexOf(city.region) >= 0 && !D.foundByMe(d.id) && D.hasFieldClue(d); });
  };

  // ---------------------------------------------------------------- circumnavigation tracking
  D.trackCirc = function (dLon) {
    var s = S();
    if (!s.circ) return null;
    s.circ.cum += dLon;
    if (Math.abs(s.circ.cum) >= 360 && !s.circ.done) { s.circ.done = true; return 'done'; }
    return null;
  };
})(window.G = window.G || {});
