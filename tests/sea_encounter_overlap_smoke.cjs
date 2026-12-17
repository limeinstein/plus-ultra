/* 해적 마주침과 바다 사건이 겹치지 않는가 (2026-12-17 플레이어 제보)
   「발견 등 바다 사건 중 해적이 덮치면 발견 그림·대화가 해전 화면 위에 남는다」 「마주침 중 또 마주침이 오면 해전이 꼬인다」
   - fight : 「싸운다」를 고른 뒤 검은 막이 덮는 사이 하루가 넘어가도, 그날의 발견·사건은 해전 화면에서 시작하지 않는다
   - double: 그 사이 옆의 다른 해적이 또 붙지 않는다 (해전은 한 번만 열린다)
   - search: 「주변 탐색」으로 찾은 발견 연출이 도는 동안에는 해적이 덮치지 않고, 끝난 뒤에 마주친다
   - story : 하루를 처리하다 이야기 해전으로 넘어가면 그날 남은 발견·사건은 해전 화면에서 이어지지 않는다
   node tests/sea_encounter_overlap_smoke.cjs   (브라우저 위치: BROWSER_EXE 또는 LOGH_BROWSER) */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('../tools/procedural_art/node_modules/playwright-core')); }
const ROOT = path.resolve(__dirname, '..');
let passed = 0, failed = 0;
function ok(v, msg) { if (v) { passed++; console.log('  ✓ ' + msg); } else { failed++; console.log('  ✗ ' + msg); } }

async function run(browser, mode, errors) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', e => errors.push(mode + ' PAGEERR ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|net::/.test(m.text())) errors.push(mode + ' ' + m.text()); });
  try {
    // 장면은 시험이 직접 한 장면씩 넘긴다 (AGENTS.md 「시험하는 법」)
    await page.addInitScript(() => { const raf = requestAnimationFrame.bind(window); requestAnimationFrame = cb => (cb.name === 'loop' || String(cb).includes('.frameDue(') && String(cb).includes('.scene.update(')) ? 0 : raf(cb); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'commit', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 120000 });
    return await page.evaluate(async (mode) => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      await G.Game.ensureGeo(); G.Nav.init();
      G.Game.state = G.State.newGame({ name: '시험', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      const s = G.Game.state; s.date = { y: 1497, m: 9, d: 1 }; s.fleet.food = s.fleet.water = 9999; s.settings.res = 0.35;
      G.Game.go('sea', { depart: G.CITY_DATA.find(c => /암스테르담/.test(c.name)).id });
      await sleep(300);
      const UI = G.UI, SEA = G.Scenes.sea, LOG = [], t0 = performance.now(), now = () => Math.round(performance.now() - t0);
      const frame = (n) => { for (let i = 0; i < (n || 1); i++) G.Game.scene.update(1 / 60); };
      const rt = () => SEA.runtime();
      const go0 = G.Game.go; G.Game.go = function (name) { LOG.push([now(), 'go', name, G.Game.sceneName]); return go0.apply(this, arguments); };
      UI.toast = () => {};
      UI.say = (t) => { LOG.push([now(), 'say', G.Game.sceneName, String(t).slice(0, 20)]); return sleep(20); };
      let asks = 0;
      UI.ask = (t, opts) => {
        LOG.push([now(), 'ask', G.Game.sceneName, String(t).slice(0, 20)]); asks++;
        return sleep(40).then(() => opts[0].value);     // 「싸운다」
      };
      // 검은 막이 덮는 0.3초 동안에도 바다 장면은 몇 장면 넘어간다 — 그 사이를 시험이 직접 돌린다
      const fade0 = UI.fade;
      UI.fade = function (fn) {
        LOG.push([now(), 'fade', G.Game.sceneName]);
        if (G.Game.sceneName === 'sea') {
          if (mode === 'fight') { rt().dayAcc = 0.999; frame(3); }
          if (mode === 'double') { rt().tipScan = 0; frame(3); }
        }
        return fade0.call(this, fn);
      };
      if (G.Pace) G.Pace.ok = () => true;
      const d = G.DISC.ds_880;     // 「청어」 — 제보 화면의 발견물
      let give = true;
      // 주변 탐색은 하루를 보낸 뒤 따로 살핀 결과({search: true})로 찾는다
      G.Disc.checkSea = function (lon, lat, o) { if (give && (mode !== 'search' || (o && o.search))) { give = false; return [d]; } return []; };
      // 발견 연출: 그림이 도는 동안(대화창이 뜨기 전)은 UI.busy()가 거짓이다 — 그 틈을 그대로 흉내 낸다
      G.Disc.find = async function (x) {
        LOG.push([now(), 'find', x.id, G.Game.sceneName]);
        if (mode === 'search' && G.Game.sceneName === 'sea') { rt().npcs.forEach(n => { n.cooldown = 0; }); rt().tipScan = 0; frame(3); await sleep(50); }
        await sleep(200);
        LOG.push([now(), 'found', x.id, G.Game.sceneName]);
        return true;
      };
      const st = rt(), l = s.loc, zone = G.Ships.zone(l.lon, l.lat);
      st.paused = true; st.path = null; st.npcs = []; st.dayAcc = 0;
      const pirate = (dx) => ({ id: 'p' + dx, kind: 'pirate', lon: l.lon + dx, lat: l.lat, heading: 0, n: 2, K: 0.4, spd: 0.01, life: 30, hostile: true, nation: null, zone: zone, ships: G.Ships.enemyTypes('pirate', zone, null, 2, 0.4, 1497), cooldown: 0 });
      if (mode === 'fight' || mode === 'double') {
        st.npcs.push(pirate(0.05));
        if (mode === 'double') st.npcs.push(pirate(0.1));
        st.tipScan = 0; frame(1);
        for (let i = 0; i < 100 && G.Game.sceneName === 'sea'; i++) await sleep(20);
        await sleep(600);
      } else if (mode === 'search') {
        st.npcs.push(pirate(0.05));
        st.npcs[0].cooldown = 99;              // 탐색을 시작하기 전에는 덤비지 않게
        await SEA.search();
        rt().tipScan = 0; frame(2);            // 탐색이 끝난 뒤에는 그대로 마주친다
        for (let i = 0; i < 100 && G.Game.sceneName === 'sea'; i++) await sleep(20);
        await sleep(300);
      } else if (mode === 'story') {
        // 하루를 처리하다 이야기 해전으로 넘어간다 (아르슬란·제시카 편 등의 atSea가 하는 것과 같다)
        const host = G.Rovers || (G.Rovers = {}), pend0 = host.seaPending, sea0 = host.atSea;
        let once = true;
        host.seaPending = () => once;
        host.atSea = async () => { once = false; await UI.fade(() => G.Game.go('battle', { npc: { kind: 'pirate', n: 1 } })); };
        await SEA.runDay(0);
        host.seaPending = pend0; host.atSea = sea0;
        await sleep(300);
      }
      return {
        log: LOG, scene: G.Game.sceneName, asks,
        battles: LOG.filter(x => x[1] === 'go' && x[2] === 'battle').length,
        findInBattle: LOG.filter(x => (x[1] === 'find' || x[1] === 'say') && x[x[1] === 'find' ? 3 : 2] === 'battle').length,
        findAfterFade: (() => { const f = LOG.findIndex(x => x[1] === 'fade'); return f < 0 ? 0 : LOG.slice(f).filter(x => x[1] === 'find').length; })(),
        askDuringFind: (() => { const a = LOG.findIndex(x => x[1] === 'find'), b = LOG.findIndex(x => x[1] === 'found'); return a < 0 || b < 0 ? 0 : LOG.slice(a, b).filter(x => x[1] === 'ask').length; })(),
        askAfterFind: (() => { const b = LOG.findIndex(x => x[1] === 'found'); return b < 0 ? 0 : LOG.slice(b).filter(x => x[1] === 'ask').length; })()
      };
    }, mode);
  } finally { await page.close(); }
}

