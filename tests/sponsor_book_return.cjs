/* 서적 단독·여러 권·다른 증거와 함께 보고할 때의 반환과 재제출 방지. */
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
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => { localStorage.setItem('pu.lang', 'ko'); });
    const url = file => pathToFileURL(path.resolve(__dirname, '..', file)).href;
    await page.goto(url('index.html'));
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title');
    await page.evaluate(() => { G.Scenes.title.help(); });
    await page.getByText('증거로 바친 서적은 항상 돌려받습니다', { exact: false }).first().waitFor({ timeout: 5000 });
    await page.keyboard.press('Escape');
    const result = await page.evaluate(async () => {
      const { Sponsor: SP, Disc: D, UI, R } = G, sp = G.SPONSOR.ot_sultan;
      const check = (ok, msg) => { if (!ok) throw Error(msg); };
      const fresh = () => {
        const s = G.Game.state = G.State.newGame({ name: '시험', nation: 'PT', job: 'explorer', age: 24,
          birth: { m: 3, d: 2 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
        s.settings.res = 0.35;
        s.settings.autosave = false;
        return s;
      };
      let s = fresh(), count = 0;
      const books = Object.values(G.RELIC).filter(r => r.kind === 'book');
      const ids = new Set(books.map(r => r.relic));
      const chance = G.U.chance;
      try {
        G.U.chance = () => { throw Error('서적 반환에 확률 판정이 개입함'); };
        for (const id of ids) {
          const items = books.filter(r => r.relic === id).map(r => ({ id: r.id, disc: id, read: true }));
          s.player.items = items.slice();
          const pr = SP.submitProof(sp, G.DISC[id]);
          check(!pr.noProof && !pr.given.length && !pr.bonus && pr.back.length === items.length, id + ' 서적 증거 처리');
          check(s.player.items.length === items.length && items.every((it, i) =>
            it === pr.back[i] && it === s.player.items[i] && it.read && it.done && !R.isProof(it)), id + ' 소지품 보존');
          check(!D.hasProof(id) && !SP.submitProof(sp, G.DISC[id]).back.length, id + ' 재제출 방지');
          count += items.length;
        }
      } finally { G.U.chance = chance; }
      check(count === books.length && count > 0, '전체 서적 검사');

      // 해도와 책을 함께 제출해도 해도만 넘긴다.
      const chart = { id: 'evidence', kind: 'evidence', evidence: true, name: '시험 해도', disc: 'babel' };
      const tablet = { id: 'r_babel', disc: 'babel' };
      s.player.items = [tablet, chart];
      const pair = SP.submitProof(sp, { ...G.DISC.babel, evidence: chart.name });
      check(pair.ev === chart && pair.back[0] === tablet && !pair.noProof && !pair.bonus &&
        s.player.items.length === 1 && s.player.items[0] === tablet, '해도 제출과 서적 반환');

      const lines = [];
      UI.say = async line => { lines.push(line); };
      UI.alert = async () => {};
      UI.toast = () => {};
      UI.window = () => ({ result: Promise.resolve(1) });
      G.Pitch.on = () => false;
      G.Fest.begin = G.Names.onReport = SP.shareWithMates = G.Ending.check = async () => {};
      SP.interest = () => 2;
      async function find(id) {
        s.disc[id] = { found: true, me: true, day: 1, grade: 'chart' };
        for (const r of D.relicsOf(id)) await D.takeRelic(G.DISC[id], r);
        return D.proofItems(id);
      }
      s = fresh();
      const mixed = await find('sumela');
      const book = mixed.find(it => it.id === 'r_sumela_holy'), icon = mixed.find(it => it.id === 'r_sumela');
      const preview = D.proofThumbs('sumela', 'report');
      check(preview.includes('보여 주고 돌려받는다') && preview.includes('보고하면 후원자에게 넘긴다'), '수멜라 증거 미리보기');
      const gold = s.player.gold;
      s.contract = { sponsor: sp.id, disc: 'sumela', due: G.U.dateNum(s.date) + 30, reward: 5000 };
      await SP.report(sp);
      check(s.disc.sumela.reported === sp.id && s.player.gold > gold && !s.contract, '계약 보고 정산');
      check(book.done && s.player.items.includes(book) && !s.player.items.includes(icon), '필사본만 반환');
      check(lines.some(line => line.includes(G.RELIC[book.id].name) && line.includes('돌려')), '후원자의 반환 대사');
      await D.readRelic(book);
      check(book.read, '보고 후 독서');
      const [single] = await find('babel');
      await SP.lateReport(sp, G.DISC.babel, 1);
      check(s.disc.babel.reported === sp.id && single.done && s.player.items.includes(single), '개별 보고');

      s = fresh();
      const all = [...await find('sumela'), ...await find('thebes')];
      const batch = await SP.batchReport(sp, { all: true });
      check(batch.n === 2 && batch.gold > 0, '일괄 보고 정산');
      const proof = batch.res.find(x => x.d.id === 'sumela').proof;
      check(proof.given.length === 1 && proof.given[0].id === icon.id && proof.bonus === 1, '이콘 사본 제출과 신뢰 보너스');
      const back = all.filter(it => G.RELIC[it.id].kind === 'book');
      check(back.length === 3 && back.every(it => it.done && s.player.items.includes(it)), '일괄 보고 서적 3권 반환');
      return { discoveries: ids.size, books: count, batch: back.length };
    });
    await page.goto(url('catalog.html') + '#relics');
    await page.locator('#q').fill('수멜라 수도원의 시편 필사본');
    await page.getByText('수멜라 수도원의 시편 필사본', { exact: true }).first().click({ timeout: 10000 });
    await page.locator('dialog[open]').getByText('후원자에게 보여 주고 돌려받는다').waitFor({ timeout: 5000 });
    assert.deepEqual(errors, []);
    console.log('서적 반환, 보고 정산, 조작 안내와 도감 확인', result, '콘솔 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
