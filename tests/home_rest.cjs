/* 자택의 실제 기간 선택창과 각 거처의 휴식 명령을 파일판에서 확인한다. */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..'), out = process.env.OUT || path.join(root, 'artifacts/home-rest-20261219/home_rest');
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  const errors = [];
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.addInitScript(() => {
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : raf(fn);
    });
    p.setDefaultTimeout(60000);
    await p.goto(pathToFileURL(path.join(root, 'index.html')).href, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.G?.Game?.sceneName === 'title');
    await p.evaluate(async () => {
      const { Game, UI, Scenes: { city: C } } = G;
      await Game.ensureGeo();
      const s = Game.state = G.State.newGame({ name: '제독', nation: 'PT', byNation: true, job: 'adventurer', age: 24,
        birth: { m: 4, d: 12 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      Object.assign(s.settings, { autosave: false, res: .35, music: 0, sound: 0 });
      s.flags.prologue = true;
      s.player.gold = 30000;
      s.cityHour = 17;
      window.lines = [];
      UI.say = async t => { window.lines.push(t); };
      G.Town.focusOn = C.findInside = C.news = G.Quest.showNotes = async () => {};
      Game.go('city', { cityId: s.player.home, load: true });
    });
    const ready = () => p.waitForFunction(() => G.Scenes.city.current()?.kind === 'home' && !G.Scenes.city.isBusy() && !G.UI.busy());
    await p.waitForFunction(() => G.Town.active() && !G.Scenes.city.isBusy() && !G.UI.busy());
    await p.evaluate(async () => {
      await G.Scenes.city.visit('home');
      const s = G.Game.state;
      s.player.hp = 41;
      s.fleet.fatigue = 85;
      s.innRun = { day: s.day, nights: 4, city: s.loc.city };
      G.Game.refreshHud();
    });
    await ready();
    const rest = p.locator('.building-menu .cmd').filter({ has: p.getByText('쉰다', { exact: true }) });
    const state = () => p.evaluate(() => {
      const s = G.Game.state;
      return [s.day, s.cityHour, s.fleet.fatigue, s.player.hp, s.player.gold, s.innRun?.nights || 0];
    });
    const loaded = async () => {
      await p.waitForFunction(() => !G.Img.busy());
      assert.deepEqual(await p.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k))), []);
    };
    const initial = await state();
    await loaded();
    await p.screenshot({ path: path.join(out, 'home-menu.png') });
    await rest.click();
    const field = p.locator('.win .nfield'), info = p.locator('.win .inf');
    assert.equal(await field.inputValue(), '1');
    assert.match(await info.innerText(), /85% → 35%/);
    await p.locator('.qk').getByText('2일', { exact: true }).click();
    assert.match(await info.innerText(), /85% → 0%/);
    await field.press('Escape');
    await ready();
    assert.deepEqual(await state(), initial);
    await rest.click();
    await field.press('Enter');
    await ready();
    const one = await state();
    assert.deepEqual(one, [initial[0] + 1, 8, 35, 100, initial[4], 0]);
    await rest.click();
    await p.locator('.qk').getByText('30일', { exact: true }).click();
    assert.equal(await field.inputValue(), '30');
    assert.match(await info.innerText(), /35% → 0%/);
    await loaded();
    await p.screenshot({ path: path.join(out, 'home-30.png') });
    await field.press('Enter');
    await ready();
    const month = await state();
    assert.deepEqual(month.slice(0, 4), [one[0] + 30, 8, 0, 100]);
    assert.match(await p.evaluate(() => window.lines.at(-1)), /30일 휴식 · 피로 35% → 0%/);
    const checks = await p.evaluate(async () => {
      const { Game, UI, Scenes: { city: C }, CityWork: W } = G, s = Game.state, B = C.B, c = C.city();
      const checks = [], number = UI.number, until = Game.daysUntilStop;
      const ok = (v, msg) => { if (!v) throw Error(msg + ' ' + [s.day, s.cityHour, s.fleet.fatigue, s.player.hp]); checks.push(msg); };
      const saved = G.State.deserialize(G.State.serialize());
      ok(saved.cityHour === 8 && saved.fleet.fatigue === 0 && saved.day === s.day, '30일 휴식 저장 복원');
      UI.fade = async fn => fn();
      let nights = 1, visits = 0;
      UI.number = async o => {
        if (o.max !== 30 || !o.quick.some(q => q.value === 30) || !o.text.includes('50포인트')) throw Error('기간 선택');
        return nights;
      };
      async function check(kind, place, arg, name, fatigue = 80) {
        const items = B[kind].menu(place, arg).filter(i => i?.label === '쉰다');
        const it = items[0], before = s.day;
        if (items.length !== 1 || !W.note(kind, it).includes('−50')) throw Error(name + ' 명령');
        s.cityHour = 15; s.fleet.fatigue = fatigue; s.player.hp = 19;
        await W.run(kind, it, it.onClick);
        ok(s.day === before + nights && s.cityHour === 8 && s.player.hp === 100 &&
          s.fleet.fatigue === Math.max(0, fatigue - 50 * nights), name);
      }
      const maid = G.MAIDS.find(m => m.city !== c.id && G.CITY_DATA[m.city]?.port);
      const w = { id: maid.id, kind: 'maid', city: maid.city, house: true, aboard: false, wed: s.day, tryDay: s.day, no: 2 };
      s.player.wives2 = [w];
      const visit = G.Wives.visit;
      G.Wives.visit = async (who, rest) => { if (who === w && rest) visits++; };
      await check('house2', G.CITY_DATA[w.city], w.id, '부인 집');
      ok(visits === 1, '부인과의 휴식 사건 한 번');
      G.Wives.visit = visit;
      await check('estate', c, null, '작위 저택');
      await check('lairhq', c, null, '해적 본부');
      const site = G.Colony.sites()[0], e = { id: 1000, stage: 4, gov: true, key: site.key, nat: site.nat, name: '새 항구' };
      s.colony = { list: [e] };
      const colony = G.Colony.sync(e);
      await check('govhall', colony, null, '개척 도시 총독부');
      s.player.seat = colony.id;
      nights = 2;
      await check('home', colony, null, '총독 관저 이틀 완전 회복', 100);
      nights = 1;
      s.date = { y: 1632, m: 1, d: 1 };
      s.player.born = { y: 1607, m: 4, d: 12 };
      const sp = G.SPONSOR.pt_macau;
      await check(sp.bld, G.CITY_DATA[sp.city], sp.id, '마카오 총독부');
      ok(!B.palace.menu(c, 'pt_king').some(i => i?.homeRest), '일반 후견인 제외');
      s.conquests = { 148: { owner: G.R.myOwnerName(), from: '구자라트', date: 16310101, day: 1 } };
      const mine = G.Governors.found(G.CITY_DATA[148]);
      ok(!!mine, '임명 총독부 설립');
      await check(mine.bld, G.CITY_DATA[mine.city], mine.id, '임명 총독부');
      Game.daysUntilStop = () => 2;
      UI.number = async o => { ok(o.max === 2 && o.quick.every(q => q.value <= 2), '남은 날까지만 선택'); return null; };
      await B.home.rest(c);
      Game.daysUntilStop = until;
      UI.number = number;
      return checks;
    });
    await loaded();
    assert.deepEqual(errors, []);
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ initial, one, month, checks, errors }, null, 2));
    console.log('자택 취소·하루·30일, ' + checks.join(' · ') + ' 통과');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
