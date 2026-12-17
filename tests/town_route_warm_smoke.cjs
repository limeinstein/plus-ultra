/* 마을(도시 거리)에서 멈추지 않게 한 고침을 파일판에서 검사한다 (2026-12-17).
   node tests/town_route_warm_smoke.cjs
   · 뒤에서 나눠 잰 뱃길 길이(R.routeWarm)가 그 자리에서 잰 값(R.routeLen)과 같은가 — 새 창 둘에서 따로 재어 견준다
   · 조합 의뢰·보물 지도·호위 요청이 물어볼 뱃길을 미리 알아낸 것(Q.routePairs·E.routePairs)이 실제로 묻는 뱃길과 같은가, 의뢰 내용이 그대로인가
   · 입항하고, 건물을 드나들고, 열흘이 넘어가도 「할 일」 판이 뱃길을 그 자리에서 찾지 않는가 · 판 내용이 C.todo와 같은가
   · 걷는 동안 화면에 바로 그린 거리와 멈춰서 한 장으로 기억해 붙인 거리가 같은 그림인가
   BROWSER_EXE로 브라우저, PLAYWRIGHT_CORE로 모듈 위치, SOFTWARE_GL=1로 그래픽 장치 없는 환경을 지정할 수 있다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || '../tools/procedural_art/node_modules/playwright-core');
const CITIES = [162, 153, 45, 54, 0, 7];   // 아유타야·비자야나가르·뤼베크·비엔나·리스본·세빌리아 — 고치기 전 뱃길 찾기로 0.1~0.7초 멈추던 곳과 큰 항구

async function fresh(browser, errors) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(240000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FILE_NOT_FOUND|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await page.addInitScript(() => { try { localStorage.clear(); } catch (e) { /* 파일판 저장소 */ } });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown());
  // 이강희(시험용 제독)와 같은 능력으로 시작한다 — js/scenes/create.js
  await page.evaluate(async () => {
    const T = G.BALANCE.testChar, st = {}, sk = {};
    G.STATS.forEach(s => st[s.id] = T.stat); G.SKILLS.forEach(s => sk[s.id] = 3);
    await G.Game.ensureGeo();
    const S = G.State.newGame({ name: '이강희', nation: 'PT', job: 'explorer', age: 22, birth: { m: 1, d: 1 }, st, sk, lg: G.LANGS.map(() => 3), diff: 'easy', byNation: true, gold: T.gold, ships: T.ships });
    S.flags.prologue = true; if (G.State.markIntroSeen) G.State.markIntroSeen();
    Object.assign(S.settings, { music: 0, sound: 0, autosave: false });
    G.Game.state = S; G.Nav.init();
    // 그 자리에서 찾은 뱃길을 센다: 미리 재 둔 표에 없는 채로 불린 R.routeLen (걸린 ms)
    window.__slow = []; window.__asked = [];
    const rl = G.R.routeLen;
    G.R.routeLen = function (a, b) {
      const known = G.R.routeKnown(a, b), t = performance.now(), v = rl.apply(this, arguments), d = performance.now() - t;
      window.__asked.push((a.id != null ? a.id : a.lon + ',' + a.lat) + '>' + (b.id != null ? b.id : b.lon + ',' + b.lat));
      if (!known) window.__slow.push(Math.round(d));
      return v;
    };
  });
  return page;
}

