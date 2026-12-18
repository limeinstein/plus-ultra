/* 조선소 목록 → 배 도움말 → 외관 → 기함 선실에서 같은 선종을 쓰는지 확인한다.
   SHIP_PICTURES_OUT을 지정하면 각 배의 입체 외관과 실제 창도 남긴다. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), {pathToFileURL} = require('node:url');
const {chromium} = require('../tools/procedural_art/node_modules/playwright-core');
const out = process.env.SHIP_PICTURES_OUT;
if (out) fs.mkdirSync(path.join(out, 'models'), {recursive: true});

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args: process.env.SHIP3D_GPU === '1' ? ['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'] :
      ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 900}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href, {waitUntil: 'domcontentloaded', timeout: 120000});
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title');
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      G.Tutorial.active = () => false;
      const s = G.State.newGame({name:'조선소', nation:'PT', job:'explorer', age:25, birth:{m:1,d:1},
        st:{str:60,int:60,mar:60,cha:60}, sk:{}, lg:[], diff:'normal'});
      s.settings.res = .35; s.settings.autosave = false;
      G.Game.state = s;
      s.flags.prologue = true;
      G.Game.go('city', {cityId:0, load:true});
    });
    await page.waitForFunction(() => !G.UI.busy() && !G.Scenes.city.isBusy() && !G.Loader.shown());
    const ships = await page.evaluate(() => {
      const s = G.Game.state;
      s.player.gold = 450000;
      s.tech = {};
      const yard = G.Scenes.city.B.shipyard;
      return G.SHIP_TYPES.map(t => {
        const key = 'ships/' + t.id, sp = G.CabinView.SPOT[t.id];
        if (G.Img.pick(G.Img.chain.ship(t.id)) !== key || G.Img.file(key) !== key + '.webp' ||
            !sp || !G.Ship3D.supports(t.id)) throw Error(t.id + ' 그림·선실·입체 모형 누락');
        const project = G.BALANCE.yard.special[t.id];
        s.date.y = project ? project.start : t.from >= 1600 ? t.from : 1599;
        if (project) {
          s.yardResearch ||= { done: {} };
          s.yardResearch.done[project.ports[0]] = [t.id];
        }
        const port = G.CITY_DATA.find(c => c && c.port && yard.types(c).includes(t.id));
        if (!port) throw Error(t.id + ' 판매 항구 없음');
        if (project || t.from >= 1600) s.tech[port.id] = G.Ships.techSteps(port).at(-1);
        return {id:t.id, name:t.name, year:s.date.y, city:port.id, place:port.name,
          rig:G.FX.shipRig.profiles[t.id].map(m => [m[2],m[3]])};
      });
    });
    async function ready() {
      await page.waitForFunction(() => !G.Img.busy() && !document.querySelector('.pic .img-wait'));
      assert.deepEqual(await page.evaluate(() => G.Img.list('').filter(k =>
        !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k))), []);
    }
    async function capture(name) {
      if (!out) return;
      await ready();
      const panel = name.startsWith('catalog-') ? page.locator('#detail') : page.locator('.modal-back .win').last();
      await panel.screenshot({path:path.join(out, name + '.png')});
    }
    for (const {id, year, city, name} of ships) {
      const key = 'ships/' + id, selector = '.shipcard[data-id="' + id + '"]';
      await page.evaluate(({year,city}) => {
        G.Game.state.date.y = year;
        G.Game.refreshHud();
        G.Scenes.city.B.shipyard.buy(G.CITY_DATA[city]);
        window.storeBefore = G.State.serialize();
      }, {year,city});
      await ready();
      const card = page.locator(selector);
      assert.equal(await card.locator('.pic canvas').getAttribute('data-img'), key);
      const label = await page.evaluate(id => G.Art.shipRigLabel(id),id);
      assert((await card.textContent()).includes(label),name);
      assert.deepEqual(await page.evaluate(k => {
        const im = G.Img.get(k); return [im.naturalWidth, im.naturalHeight];
      }, key), [880,480], id);
      await card.evaluate(el => el.scrollIntoView({block:'center'}));
      if (id === 'eastindiaman' || id === 'galleon') await capture(id + '-list');
      await card.click();
      await page.waitForSelector('.shiphelp .pic canvas');
      await ready();
      assert.equal(await page.locator('.shiphelp .pic canvas').getAttribute('data-img'), key);
      assert((await page.locator('.shiphelp').textContent()).includes(label),name);
      if (['shipline','schooner','clipper','firstrate'].includes(id)) await capture(id + '-detail');
      await page.evaluate(() => { window.lookBefore = G.State.serialize(); });
      await page.locator('.ship-preview').click();
      assert.equal(await page.locator('.cx-select').inputValue(), id);
      assert.equal(await page.locator('.cx-flat').count(), 0, id);
      await ready();
      if (out) {
        const url = await page.locator('.cx-ship').evaluate(cv => {
          const c = G.Art.canvas(810,504); c.getContext('2d').drawImage(cv,0,0,c.width,c.height);
          return c.toDataURL('image/webp',.92);
        });
        fs.writeFileSync(path.join(out,'models',id+'.webp'),Buffer.from(url.split(',')[1],'base64'));
        if (['shipline','schooner','clipper','firstrate'].includes(id)) await capture(id + '-model');
      }
      await page.locator('.cx-return').click();
      assert.equal(await page.evaluate(() => window.lookBefore === G.State.serialize()),true,id+' 외관 열람 중 일지 변경');
      assert.equal(await page.locator('.shiphelp .pic canvas').getAttribute('data-img'),key);
      await page.locator('.shiphelp').evaluate(el => el.closest('.win').querySelector('.title .x').click());
      await card.waitFor();
      await card.evaluate(el => el.closest('.win').querySelector('.title .x').click());
      assert.equal(await page.evaluate(() => window.storeBefore === G.State.serialize()),true,id+' 구입 전 일지 변경');
      await page.evaluate(id => {
        G.Game.state.fleet.ships = [G.R.newShip(id,'시험선')];
        G.CabinView.open({});
      }, id);
      await page.waitForSelector('.cb-stage.art-ready');
      assert.equal(await page.evaluate(id => {
        const img = document.querySelector('.cb-ship-art'), sp = G.CabinView.SPOT[id].hull;
        const rect = img.getBoundingClientRect();
        const pins = [...document.querySelectorAll('.cb-stage .cb-pin')];
        return img.src === new URL(G.Img.src('ships/'+id),document.baseURI).href &&
          pins.length === G.Cabins.rooms().length - 1 && pins.every(pin => {
            const r = pin.getBoundingClientRect();
            const x = (r.left+r.width/2-rect.left)*880/rect.width, y = (r.top+r.height/2-rect.top)*480/rect.height;
            return x >= sp[0] && x <= sp[2] && y >= sp[1] && y <= sp[3];
          });
      },id),true,id+' 선실 표시');
      if (['jounseon','korakora','shipline','schooner','clipper','firstrate'].includes(id)) await capture(id + '-cabin');
      await page.locator('.cb-stage').evaluate(el => el.closest('.win').querySelector('.title .x').click());
    }
    await ready();
    // 기본 천으로 돌리면 단면도, 돛을 바꾸면 해당 선종의 실제 모형으로 보인다.
    await page.evaluate(async () => {
      for (const id of ['galleon','sloop','schooner','clipper','firstrate']) {
        const key = 'ships/' + id;
        await G.Img.load(key);
        const card = opt => G.Art.shipCard(id,300,165,null,opt);
        if (card({sailDesign:'plain'}).dataset.img !== key) throw Error(id+' 기본 돛 복원');
        const draw = G.Ship3D.draw, called = [];
        try {
          G.Ship3D.draw = function (...args) {
            called.push(args[5].type);
            return draw.apply(this,args);
          };
          for (const opt of [{sailColor:'#494949'},{sailShape:'gaff'},{sailDesign:'stripes'}]) {
            if (card(opt).dataset.img || called.pop() !== id) throw Error(id+' 개조 돛 누락');
          }
          // 그림을 못 받은 기본형도 연도에 상관없이 자기 모형으로 돌아간다.
          const pick = G.Img.pick;
          try {
            G.Img.pick = chain => chain[0] === key ? null : pick(chain);
            if (card({}).dataset.img || called.pop() !== id) throw Error(id+' 그림 대체 실패');
          } finally { G.Img.pick = pick; }
        } finally { G.Ship3D.draw = draw; }
      }
      G.Game.state.fleet.ships = [];
      G.Game.state.moored = {};
      G.CabinView.exterior('ketch');
      if (!document.querySelector('.cx-owned').disabled || document.querySelector('.cx-select').value !== 'ketch')
        throw Error('소유한 배가 없을 때의 미리보기');
      document.querySelector('.cx-return').click();
    });
    const catalog = pathToFileURL(path.resolve(__dirname, '../catalog.html')).href + '?view=assets#ships';
    await page.goto(catalog, {waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForSelector('.card .file');
    assert.equal(await page.locator('.card').count(),ships.length);
    for (const {id,name} of ships) {
      const link = page.locator('.card').filter({hasText:'ships/' + id + '.webp'});
      assert.equal(await link.locator('.name').textContent(),name);
      await link.evaluate(el => el.click());
      await page.waitForSelector('#dHero canvas');
      assert.equal(await page.locator('#dTitle').textContent(),name);
      if (['ketch','schooner','clipper','firstrate'].includes(id)) await capture('catalog-' + id);
      await page.locator('#detail').evaluate(d => d.close());
    }
    await ready();
    assert.deepEqual(errors,[]);
    if (out) fs.writeFileSync(path.join(out,'ships.json'),JSON.stringify(ships,null,2));
    console.log('통과 · ' + ships.length + '종 구입 목록·도움말·배 외관·선실 위치·도감 · 미리보기 일지 불변 · 오류 0');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
