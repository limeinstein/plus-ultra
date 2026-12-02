#!/usr/bin/env node
/* 역사·종교 건축 발견물의 4×4 시네마틱 원화 프롬프트를 만든다. */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');

// 게임 자료에서는 유적에 함께 들어가지만 축조 장면의 대상이 아닌 발견물.
const OTHER_SUBJECTS = new Set([
  'brendan', 'mu', 'santamaria', 'antikythera', 'yonaguni', 'shamanrock', 'laasgeel', 'gwiongwion', 'ramsund'
]);

/* 7~10칸은 건물마다 실제 동선을 쓴다. 특히 실내가 없는 유적에 공통
   "문턱을 넘어 내부" 지시를 섞으면 생성기가 허구의 방을 만들기 쉽다. */
const EXPLORATION_BEATS = {
  konjiki: [
    '7칸: 카메라가 실물 불당의 정면 계단과 출입구로 다가가 안으로 들어간다. 사람 눈높이, 실제 크기감.',
    '8칸: 금박으로 장엄한 불당 안의 불단과 아미타불, 기둥과 천장을 넓게 둘러본다. 현존 구조에 근거한 작은 예배 공간이다.',
    '9칸: 같은 불당 안에서 카메라만 움직여 불단 장식과 내부 구조를 다른 방향에서 살핀다.',
    '10칸: 정면 출입구로 돌아 나가며 어두운 불당에서 바깥 낮빛으로 노출이 자연스럽게 변한다.'
  ],
  isfahanmosque: [
    '7칸: 카메라가 실물 모스크의 높은 이완을 지나 안뜰과 기도실 입구로 들어간다. 사람 눈높이, 실제 크기감.',
    '8칸: 돔 아래 기도실의 푸른 타일, 아치, 미흐라브와 채광을 넓게 둘러본다.',
    '9칸: 같은 기도실에서 카메라만 움직여 돔 안쪽과 타일 문양, 공간의 깊이를 다른 방향에서 살핀다.',
    '10칸: 이완을 향해 되돌아 나가며 그늘진 기도실에서 밝은 안뜰과 바깥 낮빛으로 이어진다.'
  ],
  ananda: [
    '7칸: 카메라가 실물 사원의 현관과 회랑 입구로 다가가 안으로 들어간다. 사람 눈높이, 실제 크기감.',
    '8칸: 사원 안의 회랑, 높은 불상, 벽감과 채광을 넓게 둘러본다.',
    '9칸: 같은 회랑에서 카메라만 움직여 불상과 벽면 부조, 통로의 깊이를 다른 방향에서 살핀다.',
    '10칸: 현관으로 돌아 나가며 그늘진 회랑에서 바깥 낮빛으로 노출이 자연스럽게 변한다.'
  ],
  apostolic: [
    '7칸: 카메라가 실물 대성당의 중앙 출입구와 현관을 지나 본당으로 들어간다. 사람 눈높이, 실제 크기감.',
    '8칸: 중앙 신랑, 거대한 돔, 제단과 열주를 역사적 모습에 맞게 넓게 둘러본다.',
    '9칸: 같은 본당에서 카메라만 움직여 측랑과 조각, 돔 아래 공간의 깊이를 다른 방향에서 살핀다.',
    '10칸: 중앙 출입구로 돌아 나가며 성당 안의 부드러운 어둠에서 광장의 낮빛으로 이어진다.'
  ],
  colosseum: [
    '7칸: 카메라가 실물 원형경기장의 아치형 입구를 지나 관중 통로로 들어간다. 사람 눈높이, 실제 크기감.',
    '8칸: 실제 구조인 석조 관중 통로와 계단을 따라 경기장과 객석이 열리는 지점을 넓게 살핀다. 별도의 허구 방은 만들지 않는다.',
    '9칸: 같은 관중 동선에서 카메라만 움직여 객석, 아레나와 지하 구조를 다른 방향에서 살핀다.',
    '10칸: 아치형 통로를 따라 바깥으로 나가며 그늘에서 로마의 낮빛으로 이어진다.'
  ],
  colossus: [
    '7칸: 실내나 출입문을 만들지 않는다. 카메라가 항구 입구의 실물 거상 발치와 석조 받침으로 다가간다.',
    '8칸: 사람 눈높이로 받침 둘레와 청동 조각의 다리, 항구 쪽 구조를 올려다보며 야외 답사한다.',
    '9칸: 같은 야외 위치에서 카메라가 거상 반대편과 선박이 드나드는 수로 쪽으로 이동해 실제 외부 구조를 살핀다.',
    '10칸: 받침과 항구 가장자리에서 다시 물러나 거상 전체가 보이는 바깥으로 나온다. 허구의 방, 내부 계단, 몸속 공간은 없다.'
  ],
  haamonga: [
    '7칸: 실내나 출입문을 만들지 않는다. 카메라가 들판의 실물 거석문 정면으로 다가간다.',
    '8칸: 사람 눈높이로 세 개 산호석의 결구, 표면과 받침부를 가까이에서 야외 답사한다.',
    '9칸: 같은 들판에서 거석문 사이를 지나 반대편으로 이동하며 두 기둥과 상인방의 실제 구조를 살핀다.',
    '10칸: 거석문 뒤쪽에서 다시 바깥으로 물러나 주변 지형과 함께 전체 모습을 보여 준다. 허구의 방이나 복도는 없다.'
  ],
  nanmadol: [
    '7칸: 지붕 덮인 실내나 허구의 문을 만들지 않는다. 카메라가 수로에서 실물 현무암 성벽의 열린 통로와 섬 안으로 들어간다.',
    '8칸: 사람 눈높이로 현무암 기둥을 엇갈려 쌓은 벽 사이의 야외 마당과 수로를 답사한다.',
    '9칸: 같은 개방 유적에서 다른 통로와 중앙 의례 공간, 물가의 실제 구조를 살핀다. 장면 위에는 계속 하늘이 열린다.',
    '10칸: 열린 통로를 되짚어 수로와 바깥으로 나간다. 허구의 방, 천장, 실내 장식은 없다.'
  ],
  qutb: [
    '7칸: 카메라가 실물 첨탑의 작은 출입구로 다가가 역사적으로 실제 존재하는 나선 계단에 들어간다. 사람 눈높이, 실제 크기감.',
    '8칸: 좁은 원통형 탑 안의 석조 나선 계단, 벽과 작은 채광창을 위아래로 살핀다. 넓은 허구의 방은 만들지 않는다.',
    '9칸: 같은 나선 계단에서 카메라만 이동해 층간 구조와 발코니로 이어지는 실제 통로를 다른 방향에서 살핀다.',
    '10칸: 계단을 내려와 작은 출입구로 나가며 어둠에서 델리의 낮빛으로 이어진다.'
  ],
  rila: [
    '7칸: 카메라가 실물 수도원의 회랑과 교회 출입구를 지나 안으로 들어간다. 사람 눈높이, 실제 크기감.',
    '8칸: 교회 안의 프레스코화, 기둥, 이코노스타시스와 돔을 넓게 둘러본다.',
    '9칸: 같은 교회 안에서 카메라만 움직여 벽화와 예배 공간의 깊이를 다른 방향에서 살핀다.',
    '10칸: 회랑과 안뜰을 향해 돌아 나가며 교회 안의 어둠에서 산중 낮빛으로 이어진다.'
  ],
  templomayor: [
    '7칸: 카메라가 완공 당시 실물 대신전의 넓은 중앙 계단을 올라 정상의 쌍둥이 신전 입구로 다가간다. 사람 눈높이, 실제 크기감.',
    '8칸: 역사적으로 존재한 정상 신전의 작고 어두운 제의 공간과 제단을 절제해 보여 준다. 피라미드 몸체 속에 허구의 큰 방은 만들지 않는다.',
    '9칸: 같은 정상부에서 카메라가 다른 신전과 테노치티틀란 광장을 향해 이동하며 쌍둥이 성소와 야외 제의 공간을 살핀다.',
    '10칸: 중앙 계단을 따라 광장으로 내려가며 정상부 그늘에서 바깥 낮빛으로 이어진다.'
  ],
  theodoric: [
    '7칸: 카메라가 실물 영묘의 아래층 출입구로 다가가 십자형 내부로 들어간다. 사람 눈높이, 실제 크기감.',
    '8칸: 실제 석조 아래층 방의 두꺼운 벽, 아치와 창을 넓게 둘러본다.',
    '9칸: 같은 영묘 안에서 카메라만 움직여 위층 묘실과 거대한 단일석 지붕 아래의 실제 공간을 살핀다.',
    '10칸: 출입구로 돌아 나가며 석실의 어둠에서 라벤나의 낮빛으로 이어진다.'
  ],
  tula: [
    '7칸: 실내나 출입문을 만들지 않는다. 카메라가 실물 피라미드 계단을 올라 정상의 돌 전사상 열로 다가간다.',
    '8칸: 사람 눈높이로 네 전사상의 조각, 복식과 기둥 역할을 하는 실제 야외 구조를 답사한다. 위로 하늘이 열린다.',
    '9칸: 같은 정상부에서 전사상 사이와 뒤편 열주 흔적을 따라 이동하며 다른 방향의 조각과 광장을 살핀다.',
    '10칸: 계단을 따라 광장으로 내려가 전사상 전체가 보이는 바깥으로 나온다. 허구의 방이나 천장은 없다.'
  ],
  zimbabwe: [
    '7칸: 지붕 덮인 실내나 허구의 문을 만들지 않는다. 카메라가 실물 대성벽의 좁은 열린 입구와 통로로 들어간다.',
    '8칸: 사람 눈높이로 마른돌 성벽 사이의 야외 회랑과 원뿔탑, 열린 중앙 공간을 답사한다. 위로 하늘이 보인다.',
    '9칸: 같은 개방 유적에서 굽은 성벽 통로를 따라 이동하며 돌쌓기와 실제 안쪽 마당을 다른 방향에서 살핀다.',
    '10칸: 열린 입구를 되짚어 성벽 바깥 초원으로 나간다. 허구의 방, 천장, 실내 장식은 없다.'
  ]
};

