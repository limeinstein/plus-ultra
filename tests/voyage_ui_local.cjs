/* 파일판에서 수첩·보고·천칭과 제독별 출입, 이야기 안내, 마차를 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const errors = [];
  try {
    const p = await browser.newPage({ viewport: { width: 960, height: 540 }, hasTouch: true });
    p.on('pageerror', e => errors.push(e.stack));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' || String(cb).includes('.frameDue(') ? 0 : raf(cb);
    });
    await p.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 120000 });
    await p.evaluate(async () => {
      G.Tutorial.active = () => false;
      G.State.save = () => {};
      await G.Game.ensureGeo();
      await G.Game.prepareRenderer();
      const s = G.Game.state = G.State.newGame({ name: '시험', nation: 'OT', byNation: true, job: 'explorer', age: 26,
        birth: { m: 1, d: 1 }, st: { str: 50, int: 50, mar: 50, cha: 50 }, sk: {}, lg: G.LANGS.map(() => 1), diff: 'normal' });
      s.date = { y: 1494, m: 10, d: 10 };
      s.settings.res = .35;
      s.settings.autosave = false;
      window.check = (v, msg) => { if (!v) throw Error(msg); };
      const C = G.Scenes.city, city = G.R.city, entry = id => C.entryCheck(city(id));
      for (const id of [72, 78, 79, 112, 123, 174, 178]) check(!entry(id), '오스만 통행 ' + id);
      for (const id of [33, 47, 54]) check(entry(id)?.reason === 'ottoman' && entry(id).bribe > 0, '교황령·신성로마제국 ' + id);
      G.Sneak.givePass(city(33));
      check(!entry(33), '로마 통행 허가');
      s.player.nation = 'PT';
      check(entry(79)?.reason === 'islam' && entry(174)?.reason === 'closed', '다른 국적 출입');
      s.player.nation = 'KR';
      const gear = () => G.Sneak.chance(city(79), 'islam');
      s.player.items = [];
      check(!entry(174) && !G.Sneak.chance(city(174), 'closed').blocked, '조선 제독의 명나라 통행');
      check(gear().p === 0 && gear().missing.length === 2, '조선 잠입 차림 없음');
      const stock = C.B.market.stock(city(G.NATIONS.KR.home));
      for (const id of ['turban', 'cloak']) {
        check(stock.some(it => it.id === id), '조선 시장 ' + id);
        s.player.items = [{ id }];
        check(gear().blocked && gear().missing.length === 1, '차림 하나만 있음 ' + id);
      }
      for (const id of ['cloak', 'r_tiger']) {
        s.player.items = [{ id: 'turban' }, { id }];
        check(gear().p > 0 && gear().cloak === id, '두 가지를 모두 갖춤 ' + id);
      }
      s.player.nation = 'OT';
      s.player.items = [];
      for (const [i, id] of ['hagiasophia', 'greatlib', 'alhambra', 'lustreware'].entries()) {
        s.disc[id] = { found: 10 + i, me: true, reported: i === 3, announced: i === 2, claim: 'PT' };
        for (const r of G.RELICS[id] || []) s.player.items.push({ id: r.id, kind: r.kind, disc: id, done: i >= 2 });
      }
      const limits = G.BALANCE.discoveryValueStars;
      check(limits.length === 11, '가치 열한 단계');
      const value = G.Disc.value;
      try {
        G.Disc.value = d => d.val;
        limits.forEach((val, i) => {
          check(G.Disc.valueStar({ val }).includes('dv-' + (i + 1) + '"'), '등급 하한 ' + val);
          if (i) check(G.Disc.valueStar({ val: val - 1 }).includes('dv-' + i + '"'), '이전 등급 ' + val);
        });
      } finally { G.Disc.value = value; }
      G.Info.open('disc');
    });
    await p.evaluate(() => {
      const q = sel => document.querySelector(sel);
      const ids = () => [...document.querySelectorAll('.disc-results [data-d]')].map(x => x.dataset.d);
      const set = (key, v) => { const e = q('[data-disc-filter="' + key + '"]'); e.value = v; e.dispatchEvent(new Event('change')); };
      check(ids().length === 4 && !q('.disc-results').textContent.includes('의 땅'), '발견 목록과 조약 표시');
      set('sort', 'recent');
      check(ids()[0] === 'lustreware', '최근 발견순');
      set('sort', 'region');
      set('region', '이베리아');
      check(ids().length === 2 && q('.disc-results h4').textContent.includes('이베리아'), '지역별');
      set('cat', G.DISC.alhambra.cat);
      check(ids().includes('alhambra') && ids().every(id => G.DISC[id].cat === G.DISC.alhambra.cat), '분야와 지역 함께');
      set('status', 'pending');
      check(!ids().length, '조건에 맞는 미보고 없음');
      set('cat', ''); set('region', '');
      check(ids().length === 2, '미보고만');
      set('status', 'done');
      check(ids().length === 2, '완료만');
      set('status', 'all');
      check(q('.disc-results').textContent.includes('？？？'), '미발견 이름 감춤');
      const s = G.Game.state, items = s.player.items;
      G.Disc.keepRelics('hagiasophia');
      const w = Object.values(G.RELIC).find(r => r.kind === 'weapon' && !items.some(it => it.id === r.id));
      s.player.equip.weapon = null;
      items.push({ id: w.id, disc: w.relic, kind: w.kind, done: true });
      const order = items.map(it => it.id).join(',');
      q('.tab[data-k="items"]').click();
      const rows = () => [...document.querySelectorAll('.items-tbl td[data-ic]')].map(td => items[+td.dataset.ic]);
      check(q('.icf-sort').value === 'own' && !G.R.isProof(rows()[0]) && G.R.isProof(rows().at(-1)), '내 물품 먼저');
      q('[data-icf="relic"]').click();
      check(rows().length && rows().every(G.R.isProof), '미보고 유물');
      q('[data-icf="own"]').click();
      check(rows().every(it => !G.R.isProof(it)), '내 물품만');
      q('[data-icf="gift"]').click();
      check(rows().some(it => it.id === 'r_hagiasophia_holy'), '장신구로 이동');
      q('[data-icf="weapon"]').click();
      q('[data-eq="' + (items.length - 1) + '"]').click();
      check(s.player.equip.weapon === w.id, '원래 번호로 장비 ' + s.player.equip.weapon + ' / ' + w.id);
      check(order === items.map(it => it.id).join(','), '원본 소지품 순서 유지');
    });
    const close = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(150); };
    await close();
    await p.evaluate(() => {
      const say = G.UI.say;
      G.UI.say = async () => {};
      G.Sponsor.propose(G.SPONSOR.pt_king).finally(() => { G.UI.say = say; });
    });
    await p.waitForSelector('.choice .disc-value', { timeout: 5000 });
    assert.equal(await p.locator('.choice .disc-value').count(), 2);
    await close();
    await p.evaluate(() => {
      const sp = Object.values(G.SPONSOR).find(v => G.Sponsor.canProposeDiscovery(v) && G.Sponsor.batchCandidates(v).some(x => x.ok));
      check(sp, '일괄 보고 후원자');
      G.Sponsor.batchReport(sp);
    });
    assert.equal(await p.locator('[data-ck] .disc-value').count(), 2);
    await close();
    await p.evaluate(() => { G.Scenes.city.B.harbor.pickAnnouncements(G.Disc.freeReports()); });
    assert.equal(await p.locator('[data-ck] .disc-value').count(), 2);
    await p.selectOption('.ck-sort', 'region');
    await close();
    console.log('출입·수첩·보고 확인');

    await p.evaluate(() => { G.Games.pz.balance({}, 1); });
    const pos = async sel => {
      const r = await p.locator(sel).boundingBox();
      return [r.x + r.width / 2, r.y + r.height / 2];
    };
    const gem = n => '.gem[data-i="' + n + '"]';
    const drag = async (i, sel) => {
      await p.locator(gem(i)).click({ trial: true });
      await p.mouse.move(...await pos(gem(i))); await p.mouse.down();
      await p.mouse.move(...await pos(sel), { steps: 7 });
      assert.equal(await p.locator('.gem-drag').count(), 1);
      await p.mouse.up(); await p.waitForTimeout(350);
      assert.equal(await p.locator('.gem-drag').count(), 0);
    };
    await drag(0, '.R .pan');
    assert.equal(await p.locator('.R ' + gem(0)).count(), 1);
    await drag(0, '.L .pan-label');
    await drag(0, '.L .pan');
    await drag(0, '.bstat');
    assert.equal(await p.locator('.L ' + gem(0)).count(), 1);
    await drag(0, '.gem-rack');
    assert.equal(await p.locator('.gem-rack ' + gem(0)).count(), 1);
    await p.locator(gem(0)).click();
    await p.keyboard.press('2'); await p.keyboard.press('2');
    assert.equal(await p.locator('.L ' + gem(0)).count(), 1);
    assert.equal(await p.locator('.R ' + gem(1)).count(), 1);
    await p.getByRole('button', { name: '단다', exact: true }).click();
    await p.waitForFunction(() => document.querySelectorAll('.gem-rack .gem').length === 9);
    await p.getByRole('button', { name: '포기한다' }).click();
    await p.evaluate(() => { G.Games.pz.balance({}, 3); });
    const cdp = await p.context().newCDPSession(p);
    const touch = (type, pt) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pt ? [{ x: pt[0], y: pt[1] }] : [] });
    await p.locator(gem(26)).tap({ trial: true });
    await touch('touchStart', await pos(gem(26)));
    await touch('touchMove', await pos('.R .pan'));
    await touch('touchEnd');
    await p.waitForTimeout(400);
    assert.equal(await p.locator('.R ' + gem(26)).count(), 1);
    await p.keyboard.press('Shift+9');
    assert.equal(await p.locator('.gem-rack ' + gem(26)).count(), 1);
    await p.getByRole('button', { name: '포기한다' }).click();
    console.log('천칭 확인');

    await p.evaluate(async () => {
      await G.Arslan.start();
      const s = G.Game.state, t = s.arslan;
      s.settings.res = .35; s.settings.autosave = false; s.flags.prologue = true;
      t.act = 2; t.prologue = 1; t.beats = { a2_convoy_after: G.U.dayIndex(s.date) };
      check(G.R.heroFaith() === 'I' && await G.Scenes.city.handleEntry(G.R.city(79)), '아르슬란 카이로 입장');
      const todo = () => G.Arslan.todo(G.R.city(79)).find(x => x.text.includes('니사이')).text;
      check(todo().includes('5일 뒤부터 해당 도시에 들어가면'), '니사이 대기 안내');
      t.beats.a2_convoy_after -= 5;
      check(!todo().includes('일 뒤부터'), '이야기가 열린 날');
      G.Game.go('land', { from: 72 });
      s.loc.party = 20;
      Object.assign(G.Scenes.land.runtime(), { busy: 0, paused: true, dayAcc: -1e6 });
    });
    for (const draft of ['horse', 'ox']) {
      await p.evaluate(draft => { G.Game.state.loc.mount = { id: 'wagon', n: 4, draft }; }, draft);
      await p.waitForFunction(() => G.ExpeditionFormation.canDraw(G.Game.state.loc), null, { polling: 100, timeout: 60000 });
      const sizes = await p.evaluate(() => {
        const st = G.Scenes.land.runtime(), z = G.FX.party.zoom;
        return [z.min, z.start, z.max].map(zoom => {
          Object.assign(st.cam, { zoom, zoomT: 0 });
          st.rframe = 5; G.Scenes.land.update(1 / 30);
          check(st.unitItems.length === 4, '마차 네 대');
          return st.unitItems.find(x => x.leader).scale;
        });
      });
      assert(sizes[0] < sizes[1] && sizes[1] < sizes[2] && sizes[2] / sizes[1] < 1.2, '마차 확대 상한 ' + draft);
    }
    console.log('아르슬란·마차 확인');
    assert.deepEqual(errors, []);
    console.log('페이지·콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
