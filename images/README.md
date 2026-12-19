# images — 그림 교체 폴더

### 탐험 지도 전설 생물 39종 (2026-12-20)

발견 전 단서는 `animal-tracking/myth/<발견ID>.webp`의 투명 4열 3행 동작 12컷을 쓴다. 칸 하나는 보통 256×256, 레드드래곤은 320×240이다. `flame.webp`와 `mist.webp`는 칸마다 256×128이다. 교체할 때 눈·턱·발 좌표도 함께 확인한다.

### 해적선 사이의 외나무다리 (2026-12-19)

- `duel/backgrounds/bridge.png`는 2106×751 배경입니다. 깃발과 난간 없이 양끝을 밧줄로 묶은 널빤지 한 장을 놓았습니다. [원화와 지시문](../art_sources/duel-20261219/README.md)을 참고하세요. 판자의 높이와 처진 정도는 `G.FX.duel.arena`에서 맞춥니다.
- 기존 인물과 공격·반응 그림을 교체하면 `python -B -X utf8 tools/duel_wounds.py`로 가슴·발밑·칼날 위치를 다시 재고, 소영·제시카·제독의 방어 자세를 직접 확인하세요. 얼굴상·무릎상은 바뀌지 않았습니다.

### 탐험 지도에서 건축물이 놓이는 자리 (2026-12-20)

[기단과 비탈](terrain/ruin-grounds.webp)은 1,344×1,536화소의 투명 WebP입니다. 224×192화소씩 6열 8줄이며 한 줄에 기단 아래의 터 네 가지와 좌우 비탈 두 가지가 있습니다. [건물 8곳](terrain/ruin-details.webp)은 1,280×640화소, 한 칸은 320×320화소입니다. 각 건물의 여백을 바꾸면 `js/data/landscapes.js`의 `G.RUIN_DETAILS`에서 해당 칸의 실측 폭과 높이도 조정하세요.

지도에서 사용할 때 `js/art/ruin_setting.js`가 흙과 나무를 따로 얹습니다. 지형 그림에는 건물 그림자나 사각 배경을 넣지 않습니다.

### 자연 발견물 둘레의 사면 (2026-12-19)

[지도용 투명 WebP](terrain/nature-slopes.webp)는 가로 8칸, 세로 7칸으로 1,792×1,344화소입니다. 각 224×192화소 칸에 화강암, 이끼 벼랑, 빙퇴석, 사암, 사구, 초원, 석회질 단구를 줄마다 여덟 모습씩 담습니다. 원화와 마우스 선택 윤곽은 유지하고, 지면과 어울리도록 지도에서 발치를 덧그립니다. [블렌더 원본과 제작법](../art_sources/nature-fit-20261219/README.md)

### 초원과 사막, 소나무 (2026-12-18)

[그림판](terrain/grassland.webp)은 1,792×960 투명 WebP입니다. 가로 8칸씩 5줄로 우산 모양 아카시아, 풀과 이삭, 초원의 둥근 바위, 사막의 층진 바위, 소나무 순서입니다. 한 칸은 224×192 화소이며 칸 안에 투명 여백을 두고 밑동을 칸 높이의 93%에 맞춥니다. 바위의 발치는 게임에서 투명하게 흐립니다. [제작 코드와 그림 이름](../art_sources/land-balance-20261218/README.md) · [지도 비교](../artifacts/land-balance-20261218/index.html)

### 에오라부터 타파조까지 마을 거리 (2026-12-18)

316~326번 마을에서 교역소·시장·술집·여관·조합·사당·성문은 투명한 `exteriors/front/시설@번호.webp`를 씁니다. `plant-native-20261119/exterior_시설_번호.webp`는 풍경이 든 전경입니다. 거리용 파일을 바꿀 때는 실제 문턱과 술집 화덕 위치도 맞춰 주세요. [열 마을의 원화·파일과 문 위치](../art_sources/village-fronts-20261218/README.md) · [틀링깃](../art_sources/tlingit-20261218/README.md)

### 지역별 산과 나무 (2026-12-18)

[지역별 그림판](terrain/exploration-regions.webp)은 1,792×1,920 투명 WebP입니다. 가로 8칸, 세로 10줄이며 한 칸은 224×192입니다. 한 줄의 왼쪽 네 칸은 산, 오른쪽 네 칸은 나무입니다. 각 칸 가장자리에 투명한 여백을 두고 나무 밑동의 높이를 맞춥니다. `js/data/landscapes.js`에서 산은 `ridge-행-번호`, 나무는 `tree-reg-행-번호`로 읽습니다. 행은 0~9, 번호는 0~3입니다.

[Blender 원본과 지역별 참고 자료](../art_sources/land-regions-20261218/README.md) · [실제 지도에서 비교](../artifacts/land-regions-20261218/index.html)

### 도시의 낮과 밤 (2026-12-18)

거리 앞에 보이는 가로등은 `street-light/lamp-day.webp`, 종이등은 `paper-day.webp`, 화로는 `fire-day.webp`, 항구의 짐은 `cargo-day.webp`입니다. 각 소품에 낮(`day`), 노을(`dusk`), 밤(`night`) 세 벌을 둡니다. 투명 WebP의 크기와 윤곽, 여백을 세 벌 모두 똑같이 맞춰야 빛이 바뀔 때 흔들리지 않습니다.

배경·외관·실내 그림의 구도나 등불 위치를 바꾸면 `python -B -X utf8 tools/images.py` 다음에 `python -B -X utf8 tools/town_lights.py`를 실행해 `js/data/townlights.js`를 갱신하세요. 손으로 지정한 창과 문, 물가 위치도 함께 확인하세요. [원본과 조정 방법](../art_sources/town-light-20261218/README.md)

### 육상 탐험의 산줄기 (2026-12-18)

고산 그림판은 `terrain/exploration-alpine.webp`입니다. 1,280×1,040 투명 WebP에 256×208 크기의 그림을 5행 5열로 넣습니다. 위에서부터 외봉, 쌍봉, 빙설 능선, 톱날 능선, 판암입니다. 산기슭은 화면에서 바탕과 섞이므로 밑에 불투명한 땅이나 그림자를 붙이지 마세요. [블렌더 원본과 제작 방법](../art_sources/land-nature-20261218/README.md)

### 틀링깃 마을 거리 (2026-12-18)

거리의 일곱 시설은 `exteriors/front/시설@324.webp`를 먼저 씁니다. 마을 배경과 실내는 `plant-native-20261119/`의 기존 그림입니다. `exteriors/시설@324`는 풍경까지 들어간 전경 그림입니다. [원화와 문턱 위치](../art_sources/tlingit-20261218/README.md)

게임 폴더의 [그림 관리.cmd](<../그림 관리.cmd>)에서 코드와 한글 이름으로 검색할 수 있습니다. [사용법](../tools/그림관리.md)을 먼저 보세요. `managed/`는 하나의 코드만 분리한 그림, `_links-off.json`은 사람이 명시적으로 해제한 연결을 보관하는 전용 경로입니다. 처음 해당 작업을 할 때 생깁니다. 둘 다 임의로 지우면 목록을 다시 만들 때 연결이 바뀔 수 있습니다.

### 가문의 맹세와 세대 교체 (2026-12-18)

[사건 그림과 게임 화면 비교](../art_sources/retainer-20261218/index.html) · [한눈에 보기](../art_sources/retainer-20261218/preview.jpg) · [원화와 제작 지시문](../art_sources/retainer-20261218/prompts.json)

`family-events/retainer/`의 그림은 1881×836 WebP입니다. 이름 끝의 두 글자는 왼쪽부터 남성(m)과 여성(f)을 나타냅니다. 예를 들어 `mentor_fm.webp`는 여성 스승과 남자 제자입니다.

| 이름 | 왼쪽 | 오른쪽 | 표시 시점 |
| --- | --- | --- | --- |
| `oath_*` | 제독 | 가신 | 맹세를 받거나 가신장을 세울 때 |
| `mentor_*` | 스승 | 제자 | 스승을 정하거나 바꿀 때 |
| `aide_*` | 스승 | 새 제독 | 은퇴한 선대와 작별한 뒤 또는 선대의 장례 뒤 |

어머니가 아들에게 나침반을 건네는 그림은 기존 키 `family-events/female/35_adult_son_first_command`에 `managed/family-events/female/35_adult_son_first_command.webp`를 연결했습니다. 기존 파일도 남아 있습니다.

### 현재 인물 초상 규격 (2026-12-16)

[세 쌍 표본](../art_sources/portrait-standard-20261216/standards-contact.jpg) · [얼굴상 전후 대조표](../art_sources/portrait-standard-20261216/index.html) · [제작과 복구](../art_sources/portrait-standard-20261216/README.md)

- `portraits/`와 `maid-styles/`의 모든 얼굴상은 **448×448 투명 WebP**입니다. 이전 작업 기록의 384·512·640·1024·1254px 얼굴상과 PNG 파일명은 당시 규격입니다. 실제 경로는 그림 관리에서 확인하세요.
- 신데렐라처럼 머리와 어깨, 가슴이 보이도록 확정 무릎상에서 뽑습니다. 그림을 확대한 얼굴만 따로 그리거나 머리 장식·표정·의상을 바꾸지 않습니다. 목록과 도감은 이 파일을 바로 씁니다.
- 새 무릎상은 1024×1536 투명 WebP로 양 무릎을 온전히 담고 바로 밑에서 끝냅니다. 발·발목·뒤꿈치·발끝·신발이 한쪽이라도 보이면 다시 맞춥니다. 앉거나 다리를 올린 자세도 같습니다. 옛 그림을 만드는 도구를 다시 실행할 때도 이 기준을 우선합니다.

### 육상전 부대장

- `sprites/lw_cap_00.webp`부터 `lw_cap_27.webp`까지는 768×768 투명 그림입니다. 한 칸은 192×192이며, 오른쪽을 보는 인물의 발을 칸 안의 (96, 183)에 맞춥니다. 가로로 대기, 이동, 공격 준비, 공격 순입니다.
- 00~09는 지역 지휘관과 공용 복식, 10~17은 이야기 주인공과 주요 동료, 18은 말·갑주를 입은 말·낙타·코끼리의 보행, 19~27은 주인공 외모입니다. 줄 순서는 `js/data/landcaptains.js`에 있습니다. 기존 `lw_shu`, `lw_swords`, `lw_voyagers`의 전용 장수는 원래 그림을 씁니다.
- 공용 복식의 줄과 색은 `js/data/landcaptaincolors.js`에서 읽습니다. [그림 만드는 순서](../art_sources/landwar-captains-20261216/README.md)와 [부대장 도감](../art_sources/landwar-captains-20261216/index.html)에서 실제 무릎상과 결과를 비교할 수 있습니다. 얼굴상과 무릎상 키는 그대로 둡니다.

### 탐험 지도에 보이는 동물·새·벌레·수생 동물

`animal-tracking/reel-fish.webp`와 `reel-marine.webp`는 오른쪽을 보는 투명 그림을 320×320씩 4열 4행에 넣는다. `reel-cover.webp`는 주위에 숨을 곳이 없을 때 쓰는 바위다. 그림을 교체하면 `js/art/wildlife_map.js`의 칸 순서와 `js/data/seafx.js`의 크기도 맞춘다. 발견 전 지도에서 사용하며 발견·보고·다시 보기·도감은 기존 GIF, 끝 그림과 6열 재생판을 쓴다.

### 육상 탐험의 움직이는 동물

`animal-tracking/wild-*.webp` 12장은 각각 768×1152 투명 그림이다. 한 칸은 192×288이며 위쪽 192×192에는 온몸이, 아래쪽 192×96에는 움직일 다리의 각 마디가 들어간다. 칸의 위치와 기준점은 `js/data/wild_atlas.js`에 있다. 그림과 관절을 함께 다시 만드는 법은 `art_sources/land-wildlife-20261216/README.md`를 따른다.

기존 `effects/birds/`와 `effects/butterflies/`의 새·나비는 육상 단서와 재관찰에 함께 쓴다. 날갯짓 여덟 칸의 경계가 달라지면 `js/data/seafx.js`에서 `G.FX.wildlife.sky.edges`와 독수리의 `eagle` 좌표도 맞춘다. 기존 발자국, 도감, 특수 연출의 그림은 별도로 유지한다.

### 네 명의 탐험대

