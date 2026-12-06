/* 육상 주민의 지역 선택, 짝 초상, 실제 만남 대화 (BROWSER_EXE=Chrome 경로). */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
let pw;
try { pw = require('playwright'); } catch (_) { pw = require('../tools/procedural_art/node_modules/playwright-core'); }

const cases = [
  ['리스본', -9.14, 38.72, 'ib'], ['세비야', -5.98, 37.39, 'ib'], ['런던', -0.12, 51.51, 'ne'],
  ['파리', 2.35, 48.86, 'ne'], ['로마', 12.50, 41.90, 'it'], ['몰타', 14.51, 35.90, 'it'],
  ['아테네', 23.72, 37.98, 'gr'], ['크레타', 25.13, 35.34, 'gr'],
  ['모스크바', 37.62, 55.75, 'ru'], ['튀니스', 10.18, 36.81, 'maghreb'], ['페스', -5.00, 34.04, 'maghreb'],
  ['이스탄불', 28.98, 41.01, 'is'], ['카이로', 31.24, 30.04, 'is'], ['이스파한', 51.67, 32.65, 'pe'],
  ['팀북투', -3.00, 16.77, 'af'], ['음반자콩구', 14.24, -6.27, 'tr'], ['몸바사', 39.67, -4.05, 'sw'],
  ['희망봉', 18.48, -34.36, 'south'], ['델리', 77.21, 28.61, 'in'], ['아유타야', 100.55, 14.35, 'se'],
  ['베이징', 116.41, 39.90, 'cn'], ['한양', 126.98, 37.57, 'kr'], ['교토', 135.77, 35.01, 'jp'],
  ['울란바토르', 106.91, 47.92, 'st'], ['타슈켄트', 69.24, 41.31, 'st'], ['북미 동부', -77, 38, 'na'],
  ['멕시코 고원', -99, 19, 'az'], ['쿠스코', -71.98, -13.52, 'an'], ['브라질 동부', -43.17, -22.91, 'sa'],
  ['오스트레일리아 남동부', 151.21, -33.87, 'au'], ['사모아', -171.75, -13.83, 'oc'], ['피지', 178.45, -18.14, 'oc'],
];
const prefix = 'portraits/npc/native-elders/';

(async function () {
  const browser = await pw.chromium.launch({
    executablePath: process.env.BROWSER_EXE || undefined,
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.busy(), null, { timeout: 90000 });

    const results = await page.evaluate(async (cases) => {
      const result = [];
      for (const [place, lon, lat] of cases) {
        const spec = G.Art.nativeSpec('검사:' + place, lon, lat);
        const faces = G.Art.portraitKeys(spec), halves = G.Img.chain.halfFor(faces);
        const [face, half] = await Promise.all([G.Img.load(faces[0]), G.Img.load(halves[0])]);
        const dimensions = img => img && [img.naturalWidth, img.naturalHeight];
        result.push([place, G.Art.nativeStyle(lon, lat), spec.g, spec.age, faces, halves, dimensions(face), dimensions(half)]);
      }
      return result;
    }, cases);
    assert.deepEqual(results, cases.map(([place, , , region]) =>
      [place, region, 'm', 'old', [prefix + region], [prefix + region + '_half'], [640, 640], [1024, 1536]]));

    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.State.newGame({ name: '김소영', g: 'f', nation: 'PT', job: 'adventurer', age: 30,
        birth: { m: 4, d: 12 }, st: { str: 70, int: 70, mar: 70, cha: 70 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      Object.assign(s.settings, { res: 0.35, sound: 0, music: 0 });
      s.prologueDone = true;
      s.player.look = 'soyoung';
      s.player.portrait = G.Art.portraitSpec({ seed: 'song_soyoung', culture: 'asia', g: 'f', age: 'young' });
      G.Game.state = s;
      G.Game.go('land', { from: 0, mount: { id: 'walk', n: 0 } });
      G.Pace.ok = () => true;
      G.Tutorial.quiet = () => false;
      G.Disc.checkLand = () => ({ hits: [] });
      G.Explore.sense = () => [];
      G.JourneyEv.landDay = async () => false;
      const chance = G.U.chance, rand = G.U.rand;
      // 시험에서는 주민이 등장하는 만남만 정해 놓고, 실제 대화창을 연다.
      function caller() { return new Error().stack.split('\n')[3]; }
      G.U.chance = p => caller().includes('runDay') ? p === 0.1 : chance(p);
      G.U.rand = () => caller().includes('encounter') ? 0.1 : rand();
      window.nativeElderTestDay = G.Scenes.land.runDay();
    });
    await page.getByText('선물을 준다', { exact: true }).last().waitFor({ timeout: 20000 });
    await page.locator('.dlg-actor.right canvas[data-img="' + prefix + 'ib"]').waitFor();
    await page.locator('.dlg-actor.left canvas[data-portrait-frame="portraits/player/soyoung"][data-img="characters/player_half_soyoung"]').waitFor();
    if (process.env.NATIVE_ELDER_SHOT) {
      await page.waitForFunction(() => !G.Img.busy() && !document.querySelector('#boot-loader.on, #boot-loader.out'));
      assert.deepEqual(await page.evaluate(() => G.Img.list('').filter(
        k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k))), []);
      await page.screenshot({ path: process.env.NATIVE_ELDER_SHOT });
    }
    await page.getByText('지나간다', { exact: true }).last().click();
    await page.evaluate(() => window.nativeElderTestDay);

    // 무릎상 구도를 쓰는 대화에서도 같은 지역·같은 인물의 짝을 읽는다.
    await page.evaluate(() => {
      const portrait = G.Art.nativeSpec('무릎상 시험', 2.35, 48.86);
      window.nativeElderKnee = G.UI.ask('현지 주민과 마주 섰다.', [{ label: '닫는다', value: true }],
        { name: portrait.localName, portrait, special: true });
    });
    await page.waitForFunction(() => [...document.querySelectorAll('.dlg-actor.right.tall img')].some(
      img => img.src.endsWith('/portraits/npc/native-elders/ne_half.webp') && img.naturalWidth === 1024));
    await page.getByText('닫는다', { exact: true }).last().click();
    await page.evaluate(() => window.nativeElderKnee);
    assert.deepEqual(errors, []);
    console.log(`${cases.length}곳의 지역별 노인 초상 짝, 리스본 주민 만남, 무릎상 대화 확인 · 콘솔 오류 0건`);
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
