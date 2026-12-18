/* 파일판의 물결이 하류로 움직이는지 실제 그리기 결과로 비교한다. */
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('../tools/procedural_art/node_modules/playwright-core');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args:['--allow-file-access-from-files','--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:800,height:480}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{waitUntil:'domcontentloaded',timeout:120000});
    const report=await page.evaluate(async()=>{
      await G.Game.ensureGeo();
      G.State.save=()=>{};
      const s=G.Game.state=G.State.newGame({name:'물길 확인',nation:'PT',job:'explorer',age:24,birth:{m:4,d:12},
        st:{str:60,int:60,mar:60,cha:60},sk:{},lg:G.LANGS.map(()=>1),diff:'normal'});
      const cv=document.createElement('canvas'),w=cv.width=400,h=cv.height=304,zoom=470;
      const r=new G.WorldRenderer(cv),gl=r.gl,step=.16;
      const distance=G.FX.terrainWorld.fresh.ripple[0]*step*zoom;
      const banks={points:0,wrongSide:0,maxError:0};
      function compareBanks(){
        // 물살을 함께 기록한 뒤에도 통행에 쓰는 강폭과 화면의 강폭이 일치해야 한다.
        const {side,rect,fbo}=r._activeHydro,raw=new Uint8Array(side*side*4);
        gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
        gl.readPixels(0,0,side,side,gl.RGBA,gl.UNSIGNED_BYTE,raw);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        for(let y=3;y<side;y+=8)for(let x=3;x<side;x+=8){
          const q=G.Hydro.at(rect[0]+(x+.5)*rect[2]/side,rect[1]+(y+.5)*rect[3]/side);
          if(!q||Math.abs(q.signed)>.06)continue;
          const i=(y*side+x)*4,sd=(raw[i]*256+raw[i+1]-32768)/8192;
          banks.points++;banks.maxError=Math.max(banks.maxError,Math.abs(sd-q.signed));
          if(Math.abs(q.signed)>.0004&&(sd<=0)!==(q.signed<=0))banks.wrongSide++;
        }
      }
      function sample(lon,lat,month,rawName){
        s.date.m=month;r.invalidate();
        const frames=[],mean=new Float32Array(w*h),n=10,pixels=new Uint8Array(w*h*4);
        for(let j=0;j<n;j++){
          r.draw({lon,lat,zoom,time:4+j*step,cloudOpacity:0,cloud:0,edge:0,mode:0});
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
          const light=new Float32Array(w*h);
          for(let i=0;i<w*h;i++){light[i]=pixels[i*4+1];mean[i]+=light[i]/n;}
          frames.push(light);
        }
        compareBanks();
        let forward=0,reverse=0,signal=0,count=0;
        for(let y=10;y<h-10;y+=2)for(let x=10;x<w-10;x+=2){
          const ax=lon+(x+.5-w/2)/zoom,ay=lat+(y+.5-h/2)/zoom;
          const q=G.Hydro.at(ax,ay);
          if(!q||q.strait||q.signed>-.009||G.Terrain.isLake(ax,ay))continue;
          if(rawName?q.name!==rawName:!q.route)continue;
          // 아래 세 지점의 지류 자료는 상류부터, 항행 수로는 하구부터 순서대로 기록돼 있다.
          const sign=rawName?-1:1;
          const offset=Math.round(sign*distance*q.flow[0])+w*Math.round(sign*distance*q.flow[1]);
          const i=y*w+x;
          // 고정된 강바닥의 명암을 빼고 다음 장면에서 하류와 상류 어느 쪽에 더 닮은 물결이 있는지 잰다.
          for(let j=1;j<n;j++){
            const v=frames[j-1][i]-mean[i];
            signal+=v*v;
            forward+=v*(frames[j][i+offset]-mean[i+offset]);
            reverse+=v*(frames[j][i-offset]-mean[i-offset]);count++;
          }
        }
        return {count,rms:Math.sqrt(signal/Math.max(count,1)),down:forward/Math.max(signal,1),up:reverse/Math.max(signal,1)};
      }
      const north=G.Hydro.routes().find(q=>q.id==='northerndvina').pts[2];
      const main=G.Hydro.routes().find(q=>q.id==='nile').pts;
      const rows={nile:sample(32.61,25.7,5,'Nile'),rhine:sample(7.69,50.12,5,'Rhine'),
        delta:sample(...main[Math.floor(main.length/2)],5),
        fraser:sample(-121.67,50.09,5,'Fraser'),summer:sample(...north,7),winter:sample(...north,1)};
      // 강바닥은 지면에 고정되며 거품·물방울은 시간에 따라 바뀐다. 얼음에는 어느 쪽도 남지 않는다.
      const ra=G.RiverArt,v=G.Viewport,layer=document.createElement('canvas');
      layer.width=v.width;layer.height=v.height;
      const ink=layer.getContext('2d',{willReadFrequently:true});
      function rapids(lon,lat,m,time,z=470){
        s.date.m=m;ink.clearRect(0,0,v.width,v.height);
        const project=(x,y)=>[v.cx+G.Geo.wrapLon(x-lon)*z,v.cy-(y-lat)*z];
        ra.draw(ink,{lon,lat,zoom:z},project,time);
        const img=ink.getImageData(0,0,v.width,v.height).data;
        let pixels=0,hash=0,land=0;
        for(let i=3;i<img.length;i+=4)if(img[i]>18){
          pixels++;hash=(Math.imul(hash,31)+i+img[i])|0;
          const k=i>>2,x=lon+(k%v.width-v.cx+.5)/z,y=lat+(v.cy-Math.floor(k/v.width)-.5)/z;
          if(G.Hydro.signed(x,y)>.002||G.Terrain.isLake(x,y)||G.Geo.baseSdf(x,y)<0)land++;
        }
        return {...ra.stats(),hash,pixels,land};
      }
      const falls=rapids(-121.67,50.09,7,4),moved=rapids(-121.67,50.09,7,4.19);
      const ice=rapids(north[0],north[1],1,4),thaw=rapids(north[0],north[1],7,4);
      const far=rapids(-121.67,50.09,7,4,120);
      ra.clear();
      const again=rapids(-121.67,50.09,7,4);
      return {rows,banks,error:gl.getError(),falls,moved,ice,thaw,far,again};
    });
    console.log(JSON.stringify(report));
    assert.deepEqual(errors,[]);assert.equal(report.error,0);
    assert.ok(report.banks.points>1000&&report.banks.maxError<.001);
    assert.equal(report.banks.wrongSide,0);
    assert.ok(report.falls.rocks>0&&report.falls.drops>0&&report.falls.pixels>0);
    assert.notEqual(report.falls.hash,report.moved.hash);
    assert.deepEqual(report.falls,report.again);
    assert.equal(report.far.pixels,0);assert.equal(report.ice.pixels,0);
    assert.ok(report.thaw.pixels>0);
    for(const row of [report.falls,report.moved,report.thaw])assert.equal(row.land,0);
    for(const [name,q] of Object.entries(report.rows)){
      assert.ok(q.count>300,name+' 물길 표본 부족');
      if(name==='winter')assert.ok(q.rms<.1,'결빙한 수로에 물살이 보임');
      else {assert.ok(q.rms>1,name+' 물결이 보이지 않음');assert.ok(q.down>q.up+.15,name+' 하류 진행 확인 실패');}
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
