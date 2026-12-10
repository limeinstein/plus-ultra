/* 제임스타운 이주 (2026-12-10) — node tests/jamestown_smoke.cjs   (BROWSER_EXE=크롬 경로)
   ① 런던 1606.11: 소금 고기·쇠를 1.5배 값에 넘긴다 (1606.9에는 없음 · 짐이 모자라면 다음에)
   ② 제임스타운 1607.7: 「금 흙」을 알아본다(세공 1) · 스미스의 부탁
   ③ 워로워코모코: 구리 5통 → 옥수수 · 와훈세나카우의 말 / 대추장이 배에 있으면 오페찬카누
   ④ 버뮤다 바다 1609.9: 지나가면 이레 뒤 · 태운다 → 기념품 · 제임스타운에 내린다
   ⑤ 굶주림의 시간 1609.12: 식량 30일분 · 소식이 바뀐다
   ⑥ 롤프 1612 → 아바나 밀수꾼(금화 800) → 제임스타운 → 금화 3000 · 기념품 · 런던(잉글랜드)에서는 씨앗을 못 산다
   ⑦ 소식: 함께한 날 앞은 건너뜀 · 포카혼타스가 배에 있으면 그녀의 소식은 없다 · 궁정 수첩 줄 · 콘솔 오류 0 */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