- `sprites/expedition-voyagers/*.webp`에 투명 원화 16장이 있다. 칸별 위치와 다리 범위는 `js/data/expedition_atlas.js`, 사람 키와 탈것 크기, 안장·바퀴 위치는 `js/data/seafx.js`의 `G.FX.party.voyagers`에서 조정한다. [원화와 교체 방법](../art_sources/expedition-crew-20261215/README.md) · [동작 확인](../test_expedition_formation.html)

### 가로 육상전

- `sprites/lw_{shu,swords,voyagers}.webp`는 전열의 장수 12명, `sprites/lw_powder.webp`는 불꽃·포연·흙기둥 그림이다. [원화와 다시 만드는 법](../art_sources/landwar-heroes-20261216/README.md)에 칸 순서와 발 위치를 적었다.

- `sprites/lw_squad_{crew,ranks,east,south,west,action}.webp`는 4×3칸, 칸마다 320×320, 발 기준은 (160,306)이다. 일반 병사와 지역 부대의 짝은 `js/art/landwarsquad.js`에 있다. 일반 병사와 지휘부 호위에는 `js/data/landwarmotion.js`의 지역별 동작 시트도 함께 쓴다. 추장·주술사 등 지휘부의 얼굴은 `js/data/landwarforces.js`에서 기존 초상 키로 고른다.
- `landwar/backgrounds/hf_{meadow,steppe,jungle,dunes,frost,stone}.webp`는 전장의 바탕이다. `js/art/landwarfield.js`가 도시 배경과 지역별 건물·산세를 함께 그린다. 원화와 다시 만드는 법은 [제작 기록](../art_sources/landwar-grid-20261215/README.md)에 있다.


이야기 동료의 새 그림은 `portraits/story-mates/<동료 ID>_<단계>.webp`와 같은 이름의 `_half.webp`에 둡니다. 단계는 `child`, `teen`, `young`, `mid`, `old`입니다. 각자 원래 나이에 쓰던 얼굴과 무릎상은 다른 경로에 그대로 있습니다. 자코모는 제독 카사노바와 그림을 함께 씁니다. [동료 원화와 연결](../art_sources/story-mates-20261215/README.md) · [무릎상 제작 순서](../art_sources/knee-lines-20261215/README.md)

제독·자녀·동료 그림을 모두 다시 내보낸 뒤에는 `art_sources/knee-lines-20261215/`의 `package.cjs`, `stand.cjs`, `children.cjs`를 차례로 실행합니다. 기존 파일의 무릎 위치와 손이 다르므로 한꺼번에 같은 높이를 잘라 내지 않습니다.

일반 제독의 5세·15세 그림은 `portraits/player-child/<외형>`과 `portraits/player-teen/<외형>`에서 읽습니다. 무릎상은 `characters/player_half_<외형>_child`, `_teen`입니다. 기본 제독은 이름을 생략하며 이야기 주인공은 전용 그림을 씁니다. [전체 205쌍 보기](../art_sources/players-growth-20261215/index.html) · [그림 52쌍 추가 기록](../art_sources/players-growth-20261215/README.md)

어린이 초상은 [변경 전후 비교](../art_sources/child-scale-20261215/index.html)와 [제작 기록](../art_sources/child-scale-20261215/README.md)을 참고하세요. 새 5세 원화의 얼굴상과 무릎상은 한 그림에서 함께 만듭니다. 5세·10세 얼굴은 눈과 입을 기준으로 얼굴 높이가 화면의 약 26% 이내가 되게 뽑습니다. 위로 들어 올린 손, 모자, 소품에 따라 조금 더 넓게 잡습니다. 이야기·가족 그림을 원화에서 다시 만들 때는 마지막에 `node art_sources/child-scale-20261215/package.cjs`를 실행합니다.

일반 제독 41종과 이야기 주인공 5명은 거리 동작 그림 40종을 나누어 씁니다. 아드리안은 두 모드에서 모두 검은 코트의 선장(`blackcoat_captain`)과 같은 걸음과 일기토 동작을 씁니다. `characters/<외형>/motion/`에서 `stride_walk`·`stride_run`은 8×1, `walk`·`run`·`back`은 7×7, `idle`은 6×6입니다. 서 있을 때는 `walk` 첫 칸을 씁니다. 걷기·달리기 낱장은 보폭 시트와 같은 순서와 크기로 맞춥니다. 시트를 교체하면 `python -X utf8 tools/hero_motion_alignment.py --write`로 `js/data/heromotion.js`의 칸별 위치를 다시 계산합니다. [동작별 보기](../art_sources/hero-motion-20261214/index.html) · [그림 배치와 검사](../art_sources/hero-motion-20261214/README.md)

일반 항해에서 이야기 주인공 다섯 명의 어린 시절과 소년·소녀 시절 그림은 `portraits/story-player/`의 `navigator_white`, `jessica`, `adrian`, `arslan`, `soyoung` 뒤에 `_child`(5세) 또는 `_teen`(15세)을 붙입니다. 새 얼굴상은 448×448 투명 WebP, 같은 이름에 `_half`를 붙인 무릎상은 1024×1536 투명 WebP입니다. 20·40·70세의 경로는 [성장 초상첩](../art_sources/story-heroes-20261215/index.html)에서 그림을 누르면 확인할 수 있습니다. 새 두 제독과 가족의 그림을 함께 쓰는 경로는 `tools/images.py`의 `story_player_files`에서 정합니다. [원화와 제작 기록](../art_sources/story-heroes-20261215/README.md)

「돌아오는 배의 값」은 선택 화면과 본편 시작 나이인 18세부터 청년 초상 `arslan`과 `arslan_half`를 씁니다. 시장에서 떠올리는 어린 아르슬란은 `portraits/npc/ar_YA`를 씁니다. 70세 이야기 복장은 `arslan_crown_elderly`와 `arslan_cardinal_elderly`입니다.

난파선 26척의 인양 GIF는 `discoveries/`, 마지막 장면과 게임용 재생 시트는 `discovery-ends/`, `discovery-sheets/`에서 읽습니다. 산타 마리아호·플로르 데 라 마르호·안티키테라 난파선·노아의 방주는 각 폴더의 `shipwrecks/`에 새 인양 장면이 있고, 기존 발견 기록도 열어볼 수 있습니다. 배에서 떼어 낸 선수상은 조선소와 수첩에서 같은 `figureheads/bow_<발견 ID>.webp`를 씁니다. [난파선 26척과 선수상, 추가 발견 그림](../artifacts/shipwreck-art-20261213/index.html)

조선 자택 잔치의 해외 손님은 `portraits/mates/`의 `fc_wen`(육문연), `fj_shin`(아라이 신노스케), `fv_an`(응우옌 반 안), `fi_qais`(미르자 카이스)를 씁니다. 얼굴상은 448×448이고 같은 이름의 `_half.webp`가 1024×1536 무릎상입니다. [해외 손님 초상 모아 보기](../art_sources/joseon-feast-foreign-20261213/preview.jpg)

조선 자택 잔치의 이도겸·조무현·정해람·송현우는 `portraits/mates/fg_*`, 도깨비는 `portraits/legendary/dokkaebi`에서 읽습니다. 얼굴상은 448×448, 같은 이름의 `_half.webp`는 1024×1536 투명 무릎상입니다. [다섯 쌍 모아 보기](../art_sources/joseon-feast-20261213/preview.jpg)

개척 도시의 거리 전경은 `backgrounds/colonies/`에서 읽습니다. 첫 상륙지는 `shore_pioneer`, 1~2단계는 후보지의 해안 환경, 3~4단계는 `town_국가코드`를 씁니다. 거리의 정면 건물은 `exteriors/front/colonies/`에 높이 520px의 투명 WebP로, 같은 건물의 실내는 `interiors/colonies/`에 1536×864 WebP로 넣습니다. 새 정면 원화의 문턱은 `tools/exterior_doors.py`에서 맞춥니다. [건물별 제작 요청과 파일 목록](../art_sources/colony-towns-20261212/prompts.json)

항해·육상 탐험의 지형과 식생은 `terrain/exploration-trees.webp`와 `exploration-canopy.webp`(각각 768×768), `exploration-relief.webp`(1024×832), `exploration-plants.webp`와 `exploration-river.webp`(각각 576×448)에 나눠 담습니다. 모두 4×4 투명 WebP이며 `js/data/landscapes.js`의 `G.EXPLORATION_*` 순서를 따릅니다. 나무는 두 판에서 같은 칸이 같은 수종입니다. 밑동 아래로 뿌리가 나오지 않도록 원화 여백을 조정합니다. 강둑 그림은 윗줄부터 상류 바위·상류 풀·하류 자갈·하류 풀입니다. [원화와 그림판 갱신 방법](../art_sources/exploration-20261216/README.md)

아프리카의 열대 초원 식생은 `terrain/savanna-foliage.webp`(768×1024, 투명 WebP)를 씁니다. 아카시아와 관목은 각각 세 가지, 마른 풀은 네 가지, 물가 풀은 두 가지입니다. 그림 영역은 `js/data/landscapes.js`의 `G.SAVANNA_FOLIAGE`, 군락 밀도와 수종별 크기는 `js/data/seafx.js`의 `terrainBiomes.vegetation.savanna`에 있습니다.

만리장성의 탐험 지도 그림은 `terrain/greatwall.webp`(512×576, 투명 WebP)입니다. 위쪽 256×256 네 칸에는 평지붕 망루·기와지붕 망루·관목이 난 바위 능선·무너진 성벽을 담았습니다. 맨 아래에는 성벽에 이어 붙이는 밝은 기단석과 회벽돌 재질이 있습니다. 산비탈의 음영 `terrain/greatwall-relief.webp`는 `tools/world_detail/greatwall_relief.py`가 NOAA ETOPO 2022 고도에서 만듭니다.

아마존 저지대의 식생은 `terrain/amazon-foliage.webp`(768×1024, 투명 WebP)에서 읽습니다. 1~2줄에는 카폭나무·덩굴 무화과나무·아사이야자와 부채야자·넓은잎 풀·고사리가 있습니다. 3~4줄에는 낮게 퍼진 수관, 두 층으로 자란 덤불, 낮은 야자 군락, 가는 풀 무리, 키가 다른 활엽수 두 그루, 강둑 풀이 있습니다. 각 그림의 영역은 `js/data/landscapes.js`의 `G.AMAZON_FOLIAGE`에 있습니다.

다른 열대 저지대의 습윤 활엽수림도 이 그림판의 수관과 숲 바닥을 씁니다. 지역별 나무와 야자, 큰 나무의 배합은 `js/data/seafx.js`의 `terrainBiomes.vegetation.rainforest`에서 조정합니다.

하롱 만의 지도 그림은 `terrain/halong-islets.webp`(640×320, 투명 WebP)입니다. 석회암 섬 다섯 개 사이에 바다가 비칩니다. 탐험·항해·해도의 위치와 너비는 `js/data/landscapes.js`의 `halong-islets`에서 조정합니다.

팡아 만의 바위섬은 `terrain/phangnga-islets.webp`, 몽블랑의 빙하는 `terrain/mont-blanc.webp`, 데빌스 타워의 돌기둥은 `terrain/devils-tower.webp`를 씁니다. 수르트세이는 `terrain/surtsey.webp` 위에 분화구 수증기와 해안의 물거품을 따로 그립니다. 네 그림 모두 투명 WebP입니다.

하롱베이와 팡아 만의 해무·잔물결은 탐험·항해 화면에서 움직입니다. 원화의 바위 밑동이 바뀌면 `js/data/seafx.js`의 `karstBays`에서 각 섬의 수면 너비와 반사광이 닿는 선(`water`, `lips`)도 맞춰 주세요.

탐험 지도 이름표는 투명 원화의 실루엣과 실제 호수·강·해안선에서 마우스까지의 거리를 따릅니다. 지도 원화나 그림의 가장자리를 바꾸면 `python tools/map_ruins/bake_hit_shapes.py`로 `js/data/nature_hit_shapes.js`를 다시 만듭니다.

겨울에 눈이 쌓이는 열두 곳은 `terrain/nature-frost.webp`에서 각 지형의 나뭇가지와 마른 바위 부분만 겹쳐 그립니다. 열려 있는 호수의 물빛은 그대로 비칩니다. 원화를 교체한 뒤 `python tools/map_ruins/bake_nature_frost.py`를 실행하면 새 그림에 맞는 눈덧칠을 얻습니다.

