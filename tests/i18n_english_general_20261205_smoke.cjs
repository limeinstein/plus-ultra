
/* 도시 후견인·네덜란드 시의회와 일반 항해의 영어 화면을 파일판에서 확인한다. */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'en');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    const root = path.resolve(__dirname, '..');
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => G.Game?.sceneName === 'title' && !G.Scenes.title.bootPending, null, { polling: 100, timeout: 120000 });

    const data = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.State.newGame({
        name: 'Lucas', nation: 'NL', age: 22, birth: { m: 4, d: 12 }, job: 'explorer',
        st: { str: 55, int: 60, mar: 55, cha: 55 }, sk: {}, lg: G.LANGS.map(() => 3),
        diff: 'normal', byNation: true
      });
      G.Game.state = s;
      s.settings.res = .35;
      s.settings.autosave = false;
      s.player.gold = 120000;
      s.date = { y: 1640, m: 1, d: 1 };
      const home = G.CITY_DATA[G.SPONSOR.local_amsterdam_council.city];
      G.Game.go('city', { cityId: home.id, load: true });
      const missing = [];
      const Korean = /[가-힣⟦⟧]|\$\d/;
      const check = (source, translated) => {
        if (!translated || Korean.test(translated)) missing.push(source);
      };
      const patrons = G.SPONSORS.filter(sp => sp.cityPatron);
      const labels = new Set();
      for (const sp of patrons) {
        labels.add(sp.title);
        labels.add(sp.place);
        for (const [start, , holder] of sp.holders) {
          const date = s.date;
          s.date = { y: start, m: 1, d: 1 };
          if (G.Sponsor.holderName(sp) !== holder) missing.push(sp.id + ' ' + start);
          s.date = date;
          labels.add(holder);
        }
      }
      for (const label of labels) check(label, G.N(label));

      const city = G.Scenes.city;
      const wage = city.B.harbor.menu(home).find(item => item?.label === '급료 계획');
      check(wage.sub, G.I18N.tx(wage.sub));
      const trade = G.TradeKing;
      for (const port of [home, G.CITY_DATA[119], G.CITY_DATA[177], { ...home, outpost: true }]) {
        for (const profit of [undefined, 0, G.BALANCE.tradeDeals.min]) {
          const note = trade.saleNote(port, profit);
          check(note, G.I18N.tx(note));
        }
      }
      for (const id of ['lelu', 'akrotiri', 'timaeus', 'gadir', 'azoresridge', 'mu']) {
        const disc = G.DISC[id], hint = G.Disc.hintText(disc);
        check(hint, G.I18N.tx(hint));
      }
      const sample = [
        '시의회에서 맡길 일이 있습니다. 시 참사회 접견실로 와 주십시오.',
        '시의회에 후추 10통 납품 (10/20).',
        '시의회에서 그대의 공을 인정했소. 오늘부로 그대를 함대 총제독으로 임명하오. 이 임명장을 받으시오.'
      ];
      for (const row of sample) check(row, G.I18N.tx(row));
      return { patrons: patrons.length, cities: new Set(patrons.map(sp => sp.city)).size, labels: labels.size, missing };
    });

    const screens = {};
    const advanceMs = await page.evaluate(() => G.FX.dialogPanel?.advanceMs || 220);
    async function capture(key, locator) {
      await locator.waitFor();
      screens[key] = await locator.innerText();
    }
    async function dismiss() {
      for (let i = 0; i < 5 && await page.evaluate(() => G.UI.busy()); i++) {
        await page.waitForTimeout(250);
        await page.keyboard.press('Escape');
      }
      await page.waitForFunction(() => !G.UI.busy());
    }
    await dismiss();
    await page.evaluate(() => {
      const sp = G.SPONSOR.local_amsterdam_merchants;
      G.Game.state.player.fame = G.Court.fameNeed(0) - 1;
      G.Scenes.city.B.mansion.enter(G.CITY_DATA[sp.city], sp.id);
    });
    const patron = page.locator('.dialog-name-text:visible').filter({ hasText: "Director of the East India Company's Amsterdam Chamber" });
    for (let i = 0; i < 4 && !await patron.count(); i++) {
      await page.locator('.dialog-speech').last().waitFor();
      await page.waitForTimeout(advanceMs + 20);
      await page.keyboard.press('Enter');
    }
    await capture('patron name', patron);
    await capture('patron greeting', page.locator('.dialog-speech').last());
    await dismiss();

    await page.evaluate(() => { G.Scenes.city.B.harbor.wagePlan(); });
    await capture('wages', page.locator('.win').last());
    await dismiss();

    await page.evaluate(() => {
      const s = G.Game.state;
      s.fleet.cargo.pepper = { q: 20, cost: 10 };
      G.Scenes.city.B.trade.batch(G.CITY_DATA[s.loc.city], 'sell', ['pepper']);
    });
    const batchSale = page.locator('.win').filter({ has: page.locator('.tbl.batch') });
    await capture('sale', batchSale);
    await dismiss();
    await page.evaluate(() => {
      const s = G.Game.state;
      s.fleet.cargo.pepper = { q: 20, cost: 100000 };
      G.Scenes.city.B.trade.batch(G.CITY_DATA[s.loc.city], 'sell', ['pepper']);
    });
    await capture('sale at a loss', batchSale);
    await dismiss();

    await page.evaluate(() => {
      const s = G.Game.state, sp = G.SPONSOR.local_amsterdam_council;
      s.player.fame = G.Court.fameNeed(0);
      G.Court.audience(sp);
    });
    await capture('council speech', page.locator('.dialog-speech').last());
    for (let i = 0; i < 5 && await page.locator('.dialog-speech').count(); i++) {
      await page.waitForTimeout(advanceMs + 20);
      await page.keyboard.press('Enter');
    }
    await capture('council offers', page.locator('.win').last());
    await page.locator('.choices .choice').filter({ hasText: /Deliver .+ to the Council/ }).click();
    await capture('council acceptance', page.locator('.win').last());
    await page.getByRole('button', { name: 'Take it', exact: true }).click();
    await page.locator('.dialog-speech').waitFor();
    await dismiss();

    const commissioned = await page.evaluate(() => {
      const task = G.Court.task();
      if (task?.kind !== 'supply') return false;
      G.Game.state.fleet.cargo[task.good] = { q: task.qty, cost: 10 };
      G.Court.report(G.SPONSOR.local_amsterdam_council);
      return true;
    });
    assert(commissioned);
    await capture('council delivery', page.locator('.win').last());
    await page.locator('.win').last().locator('button.navy').click();
    for (const key of ['council report', 'council promotion']) {
      const speech = page.locator('.dialog-speech').last();
      await capture(key, speech);
      await page.waitForTimeout(advanceMs + 20);
      await page.keyboard.press('Enter');
    }
    await capture('council investiture', page.locator('.win').last());
    await dismiss();

    const panels = await page.evaluate(() => {
      const s = G.Game.state, lair = G.Lair.list()[0], state = G.Lair.st();
      state.rev[lair.zone] = s.day;
      state.beat[lair.zone] = 1;
      state.cd[lair.zone] = s.day + 2;
      const el = document.createElement('div');
      const translate = html => { el.innerHTML = html; G.I18N.sweep(el); return el.textContent; };
      return {
        council: translate(G.Court.titlesHtml() + G.Court.taskHtml()),
        lairs: translate(G.Lair.html())
      };
    });

    await page.evaluate(() => {
      G.Game.state.date = G.EraEnd.date();
      G.EraEnd.play(G.EraEnd.mount());
    });
    await page.locator('.ee-skip').click();
    const dawn = page.locator('.ee-next');
    await dawn.waitFor();
    await capture('era', page.locator('.era-end'));
    await dawn.click();

    console.log(JSON.stringify({ ...data, screens: Object.keys(screens), panels: Object.keys(panels) }));
    assert.deepEqual(errors, []);
    assert.deepEqual(
      { patrons: data.patrons, cities: data.cities, labels: data.labels },
      { patrons: 42, cities: 14, labels: 211 }
    );
    const leftover = /[가-힣⟦⟧]|\$\d/;
    const missing = [...data.missing];
    for (const [key, value] of Object.entries({ ...screens, ...panels })) {
      for (const line of value.split('\n')) if (leftover.test(line)) missing.push(key + ' — ' + line);
    }
    assert.deepEqual(missing, []);
    assert.match(screens.wages, /gold per month/);
    assert.match(screens.sale, /King of Trade trade region/);
    assert.match(screens['sale at a loss'], /Profit on this sale [-−][\d,]+ gold/);
    assert.match(screens['council speech'], /Naval Lieutenant \(Luitenant\)/);
    assert.match(screens['council offers'], /Council Commission/);
    assert.match(screens['patron name'], /Director of the East India Company's Amsterdam Chamber/);
    assert.match(screens['council promotion'], /appointed Naval Lieutenant/);
    assert.match(screens['council investiture'], /Naval Lieutenant/);
    assert.match(panels.council, /Dutch Naval Lieutenant/);
    assert.match(panels.lairs, /Next fleet in 2 days/);
    assert.match(screens.era, /The first light of a new century was breaking/);
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

