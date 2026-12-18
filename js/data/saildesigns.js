/* 깃발·문장·유물·지역을 구분한다. 기존 일지에 기록된 도안 번호는 그대로 쓴다. */
(function(G){'use strict';
  G.SAIL_SHAPES=[
    {id:'native',name:'선종 고유 범장',kind:null,desc:'이 배에 처음 달린 돛 모양과 구성을 복원합니다.'},
    {id:'sq',name:'사각돛',kind:'sq',desc:'가로 활대에 펼친 돛 · 순풍에 유리'},
    {id:'lat',name:'라틴 삼각돛',kind:'lat',desc:'긴 대각선 활대의 삼각돛 · 옆바람·맞바람에 유리'},
    {id:'gaff',name:'사다리꼴 종범장',kind:'lat',desc:'위·아래 활대로 세로로 펼친 돛 · 삼각돛 성능 계열'},
    {id:'bat',name:'대나무 살돛',kind:'bat',desc:'가로 돛살을 넣은 접이식 돛 · 여러 바람에 무난'},
    {id:'tanja',name:'기울어진 탄자돛',kind:'lat',desc:'위·아래 활대 사이의 기울어진 사각돛 · 삼각돛 성능 계열'}
  ];
  G.SAIL_DESIGN_GROUPS={plain:'단색·줄무늬',nation:'국가',royal:'왕실·황실',noble:'귀족·가문',pirate:'해적'};
  var all=G.SAIL_DESIGNS=[],map=G.SAIL_DESIGN={},covered={};
  function add(id,name,group,pattern,motif,ink,field,extra){var d=Object.assign({id:id,name:name,group:group,pattern:pattern,motif:motif,ink:ink||'#ad302c',field:field||null,note:'시대 상징을 간략화한 게임용 돛 장식'},extra||{});all.push(d);map[id]=d;return d;}
  add('plain','단색 천','plain','plain',null);
  add('stripes','세로 줄무늬','plain','stripes',null);
  add('bands','가로 줄무늬','plain','bands',null);
  add('saltire','사선 십자','plain','saltire',null);
  add('diamonds','마름모 띠','plain','diamonds',null);
  function nation(code,name,pattern,motif,ink,field,names){add('nation_'+code,name,'nation',pattern,motif,ink,field);(names||[name.split(' — ')[0]]).forEach(function(n){covered[n]=true;});}
  // 현대 깃발은 돛 장식만 추가한다. 시대별 영유권이나 항구 소속에는 관여하지 않는다.
  flag('nation_allies','nation','연합국 — 네 가지 자유의 기','allies','#ffffff','#e60000','1943년 연합국을 상징한 비공식 기입니다. 흰 바탕에 빨간 세로 막대 네 개를 놓았습니다.');
  flag('nation_eu','nation','유럽연합 — 유로 깃발','eu','#003399','#ffcc00','유럽기(EU)입니다. 파란 바탕에 금빛 별 열두 개를 모두 위로 세워 원을 이룹니다.');
  covered['8개국 연합군']=true;
  nation('portugal','포르투갈 — 그리스도 기사단 십자','emblem','christ','#b62c2a',null,['포르투갈']);
  nation('spain','에스파냐 — 부르고뉴 십자','saltire','ragged','#ad2529',null,['에스파냐']);
  nation('castile','카스티야 — 성채','emblem','castle','#d7ae46','#a52b30',['카스티야']);
  nation('aragon','아라곤 — 네 붉은 기둥','fourbars',null,'#ae2c30','#e3bf59',['아라곤']);
  nation('england','잉글랜드 — 성 조지 십자','cross',null,'#ac2d32',null,['잉글랜드','영국']);
  nation('scotland','스코틀랜드 — 성 안드레아 십자','saltire',null,'#eee4c9','#31568b',['스코틀랜드']);
  nation('france','프랑스 — 세 백합','emblem','lilies','#e4bf53','#294d86',['프랑스']);
  nation('dutch','네덜란드 — 오렌지·흰색·푸른색 띠','tricolor',null,'#c47c40','#315a87',['네덜란드']);
  nation('denmark','덴마크 — 흰 십자','cross',null,'#eee5cd','#aa3038',['덴마크']);
  nation('sweden','스웨덴 — 금빛 십자','cross',null,'#d8b24c','#315887',['스웨덴']);
  nation('venice','베네치아 — 날개 달린 사자','emblem','winglion','#ddbb62','#973633',['베네치아']);
  nation('genoa','제노바 — 붉은 십자','cross',null,'#ac2d32',null,['제노바']);
  nation('papal','교황령 — 교차한 열쇠','emblem','keys','#c7a451',null,['교황령']);
  nation('russia','러시아 — 쌍두독수리','emblem','doubleeagle','#40332b','#d0ac58',['러시아','모스크바 대공국']);
  nation('poland','폴란드 — 흰 독수리','emblem','eagle','#eee5cf','#a62d37',['폴란드']);
  nation('joseon','조선 — 태극 표장','emblem','taeguk','#ae383a',null,['조선']);
  nation('ming','명 — 일월 표장','emblem','sunmoon','#d6ac48','#9f3030',['명','남명']);
  nation('qing','청 — 용 표장','emblem','dragon','#355b79','#d2ad4b',['청','후금']);
  nation('japan','일본 — 붉은 해','emblem','sun','#b33632',null,['일본']);
  nation('ottoman','오스만 제국 — 초승달 표장','emblem','crescent','#e7d8b2','#416654',['오스만 제국']);
  function royal(id,name,motif,field,ink,extra){return add('royal_'+id,name,'royal','shield',motif,ink||'#d6b35c',field,extra);}
  royal('avis','아비스 왕가 — 포르투갈 방패','portugal','#a73232','#e7d9b1');
  royal('braganza','브라간사 왕가 — 왕관과 포르투갈 방패','portugal','#315d54','#e7d9b1',{crown:true});
  royal('habsburg','합스부르크 왕가 — 쌍두독수리','doubleeagle','#d6b456','#352e2b',{crown:true});
  royal('bourbon','부르봉 왕가 — 세 백합','lilies','#2c4f86','#e5bd50',{crown:true});
  royal('tudor','튜더 왕가 — 겹장미','rose','#a03335','#e9d8ac',{crown:true});
  royal('stuart','스튜어트 왕가 — 사자와 백합 분할 방패','quartered','#9f3134','#e4ba51',{crown:true});
  royal('oldenburg','올덴부르크 왕가 — 붉은 가로띠','twobars','#d8b45c','#b53534',{crown:true});
  royal('vasa','바사 왕가 — 곡식단','sheaf','#315889','#e3bd58',{crown:true});
  royal('romanov','로마노프 왕가 — 쌍두독수리','doubleeagle','#d3b255','#342e2c',{crown:true});
  royal('joseon','조선 왕실 — 용보','dragon','#a23135','#d8b354',{crown:true,note:'오조룡보를 참고한 원형 용 장식. 왕실 의복의 문양을 돛용으로 재구성'});
  royal('ming','명 황실 — 용 표장','dragon','#cfad4f','#90402e',{crown:true});
  royal('qing','청 황실 — 용과 여의주','dragon','#d6b356','#315774',{crown:true});
  royal('japan','일본 황실 — 국화','chrysanthemum','#4f4269','#d9b55b');
  royal('ottoman','오스만 왕실 — 튜그라풍 표장','calligraphy','#375c53','#d9b65d',{note:'왕실 서명 형식에서 착안한 창작 장식이며 특정 술탄의 실제 튜그라 복제가 아님'});
  royal('mughal','무굴 황실 — 해 표장','sun','#863b42','#dbb55c',{note:'황실의 태양 상징을 간략화한 게임용 장식'});
  function noble(id,name,motif,field,ink){add('noble_'+id,name,'noble','shield',motif,ink,field);}
  noble('medici','메디치 가문 — 여섯 구슬','medici','#dabb5a','#b43936');
  noble('farnese','파르네세 가문 — 여섯 백합','sixlilies','#d9b95b','#335389');
  noble('orange','오라녜나사우 가문 — 금빛 사자','lion','#31548b','#dfb652');
  noble('percy','퍼시 가문 — 푸른 사자','lion','#deba5b','#31568c');
  noble('douglas','더글러스 가문 — 별과 심장','douglas','#e5ddc7','#ad3335');
  noble('sforza','스포르차 가문 — 비스초네 뱀','serpent','#e5dcc4','#416d55');
  noble('este','에스테 가문 — 흰 독수리','eagle','#31578b','#e9dec4');
  noble('tokugawa','도쿠가와 가문 — 세 접시꽃잎','aoi','#303b36','#d9b854');
  noble('toyotomi','도요토미 가문 — 오동나무','paulownia','#573d61','#d7b453');
  noble('oda','오다 가문 — 오이꽃','mokko','#653d46','#dabb61');
  noble('takeda','다케다 가문 — 네 마름모','takeda','#813d3c','#d8b557');
  noble('shimazu','시마즈 가문 — 원 안의 십자','circlecross','#344856','#e5d7b2');
  noble('mori','모리 가문 — 한 줄과 세 별','mori','#3d5451','#e5d9b8');
  // 동아시아의 용보·가몬에는 서양식 방패와 왕관 대신 원형 바탕을 쓴다.
  ['royal_joseon','royal_ming','royal_qing','royal_japan','royal_ottoman','royal_mughal','noble_tokugawa','noble_toyotomi','noble_oda','noble_takeda','noble_shimazu','noble_mori'].forEach(function(id){map[id].pattern='roundel';map[id].crown=false;});
  // 참고 도판을 적용해도 예전 항해 일지의 문양 번호는 유지한다.
  function flag(id,group,name,plate,field,ink,note){
    var d=map[id]||add(id,name,group,'flag',null,ink,field);
    Object.assign(d,{name:name,pattern:'flag',plate:plate,field:field,ink:ink,note:note,motif:null,crown:false});
  }
  flag('nation_qing','nation','청나라 — 황룡기','qing','#fecd21','#00386a','청 말기 황룡기에서 따온 청룡과 붉은 여의주입니다. 직사각형 기는 1889년 무렵의 형식입니다.');
  flag('nation_joseon','nation','조선 — 팔괘와 겹원','joseon','#c00d45','#f0ad73','붉은 바탕에 금빛 팔괘와 흰색·금빛 겹원을 그린 재구성입니다. 대한제국의 태극기는 따로 고를 수 있습니다.');
  flag('nation_spain','nation','에스파냐(스페인) — 부르고뉴 십자','spain','#fffdf7','#d9171a','흰 천에 가지를 자른 자국이 있는 붉은 나무 두 개를 비스듬히 겹쳤습니다.');
  flag('royal_habsburg','royal','합스부르크 왕가 — 황금 바탕의 쌍두독수리','habsburg','#ffcc1e','#090808','신성로마황제의 상징을 바탕으로 금빛 후광과 붉은 부리·발톱을 그렸습니다.');
  flag('royal_europe','royal','유럽제국 — 별과 금빛 쌍두독수리','europe','#002366','#ffee36','창작 도안입니다. 감청색 천에 왕관과 별의 고리, 금빛 쌍두독수리를 놓았습니다.');
  flag('nation_edo','nation','에도 막부 — 도쿠가와의 세 잎 아욱','tokugawa','#f7f1df','#003400','도쿠가와 가문의 세 잎 아욱 문장을 돛에 옮겼습니다. 일본의 국기와 별도로 고를 수 있습니다.');
  flag('noble_tokugawa','noble','도쿠가와 가문 — 에도 막부의 세 잎 아욱','tokugawa','#102f24','#f2cf7b','둥근 테 안에 세 잎을 서로 맞댄 미쓰바아오이 문장입니다.');
  var kiri=[
    ['도요토미 가문 — 오칠동','五七の桐'],['둥근 테의 오삼동','丸に五三の桐'],['오삼 귀신오동','五三の鬼桐'],['마쓰에 오동','松江桐'],
    ['가는 테의 오삼동','中陰五三の桐'],['세 갈래로 나눈 오삼동','三つ割り五三の桐'],['오삼 갈림오동','五三の割り桐'],['엇갈린 갈림오동','入れ違い割り桐'],
    ['학 모양 갈림오동','鶴割り桐'],['둥근 오동','浮線桐'],['세 갈래 바깥오동','外向き三つ割り桐'],['리큐 오동','利休桐']
  ];
  kiri.forEach(function(row,i){
    flag('noble_kiri_'+i,'noble',i?row[0]:'오칠동 — 금빛 오동 문양','kiri'+i,i?'#f6efdc':'#452759',i?'#171b23':'#ecc972',
      '일본 오동 문양 · '+row[1]+(i?' · 꽃과 잎의 배치로 구별하는 가문 문양입니다.':' · 오동꽃을 다섯·일곱·다섯으로 배열했습니다.'));
  });
  add('pirate_skull','해골과 교차 뼈','pirate','emblem','skull','#e8dfca','#292b2e',{note:'시대를 넓게 아우르는 게임용 해적 도안'});
  add('pirate_sabers','해골과 교차 칼','pirate','emblem','sabers','#e9dfc9','#28292b');
  add('pirate_red','붉은 줄무늬와 해골','pirate','stripes','skull','#a82f32',null,{emblemInk:'#292a2b'});
  add('pirate_black','검은 줄무늬와 해골','pirate','stripes','skull','#35373a','#a5a29a',{emblemInk:'#e9dfc7'});
  // 출신국과 그 나라의 왕실·회사·군기. 시기가 다른 도안은 별도로 고른다.
  flag('nation_portugal','nation','포르투갈 — 그리스도 기사단 십자','christ','#fffaf0','#bf1c30','15세기부터 포르투갈 배의 흰 돛에 그린 십자입니다. 네 팔의 길이가 같고 붉은 십자 안에 흰 십자가 있습니다.');
  flag('nation_portugal_arms','nation','포르투갈 — 일곱 성과 다섯 방패','quinas','#fffaf0','#b4182a','포르투갈 왕국 문장의 붉은 테에 성 일곱, 안쪽에 푸른 방패 다섯을 배치했습니다.');
  flag('nation_spain_navy','nation','에스파냐(스페인) — 1785년 해군기','navalSpain','#ffcb2c','#b51a26','카를로스 3세가 채택한 적·황·적 해군기입니다. 깃대 쪽 왕관 아래에 카스티야 성과 레온 사자를 놓았습니다.');
  flag('nation_england','nation','잉글랜드 — 성 조지 십자','george','#fffdf2','#c31632','흰 바탕에 붉은 십자를 그린 잉글랜드 기입니다. 그리니치 왕립박물관 소장 해양화의 주돛대에서도 볼 수 있습니다.');
  flag('nation_union_1606','nation','영국 — 1606년 연합기','union1606','#163c7c','#bf1430','잉글랜드의 성 조지 십자와 스코틀랜드의 흰 성 안드레아 십자를 합쳤습니다.');
  flag('nation_union_1801','nation','영국 — 1801년 연합기','gb','#012169','#c8102e','붉은 성 패트릭 사선 십자가 더해진 형식입니다. 사선의 흰 여백이 엇갈립니다.');
  flag('nation_states','nation','네덜란드 — 적백청 삼색기','nl','#ffffff','#ae1c28','17세기에 주황색을 빨강으로 바꾸면서 보급된 적백청 가로 삼색기입니다.');
  flag('nation_gwc','nation','네덜란드 서인도 회사 — GWC','gwc','#fffaf1','#171d24','17세기 회사기의 여러 변형 가운데 붉은 윗줄과 흰 띠 위의 GWC 머리글자를 골랐습니다.');
  flag('nation_ottoman','nation','오스만 제국 — 1613년 수군기','hilal','#086644','#fffdf1','1613년 녹색 제비꼬리 기에서 깃대 쪽의 흰 초승달을 따왔습니다. 돛의 외곽은 유지합니다.');
  flag('nation_ottoman_star','nation','오스만 제국 — 셀림 3세의 초승달과 별','selim','#be2531','#fffdf1','18세기 말 셀림 3세 때 군기와 수군기에 더해진 여덟 갈래 별을 그렸습니다.');
  flag('nation_sujagi','nation','조선 — 어재연 장군 수자기','suja','#dbb678','#211a17','1871년 광성보에서 사용한 지휘관의 군기입니다. 장수를 뜻하는 수(帥)를 가운데에 크게 썼습니다.');
  flag('nation_france','nation','프랑스 — 왕실의 세 백합','france','#133e86','#ffc94a','프랑스 국립도서관 소장 문장집을 따라 푸른 바탕 위에 금빛 백합을 위에 둘, 아래에 하나 놓았습니다.');
  flag('nation_republic','nation','프랑스 — 혁명기 삼색기','fr','#ffffff','#002654','프랑스 혁명에서 유래한 깃발입니다. 깃대 쪽부터 파랑·흰색·빨강입니다.');
  flag('nation_cie','nation','프랑스 동인도 회사 — 금빛 백합','cie','#f5eed7','#e2ae37','1664년 설립 칙령 제42조의 문장입니다. 푸른 원형 방패에 금빛 백합을 넣고 야자와 올리브 가지를 둘렀습니다.');
  flag('nation_japan','nation','일본 — 히노마루 선기','jp','#ffffff','#bc002d','1854년 일본 배의 표지로 정한 흰 바탕의 붉은 해입니다.');
  flag('nation_denmark','nation','덴마크 — 단네브로','dk','#c8102e','#fffaf1','붉은 바탕에 흰 십자를 깃대 쪽으로 당겨 놓은 덴마크 기입니다.');
  flag('nation_sweden','nation','스웨덴 — 북유럽 십자','se','#005293','#fecb00','파란 바탕에 노란 십자를 두었습니다. 가로 5·2·9, 세로 4·2·4의 직사각형 기를 참고했습니다.');
  flag('nation_aragon','nation','아라곤 — 네 붉은 기둥','aragon','#ffcf39','#b9262a','금빛 바탕을 아홉 폭으로 나눈 왕실 문장입니다. 양 끝에는 금빛 폭을 남깁니다.');
  flag('nation_genoa','nation','제노바 — 성 조지 십자','george','#fffdf4','#be2629','제노바의 흰 기에 붉은 성 조지 십자를 그렸습니다.');
  flag('nation_scotland','nation','스코틀랜드 — 성 안드레아 십자','andrew','#176daa','#fffdf6','푸른 바탕의 네 모서리를 잇는 흰색 사선 십자입니다.');
  flag('nation_ming','nation','명 — 황지청화 용문','ming','#edbd42','#1c427f','명 가정 연간의 황지청화 용무늬 접시에서 따온 장식입니다. 돛에 맞춰 덩굴과 용을 간추렸습니다.');
  flag('nation_poland','nation','폴란드 — 왕관을 쓴 흰 독수리','poland','#ae1a34','#fffdf2','붉은 바탕에 금관을 쓴 흰 독수리를 놓은 폴란드 문장입니다.');
  map.nation_dutch.note='1572년 기록의 오라녜 공기입니다. 주황·흰색·파랑 세 띠를 가로로 놓았습니다.';
  map.nation_castile.note='카스티야 문장의 붉은 바탕 위에 탑이 셋인 금빛 성을 그렸습니다.';
  flag('nation_papal','nation','교황령(바티칸) — 삼중관과 열쇠','papal','#fffef9','#ffbd03','교황의 삼중관 아래에 금·은 열쇠를 엇갈려 놓고 붉은 끈으로 묶은 흰 바탕의 교황 문장입니다.');
  flag('noble_toyotomi','noble','도요토미 히데요시 가문 — 오칠동','toyotomi','#faf5e9','#161616','일본 오동 문양 · 도요토미 가문의 잎맥과 꽃송이를 살린 가문 도안입니다.');
  map.nation_venice.note='베네치아를 상징하는 성 마르코의 날개 달린 사자입니다. 깃발의 갈래 장식은 돛에 맞춰 생략했습니다.';
  map.nation_russia.note='러시아의 황제 문장에서 쌍두독수리를 가져왔습니다. 17세기 차르기는 러시아 차르국에서 고를 수 있습니다.';
  G.SAIL_HOME={
    ES:['nation_spain','nation_castile','nation_aragon','nation_spain_navy','royal_habsburg','royal_bourbon'],
    PT:['nation_portugal','nation_portugal_arms','royal_avis','royal_braganza'],
    EN:['nation_england','nation_union_1606','nation_union_1801','nation:영국 동인도 회사','royal_tudor','royal_stuart'],
    NL:['nation_dutch','nation_states','nation:네덜란드 동인도 회사','nation_gwc','noble_orange'],
    OT:['nation_ottoman','nation_ottoman_star','royal_ottoman'],
    KR:['nation_joseon','nation_sujagi','nation:대한제국','royal_joseon'],
    FR:['nation_france','nation_cie','nation_republic','royal_bourbon']
  };
  // 시대별 소유국 목록 전체를 지원한다. 출처가 없는 나라에 역사 문장을 만들어 붙이지 않는다.
  Object.keys(G.NATION_COLORS||{}).sort().forEach(function(n){
    if(covered[n])return;
    var h=G.SAIL_HISTORY&&G.SAIL_HISTORY[n],color=G.SAIL_PERIOD_COLORS;
    if(!h)return;
    add('nation:'+n,n+' — '+h[4],'nation','history',null,color[h[1]],color[h[3]],{
      history:h,unavailable:h[2]==='none',note:h[5]
    });
  });
  if(map['nation:신성로마제국'])Object.assign(map['nation:신성로마제국'],{plate:'habsburg',field:'#ffcc1e',ink:'#090808'});
  if(map['nation:부르고뉴'])Object.assign(map['nation:부르고뉴'],{plate:'spain',field:'#fffdf7',ink:'#d9171a'});
})(window.G=window.G||{});
