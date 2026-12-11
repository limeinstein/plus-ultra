/* 라임 칵테일과 바이올린 — 아인슈타인의 문 (G.Einstein) 2026-12-11 사용자 요청 (사람·물건: js/data/einstein.js)
   ■ 문이 서는 때: 아이비리그 여덟 대학(G.BALANCE.einstein.ivy — 하버드·예일·프린스턴·컬럼비아·펜실베이니아·브라운·다트머스·코넬)을 제독이 모두 찾은 뒤.
   ■ 문이 서는 곳: 항구가 있는 도시의 거리, 항구 건물 바로 곁 (town.js ORDER에서 harbor 다음). 문짝 하나만 서 있는 「건물」 — 크기는 여관 문만 하다.
     처음엔 「수상한 문」, 아인슈타인을 만난 뒤엔 「아인슈타인의 문」. 개척 도시·해적 소굴·사람 없는 섬에는 서지 않는다.
   ■ 처음 문을 열면 (대사의 큰 줄기는 사용자가 정한 글 그대로)
     ① 라임 칵테일을 든 아인슈타인이 반긴다 — 「모두가 비슷한 생각을 한다는 것은, 아무도 생각하고 있지 않다는 말이지」
     ② 남자 제독 · 배에 부인(본처 또는 둘째 부인들)이 함께 탔으면: 「자넨 이미 누군가의 소유물인가?」 → 부인(들)이 저마다 반발 → 상대성 이야기로 화제를 돌린다
     ③ 남자 제독 · 부인이 아닌 여자 항해사 가운데 호감(m.aff)이 affMin 이상인 사람이 배에 있으면: 「사랑에 빠지는 것은 중력 탓이 아니지…」 → 그녀(들)가 반발
        → (②를 거쳤으면) 한마디 덧붙이고, (②가 없었으면) 상대성 이야기로 화제를 돌린다
     ④ 여자 제독: 「나는 네가 소녀라는 것을 신경 쓰지 않는다…」 → 제독이 반발 → 「홀로 걷는 여성은…」
     ⑤ 모두: 「한 번도 실수해 보지 않은 사람은…」 → 바이올린 「리나」를 건넨다 (einstein_violin, 매력 +10) · 사교 명성
        짐이 가득하면 다음에 다시 열 때 건넨다.
   ■ 그 뒤로 문을 열면 아인슈타인이 짧게 한마디 하고, 제독은 거리로 돌아온다. 문을 여는 데에도 다른 건물처럼 하루가 흐른다.
   ■ 저장: s.einstein = { met, got, pend } — 없으면 아직 만나지 않은 것 */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var EI = G.Einstein = {};
  function K() { return G.BALANCE.einstein; }
  function S() { return G.Game && G.Game.state; }
  function st() { var s = S(); if (!s) return null; return s.einstein || (s.einstein = {}); }
  function C() { return G.Scenes && G.Scenes.city; }

  /** 아이비리그 여덟 대학을 모두 찾았나 */
  EI.unlocked = function () {
    var s = S(); if (!s || !G.Disc || !G.Disc.foundByMe) return false;
    var ivy = K().ivy || []; return ivy.length > 0 && ivy.every(function (id) { return G.Disc.foundByMe(id); });
  };
  EI.met = function () { var s = S(); return !!(s && s.einstein && s.einstein.met); };
  /** 이 도시 거리에 문이 서는가 */
  EI.here = function (c) { return !!(c && !c.outpost && !c.lair && c.colony == null && EI.unlocked()); };
  EI.doorName = function () { return EI.met() ? '아인슈타인의 문' : '수상한 문'; };

  // ---------------------------------------------------------------- 말하는 사람
  function E(emotion) { var sp = G.Hist ? G.Hist.speaker('einstein') : { name: '아인슈타인' }; return mood(sp, emotion || 'warm'); }
  function me() { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
  function mood(sp, emotion) { var o = {}, k; for (k in sp) o[k] = sp[k]; o.emotion = emotion; return o; }
  async function say(text, sp) { await UI.say(text, sp || {}); }
  async function withShot(key, title, play) {
    var shot = G.FamEv.showPic({ img: 'legend-events/' + key, title: title });
    try { await shot.ready; return await play(); }
    finally { await shot.stop(); }
  }

  /** 배에 함께 탄 아내들 (본처 + 둘째 부인) — 남자 제독일 때만 */
  function wives() {
    if (R.heroFemale && R.heroFemale()) return [];
    if (G.Life && G.Life.wivesAboard) return G.Life.wivesAboard();
    return [];
  }
  /** 부인이 아닌 여자 항해사 가운데 호감이 쌓인 사람 (배에 있고 숨어 있지 않은) — 남자 제독일 때만 */
  function admirers() {
    var s = S(), p = s.player, min = K().affMin;
    if (R.heroFemale && R.heroFemale()) return [];
    var wifeIds = wives().map(function (w) { return w.id; });
    return (s.mates || []).filter(function (m) {
      var d = G.MATE[m.id]; if (!d || d.g !== 'f' || d.minor) return false;
      if (m.id === p.wife || wifeIds.indexOf(m.id) >= 0 || (G.Wives && G.Wives.of(m.id))) return false;
      if (R.mateHidden && R.mateHidden(m)) return false;
      if (G.MateTalk && G.MateTalk.loveable && !G.MateTalk.loveable(d)) return false;
      return (m.aff || 0) >= min;
    }).sort(function (a, b) { return (b.aff || 0) - (a.aff || 0); })
      .map(function (m) { return { id: m.id, name: G.MATE[m.id].name, speaker: G.Wives ? G.Wives.speaker({ id: m.id }) : { name: G.MATE[m.id].name } }; });
  }
  function names(list) { return list.map(function (x) { return x.name; }).join('·'); }

  // ---------------------------------------------------------------- 대사 (사용자가 정한 글은 그대로)
  var L = EI.LINES = {
    enter: '문고리를 돌리자 바다 냄새가 뚝 끊겼다. 안은 조용한 방이었다. 벽난로 곁 안락의자에 흰머리가 사방으로 뻗친 노인이 앉아, 라임 한 조각을 띄운 잔을 천천히 기울이고 있었다. 의자 곁에는 바이올린 한 대가 세워져 있었다.',
    greet: '오 자네는 다른 사람들과 틀리군. 모두가 비슷한 생각을 한다는 것은, 아무도 생각하고 있지 않다는 말이지. 이 문을 열었다는 것이 다른 사람들과 다르다는 거겠지?',
    wife: '훗, 자넨 이미 누군가의 소유물인가? 여자는 결혼 전에는 남자를 얻기 위해 모든 것을 바치지만, 결혼 후에는 그 남자를 자신의 소유물로 만들기 위해 모든 것을 바친다네.',
    relativity: '아름다운 여자와 함께 앉아 있으면 1시간이 1초처럼 느껴지지만, 뜨거운 난로 위에 앉아 있으면 1초가 1시간처럼 느껴진다. 그것이 바로 상대성이라네.',
    admirer: '사람이 사랑에 빠지는 것은 중력 탓이 아니지. 그런데 남자는 여자가 변하지 않기를 바라며 결혼하고, 여자는 남자가 변하기를 바라며 결혼한다. 결국에는...',
    admirerAfter: '…허허, 보게. 이분들 앞에서는 1초가 1시간 같지 않나? 내 말이 맞지. 상대성이라니까.',
    girl: '나는 네가 소녀라는 것을 신경 쓰지 않는다. 중요한 것은 너 자신도 그것을 신경 쓰지 않는 것이다. 그럴 이유가 전혀 없으니까',
    girlBack: '소녀라니요. 나는 이 배의 제독이에요. 그리고 신경 쓰지 말라는 말을 먼저 꺼낸 건 당신이잖아요.',
    alone: '대중을 따르는 여성은 대개 대중보다 더 멀리 나아가지 못한다. 하지만 홀로 걷는 여성은 아무도 가보지 못한 곳에 도달할 가능성이 크다네. 자네는 이미 알고 있군.',
    mistake: '한 번도 실수해 보지 않은 사람은 한 번도 새로운 것을 시도한 적이 없는 사람이니... 성공한 사람이 되려 하지 말고, 가치 있는 사람이 되게나.',
    hand: '아인슈타인이 의자 곁의 바이올린을 집어 들어 제독에게 내밀었다.',
    lina: '이 녀석 이름은 리나라네. 생각이 막히면 켜 보게. 줄이 엉키는 날도 있겠지만, 그게 다 새로운 걸 해 본다는 뜻이니까.',
    full: '…자네 짐칸이 꽉 찼군. 자리를 비우고 다시 오게. 리나는 여기서 기다리겠네. 나는 시간이 많거든 — 아주 상대적으로.',
    again: '왔군. 이번엔 리나가 들어갈 자리가 있나?',
    out: '문을 닫고 돌아서자 다시 갯내와 갈매기 소리가 밀려왔다. 뒤를 돌아보니 문은 그 자리에 그대로 서 있었다 — 문 하나만.',
    farewell: '갈매기 소리에 돌아보니 흰 문이 한 뼘쯤 열려 있었다. 노인이 문틈으로 고개를 내밀고 눈을 동그랗게 뜨더니 혀를 쏙 내밀었다. 제독이 웃음을 터뜨리자 문이 살며시 닫혔다.',
    wifeBack: [
      '무슨 말씀을 그렇게 하세요! 저는 이 사람을 가지려고 바다까지 따라온 게 아니에요. 같이 있고 싶어서 왔죠.',
      '소유물이라니요. 이 사람이 제 물건이었으면 진작 항구에 묶어 두었을 거예요.',
      '처음 보는 분이 남의 부부 사이를 어찌 그리 잘 아세요? 그 잔부터 내려놓고 말씀하시죠.',
      '모든 것을 바쳤다고요? 저는 아직 반도 안 바쳤어요. 함부로 셈하지 마세요.',
      '흥, 그 머리 모양을 보니 댁 부인께서 고생 꽤나 하셨겠네요.',
      '제가 이 사람을 가진 게 아니라, 이 사람이 바다를 가진 거예요. 저는 그 곁에 있을 뿐이고요.'
    ],
    admirerBack: [
      '결국에는 뭐요? 끝까지 말해 보시죠. 저는 제독이 변하길 바란 적 없어요.',
      '누가 결혼 이야기를 했다고 그러세요! …아직은요.',
      '중력 탓이 아니라고요? 그럼 제가 자꾸 제독 쪽으로 기우는 건 뭔데요.',
      '할아버지, 그 칵테일 몇 잔째예요? 남의 마음을 그렇게 함부로 재지 마세요.',
      '저는 아무것도 바라지 않아요. 같은 배에 타고 있으면 그걸로 됐어요.',
      '변하든 안 변하든, 제독 곁에 있을 사람은 제가 정해요.'
    ],
    later: [
      '또 왔군. 리나는 잘 있나? 악기도 생각도 매일 조금씩 켜 줘야 녹슬지 않는다네.',
      '상상력은 지식보다 중요하다네. 아는 것은 해도 안에 머물지만, 상상은 해도 바깥까지 가거든.',
      '바다 위에서는 시계가 조금 다르게 가지 않던가? …농담일세. 절반만.',
      '앉게, 앉아. 라임은 떨어졌지만 이야기는 아직 남았네.'
    ]
  };
  /** 여럿이 한마디씩 — 겹치지 않게 나눠 준다. 넷을 넘으면 나머지는 한 줄로 */
  async function protest(people, pool, emotion) {
    var lines = U.shuffle ? U.shuffle(pool.slice()) : pool.slice();
    for (var i = 0; i < people.length && i < 4; i++) await say(lines[i % lines.length], mood(people[i].speaker, emotion || 'surprised'));
    if (people.length > 4) await say('나머지 ' + (people.length - 4) + '명도 저마다 한마디씩 거들었다. 방 안이 한동안 시끄러웠다.');
  }

  // ---------------------------------------------------------------- 바이올린
  async function give() {
    var b = st();
    if (b.got) return true;
    if (R.addItem('einstein_violin') === false) { b.pend = 1; await say(L.full, E('warm')); return false; }
    b.pend = 0; b.got = 1;
    var n = G.Fame && G.Fame.add ? G.Fame.add('so', K().fame) : 0;
    G.State.log('문 너머의 방에서 아인슈타인을 만나 바이올린 「리나」를 받았다.' + (n ? ' (사교 명성 +' + n + ')' : ''));
    UI.toast('아인슈타인의 바이올린 — 매력 +' + G.ITEM.einstein_violin.statBonus.v, 'note', 5200);
    if (G.Game.refreshHud) G.Game.refreshHud();
    return true;
  }

  // ---------------------------------------------------------------- 처음 문을 열었을 때
  EI.meet = async function () {
    var b = st();
    if (b.met) return;
    await withShot('einstein_welcome', '문 너머의 물리학자', async function () {
      await say(L.enter);
      await say(L.greet, E('happy'));
    });
    var female = !!(R.heroFemale && R.heroFemale());
    if (female) {
      await say(L.girl, E('neutral'));
      await say(L.girlBack, mood(me(), 'surprised'));
      await say(L.alone, E('warm'));
    } else {
      var ws = wives(), ad = admirers();
      if (ws.length) {
        await say('노인의 눈길이 제독 곁에 선 ' + (ws.length > 1 ? '부인들' : '부인') + '에게 머물렀다. 입꼬리가 비스듬히 올라갔다.');
        await say(L.wife, E('neutral'));
        await protest(ws, L.wifeBack);
        await say(L.relativity, E('happy'));
      }
      if (ad.length) {
        await say('노인의 눈길이 ' + (ws.length ? '이번에는 ' : '') + names(ad) + '에게로 옮겨 갔다.');
        await say(L.admirer, E('neutral'));
        await protest(ad, L.admirerBack);
        await say(ws.length ? L.admirerAfter : L.relativity, E('happy'));
      }
    }
    await say(L.mistake, E('warm'));
    await withShot('einstein_lina', '바이올린 리나', async function () {
      await say(L.hand);
      await say(L.lina, E('happy'));
      b.met = 1;
      await give();
    });
  };

  // ---------------------------------------------------------------- 거리의 「건물」
  var B = { icon: 'gate', exitLabel: '문을 닫고 나온다' };
  B.title = function () { return EI.doorName(); };
  B.paint = 'einstein';
  B.preload = function () { return G.Hist && G.Hist.faceKeys ? [G.Hist.faceKeys('einstein')] : null; };
  B.enter = async function () {
    var b = st(), cur = C().current();
    if (b.met && !b.pend) {
      await say(U.pick(L.later), E('warm'));
      if (cur && cur.site === 'skydoor') return true;   // 다시 찾은 리스본 서재에서는 책장도 둘러본다.
      await say(L.out);
      return false;
    }
    if (b.pend) {
      await withShot('einstein_lina', '기다리고 있던 리나', async function () {
        await say(L.again, E('warm'));
        await give();
      });
    } else await EI.meet();
    await withShot('einstein_farewell', '문틈으로 건넨 인사', function () { return say(L.farewell); });
    return false;   // 메뉴 없이 거리로
  };
  B.menu = function (c) { return C().B.skydoor.menu(c); };
  EI.B = B;
  C().B.einstein = B;
})(window.G = window.G || {});
