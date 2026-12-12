/* 파일판의 현장 판정과 획득 기록이 같은 단서 조건을 쓰는지 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 450 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/https:\/\/fonts\./, r => r.fulfill({ body: '', contentType: 'text/css' }));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title');
    const checked = await page.evaluate(async () => {
      const s = G.State.newGame({ name: '단서 검사', nation: 'PT', job: 'explorer', age: 24, birth: { m: 1, d: 1 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      s.settings.res = .35;
      await G.Game.ensureGeo();
      const D = G.Disc, all = G.DISCOVERIES;
      function ok(v, label) { if (!v) throw Error(label); }
      const gated = all.filter(D.clueRequired), mirages = all.filter(D.isFuture);
      ok(gated.length && mirages.length && mirages.every(d => !D.clueRequired(d)), '신기루 예외');
      for (const d of gated) {
        ok(await D.find(d, d.how) === false && !s.disc[d.id], '단서 없는 획득 ' + d.id);
      }
      ok(s.stats.found === 0, '실패한 발견의 보상');
      // 확률만 끄고 현장에서 실제로 선택되는 발견물을 확인한다.
      G.BALANCE.noClueFind.on = false;
      function field(id, read) {
        const d = G.DISC[id];
        G.DISCOVERIES = [d];
        try {
          delete s.discDay;
          ok(!read(d).includes(d) && !s.discDay, '단서 없는 현장 ' + id);
          ok(D.addHint(id, 'contract:test'), '단서 획득 ' + id);
          ok(read(d).includes(d), '단서 있는 현장 ' + id);
        } finally { G.DISCOVERIES = all; }
      }
      field('stonehenge', d => D.checkLand(d.lon, d.lat, { search: true }).hits);
      field('brendan', d => D.checkSea(d.lon, d.lat, { search: true }));
      field('capegood', () => D.checkSea(19.5, -34.6));
      field('notredame', d => D.cityBuildings(d.city));
      s.date = { y: 1505, m: 5, d: 1 };
      field('monalisa', d => D.checkPerson(d.by));
      s.date.y = 1525;
      delete s.hints.monalisa;
      field('monalisa', d => D.checkCity(d.city));
      ok(!D.clueRequired(G.DISC.t_pepper) && D.noClueChance(G.DISC.canyon, 'land', 0, 1) === 1, '기존 자연·교역품 발견');
      ok(D.noClueChance(G.DISC.goldengate, 'sea', 0, 1) === 1, '단서 없는 야외 신기루');
      ok(D.clueRequired(G.DISC.kraken) && D.clueRequired(G.DISC.grail), '해상 괴물·성물');
      for (const month of [3, 9]) {
        for (const day of [13, 14, 28, 29]) {
          s.date = { y: 1525, m: month, d: day };
          ok(D.equinoxMet(G.DISC.ds_850) === (day >= 14 && day <= 28), '쿠쿨칸 등장 기간');
        }
      }
      for (const day of [19, 20, 24, 25]) {
        s.date = { y: 1525, m: 12, d: day };
        ok(G.Santa.inWindow() === (day >= 20 && day <= 24), '산타 마을 등장 기간');
      }
      const chance = G.U.chance;
      G.DISCOVERIES = []; // 오로라의 계절·위도 판정만 본다.
      G.U.chance = () => true;
      try {
        for (const month of [3, 4, 9, 10]) {
          s.date = { y: 1525, m: month, d: 1 };
          delete s.discDay;
          ok(!D.checkSea(0, 62).includes(G.DISC.aurora), '오로라 위도 경계');
          ok(D.checkSea(0, 63).includes(G.DISC.aurora) === (month === 3 || month === 10), '오로라 등장 기간');
        }
      } finally { G.U.chance = chance; G.DISCOVERIES = all; }
      // 확정 시도에서 거절된 세계일주는 보상 없이 기억한다. 옛 계약도 증거가 된다.
      let parties = 0;
      G.Fest.begin = async () => { parties++; };
      s.circ = { done: true, from: s.player.home, cum: 360 };
      const home = G.CITY_DATA[s.player.home];
      await G.Sponsor.circumReturn(home);
      ok(s.flags.circAwaitClue && !D.foundByMe('circum') && !parties, '무단서 세계일주 귀환');
      s.contract = { circ: true, disc: 'circum', sponsor: G.SPONSORS[0].id };
      const find = D.find;
      D.find = async d => {
        ok(D.hasHint(d.id), '옛 세계일주 계약 단서 복원');
        s.disc[d.id] = { found: G.U.dateNum(s.date), me: true };
        return true;
      };
      try { await G.Sponsor.circumReturn(home); } finally { D.find = find; }
      ok(!s.flags.circAwaitClue && parties === 1, '단서 확인 후 세계일주 귀환');
      return { 전체: all.length, 단서필수: gated.length, 신기루: mirages.length };
    });
    assert.deepEqual(errors, []);
    console.log(JSON.stringify(checked), '현장 단서 검사 통과, 콘솔 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
