/* 도시 안 선택창과 명령판. SHOTS가 있으면 그림을 모두 읽은 장면만 남긴다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--allow-file-access-from-files']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => localStorage.setItem('pu.lang', 'ko'));
    await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    const wait = fn => page.waitForFunction(fn, null, { timeout: 60000 });
    const cmd = label => page.locator('.building-menu .cmd').filter({ has: page.getByText(label, { exact: true }) });
    const choice = text => page.locator('.choices .choice').filter({ hasText: text });
    const ready = () => wait(() => !G.Scenes.city.isBusy() && !G.UI.busy() && document.querySelector('.building-menu'));
    async function visit(kind) {
      await page.evaluate(async k => {
        const C = G.Scenes.city;
        if (C.current()) await C.leave();
        await C.visit(k, k === 'palace' ? 'pt_king' : undefined);
      }, kind);
      await ready();
    }
    async function shot(name) {
      if (!process.env.SHOTS) return;
      await page.mouse.move(5, 5);
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      await wait(() => !G.Loader.shown() && !G.Img.busy());
      const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
      assert.deepEqual(missing, [], name + ' 그림 누락');
      await page.screenshot({ path: path.join(process.env.SHOTS, name + '.png') });
    }
    await wait(() => window.G && G.Game.sceneName === 'title' && !G.Loader.shown());
    await page.evaluate(async () => {
      // 연도를 건너뛸 때 나오는 역사 알림이 시험할 창을 가리지 않게 한다.
      G.UI.toast = () => {};
      await G.Game.ensureGeo();
      const s = G.State.newGame({ name: '주앙', nation: 'PT', job: 'explorer', age: 24, birth: { m: 1, d: 1 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      s.settings.res = 0.35; s.flags.prologue = true; s.player.gold = 410246;
      G.UI.say = async () => {}; G.UI.fade = async fn => fn();
      const C = G.Scenes.city;
      C.findInside = async () => {};
      C.B.tavern.encounter = async () => { C.current().looked = true; };
      C.B.palace.enter = async () => true;
      G.Game.go('city', { cityId: 0, load: true });
    });
    await wait(() => G.Game.sceneName === 'city' && document.querySelector('.town-menu') && !G.Scenes.city.isBusy());
    for (const wife of [null, 'm_lis']) {
      await page.evaluate(id => { G.Game.state.player.wife = id; }, wife);
      await visit('home');
      const detail = cmd('보관함').locator('.sub');
      assert.match(await detail.innerText(), /^맡긴 물건 \d+점\n소지품 \d+\/\d+$/);
      assert.ok(await detail.evaluate(d => d.getBoundingClientRect().top >= d.previousElementSibling.getBoundingClientRect().bottom - 1));
      assert.equal(await page.locator('.building-menu.many').count(), 1);
      await shot(wife ? 'home-family' : 'home');
    }
    console.log('자택 두 칸과 보관함 줄바꿈 통과');
    await page.evaluate(() => { G.Game.state.player.wife = null; });
    await visit('tavern');
    await page.evaluate(() => {
      const s = G.Game.state, C = G.Scenes.city, c = C.city();
      C.current().looked = false; s.hints = {}; s.marks = {};
      const d = G.DISCOVERIES.find(x => x.how === 'land' && !x.chainStudy && !x.tale && !x.wreck &&
        G.Geo.dist(c.lon, c.lat, x.lon, x.lat) > 4 && G.Geo.dist(c.lon, c.lat, x.lon, x.lat) < 8);
      s.hints[d.id] = { src: 'book:1' }; window.target = d.id; C.menu();
    });
    assert.equal(await page.locator('.building-menu .dim').count(), 0);
    for (const name of ['난파선 소문', '정보를 듣는다', '보너스를 지급한다', '5포커를 권한다', '손님을 둘러본다']) assert.equal(await cmd(name).count(), 0);
    await shot('tavern');
    await cmd('항해사를 찾는다').click();
    await page.locator('.win .foot .btn').filter({ hasText: '손님을 둘러본다' }).click();
    await ready();
    assert.ok(await page.evaluate(() => G.Scenes.city.current().looked));
    await cmd('항해사를 찾는다').click();
    await page.waitForSelector('.hire-list');
    assert.equal(await page.locator('.win .foot .btn').count(), 0);
    await page.keyboard.press('Escape'); await ready();
    // 명부가 비면 주인의 귀띔과 손님 둘러보기를 각각 쓸 수 있다.
    const empty = await page.evaluateHandle(() => {
      const C = G.Scenes.city, T = C.B.tavern, hireList = T.hireList, say = G.UI.say, lines = [];
      T.hireList = () => [];
      G.UI.say = async text => { lines.push(text); };
      C.current().looked = false; C.menu();
      return { lines, restore() { T.hireList = hireList; G.UI.say = say; C.menu(); } };
    });
    assert.equal(await cmd('항해사를 찾는다').locator('.sub').innerText(), '0명');
    await cmd('항해사를 찾는다').click(); await ready();
    assert.match(await empty.evaluate(x => x.lines.join('')), /지금 이 도시에는 눈에 띄는 자가 없군/);
    await cmd('손님을 둘러본다').click(); await ready();
    assert.equal(await cmd('손님을 둘러본다').count(), 0);
    await cmd('항해사를 찾는다').click(); await ready();
    assert.equal(await empty.evaluate(x => x.lines.filter(t => t.includes('눈에 띄는 자가 없군')).length), 2);
    await empty.evaluate(x => x.restore());
    console.log('항해사 0명일 때 손님을 둘러보기 전후로 항해사 찾기 통과');
    await cmd('술을 주문한다').click();
    assert.equal(await choice('한턱 낸다').count(), 1);
    await choice('술을 마신다').click(); await ready();
    assert.equal(await page.evaluate(() => G.Scenes.city.current().drinks), 1);
    const inquiry = await page.evaluate(async () => {
      const s = G.Game.state, C = G.Scenes.city, T = C.B.tavern, c = C.city(), old = C.ask;
      const start = s.player.gold;
      s.hints = { [target]: { src: 'book:1' } };
      s.contract = { disc: target, sponsor: 'pt_king', due: 14850501, advance: 1000, reward: 5000 };
      try {
        C.ask = async () => 0; await T.askTarget(c);
        const cancel = start === s.player.gold && !s.marks[target] && T.targets(c).length === 1 && !!T.infoContract();
        C.ask = async () => 1; await C.run(() => T.askTarget(c)); const cost = start - s.player.gold;
        await T.askTarget(c); await T.info(c);
        const oldMarks = s.marks;
        s.marks = G.State.deserialize(G.State.serialize()).marks;
        const hidden = !T.targets(c).length && !T.infoContract();
        s.marks = oldMarks;
        return { cancel, cost, hidden, total: start - s.player.gold, radius: s.marks[target].u };
      } finally { C.ask = old; s.contract = null; }
    });
    assert.ok(inquiry.cancel && inquiry.hidden && inquiry.radius > 0.35 && inquiry.cost > 0 && inquiry.total === inquiry.cost);
    assert.equal(await cmd('목표를 수소문한다').count(), 0);
    assert.equal(await cmd('정보를 듣는다').count(), 0);
    console.log('술집 명령과 중복 결제 방지 통과', inquiry);
    const gifts = await page.evaluate(() => {
      const s = G.Game.state, C = G.Scenes.city, m = G.MAID.m_lis, ask = G.UI.ask;
      const list = Object.values(G.ITEM).filter(x => x.kind === 'gift' && !x.ring);
      s.player.items = [{ id: 'r_hagiasophia_holy', disc: 'hagiasophia', done: true }, { id: 'r_troy' }, { id: 'rose' },
        { id: 'ring' }, { id: 'r_hagiasophia_holy', disc: 'hagiasophia' }];
      s.maids[m.id] = { met: 2, aff: 10 };
      let first = true;
      G.UI.ask = async () => { if (first) { first = false; return 'gift'; } return null; };
      window.giving = C.B.tavern.maid(C.city(), m).finally(() => { G.UI.ask = ask; });
      return { count: list.length, bad: list.filter(x => !(Number.isFinite(x.gv) && x.gv > 0)).map(x => x.id),
        value: G.ITEM.r_hagiasophia_holy.gv, craft: G.R.skill('craft'), mar: G.R.stat('mar') };
    });
    assert.deepEqual(gifts.bad, []);
    const necklace = choice('이콘 목걸이');
    await necklace.waitFor();
    assert.equal(await necklace.locator('.r').innerText(), '♥' + gifts.value);
    assert.equal(await page.locator('.choices .choice').count(), 3);
    for (const width of [640, 960, 1280]) {
      await page.setViewportSize({ width, height: width * 9 / 16 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      assert.ok(await page.locator('.maid-gifts .choice .r').evaluateAll(hearts => hearts.length === 3 && hearts.every(el => {
        const range = document.createRange(); range.selectNodeContents(el);
        const [first, ...rest] = range.getClientRects(), row = el.parentElement;
        return first && rest.every(r => r.top < first.bottom && r.bottom > first.top) && row.scrollWidth <= row.clientWidth + 1;
      })), width + '에서 하트와 호감도가 한 줄 안에 들어가야 한다');
      if (width !== 960) await shot(width === 640 ? 'gift-small' : 'gift');
    }
    console.log('선물 호감도 한 줄 표시 640·960·1280 통과');
    await necklace.click();
    const gain = await page.evaluate(async () => { await giving; return G.Game.state.maids.m_lis.aff - 10; });
    assert.equal(gain, gifts.value + gifts.craft + (gifts.mar > 75 ? 3 : gifts.mar > 60 ? 1 : 0));
    const capped = await page.evaluate(async () => {
      const s = G.Game.state, C = G.Scenes.city, m = G.MAID.m_lis, ask = G.UI.ask, choose = G.UI.choose;
      s.maids[m.id].aff = 97;
      let first = true, shown;
      try {
        G.UI.ask = async () => { if (first) { first = false; return 'gift'; } return null; };
        G.UI.choose = async (_, items) => { shown = items[0].right; return 0; };
        await C.B.tavern.maid(C.city(), m);
        return [shown, s.maids[m.id].aff];
      } finally { G.UI.ask = ask; G.UI.choose = choose; }
    });
    assert.deepEqual(capped, ['♥3', 100]);
    console.log('선물과 호감도 통과', gifts, gain);
    await page.evaluate(() => { G.Game.state.date.y = 1493; });
    await visit('harbor');
    await cmd('난파선 소문').click();
    await choice('산타 마리아호').click(); await ready();
    assert.ok(await page.evaluate(() => G.Game.state.disc.santamaria.wreckRumor));
    await shot('harbor');
    await visit('shipyard');
    await page.evaluate(() => {
      const sh = G.R.newShip('carrack', '달무리');
      sh.rig = 2; sh.cap = 310; sh.guns.n = 0;
      G.Game.state.fleet.ships = [sh];
      G.Scenes.city.B.shipyard.refit(G.Scenes.city.city());
    });
    await choice('달무리').click(); await choice('삭구 개량').click();
    await page.locator('.win .selection-summary summary').click();
    await page.locator('.win .selection-summary select').selectOption({ index: 2 });
    const desc = await page.locator('.win .selection-description').innerText();
    assert.match(await page.locator('.win .selection-summary option:checked').innerText(), /용골 보강 · 금화/);
    assert.match(desc, /적재량 310 → 298통/); assert.doesNotMatch(desc, /[<>]|warn-text/);
    await shot('rigging');
    await page.locator('.win .title .x').click();
    await choice('삭구 개량').waitFor();
    await page.locator('.win .title .x').click();
    await ready();
    console.log('항구 난파선 소문과 용골 보강 요약 통과');
    await visit('palace');
    await page.evaluate(() => {
      const s = G.Game.state;
      s.hints = {}; s.disc = {}; s.contract = null; G.DiscPick.state.cat = '';
      for (const k of Object.keys(G.DISC_CATS)) {
        G.DISCOVERIES.filter(d => d.cat === k && !d.chainStudy && !d.tale).slice(0, 18).forEach(d => { s.hints[d.id] = { src: 'book:1' }; });
      }
      G.Sponsor.propose(G.SPONSOR.pt_king);
    });
    const bar = page.locator('.choice-cats'), rows = page.locator('.choices');
    await bar.waitFor();
    for (const width of [1280, 960]) {
      await page.setViewportSize({ width, height: width * 9 / 16 });
      await page.waitForTimeout(400);
      const y = (await bar.boundingBox()).y;
      await rows.hover(); await page.mouse.wheel(0, 100000);
      await wait(() => { const el = document.querySelector('.choices'); return el.scrollTop > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 1; });
      assert.ok(Math.abs((await bar.boundingBox()).y - y) < 1);
      if (width === 1280) await shot('proposals');
      await bar.locator('[data-cat="ruin"]').click();
      assert.equal(await rows.evaluate(el => el.scrollTop), 0);
      assert.ok(await rows.locator('.choice:visible').count() >= 18);
      await bar.locator('[data-cat=""]').click();
    }
    await page.keyboard.press('Escape');
    await ready();
    assert.deepEqual(errors, []);
    console.log('제안 끝까지 스크롤, 갈래 전환 통과. 페이지·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
