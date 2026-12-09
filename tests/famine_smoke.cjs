/* 대기근 (2026-12-08) — node tests/famine_smoke.cjs   (BROWSER_EXE=크롬 경로)
   ① 자료: 기근 20가지 · 도시 이름이 모두 있다 · 최대 명성 2,000~4,000
   ② 1504년 4월 1일: 카스티야 대기근이 든다 — 톨레도에 있으면 소식 · 시장 사건 「대기근」 · 밀 값이 뛴다
   ③ 구호: 최소 몫 아래는 명성 0 · 최소 몫에서 1,000 · 모종은 1통 = 3점 · 다 채우면 정확히 최대 명성 · 넘게는 받지 않는다 · 짐칸에서 빠진다 · 값이 내려온다
   ④ 교역소 메뉴 「기근 구호」 · 주인이 청한다 · 입항하면 굶주린 거리 (UI는 흉내)
   ⑤ 길게 이어진 기근(30년 전쟁기)은 waves 해에만 · 끝나면 일지에 남는다
   콘솔 오류 0. */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
let pw; try { pw = require('playwright'); } catch (_) { pw = require('../tools/procedural_art/node_modules/playwright-core'); }
const ROOT = path.resolve(__dirname, '..');
function ok(v, msg) { if (!v) throw new Error(msg); console.log('  ✓ ' + msg); }
(async function () {
  const browser = await pw.chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|ERR_TUNNEL|ERR_FILE_NOT_FOUND|ERR_NAME|Failed to load/.test(m.text())) errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title' && G.Famine && G.Famine.hooked, null, { timeout: 120000 });

    // ---------------------------------------------------------------- ① 자료
    let r = await page.evaluate(() => {
      const FM = G.Famine, bad = [];
      G.FAMINES.forEach(F => { const n = FM.cities(F, true).length; if (n !== F.cities.length) bad.push(F.id + ' ' + n + '/' + F.cities.length); });
      return { n: G.FAMINES.length, bad, fames: G.FAMINES.map(F => FM.maxFame(F)), def: !!(G.Econ.DEF.famine), pool: G.ECON_EVENTS.some(d => d.id === 'famine') };
    });
    ok(r.n === 20, '기근 ' + r.n + '가지');
    ok(!r.bad.length, '도시 이름이 모두 있다' + (r.bad.length ? ' — ' + r.bad.join(', ') : ''));
    ok(r.fames.every(v => v >= 1000 && v <= 4000), '최대 명성 ' + Math.min(...r.fames) + '~' + Math.max(...r.fames));
    ok(r.def && !r.pool, '시장 사건 「대기근」은 저절로 뽑는 목록에 없다');

    // ---------------------------------------------------------------- ② 카스티야 대기근이 든다
    r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const UI = G.UI;
      window.__said = []; window.__ask = []; window.__choose = []; window.__num = [];
      UI.say = async (t, o) => { window.__said.push(((o && o.name) ? o.name + ': ' : '') + t); };
      UI.alert = async () => {}; UI.toast = (t) => { window.__said.push('[알림] ' + t); };
      UI.ask = async (t, o) => { window.__said.push('[물음] ' + t); const want = window.__ask.shift(); const hit = o.find(x => x.value === want); return (hit || o[0]).value; };
      UI.choose = async (title, o) => { window.__said.push('[고르기] ' + title); const want = window.__choose.shift(); if (want === undefined) return null; const hit = o.find(x => x.value === want && !x.disabled); return hit ? hit.value : null; };
      UI.number = async (o) => { window.__said.push('[수량] ' + o.title + ' ' + o.min + '~' + o.max + ' · ' + o.info(o.max)); const v = window.__num.shift(); return v == null ? o.value : v; };
      const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 3; });
      const s = G.Game.state = G.State.newGame({ name: '시험 제독', nation: 'PT', job: 'merchant', age: 30, birth: { m: 4, d: 12 }, st: { str: 70, int: 70, mar: 70, cha: 70 }, sk, lg: G.LANGS.map(() => 3), diff: 'normal' });
      s.settings.res = 0.35; s.player.born.y = 1474; if (s.life) delete s.life.end;
      const tol = G.CITY_DATA[4];
      s.loc = { mode: 'city', city: 4, lon: tol.lon, lat: tol.lat, via: 'land' };
      s.date = { y: 1504, m: 3, d: 31 };
      const before = G.World.daily(), priceB = Math.round(G.R.buyPrice(tol, 'wheat'));
      s.date = { y: 1504, m: 4, d: 1 }; s.day = (s.day || 0) + 1;
      const out = G.World.daily();
      const news = out.filter(x => /카스티야 대기근/.test(x.text));
      const ev = G.Econ.state().ev.filter(e => e.type === 'famine');
      s.day += 40;   // 값은 한 달쯤에 걸쳐 차츰 오른다 (rampIn)
      const priceA = Math.round(G.R.buyPrice(tol, 'wheat'));
      return { before: before.some(x => /카스티야 대기근/.test(x.text)), news: news.length, newsT: news[0] && news[0].text, ev: ev.length, cities: ev[0] && ev[0].cities.map(id => G.CITY_DATA[id].name).join('·'), title: ev[0] && G.Econ.title(ev[0]), priceB, priceA, at: G.Famine.at(tol).map(F => F.id), tag: G.Econ.tag(tol, 'wheat') };
    });
    ok(!r.before && r.news === 1, '1504년 4월 1일 소식: ' + (r.newsT || '').slice(0, 60) + '…');
    ok(r.ev === 1 && /톨레도/.test(r.cities) && /세빌리아/.test(r.cities), '시장 사건 「' + r.title + '」 — ' + r.cities);
    ok(r.at.join() === 'castile1504', '톨레도에 든 기근: ' + r.at.join());
    ok(r.priceA > r.priceB * 1.15 && /대기근/.test(r.tag), '40일 뒤 밀 사는 값 ' + r.priceB + ' → ' + r.priceA + '닢 (꼬리표 「대기근 ▲」)');

    // ---------------------------------------------------------------- ③ 구호 셈
    r = await page.evaluate(() => {
      const s = G.Game.state, FM = G.Famine, F = FM.get('castile1504'), tol = G.CITY_DATA[4];
      s.fleet.cargo.wheat = { q: 500, cost: 8 }; s.fleet.cargo.potato = { q: 60, cost: 8 };
      const o = { need: FM.need(F), min: FM.minPts(F), max: FM.maxFame(F) };
      const f0 = s.player.fame, so0 = G.Fame.get('so'), sellB = G.R.sellPrice ? Math.round(G.R.sellPrice(tol, 'wheat')) : 0;
      const a = FM.give(F, 'food', 'wheat', 40, tol); o.a = [a.q, a.fame, FM.pts(F), s.player.fame - f0];
      const b = FM.give(F, 'food', 'wheat', 40, tol); o.b = [b.q, b.fame, FM.pts(F), b.reached, s.player.fame - f0];
      const c = FM.give(F, 'seed', 'potato', 20, tol); o.c = [c.q, c.pts, FM.pts(F), c.fame, s.player.fame - f0];
      const d = FM.give(F, 'food', 'wheat', 9999, tol); o.d = [d.q, FM.pts(F), d.reached, FM.given(F), s.player.fame - f0, G.Fame.get('so') - so0];
      o.e = FM.give(F, 'food', 'wheat', 10, tol);
      o.left = [s.fleet.cargo.wheat && s.fleet.cargo.wheat.q, s.fleet.cargo.potato && s.fleet.cargo.potato.q];
      o.sellA = G.R.sellPrice ? Math.round(G.R.sellPrice(tol, 'wheat')) : 0; o.sellB = sellB;
      o.log = s.log.slice(-6).map(x => x.t);
      return o;
    });
    ok(r.need === 400 && r.min === 80 && r.max === 3000, '카스티야(크기 2): 장부 400점 · 최소 몫 80점 · 최대 3,000');
    ok(r.a[1] === 0 && r.a[2] === 40 && r.a[3] === 0, '밀 40통 → 40점 · 최소 몫 아래라 명성 0');
    ok(r.b[1] === 1000 && r.b[2] === 80 && r.b[3] === 'min' && r.b[4] === 1000, '밀 40통 더 → 80점 · 사교 명성 정확히 +1,000');
    ok(r.c[0] === 20 && r.c[1] === 60 && r.c[2] === 140 && r.c[4] === 1375, '씨감자 20통 → 60점(×3) · 140점 · 명성 합계 ' + r.c[4]);
    ok(r.d[1] === 400 && r.d[2] === 'full' && r.d[3] === 3000 && r.d[4] === 3000 && r.d[5] === 3000, '장부를 다 채우면 밀 ' + r.d[0] + '통만 받고 명성 합계 정확히 3,000 (사교)');
    ok(r.e === null, '다 채운 뒤에는 더 받지 않는다');
    ok(r.left[0] === 500 - 80 - r.d[0] && r.left[1] === 40, '짐칸에서 빠졌다 — 밀 ' + r.left[0] + ' · 감자 ' + r.left[1]);
    ok(!r.sellB || r.sellA < r.sellB, '나눠 준 먹을거리가 모자람을 채워 밀 파는 값 ' + r.sellB + ' → ' + r.sellA);
    ok(r.log.some(t => /구호 장부 400\/400/.test(t)), '일지: ' + r.log.filter(t => /구호 장부/.test(t)).pop());

    // ---------------------------------------------------------------- ④ 교역소 · 입항 (스페인 1599 — 세빌리아)
    r = await page.evaluate(async () => {
      const s = G.Game.state, FM = G.Famine, sev = G.CITY_DATA[7];
      s.loc = { mode: 'city', city: 7, lon: sev.lon, lat: sev.lat, via: 'sea' };
      s.date = { y: 1599, m: 3, d: 1 }; s.day += 30000; G.World.daily();
      const F = FM.get('spain1599');
      s.fleet.cargo = { wheat: { q: 200, cost: 8 }, maize: { q: 30, cost: 9 } };
      window.__said = [];
      await FM.arrival(sev); const arr = window.__said.slice(); window.__said = [];
      await FM.arrival(sev); const arr2 = window.__said.length;
      const menu = G.Scenes.city.B.trade.menu(sev).filter(Boolean).map(x => x.label + (x.sub ? ' [' + x.sub + ']' : ''));
      const f0 = s.player.fame;
      // 주인이 청한다 → 장부 → 먹을거리 → 밀 100통 → 모종 → 옥수수 씨앗 30통 → 그만둔다
      window.__ask = [1]; window.__choose = ['food', 'wheat', 'seed', null]; window.__num = [100];
      await FM.atTrade(sev);
      const said = window.__said.slice(); window.__said = [];
      await FM.atTrade(sev); const again = window.__said.length;
      return { arr, arr2, menu, said, again, pts: FM.pts(F), fame: s.player.fame - f0, given: FM.given(F), cargo: JSON.stringify(Object.keys(s.fleet.cargo).map(k => k + s.fleet.cargo[k].q)) };
    });
    ok(r.arr.length === 1 && /세빌리아에도 스페인 대기근이 들었다/.test(r.arr[0]) && r.arr2 === 0, '입항: ' + r.arr[0].slice(0, 50) + '… (한 번만)');
    ok(r.menu.some(x => /^기근 구호 \[스페인 대기근 · 장부 0\/400\]/.test(x)), '교역소 메뉴: ' + r.menu.slice(0, 4).join(' / '));
    ok(r.said.some(x => /\[물음\].*스페인 대기근이 들었네/.test(x)) && r.said.some(x => /\[수량\] 나눠 줄 밀/.test(x)) && r.said.some(x => /\[수량\] 모종으로 전할 옥수수 씨앗 1~30/.test(x)), '주인의 청 → 장부 → 밀 100통 → 옥수수 씨앗 30통');
    ok(r.pts === 190 && r.fame === r.given && r.fame > 1000 && r.fame < 3000, '장부 190점 · 사교 명성 +' + r.fame + ' (화면 셈과 같음) · 짐칸 ' + r.cargo);
    ok(r.again === 0, '같은 교역소에서는 바로 다시 청하지 않는다');

    // ---------------------------------------------------------------- ⑤ 길게 이어진 기근 · 끝
    r = await page.evaluate(() => {
      const s = G.Game.state, FM = G.Famine, F = FM.get('thirtyyears'), mag = G.CITY_DATA[50];
      s.loc = { mode: 'sea', lon: 0, lat: 0 };
      const act = {}; [1619, 1622, 1623, 1633, 1636, 1641].forEach(y => { act[y] = FM.active(F, G.U.dayIndex({ y, m: 9, d: 1 })); });
      s.date = { y: 1636, m: 9, d: 1 }; s.day += 30000; G.World.daily();
      const wave = G.Econ.state().ev.filter(e => e.fam === 'thirtyyears').length;
      s.date = { y: 1649, m: 1, d: 1 }; s.day += 5000; G.World.daily();
      const fn = G.Famine.get('castile1504');
      return { act, wave, at: FM.at(mag).length, over: !!FM.state().over.thirtyyears, overC: !!FM.state().over.castile1504, log: s.log.map(x => x.t).filter(t => /잦아들었다/.test(t)) };
    });
    ok(!r.act[1619] && r.act[1622] && !r.act[1623] && !r.act[1633] && r.act[1636] && !r.act[1641], '30년 전쟁기 — 1622·1636년에만 든다 (1619·1623·1633·1641년은 아님)');
    ok(r.wave === 1, '1636년 마그데부르크 일대에 시장 사건');
    ok(r.over && r.overC && r.log.some(t => /카스티야 대기근이 잦아들었다.*3,000/.test(t)), '끝난 기근은 일지에 남는다: ' + r.log.filter(t => /카스티야/.test(t))[0]);

    ok(errors.length === 0, '콘솔 오류 0' + (errors.length ? ' — ' + errors.slice(0, 3).join(' | ') : ''));
    console.log('famine_smoke: 통과');
  } finally { await browser.close(); }
})().catch(e => { console.error('famine_smoke: 실패 —', e.message); process.exit(1); });
