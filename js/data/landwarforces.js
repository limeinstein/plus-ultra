/* 전장의 지역과 해에 맞춰 수비대·마을 전사·도적을 편성한다. 게임과 부대 도감이 함께 쓰는 자료다. */
(function (G) {
  'use strict';
  var K = G.BALANCE.landwar, C = K.localArmy, forces = G.LandForces = {};
  var profiles = forces.profiles = {};
  // 앞에서부터 필요한 수만큼 뽑은 뒤 근접 부대가 앞으로 간다.
  // p 창, b 활, s 칼, g 총, c 포, h 기병, a 기마궁수, t 투척, x 쇠뇌
  function army(key, style, captain, spear, bow, city, field, gun, deputy) {
    profiles[key] = { style: style, captain: captain, spear: spear, bow: bow, city: city, field: field, gun: gun, deputy: deputy };
  }
  army('iberia','ib','성채 대장','장창병','석궁병','pgpscgpgp','sxpsgxpgg','화승총병','장창대장');
  army('weurope','ne','용병대장','장창 용병','쇠뇌수','pgxpcgsgp','pxsgpxsgp','총사대','호위대장');
  army('eeurope','gr','기병대장','변경 창병','궁기병','pgphcghpg','hapsghpga','수비 총병','기마대장');
  army('russia','ru','요새 대장','도끼창병','초원 궁수','pgpgchpgp','hbpghpgpg','화승총병','근위대장');
  army('ottoman','tr','성문대장','궁정 창병','궁정 궁수','sgpgcbpgs','sbpghabgp','술탄 총병','친위대장');
  army('persia','pe','기마 장군','왕실 창병','기마궁수','papbasbpa','habpabaph','왕실 총병','호위 무사');
  army('afghan','st','초원 대장','고개 창병','기마궁수','pabphaaba','ahpbahaba','산악 총병','기마대장');
  army('india','in','성주','장창병','장궁병','pbspbbppb','sbpbpbbsb','무굴 총병','호위대장');
  army('thai','se','왕궁 장군','왕궁 창병','왕궁 궁병','pbppbbpbp','pbbpsbbpb','왕실 총병','근위대장');
  army('vietnam','se','성문 장수','대월 창병','대월 궁병','pbpbbppbb','pbbpbbsbp','대월 총병','궁수대장');
  army('china','cn','수성 장군','장창병','장궁병','pbxpbbppb','pbbpsbpbb','화총병','부장');
  army('korea','kr','병마절도사','장창병','각궁병','pbpbbpbpb','pbbpbpbbp','조총병','군관');
  army('japan','jp','성주','아시가루 창병','장궁병','pbpsbbpbp','sbbppbsbb','철포병','무사대장');
  army('malay','se','성채 대장','해협 창병','해협 궁병','pbspbpbbs','sbpbbpsbp','해협 총병','수비 장교');
  army('java','se','왕궁 대장','왕실 창병','자바 궁병','pbpsbpbbp','pbbpsbpbb','자바 총병','궁정 무사');
  army('moluccas','se','군도 대장','섬 창병','섬 궁병','pbppbbpsb','pbbpbpbbs','군도 총병','항구 대장');

  // 추장과 주술사는 같은 지휘부에 선다. 주술사는 독립된 사기를 쓰며, 지역마다 초상과 특기가 다르다.
  function clan(key, style, chief, shaman, spear, bow, city, field, faces, rite, effect) {
    army(key, style, chief, spear, bow, city, field, '화승총병', shaman);
    var p = profiles[key];
    p.faces = faces;
    p.rite = { name: rite, kind: effect };
  }
  clan('wafrica','af','황금 추장','숲 주술사','방패 창병','숲 궁병','pbppbbppb','pbbpbbpbp',['folk_akan','elder'],'숲의 약초','heal');
  clan('sahel','af','사헬 추장','별 주술사','사헬 창병','사막 궁병','pbppbppbb','pbpbpbpbb',['folk_fulani','priest'],'모래바람','guard');
  clan('congo','af','강의 추장','강 주술사','강변 창병','밀림 궁병','pbpbppbbp','pbbpbpbbp',['folk_mbuti','grandmother'],'큰강의 북','spears');
  clan('ethiopia','af','고원 추장','산 주술사','고원 창병','고원 궁병','pbpppbpbb','pbpbbppbp',['folk_oromo','scholar'],'고원의 매','arrows');
  clan('swahili','sw','해안 추장','물결 주술사','해안 창병','해안 궁병','pbbppbppb','pbbpbbppb',['folk_maasai','elder'],'밀물의 장막','guard');
  clan('mexico','az','독수리 추장','해 주술사','근위 창병','호수 궁병','pbpppbbpb','pbpbpbppb',['king','priest'],'태양의 북','spears');
  clan('maya','az','옥빛 추장','비 주술사','마야 창병','숲 궁병','pbppbbpbp','pbbpbpbbp',['captain','elder'],'단비의 노래','heal');
  clan('caribbean','az','섬 추장','바람 주술사','섬 창병','해안 궁병','pbbpbppbp','pbbpbbpbp',['native','grandmother'],'무역풍','arrows');
  clan('andes','an','태양 추장','산령 주술사','산악 창병','산악 궁병','pbtppbbpb','pbtbppbbp',['king','priest'],'바위의 수호','guard');
  clan('amazon','az','밀림 추장','잎 주술사','강변 창병','밀림 궁병','pbbpbbppb','pbbpbbpbb',['soldier','scholar'],'우림의 숨결','heal');
  clan('woodland','na','숲 추장','솔숲 주술사','숲 창병','삼림 궁병','pbppbbpbb','pbbpbbppb',['king','elder'],'솔바람','arrows');
  clan('plains','na','들판 추장','들 주술사','초원 창병','초원 궁병','pbppbppbp','pbpbppbbp',['captain','priest'],'들소의 울림','spears');
  clan('pueblo','na','절벽 추장','샘 주술사','절벽 창병','절벽 궁병','pbbppbbpp','pbbpbpbbb',['native','grandmother'],'샘물의 축복','heal');
  clan('northwest','na','해협 추장','안개 주술사','해협 창병','해협 궁병','pbppbpbbp','pbpbbpbpb',['soldier','scholar'],'해무의 장막','guard');
  // 마그레브와 나일강은 오스만 문화권의 풍경을 쓰되 북아프리카 부대를 따로 둔다.
  clan('maghreb','is','사막 추장','샘터 주술사','오아시스 창병','사막 궁병','pbppbbppb','pbbppbppb',['king','elder'],'사막의 샘','heal');
  clan('nile','is','나일 추장','갈대 주술사','강변 창병','나일 궁병','pbbppbppb','pbbpbbpbp',['captain','priest'],'강바람','arrows');
  profiles.maghreb.land = profiles.nile.land = 'ottoman';
  profiles.maghreb.name = '마그레브';
  profiles.nile.name = '나일강';
  profiles.maghreb.town = '튀니스';
  profiles.nile.town = '카이로';
  army('maori','na','요새 족장','장창 전사','투창 전사','ptpsptptp','pttpspttp','해안 총병','전사 대장');
  army('polynesia','na','군도 족장','섬 창병','투창 전사','ptpspttps','pttpsptst','군도 총병','선단 대장');
  army('micronesia','na','섬 족장','산호 창병','투석 전사','ptppttppt','pttpttptp','섬 총병','호위 대장');
  army('papua','na','강변 족장','밀림 창병','밀림 궁병','pbppbppbb','pbbpbbpbp','강변 총병','사냥 대장');
  army('australia','na','들판 족장','사냥 창병','부메랑 전사','ptpptptpt','pttpttptt','해안 총병','사냥 대장');

  // 사냥과 다른 사건이 쓰는 기존 지역표는 그대로 두고 전장 경계만 좁혀 잡는다.
  forces.regionAt = function (lon, lat) {
    if (lon >= -26 && lon <= -17 && lat >= 13 && lat < 18) return 'wafrica';
    if (lon >= -18 && lon <= 20 && lat >= 18 && lat < 25) return 'sahel';
    if (lon >= -14 && lon < 23 && lat >= 25 && (lat < 36 || (lon >= -2 && lon <= 12 && lat < 37.4))) return 'maghreb';
    if (lon >= 23 && lon < 34.5 && lat >= 13 && lat <= 32) return 'nile';
    if (lon >= 110 && lon < 118 && lat >= 21 && lat < 24) return 'china';
    if (lon >= -70 && lon < -64 && lat >= -24 && lat <= -15) return 'andes';
    return G.LANDWAR_ART.regionOf(lon,lat);
  };
  function portrait(style, role) {
    if (role.indexOf('folk_') === 0) return 'portraits/folk-african-men/' + role;
    if (role === 'elder' || role === 'grandmother') return 'portraits/street-folk/' + role + '_' + style;
    return 'portraits/npc-roles/' + style + '/' + role;
  }
  var types = {
    p: ['pike','pike','spear'], b: ['missile','bow','bow'], s: ['blade','blade','sword'],
    g: ['missile','musket','gun'], c: ['art','cannon','cannon'], h: ['cav','horse','lance'],
    a: ['horsearcher','mountedBow','bow'], t: ['missile','bow','sling'], x: ['missile','bow','crossbow']
  };
  var throwing = { maori:'javelin', polynesia:'javelin', australia:'boomerang' };
  function troop(code, p, region) {
    var t = types[code], names = { p:p.spear, b:'궁병', s:'검병', g:p.gun, c:'포대', h:'경기병', a:'기마궁수', t:'투석병', x:'쇠뇌수' };
    if (p.field.includes('t') && region !== 'andes') names.t = p.bow;
    else if (!['iberia','weurope','persia','afghan','eeurope'].includes(region)) names.b = p.bow;
    if (region === 'iberia' || region === 'weurope') names.x = p.bow;
    return { name:names[code], cls:t[0], pow:C.power[t[1]], look:code === 'a' ? 'bow' : code === 'h' ? 'cav' : t[1],
      weapon:code === 't' ? throwing[region] || t[2] : t[2] };
  }
  function elite(region, late) {
    if (region === 'maghreb' || region === 'nile') {
      var north = troop(region === 'maghreb' ? 'p' : 'b', profiles[region],region);
      north.name = region === 'maghreb' ? '사막 호위대' : '강변 궁수대';
      north.pow = C.power.elite;
      north.special = { name:north.name, cls:north.cls, look:region === 'maghreb' ? 'm' : 'r', local:true, desc:'강한 지역 호위대' };
      return north;
    }
    var s = G.LANDWAR.SPECIAL[region];
    if (!late && (region === 'china' || region === 'vietnam')) {
      s = { name:region === 'china' ? '명 궁수대' : '대월 궁수대', cls:'missile', pow:s.pow, look:'r', ability:'volley', desc:'궁병이 일제히 활을 쏜다.', early:true };
    }
    var code = { pike:'p', blade:'s', cav:'h', horsearcher:'a', elephant:'h', art:'c', missile:'b' }[s.cls];
    if (!s.early && ['ottoman','russia','china','vietnam'].includes(region)) code = 'g';
    if (['andes','micronesia','australia'].includes(region)) code = 't';
    var u = troop(code, profiles[region], region);
    if (region === 'java' || region === 'moluccas') u.weapon = 'blowpipe';
    return Object.assign(u, { name:s.name, cls:s.cls, pow:s.pow, special:s });
  }
  function rite(spec) {
    var k = C.shaman[spec.kind], pct = Math.round(Math.abs(k-(spec.kind === 'heal' ? 0 : 1))*100) + '%';
    var desc = { heal:'살아 있는 부대의 손실 ' + pct + ' 회복', guard:'이번 차례 받는 피해 −' + pct,
      arrows:'이번 차례 궁병 공격 +' + pct, spears:'이번 차례 창병 공격 +' + pct };
    return { name:spec.name, kind:spec.kind, cost:C.shaman.cost, k:k, desc:desc[spec.kind] };
  }
  function rank(u) { return u.cls === 'art' ? 2 : u.cls === 'missile' || u.cls === 'horsearcher' ? 1 : 0; }
  forces.form = function (e, region, year) {
    var p = profiles[region], city = e.kind === 'garrison', late = year >= C.firearmsFrom;
    var n = Math.max(1, e.n), lead = Math.max(1, Math.round(n * K.leaderShare));
    if (p.rite && !e.noSpecial && n >= C.commandPair) lead = Math.max(C.chiefShare, lead);
    var rest = n - lead, count = Math.min(Math.floor(rest/K.minTroops), Math.max(2, Math.min(Math.round(rest/K.enemyGroup), K.units)));
    if (!count) lead = n;
    var pattern = city ? p.city : p.field;
    var units = pattern.slice(0,count).split('').map(function (code) {
      return troop(code === 'c' && n < K.artillerySize ? 'p' : code, p, region);
    });
    // 원래 총병을 쓰는 유럽·오스만은 연도와 무관하다. 다른 지역은 뒤의 한 자리를 바꾼다.
    if (late && !p.city.includes('g') && count >= C.mixedSlots) units[count-1] = troop('g',p,region);
    if (count && n >= K.eliteSize && !e.noSpecial) {
      var sp = elite(region,late);
      var at = units.findIndex(function (v) { return v.cls === sp.cls && v.weapon === sp.weapon; });
      // 첫 두 부대와 새로 들어온 총병을 남기고 나머지 중 한 자리를 정예에게 준다.
      if (at < 0) at = units.findIndex(function (v,i) { return i >= C.mixedSlots-1 && v.look !== 'musket'; });
      if (at < 0 && !p.rite && sp.cls !== 'missile' && sp.cls !== 'horsearcher') at = 0;
      if (at >= 0) units[at] = sp;
    }
    var pair = p.faces || ['captain','soldier'];
    var deputy = { name:p.deputy, face:portrait(p.style,pair[1]), g:0 };
    if (p.rite && !e.noSpecial) deputy.skill = rite(p.rite);
    var head = { leader:true, name:e.leader || p.captain, cls:'blade', look:e.leaderLook || 'chief',
      pow:e.kind === 'native' ? C.power.chief : C.power.captain, n:lead, face:portrait(p.style,pair[0]),
      deputy:lead > 1 ? deputy : null, clan:!!p.rite };
    units.forEach(function (u,i) { u.n = Math.floor(rest/count) + (i < rest%count ? 1 : 0); });
    units.sort(function (a,b) { return rank(a)-rank(b); });
    head.guard = troop('p',p,region);
    units.push(head);
    units.concat(head.guard).forEach(function (u) { u.n0=u.n; u.side='en'; u.region=p.land || region; u.homeland=region; u.army=e.kind; u.local=true; });
    return units;
  };
})(window.G = window.G || {});
