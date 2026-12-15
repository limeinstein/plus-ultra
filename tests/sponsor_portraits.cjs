/* 파일판 후원자 초상 검수. OUT을 지정하면 에든버러에서 실제로 알현한 화면도 남긴다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const url = file => pathToFileURL(path.resolve(__dirname, '..', file)).href;
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const p = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1.5 });
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    async function complete() {
      await p.waitForFunction(() => !G.Img.busy(), null, { polling: 100, timeout: 60000 });
      const missing = await p.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
      assert.deepEqual(missing, []);
      assert.deepEqual(errors, []);
    }
    await p.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => window.__pauseFrames ? 0 : raf(cb);
    });
    await p.goto(url('index.html'), { waitUntil: 'load', timeout: 180000 });
    await p.waitForFunction(() => G.Game.sceneName === 'title' && !G.Loader.shown(), null, { timeout: 120000 });
    const report = await p.evaluate(async () => {
      window.__pauseFrames = true;
      const A = G.Art, I = G.Img, SP = G.Sponsor, C = G.Scenes.city;
      const s = G.Game.state = G.State.newGame({ name: '항해자', nation: 'PT', job: 'explorer', age: 24,
        birth: { m: 1, d: 1 }, st: { str: 65, int: 65, mar: 65, cha: 65 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      s.settings.res = .35;
      s.settings.autosave = false;
      s.loc = { mode: 'city', city: 42 };
      s.player.born = { y: 1526, m: 1, d: 1 };
      s.player.portrait = A.withImg(A.portraitSpec({ seed: 'sponsor-test', culture: 'med', g: 'm', age: 'young' }), ['portraits/player/admiral']);
      const date = n => { s.date = { y: Math.floor(n / 10000), m: Math.floor(n / 100) % 100, d: n % 100 }; };
      const check = (ok, label) => { if (!ok) throw new Error(label); };
      const pairs = new Set();
      let terms = 0;
      date(15500915);
      for (const sp of G.SPONSORS) {
        sp.holders.forEach((h, i) => {
          terms++;
          for (const pose of [undefined, 'listen']) {
            const spec = A.sponsorSpec(sp, i, pose), keys = A.portraitKeys(spec);
            const face = I.pick(keys), half = I.pick(I.chain.matchedHalf(keys));
            check(face && half === face + '_half', sp.id + ' ' + h[2] + ' ' + face + ' / ' + half);
            if (h[3] === 'governors/desk') check(face === 'portraits/sponsors/governors/desk', sp.id);
            if (/_war_/.test(sp.id)) check(!face.includes('/pools/'), sp.id);
            pairs.add(face);
          }
        });
      }
      function expect(id, n, name, female, key) {
        date(n);
        const sp = G.SPONSOR[id], label = id + ' ' + n + ' ' + SP.holder(sp);
        check((SP.holder(sp) || '').startsWith(name) && SP.female(sp) === female, label);
        for (const who of [SP.speaker(sp), SP.speaker(sp, 'listen'), SP.storySpeaker(sp, SP.holder(sp))]) {
          const face = I.pick(A.portraitKeys(who.portrait));
          check(who.portrait.g === (female ? 'f' : 'm') && (!key || face === 'portraits/' + key), label + ' ' + face);
          check(I.pick(who.half) === face + '_half', label + ' 무릎상');
          if (name === '메리 스튜어트') check(G.PORTRAIT_LAYOUT[face].source === face + '_half', label + ' 얼굴 영역');
          pairs.add(face);
        }
      }
      expect('sc_king', 15421213, '제임스 5세', false);
      for (const [n, suffix] of [[15421214, '_child'], [15500915, '_child'], [15541207, '_child'], [15541208, '_teen'],
        [15601207, '_teen'], [15601208, ''], [15670723, '']]) {
        expect('sc_king', n, '메리 스튜어트', true, 'sponsors/sc_king_4' + suffix);
      }
      expect('sc_king', 15670724, '제임스 6세', false);
      for (const n of [15041126, 15060627, 15060925, 15070801]) expect('es_crown', n, '후아나 1세', true, 'sponsors/es_crown_juana');
      expect('es_crown', 15160314, '카를로스 1세', false);
      expect('en_king', 15530710, '제인 그레이', true, 'mates/jh_jane');
      expect('en_king', 15530719, '메리 1세', true, 'sponsors/en_king_9');
      expect('fr_brittany', 15050501, '안 드 브르타뉴', true, 'sponsors/fr_brittany_2');
      expect('nl_regent', 15180501, '오스트리아의 마르가레테', true, 'sponsors/nl_regent_1');
      expect('nl_regent', 15400501, '헝가리의 마리아', true, 'history/mh_mary');
      expect('nl_regent', 15620501, '파르마의 마르가레타', true, 'sponsors/nl_regent_3');
      date(15500915);
      const town = G.CITY_DATA[42], sp = G.SPONSOR.sc_king;
      const door = C.buildings(town).find(b => b.kind === sp.bld && C.B[b.kind].sp(town, b.arg) === sp);
      check(door, '에든버러 왕궁');
      const building = C.B[door.kind], variant = building.variant(town, door.arg);
      G.UI.clearScreen();
      G.Game.showLayers(false, false, true);
      G.Game.refreshHud();
      const actor = SP.speaker(sp);
      await I.preload([C.interiorKeys(door.kind, town, variant), actor.half, actor.partner.half], 8000);
      G.Game.setScene(C.interior(door.kind, town, variant));
      building.enter(town, door.arg);
      return { seats: G.SPONSORS.length, terms, pairs: pairs.size, name: SP.holder(sp) };
    });
    console.log(report);
    const queen = p.locator('.dlg-actor.right.tall img[src$="/sc_king_4_child_half.webp"]');
    await queen.waitFor({ state: 'attached', timeout: 60000 });
    await queen.evaluate(im => im.decode());
    await p.waitForTimeout(1800);
    await complete();
    if (process.env.OUT) {
      fs.mkdirSync(process.env.OUT, { recursive: true });
      await p.screenshot({ path: path.join(process.env.OUT, 'edinburgh-1550.png') });
    }
    await p.goto(url('catalog.html') + '?view=assets#people', { waitUntil: 'load', timeout: 180000 });
    await p.locator('#q').fill('스코틀랜드 국왕');
    await p.locator('button.card').filter({ hasText: '스코틀랜드 국왕' }).first().click();
    await p.waitForFunction(() => document.querySelectorAll('#dStrip figure canvas').length === G.SPONSOR.sc_king.holders.length + 2, null, { timeout: 60000 });
    const labels = await p.locator('#dStrip figure').filter({ hasText: '메리 스튜어트' }).allTextContents();
    assert.equal(labels.length, 3);
    for (const [i, suffix] of ['_child', '_teen', ''].entries()) assert.ok(labels[i].includes('sc_king_4' + suffix + '.webp'), labels[i]);
    await complete();
    console.log('에든버러 왕궁과 도감 3종 통과, 그림 누락과 콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
