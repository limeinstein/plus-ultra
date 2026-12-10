/* 신비주의의 두 길 (2026-12-10) — 살리히야의 무덤 · 바키 빌라의 수도장 · 해와 별 · 괄리오르의 죄수 · 소식
   node tests/sirhindi_smoke.js */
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
      const out = {}, said = [], asks = [];
      let pick = 'buy';
      G.UI.say = async (t, w) => { said.push(((w && w.name) || '') + '|' + t); };
      G.UI.ask = async (q, opts) => { asks.push(opts.map(o => o.value + (o.dis ? '!' : ''))); const o = opts.find(x => x.value === pick && !x.dis) || opts.filter(x => !x.dis).slice(-1)[0]; return o ? o.value : null; };
      G.UI.toast = () => {};
      const SH = G.Sirhindi;
      function fresh(y, m, d, city, theo, gold) {
        const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 0; }); sk.theo = theo || 0;
        G.Game.state = G.State.newGame({ name: '주앙', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: G.LANGS.map((_, i) => i === 1 ? 3 : 0), diff: 'normal' });
        const s = G.Game.state; s.date = { y, m, d }; s.player.gold = gold == null ? 5000 : gold;
        const c = G.CITY_DATA[city]; s.loc = { mode: 'city', city, lon: c.lon, lat: c.lat };
        said.length = 0; asks.length = 0; delete s.sirhindi;
        return s;
      }
      out.figs = ['sirhindi', 'baqibillah', 'masum', 'shamdervish'].every(id => G.HIST_FIG[id]);
      out.items = !!(G.ITEM.fusus_copy && G.ITEM.sirhindi_letter);
      out.stat = [G.R.itemStatOf('fusus_copy'), G.R.itemStatOf('sirhindi_letter')];
      // ① 다마스쿠스 — 사본을 산다
      let s = fresh(1560, 3, 1, 119); const f0 = s.player.fame;
      out.damPend = SH.pending(); pick = 'buy'; await SH.check();
      out.dam = { gold: s.player.gold, item: s.player.items.some(x => x.id === 'fusus_copy'), fame: s.player.fame - f0, wave: said.some(t => /^살리히야의 데르비시\|/.test(t) && /파도/.test(t)), again: SH.pending(), years: said.some(t => /320년 전/.test(t)) };
      out.damEarly = (fresh(1510, 1, 1, 119), SH.pending());
      // 1615년 다마스쿠스 — 시르힌디 소문, 이미 만났으면 별 이야기
      s = fresh(1615, 1, 1, 119); s.sirhindi = { view: 'shuhud', met: 1, talk: 1, told: {} }; pick = 'leave'; await SH.check();
      out.damLate = { rumor: said.some(t => /시르힌드/.test(t)), stars: said.some(t => /^주앙\|/.test(t) && /별/.test(t)), noItem: !s.player.items.some(x => x.id === 'fusus_copy') };
      // ② 델리 수도장 (1601) — 희사
      s = fresh(1601, 5, 1, 145); const g2 = s.player.gold;
      out.khanPend = SH.pending(); pick = 'give'; await SH.check();
      out.khan = { met: s.sirhindi.met, gold: g2 - s.player.gold, baqi: said.some(t => /^흐와자 바키 빌라\|/.test(t) && /소리 없는/.test(t)), ahmad: said.some(t => /^아흐마드 시르힌디\|/.test(t)) };
      out.task = SH.html().replace(/<[^>]+>/g, ' ');
      out.khanEarly = (fresh(1595, 1, 1, 145), SH.pending());
      // ③ 해와 별 (라호르 1610) — 별은 거기 있다 → 편지
      s = fresh(1610, 2, 1, 146, 0); s.sirhindi = { dam: 1, told: {} };
      out.talkPend = SH.pending(); pick = 'there'; await SH.check();
      out.there = { view: s.sirhindi.view, letter: s.player.items.some(x => x.id === 'sirhindi_letter'), chartDis: asks[0] && asks[0].includes('chart!'), hama: said.some(t => /하메 아즈 우스트/.test(t)), nass: said.some(t => /나스스/.test(t)), damRef: said.some(t => /^주앙\|/.test(t) && /다마스쿠스/.test(t)) };
      // 신학 2단계 — 해도와 바람
      s = fresh(1612, 2, 1, 145, 2); const f3 = s.player.fame; pick = 'chart'; await SH.check();
      out.chart = { view: s.sirhindi.view, letter: s.player.items.some(x => x.id === 'sirhindi_letter'), open: asks[0] && asks[0].includes('chart'), fame: s.player.fame - f3, wind: said.some(t => /율법은 해도요/.test(t)) };
      // 별은 없다 → 편지 없음
      s = fresh(1608, 2, 1, 145); const f4 = s.player.fame; pick = 'gone'; await SH.check();
      out.gone = { view: s.sirhindi.view, letter: s.player.items.some(x => x.id === 'sirhindi_letter'), fame: s.player.fame - f4 };
      out.lessGone = out.gone.fame < out.chart.fame;
      // ④ 괄리오르 (1619.8, 델리) — 만난 사람만
      s = fresh(1619, 8, 1, 145); out.jailStranger = SH.pending();
      s.sirhindi = { met: 1, talk: 1, view: 'shuhud', told: {} };
      out.jailPend = SH.pending(); pick = 'help'; const g5 = s.player.gold; await SH.check();
      out.jail = { jail: s.sirhindi.jail, gold: g5 - s.player.gold, masum: said.some(t => /^무함마드 마숨\|/.test(t) && /괄리오르/.test(t)) };
      // 소식: 풀려남(도왔으면 명성) · 죽음(두 기념품)
      s = fresh(1620, 8, 25, 0); s.sirhindi = { met: 1, khan: 1, jail: 'help', told: { baqi: 1, akbar: 1, jail: 1 } };
      G.R.addItem('fusus_copy'); G.R.addItem('sirhindi_letter');
      const news = []; const f6 = s.player.fame;
      s.date = { y: 1620, m: 8, d: 31 }; SH.daily().forEach(x => news.push(x.text));
      s.date = { y: 1620, m: 9, d: 2 }; SH.daily().forEach(x => news.push(x.text));
      s.date = { y: 1624, m: 12, d: 11 }; SH.daily().forEach(x => news.push(x.text));
      out.news = news.map(t => (t.match(/【([^】]+)】/) || [])[1]);
      out.newsBoth = news.some(t => /두 길을 다 들은/.test(t)); out.newsHelp = news.some(t => /종이에 쓴다/.test(t)); out.newsFame = s.player.fame - f6;
      // 만나지 않았으면 소식 없음 · 옛 저장(1700)이면 지난 소식은 몰아서 알리지 않는다
      s = fresh(1619, 6, 10, 0); s.sirhindi = { told: {} }; s.date = { y: 1619, m: 6, d: 20 }; out.strangerNews = SH.daily().length;
      s = fresh(1700, 1, 1, 0); delete s.sirhindi; SH.daily(); s.sirhindi.met = 1; out.oldNews = SH.daily().length;
      // 옛 저장: s.sirhindi 가 없어도 델리 1601에서 바로 열린다
      s = fresh(1601, 1, 1, 145); delete s.sirhindi; out.oldSave = SH.pending();
      return out;
    });
    console.log('   ' + JSON.stringify({ dam: r.dam, there: r.there, chart: r.chart, gone: r.gone, news: r.news }));
    ok(r.figs && r.items, '사람 넷(시르힌디·바키 빌라·마숨·데르비시) · 기념품 둘');
    ok(r.stat[0] && r.stat[0].k === 'int' && r.stat[0].v === 6 && r.stat[1] && r.stat[1].v === 7, '『지혜의 보석』 지력 +6 · 시르힌디의 편지 지력 +7');
    ok(r.damPend && r.dam.item && r.dam.gold === 3500 && r.dam.fame > 0 && r.dam.wave && !r.dam.again && r.dam.years, '다마스쿠스(1560): 무덤지기의 파도 이야기, 사본 1,500닢, 한 번만 (1240년에서 320년)');
    ok(r.damEarly === false, '1518년 전에는 살리히야의 무덤 장면이 없다');
    ok(r.damLate.rumor && r.damLate.stars && r.damLate.noItem, '1615년 다마스쿠스: 시르힌드 학자 소문 · 만난 제독은 별 이야기를 전한다');
    ok(r.khanPend && r.khan.met && r.khan.gold === 500 && r.khan.baqi && r.khan.ahmad, '델리 수도장(1601): 바키 빌라의 소리 없는 염송 · 아흐마드 · 희사 500닢');
    ok(/1604년부터 델리나 라호르/.test(r.task) && r.khanEarly === false, '수첩에 「1604년부터 델리나 라호르」 · 1599년 전에는 수도장 없음');
    ok(r.talkPend && r.there.view === 'shuhud' && r.there.letter && r.there.chartDis && r.there.hama && r.there.nass && r.there.damRef, '라호르(1610): 「별은 거기 있다」 → 편지 · 하메 아즈 우스트 · 보석이 아니라 말씀 · 신학 0이면 해도 대답 잠김');
    ok(r.chart.open && r.chart.view === 'shuhud' && r.chart.letter && r.chart.wind, '신학 2단계: 「해도와 바람」 → 율법은 해도, 체험은 바람');
    ok(r.gone.view === 'wujud' && !r.gone.letter && r.gone.fame > 0 && r.lessGone, '「별은 없다」: 벌 없이 작은 명성, 편지는 없다');
    ok(r.jailStranger === false && r.jailPend && r.jail.jail === 'help' && r.jail.gold === 800 && r.jail.masum, '괄리오르(1619.8): 만난 사람만 · 마숨에게 800닢');
    ok(r.news.join(',') === '풀려난 셰이흐,시르힌드의 셰이흐' && r.newsHelp && r.newsBoth && r.newsFame > 0, '소식: 풀려남(도운 명성) · 셰이흐의 죽음(두 기념품 명성) — ' + r.news.join(','));
    ok(r.strangerNews === 0 && r.oldNews === 0 && r.oldSave, '만나지 않으면 소식 없음 · 1700년 저장은 지난 소식 없음 · 옛 저장 호환');
    ok(!errors.length, '콘솔 오류 0 ' + errors.slice(0, 3).join(' | '));
    console.log(fail ? '\n실패 ' + fail : '\n통과');
    process.exitCode = fail ? 1 : 0;
  } catch (e) { console.error('✗', e.message); process.exitCode = 1; } finally { await browser.close(); }
})();
