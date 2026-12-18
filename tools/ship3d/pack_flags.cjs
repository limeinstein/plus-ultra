/* 제공 도판에서 돛에 쓸 색과 윤곽을 읽는다. 바탕과 문양은 염색할 수 있도록 따로 둔다.
   원판은 건드리지 않는다. 게임에서는 그림 파일을 기다리지 않고 문양을 그릴 수 있다. */
'use strict';
const path=require('node:path'),sharp=require('sharp');
const source=path.resolve(__dirname,'../../art_sources/fleet-20261218/flags');
function rgb(color){return [0,2,4].map(i=>parseInt(color.slice(i,i+2),16));}
async function plate(name,colors,width,crop,mono=false){
 const im=sharp(path.join(source,name+'.png'));
 if(crop)im.extract({left:crop[0],top:crop[1],width:crop[2],height:crop[3]});
 if(width)im.resize({width});
 const {data,info}=await im.ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const palette=colors.map(rgb),inks=colors.map((c,i)=>[i,i,0]);
 // 경계에서 바탕·주색·보조색이 섞인 부분도 염료에 따라 함께 변한다.
 for(let i=1;i<colors.length;i++)for(let j=0;j<i;j++){
  for(const step of (i===1?[1,2,3,4,5,6,7]:[2,4,6])){
   if(inks.length>=32)break;
   palette.push(palette[i].map((x,k)=>(x*step+palette[j][k]*(8-step))/8));
   inks.push([j,i,step]);
  }
 }
 const bytes=[],n=info.width*info.height,ids=new Uint8Array(n);
 for(let i=0;i<n;i++){
  const a=data[i*4+3]/255;
  if(mono){const level=Math.round(8*a*(name==='kiri'?1-data[4*i]/255:1));ids[i]=level===8?1:level?level+1:0;continue;}
  const r=data[i*4]*a+palette[0][0]*(1-a),g=data[i*4+1]*a+palette[0][1]*(1-a),b=data[i*4+2]*a+palette[0][2]*(1-a);
  let err=Infinity;
  for(let j=0;j<palette.length;j++){
   const p=palette[j],d=(r-p[0])**2+(g-p[1])**2+(b-p[2])**2;
   if(d<err){ids[i]=j;err=d;if(d===0)break;}
  }
 }
 for(let i=0;i<n;){
  let end=i+1;while(end<n&&end-i<263&&ids[end]===ids[i])end++;
  const len=end-i;bytes.push((ids[i]<<3)|Math.min(7,len-1));if(len>=8)bytes.push(len-8);
  i=end;
 }
 return {w:info.width,h:info.height,colors:colors.slice(2),inks,rows:Buffer.from(bytes).toString('base64')};
}
module.exports=async function(){
 const flags={
  papal:await plate('papal',['ffffff','ffbd03','bfbfbf','bb0d0d','7b5721','f9e58a','117262','1b478e'],308,[251,105,298,390]),
  toyotomi:await plate('toyotomi',['ffffff','000000'],384,null,true),
  qing:await plate('qing',['fecd21','00386a','ffffff','e6170f','09866c','0a1619'],512),
  spain:await plate('spain',['ffffff','d9171a'],512),
  habsburg:await plate('habsburg',['ffcc1e','090808','ac1521','e0c795','fff8ee','5e341b','30302d'],512),
  europe:await plate('europe',['002366','ffee36','ffcc00','b5a922','fff9ba','da3725','52b8eb','7d6425'],512,[104,61,1692,1178]),
  tokugawa:await plate('tokugawa',['ffffff','003400'],null,null,true)
 };
 const countries={eu:['003399','ffcc00'],jp:['ffffff','bc002d'],dk:['c8102e','ffffff'],se:['005293','fecb00'],
  nl:['ffffff','ae1c28','21468b'],fr:['ffffff','002654','ce1126'],gb:['012169','c8102e','ffffff']};
 for(const [code,colors] of Object.entries(countries))flags[code]=await plate('../flagcdn/'+code,colors,480);
 // 표 제목·이름·구분선을 빼고 원래 표의 왼쪽부터 한 줄에 네 문양을 읽는다.
 const x=[1,95,190,285,379],y=[21,122,223];
 for(let i=0;i<12;i++){
  const left=x[i%4],top=y[Math.floor(i/4)];
  flags['kiri'+i]=await plate('kiri',['ffffff','000000'],null,[left,top,x[i%4+1]-left-2,76],true);
 }
 return flags;
};
