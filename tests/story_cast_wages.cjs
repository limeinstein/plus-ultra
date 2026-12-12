/* 자유 항해의 이야기 인물 월급, 베테랑 고용, 바닷길 노래의 무급 합류를 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title');
    const result = await page.evaluate(async () => {
      const check = (value, label) => { if (!value) throw new Error(label); };
      const s = G.Game.state = G.State.newGame({
        name: '월급 검사', nation: 'PT', job: 'explorer', age: 22, birth: { m: 3, d: 9 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal'
      });
      s.settings.res = 0.35;
      s.player.gold = 50000;
      s.date = { y: 1500, m: 5, d: 1 };
      await G.Game.ensureGeo();
      const cast = G.MATES.filter(G.Story.isFreeCast);
      for (const m of cast) {
        const base = G.R.mateBaseWage(m.id);
        const previous = m.wage || G.taleWage(m, true);
        const skills = Object.values(m.sk).filter(lv => lv > 0).length;
        check(base > 0 && base === (skills >= 5 ? Math.round(previous * 1.5) : previous), m.name + ' 자유 항해 기본 월급');
      }
      const candidate = { id: 'wage_test', sk: { nav: 3, ops: 3, gun: 2, survey: 2, cook: 0 }, wage: 80 };
      check(G.R.mateBaseWage(candidate) === 80, '미숙한 특기를 빼면 네 가지인 후보의 월급');
      candidate.sk.cook = 1;
      check(G.R.mateBaseWage(candidate) === 120, '명부에 등록하기 전 다섯 특기를 갖춘 후보의 월급');
      check(G.R.mateBaseWage('monteiro') === 83 && G.R.mateBaseWage('duarte') === 120, '일반 술집의 베테랑과 네 특기 항해사');
      const hook = G.MATE.sy_hook;
      s.song = {};
      check(G.R.mateWage(hook.id) === 0, '바닷길 노래에서 후크는 무급');
      delete s.song;
      const base = G.R.mateBaseWage(hook.id), wage = G.R.mateWage(hook.id);
      check(base === 225, '후크의 자유 항해 기본 월급');
      const amount = G.U.num(wage) + '닢';
      const tavern = G.Scenes.city.B.tavern, city = G.MateMove.where(hook.id);
      const list = tavern.hire(city);
      const row = [...document.querySelectorAll('.hire-row')].find(el => el.querySelector('.nm').textContent === hook.name);
      check(row && row.querySelector('.rt').textContent === amount, '술집 명부에 후크 월급 표시');
      row.click();
      check(document.querySelector('.hire-card .mc-id').textContent.includes('월급 금화 ' + amount), '인물 카드에 같은 월급 표시');
      row.closest('.win').querySelector('.x').click();
      await list;
      G.UI.say = async () => {};
      const hiring = tavern.hireMate(city, hook);
      const confirmation = [...document.querySelectorAll('.win')].find(el => el.querySelector('.content').textContent.includes('월급 금화 ' + amount));
      check(confirmation, '고용 확인서에 같은 월급 표시');
      confirmation.querySelector('.foot .navy').click();
      check(await hiring, '후크 고용');

      const restored = G.Game.state = G.State.deserialize(G.State.serialize());
      const hired = restored.mates.find(m => m.id === hook.id);
      check(hired && G.R.mateWage(hook.id) === wage && G.Squads.wageOf([hired], 0) === wage, '일지 복원 뒤 본대와 별동 함대의 월급');
      restored.mateDismiss = { [hook.id]: { count: 1, wage: 260 } };
      check(G.R.mateBaseWage(hook.id) === 260, '재고용 월급에 베테랑 인상을 두 번 적용하지 않는다');
      delete restored.mateDismiss;
      hired.devoted = true;
      check(G.R.mateBaseWage(hook.id) === G.BALANCE.mateDismiss.devotionWage, '충성 서약 월급');
      delete hired.devoted;
      restored.mates = [hired];
      const gold = restored.player.gold, crewWage = G.World.crewWage();
      G.World.newMonth();
      check(gold - restored.player.gold === wage + crewWage, '소지금에서 후크와 선원 한 달 급료 지급');
      const guide = G.MATE.ds_tenzing, guidePay = G.R.mateWage(guide.id);
      restored.disc.ds_557 = restored.disc.yak = { found: true, me: true };
      let offer = '';
      G.UI.confirm = async text => { offer = text; return true; };
      check(await G.DiscoveryGuides.offer(guide, { lon: 85, lat: 26, id: 0 }), '텐징 영입');
      check(guidePay > guide.wage && offer.includes('월급 금화 ' + guidePay + '닢') && G.R.mateWage(guide.id) === guidePay, '사건 영입에서도 베테랑 월급이 일치');
      restored.date = { y: 1602, m: 3, d: 31 };
      check(!G.Story.freeRecruit(G.MATE.gs_yusuf), '이야기 합류일 전');
      restored.date = { y: 1602, m: 4, d: 1 };
      check(G.Story.freeRecruit(G.MATE.gs_yusuf), '이야기 합류일 당일');
      const witches = G.MATES.filter(m => m.witch).slice(0, 16);
      restored.mates = witches.map(m => ({ id: m.id, role: 'none' }));
      check(witches.every(m => G.R.mateWage(m.id) === 0), '마녀 16명의 품삯 면제');
      restored.mates.pop();
      check(G.R.mateBaseWage(witches[0].id) === G.veteranWage(witches[0], witches[0].wage) && G.R.mateWage(witches[0].id) > 0, '마녀 15명일 때 품삯 복원');
      return { cast: cast.length, formerlyUnpaid: cast.filter(m => !m.wage).length, base, wage, crewWage };
    });
    const catalog = pathToFileURL(path.resolve(__dirname, '../catalog.html'));
    await page.goto(catalog.href + '?all=1#people', { waitUntil: 'domcontentloaded' });
    await page.locator('#q').fill('후크');
    await page.locator('.card').getByText('후크', { exact: true }).first().click();
    assert.equal(await page.locator('#dBody .facts').getByText('월급', { exact: true }).locator('+ dd').innerText(), '자유 항해 225닢 · 이야기 0닢');
    assert.deepEqual(errors, []);
    console.log(result);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
