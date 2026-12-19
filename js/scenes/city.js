/* City scene: town view, building framework, arrival processing, prologue. */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, A = G.Art, R = G.R;
  var C = { B: {} };
  G.Scenes.city = C;
  var viewCache = {}, viewKeys = [], intCache = {}, intKeys = [];
  var cur = null, token = 0, busy = false;

  function S() { return G.Game.state; }
  C.city = function () { return G.CITY_DATA[S().loc.city]; };
  C.isBusy = function () { return busy; };

  function cachePut(cache, keys, k, v, lim) {
    cache[k] = v; keys.push(k);
    while (keys.length > lim) { delete cache[keys.shift()]; }
    return v;
  }
  var NATION_COLOR = { '포르투갈': '#1d3f7a', '카스티야': '#8a1e1e', '아라곤': '#c9a030', '잉글랜드': '#b01e28', '프랑스': '#1e3a8a', '베네치아': '#8a1e2a', '제노바': '#c8c8c8', '오스만 제국': '#a01818', '맘루크 왕조': '#c9a030', '명': '#b8281e', '한자 동맹': '#8a1e1e', '신성로마제국': '#d4a82a' };
  C.nationColor = function (n) { return NATION_COLOR[n] || (G.Dominion && G.Dominion.color(n)) || A.rgba(A.jitter('#6a4a2a', U.makeRng(U.strHash(n || 'x')), 90)); };
  var light = G.TownLight, clock, streetRunning = false, doors = null, lastHour;
  C.timeOfDay = function () { return light ? light.sample(S()).phase : 'day'; };
  // 거리에서만 켜는 시계. 건물 안에서는 마친 업무가 시간을 보낸다.
  C.clockControl = function () {
    var box = U.el('div', 'city-clock'), time = U.el('time'), button = U.el('button', 'clock-toggle', G.icon('clock'));
    button.type = 'button';
    button.setAttribute('aria-label', '거리 시간 자동 진행');
    button.onclick = function (e) {
      e.stopPropagation();
      if (cur || busy || UI.busy() || G.Game.timeStopped()) return;
      streetRunning = !streetRunning;
      showClockState();
    };
    box.appendChild(time);
    box.appendChild(button);
    clock = { time: time, button: button };
    showClockState();
    showHour();
    return box;
  };
  function showClockState() {
    if (!clock) return;
    var button = clock.button;
    button.disabled = !!cur;
    button.setAttribute('aria-pressed', String(streetRunning));
    button.title = cur ? '건물 안에서는 일을 마치면 시간이 흐릅니다.' :
      streetRunning ? '거리 시간 멈추기' : '거리 시간 흐르게 하기 · 날짜와 피로는 그대로입니다.';
  }
  function showHour() {
    if (!clock) return;
    var m = G.CityWork.minute();
    if (clock.minute === m && clock.day === S().day) return;
    var newDay = clock.day !== S().day;
    clock.day = S().day;
    clock.minute = m;
    clock.time.textContent = G.CityWork.clock();
    if (doors && (newDay || lastHour !== Math.floor(m / 60))) showDoors();
  }
  function showDoors() {
    lastHour = Math.floor(G.CityWork.minute() / 60);
    doors.forEach(function (d) {
      var status = G.CityWork.business(d.dataset.building);
      d.classList.toggle('closed', !status.open);
      var sign = d.querySelector('.market-sign');
      if (status.night && !sign) d.querySelector('span').appendChild(U.el('i', 'market-sign', '야시장'));
      if (!status.night && sign) sign.remove();
      d.setAttribute('aria-description', (status.open ? '' : '문 닫음 · ') + status.hours);
    });
    if (G.Town.active()) G.Town.redraw();
  }
  C.viewKeys = function (c, time) { return G.Img.chain.city(c, time || C.timeOfDay()); };
  C.view = function (c, street) {
    // 거리의 해·달은 원경과 따로 그린다. 그림판에는 같은 지형만 한 번 그려 둔다.
    var t = street ? 'day' : C.timeOfDay(), owner = R.cityOwner(c), k = c.id + ':' + (street ? 'street' : t) + ':' + owner + ':' + (c.bgKey || '');
    if (viewCache[k]) return viewCache[k];
    var winter = (c.lat > 45 && (S().date.m >= 12 || S().date.m <= 2));
    var cv = G.Img.make(C.viewKeys(c, t), 1600, 900, function () { return A.cityScene(c, { time: t, street: street, flag: C.nationColor(owner), snow: winter && c.lat > 55 }); }, { post: timeTint(t) });
    return cachePut(viewCache, viewKeys, k, cv, 4);
  };
  /** a generic picture used at golden hour / dusk gets a light warm tint (time-specific files are left as they are) */
  function timeTint(t) {
    return function (ctx, w, h, key) {
      if (t === 'day' || /_(golden|dusk|night)$/.test(key)) return;
      if (t === 'night') { light.tintView(ctx); return; }
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = t === 'dusk' ? 'rgba(255,110,60,.45)' : 'rgba(255,170,80,.35)';
      ctx.fillRect(0, 0, w, h);
      if (t === 'dusk') { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(40,20,40,.18)'; ctx.fillRect(0, 0, w, h); }
    };
  }
  C.interiorKeys = function (kind, c, variant, site) {
    var keys = G.Img.chain.interior(kind, c, variant);
    // 위병이 막아선 성문 뒤에 발견물로 등록된 궁전의 실내가 나오지 않게 한다.
    if (kind === 'gate' && landmarks[site] && landmarks[site].kind === 'palace') return keys;
    return site ? ['interiors/landmarks/' + site].concat(keys) : keys;
  };
  /** 건물 안 그림과 그 건물에 나오는 사람의 그림 (C.visit 가 들어가기 전에 기다리는 목록과 같다) */
  function buildingChains(kind, arg, site) {
    var B = C.B[kind], c = C.city();
    if (!B || !c || !G.Img.count()) return [];
    var ikind = (typeof B.paint === 'function' ? B.paint(c, arg) : B.paint) || kind, ivar = B.variant ? B.variant(c, arg) : '';
    var homeTier = ikind === 'home' && G.HomeBuilding ? G.HomeBuilding.tier() : 0;
    var drawingKind = ikind === 'home' && G.HomeBuilding ? G.HomeBuilding.roomKind(homeTier) : ikind;
    var pre = [C.interiorKeys(drawingKind, c, drawingKind === ikind ? ivar : '', site)];
    if (B.preload) { var ex = B.preload(c, arg); if (ex) pre = pre.concat(ex); }
    return pre;
  }
  /** 곧 들어갈 건물의 그림을 미리 받는다. now: 바로 받기 시작(건물을 골랐다), 아니면 미리 받기 줄 맨 앞에(거리에서 건물 앞에 섰다).
      그림 크기·화질은 그대로, 받는 순서만 당긴다 (2026-12-11) */
  C.warm = function (kind, arg, site, now) {
    try {
      var pre = buildingChains(kind, arg, site);
      if (!pre.length) return;
      if (now) G.Img.preload(pre, 0, true);
      else G.Img.prefetchKeys(pre.map(function (ch) { return G.Img.pick(ch); }).filter(Boolean), true);
    } catch (e) { /* 미리 받기는 덤 — 실패해도 들어갈 때 다시 받는다 */ }
  };
  C.interior = function (kind, c, variant, site) {
    var homeTier = kind === 'home' && G.HomeBuilding ? G.HomeBuilding.tier() : 0;
    var drawingKind = kind === 'home' && G.HomeBuilding ? G.HomeBuilding.roomKind(homeTier) : kind;
    var drawingVariant = drawingKind === kind ? variant : '';
    var keys = C.interiorKeys(drawingKind, c, drawingVariant, site);
    var sun = light && light.sample(S());
    var k = kind + ':' + c.id + ':' + (variant || '') + ':' + homeTier + ':' + (G.Img.pick(keys) || '') + ':' + (sun ? sun.key : '');
    if (intCache[k]) return intCache[k];
    var cv = G.Img.make(keys, 1600, 900, function () {
      var room = A.interior(drawingKind, c, drawingVariant);
      if (sun) light.room(room.getContext('2d'), sun);
      return room;
    }, { post: function (ctx, w, h, key) { if (sun) light.room(ctx, sun, key); } });
    if (kind === 'home' && G.HomeBuilding) cv = G.HomeBuilding.interior(cv, c, homeTier);
    return cachePut(intCache, intKeys, k, cv, 6);
  };
  C.refreshLight = function () {
    if (cur && cur.room && G.Game.scene === C) G.Game.setScene(C.interior.apply(null, cur.room));
    showHour();
  };
  C.morning = function () {
    S().cityHour = G.FX.townLight.wake;
    C.refreshLight();
  };
  /** preload the town's override pictures (view waits briefly, portraits load in the background) */
  C.preloadImages = function (c) {
    if (!G.Img.count()) return Promise.resolve();
    // 마을 사람 얼굴·건물 안 그림은 거리를 다 띄운 뒤 차례로 미리 받는다 (C.enter → G.Img.prefetchCity) — 거리 그림과 받는 길을 다투지 않게
    return G.Img.preload([C.viewKeys(c)], 1500);
  };

  // ---------------------------------------------------------------- speakers
  var RELNAME = { C: '가톨릭', O: '정교회', I: '이슬람교', H: '힌두교', B: '불교', K: '유교', J: '신도·불교', N: '토착 신앙' };
  C.relName = function (c) { return RELNAME[c.rel] || '—'; };
  C.langLv = function (c) { return R.cityLang(c || C.city()).lv; };   // 포르투갈어가 통하는 항구면 그쪽도 (R.cityLang)
  C.langLi = function (c) { return R.cityLang(c || C.city()).li; };
  function playerSpeaker() { var p = S().player; return { name: p.name, rigId: 'player', portrait: p.portrait, half: G.Img.chain.heroHalf() }; }
  /** a townsperson speaker for this city */
  C.npc = function (id, title) {
    var c = C.city();
    var local=G.FaithVenues.speaker(id,c,G.FaithVenues.currentArg(c));
    var who = { name: local ? local.title : title, rigId: 'npc:' + c.id + ':' + (local ? local.id : id), portrait: A.townSpec(id, c), half: G.Img.chain.npcHalf(id, c),
      layout: 'duo', side: 'right', partner: playerSpeaker(), emotion: 'neutral', lang: C.langLv(c), li: C.langLi(c) };
    if (G.Residents) G.Residents.identify(who, id, c, local);
    return who;
  };
  C.say = function (who, text) { return UI.say(text, who); };
  /** 건물에 들어설 때의 인사: 작위가 있으면 유럽·이슬람 도시에서는 공손하게 (G.Court.hail), 아니면 lines에서 하나 */
  C.hail = function (c, kind, lines) {
    var text = G.Court ? G.Court.hail(c, kind, lines) : U.pick(lines);
    var jobLine = G.Career && G.Career.hail(kind);
    return text + (jobLine ? '\f' + jobLine : '');
  };
  C.ask = function (who, text, choices, opts) {
    opts = opts || {};
    var o = { name: who && who.name, portrait: who && who.portrait, lang: opts.plain ? 3 : who && who.lang, li: opts.plain ? null : who && who.li, minLv: who && who.minLv, cancel: opts.cancel };
    // 마주 보는 대화(후원자·항해사)는 그 구도를 이어 간다 — 고르는 동안은 제독 쪽이 앞에
    if (who && who.layout === 'duo') ['layout', 'side', 'partner', 'half', 'emotion', 'rigId', 'portraitChain', 'rigAnchors'].forEach(function (k) { if (who[k] != null) o[k] = who[k]; });
    if (o.layout === 'duo') o.choiceSide = who.choiceSide || 'left';
    return UI.ask(text, choices, o);
  };
  C.me = function (text) { var p = S().player; return UI.say(text, { name: p.name, portrait: p.portrait }); };
  C.mate = function (text, role) { return UI.say(text, G.Scenes.mateSpeaker(role || 'first')); };
  C.mateAsk = function (text, choices, role) { var sp = G.Scenes.mateSpeaker(role || 'first'); return UI.ask(text, choices, sp); };

  // ---------------------------------------------------------------- buildings
  // 도시 발견물과 실제 출입구를 한 자리로 쓴다. 궁궐 이름이 지정돼 있으면 그 전각의 주인만 연결한다.
  var landmarks = {
    skydoor: { kind: 'skydoor', extraIcon: 'book' },
    alhambra: { kind: 'palace' },
    forbidden: { kind: 'palace' },
    topkapi: { kind: 'palace' },
    kremlin: { kind: 'palace' },
    louvre: { kind: 'palace' },
    edinburgh: { kind: 'palace' },
    zimbabwe: { kind: 'palace' },
    redfort: { kind: 'palace' },
    potala: { kind: 'palace', places: ['포탈라 백궁', '포탈라궁 백궁·홍궁'] },
    gyeongbokgung: { kind: 'palace', places: ['경복궁'] },
    ds_716: { kind: 'palace', places: ['창덕궁'] },
    ds_331: { kind: 'library', places: ['첨성대'] },
    whitetower: { kind: 'tower', places: ['런던 탑'] },
    greatlib: { kind: 'library' },
    wisdom: { kind: 'library', name: '바그다드 지혜의 집' },
    ds_720: { kind: 'mansion', extraIcon: 'mansion', name: '졸정원 저택' },
    ds_700: { kind: 'gate', name: '홀슈텐 성문' }
  };
  var landmarkRoles = { palace: '왕궁', library: '도서관', mansion: '저택', gate: '성문', tower: '런던 탑', skydoor: '서재', einstein: '서재' };
  C.B.skydoor = {
    title: '순백의 서재', paint: 'library', exitLabel: '문을 열고 거리로 나간다',
    menu: function (c) {
      return [{ label: '서재를 둘러본다', icon: 'book', onClick: function () {
        var win = UI.window({ title: '순백의 서재', icon: 'book', clickAny: true, parch: false,
          width: Math.round(576 * G.FX.reveal.scale), html: '<div class="disc-card"></div>',
          buttons: [{ label: '돌아간다', value: 1 }] });
        win.el.classList.add('story-cut-win');
        var art = G.Img.make(C.interiorKeys('library', c, '', 'skydoor'), 1152, 512,
          function () { return A.interior('library', c, ''); });
        art.className = 'disc-build-gif';
        art.setAttribute('aria-label', '흰 책장 앞 탁자에 라임을 얹은 파란 칵테일 한 잔이 놓여 있다.');
        win.content.firstElementChild.appendChild(art);
        return win.result;
      } }];
    }
  };
  function bindLandmarks(c, buildings) {
    Object.keys(landmarks).forEach(function (id) {
      var d = G.DISC[id], place = landmarks[id], D = G.Disc;
      if (!D.isBuilding(d) || d.city !== c.id || d.noStreet || !D.built(d) || D.mirageNow(d)) return;
      var b;
      if (place.extraIcon) {
        // 발견물만을 위해 따로 놓는 문은 단서를 얻거나 이미 다녀온 뒤에 연다.
        if (!D.inTown(d, buildings)) return;
        b = { kind: place.kind, icon: place.extraIcon };
        buildings.push(b);
      } else {
        b = buildings.find(function (row) {
          return row.kind === place.kind && !row.site && (!place.places || place.places.includes(row.name));
        });
      }
      if (!b) return;
      b.site = id;
      b.discovery = id;
      b.name = place.name || (place.places ? b.name : d.name);
    });
    return buildings;
  }
  C.buildings = function (c) {
    if (c.outpost) return [{ kind: 'harbor', name: '항구', icon: 'anchor' }, { kind: 'gate', name: '성문', icon: 'gate' }];   // 사람이 살지 않는 섬(독도): 배를 대는 곳과 섬 위로 오르는 성문(육로 탐험)만 (성문 2026-10-31 사용자 요청)
    if (c.colony != null && G.Colony) return G.Colony.buildings(c);   // 제독이 세운 개척 도시: 단계마다 건물이 는다
    var f = R.facilities(c), out = [], s = S();
    if (f.harbor) out.push({ kind: 'harbor', name: '항구', icon: 'anchor' });
    out.push({ kind: 'trade', name: '교역소', icon: 'scales' });
    if (f.shipyard) out.push({ kind: 'shipyard', name: '조선소', icon: 'hammer' });
    out.push({ kind: 'tavern', name: G.FaithVenues.name('tavern',c,null,'술집'), icon: 'mug' });
    if (!G.CUISINE || !G.CUISINE.hasRestaurant || G.CUISINE.hasRestaurant(c)) out.push({ kind: 'restaurant', name: '식당', icon: 'bread' });   // 식당은 중도시 이상·이름난 음식이 있는 도시에만 (js/data/cuisine_place.js)
    out.push({ kind: 'inn', name: '여관', icon: 'bed' });
    if (f.market) out.push({ kind: 'market', name: '시장', icon: 'sack' });
    if (f.church) {
      var places=G.FaithVenues.list(c);
      if(!places.length || places.every(function(p){return p.role==='rabbi';}))out.push({kind:'church',arg:'localchurch',name:R.churchName(c,'localchurch'),icon:c.rel==='I'?'mosque':c.rel==='C'||c.rel==='O'?'church':'temple'});
      places.forEach(function(p){out.push({kind:'church',arg:p.id,name:p.name,icon:G.FaithVenues.icon(p),discovery:p.discovery});});
    }
    if (f.library) out.push({ kind: 'library', name: R.libraryName(c), icon: 'book' });
    if (f.palace) {
      // 이름 있는 왕궁은 지금 주인이 있는 곳마다 따로 (한양: 국왕의 경복궁, 세자의 창덕궁)
      var pals = R.namedPalaces(c) ? G.SPONSORS.filter(function (x) { return x.city === c.id && x.bld === 'palace' && G.Sponsor && G.Sponsor.open(x); }) : [];   // open: 자리가 비었어도 계약 중이면 (G.Sponsor.caretaker)
      if (pals.length) pals.forEach(function (x) { out.push({ kind: 'palace', arg: x.id, name: R.palaceName(c, x), icon: 'crown' }); });
      else if ((!G.Governors || !G.Governors.onlyHistoricalPalace(c)) && (!G.RegionalPalaces || !G.RegionalPalaces.site(c))) out.push({ kind: 'palace', name: R.palaceName(c), icon: 'crown' });
    }
    f.mansion.forEach(function (sid) {
      var sp = G.SPONSOR[sid]; if (!G.Sponsor || !G.Sponsor.open(sp)) return;   // 자리가 비었어도 계약 중이면 집사가 맞는다 (2026-10-25)
      out.push({ kind: 'mansion', arg: sid, name: C.mansionName(sp), icon: 'mansion' });
    });
    if (f.guild) out.push({ kind: 'guild', name: G.FaithVenues.name('guild',c,null,'조합'), icon: 'seal' });
    if (G.Company) G.Company.buildings(c).forEach(function (x) { out.push(x); });   // 특허 회사: 본부·상관·거래소 (js/systems/company.js)
    if (G.Tudor && G.Tudor.buildings) G.Tudor.buildings(c).forEach(function (x) { out.push(x); });   // 런던 탑 (메리 1세 시절 — js/systems/tudor.js)
    if (G.Court && G.Court.buildingsAt) G.Court.buildingsAt(c.id).forEach(function (x) {
      var info = x.kind === 'museum' ? ['왕립 박물관', 'bust'] : x.kind === 'gallery' ? ['왕립 미술관', 'palette'] : ['왕립 동물원', 'horse'];
      out.push({ kind: x.kind, arg: x.realm, name: info[0], icon: info[1] });
    });   // 유럽 궁정의 왕명으로 세운 박물관·미술관·동물원 (js/city/museum.js)
    out.push({ kind: 'gate', name: '성문', icon: 'gate' });
    if (c.id === (R.seat ? R.seat() : s.player.home)) out.push({ kind: 'home', name: c.colony != null ? '총독 관저' : '자택', icon: 'house' });   // 작위에 따라 모양이 바뀌어도 이름은 「자택」(사용자 요청 2026-10-24) · 가족이 개척 도시의 총독 관저로 옮겼으면 고향 집은 비어 있다
    bindLandmarks(c, out);
    if (f.harbor && G.Einstein && G.Einstein.here(c)) {
      // 리스본에서는 발견물의 문과 문턱을 그대로 써서 같은 자리에 문이 둘 생기지 않는다.
      var oldDoor = out.findIndex(function (b) { return b.site === 'skydoor'; });
      var door = oldDoor < 0 ? {} : out.splice(oldDoor, 1)[0];
      // 허공의 문 단서가 없어도 아인슈타인 사건은 같은 그림을 쓴다. 발견 기록은 따로 남긴다.
      if (c.id === G.DISC.skydoor.city) door.site = 'skydoor';
      door.kind = 'einstein'; door.icon = 'gate'; door.name = G.Einstein.doorName();
      out.splice(1, 0, door);
    }
    return out;
  };

  C.mansionName = function (sp) {
    if (sp.place) return sp.place;   // 이름 있는 저택 (압구정·제승당 등)
    if (sp.house) return sp.house + ' 저택';   // 가문·자리 이름으로 부르는 저택 (기즈 공작 저택 — js/data/estates.js)
    var h = G.Sponsor.holderName(sp).replace(/\s*\([^)]*\)/g, ''), parts = h.split(' ');   // 「쉴리 공작 (재무경)」 → 「쉴리 공작」
    // 끝말이 칭호면 앞 이름과 함께 (리슐리외 추기경 · 바이람 칸 · 알바 공작)
    var last = parts[parts.length - 1], titled = parts.length > 1 && /^(칸|공작|추기경|파샤|대공|백작|후작|공|경|태수|대주교|대재상|총독|섭정)$/.test(last);
    var short = /가문|학당|대학|수도원|조합|평의회|회합/.test(h) ? parts.slice(0, 2).join(' ') : titled ? parts.slice(-2).join(' ') : last;
    return short + ' 저택';
  };

  // 첫 거리가 지도보다 먼저 열렸을 때도 성문을 나서는 동안 입력과 불러오는 그림은 멈추지 않는다.
  C.leaveForLand = async function (arg) {
    var s = S(), city = s.loc.city;
    if (G.Img.cancelPrefetch) G.Img.cancelPrefetch();
    if (!G.Game.renderer) await G.Game.prepareRenderer();
    if (S() === s && G.Game.sceneName === 'city' && s.loc.city === city) G.Game.go('land', arg);
  };

  // ---------------------------------------------------------------- enter / arrival
  C.enter = async function (arg) {
    arg = arg || {};
    var s = S(), c = G.CITY_DATA[arg.cityId != null ? arg.cityId : s.loc.city];
    if (light) s.cityHour = Number.isFinite(arg.arrivalHour) ? light.wrap(arg.arrivalHour) : light.hour(s);
    if (!arg.load) delete s.innRun;
    if (s.yardDestination === c.id) delete s.yardDestination;
    s.loc = { mode: 'city', city: c.id, lon: c.lon, lat: c.lat, heading: s.loc.heading || 0, via: arg.via || (arg.load && s.loc.mode === 'city' && s.loc.city === c.id && s.loc.via) || (c.port ? 'sea' : 'land') };   // 이어하기: 뭍길로 들어와 있던 도시는 그대로 뭍길(탐험대가 성문 밖에서 기다린다)
    cur = null; streetRunning = false; token++;
    if (G.CrewAuto) G.CrewAuto.refresh();   // 자리 없는 부하를 빈 자리에, 다른 배는 능력에 맞게 (js/systems/crewauto.js)
    // 이번 입항 번호: 도시에 들어올 때마다 하나씩 (이어하기는 같은 입항) — 교역소 흥정·식당 한 끼 같은 「한 번만」을 이 번호로도 막는다 (R.sameStay · QA 2026-10-23)
    if (!arg.load) s.portVisit = (s.portVisit || 0) + 1;
    busy = true;
    G.Game.setScene(null);   // 거리 그림을 기다리는 동안 이전 장면이 남거나 다시 그려지지 않게 한다.
    G.Game.showLayers(false, false, true);
    // 「할 일」과 조합 게시판이 물어볼 뱃길을 그림을 기다리는 동안 뒤에서 재 둔다 — 거리가 뜬 뒤 0.3~0.7초 멈추던 것 (R.routeWarm)
    var loopFx = (G.FX && G.FX.loop) || {}, routes = R.routeWarm ? R.routeWarm(todoRoutes(c), loopFx.routeWarmEntryMs) : null;
    if (G.Img.count()) await C.preloadImages(c);
    if (G.Town.available(c)) { try { await G.Town.open(c, C.buildings(c)); } catch (e) { console.error(e); G.Town.close(); } }
    else G.Town.close();
    if (routes) {   // 그림보다 늦으면 조금만 더 기다리고, 그래도 남으면 거리를 먼저 보여 준다 (「할 일」 판은 다 잰 뒤에 붙는다 — C.main)
      await Promise.race([routes, new Promise(function (res) { setTimeout(res, loopFx.routeWarmWaitMs || 0); })]);
      R.routeWarm([], 0);   // 거리가 보이는 동안에는 다시 조금씩만
    }
    if (G.Town.active()) G.Town.hidden(false); else G.Game.setScene(C.view(c));
    if (G.Img.prefetchCity) { G.Img.prefetchCrew(); G.Img.prefetchCity(c, 'in'); }
    // 머무는 동안 이 항구 앞바다를 한 줄씩 미리 그려 둔다 — 출항·탐험이 멈칫하지 않게 (main.js Game.prewarmCity)
    setTimeout(function () { if (G.Game.sceneName === 'city' && S().loc.city === c.id) G.Game.prewarmCity(c); }, ((G.FX && G.FX.loader) || {}).cityWarmMs || 1500);
    G.Game.cityHud();
    if (G.Audio) { if (G.Audio.setPlace) G.Audio.setPlace(null, true); G.Audio.music('town'); }   // 새 도시: 거리의 곡부터
    try {
      if (arg.prologue) await C.prologue(c);
      if (arg.story && G.Story) { try { await G.Story.prologue(c); } catch (e) { console.error(e); } }   // 이야기 모드의 프롤로그 (js/systems/story.js)
      if (G.SongStory && G.SongStory.active()) { try { await G.SongStory.arrive(c, arg); } catch (e) { console.error(e); } }
      if (G.JHook && G.JHook.active()) { try { await G.JHook.arrive(c, arg); } catch (e) { console.error(e); } }
      var holdStories = G.Arslan && G.Arslan.inChapter();
      if (G.Arslan && G.Arslan.active()) { try { holdStories = await G.Arslan.arrive(c, arg) || holdStories; } catch (e) { console.error(e); } }   // 이야기 모드 「돌아오는 배의 값」 (js/systems/arslan.js)
      if (G.GoldSea && G.GoldSea.active()) { try { await G.GoldSea.arrive(c, arg); } catch (e) { console.error(e); } }   // 이야기 모드 「황금의 바다」 (js/systems/gold.js)   // 이야기 모드 「해적여제」 (js/systems/jhook.js)   // 이야기 모드 「바닷길 노래」: 프롤로그·도시에서 일어나는 사건 (js/systems/song.js)
      if (arg.arrive) await C.arrival(c, arg, holdStories);
      if (!holdStories && !arg.load && G.DiscStories) await G.DiscStories.arrive(c);
      if (!holdStories && !arg.load && G.DiscoveryGuides) await G.DiscoveryGuides.arrive(c);
      if (G.Strand && s.loc.via === 'sea' && !arg.load) { var sfBack = await G.Strand.atCity(c); if (sfBack) { await C.mate(sfBack); G.Game.refreshHud(); } }   // 이 항구에 남겨 둔 배를 되찾는다
      else if (G.Strand && s.loc.via === 'land' && !arg.load && G.Strand.offerByLand) { if (await G.Strand.offerByLand(c)) G.Game.cityHud(); }   // 뭍길로 왔어도 이 항구에 남겨 둔 배에 오를 수 있다 (제보 2026-11-06)
      if (G.Cabins && s.leaving && s.leaving.length) await G.Cabins.farewell();   // 충성이 바닥난 부하가 내리겠다고 나선다
      if (G.Studio && G.Studio.pending()) await G.Studio.present();   // 화실·조각실에서 완성한 명작을 바친다
      if (!holdStories) {
        if (G.Rel && G.Rel.pending()) await G.Rel.present();       // 궁정의 소식·교황의 사절·큰 해전 (js/systems/relations.js)
        if (G.Leo && G.Leo.pending()) await G.Leo.present();       // 레오나르도의 발명품
        if (G.Tudor && G.Tudor.pending()) await G.Tudor.check();   // 엘리자베스의 피신·무적함대
        if (G.Barb && G.Barb.pending()) await G.Barb.check();      // 제노바의 협상 · 바르바로사의 무덤
        if (G.Quix && G.Quix.pending()) await G.Quix.check();      // 돈키호테와 산초의 산티아고 순례 (js/systems/quixote.js)
        if (G.Sim && G.Sim.pending()) await G.Sim.check();         // 공양미 삼백 석 — 심청 (js/systems/simcheong.js)
        if (G.IncaFall && G.IncaFall.pending()) await G.IncaFall.check();   // 잉카 제국의 멸망 — 파나마·카하마르카·쿠스코 (js/systems/incafall.js)
        if (G.AztecRise && G.AztecRise.pending()) await G.AztecRise.check();   // 하나의 갈대의 해 — 제독이 이끄는 아즈텍의 멸망: 트라파·테노치티틀란 (js/systems/aztecrise.js)
        if (G.Aztec && G.Aztec.pending()) await G.Aztec.check();
        if (G.Macao && G.Macao.pending()) await G.Macao.check();   // 포르투갈의 마카오 거점 — 광주·오문 (js/systems/macao.js)
        if (G.Odawara && G.Odawara.pending()) await G.Odawara.check();   // 히데요시의 일본 통일 — 사카이·에도 (js/systems/odawara.js)
        if (G.Sekigahara && G.Sekigahara.pending()) await G.Sekigahara.check();   // 세키가하라 전투·에도 막부 — 사카이·쿄토·에도 (js/systems/sekigahara.js)
        if (G.Houjin && G.Houjin.pending()) await G.Houjin.check();   // 후금 건국·청 국호 — 국내성·길림·요동·북경·오문·심양 (js/systems/houjin.js)
        if (G.Horan && G.Horan.pending()) await G.Horan.check();   // 정묘·병자호란 — 조선 도시·한양(강화도 바다) (js/systems/horan.js)
        if (G.Taiwan && G.Taiwan.pending()) await G.Taiwan.check();   // 타이완 — 녹이문·질란디아·팽호 (하문·천주·나가사키·반탐) (js/systems/taiwan.js)
        if (G.Nerchinsk && G.Nerchinsk.pending()) await G.Nerchinsk.check();   // 네르친스크 조약 — 북경·이르쿠츠크 (js/systems/nerchinsk.js)
        if (G.Safavid && G.Safavid.pending()) await G.Safavid.check();   // 사파비 왕조·찰디란 (js/systems/safavid.js)
        if (G.Mohacs && G.Mohacs.pending()) await G.Mohacs.check();   // 모하치 전투 (js/systems/mohacs.js)
        if (G.WangMoon && G.WangMoon.pending()) await G.WangMoon.check();   // 한양·동래의 왕서방·명월 — 금봉호와 별개의 거래
        if (G.Prohibition && G.Prohibition.pending()) await G.Prohibition.check();   // 금주령 — 그 고장 상인이 실은 술을 몰래 비싸게 산다 (js/systems/prohibition.js)
        if (G.Brothers && G.Brothers.pending()) await G.Brothers.check();   // 두 왕자 — 왕자와 거지·지킬과 하이드 (js/systems/brothers.js)
        if (G.Yeonsan && G.Yeonsan.pending()) await G.Yeonsan.check();   // 연산군과 장녹수 — 흥청망청 (js/systems/yeonsan.js)
        if (G.Ricci && G.Ricci.pending()) await G.Ricci.check();   // 마테오 리치의 중국 내륙 선교 (1583) (js/systems/ricci.js)
        if (G.Yuegang && G.Yuegang.pending()) await G.Yuegang.check();   // 융경개관 — 월항 (1567) (js/systems/yuegang.js)
        if (G.Jiajing && G.Jiajing.pending()) await G.Jiajing.check();   // 가정제의 궁궐 — 임인궁변·경술의 변 (js/systems/jiajing.js)
        if (G.Wokou && G.Wokou.pending()) await G.Wokou.check();   // 왜구와 척계광 — 항주·상해·나가사키·복주·천주·하문 (js/systems/wokou.js)
        if (G.BeauxEA && G.BeauxEA.pending()) await G.BeauxEA.check();   // 미남 항해사 — 란마루·옥랑·무진 (js/systems/beauxea.js)
        if (G.BeauxEU && G.BeauxEU.pending()) await G.BeauxEU.check();   // 미남 항해사 — 유럽 (js/systems/beauxeu.js)
        if (G.BeauxIS && G.BeauxIS.pending()) await G.BeauxIS.check();   // 미남 항해사 — 사이드(말린디)·와이나(툼베스) (js/systems/beauxis.js)
        if (G.Donglin && G.Donglin.pending()) await G.Donglin.check();   // 천계제의 궁궐과 동림당 — 북경·항주·소주 (js/systems/donglin.js)
        if (G.NingChong && G.NingChong.pending()) await G.NingChong.check();   // 영원성의 여포수 · 수방의 장부 — 요동·북경·오문 (js/systems/ningchong.js)
        if (G.SpiceMactan && G.SpiceMactan.pending()) await G.SpiceMactan.check();   // 향료제도와 막탄 — 말라카·암보이나·테르나테·브루나이 (js/systems/spicemactan.js)
        if (G.MacDang && G.MacDang.pending()) await G.MacDang.check();   // 막 왕조의 성립 — 교도(탕롱)·유에 (js/systems/macdang.js)
        if (G.SundaJohor && G.SundaJohor.pending()) await G.SundaJohor.check();   // 순다클라파와 자야카르타 · 조호르 — 반탐·말라카 (js/systems/sundajohor.js)
        if (G.Magellan && G.Magellan.pending()) await G.Magellan.check();   // 마가야네스의 세계 일주 — 세빌리아의 다섯 척 (js/systems/magellan.js)
        if (G.DrakeCirc && G.DrakeCirc.pending()) await G.DrakeCirc.check();   // 드레이크의 세계 일주 — 런던·리마·파나마·뎃퍼드 (js/systems/drakecirc.js)
        if (G.ColonVoy && G.ColonVoy.pending()) await G.ColonVoy.check();   // 콜론의 탐사 — 카디스·산토도밍고·그라나다·세비야 (js/systems/colonvoy.js)
        if (G.Imjin && G.Imjin.pending()) await G.Imjin.check();   // 임진왜란 — 동래·한양·한산도 (js/systems/imjin.js)
        if (G.Globe && G.Globe.pending()) await G.Globe.check();   // 셰익스피어와 글로브의 불 — 앤 해서웨이 (js/systems/globe.js)
        if (G.GalPisa && G.GalPisa.pending()) await G.GalPisa.check();   // 갈릴레오와 피사의 사탑 (js/systems/galpisa.js)
        if (G.RomeSack && G.RomeSack.pending()) await G.RomeSack.check();   // 1527년 로마 약탈 — 피렌체·로마 (js/systems/romesack.js)
        if (G.Potosi && G.Potosi.pending()) await G.Potosi.check();   // 포토시 은광 — 바람의 불 · 차스카 구출 (js/systems/potosi.js)
        if (G.Nzinga && G.Nzinga.pending()) await G.Nzinga.check();   // 은징가 여왕의 저항 — 루안다 (js/systems/nzinga.js)
        if (G.GoaMal && G.GoaMal.pending()) await G.GoaMal.check();   // 포르투갈의 고아·말라카 점령 — 코친·고아·말라카 (js/systems/goamalacca.js)
        if (G.Mina && G.Mina.pending()) await G.Mina.check();   // 엘미나 요새 건설 — 리스본·산호르헤 (js/systems/elmina.js)
        if (G.MingFall && G.MingFall.pending()) await G.MingFall.check();   // 명의 북경 붕괴·청의 입관 — 숭정제의 마지막 편지 (js/systems/mingfall.js)
        if (G.Westphalia && G.Westphalia.pending()) await G.Westphalia.check();   // 베스트팔렌 조약 — 암스테르담·브레멘 (js/systems/westphalia.js)
        if (G.Mughal && G.Mughal.pending()) await G.Mughal.check();   // 무굴 제국의 성립 — 디우·카불·델리 (js/systems/mughal.js)
        if (G.Ulama && G.Ulama.pending()) await G.Ulama.check();   // 황제와 울라마 — 파테푸르 시크리·고아·디우·메카·이스탄불·라호르 (js/systems/ulama.js)
        if (G.Sirhindi && G.Sirhindi.pending()) await G.Sirhindi.check();   // 신비주의의 두 길 — 이븐 아라비의 무덤(다마스쿠스) · 시르힌디(델리·라호르) (js/systems/sirhindi.js)
        if (G.Huguenot && G.Huguenot.pending()) await G.Huguenot.check();   // 위그노 내전 — 국왕의 전령이 총사 넷을 라로셸로 부른다 (js/systems/huguenot.js)
        if (G.Napoleon && G.Napoleon.pending()) await G.Napoleon.check();   // 오스트리아의 살롱 — 조제핀과 나폴레옹의 일기토 (js/systems/napoleon.js)   // 아즈텍 제국의 멸망 — 쿠바·베라크루스·투라스칼라·테노치티틀란 (js/systems/aztec.js)
        if (G.Pocahontas && G.Pocahontas.pending()) await G.Pocahontas.check();   // 포카혼타스의 중재 — 북·중앙아메리카 항구 (js/systems/pocahontas.js)
        if (G.DutchWar && G.DutchWar.pending()) await G.DutchWar.check();   // 네덜란드 독립 전쟁 — 개미와 베짱이, 암스테르담 (js/systems/dutchwar.js)
        if (G.NewWorld && G.NewWorld.pending()) await G.NewWorld.check();   // 콜럼버스의 신대륙 발견과 그 뒤 — 세비야·그라나다·바르셀로나·산토도밍고·산티아고·자메이카 (js/systems/newworld.js)
        if (G.Reform && G.Reform.pending()) await G.Reform.check();   // 루터의 종교 개혁 — 면죄받은 자들 (추리 수사극), 마그데부르크 (js/systems/reformation.js)
        if (G.Reform2 && G.Reform2.pending()) await G.Reform2.check();   // 루터의 종교 개혁 후편 — 여기 내가 서 있소: 95개조·아우크스부르크·칙서·보름스·숲 속의 납치·9월 성서·농민 전쟁 (js/systems/reformation2.js)
        if (G.Zwingli && G.Zwingli.pending()) await G.Zwingli.check();   // 츠빙글리의 종교 개혁 — 소시지와 우유 수프, 베른 (js/systems/zwingli.js)
        if (G.Runaway && G.Runaway.pending()) await G.Runaway.check();   // 자유의 바닷길 — 마이클 데니스 스카티의 탈출, 제임스타운 → 세인트오거스틴·아바나 (js/systems/runaway.js)
        if (G.Calvin && G.Calvin.pending()) await G.Calvin.check();   // 칼뱅의 종교 개혁 — 파리의 탈출·금서 꾸러미·샹펠의 불·제네바 사람들, 파리·스트라스부르크·프랑스 도시·루앙 (js/systems/calvin.js)
        if (G.Newton && G.Newton.pending()) await G.Newton.check();   // 아이작 뉴턴 — 『프린키피아』(1686~87) · 남해 회사 주식(1690), 런던 (js/systems/newton.js)
        if (G.Romeo && G.Romeo.pending()) await G.Romeo.check();   // 로미오와 줄리엣 — 베니스·밀라노에서 하루 거리의 베로나 (js/systems/romeojuliet.js)
        if (G.OttoEu && G.OttoEu.pending()) await G.OttoEu.check();   // 오스만과 유럽의 다툼 — 빈 포위·호르무즈·무스카트·칼렌베르크·카를로비츠 (js/systems/ottomaneurope.js)
        if (G.Afr17 && G.Afr17.pending()) await G.Afr17.check();   // 17세기 아프리카 — 곤다르(악숨)·케이프·음빌라 뒤 루안다·몸바사 포위 (js/systems/africa17.js)
        if (G.EIndia && G.EIndia.pending()) await G.EIndia.check();   // 동인도 회사 — 런던·암스테르담의 설립과 수왈리·자야카르타·반다·암보이나의 위기 (js/systems/eastindia.js)
        if (G.ColonyCo && G.ColonyCo.pending()) await G.ColonyCo.check();   // 식민지 경쟁의 회사들 — 서인도 회사·프랑스 동인도 회사·신스웨덴·다리엔 청약 (js/systems/colonyco.js)
        if (G.Mayflower && G.Mayflower.pending()) await G.Mayflower.check();   // 메이플라워호의 항해 — 암스테르담(레이던)·사우샘프턴·뉴잉글랜드 플리머스 (js/systems/mayflower.js) — 「첫 겨울」(rovers.js)보다 먼저
        if (G.Penn && G.Penn.pending()) await G.Penn.check();   // 펜실베이니아 — 퀘이커의 「신성한 실험」, 런던·암스테르담·필라델피아 (js/systems/penn.js)
        if (G.Rovers && G.Rovers.pending()) await G.Rovers.check();   // 메이플라워(물자·첫 겨울·왐파노아그·추수 잔치) · 한양의 박연 (js/systems/rovers.js)
        if (G.Jamestown && G.Jamestown.pending()) await G.Jamestown.check();   // 제임스타운 이주 — 세 척의 짐·첫 여름·워로워코모코·굶주림의 시간·롤프의 담배, 런던·제임스타운·워로워코모코·에스파냐 카리브 (js/systems/jamestown.js)
        if (G.Maryland && G.Maryland.pending()) await G.Maryland.check();   // 메릴랜드 이주 — 런던의 특허장·카우스·포인트 컴포트(제임스타운)·세인트메리스(성 클레멘트 섬·포코모크·종교 관용법) (js/systems/maryland.js)
        if (G.Husbands && G.Husbands.pending()) await G.Husbands.check();   // 여성 제독의 남편들 — 가끔 서로 싸워 다친다 (js/systems/husbands.js)
        if (G.WifeFeud && G.WifeFeud.pending()) await G.WifeFeud.check();   // 두 부인이 한 도시에 — 질투와 부부싸움 (js/systems/wifefeud.js)
        if (G.SEAsia && G.SEAsia.pending()) await G.SEAsia.check();   // 16세기 동남아 — 바인나웅 · 란쌍 · 우르다네타 · 아유타야 함락 (js/systems/seasia16.js)
        if (G.ZhengHe && G.ZhengHe.pending()) await G.ZhengHe.check();   // 정화의 보선 — 아프리카 항구의 소문 · 이긴 뒤의 행선 패 (js/systems/zhenghe.js)
        if (G.PiriMap && G.PiriMap.pending()) await G.PiriMap.check();   // 피리 레이스의 해도 — 이스탄불 · 산토도밍고 · 바이아 (js/systems/pirimap.js)
        if (G.Nights && G.Nights.pending()) await G.Nights.check();   // 천일야화 — 신드바드(바스라·콜롬보) · 하룬 알 라시드(바그다드) · 흑단 말(시라즈·이스파한) (js/systems/nights.js)
        if (G.Folktales && G.Folktales.pending()) await G.Folktales.check();   // 유럽 옛이야기 — 로빈 후드(요크) · 라푼젤(프라하·바르샤바·부다페스트) · 빌헬름 텔(베른) (js/systems/folktales.js)
        if (G.XiYou && G.XiYou.pending()) await G.XiYou.check();
        if (G.Elves && G.Elves.pending()) await G.Elves.check();   // 이긴 엘프가 30일 뒤 「따라가고 싶다」며 다시 나타난다 (js/systems/creatures.js)   // 서유기 — 사카이 · 항주 · 아유타야 · 말라카 · 인도 (js/systems/xiyou.js)
      }
    } catch (e) { console.error(e); }
    busy = false;
    if (G.Game.scene !== C) return;
    if (!await guideToInn()) C.main();
  };
  C.exit = function () { cur = null; clock = doors = null; streetRunning = false; token++; G.Town.close(); if (G.Audio && G.Audio.setPlace) G.Audio.setPlace(null, true); };
  /** the street redraws itself every frame; the painted town view is a still picture */
  C.update = function (dt) {
    if (G.Town.hidden()) return;
    if (streetRunning && light && !busy && !cur && !UI.busy() && !document.hidden && dt > 0) {
      var s = S(), still = !G.Town.active() && C.timeOfDay();
      s.cityHour = light.wrap(light.hour(s) + dt * 24 / G.FX.townLight.cycleSeconds);
      if (still && still !== C.timeOfDay()) G.Game.setScene(C.view(C.city()));
    }
    showHour();
    if (G.Town.active()) G.Town.update(dt);
  };
  C.onKey = function (e) {
    if (UI.busy() || busy) return false;
    // 건물의 기본 메뉴에서는 Esc(그리고 UI가 Esc로 바꿔 보내는 우클릭)가 「나온다」와 같다.
    if (cur && G.Keys.is(e, 'cancel')) { C.run(function () { return C.leave(); }); return true; }
    if (G.Town.active() && !G.Town.hidden()) return G.Town.onKey(e);
    return false;
  };

  /** processing when the fleet arrives in port */
  C.arrival = async function (c, arg, holdStories) {
    var s = S();
    var byLand = s.loc.via === 'land';   // 육상 탐험대가 성문으로 걸어 들어왔다 — 「입항」이 아니다
    if (arg.arrive && G.Audio && !byLand) G.Audio.sfx('dock');
    var first = s.known.indexOf(c.id) < 0 || !(s.visited && s.visited[c.id]);
    if (!s.visited) s.visited = {};
    if (s.known.indexOf(c.id) < 0) s.known.push(c.id);
    s.visited[c.id] = (s.visited[c.id] || 0) + 1;
    if (!s.lastVisit) s.lastVisit = {};
    // 흐르는 날: 배로 입항할 때는 흐르지 않고, 성문으로 걸어 들어올 때만 난이도의 1·3·10일 (R.portDays — 2026-11-11 피드백). 출항할 때는 harbor.js H.depart
    var pd = byLand || arg.gate ? R.portDays() : 0;
    var voyDays = s.fleet.daysOut || 0;          // 항구에서 날이 지나면 0이 되므로 먼저 적어 둔다
    var msgs = pd > 0 ? await G.Game.passDays(pd, true) : [];
    s.lastVisit[c.id] = s.day;          // 해도의 도시 요약: 언제 들렀는지
    G.Game.refreshHud();
    // supplies spoil a little less in port; ship minor repairs are not automatic
    R.maybeMarketEvent(c);
    // 세상의 시장 사건: 이 도시에 걸린 것을 알게 된다 (js/systems/economy.js)
    if (G.Econ) G.Econ.visit(c).forEach(function (e) { msgs.push({ icon: 'scales', text: c.name + ' — ' + G.Econ.headline(e) }); });
    var news = msgs.filter(function (m) { return m.history; });
    msgs.filter(function (m) { return !m.history; }).forEach(function (m) { UI.toast(m.text, m.icon); });
    if (first && arg.arrive) UI.toast(byLand ? c.name + '에 처음으로 성문을 지나 들어섰다.' : c.name + '에 처음으로 입항했다.', byLand ? 'castle' : 'anchor');
    var tb = G.TRIBES && G.TRIBES[c.id];   // 아프리카 부족 마을: 처음 들르면 부관이 그 부족을 일러 준다
    if (first && arg.arrive && tb && tb.hello) { try { await C.mate(tb.hello + (tb.after && s.date.y >= tb.after[0] ? ' ' + tb.after[1] : '')); } catch (e) { console.error(e); } }
    // 항해를 돌아본다
    if (arg.arrive && s.voyage && s.loc.via !== 'land') {
      var v = s.voyage, days = voyDays;
      var parts = ['항해 ' + days + '일'];
      var nf = s.stats.found - v.found0; if (nf > 0) parts.push('발견 ' + nf + '건');
      var nk = s.known.length - v.known0; if (nk > 0) parts.push('새 도시 ' + nk + '곳');
      var nm = Object.keys(s.marks || {}).length - (v.marks0 || 0); if (nm > 0) parts.push('망루가 본 것 ' + nm + '곳');
      var nw = s.stats.wins - v.wins0; if (nw > 0) parts.push('해전 승리 ' + nw + '번');
      // 항로: 한 항구에서 출항해 이 항구에 곧장 들어오면 두 항구가 이어져 자동항해가 열린다
      var rt = v.from !== c.id ? G.Routes.record(v.from, c.id, days) : null;
      if (rt) parts.push(rt.open ? '자동항해 가능' : '항로 경험 ' + rt.n + '/' + rt.need + (rt.long ? ' (장거리)' : ''));
      if (days > 0 && v.from !== c.id) UI.toast(G.CITY_DATA[v.from].name + ' → ' + c.name + ' · ' + parts.join(' · '), 'log', 5500);
      if (rt && rt.opened) news.push({ icon: 'map', historyType: 'player', text: G.CITY_DATA[v.from].name + '–' + c.name + ' 항로를 익혔다' + (rt.long ? ' (장거리)' : '') + '. 이제 두 항구 사이는 목적지만 고르면 자동항해로 갈 수 있다 (오는 길도).' });
      if (rt && rt.linked && rt.linked.length) news.push({ icon: 'map', historyType: 'player', text: '이어진 항로망을 따라 ' + c.name + '에서 ' + rt.linked.slice(0, 6).map(function (x) { return G.CITY_DATA[x].name; }).join('·') + (rt.linked.length > 6 ? ' 외 ' + (rt.linked.length - 6) + '곳' : '') + '까지도 자동항해로 갈 수 있게 되었다.' });   // js/systems/routes.js
      delete s.voyage;
    }
    if (news.length) await C.news(news);
    if (G.Quest && G.Quest.showNotes) await G.Quest.showNotes();   // 기한을 넘긴·거둬들인 조합 의뢰 (js/systems/quest.js)
    // 도시 발견물은 입항만으로는 찾지 못한다 — 건물(교역소·시장·교회·왕궁…)에 들어가 둘러봐야 눈에 띈다 (C.findInside)
    if (!holdStories) {
      if (G.Folk) { try { await G.Folk.town(c, first && arg.arrive); } catch (e) { console.error(e); } }   // 부족 마을의 노래와 춤
      if (G.Animals) await G.Animals.town(c);
      if (G.Court) { try { await G.Court.arrival(c); } catch (e) { console.error(e); } }
    }
    if (G.Ball && arg.arrive && !byLand) { try { await G.Ball.princePort(c); } catch (e) { console.error(e); } }
    if (G.Romance) { try { await G.Romance.arrival(c); } catch (e) { console.error(e); } }   // 부하들 사이의 썸 — 혼례는 항구에서
    if (G.Escort) { try { await G.Escort.arrival(c); } catch (e) { console.error(e); } }   // 호위하는 상인이 물건을 싣거나, 팔고 몫을 준다
    if (G.Company) { try { await G.Company.arrival(c, arg); } catch (e) { console.error(e); } }   // 특허 회사: 세관 · 귀환 대선단 · 상관 건설 (js/systems/company.js)
    if (!holdStories) {
      if (G.Princess) { try { await G.Princess.arrival(c); } catch (e) { console.error(e); } }
      if (G.Glory) { try { await G.Glory.arrival(c); } catch (e) { console.error(e); } }   // 명예혁명: 암스테르담(오라녜 공) · 런던(제임스 2세·권리 선언) · 프랑스 항구(망명)
      if (G.Sky) { try { await G.Sky.arrival(c); } catch (e) { console.error(e); } }   // 하늘을 재는 사람들: 단치히·뉘른베르크(코페르니쿠스) · 프라하(케플러) · 베니스·피렌체·로마·암스테르담(갈릴레이)
      if (G.Kongo) { try { await G.Kongo.arrival(c); } catch (e) { console.error(e); } }   // 포르투갈과 콩고: 리스본(국왕의 명·보고) · 루안다(돌려보내기·세례)
      if (G.Teppo) { try { await G.Teppo.arrival(c); } catch (e) { console.error(e); } }   // 철포 삼백 자루: 일본 항구에서 도키치로의 부탁 → 사카이에서 노부나가에게 전한다
      if (G.Gyeonwoo) { try { await G.Gyeonwoo.arrival(c); } catch (e) { console.error(e); } }   // 견우와 직녀: 거북선으로 조선 도시 → 항주 → 사카이 → 한산도
    }
    if (G.Colony && c.colony != null) { try { await G.Colony.arrival(c); } catch (e) { console.error(e); } }   // 육로·해로로 개척지에 도착하면 도시를 세운다 · 개척 물자
    if (G.Disaster) { try { await G.Disaster.arrival(c); } catch (e) { console.error(e); } }   // 재해가 덮친 도시의 모습 · 구호금   // 수도에 들어서면 왕실 전령이 국왕의 부름을 전한다
    var lefts = G.Disc.leftHere('city', 0, 0, c.id);
    for (var li = 0; li < lefts.length; li++) await G.Disc.pickupLeft(lefts[li]);
    // 고향 부두의 마중 · 배에 탄 아이와 항구의 한때 (js/systems/familyevent.js)
    if (G.FamEv && arg.arrive && s.loc.via !== 'land') { try { await G.FamEv.arrive(c); } catch (e) { console.error(e); } }
    // 뒤를 이은 제독이 모항에 돌아오면 가끔 어릴 적 소꿉친구와 (js/systems/osa.js)
    if (G.Osa) { try { await G.Osa.arrival(c, arg); } catch (e) { console.error(e); } }
    // contract reminder
    if (s.contract) {
      var sp = G.SPONSOR[s.contract.sponsor];
      if (sp && sp.city === c.id && G.Errand.done(s.contract)) UI.toast('후원자 ' + G.Sponsor.holderName(sp) + '에게 「' + G.Errand.name(s.contract) + '」' + U.jx(G.Errand.name(s.contract), '을/를') + ' 보고할 수 있습니다.', 'seal', 5000);
    }
    // circumnavigation completion
    if (c.id === s.player.home && G.Sponsor && ((s.circ && s.circ.done && !s.circ.reported) ||
        (s.flags.circAwaitClue && G.Disc.hasFieldClue(G.DISC.circum)))) await G.Sponsor.circumReturn(c);
    if (s.settings.autosave !== false) G.State.save(0);
  };

  C.news = async function (list) {
    if (G.Records) { G.Records.addNews(list); return; }
    var html = '<div style="font-size:19px;line-height:1.7">' + list.map(function (m) { return '<div class="flex" style="align-items:flex-start;gap:10px;margin:6px 0">' + G.icon(m.icon || 'scroll') + '<div>' + U.esc(UI.tidyNews ? UI.tidyNews(m.text) : m.text) + '</div></div>'; }).join('') + '</div>';
    await UI.window({ title: '세상의 소식', icon: 'scroll', width: 720, clickAny: true, html: html, buttons: [{ label: '확인', value: 1, cls: 'navy' }] }).result;
  };

  // ---------------------------------------------------------------- main town view
  C.main = function () {
    var s = S(), c = C.city();
    if (G.Audio && G.Audio.setPlace) G.Audio.setPlace(null);     // 건물을 나왔다: 그 고장 거리의 곡으로 (나가기 버튼이든 메뉴든)
    cur = null; token++;
    UI.clearScreen();
    var buildings = C.buildings(c);
    if (G.Town.active()) { G.Town.hidden(false, buildings); UI.add(G.Town.catcher(function (kind, arg) { if (kind === 'landmark') C.lookAt(arg); else if (kind === 'folk') C.chatFolk(arg); else C.visit(kind, arg); })); }
    else G.Game.setScene(C.view(c));
    G.Game.cityHud();
    var owner = R.cityOwner(c), m = R.market(c.id);
    var territory = G.Dominion && G.Dominion.imjinOccupation(c, owner) ? '조선 · 일본군 점령 중' : owner + ' 영토';
    var ban = U.el('div', 'city-banner wood brass-frame');
    ban.innerHTML = '<div class="nm">' + c.name + '</div>' +
      '<div class="meta"><span class="own-flag" style="background:' + C.nationColor(owner) + '"></span>' + U.esc(territory) + (G.Dominion ? ' · ' + U.esc(G.CityInfo && G.CityInfo.leader ? G.CityInfo.leader(c) : G.Dominion.cityLeader(c).text) : '') + '</div>' +
      '<div class="meta">' + (G.regionLabel ? G.regionLabel(c) : G.REGIONS[c.region]) + ' · ' + C.relName(c) + '</div>' +
      '<div class="meta">' + G.LANGS[c.lang] + ' ' + langPips(C.langLv(c)) + (m.ev ? ' · <span style="color:#f0c080">시세: ' + m.ev + '</span>' : '') + (G.Econ && G.Econ.cityNote(c) ? ' · <span style="color:#f0c080" title="세상의 시장 사건 — 교역소 「시세」에서 자세히">' + U.esc(G.Econ.cityNote(c)) + '</span>' : '') + '</div>' +
      (G.Fest && G.Fest.active(c) ? '<div class="meta" style="color:#ffd27a">' + G.icon('star') + ' ' + U.esc(G.Fest.banner(c)) + '</div>' : '');
    UI.add(ban);
    var items = buildings.map(function (b) {
      var role = landmarkRoles[b.kind];
      return { kind: b.kind, label: b.name, icon: b.icon, sub: b.site && !b.name.includes(role) ? role : '', onClick: function () { C.visit(b.kind, b.arg); } };
    });
    // 성문이 없는 해적섬에 걸어서 들렀으면 입장 전 탐험대로 바로 돌아간다.
    if (c.lair && s.loc.via === 'land' && s.landReturn) items.push({
      label: '탐험대로 돌아간다', icon: 'tent', onClick: async function () {
        if (busy || G.Game.timeStopped()) return;
        busy = true;
        try { await UI.fade(function () { return C.leaveForLand({ resumeFrom: c.id }); }); }
        finally { busy = false; }
      }
    });
    if (G.Governors && G.Governors.canFound(c)) items.push({
      label: c.colony != null ? '총독부 대리 임명' : '총독부 설립', icon:'crown',
      sub: G.U.num(G.BALANCE.colonySp.officeCost) + '닢', onClick: function () { return G.Governors.permit(c); }
    });
    // 도시 안 건물 발견물: 그 건물을 눌러야 찾는다 (거리의 볼거리를 눌러도 같다)
    if (G.Disc.cityBuildings) G.Disc.cityBuildings(c.id, buildings).forEach(function (d) {
      if (buildings.some(function (b) { return b.discovery === d.id; })) return;
      if(G.FaithVenues.list(c).some(function(p){return (p.discovery || p.monument)===d.id;}))return;
      items.push({ label: d.name, icon: 'star', onClick: function () { C.lookAt(d.id); } });
    });
    var menu = UI.cmdMenu(c.name, '', items, { town: true, shortcuts: true });
    doors = menu.querySelectorAll('[data-building]');
    doors.forEach(function (d) { d.insertAdjacentHTML('afterbegin', G.icon('lock', 'door-lock')); });
    showDoors();
    // bottom info row
    var bar = U.el('div', 'infobar wood');
    [['admiral', '제독', 'crown'], ['fleet', '함대', 'ship'], ['items', '소지품', 'chest'], ['disc', '발견물', 'rose'], ['contract', '계약·의뢰', 'scroll'], ['map', '해도', 'map'], ['log', '일지', 'log'], [null, '수첩', 'book']].forEach(function (b) {   // 수첩 = 단서·업적·교역 수첩 등 모든 탭 (바다·뭍의 「수첩」과 같다)
      var e = U.el('button', 'btn small ghost', G.icon(b[2]) + b[1]);
      e.onclick = function () { if (UI.busy() || busy) return; G.Info.open(b[0] || undefined); };
      bar.appendChild(e);
    });
    bar.appendChild(G.Info.settingsButton('small ghost', function () { return !busy; }));   // 설정은 수첩 밖으로 — 맨 오른쪽
    UI.add(bar);
    if (G.TownBar) G.TownBar.mount(bar);
    // 이 도시에서 할 일 — 새 의뢰의 뱃길을 아직 재는 중이면 다 잰 뒤에 붙인다 (그 자리에서 찾느라 거리가 멈추지 않게)
    function showTodo() {
      var todo = C.todo(c);
      if (!todo.length || C.todoClosed === c.id + ':' + s.day) return;
      var tp = U.el('div', 'todo wood brass-frame', '<div class="th">' + G.icon('check') + '이 도시에서 할 일<span class="x" title="닫기">✕</span></div>');
      tp.querySelector('.x').onclick = function (e) { e.stopPropagation(); C.todoClosed = c.id + ':' + s.day; tp.remove(); };
      tp.style.top = (ban.offsetTop + ban.offsetHeight + 10) + 'px';
      todo.slice(0, 6).forEach(function (t) {
        var row = U.el('div', 'tr' + (t.hot ? ' hot' : ''), G.icon(t.icon) + '<span>' + t.text + '</span>');
        row.onclick = function () { if (UI.busy() || busy) return; if (t.onClick) t.onClick(); else C.visit(t.kind, t.arg); };
        tp.appendChild(row);
      });
      UI.add(tp);
    }
    var mine = token, need = R.routeWarm ? todoRoutes(c) : [];
    if (need.length) R.routeWarm(need).then(function () { if (token === mine && !cur && G.Game.scene === C && S() === s && ban.isConnected) showTodo(); });
    else showTodo();
    // 열흘이 곧 넘어가면 다음 열흘의 의뢰도 한가할 때 재 둔다 — 머무는 동안 게시판이 바뀌어도 기다리지 않게
    if (R.routeWarm && 10 - s.day % 10 <= (((G.FX && G.FX.loop) || {}).routeWarmAheadDays || 0)) R.routeWarm(todoRoutes(c, 1));
  };
  /* 「할 일」(C.todo)과 조합 게시판이 물어볼 뱃길 가운데 아직 재지 않은 것 [[떠나는 곳, 닿는 곳], …]. ahead = 1이면 다음 열흘의 의뢰.
     조합 의뢰는 열흘 동안 같으므로 한 번 알아낸 것을 다시 쓴다 */
  var routeMemos = [null, null];
  function todoRoutes(c, ahead) {
    var out = [];
    try {
      var s = S(), f = R.facilities(c), blk = Math.floor(s.day / 10) + (ahead || 0);
      if (G.Quest && G.Quest.routePairs && f.guild) {
        var key = c.id + ':' + blk + ':' + s.player.fame + ':' + (s.known || []).length + ':' + s.seed;
        var memo = routeMemos[ahead ? 1 : 0];
        if (!memo || memo.key !== key || memo.state !== s) memo = routeMemos[ahead ? 1 : 0] = { key: key, state: s, pairs: G.Quest.routePairs(c, blk) };
        out = out.concat(memo.pairs);
      }
      if (!ahead && G.Escort && G.Escort.routePairs && f.trade) out = out.concat(G.Escort.routePairs(c));
    } catch (e) { console.error(e); }
    return out.filter(function (p) { return !R.routeKnown(p[0], p[1]); });
  }
  C.todoRoutes = todoRoutes;   // 시험용

  /** 도착한 도시에서 해 볼 만한 일 (눌러서 바로 그 건물로 간다) */
  C.todo = function (c) {
    var s = S(), f = R.facilities(c), out = [];
    try {
      // 후원자에게 보고
      if (s.contract) {
        var sp = G.SPONSOR[s.contract.sponsor];
        var done = G.Errand.done(s.contract);
        if (sp && sp.city === c.id && done && G.Sponsor.open(sp)) out.push({ kind: sp.bld === 'palace' ? 'palace' : 'mansion', arg: R.bldArg(sp), icon: 'crown', hot: true, text: G.Sponsor.holderName(sp) + '에게 ' + (s.contract.task ? '「' + G.Errand.name(s.contract) + '」' + U.jx(G.Errand.name(s.contract), '을/를') : '발견을') + ' 보고한다' });
      }
      // 조합 의뢰
      if (G.Quest) {
        var rd = G.Quest.readyAt(c);
        if (rd.length && f.guild) out.push({ kind: 'guild', icon: 'seal', hot: true, text: '조합에 끝낸 의뢰 ' + rd.length + '건 보고' });
        var dt = G.Quest.debtAt(c);
        if (dt.length) out.push({ kind: 'trade', icon: 'scroll', hot: true, text: dt[0].who + '에게서 빚을 받아 낸다 (교역소)' });
      }
      if (G.Escort && f.trade) out = out.concat(G.Escort.todo(c));   // 교역소에서 호위를 청하는 상인
      if (G.Company) out = out.concat(G.Company.todo(c));   // 특허 회사: 주문서 납품 · 임무 보고 · 승진 심사
      if (G.WangMoon && G.WangMoon.todo) out = out.concat(G.WangMoon.todo(c));
      if (G.Prohibition && G.Prohibition.todo) out = out.concat(G.Prohibition.todo(c));   // 금주령 밀매
      if (G.Princess) out = out.concat(G.Princess.todo(c));
      if (G.Medici) out = out.concat(G.Medici.todo(c));   // 메디치 은행의 위기: 빚쟁이 · 잉글랜드 국왕 · 로렌초에게 전한다
      if (G.StoryCrossings && !(G.Arslan && G.Arslan.inChapter())) out = G.StoryCrossings.todo(c).concat(out);
      if (G.Story && G.Story.todo) out = G.Story.todo(c).concat(out);   // 이야기 모드: 아버지의 흔적 — 다음 갈 곳 (맨 위에)
      if (G.SongStory && G.SongStory.active()) out = G.SongStory.todo(c).concat(out);
      if (G.JHook && G.JHook.active()) out = G.JHook.todo(c).concat(out);
      if (G.Arslan && G.Arslan.active()) out = G.Arslan.todo(c).concat(out);   // 「돌아오는 배의 값」: 지금 할 일
      if (G.GoldSea && G.GoldSea.active()) out = G.GoldSea.todo(c).concat(out);   // 「황금의 바다」: 지금 할 일 · 대단한 거래   // 「해적여제」: 지금 할 일   // 「바닷길 노래」: 바닷길 공연 · 지금 할 일 (맨 위에)
      if (G.Colony) out = out.concat(G.Colony.todo(c));   // 개척 도시: 물자 · 국왕의 부름   // 사라진 왕녀: 부르심 · 모셔 간다
      // 알리지 않은 발견과 이 도시의 후원자
      var un = G.Disc.unreported().length;
      if (un) {
        var here = G.SPONSORS.filter(function (x) { return x.city === c.id && G.Sponsor.present(x) && !G.Sponsor.isRivalNation(x); });
        if (here.length) out.push({ kind: here[0].bld === 'palace' ? 'palace' : 'mansion', arg: R.bldArg(here[0]), icon: 'star', text: '알리지 않은 발견 ' + un + '건 — ' + G.Sponsor.holderName(here[0]) + '에게 이야기해 볼 만하다' });
        else if (f.harbor) {
          var portReports = G.Disc.freeReports().length;
          if (portReports) out.push({ kind: 'harbor', icon: 'flag', text: '알리지 않은 발견 ' + portReports + '건 — 항구에서 발표할 수 있다' });
        }
      }
      // 교역: 배당과 남는 장사
      var iv = R.investTick(c);
      if (iv.div >= 100) out.push({ kind: 'trade', icon: 'coin', text: '교역소 배당 금화 ' + U.num(Math.floor(iv.div)) + '닢이 쌓였다' });
      if (G.Ledger && !(G.Rel && G.Rel.embargo(c))) {
        var br = G.Ledger.bestRoute(c.id);
        if (br && br.gain >= 8) out.push({ kind: 'trade', icon: 'scales', text: G.GOOD[br.good].name + U.jx(G.GOOD[br.good].name, '을/를') + ' 사서 ' + G.CITY_DATA[br.sell].name + '에 팔면 1통 +' + U.num(br.gain) + '닢' });
        var sellHere = Object.keys(s.fleet.cargo).filter(function (id) {
          var cg = s.fleet.cargo[id], p = R.sellPrice(c, id), bs = G.Ledger.bestSell(id, c.id);
          return cg.cost && p > cg.cost * 1.3 && !(bs && bs.price > p * 1.1);
        });
        if (sellHere.length) out.push({ kind: 'trade', icon: 'sack', hot: true, text: sellHere.map(function (id) { return G.GOOD[id].name; }).slice(0, 2).join('·') + U.jx(G.GOOD[sellHere[0]].name, '을/를') + ' 여기서 팔면 이익이 크다' });
      }
      // 개척 단계의 맛보기: 이 교역소에서 살 수 있는 가벼운 발견 (예: 알렉산드리아의 후추 → 인도로 가는 첫걸음)
      if (G.Frontier && f.trade) {
        var goods = R.cityGoods(c), tease = [];
        G.DISCOVERIES.forEach(function (d) {
          if (d.how !== 'trade' || G.Disc.foundByMe(d.id) || goods.indexOf(d.good) < 0 || d.regions.indexOf(c.region) < 0) return;
          var m = G.DISC_FRONT[d.id]; if (!m || m.t !== 0 || !G.Disc.available(d)) return;
          tease.push(d);
        });
        if (tease.length) {
          var fr = G.FRONTIER[G.DISC_FRONT[tease[0].id].f];
          var tn = tease.map(function (d) { return d.name; }).slice(0, 2).join('·');
          out.push({ kind: 'trade', icon: 'star', hot: true, text: tn + U.jx(tn, '을/를') + ' 사 보자 — 〈' + fr.name + '〉' + U.jx(fr.name, '으로/로') + ' 가는 첫 발견' });
        }
      }
      // 출항 준비
      if (f.harbor && s.loc.via !== 'land' && s.fleet.ships.length) {
        var note = C.B.harbor.prepNote(c);
        if (note !== '준비됨') out.push({ kind: 'harbor', icon: 'anchor', text: '항구에서 출항 준비 — ' + note });
      }
      // 계절풍 바다 연안 항구: 지금 부는 바람
      if (G.Monsoon && f.harbor) { var mn = G.Monsoon.portNote(c); if (mn) out.push({ kind: 'harbor', icon: 'wind', text: '계절풍: ' + mn.short }); }
      // 리스본·세비야: 새로 들을 수 있는 큰 항로 이야기
      if (G.Frontier && G.Frontier.leads) {
        var ld = G.Frontier.leads(c.id);
        if (ld.length) out.push({ kind: 'tavern', icon: 'scroll', hot: true, text: '술집에서 술을 마시거나 후원자에게서 「' + G.DISC[ld[0].disc].name + '」 이야기를 들을 수 있다' });
      }
      // 새 항해사
      if (C.B.tavern && C.B.tavern.hirable) {
        var cand = C.B.tavern.hirable(c);
        if (cand.length) out.push({ kind: 'tavern', icon: 'people', text: '술집에 함께할 만한 항해사 ' + cand.length + '명' });
      }
      // 조합 게시판
      if (G.Quest && f.guild) { var off = G.Quest.offers(c).length; if (off && G.Quest.list().length < G.Quest.MAX) out.push({ kind: 'guild', icon: 'scroll', text: '조합 게시판에 의뢰 ' + off + '건' }); }
    } catch (e) { console.error(e); }
    out.sort(function (a, b) { return (b.hot ? 1 : 0) - (a.hot ? 1 : 0); });
    return out;
  };
  function langPips(lv) { var h = ''; for (var i = 1; i <= 3; i++) h += i <= lv ? '●' : '○'; return '<span style="letter-spacing:2px;color:' + (lv ? '#e3c68d' : '#a88') + '">' + h + '</span>'; }
  C.langPips = langPips;

  // ---------------------------------------------------------------- building framework
  function entryDoor(c, kind, arg) {
    if (kind === 'church' && arg == null) {
      var worship = G.FaithVenues.place(kind, c);
      if (worship) arg = worship.id;
    }
    return C.buildings(c).find(function (b) { return b.kind === kind && b.arg === (arg == null ? undefined : arg); });
  }
  C.visit = async function (kind, arg) {
    if (busy || UI.busy()) return;
    if (G.Game.timeStopped()) return;
    var B = C.B[kind]; if (!B) { UI.toast('준비 중입니다.', 'info'); return; }
    var c = C.city();
    var door = entryDoor(c, kind, arg);
    if (!door && (kind === 'skydoor' || (kind === 'mansion' && arg == null))) return;
    // 거리의 문·단축키·할 일·후견인 접견처 모두 걷기와 입장 연출 전에 같은 기준을 쓴다.
    var status = G.CityWork.business(kind);
    if (!status.open) {
      UI.toast((door && door.name || (typeof B.title === 'string' && B.title) || '이곳') + ' · 문이 닫혀 있습니다. 영업시간 ' + status.hours, 'lock');
      return;
    }
    var site = door && door.site, discovery = door && door.discovery;
    busy = true;
    streetRunning = false;
    doors = null;
    cur = { kind: kind, arg: arg, site: site, name: site && door.name, B: B, t: ++token };
    showClockState();
    C.warm(kind, arg, site, true);      // 문까지 걸어가는 동안 건물 안 그림을 받는다 (아래 preload 는 그대로 — 이미 받는 중이면 짧게 끝난다)
    UI.clearScreen();
    if (G.Town.active() && !G.Town.hidden()) { await G.Town.focusOn(kind, arg, site); G.Town.hidden(true); }
    if (G.Audio) G.Audio.sfx('door');
    // 입장과 퇴장에는 시간이 들지 않는다. 마감일의 보고도 같은 날에 처리한다.
    G.Game.refreshHud();
    var ikind = (typeof B.paint === 'function' ? B.paint(c, arg) : B.paint) || kind, ivar = B.variant ? B.variant(c, arg) : '';
    if (G.Img.count()) {
      var homeTier = ikind === 'home' && G.HomeBuilding ? G.HomeBuilding.tier() : 0;
      var drawingKind = ikind === 'home' && G.HomeBuilding ? G.HomeBuilding.roomKind(homeTier) : ikind;
      var pre = [C.interiorKeys(drawingKind, c, drawingKind === ikind ? ivar : '', site)];
      if (B.preload) { var ex = B.preload(c, arg); if (ex) pre = pre.concat(ex); }
      await G.Img.preload(pre, 1500);
    }
    if (cur) cur.room = [ikind, c, ivar, site];
    G.Game.setScene(C.interior(ikind, c, ivar, site));
    if (G.Audio && G.Audio.setPlace) G.Audio.setPlace(kind);     // 건물의 곡: 주점·왕궁 — 겹쳐 쌓이지 않는다
    // 입장 연출 뒤에도 이 문이 같은 발견물로 이어지는지 확인한다.
    if (discovery && !G.Disc.foundByMe(discovery)) {
      var openDoor = entryDoor(c, kind, arg);
      if (openDoor && openDoor.discovery === discovery) {
        try { await G.Disc.find(G.DISC[discovery], 'city', openDoor); } catch (e) { console.error(e); }
      }
    }
    if (kind !== 'gate' && kind !== 'einstein') { try { await C.findInside(c, kind); } catch (e) { console.error(e); } }
    if (G.Osa) { try { await G.Osa.enter(c, kind); } catch (e) { console.error(e); } }   // 모항에서 소꿉친구의 특기 장면 (요리→항구, 의학→여관 …)
    var ok = true;
    // 이야기 모드 「바닷길 노래」의 도입부: 건물에 들어설 때 그 자리의 장면이 일어난다. false 면 장면만 보고 거리로 (js/systems/song.js SS.enter)
    if (G.SongStory && G.SongStory.active() && G.SongStory.enter) { try { ok = (await G.SongStory.enter(c, kind)) !== false; } catch (e) { console.error(e); } }
    if (ok && G.Arslan && G.Arslan.active() && G.Arslan.enter) { try { ok = (await G.Arslan.enter(c, kind)) !== false; } catch (e) { console.error(e); } }   // 「돌아오는 배의 값」의 도입부: 조선소·도서관·항구의 장면 (js/systems/arslan.js AR.enter)
    try { if (ok && B.enter) ok = (await B.enter(c, arg)) !== false; } catch (e) { console.error(e); }
    busy = false;
    if (await guideToInn()) return;
    if (!ok) { if (cur && G.Game.scene === C) C.main(); return; }
    if (cur && G.Game.scene === C) C.menu();
  };
  /** 건물에 들어갔을 때: 이 도시의 발견물(예술품·건축·명물)을 찾는다. 성문은 나가는 길이라 빼고, 어느 건물이든 처음 들어간 곳에서 눈에 띈다 */
  C.findInside = async function (c, kind) {
    // 함대에 있는 그 시대 작가(항해사)의 작품: 같이 다니는 동안 보여 준다
    var S0 = S(); var TV = C.B.tavern; if (G.Disc.checkPerson && TV && TV.artWorks) for (var k = 0; k < S0.mates.length; k++) { var md = G.MATE[S0.mates[k].id]; if (md && G.Disc.checkPerson(md.id).length) await TV.artWorks(md); }
    var ds = G.Disc.checkCity(c.id, kind);
    for (var i = 0; i < ds.length; i++) {
      if (!(G.Scenes.hasReveal && G.Scenes.hasReveal(ds[i]))) await C.mate(U.pick(['제독, 이것 좀 보십시오! ', '제독, 저쪽을 보십시오! ']) + '소문으로만 듣던 ' + U.eul(ds[i].name).replace(ds[i].name, '「' + ds[i].name + '」') + ' 이 눈으로 보게 되다니...');
      await G.Disc.find(ds[i], 'city');
    }
  };
  /** 도시 안 건물 발견물을 눌렀을 때: 그 앞으로 걸어가 바라보고 발견한다 */
  C.lookAt = async function (id) {
    if (busy || UI.busy()) return;
    var d = G.DISC[id], c = C.city();
    if (!d || !c) return;
    var venue = C.buildings(c).find(function (b) { return b.discovery === id; });
    if (venue && !G.Disc.mirageNow(d)) return C.visit(venue.kind, venue.arg);
    if (d.chainStudy && d.city === c.id && !G.Disc.foundByMe(id) && !G.Disc.needMet(d)) {
      UI.toast(G.Disc.studyReady(d) ? G.Disc.hintText(d) : '실마리가 될 발견을 먼저 찾아야 합니다.', 'scroll');
      return;
    }
    if (G.Disc.foundByMe(id)) { UI.toast('「' + d.name + '」 — 이미 찾은 곳이다.', 'star'); return; }
    if (!G.Disc.hasFieldClue(d)) { UI.toast('이곳을 조사하려면 먼저 단서를 얻어야 합니다.', 'scroll'); return; }
    if (!G.Disc.isBuilding(d) || d.city !== c.id || !(G.Disc.inTown ? G.Disc.inTown(d) : G.Disc.built(d))) return;   // 신기루는 이번 입항에 떴을 때만
    busy = true;
    try {
      if (G.Town.active() && !G.Town.hidden() && G.Town.focusMark) await G.Town.focusMark(id);
      if (!(G.Scenes.hasReveal && G.Scenes.hasReveal(d))) await C.mate(U.pick(['제독, 저 건물을 보십시오! ', '제독, 가까이 와서 보니 ']) + '소문으로만 듣던 「' + d.name + '」입니다.');
      var mir = G.Disc.mirageNow && G.Disc.mirageNow(d);
      var got = await G.Disc.find(d, 'city');
      if (got && mir && G.Town.active() && !G.Town.hidden() && G.Town.vanish) await G.Town.vanish(id);   // 신기루였던 미래의 건물이 거리에서 흩어져 사라진다
    } catch (e) { console.error(e); }
    busy = false;
    if (G.Game.scene === C && !cur) C.main();
  };
  /** 거리를 걷는 마을 사람을 눌렀을 때: 제독이 다가가 말을 건다 (js/systems/streetfolk.js) */
  C.chatFolk = async function (f) {
    if (busy || UI.busy() || !f || !G.StreetFolk) return;
    var c = C.city(); if (!c) return;
    var clues = Object.keys(S().hints).length;
    busy = true;
    try {
      // 고양이·개는 누른 순간 작게 운다. 다가간 뒤 대화창이 열릴 때까지 기다리지 않는다.
      if (f.animal && G.Audio && (f.type === 'cat' || f.type === 'dog')) G.Audio.sfx(f.type);
      f.state = 'talk';
      if (G.Town.active() && !G.Town.hidden() && G.Town.approach) await G.Town.approach(f);
      await G.StreetFolk.talk(f, c);
      if (!f.animal) G.CityWork.streetTalk();
    } catch (e) { console.error(e); }
    f.state = 'idle'; f.timer = U.rf(1, 2.5);
    busy = false;
    if (G.Game.scene === C && !cur && Object.keys(S().hints).length !== clues) C.main();
    else G.Game.refreshHud();
  };
  function buildingTitle(B, c, arg) {
    return cur && cur.name || (typeof B.title === 'function' ? B.title(c, arg) : B.title);
  }
  C.menu = function () {
    if (!cur) return;
    var c = C.city(), B = cur.B, arg = cur.arg;
    UI.clearScreen();
    var items = B.menu(c, arg).filter(Boolean).map(function (it) {
      return { label: it.label, icon: it.icon, sub: it.sub, tipOnly: it.tipOnly, dim: it.dim, cost: G.CityWork.note(cur.kind, it), onClick: function () { return C.run(it.onClick, it); } };
    });
    var title = buildingTitle(B, c, arg);
    if (G.CityWork.business(cur.kind).night) title += ' · 야시장';
    var host = B.resident && B.resident(c, arg);
    if (host && host.courtshipSex) {
      var talk = G.Residents.talkCommand(c, host);
      talk.cost = G.CityWork.cost('chat');
      items.push(talk);
    }
    items.push({ label: B.exitLabel || U.j(title, '을/를') + ' 나온다', icon: 'boot', exit: true, onClick: function () { return C.run(function () { return C.leave(); }); } });
    UI.cmdMenu(title, B.sub ? B.sub(c, arg) : '', items, { top: 72, shortcuts: true, building: true, home: B === C.B.home, cityName: c.name, help: B.help && B.help(c, arg) });
    if (B.panel) { var pn = B.panel(c, arg); if (pn) UI.add(pn); }
    if (host) UI.add(G.Residents.panel(host, host.name, function () { return G.Residents.talk(c, host); }));
    // 어느 건물에서든 구석의 책 아이콘으로 수첩을 열고, 닫으면 이 메뉴로 돌아온다.
    var notebook = U.el('button', 'btn bld-notebook', G.icon('book'));
    notebook.type = 'button';
    notebook.title = '항해 수첩';
    notebook.setAttribute('aria-label', '항해 수첩 열기');
    notebook.onclick = function (e) {
      e.stopPropagation(); notebook.blur();
      C.run(function () { return G.Info.open(); });
    };
    UI.add(notebook);
    UI.keyHint(notebook, 'notebook');
  };
  // 창과 대화를 모두 닫은 뒤 부관이 숙소로 데려간다. 여관이 없는 작은 항구에서는 임시 숙소만 쓴다.
  async function guideToInn() {
    if (busy || !G.CityWork.tired() || !G.Game.daysUntilStop()) return false;
    var s = S(), c = C.city(), hasInn = C.buildings(c).some(function (b) { return b.kind === 'inn'; });
    var free = !hasInn || s.player.gold < R.innCost(c);
    busy = true;
    try {
      await C.mate('제독, 피로가 ' + Math.round(s.fleet.fatigue) + '%입니다. ' +
        (hasInn ? '여관으로 모시겠습니다.' : '이곳엔 여관이 없어 임시 숙소를 마련했습니다.') +
        (free ? ' 오늘은 방값 걱정 없이 하룻밤 쉬십시오.' : ' 하룻밤 쉬십시오. 방값은 금화 ' + R.innCost(c) + '닢입니다.'));
      if (S() !== s || G.Game.scene !== C || G.Game.timeStopped()) return true;
      if (cur && cur.kind !== 'inn' && cur.B.leave) await cur.B.leave(c, cur.arg);
      if (S() !== s || G.Game.scene !== C) return true;
      UI.clearScreen();
      if (G.Town.active()) G.Town.hidden(true);
      cur = { kind: 'inn', B: C.B.inn, t: ++token, room: ['inn', c, ''] };
      streetRunning = false;
      doors = null;
      showClockState();
      await G.Img.preload([C.interiorKeys('inn', c, '')], 1500);
      if (S() !== s || G.Game.scene !== C) return true;
      G.Game.setScene(C.interior('inn', c, ''));
      if (G.Audio && G.Audio.setPlace) G.Audio.setPlace('inn');
      await C.B.inn.stay(c, { escorted: true, free: free });
    } catch (e) { console.error(e); }
    finally { busy = false; }
    if (G.Game.scene === C && S() === s) {
      if (hasInn && cur && cur.kind === 'inn' && !G.Game.timeStopped()) C.menu();
      else C.main();
    }
    return true;
  }

  // 문을 나가거나 수첩을 여는 동작에는 업무가 없다.
  C.run = async function (fn, item) {
    if (busy || UI.busy()) return;
    busy = true;
    var t = cur ? cur.t : -1, s = S();
    try { await G.CityWork.run(cur && cur.kind, item, fn); }
    catch (e) { console.error(e); UI.toast('뜻밖의 문제로 하던 일을 마치지 못했습니다', 'info'); }
    finally {
      busy = false;
      if (G.Game.scene === C && s === S()) {
        G.Game.refreshHud();
        if (!await guideToInn() && cur && cur.t === t) C.menu();
      }
    }
  };
  C.leave = async function () {
    var B = cur && cur.B;
    if (B && B.leave) await B.leave(C.city(), cur.arg);
    if (G.Audio && cur && cur.kind !== 'gate') G.Audio.sfx('doorClose');   // 건물을 나서며 문을 닫는다 (성문은 문이 아니다)
    cur = null;
    C.main();
  };
  C.current = function () { return cur; };
  /** 건물에 들어가는 중이거나 메뉴의 일을 하는 중인가 (튜토리얼 진행기가 끼어들 때를 본다) */
  C.isBusy = function () { return busy; };

  // ---------------------------------------------------------------- prologue
  C.prologue = async function (c) {
    var s = S(), p = s.player;
    var fm = s.mates.filter(function (m) { return m.role === 'first'; })[0], mate = (fm && G.MATE[fm.id]) || G.MATE.rocco;   // 첫 부관 — 루카, 조선 제독은 역관 김서진 (G.NATIONS.mate)
    var N = R.myNation ? R.myNation() : null;
    var home = G.CITY_DATA[p.home];
    var sp = G.Scenes.mateSpeaker('first');
    await UI.say(U.fmtDate(s.date) + ', ' + home.name + '.\n항구에는 아침 안개가 걷히고, 갈매기 소리 사이로 뱃사람들의 외침이 들려온다.', {});
    await UI.say('제독! 드디어 오셨군요. ' + mate.name + '입니다. 오늘부터 부관으로서 제독을 모시게 되었습니다.\f' +
      '우리 배 ' + s.fleet.ships.map(function (sh) { return '「' + sh.name + '」호'; }).join('와 ') + U.jx(s.fleet.ships[s.fleet.ships.length - 1].name + '호', '은/는') + ' 항구에 정박해 있습니다. 선원 ' + s.fleet.crew + '명, 식량과 물은 ' + R.daysOfFood() + '일치를 실어 두었습니다.', sp);
    await C.me(mate.id === 'rocco' ? '수고했네, 루카. 앞으로 잘 부탁하네.' : '수고했네, ' + ((N && N.mateCall) || mate.name) + '. 앞으로 잘 부탁하네.');
    await UI.say('제독, 이 넓은 세상에는 아직 아무도 본 적 없는 곳과 물건이 가득하다고 합니다.\f' +
      '도서관의 책이나 술집의 소문에서 단서를 모으십시오. 그 단서를 왕궁이나 귀족 저택의 후원자에게 제안하면 모험 자금을 받을 수 있습니다.\f' +
      '계약을 맺은 뒤 목적지를 찾아내 기한 안에 보고하면, 사례금과 함께 이름을 떨치게 될 겁니다. 명성이 높아지면 더 큰 후원자도 만나 주겠지요.\f' +
      '돈이 궁하면 교역소에서 싸게 사서 다른 항구에 비싸게 파는 것도 방법입니다. 출항하실 때는 항구에서 보급을 잊지 마십시오.', sp);
    await UI.say('자, 무엇부터 하시겠습니까? 제독의 명령만 기다리겠습니다.', sp);
    s.flags.prologue = true;
    G.State.markIntroSeen();
  };

  // ---------------------------------------------------------------- entry refusal (called from sea when entering)
  /** returns null if free to enter, else {reason, text, bribe} */
  /** 이 도시가 막는 까닭 {reason, text, bribe} 또는 null — 작위·사절이면 들어갈 수 있다 (C.entryWelcome · js/systems/sneak.js SN.welcome) */
  C.entryCheck = function (c) {
    var b = entryBlock(c);
    if (b && G.Sneak && G.Sneak.welcome && G.Sneak.welcome(c, b)) return null;
    return b;
  };
  /** 막혔을 도시에 작위·사절로 들어갈 때 수비병의 말 {kind, realm, title, text} 또는 null */
  C.entryWelcome = function (c) { var b = entryBlock(c); return b && G.Sneak && G.Sneak.welcome ? G.Sneak.welcome(c, b) : null; };
  function entryBlock(c) {
    var s = S(), own = R.cityOwner(c);
    var ottoman = s.player.nation === 'OT' || !!s.arslan;
    var jp = !ottoman && G.Sakoku && G.Sakoku.entryBlock(c); if (jp) return jp;
    if (s.player.notoriety >= 60 && R.isHomeNation(c)) return { reason: 'wanted', text: '너 같은 악당을 마을에 들여보낼 수는 없다!!' };
    if (G.Conquest && G.Conquest.holding(c)) return null;   // 점령지는 예전의 외국인 출입 금지를 거두지만 수배 규칙은 유지한다
    // 이슬람 성지·내륙·지중해 이슬람 도시는 이슬람 왕조가 다스리는 동안 이교도를 막는다 (js/systems/sneak.js G.Sneak)
    var SN = G.Sneak, zone = SN ? SN.islamZone(c) : (c.flags.indexOf('H') >= 0 ? 'holy' : null), pass = SN ? SN.hasPass(c) : false;
    // 오스만 제독은 현재 교황청·신성로마제국이 다스리는 곳에서만 통행 허가가 필요하다.
    if (ottoman) {
      var realm = SN && SN.realmOf(own), fee = G.BALANCE.sneak.ottomanFee;
      if (pass || !realm || (realm.id !== 'PAPAL' && realm.id !== 'HRE')) return null;
      return { reason: 'ottoman', text: '이곳은 ' + realm.name + '의 관할이다. 오스만 제국에서 왔다면 통행 허가를 보여라.', bribe: fee.base + c.size * fee.perSize };
    }
    if (c.id === 78 && own === '맘루크 왕조') zone = null;   // 베네치아 등 지중해 상인에게 열린 맘루크 교역항
    if (zone && R.heroFaith && R.heroFaith() === 'I') zone = null;   // 이슬람을 믿는 제독(오스만)은 이교도가 아니다 — 성지·내륙·지중해의 이슬람 도시가 열려 있다 (2026-11-24)
    if (zone === 'holy' && (!SN || SN.islamRuled(c, own))) return { reason: 'holy', text: '이교도는 이 성스러운 도시에 들어올 수 없다.' };
    if (zone && zone !== 'holy' && SN.islamRuled(c, own) && !pass) return { reason: 'islam', zone: zone, text: zone === 'med' ? '이교도의 배는 이 항구에 들어올 수 없다. 돌아가라!' : '이교도는 이 성문을 지날 수 없다. 썩 물러가라!', bribe: 1200 + c.size * 600 };
    if (c.flags.indexOf('X') >= 0 && !(s.flags.mingTrade) && !pass && s.player.nation !== 'KR' && !(G.Gyeonwoo && G.Gyeonwoo.letIn(c))) return { reason: 'closed', text: '외국인은 들어올 수 없다.', bribe: 2400 + c.size * 800 };
    // 토르데시야스 조약(1494.6.7~): 상대 왕실 반구의 상대 왕실 항구는 함대를 들이지 않는다 (js/systems/treaty.js — 동북아시아·유럽은 조약 밖)
    var tb = G.Treaty ? G.Treaty.entryBlock(c, own) : null;
    if (tb && !pass) return tb;
    return null;
  }
  /** interactive handling; returns true if allowed in */
  C.handleEntry = async function (c) {
    var chk = C.entryCheck(c), s = S();
    var guard = { name: c.name + ' 수비병', portrait: A.withImg(A.npcSpec('guard' + c.id, 'soldier', G.Img.folkStyle(c)), G.Img.chain.npc('guard', c)), lang: C.langLv(c), li: c.lang };
    if (!chk) {
      // 작위·사절로 들어간다: 처음에는 수비병이 의심하다가 알아보는 말 · 다음부터는 짧게 알린다
      var wel = C.entryWelcome ? C.entryWelcome(c) : null;
      if (wel) {
        var seen = s.flags.nobleIn || (s.flags.nobleIn = {}), key = wel.kind + ':' + (wel.kind === 'title' ? wel.realm.id + wel.title.n : wel.task.to);
        if (seen[c.id] !== key) { seen[c.id] = key; await UI.say(wel.text, guard); }
        else UI.toast(wel.kind === 'title' ? G.Court.fullName(wel.title) + ' — 수비병이 길을 비켜 섰다' : '사절의 신표 — 수비병이 길을 열었다', wel.kind === 'title' ? 'crown' : 'scroll', 3200);
      }
      return true;
    }
    await UI.say(chk.text + (G.Sneak && G.Sneak.wrongTitle ? G.Sneak.wrongTitle(c, chk) : ''), guard);   // 다른 나라의 작위는 소용없다
    for (;;) {
      var opts = [];
      if (chk.bribe) opts.push({ label: '교섭한다', value: 'talk' });
      var sch = G.Sneak ? G.Sneak.chance(c, chk.reason) : null;
      var outfit = sch && sch.dz ? G.ITEM[sch.dz].name + (sch.cloak ? '·망토' : R.itemCount(sch.dz) > 1 ? ' ×' + R.itemCount(sch.dz) : '') : '';
      if (sch && sch.blocked) opts.push({ label: '잠입 불가 (' + sch.missing.join('·') + ' 필요)', value: 'sneak', dis: true });
      else opts.push({ label: '잠입한다' + (sch ? ' (가망 ' + Math.round(sch.p * 100) + '%' + (outfit ? ' · ' + outfit : '') + ')' : ''), value: 'sneak' });
      if (chk.reason !== 'holy') opts.push({ label: '공격한다', value: 'attack' });
      if (G.Conquest && !G.Conquest.block(c)) opts.push({ label: '도시 점령 (성문 공격과 별개)', value: 'occupy' });
      opts.push({ label: '떠난다', value: 'leave' });
      var v = await C.mateAsk(sch && sch.blocked ? sch.blocked : '제독, 어떻게 할까요?', opts);
      if (v == null || v === 'leave') { await C.mate('할 수 없군요. 포기합시다.'); return false; }
      if (v === 'talk') {
        if (C.langLv(c) === 0) { await C.mate('말이 통하지 않아서 교섭할 수 없습니다.'); continue; }
        var cost = Math.round(chk.bribe * (1.15 - R.skill('speech') * 0.1));
        if (G.Hell) cost = G.Hell.cost(cost);   // 헬: 교섭 비용 ×
        var ok = await UI.confirm('수비대장에게 금화 ' + U.num(cost) + '닢을 건네고 교섭하겠습니까?', '건넨다', '그만둔다');
        if (!ok) continue;
        if (s.player.gold < cost) { await C.mate('제독, 금화가 모자랍니다!'); continue; }
        s.player.gold -= cost;
        var gOk = U.chance(0.55 + R.skill('speech') * 0.12 + C.langLv(c) * 0.05); if (G.Growth) G.Growth.persuade(gOk, gOk ? '설득 경험 — 수비대장과의 교섭' : null);
        if (gOk) {
          if (G.Outcome) await G.Outcome.show('win', { title: '교섭 성공!', sub: c.name + '의 수비대장이 금화를 받고 길을 열었다' });   // 결과 연출 (js/ui/outcome.js)
          await C.mate('교섭에 성공했습니다. ' + c.name + '에 들어갈 수 있습니다.');
          if (G.Sneak) { G.Sneak.givePass(c); await C.mate('통행 허가는 ' + ((G.BALANCE.sneak || {}).passDays || 365) + '일 동안 쓸 수 있습니다.'); } else s.flags['pass' + c.id] = U.dateNum(s.date);
          return true;
        }
        if (G.Outcome) await G.Outcome.show('lose', { title: '교섭 실패…', sub: '수비대장은 금화만 챙기고 고개를 저었다' });
        await C.mate('교섭에 실패했습니다... 돈만 날렸군요.'); continue;
      }
      if (v === 'sneak') {
        // 잠입: 부관이 가망과 까닭(변장·말·화술·동료·악명)을 보여 주고, 성문에서 한 번 판정한다 (js/systems/sneak.js)
        var ch = G.Sneak ? G.Sneak.chance(c, chk.reason) : { p: 0.3 + R.skill('speech') * 0.05 + (C.langLv(c) >= 2 ? 0.15 : 0), dz: null };
        if (ch.blocked) { await C.mate(ch.blocked); continue; }
        if (G.Sneak && !(await UI.confirm(G.Sneak.html(c, ch), '잠입한다', '그만둔다', '잠입 — ' + c.name))) continue;
        // 국기는 「변장」이 아니라 「달았다」, 조사는 받침에 맞춰 (터번으로·명나라 옷으로 / ○○로) (QA 2026-10-23)
        if (ch.dz) { var dzn = ch.cloak ? '터번과 망토' : G.ITEM[ch.dz].name; UI.toast(ch.dz === 'flag_pt' || ch.dz === 'flag_es' ? dzn + U.jx(dzn, '을/를') + ' 달았다' : dzn + U.jx(dzn, '으로/로') + ' 변장했다', 'feather'); }
        if (U.chance(ch.p)) {
          if (G.Outcome) await G.Outcome.show('sneak_ok', { sub: c.name + '에 몰래 들어갔다' });   // 결과 연출: 발끝으로 경비 곁을 지나간다
          await C.mate(ch.cloak ? '터번과 망토 덕분에 눈에 띄지 않고 들어왔습니다.' : ch.dz === 'turban' ? '터번 덕분에 아무도 우리를 의심하지 않았습니다. 제독, 이교도라는 것이 드러나지 않게 조심하십시오.' : ch.dz === 'mingrobe' ? '명나라 옷 덕분에 관리들이 우리를 그 고장 상인으로 여겼습니다. 제독, 말을 아끼십시오.'
            : ch.dz === 'flag_pt' || ch.dz === 'flag_es' ? G.ITEM[ch.dz].name + ' 덕분에 항구 관리들이 우리를 ' + (ch.dz === 'flag_pt' ? '포르투갈' : '에스파냐') + ' 배로 여겼습니다. 제독, 우리 나라 말은 삼가십시오.' : '제독, 조심하십시오. 몰래 들어가는 데 성공했습니다.');
          s.flags.sneaking = c.id; return true;
        }
        if (G.Outcome) await G.Outcome.show('sneak_fail', { sub: c.name + '의 경비에게 들키고 말았다' });   // 결과 연출: 등불에 비쳐 두 손을 든다
        await UI.say('침입자다! 잡아라!!', guard);
        var lost = G.Sneak ? G.Sneak.caught(c, ch) : null;   // 쓴 변장 도구 하나를 불태운다 (여러 개면 남은 것을 다음에 쓴다)
        if (lost) {
          await UI.say('이 수상한 ' + lost.name + U.jx(lost.name, '은/는') + ' 당장 불태워 버려라!\n(' + lost.name + ' 하나가 불타 없어졌다' + (lost.left ? ' — 남은 것 ' + lost.left + '개' : '') + ')', guard);
          if (lost.left) await C.mate('아직 ' + lost.name + U.jx(lost.name, '이/가') + ' ' + lost.left + '개 남았습니다. 다음에 다시 써 볼 수 있습니다.');
        }
        if (U.chance(0.5)) { await C.mate('제독, 무사하셨습니까! 여기는 위험하니 포기합시다.'); return false; }
        var fine = Math.floor(s.player.gold * 0.5);
        s.player.gold -= fine; s.player.notoriety += 3;
        await UI.say('벌금형 또는 추방을 명한다. 목숨을 구한 것을 감사히 여겨라.\n(금화 ' + U.num(fine) + '닢을 빼앗겼다)', guard);
        return false;
      }
      if (v === 'occupy' && G.Conquest) return G.Conquest.assault(c);
      if (v === 'attack') {
        var sure = await UI.confirm('정말로 ' + c.name + U.j(c.name, '을/를').slice(c.name.length) + ' 공격하겠습니까? 악명이 크게 오릅니다.', '공격한다', '그만둔다');
        if (!sure) continue;
        var keepParty = s.loc.party;
        s.loc.party = Math.max(1, s.fleet.crew);
        var res = await G.Scenes.land.landBattle(c.name + ' 수비대', 20 + c.size * 25, false, { kind: 'garrison', guns: true, cityId: c.id });
        if (keepParty != null) s.loc.party = keepParty; else delete s.loc.party;
        s.player.notoriety += 10;
        if (res === 'win') { await C.mate('마을을 공략했습니다. 이것으로 마을에 들어갈 수 있습니다.'); return true; }
        await C.mate('만만치 않군요. 제독, 일단 퇴각합시다.'); return false;
      }
    }
  };
})(window.G = window.G || {});
