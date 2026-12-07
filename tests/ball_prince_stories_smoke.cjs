/* 파일판의 왕자 사건 원화와 입항에서 이어지는 세 갈래를 검사한다. */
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
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/^https:\/\/fonts\.googleapis\.com\//, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G && G.Ball && G.Game.sceneName === 'title' && !G.Scenes.title.bootPending, null, { timeout: 120000 });

    const tested = await page.evaluate(async () => {
      const { Ball, Game, UI, State } = G;
      const check = (ok, text) => { if (!ok) throw new Error(text); };
      const items = Object.entries(G.BALL_PRINCE_STORIES);
      check(items.length === G.BALL_GENTS.filter(l => l.prince).length && items.length === 13, '왕족 모두에게 전용 장면');
      check(new Set(items.map(([, story]) => story.whisper)).size === items.length, '서로 다른 귓속말 13개');
      for (const [id, story] of items) {
        check(G.BALL_GENT[id].prince && story.open && story.love !== story.friend, '개별 이야기 자료 ' + id);
        const pic = await G.Img.load('events/ball/princes/' + id);
        check(pic && pic.naturalWidth === 1881 && pic.naturalHeight === 836, '원화 해독 및 규격 ' + id);
      }
      const dance = await G.Img.load('events/ball/princes/dance_whisper');
      check(dance && dance.naturalWidth === 1881 && dance.naturalHeight === 836, '무도회 귓속말 원화');
      const home = G.CITY_DATA[0], ports = G.CITY_DATA.filter(c => c.port && c.id !== home.id).slice(0, 2);
      let s = Game.state = State.newGame({ name: '엘레나', nation: 'PT', job: 'explorer', age: 32, g: 'f', birth: { m: 1, d: 1 },
        st: { str: 75, int: 80, mar: 75, cha: 85 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      s.settings.res = .35; s.settings.sound = 0; s.settings.music = 0; s.settings.autosave = false;
      const add = id => {
        const m = { id, from: home.id, role: 'none', aff: 86, loyal: 88 };
        s.mates.push(m);
        Ball.rec(id).sailed = true;
        return m;
      };
      const setPort = (city, visit, via = 'sea') => {
        s.portVisit = visit;
        s.loc = { mode: 'city', city: city.id, via, lon: city.lon, lat: city.lat, heading: 0 };
      };
      const original = { say: UI.say, ask: UI.ask, showPic: G.FamEv.showPic };
      const lines = [], pics = [];
      let answer = 'later';
      UI.say = async t => { lines.push(t); };
      UI.ask = async (_, opts) => {
        if (answer === 'dance') {
          check(opts.some(x => x.value === 'dance'), '왕자가 바다 이야기를 좋아해도 춤을 출 수 있다');
          return 'dance';
        }
        check(opts.map(x => x.value).join() === 'lover,friend,later', '세 가지 선택');
        return answer;
      };
      G.FamEv.showPic = ev => { pics.push(ev.img); return null; };
      try {
        answer = 'dance';
        const host = { guests: [G.BALL_GENT.bg_friedrich], out: [] };
        await Ball._t.spotlight(host);
        await Ball._t.spotlight(host);
        check(pics.filter(k => k.endsWith('/dance_whisper')).length === 1 && lines.includes(G.BALL_PRINCE_STORIES.bg_friedrich.whisper), '춤 중 왕자가 전용 귓속말을 한 번만 건넨다');
        answer = 'later'; lines.length = 0;
        const george = add('bg_friedrich');
        s.player.ballPrinceTies = { [george.id]: { stage: 'aboard', approach: 'public' } };
        setPort(home, 1);
        check(!(await Ball.princePort(home)), '출항지에 바로 돌아오면 시작하지 않는다');
        setPort(ports[0], 2, 'land');
        check(!(await Ball.princePort(ports[0])), '육지에서 들어오면 시작하지 않는다');
        setPort(ports[0], 3);
        check(await Ball.princePort(ports[0]) && lines[0].includes('소문은 배보다 먼저') && george.aff === 86, '공개 염문과 답을 미룬 결과');
        check(!(await Ball.princePort(ports[0])), '같은 입항에서는 되풀이하지 않는다');
        check(await State.saveAsync(1), '미룬 상태 저장');
        s = Game.state = await State.loadAsync(1);
        check(!(await Ball.princePort(ports[0])), '저장 뒤에도 같은 입항에서는 기다린다');
        setPort(ports[1], 4);
        answer = 'lover';
        check(await Ball.princePort(ports[1]) && Ball.princeLover(george.id) && s.mates.find(m => m.id === george.id).aff === 94, '입항을 바꾼 뒤 연인과 청혼 호감');
        check(!(await Ball.princePort(ports[1])) && Ball.princeInfo().includes('게오르크 · 연인'), '수첩에 연인으로 적고 사건을 마친다');
        const duarte = add('bg_kamran');
        s.player.ballPrinceTies[duarte.id] = { stage: 'aboard', approach: 'private' };
        answer = 'friend'; lines.length = 0;
        check(await Ball.princePort(ports[1]) && lines[0].includes('낯익은 봉랍'), '비밀 연서의 도입');
        check(duarte.aff === 65 && duarte.loyal === 94 && Ball.princeInfo().includes('두아르트 · 친구'), '친구 선택은 충성을 준다');
        check(pics.includes('events/ball/princes/bg_kamran'), '두아르트의 전용 그림을 불러온다');
      } finally {
        UI.say = original.say;
        UI.ask = original.ask;
        G.FamEv.showPic = original.showPic;
      }

      // 지난 일지에는 인연 표가 없어도 비밀 승선 표시와 기존 부하 자료로 이어진다.
      add('bg_maximilian');
      delete s.player.ballPrinceTies.bg_maximilian;
      await Game.ensureGeo();
      Game.go('city', { cityId: ports[1].id, arrive: true, via: 'sea' });
      return items.length;
    });
    assert.equal(tested, 13);
    const dialog = page.locator('.dlg');
    async function advanceUntil(ready, limit = 15000) {
      const deadline = Date.now() + limit;
      while (Date.now() < deadline) {
        if (await ready()) return;
        await page.waitForTimeout(270);
        if (!(await ready()) && await dialog.locator('.more').isVisible()) await page.keyboard.press('Enter');
      }
      throw new Error('대화 이어 보기 시간 초과');
    }
    const shot = page.locator('.famscene.on img[alt="두 사람만 아는 마지막 마디"]');
    try {
      await advanceUntil(() => shot.isVisible(), 45000);
    } catch (error) {
      const view = await page.evaluate(() => ({ scene: G.Game.sceneName, busy: G.Scenes.city.isBusy(),
        art: [...document.querySelectorAll('.famscene img')].map(img => img.alt),
        dialog: document.querySelector('.dlg .dialog-speech')?.textContent }));
      throw new Error('입항 그림 대기 실패 · ' + JSON.stringify({ view, errors }), { cause: error });
    }
    await shot.evaluate(img => img.decode());
    assert.equal(await shot.evaluate(img => img.naturalWidth), 1881);
    await dialog.getByText('정박한 기함의 선미에서', { exact: false }).waitFor();
    const choice = dialog.getByRole('button', { name: '마지막 박자는 둘만 추는 춤으로 남긴다' });
    for (let i = 0; i < 8 && !(await choice.isVisible()); i++) {
      await page.waitForTimeout(270);
      await page.keyboard.press('Enter');
    }
    await choice.click();
    await dialog.getByText('그 마디는 끝까지', { exact: false }).waitFor();
    for (let i = 0; i < 8 && await dialog.isVisible(); i++) {
      await page.waitForTimeout(270);
      await page.keyboard.press('Enter');
    }
    await shot.waitFor({ state: 'hidden' });
    await advanceUntil(() => page.evaluate(() => G.Game.sceneName === 'city' && !G.Scenes.city.isBusy() && !G.Img.busy()));
    assert(await page.evaluate(() => G.Ball.princeLover('bg_maximilian') && !document.getElementById('ui').classList.contains('scenepic-on')));

    // 춤 선택의 실제 그림이 올라온 뒤 공용 무도회 그림이 되돌아온다.
    await page.evaluate(() => {
      window.__ballBackdrop = G.FamEv.showPic({ img: 'events/ball/ball_open', title: '무도회 그림 확인', noStand: true });
      window.__ballDance = G.Ball._t.spotlight({ guests: [G.BALL_GENT.bg_friedrich], out: [] });
    });
    await dialog.getByText('함대가 넘은 바다', { exact: false }).waitFor();
    const danceOption = dialog.getByRole('button', { name: '춤을 청한다' });
    await advanceUntil(() => danceOption.isVisible());
    await danceOption.click();
    const danceShot = page.locator('.famscene.on img[alt="춤추며 건넨 말"]');
    await advanceUntil(() => danceShot.isVisible());
    await danceShot.evaluate(img => img.decode());
    assert.equal(await danceShot.evaluate(img => img.naturalWidth), 1881);
    await advanceUntil(() => dialog.getByText('부두에서 불빛이 두 번', { exact: false }).isVisible());
    await advanceUntil(() => page.locator('.famscene.on img[alt="무도회 그림 확인"]').isVisible());
    await page.evaluate(async () => { await window.__ballDance; await window.__ballBackdrop.stop(); });
    await page.waitForFunction(() => !G.Img.busy());
    const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]));
    assert.deepEqual(missing, []);
    assert.deepEqual(errors, []);
    console.log('입항 그림 13장과 춤의 귓속말 1장, 실제 입항 그림과 선택, 연인·친구·답 미루기, 일지 복원 통과. 콘솔 오류 0.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
