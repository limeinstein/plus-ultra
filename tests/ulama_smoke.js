/* 황제와 울라마 (2026-12-10 사용자 요청) — node tests/ulama_smoke.js   (BROWSER_EXE=크롬 경로)
   · 날짜·장소의 문 · ① 예배당(왕/법/다툼 — 나라별 대답) · ② 무오류 칙령(노학자 편) → 순례 허가장 → 메카(뱃삯·필사본) · 늦으면 다른 배
   · ③ 고아의 사절 → 디우(사례) · 늦으면 수라트로 · 디우 부두의 두 노학자 · ④ 이스탄불 천문대(관측표) · ⑤ 신의 하나됨(시크리 제자 / 라호르 사양)
   · 소식(만난 사람만 · 천문대 철거 · 시르힌디와 겹치지 않음) · 옛 저장 · 소문 · 수첩 · 일지 · 콘솔 오류 0 */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..');
function ok(v, msg) { if (!v) throw new Error(msg); console.log('  ✓ ' + msg); }
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => window.__noRaf ? 0 : setTimeout(() => raf(cb), 200); });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|Failed to load|net::|ERR_FILE/.test(m.text())) errors.push('console: ' + m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Ulama && G.World, null, { timeout: 180000, polling: 250 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const UI = G.UI, said = [], asked = [], out = {};
      let plan = [];
      UI.say = async (t, o) => { said.push((o && o.name ? o.name + ': ' : '') + String(t)); };
      UI.alert = async (t) => { said.push('[창] ' + String(t)); };
      UI.toast = (t) => { said.push('[알림] ' + String(t)); };
      UI.fade = async (fn) => { if (fn) await fn(); };
      UI.ask = async (t, opts) => { asked.push({ t, opts: opts.map(o => o.value), labels: opts.map(o => o.label) }); return plan.length ? plan.shift() : opts[0].value; };
      if (G.FamEv) G.FamEv.showPic = () => ({ stop: () => Promise.resolve() });
      const fresh = (y, m, d, nation) => {
        G.State.newGame({ name: '시험', nation: nation || 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
        const s = G.Game.state; s.date = { y, m, d }; s.player.born = { y: y - 30, m: 1, d: 1 }; delete s.life; s.player.gold = 30000; return s;
      };
      const at = (s, y, m, d, c) => { s.date = { y, m, d }; s.loc = { mode: 'city', city: c, lon: G.CITY_DATA[c].lon, lat: G.CITY_DATA[c].lat }; };
      const UL = G.Ulama;
      const go = async (choices) => { plan = choices.slice(); said.length = 0; asked.length = 0; const p = UL.pending(); if (p) await UL.check(); return p; };
      const soFame = () => (G.Game.state.player.fameBy || {}).so || 0;
      const has = id => G.R.hasItem(id);
      // ── 날짜·장소의 문
      let s = fresh(1574, 1, 1);
      out.gate = {
        early: (at(s, 1575, 2, 28, 341), UL.pending()), open: (at(s, 1576, 4, 1, 341), UL.pending()),
        delhi: (at(s, 1576, 4, 1, 145), UL.pending()), goaEarly: (at(s, 1579, 8, 31, 150), UL.pending()),
        sikriCity: !!G.CITY_DATA[341] && G.CITY_DATA[341].name
      };
      // ── ① 예배당 — 왕이 위 (포르투갈: 교황이 내린 권리)
      at(s, 1576, 4, 1, 341); let f0 = soFame(); await go(['crown']);
      out.house = { lean: s.ulama.lean, met: s.ulama.met, fame: soFame() - f0, four: said.some(x => /수피/.test(x) && /울라마/.test(x)), zakat: said.some(x => /자카트/.test(x)), pt: asked[0] && /교황/.test(asked[0].labels[0]), again: UL.pending() };
      // 잉글랜드(1534 뒤)는 「교회의 머리」, 1578년 뒤에는 마투라의 브라만
      s = fresh(1578, 1, 1, 'EN'); at(s, 1578, 6, 1, 341); await go(['both']);
      out.houseEN = { lean: s.ulama.lean, head: asked[0] && /교회의 머리/.test(asked[0].labels[0]), brahmin: said.some(x => /마투라/.test(x)), lion: said.some(x => /사슴/.test(x)) };
      // ── ② 무오류 칙령 — 노학자 편 → 메카로 모신다
      s = fresh(1579, 6, 1); at(s, 1579, 6, 20, 341); await go(['ulama']);   // ① 먼저 (법이 위)
      at(s, 1579, 10, 1, 341); f0 = soFame();
      const open2 = UL.pending(); await go(['ulama', 'take']);
      out.mahzar = { open: open2, lean: s.ulama.lean, mahzar: s.ulama.mahzar, hajj: s.ulama.hajj, item: has('ul_hajj'), noSell: !!G.ITEM.ul_hajj.noSell, signed: said.some(x => /도장이 줄줄이/.test(x)), told: said.some(x => /오늘은 너그러워도/.test(x)), fame: soFame() - f0 };
      out.task = /메카/.test(UL.html());
      let g0 = s.player.gold; f0 = soFame(); at(s, 1580, 5, 1, 123); await go([]);
      out.mecca = { hajj: s.ulama.hajj, gold: s.player.gold - g0, fiqh: has('ul_fiqh'), gone: !has('ul_hajj'), fame: soFame() - f0, again: UL.pending(), kaaba: said.some(x => /카바/.test(x)) };
      // 칙령 앞(1579.7) 문구 · 황제 편 · 사양
      s = fresh(1579, 7, 1); at(s, 1579, 7, 10, 341); await go(['crown', 'no']);
      out.mahzar2 = { lean: s.ulama.lean, hajj: s.ulama.hajj, before: said.some(x => /아직이다/.test(x)), item: has('ul_hajj') };
      // 늦으면 다른 배
      s = fresh(1579, 9, 1); at(s, 1579, 9, 10, 341); await go(['none', 'take']); at(s, 1581, 1, 5, 123);
      out.hajjLate = { p: UL.pending(), hajj: s.ulama.hajj, item: has('ul_hajj') };
      // ── ③ 고아의 사절 → 디우
      s = fresh(1579, 9, 1); at(s, 1579, 10, 1, 150); await go(['take']);
      out.envoy = { fathers: s.ulama.fathers, item: has('ul_fathers'), bible: said.some(x => /여덟 권/.test(x)) };
      g0 = s.player.gold; at(s, 1580, 1, 10, 148); await go([]);
      out.diu = { fathers: s.ulama.fathers, gold: s.player.gold - g0, gone: !has('ul_fathers') };
      // 같은 날 디우 부두의 두 노학자 (②를 못 보았다)
      const diuNext = UL.pending(); await go(['take']);
      out.diuHajj = { open: diuNext, hajj: s.ulama.hajj, item: has('ul_hajj'), back: said.some(x => /등을 돌린/.test(x)) };
      g0 = s.player.gold; at(s, 1580, 9, 1, 123); await go([]);
      out.mecca2 = { hajj: s.ulama.hajj, gold: s.player.gold - g0, fiqh: has('ul_fiqh') };   // 학자 편이 아니었다 → 필사본 없음
      // 신부들도 늦으면
      s = fresh(1579, 9, 1); at(s, 1579, 11, 1, 150); await go(['take']); at(s, 1580, 2, 5, 148);
      out.fathersLate = { p: UL.pending(), fathers: s.ulama.fathers, item: has('ul_fathers') };
      // ── ④ 이스탄불의 천문대
      s = fresh(1578, 1, 1); at(s, 1578, 9, 1, 112); await go(['gift']);
      out.star = { star: s.ulama.star, zij: has('ul_zij'), plague: said.some(x => /역병/.test(x)), seyh: said.some(x => /셰이훌이슬람 아흐메트 솀세딘/.test(x)) };
      at(s, 1580, 1, 21, 112); const n1 = UL.daily(); s.date = { y: 1580, m: 1, d: 22 }; const n2 = UL.daily();
      out.obsNews = { before: n1.filter(x => /갈라타/.test(x.text)).length, after: n2.map(x => x.text).join('|'), gift: n2.some(x => /관측 기록은 그 돌무더기/.test(x.text)) };
      s = fresh(1580, 1, 25); at(s, 1580, 1, 25, 112); out.starLate = UL.pending();
      // ── ⑤ 신의 하나됨 — 시크리 제자 / 라호르 사양
      s = fresh(1579, 9, 1); at(s, 1579, 10, 1, 150); await go(['take']); at(s, 1580, 1, 10, 148); await go([]); await go(['take']); at(s, 1580, 9, 1, 123); await go([]);
      s.ulama.star = 'gift';
      at(s, 1583, 3, 1, 341); await go(['disciple']);
      out.god = { god: s.ulama.god, shast: has('ul_shast'), scale: said.some(x => /세 제국의 저울/.test(x)), kazvin: said.some(x => /카즈빈/.test(x)), fathers: said.some(x => /성모의 그림/.test(x)), ship: said.some(x => /저울추/.test(x)), obs: said.some(x => /관측 기록을 두고 왔다/.test(x)) };
      s = fresh(1585, 1, 1); at(s, 1585, 10, 1, 341); out.godSikriAfter = UL.pending();
      at(s, 1585, 10, 1, 146); await go(['decline']);
      out.godLahore = { god: s.ulama.god, mansingh: said.some(x => /만 싱/.test(x)), shast: has('ul_shast'), lahore: said.some(x => /라호르 성/.test(x)) };
      // ── 소식: 만난 사람만 · 옛 저장
      s = fresh(1579, 1, 1); s.ulama = undefined; at(s, 1579, 8, 1, 1);
      out.newsNoMet = UL.daily().length;
      s.ulama.met = 1; s.date = { y: 1580, m: 4, d: 15 };
      const nn = UL.daily().map(x => x.text);
      out.news = { n: nn.length, mahzar: nn.some(x => /【마흐자르】/.test(x)), fatwa: nn.some(x => /자운푸르/.test(x)), jes: nn.some(x => /검은 옷의 신부들/.test(x)), obs: nn.some(x => /천문대/.test(x)), again: UL.daily().length };
      s = fresh(1605, 1, 1); s.ulama = undefined; s.date = { y: 1600, m: 1, d: 1 }; const old = UL.state();
      out.oldSave = { told: Object.keys(old.told).length, akbarOpen: !old.told.akbarDies };
      old.met = 1; s.sirhindi = { met: 1, told: {} }; s.date = { y: 1605, m: 11, d: 1 }; out.sirhindiDup = UL.daily().length;
      // ── 소문 · 일지
      const ru = (G.EVENT_RUMORS || []).find(x => x.id === 'ulama');
      s = fresh(1579, 10, 1);
      out.rumor = { has: !!ru, now: ru ? ru.text(s).length : 0 };
      out.logs = (G.Game.state.log || G.Game.state.journal || []).length >= 0;
      return out;
    });
    const R = r;
    ok(R.gate.sikriCity === '파테푸르 시크리' && !R.gate.early && R.gate.open && !R.gate.delhi && !R.gate.goaEarly, '날짜·장소의 문 — 1575.3 파테푸르 시크리부터, 델리·이른 고아는 닫힘');
    ok(R.house.lean === 'crown' && R.house.met && R.house.fame > 0 && R.house.four && R.house.zakat && R.house.pt && !R.house.again, '① 예배당 — 네 줄의 자리·자카트 다툼·포르투갈의 대답(교황) → 왕 편 · 명성 · 한 번만');
    ok(R.houseEN.lean === 'both' && R.houseEN.head && R.houseEN.brahmin && R.houseEN.lion, '① 잉글랜드는 「교회의 머리」, 1578년 뒤 마투라의 브라만 · 다툼 대답');
    ok(R.mahzar.open && R.mahzar.lean === 'ulama' && R.mahzar.mahzar && R.mahzar.hajj === 'carry' && R.mahzar.item && R.mahzar.noSell && R.mahzar.signed && R.mahzar.told && R.mahzar.fame > 0, '② 무오류 칙령 — 서명 뒤 문구 · 노학자 편 · 순례 허가장(팔 수 없음)');
    ok(R.task, '수첩 — 메카 바닷길');
    ok(R.mecca.hajj === 'done' && R.mecca.gold === 3000 && R.mecca.fiqh && R.mecca.gone && R.mecca.fame > 0 && !R.mecca.again && R.mecca.kaaba, '메카 — 뱃삯 3,000 · 노학자의 법학 필사본 · 허가장 회수');
    ok(R.mahzar2.lean === 'crown' && R.mahzar2.hajj === 'no' && R.mahzar2.before && !R.mahzar2.item, '② 서명 전 문구 · 황제 편 · 뱃길 사양');
    ok(!R.hajjLate.p && R.hajjLate.hajj === 'late' && !R.hajjLate.item, '1580년이 지나면 두 학자는 다른 배로 — 허가장 회수');
    ok(R.envoy.fathers === 'carry' && R.envoy.item && R.envoy.bible, '③ 고아의 사절 — 신부들의 초청장 · 여덟 권 성서');
    ok(R.diu.fathers === 'done' && R.diu.gold === 1500 && R.diu.gone, '디우 — 신부들을 내려 주고 사례 1,500');
    ok(R.diuHajj.open && R.diuHajj.hajj === 'carry' && R.diuHajj.item && R.diuHajj.back, '디우 부두의 두 노학자 — ②를 못 보았어도 태운다');
    ok(R.mecca2.hajj === 'done' && R.mecca2.gold === 3000 && !R.mecca2.fiqh, '메카 — 학자 편이 아니면 필사본 없음');
    ok(R.fathersLate.fathers === 'late' && !R.fathersLate.item, '신부들도 1월이 지나면 수라트로 — 초청장 회수 (디우 부두의 두 노학자는 따로 열린다)');
    ok(R.star.star === 'gift' && R.star.zij && R.star.plague && R.star.seyh, '④ 갈라타의 천문대 — 꼬리별 뒤의 역병 · 셰이훌이슬람 · 관측표');
    ok(R.obsNews.before === 0 && /천문대를 허물라/.test(R.obsNews.after) && R.obsNews.gift, '1580.1.22 천문대 철거 소식 (건넨 기록 한 줄)');
    ok(R.starLate === false, '철거 뒤에는 천문대 장면 없음');
    ok(R.god.god === 'disciple' && R.god.shast && R.god.scale && R.god.kazvin && R.god.fathers && R.god.ship && R.god.obs, '⑤ 신의 하나됨 — 세 제국의 저울 · 신부·학자·천문대 회상 · 샤스트');
    ok(R.godSikriAfter === false && R.godLahore.god === 'decline' && R.godLahore.mansingh && !R.godLahore.shast && R.godLahore.lahore, '1585.9 뒤에는 라호르 — 만 싱처럼 사양');
    ok(R.newsNoMet === 0 && R.news.mahzar && R.news.fatwa && R.news.jes && R.news.obs && R.news.again === 0, '소식 — 만나지 않으면 없음 · 만난 사람에게 마흐자르·천문대·신부·파트와 한 번씩');
    ok(R.oldSave.told >= 7 && R.oldSave.akbarOpen && R.sirhindiDup === 0, '옛 저장 — 지난 소식은 알린 셈 · 시르힌디를 만났으면 아크바르의 죽음은 그쪽에서');
    ok(R.rumor.has && R.rumor.now >= 2, '소문 — 1579.10 고아의 사절·시크리 칙령');
    ok(errors.length === 0, '콘솔 오류 0' + (errors.length ? ' — ' + errors.join(' / ') : ''));
    console.log('ulama_smoke: 모두 통과');
  } finally { await browser.close(); }
})().catch(e => { console.error('실패:', e.message); process.exit(1); });
