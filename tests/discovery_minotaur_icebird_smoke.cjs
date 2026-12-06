/* 남극의 얼음새 지도, 미노타우로스 미궁과 신규 민족 합류를 실제 게임에서 검사한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const lang = process.env.LOGH_MAZE_LANG || 'ko';

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    if (lang.startsWith('zh')) await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(lang => { localStorage.setItem('pu.lang', lang); window.requestAnimationFrame = () => 0; }, lang);
    const game = process.env.WEB_BASE ? new URL('index.html', process.env.WEB_BASE).href
      : pathToFileURL(path.resolve(__dirname, '../index.html')).href;
    await page.goto(game, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(lang => window.G && G.Game.sceneName === 'title' && G.I18N.lang === lang, lang, { timeout: 120000 });

    const counts = await page.evaluate(async () => {
      const check = (ok, message) => { if (!ok) throw Error(message); };
      G.Scenes.title.exit(); await G.Loader.hide(); G.UI.clearScreen();
      G.State.newGame({ name: '발견 사건 검사', nation: 'PT', job: 'explorer', age: 24, birth: { m: 1, d: 1 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      await G.Game.ensureGeo();
      const s = G.Game.state, D = G.Disc, A = G.AnimalTracking, FJ = G.FolkJoin, GM = G.Games;
      s.settings.res = .35;
      s.date = { y: 1600, m: 1, d: 1 };
      s.flags.relicTip = 1;
      G.UI.say = async () => {}; G.UI.toast = () => {};
      G.Scenes.discoveryReveal = async () => true; G.Scenes.discoveryCard = async () => {}; G.Scenes.discoveryVoices = async () => {};
      G.Scenes.city.news = async () => {};
      for (const [name, method] of [['Names', 'offer'], ['Achieve', 'afterFind'], ['Banter', 'play'], ['Mirage', 'vanish']]) {
        if (G[name]) G[name][method] = async () => {};
      }
      D.takeRelic = async () => {};

      const bird = G.DISC.antpeople;
      check(bird.cat === 'creature' && !bird.folk && !FJ.can(bird) && bird.realName === '남극의 얼음새', '얼음새 동물 분류');
      const proof = G.ITEM.r_antpeople_proof;
      check(proof.relic === bird.id && proof.name === '얼음새 관찰 기록 주머니', '옛 증거품 ID와 얼음새 관찰 기록 이름');
      const savedFound = { date: s.date, player: { items: [] }, disc: { antpeople: { me: true, found: 15991230 } } };
      G.DiscoveryProofs.migrate(savedFound);
      G.DiscoveryProofs.migrate(savedFound);
      check(savedFound.player.items.length === 1 && savedFound.player.items[0].id === proof.id, '옛 발견 저장에 같은 증거품을 한 번 보완');
      check(await G.Img.load('relics/' + proof.id), '얼음새 기록 주머니 원화');
      const pos = A.position(bird), profile = A.profile(bird);
      check(profile.natural && A.traceKind(bird, 'sea') === 'water', '얼음새 추적 그림과 물결');
      await A.preload(bird);
      const sprite = A.sprite(bird, false);
      check(sprite && G.Img.get(profile.key), '얼음새 원화 file:// 로딩');
      const rgba = sprite.getContext('2d').getImageData(0, 0, sprite.width, sprite.height).data;
      check(rgba[3] === 0 && rgba.some((v, i) => i % 4 === 3 && v > 220), '얼음새 원화 알파');
      s.disc.antarctic = { me: true, found: 15991230 };
      check(A.visible('sea', pos.lon, pos.lat).includes(bird), '발견 전 얼음새가 지도 후보에 포함');
      const sea = G.Scenes.sea;
      await G.Game.go('sea', { depart: 0 });
      const boat = { lon: pos.lon - .6, lat: pos.lat + .3 };
      Object.assign(s.loc, boat);
      const runtime = sea.runtime();
      runtime.paused = true; runtime.tipScan = Infinity;
      Object.assign(runtime.cam, { ...boat, zoom: G.FX.ship.zoom.start, zoomT: 0 });
      const ctx = G.Game.canvases().overlay.getContext('2d'), drawSprite = ctx.drawImage;
      let poses = [], peak = 0, nearAtStart = null, nearAtEnd = null;
      ctx.drawImage = function (image, ...args) {
        if (image === sprite) {
          const m = ctx.getTransform(), scale = G.Game.overlayScale || 1;
          poses.push({ distance: Math.hypot(m.e / scale - 800, m.f / scale - 450), flatten: Math.abs(m.a * m.d - m.b * m.c) / (scale * scale) });
        }
        return drawSprite.call(ctx, image, ...args);
      };
      function frame(t) {
        poses = []; runtime.t = t; runtime.rframe = 5;
        sea.update(0);
      }
      let animalDraws;
      try {
        for (let i = 0; i <= 14; i++) {
          frame(i * .2);
          peak = Math.max(peak, poses.length);
          if (i === 4 && poses.length) nearAtStart = poses[0].distance;
          if (i === 14 && poses.length) nearAtEnd = poses[0].distance;
          check(poses.every(p => Math.abs(p.flatten - G.FX.animalEncounter.icebirdFlock.flatten) < .001 && p.distance >= G.FX.animalEncounter.icebirdFlock.minRun / 2),
            '몸을 눕혀 갑판 앞에 멈추는 얼음새');
        }
        animalDraws = peak;
        check(peak === G.FX.animalEncounter.icebirdFlock.members, '실제 항해 지도에 얼음새 무리 표시');
        check(nearAtEnd < nearAtStart - 15, '무리가 배 쪽으로 미끄러짐');
        check(D.checkSea(-60.5, -63.2, { search: true }).includes(bird), '기존 남극 해역에서 발견');
        check(await D.find(bird, 'sea') && D.foundByMe(bird.id), '얼음새 발견 기록');
        frame(3);
        check(!poses.length && !A.visible('sea', pos.lon, pos.lat).includes(bird), '발견 직후 얼음새 무리 제거');
      } finally { ctx.drawImage = drawSprite; }

      const minotaur = G.DISC.minotaur, land = G.Scenes.land;
      for (const id of minotaur.need || []) s.disc[id] = { me: true, found: 15991230 };
      s.hints[minotaur.id] = { src: 'book' };
      await G.Game.go('land', { from: 0 });
      Object.assign(s.loc, { lon: minotaur.lon, lat: minotaur.lat });
      const findAt = D.checkLand;
      D.checkLand = (...args) => {
        const row = findAt(...args);
        return { ...row, hits: row.hits.filter(d => d === minotaur) };
      };
      G.UI.ask = async (_, opts) => opts.find(o => o.value === 'duel')?.value ?? opts[0]?.value;
      G.FamEv.showPic = () => null;
      land.beastCharge = async () => true;
      let duels = 0;
      GM.duel = async () => { duels++; return 'win'; };
      check(GM.puzzleDue(minotaur) === 'maze', '미노타우로스 고정 미궁');
      window.firstExpedition = land.runDay();
      window.testMinotaur = { id: minotaur.id, duels: () => duels, runAgain: () => {
        delete s.discDay;
        return land.runDay();
      }};
      return { birdDraws: animalDraws };
    });

    const maze = page.locator('.maze .rm');
    await maze.first().waitFor();
    assert.equal(await maze.count(), 64);
    assert.equal(await page.locator('.maze .rm.fog').count(), 61);
    assert.match(await page.locator('.maze').evaluate(el => getComputedStyle(el).backgroundImage), /gradient/);
    if (lang.startsWith('zh')) {
      for (const part of ['.pz-intro', '.maze-side', '.maze .mg-torch']) {
        const line = await page.locator(part).first().evaluate(el => {
          const labels = [el, ...el.querySelectorAll('[alt],[title],[aria-label]')].flatMap(node => [node.alt, node.title, node.getAttribute('aria-label')]);
          return [el.innerText, ...labels].filter(Boolean).join(' ');
        });
        assert.match(line, /\p{Script=Han}/u, part);
        assert.doesNotMatch(line, /[가-힣]/, part);
      }
    }
    await page.getByRole('button', { name: await page.evaluate(() => G.I18N.tx('포기한다')), exact: true }).click();
    await page.evaluate(() => window.firstExpedition);
    assert.deepEqual(await page.evaluate(() => [G.Disc.foundByMe('minotaur'), window.testMinotaur.duels()]), [false, 0]);

    const expedition = page.evaluate(() => window.testMinotaur.runAgain());
    expedition.catch(() => {});
    await maze.first().waitFor();
    const fog = await page.evaluate(() => {
      const step = [-8, 1, 8, -1], walls = ['wn', 'we', 'ws', 'ww'];
      const visible = k => Math.abs(k % 8 - current % 8) + Math.abs(Math.floor(k / 8) - Math.floor(current / 8)) <= 1;
      const visited = new Set(), path = [];
      let current, moves = 0, hidAgain = false, keptOldRoom = false;
      let previous = new Set();
      while (!document.querySelector('.pz-stat').textContent.includes('미궁을 빠져나왔다')) {
        const cells = [...document.querySelectorAll('.maze .rm')];
        current = cells.findIndex(cell => cell.classList.contains('me'));
        visited.add(current);
        const revealed = new Set();
        cells.forEach((cell, k) => {
          const hidden = cell.classList.contains('fog');
          if (hidden === (visible(k) || visited.has(k))) throw Error('미궁 시야 범위 ' + k);
          if (hidden) {
            if (cell.children.length || cell.textContent || cell.hasAttribute('data-k') || walls.some(w => cell.classList.contains(w))) {
              throw Error('안개 아래 장치·벽 노출 ' + k);
            }
            if (previous.has(k)) hidAgain = true;
          } else {
            revealed.add(k);
            if (visited.has(k) && !visible(k)) keptOldRoom = true;
          }
        });
        previous = revealed;
        // 화면에 보인 통로만 따라가고 막다른 길에서는 지나온 길로 돌아간다.
        const dir = walls.findIndex((wall, i) => !cells[current].classList.contains(wall) && !visited.has(current + step[i]));
        if (dir >= 0) path.push((dir + 2) % 4);
        const next = dir >= 0 ? dir : path.pop();
        if (next == null || moves++ >= 126) throw Error('출구를 찾지 못함');
        if (document.querySelector('.pz-stat').textContent.includes('횃불이 꺼졌다')) throw Error('탐색 중 횃불이 꺼짐');
        document.querySelector('.maze-side button[data-m="' + next + '"]').click();
      }
      return { hidAgain, keptOldRoom, moves };
    });
    assert(fog.hidAgain && fog.keptOldRoom, '미방문 방은 다시 가려지고 지나온 방은 보임');
    if (lang.startsWith('zh')) {
      const exit = page.locator('.pz-stat .good-text');
      assert.match(await exit.innerText(), /迷[宫宮]/);
      assert.doesNotMatch(await exit.innerText(), /[가-힣]/);
    }
    await expedition;
    assert.deepEqual(await page.evaluate(() => [G.Disc.foundByMe('minotaur'), window.testMinotaur.duels()]), [true, 1]);

    const folk = await page.evaluate(async () => {
      const s = G.Game.state, D = G.Disc, FJ = G.FolkJoin, rows = G.DISC_STORY_NEW.map(id => G.DISC[id]).filter(d => d.cat === 'people');
      const check = (ok, message) => { if (!ok) throw Error(message); };
      check(rows.length === 41, '발견 이야기의 신규 민족 41종');
      G.BALANCE.folkJoin.chance = 1;
      G.UI.ask = async (_, opts) => opts.find(o => o.value === 1)?.value ?? opts[0]?.value;
      const joined = [];
      for (const d of rows) {
        const f = G.FOLK_JOIN[d.id];
        check(FJ.can(d) && f.who && f.types.every(type => G.WANDER_TYPES[type]), '합류 자료 ' + d.id);
        for (const sex of ['m', 'f']) {
          const m = FJ.make(d, sex);
          check(m.face && G.Img.has(m.face) && G.Img.has(m.halfKey) && m.lg[f.lang[0]] === 3, '초상·무릎상·모국어 ' + d.id + ' ' + sex);
        }
        const before = s.mates.length;
        check(await D.find(d, d.how) && s.mates.length === before + 1, '발견 뒤 실제 합류 ' + d.id);
        const member = s.mates.find(m => G.MATE[m.id]?.folk === d.id);
        check(member && !await FJ.afterFind(d), '합류와 중복 방지 ' + d.id);
        joined.push(member.id);
      }
      G.Game.state = G.State.deserialize(G.State.serialize());
      G.Wander.apply();
      check(joined.every(id => G.Game.state.mates.some(m => m.id === id) && G.MATE[id]?.face), '신규 동료 저장 복원');
      check(D.foundByMe('antpeople') && G.DISC.antpeople.name === '남극의 얼음새', '남극 발견 ID 저장 복원');
      return joined.length;
    });
    assert.deepEqual(errors, []);
    console.log('PASS: 미궁 안개·지나온 방·미궁 통과 후 일기토와 발견, 얼음새 ' + counts.birdDraws + '마리 슬라이딩, 신규 합류 ' + folk + '종, 저장 복원, 콘솔 오류 0');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