const DEFAULT_EXPLORATION = [
  '7칸: 카메라가 실물 건물의 주 출입구로 다가가 문턱을 넘는다. 사람 눈높이, 실제 크기감.',
  '8칸: 내부의 대표 공간을 넓게 둘러보는 장면. 구조, 천장, 기둥, 벽화, 제단 또는 생활 공간을 시대에 맞게 보여 준다.',
  '9칸: 내부에서 다른 방향을 돌아보며 핵심 세부와 공간의 깊이를 보여 준다. 8칸과 동일한 내부이고 카메라만 이동한다.',
  '10칸: 카메라가 출입구 쪽으로 돌아 밖으로 나간다. 실내의 어둠에서 바깥 낮빛으로 자연스럽게 노출이 변한다.'
];

const OPEN_AIR_IDS = new Set([
  'colossus', 'haamonga', 'nanmadol', 'tula', 'zimbabwe', 'carnac', 'stonehenge', 'nazca', 'greatwall',
  'goldengate', 'ponte25abril', 'forthbridge', 'bosphorusbridge', 'akashibridge', 'corinthcanal', 'suezcanal',
  'poompuhar', 'dwarka', 'baiae', 'pavlopetri', 'atlityam', 'unakoti', 'munmu'
]);

const OPEN_AIR_EXPLORATION = [
  '7칸: 카메라가 실제 접근로를 따라 대상의 관찰 지점에 다가간다. 사람 눈높이이며 위치와 크기가 자연스럽게 이어진다.',
  '8칸: 열린 통로, 다리 위, 선돌 사이, 기단 또는 유적에서 확인되는 야외 공간을 높이와 폭이 읽히게 답사한다.',
  '9칸: 같은 장소에서 시선을 돌려 다른 방향의 재료, 지형, 관찰 가능한 구조를 살핀다.',
  '10칸: 같은 접근로를 되짚어 넓은 바깥 시야로 돌아온다. 열린 유적 위로 하늘이나 수면이 이어진다.'
];

