/* 맞닿은 방 (tests/ensemble_smoke.js) — node tests/ensemble_smoke.js
   · 음악실 앙상블: 맞닿은(위·아래·왼쪽·오른쪽) 음악실의 음악 특기자 2명부터 — 듀엣·트리오·콰트로·밴드·그룹, 떨어진 방·음악 모르는 사람은 빠짐
   · 음악·웅변 단계만큼 하루 피로·규율, 입항한 도시의 유행 파는 값을 키움 (다른 도시·뭍길이면 안 됨)
   · 앙상블의 버프: 다른 방 효과 듀엣 ×1.2·트리오 ×1.5·콰트로 ×2.0·밴드 ×2.7(선수상 ×1.5)·6명부터 없음 · 김소영은 선장실에서 1인분
   · 요리실+식당이 맞닿으면 「따끈한 밥상」 — 두 방 효과 ×1.25, 차림 배율 +0.25 · 선실 화면 꼬리표 · 바다 하루 · 콘솔 오류 0 */
const path = require('path'); const { pathToFileURL } = require('url'); const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  try {
  const page = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; page.on('pageerror', e => errs.push('PAGEERR ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  const game = process.env.WEB_BASE ? new URL('index.html', process.env.WEB_BASE).href
    : pathToFileURL(path.join(ROOT, 'index.html')).href;
  await page.goto(game, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.G && G.Game && G.Cabins && G.CabinView && G.Scenes && G.Scenes.sea, null, { timeout: 90000 });
  const run = page.evaluate(async () => {
    const R = []; const ok = (c, m) => R.push((c ? '✓ ' : '✗ ') + m); const sleep = ms => new Promise(r => setTimeout(r, ms));
    await G.Game.ensureGeo(); G.Nav.init();
    G.State.newGame({ name: '주앙', nation: 'PT', job: 'explorer', age: 25, birth: { m: 1, d: 1 }, st: { str: 60, int: 62, mar: 58, cha: 64 }, sk: {}, lg: [], diff: 'normal' });
    const s = G.Game.state, CB = G.Cabins, RR = G.R;
    const big = Object.keys(G.SHIP).map(id => ({ id, n: CB.slots({ type: id }) })).sort((a, b) => b.n - a.n)[0];
    const sh = RR.newShip(big.id, '산 가브리엘'); s.fleet.ships = [sh]; s.fleet.crew = G.SHIP[big.id].crew[1]; s.fleet.cabinUid = null;
    const rooms = CB.rooms(); for (let i = 1; i < rooms.length; i++) rooms[i] = 'hold';
    R.push('   기함 ' + G.SHIP[big.id].name + ' · 선실 ' + (rooms.length - 1) + '칸 · ' + CB.cols() + '칸씩 한 줄');
    const ids = Object.keys(G.MATE).filter(id => !G.MATE[id].noWander).slice(0, 12);
    s.mates = ids.map(id => ({ id, loyal: 80, role: 'none', sk: { music: 2, speech: 1 } }));
    const M = s.mates;
    // 1·2·7 맞닿음(7은 1의 아래), 4는 떨어짐
    [1, 2, 7, 4].forEach(i => rooms[i] = 'musicroom');
    ok(CB.roomsTouch(1, 2) && CB.roomsTouch(1, 7) && !CB.roomsTouch(2, 7) && !CB.roomsTouch(6, 7), '맞닿음: 1-2(옆) · 1-7(아래) · 2-7(대각선 아님) · 6-7(줄 끝은 이어지지 않음)');
    CB.place(M[0], 1); CB.place(M[1], 4);
    ok(CB.ensembles().length === 0, '떨어진 두 음악실은 앙상블이 아님');
    CB.place(M[1], 2);
    let e = CB.ensembles();
    ok(e.length === 1 && e[0].name === '듀엣' && e[0].n === 2, '맞닿은 두 방 → ' + (e[0] && e[0].name));
    CB.place(M[2], 7);
    e = CB.ensembles(); ok(e[0].name === '트리오', '셋 → ' + e[0].name);
    M[3].sk = { speech: 3 }; CB.place(M[3], 4); rooms[3] = 'musicroom'; rooms[4] = 'musicroom';   // 3이 2와 4를 잇는다
    e = CB.ensembles(); ok(e[0].n === 3, '음악을 모르는 사람은 함께 연주하지 않음 (' + e[0].n + '명)');
    CB.place(M[4], 3);
    e = CB.ensembles(); ok(e[0].name === '콰트로' && e[0].n === 4, '3번 방이 2·4를 이어 넷 → ' + e[0].name);
    ok(CB.ensembleName(5) === '밴드' && CB.ensembleName(6) === '그룹' && CB.ensembleName(7) === '그룹' && CB.ensembleName(10) === '그룹', '5 밴드 · 6 이상 그룹');
    // 실력에 따라
    const fx1 = CB.ensembleFx();
    M.forEach(m => { if (m.sk.music) m.sk = { music: 3, speech: 3 }; });
    const fx2 = CB.ensembleFx();
    ok(fx2.fat > fx1.fat && fx2.disc > fx1.disc && fx2.fad > fx1.fad, '음악·웅변이 높을수록 커짐: 피로 −' + fx1.fat.toFixed(2) + '→−' + fx2.fat.toFixed(2) + ' · 규율 +' + fx1.disc.toFixed(2) + '→+' + fx2.disc.toFixed(2) + ' · 유행 +' + Math.round(fx1.fad * 100) + '%→+' + Math.round(fx2.fad * 100) + '%');
    // 유행
    const home = G.CITY_DATA[s.player.home], g = Object.keys(G.GOOD).sort((a, b) => G.GOOD[b].p - G.GOOD[a].p)[0];
    G.Fad.start({ g, k: 'r', key: home.region, since: s.day, until: s.day + 60, m: 1.6 });
    s.loc.city = home.id; s.loc.via = null;
    const withE = RR.sellPrice(home, g);
    const keep = rooms.slice(); for (let i = 1; i < rooms.length; i++) if (rooms[i] === 'musicroom') rooms[i] = 'hold';
    const noE = RR.sellPrice(home, g);
    for (let i = 0; i < keep.length; i++) rooms[i] = keep[i];
    const want = (1 + 0.6 * (1 + fx2.fad)) / 1.6;
    ok(Math.abs(withE / noE - want) < 0.005, '유행하는 물건 파는 값 ×' + (withE / noE).toFixed(3) + ' (기대 ×' + want.toFixed(3) + ') — ' + noE + '→' + withE + '닢');
    s.loc.via = 'land'; ok(RR.sellPrice(home, g) === noE, '탐험대로 뭍길로 왔으면 악사가 없음'); s.loc.via = null;
    const g2 = Object.keys(G.GOOD)[1]; ok(CB.fadBoost(home, G.Fad.mult(home, g2)) === 1, '유행이 아닌 물건은 그대로');
    // 요리실+식당
    rooms[9] = 'galley'; rooms[11] = 'mess';
    const cook = M[8]; cook.sk = { cook: 3 }; CB.place(cook, 9); CB.place(M[9], 11); M[9].sk = { cook: 2, speech: 2 };
    const far = { mess: CB.fx('mess', 'mess'), galley: CB.fx('galley', 'galley'), meal: CB.galleyMeal() };
    ok(!CB.kitchenLink(), '9·11은 떨어짐');
    rooms[10] = 'mess'; rooms[11] = 'hold'; CB.place(M[9], 10);
    const near = { mess: CB.fx('mess', 'mess'), galley: CB.fx('galley', 'galley'), meal: CB.galleyMeal() };
    ok(CB.kitchenLink() && Math.abs(near.mess / far.mess - 1.25) < 1e-6 && Math.abs(near.galley / far.galley - 1.25) < 1e-6, '맞닿으면 따끈한 밥상: 식당·요리실 효과 ×1.25');
    ok(near.meal && far.meal && near.meal.hot && Math.abs(near.meal.mult - far.meal.mult - 0.25) < 1e-6, '요리실 차림 배율 ' + far.meal.mult.toFixed(2) + '→' + near.meal.mult.toFixed(2));
    // 앙상블의 버프 (2026-12-02): 다른 방 효과 듀엣 ×1.2 · 트리오 ×1.5 · 콰트로 ×2.0 · 밴드 ×2.7(선수상 ×1.5) · 6명부터 없음 · 음악실 자신은 그대로
    {
      const keepR = rooms.slice(), keepM = M.map(m => [m.room, m.roomType, m.sk]);
      M.forEach(m => CB.place(m, null));
      for (let i = 1; i < rooms.length; i++) rooms[i] = 'hold';
      rooms[13] = 'gun'; const gunner = M[11]; gunner.sk = { gun: 3 }; CB.place(gunner, 13);
      const musicians = M.slice(0, 6); musicians.forEach(m => m.sk = { music: 2, speech: 1 });
      const base = CB.fx('gun', 'gun');
      CB.ensembleBuffClear();
      rooms[1] = 'musicroom'; CB.place(musicians[0], 1);
      const solo = CB.fx('musicroom', 'musicroom');
      ok(CB.ensembleBuff(true).mult === 1 && Math.abs(CB.fx('gun', 'gun') - base) < 1e-9, '음악실 하나는 그대로 — 포격실 ' + base.toFixed(3));
      const want = [[2, 1.2, 1], [3, 1.5, 1], [4, 2.0, 1], [5, 2.7, 1.5], [6, 1, 1]], seen = [];
      for (let k = 1; k < 6; k++) { rooms[k + 1] = 'musicroom'; CB.place(musicians[k], k + 1); const eb = CB.ensembleBuff(true), w = want[k - 1], en = CB.ensembles()[0];
        seen.push(en.name + ' ×' + eb.mult + (eb.fig > 1 ? '·선수상×' + eb.fig : ''));
        ok(en.n === w[0] && eb.mult === w[1] && eb.fig === w[2] && Math.abs(CB.fx('gun', 'gun') - base * w[1]) < 1e-9, w[0] + '명 ' + en.name + ': 포격실 ×' + (CB.fx('gun', 'gun') / base).toFixed(2) + ' · 선수상 ×' + eb.fig); }
      // 음악실 자신의 하루 피로는 버프하지 않는다 (사람 수만큼 힘은 늘어나지만 ×버프는 없다)
      M.slice(1, 6).forEach(m => CB.place(m, null)); for (let k = 2; k <= 6; k++) rooms[k] = 'hold';
      ok(Math.abs(CB.fx('musicroom', 'musicroom') - solo) < 1e-9, '음악실 효과 자신은 버프 밖');
      // 선수상: 밴드(5명)면 덕 ×1.5 — 해전·규율·폭풍… R.fleetBonus, 속력 R.shipSpeed
      const fig = G.FIGUREHEADS.find(f => f.battle > 0 && !f.curse); sh.fig = fig.id;
      const fb0 = RR.fleetBonus('battle');
      for (let k = 2; k <= 5; k++) { rooms[k] = 'musicroom'; CB.place(musicians[k - 1], k); }
      CB.ensembleBuffClear();
      const fb5 = RR.fleetBonus('battle');
      ok(Math.abs(fb5 - fb0 * 1.5) < 1e-9, '밴드: 선수상 「' + fig.name + '」 해전 덕 ' + fb0 + '→' + fb5.toFixed(3));
      const other = { fleet: { ships: [Object.assign({}, sh)] } };
      ok(Math.abs(RR.fleetBonus('battle', other.fleet) - fb0) < 1e-9, '다른 함대의 선수상은 그대로');
      // 김소영(「바닷길 노래」): 선장실에 있어도 음악실 1인분 — 넷 + 소영 = 밴드, 목소리를 잃으면 빠짐
      CB.place(musicians[4], null); rooms[5] = 'hold';
      ok(CB.ensembleBuff(true).ens.name === '콰트로', '소영 없이 넷 = 콰트로');
      const oldSk = s.player.sk, oldGiven = s.player.given; s.song = { act: 1, beats: {} }; s.player.sk = Object.assign({}, oldSk, { music: 3, speech: 2 }); s.player.given = '소영';
      let eb = CB.ensembleBuff(true);
      ok(eb.ens.n === 5 && eb.ens.admiral && eb.mult === 2.7 && eb.fig === 1.5 && CB.ensembleNames(eb.ens).indexOf('소영(선장실)') >= 0, '소영이 선장실에서 함께 → ' + eb.ens.name + ' ' + eb.ens.n + '명 (' + CB.ensembleNames(eb.ens).join('·') + ') ×' + eb.mult);
      M.slice(1, 4).forEach(m => CB.place(m, null)); for (let k = 2; k <= 4; k++) rooms[k] = 'hold';
      eb = CB.ensembleBuff(true);
      ok(eb.ens && eb.ens.name === '듀엣' && eb.mult === 1.2, '음악실 하나 + 소영 = 듀엣 ×1.2');
      s.song.voice = { lost: 0, back: 99999, ok: false };
      ok(CB.ensembleBuff(true).mult === 1 && CB.ensembles().length === 0, '목소리를 잃은 동안은 소영이 빠짐');
      delete s.song; s.player.sk = oldSk; s.player.given = oldGiven; delete sh.fig;
      ok(CB.ensembleBuff(true).mult === 1, '보통 제독은 선장실에서 연주하지 않음');
      R.push('   버프 차례: ' + seen.join(' → '));
      M.forEach(m => CB.place(m, null)); for (let i = 0; i < keepR.length; i++) rooms[i] = keepR[i];
      M.forEach((m, i) => { m.sk = keepM[i][2]; if (keepM[i][0] != null) CB.place(m, keepM[i][0]); });
      CB.ensembleBuffClear();
    }
    // 선실 화면
    const p = G.CabinView.open ? G.CabinView.open() : null; await sleep(500);
    const txt = document.body.innerText;
    ok(/콰트로/.test(txt) && /따끈한 밥상/.test(txt) && /음악실 앙상블/.test(txt), '선실 화면: 카드 꼬리표(콰트로·따끈한 밥상)와 효과 줄');
    const t = G.CabinView._totals(); const ens = t.fx.find(x => x.k === 'ens'), fb = t.fx.find(x => x.k === 'fadb');
    R.push('   효과 줄: ' + ens.label + ' 「' + ens.text + '」 · ' + fb.label + ' ' + fb.text);
    window.__shot = true; await new Promise(r => { window.__go = r; });
    document.querySelectorAll('.modal-back .title .x').forEach(x => x.click()); await sleep(200);
    // 바다에서 하루를 계산한다. 별개 사건의 대화는 답을 골라 넘긴다.
    const ui = G.UI;
    const prior = { say: ui.say, alert: ui.alert, ask: ui.ask, choose: ui.choose, confirm: ui.confirm };
    ui.say = ui.alert = async () => {};
    ui.ask = ui.choose = async (_, choices) => choices.find(choice => !choice.disabled)?.value;
    ui.confirm = async () => false;
    try {
      await G.Game.go('sea', { depart: home.id });
      s.fleet.fatigue = 50; s.fleet.discipline = 50;
      await G.Scenes.sea.runDay();
      ok(true, '바다 하루 넘김 — 피로 ' + s.fleet.fatigue.toFixed(2) + ' · 규율 ' + s.fleet.discipline.toFixed(2));
    } finally { Object.assign(ui, prior); }
    return R;
  });
  await page.waitForFunction(() => window.__shot, null, { timeout: 90000, polling: 200 });
  if (process.env.SHOT) await page.evaluate(() => { [...document.body.querySelectorAll('*')].filter(e => e.children.length < 6 && /바다를 그리는 중/.test(e.textContent || '') && getComputedStyle(e).position === 'fixed').forEach(e => e.style.display = 'none'); });
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, timeout: 20000 }).catch(e => console.log('   (스크린숏 못 찍음: ' + e.message.split('\n')[0] + ')'));
  await page.evaluate(() => window.__go());
  let timer;
  const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('바다에서 하루 시험 시간 초과')), 45000); });
  const out = await Promise.race([run, limit]).finally(() => clearTimeout(timer));
  console.log(out.join('\n')); console.log(errs.length ? errs.join('\n') : '콘솔 오류 0');
  } finally { await b.close(); }
})();
