/* 파일판에서 새 표본의 현장 판정, 증거 전달, 선실 수련·능력치와 회수를 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox', '--allow-file-access-from-files',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: '', contentType: 'text/css' }));
    await page.addInitScript(() => {
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : frame(fn);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && !G.Loader.shown());

    const checked = await page.evaluate(async () => {
      function ok(cond, msg) { if (!cond) throw Error(msg); }
      G.Scenes.title.exit();
      await G.Loader.hide();
      G.UI.clearScreen();
      G.State.newGame({ name: '표본 조사', nation: 'PT', job: 'explorer', age: 24, birth: { m: 1, d: 1 },
        st: { str: 60, mar: 60, int: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      const s = G.Game.state, cb = G.Cabins, r = G.R, D = G.Disc;
      s.settings.res = .35;
      s.date.y = 1699;
      s.flags.relicTip = 1;
      s.fleet.ships[0].type = 'galleon';
      await G.Game.ensureGeo();
      const fossils = G.DISCOVERIES.filter(d => d.fossil);
      ok(fossils.length === 15 && new Set(fossils.map(d => d.id)).size === 15, '화석 발견물 수');
      ok(new Set(G.DISCOVERIES.map(d => d.id)).size === G.DISCOVERIES.length, '전체 도감 ID 중복');
      // 원양 개척을 마친 일지에서 교역소 단서와 뭍 현장 판정을 거친다.
      for (const d of G.DISCOVERIES) if (!d.fossil) s.disc[d.id] = { me: true, found: 16980101 };
      const showCard = G.Scenes.discoveryCard;
      G.UI.say = G.Scenes.discoveryCard = G.Scenes.discoveryVoices = async () => {};
      G.Scenes.discoveryReveal = async () => true;
      G.UI.toast = () => {};
      G.Achieve.afterFind = G.Scenes.city.news = async () => {};
      for (const d of fossils) {
        ok(G.Hydro.canWalk(d.lon, d.lat), '뭍 좌표 ' + d.id);
        ok(G.clueVenue(d) === 'trade' && D.addHint(d.id, 'trade:0'), '교역소 단서 ' + d.id);
        ok(D.checkLand(d.lon, d.lat, { search: true }).hits.includes(d), '육상 탐색 ' + d.id);
        ok(await D.find(d, 'land'), '최초 획득 ' + d.id);
        const proof = D.proofItems(d.id);
        ok(proof.length === 1 && r.decorKind(proof[0]) === 'fossil', '표본 지급 ' + d.id);
        ok(!await D.find(d, 'land') && D.proofItems(d.id).length === 1, '중복 지급 차단 ' + d.id);
        const source = G.DiscoveryIcon.source(d), reel = await G.Reel.load(G.Reel.key(d));
        ok(reel && reel.n === 24 && reel.cols === 6, '재생 시트 ' + d.id);
        const canvas = document.createElement('canvas'); canvas.width = 288; canvas.height = 128;
        document.body.appendChild(canvas);
        try {
          await G.Reel.play(canvas, reel, { ms: 210 }).done;
          const ended = canvas.toDataURL();
          G.Reel.drawLast(canvas, reel);
          ok(ended === canvas.toDataURL(), '마지막 장면 정지 ' + d.id);
        } finally { canvas.remove(); }
        ok(G.DiscoveryIcon.isMapLandmark(d) && await G.Img.load(source.key), '발굴터 표식 ' + d.id);
        ok(await G.Img.load('relics/r_' + d.id), '장식 아이콘 ' + d.id);
      }
      const mate = { id: 'rocco', loyal: 90, role: 'none' };
      s.mates = [mate]; cb.rooms(); cb.remodel(1, 'chart'); cb.place(mate, 1);
      const before = r.mateStats(mate).st;
      const fossil = D.proofItems('archaeopteryx')[0];
      ok(r.giveMateItem(mate, fossil) && s.player.items.indexOf(fossil) < 0, '발표 전 전달');
      ok(D.hasProof('archaeopteryx') && D.gradeOf(G.DISC.archaeopteryx).key === 'real', '전시 중 실물 증거');
      r.addMarketItems('tr_tiger', 2);
      ok(r.giveMateItem(mate, s.player.items.find(it => it.id === 'tr_tiger')), '박제 한 점 전달');
      ok(r.itemCount('tr_tiger') === 1 && r.decorKind({ id: 'r_penguin' }) === 'mount' &&
        r.decorKind({ id: 'r_coelacanth' }) === 'mount' && !r.decorKind({ id: 'tr_roc' }), '박제 분류·수량');
      const after = r.mateStats(mate).st;
      ok(after[1] === Math.min(100, before[1]+3) && after[2] === Math.min(100,before[2]+3), '담당자 지력·무력');
      cb.grow();
      ok(mate.skd.survey === 1.3 && Math.abs(mate.skd.art - 1.3/1.2) < .000001, '지도 제작실 주·보조 수련');
      r.giveMateItem(mate, D.proofItems('tiktaalik')[0]);
      ok(cb.display(mate,'chart').fossil.id === 'r_tiktaalik', '같은 종류 교체');
      cb.grow(); ok(mate.skd.survey === 2.6, '같은 종류 중복 효과 차단');
      D.announce('archaeopteryx');
      ok(mate.items.find(it => it.id === 'r_archaeopteryx').done && !D.hasProof('archaeopteryx'), '맡긴 표본 발표');
      const submitted = G.Sponsor.submitProof(G.SPONSORS[0], G.DISC.tiktaalik);
      ok(submitted.back.length === 1 && mate.items.includes(submitted.back[0]) && submitted.back[0].done, '맡긴 새 표본 보고');
      r.addItem('r_smilodon_legend', { disc: 'smilodon' });
      r.giveMateItem(mate, D.proofItems('smilodon')[0]);
      const given = G.Sponsor.submitProof(G.SPONSORS[0], G.DISC.smilodon);
      ok(given.given.length === 1 && !mate.items.includes(given.given[0]), '기존 유물 제출');
      cb.vacate(mate);
      ok(r.mateStats(mate).st[1] === before[1], '대기하면 효과 해제');
      cb.remodel(1, 'hold'); cb.place(mate, 1);
      const li = r.nativeLang(s.player.nation);
      mate.lgx = {}; mate.lgd = {}; const oldLang = G.MATE[mate.id].lg;
      try {
        G.MATE[mate.id].lg = {}; cb.daily();
        ok(Math.abs(mate.lgd[li] - 1.3) < .000001, '빈 선실 말 익히기');
      } finally { G.MATE[mate.id].lg = oldLang; }
      cb.remodel(1,'chart'); cb.place(mate,1);
      G.Game.state = G.State.deserialize(G.State.serialize());
      const saved = G.Game.state.mates.find(m => m.id === mate.id);
      ok(cb.display(saved, cb.roomOf(saved)).mount.id === 'tr_tiger', '저장 복원');
      G.CabinView.open();
      G.Scenes.discoveryCard = showCard;
      return fossils.length;
    });
    await page.locator('.cb-card[data-i="1"]').click();
    assert.equal(await page.locator('.cb-card[data-i="1"] .cb-shelf img').count(), 2);
    assert.match(await page.locator('.cb-exhibits').innerText(), /틱타알릭/);
    assert.match(await page.locator('.cb-exhibits').innerText(), /무력 \+3/);
    if (process.argv.includes('--capture')) {
      await page.waitForFunction(() => !G.Img.busy());
      const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]));
      assert.deepEqual(missing, []);
      await page.screenshot({ path: path.resolve(__dirname, '../art_sources/fossils-20261213/cabin.jpg'), quality: 90 });
    }
    await page.getByRole('button', { name: '선실 장식', exact: true }).click();
    await page.locator('.choice').filter({ hasText: /회수 · 틱타알릭/ }).click();
    await page.waitForFunction(() => G.R.itemCount('r_tiktaalik') === 1);
    await page.locator('.cb-card[data-i="1"]').click();
    assert.match(await page.locator('.cb-exhibits').innerText(), /시조새/);
    await page.getByRole('button', { name: '선실 장식', exact: true }).click();
    await page.locator('.choice').filter({ hasText: /전달 · 암모나이트/ }).click();
    await page.waitForFunction(() => G.Cabins.display(G.Game.state.mates[0], 'chart').fossil?.id === 'r_ammonite');
    const specimens = [['mammoth', '새끼 매머드'], ['smilodon', '검치호 머리뼈']];
    for (const preferGif of [false, true]) {
      for (const [id, name] of specimens) {
        await page.evaluate(({ id, preferGif }) => {
          G.PREFER_GIF = preferGif;
          void G.Scenes.discoveryCard(G.DISC[id], 0);
        }, { id, preferGif });
        const card = page.locator('.disc-card');
        if (preferGif) {
          await page.waitForFunction(id => {
            const img = document.querySelector('.disc-card .art img');
            return img?.src.endsWith('/fossils/' + id + '.gif') && img.naturalWidth === 576;
          }, id);
        } else {
          const film = card.locator('.art canvas');
          await film.waitFor();
          assert.ok((await film.getAttribute('aria-label')).includes(name));
          assert.ok(await page.evaluate(id => G.Reel.key(G.DISC[id]) === 'discovery-sheets/' + id, id));
        }
        await page.getByRole('button', { name: '확인', exact: true }).last().click();
        await card.waitFor({ state: 'detached' });
      }
    }
    const catalog = pathToFileURL(path.resolve(__dirname, '../catalog.html')).href + '?view=player&all=1#discoveries';
    await page.goto(catalog, { waitUntil: 'domcontentloaded' });
    assert.equal(await page.evaluate(() => G.DISCOVERIES.filter(d=>d.fossil && G.RELICS[d.id].length===1).length), checked);
    for (const [id, name] of specimens) {
      const mainName = await page.evaluate(id => G.DISC[id].name, id);
      await page.locator('#q').fill(mainName);
      await page.locator('#grid .card').filter({ has: page.locator('.name', { hasText: new RegExp('^' + mainName + '$') }) }).click();
      await page.locator('#dStrip .fossil-film canvas').waitFor();
      assert.match(await page.locator('#dStrip figcaption').innerText(), new RegExp(name));
      assert.equal(await page.locator('#dHero canvas').getAttribute('aria-label'), mainName);
      await page.keyboard.press('Escape');
    }
    assert.deepEqual(errors, []);
    console.log('통과 · 화석 ' + checked + '종 현장·증거, 발견 장면 17종, 새끼 매머드·검치호의 원본 GIF·재생 시트·도감, 선실 전달·효과·회수·저장, 콘솔 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
