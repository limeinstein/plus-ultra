/* 가로 전장. 원정과 공성에 각각 다섯 풍경을 섞어 쓰며, 한 일지에서 마지막으로 본 풍경도 기억한다. */
(function (G) {
  'use strict';
  var A = G.LandField = {}, I = G.Img, K = G.FX.landwar.scenery, LA = G.LANDWAR_ART;
  var prefix = 'landwar/backgrounds/';
  A.names = { city: ['성문 앞','시전 거리','관저 뜰','주택가','교역소 앞'], field: ['들길','고갯길','마을 어귀','외곽길','먼 능선'] };
  // 건물 양식, 기본 지형, 지평선에 놓을 산세와 문화권을 보여 줄 건물
  var scenery = A.scenery = {
    iberia: ['iberia','grass','gibraltar-rock','belem'],
    weurope: ['france','forest','mont-blanc','notredame'],
    eeurope: ['easteurope','grass','vihren-ridge','kyivsophia'],
    russia: ['russia','snow','elbrus-domes','kremlin'],
    ottoman: ['ottoman','steppe','ararat-massif','hagiasophia'],
    persia: ['arabia','desert','damavand-ridge','eram'],
    afghan: ['steppe','steppe','pamir-plateau','karez'],
    india: ['india','grass','gangotri-gaumukh','vittala'],
    china: ['china','mountain','huangshan-west','ironpagoda'],
    korea: ['korea','grass','geumgang-peaks','jongmyo'],
    japan: ['japan','forest','fuji-summer-cone','kinkakuji'],
    thai: ['seasia','jungle','phangnga-islets','phrasisanphet'],
    vietnam: ['seasia','jungle','halong-islets','vanmieu'],
    malay: ['seasia','jungle','kinabalu-granite','stpaulhill'],
    java: ['seasia','jungle','krakatau-jungle'],
    moluccas: ['tropic','jungle','mayon-summit'],
    wafrica: ['africa','grass','savanna-foliage','djenne'],
    sahel: ['africa','desert','namib-dunes','askia'],
    congo: ['kraal','jungle','rwenzori-stanley','zimbabwe'],
    ethiopia: ['masai','mountain','danakil-salts','stele'],
    swahili: ['swahili','steppe','kilimanjaro-kibo','kilwa'],
    mexico: ['aztec','mountain','aztlan-lake-islet','templomayor'],
    maya: ['aztec','jungle','amazon-foliage'],
    caribbean: ['tropic','jungle','seychelles-coast','havana'],
    andes: ['inca','mountain','vinicunca-mineral-ridge','potosimint'],
    amazon: ['tropic','jungle','amazon-foliage'],
    woodland: ['woodland','forest','redwood-grove'],
    plains: ['plains','steppe','devils-tower'],
    pueblo: ['pueblo','desert','grand-canyon-gorge'],
    northwest: ['woodland','mountain','moraine-valley'],
    maori: ['tropic','forest','torres-paine-towers'],
    polynesia: ['tropic','jungle','cook-motus'],
    micronesia: ['tropic','jungle','mapuavaea-coast'],
    papua: ['tropic','jungle','krakatau-jungle'],
    australia: ['tropic','steppe','jebel-shams-limestone']
  };
  var style = {ib:'iberia',it:'italy',kr:'korea',jp:'japan',in:'india',pe:'arabia',st:'steppe',sw:'swahili',ru:'russia',an:'inca',az:'aztec'};
  var bases = {
    grass: ['hf_meadow','grass','hf_steppe','forest','hf_meadow'],
    forest: ['hf_meadow','forest','grass','hf_meadow','mountain'],
    jungle: ['hf_jungle','jungle','hf_meadow','hf_jungle','forest'],
    mountain: ['hf_steppe','mountain','hf_meadow','grass','steppe'],
    steppe: ['hf_steppe','steppe','hf_meadow','hf_steppe','grass'],
    desert: ['hf_dunes','desert','hf_steppe','hf_dunes','desert'],
    tundra: ['hf_frost','tundra','hf_steppe','snow','hf_frost'],
    snow: ['hf_frost','snow','tundra','hf_frost','ice'],
    ice: ['hf_frost','ice','snow','hf_frost','tundra']
  };
  function nearest(region, spot) {
    var best = null, dist = Infinity;
    (G.CITY_DATA || []).forEach(function (c) {
      if (LA.regionOf(c.lon,c.lat) !== region || !I.has('backgrounds/'+c.id)) return;
      var d = spot ? Math.hypot(c.lon-spot.lon,c.lat-spot.lat) : 0;
      if (d < dist) { best=c; dist=d; }
    });
    return best;
  }
  A.plan = function (region, city, i, terrain, spot) {
    var def = scenery[region], type = city ? 'city' : 'field', local = spot && spot.style && spot.id != null ? spot : nearest(region,spot);
    var culture = local && style[local.style] || def[0];
    var ground = bases[terrain] ? terrain : def[1], base = bases[ground][i];
    var lot = 'exterior-styles/'+culture+'/', block = ['gate','market','palace','home','trade'][i];
    var emblem = def[3] ? 'landmarks/'+def[3] : lot+'church';
    // 같은 양식의 도시가 국경 양쪽에 있어도 자리를 달리하고 그 지역의 산세를 남긴다.
    var offset = Object.keys(scenery).indexOf(region);
    var vista = local && I.pick(I.chain.bg(local));
    if (!vista) vista = 'backgrounds/319';
    if (city && i !== 3) base = 'hf_stone';
    var keys = [[prefix+base, prefix+ground], [prefix+ground], ['terrain/'+def[2]], [emblem],
      [lot+block,lot+(i===2?'gate':'trade'),lot+'home'], [lot+'home'], [lot+'gate'], vista?[vista]:[]];
    return {region:region,city:city,culture:culture,index:i,offset:offset,name:A.names[type][i],keys:keys,ground:ground};
  };
  A.pick = function (state, region, city, terrain, spot) {
    var hist = state.landFields || (state.landFields = {}), type = city?'city':'field', id = region+'/'+type;
    var data = hist[id] || (hist[id]={}), n = A.names[type].length;
    if (!Array.isArray(data.left) || !data.left.length) {
      data.left = Array.from({length:n},function (_,i) { return i; });
      G.U.shuffle(data.left);
      if (data.left[n-1]===data.last) {
        data.left[n-1]=data.left[0]; data.left[0]=data.last;
      }
    }
    data.last=data.left.pop();
    return A.plan(region,city,data.last,terrain,spot);
  };
  // 사진을 전투 중 매번 합성하지 않는다. 측면 건물 사이에는 병사들이 움직일 자리를 비워 둔다.
  A.load = async function (p) {
    // 탐험에는 도시 건물 전부가 필요하지 않다. 바탕의 대체 후보는 첫 사슬에 들어 있다.
    var images = await Promise.all(p.keys.map(function (keys, i) {
      if (i===1 && (!p.city || p.index===3)) return null;
      if (i===4 && !p.city) return null;
      if (i===6 && (p.city ? p.index===0 : p.index!==1 && p.index!==4)) return null;
      return I.resolve(keys);
    }));
    var im = images.map(function (r) { return r && r.img; }), i=p.index, base=images[0]||images[1];
    if (!base) return null;
    var cv=document.createElement('canvas');cv.width=K.width;cv.height=K.height;
    var c=cv.getContext('2d');c.scale(K.width/1000,K.height/440);c.imageSmoothingQuality='high';
    // 먼 풍경과 평지를 같은 화소 경계에 잇는다. 확대할 때도 이 선을 고정한다.
    var floor = Math.round(K.floorY * K.height / G.FX.landwar.grid.worldH) * 440 / K.height;
    function surface(source, opacity) {
      var img=source.img, w=img.width/K.zoom[i], x=(img.width-w)*K.focus[i];
      var split=img.height*(K.groundStart[source.key.slice(prefix.length)] || K.groundStart[p.ground]);
      var top=split/K.zoom[i], bottom=(img.height-split)/K.zoom[i];
      c.save(); c.globalAlpha=opacity;
      if (i===3 || i===4) { c.translate(1000,0); c.scale(-1,1); }
      c.drawImage(img,x,split-top,w,top,0,0,1000,floor);
      c.drawImage(img,x,split,w,bottom,0,floor,1000,440-floor);
      c.restore();
    }
    // 먼 산과 건물의 아랫부분을 마을 안개에 묻어, 다른 높이의 하늘에 건물이 뜨지 않게 한다.
    function object(img,x,y,h,alpha,flip,wide) {
      if (!img) return;
      // 양옆 맨 아래의 가까운 건물을 제외하고 원경은 평지 앞에서 끝낸다.
      if (y <= K.skylineHeight) {
        y *= floor / K.skylineHeight;
        h = Math.min(h, y-K.roofMargin);
      }
      var w=h*img.width/img.height*440/G.FX.landwar.grid.worldH*1000/G.FX.landwar.grid.worldW*(wide||1);
      var cut=document.createElement('canvas');
      cut.width=Math.ceil(w*2.4);cut.height=Math.ceil(h*2);
      var tile=cut.getContext('2d'), veil=tile.createLinearGradient(0,0,0,cut.height);
      tile.drawImage(img,0,0,cut.width,cut.height);
      veil.addColorStop(wide ? .48 : .79,'black'); veil.addColorStop(1,'transparent');
      tile.globalCompositeOperation='destination-in'; tile.fillStyle=veil; tile.fillRect(0,0,cut.width,cut.height);
      c.save(); c.translate(x,y); if (flip) c.scale(-1,1);
      c.globalAlpha=alpha;
      if (!wide) {
        c.save();c.translate(-4,-h*.075);c.scale(w*.75,h*.10);
        var shadow=c.createRadialGradient(0,0,0,0,0,1);
        shadow.addColorStop(0,'rgba(29,25,15,.5)');shadow.addColorStop(1,'transparent');
        c.fillStyle=shadow;c.fillRect(-1,-1,2,2);c.restore();
      }
      c.drawImage(cut,-w/2,-h,w,h);c.restore();
    }
    surface(base,1);
    if (p.city && i!==3) surface(images[1]||base,[.30,.18,.06,0,.23][i]);
    if (im[7]) {
      var city=im[7], skyline=document.createElement('canvas');
      skyline.width=K.width;skyline.height=330;
      var sc=skyline.getContext('2d'), mask=sc.createLinearGradient(0,146,0,330);
      mask.addColorStop(0,'black');mask.addColorStop(1,'transparent');
      sc.drawImage(city,0,0,city.width,city.height*(p.city ? .48 : .38),0,0,K.width,330);
      sc.globalCompositeOperation='destination-in';sc.fillStyle=mask;sc.fillRect(0,0,K.width,330);
      c.save();
      c.globalAlpha=p.city?1:.89;
      c.drawImage(skyline,0,0,1000,floor);c.restore();
    }
    var ridge=K.wild[i], rock=im[2];
    if (rock && p.keys[2][0].includes('foliage')) {
      // 식생 그림판에서는 나무 한 칸만 뽑아 쓴다.
      var piece=document.createElement('canvas');piece.width=piece.height=256;
      piece.getContext('2d').drawImage(rock,0,0,256,256,0,0,256,256);rock=piece;
    }
    if (p.city) {
      var at=K.building[i], left=at[0]<500;
      var slope = (p.offset%5)*29, centerX = left ? 754+slope*.35 : 186+slope*.35;
      object(rock,455+slope,123,70+(p.offset%3)*10,.54,false,1.9);
      object(im[3],centerX,148,103,.93);
      object(im[5],left?centerX-65:centerX+65,153,56,.84);
      object(im[5],left?centerX+70:centerX-70,152,69,.86,true);
      if (i!==0) object(im[6],left?933:66,164,114,.91,true);
      object(im[4],at[0],at[1],at[2],1);
    } else {
      object(rock,ridge[0],ridge[1]+46,ridge[2]+26,.75,false,1.78);
      if (i===2 || i===3) object(im[5],i===2?62:926,166,92,.9);
      var center = [777,299,549,721,179][i]+(p.offset%7-3)*11;
      object(im[3],center,134,84,.87);
      object(im[5],center+49,137,46,.78,true);
      if (i===1 || i===4) object(im[6],center-51,141,52,.81);
    }
    var haze=c.createLinearGradient(0,floor-30,0,floor+24);
    haze.addColorStop(0,'transparent'); haze.addColorStop(.52,'rgba(252,225,185,.18)'); haze.addColorStop(1,'transparent');
    c.fillStyle=haze;c.fillRect(0,floor-30,1000,54);
    var sun=K.sun[i]+p.offset*2;
    var glow=c.createRadialGradient(sun,0,0,sun,0,354);
    glow.addColorStop(0,'rgba(255,237,183,'+K.shine[i]+')'); glow.addColorStop(1,'rgba(255,231,163,0)');
    c.fillStyle=glow;c.fillRect(0,0,1000,440);c.fillStyle=K.tint[i];c.fillRect(0,0,1000,440);
    return cv;
  };
})(window.G = window.G || {});
