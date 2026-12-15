/* 도시에서 뽑은 선원 비율과 실제 대열 배정, 저장 후 재개를 확인한다. */
'use strict';
const assert = require('node:assert/strict'), vm = require('node:vm');
const fs = require('node:fs'), path = require('node:path');
const state = { player:{home:0,gold:1000}, fleet:{crew:20,discipline:80}, loc:{mode:'city',city:0} };
let target = 0;
const G = {
  Game:{state,refreshHud(){}}, BALANCE:{fleetSize:5}, Scenes:{city:{B:{}}},
  UI:{number:async()=>target, toast(){},confirm:async()=>true}, U:{num:String},
  R:{hireCost:()=>5,crewMin:()=>1,crewMax:()=>150}
};
const env = vm.createContext({window:{G}});
for (const name of ['data/seafx','data/cities','systems/creworigins','art/expedition_formation','city/harbor']) {
  const file=path.resolve(__dirname,'../js/'+name+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),env,{filename:file});
}
const O=G.CrewOrigins, H=G.Scenes.city.B.harbor;
const port=r=>G.CITY_DATA.find(c=>c.port&&c.region===r);
const list=heroGender=>O.roster({heroGender},4).join(',');
const mix=()=>[O.mix(state).east,O.mix(state).west,O.mix(state).africa];
const hire=async (r,n)=>{target=n;await H.crew(port(r));};
(async()=>{
  assert.deepEqual(mix(),[0,1,0]);
  assert(!('crewOrigins' in state.fleet),'이전 일지는 읽는 것만으로 고치지 않는다');
  await hire(6,40);
  state.loc.via='land';state.landReturn={party:10};
  await hire(3,60);
  assert.equal(state.landReturn.party,30);
  assert.equal(state.player.gold,800);
  assert.equal(list('f'),'captain_f,east_m,west_m,africa_f');
  assert.equal(list('m'),'captain_m,east_m,west_m,africa_f');
  assert.deepEqual(mix(),[1/3,1/3,1/3]);
  state.fleet=JSON.parse(JSON.stringify(state.fleet));
  assert.equal(list('f'),'captain_f,east_m,west_m,africa_f');
  state.loc.via='sea';
  await hire(0,30);
  await hire(9,60);
  assert.deepEqual(mix(),[2/3,1/6,1/6]);
  assert.equal(list('f'),'captain_f,east_m,west_m,east_f');
  assert.equal(O.slots({west:70,east:0,africa:30},3).join(','),'west,africa,west');
  for (const [region,group] of [[3,'africa'],[6,'east'],[0,'west']]){
    await hire(0,0);
    await hire(region,10);
    assert.equal(list('f'),['captain_f',group+'_m',group+'_m',group+'_f'].join(','));
  }
  state.loc={mode:'sea',lon:port(3).lon,lat:port(3).lat};
  state.fleet.crew+=20;O.join(state,20);
  assert.deepEqual(mix(),[0,1/3,2/3]);
  assert.equal(list('m'),'captain_m,africa_m,west_m,africa_f');
  const old=JSON.stringify(state.fleet);
  await hire(0,null);O.join(state,0);
  assert.equal(JSON.stringify(state.fleet),old);
  delete state.fleet.crewOrigins;state.player.home=port(9).id;
  assert.deepEqual(mix(),[1,0,0]);
  assert.equal(O.roster({},1).join(','),'captain_m');
  for (const c of G.CITY_DATA) assert(G.FX.party.voyagers.regions[c.region],c.name);
  console.log('통과 — 항구·육상 모집, 인원 감소·재모집·구조, 저장과 재개, 남녀 제독과 세 지역 대원 배정');
})().catch(e=>{console.error(e);process.exitCode=1;});
