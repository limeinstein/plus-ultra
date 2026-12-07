/* 실제 파일판에서 왕자 초대부터 염문·승선·혼인·수첩까지 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route(/^https:\/\/fonts\.googleapis\.com\//, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.G && G.Ball && G.Game.sceneName === 'title' && !G.Scenes.title.bootPending, null, { timeout: 120000 });

    const proven = await page.evaluate(async () => {
      const { Ball, Game, UI, Husbands, State } = G;
      const portraits = G.BALL_GENTS.filter(l => l.prince);
      const check = (truth, message) => { if (!truth) throw new Error(message); };
      check(portraits.length === 13 && new Set(portraits.map(l => l.id)).size === 13, '왕자 13명과 고유 ID');
      for (const prince of portraits) {
        const d = G.MATE[prince.id];
        const { born, died, years } = prince.prince;
        check(years[0] >= Math.max(1480, born + 19) && years[1] <= Math.min(1700, died) && d.eventOnly && d.noWander && G.MatePower.blocked(d), '성인 왕족과 사건 전용 영입');
        check(d.st.every(v => v >= 75) && Object.values(d.sk).filter(v => v === 3).length >= 3 && Object.keys(d.sk).every(id => G.SKILL_BY_ID[id]), '베테랑 능력과 특기');
        const base = 'portraits/mates/' + d.id;
        const [face, half] = await Promise.all([G.Img.load(base), G.Img.load(base + '_half')]);
        check(face && face.naturalWidth === 448 && face.naturalHeight === 448 && half && half.naturalWidth === 1024 && half.naturalHeight === 1536, '얼굴·무릎상 해독 ' + d.id);
        check(G.Img.pick(G.Img.chain.mate(d.id)) === base && G.Img.pick(G.Img.chain.mateHalf(d.id)) === base + '_half', '부하 초상 연결 ' + d.id);
      }

      await Game.ensureGeo();
      function fresh(g) {
        const s = Game.state = State.newGame({ name: '엘레나', nation: 'PT', job: 'explorer', age: 32, g, birth: { m: 1, d: 1 },
          st: { str: 75, int: 80, mar: 75, cha: 85 }, sk: { nav: 2, music: 2, speech: 2 }, lg: G.LANGS.map(() => 3), diff: 'normal' });
        s.settings.res = .35; s.settings.sound = 0; s.settings.music = 0; s.settings.autosave = false;
        s.player.gold = 500000;
        G.Court.state().titles.PT = 3;
        return s;
      }
      fresh('m');
      check(Ball.pickGuests(3).every(l => l.g !== 'm') && Husbands.marriageTitles().length === 0, '남성 제독과 이전 저장의 기본값');
      let s = fresh('f');
      const home = G.CITY_DATA[s.player.home];
      check(Ball.pickGuests(3).some(l => l.id === 'bg_adriano') && !Ball.pickGuests(30).some(l => l.id === 'bg_maximilian'), '1480년에는 앙굴렘의 샤를이 오고 미래의 왕자는 오지 않는다');
      s.date = { y: 1672, m: 6, d: 1 };
      s.player.born.y = s.date.y - 32;
      check(Ball.menuItem(home) && Ball.pickGuests(3).filter(l => l.prince).length === 2, '여성 제독 자택의 초대와 시대에 맞는 왕자 좌석');
      const originalUI = { say: UI.say, ask: UI.ask, choose: UI.choose, confirm: UI.confirm, fade: UI.fade, alert: UI.alert };
      const outcome = G.Outcome.show, wedding = G.FamEv.wedding;
      const follow = G.BALL_GENT.bg_maximilian, refuse = G.BALL_GENT.bg_friedrich;
      let candidate = follow, rumor = 'public', lastOut = '';
      UI.say = async () => {};
      UI.confirm = async () => true;
      UI.alert = async text => { lastOut = text; };
      UI.fade = async fn => fn();
      UI.choose = async (title, options) => {
        check(title.includes('초대장') && options.filter(o => o.thumb).length === 2, '1672년 초대 명단의 얼굴상 두 장');
        return candidate.id;
      };
      UI.ask = async (question, options) => {
        if (question.includes('누구와 시간을')) return candidate.id;
        if (options.some(o => o.value === 'public')) return rumor;
        if (options.some(o => o.value === candidate.like)) return candidate.like;
        return options[options.length - 1].value;
      };
      Ball.forceWitch = 'none';
      G.Outcome.show = async () => {};
      G.FamEv.wedding = async () => {};
      try {
        G.Fame.add('so', 1000);
        await Ball.host(home);
        check(s.player.ballPrincePassage === follow.id && Ball.rec(follow.id).aff > 20 && !s.mates.some(m => m.id === follow.id), '무도회에서 왕자를 골라 염문을 퍼뜨린 뒤 출항을 기다린다');
        check(lastOut.includes('왕자와의 염문 — 사교 명성 -' + G.BALANCE.ball.princes.gossip) && s.log.some(l => l.t && l.t.includes('염문이 궁정에 퍼졌다')), '염문의 결과와 일지');
        check(await State.saveAsync(1), '출항 전 일지 저장');
        s = Game.state = await State.loadAsync(1);
        check(s.player.ballPrincePassage === follow.id, '다시 불러와도 연서 유지');

        UI.say = originalUI.say;
        UI.ask = originalUI.ask;
        Game.go('sea', { depart: home.id });
        Game.scene.update(1 / 30);
        check(!s.mates.some(m => m.id === follow.id), '승선 결정을 기다린다');
        window.__princeTest = { follow, refuse, home };
        return portraits.length;
      } finally {
        Object.assign(UI, originalUI);
        Ball.forceWitch = null;
        G.Outcome.show = outcome;
        G.FamEv.wedding = wedding;
      }
    });
    assert.equal(proven, 13);

    const dialogue = page.locator('.dlg');
    async function advanceTo(next, state = 'visible') {
      for (let i = 0; i < 8; i++) {
        if (await next.isVisible() === (state === 'visible')) return;
        await page.waitForTimeout(260);
        await page.keyboard.press('Enter');
      }
      await next.waitFor({ state, timeout: 5000 });
    }
    await dialogue.getByText('아래 갑판에서', { exact: false }).waitFor();
    await advanceTo(dialogue.getByText('짐꾼들 틈에', { exact: false }));
    await page.waitForSelector('.dlg-actor.active.tall');
    const join = dialogue.getByRole('button', { name: '함대의 동료로 받아들인다' });
    await advanceTo(join);
    await join.click();
    await dialogue.getByText('정박하면 교섭을', { exact: false }).waitFor();
    await advanceTo(dialogue, 'hidden');

    await page.evaluate(async () => {
      const { Ball, Game, UI, Husbands, State } = G;
      const { follow, refuse, home } = window.__princeTest, s = Game.state;
      const check = (truth, message) => { if (!truth) throw new Error(message); };
      const m = s.mates.find(mate => mate.id === follow.id);
      check(m && !s.player.ballPrincePassage && !Husbands.is(follow.id) && Ball.rec(follow.id).sailed, '동료로 합류하고 연서를 소모한다');
      check(!Ball.pickGuests(G.BALL_GENTS.length).includes(follow), '합류한 왕자는 다시 초대되지 않는다');

      // 다음 왕자는 비밀 연서를 받은 뒤 승선을 거절당한다.
      const original = { say: UI.say, ask: UI.ask, choose: UI.choose, confirm: UI.confirm, fade: UI.fade, alert: UI.alert };
      const outcome = G.Outcome.show, wedding = G.FamEv.wedding;
      UI.say = async () => {};
      UI.alert = async () => {};
      UI.confirm = async () => true;
      UI.fade = async fn => fn();
      UI.choose = async () => refuse.id;
      UI.ask = async (_, options) => {
        for (const value of ['private', 'leave', refuse.id, refuse.like]) if (options.some(o => o.value === value)) return value;
        return null;
      };
      Ball.forceWitch = 'none';
      G.Outcome.show = async () => {};
      G.FamEv.wedding = async () => {};
      try {
        s.loc.mode = 'city'; s.loc.city = home.id;
        Ball.state().last = null;
        await Ball.host(home);
        check(s.player.ballPrincePassage === refuse.id && s.log.some(l => l.t && l.t.includes('둘만 아는 연서를')), '비공개 연서 기록');
        s.loc.mode = 'sea';
        check(await Ball.princeAboard() && !s.player.ballPrincePassage && !s.mates.some(x => x.id === refuse.id), '승선 거절');
        check(!(await Ball.princeAboard()), '사건이 되풀이되지 않는다');
        s.loc.mode = 'city'; s.loc.city = home.id;
        s.player.items.push({ id: 'ring', qty: 1 });
        m.aff = G.BALANCE.mateTalk.wedAff;
        UI.ask = async (_, options) => options.some(o => o.value === 'wed' && !o.dis) ? 'wed' : null;
        await G.MateTalk.talk(home, m);
        check(Husbands.is(follow.id) && Husbands.marriageTitles().includes('오를레앙 공작 부인') && !G.R.hasItem('ring'), '부하와 이야기에서 청혼하고 혼인 호칭 획득');
        check(await State.saveAsync(1), '혼인 뒤 일지 저장');
        Game.state = await State.loadAsync(1);
        check(Husbands.marriageTitles().includes('오를레앙 공작 부인'), '읽어들인 일지에 혼인 호칭 유지');
      } finally {
        Object.assign(UI, original);
        Ball.forceWitch = null;
        G.Outcome.show = outcome;
        G.FamEv.wedding = wedding;
      }
      window.__princeNotebook = G.Info.open('admiral');
    });
    await page.locator('[data-tab="admiral"]').getByText('오를레앙 공작 부인', { exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !G.Img.busy());
    const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]));
    assert.deepEqual(missing, []);
    assert.deepEqual(errors, []);
    console.log('왕자 초상 26장, 무도회 초대, 염문, 저장·불러오기, 실제 출항·합류, 승선 거절, 혼인, 수첩 통과. 콘솔 오류 0.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
