/* 조선소 「같은 배 짓기」·「값 깎기」와 발견 카드의 위키 출처 (2026-12-17 사용자 요청 · 카페 제안 #263 · 오류 제보 #266)
   node tests/shipyard_copy_haggle_smoke.cjs   (Playwright 브라우저가 없으면 BROWSER_EXE=설치된 Chrome 경로)
   · 위키백과 출처는 위키 글로 다시 쓴 설명이 있을 때만 — 파르테논 신전 카드에는 붙지 않는다 · 사진 출처 줄은 카드에 없고 도감에만
   · 「구입」으로 산 배에 지은 곳(sh.built)을 적고, 옛 배는 일지로 찾는다
   · 지은 도시에서 같은 배를 개조까지 한꺼번에: 목재·포문·대포·포탄·돛·문양·색·삭구·창고·선수상이 같고, 값 = 계획 합계, 공사 날 = 창고 날
   · 소지품으로 단 선수상(유물·희귀)은 달지 않는다 · 이 조선소에서 짓지 않는 배는 고를 수 없다
   · 값 깎기: 성공하면 이번 입항 동안 배값·개조비·돛 작업비가 싸지고, 떼어낸 대포를 사들이는 값은 그대로 · 다른 도시·다음 입항에는 없다 */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
let passed = 0;
function ok(v, msg) { if (!v) throw new Error(msg); passed++; console.log('  ✓ ' + msg); }
(async function () {
  const opt = { args: ['--no-sandbox', '--allow-file-access-from-files'] };
  if (process.env.BROWSER_EXE) opt.executablePath = process.env.BROWSER_EXE;
  const browser = await chromium.launch(opt);
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href);
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 120000 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      G.State.newGame({ name: '시험', nation: 'PT', job: 'trader', age: 24, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      const s = G.Game.state, R = G.R, UI = G.UI, CB = G.Cabins, SH = G.Ships, C = G.Scenes.city, Y = C.B.shipyard, out = {};
      const said = [];
      C.say = async (w, t) => { said.push(String(t)); }; C.mate = async (t) => { said.push(String(t)); }; C.me = async (t) => { said.push('ME:' + t); };
      UI.say = async (t) => { said.push('PU:' + t); }; UI.fade = async (fn) => fn && fn(); UI.toast = (t) => said.push('T:' + t);
      const oldWin = UI.window;
      s.player.gold = 900000; s.fleet.cargo = {}; s.fleet.food = 0; s.fleet.water = 0; s.fleet.mat = 0;
      const c = G.CITY_DATA[0]; s.date.y = 1531; s.loc.city = c.id; s.yardHag = null;
      out.city = c.name;

      // 1) 위키 출처
      const SC = G.Scenes;
      out.parth = SC.realCredit(G.DISC.parthenon.real);
      const withText = Object.keys(G.DISC).map(k => G.DISC[k]).filter(d => d.real && d.real.wiki && SC.realText(d.real))[0];
      out.withText = withText ? { id: withText.id, credit: SC.realCredit(withText.real) } : null;

      // 2) 구입: 지은 곳을 적는다
      Y.shipHelp = async () => 'buy';
      UI.window = (o) => {
        const w = { result: Promise.resolve('pick'), close() {}, content: document.createElement('div'), el: document.createElement('div') };
        if (o.summary && o.summary.action) queueMicrotask(() => o.summary.action.run({ dataset: { id: 'galleon' } }));
        return w;
      };
      UI.choose = async (t) => /쓸 목재/.test(t) ? 0 : null; UI.confirm = async () => true; UI.prompt = async () => '원본';
      await Y.buy(c);
      UI.window = oldWin;
      const src = s.fleet.ships.filter(x => x.name === '원본')[0];
      out.bought = src ? { type: src.type, built: src.built, paid: src.paidPrice } : null;

      // 원본을 개조한다: 삭구(할 수 있는 데까지) · 포문 · 대포 · 포탄 · 돛 · 문양 · 색 · 창고 · 선수상
      const gun = G.CANNONS.filter(g => g.id !== 'saker' && Y.gunOk(c, g)).sort((a, b) => b.lv - a.lv)[0];
      const fig = G.FIGUREHEADS.filter(f => !f.rare && !f.relic && (f.lv || 1) <= SH.tech(c))[0];
      const design = G.SAIL_DESIGNS.filter(d => d.group !== 'plain')[0];
      UI.choose = async (t) => /삭구 일괄/.test(t) ? 'max' : null; UI.confirm = async () => true;
      await Y._batch.rig(c, [src]);
      src.ports = G.SHIP.galleon.ports;
      src.guns = { type: gun.id, n: src.ports, ammo: 'chain' in G.NAVAL_AMMO ? 'chain' : Object.keys(G.NAVAL_AMMO)[1] };
      src.sails = src.sails.map((k, i) => i === 0 ? (k === 'lat' ? 'sq' : 'lat') : k);
      src.sailDesign = design.id; src.sailColor = '#aa3322';
      CB.setStore(src, 3); src.fig = fig.id;
      out.src = { rig: src.rig, cap: src.cap, gun: gun.id, fig: fig.id, design: design.id, sails: src.sails.join(',') };

      // 소지품으로 단 선수상을 단 배 · 이 조선소에서 짓지 않는 배 · 일지로만 지은 곳을 아는 옛 배
      const relicFig = G.FIGUREHEADS.filter(f => f.rare || f.relic)[0];
      const relicShip = R.newShip('galleon', '유물배', src.wood); relicShip.built = c.id; relicShip.fig = relicFig.id; s.fleet.ships.push(relicShip);
      const junk = R.newShip('junk', '정크'); junk.built = c.id; G.Dock.put(c, junk);
      const old = R.newShip('carrack', '옛배', src.wood); G.Dock.put(c, old);
      G.State.log(c.name + '에서 참나무로 지은 ' + G.SHIP.carrack.name + ' 옛배호를 샀다.');
      out.sources = Y.copySources(c).map(x => x.name);
      out.oldBuilt = old.built;
      const pRelic = Y._copyPlan(c, relicShip), pJunk = Y._copyPlan(c, junk);
      out.relic = { fig: pRelic.proto.fig, notes: pRelic.notes.join(' / ') };
      out.junkLock = pJunk.lock || '';
      out.menu = Y.menu(c).map(m => m.label + '|' + (m.sub || ''));

      // 3) 같은 배 두 척
      const P = Y._copyPlan(c, src);
      out.plan = { each: P.each, days: P.days, lines: P.lines.map(l => l.name + ':' + l.cost), notes: P.notes };
      const g0 = s.player.gold, d0 = s.day;
      let chooseOpts = null, numInfo = '', confirmHtml = '';
      UI.choose = async (t, opts) => { if (/같은 배 짓기/.test(t)) { chooseOpts = opts; return opts.findIndex(o => /원본/.test(o.label)); } return null; };
      UI.number = async (o) => { numInfo = o.info(2); return 2; };
      UI.window = (o) => { confirmHtml = o.html; return { result: Promise.resolve(true), close() {}, content: document.createElement('div'), el: document.createElement('div') }; };
      UI.prompt = async () => '쌍둥이';
      await Y.copy(c);
      UI.window = oldWin;
      out.chooseOpts = chooseOpts ? chooseOpts.map(o => o.label + '|' + o.right + '|' + (o.disabled ? 'off' : 'on')) : [];
      out.numInfo = numInfo; out.confirmHtml = confirmHtml;
      out.paid = g0 - s.player.gold; out.days = s.day - d0;
      const all = s.fleet.ships.concat(G.Dock.list(c));
      const twins = all.filter(x => /^쌍둥이 [12]$/.test(x.name));
      const spec = x => JSON.stringify({ type: x.type, wood: x.wood, maxHp: x.maxHp, ports: x.ports, guns: x.guns, sails: x.sails, shape: x.sailShape || null, design: x.sailDesign || null, color: x.sailColor || null, rig: x.rig || 0, cap: x.cap, store: CB.storeCount(x), fig: x.fig || null });
      out.srcSpec = spec(src); out.twinSpecs = twins.map(spec); out.twinBuilt = twins.map(x => x.built); out.twinNames = twins.map(x => x.name);

      // 4) 값 깎기
      s.portVisit = (s.portVisit || 0) + 1; s.day++; s.yardHag = null;
      const p0 = Y.priceOf(c, 'galleon'), rig0 = Y._copyPlan(c, src).each, q0 = G.SailDesign.quote(c, src, { sailShape: 'native', sailDesign: 'plain', sailColor: '#112233' }).total;
      const refund0 = Y._batch.gunCost(relicShip, 'saker', 0), store0 = s.player.gold;
      const chance = G.U.chance; G.U.chance = () => true;
      await Y.haggle(c);
      G.U.chance = chance;
      out.hag = s.yardHag; out.k = Y.hagK(c);
      out.p = [p0, Y.priceOf(c, 'galleon')]; out.each = [rig0, Y._copyPlan(c, src).each];
      out.q = [q0, G.SailDesign.quote(c, src, { sailShape: 'native', sailDesign: 'plain', sailColor: '#112233' }).total];
      out.refund = [refund0, Y._batch.gunCost(relicShip, 'saker', 0)];
      out.hagGold = store0 - s.player.gold;
      out.menuHag = Y.menu(c).filter(m => /값 (깎기|후려치기)/.test(m.label)).map(m => m.sub)[0];
      said.length = 0; await Y.haggle(c); out.again = said.join(' / ');
      out.otherCity = Y.hagK(G.CITY_DATA[7]);
      s.portVisit++; s.day++; out.nextStay = Y.hagK(c);
      // 거절만 당하면 흥정 횟수(회계 단계)만큼 하고 끝난다
      s.yardHag = null; G.U.chance = () => false; let tries = 0;
      for (let i = 0; i < 6 && !(s.yardHag && s.yardHag.done); i++) { await Y.haggle(c); tries++; }
      G.U.chance = chance;
      out.fail = { tries, max: C.B.trade.hagMax(), rec: s.yardHag, k: Y.hagK(c) };
      return out;
    });
    ok(!/위키백과/.test(r.parth) && /UNESCO/.test(r.parth) && !/새로 씀/.test(r.parth), '파르테논 신전 카드: 위키백과 출처 없음 — ' + r.parth.replace(/<[^>]+>/g, ''));
    ok(!/원본 사진|Wikimedia/.test(r.parth + (r.withText ? r.withText.credit : '')), '발견 카드에는 사진 출처(Wikimedia Commons) 줄이 없다 — 도감 「실제 자료」에만');
    ok(r.withText && /위키백과/.test(r.withText.credit) && /새로 씀/.test(r.withText.credit), '위키 글로 다시 쓴 발견물(' + (r.withText && r.withText.id) + ')에는 위키백과 출처가 남는다');
    ok(r.bought && r.bought.type === 'galleon' && r.bought.built === 0, r.city + '에서 산 갤리온에 지은 곳(built ' + (r.bought && r.bought.built) + ')을 적는다');
    ok(r.sources.indexOf('원본') >= 0 && r.sources.indexOf('옛배') >= 0 && r.oldBuilt === 0, '같은 배 짓기 후보: ' + r.sources.join('·') + ' — 옛 배는 일지로 지은 곳을 찾음');
    ok(/짓지 않습니다/.test(r.junkLock), '이 조선소에서 짓지 않는 배는 막는다 — ' + r.junkLock);
    ok(r.relic.fig === null && /소지품/.test(r.relic.notes), '소지품으로 단 선수상은 달지 않는다 — ' + r.relic.notes);
    ok(r.menu.some(x => /^같은 배 짓기\|/.test(x)) && r.menu.some(x => /^값 (깎기|후려치기)\|/.test(x)), '조선소 메뉴: ' + r.menu.join(' / '));
    ok(r.twinSpecs.length === 2 && r.twinSpecs.every(x => x === r.srcSpec), '같은 배 두 척이 원본과 똑같다 — ' + r.srcSpec);
    ok(r.twinBuilt.every(x => x === 0) && r.twinNames.join(',') === '쌍둥이 1,쌍둥이 2', '새 배 이름 ' + r.twinNames.join('·') + ' · 지은 곳도 적는다');
    ok(r.paid === r.plan.each * 2 && r.plan.lines.length >= 7, '값 = 한 척 ' + r.plan.each + ' × 2 = ' + r.paid + ' (' + r.plan.lines.join(', ') + ')');
    ok(r.plan.days > 0 && r.days === r.plan.days, '공사 날 ' + r.days + '일 (창고 개조 날 · 두 척을 함께 지음)');
    ok(/모두 금화/.test(r.numInfo) && /선체/.test(r.confirmHtml) && /선수상/.test(r.confirmHtml), '몇 척 창·주문 확인 창에 항목별 값 — ' + r.numInfo.replace(/<[^>]+>/g, ''));
    ok(r.hag && r.hag.ok && r.k < 1 && r.k >= 1 - 0.15 - 0.2, '값 깎기 성공 — 배수 ×' + r.k.toFixed(3));
    ok(r.p[1] < r.p[0] && Math.abs(r.p[1] - r.p[0] * r.k) <= 10, '배값 ' + r.p[0] + ' → ' + r.p[1]);
    ok(r.each[1] < r.each[0] && r.q[1] < r.q[0], '같은 배 짓기 ' + r.each[0] + ' → ' + r.each[1] + ' · 돛 작업 ' + r.q[0] + ' → ' + r.q[1]);
    ok(r.refund[0] === r.refund[1] && r.refund[0] < 0, '떼어낸 대포를 사들이는 값은 그대로 (' + r.refund[0] + ')');
    ok(r.hagGold === 0 && /성공/.test(r.menuHag) && /이미/.test(r.again), '흥정은 돈이 들지 않고 한 번 성공하면 끝 — 메뉴 「' + r.menuHag + '」');
    ok(r.otherCity === 1 && r.nextStay === 1, '다른 도시·다음 입항에는 깎은 값이 없다');
    ok(r.fail.rec.done && !r.fail.rec.ok && r.fail.tries === r.fail.max && r.fail.k === 1, '거절만 당하면 ' + r.fail.max + '번(회계 단계) 흥정하고 끝');
    ok(!errors.length, '브라우저 오류 0' + (errors.length ? ' — ' + errors.join(' | ') : ''));
    console.log('통과 ' + passed + '건');
  } catch (e) {
    console.error('실패: ' + e.message);
    if (errors.length) console.error('브라우저 오류: ' + errors.join(' | '));
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
