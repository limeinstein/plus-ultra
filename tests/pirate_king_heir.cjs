/* file://에서 은퇴·사망 계승, 일곱 섬의 반란과 업적, 현상금·나포·옛 일지 복원을 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title');
    const start = await page.evaluate(async () => {
      const { Game, State, Lair: L, Achieve: A, Wanted: W, Captains: C, UI, U, Family: F } = G;
      await Game.ensureGeo();
      const say = [], check = (v, msg) => { if (!v) throw new Error(msg); };
      UI.alert = UI.say = async text => { say.push(text); };
      UI.ask = UI.choose = async (_, rows) => rows[0].value;
      UI.fade = async fn => fn();
      UI.prompt = async (_, v) => v;
      UI.confirm = async () => true;
      G.BALANCE.oldGuard.kinChance = 0;
      F.pickStorage = async () => [];
      State.save = () => false;
      State.saveAsync = async () => ({ ok: false });
      const progress = () => A.progress(A.get('pirateking'));
      function fresh() {
        const s = State.newGame({ name: '이해진', surname: '이', given: '해진', nation: 'PT', job: 'explorer', age: 40, birth: { m: 1, d: 1 },
          st: { str: 65, int: 65, mar: 65, cha: 65 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
        s.settings.res = 0.35;
        s.settings.autosave = false;
        s.flags.prologue = true;
        s.rain = { asked: true };
        U.rng = U.makeRng(20261215);
        return s;
      }
      function pass(days) {
        const s = Game.state;
        s.date = U.addDays(s.date, days);
        s.day += days;
      }
      async function succeed(forced) {
        const s = Game.state;
        const k = { sex: forced ? 'm' : 'f', born: { y: s.date.y - 18, m: 1, d: 1 }, sk: {}, lg: {}, edu: {}, bond: 70 };
        s.player.kids = [k];
        F.setKidName(k, forced ? '지호' : '수현');
        await F.succeed(k, forced);
      }
      async function restore(raw = State.serialize()) {
        const launch = Game.launch;
        Game.state = State.deserialize(raw);
        Game.launch = async () => {};
        try { await Game.resume(); } finally { Game.launch = launch; }
        return Game.state;
      }
      function fleet(z, p) {
        const n = { id: p.id, kind: 'pirate', zone: z, n: 2, K: 0.4, hostile: true,
          ships: G.Ships.enemyTypes('pirate', z, null, 2, 0.4, Game.state.date.y) };
        check(C.forceNamed(n, p.id), '이름난 해적 출현 실패 ' + p.id);
        return n;
      }
      function win(n, captured = false) {
        const lines = [], ships = [{ side: 'en', flag: true, captured, sunk: !captured }];
        C.afterBattle(n, 'win', ships, lines);
        L.afterBattle(n, 'win', ships, lines);
        return lines.join(' ');
      }
      function at(d) { Game.state.loc = { mode: 'sea', lon: d.dock[1], lat: d.dock[0], heading: 0 }; }
      const s = fresh();
      L.list().forEach(d => L._hold(d.zone));
      check(A.check().some(a => a.id === 'pirateking'), '초대 업적');
      const first = s.achv.pirateking.d, held = JSON.stringify(s.lair.held);
      s.achv.tradeking = { d: first };
      s.achvPend = ['pirateking', 'tradeking'];
      W.st().due.lair_med_1 = 50000;
      W.st().paid.lair_med_2 = s.day;
      pass(365 * 20);
      await succeed(false);
      check(s.player.generation === 2 && !A.done('pirateking') && !A.titles().includes('해적왕') && progress().have === 0, '2대 업적 초기화');
      check(s.achv.tradeking.d === first && s.achvPend.join() === 'tradeking' && s.lair.kings[0].d === first, '다른 업적·선대 기록');
      s.achvPend = [];
      check(W.due() === 50000 && W.st().paid.lair_med_2 != null, '선대 현상금');
      check(!A.check().some(a => a.id === 'pirateking'), '소유만으로 재달성');
      check(L.heldCount() === 7 && say.some(t => t.includes('반란 두목')), '계승 안내');
      const awards = document.createElement('div');
      A.page(awards);
      const row = [...awards.querySelectorAll('.achv-row')].find(el => el.querySelector('.nm').textContent === '해적왕');
      check(row && row.textContent.includes('0 / 7') && row.textContent.includes('반란 두목 2명'), '업적 수첩');
      for (const d of L.list()) {
        const c = G.CITY_DATA[d.id];
        check(c.name === d.place && !G.Scenes.city.entryCheck(c) && G.R.facilities(c).shipyard && G.Scenes.city.buildings(c).some(b => b.kind === 'lairhq'), '시설 ' + d.place);
        check(G.PirateAct.k(d.zone) > 0 && C.namedFree(d.zone).filter(p => p.lair).length === 3, '수배자 부족 ' + d.place);
      }
      const d = L.data('med');
      at(d);
      const a = C.namedFree('med').find(p => p.lair);
      const n = fleet('med', a);
      L.afterBattle(n, 'lose', [], []);
      L.afterBattle({ kind: 'pirate', zone: 'med' }, 'win', [], []);
      L.afterBattle({ kind: 'pirate', zone: 'med', cap: { id: 'prom', name: '수배 명부 밖' } }, 'win', [], []);
      check(!L.kills('med').length && !L.spawn([]), '패배·무명·미수배');
      win(n, true);
      L.afterBattle(n, 'win', [], []);
      check(L.kills('med').length === 1 && !L.kills('atl').length && !L.spawn([]), '중복 또는 다른 바다');
      const recruit = W.st().recruits[a.id].id;
      const b = W.rumorPick('med', true);
      check(b && b.id !== a.id, '소문');
      win(fleet('med', b));
      check(!L.spawn([]) && L.html().includes('2/3명') && L.progressNote('med').includes('2/3명'), '셋 이전에는 숨김');
      const due = W.due();
      await restore();
      check(W.due() === due && L.kills('med').length === 2 && G.MATE[recruit].wantedFace === 'wanted/' + a.aliasOf, '나포·수배·진척 복원');
      const target = W.rumorPick('med', true);
      const third = fleet('med', target);
      Object.assign(Game.state.loc, { lon: 15, lat: 36 });
      Game.go('battle', { npc: third });
      window.testHeir = { say, check, fresh, pass, succeed, restore, fleet, win, at, progress, first, held, recruit, due };
      return { id: target.id, due, zone: G.Scenes.battle.runtime().npc.fightZone };
    });
    assert.equal(start.zone, 'med');
    // 해전 규칙으로 결과 창과 귀환까지 진행한다. 이 시험에서 적선의 침몰만 직접 지정한다.
    async function finish() {
      await page.waitForFunction(() => G.Game.sceneName === 'battle' && G.Scenes.battle.runtime().ships.length);
      await page.evaluate(() => {
        const B = G.Scenes.battle;
        B.runtime().ships.filter(b => b.side === 'en').forEach(b => Object.assign(b, { alive: false, sunk: true, hp: 0 }));
        const timer = setInterval(() => {
          if (G.Game.sceneName !== 'battle') return clearInterval(timer);
          if (!G.UI.busy()) B.update(1 / 6);
          const modal = [...document.querySelectorAll('#ui .modal-back')].pop();
          if (modal) ([...modal.querySelectorAll('.btn')].pop() || modal.querySelector('.dlg') || modal).click();
        }, 40);
      });
      await page.waitForFunction(() => G.Game.sceneName === 'sea', null, { timeout: 60000 });
    }
    await finish();
    const seen = await page.evaluate(async id => {
      const { check, say } = testHeir, { Game, Lair: L, Scenes: { sea } } = G;
      check(L.kills('med').includes(id) && G.Wanted.st().due[id] && !L.spawn([]), '세 번째 승리와 먼바다');
      check(say.some(t => t.includes('밀서')), '반란 안내');
      Game.go('sea', { depart: L.data('med').id });
      const ctx = Game.canvases().overlay.getContext('2d'), draw = ctx.fillText, labels = [];
      ctx.fillText = function (text) { labels.push(text); draw.apply(this, arguments); };
      try { for (let i = 0; i < 3; i++) sea.update(1 / 30); } finally { ctx.fillText = draw; }
      const fleets = sea.runtime().npcs.filter(n => n.rebellion);
      check(fleets.length === 1 && !L.spawn(fleets), '반란 함대 중복');
      const n = fleets[0];
      check(n.hostile && n.chiefNo === 0 && labels.includes(n.label) && n.label.includes('반란 두목'), '바다 표식 ' + labels);
      await sea.encounterForTest(n, true);
      const save = G.State.deserialize(G.State.serialize());
      check(save.battle.npc.rebellion === 2 && save.battle.npc.chiefNo === 0, '해전 일지의 반란 두목');
      return n.cap.name;
    }, start.id);
    await finish();
    console.log('통과 — 계승과 본부 유지, 현상수배 3명, 항해 화면 표식과 해전', seen);
    const result = await page.evaluate(async () => {
      const { say, check, pass, restore, succeed, win, at, fleet, progress, first, held, recruit, fresh } = testHeir;
      const { Lair: L, Captains: C, Wanted: W, Achieve: A, UI, Game, State, BALANCE: { lair: cfg } } = G;
      const s = await restore();
      check(L.revolt('med').beat === 1 && L.chiefWait('med') === cfg.nextChief && !L.spawn([]), '두목 대기 복원');
      const before = s.player.gold;
      let count = 0;
      for (const d of L.list()) {
        const z = d.zone;
        at(d);
        if (z !== 'med') {
          for (let j = 0; j < 3; j++) {
            const p = W.rumorPick(z, true);
            check(p && p.zones.includes(z), '소문 부족 ' + z);
            win(fleet(z, p));
            check(L.kills(z).length === j + 1, '수배자 진척 ' + z);
          }
          const chief = L.spawn([]);
          check(chief && chief.chiefNo === 0 && chief.lairChief === z, '첫째 두목 ' + z);
          L.engage(chief);
          L.afterBattle(chief, 'lose', [], []);
          check(!L.spawn([]) && L.chiefWait(z) === cfg.cool, '패배 후 대기');
          pass(cfg.cool);
          win(L.spawn([]));
          win(chief);
          check(L.revolt(z).beat === 1 && !L.spawn([]), '첫째 중복 또는 다음 출현');
        }
        pass(cfg.nextChief);
        const next = L.spawn([]);
        check(next && next.chiefNo === 1 && next.cap.name === d.rebels[1].name, '둘째 두목 ' + z);
        win(next);
        check(!L.spawn([]) && L.held(z) && progress().have === ++count, '평정 후 ' + z);
        if (count !== L.list().length) check(!A.check().some(a => a.id === 'pirateking'), '조기 달성');
        if (z !== 'east') s.lair.tell = [];   // 같은 대화는 마지막 바다에서만 확인한다.
      }
      check(s.player.gold === before && held === JSON.stringify(s.lair.held), '점령 보상이나 소유일 변경');
      const popups = [], open = UI.window;
      UI.window = function (options) {
        if (options.title !== '업적 달성') return open.apply(this, arguments);
        popups.push(options.html);
        return { result: Promise.resolve() };
      };
      await L.tell();
      UI.window = open;
      const award = s.achv.pirateking;
      check(award && award.d !== first && A.titles().includes('해적왕') && progress().done, '새 달성일·칭호');
      check(s.player.gold === before + A.get('pirateking').gold && !A.check().some(a => a.id === 'pirateking'), '보상 한 번');
      check(popups.some(t => t.includes('반란 두목')) && say.some(t => t.includes('새 깃발')), '새 업적 장면');
      const due = W.due();
      await restore();
      check(A.done('pirateking') && progress().done && L.st().kings.length === 1, '완료 저장');
      pass(365 * 20);
      await succeed(true);
      check(!A.done('pirateking') && progress().have === 0 && L.st().kings.length === 2 && L.heldCount() === 7, '사망 계승');
      check(L.list().every(d => !L.kills(d.zone).length && !L.chiefWait(d.zone) && C.namedFree(d.zone).filter(p => p.lair).length === 3), '3대 재도전');
      check(W.due() === due && G.MATE[recruit], '3대 정산과 나포 동료');
      // 활동 중인 일반 수배자가 한 명도 없어도 세 명을 만난다. 경계에서 잡힌 사람은 싸운 바다에만 센다.
      const third = Game.state;
      const d = L.data('med');
      C.pirates().filter(p => !p.lair).forEach(p => { W.st().gone[p.id] = 'test'; });
      const crossed = fleet('med', W.rumorPick('med', true));
      crossed.fightZone = 'atl';
      win(crossed);
      check(!L.kills('med').length && L.kills('atl')[0] === crossed.cap.id && W.posters('med').length === 3, '해역 경계의 승리와 빈자리 보충');
      const port = G.CITY_DATA[d.ref];
      third.loc = { mode: 'city', city: port.id, lon: port.lon, lat: port.lat, via: 'sea' };
      const board = W.board(port);
      await new Promise(resolve => setTimeout(resolve, 150));
      const winEl = document.querySelector('.wp-board-content')?.closest('.win');
      check(winEl && winEl.querySelectorAll('.wp-card').length === 3 && winEl.textContent.includes('반란 두목'), '현상수배 벽보');
      winEl.querySelector('.btn').click();
      await board;
      const balance = third.player.gold + W.due();
      G.Scenes.city.say = async () => {};
      await W.claim(port);
      check(!W.due() && third.player.gold === balance && L.kills('atl').length === 1, '현상금 정산은 단서와 별개');
      at(d);
      for (let i = 0; i < 3; i++) {
        check(W.posters('med').length === 3 - i, '남은 수배자 ' + i);
        win(fleet('med', W.rumorPick('med', true)));
      }
      const rebel = L.spawn([]);
      check(rebel.rebellion === 3, '3대 반란 함대');
      const sea = G.Scenes.sea.runtime();
      sea.npcs.push(rebel);
      sea.chase = rebel;
      await succeed(true);
      check(!sea.chase && !sea.npcs.includes(rebel) && !L.kills('med').length && !L.spawn(sea.npcs), '반란 중 항해에서 계승');
      win(rebel);
      check(!L.revolt('med').beat, '선대의 반란 함대가 새 제독의 실적으로 잡혔다');
      fresh();
      L._hold('atl');
      L._reveal('med');
      await succeed(false);
      check(L.hunting('atl') && !L.revolt('med') && !L.held('med') && L.revealed('med'), '일부 섬 계승');
      L._hold('med');
      check(progress().have === 1 && !L.revolt('med'), '새로 점령한 섬');
      // 대수와 반란 기록이 없던 일지에서 기존 업적을 옮기는 경우와 현 제독이 직접 얻은 경우
      const old = fresh();
      L.list().forEach(d => L._hold(d.zone));
      A.check();
      pass(365 * 25);
      old.player.generation = 2;
      old.player.since = old.date.y - 1;
      delete old.lair.generation;
      delete old.lair.revolts;
      const oldSave = State.serialize();
      await restore(oldSave);
      check(progress().have === 0 && !A.done('pirateking') && L.st().kings.length === 1, '옛 선대 일지');
      const recent = State.deserialize(oldSave);
      recent.achv.pirateking.d = G.U.dateNum(recent.date);
      Game.state = recent;
      await restore();
      check(A.done('pirateking') && progress().have === 7, '옛 본인 일지');
      return { count, earned: award.d, due };
    });
    assert.equal(result.count, 7);
    assert.deepEqual(errors, []);
    console.log('통과 — 일곱 바다 평정·재달성·보상 1회, 3대·일부 섬 계승과 옛 일지, 오류 0건', result);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
