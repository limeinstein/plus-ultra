/* 부관·경리·통역에게 배우는 제독의 특기와 말, 선실 수련과의 속도 비교. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async function () {
  const graphics = process.platform === 'win32' ? '--use-angle=swiftshader' : '--use-gl=swiftshader';
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || undefined,
    args: ['--no-sandbox', '--allow-file-access-from-files', graphics, '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const schedule = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => callback.name === 'loop' ? 0 : schedule(callback);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { timeout: 90000 });

    const results = await page.evaluate(async () => {
      const { Game, State, R, Cabins, Scenes } = G;
      const tavern = Scenes.city.B.tavern;
      const checks = [];
      function check(value, text) {
        if (!value) throw new Error(text);
        checks.push(text);
      }
      await Game.ensureGeo();
      let s = State.newGame({ name: '수련 시험', nation: 'PT', job: 'explorer', age: 25,
        birth: { m: 5, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: { acct: 1 },
        lg: G.LANGS.map((_, li) => li === 1 ? 3 : 0), diff: 'normal', ships: ['galleon', 'caravel'] });
      s.settings.autosave = false;
      s.settings.res = 0.35;
      s.mates = [];
      let p = s.player;
      const defs = G.MATES.filter(m => m.wage && !m.special && !m.minor && !m.pirateRecruit && m.id !== 'rocco').slice(0, 6);
      function mate(index, sk, lg) {
        const d = defs[index];
        G.MATE[d.id] = { ...d, sk, lg, lgk: 1 };
        const m = { id: d.id, role: 'none', loyal: 90 };
        s.mates.push(m);
        return m;
      }
      const first = mate(0, { gun: 3 }, { 7: 3 });
      const purser = mate(1, { gun: 1, acct: 2 }, { 8: 2, 7: 1 });
      const interp = mate(2, { cook: 1 }, { 9: 3 });
      interp.lgx = { 10: 2 };
      const gunner = mate(3, {}, { 3: 3, 14: 3 });
      const captain = mate(4, { survey: 3 }, { 11: 3 });
      const crew = mate(5, { art: 3 }, { 12: 3 });
      tavern.assign(first, 'first');
      tavern.assign(purser, 'purser');
      tavern.assign(interp, 'interp');
      tavern.assign(captain, 'cap:' + s.fleet.ships[1].uid);
      crew.role = 'crew';
      crew.ship = s.fleet.ships[1].uid;
      crew.post = 'deck';
      Cabins.remodel(1, 'gun'); Cabins.place(gunner, 1);
      check(purser.room == null && interp.room == null, '별도 방 없는 경리와 통역에게 맡긴다');

      Game.passDays(1);
      check(p.skd.gun === 0.5 && p.skd.acct === 0.5 && p.skd.cook === 0.5 && gunner.skd.gun === 1,
        '하루가 흐르면 셋이 특기를 가르치고, 같은 특기는 선실의 절반 속도로 한 번만 쌓인다');
      check(p.lgd[7] === 0.25 && p.lgd[8] === 0.25 && p.lgd[9] === 0.25 && p.lgd[10] === 0.25 && p.lgd[3] === 0.3,
        '세 직책자의 모국어와 통역이 따로 배운 말도 익히며, 일반 선실 부하에게 배우는 속도가 더 빠르다');
      check(p.skd.survey == null && p.skd.art == null && p.lgd[11] == null && p.lgd[12] == null, '종선의 선장과 선원에게는 배우지 않는다');

      Cabins.remodel(2, 'interp'); Cabins.place(interp, 2);
      check(R.lang(14) === 3, '통역관은 일반 부하가 아는 말을 물어 옮길 수 있다');
      Cabins.daily();
      check(p.lgd[14] == null, '통역관이 남에게 물어 옮기는 말은 그에게서 배우지 않는다');
      Cabins.place(interp, null);

      for (let d = 2; d < 359; d++) Cabins.daily();
      check(p.lg[3] === 1 && p.lg[7] === 0 && p.lg[10] === 0, '359일에는 일반 부하의 말만 기초 단계다');
      const languageNews = Cabins.daily();
      check(p.lg[7] === 1 && p.lg[8] === 1 && p.lg[9] === 1 && p.lg[10] === 1 &&
        languageNews.some(n => n.text.startsWith('제독이 ' + G.MATE[first.id].name + '에게서')), '360일에 직책자들의 말이 기초 단계가 되고 알림이 나온다');

      for (let d = 360; d < 1095; d++) Cabins.daily();
      check(p.lg[8] === 2 && p.lg[10] === 2 && R.mateSkill(gunner, 'gun') === 1 && p.sk.gun == null,
        '3년에 선실 포수가 포술 1을 얻고 제독의 포술은 아직 수련 중이다');
      for (let d = 1095; d < 2189; d++) Cabins.daily();

      s = Game.state = State.deserialize(State.serialize());
      p = s.player;
      check(p.skd.gun === 1094.5 && p.sk.gun == null && p.lg[10] === 2, '저장하고 불러와도 특기와 언어의 수련이 이어진다');
      const news = Cabins.daily();
      check(p.sk.gun === 1 && p.sk.acct === 2 && p.sk.cook === 1 && news.filter(n => n.text.startsWith('제독이 ')).length === 3,
        '6년에 제독 본인의 포술·회계·요리가 한 단계씩 오르고 알림이 나온다');
      Cabins.daily();
      check(p.skd.acct === 1095 && p.skd.cook === 1095 && p.lgd[8] === 270 && p.lgd[10] === 270, '가르치는 사람과 단계가 같아지면 수련이 멈춘다');

      const prior = p.skd.gun;
      const activeFirst = s.mates.find(m => m.id === first.id);
      tavern.assign(activeFirst, 'none');
      Cabins.daily();
      check(p.skd.gun === prior, '직책을 내려놓으면 그 사람에게서 배우던 특기는 멈춘다');
      tavern.assign(activeFirst, 'first');
      Cabins.daily();
      check(p.skd.gun === prior + 0.5, '직책을 다시 맡기면 쌓아 둔 날에 이어서 배운다');
      G.Info.open('admiral');
      return checks;
    });
    await page.getByText('제독은 부관·경리·통역과 지내며 특기와 말을 조금씩 배웁니다.', { exact: true }).waitFor();
    const gun = page.locator('.skillgrid .flex', { hasText: '포술' });
    assert.equal(await gun.locator('.pips .own').count(), 1, '수첩에는 제독 본인의 포술 1단계가 보인다');
    assert.deepEqual(errors, []);
    console.log(results.concat('제독 수첩에서 안내와 본인 특기를 확인했다. 콘솔 오류 0건.').join('\n'));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
