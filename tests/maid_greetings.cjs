/* 이스탄불의 레일라와 나눈 대화와 선물을 기억하는지 파일판에서 점검한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.stack));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title');
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      await G.Arslan.start();
      const s = G.Game.state;
      s.settings.res = 0.35;
      s.settings.autosave = false;
      G.Game.go('city', { cityId: G.ARSLAN.home, load: true });
    });
    const cases = await page.evaluate(async () => {
      const { Game, UI, State, MAID_GREETINGS: lines } = G;
      const T = G.Scenes.city.B.tavern, c = G.CITY_DATA[112], m = T.maidOf(c);
      const check = (ok, msg) => { if (!ok) throw new Error(msg); };
      check(m.id === 'm_ist', '이스탄불의 여급');
      const saved = { say: UI.say, ask: UI.ask, choose: UI.choose };
      let s = Game.state;
      const code = State.serialize(), before = s.player.gold;
      const seen = new Set();
      async function greet(group, picks = [], maid = m) {
        const words = [];
        UI.say = async t => words.push(t);
        UI.ask = async () => picks.shift() || null;
        UI.choose = async () => 0;
        const city = G.CITY_DATA[maid.city];
        await T.maid(city, maid);
        const call = G.Court.address(city) || (G.R.heroFemale() ? '제독님' : '나으리');
        check(lines[group].some(t => t.replace('{호칭}', call) === words[0]), group + ' 인사 오류 ' + words[0]);
        check(!words[0].includes('처음 뵙') && !words[0].includes('{'), '초면 반복 또는 호칭 오류');
        seen.add(group);
        return words[0];
      }
      function reload() { s = Game.state = State.deserialize(State.serialize()); }
      try {
        delete s.maids[m.id];
        await greet('first', ['talk']);
        check(s.maids[m.id].aff === 0 && s.maids[m.id].met === 1, '대화만 해도 첫 만남을 기록');
        reload();
        await greet('againHere');
        s.portVisit = G.R.stayNo() + 1;
        await greet('again');
        s.portVisit++;
        await greet('regular');
        await greet('first', [], G.MAID.m_ale);
        s.maids[m.id] = { aff: 0, met: 1 };
        s.player.items = [{ id: 'rose' }];
        await greet('again', ['gift']);
        const aff = s.maids[m.id].aff;
        check(aff > 0 && aff < 20 && !s.player.items.length, '호감이 낮을 때 실제 선물');
        reload();
        await greet('gift');
        await greet('againHere');
        check(s.maids[m.id].aff === aff && !s.maids[m.id].giftThanks, '감사는 한 번만, 호감 변화 없음');
        for (const [record, group] of [
          [{ aff: 3 }, 'again'], [{ aff: null, met: 1 }, 'again'], [{ aff: 0, lastPv: 0 }, 'again'],
          [{ met: 4, aff: 0 }, 'regular'], [{ aff: 20 }, 'fond'], [{ aff: 49 }, 'fond'],
          [{ aff: 50 }, 'dear'], [{ aff: 79 }, 'dear'], [{ aff: 80 }, 'close']
        ]) {
          s.maids[m.id] = record;
          await greet(group);
          check(Number.isFinite(record.met), '옛 일지 횟수 복구');
        }
        await greet('closeHere');
        s.player.items = [{ id: 'rose' }];
        await greet('closeHere', ['gift']);
        await greet('closeGift');
        s.maids[m.id].aff = 20;
        await greet('fondHere');
        let last;
        for (let i = 0; i < 12; i++) {
          s.portVisit++;
          const text = await greet('fond');
          check(last !== text, '같은 인사를 두 번 연달아 하지 않음');
          last = text;
        }
        check(before === s.player.gold, '인사와 농담은 금화에 영향을 주지 않음');
        s.player.g = 'f';
        delete s.maids[m.id];
        await greet('welcome');
        s.portVisit++;
        await greet('friend');
        s.maids[m.id].aff = 95;
        await greet('confidante');
        s.player.g = 'm';
        s.player.wife = m.id;
        const wife = [];
        UI.say = async t => wife.push(t);
        await T.maid(c, m);
        check(wife.length === 1 && wife[0].includes('당신'), '배우자 인사 보존');
        check(seen.size === Object.keys(lines).length, '인사 종류 누락');
        return Array.from(seen);
      } finally {
        Object.assign(UI, saved);
        Game.state = State.deserialize(code);
      }
    });
    // 실제 대화창에서 인사를 읽고, 돌아갔다가 같은 여급을 다시 찾아간다.
    async function openGreeting() {
      await page.evaluate(() => {
        const T = G.Scenes.city.B.tavern, c = G.CITY_DATA[112];
        window.maidTest = T.maid(c, T.maidOf(c));
      });
      await page.locator('.dlg .body').first().waitFor({ timeout: 15000 });
      await page.waitForFunction(() => document.querySelector('.dlg .body')?.innerText.trim().length > 8);
      const words = await page.locator('.dlg .body').first().innerText();
      assert.equal(await page.locator('.dlg-actor.tall').count(), 2);
      for (let i = 0; i < 12 && !await page.locator('.askrow button').count(); i++) {
        await page.waitForTimeout(250);
        await page.keyboard.press('Enter');
      }
      await page.locator('.askrow button').filter({ hasText: '돌아간다' }).click({ timeout: 7000 });
      await page.evaluate(() => window.maidTest);
      return words;
    }
    const first = await openGreeting(), next = await openGreeting();
    assert.notEqual(first, next);
    assert.doesNotMatch(next, /처음 뵙/);
    assert.deepEqual(errors, []);
    console.log('통과 — 인사 ' + cases.length + '종, 대화와 선물·옛 일지·입항·호감·배우자·실제 대화창, 오류 0건');
    console.log(first, next);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