/* 이름만으로 다른 지역 양식이나 통속적 복원이 나오기 쉬운 항목은 정체성을
   명시한다. 이 문장은 이후 원화를 다시 만들 때도 같은 고증을 보존한다. */
const SUBJECT_GUIDANCE = {
  konjiki: 'Subject identity: 일본 히라이즈미 주손지 금색당. 헤이안 후기의 작고 정방형인 단층 아미타불당이며, 낮은 보물지붕형 기와지붕과 금박 목조 외벽, 짧은 정면 계단을 갖춘다. 동남아식 첨탑·겹지붕·거대한 황금 궁전으로 바꾸지 않는다.',
  colossus: 'Subject identity: 헬레니즘 시대 태양신 헬리오스의 고전 그리스식 청동 거상. 광선관을 쓰고 두 발을 모아 항구 옆 하나의 거대한 석조 받침에 선다. 횃불·서판을 든 자유의 여신상 모습이나 항구를 양다리로 가로지르는 통속적 자세로 만들지 않는다.',
  nanmadol: 'Subject identity: 폰페이 앞바다의 낮은 인공섬·조수 수로·난다우와스형 현무암 성벽군. 각기둥 모양의 현무암을 통나무처럼 가로세로 엇갈려 쌓고 산호 자갈로 채운다. 계단식 피라미드·지구라트·높은 중앙 신전은 만들지 않는다.'
};

