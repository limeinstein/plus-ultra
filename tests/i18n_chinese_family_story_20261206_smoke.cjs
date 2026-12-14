/* 아버지의 흔적과 바닷길 노래의 대사 변수·선택 경로를 두 표기로 확인한다. */
'use strict';
const assert = require('node:assert/strict'), path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

(async () => {
 const lang = process.env.LOGH_FAMILY_STORY_LANG || 'zh-Hans';
 const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined),
  args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']
 });
 try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
  await page.addInitScript(lang => {
   localStorage.setItem('pu.lang', lang);
   const raf = requestAnimationFrame.bind(window);
   window.requestAnimationFrame = cb => cb.name === 'loop' ? 0 : raf(cb);
  }, lang);
  await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{ waitUntil:'domcontentloaded',timeout:120000 });
  try {
   await page.waitForFunction(lang => G.Game.sceneName === 'title' && G.I18N.lang === lang,lang,{timeout:120000});
  } catch (error) {
   const state = await page.evaluate(() => ({ scene: window.G?.Game?.sceneName, lang: window.G?.I18N?.lang }));
   throw new Error(lang+' 제목 화면 대기 실패 '+JSON.stringify({state,errors}),{cause:error});
  }
  const story = await page.evaluate(async () => {
   const UI=G.UI, ST=G.Story, D=G.STORY, SONG=G.SONG, SS=G.SongStory;
   const heard=[], choice=[];
   const s=ST.start();
   G.Scenes.title.exit(); await G.Loader.hide();
   G.Game.sceneName='city';
   const useCity = (state, id) => {
    const c=G.CITY_DATA[id];
    state.loc={mode:'city',city:c.id,lon:c.lon,lat:c.lat};
   };
   useCity(s,0);
   const say0=UI.say, ask0=UI.ask;
   UI.say=async text => heard.push(...String(text).split('\f').map(G.I18N.tx));
   let side=0;
   UI.ask=async (text, options) => {
    choice.push(G.I18N.tx(text),...options.map(o=>G.I18N.tx(o.label)));
    return options[side].value;
   };
   const sign = ['N', D.scenes.ft_granada.scene[0][1]];
   await ST.play([sign]);
   const first=heard.at(-1);
   const spouse=G.MAIDS.find(maid=>!maid.royal);
   s.player.wife=spouse.id;
   await ST.play([D.homeLife.family[1].lines[0]]);
   for (const generation of [2,3]) {
    s.player.generation=generation;
    s.story.line=[{gen:generation,dadGiven:'Mateus',mom:spouse.id,forced:generation===3}];
    await ST.play([D.ending.heirMeet[2],D.ending.heirMeet[6],D.homeLife.heir.introEnd[2],['N',ST.photoName()]]);
   }
   const lineage=heard.slice(2);
   const ss=SS.start(); ss.song.prologue=1;
   useCity(ss,0);
   await SS.play([SONG.beats[10].lines[0], SONG.beats[15].lines[28]]);
   const songScenes=heard.slice(10);
   for (const event of Object.values(SONG.concertEvents)) {
    const prompt=event.before.find(row=>row.ask);
    for (side=0; side<prompt.opts.length; side++) await SS.play([prompt]);
   }
   await G.GoldSea.play([G.GOLD.beats[0].lines[0], G.GOLD.beats[56].lines[0]]);
   const gold=heard.slice(-2);
   await G.JHook.play([G.JHOOK.beats[7].lines[0]]);
   const hook=heard.at(-1);
   const ending=G.StoryText.format(G.ARSLAN.ending,{year:1545});
   UI.say=say0; UI.ask=ask0;
   SS.play([SONG.beats[10].lines[0]]).catch(console.error);
   const cards = G.STORY_MODES.flatMap(mode => ['hero','title','sub','year','party','tag','synopsis'].map(key => mode[key]).filter(Boolean).map(G.I18N.tx));
   return { heard,choice,first,lineage,songScenes,gold,hook,ending,cards };
  });
  assert.match(story.first, /柱子底下/);
  assert.match(story.lineage.join(' '), /曾祖父/);
  assert.match(story.lineage.join(' '), /祖父的照片/);
  assert.match(story.songScenes.join(' '), /里斯本.*金[凤鳳][号號]/);
  assert.match(story.gold[0], /^里斯本.*第一[笔筆]交易/);
  assert.match(story.gold[1], /交易王/);
  assert.match(story.hook, /里斯本.*商船/);
  assert.match(story.ending, lang === 'zh-Hant' ? /^1545年，“月暈”號載著十九名/ : /^1545年，“月晕”号载着十九名/);
  const leftovers = [...story.heard, ...story.choice, story.ending, ...story.cards].filter(text => /[가-힣]|\{[a-z]+[^}]*\}/i.test(text));
  assert.deepEqual(leftovers, []);
  const dialog=page.locator('.dialog-speech').last();
  await dialog.waitFor({timeout:25000});
  assert.match(await dialog.innerText(), /里斯本/);
  assert.doesNotMatch(await dialog.innerText(), /[가-힣]/);
  for (let i=0; i<5 && await dialog.isVisible(); i++) {
   await page.waitForTimeout(300);
   await page.keyboard.press('Enter');
  }
  await dialog.waitFor({state:'hidden',timeout:25000});
  assert.deepEqual(errors, []);
  console.log(lang+' · 아버지의 흔적과 대를 이은 편지 · 바닷길 노래 공연 6개 선택 · 아드리안·후크·아르슬란 대사 · 콘솔 오류 0');
 } finally {
  await browser.close();
 }
})().catch(error => { console.error(error); process.exitCode=1; });