자발 샴스의 석회암 절벽, 야를룽의 강 골짜기, 우유니의 소금껍질, 비니쿤카의 광물 능선은 `terrain/jebel-shams-limestone.webp`, `terrain/yarlung-gorge.webp`, `terrain/uyuni-salt-crust.webp`, `terrain/vinicunca-mineral-ridge.webp`를 씁니다. 물안개와 모래바람의 시작점은 `js/data/landscapes.js`의 각 그림 좌표에 맞춥니다. 원화가 바뀌면 `python tools/map_ruins/bake_hit_shapes.py`로 이름표가 반응하는 윤곽을 다시 만듭니다.

마욘·아라라트·에트나·클류쳅스카야 같은 화산은 `js/data/seafx.js`의 `groundDisaster.volcano.summitArt`에서 지도 원화와 분화구 중심을 연결합니다. `center`는 왼쪽 위에서 잰 가로·세로 비율입니다. 캄차카의 베지먄니와 하와이의 마우나로아는 실제로 이웃한 화산이라 각각 `nearbyArt`의 원화와 좌표를 씁니다.

카스피 해의 갈대·암반은 `terrain/caspian-shore.webp`, 페리토 모레노 빙벽과 얼음 조각은 `terrain/perito-icefront.webp`입니다. 각 원화에서 물에 해당하는 부분을 투명하게 두면 지도의 수면이 그 사이로 보입니다. 후지산의 `fuji-snow-cone`와 `fuji-summer-cone`는 똑같은 크기와 분화구 좌표를 공유합니다.

성산일출봉·마푸아 바에아·카프리·세이셸·갈라파고스의 투명 지도 원화는 `terrain/`의 `seongsan-coast`, `mapuavaea-coast`, `capri-coast`, `seychelles-coast`, `galapagos-coast` WebP입니다. 쿡 제도의 세 모래섬은 `cook-motus`, 자이언츠 코즈웨이의 현무암 계단은 `causeway-basalt`, 그랜드뱅크스의 빙산은 `grandbanks-ice`를 씁니다. 물거품이 닿는 선은 `js/data/landscapes.js`의 `LANDSCAPE_WATERLINES`에 원화 너비와 높이의 비율로 기록합니다. 파도의 주기는 `js/data/seafx.js`의 `terrainCoast.swashSeconds`, 각 바위에서 물이 오가는 폭은 `shoreSurf.sites`에서 조정합니다.

설산·절벽·화산호의 원화는 `terrain/` 아래에 있습니다. 백두산 천지와 한라산 백록담은 `baekdu-cheonji`와 `hallasan-baengnokdam`, 금강산은 `geumgang-peaks`, 몽블랑·아이거·돌로미티·엘브루스는 `mont-blanc`, `eiger-north`, `dolomites-towers`, `elbrus-domes`입니다. 원화 크기와 발치 좌표는 `LANDSCAPE_SPRITES`와 `LANDSCAPE_FORMATIONS`에 있습니다. 화산호는 실제 분화구에 맞춰 `js/art/volcano.js`에서 그립니다.

사막·골짜기·습지의 원화도 같은 방식으로 교체합니다. `namib-dunes`와 `taklamakan-dunes`는 모래 능선, `jiuzhaigou-valley`와 `plitvice-cascades`는 숲속 호수와 폭포, `ngorongoro-caldera`와 `danakil-salts`는 초원 분지와 소금 광천입니다. 안개·눈·모래가 생기는 위치는 `LANDSCAPE_AIR_SOURCES`의 정규화 좌표로 맞춥니다. 강·호수·산호초의 물결은 `js/art/nature_water.js`에서 지도의 수면 안에 그립니다. 물길 자료나 발견물의 물가 좌표가 달라지면 `node tools/map_ruins/bake_water.cjs`로 물가 경계를 다시 계산할 수 있습니다.

지역 복식 제독 열 명은 5·15·20·40·70세의 투명 얼굴상(512×512)과 무릎상(1024×1536)을 씁니다. 마을에서는 `characters/<외형 ID>/motion/`, 일기토에서는 `duel/fighters/`와 `duel/fighters_ext/`, 필살기에서는 `duel/cutins/<외형 ID>.gif`를 읽습니다. [외형별 성장과 동작 보기](../art_sources/regional-players-20261211/index.html)

「하나의 갈대의 해」에서는 치말포포카·익스틀릴소치틀·공물 관리·메시카 귀족·늙은 귀족의 투명 얼굴상(384×384)과 무릎상(1024×1536)을 씁니다. 동료가 된 치말포포카도 같은 원화를 쓰며, 트라파 공물 창고부터 궁의 뜰까지 여섯 장면은 `legend-events/aztecrise_*.webp`(1881×836)입니다. [초상과 사건 그림 모아 보기](../art_sources/aztecrise-20261211/preview.jpg)

「태양의 술 장식」은 쿠라 오클로·와스카르·키스키스의 `portraits/history/` 초상과 루미냐위의 `portraits/mates/h_rumi` 초상을 씁니다. 얼굴상은 448×448, 같은 인물의 `_half.webp`는 1024×1536 투명 무릎상입니다. 툼베스부터 두 결말까지의 사건 그림은 `legend-events/incasun_*.webp` 일곱 장이며 각각 1881×836입니다. [초상 모아 보기](../art_sources/incasun-20261211/portraits.jpg) · [사건 그림 모아 보기](../art_sources/incasun-20261211/events.jpg)

아인슈타인의 문 사건은 `legend-events/einstein_welcome.webp`, `einstein_lina.webp`, `einstein_farewell.webp` 세 장을 차례로 보여 줍니다. 모두 1881×836이며 마지막은 문틈에서 혀를 내민 얼굴입니다. 대화에서는 기존 `portraits/history/albert_einstein` 얼굴상과 무릎상을 씁니다. [세 장면 모아 보기](../art_sources/einstein-event-20261211/preview.jpg)

도로시와 토마스 에디슨의 얼굴상은 `portraits/legendary/dorothy.webp`와 `edison.webp`(448×448), 무릎상은 같은 이름의 `_half.webp`(1024×1536)입니다. 다섯 사건 장면은 `legend-events/dorothy_{house,shoes,home}.webp`와 `legend-events/edison_{storeroom,hidden}.webp`(1881×836)입니다. [그림 아홉 장 모아 보기](../art_sources/dorothy-edison-20261211/preview.jpg)

조선에서 출발한 항해의 지리 발견 16종은 `discoveries/joseon/<모항 번호>/<발견 ID>.gif`를 씁니다.
한양은 190, 「바닷길 노래」의 한산도는 229입니다. 마지막 그림과 재생 시트도
`discovery-ends`와 `discovery-sheets` 아래 같은 이름을 씁니다.

이야기 선택 수첩은 `ui/storyselect/chart-world.webp`의 쪽빛 세계 항해도, `chart-eu.webp`의 유럽 채색 지도, `chart-ea.webp`의 동아시아 수묵 지도를 읽습니다. 세 장은 게임 지형의 같은 경위도 범위를 본떠 그렸습니다. `setting-<이야기 ID>.webp`는 초상 뒤에 놓는 직업 배경입니다.

같은 폴더의 `figures.webp`는 투명한 13열×5행 시트입니다. 위부터 마테우스·제시카·아드리안·아르슬란·김소영이고, 한 칸은 110×160입니다. 첫 열은 각 제독의 거리 보행 시트에서 정지 칸을 가져왔습니다. 나머지 열은 거리 인사 동작이며, 아르슬란은 전용 원화로 손을 가슴에 대고 허리를 숙입니다.

Claude 작업본에 추가된 함포와 신기전 화차, 사건 물품은 `items/`의 256×256 투명 WebP를 쓴다. 이관본에서는 암보이나 소지품 3점에 새 그림이 표시된다. [미리보기·제작 기록](../art_sources/claude-item-art-20261210/README.md)

조선소 개별·일괄 개조는 `items/naval_gun_<함포 ID>.webp`를, 주력 포탄과 추천 포탄은 `items/naval_ammo_<포탄 ID>.webp`를 읽습니다. 함포 23종과 포탄 17종은 256×256 투명 WebP입니다. [데미캐논포 원화·고증 자료](../art_sources/naval-demicannon-20261209/README.md) · [조선소 26문 장착 화면](../artifacts/naval-item-art-20261209/shipyard-demicannon.png)

비밀 승선 뒤 입항할 때 왕족 13명이 `events/ball/princes/<동료 ID>.webp` 사건 그림을 띄운다. 입항 장면은 플레이어의 시점에서, 무도회 귓속말 `dance_whisper.webp`는 두 사람의 뒷모습으로 그렸다. 모두 1881×836 RGB다. [무도회와 입항 장면 14장](../art_sources/ball-prince-stories-20261207/preview.jpg) · [원화와 생성 지시](../art_sources/ball-prince-stories-20261207/PROMPTS.md).

마녀 19명 추가 초상(2026-12-07)은 `portraits/witches/<동료 ID>.webp`와 `_half.webp`를 쓴다. 기존 마녀 11명은 얼굴을 구별했고, 새 마녀 8명은 제 얼굴을 갖고 시작한다. 얼굴상 448×448, 무릎상 1024×1536의 투명 WebP다. [첫 10명](../art_sources/witch-portraits-expanded-20261207/preview-1.jpg) · [나머지 9명](../art_sources/witch-portraits-expanded-20261207/preview-2.jpg) · [내장 ImageGen 제작 지시와 원화](../art_sources/witch-portraits-expanded-20261207/prompts.json).

무도회의 왕족 13명은 `portraits/mates/bg_*.webp` 얼굴상과 같은 이름의 `_half.webp` 무릎상을 읽는다. 얼굴상은 448×448, 무릎상은 1024×1536이며 모두 투명 WebP다. [초상 13쌍](../art_sources/ball-princes-20261207/preview.jpg) · [원화 제작 기록](../art_sources/ball-princes-20261207/PROMPTS.md)

마녀 초상(2026-12-07)은 `js/data/wanderers.js`에서 출신 설정에 따라 `portraits/witches/`의 얼굴상과 같은 이름의 `_half` 무릎상을 연결한다. 기존 PNG는 얼굴상 512×512, 무릎상 1024×1536이다. 카리브 출신 티투바의 투명 WebP 두 장은 [기존 전용 보행 원화의 여섯째 자세](../art_sources/witch-portraits-20261207/tituba-frame.png)에서 잘라 448×448과 1024×1536으로 맞췄다. 무도회의 그리젤다는 `portraits/legendary/w_thistle` 한 쌍을 쓴다. [마녀 25명 얼굴상·무릎상 미리보기](../art_sources/witch-portraits-20261207/preview.jpg).

플레이어 일기토 필살기 30종(2026-12-07)은 `duel/cutins/<ID>.gif`와 그 아래 `events-20261124/`·`events-arslan/`의 정지 그림을 읽는다. 위엄 있는 제독과 아르슬란은 새 베기 자세를 쓰며 이강희는 이전 GIF와 정지 그림을 쓴다. GIF는 다섯 장을 900ms 동안 한 번 재생한다. [실제 재생과 다섯 컷](../art_sources/player-cutins-20261207/preview/index.html) · [원화·포장·검사](../art_sources/player-cutins-20261207/README.md)

육상에서 만나는 현지 주민은 탐험대가 선 위치에 따라 `portraits/npc/native-elders/<권역>.webp`의 노인 얼굴상을 쓴다. 같은 인물의 `_half.webp`는 무릎상 대화에서 읽는다. 24개 권역에 김소영의 대화 구도를 따른 640×640 얼굴상과 1024×1536 무릎상을 하나씩 두며, 모두 투명 배경이다. [초상 24쌍 미리보기](../artifacts/native-elders-20261206/preview.jpg).

육상 탐험의 캠프파이어는 주민에게 선물을 건넨 뒤 하룻밤을 대접받을 때 `outcomes/native_campfire.webp`(1440×600)를 띄운다. 그림을 받지 못하면 코드로 그린 모닥불을 띄운다.

아르슬란 일행 네 명(2026-12-05)은 `characters/arslan/motion/`의 제독 보행과 `characters/mates/<ID>/walk.webp`의 동료 보행을 쓴다. 동료는 380×444 칸 8개(1520×888)로, 일기토는 432×304 칸 24개(2592×1216)로 맞췄다. `duel/cutins/<ID>.gif`는 1060×380에서 5컷·900ms를 한 번 재생한다. 같은 크기의 정지 그림은 `duel/cutins/events-arslan/`에 있다. [제작 원화·규격](../art_sources/arslan-motion-20261205/README.md) · [보행](../art_sources/arslan-motion-20261205/walk-preview.jpg) · [일기토](../art_sources/arslan-motion-20261205/duel-preview.jpg) · [필살기 다섯 컷](../art_sources/arslan-motion-20261205/cutin-frames.jpg).

