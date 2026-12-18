/* 원판을 file://에서 즉시 쓸 수 있는 돛 문양과 결 자료로 묶는다. 제작할 때만 sharp를 쓴다. */
'use strict';
const path=require('node:path'),fs=require('node:fs'),sharp=require('sharp');
const root=path.resolve(__dirname,'../..'),dir=path.join(root,'art_sources/fleet-20261218');
const source=require(path.join(dir,'higgsfield.json'));
const ids=['eagle','doubleeagle','lion','winglion','castle','keys','skull','sabers','lily',
  'dragon','serpent','rose','aoi','paulownia','mokko','sheaf','chrysanthemum','crown'];
const n=192;
async function cut(i){
  const item=source[Math.floor(i/9)],slot=i%9;
  const im=sharp(path.join(dir,item.source)),m=await im.metadata();
  const cell=Math.floor(m.width/3);
  const x=Math.round((slot%3+.5)*m.width/3-cell/2),y=Math.round((Math.floor(slot/3)+.5)*m.height/3-cell/2);
  const pixels=await im.extract({left:x,top:y,width:cell,height:cell}).greyscale().raw().toBuffer();
  let l=cell,t=cell,r=0,b=0;
  for(let j=0;j<pixels.length;j++)if(pixels[j]<126){
    const a=j%cell,v=Math.floor(j/cell);l=Math.min(l,a);r=Math.max(r,a);t=Math.min(t,v);b=Math.max(b,v);
  }
  if(Math.min(l,t,cell-r,cell-b)<6)throw Error('문양 경계 '+ids[i]);
  const ink=await sharp(pixels,{raw:{width:cell,height:cell,channels:1}})
    .extract({left:l-3,top:t-3,width:r-l+7,height:b-t+7}).resize(n,n,{fit:'contain',background:'white'}).greyscale().negate().raw().toBuffer();
  // 4단계 가장자리와 1~64개 연속 픽셀을 한 바이트에 기록한다.
  const out=[];
  for(let j=0;j<ink.length;){
    const v=Math.round(ink[j]/85);let k=j+1;
    while(k<ink.length&&k-j<64&&Math.round(ink[k]/85)===v)k++;
    out.push(64*v+k-j-1);j=k;
  }
  return Buffer.from(out).toString('base64');
}
(async()=>{
 const marks={};for(const [i,id] of ids.entries())marks[id]=await cut(i);
 const raw=await sharp(path.join(dir,'grain.png')).removeAlpha().raw().toBuffer({resolveWithObject:true});
 if(raw.info.width!==n||raw.info.height!==n||raw.info.channels!==3)throw Error('재질 크기');
 const data=raw.data;
 for(let c=0;c<3;c++){
  let s=0,z=0;
  for(let i=c;i<data.length;i+=3){s+=data[i];z+=data[i]*data[i]}
  const mid=s/(n*n),sd=Math.sqrt(z/(n*n)-mid*mid);
  if(sd<1)throw Error('결 자료 누락 '+c);
  for(let i=c;i<data.length;i+=3)data[i]=Math.max(0,Math.min(255,Math.round(128+(data[i]-mid)*38/sd)));
 }
 const flags=await require('./pack_flags.cjs')();
 fs.writeFileSync(path.join(root,'js/art/sailprints.js'),
  '/* pack_fleet.cjs 생성물 · 힉스필드 문양, 참고 도판의 색판과 블렌더 재질 */\n(function(G){G.SailPrints='+JSON.stringify({n,marks,flags,grain:data.toString('base64')})+';})(window.G=window.G||{});\n');
 console.log(ids.length+'개 문양, 도판 '+Object.keys(flags).length+'개, 결 3종');
})().catch(e=>{console.error(e);process.exitCode=1});
