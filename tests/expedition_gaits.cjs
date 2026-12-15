/* 대원별 보폭·피로·도하와 짐승에 따른 발자국. 화면 갱신 횟수나 배율로 인원과 원화의 기준 키가 바뀌지 않는다. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const box = vm.createContext({window:{G:{}}});
for (const name of ['data/seafx','data/mounts','art/expedition_formation','art/expedition_pose','art/expedition_tracks']) {
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js',name+'.js'),'utf8'),box);
}
const G = box.window.G, F = G.ExpeditionFormation, fx = G.FX.party;
const water = {immersion:.72, shorePx:42, flow:[.8,-.6], effort:.68};
const kinds = Object.keys(fx.march);
assert.deepEqual(kinds.sort(), Object.keys(G.MOUNTS).map(id => F.variant({mount:{id}})).concat('camel2','oxwagon').sort());
function sample(kind,terrain='grass',grade=0,wet=null,fatigue=0,fast=false) {
  const m = F.motion({},kind,terrain,grade,wet,fatigue,true,fast?140:35,false,1/30);
  const it = {kind,motion:m,heading:0,water:wet,moving:true,index:1,speed:fast?140:35,
    onFoot:['foot','porter'].includes(kind),rigid:['wagon','oxwagon','reindeer'].includes(kind),
    direction:2,gait:m.running?'run':'walk',phase:.34};
  G.ExpeditionPose.prepare(it,{t:1},fx.size);
  return it;
}
for (const kind of kinds) {
  const walk=sample(kind), run=sample(kind,'grass',0,null,0,true);
  const up=sample(kind,'mountain',.85,null,0,true), down=sample(kind,'mountain',-.85);
  const tired=sample(kind,'grass',0,null,92,true), wet=sample(kind,'river',0,water,0,true);
  assert.equal(walk.gait,'walk'); assert.equal(run.gait,'run');
  assert.equal(up.activity,'climb'); assert.equal(down.activity,'descent');
  assert.equal(wet.activity,'ford'); assert.equal(tired.activity,'tired');
  assert(up.pose.angle*down.pose.angle<0,kind+' 경사 방향 전환');
  assert(Math.abs(wet.sink-water.immersion*fx.march[kind].sink*fx.size)<1e-8);
  assert(run.motion.stride>walk.motion.stride && tired.motion.stride<walk.motion.stride);
  for(const it of [up,down,tired,wet]) {
    assert.equal(it.gait,'walk'); assert.equal(it.pose.size,fx.size); assert.equal(it.heightScale,1);
    assert(it.motion.hz<walk.motion.hz && it.motion.stride<walk.motion.stride);
  }
  for (const terrain of G.MOUNT_TERR) {
    const m=sample(kind,terrain).motion;
    assert(m.value>=0 && m.value<=1 && m.stride>0);
    assert(Math.abs(30*F.advance(m,2,1/30)-60*F.advance(m,1,1/60))<1e-8);
  }
  const state={root:{x:0,y:0}}, u={cache:{formation:state},pts:[[0,0]],follow:{zoom:1},t:0};
  const it={...walk,role:kind,worldY:0};
  for(let i=0;i<=12;i++){
    it.worldX=walk.motion.stride*i/8;it.phase=i/8;u.t=i/30;
    G.ExpeditionTracks.update(u,[it],1);
  }
  const marks=state.tracks.length;
  assert(marks>0); assert(state.tracks.every(t=>t.terrain==='grass'));
  if (walk.rigid) assert(state.tracks.some(t=>t.type===(kind==='reindeer'?'runner':'wheel')));
  u.wadeAt=()=>water; it.worldX+=20; it.phase+=.5;
  G.ExpeditionTracks.update(u,[it],1); assert.equal(state.tracks.length,marks);
}
assert(sample('camel','desert').motion.value<sample('horse','desert').motion.value);
assert(sample('elephant','jungle').motion.value<sample('wagon','jungle').motion.value);
assert(sample('llama','mountain').motion.value<sample('donkey','mountain').motion.value);
assert(sample('reindeer','snow').motion.value<sample('reindeer','desert').motion.value);
const u={mount:{id:'horse',n:1},party:4,pts:[[0,0]],follow:{x:0,y:0,zoom:1},moving:true,t:1,cache:{},
  wadeAt:x=>x<-100?water:null,
  readGround:(v,k,x,y,h,dt,moving,speed,w)=>F.motion(v,k,x<0?'jungle':'grass',0,w,0,moving,speed,true,dt)};
let group=F.follow(u,{phase:0,heading:0},1);
assert(group.slice(1).every(it=>it.gait==='idle'),'출발할 때 후미는 제자리에서 기다린다');
for(let f=1;f<=39;f++){
  u.t+=1/60; u.follow.x=f;
  group=F.follow(u,{phase:f/60,heading:0},1);
}
assert.equal(group[0].gait,'run'); assert.equal(group[0].motion.profile,fx.march.horse);
assert(group.slice(1).every(it=>it.gait==='walk' && it.motion.profile===fx.march.foot));
assert(!group[0].water && group[3].water);
console.log('통과 — 이동 12종 · 지형 9종 · 오르내리기 · 피로 · 도하 · 걸음과 자국 · 30/60fps · 말 한 필과 도보 혼합');
