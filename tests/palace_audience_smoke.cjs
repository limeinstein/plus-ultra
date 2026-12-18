/* 왕궁의 명성 기준과 부름·계약 예외를 파일판에서 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE,
    args: ['--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: process.env.SHOT_DIR ? 1.5 : 1 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(capture => {
      localStorage.setItem('pu.lang', 'ko');
      if (capture) localStorage.setItem('pu.uiSize', 'normal');
    }, !!process.env.SHOT_DIR);
    await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { timeout: 90000 });
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.Game.state = G.State.newGame({ name: '토머스 하트웰', nation: 'EN', job: 'explorer', age: 23,
        birth: { m: 2, d: 3 }, st: { str: 55, int: 55, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      s.date = { y: 1480, m: 5, d: 4 };
      s.flags.prologue = true;
      s.settings.res = 0.35;
      s.settings.autosave = false;
      s.player.fame = 0;
      G.Game.go('city', { cityId: G.SPONSOR.en_king.city, load: true });
    });
    const idle = () => page.waitForFunction(() => !G.UI.busy() && !G.Scenes.city.isBusy(), null, { timeout: 60000 });
    await page.waitForSelector('.town-menu', { timeout: 60000 });
    await idle();
    for (const [fame, speaker, room] of [[8927, '위병', 'gate'], [20000, '잉글랜드 국왕의 시종장', 'palace']]) {
      await page.evaluate(fame => {
        G.Game.state.player.fame = fame;
        const city = G.Scenes.city;
        const door = city.buildings(city.city()).find(b => b.kind === 'palace');
        void city.visit(door.kind, door.arg);
      }, fame);
      await page.waitForFunction(() => document.body.innerText.includes('필요 명성 30,000'), null, { timeout: 30000 });
      assert.equal(await page.locator('.actor-name.speaking').innerText(), speaker);
      assert.equal(await page.evaluate(() => G.Scenes.city.current().room[0]), room);
      assert.doesNotMatch(await page.locator('.dlg-stage').innerText(), /에드워드 4세/);
      if (process.env.SHOT_DIR) {
        await page.waitForFunction(() => !document.querySelector('.toast') && document.querySelectorAll('.dlg-actor.tall img.rig-fallback').length === 2);
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all([...document.querySelectorAll('.actor-art img')].map(im => im.decode()));
          await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
        });
        await page.waitForFunction(() => !G.Img.busy());
        const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
        assert.deepEqual(missing, []);
        await page.screenshot({ path: path.join(process.env.SHOT_DIR, 'london-' + fame + '.png') });
      }
      for (let n = 0; n < 8 && await page.evaluate(() => G.UI.busy()); n++) {
        await page.keyboard.press('Enter');
        await page.waitForTimeout(180);
      }
      await idle();
      await page.waitForSelector('.town-menu');
      assert.equal(await page.evaluate(() => !G.Scenes.city.current() && !G.Sponsor.rel('en_king').met), true);
    }
    const result = await page.evaluate(async () => {
      const check = (ok, why) => { if (!ok) throw new Error(why); };
      const C = G.Scenes.city, SP = G.Sponsor, king = G.SPONSOR.en_king, london = C.city();
      const s = G.Game.state, need = SP.fameNeed(king);
      check(need === 30000 && G.Court.fameNeed(0) === 35000, '일반 알현과 왕명 기준');
      const istanbul = G.CITY_DATA[G.SPONSOR.ot_sultan.city];
      const background = kind => G.Img.pick(C.interiorKeys(kind, istanbul, 'ot_sultan', 'topkapi'));
      check(background('gate') === G.Img.pick(G.Img.chain.interior('gate', istanbul)), '토프카프 궁전도 위병 뒤에는 성문');
      check(background('palace') === 'interiors/landmarks/topkapi', '궁전 안에서는 전용 그림 유지');
      const heard = [];
      let face;
      G.UI.say = async (text, who) => {
        heard.push(who?.name);
        face = who?.portrait && G.Img.pick(G.Art.portraitKeys(who.portrait));
      };
      C.say = async who => { heard.push(who.name); };
      G.UI.ask = async () => { throw Error('군주에게 뇌물이나 일거리를 제안했다'); };
      for (const fame of [0, 10000, 10001, 19999, 20000, need - 1]) {
        s.player.fame = fame;
        const guard = fame < 20000;
        const before = heard.length;
        check(!await C.B.palace.enter(london) && !SP.rel(king.id).met, fame + '에서 거절');
        check(heard.length === before + 1 && heard[before] === (guard ? '위병' : SP.stewardName(king)), fame + '에서 응대한 사람');
        check(face === G.Img.pick(G.Img.chain.npc(guard ? 'guard' : 'butler', london)), fame + '에서 응대한 사람의 초상');
      }
      s.player.fame = need;
      check(await C.B.palace.enter(london, king.id) && SP.rel(king.id).met === 1, '30,000에서 첫 알현');
      check(heard.filter(name => name === SP.holderName(king)).length === 1, '군주가 한 번만 인사한다');
      for (const id of ['in_zamorin', 'eg_sultan', 'it_pope', 'ot_sultan', 'kr_king']) {
        const sp = G.SPONSOR[id];
        s.player.fame = 0;
        check(!await SP.audience(sp) && heard.at(-1) === '위병', id + ' 위병');
        check(face === G.Img.pick(G.Img.chain.npc('guard', G.CITY_DATA[sp.city])), id + ' 현지 위병 초상');
        s.player.fame = SP.fameNeed(sp) - 1;
        check(!await SP.audience(sp) && !SP.rel(id).met, id + ' 기준 미달');
        s.player.fame++;
        check(await SP.audience(sp), id + ' 기준 도달');
      }
      s.player.fame = 0;
      check(!await SP.audience(king) && SP.rel(king.id).met === 1, '다시 방문해도 명성 확인');
      s.contract = { sponsor: 'pt_king', disc: 'circum' };
      check(!await SP.audience(king), '다른 왕실의 계약');
      s.contract.sponsor = king.id;
      check(await SP.audience(king), '명성이 내려가도 기존 계약 보고');
      s.contract = null;
      const court = G.Court.state();
      court.task = { kind: 'letter', sp: 'pt_king', to: king.id, stage: 0 };
      check(await SP.audience(king) && await SP.audience(G.SPONSOR.pt_king), '왕명 전달과 보고');
      court.task.stage = 1;
      check(!await SP.audience(king), '전달 뒤 목적지의 예외 해제');
      court.task = null;
      s.princess = { sp: 'es_crown', stage: 3 };
      check(!await SP.audience(king) && await SP.audience(G.SPONSOR.es_crown), '구출한 왕녀의 궁정만 허용');
      s.princess.end = true;
      check(!await SP.audience(G.SPONSOR.es_crown), '왕녀 특명 종료 뒤 명성 확인');
      s.colony = { list: [], call: { sp: king.id } };
      check(await SP.audience(king), '새 도시 개척의 부름');
      s.colony.call = null;
      s.medici = { stage: 2 };
      check(await SP.audience(king), '메디치 은행의 빚');
      s.medici.end = true;
      check(!await SP.audience(king), '끝난 특명');
      return { city: london.name, need };
    });
    assert.deepEqual(errors, []);
    console.log('왕궁 알현 통과', result.city, result.need);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
