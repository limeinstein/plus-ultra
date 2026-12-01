/* 지역 왕궁, 궁정 인사, 수도 이전. 기존 군주 자리 번호와 항해일지의 계약은 그대로 이어진다. */
(function (G) {
  'use strict';
  var H = G.CourtHistory, courts = G.REGIONAL_COURTS, placeNames = G.REGIONAL_PALACE_NAMES;
  var palaces = G.RegionalPalaces = {}, sites = {};

  // 내륙 왕도도 성문과 육로의 실제 도시다. 기존 지도·저장의 번호 뒤에 고정 번호를 붙인다.
  function town(id, name, lon, lat, model, founded, owners) {
    var ref = G.CITY_DATA[model];
    G.CITY_DATA[id] = {id:id, name:name, lon:lon, lat:lat, port:0, region:ref.region,
      lang:ref.lang, rel:ref.rel, size:2, style:ref.style, nation:owners[0][1],
      founded:founded, flags:'', goods:ref.goods.slice()};
    G.DOMINION[id] = owners;
  }
  town(338,'음반자콩고',14.247,-6.267,100,0,[[1480,'콩고 왕국']]);
  town(339,'곤다르',37.468,12.608,110,1636,[[1636,'에티오피아']]);
  town(340,'아그라',78.033,27.180,145,0,[[1480,'델리 술탄국'],[1526,'무굴 제국',5],[1540,'수르 왕조',5],[1556,'무굴 제국']]);
  town(341,'파테푸르 시크리',77.666,27.094,145,1571,[[1571,'무굴 제국']]);
  town(342,'하이데라바드',78.475,17.362,156,1591,[[1591,'골콘다 술탄국'],[1687,'무굴 제국',9]]);
  town(343,'빌카밤바',-73.205,-12.911,223,1537,[[1537,'신잉카국'],[1572,'에스파냐',6]]);
  town(344,'카하마르카',-78.513,-7.162,223,0,[[1480,'잉카 제국'],[1532,'에스파냐',11]]);
  town(345,'참파네르',73.537,22.486,147,0,[[1480,'구자라트 술탄국'],[1535,'무굴 제국'],[1536,'구자라트 술탄국'],[1573,'무굴 제국']]);
  town(346,'페누콘다',77.595,14.083,153,0,[[1480,'비자야나가르 제국'],[1652,'비자푸르 술탄국']]);
  town(347,'찬드라기리',79.320,13.583,153,0,[[1480,'비자야나가르 제국'],[1646,'골콘다 술탄국']]);
  town(348,'벨로르',79.130,12.920,153,0,[[1480,'비자야나가르 제국'],[1647,'비자푸르 술탄국'],[1678,'마라타 왕국']]);
  town(349,'부하라',64.411,39.777,132,0,[[1480,'티무르 왕조'],[1500,'부하라 칸국']]);
  town(350,'야르칸드',77.242,38.415,137,0,[[1480,'모굴리스탄'],[1514,'야르칸드 칸국'],[1680,'준가르 칸국']]);
  town(351,'튀르키스탄',68.271,43.297,133,0,[[1480,'티무르 왕조'],[1500,'부하라 칸국'],[1598,'카자흐 칸국']]);
  town(352,'에밀강 본영',83.63,46.58,311,1634,[[1634,'준가르 칸국']]);
  town(353,'코다',65.55,62.46,142,0,[[1480,'코다 공국'],[1643,'러시아 차르국']]);
  town(354,'레',77.581,34.166,139,0,[[1480,'라다크 왕국']]);
  town(355,'보드가야',84.991,24.696,145,0,[[1480,'자운푸르 술탄국'],[1495,'델리 술탄국'],[1529,'무굴 제국'],[1540,'수르 왕조'],[1574,'무굴 제국']]);
  G.CITY_DATA[353].rel='N';
  G.CITY_DATA[354].rel=G.CITY_DATA[355].rel='B';
  G.CITY_DATA[355].style='in';

  function stamp(n) { return n < 10000 ? n * 10000 + 101 : n < 1000000 ? n * 100 + 1 : n; }
  function gameTime(n) {
    n = stamp(n);
    return H.time({y:Math.floor(n / 10000), m:Math.floor(n / 100) % 100, d:n % 100});
  }
  function dateNum(date) {
    date = date || (G.Game && G.Game.state && G.Game.state.date);
    return date ? date.y * 10000 + (date.m || 1) * 100 + (date.d || 1) : 14800101;
  }
  function location(d, date) {
    var day = dateNum(date), moves = d.locations, here = moves[0];
    for (var i = 1; i < moves.length && stamp(moves[i][0]) <= day; i++) here = moves[i];
    return here;
  }
  function watch(n, sp) {
    var day = stamp(n), list = H.changes[day] || (H.changes[day] = []);
    if (list.indexOf(sp) < 0) list.push(sp);
  }
  function publish(sp) {
    if (!G.SPONSOR[sp.id]) G.SPONSORS.push(sp);
    G.SPONSOR[sp.id] = sp;
  }
  function identityKey(id, r) { return id + '_' + r[2]; }
  function bindCity(sp, d) {
    Object.defineProperty(sp,'city',{enumerable:true,configurable:true,get:function () {
      var city=location(d)[1], s=G.Game && G.Game.state;
      // 함락 뒤 옛 테노치티틀란은 지도에서 사라진다. 기존 계약의 시종은 같은 자리의 멕시코에서 만난다.
      if(city===200 && dateNum()>=15210813 && s && s.contract && s.contract.sponsor===sp.id)return 201;
      return city;
    }});
  }
  function ranges(rows) {
    var out=[];
    rows.forEach(function(r){
      var last=out[out.length-1];
      if (last && stamp(last[1]) === stamp(r[0])) last[1]=r[1];
      else out.push([r[0],r[1]]);
    });
    return out;
  }
  function register(id) {
    var d = courts[id], ref = G.CITY_DATA[d.locations[0][1]];
    var king = G.SPONSOR[id] || { id:id, type:'king', bld:'palace', lang:ref.lang, rel:ref.rel,
      pw:4, wealth:4, taste:['geo','trade','people'] };
    var former = king.holders || [];
    var migrated = {};
    king.title=d.title; king.regionalCourt=id; king.regionalRuler=true;
    if(d.honor)king.honor=d.honor;
    if (id === 'powhatan_chief') king.honor='대추장님';
    king.holders=d.reigns.map(function(r){
      var key=identityKey(id,r), sex=r[4] || (r[3].indexOf('여왕')>=0 ? 'f' : 'm');
      var h=[gameTime(r[0]),gameTime(r[1]),r[3],'regional/'+key,id==='in_zamorin'?'g':'x',sex];
      var old=former.find(function(p){ return p[0]<h[1] && h[0]<p[1] && p[2].replace(/\s/g,'')===h[2].replace(/\s/g,''); });
      if(old){var tag=id+':'+old[0]+':'+old[2];if(!migrated[tag]){h[7]=tag;migrated[tag]=true;}}
      watch(r[0],king); watch(r[1],king);
      return h;
    });
    bindCity(king,d);
    Object.defineProperty(king,'place',{enumerable:true,configurable:true,get:function(){
      if(id==='az_king' && king.city===201)return '옛 왕실 연락처';
      var here=location(d);return here[3] || placeNames[here[2]];
    }});
    d.locations.forEach(function(m){sites[m[1]]=true;});
    publish(king);
    if (G.RULERS && G.RULERS[id]) G.RULERS[id]=king.holders;
    var open=ranges(d.reigns);
    d.advisers.forEach(function(a,i){
      var key=id+'_court'+(i+1);
      var sp={id:key,type:a[0],title:a[1],place:a[2],bld:'mansion',regionalCourt:id,lang:ref.lang,rel:ref.rel,
        pw:2,wealth:a[0]==='merchant'?4:3,taste:a[0]==='merchant'?['trade','geo','treasure']:a[0]==='scholar'?['art','ruin','people']:['geo','art','people']};
      if(d.localVenues)sp.localVenue=d.localVenues[a[0]==='merchant'?1:0];
      sp.holders=(a[4] || open).map(function(w){
        watch(w[0],sp);watch(w[1],sp);
        return [gameTime(w[0]),gameTime(w[1]),a[1],'regional/'+key,'g',a[3]];
      });
      bindCity(sp,d);publish(sp);
    });
  }
  palaces.venue=function(sp){return location(courts[sp.regionalCourt])[2];};
  palaces.site=function(city){return !!sites[city.id];};
  var nationalSeats={
    '델리 술탄국':'in_delhi','무굴 제국':'in_delhi','수르 왕조':'in_delhi','헤무 정권':'in_delhi',
    '구자라트 술탄국':'in_gujarat','비자야나가르 제국':'in_vijaya','캘리컷 왕국':'in_zamorin',
    '칼리컷 왕국':'in_zamorin','비자푸르 술탄국':'deccan_bijapur','골콘다 술탄국':'deccan_golconda',
    '말라카 술탄국':'my_malacca','아유타야 왕국':'th_king','아체 술탄국':'aceh_sultan',
    '테르나테 술탄국':'ternate_sultan','송가이 제국':'songhai_askia','콩고 왕국':'kongo_mani',
    '에티오피아':'gondar_emperor','아즈텍 제국':'az_king','잉카 제국':'in_inca','신잉카국':'in_inca','포와탄 연맹':'powhatan_chief'
  };
  palaces.nationalLeader=function(nation,date){
    var id=nationalSeats[nation], def=courts[id];
    if(!def)return null;
    var day=dateNum(date), row=def.reigns.find(function(r){return stamp(r[0])<=day && day<stamp(r[1]);});
    if(!row)return null;
    if(id==='in_delhi'){
      var house = ['bahlul','sikandar','ibrahim'].indexOf(row[2])>=0 ? '델리 술탄국'
        : ['shershah','islamsur','adilsur','sikandarsur'].indexOf(row[2])>=0 ? '수르 왕조'
        : row[2]==='hemu' ? '헤무 정권' : '무굴 제국';
      // 헤무가 델리를 점유한 동안에도 아크바르는 무굴 영토의 황제다.
      if(nation==='무굴 제국' && row[2]==='hemu')return {name:'아크바르',title:'황제',text:'황제 아크바르'};
      if(house!==nation)return null;
    }
    if(id==='in_inca' && (nation==='신잉카국') !== (day>=15370101))return null;
    var title=G.NATION_TITLES[nation] || def.title;
    return {name:row[3],title:title,text:row[3]};
  };
  palaces.displaced=function(sp,date){
    var s=G.Game && G.Game.state;
    if(!s || !s.conquests || !sp.regionalCourt)return false;
    var city=location(courts[sp.regionalCourt],date)[1], holding=s.conquests[city];
    if(!holding)return false;
    var day=dateNum(date), since=holding.date && (typeof holding.date==='number'?holding.date:dateNum(holding.date));
    if(since && day<since)return false;
    var historical=G.Dominion && G.Dominion.ownerAt(city,Math.floor(day/10000),Math.floor(day/100)%100);
    return !!historical && holding.owner!==historical;
  };
  Object.keys(courts).forEach(function(id){
    if(courts[id].nation)nationalSeats[courts[id].nation]=id;
    register(id);
  });
})(window.G = window.G || {});
