/* 칼뱅의 종교 개혁 (2026-12-10) — node tests/calvin_smoke.cjs   (BROWSER_EXE=크롬 경로)
   ① 파리 1533.11: 홑이불 줄 — 포도밭 일꾼 옷으로 빼낸다 · 지난 소식은 건너뛴다 · 1533.10(연설 전)에는 안 뜬다
   ② 스트라스부르크 1539: 금서 꾸러미 3 · 리옹(뒤지지 않음) 넘김 · 툴루즈(뒤짐 → 내줌) 잃음 · 같은 도시 두 번 안 됨 · 프랑스 왕의 도시가 아니면 안 됨
      → 다시 받기 · 보르도(뒤짐 → 뇌물) · 루앙 → 다 날랐다(기념품 · 신뢰)
   ③ 1553.9 스트라스부르크: 카스텔리옹의 편지 (나른다) · 1553.10.27 샹펠의 불 소식에 편지 한 줄
   ④ 1556.10 루앙: 제네바 사람들 태움 → 구아나바라 만 바다에서 「태워 돌아간다」 · 기념품 · 순교 소식 없음 · 레리의 여행기에 선장
   ⑤ 다른 길: 집행관과 싸움(짐) · 모른 척 → 스트라스부르크에서 처음 만남(1545 — 그 자리에서 칼뱅이 꾸러미를 준다) · 빌가뇽 편 → 금화 · 순교 소식
   ⑥ 바다에서 기한이 지나면 놓친다 · 궁정 수첩 줄 · 칼뱅의 죽음 소식
   콘솔 오류 0. */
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
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title' && G.Calvin && G.Calvin.hooked, null, { timeout: 180000 });

    // 공통 준비: UI 흉내 · 새 게임 · 도시에 서기
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const UI = G.UI;
      window.__said = []; window.__ask = [];
      UI.say = async (t, o) => { window.__said.push(((o && o.name) ? o.name + ': ' : '') + t); };
      UI.alert = async () => {}; UI.toast = (t) => { window.__said.push('[알림] ' + t); };
      UI.ask = async (t, o) => { window.__said.push('[물음] ' + t + ' :: ' + o.map(x => x.label + (x.dis ? '(막힘)' : '')).join(' | ')); const want = window.__ask.shift(); const hit = o.find(x => x.value === want && !x.dis); return hit ? hit.value : (want === undefined ? o[o.length - 1].value : null); };
      if (G.FamEv) G.FamEv.showPic = () => ({ stop: async () => {} });
      G.Scenes.land.landBattle = async () => window.__battle || 'win';
      window.__newGame = () => {
        const sk = {}; G.SKILLS.forEach(x => { sk[x.id] = 0; });
        const s = G.Game.state = G.State.newGame({ name: '시험 제독', nation: 'PT', job: 'merchant', age: 30, birth: { m: 4, d: 12 }, st: { str: 70, int: 70, mar: 70, cha: 70 }, sk, lg: G.LANGS.map(() => 3), diff: 'normal' });
        s.settings.res = 0.35; s.player.born.y = 1500; if (s.life) delete s.life.end; s.player.gold = 50000;
        return s;
      };
      window.__at = (id, y, m, d) => { const s = G.Game.state, c = G.CITY_DATA[id]; s.loc = { mode: 'city', city: id, lon: c.lon, lat: c.lat, via: 'land' }; s.date = { y, m, d }; };
      window.__sea = (lon, lat, y, m, d) => { const s = G.Game.state; s.loc = { mode: 'sea', lon, lat }; s.date = { y, m, d }; };
    });

    // ---------------------------------------------------------------- ① 파리
    let r = await page.evaluate(async () => {
      const s = __newGame(), CV = G.Calvin;
      __at(14, 1533, 10, 20); const before = CV.pending();
      __at(14, 1533, 11, 10); const now = CV.pending();
      const g0 = s.player.gold, so0 = s.fame ? JSON.stringify(s.fame) : '';
      __said.length = 0; __ask.push('vine'); await CV.check();
      const b = CV.state();
      const again = CV.pending();
      const news = CV.daily().map(x => x.text);
      return { before, now, met: !!b.met, how: b.how, gold: s.player.gold - g0, again, news, said: __said.slice(0, 12), lg: s.log ? s.log.slice(-1) : null };
    });
    ok(!r.before && r.now, '1533.10에는 없고 1533.11.10 파리에서 뜬다');
    ok(r.met && r.how === 'vine' && r.gold === 0, '포도밭 일꾼 옷으로 빼냈다 (금화 그대로)');
    ok(r.said.some(t => /니콜라 콥/.test(t)) && r.said.some(t => /스물넷 살쯤/.test(t)), '콥 학장의 연설 · 「스물넷 살쯤」: ' + r.said.find(t => /스물/.test(t)).slice(0, 50));
    ok(!r.again, '한 번 만나면 파리에서는 다시 안 뜬다');
    ok(r.news.length === 0, '만난 날까지 지난 소식은 쏟아지지 않는다');

    // ---------------------------------------------------------------- ② 금서 꾸러미
    r = await page.evaluate(async () => {
      const s = G.Game.state, CV = G.Calvin, K = G.BALANCE.calvin, out = {};
      __at(49, 1538, 12, 1); out.early = CV.pending();
      __at(49, 1539, 2, 1); out.offer = CV.pending();
      __said.length = 0; await CV.check(); out.carry = CV.state().carry; out.saidOffer = __said.filter(t => /칼뱅|이들레트/.test(t)).length;
      K.search = 0;
      __at(20, 1539, 3, 1); out.lyonP = CV.pending(); await CV.check(); out.lyon = !!CV.state().drop[20]; out.carry1 = CV.state().carry;
      out.lyonAgain = CV.pending();
      __at(26, 1539, 3, 5); out.milan = CV.pending();
      K.search = 1; __ask.push('give');
      __at(19, 1539, 4, 1); await CV.check(); out.lost = CV.state().lost; out.carry2 = CV.state().carry; out.tlsDrop = !!CV.state().drop[19];
      __ask.push('give'); __at(18, 1539, 4, 10); await CV.check(); out.carry3 = CV.state().carry;
      __at(49, 1539, 5, 1); out.reoffer = CV.pending(); __said.length = 0; await CV.check(); out.carry4 = CV.state().carry; out.again = __said.some(t => /불탔다는/.test(t));
      const g0 = s.player.gold; __ask.push('bribe'); __at(18, 1539, 6, 1); await CV.check(); out.bribe = g0 - s.player.gold; out.bdx = !!CV.state().drop[18];
      const tr0 = G.Sponsor.rel('fr_calvin').trust;
      K.search = 0; __said.length = 0; __at(15, 1539, 7, 1); await CV.check();
      out.done = !!CV.state().booksDone; out.item = (s.player.items || []).some(it => it.id === 'calvin_institutes'); out.trust = G.Sponsor.rel('fr_calvin').trust - tr0;
      out.letter = __said.find(t => /세 교회가 되었습니다/.test(t)) || '';
      __at(49, 1539, 8, 1); out.after = CV.pending();
      return out;
    });
    ok(!r.early && r.offer && r.carry === 3 && r.saidOffer >= 2, '1539 스트라스부르크에서 칼뱅이 꾸러미 3개를 준다 (1538년 말에는 없음)');
    ok(r.lyonP && r.lyon && r.carry1 === 2 && !r.lyonAgain, '리옹 숨은 교회에 넘김 · 같은 도시는 다시 안 뜬다');
    ok(!r.milan, '밀라노(프랑스 왕의 도시 아님)에서는 안 뜬다');
    ok(r.lost === 1 && r.carry2 === 1 && !r.tlsDrop, '툴루즈 성문에서 내주면 꾸러미를 잃는다');
    ok(r.carry3 === 0 && r.reoffer && r.carry4 === 2 && r.again, '다 잃으면 스트라스부르크에서 모자란 만큼(2) 다시 받는다');
    ok(r.bribe === 400 + 2 * 300 && r.bdx, '보르도 뇌물 ' + r.bribe + ' (400 + 크기 2 × 300) 뒤 넘김');
    ok(r.done && r.item && r.trust === 15, '루앙까지 세 곳 — 다 날랐다 · 기념품 · 칼뱅 신뢰 +' + r.trust);
    ok(/리옹·보르도·루앙|리옹·루앙·보르도|보르도·리옹·루앙/.test(r.letter) || /리옹/.test(r.letter), '칼뱅의 편지: ' + r.letter.slice(0, 50));
    ok(!r.after, '다 나른 뒤에는 꾸러미를 다시 주지 않는다');

    // ---------------------------------------------------------------- ③ 샹펠의 불 · 소식
    r = await page.evaluate(async () => {
      const s = G.Game.state, CV = G.Calvin, out = {};
      // 지난 소식은 그날까지 미리 받은 것으로
      s.date = { y: 1553, m: 8, d: 1 }; CV.daily();
      __at(49, 1553, 9, 1); out.p = CV.pending(); __ask.push('plea'); __said.length = 0; await CV.check();
      out.serv = CV.state().serv; out.reply = __said.some(t => /불이 아니라 칼로/.test(t));
      s.date = { y: 1553, m: 10, d: 27 }; out.news = CV.daily().map(x => x.text);
      return out;
    });
    ok(r.p && r.serv === 'plea' && r.reply, '카스텔리옹의 편지를 날랐다 — 칼뱅의 답장');
    ok(r.news.length === 1 && /샹펠/.test(r.news[0]) && /카스텔리옹의 편지/.test(r.news[0]), '1553.10.27 샹펠의 불 소식 (편지 한 줄)');

    // ---------------------------------------------------------------- ④ 구아나바라 만
    r = await page.evaluate(async () => {
      const s = G.Game.state, CV = G.Calvin, out = {};
      s.date = { y: 1556, m: 9, d: 30 }; CV.daily();
      __at(15, 1556, 10, 1); out.p = CV.pending(); __ask.push('go'); await CV.check(); out.phase = CV.state().br.phase;
      __sea(-30, -10, 1557, 1, 10); out.far = CV.seaPending();
      __sea(-43.2, -22.9, 1557, 2, 1); out.near = CV.seaPending();
      __ask.push(null); __said.length = 0; await CV.atSea(); out.wait = CV.seaPending(); out.first = __said.some(t => /콜리니 요새/.test(t));
      s.day += 8; __ask.push('home'); __said.length = 0; await CV.atSea();
      out.side = CV.state().br.side; out.item = (s.player.items || []).some(it => it.id === 'lery_feather'); out.second = __said.some(t => /다시 구아나바라 만/.test(t));
      const n = []; [[1558, 2, 9], [1559, 6, 5], [1560, 3, 16], [1560, 6, 1], [1562, 3, 1], [1564, 5, 27], [1578, 6, 1]].forEach(d => { s.date = { y: d[0], m: d[1], d: d[2] }; n.push.apply(n, CV.daily().map(x => x.text)); });
      out.news = n;
      return out;
    });
    ok(r.p && r.phase === 'sail', '1556.10 루앙에서 제네바 사람들을 태웠다');
    ok(!r.far && r.near, '구아나바라 만(남위 22.9° · 서경 43.2°)에서만 바다 사건');
    ok(r.first && !r.wait, '빌가뇽의 요새와 성찬 다툼 — 물러나면 이레 동안 다시 안 뜬다');
    ok(r.second && r.side === 'home' && r.item, '다시 와서 태워 돌아간다 · 기념품 「투피남바의 붉은 깃털」');
    ok(!r.news.some(t => /순교/.test(t)), '태워 왔으면 구아나바라의 순교 소식은 없다');
    ok(r.news.some(t => /아카데미/.test(t)) && r.news.some(t => /콜리니 요새의 함락/.test(t)) && r.news.some(t => /바시/.test(t) && /다락방/.test(t)), '아카데미 · 콜리니 요새 · 바시의 학살(다락방 한 줄)');
    ok(r.news.some(t => /칼뱅의 죽음/.test(t) && /괭이/.test(t)) && r.news.some(t => /여행기/.test(t) && /어느 선장/.test(t)), '칼뱅의 죽음(파리의 골목) · 레리의 여행기(어느 선장)');

    // ---------------------------------------------------------------- ⑤ 다른 길
    r = await page.evaluate(async () => {
      const CV = G.Calvin, K = G.BALANCE.calvin, out = {};
      let s = __newGame();
      window.__battle = 'lose'; __ask.push('fight'); __at(14, 1534, 11, 1); __said.length = 0; await CV.check();
      out.fled = CV.state().how; out.placard = __said.some(t => /벽보/.test(t)); window.__battle = 'win';
      s = __newGame(); __ask.push('no'); __at(14, 1534, 1, 1); await CV.check(); out.noMet = !CV.state().met; out.noAgain = CV.pending();
      __at(49, 1545, 3, 1); out.home = CV.pending(); __said.length = 0; await CV.check();
      out.hm = CV.state().how; out.carry = CV.state().carry; out.calvinGave = __said.some(t => /장 칼뱅: 『그리스도교 강요』/.test(t)) && !__said.some(t => /앙투안/.test(t));
      __at(49, 1546, 3, 1); CV.state().carry = 0; CV.state().drop = { 14: 1 }; __said.length = 0; await CV.check(); out.antoine = __said.some(t => /앙투안/.test(t));
      s.date = { y: 1556, m: 9, d: 30 }; CV.daily();
      __at(49, 1556, 12, 1); __ask.push('go'); await CV.check();
      const g0 = s.player.gold; __sea(-43.2, -22.9, 1557, 3, 1); __ask.push('stay'); await CV.atSea(); out.gold = s.player.gold - g0; out.stay = K.gold.stay;
      s.date = { y: 1558, m: 2, d: 9 }; out.drown = CV.daily().map(x => x.text).filter(t => /순교/.test(t));
      s = __newGame(); __ask.push('vine'); __at(14, 1535, 1, 1); await CV.check();
      s.date = { y: 1556, m: 9, d: 30 }; CV.daily(); __at(15, 1556, 10, 1); __ask.push('go'); await CV.check();
      s.date = { y: 1559, m: 1, d: 1 }; s.loc = { mode: 'sea', lon: -10, lat: 40 }; const miss = CV.daily().map(x => x.text); out.missed = CV.state().br.phase; out.missTxt = miss.find(t => /데려가지 못했다/.test(t));
      __sea(-43.2, -22.9, 1559, 2, 1); out.lateSea = CV.seaPending();
      // 궁정 수첩 줄
      s = __newGame(); __ask.push('vine'); __at(14, 1535, 1, 1); await CV.check(); __at(49, 1540, 1, 1); await CV.check();
      out.html = CV.html();
      return out;
    });
    ok(r.fled === 'fled' && r.placard, '1534.11 벽보 사건 뒤 · 집행관과 싸워 져도 칼뱅은 빠져나간다');
    ok(r.noMet && !r.noAgain, '모른 척하면 만나지 않고 파리에서는 다시 안 뜬다');
    ok(r.home && r.hm === 'home' && r.carry === 3 && r.calvinGave, '1545 스트라스부르크에서 처음 만남 — 그 자리의 칼뱅이 꾸러미를 준다');
    ok(r.antoine, '1541.9 뒤 다시 받을 때는 제네바의 책 장수 앙투안이 칼뱅의 편지를 가져온다');
    ok(r.gold === r.stay && r.drown.length === 1 && /물자를 대 준/.test(r.drown[0]), '빌가뇽 편 — 금화 +' + r.gold + ' · 순교 소식에 한 줄');
    ok(r.missed === 'missed' && !!r.missTxt && !r.lateSea, '1558년 말을 넘기면 놓친다 · 그 뒤 만에서는 안 뜬다');
    ok(/칼뱅의 부탁/.test(r.html) && /금서 꾸러미/.test(r.html), '궁정 수첩에 「칼뱅의 부탁」 줄');

    ok(errors.length === 0, '콘솔 오류 0' + (errors.length ? ' — ' + errors.slice(0, 3).join(' / ') : ''));
    console.log('\n칼뱅 시험 ' + nOk + '건 통과');
  } finally { await browser.close(); }
})().catch(e => { console.error('✗ ' + e.message); process.exit(1); });
