/* 12월 18·19일 변경분. 파일판에서 반복 작업량과 같은 장면의 화소·목록 순서를 함께 잰다.
   시간은 PC 부하에 따라 달라지므로 합격 기준으로 쓰지 않는다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: ['--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files', '--disable-accelerated-2d-canvas']
  });
  try {
    const errors = [], page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.setDefaultTimeout(180000);
    page.on('pageerror', e => errors.push(e.stack));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ body: '', contentType: 'text/css' }));
    await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title', null, { polling: 100 });
    const report = await page.evaluate(async () => {
      G.State.save = () => {};
      G.Tutorial.active = () => false;
      const s = G.Game.state = G.State.newGame({ name:'검사', nation:'PT', job:'explorer', age:24, birth:{m:1,d:1},
        st:{str:60,int:60,mar:60,cha:60}, sk:{}, lg:G.LANGS.map(() => 1), diff:'normal' });
      Object.assign(s.settings, { res:.35, autosave:false, music:0, sound:0 });
      s.flags.prologue = true;
      G.Loader?.hide();
      document.querySelector('#boot-loader')?.remove();
      await G.Game.ensureGeo();
      await G.TerrainArt.ready;
      if (!G.Terrain.ready || !G.TERRAIN_ART.sprites['slope-0-0']) throw Error('지형 준비 실패');
      const out = {}, now = () => performance.now();
      function median(fn, n) {
        const samples = [];
        for (let i = 0; i < n; i++) {
          const t = now(); fn(i); samples.push(now() - t);
        }
        return +samples.sort((a,b) => a-b)[n >> 1].toFixed(2);
      }
      function canvas(w,h) {
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        return cv.getContext('2d', { willReadFrequently:true });
      }
      function digest(data) {
        let h = 2166136261;
        for (let i = 0; i < data.length; i++) h = Math.imul(h ^ data[i], 16777619);
        return h >>> 0;
      }
      const pixels = c => digest(c.getImageData(0,0,c.canvas.width,c.canvas.height).data);
      const art = G.TerrainArt, v = G.Viewport, ctx = canvas(v.width,v.height);
      const cam = { lon:10, lat:24, zoom:450 }, sites = new Set(), ridge = art.ridgeSite;
      art.ridgeSite = (r,d) => { sites.add(r || d); return ridge(r,d); };
      const point = (x,y) => [v.cx + G.Geo.wrapLon(x-cam.lon)*cam.zoom, v.cy - (y+G.Terrain.lift(x,y)-cam.lat)*cam.zoom];
      out.firstLandMs = median(() => {
        art.invalidate(); sites.clear(); art.draw(ctx,cam,point);
      }, 5);
      out.landSites = sites.size;
      art.ridgeSite = ridge;
      if (out.landSites >= G.LANDSCAPE_FORMATIONS.length) throw Error('먼 산까지 일괄 배치');
      const id = 'main_admiral', im = await G.Img.load('duel/fighters/' + id);
      const L = G.DUEL_ART.layout(im), f = { spriteId:id, maxHp:100, hp:22, scars:[{ move:'thrust', y:-.56 }] };
      const k = G.DuelMotion.scale(f) / L.f, arena = canvas(620,460);
      function draw(col, wet, ink, fighter = f) {
        arena.clearRect(0,0,620,460);
        arena.save(); arena.translate(300,340);
        const wounds = G.DuelStage.surface(arena,fighter,im,col*L.cw,0,L,k,wet,ink,'cloth');
        arena.drawImage(im,col*L.cw,0,L.cw,L.ch,-L.px*k,-L.py*k,L.cw*k,L.ch*k);
        if (wounds) wounds();
        arena.restore();
      }
      out.duelPixels = [100,75,50,25,25,25,25,100].map((hp,i) => {
        f.hp = hp;
        if (i === 4) f.scars[0] = { move:'bash', y:-.61 };
        const args = [i === 6 ? 1 : 0,i === 2 ? 'plank' : i !== 1,i !== 5];
        draw(...args);
        const hash = pixels(arena);
        draw(...args,{...f});
        if (pixels(arena) !== hash) throw Error('새로 그린 상처와 다름 ' + i);
        return hash;
      });
      f.hp = 22;
      out.duel30Ms = median(() => { for (let i=0;i<30;i++) draw(0,true,true); arena.getImageData(0,0,1,1); },9);
      const city = G.CITY_DATA[0];
      await Promise.all(G.Town.streetKeys(city).map(key => G.Img.load(key)));
      const st = await G.Town.open(city,G.Scenes.city.buildings(city));
      if (!st.bgCv || !st.props || Object.values(st.props).some(im => !im)) throw Error('거리 그림 준비 실패');
      const street = canvas(1600,900), light = G.TownLight;
      const gradient = street.createRadialGradient;
      let gradients = 0;
      street.createRadialGradient = function (...a) { gradients++; return gradient.apply(this,a); };
      function walk(i) {
        st.light = light.sample({cityHour:22});
        street.fillStyle = '#48526a'; street.fillRect(0,0,1600,900);
        light.street(street,st,i*13,1600); light.front(street,st,i*13,1600);
        street.getImageData(0,0,1,1);
      }
      out.lightMs = median(walk,15); out.gradients = gradients; out.streetPixels = pixels(street);
      walk(14);
      if (!gradients || gradients !== out.gradients || pixels(street) !== out.streetPixels) throw Error('같은 거리 조명 재사용 실패');
      G.Town.close();
      const list = G.Disc.forVoyage();
      list.forEach((d,i) => { s.disc[d.id] = { me:true, found:i+1, reported:i%2===0 }; });
      s.known = G.CITY_DATA.filter(c => c && G.R.cityExists(c)).map(c => c.id);
      const q = sel => document.querySelector(sel);
      G.Info.open('disc');
      const input = q('.disc-filters input'), results = q('.disc-results');
      const filter = text => {
        input.value = text; input.dispatchEvent(new Event('input')); return results.offsetHeight;
      };
      out.cards = results.querySelectorAll('[data-d]').length;
      if (out.cards !== list.length) throw Error('발견 수 불일치');
      const first = results.querySelector('[data-d]');
      out.searchMs = median(() => { filter('아'); filter('아시'); filter('아시아'); filter(''); },5);
      if (results.querySelector('[data-d]') !== first || results.querySelectorAll('[data-d]').length !== list.length)
        throw Error('발견물 카드 재사용 실패');
      out.discOrder = digest(Array.from(results.querySelectorAll('[data-d]'), b => b.dataset.d).join().split('').map(c => c.charCodeAt(0)));
      q('.notebook-win .tab[data-k="map"]').click();
      const field = q('.cv-search input'), hits = q('.cv-results');
      field.click();
      out.cities = hits.children.length;
      const observer = new MutationObserver(() => {});
      observer.observe(hits, {attributes:true,attributeFilter:['aria-selected'],subtree:true});
      out.arrows30Ms = median(() => {
        for (let j=0;j<30;j++) field.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',cancelable:true}));
      },5);
      out.selectionWrites = observer.takeRecords().length;
      observer.disconnect();
      const active = hits.querySelector('[aria-selected="true"]');
      if (hits.querySelectorAll('.on').length !== 1 || active !== hits.children[150 % out.cities] ||
          active.id !== field.getAttribute('aria-activedescendant')) throw Error('도시 선택 불일치');

      // 첫 호출에서 준비하는 지형 조각 수가 달라질 수 있으므로 끝까지 걸리는 시간도 따로 잰다.
      out.landReadyMs = median(() => {
        art.invalidate();
        let frames = 0;
        do {
          art.draw(ctx,cam,point);
          if (++frames > 500) throw Error('내륙 지형 준비 실패');
        } while (art.stats().pendingChunks);
      },7);
      out.landParts = art.stats().trees;
      const d = G.DISC.huangshan;
      const peak = z => G.NatureSetting.prepare(d,G.DiscoveryIcon.layout(d,1.15,z),z);
      const far = peak(110), near = peak(700);
      if (!far.core || !far.bed || far.core !== near.core || far.bed !== near.bed || far.front === near.front)
        throw Error('황산 확대 시 원화·흙 무늬 재사용 또는 수풀 갱신 실패');
      return out;
    });
    await page.waitForFunction(() => !G.Img.busy(), null, { polling:100 });
    const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]));
    assert.deepEqual(errors, []);
    assert.deepEqual(missing, []);
    assert.equal(report.selectionWrites, 300);
    assert.equal(report.duelPixels[0], report.duelPixels.at(-1));
    assert.equal(new Set(report.duelPixels).size, 7);
    console.log(JSON.stringify(report));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
