/* 다섯 왕녀의 특명, 전용 장면, 혼인, 달력으로 7년 간격과 옛 저장을 검사한다. */
'use strict';
const path = require('path');
const assert = require('assert/strict');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined,
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.setDefaultNavigationTimeout(120000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    const root = path.resolve(__dirname, '..');
    await page.goto((process.env.WEB_BASE && new URL('index.html', process.env.WEB_BASE).href) || pathToFileURL(path.join(root, 'index.html')).href);
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title');
    const visited = await page.evaluate(async () => {
      const P = G.Princess, U = G.U, list = G.PRINCESS_STORIES;
      function check(cond, label) { if (!cond) throw Error(label); }
      const fresh = () => {
        const s = G.Game.state = G.State.newGame({ name: '항해 시험', nation: 'PT', job: 'adventurer', age: 28,
          birth: { m: 5, d: 10 }, st: { str: 60, int: 65, mar: 70, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
        s.date = { y: 1484, m: 2, d: 29 }; s.settings.autosave = false; s.settings.res = 0.35;
        s.player.fame = 52000; s.player.fameBy = null; G.Fame.sync();
        return s;
      };
      let spoken = [], choice = '', frames = new Set(), dilaraSave;
      G.UI.say = async (text, speaker) => {
        spoken.push({ text, speaker });
        const img = document.querySelector('.famscene img');
        if (img) { await img.decode(); check(img.naturalWidth === 1881, img.src); frames.add(img.src.split('/').pop()); }
      };
      G.UI.ask = async (text, options) => text === G.PRINCESS_LINES.ask || text === G.PRINCESS_LINES.proposeAsk ? 'yes' : choice;
      G.UI.alert = async () => {}; G.UI.toast = () => {};
      G.Achieve.scene = async () => {};   // 혼인 때 따라오는 업적 창만 건너뛴다.
      await G.Game.ensureGeo();
      const done = [];
      for (let i = 1; i < list.length; i++) {
        const d = list[i]; let s = fresh(); frames = new Set(); spoken = [];
        const rng = U.rng;
        U.rng = () => (i + 0.5) / list.length;
        try { check(P.daily()[0].text.includes(d.name), d.name + ' 소환'); } finally { U.rng = rng; }
        const sp = G.SPONSOR[s.princess.sp], port = G.CITY_DATA[d.port], target = G.CITY_DATA[d.target];
        check(G.Court.realmOf(sp).id === d.realm && P.palaceItems(sp)[0].label === d.title, d.title);
        await P.onEnter(sp);
        check(s.princess.stage === 1 && s.known.includes(port.id) && P.html().includes(port.name), '출발 ' + d.name);
        s.loc = { mode: 'sea', lon: port.dock[1], lat: port.dock[0] };
        if (d.fleet) {
          const npc = P.spawn([]);
          check(npc && npc.lady === d.id && P.encounterText(npc).includes(d.fleet), '해상 추적 ' + d.name);
          P.afterBattle(npc, 'win', [], []); await P.tell();
        } else {
          check(!P.spawn([]), '비전투 사건');
          await P.arrival(port);
        }
        check(s.princess.stage === 2 && s.known.includes(target.id) && P.html().includes(d.trace), '단서 기록');
        s = G.Game.state = G.State.deserialize(G.State.serialize());
        check(s.princess.lady === d.id && !P.daily().length, '저장 후 인물 유지');
        choice = String(1 - d.answer); await P.arrival(target);
        check(s.princess.stage === 2 && spoken.some(l => l.text === d.retry), '선택 재시도');
        choice = String(d.answer); await P.todo(target)[0].onClick();
        check(s.princess.stage === 3 && spoken.some(l => l.text === d.greeting && l.speaker.half[0].endsWith(d.id + '_half')), '무릎상과 구출');
        check(await P.onEnter(sp), '귀환');
        check(s.player.wife === d.id && P.title() === '부마' && G.Court.rank(G.COURT.realms[d.realm]) === 1, '혼인과 작위');
        if (d.realm === 'OT') dilaraSave = G.State.serialize();
        for (const k of ['clue', 'rescue', 'return', 'wedding']) check(frames.has(d.id + '_' + k + '.webp'), '실제 장면 ' + d.id + k);
        check(spoken.some(l => l.text === d.proposal), '고유 청혼');
        s.date = { y: 1491, m: 2, d: 27 }; check(!P.daily().length, '7년 전날');
        s.date.d = 28; check(P.daily().length === 1 && s.princess.lady !== d.id, '윤년에서 7년 되는 날');
        check(P.title() === '부마' && G.Family.wifeSpeaker().name === d.name && G.Game.hud.titleTip().includes(G.COURT.realms[d.realm].name), '다른 왕녀가 나와도 배우자와 칭호 유지');
        s.princess.stage = 3; s.date.y += 8; const current = s.princess;
        check(!P.daily().length && s.princess === current, '오래 진행한 의뢰와 겹치지 않는다');
        const gold = s.player.gold;
        await P.onEnter(G.SPONSOR[current.sp]);
        check(current.end === 'done' && s.player.wife === d.id && s.player.gold - gold === G.BALANCE.princess.gold, '혼인 뒤의 특명은 하사금만 받는다');
        done.push(d.title);
      }
      const s = fresh();
      s.princess = { stage: 3, sp: 'es_crown', day0: s.day };
      check(P.speaker().name === G.PRINCESS.name && !P.daily().length, '진행 중인 옛 블랑카');
      s.princess.end = 'done'; check(!P.daily().length && s.princess.nextCall === 14910228, '완료한 옛 저장에서 달력 복원');
      const seen = new Set([G.PRINCESS.id]);
      for (let i = 0; i < 5; i++) {
        s.date = { y: 1491 + 7 * i, m: 2, d: 28 };
        check(P.daily().length === 1 && !seen.has(s.princess.lady), '한 항해 안의 중복 추첨');
        seen.add(s.princess.lady); s.princess.end = i % 2 ? 'failed' : 'done';
      }
      s.date.y += 7; check(seen.size === list.length && !P.daily().length, '모든 이야기 완료');

      // 아르슬란 본편 중에는 외국 왕녀를 구해도 청혼과 기혼자 대사가 모두 없어야 한다.
      const ot = list.find(d => d.realm === 'OT'), sultan = G.SPONSOR.ot_sultan;
      const lines = G.PRINCESS_LINES, b = G.BALANCE.princess;
      const a = await G.Arslan.start();
      a.settings.autosave = false; a.settings.res = 0.35;
      a.player.fame = b.fame; a.player.fameBy = null; G.Fame.sync();
      const base = G.State.serialize();
      function load(raw) { return G.Game.state = G.State.deserialize(raw); }
      async function rewardOnly(d) {
        const st = G.Game.state, gold = st.player.gold;
        const social = G.Fame.get('so'), awards = G.Achieve.list().filter(a => a.fameRule && !G.Achieve.done(a.id));
        check(P.html().includes('하사금·명성') && !P.html().includes('왕녀의 마음'), d.name + ' 보상 안내');
        spoken = [];
        check(await P.onEnter(G.SPONSOR[st.princess.sp]), d.name + ' 귀환');
        check(st.princess.end === 'done' && st.stats.princess && !st.princess.wed && !st.player.wife && !P.title(), d.name + ' 혼인 없이 완료');
        // 귀환으로 명성 업적을 함께 달성하면 그 상금을 따로 센다.
        const bonus = awards.reduce((sum, a) => sum + (G.Achieve.done(a.id) ? a.gold || 0 : 0), 0);
        check(st.player.gold - gold === b.gold + bonus, d.name + ' 지급액 ' + (st.player.gold - gold) + '닢 중 업적 ' + bonus + '닢');
        check(G.Fame.get('so') - social === G.Fame.mul('so', b.fameSo), d.name + ' 구출 사교 명성');
        check(spoken.some(l => l.text === lines.reward) && !spoken.some(l =>
          [lines.marriedKing, lines.proposeKing, d.proposal || lines.proposePrincess].includes(l.text)), d.name + ' 귀환 대사');
      }
      const foreign = new Set();
      const candidates = list.filter(d => d.realm !== 'OT');
      for (let i = 0; i < candidates.length; i++) {
        check(P.daily().length === 1 && a.princess.lady !== ot.id && !P.crown(ot), '오스만 특명 제외');
        const current = list.find(x => x.id === a.princess.lady);
        foreign.add(current.id);
        await P.onEnter(G.SPONSOR[a.princess.sp]);
        check(a.princess.stage === 1, current.name + ' 특명 수락');
        a.princess.stage = 3;
        await rewardOnly(current);
        a.date.y += b.intervalYears;
      }
      check(candidates.every(d => foreign.has(d.id)) && !P.daily().length, '외국 특명만 한 번씩 완료');

      // 종막 뒤에 보고하면 청혼이 열리지만 오스만 특명은 여전히 제외한다.
      const post = load(base), fr = list.find(d => d.realm === 'FR');
      post.princess = { lady: fr.id, stage: 3, sp: P.crown(fr).id, day0: post.day };
      post.arslan.finale = U.dayIndex(post.date);
      check(!P.crown(ot) && P.html().includes('왕녀의 마음'), '종막 뒤 외국 왕녀의 청혼');
      await P.onEnter(G.SPONSOR[post.princess.sp]);
      check(post.player.wife === fr.id && P.title() === '부마', '종막 뒤 혼인');
      post.player.generation = 2;
      check(P.crown(ot) === sultan, '후계자는 아르슬란이 아니다');

      const raw = JSON.parse(base);
      raw.princess = { lady: ot.id, stage: 0, sp: sultan.id, day0: raw.day };
      const old = load(JSON.stringify(raw));
      check(!P.active() && !P.html() && !P.palaceItems(sultan).length && !P.todo(G.CITY_DATA[ot.city]).length &&
        !(await P.onEnter(sultan)), '옛 일지의 수락 전 오스만 부름 제외');
      check(P.daily().length === 1 && old.princess.lady !== ot.id, '다음 날 외국 특명으로 교체');
      raw.princess.stage = 1;
      const accepted = load(JSON.stringify(raw));
      await P.arrival(G.CITY_DATA[ot.port]);
      choice = String(ot.answer); await P.arrival(G.CITY_DATA[ot.target]);
      check(accepted.princess.stage === 3, '옛 일지에서 수락한 딜라라 구출');
      const rescued = G.State.serialize();
      await rewardOnly(ot);
      const late = load(rescued);
      late.arslan.finale = U.dayIndex(late.date);
      await rewardOnly(ot);
      const married = JSON.parse(dilaraSave);
      married.arslan = raw.arslan;
      const kept = load(JSON.stringify(married));
      check(kept.player.wife === ot.id && G.Family.wifeSpeaker().name === ot.name && P.title() === '부마' &&
        kept.princess.wed === married.princess.wed && G.Court.rank(G.COURT.realms.OT) === 1, '옛 딜라라 혼인과 작위 보존');
      kept.date.y += b.intervalYears;
      check(P.daily().length === 1 && kept.princessPast[ot.id].wed === married.princess.wed &&
        P.title() === '부마' && G.Family.wifeSpeaker().name === ot.name, '다음 특명에도 딜라라와 혼인 유지');
      done.push('아르슬란 본편과 종막 뒤 · 옛 일지의 부름과 혼인');
      return done;
    });
    console.log('통과 · ' + visited.join(' / '));
    const gallery = await browser.newPage();
    gallery.setDefaultNavigationTimeout(120000);
    gallery.on('pageerror', e => errors.push(e.message));
    gallery.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await gallery.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await gallery.goto((process.env.WEB_BASE ? new URL('catalog.html', process.env.WEB_BASE).href : pathToFileURL(path.join(root, 'catalog.html')).href) + '?view=player&all=1#events');
    await gallery.locator('[data-tab="events"]').first().click();
    const first = gallery.locator('.card').filter({ hasText: '거짓 등대의 밤 · 발단' }).first();
    await first.click(); await gallery.locator('#detail[open]').waitFor();
    assert((await gallery.locator('#dBody').innerText()).includes('리본'));
    assert.deepEqual(errors, []);
    console.log('통과 · 실제 사건 그림 20장, 도감 상세 화면, 7년 주기, 옛 저장, 콘솔 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
