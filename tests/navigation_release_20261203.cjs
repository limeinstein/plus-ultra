/* Smoke checks for the new route, return order, and discovery state in source and packaged web builds. */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

const root = path.resolve(__dirname, '..');
const url = process.env.WEB_BASE ? new URL('index.html', process.env.WEB_BASE).href
  : pathToFileURL(path.join(root, 'index.html')).href;

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE,
    args: ['--allow-file-access-from-files', '--use-angle=d3d11', '--enable-gpu'],
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.addInitScript(() => {
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => {
        const source = String(callback);
        const gameLoop = callback.name === 'loop' || (source.includes('.frameDue(') && source.includes('.scene.update('));
        return gameLoop ? 0 : frame(callback);
      };
    });
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { timeout: 120000 });

    const navigation = await page.evaluate(async () => {
      const { Game, State, R, Scenes, Hydro, Loader } = G;
      await Game.ensureGeo();
      const newGame = () => State.newGame({
        name: '수로·발견 점검', nation: 'PT', job: 'explorer', age: 24,
        birth: { m: 4, d: 12 }, st: { str: 60, int: 60, mar: 60, cha: 60 },
        sk: Object.fromEntries(G.SKILLS.map(skill => [skill.id, 1])), lg: G.LANGS.map(() => 1),
        diff: 'normal',
      });
      const state = Game.state = newGame();
      state.flags.prologue = true;
      Object.assign(state.settings, { res: 0.35, music: 0, sound: 0 });
      state.date = { y: 1684, m: 5, d: 1 };
      state.fleet.ships = [R.newShip('maengseon')];
      Object.assign(state.fleet, { crew: 38, food: 2000, water: 2000 });
      const ayutthaya = G.CITY_DATA[162];
      const malacca = G.CITY_DATA[160];
      await Game.go('sea', { depart: ayutthaya.id });
      await Loader.hide();
      const sea = Scenes.sea;
      const course = sea.runtime();
      const departureRiver = Hydro.at(state.loc.lon, state.loc.lat)?.route?.id;
      Object.assign(course, { dayAcc: -1e6, tipScan: Infinity, speed: 4 });
      await sea.goCity(malacca.id);
      for (let i = 0; i < 1000 && course.path && !course.paused; i++) {
        course.npcs = [];
        sea.update(0.1);
      }
      const arrived = course.pendingPort === malacca && !course.navigationBlocked;
      const nile = Hydro.routes().find(route => route.id === 'nile');
      const mouth = nile.pts[0];
      state.fleet.ships = [R.newShip('lgalleon')];
      Object.assign(state.loc, { lon: mouth[0], lat: mouth[1] });
      Object.assign(course, { autoOn: true, speedBeforeAuto: 2, pendingPort: null });
      const rejected = await sea.setTarget(...nile.pts.at(-1), null) === false;
      sea.resume();
      const stayedStopped = rejected && course.paused && course.navigationBlocked && !course.path &&
        !course.target && !course.autoOn && course.speed === 2 && sea.shipSpeed() === 0;
      const reason = Hydro.lastReason;
      sea.takeCourse(0);
      const manualRecovered = !course.navigationBlocked && !course.paused;

      state.date = { y: 1500, m: 5, d: 15 };
      const home = state.player.home;
      await Game.go('land', { from: home });
      await Loader.hide();
      const land = Scenes.land;
      const walking = land.runtime();
      const origin = [state.loc.lon, state.loc.lat];
      let nearby;
      for (let i = 0; i < 16 && !nearby; i++) {
        const theta = Math.PI * i / 8;
        const point = [origin[0] + Math.cos(theta) * 0.55, origin[1] + Math.sin(theta) * 0.55];
        if (G.Geo.dist(...point, state.loc.base.lon, state.loc.base.lat) >= 0.35 &&
          G.LandNav.clear(origin, point)) nearby = point;
      }
      if (!nearby) throw new Error('출발 성문에서 이어진 육상 시험 지점을 찾지 못했습니다.');
      [state.loc.lon, state.loc.lat] = nearby;
      land.routeTo(nearby[0] + 0.04, nearby[1]);
      Object.assign(walking, {
        keys: { right: true }, dir: [1, 0], goCity: malacca, followArmed: true,
        pointerWalk: true, pointerWant: nearby,
      });
      window.releaseRoute = { origin, walking, before: walking.path, newGame };
      return { departureRiver, arrived, stayedStopped, reason, manualRecovered };
    });
    assert.equal(navigation.departureRiver, 'chaophraya');
    assert.equal(navigation.arrived, true, '아유타야에서 말라카 입항까지 도착');
    assert.equal(navigation.stayedStopped, true, '수로 제한에 걸리면 현재 항로를 정리하고 정지');
    assert.match(navigation.reason, /수심|수로/);
    assert.equal(navigation.manualRecovered, true, '새 침로 지정으로 항해 재개');

    const back = page.getByRole('button', { name: '출발지 복귀', exact: true }).first();
    await back.click();
    await page.getByText('그만둔다', { exact: true }).last().click();
    assert.equal(await page.evaluate(() => {
      const { walking, before } = window.releaseRoute;
      return walking.path === before && walking.goCity?.id === 160 && !!walking.keys.right;
    }), true, '복귀 취소 뒤에도 기존 이동 지시 유지');
    await back.click();
    await page.getByText('돌아간다', { exact: true }).last().click();

    const discoveries = await page.evaluate(() => {
      const { walking, origin, newGame } = window.releaseRoute;
      const returned = walking.path?.goal && G.Geo.dist(...walking.path.goal, ...origin) < 0.001 &&
        !Object.keys(walking.keys).length && !walking.dir && !walking.goCity && !walking.followArmed &&
        !walking.pointerWalk && !walking.paused;
      const state = G.Game.state;
      state.date = { y: 1640, m: 5, d: 1 };
      state.disc.moctezuma = { me: true, found: 15760101 };
      delete state.discMove;
      G.DiscMove.apply();
      const oldLocation = G.DiscMove.stage('moctezuma') === 2 && G.DISC.moctezuma.city === 52;

      const frontier = G.FRONTIERS.find(item => item.ids.length > 0);
      const record = { me: true, found: 15300101 };
      const a = newGame();
      const b = newGame();
      G.Game.state = a;
      a.disc = { [frontier.ids[0]]: record };
      b.disc = { [G.DISCOVERIES.find(item => !frontier.ids.includes(item.id)).id]: record };
      const aCount = G.Frontier.state(frontier.id).found;
      G.Game.state = b;
      const bCount = G.Frontier.state(frontier.id).found;
      b.disc = { [frontier.ids[0]]: record };
      G.Frontier.invalidate();
      const refreshedCount = G.Frontier.state(frontier.id).found;

      const laterCity = G.CITY_DATA.find(city => city?.founded > 1480 && !city.until);
      const building = { ...G.DISC.colosseum, city: laterCity.id };
      b.hints[building.id] = { src: 'book:test' };
      b.date.y = laterCity.founded - 1;
      const earlyCityHidden = !G.Disc.inTown(building) && !G.Disc.checkCity(laterCity.id).length;
      b.date.y = laterCity.founded;
      const cityOpened = G.Disc.inTown(building);
      G.Game.state = state;
      return { returned, oldLocation, aCount, bCount, refreshedCount, earlyCityHidden, cityOpened };
    });
    assert.deepEqual(discoveries, {
      returned: true, oldLocation: true, aCount: 1, bCount: 0, refreshedCount: 1,
      earlyCityHidden: true, cityOpened: true,
    });
    assert.deepEqual(errors, []);
    const report = {
      ...await page.evaluate(() => ({ version: G.Scenes.title.version, channel: window.PU_WEB_CHANNEL || 'stable' })),
      url: page.url(),
      navigation, discoveries, errors,
    };
    if (process.env.OUT) {
      fs.mkdirSync(process.env.OUT, { recursive: true });
      fs.writeFileSync(path.join(process.env.OUT, 'browser-checks.json'), JSON.stringify(report, null, 2));
    }
    console.log(JSON.stringify(report));
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
