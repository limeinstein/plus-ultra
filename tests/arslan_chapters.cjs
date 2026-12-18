/* 한 일지에 4~7막이 섞인 경우와, 청혼을 보류한 경우를 파일판에서 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || undefined,
    args: ['--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files']
  });
  try {
    const errors = [];
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' || String(cb).includes('.frameDue(') ? 0 : raf(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'commit', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { timeout: 120000 });
    await page.evaluate(async () => {
      G.Scenes.title.exit();
      await G.Game.ensureGeo();
      const s = await G.Arslan.start(), d = G.ARSLAN, t = s.arslan;
      s.settings.res = .35;
      s.date = { y: 1502, m: 7, d: 8 };
      const day = G.U.dayIndex(s.date);
      t.prologue = 1;
      t.pro = 4;
      t.act = 7;
      t.beats.start = t.startDay;
      t.flags.guild = day - 200;
      t.wed = { ar_firuze: day - 3, ar_gulizar: day - 2 };
      // 4막은 마쳤고 카이로까지 진행했다. 옛 항차에서 얻은 네 동료와 먼저 성사된 두 혼약을 보존한다.
      d.beats.forEach(b => {
        if (b.act <= 4 || ['a5_warn','a5_storm','a5_cairo','j_soyara','j_wulan','j_yunxian','j_ceiba',
          'r_inaya','s_inaya','w_firuze','w_gulizar','w_table'].includes(b.id)) t.beats[b.id] = day - 30;
      });
      s.mates = d.crew.filter(id => !['ar_devi','ar_mahina','ar_kya','ar_sayo'].includes(id))
        .map(id => ({ id, role: 'none', loyal: 88, joined: G.U.dateNum(s.date) }));
      s.lprince = { revealed: true, phase: 'done' };
      G.Game.state = G.State.deserialize(G.State.serialize());
      G.Game.sceneName = 'city';
      G.Game.showLayers(false, false, true);
      G.UI.clearScreen();
      G.UI.hud.hide();
      G.Loader.hide();
      window.readLeads = () => G.Arslan.tavernLeads().map(l => l.id);
      G.Info.open('arslan');
    });
    async function checkBook(label, name, keepOpen = false) {
      const notebook = page.locator('.notebook-win');
      await notebook.getByText(label, { exact: false }).first().waitFor({ timeout: 30000 });
      assert.ok((await notebook.innerText()).includes('▶'));
      if (process.env.OUT) {
        await page.locator('.toasts > *').first().waitFor({ state: 'detached' });
        await page.waitForFunction(() => !G.Img.busy());
        const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) &&
          !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
        assert.deepEqual(missing, []);
        fs.mkdirSync(process.env.OUT, { recursive: true });
        await page.screenshot({ path: path.join(process.env.OUT, name + '.png') });
      }
      if (keepOpen) return;
      await page.keyboard.press('Escape');
      await notebook.waitFor({ state: 'hidden' });
    }
    await checkBook('의원 바사비', 'calicut');
    assert.deepEqual(await page.evaluate(() => readLeads()), ['r_devi']);
    const progress = await page.evaluate(async () => {
      const s = G.Game.state, t = s.arslan, ar = G.Arslan;
      const previous = { ...t.beats }, gold = s.player.gold;
      const say = G.UI.say, art = G.StoryArt.line;
      const lines = [];
      G.UI.say = async text => { lines.push(text); };
      G.StoryArt.line = async () => {};
      window.enterPort = id => {
        s.loc = { mode: 'city', city: id };
        return ar.arrive(G.CITY_DATA[id], {});
      };
      try {
        if (!ar.inChapter() || await enterPort(192) || await enterPort(28)) return '다음 장면이 끼어들었다';
        await enterPort(152);
        if (lines.some(line => line.includes('코친에 들르자')) || !lines.some(line => line.includes('동그라미'))) return '이미 만난 소야라를 찾으러 갔다';
        s.date = G.U.addDays(s.date, 14);
        if (await enterPort(175)) return '보름 전에 처방이 열렸다';
        if (!ar.tavernLeads().some(x => x.id === 's_devi' && /1일 남았/.test(x.text))) return '남은 날짜가 보이지 않는다';
        if (s.player.gold !== gold || Object.keys(previous).some(id => previous[id] !== t.beats[id])) return '지난 보상이나 날짜가 바뀌었다';
        if (s.mates.length !== new Set(s.mates.map(m => m.id)).size) return '동료 중복';
        G.Info.open('arslan');
        return '정상';
      } finally { G.UI.say = say; G.StoryArt.line = art; }
    });
    assert.equal(progress, '정상');
    await checkBook('장화 버클', 'buckle');
    const result = await page.evaluate(async () => {
      const s = G.Game.state, t = s.arslan, ar = G.Arslan;
      const say = G.UI.say, art = G.StoryArt.line, ask = G.UI.ask;
      const lines = [];
      G.UI.say = async text => { lines.push(text); };
      G.StoryArt.line = async () => {};
      try {
        s.date = G.U.addDays(s.date, 1);
        await enterPort(154);
        if (lines.some(line => line.includes('자바로 가')) || !lines.some(line => line.includes('내일도 와'))) return '이미 만난 울란을 찾으러 갔다';
        if (!ar.done('s_devi') || readLeads().join() !== 'a5_sakai') return '사카이 안내';
        if (s.player.items.filter(i => i.id === 'ar_buckle').length !== 1) return '버클 지급';
        if (await enterPort(28)) return '종막 조기 진입';
        G.ARSLAN.beats.filter(b => b.act <= 6).forEach(b => { if (!ar.done(b.id)) t.beats[b.id] = t.startDay; });
        if (readLeads().join() !== 'w_aylin' || await enterPort(28)) return '마흐를 건너뛰었다';
        s.loc = { mode: 'sea', lon: -8, lat: 36 };
        G.UI.ask = async () => 1;
        await ar.atSea();
        if (!ar.guide().includes(G.BALANCE.arslan.redoDays + '일') || ar.seaPending()) return '청혼 재시도';
        const backup = G.State.serialize();
        s.date = G.U.addDays(s.date, G.BALANCE.arslan.redoDays);
        G.UI.ask = async () => 0;
        await ar.atSea();
        if (!ar.done('w_aylin') || readLeads().join() !== 'f_offer') return '마흐 혼약';
        G.Game.state = G.State.deserialize(backup);
        G.Info.open('arslan');
        return '정상';
      } finally { G.UI.say = say; G.StoryArt.line = art; G.UI.ask = ask; }
    });
    assert.equal(result, '정상');
    await checkBook('한 손으로 묶는 매듭', 'mah', true);
    const skip = page.locator('.ar-close-offers');
    await skip.click();
    await page.getByRole('button', { name: '더 기다린다', exact: true }).click();
    assert.deepEqual(await page.evaluate(() => readLeads()), ['w_aylin']);
    await skip.click();
    await page.getByRole('button', { name: '종막으로', exact: true }).click();
    await page.waitForFunction(() => readLeads().join() === 'f_offer');
    assert.equal(await page.evaluate(() => {
      G.Game.state = G.State.deserialize(G.State.serialize());
      return readLeads().join() === 'f_offer' && !G.Arslan.done('w_aylin') && Object.keys(G.Game.state.arslan.wed).length === 2;
    }), true);
    await page.keyboard.press('Escape');
    await page.locator('.notebook-win').waitFor({ state: 'hidden' });
    // 실제 입항과 항해 하루 정산을 거쳐, 막 안과 막 사이에 외전을 확인하는지 비교한다.
    const visits = await page.evaluate(async () => {
      const s = G.Game.state, t = s.arslan, side = [];
      const city = G.Scenes.city, enter = city.enter;
      let ready;
      city.enter = function (arg) { return ready = enter.call(this, arg); };
      G.UI.say = G.UI.ask = G.UI.alert = async () => 0;
      G.Nights.pending = () => { side.push('도시'); return false; };
      G.Nights.seaPending = () => { side.push('바다'); return false; };
      G.Tale.onLand = async () => { side.push('뭍'); };
      G.Disc.checkSea = () => [];
      G.Disc.checkLand = () => ({ hits: [] });
      G.Pace.ok = () => false;
      G.Nav.init();
      const day = t.beats.s_devi;
      delete t.beats.s_devi;
      if (!G.Arslan.inChapter()) return '5막 미진입';
      G.Game.go('city', { cityId: 154, load: true });
      await ready;
      await G.Game.go('sea', { depart: 154 });
      await G.Scenes.sea.runDay(0);
      G.Game.go('land', { from: 154 });
      await G.Scenes.land.runDay();
      side.push('막 끝');
      t.beats.s_devi = day;
      if (G.Arslan.inChapter()) return '종막이 일찍 열렸다';
      await G.Scenes.land.runDay();
      await G.Game.go('sea', { depart: 154 });
      await G.Scenes.sea.runDay(0);
      G.Game.go('city', { cityId: 154, load: true });
      await ready;
      return side;
    });
    assert.deepEqual(visits, ['막 끝', '뭍', '바다', '도시']);
    assert.deepEqual(errors, []);
    console.log('병렬 일지 복구 · 5막 처방 · 7막 혼약과 보류 · 종막 선택과 저장 복귀 · 입항 및 항해와 육상 탐험 중 외전 대기 · 브라우저 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
