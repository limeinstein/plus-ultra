/* 해상 괴물의 재등장 간격과 전투 방식. 발견물·스프라이트 ID를 함께 쓴다. */
(function (G) {
  'use strict';
  G.SEA_MONSTERS = {
    'kraken': { years: 10, attack: 'volley', rumor: '팔을 물 위로 펼친 뒤 사방으로 거센 물덩이를 쏘아 보낸다고 한다.' },
    'giant-octopus': { years: 10, attack: 'volley', rumor: '커다란 문어가 모습을 드러내면 그 둘레에 물덩이가 날아드니 멀찍이 비키라고 한다.' },
    'sea-serpent': { years: 10, attack: 'charge', rumor: '긴 몸을 물결처럼 굽히다가 고개를 들고 배를 향해 빠르게 돌진한다고 한다.' },
    'sea-dragon': { years: 10, attack: 'volley', rumor: '용이 물 위로 솟구칠 때 큰 물덩이가 둘레의 배를 덮친다고 한다.' },
    'man-eating-shark': { years: 10, attack: 'charge', rumor: '물 위에 지느러미가 보이고 얼마 지나지 않아 상어가 배를 향해 들이닥친다고 한다.' },
    'ghost-ship': { years: 10, attack: 'volley', element: 'ghost', rumor: '가라앉았던 배가 물 위로 떠올라 사방으로 포를 쏘고 다시 잠긴다고 한다.' },
    'isonade': { years: 50, attack: 'charge', rumor: '이소나데는 물밑에서 다가오다가 갑자기 모습을 드러내 배를 들이받는다고 한다.' },
    'bakunawa': { years: 50, attack: 'volley', rumor: '달을 삼킨다는 긴 용이 물 위로 떠올라 사방으로 물덩이를 뿜는다고 한다.' },
    'zaratan': { years: 50, attack: 'volley', speed: 0.6, rumor: '섬처럼 보이는 거대한 등딱지가 움직이면 그 둘레로 물덩이가 튄다고 한다.' },
    'leviathan': { years: 50, attack: 'volley', element: 'fire', rumor: '리바이어던이 수면 위로 머리를 내밀면 사방에 불덩이가 날아든다고 한다.' },
    'jormungandr': { years: 50, attack: 'charge', rumor: '바다를 두른다는 큰 뱀이 몸을 펴고 뱃머리 쪽으로 돌진한다고 한다.' },
    'cipactli': { years: 50, attack: 'charge', rumor: '거대한 악어를 닮은 괴물이 물살을 가르며 달려와 선체를 들이받는다고 한다.' }
  };
})(window.G = window.G || {});
