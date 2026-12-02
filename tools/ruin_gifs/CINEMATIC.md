# 역사·종교 발견물 시네마틱 GIF

## 노트르담 기준

기존 원화는 보존한다. 새 원화는 4608×2048 크기의 4×4 스토리보드다. 한 컷은 1152×512이며 그림이 9:4 화면의 좌우 끝까지 이어진다. `v3/master/notredame-v2.png`와 `images/discoveries/notredame.gif`를 표본으로 쓴다.

1. 나무 제도 테이블과 청사진 위의 미니어처 공사
2. 고정된 작업대, 카메라와 축척에서 기초 → 골조 → 외장 → 완공
3. 같은 건물 위치·크기·실루엣과 시점의 실제 역사 공간으로 전환
4. 실제 입구로 다가가 대표 공간을 두 방향으로 둘러본 뒤 같은 입구로 나옴
5. 건물 전체를 한 방향으로 돌며 낮 → 늦은 오후 → 노을 → 밤 → 새벽 → 아침으로 변화

거석·지상화·다리처럼 실제 실내가 없는 발견물은 방을 지어내지 않고, 입구·통로·중앙 공간과 구조 사이를 사람 눈높이로 답사합니다.

## 프롬프트 목록

`index.html`에 로딩되는 발견물 자료에서 건축물과 종교 유적을 읽는다. `--strips`는 발견물마다 가로 장면을 네 장씩 쌓은 9:16 생성 지시문 네 편을 낸다. 별도 옵션을 생략하면 4×4 원화 지시문 한 편을 낸다. `cinematic-prompts.json`은 예전 작업의 기록이다.

```powershell
node tools/ruin_gifs/cinematic_prompts.js --strips --out tmp/architecture-prompts.json
node tools/ruin_gifs/cinematic_prompts.js --only bulguksa --strips
```

각 묶음을 만들 때 앞 묶음의 연결 컷을 참조로 준다. 각 생성 파일을 열어 네 장면과 구분선을 눈으로 확인하고 정확히 나눌 수 있으면 아래처럼 합친다. 원본의 크기를 확인한 뒤 가로세로 비율을 유지해 정규화한다.

```powershell
python tools/ruin_gifs/pack_wide_master.py 01.png 02.png 03.png 04.png --out tools/ruin_gifs/v3/master/bulguksa-v2.png
```

원화 한 장은 서로 무관한 그림 16개가 아니라 같은 건물·같은 장소·같은 출입구가 이어지는 스토리보드여야 합니다. 1~5칸만 도면 위 미니어처이며, 6칸부터는 실물 크기의 실제 공간입니다.

## GIF 만들기

먼저 게임 파일을 덮지 않는 미리보기로 확인합니다.

```powershell
python tools/ruin_gifs/build_cinematic.py --preview --only bulguksa
```

확인 뒤 게임용 GIF·마지막 장면을 만듭니다.

```powershell
python tools/ruin_gifs/build_cinematic.py --only bulguksa
python tools/ruin_gifs/sheets.py bulguksa
python tools/images.py
```

와이드 원화의 GIF는 576×256·16컷·9.82초다. 마지막 JPG는 1152×512, 재생 시트는 3456×768·6열이다. 게임에서 첫 장면부터 시작해 마지막 장면에 멈추는지 확인한다.
