/* 회오리바람이 실어 온 소녀 도로시 (2026-12-11) — 아메리카 시장의 빨간 구두 · 모뉴먼트 록스 발견 · 근처 야영 · 건넴/거절 · 바람 셋 · 게르다의 구두
   node tests/dorothy_smoke.js */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
let fail = 0;
function ok(v, msg) { console.log((v ? '  ✓ ' : '  ✗ ') + msg); if (!v) fail++; }
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 90000 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const out = {}, said = [], asked = [], toasts = [], chose = [];
      let pick = {};
      G.UI.say = async (t, w) => { said.push(((w && w.name) || '') + '|' + t); };
      G.UI.ask = async (q, opts) => { asked.push({ q, opts: opts.map(o => (o.dis ? '×' : '') + o.label) }); const key = Object.keys(pick).find(k => q.indexOf(k) >= 0); const want = key && opts.find(o => o.value === pick[key] && !o.dis); const o = want || opts.filter(x => !x.dis)[0]; return o ? o.value : null; };
      G.UI.choose = async (t, opts) => { chose.push(opts.map(o => o.value)); return opts[opts.length - 1].value; };
      G.UI.toast = (t) => { toasts.push(t); };
      const DR = G.Dorothy, rocks = G.DISC.monumentrocks;
      function fresh() {
        const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 0; });
        G.Game.state = G.State.newGame({ name: '주앙', nation: 'PT', job: 'explorer', age: 24, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: G.LANGS.map((_, i) => i === 1 ? 3 : 0), diff: 'normal' });
        const s = G.Game.state; s.date = { y: 1560, m: 6, d: 1 }; s.mates = []; s.player.items = [];
        s.loc = { mode: 'land', lon: rocks.lon + 0.4, lat: rocks.lat + 0.3, party: 30 };
        said.length = 0; asked.length = 0; toasts.length = 0; chose.length = 0; pick = {};
        return s;
      }
      function findDisc(s) { s.disc = s.disc || {}; s.disc.monumentrocks = Object.assign(s.disc.monumentrocks || {}, { found: true, me: true }); }
      // 물건
      const it = G.ITEM.redshoes_am, bon = G.ITEM.dorothy_bonnet;
      out.item = it && { kind: it.kind, price: it.price, reg: it.reg, rare: !!it.rare };
      out.bonnet = bon && { kind: bon.kind, price: bon.price, rare: !!bon.rare };
      // 아메리카 시장에 나온다 (45일마다 다시 뽑으니 여러 철을 본다), 다른 지역에는 안 나온다
      let s = fresh();
      const MK = G.Scenes.city.B.market;
      const am = G.CITY_DATA.filter(c => c.region === 10).slice(0, 12), eu = G.CITY_DATA.filter(c => c.region === 0).slice(0, 12);
      let amHit = 0, euHit = 0;
      for (let p = 0; p < 6; p++) { s.day = p * 45 + 1; am.forEach(c => { if (MK.stock(c).some(x => x.id === 'redshoes_am')) amHit++; }); eu.forEach(c => { if (MK.stock(c).some(x => x.id === 'redshoes_am')) euHit++; }); }
      out.market = { amHit, amTot: am.length * 6, euHit };
      // 어디서
      out.near = { close: DR.near(rocks.lon + 0.4, rocks.lat + 0.3), far: DR.near(rocks.lon + 3, rocks.lat) };
      // 발견 전에는 구두가 있어도 아무 일 없다
      s = fresh(); G.R.addItem('redshoes_am');
      out.noDisc = await DR.onCamp('rest', s.loc.lon, s.loc.lat); out.noDiscSaid = said.length;
      // 발견했지만 구두가 없다 → 맨발 자국 귀띔 한 번
      s = fresh(); findDisc(s);
      out.noShoe = await DR.onCamp('hunt', s.loc.lon, s.loc.lat);
      out.rumor = toasts.slice(); await DR.onCamp('hunt', s.loc.lon, s.loc.lat); out.rumor2 = toasts.length;
      // 멀리서 야영하면 아무 일 없다
      s = fresh(); findDisc(s); G.R.addItem('redshoes_am');
      out.far = await DR.onCamp('rest', rocks.lon + 3, rocks.lat); out.farSaid = said.length;
      // 건네지 않는다 → 30일 쉼
      s = fresh(); findDisc(s); G.R.addItem('redshoes_am'); pick = { '신을 찾고': 'keep' };
      out.keep = await DR.onCamp('scout', s.loc.lon, s.loc.lat);
      out.keepCool = s.dorothy.cool - s.day; out.keepShoe = G.R.hasItem('redshoes_am'); out.keepDone = !!s.dorothy.done;
      said.length = 0; out.inCool = await DR.onCamp('rest', s.loc.lon, s.loc.lat); out.inCoolSaid = said.length;
      // 쉼이 지나 다시 — 건넨다 · 용기를 빈다
      s.day += 31; said.length = 0; asked.length = 0;
      pick = { '신을 찾고': 'give', '무엇을 빌까': 'mar' };
      const mar0 = s.player.st.mar, fame0 = s.player.fame;
      out.give = await DR.onCamp('rest', s.loc.lon, s.loc.lat);
      out.giveSaid = said.join('\n');
      out.wishAsk = asked.find(a => /무엇을 빌까/.test(a.q));
      out.after = { shoe: G.R.hasItem('redshoes_am'), bonnet: G.R.hasItem('dorothy_bonnet'), mar: [mar0, s.player.st.mar], fame: s.player.fame - fame0, done: !!s.dorothy.done, wish: s.dorothy.wish, again: s.dorothy.met };
      said.length = 0; out.twice = await DR.onCamp('rest', s.loc.lon, s.loc.lat); out.twiceSaid = said.length;
      // 게르다의 구두만 있을 때
      s = fresh(); findDisc(s); G.R.addItem('redshoes'); pick = { '신을 찾고': 'give', '무엇을 빌까': 'int' };
      const int0 = s.player.st.int;
      out.gerda = await DR.onCamp('herb', s.loc.lon, s.loc.lat);
      out.gerdaSaid = said.join('\n'); out.gerdaShoe = G.R.hasItem('redshoes'); out.gerdaInt = [int0, s.player.st.int];
      // 두 켤레 다 있으면 고르게 한다 (시험은 마지막 것 = 게르다의 것을 고름)
      s = fresh(); findDisc(s); G.R.addItem('redshoes_am'); G.R.addItem('redshoes'); pick = { '신을 찾고': 'give' };
      out.both = await DR.onCamp('rest', s.loc.lon, s.loc.lat);
      out.bothChose = chose.slice(); out.bothLeft = { am: G.R.hasItem('redshoes_am'), gerda: G.R.hasItem('redshoes') }; out.bothShoe = s.dorothy.shoe;
      // 옛 저장: s.dorothy 없이도
      s = fresh(); delete s.dorothy; out.oldSave = DR.ready() === false && !s.dorothy;
      return out;
    });
    console.log('   ' + JSON.stringify({ item: r.item, market: r.market, after: r.after }));
    ok(r.item && r.item.kind === 'gift' && r.item.price > 0 && r.item.reg.join() === '10' && !r.item.rare, '빨간 구두: 선물 · 값 ' + (r.item && r.item.price) + ' · 아메리카 시장');
    ok(r.bonnet && r.bonnet.rare && r.bonnet.price === 0, '도로시의 분홍 햇빛 모자: 시장에 안 나오는 기념품');
    ok(r.market.amHit > 0 && r.market.euHit === 0, '아메리카 시장에 나온다 (' + r.market.amHit + '/' + r.market.amTot + '), 이베리아에는 안 나온다');
    ok(r.near.close && !r.near.far, '모뉴먼트 록스 근처(1도 안)에서만');
    ok(r.noDisc === false && r.noDiscSaid === 0, '바위를 찾기 전에는 구두가 있어도 아무 일 없다');
    ok(r.noShoe === false && r.rumor.length === 1 && /맨발 자국/.test(r.rumor[0]) && r.rumor2 === 1, '구두 없이 야영하면 맨발 자국 귀띔 한 번만');
    ok(r.far === false && r.farSaid === 0, '멀리서 야영하면 아무 일 없다');
    ok(r.keep === false && r.keepCool === 30 && r.keepShoe && !r.keepDone, '건네지 않으면 구두는 남고 30일 쉰다');
    ok(r.inCool === false && r.inCoolSaid === 0, '쉬는 동안에는 다시 나오지 않는다');
    ok(r.give === true && /도로시\|/.test(r.giveSaid) && /토토/.test(r.giveSaid) && /세 번/.test(r.giveSaid) && /또 그 바람이다/.test(r.giveSaid), '다시 회오리바람 — 도로시와 토토, 뒤꿈치 세 번');
    ok(r.wishAsk && r.wishAsk.opts.length === 3 && /지혜/.test(r.wishAsk.opts[0]) && /마음/.test(r.wishAsk.opts[1]) && /용기/.test(r.wishAsk.opts[2]), '바람 셋: 지혜·마음·용기');
    ok(!r.after.shoe && r.after.bonnet && r.after.mar[1] === r.after.mar[0] + 1 && r.after.fame > 0 && r.after.done && r.after.wish === 'mar', '구두를 신고 집으로 — 모자 얻음 · 무력 +1 · 명성 +' + r.after.fame);
    ok(r.twice === false && r.twiceSaid === 0, '한 번 집에 보내면 다시 나오지 않는다');
    ok(r.gerda === true && /게르다/.test(r.gerdaSaid) && !r.gerdaShoe && r.gerdaInt[1] === r.gerdaInt[0] + 1, '게르다의 빨간 구두로도 — 게르다 이야기 · 지력 +1');
    ok(r.both === true && r.bothChose.length === 1 && r.bothChose[0].length === 2 && r.bothLeft.am && !r.bothLeft.gerda && r.bothShoe === 'redshoes', '두 켤레면 고른 것만 건넨다');
    ok(r.oldSave, '옛 저장(s.dorothy 없음)에도 오류 없음');
    // 도감도 오류 없이 열린다
    const cat = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    cat.on('pageerror', e => errors.push('catalog: ' + e.message));
    await cat.goto(pathToFileURL(path.join(ROOT, 'catalog.html')).href, { waitUntil: 'load', timeout: 120000 });
    await cat.waitForTimeout(1500);
    const inCat = await cat.evaluate(() => !!(window.G && G.ITEM && G.ITEM.redshoes_am && G.ITEM.dorothy_bonnet));
    ok(inCat, '도감에 두 물건이 있다');
    ok(errors.length === 0, '콘솔 오류 0' + (errors.length ? ' — ' + errors.slice(0, 3).join(' | ') : ''));
  } finally { await browser.close(); }
  console.log(fail ? '\n실패 ' + fail : '\n모두 통과');
  process.exit(fail ? 1 : 0);
})();
