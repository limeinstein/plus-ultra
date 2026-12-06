/* 완역한 발견 이야기의 선택, 재방문, 가족 편지, 로컬 파일판 화면을 확인한다. */
'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');

const leftover = /[가-힣⟦⟧]|\{(?:actor|parent|parentCasual|sibling|port|days)\}/;

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'en');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = fn => fn.name === 'loop' ? 0 : raf(fn);
    });
    await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, {
      waitUntil: 'domcontentloaded', timeout: 120000
    });
    try {
      await page.waitForFunction(() => window.G?.Game?.sceneName === 'title' && G.I18N.lang === 'en', null, { polling: 100, timeout: 120000 });
    } catch (error) {
      const boot = await page.evaluate(() => ({ scene: window.G?.Game?.sceneName, lang: window.G?.I18N?.lang }));
      throw new Error('영어 시작 화면 진입 실패 ' + JSON.stringify(boot) + '\n' + errors.join('\n'), { cause: error });
    }
    const report = await page.evaluate(async () => {
      const DS = G.DiscStories, messages = [];
      const sites = Object.keys(G.DISC_STORIES);
      function fresh() {
        const s = G.Game.state = G.State.newGame({
          name: 'Mara', g: 'f', nation: 'PT', job: 'explorer', age: 26,
          birth: { m: 4, d: 2 }, st: { str: 60, int: 60, mar: 60, cha: 60 },
          sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal'
        });
        s.mates = [];
        s.settings.sound = 0;
        s.settings.music = 0;
        s.settings.autosave = false;
        s.settings.banter = true;
        return s;
      }
      function check(plan) {
        if (!plan) throw Error('발견 이야기가 열리지 않는다');
        for (const line of plan.lines) messages.push(G.I18N.tx(line.text), G.I18N.tx(line.speaker.name || ''));
        return plan.kind;
      }
      let s = fresh();
      for (const id of sites) {
        if (!DS.enabled(G.DISC[id])) throw Error('영어 발견 이야기가 준비되지 않음: ' + id);
      }
      const untranslated = G.DISC.monalisa;
      const key = G.DISC_STORIES[untranslated.id].scenarios[0].base.replace(/\s+/g, ' ').trim();
      const translations = G.I18N.packs.en.text, original = translations[key];
      let withheld;
      delete translations[key];
      try {
        withheld = !DS.enabled(untranslated) && DS.plan(untranslated) === null;
      } finally {
        if (original !== undefined) translations[key] = original;
      }
      const plans = [], choruses = [];
      const where = G.CITY_DATA.find(city => G.cityName(city) === 'Lisbon');
      s.voyage = { from: where.id, startDay: s.day - 12 };
      for (const id of sites) {
        const d = G.DISC[id], story = G.DISC_STORIES[id];
        const kinds = [];
        for (let visit = 0; visit <= story.scenarios.length + 1; visit++) {
          const p = DS.plan(d);
          kinds.push(check(p));
          if (p.kind === 'chorus') choruses.push([id, p.lines[0].text]);
          if (p.kind === 'recall') break;
          DS.commit(p);
        }
        if (kinds[0] !== (story.scenarios.some(r => r.chorus) ? 'chorus' : 'deck')) {
          throw Error('첫 방문 장면 선택이 다름: ' + id + ' ' + kinds.join(', '));
        }
        if (kinds.at(-1) !== 'recall') throw Error('회상에 이르지 않음: ' + id);
        plans.push(...kinds);
        for (const r of story.scenarios) {
          if (!r.family) continue;
          const kind = r.family.kind;
          messages.push(G.I18N.tx(DS.familyText(r, { kind })));
          if (r.family.husband) messages.push(G.I18N.tx(DS.familyText(r, { kind: '남편' })));
        }
      }
      const canyon = G.DISC.canyon, artist = G.MATES.find(m => DS.role({ id: m.id }) === '예술가');
      s = fresh();
      s.mates = [{ id: artist.id, role: 'nav', loyal: 90 }];
      const named = DS.plan(canyon);
      check(named);
      const actorName = G.N(artist.name);
      const substituted = named.lines.some(line => line.text.startsWith(actorName + ' sets up a drawing board'));
      s.mates = [{ id: 'rocco', role: 'first', loyal: 90 }];
      const deputy = check(DS.plan(canyon));
      s.settings.banter = false;
      const optOut = !DS.plan(canyon);
      s.settings.banter = true;

      s = fresh();
      const wall = G.DISC.greatwall;
      s.mates = [{ id: 'zhang_fei', role: 'nav' }, { id: 'zhuge_liang', role: 'surveyor' }];
      const related = DS.plan(wall);
      check(related);
      const relatedCast = related.lines.filter(line => line.id).map(line => line.id);

      const longScenes = ['genghis', 'manatee', 'maelstrom', 'monalisa', 'goree', 't_pepper', 'everest', 'giza', 'kings', 'knossos', 'petra', 'qinshi', 'chichen', 'moai'];
      let crewScenes = 0, deputyOpenings = 0;
      for (const id of longScenes) {
        const d = G.DISC[id], story = G.DISC_STORIES[id];
        const arcs = story.scenarios[0].arcs;
        for (const arc of arcs) {
          s = fresh();
          const natural = G.MATES.find(m => !m.mute && !G.R.mateHidden({ id: m.id, role: 'nav' }) && DS.role({ id: m.id }) === arc.role);
          const mate = natural || G.MATE.rocco, originalRole = mate.discRole;
          if (arc.afterPrimary) {
            DS.plan(d);
            s.discStory.visits[id] = 1;
            s.discStory.seen[id] = arcs.filter(a => !a.afterPrimary).map(a => a.key);
          }
          s.mates = [{ id: mate.id, role: 'nav' }];
          if (!natural) mate.discRole = arc.role;
          try {
            const p = DS.plan(d);
            if (check(p) !== 'arc' || p.key !== arc.key || p.actor !== mate.id) throw Error('동료 갈래가 열리지 않는다: ' + id + ' ' + arc.role);
          } finally {
            if (!natural && originalRole === undefined) delete mate.discRole;
            else if (!natural) mate.discRole = originalRole;
          }
          crewScenes++;
        }
        if (story.scenarios[0].adjFirst) {
          s = fresh();
          s.mates = [{ id: 'rocco', role: 'first', loyal: 90 }];
          const p = DS.plan(d);
          if (check(p) !== 'adj' || !p.key.endsWith(':adjFirst')) throw Error('긴 부관 대사가 열리지 않는다: ' + id);
          deputyOpenings++;
        }
      }

      s = fresh();
      const peak = G.DISC.kilimanjaro;
      s.disc[peak.id] = { found: G.U.dateNum(s.date), me: true, reported: true };
      s.player.kids.push({
        name: 'Ana', given: 'Ana', surname: '', born: { y: s.date.y - 10, m: 1, d: 1 }, sex: 'f', bond: 60
      });
      const realSay = G.UI.say, heard = [];
      G.UI.say = async (text, speaker) => { heard.push([G.I18N.tx(text), G.I18N.tx(speaker.name || '')]); };
      try {
        await DS.play(peak);
        if (await DS.home(G.CITY_DATA[s.player.home], true) !== 1) throw Error('가족 편지가 오지 않는다');
        await DS.home(G.CITY_DATA[s.player.home], true);
      } finally {
        G.UI.say = realSay;
      }
      const children = heard.filter(([, speaker]) => speaker === 'Ana');
      messages.push(...heard.flat());
      const letter = heard.some(([line]) => line.includes('A letter from Ana'));
      const oldLang = G.I18N.lang;
      G.I18N.lang = 'ko';
      const korean = DS.enabled(untranslated) && /[가-힣]/.test(DS.plan(untranslated).lines[0].text);
      G.I18N.lang = oldLang;

      const DG = G.DiscoveryGuides, guideMessages = [], joined = [];
      for (const d of G.DISC_GUIDES) {
        const region = {
          tenzing: c => c.lon >= 80 && c.lon <= 94 && c.lat >= 18 && c.lat <= 30,
          kaitau: c => c.lat >= -45 && c.lat <= -10 && (c.lon >= 165 || c.lon <= -165),
          tekle: c => c.lon >= 35 && c.lon <= 46 && c.lat >= 9 && c.lat <= 23
        };
        s = fresh();
        for (const id of { tenzing: ['ds_557', 'yak'], kaitau: ['folk_maori'], tekle: ['prester'] }[d.key]) {
          s.disc[id] = { found: G.U.dateNum(s.date), me: true };
        }
        const city = G.CITY_DATA.find(region[d.key]);
        const real = { say: G.UI.say, confirm: G.UI.confirm, choose: G.UI.choose };
        G.UI.say = async (text, speaker) => guideMessages.push(G.I18N.tx(text), G.N(speaker.name || ''));
        G.UI.confirm = async (...texts) => { guideMessages.push(...texts.map(G.I18N.tx)); return true; };
        G.UI.choose = async (title, options) => { guideMessages.push(G.I18N.tx(title), ...options.map(x => G.N(x.label))); return 0; };
        try {
          if (d.key === 'tekle') {
            if (await DG.offer(d, city)) throw Error('수도원 선물 없이 합류했다');
            const gift = Object.values(G.ITEM).find(item => item.kind === 'book' && !(G.R.isProof && G.R.isProof(item)));
            G.R.addItem(gift.id, 1);
            if (!DG.gifts().some(item => item.id === gift.id)) throw Error('수도원에 바칠 책을 받지 못했다');
          }
          if (!await DG.offer(d, city) || !s.mates.some(m => m.id === d.id)) throw Error('길잡이가 합류하지 않았다: ' + d.id);
          DG.depart();
          if (s.discoveryGuides.sail[d.id] !== 'pending') throw Error('첫 출항 대기 상태가 아니다: ' + d.id);
          if (!guideMessages.some(text => text.includes(G.N(d.name) + ' — ' + d.wage + ' gold per month'))) {
            throw Error('길잡이 급료의 이름이나 금액이 다르다: ' + d.id);
          }
          guideMessages.push(G.I18N.tx(d.title), G.I18N.tx(d.sail));
          joined.push(d.id);
        } finally {
          Object.assign(G.UI, real);
        }
      }
      messages.push(...guideMessages);

      s = fresh();
      s.disc[canyon.id] = { found: G.U.dateNum(s.date), me: true };
      s.loc = { mode: 'land', lon: canyon.lon, lat: canyon.lat };
      G.Scenes.discoveryCard(canyon, 0).catch(error => console.error(error));
      return { count: sites.length, withheld, optOut, plans, choruses, substituted, deputy, relatedCast, crewScenes, deputyOpenings, joined, messages, children, letter, korean };
    });
    assert(report.count >= 937, '발견 이야기 원고가 줄었다');
    assert(report.withheld && report.optOut && report.korean);
    assert(report.substituted);
    assert.equal(report.deputy, 'adj');
    assert.deepEqual([...new Set(report.relatedCast)].sort(), ['zhang_fei', 'zhuge_liang']);
    assert.match(report.choruses.find(([id]) => id === 'maldives')[1], /12 days out from Lisbon/);
    assert.match(report.choruses.find(([id]) => id === 'guatavita')[1], /^12 days since/);
    assert.match(report.choruses.find(([id]) => id === 'prester')[1], /^12 days since/);
    assert.match(report.choruses.find(([id]) => id === 'ultimathule')[1], /12 days out from Lisbon/);
    assert.match(report.choruses.find(([id]) => id === 'ds_924')[1], /12 days out from Lisbon/);
    assert(report.crewScenes >= 60 && report.deputyOpenings >= 8);
    assert.deepEqual(report.joined, ['ds_tenzing', 'ds_kaitau', 'ds_tekle']);
    assert(report.letter);
    assert.equal(report.children.length, 1);
    assert.match(report.children[0][0], /Mother/);
    for (const message of report.messages) assert.doesNotMatch(message, leftover);

    const button = page.getByRole('button', { name: 'Field story', exact: true });
    await button.click();
    const scene = page.locator('.dlg .dialog-speech');
    await scene.waitFor();
    assert.match(await scene.innerText(), /The plain ends without warning/);
    assert.doesNotMatch(await scene.innerText(), leftover);
    const advance = await page.evaluate(() => G.FX.dialogPanel.advanceMs || 220);
    await page.waitForTimeout(advance + 40);
    await page.keyboard.press('Escape');
    await button.waitFor();
    await page.locator('.win').filter({ has: button }).getByRole('button', { name: 'OK', exact: true }).click();
    assert.deepEqual(errors, []);
    console.log('발견 이야기 ' + report.count + '곳 · 기본 ' + report.plans.length + '장면 · 합창 ' + report.choruses.length +
      '곳 · 긴 동료 갈래 ' + report.crewScenes + '개 · 긴 부관 갈래 ' + report.deputyOpenings +
      '개 · 길잡이 ' + report.joined.length + '명 · 가족 편지 · 960×540 발견 카드 · 콘솔 오류 0');
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
