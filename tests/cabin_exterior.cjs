/* 기함 선실 → 배 외관. 배별 꾸밈과 전 선종, 입체 그림 복구, 일지와 배치 불변을 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const out = process.env.CABIN_EXTERIOR_OUT;
if (out) fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title');
    const totals = await page.evaluate(async () => {
      await G.Game.ensureGeo(); G.Tutorial.active = () => false;
      const s = G.State.newGame({ name: '바다', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.settings.autosave = false; s.settings.res = .35;
      s.date.y = 1650;  // 모든 선종이 공개된 뒤 두 가지 그리기 방식으로 한 차례씩 확인한다.
      const ship = (type, name, opt) => Object.assign(G.R.newShip(type, name), opt);
      s.fleet.ships = [
        ship('galleon', '에스페란사', { fig: 'angel', sailDesign: 'nation_portugal', sailColor: '#e2cd9c' }),
        ship('galleon', '샛별', { fig: 'r_stave', sailShape: 'gaff', sailDesign: 'stripes', sailColor: '#234989', sailInk: '#ecc46f' }),
        ship('galleon', '새벽', { sails: ['lat', 'bat', 'sq'] }),
        ship('geobukseon', '한산', { fig: 'seahorse' })
      ];
      s.moored = { 0: [ship('barca', '별빛')] };
      G.CabinView.open({ yard: G.CITY_DATA[0] });
      const figs = Object.values(G.FIGUREHEAD);
      return { types: G.SHIP_TYPES.map(t => t.id), models: G.ShipModels.ids,
        figures: figs.length, missing: figs.filter(f => !G.Img.pick(G.Img.chain.figurehead(f))).map(f => f.id) };
    });
    assert.deepEqual(totals.missing, []);
    assert.deepEqual([...totals.types].sort(), [...totals.models].sort());
    await page.waitForSelector('.cb-stage.art-ready');
    async function ready() {
      await page.waitForFunction(() => !G.Img.busy());
      const missing = await page.evaluate(() => G.Img.list('').filter(k =>
        !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
      assert.deepEqual(missing, []);
    }
    async function capture(name) {
      await ready();
      if (out) await page.screenshot({ path: path.join(out, name + '.png') });
    }
    await page.evaluate(() => {
      window.before = G.State.serialize(); window.stage = document.querySelector('.cb-stage');
      window.liveModels = 0; window.contexts = 0;
      const build = G.Ship3D.buildInspection, get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, opt) {
        if (kind === 'webgl2' && window.rejectContext) return null;
        const context = get.call(this, kind, opt);
        if (kind === 'webgl2' && context && this !== window.gl?.canvas) { window.gl = context; contexts++; }
        return context;
      };
      G.Ship3D.buildInspection = function (id, spec) {
        const m = window.model = build(id, spec), dispose = m.dispose;
        liveModels++; m.dispose = () => { liveModels--; dispose(); }; return m;
      };
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      const check = G.Art.canvas(288, 180).getContext('2d', { willReadFrequently: true });
      CanvasRenderingContext2D.prototype.drawImage = function (im, ...args) {
        if (this.canvas.classList.contains('cx-ship')) {
          if (im === window.gl?.canvas) {
            check.clearRect(0, 0, 288, 180); draw.call(check, im, 0, 0, 288, 180);
            const d = check.getImageData(0, 0, 288, 180).data;
            let hash = 0, edge = 0, count = 0;
            for (let i = 0; i < d.length; i += 4) if (d[i + 3]) {
              hash = (Math.imul(hash, 31) + d[i] * 5 + d[i + 1] * 3 + d[i + 2]) | 0; count++;
              if (i < 1152 || i >= d.length - 1152 || i % 1152 === 0 || i % 1152 === 1148) edge++;
            }
            window.picture = { hash, edge, count };
          }
          if (im instanceof HTMLImageElement) window.figure = im.src;
        }
        return draw.call(this, im, ...args);
      };
    });
    await capture('cabin');
    await page.click('.cb-exterior');
    await page.waitForSelector('.cx-figure img');
    await capture('whole');
    assert.equal(await page.locator('.cx-select option').count(), 5);
    assert.match(await page.evaluate(() => window.figure), /figureheads\/angel/);
    const first = await page.evaluate(() => picture.hash);
    const box = await page.locator('.cx-ship').boundingBox();
    await page.mouse.move(box.x + box.width * .4, box.y + box.height * .5);
    await page.mouse.down(); await page.mouse.move(box.x + box.width * .6, box.y + box.height * .6); await page.mouse.up();
    const turned = await page.evaluate(() => picture.hash);
    assert.notEqual(first, turned);
    await page.mouse.wheel(0, -100);
    await page.waitForFunction(h => picture.hash !== h, turned);
    for (const angle of ['side', 'sail', 'deck', 'bow']) {
      await page.click('[data-angle=' + angle + ']'); await capture(angle);
      if (angle === 'side') assert.equal(await page.evaluate(() => picture.edge), 0);
    }
    await page.click('.cx-next'); await page.waitForSelector('.cx-figure img');
    await capture('custom');
    assert.match(await page.evaluate(() => figure), /relics\/r_stave/);
    assert.equal(await page.evaluate(() => model.ship.s.sails.every(k => k === 'gaff') &&
      model.rig.sails.every(a => a.mesh.material.userData.sailDecorKey === 'stripes|#ecc46f|#234989|' + a.kind)), true);
    await page.click('.cx-next');
    assert.deepEqual(await page.evaluate(() => model.ship.s.sails), ['lat', 'bat', 'sq']);
    assert.equal(await page.locator('.cx-figure img').count(), 0);
    await page.click('.cx-next'); await page.waitForSelector('.cx-figure img'); await capture('turtle');
    await page.click('.cx-next');
    assert.match(await page.locator('.cx-count').innerText(), /계류/);
    await page.click('.cx-next');
    assert.equal(await page.evaluate(() => picture.hash), first);
    await page.evaluate(() => { window.loss = gl.getExtension('WEBGL_lose_context'); loss.loseContext(); });
    await page.waitForSelector('.cx-flat');
    await page.evaluate(() => loss.restoreContext());
    await page.waitForSelector('.cx-window:not(.cx-flat)');
    assert.equal(await page.evaluate(() => picture.hash), first);
    await page.click('.cx-all');
    const select = page.locator('.cx-select');
    assert.equal(await select.locator('option').count(), totals.types.length);
    assert.equal(await select.inputValue(), 'galleon');
    assert.equal(await page.locator('.cx-figure img').count(), 0);
    await ready();
    await page.evaluate(n => {
      window.sheets = [0, 1].map(() => G.Art.canvas(1500, Math.ceil(n / 5) * 208));
    }, totals.types.length);
    for (const [i, id] of totals.types.entries()) {
      const result = await page.evaluate(({ i, id }) => {
        const pick = document.querySelector('.cx-select'), cv = document.querySelector('.cx-ship');
        pick.value = id; pick.dispatchEvent(new Event('change'));
        if (document.querySelector('.cx-flat') || model.ship.s.id !== id) throw Error('입체 그림 누락 ' + id);
        const copy = k => {
          const g = sheets[k].getContext('2d'), x = i % 5 * 300, y = Math.floor(i / 5) * 208;
          g.fillStyle = '#1e1916'; g.fillRect(x, y, 300, 208); g.drawImage(cv, x, y, 299, 186);
          g.font = '14px serif'; g.fillStyle = '#f5e7c9'; g.fillText(G.SHIP[id].name + ' · ' + id, x + 6, y + 202);
        };
        copy(0);
        const open = picture, slider = document.querySelector('.cx-fold');
        slider.value = 100; slider.dispatchEvent(new Event('input')); const folded = picture;
        const rect = cv.getBoundingClientRect();
        cv.setPointerCapture = () => {};
        const move = (kind, x) => cv.dispatchEvent(new PointerEvent(kind, { isPrimary: true, pointerId: 9, clientX: x }));
        move('pointerdown', 0); move('pointermove', rect.width * .38); move('lostpointercapture', 0); copy(1);
        return { open, folded, reverse: picture, liveModels, contexts, oars: model.rig.oars };
      }, { i, id });
      assert.equal(result.liveModels, 1); assert.equal(result.contexts, 1);
      for (const pic of [result.open, result.folded, result.reverse]) {
        assert.ok(pic.count > 200 && !pic.edge, id + ' ' + JSON.stringify(pic));
      }
      assert.notEqual(result.open.hash, result.folded.hash, id);
      assert.notEqual(result.folded.hash, result.reverse.hash, id);
      if (id === 'galley') assert.ok(result.oars > 0);
    }
    await ready();
    if (out) for (const [i, name] of ['all-ships', 'folded'].entries()) {
      const data = await page.evaluate(i => sheets[i].toDataURL('image/jpeg', .93), i);
      fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(data.split(',')[1], 'base64'));
    }
    await page.click('.cx-owned');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.cx-window').count(), 0);
    assert.equal(await page.evaluate(() => !liveModels && stage.isConnected && before === G.State.serialize()), true);
    await page.evaluate(() => { window.rejectContext = true; G.Game.setUiSize('max'); });
    await page.click('.cb-exterior'); await page.waitForSelector('.cx-flat .cx-figure img');
    await capture('fallback');
    await page.click('.cx-next'); await page.waitForSelector('.cx-figure img');
    await capture('fallback-custom');
    await page.click('.cx-all');
    await page.evaluate(() => {
      const pick = document.querySelector('.cx-select');
      for (const t of G.SHIP_TYPES) {
        pick.value = t.id; pick.dispatchEvent(new Event('change'));
        if (document.querySelector('.cx-name').textContent !== t.name) throw Error(t.id);
      }
    });
    await page.click('.cx-return');
    assert.equal(await page.evaluate(() => !liveModels && stage.isConnected && before === G.State.serialize()), true);
    await page.click('.cb-pin');
    assert.ok(await page.locator('.cb-pop').count());
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    assert.deepEqual(errors, []);
    console.log('통과 · 선종 ' + totals.types.length + '종 펼침·접기·회전, 선수상 ' + totals.figures +
      '종 경로, 꾸밈·기본형·계류선, 장치 복구·대체 그림, 일지 불변·선실 복귀, 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
