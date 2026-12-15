/* 1480~1600 날짜를 하루씩 정산하면서 항해·탐험·해전 동작을 반복한다.
   node tools/qa_longrun/travel1600.cjs [--ganghui | --full-fleet | --pirate-king] (FIRST, COUNT, SLOTS, OUT으로 분할 실행 가능)
   장면 사이에는 시험 위치와 함대를 넣는다. 날짜와 세계 기록은 같은 판에서 이어 간다.
   화면 속도는 따로 측정한다. 여기서는 바다·해전 그림과 대화·미니게임을 생략한다. */
'use strict';
const fs = require('node:fs'), path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '../..');
const king = process.argv.includes('--pirate-king');
const full = king || process.argv.includes('--full-fleet'), ganghui = full || process.argv.includes('--ganghui');
const out = path.resolve(process.env.OUT || 'artifacts/qa-travel-1480-1600/' + (king ? 'pirate-king-hc' : full ? 'full-fleet' : ganghui ? 'ganghui' : 'runs'));
const first = +(process.env.FIRST || 1);
const cases = process.env.CASES ? process.env.CASES.split(',').map(Number) :
  Array.from({ length: +(process.env.COUNT || 20) }, (_, i) => first + i);
if (!cases.length || cases.some(id => !Number.isSafeInteger(id) || id < 1) || new Set(cases).size !== cases.length) throw Error('회차 번호 확인');

function setup(seed) {
  Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const frame = requestAnimationFrame.bind(window);
  window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : frame(cb);
  document.addEventListener('DOMContentLoaded', () => {
    G.Game.prepareRenderer = async () => true;
    G.Game.ensureRenderer = () => true;
    G.Game.prewarmCity = () => {};
  }, { once: true });
}

