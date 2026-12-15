/* 같은 발의 착지부터 다음 착지까지 보행 자세, 발 구름과 정지 전환을 확인한다. */
'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const root=path.resolve(__dirname,'..');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--allow-file-access-from-files','--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--disable-accelerated-2d-canvas']});
  try {
    const page=await browser.newPage({viewport:{width:960,height:540}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(pathToFileURL(path.join(root,'test_expedition_formation.html')).href);
    await page.waitForFunction(()=>G.ExpeditionFormation.crewReady()&&!G.Img.busy(),null,{polling:100,timeout:120000});
    const result=await page.evaluate(()=>{
      const pose=G.ExpeditionPose, f=G.ExpeditionFormation, fx=G.FX.party, c=fx.voyagers.walk;
      const check=(v,msg)=>{if(!v)throw Error(msg);};
      const ctx=document.createElement('canvas').getContext('2d'), casts=new Set();
      let count=0,contacts=0,slide=0,seam=0;
      for(const kind of ['foot','porter'])for(let dir=0;dir<8;dir++){
        const it={kind,index:0,heading:Math.PI/2-dir*Math.PI/4,moving:true,direction:dir,
          motion:f.motion({},kind,'grass',0,null,0,true,34,false,1/60),onFoot:true,gait:'walk'};
        let prev=null;
        for(let tick=0;tick<=240;tick++){
          it.phase=tick/240;pose.prepare(it,{t:it.phase},fx.size);
          const p=pose.walkCycle(it,it.pose,1);
          check(p.legs.some(l=>l.contact),'보행 중 양발이 동시에 뜸');
          for(const [j,l] of p.legs.entries()){
            for(const key of ['hx','hy','kx','ky','x','y','pitch'])check(Number.isFinite(l[key]),key);
            if(prev){
              const a=prev.legs[j];
              seam=Math.max(seam,Math.hypot(l.x-a.x,l.y-a.y));
            }
            if(dir===2||dir===6){
              if(l.contact){
                const pivot=l.pitch>0?c.toe:-c.heel;
                const x=l.x*it.pose.sign+pivot*Math.cos(l.pitch)-c.ankle*Math.sin(l.pitch);
                const y=l.y+pivot*Math.sin(l.pitch)+c.ankle*Math.cos(l.pitch);
                const side=kind==='porter'?fx.march.porter.width:c.width;
                const phase=(it.phase+(l.side>0?.5:0))%1;
                const target=(fx.pose.stance/2-phase)*it.motion.stride+pivot;
                slide=Math.max(slide,Math.abs(x-target),Math.abs(y-l.side*side*it.pose.across*c.depth));
                contacts++;
              }
              if(tick===0||tick===120)check(l.side*p.arm*l.along<0,'같은 쪽 팔과 발이 함께 전진함');
            }
          }
          prev=p;count++;
        }
      }
      check(slide<1e-6,'디딘 발의 지면 오차 '+slide);
      check(seam<1.1,'발의 위치가 뜀 '+seam);
      for(const group of ['east','west','africa'])for(const gender of ['m','f'])for(let dir=0;dir<8;dir++){
        const u={pts:[[120,90]],head:Math.PI/2-dir*Math.PI/4,party:4,heroGender:gender,crewMix:{[group]:1},
          moving:true,mount:{id:'walk'},t:0,cache:{},size:1};
        for(let i=0;i<8;i++){
          u.phase=i/8;u.t=i/8;
          const items=G.Party.draw(ctx,u);
          check(items.length===4,'대열 인원');
          for(const it of items){
            check(it.walkPose&&it.gait==='walk'&&it.sheet.targetHeight===52,'걷는 대원 크기');
            casts.add(it.costume);
          }
        }
      }
      check(casts.size===8,'남녀 제독과 여섯 대원');
      for(const fps of [30,60]){
        const u={pts:[[130,95]],mount:{id:'walk'},head:0,party:1,size:1,t:0,
          moving:true,phase:.33,follow:{x:0,y:0,zoom:1},cache:{}};
        const leader=()=>G.Party.draw(ctx,u)[0];
        let p=leader().walkPose;
        for(let i=1;i<=fps/2;i++){
          u.t+=1/fps;
          const n=leader().walkPose;
          check(n.weight<=p.weight,'정지할 때 보폭이 커짐');p=n;
        }
        check(p.weight===0&&p.arm===0,'멈춘 팔과 발');
        for(let i=1;i<=fps/2;i++){
          u.t+=1/fps;u.phase+=1/fps;u.follow.x+=30/fps;
          const n=leader().walkPose;
          check(n.weight>=p.weight&&n.weight-p.weight<=1/(c.settle*fps)+1e-8,'첫걸음이 뜀');p=n;
        }
        check(p.weight===1,'보폭 회복');
        const get=G.Img.get;
        try{
          G.Img.get=key=>key.includes('expedition-voyagers/')?null:get(key);
          u.t+=1/fps;u.phase+=1/fps;u.follow.x+=30/fps;
          check(leader().walkPose.weight===1,'주변 그림 교체 중 대열 유지');
        }finally{ G.Img.get=get; }
      }
      return {count,contacts,slide,seam,casts:[...casts]};
    });
    assert.deepEqual(errors,[]);
    console.log('통과 — 손발 교차, 지지와 발 구름, 8방향, 30·60프레임 멈춤과 출발',result);
    if(process.env.EXPEDITION_TERRAIN_OUT){
      fs.mkdirSync(process.env.EXPEDITION_TERRAIN_OUT,{recursive:true});
      fs.writeFileSync(path.join(process.env.EXPEDITION_TERRAIN_OUT,'walk-cycle.json'),JSON.stringify(result,null,2));
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
