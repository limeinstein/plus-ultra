/* 중계품의 품귀와 원양 직송 정산. node tests/trade_relay_direct_smoke.cjs */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
let pw;
try { pw = require('playwright'); } catch (_) { pw = require('../tools/procedural_art/node_modules/playwright-core'); }

(async () => {
  const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser = await pw.chromium.launch({
    executablePath: process.env.BROWSER_EXE || (fs.existsSync(chrome) ? chrome : undefined),
    args: ['--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title');
    const checks = await page.evaluate(async () => {
      await G.State.ready;
      const s = G.Game.state = G.State.newGame({ name: '무역 시험', nation: 'PT', job: 'merchant', age: 24, birth: { m: 1, d: 1 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      s.settings.res = 0.35; s.settings.autosave = false;
      s.date = { y: 1598, m: 4, d: 12 }; s.player.gold = 5000000;
      const R = G.R, T = G.Scenes.city.B.trade, by = name => G.CITY_DATA.find(x => x && x.name === name);
      const a = by('앤트워프'), b = by('아바나'), c = by('암보이나'), d = by('암스테르담'), g = 'clove';
      const checks = [];
      function ok(value, msg) { if (!value) throw Error(msg); checks.push(msg); }
      const close = (x, y) => Math.abs(x - y) < 1e-8;
      const cap = R.supply(a, g), first = R.buyPrice(a, g);
      R.onBuy(a, g, 100);
      ok(close(R.buyRise(a, g), 0.15) && R.supply(a, g) === cap - 100 && R.buyPrice(a, g) > first, '첫 매입 뒤 중계품만 품귀 2배');
      R.onBuy(a, 'art', 100);
      ok(close(R.buyRise(a, 'art'), 0.075), '같은 항구 특산물의 품귀 유지');
      s.day += 25;
      ok(close(R.buyRise(a, 'art'), 0.0375) && R.supply(a, g) === cap, '일반품 25일 반감과 중계품 입하');
      s.day += 95;
      ok(close(R.buyRise(a, g), 0.075), '재고가 다 차도 120일까지 중계품 인상분 유지');
      const saved = G.State.deserialize(G.State.serialize());
      ok(close(saved.market[a.id].g[g].relayRise, 0.075), '일지 복원');
      s.market = {};
      R.market(a.id).g[g] = { dep: 0.2, sat: 0, stockOut: 0 };
      ok(close(R.buyRise(a, g), 0.09), '옛 일지의 일반 품귀 유지');
      R.onBuy(a, g, 300);
      ok(close(R.buyRise(a, g), 0.4), '중계 인상분 상한 40%');
      R.onBuy(a, g, 300);
      ok(close(R.buyRise(a, g), 0.54), '기존 품귀가 더 크면 그 값만 적용');
      s.market = {};
      ok(R.directTrade(c, d, g) && R.directTrade(c, by('리스본'), g) && R.directTrade(c, by('튀니스'), g), '원산지와 소비지 사이 거리 4 이상');
      ok(!R.directTrade(a, b, g) && !R.directTrade(by('캘리컷'), d, g) && !R.directTrade(c, a, g) &&
        !R.directTrade(c, by('말라카'), g) && !R.directTrade(by('리스본'), b, 'guns'), '중계 구입·현지 판매품·가까운 시장 제외');
      const f = s.fleet;
      function cargo(from, q, cost) { f.cargo = { [g]: { from, q, cost, d: s.day } }; }
      cargo(a.id, 100, 500);
      const relay = T.estimate(d, g, 100);
      cargo(c.id, 100, 80);
      const direct = T.estimate(d, g, 100);
      ok(direct.first === Math.round(relay.first * 1.1) && direct.directQty === 100 && direct.total > relay.total * 1.1, '옛 구입처 기록으로 직송 웃돈과 수요 증가');
      cargo(null, 100, 0);
      ok(T.estimate(d, g, 100).total === relay.total, '산 곳 모름·무상 화물 제외');
      cargo(c.id, 10, 0);
      ok(!T.estimate(d, g, 10).directQty, '산지에서 얻은 무료 화물 제외');
      f.cargo = {};
      s.loc = { mode: 'city', city: d.id, lon: d.lon, lat: d.lat };
      T.applyBuy(a, g, 37, 500); T.applyBuy(c, g, 31, 80);
      const before = JSON.stringify(f.cargo), limit = R.satCap(d, g);
      const partial = T.estimate(d, g, 53);
      ok(before === JSON.stringify(f.cargo) && partial.directQty === 16 && partial.first === relay.first &&
        partial.profit === partial.total - 37 * 500 - 16 * 80, '혼합 매각 미리보기에서 원가와 직송 16통 구분');
      const got = T.sellQty(d, g, 53);
      ok(got.total === partial.total && got.profit === partial.profit && got.directQty === 16 &&
        close(R.market(d.id).g[g].sat, (37 + 16 / 1.3) / limit), '직송분에만 수용량 30% 증가, 미리보기와 정산 일치');
      ok(f.cargo[g].q === 15 && f.cargo[g].cost === 80 && T.estimate(d, g, 15).directQty === 15, '남은 산지 화물 일치');
      const squad = { id: 'sq1', base: d.id, kind: 'merchant', name: '직송 시험', mates: [], ships: f.ships,
        crew: G.Squads.crewNeed(f.ships), purse: 0, log: [] };
      s.market = {};
      R.market(a.id).g[g] = { sat: 0, dep: 0 };
      G.Squads.plan(squad, a.id, b.id, g, 500000);
      ok(!R.market(a.id).g[g].relayRise, '상선대의 항로 계산은 중계품 시세를 바꾸지 않음');
      const plan = G.Squads.plan(squad, c.id, d.id, g, 500000);
      ok(plan && plan.q > 0 && plan.revenue > 0 && R.buyRise(c, g) === 0, '산지 직송 상선대 계획');
      const chance = G.U.chance;
      squad.at = { mode: 'sail', from: c.id, to: d.id, d0: s.day - 100, eta: s.day,
        cargo: { g, from: c.id, cost: plan.cost, q: plan.q, q0: plan.q } };
      G.Squads.st().list.push(squad);
      try {
        G.U.chance = () => false;
        G.Squads.daily();
        ok(squad.profit === plan.profit && close(R.market(d.id).g[g].sat, plan.q / 1.3 / limit), '상선대 입항 시 계획과 직송 수익·포화 일치');
      } finally { G.U.chance = chance; G.Squads.st().list.pop(); }
      s.market = {}; f.cargo = {};
      T.applyBuy(a, g, 37, 500); T.applyBuy(c, g, 31, 80);
      s.loc.city = a.id;
      T.buy(a);
      return checks;
    });
    checks.forEach(msg => console.log('✓', msg));
    const row = page.locator('tr.click[data-id="clove"]');
    assert.match(await row.innerText(), /중계.*품귀/);
    await page.locator('.foot button').filter({ hasText: '돌아간다' }).last().click();
    await page.evaluate(() => {
      const d = G.CITY_DATA.find(x => x && x.name === '암스테르담');
      G.Game.state.loc.city = d.id;
      G.Scenes.city.B.trade.sell(d);
    });
    assert.match(await row.innerText(), /산지 직송 31통.*10%/);
    await row.locator('.bpick').check();
    await page.locator('.foot button').filter({ hasText: '고른 것 한꺼번에 판다' }).last().click();
    await page.locator('input.bq').fill('53');
    const note = await page.locator('.bq-profit').innerText();
    assert.match(note, /산지 직송 16통.*10%/);
    const profit = Number(note.match(/이번 매각 이익\s*([\d,]+)닢/)[1].replaceAll(',', ''));
    await page.locator('.foot button').filter({ hasText: /^판다$/ }).last().click();
    await page.waitForFunction(() => G.Game.state.fleet.cargo.clove.q === 15);
    assert.equal(await page.evaluate(() => G.TradeKing.best('eu')), profit);
    assert.deepEqual(errors, []);
    console.log('✓ 교역소 표시·일괄 수량 변경·교역왕 장부 일치, 콘솔 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
