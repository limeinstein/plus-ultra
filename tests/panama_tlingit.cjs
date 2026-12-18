/* 파나마 지협 양안 입항과 틀링깃 마을 거리 점검. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'output/panama-tlingit-20261218');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, locale: 'ko-KR' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.stack || e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push([m.text(), m.location().url]); });
    await page.addInitScript(() => {
      let seed = 73471;
      Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown(), null, { timeout: 90000 });
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.Game.state = G.State.newGame({ name: '항구 시험', nation: 'ES', job: 'explorer', age: 24,
        birth: { m: 2, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      s.flags.prologue = true;
      Object.assign(s.settings, { res: .35, music: 0, sound: 0, autosave: false });
      s.date = { y: 1550, m: 7, d: 1 };
      s.player.born.y = 1526;
      s.known.push(210, 270, 324);
      G.Game.go('sea', { depart: 210 });
      s.rain.asked = true;
    });
    async function capture(name) {
      if (!process.env.CAPTURE) return;
      require('node:fs').mkdirSync(out, { recursive: true });
      await page.waitForFunction(() => !G.Img.busy(), null, { timeout: 60000 });
      await page.evaluate(async () => {
        // 거리를 다시 열 때 새로 뽑힌 행인의 걷는 그림은 따로 읽힌다.
        const keys = G.Town.folks().flatMap(f => (f.frames || []).map(frame => frame.k));
        await G.Img.preload([...new Set(keys)].map(k => [k]));
        if (keys.some(k => !G.Img.get(k))) throw Error('거리 사람 그림을 읽지 못했다.');
        document.querySelectorAll('.toasts .toast').forEach(t => t.click());
        G.Town.redraw();
        G.Town.update(1 / 30);
      });
      await page.waitForFunction(() => !document.querySelector('.toasts .toast') && !G.Img.busy());
      assert.deepEqual(await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k))), []);
      await page.screenshot({ path: path.join(out, name + '.png') });
    }
    // 1550년에는 카리브해 쪽 포르토벨로가 없다. 예전에는 이 물가까지 파나마 입항 범위였다.
    const atlantic = await page.evaluate(() => {
      const s = G.Game.state, sea = G.Scenes.sea;
      Object.assign(s.loc, { lon: -79.8, lat: 9.28 });
      G.Game.state = G.State.deserialize(G.State.serialize());
      G.Game.go('sea', { fresh: true });
      const st = sea.runtime(), l = G.Game.state.loc;
      Object.assign(st, { tipScan: Infinity, dayAcc: -1e6 });
      return [G.Hydro.canSail(l.lon, l.lat), G.Geo.dist(l.lon, l.lat, -79.497, 8.833) < .55, sea.portNear()?.id ?? null];
    });
    assert.deepEqual(atlantic, [true, true, null]);
    const button = page.locator('.portbtn');
    assert(await button.evaluate(b => b.classList.contains('disabled')), '카리브해에서 입항 단추가 켜졌다.');
    await button.evaluate(b => b.click());
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    assert(await page.evaluate(() => G.Game.sceneName === 'sea' && !G.UI.busy() && !G.Scenes.sea.runtime().busy));
    const seaResult = await page.evaluate(async () => {
      const s = G.Game.state, sea = G.Scenes.sea, st = sea.runtime();
      const panama = G.CITY_DATA[210], portobelo = G.CITY_DATA[270];
      for (const [lon, lat] of [[-79.7, 9.3], [-79.8, 9.28], [-79.8, 9.42]]) {
        Object.assign(s.loc, { lon, lat });
        if (!G.Hydro.canSail(lon, lat) || sea.portNear() || await sea.enterPort(panama)) throw Error('지협을 건너 입항 ' + [lon, lat]);
      }
      // 두 도시를 모두 알 때도 지정한 목적지가 다른 항구로 바뀌지 않아야 한다.
      s.date.y = 1600;
      s.player.born.y = 1576;
      Object.assign(s.loc, { lon: -79.66, lat: 9.65 });
      if (sea.portNear() !== portobelo) throw Error('카리브해 쪽 부두');
      Object.assign(s.loc, { lon: -79.51, lat: 8.91 });
      if (sea.portNear() !== panama || await sea.enterPort(portobelo)) throw Error('반대편 항구로 자동 입항');
      Object.assign(s.loc, { lon: -79.8, lat: 9.28 });
      if (!await sea.goCity(210) || st.direct || !st.path?.some(p => p[1] < -50)) throw Error('남미 우회 항로');
      const distance = G.Nav.length(st.path);
      // 태평양 쪽에서는 실제 조타와 도착 예약을 거쳐 입항한다.
      Object.assign(s.loc, { lon: -79.5, lat: 8.1, heading: Math.PI / 2 });
      if (!await sea.goCity(210)) throw Error('파나마행 항로');
      sea.noRender = true;
      for (let i = 0; st.path && i < 600; i++) {
        st.npcs = [];
        sea.update(1 / 30);
        if (!G.Hydro.canSail(s.loc.lon, s.loc.lat)) throw Error('뭍을 건넜다.');
      }
      sea.noRender = false;
      if (st.pendingPort !== panama || sea.portNear() !== panama) throw Error('파나마 미도착 ' + JSON.stringify(s.loc));
      s.poca = { done: true };   // 포카혼타스의 첫 입항 육상전은 마친 일지다.
      // 입항 후 사건 대화와 각 시설의 인사는 넘긴다.
      G.UI.say = async () => {};
      G.UI.ask = async (text, options) => options[options.length - 1].value;
      G.U.chance = () => false;
      sea.update(0);
      return distance;
    });
    await page.waitForFunction(() => G.Game.sceneName === 'city' && G.Game.state.loc.city === 210 && G.Town.city()?.id === 210 && !G.Scenes.city.isBusy() && !G.UI.busy(), null, {timeout: 60000}).catch(async e => {
      console.log(await page.evaluate(() => [G.Game.sceneName, G.Game.state.loc, document.body.innerText.slice(-480)]), errors);
      throw e;
    });
    const departed = await page.evaluate(() => {
      G.Game.go('sea', { depart: 210 });
      const l = G.Game.state.loc;
      return [l.lon, l.lat, G.Scenes.sea.portNear()?.id];
    });
    assert.deepEqual(departed, [-79.497, 8.833, 210]);
    assert.equal(await button.locator('.pn').textContent(), '파나마 입항');
    console.log('지협 양안, 시험 일지 복원, 단추와 Enter, 남미 우회, 태평양 입출항 통과', seaResult);
    await page.evaluate(() => G.Game.go('city', { cityId: 324, load: true }));
    await page.waitForFunction(() => G.Town.city()?.id === 324 && !G.Scenes.city.isBusy() && !G.UI.busy() && document.querySelector('.city-banner'));
    const kinds = await page.evaluate(() => {
      const t = G.Town.runtime(), I = G.Img;
      if (I.pick(I.chain.bg(t.city)) !== 'backgrounds/324') throw Error('마을 배경');
      return t.items.map(it => {
        const k = it.artKey, cv = it.cv, w = cv.width, h = cv.height;
        if (k !== 'exteriors/front/' + it.kind + '@324' || !G.EXT_DOORS[k]) throw Error('정면 그림·문 위치 ' + k);
        if (I.pick(I.chain.exterior(it.kind, G.CITY_DATA[323])) === k) throw Error('다른 마을에 잘못 연결 ' + k);
        const data = cv.getContext('2d').getImageData(0, 0, w, h).data;
        const alpha = (x, y) => data[(y * w + x) * 4 + 3];
        if (alpha(0, 0) > 8 || alpha(w - 1, 0) > 8 || (it.kind === 'gate' && alpha(w >> 1, h >> 1) > 8)) throw Error('배경 불투명 ' + k);
        let ground = 0;
        for (let x = 0; x < w; x++) if (alpha(x, Math.floor(h * .98)) > 128) ground++;
        if (ground < w * .04) throw Error('바닥에서 뜬 그림 ' + k);
        return it.kind;
      });
    });
    assert.deepEqual(kinds, ['trade', 'market', 'tavern', 'inn', 'guild', 'church', 'gate']);

    for (const kind of kinds) {
      const entered = await page.evaluate(async kind => {
        const T = G.Town, C = G.Scenes.city, it = T.item(kind), town = T.runtime();
        // 기존 전경은 거리 정면과 구분해 이전 열쇠로 계속 불러올 수 있어야 한다.
        const original = await G.Img.resolve(G.Img.chain.exterior(kind, town.city, it.arg).filter(k => !k.startsWith('exteriors/front/')));
        if (original?.key !== 'exteriors/' + kind + '@324') throw Error('전경 연결 ' + kind);
        const visit = C.visit(kind, it.arg);
        for (let i = 0; i < 24; i++) T.update(.05);
        let timer;
        try {
          await Promise.race([visit, new Promise((_, fail) => { timer = setTimeout(() => fail(Error(kind + ' 입장 시간 초과')), 15000); })]);
        } finally { clearTimeout(timer); }
        const key = G.Img.pick(C.interiorKeys(kind, town.city, it.arg));
        if (!G.Img.get(key)) throw Error('실내 그림을 읽지 못했다 ' + key);
        return [C.current()?.kind, T.hidden(), Math.abs(town.hero.x - it.x - it.w * it.door.cx) < 24, key];
      }, kind);
      assert.deepEqual(entered, [kind, true, true, 'interiors/' + kind + '@324']);
      console.log('문턱과 실내 확인', kind);
      await page.evaluate(() => G.Scenes.city.leave());
      await capture(kind);
    }
    assert.deepEqual(errors, []);
    console.log('브라우저 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

