# 육상전 부대장 도감

[도감 열기](index.html) · [실제 부대 배치 보기](../landwar-grid-20261215/index.html) · [모의전 영상](../../artifacts/landwar-captains/battle.mp4)

왼쪽에서 실제 무릎상이나 현지 지휘관의 초상을 확인하고 오른쪽에서 해당 부대장의 모습을 봅니다. 하단에서 병종과 동작을 바꾸고, 막대를 움직여 발 디딤과 타격 순간을 확인합니다. 지역 지휘관은 적군 방향으로 서며, 도감의 병종 선택은 비교용입니다. 지역별 실제 편성과 등장 연도는 기존 부대 도감에서 볼 수 있습니다. 일지는 열거나 저장하지 않습니다.

## 원화와 배색

- Higgsfield Seedream 5.5로 투명 원화 28장을 만들었습니다. 원본 파일은 `original/`, 그림판 순서는 `jobs.json`, 발밑과 각 칸의 구도를 확인할 수 있는 축소본은 `cap_00-check.png`부터 `cap_27-check.png`까지입니다.
- `references.cjs`는 게임이 고른 무릎상 키를 읽습니다. `reference.png`의 주요 인물 32명과 `players.png`의 주인공 외모 36종을 확인해 머리 모양, 모자, 옷깃, 옷의 색, 소지품을 글로 묘사해 원화에 반영했습니다. 무릎상 파일 자체를 외부에 보내지 않았습니다.
- 지역 지휘관 37종, 공용 복식 3종, 이야기 주인공 5명, 몬테이루 일행 10명, 학자형 지휘관 5명, 그 밖의 이야기 동료 12명, 주인공 외모 36종이 새 인물 108줄을 차지합니다. 탈것 4줄은 별도로 얹습니다. 몬테이루 일행은 이 게임의 항해자 복식을, 학자는 직업에 맞춘 창작 복식을 입습니다.
- 원화에서 서로 다른 인물이 섞인 칸은 `pack.cjs`의 `replace` 표에 따라 같은 줄의 다른 자세를 씁니다. 일부 인물은 준비와 대기, 공격과 준비 자세를 공유합니다. 원래 전용 그림을 쓰던 장수 12명은 기존 그림과 특기를 유지했습니다.
- 전용 조형이 없는 동료는 같은 문화권 후보에서 무릎상의 어깨와 허리 색에 가까운 그림을 고른 뒤 옷 부분에 색을 더합니다. 얼굴, 머리, 장신구는 공용입니다. 도감에서 공용 여부를 확인할 수 있습니다. 무릎상이 없는 임시 인물은 문화권과 성별을 따릅니다.
- 도감의 317개 항목은 동료 자료 244명과 별도 주인공 외모 36종, 지역 지휘관 37종입니다. 이야기 주인공 5명은 동료와 주인공 양쪽으로 등장하므로 한 번만 셉니다.

## 전투에서 보이는 동작

프레임은 대기, 이동, 발동 준비, 공격 순입니다. 대형 안에서 병사와 같은 시계를 쓰며, 공격할 때 지휘관이 앞으로 나섭니다. 기마 지휘관은 탈것의 보행에 맞춰 안장과 등자가 움직입니다. 명령을 내리는 장수는 아군 사격 위치에서 뺍니다. 금빛 나침반, 음표, 방패, 천체 궤도는 각각 길 찾기와 격려, 음악, 수비, 학자 특기의 시작점을 표시합니다.

Higgsfield로 [사용자가 지정한 영상](https://youtu.be/lfMLDjSWN6A)을 분석했습니다. 4분 22초 부근의 짧은 정지, 7분 11초 부근의 돌진과 밀려남, 10분 55초와 12분 44초 부근의 위로 솟는 빛과 방사형 폭발을 참고했습니다. 게임 그림과 효과를 사용하며 영상 속 화면이나 음원은 넣지 않았습니다. 타격 수치는 `js/data/seafx.js`의 `landwar.impact`, 장수 크기와 안장 위치는 `landwar.officer`와 `landwar.captains`에서 조정합니다.

## 다시 만들기

그림이나 동료 명단을 바꿨을 때만 저장소 루트에서 실행합니다. 도감과 게임을 여는 데는 별도 작업이 필요 없습니다. `pack.cjs`에 그림판 번호를 붙이면 해당 그림판만 만듭니다.

```powershell
node art_sources/landwar-captains-20261216/references.cjs
node art_sources/landwar-captains-20261216/references.cjs --player
node art_sources/landwar-captains-20261216/pack.cjs
python -X utf8 tools/images.py
node art_sources/landwar-captains-20261216/colors.cjs
node art_sources/landwar-captains-20261216/build-list.cjs
node tests/landwar_captain_gallery.cjs
node tests/landwar_captains_smoke.cjs
```

`artifacts/landwar-captains/preview.cjs`는 실제 전투 화면을 초당 24장씩 기록하고 해당 시점에 재생한 효과음을 붙입니다. 짧은 시간에 여러 기술을 보여 주기 위해 시연에 한해 일부 장수의 사기를 채운 상태에서 특기를 예약했습니다.
