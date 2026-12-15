/* 상선대 · 해적단 (2026-12-02) — node tests/squads_smoke.js   (BROWSER_EXE=크롬 경로)
   ① 본부: 손에 넣은 해적 섬 = 상선대·해적단, 총독부 = 상선대만, 다른 도시는 본부 아님 · 본부 메뉴에 「상선대·해적단」
   ② 꾸리는 조건: 배 3~5척 · 부하 배 수 ~ 배 수×2 · 임금 10년치 · 본부마다 3개 · 짐이 넘치면 배를 뺄 수 없다
   ③ 상선대 꾸리기: 배·부하가 함대를 떠난다 · 적립금 = 임금 10년치 · 함대의 부하는 술집·바다에 따로 나타나지 않는다
   ④ 항로를 정하고 세월을 보낸다: 오가며 사고판다 · 시장이 움직인다 · 임금을 달마다 치른다 · 남는 돈은 본부 금고로 · 교역 명성 10%
      일반 유행은 상선대 매각에도 적용하고, 기함 음악실의 유행 보너스는 제독의 거래에만 적용한다.
   ⑤ 해적단: 달마다 노획·근해 교역·보호비 · 전투 명성 10% · 그 바다에서 제독이 해적을 만날 확률이 준다 · 상선대 습격 확률도 준다
   ⑥ 임금이 바닥나면 충성이 떨어지고 떠난다 · 배가 3척 아래면 멈춘다
   ⑦ 바다: 가까이 가면 우리 함대가 보이고 신호에 답한다 (공격할 수 없다)
   ⑧ 금고에서 꺼낸다 · 해산(배·부하·돈이 돌아온다) · 저장·불러오기
   ⑨ 실제 창: 본부 메뉴 → 꾸리기 창(체크) → 항로 고르기
   콘솔 오류 0. */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