제독 29종 거리 동작·추가 여성 13종 전투(2026-11-24): 남성 14·여성 15종의 모든 거리 동작을 전용 시트로 맞췄다. 직업별 여성 13종의 세 단계 얼굴·무릎상 78개와 일기토·필살기 그림 104개를 추가했다. 배경 잔여 원화 18장을 수정했다. [거리 동작·667개 묶음](../artifacts/hero-street-20261124/index.html) · [추가 여성 전체·481개 묶음](../artifacts/hero-women-20261124/index.html) · [제작·지시문·검사](../docs/art/hero-women-20261124.md) · [배경 수정 전후](../artifacts/hero-background-20261124/index.html). [최종 투명 원화·기본 파일명 51개 수정](../artifacts/hero-background-followup-20261124/index.html) — 초기 원화가 남은 기본 경로도 최종 투명본으로 교체했다.

제독 16종 새 동작(2026-11-24): 여성 제시카·김소영과 남성 14종의 `characters/<외형>/motion/{walk,stride_walk}.webp`, `duel/fighters/`·`fighters_ext/` 전투 시트와 `duel/cutins/` 필살기 GIF·`events-20261124/` 정지 사건샷. 제시카의 칼과 소영의 칼·부채 손 모양 수정본을 포함한다. [전체 미리보기·ZIP](../artifacts/hero-motion-20261124/index.html) · [원본·프롬프트·검사](../docs/art/hero-motion-20261124.md).

현상수배 전단지(2026-11-21): 현상금 대상 156명의 `wanted/<id>.webp` 초상을 `ui/wanted/parchment-20261121.png` 양피지 틀에 얹는다. 게시판 원화는 `ui/wanted/board-20261121.png`이며 두 파일 모두 manifest에 등록했다. 개별 이름·해적단·현재 현상금은 게임에서 표시한다. [156명 전체 미리보기](../artifacts/wanted-style-20261121/index.html) · [제작·검증](../docs/art/wanted-style-20261121.md) · [원화 생성 지시문](ui/wanted/prompts-20261121.json).

식물 증거·새 원주민 마을 전체 시설(2026-11-19)은 `plant-native-20261119/<ID>.webp`의 261개 전용 원화를 쓴다. 식물 96개는 256×256 투명, 마을 11개와 시설 외부·내부 154개는 1536×864다. `tools/plant_native_art_20261119/asset-overrides.json`으로 논리 키 368개를 우선 연결한다. [전체 갤러리](../artifacts/plant-native-art-20261119/index.html) · [원본·프롬프트·ZIP·검증](../docs/art/plant-native-art-20261119.md).

누락 발견물·전리품 보완(2026-11-19): `lich`·`werewolf`·`deadknight`·`worldtree`의 GIF·끝 장면·24칸 시트 12개와 `items/pl_*.webp` 8개·`items/ps_*.webp` 7개의 투명 전용 그림을 추가했다. [원본·프롬프트·규격·검증](../docs/art/missing-catalog-art-20261119.md) · [전체 미리보기](../artifacts/missing-catalog-art-20261119/report.html).

인간형 괴물 7종의 만남·결말 사건샷(2026-11-19)은 `monster-events/<괴물>_<장면>_20261119.webp`의 1881×836 전용 원화 21장을 쓴다. 실제 이야기의 만남과 두 선택지에 연결하며 원본·생성 지시문·미리보기·ZIP을 보존한다. [전체 그림과 제작·검증](../docs/art/monster-event-shots-20261119.md).

새 발견 유물·괴물 전리품 54종(2026-11-18)은 `creature-items-20261118/<ID>.webp`의 256×256 RGBA 무손실 전용 원화를 쓴다. 머리 박제 20종은 무광 질감과 쓸쓸한 표정으로, 화석 6종·부채 2종·새끼와 알 16종·유물 10종은 각각의 물건 형태로 제작했다. 기존 원화와 논리 키를 보존하며 `tools/creature_item_art_20261118/asset-overrides.json`으로 우선 연결한다. [전체 그림·원본·지시문](../artifacts/creature-item-art-20261118/index.html) · [제작·검증](../docs/art/creature-item-art-20261118.md).

위구르·몽골·티베트·만주 남성 항해사 30쌍(2026-11-17)은 `portraits/mates/steppe-windsalt/<ug01~08|mo01~10|tb01~06|mj01~06>.webp`의 512×512 얼굴상과 `_half.webp`의 1024×1536 투명 무릎상을 쓴다. 전통복·기마병·장군·상의 탈의를 섞고 얼굴과 옷을 같은 게임 회화풍으로 맞췄다. 서로 다른 작업 동작과 강한 표정·미소·웃음을 표현했다. 30명 모두 지역별 첫 직접 발견일부터 5년/3명·40년 재추첨 영입 자료에 연결했다. [전체 미리보기·원본·생성 기록](../docs/art/steppe-windsalt-20261117.md) · [등장 규칙·검증](../docs/steppe-crew-20261117.md).

인도양 여성 항해사 30쌍(2026-11-17)은 `portraits/mates/indian-ocean-windsalt/io01~30.webp`의 512×512 얼굴상과 `_half.webp`의 1024×1536 투명 무릎상을 쓴다. 내장 ImageGen으로 얼굴과 옷을 같은 게임 회화풍으로 그렸으며 웃음·미소·머리·복식·항해 동작을 나눴다. 각 인물은 인도항로 발견 뒤 순환 영입 자료에 연결했고 기존 `african-windsalt/af01~30`도 희망봉 발견 뒤 영입 후보로 등록했다. [전체 미리보기·원본·프롬프트·검증](../docs/art/indian-ocean-windsalt-20261116.md) · [두 집단 등장 규칙](../docs/discovery-crew-20261117.md).

혼인·가족 항해 업적 5종(2026-11-16)은 `achievement-events/{casanova,uijawang,family_cruise,love_impossible,around_world_80}.webp`의 1881×836 전용 장면을 쓴다. 젊은 제독의 혼례, 노년의 연회, 가족 항해, 다국적·다인종 성인 아내들의 선상, 빠른 세계일주 귀환을 게임 회화풍으로 제작했다. [전체 그림·원본·프롬프트·검증](../docs/art/family-voyage-achievements-20261116.md).

「해방자」 업적샷(2026-11-16)은 `achievement-events/liberator.webp`의 1881×836 게임 회화풍 장면을 쓴다. 아프리카 흑인 항해사들이 갑판에서 함께 항로를 정하고 환호하는 전용 원화이며, 업적 달성과 도감에 연결했다. [원본·제작 프롬프트·검증](../docs/art/liberator-achievement-20261116.md).

아프리카 동물 장신구·북방 코트 15종(2026-11-16)은 `items/african_*.webp` 10장·`items/furcoat_*.webp` 5장의 256×256 투명 그림을 쓴다. 기존 업적샷 5장도 사람과 손에 맞는 장신구 크기로 수정했다. [새 품목·원화·프롬프트·검증](../docs/art/africa-fur-items-20261116.md) · [업적샷 전후 비교](../artifacts/market-collection-achievements-20261116/scale-fix-20261116/comparison.jpg).


보석·장신구·약재 수집 업적샷 9종(2026-11-16)은 `achievement-events/collect_{jewel10,jewel25,jewel50,jewel_regions,legend_jewels,medicine5,medicine10,medicine20,market70}.webp`의 1881×836 장면을 쓴다. [전체 그림·원본·프롬프트·검증](../docs/art/market-collection-achievements-20261116.md).


시장 장신구·보석·약 70종(2026-11-16)은 `items/regional_jewel_<지역>_<번호>.webp` 44종, `items/regional_legend_<번호>.webp` 6종, `items/regional_medicine_<번호>.webp` 20종의 256×256 투명 원화를 쓴다. [전체 그림·원본·프롬프트·검증](../docs/art/regional-item-art-20261116.md).


아프리카 남성 항해사 30명(2026-11-16)은 `portraits/mates/african-windsalt/af01~af30.webp`(얼굴 512×512), 같은 이름의 `_half.webp`(무릎 1024×1536) 투명 원화 60장을 쓴다. 흰 셔츠 10명·상의 탈의 10명·전통 복장 10명이며, 전통 복장 중 4명은 화려한 부족 복식이다. [전체 미리보기·제작 기록](../docs/art/african-windsalt-20261116.md).

초대받지 못한 세 사도(2026-11-15)는 `portraits/mates/apostle_{dionysus,poseidon_grey,hades}*.webp` 6개를 쓴다. 기존 원화를 복사해 니칸드로스의 포세이돈 초상을 유지하며, 두 포세이돈 사도의 하이파이브를 포함한 사건 원화는 `olympian-events/uninvited_*.webp` 5개, 투명 보상 아이콘은 `items/ua_*.webp` 3개다. [원화·포장·프롬프트·사건·검증](../docs/art/uninvited-apostles-20261115.md).

12신의 사도(2026-11-15)는 `portraits/mates/apostle_<slug>.webp`와 `_half.webp` 24개를 쓰며, 신의 호칭 대신 칼리스테·멜리사 등 고유 이름을 표시한다. 만남 원화 12개·남녀 각 6명 동행 2개는 `olympian-events/`, 두 완성 업적 원화는 `achievement-events/olympian_*.webp`에 있다. 데메테르 만남은 여분 손을 제거한 수정본이다. [전체 원화·사건·프롬프트·검증](../docs/art/olympian-apostles-20261115.md).

유럽 철새 30명(2026-11-15)은 `portraits/mates/windsalt-men/<pt|en|es|de|nl><01~06>.webp`(얼굴 512×512), 같은 이름의 `_half.webp`(무릎 1024×1536) 투명 원화 60장을 쓴다. 각 인물의 서로 다른 동작과 얼굴상·무릎상을 1487년부터 10명씩 배정하는 40년 반복 모집에 연결했다. 현재 국적·등장 지역은 영국·스페인·포르투갈·네덜란드 네 나라이고, `de` 파일명은 저장 호환을 위해 유지한 초기 제작 번호다. [등장 규칙·지역·검증](../docs/art/windsalt-crew-20261115.md).

조선 여성 동료 20명(2026-11-15)은 `portraits/mates/krcrew_<이름>.webp`(얼굴 512×512), 같은 이름의 `_half.webp`(무릎 1024×1536) 투명 원화를 쓴다. 첫 10명은 언어 외 특기 5개, 새 10명은 2~3개이며 1480년부터 3년마다 한 명을 추첨한다. [특기 배분·3년 주기·실제 화면·원본 대응](../docs/art/korea-crew-20261115.md).

일본 여성 항해사 10명(2026-11-14)은 `portraits/mates/jpcrew_<이름>.webp`(얼굴 512×512), 같은 이름의 `_half.webp`(무릎 1024×1536) 투명 원화를 쓴다. 1550년부터 5년마다 2명을 추첨해 일본에서 모집하며, 25년마다 순서를 새로 섞는다. [얼굴·무릎 미리보기·프롬프트·등장 규칙·검증](../docs/art/japan-crew-20261114.md).

강서대묘와 새 아이템 5종(2026-11-14)은 `discoveries/gangseo.gif`·`discovery-ends/gangseo.jpg`·`discovery-sheets/gangseo.webp`, `map-discoveries/completion/gangseo.webp`, `relics/r_sasindo.webp`, `items/xy_{last_sutra,golden_staff,butterfly_pin,curry_recipe}.webp`를 쓴다. 발견 GIF는 16장·9.82초, 재생 시트는 24칸, 지도 외관은 512×512 투명, 아이템은 256×256 투명이다. [미리보기·원본·프롬프트·검증](../docs/art/new-art-20261114.md).

새 발견 장면 42종과 누락 증빙 원화 333종(2026-11-11 추가 자료)을 연결했다. 발견물은 `discoveries/<ID>.gif`·`discovery-ends/<ID>.jpg`·`discovery-sheets/<ID>.webp`의 24프레임 세트, 유물 289종은 `relics/<ID>.webp`, 발견 지도 18종·구입 단서 26종은 `items/evidence_<ID>.webp`의 256×256 투명 그림을 쓴다. [전체 그림](../artifacts/discovery-art-20261111/report.html) · [원본·제작 지시문·검증](../docs/art/discovery-art-20261111.md).

새 소지품 43종(2026-11-11)은 `items/<아이템ID>.webp`의 256×256 투명 원화를 쓴다. 전설 갑옷 5·소중한 물건 16·서적과 해도 2·사건 물품 20종이며 기존 436개 소지품 원화는 보존했다. [전체 미리보기·원본·프롬프트·검증](../docs/art/new-item-art-20261111.md).

