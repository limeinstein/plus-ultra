/* 킬 운하 신기루 발견물 (2026-12-17) — js/data/eurodisc_20261217.js
   자료·자리·1610년 규칙·실제 발견 장면·증거 기록·지도 외관·도감을 확인한다.
   node tests/kielcanal_smoke.cjs [스크린샷 폴더]   (BROWSER_EXE=크로미움 경로) */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..'), SHOT = process.argv[2];
let fail = 0;
function ok(v, msg) { console.log((v ? '  ✓ ' : '  ✗ ') + msg); if (!v) fail++; }
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--no-sandbox', '--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 120000 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 0; });
      G.Game.state = G.State.newGame({ name: '시험', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: [0, 1, 2, 3], diff: 'normal' });
      const s = G.Game.state, D = G.Disc, d = G.DISC.kielcanal, o = {};
      s.prologueDone = true;
      o.same = G.DISCOVERIES.filter(x => x.id === 'kielcanal').length;
      o.celadon = G.DISCOVERIES.filter(x => /고려.*청자/.test(x.realName || x.name)).map(x => x.id);
      o.at = [d.lat, d.lon, d.r]; o.water = !G.Geo.isLand(d.lon, d.lat);
      o.moved = G.Geo.dist(d.lon, d.lat, 10.15, 54.37);
      o.meta = [G.DISC_FACTS.kielcanal.length, G.DISC_FAM.kielcanal.length, d.clue, d.evidence];
      o.skills = G.DISC_FACTS.kielcanal.every(f => Object.values(G.DISC_FACTS).some(a => a !== G.DISC_FACTS.kielcanal && a.some(g => g[0] === f[0])));
      o.keys = ['discoveries/', 'discovery-ends/', 'discovery-sheets/', 'map-discoveries/completion/', 'items/evidence_'].map(k => !!G.Img.file(k + 'kielcanal'));
      o.ext = G.Mirage.exteriorKey(d);
      const hit = () => { s.discDay = null; s.day = (s.day || 0) + 1; return D.checkSea(d.lon, d.lat, { search: true }).some(x => x.id === d.id); };
      o.shout = [0, 1, 2, 3].map(() => G.RevealTalk.shout(d)).every(x => /배가 지나갑니다|사람이 판/.test(x));
      const DI = G.DiscoveryIcon; await DI.preload([d]);
      const cv = document.createElement('canvas'); cv.width = cv.height = 400; const x = cv.getContext('2d');
      o.landmark = DI.isMapLandmark(d); const ma = G.Mirage.mapAlpha; G.Mirage.mapAlpha = () => 1;
      DI.draw(x, d, 200, 260, { scale: 1 }); G.Mirage.mapAlpha = ma; o.iconUrl = cv.toDataURL();
      const px = x.getImageData(0, 0, 400, 400).data; let n = 0, blue = 0;
      for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { n++; if (px[i + 2] > px[i] + 60) blue++; }
      o.icon = [n, blue];
      s.date = { y: 1609, m: 12, d: 1 }; o.before = [D.built(d), G.Mirage.active(d), hit()];
      s.date = { y: 1610, m: 1, d: 2 }; s.hints.kielcanal = { src: 'test', d: 0 };
      o.after = [D.built(d), G.Mirage.active(d), D.isMirageFind(d), hit()];
      s.date = { y: 1895, m: 7, d: 1 }; o.later = D.isMirageFind(d);
      s.date = { y: 1612, m: 5, d: 1 };
      return o;
    });
    const url = r.iconUrl; delete r.iconUrl; if (SHOT) require('fs').writeFileSync(path.join(SHOT, 'icon.png'), Buffer.from(url.split(',')[1], 'base64'));
    console.log(JSON.stringify(r));
    ok(r.same === 1 && r.celadon.length === 1 && r.celadon[0] === 'goryeoceladon', '킬 운하 1곳 · 고려청자는 기존 매병 하나');
    ok(r.water && r.moved < 1, '킬 앞바다의 물 위');
    ok(r.meta[0] === 4 && r.meta[1] === 4 && r.meta[2] && r.meta[3] && r.skills, '관찰 4 · 가족 4 · 단서 · 증거');
    ok(r.keys.every(Boolean) && /kielcanal/.test(r.ext), '그림 5종 연결 · 지도 외관 ' + r.ext);
    ok(r.landmark && r.icon[0] > 300 && r.icon[1] > 30, '지도 외관이 그려진다 (칠한 점 ' + r.icon[0] + ', 물빛 ' + r.icon[1] + ')');
    ok(r.shout, '발견 순간의 말이 운하에 맞다');
    ok(!r.before.some(Boolean), '1609년에는 소문·신기루·발견 없음');
    ok(r.after.every(Boolean) && r.later, '1610년부터 신기루로 발견');
    await page.evaluate(() => G.Game.go('city', { cityId: 45 }));
    await page.waitForFunction(() => G.Game.sceneName === 'city' && !G.Scenes.city.isBusy(), null, { timeout: 90000 });
    await page.evaluate(() => { window.__done = false; G.Disc.find(G.DISC.kielcanal, 'sea').then(() => { window.__done = true; }); });
    let shown = false, name = '';
    for (let i = 0; i < 240 && !(await page.evaluate(() => window.__done)); i++) {
      await page.waitForTimeout(250);
      const st = await page.evaluate(() => ({ txt: document.body.innerText, reveal: !!document.querySelector('#ui .reveal'), busy: G.Img.busy() }));
      if (/킬 운하/.test(st.txt)) name = '킬 운하';
      if (SHOT && st.reveal && (i === 14 || i === 24)) await page.screenshot({ path: path.join(SHOT, 'find-' + i + '.png') });
      if (st.reveal && /킬 운하/.test(st.txt)) { if (!shown && SHOT) { await page.waitForTimeout(800); await page.screenshot({ path: path.join(SHOT, 'find-card.png') }); } shown = true; }
      if (i > 30) await page.evaluate(() => {
        const b = [...document.querySelectorAll('.modal-back')].pop();
        if (b) { const bt = b.querySelectorAll('button'); if (bt.length) bt[bt.length - 1].click(); else b.click(); }
        const rv = document.querySelector('#ui .reveal'); if (rv) rv.click();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      });
    }
    const f = await page.evaluate(() => { const s = G.Game.state, st = s.disc.kielcanal || {}; return { done: window.__done, me: st.me, mirage: st.mirage, items: s.player.items.filter(x => x.disc === 'kielcanal').map(x => x.name || x.id) }; });
    console.log(JSON.stringify(f));
    ok(f.done && f.me && f.mirage === 1 && name, '발견 장면이 끝까지 이어지고 신기루로 기록');
    ok(f.items.length === 1 && f.items[0] === '킬 운하 신기루 관찰 기록', '증거품 ' + f.items);
    ok(!errors.length, '콘솔 오류 0 ' + errors.slice(0, 4).join(' | '));
    const cat = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const ce = []; cat.on('pageerror', e => ce.push(e.message)); cat.on('console', m => { if (m.type() === 'error') ce.push(m.text()); });
    await cat.goto(pathToFileURL(path.join(ROOT, 'catalog.html')).href, { waitUntil: 'load', timeout: 120000 });
    ok(await cat.evaluate(() => !!(window.G && G.DISC && G.DISC.kielcanal)) && !ce.length, '도감에 등록 · 오류 0 ' + ce.slice(0, 3).join(' | '));
  } catch (e) { console.error('✗', e.message); fail++; } finally { await browser.close(); }
  process.exitCode = fail ? 1 : 0;
})();
