/* 발견하는 순간의 말 — 같은 말이 되풀이되지 않게, 발견 갈래와 그때의 사정(계약한 것인가, 경쟁자가 가까운가, 모두 지쳤는가, 전설인가)에 따라 고른다.
   js/scenes/common.js 의 발견 연출(discoveryReveal)이 쓴다. {d} 발견 이름 · {sponsor} 계약한 후원자 · {rival} 경쟁자
   고르는 법: G.RevealTalk.shout(d) · reply(d) · noSkill(d) — U.pickFresh 로 바로 앞에 나온 말은 피한다. */
(function (G) {
  'use strict';
  var T = {};
  G.RevealTalk = T;

  // 부관(또는 앞장선 부하)이 외치는 말
  T.SHOUT = {
    kielcanal: ['제독, 밭 한가운데로 배가 지나갑니다! 돛도 없이 연기를 뿜으며 갑니다.', '저 물길 양쪽이 자로 그은 듯 나란합니다. 강이 아닙니다, 제독. 사람이 판 것입니다!'],
    titan: ['제독, 저 거대한 어깨를 보십시오. 하늘을 떠받친다는 아틀라스의 전승이 눈앞에 펼쳐져 있습니다!', '구름에 잠긴 저 봉우리가 거인의 어깨처럼 보입니다. 이곳을 「하늘의 기둥」이라 부른 까닭을 알겠습니다.'],
    geo: ['제독, 해도에 없는 물길입니다! 이 바다는 아직 누구의 지도에도 없습니다.', '측심줄이 바닥에 닿질 않습니다, 제독. 우리가 처음 지나는 바다가 틀림없습니다.',
      '저기 보십시오, 바다가 저쪽으로 열려 있습니다! 이게 바로 {d}입니다.', '나침반을 몇 번이나 다시 봤습니다. 틀림없습니다, 제독. 여기가 {d}입니다.',
      '망대에서 소리칩니다! 물빛이 바뀌었답니다, 제독. {d}에 들어섰습니다.'],
    ruin: ['제독, 풀숲 사이로 돌벽이 보입니다. 사람이 쌓은 것입니다!', '이렇게 큰 돌을 누가 어떻게 옮겼을까요. {d}, 이야기 그대로입니다.',
      '발밑을 조심하십시오, 제독. 이 계단은 몇백 년 동안 아무도 밟지 않은 것 같습니다.', '길잡이가 더는 못 가겠다며 손을 내젓습니다. 저 너머가 {d}{^d|이랍니다/랍니다}.',
      '벽에 새긴 그림이 아직 또렷합니다. 제독, 여기가 {d}입니다.'],
    treasure: ['제독, 뚜껑이 열렸습니다! 이 빛 좀 보십시오.', '손이 떨려서 들 수가 없습니다. 이게 정말 {d}입니까?',
      '모두 손대지 마라! 제독께서 먼저 보셔야 한다.', '먼지를 털어 내니 금빛이 올라옵니다. {d}, 틀림없습니다.'],
    creature: ['쉿, 제독. 소리를 내면 달아납니다. 저기, 바위 그늘에 있습니다.', '선원들이 겁을 먹었습니다. 저런 짐승은 처음 봅니다.',
      '{d}입니다, 제독! 책에서 본 그림하고는 사뭇 다릅니다.', '저 녀석이 우리를 빤히 보고 있습니다. 더 다가가지 마십시오.'],
    // 식물 (2026-10-29): 나무·열매·꽃·선인장·버섯 — 짐승을 만난 말(「쉿, 달아납니다」「저런 짐승은 처음 봅니다」)이 나오지 않게
    plant: ['제독, 저것 좀 보십시오! 이 고장 사람들이 말하던 {d}입니다.', '{d}입니다, 제독! 소문으로만 듣던 그것이 정말 여기 자라고 있습니다.'],
    plant_tree: ['제독, 저 나무 좀 보십시오! 어른 열 명이 팔을 벌려도 둘레가 모자라겠습니다.', '나무꾼 출신 선원이 넋을 놓고 올려다봅니다. 저게 {d}입니다, 제독.',
      '저 나무로 돛대를 깎으면 폭풍에도 끄떡없겠습니다. {d}, 틀림없습니다.', '그늘에 들어서니 공기부터 다릅니다. 이게 {d}입니다, 제독.'],
    plant_fruit: ['제독, 가지마다 열매가 주렁주렁합니다! 이게 {d}입니다.', '단내가 여기까지 납니다, 제독. 선원들이 벌써 침을 삼킵니다.',
      '이 고장 사람들이 따 먹는다는 바로 그 열매입니다. {d}, 틀림없습니다.'],
    plant_flower: ['제독, 저 꽃 좀 보십시오! 바람에 향기가 실려 옵니다.', '꽃잎 빛깔이 이 세상 것 같지 않습니다. 이게 {d}입니다.',
      '선원들이 꽃 앞에서 모자를 벗습니다. {d}, 소문 그대로입니다.'],
    plant_cactus: ['제독, 가시투성이 기둥이 서 있습니다! 이게 {d}입니다.', '물 한 방울 없는 땅에서 저렇게 자라다니요. 맨손으로는 만지지 마십시오, 제독.'],
    plant_fungus: ['제독, 고목 밑동에 붉게 빛나는 것이 있습니다! 이게 {d}입니다.', '옻칠을 한 것처럼 반들반들합니다. 이게 그 귀하다는 {d}입니다, 제독.'],
    people: ['제독, 마을 사람들이 나왔습니다. 손에 든 건 무기가 아니라 선물 같습니다.', '처음 듣는 말입니다만, 웃는 얼굴은 어디나 같군요.',
      '아이들이 배를 보고 뛰어옵니다. 이 사람들이 {d}입니다.', '어른으로 보이는 노인이 앞으로 나섭니다. 예를 갖추시지요, 제독.'],
    nature: ['제독, 저 너머를 보십시오. 말이 나오지 않습니다.', '이런 경치를 두고 돌아가면 아무도 우리 말을 믿지 않을 겁니다.',
      '땅이 울리는 것 같습니다. {d}, 소문보다 훨씬 큽니다.', '선원들이 모두 일손을 놓고 넋을 잃었습니다.'],
    // 교역품: 어느 물건에나 맞는 말 + 물건의 갈래(G.RevealTalk.tradeKind)에 맞는 말 — 상아·비취에 「맛을 보니」가 나오지 않게 (2026-10-19)
    trade: ['이 고장 사람들은 이걸 흔한 것처럼 씁니다. 유럽에 가져가면 금값일 텐데요.', '저기 쌓인 게 모두 {d}입니다, 제독! 소문이 참말이었습니다.',
      '한 짐만 실어 가도 배값이 나오겠습니다, 제독.'],
    trade_spice: ['제독, 이 냄새 맡아 보십시오! 이게 {d}입니다.', '맛을 보니 혀가 얼얼합니다. 장사꾼들 눈이 뒤집히겠군요.', '한 자루만 실어 가도 배값이 나오겠습니다, 제독.'],
    trade_taste: ['제독, 한번 맛을 보십시오. 이게 {d}입니다.', '처음 먹어 보는 맛입니다. 유럽 사람들 입에도 맞겠는데요.', '한 자루만 실어 가도 배값이 나오겠습니다, 제독.'],
    trade_scent: ['제독, 이 향 좀 맡아 보십시오! 이게 {d}입니다.', '한 줌만으로도 이렇게 짙은 향이 나다니요. 궁정과 교회에서 앞다투어 찾겠군요.'],
    // 노예 무역(t_slaves): 물건 자랑·돈 이야기를 하지 않는다 — 이 말만
    trade_grave: ['제독… 사슬에 묶인 사람들이 배에 실리고 있습니다. 이것이 {d}입니다.', '저 사람들의 눈을 차마 마주 볼 수가 없습니다, 제독.', '금과 상아 옆에 사람이 쌓여 있습니다. 이런 장사가 있다는 말은 들었지만….'],
    trade_hand: ['제독, 이 빛깔 좀 보십시오! 이게 {d}입니다.', '손끝에 닿는 결부터 다릅니다. 장인들 손을 거치면 값이 몇 곱절로 뛰겠군요.', '유럽의 귀족들이 앞다투어 찾을 물건입니다, 제독.'],
    any: ['제독, 보십시오! 저것이 바로 소문으로만 듣던 {d}입니다!', '우리가 찾아냈습니다, 제독. {d}입니다!'],
    // 화석 발굴터와 낚싯줄로 건진 난파선 (2026-12-13) — 보물의 「뚜껑이 열렸습니다」「금빛」, 유적의 「계단」「벽에 새긴 그림」이 나오지 않게
    fossil: ['제독, 돌을 갈랐더니 속에 옛 생물의 모양이 그대로 박혀 있습니다!', '이건 그냥 돌이 아닙니다, 제독. 살아 있던 것이 돌이 되었습니다! {d}, 틀림없습니다.',
      '붓으로 흙을 털어 내니 생김새가 드러납니다. 이게 {d}입니다, 제독.', '모두 망치를 내려놓으십시오! 금 간 데를 따라 살살 떼어 내야 합니다. {d}입니다.'],
    wreck: ['제독, 낚싯줄이 무언가 큰 것에 걸렸습니다! 나무 늑골이 올라옵니다!', '물 밑에서 배 한 척이 통째로 떠오릅니다. {d}, 틀림없습니다!',
      '줄을 당길수록 뱃전이 드러납니다, 제독. 이게 {d}입니다.', '조개와 해초를 걷어 내니 뱃머리 조각이 보입니다. {d}입니다, 제독!'],
    legend: ['이야기 속에서나 듣던 {d}{^d|이/가} 정말 눈앞에 있습니다!', '할머니가 들려주시던 옛이야기가 참말이었군요, 제독.', '다들 꿈인 줄 압니다. 서로 꼬집어 보고 있습니다, 제독.'],
    contract: ['제독, 이것입니다! {sponsor}께서 찾으시던 바로 그것입니다.', '이걸 가지고 돌아가면 {sponsor}께서 뭐라 하실지 벌써 궁금합니다.'],
    rival: ['{rival}보다 우리가 먼저입니다, 제독!', '{rival}의 배는 보이지 않습니다. 우리가 먼저 닿았습니다!']
  };
  // 제독의 대답
  T.REPLY = {
    titan: ['하늘을 짊어진 거인이라… 산맥과 전승을 함께 기록해 두자.', '저 어깨에 하늘의 무게가 실린 듯하구나. 이 장엄한 모습을 화첩에 남겨라.'],
    any: ['마침내 찾았구나. 먼 길을 함께 와 준 덕분이다.', '이 눈으로 직접 보게 될 줄이야… 모두 수고했다.', '세상에 이런 것이 있었다니. 빠짐없이 기록해 두자.',
      '잘했다. 오늘 밤엔 다들 한 잔씩 더 받아라.', '서두르지 마라. 천천히, 하나도 놓치지 말고 보자.'],
    legend: ['전설이 거짓이 아니었군… 모두 잘해 주었다.', '꿈을 꾸는 것만 같구나. 이 광경을 잊지 말자.', '옛사람들 말을 비웃던 자들에게 보여 주고 싶구나.'],
    tired: ['다들 지쳤을 텐데 끝까지 버텨 주었구나. 이 광경이 그 값이다.', '굶주리고 지친 날들이 오늘 하루로 다 갚아지는구나.'],
    contract: ['후원자께 가져갈 선물이 생겼구나. 꼼꼼히 기록해라.', '약속을 지킬 수 있겠구나. 하나도 빠뜨리지 말고 적어라.'],
    rival: ['한발 늦었으면 남의 이름으로 남을 뻔했구나.', '이번만큼은 우리가 빨랐구나. 서둘러 돌아가 알리자.'],
    creature: ['겁주지 마라. 우리가 손님이다.', '조용히, 멀리서 보자. 저 녀석들 땅이다.'],
    plant: ['꺾지 말고 씨앗과 가지를 조심히 챙겨라. 고향 땅에서도 자랄지 모른다.', '잎과 꽃, 열매를 하나씩 그려 두어라. 학자들이 반길 것이다.', '이 고장 사람들에게 기르는 법을 물어보자. 정원사들이 탐낼 것이다.'],
    people: ['무기를 내려라. 우리는 장사하러 온 것이지 싸우러 온 게 아니다.', '선물을 꺼내라. 첫인사가 앞날을 정한다.'],
    treasure: ['함부로 손대지 마라. 하나하나 적어 두고 옮긴다.', '이건 우리 것이 아니라 이 땅의 이야기다. 조심히 다뤄라.'],
    fossil: ['서두르지 마라. 부서진 조각 하나도 빠뜨리지 말고 챙겨라.', '얼마나 오랜 세월을 돌 속에서 견뎠을까. 조심히 다뤄라.', '세상이 우리가 알던 것보다 훨씬 오래되었구나. 본 그대로 적어 두자.'],
    wreck: ['천천히 당겨라. 늑골이 부러지면 다시는 못 건진다.', '이 배에 탔던 사람들을 위해 잠깐 모자를 벗자.', '바다가 오랫동안 품고 있던 배다. 조심히 건져 올려라.'],
    grave: ['…이것도 이 바다의 한 모습이구나. 보고 들은 그대로 적어 두어라.', '마음이 무겁구나. 이 일을 잊지 말자.', '돈이 사람 위에 서는 곳이구나. 우리가 무엇을 할지는 우리가 정한다.']
  };
  // 그림·세공·학문에 밝은 사람이 없을 때 (가끔만)
  T.NOSKILL = {
    titan: ['화가가 함께였다면 저 거대한 어깨와 구름 걸린 산봉우리를 한 장에 담았을 텐데요. 이 고장에 전해 오는 아틀라스 이야기도 적어 두겠습니다.'],
    creature: ['생물에 밝은 사람이나 화가가 함께였다면 생김새를 더 자세히 남겼을 텐데요. 눈에 새겨 두겠습니다.', '가까이 갈 수는 없으니 발자국과 생김새를 잘 기억해 두어야겠습니다.',
      '저 녀석 생김새를 말로 옮기자니 막막합니다. 그림 그릴 줄 아는 친구가 하나 있었으면 좋겠습니다.'],
    plant: ['식물에 밝은 학자나 화가가 함께였다면 잎맥 하나까지 그려 갔을 텐데요. 가지 하나를 꺾어 말려 두겠습니다.', '잎과 꽃의 생김새를 말로만 적자니 막막합니다. 그림 그릴 줄 아는 친구가 하나 있었으면 좋겠습니다.'],
    fossil: ['그림을 그릴 줄 아는 사람이 있었더라면 돌 속에 놓인 모양을 그대로 옮겼을 텐데요. 조각마다 놓인 자리를 말로라도 적어 두겠습니다.', '손재주 있는 사람이 하나만 있었어도 돌을 상하지 않게 떼어 냈을 텐데요.'],
    wreck: ['그림을 그릴 줄 아는 사람이 있었더라면 선체의 짜임새를 그대로 옮겨 갔을 텐데요.', '배 목수가 하나만 있었어도 이 배를 어떻게 지었는지 알아냈을 텐데요.'],
    nature: ['그림을 그릴 줄 아는 사람이 있었더라면 이 넓은 풍경을 그대로 옮겨 갈 수 있었을 텐데요.', '산줄기와 물길의 생김새를 화첩에 남기지 못해 아쉽습니다. 눈에 새겨 두어야겠습니다.'],
    any: ['그림을 그릴 줄 아는 사람이 있었더라면 이 모습을 그대로 옮겨 갈 수 있었을 텐데요. 말로만 전하면 믿어 줄지 모르겠습니다.', '솜씨 좋은 화가나 장인이 함께였다면 짜임새까지 자세히 적어 갔을 텐데, 아쉽습니다.',
      '손재주 있는 사람이 하나만 있었어도 본이라도 떠 갔을 텐데요.']
  };
  // 짐승 앞에서 덧붙이는 말 (늘 하지는 않는다)
  T.ANIMAL = ['새끼 뒤에 성체가 있습니다. 더 다가가면 위험합니다. 이 자리에서 조용히 살펴보시지요.', '새끼를 지키러 성체가 나왔습니다. 놀라게 하지 않도록 물러서서 기록하겠습니다.',
    '바람이 저쪽으로 붑니다. 냄새를 맡기 전에 한 걸음 물러서시지요.'];

  // 교역품의 갈래: spice(향신료 — 맵다) · taste(먹고 마시는 것) · scent(향을 맡는 것) · hand(보고 만지는 것 — 상아·비취·융단 …)
  var SCENT = { frankincense: 1, ambergris: 1, musk: 1, sandalwood: 1, tobacco: 1 };
  T.tradeKind = function (d) {
    var g = d && d.good && G.GOOD && G.GOOD[d.good]; if (!g) return 'hand';
    if (G.Slave && G.Slave.is && G.Slave.is(g.id)) return 'grave';
    if (SCENT[g.id]) return 'scent';
    if (g.cat === 'spice') return 'spice';
    if (g.cat === 'food' || g.cat === 'drink' || g.cat === 'lux' || g.id === 'herbs') return 'taste';
    return 'hand';
  };
  /** 화석 발굴터(fossil) · 낚싯줄로 건진 난파선(wreck) — 보물·유적과 다른 말을 쓴다 (없으면 null) */
  T.findKind = function (d) { return d && d.fossil ? 'fossil' : d && d.wreck ? 'wreck' : null; };
  // 발견 갈래 '생물'에는 전설 속 존재·세계수·옛 동물의 뼈도 있다. 외침과 특기 대사가 같은 기준을 쓴다.
  T.kind = function (d) {
    if (!d) return 'any';
    var find = T.findKind(d);
    if (find) return find;
    if (d.natural) return 'nature';
    if (d.cat !== 'creature') return d.cat || 'any';
    if (d.plant || G.Disc && G.Disc.isPlant && G.Disc.isPlant(d)) return 'plant';
    // 얼어붙은 매머드와 큰 뼈는 돌을 쪼개는 화석 발굴터와도 구분한다.
    if (d.fossilExhibit || G.BANTER && G.BANTER.kindOf[d.id] === 'fossil') return 'remains';
    if (d.legendBeast || d.legend || (d.real && d.real.legend) || d.id === 'kraken' ||
        (G.INTERESTS && G.INTERESTS.myth.has(d))) return 'legend';
    if (d.insect) return 'insect';
    return 'creature';
  };
  /** 맛을 볼 수 있는 교역품인가 (요리에 밝은 사람이 맛을 보고 값어치를 알아본다) */
  T.edible = function (d) { return !!(d && d.cat === 'trade') && /^(spice|taste)$/.test(T.tradeKind(d)); };

  function S() { return G.Game.state; }
  function fill(t, ctx) {
    var U = G.U;
    return t.replace(/\{(\^?)(\w+)(?:\|([^}]+))?\}/g, function (m, only, k, pair) {
      var v = ctx[k] == null ? '' : String(ctx[k]);
      return pair ? (only ? U.jx(v, pair) : v + U.jx(v, pair)) : v;
    });
  }
  /** 이 발견의 사정 */
  T.context = function (d) {
    var s = S(), k = s.contract, ctx = { d: d.name };
    if (k && !k.small && (k.disc === d.id) && G.SPONSOR[k.sponsor]) { ctx.contract = true; ctx.sponsor = G.Sponsor.holderName(G.SPONSOR[k.sponsor]); }
    if (d.rival && !(s.disc[d.id] && s.disc[d.id].rival)) {
      var left = (d.rival[0] + (s.flags['delay_' + d.id] || 0)) * 12 + d.rival[1] - (s.date.y * 12 + s.date.m);
      if (left > 0 && left <= 12) { ctx.rival = d.rival[2]; ctx.close = true; }
    }
    ctx.legend = !!(d.real && d.real.legend);
    ctx.tired = !!(s.fleet && (s.fleet.fatigue || 0) >= 60);
    return ctx;
  };
  function pick(key, list, ctx) { return fill(G.U.pickFresh('reveal:' + key, list), ctx); }
  /** 부하의 첫 외침 */
  T.shout = function (d, ctx) {
    ctx = ctx || T.context(d);
    if (d.id === 'titan' || d.id === 'kielcanal') return pick(d.id, T.SHOUT[d.id], ctx);
    if (ctx.close && G.U.chance(0.7)) return pick('rival', T.SHOUT.rival, ctx);
    if (ctx.contract && G.U.chance(0.6)) return pick('contract', T.SHOUT.contract, ctx);
    var kind = T.kind(d);
    if (kind === 'legend' || ctx.legend && G.U.chance(0.6)) return pick('legend', T.SHOUT.legend, ctx);
    if (d.cat === 'trade' && T.tradeKind(d) === 'grave') return pick('trade_grave', T.SHOUT.trade_grave, ctx);
    if (kind === 'fossil' || kind === 'wreck') return pick(kind, T.SHOUT[kind].concat(G.U.chance(0.25) ? T.SHOUT.any : []), ctx);
    var pk = G.Disc && G.Disc.plantKind ? G.Disc.plantKind(d) : null;   // 식물: 짐승의 말 대신 (2026-10-29)
    if (pk) { var PL = (T.SHOUT['plant_' + pk] || []).concat(T.SHOUT.plant).concat(G.U.chance(0.25) ? T.SHOUT.any : []); return pick('plant_' + pk, PL, ctx); }
    var L = (T.SHOUT[kind] || []).concat(d.cat === 'trade' ? T.SHOUT['trade_' + T.tradeKind(d)] || [] : []).concat(G.U.chance(0.25) ? T.SHOUT.any : []);
    return pick(d.cat === 'trade' ? 'trade_' + T.tradeKind(d) : kind, L.length ? L : T.SHOUT.any, ctx);
  };
  /** 제독의 대답 */
  T.reply = function (d, ctx) {
    ctx = ctx || T.context(d);
    if (d.id === 'titan') return pick('r-titan', T.REPLY.titan, ctx);
    if (d.cat === 'trade' && T.tradeKind(d) === 'grave') return pick('r-grave', T.REPLY.grave, ctx);
    if (ctx.tired && G.U.chance(0.6)) return pick('r-tired', T.REPLY.tired, ctx);
    if (ctx.close && G.U.chance(0.6)) return pick('r-rival', T.REPLY.rival, ctx);
    if (ctx.contract && G.U.chance(0.5)) return pick('r-contract', T.REPLY.contract, ctx);
    var ck = T.kind(d);
    if (ctx.legend || ck === 'legend') return pick('r-legend', T.REPLY.legend, ctx);
    var L = T.REPLY.any.concat(T.REPLY[ck] || []);
    return pick('r-' + (ck || 'any'), L, ctx);
  };
  /** 기록할 사람이 없을 때의 아쉬움 — 셋 중 하나꼴로만 (증거 등급 알림이 따로 있다) */
  T.noSkill = function (d) {
    if (!G.U.chance(0.35)) return null;
    var key = d.id === 'titan' ? 'titan' : T.kind(d);
    if (!T.NOSKILL[key]) key = 'any';
    return pick('n-' + key, T.NOSKILL[key], { d: d.name });
  };
  T.animal = function (d) {
    if (T.kind(d) !== 'creature') return null;
    return G.U.chance(0.5) ? pick('animal', T.ANIMAL, {}) : null;
  };
})(window.G = window.G || {});
