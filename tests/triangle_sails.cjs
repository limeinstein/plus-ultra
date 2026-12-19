/* 삼각돛의 양쪽 면을 실제 게임 재질로 그려 문양의 방향과 잘림을 확인한다. */
'use strict';
const { chromium }=require('../tools/procedural_art/node_modules/playwright-core');
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),fs=require('node:fs');
(async()=>{
 const out=path.resolve(process.env.OUT||'artifacts/fleet-20261218'),before=process.argv.includes('--before');
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
   args:process.env.SHIP3D_GPU==='1'?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
 try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.stack));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
  await page.goto(pathToFileURL(path.resolve(__dirname,'../test_ships_3d.html')).href);
  await page.waitForFunction(()=> !G.Img.busy(),null,{polling:100});
  assert.deepEqual(await page.evaluate(()=>G.Img.list('').filter(k=>!G.Img.has(k)&&!(G.PORTRAIT_REJECTED_HALVES||{})[k]).map(k=>G.Img.file(k))),[]);
  const result=await page.evaluate(before=>{
   const T=G.Three,spec=G.Art.shipLook('sloop',{sailShape:'lat',sailDesign:'plain'}),model=G.Ship3D.buildInspection('sloop',spec);
   const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
   const size=460,cell=316,view=new T.OrthographicCamera(-1,1,1,-1,.1,3000),scene=new T.Scene();
   renderer.outputEncoding=T.sRGBEncoding;renderer.setSize(size,size,false);
   scene.add(new T.AmbientLight(0xffffff,1.05));
   const sails=model.rig.sails.filter(a=>a.kind==='triangle'),a=sails.find(a=>a.group.userData.trianglePlan)||sails[0];
   model.rig.update({rig:{fill:.85,brace:0,lee:1}},1.3);const mesh=new T.Mesh(a.mesh.geometry,a.mesh.material);scene.add(mesh);
   const box=new T.Box3().setFromObject(mesh),center=box.getCenter(new T.Vector3()),range=box.getSize(new T.Vector3()),half=Math.max(range.x,range.y)*.53;
   view.left=view.bottom=-half;view.right=view.top=half;view.updateProjectionMatrix();
   const atlas=document.createElement('canvas'),g=atlas.getContext('2d'),kinds=['nation_qing','nation:네덜란드 동인도 회사','royal_habsburg','pirate_skull','nation:대한제국','nation_portugal','stripes','nation_joseon'];
   atlas.width=4*cell;atlas.height=(cell+38)*4;
   const panel=document.createElement('canvas');panel.width=panel.height=size;const q=panel.getContext('2d',{willReadFrequently:true});
   function render(side){
    view.position.copy(center);view.position.z+=side*800;view.lookAt(center);renderer.render(scene,view);
    q.clearRect(0,0,size,size);q.drawImage(renderer.domElement,0,0);
   }
   let tested=0;
   try{
    function sheet(designs){
     g.fillStyle='#122932';g.fillRect(0,0,atlas.width,atlas.height);
     designs.forEach((id,i)=>{
      if(!G.SAIL_DESIGN[id])throw Error(id+' 도안 없음');
      model.repaint({...spec,sailDesign:id});const x=i%4*cell,y=Math.floor(i/4)*2*(cell+38);
      [1,-1].forEach((s,j)=>{
       render(s);const top=y+j*(cell+38);g.drawImage(panel,x,top,cell,cell);
       g.fillStyle=j?'#bbd7dc':'#ffd58b';g.font='bold 17px Malgun Gothic';g.textAlign='center';
       g.fillText((j?'뒷면':'앞면')+' · '+G.SailDesign.design(id).name.split(' — ')[0],x+cell/2,top+cell+19);
      });
     });
     return atlas.toDataURL();
    }
    const main=sheet(kinds),flags=before?null:sheet(['nation_union_1801','nation:미국','nation_spain_navy','nation:카자르 왕조',
      'nation:마흐디국','nation:카르타헤나 공화국','nation:멕시코','pirate_red']);
    if(!before){
     for(const d of G.SAIL_DESIGNS.filter(d=>!d.unavailable)){
      model.repaint({...spec,sailDesign:d.id});
      q.clearRect(0,0,size,size);
      q.beginPath();q.moveTo(0,0);q.lineTo(0,size);q.lineTo(size,size);q.closePath();
      G.Art.sailTriangle(q,{sailDesign:d.id},[0,0],[0,size],[size,size]);
      if(q.getImageData(size-5,4,1,1).data[3])throw Error(d.id+' 2D 삼각돛 바깥에 물감');
      if(d.id==='nation:네덜란드 동인도 회사'){
       const data=q.getImageData(8,size-18,size-40,1).data;
       for(let i=3;i<data.length;i+=4)if(data[i]<250)throw Error('2D 삼각돛의 파란 띠가 끊김 '+i+' '+data[i]);
      }
      for(const s of sails){
       if(d.id==='plain'){if(s.mesh.material.map!==s.mesh.material.sailBaseMap)throw Error('원상복구');continue;}
       if(!s.mesh.material.userData.sailDecorKey.startsWith(d.id+'|'))throw Error(d.id+' 재질');
       if(!s.mesh.geometry.attributes.sailPrintUV.array.every(Number.isFinite))throw Error(d.id+' 좌표');
      }
      tested++;
     }
    }
    return {atlas:main,flags,tested,triangles:sails.length};
   }finally{model.dispose();renderer.dispose();renderer.forceContextLoss();}
  },before);
  const file=before?'triangle-before.png':'triangle-after.png';
  fs.writeFileSync(path.join(out,file),Buffer.from(result.atlas.split(',')[1],'base64'));delete result.atlas;
  if(result.flags)fs.writeFileSync(path.join(out,'triangle-flags.png'),Buffer.from(result.flags.split(',')[1],'base64'));
  delete result.flags;
  assert.deepEqual(errors,[]);if(!before)assert.equal(result.tested,351);console.log(result);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
