/* 동반 영입·민족 발견·개별 사건에서 아르슬란의 거절과 일반 영입을 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');

const english = process.env.LOGH_EVENT_EN === '1';

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE,
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(english => {
      localStorage.setItem('pu.lang', english ? 'en' : 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    }, english);
    await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    try {
      await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { timeout: 120000 });
    } catch (error) {
      throw new Error('타이틀이 열리지 않음 · ' + errors.join('\n'), { cause: error });
    }
    const result = await page.evaluate(async english => {
      await G.Game.ensureGeo();
      let picks = [];
      const notices = [];
      const heard = [];
      const cases = [], missing = new Set();
      let checked = 0;
      function checkText(text) {
        if (!english || typeof text !== 'string') return;
        for (const part of text.split('\f')) {
          if (!/[가-힣]/.test(part)) continue;
          checked++;
          if (/[가-힣⟦⟧]/.test(G.I18N.tx(part))) missing.add(part);
        }
      }
      function checkName(who) {
        if (who?.name) checkText(who.name);
      }
      const requireCheck = (ok, label) => { if (!ok) throw Error(label); };
      const realAsk = G.UI.ask;
      G.UI.say = async (words, who) => { heard.push(words); checkText(words); checkName(who); };
      G.UI.alert = async words => { checkText(words); };
      G.UI.toast = words => { notices.push(words); checkText(words); };
      G.UI.fade = async fn => { if (fn) await fn(); };
      G.UI.ask = async (title, options, who) => {
        checkText(title); checkName(who);
        options.forEach(o => checkText(o.label));
        const value = picks.shift();
        requireCheck(options.some(o => o.value === value), title + ' · 대답 ' + value);
        return value;
      };
      G.Scenes.city.news = async () => {};
      G.Scenes.land.landBattle = async () => 'win';
      G.FamEv.showPic = options => { checkText(options.title); return { stop: async () => {} }; };
      G.U.chance = () => true;
      function go(s, city) {
        const c = G.CITY_DATA[city];
        s.loc = { mode: 'city', city, lon: c.lon, lat: c.lat };
      }
      function fresh(arslan, city, y = 1575, m = 3, d = 1) {
        const s = G.State.newGame({ name: english ? 'Casey' : '시험', nation: 'PT', job: 'explorer', age: 30, birth: { m: 1, d: 1 },
          st: { str: 60, int: 60, mar: 60, cha: 90 }, sk: { med: 3 }, lg: G.LANGS.map(() => 3), diff: 'normal' });
        G.Game.state = s;
        s.date = { y, m, d };
        s.player.born.y = y - 30;
        s.player.gold = 30000;
        s.settings.res = .35;
        s.mates = [];
        if (arslan) s.arslan = { v: 2, act: 3, beats: {}, flags: {}, prologue: 1 };
        go(s, city);
        const log = G.State.log;
        if (english && !log._englishEvents) {
          const eventLog = /^(베로나|한산도|견우와 직녀|보르네오 밀림|셔우드 숲|시라즈|이스파한|런던에서 셰익스피어|글로브 극장|한양 — |1592년 세자|1608년 — |1623년 반정|교동도에서 귀양|세자 책봉 —|새 임금 —|회령 —)/;
          G.State.log = (text, ...args) => {
            if (eventLog.test(text)) checkText(text);
            return log(text, ...args);
          };
          G.State.log._englishEvents = true;
        }
        notices.length = 0;
        heard.length = 0;
        return s;
      }
      function pair(s, man, woman, arslan) {
        const has = id => s.mates.some(x => x.id === id);
        requireCheck(has(woman) && has(man) !== arslan, man + ' · ' + woman + ' 명단');
        if (arslan) requireCheck(notices.some(msg => msg.includes(G.MATE[man].name + '의 입단을 거절했다')), man + ' 거절 알림');
        cases.push(man + (arslan ? ' 거절' : ' 승선'));
      }
      for (const arslan of [false, true]) {
        if (english) {
          const s = fresh(arslan, 19);
          picks = ['lead'];
          await G.Romeo._t.part2();
          pair(s, 'romeo', 'juliet', arslan);
        }
        const g = G.BALANCE.gyeonwoo;
        let s = fresh(arslan, g.hansan);
        s.gw = { stage: 3, since: s.day, aboard: ['gyeonwoo', 'jiknyeo'] };
        picks = ['yes'];
        await G.Gyeonwoo.arrival(G.CITY_DATA[g.hansan]);
        pair(s, 'gyeonwoo', 'jiknyeo', arslan);
        requireCheck(s.gw.end === (arslan ? 'jiknyeo' : 'crew') && !!G.Gyeonwoo.pairOf('jiknyeo') !== arslan && !s.gw.aboard.length, '견우·직녀 혼례와 짝');

        s = fresh(arslan, 141);
        picks = ['help'];
        await G.Beauty.meet('장미');
        pair(s, 'landon', 'amy', arslan);
        requireCheck(G.R.hasItem('beast_mask'), '가면 기념품');

        s = fresh(arslan, G.BALANCE.folk.robin.city || 40);
        picks = ['join'];
        await G.Folktales.robinAgain();
        pair(s, 'bat_hood', 'cathy', arslan);

        const e = G.BALANCE.nights.ebony;
        s = fresh(arslan, e.shiraz);
        s.legend = { sche: { done: 1 } };
        const fixer = G.MATES.find(x => x.g === 'f' && (x.sk.ops || 0) >= 2 && (x.sk.sci || 0) >= 2);
        requireCheck(fixer, '흑단 말을 고칠 동료');
        s.mates.push({ id: fixer.id, role: 'none', loyal: 80 });
        picks = ['fix'];
        await G.Nights.ebShiraz();
        go(s, e.isfahan);
        requireCheck(G.Nights.cityStep() === 'ebIsfahan', '이스파한에서 왕자와 합류');
        picks = ['doctor'];
        await G.Nights.check();
        pair(s, 'qamar', 'nadira', arslan);
        requireCheck(s.nights.ebony.step === 2 && G.R.hasItem('an_sanaa_pearls'), '흑단 말 사건 완료');

        s = fresh(arslan, 38, 1613, 6, 29);
        s.globe = { tale: 'monster', anne: 1, told: {} };
        picks = ['order', 'trap', 'take', 'yes'];
        await G.Globe._t.fire();
        pair(s, 'shakespeare', 'anne_hathaway', arslan);
        requireCheck(s.globe.joined === (arslan ? 'anne' : 'yes') && G.R.hasItem('globe_papers'), '글로브 원고와 합류');

        s = fresh(arslan, 190, 1592, 4, 1);
        s.brothers = { swap: 'help', faces: 1, potion: 'break', heart: 'i', told: {} };
        picks = ['yes'];
        await G.Brothers._t.leave();
        pair(s, 'br_imhae', 'br_seolhwa', arslan);
        requireCheck(s.brothers.leave === (arslan ? 'no' : 'yes'), '임해의 궁 잔류');

        s = fresh(arslan, 190, 1608, 5, 1);
        s.brothers = { swap: 'help', faces: 1, leave: 'no', potion: 'break', heart: 'i', told: {} };
        picks = ['escape', 'bribe'];
        await G.Brothers._t.kyodong();
        pair(s, 'br_imhae', 'br_seolhwa', arslan);
        requireCheck(s.brothers.imhae === 'fled' && s.brothers.seolhwa === (arslan ? 'ship' : 'imhae'), '교동도 구출과 합류');
      }
      if (!english) {
        const state = fresh(true, 112, 1495);
        const { FolkJoin, Arslan, MATE, DISC, State, Legend, U } = G;
        const village = DISC.ds_565;
        const count = G.MATES.length, hired = [];
        const poll = G.RecruitPoll;
        G.RecruitPoll = { hired: (_, m) => hired.push(m.id) };
        const pick = U.pick, chance = U.chance;
        U.pick = list => list.includes('마르틴') ? '마르틴' : pick(list);
        U.chance = p => p !== 0.5;
        picks = [];
        try {
          requireCheck(!await FolkJoin.afterFind(village), '고래잡이 마을 마르틴 거절');
        } finally { U.pick = pick; U.chance = chance; }
        requireCheck(heard.some(t => t.includes('마르틴')) && heard.includes(G.ARSLAN.refuse.line), '마르틴의 청과 거절 대사');
        requireCheck(state.folkJoin.rolled.ds_565 && !state.folkJoin.joined.length &&
          G.MATES.length === count && !Object.values(state.wander.defs).some(m => m.folk === village.id), '민족 동료 임시 등록·입단 기록 없음');
        requireCheck(!Arslan.refuses({ id: 'JM', g: 'm' }) && Arslan.refuses(MATE.little_prince), '젬의 승선과 정체를 밝히기 전의 거절');
        const men = G.MATES.filter(m => m.g === 'm');
        for (const m of men) requireCheck(!State.recruitMate(state, { id: m.id }, 'event'), m.id + ' 직접 영입 차단');
        requireCheck(!Legend.join('rocco') && !await G.Leo.invite(false) && !state.leo.joined, '일반 사건과 저택 영입 차단');
        await Arslan.apply({ join: ['rocco'] });
        picks = ['save'];
        await G.EIndia.banda();
        requireCheck(!state.mates.length && !hired.length && state.player.items.some(it => it.id === 'nutmeg_seedling') &&
          !state.log.some(e => e.t.includes('동료가 되었다')), '구출 보상은 남기고 입단·집계·성공 기록 차단');
        picks = [1];
        requireCheck(await FolkJoin.offer(village, 'f') && state.folkJoin.joined.length === 1, '여성 주민 합류');
        await Arslan.apply({ reveal: 1, join: ['little_prince'] });
        requireCheck(state.mates.length === 2 && state.mates.every(m => MATE[m.id].g === 'f') && hired.length === 2, '여성 주민과 별길잡이만 등록');
        G.RecruitPoll = poll;
        const ordinary = fresh(false, 112);
        picks = [1];
        requireCheck(await FolkJoin.offer(village, 'm') && MATE[ordinary.mates[0].id].g === 'm', '일반 제독의 남성 주민 영입');
        cases.push('남성 ' + men.length + '명 차단 · 고래잡이 마을과 사건 확인');
        // 사건은 진행하고 보상은 남기되, 승선과 영입 기록은 제독의 조건을 따른다.
        const confirm = G.UI.confirm, duel = G.Games.duel, fight = G.Scenes.land.landBattle;
        G.UI.confirm = async () => true;
        G.Games.duel = async () => 'win';
        G.Scenes.land.landBattle = async () => 'truce';
        for (const arslan of [true, false]) {
          const a = fresh(arslan, G.Aztec.CITY.VERACRUZ, 1519, 3, 1);
          picks = ['rescue'];
          await G.Aztec._t.sea();
          requireCheck(a.player.fame > 0 && a.mates.some(m => m.id === 'aguilar') === !arslan, '아길라르 구조와 승선');
          const n = fresh(arslan, 0, 1666, 8, 1);
          n.loc = { mode: 'land', lon: -0.7, lat: 52.85, party: 40 };
          picks = ['pull', 'orbit'];
          await G.Newton.onLand(n.loc.lon, n.loc.lat, { stop() {} });
          requireCheck(n.newton.moon && G.Newton.hired() === !arslan, '뉴턴의 사과와 승선');
          const t = fresh(arslan, 91, 1520, 6, 1);
          t.loc = { mode: 'land', lon: G.CITY_DATA[91].lon + 0.6, lat: G.CITY_DATA[91].lat, party: 40 };
          t.player.sk.med = 2;
          picks = ['duel', 1];
          await G.Tarzan.meet();
          requireCheck(t.tarzan.done != null && t.mates.some(m => m.id === 'tarzan') === !arslan, '타잔 치료와 승선');
        }
        G.UI.confirm = confirm;
        G.Games.duel = duel;
        G.Scenes.land.landBattle = fight;
        cases.push('아길라르·뉴턴·타잔 사건의 아르슬란 거절과 다른 제독 영입');
      }
      if (!english) {
        const first = await G.Arslan.start();
        first.arslan.prologue = 1;
        const leo = G.SPONSORS.find(x => x.id === 'it_leonardo');
        const invite = () => G.Court.palaceItems(leo).some(i => i.label.includes('함께 항해하자고'));
        const afterHire = G.Achieve.afterHire, hires = [];
        G.Achieve.afterHire = async id => { hires.push(id); };
        heard.length = notices.length = 0; picks = [];
        await G.Leo.nightTalk();
        requireCheck(heard.includes(G.ARSLAN.refuse.line) && first.leo.talked && first.leo.declined && !invite(),
          '밀라노 밤샘 이야기에서 거절하고 저택의 재초대 선택지도 숨김');
        requireCheck(!await G.Leo.invite(true) && !first.leo.joined && !G.Leo.aboard() && !hires.length &&
          !heard.some(t => t.includes('공책과 붓')) && !notices.some(t => t.includes('동료가 되었다')), '다 빈치 재초대와 합류 대사·업적 차단');
        first.sponsors.it_leonardo = { trust: 100, met: 1 };
        G.Leo.daily();
        requireCheck(first.leo.why === 'trust' && first.leo.pend.length === 1, '저택에 남은 다 빈치의 신뢰 선물');
        const confirm = G.UI.confirm;
        G.UI.confirm = async () => { throw Error('남성만 있는 일행의 영입을 물었다'); };
        G.Legend.state().tao.met = ['c1', 'c2'];
        heard.length = 0;
        await G.Legend.onLand(115.97, 39.49);
        requireCheck(heard.includes(G.ARSLAN.refuse.line) && G.Legend.state().tao.done &&
          !first.mates.some(m => ['liu_bei', 'guan_yu', 'zhang_fei'].includes(m.id)), '도원 결의 세 형제 일괄 거절');
        G.UI.confirm = confirm;
        first.disc.prester = { me: true, found: true };
        first.player.items = [{ id: 'bible' }];
        heard.length = 0;
        requireCheck(!await G.DiscoveryGuides.offer(G.DISC_GUIDES.find(d => d.id === 'ds_tekle'), { lon: 40, lat: 14 }) &&
          heard.includes(G.ARSLAN.refuse.line) && G.R.hasItem('bible') &&
          !G.DiscoveryGuides.eligible('ds_tekle', { lon: 40, lat: 14 }), '길잡이와 대화하고 선물 소모와 반복 영입은 막음');
        const ea = fresh(true, 286, 1600, 4, 1);
        picks = ['pay'];
        await G.BeauxEA.check();
        requireCheck(ea.beauxEA.ok === 'freed' && !ea.mates.length && !G.BeauxEA.pending() &&
          !notices.some(t => t.includes('배에 올랐다')) && !ea.log.some(e => e.t.includes('배에 올랐다')), '옥랑은 구출하되 합류 기록과 알림은 남기지 않음');
        ea.napo = { phase: 'rescued', tell: 'family' };
        await G.Napoleon.tell();
        requireCheck(ea.napo.phase === 'done' && !hires.length && !ea.mates.length &&
          ea.log.some(e => e.t.includes('가족과 함께 코르시카')), '나폴레옹은 가족과 떠나고 후속 승선 사건은 닫힘');
        for (const generation of [0, 2]) {
          const ordinary = fresh(generation === 2, 112, 1495);
          if (generation) ordinary.player.generation = generation;
          picks = ['yes'];
          await G.Leo.nightTalk();
          requireCheck(G.Leo.aboard() && ordinary.leo.joined && hires.pop() === 'leonardo' &&
            G.State.deserialize(G.State.serialize()).mates.some(m => m.id === 'leonardo'), '일반 항해와 후계자의 다 빈치 영입·복원');
        }
        G.Achieve.afterHire = afterHire;
        cases.push('다 빈치 초대·재초대와 저택 선물, 세 형제·길잡이·옥랑·나폴레옹');

        const old = fresh(true, 112, 1495);
        old.leo = { joined: 14950403, talked: 14950403, given: ['leo_parachute'], pend: [] };
        old.mates = [
          { id: 'leonardo', role: 'first', items: [{ id: 'leo_parachute', value: 4500 }] },
          { id: 'scheherazade', role: 'interp' }, { id: 'traveller' }, { id: 'friend' }
        ];
        old.wander.defs.traveller = { id: 'traveller', name: '떠돌이', g: 'm' };
        old.oldGuard = { defs: { friend: { id: 'friend', name: '소꿉친구', g: 'm' } } };
        old.squads = { list: [{ ships: [{ uid: 55 }], mates: [{ id: 'galileo', ship: 55, items: [{ id: 'galileo_ball' }] }, { id: 'ar_firuze' }] }] };
        const key = 'leonardo|scheherazade';
        old.romance = { pairs: { [key]: { m: 'leonardo', f: 'scheherazade', stage: 'wed' } }, done: key };
        old.napo = { phase: 'met', stole: { gold: 125 } };
        old.player.items = Array.from({ length: G.R.ITEM_MAX }, (_, i) => ({ id: 'bible', name: String(i) }));
        const saved = G.State.serialize(), other = fresh(false, 112);
        const fixed = G.State.deserialize(saved);
        requireCheck(fixed.mates.map(m => m.id).join() === 'scheherazade' && fixed.mates[0].role === 'interp' &&
          !fixed.leo.joined && fixed.leo.given.length === 1 && !fixed.romance.done && !fixed.romance.pairs[key],
          '옛 일지에서 다 빈치와 남성 동료 관계만 정리');
        requireCheck(fixed.squads.list[0].mates.length === 1 && fixed.squads.list[0].mates[0].ship === 55 &&
          fixed.fleet.crew === old.fleet.crew && other.player.gold === 30000 && fixed.player.gold === 30125,
          '분함대 배정·일반 선원·진행 중인 사건의 금화 보존');
        G.Game.state = fixed;
        const again = G.State.deserialize(G.State.serialize());
        requireCheck(again.player.storage.map(it => it.id).join() === 'leo_parachute,galileo_ball' &&
          again.player.storage[0].value === 4500 && again.player.gold === 30125, '소지품이 가득 차도 두 번째 복원에서 중복이나 손실 없음');
        cases.push('구판 일지의 함대와 분함대·연애·소지품 복구');
      }
      const s = fresh(true, 190, 1600);
      s.gw = { end: 'crew' };
      s.globe = { joined: 'yes' };
      s.brothers = { leave: 'yes', seolhwa: 'imhae' };
      const ids = ['little_prince', 'romeo', 'gyeonwoo', 'landon', 'bat_hood', 'qamar', 'shakespeare', 'br_imhae',
        'jiknyeo', 'amy', 'cathy', 'nadira', 'anne_hathaway', 'br_seolhwa'];
      s.mates = ids.map(id => ({ id, role: 'none', loyal: 80 }));
      const restored = G.State.deserialize(G.State.serialize());
      requireCheck(restored.mates.map(m => m.id).join() === 'little_prince,jiknyeo,amy,cathy,nadira,anne_hathaway,br_seolhwa' &&
        restored.gw.end === 'jiknyeo' && restored.globe.joined === 'anne' &&
        restored.brothers.leave === 'no' && restored.brothers.seolhwa === 'ship', '옛 일지: 실제 영입과 나머지 동료 보존');
      if (english) {
        const g = G.BALANCE.gyeonwoo, state = fresh(true, g.hansan);
        G.Scenes.title.exit();
        G.Game.sceneName = 'city';
        G.Game.showLayers(false, false, true);
        G.UI.clearScreen();
        G.UI.hud.hide();
        G.Loader.hide();
        G.UI.ask = realAsk;
        state.gw = { stage: 3, since: state.day, aboard: ['gyeonwoo', 'jiknyeo'] };
        G.Gyeonwoo.arrival(G.CITY_DATA[g.hansan]);
      }
      return { cases, checked, missing: [...missing] };
    }, english);
    assert.deepEqual(result.missing, []);
    if (english) {
      const choice = page.locator('.askrow').getByRole('button', { name: /Welcome Jiknyeo aboard/ });
      await choice.waitFor();
      assert.doesNotMatch(await page.locator('.askrow').innerText(), /[가-힣]/);
      await choice.click();
      await page.waitForFunction(() => G.Game.state.gw.end === 'jiknyeo');
    }
    assert.deepEqual(errors, []);
    console.log(result.cases.join(' · ') + (english ? ' · 영어 문구 ' + result.checked : ''));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
