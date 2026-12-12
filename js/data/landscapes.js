/* 첨부 사진의 산 형태·휴양지 해안에 맞춘 미술용 지역 구분. 지질 측량도나 통행 자료는 아니다. */
(function(G){
 'use strict';
 G.LANDSCAPE_PROFILES=[
  {id:'pillars',box:[110.1,110.9,28.9,29.7],rock:'pillar'},
  {id:'korean-granite',box:[127.6,129.1,37.2,38.7],rock:'granite'},
  {id:'huangshan-granite',box:[117.7,118.6,29.7,30.6],rock:'granite'},
  {id:'fuji-volcano',box:[138.45,139.0,35.1,35.7],rock:'volcano'},
  {id:'yosemite-walls',box:[-120.0,-119.2,37.3,38.3],rock:'wall'},
  {id:'grand-canyon',box:[-114.3,-110.5,35.5,37.3],rock:'sandstone'},
  {id:'halong-karst',box:[106.7,107.8,20.5,21.4],rock:'karst'}
 ];
 G.COAST_ART_TYPES={
  volcanic:['galapagos','santorini','madeira','azores','hawaii','jeju'],
  cove:['capri','sicily','phuket','palawan','stlucia','seychelles','joatinga'],
  temperate:['skye','goldenisles'],
  white:['maldives','boracay','bahamas','borabora','cookisles','fiji','tahiti','okinawa','waikiki']
 };
 // 기존 오아시스 발견 위치에 붙이는 게임용 샘의 세부 지형. 반경은 화면 가독성을 위한 설정이다.
 G.LANDSCAPE_MICRO=[{id:'siwa-spring',discovery:'siwa',kind:'oasis',offset:[.08,-.025],radius:.045,freshRadius:.11}];
 // 아마존 식생 그림판의 각 수종과 잘라 쓸 영역 [그림, 왼쪽, 위, 너비, 높이].
 G.AMAZON_FOLIAGE={key:'terrain/amazon-foliage',width:768,height:1024,parts:[
  ['tree-kapok-amazon',0,0,254,253],['tree-fig-amazon',260,0,245,252],['tree-acai-amazon',533,0,230,251],
  ['detail-fanpalm-amazon',3,267,250,220],['detail-broadleaf-amazon',257,261,252,230],['detail-fern-amazon',515,262,249,240],
  ['tree-crown-amazon',10,522,235,232],['tree-brush-amazon',267,528,231,221],['tree-palmgrove-amazon',522,527,231,221],
  ['detail-grass-amazon',11,819,245,171],['tree-layered-amazon',256,777,249,231],['detail-bankleaves-amazon',524,796,227,199]
 ]};
 // 사바나의 수형 세 가지, 관목 세 가지, 마른 풀 네 가지와 물가 풀 두 가지.
 G.SAVANNA_FOLIAGE={key:'terrain/savanna-foliage',width:768,height:1024,parts:[
  ['tree-acacia-savanna-0',6,68,244,119],['tree-acacia-savanna-1',262,49,244,158],['detail-shrub-savanna-0',518,65,244,126],
  ['detail-grass-savanna-0',6,315,244,137],['detail-grass-savanna-1',262,312,244,144],['detail-grass-savanna-wet-0',518,320,244,127],
  ['tree-acacia-savanna-2',6,528,244,223],['detail-shrub-savanna-1',262,572,244,135],['detail-shrub-savanna-2',518,557,244,165],
  ['detail-grass-savanna-2',6,849,244,94],['detail-grass-savanna-3',262,826,244,140],['detail-grass-savanna-wet-1',518,833,244,126]
 ]};
 // 지역별 봉우리의 투명 원화.
 G.LANDSCAPE_SPRITES=[
  {id:'detail-geumgang-0',src:'images/terrain/geumgang-peaks.webp',w:720,h:357},
  {id:'detail-tsingy-0',src:'images/terrain/tsingy-blades.webp',w:720,h:359},
  {id:'detail-drakensberg-0',src:'images/terrain/drakensberg-cliffs.webp',w:720,h:360},
  {id:'detail-pamir-0',src:'images/terrain/pamir-plateau.webp',w:720,h:301},
  {id:'detail-icebergs-0',src:'images/terrain/grandbanks-ice.webp',w:720,h:431},
  {id:'detail-gibraltar-0',src:'images/terrain/gibraltar-rock.webp',w:720,h:323},
  {id:'detail-geiranger-0',src:'images/terrain/geiranger-walls.webp',w:720,h:477},
  {id:'detail-hallasan-0',src:'images/terrain/hallasan-baengnokdam.webp',w:720,h:257},
  {id:'detail-baekdu-0',src:'images/terrain/baekdu-cheonji.webp',w:720,h:309},
  {id:'detail-taklamakan-0',src:'images/terrain/taklamakan-dunes.webp',w:720,h:244},
  {id:'detail-namib-0',src:'images/terrain/namib-dunes.webp',w:720,h:296},
  {id:'detail-tablemountain-0',src:'images/terrain/table-mountain.webp',w:720,h:230},
  {id:'detail-victoria-0',src:'images/terrain/victoria-falls.webp',w:720,h:309},
  {id:'detail-huoyan-0',src:'images/terrain/huoyan-ridge.webp',w:720,h:210},
  {id:'detail-yandang-0',src:'images/terrain/yandang-peaks.webp',w:720,h:442},
  {id:'detail-causeway-0',src:'images/terrain/causeway-basalt.webp',w:720,h:291},
  {id:'detail-eiger-0',src:'images/terrain/eiger-north.webp',w:720,h:449},
  {id:'detail-dolomites-0',src:'images/terrain/dolomites-towers.webp',w:720,h:410},
  {id:'detail-elbrus-0',src:'images/terrain/elbrus-domes.webp',w:720,h:314},
  {id:'detail-halong-0',src:'images/terrain/halong-islets.webp',w:640,h:320},
  {id:'detail-phangnga-0',src:'images/terrain/phangnga-islets.webp',w:720,h:322},
  {id:'detail-montblanc-0',src:'images/terrain/mont-blanc.webp',w:720,h:280},
  {id:'detail-devilstower-0',src:'images/terrain/devils-tower.webp',w:652,h:720},
  {id:'detail-surtsey-0',src:'images/terrain/surtsey.webp',w:720,h:275},
  {id:'detail-seongsan-0',src:'images/terrain/seongsan-coast.webp',w:720,h:301},
  {id:'detail-mapuavaea-0',src:'images/terrain/mapuavaea-coast.webp',w:720,h:256},
  {id:'detail-capri-0',src:'images/terrain/capri-coast.webp',w:720,h:351},
  {id:'detail-seychelles-0',src:'images/terrain/seychelles-coast.webp',w:720,h:357},
  {id:'detail-galapagos-0',src:'images/terrain/galapagos-coast.webp',w:720,h:237},
  {id:'detail-matterhorn-0',src:'images/terrain/matterhorn.webp',w:469,h:422},
  {id:'detail-huangshan-0',src:'images/terrain/huangshan.webp',w:479,h:462},
  {id:'detail-huangshan-1',src:'images/terrain/huangshan-west.webp',w:384,h:304}
 ];
 // 원화에서 물이 닿는 윤곽. 각 줄은 좌우 끝의 가로 비율과 같은 간격으로 읽은 세로 비율이다.
 G.LANDSCAPE_WATERLINES={
  'detail-icebergs-0':[[.061,.937,.564,.566,.578,.585,.575,.694,.708,.712,.729,.745,.74,.735,.742,.749,.752,.752,.749,.747,.752,.74,.74,.742,.742,.74,.722,.717,.715,.708,.705,.696,.684,.68,.677,.677,.671],
    [.295,.545,.928,.949,.961,.979,.993,.984,.968,.965,.954,.935],[.051,.227,.833,.842,.863,.87,.858,.84,.833,.814],[.707,.866,.872,.886,.903,.898,.893,.877,.865]],
  'detail-causeway-0':[[.65,.9013,.883,.897,.88,.88,.883,.897,.918,.918,.907,.911,.904,.897,.869,.845]],
  'detail-surtsey-0':[[.025,.978,.764,.836,.858,.873,.902,.956,.956,.989,1.0,.975,.956,.953,.949,.956,.945,.916,.909,.924,.938,.931,.938,.913,.865,.855,.865,.865,.833,.815,.76,.735,.716,.731,.724,.709,.665,.665,.618,.524]],
  'detail-seongsan-0':[[.22,.978,.761,.751,.748,.817,.817,.821,.877,.917,.91,.94,.947,.91,.934,.924,.957,.993,.97,.963,.927,.95,.937,.944,.907,.867,.834,.824,.771,.718,.708,.704]],
  'detail-mapuavaea-0':[[.025,.978,.766,.785,.883,.875,.918,.918,.887,.875,.941,.961,.977,.984,.977,.992,.949,.953,.949,.949,.973,1.0,.988,.984,.953,.938,.941,.941,.902,.914,.902,.836,.828,.793,.816,.832,.852,.828,.789,.766]],
  'detail-capri-0':[[.025,.978,.983,.983,.997,1.0,.991,.98,.954,.943,.932,.863,.826,.835,.835,.86,.866,.883,.906,.906,.915,.934,.946,.96,.974,.983,.989,.994,.997,.983,.983,.963,.954,.934,.937,.943,.949,.94,.926,.923]],
  'detail-seychelles-0':[[.025,.977,.866,.944,.964,.964,.972,.978,.986,.997,.997,.972,.972,.964,.941,.938,.941,.941,.941,.93,.902,.88,.868,.86,.863,.866,.854,.835,.812,.801,.793,.765,.77,.776,.77,.768,.759,.739,.728,.697]],
  'detail-galapagos-0':[[.008,.269,.473,.481,.561,.549,.523,.494,.489,.477,.443,.418],[.242,.424,.156,.186,.19,.186,.165,.156,.143],[.205,.982,.717,.717,.743,.869,.899,.89,.899,.865,.899,.924,.928,.983,1.0,.958,.949,.949,.899,.882,.861,.857,.873,.857,.852,.768,.722,.717,.743,.747,.646,.603,.451]]
 };
 G.LANDSCAPE_FORMATIONS=[
  {id:'geumgang-peaks',discovery:'ds_379',lon:128.30398,lat:38.71081,kind:'geumgang',width:.40,afterDiscovery:true},
  {id:'tsingy-blades',discovery:'ds_645',lon:44.75,lat:-18.66667,kind:'tsingy',width:.35,afterDiscovery:true},
  {id:'drakensberg-cliffs',discovery:'ds_646',lon:29.53333,lat:-29.36667,kind:'drakensberg',width:.48,afterDiscovery:true},
  {id:'pamir-plateau',discovery:'ds_631',lon:71.99975,lat:39.00194,kind:'pamir',width:.53,afterDiscovery:true},
  {id:'grandbanks-ice',discovery:'icebergs',lon:-50,lat:47.5,kind:'icebergs',width:.34,afterDiscovery:true},
  {id:'gibraltar-rock',discovery:'gibraltar',lon:-5.43,lat:36.202,kind:'gibraltar',width:.32,afterDiscovery:true,headland:true},
  {id:'geiranger-walls',discovery:'ds_396',lon:6.07227,lat:62.49238,kind:'geiranger',width:.38,afterDiscovery:true},
  {id:'taklamakan-dunes',discovery:'ds_629',lon:82.2,lat:38.9,kind:'taklamakan',width:.53,afterDiscovery:true},
  {id:'namib-dunes',discovery:'ds_385',lon:15,lat:-23,kind:'namib',width:.46,afterDiscovery:true},
  {id:'table-mountain',discovery:'ds_389',lon:18.63377,lat:-33.97214,kind:'tablemountain',width:.43,afterDiscovery:true},
  {id:'victoria-falls',discovery:'ds_388',lon:26.00224,lat:-17.78148,kind:'victoria',width:.43,afterDiscovery:true},
  {id:'causeway-basalt',discovery:'ds_397',lon:-6.352,lat:55.271,kind:'causeway',width:.30,afterDiscovery:true},
  {id:'flaming-mountains',discovery:'huoyan',lon:89.80526,lat:42.89514,kind:'huoyan',width:.49,afterDiscovery:true},
  {id:'yandang-peaks',discovery:'yandang',lon:121.07,lat:28.38,kind:'yandang',width:.37,afterDiscovery:true},
  {id:'eiger-north',discovery:'ds_649',lon:8.00529,lat:46.57761,kind:'eiger',width:.42,afterDiscovery:true},
  {id:'dolomites-towers',discovery:'ds_648',lon:12.16306,lat:46.61306,kind:'dolomites',width:.44,afterDiscovery:true},
  {id:'elbrus-domes',discovery:'ds_647',lon:42.43787,lat:43.35254,kind:'elbrus',width:.49,afterDiscovery:true},
  {id:'seorak-ridge',lon:128.465,lat:38.125,kind:'granite',width:.50},
  {id:'seorak-spur',lon:128.38,lat:38.20,kind:'granite',variant:1,width:.28},
  {id:'fuji',discovery:'fuji',lon:138.7183,lat:35.35657,kind:'volcano',width:.78},
  {id:'matterhorn',discovery:'matterhorn',lon:7.658,lat:45.976,kind:'matterhorn',width:.44},
  {id:'everest',discovery:'everest',lon:86.925,lat:27.988,kind:'snowridge',width:.72},
  {id:'machapuchare',discovery:'machapuchare',lon:83.947,lat:28.497,kind:'snowridge',variant:1,width:.62},
  {id:'zhangjiajie',discovery:'zhangjiajie',lon:110.43,lat:29.32,kind:'pillar',width:.64},
  {id:'huangshan-west',lon:117.845,lat:30.26,kind:'huangshan',variant:1,width:.39},
  {id:'huangshan',discovery:'huangshan',lon:118.17,lat:30.13,kind:'huangshan',width:.58},
  {id:'yosemite-wall',discovery:'yosemite',lon:-119.63,lat:37.74,kind:'wall',width:.62},
  {id:'canyon-wall',discovery:'canyon',lon:-112.1,lat:36.2,kind:'sandstone',width:.63},
  {id:'canyon-spur',lon:-112.5,lat:36.2,kind:'sandstone',width:.45},
  {id:'halong-islets',discovery:'halong',lon:107.29,lat:20.64,kind:'halong',width:.39},
  {id:'phangnga-islets',discovery:'phangnga',lon:98.69,lat:7.855,kind:'phangnga',width:.35},
  {id:'mont-blanc',discovery:'ds_400',lon:6.865,lat:45.83278,kind:'montblanc',width:.54},
  {id:'devils-tower',discovery:'devilstower',lon:-104.715,lat:44.59,kind:'devilstower',width:.22},
  {id:'surtsey',discovery:'surtsey',lon:-20.6,lat:63.3,kind:'surtsey',width:.40,afterDiscovery:true},
  {id:'seongsan-coast',discovery:'seongsan',lon:127.136,lat:33.487,kind:'seongsan',width:.32,afterDiscovery:true},
  {id:'mapuavaea-coast',discovery:'mapuavaea',lon:-175.399,lat:-21.25,kind:'mapuavaea',width:.34,afterDiscovery:true},
  {id:'capri-coast',discovery:'capri',lon:14.22,lat:40.51,kind:'capri',width:.35,afterDiscovery:true},
  {id:'seychelles-coast',discovery:'seychelles',lon:55.73,lat:-4.33,kind:'seychelles',width:.36,afterDiscovery:true},
  {id:'galapagos-coast',discovery:'galapagos',lon:-90.382,lat:-.399,kind:'galapagos',width:.40,afterDiscovery:true}
 ];
 // 화산 자체가 경관인 경우에만 연결한다. 이웃한 다른 화산과 섬은 따로 남는다.
 G.LANDSCAPE_VOLCANOES={
  fuji:283030,vesuvius:211020,hawaii:332010,krakatau:262000,eyjafjalla:372020,
  lengai:222120,damavand:232010,mayon:273030,klyuchevskaya:300260,santorini:212040,
  ds_378:305060,ds_381:282110,ds_398:211060,ds_399:211040,ds_635:213040
 };
 // 한라산은 경관으로만 그린다. 분화 사건을 뽑는 화산 명부와 별개다.
 // 게임 해안선에서 제주 본섬의 면적 중심을 구했다. 백록담과 조사 위치가 같은 좌표를 쓴다.
 G.LANDSCAPE_CRATERS={ds_380:{id:306040,lon:126.6441,lat:33.3894,shape:1,elevation:1947}};
 // 산기슭이 투명하게 풀리는 지형 원화. 고유한 산세와 정상의 눈을 그대로 쓴다.
 G.LANDSCAPE_PEAKS=['vihren','kilimanjaro','kailash','torrespaine','yulong','kinabalu'];
 // 피지의 발견 반경 안에서 게임 해안선의 모래가 시작되는 지점.
 G.LANDSCAPE_BEACH_POINTS={fiji:[177.4,-17.63]};
 // 넓은 바다에서 일어나는 현상은 지도 수면 자체에 그린다. 폭은 지도의 도 단위다.
 G.LANDSCAPE_SEAS={
  maelstrom:{kind:'vortex',span:.34,aspect:.61,mask:true},
  corryvreckan:{kind:'vortex',span:.22,aspect:.64,mask:true},
  milkysea:{kind:'glow',span:.39,aspect:.59},
  sargasso:{kind:'weed',span:.43,aspect:.65},
  aurora:{kind:'curtain',span:.42,aspect:.58},
  blacksea:{kind:'swell',span:.42,aspect:.67}
 };
 // 경관의 성격에 따라 바람이 일어나는 높이와 물안개의 근원을 정한다.
 // 같은 위도의 화산·호수·사막도 서로 다른 물질을 날리므로 지역 이름이나 위도만으로 고르지 않는다.
 G.LANDSCAPE_AIR={
  snow:'aconcagua belukha damavand ds_400 ds_631 ds_635 ds_643 ds_647 ds_649 everest eyjafjalla gangotri kailash kilimanjaro klyuchevskaya machapuchare matterhorn otgontenger peritomoreno yulong',
  winterPeak:'ds_378 ds_379 ds_380 ds_398 ds_646 ds_648 fuji torrespaine vihren vinicunca',
  winterLake:'baikal khovsgol manasarovar moraine namtso qinghaihu tianchi oymyakon lenapillars',
  sand:'atacama barringer bayanzag deathvalley delicatearch ds_385 ds_629 ds_644 elsentasarkhai gobi huoyan jebelshams khongoryn mingsha mojave monument rubalkhali sahara sinai siwa uluru wadirum whitedesert',
  duneLagoon:'lencois', salt:'uyuni',
  mist:'adamspeak amazon asbyrgi avalon cedars ds_377 ds_386 ds_387 ds_640 ds_642 emeishan everglades guatavita guilin huashan kinabalu pantanal penglai putuo redwood roraima sanxia shilin tor trangan wuyishan yandang yarlung yosemite zhangjiajie',
  tableCloud:'ds_389',seaFog:'ds_396 icebergs skye ultimathule',
  spray:'angelfalls ds_388 ds_650 gullfoss huangguoshu hukou iguazu jogfalls kuangsi lushan nachi niagara orkhonfalls',
  steam:'kamgeysers oldfaithful pamukkale prismatic',
  lakeMist:'craterlake dallake dongting flowers lakevan toba xihu',
  // 이 세 곳은 바위를 앞뒤로 감싸는 전용 안개가 이미 있다.
  karstMist:'halong huangshan phangnga'
 };
})(window.G=window.G||{});
