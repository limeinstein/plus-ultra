/* 파일판의 항해 수첩. 시험용 항해를 메모리에만 만들고 검색 전후의 원본 순서를 대조한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const root = path.resolve(__dirname, '..');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--allow-file-access-from-files']
  });
  const errors = [];
  try {
    const p = await browser.newPage({ viewport: { width: 960, height: 540 } });
    p.setDefaultTimeout(90000);
    p.on('pageerror', e => errors.push(e.stack));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await p.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' || String(cb).includes('.frameDue(') ? 0 : raf(cb);
    });
    await p.goto(pathToFileURL(path.join(root, 'index.html')).href, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.G && G.Game?.sceneName === 'title');
    await p.evaluate(async () => {
      G.Tutorial.active = () => false;
      G.State.save = () => {};
      await G.Game.ensureGeo();
      const s = G.Game.state = G.State.newGame({ name: '검색', nation: 'PT', job: 'explorer', age: 26,
        birth: { m: 1, d: 1 }, st: { str: 50, int: 50, mar: 50, cha: 50 }, sk: {}, lg: G.LANGS.map(() => 1), diff: 'normal' });
      Object.assign(s.settings, { res: .35, autosave: false, music: 0, sound: 0 });
      s.date = { y: 1494, m: 10, d: 10 };
      const alias = G.CITY_DATA.find(c => c?.aliases?.length && G.R.cityExists(c));
      if (!s.known.includes(alias.id)) s.known.push(alias.id);
      window.aliasCity = alias;
      const renamed = G.CITY_DATA.find(c => c?.name === '비엔나');
      if (!s.known.includes(renamed.id)) s.known.push(renamed.id);
      s.sponsors = {};
      G.SPONSORS.filter(sp => G.Sponsor.holder(sp)).slice(0, 100).forEach((sp, i) => {
        s.sponsors[sp.id] = { trust: (100 + i * 13) % 101, done: i % 13 };
      });
      s.player.items = [];
      for (const [i, id] of ['hagiasophia', 'greatlib', 'alhambra', 'lustreware'].entries()) {
        s.disc[id] = { found: 10 + i, me: true, reported: i === 3, announced: i === 2 };
        for (const r of G.RELICS[id] || []) s.player.items.push({ id: r.id, kind: r.kind, disc: id, done: i >= 2 });
      }
      const weapon = Object.values(G.ITEM).find(d => d.kind === 'weapon');
      s.player.equip.weapon = null;
      s.player.items.push({ id: weapon.id, qty: 3 });
      window.original = { items: JSON.stringify(s.player.items), sponsors: JSON.stringify(s.sponsors), known: JSON.stringify(s.known) };
      window.q = sel => document.querySelector(sel);
      window.check = (ok, msg) => { if (!ok) throw Error(msg); };
      window.change = (sel, value) => {
        const e = q(sel); e.value = value;
        e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
      };
      window.tab = k => q('.notebook-win .tab[data-k="' + k + '"]').click();
      G.Loader?.hide(); document.querySelector('#boot-loader')?.remove();
      G.Info.open('contract');
    });
    async function inspect(name, selector) {
      await p.evaluate(async () => {
        await Promise.all([...document.querySelectorAll('.notebook-win img')].map(img => img.decode()));
        await document.fonts.ready;
      });
      if (name === 'items') await p.waitForFunction(() => [...document.querySelectorAll('.items-tbl canvas')].every(cv =>
        cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data.some(v => v)), null, { polling: 100 });
      await p.waitForFunction(() => !G.Img.busy(), null, { polling: 100 });
      const missing = await p.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
      assert.deepEqual(missing, []);
      const overflow = await p.evaluate(sel => {
        const bar = q(sel), page = q('.notebook-win > .content');
        return Math.max(bar.scrollWidth - bar.clientWidth, page.scrollWidth - page.clientWidth);
      }, selector);
      assert.ok(overflow <= 1, name + ' 가로 넘침 ' + overflow);
      if (process.argv.includes('--shots')) await p.screenshot({ path: path.join(root, 'artifacts/notebook-search-20261219', name + '.png') });
      console.log(name + ' 통과');
    }

    await p.evaluate(() => {
      const table = q('.sponsor-list'), head = k => table.querySelector('[data-sort="' + k + '"]');
      const values = i => Array.from(table.tBodies[0].rows, r => (i ? r.cells[i].textContent : r.cells[0].firstChild.textContent.trim()));
      const before = values(0);
      check(before.length > 10, '후원자 자료');
      q('.notebook-win > .content').scrollTop = 10000;
      ['name', 'city', 'power', 'trust', 'done'].forEach((key, i) => {
        const sorted = values(i).sort((a, b) => i >= 3 ? b - a : a.localeCompare(b, 'ko'));
        head(key).click();
        check(JSON.stringify(values(i)) === JSON.stringify(sorted), key + ' 정렬');
        const gap = table.tBodies[0].rows[0].getBoundingClientRect().top - table.tHead.getBoundingClientRect().bottom;
        check(gap >= -2, key + ' 정렬 후 첫 줄 가림 ' + gap + 'px, 스크롤 ' + q('.notebook-win > .content').scrollTop);
        head(key).click();
        check(JSON.stringify(values(i)) === JSON.stringify(sorted.reverse()), key + ' 역순');
      });
      change('.sponsor-tools .nb-search', '리스 본');
      change('.sponsor-tools select', 'C');
      check(values(1).length && values(1).every(v => v === '리스본') && values(2).every(v => v === 'C'), '도시와 세력 함께');
      change('.sponsor-tools .nb-search', '없는이름');
      check(table.textContent.includes('조건에 맞는 후원자'), '후원자 없음');
      q('.sponsor-tools button').click();
      check(JSON.stringify(values(0)) === JSON.stringify(before) && original.sponsors === JSON.stringify(G.Game.state.sponsors), '후원자 초기화·원본');
      head('power').click();
      table.scrollIntoView({ block: 'start' });
    });
    await inspect('sponsors', '.sponsor-tools');
    await p.fill('.sponsor-tools input', '국왕 a');
    assert.ok(await p.locator('.sponsor-list tbody tr td.num').count());
    await p.dispatchEvent('.sponsor-tools input', 'keydown', { key: 'Enter', code: 'Enter', isComposing: true });
    await p.keyboard.press('n');
    assert.ok(await p.isVisible('.sponsor-list'));
    await p.keyboard.press('Escape');
    assert.equal(await p.inputValue('.sponsor-tools input'), '');
    await p.evaluate(() => {
      tab('items');
      const items = G.Game.state.player.items, last = items.length - 1, name = G.R.itemName(items[last]);
      const rows = () => [...document.querySelectorAll('.items-tbl tr:not([hidden]) [data-ic]')].map(x => +x.dataset.ic);
      change('.icf-sort', 'qty');
      check(rows()[0] === last, '수량순');
      change('.icf-bar input', name);
      q('[data-icf="weapon"]').click();
      change('.icf-sort', 'nameDesc');
      check(rows().length === 1 && rows()[0] === last, '종류·검색·이름 역순');
      q('[data-eq="' + last + '"]').click();
      q('[data-pinid="' + items[last].id + '"]').click();
      check(G.Game.state.player.equip.weapon === items[last].id && G.ItemPin.is(items[last]), '원래 물건 장비·고정');
      check(q('.icf-bar input').value === name && original.items === JSON.stringify(items), '검색 유지·원본 순서');
      change('.icf-bar input', '없는물건');
      check(!rows().length && q('.icf-count').textContent === '0건', '소지품 없음');
      change('.icf-bar input', '');
      q('[data-icf=""]').click();
      change('.icf-bar input', G.ITEM[items[last].id].desc);
      check(rows().includes(last), '설명으로 검색');
      change('.icf-bar input', '');
      change('.icf-sort', 'name');
      q('.notebook-win > .content').scrollTop = 0;
    });
    await inspect('items', '.icf-bar');
    await p.evaluate(() => {
      tab('disc');
      const ids = () => [...document.querySelectorAll('.disc-results [data-d]')].map(x => x.dataset.d);
      const set = (key, v) => change('[data-disc-filter="' + key + '"]', v);
      set('sort', 'oldest');
      check(ids()[0] === 'hagiasophia', '오래된 발견순');
      set('sort', 'recent');
      check(ids()[0] === 'lustreware', '최근 발견순');
      const expected = ids().sort((a, b) => G.DISC[a].name.localeCompare(G.DISC[b].name, 'ko'));
      set('sort', 'nameDesc');
      check(ids().join() === expected.reverse().join(), '발견물 이름 역순');
      change('.disc-filters input', G.DISC.alhambra.name);
      set('status', 'pending');
      check(!ids().length, '검색과 미보고');
      set('status', 'done');
      check(ids().join() === 'alhambra', '검색과 보고·발표');
      set('status', 'all');
      const hidden = G.Disc.forVoyage().find(d => !G.Game.state.disc[d.id] && d.name.length > 6);
      change('.disc-filters input', hidden.name);
      check(!q('.disc-results .card'), '미발견 이름 검색 차단');
      change('.disc-filters input', '');
      check(q('.disc-results').textContent.includes('？？？'), '미발견 자리 유지');
      set('status', 'mine'); set('sort', 'name');
      change('.disc-filters input', '이베리아');
      check(ids().length === 2, '지역 검색');
      q('.disc-filters').scrollIntoView({ block: 'start' });
    });
    await inspect('discoveries', '.disc-filters');
    await p.evaluate(() => {
      tab('map');
      const s = G.Game.state;
      const cities = s.known.map(id => G.CITY_DATA[id]).filter(c => c && G.R.cityExists(c));
      const names = () => [...document.querySelectorAll('.cv-results button')].map(b => b.firstChild.textContent.trim());
      const sort = k => q('.cv-sort [data-sort="' + k + '"]').click();
      sort('region');
      const expected = cities.slice().sort((a, b) => G.REGIONS[a.region].localeCompare(G.REGIONS[b.region], 'ko') || G.cityName(a).localeCompare(G.cityName(b), 'ko'));
      check(names().join() === expected.map(G.cityName).join(), '알고 있는 현존 도시 지역순');
      sort('size');
      check(G.CityIcon.mapSize(cities.find(c => G.cityName(c) === names()[0])) === Math.max(...cities.map(G.CityIcon.mapSize)), '도시 규모순');
      sort('owner');
      change('.cv-search input', '포르투갈');
      check(names().includes('리스본'), '국가 검색');
      change('.cv-search input', aliasCity.aliases[0]);
      check(names().includes(G.cityName(aliasCity)), '별칭 검색');
      for (const name of ['빈', '비엔나']) {
        change('.cv-search input', name);
        check(names().includes('빈'), '도시 현재 이름과 옛 이름 검색');
      }
      const unknown = G.CITY_DATA.find(c => c && !s.known.includes(c.id) && G.R.cityExists(c) && c.name.length >= 4);
      change('.cv-search input', unknown.name);
      check(!names().includes(G.cityName(unknown)) && original.known === JSON.stringify(s.known), '모르는 도시 숨김·원본 유지');
      change('.cv-search input', '이베리아');
    });
    await inspect('cities', '.cv-search');
    await p.fill('.cv-search input', '리스 본');
    await p.keyboard.press('Enter');
    assert.match(await p.innerText('.cv-info'), /리스본/);
    await p.setViewportSize({ width: 640, height: 360 });
    await p.evaluate(() => { G.Game.fit(); tab('contract'); q('.sponsor-list').scrollIntoView(); });
    await inspect('small', '.sponsor-tools');
    assert.deepEqual(errors, []);
    console.log('화면·콘솔 오류와 그림 누락 0건');
  } catch (e) {
    console.error(errors.slice(0, 3));
    throw e;
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
