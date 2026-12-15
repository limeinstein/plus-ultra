/* 실제 파일판에서 땅 위 발 디딤과 발견 전 비행·재관찰을 한꺼번에 확인한다. */
'use strict';
const assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');
const out = path.resolve(__dirname, '../artifacts/land-wildlife-20261216');
fs.mkdirSync(out, {recursive:true});
(async () => {
  const browser = await chromium.launch({channel:'chrome',
    args:['--allow-file-access-from-files','--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:960,height:540}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.stack));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>window.G?.Game?.sceneName==='title',null,{polling:100,timeout:90000});
    async function ready(){
      await page.waitForFunction(()=>!G.Img.busy(),null,{polling:80});
      const missing=await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k)));
      assert.deepEqual(missing,[]);
    }
    await page.evaluate(async()=>{
      G.Scenes.title.exit();await G.Loader.hide();G.UI.clearScreen();
      const s=G.Game.state=G.State.newGame({name:'관찰 시험',nation:'PT',job:'explorer',age:25,birth:{m:1,d:1},
        st:{str:60,int:60,mar:60,cha:60},sk:{},lg:[],diff:'normal'});
      s.flags.prologue=true;s.settings.res=.35;
      await G.Game.ensureGeo();await G.Game.prepareRenderer();G.Game.fit();
      await G.Img.preload(G.Img.list('animal-tracking/wild-').map(k=>[k]));
      G.Game.go('land',{from:0});G.Scenes.land.runtime().paused=true;
    });
    await ready();
    const check=await page.evaluate(async()=>{
      const ids=Object.keys(G.WILD_ATLAS);
      const c=document.createElement('canvas');c.width=300;c.height=220;
      const x=c.getContext('2d',{willReadFrequently:true}),failed=[],stats={};
      async function run(id,motion,sex){
        // 256MiB 보관량을 넘지 않게 한 종씩 필요한 원화가 실제로 준비된 뒤 검사한다.
        const runner=motion==='run'&&['run','swim'].includes(G.Birds.kinds[id]);
        const key=runner?'effects/birds/'+id+(G.Birds.kinds[id]==='swim'?'_shore':''):
          motion==='fly'&&G.Birds.isObservable(G.DISC[id])?
          'effects/'+(G.Birds.butterflies[id]?'butterflies/':'birds/')+id:
          'animal-tracking/wild-'+G.WILD_ATLAS[id==='kingcobra'?'cobra':G.WILD_ATLAS[id]?id:id+'0'][0];
        if(!await G.Img.load(key))throw Error(key);
        const d=G.DISC[id],opt={motion,sex},w=G.Wildlife,a=w.art(d,opt);
        const fly=motion==='fly',frames=new Set(),touched=new Set();
        for(let j=0;j<13;j++){
          const t=.031*j;
          x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,300,220);
          x.save();x.translate(150,fly||a?.insect?110:185);x.scale(164,164);
          opt.foot=(leg,n,u,v)=>{if(!Number.isFinite(n+u+v))throw Error(id);touched.add(leg);};
          if(runner){G.Birds.drawGroundMotion(x,d,t,motion,sex);G.AnimalStride.birdFeet(d,t,opt);}
          else if(a?.insect)w.insect(x,a,t,opt);
          else if(fly && G.AnimalMotion.kind(d,'fly')!=='buzz')w.flight(x,d,t,opt);
          else G.AnimalStride.draw(x,d,a,t,opt);
          x.restore();
          const data=x.getImageData(0,0,c.width,c.height).data;
          let sum=0,n=0;
          for(let i=3;i<data.length;i+=4){if(data[i]>60)n++;sum=((sum*31)^data[i])|0;}
          if(n<150) {failed.push([id,motion,j,n]);return;}
          frames.add(sum);
        }
        if(frames.size<2)failed.push([id,motion,'정지']);
        stats[id]=[motion,frames.size,touched.size];
      }
      for(const id of [...ids,'kingcobra','roadrunner','emu','ostrich','penguin','kiwi']){
        const d=G.DISC[id];if(!d||d.how!=='land')continue;
        await run(id,G.AnimalMotion.scene(d,'land')==='fly'&&!G.FX.animalEncounter.plumage[id]?'fly':'run',
          G.FX.animalEncounter.plumage[id]?'female':'male');
      }
      for(const id of [...Object.keys(G.Birds.butterflies),...Object.keys(G.Birds.kinds).filter(k=>G.Birds.kinds[k]==='fly'),'siberiancrane','flyingfox','ds_487','ds_788','ds_789','ds_792','ds_793']){
        if(G.DISC[id]?.how==='land')await run(id,'fly');
      }
      await G.Img.preload(['effects/birds/eagle','effects/butterflies/morpho',...G.Img.list('animal-tracking/wild-')].map(k=>[k]));
      const variants=[
        ['lion',{pride:{role:'lioness'}},'lioness'],['lion',{pride:{role:'cub'}},'lionCub'],
        ...Object.entries(G.FX.wildlife.females).map(([id,key])=>[id,{sex:'female'},key]),
        ...Object.keys(G.FX.animalEncounter.plumage).map(id=>[id,{sex:'male'},id+'Male']),
        ...['parrot','budgie'].map(id=>[id,{motion:'idle',pet:'bird'},id+'Idle'])
      ];
      for(const [id,opts,expect] of variants){
        const d=G.DISC[id], opt={motion:'walk',...opts}, a=G.Wildlife.art(d,opt);
        if(!a || a.id!==expect) {failed.push([id,expect]);continue;}
        x.clearRect(0,0,300,220);x.save();x.translate(150,185);x.scale(164,164);
        G.AnimalStride.draw(x,d,a,.11,opt);x.restore();
        if(!x.getImageData(0,0,300,220).data.some((v,n)=>n%4===3&&v>80))failed.push([id,expect,'빈 그림']);
      }
      // 실제 추적이 지도 위의 비행으로 이어지고 이미 찾은 종은 그리지 않는다.
      const A=G.AnimalTracking,visits=[];
      for (const id of ['eagle','morpho','ds_789','ds_792','ds_793']) {
        const d=G.DISC[id],pos=A.position(d),project=(x,y)=>[150+(x-pos.lon)*180,110-(y-pos.lat)*180];
        const camera={zoom:180,cache:{},toScreen:project,toWorld:(x,y)=>[pos.lon+(x-150)/180,pos.lat+(110-y)/180]};
        const draw=G.Wildlife.flight;
        let calls=0;
        G.Wildlife.flight=function(){const ok=draw.apply(this,arguments);if(ok)calls++;return ok;};
        const frame=t=>A.drawOne(x,project,d,pos.lon-.5,pos.lat,t,'land',camera,G.AnimalEncounter.mode(d),true);
        for(let i=0;i<16;i++)frame(.33*i);
        if(!calls)failed.push([id,'지도 비행 없음']);
        const before=calls;
        G.Game.state.disc[id]={me:true,found:14800101};frame(1);frame(2);
        delete G.Game.state.disc[id];
        if(calls!==before)failed.push([id,'발견 후 표시됨']);
        G.Wildlife.flight=draw;
        visits.push([id,before]);
      }
      return {stats,failed,visits,atlas:ids.length,rigged:ids.filter(k=>G.WILD_ATLAS[k][6]).length,
        variants:variants.length,modes:['eagle','parrot','morpho','hercules','tiger','emu','siberiancrane'].map(id=>[id,G.AnimalEncounter.mode(G.DISC[id])])};
    });
    console.log(JSON.stringify({...check,stats:Object.keys(check.stats).length}));
    fs.writeFileSync(path.join(out,'species.json'),JSON.stringify(check,null,2));
    const map=await page.evaluate(async()=>{
      const L=G.Scenes.land,st=L.runtime(),s=G.Game.state,A=G.AnimalTracking;
      const here=A.position(G.DISC.tiger);
      s.loc.lon=st.cam.lon=here.lon-.95;s.loc.lat=st.cam.lat=here.lat;st.cam.zoom=210;
      G.Disc.needMet=d=>d.id==='tiger';G.Disc.built=G.Disc.opened=()=>true;
      for(let i=0;i<8;i++)L.update(0);
      return [s.loc.lon,s.loc.lat,st.cam.zoom,A.visible('land',s.loc.lon,s.loc.lat).map(d=>d.id),Object.keys(st.wildlifeCues||{})];
    });
    console.log('지도',map);
    await ready();
    await page.evaluate(()=>{for(let i=0;i<48;i++)G.Scenes.land.update(1/30);});
    await ready();
    await page.screenshot({path:path.join(out,'land.png')});
    await page.evaluate(async()=>{
      const sky=['ds_487','eagle','ds_788','siberiancrane'];
      const ground=['tiger','zebra','graywolf','elephant'];
      const small=['hercules','tarantula','morpho','ds_812'];
      const rows=[sky,ground,small];
      const bg='landwar/backgrounds/hf_meadow';
      await G.Img.preload([bg,'effects/birds/eagle','effects/butterflies/morpho',...G.Img.list('animal-tracking/wild-')].map(k=>[k]));
      const c=document.createElement('canvas');c.width=960;c.height=540;
      const b=document.createElement('canvas');b.width=960;b.height=540;
      const y=b.getContext('2d');
      y.drawImage(G.Img.get(bg),0,0,960,540);
      y.fillStyle='rgba(255,246,211,.23)';y.fillRect(0,0,960,540);
      const wash=y.createLinearGradient(0,245,0,540);
      wash.addColorStop(0,'#533a1e00');wash.addColorStop(.6,'#1d301e50');wash.addColorStop(1,'#18271fba');
      y.fillStyle=wash;y.fillRect(0,245,960,295);
      for(const top of [148,328,508]){
        const g=y.createLinearGradient(0,top-10,0,top+32);
        g.addColorStop(0,'#17211800');g.addColorStop(.36,'#17211895');g.addColorStop(1,'#101c16ca');
        y.fillStyle=g;y.fillRect(0,top-10,960,42);
        y.fillStyle='#f4d99d85';y.fillRect(0,top+31,960,1);
      }
      window.sampleWildlife=t=>{
        const x=c.getContext('2d');
        x.drawImage(b,0,0);x.textAlign='center';x.font='bold 15px "Malgun Gothic",sans-serif';
        rows.forEach((row,r)=>row.forEach((id,i)=>{
          const d=G.DISC[id],w=G.Wildlife,air=r===0||r===2&&i>1,bug=r===2&&i!==2;
          const opt={motion:air?'fly':r===1&&i!==3?'run':'walk'};
          const phase=t+i*.22,a=w.art(d,opt),flight=air?G.AnimalMotion.flight(d,phase):null;
          const span=air?42:bug?28:45;
          const cx=i*240+120+span*(t/2-1),cy=r===1?315:r===0?84+Math.sin(phase*3)*5:428+(air?Math.sin(phase*4)*10:0);
          const size=r===0?115:r===1?137:105;
          // 확대 견본도 실제 이동 거리에 맞춰 발을 디딘다.
          if(!air){opt.motion='walk';opt.size=bug?size/G.FX.wildlife.beetleScale:size;opt.travel=span*t/2+i*14;}
          x.save();x.beginPath();x.rect(i*240,180*r,240,152);x.clip();
          if(r)G.Art.drawGroundShadow(x,cx,r===1?cy:air?476:cy,size*.33,size*(bug ? .18:.075),.92,air?47:0);
          x.translate(cx,cy);x.scale(size,size);
          if(a?.insect){x.rotate(1.11);w.insect(x,a,phase,opt);}
          else if(air){x.rotate(flight.pitch);w.flight(x,d,phase,opt);}
          else G.AnimalStride.draw(x,d,a,phase,opt);
          x.restore();
          x.fillStyle='#fff5d7';x.fillText(d.realName||d.name,i*240+120,170+180*r);
        }));
        return c.toDataURL();
      };
    });
    await ready();
    const count=process.env.WILDLIFE_FRAMES?Number(process.env.WILDLIFE_FRAMES):2;
    for(let i=0;i<count;i++){
      const url=await page.evaluate(t=>window.sampleWildlife(t),i/(count===2?8:24));
      fs.writeFileSync(path.join(out,'motion-'+i+'.png'),Buffer.from(url.split(',')[1],'base64'));
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(check.failed,[]);
    assert.ok(map[4].includes('tiger'));
    assert.equal(check.stats.tarantula[2],8);
    assert.equal(check.stats.hercules[2],6);
    assert.equal(check.stats.tiger[2],4);
    console.log('육상 동물 그림 누락 및 콘솔 오류 0');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
