/* node tests/retainer_shots_smoke.cjs · RETAINER_SHOTS_OUT을 지정하면 실제 대화창을 함께 남긴다. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), {pathToFileURL} = require('node:url');
const {chromium} = require('../tools/procedural_art/node_modules/playwright-core');
const out = process.env.RETAINER_SHOTS_OUT;
if (out) fs.mkdirSync(out, {recursive:true});

(async () => {
  const browser = await chromium.launch({executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:960, height:540}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => {
      localStorage.setItem('pu.lang', 'ko');
      const frame = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : frame(cb);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href, {waitUntil:'domcontentloaded', timeout:120000});
    await page.waitForFunction(() => window.G && G.Game.sceneName === 'title');
    await page.evaluate(async () => {
      await G.Game.ensureGeo();
      G.Tutorial.active = () => false;
      const s = G.State.newGame({name:'마리아 코스타',g:'f',nation:'PT',job:'explorer',age:40,birth:{m:1,d:1},
        st:{str:60,int:60,mar:60,cha:60},sk:{},lg:[],diff:'normal'});
      s.settings.res = .35; s.settings.autosave = false; s.flags.prologue = true;
      G.Game.go('city',{cityId:0,load:true});
    });
    await page.waitForFunction(() => !G.UI.busy() && !G.Scenes.city.isBusy() && !G.Loader.shown());
    await page.evaluate(() => {
      // 그림이 있는 대사는 실제 창에서 읽는다. 선택과 그림 없는 대사는 바로 넘긴다.
      const say = G.UI.say, s = G.Game.state, p = s.player, RT = G.Retainer;
      const shown = [];
      const show = G.FamEv.showPic;
      G.FamEv.showPic = ev => { shown.push(G.FamEv.imageKey(ev.img)); return show(ev); };
      G.UI.say = (t, who) => document.querySelector('.famscene') ? say(t, who) : Promise.resolve();
      G.BALANCE.oldGuard.kinChance = 0;
      G.Family.askSurname = async () => '코스타';
      G.UI.alert = async () => {
        if (document.querySelector('.famscene')) throw Error('알림창이 사건 그림을 가린다');
      };
      G.UI.toast = () => {};
      window.runShot = async (kind, pair, forced) => {
        const [a,b] = pair, oath = ['oath','chief','later'].includes(kind);
        const m = {id:(oath ? b : a) === 'f' ? 'zara' : 'duarte', role:'none', joined:15200101, loyal:90};
        const kd = {name:b === 'f' ? '이네스' : '주앙', sex:b, born:{y:1527,m:1,d:1}, aboard:true,
          st:{str:50,int:70,mar:50,cha:50},sk:{},lg:{},bond:70};
        p.g = oath || kind === 'command' ? a : a === 'f' ? 'm' : 'f';
        p.name = p.g === 'f' ? '마리아 코스타' : '가브리엘 코스타';
        s.player = p; p.kids = [kd]; s.mates = [m]; delete s.retainer;
        s.date = {y:1540,m:6,d:1}; shown.length = 0;
        G.UI.ask = async () => kind === 'later' ? 'later' : kind === 'skip' ? null : kind === 'oath' ? 'yes' : m.id;
        if (kind === 'chief') { RT.swear(m); m.vas.y -= 3; await RT.appoint([m]); }
        else if (oath) await RT.oath(m, a === 'm');
        else if (kind === 'mentor' || kind === 'skip') await RT.pickMentor(kd);
        else if (kind === 'command') {
          s.mates = []; s.date.y += 9; kd.aboard = false;
          await G.Family.succeed(kd, false);
          if (s.player.g !== b) throw Error('새 제독의 성별 불일치');
        } else {
          s.date.y += 9; kd.mentor = {id:m.id, helm:b === 'm'};
          await RT.atSucceed(p,kd,forced);
          if (m.role !== 'first' || m.vas.r !== 'c') throw Error('스승의 부관·가신장 임명 실패');
        }
        if (document.querySelector('.famscene,#ui.scenepic-on,#ui.homeart-on')) throw Error('그림이 남았다');
        return shown.slice();
      };
    });
    for (const pair of ['mm','mf','fm','ff']) {
      for (const kind of ['oath','mentor','aide','mourning','chief','command']) {
        const shot = kind === 'mourning' ? 'aide' : kind === 'chief' ? 'oath' : kind;
        const key = kind === 'command' ? 'family-events/' + (pair[0] === 'f' ? 'female/' : '') +
          (pair[1] === 'f' ? '34_adult_daughter_chart_gift' : '35_adult_son_first_command') : 'family-events/retainer/' + shot + '_' + pair;
        await page.evaluate(([k,p]) => {
          window.shotResult = null;
          window.runShot(k === 'mourning' ? 'aide' : k,p,k === 'mourning').then(r => window.shotResult = r, e => window.shotResult = e.stack);
        }, [kind,pair]);
        const start = Date.now();
        let checked = false;
        while (true) {
          await page.waitForFunction(() => window.shotResult || document.querySelector('.modal-back.catch .dialog-speech'),null,{timeout:10000});
          const result = await page.evaluate(() => window.shotResult);
          if (result) { assert.deepEqual(result,[key]); break; }
          assert.ok(Date.now()-start < 15000,kind+pair);
          await page.waitForTimeout(380);
          if (!checked) {
            await page.waitForFunction(() => !G.Img.busy() && document.querySelector('.famscene.on img')?.naturalWidth);
            const info = await page.evaluate(k => {
              const img = document.querySelector('.famscene.on img');
              const missing = G.Img.list('').filter(x => !G.Img.has(x) && !(G.PORTRAIT_REJECTED_HALVES || {})[x]).map(x => G.Img.file(x));
              const rect = img.getBoundingClientRect(), dialog = document.querySelector('.modal-back.catch .dlg').getBoundingClientRect();
              return {missing, overlaps:rect.bottom > dialog.top, src:img.src === new URL(G.Img.src(k),location.href).href, w:img.naturalWidth,h:img.naturalHeight,
                title:img.alt, hidden:!document.querySelector('#ui.scenepic-on')};
            },key);
            assert.deepEqual(info.missing,[]);
            assert.ok(info.src && !info.hidden && !info.overlaps && info.title, JSON.stringify(info));
            if (kind !== 'command' || pair === 'fm') assert.deepEqual([info.w,info.h],[1881,836]);
            if (out && ['oath','mentor','aide','command'].includes(kind)) await page.screenshot({path:path.join(out,kind+'_'+pair+'.png')});
            checked = true;
          }
          await page.locator('.modal-back.catch').last().click();
        }
        assert.ok(checked,kind+pair);
        console.log('통과',kind,pair,key);
      }
    }
    for (const kind of ['skip','later']) assert.deepEqual(await page.evaluate(k => window.runShot(k,'ff'),kind),[]);
    assert.deepEqual(errors,[]);
    console.log('네 조합의 맹세·스승·은퇴·장례·가신장·지휘권 인계, 보류·거절 통과. 그림 누락과 브라우저 오류 0건');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
