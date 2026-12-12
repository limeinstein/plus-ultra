/* 일곱 국적의 개척 의뢰·후보 선택·옛 일지와 부두 진입로를 파일판에서 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
let playwright;
try { playwright = require('playwright'); }
catch { playwright = require('../tools/procedural_art/node_modules/playwright-core'); }

(async () => {
  const browser = await playwright.chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined,
    args: ['--no-sandbox', '--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.G && G.Game && G.Game.sceneName === 'title', null, { polling: 100, timeout: 120000 });
    const result = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const co = G.Colony, geo = G.Geo;
      function check(value, why) { if (!value) throw Error(why); }
      const sites = co.sites();
      for (const field of ['key', 'place']) check(new Set(sites.map(x => x[field])).size === sites.length, '중복 ' + field);
      for (const coords of [sites.map(x => [x.lon, x.lat]), sites.map(x => x.dock)]) {
        check(new Set(coords.map(pair => pair.join(','))).size === sites.length, '개척지·부두 좌표 중복');
      }
      for (const site of sites) {
        const [lat, lon] = site.dock;
        // 이베리아 두 나라의 옛 도시 좌표는 일지와 같은 자리를 유지한다.
        if (site.nat !== 'ES' && site.nat !== 'PT') check(geo.sdfRaw(site.lon, site.lat) > 0.4, site.key + ' 개척지 지형');
        check(geo.isSea(lon, lat, 0.2), site.key + ' 부두 수심');
        check(site.goods.every(g => G.GOOD[g]) && G.CITY_DATA[site.ref], site.key + ' 교역품·이웃 도시');
        const open = [];
        for (let i = 0; i < 16; i++) {
          const angle = i * Math.PI / 8, x = lon + 2 * Math.cos(angle), y = lat + 2 * Math.sin(angle);
          if (geo.isSea(x, y, 0.2)) open.push([x, y]);
        }
        check(open.some(([x, y]) => G.Nav.seaPath(lon, lat, x, y) && G.Nav.seaPath(x, y, lon, lat)), site.key + ' 양방향 항로');
      }
      const calls = {};
      const want = { ES: 5, PT: 7, EN: 4, NL: 4, OT: 4, KR: 3, FR: 4 };
      for (const nat of G.NATION_ORDER) {
        const s = G.State.newGame({ name: '시험', nation: nat, byNation: true, job: 'explorer', age: 25, birth: { m: 1, d: 1 },
          st: { str: 60, int: 60, mar: 60, cha: 60 }, sk: {}, lg: G.LANGS.map(() => 3), diff: 'normal' });
        s.player.fame = 199999; co.daily(); check(!co.st()?.call, nat + ' 첫 명성 직전');
        s.player.fame++; co.daily();
        const sp = G.SPONSOR[co.st().call.sp], court = G.CITY_DATA[sp.city];
        const menu = G.Scenes.city.B[sp.bld].menu(court, G.R.bldArg(sp));
        check(menu.some(m => m.label === '새 도시 개척') && co.todo(court).some(t => t.kind === sp.bld), nat + ' 알현 메뉴');
        const options = co.candidates();
        check(options.length === want[nat] && options.every(x => x.nat === nat), nat + ' 전용 후보지');
        const chosen = options[0];
        s.visited = {};
        // 라플라타처럼 주변 도시가 나중에 생기는 기존 이베리아 후보도 확인한다.
        if (nat === 'ES' || nat === 'PT') s.date = { y: 1700, m: 5, d: 1 };
        for (const x of options) {
          const towns = G.CITY_DATA.filter(c => c && G.R.cityExists(c) && geo.dist(x.lon, x.lat, c.lon, c.lat) <= G.BALANCE.colony.seen);
          check(towns.length, x.key + ' 길잡이 도시');
          s.visited[towns[0].id] = 1;
        }
        const choosing = co.chooseSite(), items = [...document.querySelectorAll('.cp-item')];
        check(items.length === want[nat] && items.every(el => !el.classList.contains('dis')), nat + ' 지도 선택');
        items[0].click();
        document.querySelector('.col-pick').closest('.win').querySelector('.foot .navy').click();
        check(await choosing === chosen.key, nat + ' 지도 확정');
        const e = co.plant(chosen.key);
        check(!co.candidates().includes(chosen) && !co.plant(chosen.key) && !co.plant(sites.find(x => x.nat !== nat).key), nat + ' 중복·다른 나라 자리');
        e.name = '개척 시험'; e.stage = 2; e.founded = G.U.dateNum(s.date);
        const city = co.sync(e), N = G.NATIONS[nat];
        check(city.lang === N.lang && city.rel === N.faith && city.nation === G.R.myOwnerName(), nat + ' 도시 소속');
        check(co.buildings(city).find(b => b.kind === 'church').name === G.R.churchName(city), nat + ' 종교 시설');
        const showing = co.statusWindow(city), status = document.querySelector('.colony-status');
        check(status.textContent.includes(G.R.churchName(city)), nat + ' 현황 창의 종교 시설');
        status.closest('.win').querySelector('.foot button').click();
        await showing;
        G.ColonySp.scan(true);
        check(G.ColonySp.groupAt(city.id)?.code === nat, nat + ' 개척지 후원자');
        s.player.fame = 400000; co.daily(); check(co.st().call?.n === 1, nat + ' 두 번째 부름');
        calls[nat] = [sp.id, options.map(x => x.place)];
        if (nat === 'KR') {
          Object.assign(e, { key: 'carib', nat: 'ES', owner: '조선', name: '옛 개척지' });
          G.Game.state = G.State.deserialize(G.State.serialize()); co.apply();
          const old = G.CITY_DATA[e.id];
          check(old.name === '옛 개척지' && old.lang === 0 && old.nation === '조선' && old.lon === co.site('carib').lon && co.get(e.id).stage === 2, '옛 일지 복원');
          check(co.candidates().every(x => x.nat === 'KR') && co.candidates().length === 3, '옛 일지의 새 후보');
        }
      }
      return { sites: sites.length, calls };
    });
    assert.equal(result.calls.FR[0], 'fr_king');
    assert.equal(result.calls.NL[0], 'local_amsterdam_council');
    assert.deepEqual(errors, []);
    console.log(JSON.stringify(result), '페이지 예외·콘솔 오류 0');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
