/* 아르슬란의 후견인별 모험 제안과 이사벨 1세 계약 보고를 파일판에서 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');
const lang = process.env.LOGH_PALACE_LANG || 'ko';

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
    await page.addInitScript(lang => {
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
      localStorage.setItem('pu.lang', lang);
    }, lang);
    await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { polling: 100, timeout: 60000 })
      .catch(error => { throw new Error([error.message, ...errors].join('\n')); });
    const result = await page.evaluate(async () => {
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      const queen = G.SPONSOR.es_crown, city = G.CITY_DATA[queen.city];
      const buildings = G.Scenes.city.B;
      const menu = sp => buildings[sp.bld].menu(G.CITY_DATA[sp.city], sp.id);
      const item = label => menu(queen).find(entry => entry.label === label);
      const heard = [];
      G.UI.say = async text => { heard.push(text); };
      G.UI.toast = () => {};
      G.UI.alert = async () => {};
      G.Scenes.city.say = async () => {};
      G.Scenes.city.mate = async text => { heard.push(text); };
      G.Outcome.show = async () => {};
      G.Pitch.on = () => false;
      G.Fest.begin = async () => {};
      G.Names.onReport = async () => {};

      await G.Game.ensureGeo();
      let s = await G.Arslan.start();
      s.loc = { mode: 'city', city: city.id, lon: city.lon, lat: city.lat };
      check(G.Sponsor.langLv(queen) === 0 && s.player.fame === 0, '아르슬란의 시작 언어와 명성');
      check(!(await buildings.palace.enter(city, queen.id)) && !G.Sponsor.rel(queen.id).met, '명성 0에서는 이사벨 1세를 만날 수 없다');
      s.player.fame = G.Sponsor.fameNeed(queen);
      check(await buildings.palace.enter(city, queen.id), '명성이 충분하면 공개 접견 입장');
      check(heard.some(text => text.includes('궁정 통역')) && G.Sponsor.face(queen).lang > 0, '궁정 통역');
      check(item('왕명') && item('모험 제안') && !item('모험 제안').dim, '왕명과 모험 제안이 함께 표시된다');
      for (const id of ['pt_king', 'it_pope', 'in_zamorin']) {
        check(await G.Sponsor.audience(G.SPONSOR[id]), id + ' 공개 접견 입장');
      }
      check(!(await G.Sponsor.audience(G.SPONSOR.es_medinaceli)) && heard.some(text => text.includes('말이 통하지')),
        '일반 후견인의 접견 언어 조건');
      s = G.Game.state = G.State.deserialize(G.State.serialize());
      check(s.arslan && item('모험 제안') && !item('모험 제안').dim, '아르슬란 일지를 불러온 뒤 모험 제안');

      const discovery = G.DISCOVERIES.find(d => d.cat === 'geo' && d.pw <= 1 && !s.disc[d.id]?.rival && d.lon != null);
      check(discovery, '모험 제안용 지리 발견');
      s.hints[discovery.id] = { n: 1 };
      s.player.fame = G.Court.fameNeed(0);
      check(!item('왕명').dim && !item('모험 제안').dim, '명예 작위에 응할 수 있을 때도 모험 제안을 할 수 있다');
      G.UI.choose = async (title, options) => {
        const choice = options.find(option => option.label === discovery.name);
        check(title === '제안 선택' && choice, '단서가 모험 제안 목록에 나온다');
        return choice.value;
      };
      G.UI.ask = async (title, options) => options.some(option => option.value === 'ok') ? 'ok' : null;
      const gold = s.player.gold;
      await item('모험 제안').onClick();
      check(s.contract?.sponsor === queen.id && s.contract.disc === discovery.id && s.player.gold > gold, '계약과 선금');
      check(item('모험 제안').dim && !item('보고').dim, '계약 중 메뉴');

      s.player.fame = 0;
      s = G.Game.state = G.State.deserialize(G.State.serialize());
      check(await buildings.palace.enter(city, queen.id), '일지 복원 뒤 명성이 낮아도 계약 보고를 위한 알현 허용');
      s.disc[discovery.id] = { me: true, found: true, day: s.day, grade: 'chart' };
      await item('보고').onClick();
      check(!s.contract && s.disc[discovery.id].reported === queen.id, '보고 정산');
      s.player.fame = G.Sponsor.fameNeed(queen);

      const found = G.DISCOVERIES.find(d => d !== discovery && !G.Disc.requiresReportContract(d) &&
        G.tasteHit(queen.taste, d) && d.pw <= queen.pw && !s.disc[d.id] && d.lon != null);
      check(found, '별도 계약 없이 보고할 수 있는 발견');
      s.disc[found.id] = { me: true, found: true, day: s.day, grade: 'chart' };
      G.UI.choose = async (title, options) => {
        const choice = options.find(option => option.label.startsWith(G.Disc.valueStar(found) + found.name + ' <span'));
        check(title === '제안 선택' && choice, '이미 찾은 발견이 모험 제안 목록에 나온다');
        return choice.value;
      };
      await item('모험 제안').onClick();
      check(!s.contract && s.disc[found.id].reported === queen.id, '계약 없이 찾아 둔 발견 보고');

      s.date = { y: 1494, m: 4, d: 6 };
      const vacant = G.SPONSOR.pt_braganza;
      check(!G.Sponsor.present(vacant) && !G.Sponsor.canProposeDiscovery(vacant), '빈 후견인 자리');
      s.contract = { sponsor: vacant.id, disc: discovery.id };
      check(menu(vacant).length === 1 && menu(vacant)[0].label === '보고', '빈 자리에서는 집사가 기존 계약을 받는다');
      s.contract = null;

      s.date = { y: 1505, m: 1, d: 1 };
      check(G.Sponsor.holder(queen) !== '이사벨 1세' && item('모험 제안'), '다음 군주의 공개 접견');
      const checked = new Set();
      for (const year of [1494, 1505, 1550, 1600, 1650, 1700]) {
        s.date = { y: year, m: 4, d: 6 };
        for (const sp of G.SPONSORS) {
          if (!G.Sponsor.present(sp) || !G.R.cityExists(G.CITY_DATA[sp.city])) continue;
          check(menu(sp).some(entry => entry.label === '모험 제안' && !entry.dim), year + '년 ' + sp.title + ' 모험 제안');
          checked.add(sp.id);
        }
      }
      for (const id of ['es_crown', 'pt_king', 'it_pope', 'in_zamorin', 'savoy_duke', 'es_medinaceli', 'local_amsterdam_merchants']) {
        check(checked.has(id), id + ' 자리 확인');
      }

      s.date = { y: 1494, m: 4, d: 6 };
      delete s.arslan;
      const palaces = new Set();
      for (const year of [1480, 1486, 1494, 1505, 1517, 1550, 1600, 1650, 1700]) {
        s.date = { y: year, m: 4, d: 6 };
        const cities = new Set(G.SPONSORS.filter(sp => sp.bld === 'palace' && G.Sponsor.present(sp)).map(sp => sp.city));
        for (const id of cities) {
          const town = G.CITY_DATA[id];
          if (!G.R.cityExists(town)) continue;
          for (const venue of G.Scenes.city.buildings(town).filter(b => b.kind === 'palace')) {
            const patron = buildings.palace.sp(town, venue.arg);
            check(patron && G.Sponsor.present(patron), year + '년 ' + venue.name + ' 후원자');
            const entries = buildings.palace.menu(town, venue.arg);
            check(entries.some(entry => entry.label === '모험 제안' && !entry.dim), year + '년 ' + venue.name + ' 모험 제안');
            palaces.add(patron.id);
          }
        }
      }
      for (const id of ['es_crown', 'pt_king', 'eg_sultan', 'it_pope', 'in_zamorin']) check(palaces.has(id), id + ' 일반 항해 왕궁');
      s.date = { y: 1494, m: 4, d: 6 };
      check(menu(G.SPONSOR.es_medinaceli).some(entry => entry.label === '모험 제안'), '일반 항해의 귀족 후견인');

      s = G.Game.state = G.State.newGame({ name: '카이로 왕궁 검사', nation: 'PT', job: 'explorer', age: 30,
        birth: { m: 1, d: 1 }, st: { str: 70, int: 70, mar: 70, cha: 70 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      const sultan = G.SPONSOR.eg_sultan, cairo = G.CITY_DATA[sultan.city];
      const cairoItem = label => buildings.palace.menu(cairo).find(entry => entry.label === label);
      s.date = { y: 1486, m: 1, d: 23 };
      s.loc = { mode: 'city', city: cairo.id, lon: cairo.lon, lat: cairo.lat };
      s.player.fame = 253167;
      const lead = G.DISCOVERIES.find(d => d.cat === 'geo' && d.pw <= 1 && !s.disc[d.id] && d.lon != null);
      check(lead, '카이로에서 제안할 단서');
      check(G.Sponsor.holder(sultan) === '카이트베이', '카이로의 현재 군주');
      s.hints[lead.id] = { n: 1 };
      G.Sponsor.rel(sultan.id).trust = 80;
      const localized = [];
      const translate = text => {
        if (typeof text === 'string') localized.push(...text.split('\f').map(G.I18N.tx));
      };
      translate(buildings.palace.title(cairo));
      translate(buildings.palace.sub(cairo));
      for (const entry of buildings.palace.menu(cairo)) translate(entry.label);
      G.UI.say = async text => translate(text);
      G.UI.alert = async (text, title) => { translate(text); translate(title); };
      G.UI.ask = async (title, options) => {
        translate(title);
        options.forEach(option => translate(option.label));
        return options.some(option => option.value === 'ok') ? 'ok' : null;
      };
      G.UI.choose = async (title, options) => {
        translate(title);
        options.forEach(option => { translate(option.label); translate(option.desc); });
        const choice = options.find(option => option.label === lead.name);
        check(title === '제안 선택' && choice, '카이로의 단서가 제안 목록에 나온다');
        return choice.value;
      };
      const beforeCairo = s.player.gold;
      await cairoItem('모험 제안').onClick();
      check(s.contract?.sponsor === sultan.id && s.contract.disc === lead.id && s.player.gold > beforeCairo, '일반 항해 왕궁의 계약과 선금');
      check(cairoItem('모험 제안').dim && !cairoItem('보고').dim, '카이로 계약 중 메뉴');
      s.disc[lead.id] = { me: true, found: true, day: s.day, grade: 'chart' };
      await cairoItem('보고').onClick();
      check(!s.contract && s.disc[lead.id].reported === sultan.id, '일반 항해 왕궁의 보고 정산');
      if (G.I18N.lang.startsWith('zh-')) {
        const missed = localized.filter(text => /[가-힣⟦⟧]/.test(text));
        check(!missed.length, '카이로 왕궁 미번역: ' + JSON.stringify(missed));
      }
      return { seats: checked.size, palaces: palaces.size, discoveries: [discovery.name, found.name] };
    });
    assert.deepEqual(errors, []);
    console.log('아르슬란 모험 제안 장소 ' + result.seats + '곳, 이사벨 1세 보고: ' + result.discoveries.join(' / '));
    console.log(lang + ' · 일반 항해 왕궁 모험 제안 자리 ' + result.palaces + '곳, 카이로 계약과 보고');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
