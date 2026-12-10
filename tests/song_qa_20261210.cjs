/* 「바닷길 노래」 QA 2026-12-10 고침 점검 — node tests/song_qa_20261210.cjs   (BROWSER_EXE=크롬 경로 · WEB_BASE=http 주소)
   ① 지금 할 일: 본줄기 먼저, 곁이야기는 뒤에 ② 물러난 왜구 해전은 30일 쉰다 ③ 끝 뒤에는 곁이야기가 열리지 않는다
   ④ 사또에게 보고하면 그 자리에서 장면 ⑤ 마테우스 곁가지는 대서양 쪽 유럽에서만 ⑥ 고향은 처음부터 들른 곳
   ⑦ 사또 말투 ⑧ 나포선 이름 끝 「호」 ⑨ 6막 카드 ⑩ 카디스는 에스파냐 노래 ⑪ 곡부 공묘에 장치 없음 ⑫ 사건 사이 텀 · 건물에 들를 때 */
'use strict';
const path = require('path');
const { pathToFileURL } = require('url');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require('../tools/procedural_art/node_modules/playwright-core')); }
const BASE = process.env.WEB_BASE ? new URL('index.html', process.env.WEB_BASE).href : pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
let passed = 0;
function ok(v, msg) { if (!v) throw new Error('✗ ' + msg); passed++; console.log('  ✓ ' + msg); }
(async function () {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, locale: 'ko-KR', reducedMotion: 'reduce' });
    page.on('pageerror', e => errors.push('PAGEERR ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : raf(fn);
    });
    await page.goto(BASE + (BASE.includes('?') ? '&' : '?') + 'song=1', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { timeout: 120000 });
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const UI = G.UI; window.SAID = []; window.TOASTS = [];
      UI.say = async (t, who) => { SAID.push((who && who.name || '') + ': ' + String(t).slice(0, 60)); };
      UI.ask = async (t, opts) => opts[0].value; UI.alert = async () => {}; UI.fade = async (fn) => { fn && fn(); };
      const t0 = UI.toast; UI.toast = (t) => { TOASTS.push(String(t)); };
      UI.window = (o) => ({ result: Promise.resolve(o.buttons ? o.buttons[o.buttons.length - 1].value : null), el: document.createElement('div'), content: document.createElement('div') });
      G.FX.song = { sec: 1, fast: true };
      G.Scenes.discoveryCard = async () => {}; G.Scenes.discoveryReveal = async () => false; if (G.Names) G.Names.offer = async () => {};
      G.SongStory.start();
      const s = G.Game.state, t = s.song; t.pro = 6; t.prologue = 1; s.flags.prologue = true; t.pass = 1; G.SongStory.contract('qufu');
      s.mates.push({ id: 'sy_woldam', role: 'first', joined: 0, loyal: 90, ev: 1 });
      window.ADV = (n) => { s.date = G.U.addDays(s.date, n); s.day += n; };
      window.TODAY = () => G.U.dayIndex(s.date);
      window.AT = (id) => { const c = G.CITY_DATA[id]; s.loc = { mode: 'city', city: id, lon: c.lon, lat: c.lat, heading: 0 }; SAID.length = 0; return G.SongStory.arrive(c, {}); };
      window.DONE = (id) => G.SongStory.done(id);
      window.G_ = (h) => String(h || '').replace(/<[^>]+>/g, '');
    });
    // ⑥ ⑪ ⑦ ⑧ ⑩
    const a = await page.evaluate(() => {
      const s = G.Game.state, sp = G.SPONSOR.sy_imsato;
      const prize = G.Scenes.battle._t().prizeShip({ type: s.fleet.ships[0].type, name: '왜구선 흑조호', hp: 10, guns: { type: s.fleet.ships[0].guns.type, n: 2 } }).name;
      return { visited: s.visited && s.visited[229], pz: G.Games.puzzleKind(G.DISC.qufu), voice: G.Sponsor.voiceKey(sp), greet: G.Sponsor.line(sp, 'greetFirst'), prize,
        cadiz: G.SongStory.songKey(G.CITY_DATA[8]), lisbon: G.SongStory.songKey(G.CITY_DATA[0]) };
    });
    ok(a.visited === 1, '⑥ 이야기를 시작한 한산도는 들른 곳 — 돌아와도 「처음으로 입항」이 아니다');
    ok(a.pz === null, '⑪ 곡부 공묘에는 유적의 장치가 없다');
    ok(a.voice === 'sato' && /처자/.test(a.greet) && !/제독/.test(a.greet), '⑦ 사또의 말투 — ' + a.greet);
    ok(a.prize === '왜구선 흑조', '⑧ 나포선 이름 끝의 「호」를 뗀다 (우리 배로는 「왜구선 흑조호」)');
    ok(a.cadiz === '0es' && a.lisbon === 0, '⑩ 카디스는 에스파냐 노래, 리스본은 포르투갈 노래');
    // ④ ①
    const b = await page.evaluate(async () => {
      const s = G.Game.state, qufu = G.DISC.qufu;
      const song = s.song; delete s.song;
      const freeSailingLocked = !G.Disc.needMet(qufu) && !G.Disc.available(qufu);
      s.song = song;
      ADV(30);
      const ready = G.Disc.hasHint(qufu.id) && G.Disc.available(qufu);
      const sites = G.Disc.checkLand(qufu.lon, qufu.lat, { search: true }).hits.map(d => d.id);
      const onLand = sites.includes(qufu.id);
      const checks = {sites, hint:G.Disc.hasHint(qufu.id), ready:G.Disc.available(qufu), need:G.Disc.needMet(qufu), opened:G.Disc.opened(qufu), built:G.Disc.built(qufu), loc:s.loc};
      await G.Disc.find(qufu, 'land'); ADV(10);
      const c = G.CITY_DATA[229]; s.loc = { mode: 'city', city: 229, lon: c.lon, lat: c.lat, heading: 0 }; G.Game.sceneName = 'city';
      const sc = G.Game.sceneName; await G.Sponsor.report(G.SPONSOR.sy_imsato);
      return { freeSailingLocked, ready, onLand, checks, report: DONE('a1_report'), contract: s.contract && s.contract.disc, guide: G_(G.SongStory.guide()), dbg: JSON.stringify({ d: s.disc.qufu, said: SAID.slice(-4), toasts: TOASTS.slice(-4), lb: s.song.lastBeat, today: TODAY(), beats: s.song.beats }) };
    });
    if (!b.report || !b.ready || !b.onLand || !b.freeSailingLocked) console.log(JSON.stringify(b));
    ok(b.freeSailingLocked && b.ready && b.onLand, '곡부 공묘: 바닷길 노래의 첫 계약으로 현장 탐색 가능, 자유 항해는 답사 조건 유지');
    ok(b.report && b.contract === 'sy_todaiji', '④ 사또에게 보고하면 그 자리에서 1막 보고 장면 → 도다이지 계약');
    ok(/도다이지 대불/.test(b.guide) && /곁이야기: 항주/.test(b.guide), '① 할 일: 본줄기(도다이지 찾기) 먼저, 항주는 곁이야기 — ' + b.guide);
    // ⑫ 텀 · 건물에 들를 때
    const c = await page.evaluate(async () => {
      ADV(1); await AT(177); const arrive = DONE('a2_hangzhou');
      ADV(3); await G.SongStory.enter(G.CITY_DATA[177], 'trade'); const bld = DONE('a2_hangzhou');
      return { arrive, bld };
    });
    ok(!c.arrive && c.bld, '⑫ 보고 하루 뒤 항주에 들어서면 아직 — 사흘 뒤 교역소에 들를 때 항주 장면');
    // ② ③
    const d = await page.evaluate(async () => {
      const s = G.Game.state, t = s.song;
      t.beats.a2_report = TODAY() - 20; t.beats.a3_stow = TODAY() - 10; t.lastBeat = TODAY() - 10;
      s.loc = { mode: 'sea', lon: 128.6, lat: 33.6, heading: 0 };
      const r0 = G.SongStory.seaPending();
      t.beats.a4_wako = TODAY(); t.lastBeat = TODAY();
      G.StoryBattle.finish({ id: 'song_왜구', storyBattle: { mode: 'song', beat: 'a4_wako' } }, 'lose');
      ADV(4); const r4 = G.SongStory.seaPending(); ADV(27); const r31 = G.SongStory.seaPending();
      t.end = 'done'; const rEnd = G.SongStory.seaPending(); delete t.end;
      return { r0, r4, r31, rEnd, gone: t.beats.a4_wako == null };
    });
    ok(d.r0 && d.gone && !d.r4 && d.r31, '② 왜구 해전에서 물러나면 한 달은 다시 걸리지 않는다');
    ok(!d.rEnd, '③ 아틀란티스(끝) 뒤에는 왜구 같은 곁이야기가 열리지 않는다');
    // ⑨
    const e = await page.evaluate(async () => {
      const s = G.Game.state, t = s.song; window.CARDS = []; const card = G.SongStory.card; G.SongStory.card = (x, y) => { CARDS.push(x + ' ' + y); return Promise.resolve(); };
      s.loc = { mode: 'sea', lon: 80, lat: 5, heading: 0 }; const p = G.SongStory.seaPending(); await G.SongStory.atSea(); G.SongStory.card = card;
      return { p, cards: CARDS, act: t.act };
    });
    ok(e.p && e.cards.includes('제6막 돌 속의 도시') && e.act === 6, '⑨ 동아시아를 떠나 서쪽 바다로 — 제6막 돌 속의 도시');
    // ⑤
    const f = await page.evaluate(() => {
      const t = G.Game.state.song, B = G.SongStory.beat('r4_same');
      return { where: B.where, a9: G.SongStory.beat('a9_mateus').where, opt: !!B.opt };
    });
    ok(f.where === 'atlantic' && f.a9 === 'atlantic' && f.opt, '⑤ 마테우스·자코모의 곁가지는 이베리아·프랑스·북유럽에서만');
    ok(!errors.length, '콘솔 오류 0' + (errors.length ? '\n' + errors.slice(0, 8).join('\n') : ''));
    console.log('\n통과 ' + passed);
  } finally { await browser.close(); }
})().catch(e => { console.error(e.message || e); process.exit(1); });
