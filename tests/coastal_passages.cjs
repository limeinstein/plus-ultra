/* 복잡한 항구의 출입항, 옛 일지에서 승선, 같은 이름의 제독·등장인물을 파일판에서 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const root = path.resolve(__dirname, '..');
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href, { timeout: 120000 });
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.State.newGame({ name: '이순신', nation: 'KR', byNation: true, job: 'explorer', age: 24,
        birth: { m: 2, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      Object.assign(s.settings, { res: .35, music: 0, sound: 0 });
      s.date = { y: 1650, m: 7, d: 1 };
      s.player.portrait = G.Art.npcSpec('제독 시험', 'merchant', 'kr');
      G.Game.go('sea', { depart: 57 });
      // 예전 파일판에서 호수로 판정하던 부두 남서쪽 석호에 배가 남은 일지.
      Object.assign(s.loc, { lon: 19.995, lat: 54.624, heading: -Math.PI / 2 });
      G.Game.state = G.State.deserialize(G.State.serialize());
      G.Game.go('sea', { fresh: true });
      G.Game.scene.update(1 / 30);
    });
    // 실제 해안에서 내린 뒤 일지를 저장하고 복원한다.
    await page.getByRole('button', { name: '상륙', exact: true }).click();
    await page.getByText('상륙한다', { exact: true }).last().click();
    await page.waitForFunction(() => G.Game.state.loc.mode === 'land');
    await page.waitForFunction(() => !G.Scenes.land.runtime().busy && !G.UI.busy() && !document.querySelector('.fade-black.on'));
    const anchorage = await page.evaluate(() => {
      G.Game.state = G.State.deserialize(G.State.serialize());
      const b = G.Game.state.loc.base;
      G.Game.go('land', { fresh: true });
      return [b.lon, b.lat];
    });
    await page.getByRole('button', { name: '배에 승선', exact: true }).evaluate(el => el.click());
    await page.waitForFunction(() => G.Game.sceneName === 'sea', null, { polling: 100, timeout: 120000 });
    assert.deepEqual(anchorage, [19.995, 54.624]);
    assert.deepEqual(await page.evaluate(() => [G.Game.state.loc.lon, G.Game.state.loc.lat]), anchorage);

    // 반복 항해는 그림만 생략하고 실제 조타·충돌·도착 판단을 그대로 돌린다.
    const sea = fs.readFileSync(path.join(root, 'js/scenes/sea.js'), 'utf8');
    await page.addScriptTag({ content: sea.replace('    render(dt);', '') });
    const voyages = await page.evaluate(async () => {
      const s = G.Game.state, scene = G.Scenes.sea, reports = [];
      const pairs = [[57, 56], [56, 57], [229, 191], [191, 229], [190, 191], [191, 190], [284, 285], [285, 284]];
      for (const [i, [from, to]] of pairs.entries()) {
        G.Game.go('sea', i ? { depart: from } : { fresh: true });
        const st = scene.runtime(), port = G.CITY_DATA[to];
        st.dayAcc = -1e6;
        if (!s.known.includes(to)) s.known.push(to);
        await scene.goCity(to);
        st.speed = i % 2 ? 4 : 1;
        if (st.direct || !st.path || st.path.slice(1).some((p, j) => !G.Hydro.clear(st.path[j], p))) {
          throw Error(G.CITY_DATA[from].name + ' → ' + port.name + ' 막힌 항로');
        }
        let frames = 0;
        while (st.path && !st.paused && frames++ < 5000) {
          st.npcs = []; st.frame = 0;
          scene.update(.1);
          if (!G.Hydro.canSail(s.loc.lon, s.loc.lat)) throw Error('육지를 지나는 중 ' + port.name);
        }
        if (st.pendingPort !== port) throw Error('미도착 ' + port.name + ' ' + JSON.stringify([s.loc, st.pathI, frames]));
        reports.push(G.CITY_DATA[from].name + ' → ' + port.name);
      }
      const west = [128.93, 34.35], east = [129.62, 34.35];
      if (G.Hydro.clear(west, east)) throw Error('쓰시마를 가로지르는 시험 침로');
      for (const [a, b] of [[west, east], [east, west]]) {
        Object.assign(s.loc, { lon: a[0], lat: a[1] });
        G.Game.go('sea', { fresh: true });
        const st = scene.runtime();
        st.dayAcc = -1e6; st.speed = 4;
        if (!await scene.setTarget(...b, null) || st.direct) throw Error('쓰시마 우회 항로');
        for (let f = 0; st.path && f < 3000; f++) {
          st.npcs = []; st.frame = 0; scene.update(.1);
          if (!G.Hydro.canSail(s.loc.lon, s.loc.lat)) throw Error('쓰시마 해안 충돌');
        }
        if (G.Geo.dist(s.loc.lon, s.loc.lat, ...b) > .1) throw Error('쓰시마 섬길 미도착');
      }
      Object.assign(s.loc, { lon: 35.552, lat: 45.044 });
      G.Game.state = G.State.deserialize(G.State.serialize());
      G.Game.go('sea', { fresh: true });
      const l = G.Game.state.loc, route = G.Nav.seaPath(l.lon, l.lat, 35.802, 44.294, 4000);
      if (G.Geo.dist(35.552, 45.044, l.lon, l.lat) > .15 || !route || !G.Hydro.canSail(l.lon, l.lat)) throw Error('카파의 옛 정박 위치');
      return reports;
    });
    console.log('실제 항해', voyages.join(', '));

    const ports = await page.evaluate(() => {
      const N = G.Nav, H = G.Hydro, ocean = N.component(-30, 30);
      const ports = G.CITY_DATA.filter(c => c && c.port);
      // 지협 반대쪽 바다나 상류를 고르지 않도록 이 세 항구는 해당 바다의 입구를 쓴다.
      const approaches = { 73: [22.9, 40], 210: [-79.5, 8], 248: [-68.5, 48.55] };
      for (const c of ports) {
        const dock = (c.dock || [c.lat, c.lon]).slice().reverse();
        let outer = approaches[c.id], best = Infinity;
        if (!outer) {
          for (let j = -16; j <= 16; j++) for (let k = -16; k <= 16; k++) {
            const d = Math.hypot(j, k), p = [dock[0] + j / 4, dock[1] + k / 4];
            if (d <= 2 || d >= best || G.Geo.baseSdf(...p) >= -8 || N.component(...p) !== ocean || !H.canSail(...p)) continue;
            best = d; outer = p;
          }
        }
        if (!outer || !H.canSail(...dock)) throw Error(c.name + ' 부두·앞바다');
        for (const [a, b] of [[dock, outer], [outer, dock]]) {
          const line = N.seaPath(...a, ...b, 4000);
          if (!line || G.Geo.dist(...a, ...line[0]) > .001 || G.Geo.dist(...b, ...line.at(-1)) > .001 ||
            line.slice(1).some((p, i) => !H.clear(line[i], p))) throw Error(c.name + ' 출입항 ' + JSON.stringify([a, b, line]));
        }
      }
      if (H.canSail(33, -.5)) throw Error('내륙 호수 통행');
      return ports.length;
    });
    await page.evaluate(() => {
      const player = G.Game.state.player;
      const portrait = player.portrait;
      delete player.portrait;
      const legacy = document.createElement('span'), npc = document.createElement('span');
      G.Bio.tag(legacy, G.UI.withFace({ name: player.name, portrait: player.portrait, li: 14 }));
      G.Bio.tag(npc, { name: player.name });
      if (legacy.hasAttribute('data-bio') || !npc.hasAttribute('data-bio')) throw Error('초상이 비어 있는 옛 일지의 동명이인');
      player.portrait = portrait;
      G.UI.say('명령을 기다립니다.', { name: '이순신', rigId: 'imjin_yi', portrait: G.Art.npcSpec('통제사', 'officer', 'kr'),
        layout: 'duo', side: 'right', partner: { name: player.name, portrait: player.portrait } });
    });
    const labels = page.locator('.dlg-stage .actor-name', { hasText: '이순신' });
    assert.equal(await labels.count(), 2);
    assert.equal(await labels.evaluateAll(els => els.filter(el => el.hasAttribute('data-bio')).length), 1);
    await page.locator('.actor-name.speaking[data-bio]').click();
    assert.match(await page.locator('.bio-text').innerText(), /노량 해전/);
    assert.deepEqual(errors, []);
    console.log(ports + '개 항구 양방향, 승선과 일지 복원, 동명이인 열전 통과 · 콘솔 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
