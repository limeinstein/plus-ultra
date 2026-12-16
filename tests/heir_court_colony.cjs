/* 실제 세대교체를 거쳐 직급·접견·개척 한도와 상선대의 배당 수금까지 확인한다. */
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
    page.on('pageerror', e => errors.push(e.stack));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title');
    const result = await page.evaluate(async () => {
      const { Game, State, UI, U, R, Court: CT, Sponsor: SP, Family: F, Colony: CO, Squads: SQ, Scenes: { city: C } } = G;
      const check = (v, msg) => { if (!v) throw new Error(msg); };
      await Game.ensureGeo();
      const saved = { choose: UI.choose, number: UI.number, alert: UI.alert, say: UI.say };
      const lines = [];
      UI.say = UI.alert = async t => { lines.push(t); };
      UI.choose = UI.ask = async () => null;
      UI.confirm = async () => true;
      UI.fade = async fn => fn();
      UI.prompt = async (_, v) => v;
      C.say = async (_, text) => { lines.push(text); };
      G.FamEv.showPic = () => ({ stop: async () => {} });
      G.BALANCE.oldGuard.kinChance = 0;
      F.pickStorage = async () => [];
      G.Siblings.fromRetire = async () => [];
      State.save = () => false;
      State.saveAsync = async () => ({ ok: false });
      function fresh(nation) {
        const s = State.newGame({ name: '이해진', surname: '이', given: '해진', nation, byNation: true, job: 'explorer', age: 40, birth: { m: 1, d: 1 },
          st: { str: 65, int: 65, mar: 65, cha: 65 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
        s.settings.res = 0.35;
        s.settings.autosave = false;
        s.flags.prologue = true;
        s.rain = { asked: true };
        U.rng = U.makeRng(20261217);
        return s;
      }
      function reload() {
        Game.state = State.deserialize(State.serialize());
        CO.apply();
        return Game.state;
      }
      async function succeed(s, nth = 2, forced = false) {
        const children = [['f', 21, '서연'], ['m', 17, '민준'], ['m', 19, '지호']].map(([sex, age, name]) => {
          const k = { sex, born: { y: s.date.y - age, m: 1, d: 1 }, sk: {}, lg: {}, edu: {}, bond: 70 };
          F.setKidName(k, name);
          return k;
        });
        s.player.kids = children;
        const generation = s.player.generation || 1, total = G.Fame.family();
        await F.succeed(children[nth], forced);
        check(s.player.generation === generation + 1 && !s.player.fame && Object.values(G.Fame.sync()).every(v => !v), '본인 명성 초기화');
        check(G.Fame.family() === total, '가문 명성 계승');
      }
      for (const [nation, nth, rank, want] of [['PT',2,8,5], ['OT',2,7,4], ['ES',1,6,1], ['FR',0,6,1], ['EN',2,2,1], ['NL',1,0,0], ['KR',2,8,1]]) {
        const s = fresh(nation), foreign = nation === 'PT' ? 'KR' : 'PT';
        const c = CT.state();
        Object.assign(c.titles, { [nation]: rank, [foreign]: 3, TH: 2, JP: 3, MING: 3, QING: 2, VN: 1 });
        await succeed(s, nth, nation === 'OT');
        check(CT.rank(G.COURT.realms[nation]) === want, nation + ' 직급 ' + JSON.stringify(c.titles));
        check(Object.keys(c.titles).every(id => id === nation) && !c.promotions[foreign], nation + ' 명예 작위 소멸');
      }

      let s = fresh('KR');
      const kr = G.SPONSOR.kr_king, pal = G.CITY_DATA[kr.city], need = SP.fameNeed(kr);
      s.player.fame = 600000;
      SP.rel(kr.id).trust = 70;
      SP.rel('pt_king').trust = 69;
      CO.daily();
      check(CO.st().call, '선대의 부름');
      await succeed(s);
      s = reload();
      check(!CO.st().call && s.player.fame === 0 && G.Fame.family() === 600000, '저장 뒤 선대의 부름과 명성');
      check(SP.rel(kr.id).trust === 21 && SP.audienceNeed(kr) === need / 2 && SP.audienceNeed(G.SPONSOR.pt_king) === SP.fameNeed(G.SPONSOR.pt_king), '신뢰 69와 70 구분');
      s.player.fame = need / 2 - 1;
      check(!await SP.audience(kr), '절반 미만 거절');
      s.player.fame++;
      lines.length = 0;
      check(await C.B.palace.enter(pal, kr.id) && lines.some(t => t.includes('아버지') && t.includes('가문의 명성')), '부모 인연 접견 ' + lines);
      const date = s.date;
      s.date = { y: 1600, m: 1, d: 1 };
      check(!await SP.audience(kr), '다른 군주에게 인연 불승계');
      s.player.fame = need;
      check(await SP.audience(kr) && !SP.familyGreeting(kr), '본인 명성으로 정상 접견');
      for (const id of ['kr_king', 'jp_shogun', 'cn_ming', 'vn_king']) check(SP.voiceKey(G.SPONSOR[id]) === 'eastKing', id + ' 군주 말씨');
      check(SP.voiceKey(G.SPONSOR.pt_king) === 'king', '서양 군주 말씨 유지');
      s.date.y = 1631;
      check(SP.voiceKey(G.SPONSOR.jp_emperor) === 'eastQueen' && SP.line(G.SPONSOR.jp_emperor, 'greetFirst').includes('세요'), '여제 말씨');
      s.date.y = 1550;
      check(SP.voiceKey(kr) === 'eastQueen', '수렴청정 말씨');
      for (const key of Object.keys(G.SPONSOR_VOICE.king)) check(G.SPONSOR_VOICE.eastKing[key] && G.SPONSOR_VOICE.eastQueen[key], '군주 대사 누락 ' + key);
      s.date = date;
      lines.length = 0;
      s.player.fame = CT.fameNeed(0);
      await CT.audience(kr);
      check(lines.some(t => t.includes('어느 일을 맡겠는가')), '왕명 하달 ' + lines);
      s.player.fame = need;
      check(G.Fame.family() === 600000 + need, '현 제독 명성 실시간 합산');
      await succeed(s);
      check(SP.audienceNeed(kr) === need && G.Fame.family() === 600000 + need, '3세 누적·조부 신뢰 불승계');

      for (const [nation, total] of [['PT',7], ['KR',3]]) {
        s = fresh(nation);
        const seen = new Set();
        while (seen.size < total) {
          if (seen.size) { await succeed(s); s = reload(); }
          for (const [i, threshold] of [200000, 400000].entries()) {
            s.player.fame = threshold - 1;
            CO.daily();
            check(!CO.st()?.call, '개척 명성 미달');
            s.player.fame++;
            CO.daily();
            if (seen.size === total) break;
            check(CO.st()?.call?.n === i, nation + ' 개척 부름 ' + seen.size);
            const key = CO.candidates()[0].key;
            check(!seen.has(key) && CO.plant(key) && !CO.plant(key), '개척 중복 방지');
            seen.add(key);
          }
          const spare = CO.candidates()[0];
          check(!CO.st().call && (!spare || !CO.plant(spare.key)), '세대별 상한');
        }
        s.player.fame = 900000;
        CO.daily();
        check(!CO.st().call && !CO.candidates().length && CO.list().length === total, nation + ' 개척 완료');
      }
      s = fresh('KR');
      const [first, second, third] = CO.candidates();
      const e = CO.plant(first.key);
      delete e.generation;
      delete CO.plant(second.key).generation;
      check(!CO.plant(third.key), '옛 일지 1세 한도');
      Object.assign(e, { stage: G.COLONY_STAGES.length - 1, name: '금주', founded: U.dateNum(s.date) });
      const c = CO.sync(e), gov = C.B.govhall;
      check(!gov.menu(c).some(x => x && x.label.includes('금고')), '취임 전 금고 잠금');
      e.gov = true;
      CO.sync(e);
      const base = c.id, gold = s.player.gold;
      Object.assign(G.Firm.st(), { name: '금주 상회', base });
      function merchant(id, company) {
        const ships = Array.from({length:3}, (_, i) => R.newShip('caravel', '상선' + i));
        const q = { id, company, base, name: '상선대' + id, kind: 'merchant', route: { a: 0, b: 1 },
          ships, crew: SQ.crewNeed(ships), mates: [], purse: 0,
          at: { mode: 'sail', from: 1, to: 0, d0: s.day - 3, eta: s.day, cargo: null } };
        SQ.st().list.push(q);
        return q;
      }
      SQ.legRisk = () => 0;
      const iv = Object.assign(R.invest(0), { amt: 10000, div: 480.5, t: s.day });
      const q = merchant(1), q2 = merchant(2, 'test');
      SQ.daily();
      check(iv.div === 0.5 && SQ.vault(base) === 480 && G.Firm.treasury() === 480 && SQ.vault(base, 'test') === 0, '동시 도착 중복 회수 방지 ' + JSON.stringify([iv, SQ.st().vault, q.at]));
      check(!R.takeDividend(G.CITY_DATA[0]) && !q.profit && q.toVault === 480 && s.player.gold === gold, '수동 중복 수금 방지');
      const sail = () => ({ mode: 'sail', from: 1, to: 0, d0: s.day - 3, eta: s.day });
      q.route.a = 2;
      q.at = sail();
      q2.at = { ...sail(), diverting: true };
      iv.div += 33;
      SQ.daily();
      check(iv.div === 33.5, '항로 밖과 피항은 제외');
      q2.at = sail();
      SQ.daily();
      check(iv.div === 0.5 && SQ.vault(base, 'test') === 33 && SQ.vault(base) === 480, '본부별 금고 분리');
      s = reload();
      check(SQ.vault(base) === 480 && SQ.vault(base, 'test') === 33, '금고 저장');
      Game.go('city', { cityId: base, load: true });
      const here = G.CITY_DATA[base];
      await gov.enter(here);
      const menu = gov.menu(here).filter(Boolean);
      check(menu.some(o => o.label === '금고') && menu.some(o => o.label === '상선대'), '총독부 메뉴');
      const vault = menu.find(o => o.label === '본부 금고');
      UI.number = async () => 80;
      UI.choose = async () => 'take';
      await vault.onClick();
      check(s.player.gold === gold + 80 && SQ.vault(base) === 400, '총독부에서 출금');
      UI.choose = async () => 'put';
      await vault.onClick();
      check(s.player.gold === gold && SQ.vault(base) === 480, '총독부에서 입금');
      await succeed(s);
      s = reload();
      check(CO.plant(third.key), '옛 일지 후계자의 새 개척');
      Object.assign(UI, saved);
      const port = G.CITY_DATA[base];
      s.loc = { mode: 'city', city: base, lon: port.lon, lat: port.lat };
      Game.go('city', { cityId: base, load: true });
      G.Info.open();
      return { fame: G.Fame.family(), base, gold: s.player.gold, bank: s.player.bank };
    });
    await page.getByText('가문 명성', { exact: true }).first().waitFor({ timeout: 5000 });
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !G.Scenes.city.isBusy() && !G.UI.busy(), null, { timeout: 8000, polling: 100 });
    await page.evaluate(() => { G.Scenes.city.visit('govhall'); });
    const button = page.locator('.cmdmenu .cmd', { hasText: '본부 금고' }).first();
    for (let step = 0; step < 160 && !await button.isVisible(); step++) {
      await page.evaluate(() => G.Scenes.city.update(1 / 30));
      if (await page.locator('.dlg').isVisible()) await page.keyboard.press('Enter');
      await page.waitForTimeout(65);
    }
    page.setDefaultTimeout(5000);
    async function moveMoney(command, option) {
      await command.click();
      await page.locator('.choice', { hasText: option }).first().click();
      await page.locator('.nfield').fill('20');
      await page.locator('.foot').getByRole('button', { name: '결정', exact: true }).click();
    }
    await moveMoney(button, '본부 금고에서 꺼낸다');
    await page.waitForFunction(id => G.Squads.vault(id) === 460, result.base);
    await moveMoney(page.locator('.cmdmenu .cmd', { hasText: '예금' }).first(), '맡긴다');
    await page.waitForFunction(bank => G.Game.state.player.bank === bank + 20, result.bank);
    assert.equal(await page.evaluate(() => G.Game.state.player.gold), result.gold);
    assert.deepEqual(errors, []);
    console.log('통과 — 직급·명예 작위·가문 명성·접견·군주 말씨·세대별 개척·금고와 배당, 오류 0건', result);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
