/* 실제 비교 화면에서 크기, 발걸음, 야영 원화와 작은 화면 배치를 확인한다. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..');
const out = process.env.EXPEDITION_TERRAIN_OUT || path.join(root, 'artifacts/expedition-20261215');

(async () => {
  const browser = await chromium.launch({ channel:'chrome', args:[
    '--allow-file-access-from-files', '--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader'
  ] });
  try {
    fs.mkdirSync(out, { recursive:true });
    const page = await browser.newPage({ viewport:{width:1390, height:940} }), errors = [];
    page.setDefaultTimeout(150000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.join(root, 'test_expedition_formation.html')).href);
    await page.waitForFunction(() => G.ExpeditionFormation.crewReady() && !G.Img.busy(), null, {polling:100});
    const checks = await page.evaluate(() => {
      let time = performance.now();
      const change = (id,v) => {
        const el = document.getElementById(id);
        el.value = v; el.dispatchEvent(new Event('change'));
      };
      const results = {};
      for (const action of ['walk','run','climb','descent','desert','jungle','tired','river','camp','turn']) {
        change('action', action);
        for (let i = 0; i < 3; i++) formationDemo.step(time += 52);
        results[action] = formationDemo.cards.map(c => {
          const it = c.items.find(item => item.leader);
          if (!it || !it.im || !Number.isFinite(it.scale)) throw Error('제독 원화 ' + action);
          if (action === 'camp' && !['walk','porter'].includes(c.id) && !c.items.some(v => v.parked && v.im))
            throw Error('야영 원화 ' + c.id);
          return {scale:it.scale, gait:it.gait, activity:it.activity, sink:it.sink};
        });
      }
      change('party',4); change('direction',5); change('action','climb'); formationDemo.step(time += 50);
      if (formationDemo.cards.some(c => c.items.length !== 4 || c.items.some(it => it.direction !== 5)))
        throw Error('네 명 모두 남서쪽을 향해야 한다');
      change('party',1); change('direction',2); change('action','climb'); formationDemo.step(time += 50);
      return results;
    });
    assert.equal(checks.walk.length,12);
    for (const [key, items] of Object.entries(checks)) {
      if (key === 'camp' || key === 'turn') continue;
      items.forEach((it,i) => {
        assert.equal(it.scale, checks.walk[i].scale);
        assert.equal(it.gait, key === 'run' ? 'run' : 'walk');
        if (key === 'river') assert(it.activity === 'ford' && it.sink > 0);
      });
    }
    async function shot(name) {
      await page.waitForFunction(() => !G.Img.busy(), null, {polling:100});
      const missing = await page.evaluate(() => G.Img.list('').filter(k =>
        !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
      assert.deepEqual(missing,[]);
      await page.screenshot({path:path.join(out,name + '.png'),fullPage:true});
    }
    await shot('comparison');
    await page.evaluate(() => {
      document.getElementById('action').value = 'camp';
      formationDemo.step(performance.now() + 2000);
    });
    await shot('rests');
    await page.setViewportSize({width:390,height:850});
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors,[]);
    console.log('통과 — 미리보기 120개, 4명 남서쪽, 너비 390, 그림 누락과 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