let pw; try { pw = require('playwright'); } catch (_) { pw = require('../tools/procedural_art/node_modules/playwright-core'); }
const ROOT = path.resolve(__dirname, '..');
const SHOT = process.env.SHOT_DIR || null;
function ok(v, msg) { if (!v) throw new Error(msg); console.log('  ✓ ' + msg); }
(async function () {
  const browser = await pw.chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|ERR_TUNNEL|ERR_FILE_NOT_FOUND|ERR_NAME|Failed to load/.test(m.text())) errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title' && G.Squads && G.Lair, null, { timeout: 120000 });

    // ---------------------------------------------------------------- 준비
    let r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const UI = G.UI;
      window.__ui = { say: UI.say, alert: UI.alert, confirm: UI.confirm, toast: UI.toast, fade: UI.fade, ask: UI.ask, choose: UI.choose, number: UI.number };
      UI.say = async () => {}; UI.alert = async () => {}; UI.confirm = async () => true; UI.toast = () => {}; UI.fade = async fn => { fn(); };
      UI.ask = async (t, o) => o[0].value; UI.choose = async (t, o) => (o && o[0] ? o[0].value : null);
      const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 2; });
      const s = G.Game.state = G.State.newGame({ name: '시험 제독', nation: 'PT', job: 'adventurer', age: 30, birth: { m: 4, d: 12 }, st: { str: 70, int: 70, mar: 70, cha: 70 }, sk, lg: G.LANGS.map(() => 3), diff: 'normal' });
      s.date = { y: 1520, m: 5, d: 1 }; s.settings.res = 0.35;
      G.Lair._hold('med');
      const d = G.Lair.data('med'), c = G.CITY_DATA[d.id];
      s.loc = { mode: 'city', city: c.id, lon: c.lon, lat: c.lat };
      // 배 다섯 척 (기함 + 넷) · 부하 여섯
      const R = G.R; s.fleet.ships = [s.fleet.ships[0], R.newShip('caravel', '산타 루치아'), R.newShip('lcaravel', '상 페드루'), R.newShip('hulk', '마르가리다'), R.newShip('cog', '작은 별')];
      s.fleet.crew = R.crewMax(); s.fleet.food = 20; s.fleet.water = 20;
      const want = G.MATES.filter(m => m.y[0] <= 1520 && m.y[1] >= 1525 && !m.eventOnly && m.id !== 'rocco' && G.Frontier.mateReady(m, 1520)).slice(0, 6);
      want.forEach(m => s.mates.push({ id: m.id, role: 'none', joined: s.day, loyal: 80 }));
      s.player.gold = 400000; s.player.bank = 0;
      return { city: c.id, name: c.name, mates: s.mates.length, ready: want.map(m => m.id) };
    });
    ok(r.mates >= 6, '해적 섬 「' + r.name + '」을 손에 넣고, 배 다섯 척·부하 ' + r.mates + '명');
    const LAIR = r.city, READY = r.ready;

    // ---------------------------------------------------------------- ① 본부
    r = await page.evaluate(() => {
      const SQ = G.Squads, c = G.CITY_DATA[G.Game.state.loc.city], out = {};
      out.lair = SQ.base(c); out.lisbon = SQ.base(G.CITY_DATA[G.Game.state.player.home]);
      const HQ = G.Scenes.city.B.lairhq, items = HQ.menu(c).filter(Boolean);
      out.item = items.map(i => i.label).filter(l => /상선대/.test(l))[0];
      // 총독부: 개척 도시를 하나 세우고 총독에 오른다
      const s = G.Game.state, site = G.COLONY_SITES[0];
      s.colony = { list: [{ id: 1000, key: site.key, nat: 'PT', name: '새 시험항', stage: 4, founded: 15200101, gov: true, built: [] }], call: null };
      G.Colony.apply();
      const gc = G.CITY_DATA[1000];
      out.gov = SQ.base(gc);
      out.govItem = G.Scenes.city.B.govhall.menu(gc).filter(Boolean).map(i => i.label).filter(l => /상선대/.test(l))[0];
      s.colony.list[0].gov = false; out.notGov = SQ.base(gc); s.colony.list[0].gov = true;
      return out;
    });
    ok(r.lair && r.lair.kinds.join() === 'merchant,pirate', '해적 본부: 상선대·해적단을 꾸릴 수 있다');
    ok(r.gov && r.gov.kinds.join() === 'merchant', '총독부: 상선대만');
    ok(!r.lisbon && !r.notGov, '다른 도시·총독이 아닌 개척 도시는 본부가 아니다');
    ok(r.item === '상선대·해적단' && r.govItem === '상선대', '본부 메뉴에 「상선대·해적단」 · 총독부 메뉴에 「상선대」');

    // ---------------------------------------------------------------- ② 꾸리는 조건
    r = await page.evaluate(() => {
      const SQ = G.Squads, s = G.Game.state, c = G.CITY_DATA[s.loc.city], sh = s.fleet.ships.slice(1), ms = s.mates.slice(1);
      const out = {};
      out.two = SQ.check(c, 'merchant', sh.slice(0, 2), ms.slice(0, 3)).why;
      out.six = SQ.check(c, 'merchant', sh.concat([G.R.newShip('cog', 'x'), G.R.newShip('cog', 'y')]), ms).why;
      out.few = SQ.check(c, 'merchant', sh.slice(0, 3), ms.slice(0, 2)).why;
      out.many = SQ.check(c, 'merchant', sh.slice(0, 3), ms.concat([s.mates[0]]).slice(0, 7)).why;
      const g = s.player.gold; s.player.gold = 1000; out.poor = SQ.check(c, 'merchant', sh.slice(0, 3), ms.slice(0, 3)).why; s.player.gold = g;
      const f0 = s.fleet.food; s.fleet.food = 1400; out.cargo = SQ.check(c, 'merchant', sh.slice(0, 3), ms.slice(0, 3)).why; s.fleet.food = f0;
      out.govPirate = SQ.check(G.CITY_DATA[1000], 'pirate', sh.slice(0, 3), ms.slice(0, 3)).why;
      const chk = SQ.check(c, 'merchant', sh.slice(0, 3), ms.slice(0, 4));
      out.ok = chk.ok; out.need = chk.need; out.wage = chk.wage; out.crew = chk.crew;
      return out;
    });
    ok(/3척 이상/.test(r.two) && /5척까지/.test(r.six), '배는 3척 이상 5척까지 — ' + r.two + ' / ' + r.six);
    ok(/배 수만큼/.test(r.few) && /2명까지/.test(r.many), '부하는 배 수 ~ 배 수×2명 — ' + r.few + ' / ' + r.many);
    ok(/10년치/.test(r.poor), '임금 10년치가 없으면 꾸릴 수 없다 — ' + r.poor);
    ok(/짐이 많아/.test(r.cargo), '함대 짐이 넘치면 배를 뺄 수 없다');
    ok(/꾸릴 수 없다/.test(r.govPirate), '총독부에서는 해적단을 꾸릴 수 없다');
    ok(r.ok && r.need === r.wage * 120, '배 3·부하 4 → 꾸릴 수 있다: 한 달 임금 ' + r.wage + ' × 120 = 적립금 ' + r.need + ' · 선원 ' + r.crew);

    // ---------------------------------------------------------------- ③ 상선대 꾸리기
    r = await page.evaluate((ready) => {
      const SQ = G.Squads, s = G.Game.state, c = G.CITY_DATA[s.loc.city];
      const ships = s.fleet.ships.slice(1, 4), mates = s.mates.slice(1, 5), ids = mates.map(m => m.id), gold0 = s.player.gold;
      const q = SQ.form(c, 'merchant', ships, mates);
      const out = { name: q.name, ships: q.ships.length, fleet: s.fleet.ships.length, mates: q.mates.length, left: s.mates.length, purse: q.purse, paid: gold0 - s.player.gold, need: SQ.reserve(q) };
      out.gone = ids.every(id => !s.mates.some(m => m.id === id));
      out.hidden = ids.every(id => !G.Frontier.mateReady(G.MATE[id], 1520));
      out.other = ready.filter(id => ids.indexOf(id) < 0 && !s.mates.some(m => m.id === id)).length;
      out.captains = q.ships.every(sh => q.mates.some(m => m.ship === sh.uid));
      out.has = SQ.has(ids[0]);
      return out;
    }, READY);
    ok(r.ships === 3 && r.fleet === 2 && r.mates === 4, '「' + r.name + '」: 배 3척·부하 4명이 함대를 떠났다 (함대 ' + r.fleet + '척 남음)');
    ok(r.purse === r.paid && r.purse === r.need, '적립금 ' + r.purse + '닢 = 임금 10년치 (소지금에서)');
    ok(r.gone && r.hidden && r.has, '함대에 나간 부하는 제독 곁에 없고, 술집·바다에 따로 나타나지 않는다');
    ok(r.captains, '배마다 선장이 앉았다');

    r = await page.evaluate(() => {
      const { Game, State, R, Squads: SQ, Cabins: CB, U } = G;
      const original = Game.state, chance = U.chance;
      try {
        const s = Game.state = State.deserialize(State.serialize());
        const lis = G.CITY_DATA[s.player.home], alex = G.CITY_DATA.find(c => c.name === '알렉산드리아');
        const q = SQ.list()[0], good = 'clove';
        for (const i of [1, 2]) {
          CB.remodel(i, 'musicroom');
          const mate = s.mates[i - 1];
          mate.sk = { music: 3, speech: 3 };
          CB.place(mate, i);
        }
        s.loc = { mode: 'city', city: lis.id, lon: lis.lon, lat: lis.lat };
        const normal = R.sellPrice(lis, good);
        const planNormal = SQ.plan(q, alex.id, lis.id, good);
        G.Fad.start({ g: good, k: 'r', key: lis.region, since: s.day, until: s.day + 60, m: 1.6 });
        const player = R.sellPrice(lis, good);
        const planWith = SQ.plan(q, alex.id, lis.id, good);
        G.Sneak.givePass(alex);
        SQ.setRoute(q, alex.id, lis.id, good, 'auto');
        q.at = { mode: 'sail', from: alex.id, to: lis.id, d0: s.day - 40, eta: s.day, cargo: { g: good, q: 100, q0: 100, cost: 1, from: alex.id } };
        const saved = State.serialize();
        U.chance = () => false;
        SQ.daily();
        const saleWith = q.profit + 1;

        Game.state = State.deserialize(saved);
        CB.remodel(2, 'hold');
        const fad = R.sellPrice(lis, good);
        const restored = SQ.get(q.id);
        const planWithout = SQ.plan(restored, alex.id, lis.id, good);
        SQ.daily();
        return { normal, fad, player, planNormal, planWith, planWithout, saleWith, saleWithout: restored.profit + 1 };
      } finally {
        U.chance = chance;
        Game.state = original;
      }
    });
    ok(r.player > r.fad && r.fad > r.normal, '제독의 매각가에는 일반 유행과 음악실 효과가 함께 적용된다');
    ok(r.planWith && r.planWith.revenue > (r.planNormal ? r.planNormal.revenue : 0), '상선대의 예상 매각액에도 일반 유행은 적용된다');
    ok(r.planWith && r.planWithout && r.planWith.revenue === r.planWithout.revenue, '상선대의 매각 예상액은 기함 음악실과 무관하다');
    ok(r.saleWith > 0 && r.saleWith === r.saleWithout, '같은 저장의 상선대 매각액은 기함 음악실과 무관하다 (' + r.saleWith + '닢)');

    // ---------------------------------------------------------------- ④ 항로 · 세월
    r = await page.evaluate(() => {
      const SQ = G.Squads, s = G.Game.state, q = SQ.list()[0];
      const lis = G.CITY_DATA.filter(c => c.name === '리스본')[0], alex = G.CITY_DATA.filter(c => c.name === '알렉산드리아')[0];
      const tun = G.CITY_DATA.filter(c => c.name === '튀니스')[0];
      s.known = Array.from(new Set(s.known.concat([lis.id, alex.id, tun.id])));
      G.Sneak.givePass(alex);
      if (!SQ.setRoute(q, lis.id, alex.id, 'auto', 'auto')) throw new Error('통행증으로 알렉산드리아 항로를 열 수 없다');
      const days = SQ.legDays(q, lis.id, alex.id), risk = SQ.legRisk(q, lis.id, alex.id, days);
      const fame0 = s.player.fameBy ? s.player.fameBy.tr || 0 : 0, purse0 = q.purse, wage = SQ.wage(q);
      const best = SQ.bestGood(lis.id, alex.id);
      const sat0 = JSON.stringify(G.R.market(alex.id));
      G.Game.passDays(300);
      G.Sneak.givePass(alex);
      G.Game.passDays(100);
      return { days, risk, best, trips: q.trips || 0, profit: q.profit || 0, vault: SQ.vault(q.base), fame: (s.player.fameBy.tr || 0) - fame0, fameGiven: q.fameGiven || 0,
        wagesPaid: q.wagesPaid || 0, wage, purse: q.purse, purse0, log: (q.log || []).slice(0, 4).map(e => e.t), at: SQ.statusText(q), marketMoved: JSON.stringify(G.R.market(alex.id)) !== sat0, html: G.Squads.html().length };
    });
    console.log('    편도 ' + r.days + '일 · 습격 ' + Math.round(r.risk * 100) + '% · 가장 남는 물건 ' + r.best + ' · 항해 ' + r.trips + '번 · 남긴 돈 ' + r.profit + ' · 금고 ' + r.vault + ' · 명성 +' + r.fameGiven);
    r.log.forEach(t => console.log('      · ' + t));
    ok(r.days > 5 && r.days < 80 && r.risk > 0 && r.risk < 0.45, '리스본⇄알렉산드리아 편도 ' + r.days + '일, 습격 확률 ' + Math.round(r.risk * 100) + '%');
    ok(r.trips >= 4, '400일 동안 ' + r.trips + '번 항구에 닿았다 — ' + r.at);
    ok(r.wagesPaid >= r.wage * 12, '임금을 달마다 치렀다 (' + r.wagesPaid + '닢)');
    ok(r.profit > 0 && r.vault > 0, '남긴 돈 ' + r.profit + '닢 — 적립금을 넘는 몫 ' + r.vault + '닢이 본부 금고에 쌓였다');
    ok(r.fameGiven >= 1 && r.fame >= r.fameGiven, '교역 명성의 10%가 제독에게 (+' + r.fameGiven + ', 갈래 배수 포함 +' + r.fame + ')');
    ok(r.marketMoved, '사고판 만큼 시장이 움직였다');
    ok(r.html > 50, '수첩에 상선대·해적단 표');

    // ---------------------------------------------------------------- ⑤ 해적단
    r = await page.evaluate(() => {
      const SQ = G.Squads, s = G.Game.state, c = G.CITY_DATA[s.loc.city], R = G.R;
      // 배·부하를 더 들인다
      s.fleet.ships.push(R.newShip('lcaravel', '검은 돛'), R.newShip('caravel', '붉은 매'));
      const more = G.MATES.filter(m => m.y[0] <= 1521 && m.y[1] >= 1523 && G.Frontier.mateReady(m, s.date.y) && !s.mates.some(x => x.id === m.id)).slice(0, 3);
      more.forEach(m => s.mates.push({ id: m.id, role: 'none', loyal: 80 }));
      s.player.gold = 400000;
      const d = G.Lair.data('med'), lon = d.dock[1] + 1, lat = d.dock[0];
      const before = G.Scenes.sea.pirateChance(lon, lat), mRisk0 = SQ.legRisk(SQ.list()[0], SQ.list()[0].route.a, SQ.list()[0].route.b, 20);
      const q = SQ.form(c, 'pirate', s.fleet.ships.slice(1, 4), s.mates.slice(1, 4));
      if (!q) return { fail: SQ.check(c, 'pirate', s.fleet.ships.slice(1, 4), s.mates.slice(1, 4)).why };
      const after = G.Scenes.sea.pirateChance(lon, lat), mRisk1 = SQ.legRisk(SQ.list()[0], SQ.list()[0].route.a, SQ.list()[0].route.b, 20);
      s.arslan = { v: 2, act: 1 };
      const storyRisk = SQ.legRisk(SQ.list()[0], SQ.list()[0].route.a, SQ.list()[0].route.b, 20);
      const storyChance = G.Scenes.sea.pirateChance(lon, lat);
      delete s.arslan;
      const far = G.Scenes.sea.pirateChance(-70, 15), farK = SQ.pirateK(-70, 15);
      const bt0 = s.player.fameBy.bt || 0, v0 = SQ.vault(c.id);
      G.Game.passDays(150);
      return { zone: q.zone, before, after, mRisk0, mRisk1, storyRisk, storyChance, farK, raids: q.raids || 0, profit: q.profit || 0, bt: (s.player.fameBy.bt || 0) - bt0, fameGiven: q.fameGiven || 0, vault: SQ.vault(c.id) - v0, win: SQ.winP(q), log: (q.log || []).slice(0, 2).map(e => e.t) };
    });
    if (r.fail) throw new Error('해적단을 꾸리지 못했다: ' + r.fail);
    r.log.forEach(t => console.log('      · ' + t));
    ok(r.zone === 'med' && Math.abs(r.after / r.before - 0.5) < 0.01 && r.farK === 1, '해적단이 지중해를 돈다 — 그 바다에서 해적을 만날 확률 ' + (r.before * 100).toFixed(1) + '% → ' + (r.after * 100).toFixed(1) + '% (다른 바다는 그대로)');
    ok(r.mRisk1 < r.mRisk0, '지중해를 지나는 우리 상선대의 습격 확률도 준다 (' + Math.round(r.mRisk0 * 100) + '% → ' + Math.round(r.mRisk1 * 100) + '%)');
    ok(r.storyRisk === r.mRisk1 && r.storyChance < r.after, '이야기 초반에는 제독이 만나는 해적만 줄고 파견 상선대의 습격 확률은 유지된다');
    ok(r.raids >= 3 && r.profit > 0, '다섯 달 동안 상선 ' + r.raids + '척을 털고 ' + r.profit + '닢을 남겼다 (이길 확률 ' + Math.round(r.win * 100) + '%)');
    ok(r.fameGiven >= 1 && r.bt >= r.fameGiven, '해적질 명성의 10%가 제독에게 (전투 +' + r.fameGiven + ')');

    // ---------------------------------------------------------------- ⑥ 임금이 바닥나면 · 배가 모자라면
    r = await page.evaluate(() => {
      const SQ = G.Squads, s = G.Game.state, q = SQ.list()[1];
      q.purse = 0; G.Squads.st().vault[q.base] = 0;
      q.mates.forEach(m => { m.loyal = 30; });
      const spare = q.ships.pop();   // 한 척을 잃으면 일을 멈춰 벌이가 없다
      const out = { start: q.mates.length, idle: SQ.problem(q) };
      const notes = []; for (let i = 0; i < 3; i++) notes.push.apply(notes, SQ.newMonth());
      out.left = q.mates.length; out.notes = notes.map(n => n.text).filter(t => /임금|떠났다|닻을/.test(t));
      out.problem = SQ.problem(q);
      q.ships.push(spare);
      return out;
    });
    ok(r.left < r.start && r.notes.some(t => /떠났다/.test(t)), '임금이 바닥나 충성이 떨어지고 부하가 떠났다 (' + r.start + ' → ' + r.left + '명)');
    ok(/배가 [0-2]척뿐/.test(r.idle || '') && r.notes.some(t => /닻을/.test(t)), '배가 3척 아래면 멈추고 닻을 내린다 — ' + r.idle);

    // ---------------------------------------------------------------- ⑦ 바다에서 만난다
    r = await page.evaluate(async () => {
      const SQ = G.Squads, s = G.Game.state, q = SQ.list()[0];
      // 바다로: 지금 그 함대가 있는 자리 곁
      let p = null; for (let i = 0; i < 80 && !p; i++) { G.Game.passDays(1); p = SQ.pos(q); }
      if (!p) return { nopos: true, at: SQ.statusText(q) };
      s.loc = { mode: 'sea', lon: p[0] + 0.8, lat: p[1], heading: 0 };
      const n = SQ.spawn([]);
      const said = []; G.UI.say = async (t, w) => { said.push((w && w.name ? w.name + ': ' : '') + t); };
      await SQ.hail(n);
      return { n: n && { kind: n.kind, hostile: n.hostile, label: n.label, ships: n.ships.length }, fleetSize: q.ships.length, said, far: (s.loc = { mode: 'sea', lon: p[0] + 20, lat: p[1] }, SQ.spawn([])) };
    });
    if (r.nopos) throw new Error('바다 위 자리가 없다: ' + r.at);
    ok(r.n && r.n.kind === 'merchant' && !r.n.hostile && /제독의/.test(r.n.label) && r.n.ships === r.fleetSize, '가까이 가면 「' + (r.n && r.n.label) + '」가 바다에 보인다 (적의 없음)');
    ok(r.said.length && /제독!/.test(r.said[0]), '신호에 선장이 답한다 — ' + (r.said[0] || '').slice(0, 70));
    ok(!r.far, '멀리 있으면 보이지 않는다');

    // ---------------------------------------------------------------- ⑧ 금고 · 해산 · 저장
    r = await page.evaluate(async () => {
      const SQ = G.Squads, s = G.Game.state, c = G.CITY_DATA[G.Lair.data('med').id];
      s.loc = { mode: 'city', city: c.id, lon: c.lon, lat: c.lat };
      const out = {};
      G.Squads.st().vault[c.id] = 12345;
      const g0 = s.player.gold; G.UI.number = async o => o.max;
      // 금고에서 꺼낸다 (창: 꺼낸다 → 닫기)
      let step = 0; G.UI.choose = async (t, o) => { step++; return step === 1 ? 'take' : null; };
      await SQ.manage(c);
      out.took = s.player.gold - g0; out.vaultAfter = SQ.vault(c.id);
      // 저장·불러오기
      const json = G.State.serialize();
      const back = JSON.parse(json);
      const fleets = SQ.list();
      out.saved = back.squads && back.squads.list.length === 2 && back.squads.list.every((q, i) => q.ships.length === fleets[i].ships.length);
      // 해산
      const q = SQ.list()[0], ids = q.mates.map(m => m.id), nships = s.fleet.ships.length, purse = q.purse;
      out.squadSize = q.ships.length;
      const res = SQ.disband(q);
      out.res = res; out.back = ids.every(id => s.mates.some(m => m.id === id)); out.fleet = s.fleet.ships.length - nships;
      out.dock = G.Dock.list(c.id).length; out.ready = ids.every(id => !SQ.has(id)); out.vault = SQ.vault(c.id); out.purse = purse;
      out.left = SQ.list().length;
      return out;
    });
    ok(r.took === 12345 && r.vaultAfter === 0, '본부 금고에서 금화 12,345닢을 꺼냈다');
    ok(r.saved, '저장에 상선대·해적단이 남는다');
    ok(r.back && r.ready && r.left === 1, '해산: 부하 ' + r.res.mates.length + '명이 제독 곁으로 돌아왔다');
    ok(r.res.toFleet.length + r.res.toDock.length === r.squadSize && r.fleet === r.res.toFleet.length, '배 ' + r.squadSize + '척 → 함대 ' + r.res.toFleet.length + '척 · 도크 ' + r.res.toDock.length + '척');
    ok(r.vault >= r.purse, '적립금(과 실은 짐 값)이 본부 금고로 — ' + r.vault + '닢');

    // ---------------------------------------------------------------- 편성·해산 시 선원 보존과 도크 한도
    r = await page.evaluate(async () => {
      const { Game, State, Squads: SQ, Dock, R, UI } = G;
      const original = Game.state, restoreUI = { choose: UI.choose, number: UI.number, window: UI.window, alert: UI.alert, confirm: UI.confirm };
      const out = {};
      try {
        let s = Game.state = State.deserialize(State.serialize());
        const c = G.CITY_DATA[s.loc.city];
        s.squads = { seq: 0, list: [], vault: {} }; // 대기 선원 기록이 없는 옛 저장
        s.moored[c.id] = [];
        const ship = i => R.newShip('caravel', '시험 카라벨 ' + i);
        s.fleet.ships = [0, 1, 2, 3].map(ship);
        s.fleet.crew = 200;
        s.fleet.food = s.fleet.water = 10;
        s.player.gold = 1000000;
        const chosen = s.fleet.ships.slice(1), mates = s.mates.slice(-3), pre = SQ.check(c, 'merchant', chosen, mates);
        const old = SQ.waitingCrew(c.id) === 0;
        const q = SQ.form(c, 'merchant', chosen, mates);
        out.formed = old && pre.ok && pre.crewLeft === 50 && pre.crewFromFleet === 36 && pre.crewToWaiting === 114 &&
          !pre.crewFromWaiting && !pre.crewHired && s.fleet.crew === 50 && q.crew === 36 && SQ.waitingCrew(c.id) === 114;
        out.replay = SQ.form(c, 'merchant', chosen, mates) === null;
        s = Game.state = State.deserialize(State.serialize());
        const saved = SQ.get(q.id);
        out.saved = saved.crew === 36 && SQ.waitingCrew(c.id) === 114;
        const returned = SQ.disband(saved);
        out.returned = returned.crewToFleet === 36 && returned.crewToWaiting === 0 && s.fleet.ships.length === 4 && s.fleet.crew === 86;
        let opened = false, limit;
        UI.choose = async (title, opts) => {
          if (opened) return null;
          opened = true;
          return opts.some(o => o.value === 'board' && !o.disabled && /114명/.test(o.right)) ? 'board' : null;
        };
        UI.number = async o => { limit = o.max; return o.max; };
        await SQ.manage(c);
        out.boarded = limit === 114 && s.fleet.crew === 200 && SQ.waitingCrew(c.id) === 0;

        const pirate = SQ.form(c, 'pirate', s.fleet.ships.slice(1), s.mates.filter(m => mates.some(mm => mm.id === m.id)));
        for (let i = 4; s.fleet.ships.length < G.MAX_SHIPS; i++) s.fleet.ships.push(ship(i));
        s.fleet.crew = R.crewMax();
        for (let i = 0; i < 3; i++) Dock.put(c, ship(3 + G.MAX_SHIPS + i));
        pirate.crew = 31; // 이미 잃은 선원은 해산으로 돌아오지 않는다.
        pirate.at.cargo = { q: 2, q0: 4, cost: 1000 };
        const moneyBefore = SQ.vault(c.id), waitingBefore = SQ.waitingCrew(c.id), crewBefore = s.fleet.crew;
        const purse = pirate.purse, assigned = pirate.mates.map(m => m.id);
        const before = State.serialize();
        out.blocked = SQ.disband(pirate) === null && State.serialize() === before;
        let notified = false, confirmed = false, tried = false;
        UI.window = () => ({ result: Promise.resolve(tried ? null : (tried = true, 'disband')) });
        UI.alert = async html => { notified = /3척분 모자랍니다/.test(html) && /본부 도크 빈자리 0척/.test(html); };
        UI.confirm = async () => { confirmed = true; return true; };
        await SQ.detail(c, pirate);
        out.warned = notified && !confirmed && State.serialize() === before;

        Dock.take(c, 2);
        out.partlyBlocked = SQ.disband(pirate) === null && Dock.list(c).length === 2 && SQ.get(pirate.id) === pirate;
        Dock.take(c, 1); Dock.take(c, 0);
        const docked = SQ.disband(pirate);
        out.docked = docked.toFleet.length === 0 && docked.toDock.length === 3 && Dock.full(c) && Dock.list(c).every(sh => sh.dockDay === s.day);
        out.restored = s.fleet.crew === crewBefore && docked.crewToWaiting === 31 && SQ.waitingCrew(c.id) === waitingBefore + 31 &&
          SQ.vault(c.id) === moneyBefore + purse + 500 && !SQ.get(pirate.id) && assigned.every(id => s.mates.some(m => m.id === id)) &&
          SQ.disband(pirate) === null;

        const fromDock = Dock.list(c).slice(), backMates = s.mates.filter(m => assigned.includes(m.id));
        const again = SQ.check(c, 'merchant', fromDock, backMates);
        const merchant = SQ.form(c, 'merchant', fromDock, backMates);
        out.reused = again.crewFromWaiting === 36 && again.crewHired === 0 && merchant.crew === 36 &&
          s.fleet.crew === crewBefore && SQ.waitingCrew(c.id) === waitingBefore + 31 - 36 && Dock.list(c).length === 0;
        s.fleet.ships.pop();
        s.fleet.crew = R.crewMax();
        const split = SQ.disband(merchant);
        out.split = split.toFleet.length === 1 && split.toDock.length === 2 && split.crewToFleet === 36 && split.crewToWaiting === 0;
        return out;
      } finally {
        Game.state = original;
        Object.assign(UI, restoreUI);
      }
    });
    ok(r.formed && r.replay && r.saved, '200명 편성 → 제독 함대 50명 · 상선대 36명 · 본부 대기 114명. 저장과 중복 편성 확인');
    ok(r.returned && r.boarded, '상선대 해산으로 36명 복귀, 본부 메뉴에서 114명을 다시 태워 200명 복원');
    ok(r.blocked && r.warned && r.partlyBlocked, '함대와 본부 도크에 배 3척을 둘 수 없으면 부족한 자리를 안내하고 상태를 보존한다');
    ok(r.docked && r.restored, '도크 3자리를 비우자 해산 성공. 배 3척·생존 선원 31명·부하·적립금과 짐 값 반환');
    ok(r.reused && r.split, '본부 대기 선원을 새 편성에 우선 배치하고 해산 시 배를 함대 1척·도크 2척으로 나눈다');

    // ---------------------------------------------------------------- 항구 제한과 헌신 급료
    r = await page.evaluate(async () => {
      const { Game, State, Squads: SQ, R, U, UI } = G;
      const original = Game.state, chance = U.chance, choose = UI.choose, win = UI.window;
      const requireCheck = (v, msg) => { if (!v) throw new Error(msg); };
      const out = {};
      try {
        let s = Game.state = State.deserialize(State.serialize());
        const base = G.CITY_DATA[s.loc.city], home = G.CITY_DATA[s.player.home];
        const ny = G.CITY_DATA.find(c => c && c.name === '뉴욕');
        const old = G.CITY_DATA.find(c => c && c.name === '뉴암스테르담');
        const xm = G.CITY_DATA.find(c => c && c.name === '하문');
        const macao = G.CITY_DATA.find(c => c && c.name === '오문');
        s.squads = { seq: 0, list: [], vault: {} };
        s.player.gold = 1000000;
        s.date = { y: 1580, m: 1, d: 1 };
        s.fleet.food = s.fleet.water = 10;
        const ships = [0, 1, 2, 3].map(i => R.newShip('caravel', '시험선 ' + i));
        s.fleet.ships = ships;
        const tycho = G.MATES.find(m => m.name === '튀코 브라헤');
        const loyal = { id: tycho.id, role: 'none', devoted: true, loyal: 100 };
        const mates = [loyal].concat(s.mates.filter(m => m.id !== tycho.id).slice(-2));
        s.mates = s.mates.filter(m => m.id !== tycho.id).concat([loyal]);
        const initialWage = R.mateWage(tycho.id), quote = SQ.check(base, 'merchant', ships.slice(1), mates);
        let q = SQ.form(base, 'merchant', ships.slice(1), mates);
        requireCheck(q && q.mates[0].devoted, '헌신 동료 편성 실패');
        out.quote = quote.wage;
        out.equal = initialWage < R.mateWage(tycho.id) && R.mateWage(tycho.id, q.mates[0]) === initialWage &&
          SQ.wage(q) === quote.wage && q.purse === quote.need && q.purse === SQ.reserve(q);
        const purse = q.purse;
        SQ.newMonth();
        out.paid = q.purse === purse - quote.wage && q.wagesPaid === quote.wage;
        s = Game.state = State.deserialize(State.serialize());
        q = SQ.get(q.id);
        s.date = { y: 1600, m: 1, d: 1 };
        const beforeRaise = q.purse, raised = SQ.wage(q);
        const notice = SQ.newMonth();
        out.raised = raised;
        out.price = raised > quote.wage && q.purse === beforeRaise - raised && notice.some(n =>
          n.text.includes('이번 달 임금 ' + U.num(raised) + '닢') && n.text.includes('적립금으로 ' + Math.floor(q.purse / raised) + '달 치'));

        U.chance = () => false;
        s.date = { y: 1663, m: 12, d: 1 };
        requireCheck(SQ.setRoute(q, home.id, old.id, 'auto', 'auto'), '폐항 전 뉴암스테르담 항로를 열 수 없다');
        q.at = { mode: 'port', city: home.id, since: s.day - G.BALANCE.squads.portDays };
        SQ.daily();
        requireCheck(q.at.mode === 'sail' && q.at.to === old.id, '폐항 전 뉴암스테르담으로 출항하지 못했다');
        const cargo = { g: 'wine', q: 40, q0: 40, cost: 50, from: home.id };
        q.at.cargo = { ...cargo };
        s.date = { y: 1664, m: 1, d: 1 };
        s.day = q.at.eta;
        const marketBefore = JSON.stringify(R.market(old.id)), purseBefore = q.purse;
        const diversion = SQ.daily();
        const safe = G.CITY_DATA[q.at.to];
        requireCheck(q.at.diverting && safe && safe.id !== old.id, '폐항한 뉴암스테르담 대신 피항하지 않았다');
        out.diverted = safe.name;
        out.oldClosed = !R.cityExists(old) && !SQ.setRoute(q, home.id, old.id, 'auto', 'auto') &&
          !G.Scenes.city.entryCheck(safe) && q.purse === purseBefore && JSON.stringify(q.at.cargo) === JSON.stringify(cargo) &&
          !q.trips && JSON.stringify(R.market(old.id)) === marketBefore &&
          diversion.some(n => /뉴욕으로 항로 변경 가능/.test(n.text));
        s = Game.state = State.deserialize(State.serialize());
        q = SQ.get(q.id);
        s.day = q.at.eta;
        const safeMarket = JSON.stringify(R.market(safe.id));
        SQ.daily();
        out.sheltered = q.at.mode === 'port' && q.at.city === safe.id && q.at.sheltered &&
          JSON.stringify(q.at.cargo) === JSON.stringify(cargo) && JSON.stringify(R.market(safe.id)) === safeMarket && !q.trips;
        s.day += G.BALANCE.squads.portDays;
        const wait = SQ.daily();
        out.wait = q.at.mode === 'port' && q.at.city === safe.id && q.purse === purseBefore &&
          wait.some(n => /출항 대기.*뉴암스테르담/.test(n.text)) && !SQ.daily().some(n => /출항 대기/.test(n.text));
        let picked = false;
        UI.window = o => {
          if (picked) return { result: Promise.resolve(null) };
          picked = true;
          const option = o.buttons.find(b => /뉴욕 항로로/.test(b.label));
          return { result: Promise.resolve(option ? option.value : null) };
        };
        await SQ.detail(base, q);
        out.replaced = q.route.b === ny.id;
        SQ.daily();
        if (q.at.mode === 'sail') { s.day = q.at.eta; SQ.daily(); }
        out.sold = q.at.mode === 'port' && q.at.city === ny.id && !q.at.cargo && q.trips === 1 &&
          (q.profit || 0) > 0 && JSON.stringify(s.market[old.id]) === marketBefore;

        const enemy = G.Rel.cityPower(ny), mine = G.Rel.mine();
        G.Rel.set(mine, enemy, -100);
        requireCheck(!G.Scenes.city.entryCheck(ny) && G.Rel.embargo(ny), '뉴욕 교역 금지 재현 실패');
        q.at = { mode: 'sail', from: home.id, to: ny.id, d0: s.day - 10, eta: s.day, cargo: { ...cargo } };
        const nyMarket = JSON.stringify(R.market(ny.id));
        SQ.daily();
        out.embargo = !SQ.setRoute(q, home.id, ny.id, 'auto', 'auto') && q.at.mode === 'port' && q.at.city === ny.id &&
          JSON.stringify(q.at.cargo) === JSON.stringify(cargo) && JSON.stringify(s.market[ny.id]) === nyMarket && q.trips === 1;

        s.known.push(old.id, xm.id, macao.id);
        const beforeRoute = q.route;
        out.xmBlocked = G.Scenes.city.entryCheck(xm)?.reason === 'closed' &&
          !SQ.setRoute(q, macao.id, xm.id, 'auto', 'auto') && q.route === beforeRoute;
        UI.choose = async (title, opts) => {
          out.picker = opts.some(o => o.value === macao.id) && !opts.some(o => o.value === xm.id || o.value === old.id);
          return null;
        };
        await SQ.routeWin(q);
        G.Sneak.givePass(xm);
        out.pass = SQ.setRoute(q, macao.id, xm.id, 'auto', 'auto');
        requireCheck(out.pass, '통행증이 있어도 하문 항로를 열 수 없다');
        q.at = { mode: 'port', city: macao.id, since: s.day - G.BALANCE.squads.portDays };
        s.flags['passD' + xm.id] = s.day - G.BALANCE.sneak.passDays - 1;
        const marketMacao = JSON.stringify(R.market(macao.id)), money = q.purse;
        SQ.daily();
        out.departure = q.at.mode === 'port' && q.at.city === macao.id && q.purse === money &&
          JSON.stringify(R.market(macao.id)) === marketMacao;
        G.Sneak.givePass(xm);
        SQ.daily();
        requireCheck(q.at.mode === 'sail' && q.at.to === xm.id, '통행 허가를 갱신해도 하문으로 출항하지 못했다');
        q.at.cargo = { ...cargo };
        s.day = q.at.eta;
        s.flags['passD' + xm.id] = s.day - G.BALANCE.sneak.passDays - 1;
        const marketXm = JSON.stringify(R.market(xm.id));
        SQ.daily();
        out.xmDiverted = q.at.diverting && q.at.to !== xm.id && JSON.stringify(q.at.cargo) === JSON.stringify(cargo) &&
          JSON.stringify(R.market(xm.id)) === marketXm;
        return out;
      } finally {
        Game.state = original;
        U.chance = chance;
        Object.assign(UI, { window: win, choose });
      }
    });
    ok(r.equal && r.paid, '튀코 브라헤의 헌신 급료로 편성 견적·10년치 적립금·첫 달 차감이 일치한다 (월 ' + r.quote + '닢)');
    ok(r.price, '물가 변동을 반영해 달 임금 ' + r.raised + '닢을 차감하고 남은 지급 가능 기간을 알린다');
    ok(r.oldClosed && r.sheltered && r.wait, '1664년 뉴암스테르담 폐항 → ' + r.diverted + ' 피항, 저장과 불러오기 뒤에도 화물 40통 보존');
    ok(r.replaced && r.sold, '뉴욕 항로 변경 제안을 수락한 뒤 보관한 화물을 뉴욕에서 매각한다');
    ok(r.embargo, '입항은 허용되지만 교역이 금지된 뉴욕에서는 화물을 싣고 대기한다');
    ok(r.xmBlocked && r.picker && r.pass && r.departure && r.xmDiverted, '하문은 통행 허가로만 항로에 넣을 수 있고, 출항·도착 시 만료를 확인한다');

    // ---------------------------------------------------------------- ⑨ 실제 창
    await page.evaluate(() => { Object.assign(G.UI, window.__ui); const s = G.Game.state; s.player.gold = 400000; s.fleet.food = 10; s.fleet.water = 10; });
    // 해적 본부에 들어가 본다
    await page.evaluate(() => { const s = G.Game.state, c = G.CITY_DATA[s.loc.city]; G.Game.go('city', { city: c.id }); });
    await page.waitForTimeout(1500);
    // 창을 하나씩 닫는다
    for (let i = 0; i < 12; i++) { const n = await page.evaluate(() => { const b = [...document.querySelectorAll('.modal-back')].pop(); if (!b) return 0; const btn = b.querySelector('.foot .btn.navy, .foot .btn, .askrow button'); if (btn) btn.click(); else b.click(); return 1; }); if (!n) break; await page.waitForTimeout(300); }
    const opened = page.evaluate(() => G.Squads.manage(G.CITY_DATA[G.Game.state.loc.city]));
    await page.waitForSelector('.modal-back .choice', { timeout: 5000 });
    if (SHOT) await page.screenshot({ path: path.join(SHOT, 'squads_manage.png') });
    const labels = await page.evaluate(() => [...document.querySelectorAll('.modal-back .choice')].map(d => d.innerText.replace(/\s+/g, ' ')));
    ok(labels.some(l => /새 상선대/.test(l)) && labels.some(l => /새 해적단/.test(l)) && labels.some(l => /금고/.test(l)), '본부 창: ' + labels.slice(0, 5).join(' | '));
    await page.evaluate(() => { [...document.querySelectorAll('.modal-back .choice')].find(d => /새 상선대/.test(d.innerText)).click(); });
    await page.waitForSelector('.modal-back input[data-s]', { timeout: 5000 });
    const form = await page.evaluate(() => {
      const w = [...document.querySelectorAll('.modal-back')].pop(), ok = [...w.querySelectorAll('.foot .btn')].find(b => /꾸린다/.test(b.innerText));
      const out = { ships: w.querySelectorAll('input[data-s]').length, mates: w.querySelectorAll('input[data-m]').length, disabled0: ok.disabled };
      [...w.querySelectorAll('input[data-s]')].slice(0, 3).forEach(el => { el.checked = true; el.onchange(); });
      out.disabled1 = ok.disabled;
      [...w.querySelectorAll('input[data-m]')].slice(0, 3).forEach(el => { el.checked = true; el.onchange(); });
      out.disabled2 = ok.disabled; out.sum = w.querySelector('.sq-sum').innerText;
      return out;
    });
    if (SHOT) await page.screenshot({ path: path.join(SHOT, 'squads_form.png') });
    ok(form.ships >= 3 && form.disabled0 && form.disabled1 && !form.disabled2, '꾸리기 창: 배 ' + form.ships + '척·부하 ' + form.mates + '명 가운데 고른다 — 배 3·부하 3을 고르면 「꾸린다」가 켜진다');
    ok(/제독 함대에 \d+명 남음/.test(form.sum) && /상선대에 \d+명/.test(form.sum) && /본부에 내려 대기 \d+명/.test(form.sum), '편성 창에서 함대·상선대·본부의 선원 배치를 확인할 수 있다');
    console.log('      ' + form.sum.replace(/\n/g, ' / '));
    await page.evaluate(() => { const w = [...document.querySelectorAll('.modal-back')].pop(); [...w.querySelectorAll('.foot .btn')].find(b => /꾸린다/.test(b.innerText)).click(); });
    // 부관 확인창이 뜨면 「꾸린다」
    await page.waitForTimeout(500);
    await page.evaluate(() => { const w = [...document.querySelectorAll('.modal-back')].pop(); const b = w && [...w.querySelectorAll('.foot .btn')].find(x => /꾸린다/.test(x.innerText) && !w.querySelector('input[data-s]')); if (b) b.click(); });
    // 항로: 출발 → 도착 → 가는 짐 → 오는 짐 (맨 위 것을 고른다)
    for (let i = 0; i < 4; i++) {
      await page.waitForFunction(() => { const w = [...document.querySelectorAll('.modal-back')].pop(); return w && w.querySelector('.choice') && /항구|물건/.test(w.querySelector('.title').innerText); }, null, { timeout: 5000 });
      if (SHOT && i === 2) await page.screenshot({ path: path.join(SHOT, 'squads_goods.png') });
      await page.evaluate(() => { const w = [...document.querySelectorAll('.modal-back')].pop(); w.querySelector('.choice:not(.dis)').click(); });
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(400);
    r = await page.evaluate(() => { const q = G.Squads.list().filter(q => q.kind === 'merchant').pop(); return { route: q && q.route, name: q && q.name, n: G.Squads.list().length }; });
    ok(r.route && r.route.a != null && r.route.b != null && r.route.a !== r.route.b, '창으로 꾸린 「' + r.name + '」에 항로가 정해졌다');
    // 본부 창을 닫는다
    await page.evaluate(() => { const w = [...document.querySelectorAll('.modal-back')].pop(); if (w) { const x = w.querySelector('.title .x'); if (x) x.click(); } });
    await opened.catch(() => {});
    // ---------------------------------------------------------------- 회사 이사 개인 상선대
    r = await page.evaluate(() => {
      const { Game, State, Company: CO, Squads: SQ, R } = G;
      window.__beforeCompanySquads = Game.state;
      const s = Game.state = State.deserialize(State.serialize());
      const co = G.COMPANY.eic, c = G.CITY_DATA[co.hq], menu = () => G.Scenes.city.B.company.menu(c, co.id).some(it => it.label === '개인 상선대');
      s.date = { y: 1650, m: 3, d: 1 };
      s.loc = { mode: 'city', city: c.id, lon: c.lon, lat: c.lat };
      s.player.gold = 1000000; s.player.fame = 3000;
      s.squads = { seq: 0, list: [], vault: { [c.id]: 1234 }, crewWaiting: { [c.id]: 7 } };
      s.fleet.ships = [0, 1, 2, 3].map(i => R.newShip('caravel', '런던 시험선 ' + i));
      s.fleet.crew = 200; s.fleet.food = s.fleet.water = 10;
      s.mates.forEach(m => { m.role = 'none'; });
      const ships = s.fleet.ships.slice(1), mates = s.mates.slice(0, 3);
      const outsider = !menu(), joined = CO.join(co);
      const board = CO.state(), needs = CO.perk(3);
      board.merit = needs.merit; board.shares[co.id] = needs.shares;
      CO.promote();
      const captain = CO.rank(co) === 2 && !menu() && SQ.form(c, 'merchant', ships, mates, null, co.id) === null;
      CO.promote();
      const director = CO.rank(co) === 3 && menu() && SQ.check(c, 'merchant', ships, mates, co.id).ok;
      const exclusive = !SQ.menuItem(c, 'lev') && !SQ.check(G.CITY_DATA[0], 'merchant', ships, mates, co.id).ok &&
        !SQ.check(c, 'pirate', ships, mates, co.id).ok;
      return { outsider, joined, captain, director, exclusive };
    });
    ok(r.outsider && r.joined && r.captain && r.director, '동인도 회사 선장까지 개인 상선대를 편성할 수 없고, 이사로 승진하면 회사 본부에 메뉴가 열린다');
    ok(r.exclusive, '이사의 권한은 소속 회사 본부의 상선대 편성에만 적용된다');

    const companyWindow = page.evaluate(() => G.Scenes.city.B.company.menu(G.CITY_DATA[G.COMPANY.eic.hq], 'eic')
      .find(it => it.label === '개인 상선대').onClick());
    await page.locator('.modal-back .choice', { hasText: '새 상선대' }).click({ timeout: 5000 });
    await page.waitForSelector('.modal-back input[data-s]', { timeout: 5000 });
    await page.evaluate(() => {
      const w = [...document.querySelectorAll('.modal-back')].pop();
      for (const selector of ['input[data-s]', 'input[data-m]']) {
        [...w.querySelectorAll(selector)].slice(0, 3).forEach(el => { el.checked = true; el.onchange(); });
      }
      [...w.querySelectorAll('.foot .btn')].find(b => /꾸린다/.test(b.innerText)).click();
    });
    await page.waitForFunction(() => G.Squads.list(G.COMPANY.eic.hq, 'eic').length === 1 &&
      /출발 항구/.test([...document.querySelectorAll('.modal-back .title')].pop()?.textContent || ''), null, { timeout: 5000 });
    await page.locator('.modal-back .title .x').last().click();
    await page.waitForFunction(() => /개인 상선대/.test([...document.querySelectorAll('.modal-back .title')].pop()?.textContent || ''), null, { timeout: 5000 });
    await page.locator('.modal-back .title .x').last().click();
    await companyWindow;

    r = await page.evaluate(async () => {
      const { Game, State, Company: CO, Squads: SQ, UI } = G;
      const picks = { choose: UI.choose, number: UI.number };
      try {
        const s = Game.state = State.deserialize(State.serialize()), co = G.COMPANY.eic, c = G.CITY_DATA[co.hq];
        const q = SQ.list(c.id, co.id)[0], w = SQ.wage(q), out = {};
        out.saved = q.company === co.id && q.base === c.id && q.kind === 'merchant' && q.ships.length === 3 &&
          SQ.waitingCrew(c.id, co.id) === 114 && SQ.waitingCrew(c.id) === 7 &&
          !SQ.list(c.id, 'lev').length && !SQ.list(c.id).length && !SQ.vault(c.id, co.id);
        SQ.st().vault['company:lev'] = 4321;
        q.purse = SQ.reserve(q) + w + 5000;
        const report = SQ.newMonth();
        out.vault = SQ.vault(c.id, co.id) === 5000 && SQ.vault(c.id) === 1234 && SQ.vault(c.id, 'lev') === 4321 &&
          report.some(m => m.text.includes(co.hqName + ' 금고에 금화 5,000닢'));
        q.purse = 0;
        SQ.newMonth();
        out.wage = SQ.vault(c.id, co.id) === 5000 - w && SQ.vault(c.id, 'lev') === 4321;
        const balance = SQ.vault(c.id, co.id);
        CO.leave();
        out.retained = SQ.list(c.id, co.id).includes(q) && SQ.menuItem(c, co.id) && !SQ.base(c, co.id).canForm &&
          /이사 이상/.test(SQ.check(c, 'merchant', q.ships, q.mates, co.id).why);
        const back = SQ.disband(q), gold = s.player.gold;
        let step = 0;
        UI.choose = async (title, opts) => (++step === 1 && opts.some(o => o.value === 'take' && !o.disabled)) ? 'take' : null;
        UI.number = async o => o.max;
        await SQ.manage(c, co.id);
        out.recovered = back.toFleet.length === 3 && s.player.gold === gold + balance &&
          SQ.vault(c.id, co.id) === 0 && SQ.vault(c.id) === 1234 && SQ.vault(c.id, 'lev') === 4321;
        return out;
      } finally {
        Game.state = window.__beforeCompanySquads;
        delete window.__beforeCompanySquads;
        Object.assign(UI, picks);
      }
    });
    ok(r.saved, '회사 본부 창에서 편성한 함대와 대기 선원이 저장·불러오기 뒤에도 해당 회사에 속한다');
    ok(r.vault && r.wage, '런던의 다른 회사·도시 장부와 개인 상선대의 수익 및 급료를 따로 처리한다');
    ok(r.retained && r.recovered, '탈퇴 후 새 편성은 막히고, 보유 상선대 해산과 금고 인출은 가능하다');

    if (SHOT) {
      await page.evaluate(() => { const q = G.Squads.list().filter(q => q.kind === 'merchant').pop(); G.Squads.detail(G.CITY_DATA[q.base], q); });
      await page.waitForTimeout(400); await page.screenshot({ path: path.join(SHOT, 'squads_detail.png') });
    }

    ok(errors.length === 0, '콘솔 오류 0' + (errors.length ? ' — ' + errors.slice(0, 4).join(' | ') : ''));
    console.log('squads_smoke 통과');
  } finally { await browser.close(); }
})().catch(e => { console.error('실패:', e.message); process.exit(1); });
