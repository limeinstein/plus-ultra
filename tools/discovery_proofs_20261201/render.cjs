'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../procedural_art/node_modules/playwright-core');
const ROOT=path.resolve(__dirname,'../..');
const planArg=process.argv.find(arg=>arg.startsWith('--plan='));
const plan=JSON.parse(fs.readFileSync(planArg ? path.resolve(planArg.slice(7)) : path.join(__dirname,'plan.json'),'utf8'));
const only=process.argv.find(a=>a.startsWith('--region='));
function url(p){return pathToFileURL(path.join(ROOT,p)).href;}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--no-sandbox','--allow-file-access-from-files','--disable-gpu']});
 const errors=[];let made=0,kept=0;
 try{
  const page=await browser.newPage({viewport:{width:600,height:600}});
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(url('tests/fixtures/discovery_proofs_20261201.html'));
  // 동일한 원본 지리 자료를 브라우저에서 쓰기 쉬운 무손실 마스크로만 옮긴다.
  const js=fs.readFileSync(path.join(ROOT,'js/data/world_data.js'),'utf8');
  const m=/WORLD_DATA=\{W:(\d+),H:(\d+).*?land:"([^"]+)"/s.exec(js);
  if(!m)throw Error('세계 해안 자료 없음');
  const bytes=zlib.inflateSync(Buffer.from(m[3],'base64')),w=+m[1],h=+m[2];
  await page.evaluate(async ({data,w,h,paper})=>{
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;const x=cv.getContext('2d'),im=x.createImageData(w,h);
    for(let i=0;i<w*h;i++){const n=(data[i>>3]>>(i&7))&1;im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=n?255:0;im.data[i*4+3]=255;}
    x.putImageData(im,0,0);await prepareProofDocuments(paper,cv.toDataURL('image/png'));
  },{data:[...bytes],w,h,paper:url('images/ui/storyselect/parchment-panel.png')});
  for(const row of plan.rows.concat(plan.supportingRecords||[]).filter(r=>r.art==='document'&&(!only||r.region===only.slice(9)))){
    const dst=path.join(ROOT,row.target);
    if(fs.existsSync(dst)){kept++;continue;}
    const png=await page.evaluate(({row,scene})=>renderProofDocument(row,scene),{row,scene:url(row.scene)});
    fs.mkdirSync(path.dirname(dst),{recursive:true});fs.writeFileSync(dst,Buffer.from(png,'base64'));made++;
    if(made%25===0)console.log('기록물 PNG',made,row.region,row.disc);
  }
  if(errors.length)throw Error(errors.join('\n'));
  console.log('PASS: 기록물 PNG 제작',made,'기존 보존',kept,'콘솔 오류 0');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