(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || process.env.LOGH_BROWSER || undefined, headless: true,
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    const only = process.env.MODE ? process.env.MODE.split(',') : ['fight', 'double', 'search', 'story'];
    for (const mode of only) {
      const r = await run(browser, mode, errors);
      console.log('[' + mode + '] ' + r.log.map(x => x.slice(1).join(':')).join(' → '));
      if (mode === 'fight') {
        ok(r.battles === 1, 'fight: 해전이 한 번 열린다 (' + r.battles + ')');
        ok(r.findAfterFade === 0 && r.findInBattle === 0, 'fight: 검은 막이 덮는 사이 넘어간 하루의 발견이 해전 화면에서 시작하지 않는다');
      } else if (mode === 'double') {
        ok(r.asks === 1, 'double: 마주침 묻기는 한 번뿐 (' + r.asks + ')');
        ok(r.battles === 1, 'double: 해전이 한 번만 열린다 (' + r.battles + ')');
      } else if (mode === 'search') {
        ok(r.askDuringFind === 0, 'search: 발견 연출이 도는 동안 해적이 덮치지 않는다');
        ok(r.askAfterFind === 1 && r.battles === 1, 'search: 연출이 끝난 뒤에 해적과 마주친다 (묻기 ' + r.askAfterFind + ' · 해전 ' + r.battles + ')');
      } else if (mode === 'story') {
        ok(r.battles === 1 && r.scene === 'battle', 'story: 이야기 해전으로 넘어간다');
        ok(r.findInBattle === 0, 'story: 그날 남은 발견이 해전 화면에서 이어지지 않는다');
      }
    }
  } finally { await browser.close(); }
  ok(!errors.length, '브라우저 오류 0' + (errors.length ? ' — ' + errors.slice(0, 4).join(' | ') : ''));
  console.log(passed + '개 통과 · ' + failed + '개 실패');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
