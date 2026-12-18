/* 산타클로스 마을과 성탄 전야의 썰매 여행 (G.Santa) — 2026-12-05 사용자 요청
   (발견물·사람·소지품·썰매 길·조정값: js/data/santa.js · 그림: js/art/santa_sleigh.js)
   ■ 일어나는 때: 세계일주 항로(circum)를 직접 찾은 제독이 뭍 탐험에서 탈것(도보가 아님)을 타고 12월 20일~24일에 라플란드 산타 마을 둘레(r도)를 지나가면.
   ■ ① 마을이 모습을 드러낸다 — 발견물 「산타클로스 마을」(처음 한 번). 산타: 「올해는 우는 아이가 너무 많아 줄 데가 별로 없네. 한 바퀴 휙 돌고 오세.」
     ② 썰매에 오르면 밤의 세계 해도 위를 서쪽으로 한 바퀴 (리스본 → 남쪽 신대륙 → 안데스 → 호수 위의 도시 → 큰 바다의 섬 → 교토 → 한양 → 베이징 → 아유타야 → 델리 → 이스파한 → 카이로 → 로마 → 라플란드).
        큰 바다에서 고삐를 잡을지(항해 솜씨 reins.nav 이상이면 매끄럽게 — 탐험 명성), 한양의 우는 아이를 어떻게 할지(몰래 선물 · 달래기 · 지나치기 — 사교 명성) 고른다.
     ③ 성탄 아침: 하루가 지나 있다. 산타의 은방울(santa_bell) · 탐험·사교 명성 · 탐험대 피로 0 (요정들이 돌봐 줌) ·
        업적 「80일간의 세계일주」(항해 기록 circDays = 1 — 하루 만의 세계일주).
   ■ 거절하면 24일까지 둘레를 벗어났다가 다시 들어올 때 또 묻는다. 여행은 한 판에 한 번 — 다음 해부터는 마을 불빛이 인사만 한다.
   ■ 조건이 모자라면 해마다 한 번 알려 준다: 철이 아니면 문의 팻말 · 세계일주 전이면 요정 · 걸어서 왔으면 요정.
   ■ 저장: s.santa = { met, trip, gifts, tears, reins: 'nav'|'loop'|'santa', hanyang: 'secret'|'comfort'|'pass', declined: 해, hint: {kind: 해} } */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R;
  var SA = G.Santa = {};
  function K() { return G.BALANCE.santa; }
  function S() { return G.Game && G.Game.state; }
  function st() { var s = S(); if (!s) return null; var b = s.santa || (s.santa = {}); b.hint = b.hint || {}; return b; }
  SA.state = st;
  function today() { return U.dateNum(S().date); }
  function year() { return S().date.y; }
  function H(id) { return G.Hist ? G.Hist.speaker(id) : { name: id, lang: 3 }; }
  function me() { var p = S().player; return { name: p.name, portrait: p.portrait, rigId: 'player' }; }
  function mate() { return G.Scenes && G.Scenes.mateSpeaker ? G.Scenes.mateSpeaker('first') : {}; }
  function who(k) { return k === 'santa' ? H('sc_santa') : k === 'elf' ? H('sc_elf') : k === 'P' ? me() : k === 'mate' ? mate() : {}; }
  async function play(lines) { for (var i = 0; i < lines.length; i++) { var l = lines[i]; if (!l || !l[1]) continue; await UI.say(l[1], who(l[0])); } }
  function fame(k, n) { return G.Fame ? G.Fame.add(k, n) : 0; }
  function refresh() { if (G.Game && G.Game.refreshHud) G.Game.refreshHud(); }

  // ================================================================ 조건
  SA.inWindow = function () { var d = S().date, k = K(); return d.m === k.month && d.d >= k.from && d.d <= k.to; };
  SA.near = function (lon, lat) { var v = K().village; return G.Geo.dist(lon, lat, v[0], v[1]) <= K().r; };
  function mount() { var l = S().loc, m = l && l.mount; return m && m.id && m.id !== 'walk' && (m.n || 0) > 0 ? m : null; }
  function circDone() { return !!(G.Disc && G.Disc.foundByMe('circum')); }
  /** 왜 아직 안 되는가 — null이면 일어난다. far 둘레 밖 · done 이미 다녀옴 · date 철이 아님 · circ 세계일주 전 · walk 걸어서 옴 · sea 뭍 탐험이 아님 */
  SA.why = function (lon, lat) {
    var s = S(), b = st();
    if (!s || !s.loc || s.loc.mode !== 'land') return 'sea';
    if (!SA.near(lon, lat)) return 'far';
    if (b.trip) return 'done';
    if (!SA.inWindow()) return 'date';
    if (!circDone()) return 'circ';
    if (!mount()) return 'walk';
    return null;
  };
  SA.open = function (lon, lat) { return SA.why(lon, lat) === null; };

  // ================================================================ 뭍에서 하루마다 (js/scenes/land.js runDay)
  var wasNear = false;
  SA.onLand = async function (lon, lat, ctx) {
    var b = st(); if (!b || SA._busy) return false;
    var isNear = SA.near(lon, lat), entering = isNear && !wasNear;
    wasNear = isNear;
    if (!isNear) return false;
    var why = SA.why(lon, lat);
    if (why && why !== 'far' && why !== 'sea') { await hint(why); return false; }
    if (why) return false;
    if (b.declined === year() && !entering) return false;   // 거절한 해에는 둘레를 벗어났다가 다시 들어올 때만
    SA._busy = true;
    try { if (ctx && ctx.stop) ctx.stop(); await SA.run(ctx); } catch (e) { console.error(e); }
    SA._busy = false;
    return true;
  };

  async function hint(kind) {
    var b = st(); if (b.hint[kind] === year()) return;
    b.hint[kind] = year();
    if (kind === 'done') { UI.toast('자작나무 숲 너머 산타 마을의 불빛 — 요정이 손을 흔든다.', 'star', 4200); return; }
    if (kind === 'date') {
      await play([
        [null, '자작나무 숲 언덕에 통나무집 몇 채가 눈에 파묻혀 있다. 창은 모두 덧문을 닫았고 굴뚝에는 연기 한 줄 없다. 문에 삐뚤빼뚤한 글씨의 팻말이 걸려 있다.'],
        [null, '「선물 만드는 중 — 12월 20일부터 24일까지만 문을 엶. 세상을 한 바퀴 돌아 본 손님 환영. 걸어서 오는 손님은 썰매를 못 따라옵니다. — 요정 일동」']
      ]);
      return;
    }
    await withVillage('라플란드 · 불 켜진 통나무 마을', function () {
      return play(kind === 'circ' ? [
        [null, '어제까지 아무것도 없던 눈밭에 통나무집 불빛이 하나둘 켜져 있다. 마구간 앞에서 귀가 뾰족한 젊은 요정이 순록에게 건초를 던져 주다가 고개를 든다.'],
        ['elf', '어? 손님, 세상을 아직 한 바퀴도 안 도셨죠? 바다 냄새가 반쪽밖에 안 나요. 할아버지 썰매는 지구를 한 바퀴 돌아 본 선장님만 태워요. 세계일주를 마치고 성탄 때 다시 오세요!']
      ] : [
        [null, '어제까지 아무것도 없던 눈밭에 통나무집 불빛이 하나둘 켜져 있다. 마구간 앞에서 귀가 뾰족한 젊은 요정이 순록에게 건초를 던져 주다가 고개를 든다.'],
        ['elf', '걸어서 오셨어요? 아이고 발 시려. 그런데 어쩌죠 — 썰매 길은 탈것에 올라탄 손님만 따라올 수 있어요. 말이든 순록이든 하나 타고 다시 오세요. 24일 밤까지는 불 켜 둘게요!']
      ]);
    });
  }

  // ================================================================ 장면 액자
  async function withVillage(title, fn, sceneKey) {
    var pc = null, art = null, villageKey = 'legend-events/santa_village';
    var I = G.Img, key = sceneKey && I && I.has(sceneKey) ? sceneKey : villageKey;
    try {
      if (G.FamEv && G.FamEv.showPic) {
        if (I && I.has(key)) { await I.load(key); pc = G.FamEv.showPic({ img: key, title: title }); }
        else if (G.SantaArt) { art = G.SantaArt.village(); pc = G.FamEv.showPic({ canvas: art.canvas, title: title, noStand: true }); }
      }
    } catch (e) { console.error(e); }
    try { return await fn(); }
    finally { if (pc) await pc.stop(); if (art) art.stop(); }
  }
  async function withTour(title, fn) {
    var tour = null, pc = null;
    try { if (G.SantaArt) tour = G.SantaArt.tour(G.SANTA_STOPS); } catch (e) { console.error(e); tour = null; }
    if (!tour) tour = { fly: function () { return Promise.resolve(); }, mark: function () {}, label: function () {}, count: function () { return null; }, stop: function () {} };
    if (tour.canvas && G.FamEv && G.FamEv.showPic) pc = G.FamEv.showPic({ canvas: tour.canvas, title: title, noStand: true });
    SA._tour = tour;   // 시험에서 들여다본다
    try { return await fn(tour); }
    finally { if (pc) await pc.stop(); tour.stop(); }
  }

  // ================================================================ 사건
  SA.run = async function (ctx) {
    var b = st(), s = S(), d = G.DISC && G.DISC.santa_village, firstMeet = !b.met;
    var mt = mount(), mName = mt && G.Mounts && G.Mounts.get ? G.Mounts.get(mt.id).name : '탈것';
    b.met = b.met || today();
    // ① 마을이 모습을 드러낸다
    await withVillage('라플란드 · 산타클로스 마을', function () {
      return play(firstMeet ? [
        [null, '자작나무 숲 사이로 길이 끝나는 곳, 북극권 선이 지나는 언덕. 어제까지 아무것도 없던 눈밭에 통나무집 불빛이 하나둘 켜진다. 하늘에는 초록빛 커튼이 출렁이고, 어디선가 방울 소리가 짤랑짤랑 다가온다.'],
        [null, '타고 온 ' + mName + U.jx(mName, '이/가') + ' 귀를 쫑긋 세우고 콧김을 뿜는다. 마구간 쪽에서 귀가 뾰족한 젊은 요정이 건초 한 아름을 안고 뛰어나온다.'],
        ['elf', '어머, 손님이다! ' + mName + '까지 타고 오셨네? 세상을 한 바퀴 돌아 본 냄새가 나요 — 바닷바람이랑 계피랑 화약 냄새. 할아버지! 할아버지! 세계일주 선장님이 오셨어요!'],
        ['mate', '제독… 저 귀 뾰족한 요정, 방금 순록한테 건초를 던져 주면서 땅에서 한 뼘쯤 떠 있지 않았습니까? 저만 본 겁니까?']
      ] : [
        [null, '산타 마을의 마구간에는 아직 불이 켜져 있다. 여덟 마리 순록이 발굽으로 눈을 긁으며 기다리고 있다.'],
        ['elf', '돌아오셨네요! 할아버지가 그럴 줄 알았대요. 자루는 아직 홀쭉해요!']
      ]);
    });
    if (d && G.Disc && !G.Disc.foundByMe(d.id)) { try { await G.Disc.find(d, 'special'); } catch (e) { console.error(e); } }

    // ② 산타의 부탁
    var go = await withVillage('산타클로스', async function () {
      if (firstMeet) await play([
        [null, '가장 큰 통나무집 문이 열리고, 흰 수염이 배까지 내려오는 붉은 옷의 노인이 두루마리를 질질 끌며 나온다. 두루마리는 눈밭 위로 한참이나 풀려 있다.'],
        ['santa', '호, 호… 호오. 어서 오게, 선장. 산타클로스일세. 마침 잘 왔네. 이것 좀 보게나 — 올해 착한 아이 명단이야.'],
        ['santa', '(두루마리를 탁 펼치며) 보이나? 이름 옆에 물방울 표시가 줄줄이 붙었지. 우는 아이들이야. 동생하고 싸워서 울고, 졸려서 울고, 생선 가시가 걸려서 울고… 우는 아이에게는 선물을 안 준다는 게 내 오랜 규칙인데, 올해는 줄 아이가 별로 없구먼.'],
        ['santa', '자루가 이렇게 홀쭉하니 여덟 마리 순록이 몸이 근질근질하다네. 어떤가, 선장 — 세상을 한 바퀴 돌아 본 사람이라니 길눈은 밝겠지. 나랑 썰매 타고 한 바퀴 휙 돌고 오세. 해가 뜨기 전에 돌아올 걸세.']
      ]);
      else await play([['santa', '호호, 마음이 바뀌었나? 한 바퀴 휙 돌고 오세. 해가 뜨기 전에 돌아올 걸세.']]);
      var ok = await UI.confirm('산타의 썰매에 올라 세상을 한 바퀴 돌겠습니까? (하루가 지나고, 그동안 탐험대는 요정들이 돌봐 준다)', '썰매에 오른다', '다음에');
      if (!ok) {
        b.declined = year();
        await play([['santa', '호호, 겁날 것 없는데. 24일 밤까지는 마구간 불을 켜 두겠네. 마음이 바뀌면 다시 들르게.']]);
        return false;
      }
      await play([
        ['elf', '탐험대 여러분은 걱정 마세요! 따뜻한 수프랑 생강 과자, 순록 털 담요까지 다 있어요. 썰매 위에서 손 흔드는 것도 잊지 마시고요!'],
        [null, '대셔! 댄서! 프랜서! 빅슨! 코밋! 큐피드! 도너! 블리츤! — 산타가 이름을 부를 때마다 순록 한 쌍씩 고삐가 팽팽해진다. 썰매가 눈밭을 세 번 미끄러지더니, 네 번째에 땅이 사라진다.']
      ]);
      return true;
    });
    if (!go) { if (G.Pace) G.Pace.mark(); refresh(); return false; }   // 큰 사건 — 그날 뒤의 우연한 만남(도적 떼 …)을 늦춘다

    // ③ 썰매 길
    var trip = await withTour('성탄 전야 — 산타의 썰매 길', tourScript);

    // ④ 성탄 아침
    await withVillage('성탄 아침 · 산타 마을', async function () {
      var kids = kidNames();
      await play([
        ['santa', '호호호! 봤나, 선장? 해가 한 번 뜨는 사이에 세상을 한 바퀴 돌았네. 자네 배로는 몇 달 걸리는 길을 말일세. 선물 ' + trip.gift + '개를 두고 왔고, 울보 명단에 남은 아이는 ' + trip.tear + '명… 내년엔 좀 줄겠지.'],
        ['santa', '자, 이건 자네 몫일세. 명단을 다시 보니 「착한 선장」 칸에 자네 이름이 있더군. 썰매 고삐에 달고 온 은방울이야. 흔들면 내가 대답할지도 모르지.'],
        kids.length ? ['santa', '참, 자네 집 아이들 — ' + kids.join(', ') + ' — 머리맡에도 벌써 들렀다네. 걱정 말게, 그 애들은 하나도 안 울었어.'] : null,
        ['elf', '탐험대 분들은 밤새 생강 과자 먹고 푹 잤어요! 순록 털 담요는 두고 가셔야 해요.'],
        ['mate', '제독! 하룻밤 사이에… 정말 세상을 한 바퀴 도신 겁니까? 항해 일지에 뭐라고 적어야 할지 모르겠습니다.'],
        ['santa', '메리 크리스마스, 선장. 내년에도 울지 말고.']
      ]);
    }, 'legend-events/santa_dawn');
    await reward(trip, ctx);
    return true;
  };

  /** 썰매 길의 대사와 고르기 — 끝나면 { gift, tear } */
  async function tourScript(T) {
    var b = st(), k = K(), ms = k.flyMs;
    async function fly(i, m) { await T.fly(i, m || ms); }
    await fly(1);
    T.mark(1, 'tear');
    await play([['santa', '첫 집은 리스본일세. (명단을 훑으며) 이 골목… 울보, 울보, 또 울보. 저 집 아이는 저녁 수프가 싱거웠다고 울었군. 패스!']]);
    await fly(2); T.mark(2, 'gift');
    await play([[null, '대양을 건너 남쪽 신대륙의 바닷가. 해먹에서 잠든 아이들 머리맡에 산타가 작은 대나무 피리를 하나씩 놓고 간다.']]);
    await fly(3); T.mark(3, 'gift');
    await play([[null, '안데스 산골의 돌집. 굴뚝이 없다.'], ['santa', '굴뚝이 없는 집은 창문으로! 이 아이는 오늘 라마를 잃어버렸다가 찾았는데도 안 울었다네. 대견하지. 털실 장갑 한 켤레.']]);
    await fly(4); T.mark(4, 'gift');
    await play([[null, '호수 위에 떠 있는 도시. 운하마다 횃불이 비친다. 이곳 아이들은 축제 준비에 바빠 울 새가 없었던 모양이다 — 산타가 콧노래를 부른다.']]);
    // 큰 바다 — 고삐
    await fly(5, ms * 1.3);
    await play([['santa', '자, 여기서부터는 망망대해야. 섬 하나 보고 날아가야 하는 길이지. 선장, 바다는 자네가 더 잘 알 테니 — 고삐 한번 잡아 보겠나?']]);
    var v = await UI.ask('산타가 고삐를 건넨다', [
      { label: '고삐를 잡는다 — 별을 보고 서쪽으로', value: 'take', icon: 'compass' },
      { label: '썰매는 썰매 주인이 — 산타에게 맡긴다', value: 'santa' }], me());
    var nav = R.skillBest ? (R.skillBest('nav').lv || 0) : R.skill('nav');
    if (v === 'take' && nav >= k.reins.nav) {
      b.reins = 'nav';
      await play([[null, '선장이 북극성을 어깨 너머에 두고 고삐를 당기자 여덟 마리 순록이 한 줄로 가지런히 선다. 바람을 비스듬히 받으며 지그재그로, 파도를 타듯 구름을 탄다.'],
        ['santa', '호오! 순록들이 바다 냄새를 맡더니 신이 났구먼. 이런 고삐질은 처음 보네! 내년엔 자네를 썰매 항해사로 모셔야겠어.']]);
      var gx = fame('ex', k.reins.ex);
      UI.toast('하늘의 뱃길 — 탐험 명성 +' + gx, 'compass', 4200);
    } else if (v === 'take') {
      b.reins = 'loop';
      await play([[null, '고삐를 잡자마자 썰매가 빙글 — 한 바퀴 공중제비를 돈다. 자루에서 사탕 몇 알이 쏟아져 별똥별처럼 바다로 떨어진다.'],
        ['santa', '호, 호, 호! 괜찮네, 괜찮아. 큐피드가 원래 장난이 심하지. 저 사탕은 고래들 선물로 치세.']]);
    } else {
      b.reins = 'santa';
      await play([['santa', '그럼 꽉 잡게. 이 늙은이는 이 길을 천 번은 넘게 날았다네.']]);
    }
    T.mark(5, 'gift');
    await play([[null, '큰 바다 한가운데의 섬. 야자나무 아래 잠든 아이 머리맡에 조개 목걸이 하나.']]);
    await fly(6, ms * 1.3); T.mark(6, 'gift');
    await play([[null, '날짜가 바뀌는 바다를 훌쩍 넘어 교토. 기와지붕에 서리가 내렸다.'], ['santa', '울보, 울보, 착한 아이, 울보… 착한 아이에게는 대나무 잠자리 하나.']]);
    // 한양 — 우는 아이
    await fly(7);
    await play([[null, '한양. 초가지붕 사이로 한 집만 등잔이 켜져 있다. 문틈으로 훌쩍이는 소리가 새어 나온다.'],
      ['santa', '(명단을 보며 한숨) 순이. 아버지가 고깃배를 타고 나갔는데 아직 안 돌아와서 저녁 내내 울었다는구먼. 규칙은 규칙인데…']]);
    var w = await UI.ask('한양의 우는 아이', [
      { label: '몰래 머리맡에 선물을 두고 간다', value: 'secret', icon: 'star' },
      { label: '썰매에서 내려 아이를 달래 준다', value: 'comfort' },
      { label: '규칙은 규칙 — 그냥 지나간다', value: 'pass' }], me());
    b.hanyang = w;
    if (w === 'secret') {
      T.mark(7, 'gift');
      await play([[null, '선장이 문을 살짝 밀고 들어가 솜을 넣은 꽃신 한 켤레를 머리맡에 둔다. 돌아서는데 등 뒤에서 훌쩍임이 멎는다.'],
        ['santa', '호호… 내 명단에 줄 하나가 그어졌구먼. 우는 아이였는데 — 선물 받고 그친 아이로.']]);
    } else if (w === 'comfort') {
      T.mark(7, 'gift');
      await play([[null, '선장이 문간에 쪼그려 앉아 바다 이야기를 들려준다. 겨울 바다는 바람이 거꾸로 불어 배가 늦게 오는 것이고, 늦게 오는 배가 제일 단단한 배라고. 아이가 눈물을 닦고 고개를 끄덕인다.'],
        ['santa', '울음이 그쳤으니 이제 우는 아이가 아니지! 명단을 고쳐야겠네. 꽃신 한 켤레.']]);
    } else {
      T.mark(7, 'tear');
      await play([['santa', '…그래, 규칙은 규칙이지. (두루마리에 물방울을 하나 더 그린다) 그래도 내년엔 꼭 울지 말거라, 순아.']]);
    }
    if (w !== 'pass') { var gs = fame('so', k.comfort.so); UI.toast('순이의 꽃신 — 사교 명성 +' + gs, 'star', 4200); }
    await fly(8); T.mark(8, 'gift');
    await play([[null, '베이징. 붉은 담장 지붕 위의 용들이 썰매를 흘끗 본다. 골목 아이들 머리맡에 연 하나씩.']]);
    await fly(9); T.mark(9, 'gift');
    await play([[null, '아유타야. 강 위에 연등이 떠 있다. 코끼리 우리 옆 아이는 잠꼬대로 울었다 — 산타가 고개를 갸웃하더니 봐준다. 작은 나무 코끼리 하나.']]);
    await fly(10); T.mark(10, 'tear');
    await play([[null, '델리의 둥근 지붕들. 이 집 아이는 누나 과자를 몰래 먹고 혼날까 봐 울었다.'], ['santa', '울보에 과자 도둑이로구먼. 패스! …아니, 잠깐. 누나 몫으로 과자 한 봉지만 두고 가세.']]);
    await fly(11); T.mark(11, 'pass');
    await play([[null, '이스파한. 천문대 지붕 위에서 늙은 천문학자가 아스트롤라베로 별을 재다가, 썰매를 보고 깃펜을 떨어뜨린다.'],
      ['santa', '(손을 흔들며) 메리 크리스마스, 박사! …내일 아침 저 양반 일지에 「꼬리가 여덟 개 달린 혜성, 서쪽으로」라고 적히겠구먼. 호호호.']]);
    await fly(12); T.mark(12, 'gift');
    await play([[null, '카이로. 피라미드 꼭대기를 스치듯 지나간다. 썰매 그림자가 스핑크스의 코끝을 간질인다.']]);
    await fly(13); T.mark(13, 'gift');
    await play([['santa', '로마! 여긴 굴뚝이 좁기로 유명하지. (배를 쓰다듬으며) 올해는 선장이 내려가 주겠나?'],
      [null, '선장이 굴뚝을 타고 내려가 양말마다 오렌지와 호두를 채워 넣는다. 재투성이가 되어 올라오자 산타가 배를 잡고 웃는다.']]);
    await fly(14, ms * 1.4);
    await play([[null, '동쪽 하늘이 희붐해진다. 썰매는 지구를 한 바퀴 돌아 처음 떠난 언덕으로 내려앉는다. 순록들이 콧김을 뿜으며 방울을 흔든다.']]);
    var c = T.count() || { gift: 10, tear: 3 };
    b.gifts = c.gift; b.tears = c.tear;
    return c;
  }

  function kidNames() {
    var p = S().player, F = G.Family;
    return (p.kids || []).filter(function (k) {
      if (!k || !k.name || k.unnamed || k.married) return false;
      var age = F && F.kidAge && k.born ? F.kidAge(k) : 0;
      return age < 16;
    }).slice(0, 4).map(function (k) { return k.name; });
  }

  /** 성탄 아침: 하루가 지났다 · 은방울 · 명성 · 피로 · 「80일간의 세계일주」 */
  async function reward(trip, ctx) {
    var b = st(), s = S(), k = K(), l = s.loc;
    b.trip = today();
    // 하루가 지난다 — 탐험대는 요정들이 먹이고 재웠다 (식량·물을 쓰지 않는다)
    var msgs = G.Game.newDay ? G.Game.newDay() : [];
    if (l && l.mode === 'land') l.days = (l.days || 0) + 1;
    (msgs || []).forEach(function (m) { UI.toast(m.text, m.icon, null, m.history ? { record: 'history', historyType: m.historyType, img: m.img, date: m.recordDate } : null); });
    if (s.fleet) s.fleet.fatigue = 0;
    // 은방울
    var got = R.addItem ? R.addItem(k.item) : false;
    UI.toast(got ? '「순록 썰매의 은방울」을 받았다' : '소지품 칸이 모자라 은방울은 요정이 산타 마을에 맡아 두었다', 'star', 4800);
    if (!got) b.bellLeft = 1;
    var ex = fame('ex', k.fame.ex), so = fame('so', k.fame.so);
    UI.toast('하룻밤의 세계일주 — 탐험 명성 +' + ex + ' · 사교 명성 +' + so, 'globe', 5200);
    G.State.log('성탄 전야, 라플란드의 산타 마을에서 산타클로스의 썰매를 타고 하룻밤 사이에 세상을 한 바퀴 돌았다. 선물 ' + trip.gift + '개를 두고 왔다. (탐험 명성 +' + ex + ' · 사교 명성 +' + so + ')');
    // 하루 만의 세계일주 — 「80일간의 세계일주」
    var p = s.player, v = p.voyageAchievements || (p.voyageAchievements = { familyDays: 0, familyBest: 0 });
    v.circDays = v.circDays == null ? 1 : Math.min(v.circDays, 1); v.santa = 1;
    if (G.Achieve) {
      try {
        var done = G.Achieve.done && G.Achieve.done('around_world_80');
        if (!done && G.Achieve.onVoyageAwards) G.Achieve.onVoyageAwards();
        // 업적 장면은 「모항으로 돌아온 배」가 아니라 썰매로 — 이번 한 번만 대사를 바꿔 끼운다
        var E = G.ACHV_EVENTS, orig = E && E.around_world_80;
        if (orig) E.around_world_80 = Object.assign({}, orig, {
          n: ['라플란드 언덕에 성탄 아침 해가 뜬다. 썰매 방울 소리가 아직 귀에 남아 있다. 지구를 한 바퀴 돌아 떠난 자리로 돌아오기까지 — 팔십 일이 아니라 하룻밤.',
            '항해사는 달력을 몇 번이고 다시 센다. 하루. 아무리 세어도 하루다. 해도 위에 금빛 선 하나가 둥글게 닫혀 있다. 「80일간의 세계일주」가 항해일지에 남았다.'],
          m: '팔십 일은커녕 하루입니다, 제독! …이걸 후원자께 뭐라고 보고합니까? 순록이 끌었다고요?',
          p: '사실대로 적게. 믿든 말든 — 우리는 산타의 썰매를 탔다.',
          pic: 'legend-events/santa_dawn', picTitle: '80일간의 세계일주 — 하룻밤의 썰매 길' });
        try { if (G.Achieve.playPending) await G.Achieve.playPending(); }
        finally { if (orig) E.around_world_80 = orig; }
      } catch (e) { console.error(e); }
    }
    if (G.Pace) G.Pace.mark();
    if (ctx && ctx.refresh) ctx.refresh();
    refresh();
  }
})(window.G = window.G || {});
