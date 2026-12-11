# 토마스 에디슨 (동명이인) 그림 주문서 (js/systems/edison.js · js/data/edison.js)

얼굴상·무릎상과 사건 그림 두 장을 게임에 넣었다. 완성본에서는 사용자가 지정한 자수 튜닉과 연보라색 망토를 입고 손에 작은 빛을 든다. 사건 그림은 1881×836이다. 아래는 사건의 초기 그림 주문서다. [완성 그림](../../art_sources/dorothy-edison-20261211/preview.jpg) · [최종 생성 지시문](../../art_sources/dorothy-edison-20261211/prompts.json)

17세기 후반 뉴욕(옛 뉴암스테르담) 술집 창고에서 연금술 실험을 하던 젊은이. 실존 발명가와 이름만 같은 지어낸 인물입니다.
실존 발명가의 사진·초상을 닮게 그리지 않습니다. 그림이 없으면 초상은 그려 만든 얼굴로, 장면은 글만으로 지나갑니다.

## 초상

| 파일 | 크기 | 내용 |
|---|---|---|
| `images/portraits/legendary/edison.webp` | 448×448 투명 | 흉상 |
| `images/portraits/legendary/edison_half.webp` | 1024×1536 투명 | 무릎상 (서 있는 모습) |

```text
Use case: stylized-concept
Asset type: transparent game dialogue portrait (bust 448x448 / knee-length 1024x1536)
Primary request: an original young English colonial man of about 19, a self-taught alchemist-inventor in 1680s New York, cocky and brilliant
Look: wild unruly dark-brown hair sticking up as if from a small explosion, soot smudges on cheek and nose, bright restless grey eyes, a confident lopsided grin (boastful genius), thin build, rolled-up sleeves
Clothing: scorched linen shirt, a leather work apron with burn holes over a brown wool waistcoat, a pencil behind one ear, small brass tools and a cracked glass bulb tucked in the apron pocket, a notebook tied to the belt
Style/medium: highly polished semi-realistic hand-painted Age of Sail character portrait matching the other legendary portraits
Composition: one person, three-quarter pose, one hand raised holding a small glass bulb up to the light, hair complete, shoulders visible; half-length shows him standing with weight on one leg, chin up
Constraints: transparent background; clean alpha edge; no text; no frame; no scenery; not resembling any real photograph of the historical inventor, nor any film, anime or game design
```

## 장면 (가로 16:9, 다른 legend-events 그림과 같은 화풍)

| 파일 | 장면 |
|---|---|
| `images/legend-events/edison_storeroom.webp` | 1680년대 뉴욕의 술집 뒤뜰, 저녁. 판자 창고 지붕이 날아가 연기가 솟고 깨진 포도주 통과 유리 조각이 흩어져 있다. 앞치마를 두른 덩치 큰 술집 주인이 몽둥이를 쳐들고 고함치고, 위 초상의 젊은이가 머리털이 곤두선 숯검정 얼굴로 술집 뒷문 안쪽으로 달아난다. |
| `images/legend-events/edison_hidden.webp` | 같은 술집 안, 등잔 불빛. 뱃사람들이 탁자에 어깨를 맞대고 둘러앉아 술잔을 들고 노래한다. 그 틈의 외투 밑으로 그을린 젊은이의 곤두선 머리털과 눈만 빼꼼 보인다. 문간에서 몽둥이를 든 술집 주인이 두리번거린다. 익살스러운 분위기. |
