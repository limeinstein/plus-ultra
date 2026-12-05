/* 남녀가 함께 입단을 청하는 사건에서 아르슬란의 거절과 일반 영입을 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');

const english = process.env.LOGH_EVENT_EN === '1';

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE,
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(english => {
      localStorage.setItem('pu.lang', english ? 'en' : 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    }, english);
    await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => G.Game?.sceneName === 'title', null, { polling: 100, timeout: 120000 });
    const result = await page.evaluate(async english => {
      await G.Game.ensureGeo();
      let picks = [];
      const notices = [];
      const heard = [];
      const cases = [], missing = new Set();
      let checked = 0;
      function checkText(text) {
        if (!english || typeof text !== 'string') return;
        for (const part of text.split('\f')) {
          if (!/[가-힣]/.test(part)) continue;
          checked++;
          if (/[가-힣⟦⟧]/.test(G.I18N.tx(part))) missing.add(part);
        }
      }
      function checkName(who) {
        if (who?.name) checkText(who.name);
      }
      const requireCheck = (ok, label) => { if (!ok) throw Error(label); };
      G.UI.say = async (words, who) => { heard.push(words); checkText(words); checkName(who); };
      G.UI.alert = async words => { checkText(words); };
      G.UI.toast = words => { notices.push(words); checkText(words); };
      G.UI.fade = async fn => { if (fn) await fn(); };
      G.UI.ask = async (title, options, who) => {
        checkText(title); checkName(who);
        options.forEach(o => checkText(o.label));
        const value = picks.shift();
        requireCheck(options.some(o => o.value === value), title + ' · 대답 ' + value);
        return value;
      };
      G.Scenes.city.news = async () => {};
      G.Scenes.land.landBattle = async () => 'win';
      G.FamEv.showPic = options => { checkText(options.title); return { stop: async () => {} }; };
      G.U.chance = () => true;
      function go(s, city) {
        const c = G.CITY_DATA[city];
        s.loc = { mode: 'city', city, lon: c.lon, lat: c.lat };
      }
      function fresh(arslan, city, y = 1575, m = 3, d = 1) {
        const s = G.State.newGame({ name: english ? 'Casey' : '시험', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 },
          st: { str: 60, int: 60, mar: 60, cha: 90 }, sk: { med: 3 }, lg: G.LANGS.map(() => 3), diff: 'normal' });
        G.Game.state = s;
        s.date = { y, m, d };
        s.player.born.y = y - 30;
        s.player.gold = 30000;
        s.settings.res = .35;
        s.mates = [];
        if (arslan) s.arslan = { v: 2, act: 3, beats: {}, flags: {}, prologue: 1 };
        go(s, city);
        const log = G.State.log;
        if (english && !log._englishEvents) {
          G.State.log = (text, ...args) => { checkText(text); return log(text, ...args); };
          G.State.log._englishEvents = true;
        }
        notices.length = 0;
        heard.length = 0;
        return s;
      }
      function pair(s, man, woman, arslan) {
        const has = id => s.mates.some(x => x.id === id);
        requireCheck(has(woman) && has(man) !== arslan, man + ' · ' + woman + ' 명단');
        if (arslan) requireCheck(notices.some(msg => msg.includes(G.MATE[man].name + '의 입단을 거절했다')), man + ' 거절 알림');
        cases.push(man + (arslan ? ' 거절' : ' 승선'));
      }
      for (const arslan of [false, true]) {
        if (english) {
          const s = fresh(arslan, 19);
          picks = ['lead'];
          await G.Romeo._t.part2();
          pair(s, 'romeo', 'juliet', arslan);
        }
        const g = G.BALANCE.gyeonwoo;
        let s = fresh(arslan, g.hansan);
        s.gw = { stage: 3, since: s.day, aboard: ['gyeonwoo', 'jiknyeo'] };
        picks = ['yes'];
        await G.Gyeonwoo.arrival(G.CITY_DATA[g.hansan]);
        pair(s, 'gyeonwoo', 'jiknyeo', arslan);
        requireCheck(s.gw.end === (arslan ? 'jiknyeo' : 'crew') && !!G.Gyeonwoo.pairOf('jiknyeo') !== arslan && !s.gw.aboard.length, '견우·직녀 혼례와 짝');

        s = fresh(arslan, 141);
        picks = ['help'];
        await G.Beauty.meet('장미');
        pair(s, 'landon', 'amy', arslan);
        requireCheck(G.R.hasItem('beast_mask'), '가면 기념품');

        s = fresh(arslan, G.BALANCE.folk.robin.city || 40);
        picks = ['join'];
        await G.Folktales.robinAgain();
        pair(s, 'bat_hood', 'cathy', arslan);

        const e = G.BALANCE.nights.ebony;
        s = fresh(arslan, e.shiraz);
        s.legend = { sche: { done: 1 } };
        const fixer = G.MATES.find(x => x.g === 'f' && (x.sk.ops || 0) >= 2 && (x.sk.sci || 0) >= 2);
        requireCheck(fixer, '흑단 말을 고칠 동료');
        s.mates.push({ id: fixer.id, role: 'none', loyal: 80 });
        picks = ['fix'];
        await G.Nights.ebShiraz();
        go(s, e.isfahan);
        requireCheck(G.Nights.cityStep() === 'ebIsfahan', '이스파한에서 왕자와 합류');
        picks = ['doctor'];
        await G.Nights.check();
        pair(s, 'qamar', 'nadira', arslan);
        requireCheck(s.nights.ebony.step === 2 && G.R.hasItem('an_sanaa_pearls'), '흑단 말 사건 완료');

        s = fresh(arslan, 38, 1613, 6, 29);
        s.globe = { tale: 'monster', anne: 1, told: {} };
        picks = ['order', 'trap', 'take', 'yes'];
        await G.Globe._t.fire();
        pair(s, 'shakespeare', 'anne_hathaway', arslan);
        requireCheck(s.globe.joined === (arslan ? 'anne' : 'yes') && G.R.hasItem('globe_papers'), '글로브 원고와 합류');

        s = fresh(arslan, 190, 1592, 4, 1);
        s.brothers = { swap: 'help', faces: 1, potion: 'break', heart: 'i', told: {} };
        picks = ['yes'];
        await G.Brothers._t.leave();
        pair(s, 'br_imhae', 'br_seolhwa', arslan);
        requireCheck(s.brothers.leave === (arslan ? 'no' : 'yes'), '임해의 궁 잔류');

        s = fresh(arslan, 190, 1608, 5, 1);
        s.brothers = { swap: 'help', faces: 1, leave: 'no', potion: 'break', heart: 'i', told: {} };
        picks = ['escape', 'bribe'];
        await G.Brothers._t.kyodong();
        pair(s, 'br_imhae', 'br_seolhwa', arslan);
        requireCheck(s.brothers.imhae === 'fled' && s.brothers.seolhwa === (arslan ? 'ship' : 'imhae'), '교동도 구출과 합류');
      }
      const s = fresh(true, 190, 1600);
      s.gw = { end: 'crew' };
      s.globe = { joined: 'yes' };
      s.brothers = { leave: 'yes', seolhwa: 'imhae' };
      const ids = ['little_prince', 'romeo', 'gyeonwoo', 'landon', 'bat_hood', 'qamar', 'shakespeare', 'br_imhae',
        'jiknyeo', 'amy', 'cathy', 'nadira', 'anne_hathaway', 'br_seolhwa'];
      s.mates = ids.map(id => ({ id, role: 'none', loyal: 80 }));
      const restored = G.State.deserialize(G.State.serialize());
      requireCheck(restored.mates.map(m => m.id).join() === 'little_prince,jiknyeo,amy,cathy,nadira,anne_hathaway,br_seolhwa' &&
        restored.gw.end === 'jiknyeo' && restored.globe.joined === 'anne' &&
        restored.brothers.leave === 'no' && restored.brothers.seolhwa === 'ship', '옛 일지: 실제 영입과 나머지 동료 보존');
      return { cases, checked, missing: [...missing] };
    }, english);
    assert.deepEqual(errors, []);
    assert.deepEqual(result.missing, []);
    console.log(result.cases.join(' · ') + (english ? ' · 영어 문구 ' + result.checked : ''));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
