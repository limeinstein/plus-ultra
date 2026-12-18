/* 게임에서 허용한 선종과 범장 조합을 빠짐없이 검사한다.
   FLEET_MESH_DIR을 주면 고유 범장을 펼친 모형을 블렌더 조립용으로도 기록한다. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('../tools/procedural_art/node_modules/playwright-core');
const out=process.env.OUT||'artifacts/fleet-20261218',save=process.env.FLEET_MESH_DIR;
for(const dir of [out,save])if(dir)fs.mkdirSync(dir,{recursive:true});

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
   args:process.env.SHIP3D_GPU==='1'?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
 const report={ships:[],errors:[],allowed:0,blocked:0,clearance:[]};
 try{
  const page=await browser.newPage();
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
  await page.goto(pathToFileURL(path.resolve(__dirname,'../test_ships_3d.html')).href);
  await page.waitForFunction(()=>!G.Img.busy(),null,{polling:100});
  assert.deepEqual(await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k))),[]);
  const ids=await page.evaluate(()=>G.SHIP_TYPES.map(t=>t.id));
  assert.equal(ids.length,48);
  await page.evaluate(()=>{
    // 정점·삼각형은 자료형을 보존하고, 되풀이되는 노와 줄은 공통 형상과 변환 행렬로 나눠 쓴다.
    window.exportShip=model=>{
      const T=G.Three,parts=[],textures=[],seen=new Map(),canvas=document.createElement('canvas');
      canvas.width=canvas.height=512;
      function bytes(a){
        const v=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let text='';
        for(let i=0;i<v.length;i+=16384)text+=String.fromCharCode(...v.subarray(i,i+16384));
        return btoa(text);
      }
      function image(map){
        if(!map||!map.image||!map.image.width)return -1;
        if(!seen.has(map.image)){
          seen.set(map.image,textures.length);
          const g=canvas.getContext('2d');g.clearRect(0,0,512,512);g.drawImage(map.image,0,0,512,512);
          textures.push(canvas.toDataURL('image/jpeg',.94).split(',')[1]);
        }
        return seen.get(map.image);
      }
      model.root.updateMatrixWorld(true);
      model.root.traverse(o=>{
        if(!o.isMesh)return;
        const g=o.geometry,m=o.material,a=g.attributes,v=a.position;
        if(!v.count)return;
        const mat=new T.Matrix4(),trans=[];
        if(o.isInstancedMesh){
          for(let i=0;i<o.count;i++){
            o.getMatrixAt(i,mat);trans.push(mat.premultiply(o.matrixWorld).toArray());
          }
        }else trans.push(o.matrixWorld.toArray());
        const role=o.userData.sailKind?'돛':o.userData.oarBlades?'노':m.userData.shipArtRole||'기타';
        parts.push({role,color:m.color.toArray(),map:image(m.map),flip:m.map&&m.map.flipY,trans,
          metal:m.metalness||0,rough:m.roughness||.7,
          position:bytes(v.array),normal:a.normal&&bytes(a.normal.array),uv:a.uv&&bytes(a.uv.array),
          indices:g.index?bytes(new Uint32Array(g.index.array)):null});
      });
      return {parts,textures};
    };
  });
  for(const id of process.argv.includes('--art-only')?[]:ids){
   const row=await page.evaluate(({id,save})=>{
    const T=G.Three,D=G.SailDesign,sh=G.SHIP[id],item={id,name:sh.name,from:sh.from||null,family:G.FX.shipArt.profiles[id].family,accepted:[],blocked:[],clearance:[]};
    const expected={sq:'square',lat:'triangle',bat:'batten',tanja:'tanja',gaff:'gaff'};
    const require=(ok,msg)=>{if(!ok)throw Error(id+' '+msg);};
    const orig=JSON.stringify(sh);
    for(const shape of G.SAIL_SHAPES){
      const key=shape.id;
      if(!D.canShape(id,key)){require(id==='geobukseon'&&key!=='native','막힌 돛 '+key);item.blocked.push(key);continue;}
      const spec=G.Art.shipLook(id,{sailShape:key,sailDesign:'plain'}),m=G.Ship3D.buildInspection(id,spec),rig=m.rig;
      try{
        const main=rig.sails.filter(a=>!a.mesh.userData.spritsail&&!(a.group&&a.group.userData.rigFixed));
        require(main.length>0&&main.every(a=>key==='native'||a.kind===expected[key]),key+' 주돛 불일치 '+main.map(a=>a.kind));
        require(m.ship.fittingParts.includes(G.FX.shipArt.fittings.byType[id][0]),'부품 누락');
        let blades=null;rig.root.traverse(o=>{if(o.userData.oarBlades)blades=o;});
        require(rig.oars===(blades?blades.count:0),'노 개수 불일치');
        const a=main[0].mesh.geometry.attributes.position;
        const full=[],movement=[],pt=new T.Vector3();
        let lowest=Infinity;
        for(const [furl,brace,time] of [[0,main[0].kr?-.26:.25,1.25],[0,main[0].kr?.25:-.26,1.25],[.5,-.4,2.1],[1,.42,3.1]]){
          rig.update({rig:{fill:.93,brace,lee:brace<0?-1:1},oarPower:.8,furl},time);m.root.updateMatrixWorld(true);
          if(blades)movement.push(blades.instanceMatrix.array[12]);
          if(furl||!full.length)full.push(Array.from(a.array));
          rig.root.traverse(o=>{if(o.isInstancedMesh)require(o.instanceMatrix.array.every(Number.isFinite),key+' 행렬 오류');});
          for(const sail of rig.sails){
            const p=sail.mesh.geometry.attributes.position;
            require(p.array.every(Number.isFinite),key+' 정점 오류');
            if(!m.ship.rigDeckTop)continue;
            for(let k=0;k<p.count;k+=3){
              pt.fromBufferAttribute(p,k).applyMatrix4(sail.mesh.matrixWorld);
              const h=m.ship.h,u=h.U(pt.x,h.H);
              if(Math.abs(pt.x)<m.ship.s.L*.46&&Math.abs(pt.z)<h.half(u,h.H)*.82)
                lowest=Math.min(lowest,pt.y-m.ship.rigDeckTop(pt.x,0));
            }
          }
          if(key==='native'&&!furl&&!item.parts){
            item.parts=m.ship.fittingParts;item.oars=rig.oars;item.sails=rig.sails.length;
            if(save)item.pose=window.exportShip(m);
          }
        }
        if(lowest<-.4)item.clearance.push([id,key,lowest]);
        require(full[0].some((x,i)=>Math.abs(x-full[1][i])>.01)&&full[1].some((x,i)=>Math.abs(x-full[2][i])>.01),key+' 접기');
        if(blades)require(new Set(movement).size>1,key+' 노 정지');
        const motif=['nation_portugal','royal_habsburg','pirate_skull','royal_joseon','noble_medici','nation_dutch'][item.accepted.length];
        m.repaint({...spec,sailDesign:motif,sailInk:'#ae2244'});
        require(rig.sails.every(a=>a.mesh.material.userData.sailDecorKey?.startsWith(motif+'|')),key+' 문양 적용 '+motif);
        for(const a of rig.sails){
          const uv=a.mesh.geometry.attributes.sailPrintUV;
          require(!!a.mesh.material.bumpMap&&uv&&uv.array.every(Number.isFinite),key+' 돛의 재질과 그림 좌표');
        }
        m.repaint(spec);
        require(rig.sails.every(a=>a.mesh.material.map===a.mesh.material.sailBaseMap),key+' 원래 천 복구');
        item.accepted.push(key);
      }finally{m.dispose();}
    }
    require(orig===JSON.stringify(sh),'원본 변경');return item;
   },{id,save:!!save});
   if(save){fs.writeFileSync(path.join(save,id+'.json'),JSON.stringify({id,name:row.name,...row.pose}));delete row.pose;}
   report.allowed+=row.accepted.length;report.blocked+=row.blocked.length;
   report.clearance.push(...row.clearance);delete row.clearance;report.ships.push(row);
   if(report.ships.length%5===0)console.log('검사 '+report.ships.length+'/'+ids.length+' · 간섭 '+report.clearance.length);
  }
  await page.waitForFunction(()=>!G.Img.busy(),null,{polling:100});
  assert.deepEqual(await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k))),[]);
  const result=await page.evaluate(()=>{
    const cv=document.createElement('canvas'),ctx=cv.getContext('2d',{willReadFrequently:true}),side=160;
    cv.width=cv.height=side;
    const sheets=[],titles=[],noInk=[],noDye=[],hashes=new Set(),paper=document.createElement('canvas'),g=paper.getContext('2d');
    paper.width=6*192;paper.height=6*218;
    function tile(spec){
      G.SailArt.sample(ctx,spec,side,'#e5d6b2');
      const bytes=ctx.getImageData(0,0,side,side).data;
      let h=1;
      for(let j=0;j<bytes.length;j+=4){
        if(bytes[j+3]!==255)throw Error('돛감 투명 구멍 '+spec.sailDesign);
        h=(Math.imul(h,31)+bytes[j]*7+bytes[j+1]*3+bytes[j+2])|0;
      }
      return h;
    }
    const offered=G.SAIL_DESIGNS.filter(d=>!d.unavailable);
    offered.forEach((d,i)=>{
      if(i%36===0){g.fillStyle='#102d3a';g.fillRect(0,0,paper.width,paper.height);}
      const spec={sailDesign:d.id};
      const ref=tile(spec);hashes.add(ref);
      const x=(i%6)*192+16,y=(Math.floor(i/6)%6)*218+14;
      g.drawImage(cv,x,y);g.fillStyle='#f2e3bd';g.font='bold 16px Malgun Gothic';g.textAlign='center';
      g.fillText(d.name.split(' — ')[0],x+80,y+183,175);
      titles.push(d.name);
      if(!['plain','nation_dutch'].includes(d.id)&&tile({...spec,sailInk:'#18f688'})===ref)noInk.push(d.id);
      if(tile({...spec,sailColor:'#221488'})===ref)noDye.push(d.id);
      if(i%36===35||i===offered.length-1){
        const c=document.createElement('canvas');c.width=paper.width;c.height=(1+Math.floor(i%36/6))*218;
        c.getContext('2d').drawImage(paper,0,0);sheets.push(c.toDataURL('image/webp',.94).split(',')[1]);
      }
    });
    return {count:titles.length,unique:hashes.size,marks:Object.keys(G.SailPrints.marks),noInk,noDye,sheets};
  });
  result.sheets.forEach((data,i)=>fs.writeFileSync(path.join(out,'sails-'+(i+1)+'.webp'),Buffer.from(data,'base64')));
  delete result.sheets;report.art=result;
  console.log(JSON.stringify(result),report.allowed,report.blocked);
  if(!process.argv.includes('--art-only')){assert.equal(report.allowed,283);assert.equal(report.blocked,5);}
  assert.equal(result.count,351);assert.equal(result.marks.length,18);
  assert.deepEqual(result.noDye,[]);
  assert.deepEqual(result.noInk,[]);assert.deepEqual(report.errors,[]);assert.deepEqual(report.clearance,[]);
 }finally{
  await browser.close();
  fs.writeFileSync(path.join(out,process.argv.includes('--art-only')?'cloth.json':'fleet.json'),JSON.stringify(report,null,2));
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
