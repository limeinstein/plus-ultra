/* 자유의 바닷길 — 마이클 데니스 스카티의 탈출 (2026-12-10) — 제임스타운 만남 · 강가의 밤 · 영국 항구 검문 · 세인트오거스틴/아바나의 자유 · 소식
   node tests/runaway_smoke.js */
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
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.|net::|Failed to load/.test(m.text())) errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 90000 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const out = {}, said = [], toasts = [], asks = [], battles = [];
      let picks = [], fightRes = 'win', rnd = 0.1;
      G.UI.say = async (t, w) => { said.push(((w && w.name) || '') + '|' + t); };
      G.UI.ask = async (q, opts) => { asks.push({ q, opts: opts.map(o => o.value + (o.dis ? '!' : '')) }); const want = picks.shift(); const o = opts.find(x => x.value === want && !x.dis) || opts[opts.length - 1]; return o.value; };
      G.UI.toast = (t) => { toasts.push(t); };
      G.Scenes.land.landBattle = async (name, n, beasts, o) => { battles.push({ name, n, o }); return fightRes; };
      const mr = Math.random; Math.random = () => rnd;
      const RA = G.Runaway, JT = 250, SA = 246, HAV = 196, CHS = 262;
      function go(id) { const s = G.Game.state, c = G.CITY_DATA[id]; s.loc = { mode: 'city', city: id, lon: c.lon, lat: c.lat }; }
      function fresh(y, m, d, gold) {
        const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 1; });
        G.Game.state = G.State.newGame({ name: '주앙', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: G.LANGS.map((_, i) => i === 1 ? 3 : 0), diff: 'normal' });
        const s = G.Game.state; s.date = { y, m, d }; s.player.gold = gold == null ? 5000 : gold; go(JT);
        said.length = 0; toasts.length = 0; asks.length = 0; battles.length = 0; delete s.runaway;
        return s;
      }
      const sayBy = (n, re) => said.some(t => t.startsWith(n + '|') && re.test(t));
      const tags = arr => arr.map(t => (t.match(/【([^】]+)】/) || [])[1]);
      function run(s, from, days) { const n = []; s.date = from; for (let i = 0; i < days; i++) { s.date = G.U.addDays(s.date, 1); RA.daily().forEach(x => n.push(x.text)); } return n; }
      out.cities = [JT, SA, HAV].map(id => G.CITY_DATA[id].name);
      out.data = ['ra_michael', 'ra_esther', 'ra_ruth', 'ra_haskins', 'ra_crow', 'ra_governor', 'ra_priest', 'ra_menendez'].every(id => G.HIST_FIG[id]) && !!G.ITEM.michael_flute && G.HIST_FIG.ra_michael.name === '마이클 데니스 스카티';
      out.eng = RA.english(JT) && RA.english(CHS) && !RA.english(SA) && !RA.english(HAV);
      // 기간 밖 · 다른 도시
      out.early = (fresh(1687, 12, 31), RA.pending());
      out.late = (fresh(1763, 2, 10), RA.pending());
      let s = fresh(1700, 5, 1); go(CHS); out.other = RA.pending();
      // 1619 포인트 컴퍼트 — 만나지 않아도 모두에게
      s = fresh(1619, 8, 1); out.lion = tags(run(s, { y: 1619, m: 8, d: 1 }, 40));
      s = fresh(1619, 8, 1); s.jt = { met: 16070514 }; out.lionJt = tags(run(s, { y: 1619, m: 8, d: 1 }, 40));
      // 거절 — 60일 뒤 늪 소식
      s = fresh(1700, 5, 1); picks = ['no']; await RA.check();
      out.refuse = { refused: !!s.runaway.refused, again: RA.pending(), grand: sayBy('마이클 데니스 스카티', /1619/) && sayBy('마이클 데니스 스카티', /앙골라/), decree: sayBy('마이클 데니스 스카티', /칙령/) };
      out.swamp = tags(run(s, { y: 1700, m: 5, d: 1 }, 70));
      // 1690(칙령 전) — 돕는다 → 순찰대와 싸워 진다 → 7일 뒤 다시 → 뇌물
      s = fresh(1690, 3, 1, 5000); picks = ['help', 'fight']; fightRes = 'lose';
      await RA.check();
      out.lose = { helped: !!s.runaway.helped, aboard: s.runaway.aboard, lostAt: s.runaway.lostAt != null, b: battles[0] && { n: battles[0].n, kind: battles[0].o.kind, leader: battles[0].o.leader }, rumor: sayBy('마이클 데니스 스카티', /열한 사람/), soon: RA.pending() };
      s.date = G.U.addDays(s.date, 7); picks = ['bribe']; said.length = 0;
      out.retry = RA.pending(); await RA.check();
      out.aboard = { aboard: !!s.runaway.aboard, gold: s.player.gold, hask: sayBy('감독관 해스킨스', /안개/), html: RA.html().replace(/<[^>]+>/g, ' ') };
      out.sameDay = RA.pending();   // 탄 날 제임스타운에서는 검문 없음
      // 찰스턴 검문 — 뇌물 / 다른 날 버텨 넘김
      go(CHS); s.date = G.U.addDays(s.date, 10); picks = ['pay']; said.length = 0;
      out.chs = RA.pending(); await RA.check();
      out.paid = { gold: s.player.gold, aboard: !!s.runaway.aboard, crow: sayBy('노예 사냥꾼 크로', /뒤져/), twice: RA.pending() };
      s.date = G.U.addDays(s.date, 3); picks = ['hold']; rnd = 0.1; said.length = 0; await RA.check();
      out.held = { aboard: !!s.runaway.aboard, caught: !!s.runaway.caught };
      // 세인트오거스틴(1690, 칙령 전) — 자유 · 악명 줄기 · 피리
      go(SA); s.date = G.U.addDays(s.date, 8); s.player.notoriety = 20; said.length = 0;
      const so0 = s.player.fameBy ? s.player.fameBy.so || 0 : 0;
      out.saPend = RA.pending(); await RA.check();
      out.free = { freed: s.runaway.freed, flute: s.player.items.some(x => x.id === 'michael_flute'), noto: s.player.notoriety, so: (s.player.fameBy.so || 0) - so0, waitDecree: sayBy('세인트오거스틴 총독', /마드리드/), esther: sayBy('에스더', /팔 수 없어요/), after: RA.pending(), html: RA.html() };
      out.freeNews = tags(run(s, { y: 1693, m: 11, d: 1 }, 365 * 71));
      out.ruth = (function () { s.runaway.told.mose = 0; const n = run(s, { y: 1738, m: 2, d: 25 }, 10); return n.some(t => /루스/.test(t)); })();
      // 1740 · 모세 요새 뒤 세인트오거스틴 — 메넨데스
      s = fresh(1740, 1, 1); picks = ['help', 'bribe']; await RA.check(); go(SA); s.date = G.U.addDays(s.date, 20); said.length = 0; await RA.check();
      out.mose = { freed: s.runaway.freed === SA, men: sayBy('프란시스코 메넨데스', /모세 요새/), decree: sayBy('세인트오거스틴 총독', /칙령/) };
      // 검문에서 들킨다 → 30일 뒤 공고
      s = fresh(1720, 1, 1); picks = ['help', 'bribe']; await RA.check(); go(CHS); s.date = G.U.addDays(s.date, 5); picks = ['hold']; rnd = 0.9; said.length = 0; await RA.check();
      out.caught = { caught: !!s.runaway.caught, aboard: !!s.runaway.aboard, ruth: sayBy('루스', /바다는 정말/), after: (go(SA), RA.pending()) };
      out.caughtNews = tags(run(s, { y: 1720, m: 1, d: 6 }, 40));
      // 1763.2.9 뒤 — 플로리다는 닫히고 아바나는 열린다
      s = fresh(1763, 1, 20); rnd = 0.1; picks = ['help', 'bribe']; await RA.check(); s.date = { y: 1763, m: 3, d: 1 };
      go(SA); out.saClosed = !RA.pending(); go(HAV); out.havOpen = RA.pending(); said.length = 0; await RA.check();
      out.hav = { freed: s.runaway.freed === HAV, priest: sayBy('프란치스코회 신부', /아바나/) };
      // 노예 상인이면 마이클이 쇠사슬 냄새를 알아챈다
      s = fresh(1700, 1, 1); s.slaver = { first: s.day, last: s.day, bought: 10, sold: 0, gen: s.player.generation || 1 }; picks = ['no'];
      const slv = G.Slave && G.Slave.title ? !!G.Slave.title() : false; await RA.check();
      out.slaver = { slv, line: sayBy('마이클 데니스 스카티', /쇠사슬 냄새/) };
      // 늦게 만든 저장: 지난 소식 없음
      s = fresh(1750, 1, 1); RA.daily(); s.date = G.U.addDays(s.date, 1); out.old = RA.daily().length;
      out.hook = /G\.Runaway\.pending\(\)/.test(G.Scenes.city.enter.toString());
      Math.random = mr;
      return out;
    });
    console.log('   ' + JSON.stringify({ cities: r.cities, refuse: r.refuse, swamp: r.swamp, lose: r.lose, aboard: r.aboard, paid: r.paid, held: r.held, free: Object.assign({}, r.free, { html: undefined }), freeNews: r.freeNews, mose: r.mose, caught: r.caught, caughtNews: r.caughtNews, hav: r.hav, slaver: r.slaver }));
    ok(r.cities.join() === '제임스타운,세인트오거스틴,아바나' && r.data && r.eng, '제임스타운·세인트오거스틴·아바나 · 인물 여덟(마이클 데니스 스카티) · 기념품 · 영국 항구 판별');
    ok(r.early === false && r.late === false && r.other === false, '1688년 전 · 1763.2.10 뒤 · 다른 도시에서는 만나지 않는다');
    ok(r.lion.includes('포인트 컴퍼트') && !r.lionJt.includes('포인트 컴퍼트'), '1619 포인트 컴퍼트 소식은 모두에게 (제임스타운 이주를 함께한 판은 그쪽 소식)');
    ok(r.refuse.refused && !r.refuse.again && r.refuse.grand && r.refuse.decree && r.swamp.includes('그레이트디즈멀 늪'), '만남(할머니는 1619년 앙골라에서) · 거절 → 60일 뒤 그레이트디즈멀 늪 소식');
    ok(r.lose.helped && !r.lose.aboard && r.lose.lostAt && r.lose.b && r.lose.b.n === 20 && r.lose.b.kind === 'garrison' && /해스킨스/.test(r.lose.b.leader) && r.lose.rumor && !r.lose.soon, '칙령 전엔 「열한 사람」 소문 · 순찰대 20과 싸워 지면 7일 기다림');
    ok(r.retry && r.aboard.aboard && r.aboard.gold === 3500 && r.aboard.hask && /짐칸/.test(r.aboard.html) && r.sameDay === false, '7일 뒤 다시 — 금화 1,500으로 감독관을 매수하고 셋을 태운다 (탄 날 제임스타운 검문 없음)');
    ok(r.chs && r.paid.gold === 2900 && r.paid.aboard && r.paid.crow && !r.paid.twice, '찰스턴 검문 — 노예 사냥꾼 크로에게 600 · 같은 방문에 두 번 묻지 않는다');
    ok(r.held.aboard && !r.held.caught, '다른 날 버텨서 넘긴다');
    ok(r.saPend && r.free.freed === 246 && r.free.flute && r.free.noto === 5 && r.free.so > 0 && r.free.waitDecree && r.free.esther && !r.free.after && r.free.html === '', '세인트오거스틴(칙령 전) — 자유 · 악명 -15 · 사교 명성 · 「마이클의 갈대 피리」');
    ok(['성역의 칙령', '모세 요새', '스토노 봉기', '피의 모세', '플로리다를 떠나는 사람들'].every(x => r.freeNews.includes(x)) && r.ruth, '자유를 얻은 판의 소식: 칙령 · 모세 요새(루스) · 스토노 · 피의 모세 · 쿠바로');
    ok(r.mose.freed && r.mose.men && r.mose.decree, '1740 세인트오거스틴 — 칙령과 모세 요새의 프란시스코 메넨데스');
    ok(r.caught.caught && !r.caught.aboard && r.caught.ruth && !r.caught.after && r.caughtNews.includes('현상금 공고'), '검문에서 들키면 셋은 끌려가고 사건이 닫힌다 · 30일 뒤 공고');
    ok(r.saClosed && r.havOpen && r.hav.freed && r.hav.priest, '1763.2.10 뒤에는 플로리다가 닫히고 아바나에서 자유');
    ok(r.slaver.slv && r.slaver.line, '「노예 상인」이면 마이클이 쇠사슬 냄새를 알아챈다');
    ok(r.old === 0, '늦게 만든 저장은 지난 소식을 몰아서 알리지 않는다');
    ok(r.hook, '도시에 들어설 때 G.Runaway가 걸린다 (city.js)');
    ok(!errors.length, '콘솔 오류 0 ' + errors.slice(0, 3).join(' | '));
    console.log(fail ? '\n실패 ' + fail : '\n통과');
    process.exitCode = fail ? 1 : 0;
  } catch (e) { console.error('✗', e.message); process.exitCode = 1; } finally { await browser.close(); }
})();
