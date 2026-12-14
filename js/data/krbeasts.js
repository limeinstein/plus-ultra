/* 짐승을 아끼는 조선의 세 임금 — 성종 · 연산군 · 숙종 (사건: js/systems/krbeasts.js) 2026-12-14 사용자 요청
   「조선의 성종과 숙종은 동물에 대한 발견 선호도가 매우 높다. 발견 시 많은 명성과 돈을 주게 한다.
     성종은 동물원에 동물을 기증하면, 숙종은 자신의 고양이 '금묘'의 친구(고양이 발견물)를 주면 신뢰도가 급상승」
   「연산군도 동일한 동물원 기증 상황을 넣고 조류에 대한 집착을 넣어줘」
   ■ 세 임금이 다스리는 동안 조선 국왕(kr_king)의 좋아하는 발견 첫째가 「생물」이 된다 (taste).
   ■ 발견 때의 하사: 경복궁에서 알현한 뒤 그 임금이 다스리는 동안 동물을 찾으면 그 자리에서 금화·탐험 명성을 후하게 내린다 (한 임금에게 한 종 한 번)
       연산군은 새에 미쳐 있어 새는 몇 곱절, 전설의 새(봉황·삼족오·가루다 …)는 더 — 새가 아닌 짐승에는 시큰둥하다 · 숙종은 고양이에 곱절
   ■ 경복궁 메뉴
     · 「대궐 동물원」(성종·연산군): 찾은 동물(또는 데려온 새끼)을 바치면 신뢰가 크게 오른다. 연산군은 새를 바칠 때 훨씬 더.
     · 「금묘의 벗을 바친다」(숙종): 고양이 발견물(또는 새끼 고양이)을 바치면 신뢰가 크게 오른다.
   ■ 기념품: 성종의 어필(동물원 5종) · 응방의 해동청 깃(연산군에게 새 5종) · 금묘의 금방울(고양이 3종) */
