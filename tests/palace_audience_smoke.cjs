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
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => { localStorage.setItem('pu.lang', 'ko'); });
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
    await page.evaluate(() => {
      const city = G.Scenes.city;
      const door = city.buildings(city.city()).find(b => b.kind === 'palace');
      void city.visit(door.kind, door.arg);
    });
    await page.waitForFunction(() => document.body.innerText.includes('필요 명성 30,000'), null, { timeout: 30000 });
    const dialogue = await page.locator('.dlg-stage, .dlg').allTextContents();
    assert.match(dialogue.join(' '), /시종장/);
    assert.doesNotMatch(dialogue.join(' '), /에드워드 4세/);
    for (let n = 0; n < 8 && await page.evaluate(() => G.UI.busy()); n++) {
      await page.keyboard.press('Enter');
      await page.waitForTimeout(180);
    }
    await idle();
    await page.waitForSelector('.town-menu');
    const result = await page.evaluate(async () => {
      const check = (ok, why) => { if (!ok) throw new Error(why); };
      const C = G.Scenes.city, SP = G.Sponsor, king = G.SPONSOR.en_king, london = C.city();
      const s = G.Game.state, need = SP.fameNeed(king);
      check(!C.current() && !SP.rel(king.id).met && !s.player.fame, '명성 0이면 접견 기록 없이 거리로 돌아간다');
      check(need === 30000 && G.Court.fameNeed(0) === 35000, '일반 알현과 왕명 기준');
      const heard = [];
      G.UI.say = async (text, who) => { heard.push(who?.name); };
      C.say = async who => { heard.push(who.name); };
      G.UI.ask = async () => { throw Error('군주에게 뇌물이나 일거리를 제안했다'); };
      s.player.fame = need - 1;
      check(!await C.B.palace.enter(london) && !SP.rel(king.id).met, '29,999에서 거절');
      s.player.fame = need;
      check(await C.B.palace.enter(london, king.id) && SP.rel(king.id).met === 1, '30,000에서 첫 알현');
      check(heard.filter(name => name === SP.holderName(king)).length === 1, '군주가 한 번만 인사한다');
      for (const id of ['in_zamorin', 'eg_sultan', 'it_pope', 'ot_sultan', 'kr_king']) {
        const sp = G.SPONSOR[id];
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
      s.colony = { call: { sp: king.id } };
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
