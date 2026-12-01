/* 도시별 예배처·서당·서고. 여러 종교의 시설은 각자 이름과 그림을 갖는다. */
(function (G) {
  'use strict';
  var F=G.FaithVenues={}, profiles=F.profiles={}, byCity={};
  var sites=[
    ["notredame",14,"노트르담 대성당","bishop",0,0],
    ["sepulchre",120,"성묘 교회","orthodox",0,0],
    ["rockdome",120,"바위의 돔","imam",0,0],
    ["ds_309",120,"통곡의 벽 기도처","rabbi",0,0],
    ["hagiasophia",112,"아야 소피아 모스크","imam",0,0],
    ["suleymaniye",112,"쉴레이마니예 모스크","imam",0,0],
    ["bluemosque",112,"술탄 아흐메트 모스크","imam",0,0],
    ["djenne",95,"젠네 대모스크","westimam",0,0],
    ["sankore",93,"산코레 모스크","westimam",0,0],
    ["askia",94,"가오 아스키아 묘역 모스크","westimam",0,0],
    ["kilwa",105,"킬와 대모스크","swimam",0,0],
    ["delhimosque",145,"델리 자마 마스지드","indimam",0,0],
    ["isfahanmosque",130,"이스파한 샤 모스크","imam",0,0],
    ["umayyad",119,"다마스쿠스 우마이야 모스크","imam",0,0],
    ["ibntulun",79,"이븐 툴룬 모스크","nileimam",0,0],
    ["nabawi",122,"예언자의 모스크","imam",0,0],
    ["kaaba",123,"메카 성원","imam",0,0],
    ["idkah",137,"이드 카 모스크","imam",0,0],
    ["apostolic",33,"성 베드로 대성당","cardinal",1626,0],
    ["sistine",33,"시스티나 성당","prelate",0,0],
    ["smmaggiore",33,"산타 마리아 마조레 대성당","prelate",0,0],
    ["ds_677",33,"판테온 성당","prelate",0,0],
    ["jeronimos",0,"제로니무스 수도원","hieronymite",1502,0],
    ["giralda",7,"세비야 대성당","bishop",0,0],
    ["stmartintours",16,"투르 생마르탱 대성당","canon",0,0],
    ["milanduomo",26,"밀라노 대성당","bishop",0,0],
    ["sanmarco",29,"산 마르코 대성당","canon",0,0],
    ["florenceduomo",30,"피렌체 대성당","canon",0,0],
    ["saintsernin",19,"툴루즈 생세르냉 대성당","canon",0,0],
    ["kyivsophia",61,"키이우 성 소피아 성당","orthodox",0,0],
    ["ds_688",61,"키이우 동굴 수도원","orthodoxmonk",0,0],
    ["stbasil",60,"성 바실리 대성당","orthodox",0,0],
    ["ds_313",6,"코르도바 메스키타 대성당","canon",0,0],
    ["ds_315",47,"쾰른 대성당","canon",0,0],
    ["ds_695",12,"몬세라트 수도원","benedictine",0,0],
    ["stpaulhill",160,"말라카 언덕 교회","missionary",0,1641],
    ["jokhang",139,"조캉 사원","lama",0,0],
    ["dazhao",296,"다자오 사원","lama",0,0],
    ["erdenezuu",144,"에르데네 조 사원","lama",0,0],
    ["kinkakuji",193,"로쿠온지 금각","zen",0,0],
    ["ds_713",192,"호류지","zenjp",0,0],
    ["ds_714",193,"기요미즈데라","zenjp",0,0],
    ["porcelain",178,"난징 대보은사","chinamonk",0,0],
    ["dayanta",184,"다츠언사 대안탑","chinamonk",0,0],
    ["ironpagoda",185,"카이펑 유궈사","chinamonk",0,0],
    ["phrasisanphet",162,"왓 프라 시 산펫","thaimonk",0,0],
    ["vittala",153,"비탈라 사원","hindu",0,1565],
    ["vanmieu",165,"하노이 문묘","confucian",0,0],
    ["jongmyo",190,"종묘 정전","krritual",0,0],
    ["tiantan",188,"천단 제단","cnritual",0,0],
    ["parthenon",72,"아테네 파르테논 모스크","imam",1480,1687],
    ["templomayor",200,"테노치티틀란 대신전","mexica",0,1521],
    ["bulguksa",227,"불국사","krmonk",0,0],
    ["sera",139,"세라 사원","lama",0,0],
    ["drepung",139,"드레풍 사원","lama",0,0],
    ["ganden",139,"간덴 사원","lama",0,0],
    ["ayubuddha",162,"왓 마하탓","thaimonk",0,0],
    ["mahabodhi",355,"마하보디 사원","indmonk",0,0]
  ];
  var roles={"krtemple":"krmonk","jptemple":"jpmonk","vntemple":"vnmonk","intemple":"hindu","inbuddha":"indmonk","inmosque":"indimam","westmosque":"westimam","coastmosque":"swimam","nilemosque":"nileimam","ethchurch":"ethiopian","afchurch":"afpriest","eumosque":"imam","cochinsyn":"rabbi","praguesyn":"rabbi","venicesyn":"rabbi","krschool":"krscholar","krlibrary":"krmaid","krinn":"krtav","cninn":"cntav"};
  var labels={"krtemple":"절","jptemple":"절","vntemple":"절","intemple":"힌두 사원","inbuddha":"불교 사원","inmosque":"모스크","westmosque":"모스크","coastmosque":"모스크","nilemosque":"모스크","ethchurch":"에티오피아 정교회 성당","afchurch":"교회","eumosque":"모스크","cochinsyn":"파라데시 회당","praguesyn":"알트노이 회당","venicesyn":"베네치아 대독일 회당","krschool":"서당","krlibrary":"도서관","krinn":"주막","cninn":"객잔"};
  var clergy={"krmonk":["스님","B"],"jpmonk":["스님","B"],"vnmonk":["스님","B"],"indmonk":["불교 승려","B"],"hindu":["힌두교 사제","H"],"indimam":["이맘","I"],"westimam":["이맘","I"],"swimam":["이맘","I"],"nileimam":["이맘","I"],"ethiopian":["에티오피아 정교회 사제","O"],"afpriest":["가톨릭 사제","C"],"imam":["이맘","I"],"rabbi":["랍비","Y"],"bishop":["주교","C"],"cardinal":["추기경","C"],"orthodox":["정교회 사제","O"],"prelate":["성당 참사회원","C"],"canon":["대성당 참사회원","C"],"hieronymite":["수도원 사제","C"],"benedictine":["수도원장","C"],"orthodoxmonk":["수도사제","O"],"missionary":["교회 사제","C"],"lama":["라마승","B"],"zen":["선승","B"],"zenjp":["법당 스님","B"],"chinamonk":["법사","B"],"thaimonk":["승려","B"],"confucian":["문묘 유관","K"],"krritual":["종묘 제관","K"],"cnritual":["제단 예관","K"],"mexica":["신전 사제","N"],"krscholar":["서당 훈장","K"],"krmaid":["궁녀 사서","K"],"krmedic":["의녀 사서","K"],"krtav":["주모","K"],"cntav":["객잔 주인","K"]};
  sites.forEach(function(r){
    profiles[r[0]]={id:r[0],city:r[1],name:r[2],role:r[3],from:r[4],until:r[5],discovery:r[0]};
    (byCity[r[1]] || (byCity[r[1]]=[])).push(r[0]);
  });
  Object.keys(roles).forEach(function(k){profiles[k]={id:k,name:labels[k],role:roles[k]};});
  profiles.oldpeter={id:'oldpeter',name:'옛 성 베드로 대성당',role:'cardinal',staff:'apostolic',monument:'apostolic'};
  profiles.peterworks={id:'peterworks',name:'재건 중인 성 베드로 대성당',role:'cardinal',staff:'apostolic',monument:'apostolic'};
  function date(){return G.Game && G.Game.state && G.Game.state.date || {y:1480,m:1,d:1};}
  function active(p){
    var d=G.DISC && G.DISC[p.discovery],y=date().y;
    return y>=(p.from||0) && y>=(d && d.built || 0) && (!p.until || y<p.until);
  }
  function joseon(c){return c.style==='kr' && c.id!==315;}
  function viet(c){return c.nation==='대월' || c.id===164 || c.id===165;}
  function africa(c){return c.region===3 || (c.id>=78 && c.id<=85) || c.id===88 || c.id===338 || c.id===339;}
  function ordinary(c){
    if(joseon(c))return 'krtemple';
    if(c.style==='jp')return 'jptemple';
    if(viet(c))return 'vntemple';
    if(c.id===354 || c.id===355)return 'inbuddha';
    if(c.id===110 || c.id===339)return 'ethchurch';
    if(c.id===338 && date().y>=1491)return 'afchurch';
    if(africa(c)){
      if(c.rel==='C' || c.rel==='O')return 'afchurch';
      if(c.rel==='I')return c.style==='sw'?'coastmosque':(c.id<=89 || c.id===111 || c.style==='is')?'nilemosque':'westmosque';
    }
    if(c.rel==='H')return 'intemple';
    if(c.rel==='I')return c.style==='in'?'inmosque':'eumosque';
    return '';
  }
  F.list=function(c){
    if(!c || c.outpost)return [];
    var keys=(byCity[c.id]||[]).filter(function(k){return active(profiles[k]);});
    var base=ordinary(c),y=date().y;
    if(c.id===33 && y<1626)keys.unshift(y<1506?'oldpeter':'peterworks');
    if(base && (!keys.length || !keys.some(function(k){return clergy[profiles[k].role][1]===clergy[roles[base]][1];})))keys.unshift(base);
    if(c.id===154 && y>=1568)keys.push('cochinsyn');
    if(c.id===53)keys.push('praguesyn');
    if(c.id===29 && y>=1528)keys.push('venicesyn');
    return keys.map(function(k){return profiles[k];});
  };
  F.place=function(kind,c,arg){
    if(!c)return null;
    if(kind==='church'){
      if(arg==='localchurch')return null;
      if(arg && profiles[arg])return F.list(c).find(function(p){return p.id===arg;}) || null;
      return F.list(c)[0]||null;
    }
    var key=kind==='guild' && joseon(c)?'krschool':kind==='library' && joseon(c)?'krlibrary':kind==='tavern' && joseon(c)?'krinn':kind==='tavern' && c.style==='cn' && !viet(c)?'cninn':'';
    return profiles[key]||null;
  };
  F.name=function(kind,c,arg,base){var p=F.place(kind,c,arg);return p?p.name:base;};
  F.icon=function(p){var f=clergy[p.role][1];return f==='I'?'mosque':f==='C'||f==='O'?'church':f==='Y'?'book':'temple';};
  F.faith=function(p){return clergy[p.role][1];};
  F.religion=function(p){return {C:'가톨릭',O:p.role==='ethiopian'?'에티오피아 정교회':'정교회',K:'유교',N:'전통 신앙',I:'이슬람교',Y:'유대교',H:'힌두교',B:'불교'}[clergy[p.role][1]];};
  F.art=function(side,kind,c,arg){
    var p=F.place(kind,c,arg);if(!p)return null;
    if(p.id==='sistine' && side==='interiors'){
      var y=date().y;
      if(y>=1541)return 'interiors/faith/sistine1541';
      if(y>=1512)return 'interiors/faith/sistine1512';
    }
    if(p.id==='eumosque' && ![132,133,134,135,136,137,138,140,141,142,349,350,351].includes(c.id))return null;
    var key=side+'/faith/'+p.id;
    if(side==='exteriors' && p.discovery && G.IMAGE_FILES && !G.IMAGE_FILES[key]){
      var landmark='landmarks/'+p.discovery;
      if(G.IMAGE_FILES[landmark])return landmark;
    }
    return key;
  };
  F.speaker=function(id,c,arg){
    var kind={priest:'church',librarian:'library',guildmaster:'guild',tavernkeeper:'tavern'}[id];
    if(!kind)return null;
    var scene=G.Scenes && G.Scenes.city,cur=scene && scene.current && scene.current();
    if(id==='librarian' && cur && cur.kind==='guild' && scene.city()===c)kind='guild';
    var p=F.place(kind,c,arg);if(!p)return null;
    var key=p.staff||p.id,title=clergy[p.role][0],d=date();
    if(['krtemple','jptemple','vntemple'].indexOf(key)>=0 && (c.id+(d.m||1))%2===0){key+='_elder';title='노승';}
    if(key==='krlibrary' && (c.id+(d.m||1))%2===1){key+='_medic';title='의녀 사서';}
    if(key==='notredame' && ((d.y>=1588 && d.y<1598)||(d.y>=1618 && d.y<1622))){key='pariscardinal';title='추기경';}
    if(key==='notredame' && d.y>=1622)title='파리 대주교';
    return {id:key,title:title,art:'portraits/npc/faith/'+key};
  };
  F.currentArg=function(c){var city=G.Scenes && G.Scenes.city,cur=city && city.current && city.current();return cur && cur.kind==='church' && city.city()===c?cur.arg:null;};
})(window.G = window.G || {});
