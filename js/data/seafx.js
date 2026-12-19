/* 지형·바다·배 움직임·물보라의 조정값 (G.FX). 값만 바꿔서 느낌을 다듬을 수 있게 한곳에 모은다.
   · terrain / water 는 WebGL 지형 셰이더에 uniform 으로 넘어간다 (js/world/renderer.js)
   · ship 은 바다 장면의 선체 관성 (js/scenes/sea.js), wake / spray 는 항적·물보라 (js/scenes/seafx.js)
   시간 단위: 'd' = 게임 속 하루(×1 배속에서 실제 1.25초). 거리 단위: 경도·위도의 도(°). 기본 항해 확대에서 1° ≈ 110px, 기함 길이 ≈ 0.35°. */
(function (G) {
  'use strict';
  // 메모리가 작은 기기와 터치 위주의 기기에서는 다시 만들 수 있는 그림을 적게 쥔다.
  var nav = window.navigator || {};
  var compact = (nav.deviceMemory > 0 && nav.deviceMemory <= 4) ||
    (nav.maxTouchPoints > 0 && window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  G.FX = {
    skyDoor: { streetHeight: 250, clearance: 34, portHeight: 94 }, // 리스본에 떠 있는 문과 다른 항구에 서는 문
    title: {                    // 타이틀 전용. 거리와 좌표는 1600×900 무대, 시간은 실제 초
      fps: 24, dwell: 9, fade: .55, refraction: 3.6, strip: 5,
      chartOpacity: .64, broadsideEvery: 4.8,
      sand: {
        clock: { x: 827.5, y: 619.5, radius: 171, hubRadius: 25, width: 1672, height: 941, tickMs: 1000 },
        menuReach: .30, // 단추 높이에서 여백까지의 비율
        surf: {
          rise: 10, retreat: 10, rest: 5, fps: 24,
          width: 960, samples: 256,
          reach: 520, slope: 118, fadeAtEdge: .035,
          shoal: 300, openFrom: .54, openWidth: .49,
          dryGap: 38, dryShoulder: 138, dryPadding: 15,
          sprayReach: 29, maxShoreY: 1024,
          opacity: { shallow: .13, deep: .65, glint: .08, foam: .82 }
        },
        travel: {
          shipLength: 160, turnSeconds: 2.8, entrySeconds: 1.4, waterClearance: 65, offscreenDepth: 1.55,
          shipInterval: 3,
          // 각 물결에 몇 종류가 나오는지 정하고, 탐험대는 명단 순서대로 한 칸씩 넘긴다.
          attendance: [4, 1, 0, 1, 1, 0, 2, 1, 0, 1, 1, 0],
          order: ['foot', 'elephant', 'horse', 'camel'],
          groundClearance: 40, strideOffset: .33,
          ships: [
            { livery: 'black', x: 1328, y: 728, fromX: 1447, angle: 2.16 },
            { livery: 'wine', x: 1514, y: 802, fromX: 1575, angle: 1.99 }
          ],
          groups: {
            foot: {
              approach: [[444, 975], [438, 886], [485, 759], [540, 682]],
              start: 3.5, travelIn: 6.4, turn: 1.35, travelOut: 7.8,
              height: 47, strideHz: 1.5, groundFade: 22,
              members: [
                { sprite: 'captain_m_walk', x: 13, y: 0, lag: 0 },
                { sprite: 'scout_f_walk', x: -37, y: 22, lag: .13 },
                { sprite: 'crew_m_walk', x: 38, y: 44, lag: .26 },
                { sprite: 'crew_m_walk', x: -7, y: 60, lag: .36 }
              ]
            },
            elephant: {
              approach: [[-151, 73], [-35, 75], [66, 84], [157, 82]],
              start: 10.35, travelIn: 1.18, turn: .38, travelOut: 1.27,
              height: 68, strideHz: 1.1, menuClearance: 13,
              members: [
                { sprite: 'captain_f_elephant', x: 0, y: 0, lag: 0 },
                { sprite: 'scout_f_elephant', x: -61, y: 11, lag: .08 }
              ]
            },
            horse: {
              approach: [[1280, -64], [1257, 145], [1225, 474], [1219, 743]],
              start: .55, travelIn: 3.95, turn: .48, travelOut: 8.68,
              height: 68, strideHz: 2.4,
              members: [
                { sprite: 'captain_m_horse', x: 0, y: 0, lag: 0 },
                { sprite: 'male_horse', x: -32, y: 0, lag: .25 },
                { sprite: 'scout_f_horse', x: 34, y: 0, lag: .42 }
              ]
            },
            camel: {
              approach: [[1691, 114], [1568, 159], [1403, 363], [1413, 499]],
              exit: [[1413, 499], [1416, 539], [1546, 514], [1720, 425]],
              start: 10.15, travelIn: 4.65, travelOut: 4.43,
              height: 79, strideHz: 1.3,
              members: [
                { sprite: 'captain_f_camel', x: 0, y: 0, lag: 0 },
                { sprite: 'scout_f_camel2', x: 25, y: -48, lag: .16 },
                { sprite: 'scout_f_camel', x: 55, y: 29, lag: .43 }
              ]
            }
          }
        },
        hands: {
          diameter: 336,
          hour: { scale: .65, dark: '#3e0910', light: '#8e2730', face: '#68101c' },
          minute: { scale: .64, dark: '#050d22', light: '#2a4064', face: '#102440' }
        }
      },
      ships: [
        { type: 'galleon', x: 776, y: 526, len: 126, course: .16, reach: 108, period: 17, phase: .47 },
        { type: 'junk', x: 679, y: 607, len: 104, course: 3.04, reach: 72, period: 15, phase: .38 },
        { type: 'carrack', x: 861, y: 473, len: 65, course: .12, reach: 59, period: 19, phase: .64 }
      ]
    },
    singAlong: {          // 싱어롱 자막 (js/ui/singalong.js) — 초 단위
      lead: 0.12,         // 줄이 바뀌는 것을 소리보다 이만큼 먼저 보여 준다
      hold: 1.2,          // 줄을 다 부른 뒤 이만큼은 그 줄을 그대로 둔다
      breakMin: 5,        // 줄 사이가 이보다 길면 「♪ 간주 ♪」
      count: 3,           // 다음 줄까지 이만큼 남으면 ●●● 로 센다
      tail: 2.5           // 마지막 줄 뒤 이만큼 지나면 ♪ 만 남긴다
    },
    concertDice: {
      width: 1000, height: 515, floor: 420, left: 44, ceiling: 406,
      dropLanes: [-1, -.7, -.36, 0, .36, .7, 1], dropSpread: 320,
      step: 1 / 120, gravity: 766, restTime: .24, radius: 43, viewTilt: .48,
      // 처음에는 비스듬히 내리꽂고 첫 반동을 크게 준다. 두 번째부터는 힘을 빨리 빼서 득점할 틈을 둔다.
      drop: { height: 331, down: 145, across: 610, spin: 1.78, brake: 1.4, brakeTime: .29 },
      rebound: { floor: [.85, .55, .36], stopSpeed: 84, wall: .91, wallKick: 28, wallLift: 67, ceiling: .44,
        airDrag: .10, spinDrag: .34, tapSpeed: 816, saveSpeed: 778, riseGravity: 1260,
        tapSide: 335, tapSpin: 17, spinMax: 22, spinKick: .48,
        diceRadius: .79, diceRestitution: .76, clashSpeed: 80 },
      // 빛꼬리는 실제 궤적을 따라간다. 충격파는 강한 충돌과 받아치기에서만 보인다.
      trail: { interval: .018, samples: 13, threshold: 125, fullSpeed: 640, width: 18, stretch: .17 },
      impact: { threshold: .68, rays: 14, radius: 123, seconds: .215, spring: .18, recoil: .29,
        floorSpeed: 685, wallSpeed: 510, clashSpeed: 645, tapShake: 4.4 },
      instrument: { drumShake: 11, drumShakeMs: 360, windClearance: 1.5, windLift: 1.12,
        stringRebound: .90, stringMinBounce: 245 },
      flare: {
        wind: { color: '#a7dfff', white: '#f2fcff', life: .64, sparks: 16 },
        wall: { color: '#ffc36e', white: '#fff0bb', life: .40, sparks: 28, shake: 7.2 },
        floor: { color: '#ff9b42', white: '#fff1c6', life: .32, sparks: 17, shake: 3.6 },
        tap: { color: '#ffb638', white: '#fff7d5', life: .45, sparks: 31 },
        rescue: { color: '#81f1c8', white: '#f3ffdb', life: .63, sparks: 37 },
        clash: { color: '#8eceff', white: '#f7faff', life: .43, sparks: 24 },
        blank: { color: '#ff836f', white: '#ffe0b2', life: .38, sparks: 18 }
      },
      helpHeight: 35, helpLife: .44, shotAt: .5, shotSeconds: 3.8, cheerFlash: 440,
      valueFlash: .38,
      lanterns: [[6, 6], [15, 15], [25, 5], [75, 5], [85, 15], [94, 6]],
      lights: {
        // 음원의 낮은 소리에서 잰 분당 박자와 첫 박(초). 조명만 재생 위치를 따라간다.
        beats: { africa: [136, 0], america: [128, .405], china: [93.35, .297], iberia: [126.05, 0],
          japan: [124.05, .132], night: [62.1, .327], steppe: [125.8, .031] },
        // 후렴과 마지막 합창 구간(초). 녹음이 없을 때는 반주 박자에 맞춘다.
        chorus: { africa: [[42.7, 57.1], [102.7, 130.9]], america: [[59.7, 83], [129.4, 164]],
          china: [[50.4, 78.6], [114.6, 158.6]], iberia: [[88.6, 112], [176, 209]],
          japan: [[57.8, 86.8], [153.4, 198]], night: [[33.9, 62.2], [148.3, 176]],
          steppe: [[60.8, 87.1], [137.3, 168.1]] },
        chorusBeats: [8, 20], bloomSeconds: .85, petals: 16, bloomRadius: .37,
        // 고장별 왼편과 오른편 등불. 한양의 단청, 북해의 청색 유리, 인도양의 비단처럼 배경에서 색을 따왔다.
        lanternColors: {
          kr: ['#44efcd', '#ff7065'], 0: ['#4edaff', '#ffc96d'], 1: ['#73baff', '#59f6d3'],
          2: ['#ff8ecf', '#ab94ff'], 3: ['#31f7e3', '#ff68ac'], 4: ['#4addfe', '#ffc059'],
          5: ['#ff9a42', '#ff60bd'], 6: ['#ffc357', '#ff5a5a'], 7: ['#73dfff', '#ffa654'],
          8: ['#51ecc2', '#ffd144'], 9: ['#82adff', '#ff8bc9'], 10: ['#3ae8ed', '#ff7957']
        },
        fps: 30, maxPixels: 1600, previewSpeed: .42, turnSeconds: 12,
        radius: .084, center: .103, rows: 14, columns: 28, flecks: 126, lightsPerSide: 95, nearPerSide: 22,
        colors: ['#59edff', '#ff68bb', '#ffdd85', '#c5acff'],
        accent: { drum: '#ffb854', wind: '#61e9ff', strings: '#ff83d5', rescue: '#80ffd1', cheer: '#ffe38f' },
        accentSeconds: .86, ribbonSeconds: 2.4, ribbons: 76, waveSeconds: 2.1
      },
      fanRise: .33, fanPulse: 5.1
    },
    // 항해·탐험의 시가지와 부두는 3배 시점에서 한 번 배치한 뒤 지면과 함께 확대한다.
    cityModels: { referenceZoom:330, width:[0,100,130,192], chart:[0,47,64,91],
      search:132, shoreSearch:68, plansPerFrame:3, prepareMs:3,
      harbor:{width:[0,46,62,121],
        smallChart:{x:.90,y:.35,width:.68},
        landward:.40, moveMax:.49, coastSearch:56, scales:[1,.86,.72,.60,.49]},
      principal:[0,.67,.61,.62], landmark:[0,.67,.62,.58], principalRise:.67,
      shade:'rgba(28,22,13,.30)', principalFilter:'contrast(1.10) saturate(1.09) brightness(1.08)',
      principalCache:{limit:80,side:224}, label:{paper:'rgba(25,24,19,.86)',ink:'#fff0c9',edge:'rgba(209,172,103,.78)'},
      settlementSlots:{lairwatch:[-.067,-.12,.72],lairhq:[-.067,-.12,.58],govhall:[-.067,-.12,.58],inspector:[.27,-.068,.29]},
      watchRise:.72,
      compactBlocks:[.84,.68,.52,.40,.30],
      settlementCompact:{scales:[.82,.64,.48,.36,.27,.20,.15],search:.40,spacing:[.23,.18]},
      props:{'skull-cave':{width:.66,min:24,max:37},'supply-wagon':{width:.56,min:21,max:34},
        x:-.61,y:.21,chartWidth:.60,chartMin:11,chartMax:20,search:72,scale:[1,.82,.66,.52],
        compact:[.60,.48,.36,.27],compactRings:[0,2,4,6,9,13],foot:[.45,.21],margin:.08} },
    mapRuins: { width:[32,43,57], close:[43,56,69], chart:[24,30,35], zoomStart:165, zoomEnd:480,
      shoreStep:.025, shoreBands:8, shadowOpacity:.19, iconCache:48, coverCache:16, coverPixels:262144, stonehengeClearing:[.22,.15] },
    // 탐험에서 건물 한 채의 폭을 단위로 삼는다. 해도와 도시의 크기·발견 위치는 그대로 둔다.
    ruinSetting: {width:[.138,.181,.234],far:104,near:310,pixels:180,cache:24,zoomReuse:.14,margin:.71,above:.33,below:.71,
      bank:{radius:.61,step:.023,rings:7,directions:16,grid:34,lip:.008,edge:.019},
      ground:[1.36,1.36,1.42,1.56,1.48,1.56,1.56,1.56],shade:.26,contact:.53,reflected:.24,
      low:[.022,.041],tree:[.062,.102],groves:[7,9,3,0,0,1,5,0],edge:.34,foot:.89,
      terrace:[.27,.72],rim:[.4,.84],wash:.38,rock:[.14,.25],softness:.018,
      foliage:[.035,.13,.71],snow:.50,high:2850,hill:1350,wood:3050,
      path:{length:.58,width:.062,opacity:.54,steps:24}},
    // 단서 안개의 크기와 농도. 색마다 그늘진 연기와 빛을 받은 연기를 한 쌍으로 둔다.
    discoverySign: { world:53, plant:40, chartScale:2.35, chartMin:23, chartMax:31, tile:96,
      frames:20, seconds:4.6, worldAlpha:.83, chartAlpha:.9, paperTone:.34, blinkSeconds:2.4, blinkMin:.4,
      chartRing:{radius:.64, feather:.115, drift:.065, opacity:.84},
      colors:{ geo:['#797e88','#fff8e9'], water:['#567e98','#e5faff'], nature:['#648081','#e2f6e6'],
        ruin:['#967867','#fff0d8'], treasure:['#a58b58','#fff1bf'], creature:['#956f6d','#ffe7dd'],
        people:['#81718b','#f4e6fd'], trade:['#8c826b','#f7edd6'], leaf:['#65866c','#e0f2c8'],
        guardian:['#a86154','#ffdcc9'] } },
    greatWall: {
      unit: .12, ruined: 1, intact: 8, // 위도 1도를 거리 단위로 삼아 같은 길이로 나눈다.
      width: .019, height: .020, ruinHeight: .003, detailZoom: 290,
      corner: .032, bendTolerance: .018, joinGap: .005, towerEvery: 7, towerGap: .48, towerWidth: .076,
      ridgeWidth: .23, ridgeSample: .13, ridgeRelief: [80, 380], reliefOpacity: .32, masonryRepeat: .086
    },
    treasure: { ink:[70,43,28], gold:[245,187,66], paperRadius:16, mapRadius:[15,22], scale:.039, flat:.76,
      glow:'#ffc251', glowBlur:8, digSeconds:2.1, digSize:26 },
    peopleTraces: { reach:[1.35,2.6], lead:1.1, settle:.62, zoom:[55,135], height:[18,48], humanWorld:.126,
      runners:3, dancers:4, runSeconds:4.7, strideSeconds:.54, danceSeconds:1.36, runLength:.69,
      clearingRadius:.10, nearbyForest:.43, canopyRadius:.085, bank:1, treeMaskMin:24, danceCover:.72,
      opacity:.9, ink:'#171d18', farInk:'#272c23', ground:'#221b13' },
    ruinTraces: {
      reach:[1.35,3.65], lead:.65, coastReach:1.6, cacheMove:.12, sites:3, siteGap:.24,
      area:.17, coastStep:.055, coastSteps:6, minZoom:35, fullZoom:95,
      pieceWorld:.129, piecePx:[8,53], screenPad:112, opacity:.92, underwater:.63, mirage:.58,
      dust:{opacity:.105, pieces:2, motes:4, seconds:7.4, rise:.38, drift:.53},
      shadow:{ tile:[160,96], density:64, cache:96, opacity:.39, blur:.028, contact:.24,
        underwater:{ projection:.63, opacity:.57, blur:.055, color:'#204245' } },
      // 볕을 받는 윗면, 벽면, 그늘진 돌, 틈, 섞여 남은 색.
      stone:{
        ashlar:['#ccc1a6','#9e8e74','#756956','#514638','#b6a282'],
        classical:['#dfd8c4','#b7ad96','#897e68','#625844','#d3c5ac'],
        megalith:['#b1b2a1','#8c8d7d','#626554','#505242','#a2a688'],
        nile:['#e0c185','#ba9a63','#927544','#70552f','#b28653'],
        dryStone:['#b09d80','#8f7b61','#665945','#4d4134','#a88864'],
        persian:['#cbbb9b','#9e8b6c','#76654e','#544538','#b48d60'],
        glazed:['#96a292','#657974','#3e5656','#35433a','#487eb0'],
        adobe:['#cca27c','#a67553','#82563a','#63412e','#6e9899'],
        india:['#d5b491','#aa7d5d','#7d553d','#604130','#ba8872'],
        khmer:['#b8a587','#8c7f65','#69644e','#4a483b','#879269'],
        southeast:['#bca085','#a1785d','#764f3a','#543b2f','#aa6243'],
        china:['#b9b3a1','#8c897d','#636358','#50463a','#986a52'],
        korea:['#bbc0b5','#979e92','#656e66','#47524d','#68797a'],
        japan:['#bab7af','#95948a','#6c6a61','#504e46','#6b7577'],
        maya:['#c4bda0','#a59e80','#7c765b','#575841','#999878'],
        andes:['#b7b1a1','#99968b','#777368','#55534a','#888779'],
        basalt:['#989b92','#747b73','#535d57','#3c453e','#8d957a'],
        iron:['#acada6','#737b7b','#505456','#373f42','#9d6250'],
        submerged:['#7eaaa4','#577d7d','#345f65','#294c52','#70928a']
      }
    },
    // 발견 지형 주변의 바위와 수풀. 그림 폭을 한 단위로 두고 발치 양쪽에 여백을 둔다.
    natureSetting: {fade:[.41,.78],pixels:240,core:420,limit:14,margin:.74,above:.29,below:.53,
      start:18,full:58,terrainGrid:42,bank:.010,feather:.016,shade:.36,edge:.156,foot:.71,
      // 비탈에 모이는 나무와 풀의 크기, 바위 아래 그늘 깊이와 한 무리가 차지하는 폭
      cover:{tree:.079,low:.036,spread:.19,treeGap:.39,edgeFade:.17,light:.19,shadow:.43,
        density:[8,6,5],grove:[4,8],crest:[[.08,.31],[.27,.15],[.51,.22],[.78,.18],[.91,.42]]},
      width:[.16,.236,.279],water:{width:.091,foam:24,period:2.37,depth:.48,samples:56,
        // 깊은 물, 얕은 턱, 젖은 바위와 거품. 황허는 탁한 물빛을 쓴다.
        blue:[[22,76,84],[64,145,140],[88,85,57],[224,249,243]],
        ochre:[[111,66,37],[194,141,76],[108,78,47],[255,238,198]],
        bankSpread:1.71,shallows:.32,tail:.07,rockChance:.29,rockGap:.053,pebbles:15,
        widthScale:{ds_388:1.10,hukou:1.21,iguazu:1.07,niagara:1.29,canyon:1.01,yarlung:.88}}},
    natureLandmark: { worldWidth:[.12,.165,.215], chart:[24,30,35],
      frost:{opacity:.90,snowfall:.51,winterShore:.29},
      blend:{cacheSize:40, land:{inset:.076,base:.13,blur:.024,top:.27,knee:.67},
        sea:{inset:.089,base:.15,blur:.031,top:.14,knee:.60},
        sand:{inset:.13,base:.20,blur:.039,top:.12,knee:.52}},
      hoverMargin:8, foliageOpacity:.85, foliageSummit:.14,foliageSlope:.48,shoreReach:.24,shorePickWidth:.33,shoreInset:.008,peakWidth:.40,
      bankMargin:.18, sampleStep:.023, markerMin:12, worldMarkerMin:3, fitWidth:.33,
      widths:[.96,.72,.54,.42,.33,.26,.20,.15,.10,.07,.04], local:[.08,.17,.28],
      search:[.05,.10,.17,.25,.34,.45,.59,.76,.95,1.18,1.45,1.75,2.10,2.55,3.05,3.65,4.35,5.1] },
    // 숲은 수종과 가지 모양, 높이로 구분하고, 온대 산기슭은 햇빛에 따라 잎의 녹색을 달리한다.
    terrainWorld: { enabled:true, atlasSide:768, forestDensity:.92, nearZoom:96, farZoom:52, chunkBudgetMs:4, forestPaintBudgetMs:3, forestPaintBatch:24,
      plateBatch:4, // 가까운 첫 구역을 보여 준 뒤 아직 준비 중인 숲은 이만큼씩 모아서 합성한다.
      busyBudget:.55, // 화면이 느릴 때 새 구역 계산과 그림 합성에 나눠 쓸 시간의 비율
      projectionKeep:24000, projectionTrim:3000, // 투영 높이 보관 한도와 한 번에 놓아 줄 오래된 좌표 수
      plantsPerChunk:760, forestTileZoom:160, forestDetailZoom:330, forestDetailTiles:32, forestZoomReuse:1.22,
      treeCell:.047, treeWorld:.113, tropicalDensity:1.28, tropicalScale:1.13, forestCacheMargin:120,
      groundBump:.14, rockSlope:[.23,.68], riverShallows:.039, riverBank:.023, landmarkMax:260,
      // 담수의 얕은 턱·강심·호심 색. 네 번째 값은 각각 호수·강의 얕은 폭 배율과 흙탕물 농도다.
      fresh:{shelf:[.30,.661,.572,1.93],channel:[.057,.373,.363,.64],basin:[.047,.248,.345,.39],
        // 초당 흐르는 거리, 잔잔한 물의 속도, 반짝임, 여울의 흰 물거품
        ripple:[.053,.009,.103,.23],bed:[.38,.32,.61,.41],
        // 한 바퀴의 물길 거리, 물가 그늘의 진하기와 폭, 얕은 물빛의 비율
        current:[.48,.23,.53,.77],
        // 상류와 하류를 구분할 반쪽 강폭과 해발고도, 물빛과 얕은 가장자리의 너비
        reach:[.021,.085,85,580],high:[.053,.371,.431,.019],low:[.044,.286,.355,.037],
        motion:[1.24,.79,.108,89], // 상류·하류의 속도 배율, 하류의 반짝임, 물살의 가로 밀도
        broad:[.035,.084,.157,2.23], // 본류의 중심부 시작과 끝, 잔결 밝기와 휘어짐
        // 젖은 자갈, 강둑 반사, 하얀 여울, 얕은 모래톱의 밝기
        surface:[.69,.42,.31,.56],
        // 강심의 비늘 같은 잔결, 얇은 파봉, 하얀 물거품, 잔결을 보일 배율
        riffles:[.093,.178,.36,160],
        // 지면과 같은 좌표에 놓는 여울. 돌에 맞은 물은 하류로 튀고 얕은 둑 앞에서 사라진다.
        rapids:{enabled:true,zoom:[158,367],margin:.55,spacing:.101,scatter:.88,density:.9,jitter:.76,rockChance:.54,
          gap:.007,slopeReach:.072,slope:156,elevation:1430,width:[.022,.066],base:.23,
          maxRadius:21,radius:.048,frequency:1.49,line:.0022,stroke:.25,foam:9,drops:14,
          rise:.87,dropMax:1.13,white:'#edffff',stone:'#253e42',wet:'#b8b694'},
        silt:[.275,.39,.305,.53], // 습한 저위도의 넓은 강에 실린 흙빛과 농도
        // 물가 작은 돌과 풀의 최소·최대 거리, 무리의 밀도와 너비
        verge:{gap:.018,reach:.104,chance:.36,width:[.048,.102],opacity:.94,
          artShare:.84,bankScale:1.43,stoneHeight:.54,tropicalLat:25}},
      estuaryMix:[.14,.075,.47], // 해안에서 담수색이 사라지는 거리·수로 밖 혼합 폭·바다 쪽 담수색 상한
      reliefLift:.000025, reliefBase:250, reliefCell:.35, reliefMax:.075, reliefShoreStart:.06, reliefShoreSlope:.60,
      bridgeMaxSpan:.16, ferryPierLength:.028, ferrySearch:1.2, ferryStep:.012, bridgeWidth:.024,
      inlandWaterRegions:[[-61,-4.8,-49.5,.5],[-75,44,-66,50]], inlandWaterFeather:.24 },
    alpineLandscape: { radius:[1.60,.78], valleyWidth:.115, meadowCeiling:1730,
      rockFrom:1770, snowFrom:1800, snowTo:2370, ridgeRelief:.075, bareFaces:.57,
      meadow:[.39,.48,.24], limestone:[.47,.49,.50], snow:[.88,.93,.97] },
    natureSea:{maxWidth:270,maskSamples:80,bedSamples:240,vortexArms:7,weedRafts:16,auroraRays:66,
      localWater:{minWidth:23,fullWidth:95,ripples:7,seconds:5.1,glint:.41,fallSeconds:1.3,fallStreaks:7,fallLight:.52},
      lake:{kind:'lake',span:.39,aspect:.65,mask:true},
      periods:{vortex:14,glow:12,weed:9,curtain:19,swell:7.2,lake:10,river:9,bore:8.4,estuary:8.4,bluehole:9,reef:8,shoal:7.2,ridge:13}},
    natureAir: { fadeWidth:[15,64], minZoom:65,fullZoom:170,windTurnSeconds:2.8,season:[1,1,.7,.22,0,0,0,0,.08,.35,.75,1],
      // 높이는 지형 원화의 위에서 아래로 잰 비율이다. 폭과 이동 거리도 해당 지형에 비례한다.
      bands:{
        mist:{color:[210,226,228],height:.26,span:1.04,level:.67,drift:.15,seconds:16,alpha:.55},
        tableCloud:{color:[231,235,230],height:.23,span:1.08,level:.27,drift:.20,seconds:13,alpha:.77},
        seaFog:{color:[200,215,220],height:.27,span:1.36,level:.72,drift:.22,seconds:18,alpha:.57},
        lakeMist:{color:[205,229,230],height:.18,span:.94,level:.78,drift:.12,seconds:19,alpha:.40},
        spray:{color:[209,239,245],height:.29,span:.71,level:.79,drift:.10,seconds:5.8,alpha:.70},
        steam:{color:[222,235,231],height:.42,span:.56,level:.47,drift:.13,seconds:7.2,alpha:.64},
        sand:{color:[216,179,121],grainColor:'#e2bf81',height:.14,span:1.14,level:.83,drift:.23,seconds:6.8,alpha:.64},
        salt:{color:[229,223,207],grainColor:'#ebe5d8',height:.09,span:1.02,level:.79,drift:.23,seconds:7.5,alpha:.57},
        snow:{color:[225,238,247],grainColor:'#eef7fc',height:.17,span:.79,level:.28,drift:.24,seconds:5.6,alpha:.67},
        lakeSnow:{color:[216,229,237],grainColor:'#eef7fc',height:.12,span:.89,level:.72,drift:.27,seconds:7.2,alpha:.60}
      },particles:{sand:29,salt:21,snow:34,lakeSnow:23},grainOpacity:.70,snowOpacity:.81 },
    huangshanMist: { center:[118.17,30.13], minZoom:120, fullZoom:260, drift:.019,
      // 각 줄은 중심 상대 좌표, 너비·높이, 짙기다. 아래 골짜기와 중턱에서 따로 흐른다.
      banks:[[-.24,-.08,.94,.24,.79],[.12,-.17,.67,.18,.67],[-.42,-.23,.54,.16,.66],[.25,-.02,.71,.19,.66]] },
    karstBays: { waveSeconds:2.4, reach:.115, contactInset:.025, crestOpacity:.90,
      reflectionDepth:.14, lapHeight:.026, sideDrift:.009, contactSpan:.84,
      mistSeconds:14.4, drift:.12, fadeWidth:[16,65],
      // 바위마다 수면 중심·반너비·기울기를 원화 비율로 잡는다. 안개는 바위 뒤와 앞을 따로 지난다.
      sites:{
        'detail-halong-0':{discovery:'halong',water:[[.17,.743,.168,-.056],[.565,.533,.223,-.008],[.886,.756,.097,-.024],[.39,.960,.088,-.032],[.679,.961,.112,-.018]],
          lips:[[.741,.762,.756,.747,.725,.706,.672],[.516,.547,.556,.550,.537,.528,.525],[.747,.756,.769,.766,.750,.741,.725],
            [.963,.963,.966,.959,.959,.931,.922],[.934,.944,.966,.959,.944,.953,.938]],
          back:[[.50,.41,1.35,.54,.83],[.25,.69,.94,.37,.66]],
          front:[[.52,.63,1.28,.36,.76],[.23,.82,.76,.25,.58],[.79,.34,.57,.20,.41]]},
        'detail-phangnga-0':{discovery:'phangnga',water:[[.236,.968,.223,-.006],[.548,.849,.077,-.004],[.688,.861,.034,-.005],[.853,.981,.042,-.012]],
          lips:[[.975,.984,.975,.960,.972,.975,.966],[.848,.851,.854,.854,.854,.851,.851],
            [.863,.866,.866,.866,.866,.866,.863],[.997,.997,.997,.997,.997,.997,.994]],
          back:[[.49,.39,1.38,.54,.82],[.69,.68,.94,.40,.73]],
          front:[[.44,.61,1.18,.34,.81],[.75,.75,.78,.27,.63],[.17,.34,.61,.22,.46]]}
      } },
    surtsey: { vent:[.51,.22], steamSeconds:3.6, puffs:7, rise:.92, drift:.13, steamWidth:[.045,.20], steamAlpha:.43 },
    shoreSurf: { fadeWidth:[16,64], packetWidth:.38, textureScale:470,
      foamGrain:[62,7.4],foamFlecks:[113,13],foamRim:[84,27,18],filmGlint:.21,
      // 물결이 오가는 거리와 물거품 띠의 폭은 지형 그림의 너비에 대한 비율이다.
      sites:{
        'detail-causeway-0':{reach:.021,band:.025,strength:.84},
        'detail-cookmotus-0':{reach:.030,band:.036,strength:.86},
        'detail-icebergs-0':{reach:.024,band:.023,strength:.59},
        'detail-surtsey-0':{reach:.052,band:.055,strength:.94},
        'detail-seongsan-0':{reach:.045,band:.052,strength:.84},
        'detail-mapuavaea-0':{reach:.065,band:.075,strength:.98},
        'detail-capri-0':{reach:.031,band:.038,strength:.74},
        'detail-seychelles-0':{reach:.063,band:.062,strength:.76},
        'detail-galapagos-0':{reach:.043,band:.052,strength:.88}
      } },
    tongaBlowhole:{vent:[.584,.443],height:.23,width:.09,drops:24,opacity:.84},
    terrainBiomes:{tileDegrees:.72,materialBlend:.42,decorCell:.16,detailMaxPx:260,formationFoot:.93,
      // 산 그림의 해안 여백·검사 간격(도), 이름 있는 산의 최대 이동과 축소 순서, 작은 곁봉의 최소 배율
      coastFit:{gap:.016,step:.011,rawSlack:.12,move:[.036,.072,.12,.17,.22],directions:12,
        scales:[1,.9,.8,.7,.6,.5,.4,.3,.2,.1],travelCost:.72,smallest:.46},
      // 온대 숲과 초지. 지면과 나무가 같은 숲 가장자리와 맨바위를 따른다.
      foothills:{
        // 큰 나무 주변의 빈터, 풀빛과 사면에 드리운 구름 그늘
        daylight:[.31,.20,.19,.13],
        undergrowth:[150,380,.27,.125], // 잔풀을 드러낼 배율 범위와 잎맥·이삭의 밝기
        grove:[.36,.71], // 숲이 시작되고 짙어지는 지점
        shoulder:[.06,.27,.29,.67], // 산기슭 경사의 시작·끝, 암벽 경사의 시작·끝
        steepHeight:600, steepSlope:.58, // 기존에 나무를 비워 둔 급경사
        elevation:[280,900], // 낮은 들과 산등성이의 높이
        patchMix:.34, upland:.20, lowland:.048, scrub:.43,
        sunGrass:[.704,.651,.415], softGrass:[.414,.501,.274], moss:[.223,.318,.172],
        cliffLight:[.593,.565,.519], cliffShade:[.394,.419,.448],
        // 낮은 풀과 묘목, 숲 안쪽의 큰 나무, 뿌리 아래의 그늘
        size:[.58,.99],
        // 같은 수종의 두 원형에 다섯 수형을 각각 쓴다. 각 갈래는 [너비, 높이, 꼭대기의 가로 치우침]이다.
        // 줄기가 갈라져도 밑동은 같은 자리에 있고, 수관은 원래 그림의 경계를 넘지 않는다.
        crowns:[
          [[1,1,0]],                                         // 곧게 자란 나무
          [[.57,.53,-.20],[.70,.98,.12]],                    // 긴 줄기 옆의 낮은 가지
          [[.65,.82,-.16],[.61,.96,.17]],                    // 두 갈래
          [[.54,.46,.22],[.68,.66,-.15],[.74,.78,.04]],      // 낮고 넓은 수관
          [[.51,.64,.18],[.66,.98,-.17]]                     // 바람 쪽으로 기운 수관
        ],
        crownPixels:152, leafBreaks:[.30,.77],
        // 흙 위로 보이는 줄기와 곁잎의 높이. 발치에서 지면이 조금씩 비친다.
        rootTrim:{emergent:.68,fanpalm:.91},branchTrim:.76,footBlend:.083,
        amazonTrim:{'tree-kapok-amazon':.59,'tree-fig-amazon':.76,'tree-acai-amazon':.86},
        // 우산소나무와 잎 원형을 공유하는 기본 아카시아의 높은 줄기와 납작한 가지
        acacia:{crownHeight:.54, fork:.66, spread:.30, trunk:.040, bark:'#493a27',cuts:[.69,.52]},
        // 양지의 노란 잎을 주변 풀빛에 맞추고 그늘진 산비탈에서는 조금 더 푸르게 보인다.
        treeLight:{broad:'saturate(87%) hue-rotate(13deg) brightness(88%)',
          green:'saturate(89%) hue-rotate(9deg) brightness(97%)',neutral:'saturate(93%) contrast(108%) brightness(101%)'},
        leafFilters:[
          'saturate(92%) contrast(103%) brightness(98%)',
          'saturate(88%) contrast(104%) hue-rotate(7deg) brightness(91%)',
          'saturate(90%) contrast(103%) hue-rotate(-5deg) brightness(103%)'
        ],
        // 군락 그늘의 폭·높이·농도, 가지 끝의 노란 빛과 밑동의 찬 그늘
        shadePixels:72,shadeColor:'#0b1c22',canopyShade:[1.05,.47,.47], crownSun:'rgba(255,224,119,.21)',crownShade:'rgba(7,34,51,.51)',
        shadow:.38,rootShade:.55, tufts:.44, tuftWidth:.068,
        crag:{
          side:128, rows:8, seeds:12, start:420, full:870, slope:.19, chance:.39, width:[.25,.54],
          opacity:.93, baseShade:.42, footGap:.54, crownGap:.65, crownRise:.42,
          woodedShare:.58, bareSlope:[.23,.46], // 완만한 산자락에는 숲이 덮인 능선, 가파른 쪽에는 맨바위
          // 바위의 12가지 결마다 외봉·쌍봉·톱날·긴 등성이·층진 암벽. [주봉 높이, 곁봉 높이, 끝봉 높이, 주봉 경사, 윗면을 자를 높이]
          profiles:[[1.07,.54,.36,1.12,1.12],[.92,.94,.29,1.25,1.08],
            [.96,.76,.69,1.38,1.06],[.68,.53,.41,.78,.85],[1.05,.74,.44,.94,.68]]
        }
      },
      // 지역별 지면·식생 장식. 길찾기·항해·눈 판정에는 쓰지 않는다.
      regions:{
        color:[.91,.947,.49,.17], // 채도, 대비, 중간 밝기, 설면 하이라이트 완화
        frost:[59,.62,510,.22], // 극지 최소 위도, 얼음 비율, 해안 고도와 폭
        marsh:[50,210,.30,.71], // 우림 습지의 저지대·상한, 강둑 폭과 물빛
        relief:[.155,.43,.31,.72], // 설릉 최소 경사, 알프스 배치 확률, 다른 산지 확률, 바위 최대 폭
        alps:[5.25,15.85,44.15,48.08], highStart:1370, iceStart:.91,
        rockPixels:124, rockRows:4, placeBatch:64, leafPixels:88, gap:.017, cacheLimit:584,
        // 원화의 왼쪽·너비·높이. 같은 땅은 확대해도 같은 곁봉과 수풀을 쓴다.
        scenery:[[[0,1,1]],[[.43,.57,.56],[0,.79,.92]],[[0,.54,.62],[.18,.82,.82]]],
        plantHeight:[.74,.87,.64,1,.94],plantShadow:.4,
        profileHeight:{alpine:[1,.96,.93,.86,.96],sand:[.86,.84,.79,.74,.94],
          temperate:[1,.97,.96,.84,.95],tropic:[1,.98,.97,.86,.94]},
        // 산기슭과 모래등에서 바탕이 비치기 시작하는 위치와 아래쪽 투명도
        footFade:{stone:[.48,.09],sand:[.31,.12],ice:[.46,.20]},
        summitFade:[.39,.88,.19], // 산기슭을 흐릴 시작·끝 높이와 능선 양옆의 폭
        stonePixels:200,summitPixels:256,
        // 산림 아래 돌산, 바위 기둥, 숲 능선, 층진 절벽, 현무암 벼랑
        cliffs:{pixels:168,base:360,tropicBase:230,coastBase:68,slope:.103,coast:.285,
          chance:.175,spacing:2,width:[.22,.55],opacity:.95,
          // 제주 발견점은 서쪽 해변에 있다. 동쪽 섬 끝까지 이어지는 현무암 범위는 따로 둔다.
          basalt:{strip:[.022,.151],width:[.065,.136],chance:.42,pine:.39,island:[126.57,33.38,.37,.21]},
          towerBelts:[[104,112,19,26.9],[109.5,111.6,28.6,30.1],[97,101,7,10]]},
        // 작은 자갈과 풀의 빈도, 폭, 농도. 대설원 한가운데와 물길은 비워 둔다.
        scatter:{forms:7,pixels:82,width:[.056,.121],opacity:.84,
          // 돌이 놓일 확률, 풀이 놓일 확률
          rates:{temperate:[.071,.15],tropic:[.058,.14],rain:[.05,.14],alpine:[.14,.048],
            north:[.034,.025],south:[.023,.008],tundra:[.13,.14],sand:[.064,.032],field:[.082,.22]}},
        // 원화의 밑동을 지키는 다섯 군락. 각 줄은 [시작점, 너비, 높이, 밑동을 올릴 거리]의 모음.
        groups:[
          [[0,1,1,0]],
          [[.26,.74,.98,0],[0,.43,.52,0]],
          [[.01,.55,.74,.10],[.41,.59,.9,0]],
          [[0,.45,.47,.12],[.32,.52,.66,.2],[.61,.39,.43,0],[.21,.46,.46,0]],
          [[0,.68,.96,0],[.46,.43,.66,.05],[.69,.31,.32,0]]
        ],
        // 지면의 다섯 모습, 식물의 다섯 모습은 지역마다 다시 다섯 갈래로 자란다.
        // [지면 빈도, 최소 폭, 최대 폭, 식생 빈도, 최소 폭, 최대 폭]
        zones:{
          rain:[.28,.11,.23,.72,.063,.134], alpine:[.28,.20,.62,.32,.064,.115],
          north:[.034,.60,1.24,.18,.06,.103], south:[.029,.66,1.42,.08,.05,.087],
          tundra:[.31,.105,.202,.70,.076,.148], sand:[.047,.31,.79,.35,.074,.148],
          field:[.16,.09,.23,.91,.067,.153]
        },
        // 모래와 만년설의 바람받이, 풍하측 길이. 눈은 얇고 넓게, 바르한은 양 끝이 앞서도록 그린다.
        dunes:{pixels:216,wind:.37,windward:.61,lee:.26,opacity:.63,spacing:2,
          // 모래등이 드러나는 바람 세기, 마루 간격의 역수, 밑빛과 햇빛
          drift:[.32,.71,3.31,.054],sun:[.99,.78,.505,.64]},
        drifts:{pixels:192,opacity:.47,spacing:2,peakSlope:.144,peakChance:.047,peakWidth:.90,peakSpacing:4,
          summer:.62,veil:1.32,wind:.42},
        // 빙붕 폭, 안쪽 균열 강도, 해안 얼음 단면의 폭, 여름 해빙의 옅어지는 정도
        glacier:[.24,.17,.061,.31],
        // 해식 절벽의 폭, 수직 틈의 빈도, 가로 지층의 빈도와 나무가 붙는 가장자리
        headland:[.054,106,135,.29],
        // 주변 풍경과 같은 색으로 명소 아랫단을 잇는다. 화면상 폭과 원화 안쪽 여백
        sites:{start:14,full:49,foot:.92,shadow:.34,veil:.18,waterTint:.23,pixels:160,limit:80},
        pack:[.24,.43,.77,.11]
      },
      ridgeClearance:{side:.59,height:.92,foot:.13,summitSide:.40,summitLower:.54,summitUpper:1.15},
      ridgeChance:.012,ridgeWorld:.24,stoneMinSlope:.24,shrubChance:.48,shrubWorld:.060,grassChance:.31,grassWorld:.040,
      cactusChance:.23,snowRockSlope:[.50,1.36],duneRelief:2.6,sandRipple:.023,duneTileDegrees:1.61,duneNormal:1.46,
      snowDrift:{warp:1.16,edgeDetail:.34,basin:.15,biomeFade:.58,
        pileWidth:.17,pileHeight:.075,contactWidth:.045,contactShade:.19,
        grainScale:57,grainStrength:.16,edgeGrain:.11,
        dustSeason:[.16,.52],dustScale:27,dustOpacity:.29},
      plains:{tileDegrees:.49,materialBlend:.86,bankReach:.176,bankGrass:.66,
        // 풀밭의 넓은 명암, 잔결, 강 주변의 색 차이, 초지 바탕과 섞는 비율
        grassTone:[.41,.31,.47,.84],
        treeChance:{7:.15,9:.08,12:.20},treeClump:[.53,.79],grassClump:[.36,.76],reedBand:[.026,.10],grassMin:.14,
        grassOpacity:[.61,.85],
        trail:{nearZoom:220,width:.025,edgeOpacity:.24,soilOpacity:.62,strokeGrain:.36,waterMargin:.012},
        tall:{opacity:[.67,.90],reedChance:.36,reedWidth:.067,miscanthusChance:.20,miscanthusWidth:.066,miscanthusBox:[100,146,23,46],
          cropRadius:[.16,.67],cropHighest:1150,cropSlope:.19,cropFrequency:3.1,cropPatch:.54,cropChance:.74,cropWidth:.095,cropMonths:[3,4,5,6,7,8,9]}},
      rocks:{layoutScale:[1,1,.65,.72,.81,.85,.94,.91,1.04,1.04,1.14,1.10,1.09,1.04],
        width:{slab:.105,talus:.103,erratic:.095,cobbles:.065},banks:[.033,.080],
        bankChance:.10, tundraChance:.05, looseChance:.075, outcropChance:.050, plainChance:.013, outcropSlope:.090},
      // 지형 자료를 그대로 두고 산과 나무 그림만 고른다. 좁은 지역부터 살펴본다.
      localArt:{
        // 서·동·남·북, 산세, 나무 군락. 경계 안쪽에서 기존 숲과 섞는다.
        belts:[
          [-114.5,-107,35.2,40.6,'mesa','juniper'],[-126,-117,35,43,'western','fir'],
          [-129,-103,43,61,'western','fir'],[-106.9,-104.7,38.7,41.5,'western','fir'],
          [-118,-102,31.5,43,'dryWest','juniper'],
          [-80.4,-65,-30,7,'andes','andes'],[-76.5,-68,-55.9,-30,'austral','beech'],
          [109,111.8,23,26.8,'karst','bamboo'],[103,109,20.1,26.6,'karst','bamboo'],
          [117.1,119.3,29.2,31.2,'granite','pine'],[126.5,129.7,35,39.5,'granite','pine'],
          [130,145,30,44.6,'islands','cedar'],[73,98,26,36.6,'himalaya','fir'],
          [95,106.3,-6,6.4,'volcano','monsoon'],[105.5,124,-9.8,-5.8,'volcano','monsoon'],
          [99,135,-11,19,'rain','monsoon'],[97,124,18,34,'green','bamboo'],
          [35.5,38.6,-4.1,-2.1,'rift','acacia'],[29,41,-17,7,'upland','acacia'],
          [-18,54,17,33.5,'atlas','date'],[10.2,30,-7.8,5.8,'rain','basin'],
          [149,151.6,-34.9,-32.6,'sandstone','gum'],[112,154,-44,-10,'bush','gum'],
          [165.5,174,-47.8,-41.1,'austral','beech'],[4.9,16,44,48.6,'alps','fir'],
          [8.9,13.3,41.9,44.8,'green','tuscany'],[-10.5,35.9,34,45.4,'med','holm']
        ],
        feather:.32, mixNoise:.28, groveFrequency:3.8,
        // 각 산세의 최소 높이·경사, 출현율, 간격, 폭 범위, 설봉 시작 높이와 그 아래 암석 계열
        relief:{
          granite:[340,.095,.087,2,.16,.295,2100,[0,0,8]], karst:[125,.023,.17,1,.17,.38,3100,[1,1,1,2]],
          islands:[445,.10,.19,1,.22,.48,2450,[2,2,0]], green:[243,.069,.15,1,.26,.5,2650,[2,2,8]],
          mesa:[760,.038,.23,2,.29,.67,3450,[3,3,5]],dryWest:[980,.12,.14,2,.26,.49,3050,[5,8,8]],
          sandstone:[240,.023,.26,1,.23,.54,2400,[4,4,2]],bush:[470,.126,.11,2,.23,.5,2100,[5,4]],
          andes:[1600,.14,.22,1,.24,.59,4230,[5,5,8]],austral:[550,.16,.19,1,.25,.56,1570,[8,8,2]],
          volcano:[570,.098,.18,2,.33,.66,4450,[7,7,2]],rift:[1400,.16,.18,2,.35,.64,3820,[7,8]],
          upland:[1300,.21,.098,2,.23,.47,4000,[8,5]],rain:[490,.11,.15,1,.19,.41,3800,[2]],
          western:[1100,.15,.16,1,.21,.54,2990,[8,8,8,2]],alps:[1460,.23,.08,2,.24,.52,2430,[8]],
          himalaya:[2160,.2,.13,1,.23,.57,3850,[8,8,5]],med:[530,.13,.11,2,.2,.44,2460,[8,2]],
          atlas:[840,.14,.12,2,.23,.53,3080,[5,8]]
        },
        // 새 그림판의 행과 대응하는 잎 단서, 수관 너비 배율
        foliage:['pine','broadleaf','acacia','emergent','oak','cedar','fir','shrub','palm','umbrella'],
        width:[1.21,1.27,1.20,1.14,1.02,1.16,1.04,.97,1.18,1.24],
        // 군락 안에서 계열별 누적 비율. 남는 자리에는 기존 수종을 둔다.
        forest:{juniper:[[.73,7],[1,'pine']],gum:[[.78,1],[.96,4]],pine:[[.26,0],[.47,'pine']],
          fir:[[.38,6],[.64,'pine']],cedar:[[.33,6],[.71,'cedar'],[.86,0]],tuscany:[[.26,5],[.54,9],[.86,4]],
          holm:[[.45,4],[.65,9]],bamboo:[[.28,'bamboo'],[.59,4],[.73,0]],
          monsoon:[[.52,3],[.74,'tropical']],basin:[[.38,3],[.65,'kapok'],[.83,'tropical']],
          beech:[[.48,4],[.93,'beech']],andes:[[.43,4],[.63,7]],boreal:[[.54,6],[.74,'fir']]},
        // 기존 능선을 남기는 비율. 낮은 암반은 사막과 초원의 지면에 맞는 전용 모양을 쓴다.
        keep:{granite:1,karst:.55,green:.62,western:.54,andes:.51,austral:.49,alps:.73,
          islands:.68,himalaya:.69,bush:.42,med:.66,volcano:.34,sandstone:.17,rain:.62},
        companions:{granite:1,karst:.48,green:.62,western:.51,andes:.51,austral:.52,islands:.74,himalaya:.64,med:.60},
        flankScale:.81,pineSpread:.86,pineHeight:1.13,
        // 비탈에 자란 성목 옆에서 그보다 낮은 어린 나무가 자란다. 확률, 간격, 크기의 하한·상한
        saplings:[.39,.58,.48,.76],
        kopje:{base:640,limit:2470,slope:.038,chance:.073,spacing:2,width:[.12,.275],aspect:.84},
        shelf:{base:103,limit:1180,slope:.009,chance:.048,spacing:3,width:[.12,.31],aspect:.70},
        rockFade:.84,lowFade:[.73,.975],lowShade:.32,desertGap:.17,youngPalm:[.52,.74,.61,.82],
        baobab:.055, dryDensity:.085, forestLimit:2850, bareLine:.79,
        sideFade:.21, toeFade:[.46,.89], summitWidth:.61, mixedSnow:.49, gumDensity:.81, bankDensity:.58
      },
      vegetation:{
        // 아프리카 열대 초원. 같은 풀밭 안에서도 덤불 밭과 풀이 낮은 빈터가 이어진다.
        savanna:{bounds:[-17.8,-35,42.8,17], patchEdge:[.32,.72], grassFrequency:2.6,
          treeChance:[.007,.047],shrubChance:[.010,.074],grassChance:[.068,.248],
          treeWidth:[.150,.130,.088],treeRootX:[.50,.30,.43],shadowSize:[.68,.15],shrubWidth:[.076,.088,.066],
          dryWidth:[.076,.063,.083,.069],wetWidth:[.083,.108],floorOpacity:[.70,.94],strawOpacity:[.34,.57],
          bank:.16,bankGap:.012,bankReach:.28,groundTint:[1.15,1.06,.83,.68],
          // 저지대와 물가에 녹색을 남기고, 볕이 닿는 들판에 짚빛 이삭을 모은다.
          dryGrass:[.765,.637,.335,.91],swath:[.415,.851,.58,.245],
          umbrellaShare:.75,umbrellaWidth:[.122,.191],stalkShare:.70,stalkWidth:[.085,.187],stalkAlpha:[.39,.80],
          grassPatches:[.30,.67],dryTrees:[35.65,-17,40,-3.34]},
        // 열대 저지대의 습윤 활엽수림. 아마존은 기존 분포와 수종을 이어 쓴다.
        rainforest:{latitude:23.5,highland:1200,canopyDensity:.66,
          bank:.14,bankGap:.012,bankReach:.19,minTreeWidth:.050,palmShare:.28,bankPalmShare:.46,
          bankFloor:.40,forestFloor:[.057,.28],emergentCell:4,rootCoverShare:.63,rootCoverWidth:.53,rootOffset:[.24,.08],
          // [그림 이름, 잎 단서에 쓰는 수형, 지도 너비]. 숲 바닥과 중간층은 따로 섞는다.
          floor:[['detail-grass-amazon','grass',.083],['detail-fern-amazon','fern',.098],
            ['detail-bankleaves-amazon','broadleaf',.108],['detail-fanpalm-amazon','fanpalm',.090],
            ['detail-grass-1','grass',.072],['detail-broadleaf-amazon','broadleaf',.085]],
          crowns:[['tree-crown-amazon','tropical',.153],['tree-tropical-0','tropical',.120],
            ['tree-brush-amazon','broadleaf',.121],['tree-layered-amazon','tropical',.149],['tree-tropical-1','tropical',.126]],
          palms:[['tree-palmgrove-amazon','palm',.122],['tree-fanpalm-0','fanpalm',.100],['tree-palm-1','palm',.105]],
          emergents:[['tree-emergent-0','emergent',.169],['tree-fig-amazon','tropical',.156]],
          amazon:{center:[-63,-4],radius:[16,10.5],
            palms:[['tree-palmgrove-amazon','palm',.122],['tree-acai-amazon','palm',.105]],
            emergents:[['tree-kapok-amazon','kapok',.177],['tree-fig-amazon','tropical',.156]]},
          trailInk:'238,202,138',trailAlpha:.86,routeEdge:'rgba(35,32,19,.88)',routeWidth:4},
        groveMix:.72, groveFrequency:1.35, junglePalm:.15, jungleHigh:.38, fanPalm:.34,
        desertShrubTree:.48, oasisFringe:.042, oasisTreeDensity:.70, wetWillow:.64, willowBank:[.036,.17], willowElevation:1100,
        firShare:.51, birchShare:.21, birchSlopeStart:550, beechShare:.46, forestUnderstory:.32,
        treeScale:{beech:1.02,birch:.76,fir:.65,willow:1.0,kapok:1.13,fanpalm:.72,tamarisk:.64},
        young:[.52,.75], mature:[.79,1.13], old:[1.16,1.35], youngShare:.19, oldStart:.88
      }},
    terrainCoast:{beachDegrees:.085,shallowDegrees:.22,clearDegrees:.85,palmBand:[.09,.34],palmDensity:.55,coastTreeMargin:.085,
      swashSeconds:7.2,swashDegrees:.034,tideSeconds:39,tideReach:2.1},
    snowfall:{ lightCount:245, heavyCount:1100, fall:[105,535], drift:[105,710], radius:[.75,4.2],
      gustInterval:[.28,.86], veil:[.046,.19],
      ground:{zoom:[140,285],cell:.48,sweep:.46,cycle:[3.0,4.8],flakes:24,span:.25,scatter:.068,
        opacity:.68,streak:[2.0,9.2],width:1.42,gustPeriod:5.4,gustSpeed:.46,gustTurn:.16,
        mist:[.54,.115],mistOpacity:.43} },
    rainLook:{ lightCount:154, heavyCount:940, gustInterval:[.32,.92], fall:[740,2350], opacity:[.18,.63] },
    weatherGlass:{ cloudOpacity:.10, stormShade:.29, focus:[190,128], focusOpacity:.19,
      rain:{ count:85, rate:47, life:[.9,2.8], size:[2.4,31], opacity:.91,
        pin:[.18,1.12], glideSize:7, gravity:545, maxFall:585, trailTime:.35, trailStep:.048,
        splashSize:7, splashLife:[.12,.24], splashCount:10 },
      snow:{ count:46, life:[2.8,5.9], size:[24,102], opacity:.82, meltSize:[.51,.68], meltTravel:[88,410] } },
    // 제독 얼굴상·무릎상: 40세부터 중년, 70세부터 노년 그림을 쓴다.
    heroPortraitAge: { child: 5, teen: 15, adult: 20, middle: 40, elderly: 70 },
    // 이야기 첫해의 초상 나이. 대사에 나이가 없는 인물은 원화와 소개에 맞춘다.
    // 고용·수명·혼인 계산과 저장 자료에는 쓰지 않는다.
    storyMateAge: {
      story: { year: 1480, ages: { giacomo: 22, anselmo: 42, estevao: 55 } },
      song: { year: 1480, ages: { sy_hwanggyu: 25, sy_woldam: 27, sy_imcheosa: 43, sy_hook: 40,
        sy_malindi: 26, gyeonwoo: 23, jiknyeo: 21, jina: 22 } },
      jhook: { year: 1545, ages: { jh_smith: 61, jh_william: 24, jh_conan: 20, jh_lucia: 25,
        jh_kofi: 40, jh_mariam: 27, jh_chenlei: 24, jh_jane: 8 } },
      gold: { year: 1598, ages: { gs_eleonore: 22, gs_marieke: 22, gs_bram: 52, gs_lucas: 42,
        gs_yusuf: 47, gs_jin: 44, gs_kwame: 42, gs_pieter: 24 } },
      arslan: { year: 1494, ages: { ar_firuze: 23, ar_gulizar: 22, ar_aylin: 21, ar_inaya: 24,
        ar_mahina: 24, ar_leonor: 23, ar_yasin: 25, ar_devi: 27, ar_viola: 23, ar_kya: 24,
        ar_sayo: 21, ar_emotan: 34, ar_diouma: 24, ar_ceiba: 23, ar_yunxian: 21, ar_wulan: 22,
        ar_soyara: 20, little_prince: 9, scheherazade: 25 } }
    },
    // 마을·항해·육상 상단: 갈색 일체형 황동 틀. 글씨 크기는 기존 HUD 자동 맞춤과 함께 쓴다.
    topHud: { height: 54, top: 4, inset: 8, font: 17, labelFont: 12, cellPad: 11, icon: 18, medal: 46,
      compactFont: 15, compactPad: 7, minFont: 13, minPad: 5 },
    recordBadge: { font: 13, height: 30, titleChars: 64 },
    // 해도 대화창: 무대 안쪽 크기, 이름표 자리, 다음 쪽 오입력 방지. 그림의 투명 여백은 원본을 보존한 채 잘라 보여 준다.
    dialogPanel: { height: 224, faceHeight: 164, padX: 168, padRight: 192, padY: 36, facePadY: 18, lineHeight: 1.62, contentGap: 14, paperVeil: 0.72, nameWidth: 300, nameHeight: 46, nameLift: 30, nameInset: 24, bustOverlap: 6,
      choices: { compactAt: 5, padY: 24, maxHeight: 126, fontSize: 17, buttonHeight: 36, padX: 16, gap: 6 }, // 선택지가 많아도 무릎상은 일반 대화와 같은 크기
      choiceMaxHeight: 160, maxLines: 4, advanceMs: 220,
      portraitWaitMs: 3000, // 시설 대화에서 무릎상이 늦으면 얼굴상으로 전환
      fit: { maxHeight: 470, top: 78, portraitRoom: 180, minFont: 18, minChoiceFont: 15, compactPadX: 68, compactPadY: 40, gap: 10, lineHeight: 1.48, choiceHeight: 34, choicePadX: 14, choiceGap: 6 },
      art: { panel: [2172, 724, 0, 157, 2172, 406], nameplate: [2172, 724, 27, 185, 2120, 334], button: [2172, 724, 118, 182, 1937, 358] } },
    notebook: { width: 1320, height: 840, padLeft: 68, padRight: 36, padTop: 24, padBottom: 30 },
    // 거리 건물 메뉴: 배경판 없는 양피지 버튼. 실내 명령 메뉴에는 적용하지 않는다.
    townMenu: { width: 540, top: 96, right: 26, bottom: 86, rowHeight: 40, gap: 6, fontSize: 19, minFont: 16, singleAt: 4 },
    // 마을 하단: 황동 인장 아홉 개와 양피지 이름표. 날짜 표시는 좁은 화면에서 한 단 위로 피한다.
    townInfoBar: { width: 1120, left: 24, bottom: 12, height: 88, medal: 52, labelHeight: 30, gap: 12, font: 17, minFont: 13, captionRoom: 360 },
    // 항해 하단: 양피지 명령판 두 날개와 중앙 황동 배속 다이얼. 작은 UI에서는 아이콘을 글 위로 놓는다.
    seaCommandBar: { margin: 14, bottom: 16, dialWidth: 292, compactDialWidth: 232, compactAt: 1340, wingHeight: 78, compactWingHeight: 88, font: 17, compactFont: 15 },
    // 육상은 같은 명령판·다이얼을 공유하고 긴 기능 이름을 두 줄까지 표시한다.
    landCommandBar: { font: 17, compactFont: 14 },
    travelWheelZoom: 1.15, // 항해·육상 탐험에서 휠 한 칸당 지도 배율
    // 항해 계기: 원형 황동 나침반·확대 단추와 높이·왼쪽 여백이 같은 정보 명패.
    seaInstruments: { windWidth: 374, compass: 182, rowHeight: 40, gap: 6, font: 19, minFont: 13, compactAt: 1340, windBottom: 146,
      compactWidth: 338, compactCompass: 152, compactRow: 32, compactFont: 16, compactWindBottom: 130,
      zoomWidth: 250, compactZoomWidth: 220, zoomTop: 68, compactZoomTop: 58,
      plaqueWidths: { direction: 138, strength: 184, relation: 158, cloud: 184, monsoon: 184, rain: 154, rowing: 166 },
      // 양피지 위에서는 어두운 윤곽으로, 방위 장미 위에서는 바늘 면의 밝은 색으로 방향을 읽는다.
      handLight: { widthScale: 1.16, rimWidth: 7, coreWidth: 2.5, glowBlur: 1.5,
        minute: { face: '#66969d', light: '#afc9c8', dark: '#4b7881', edge: '#293f47' },
        hour: { face: '#b47878', light: '#d7ada2', dark: '#985e61', edge: '#563b3e' } },
      bearing: { font: '700 18px Georgia,serif', x: 47, y: 65, color: '#fff1c9' }, // 남쪽 방위 글자 옆에 현재 뱃머리 각도를 보인다.
      // 선택한 5안의 원본을 수정하지 않고 CSS에서 각 장식 창만 보여 준다.
      art: { width: 1672, height: 941, key: 'ui/sea-instruments/original05',
        paper: [1452, 729, 205, 44], navy: [1378, 186, 144, 48], paperFill: [1543, 593, 20, 16], navyFill: [1340, 619, 24, 18],
        round: [1396, 113, 65, 65], readout: [1468, 109, 84, 77] } },
    storySelect: { width: 1540, height: 840, slots: 5, infoWidth: 36,
      // 모든 초상의 눈높이와 얼굴 크기는 액자의 높이를 기준으로 맞춘다.
      portraits: { eyeLine: .38, faceHeight: .36,
        // 고개를 돌린 세 사람은 볼과 머리 윤곽까지 본 중심을 쓴다. 얼굴 상자 왼쪽 0, 오른쪽 1.
        centerInFace: { jhook: .65, arslan: .42, song: .35 } },
      pieces: { rows: ['photo', 'jhook', 'gold', 'arslan', 'song'], columns: 13,
        greetMs: 1150, nearRadius: .34,
        // 항구점에서 말을 띄울 거리(말의 키 단위). 가까운 항구도 따로 누를 수 있다.
        world: { photo: [-1.30, .79], jhook: [-.92, .02], gold: [.55, .06], arslan: [.89, .85] },
        eu: { photo: [-.1, .52], jhook: [-.78, .08], gold: [.95, -.06] } },
      map: { width: 1440, height: 660, worldHeight: 540, step: 2,
        // 화면 표식만 보정한다. 도시·교역·항해 좌표는 그대로 둔다.
        // 리스본 강변: https://imovel.patrimoniocultural.gov.pt/detalhes.php?code=70275
        anchors: { photo: [-9.13649, 38.707616], song: [128.487, 34.785] },
        sea: ['#143b3e', '#285658'], land: [235, 208, 154] },
      art: { navy: [2172, 724, 44, 174, 2084, 366], paper: [2172, 724, 0, 180, 2172, 356], panel: [1086, 1448, 0, 15, 1086, 1419] }
    },
    // 식물 단서. 한 줄기 바람이 물음표 뒤로 솟았다가 앞으로 감겨 나간다.
    plantSwirl: { cell: 128, columns: 8, rows: 4, seconds: 8, cache: 16,
      leaves: 26, fade: .115, travel: 2.04, spread: .115, sway: .043,
      tilt: .64, fold: .74, size: [.108, .187], leafMax: 34, alpha: .96, canopy: .62,
      // Blender에서 잡은 베지에 곡선. 시작점 뒤 세 점씩 두 손잡이와 끝점. 가로·세로·앞뒤 순.
      path: [[-1,.27,-.56],
        [-.856,.163,-.44],[-.804,.018,-.50],[-.63,-.005,-.25],
        [-.386,-.038,.10],[-.311,.275,.87],[-.06,.235,.89],
        [.113,.207,.90],[.256,.097,.73],[.264,-.045,.17],
        [.271,-.161,-.29],[.165,-.245,-.78],[.025,-.238,-.93],
        [-.096,-.232,-1.05],[-.208,-.141,-.91],[-.212,-.05,-.44],
        [-.217,.058,.10],[-.086,.101,.60],[.054,.085,.81],
        [.28,.059,1.14],[.337,-.158,.50],[.55,-.238,.17],
        [.719,-.302,-.10],[.824,-.276,-.34],[1,-.30,-.67]],
      wind: { gusts: 2, surge: .47, bunch: .54, lift: .052, depth: .24, turns: 2.4,
        trail: .175, steps: 24, shine: .65, width: .009, pollen: 32, tint: '#fff3b0', reducedSpeed: .18 },
      color: { saturation: 61, light: 58, regionalHue: .33, hueVariation: 25, lightVariation: 21 },
      // 특징이 뚜렷한 잎은 발견물 그림을 따른다. 나머지는 주위의 나무와 풀에서 고른다.
      forms: {
        ginkgo:'goldFan', sugarmaple:'maple', bamboo:'bamboo', ds_521:'bamboo',
        redpine:'pine', stonepine:'pine', siberianpine:'pine', ds_820:'pine', cedar:'cedar',
        siberianlarch:'larch', sequoia:'fir', araucaria:'fir', corkoak:'oak', majoroak:'oak',
        coconut:'palm', datepalm:'palm', ds_600:'palm', ceiba:'kapok', papyrus:'reed',
        populus:'poplar', gumarabic:'acacia', mangrove:'mangrove', ds_819:'willow',
        sakura:'sakura', maehwa:'sakura', almond:'willow', rose:'beech', bluerose:'beech',
        whiterose:'beech', orchid:'bamboo', tulip:'willow', agave:'bamboo', sunflower:'poplar'
      },
      petals: { count: 30, leafEvery: 5, bloomEvery: 7, bloomScale: 1.34,
        size: [.094, .163], tilt: .97, fold: .71, alpha: .99,
        // 꽃잎의 색상·채도·밝기, 폭과 길이, 끝의 파임, 한 송이의 꽃잎 수.
        styles: {
          generic: [342, 63, 82, .39, .48, .05, 5], sakura: [343, 78, 81, .37, .48, .13, 5],
          maehwa: [352, 59, 86, .42, .45, 0, 5], almond: [7, 38, 92, .37, .45, 0, 5],
          azalea: [326, 76, 68, .33, .49, .04, 5], rose: [344, 75, 71, .44, .45, .04, 8],
          whiterose: [45, 35, 93, .44, .45, .03, 8], bluerose: [222, 82, 72, .44, .45, .04, 8],
          orchid: [285, 54, 80, .38, .53, .07, 5], chrysanthemum: [43, 89, 67, .18, .50, 0, 16],
          tulip: [354, 80, 64, .30, .57, 0, 6], lotus: [334, 63, 84, .28, .55, 0, 9],
          rafflesia: [8, 67, 63, .49, .43, .04, 5], poppy: [303, 51, 78, .47, .48, .03, 4],
          sunflower: [44, 98, 60, .18, .57, 0, 13], passionflower: [268, 63, 78, .23, .54, 0, 10],
          rhodiola: [51, 90, 68, .32, .45, 0, 5], agave: [52, 78, 76, .13, .53, 0, 6],
          ds_297: [335, 77, 74, .27, .55, 0, 9], ds_593: [274, 68, 72, .28, .53, 0, 6],
          ds_594: [55, 55, 87, .23, .54, 0, 5]
        } },
      floraRadius: .46, floraKinds: 4,
      radiusMin: 48, radiusMax: 160, coast: 2.2, contractAlpha: .8 },
    // 발견 지점으로 이어지는 앞선 물고기와, 물길 끝에서 모였다 흩어지는 떼.
    fishSchool: { near: .75, far: 2.35, count: [5, 42], seconds: 10.8, depthAlpha: .62,
      // 수면 가까이 올라온 개체만 몸의 무늬가 보인다. 뒤쪽 무리는 물빛 실루엣이다.
      surface: { scale: 2.07, guideScale: 1.69, near: .83, deep: .58, bright: 1.29, cycle: 3.7,
        spacing: .18, angle: .18, leap: .55, ring: .52, start: .12, end: .72 },
      reach: [.94, 54, 151], edgeFade: .12,
      guide: { range: 4.7, ahead: 2.05, behind: .31, spacing: .64, speed: .26,
        fade: .43, curve: .28, drift: .17, turnLook: .10, size: .79, opacity: .76, reanchor: .18,
        stagger: .71, pairChance: .43, pairGap: .16, pairSpread: .08,
        glide: .067, glideRate: .90, sway: .048, fins: .79 },
      gather: { branches: [[-153, 25], [-36, 151], [55, -128], [146, -29]],
        stagger: .20, center: .30, ease: .17, arrival: .49, release: .42, coastWidth: .64 },
      size: [.24, 11, 25], alpha: [.47, .81], tailRate: [1.15, 2.2], tailSwing: .16, finSwing: .13,
      shore: .7, contractAlpha: .82,
      coast: { deep: 11, center: 4.4, step: .23, rings: 3, bearings: 8, look: .67, bias: .85 },
      colors: [['#0d344d','#315c73','#7297a5'], ['#14485c','#427785','#a2c1c3'],
        ['#215364','#568c97','#bed7d2']] },
    animalTracking: { enabled: true, spritePixels: 96, senseRadius: 4.8, silhouetteRadius: 2.2,
      trailLength: 3.4, steps: 22, curve: 0.22, maxNearby: 8, shoreSearch: 1.5,
      pulseSeconds: 3.6, alphaMin: 0.16, alphaMax: 0.58, trackAlpha: 0.62,
      animalSize: 64, footSize: 12, trackWidth: 4.2, frontGap: 4.8, hopGap: 5.5,
      waveWidth: 6, traceWidth: 1.3,
      airborne: { size: 19, cycle: 4.4, height: 24, sway: 9, turn: 0.75 },
      aquatic: { size: 15, cycle: 2.8, spread: 1.8, rise: 12,
        dark: '#417e92', mid: '#85c6d6', light: '#f0fbef' }
    }, // 새는 떨어지는 깃털, 물속 동물은 거품·물결·물보라로 추적한다.
    // 발견 전 지도에서만 쓰는 전설 생물. 시간은 초, 원화 좌표는 가로 120 기준이다.
    mythEncounter: {
      lead: .78, reach: 260, cover: 65, minCover: 22, zoom: [ .78, 1.22 ],
      fadeIn: .75, show: 1.28, rise: 1.04, retreat: 4.47, fadeOut: .92,
      shadow: .61, mask: .9, breath: .44, breathLength: 1.28, eyeLight: .9,
      inhalation: 1.04, eyeRadius: 5.8, condensation: .84,
      gust: .89, gustWidth: .54, wingEdge: .15, impact: .63,
      attack: 2.05, sweep: 2.58, recovery: 3.56, settle: 4.34, step: .087,
      flameLength: .91, flameHeight: .50, sparks: 23, volumeFps: 17,
      soulCount: 5, soulRise: .85, soulRadius: .43, orbit: 2.37,
      wingRate: .87, flight: .34, spray: 21, surge: .14,
      foam: { height: .48, width: 136, start: .88, duration: 2.74, ebb: 3.48, rings: 3 },
      // 종류, 기본 너비, 발밑 높이, 처음 두 자세의 눈 중심 x·y, 양 눈 사이 반폭, 빛깔
      bodies: {
        troll:      ['ambush', 164,115, 66,51,66,43,3.7,'#ff802a'],
        yeti:       ['ambush', 148,109, 71,59,70,48,4,'#7fdcff'],
        minotaur:   ['ambush', 153,115, 67,37,67,28,6,'#ff8927'],
        cyclops:    ['ambush', 175,115, 70,43,69,35,0,'#ff9c32'],
        oni:        ['ambush', 143,114, 70,47,69,41,3.7,'#ff4b1b'],
        dokkaebi:   ['ambush', 133,114, 64,38,66,35,4,'#67ffe1'],
        titan:      ['giant', 216,114],
        elf:        ['ambush', 108,114, 78,42,75,33,2,'#a3f6fb'],
        gwisin:     ['spirit', 144,114],
        whitetiger: ['hunt', 133,102, 82,72,81,65,6,'#66d9ff'],
        fenrir:     ['hunt', 161,109, 97,69,98,69,6,'#ff7025'],
        gumiho:     ['hunt', 125,107, 84,76,87,80,5,'#ff355a'],
        reddragon:  ['fire', 225,80],
        blackdragon:['storm', 208,103],
        chimera:    ['fire', 167,102],
        yelbegen:   ['hydra', 205,105],
        xiangliu:   ['hydra', 194,106],
        apophis:    ['snake', 179,111],
        yakumama:   ['snake', 179,106],
        unicorn:    ['rear', 141,111],
        hyeonmu:    ['giant', 169,105],
        mokele:     ['giant', 204,105],
        nessie:     ['lake', 191,84],
        roc:        ['wing', 199,92],
        phoenix:    ['wing', 166,101],
        phoenixw:   ['wing', 183,103],
        dragon:     ['tide', 208,93],
        mermaid:    ['tide', 114,79],
        'sea-dragon': ['tide', 177,89],
        'ghost-ship': ['ship', 155,108],
        'giant-octopus': ['tide', 150,92],
        'sea-serpent': ['tide', 163,96],
        'man-eating-shark': ['tide', 146,82],
        isonade:    ['tide', 161,89],
        bakunawa:   ['tide', 178,96],
        zaratan:    ['tide', 194,85],
        leviathan:  ['fire', 191,97],
        jormungandr:['tide', 182,96],
        cipactli:   ['tide', 154,83]
      },
      // 분사 시작 컷과 매 컷의 입 위치. 고개가 돌아가는 동안 분사구도 따라 움직인다.
      mouths: {
        reddragon: [4, [102,28],[105,31],[106,32],[108,31],[110,34],[110,37]],
        chimera: [4, [106,47],[103,43],[102,39],[101,35],[103,39],[105,46]],
        blackdragon: [4, [96,27],[95,23],[94,23],[96,28],[99,36],[99,42]],
        leviathan: [3, [77,30],[77,29],[78,32],[80,39],[83,43]]
      }
    },
    animalEncounter: {
      // 뒤따르는 새와 나비는 앞선 개체와 속도는 같고, 날개와 선회에 시차를 둔다.
      flyGroup: { butterflies: 3, stagger: .17, spacing: .71, scale: .81, phase: .23,
        travel: 1.45, flutter: 1.96, bank: .28, swoop: .65, hover: .39, depth: .23,
        birds: { flamingo: 3, crane: 3, stork: 2, parrot: 2, budgie: 3, bncrane: 2, sacredibis: 3,
          vinousbird: 3, siberiancrane: 2, ds_487: 2, ds_788: 3, ds_789: 3, ds_793: 2 } },
      hideAtEnd: { ids: ['panda','redpanda','koala','prairiedog','squirrel','chameleon','armadillo','tarantula',
        'manul','fennec','meerkat','tarsier','kiwi','raccoon','opossum','ds_783','ds_815',
        'hercules','goliath','titanus','silverscarab','rainbowstag','giraffestag','chalcosoma','sacredscarab'],
        search: 65, base: .24, max: 33, reach: .43, tree: .85, cover: 1.52, insect: 1.18,
        foot: .18, seconds: 5.7, travel: 2.12, peek: 2.83, peekTime: 1.74,
        peekWidth: .54, fade: .46, lead: .93, approach: .25, peekRise: .12 },
      // 야외에서 동물이 실제로 디딘 자리와 무리의 간격을 맞춘다.
      approach: { scale: .72, nearby: 1.09, spread: 1.19, slow: 1.52, cubLag: .24,
        leap: .16, flock: .57, dust: .52, trail: .34, drift: .23, lift: .22, particles: 3,
        powder: '#e0bb81', size: .082, antGap: .65, antScale: .90, antTime: 2.08, beeSwing: .37, beeHz: 3.8 },
      // 육상 탐험으로 찾는 담수 동물. 마릿수와 몸길이, 지도에 보일 물길 길이.
      freshwater: { seconds: 5.7, count: {shiri:4, piranha:4, boto:1, baikalseal:2, electriceel:1},
        size: {shiri:.49, piranha:.54, boto:1.12, baikalseal:.94, electriceel:.86},
        reach: 126, radius: .84, step: .09, directions: 12, follow: .64, duration: 3.48, fade: .53,
        young: .81, tint: .36, rise: .24, sway: .04, pitch: .08, ring: .53 },
      visibleGroups: 2, leadPx: 235, leadRange: [.45, 1.65], restartDistance: .28,
      coverSearch: 76, coverWidth: 22, mapSize: [38, 90], largePixels: 252,
      solitary: { seconds: 4.6, linger: 1.25, advance: .31 },
      predatorSprint: { lead: 1.42, start: .29, end: .98, linger: .74, advance: .14, duration: 1.40, fade: .27,
        coat: .94, reveal: .24, profileWidth: .84, shadow: .42, pixels: 160 },
      pack: { seconds: 5.4, members: 4, spread: 52, stagger: .31, enter: 1.12 },
      herd: { seconds: 5.2, members: 5, spread: 54, stagger: .19, flee: 1.94 },
      mirage: { seconds: 5.9, flicker: .14, slices: 10, offset: 8 },
      pet: { seconds: 5.05, welcome: 2.55, size: 94, reach: 151, near: 48, streetDepth: 26 },
      observed: { seconds: 5.7, near: .32, far: .93, seaSpan: 2.5, seaLeadPx: [520, 290], seaLanePx: 45,
        seaZoomStep: .015, shoreFade: 5, pathSamples: 12,
        groups: { ds_517: 8, ds_518: 6, ds_812: 4 } },
      icebirdFlock: { members: 6, columns: 3, cycle: 6.2, slide: 3.25, stagger: .24, fade: .46, reappear: .8,
        size: 53, lane: 36, spacing: 31, rearSize: .9, rearOffset: .34, converge: .42,
        stop: 79, maxStopFraction: .54, firstFraction: .14, minRun: 54, tilt: 1.26, flatten: .76,
        trail: 22, trailWidth: 1.5, snow: '#f5fbff', wake: '#bde9f6' },
      charge: { seconds: 1.12, reach: 225, members: 3, spread: 41, size: 95, finish: 22 },
      extinct: ['mammoth', 'smilodon', 'trex', 'brachio', 'stego', 'trike', 'ds_500'],
      scale: { trex: 3.15, brachio: 3.55, stego: 2.55, trike: 2.75, mammoth: 2.45, smilodon: 1.28,
        reddragon: 3.35, blackdragon: 3.15, dragon: 3.45, mokele: 2.42, nessie: 2.28, yelbegen: 2.9,
        ostrich: 1.05, emu: .94, kiwi: .44, roadrunner: .62, penguin: .61, kangaroo: 1.05, ds_500: 1.75 },
      groundBirds: ['ostrich', 'emu', 'kiwi', 'roadrunner', 'penguin', 'magellanpenguin', 'emperorpenguin', 'ds_191', 'ds_500'],
      groundBirdFlock: { ostrich: 3, emu: 3, kiwi: 1, roadrunner: 1, penguin: 5, ds_191: 2 },
      plumage: { peacock: 'peafowl', paradise: 'plume', turkey: 'turkey', mallard: 'duck' },
      sexes: { ostrich: 'runner', moose: 'antlers', muskdeer: 'antlers', chiru: 'horns', saiga: 'horns',
        asianelephant: 'tusks', elephant: 'tusks', gorilla: 'primate', mandrill: 'primate', kangaroo: 'marsupial',
        reindeer: 'winterAntlers', argali: 'horns', nubianibex: 'horns', bighorn: 'horns',
        peacock: 'plumage', paradise: 'plumage', turkey: 'plumage', mallard: 'plumage' },
      footprints: { life: 7, near: 105, far: 335, keep: 172, size: [3, 19], opacity: .55 },
      lionPride: [
        { role: 'male', sex: 'male', size: 1.17, lane: 0, distance: .46 },
        { role: 'lioness', sex: 'female', size: .96, lane: -1, distance: .59, filter: 'saturate(1.21) brightness(.85)' },
        { role: 'lioness', sex: 'female', size: .91, lane: 1.23, distance: .62, filter: 'saturate(1.02) brightness(.89)' },
        { role: 'maleCub', sex: 'male', size: .55, lane: -.48, distance: .76, filter: 'saturate(1.19) brightness(.88)' },
        { role: 'femaleCub', sex: 'female', size: .50, lane: .57, distance: .83, filter: 'saturate(.93) brightness(.95)' }
      ],
      packIds: ['lion', 'hyena', 'coyote', 'floridawolf', 'hudsonwolf', 'arcticwolf', 'graywolf', 'himalwolf', 'dingo'],
      pets: { dog: ['pomeranian', 'yorkie', 'golden', 'bostonterrier'], cat: ['cat'], bird: [], monkey: [] },
      leftFacing: ['shiba', 'pug', 'corgi', 'shihtzu', 'dachshund', 'papillon', 'russianblue',
        'persian', 'angora', 'koreancat', 'vancat', 'manul', 'shire', 'friesian', 'buffalo', 'redhare',
        'hyena', 'brownbear', 'giraffe', 'elephant', 'zebra', 'rhino', 'chimp', 'gorilla', 'cheetah',
        'lemur', 'redpanda', 'cloudleopard', 'peacock', 'turkey', 'himalwolf', 'phoenixw', 'chimera',
        'gumiho', 'hyeonmu', 'tapir', 'yak', 'bactrian', 'przewalski', 'saiga', 'reindeer', 'argali',
        'chiru', 'kulan', 'muskdeer', 'bncrane', 'oryx', 'dromedary', 'nubianibex', 'sacredibis',
        'leopard', 'baboon', 'wildebeest', 'okapi', 'asianelephant', 'snowmonkey', 'bison', 'beaver',
        'jaguar', 'toucan', 'capybara', 'redfox', 'lynx', 'wombat', 'emu']
    },
    // 지도에서 보는 생물의 크기, 발 디딤과 날개. 거리는 몸길이에 대한 비율이다.
    wildlife: {
      groundScale: 1.18, flightScale: 1.38, beetleScale: .68,
      shadow: .72, shadeAtStart: .74, shadeAtRun: .12, reveal: .83,
      legs: { approach: .39, knee: .47, ankle: .84, swing: .21, reach: .37, takeoff: .056, bend: .19,
        depth: .12, toe: .065, pawShadow: .32, bounce: .038, breath: .93, roll: .023, sweep: .076 },
      sky: { glideFrame: 0, glideThreshold: .12, rise: .055,
        crossing: 3.45, flutter: 4.9, travel: 2.85, flutterSpan: 1.64, arc: .52, bank: .22, fade: .14,
        // 각 줄에서 날개가 겹치지 않는 세 경계. 폭을 1024로 맞춰 잰다.
        edges: {
          bncrane: [262,512,768,263,514,768], budgie: [256,512,761,256,512,765],
          condor: [313,512,768,293,534,747], falcon: [297,512,768,287,517,766],
          flamingo: [259,516,768,259,514,764], frigatebird: [264,521,768,263,517,768],
          hornbill: [256,512,768,256,512,771], hummingbird: [273,520,768,257,512,762],
          paradise: [256,515,771,267,523,771], parrot: [268,509,764,261,512,763],
          peacock: [260,516,771,264,514,769], phoenix: [257,516,768,258,512,768],
          ploverbird: [261,520,768,256,514,768], roc: [299,512,755,283,537,732],
          sacredibis: [256,512,768,262,518,769], turkey: [266,523,768,263,521,762],
          vinousbird: [257,512,768,263,512,768], atlasmoth: [299,571,768,260,548,760],
          bhutanglory: [319,550,787,256,537,812], birdwing: [320,542,768,256,533,818],
          cometmoth: [319,522,768,256,530,799], deadleaf: [267,512,768,256,512,802],
          eightyeight: [309,514,793,256,527,817], emeraldswallow: [290,545,768,256,528,797],
          giantswallow: [304,544,768,268,538,819], glasswing: [281,512,768,256,528,799],
          lunamoth: [273,521,768,256,515,787], monarchwinter: [275,512,768,256,512,778],
          morpho: [275,512,768,256,512,799], motherpearl: [286,526,774,256,536,816],
          peacockbf: [289,540,768,256,512,786], sasakia: [320,543,768,256,529,817],
          sunsetmoth: [285,530,794,256,531,799], swallowtail: [275,512,768,256,517,795]
        },
        // 독수리의 깃 끝은 칸을 넘는다. 1024 폭 기준 양끝과 가슴 높이.
        eagle: [[0,292,171],[292,516,172],[536,760,178],[792,1024,172],
          [0,266,105],[266,516,102],[533,763,159],[765,1024,159]],
        anchors: { flyingfox: [.72, .65, .21, .78], siberiancrane: [.58, .52, .23, .22],
          ds_487: [.67, .67, .67, .64], ds_788: [.45, .57, .27, .33], ds_789: [.76, .28, .28, .47],
          ds_792: [.65, .65, .65, .68], ds_793: [.73, .66, .22, .68] },
        batOrder: [0, 3, 1, 2, 1, 3], craneOrder: [0, 1, 2, 3, 2, 1] },
      insect: { angle: .68, walkHz: 3.1, reach: .115, footLift: .058,
        legWidth: .032, webWidth: .071, wingWidth: .15, wingLength: .48,
        glow: '#fffba1', pulseHz: 1.26, cast: '#d9f879' },
      females: { moose: 'mooseDoe', reindeer: 'reindeerDoe', nubianibex: 'ibexDoe', argali: 'argaliDoe',
        bighorn: 'argaliDoe', chiru: 'chiruDoe', saiga: 'saigaDoe' }
    },
    animalStride: {
      frames: 12, cacheSpecies: 16, columns: [-.5, -.38, -.28, -.18, -.065, .065, .19, .30, .40, .5], footBlend: .117,
      walk: { hz: 1.66, contact: .62, reach: .081, swing: .051, phases: [0, .72, .5, .22] },
      gallop: { hz: 2.83, contact: .31, reach: .153, swing: .128, phases: [.45, .91, .35, .81], arch: .044, stretch: .16 },
      sprint: {
        species: ['cheetah', 'leopard', 'amurleopard', 'snowleopard', 'cloudleopard', 'jaguar', 'puma'],
        hz: 2.55, contact: .21, reach: .232, swing: .198, phases: [-.07, -.51, -.14, -.58],
        stretch: .32, arch: .085, head: [.035, .057], hips: .049,
        tail: { rise: .13, reach: .10, lag: .16, follow: .66 },
        knee: .046, split: .35, frames: 20, air: [[.35, .16, .045], [.79, .28, .061]],
        paws: {
          cheetah: [-.277, .055, -.078, .383], leopard: [-.222, .162, -.019, .333],
          amurleopard: [-.239, .082, -.050, .308], snowleopard: [-.154, .135, -.107, .302],
          cloudleopard: [-.271, .097, -.120, .380], jaguar: [-.267, .115, -.073, .316],
          puma: [-.270, .083, -.068, .341]
        }
      },
      lope: { hz: 2.61, contact: .42, reach: .128, swing: .09, phases: [0, .38, .24, .63], arch: .027, stretch: .075 },
      trot: { hz: 2.22, contact: .50, reach: .107, swing: .076, phases: [0, .5, .5, 0], arch: .012, stretch: .037 },
      bird: { hz: 3.05, contact: .39, reach: .152, swing: .106 },
      waddle: { hz: 2.78, contact: .64, reach: .072, swing: .041 },
      hop: { hz: 1.86, air: .69, long: .185 },
      wings: { flapHz: 8.3, shape: .036 },
      tail: { dog: { hz: 2.85, shape: .024 }, cat: { hz: .92, shape: .027 }, wild: { shape: .012 } },
      mouth: { dogHz: 2.85 },
      paws: { shiba: [-.24, .155, -.16, .27], siamese: [-.265, .14, -.17, .27], puma: [-.27, .14, -.16, .27],
        koreancat: [-.265, .08, -.15, .23], pug: [-.24, .14, -.16, .25], corgi: [-.27, .10, -.16, .23],
        dachshund: [-.23, .12, -.15, .26], leopard: [-.27, .14, -.16, .27],
        cheetah: [-.25, .14, -.13, .25], amurleopard: [-.28, .13, -.16, .26],
        snowleopard: [-.26, .13, -.14, .26], cloudleopard: [-.24, .14, -.13, .26], jaguar: [-.27, .14, -.15, .27],
        ostrich: [.016, .17], roadrunner: [.02, .19], penguin: [-.08, .075] },
      antlerLine: { moose: .69, muskdeer: .80, saiga: .73, chiru: .72, argali: .76, nubianibex: .70, bighorn: .80 },
      face: { shiba: [.382, .71], pug: [.356, .57], corgi: [.349, .65], dachshund: [.382, .56],
        golden: [.381, .69], shihtzu: [.315, .62], papillon: [.345, .67] }
    },
    animalMotion: {
      // 주기(Hz), 디딤 비율, 보폭, 발을 드는 높이, 뒷발/앞발 순서, 몸통 들림.
      steps: {
        weight: [.95, .76, .086, .041, [0, .72, .5, .22], .007],
        heavyTrot: [1.7, .57, .119, .055, [0, .48, .52, .03], .012],
        horse: [2.18, .31, .205, .135, [0, .58, .13, .70], .037],
        horseWalk: [1.36, .64, .126, .065, [0, .72, .50, .23], .012],
        camel: [1.51, .59, .145, .079, [0, .91, .5, .40], .013],
        giraffe: [1.34, .39, .196, .103, [.13, .71, .28, .85], .021],
        bound: [2.48, .34, .161, .112, [.08, .58, .19, .69], .05],
        bear: [1.42, .68, .115, .053, [0, .70, .48, .23], .014],
        bearRun: [2.17, .43, .142, .096, [.09, .63, .29, .81], .027],
        knuckle: [1.50, .65, .129, .056, [.10, .60, .63, .11], .017],
        primate: [2.00, .56, .124, .071, [0, .52, .57, .08], .023],
        lowWalk: [1.72, .67, .103, .045, [0, .49, .52, .02], .009],
        tortoise: [.72, .78, .076, .038, [0, .49, .52, .01], .004],
        sloth: [.62, .84, .09, .046, [0, .49, .58, .11], .005],
        crawl: [2.7, .64, .078, .035, [0, .53, .51, .04], .004],
        scuttle: [3.3, .55, .067, .053, [0, .49, .51, .02, .04, .54], .006],
        wade: [1.45, .61, .112, .091, [0, .5], .008],
        dodo: [1.65, .66, .104, .065, [0, .5], .012],
        inch: [1.34, .66, .074, .033, [0, .50, .68, .21], .008],
        ostrich: [2.37, .41, .190, .134, [0, .5], .019],
        road: [3.56, .42, .148, .091, [0, .5], .010],
        kiwi: [2.18, .64, .094, .063, [0, .5], .012]
      },
      // 주기, 진폭, 높이, 크기. 높이는 화면상 단서의 위치를 땅/물에서 띄우는 양.
      air: {
        soar: [2.6, .045, 63, 1.08], glide: [3.0, .069, 45, .98],
        flap: [3.7, .077, 39, .94], dart: [7.0, .081, 32, .75],
        hover: [17, .082, 28, .49], bat: [5.9, .111, 38, .79],
        butterfly: [8.5, .14, 23, .62], buzz: [13, .080, 22, .49]
      },
      water: {
        fish: [3.1, .085, .35], ribbon: [2.0, .112, .18], fluke: [1.23, .139, .63],
        flipper: [1.76, .115, .48], paddle: [2.25, .063, .20], seal: [1.65, .108, .48],
        jet: [1.32, .153, .55], octopus: [1.03, .132, .54], jelly: [.87, .19, .60],
        ray: [1.45, .148, .41], waterWalk: [1.73, .071, .24], float: [.68, .055, .08],
        anchored: [.53, .02, .30], seahorse: [5.6, .061, .34], drift: [1.22, .065, .54]
      },
      // 물고기 떼에서 쓰는 몸통/꼬리와 가슴지느러미의 상대 진폭 및 꼬리 젓는 빈도.
      school: {
        bill: [1.08, .58, 1.14], wing: [.96, .75, 1.19], round: [.39, 1.54, 1.13],
        reef: [.72, 1.27, 1.18], ribbon: [1.33, .72, .83], ray: [.18, 2.10, .49],
        sun: [.23, 1.83, .67], leaf: [.25, 1.48, 1.21], shoal: [1, 1, 1]
      },
      frog: [.94, .56, .104], canopy: [1.36, .135, 41],
      snake: [1.41, .071],
      // 수면 아래의 깊이와 생물 본체의 지도상 크기.
      sea: { size: 67, depth: 14, tint: '#226b8a', tintStrength: .57,
        pods: { ds_202: 3, ds_803: 5, ds_806: 4, dolphin: 3, narwhal: 2, manatee: 2, dugong: 2,
          sealion: 3, humpback: 2, whale: 2, ds_801: 2 }, calf: .59, delay: .42,
        surface: { duration: 4.25, start: .17, end: .79, leap: .66, roll: .43, dive: .38, crest: .23,
          gap: .49, lane: .68, delay: .27, ring: .55, foam: .83, spray: .62, plume: .37,
          narrow: .76, minGap: .065, shore: 1.6, sprayTime: .91, droplets: 32, breath: '#d6f9ff', shadow: '#062f4b', shade: .41 },
        scale: { humpback: 2.08, whale: 2.12, narwhal: 1.36, f_giantsquid: 1.46,
        dolphin: 1.52, boto: 1.18, ds_803: 1.26, jellyfish: .72, lobster: .59, shiri: .52, piranha: .57,
        ds_201: 1.41, ds_202: 1.49, ds_204: 1.57, ds_501: .56, ds_504: .75, ds_506: 1.27, ds_511: .64,
        ds_512: .67, ds_801: 2.63, ds_802: 2.20, ds_805: .54, ds_807: .67, ds_808: .77, ds_809: .54 } }
    },

    revealTalk: { head: 2, quote: 70 }, // 발견 때 첫마디 문장 수와 인용 한 문장의 최대 글자 수.
    olympianApostles: { shotPosition: '50% 0%' }, // 세로 여백을 줄여도 관과 얼굴을 보존하는 그림 기준점.
    // 합성 효과음 크기 (js/systems/audio.js). 거리의 짐승 소리는 다른 효과음보다 작게 들린다.
    audio: { pet: { cat: 0.042, dog: 0.05 } },
    groundShadow: { castX: 0.65, castY: 0.35, castWidth: 1.45, castDepth: 1.35, castOpacity: 0.34,
      coreOpacity: 0.62, midOpacity: 0.42, liftSpread: 0.006, liftFade: 0.025, maxLift: 80 }, // 발 오른쪽으로 드리우는 바닥 그림자
    // 알림은 왼쪽에서 상태판·해도·조작줄을 피한다. 넘치는 알림은 이 공간 안에서만 펼친다.
    noticeLayout: { left: 16, gap: 12, width: 360 },
    // 자택 장면 그림 (js/art/homeart.js): 그림 크기와 화면 위에서의 자리 (무대 1600×900)
    homeArt: { w: 900, h: 520, top: 78 },
    // 집 외관 높이: 평민·유력자·남작·백작·공작 (거리의 다른 건물과 견줄 때)
    homeBuilding: { heights: [340, 390, 415, 465, 520] },
    krBeastsShot: { scale: 0.8 },             // 임금의 이름표와 대화창 위에 원화 전체가 들어오는 크기
    famScene: { w: 1008, top: 74, dialogGap: 60 },  // 가족 사건 그림의 너비·위쪽 자리·대화창 아래 여백과 액자 테두리 합계
    crewPetFlight: { birds: ['parrot', 'budgie'], seconds: 8, turns: 2, launch: 0.18, land: 0.22,
      radius: 1.8, minRadius: 90, maxRadius: 230, height: 1.5, minHeight: 80, maxHeight: 180,
      ellipse: 0.42, size: 0.72, minSize: 44, maxSize: 100, deck: 0.12, frameMs: 90, fade: 6 }, // 동물 사건 뒤 이륙·두 바퀴·기함 복귀 (실제 초)
    // 조약 창: 군주들의 상징화와 실제 경계 해도는 같은 창에서 넘겨 본다.
    treaty: {
      windowW: 1120, mapW: 900, mapH: 300,
      sceneKey: 'legend-events/tordesillas_council_20261108_v2',
      zaragozaSceneKey: 'legend-events/zaragoza_council_20261208'
    },
    // 불러오는 그림 (js/ui/loader.js): 적어도 minShow ms 보여 주고 fadeMs 에 걸쳐 걷는다 · 장면 사이 검은 막이 fadeAfter ms 넘게 걸리면 작게 띄운다 ·
    //   게임을 시작할 때 그림 받기를 기다리는 가장 긴 시간 prepareMs · 도시에 들어서 앞바다를 미리 그리기 시작하는 때 cityWarmMs
    loader: { minShow: 450, fadeMs: 450, fadeAfter: 350, launchDelayMs: 260, launchFadeMs: 160, prepareMs: 5000, cityWarmMs: 1500,
      cityWarmQuietMs: 350, cityWarmHoldMs: 5000 },   // 도시에서 앞바다·배 모형을 미리 준비할 때: 마지막 조작 뒤 이만큼 조용해야 한 걸음, 그래도 한 걸음을 이보다 오래 미루지는 않는다
    // 자택 화면에 서 있는 가족 (homelife.js familyPanel): 어른 키 h, 설 자리(왼쪽·아래·너비), 옆 사람과 겹치는 비율
    homeFamily: { h: 610, width: 1150, left: 50, bottom: 0, overlap: 0.3 },
    // 기함 선실 화면 (js/ui/cabinview.js): 무대(배 그림) 크기, 오른쪽 명단 폭, 선체 속 선실 표·갑판 얼굴표 크기, 배 그림을 자르는 여백, 카드 최대 폭, 명단 높이
    cabinView: { stageW: 920, stageH: 314, side: 300, pin: 38, pinMin: 24, medal: 54, pad: 70, minSpan: 560, below: 40, cardMax: 180, rosterH: 280 },
    // 선실의 배 외관. 각도는 라디안, 부분 보기의 마지막 값은 배 길이에 대한 화면 높이.
    shipExterior: {
      width: 900, height: 560, density: compact ? 1 : 1.5, margin: 1.09,
      views: { whole: [2.68, .19], side: [Math.PI, .04], bow: [2.55, .16, .32], deck: [2.86, 1.03, .65], sail: [2.25, .16, .57] },
      turn: 5.6, tilt: 2.4, low: .04, high: 1.48, zoomStep: 1.22, zoomMin: .72, zoomMax: 4,
      rig: { brace: .26, fill: .94, lee: 1 }, time: 1.25, figureSize: .116,
      exposure: 1.02, skyLight: 1.04, sunLight: 1.88, rimLight: .75,
      // 입체 그림을 못 쓸 때의 선수상 자리. 옆모습 그림의 원점에서 뱃머리까지 [거리, 높이].
      sideBow: { kr: [82, 21], panok: [99, 30], turtle: [95, 17], atake: [106, 33], raft: [62, 11], outrigger: [96, 25] },
      // 원화 중 왼쪽을 보는 조각. 반대쪽 현에서 볼 때는 뱃머리를 따라 뒤집는다.
      facesLeft: ['falcon','swan','turtle','leopard','seahorse','shark','stnicholas','whale','michael',
        'r_stave','r_konjiki','r_frigatebird','r_albatross','r_mokele','r_xiengthong','r_dogo','r_humpback',
        'r_manatee','r_sealion','r_walrus','r_paradise2','r_phoenix','r_antikythera2','r_mummu','r_corkoak_plant',
        'r_mangrove_plant','r_ceiba_plant','zarashell','cipactooth','bow_santamaria']
    },
    // 교역 이익 금화비 (js/ui/tradefx.js): 순이익 perCoin마다 금화 한 닢. 큰 이익은 화면 개수만 제한하고 비·소리의 밀도로 크기를 보인다.
  tradeProfit: { perCoin: 100, maxCoins: 120, showerAt: 18, heroH: 470, minMs: 1450, maxMs: 4800,
    gravity: 1480, bounce: 0.34, floorFriction: 2.6, airDrag: 0.08, scatter: 340 },
    // 자동항해를 시작하면 켜지는 배속 (js/scenes/sea.js setTarget — 1·2·4 가운데). 손으로 몰면 이전 배속으로 돌아간다
    autoSailSpeed: 4,
    // 바다에서 멈춰 있을 때(Space·정지) 시간이 흐르는 배속 — 날이 가고 다른 배들이 움직인다. 0이면 예전처럼 멈추면 시간도 멈춘다
    waitSpeed: 1,
    // 멈춘 채 이만큼(초) 아무 입력이 없으면 자리를 비운 것으로 보고 바다의 시간을 멈춘다 — 화면을 켜 둔 채 떠나면 몇 달이 흘러 급료·충성·식량이 빠지던 것 (베타 피드백 #87, 2026-10-28). 0이면 끈다
    afkSec: 90,
    // 바람을 보여 주는 구름 (js/scenes/sea.js cloudStep·cloudTail, js/world/renderer.js clouds)
    //   drift: 풍속 1일 때 구름이 게임 속 하루에 흐르는 거리(°) · idleRate: 멈춰 있거나 대화 중일 때 흐르는 빠르기(×1 배속의 몫)
    //   turn: 바람이 바뀔 때 구름 흐름이 도는 가장 빠른 빠르기(rad/초) · morph: 다른 바다로 들어설 때 구름 모양이 바뀌는 시간(초)
    //   tail: 구름이 흘러가는 쪽(±18°)으로 달릴 때 속력 보너스 (바다마다 steady를 곱한다: 무역풍·계절풍 1, 편서풍 0.7, 극지 0.5, 지중해 0.4, 무풍대 0)
    //   regimes: 바다별 모양을 바꾸려면 { trades: { form: [늘어남, 구름길, 크기, 솟음], steady: 1, name: '…' } } 처럼 덮어쓴다
    clouds: { drift: 1.3, idleRate: 0.35, turn: 0.12, morph: 6, tail: 0.08, regimes: {} },
    // 낚시 배경의 수면 위치. 그림을 화면의 실제 찌 높이에 맞춰 나누어 그린다.
    minigames: {
      fishingWaterline: 0.365, boat: [0, -118, 218, 145],
      // 원반 한 장의 위아래 반지름 차이는 인접한 크기의 차이와 같다.
      hanoi: { width: 720, height: 252, baseY: 197, tipY: 62, carryY: 49, diskHeight: 24,
        firstRadius: 27, radiusStep: 13, boreRadius: 13, pinRadius: 6, depth: 0.30,
        liftMs: 280, slideMs: 240, seatMs: 280, seatFlashMs: 230, seatVolume: 0.12, rejectMs: 330 },
      balance: { moveMs: 340, settleMs: 200, tiltMs: 360, resultMs: 840, tiltDeg: 7, trayShift: 4.5, lift: 20, dragPx: 5,
        contact: .72, swingMs: 290, swingDeg: 1.35, glintMs: 640,
        // 접시 너비에 대한 비율. 아래층부터 한 알씩 줄이고, 22알 이상이면 맨 밑을 한 층 더 받친다.
        baseCols: 3, maxCols: 6, bowlWidth: 0.86, spacing: 0.9, rise: 0.85, bounce: 3 },
      maze: { walkMs: 300, columns: 4, rows: 4 },
      grail: { liftMs: 300, pourMs: 560, perUnitMs: 45, settleMs: 260, tiltDeg: 55, rippleMs: 320, glowMs: 760 },
      cube: { rollMs: 260, impactMs: 240, sealMs: 540 },
      sphinx: { verdictMs: 580 },
      // 유적의 장치 3 (js/games/puzzle3.js): 한 칸 움직임 · 도굴꾼이 뜸 들이는 시간 · 기회를 잃고 다시 놓이기까지 · 풀린 뒤 · 닫힌 뒤 · 솜씨 보상을 보여 주는 시간
      pz3: {
        stepMs: 260, thinkMs: 160, resetMs: 1100, winMs: 1100, loseMs: 1600, bonusMs: 2600,
        // 판의 좌표 기준. 널다리 폭과 간격은 한 쌍의 섬 사이에 걸린 다리 수(1~3개) 순서다.
        chase: { cell: 132, pad: 82, top: 44, plankWidth: 26, inset: 17, landingMs: 280, catchMs: 540 },
        bridge: { islandWidth: 226, roomWidth: 212, width: [44, 35, 30], spacing: [0, 39, 34], inset: 8,
          crossMs: 460, breakMs: 280, fall: 46 },
        cipher: { stampMs: 240, gapMs: 55, checkMs: 420 },
        beads: { threadWidth: 0.14, overhang: 0.08, stringMs: 380, liftMs: 270 }
      },
      // 포카: 덱을 섞고 한 장씩 나누며, 교환 때는 홀드하지 않은 패만 거두어 빈자리에 보충한다.
      poker: { shuffleMs: 720, dealMs: 170, discardMs: 260, actionMs: 480 }
    },
    // 유적·자연 경관·동물·보물 발견 연출 (js/scenes/common.js SC.discoveryReveal): 화면이 어두워지고 GIF가 빛난 뒤 마지막 장면에서 멈춘다
    reveal: {
      dim: 0.7,           // 뒤쪽 탐험 지도가 어두워지는 정도 (0~1, 가운데는 이것의 80%)
      dimMs: 900,         // 어두워지는 데 걸리는 시간
      playMs: 5000,       // 장면 판(images/discovery-sheets — js/art/reel.js)을 한 바퀴 돌리는 시간. 끝나면 마지막 장면에서 멈춘다
      plantPlayMs: 8400,  // 식물: 빈 캔버스의 유화가 실사 풍경으로 살아나는 시간
      treasurePlayMs: 8400, // 보물 장면 판: 360° 회전 두 번과 정면 피날레
      blend: 0.55,        // 장면 판: 한 장면 시간 가운데 다음 장면으로 겹쳐 넘어가는 몫 (0이면 뚝뚝, 1이면 늘 겹침)
      gifMs: 9820,        // (장면 판이 없을 때) 발견 GIF 한 바퀴 (유적 V2와 자연 파노라마가 같은 길이) — 이 뒤에 마지막 장면으로 멈춘다
      plantGifMs: 8400,   // (장면 판이 없을 때) 식물 유화 GIF 한 바퀴
      treasureGifMs: 8400, // (장면 판이 없을 때) 보물 GIF 두 바퀴의 실제 길이
      scale: 1.9,         // GIF(576×256)를 몇 배로 크게 보이나
      titleMs: 1600,      // 「○○ 발견」 글자가 떠오른 뒤 대화가 시작될 때까지
      loadWaitMs: 2500    // 장면 판·GIF를 기다리는 가장 긴 시간 (보통은 가까워질 때 미리 받아 둔다 — G.Reel.prefetch)
    },
    // 화면 갱신 (js/main.js) — 한 장면이 오래 걸려도 배가 순간 이동하지 않게. 화질은 설정값 그대로 유지한다
    wantedBoard: { paperMax: 216, paperMin: 78, gap: 10, windowHeight: 740, frameSpace: 150, frameWidth: 120, cardRatio: 1.75, tilt: [-3, 1.5, -2, 2.5, -2.5], portraitFocus: 0.25 },
    wantedReveal: { near: 1.4, scanSeconds: 0.5, flyMs: 1080, inkMs: 1460, hoverMs: 2200, leaveMs: 560, roam: 1.8 },
    loop: {
      restoreWaitMs: 8000, // 지도 그리기 장치가 돌아오지 않으면 같은 해상도의 새 캔버스로 한 번 복구한다
      workBudgetMs: 4,      // 항로 탐색·날짜 정산을 한 번에 처리하는 시간
      routeWarmMs: 4,       // 도시의 「할 일」·조합 의뢰가 물어볼 뱃길을 뒤에서 미리 잴 때 한 번에 쓰는 시간 (js/core/rules.js R.routeWarm)
      routeWarmEntryMs: 12, // 입항해 거리 그림을 기다리는 동안에는 이만큼씩 넉넉히
      routeWarmAheadDays: 3, // 열흘마다 바뀌는 조합 의뢰: 바뀌기 이만큼 전부터 다음 의뢰의 뱃길도 재 둔다
      routeWarmWaitMs: 350, // 거리 그림이 다 왔는데 뱃길을 아직 재는 중이면 이만큼만 더 기다린다 (남은 것은 거리가 뜬 뒤에 마저)
      landNodeBatch: 8,     // 뭍길은 칸 사이 강과 나루도 살핀다.
      routeNodeBatch: 64,   // 시간 몫을 확인할 때까지 조사할 바다 격자 수
      nearRouteSteps: 128,  // 출항 목록에서 가까운 뱃길을 확인할 때 한 곳당 진행할 최대 토막 수
      maxDt: 0.1,         // 한 번의 이동·충돌 계산에 쓰는 가장 긴 시간(초)
      travelFrameLimit: 0.5, // 이 안에서 늦어진 항해·해전·탐험 프레임은 작은 걸음으로 나누고 한 번 그린다
      maxFps: 60,         // 고주사율 화면에서도 초당 최대 60번 갱신. 해상도·날짜·음악의 빠르기는 그대로
      scenery:{response:.45,reduceAt:.026,recoverAt:.020,recoverFor:2.5}, // 평균 간격과 회복 대기 시간(초)
      slowFrame: 0.045,  // 바다·해전·육지에서 한 장면이 평균 이 초보다 오래 걸리고(약 22fps 아래)
      slowFor: 15        //   이 초 동안 이어지면 「그림 효과: 가볍게」를 한 번 권한다 (성능 점검 11번 — 느린 기기에 맞춰 권하기)
    },
    // 기기 성능에 맞춘 그리기 (js/core/perf.js). 설정의 「화질」·「그림 효과」가 「자동」일 때만 쓴다. 규칙·저장과 무관
    perf: {
      enabled: true,
      probe: { small: [160, 90], large: [768, 432], chunkMs: 12, maxFrames: 48, rounds: 3, warmMs: 450, maxMs: 1400, steady: 1.12 }, // 준비 화면 뒤에서 실제 지도 셰이더로 재는 두 넓이(버퍼 화소) · 그래픽 장치가 절전 상태에서 깨어나기를 기다리는 시간
      frame60: 8,        // 지도 한 장을 이 시간(ms) 안에 그리는 기기는 초당 60번을 목표로 한다 (RTX 3050 실측 약 1.3ms/100만 화소)
      frame30: 15,       // 그보다 느린 기기는 초당 30번을 고르게 지키는 쪽으로 맞춘다
      keep60: 0.5,       // 60번을 지키려고 지도 판을 이 배율 아래로 줄여야 하면 30번 목표로 바꾼다
      liteBelow: 0.85,   // 지도 판 배율이 이보다 작게 정해진 기기는 「가볍게」 효과도 함께 쓴다
      autoKeep: ['terrainWorld'], // 자동으로 가볍게 할 때에도 그대로 두는 묶음: 산·숲·바위 미니어처 (직접 「가볍게」를 고르면 끈다)
      minScale: 0.3, minDensity: 0.5, // 지도 판의 하한: 배율, 그리고 CSS 화소당 버퍼 화소 (휴대폰은 배율 하한이, 일반 모니터는 이 값이 먼저 걸린다)
      overlayBase: 0.5, overlayGain: 0.6, overlayMin: 0.7, // 배·항적을 그리는 판은 지도보다 덜 줄인다
      slowFps: 30,       // 느린 기기의 갱신 횟수 (이동·날짜는 실제 지난 시간으로 계산하므로 빠르기는 같다)
      stepAfter: 8, stepGap: 25, stepScale: 0.8, maxSteps: 3 // 항해 중 평균이 loop.slowFrame보다 느린 채 이 초가 이어지면 한 단계를 요청한다: 그 장면은 갱신 횟수만 줄이고 판 크기는 다음 준비 화면에서(되올리지 않음)
    },
    // 그림 효과 「가볍게」 (설정 → 그림 효과, settings.fx = 'lite' — 성능 점검 11번): 아래 값을 덮어쓴다. 규칙·저장과 무관 (js/main.js Game.applyFx)
    lite: {
      ship3d: { shadows: false, supersample: 1, reuseMs: 66 },   // 3D 배: 자체 그림자 끔 · 2배 촘촘히 그리기 끔(화소 1/4) · 같은 그림을 조금 더 오래 씀
      terrainWorld: { enabled: false },                           // 바다·육지의 숲·바위 미니어처 끔 (지형 셰이더의 숲 무늬는 그대로)
      ship: { miniTerrAge: 8 }                                   // 작은 해도 지형을 덜 자주
    },
    // 게임 패드 (js/core/gamepad.js): 패드 버튼을 설정한 키로 바꿔 보내고, 오른쪽 스틱으로 커서를 움직인다. 규칙·저장과 무관
    gamepad: {
      stickOn: 0.5, stickOff: 0.35,     // 왼쪽 스틱을 이만큼 기울이면 방향키를 누른 것으로, 이 아래로 돌아오면 뗀 것으로 (떨림 방지)
      trigger: 0.5,                     // LT·RT를 이만큼 당기면 누른 것으로
      repeatDelay: 0.4, repeatEvery: 0.11, // 방향을 누르고 있으면 이 초 뒤부터 이 간격(초)으로 되풀이 — 창의 목록 넘기기
      cursorDead: 0.18,                 // 오른쪽 스틱의 놀이: 이 아래 기울기는 무시
      cursorSpeed: 1100,                // 오른쪽 스틱을 끝까지 밀 때 커서가 1초에 가는 화소 수
      cursorCurve: 2,                   // 조금 기울이면 느리게: 속도 = 기울기^이 값 (1이면 기울기에 비례)
      cursorHide: 8,                    // 커서를 이 초 동안 쓰지 않으면 감춘다
      scrollSpeed: 1000, wheelStep: 100, // LT를 누른 채 오른쪽 스틱: 1초에 굴리는 화소 수, 휠 한 칸의 크기(지도 확대는 한 칸에 한 단계)
      arrowScroll: 40,                  // 읽기 영역에 초점이 있을 때 방향 한 번에 굴리는 화소 수
      page: 0.85                        // 탭이 없는 창에서 LB·RB로 쪽을 넘길 때 보이는 높이의 이만큼
    },
    terrain: {
      relief: 1.0,        // 음영(높낮이가 얼마나 도드라져 보이나)
      mountain: 1.0,      // 산맥 높이
      forest: 1.0,        // 숲 밀도
      treeSize: 1.0,      // 나무 크기
      snowline: 0.0,      // 설선 보정 (+면 눈이 적다)
      river: 1.0,         // 강폭
      beach: 1.0,         // 모래사장·해안 띠 폭
      detail: 1.0         // 가까이서의 잔무늬
    },
    water: {
      shelf: 1.0,                       // 연해(얕은 바다)가 뻗는 거리
      wave: 1.0,                        // 파도 크기
      whitecap: 0.5,                    // 흰 물마루 양 — 배경 바다는 얇고 드물게, 선박 포말이 먼저 읽히게 한다
      glint: 1.0,                       // 수면 반짝임 (배·항로를 가리지 않게 상한이 있다)
      shallow: [0.10, 0.47, 0.55],      // 연해 색
      deep: [0.035, 0.21, 0.33],        // 먼바다 색
      lagoon: [0.30, 0.66, 0.63],       // 모래 바닥이 비치는 아주 얕은 물
      foam: 1.0,                        // 해안 포말
      cloud: 0.8,                       // 구름 양
      berg: 1.0,                        // 빙산 밀도 (찬 바다에서만)
      packIce: { latitude: 55, scale: 1.15, gap: .46, fill: .72, clearance: .12 }, // 유빙과 물길, 선체 여유(°)
      abyss: [0.018, 0.12, 0.22],       // 가장 깊은 바다 색 — 짙은 남청색 안에서도 청록 기운이 죽지 않게 한다
      rough: 0.56,                      // 먼바다일수록 거칠어지는 정도 (물결 높이·물마루 그늘·흰 물마루). 0이면 예전처럼 어디나 같다
      flow: 0.74,                       // 큰 너울을 따라 흐르는 넓은 청록 명암 (0이면 끔)
      ripple: 0.32,                     // 가까이서만 보이는 잔물결 법선의 세기
      crest: 0.56,                      // 강풍의 파도 꼭대기에서만 부서지는 포말
      swellLight:.76,                   // 바람받이의 청록빛과 너울 뒤편의 그늘
      crestLace:.83,                    // 물마루에 흩어지는 밝은 포말
      breakers: { wind:.43, cap:.63, ripple:.87, scatter:.82 }, // 쇄파 시작 풍속·포말 상한·잔물결 기울기·물마루 투과광
      iceFace:.84,                      // 빙산의 푸른 단면과 균열
      optics: {                        // Blender 원본과 같은 물 재질. 깊이는 해안 거리에서 추정한 연출용 수심이다
        ior: 1.333, transmission: 0.76, specular: 0.5, roughness: 0.22,
        absorption: [0.24, 0.065, 0.028], depth: 3.2, // RGB 광흡수 / 수심 배율
        bump: 0.30, tile: 1.6, drift: 0.018, foam: 0.55 // Ocean 실측 잔결 / 반복 크기 / 흐름 / 포말
      },
      surface: {                       // 수면 명암·빛 전용. 파도 높이·항해 속력은 바꾸지 않는다
        seaNormal: 0.22, battleNormal: 1.5,
        reflection: 0.30, sky: 0.30,     // 파면 반사와 하늘빛
        coastNormal: 0.35, coastDetail: 0.14, openDetail: 0.70, coastFade: 24, // 연안은 잔잔하게, 해안 거리 2→24텍셀에서 먼바다로 부드럽게 전환
        mapDetail: 0.30,                // 기본 지도에서는 수면 대비를 낮춰 배·항로를 먼저 읽는다
        gloss: 0.18,                    // 0=넓고 부드러운 반사, 1=좁은 반짝임
        maxGlint: 0.16, battleGlint: 0.12, // 돛·적함·사거리 표시를 읽을 수 있는 상한
        warmth: 0,                     // 0=낮의 은빛, 1=해질녘 금빛. 장면의 dusk도 함께 반영
        sun: [-0.55, 0.50, 0.67],       // 동쪽·북쪽·높이. 선박 조명에도 같은 방향을 쓴다
        battleArt: 0                   // 정적인 격랑 그림은 실시간 파면을 덮지 않는다
      }
    },
    landSea: {            // 육상 탐험 중 화면 속 바다를 오가는 배 (js/systems/landsea.js — 그림만, 마주침 없음)
      on: true,
      max: 5,             // 화면 속 바다에 함께 보이는 배(탐험 함대 빼고) 최대
      every: 0.35,        // 이만큼 날이 흐를 때마다 새 배가 들어올 수 있다
      near: 8,            // 경쟁자의 탐험 함대가 이 거리(°) 안이면 보인다
      life: [5, 12],      // 한 배가 머무는 날
      idle: 0.012,        // 탐험대가 멈춰 있을 때도 미끄러지는 빠르기 (배 빠르기 × 이 값 °/초)
      size: 0.9,          // 그림 크기 (바다의 다른 배 크기 × 이 값)
      pirate: 0.12, navy: 0.18   // 해적·함대가 나올 몫 (나머지는 상선)
    },
    ship: {
      accel: 0.32,        // 출발할 때 목표 속력의 63%에 이르는 시간 (d)
      decel: 0.7,         // 돛을 거두었을 때 속력이 37%로 줄어드는 시간 (d)
      lateral: 0.20,      // 옆으로 미끄러지는 속도가 37%로 줄어드는 시간 (d) — 클수록 선회 때 더 미끄러진다
      maxDrift: 0.42,     // 선수 방향과 진행 방향의 최대 차이 (rad, 약 24°)
      stopSpeed: 0.03,    // 이보다 느리면 멈춘 것으로 친다 (°/d)
      arriveSlow: 0.3,    // 목적지 이만큼(°) 안에서 속력을 줄인다
      pathTurnAngle: 0.35, pathTurnBrake: 0.5, // 바닷길 선회: 이 각(rad) 이상 틀어졌으면 거리·선회력에 맞춰 관성 속력도 제한
      pathStep: 0.05,     // 바닷길을 따를 때 한 번에 나아갈 최대 거리(°). 빠른 배도 작은 길목을 놓치지 않는다
      pathLookAhead: 4,   // 선회할 때 옆으로 밀려 섬 뒤로 들어가는지 앞쪽 물길을 확인할 거리(°)
      riverGuide: { lookAhead:[.09,.21], waypoint:[.018,.065], turnAngles:[.35,.48], endReach:.008 },
      portApproach: 2.0,  // 항구를 눌러 가는 길: 그 항구가 이만큼(°) 안이면 지그재그 없이 곧장 붙는다 (다가가는 빠르기는 같다). 0이면 끔
      openReach: 0.6,     // 설정 「맞바람 지그재그 — 먼바다에서만」: 두 다리 쪽 모두 이만큼(°)까지 바다여야 지그재그를 한다
      heave: 1.0, pitch: 1.0, roll: 1.0,  // 상하·앞뒤·좌우 흔들림 크기
      camLead: 0.22,      // 카메라가 진행 방향으로 앞서 보여 주는 정도 (속력 1°/d 당 °, 최대 0.3°)
      camCatch: 4,        // 카메라: 배를 그대로 따라가고, 어긋난 만큼(앞서 보기가 바뀔 때 등)만 이 빠르기(1/초)로 좁힌다
      miniRefresh: 0.3, miniMove: 0.05, // 이동 중 작은 해도도 갱신 (초·도)
      miniTerrAge: 4, miniTerrMove: 4, // 작은 해도의 양피지 지형은 새로 살핀 바다가 생기면 이 초마다(1.5 → 4, 성능 점검 6번 — 한 번에 20ms 넘게 걸린다), 이 °만큼 움직이면 바로 새로 그린다 (그 사이는 옮겨 그린다 — 항해 버벅임 2026-11-01)
      zoomEase: 12,       // 확대·축소가 목표에 다가가는 빠르기 (1/초) — 휠 한 칸이 한 번에 뛰지 않고 부드럽게
      zoom: {
        min: 26, max: 2400, reference: 110, start: 154, navigationMax: 420, // 출항은 1.4배, 1배의 기준은 110px/도
        shipPreset: 3,     // 선박 확대 단추의 기본 배율
        power: 0.55, minScale: 0.45, maxScale: 5.5, // 지도와 함께 커지는 배 그림 — 충돌 크기와 별개
        fleetGap: 2.2,     // 가장 가까이 볼 때 동행선 사이 간격 배수
        leadMaxPx: 90      // 확대해도 카메라가 기함보다 너무 앞서가지 않게
      },
      refSpeed: 1.1,      // 물보라 세기를 셀 때의 기준 속력 (°/d)
      size: 66,           // 기함 그림 길이 (px, 2026-10 0.7배로 줄임 — 전 95) — 항적·물보라·선체의 물도 이 크기에 맞춘다
      followSize: 53,     // 따르는 배 (0.7배, 전 76)
      npcSize: 38,        // 다른 나라 배·해적선 (0.7배, 전 54 — 조종하는 배가 먼저 눈에 들어오게)
      side: {             // 지도 위의 배를 옆모습으로 (js/scenes/sea.js sideView) — on: false 면 예전처럼 진행 방향으로 돈다
        on: false,        // 8방향 시트가 실제 진로를 보여 준다
        tilt: 20,         // 위·아래(북·남)로 갈 때 뱃머리를 드는·숙이는 가장 큰 각도 (°)
        hold: 0.2,        // 좌우가 바뀌는 경계: 진로의 동서 성분(cos)이 반대쪽으로 이만큼 넘어가야 돌아선다
        flipSec: 0.35     // 좌우로 돌아서는 데 걸리는 시간 (초)
      }
    },
    wake: {
      spacing: 0.012,     // 항적 점 간격 (°)
      hold: 1, life: 2.4, // 실제 초: 1초 유지한 뒤 1.4초 동안 물빛에 섞인다 (배속과 무관)
      spread: 0.31,       // 선미 V자 파문이 옆으로 퍼지는 빠르기 (배 속력에 대한 비, 켈빈 파 ≈ 0.35)
      foamWidth: 0.34,    // 가운데 거품 물길의 처음 폭 (선체 폭에 대한 비)
      foamGrow: 0.82,     // 가운데 물길이 퍼지는 빠르기 (선체 폭/d)
      alpha: 0.72,        // V자 파문과 가운데 포말의 전체 진하기
      bubbles: 0.7,       // 가운데 물길에서 흩어지는 작은 거품 양
      maxPoints: 180, shipParticles: 100, motionSeconds: 0.32,
      sea:{ width:.75, spread:.45, patchLength:.35, washAlpha:.46, crestAlpha:.82,
        // 선미 뒤 포말과 양옆으로 갈라지는 파문. 간격과 퍼짐은 선체 길이 기준이다.
        detailPx:48, stride:.102, diverge:.25, wingSpeed:.91, wingAlpha:.51, wingWidth:.21,
        bow:.406, stern:.41, curl:.33, flowRate:1.28, bowAlpha:.88,
        // 옅은 물빛에서 거품 중심까지. Blender의 농도 자료에 한 번만 입힌다.
        colors:[[22,97,128],[74,167,185],[244,255,255]] },
      profiles: { // 선체 크기·형태별 물결. 선박 성능에는 영향을 주지 않는다.
        light: { width: 0.27, spread: 0.8, foam: 0.72, bow: 0.8, oars: 0 },
        slender: { width: 0.25, spread: 0.72, foam: 0.8, bow: 1.1, oars: 0 },
        heavy: { width: 0.36, spread: 1.2, foam: 1.25, bow: 1.2, oars: 0 },
        broad: { width: 0.39, spread: 1.1, foam: 1.08, bow: 1, oars: 0 },
        oared: { width: 0.31, spread: 0.9, foam: 0.9, bow: 0.85, oars: 5 }
      }
    },
    party: {              // 육상 탐험대 모형 (js/art/party.js) — 지원 동물의 속력·피로 수치는 js/data/mounts.js
      zoom: { min:80, start:220, max:700 }, // 탐험을 시작할 때 항해 2배와 같은 지면 폭
      size: 1.3,          // 원화의 사람 기준 키 52px와 곱한다.
      // 육상 지도 전용. 이 배율부터는 더 키우지 않는다. 그 아래는 지도와 같은 비율로 줄인다.
      mapSize: { fullZoom: 380,
        scale: { foot:1, porter:1, horse:.84, camel:.8, camel2:.8, donkey:.85, llama:.85,
          yak:.78, wagon:.7, oxwagon:.62, elephant:.6, reindeer:.68 },
        // 발·발굽·수레바퀴가 닿는 구간의 가로 반폭(원화 기준)
        footprint: { foot:9, porter:9, horse:24, camel:28, camel2:28, donkey:32, llama:32,
          yak:40, wagon:43, oxwagon:50, elephant:42, reindeer:49 }
      },
      cityClearance: { depth: 5, fade: 14, camp: 40 }, // 건물이 발·바퀴를 덮기 전에 지면을 드러내는 폭
      wagonScale: { start: .5 }, // 옛 마차 그림의 원화 크기 보정
      spacing: 1.0,       // 줄 선 대원 사이 간격
      dust: 1.0,          // 발밑 먼지·눈보라·풀잎의 양
      maxStepHz: 2.2,     // 한 초에 넘길 최대 걸음 주기
      // 도시는 G.REGIONS 순서. 세 가지 외형은 탐험대 그림에만 쓴다.
      voyagers: {
        frameMiB: 4,   // 원정 중 실제로 그린 몸과 탈것의 축소본
        regions:['west','west','west','africa','west','east','east','east','east','east','west'],
        hues:['#38302f','#e0c595','#a98862','#4f3d36','#35455c','#46362e','#544235','#373135'],
        boots:['#352829','#41281e','#553021','#855131','#493327','#342524','#3e2a20','#32231e'],
        density:2, detail:3, portrait:52, seated:41, fire:22, tent:58, pack:22, baggage:16,
        // 보행은 한 주기에 두 걸음이다. 키 52 기준으로 신발·무릎·어깨를 맞춘다.
        walk:{
          hip:23.75, leg:11.55, ankle:2.28, toe:4.35, heel:1.65, width:2.45,
          depth:.36, rise:.72, sway:.79, lift:3.05, rollAt:.41, toeOff:.48, heelStrike:.18,
          loadPhase:.047, shoulder:.49, elbow:.21, armLag:.024, twist:.019, settle:.155,
          packSwing:.55, strain:.53, coatSway:.065, bodyLean:.036, previewRate:.5, previewSteps:16,
          shoeShadow:[4.85,1.65], liftedShadow:.23,
          pants:['#b29163','#dfc293','#805939','#594235','#574634','#50372c','#493927','#795633'],
          cloth:['#14283c','#163148','#223044','#185155','#5d3b27','#8c2924','#94461c','#3c4f2d'],
          // 사선에서 화면 앞쪽 팔의 어깨·팔꿈치·손, 소매 폭, 옷자락, 반대쪽 팔의 안쪽 경계
          diagonal:[
            [-5.2,37.2,-7.3,29.3,-5.7,21.6,2.68,13.8,6.1],
            [-4.5,36.5,-6.3,29.8,-4.7,22.2,2.37,15.9,5.35],
            [-4.4,37.2,-8.3,29.1,-9.1,22.3,2.53,17.6,5.55],
            [-4.1,37.5,-6.6,30.7,-3.45,22.5,2.6,15,5.2],
            [-4.9,37.6,-10.1,30.4,-12.5,23.5,3.14,19.7,5.8],
            [-3.6,37.1,-6.55,29.4,-4.65,22.2,2.63,19.6,5.3],
            [-5.2,37.3,-9.35,30,-11,22.9,3,19.5,5.9],
            [-4,37.3,-8.45,30.4,-11,23,2.6,16.2,5.4]
          ],
          // 옆면 원화의 어깨·팔꿈치·손, 소매 폭, 옷자락
          sleeves:[
            [-1.9,38.4,-1.75,29.6,1.9,21.1,3.05,14.1],
            [-1.1,37.3,-1.45,29.8,1.35,21.1,2.3,13.7],
            [-1,37.9,-1.05,29.6,1.55,20.7,2.55,16.7],
            [-.8,37.8,-1,29.9,1.8,21.3,2.5,14.9],
            [-2.1,37.9,-2.8,30.1,.35,21.35,2.85,19.2],
            [-2.1,37.8,-2.35,30,.2,21.45,2.6,20.3],
            [-2.6,37.9,-2.75,30.4,-.25,21.2,2.8,19.6],
            [-1.7,37.7,-1.35,30.3,1.65,21.3,2.6,14.6]
          ]
        },
        hem:{cloak:16,short:19,stooped:15}, sideBob:.42, rearSwing:.18, diagonalSwing:.56,
        // 높이와 안장 또는 마부석의 상대 위치. 앞 사선·옆·뒤 사선·뒤·정면의 순서다.
        mounts:{
          horse:   {sheet:'steeds',row:0,h:56,seat:[[.43,.22],[.49,.26],[.54,.20],[.50,.21],[.50,.20]]},
          camel:   {sheet:'steeds',row:1,h:61,seat:[[.40,.11],[.43,.09],[.52,.09],[.50,.10],[.50,.11]]},
          camel2:  {sheet:'steeds',row:2,h:60,seat:[[.42,.12],[.40,.15],[.54,.12],[.50,.11],[.50,.12]]},
          elephant:{sheet:'steeds',row:3,h:94,seat:[[.43,.11],[.41,.10],[.43,.10],[.50,.10],[.50,.10]]},
          donkey:  {sheet:'pack',row:0,h:43,lead:27},
          llama:   {sheet:'pack',row:1,h:53,lead:30},
          yak:     {sheet:'pack',row:2,h:48,lead:35},
          wagon:   {sheet:'carts',row:0,h:54,seat:[[.40,.45],[.39,.48],[.67,.37],[.50,.4],[.50,.4]]},
          oxwagon: {sheet:'carts',row:1,h:48,seat:[[.38,.34],[.36,.36],[.59,.26],[.50,.28],[.50,.28]]},
          reindeer:{sheet:'carts',row:2,h:59,seat:[[.34,.46],[.27,.51],[.52,.44],[.50,.46],[.50,.46]]}
        },
        // 바퀴 중심과 원근에 따른 가로·세로 반지름. 바퀴살만 돌리고 테는 고정한다.
        wheels:{wagon:[[.074,.67,.082,.133],[.252,.747,.081,.125]],oxwagon:[[.058,.605,.091,.147],[.201,.663,.094,.15]]},
        campSeats:[[-15,-11],[15,-12],[-34,9],[33,9]],
        strideAngle:.38, kneeAngle:.65, stepRise:1.5, riderSwing:.045, armSwing:.048, forwardLean:.09
      },
      lighting: { castX:.46, castY:.25, castBlur:1.4, castAlpha:.29, cloudLoss:.67,
        contact:[9,4], mountContact:[.41,.15], contactY:1, contactAlpha:.52, waterFade:.82,
        light:'255,227,178', shade:'20,30,46', lightAlpha:.16, shadeAlpha:.34, supersample:1.5 },
      cover: { bucket:96, footGap:3, leader:.44, follower:.62, mount:.53, camp:.45, upperAlpha:.42,
        ringAlpha:.86, leaderEdge:1.2, leaderEdgeColor:'rgba(245,220,164,.46)' },
      // 한 걸음의 길이는 아래 formation.follow.strides에 있다. fast는 빠를 때의 보폭 배율,
      // hz는 한 초에 반복하는 상한, roll은 좌우 흔들림, sink는 여울에서 잠기는 높이,
      // span은 앞뒤 발 간격의 절반, width는 발자국·물결의 폭, ease는 지형별 부담 비율이다.
      march: {
        foot:     {fast:1.48, hz:2.2, roll:.55, sink:18, span:0,  width:2.8},
        porter:   {fast:1.22, hz:1.9, roll:.85, sink:18, span:0,  width:3,   ease:{forest:.83,jungle:.78}},
        horse:    {fast:1.62, hz:2.1, roll:.8,  sink:14, span:15, width:4,   ease:{desert:1.32,jungle:1.14}},
        camel:    {fast:1.32, hz:1.8, roll:2.1, sink:15, span:14, width:4.4, ease:{desert:.25,jungle:1.22}},
        camel2:   {fast:1.27, hz:1.7, roll:1.8, sink:14, span:13, width:4.6, ease:{desert:.33,jungle:1.18,snow:.75}},
        donkey:   {fast:1.18, hz:1.9, roll:.65, sink:13, span:8,  width:3,   ease:{mountain:.76,desert:.85}},
        llama:    {fast:1.25, hz:2,   roll:1,   sink:14, span:11, width:3.3, ease:{mountain:.51,snow:.62}},
        yak:      {fast:1.13, hz:1.6, roll:1.2, sink:10, span:12, width:5,   ease:{mountain:.58,snow:.42,jungle:1.18}},
        wagon:    {fast:1.42, hz:1.9, roll:0,   sink:6,  span:11, width:8,   draft:26, axle:-22, ease:{mountain:1.35,forest:1.3,jungle:1.4,desert:1.5}},
        oxwagon:  {fast:1.1,  hz:1.5, roll:0,   sink:7,  span:10, width:9,   draft:25, axle:-23, ease:{mountain:1.2,forest:1.18,jungle:1.32,desert:1.4}},
        elephant: {fast:1.13, hz:1.4, roll:1.6, sink:12, span:23, width:9,   ease:{forest:.6,jungle:.56,desert:1.47}},
        reindeer: {fast:1.46, hz:2,   roll:0,   sink:6,  span:12, width:8,   draft:27, axle:-28, ease:{snow:.28,ice:.35,tundra:.3,jungle:1.4,desert:1.7}}
      },
      pose: {
        tired:[45,90], tiredWalk:.58, tiredLoad:.56, tiredLean:.16, breath:[.42,.83], breathDrop:1.6,
        gradeScale:.0000765, turnSample:.8, highStep:.22, sandDrag:.085, bootLift:4, kneeLift:7,
        hip:23, leg:11.6, ankle:2.6, stance:.58, toe:3.9, staff:33, staffAhead:9,
        hem:{captain_m:16,captain_f:18,crew_m:21,scout_f:21,porter:19},
        grip:{captain_m:[10,10,5,9,7],captain_f:[11,10,9,11,9],crew_m:[9,9,5,11,9],scout_f:[8,9,5,10,8]},
        // 옆모습에서 엉덩이·어깨 축, 몸통 아랫선, 다리 굵기와 털빛. 모두 사람 키 52 기준이다.
        legs:{
          horse:    {joints:[-18,13],belly:21,thick:6.5,coat:'#985333',sock:'#4b3027',hoof:'#34251f',
            tail:-29,nose:26,tailWidth:10,tailDrop:9,tailLight:'#624237',tailDark:'#34251f'},
          camel:    {joints:[-19,8], belly:22,thick:5.2,coat:'#c89660',sock:'#a06b42',hoof:'#70513b',
            tail:-27,nose:21,tailWidth:5,tailDrop:5,tailLight:'#a97042',tailDark:'#68432c'},
          camel2:   {joints:[-19,7], belly:19,thick:6,  coat:'#b47944',sock:'#87522e',hoof:'#513729',
            tail:-27,nose:20,tailWidth:8,tailDrop:6,tailLight:'#87522e',tailDark:'#573729'}
        },
        trotLift:1.6, gallopLift:3.1, gallopPx:125, fastBump:.22, rollAngle:.014, climbPitch:.105,
        gait:{pace:[0,0,.5,.5],gallop:[0,.46,.12,.58],trot:[0,.5,.5,0],walk:[0,.25,.5,.75]},
        gallopStance:.36, gallopReach:2.6, walkReach:1.8,
        campEmbers:6, campRise:21, campDrift:5, emberHz:.74,
        shadeWidth:.85, shadeDepth:.24, splashSide:.7, splashDepth:.18
      },
      camp: { fireLight:32, parkScale:.96,
        parking:[[79,1],[-79,1],[76,21],[-76,21],[60,-25],[-60,-25]], clear:51,
        // 발의 중심을 기준으로 서 있는 짐승과 세워 둔 수레 부분만 남긴다. 짐꾸러미는 [가로, 높이, 너비, 두께].
        restSide:{
          llama:   {range:[-45,16],top:55,trim:6},
          yak:     {range:[-15,46],top:48},
          donkey:  {range:[-10,27],top:46,trimLeft:26},
          camel:   {range:[-38,38],top:56,seat:[-30,39,10],bag:[-23,44,32,15]},
          camel2:  {range:[-38,38],top:56,seat:[-22,40,14],bag:[-19,46,33,18]},
          wagon:   {range:[-50,50],top:45,seat:[-12,25,9],bag:[-13,29,20,11]},
          oxwagon: {range:[-54,54],top:45,seat:[-14,21,9],bag:[-14,25,20,7]},
          reindeer:{range:[-70,70],top:67,seat:[-48,18,-8],bag:[-43,25,34,11]}
        },
        restArt:{horse:{key:'goods/horses',cell:[10,16,172,160],height:58},
          elephant:{key:'creature-combat-extra24-20261117/elephant',cell:[23,85,217,153],height:88}} },
      wading: { kneeDepth:1.6, creekDepth:.45, footSink:18, mountSink:13, wheelSink:6,
        stepLift:.17, brace:.17, currentLean:.075, ripple:14, splash:11, drops:8 },
      effort: { probe:.026, sampleEvery:.09, ease:6, grade:[.12,.92], strideShorten:.23, cadenceDrop:.28,
        walkOnly:.40, fileNarrow:.78, climbLean:.24, descentLean:.16, roughLean:.075, crouch:.10, plantStep:.045,
        riderLoad:.55, elephantLoad:.33, wagonPitch:.053, sledPitch:.036, slopePitch:.065,
        terrain:{steppe:.04,forest:.24,jungle:.43,mountain:.52,snow:.40,ice:.48,desert:.24,tundra:.23,river:.30,frozenriver:.24} }
    },
    seaMonster: {        // 해상 괴물의 행 전환. 초 단위이며 전투 규칙을 바꾸지 않는다.
      actions: {
        idle: { frames: [0, 1, 0], seconds: 2.4, loop: true },
        swim: { frames: [0, 1, 0], seconds: 0.9, loop: true },
        attack: { frames: [0, 2, 0], seconds: 1.0, loop: false },
        dive: { frames: [0, 3, 4], seconds: 1.6, loop: false },
        submerged: { frames: [4], seconds: 1, loop: true },
        emerge: { frames: [4, 5, 0], seconds: 1.6, loop: false }
      }
    },
    galleon3d: {           // 항해 기함 갤리온 한 척의 실시간 3D 시제품
      enabled: true,      // false면 기존 8방향 그림. 규칙·저장 파일과 무관하다
      span: 256, anchorY: 164, baseLen: 158, elevation: 0.52,
      minBuffer: 256, maxBuffer: 1280, supersample: 2, // 기본 크기도 더 촘촘하게 그린 뒤 줄인다
      shadows: true, shadowSize: 512, shadowMinLen: 48, // 기본 기함·동행선에도 망루·난간의 자체 그림자
      exposure: 1.22, sunLight: 1.65, skyLight: 0.9, rimLight: 0.35,
      waterline: 0.65, heave: 65,
      maxBrace: 0.75, billRate: 1.3, billPulse: 0.045,
      flutterRate: 7.5, flutter: 0.75, foldHeight: 0.045, foldDepth: 0.65,
      sailFoot: 2.3, sailLeech: 0.035, sailCrease: 0.22, // 돛 아랫자락·옆선·당겨진 주름
      flagLength: 13, flagHeight: 5.5, flagRate: 6, flagWave: 1.3,
      art: {              // 갤리온 전용 색·표면 깊이. 바꾸면 장면에 재진입할 때 반영된다.
        hull: '#73482e', deck: '#ac8956', inner: '#88613b', wales: '#302319',
        paint: '#24484c', mast: '#68462d', rope: '#4c3e29', sail: '#e8ddc1',
        woodRelief: 0.13, clothRelief: 0.07
      }
    },
    sprite: {             // 8방향 동작 배 그림 시트 (js/art/shipsprite.js, images/ships-nav/)
      halfBelow: 0.55,    // 화면에 그리는 배율(장치 픽셀 기준)이 이보다 작으면 반 크기 사본을 쓴다 — 0이면 늘 원본
      hold: 0.12,         // 방위 칸이 바뀌는 경계에서 먼저 쓰던 칸을 칸 폭의 이만큼 더 붙잡는다 (뱃머리가 흔들려도 깜박이지 않게)
      blend: 0.02,        // 배 이름(sid)이 없을 때 경계 바로 앞 이 폭(칸 폭 대비)만 두 칸을 겹친다
      fade: 0.14,         // 배 이름이 있을 때: 칸이 바뀌면 앞 칸 위에 새 칸을 이 초 동안 서서히 올린다 (0이면 바로 바뀜)
      dashAt: 0.72,       // 기준 속력 대비 이 값부터 질주 동작
      fps: { idle: 2.2, drift: 4.0, dash: 11.5 },
      keep: compact ? 4 : 8, // 한 장 약 25~31MB. 화면에 쓰는 시트는 아래 시간 동안 보존한다.
      keepSec: 20         // 이 초 안에 쓴 시트는 수가 넘어도 놓지 않는다
    },
    img: {                // 그림 읽기 (js/core/images.js) — 해상도는 건드리지 않고, 못 받거나 늦게 오는 그림을 다룬다
      tries: 3,           // 한 그림(또는 묶음)을 몇 번까지 다시 받아 보나
      retryMs: [400, 1500], // 다시 받기 전 쉬는 시간 (ms)
      stallMs: 45000,     // 이만큼 소식이 없으면 끊고 다시 받는다
      failHold: 20000,    // 끝내 못 받은 그림은 이 시간(ms) 동안만 코드 그림으로 대신하고, 그 뒤 다시 받아 본다
      waitMs: 12000,      // 장면(도시·건물 안·발견)이 그림을 기다리는 가장 긴 시간 — 넘기면 먼저 뜨고 그림은 오는 대로 채운다
      slowMs: 500,        // 기다림이 이보다 길어지면 「그림을 불러오는 중」 표시
      keep: 900,          // 작은 그림도 무한히 쌓이지 않게 장수와 픽셀 메모리 한도를 함께 본다
      keepBytes: 256 * 1024 * 1024, // 원본 픽셀 보관 예산 256MiB. 최근 쓰지 않은 그림의 참조만 놓고 해상도는 유지한다
      travelBytes: (compact ? 80 : 144) * 1024 * 1024, // 항해·해전·탐험 중에는 떠난 도시의 원화를 오래 쥐지 않는다
      prefetchInteriors: !compact, // 터치 기기는 건물 앞에서 그 건물 안을 미리 읽는다
      trimRatio: 0.8,    // 한도를 넘으면 80%까지 비워 다음 그림마다 정리하지 않게 한다
      listKeep: 64,       // 걷기·달리기 등 자주 찾는 파일 목록을 보관할 가짓수
      decodeMs: 1200,     // 받은 그림을 미리 풀어 두기(decode)를 기다리는 가장 긴 시간
      decodeSlots: compact ? 2 : 6, // 한꺼번에 큰 그림이 풀려 프레임을 가로막지 않게 한다
      graceMs: 8000       // 배·부대·사람 그림을 받는 동안 코드 그림 대신 비워 두는 가장 긴 시간
    },
    portraitFace: {       // 작은 얼굴상: 머리카락·모자 대신 눈과 입을 가운데에 맞춘다
      deadZone: 0.055,    // 이 정도의 작은 가로 차이는 원래 구도를 유지
      maxShift: 0.25,     // 한 번에 옮길 수 있는 그림 너비 비율
      minFaceWidth: 0.18, // 무릎상·전신상이 임시로 쓰인 경우는 보정하지 않는다
      bg: '#1a120c',
      // 초상 위치 검토 22~37번. rect는 원화 안의 [왼쪽, 위, 너비, 높이] 비율.
      // 긴 관모·터번은 같은 인물의 무릎상에서 머리와 가슴을 함께 잡아 얼굴을 가운데에 둔다.
      frames: {
        // 투명 라이벌 얼굴 시작 — tools/repair_portrait_transparency_frames_20261124.py
        "portraits/rivals/four-20261110/금빛 날개 데위": {"source": "portraits/rivals/four-20261110/금빛 날개 데위_half", "rect": [0.26343984, 0.00056119, 0.49502031, 0.33001354]},
        "portraits/rivals/four-20261110/붉은 손톱 카테리나": {"source": "portraits/rivals/four-20261110/붉은 손톱 카테리나_half", "rect": [0.23935, 0, 0.5025, 0.335]},
        "portraits/rivals/four-20261110/아홉 꼬리 홍련": {"source": "portraits/rivals/four-20261110/아홉 꼬리 홍련_half", "rect": [0.24241389, 0.00058079, 0.44472222, 0.29648148]},
        "portraits/rivals/ref38073-37560/뱀 비늘 쁘라파이": {"source": "portraits/rivals/ref38073-37560/뱀 비늘 쁘라파이_half", "rect": [0.134625, 0, 0.485, 0.32333333]},
        "portraits/rivals/ref38073-37560/붉은 손톱 카테리나": {"source": "portraits/rivals/ref38073-37560/붉은 손톱 카테리나_half", "rect": [0.24808889, 0.00176725, 0.50222222, 0.33481481]},
        "portraits/rivals/ref38073-37560/아홉 꼬리 홍련": {"source": "portraits/rivals/ref38073-37560/아홉 꼬리 홍련_half", "rect": [0.33196875, 0, 0.5042625, 0.336175]},
        "portraits/rivals/ref38073-37560/인어 귀걸이 마리솔": {"source": "portraits/rivals/ref38073-37560/인어 귀걸이 마리솔_half", "rect": [0.33223056, 0, 0.46388889, 0.30925926]},
        "portraits/rivals/ref38073-37560/흑십자의 파올라": {"source": "portraits/rivals/ref38073-37560/흑십자의 파올라_half", "rect": [0.29186389, 0.00024745, 0.46972222, 0.31314815]},
        "portraits/rivals/ref39049-39045/안개섬 모이라": {"source": "portraits/rivals/ref39049-39045/안개섬 모이라_half", "rect": [0.08018592, 0.19344722, 0.53041711, 0.35361141]},
        "portraits/rivals/ref39049-39045/진주 눈물 소교": {"source": "portraits/rivals/ref39049-39045/진주 눈물 소교_half", "rect": [0.31251944, 0, 0.44611111, 0.29740741]},
        "portraits/rivals/가라앉은 종소리 이네스": {"source": "portraits/rivals/가라앉은 종소리 이네스_half", "rect": [0.44821667, 0, 0.43666667, 0.29111111]},
        "portraits/rivals/가면 쓴 와양": {"source": "portraits/rivals/가면 쓴 와양_half", "rect": [0.31866944, 0, 0.57611111, 0.38407407]},
        "portraits/rivals/가시 열매 바구스": {"source": "portraits/rivals/가시 열매 바구스_half", "rect": [0.20770278, 0, 0.57944444, 0.3862963]},
        "portraits/rivals/고래 냄새 이브라힘": {"source": "portraits/rivals/고래 냄새 이브라힘_half", "rect": [0.39639167, 0, 0.47916667, 0.31944444]},
        "portraits/rivals/구루시마 미치후사": {"source": "portraits/rivals/구루시마 미치후사_half", "rect": [0.22444375, 0, 0.5489625, 0.365975]},
        "portraits/rivals/금가루 페드로": {"source": "portraits/rivals/금가루 페드로_half", "rect": [0.24248056, 0, 0.54138889, 0.36092593]},
        "portraits/rivals/금빛 날개 데위": {"source": "portraits/rivals/금빛 날개 데위_half", "rect": [0.26343984, 0.00056119, 0.49502031, 0.33001354]},
        "portraits/rivals/기욤 르 테스튀": {"source": "portraits/rivals/기욤 르 테스튀_half", "rect": [0.19508906, 0.00020413, 0.47297188, 0.31531458]},
        "portraits/rivals/노래하는 마르코 칼라브레세": {"source": "portraits/rivals/노래하는 마르코 칼라브레세_half", "rect": [0.17817778, 0, 0.47944444, 0.31962963]},
        "portraits/rivals/니컬러스 블랙우드": {"source": "portraits/rivals/니컬러스 블랙우드_half", "rect": [0.20506667, 0, 0.55666667, 0.37111111]},
        "portraits/rivals/달리 마미": {"source": "portraits/rivals/달리 마미_half", "rect": [0.24890833, 0, 0.69333333, 0.46222222]},
        "portraits/rivals/디르크 시버르스": {"source": "portraits/rivals/디르크 시버르스_half", "rect": [0.14835, 0, 0.60255, 0.4017]},
        "portraits/rivals/디에고 그리요": {"source": "portraits/rivals/디에고 그리요_half", "rect": [0.24541944, 0, 0.51361111, 0.34240741]},
        "portraits/rivals/라 뷔즈": {"source": "portraits/rivals/라 뷔즈_half", "rect": [0.19055, 0, 0.4675, 0.31166667]},
        "portraits/rivals/라우런스 더 흐라프": {"source": "portraits/rivals/라우런스 더 흐라프_half", "rect": [0.32779687, 0, 0.44800625, 0.29867083]},
        "portraits/rivals/라팔마의 마녀 베아트리스": {"source": "portraits/rivals/라팔마의 마녀 베아트리스_half", "rect": [0.36037031, 0, 0.53890938, 0.35927292]},
        "portraits/rivals/로버트 컬리퍼드": {"source": "portraits/rivals/로버트 컬리퍼드_half", "rect": [0.26745833, 0, 0.49833333, 0.33222222]},
        "portraits/rivals/로슈 브라질리아노": {"source": "portraits/rivals/로슈 브라질리아노_half", "rect": [0.29401875, 0, 0.5857125, 0.390475]},
        "portraits/rivals/로크의 발톱 사이드": {"source": "portraits/rivals/로크의 발톱 사이드_half", "rect": [0.30338984, 0, 0.47527031, 0.31684687]},
        "portraits/rivals/마튀랭 로메가스": {"source": "portraits/rivals/마튀랭 로메가스_half", "rect": [0.3443875, 0, 0.552375, 0.36825]},
        "portraits/rivals/모해봉": {"source": "portraits/rivals/모해봉_half", "rect": [0.28720313, 0, 0.48884375, 0.32589583]},
        "portraits/rivals/물범 가죽의 에일리드": {"source": "portraits/rivals/물범 가죽의 에일리드_half", "rect": [0.19949297, 0, 0.48651406, 0.32434271]},
        "portraits/rivals/미르 알리 베이": {"source": "portraits/rivals/미르 알리 베이_half", "rect": [0.29850859, 0, 0.45183281, 0.30122187]},
        "portraits/rivals/미셸 드 그라몽": {"source": "portraits/rivals/미셸 드 그라몽_half", "rect": [0.23083889, 0, 0.45722222, 0.30481481]},
        "portraits/rivals/바다 야자 라히마": {"source": "portraits/rivals/바다 야자 라히마_half", "rect": [0.18937222, 0, 0.60805556, 0.40537037]},
        "portraits/rivals/바르톨로메우 포르투게스": {"source": "portraits/rivals/바르톨로메우 포르투게스_half", "rect": [0.26678611, 0, 0.48527778, 0.32351852]},
        "portraits/rivals/뱀 문신 손": {"source": "portraits/rivals/뱀 문신 손_half", "rect": [0.18329167, 0, 0.45166667, 0.30111111]},
        "portraits/rivals/뱀 비늘 쁘라파이": {"source": "portraits/rivals/뱀 비늘 쁘라파이_half", "rect": [0.134625, 0, 0.485, 0.32333333]},
        "portraits/rivals/벤저민 호니골드": {"source": "portraits/rivals/벤저민 호니골드_half", "rect": [0.1576, 0, 0.525, 0.35]},
        "portraits/rivals/보라 바람의 이보": {"source": "portraits/rivals/보라 바람의 이보_half", "rect": [0.35642031, 0, 0.53125937, 0.35417292]},
        "portraits/rivals/복수의 겐치": {"source": "portraits/rivals/복수의 겐치_half", "rect": [0.19912109, 0, 0.49240781, 0.32827187]},
        "portraits/rivals/부라크 레이스": {"source": "portraits/rivals/부라크 레이스_half", "rect": [0.2591, 0, 0.53835, 0.3589]},
        "portraits/rivals/불 뿜는 데미르": {"source": "portraits/rivals/불 뿜는 데미르_half", "rect": [0.33171944, 0, 0.48611111, 0.32407407]},
        "portraits/rivals/불꽃 수염 셀림": {"source": "portraits/rivals/불꽃 수염 셀림_half", "rect": [0.19076667, 0, 0.45166667, 0.30111111]},
        "portraits/rivals/붉은 손톱 카테리나": {"source": "portraits/rivals/붉은 손톱 카테리나_half", "rect": [0.24808889, 0.00176725, 0.50222222, 0.33481481]},
        "portraits/rivals/붉은 수액 툰가": {"source": "portraits/rivals/붉은 수액 툰가_half", "rect": [0.15808125, 0, 0.5197875, 0.346525]},
        "portraits/rivals/사이이다 알후라": {"source": "portraits/rivals/사이이다 알후라_half", "rect": [0.33659722, 0, 0.43055556, 0.28703704]},
        "portraits/rivals/산호 가위 조반니": {"source": "portraits/rivals/산호 가위 조반니_half", "rect": [0.33884722, 0, 0.58305556, 0.3887037]},
        "portraits/rivals/산호초 늑대 니콜로": {"source": "portraits/rivals/산호초 늑대 니콜로_half", "rect": [0.40849375, 0, 0.5397625, 0.35984167]},
        "portraits/rivals/새뮤얼 벨러미": {"source": "portraits/rivals/새뮤얼 벨러미_half", "rect": [0.21605078, 0, 0.48554844, 0.32369896]},
        "portraits/rivals/세 머리의 야쿱 레이스": {"source": "portraits/rivals/세 머리의 야쿱 레이스_half", "rect": [0.32458889, 0, 0.43722222, 0.29148148]},
        "portraits/rivals/세바스티앙 곤살베스 티바우": {"source": "portraits/rivals/세바스티앙 곤살베스 티바우_half", "rect": [0.27880556, 0, 0.46388889, 0.30925926]},
        "portraits/rivals/손도끼 유라이": {"source": "portraits/rivals/손도끼 유라이_half", "rect": [0.18512656, 0, 0.59474688, 0.39649792]},
        "portraits/rivals/술레이만 레이스": {"source": "portraits/rivals/술레이만 레이스_half", "rect": [0.14695, 0, 0.4515, 0.301]},
        "portraits/rivals/스티드 보닛": {"source": "portraits/rivals/스티드 보닛_half", "rect": [0.17896111, 0, 0.43277778, 0.28851852]},
        "portraits/rivals/아궁": {"source": "portraits/rivals/아궁_half", "rect": [0.24042222, 0, 0.47805556, 0.3187037]},
        "portraits/rivals/아르나우트 마미": {"source": "portraits/rivals/아르나우트 마미_half", "rect": [0.28669444, 0, 0.48861111, 0.32574074]},
        "portraits/rivals/아이딘 레이스": {"source": "portraits/rivals/아이딘 레이스_half", "rect": [0.21491389, 0, 0.63222222, 0.42148148]},
        "portraits/rivals/아홉 꼬리 홍련": {"source": "portraits/rivals/아홉 꼬리 홍련_half", "rect": [0.33196875, 0, 0.5042625, 0.336175]},
        "portraits/rivals/안개 속의 로드리고": {"source": "portraits/rivals/안개 속의 로드리고_half", "rect": [0.28231389, 0, 0.45722222, 0.30481481]},
        "portraits/rivals/안개섬 모이라": {"source": "portraits/rivals/안개섬 모이라_half", "rect": [0.08018126, 0.19344722, 0.53041711, 0.35361141]},
        "portraits/rivals/안사제": {"source": "portraits/rivals/안사제_half", "rect": [0.22215556, 0, 0.48388889, 0.32259259]},
        "portraits/rivals/알론소 데 콘트레라스": {"source": "portraits/rivals/알론소 데 콘트레라스_half", "rect": [0.2034875, 0, 0.514725, 0.34315]},
        "portraits/rivals/알리 비친": {"source": "portraits/rivals/알리 비친_half", "rect": [0.29486111, 0, 0.48277778, 0.32185185]},
        "portraits/rivals/앤 보니": {"source": "portraits/rivals/앤 보니_half", "rect": [0.30092109, 0, 0.48865781, 0.32577188]},
        "portraits/rivals/얀 빌럼스": {"source": "portraits/rivals/얀 빌럼스_half", "rect": [0.158875, 0, 0.505, 0.33666667]},
        "portraits/rivals/얀 야콥선": {"source": "portraits/rivals/얀 야콥선_half", "rect": [0.28300278, 0, 0.48444444, 0.32296296]},
        "portraits/rivals/양언적": {"source": "portraits/rivals/양언적_half", "rect": [0.24276563, 0, 0.51156875, 0.34104583]},
        "portraits/rivals/에드워드 만스펠트": {"source": "portraits/rivals/에드워드 만스펠트_half", "rect": [0.2736875, 0, 0.449175, 0.29945]},
        "portraits/rivals/에드워드 잉글랜드": {"source": "portraits/rivals/에드워드 잉글랜드_half", "rect": [0.21483889, 0, 0.48722222, 0.32481481]},
        "portraits/rivals/여덟 팔 잉에보르그": {"source": "portraits/rivals/여덟 팔 잉에보르그_half", "rect": [0.11932109, 0, 0.55330781, 0.36887188]},
        "portraits/rivals/여우 가면 다케루": {"source": "portraits/rivals/여우 가면 다케루_half", "rect": [0.25613125, 0, 0.5644875, 0.376325]},
        "portraits/rivals/열쇠 지기 파티마": {"source": "portraits/rivals/열쇠 지기 파티마_half", "rect": [0.14312222, 0, 0.45055556, 0.30037037]},
        "portraits/rivals/엽마": {"source": "portraits/rivals/엽마_half", "rect": [0.28229609, 0, 0.49480781, 0.32987187]},
        "portraits/rivals/오셀로틀 마요르가": {"source": "portraits/rivals/오셀로틀 마요르가_half", "rect": [0.30414375, 0, 0.6271125, 0.418075]},
        "portraits/rivals/오평": {"source": "portraits/rivals/오평_half", "rect": [0.24827578, 0, 0.52739844, 0.35159896]},
        "portraits/rivals/유향": {"source": "portraits/rivals/유향_half", "rect": [0.26349167, 0, 0.51166667, 0.34111111]},
        "portraits/rivals/은빛 목소리의 루치아": {"source": "portraits/rivals/은빛 목소리의 루치아_half", "rect": [0.30683056, 0.00998877, 0.37388889, 0.24925926]},
        "portraits/rivals/이괴기": {"source": "portraits/rivals/이괴기_half", "rect": [0.21978125, 0, 0.5656875, 0.377125]},
        "portraits/rivals/이단": {"source": "portraits/rivals/이단_half", "rect": [0.25800556, 0, 0.45888889, 0.30592593]},
        "portraits/rivals/인어 귀걸이 마리솔": {"source": "portraits/rivals/인어 귀걸이 마리솔_half", "rect": [0.33223056, 0, 0.46388889, 0.30925926]},
        "portraits/rivals/잭 래컴": {"source": "portraits/rivals/잭 래컴_half", "rect": [0.23995278, 0, 0.43194444, 0.28796296]},
        "portraits/rivals/존 너트": {"source": "portraits/rivals/존 너트_half", "rect": [0.23811944, 0, 0.60111111, 0.40074074]},
        "portraits/rivals/존 보언": {"source": "portraits/rivals/존 보언_half", "rect": [0.34925938, 0, 0.42678125, 0.28452083]},
        "portraits/rivals/존 캘리스": {"source": "portraits/rivals/존 캘리스_half", "rect": [0.12306562, 0, 0.53076875, 0.35384583]},
        "portraits/rivals/존 테일러": {"source": "portraits/rivals/존 테일러_half", "rect": [0.30683125, 0, 0.5599875, 0.373325]},
        "portraits/rivals/증일본": {"source": "portraits/rivals/증일본_half", "rect": [0.2621375, 0, 0.544725, 0.36315]},
        "portraits/rivals/진동": {"source": "portraits/rivals/진동_half", "rect": [0.31749609, 0, 0.45475781, 0.30317187]},
        "portraits/rivals/진상천": {"source": "portraits/rivals/진상천_half", "rect": [0.27565859, 0, 0.46143281, 0.30762187]},
        "portraits/rivals/진주 눈물 소교": {"source": "portraits/rivals/진주 눈물 소교_half", "rect": [0.31251944, 0, 0.44611111, 0.29740741]},
        "portraits/rivals/찰스 베인": {"source": "portraits/rivals/찰스 베인_half", "rect": [0.18414453, 0, 0.49856094, 0.33237396]},
        "portraits/rivals/카라엥 갈레송": {"source": "portraits/rivals/카라엥 갈레송_half", "rect": [0.29799297, 0, 0.52101406, 0.34734271]},
        "portraits/rivals/크라켄 사냥꾼 하랄": {"source": "portraits/rivals/크라켄 사냥꾼 하랄_half", "rect": [0.28933056, 5.648e-05, 0.38638889, 0.25759259]},
        "portraits/rivals/크리스토퍼 콘던트": {"source": "portraits/rivals/크리스토퍼 콘던트_half", "rect": [0.28686667, 0, 0.44666667, 0.29777778]},
        "portraits/rivals/클라스 콤판": {"source": "portraits/rivals/클라스 콤판_half", "rect": [0.24791389, 0, 0.48222222, 0.32148148]},
        "portraits/rivals/클라인 헨슬라인": {"source": "portraits/rivals/클라인 헨슬라인_half", "rect": [0.31006094, 0, 0.68132813, 0.45421875]},
        "portraits/rivals/클린턴 앳킨슨": {"source": "portraits/rivals/클린턴 앳킨슨_half", "rect": [0.22033611, 0, 0.49527778, 0.33018519]},
        "portraits/rivals/토머스 튜": {"source": "portraits/rivals/토머스 튜_half", "rect": [0.32241389, 0, 0.41722222, 0.27814815]},
        "portraits/rivals/페르낭 멘드스 핀투": {"source": "portraits/rivals/페르낭 멘드스 핀투_half", "rect": [0.01395517, -0.05600284, 0.74207891, 0.49471927]},
        "portraits/rivals/폭풍 부르는 탕칭": {"source": "portraits/rivals/폭풍 부르는 탕칭_half", "rect": [0.34040625, 0, 0.4399875, 0.293325]},
        "portraits/rivals/피터 이스턴": {"source": "portraits/rivals/피터 이스턴_half", "rect": [0.3339118, 0.17145, 0.51773348, 0.34515565]},
        "portraits/rivals/하산 베네치아노": {"source": "portraits/rivals/하산 베네치아노_half", "rect": [0.32464722, 0, 0.41805556, 0.2787037]},
        "portraits/rivals/하프 켜는 엘레니": {"source": "portraits/rivals/하프 켜는 엘레니_half", "rect": [0.28411094, 0.00335687, 0.43182813, 0.28788542]},
        "portraits/rivals/해초 수염 바스티앙": {"source": "portraits/rivals/해초 수염 바스티앙_half", "rect": [0.31240313, 0, 0.55034375, 0.36689583]},
        "portraits/rivals/향유고래 아미나": {"source": "portraits/rivals/향유고래 아미나_half", "rect": [0.26150278, 0.00138657, 0.48194444, 0.3212963]},
        "portraits/rivals/허풍쟁이 코너": {"source": "portraits/rivals/허풍쟁이 코너_half", "rect": [0.22158889, 0, 0.41972222, 0.27981481]},
        "portraits/rivals/헨리 메인웨어링": {"source": "portraits/rivals/헨리 메인웨어링_half", "rect": [0.24256944, 0, 0.42611111, 0.28407407]},
        "portraits/rivals/헨리 제닝스": {"source": "portraits/rivals/헨리 제닝스_half", "rect": [0.06488243, 0.04961951, 0.68858953, 0.45905969]},
        "portraits/rivals/홍적진": {"source": "portraits/rivals/홍적진_half", "rect": [0.1799625, 0, 0.552975, 0.36865]},
        "portraits/rivals/황금 가면 카탈리나": {"source": "portraits/rivals/황금 가면 카탈리나_half", "rect": [0.2754, 0, 0.455, 0.30333333]},
        "portraits/rivals/흑십자의 파올라": {"source": "portraits/rivals/흑십자의 파올라_half", "rect": [0.29186389, 0.00024745, 0.46972222, 0.31314815]},
        // 투명 라이벌 얼굴 끝
        'portraits/history/br_gwanghae_king': { source: 'portraits/history/br_gwanghae_king_half', rect: [0.085525, 0, 0.7, 0.466666667] },
        'portraits/history/ot_suleyman': { source: 'portraits/history/ot_suleyman_half', rect: [0.26115, 0, 0.56, 0.373333333] },
        'maid-styles/africa/8': { rect: [0.143555, 0.033203, 0.856445, 0.856445] },
        'maid-styles/africa/10': { rect: [0.141602, 0.033203, 0.858398, 0.858398] },
        'maid-styles/africa/12': { rect: [0.032091, 0.027344, 0.870117, 0.870117] },
        'maid-styles/japan/1': { rect: [0.18491, 0.068359, 0.78418, 0.78418] },
        'maid-styles/japan/2': { rect: [0.074834, 0.052734, 0.817383, 0.817383] },
        'maid-styles/japan/3': { rect: [0.131137, 0.054688, 0.813477, 0.813477] },
        'maid-styles/japan/4': { rect: [0.122022, 0.054688, 0.816406, 0.816406] },
        'maid-styles/japan/5': { rect: [0.147848, 0.054688, 0.814453, 0.814453] },
        'maid-styles/japan/6': { rect: [0.18457, 0.053711, 0.81543, 0.81543] },
        'maid-styles/japan/7': { rect: [0.04822, 0.035156, 0.849609, 0.849609] },
        'maid-styles/japan/8': { rect: [0.083916, 0.032227, 0.855469, 0.855469] },
        'maid-styles/japan/9': { rect: [0.07062, 0.035156, 0.849609, 0.849609] },
        'maid-styles/native/1': { rect: [0.129883, 0.025391, 0.870117, 0.870117] },
        'maid-styles/native/6': { rect: [0.069147, 0.036133, 0.847656, 0.847656] }
      }
    },
    dialogue: {           // 대화 인물 2.5D 리그 (js/art/portrait_rig.js)
      breath: 1.0,        // 호흡에 따른 상체 움직임
      sway: 1.0,          // 듣고 있을 때의 고개·몸 기울기
      talk: 1.0,          // 말할 때의 고개 반응
      blinkMin: 2800,     // 눈을 감았다 뜨기까지 가장 짧은 틈 (ms)
      blinkMax: 6200      // 가장 긴 틈 (ms)
    },
    stand: {              // 대화창 위에 서는 인물 (js/ui/ui.js dialogShell) — 무대 1600×900 기준 px
      top: 60,            // 그림 꼭대기가 내려올 수 있는 가장 높은 곳 (HUD 54px 아래)
      sink: 6,            // 그림 아랫단이 대화창 윗변 아래로 들어가는 깊이 (발밑이 떠 보이지 않게)
      aspect: 0.6667,     // 무릎상 가로÷세로 (1024×1536)
      minH: 360, maxH: 640, // 무릎상 높이 범위
      fitMax: 1.2,        // 두 사람이 마주 설 때 머리끝을 맞추려고 키울 수 있는 배수 (그림마다 머리 위 빈칸이 다르다 — 기본 제독 그림은 13%)
      // 아르슬란처럼 정수리 위에 여유를 조금 남긴다. 원화에서 확인한 투명한 윗부분만 덜어 낸다.
      heroTrim: {
        player_half: .124, player_half_old: .033, player_half_elderly: .120,
        player_half_navigator_white: .033, player_half_navigator_white_old: .033, player_half_navigator_white_elderly: .027,
        player_half_army_officer: .025, player_half_army_officer_old: .021, player_half_army_officer_elderly: .023,
        player_half_blackcoat_captain: .023, player_half_blackcoat_captain_old: .021, player_half_blackcoat_captain_elderly: .023,
        player_half_casanova: .022, player_half_casanova_old: .035, player_half_casanova_elderly: .023,
        player_half_ganghui_old: .035,
        player_half_muscle_swordsman: .027, player_half_muscle_swordsman_old: .027, player_half_muscle_swordsman_elderly: .029,
        player_half_noble_scholar: .033, player_half_noble_scholar_old: .033, player_half_noble_scholar_elderly: .023,
        player_half_sky_adventurer: .025, player_half_sky_adventurer_old: .021, player_half_sky_adventurer_elderly: .021
      },
      heroTrimLeft: { player_half: .10, player_half_elderly: .10 }, // 기본 제독의 오른쪽 망토 끝을 보존
      // 초상 위치 검토 1~20번만: 실제 원화 아랫단. 투명한 밑 여백을 키·발밑 계산에서 뺀다.
      frameBottom: {
        'portraits/history/alvarado_half': 1202 / 1536,
        'portraits/history/azambuja_half': 1202 / 1536,
        'portraits/history/bernal_half': 1202 / 1536,
        'portraits/history/caramansa_half': 1202 / 1536,
        'portraits/history/fsousa_half': 1202 / 1536,
        'portraits/history/gaeta_half': 1202 / 1536,
        'portraits/history/jcsousa_half': 1202 / 1536,
        'portraits/history/kongo_afonso_half': 1202 / 1536,
        'portraits/history/kongo_nkuwu_half': 1202 / 1536,
        'portraits/history/kongo_nsaku_half': 1202 / 1536,
        'portraits/history/kongo_nsaku_envoy_half': 1202 / 1536,
        'portraits/history/kongo_priest_half': 1202 / 1536,
        'portraits/history/kongo_soyo_half': 1202 / 1536,
        'portraits/history/mina_elder_half': 1202 / 1536,
        'portraits/history/mina_factor_half': 1202 / 1536,
        'portraits/history/mowgli_ape_half': 1218 / 1536,
        'portraits/history/narvaez_half': 1202 / 1536,
        'portraits/history/nzinga_imb_half': 1202 / 1536,
        'portraits/history/nzinga_wic_half': 1202 / 1536,
        'portraits/history/salvador_sa_half': 1202 / 1536
      },
      bustW: 260, bustH: 260, // 무릎상이 없는 사람의 흉상 크기
      soloCity: true      // 혼자 말하는 사람(집사·상인·여관 주인…)은 도시 안에서만 대화창 가운데에 세운다 (바다에서는 예전 흉상 창)
    },
    battleView: {
      min: 0.45, max: 2.6, close: 2.2, zoomEase: 10,
      anchor: [800, 560], free: [350, 100, 1220, 790], pad: 150, label: 0.92,
      cull: 1.8, labelGap: 32, chartSize: 288, chartGrid: 96, chartRows: 16,
      combatMax: 1.35, combatPad: 28, combatHull: [0.75, 1.35, 0.65] // 교전 보기: 선체 옆·돛 위·이름표 아래 여유
    },
    battleOrders: { // 해전 명령판의 폭, 가운데 단추 비율, 나침반 그림 크기
      width: 336, latinWidth: 412, hubPercent: 28, roseSize: 48,
      chart: 'ui/storyselect/chart-world', rose: 'chart/compass'
    },
    battleGunnery: { // 기함 사거리 안의 장전 게이지 (쉬움·보통)
      loading: '#e7bd72', ready: '#89e5c6', held: '#a9b1b8',
      fill: 0.045, progressFill: 0.085, weakFill: 0.018,
      edge: 0.46, line: 1.5, gauge: 3, dash: [7, 7], inner: 115
    },
    battle: {             // 해전 (px·초 단위 — 해전 화면 1px ≈ 선체 길이의 1/120)
      accel: 1.6,         // 속력이 붙는 시간 (초)
      decel: 2.4,         // 속력이 줄어드는 시간 (초)
      lateral: 0.45,      // 옆 미끄러짐이 37%로 줄어드는 시간 (초)
      day: 3.0,           // 물보라의 '하루' = 3초 (바다 장면의 항적·물보라 수치를 그대로 쓰기 위한 환산)
      ref: 105,           // 물보라 세기 기준 속력 (px/하루 — 보통 배 속력 35px/초)
      wakeSpacing: 5,     // 항적 점 간격 (px)
      fastWakeDrawPoints: 24, chartDrawEvery: 2,
      ghost: { minHalf: 24, padding: 1.1, tint: 'rgba(96,214,188,0.5)', alpha: 0.72, pulse: 0.08, pulseSpeed: 1.6, glow: 0.14, sail: '#8fbcae', flag: '#5c7f74' }   // 유령 보선의 빛·투명도 (전투 규칙과 별도)
    },
    impact: {             // 해전의 타격감 (초·px) — 히트스톱(잠깐 멈춤)·화면 흔들림·번쩍임·백병전 넉백. 설정 「화면 흔들림·번쩍임」을 끄면 흔들림과 번쩍임만 빠진다
      hitstop: 0.07,      // 우리 포탄이 적선에 맞았을 때 멈춤 (피해가 크면 최대 1.8배)
      hitstopTaken: 0.05, // 우리 배가 맞았을 때
      hitstopSink: 0.3,   // 배가 부서져 가라앉을 때·백병전으로 빼앗을 때
      hitstopRam: 0.12,   // 들이받았을 때
      hitstopCool: 0.12,  // 한 번 멈춘 뒤 다음 멈춤까지 쉬는 틈 (한 현측의 포탄이 연달아 맞아도 한 번만)
      shakeFire: 1.5,     // 우리 배가 한 현측을 쏠 때 (반동)
      shakeHit: 5,        // 적선에 맞았을 때
      shakeTaken: 8,      // 우리 배가 맞았을 때
      shakeSink: 16,      // 침몰·나포
      shakeClash: 11,     // 백병전이 시작될 때 (배끼리 부딪힘)
      shakeRound: 5,      // 백병전 한 판마다
      shakeDecay: 9,      // 흔들림이 줄어드는 빠르기 (1/초)
      flashFire: 0.04,    // 번쩍임 세기 (0~1, 화면 전체)
      flashHit: 0.1,
      flashTaken: 0.16,   // 우리 배가 맞으면 붉은빛
      flashSink: 0.42,
      flashClash: 0.32,
      flashRound: 0.12,
      flashDecay: 9,
      shipFlash: 0.12,    // 맞은 배가 하얗게 번쩍이는 시간 (초)
      recoil: 4,          // 맞은 배가 포탄 방향으로 밀리는 거리 (px, 보이는 흔들림)
      knock: 14,          // 백병전 한 판마다 밀린 쪽이 물러나는 거리 (px)
      knockApart: 34,     // 백병전이 끝나고 두 배가 떨어지는 속력 (px/초)
      roundDelay: 0.26,   // 백병전 한 판을 보여 주는 시간 (초)
      numbers: true,      // 피해 숫자 (포탄이 선체에 준 피해 −N, 쓰러진 선원 수) — 한 현측의 포탄은 한 숫자로 합친다
      debris: 12,         // 명중 때 튀는 나뭇조각 수
      sparks: 9,          // 명중 때 튀는 불티 수
      ballArc: 24,        // 포탄이 날아가는 궤적의 높이 (px)
      zoomHit: 0.015,     // 큰 명중 때 화면이 살짝 다가오는 정도 (배율)
      zoomSink: 0.05,     // 침몰·나포 때
      burnAt: 0.55,       // 내구가 이만큼 아래로 떨어진 배는 검은 연기를 뿜는다
      fireAt: 0.3         // 이만큼 아래면 불길이 보인다
    },
    dragonFire: { muzzleForward: 0.58, muzzleHeight: 0.13, ballRadius: 13, tailLength: 42, burnEmit: 0.24, burnRadius: 10, burnSmoke: 9 },
    waterImpact: { sprayLife: 1.3, sprayHeight: 155, sprayWidth: 85, sprayJets: 22, sprayDrops: 64,
      scale: 1.15, maxScale: 1.9, shakeK: 1.25, mistAlpha: 0.38, rays: 15, max: 36 },
    ghostShip: { alpha: 0.88, depth: 1.5, waterline: 0.08, sailTint: '#8eb9aa', filter: 'grayscale(1) sepia(0.4) hue-rotate(90deg)', mist: 0.22, drains: 14 },
    cannonImpact: {        // 포의 실제 성능은 base.js, 아래 값은 그림에만 쓴다.
      maxFx: 650, busyFx: 380, busyBudget: 0.3, fastNumberBlur: 0,
      blastLife: 0.14, flameLife: 0.56, smokeLife: 2.8, smokeRise: 30, smokeGrow: 24,
      blastRadius: 32, flameRadius: 24, smokeRadius: 17, smokePuffs: 4,
      debris: 10, sparks: 12, embers: 5, impactPower: 0.16, maxPower: 1.45,
      muzzleLife: 0.24, muzzleSmokeLife: 1.9, muzzleSmokeRadius: 15,
      muzzle: { length: 38, width: 11, coreEnd: 0.32, opacity: 0.78 },
      broadsideWave: { life: 1.35, reach: 41, opacity: 0.38, clouds: 6, onset: 0.18, rise: 28 },
      numberLife: 1.65, numberMerge: 0.38, numberMaxHits: 16, numberPop: 0.2,
      dodge: { life: 1, size: 22, height: 0.78, clearance: 0.42, color: '170,235,246' },
      numberRise: 46, numberSize: 34, numberMaxSize: 54, numberHeavy: 0.16,
      hitSoundGap: 0.16,
      flameLobes: 9, flameEdges: 19, flameReach: 1.8, flameRoughness: 0.32,
      sprayLife: 1.05, sprayHeight: 100, sprayWidth: 46, sprayJets: 7, sprayDrops: 32,
      flashReach: 2.4, flashHeight: 1.7, fractureLife: 0.55, fractureBranches: 6,
      sparkSpeed: [190, 430], sparkDrag: 4.5, sparkTrail: 0.055,
      textureSize: 96, textureVariants: 3,
      flight: {           // 비행 그림만 조정한다. 포탄의 도착 시각과 피해 판정은 유지한다.
        muzzleOffset: 0.16, stagger: 0.025, maxDelay: 0.22,
        arcPerDistance: 0.075, minArc: 4, maxArc: 44, drag: 0.18,
        radius: 1.12, minPixelRadius: 2.0, shutter: 0.027, maxStreak: 38,
        airTime: 0.12, airSamples: 7, airWidth: 1.3, airWobble: 1.6, airOpacity: 0.22,
        hotUntil: 0.15, pelletSpread: 18, cullPad: 110,
        chain: { halfSpan: 2.05, slack: 0.63, links: 7, turns: 2.25 }, heatWake: { radius: 1.32, length: 5.8, minZoom: 0.44 }
      },
      // 작은 포: 작은 불꽃 / 장포: 가늘고 낮은 탄도 / 산탄포: 넓은 파편 / 중포: 큰 화염과 연기.
      profiles: {
        saker:     { size: 0.68, muzzle: 0.72, smoke: 0.7,  spread: 0.7,  arc: 1.05, ball: 2.8 },
        bsaker:    { size: 0.8,  muzzle: 0.8,  smoke: 0.75, spread: 0.75, arc: 0.9,  ball: 3 },
        culverin:  { size: 0.86, muzzle: 1.05, smoke: 0.8,  spread: 0.48, arc: 0.55, ball: 3 },
        lculverin: { size: 0.98, muzzle: 1.2,  smoke: 0.9,  spread: 0.42, arc: 0.4,  ball: 3.2 },
        perrier:   { size: 1,    muzzle: 1,    smoke: 1,    spread: 0.85, arc: 0.9,  ball: 3.5 },
        pedrero:   { size: 1.05, muzzle: 0.85, smoke: 1.1,  spread: 1.65, arc: 1.1,  ball: 3.8, pellets: 5, stone: true },
        cannon:    { size: 1.3,  muzzle: 1.25, smoke: 1.2,  spread: 1,    arc: 1,    ball: 4.2 },
        bcannon:   { size: 1.4,  muzzle: 1.35, smoke: 1.3,  spread: 1.1,  arc: 0.85, ball: 4.5 },
        demiculverin: { size: 1.15, muzzle: 1.2, smoke: 1.1, spread: 0.6, arc: 0.7, ball: 3.9 },
        demicannon: { size: 1.25, muzzle: 1.3, smoke: 1.26, spread: 0.7, arc: 0.82, ball: 4.5 },
        hcannon:   { size: 1.75, muzzle: 1.65, smoke: 1.65, spread: 1.2,  arc: 1.15, ball: 5.5 },
        carronade: { size: 1.55, muzzle: 1.1,  smoke: 1.5,  spread: 1.7,  arc: 0.75, ball: 5 },
        cheonja:   { size: 1.42, muzzle: 1.5, smoke: 1.35, spread: 0.62, arc: 0.62, ball: 4.8, width: 0.82, recoil: 1.2, warm: '255,171,63' },
        jija:      { size: 1.06, muzzle: 0.98, smoke: 0.92, spread: 1.22, arc: 0.83, ball: 3.8, width: 1.28, warm: '255,199,118' },
        bulrangi:  { size: 0.82, muzzle: 0.85, smoke: 0.7, spread: 0.67, arc: 0.68, ball: 3.1, width: 0.75, recoil: 0.7, flash: 0.78, warm: '255,213,128' },
        hongyi:    { size: 1.62, muzzle: 1.65, smoke: 1.40, spread: 0.73, arc: 0.56, ball: 5.05, width: 0.94, recoil: 1.3, warm: '255,156,55' },
        hojun:     { size: 0.73, muzzle: 0.67, smoke: 0.84, spread: 1.48, arc: 1.02, ball: 3.0, width: 1.4, recoil: 0.76, warm: '255,193,104' },
        oozutsu:   { size: 1.08, muzzle: 1.16, smoke: 1.12, spread: 1.0, arc: 0.92, ball: 3.9, width: 1.12, flash: 1.14, warm: '255,144,66' },
        swahili:   { size: 0.8, muzzle: 0.75, smoke: 0.86, spread: 1.25, arc: 0.9, ball: 3.2, warm: '255,199,107' },
        ottoman:   { size: 1.24, muzzle: 1.3, smoke: 1.22, spread: 0.92, arc: 0.77, ball: 4.3, warm: '255,164,70' },
        gujarat:   { size: 1.05, muzzle: 1.17, smoke: 1.05, spread: 0.78, arc: 0.76, ball: 3.8, warm: '255,175,81' },
        lantaka:   { size: 0.7, muzzle: 0.72, smoke: 0.75, spread: 1.38, arc: 0.86, ball: 2.9, warm: '255,208,127' },
        colonial_falconet: { size: 0.78, muzzle: 0.84, smoke: 0.9, spread: 1.03, arc: 0.87, ball: 3.1, warm: '255,189,95' }
      },
      // 포탄의 궤적·모양과 선체/돛/갑판/화재 연출. 명중과 위력은 base.js의 포탄 자료를 따른다.
      ammoLife: 0.86, impactCluster: { time: 0.20, radius: 52, opacity: 0.27 },
      ammoImpact: { rigHeight: 0.22, rigSpread: 58, deckSpread: 66, hullSpread: 47, blastRadius: 66, blastLift: 48, fireLift: 54,
        hullFlash: 0.46, glow: { hull: 0.65, rig: 0.30, scatter: 0.36, blast: 0.52, ember: 0.72, quick: 0.50 },
        flame: { hull: 0.20, blast: 0.43, ember: 0.60, quick: 0.16 } },
      mastFall: { time: 1.05, length: 0.38, turn: 1.72, drift: 0.32 },
      ammoProfiles: {
        round:     { light: '229,194,147', metal: '#7c7a6d', impact: 'hull', burst: 0.88, rays: 7, fan: 0.92 },
        heavy:     { light: '255,187,112', metal: '#778399', form: 'band', size: 1.34, arc: 0.84, impact: 'hull', burst: 1.38, rays: 10, fan: 1.20, smoke: 1.20 },
        iron:      { light: '194,221,249', metal: '#a2aeb8', size: 1.12, arc: 0.68, impact: 'hull', burst: 1.03, rays: 4, fan: 0.40, pierce: 1.22 },
        explosive: { light: '255,194,88', metal: '#88766a', form: 'shell', fuse: 1, heat: 0.72, wake: 0.48, impact: 'blast', burst: 1.38, rays: 12, smoke: 1.35, life: 1.08 },
        janggun:   { light: '249,220,158', form: 'dart', arc: 0.65, impact: 'hull', burst: 0.93, rays: 5, fan: 0.46, pierce: 1.48 },
        bar:       { light: '231,221,166', form: 'bar', arc: 1.08, impact: 'rig', burst: 0.88, fan: 0.62, rays: 4, ribbon: 1.35 },
        chain:     { light: '198,227,239', form: 'chain', arc: 1.15, impact: 'rig', burst: 1.16, fan: 1.35, rays: 7, ribbon: 1.24, life: 1.02 },
        star:      { light: '241,222,190', form: 'star', arc: 1.07, impact: 'rig', burst: 0.98, fan: 1.58, rays: 6, ribbon: 0.67 },
        grape:     { light: '240,175,108', pellets: 6, pelletSize: 0.57, spread: 1.12, impact: 'scatter', burst: 1.09, fan: 0.85 },
        canister:  { light: '212,231,216', pellets: 12, pelletSize: 0.31, spread: 1.60, impact: 'scatter', burst: 1.14, fan: 1.18 },
        splinter:  { light: '252,198,139', pellets: 5, form: 'splinters', spread: 0.93, impact: 'scatter', burst: 0.95, fan: 0.78 },
        joran:     { light: '232,207,158', pellets: 7, pelletSize: 0.44, spread: 0.82, impact: 'scatter', burst: 0.98, fan: 0.52 },
        buckshot:  { light: '244,227,204', pellets: 10, pelletSize: 0.24, spread: 1.83, impact: 'scatter', burst: 0.91, fan: 1.56 },
        heated:    { light: '255,126,42', metal: '#bd5725', heat: 1.25, wake: 0.79, arc: 0.90, impact: 'ember', burst: 1.01, rays: 7, burnFlame: 1.16, fireSpots: 1 },
        carcass:   { light: '253,103,50', form: 'carcass', fuse: 3, heat: 1.10, wake: 1.20, arc: 1.18, impact: 'ember', burst: 1.19, rays: 10, burnFlame: 1.42, fireSpots: 3, smoke: 1.60, life: 1.14 },
        hibiya:    { light: '255,160,70', form: 'dart', fuse: 1, heat: 1.02, wake: 0.92, arc: 1.10, impact: 'ember', burst: 1.12, fan: 0.56, rays: 6, burnFlame: 1.25, fireSpots: 2, smoke: 1.15 },
        japo:      { light: '255,230,176', metal: '#9b8064', size: 0.78, arc: 0.76, impact: 'quick', burst: 0.67, flash: 0.77, pierce: 0.65, fan: 0.32, rays: 3, life: 0.48 }
      }
    },
    duel: {               // 일기토 스프라이트와 타격감 (js/games/duel.js)
      motion: {
        // 길이는 무대 픽셀, 시간은 밀리초. 걷는 동안에만 이동 거리로 발을 바꾼다.
        walk: { stride: 148, runStride: 210, height: 275, floor: 295, mateHeight: 421, mateFloor: 440,
          storyHeight: 408, storyFloor: 436, mateCellHeight: 444, cycle: 8, stepLift: 4 },
        approach: 300, ready: 500, readyX: -74, settle: 320, idleShift: 2.6,
        leave: 640, exitX: -570, entry: 640, fleeFail: 270, recoilX: -48,
        first: 330, bind: 210, bindX: 38, releaseBlade: 185,
        // 준비·칼을 뻗는 시간·끝 자세·회수 시간의 지역별 배율
        tempo: {
          eu:[1,.95,1,1], kr:[1.09,1.1,1.32,.91], jp:[1.24,.88,1.75,1.13],
          cn:[.91,1.15,1.22,1], is:[1.03,1.25,1.14,.93], in:[1.18,1.2,1.35,1],
          se:[.86,1.1,1,1.14], af:[1.12,1.18,1.4,1.08], am:[1.16,1.35,1.36,1.18]
        },
        rig: { step: .31, dip: .0038, lean: .003, lift: .52, trail: .78, afterglow: 145,
          reach: .29, retreat: .74, edge: 2, flash: .36, rim: .18 },
        // 여성 검객의 모아딛기. 앞발로 거리를 재고 몸을 틀었다가 뒷발로 밀어 낸다.
        gather: { stride: .76, run: .9, cadence: .32, reach: .14, pivot: .47, plant: .68,
          draw: .24, return: .72, tempo: [1.19,.89,.9,1.22], lean: .0018, slip: .43, depth: .36,
          sidestep: .86, arc: .15, strideLift: .32 },
        // 같은 검법을 쓰더라도 앞발을 놓는 거리·뒷발을 빼는 폭·칼을 거두는 박자가 다르다.
        methods: {
          even:  { tempo:[1,1,1,1], stride:1, gather:0, pull:1, coil:.42, advance:0, reach:1, bind:1, brace:1, turn:1 },
          quick: { tempo:[.78,.88,.84,1.03], stride:.84, gather:.22, pull:.54, coil:.23, advance:.12, reach:.65, bind:.55, brace:1.24, turn:.77 },
          heavy: { tempo:[1.18,1.04,1.21,1.1], stride:1.1, gather:.37, pull:1.65, coil:.58, advance:-.09, reach:1.55, bind:1.26, brace:.72, turn:1.22 }
        },
        repeat: { wind:.83, follow:.81, step:.075, pull:.58 },
        // 큰 칼은 정점에서 한 박자 멈춘다. 맞받아친 날은 부딪힌 각도에 따라 다른 쪽으로 튄다.
        cut: { hold:.19, pivot:.053, sidestep:14, weight:.068,
          low:.58, contact:.36, release:.28, slide:.32, rebound:.16, arc:.64, drop:.2 },
        // 두 칼 사이의 시간을 줄인 만큼 두 번째 칼 뒤에 함께 거리를 다시 잰다. 합 전체 시간은 보존한다.
        exchange: { halfGap:130, first:.89, answer:.48, swing:.85, openingEnd:.54,
          replyEnd:.87, stay:.32, close:34, deflect:.55, stepBack:12, release:.6 },
        sound: { murmur:.63, indoor:.84, field:.35, rise:.32, duck:.47, cheerGap:930,
          voice:.88, effort:1.07, tired:.92, variation:[.93,1.03,.99], metal:1.16,
          steel:1.13, air:.96, floor:.64, slam:.61, combo:.67, ring:.48, recoil:1.16 },
        injury: { hp: [.75,.5,.25], breath: [1.35,2.2,3.5,5.1], heave: [.002,.008,.016,.029],
          stoop: [0,.018,.04,.074], sink: [0,.012,.035,.054], wound: [0,.63,.8,.92], size: .125,
          marks: [[.25,.12,-.47],[-.43,-.31,.61],[.04,.87,.18]] },
        feint: 390, feintX: -86, pursuit: 245, pursuitX: 58, turn: 180,
        whiff: 260, whiffX: 106, recover: 280, resist: 360, dazed: 510,
        lure: 440, lureX: -45, trip: 730, staggerX: 32,
        seize: 300, seizeX: 144, lock: 290, bound: 620, release: 360,
        parley: 920, listen: 600, offerX: 27, yield: 750, bluff: 690, roar: 700,
        secretDraw: 200, secretThrow: 150, secretRecover: 260,
        flourish: 340, victory: 800, cutin: 900, announce: 350,
        reactionMs: [170, 220, 305],        // 불리한 수로 적중 · 같은 수 · 유리한 수
        hitEase: [0.66, 1, 1.55],
        recoilScale: [0.64, 1, 1],         // 밀리는 거리. 유리한 수는 강한 반동 표를 쓴다
        wind: { slash: 0.44, thrust: 0.63, bash: 0.34, rise: 0.52 },
        swingEase: { slash: 1.2, thrust: 1.45, bash: 1.52, rise: 1.18 },
        stepIn: { slash:.29, thrust:.18, bash:.37, rise:.21 },
        extend: { slash:.73, thrust:.56, bash:.77, rise:.64 },
        comboTempo: .76, link: .6, followHold: .24, reachLimit: 272,
        followX: { slash: 9, thrust: 4, bash: 6, rise: 11 },
        swingLift: { slash: 3, thrust: 0, bash: 6, rise: 8 },
        guardMs: 145, pullBack: 0.38, lowGuard: .09,
        fx: { seize: [60,60,75,80,85,90,100,110], parley: [65,75,80,85,90,95,100,110],
          sidestep: [28,32,34,38,40,44,50,55], voiceScale: 0.63, slipScale: 0.73,
          voiceX: 103, voiceY: 0.76, windX: 32, windY: 0.46, knotY: 0.44, knotScale: 0.96 }
      },
      arena: { overscan: 1.035, push: .142, drift: .135, ease: 6, depth: .5, sway: .007,
        ground:.86, bridge:.772, sag:.045, span:.336, plankShadow: 3,
        dust: 36, leaves: 15, sun: .27, shadow: .24, cast: .32, reflection: .14, lamp: .24 },
      shadow: { spriteRadius: 74, fallbackRadius: 53, depth: 13, opacity: 0.9, y: 3, downSpread: 1.45 }, // 발의 지면 접촉 그림자
      impact: {
        hitstop:  { light: 45, adv: 60, heavy: 90, comboHit: 35, comboEnd: 110, ko: 140, koMe: 100, block: 30, parry: 70 }, // ms
        fastHitstop: 0.6,                       // 빠르게 모드에서 히트스톱 배율 (다른 시간은 기존처럼 0.5)
        slowmo:   { scale: 0.35, ms: 280, zoom: 0.02 },   // 강적 처치 때만
        timing: {                               // ms — 준비(읽히게) · 휘두름(빠르게) · 이어짐 · 회수
          slash:  { wind: 235, swing: 146, follow: 125, recover: 193 },
          thrust: { wind: 218, swing: 119, follow: 112, recover: 195 },
          bash:   { wind: 275, swing: 166, follow: 139, recover: 210, peakHold: 56 },
          windPull: 12                          // 준비 때 뒤로 당기는 거리(px)
        },
        shake:    { light: 3, adv: 4, heavy: 7, ko: 11, koMe: 4, block: 1.5, parry: 5, taken: 4, comboHit: 2, max: 12, freq: 28, damp: 18 }, // px · Hz · 1/초
        knock: {                                // [보통, 강, 처치] px — 방향은 공격자 face
          slash:  { dx: [10, 26, 40], dy: [0, 0, -4],  rot: 0.07 },
          thrust: { dx: [14, 34, 50], dy: [0, 0, 0],   rot: -0.04, fold: 0.03 },
          bash:   { dx: [6, 14, 24],  dy: [5, 8, 0],   rot: 0.03, squash: 0.08 },
          rise:   { dx: [18, 30, 46], dy: [-10, -14, -18], rot: 0.09 },   // 올려베기 (3연격 3타)
          fastPart: 0.7, fastMs: 60, slideMs: 220, returnMs: 260   // 밀림의 70%를 60ms에, 나머지는 미끄러지며 220ms
        },
        recoil:   { armor: 6, block: 8, parried: 26, parriedMs: 320, defBlock: 4 },  // 공격자·방어자 반동 px
        flash:    { whiteMs: 40, fadeMs: 120, me: '255,214,204', foe: '255,255,255', outline: 2, screenMinGap: 330,
                    screenCrit: 0.18, screenParry: 0.18, screenComboEnd: 0.22, screenKo: 0.3, vignetteTaken: 0.22, vignetteKoMe: 0.45 },
        contact:  { slash: 0.60, thrust: 0.50, bash: 0.80, rise: 0.66, jitter: 6 },   // 맞는 높이 (대기 키에 대한 비율, 발에서 위로)
        gapAfter: { block: 220, parry: 160 },  // 받아치기 전 대기(ms)
        streak:   { on: false, n: 3 },         // 선택: 같은 쪽이 n합 연속 명중하면 n번째를 heavy로
        fastMotion: 0.58, minStopGap: 120,
        finish: { braceMs: 160, flyMs: 260, lift: 9, landingShake: 4, rivalPower: 1.1 },
        soundGap: 80, fxCap: 300
      },
      spriteSize: 230,    // 256px 셀을 화면에 그리는 크기
      stature: { standard:225, retain:.18, giants:{ minotaur:265, troll:260, yeti:258, werewolf:244 } },
      idleFrame: 0,       // 대기할 때 행동 줄의 안정된 전투 자세 한 장을 쓴다(프레임 순환은 고개가 까닥여 보임)
      breathRate: 1.35,   // 대기 호흡 속도(rad/초, 한 번 약 4.7초)
      breathScale: 0.0018,// 발을 고정한 채 몸이 숨에 따라 아주 조금 늘어나는 정도
      shakeX: 10,         // 흔들림 가로 최대 거리(px, shakeT=1)
      shakeY: 6,          // 흔들림 세로 최대 거리
      shakeHit: 0.25,     // 보통 명중 때 더하는 흔들림
      shakeBig: 0.6,      // 치명타·큰 공격
      shakeDecay: 2.5,    // 흔들림이 줄어드는 빠르기(1/초)
      flashHit: 0.10,     // 적 명중 때 화면 번쩍임
      flashTaken: 0.16,   // 아군 피격 때 붉은 번쩍임
      flashBig: 0.25,     // 큰 공격의 번쩍임 하한
      flashDecay: 6,      // 번쩍임이 줄어드는 빠르기(1/초)
      hitMs: 220,         // 보통 피격: 발을 딛고 잠깐 움찔한 뒤 복귀
      hitLean: 0.045,     // 피격 순간 상체가 뒤로 젖혀지는 정도
      downMs: [100, 380, 500, 280], // 마지막 타격 → 무릎 굽힘 → 천천히 넘어짐 → 바닥에서 멈춤
      downAngle: 1.45,    // 주저앉은 몸이 뒤로 기우는 각도(rad)
      downNarrow: 0.3,    // 옆으로 누우면서 굽힌 다리를 펴는 폭
      downSink: 0.18,     // 무릎을 굽힐 때 몸이 낮아지는 비율
      downKnee: 0.36,     // 충격에서 무릎 자세로 바뀌는 지점
      downRest: 0.26,     // 다리가 펴지는 순간부터 누운 자세로 기울인다
      restTilt: 0.58,     // 누운 자세에서 상체가 들린 최대 각도(rad)
      downHoldMs: 280,    // 결과창을 닫기 전 바닥에 누운 자세를 보여 주는 시간
      knockback: 8,       // 보통 피격자가 살짝 밀리는 거리(px)
      downKnockback: 20,  // 마지막 일격의 반동
      knockReturnMs: 260, // 제자리로 돌아오기 시작하는 때
      hitParticles: 10,   // 명중점에서 튀는 작은 파편 수
      particleLife: 0.42  // 파편이 남는 시간(초)
    },
    ride: {               // 배가 보이는 파도를 탄다 (js/world/waves.js — 셰이더와 같은 파도 식으로 선체 위 다섯 점의 높이를 잰다)
      on: true,           // 끄면 예전처럼 사인 곡선으로만 흔들린다
      sea: { roll: 0.28, pitch: 0.18, heave: 1.10, chop: 0.06 },       // 항해 지도: 긴 너울의 오르내림을 살리고 잔물결의 떨림은 줄인다
      battle: { roll: 0.93, pitch: 0.66, heave: 0.33, chop: 0.23 },   // 해전 바다 (chop = 배 가운데 한 점의 잔물결 기울기를 섞는 비율 — 긴 너울의 느린 흔들림 위의 잔 흔들림)
      follow: 0.9,        // 따르는 배는 제 자리의 파도를 탄다 (1 = 기함과 같은 세기)
      storm: 1.6,         // 폭풍이면 이만큼 더
      maxRoll: 0.22, maxPitch: 0.09, maxHeave: 0.05,
      rollW: 1.65, rollZ: 0.48,    // 좌우: 큰 물결을 천천히 따라가고 과한 되흔들림은 누른다
      pitchW: 2.15, pitchZ: 0.65,  // 앞뒤: 잔물결보다 선체 전체가 받는 너울을 따른다
      heaveW: 1.8, heaveZ: 0.70,   // 오르내림
      slam: 0.10,         // 선수가 파도에 박히는 판정 (앞뒤 기울기가 내려가는 빠르기, /초) — 넘으면 선수 물보라가 크게 튄다
      slamCool: 0.7,      // 물보라 뒤 쉬는 시간 (초)
      slamSpray: 1.28,    // 파도를 찍을 때는 짧고 시원하게 크게 튄다
      luffFrom: 2.25, luffTo: 2.7, // 겉바람이 선수에서 이 각(rad, 뒤=0·정면=π) 사이로 들어오면 돛이 펄럭이기 시작해 다 펄럭인다
      rigRate: 1.6,       // 활대·삼각돛이 바람을 따라 돌아가는 빠르기 (1/초)
      windScale: 1.6,     // 참바람 세기(0~1)를 배 속력과 같은 척도로 (겉바람 = 참바람×이 값 − 배 속력/기준 속력)
      flag: 1.0           // 돛대 위 긴 깃발 크기 (0이면 없음)
    },
    spray: {
      bow: 1.08,          // 선수 물보라 — 항적보다 강하게, 배에 붙여 과장한다
      side: 0.72,         // 선측 물살(접촉 포말)
      stern: 0.72,        // 선미 거품
      turn: 0.94,         // 선회 때 바깥쪽 물보라
      maxParticles: 700,
      size: 0.84          // 물방울은 키우되 수명·궤적으로 덩어리화를 피한다
    }
  };
  // 뱃머리 물보라와 모항 배웅 갈매기 (js/scenes/voyagefx.js)
  G.FX.voyage = {
    spray: true,         // 배가 속력을 낼 때 선수 양옆 물보라
    accelFrom: 0.35,     // 이 가속(°/일²)부터 보이기 시작해 (출발할 때 약 2.5, 순풍으로 돌 때 0.5~1)
    accelFull: 1.8,      // 이 가속에서 가장 세다
    burstFrom: 0.47,
    burstCool: 0.82,
    plume:{ life:.86, mist:15, droplets:50, gravity:8.8, height:1.47, drift:1.46, opacity:.97,
      carry:.83, drag:4.1, wind:.62, ringLife:.24, ringSize:.054, ringAlpha:.68 },
    cut:{ from:.12, gap:[.18,.074], strength:[.34,.69], mist:4, droplets:12,
      crestRate:3.2, crestLift:.078, crestOpacity:.95, hitFrom:.14, hitFull:.36, hitGain:.64,
      hitSeconds:.24, fanLift:.095, fanSpread:.13 },
    sendoffMonths: 3,    // 모항 출항 배웅: 지난번 모항 출항에서 이만큼(달)이 지나야 (처음 출항 포함)
    gulls: 9,            // 배웅하는 갈매기 수
    gullFrameMs: 95,     // 날갯짓 한 프레임 (그림 설명: 85~110ms)
    gullSize: 0.62,      // 갈매기 한 마리 = 배 그림 길이 × 이 값 (가까이 올수록 커진다)
    sendoffSec: 7.5,     // 배웅이 이어지는 시간(초)
    title: true          // 「모항 ○○을 떠나다」 글귀
  };
  // 양피지 해도: 실제 탐사한 범위만 단계별로 드러낸다.
  G.FX.chart = {
    miniRows: 12, // 작은 해도의 지형 계산을 나눌 줄 수
    detailRows: 6, detailDelayMs: 90, // 큰 해도를 선명하게 그릴 때 한 번에 처리할 줄 수와 이동 뒤 대기 시간
    backupWidth: 360, backupPad: .15, // 지도 장치가 없을 때 쓸 해안 그림의 너비와 여유 폭
    viewPadding: 4, viewMinSpan: 48,
    mooredShip: { radius: 18, tip: 7, ink: '#152d52', paper: '#fff1d4', focusSpan: 12 },
    city: {
      radii: [0, 3.4, 4.7, 6], miniScale: .8, minHit: 9, hitPadding: 3,
      zoom: { span: 90, power: .15, min: .78, max: 1.15 },
      paper: '#fff1d4', ink: '#30241c', other: '#69605a', pirate: '#292832', auto: '#08776d',
      outline: 1.2, inlandOutline: 1.7, capitalDot: .34, glyphSize: .43, glyphWidth: 1.35, ringGap: 2.5,
      // 양피지 위에서 가까운 나라끼리도 잘 구분되도록 해도용 색을 둔다.
      nations: [
        ['#126c67', '포르투갈'], ['#9b640c', '에스파냐', '카스티야'], ['#a52146', '잉글랜드', '영국'],
        ['#d05715', '네덜란드', '네덜란드 동인도 회사'], ['#3e651e', '오스만 제국'], ['#7850a1', '조선', '대한제국'],
        ['#2654a6', '프랑스'], ['#9f3321', '중국', '명', '청', '중화민국'], ['#526472', '일본']
      ]
    },
    wear: { foldAlpha: .07, foldLight: .16, foldWidth: 3, edgeStep: 8, edgeDepth: 7,
      backing: '#665038', edgeInk: 'rgba(86,54,25,.55)', tearLength: 38, tearWidth: 3, dripLength: 25, inkAlpha: .19 },
    paper: [226, 208, 163], land: [211, 190, 139], sea: [143, 170, 162], ink: [105, 78, 42], river: [79, 129, 139],
    grain: 5, stain: 20, fineCoast: 0.2, riverWidth: 0.7, relief: 24, edgeFade: 12, edgeRagged: 6,
    detailMinStep: 0.3, detailGap: 28, mountainSize: 7, mountainFrom: 0.56, treeSize: 4,
    mountainInk: 'rgba(91,66,37,.68)', forestInk: 'rgba(61,91,58,.50)', gridInk: 'rgba(100,72,39,.18)', rhumbInk: 'rgba(103,72,37,.12)',
    terrainColors: [[143,170,162], [173,183,128], [191,187,131], [133,158,113], [114,147,105], [218,193,133], [170,154,119], [220,219,198], [181,186,164], [230,230,211]],
    motifs: ['kraken', 'dragon', 'compass', 'edge', 'eldorado', 'sevencities', 'fountain', 'magnetic', 'maelstrom', 'whaleisland', 'roclegend', 'presterjohn', 'treasureisle', 'ghostship'],
    motifGrid: { lon: -165, lat: -60, cols: 9, rows: 5, lonStep: 40, latStep: 30 },
    motifMinCanvas: 500, motifWorldSize: 20, motifMinSize: 115, motifMaxSize: 250, motifAlpha: 0.48
  };
  // 조류 무리: 4열×2행 시트, 각 개체가 다른 간격·날갯짓으로 지나간다.
  G.FX.birds = { count: 8, duration: 8, stagger: 1.2, spacing: 62, size: 100,
    countById: { phoenixw: 1, phoenix: 1, flamingo: 32, crane: 24, bncrane: 24, stork: 24, mallard: 24,
      sacredibis: 24, ploverbird: 24, albatross: 16, frigatebird: 16, snowyowl: 16 },
    runCount: [1, 2], largeColumns: 6,
    frameMs: 105, travel: 1000, height: 120, arc: 130, groundOffset: 35, fade: 0.7,
    // 날아오른 뒤 천천히 멀어지는 시간. 달리기·입수의 시간과는 별개다.
    flightDuration: 7, flightStagger: 1, flightTravel: 520, flightRise: 300, flightSpreadX: 1.9,
    flightFade: 1, distantScale: 0.46, glideSway: 9, glideRate: 0.8,
    view: { anchorX: [650, 950], anchorY: [450, 480], ceiling: 124, maxDelta: 0.1, spreadY: 0.55 },
    groundStep: 0.025, groundSteps: 100, groundSpacing: 0.24, surfaceSearch: 2, surfaceAngles: 16,
    coastSearch: 12, coastSearchStep: 0.15, coastBisect: 16, shoreSpacing: 0.07, shoreWalk: 0.45,
    entryWalk: 0.30, entryDive: 0.12, diveHeight: 24, splashSize: 22,
    frameById: { hummingbird: 45, albatross: 150, condor: 155, roc: 160, crane: 135, flamingo: 135 },
    sizeById: { hummingbird: 0.6, vinousbird: 0.65, budgie: 0.7, ploverbird: 0.7, kiwi: 0.75, roc: 1.4, phoenix: 1.3, condor: 1.2, albatross: 1.2 } };
  // 나비·나방: 조류보다 작게, 무리·개체마다 등장과 퇴장 시점을 달리한다.
  G.FX.butterflies = { count: [30, 60], duration: 11, stagger: 2.4, life: [7, 11], size: 32,
    frameMs: 75, height: 110, scale: [0.65, 1.1], flap: [0.7, 1.4], fadeRange: [0.35, 0.85],
    spreadX: [-300, 260], spreadY: [-110, 80], drift: [-12, 24], rise: [16, 25],
    distantScale: 0.68,
    swayX: [12, 30], swayY: [10, 24], frequency: [0.8, 1.7], swayRatio: 0.73, tilt: 0.18 };
  // 그린 스프라이트 시트 (js/art/sprites.js · images/sprites/ — tools/sprite_repack.py 가 만든다)
  // 육상전 동작·화약 연출. 병력·위력·사거리 판정과는 분리한다. 시간은 초, 거리는 전장 px.
  G.FX.landwar = {
    autoMotionRate: 2.6, autoTurnGapMs: 400,
    // 함성 (코덱스 검토판 56cf766). 아군 9개 편성 칸과 지휘부마다 세 녹음에 다른 높이를 주고 적 진영은 조금 낮춘다.
    //   call 개전 때 선창과 응답의 크기 · delay 응답이 겹치는 시각(초) · reply 사기가 오를 때 · far 적 진영 크기 · duck 새 함성이 날 때 앞 소리를 줄이는 비율
    //   quiet 함성 사이 최소 간격(초) · fast 배속일 때 크기 · effort 기합 크기 · answer 개전 때 적이 맞받아 외치기까지(초)
    chorus: { pitch:[.91,1.06,.99,1.08,.94,1.12,.98,1.14,.88,1.02],
      enemyPitch:.93, jitter:.014, call:[1.23,.83,.69], delay:[0,.095,.22],
      reply:[1,.56], far:.76, duck:.26, quiet:1.8, fast:.65, effort:.78, answer:.62 },
    fieldBattle: {
      formSeconds: 8, settleAt: 31, overviewUnits: 12, overviewZoom: .93,
      overviewRate: 4, contact: 31, gunReach: 292, pairCycle: .88,
      // 가로는 진격 방향, 깊이는 전장 안쪽에서 바깥쪽으로 잰다. 시간은 전투 시계 기준.
      front: {
        lens: 780, pitch: .68, center: 264, edge: 78, far: 137, near: 430,   // near: 편성판의 아랫줄(407+)에서 걸어 나올 수 있게 385 → 430
        lane: [151,258,362], ridge: 8, relief: 4, step: .034,
        pace: { inf: 85, cav: 127, gun: 66, art: 0, adm: 91 },
        charge: 290, gallop: 415, dash: 545, gunRun: 143, approach: 1.25,
        frontage: 41, horseWidth: 49, row: 43, reach: 62, turn: 12,
        spacing: 41, depth: 37, yield: .43, brake: 9, slip: 28, part: 20,
        chase: 124, laneWeight: 103, engage: 85, escort: 148, push: 22, knock: 42,
        pushLife: .46, muster: 18, flags: 12, dust: .37, footDust: 6, hoofDust: 11,
        guard: 175, wings: 83, file: 58, spread: 144, arch: 1.22,
        focus: 1.34, pan: 2.3, horizon: 86, parallax: .20, bands: 14,
        // 차례에 맞춘 대형 이동 (js/games/landwarfront.js). 거리는 전장 px, 빠르기는 전투 시계 1초에 가는 px.
        //   stride 한 차례에 다가서는 걸음 · contact 맞닿았을 때 두 대형 사이 · fileGap 같은 길 앞 부대와의 간격 · gunStand 총병이 서는 거리(gunStep은 걸음 비율)
        //   flank 옆에서 붙을 때 비키는 폭 · cavBack 기병이 보병 전선 뒤로 물러나는 거리(보병이 없으면 적과 cavRun만큼) · rear 지휘부 앞에 남기는 거리
        //   wheelLead·wheelArc 부딪친 뒤 지나쳐 크게 도는 폭 · wheelPace 돌아가는 빠르기 · wheelRoom 이만큼 달리면 추진력이 다 찬다
        //   backPace 제 줄로 돌아가는 빠르기 · catchUp 병사가 제자리를 따라잡는 여유 · yield·yieldHeavy 맞은 대형이 밀리는 거리
        //   reload 총병·포병이 다시 재는 시간(실제 초) · reloadBeat 꽂을대를 내리치는 빠르기 · momentum 기병 추진력 표시의 크기·높이
        //   pursuit 앞이 비었거나 서 있는 적을 쫓을 때 걸음 배율 · watch 공격하는 곳으로 화면을 당기는 배율 [1배속, 2배속] (4배속과 흔들림 끔에서는 당기지 않는다)
        //   uTurn 기병이 말머리를 돌리는 반원의 반지름(돌아오는 통로는 그 두 배만큼 옆) · uTurnSteps 반원을 나누는 마디 · wheelTurn 말머리가 도는 빠르기 · uTurnFlip 이만큼 옆을 보면 그림 좌우를 바꾼다 · wheelFile 도는 동안 대열 폭(평소의 배수)
        //   pressReach 맞고 밀려 벌어진 틈이 이 안이면 차례 안에서도 다시 다가붙는다(pressSlack보다 좁으면 그대로) · pressPace 다가붙는 빠르기
        //   boutReach·boutFile 맞닿은 앞줄끼리 겨룬다고 보는 거리(병사 간격의 배수) · bout 겨루는 모습: cycle 한 번 치고 막는 박자(pairCycle의 배수)
        //     spark 맞붙은 두 부대마다 1초에 튀는 불꽃 수 · sparkLife 불꽃 길이 · sparkSize 크기(공격 불꽃의 배수) · sound 쇳소리 간격(실제 초)·level 크기 — 계략을 고르는 동안에는 소리를 내지 않는다
        order: { stride: 92, marchRate: 1.15, contact: 60, fileGap: 34, gunStand: 236, gunStep: .8, flank: 30,
          cavBack: 188, cavRun: 300, rear: 96, wheelLead: 64, wheelArc: 92, wheelPace: 205, wheelRoom: 430, backPace: 150, catchUp: 1.35,
          yield: 9, yieldHeavy: 20, reload: 2.6, reloadBeat: 1.5, momentum: { size: 9, lift: 64 }, pursuit: 1.6, watch: [1.2, 1.1],
          uTurn: 40, uTurnSteps: 7, wheelTurn: 11, uTurnFlip: .34, wheelFile: .6, boutReach: 1.3, boutFile: .85,
          pressReach: 56, pressSlack: 3, pressPace: 46,
          bout: { cycle: 2.1, spark: 1.5, sparkLife: .3, sparkSize: .42, sound: .85, level: .3 } }
      },
      pairGap: 15, pairRows: [0, -17, 14], ambushDelay: .72, ambushOffset: 46,
      launchHeight: 21, launchDistance: 46, launchLife: .79,
      depthScale: [.82, 1.12], duelZoom: 1.19, windWidth: 100, windLift: 35
    },
    // 숨과 화약 연기는 실제 시간으로 움직인다. 화면을 빨리 돌려도 목소리가 몰리지 않게 한다.
    breath: { rest: 3.1, winded: 1.18, settle: 3.9, lift: .019, lean: .017, strain: .94,
      mist: .41, mistReach: 22, mistRise: 12, voiceGap: .64, distant: .71,
      gaps: {landCry: 4.55, landBreath: 2.7, landEffort: 1.45} },
    air: { limit: 30, life: {blast: 2.85, cannon: 2.24, shot: 1.58},
      radius: {blast: 55, cannon: 39, shot: 23}, rise: 112, drift: 33, rain: 1.58,
      merge: 38, mergeTime: .17, bloom: .31, wisps: 6 },
    impact: { hold: .064, gap: .42, recoil: .29, offset: [6, 4], flash: .16,
      shove: [12,28], lift: [2,7], duration: [.25,.36], stop: .24, shards: 13, burst: .44,
      edge: .12, edgeLife: .24, flare: .083, column: 98, streak: 46 },
    captains: { rank: 57, aide: 55, mount: 72, rider: 50, stride: [1,2,3,2],
      saddle: [[-3,38],[-4,39],[-10,44],[-10,39]], colors: ['#68ecff','#f49e74','#ffe289','#a7ed9b','#d3b3ff'],
      emblem: 14, flare: 32, strideBob: 2.5 },
    // 지휘관의 발 위치는 앞줄 한 사람과 공유한다. 이름띠만 실제 시간(초)으로 읽는다.
    officer: { size: 65, activeSize: 78, step: 14, skillLife: 1.55, signLife: 1.18,
      skillSignLife: 1.55, hitLife: .62, auraLife: 1.55, reliefRun: .88, reliefBack: .65,
      reliefGap: 36, reliefSize: 91, zoom: 1.12, zoomLife: 1.45, sortieZoomLife: 2.56,
      windLength: 395, shieldWidth: 38, shieldHeight: 66 },
    powder: { salvoStep: .068, muzzleLife: .49, gunWidth: 63, cannonWidth: 125,
      blastWidth: 139, trail: .18, impactLife: .53, wave: .34, windBlast: 1.14,
      echoAfter: 4, echoVolume: .52, soundGapMs: 100, fastVolume: .65 },
    scenery: {
      // 배경 화폭, 각 풍경의 바라보는 쪽·시야·하늘빛
      width: 2400, height: 818, groundAlpha: .19, cityAlpha: .08,
      // 원화 높이에서 숲·물가·산이 끝나는 비율. 위쪽 뒷줄이 길을 열 때에도 평지에 발이 닿게 한다.
      floorY: 126, skylineHeight: 174, roofMargin: 12,
      groundStart: { grass:.54, forest:.55, jungle:.54, mountain:.56, steppe:.54, desert:.54,
        snow:.56, tundra:.54, ice:.55, hf_dunes:.47, hf_frost:.48, hf_jungle:.46,
        hf_meadow:.42, hf_stone:.33, hf_steppe:.42 },
      focus: [.48,.12,.79,.94,.22], zoom: [1,1.21,1.12,1.32,1.07],
      tint: ['#ffd9850d','#c0dbff19','#f7bd6a28','#31487732','#ff976c26'],
      sun: [155, 835, 670, 310, 880], shine: [.18,.12,.21,.09,.29],
      building: [[918,171,146],[70,168,125],[917,416,127],[70,414,126],[927,174,154]],
      wild: [[114,108,75],[782,93,58],[870,126,92],[260,87,59],[548,102,70]]
    },
    // 부대 그림은 전장별로 보관한다. 최대 확대와 기울임에 필요한 여유만 남긴다.
    render: { frameMiB: 6, headroom: 1.18, scaleSteps: 2, floorBudgetMs: 5 },
    squad: { size: 8, small: 5, miniatures: 4, represented: 3, localScale: .88, foot: 54, ride: 56, gun: 56, gap: 32, rideGap: 33, depth: 20, offset: 15, slope: 3.5,
      gunFront: 10, gunDown: 2, open: 16, stagger: 4, swing: .30, sidestep: .33, salute: 1.2, retreat: 1.7,
      gunPort: [23, 29], shotPort: [19, 32], rise: 9, retreatRange: 158 },
    grid: { worldW: 1392, worldH: 450, x: [593, 426, 259, 92], y: [177, 292, 407], width: 157, height: 111, above: 75,
      speed: [1, 2, 4], opening: .65, skill: .54, impact: .12, end: .55 },
    resolution: 2, attackLife: 0.96, release: 0.30, recoilHold: 0.16, reloadAt: 0.68, recovery: 0.24,
    chargeLife: 1.16, chargeContact: 0.48,
    gunFlight: 0.25, bowFlight: 0.60, cannonFlight: 0.70, volleyGap: 0.055,
    muzzleForward: 34, muzzleHeight: 30, cannonForward: 43, cannonHeight: 20,
    blastLife: 1.65, smokeLife: 2.6, blastRadius: 42, smokeRadius: 18, smokeRise: 43,
    gunFlashLife: 0.12, cannonFlashLife: 0.18, gunFlashRadius: 8, cannonFlashRadius: 19,
    sparkSpeed: [55, 210], sparkLife: [0.4, 0.9], debrisLife: 0.9, debrisGravity: 420, dustLife: 0.8,
    debris: 14, sparks: 18, dustPuffs: 12, maxFx: 210, textureSize: 96,
    infantryGap: 28, artilleryGap: 57, beastGap: 36, gaitBob: 2.4, chargeDustGap: 0.073,
    motion: { footStride: 39, mountStride: 76, stepPhase: .17, rowPhase: .21, stepLift: 1.6,
      stopSpeed: 9, backSpeed: 12, braceAt: .76, braceTilt: .12, stepTilt: .07, runTilt: .15, returnLift: 2,
      meleeHold: .09, meleeFollow: .23, rankFollow: .021, settle: .16, hurtLife: .39, hurtLean: .19,
      advance: { cut: 6, thrust: 10, heavy: 8 }, contactGap: { cut: 34, thrust: 43, heavy: 39 },
      recoil: { gun: 5, cannon: 12, throw: 3 },
      aim: { gun: .24, cannon: .16, bow: .27, throw: .34 },
      // 시간은 전투 시계의 초. 돌격 전 힘 모으기·접촉 유지·받아치기를 같은 시계로 잰다.
      load: .084, heavyLoad: .12, contactHold: .24, counterAt: .18, counterLoad: .105,
      idleCycle: 4.03, readyCycle: 1.73, weightShift: 1.35, backRank: 17, stagger: 8,
      ranks: [3,3], strideMax: 4.1, pushBack: 9,
      fall: { length: .69, mount: .85, scatter: .033, hold: 2.1, fade: 1.5, skid: 13, limit: 104, bend: .79, tilt: 1.525, contactShade: .29 },
      shadow: { lean: .48, rise: .215, opacity: .34, size: 112, cache: 160 },
      guidon: { offset: 46, height: 57, width: 22, wind: 5.1 },
      colors: { me: '#164a77', ally: '#35613f', en: '#a13727', trim: '#eac985' } },
    // 계략과 타격 연출 (js/art/landwarployfx.js, 2026-12-18). 규칙 수치는 G.BALANCE.landwar.ploy.
    //   sheets: Blender로 구운 시트의 [가로 칸, 세로 칸] — 불길 12장 · 물머리 8장 · 바위 2종×8장 · 메달 5개
    //   fire: 한 칸의 불길 수·키(px)·퍼짐, 불화살 수와 나는 시간(초) · flood: 물머리가 달리는 속도(px/초)·줄 폭 대비 크기 · rock: 바위 수·구르는 시간
    //   cut: 계략 이름판이 떠 있는 시간(초)과 메달 크기 · wind: 바람 티끌 수·빠르기 · planGap: 이름판 뒤 계략이 닿기까지(초)
    //   hit: 맞은 부대가 잃은 비율(share) 세 단계에 따라 — stop 순간 멈춤(초) · shake 흔들림 · zoom 화면 당김 · num 숫자 크기. fast는 2배속일 때 멈춤 배율(4배속은 멈추지 않는다)
    //   total: 한 번의 공격이 여러 부대를 쳤을 때 띄우는 합계 숫자 — 맞은 부대 수(units)와 쓰러진 수(min) 이상일 때, 글자 크기는 size[0]에서 per명마다 커져 size[1]까지
    //   rout: 부대가 무너질 때 화면을 당기는 배율·시간(초)과 「격파!」 도장 시간
    //   lite: 그림 효과 「가볍게」(느린 기기)일 때 — 한 칸의 불길 수·불티 묶음·바람 티끌 수. 불빛 번짐과 불길 겹쳐 그리기도 끈다
    ploy: {
      sheets: { fire: [6, 2], wave: [4, 2], rock: [8, 2], marks: [5, 1] },
      fire: { fps: 11, flames: 6, height: 96, spread: 52, glow: 104, embers: 4, arrows: 9, arrowGap: .02, arrowFlight: .42, burst: .75 },
      flood: { fps: 9, speed: 760, band: 128, sweep: .95, land: .55, drops: 22, damPosts: 6, wetAlpha: .8 },
      rock: { count: 4, flight: .8, size: 50, high: 34, bounces: 3 },
      cut: { life: 1.1, size: 96, lead: .45, y: 58 }, wind: { motes: 22, speed: 170, length: 24 },
      lite: { flames: 4, embers: 2, motes: 10 },
      drill: { rods: 7, beat: 1.5, ring: 9, lift: 74, chevron: 9 },   // 차례 사이의 표시 — 장전 꽂을대 수·빠르기·고리 크기와 높이, 기병 추진력 갈매기표 크기
      hit: { share: [.08, .2, .35], stop: [0, .05, .085, .13], shake: [.26, .5, .78, 1], zoom: [0, .012, .022, .036], zoomLife: .2,
        num: [21, 27, 34, 42], spark: 8, fast: .55, gap: .16, total: { units: 2, min: 3, size: [30, 46], per: 14 },
        rout: { zoom: 1.15, life: .9, stamp: 1.45, size: 40 } }
    },
    groundFire: { life: 6.6, radius: 34, limit: 7, overlap: 27, growth: 1.3, fade: 2.4, spread: .24,
      wind: .44, fuel: { grass: .78, steppe: .84, forest: 1.24, jungle: .88, mountain: .63, desert: .34 } },
    terrain: { // 지형 그림 전용. 땅의 시작선·원근·물살·수풀 밀도를 한곳에서 조정한다.
      groundY: 118, resolution: 2, textureSize: 128,
      floor: { horizon: 83, frameBleed: 20, sourceShift: .045, frameBands: 60, minScale: .33, width: 896, fade: 77, opacity: .91,
        trackWidth: .052, relief: .17, clusters: 82, rockSize: [6, 19], tracks: [.17,.50,.84],
        fringe: 24, grain: 6900, ridgeWidth: 105, canopy: 11, shade: .22,
        zone: {grass:'field',steppe:'field',desert:'sand',forest:'temperate',jungle:'rain',
          mountain:'alpine',snow:'north',tundra:'tundra',ice:'south'} },
      stream: { segments: 96, width: [9, 51], foregroundBleed: 28, headFade: 0.06, bank: 16,
        flowSpeed: 0.14, textureSpeed: 32, textureOpacity: 0.55, ripples: 52, stones: 18, reeds: 30, foam: 9 },
      hill: { width: 192, height: 37, tufts: 95, stones: 12 },
      woods: { trees: 12, height: 49, spread: 148, foliage: 24, sway: 3.6, windRate: 1.65, gustRate: 0.63, bendStrips: 14 },
      regions: { // 9개 배경마다 별도 색·식생·지형. 모양과 움직임의 배율이며 전투 규칙은 바꾸지 않는다.
        grass: { course: [0, -15, 18, -12, 34, 80], groundY: 180, name: '초원', tree: 'oak', trees: 0.8, treeHeight: 1, wind: 1, flow: 1, width: 1, bank: 1,
          hill: 'meadow', hillHeight: 0.9, tufts: 1, rocks: 1, reeds: 1, snow: 0,
          colors: { earth: '#6e5940', light: '#a79b6a', grass: '#74734b', leaf: '#626744', dark: '#323c28', water: '#405c59', shallow: '#92a491', rock: '#938979' } },
        steppe: { course: [-8, 20, 52, 36, 6, -30], groundY: 180, name: '초원지대', tree: 'scrub', trees: 0.65, treeHeight: 0.65, wind: 1.45, flow: 0.65, width: 0.8, bank: 1.2,
          hill: 'dry', hillHeight: 0.7, tufts: 1.4, rocks: 0.8, reeds: 0.6, snow: 0,
          colors: { earth: '#80684a', light: '#b9a679', grass: '#9a8a5c', leaf: '#82784f', dark: '#4d4b32', water: '#66705a', shallow: '#a4a68b', rock: '#9f927c' } },
        desert: { course: [35, 28, 4, -22, -8, 40], groundY: 178, name: '사막', tree: 'acacia', trees: 0.45, treeHeight: 0.8, wind: 0.8, flow: 0.55, width: 0.75, bank: 1.4,
          hill: 'dune', hillHeight: 1.1, tufts: 0.08, rocks: 0.45, reeds: 0.15, snow: 0,
          colors: { earth: '#b18c65', light: '#dcc29b', grass: '#baa17b', leaf: '#7c8055', dark: '#6b5942', water: '#577b73', shallow: '#b2b394', rock: '#b7a086' } },
        forest: { course: [12, -38, -6, 35, -30, 15], groundY: 210, name: '숲', tree: 'mixed', trees: 1, treeHeight: 1.18, wind: 0.85, flow: 0.8, width: 0.9, bank: 0.85,
          hill: 'loam', hillHeight: 0.85, tufts: 0.8, rocks: 1, reeds: 0.7, snow: 0,
          colors: { earth: '#675842', light: '#aaa071', grass: '#74734b', leaf: '#626e43', dark: '#303c28', water: '#47594a', shallow: '#929d7b', rock: '#8d8878' } },
        jungle: { course: [28, -40, -55, 35, 62, -10], groundY: 205, name: '밀림', tree: 'tropical', trees: 1, treeHeight: 1.25, wind: 1.15, flow: 0.8, width: 1.15, bank: 1.2,
          hill: 'moss', hillHeight: 0.8, tufts: 1.25, rocks: 1, reeds: 1.2, snow: 0,
          colors: { earth: '#5b503b', light: '#8f9b62', grass: '#526541', leaf: '#456842', dark: '#203d2c', water: '#3d5f4a', shallow: '#879773', rock: '#7a8270' } },
        mountain: { course: [38, 28, 10, -5, -24, -45], groundY: 182, name: '산지', tree: 'fir', trees: 0.8, treeHeight: 1.1, wind: 1.15, flow: 1.6, width: 0.7, bank: 0.7,
          hill: 'scree', hillHeight: 1.1, tufts: 0.3, rocks: 2.6, reeds: 0.25, snow: 0,
          colors: { earth: '#777568', light: '#b2b4a2', grass: '#787f5d', leaf: '#526650', dark: '#323e35', water: '#4b6c70', shallow: '#a0b5ad', rock: '#96998d' } },
        snow: { course: [-35, -25, -9, 12, 31, 50], groundY: 180, name: '눈밭', tree: 'spruce', trees: 0.75, treeHeight: 1.1, wind: 0.75, flow: 0.7, width: 0.8, bank: 1.1,
          hill: 'snow', hillHeight: 0.8, tufts: 0.08, rocks: 0.7, reeds: 0.1, snow: 0.75,
          colors: { earth: '#9faab0', light: '#e6ebea', grass: '#c3cecf', leaf: '#697d72', dark: '#415953', water: '#526f7e', shallow: '#b9d0d6', rock: '#acb8bc' } },
        tundra: { course: [-12, 28, -45, 60, 10, -72, 32], groundY: 180, name: '툰드라', tree: 'dwarf', trees: 0.65, treeHeight: 0.48, wind: 1.35, flow: 0.8, width: 1.05, bank: 1.1,
          hill: 'lichen', hillHeight: 0.55, tufts: 0.8, rocks: 1.6, reeds: 0.45, snow: 0.12,
          colors: { earth: '#716d56', light: '#a8a88c', grass: '#7c7f59', leaf: '#747c58', dark: '#424c3e', water: '#52696d', shallow: '#a4b5af', rock: '#94998e' } },
        ice: { course: [20, 20, -24, -24, 18, 18], groundY: 180, name: '얼음땅', tree: 'bare', trees: 0.35, treeHeight: 0.55, wind: 0.6, flow: 0.5, width: 0.65, bank: 1.3,
          hill: 'ice', hillHeight: 1, tufts: 0, rocks: 1.5, reeds: 0, snow: 1,
          colors: { earth: '#91aab8', light: '#e3eff2', grass: '#b9cfd8', leaf: '#8fa8b1', dark: '#4b6576', water: '#456f86', shallow: '#b7d5df', rock: '#a7c1ce' } }
      }
    }
  };
  G.FX.sprites = {
    party: true,         // 육상 탐험대를 8방향 그림 시트로 (탈것마다 천천히·빨리 두 장 — 시트가 없는 탈것은 코드 그림)
    partyScale: 0.95,    // 탐험대 그림 배율 × G.FX.party.size (시트에서 세 사람 무리의 키가 약 50px)
    partyCycle: 1,       // 걸음 주기 하나에 넘기는 시트 한 바퀴의 수
    partyFastPx: 70,     // 화면에서 초당 이만큼(px) 넘게 움직이면 뛰기·질주 장면
    partyFps: { on_foot_walk: 9, on_foot_run: 11, mounted_walk: 9, mounted_gallop: 9 },
    expedition: {       // 새 탐험대 시트: 거리로 보행, 최단 방향으로 회전, 야영 중 쉬는 모습
      enabled: true, turnRate: 4.8, turnEpsilon: 0.015, maxDelta: 0.1,
      previewHz: 1.1, campFps: 7,
      // 제독의 기준 키. 앉은 자세는 원본별 인물 비율로 보정한다.
      // 탈것 전체 높이를 같게 맞추지 않으므로 코끼리는 자연히 크게 보인다.
      admiralHeight: 52,
      formation: {      // 선장·좌우 동료·후미의 다이아 편대. [뒤쪽 간격, 좌우 폭] (화면 px × 탐험대 크기)
        enabled: true, maxMembers: 4, lateralY: 0.72, turnRate: 4.8,
        // 빠른 걸음에서는 별도 달리기 자세. 경계에서 걷기와 달리기가 번갈아 나오지 않게 한다.
        gait: { runEnterPx: 70, runExitPx: 56, femaleSlot: 3 },
        groundMinGap: 20, groundAngles: 24, groundRadii: [1, 0.85, 0.7, 0.55, 0.4, 0.25, 0.1],
        phaseOffsets: [0, 0.21, 0.48, 0.73],
        tracks: {      // 대원마다 구두·발굽·발바닥과 바퀴·썰매 자국을 구분한다.
          enabled: true, hold: 1, life: 2.4, maxMarks: 1600, opacity: 0.36, groundSquash: 0.7,
          humanWidth: 2.8, animalWidth: 3.6, animalStride: 5.5,
          packAnimalSide: 7, packHumanSide: 10, draftForward: 22, cartBack: 12, rutWidth: 10,
          wheelLine: 1.5, runnerLine: 1.1,
          colors: { soil: '#3c2c1d', sand: '#79542e', snow: '#536978' },
          spacing: { foot: 10, porter: 10, horse: 14, camel: 17, camel2: 17, donkey: 12,
            llama: 12, yak: 13, wagon: 11, oxwagon: 11, elephant: 19, reindeer: 11 }
        },
        follow: {       // 자리로 옮겨 붙이지 않고 각 대원이 제독의 지나온 길을 쫓는다.
          maxDelta: 0.1, teleportPx: 120, trailStep: 0.7, trailPoints: 600,
          backSlots: [0, 1, 1.3, 2.15], lineSlots: [0, 1, 2, 3], sideSlots: [0, -0.8, 0.8, 0],
          bendAngle: 1.3, closeRate: 4.5, openRate: 0.75,
          stopDistance: 2.5, arrivalSeconds: 0.3, lagGap: .4, minSpeed: 22, catchup: 1.32, catchupExtra: 12,
          acceleration: 210, turnRate: 4.1, speedSmooth: 6,
          separation: 18, separationGap: 0.42, separationWeight: 0.9,
          groundStep: 7, lookAhead: 32, regroupGaps: 4,
          strides: { foot: 30, porter: 26, horse: 45, camel: 48, camel2: 44, donkey: 28,
            llama: 32, yak: 30, wagon: 38, oxwagon: 32, elephant: 52, reindeer: 41 }
        },
        // 짐승과 짐칸의 길이를 포함한다. 좁은 길에서 한 줄이 되어도 앞 대원의 발을 밟지 않게 한다.
        gaps: { walk: [32, 26], porter: [36, 28], horse: [68, 44], camel: [65, 44],
          donkey: [49, 36], llama: [69, 39], yak: [74, 42], wagon: [94, 54], elephant: [100, 76], reindeer: [100, 60] }
      }
    },
    battle: true,        // 육상전 부대를 그림 시트로
    unitH: 50, // 줄·직책·등급과 무관한 사람의 기준 키. 탈것은 기수까지, 짐승은 지면에서 머리까지의 비율.
    mountRatio: { '말': 1.62, '낙타': 1.76, '코끼리': 2.22 },
    animalRatio: { boar:.52, lion:.72, jaguar:.52, tiger:.66, bear:.85, hyena:.55, crocodile:.32,
      whitetiger:.66, cheetah:.55, cloudleopard:.44, moonbear:.72, polarbear:.98, komodo:.36,
      boa:.28, gorilla:.83, elephant:1.83, rhino:1.03, hippo:.93, warthog:.49, unicorn:1.22,
      smilodon:.75, mammoth:2.05, trex:2.15, brachio:2.43, trike:1.67, stego:1.8, reddragon:2.2,
      phoenix:1.2, roc:1.9, mokele:1.7, nessie:1.6, default:.82, giantLimit:2.44 },
    // 대기 첫 칸의 발바닥부터 머리까지 실제로 그려진 높이. 적의 색상 교체판은 원본과 같은 규격이다.
    standingH: {
        swordsmen:[191,180,175,172],
        musketeers:[216,216,217,216],
        cannons:[148,140,136,134],
        officers:[182,178,185,159],
        cavalry_horse:[164,160,164,175],
        cavalry_camel:[188,175,180,183],
        cavalry_elephant:[215,206,203,202],
        regional_africa_a:[159,207,158,210,175,204],
        regional_africa_b:[169,203,194,206,192,212],
        regional_america_a:[166,213,180,197,187,180],
        regional_america_b:[167,212,200,205,165,207],
        regional_pacific_a:[187,206,180,200,175,195],
        regional_pacific_b:[178,215,183,213,173,205],
        regional_pacific_c:[174,200,186,189],
        animals_hd:[155,155,131,133,161,133,86],
        east_fighters:[214,204,211,206,182],
        ottoman:[209,164,217],
        west_europe:[184,168,217,145,205],
        india_central:[210,206,190,191,200],
        southeast_asia:[211,216,146,156,216],
        regional_mounts:[184,191,196,194],
        animals:[155,155,131,133,161,133], crocodile:[86],
        cb_tiger:[126], cb_trex:[125], cb_komodo:[74], cb_reddragon:[130], cb_lion:[137], cb_hyena:[163],
        cb_elephant:[152], cb_rhino:[134], cb_gorilla:[181], cb_cheetah:[131], cb_whitetiger:[129],
        cb_cloudleopard:[109], cb_moonbear:[157], cb_boa:[96], cb_mammoth:[154], cb_unicorn:[171],
        cb_phoenix:[155], cb_smilodon:[126], cb_brachio:[201], cb_trike:[120], cb_stego:[133], cb_hippo:[119],
        cb_crocodile:[64], cb_polarbear:[131], cb_roc:[150], cb_mokele:[154], cb_nessie:[132], cb_warthog:[145]
    },
    mountN: { '말': 2, '낙타': 2, '코끼리': 1 },          // 한 부대를 그릴 때 겹치는 기수 수
    mountGap: { '말': 58, '낙타': 62, '코끼리': 78 },     // 여러 기수를 나란히 놓는 간격
    sheetK: { natives: 1.3 },   // 시트마다 덧붙이는 배율 — 원주민 주술 전사는 머리 위로 늘 지팡이가 솟아 몸이 작게 재진다
    battleFps: { idle: 5, walk: 10, attack: 12, hurt: 8, dead: 6 },
    events: true,        // 항해·육상 탐험 사건 그림 (js/art/eventfx.js)
    eventFrame: false,   // true 면 나무틀 안에 그린 하늘·바다 배경과 함께, false 면 틀·배경 없이 항해·탐험 화면 위에 그림만
    eventW: 640,         // 사건 그림 창 안쪽 크기(1600×900 화면 기준, 나무틀 10px 은 따로)
    eventH: 280,
    eventBottom: 205     // 창 아래 끝이 화면 아래에서 이만큼 위 (대화창 바로 위)
  };
  // 자연재해 그림창 (js/art/disasterfx.js): 크기·위치는 사건 그림과 같게, shake = 지진 때 화면이 흔들리는 초
  G.FX.disaster = { on: true, w: 640, h: 280, bottom: 205, shake: 1.6 };
  G.FX.disaster.crewNumber = { durationMs: 1450, rise: 42, above: 48, edge: 83, top: 158, largeAt: 5 };
  G.FX.movingDisaster = { pathDays:1.75, funnel:[70,205], eye:.12, spin:{ tornado:14.2, hurricane:1.68 }, ring:'#ffc386', warning:'#ffe1ae' };
  // 육상전과 산불이 함께 쓰는 불꽃·불빛·그을음. 번지는 거리와 피해는 각 장면에서 따로 정한다.
  G.FX.groundFire = { tongues: 9, smoke: 6, sparks: 6, stamp: 72, flameVariants: 6, wind: .62, tiny: 12,
    hot: [255,249,181], warm: [255,155,48], edge: [201,46,9], ember: '#ffe2a3' };
  G.FX.groundDisaster = { route:'#ffc88b', label:'#ffe3b8', ember:'#ffae53',
    quake:{ lift:1.38, sink:.22, slip:.68, opening:.31, shoulder:2.15, maxWidth:48, samples:48, grains:94,
      dust:{ spacing:36, limit:10, rise:.47, drift:.87, opacity:.70,
        soil:[154,123,90], sand:[189,151,103], stone:[148,136,118], frost:[190,187,175] } },
    volcano:{ minZoom:68, fullZoom:132, scale:.144, maxRadius:70, terrainCache:36, grainRows:12, faceBatch:64, ventHeight:3.75,artFoot:.84,
      // 전용 그림이 없는 산의 분화구 중심과 폭에 대한 높이의 비율
      cones:{
        bare:{sprite:'landform-cone',center:[.49,.112],aspect:.64},
        broad:{sprite:'landform-shield',center:[.55,.116],aspect:.51},
        snow:{sprite:'landform-icecone',center:[.49,.117],aspect:.64},
        green:{sprite:'landform-greencone',center:[.50,.102],aspect:.64}
      },
      // 산마루 원화에서 분화구의 중심을 잡는다. 분화가 일어나는 세계 좌표와 같다.
      summitArt:{
        klyuchevskaya:{sprite:'detail-klyuchevskaya-0',center:[.5429,.0241],frost:.55,frostClear:[.032,.022]},
        mayon:{sprite:'detail-mayon-0',center:[.5167,.0158]},
        ds_635:{sprite:'detail-ararat-0',center:[.3445,.0196],frost:.62,frostClear:[.032,.020]},
        ds_398:{sprite:'detail-etna-0',center:[.4432,.0345],frost:.40,frostClear:[.032,.028]},
        vesuvius:{sprite:'detail-vesuvius-0',center:[.4005,.1994]},
        ds_399:{sprite:'detail-stromboli-0',center:[.5339,.0749]},
        krakatau:{sprite:'detail-krakatau-0',center:[.6748,.0513]},
        santorini:{sprite:'detail-santorini-0',center:[.1228,.5614]},
        hawaii:{sprite:'detail-kilauea-0',center:[.3375,.598]},
        ds_381:{sprite:'detail-aso-0',center:[.6566,.4706]},
        fuji:{sprite:'detail-fuji-0',summerSprite:'detail-fuji-1',center:[.467,.033]},
        damavand:{sprite:'detail-damavand-0',center:[.506,.034]},
        eyjafjalla:{sprite:'detail-eyjafjalla-0',center:[.512,.049]},
        lengai:{sprite:'detail-lengai-0',center:[.494,.031]}
      },
      // 같은 화면에서 만나는 별개의 이웃 화산. 발견물의 분화구와 각자 자기 좌표를 쓴다.
      nearbyArt:{
        300250:{sprite:'detail-bezymianny-0',center:[.425,.1367],radiusScale:.73},
        332020:{sprite:'detail-maunaloa-0',center:[.5406,.23]}
      },
      // 같은 지면 격자로 방패 화산·칼데라·원뿔·쌍봉을 그린다. 곁봉은 본체 비탈과 이어진다.
      spurSpread:[.24,.58], relief:{
        hawaii:{width:1.32,height:.37,bowl:.29,slope:1.48,rough:.72,rock:[70,59,55]},
        ds_381:{width:1.32,height:.46,bowl:.48,slope:1.38,rough:.69,rock:[111,110,83]},
        ds_398:{width:1.26,height:.77,bowl:.21,slope:1.56,rough:.81,rock:[97,80,68]},
        ds_399:{width:.97,height:.91,bowl:.16,slope:1.08,rough:.69,rock:[85,69,63]},
        ds_635:{width:1.26,height:1.03,bowl:.14,slope:1.44,rough:.72,rock:[112,103,91],spur:[.76,-.4,.56]},
        vesuvius:{width:1.14,height:.84,bowl:.21,slope:1.33,rough:.74,rock:[97,78,69],spur:[.61,3.55,.32]},
        klyuchevskaya:{width:1.02,height:1.04,bowl:.12,slope:1.10,rough:.33,rock:[102,90,86]},
        mayon:{width:1.07,height:.98,bowl:.13,slope:1.23,rough:.27,rock:[96,88,75]},
        krakatau:{width:.97,height:.72,bowl:.29,slope:1.11,rough:.91,rock:[83,68,61]},
        santorini:{width:1.15,height:.38,bowl:.48,slope:1.07,rough:.96,rock:[129,102,83]}
      },
      craterLakes:{
        305060:{bowl:.45,water:['#2d6678','#70aaad'],rock:[131,132,125],snow:.55,
          sprite:'detail-baekdu-0',center:[.516,.284],lakeRadius:[.22,.13],frost:.88},
        306040:{bowl:.25,water:['#48695c','#809376'],rock:[110,119,78],snow:0,
          sprite:'detail-hallasan-0',center:[.37,.187],lakeRadius:[.053,.047],frost:.70}
      },
      projectiles:74, ash:[18,18,21], ashLayers:15, bursts:[0,.62,1.52],
      front:{ start:.78, full:4.2, clear:7.4, opacity:.84, edge:390 } },
    sediment:'#699897', wetSand:'#8d8472', waterFoam:'#d7eee8', lava:'#f56a2a', lavaHot:'#ffe59b' };
  // 거리를 걷는 마을 사람 (js/systems/streetfolk.js · 그림 js/art/streetfolk.js): 거리에 나올 때마다 min~max명,
  //   걷는 빠르기 speed(짐승 animalSpeed) px/초, 멈춰 쉬는 시간 idle초, 바닥선 아래 깊이 depth px(멀수록 작게 scale), 말을 걸 때 제독이 서는 거리 talkGap px
  //   fps: 거리 사람만 움직일 때 거리를 다시 그리는 횟수(초당) — 낮출수록 가볍다 · imgH: 걷는 그림(380×444 한 장)을 그리는 높이 px (제독 178)
  G.FX.streetFolk = { min: 3, max: 4, speed: [38, 72], animalSpeed: [70, 130], idle: [1.2, 4.5], depth: [12, 52], scale: [1.02, 1.16], talkGap: 100, fps: 60, imgH: 158,
    // 조선 아이의 키는 보행 시트에 반영한다. 그림을 다시 묶을 때와 보폭·말풍선·누르는 범위에서 같이 쓴다.
    joseonScale: { girl_blue_f: 0.77, boy_teal_m: 0.62 },
    // 지나가며 들리는 말풍선 (js/systems/streetfolk.js SF.murmurs — 제독이 실어다 풀어 준 모자람 이야기): 그 도시면 local명, 이웃 도시면 hearChance로 한 명 · first초 뒤 처음, every초마다 show초씩 times번
    murmur: { local: 2, hearChance: 0.5, first: 1.2, gap: 3.4, every: 9, show: 3.4, times: 3 } };
  G.FX.streetShadow = { hero: 0.95, folk: 0.82, heroDepth: 13 }; // 거리 인물의 바닥 그림자 농도·세로 폭
  // 거리 조명 시계. 게임 날짜·배급·운항 시간에는 쓰지 않는다.
  G.FX.townLight = {
    start: 12, wake: 8, cycleSeconds: 180, steps: 40,
    dawn: 5, morning: 8, golden: 16, sunset: 18, night: 20,
    shore: { 'backgrounds/0': 338, 'backgrounds/190': 420 }, // 물가 높이(900 기준). 확인한 곳에만 빛을 비춘다.
    firstLight: { 'backgrounds/190': 303 }, // 산마루 아래 시가지부터 불을 밝힌다.
    farSpeed: .12, farExtra: .24, farBlur: 1.1, haze: .13,
    sky: { moon: 22, stars: 145, low: 73, high: 106, glow: 142, sun: 28, clearance: 35 },
    sunrise: { top: '#785e9a', horizon: '#ffc6a8', base: '#8d7999', glow: '#ffb2a4', walls: '#aa6572' },
    sundown: { top: '#863e6d', horizon: '#ffb969', base: '#852b39', glow: '#ff883c', walls: '#9a401b' },
    street: { shade: .66, warm: .24, vignette: .40, door: .4, window: .82, lamp: .88, reflection: .57 },
    // 창호지 안쪽 등불에서 나무틀까지 번지는 빛. 창의 위치와 명암은 js/data/paperwindows.js.
    paper: { core: '#ffda86', middle: '#ffac46', edge: '#ca5b16', halo: '#ff8128',
      strength: .99, spread: 1.18, spill: .32, center: .61, radius: .81, falloff: .47 },
    near: { speed: 1.26, gap: 920, first: 104, base: 875,
      height: { lamp: 388, cargo: 138, paper: 327, fire: 162 },
      bulb: { lamp: .78, paper: .735, fire: .8 },
      fadeAt: 174, hideAt: 92, hideAtDoor: 90, opacity: 1 },
    inside: { cool: .85, warmth: .32, candle: .70, glow: 94, edge: .35 }
  };
  // 주민에게 직접 들을 소식의 거리·기간. 실제 정세·값은 바꾸지 않는다.
  G.FX.streetFolk.culture = { historyDays: 1095, historyCount: 2, neighborRange: 16, neighborCount: 2 };
  // 제독이 거리의 건물 문으로 들어가는 연출 (js/scenes/town.js): sec 전체 시간,
  // rise 문턱까지 올라가는 높이의 상한 px (실제로는 그 건물 문턱 높이만큼 — js/data/exteriordoors.js), scale 마지막 크기 비율, fadeAt 이 진행도부터 사라진다.
  G.FX.townHeroEnter = { sec: 0.62, rise: 70, scale: 0.66, fadeAt: 0.5 };
  // 거리에서 멈춘 제독의 아주 약한 호흡. 발밑은 고정하고 세로 길이만 1픽셀 안팎으로 바꾼다.
  G.FX.townHeroIdle = { fps: 12, sec: 2.4, scaleY: 0.004 };
  // 플레이어가 쉬는 동안의 경치 구경·귀족식 인사·스트레칭. 이동 입력·대화·문 입장은 즉시 우선한다.
  G.FX.townHeroGestures = {
    cols: 6, rows: 6, frames: 12, baseHeight: 300, fps: 24,
    firstDelay: 4.5, interval: [8, 13], greetRange: 170, greetDepth: 90,
    greetDwell: 0.65, greetCooldown: 30, greetExit: 240,
    seconds: { look: 3.2, greet: 1.65, stretch: 3.4 },
    keyTimes: [0, 0.07, 0.14, 0.21, 0.28, 0.35, 0.43, 0.49, 0.55, 0.78, 0.88, 0.95]
  };
  // 제독 보행: 두 걸음의 실제 이동 거리(px)로 자세를 넘긴다. 먼 건물 자동 이동은 다리가 과하게 빨라지지 않게 제한한다.
  // stride는 두 걸음의 이동 거리(px). down·rise는 옛 시트의 보조 움직임이며 고정 배율 시트에는 쓰지 않는다.
  G.FX.heroGait = {
    shadowRadius: 0.30,  // 주인공 키에 대한 그림자 반폭. 시트의 투명 여백과 무관하다.
    supportEnd: 0.42,
    walk: { stride: 300, maxCycles: 1.35, down: 2.2, rise: 1.5 },
    run: { stride: 440, maxCycles: 2.2, down: 3.2, rise: 5.5 }
  };
  // 해전 물보라: 4×2칸, 각 256px. 크기는 해전 화면의 기준 px, 수명은 전투 초.
  G.FX.waterSplash = {
    on: true, cell: 256, cols: 4, frames: 8, anchor: [128, 176], max: 48,
    fadeIn: 0.035, fadeOut: 0.2, planeY: 0.62,
    opacity: 0.72, rippleOpacity: 0.12, rippleLine: 1.1, rippleParts: 5,
    rippleSpan: 0.4, rippleGrow: 0.7,
    alpha: { spray: 0.9, base: 0.28, edge: 0.05, sprayAt: 0.48, baseAt: 0.69, edgeAt: 0.85 },
    fallbackStart: 0.08, fallbackGrow: 0.28, fallbackLine: 4,
    wakeEvery: 0.24, attackGap: 0.08, shipScale: 0.012, minScale: 0.75, maxScale: 1.8,
    shake: { fire: 3.2, volley: 7, rush: 4.5, dive: 2.5, emerge: 6 },
    tremor: { fire: 3.8, volley: 5, rush: 3, dive: 1.5, emerge: 4, ram: 7 },
    types: {
      cannon: { name: '포탄 착수', life: 1.05, size: 100, under: false },
      hull: { name: '선체 피격', life: 0.75, size: 128, under: false, directional: true },
      volley: { name: '사방 분출', life: 1.25, size: 210, under: false },
      wake: { name: '돌진 물살', life: 0.85, size: 180, under: true, directional: true },
      ram: { name: '충돌 폭발', life: 1.1, size: 245, under: false, directional: true },
      dive: { name: '잠수 소용돌이', life: 1.6, size: 240, under: true },
      emerge: { name: '재등장 물기둥', life: 1.6, size: 255, under: false }
    }
  };
  // 승계 사건 샷: 실제 후계자·소꿉친구·선택한 노장의 무릎상을 새 배경에 함께 놓는다.
  G.FX.oldGuardShot = {
    visit: { oldX: 0.18, heirX: 0.47, friendX: 0.78, h: 1.04, y: 0.04 },
    join: { heirX: 0.27, friendX: 0.68, h: 1.04, y: 0.04 },
    arrange: { oldX: 0.32, heirX: 0.68, h: 1.04, y: 0.04 },
    aide: { heirX: 0.18, oldX: 0.40, mateX: [0.64, 0.84], h: 1.01, y: 0.05 },
    mourning: { heirX: 0.25, mateX: [0.56, 0.80], h: 1.02, y: 0.04 }
  };
  // 전 선종 렌더러. 기존 갤리온 비교 페이지도 같은 조정값을 사용한다.
  G.FX.ship3d = G.FX.galleon3d;
  Object.assign(G.FX.ship3d, {
    boundsPadding: 10, oarRate: 2.8, oarSweep: .42, oarLift: 3,
    sailRopeRadius: .19, reefRopeLength: 1.25, sailWrinkle: .32,
    idleModels: compact ? 6 : 10, // 보이는 선종 외에, 출항 준비 중인 함대와 호위선까지 보관한다.
    batch: true,              // 장면 안에서 새로 그릴 배는 먼저 그린 그림을 쓰고 endFrame에서 모아 그린다.
    atlasMax: compact ? 1536 : 2048, // 한 판의 가로·세로 한도(px). 넘으면 배 크기 그대로 다음 묶음에서 그린다.
    reuseHoldMs: 5000,        // 보이지 않는 배의 그림을 잠시 남겨 두는 시간
    checkShaderErrors: false, // 셰이더 오류 검사(getProgramInfoLog)가 컴파일을 기다리게 해 새 선종이 처음 보일 때 멈칫했다. 셰이더를 고칠 때만 true
    bufferKeepHeight: compact ? 448 : 640, // 항해와 해전을 오갈 때 유지할 그림판의 높이 한도(px)
    bufferShrinkFrames: 8, bufferShrinkRatio: .72, // 축소 뒤 전체 함대가 작은 버퍼에 들어가는 상태가 8프레임 이어지면 한 번만 축소
    bufferReserve: 64,       // 타격 확대나 다른 함선으로 넘어갈 때 그리는 판에 픽셀 여유를 둔다.
    reuseMs: 33, reuseTurn: 0.02, // 항해: 같은 배는 이 ms 동안(뱃머리가 이 rad 넘게 돌지 않으면) 먼저 그린 3D 그림을 다시 쓴다 — 0이면 매 프레임 새로 (항해 버벅임 2026-11-01)
    fair: true, reuseCap: 4, reuseHard: 250, reuseFloor: 1, // 기함을 포함한 한 장면 상한. 오래된 그림부터 갱신한다.
    shoreHoldMs: 12000, // 짧은 상륙 뒤에는 같은 그림판으로 돌아간다.
    reuseBudget: 2, reuseMax: 120, // 기함을 포함한 기본 갱신 수와 추가 갱신을 시작하는 대기 시간(ms)
    voyageBusy: { leadMs: 50, otherMs: 100, budget: 1, maxTurn: .055 }, // 느린 항해 중 직진하는 배의 모형 갱신 간격과 한 장면의 몫
    voyageSlow: { leadMs: 100, otherMs: 200, budget: 1, maxTurn: .055 }, // 초당 30번으로 맞춘 느린 기기(js/core/perf.js). 배의 위치는 매 장면 옮기고 모형 그림만 덜 자주 새로 그린다
    pirateSailTint: '#444b59' // 옛 선박 감상 화면의 호환값. 실제 해적선은 아래 두 도색을 쓴다.
  });
  G.FX.voyageLighting = { sunBoost:1.15, skyFill:.80, cloudFill:.98, rimFill:.82, weatherStep:.08,
    shadowOpacity:.36, shadowCloudLoss:.76, shadowPlaneSize:1200, shadowPoseMargin:.16, contactColor:'2,11,19', contactAlpha:.50,
    contactWidth:.66, contactDepth:.69, contactY:.12, fallbackWidth:.60, fallbackDepth:.26,
    fallbackCast:[.21,.13], fallbackAlpha:.26, fallbackContrast:1.10, fallbackStormBrightness:.82 };
  // 해적 두목마다 고정되는 돛 도색. 3D는 기존 돛천의 솔기·명암을 살려 물들인다.
  G.FX.pirateShips = {
    styles: ['black', 'wine'],
    black: { sail: '#30343f', sailTint: '#444b59', hull: '#20262d', deck: '#716454', trim: '#9ba3a5', weathered: true, flag: '#11141b', cross: false,
      finish: { wear: .72, exposed: '#766b5b', roughness: .94, shine: 12, specular: '#737b83', emissive: 0,
        colors: { hull: '#20262d', deck: '#716454', inner: '#424744', wales: '#151b20', paint: '#55616b', trim: '#9ba3a5', mast: '#51473a', roof: '#363c40', armor: '#424d53', iron: '#53483c' } } },
    wine: { sail: '#76283e', sailTint: '#92374f', hull: '#501c2b', deck: '#a87943', trim: '#e9b84d', weathered: false, flag: '#531c30', cross: false,
      finish: { wear: .025, exposed: '#9a683f', roughness: .38, shine: 85, specular: '#ffe6ad', emissive: .7,
        colors: { hull: '#501c2b', deck: '#a87943', inner: '#6c352b', wales: '#182a38', paint: '#164650', trim: '#e9b84d', mast: '#542e20', roof: '#462b3c', armor: '#6b422b', iron: '#252b34' } } },
    wearPattern: { scale: [.22, 1.15], threshold: [.56, .82], grain: 2.4, baseLight: .4, scratchScale: 18 },
    fallback: { scratches: 32, scratchAlpha: .55, trimWidth: .012 }
  };
  // 거북선: 첨부 복원선 사진을 기준으로 한 미술 배치. 게임의 배 성능과 무관하다.
  G.FX.turtle3d = {
    mastX: [.20, -.18], sailHeight: [58, 52], sailWidth: [.76, .67],
    sailClearance: 4.5, sailYaw: Math.PI / 2, sailPanels: 8,
    roofStart: .06, roofEnd: .94, wallHeight: .62, roofRise: .46,
    // 거북선 덮개 쇠못. 돛대 받침과 가로 이음대를 피해 판마다 줄을 맞춘다.
    spikes: {
      rows: 32, across: 12, width: .94, mastGap: 3.55,
      height: 2.36, pointRadius: .60, footRadius: .82, sink: .22,
      lip: .105, shoulder: .24, taper: .46, iron: '#25262b', glint: '#6d7279',
      polish: 29, shade: .57, roofTexture: 1024,
      sideRows: 4, sideHeight: 3.85, mapSpacing: 5, cover: '#93948b'
    },
    dragonScale: 1.05
  };
  // 선종별 미술용 범장. [길이 방향 위치/L, 돛대 높이/L, 돛 형식, 층수, 폭/W].
  // sq 사각돛, lat 라틴돛, bat 정크돛, kr 조선 돛, jp 일본 사각돛, tanja 탄자돛.
  // 자료와 시대 선택 근거: docs/art/rig3d-references.md. 배 성능·저장 자료에는 적용하지 않는다.
  G.FX.shipRig = {
    clearance: 4, yardGap: 2, sailOffset: 1.1, sheetRadius: .12,
    deadeyeRadius: .52, blockRadius: .48, topRailPosts: 16,
    courseFoot: .10, topFoot: .055, leech: .075,
    bands: {
      1: [[.94, .06, 1, .93]],
      2: [[.60, .04, 1, .94], [.95, .69, .52, .88]],
      3: [[.51, .03, 1, .94], [.78, .59, .53, .84], [.96, .85, .32, .49]]
    },
    profiles: {
      schooner: [[.29,.69,'lat',1,1.12],[.005,.74,'lat',1,1.16],[-.29,.68,'lat',1,1.06]],
      clipper: [[.32,.69,'sq',3,1.44],[.095,.76,'sq',3,1.55],[-.13,.74,'sq',3,1.49],[-.35,.52,'lat',1,.84]],
      firstrate: [[.28,.76,'sq',3,1.66],[-.04,.86,'sq',3,1.85],[-.34,.58,'lat',1,.88]],
      shipline: [[.28,.76,'sq',3,1.66],[-.04,.86,'sq',3,1.85],[-.34,.56,'lat',1,.85]],
      sloop: [[.13,.80,'gaff',1,1.8]],
      eastindiaman: [[.28,.70,'sq',2,1.48],[-.03,.81,'sq',2,1.65],[-.34,.51,'lat',1,.78]],
      ketch: [[.20,.72,'gaff',1,1.50],[-.32,.45,'gaff',1,.85]],
      koch: [[.22,.61,'sq',1,1.25],[-.24,.46,'sq',1,1.02]],
      jounseon: [[.26,.63,'kr',1,.84],[-.25,.54,'kr',1,.72]],
      bezaisen: [[-.02,.84,'jp',1,1.65]],
      padewakang: [[.25,.65,'tanja',1,1.05],[-.24,.55,'tanja',1,.89]],
      ghurab: [[.20,.67,'lat',1,1.5],[-.27,.49,'lat',1,.94]],
      barca: [[.04,.58,'sq',1,1.30]], cog: [[.02,.66,'sq',1,1.50]],
      hulk: [[.22,.69,'sq',2,1.45],[-.22,.53,'sq',1,1.05]],
      caravel: [[.20,.58,'lat',1,1.05],[-.24,.46,'lat',1,.85]],
      lcaravel: [[.29,.65,'sq',2,1.55],[0,.62,'lat',1,1.05],[-.29,.43,'lat',1,.75]],
      pinnace: [[.20,.67,'sq',2,1.65],[-.27,.49,'lat',1,.88]],
      carrack: [[.27,.70,'sq',2,1.60],[-.05,.80,'sq',2,1.80],[-.34,.53,'lat',1,.85]],
      lcarrack: [[.28,.73,'sq',2,1.63],[0,.84,'sq',2,1.82],[-.25,.56,'lat',1,.83],[-.40,.40,'lat',1,.58]],
      hcarrack: [[.28,.78,'sq',3,1.68],[0,.88,'sq',3,1.85],[-.25,.58,'lat',1,.85],[-.40,.42,'lat',1,.60]],
      galleon: [[.28,.70,'sq',2,1.65],[-.04,.80,'sq',2,1.85],[-.33,.54,'lat',1,.95]],
      lgalleon: [[.29,.77,'sq',3,1.68],[0,.88,'sq',3,1.90],[-.26,.57,'lat',1,.85],[-.41,.39,'lat',1,.58]],
      fluyt: [[.26,.69,'sq',2,1.48],[-.04,.79,'sq',2,1.65],[-.33,.52,'lat',1,.84]],
      frigate: [[.28,.75,'sq',3,1.83],[-.04,.85,'sq',3,2.0],[-.32,.58,'lat',1,1.05]],
      tartane: [[.06,.62,'lat',1,1.30]], galley: [[.12,.55,'lat',1,1.7]],
      greatgalley: [[.23,.58,'lat',1,1.55],[-.22,.70,'lat',1,1.85]],
      galleass: [[.28,.56,'lat',1,1.30],[-.03,.67,'lat',1,1.55],[-.34,.45,'lat',1,.95]],
      fusta: [[.12,.55,'lat',1,1.8]], xebec: [[.29,.54,'lat',1,1.7],[-.04,.63,'lat',1,1.95],[-.35,.41,'lat',1,1.15]],
      dhow: [[.15,.62,'lat',1,1.45],[-.29,.43,'lat',1,.87]],
      sambuk: [[.15,.63,'lat',1,1.5],[-.29,.44,'lat',1,.9]],
      baghlah: [[.13,.71,'lat',1,1.40],[-.30,.49,'lat',1,.85]],
      parau: [[.09,.54,'lat',1,2.0]],
      jong: [[.30,.59,'tanja',1,.64],[.07,.77,'tanja',1,.80],[-.18,.65,'tanja',1,.66],[-.39,.49,'tanja',1,.48]],
      korakora: [[.05,.49,'tanja',1,2.1]],
      junk: [[.24,.65,'bat',1,.70],[-.23,.54,'bat',1,.65]],
      shachuan: [[.30,.57,'bat',1,.65],[0,.72,'bat',1,.85],[-.31,.50,'bat',1,.62]],
      ljunk: [[.30,.62,'bat',1,.62],[0,.76,'bat',1,.79],[-.31,.53,'bat',1,.58]],
      baochuan: [[.33,.52,'bat',1,.43],[.17,.67,'bat',1,.51],[-.02,.78,'bat',1,.58],[-.22,.63,'bat',1,.48],[-.40,.45,'bat',1,.36]],
      maengseon: [[.22,.64,'kr',1,.85],[-.21,.54,'kr',1,.75]],
      panokseon: [[.24,.71,'kr',1,.86],[-.24,.63,'kr',1,.75]],
      geobukseon: [[.20,.65,'kr',1,.76],[-.18,.60,'kr',1,.67]],
      kobaya: [[.04,.60,'jp',1,1.45]], sekibune: [[.04,.65,'jp',1,1.25]],
      atakebune: [[.10,.77,'jp',1,1.10]], balsa: [[.08,.55,'sq',1,.86]]
    }
  };
  // 섬유와 나뭇결의 농도 및 돛감 견본의 가장자리.
  G.FX.sailDecor = {
    textureSize: 512, linen: .38, grain: .44, woven: .48, clothShade: .13, bannerOpacity: .94,
    // 삼각돛에서 실제 문양의 바깥선과 솔기 사이에 남길 여백
    triangleMargin: .09, markSize: .8
  };
  // 돛 염색 팔레트. null은 선종 고유의 원래 천 색이다.
  G.FX.sailColors = [
    { name: '원래 색', color: null }, { name: '상아색', color: '#f1e6cc' },
    { name: '황토색', color: '#c69b62' }, { name: '벽돌색', color: '#aa4f3b' },
    { name: '와인색', color: '#79364d' }, { name: '남색', color: '#435d87' },
    { name: '청록색', color: '#3d7b78' }, { name: '숲색', color: '#507452' },
    { name: '먹색', color: '#383c43' }
  ];
  G.FX.shipArt = {
    fittings: {
      timber: [.78,.68,.60], floor: [.79,.68,.54], ropeScale: 1.12, battenScale: 1.26,
      shaftRadius: .42, bladeScale: .76, bladeLift: .26, seamSize: .27, pinSize: .34,
      // 갑판의 가로 위치는 선미 0, 뱃머리 1 기준이다. 세 번째 값은 중심에서 한쪽 현까지의 비율이다.
      byType: {
        barca:['coil',.61,.42], cog:['crate',.59,.39], hulk:['hatch',.49,-.37],
        caravel:['bitts',.73,-.48], lcaravel:['wind',.59,.35], pinnace:['coil',.58,-.46],
        carrack:['hatch',.44,.47], lcarrack:['crate',.54,-.5], hcarrack:['wind',.6,.42],
        galleon:['coil',.59,.47], lgalleon:['bitts',.63,-.46], fluyt:['crate',.59,-.42],
        frigate:['wind',.59,.41], tartane:['reed',.45,.37], shipline:['bitts',.60,.42],
        schooner:['coil',.45,.50], clipper:['crate',.52,-.46], firstrate:['bitts',.61,.46],
        sloop:['coil',.48,-.48], eastindiaman:['crate',.55,.61], ketch:['hatch',.54,-.46],
        koch:['crate',.47,.42], galley:['coil',.64,.07], greatgalley:['bitts',.64,0],
        galleass:['bitts',.61,.08], fusta:['coil',.6,.06], xebec:['hatch',.62,.18],
        parau:['coil',.48,.4], ghurab:['bitts',.54,.42], dhow:['reed',.51,-.38],
        sambuk:['crate',.46,.46], baghlah:['reed',.55,-.42], jong:['reed',.51,.42],
        korakora:['bind',.55,0], padewakang:['grain',.58,.37], junk:['hatch',.52,-.35],
        shachuan:['crate',.6,-.42], ljunk:['crate',.59,.46], baochuan:['wind',.56,-.42],
        maengseon:['hatch',.53,-.4], panokseon:['coil',.7,-.46], geobukseon:['bind',.5,0],
        jounseon:['grain',.5,0], kobaya:['coil',.63,0], sekibune:['bitts',.65,.24],
        atakebune:['coil',.72,-.36], bezaisen:['grain',.58,.2], balsa:['crate',.35,-.4]
      }
    },
    families: {
      west: { hull: '#73482e', deck: '#ac8956', inner: '#88613b', wales: '#302319', paint: '#24484c', mast: '#68462d', rope: '#4c3e29', boltRope: '#9b8055', sail: '#e8ddc1', woodRelief: .13, clothRelief: .07 },
      galley: { hull: '#78432a', deck: '#ac8153', inner: '#93663c', paint: '#78322b', sail: '#e8d9b9' },
      dhow: { hull: '#8d5f38', deck: '#c09a62', inner: '#9e774d', paint: '#315e60', sail: '#e3d0aa' },
      jong: { hull: '#68432b', deck: '#a78650', inner: '#8a693b', paint: '#73432a', sail: '#c1a16a' },
      outrigger: { hull: '#916137', deck: '#b28b53', inner: '#a47e4b', paint: '#8f3e26', sail: '#c9ac74' },
      junk: { hull: '#6d4030', deck: '#a57848', inner: '#91633d', paint: '#833a2d', sail: '#c49c63' },
      korean: { hull: '#795737', deck: '#b58e5c', inner: '#947046', paint: '#3e6861', sail: '#e2d3ad' },
      japanese: { hull: '#55402d', deck: '#a68a61', inner: '#80643e', paint: '#302c27', sail: '#e7dcc3' },
      raft: { hull: '#997140', deck: '#c09c5e', inner: '#ac8649', paint: '#70502c', sail: '#c6ad7d' }
    },
    profiles: {
      schooner: { family: 'west', paint: '#1c5b4b', kit: 'open', cargo: 1 },
      clipper: { family: 'west', paint: '#153738', kit: 'open', cargo: 4 },
      firstrate: { family: 'west', paint: '#182e54', kit: 'gallery', cargo: 1 },
      shipline: { family: 'west', paint: '#283e54', kit: 'gallery', cargo: 1 },
      sloop: { family: 'west', paint: '#526257', kit: 'open', cargo: 1 },
      eastindiaman: { family: 'west', paint: '#365b4a', kit: 'gallery', cargo: 5 },
      ketch: { family: 'west', paint: '#76503b', kit: 'merchant', cargo: 2 },
      koch: { family: 'west', hull: '#856449', paint: '#5c5143', kit: 'explorer', cargo: 2 },
      jounseon: { family: 'korean', paint: '#6e5940', kit: 'cargo-kr', cargo: 4 },
      bezaisen: { family: 'japanese', paint: '#34302b', kit: 'cargo-jp', cargo: 4 },
      padewakang: { family: 'jong', paint: '#644631', kit: 'woven', cargo: 3 },
      ghurab: { family: 'dhow', paint: '#465c58', kit: 'armed', cargo: 1 },
      barca: { family: 'west', paint: '#41565c', kit: 'open', cargo: 1 },
      cog: { family: 'west', paint: '#823d2d', kit: 'merchant', cargo: 3 },
      hulk: { family: 'west', paint: '#534638', kit: 'merchant', cargo: 4 },
      caravel: { family: 'west', paint: '#81533a', kit: 'explorer', cargo: 2 },
      lcaravel: { family: 'west', paint: '#6c4131', kit: 'explorer', cargo: 2 },
      pinnace: { family: 'west', paint: '#355e63', kit: 'open', cargo: 1 },
      carrack: { family: 'west', paint: '#8a3e32', kit: 'castle', cargo: 3 },
      lcarrack: { family: 'west', paint: '#31545e', kit: 'castle', cargo: 4 },
      hcarrack: { family: 'west', paint: '#66342e', kit: 'castle', cargo: 4 },
      galleon: { family: 'west', paint: '#24484c', kit: 'galleon', cargo: 3 },
      lgalleon: { family: 'west', paint: '#233c55', kit: 'gallery', cargo: 3 },
      fluyt: { family: 'west', paint: '#3f6555', kit: 'merchant', cargo: 5 },
      frigate: { family: 'west', paint: '#303c48', kit: 'gallery', cargo: 1 },
      tartane: { family: 'west', paint: '#566c70', kit: 'open', cargo: 2 },
      galley: { family: 'galley', kit: 'oared', cargo: 0 },
      greatgalley: { family: 'galley', paint: '#643249', kit: 'oared', cargo: 2 },
      galleass: { family: 'galley', paint: '#315658', kit: 'oared', cargo: 1 },
      fusta: { family: 'galley', paint: '#654832', kit: 'oared', cargo: 0 },
      xebec: { family: 'galley', paint: '#38564c', kit: 'oared', cargo: 1 },
      dhow: { family: 'dhow', kit: 'sewn', cargo: 3 },
      sambuk: { family: 'dhow', paint: '#656f68', kit: 'sewn', cargo: 2 },
      baghlah: { family: 'dhow', paint: '#346369', kit: 'sewn', cargo: 4 },
      parau: { family: 'galley', hull: '#8e613a', paint: '#715136', kit: 'oared', cargo: 0 },
      jong: { family: 'jong', kit: 'woven', cargo: 4 },
      korakora: { family: 'outrigger', kit: 'lashed', cargo: 0 },
      junk: { family: 'junk', kit: 'lattice', cargo: 3 },
      shachuan: { family: 'junk', hull: '#79583b', paint: '#415e5c', kit: 'lattice', cargo: 4 },
      ljunk: { family: 'junk', paint: '#6c2e29', kit: 'lattice', cargo: 4 },
      baochuan: { family: 'junk', paint: '#a13b2a', sail: '#d3b071', kit: 'lattice', cargo: 4 },
      maengseon: { family: 'korean', kit: 'korean', cargo: 1 },
      panokseon: { family: 'korean', paint: '#3c6258', kit: 'korean', cargo: 1 },
      geobukseon: { family: 'korean', hull: '#765036', inner: '#9d7046', paint: '#684332', sail: '#d5b473', kit: 'armored', cargo: 0 },
      kobaya: { family: 'japanese', kit: 'shield', cargo: 0 },
      sekibune: { family: 'japanese', paint: '#6b3b2e', kit: 'shield', cargo: 1 },
      atakebune: { family: 'japanese', paint: '#242f32', kit: 'castle-jp', cargo: 1 },
      balsa: { family: 'raft', kit: 'lashed', cargo: 3 }
    }
  };
  // 초기 갤리온 팔레트 조정도 새 선종 프로필과 같은 곳을 가리킨다.
  Object.assign(G.FX.shipArt.profiles.galleon, G.FX.ship3d.art);
  G.FX.ship3d.art = G.FX.shipArt.profiles.galleon;
})(window.G = window.G || {});
