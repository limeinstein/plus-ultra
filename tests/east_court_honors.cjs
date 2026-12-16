/* 동아시아 명예 작위의 알현·승급·왕조 교체·일지 복원. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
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
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      if (location.pathname.endsWith('/index.html')) window.requestAnimationFrame = () => 0;
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { timeout: 120000 });
    const result = await page.evaluate(async () => {
      const CT = G.Court, SP = G.Sponsor, C = G.Scenes.city, palace = C.B.palace, UI = G.UI;
      const { cn_ming: ming, cn_qing: qing, jp_shogun: shogun, jp_emperor: emperor, vn_king: viet } = G.SPONSOR;
      let s, choice;
      const messages = [];
      const check = (v, label) => { if (!v) throw Error(label); };
      function start(nation = 'KR') {
        s = G.Game.state = G.State.newGame({ name: '알현 시험', nation, byNation: true, age: 25, job: 'explorer',
          birth: { m: 1, d: 1 }, st: { str: 65, int: 65, mar: 65, cha: 65 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
        s.settings.autosave = false;
        s.settings.res = 0.35;
        s.player.gold = 10000000;
        s.court = { titles: { HRE: 1 } };
        messages.length = 0;
      }
      function date(n) { s.date = { y: Math.floor(n / 10000), m: Math.floor(n / 100) % 100, d: n % 100 }; }
      function fame(n) { s.player.fame = n; G.Fame.sync(); }
      function reload() { s = G.Game.state = G.State.deserialize(G.State.serialize()); }
      function door(sp) {
        const city = G.CITY_DATA[sp.city];
        const entrance = C.buildings(city).find(b => b.kind === 'palace' && palace.sp(city, b.arg) === sp);
        check(entrance, sp.id + ' 거리의 왕궁');
        const face = SP.face(sp), key = G.Img.pick(G.Art.portraitKeys(face.portrait));
        check(key && G.Img.pick(face.half) === key + '_half', sp.id + ' 얼굴과 무릎상');
        check(G.Img.pick(C.interiorKeys('palace', city, entrance.arg)), sp.id + ' 궁정 실내');
        return [city, entrance.arg];
      }
      const order = sp => palace.menu(...door(sp)).find(x => x.label === '왕명');
      C.say = UI.say = UI.alert = async text => { messages.push(String(text)); };
      UI.toast = () => {};
      UI.confirm = async () => true;
      UI.ask = async text => { throw Error(text); };
      UI.choose = async (label, options) => {
        const item = options.find(x => x.value.kind === choice);
        check(item && !(item.value.amount > s.player.gold), label + ' ' + choice);
        return item.value;
      };

      start();
      fame(85000);
      date(16360514);
      check(SP.present(qing) && !order(qing) && !CT.pending(qing), '후금 접견과 청 왕명 구분');
      date(16360515);
      check(CT.pending(qing) && CT.pending(ming) && qing.city === 312, '명과 청 동시 알현');
      date(16441030);
      check(CT.pending(qing) && qing.city === 188 && !CT.pending(ming), '북경 이전');
      date(14890701);
      check(!CT.pending(shogun), '쇼군 공석');
      for (const [id, when] of [['cn_ming',14800101], ['sm_nanjing',16440701], ['sm_fuzhou',16450901],
        ['sm_guangzhou',16461226], ['sm_yongli',16590101]]) {
        date(when);
        const sp = G.SPONSOR[id];
        check(CT.realmOf(sp).id === 'MING' && !order(sp).dim, id + ' 명 왕명');
      }
      for (let y = 1480; y <= 1700; y++) for (let m = 1; m <= 12; m++) {
        s.date = { y, m, d: 1 };
        const ruler = G.Dominion.leader(G.R.cityOwner(G.CITY_DATA[165]), s.date);
        check(SP.holder(viet) && SP.holder(viet) === ruler.name, y + '.' + m + ' 교도의 군주');
      }
      date(15270531);
      check(SP.holder(viet) === '레꿍호앙', '막 왕조 직전');
      date(15270601);
      check(SP.holder(viet) === '막당중', '막 왕조 교체');
      date(16100101);
      check(CT.offers(emperor) !== CT.offers(shogun), '교토와 에도의 의뢰 구분');

      const cases = [
        ['MING', ming, 16370101, 'CN', ['위소 백호', '위소 천호', '위소 지휘사']],
        ['QING', qing, 16500101, 'CN', ['기도위', '경거도위', '남작']],
        ['JP', shogun, 16100101, 'JP', ['종오위하', '정오위하', '종사위하']],
        ['VN', viet, 15270501, 'VN', ['자작', '백작', '후작']]
      ];
      const won = [];
      for (const [id, sp, day, culture, ranks] of cases) {
        start(id === 'VN' ? 'PT' : 'KR');
        date(day);
        const realm = G.COURT.realms[id];
        check(!CT.isHome(realm) && !CT.rank(realm) && !G.Feast.open(culture, 'KR'), id + ' 옛 일지');
        for (let n = 0; n < ranks.length; n++) {
          const issuer = id === 'JP' && n === 1 ? emperor : sp;
          const wait = CT.waitDays(realm);
          s.day += wait;
          s.date = G.U.addDays(s.date, wait);
          fame(CT.fameNeed(n) - 1);
          check(order(issuer).dim && !CT.pending(issuer), id + ' 명성 미달');
          fame(CT.fameNeed(n));
          check(order(issuer).sub === '명예 작위', id + ' 알현');
          choice = n ? 'tribute' : 'supply';
          if (!n) {
            check(await palace.enter(...door(issuer)), id + ' 첫 알현');
            check(CT.task()?.sp === issuer.id && CT.taskHtml().includes(ranks[n]), id + ' 납품 수락');
            reload();
            if (id === 'VN') { date(15270601); CT.daily(); }
            const t = CT.task();
            s.fleet.cargo[t.good] = { q: t.qty, p: 1 };
          }
          await order(issuer).onClick();
          const title = CT.title(realm);
          check(!CT.task() && title?.ko === ranks[n] && !title.home, id + ' 승급 ' + ranks[n]);
          check(CT.titlesHtml().includes(CT.fullName(title, true)) && CT.waitDays(realm) > 0 && !CT.pending(sp), id + ' 수첩과 대기');
          check(G.Feast.open(culture, 'KR'), id + ' 잔치 손님');
          if (id === 'MING') check(!CT.rank(G.COURT.realms.QING), '명·청 별도 기록');
          if (id === 'JP') check(!CT.pending(emperor), '조정·막부 승급 대기 공유');
          won.push(CT.fullName(title));
        }
        const remaining = CT.waitDays(realm);
        reload();
        check(CT.waitDays(realm) === remaining, id + ' 승급 대기 복원');
        s.day += CT.waitDays(realm) + 1;
        fame(300000);
        check(CT.rank(realm) === 3 && !CT.pending(sp) && order(sp).dim && CT.state().titles.HRE === 1, id + ' 최고 작위 복원');
        check(!messages.some(x => x.includes('항구를 지키는 데 쓰겠소') || x.includes('undefined')), id + ' 왕명 대사');
        if (id === 'MING') {
          date(16440701);
          check(!CT.pending(G.SPONSOR.sm_nanjing) && CT.pending(qing), '남명 승급 기록과 청 독립');
          await order(qing).onClick();
          reload();
          check(CT.rank(realm) === 3 && CT.rank(G.COURT.realms.QING) === 1, '명과 청 작위 동시 보유');
        }
      }
      for (const lang of G.I18N_READY) {
        const names = G.I18N.packs[lang].name;
        for (const [, , , , ranks] of cases) {
          check(ranks.every(rank => names[rank] && names[rank] !== rank), lang + ' 명예 작위 번역');
        }
        check(names['위소 백호'] !== names['백호'], lang + ' 관직과 동물 구별');
      }
      return won;
    });
    assert.equal(result.length, 12);
    const catalog = pathToFileURL(path.resolve(__dirname, '../catalog.html')).href;
    await page.goto(catalog + '?view=player&all=1&from=index.html#people', { timeout: 120000 });
    for (const [name, order] of [
      ['명 황제', '위소 백호 → 위소 천호 → 위소 지휘사'],
      ['청 황제', '1636.05.15~ 기도위 → 경거도위 → 남작'],
      ['일본 천황', '종오위하 → 정오위하 → 종사위하'],
      ['무로마치 쇼군', '종오위하 → 정오위하 → 종사위하'],
      ['대월 황제', '자작 → 백작 → 후작']
    ]) {
      await page.fill('#q', name);
      await page.locator('.card').filter({ hasText: name }).first().click();
      await page.locator('#detail').waitFor({ state: 'visible' });
      assert((await page.locator('#dBody').innerText()).includes(order), name + ' 작위 도감');
      await page.keyboard.press('Escape');
    }
    assert.deepEqual(errors, []);
    console.log(result.join(' / '), '· 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
