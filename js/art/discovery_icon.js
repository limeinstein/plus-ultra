/* 발견한 유적·자연 경관을 항해·해도·육상 탐험 지도에 표시하는 투명 미니어처. */
(function (G) {
  'use strict';
  var DI = {};
  G.DiscoveryIcon = DI;

  var COLS = 4, ROWS = 4, BASE = 42;
  var SHEETS = [
    ['map-discoveries/ruins-1', ['carnac', 'stonehenge', 'mycenae', 'delphi', 'knossos', 'pyramid', 'giza', 'kings', 'thebes', 'abusimbel', 'troy', 'ishtar', 'babel']],
    ['map-discoveries/ruins-2', ['persepolis', 'mohenjo', 'angkor', 'yungang', 'qinshi', 'greatwall', 'qianling', 'muryeong', 'bulguksa', 'seokguram', 'munmu', 'fertile', 'borobudur']],
    ['map-discoveries/ruins-3', ['tula', 'nazca', 'tiwanaku', 'poitiers', 'montstmichel', 'stave', 'rusch', 'prester', 'cappadocia', 'edom', 'ur', 'petra', 'brendan']],
    ['map-discoveries/ruins-4', ['cibola', 'ark', 'tajmahal', 'qutb', 'madurai', 'shwedagon', 'konjiki', 'pueblo', 'machupicchu', 'sacsay', 'moai', 'mu', 'ananda']],
    ['map-discoveries/ruins-5', ['muyeol', 'hanging', 'artemis', 'colossus', 'mausoleum', 'zeus', 'barkal', 'mahabodhi', 'nalanda', 'sanchi', 'teotihuacan', 'tikal', 'cahokia', 'dursharrukin', 'theodoric', 'haamonga']],
    ['map-discoveries/ruins-6', ['chichen', 'kamakura', 'samarra', 'brihadeeswarar', 'nanmadol', 'serpentmound', 'haleokeawe', 'rila', 'reykholt', 'xiengthong', 'oxford', 'boudhanath', 'doisuthep', 'himeji', 'escorial', 'neuschwanstein']],
    ['map-discoveries/ruins-7', ['brandenburg', 'hermitage', 'ruhr', 'goldengate', 'amundsen', 'pentagon', 'rushmore', 'threegorges', 'prora', 'cntower', 'hubble', 'iss', 'chengde', 'dogo', 'kasubi', 'ubudiah']],
    ['map-discoveries/ruins-8', ['santamaria', 'haeinsa', 'mireuksa', 'baidinh', 'yonaguni', 'yonggung', 'sarnath', 'goree', 'shaolin', 'anjiqiao', 'qufu', 'wudang', 'ellora', 'khajuraho', 'konark', 'harmandir']],
    ['map-discoveries/ruins-9', ['krak', 'shibam', 'lelu', 'akrotiri', 'gadir', 'atlantis', 'qeswachaka', 'vilcabamba', 'paititi', 'guge', 'skycaves', 'shambhala', 'langya', 'seobul', 'shingu', 'marib']],
    ['map-discoveries/ruins-10', ['shabwa', 'ubar', 'tintagel', 'arthurtomb', 'hvalsey', 'lanseaux', 'mahabali', 'poompuhar', 'dwarka', 'chicomoztoc', 'paquime', 'mesaverde']],
    ['map-discoveries/nature-1', ['pamukkale', 'huangshan', 'uluru', 'canyon', 'monument', 'niagara', 'iguazu', 'gibraltar', 'matterhorn', 'vihren', 'gullfoss', 'eyjafjalla', 'sinai', 'kilimanjaro', 'lengai', 'solomon']],
    ['map-discoveries/nature-2', ['adamspeak', 'flowers', 'kailash', 'machapuchare', 'everest', 'zhangjiajie', 'seongsan', 'nachi', 'fuji', 'reef', 'mapuavaea', 'bermuda', 'youth', 'bluehole', 'barringer', 'redwood']],
    ['map-discoveries/nature-3', ['craterlake', 'devilstower', 'oldfaithful', 'joatinga', 'roraima', 'vinicunca', 'cerrorico', 'torrespaine', 'corryvreckan', 'maelstrom', 'icebergs', 'surtsey', 'sargasso', 'milkysea']],
    ['map-discoveries/nature-4', ['trangan', 'halong', 'pinklake', 'sahara', 'gobi', 'deadsea', 'blacksea', 'serengeti', 'amazon', 'uyuni', 'angelfalls', 'hawaii', 'waikiki', 'mojave', 'moraine', 'guilin']],
    ['map-discoveries/nature-5', ['taishan', 'emeishan', 'huashan', 'wuyishan', 'lushan', 'sanxia', 'hukou', 'qiantang', 'shilin', 'huangguoshu', 'yulong', 'dongting', 'putuo', 'tianchi', 'qinghaihu', 'mingsha']],
    ['map-discoveries/nature-6', ['huoyan', 'yandang', 'manasarovar', 'dallake', 'gangotri', 'chilika', 'jogfalls', 'cedars', 'damavand', 'wadirum', 'socotra', 'rubalkhali', 'azoresridge', 'guatavita', 'penglai', 'tor']],
    ['map-discoveries/nature-7', ['avalon', 'ultimathule', 'hyperborea', 'ramsetu', 'aztlan']],
    ['map-discoveries/new-ruins-1', ['sphinx', 'luxor', 'angkorthom', 'santiago', 'monreale', 'chartres', 'durham', 'utrecht', 'hwaseong', 'sagres', 'burjkhalifa', 'palenque', 'uxmal', 'prambanan', 'taprohm', 'banteaysrei']],
    ['map-discoveries/new-ruins-2', ['preahvihear', 'shwezigon', 'kyaiktiyo', 'sukhothai', 'myson', 'ponagar', 'watphou', 'plainofjars', 'ifugao', 'sanagustin', 'besakih', 'tanahlot', 'trowulan', 'sukuh', 'samye', 'tashilhunpo']],
    ['map-discoveries/new-ruins-3', ['ganden', 'sera', 'drepung', 'sakya', 'kumbum', 'gyantsekumbum', 'karakorumturtle', 'orkhon', 'xanadu', 'deerstone', 'pazyryk', 'arzhan', 'isker', 'sikachi', 'karabalgasun', 'shamanrock']],
    ['map-discoveries/new-ruins-4', ['hegra', 'stcatherine', 'selimiye', 'sumela', 'nemrut', 'hattusa', 'ani', 'philae']],
    ['map-discoveries/new-nature-1', ['kinabalu', 'phongnha', 'toba', 'bromo', 'krakatau', 'mayon', 'chocolatehills', 'phangnga', 'kuangsi', 'tubbataha', 'baikal', 'lenapillars', 'kamgeysers', 'klyuchevskaya', 'yarlung', 'namtso']],
    ['map-discoveries/new-nature-2', ['khovsgol', 'bayanzag', 'belukha', 'oymyakon', 'whitedesert', 'siwa', 'lakevan', 'rasmohammed', 'jebelshams']],
    ['map-discoveries/mystery-ruins-1', ['altamira', 'coavalley', 'menga', 'almendres', 'millares', 'tudons', 'briteiros', 'azahara', 'canchoroano', 'atapuerca', 'lascaux', 'niaux', 'newgrange', 'skarabrae', 'callanish', 'externsteine']],
    ['map-discoveries/mystery-ruins-2', ['biskupin', 'trelleborg', 'alesstenar', 'tanum', 'celsus', 'hypogeum', 'sunuraxi', 'baiae', 'pavlopetri', 'antikythera', 'catalhoyuk', 'camonica', 'varnagold', 'banditaccia', 'meroe', 'tiya']],
    ['map-discoveries/mystery-ruins-3', ['wassu', 'mapungubwe', 'tsodilo', 'gedi', 'laasgeel', 'twyfelfontein', 'igboukwu', 'nok', 'gobeklitepe', 'baalbekstones', 'jerichotower', 'rujmelhiri', 'qumranscrolls', 'nabtaplaya', 'osireion', 'swimmerscave']],
    ['map-discoveries/mystery-ruins-4', ['dilmunmounds', 'atlityam', 'roopkund', 'bhimbetka', 'dholavira', 'barabarcaves', 'elephantacaves', 'edakkal', 'sigiriya', 'ranikivav', 'unakoti', 'hirebenakal', 'caocaotomb', 'sanxingdui', 'mawangdui', 'tunximigul']],
    ['map-discoveries/mystery-ruins-5', ['niuheliang', 'xixiatombs', 'bangudae', 'ganghwadolmen', 'janggunchong', 'jisandong', 'loulan', 'xiaohetomb', 'kharakhoto', 'porbajin', 'arkaim', 'issykkurgan', 'tamgaly', 'shahrisokhta', 'gonurtepe', 'tillyatepe']],
    ['map-discoveries/mystery-ruins-6', ['gunungpadang', 'marospaint', 'niahcave', 'badamegalith', 'tagahouse', 'gwiongwion', 'kabayan', 'banchiang', 'oceo', 'pasemah', 'daisenkofun', 'ishibutai', 'iwafune', 'sannaimaruyama', 'oyustone', 'yoshinogari']],
    ['map-discoveries/mystery-ruins-7', ['kamegaoka', 'hashihaka', 'yoshimihyakuana', 'iwatoyama', 'chavin', 'caral', 'kuelap', 'laventa', 'sagustinstatue', 'teyuna', 'diquis', 'cuevamanos', 'pedrainga', 'povertypoint']]
  ];
  var POS = {};
  // 신규 신기루 32곳은 도시 밖 외관을 별도의 4×4 판 두 장으로 쓴다.
  SHEETS.push(
    ['map-discoveries/mirage-ruins-1', ['bernabeu', 'ponte25abril', 'forthbridge', 'berlintv', 'corinthcanal', 'oceanomonaco', 'bosphorusbridge', 'vicfallsbridge', 'yamoussoukro', 'tablemtn', 'ugandarail', 'suezcanal', 'aswandam', 'azaditower', 'kuwaittowers', 'victoriaterminus']],
    ['map-discoveries/mirage-ruins-2', ['gatewayindia', 'mysorepalace', 'bochinatower', 'baikalrail', 'medeu', 'novosibopera', 'petronas', 'raffles', 'longbien', 'sansebastian', 'tomioka', 'goryokaku', 'akashibridge', 'disneyworld', 'wtc', 'nasajsc']]
  );
  SHEETS.forEach(function (s) { s[1].forEach(function (id, i) { POS[id] = { key: s[0], slot: i }; }); });
  // 기존 4×4 판의 산치 칸 윗부분에는 위 칸(제우스상)의 받침대가 걸쳐 있다.
  // 경계가 겹치지 않는 전용 투명 그림을 쓴다.
  POS.sanchi = { key: 'map-discoveries/sanchi', slot: 0, cols: 1, rows: 1 };
  // 강서대묘는 봉분과 낮은 돌방 입구를 담은 전용 외관을 쓴다.
  POS.gangseo = { key: 'map-discoveries/completion/gangseo', slot: 0, cols: 1, rows: 1 };
  ['westorange', 'monumentrocks', 'kielcanal'].forEach(function (id) {
    POS[id] = { key: 'map-discoveries/completion/' + id, slot: 0, cols: 1, rows: 1 };
  });
  // 흩어진 그리스 성소: 자연 경관과 건축물 각각의 전용 투명 외관.
  ['pergusa', 'hermescave', 'yria', 'heraion', 'hephaistia', 'aretias', 'vesta'].forEach(function (id) {
    POS[id] = { key: 'map-discoveries/completion/' + id, slot: 0, cols: 1, rows: 1 };
  });

  // 바닷길 노래의 첫 항해에서 만나는 두 유적의 전용 지도 외관.
  ['sy_longmen', 'sy_todaiji'].forEach(function (id) {
    POS[id] = { key: 'map-discoveries/completion/' + id, slot: 0, cols: 1, rows: 1 };
  });

  // 2026-10-31 누락 외관 자동 등록 시작
  POS.aurora = { key: "map-discoveries/completion/aurora", slot: 0, cols: 1, rows: 1 };
  POS.maldives = { key: "map-discoveries/completion/maldives", slot: 0, cols: 1, rows: 1 };
  POS.yosemite = { key: "map-discoveries/completion/yosemite", slot: 0, cols: 1, rows: 1 };
  POS.prismatic = { key: "map-discoveries/completion/prismatic", slot: 0, cols: 1, rows: 1 };
  POS.delicatearch = { key: "map-discoveries/completion/delicatearch", slot: 0, cols: 1, rows: 1 };
  POS.bryce = { key: "map-discoveries/completion/bryce", slot: 0, cols: 1, rows: 1 };
  POS.deathvalley = { key: "map-discoveries/completion/deathvalley", slot: 0, cols: 1, rows: 1 };
  POS.mammothcave = { key: "map-discoveries/completion/mammothcave", slot: 0, cols: 1, rows: 1 };
  POS.everglades = { key: "map-discoveries/completion/everglades", slot: 0, cols: 1, rows: 1 };
  POS.fundy = { key: "map-discoveries/completion/fundy", slot: 0, cols: 1, rows: 1 };
  POS.atacama = { key: "map-discoveries/completion/atacama", slot: 0, cols: 1, rows: 1 };
  POS.titicaca = { key: "map-discoveries/completion/titicaca", slot: 0, cols: 1, rows: 1 };
  POS.pantanal = { key: "map-discoveries/completion/pantanal", slot: 0, cols: 1, rows: 1 };
  POS.galapagos = { key: "map-discoveries/completion/galapagos", slot: 0, cols: 1, rows: 1 };
  POS.peritomoreno = { key: "map-discoveries/completion/peritomoreno", slot: 0, cols: 1, rows: 1 };
  POS.aconcagua = { key: "map-discoveries/completion/aconcagua", slot: 0, cols: 1, rows: 1 };
  POS.lencois = { key: "map-discoveries/completion/lencois", slot: 0, cols: 1, rows: 1 };
  POS.copan = { key: "map-discoveries/completion/copan", slot: 0, cols: 1, rows: 1 };
  POS.quirigua = { key: "map-discoveries/completion/quirigua", slot: 0, cols: 1, rows: 1 };
  POS.joyaceren = { key: "map-discoveries/completion/joyaceren", slot: 0, cols: 1, rows: 1 };
  POS.elmirador = { key: "map-discoveries/completion/elmirador", slot: 0, cols: 1, rows: 1 };
  POS.pisac = { key: "map-discoveries/completion/pisac", slot: 0, cols: 1, rows: 1 };
  POS.ollantaytambo = { key: "map-discoveries/completion/ollantaytambo", slot: 0, cols: 1, rows: 1 };
  POS.moray = { key: "map-discoveries/completion/moray", slot: 0, cols: 1, rows: 1 };
  POS.choquequirao = { key: "map-discoveries/completion/choquequirao", slot: 0, cols: 1, rows: 1 };
  POS.sipan = { key: "map-discoveries/completion/sipan", slot: 0, cols: 1, rows: 1 };
  POS.tierradentro = { key: "map-discoveries/completion/tierradentro", slot: 0, cols: 1, rows: 1 };
  POS.pachacamac = { key: "map-discoveries/completion/pachacamac", slot: 0, cols: 1, rows: 1 };
  POS.etowah = { key: "map-discoveries/completion/etowah", slot: 0, cols: 1, rows: 1 };
  POS.moundville = { key: "map-discoveries/completion/moundville", slot: 0, cols: 1, rows: 1 };
  POS.casagrande = { key: "map-discoveries/completion/casagrande", slot: 0, cols: 1, rows: 1 };
  POS.yale = { key: "map-discoveries/completion/yale", slot: 0, cols: 1, rows: 1 };
  POS.princeton = { key: "map-discoveries/completion/princeton", slot: 0, cols: 1, rows: 1 };
  POS.dartmouth = { key: "map-discoveries/completion/dartmouth", slot: 0, cols: 1, rows: 1 };
  POS.cornell = { key: "map-discoveries/completion/cornell", slot: 0, cols: 1, rows: 1 };
  POS.stanford = { key: "map-discoveries/completion/stanford", slot: 0, cols: 1, rows: 1 };
  POS.jhu = { key: "map-discoveries/completion/jhu", slot: 0, cols: 1, rows: 1 };
  POS.worcesterwall = { key: "map-discoveries/completion/worcesterwall", slot: 0, cols: 1, rows: 1 };
  POS.manwoldae = { key: "map-discoveries/completion/manwoldae", slot: 0, cols: 1, rows: 1 };
  POS.somnath = { key: "map-discoveries/completion/somnath", slot: 0, cols: 1, rows: 1 };
  POS.alnuri = { key: "map-discoveries/completion/alnuri", slot: 0, cols: 1, rows: 1 };
  POS.aleppomosque = { key: "map-discoveries/completion/aleppomosque", slot: 0, cols: 1, rows: 1 };
  POS.samui = { key: "map-discoveries/completion/samui", slot: 0, cols: 1, rows: 1 };
  POS.phuket = { key: "map-discoveries/completion/phuket", slot: 0, cols: 1, rows: 1 };
  POS.langkawi = { key: "map-discoveries/completion/langkawi", slot: 0, cols: 1, rows: 1 };
  POS.penang = { key: "map-discoveries/completion/penang", slot: 0, cols: 1, rows: 1 };
  POS.bali = { key: "map-discoveries/completion/bali", slot: 0, cols: 1, rows: 1 };
  POS.boracay = { key: "map-discoveries/completion/boracay", slot: 0, cols: 1, rows: 1 };
  POS.cebu = { key: "map-discoveries/completion/cebu", slot: 0, cols: 1, rows: 1 };
  POS.palawan = { key: "map-discoveries/completion/palawan", slot: 0, cols: 1, rows: 1 };
  POS.srilanka = { key: "map-discoveries/completion/srilanka", slot: 0, cols: 1, rows: 1 };
  POS.seychelles = { key: "map-discoveries/completion/seychelles", slot: 0, cols: 1, rows: 1 };
  POS.zanzibar = { key: "map-discoveries/completion/zanzibar", slot: 0, cols: 1, rows: 1 };
  POS.mauritius = { key: "map-discoveries/completion/mauritius", slot: 0, cols: 1, rows: 1 };
  POS.okinawa = { key: "map-discoveries/completion/okinawa", slot: 0, cols: 1, rows: 1 };
  POS.jeju = { key: "map-discoveries/completion/jeju", slot: 0, cols: 1, rows: 1 };
  POS.mallorca = { key: "map-discoveries/completion/mallorca", slot: 0, cols: 1, rows: 1 };
  POS.ibiza = { key: "map-discoveries/completion/ibiza", slot: 0, cols: 1, rows: 1 };
  POS.sardinia = { key: "map-discoveries/completion/sardinia", slot: 0, cols: 1, rows: 1 };
  POS.capri = { key: "map-discoveries/completion/capri", slot: 0, cols: 1, rows: 1 };
  POS.sicily = { key: "map-discoveries/completion/sicily", slot: 0, cols: 1, rows: 1 };
  POS.malta = { key: "map-discoveries/completion/malta", slot: 0, cols: 1, rows: 1 };
  POS.milos = { key: "map-discoveries/completion/milos", slot: 0, cols: 1, rows: 1 };
  POS.santorini = { key: "map-discoveries/completion/santorini", slot: 0, cols: 1, rows: 1 };
  POS.madeira = { key: "map-discoveries/completion/madeira", slot: 0, cols: 1, rows: 1 };
  POS.azores = { key: "map-discoveries/completion/azores", slot: 0, cols: 1, rows: 1 };
  POS.skye = { key: "map-discoveries/completion/skye", slot: 0, cols: 1, rows: 1 };
  POS.bahamas = { key: "map-discoveries/completion/bahamas", slot: 0, cols: 1, rows: 1 };
  POS.jamaica = { key: "map-discoveries/completion/jamaica", slot: 0, cols: 1, rows: 1 };
  POS.dominica = { key: "map-discoveries/completion/dominica", slot: 0, cols: 1, rows: 1 };
  POS.stlucia = { key: "map-discoveries/completion/stlucia", slot: 0, cols: 1, rows: 1 };
  POS.grenada = { key: "map-discoveries/completion/grenada", slot: 0, cols: 1, rows: 1 };
  POS.aruba = { key: "map-discoveries/completion/aruba", slot: 0, cols: 1, rows: 1 };
  POS.goldenisles = { key: "map-discoveries/completion/goldenisles", slot: 0, cols: 1, rows: 1 };
  POS.maui = { key: "map-discoveries/completion/maui", slot: 0, cols: 1, rows: 1 };
  POS.oahu = { key: "map-discoveries/completion/oahu", slot: 0, cols: 1, rows: 1 };
  POS.fiji = { key: "map-discoveries/completion/fiji", slot: 0, cols: 1, rows: 1 };
  POS.tahiti = { key: "map-discoveries/completion/tahiti", slot: 0, cols: 1, rows: 1 };
  POS.borabora = { key: "map-discoveries/completion/borabora", slot: 0, cols: 1, rows: 1 };
  POS.cookisles = { key: "map-discoveries/completion/cookisles", slot: 0, cols: 1, rows: 1 };
  // 2026-10-31 누락 외관 자동 등록 끝

  // 초원·북유럽·시베리아 묶음에서 야외 외관이 있는 곳만 지도에 올린다.
  (G.STEPPE_NORSE || []).forEach(function (id) {
    var key = 'map-discoveries/completion/' + id;
    if (G.Img && G.Img.has(key)) POS[id] = { key: key, slot: 0, cols: 1, rows: 1 };
  });

  function nature(d) { return d&&G.NATURE_LANDMARKS&&G.NATURE_LANDMARKS[d.id]; }
  (G.DISCOVERIES || []).forEach(function (d) {
    if (!d.fossil) return;
    var ground = 'rock';
    if (['tiktaalik', 'coelodonta'].indexOf(d.id) >= 0) ground = 'ice';
    else if (['ambulocetus', 'stromatolite', 'lucy', 'toumai', 'spinosaurus', 'nummulites', 'quetzalcoatlus'].indexOf(d.id) >= 0) ground = 'sand';
    POS[d.id] = { key: 'map-discoveries/fossil-' + ground, slot: 0, cols: 1, rows: 1 };
  });
  function model(d) {
    return nature(d)||(d && d.cat === 'ruin' && ((G.RUIN_MODELS && G.RUIN_MODELS[d.id]) || (G.RUIN_ADDITIONS && G.RUIN_ADDITIONS[d.id])));
  }
  DI.isMapLandmark = function (d) { return !!(nature(d)||(d && (d.cat === 'ruin' || d.cat === 'nature' || d.natural || d.fossil) && d.how !== 'city' && (POS[d.id] || model(d)))); };
  DI.replacesFormation = function (id) { return !!(G.NATURE_LANDMARKS&&G.NATURE_LANDMARKS[id]&&G.Disc&&G.Disc.foundByMe(id)); };
  var groundMemo = new WeakMap();
  DI.position = function (d) {
    var r=nature(d);
    if(r)return G.NatureLandmark.place(d,r,G.FX.natureLandmark.markerMin,1,0).point;
    if (!model(d) || d.how !== 'land' || !G.Geo || !G.Geo.ready) return [d.lon,d.lat];
    var memo = groundMemo.get(d);
    if (memo) return memo;
    var p = [d.lon,d.lat], fx = G.FX.mapRuins;
    // 다리는 하천 위에 있고, 둑에 있는 건물의 발치만 가까운 육지로 보정한다.
    if (d.id !== 'qeswachaka' && G.Geo.sdf(d.lon,d.lat) <= 0) {
      for (var band=1; band<=fx.shoreBands; band++) {
        var radius = fx.shoreStep*band, best = .025;
        for (var i=0; i<16; i++) {
          var a = Math.PI*i/8, lon = G.Geo.wrapLon(d.lon+radius*Math.cos(a)), lat = d.lat+radius*Math.sin(a);
          var land = G.Geo.sdf(lon,lat);
          if (land > best) { best=land; p=[lon,lat]; }
        }
        if (best>.025) break;
      }
    }
    groundMemo.set(d,p);
    return p;
  };
  /* 지도 위에 남는 발견물 — 매 프레임 발견물 1,200여 개를 다 훑던 것(1~2ms)을 0.25초 동안 다시 쓴다 (항해 버벅임 2026-11-01) */
  var visMemo = null;
  DI.visible = function () {
    if (!G.DISCOVERIES || !G.Disc) return [];
    var now = performance.now(), s = G.Game && G.Game.state;
    if (visMemo && visMemo.s === s && now - visMemo.at < 250) return visMemo.list;
    visMemo = { s: s, at: now, list: visibleNow() };
    return visMemo.list;
  };
  function visibleNow() {
    return G.DISCOVERIES.filter(function (d) {
      if (!DI.isMapLandmark(d)) return false;
      // 미래의 신기루 외관은 출현·소멸하는 동안만 보이고 지도에 영구히 남지 않는다.
      if ((d.mirage50 || d.alwaysMirage) && G.Disc.mirageNow && G.Disc.mirageNow(d)) {
        return G.Disc.built(d) && G.Mirage && G.Mirage.mapAlpha && G.Mirage.mapAlpha(d) > 0;
      }
      return G.Disc.foundByMe(d.id);
    });
  }
  DI.count = function () { return Object.keys(POS).length + Object.keys(Object.assign({},G.RUIN_ADDITIONS,G.RUIN_MODELS,G.NATURE_LANDMARKS)).filter(function (id) {
    return !POS[id] && G.DISC && DI.isMapLandmark(G.DISC[id]);
  }).length; };
  DI.source = function (d) {
    var p = d && POS[d.id];
    return p ? { key:p.key, slot:p.slot, cols:p.cols || COLS, rows:p.rows || ROWS } : null;
  };
  DI.key = function (d) {
    var r = model(d), p = d && POS[d.id];
    return r ? r[0] : p ? p.key : null;
  };

  function request(key) { if (key && G.Img && G.Img.has(key)) G.Img.want(key); }
  DI.preload = function (list) {
    var keys = {}, jobs = [];
    (list || DI.visible()).forEach(function (d) { var key = DI.key(d); if (key) keys[key] = 1; });
    Object.keys(keys).forEach(function (key) { if (G.Img && G.Img.has(key)) jobs.push(G.Img.load(key)); });
    return Promise.all(jobs);
  };

  function modelWidth(r, scale, zoom, fx, d) {
    var tier = r[7], width = fx.chart[tier];
    if (zoom) {
      if(d&&fx===G.FX.natureLandmark&&G.NatureSetting&&G.NatureSetting.group(d))
        return G.FX.natureSetting.width[tier]*zoom;
      if(fx.worldWidth)return fx.worldWidth[tier]*zoom;
      var t = Math.max(0, Math.min(1, (zoom-fx.zoomStart)/(fx.zoomEnd-fx.zoomStart)));
      width = fx.width[tier] + t*(fx.close[tier]-fx.width[tier]);
    }
    return width*scale;
  }
  function modelMetrics(r, width) {
    var height = width*r[4]/r[3], left = -r[5]*width, top = -r[6]*width;
    return {width:width, height:height, radius:Math.max(width,height)*.46,
      left:left, right:left+width, top:top, base:top+height};
  }

  DI.metrics = function (d, scale, zoom) {
    scale = scale || 1;
    var r = model(d);
    if (r) {
      var m=modelMetrics(r,modelWidth(r,scale,zoom,nature(d)?G.FX.natureLandmark:G.FX.mapRuins,d));
      if(zoom&&G.RuinSetting&&G.RuinSetting.applies(d))return G.RuinSetting.metrics(d,r,m,zoom);
      return m;
    }
    if(zoom&&G.Terrain){
      if(d.id==='siwa'&&G.Terrain.microSites().length)return{width:24,height:24,radius:14,top:-12,base:12};
      var formation=G.Terrain.formationFor(d.id);
      if(formation&&G.TerrainArt){
        var w=Math.min(G.FX.terrainBiomes.detailMaxPx,zoom*formation.width);
        var fm=G.TerrainArt.metrics(G.TerrainArt.formationId(formation),w),foot=G.TerrainArt.formationFoot(formation);
        if(fm)return{width:w,height:fm.height,radius:Math.max(w,fm.height)*.46,top:-fm.height*foot,base:fm.height*(1-foot)};
      }
    }
    if(zoom&&G.TerrainArt&&G.TerrainArt.has(d.id)){
      var wide=Math.min(G.FX.terrainWorld.landmarkMax,Math.max(BASE,zoom*.36))*scale;
      var m=G.TerrainArt.metrics('wonder-'+d.id,wide);
      return {width:m.width,height:m.height,radius:Math.max(m.width,m.height)*.46,top:-m.height/2,base:m.height/2};
    }
    var p = d && POS[d.id], im = p && G.Img && G.Img.get(p.key), ratio = 1;
    if (im) ratio = (im.naturalHeight || im.height) / (im.naturalWidth || im.width);
    var w = BASE * scale, h = BASE * ratio * scale;
    return { width: w, height: h, radius: Math.max(12, Math.max(w, h) * 0.46), top: -h / 2, base: h / 2 };
  };

  var shoreSites=null,peaks=new Set(G.LANDSCAPE_PEAKS||[]);
  function beachPoint(site){
    var cfg=G.FX.natureLandmark,geo=G.Geo,coast=geo.baseSdf||geo.sdf;
    var x=site.lon,y=site.lat,step=cfg.shoreInset,unit=geo.TEX_PER_DEG;
    // 해변 원과 같은 모래띠 안에서 실제 물가의 뭍 쪽을 찾는다. 작은 섬 가운데의 평평한 표본도 처리한다.
    var best=Math.abs(coast(x,y)/unit-step);
    for(var stride=cfg.shoreReach/2;stride>=step/4&&best>step/4;stride/=2){
      var cx=x,cy=y;
      for(var i=0;i<12;i++){
        var a=i*Math.PI/6,lon=geo.wrapLon(cx+stride*Math.cos(a)),lat=cy+stride*Math.sin(a);
        if(geo.dist(site.lon,site.lat,lon,lat)>cfg.shoreReach||G.Terrain.isLake(lon,lat))continue;
        var error=Math.abs(coast(lon,lat)/unit-step);
        if(error<best){best=error;x=lon;y=lat;}
      }
    }
    return {lon:x,lat:y};
  }
  function shoreFor(d){
    if(!G.Terrain||!G.Geo.ready||!(d.resort||d.id==='waikiki'||d.id==='joatinga'||G.COAST_ART_TYPES.tidal.indexOf(d.id)>=0))return null;
    var named=G.LANDSCAPE_BEACH_POINTS[d.id];
    if(named)return {lon:named[0],lat:named[1]};
    if(!shoreSites){
      shoreSites={};
      G.Terrain.coastSites().forEach(function(site){
        if(Math.abs(G.Geo.sdf(site.lon,site.lat))/G.Geo.TEX_PER_DEG<=G.FX.natureLandmark.shoreReach)shoreSites[site.id]=site;
      });
    }
    var site=shoreSites[d.id];
    if(!site)return null;
    if(!site.pick)shoreSites[d.id]={pick:beachPoint(site)};
    return shoreSites[d.id].pick;
  }
  // 실제 지형을 그리는 층과 같은 발치·원화를 써서 발견 뒤에도 산이 둘이 되지 않게 한다.
  function terrainLayout(d,scale,zoom,chartZoom){
    if(!nature(d))return null;
    var volcano=G.VolcanoArt&&G.VolcanoArt.landmark(d.id,zoom||chartZoom);
    var formation=G.Terrain&&G.Terrain.formationFor(d.id),peak=peaks.has(d.id),chartWidth;
    var site=!volcano&&G.TerrainArt&&(formation||peak)?G.TerrainArt.ridgeSite(formation,d):null;
    if(chartZoom&&(volcano||formation||peak)){
      var symbol=modelLayout(d,scale,0,chartZoom);
      symbol.point=volcano?[volcano.lon,volcano.lat]:site?[site.lon,site.lat]:symbol.point;
      if(symbol.marker||symbol.hidden)return symbol;
      chartWidth=symbol.metrics.width;
    }
    if(volcano){
      var radius=chartZoom?chartWidth/2.5:G.VolcanoArt.radius(volcano,zoom);
      return {point:[volcano.lon,volcano.lat],volcano:true,chartVolcano:chartZoom?volcano:null,
        metrics:G.VolcanoArt.metrics(volcano,radius)};
    }
    if(G.TerrainArt&&(zoom||chartZoom)&&(peak||formation)){
      var id=formation?G.TerrainArt.formationId(formation):'wonder-'+d.id;
      var width=zoom?Math.min(zoom*site.width,G.FX.terrainBiomes.detailMaxPx):
        (site!==formation?Math.min(chartWidth,chartZoom*site.width):chartWidth);
      var art=G.TerrainArt.metrics(id,width);
      var foot=G.TerrainArt.formationFoot(formation);
      if(art)return {point:[site.lon,site.lat],formationSprite:id,islandGrove:!!(formation&&formation.islandGrove),
        metrics:{width:width,height:art.height,left:-width/2,right:width/2,
          top:-art.height*foot,base:art.height*(1-foot),radius:Math.max(width,art.height)*.46}};
    }
    if(zoom&&G.Terrain){
      var surface=G.NatureWater&&G.NatureWater.layout(d,zoom);
      if(surface)return surface;
      var grove=G.LANDSCAPE_GROVES[d.id];
      if(grove){
        var w=grove.span*zoom,h=w*.68;
        return {point:[d.lon,d.lat],ground:true,grove:true,metrics:{width:w,height:h,left:-w/2,right:w/2,top:-h*.75,base:h*.25,radius:w*.44}};
      }
      var spring=d.id==='siwa'&&G.Terrain.microSites()[0],ground=spring||shoreFor(d);
      if(ground){
        var span=(spring?2*spring.radius:G.FX.natureLandmark.shorePickWidth)*zoom,half=span/2;
        return {point:[ground.lon,ground.lat],ground:true,metrics:{width:span,height:span,left:-half,right:half,top:-half,base:half,radius:half}};
      }
    }
    return null;
  }
  function modelLayout(d,scale,zoom,chartZoom){
    var r=nature(d);
    if(!r)return {point:DI.position(d),metrics:DI.metrics(d,scale,zoom)};
    var visual=G.NatureLandmark.place(d,r,modelWidth(r,scale||1,zoom,G.FX.natureLandmark,d),zoom,chartZoom);
    var m=visual.marker?{width:5,height:5,left:-2.5,right:2.5,top:-2.5,base:2.5,radius:3}:modelMetrics(r,visual.width);
    return {point:visual.point,metrics:m,marker:visual.marker,hidden:visual.hidden};
  }
  DI.layout = function(d,scale,zoom,chartZoom){
    return terrainLayout(d,scale||1,zoom,chartZoom)||modelLayout(d,scale,zoom,chartZoom);
  };

  DI.screen = function(d,toScreen,scale,zoom,chartZoom,box){
    // 멀리 벗어난 경관의 육지 검사는 화면에 들어올 때까지 미룬다.
    var r=nature(d), fixed=r&&G.NatureLandmark.bakedPoint(d,r), z=zoom||chartZoom||0;
    var view=terrainLayout(d,scale||1,zoom,chartZoom);
    var point=view?view.point:fixed||[d.lon,d.lat],p=toScreen(point[0],point[1]);
    var pad=120;
    if(r&&zoom){
      var extent=modelMetrics(r,modelWidth(r,scale||1,zoom,G.FX.natureLandmark,d));
      pad=Math.max(pad,-extent.left,extent.right,-extent.top,extent.base);
    }
    if(view)pad=Math.max(pad,view.metrics.width,view.metrics.height);
    if(!view&&r&&!fixed&&d.how!=='sea'&&d.how!=='special'){
      var f=G.FX.natureLandmark, local=f.local[f.local.length-1];
      var needsBank=G.Geo&&G.Geo.ready&&(G.Geo.sdf(d.lon,d.lat)<f.bankMargin||G.Terrain.isLake(d.lon,d.lat));
      pad+=z*(local+(needsBank?f.search[f.search.length-1]:0));
    }
    var surrounding=r&&zoom&&G.NatureSetting&&G.NatureSetting.group(d);
    if(surrounding)pad+=G.FX.natureSetting.margin*(view?view.metrics:extent).width;
    var ruin=zoom&&G.RuinSetting&&G.RuinSetting.applies(d);
    if(ruin)pad+=zoom*G.RuinSetting.reach();
    if(p[0]<box[0]-pad||p[0]>box[2]+pad||p[1]<box[1]-pad||p[1]>box[3]+pad)return null;
    view=view||modelLayout(d,scale,zoom,chartZoom);
    if(view.hidden)return null;
    if(!fixed&&!view.ground&&!view.volcano&&!view.formationSprite)p=toScreen(view.point[0],view.point[1]);
    var size=view.metrics, left=size.left==null?-size.width/2:size.left, right=size.right==null?size.width/2:size.right;
    var gap=12+(surrounding?size.width*G.FX.natureSetting.margin:0);
    if(ruin)gap+=size.width*G.FX.ruinSetting.margin;
    if(p[0]+right<box[0]-gap||p[0]+left>box[2]+gap||p[1]+size.base<box[1]-gap||p[1]+size.top>box[3]+gap)return null;
    view.x=p[0];view.y=p[1];return view;
  };

  var blendedModels=new Map();
  // 지면을 함께 그렸던 옛 원화는 발치만 주변 땅·바다에 스며들게 한다. 정상과 수관의 선은 그대로 살린다.
  function terrainPicture(d,r,im){
    var saved=blendedModels.get(d.id);
    if(saved&&saved.image===im)return saved.canvas;
    var f=G.FX.natureLandmark.blend,profile=G.NatureWeather&&G.NatureWeather.profile(d);
    var look=profile&&(profile.kind==='sand'||profile.kind==='salt'||profile.kind==='duneLagoon')?f.sand:d.how==='sea'||d.how==='special'?f.sea:f.land;
    var canvas=document.createElement('canvas'),matte=document.createElement('canvas');
    var w=r[3],h=r[4];canvas.width=matte.width=w;canvas.height=matte.height=h;
    var art=canvas.getContext('2d'),mask=matte.getContext('2d');
    art.drawImage(im,r[1],r[2],w,h,0,0,w,h);
    mask.filter='blur('+Math.max(1,w*look.blur)+'px)';
    mask.drawImage(canvas,w*look.inset,0,w*(1-2*look.inset),h*(1-look.base));
    mask.filter='none';
    var crest=mask.createLinearGradient(0,h*look.top,0,h*look.knee);
    crest.addColorStop(0,'#fff');crest.addColorStop(1,'rgba(255,255,255,0)');
    mask.fillStyle=crest;mask.fillRect(0,0,w,h);
    art.globalCompositeOperation='destination-in';art.drawImage(matte,0,0);
    if(G.BiomeArt)G.BiomeArt.grade(art,d);
    if(blendedModels.size>=f.cacheSize)blendedModels.delete(blendedModels.keys().next().value);
    blendedModels.set(d.id,{image:im,canvas:canvas});return canvas;
  }

  function selection(ctx,cx,y,m,scale){
    ctx.save();ctx.strokeStyle='rgba(242,215,145,.9)';ctx.lineWidth=Math.max(1.2,1.7*scale);ctx.setLineDash([3,3]);
    ctx.beginPath();ctx.ellipse(cx,y+Math.max(0,m.base)*.4,m.width*.48,Math.max(4,m.width*.12),0,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  function drawModel(ctx, d, r, im, m, x, y, opts, scale) {
    var px = x + m.left, py = y + m.top, cx = px + m.width*.5;
    ctx.save();
    if (nature(d)&&(d.mirage50||d.alwaysMirage)&&G.Disc&&G.Disc.mirageNow(d)&&G.Mirage)ctx.globalAlpha*=G.Mirage.mapAlpha(d);
    var buildingOnLand=!nature(d)&&d.how==='land',p=buildingOnLand&&DI.position(d);
    if (opts.zoom && buildingOnLand && (!G.Geo || !G.Geo.sdf || G.Geo.sdf(p[0],p[1]) >= 0)) {
      // 건축물은 발치에 그림자를 둔다. 자연 경관은 원화 속 바닥 음영이 지도 땅색으로 이어진다.
      var radius = m.width*.37, depth = Math.max(2,m.width*.087), sy = y+Math.max(0,m.base)*.56;
      var shade = ctx.createRadialGradient(0,0,0,0,0,1);
      shade.addColorStop(0,'rgba(27,30,23,'+G.FX.mapRuins.shadowOpacity+')');
      shade.addColorStop(1,'rgba(27,30,23,0)');
      ctx.save(); ctx.translate(cx,sy); ctx.scale(radius,depth); ctx.fillStyle=shade;
      ctx.fillRect(-1,-1,2,2); ctx.restore();
    }
    ctx.imageSmoothingEnabled = true;
    if(opts.zoom&&nature(d)){
      if(G.BiomeArt)G.BiomeArt.site(ctx,d,opts.layout,x,y,opts.zoom,false);
      ctx.drawImage(terrainPicture(d,r,im),px,py,m.width,m.height);
      if(G.TerrainArt){
        G.TerrainArt.drawLocalWater(ctx,d.id,px,py,m.width,m.height,opts.time||0);
        G.TerrainArt.drawFrost(ctx,d,opts.layout,x,y);
      }
      if(G.BiomeArt)G.BiomeArt.site(ctx,d,opts.layout,x,y,opts.zoom,true);
    }
    else ctx.drawImage(im,r[1],r[2],r[3],r[4],px,py,m.width,m.height);
    if(opts.selected)selection(ctx,cx,y,m,scale);
    ctx.restore();
    return m;
  }

  // 건축물과 그 그림자만 같은 크기에서 다시 쓴다. 선택 테두리와 자연물의 눈·날씨는 매번 그린다.
  var buildings=new Map();
  function drawBuilding(ctx,d,r,art,m,x,y,opts,scale){
    var f=G.FX.mapRuins, density=G.Game.overlayScale||1, saved=buildings.get(d.id);
    if(!saved||saved.image!==art||saved.width!==m.width||saved.height!==m.height||
       saved.density!==density||saved.opacity!==f.shadowOpacity){
      var depth=Math.max(2,m.width*.087), bottom=Math.max(m.base,Math.max(0,m.base)*.56+depth);
      var cv=document.createElement('canvas');
      cv.width=Math.ceil(m.width*density);cv.height=Math.ceil((bottom-m.top)*density);
      var g=cv.getContext('2d');g.scale(density,density);
      drawModel(g,d,r,art,m,-m.left,-m.top,opts,scale);
      saved={canvas:cv,image:art,width:m.width,height:m.height,density:density,opacity:f.shadowOpacity};
      if(buildings.size>=f.iconCache)buildings.delete(buildings.keys().next().value);
      buildings.set(d.id,saved);
    }
    ctx.drawImage(saved.canvas,x+m.left,y+m.top,saved.canvas.width/density,saved.canvas.height/density);
    return m;
  }

  /** 발견물 좌표에 발치를 맞춰 투명 미니어처를 그린다. */
  function drawSymbol(ctx, d, x, y, opts) {
    opts = opts || {};
    var p = d && POS[d.id], scale = opts.scale || 1, view=opts.layout;
    var met = view?view.metrics:DI.metrics(d, scale, opts.zoom);
    var scenery=view&&opts.zoom&&G.NatureSetting&&G.NatureSetting.group(d);
    if(view&&view.seaSurface){
      G.NatureWater.draw(ctx,d,x,y,view,opts.zoom,opts.time||0);
      if(scenery)G.NatureSetting.draw(ctx,d,x,y,opts);
      return met;
    }
    if(view&&view.chartVolcano){G.VolcanoArt.drawChart(ctx,view.chartVolcano,x,y,met.radius);return met;}
    if(view&&(view.volcano||view.ground))return met;
    if(scenery&&G.NatureSetting.draw(ctx,d,x,y,opts)){
      if(opts.selected&&!view.formationSprite)selection(ctx,x+met.left+met.width*.5,y,met,scale);
      return met;
    }
    if(view&&view.formationSprite){
      var rect=[x+met.left,y+met.top,met.width,met.height];
      var drawTerrain=function(target){
        target.save();
        if((d.mirage50||d.alwaysMirage)&&G.Disc&&G.Disc.mirageNow(d)&&G.Mirage)target.globalAlpha*=G.Mirage.mapAlpha(d);
        if(opts.zoom&&G.BiomeArt)G.BiomeArt.site(target,d,view,x,y,opts.zoom,false);
        G.TerrainArt.drawFormation(target,view.formationSprite,rect[0],rect[1],rect[2],rect[3],opts.zoom?(opts.time||0):null);
        if(opts.zoom)G.TerrainArt.drawFrost(target,d,view,x,y);
        if(opts.zoom&&G.BiomeArt)G.BiomeArt.site(target,d,view,x,y,opts.zoom,true);
        target.restore();
      };
      if(opts.zoom&&(d.how==='land'||view.islandGrove))G.TerrainArt.withForeground(ctx,rect,y,drawTerrain,y,d.id);
      else drawTerrain(ctx);
      return met;
    }
    if(view&&view.marker){
      ctx.save();ctx.fillStyle=opts.selected?'#f9d889':'#d3b980';ctx.strokeStyle='#473922';ctx.lineWidth=1;
      ctx.beginPath();ctx.arc(x,y,2,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();return met;
    }
    var r = model(d), art = r && G.Img && G.Img.get(r[0]);
    if (art) {
      if(opts.zoom&&met.site){
        G.RuinSetting.draw(ctx,d,r,art,met,x,y,opts);
        if(opts.selected)selection(ctx,x+met.left+met.width*.5,y+met.site.dy,met,scale);
        return met;
      }
      if(opts.zoom&&!opts.selected&&!nature(d)&&d.how==='land')return drawBuilding(ctx,d,r,art,met,x,y,opts,scale);
      if(opts.zoom&&nature(d)&&d.how==='land'&&G.TerrainArt){
        G.TerrainArt.withForeground(ctx,[x+met.left,y+met.top,met.width,met.height],y+met.base,function(target){
          drawModel(target,d,r,art,met,x,y,opts,scale);
        },y,d.id);
        return met;
      }
      return drawModel(ctx,d,r,art,met,x,y,opts,scale);
    }
    if (r) { request(r[0]); if(opts.pending)opts.pending(r[0]); }
    if(nature(d))return met;
    if(opts.zoom&&G.Terrain&&(G.Terrain.formationFor(d.id)||d.id==='siwa'&&G.Terrain.microSites().length))return met;
    if(!r&&opts.zoom&&G.TerrainArt&&G.TerrainArt.has(d.id)&&G.TerrainArt.sprite(ctx,'wonder-'+d.id,x-met.width/2,y-met.height/2,met.width,met.height))return met;
    if (!p || !G.Img) return met;
    var im = G.Img.get(p.key);
    if (!im) { request(p.key); if(opts.pending)opts.pending(p.key); return met; }
    var iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
    var cols = p.cols || COLS, rows = p.rows || ROWS;
    var col = p.slot % cols, row = Math.floor(p.slot / cols), sw = iw / cols, sh = ih / rows;
    var dw = BASE * scale, dh = dw * sh / sw;
    met = { width: dw, height: dh, radius: Math.max(12, Math.max(dw, dh) * 0.46), top: -dh / 2, base: dh / 2 };
    ctx.save();
    if ((d.mirage50 || d.alwaysMirage) && G.Disc && G.Disc.mirageNow && G.Disc.mirageNow(d) && G.Mirage && G.Mirage.mapAlpha) ctx.globalAlpha *= G.Mirage.mapAlpha(d);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(im, col * sw + 0.5, row * sh + 0.5, sw - 1, sh - 1, x - dw / 2, y - dh / 2, dw, dh);
    if (opts.selected) {
      ctx.strokeStyle = 'rgba(242,215,145,.9)'; ctx.lineWidth = Math.max(1.2, 1.7 * scale); ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.ellipse(x, y + dh * 0.28, dw * 0.42, Math.max(4, dh * 0.13), 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
    return met;
  }
  DI.draw = function(ctx,d,x,y,opts){
    var met=drawSymbol(ctx,d,x,y,opts);
    var profile=opts&&opts.zoom&&opts.layout&&G.NatureWeather&&G.NatureWeather.profile(d);
    if(profile&&profile.kind!=='karstMist'&&!opts.layout.marker&&!opts.layout.hidden&&opts.zoom>G.FX.natureAir.minZoom){
      var weather=function(target){G.NatureWeather.draw(target,d,x,y,opts.layout,opts.zoom,opts.time||0);};
      if(d.how==='land'&&!opts.layout.marker&&G.TerrainArt){
        var w=met.width,h=met.height;
        G.TerrainArt.withForeground(ctx,[x+met.left-w*.40,y+met.top-h*.23,w*1.80,h*1.53],y+met.base,weather,y,d.id+':weather');
      }else weather(ctx);
    }
    return met;
  };

  var hitBytes=new Map();
  function nearPicture(key,m,rx,ry,pad){
    var mask=G.NATURE_HIT_SHAPES&&G.NATURE_HIT_SHAPES[key];if(!mask)return true;
    var bytes=hitBytes.get(key);
    if(!bytes){bytes=atob(mask[2]);hitBytes.set(key,bytes);}
    var w=mask[0],h=mask[1],sx=m.width/w,sy=m.height/h,stride=Math.ceil(w/8);
    var x0=Math.max(0,Math.floor((rx-pad)/sx)),x1=Math.min(w-1,Math.floor((rx+pad)/sx));
    var y0=Math.max(0,Math.floor((ry-pad)/sy)),y1=Math.min(h-1,Math.floor((ry+pad)/sy));
    for(var y=y0;y<=y1;y++)for(var x=x0;x<=x1;x++){
      if(!(bytes.charCodeAt(y*stride+(x>>3))&(128>>(x%8))))continue;
      var dx=Math.max(0,x*sx-rx,rx-(x+1)*sx),dy=Math.max(0,y*sy-ry,ry-(y+1)*sy);
      if(dx*dx+dy*dy<=pad*pad)return true;
    }
    return false;
  }
  function nearNature(d,view,rx,ry,pad,zoom){
    var m=view.metrics;
    if(view.marker)return true;
    if(view.ground||view.seaSurface){
      var u=(rx-m.width/2)/(m.width/2+pad),v=(ry-m.height/2)/(m.height/2+pad);
      if(u*u+v*v>1)return false;
      if(view.grove||view.seaSurface&&!view.seaSurface.mask)return true;
      var point=view.point,zx=point[0]+(m.left+rx)/zoom,zy=point[1]+G.Terrain.lift(point[0],point[1])-(m.top+ry)/zoom;
      var at=G.Terrain.unproject(G.Geo.wrapLon(zx),zy),limit=pad/zoom;
      if(view.ground){
        if(d.id==='siwa')return G.Terrain.oasisDistance(at[0],at[1])<=limit;
        return Math.abs(G.Geo.baseSdf(at[0],at[1]))/G.Geo.TEX_PER_DEG<=limit+G.FX.terrainCoast.swashDegrees;
      }
      if(view.seaSurface.kind==='lake'){
        if(G.Terrain.isLake(at[0],at[1]))return true;
        return G.Terrain.isLake(at[0]+limit,at[1])||G.Terrain.isLake(at[0]-limit,at[1])||
          G.Terrain.isLake(at[0],at[1]+limit)||G.Terrain.isLake(at[0],at[1]-limit);
      }
      if(G.LANDSCAPE_RIVERS[d.id]){
        var river=G.Hydro.at(at[0],at[1]);return !!river&&river.signed<=limit;
      }
      return G.Geo.baseSdf(at[0],at[1])/G.Geo.TEX_PER_DEG<=limit;
    }
    var key=view.formationSprite||d.id;
    if(view.volcano){
      var site=view.chartVolcano||G.VolcanoArt.landmark(d.id,zoom),skin=site&&G.VolcanoArt.skin(site);
      if(skin)key=skin.sprite;
      else return Math.hypot((rx-m.width/2)/(m.width/2+pad),(ry-m.height*.54)/(m.height*.58+pad))<=1;
    }
    return nearPicture(key,m,rx,ry,pad);
  }
  DI.at = function (list, toScreen, x, y, scale, zoom, chartZoom, margin) {
    var pad=margin==null?3:margin;
    var best = null, bd = Infinity;
    (list || DI.visible()).forEach(function (d) {
      var view=DI.screen(d,toScreen,scale,zoom,chartZoom,[x-pad,y-pad,x+pad,y+pad]);
      if(!view)return;
      var p=[view.x,view.y], m=view.metrics, cy=p[1]+(m.top+m.base)/2;
      var cx = m.left == null ? p[0] : p[0]+(m.left+m.right)/2;
      var dd = (cx-x)*(cx-x)+(cy-y)*(cy-y), hit = Math.max(14,m.radius+pad);
      var inside = m.left == null ? dd <= hit*hit :
        x >= p[0]+m.left-pad && x <= p[0]+m.right+pad && y >= p[1]+m.top-pad && y <= p[1]+m.base+pad;
      if(inside&&(zoom||chartZoom)&&nature(d))inside=nearNature(d,view,x-p[0]-m.left,y-p[1]-m.top,pad,zoom||chartZoom);
      if (inside && dd < bd) { best = d; bd = dd; }
    });
    return best;
  };
})(window.G = window.G || {});
