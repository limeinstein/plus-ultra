/* 제주 해녀의 초상, 실제 발견 뒤 동행과 옛 일지 재방문을 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await page.goto(pathToFileURL(path.join(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => window.G && G.FolkJoin && G.Game.sceneName === 'title', null, { timeout: 90000 });

    const result = await page.evaluate(async () => {
      const { Disc, FolkJoin, Game, State, UI, Scenes } = G;
      const d = G.DISC.ds_873;
      const check = (ok, message) => { if (!ok) throw Error(message); };
      const portraits = G.FOLK_JOIN[d.id].recruit.people;
      check(portraits.map(p => p.name).join(',') === '옥잠,덕순,금례', '해녀 명단');
      for (const p of portraits) {
        const [face, knee] = await Promise.all([G.Img.load(p.face), G.Img.load(p.face + '_half')]);
        check(face?.naturalWidth === 448 && face.naturalHeight === 448, '얼굴상 ' + p.name);
        check(knee?.naturalWidth === 1024 && knee.naturalHeight === 1536, '무릎상 ' + p.name);
      }
      Scenes.title.exit();
      await G.Loader.hide();
      UI.clearScreen();
      Game.state = State.newGame({ name: '해녀 검사', nation: 'PT', job: 'explorer', age: 26, birth: { m: 1, d: 1 },
        st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: [], diff: 'normal' });
      const s = Game.state;
      s.date = { y: 1600, m: 6, d: 1 };
      s.loc = { mode: 'land', lon: d.lon, lat: d.lat };
      s.flags.relicTip = 1;
      const fresh = State.serialize();

      window.haenyeoTest = {
        say: UI.say, ask: UI.ask, reveal: Scenes.discoveryReveal, card: Scenes.discoveryCard,
        dialogue: [], accepts: true
      };
      UI.say = async (_, options) => { if (options?.layout === 'duo') window.haenyeoTest.dialogue.push(options); };
      UI.ask = async (_, opts) => opts.some(o => o.value === 1 && o.label.includes('함께 가자'))
        ? (window.haenyeoTest.accepts ? 1 : 0) : opts[0]?.value;
      if (G.Names) G.Names.offer = async () => {};
      if (G.Achieve) G.Achieve.afterFind = async () => {};
      Scenes.discoveryReveal = async () => true;
      Scenes.discoveryCard = async () => {};
      Scenes.discoveryVoices = async () => {};
      G.BALANCE.folkJoin.chance = 0;

      check(await Disc.find(d, 'land'), '해녀 최초 발견');
      const companions = s.mates.filter(m => G.MATE[m.id]?.folk === d.id);
      check(companions.length === 1, '정확히 한 명 동행');
      const id = companions[0].id, mate = G.MATE[id];
      check(mate.name === '옥잠' && mate.g === 'f' && mate.typeName === '베테랑 항해사', '옥잠의 고정 배역');
      check(mate.st.join(',') === '85,78,66,74' && mate.sk.nav === 3 && mate.sk.ops === 3 &&
        mate.sk.survey === 3 && mate.sk.cook === 2 && mate.sk.sci === 2 && mate.lg[14] === 3, '베테랑 능력치');
      check(G.Img.pick(G.Art.portraitKeys(Scenes.mateSpec(id))) === portraits[0].face &&
        G.Img.pick(G.Img.chain.mateHalf(id)) === portraits[0].face + '_half', '동료 초상 짝');
      check(window.haenyeoTest.dialogue.map(x => x.name).join(',') === '옥잠,덕순,금례', '세 해녀의 실제 대사 배역');
      check(!await FolkJoin.afterFind(d), '최초 제안 중복 방지');

      Game.state = State.deserialize(State.serialize());
      G.Wander.apply();
      check(Game.state.mates.some(x => x.id === id) && G.MATE[id]?.face === mate.face &&
        G.MATE[id]?.sk.survey === 3 && !FolkJoin.canMeet(d), '저장 복원');
      Game.state = State.deserialize(fresh);
      G.Wander.apply();
      const old = Game.state;
      old.loc = { mode: 'land', lon: d.lon, lat: d.lat };
      old.disc[d.id] = { me: true, found: 15991230 };
      old.folkJoin = { rolled: { [d.id]: 15991230 }, joined: ['fj_ds_873_1599_1'] };
      check(!FolkJoin.canMeet(d), '옛 일지에서 이미 동행했다면 다시 제안하지 않는다');
      old.folkJoin.joined = [];
      old.loc.lon += 5;
      check(!FolkJoin.canMeet(d), '먼 곳에서는 만날 수 없다');
      old.loc.lon = d.lon;
      check(FolkJoin.canMeet(d), '옛 일지에서 이전 확률만 굴렸다면 현장에서 만날 수 있다');
      Scenes.discoveryCard = window.haenyeoTest.card;
      window.haenyeoTest.accepts = false;
      window.haenyeoTest.oldDone = false;
      Scenes.discoveryCard(d, 0).then(() => { window.haenyeoTest.oldDone = true; });
      return { id, portraits: portraits.length };
    });
    assert.equal(result.portraits, 3);

    await page.getByRole('button', { name: '해녀들을 만난다', exact: true }).click({ timeout: 10000 });
    await page.waitForFunction(() => G.Game.state.folkJoin.recruits?.ds_873 &&
      ![...document.querySelectorAll('.modal-back button')].some(b => b.textContent.trim() === '해녀들을 만난다'));
    await page.getByRole('button', { name: '확인', exact: true }).last().click({ timeout: 10000 });
    await page.waitForFunction(() => window.haenyeoTest.oldDone);
    const declined = await page.evaluate(() => {
      const d = G.DISC.ds_873, s = G.Game.state;
      return !G.FolkJoin.canMeet(d) && !s.mates.some(m => G.MATE[m.id]?.folk === d.id) &&
        !Object.values(s.wander.defs).some(m => m.folk === d.id);
    });
    assert.ok(declined, '거절 뒤 중복 제안과 임시 명부 없음');

    await page.evaluate(() => {
      const t = window.haenyeoTest;
      G.UI.say = t.say;
      t.say('물길을 그려 둘게요.', t.dialogue[0]);
    });
    for (const file of ['haenyeo_okjam_half.webp', 'haenyeo_deoksun_half.webp']) {
      await page.locator('.dlg-actor.tall img[src*="' + file + '"]').waitFor({ state: 'visible', timeout: 10000 });
    }
    assert.deepEqual(errors, []);
    console.log('PASS: 해녀 초상 세 쌍, 실제 발견과 옥잠의 능력, 저장, 옛 일지 재방문, 거절, 대화 무릎상, 콘솔 오류 0');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