(async () => {
  const software = process.env.SOFTWARE_GL === '1';
  const browser = await chromium.launch(Object.assign(process.env.BROWSER_EXE ? { executablePath: process.env.BROWSER_EXE } : { channel: 'chrome' }, {
    args: software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--no-sandbox']
      : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--no-sandbox'] }));
  const errors = [];
  try {
    // ---- 1. 그 자리에서 재는 창: 항구 사이 뱃길 길이
    const direct = await fresh(browser, errors);
    const base = await direct.evaluate(() => {
      const R = G.R, ports = G.CITY_DATA.filter(c => c && c.port), rng = G.U.makeRng(20261217), pairs = [];
      for (let i = 0; i < 40; i++) { const a = ports[Math.floor(rng() * ports.length)]; let b; do { b = ports[Math.floor(rng() * ports.length)]; } while (b === a || G.Geo.dist(a.lon, a.lat, b.lon, b.lat) > 55); pairs.push([a.id, b.id]); }
      return { pairs, len: pairs.map(p => R.routeLen(G.CITY_DATA[p[0]], G.CITY_DATA[p[1]])) };
    });
    await direct.close();

    // ---- 2. 미리 재는 창: 같은 뱃길을 나눠 재고, 의뢰가 물어볼 뱃길을 미리 알아낸다
    const page = await fresh(browser, errors);
    const warm = await page.evaluate(async ({ pairs, CITIES }) => {
      const R = G.R, s = G.Game.state, out = { blocks: [] };
      const key = p => (p[0].id != null ? p[0].id : p[0].lon + ',' + p[0].lat) + '>' + (p[1].id != null ? p[1].id : p[1].lon + ',' + p[1].lat);
      let maxGap = 0, last = performance.now(), on = true;
      (function tick() { const n = performance.now(); maxGap = Math.max(maxGap, n - last); last = n; if (on) requestAnimationFrame(tick); })();
      const list = pairs.map(p => [G.CITY_DATA[p[0]], G.CITY_DATA[p[1]]]);
      await R.routeWarm(list);
      on = false; out.maxGap = Math.round(maxGap);
      out.known = list.filter(p => R.routeKnown(p[0], p[1])).length;
      window.__slow.length = 0;
      out.len = list.map(p => R.routeLen(p[0], p[1]));
      out.slowAfterWarm = window.__slow.slice();
      const day0 = s.day, date0 = s.date;
      for (const id of CITIES) {
        const c = G.CITY_DATA[id];
        s.loc = { mode: 'city', city: id, lon: c.lon, lat: c.lat, via: 'sea' };
        s.day = day0; s.date = date0;
        for (let k = 0; k < 4; k++) {                       // 열흘 단위 네 번
          s.escort = null;
          const before = JSON.stringify([s.escort, s.quests || null, s.questDone || null]);
          const qp = G.Quest.routePairs(c), ep = G.Escort.routePairs(c);
          const esc0 = JSON.stringify(s.escort && s.escort.off || null);
          const sameState = before === JSON.stringify([null, s.quests || null, s.questDone || null]) && esc0 === 'null';
          await R.routeWarm(qp.concat(ep));
          window.__slow.length = 0; window.__asked.length = 0;
          const offers = G.Quest.offers(c), questAsked = window.__asked.slice();
          window.__asked.length = 0;
          const esc = G.Escort.offer(c), escAsked = window.__asked.slice();
          out.blocks.push({ tag: c.name + ' · ' + (k + 1) + '번째 열흘', offers: offers.length, esc: !!esc, questPairs: qp.map(key), escPairs: ep.map(key), questAsked, escAsked, slow: window.__slow.slice(), sameState });
          s.day += 10; s.date = G.U.addDays(s.date, 10);
        }
      }
      s.day = day0; s.date = date0; s.escort = null;
      return out;
    }, { pairs: base.pairs, CITIES });
    assert.equal(warm.known, base.pairs.length, '미리 잰 뱃길이 모두 표에 있어야 한다');
    assert.deepEqual(warm.len, base.len, '나눠 잰 뱃길 길이가 그 자리에서 잰 값과 같아야 한다');
    assert.deepEqual(warm.slowAfterWarm, [], '미리 잰 뒤에는 그 자리에서 찾지 않는다');
    let quests = 0, escorts = 0, routes = 0;
    const uniq = a => Array.from(new Set(a)).sort();
    for (const b of warm.blocks) {
      assert.deepEqual(uniq(b.questPairs), uniq(b.questAsked), b.tag + ': 미리 알아낸 의뢰 뱃길 = 의뢰를 만들 때 묻는 뱃길');
      assert.deepEqual(uniq(b.escPairs), uniq(b.escAsked), b.tag + ': 미리 알아낸 호위 뱃길 = 호위 요청을 만들 때 묻는 뱃길');
      assert.deepEqual(b.slow, [], b.tag + ': 미리 잰 뒤 의뢰를 만들 때 뱃길을 찾지 않는다');
      assert.ok(b.sameState, b.tag + ': 뱃길을 알아내는 일이 일지를 바꾸지 않는다');
      quests += b.offers; escorts += b.esc ? 1 : 0; routes += uniq(b.questAsked).length + uniq(b.escAsked).length;
    }
    assert.ok(routes >= CITIES.length, '시험 도시들에서 뱃길을 묻는 의뢰가 나와야 한다');

    // ---- 3. 실제 입항 → 「할 일」 판 → 건물을 드나들며 열흘 넘기기
    const town = await page.evaluate(async (CITIES) => {
      const g = G.Game, s = g.state, C = G.Scenes.city, R = G.R, out = [];
      const wait = async (f, ms) => { const t = performance.now() + ms; while (!f() && performance.now() < t) await new Promise(r => setTimeout(r, 25)); return !!f(); };
      const panel = () => { const el = document.querySelector('.todo'); return el ? Array.from(el.querySelectorAll('.tr span')).map(x => x.textContent) : null; };
      // 판에 적힌 것 = 그 판을 만들 때 C.todo가 낸 것 (나중에 다시 부르면 술집 손님처럼 그새 바뀐 것이 섞인다)
      const todo0 = C.todo; let lastTodo = [];
      C.todo = function (c) { const r = todo0.apply(this, arguments); lastTodo = r.slice(0, 6).map(t => { const d = document.createElement('span'); d.innerHTML = t.text; return d.textContent; }); return r; };
      const want = () => lastTodo.slice();
      const guild = c => { const n = G.Quest.offers(c).length; return n && G.Quest.list().length < G.Quest.MAX ? '조합 게시판에 의뢰 ' + n + '건' : null; };
      try { for (const id of CITIES.slice(0, 4)) {
        const c = G.CITY_DATA[id], row = { id, name: c.name, steps: [] };
        const jump = 60 + (10 - (s.day + 60) % 10) % 10;             // 아직 재지 않은 새 의뢰가 나오는 열흘의 첫날로
        s.day += jump; s.date = G.U.addDays(s.date, jump);
        window.__slow.length = 0;
        const t0 = performance.now();
        g.go('city', { cityId: id });
        row.shown = await wait(() => G.Town.active() && !G.Town.hidden() && !C.isBusy(), 30000);
        row.enterMs = Math.round(performance.now() - t0);
        row.slowEnter = window.__slow.slice();
        row.panelSoon = await wait(() => !R.routeWarming(), 15000);
        await new Promise(r => setTimeout(r, 30));
        row.panel = panel(); row.want = want(); row.guild = guild(c); row.guildShown = !row.guild || (row.panel || []).concat(C.todo(c).map(t => t.text)).indexOf(row.guild) >= 0;
        // 건물에 들렀다 나오기를 열두 번 — 하루씩 지나 열흘이 넘어간다 (조합 의뢰가 새로 나온다)
        for (let k = 0; k < 12; k++) {
          G.Town.hidden(true); g.passDays(1);
          window.__slow.length = 0;
          const t = performance.now(); C.main(); const mainMs = performance.now() - t;
          const deferred = !panel() && R.routeWarming() > 0;
          await wait(() => !R.routeWarming(), 15000);
          await new Promise(r => setTimeout(r, 30));
          row.steps.push({ day: s.day % 10, mainMs: Math.round(mainMs), slow: window.__slow.slice(), deferred, same: JSON.stringify(panel() || []) === JSON.stringify(want()) });
        }
        out.push(row);
      } } finally { C.todo = todo0; }
      return out;
    }, CITIES);
    for (const r of town) {
      assert.ok(r.shown, r.name + ': 거리가 떠야 한다');
      assert.deepEqual(r.slowEnter, [], r.name + ': 입항하며 뱃길을 그 자리에서 찾지 않는다');
      assert.ok(r.panelSoon, r.name + ': 뱃길을 다 재면 「할 일」 판이 붙는다');
      assert.deepEqual(r.panel || [], r.want, r.name + ': 「할 일」 판 내용이 C.todo와 같다');
      assert.ok(r.guildShown, r.name + ': 조합 게시판 줄이 빠지지 않는다');
      r.steps.forEach((x, i) => {
        assert.deepEqual(x.slow, [], `${r.name} · 건물에서 나온 ${i + 1}번째: 뱃길을 그 자리에서 찾지 않는다`);
        assert.ok(x.same, `${r.name} · 건물에서 나온 ${i + 1}번째: 「할 일」 판 내용이 C.todo와 같다`);
      });
    }

    // ---- 4. 바로 그린 거리 = 한 장으로 기억해 붙인 거리
    const same = await page.evaluate(async () => {
      const st = G.Town.runtime(), ctx = G.Game.sceneCtx(), w = ctx.canvas.width, h = ctx.canvas.height;
      await new Promise(r => setTimeout(r, 400));
      const grab = () => ctx.getImageData(0, 0, w, h).data;
      const shot = cam => { st.cam = st.camTo = cam; st.dirty = true; G.Town.update(0); return grab(); };
      G.Town.redraw(); const a = shot(Math.min(120, st.streetW - w));       // 바탕을 기억해 두지 않은 첫 틀: 화면에 바로
      const direct = st.baseKey == null;
      const b = shot(st.cam);                                               // 같은 자리 두 번째 틀: 한 장으로 기억해 붙인다
      const cached = st.baseKey != null;
      let diff = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) diff++;
      const c = shot(st.cam);                                               // 세 번째 틀: 기억해 둔 것을 그대로
      let diff2 = 0; for (let i = 0; i < a.length; i += 4) if (c[i] !== b[i] || c[i + 1] !== b[i + 1] || c[i + 2] !== b[i + 2]) diff2++;
      return { direct, cached, diff, diff2, px: a.length / 4, moving: typeof G.Town.moving === 'function' ? G.Town.moving() : null };
    });
    assert.ok(same.direct && same.cached, '첫 틀은 바로 그리고, 같은 바탕이 이어지면 기억해 둔다');
    assert.equal(same.diff, 0, '바로 그린 거리와 기억해 붙인 거리가 같은 그림이어야 한다');
    assert.equal(same.diff2, 0, '기억해 둔 거리를 다시 붙여도 같은 그림이어야 한다');
    assert.equal(same.moving, false, '서 있을 때 G.Town.moving()은 false');
    assert.deepEqual(errors, [], '브라우저 오류가 없어야 한다');
    console.log(JSON.stringify({ ok: true, routePairs: base.pairs.length, warmMaxFrameGapMs: warm.maxGap, quests, escorts, questRoutes: routes,
      town: town.map(r => ({ name: r.name, enterMs: r.enterMs, mainMs: Math.max(...r.steps.map(x => x.mainMs)), deferred: r.steps.filter(x => x.deferred).length })), street: same }));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