function loadRuins() {
  const context = { G: {}, document: {}, setTimeout() {} };
  context.window = context;
  vm.createContext(context);
  const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const [, relative] of index.matchAll(/<script src="([^"]+)"/g)) {
    if (relative !== 'js/core/util.js' && !relative.startsWith('js/data/')) continue;
    const file = path.join(ROOT, relative);
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  }
  return context.window.G.DISCOVERIES.filter(function (discovery) {
    return (discovery.cat === 'ruin' && !OTHER_SUBJECTS.has(discovery.id)) || discovery.id === 'ds_558';
  });
}

function promptFor(discovery) {
  const place = discovery.name;
  const historicalContext = [discovery.desc, discovery.hint].filter(Boolean).join(' ');
  const uncertain = discovery.legend || discovery.real?.legend
    ? '전설·위치 불확실 요소는 확정 사실처럼 보이지 말고, 알려진 시대 자료에 근거한 절제된 추정 복원으로 표현한다.'
    : '건축 양식, 재료, 복식, 도구와 주변 지형은 해당 장소와 건립 시대에 맞게 고증한다.';
  const openAir = OPEN_AIR_IDS.has(discovery.id);
  const exploration = EXPLORATION_BEATS[discovery.id] || (openAir ? OPEN_AIR_EXPLORATION : DEFAULT_EXPLORATION);
  const routeSummary = openAir ? '야외 현장 답사' : '입장·내부 답사';
  const explorationLight = openAir
    ? '열린 야외 유적의 자연광과 그늘'
    : '내부의 자연스러운 어둠과 채광';
  const subjectGuidance = SUBJECT_GUIDANCE[discovery.id];
  return [
    'Use case: historical-scene',
    'Asset type: 브라우저 탐험 게임의 역사·종교 건축 발견 GIF용 4×4 시네마틱 스토리보드 원화',
    `Primary request: ${place}의 건설, 완공, ${routeSummary}, 외부 360도 회전을 하나의 연속된 발견 장면으로 만든다.`,
    '',
    `사실적인 나무 제도 테이블 위에 펼쳐진 큰 건축 도면 위에 직접 전시된, 건설 중인 ${place}의 고대 문명 매우 정교한 미니어처 디오라마. 장면에는 ${place}의 상징적인 역사 건축물이 등장하며, 다양한 건설 단계의 부분적으로 완성된 기념물, 사원, 탑, 성벽, 궁전, 거리 또는 의례 구조물이 포함된다. 작은 장인, 건축가, 기술자, 노동자들이 역사적으로 정확한 도구, 비계, 경사로, 크레인, 수레, 석재 블록, 목재 골조, 건설 플랫폼을 사용하여 장면 전체에서 자연스럽게 상호작용한다.`,
    '미니어처 지형은 아래에 인쇄된 공학 도면과 매끄럽게 어우러지며, 모래, 돌, 흙, 대리석, 초목 또는 사막의 사실적인 질감을 눈에 보이는 건축 평면도, 입면 스케치, 치수, 주석, 단면도와 결합한다. 작업 공간 주변에는 제도 기구, 컴퍼스, 말린 양피지 도면, 책, 자, 황동 추, 양초, 지도, 조각 도구, 역사적 참고 자료가 있어 작업장 분위기를 강화한다.',
    '노트르담 대성당 발견 장면과 같은 사실적인 회화풍이다. 작업대에 드는 따뜻한 창빛과 건축 재료의 질감을 살린다. 1~5칸은 같은 작업대, 창, 도구, 축척, 카메라 방향을 고정하고 공사 상태만 차례로 바꾼다. 각 컷의 좌우 끝까지 장소와 배경을 그린다.',
    '',
    `Historical subject: ${historicalContext}`,
    ...(subjectGuidance ? [subjectGuidance] : []),
    `Historical accuracy: ${uncertain}`,
    '잠긴 도시·항구는 확인되는 옛 구조를 따라 수면과 수중 시점을 표현한다. 한 화면에 들지 않는 성벽·운하·도시 유적은 설명을 대표하는 같은 구간을 모든 외부 컷에 사용한다.',
    '',
    'Storyboard: 정확히 같은 건물과 장소가 이어지는 4열×4행, 총 16칸. 읽는 순서는 왼쪽에서 오른쪽, 위에서 아래.',
    '1칸: 따뜻한 낮빛의 나무 제도 테이블, 큰 청사진 전체, 공사 터를 표시한 작은 지형과 첫 기초 작업.',
    '2칸: 같은 청사진 위에서 기초와 하부 구조를 쌓는 미니어처 공사. 작은 인부와 시대에 맞는 장비가 실제 작업 중이다.',
    '3칸: 같은 위치와 축척에서 골조·기둥·벽체가 절반가량 올라온 미니어처 공사.',
    '4칸: 지붕·탑·외장과 장식을 마무리하는 거의 완성된 미니어처. 비계 일부가 남아 있다.',
    '5칸: 비계가 걷힌 완성 미니어처를 같은 도면 위에서 보여 준다. 다음 컷의 실물과 화면 내 크기·위치, 실루엣과 카메라 각도를 맞춘다.',
    '6칸: 실제 역사 공간으로 전환한다. 같은 건물을 같은 방향에서 바라보고 도시·숲·광장 등 실제 주변 환경으로 화면 좌우를 채운다.',
    ...exploration,
    '11칸: 건물 전체가 보이는 거리의 정면 0도. 맑은 낮, 360도 회전의 시작.',
    '12칸: 같은 거리·높이·초점거리의 약 60도 외관. 낮에서 노을로 물드는 늦은 오후.',
    '13칸: 약 120도 외관. 선명한 노을의 금빛과 긴 그림자.',
    '14칸: 약 180도 뒤쪽 외관. 달빛과 별이 있는 깊은 밤, 건물 형태는 분명히 읽힌다.',
    '15칸: 약 240도 외관. 밤이 걷히는 푸른 새벽, 지평선이 밝아진다.',
    '16칸: 약 300도 외관. 해가 떠오르고 다시 밝은 낮으로 이어진다. 전체 건물과 기단이 보이는 마지막 정지 장면이다.',
    '',
    'Interior exception: 실제로 들어갈 수 있는 실내가 없는 거석, 지상화, 조각상, 다리, 성벽, 야외 제단, 무덤 봉분 또는 개방 유적의 7~10칸은 실제 야외 동선으로 그린다. 열린 입구·통로·중앙 공간·기단 등 확인되는 구조를 사람 눈높이로 답사한다. 허구의 방·천장·복도를 만들지 않는다.',
    'Continuity: 16칸 모두 건물의 비례, 재료, 장식, 주변 지형과 출입구 위치를 이어 간다. 실내에서는 들어온 문과 계단을 되짚어 나온다. 11~16칸은 한 방향으로 돌며 먼 거리에서 건물 전체를 보여 준다. 6칸부터는 건물과 시대 풍경을 실물 크기로 그린다.',
    'Composition/framing: 원화 전체 4608×2048, 4열×4행. 각 컷은 1152×512·9:4. 실제 장소를 끝까지 그려 전체 화면을 채우고 외관의 지붕·탑·기단을 살린다. 빈 띠, 거울 복제, 가로 늘리기를 쓰지 않는다.',
    `Lighting/mood: 제도실의 따뜻한 낮 → 실제 장소의 낮 → ${explorationLight} → 외부 낮 → 노을 → 밤 → 동틀 무렵 → 낮.`,
    'Style/medium: 초사실적 사진, 영화적 건축 다큐멘터리, 박물관 품질의 미니어처와 실물 공간을 명확히 구분.',
    'Constraints: 정확히 16칸, 같은 대상의 연속 장면, 역사적으로 타당한 완공 당시 모습, 자연스러운 카메라 이동, 해부학적으로 자연스러운 인물, 글자·숫자·설명표·테두리·칸 사이 여백·로고·워터마크 없음.',
    'Avoid: 서로 다른 건물로 변형, 외부 회전 중 건물 형태 변화, 거울상, 잘린 지붕이나 탑, 현대 장비와 현대 관광객, 판타지 장식, 허구의 실내, 미니어처와 실물의 혼동, 한 칸 안에 여러 시점을 합성, 틸트시프트 효과가 남은 실물 장면.'
  ].join('\n');
}

