/* 부대장 그림판의 줄 순서. 그림을 바꿔도 동료와 주인공의 저장 이름은 유지한다. */
(function (G) {
  'use strict';
  var C=G.LandCaptains={};
  var local=C.regions='iberia weurope eeurope russia ottoman persia afghan india thai vietnam china korea japan malay java moluccas wafrica sahel congo ethiopia swahili mexico maya caribbean andes amazon woodland plains pueblo northwest maghreb nile maori polynesia micronesia papua australia'.split(' ');
  var people=C.people='story_mateus story_soyoung story_arslan story_jessica story_adrian monteiro deleon vandermeer samios beaumont weiss laskaris ferraro rosenthal macleod leonardo edison gutenberg newton galileo scheherazade aladdin ali_baba sinbad romeo juliet snow_white cinderella shakespeare anne_hathaway rapunzel sleeping_beauty'.split(' ');
  var looks=C.looks='admiral ganghui armored_navigator sea_dog muscle_swordsman hat_spinner charismatic_admiral battle_vanguard noble_scholar casanova army_officer sky_adventurer blackcoat_captain navigator_f missionary_f excavator_f noble_navigator_f surveyor_f explorer_f hunter_f soldier_f lookout_f white_navigator_f conqueror_f black_hunter_f gold_surveyor_f eng_log tortuga_f ottoman_pilot ste_marie_log lisboa_pilot djerba_f castilla_f newfoundland_f joseon_courier voc_pilot'.split(' ');
  var story={navigator_white:'story_mateus',soyoung:'story_soyoung',arslan:'story_arslan',jessica:'story_jessica',adrian:'story_adrian'};
  var styles={ib:0,ne:1,gr:2,ru:3,tr:4,pe:5,st:6,in:7,se:9,cn:10,kr:11,jp:12,af:16,sw:20,az:21,an:24,na:26,is:30,it:1};
  var female={ib:108,ne:92,gr:51,ru:98,tr:60,pe:60,st:38,in:107,se:38,cn:38,kr:41,jp:38,af:39,sw:39,az:94,an:93,na:95,is:107,it:65};
  C.player=function(s){
    var p=s.player, look=G.Img.heroLook(p);
    if(!(p.generation>1)){
      if(s.song)return 'story_soyoung';
      if(s.arslan)return 'story_arslan';
      if(s.jhook)return 'story_jessica';
      if(s.gold)return 'story_adrian';
      if(s.story)return 'story_mateus';
    }
    if(story[look])return story[look];
    return 'player_'+(looks.includes(look)?look:p.g==='f'?'navigator_f':'admiral');
  };
  C.row=function(id){
    if(!id)return -1;
    var i=people.indexOf(id);
    if(i>=0)return 40+i;
    if(id.indexOf('player_')===0)return 76+Math.max(0,looks.indexOf(id.slice(7)));
    if(G.LAND_CAPTAIN_COLORS[id])return G.LAND_CAPTAIN_COLORS[id][0];
    var d=(G.MATE||{})[id]||{},style=d.style||'ib';
    if(d.g==='f')return female[style]==null?37:female[style];
    if(d.tone==='genius'||d.role==='scholar')return styles[style]>=4&&styles[style]<=12?styles[style]:77;
    return styles[style]==null?37:styles[style];
  };
  C.local=function(u){
    if(u.look==='beast'||u.giant||u.cls==='beast')return -1;
    if(u.side==='me')return 37;
    return Math.max(0,local.indexOf(u.homeland||u.region));
  };
  C.key=function(row){return 'sprites/lw_cap_'+String(Math.floor(row/4)).padStart(2,'0');};
  C.mount=function(u){
    if(u.type!=='cav'&&u.type!=='drg'&&u.cls!=='cav'&&u.cls!=='horsearcher'&&u.cls!=='elephant')return -1;
    return u.ride==='코끼리'||u.cls==='elephant'?3:u.ride==='낙타'?2:u.up?1:0;
  };
})(window.G = window.G || {});
