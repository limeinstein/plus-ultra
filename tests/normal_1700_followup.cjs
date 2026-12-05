/* 장기 QA에서 고친 날짜, 발견 위치, 외교, 왕명, 해적 소굴, 매각 경계의 회귀 시험. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined,
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.route(/^https?:\/\//, route => route.fulfill({ status: 200, body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.join(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 90000 });
    const result = await page.evaluate(async () => {
      const { Disc: D, Geo, Game, State, U, UI, R, Rel, Court, Lair, TradeKing: TK } = G;
      const C = G.Scenes.city, inn = C.B.inn, trade = C.B.trade;
      const assert = (ok, msg) => { if (!ok) throw Error(msg); };
      const results = {};
      await Game.ensureGeo();
      const material = G.DISCOVERIES.filter(d => ['land', 'sea', 'city'].includes(d.how));
      const wrong = material.filter(d => {
        if (Geo.isLand(d.lon, d.lat) !== (d.how !== 'sea')) return true;
        if (d.how !== 'city') return false;
        const city = G.CITY_DATA[d.city];
        return !city || Geo.dist(d.lon, d.lat, city.lon, city.lat) > D.SPREAD.townMax;
      });
      assert(!wrong.length, '좌표 오류 ' + wrong.map(d => d.id).join(', '));
      results.coordinates = Object.fromEntries(['land', 'sea', 'city'].map(k => [k, material.filter(d => d.how === k).length]));
      function newGame() {
        const s = State.newGame({ name: '검증', nation: 'PT', job: 'explorer', age: 25, birth: { m: 1, d: 1 },
          st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: { nav: 2, hist: 2 }, lg: G.LANGS.map(() => 3), diff: 'normal', byNation: true });
        s.settings.res = 0.35;
        return s;
      }
      function at(s, y, m, d) { s.date = { y, m, d }; s.day = U.dayIndex(s.date) - U.dayIndex({ y: 1480, m: 5, d: 1 }); }
      function found(s, ...ids) { ids.forEach(id => { s.disc[id] = { found: U.dateNum(s.date), me: true }; }); }
      const home = G.CITY_DATA[0];
      let s = newGame();
      at(s, 1500, 6, 1);
      found(s, 'lapita', 'rongorongo');
      const book = document.createElement('div');
      G.Achieve.page(book);
      const missing = [...book.querySelectorAll('.ch-s')].find(el => el.textContent.includes('먼저 발견할 곳') && el.textContent.includes(G.DISC.lelu.name));
      assert(!D.needMet(G.DISC.lelu) && missing?.textContent.includes(G.DISC.nanmadol.name),
        '레루의 두 번째 선행 조건 ' + JSON.stringify({ need: G.DISC.lelu.need, found: D.foundByMe('lapita'), missing: missing?.textContent, hints: s.hints.lelu }));
      found(s, 'nanmadol', 'akrotiri');
      assert(D.needMet(G.DISC.lelu), '라피타와 난마돌을 찾은 뒤 레루 열림');
      assert(C.buildings(G.CITY_DATA[72]).some(b => b.kind === 'church' || b.kind === 'library'), '아테네의 실제 입장 시설');
      assert(D.checkCity(72, 'library').some(d => d.id === 'timaeus') &&
        D.checkCity(72, 'church').some(d => d.id === 'timaeus') &&
        !D.checkCity(72, 'inn').some(d => d.id === 'timaeus'), '아테네 도서관·종교 시설 사본');
      found(s, 'timaeus');
      assert(!D.needMet(G.DISC.gadir) && /지브롤터/.test(D.hintText(G.DISC.timaeus)), '가디르에 필요한 별도 해협 발견');
      found(s, 'gibraltar');
      assert(D.needMet(G.DISC.gadir), '지브롤터를 찾은 뒤 가디르 열림');
      const mu = G.DISC.mu;
      const seaSearch = d => D.checkSea(d.lon, d.lat, { search: true }).some(x => x.id === d.id);
      assert(!D.needMet(mu), '쿠페의 항로 이전 무 제국 잠금');
      found(s, 'kupe');
      assert(!seaSearch(mu), '무 제국 단서 없이 탐색 실패');
      assert(D.addHint('mu', 'chain:kupe') && seaSearch(mu), '쿠페의 항로와 무 제국 단서 뒤 바다 탐색 성공');
      found(s, 'gadir');
      assert(D.addHint('azoresridge', 'chain:gadir') && seaSearch(G.DISC.azoresridge), '아소르스 해저 고원 바다 탐색');
      results.chains = true;

      let number, said = '', jumped = 0;
      UI.number = async opts => { number = opts; return Math.min(5, opts.max); };
      UI.say = C.say = async msg => { said += msg; };
      UI.toast = () => {};
      UI.fade = async run => run();
      C.mate = async () => {};
      C.mateAsk = async () => true;
      Game.refreshHud = () => {};
      G.World.newMonth = () => [];
      for (const era of [false, true]) {
        s = newGame();
        at(s, era ? 1700 : 1539, 12, 31);
        s.player.born.y = era ? 1660 : 1460;
        const money = s.player.gold, day = s.day, price = R.innCost(home);
        await inn.stay(home);
        assert(number.max === 1 && s.player.gold === money - price && s.day === day + 1, '종료 직전 숙박 1박만 결제');
        assert(era ? G.EraEnd.over(s) : !!s.life.end, '숙박에 따른 종료');
      }
      s = newGame();
      at(s, 1539, 12, 31); s.player.born.y = 1460;
      s.fleet.food = s.fleet.water = 300;
      const go = Game.go;
      Game.go = () => { jumped++; };
      await C.B.harbor.depart(home);
      Game.go = go;
      assert(s.life.end && !jumped && !s.flags.departed, '수명 종료 시 출항하지 않음');
      s = newGame();
      G.Fame.add('so', 40000); s.player.gold = 0;
      C.ask = async () => 10;
      const fame = G.Fame.get('so');
      await inn.work(home);
      assert(s.player.gold > 0 && G.Fame.get('so') === fame, '궁핍 구제는 사교 명성을 보존');
      s = newGame();
      const palace = C.B.palace, enter = palace.enter, findInside = C.findInside;
      const sponsor = palace.sp(home);
      s.contract = { sponsor: sponsor.id, due: U.dateNum(s.date) };
      palace.enter = async () => true;
      C.findInside = async () => {};
      UI.confirm = async () => false;
      const dueDay = s.day;
      await C.visit('inn');
      assert(s.day === dueDay && !C.isBusy(), '다른 건물 입장에 마감 경고를 띄우고 취소');
      await C.visit('palace');
      assert(s.day === dueDay, '마감일에 보고처에 들어가도 당일 유지');
      palace.enter = enter;
      C.findInside = findInside;
      results.time = true;

      s = newGame(); at(s, 1625, 2, 1); Rel.daily();
      const now = Rel.portProgress();
      const port = G.CITY_DATA.find(Rel.isAlliedPort);
      assert(now.count >= 30 && !Rel.isAlliedPort(home) && Rel.priceK(home, 'buy') === 1 &&
        port && Rel.priceK(port, 'buy') < 1, '동맹항 수·할인 기준 일치');
      G.Achieve.check();
      const award = s.achv.alliedports.d;
      at(s, 1700, 1, 1); Rel.daily();
      const later = Rel.portProgress();
      assert(later.count < 30 && later.best === now.best && s.achv.alliedports.d === award, '동맹 종료 뒤에도 최고 기록과 업적 유지');
      assert(State.deserialize(State.serialize(s)).rel.ports.best === now.best, '저장 후에도 최고 기록 유지');
      results.allied = [now.count, later.count, later.best];

      s = newGame(); at(s, 1516, 2, 1);
      const former = G.SPONSOR.es_aragon, current = G.SPONSOR.es_crown;
      const present = G.Sponsor.present;
      G.Sponsor.present = sp => sp === former ? false : present(sp);
      const order = { sp: former.id, realm: 'ES', taken: 15151201, due: 15161201, kind: 'supply',
        good: 'wine', got: 3, qty: 10, cat: 'tr', title: '납품 시험', desc: '포도주 납품' };
      Court.state().task = order;
      const notices = Court.daily();
      G.Sponsor.present = present;
      assert(Court.task() === order && order.sp === current.id && order.got === 3 && order.issuedAt === former.city &&
        notices.some(n => /보고처/.test(n.text)) && /왕명을 받은 곳/.test(Court.taskHtml()), '같은 나라 궁정으로 진행 중 왕명 이관');
      results.court = true;

      s = newGame();
      const pirate = { kind: 'pirate', zone: 'atl', fightZone: 'med', cap: { id: 'qa_pirate', name: '시험 해적' } }, lines = [];
      Lair.afterBattle(pirate, 'win', [], lines); Lair.afterBattle(pirate, 'win', [], lines);
      assert(s.lair.kills.med.length === 1 && !s.lair.kills.atl && /이미 기록/.test(lines[1]), '실제 전투 해역에 중복 없이 격파 집계');
      Lair._reveal('med'); Lair.afterBattle({ kind: 'pirate', lairChief: 'med', chiefNo: 0 }, 'win', [], []);
      const island = G.CITY_DATA[G.PIRATE_LAIR.med.id];
      assert(Lair.chiefWait('med') > 0 && !(await C.handleEntry(island)) && /남았습니다/.test(said), '다음 두목까지 남은 날과 입항 제한');
      Lair._hold('med');
      assert(C.buildings(island).some(b => b.kind === 'shipyard') &&
        C.B.shipyard.menu(island).map(r => r.label).join(',') === '수리', '점령한 소굴의 수리소');
      results.pirate = true;

      s = newGame();
      const cargo = s.fleet.cargo.wine = { q: 120, cost: 20, d: s.day, lots: { 0: { q: 40, cost: 12 }, 7: { q: 80, cost: 24 } } };
      const market = R.market(home.id), before = JSON.stringify([cargo, market.g, s.econ]);
      const es = trade.estimate(home, 'wine', 100);
      assert(JSON.stringify([cargo, market.g, s.econ]) === before, '매각 어림셈이 시장과 화물을 바꾸지 않음');
      const actual = trade.sellQty(home, 'wine', 100);
      assert(es.total === actual.total && es.profit === actual.profit && es.otherTotal === actual.otherTotal, '매각 금액·매입 원가·수입품 웃돈 기준 일치');
      const k = G.BALANCE.tradeDeals.min;
      assert(/1닢 부족/.test(TK.saleNote(home, k - 1)) && /충족/.test(TK.saleNote(home, k)) &&
        /개척 거점/.test(TK.saleNote({ ...home, outpost: true }, k)), '교역왕 이익 경계와 개척 거점 제외 표기');
      results.sale = [es.total, es.profit];
      return results;
    });
    assert.deepEqual(errors, []);
    console.log(JSON.stringify(result));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