교역 업적샷 6종(2026-11-10)은 `achievement-events/bigdeal_{eu,af,as,am,oc}.webp`·`tradeking.webp`의 1881×836 장면을 쓴다. 지역별 항구와 거래 물품을 구분하며 업적 달성 대화·도감에 함께 연결했다. [미리보기](../artifacts/trade-achievement-shots-20261110/preview.jpg) · [제작 지시문](../tools/trade_achievement_shots_20261110_prompts.json).

2026-11-09 네덜란드 2명·벨기에 2명·독일 3명은 `maid-styles/lowlands/2~5`·`germany/9~11`에 추가했다. 각 키의 `.webp`는 448×448 얼굴상, `_half.webp`는 같은 원화의 1024×1536 투명 무릎상이다. [미리보기·참고 비교·생성 지시문·14장 묶음](../docs/art/lowlands-german-maids-20261109.md).

이집트·튀니지·알제리 여급 7쌍(2026-11-09)은 `maid-styles/arabia/20~26`에 추가했다. 각 `.webp`는 448×448 얼굴상, `_half.webp`는 1024×1536 투명 무릎상이며 같은 원화의 얼굴·표정·의상을 쓴다. [전체 미리보기·생성 프롬프트·14장 묶음·검증](../docs/art/northafrica-maids-20261109.md).

2026-11-09 첨부 참고 여급 10쌍은 `maid-styles/korea/7~8`(조선 2), `china/37~39`(중국 3), `seasia/7~8`(필리핀 2), `tropic/13~15`(인도네시아 3)에 추가했다. 각 키의 `.webp`는 448×448 얼굴상, `_half.webp`는 1024×1536 투명 무릎상이다. [그림·참고 비교·생성 지시문·묶음](../docs/art/asian-maids-20261109.md).

발견·전설 선수상 중 발견 장면을 대신 쓰던 37종에 `figureheads/<ID>.webp`의 192×192 투명 전용 조각 그림을 추가했다.
기존 원화 75종을 포함해 전체 선수상 112종이 해당 물건의 그림을 쓴다. [전체 미리보기·원본·생성 프롬프트·검증](../docs/art/figureheads-20261107.md).

동남아 네 사건 묶음의 새 인물 37명은 `portraits/history/{sa,md,sm,sj}_*`·`portraits/mates/{md,sm,sj}_*`의 얼굴상 448×448과 `_half` 무릎상 1024×1536을 쓴다. 얼굴은 같은 투명 원화에서 추출한다. 사건샷 40종은 `legend-events/{sa,md,sm,sj}_*.webp`(1881×836)다. [인물·장면 미리보기·생성 지시문·검증](../docs/art/seasia-event-art-20261107.md).

일곱 해적섬 여급은 `portraits/npc/pirate-islands/<지역>/servant_ref20261107_v1.webp`(얼굴 448×448)와 `_ref20261107_v1_half.webp`(무릎 1024×1536)를 사용한다. 기존 `servant`·`servant_half` 논리 키와 `tools/images.py`의 우선 교체 목록에 연결한다. 이전 원화는 보존한다. [참고 얼굴·표정·자세·화려한 의상과 검증](../docs/art/pirate-island-maids-20261107.md).

중국·동남아·폴리네시아 여성 후보 20종 중 만주·묘족·야오·좡족·로로·라찌·수족·루 8종은 원 캡처의 몸 방향·동작·머리 비율을 반영한 `portraits/folk-join/<ID>_f_20261107_v3.webp`와 `_v3_half.webp`를 쓴다. 나머지 12종은 v2를 유지한다. 얼굴은 448×448, 무릎상은 1024×1536이며 이전 버전도 보존한다. [최신 자세·얼굴 비교와 제작 명세](../docs/art/folk-asia-pose-20261107.md) · [이전 v2 기록](../docs/art/folk-asia-pacific-faces-20261107.md).

브리지드 버크의 최신 얼굴상·무릎상은 `portraits/rivals/탑성의 여주인 브리지드 버크_corsair20261107.webp`와 `_corsair20261107_half.webp`다. [새 첨부 얼굴·해적 복장 수정](../docs/art/brigid-corsair-20261107.md).

여성 해적 라야 알리·마리 르노·아이샤 레이스·브리지드 버크는 `portraits/rivals/<이름>_ref20261107.webp`와 `_ref20261107_half.webp`를 쓴다. 첨부 참고 얼굴·표정·머리와 지역별 복식을 반영했고 기존 논리 열쇠에 연결했다. [미리보기·파일 묶음·검증](../docs/art/pirate-women-revision-20261107.md).

다코타·이누이트 여성 후보는 후속 참고 얼굴을 반영한 `portraits/folk-join/folk_dakota_f_amer_v2`·`inuit_f_amer_v2`와 각각의 `_half` WebP를 쓴다. [수정 그림·발견물·소지품·교역품 누락 점검](../docs/art/american-face-revision-20261106.md).

아메리카 민족 발견물 여성 후보 22종(북미 17·중미 1·남미 4)은 `portraits/folk-join/<발견물ID>_f_amer_v1.webp`(얼굴 448×448)와 `_f_amer_v1_half.webp`(무릎 1024×1536)를 쓴다. 같은 원화의 얼굴·의상이며 투명 알파를 보존한다. [대상·참고 이미지·미리보기·검증](../docs/art/folk-american-women-20261106.md).

동남아 민족 발견물 여성 후보 5종은 `portraits/folk-join/<발견물ID>_f_v1.webp`(얼굴 448×448)와 `_f_v1_half.webp`(무릎 1024×1536)를 쓴다. 모두 투명 WebP이며 같은 원화의 얼굴·의상이다. [대상·참고 이미지·미리보기·검증](../docs/art/folk-seasia-women-20261106.md).

악기 160종·사건 보상과 발명품 등 87종의 누락 원화를 `items/<아이템ID>.webp`에 추가했다. 256×256 투명 그림이며 기존 원화와 같은 물건의 유물·선수상·발견 원화도 함께 연결한다. [전체 품목·내장 ImageGen 지시문·원본·검증](../docs/art/missing-item-art-20261106.md).

나각은 `items/nagak.webp`의 256×256 투명 전용 원화를 쓴다. 소라 껍질·취구·휴대 끈을 표현했으며 시장·소지품·동료 소지품·도감에 연결한다. [화면·내장 image_gen 생성 지시문·검증](../docs/qa/companion-inventory-music-20261101.md).

종 계열·소형 타악기 18종도 `items/<악기ID>.webp`의 256×256 투명 원화를 쓴다. 신규 16종과 기존 캐스터네츠·트라이앵글이며 전체 파일·원본·생성 지시문은 [제작 기록](../docs/art/bells-small-percussion-20261101.md)에 있다.

하모니카·아쟁·꽹과리·징·싱잉볼·팬플루트·목탁은 `items/harmonica.webp`, `ajaeng.webp`, `kkwaenggwari.webp`, `jing.webp`, `singingbowl.webp`, `panflute.webp`, `moktak.webp`의 256×256 투명 전용 원화를 쓴다. 교역품처럼 금속·목재·현·채의 재질을 표현했다. [전후 비교·원본·생성 지시문](../docs/art/instrument-item-art-20261101.md).

식당 커피 20종은 `drinks/<커피ID>.webp`의 512×512 투명 그림을 쓴다(예: `drinks/iced_americano.webp`). 기존 음식 120종은 `foods/<음식ID>.webp`다. 커피 차림표에 각 잔의 그림을 표시하며, 원본·지시문·미리보기·검사는 `../docs/art/coffee-menu-20261031.md`에 있다.

나비·나방 17종은 `effects/butterflies/<발견물ID>.webp`의 투명 4열×2행 비행 시트를 쓴다(1024×512, 8프레임). 조류보다 작은 30~60마리의 무작위 무리로 표시한다. 제작·생성 지시문·재관찰 보상은 `docs/art/butterfly-flocks-20261031.md`에 있다.

해상 괴물 12종은 `sea-monsters/`의 투명 WebP 시트를 쓴다. 한 칸 224×224, 8방향×6상태이며 보선과 같은 수면 기준점이다. 좌표는 `sea-monsters/atlas.json`, 사용법은 `docs/art/sea-monsters.md`, 미리보기는 `test_sea_monster_sprites.html`에 있다.

이 폴더에 정해진 이름으로 그림 파일을 넣으면, 게임이 코드로 그리던 그림 대신 그 파일을 씁니다.
넣지 않은 그림은 원래대로 코드가 그립니다.

## 순서

1. WebGame 폴더의 `catalog.html`(게임 도감)을 열어 바꿀 항목을 찾습니다. 항목을 누르면 쓸 파일 이름이 나옵니다.
2. 그 이름으로 이 폴더에 그림을 넣습니다. PNG·JPG·WEBP 모두 됩니다. (예: `images/cities/0.jpg`)
3. WebGame 폴더에서 `python tools/images.py`를 실행합니다. `images/manifest.js`가 새로 만들어지고, 이름이 틀린 파일이 있으면 알려 줍니다.
4. `index.html`을 새로 고치면 바로 보입니다.
   - 한 파일짜리 `Loop_of_Good_Hope.html`에 넣으려면 `python tools/bundle.py`
   - 웹 배포판(`dist/web`)에 넣으려면 `python tools/build_web.py`

## 파일 이름 규칙

인도 출신 여성 항해사 후보 8종은 `portraits/folk-indian-women/01.webp`~`08.webp`(얼굴상 512×512), 같은 번호의 `_half.webp`(무릎상 1024×1536)를 쓴다. 같은 원화에서 얼굴을 추출한 투명 그림이며 기존 인도 여성 후보에도 연결한다. [미리보기·제작 지시문·파일 묶음](../docs/art/folk-indian-women-20261106.md).

아프리카계 민족 발견물의 남성 후보 12종은 `portraits/folk-african-men/<발견물 ID>.webp`(얼굴상 512×512), `<발견물 ID>_half.webp`(무릎상 1024×1536)의 투명 원화를 쓴다. 민족마다 한 쌍을 배정하며 이름·솜씨는 기존 자료에서 고른다. [미리보기·제작 지시문·파일 묶음](../docs/art/folk-african-men-20261106.md).

식물을 교역소에 심어 얻는 특산물 79종은 `goods/p_교역품ID.webp`에 전용 상품 그림을 둡니다
(예: `goods/p_rosewater.webp`, `goods/p_durian.webp`). 이 그림을 식물 발견 장면보다 먼저 표시합니다.
투명 배경과 원화 해상도를 보존하며, 전체 그림과 제작 지시문은 `../docs/art/plant-goods-20261029.md`에 있습니다.

