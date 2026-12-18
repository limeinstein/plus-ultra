/* 일기토 음원 실제 재생과 장면 종료. 시스템 볼륨은 그대로 두고 시험 브라우저만 음소거한다. */
'use strict';
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--use-gl=swiftshader','--no-sandbox','--enable-unsafe-swiftshader','--allow-file-access-from-files','--autoplay-policy=no-user-gesture-required','--mute-audio']});
  try {
    const p=await browser.newPage({viewport:{width:960,height:540}});
    const errors=[];
    p.setDefaultTimeout(90000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await p.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.fulfill({body:'',contentType:'text/css'}));
    await p.addInitScript(()=>{
      window.heard=[]; window.calls=[];
      // 뒤쪽 표지 화면은 그리지 않고 일기토의 화면과 음향만 실시간으로 돌린다.
      window.resumeFrames=window.requestAnimationFrame;
      window.requestAnimationFrame=()=>0;
      const NativeContext=window.AudioContext;
      window.AudioContext=class extends NativeContext {
        constructor(...args){super(...args);window.duelAudioContext=this}
      };
      const orig=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){
        if(this.src.includes('/sounds/duel/')){
          calls.push(this);
          this.addEventListener('playing',()=>heard.push([this.src.split('/').pop(),this.volume]),{once:true});
        }
        return orig.apply(this,arguments);
      };
    });
    await p.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await p.evaluate(async()=>{
      window.requestAnimationFrame=window.resumeFrames;
      const s=G.State.newGame({name:'소리 시험',nation:'KR',job:'explorer',age:23,birth:{m:1,d:1},st:{str:80,int:60,mar:80,cha:80},sk:{sword:3},lg:[],diff:'normal'});
      Object.assign(s.settings,{res:.35,sound:.65,music:0});
      G.Audio.unlock();G.Audio.setVolume();
      G.Games.duelDebug={events:[]};
      window.result=G.Games.duel({name:'상대',sprite:'ganghui',style:'thrust',skill:2},{sprite:'soyoung',place:'bridge',stance:'guard',fastEnd:true});
      window.d=G.Games._duelDebug;
      document.querySelector('.rd-sys .btn').click();
      for(const f of [d.me,d.en]){f.hp=f.maxHp=500; f.spirit=100}
      G.U.chance=()=>true;
    });
    await p.waitForFunction(()=>!G.Img.busy() && d.me.pose==='idle' && window.duelAudioContext?.state==='running',null,{polling:100});
    await p.evaluate(()=>{
      const pause=()=>document.querySelector('.rd-sys .btn').click();
      pause();d.en.spirit=0;window.ended=false;
      d.step().finally(()=>{pause();window.ended=true});
    });
    await p.waitForFunction(()=>ended);
    await p.evaluate(async()=>{d.me.spirit=100;await d.useTech('flank')});
    await p.waitForFunction(()=>['m','f','sweep','strike3','crowd','rise'].every(key=>heard.some(([file,vol])=>vol>0&&file.startsWith(key))),null,{polling:100}).catch(async error=>{
      console.error(await p.evaluate(()=>[heard,calls.map(a=>[a.src.split('/').pop(),a.readyState]),G.Audio.ambState()]));
      throw error;
    });
    const heard=await p.evaluate(()=>window.heard.filter(a=>a[1]>0).map(a=>a[0]));
    console.log(heard.join(' '));
    for(const type of [/^m\d/,/^f\d/,/^sweep/,/^strike3/,/^crowd/,/^rise/]) assert(heard.some(n=>type.test(n)),String(type));
    const muted=await p.evaluate(async()=>{
      const voice=G.Audio.unitVoice('duelVoiceF',2,1,1);
      G.Game.state.settings.sound=0;G.Audio.setVolume();
      const count=calls.length, mark=heard.length;
      const stopped=voice.paused&&voice.volume===0&&G.Audio.ambState().duelPeople.vol===0;
      await d.strike(d.me,'bash',{sure:true,noCrit:true});
      return [stopped,calls.length-count,heard.slice(mark).filter(a=>a[1]>0)];
    });
    assert.deepEqual(muted,[true,0,[]]);
    await p.evaluate(()=>{
      G.Game.state.settings.sound=.65;G.Audio.setVolume();
      const pause=()=>document.querySelector('.rd-sys .btn').click();
      pause();d.en.spirit=0;window.ended=false;
      d.step().finally(()=>{pause();window.ended=true});
    });
    await p.waitForFunction(()=>G.Audio.ambState().duelPeople.playing&&G.Audio.ambState().duelPeople.vol>0);
    await p.waitForFunction(()=>ended);
    await p.evaluate(async()=>{d.en.hp=1;d.me.spirit=100;await d.useTech('capture');await result});
    await p.waitForFunction(()=>!G.Audio.ambState().duelPeople.playing);
    assert.deepEqual(errors,[]);
    console.log('기합·칼바람·패링·군중 재생과 음소거, 재개와 종료 뒤 정지 통과, 오류 0');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
