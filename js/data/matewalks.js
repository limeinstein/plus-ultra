/* 공주·이야기 인물·마녀 보행 */
(function (G) {
  'use strict';
  G.MATE_WALKS = {
  "ar_firuze": { "key": "characters/mates/ar_firuze/walk", "frames": 8 },
  "ar_gulizar": { "key": "characters/mates/ar_gulizar/walk", "frames": 8 },
  "ar_aylin": { "key": "characters/mates/ar_aylin/walk", "frames": 8 },
  "cinderella": {
    "id": "cinderella",
    "name": "신데렐라",
    "key": "characters/mates/cinderella/walk",
    "image": "cinderella_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "snow_white": {
    "id": "snow_white",
    "name": "백설공주",
    "key": "characters/mates/snow_white/walk",
    "image": "snow_white_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "sleeping_beauty": {
    "id": "sleeping_beauty",
    "name": "잠자는 숲속의 공주",
    "key": "characters/mates/sleeping_beauty/walk",
    "image": "sleeping_beauty_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "little_mermaid": {
    "id": "little_mermaid",
    "name": "인어공주",
    "key": "characters/mates/little_mermaid/walk",
    "image": "little_mermaid_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "scheherazade": {
    "id": "scheherazade",
    "name": "셰헤라자드",
    "key": "characters/mates/scheherazade/walk",
    "image": "scheherazade_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "elizaveta": {
    "id": "elizaveta",
    "name": "엘리자베타",
    "key": "characters/mates/elizaveta/walk",
    "image": "elizaveta_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_celestina": {
    "id": "w_celestina",
    "name": "셀레스티나",
    "key": "characters/mates/w_celestina/walk",
    "image": "w_celestina_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_morgan": {
    "id": "w_morgan",
    "name": "모르간 르 페이",
    "key": "characters/mates/w_morgan/walk",
    "image": "w_morgan_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_circe": {
    "id": "w_circe",
    "name": "키르케",
    "key": "characters/mates/w_circe/walk",
    "image": "w_circe_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_medea": {
    "id": "w_medea",
    "name": "메데이아",
    "key": "characters/mates/w_medea/walk",
    "image": "w_medea_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_babayaga": {
    "id": "w_babayaga",
    "name": "바바 야가",
    "key": "characters/mates/w_babayaga/walk",
    "image": "w_babayaga_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_befana": {
    "id": "w_befana",
    "name": "베파나",
    "key": "characters/mates/w_befana/walk",
    "image": "w_befana_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_shipton": {
    "id": "w_shipton",
    "name": "마더 쉽턴",
    "key": "characters/mates/w_shipton/walk",
    "image": "w_shipton_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_bellezza": {
    "id": "w_bellezza",
    "name": "벨레차 오르시니",
    "key": "characters/mates/w_bellezza/walk",
    "image": "w_bellezza_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_waterhouse": {
    "id": "w_waterhouse",
    "name": "아그네스 워터하우스",
    "key": "characters/mates/w_waterhouse/walk",
    "image": "w_waterhouse_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_kemp": {
    "id": "w_kemp",
    "name": "우르술라 켐프",
    "key": "characters/mates/w_kemp/walk",
    "image": "w_kemp_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_hausmann": {
    "id": "w_hausmann",
    "name": "발푸르가 하우스만닌",
    "key": "characters/mates/w_hausmann/walk",
    "image": "w_hausmann_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_sampson": {
    "id": "w_sampson",
    "name": "아그네스 샘프슨",
    "key": "characters/mates/w_sampson/walk",
    "image": "w_sampson_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_duncan": {
    "id": "w_duncan",
    "name": "게일리스 덩컨",
    "key": "characters/mates/w_duncan/walk",
    "image": "w_duncan_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_koldings": {
    "id": "w_koldings",
    "name": "안나 콜딩스",
    "key": "characters/mates/w_koldings/walk",
    "image": "w_koldings_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_gostanza": {
    "id": "w_gostanza",
    "name": "고스탄차 다 리비아노",
    "key": "characters/mates/w_gostanza/walk",
    "image": "w_gostanza_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_bien": {
    "id": "w_bien",
    "name": "메르가 비엔",
    "key": "characters/mates/w_bien/walk",
    "image": "w_bien_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_kepler": {
    "id": "w_kepler",
    "name": "카타리나 케플러",
    "key": "characters/mates/w_kepler/walk",
    "image": "w_kepler_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_demdike": {
    "id": "w_demdike",
    "name": "엘리자베스 서던스",
    "key": "characters/mates/w_demdike/walk",
    "image": "w_demdike_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_nutter": {
    "id": "w_nutter",
    "name": "앨리스 너터",
    "key": "characters/mates/w_nutter/walk",
    "image": "w_nutter_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_zozaya": {
    "id": "w_zozaya",
    "name": "마리아 데 소소야",
    "key": "characters/mates/w_zozaya/walk",
    "image": "w_zozaya_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_barrenechea": {
    "id": "w_barrenechea",
    "name": "그라시아나 데 바레네체아",
    "key": "characters/mates/w_barrenechea/walk",
    "image": "w_barrenechea_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_gowdie": {
    "id": "w_gowdie",
    "name": "이소벨 가우디",
    "key": "characters/mates/w_gowdie/walk",
    "image": "w_gowdie_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_voisin": {
    "id": "w_voisin",
    "name": "카트린 몽부아쟁",
    "key": "characters/mates/w_voisin/walk",
    "image": "w_voisin_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_tituba": {
    "id": "w_tituba",
    "name": "티투바",
    "key": "characters/mates/w_tituba/walk",
    "image": "w_tituba_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  },
  "w_thistle": {
    "id": "w_thistle",
    "name": "엉겅퀴 마녀 그리젤다",
    "key": "characters/mates/w_thistle/walk",
    "image": "w_thistle_walk.png",
    "columns": 4,
    "rows": 2,
    "frames": 8,
    "frameWidth": 380,
    "frameHeight": 444,
    "direction": "right",
    "rects": [
      [
        0,
        0,
        380,
        444
      ],
      [
        380,
        0,
        380,
        444
      ],
      [
        760,
        0,
        380,
        444
      ],
      [
        1140,
        0,
        380,
        444
      ],
      [
        0,
        444,
        380,
        444
      ],
      [
        380,
        444,
        380,
        444
      ],
      [
        760,
        444,
        380,
        444
      ],
      [
        1140,
        444,
        380,
        444
      ]
    ]
  }
};
})(window.G = window.G || {});