| 그림 | 파일 이름 | 권장 크기 |
|---|---|---|
| 시작 화면 | `title-sand.webp` | 1672×941. 글자 세 줄과 나침반 장미를 그립니다. 움직이는 바늘은 게임이 표시합니다. |
| 항해 미리보기 표지 | `title.webp` | 1600×900 |
| 거리 배경 (도시 화면) | `bg-styles/ib_port_a.jpg` 항구 · `bg-styles/ib_inland_a.jpg` 내륙 (여러 장이면 _a, _b …) | 1600×900 |
| 거리 배경 — 한 도시만 | `backgrounds/도시번호.jpg` | 1600×900 |
| 추가 도시 거리 배경 | `backgrounds/286.jpg`~`297.jpg` — 소주·하문·상해·독도·시베리아 5곳·우르가·후허호토·에도. 기존 그림을 참고해 내장 ImageGen으로 제작. 제작 지시문은 `tools/backgrounds/additional-prompts.json` | 1600×900 |
| 아프리카 부족 마을 거리 배경 | `backgrounds/298.jpg`~`308.jpg` — 콰줄루·나망가·그쿠와·오요·카치나·푸타토로·아이트벤하두·초딜로·아가데스·보라나·쿠마시. 합성 초안을 구도 참고로 삼아 내장 ImageGen으로 다시 그렸으며, 제작 지시문은 `tools/backgrounds/africa-tribe-imagegen-prompts.json` | 1600×900 |
| 거리 앞길 바닥 (지역별) | `street-ground/양식.webp` — `python tools/street_ground.py`가 Codex 기준 그림 `docs/art/regional-street-ground-reference.png`(칼사다·부채꼴·모자이크·둥근 돌·판석·흙길 6칸)에서 만드는 19장(iberia·espana·italy·france·east·russia·arabia·ottoman·swahili·africa·india·seasia·eastasia·japan·steppe·volcanic·andes·native·pueblo — `js/scenes/town.js` GROUND_STYLE) | 높이 164, 가로로 끝없이 이어지는 띠(폭 218~569) |
| 건물 겉모습 (거리에 세움) | `exteriors/건물.webp` (tavern, trade, inn …) · 도시별 `@도시번호` · 후원자 저택 `mansion@후원자ID` | 배경 지운 PNG·WEBP, 높이 660 |
| 지역별 건물 묶음 | `exterior-styles/<묶음>/건물.webp` — 북미 원주민은 `woodland`(숲: 나무껍질 긴 집·위그웜·티피·울타리·카누), `plains`(평원 티피·가죽 천막 시장·의식용 큰 티피·목책 성문, 다코타 230·만단 243), `pueblo`(흙벽돌 계단 집·키바, 타오스 241·아코마 242). 없는 건물은 plains·pueblo → woodland → tropic 순으로 빌림. `tools/natives/make.py`가 기본 그림을 다시 만든다 | 배경 지운 WEBP, 높이 520(시장 660) |
| 아프리카 부족 건물 묶음 | `exterior-styles/kraal`은 남부 아프리카 벌집 오두막, `exterior-styles/tent`는 사하라·사헬 천막 양식이며 각각 13종 전용 외형이 있다. 기본 6종은 `tools/natives/africa.py`, 추가 7종은 내장 ImageGen 제작물이며 지시문은 `tools/natives/africa-imagegen-prompts.json`에 있다 | 배경 지운 WEBP, 높이 520 |
| 거리 볼거리 (장식) | 도시 건축 발견물은 `landmarks/발견물ID.webp`로 두면 해당 도시·건축 연도에 자동 배치. 그 밖의 장식은 `landmarks/이름.webp`와 `js/scenes/town.js`의 `LANDMARKS`로 수동 배치 | 배경 지운 PNG·WEBP, 권장 높이 520 |
| 제독 — 거리에서 걷는 모습 | `characters/walk_1.webp` … `walk_8.webp` (옆모습, 발끝이 아래) | 높이 430 |
| 제독 — 수첩 반신상 | `characters/player_half.webp` | 512×512 |
| 제독 — 대화창 얼굴 | `portraits/player/이름.webp` (가슴 위) | 512×512 |
| 제독 — 40~69세 중년 얼굴 | `portraits/player-aged/이름` (젊은 얼굴과 같은 이름, 수염 난 모습). 새 교체본은 `portraits/player-ages-20261123/middle/`에 연결 | 512×512 |
| 제독 — 70세 이상 노년 얼굴 | `portraits/player-elderly/이름` → `portraits/player-ages-20261123/elderly/이름.webp`. 없으면 같은 인물의 중년·젊은 그림 순서로 대신 표시 | 512×512 |
| 제독 — 생김새별 그림 | 만들기 화면에서 얼굴 `portraits/player/<이름>`을 고르면 반신상 `characters/player_half_<이름>`, 걷는 그림 `characters/<이름>/walk_1…8`, 일기토 시트 `duel/fighters/<이름>`을 쓴다(없으면 기본 제독 그림). 테스트 캐릭터 이강희 = `ganghui` | 위와 같음 |
| 제독 — 40~69세 중년 무릎상 | 기본 `characters/player_half_old`, 그 밖 `characters/player_half_<이름>_old`. 40세가 되는 날 얼굴과 함께 자동 교체 | 512×512 |
| 제독 — 70세 이상 노년 무릎상 | 기본 `characters/player_half_elderly`, 그 밖 `characters/player_half_<이름>_elderly` → `characters/player-ages-20261123/elderly/이름.webp`. 전환 나이는 `G.FX.heroPortraitAge`, 교체 별칭은 `tools/player_portrait_ages_20261123/asset-overrides.json` | 512×512 |
| 도시 풍경 | `cities/도시번호.jpg` (예: `cities/0.jpg` = 리스본) | 1600×900 |
| 도시 풍경 — 해질녘·저녁 | `cities/0_golden.jpg`, `cities/0_dusk.jpg` | 1600×900 |
| 같은 양식의 도시 모두 | `city-styles/양식.jpg` (예: `city-styles/ib.jpg` = 이베리아 양식) | 1600×900 |
| 건물 내부 | `interiors/건물.jpg` (예: `interiors/tavern.jpg`) | 1600×900 |
| 건물 내부 — 문화권별 | `interiors/tavern_islam.jpg` (europe·islam·eastasia·south·native) | 1600×900 |
| 건물 내부 — 도시별 | `interiors/tavern@0.jpg` | 1600×900 |
| 후원자의 왕궁·저택 | `interiors/palace@pt_king.jpg`, `interiors/mansion@pt_behaim.jpg` | 1600×900 |
| 동료 | `portraits/mates/동료ID.png` (예: `rocco`) | 512×512 |
| 술집 접대부 — 대화창 얼굴 | `portraits/maids/여급ID.webp` (예: `m_lis`) | 1024×1024, 투명 배경 |
| 술집 접대부 — 리깅 반신 | `portraits/maids/여급ID_half.webp` (예: `m_lis_half`) | 1024×1536, 투명 배경·머리부터 무릎까지 |
| 후원자 | `portraits/sponsors/후원자ID.webp`. 시대별 인물은 `js/data/rulers.js`와 `js/data/courts1580.js`에서 정한다. 도감의 인물별 파일 이름을 확인한다. 잉글랜드 메리 1세는 `en_king_9`, 카스티야 후아나 1세는 `es_crown_juana`, 스코틀랜드 메리 스튜어트는 나이에 따라 `sc_king_4_child`·`sc_king_4_teen`·`sc_king_4`를 쓴다. 새 무릎상은 같은 이름 뒤에 `_half`를 붙인다. | 투명 얼굴상 512×512, 새 무릎상 1024×1536 |
| 왕실 신하 | `portraits/courtiers/군주ID.webp`, 무릎상은 `_half.webp` — 왕명을 마치고 작위를 받을 때 교서를 읽는 전속 신하. 카스티야 `es_crown`과 아라곤 `es_aragon`도 서로 다른 얼굴 | 얼굴 512×512 · 무릎상 1024×1536 투명 |
| 경쟁자 | `portraits/rivals/이름.png` (예: `바르톨로메우 디아스.png`) | 512×512 |
| 마을 사람 | `portraits/npc/역할.png` (예: `trader`), 문화권별 `_islam`, 도시별 `@0` | 512×512 |
| 마을 사람 — 도시마다 다른 얼굴 | 같은 이름 뒤에 `_f`(여) `_m`(남) `_2` `_3` 을 붙이면 도시 번호에 따라 번갈아 나옵니다. 예: `portraits/npc/priest_europe_f.webp` (수녀) | 512×512 |
| 마을 사람 — 도시 양식×역할 240장 | `portraits/npc-roles/양식/역할.webp` (예: 조선 상인 `kr/merchant.webp`). 양식 20종×역할 12종이며, `portraits/npc/역할@도시번호`가 있으면 도시 전용 그림을 먼저 씁니다. | 512×512, 투명 배경 |
| 조선의 주모·여관 안주인·상인·항구 관원·성문 병졸·어르신·양반·아이 21명 | `portraits/npc/joseon/인물.webp`와 `인물_half.webp`, `street-folk/joseon/인물.webp`를 함께 둡니다. 도시별 배역은 `js/core/images.js`의 `G.Img.JOSEON_NPCS`에서 정합니다. 어르신과 [양반 두 명·아이 두 명](../art_sources/joseon-yangban-20261214/index.html)은 거리에서 만납니다. 아이의 키는 `G.FX.streetFolk.joseonScale`을 바꾸고 `node art_sources/joseon-yangban-20261214/pack-walk.cjs`로 시트를 다시 묶어 맞춥니다. | 투명 얼굴상 512×512, 무릎상 1024×1536, 보행 1520×888 (4열×2행, 칸마다 380×444) |
| 왕립 시설 관리자 | `portraits/building-managers/양식/zoo.webp` · `museum.webp` · `gallery.webp`, 무릎상은 `_half.webp`. 20지역×3시설이며 동물원은 풋풋한 새내기 사육사, 박물관은 엄숙한 츤데레 관장, 미술관은 고지식하고 깐깐한 고위 관리자입니다. | 얼굴 512×512 · 무릎상 1024×1536, 투명 배경 |
| 왕실 정원·정원사 | 내부 장면 `interiors/royal-gardens/양식.webp`, 정원사 `portraits/gardeners/양식/gardener.webp`, 무릎상은 `gardener_half.webp`. 정원은 거리 외관이나 왕명에 연결하지 않은 지역별 내부 모습입니다. | 정원 1600×900 · 얼굴 512×512 · 무릎상 1024×1536, 인물만 투명 배경 |
| 거리 보행 지역 NPC 14종 | `street-folk/역할_양식/walk_1.webp` … `walk_8.webp` — 마을 남녀·소년·소녀·촌장 할아버지·할머니·사서·여관 주인·동물·모험가·장사꾼·귀족 청년·병사·항해사 × 도시 양식 20종. 원본 4×2 시트는 `npc-walk/양식/역할_sheet.png`, `python tools/npc_walks.py`로 나눔. 기존 주민 경로 `man_양식`도 유지 | 한 장 380×444, 투명 배경·오른쪽 보행 전신 |
| 국가별 항해사 후보·후원자 760장 | `portraits/pools/mates/국가/f/01.webp`, `portraits/pools/sponsors/국가/m/01.webp`. 국가 19종×항해사·후원자×여·남×10명 | 512×512, 투명 배경 |
| 제독 얼굴 | `portraits/player/아무이름.png` — 여러 장 넣으면 제독을 만들 때 "얼굴" 버튼으로 고름 | 512×512 |
| 자녀 | `portraits/family/son_age5_v1.webp`처럼 아들 `son`은 v1~17, 딸 `daughter`는 v1~15를 쓴다. 고장·제독·어머니별 외형은 `portraits/family/<폴더>/daughter_age5.webp`처럼 번호를 붙이지 않는다. 무릎상은 끝에 `_half`를 붙인다. 5·10·15·20·30·40·70번은 7살까지·8~12살·13~19살·20대·30대·40~69살·70살 이상이다. 폴더나 번호 없는 것은 기본 그림이다. | 새 얼굴상 512×512, 무릎상 1024×1536 투명 |
| 성장 초상 고르기 | `js/data/homelife.js`에서 아들 85종과 딸 95종 중 부모 고장에 맞는 외형을 네 가지씩 뽑아 한 번만 저장한다. `player:`와 `mate:`로 시작하는 번호는 `G.Img.childPair`로 얼굴상과 무릎상을 함께 찾는다. 제독 무릎상에는 얼굴 키 뒤에 `_half`를 붙일 수 없는 그림이 있다. 지역 제독 여섯 명은 10·15·20·40·70번에 제독 그림을 함께 쓴다(`tools/images.py`). [고장별 초상첩](../art_sources/children-20261215/index.html) · [원화와 연결표](../art_sources/children-20261215/README.md) | 기존 제독·동료의 원본 크기 유지 |
| 자택 장면 | `events/home/<이름>.webp` — 아이와 보내는 시간·집안일의 배경(아이 무릎상이 그 앞 가운데에 선다 → **가운데는 비우고 볼거리는 왼쪽·오른쪽에**, 사람은 그리지 않는다). 이름: yard(마당의 대야와 장난감 배) · harbor(해 질 녘 부두) · drawing(그림 그리는 탁자) · shell(조개 목걸이) · night(밤의 아이 방) · swords(목검과 허수아비) · duel(진검) · chart(서재의 해도) · pier(새벽 낚시) · book(책과 깃펜) · market(장난감 좌판) · chess(난롯가 체스판) · stars(밤하늘과 사분의) · ledger(장부와 금화) · window(바다가 보이는 창) · dinner(저녁상) · easel(화가의 이젤) · cake(생일 과자) · vase(깨진 꽃병) · bed(앓아누운 침대) · barrel(부두의 식량 통) · height(문설주의 키 금). 없으면 고향의 건물 안·도시 그림에 빛깔을 입혀 쓴다 (`js/art/homeart.js` `HA.SCENES`) | 900×520 |

