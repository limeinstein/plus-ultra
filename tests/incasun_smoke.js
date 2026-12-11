/* 태양의 술 장식 — 제독이 이끄는 잉카의 운명 (2026-12-11)
   툼베스 전투 → 아타우알파의 제안 → 쿠스코 결전 → 예언을 깨뜨린다(존속)/이룬다(멸망) → 카하마르카 · 동료 둘 · 역사(incafall.js)와 맞물림
   node tests/incasun_smoke.js */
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
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title' && G.IncaSun, null, { timeout: 120000 });
    const r = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const out = {}, said = [], asked = [], toasts = [];
      let pick = {}, battle = [], fights = [];
      const scenes = new Set();
      G.UI.say = async (t, w) => {
        said.push(((w && w.name) || '') + '|' + t);
        const frames = document.querySelectorAll('.famscene .fs-clip > img');
        const image = frames[frames.length - 1];
        const key = image && image.src.match(/\/(incasun_[a-z_]+)\.webp(?:[?#]|$)/);
        if (key && !scenes.has(key[1])) {
          await image.decode();
          if (image.naturalWidth === 1881 && image.naturalHeight === 836) scenes.add(key[1]);
        }
      };
      G.UI.ask = async (q, opts) => { asked.push({ q, opts: opts.map(o => o.label) }); const key = Object.keys(pick).find(k => q.indexOf(k) >= 0); const want = key && opts.find(o => o.value === pick[key]); return (want || opts[0]).value; };
      G.UI.toast = (t) => { toasts.push(t); };
      G.Scenes.land.landBattle = async (name, n, b, o) => { fights.push({ name, n, kind: o && o.kind, leader: o && o.leader }); return battle.length ? battle.shift() : 'win'; };
      const IS = G.IncaSun, IF = G.IncaFall;
      function fresh(nation, y, m, d, city) {
        const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 0; });
        G.Game.state = G.State.newGame({ name: '주앙', nation: nation || 'PT', job: 'explorer', age: 24, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk, lg: G.LANGS.map((_, i) => i === 1 ? 3 : 0), diff: 'normal' });
        const s = G.Game.state; s.mates = []; s.player.items = []; s.fleet.crew = 120;
        go(y, m, d, city);
        said.length = 0; asked.length = 0; toasts.length = 0; pick = {}; battle = []; fights = [];
        return s;
      }
      function go(y, m, d, city) { const s = G.Game.state; s.date = { y, m, d }; s.day = G.U.dayIndex ? G.U.dayIndex(s.date) : s.day; s.loc = { mode: 'city', city }; }
      async function enter() { if (IF.pending()) { await IF.check(); return true; } return false; }
      function mates() { return G.Game.state.mates.map(m => m.id); }
      function owner(id, y, m) { const s = G.Game.state; const keep = s.date; s.date = { y, m: m || 6, d: 1 }; const o = G.R.cityOwner(G.CITY_DATA[id]); s.date = keep; return o; }
      function leader(y) { const s = G.Game.state; const keep = s.date; s.date = { y, m: 6, d: 1 }; const l = G.Dominion.leader('잉카 제국', y); s.date = keep; return l && l.text; }
      function palace(y) { const s = G.Game.state; const keep = s.date; s.date = { y, m: 6, d: 1 }; const sp = G.SPONSOR.in_inca; const o = { city: sp.city, holder: G.Sponsor.holder(sp) }; s.date = keep; return o; }

      // ── 자료
      out.data = { coya: G.MatePower.blocked(G.MATE.h_curaocllo) && G.MATE.h_curaocllo.eventOnly && G.MATE.h_curaocllo.g, rumi: !!G.MATE.h_rumi && G.MATE.h_rumi.eventOnly && G.MATE.h_rumi.g,
        coyaSk: Object.keys(G.MATE.h_curaocllo.sk).length, rumiSk: Object.keys(G.MATE.h_rumi.sk).length, figs: !!(G.HIST_FIG.huascar && G.HIST_FIG.rumi && G.HIST_FIG.quizquiz),
        tavern: null };
      fresh('PT', 1540, 1, 1, 223);
      out.data.tavern = G.Frontier && G.Frontier.mateReady ? [G.Frontier.mateReady(G.MATE.h_curaocllo), G.Frontier.mateReady(G.MATE.h_rumi)] : null;

      // ── A. 아타우알파의 편 → 예언을 깨뜨린다 → 카하마르카 → 존속
      let s = fresh('PT', 1530, 3, 1, 220);
      out.a_pending = IF.pending();
      pick = { '길을 막는다': 'fight', '힘을 빌려': 'prince' };
      await enter();
      out.a_t1 = { side: s.incaSun.side, fight: fights[0], engaged: IS.engaged(), said: said.some(x => /이왕 이렇게 된 바에야/.test(x)) };
      // 엔게이지 중에는 파나마의 동업 권유가 막힌다
      go(1530, 6, 1, 210); out.a_panamaBlocked = !IF.pending();
      go(1531, 1, 10, 223); said.length = 0; fights = [];
      pick = { '쿠스코 앞 들판': 'go', '끌고 가려': 'guard', '술 장식 앞에서': 'ally' };
      await enter();
      out.a_t2 = { a2: s.incaSun.a2, fate: s.incaSun.fate, emp: s.incaSun.emp, coya: s.incaSun.coya, mates: mates(), prophecy: said.some(x => /열두째 잉카/.test(x)), fight: fights[0], end: s.incaSun.end || null };
      out.a_html = IF.html();
      // 해안에서 미리 본다 (1532.6) → 8월 뒤 카하마르카
      go(1532, 6, 10, 220); said.length = 0; await enter(); out.a_teaser = said.some(x => /산미겔/.test(x)); out.a_teaserEnd = s.incaSun.end || null;
      go(1532, 6, 12, 220); out.a_teaserOnce = !IF.pending();
      go(1532, 9, 20, 344); said.length = 0; fights = []; pick = { '루미냐위가 배에': 'yes' };
      const gold0 = s.player.gold; await enter();
      out.a_t3 = { end: s.incaSun.end, a3: s.incaSun.a3, fight: fights[0], mates: mates(), gold: s.player.gold - gold0, sun: G.R.hasItem ? G.R.hasItem('incasun_sun') : s.player.items.some(x => x.id === 'incasun_sun') };
      out.a_world = { cusco1540: owner(223, 1540), lima1560: owner(222, 1560), caja1533: owner(344, 1533), quito1550: owner(219, 1550),
        leader1540: leader(1540), leader1560: leader(1560), palace1540: palace(1540), palace1545: palace(1545),
        peru: G.Sponsor.holder(G.SPONSOR.es_peru, { y: 1538, m: 1, d: 1 }), changes: G.Dominion.changesIn(1533, 11).map(x => x.c.id) };
      go(1533, 12, 1, 223); out.a_ifBlocked = !IF.pending();
      const hist = G.HISTORY.find(h => h.y === 1533 && h.m === 11); out.a_hist = { text: hist.text, city: hist.city };
      go(1534, 1, 15, 7); s.incaFall = s.incaFall || {}; const news = IF.daily().map(x => x.text).join(' | '); out.a_news = news;

      // ── B. 와스카르의 편 → 예언을 이룬다(배신) → 멸망
      s = fresh('PT', 1529, 5, 1, 220);
      pick = { '길을 막는다': 'fight', '힘을 빌려': 'emperor', '골짜기를 건너': 'go', '쿠스코를 함께 지키자고': 'yes', '술 장식 앞에서': 'betray' };
      await enter(); go(1529, 9, 1, 223); fights = [];
      const g1 = s.player.gold, n0 = s.player.notoriety || 0; await enter();
      out.b = { end: s.incaSun.end, side: s.incaSun.side, coya: s.incaSun.coya, mates: mates(), fights: fights.map(f => f.name + '/' + f.leader), gold: s.player.gold - g1, noto: (s.player.notoriety || 0) - n0,
        fringe: s.player.items.some(x => x.id === 'incasun_fringe'), gone: !!(s.flags && s.flags.gone_h_curaocllo),
        conq: Object.keys(s.conquests || {}).map(Number).sort((a, b) => a - b), cusco: owner(223, 1529, 10), cusco1540: owner(223, 1540), prophecy: said.some(x => /아버지의 예언이 맞았구나/.test(x)) };
      out.b_peru = G.Sponsor.holder(G.SPONSOR.es_peru, { y: 1538, m: 1, d: 1 });
      go(1533, 12, 1, 223); out.b_ifBlocked = !IF.pending();
      // 넉 달 뒤 리스본 금값
      go(1529, 10, 1, 0); IF.daily(); s.day += 125; const nb = IF.daily().map(x => x.text).join(' | ');
      out.b_gold = { told: !!s.incaSun.told.gold, news: /잉카의 황금/.test(nb), ev: !!(G.Econ && G.Econ.active ? G.Econ.active().some(e => e.id === 'incagold') : s.econ) };
      out.b_hist = G.HISTORY.find(h => h.y === 1533 && h.m === 11).quiet;

      // ── C. 와스카르의 편 → 화해 → 8월 뒤라 곧바로 카하마르카 → 존속 (와스카르)
      s = fresh('ES', 1532, 3, 1, 220);
      pick = { '길을 막는다': 'fight', '힘을 빌려': 'emperor', '골짜기를 건너': 'go', '쿠스코를 함께 지키자고': 'no', '술 장식 앞에서': 'ally', '루미냐위가 배에': 'no' };
      await enter(); go(1532, 8, 20, 223); fights = []; await enter();
      out.c = { end: s.incaSun.end, emp: s.incaSun.emp, a3: s.incaSun.a3, coya: s.incaSun.coya, rumi: s.incaSun.rumi, mates: mates(), fights: fights.map(f => f.name), leader1540: leader(1540), palace1540: palace(1540) };

      // ── D. 어느 편에도 서지 않는다 → 역사대로 (파나마 동업 권유가 열린다)
      s = fresh('ES', 1528, 2, 1, 220); pick = { '길을 막는다': 'fight', '힘을 빌려': 'none' };
      await enter(); out.d = { end: s.incaSun.end, why: s.incaSun.why }; go(1529, 1, 1, 210); out.d_panama = IF.pending();
      // 세상이 돌아왔다 — 존속한 판의 궁정을 바꿔 끼운 것이 되돌아간다
      out.d_world = { cusco1540: owner(223, 1540), palace1540: palace(1540), leader1540: leader(1540) };

      // ── E. 1장 패배·물러남 → 보름 뒤 다시
      s = fresh('PT', 1530, 1, 1, 220); battle = ['lose']; pick = { '길을 막는다': 'fight' };
      await enter(); out.e = { side: s.incaSun.side || null, cool: s.incaSun.cool - s.day };
      go(1530, 1, 5, 220); out.e_cool = IF.pending(); go(1530, 1, 20, 220); out.e_again = IF.pending();

      // ── F. 존속을 고르고 카하마르카에 안 간다 → 11월 17일 역사대로
      s = fresh('PT', 1531, 1, 1, 220); pick = { '길을 막는다': 'fight', '힘을 빌려': 'prince', '쿠스코 앞 들판': 'go', '끌고 가려': 'away', '술 장식 앞에서': 'ally' };
      await enter(); go(1531, 3, 1, 223); await enter(); out.f_before = { fate: s.incaSun.fate, coya: s.incaSun.coya, engaged: IS.engaged() };
      go(1532, 11, 17, 7); const nf = IF.daily().map(x => x.text).join(' | ');
      out.f = { end: s.incaSun.end, why: s.incaSun.why, news: /오지 않았다/.test(nf), unblocked: !IS.blocksHistory() };

      // ── G. 배신에 지면 역사대로 / 2장 결전에 지면 역사대로
      s = fresh('PT', 1531, 1, 1, 220); pick = { '길을 막는다': 'fight', '힘을 빌려': 'prince', '쿠스코 앞 들판': 'go', '끌고 가려': 'guard', '술 장식 앞에서': 'betray' };
      await enter(); go(1531, 3, 1, 223); battle = ['win', 'lose']; await enter();
      out.g = { end: s.incaSun.end, why: s.incaSun.why, mates: mates(), conq: Object.keys(s.conquests || {}).length };
      s = fresh('PT', 1531, 1, 1, 220); pick = { '길을 막는다': 'fight', '힘을 빌려': 'prince', '쿠스코 앞 들판': 'go' };
      await enter(); go(1531, 3, 1, 223); battle = ['lose']; await enter(); out.g2 = { end: s.incaSun.end, why: s.incaSun.why };

      // ── H. 옛 저장 · 피사로의 동업자 · 창 밖 날짜
      s = fresh('PT', 1540, 1, 1, 220); out.h_old = { pending: IS.pending(), end: s.incaSun.end };
      s = fresh('ES', 1530, 1, 1, 220); s.incaFall = { side: 'partner', told: {} }; out.h_partner = IS.pending();
      s = fresh('PT', 1526, 6, 1, 220); out.h_early = IS.pending();
      s = fresh('PT', 1532, 5, 10, 220); out.h_late = IS.pending();
      // 소문
      s = fresh('PT', 1529, 1, 1, 210); const rum = G.EVENT_RUMORS.find(x => x.id === 'incasun'); out.rumor = rum && rum.text(s).length;
      out.version = G.VERSION || null;
      out.scenes = Array.from(scenes).sort();
      return out;
    });
    console.log(JSON.stringify(r, null, 1).slice(0, 6000));
    const d = r.data;
    ok(r.scenes.join(' ') === 'incasun_cajamarca incasun_cusco_field incasun_fall incasun_fringe incasun_prophecy incasun_saved incasun_tumbes', '두 결말까지 실제 대화 액자에 사건 그림 일곱 장 표시');
    ok(d.coya === 'f' && d.rumi === 'm' && d.figs, '자료: 여자 동료 쿠라 오클로 · 남자 동료 루미냐위 · 인물 셋');
    ok(d.coyaSk >= 5 && d.rumiSk >= 5, '사건 동료 베테랑 특기 5가지 이상');
    ok(!d.tavern || (!d.tavern[0] && !d.tavern[1]), '술집에는 나오지 않는다');
    ok(r.a_pending && r.a_t1.side === 'prince' && r.a_t1.fight.n === 60 && r.a_t1.fight.leader === '루미냐위' && r.a_t1.said, '1장 툼베스 전투 → 아타우알파의 제안 → 왕자 편');
    ok(r.a_panamaBlocked, '형제의 싸움에 끼어든 동안 파나마의 동업 권유는 막힌다');
    ok(r.a_t2.a2 === 'win' && r.a_t2.prophecy && r.a_t2.coya === 'ally' && !r.a_t2.mates.includes('h_curaocllo') && r.a_t2.fate === 'ally' && !r.a_t2.end, '2장 결전 · 예언 · 쿠라 오클로 현지 동맹(2장) · 예언을 깨뜨림');
    ok(/카하마르카/.test(r.a_html), '할 일 판에 카하마르카 안내');
    ok(r.a_teaser && !r.a_teaserEnd && r.a_teaserOnce, '1532년 6월 해안 — 산미겔 귀띔 한 번');
    ok(r.a_t3.end === 'saved' && r.a_t3.fight.n === 80 && r.a_t3.fight.kind === 'garrison' && r.a_t3.mates.includes('h_rumi') && r.a_t3.gold === 8000 && r.a_t3.sun, '3장 카하마르카 승리 → 존속 · 루미냐위 합류(3장) · 금 원반');
    ok(r.a_world.cusco1540 === '잉카 제국' && r.a_world.lima1560 === '잉카 제국' && r.a_world.caja1533 === '잉카 제국' && r.a_world.quito1550 === '잉카 제국', '존속: 잉카 땅의 주인은 잉카 제국');
    ok(/아타우알파/.test(r.a_world.leader1540) && /망코/.test(r.a_world.leader1560), '존속: 사파 잉카 아타우알파 → 1556 망코');
    ok(r.a_world.palace1540.city === 223 && r.a_world.palace1540.holder === '아타우알파', '존속: 잉카 궁정은 쿠스코, 아타우알파');
    ok(r.a_world.peru === null && !r.a_world.changes.some(x => [219, 220, 221, 222, 223, 224, 225, 343, 344].includes(x)), '존속: 페루 총독 없음 · 주인 바뀜 소식 없음');
    ok(r.a_ifBlocked && /태양의 축제/.test(r.a_hist.text) && r.a_hist.city === null && !/아타우알파의 죽음|잉카의 황금/.test(r.a_news), '존속: 옛 잉카 사건·소식 막힘, 1533년 소식 바뀜');
    ok(r.b.end === 'fall' && r.b.coya === 'left' && !r.b.mates.includes('h_curaocllo') && !r.b.gone && r.b.fringe && r.b.prophecy, '멸망: 배신 → 쿠라 오클로가 떠남 · 술 장식 · 예언의 말');
    ok(r.b.gold === 30000 && r.b.noto >= 15 && r.b.conq.length === 9 && r.b.cusco === '포르투갈' && r.b.cusco1540 === '포르투갈', '멸망: 잉카 땅 9곳이 포르투갈 영토 · 금화 30,000');
    ok(r.b_peru === null && r.b_ifBlocked && r.b_hist === true, '멸망: 피사로 총독 없음 · 옛 잉카 사건 막힘 · 1533년 소식 조용히');
    ok(r.b_gold.told && r.b_gold.news, '멸망: 넉 달 뒤 본국 항구에 잉카의 황금');
    ok(r.c.end === 'saved' && r.c.emp === 'huascar' && r.c.a3 === 'win' && r.c.coya === 'no' && r.c.rumi === 'no' && r.c.mates.length === 0 && r.c.fights.length === 2, '와스카르 편 화해 → 8월 뒤라 곧바로 카하마르카 → 존속 · 동료 거절');
    ok(/와스카르/.test(r.c.leader1540) && r.c.palace1540.holder === '와스카르', '존속(화해): 사파 잉카 와스카르');
    ok(r.d.end === 'history' && r.d.why === 'neutral' && r.d_panama, '어느 편도 아님 → 역사대로, 파나마 권유 열림');
    ok(r.d_world.cusco1540 === '에스파냐' && r.d_world.palace1540.holder !== '아타우알파', '다른 저장 — 궁정·도시 주인이 역사대로 돌아온다');
    ok(r.e.side === null && r.e.cool === 15 && !r.e_cool && r.e_again, '1장 패배 → 보름 뒤 다시');
    ok(r.f_before.fate === 'ally' && r.f_before.coya === 'no' && r.f.end === 'history' && r.f.why === 'a3miss' && r.f.news && r.f.unblocked, '존속을 골랐지만 카하마르카에 안 감 → 역사대로');
    ok(r.g.end === 'history' && r.g.why === 'betrayLose' && !r.g.mates.includes('h_curaocllo') && r.g.conq === 0, '배신 싸움에 지면 역사대로(쿠라 오클로도 떠남)');
    ok(r.g2.end === 'history' && r.g2.why === 'a2lose', '2장 결전에 지면 역사대로');
    ok(!r.h_old.pending && r.h_old.end === 'history' && !r.h_partner && !r.h_early && !r.h_late, '옛 저장·피사로 동업자·1527년 전·1532년 5월 뒤에는 열리지 않는다');
    ok(r.rumor > 0, '거리 소문');
    ok(errors.length === 0, '콘솔 오류 0' + (errors.length ? ' — ' + errors.slice(0, 5).join(' / ') : ''));
  } catch (e) { console.error(e); fail++; }
  finally { await browser.close(); }
  console.log(fail ? '실패 ' + fail : '모두 통과');
  process.exit(fail ? 1 : 0);
})();