(function (G) {
  'use strict';
  function set(s) { var o = {}; s.split(/\s+/).forEach(function (k) { if (k) o[k] = 1; }); return o; }
  G.KR_BEASTS = {
    // 실제 새
    birds: set('frigatebird albatross paradise penguin ostrich flamingo ploverbird peacock vinousbird crane eagle falcon mallard stork parrot turkey roadrunner budgie kiwi hornbill snowyowl bncrane sacredibis baldeagle toucan emu emperorpenguin condor hummingbird magellanpenguin siberiancrane antpeople ds_191 ds_487 ds_500 ds_788 ds_789 ds_792 ds_793'),
    // 전설의 새 (연산군이 가장 탐낸다 — 찾으면 큰 상을 받지만 동물원에는 들일 수 없다)
    legendBirds: set('phoenix phoenixw roc ds_826 ds_831 ds_529 ds_839'),
    // 매·수리 — 응방(매사냥 관청)에 들일 사냥새
    hawks: set('falcon eagle baldeagle snowyowl condor ds_792'),
    // 집고양이 (금묘의 벗)
    cats: set('siamese russianblue persian angora koreancat vancat'),
    // 생물 갈래지만 짐승이 아닌 것 (귀신·유령선·석상·사람 꼴 괴물)
    notBeast: set('lich deadknight werewolf ghost-ship ds_549 ds_531 ds_834 ds_542 ds_543 ds_550 ds_527 ds_533 ds_545 ds_845 ds_843 ds_833 gwisin elf titan cyclops oni dokkaebi bullocho worldtree'),
    // 전설·화석 (아뢸 수는 있지만 동물원에는 못 들인다) — legendBeast·real.legend 표시가 없는 옛 항목
    legend: set('yeti roc mokele minotaur troll nessie mammoth kraken reddragon unicorn mermaid dragon phoenix smilodon brachio trex trike stego redhare ds_500'),
    // 대궐 동물원에 들일 수 없는 큰 바다 생물·떼 (낚시 물고기·바다 발견물은 따로 거른다)
    noZoo: set('whale dolphin humpback narwhal manatee coelacanth sailfish manta ds_201 ds_202 ds_204 ds_506 ds_801 ds_802 ds_803 ds_808 ds_806 ds_517 periodical fireflyriver monarchwinter dugong')
  };


  // 왕궁에서 한 번씩 만나는 장면. 같은 그림과 제목을 이벤트 도감에서도 쓴다.
  G.KR_BEASTS.shots = {
    '성종': {
      intro: { img: 'events/krbeasts/seongjong_intro', title: '책 밖으로 나온 사슴', text: '성종이 화첩을 펼치자 어린 사슴이 제 그림에 코를 댔다. 임금은 책으로만 보던 먼 나라의 짐승도 만나고 싶어 했다.' },
      welcome: { img: 'events/krbeasts/seongjong_welcome', title: '임금이 손수 쓰는 이름표', text: '제독이 대궐 동물원에 첫 짐승을 바쳤다. 성종은 이름표를 써 주겠다며 손수 붓을 들었다.' },
      keepsake: { img: 'events/krbeasts/seongjong_keepsake', title: '성종의 어필', text: '대궐 동물원이 북적이자 성종이 제독에게 손수 쓴 글씨 한 폭을 내렸다.' }
    },
    '연산군': {
      intro: { img: 'events/krbeasts/yeonsan_intro', title: '세상의 새를 모조리', text: '매를 날려 보낸 연산군이 바다 건너 새들을 이야기했다. 불처럼 붉은 새, 사람 말을 하는 새, 꼬리를 부채처럼 펴는 새까지.' },
      welcome: { img: 'events/krbeasts/yeonsan_welcome', title: '새들의 후원', text: '제독이 처음 새를 바치자 연산군은 온갖 빛깔의 새들이 후원을 가득 메울 날을 그렸다.' },
      keepsake: { img: 'events/krbeasts/yeonsan_keepsake', title: '응방의 해동청 깃', text: '대궐이 날갯짓 소리로 가득 찼다. 연산군이 아끼던 해동청의 꼬리깃에 금실을 감아 제독에게 내렸다.' }
    },
    '숙종': {
      intro: { img: 'events/krbeasts/sukjong_intro', title: '무릎 위의 금묘', text: '상소를 읽던 숙종이 무릎 위에 올라앉은 금묘를 소개했다. 임금이 자리를 비우면 문 앞에서 기다리는 고양이다.' },
      welcome: { img: 'events/krbeasts/sukjong_welcome', title: '금묘의 첫 벗', text: '금묘가 먼 길을 건너온 첫 벗에게 조심스레 코를 내밀었다.' },
      keepsake: { img: 'events/krbeasts/sukjong_keepsake', title: '금묘의 금방울', text: '벗들과 노는 금묘를 바라보던 숙종이 제독에게 작은 금방울을 건넸다. 금묘의 목에 달려 있던 방울이었다.' },
      rest: { img: 'events/krbeasts/sukjong_rest', title: '볕 드는 툇마루', text: '금묘가 벗들과 한데 엉켜 볕 드는 툇마루에서 잠들었다. 숙종이 붓을 내려놓고 오래도록 그 모습을 바라보았다.' }
    }
  };

  // 임금의 말 — {n} 짐승 이름 · {nj} 이름+을/를 · {me} 제독
  G.KR_BEASTS.lines = {
    '성종': {
      intro: '그대가 서쪽 바다 끝까지 다닌다는 그 제독인가. 반갑소.\f『논어』에 시를 배우면 「새와 짐승, 풀과 나무의 이름을 많이 알게 된다」 하였소. 과인은 책으로만 읽은 세상 짐승들을 직접 알고 싶소.\f먼 땅에서 처음 보는 짐승을 찾았다는 소식이 들려올 때마다 후히 상을 내리리다.\f산 것을 데려와 대궐 동물원에 들여 준다면… 그보다 기쁜 일은 없을 것이오.',
      zooOne: ['{nj} 대궐 동물원에 들인다니! 장원서에 일러 가장 볕 좋은 우리를 내주라 하겠소.', '{n}… 과인이 손수 이름표를 써 붙이겠소. 그대의 정성을 잊지 않으리다.'],
      zooLive: '살아 있는 {nj} 데려왔구려! 먼 바닷길을 견디게 하느라 얼마나 애썼겠소. 과인이 매일 들러 보겠소.',
      keepsake: '그대 덕에 대궐 동물원이 제법 그럴듯해졌소. 이것을 받으시오 — 과인이 쓴 글씨요.'
    },
    '연산군': {
      intro: '바다를 떠도는 자라지? 그렇다면 날개 달린 것을 많이 보았겠구나.\f응방의 매들은 이제 지겹다. 깃이 불처럼 붉은 새, 사람 말을 하는 새, 꼬리를 부채처럼 펴는 새… 세상의 새를 모조리 보고 싶다.\f새를 찾았다는 소식이 들릴 때마다 상을 내리마. 산 채로 잡아 와 대궐에 풀어놓는다면 네가 바라는 것은 무엇이든 주마.\f…짐승도 받기는 하겠다. 날지 못하는 것들이지만.',
      zooOne: ['{n}… 짐승이로군. 장원서에 넘겨라. 새는 없느냐?', '{nj} 받아는 두마. 다음엔 날개 달린 것을 가져오너라.'],
      zooBird: ['{n}! 금으로 새장을 짓게 하라. 아니, 후원 하나를 통째로 이 새에게 주어라!', '{nj} 산 채로! 응방의 매 백 마리보다 낫다. 이 자에게 술을 내려라!'],
      zooHawk: '{n}… 이 발톱, 이 눈! 응방에 들여 과인이 몸소 길들이겠다. 사냥이 다시 즐거워지겠구나!',
      keepsake: '네가 바친 새들 덕에 대궐이 날갯짓 소리로 가득하다. 이것을 가져가라 — 과인이 가장 아끼던 해동청의 깃이다.'
    },
    '숙종': {
      intro: '어전 앞으로 나오라. …놀라지 마시오, 이 아이는 금묘라 하오. 과인이 상소를 읽을 때면 이렇게 무릎에 올라와 앉지.\f수라상의 고기를 손으로 떼어 주면 먹고, 과인이 자리를 비우면 문 앞에서 기다린다오. 신하들보다 낫지.\f…금묘가 혼자 지내는 게 늘 마음에 걸렸소. 먼 나라에서 고양이를 찾거든 데려와 주시오. 금묘의 벗으로 삼고 싶소.\f물론 다른 짐승 소식도 반갑소. 먼 땅에서 짐승을 찾을 때마다 후히 상을 내리리다.',
      catOne: ['{n}… 금묘야, 보아라. 네 벗이 왔구나. …허허, 벌써 서로 코를 맞대는구려.', '먼 나라의 {nj} 금묘의 벗으로 데려오다니. 과인의 마음을 그대만큼 아는 이가 없구려.'],
      catLive: '살아 있는 {nj} 품에 안고 왔구려! 금묘가 처음엔 털을 세우더니… 보시오, 벌써 함께 볕을 쬐고 있소.',
      keepsake: '금묘가 벗들과 노는 모습을 보면 과인의 근심이 다 사라지오. 이것을 받으시오 — 금묘의 목에 달았던 금방울이오.'
    }
  };

  if (G.ITEMS && G.ITEM) {
    var add = function (it) { if (!G.ITEM[it.id]) { G.ITEMS.push(it); G.ITEM[it.id] = it; } };
    add({ id: 'kr_seongjong_brush', name: '성종의 어필', kind: 'special', price: 0, reg: [], rare: true,
      desc: '성종이 대궐 동물원을 채워 준 제독에게 써 준 글씨 한 폭. 「새와 짐승, 풀과 나무의 이름을 많이 안다(多識於鳥獸草木之名)」 — 『논어』의 한 구절이다.' });
    add({ id: 'kr_yeonsan_feather', name: '응방의 해동청 깃', kind: 'special', price: 0, reg: [], rare: true,
      desc: '연산군이 가장 아끼던 사냥매 해동청의 꼬리깃. 새에 미친 임금이 새를 바친 제독에게 내렸다. 깃 끝에 금실이 감겨 있다.' });
    add({ id: 'kr_geummyo_bell', name: '금묘의 금방울', kind: 'special', price: 0, reg: [], rare: true,
      desc: '숙종의 고양이 금묘가 목에 달고 다니던 작은 금방울. 흔들면 대궐 마루를 걷던 고양이 발소리처럼 가볍게 울린다.' });
  }
})(window.G = window.G || {});