얼굴상은 어깨·옷이 그림 아래 가장자리까지 이어져야 합니다. 아래 투명 여백이 16px 이상 남는 옛 얼굴상은
`python tools/repair_floating_portraits.py --check`로 찾고, 같은 인물의 `_half` 원화에서 다시 만들려면
`python tools/repair_floating_portraits.py`를 실행합니다. 바꾼 뒤에는 `python tools/portrait_faces.py`로 얼굴 자리도 다시 잽니다.
| 발견물 | `discoveries/발견물ID.jpg` (예: `capegood`). 유적은 `tools/ruin_gifs`, 자연 경관은 `tools/nature_gifs`, 동물은 `tools/animal_gifs`, 식물은 `tools/plant_gifs`, 보물은 `tools/treasure_gifs`로 만든 GIF를 쓰면 전용 발견 연출이 재생됨 | 1440×640 정지화상 또는 576×256 GIF |
| 발견물 — 분류 공통 | `discovery-cats/geo.jpg` (geo·nature·ruin·treasure·creature·people·trade) | 1440×640 |
| 일반 소지품 | `items/아이템ID.webp` (레이피어 `rapier`, 나침반 `compass`, 약속 반지 `ring` 등) · 종류 공통 `item-kinds/종류.webp` | 투명 배경 정사각형, 권장 256×256 |
| 식당 음식 | `foods/음식ID.webp` (피시 앤 칩스 `fish_chips`, 베이징덕 `peking_duck` 등). 120종 이름과 지역 배정은 `js/data/cuisine.js` | 투명 배경 정사각형, 권장 256×256 |
| 실존 예술가의 가상 명작 | `masterworks/부하ID_paint0.webp` … `_paint2.webp`, 조각가는 `_sculpt0.webp` … `_sculpt2.webp`. 제목·설명은 `js/data/masterworks.js`, 생성 근거와 프롬프트는 `docs/art/masterworks-generation.md` | 1400×1000 WebP (7:5), 액자·글자·서명 없이 작품만 |
| 선수상 | `figureheads/선수상ID.webp` (예: `falcon`, `dragonking`, `goddess`) | 교역품과 같은 192×192 투명 배경, 조선소·도감에 표시 |
| 발견 유물 | `relics/유물ID.webp` (예: `r_qinshi`, `r_sillacrown`) · 종류 공통 `relic-kinds/종류.webp` | 투명 배경 정사각형, 권장 256×256 |
| 교역품 | `goods/교역품ID.webp` (후추 `pepper`, 비단 `silk`, 대포 `cannon` 등) · 갈래 공통 `good-kinds/갈래.webp` | 투명 배경 정사각형, 권장 192×192 |
| 지도에 남는 역사·종교 유적 모형 | `map-discoveries/ruins-1.png` … `ruins-10.png`, `new-ruins-1.png` … `new-ruins-4.png` — 도시 밖 유적 200곳을 4×4 셀에 배치. 직접 발견한 뒤 항해·육상·해도에 표시 | 투명 배경 PNG, 4열×4행 |
| 지도에 남는 자연 경관 모형 | `map-discoveries/nature-1.png` … `nature-7.png`, `new-nature-1.png` … `new-nature-2.png` — 육상·항해 자연 경관 124곳(솔로몬의 광산 포함)을 4×4 셀에 배치. 직접 발견한 뒤 항해·육상·해도에 유적과 같은 크기로 표시 | 투명 배경 PNG, 4열×4행 |
| 배 | `ships/배ID.webp` — 조선소·도감·기함 선실 공용 측면 단면도 45종. 그림을 바꿀 때는 `js/ui/cabinview.js`의 선실 자리도 맞춥니다. [단면도와 3D 외관 비교](../artifacts/ship-match-20261218/index.html) | 880×480 |
| 항해·해전 8방향 동작 배 | `ships-nav/배ID.webp` — `python tools/ship3d/bake.py`가 three.js 3D 모형으로 굽는 정박 3장·표류 5장·질주 8장 시트(치수·돛대 자리는 `tools/render_ship_sprites.py`와 같다) | 자동 생성 1792×3584, 셀 224×224, 수면 피벗 (112,139), 투명 배경 |
| 기함 선실 | `cabins/선실ID.webp` — 함장실 `captain`, 부관실 `adjutant`, 조타실 `helm`, 파수대 `lookout`, 갑판 `deck`, 빈 선실 `hold`, 지도 제작실 `chart`, 요리실 `galley`, 식당 `mess`, 회계실 `account`, 예배실 `chapel`, 진료실 `sick`, 오락실 `rec`, 조범실 `rig`, 선박 수리실 `repair`, 사육실 `pen`, 포격실 `gun`, 해병 대기실 `marine`, 화실 `studio`, 조각실 `sculpt`, 음악실 `musicroom`, 참모실 `staff`, 창고 `store`, 통역실 `interp` | 정사각형, 권장 320×320 |
| 항해 효과 스프라이트 시트 | `effects/ship_spray.png`, `effects/departure_gull.png` | 1024×512, 4열×2행, 셀 256×256, 투명 배경 |
| 육상전·육상 탐험·사건 스프라이트 | `sprites/시트.webp` — 우리 편 0~3단계(swordsmen·musketeers·cannons·officers), 같은 병종의 갈색·흑색 적군판(`*_enemy`), 지역 적(east_fighters·ottoman·natives·west_europe·india_central·southeast_asia·africa_regions·meso_south·north_america·pacific), 들짐승(animals), 항해 사건(whale·dolphin·mermaid·storm·raincloud·rain·sun), 탐험대 8방향(party_*) | `python tools/sprite_repack.py`가 원본(`_extra/sprite_src/`)을 고른 칸으로 다시 짠 것. 칸·피벗은 `js/data/sprites.js` |
| 육상전 지형 배경 | `landwar/backgrounds/지형.png` — grass·steppe·desert·forest·jungle·mountain·snow·tundra·ice | 초광폭 2.25:1 이상, 가로 1800 이상 |
| 일기토 전투원 | `duel/fighters/이름.png` | 2592×1216, 6열×4행, 칸 432×304, 발밑 피벗 (165, 278), 투명 배경 — 1536×1024(칸 256) 원본을 `tools/duel_repack.py`로 다시 짠 것 |
| 일기토 배경 | `duel/backgrounds/deck.png` 등 | 초광폭 2094×751 안팎 |

전체 이름 목록은 `catalog.html`에서 그림과 함께 보거나, `python tools/images.py --list`로 글자로 볼 수 있습니다.

소지품·유물·교역품 그림은 `images/_extra/item-src/`의 그림판을 `python tools/split_item_atlases.py`로 나눈 것입니다(무기·유물 무기 그림판은 물체별로 나눠 긴 칼날·창끝이 잘리거나 이웃 칸 조각이 붙지 않음). 게임에서 쓰는 곳: 교역소 표·시세 수첩·함대 짐·도시 정보(교역품), 시장 구입·매각 목록과 구입 확인 창, 소지품 수첩, 선물 고르기(여급·부하·원주민), 해적선에서 건진 물건, 유물·물건을 얻을 때의 알림, 발견 카드, 도감. 코드에서는 `G.Img.itemSrc(물건)`·`G.Img.goodSrc(교역품ID)`로 주소를 얻습니다. 그림이 없으면 예전처럼 코드로 그린 그림이 나옵니다.

유물은 그림판에서 만든 전용 원화 33종을 보존하고, 나머지는 `node tools/bake_relic_icons.js`로 `G.Art.relicArt`의 ID별 그림을 256×256 투명 WEBP로 굽습니다. 현재 런타임 유물 387종이 모두 `images/relics/`에 있으며 제작 목록은 `docs/art/relic-icons-generation.json`, 전체 점검판은 `docs/art/relic-icons-preview.jpg`입니다. 교역품 77종도 모두 전용 파일이 있고, `slaves.webp`는 사람을 상품처럼 그리지 않은 끊어진 족쇄 상징 그림입니다.

신규 제독 생김새 12종은 `navigator_white`(하얀 남방), `armored_navigator`(철갑), `sea_dog`(망원경),
`muscle_swordsman`(근육 검사), `hat_spinner`(모자를 돌리는 항해사), `charismatic_admiral`(카리스마 제독),
`battle_vanguard`(전투 직전), `noble_scholar`(귀족 학자 제독), `casanova`, `army_officer`(정규군 장교),
`sky_adventurer`(갈색 가죽 모험 항해사), `blackcoat_captain`(검은 코트의 냉정한 선장)입니다.
기본 제독 `admiral`과 이강희 `ganghui`에도 40대 얼굴·무릎상이 있습니다.
정지 인물화는 머리부터 무릎까지만 그리며 정강이·장화·발은 포함하지 않습니다. 보행·전투 동작 시트만 동작 판독을 위해 전신을 사용합니다.

이름이 정해진 주인공 16명은 `leonardo_de_valenca`, `duarte_de_valenca`, `ines_de_valcarcel`,
`edmund_ashford`, `matteo_bellandi`, `laurens_van_der_velder`, `alessio_giorgi`, `martim_de_sequeira`,
`hernando_de_montemayor`, `gabriel_de_avelar`, `lisbeth_van_acker`, `henrik_stensson`,
`vittoria_contarini`, `konrad_von_falkenstein`, `adrien_de_montclair`, `katrin_de_kermor`입니다.
투명 원본은 `images/_extra/protagonists/`에 두고 `python tools/protagonist_portraits.py`를 실행하면
같은 인물에서 512×512 얼굴과 무릎상, 두 점검판을 다시 만듭니다.

## 항해 효과 시트 규격

- 프레임은 왼쪽 위부터 가로 방향으로 읽으며 0~7번입니다. `x = (프레임 % 4) × 256`, `y = floor(프레임 / 4) × 256`입니다.
- `ship_spray`는 오른쪽으로 항해하는 배의 선수 물보라입니다. 배의 진행 방향에 맞춰 시트를 회전해서 쓰며, 프레임당 70~90ms가 어울립니다.
- `departure_gull`은 오른쪽을 보는 갈매기의 한 번 날갯짓 순환입니다. 왼쪽 비행은 좌우 반전하고, 이동 경로는 게임에서 따로 적용하며, 프레임당 85~110ms가 어울립니다.
- 게임에서 쓰는 곳: `js/scenes/voyagefx.js` — 물보라는 선수 양옆에 하나씩(우현은 위아래를 뒤집어) 물마루 밑동(셀 안 x 150, y 226)을 선수 옆에 맞춰 그리고, 갈매기는 모항 배웅 때 항구에서 날아올라 함대를 지나갑니다(그림자는 같은 시트의 검은 실루엣). 조정값 `G.FX.voyage`.
- 각 셀 가장자리에 4px 투명 여백이 있어 텍스처 보간 시 이웃 프레임이 번지지 않습니다.

## 육상전·탐험 스프라이트 규격 (`images/sprites/`)

- 원본은 그림 생성기로 만든 시트라 장면이 줄마다 제멋대로 놓이고 망토·칼·연기가 이웃 장면과 겹칩니다. `images/_extra/sprite_src/<시트>.png`에 두고 `python tools/sprite_repack.py`를 돌리면, 줄마다 장면 수를 알려 준 대로 잘라 **발밑 피벗이 같은 고른 칸**으로 다시 짜서 `sprites/<시트>.webp`와 `js/data/sprites.js`(칸 크기·피벗·동작별 장면 번호)를 만듭니다. `--debug`를 붙이면 장면마다 번호를 단 점검 그림이 `_extra/sprite_debug/`에 생깁니다.
- 모든 그림은 오른쪽을 봅니다(적은 좌우 반전). 시트의 줄 = 병종(우리 편과 같은 병종 적군판은 줄 = 0~3단계), 칸 = 장면. 아군은 상아·베이지·흰색, 적군판은 갈색·흑색 옷 표식으로 같은 실루엣도 바로 가릅니다. 동작(idle·walk·attack·hurt·dead…)마다 쓸 장면 번호는 도구의 `SHEETS` 설정에 있습니다. 지역 적 시트 7장(`autoacts`)은 Codex 시트의 동작 차례(대기·전진·달리기·공격·헛손질·피격·뒤돌아 복귀)를 따라 저절로 고르며, 반쪽만 잘린 장면은 빼고 씁니다.
- 원본: `../Claude outputs/육상전투_스프라이트_시트/` 01~15 (README에 줄 구성). 08번까지는 처음 받은 묶음과 같은 그림입니다.
- 쓰는 곳: 육상전(`js/games/landwar.js` — 우리 편 보병 = 검술, 총병 = 사격술, 포병 = 포술 단계의 줄, 제독대 = 세 솜씨 평균(셋 다 3이면 전설). 이때 선실 배치와 무관하게 제독과 모든 동료의 최고 솜씨를 받는다. 기병 = 말·낙타·코끼리 탄 탐험대. 도적·수비대는 병력 수에 따라 0~3단계 갈색·흑색 적군판, 지역 고유 적은 싸우는 땅 35곳마다 근접·원거리·우두머리·포대·짐승 — 짝은 `js/data/landwarart.js`), 육상 탐험 지도(`js/art/party.js` — 도보·말·짐꾼·당나귀·마차·낙타·라마·코끼리·순록 썰매·야크 탐험대 8방향), 사건 그림 창(`js/art/eventfx.js` — 고래·돌고래·인어·폭풍·비구름·소나기·뙤약볕·짐승 습격). 조정값은 `G.FX.sprites`(`js/data/seafx.js`).
- 탐험대 8방향 시트는 저장소 밖 `../assets/sprites/land_expedition/`의 매니페스트(줄 = N NE E SE S SW W NW)를 따라 반 크기로 줄여 `sprites/party_*.webp`로 씁니다(탈것마다 천천히·빨리 두 장, 모두 20장).
- 크기는 장면들의 몸 키 가운데값(`bh`, 치켜든 무기 제외)으로 맞춥니다. 배포판(`tools/slim.py`)은 이 시트들을 줄이지 않고, 혹시 줄어 있어도 게임이 칸 좌표를 그림 크기에 맞춰 읽습니다.
- 그림 파일이 없으면 예전처럼 코드로 그립니다(사건 그림 창은 띄우지 않음).

