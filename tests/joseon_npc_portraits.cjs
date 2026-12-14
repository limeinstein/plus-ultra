// 조선 다섯 도시에서 건물 주민과 거리의 초상·보행 시트·도감 기록이 같은 인물을 가리키는지 확인한다.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.LOGH_PLAYWRIGHT || '../tools/procedural_art/node_modules/playwright-core');
const file = name => pathToFileURL(path.resolve(__dirname, '..', name)).href;
const win = process.platform === 'win32';

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || (win ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
    args: ['--no-sandbox','--allow-file-access-from-files','--enable-unsafe-swiftshader',
      ...(win ? ['--use-gl=angle','--use-angle=swiftshader'] : ['--use-gl=swiftshader'])]
  });
  const errors = [];
  let debug;
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.setDefaultNavigationTimeout(150000);
    page.setDefaultTimeout(60000);
    debug = () => page.evaluate(()=>[G.Game?.sceneName,G.Town?.active(),G.Town?.hidden(),G.Scenes.city?.current()?.kind,G.Scenes.city?.isBusy(),G.UI?.busy(),document.body.innerText.slice(-500),[...document.querySelectorAll('.dlg-actor img,.dlg-actor canvas,.dlg img,.dlg canvas')].map(el=>(el.src||el.dataset.img||'').slice(0,130))]);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => localStorage.setItem('pu.lang','ko'));
    await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.fulfill({ contentType:'text/css', body:'' }));
    async function ready(name) {
      await page.waitForFunction(() => !G.Img.busy());
      const missing = await page.evaluate(() => G.Img.list('').filter(k => !G.Img.has(k) && !(G.PORTRAIT_REJECTED_HALVES || {})[k]).map(k => G.Img.file(k)));
      assert.deepEqual(missing, []);
      if (process.env.OUT && name) {
        fs.mkdirSync(process.env.OUT, {recursive:true});
        await page.screenshot({path:path.join(process.env.OUT, name + '.png')});
      }
    }
    await page.goto(file('index.html'));
    await page.waitForFunction(() => window.G?.Game?.sceneName === 'title');
    const checks = await page.evaluate(async () => {
      await G.Game.ensureGeo();
      const s = G.State.newGame({ name:'이도윤', nation:'PT', job:'explorer', age:24, birth:{m:1,d:1},
        st:{str:60,int:60,mar:60,cha:60}, sk:{}, lg:G.LANGS.map(() => 3), diff:'normal' });
      s.flags.prologue = true; s.settings.res = .35; s.settings.music = s.settings.sound = 0;
      const I = G.Img, SF = G.StreetFolk, C = G.Scenes.city, A = G.Art;
      const specs = {tavernkeeper:'tavern',innkeeper:'inn',trader:'trade',vendor:'market',harbormaster:'harbor',gatekeeper:'gate',
        elder:null,girl:null,boy:null,noblewoman:null,noble:null};
      const streetArt = { elder:'elder_gat_m',girl:'girl_blue_f',boy:'boy_teal_m',noblewoman:'noble_flower_f',noble:'noble_crane_m' };
      const names = new Set(), walks = new Set();
      const assert = (ok, note) => { if (!ok) throw Error(note); };
      let pairs = 0;
      for (const id of [190,226,227,228,229]) {
        const c = G.CITY_DATA[id]; s.loc.city = id;
        const pool = SF.types(c), preload = G.Town.streetKeys(c);
        for (const [role,kind] of Object.entries(specs)) {
          const type = ({trader:'merchant',gatekeeper:'soldier'})[role] || role, label = c.name + ' ' + type;
          const art = I.JOSEON_NPCS[id][role];
          if (kind) assert(!!art === C.buildings(c).some(b => b.kind === kind), label + ' 건물');
          else assert(art === streetArt[type], label + ' 거리 전용 그림');
          assert(!!art === pool.includes(type), label + ' 배치');
          if (!art) continue;
          const face = 'portraits/npc/joseon/' + art, half = face + '_half', walk = 'street-folk/joseon/' + art;
          const f = SF.make(type,c,4000,700,768,label), sex = ['vendor','harbormaster','gatekeeper','elder','boy','noble'].includes(role) ? 'm' : 'f';
          const city = !kind ? f.face : kind === 'tavern' ? C.npc(role,role) : C.B[kind].resident(c);
          if (kind) assert(city.rigId === 'npc:' + id + ':' + (kind === 'tavern' ? 'krinn' : role), label + ' 저장 ID');
          else if (role === 'elder') assert(!f.spec.stoop && !f.spec.specs && !f.spec.prop, label + ' 곧은 자세');
          const size = G.FX.streetFolk.joseonScale[art] || 1;
          if (role === 'boy' || role === 'girl') {
            assert(f.spec.child && f.spec.childScale === size && size < 1, label + ' 어린이 키');
            assert(SF.hit([f],f.x,f.y-0.97*size*G.FX.streetFolk.imgH*f.sc,0) === f, label + ' 머리 누르기');
          }
          for (const who of [city, f.face]) {
            assert(I.pick(A.portraitKeys(who.portrait)) === face && I.pick(who.half) === half, label + ' 초상');
            assert(who.portrait.g === sex, label + ' 성별 ' + who.portrait.g);
          }
          assert(f.spec.sex === sex && G.PORTRAIT_FACES[face] && G.PORTRAIT_LAYOUT[face].source === half, label + ' 얼굴 자리');
          assert(preload.includes(walk) && f.frames?.length === 8 && f.frames.every((fr,i) => fr.k === walk && fr.c === i), label + ' 보행');
          pairs++;
          if (names.has(art)) continue;
          names.add(art);
          await I.preload([[face],[half],[walk]], 12000);
          const cv = A.portraitCanvas(city.portrait,128);
          assert(cv.dataset.portraitFrame === face && cv.dataset.img === half, label + ' 얼굴 표시 ' + JSON.stringify(cv.dataset));
          const img = I.get(walk);
          assert(img?.naturalWidth === 1520 && img.naturalHeight === 888, label + ' 크기');
          const ctx = document.createElement('canvas').getContext('2d', {willReadFrequently:true});
          ctx.canvas.width = 380; ctx.canvas.height = 444;
          const samples = new Set();
          for(let i = 0; i < 8; i++) {
            ctx.clearRect(0,0,380,444);
            ctx.drawImage(img,i%4*380,Math.floor(i/4)*444,380,444,0,0,380,444);
            const data = ctx.getImageData(0,0,380,444).data;
            let bottom = 0, top = 444, pixels = 0, hash = 0;
            for (let j = 3; j < data.length; j += 4) {
              if (data[j] < 32) continue;
              const x = (j>>2)%380, y = Math.floor((j>>2)/380);
              assert(x>0 && x<379, label + ' 좌우 잘림 ' + i);
              top = Math.min(top,y); bottom = Math.max(bottom,y); pixels++; hash = (Math.imul(hash,31) + j)|0;
            }
            assert(top > 0 && Math.abs(bottom-top+1-437*size)<22 && bottom >= 439 && bottom <= 442 && pixels < 380*444*.8, label + ' 상하 여백 ' + [top,bottom]);
            samples.add(hash);
          }
          assert(samples.size === 8, label + ' 보행 중복');
          for (const dir of [1,-1]) {
            Object.assign(f,{x:190,y:400,dir,state:'walk',v:50,target:190+dir*150});
            const ph = f.ph;
            SF.update([f],.25,0);
            assert(f.ph !== ph && (f.x-190)*dir > 0, label + ' 이동');
            ctx.clearRect(0,0,380,444); SF.draw(ctx,f,0,false);
            assert(ctx.getImageData(0,250,380,80).data.some((v,k)=>k%4===3 && v>240), label + ' 양방향 그리기');
          }
          walks.add(walk);
        }
      }
      assert(['tavernkeeper','vendor','noblewoman'].every(type=>!SF.types(G.CITY_DATA[0]).includes(type)), '조선 밖 배치');
      return [pairs,names.size,walks.size];
    });
    assert.deepEqual(checks,[52,21,21]);
    console.log('조선 5도시 52개 배역 연결, 얼굴·무릎상 21쌍, 168동작과 좌우 이동 확인');
    await page.evaluate(() => {
      const C = G.Scenes.city;
      G.WangMoon.pending = () => false;
      G.SeaMonsters.tell = async () => {};
      C.findInside = async () => {};
      C.B.tavern.encounter = async () => {};
      G.Town.focusOn = async () => {};
      G.Game.go('city',{cityId:190,load:true});
    });
    const street = () => page.waitForFunction(() => G.Town.active() && !G.Town.hidden() && !G.Scenes.city.current() &&
      !G.Scenes.city.isBusy() && !G.UI.busy() && document.querySelector('.town-menu'));
    await street();
    const stage = types => page.evaluate(types => {
      // 같은 깊이에서 키와 보행 방향을 비교할 수 있게 시험 중에만 위치를 정한다.
      const T = G.Town, sf = G.StreetFolk, c = T.city(), people = T.folks(), x = T._hero().x;
      const sample = types.map((type,i) => {
        const f = sf.make(type,c,5000,x,768,type);
        const dir = i%2 ? -1 : 1, at = x + [130,325,475,665][i];
        G.StreetCulture.attach(f,c,i);
        return Object.assign(f,{x:at,y:785,sc:1.10,dir,v:35,target:at+dir*150,state:'walk'});
      });
      people.splice(0,people.length,...sample);
      sf.warm(sample);
    },types);
    await stage(['elder','soldier','harbormaster','vendor']);
    await page.waitForTimeout(1100);
    await ready('한양-거리');
    async function shown(art, name) {
      await page.waitForFunction(art => [...document.querySelectorAll('.dlg-actor img,.dlg-actor canvas,.dlg img,.dlg canvas')].some(el =>
        (el.src || el.dataset.img || '').includes('/joseon/' + art + '_half') && (el.naturalWidth || el.width)),art,{timeout:10000});
      await page.waitForTimeout(550);
      await ready(name);
      console.log(name,art);
      for(let i=0; i<14 && await page.locator('.dlg').count(); i++) {
        await page.evaluate(() => document.querySelector('.dlg')?.click());
        await page.waitForTimeout(180);
      }
    }
    for (const [type,art] of [['elder','elder_gat_m'],['vendor','merchant_gat_m']]) {
      await street();
      await page.evaluate(type => { G.StreetFolk.talk(G.Town.folks().find(f=>f.type===type),G.Town.city()); },type);
      await shown(art,'거리-'+type);
    }
    await street();
    const extra = [['noblewoman','noble_flower_f'],['girl','girl_blue_f'],['noble','noble_crane_m'],['boy','boy_teal_m']];
    await stage(extra.map(([type])=>type));
    await page.waitForTimeout(900);
    await ready('한양-양반과아이들');
    for (const [type,art] of extra) {
      await street();
      await page.evaluate(type => { G.StreetFolk.talk(G.Town.folks().find(f=>f.type===type),G.Town.city()); },type);
      await shown(art,'거리-'+type);
    }
    for (const [kind,art] of [['gate','gate_red_m'],['harbor','harbor_plume_m'],['inn','inn_peach_f'],['trade','merchant_blue_f'],['market','merchant_gat_m'],['tavern','tavern_blue_f']]) {
      await street();
      await page.evaluate(kind => { const C=G.Scenes.city; C.visit(kind,C.buildings(C.city()).find(b=>b.kind===kind).arg); },kind);
      if (kind === 'harbor') {
        await page.waitForFunction(() => !G.Scenes.city.isBusy() && !G.UI.busy() && document.querySelector('.building-person'));
        await page.locator('.building-person').click();
      }
      await shown(art,'한양-'+kind);
      await page.waitForFunction(() => !G.Scenes.city.isBusy() && !G.UI.busy() && document.querySelector('.building-menu'));
      await page.locator('.building-menu .exit').click();
    }
    await street();
    await page.evaluate(() => G.CodexMemo.flush());
    for(const count of [11,21]) {
      await page.goto(file('catalog.html') + '?view=player' + (count===21 ? '&all=1' : '') + '#people');
      await page.locator('#q').fill('portraits/npc/joseon/');
      await page.waitForFunction(n=>document.querySelectorAll('#grid .card').length===n,count,{timeout:12000});
      assert.equal(new Set(await page.locator('#grid .card .name').allTextContents()).size,count);
      await page.waitForTimeout(800);
      await ready('인물도감-'+count);
      console.log('도감', count);
    }
    assert.deepEqual(errors,[]);
    console.log('누락·페이지 오류·콘솔 오류 0');
  } catch (e) {
    console.error(errors, await debug().catch(()=>null));
    throw e;
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
