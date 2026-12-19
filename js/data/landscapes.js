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
  temperate:['skye','goldenisles'],tidal:['fundy'],
  white:['maldives','boracay','bahamas','borabora','cookisles','fiji','tahiti','okinawa','waikiki']
 };
 // 기존 오아시스 발견 위치에 붙이는 게임용 샘의 세부 지형. 반경은 화면 가독성을 위한 설정이다.
 G.LANDSCAPE_MICRO=[{id:'siwa-spring',discovery:'siwa',kind:'oasis',offset:[.08,-.025],radius:.045,freshRadius:.11}];
 // 항해와 탐험에 같은 원화를 쓴다. 수종마다 첫 원형만 갈고 둘째 원형과 지역 전용 군락은 유지한다.
 function scenery(name,w,h,ids){
   return {key:'terrain/exploration-'+name,width:w*4,height:h*4,parts:ids.map(function(id,i){
     return [id,i%4*w,Math.floor(i/4)*h,w,h];
   })};
 }
 G.EXPLORATION_TREES=scenery('trees',192,192,[
   'oak','pine','beech','birch','fir','cedar','willow','poplar',
   'umbrella','bamboo','snowpine','tamarisk','kapok','palm','mangrove','tropical'
 ].map(function(id){return 'tree-'+id+'-0';}));
 G.EXPLORATION_CANOPY=scenery('canopy',192,192,G.EXPLORATION_TREES.parts.map(function(p){
   return p[0].slice(0,-1)+'1';
 }));
 // 블렌더의 다섯 지형과 갈래마다 다른 다섯 침식면. 행은 고도대에 따라 고른다.
 G.EXPLORATION_ALPINE={key:'terrain/exploration-alpine',width:1280,height:1040,parts:[]};
 for(var row=0;row<5;row++)for(var col=0;col<5;col++)
   G.EXPLORATION_ALPINE.parts.push(['massif-'+row+'-'+col,col*256,row*208,256,208]);
 // 왼쪽 네 칸은 산, 오른쪽 네 칸은 나무다. 수종별로 같은 발치 높이를 쓴다.
 G.EXPLORATION_REGIONS={key:'terrain/exploration-regions',width:1792,height:1920,parts:[]};
 for(var j=0;j<10;j++)for(var k=0;k<8;k++)
   G.EXPLORATION_REGIONS.parts.push([(k<4?'ridge-':'tree-reg-')+j+'-'+k%4,k*224,j*192,224,192]);
 // 바닥마다 다른 윤곽을 섞되 줄기와 바위 밑동을 같은 높이에 맞춘다.
 G.NATURE_SLOPES={key:'terrain/nature-slopes',width:1792,height:1344,parts:[]};
 for(var s=0;s<7;s++)for(var v=0;v<8;v++)
   G.NATURE_SLOPES.parts.push(['slope-'+s+'-'+v,v*224,s*192,224,192]);
 // 기단은 줄마다 완만한 터 네 곳과 곁에 놓을 비탈 두 곳. 모형은 투명 여백만 제외한다.
 G.RUIN_GROUNDS={key:'terrain/ruin-grounds',width:1344,height:1536,parts:[]};
 for(var g=0;g<8;g++)for(var u=0;u<6;u++)
   G.RUIN_GROUNDS.parts.push(['ruin-ground-'+g+'-'+u,u*224,g*192,224,192]);
 G.RUIN_DETAILS={key:'terrain/ruin-details',width:1280,height:640,parts:[]};
 [['angkor',304,258],['machupicchu',304,262],['giza',304,240],['petra',292,304],
  ['seokguram',304,227],['borobudur',304,189],['tikal',275,304],['chichen',304,224]].forEach(function(a,i){
   var w=a[1]+6,h=a[2]+6;
   G.RUIN_DETAILS.parts.push(['ruin-detail-'+a[0],320*(i%4)+Math.floor((320-w)/2),320*(i>>2)+Math.floor((320-h)/2),w,h]);
 });
 G.GRASSLAND={key:'terrain/grassland',width:1792,height:960,parts:[]};
 ['tree-flat','detail-grass-plume','kopje','shelf','tree-cliff'].forEach(function(type,row){
   for(var col=0;col<8;col++)G.GRASSLAND.parts.push([type+'-'+col,col*224,row*192,224,192]);
 });
 G.EXPLORATION_RELIEF=scenery('relief',256,208,[
   'spire','twin','serac','slate','granite','karst','fold','basalt',
   'crescent','erg','nunatak','glacier','cone','shield','icecone','greencone'
 ].map(function(id){return 'landform-'+id;}));
 G.EXPLORATION_PLANTS=scenery('plants',144,112,[
   'steppe','meadow','savanna','oats','berry','lichen','cotton','juniper',
   'taro','fern','cattail','heliconia','sage','straw','dwarf','saxifrage'
 ].map(function(id){return 'plant-'+id;}));
 G.EXPLORATION_RIVER=scenery('river',144,112,[
   'granite','slate','moss','snow','fern','saxifrage','willow','sedge',
   'gravel','shingle','driftwood','clay','reeds','cattail','marsh','taro'
 ].map(function(id){return 'bank-'+id;}));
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
  {id:'detail-bezymianny-0',src:'images/terrain/bezymianny-dome.webp',w:256,h:162},
  {id:'detail-maunaloa-0',src:'images/terrain/mauna-loa-caldera.webp',w:256,h:147},
  {id:'detail-klyuchevskaya-0',src:'images/terrain/klyuchevskaya-summit.webp',w:256,h:152},
  {id:'detail-mayon-0',src:'images/terrain/mayon-summit.webp',w:256,h:135},
  {id:'detail-ararat-0',src:'images/terrain/ararat-massif.webp',w:256,h:123},
  {id:'detail-etna-0',src:'images/terrain/etna-summit.webp',w:256,h:130},
  {id:'detail-vesuvius-0',src:'images/terrain/vesuvius-somma.webp',w:256,h:123},
  {id:'detail-stromboli-0',src:'images/terrain/stromboli-sciara.webp',w:256,h:144},
  {id:'detail-krakatau-0',src:'images/terrain/krakatau-jungle.webp',w:256,h:122},
  {id:'detail-santorini-0',src:'images/terrain/santorini-caldera.webp',w:256,h:152},
  {id:'detail-kilauea-0',src:'images/terrain/kilauea-caldera.webp',w:256,h:90},
  {id:'detail-aso-0',src:'images/terrain/aso-nakadake.webp',w:256,h:94},
  {id:'detail-jebelshams-0',src:'images/terrain/jebel-shams-limestone.webp',w:256,h:129},
  {id:'detail-yarlung-0',src:'images/terrain/yarlung-gorge.webp',w:256,h:147},
  {id:'detail-uyuni-0',src:'images/terrain/uyuni-salt-crust.webp',w:256,h:129},
  {id:'detail-vinicunca-0',src:'images/terrain/vinicunca-mineral-ridge.webp',w:256,h:130},
  {id:'detail-aconcagua-0',src:'images/terrain/aconcagua-south-face.webp',w:218,h:182},
  {id:'detail-belukha-0',src:'images/terrain/belukha-twin-peaks.webp',w:218,h:185},
  {id:'detail-grandcanyon-0',src:'images/terrain/grand-canyon-gorge.webp',w:218,h:181},
  {id:'detail-everest-0',src:'images/terrain/everest-pyramid.webp',w:218,h:204},
  {id:'detail-machapuchare-0',src:'images/terrain/machapuchare-fishtail.webp',w:218,h:174},
  {id:'detail-zhangjiajie-0',src:'images/terrain/zhangjiajie-pillars.webp',w:212,h:218},
  {id:'detail-yosemite-0',src:'images/terrain/yosemite-valley.webp',w:218,h:189},
  {id:'detail-aztlan-0',src:'images/terrain/aztlan-lake-islet.webp',w:210,h:146},
  {id:'detail-kuangsi-0',src:'images/terrain/kuangsi-terraces.webp',w:212,h:199},
  {id:'detail-lushan-0',src:'images/terrain/lushan-falls.webp',w:210,h:198},
  {id:'detail-moraine-0',src:'images/terrain/moraine-valley.webp',w:218,h:198},
  {id:'detail-prismatic-0',src:'images/terrain/prismatic-spring.webp',w:218,h:196},
  {id:'detail-redwood-0',src:'images/terrain/redwood-grove.webp',w:218,h:205},
  {id:'wonder-vihren',src:'images/terrain/vihren-ridge.webp',w:218,h:179},
  {id:'wonder-kilimanjaro',src:'images/terrain/kilimanjaro-kibo.webp',w:218,h:104},
  {id:'wonder-kailash',src:'images/terrain/kailash-face.webp',w:218,h:184},
  {id:'wonder-torrespaine',src:'images/terrain/torres-paine-towers.webp',w:209,h:179},
  {id:'wonder-yulong',src:'images/terrain/yulong-snow-ridge.webp',w:218,h:173},
  {id:'wonder-kinabalu',src:'images/terrain/kinabalu-granite.webp',w:218,h:204},
  {id:'detail-socotra-0',src:'images/terrain/socotra-dragon-trees.webp',w:218,h:177},
  {id:'detail-fuji-0',src:'images/terrain/fuji-snow-cone.webp',w:218,h:154},
  {id:'detail-fuji-1',src:'images/terrain/fuji-summer-cone.webp',w:218,h:154},
  {id:'detail-damavand-0',src:'images/terrain/damavand-ridge.webp',w:218,h:188},
  {id:'detail-eyjafjalla-0',src:'images/terrain/eyjafjalla-icecap.webp',w:218,h:155},
  {id:'detail-lengai-0',src:'images/terrain/lengai-ash-flanks.webp',w:218,h:178},
  {id:'detail-rwenzori-0',src:'images/terrain/rwenzori-stanley.webp',w:720,h:387},
  {id:'detail-gangotri-0',src:'images/terrain/gangotri-gaumukh.webp',w:720,h:340},
  {id:'detail-perito-0',src:'images/terrain/perito-icefront.webp',w:720,h:453},
  {id:'detail-caspian-0',src:'images/terrain/caspian-shore.webp',w:720,h:423},
  {id:'detail-jiuzhaigou-0',src:'images/terrain/jiuzhaigou-valley.webp',w:720,h:378},
  {id:'detail-plitvice-0',src:'images/terrain/plitvice-cascades.webp',w:720,h:369},
  {id:'detail-ngorongoro-0',src:'images/terrain/ngorongoro-caldera.webp',w:720,h:314},
  {id:'detail-danakil-0',src:'images/terrain/danakil-salts.webp',w:720,h:319},
  {id:'detail-cookmotus-0',src:'images/terrain/cook-motus.webp',w:720,h:186},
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
 // 북쪽 숲과 산골 호수의 마른 바위·수관 부분. 눈이 덮인 실제 지도 위에만 겹친다.
 var frostSites=['asbyrgi','gullfoss','lenapillars','tianchi','craterlake','moraine','ds_377','ds_650','ds_631','ds_647','aconcagua','belukha'];
 G.LANDSCAPE_FROST={key:'terrain/nature-frost',width:640,height:432,parts:frostSites.map(function(id,i){
   return ['frost-'+id,(i%4)*160,Math.floor(i/4)*144,160,144];
 })};
 // 원화에서 물이 닿는 윤곽. 각 줄은 좌우 끝의 가로 비율과 같은 간격으로 읽은 세로 비율이다.
 G.LANDSCAPE_WATERLINES={
  'detail-cookmotus-0':[[.019,.722,.621,.696,.75,.793,.825,.852,.874,.895,.911,.927,.938,.954,.965,.97,.981,.987,.987,.992,.992,.992,.987,.981,.976,.97,.96,.949,.938,.927],
    [.661,.988,.632,.653,.685,.723,.761,.798,.809,.766,.728,.696,.675,.659,.626],[.408,.654,.234,.239,.245,.255,.255,.261,.261,.255,.255,.255]],
  'detail-icebergs-0':[[.061,.937,.564,.566,.578,.585,.575,.694,.708,.712,.729,.745,.74,.735,.742,.749,.752,.752,.749,.747,.752,.74,.74,.742,.742,.74,.722,.717,.715,.708,.705,.696,.684,.68,.677,.677,.671],
    [.295,.545,.928,.949,.961,.979,.993,.984,.968,.965,.954,.935],[.051,.227,.833,.842,.863,.87,.858,.84,.833,.814],[.707,.866,.872,.886,.903,.898,.893,.877,.865]],
  'detail-causeway-0':[[.65,.9013,.883,.897,.88,.88,.883,.897,.918,.918,.907,.911,.904,.897,.869,.845]],
  'detail-surtsey-0':[[.025,.978,.764,.836,.858,.873,.902,.956,.956,.989,1.0,.975,.956,.953,.949,.956,.945,.916,.909,.924,.938,.931,.938,.913,.865,.855,.865,.865,.833,.815,.76,.735,.716,.731,.724,.709,.665,.665,.618,.524]],
  'detail-seongsan-0':[[.22,.978,.761,.751,.748,.817,.817,.821,.877,.917,.91,.94,.947,.91,.934,.924,.957,.993,.97,.963,.927,.95,.937,.944,.907,.867,.834,.824,.771,.718,.708,.704]],
  'detail-mapuavaea-0':[[.17954,.82346,.887,.875,.941,.961,.977,.984,.977,.992,.949,.953,.949,.949,.973,1,.988,.984,.953,.938,.941,.941,.902,.914,.902,.836,.828,.793]],
  'detail-capri-0':[[.025,.978,.983,.983,.997,1.0,.991,.98,.954,.943,.932,.863,.826,.835,.835,.86,.866,.883,.906,.906,.915,.934,.946,.96,.974,.983,.989,.994,.997,.983,.983,.963,.954,.934,.937,.943,.949,.94,.926,.923]],
  'detail-seychelles-0':[[.025,.977,.866,.944,.964,.964,.972,.978,.986,.997,.997,.972,.972,.964,.941,.938,.941,.941,.941,.93,.902,.88,.868,.86,.863,.866,.854,.835,.812,.801,.793,.765,.77,.776,.77,.768,.759,.739,.728,.697]],
  'detail-galapagos-0':[[.008,.269,.473,.481,.561,.549,.523,.494,.489,.477,.443,.418],[.242,.424,.156,.186,.19,.186,.165,.156,.143],[.205,.982,.717,.717,.743,.869,.899,.89,.899,.865,.899,.924,.928,.983,1.0,.958,.949,.949,.899,.882,.861,.857,.873,.857,.852,.768,.722,.717,.743,.747,.646,.603,.451]]
 };
 G.LANDSCAPE_FORMATIONS=[
  {id:'jebel-shams-limestone',discovery:'jebelshams',lon:57.26,lat:23.24,kind:'jebelshams',width:.33,foot:.69,afterDiscovery:true},
  {id:'yarlung-gorge',discovery:'yarlung',lon:94.982,lat:29.59,kind:'yarlung',width:.33,foot:.72,afterDiscovery:true},
  {id:'uyuni-salt-crust',discovery:'uyuni',lon:-67.49,lat:-20.13,kind:'uyuni',width:.39,foot:.6,afterDiscovery:true},
  {id:'vinicunca-mineral-ridge',discovery:'vinicunca',lon:-71.3,lat:-13.87,kind:'vinicunca',width:.32,foot:.65,afterDiscovery:true},
  {id:'aconcagua-south-face',discovery:'aconcagua',lon:-70.011,lat:-32.733,kind:'aconcagua',width:.35,foot:.66,afterDiscovery:true},
  {id:'belukha-twin-peaks',discovery:'belukha',lon:86.59,lat:49.81,kind:'belukha',width:.32,foot:.64,afterDiscovery:true},
  {id:'rwenzori-stanley',discovery:'ds_643',lon:29.95167,lat:.38583,kind:'rwenzori',width:.43,afterDiscovery:true},
  {id:'gangotri-gaumukh',discovery:'gangotri',lon:79.08,lat:30.93,kind:'gangotri',width:.37,afterDiscovery:true},
  {id:'perito-icefront',discovery:'peritomoreno',lon:-73.025,lat:-50.332,kind:'perito',width:.32,afterDiscovery:true,lakeFront:true},
  {id:'caspian-shore',discovery:'ds_632',lon:49.876,lat:40.212,kind:'caspian',width:.31,afterDiscovery:true,lakeFront:true},
  {id:'aztlan-islet',discovery:'aztlan',lon:-112.52988,lat:41.0033,kind:'aztlan',width:.24,foot:.79,afterDiscovery:true,lakeIslet:true},
  {id:'kuangsi-terraces',discovery:'kuangsi',lon:101.85644,lat:19.70622,kind:'kuangsi',width:.25,afterDiscovery:true},
  {id:'lushan-falls',discovery:'lushan',lon:115.94283,lat:29.77761,kind:'lushan',width:.28,afterDiscovery:true},
  {id:'prismatic-spring',discovery:'prismatic',lon:-110.9309,lat:44.70427,kind:'prismatic',width:.24,afterDiscovery:true},
  {id:'moraine-valley',discovery:'moraine',lon:-116.276,lat:51.188,kind:'moraine',width:.30,afterDiscovery:true},
  {id:'redwood-grove',discovery:'redwood',lon:-124,lat:41.207,kind:'redwood',width:.22,afterDiscovery:true},
  {id:'socotra-grove',discovery:'socotra',lon:54.00746,lat:12.57439,kind:'socotra',width:.21,afterDiscovery:true,islandGrove:true},
  {id:'jiuzhaigou-valley',discovery:'ds_377',lon:103.9,lat:33.2,kind:'jiuzhaigou',width:.39,afterDiscovery:true},
  {id:'plitvice-cascades',discovery:'ds_650',lon:15.61604,lat:44.88045,kind:'plitvice',width:.40,afterDiscovery:true},
  {id:'ngorongoro-caldera',discovery:'ds_387',lon:35.38385,lat:-3.22904,kind:'ngorongoro',width:.42,afterDiscovery:true},
  {id:'danakil-salts',discovery:'ds_644',lon:40.3,lat:14.2417,kind:'danakil',width:.43,afterDiscovery:true},
  {id:'cook-motus',discovery:'cookisles',lon:-159.78,lat:-18.86,kind:'cookmotus',width:.42,afterDiscovery:true},
  {id:'geumgang-peaks',discovery:'ds_379',lon:128.30398,lat:38.71081,kind:'geumgang',width:.40,afterDiscovery:true},
  {id:'tsingy-blades',discovery:'ds_645',lon:44.75,lat:-18.66667,kind:'tsingy',width:.35,afterDiscovery:true},
  {id:'drakensberg-cliffs',discovery:'ds_646',lon:29.53333,lat:-29.36667,kind:'drakensberg',width:.48,afterDiscovery:true},
  {id:'pamir-plateau',discovery:'ds_631',lon:71.99975,lat:39.00194,kind:'pamir',width:.53,foot:.63,afterDiscovery:true},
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
  {id:'elbrus-domes',discovery:'ds_647',lon:42.43787,lat:43.35254,kind:'elbrus',width:.49,foot:.53,afterDiscovery:true},
  {id:'seorak-ridge',lon:128.465,lat:38.125,kind:'granite',width:.50},
  {id:'seorak-spur',lon:128.38,lat:38.20,kind:'granite',variant:1,width:.28},
  {id:'fuji',discovery:'fuji',lon:138.7183,lat:35.35657,kind:'volcano',width:.78},
  {id:'matterhorn',discovery:'matterhorn',lon:7.658,lat:45.976,kind:'matterhorn',width:.44},
  {id:'everest',discovery:'everest',lon:86.925,lat:27.988,kind:'everest',width:.46},
  {id:'machapuchare',discovery:'machapuchare',lon:83.947,lat:28.497,kind:'machapuchare',width:.40},
  {id:'zhangjiajie',discovery:'zhangjiajie',lon:110.43,lat:29.32,kind:'zhangjiajie',width:.39},
  {id:'huangshan-west',lon:117.845,lat:30.26,kind:'huangshan',variant:1,width:.39},
  {id:'huangshan',discovery:'huangshan',lon:118.17,lat:30.13,kind:'huangshan',width:.58},
  {id:'yosemite-wall',discovery:'yosemite',lon:-119.63,lat:37.74,kind:'yosemite',width:.42},
  {id:'canyon-wall',discovery:'canyon',lon:-112.1,lat:36.2,kind:'grandcanyon',width:.49},
  {id:'halong-islets',discovery:'halong',lon:107.29,lat:20.64,kind:'halong',width:.39},
  {id:'phangnga-islets',discovery:'phangnga',lon:98.69,lat:7.855,kind:'phangnga',width:.35},
  {id:'mont-blanc',discovery:'ds_400',lon:6.865,lat:45.83278,kind:'montblanc',width:.54},
  {id:'devils-tower',discovery:'devilstower',lon:-104.715,lat:44.59,kind:'devilstower',width:.22},
  {id:'surtsey',discovery:'surtsey',lon:-20.6,lat:63.3,kind:'surtsey',width:.40,afterDiscovery:true},
  {id:'seongsan-coast',discovery:'seongsan',lon:127.136,lat:33.487,kind:'seongsan',width:.32,afterDiscovery:true},
  // 통가타푸 본섬 남서쪽의 용암 바위턱. 분수 구멍은 뭍에 두고 앞쪽 물금은 바다에 맞춘다.
  {id:'mapuavaea-coast',discovery:'mapuavaea',lon:-175.328,lat:-21.1612,kind:'mapuavaea',width:.18,foot:.54,headland:true,afterDiscovery:true},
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
 // 이투리의 지형은 지도에 자라는 실제 우림 수관이다. 낮은 안개가 그 나무들 사이를 지난다.
 G.LANDSCAPE_GROVES={ds_642:{span:.35,biome:1}};
 // 넓은 바다에서 일어나는 현상은 지도 수면 자체에 그린다. 폭은 지도의 도 단위다.
 G.LANDSCAPE_SEAS={
  bluehole:{kind:'bluehole',span:.31,aspect:.75,mask:true},
  reef:{kind:'reef',span:.46,aspect:.68,mask:true,bed:'barrier'},
  tubbataha:{kind:'reef',span:.43,aspect:.70,mask:true,bed:'atolls'},
  rasmohammed:{kind:'reef',span:.35,aspect:.66,mask:true,bed:'shelf'},
  ramsetu:{kind:'shoal',span:.46,aspect:.59,mask:true},
  azoresridge:{kind:'ridge',point:[-27.79610,38.81582],span:.42,aspect:.68,mask:true},
  qiantang:{kind:'estuary',point:[120.73088,30.21206],span:.26,aspect:.72,mask:true,toward:[-1,.13]},
  maelstrom:{kind:'vortex',point:[12.898,67.724],span:.34,aspect:.61,mask:true},
  corryvreckan:{kind:'vortex',point:[-5.888,56.198],span:.22,aspect:.64,mask:true},
  milkysea:{kind:'glow',span:.39,aspect:.59},
  sargasso:{kind:'weed',span:.43,aspect:.65},
  aurora:{kind:'curtain',span:.42,aspect:.58},
  blacksea:{kind:'swell',span:.42,aspect:.67}
 };
 // 게임의 물가와 실제 호수 표본에서 고른 지점. 탐험대가 조사하는 반경 안에 있다.
 G.LANDSCAPE_BEACH_POINTS={jeju:[126.3462,33.4048],borabora:[-151.524,-16.584],fiji:[177.4,-17.63]};
 G.LANDSCAPE_LAKE_POINTS={
  baikal:[105.2,51.938],deadsea:[35.5897,31.4638],dongting:[112.938,29.312],
  ds_633:[58.41,44.88],ds_636:[35.5571,32.7874],ds_641:[14.4745,13.1898],khovsgol:[100.234,50.546],
  lakevan:[42.6678,38.7588],manasarovar:[81.528,30.596],namtso:[90.938,30.774],
  qinghaihu:[99.976,37.264],titicaca:[-69.4467,-16.0117],toba:[98.6408,2.8899]
 };
 G.LANDSCAPE_RIVERS={
  amazon:{point:[-60.02849,-3.30824],kind:'river',span:.55,aspect:.65,mask:true},
  sanxia:{point:[109.59483,31],kind:'river',span:.35,aspect:.70,mask:true},
  ds_386:{point:[22.864,-19.448],kind:'river',span:.49,aspect:.76,mask:true},
  ds_640:{point:[30.64912,8.11852],kind:'river',span:.48,aspect:.73,mask:true},
  ds_394:{point:[-49.36738,.07966],kind:'bore',span:.46,aspect:.71,mask:true}
 };
 // 경관의 성격에 따라 바람이 일어나는 높이와 물안개의 근원을 정한다.
 // 같은 위도의 화산·호수·사막도 서로 다른 물질을 날리므로 지역 이름이나 위도만으로 고르지 않는다.
 G.LANDSCAPE_AIR={
  snow:'aconcagua belukha damavand ds_400 ds_631 ds_635 ds_643 ds_647 ds_649 everest eyjafjalla gangotri kailash kilimanjaro klyuchevskaya machapuchare matterhorn otgontenger peritomoreno yulong',
  winterPeak:'ds_378 ds_379 ds_380 ds_398 ds_646 ds_648 fuji torrespaine vihren vinicunca',
  winterLake:'baikal khovsgol manasarovar moraine namtso qinghaihu tianchi oymyakon lenapillars',
  sand:'atacama barringer bayanzag deathvalley delicatearch ds_385 ds_629 ds_644 elsentasarkhai gobi huoyan jebelshams khongoryn mingsha mojave monument rubalkhali sahara sinai siwa uluru wadirum whitedesert',
  duneLagoon:'lencois', salt:'uyuni',
  mist:'adamspeak amazon asbyrgi avalon cedars ds_377 ds_386 ds_387 ds_640 ds_642 emeishan everglades guatavita guilin huashan kinabalu pantanal penglai putuo redwood roraima sanxia shilin taishan tor trangan wuyishan yandang yarlung yosemite zhangjiajie',
  tableCloud:'ds_389',seaFog:'ds_396 icebergs skye ultimathule',
  spray:'angelfalls ds_388 ds_650 gullfoss huangguoshu hukou iguazu jogfalls kuangsi lushan nachi niagara orkhonfalls',
  steam:'bromo kamgeysers oldfaithful pamukkale prismatic',
  lakeMist:'craterlake dallake dongting flowers lakevan toba xihu',
  // 이 세 곳은 바위를 앞뒤로 감싸는 전용 안개가 이미 있다.
  karstMist:'halong huangshan phangnga'
 };
 // 사진 속 봉우리·모래 능선·폭포 아래에 맞춘 바람의 시작점과 가로·세로 퍼짐.
 G.LANDSCAPE_AIR_SOURCES={
  bromo:[[.47,.44,.17,.16],[.48,.32,.21,.18],[.53,.23,.27,.19]],
  taishan:[[.28,.69,.38,.15],[.56,.57,.41,.16],[.68,.74,.39,.14]],
  angelfalls:[[.48,.72,.30,.27],[.58,.75,.31,.29],[.50,.82,.45,.19]],
  gullfoss:[[.39,.40,.32,.19],[.55,.81,.36,.22],[.66,.84,.32,.20]],
  huangguoshu:[[.32,.71,.35,.25],[.48,.68,.39,.26],[.62,.60,.32,.27]],
  hukou:[[.31,.65,.37,.24],[.52,.63,.42,.28],[.70,.67,.39,.26]],
  iguazu:[[.29,.55,.31,.27],[.53,.65,.30,.22],[.71,.80,.29,.22]],
  jogfalls:[[.37,.67,.26,.22],[.50,.69,.31,.24],[.57,.75,.31,.23]],
  nachi:[[.47,.75,.27,.24],[.57,.75,.25,.22],[.52,.80,.35,.18]],
  niagara:[[.32,.63,.33,.30],[.53,.61,.39,.31],[.69,.59,.34,.31]],
  orkhonfalls:[[.40,.62,.29,.20],[.48,.63,.30,.23],[.55,.66,.31,.20]],
  jebelshams:[[.22,.54,.42,.16],[.56,.35,.54,.16],[.74,.65,.44,.17]],
  yarlung:[[.27,.79,.39,.13],[.49,.56,.34,.19],[.62,.29,.29,.16]],
  uyuni:[[.24,.65,.48,.11],[.48,.76,.57,.10],[.72,.58,.47,.09]],
  vinicunca:[[.65,.14,.50,.17],[.46,.32,.45,.16],[.29,.58,.41,.15]],
  kuangsi:[[.50,.39,.38,.29],[.43,.71,.42,.31],[.67,.85,.33,.26]],
  lushan:[[.5,.55,.33,.32],[.56,.85,.38,.34],[.24,.79,.31,.28]],
  prismatic:[[.43,.41,.37,.32],[.59,.44,.36,.34],[.52,.59,.33,.29]],
  yosemite:[[.22,.79,.37,.22],[.52,.65,.43,.26],[.74,.50,.32,.24]],
  zhangjiajie:[[.27,.66,.51,.28],[.50,.49,.57,.24],[.73,.56,.42,.22]],
  redwood:[[.28,.69,.5,.25],[.48,.59,.57,.24],[.69,.76,.43,.24]],
  everest:[[.48,.16,.53,.22],[.63,.29,.48,.25],[.40,.45,.50,.22]],
  machapuchare:[[.34,.18,.47,.22],[.69,.16,.48,.22],[.53,.44,.48,.18]],
  ds_643:[[.45,.14,.51,.19],[.72,.15,.45,.19],[.58,.44,.53,.21]],
  gangotri:[[.37,.25,.45,.15],[.62,.35,.49,.17],[.77,.22,.34,.18]],
  peritomoreno:[[.28,.22,.48,.18],[.55,.18,.54,.17],[.72,.31,.42,.16]],
  ds_377:[[.31,.64,.48,.23],[.55,.52,.44,.22],[.68,.72,.56,.18]],
  ds_650:[[.23,.68,.30,.28],[.48,.84,.34,.35],[.74,.70,.33,.30]],
  ds_387:[[.27,.48,.62,.20],[.53,.49,.56,.20],[.69,.59,.43,.19]],
  ds_644:[[.22,.50,.48,.17],[.64,.61,.68,.18],[.47,.86,.59,.15]],
  ds_389:[[.25,.32,.50,.37],[.53,.23,.77,.44],[.73,.40,.46,.33]],
  ds_385:[[.68,.15,.53,.25],[.44,.43,.57,.22],[.37,.78,.77,.18]],
  ds_629:[[.27,.46,.54,.26],[.61,.31,.55,.24],[.47,.76,.86,.20]],
  ds_400:[[.44,.23,.62,.23],[.63,.33,.44,.25],[.26,.48,.47,.19]],
  ds_647:[[.37,.18,.53,.23],[.61,.22,.43,.22],[.46,.54,.59,.20]],
  ds_649:[[.69,.15,.46,.22],[.50,.32,.54,.22],[.31,.48,.44,.16]],
  ds_388:[[.28,.58,.44,.37],[.52,.62,.45,.47],[.70,.66,.36,.32]]
 };
 // 원화에서 실제로 물이 보이는 곳의 중심과 가로·세로 반지름. 얼음과 돌에 반사광이 걸리지 않는다.
 // 자연 발견물 주변의 주된 사면, 바닥색, 나무와 작은 식생. 같은 기후권에서도 명소별로 구분한다.
 G.LANDSCAPE_HABITATS={
   granite:{sites:'huangshan taishan huashan emeishan yandang ds_379 lushan nachi',slope:0,soil:'#52593b',trees:'cliff pine cliff reg-0',low:'bank-granite plant-lichen plant-fern'},
   karst:{sites:'trangan zhangjiajie guilin wuyishan shilin phongnha huangguoshu ds_645',slope:1,soil:'#415234',trees:'bamboo reg-4 cliff',low:'bank-moss plant-fern bank-fern'},
   snow:{sites:'everest kailash machapuchare gangotri yulong belukha torrespaine otgontenger aconcagua ds_631 ds_643 ds_647 ds_649 ds_400 matterhorn',slope:2,soil:'#69707b',trees:'',low:'bank-slate bank-snow bank-granite'},
   alpine:{sites:'vihren yosemite yarlung ds_648 moraine ds_377 tianchi craterlake',slope:0,soil:'#4d5347',trees:'fir reg-6 pine',low:'plant-lichen bank-granite bank-moss'},
   conifer:{sites:'cedars redwood devilstower kamgeysers prismatic oldfaithful lenapillars oymyakon asbyrgi',slope:1,soil:'#464830',trees:'cedar fir reg-6',low:'plant-fern bank-gravel plant-juniper'},
   temperate:{sites:'niagara ds_650 mammothcave dallake tor',slope:1,soil:'#536033',trees:'reg-4 beech birch oak',low:'bank-moss plant-berry bank-fern'},
   rainforest:{sites:'adamspeak angelfalls iguazu youth guatavita roraima jogfalls kinabalu kuangsi chocolatehills',slope:1,soil:'#314724',trees:'reg-3 tropical kapok',low:'detail-broadleaf-amazon plant-fern plant-heliconia detail-fern-amazon'},
   lakeside:{sites:'baikal khovsgol',slope:0,soil:'#525946',trees:'fir reg-6',low:'bank-shingle bank-sedge plant-lichen'},
   highlake:{sites:'manasarovar qinghaihu namtso titicaca',slope:2,soil:'#89724d',trees:'',low:'bank-granite plant-lichen plant-steppe'},
   drylake:{sites:'ds_633 ds_636 ds_641 deadsea lakevan',slope:5,soil:'#aba46b',trees:'',low:'bank-shingle bank-gravel plant-straw'},
   sound:{sites:'dongting sanxia',slope:1,soil:'#486639',trees:'willow bamboo reg-4',low:'bank-reeds bank-marsh bank-sedge'},
   wetland:{sites:'everglades pantanal amazon ds_640 ds_386 toba',slope:1,soil:'#3e5633',trees:'reg-3 tropical palm',low:'bank-reeds bank-marsh bank-sedge plant-cattail'},
   savanna:{sites:'serengeti ds_387 ds_388 kilimanjaro solomon ds_646',slope:5,soil:'#a58337',trees:'flat',low:'detail-grass-plume plant-savanna detail-grass-savanna'},
   heath:{sites:'flowers ds_389 pergusa hermescave orkhonfalls',slope:0,soil:'#817343',trees:'reg-7',low:'plant-sage plant-berry plant-meadow'},
   basalt:{sites:'bromo gullfoss vinicunca cerrorico gobi',slope:0,soil:'#715942',trees:'',low:'bank-slate plant-lichen bank-gravel'},
   redrock:{sites:'uluru canyon monument wadirum bayanzag huoyan delicatearch bryce jebelshams sinai',slope:3,soil:'#ae6237',trees:'',low:'shelf plant-sage plant-straw'},
   dune:{sites:'sahara ds_385 ds_629 mingsha elsentasarkhai khongoryn rubalkhali',slope:4,soil:'#c78a49',trees:'',low:'shelf'},
   steppe:{sites:'mojave barringer deathvalley atacama hukou monumentrocks',slope:5,soil:'#a78157',trees:'',low:'shelf plant-dwarf plant-straw'},
   mineral:{sites:'uyuni pamukkale whitedesert lencois ds_644 pinklake',slope:6,soil:'#cdc2a8',trees:'',low:'bank-shingle bank-gravel'}
 };
 // 양쪽 경사가 크게 다른 곳은 사면의 끝과 주향을 직접 정한다.
 // [발치의 가로 위치, 기준선에서 아래로 내려간 거리, 너비, 높이, 사면 종류]는 명소 그림 폭을 기준으로 한다.
 G.LANDSCAPE_SPURS={
   niagara:[[-.13,-.30,1.02,.46,1],[.09,-.07,.59,.37,1],[.95,-.20,.75,.62,1],[1.19,-.04,.67,.29,1]],
   iguazu:[[-.14,-.28,.77,.58,1],[.13,-.11,.53,.68,1],[1.06,-.02,.86,.66,1]],
   lushan:[[-.16,-.31,.95,.82,1],[.14,-.27,.61,.83,0],[.91,-.11,.72,.58,1]],
   ds_388:[[-.16,-.06,.94,.39,5],[.09,.02,.59,.37,1],[.95,-.01,.72,.38,1]],
   ds_379:[[-.20,-.1,.97,.64,0],[.11,.035,.62,.56,0],[.86,-.04,.59,.36,0]],
   canyon:[[-.01,-.13,.97,.52,3],[.13,.12,.62,.45,3],[.84,.085,.60,.55,3]],
   monument:[[-.22,-.09,.94,.32,3],[.99,-.12,.72,.43,3],[1.15,.02,.74,.27,3]],
   uluru:[[-.19,.01,.98,.23,3],[.96,-.04,.64,.22,3],[1.19,-.04,.67,.17,5]],
   kilimanjaro:[[-.04,-.01,.87,.51,1],[.87,-.02,.73,.47,1],[1.13,.04,.92,.32,5]],
   roraima:[[-.13,-.17,.95,.82,1],[.20,-.09,.65,.59,1],[.99,.02,1.08,.60,1]],
   moraine:[[.01,-.26,.87,.90,2],[-.08,-.01,.63,.52,1],[.96,-.15,.84,.69,0]],
   ds_377:[[-.07,-.10,.74,.51,1],[1.02,-.19,1.03,.65,1],[.95,.04,.89,.44,0]]
 };
 // 물이 빠져나가는 홈의 가로·세로 위치, 소의 너비, 지도에서 확인한 하류 방향. 방향이 없으면 소에서 끝난다.
 G.LANDSCAPE_OUTLETS={
   niagara:[.46,.82,.43,-.27,-.07], iguazu:[.61,.86,.29,-.25,.16], ds_388:[.54,.69,.23,.04,.23],
   lushan:[.59,.90,.32,.02,.06], kuangsi:[.55,.87,.29,-.04,.1], hukou:[.51,.83,.36,-.23,.30],
   angelfalls:[.53,.84,.19], gullfoss:[.65,.88,.24], ds_650:[.55,.87,.35], huangguoshu:[.49,.83,.39],
   nachi:[.50,.84,.24], jogfalls:[.66,.87,.19], orkhonfalls:[.59,.72,.26],
   canyon:[.55,.88,.10,0,.14],yarlung:[.15,.92,.11,-.03,.06]
 };
 G.LANDSCAPE_POOL_LIGHTS={
  chilika:[[.46,.37,.105,.021],[.68,.46,.068,.018],[.32,.10,.052,.012]],
  pergusa:[[.42,.47,.14,.051],[.61,.44,.102,.040],[.49,.59,.113,.027]],
  pinklake:[[.45,.43,.13,.034],[.63,.56,.14,.047],[.47,.64,.105,.029]],
  angelfalls:[[.52,.84,.035,.015]],
  gullfoss:[[.66,.90,.095,.016],[.50,.48,.075,.016]],
  huangguoshu:[[.46,.83,.13,.038],[.62,.88,.096,.021]],
  hukou:[[.52,.85,.12,.019],[.69,.85,.094,.021]],
  iguazu:[[.62,.89,.068,.021],[.53,.71,.035,.016]],
  jogfalls:[[.66,.858,.041,.024],[.70,.92,.048,.018]],
  nachi:[[.49,.861,.103,.035],[.56,.819,.052,.019]],
  niagara:[[.45,.84,.112,.032],[.63,.78,.071,.023]],
  orkhonfalls:[[.59,.676,.091,.03],[.69,.747,.045,.015]],
  'detail-yarlung-0':[[.146,.945,.031,.012],[.319,.812,.021,.009],[.445,.606,.012,.008]],
  'detail-uyuni-0':[[.30,.34,.058,.015],[.25,.362,.034,.011]],
  'detail-kuangsi-0':[[.53,.427,.12,.021],[.365,.763,.107,.024],[.548,.855,.103,.025]],
  'detail-lushan-0':[[.593,.902,.070,.022],[.720,.905,.044,.013]],
  'detail-moraine-0':[[.50,.69,.135,.057],[.59,.759,.10,.032],[.39,.641,.055,.020]],
  'detail-prismatic-0':[[.483,.452,.121,.043],[.41,.474,.042,.016]],
  'detail-grandcanyon-0':[[.46,.678,.029,.042],[.553,.875,.034,.034],[.557,.511,.022,.027]],
  'detail-yosemite-0':[[.707,.866,.047,.012],[.79,.924,.038,.013]],
  'detail-jiuzhaigou-0':[[.49,.59,.17,.045],[.54,.72,.14,.047],[.36,.77,.075,.029]],
  'detail-plitvice-0':[[.51,.46,.10,.027],[.79,.82,.095,.038],[.56,.91,.071,.029]],
  'detail-danakil-0':[[.26,.57,.081,.027],[.40,.43,.053,.017],[.59,.74,.080,.025]],
  'detail-ngorongoro-0':[[.74,.367,.071,.017]],
  'detail-perito-0':[[.62,.76,.084,.034],[.44,.86,.065,.021],[.79,.67,.052,.027]],
  'detail-caspian-0':[[.66,.52,.19,.058],[.59,.70,.18,.054],[.71,.82,.12,.039]]
 };
 // 물줄기별로 윗단과 떨어지는 자리를 잇는다. 마지막 값은 원화 너비에 대한 물줄기의 반폭이다.
 G.LANDSCAPE_FALLS={
  angelfalls:[[.526,.106,.514,.75,.016],[.553,.118,.552,.74,.012]],
  gullfoss:[[.28,.246,.337,.397,.013],[.414,.231,.462,.389,.018],[.465,.572,.508,.799,.015],[.615,.526,.650,.791,.02],[.691,.523,.702,.787,.017]],
  huangguoshu:[[.164,.356,.163,.697,.008],[.300,.342,.32,.695,.015],[.434,.381,.473,.695,.019],[.537,.371,.515,.642,.016],[.674,.331,.649,.517,.015],[.789,.333,.796,.475,.011]],
  hukou:[[.313,.184,.369,.509,.019],[.421,.217,.488,.590,.023],[.596,.187,.576,.55,.018],[.73,.173,.679,.493,.020]],
  iguazu:[[.179,.331,.214,.536,.010],[.317,.281,.338,.555,.013],[.391,.274,.406,.545,.012],[.527,.189,.534,.369,.016],[.567,.493,.526,.664,.016],[.756,.569,.711,.782,.017]],
  jogfalls:[[.388,.288,.380,.635,.014],[.499,.324,.499,.69,.023],[.528,.327,.530,.697,.013]],
  nachi:[[.574,.211,.516,.747,.02],[.591,.213,.547,.741,.013]],
  niagara:[[.239,.328,.30,.568,.017],[.401,.242,.426,.526,.021],[.538,.208,.544,.441,.018],[.666,.217,.657,.446,.017],[.770,.26,.732,.508,.021]],
  orkhonfalls:[[.40,.226,.437,.576,.013],[.459,.232,.494,.609,.011]],
  'detail-kuangsi-0':[[.49,.197,.50,.366,.017],[.59,.195,.60,.35,.012],[.280,.534,.279,.68,.013],[.446,.553,.420,.70,.019],[.634,.649,.615,.801,.014],[.75,.678,.734,.786,.012]],
  'detail-lushan-0':[[.537,.246,.512,.532,.014],[.507,.554,.508,.80,.012],[.603,.604,.595,.855,.012],[.255,.533,.245,.748,.014]],
  'detail-yosemite-0':[[.817,.171,.812,.294,.008],[.818,.319,.794,.431,.007],[.755,.446,.738,.491,.005]],
  'detail-plitvice-0':[[.232,.51,.211,.64,.009],[.327,.54,.310,.73,.012],[.444,.57,.48,.85,.011],[.620,.53,.651,.78,.013],[.717,.53,.742,.70,.009]],
  'detail-victoria-0':[[.24,.28,.24,.40,.018],[.35,.30,.344,.46,.019],[.47,.32,.469,.54,.013],[.57,.34,.558,.60,.018],[.68,.36,.677,.55,.016]]
 };
 G.LANDSCAPE_FALL_TINT={hukou:'#f3d6ac'};
})(window.G=window.G||{});