let pw; try { pw = require('playwright'); } catch (_) { pw = require('../tools/procedural_art/node_modules/playwright-core'); }
const ROOT = path.resolve(__dirname, '..');
let nOk = 0;
function ok(v, msg) { if (!v) throw new Error(msg); nOk++; console.log('  ✓ ' + msg); }
(async function () {
  const browser = await pw.chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--no-sandbox', '--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|ERR_TUNNEL|ERR_FILE_NOT_FOUND|ERR_NAME|Failed to load/.test(m.text())) errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title' && G.Jamestown && G.Jamestown.hooked, null, { timeout: 180000 });

    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const UI = G.UI;
      window.__said = []; window.__ask = [];
      UI.say = async (t, o) => { window.__said.push(((o && o.name) ? o.name + ': ' : '') + t); };
      UI.alert = async () => {}; UI.toast = (t) => { window.__said.push('[알림] ' + t); };
      UI.ask = async (t, o) => { window.__said.push('[물음] ' + t + ' :: ' + o.map(x => x.label + (x.dis ? '(막힘)' : '')).join(' | ')); const want = window.__ask.shift(); const hit = o.find(x => x.value === want && !x.dis); return hit ? hit.value : (want === undefined ? o[o.length - 1].value : null); };
      if (G.FamEv) G.FamEv.showPic = () => ({ stop: async () => {} });
      window.__newGame = (sk1) => {
        const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 0; }); Object.assign(sk, sk1 || {});
        const s = G.Game.state = G.State.newGame({ name: '시험 제독', nation: 'EN', job: 'merchant', age: 30, birth: { m: 4, d: 12 }, st: { str: 70, int: 70, mar: 70, cha: 70 }, sk, lg: G.LANGS.map(() => 3), diff: 'normal' });
        s.settings.res = 0.35; s.player.born.y = 1580; if (s.life) delete s.life.end; s.player.gold = 50000; s.fleet.cargo = {}; s.mates = [];
        return s;
      };
      window.__cargo = (id, q) => { G.Game.state.fleet.cargo[id] = { q: q }; };
      window.__at = (id, y, m, d) => { const s = G.Game.state, c = G.CITY_DATA[id]; s.loc = { mode: 'city', city: id, lon: c.lon, lat: c.lat, via: 'sea' }; s.date = { y, m, d }; };
      window.__sea = (lon, lat, y, m, d) => { const s = G.Game.state; s.loc = { mode: 'sea', lon, lat }; s.date = { y, m, d }; };
    });

    // ---------------------------------------------------------------- ① 런던
    let r = await page.evaluate(async () => {
      const s = __newGame({ craft: 1 }), JT = G.Jamestown, out = {};
      __at(38, 1606, 9, 20); out.early = JT.pending();
      __at(38, 1606, 11, 1); out.open = JT.pending();
      __said.length = 0; await JT.check(); out.short = __said.some(t => /짐칸에 모자라다/.test(t)) && !JT.state().supply; out.again = JT.pending();
      __cargo('beef', 20); __cargo('iron', 12);
      const g0 = s.player.gold; __ask.push('sell'); await JT.check();
      out.sold = JT.state().supply; out.pay = s.player.gold - g0; out.expect = Math.round((15 * G.GOOD.beef.p + 10 * G.GOOD.iron.p) * 1.5);
      out.beef = s.fleet.cargo.beef.q; out.iron = s.fleet.cargo.iron.q; out.met = !!JT.state().met;
      out.news = JT.daily().length;
      return out;
    });
    ok(!r.early && r.open, '1606.9에는 없고 1606.11 런던에서 뉴포트 선장');
    ok(r.short && r.again, '짐이 모자라면 다음에 (다시 뜬다)');
    ok(r.sold === 'sold' && r.pay === r.expect && r.beef === 5 && r.iron === 2, '소금 고기 15·쇠 10을 넘겼다 — 금화 +' + r.pay);
    ok(r.met && r.news === 0, '함께했다 · 지난 소식은 없다');

    // ---------------------------------------------------------------- ② ③ 제임스타운 · 워로워코모코
    r = await page.evaluate(async () => {
      const s = G.Game.state, JT = G.Jamestown, out = {};
      s.date = { y: 1607, m: 7, d: 1 }; out.n1 = JT.daily().map(x => x.text);
      __at(250, 1607, 7, 10); out.open = JT.pending(); __ask.push('look', 'ask'); __said.length = 0; await JT.check();
      out.ore = JT.state().ore; out.corn = JT.state().corn; out.fool = __said.some(t => /바보의 금/.test(t));
      __at(236, 1607, 7, 20); out.wOpen = JT.pending(); __said.length = 0; await JT.check(); out.noGoods = JT.state().corn === 'ask' && __said.some(t => /내놓을 것이 없다/.test(t));
      __cargo('copper', 6); __ask.push('copper'); __said.length = 0; await JT.check();
      out.done = JT.state().corn; out.cu = s.fleet.cargo.copper.q; out.love = __said.some(t => /와훈세나카우: .*사랑으로/.test(t));
      s.date = { y: 1608, m: 9, d: 10 }; out.n2 = JT.daily().map(x => x.text);
      return out;
    });
    ok(r.n1.length === 2 && r.n1.some(t => /세 척의 출항/.test(t) && /소금 고기/.test(t)) && r.n1.some(t => /【제임스타운】/.test(t)), '소식: 세 척의 출항(제독의 짐 한 줄) · 제임스타운');
    ok(r.open && r.ore === 'saw' && r.fool && r.corn === 'ask', '1607.7 제임스타운 — 세공 1로 바보의 금을 알아봄 · 스미스의 부탁');
    ok(r.wOpen && r.noGoods, '워로워코모코 — 구리·유리가 없으면 다음에');
    ok(r.done === 'done' && r.cu === 1 && r.love, '구리 5통 → 옥수수 · 와훈세나카우 「사랑으로…」');
    ok(r.n2.some(t => /포로가 된 스미스/.test(t) && /포카혼타스/.test(t)) && r.n2.some(t => /일하지 않는 자/.test(t) && /신사 에드워드/.test(t)), '소식: 포로가 된 스미스 · 「일하지 않는 자」(신사 에드워드 한 줄)');

    // ---------------------------------------------------------------- ④ ⑤ 버뮤다 · 굶주림의 시간
    r = await page.evaluate(async () => {
      const s = G.Game.state, JT = G.Jamestown, out = {};
      __sea(-64.8, 32.3, 1609, 7, 1); out.early = JT.seaPending();
      __sea(-60, 32.3, 1609, 9, 1); out.far = JT.seaPending();
      __sea(-64.8, 32.3, 1609, 9, 1); out.near = JT.seaPending();
      s.day = s.day || 100; __ask.push(null); await JT.atSea(); out.wait = JT.seaPending();
      s.day += 8; out.back = JT.seaPending(); __ask.push('carry'); await JT.atSea();
      out.berm = JT.state().berm; out.item = (s.player.items || []).some(it => it.id === 'strachey_letter'); out.after = JT.seaPending();
      s.date = { y: 1609, m: 10, d: 30 }; JT.daily();
      s.fleet.food = 100000; const f0 = s.fleet.food;
      __at(250, 1609, 12, 1); out.open = JT.pending(); __ask.push('food'); __said.length = 0; await JT.check();
      out.landed = JT.state().berm; out.gates = __said.some(t => /게이츠: .*오백 명/.test(t)); out.fed = JT.state().starve; out.used = f0 - s.fleet.food;
      out.expect = Math.ceil(G.R.dailyUse() * 30);
      const n = []; [[1610, 2, 1], [1610, 5, 23], [1610, 6, 10]].forEach(d => { s.date = { y: d[0], m: d[1], d: d[2] }; n.push.apply(n, JT.daily().map(x => x.text)); });
      out.news = n;
      return out;
    });
    ok(!r.early && !r.far && r.near, '버뮤다(북위 32.3° · 서경 64.8°)에서 1609.7.28 뒤에만');
    ok(!r.wait && r.back, '지나가면 이레 동안 안 뜨고 그 뒤 다시');
    ok(r.berm === 'carry' && r.item && !r.after, '태웠다 — 기념품 「스트레이치의 편지 사본」 · 다시 안 뜬다');
    ok(r.open && r.landed === 'landed' && r.gates, '1609.12 제임스타운 — 게이츠 일행이 내리며 「오백 명…」');
    ok(r.fed === 'fed' && r.used === r.expect, '굶주림의 시간에 식량 30일분(' + r.used + ')');
    ok(!r.news.some(t => /【굶주림의 시간】/.test(t)) && r.news.some(t => /게이츠의 결정/.test(t)) && r.news.some(t => /돌아선 배/.test(t) && /제독이 나눈 빵/.test(t)), '소식: 굶주림의 시간 없음 · 게이츠의 결정 · 돌아선 배(빵 한 줄)');

    // ---------------------------------------------------------------- ⑥ 롤프의 담배
    r = await page.evaluate(async () => {
      const s = G.Game.state, JT = G.Jamestown, out = {};
      s.date = { y: 1611, m: 12, d: 31 }; JT.daily();
      __at(250, 1612, 3, 1); out.open = JT.pending(); __ask.push('ask'); __said.length = 0; await JT.check(); out.tob = JT.state().tob; out.knows = __said.some(t => /버뮤다의 그 선장/.test(t));
      __at(38, 1612, 5, 1); out.london = JT.pending();
      out.carib = [194, 196, 272, 246, 250].map(id => JT.spanishCarib(id));
      const g0 = s.player.gold; __at(196, 1612, 6, 1); out.hav = JT.pending(); __ask.push('buy'); await JT.check(); out.paid = g0 - s.player.gold; out.seed = JT.state().tob;
      const g1 = s.player.gold; __at(250, 1612, 8, 1); __said.length = 0; await JT.check();
      out.gold = s.player.gold - g1; out.done = JT.state().tob; out.item = (s.player.items || []).some(it => it.id === 'virginia_leaf');
      s.date = { y: 1612, m: 10, d: 1 }; out.rolfeNews = JT.daily().map(x => x.text).find(t => /롤프의 담배/.test(t)) || '';
      return out;
    });
    ok(r.open && r.tob === 'ask' && r.knows, '1612 제임스타운 — 롤프(버뮤다에서 만난 선장)의 부탁');
    ok(!r.london && r.carib.join() === 'true,true,true,false,false', '씨앗은 에스파냐 카리브 항구에서만 (산토도밍고·아바나·카르타헤나 O · 세인트오거스틴(카리브 밖)·제임스타운 X)');
    ok(r.hav && r.paid === 800 && r.seed === 'seed', '아바나 밀수꾼 — 금화 800');
    ok(r.gold === 3000 && r.done === 'done' && r.item, '제임스타운에 심었다 — 금화 +3000 · 기념품 「버지니아 담배 첫 잎」');
    ok(/어느 선장만/.test(r.rolfeNews), '소식: 롤프의 담배 (씨앗 한 줄)');

    // ---------------------------------------------------------------- ⑦ 다른 길 · 소식
    r = await page.evaluate(async () => {
      const JT = G.Jamestown, out = {};
      let s = __newGame();
      s.mates.push({ id: 'h_powhatan', role: 'none', loyal: 80 }); s.mates.push({ id: 'h_pocahontas', role: 'none', loyal: 80 });
      __at(250, 1608, 1, 15); __ask.push('skip', 'ask'); await JT.check(); out.ore = JT.state().ore;
      __cargo('glass', 5); __at(236, 1608, 2, 1); __ask.push('glass'); __said.length = 0; await JT.check();
      out.opech = __said.some(t => /^오페찬카누: 형님은 그대의 배에/.test(t)); out.corn = JT.state().corn;
      __cargo('timber', 10); __sea(-64.8, 32.3, 1609, 8, 1); __ask.push('timber'); await JT.atSea(); out.berm = JT.state().berm; out.timber = !s.fleet.cargo.timber;
      s.fleet.food = 0; __at(250, 1610, 1, 10); __ask.push('food'); await JT.check(); out.noFood = JT.state().starve;
      const n = []; for (let y = 1610; y <= 1699; y++) { s.date = { y, m: 12, d: 31 }; n.push.apply(n, JT.daily().map(x => x.text)); }
      out.poca = n.filter(t => /포카혼타스/.test(t)).length; out.starving = n.some(t => /【굶주림의 시간】/.test(t));
      out.bermuda = n.some(t => /버뮤다에서 온 배/.test(t) && /제독이 내준 목재/.test(t)); out.chief = n.some(t => /오페찬카누가 이끈다/.test(t) && !/세상을 떠났다/.test(t));
      out.last = ['첫 의회', '스무 남짓한', '1622년의 봉기', '왕의 식민지', '베이컨', '윌리엄스버그'].every(k => n.some(t => t.indexOf(k) >= 0));
      // 수첩 줄
      s = __newGame(); __at(250, 1607, 8, 1); __ask.push('skip', 'ask'); await JT.check(); out.html = JT.html();
      // 런던에서 그냥 거절
      s = __newGame(); __cargo('beef', 20); __cargo('iron', 12); __at(38, 1606, 10, 5); __ask.push('no'); await JT.check(); out.refuse = JT.state().supply; out.refMet = !!JT.state().met; out.refAgain = JT.pending();
      return out;
    });
    ok(r.ore === 'skip' && r.opech && r.corn === 'done', '대추장이 배에 있으면 워로워코모코에서 오페찬카누가 맞는다 (유리 5통)');
    ok(r.berm === 'timber' && r.timber, '버뮤다에 목재 10통');
    ok(r.noFood === 'no', '식량이 없으면 나누지 못한다');
    ok(r.poca === 0 && r.starving && r.bermuda && r.chief, '포카혼타스가 배에 있으면 그녀의 소식 없음 · 굶주림의 시간 · 목재 한 줄 · 오페찬카누');
    ok(r.last, '첫 의회 · 아프리카 사람들 · 1622 · 왕의 식민지 · 베이컨 · 윌리엄스버그');
    ok(/제임스타운/.test(r.html) && /워로워코모코/.test(r.html), '궁정 수첩에 「제임스타운」 줄');
    ok(r.refuse === 'no' && !r.refMet && !r.refAgain, '런던에서 거절하면 끝 (함께한 것으로 치지 않는다)');

    ok(errors.length === 0, '콘솔 오류 0' + (errors.length ? ' — ' + errors.slice(0, 3).join(' / ') : ''));
    console.log('\n제임스타운 시험 ' + nOk + '건 통과');
  } finally { await browser.close(); }
})().catch(e => { console.error('✗ ' + e.message); process.exit(1); });
