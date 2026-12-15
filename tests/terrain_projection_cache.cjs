/* 항해에서 계속 바뀌는 물보라의 좌표와 해안·산지의 투영 높이, 장시간 보관량을 확인한다. */
'use strict';
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
global.window = global;
const G = global.G = {unpackB64:s=>new Uint8Array(zlib.inflateSync(Buffer.from(s,'base64')))};
for(const name of ['data/base','data/ships','data/seafx','data/world_data','data/terrain_detail','data/terrain_patches',
  'data/waterway_geometry','data/waterways','data/cities','world/geo','world/terrain']) require('../js/'+name+'.js');
G.Game={state:{day:1,date:{y:1480,m:5,d:15},loc:{mount:{id:'walk',n:0}},fleet:{ships:[]}}};
G.Geo.init();
const T=G.Terrain, fx=G.FX.terrainWorld;
assert(T.ready && fx.enabled);
// 해안까지의 거리를 항상 끝까지 계산한 값이 기준이다.
function reference(lon,lat) {
  const s=G.Geo.sdf(lon,lat)/(4096/360);
  if(s<=fx.reliefShoreStart)return 0;
  const cell=fx.reliefCell, x=Math.floor(lon/cell)*cell, y=Math.floor(lat/cell)*cell;
  const a=(lon-x)/cell,b=(lat-y)/cell;
  const h=(T.coarseHeight(x,y)*(1-a)+T.coarseHeight(x+cell,y)*a)*(1-b)
          +(T.coarseHeight(x,y+cell)*(1-a)+T.coarseHeight(x+cell,y+cell)*a)*b;
  return Math.min(fx.reliefMax,Math.max(0,h-fx.reliefBase)*fx.reliefLift,Math.max(0,s-fx.reliefShoreStart)*fx.reliefShoreSlope);
}
const out={};
T.invalidateProjection();
for(let i=0;i<200000;i++)assert.equal(T.lift(-28+i/100000,33),0);
out.ocean=T.projectionSize();
T.invalidateProjection();
let checked=0,positive=0,peak=0;
function check(x,y){
  const h=reference(x,y);
  assert.equal(T.lift(x,y),h);
  assert.equal(T.lift(x,y),h);
  checked++; if(h>0)positive++;
  peak=Math.max(peak,T.projectionSize());
}
// 경도 경계, 리스본 해안, 알프스와 내륙 호수.
for(let i=0;i<50000;i++)check(-180.5+361*(i%500)/499,-84+168*Math.floor(i/500)/99);
for(const [x,y] of [[-9.48,38.68],[8.1,46.5],[103.9,13]]) {
  for(let i=0;i<40000;i++)check(x+i/100000,y);
}
out.checked=checked; out.positive=positive; out.peak=peak;
console.log(JSON.stringify(out));
assert.equal(out.ocean,0,'먼바다의 높이 0은 보관하지 않는다');
assert(positive>0 && peak>0 && peak<=fx.projectionKeep,'해안과 산지 모두 보관 한도를 지킨다');
T.invalidateProjection();
assert.equal(T.projectionSize(),0);
