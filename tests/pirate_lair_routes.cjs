/* 제보 238 — 점령한 소굴에서 익힌 항로를 거슬러 자동 출항하고, 목적지 입항 검사까지 간다.
   BROWSER_EXE에 크롬 경로를 두고 node tests/pirate_lair_routes.cjs */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
    args: ['--use-angle=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = f => f.name === 'loop' ? 0 : raf(f);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown(), null, { timeout: 90000 });
    const zones = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      G.Nav.init();
      // 뱃길과 상관없는 해상 돌발 사건과 대화만 넘긴다.
      G.SEA_RISK.pirate = G.SEA_RISK.storm = 0;
      G.Disc.find = G.Disc.pickupLeft = G.Explore.report = G.Explore.milestones = async () => {};
      G.UI.say = G.UI.alert = async () => {};
      G.UI.ask = async (q, opts) => opts.find(o => !o.dis)?.value;
      G.Scenes.city.mate = async msg => { throw Error(msg); };
      G.Scenes.city.mateAsk = async (q, opts) => {
        const auto = opts.find(o => o.value === 'auto');
        if (auto?.dis) throw Error('자동 출항 단추가 잠겼다');
        return auto ? 'auto' : true;
      };
      return G.Lair.list().map(d => d.zone);
    });
    assert.equal(zones.length, 7);
    for (const zone of zones) {
      const result = await page.evaluate(async zone => {
        const d = G.Lair.data(zone), C = G.Scenes.city, sea = G.Scenes.sea;
        let seed = d.id;
        Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
        const s = G.State.newGame({ name: '항해 시험', nation: 'PT', job: 'explorer', age: 25, birth: { m: 1, d: 1 },
          st: { str: 62, int: 70, mar: 65, cha: 67 }, sk: { nav: 2 }, lg: G.LANGS.map(() => 3), diff: 'normal' });
        Object.assign(s.settings, { res: 0.35, autosave: false, sound: 0, music: 0 });
        s.flags.prologue = true;
        s.date = { y: 1520, m: 5, d: 7 };
        s.player.born.y = s.date.y - 25;
        s.fleet.food = s.fleet.water = 9999;
        G.Lair._hold(zone);
        const dest = G.CITY_DATA[d.ref];
        if (!s.known.includes(dest.id)) s.known.push(dest.id);
        G.Routes.record(dest.id, d.id, 4);
        // 일지를 불러올 때와 같은 방식으로 소굴을 복원한다.
        G.Lair.apply();
        const from = G.CITY_DATA[d.id];
        s.loc = { mode: 'city', city: from.id, lon: from.lon, lat: from.lat, via: 'sea' };
        const label = from.name + ' → ' + dest.name;
        if (!G.R.cityExists(dest) || !G.Lair.held(zone)) throw Error(label + ' 항구 없음');
        if (!(G.Routes.estDays(dest.id, from.id) > 0)) throw Error(label + ' 소굴로 향하는 뱃길 없음');
        const tick = () => new Promise(r => setTimeout(r, 5));
        let reached = null;
        C.handleEntry = async c => { reached = c.id; return false; };
        const departure = C.B.harbor.depart(from);
        for (let i = 0; i < 100 && !document.querySelector('.autodest'); i++) await tick();
        const row = [...document.querySelectorAll('.autodest .choice')].find(el => el.dataset.summaryLabel === dest.name);
        if (!row) throw Error(label + ' 목적지 목록에서 누락');
        row.click();
        await departure;
        for (let i = 0; i < 1000 && sea.planningRoute(); i++) await tick();
        const st = sea.runtime();
        if (!st?.autoOn || st.target?.city?.id !== dest.id || !st.path?.length || st.direct || s.loc.from !== from.id) {
          throw Error(label + ' 자동항해 시작 실패');
        }
        st.speed = 4;
        for (let i = 0; i < 3000 && reached === null; i++) {
          st.npcs = [];
          sea.update(0.1);
          if (st.busy || i % 40 === 0) await tick();
        }
        if (reached !== dest.id) throw Error(label + ' 도착 실패 ' + JSON.stringify([s.loc, reached, st.busy, st.paused, s.fleet.daysOut]));
        return { label, days: s.fleet.daysOut };
      }, zone);
      console.log(result.label + ' 입항 확인 · ' + result.days + '일');
    }
    assert.deepEqual(errors, []);
    console.log('소굴 7곳 자동 출항과 도착 확인, 오류 0건');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
