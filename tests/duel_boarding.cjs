/* 해전에서 양쪽 기함을 접현시키고 제독과 부관이 실제로 들어가는 일기토 배경을 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
  try {
    const errors=[];
    for (const [kind,choice] of [['pirate',1],['pirate',2],['navy',1]]) {
      const page = await browser.newPage({viewport:{width:960,height:540}});
      page.setDefaultTimeout(60000);
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
      await page.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({body:'',contentType:'text/css'}));
      await page.addInitScript(()=>{
        const raf=window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame=fn=>fn.name==='loop' && !String(fn).includes('draw()')?0:raf(fn);
      });
      await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{timeout:120000});
      await page.evaluate(async ([kind,choice])=>{
        await G.Game.ensureGeo();
        const s=G.State.newGame({name:'접현',nation:'PT',job:'explorer',age:25,birth:{m:1,d:1},
          st:{str:60,mar:60,int:60,cha:60},sk:{sword:2},lg:[],diff:'normal'});
        s.loc={mode:'sea',lon:-30,lat:30,heading:0};
        s.mates=[{id:'ar_firuze',role:'first'}];
        Object.assign(s.settings,{res:.35,sound:0,music:0});
        s.fleet.ships=[G.R.newShip('galleon')];s.fleet.crew=G.R.crewMax();
        G.Game.go('battle',{npc:{kind,n:1,ships:['galleon']}});
        const st=G.Scenes.battle.runtime();
        Object.assign(st.enFlag,{x:st.myFlag.x+2,y:st.myFlag.y});
        G.UI.say=async()=>{};
        G.UI.ask=async()=>choice;
        const cover=G.Img.drawCover;
        G.Img.drawCover=function(ctx,im,...args) {
          if(ctx.canvas.closest('.rd-stage')) window.duelScene=im.src;
          return cover.call(this,ctx,im,...args);
        };
        const board=Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('백병전'));
        if(!board)throw Error('백병전 명령 없음');
        board.click();
      },[kind,choice]);
      await page.waitForFunction(()=>window.duelScene && !G.Img.busy(),null,{polling:100});
      const info=await page.evaluate(()=>{
        const bridge=document.querySelector('.rduel').classList.contains('on-bridge');
        const key='duel/backgrounds/'+(bridge?'bridge':'deck');
        return [bridge,!!G.Games._duelDebug.me.m,window.duelScene.includes(key+'.png')];
      });
      assert.deepEqual(info,[kind==='pirate',choice===2,true]);console.log(kind,choice,info);
      await page.close();
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
