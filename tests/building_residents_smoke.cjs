/* 건물 왼쪽의 담당자, 직접 건 대화 100회, 거절·수락·재방문·데이트를 파일판에서 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title');
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.State.newGame({ name: '건물 주민 시험', nation: 'PT', job: 'explorer', age: 24,
        birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      s.flags.prologue = true; s.settings.res = .35; s.settings.sound = 0; s.settings.music = 0;
      // 입장 인사와 무작위 사건은 빨리 넘기고, 고백·데이트 선택에는 실제 대화창을 사용한다.
      G.UI.say = async () => {};
      G.Scenes.city.findInside = async () => {};
      G.Scenes.city.B.tavern.encounter = async () => {};
      G.Game.go('city', { cityId: 0, load: true });
    });
    const street = () => page.waitForFunction(() => !G.Scenes.city.current() && !G.Scenes.city.isBusy() && !G.UI.busy() && document.querySelector('.town-menu'));
    const indoor = () => page.waitForFunction(() => !G.Scenes.city.isBusy() && !G.UI.busy() && document.querySelector('.building-menu'));
    async function enter(kind) {
      await street();
      await page.evaluate(kind => {
        const C = G.Scenes.city, b = C.buildings(C.city()).find(b => b.kind === kind);
        C.visit(kind, b.arg);
      }, kind);
      await indoor();
    }
    async function leave() { await page.locator('.building-menu .exit').click(); await street(); }
    async function shot(file) {
      if (!process.env.RESIDENT_SHOTS) return;
      await page.waitForFunction(() => !G.Img.busy() && document.querySelector('.building-person .fig img')?.naturalWidth);
      await page.locator('.building-person .fig img').evaluate(async img => {
        await img.decode();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      await page.waitForFunction(() => !document.querySelector('.toasts')?.childElementCount && !G.Img.busy());
      assert.deepEqual(await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k])), []);
      fs.mkdirSync(process.env.RESIDENT_SHOTS, { recursive: true });
      await page.screenshot({ path: path.join(process.env.RESIDENT_SHOTS, file) });
    }
    const tag = page.locator('.building-person .tag');
    await enter('library'); assert.equal(await tag.innerText(), '사서');
    await shot('도서관.png');
    assert.equal(await page.evaluate(() => G.Game.state.player.residentTalks), undefined);
    await page.evaluate(async () => {
      G.BALANCE.residentFriend.newsChance = 1;
      G.Econ.state().ev = [];
      for (let i = 0; i < 29; i++) await document.querySelector('.building-person').onclick();
    });
    const leads = () => page.evaluate(() => Object.keys(G.Game.state.hints).flatMap(id => G.Disc.hintSrcs(id).filter(x => x.startsWith('resident:')).map(src => G.Info.srcName(src))));
    assert.deepEqual(await leads(), []);
    await page.evaluate(() => document.querySelector('.building-person').onclick());
    assert.deepEqual(await leads(), ['리스본 사서']);
    await page.evaluate(async () => {
      for (let i = 30; i < 99; i++) await document.querySelector('.building-person').onclick();
    });
    assert.equal(await page.evaluate(() => G.Game.state.player.residentTalks['npc:0:librarian'].talks), 99);
    assert.deepEqual(await leads(), ['리스본 사서']);
    await page.evaluate(() => { G.Game.state = G.State.deserialize(G.State.serialize()); G.Scenes.city.menu(); });
    await page.locator('.building-menu .cmd').filter({ hasText: '사서에게 말을 건다' }).click();
    assert.match(await page.locator('.dialog-speech').last().innerText(), /관심/);
    await page.getByRole('button', { name: /좋은 벗으로/ }).click(); await indoor();
    assert.equal(await tag.innerText(), '사서');
    await page.locator('.building-person').click();
    await page.getByRole('button', { name: '내 마음을 전한다' }).click();
    await page.getByRole('button', { name: /당신을 더 알고/ }).click(); await indoor();
    const fullName = await tag.innerText(); assert.match(fullName, /^사서 .+/);
    await leave(); await enter('library');
    assert.equal(await tag.innerText(), fullName);
    await page.locator('.building-person').click();
    await page.getByRole('button', { name: '데이트를 청한다' }).click();
    // 사건에 별도 선택지가 있는 경우 응답한다.
    await page.waitForFunction(() => !G.Scenes.city.isBusy() || (G.FamEv.busy && document.querySelector('.askrow button')));
    if (await page.locator('.askrow button').count()) await page.locator('.askrow button').first().click();
    await indoor();
    const date = await page.evaluate(() => {
      const st = G.State.deserialize(G.State.serialize()).player.residentTalks['npc:0:librarian'];
      return [st.name, st.lastDate, G.Game.state.day, G.FamEv.mem().lastId];
    });
    assert.equal('사서 ' + date[0], fullName); assert.equal(date[1], date[2]); assert.match(date[3], /^tav_/);
    await leave(); await enter('church');
    assert.equal(await tag.innerText(), '신부'); await shot('교회-신부.png');
    await page.locator('.building-person').click(); await indoor();
    assert.equal(await page.evaluate(() => G.Game.state.player.residentTalks['npc:0:priest']), undefined);
    await leave(); await enter('trade');
    const [person, fleet, menu] = await Promise.all(['.building-person','.fleetpanel','.building-menu'].map(sel => page.locator(sel).boundingBox()));
    assert(person.x + person.width <= fleet.x && fleet.x + fleet.width <= menu.x);
    await leave(); await enter('tavern'); assert.equal(await page.locator('.building-person').count(), 1); assert(await page.locator('.tavern-maid').isVisible());
    await leave();
    const cities = await page.evaluate(() => {
      const C = G.Scenes.city, cities = G.CITY_DATA.filter(c => c && c.style === 'ib');
      const nun = cities.find(c => G.Img.npcGender('priest', c) === 'f' && C.buildings(c).some(b => b.kind === 'church' && b.arg === 'localchurch'));
      const librarian = cities.find(c => G.Img.pick(G.Img.chain.npc('librarian',c)) === 'portraits/npc/librarian_europe' && C.buildings(c).some(b => b.kind === 'library'));
      return [nun.id,librarian.id];
    });
    for (const [id, kind, label, sex] of [[cities[0], 'church','수녀','f'],[cities[1], 'library','사서','m']]) {
      await page.evaluate(id => G.Game.go('city', { cityId: id, load: true }), id);
      await enter(kind); assert.equal(await tag.innerText(), label);
      if (label === '수녀') await shot('교회-수녀.png');
      await page.evaluate(sex => { G.Game.state.player.g = sex; }, sex);
      await page.locator('.building-person').click(); await indoor();
      const key = await page.evaluate(() => { const C = G.Scenes.city; return C.current().B.resident(C.city()).rigId; });
      assert.equal(await page.evaluate(k => G.Game.state.player.residentTalks[k]?.talks, key), sex === 'f' ? 1 : undefined);
      if (label === '수녀') {
        // 여성 제독과 친해진 수녀. 돈이 없을 때 취소·저장·다시 받기와 그날 다음 유료 치료를 확인한다.
        await page.evaluate(async () => {
          G.Game.state.player.hp = 55; G.Game.state.player.gold = 0; G.Game.state.fleet.sick = 3;
          G.BALANCE.residentFriend.healChance = 1;
          for (let i = 1; i < 30; i++) await document.querySelector('.building-person').onclick();
        });
        const treatment = page.locator('.building-menu .cmd').filter({ hasText: '치료를 부탁한다' });
        await treatment.click(); await page.getByRole('button', { name: '그만둔다', exact: true }).click(); await indoor();
        await page.evaluate(() => { G.Game.state = G.State.deserialize(G.State.serialize()); G.Scenes.city.menu(); });
        await treatment.click(); await page.getByRole('button', { name: '무료로 치료받는다' }).click(); await indoor();
        assert.deepEqual(await page.evaluate(() => [G.Game.state.player.hp, G.Game.state.fleet.sick, G.Game.state.player.gold]), [100, 0, 0]);
        await page.evaluate(() => { G.Game.state.player.hp = 90; });
        await treatment.click(); await page.getByRole('button', { name: '헌금한다' }).click(); await indoor();
        assert.equal(await page.evaluate(() => G.Game.state.player.hp), 90);
        // 다른 단서를 모두 들은 날, 실제로 생긴 시장 소식은 교역 수첩에도 남는다.
        const known = await page.evaluate(async k => {
          const C = G.Scenes.city, c = C.city(), s = G.Game.state;
          s.day++; G.Econ.state().ev = [];
          const event = G.Econ.start('drought', c.id, { lead: 0 });
          const st = s.player.residentTalks[k], who = C.current().B.resident(c);
          const src = 'resident:' + k.slice(4).replace(':', '/') + ':' + who.name;
          const hints = JSON.parse(JSON.stringify(s.hints));
          for (const d of G.TavernRumor.candidates(c, src)) G.Disc.addHint(d.id, src);
          await document.querySelector('.building-person').onclick();
          s.hints = hints;
          return G.Econ.knownList().includes(event) && !st.name;
        }, key);
        assert(known);
      }
      await page.evaluate(async ([sex, key]) => {
        G.Game.state.player.g = sex === 'm' ? 'f' : 'm';
        for (let i = G.Game.state.player.residentTalks[key]?.talks || 0; i < 99; i++) await document.querySelector('.building-person').onclick();
      }, [sex, key]);
      await page.locator('.building-person').click();
      await page.getByRole('button', { name: /당신을 더 알고/ }).click(); await indoor();
      assert((await tag.innerText()).startsWith(label + ' '));
      assert.equal(await page.evaluate(k => G.Game.state.player.residentTalks[k].talks, key), 100);
      await leave();
    }
    const clergy = await page.evaluate(async () => {
      const s = G.Game.state, c = G.Scenes.city.city(), result = [];
      s.player.g = 'f'; s.player.job = 'miss';
      function companion(id) { const m = { id, role: 'none', aff: 100, loyal: 90, joined: 0 }; s.mates.push(m); return m; }
      const xavier = companion('xavier'), nun = companion('h_juanaines');
      result.push(G.R.isClergy(G.MATE.xavier), G.R.isClergy(G.MATE.h_juanaines), G.R.isClergy({ type: 'priest' }), !G.R.isClergy(G.MATE.senait));
      const ask = G.UI.ask;
      async function offers(row) {
        let wed = false;
        G.UI.ask = async (t, opts) => { wed = opts.some(x => x && x.value === 'wed'); return null; };
        try { await G.MateTalk.talk(c, row); return wed; } finally { G.UI.ask = ask; }
      }
      result.push(!await offers(xavier), !await G.Husbands.propose(G.MATE.xavier, xavier), !G.Husbands.wedGuest('xavier'));
      const lay = companion('rocco');
      result.push(await offers(lay));
      s.player.g = 'm';
      result.push(!await offers(nun), !await G.Wives.proposeMate(G.MATE.h_juanaines, nun));
      const pair = { m: lay.id, f: nun.id, stage: 'lover', due: 'wed' };
      await G.Romance.EV.wed(pair);
      result.push(pair.stage === 'lover');
      const friend = G.Osa.make({ skill: 'theo', pers: 'calm' });
      const alert = G.UI.alert; G.UI.alert = async () => {};
      try { G.Osa.won(); await G.Osa.ending(); } finally { G.UI.alert = alert; }
      result.push(s.player.wife !== friend.id && G.Osa.state().done === 'join' && s.mates.some(m => m.id === friend.id));
      const keeper = G.Scenes.city.B.zoo.resident(c);
      await G.Residents.talk(c, keeper);
      result.push(s.player.residentTalks[keeper.rigId]?.talks === 1 && !keeper.courtshipSex);
      return result;
    });
    assert(clergy.every(Boolean), JSON.stringify(clergy));
    assert.deepEqual(errors, []);
    console.log('통과: 건물 주민, 30회 친분·단서·시장 소식, 무료·유료 치료, 100회 고백·저장·데이트, 종교인 청혼·혼례 제한, 전도사 제독 청혼, 페이지·콘솔 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