## 일기토 시트 규격

- 전투원과 좌표는 `js/data/duelart.js`에 있습니다. `duel/fighters`의 72종에 `fighterFiles`에 따로 등록한 해적 41명과 `js/data/creatures.js`의 8종을 더해 121종입니다. 해적 후보 `concept_zahra`와 육상전 그림은 포함하지 않습니다.
- `js/games/duelmotion.js`에서 각 동작이 읽을 칸을 고릅니다. 72종의 전용 공격·반응 시트는 `duel/fighters_ext/<이름>_atk`, `_react`입니다. 나머지는 같은 인물의 기본 시트에서 동작별로 순서를 달리해 읽습니다. 시트를 교체하면 `python tools/duel_contact_points.py`와 `python tools/duel_fall_geometry.py`로 접점과 착지 좌표를 다시 잽니다.
- 이동에는 제독 외형 40종의 `characters/<이름>/motion/stride_walk`·`stride_run`과 동료 9명의 `characters/mates/<이름>/walk`를 사용합니다. 일반 제독은 전투 이름 `main_admiral`을 걷기 이름 `admiral`로 연결합니다. 전용 걸음이 없으면 자기 전투 자세로 발을 바꿉니다.
- 생포·설득·이동의 효과는 `duel/fx/seize.png`, `parley.png`, `sidestep.png`입니다. 가로 8칸, 칸당 256×192, 투명 배경입니다. 원본은 `tools/procedural_art/duel_gestures.cjs`, 재생 시간과 거리는 `js/data/seafx.js`의 `G.FX.duel.motion`에서 조정합니다.
- 모든 시트는 6열×4행입니다. 1행 공격 6장, 2행 방어 4장, 3행 피격 3장, 4행 행동 6장입니다. 남는 칸은 완전히 투명합니다. 상대편은 게임에서 좌우 반전합니다.
- 그림을 만들 때 규격은 1536×1024(셀 256, 발밑 피벗 `(128, 246)`)입니다. 그런데 찌르기 칼날·긴 병기·대기 동작의 머리가 옆 칸으로 60~125px 넘어가는 일이 잦아, 게임에는 `python tools/duel_repack.py 원본폴더 images/duel/fighters`로 **칸 432×304, 피벗 `(165, 278)`** 시트(2592×1216)로 다시 짜서 넣습니다. 도구가 장면마다 몸통에서 이어진 픽셀을 따라가 어느 장면의 것인지 가려 옮기므로 그림 크기(픽셀)는 그대로이고 잘리지 않습니다. 원본은 `images/_extra/duel_fighters_src/`(저장소 밖)에 둡니다.
- 게임(`js/data/duelart.js` `layout`)은 그림 너비로 두 규격을 알아봅니다 — 1536 너비 원본을 그대로 넣어도 그려지지만 넘친 칼날은 잘립니다. 점검: `node tests/duel_assets_smoke.js`, `python tools/duel_repack.py --check images/duel/fighters`.
- 배경은 `deck`, `bridge`, `land_battle`, `exploration`, `city`, `tavern` 여섯 장이며 1060×380 일기토 화면에 맞춰 덮어 그립니다.

## 미니게임 그림

- 유적 퍼즐 6종·포카·바다 낚시는 `minigames/`의 새 그림을 쓴다. 건물 외관 `exteriors/tavern.webp`, `church.webp`의 석재·목재·금속 질감을 참고했다.
- `props.png`는 1254×1254 투명 소품 판이다. 돌 원반·기둥·보석·천칭·잔 3개·입방체·돌판·바위·열쇠·문·횃불·카드 앞뒷면·물고기의 16종이 들어 있다. 실제 소품 경계는 `js/data/minigameart.js`에 있다.
- `maze-admiral-m.webp`, `maze-admiral-f.webp`는 576×576 투명 보행 시트다. 뒤·오른쪽·앞·왼쪽 순으로 네 컷씩, 칸마다 144×144다. `maze-goblin.webp`, `maze-raider.webp`, `maze-trap.webp`는 각각 256×256 투명 사건 그림이다.
- 포카의 J·Q·K 역사 인물 카드는 `minigames/cards/랭크-무늬.webp`에 둔다(예: `k-hearts.webp`). 12장 모두 280×392이며, `python tools/poker_cards.py`로 `docs/art/historical-poker-face-cards-master.png`를 같은 5:7 규격으로 나눈다.
- `ruins.png`, `sphinx.png`, `poker.png`, `fishing.png`는 1536×1024 배경이다. `boat.png`는 같은 크기의 투명 낚싯배 그림이다. 투명 배경을 흰색이나 검은색으로 합치지 않는다.
- 그림 주소는 `G.Img`로 읽으며, 숫자·카드 무늬·물 양·입방체 방향·낚시 줄은 게임에서 겹쳐 표시한다. 배경에 글자를 그려 넣지 않는다.
- 낚시 수면 정렬·배 위치는 `js/data/seafx.js`의 `G.FX.minigames`, 화면 배치는 `css/minigames.css`에서 조정한다. 한 파일판에서 줄어든 소품 판도 원본 좌표 비율에 맞춰 그린다.
- 생성 도구와 프롬프트: `docs/art/minigame-prompts.json`. 실제 게임 화면 모음: `docs/art/minigame-preview.png`. 점검: `node tests/minigame_art_smoke.js` (Playwright·Chromium 필요).

## 알아 둘 점

- 거리 배경이 있는 도시는 **거리 화면**이 됩니다. 배경 위에 `exteriors/` 건물이 늘어서고, 건물을 누르거나 오른쪽 메뉴에서 골라 들어갑니다. 배경이 없으면 예전처럼 코드로 그린 도시 풍경 한 장이 나옵니다.
- 한 자리에 여러 이름이 있으면 더 구체적인 이름부터 찾습니다. 예) 리스본 술집: `tavern@0` → `tavern_europe` → `tavern` → 코드 그림.
- 그림은 칸을 꽉 채우도록 가운데를 기준으로 잘라 씁니다. 인물은 위쪽 4분의 1 지점을 기준으로 자르므로 얼굴을 위쪽에 두세요.
- 해질녘·저녁 전용 그림이 없으면 기본 그림에 옅은 노을빛을 입혀 씁니다.
- 바다 지도, 육상 탐험 지도, 해전 화면은 실시간으로 그리는 화면이라 파일로 바꾸지 않습니다.
- claude.ai에 올리는 한 파일짜리 판은 16MB까지입니다. 그림을 많이 넣을 때는 JPG(품질 80 안팎)로 저장하세요.

## 「바닷길 노래」 3막 선창 (2026-12-18)

[밥풀 두 톨](song/cuts/imcheosa_unmask.webp)은 1881×836(9:4) 사건 원화다. 임처사가 탈을 벗는 순간부터 소영이 몰래 탄 이유를 물을 때까지 나오고, 임처사가 밥풀을 떼면 맨얼굴 무릎상으로 돌아간다. 합류 뒤에는 수첩의 「소영의 지도」에서 다시 볼 수 있다.

## 「바닷길 노래」 인물·사건 원화 (2026-11-20)

말린디·후크·로슈포르·하회탈의 임처사와 전용 그림이 없던 조연을 포함해 23명의 투명 무릎상·얼굴상 46장, `song/cuts/`의 사건 원화 6장을 연결했다. [인물·참고·전체 미리보기·ZIP·검증 기록](../docs/art/song-art-20261120.md).

## 「바닷길 노래」 인물 이벤트와 지역별 공연 (2026-11-20)

인물 사건 7장과 후크 피아노 특별 장면 1장, 조선·11개 지역의 네 사람 공연 12장을 추가했다. `song/cuts/`와 `song/concerts/`에 게임용 WebP를 두며 네 명이 동승할 때 지역별 공연 원화를 표시한다. 후크 동승 후 「소영의 지도」에서 피아노 특별 원화를 볼 수 있다. [그림·참고·원본·ZIP·게임 연결·검증](../docs/art/song-events-performances-20261120.md).

## 「바닷길 노래」 초반 공연 — 셋의 원화 자리 (2026-11-24, 그림은 아직 없음)

밤 항구의 공연 무대(2026-12-16)는 `song/stages/<지역>.webp`(1450×630)를 쓴다. 지역은 조선 `kr`과 `G.REGIONS` 번호 0~10이다. Higgsfield로 만든 [아시아 여섯 무대](../art_sources/concert-harbor-20261216/hf_20261215_165414_9d88861a-7210-4f4f-89e0-e330f4deb370.webp)와 [다른 여섯 무대](../art_sources/concert-harbor-20261216/hf_20261215_165421_1efa0999-73a0-4920-85f6-eb8ed0ce90d6.webp)에서 각 칸을 잘라 저장했다. 지역별 건축과 의복을 바탕으로 상상한 축제 풍경이다. 가운데를 비워 동승한 연주자만 올리고 미러볼·빛띠·응원봉을 따로 그린다.

에스파냐 쪽 무대와 지역 그림이 없는 곳은 [범선 관람석](../art_sources/concert-harbor-20261216/hf_20261215_163255_52088106-9b06-4f76-a4ae-6d9e863f9467.webp)을 줄인 `song/concerts/harbor-night.webp`(1792×768)를 쓴다. 두 그림이 모두 없으면 해당 도시의 밤 풍경을 쓴다. 곡 중간에는 아래의 인원별 공연 원화가 잠시 뜬다.

네 명 공연 원화(`song/concerts/kr`·`0`~`10`)에는 탈 쓴 임처사가 있어, 그가 합류하는 3막 전에는 띄우지 않는다. 그 전(1~2막)의 공연은 소영·황규·박월담 **셋**이다.
`images/song/concerts/<지역>_trio.webp`(`kr_trio` · `0_trio` … `10_trio`, 네 명 원화와 같은 크기·구도, 임처사 없이 소영 노래·월담 거문고·황규 꽹과리)를 두고 manifest에 올리면 코드 수정 없이 초반 공연에 쓰인다 (`js/systems/song.js` `SS.concertArt`).
1~2막의 이야기가 도는 곳은 조선(`kr_trio`)·중국(`6_trio`)·일본(`9_trio`)이므로 이 세 장이 먼저다 (다른 지역으로 먼저 나가는 것도 막혀 있지는 않다). 그림이 없는 지역은 지금처럼 무릎상 무대로 나온다.

## 동아시아 항로와 조선 궁중 동물

동회항로(eastroute), 대진국(daqin), 비단길(silkroute), 용설란(agave)은 같은 이름으로 발견 그림을 discoveries/에 GIF로, 마지막 장면을 discovery-ends/에 JPG로, 재생 시트를 discovery-sheets/에 WebP로 넣습니다. 조선 모항별 기존 항로 그림은 그대로 둡니다.

성종·연산군·숙종의 궁중 동물 사건 그림 10장은 events/krbeasts/에 넣습니다. js/data/krbeasts.js의 G.KR_BEASTS.shots에서 알현·첫 기증·기념품과 금묘의 마지막 장면을 정하고, 도감의 왕실·정세에서도 같은 그림을 읽습니다.
