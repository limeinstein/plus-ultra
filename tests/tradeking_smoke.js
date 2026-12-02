/* 대단한 거래 · 교역왕: 교역권, 실매각 연결, 777,777닢 경계, 5곳 중 4곳, 옛 저장 */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
let playwright;
try { playwright = require('playwright'); } catch (e) { playwright = require('../tools/procedural_art/node_modules/playwright-core'); }
const { chromium } = playwright;
const ROOT = path.resolve(__dirname, '..');
const GAME = process.env.WEB_BASE ? new URL('index.html', process.env.WEB_BASE).href : pathToFileURL(path.join(ROOT, 'index.html')).href;
let fail = 0;
function ok(v, msg) { if (!v) fail++; console.log((v ? '  ✓ ' : '  ✗ ') + msg); }

(async function () {
  const angle = process.platform === 'win32' ? '--use-angle=swiftshader' : '--use-gl=swiftshader';
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--no-sandbox', '--allow-file-access-from-files', angle, '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  async function drain(max) {   // 장면·창을 넘기며 약속이 끝날 때까지
    for (let i = 0; i < (max || 60); i++) {
      if (await page.evaluate(() => window.__done)) break;
      const clicked = await page.evaluate(() => { const bs = [...document.querySelectorAll('.modal-back button.navy, .modal-back button.green')].filter(b => b.offsetParent); const b = bs[bs.length - 1]; if (b) { b.click(); return true; } return false; });
      if (!clicked) await page.keyboard.press('Enter');
      await page.waitForTimeout(250);
    }
    return page.evaluate(() => window.__res);
  }
  try {
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await page.goto(GAME, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 90000 });
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 1; });
      G.Game.state = G.State.newGame({ name: '주앙', nation: 'PT', job: 'merchant', age: 24, birth: { m: 3, d: 3 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: G.LANGS.map((_, i) => i === 1 ? 3 : 0), diff: 'normal' });
      const s = G.Game.state; s.player.gold = 1000; s.date = { y: 1500, m: 6, d: 1 };
      s.flags.prologue = true; s.settings.autosave = false; s.settings.res = 0.35;
      G.UI.fade = async fn => { await fn(); };
      G.Game.go('city', { cityId: 0 });
    });
    await page.waitForFunction(() => G.Game.sceneName === 'city', null, { timeout: 30000 });
    for (let i = 0; i < 20 && await page.evaluate(() => G.UI.busy()); i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(300); }

    // ① 대륙
    const cont = await page.evaluate(() => {
      const TK = G.TradeKing, by = n => G.CITY_DATA.find(c => c && c.name === n);
      const want = { 리스본: 'eu', 튀니스: 'af', 카이로: 'af', 세우타: 'af', 이스탄불: 'eu', 앙카라: 'eu', 모스크바: 'as', 카잔: 'as', 사마르칸트: 'as', 카라코룸: 'as', 한양: 'as', 광주: 'as', 나가사키: 'as', 호르무즈: 'oc', 고아: 'oc', 아바나: 'am', 시드니: 'oc', 암보이나: 'oc', '마오리 마을': 'oc' };
      const bad = Object.keys(want).filter(n => TK.continent(by(n)) !== want[n]);
      if (TK.continent({ region: 10, lon: -157, lat: 21 }) !== 'oc') bad.push('폴리네시아');
      if (TK.continent({ region: 10, lon: -109.4, lat: -27.1 }) !== 'oc') bad.push('라파누이');
      if (TK.continent({ region: 10, lon: -150, lat: 61 }) !== 'am') bad.push('북아메리카 북서부');
      return { bad, ach: G.ACHIEVEMENTS.filter(a => /^bigdeal_|^tradeking$/.test(a.id)).map(a => a.id) };
    });
    ok(!cont.bad.length, '유럽·북방 유라시아·인도·태평양·아메리카·아프리카 분류 ' + cont.bad.join(','));
    ok(cont.ach.join() === 'bigdeal_eu,bigdeal_as,bigdeal_oc,bigdeal_am,bigdeal_af,tradeking', '업적 6개 (교역권 다섯 + 교역왕)');

    // ② 매각 연결: 「모두 판다」 한 번 = TK.sold 한 번 (그 매각의 이익 전부)
    const wire = await page.evaluate(async () => {
      const s = G.Game.state, c = G.CITY_DATA[0], R = G.R, TK = G.TradeKing, calls = [];
      const orig = TK.sold; TK.sold = async (cc, p) => { calls.push({ c: cc.id, p }); };
      const imp = Object.keys(G.GOOD).filter(id => !R.sells(c, id) && !(G.Slave && G.Slave.is(id)) && R.sellPrice(c, id) > 50).slice(0, 2);
      s.portVisit = (s.portVisit || 0) + 1; s.day++;
      s.fleet.cargo = {}; imp.forEach(id => { s.fleet.cargo[id] = { q: 10, cost: 5, from: 7, d: s.day }; R.cargoLots(s.fleet.cargo[id]); });
      const p0 = s.stats.profit;
      window.__done = false;
      const pr = G.Scenes.city.B.trade.sell(c).then(() => { window.__done = true; });
      return { imp, p0, calls, restore: !!orig, pr: !!pr, fn: (window.__orig = orig, 1), cl: (window.__calls = calls, 1) };
    });
    // 「모두 판다」 → 확인 → 다 팔면 끝맺는 말
    await page.waitForSelector('.modal-back', { timeout: 10000 });
    await page.evaluate(() => { const b = [...document.querySelectorAll('.modal-back button')].find(x => /모두 판다/.test(x.textContent)); b.click(); });
    await page.waitForTimeout(400);
    await page.evaluate(() => { const b = [...document.querySelectorAll('.modal-back button')].find(x => /^(예|확인|판다|그렇게 한다)/.test(x.textContent.trim())) || document.querySelector('.modal-back button.green, .modal-back button.navy'); if (b) b.click(); });
    for (let i = 0; i < 20 && !(await page.evaluate(() => window.__done)); i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(300); }
    const w2 = await page.evaluate(() => { const s = G.Game.state; G.TradeKing.sold = window.__orig; return { calls: window.__calls, profit: s.stats.profit, left: Object.keys(s.fleet.cargo).length }; });
    ok(w2.left === 0 && w2.calls.length === 1 && w2.calls[0].c === 0 && w2.calls[0].p > 0 && w2.calls[0].p === w2.profit - wire.p0, '「모두 판다」 한 번 → TK.sold(리스본, 그 매각의 이익 ' + (w2.calls[0] || {}).p + ')');

    // ③ 기준 미만은 기록만 남기고, 기준에 닿은 바로 그 매각에서 업적을 준다.
    const r3 = await page.evaluate(async () => {
      const TK = G.TradeKing, AC = G.Achieve, c = G.CITY_DATA[0];
      await TK.sold(c, 500000);
      await TK.sold(c, 500000);
      const g = await TK.sold(c, 777776.75);
      AC.check();
      return { got: g.length, best: TK.best('eu'), done: AC.done('bigdeal_eu'), rows: AC.progress(AC.get('bigdeal_eu')).rows };
    });
    ok(r3.got === 0 && !r3.done && r3.best === 777776.75 && r3.rows[0].count === 777776 && r3.rows[0].n === 777777, '나눠 판 거래 합산 없음 · 777,776.75닢에서 미달성');
    await page.evaluate(() => { window.__done = false; window.__f0 = G.Fame.get('tr'); G.TradeKing.sold(G.CITY_DATA[0], 777777).then(g => { window.__res = g.map(a => a.id); window.__done = true; }); });
    await page.waitForSelector('.achv-ribbon');
    const ribbon = await page.locator('.achv-ribbon').innerText();
    const g3 = await drain();
    const a3 = await page.evaluate(() => ({ done: G.Achieve.done('bigdeal_eu'), fame: G.Fame.get('tr') - window.__f0, titles: G.Achieve.titles(), best: G.TradeKing.best('eu'), bd: G.Game.state.bigDeal.eu }));
    ok(g3 && g3.includes('bigdeal_eu') && a3.done && /유럽의 대단한 거래/.test(ribbon), '777,777닢 매각 → 유럽의 대단한 거래 장면');
    ok(a3.fame >= 600 && a3.titles.includes('유럽의 큰손') && a3.bd.c === 0 && a3.best === 777777, '정확한 금액 기록 및 업적 보상');

    const rules = await page.evaluate(() => {
      const { TradeKing: TK, Achieve: AC, State, Game } = G;
      const s = Game.state, min = 777777, city = { eu: 0, as: 190, oc: 150, am: 196, af: 85 };
      const combos = [];
      for (const year of [1500, 1700, 1790]) {
        s.date.y = year;
        for (const excluded of Object.keys(city)) {
          s.bigDeal = {}; s.achv = {};
          const keys = Object.keys(city).filter(k => k !== excluded);
          const record = k => { s.bigDeal[k] = { p: min, c: city[k], d: year * 10000 + 601 }; };
          keys.slice(0, 3).forEach(record);
          AC.check();
          const three = AC.progress(AC.get('tradeking'));
          record(keys[3]);
          const awards = AC.check();
          const four = AC.progress(AC.get('tradeking'));
          combos.push(!three.done && three.have === 3 && three.need === 4 && four.done && four.have === 4 && four.rows.length === 6 && AC.done('tradeking') && awards.some(a => a.id === 'tradeking') && !AC.check().some(a => a.id === 'tradeking'));
        }
      }
      const notebook = document.createElement('div');
      s.gold = { prologue: true, titles: [], beats: {}, flags: {} };
      G.GoldSea.page(notebook);
      const help = notebook.textContent;
      const achievementBook = document.createElement('div');
      AC.page(achievementBook);
      const kingRow = [...achievementBook.querySelectorAll('.achv-row')].find(el => el.querySelector('.nm').textContent.includes('교역왕'));
      const progress = kingRow && [...kingRow.querySelectorAll('.ach-i')].map(el => el.textContent);
      delete s.tradeDealRegions;
      s.bigDeal = { eu: { p: 790000, c: 60, d: 16810101 }, as: { p: 1250000, c: 150, d: 16820101 }, oc: { p: 1500000, c: 318, d: 16830101 }, af: { p: 777776, c: 85, d: 16830101 } };
      s.achv = { bigdeal_as: { d: 16820101 }, bigdeal_oc: { d: 16830101 }, tradeking: { d: 16850101 } };
      s.achvPend = ['bigdeal_as', 'bigdeal_oc'];
      Game.state = State.deserialize(State.serialize());
      const saved = Game.state;
      const signals = [saved.tradeDealRegions === 1, TK.best('as') === 790000, TK.best('oc') === 1500000,
        saved.achv.bigdeal_oc.d === 16820101, !saved.achv.bigdeal_as, saved.achv.tradeking.d === 16850101,
        saved.achvPend.join() === 'bigdeal_oc', TK.qualified('as'), !TK.qualified('af')];
      return { combos: combos.every(Boolean), help: /북방 유라시아.*인도·태평양.*777,777.*5개 교역권 중 4곳/s.test(help), migration: signals.every(Boolean), progress };
    });
    ok(rules.combos, '1500·1700·1790년에 가능한 다섯 조합 모두 3곳 미달성 · 4곳 달성');
    ok(rules.help, '황금의 바다 수첩에 새 금액·교역권·목표 수 표시');
    ok(rules.progress && rules.progress.length === 6 && rules.progress[0] === '달성한 교역권 4/4', '업적 화면에 합계 4/4와 다섯 교역권을 표시');
    ok(rules.migration, '옛 저장의 거래 도시 재분류 · 최고값과 달성일 보존 · 합쳐진 보상 중복 방지');
    ok(!errors.length, '콘솔 오류 0 ' + errors.slice(0, 3).join(' | '));
  } catch (e) { fail++; console.error('✗', e.message); } finally { await browser.close(); }
  console.log(fail ? '\n실패 ' + fail : '\n통과');
  process.exitCode = fail ? 1 : 0;
})();
