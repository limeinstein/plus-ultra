/* 회오리바람이 실어 온 소녀 — 도로시 (G.Dorothy) 2026-12-11 사용자 요청. 물건·조정값은 js/data/dorothy.js (G.BALANCE.dorothy)
   ■ 때: 모뉴먼트 록스(monumentrocks)를 내가 찾은 뒤, 빨간 구두(시장에서 산 것이나 게르다의 것)를 지니고
         그 바위에서 radius도 안의 풀밭에서 야영하면 (무엇을 하든 — js/scenes/land.js 야영을 마친 뒤)
   ■ 줄거리 (L. 프랭크 바움 『오즈의 놀라운 마법사』 1900 — 공유 저작물. 1939년 영화의 소품·대사는 쓰지 않는다)
     · 밤새 회오리바람이 지나가고, 아침에 하얀 돌기둥 사이에 없던 판잣집 한 채가 서 있다. 크림색 원피스를 입은 맨발 소녀 도로시와 검은 개 토토.
     · 도로시는 먼 나라에서 은 구두로 돌아오다 하늘에서 구두가 벗겨졌다. 그래서 캔자스는 캔자스인데, 아직 농장도 기찻길도 없는 옛 풀바다에 내렸다
       (신기루 발견물처럼 아직 오지 않은 시대에서 온 손님).
     · 빨간 구두를 건네면: 꼭 맞는다. 도로시가 그 나라 친구들(허수아비·양철 나무꾼·겁쟁이 사자)처럼 제독의 바람을 빌어 준다
       — 지혜(지력) · 마음(매력) · 용기(무력) 가운데 하나가 한 번 오른다. 뒤꿈치를 세 번 부딪쳐 집으로 돌아가고,
       판잣집은 한낮에 신기루처럼 사라진다. 물건 「도로시의 분홍 햇빛 모자」 · 명성(탐험) +fame. 빨간 구두는 도로시가 신고 간다.
     · 건네지 않으면: 이튿날 집은 사라진다. coolDays일 뒤 그 근처에서 야영하면 회오리바람이 다시 분다.
     · 구두 없이 그 근처에서 야영하면 한 번만 귀띔(작은 맨발 자국).
   · 도로시는 아이라 부하로 들이지 않는다 (집으로 돌려보내는 이야기).
   · 저장: s.dorothy = { met, cool, done, wish, shoe }  ·  s.flags.dorothyRumor */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var DR = G.Dorothy = {};
  function K() { return (G.BALANCE && G.BALANCE.dorothy) || {}; }
  function S() { return G.Game && G.Game.state; }
  function st() { var s = S(); return s.dorothy || (s.dorothy = {}); }
  DR.state = st;
  function me() { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
  function first() { return G.Scenes && G.Scenes.mateSpeaker ? G.Scenes.mateSpeaker('first') : null; }
  function narrate(t) { return UI.say(t, {}); }
  var spec = null;
  function dorothy(emo) {
    if (!spec) {
      try {
        spec = G.Art.npcSpec('tale_dorothy', 'maid', 'ne', 'f');
        spec.cloth = '#e4cca3'; spec.hat = 'none';               // 크림색 원피스
        if (G.Art.withImg) spec = G.Art.withImg(spec, ['portraits/legendary/dorothy']) || spec;
      } catch (e) { spec = null; }
    }
    return { name: '도로시', portrait: spec, half: ['portraits/legendary/dorothy_half'], lang: 3, special: true, emotion: emo || null };
  }
  function pic(key, title) { return G.FamEv && G.FamEv.showPic ? G.FamEv.showPic({ img: 'legend-events/' + key, title: title }) : null; }

  /** 모뉴먼트 록스 (발견물 자료) */
  DR.rocks = function () { return (G.DISC && G.DISC[K().disc || 'monumentrocks']) || null; };
  /** 그 바위 근처 풀밭인가 */
  DR.near = function (lon, lat) {
    var d = DR.rocks(); if (!d) return false;
    return G.Geo.dist(lon, lat, d.lon, d.lat) <= (K().radius || 1.0);
  };
  /** 지니고 있는 빨간 구두 (물건 id 목록 — 산 것이 먼저) */
  DR.shoes = function () { return (G.DOROTHY_SHOES || ['redshoes_am', 'redshoes']).filter(function (id) { return G.ITEM[id] && R.hasItem(id); }); };
  /** 아직 만날 수 있는가 (바위를 찾았고, 집에 보내지 않았고, 쉬는 날이 지났다) */
  DR.ready = function () {
    var s = S(); if (!s) return false;
    if (!(G.Disc && G.Disc.foundByMe && G.Disc.foundByMe(K().disc || 'monumentrocks'))) return false;
    var o = s.dorothy || {}; if (o.done) return false;
    return !(o.cool > s.day);
  };

  /** 야영을 마친 뒤 (js/scenes/land.js — v: 한 일) */
  DR.onCamp = async function (v, lon, lat) {
    var s = S();
    if (!v || !s || !s.loc || s.loc.mode !== 'land' || !DR.near(lon, lat) || !DR.ready()) return false;
    var shoes = DR.shoes();
    if (!shoes.length) {
      if (!s.flags.dorothyRumor) {
        s.flags.dorothyRumor = 1;
        UI.toast('밤새 회오리바람이 풀바다를 휩쓸고 지나갔다. 아침, 하얀 바위 밑 분필 가루 위에 작은 맨발 자국과 강아지 발자국이 찍혀 있다. 몇 걸음 가다 바람 속으로 끊겼다. — 작은 발에 맞는 신이라도 있었더라면…', 'boot', 7000);
      }
      return false;
    }
    return DR.meet(shoes);
  };

  DR.meet = async function (shoes) {
    var s = S(), o = st(), K0 = K(), pc = null;
    var again = (o.met || 0) > 0;
    o.met = (o.met || 0) + 1;
    try {
      await narrate(again ? '또 그 바람이다. 밤이 깊자 서쪽 하늘이 잿빛으로 내려앉고, 풀바다 저편에서 기둥 같은 회오리바람이 빙글빙글 다가온다. 대원들이 천막 말뚝을 끌어안고 엎드린 사이, 바람은 하얀 바위들 사이를 울부짖으며 지나갔다.'
        : '밤이 깊자 서쪽 하늘이 잿빛으로 내려앉았다. 풀바다 저편에서 하늘까지 닿는 기둥 같은 바람이 빙글빙글 돌며 다가온다. 대원들이 천막 말뚝을 끌어안고 엎드린 사이, 회오리바람은 하얀 바위들 사이를 울부짖으며 지나갔다.');
      pc = pic('dorothy_house', '바람이 두고 간 집');
      await narrate('아침. 하얀 돌기둥들 사이, 어제까지 아무것도 없던 풀밭에 작은 판잣집 한 채가 비스듬히 내려앉아 있다. 방 하나짜리 집이다. 지붕 귀퉁이가 날아갔고, 문 앞 계단은 반쯤 땅에 묻혔다. 집 안에서 작은 개가 컹컹 짖는다.');
      await UI.say('제독, 저 집… 어젯밤엔 없었습니다. 이 풀바다에는 백 리 안에 나무 한 그루 없는데, 저 판자는 대체 어디서 온 걸까요?', first());
      await narrate('삐걱 문이 열리고, 크림색 원피스에 챙 넓은 모자를 쓴 여자아이가 검은 강아지를 품에 안고 나온다. 맨발이다. 하얀 분필 가루 위에 작은 발자국이 찍힌다.');
      await UI.say('안녕하세요! 여기 캔자스 맞지요? 엠 이모랑 헨리 이모부네 농장은 어느 쪽이에요? 저는 도로시예요. 이 애는 토토고요.', dorothy('happy'));
      await UI.say('캔자스? …이곳은 타오스에서 북동쪽으로 한참 떨어진 풀바다다. 들소를 쫓는 사냥꾼들 말고는 아무도 살지 않지. 이 땅을 그런 이름으로 부르는 사람은 아직 없구나.', me());
      await UI.say('그럴 리가요. 하늘이 이렇게 넓고, 풀이 이렇게 잿빛인걸요. 우리 집에서 마차로 며칠 가면 하얀 바위 성이 있다고 이모부가 그랬어요. 그런데… 이웃 농장도, 기찻길도, 전봇대도 하나도 없네요.', dorothy());
      await narrate('아이의 말에는 처음 듣는 낱말이 섞여 있다. 기찻길, 전봇대. 늙은 대원 하나가 슬그머니 성호를 긋는다. 저 아이는 신기루처럼, 아직 오지 않은 시대에서 바람에 실려 온 것일까.');
      await UI.say('저 사실 아주 먼 나라에 갔다 왔어요. 거기서 마녀가 신던 은 구두를 얻었는데, 뒤꿈치를 세 번 부딪치고 가고 싶은 곳을 말하면 어디든 데려다줬어요.\f그런데 집으로 날아오는 길에 구두가 벗겨져서 사막 어딘가에 떨어졌어요. 그래서 집 근처에 내리지 못하고… 엉뚱한 때, 엉뚱한 데 내렸나 봐요.', dorothy());
      await UI.say('구두만 있으면 한 번 더 해 볼 텐데. 맨발로는 아무 데도 못 가요. 토토, 우리 어떡하지?', dorothy('sad'));
      await narrate('토토가 끙 소리를 내며 도로시의 맨발을 핥는다.');
      if (pc) { await pc.stop(); pc = null; }
      var gerda = shoes.indexOf('redshoes') >= 0, bought = shoes.indexOf('redshoes_am') >= 0;
      await UI.say(gerda && !bought ? '제독, 짐 속에 게르다가 두고 간 빨간 구두가 있습니다. 「길을 잃은 아이를 만나면 그 아이 발에 맞을지도 몰라요」 하던… 꼭 저 아이 발 크기입니다.'
        : '제독, 짐 속에 빨간 구두가 있습니다. 어른 발에는 들어가지도 않던 그 작은 구두요. 꼭 저 아이 발 크기입니다.', first());
      var v = await UI.ask('맨발의 도로시가 집에 돌아갈 신을 찾고 있다. 어떻게 할까?', [
        { label: '빨간 구두를 건넨다', value: 'give', icon: 'heart' },
        { label: '건네지 않는다', value: 'keep' }
      ], Object.assign(me(), { cancel: false }));
      if (v !== 'give') return await keep(o);
      var id = shoes[0];
      if (gerda && bought) {
        id = await UI.choose('어느 구두를 건넬까?', shoes.map(function (x) { return { label: G.ITEM[x].name, value: x, thumb: G.Img && G.Img.itemSrc ? G.Img.itemSrc({ id: x }) : null }; }),
          { width: 460, cancel: false, text: '빨간 구두가 두 켤레 있다.' }) || shoes[0];
      }
      return await home(o, id);
    } finally { if (pc) await pc.stop(); }
  };

  // 건네지 않는다 — 이튿날 집은 사라진다. coolDays 뒤 다시
  async function keep(o) {
    var s = S();
    await UI.say('…그 구두는 내줄 수 없구나. 미안하다.', me());
    await UI.say('괜찮아요. 엠 이모가 저를 찾으러 올 거예요. 집이 여기 있으니까 이모도 금방 찾을 거예요. 그렇지, 토토?', dorothy('sad'));
    await narrate('이튿날 아침, 판잣집은 아지랑이처럼 사라지고 없었다. 풀밭에는 네모난 자국 하나와, 바위 쪽으로 이어지다 끊긴 작은 맨발 자국만 남았다.');
    await UI.say('회오리바람이 또 불면… 그 아이도 다시 오지 않을까요. 그때까지 맨발로 괜찮을지 모르겠습니다.', first());
    o.cool = s.day + (K().coolDays || 30); o.how = 'keep';
    G.State.log('모뉴먼트 록스 근처에서 회오리바람이 실어 온 소녀 도로시를 만났다. 그 아이는 집에 돌아갈 신을 찾고 있었다.');
    return false;
  }

  var WISH = {
    int: { label: '지혜 — 허수아비가 바라던 것', st: 'int', say: '허수아비는 머리에 지푸라기 대신 지혜를 넣고 싶어 했어요. 제독님 머리에도 바다 끝까지 가는 길이 다 들어가게 해 주세요!', why: '도로시가 허수아비처럼 지혜를 빌어 주었다' },
    cha: { label: '마음 — 양철 나무꾼이 바라던 것', st: 'cha', say: '양철 나무꾼은 따뜻하게 뛰는 마음을 갖고 싶어 했어요. 제독님 마음이 배에 탄 사람들 모두를 따뜻하게 하게 해 주세요!', why: '도로시가 양철 나무꾼처럼 따뜻한 마음을 빌어 주었다' },
    mar: { label: '용기 — 겁쟁이 사자가 바라던 것', st: 'mar', say: '사자는 무서워도 앞으로 나가는 용기를 갖고 싶어 했어요. 제독님이 어떤 폭풍 앞에서도 겁내지 않게 해 주세요!', why: '도로시가 사자처럼 용기를 빌어 주었다' }
  };
  DR.WISH = WISH;

  // 빨간 구두를 건넨다 — 바람을 빌어 주고, 뒤꿈치를 세 번 부딪쳐 집으로
  async function home(o, shoeId) {
    var s = S(), K0 = K(), pc = null, gerda = shoeId === 'redshoes';
    try {
      R.removeItem(shoeId);
      await narrate('제독이 빨간 구두를 내밀자 도로시가 눈을 동그랗게 뜬다. 바위에 걸터앉아 발을 넣어 보니— 꼭 맞는다.');
      if (gerda) await narrate('구두 안쪽에는 강물에 젖었다 마른 얼룩이 남아 있다. 동생을 찾아 북쪽 끝까지 걸었던 다른 소녀의 구두가, 이제 또 다른 길 잃은 아이를 집으로 데려가려 한다.');
      pc = pic('dorothy_shoes', '꼭 맞는 빨간 구두');
      await UI.say('꼭 맞아요! 은 구두만큼 반짝이진 않지만, 저는 빨간색이 더 좋아요. 고맙습니다, 제독님!', dorothy('happy'));
      await UI.say('그 먼 나라에서 친구를 셋 사귀었어요. 허수아비는 지혜를, 양철 나무꾼은 마음을, 겁쟁이 사자는 용기를 갖고 싶어 했지요. 다들 사실은 처음부터 갖고 있었지만요.\f제독님은 뭘 갖고 싶으세요? 저는 마법사는 아니지만, 꼭 빌어 드릴게요.', dorothy());
      if (pc) { await pc.stop(); pc = null; }
      var w = await UI.ask('도로시가 바람을 빌어 주겠다고 한다. 무엇을 빌까?', ['int', 'cha', 'mar'].map(function (k) {
        return { label: WISH[k].label, value: k, icon: k === 'int' ? 'book' : k === 'cha' ? 'heart' : 'sword' };
      }), Object.assign(me(), { cancel: false }));
      var W = WISH[w] || WISH.int;
      await UI.say(W.say, dorothy('happy'));
      if (G.Growth && G.Growth.once) G.Growth.once('dorothy_wish', W.st, 1, W.why);
      o.wish = W.st;
      await UI.say('아무리 멋진 나라라도, 집만 한 곳은 없어요. 회색 풀밭이라도 엠 이모가 있는 곳이 제일 좋아요. 안녕히 계세요, 제독님!', dorothy());
      pc = pic('dorothy_home', '집으로');
      await narrate('도로시가 토토를 꼭 끌어안고 두 발을 모은다. 「엠 이모에게 데려다줘!」 빨간 구두 뒤꿈치가 탁, 탁, 탁— 세 번 부딪친다.');
      await narrate('바람 한 줄기가 풀을 눕히며 지나갔다. 눈을 떴을 때 아이와 개는 보이지 않았다. 하얀 바위 꼭대기에 분홍 모자 하나가 걸려 펄럭일 뿐이다.');
      await narrate('한낮의 열기 속에서 판잣집이 아지랑이처럼 일렁이더니, 해가 기울 무렵 신기루처럼 사라졌다. 풀밭에는 네모난 자국 하나만 남았다.');
      await UI.say('…집만 한 곳은 없다, 라. 우리도 언젠가는 돌아갈 항구가 있지요. 저 아이, 이번엔 제대로 이모 집 마당에 내렸을 겁니다.', first());
      if (pc) { await pc.stop(); pc = null; }
      var got = R.addItem('dorothy_bonnet');
      if (G.Fame) G.Fame.add('ex', K0.fame || 12);
      o.done = s.day; o.how = 'home'; o.shoe = shoeId;
      G.State.log('모뉴먼트 록스 근처에서 회오리바람이 실어 온 소녀 도로시에게 ' + G.ITEM[shoeId].name + '를 건넸다. 도로시는 뒤꿈치를 세 번 부딪쳐 강아지 토토와 함께 집으로 돌아갔다.');
      UI.toast(got ? '「도로시의 분홍 햇빛 모자」를 얻었다 · 명성(탐험) +' + (K0.fame || 12) : '소지품이 가득해 분홍 모자는 바위 꼭대기에 남겨 두었다 · 명성(탐험) +' + (K0.fame || 12), 'heart', 5200);
      if (G.Game.refreshHud) G.Game.refreshHud();
      return true;
    } finally { if (pc) await pc.stop(); }
  }
})(window.G = window.G || {});