function parseArgs(argv) {
  const result = { only: null, out: null, strips: false };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--only') result.only = (argv[++i] || '').split(',').filter(Boolean);
    else if (argv[i] === '--out') result.out = argv[++i];
    else if (argv[i] === '--strips') result.strips = true;
    else throw new Error('알 수 없는 인수: ' + argv[i]);
  }
  return result;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  let rows = loadRuins();
  if (args.only) {
    const wanted = new Set(args.only);
    rows = rows.filter(function (row) { return wanted.has(row.id); });
    const missing = args.only.filter(function (id) { return !rows.some(function (row) { return row.id === id; }); });
    if (missing.length) throw new Error('없는 유적 발견물 ID: ' + missing.join(', '));
  }
  const payload = rows.map(function (discovery) {
    const prompt = promptFor(discovery);
    return {
      id: discovery.id,
      name: discovery.name,
      source: `tools/ruin_gifs/v3/master/${discovery.id}.png`,
      prompt: args.strips ? stripPrompts(prompt) : prompt
    };
  });
  const json = JSON.stringify(payload, null, 2) + '\n';
  if (args.out) fs.writeFileSync(path.resolve(args.out), json, 'utf8');
  else process.stdout.write(json);
}

function stripPrompts(prompt) {
  const lines = prompt.split('\n');
  const scenes = lines.filter(line => /^\d+칸:/.test(line));
  const shared = lines.filter(line => !/^\d+칸:|^Asset type:|^Storyboard:|^Composition\/framing:|^Constraints:/.test(line));
  return Array.from({ length: 4 }, (_, group) => [
    ...shared,
    `출력은 9:16 세로 원화 한 장이다. 아래 네 장면을 순서대로 한 열에 쌓는다. 각 장면은 9:4·1152×512를 목표로 하며 화면 전체 폭을 채운다. 정확히 25%, 50%, 75%에서 행을 나누고 칸막이·테두리·문자는 두지 않는다.`,
    ...scenes.slice(group * 4, group * 4 + 4)
  ].join('\n'));
}

if (require.main === module) main();

module.exports = { loadRuins, promptFor, EXPLORATION_BEATS, OPEN_AIR_IDS, SUBJECT_GUIDANCE };
