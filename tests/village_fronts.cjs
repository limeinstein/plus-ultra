/* 파일판 마을 거리. 정면과 전경을 구별하고 제독이 각 문으로 들어가는지 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const kinds = ['trade', 'market', 'tavern', 'inn', 'guild', 'church', 'gate'];

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files']
  });
  try {
    const errors = [];
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown(), null, { timeout: 90000 });
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.Game.state = G.State.newGame({ name: '마을 답사', nation: 'PT', job: 'adventurer', age: 24,
        birth: { m: 4, d: 12 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      Object.assign(s.settings, { res: .35, music: 0, sound: 0, autosave: false });
      s.flags.prologue = true;
      G.State.save = () => false;
      G.UI.say = async () => {};
      G.UI.ask = async (text, options) => options.at(-1).value;
      G.U.chance = () => false;
      // 정면 그림을 못 읽어도 거리용 후보에 전경이 섞이면 안 된다.
      const has = G.Img.has, home = s.loc.city;
      try {
        G.Img.has = k => has(k) && !k.startsWith('exteriors/front/');
        for (const c of G.CITY_DATA.filter(Boolean)) {
          s.loc.city = c.id;
          const wrong = G.Town.streetKeys(c).filter(k => /^plant-native-20261119\/exterior_/.test(G.Img.path(k)));
          if (wrong.length) throw Error(c.name + ' 거리에서 전경 선택 ' + wrong);
        }
      } finally { G.Img.has = has; s.loc.city = home; }
    });
    for (let id = 316; id <= 326; id++) {
      await page.evaluate(id => G.Game.go('city', { cityId: id, load: true }), id);
      await page.waitForFunction(id => G.Town.city()?.id === id && !G.Scenes.city.isBusy() && !G.UI.busy(), id, { timeout: 60000 });
      const facilities = await page.evaluate(() => {
        const t = G.Town.runtime(), id = t.city.id, I = G.Img;
        if (t.scenery !== 'backgrounds/' + id || !t.bg) throw Error('원경 누락 ' + id);
        if (G.TOWN_LIGHTS[t.scenery][1].length) throw Error('원경에 잘못 붙은 창문 불빛 ' + id);
        return t.items.map(it => {
          const k = it.artKey, suffix = it.kind + '@' + id;
          if (k !== 'exteriors/front/' + suffix || !G.EXT_DOORS[k] || it.flip) throw Error('정면 연결 ' + k);
          const spots = G.TOWN_LIGHTS[k];
          if (it.kind === 'tavern' ? spots?.[0].length !== 1 : spots) throw Error('화덕 조명 오류 ' + k);
          const scenes = I.chain.exterior(it.kind, t.city, it.arg).filter(key => !key.startsWith('exteriors/front/'));
          if (I.pick(scenes) !== 'exteriors/' + suffix) throw Error('전경 연결 ' + suffix);
          const { width: w, height: h } = it.cv;
          const data = it.cv.getContext('2d').getImageData(0, 0, w, h).data;
          const alpha = (x, y) => data[(y * w + x) * 4 + 3];
          if (alpha(0, 0) > 8 || alpha(w - 1, 0) > 8) throw Error('불투명한 모서리 ' + k);
          if (it.kind === 'gate' && alpha(Math.floor(w * it.door.cx), h >> 1) > 8) throw Error('막힌 성문 ' + k);
          let ground = 0;
          for (let x = 0; x < w; x++) if (alpha(x, Math.floor(h * .98)) > 128) ground++;
          if (ground < w * .04) throw Error('바닥에서 뜬 그림 ' + k);
          return it.kind;
        });
      });
      assert.deepEqual(facilities, kinds);
      for (const kind of facilities) {
        const room = await page.evaluate(async kind => {
          const T = G.Town, C = G.Scenes.city, it = T.item(kind), t = T.runtime();
          const visit = C.visit(kind, it.arg);
          for (let i = 0; i < 30; i++) T.update(.05);
          let timer;
          try {
            await Promise.race([visit, new Promise((_, fail) => {
              timer = setTimeout(() => fail(Error(it.artKey + ' 입장 시간 초과')), 15000);
            })]);
          } finally { clearTimeout(timer); }
          const current = C.current();
          if (!T.hidden() || current?.kind !== kind || Math.abs(t.hero.x - it.x - it.w * it.door.cx) >= 24)
            throw Error('문 위치 또는 입장 오류 ' + it.artKey);
          const key = G.Img.pick(C.interiorKeys(...current.room));
          if (!G.Img.get(key)) throw Error('실내 그림 누락 ' + key);
          await C.leave();
          return key;
        }, kind);
        assert.equal(room, 'interiors/' + kind + '@' + id);
      }
      console.log(id, '원경과 정면, 문 위치, 실내', facilities.length, '곳 통과');
    }
    await page.waitForFunction(() => !G.Img.busy());
    assert.deepEqual(await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !G.PORTRAIT_REJECTED_HALVES?.[k])), []);
    assert.deepEqual(errors, []);
    console.log('그림 누락·브라우저 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
