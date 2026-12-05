/* 도시 후견인의 연대·초상 한 쌍·실제 접견 메뉴를 파일판에서 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');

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
    await page.addInitScript(() => {
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
      localStorage.setItem('pu.lang', 'ko');
    });
    await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => G.Game?.sceneName === 'title', null, { polling: 100, timeout: 120000 });
    const check = await page.evaluate(async () => {
      const requireCheck = (ok, label) => { if (!ok) throw new Error(label); };
      const cities = ['이스탄불', '암스테르담', '파리', '카이로', '제노바', '북경', '항주', '사카이', '알렉산드리아', '베니스', '로마', '런던', '한양', '평양'];
      const s = G.State.newGame({ name: '시험', nation: 'PT', job: 'explorer', age: 20, birth: { m: 1, d: 1 }, st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
      G.Game.state = s;
      s.settings.res = .35;
      const patrons = G.SPONSORS.filter(sp => sp.cityPatron);
      const imageKeys = new Set(), starts = new Set([1480, 1700]);
      requireCheck(patrons.length === 42 && new Set(patrons.map(sp => sp.id)).size === 42, '후견인 자리 42개');
      for (const sp of patrons) {
        const loc = G.CITY_DATA[sp.city].name;
        requireCheck(cities.includes(loc) && G.SPONSOR[sp.id] === sp, sp.id + ' 도시와 자리');
        requireCheck(sp.holders.length >= 3 && !G.Court.realmOf(sp), sp.id + ' 시대와 권한');
        for (const [start, end, name, key] of sp.holders) {
          starts.add(start);
          s.date = { y: start, m: 1, d: 1 };
          const face = G.Sponsor.face(sp);
          const index = G.Sponsor.holderIndex(sp);
          requireCheck(index >= 0 && face.name === name && end > start, sp.id + ' 담당자 ' + start);
          requireCheck(G.Img.pick(G.Art.portraitKeys(face.portrait)) === key && G.Img.pick(face.half) === key + '_half', sp.id + ' 초상');
          imageKeys.add(key);
          imageKeys.add(key + '_half');
        }
      }
      for (const name of cities) {
        const c = G.CITY_DATA.find(city => city.name === name);
        const local = patrons.filter(sp => sp.city === c?.id);
        requireCheck(local.length === 3, name + ' 후견인 수');
        for (let y = 1480; y <= 1700; y++) {
          s.date = { y, m: 1, d: 1 };
          requireCheck(local.every(G.Sponsor.present), name + ' ' + y + '년 3명');
        }
        for (const y of starts) {
          s.date = { y, m: 1, d: 1 };
          const buildings = G.Scenes.city.buildings(c).filter(b => b.kind === 'mansion' && G.SPONSOR[b.arg]?.cityPatron);
          requireCheck(buildings.length === 3 && new Set(buildings.map(b => b.name)).size === 3, name + ' ' + y + '년 거리 접견처');
          const faces = local.map(sp => G.Img.pick(G.Art.portraitKeys(G.Sponsor.face(sp).portrait)));
          requireCheck(new Set(faces).size === 3, name + ' ' + y + '년 초상 구분');
          for (const b of buildings) {
            const menu = G.Scenes.city.B.mansion.menu(c, b.arg);
            requireCheck(menu.some(item => item.label === '이야기') && menu.some(item => item.label === '모험 제안'), name + ' ' + b.name + ' 메뉴');
          }
        }
      }
      for (const key of imageKeys) {
        const im = await G.Img.load(key);
        requireCheck(im && im.naturalWidth > 0, key + ' 로딩');
      }
      // 평양에서 실제 알현 요청과 인사를 확인한다. 다른 도시는 같은 접견 화면을 공유한다.
      const c = G.CITY_DATA.find(city => city.name === '평양');
      const sp = patrons.find(sp => sp.city === c.id && sp.type === 'merchant');
      s.date = { y: 1600, m: 1, d: 1 };
      s.player.fame = 100000;
      s.loc.city = c.id;
      s.loc.mode = 'city';
      const seen = [];
      G.Scenes.city.say = async who => { seen.push(who.name); };
      G.UI.say = async (words, who) => { seen.push(who?.name || words); };
      G.UI.ask = async title => { throw Error(title); };
      requireCheck(G.Sponsor.langLv(sp) > 0, '평양 접견의 언어');
      const enter = await G.Scenes.city.B.mansion.enter(c, sp.id);
      requireCheck(enter && seen.includes(G.Sponsor.holder(sp)) && G.Sponsor.rel(sp.id).met > 0, '평양 알현');
      const port = G.SPONSOR.local_amsterdam_merchants;
      s.contract = { sponsor: port.id };
      s.date = { y: 1601, m: 12, d: 31 };
      s.spHolder[port.id] = G.Succession.curKey(port);
      s.date = { y: 1602, m: 1, d: 1 };
      G.Succession.year([port]);
      requireCheck(s.contract.sponsor === port.id && /동인도 회사/.test(G.Sponsor.holder(port)) &&
        G.Scenes.city.B.mansion.menu(G.CITY_DATA[port.city], port.id).some(item => item.label === '보고' && !item.dim), '1602년 상단 교체 뒤 기존 계약 보고');
      return { cities: cities.length, patrons: patrons.length, years: 221, images: imageKeys.size, heard: seen };
    });
    await page.goto(pathToFileURL(path.join(__dirname, '..', 'catalog.html')).href + '?all=1', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => document.querySelector('#tabs')?.childElementCount > 0);
    assert.deepEqual(errors, []);
    console.log(JSON.stringify(check));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