async function play({ id, seed, nation, job, egg }) {
  const { Game, State, UI, U, R } = G;
  const { sea, land, battle, city } = G.Scenes;
  const report = { id, seed, nation, job, egg, version: G.Scenes.title.version, samples: [], heirs: [] };
  const now = () => performance.now(), start = now();
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const round = n => +n.toFixed(2);
  const times = { day: [], month: [], year: [], sea: [], battle: [], land: [], enterBattle: [] };
  const slow = [];
  UI.say = UI.talk = UI.alert = UI.toast = async () => {};
  UI.fade = async cb => cb?.();
  UI.confirm = async () => false;
  UI.number = UI.prompt = async () => null;
  G.OldGuard.pick = async () => [];
  const openWindow = UI.window;
  UI.window = function (options) {
    const win = openWindow.apply(this, arguments);
    if (options.title === '보관함 물려주기') {
      const all = [...document.querySelectorAll('.modal-back button')].find(b => b.textContent.includes('모두 물려준다'));
      check(all, '물려주기 단추 없음');
      all.click();
    }
    return win;
  };
  UI.choose = UI.ask = async (title, choices) => {
    const opts = choices.map((o, i) => typeof o === 'string' ? { label: o, value: i } : o)
      .filter(o => o && !o.dis && !o.disabled);
    return (opts.find(o => /성인 친족|피해 간다|도망|거절|지나간다|물러|나중|닫기/.test(o.label)) || opts[0])?.value;
  };
  G.Games.puzzle = async () => false;
  G.Games.duel = async () => 'flee';
  G.Games.landWar = async opt => ({ res: 'retreat', left: opt.party || 1, leaderDown: false });
  G.Ending.playDeath = async () => {};
  G.Town.available = () => false;
  city.preloadImages = async () => {};
  sea.noRender = battle.noRender = true;
  G.Ship3D.warm = () => {};
  G.Ship3D.draw = () => true;
  G.TerrainArt.draw = () => null;
  G.Party.draw = () => [];
  await Game.ensureGeo();
  G.Nav.init();
  if (!egg) U.rng = U.makeRng(seed);
  const lg = [];
  lg[G.NATIONS[nation].lang] = 3;
  const s = Game.state = egg ? Game.state : State.newGame({ name: '장기 시험 ' + id, nation, job, age: 21 + id % 6,
    birth: { m: 5, d: 15 }, st: { str: 60, int: 66, mar: 64, cha: 60 },
    sk: { ...G.JOBS.find(j => j.id === job).skills }, lg, diff: 'normal', byNation: true });
  s.flags.prologue = true;
  const defaults = { ...s.settings };
  Object.assign(s.settings, { res: .35, autosave: false, music: 0, sound: 0 });
  async function save(year) {
    const settings = s.settings;
    s.settings = defaults;
    try { await window.qaSave(year); } finally { s.settings = settings; }
  }
  const date = () => U.dateNum(s.date);
  const initial = s.day, origin = U.dayIndex(s.date);
  report.start = date();
  const firstFleet = egg && JSON.stringify(s.fleet.ships);
  const check = (v, message) => { if (!v) throw Error(date() + ' ' + Game.sceneName + ' ' + message); };
  function record(k, t) {
    const dt = now() - t;
    times[k].push(dt);
    if (dt >= 16) slow.push({ date: date(), k, ms: round(dt) });
  }
  for (const [obj, method, key] of [[Game, 'newDay', 'day'], [G.World, 'newMonth', 'month'], [G.World, 'newYear', 'year']]) {
    const fn = obj[method];
    obj[method] = function () {
      const t = now(), result = fn.apply(this, arguments);
      record(key, t);
      return result;
    };
  }
  async function settle() {
    const until = now() + 30000;
    while (UI.busy() || Game.scene.runtime?.()?.busy || (Game.scene === city && city.isBusy())) {
      const dialog = [...document.querySelectorAll('.modal-back')].at(-1);
      check(now() < until, '대기 초과 ' + (dialog?.textContent || '').slice(0, 90));
      const buttons = [...(dialog?.querySelectorAll('button:not(:disabled), .choice:not(.dis)') || [])];
      const close = buttons.find(b => /닫기|그만|건너뛰|확인|계속|나중/.test(b.textContent)) || buttons.at(-1);
      close?.click();
      if (Game.scene === land && land.runtime().wildlifeCharge) land.update(.1);
      await sleep(0);
    }
  }
  async function port() {
    Game.go('city', { cityId: s.player.home, load: true });
    await settle();
  }
  async function passTo(y) {
    const target = U.dayIndex({ y, m: 1, d: 1 });
    while (U.dayIndex(s.date) < target) {
      if (s.life?.end) {
        await Promise.race([G.Family.retire(true), sleep(15000).then(() => {
          throw Error('계승 선택 대기 초과 ' + document.querySelector('.modal-back')?.textContent?.slice(0, 80));
        })]);
        await settle();
        check(!s.life?.end, '계승 지연');
        report.heirs.push(date());
      }
      const before = s.day;
      Game.passDays(Math.min(365, target - U.dayIndex(s.date)));
      check(s.day > before && Game.state === s, '날짜 정지');
      await sleep(0);
    }
    check(date() === y * 10000 + 101, '목표일 불일치');
  }
  // 항해는 먼바다 5곳에서 서로 다른 침로로, 육지는 지형이 다른 5곳에서 걷는다.
  const ocean = [[-30, 32], [60, -15], [-152, 20], [-30, -25], [152, 31]];
  const inland = [[10, 24], [103, 46], [-60, -9], [23, 53], [81, 24]];
  for (let i = 0; i <= 12; i++) {
    if (i) await passTo(i === 12 ? 1599 : 1480 + i * 10);
    const sample = { date: date(), generation: s.player.generation || 1 };
    const [lon, lat] = ocean[(id + i) % ocean.length];
    const heading = ((id + i) % 8) * Math.PI / 4;
    const fleet = ['galleon', 'caravel', 'galley', 'junk', 'carrack'].slice(0, 2 + (id + i) % 4);
    Object.assign(s.fleet, { ships: egg ? JSON.parse(firstFleet) : fleet.map(type => R.newShip(type)), crew: egg ? egg.crew : fleet.length * 65,
      food: 600, water: 600, fatigue: 0, discipline: 100, daysOut: 0, scurvy: 0 });
    if (egg) {
      if (G.qaFleet) G.qaFleet.fit();
      sample.admiral = s.player.name;
      sample.fleet = s.fleet.ships.map(sh => sh.type);
      check(sample.generation > 1 || (sample.admiral === egg.name && s.player.look === egg.look), '이강희 제독 연결 오류');
    } else s.player.gold = 5000000;
    s.loc = { mode: 'sea', lon, lat, heading };
    Game.go('sea', { fresh: true });
    sea.takeCourse(heading);
    const rt = sea.runtime(), before = s.day;
    rt.speed = 4;
    for (let n = 0; n < 64 && Game.scene === sea; n++) {
      if (rt.paused && !rt.busy) sea.takeCourse(heading);
      const t = now();
      sea.update(.1);
      record('sea', t);
      await settle();
    }
    sample.sailDays = s.day - before;
    sample.sailDistance = round(G.Geo.dist(lon, lat, s.loc.lon, s.loc.lat));
    check(sample.sailDistance > 0 && sample.sailDays > 0, '항해 정지');
    const t0 = now();
    if (Game.scene !== battle) Game.go('battle', { npc: { kind: 'pirate', n: G.qaFleet ? 7 : 2 + (id + i) % 4 } });
    record('enterBattle', t0);
    if (G.qaFleet) {
      sample.loadout = G.qaFleet.report();
      check(sample.loadout?.verified === 7, '해전 장비 확인 누락');
    }
    const fight = battle.runtime();
    sample.ships = fight.ships.length;
    sample.balls = 0;
    battle.pause(false);
    for (let n = 0; n < 450 && Game.scene === battle && !fight.over; n++) {
      const t = now();
      battle.update(.1);
      record('battle', t);
      sample.balls = Math.max(sample.balls, fight.balls.length);
      if (fight.busy || UI.busy()) await settle();
    }
    await settle();
    sample.simSeconds = round(fight.simT || 0);
    sample.ended = !!fight.over;
    check(sample.simSeconds > 0 && fight.ships.every(b => Number.isFinite(b.x + b.y + b.hp)), '해전 정지 또는 좌표 오류');
    Game.go('land', { from: s.player.home });
    const l = s.loc, walk = land.runtime(), day = s.day;
    const [x, y] = land.landPoint(...inland[(id + i * 3) % inland.length]);
    l.lon = walk.cam.lon = x; l.lat = walk.cam.lat = y;
    sample.terrain = G.Geo.terrain(x, y);
    land.setSpeed(4);
    let angle = heading;
    for (let n = 0; n < 34 && Game.scene === land; n++) {
      if (!walk.dir || walk.paused) {
        walk.dir = [Math.cos(angle), Math.sin(angle)];
        walk.paused = false; angle += Math.PI / 3;
      }
      const t = now();
      land.update(.1);
      record('land', t);
      await settle();
    }
    sample.walkDays = s.day - day;
    sample.walkDistance = round(G.Geo.dist(x, y, l.lon, l.lat));
    check(sample.walkDistance > 0 && sample.walkDays > 0, '탐험 정지');
    sample.end = date();
    report.samples.push(sample);
    await port();
    await window.progress({ id, ...sample, elapsed: round((now() - start) / 1000) });
    if (G.qaPirates && i === 4) {
      report.king = await G.qaPirates({ id, port, settle, check, date, sleep });
      report.successorKings = [];
      if (id === 1) await save(1520);
    }
    if (G.qaPirates && (i === 8 || i === 12)) {
      const previous = report.successorKings.at(-1) || report.king;
      check(G.Lair.st().kings?.some(k => k.gen === previous.generation && k.d === previous.achieved), '선대의 해적왕 기록 유실');
      report.successorKings.push(await G.qaPirates({ id, port, settle, check, date, sleep }));
    }
  }
  await passTo(1600);
  if (report.king) {
    report.king.history = G.Lair.st().kings;
    check(G.Lair.heldCount() === 7 && G.Lair.securedCount() === 7, '평정한 바다 수 불일치');
    check(G.Achieve.done('pirateking') && s.achv.pirateking.d === report.successorKings[1].achieved, '3대 해적왕 달성일 불일치');
    report.king.inherited = true;
    if (id === 1) { G.qaFleet.fit(); await save(1600); }
  }
  report.end = date();
  report.days = s.day - initial;
  check(report.days === U.dayIndex(s.date) - origin && times.day.length === report.days, '일수 불일치');
  report.times = {};
  for (const [k, a] of Object.entries(times)) {
    a.sort((x, y) => x - y);
    report.times[k] = { count: a.length, mean: round(a.reduce((v, x) => v + x, 0) / a.length),
      p95: round(a[Math.ceil(a.length * .95) - 1]), max: round(a.at(-1)), over50: a.filter(x => x > 50).length };
  }
  report.slow = slow.sort((a, b) => b.ms - a.ms).slice(0, 25);
  report.seconds = round((now() - start) / 1000);
  return report;
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox', '--allow-file-access-from-files',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--use-angle=d3d11', '--enable-gpu'] });
  let next = 0;
  async function worker() {
    while (next < cases.length) {
      const id = cases[next++], seed = 20261215 + id * 1721;
      const file = path.join(out, String(id).padStart(2, '0') + '.json');
      const errors = [];
      const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
      let timer;
      try {
        page.on('pageerror', e => errors.push(e.stack || e.message));
        page.on('console', m => {
          if (m.type() !== 'error') return;
          const reason = m.text() + ' ' + decodeURI(m.location().url);
          errors.push(reason);
          console.error(id, reason);
        });
        await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
        await page.exposeFunction('progress', row => console.log(JSON.stringify(row)));
        await page.addInitScript(setup, seed);
        await page.goto(pathToFileURL(path.join(root, 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 90000 });
        await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { timeout: 90000 });
        const nation = ['PT', 'KR', 'ES', 'EN', 'OT'][(id - 1) % 5], job = id % 2 ? 'explorer' : 'conq';
        const egg = ganghui ? await require('./ganghui.cjs')(page, { nation, job, seed }) : null;
        if (full) await page.evaluate(require('./full_fleet.cjs'), king);
        if (king) {
          await page.evaluate(require('./pirate_king.cjs'));
          await page.exposeFunction('qaSave', async year => {
            const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => G.State.exportNow())]);
            await file.saveAs(path.join(out, 'PirateKing-' + year + '.json'));
          });
        }
        if (egg) console.log(id, JSON.stringify(egg));
        const data = await Promise.race([page.evaluate(play, { id, seed, nation, job, egg }),
          new Promise((_, reject) => { timer = setTimeout(() => reject(Error('회차 시간 초과')), 480000); })]);
        fs.writeFileSync(file, JSON.stringify({ ...data, errors }, null, 2));
        console.log(id, data.end, data.seconds, errors);
        if (errors.length) process.exitCode = 1;
      } catch (e) {
        console.error(id, e.message, errors);
        fs.writeFileSync(file, JSON.stringify({ id, seed, errors, failure: e.stack }, null, 2));
        process.exitCode = 1;
      } finally { clearTimeout(timer); await page.close(); }
    }
  }
  try { await Promise.all(Array.from({ length: Math.min(cases.length, +(process.env.SLOTS || 3)) }, worker)); }
  finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
