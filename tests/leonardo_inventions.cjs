/* 다 빈치 발명품을 지니기 전후의 같은 교역·전투·탐험 하루를 비교한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    ...(process.env.BROWSER_EXE ? { executablePath: process.env.BROWSER_EXE } : { channel: 'chrome' }),
    args: ['--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader']
  });
  const timeout = setTimeout(() => browser.close(), 90000);
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, locale: 'ko-KR' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.stack));
    page.on('console', m => {
      if (m.type() === 'error') errors.push(m.text());
      if (m.text().startsWith('확인 · ')) console.log(m.text());
    });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    page.setDefaultTimeout(90000);
    const root = file => pathToFileURL(path.resolve(__dirname, '..', file)).href;
    await page.goto(root('index.html'), { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown());
    await page.evaluate(async () => {
      const R = G.R, U = G.U, B = G.Scenes.battle, L = G.Scenes.land, sea = G.Scenes.sea;
      function ok(value, label) { if (!value) throw Error(label); console.log('확인 · ' + label); }
      function close(x, y) { return Math.abs(x - y) < 1e-7; }
      const s = G.Game.state = G.State.newGame({ name: '발명품 검사', nation: 'PT', job: 'explorer', age: 24,
        birth: { m: 3, d: 2 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.settings.res = .35; s.settings.battleSpeed = 1;
      await G.Game.ensureGeo();
      G.UI.say = async () => {}; G.UI.toast = () => {};
      s.player.items = []; s.mates = [{ id: 'leonardo', role: 'none', loyal: 95 }];
      for (let i = 0; i < 13; i++) {
        s.date = { y: 1495 + i, m: s.player.born.m, d: s.player.born.d };
        G.Leo.daily(); await G.Leo.present();
      }
      const gifts = s.player.items.slice();
      ok(gifts.length === 12 && new Set(gifts.map(x => x.id)).size === 12, '생일 13회에 12종을 한 번씩 받음');
      ok(gifts.every(it => {
        const text = G.Leo.effectText(it.id);
        return text && !text.includes('{') && G.Info.itemInfo(it).description.includes(text);
      }) && R.statBonus('int') === 10, '소지품 설명 12종과 거울 글씨 공책 지력 +10');
      const notebook = G.Info.open('items');
      const table = document.querySelector('.items-tbl');
      ok(table && gifts.every(it => table.textContent.includes(G.Leo.effectText(it.id))) &&
        table.textContent.split('지력 +10').length === 2, '수첩 소지품 표에서 효과와 지력 보너스를 한 번씩 표시');
      table.closest('.win').querySelector('.x').click();
      await notebook;
      const lang = G.I18N.lang;
      for (const { id } of G.I18N.LANGS) {
        G.I18N.lang = id;
        for (const it of gifts) {
          const text = G.Leo.effectText(it.id);
          if (!text || /[{}]/.test(text) || (id !== 'ko' && /[가-힣]/.test(text)) || !/\d/.test(text))
            throw Error([id, it.id, text].join(' '));
        }
      }
      G.I18N.lang = lang;
      ok(true, '지원 언어 전체에서 발명품 12종의 수치 표시');
      s.mates = [];
      const hold = (...ids) => { s.player.items = ids.map(id => ({ id: 'leo_' + id })); };
      const c = G.CITY_DATA[0], trade = G.Scenes.city.B.trade;
      hold();
      const local = c.goods[0], imported = G.GOODS.find(g => !R.sells(c, g.id) && g.p > 100).id;
      const normal = R.sellPrice(c, imported), quote = trade.sellP(c, imported), home = R.sellPrice(c, local);
      hold('odometer', 'odometer');
      ok(Math.abs(R.sellPrice(c, imported) - normal * 1.05) <= 1 && trade.sellP(c, imported) > quote &&
        R.sellPrice(c, local) === home && R.sellPrice(c, imported, { cabinEffects: false }) === normal,
        '수입품 매각가 +5%, 중복 보유·현지 판매품·별도 상선대 제외');
      hold('hygrometer');
      const fish = s.fleet.cargo.fish = { q: 1000, d: s.day - 301 };
      G.Cargo.daily();
      ok(G.Cargo.keep('fish') === 225 && G.Cargo.keep('salt') === 0 && G.Cargo.fresh('fish', fish, fish.d + 200) === 1 &&
        !G.Cargo.state('fish', fish).rot && fish.q === 1000, '보관 기간 연장과 매각 신선도·부패 판정 일치');
      R.storage().push(s.player.items.pop()); G.Cargo.daily();
      ok(G.Cargo.keep('fish') === 150 && G.Cargo.state('fish', fish).rot && fish.q < 1000, '보관함에 맡기면 기본 보관 기간 복귀');
      s.fleet.cargo = {}; s.fleet.ships = [R.newShip('galleon'), R.newShip('galleon')]; s.fleet.crew = 120;
      // 하루 사건과 날씨만 고정하고 실제 장면의 계산을 거친다.
      G.Game.newDay = () => []; U.chance = () => false; U.rf = (a, b) => (a + b) / 2;
      G.Game.go('land', { from: 0 });
      const board = G.LandBoard.create({ party: 100, guns: true, enemy: { name: '수비대', kind: 'garrison', n: 180 } },
        { region: 'iberia', terr: 'grass', weather: 'clear', feat: [null, null, null], hillSide: ['en', 'en', 'en'] });
      let damage;
      board.hit = (unit, value) => { damage = value; return 0; };
      async function attack(unit, ...ids) {
        hold(...ids); damage = 0; await board.attack(unit, [board.foes[0]], 1, {}); return damage;
      }
      for (const [type, id, other] of [['adm', 'tank', 'organ'], ['gun', 'organ', 'tank']]) {
        const unit = board.mine.find(u => u.type === type);
        const base = await attack(unit);
        ok(base > 0 && close(await attack(unit, id), base * 1.2) && close(await attack(unit, other), base),
          id + ' 해당 부대만 공격력 +20%');
      }
      let radius, sense;
      const terrain = G.Geo.terrain, reveal = G.State.revealChart, survey = G.Explore.sense;
      G.Geo.terrain = () => 'mountain'; G.State.revealChart = (x, y, r) => { radius = r; };
      G.Explore.sense = (mode, x, y, r) => { sense = r; return []; };
      async function march(...ids) {
        hold(...ids); s.fleet.fatigue = 20; s.player.gold = 100000;
        const cost = L.dailyCost(); await L.runDay();
        return { cost, paid: 100000 - s.player.gold, fatigue: s.fleet.fatigue, radius, sense };
      }
      const walk = await march(), scout = await march('ornithopter', 'odometer', 'parachute'), meal = await march('spit');
      ok(walk.radius > 0 && close(scout.radius, walk.radius * 1.5) && close(scout.sense, walk.sense * 1.5), '육상 지도와 발견물 탐지 반경 +50%');
      ok(scout.paid === scout.cost && Math.abs(scout.cost - walk.cost * .85) <= 1, '하루 경비 표시와 실제 차감액 −15%');
      ok(scout.fatigue < walk.fatigue && close(meal.fatigue, walk.fatigue - .3), '산악 행군 피로와 육상 식사 효과');
      G.Geo.terrain = terrain;
      const h = G.Hydro, old = { at: h.at, isWater: h.isWater, season: h.season };
      let flood = false;
      h.at = () => ({ width: 300 }); h.isWater = () => true; h.season = () => ({ flood });
      // 바다까지 뻗은 하구는 가짜 여울을 놓아도 건널 수 없다. 육지에서만 도하 효과를 잰다.
      const ford = (id = 'walk') => h.landEffect(2, 47, { mount: { id } });
      hold(); const slow = ford().speed;
      hold('waterwalk'); const fast = ford().speed, wagon = ford('wagon');
      ok(!h.landEffect(0, 0, { mount: { id: 'walk' } }).allowed, '물 위를 걷는 장치로도 바다는 걸어서 건널 수 없음');
      flood = true;
      ok(fast > slow && close(1 - fast, (1 - slow) / 2) && !wagon.allowed && !ford().allowed, '강 속도 손실 절반, 홍수와 마차 제한 유지');
      Object.assign(h, old);
      const party = s.loc.party;
      // 소나기 없음, 늪 발생, 일반 구조 판정은 실패. 두 판정을 모두 50%로 쓰는 초보 제독도 구분한다.
      async function swamp() {
        let roll = 0;
        U.chance = () => ++roll === 2;
        await L._test.terrainEvent('jungle');
        return s.loc.party;
      }
      const rescued = await swamp();
      hold();
      ok(rescued === party && await swamp() === party - 1, '물 위를 걷는 신발을 지닌 쪽만 늪에서 구조');
      U.chance = () => false;
      s.loc = { mode: 'sea', lon: -30, lat: 30, heading: 0 };
      G.Game.go('battle', { npc: { kind: 'navy', n: 1, ships: ['galleon'] } });
      B.noRender = true;
      const st = B.runtime();
      st.ships.forEach(b => { b.guns.n = 0; b.halt = true; });
      function hit(t, ...ids) {
        hold(...ids); t.hp = t.maxHp; t.salvoPressure = st.hitstop = 0;
        st.balls = [{ from: st.enFlag, target: t, hit: true, gun: 'saker', dmg: 10, t: 1, dur: 1,
          x: st.enFlag.x, y: st.enFlag.y, tx: t.x, ty: t.y }];
        B.update(.001); return t.maxHp - t.hp;
      }
      const flag = hit(st.myFlag), escort = hit(st.ships[1]);
      ok(flag > 0 && close(hit(st.myFlag, 'diving'), flag * .8) && close(hit(st.ships[1], 'diving'), escort), '기함의 일반 포격 내구 피해만 −20%');
      G.Game.go('sea', { fresh: true });
      G.Rain.daily = () => false;  // 폭풍 피해만 비교하도록 비 대책 선택은 생략한다.
      async function voyage({ storm = false, water = 60 } = {}, ...ids) {
        hold(...ids);
        const rt = sea.runtime(), f = s.fleet, sh = f.ships[0];
        sh.hp = sh.maxHp; f.crew = 120; f.fatigue = 20; f.food = 60; f.water = water;
        rt.stormPending = storm; rt.storm = rt.stormDays = 0;
        radius = 0;
        await Promise.race([sea.runDay(1), new Promise((_, fail) => setTimeout(() =>
          fail(Error('항해 대기 중 ' + document.body.innerText.slice(-240))), 8000))]);
        return { radius, loss: sh.maxHp - sh.hp, fatigue: f.fatigue };
      }
      const calm = await voyage(), sailing = await voyage({}, 'screw', 'spit');
      const dry = await voyage({ water: 0 }), hungry = await voyage({ water: 0 }, 'spit');
      const storm = await voyage({ storm: true }), guarded = await voyage({ storm: true }, 'anemometer');
      ok(calm.radius > 0 && close(sailing.radius, calm.radius * 1.4) && close(sailing.fatigue, calm.fatigue - .3),
        '해도 작성 반경 +40%와 항해 식사 효과');
      ok(storm.loss > 0 && close(guarded.loss, storm.loss * .7), '폭풍 내구 피해 −30%');
      ok(close(dry.fatigue, hungry.fatigue), '항해 중 물이 부족한 날에는 식사 효과 없음');
      G.State.revealChart = reveal;
      G.Explore.sense = survey;
    });
    await page.goto(root('catalog.html') + '?view=assets#items', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#grid.items', { state: 'attached', timeout: 15000 });
    await page.locator('#q').fill('레오나르도 다 빈치의 발명품');
    await page.waitForFunction(() => document.querySelectorAll('#grid.items button.card').length === 12, null, { timeout: 10000 });
    assert.match(await page.locator('#grid .card').filter({ hasText: '거울 글씨 공책' }).textContent(), /지력 \+10/);
    await page.locator('#grid .card').filter({ hasText: '거리를 재는 수레' }).click();
    assert.match(await page.locator('#detail').textContent(), /15%.*5%/);
    assert.deepEqual(errors, []);
    console.log('도감 12종 및 상세 화면, 페이지 예외·콘솔 오류 0건');
  } finally { clearTimeout(timeout); await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
