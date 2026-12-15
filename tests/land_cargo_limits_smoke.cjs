/* 육상 사건으로 받은 식량·물과 주민 교환품이 부피·무게 한도를 지키는지 점검한다.
   node tests/land_cargo_limits_smoke.cjs */
'use strict';
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || undefined,
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route('https://**/*', r => r.fulfill({ status: 200, body: '{}' }));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 120000 });
    const cases = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.Game.state = G.State.newGame({ name: '보급 시험', nation: 'PT', job: 'explorer', age: 30,
        birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      const R = G.R, U = G.U, L = G.Scenes.land, T = L._test, f = s.fleet, results = [];
      s.loc = { mode: 'land', lon: -9.14, lat: 38.72, party: 40, days: 0 };
      f.crew = s.loc.party;
      s.player.gold = 10000;
      G.UI.say = async () => {};
      G.UI.toast = () => {};
      G.EventFx.show = () => null;
      G.JourneyEv.during = (_, say) => say();
      G.Pace.ok = () => true;
      L.beastCharge = async () => true;
      G.Games.landWar = async o => ({ res: 'win', left: o.party });
      function check(label, valid) {
        if (!valid || R.freeVol() < 0 || G.Cargo.wfree() < 0) throw new Error(label + ' 남은 부피 ' + R.freeVol() + ' 무게 ' + G.Cargo.wfree());
        results.push(label);
      }
      function fill(space) {
        f.food = f.water = f.mat = 0;
        f.cargo = {};
        f.cargo.pepper = { q: R.freeVol() - space, cost: 1 };
      }
      U.rand = () => 0.8;
      U.rf = (a, b) => (a + b) / 2;
      U.chance = () => true;
      fill(0);
      await T.terrainEvent('grass');
      check('만재 중 소나기', f.water === 0);
      await T.encounter('grass');
      check('만재 중 샘', f.water === 0);
      await L.landBattle('들짐승', 12, true);
      check('만재 중 사냥 전리품', f.food === 0);
      fill(1);
      await T.terrainEvent('steppe');
      check('남은 한 칸에 들소 고기', f.food === 1);
      U.chance = () => false;
      fill(1);
      await T.terrainEvent('forest');
      check('남은 한 칸에 채집', f.food === 1);
      fill(2);
      await T.terrainEvent('desert');
      check('남은 두 칸에 오아시스 물', f.water === 2);
      fill(3);
      G.UI.ask = async () => 'gold';
      U.chance = p => p > 0.5;
      await T.nativeGift({});
      check('주민의 답례를 세 칸에 나눠 싣기', f.food === 2 && f.water === 1);
      // 가까운 도시의 교환품을 철광석으로 고정해 부피와 무게가 각각 모자랄 때를 분리한다.
      G.UI.ask = async (_, opts) => opts.some(o => o.value === 'trade') ? 'trade' : 1;
      U.rand = () => 0.1;
      U.ri = () => 4;
      U.pick = () => 'iron';
      G.Disc.checkTrade = () => [];
      const gold = s.player.gold, food = Math.round(R.dailyUse() * 4);
      fill(food + 3);
      await T.encounter('grass');
      check('부피 부족 시 금화와 화물 보전', s.player.gold === gold && !f.cargo.iron && f.food === 0);
      f.cargo = {};
      const ore = Math.floor((G.Cargo.wfree() - food - 4) / G.Cargo.wt('iron'));
      f.cargo.iron = { q: ore, cost: 1 };
      check('가벼운 짐은 들어가지만 철광석은 무게 초과', R.free() >= food + 4 && G.Cargo.wfree() < food + G.Cargo.wt('iron') * 4);
      await T.encounter('grass');
      check('무게 부족 시 금화와 화물 보전', s.player.gold === gold && f.cargo.iron.q === ore && f.food === 0);
      fill(food + 4);
      await T.encounter('grass');
      check('빈 칸이 딱 맞을 때 전량 교환', s.player.gold === gold - 108 && f.cargo.iron.q === 4 && f.food === food && R.freeVol() === 0);
      return results;
    });
    assert.deepEqual(errors, []);
    console.log(cases.join('\n'), '\n통과', cases.length, '건, 페이지·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
