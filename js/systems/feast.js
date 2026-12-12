/* 잔치 (G.Feast) — 동아시아 자택의 손님 대접. 자료·대사·조정값: js/data/feast.js — 2026-12-13 사용자 요청
   ■ 무도회(js/systems/ball.js)의 한 갈래다. 자택이 조선(그 고장 대사가 있는 곳 — G.FEAST_HOST)이면 G.Ball이 이 갈래로 연다:
     「무도회를 연다」 → 「잔치를 연다」, 데뷔탕트 → 계례, 마녀 → 도깨비, 집사 → 청지기, 청혼 → 매파의 혼담.
     유럽 작위로 받은 저택(js/systems/titlehome.js)이나 유럽·이슬람 고장의 자택은 예전 그대로 무도회.
   ■ 손님: 그 고장(host) 손님 + 열린 고장의 손님 한 사람까지(far · farChance).
     고장이 열리는 길(FE.open): 그 고장 나라를 고를 수 있다(G.NATIONS[*].feast) · 그 고장 궁정(G.FEAST_CULTURES[*].realms)의 작위를 받았다 ·
     시험용 FE.forceOpen.
   ■ 보수적인 예법: 남성 제독에게 아내가 있으면 양반 댁에서 딸을 보내지 않는다(혼담이 오지 않는다 — 둘째 부인 없음).
     규수와 도령은 마주 서지 않는다 — 다가감은 몸종·하인이 나르는 쪽지와 시.
   ■ 저장: state.ball (무도회와 함께) — feastLast(지난 잔치 날) · feastHinted · goblin {tries, fails, met}. 옛 저장에는 없다(쓸 때 만든다). */
(function (G) {
  'use strict';
  var U = G.U, FE = {};
  G.Feast = FE;
  function S() { return G.Game && G.Game.state; }

  // 대사가 갖춰진 집주인 고장 (다른 고장 나라가 열리면 그 고장 대사를 더하고 여기에 넣는다)
  G.FEAST_HOST = { KR: true };
  // 고를 수 있는 나라 가운데 잔치 고장 — 조선
  if (G.NATIONS && G.NATIONS.KR && !G.NATIONS.KR.feast) G.NATIONS.KR.feast = 'KR';

  // 규수는 아내가 될 수 있도록 G.MAID에 (그림은 portraits/maids/<id> → 그 고장 여인 그림), 도령은 남편이 되면 부하로 배에 오르니 G.MATE에
  G.FEAST_GUESTS.forEach(function (l) {
    if (l.g === 'm') {
      if (G.MATES && G.MATE && !G.MATE[l.id]) {
        var o = { id: l.id, name: l.short, g: 'm', style: l.style, role: 'noble', age: 'young', st: l.st, sk: l.sk, lg: l.lg, fame: 0, wage: 0, y: [0, 9999], reg: [],
          eventOnly: true, noWander: true, gent: true, feast: true, desc: l.house + '의 ' + l.title + '. ' + l.look + ' ' + l.bio };
        G.MATES.push(o); G.MATE[l.id] = o;
      }
    } else if (G.MAID && !G.MAID[l.id]) G.MAID[l.id] = { id: l.id, city: l.city, name: l.name, like: 'brave', feast: true };
  });

  /** 도시의 잔치 고장: 'KR' · 'JP' · 'CN' · 'VN' · 'IN' (그 밖은 null) */
  FE.cultureOf = function (c) {
    if (!c) return null;
    if (c.style === 'kr') return 'KR';
    if (c.style === 'jp') return 'JP';
    if (c.style === 'cn') return c.nation === '대월' ? 'VN' : 'CN';
    if (c.style === 'in') return 'IN';
    return null;
  };
  /** 이 도시의 집에서는 잔치를 연다 (대사가 갖춰진 고장만) */
  FE.hostAt = function (c) { var k = FE.cultureOf(c); return k && G.FEAST_HOST[k] ? k : null; };
  FE.forceOpen = null;   // 시험용: {JP: true}
  /** 이 고장의 손님이 잔치에 올 수 있나 */
  FE.open = function (cul, host) {
    if (!cul) return false;
    if (cul === host) return true;
    if (FE.forceOpen && FE.forceOpen[cul]) return true;
    for (var n in G.NATIONS || {}) if (G.NATIONS[n].feast === cul) return true;   // 그 고장 나라를 고를 수 있다
    var C = G.FEAST_CULTURES[cul], CT = G.Court;
    if (C && CT && CT.state) {
      var t = CT.state().titles || {};
      for (var i = 0; i < C.realms.length; i++) if (t[C.realms[i]] > 0) return true;   // 그 고장 궁정의 작위를 받았다
    }
    return false;
  };
  FE.openList = function (host) { return Object.keys(G.FEAST_CULTURES).filter(function (k) { return k !== host && FE.open(k, host); }); };

  /** G.Ball이 쓰는 잔치 갈래 (그 도시가 잔치 고장이 아니면 null) */
  FE.mode = function (c) {
    var host = FE.hostAt(c); if (!host) return null;
    var g = G.FEAST_GUESTS.filter(function (l) { return l.cul === host || (l.far && FE.open(l.cul, host)); });
    return {
      id: 'feast', host: host,
      ladies: g.filter(function (l) { return l.g !== 'm'; }), gents: g.filter(function (l) { return l.g === 'm'; }),
      lady: G.FEAST_GUEST, lines: G.FEAST_LINES, gentLines: G.FEAST_GENT_LINES, approach: G.FEAST_APPROACH,
      K: Object.assign({}, G.BALANCE.ball, G.BALANCE.feast),
      steward: '청지기', stewardRole: 'official', conservative: true,
      pics: { open: 'events/feast/open', debut: 'events/feast/gyerye', extra: 'events/feast/dokkaebi', proposal: 'events/feast/proposal', guests: 'events/feast/guests/' },
      picFrame: { aspectRatio: 16 / 9, objectFit: 'contain' },
      W: { event: '잔치', open: '잔치를 연다', debut: '계례', debutMenu: '계례를 준비한다', debutOf: '의 계례', debutDone: '계례를 마치고', after: '잔치를 마치고',
        hostLog: '자택에서 잔치를 열었다', debutLog: '의 계례 잔치를 열었다', met: '잔치에서 혼담이 오간', belle: '「고을에서 제일가는 규수」 (열여덟 살 혼례에서 좋은 혼처가 쉬워진다)',
        dowry: '혼수', wedHome: '혼인했다 — 자택에서 기다린다', extraTitle: '청하지 않은 손님', proposalOf: ' 댁의 혼담',
        confirmGuests: function (male) { return male ? '이름난 양반 댁 규수들이 어머님을 모시고 옵니다.' : '이름난 양반 댁 도령들이 어르신을 모시고 옵니다.'; },
        notYet: '지난 잔치의 소문이 아직 가라앉지 않았습니다.', noGold: '{call}, 잔치를 열려면 금화 {cost}닢이 드옵니다. 지금은 모자라옵니다.',
        debutNoGold: '{call}, 금화 {cost}닢이 모자라옵니다 (비녀·옷과 잔치 비용).' },
      lastKey: 'feastLast', hintKey: 'feastHinted',
      extra: FE.goblin
    };
  };

  // ---------------------------------------------------------------- 청하지 않은 손님 — 도깨비
  function gst() { var b = G.Ball.state(); return b.goblin || (b.goblin = { tries: 0, fails: 0, met: 0 }); }
  FE.goblinState = gst;
  FE.forceGoblin = null;   // 시험용: 'none' · 'win' · 'lose' · true
  FE.goblin = async function (c, ctx, h) {
    var s = S(), k = h.K(), Ln = h.L(), w = gst();
    if (FE.forceGoblin === 'none') return;
    var ch = ctx.debut ? k.goblinDebut : k.goblin;
    if (!(w.tries + 1 >= k.goblinSure || U.chance(ch) || FE.forceGoblin)) { w.tries++; return; }
    w.tries = 0; w.met = (w.met || 0) + 1;
    var sp = function (emo) { return { name: '도깨비', portrait: G.Art.withImg(G.Art.npcSpec('feast_dokkaebi', 'sailor', 'kr', 'm'), ['portraits/legendary/dokkaebi']), half: ['portraits/legendary/dokkaebi_half'], lang: 3, special: true, emotion: emo || null }; };
    var shot = h.pic(h.M().pics.extra, h.M().W.extraTitle);
    try {
      await h.say(Ln.goblinCome[0], {});
      await h.say(Ln.goblinCome[1], sp('happy'));
      await h.say(Ln.goblinCome[2], {});
      if (ctx.debut) await h.say(Ln.goblinDebut, sp('happy'), { d: G.Family.given(ctx.debut) });
      await h.say(Ln.goblinMenace, sp());
      var O = Ln.goblinOpts, R = G.R;
      var v = await G.UI.ask(Ln.goblinAsk, [{ label: O.wrestle, value: 'wrestle' }, { label: O.feed, value: 'feed' }, { label: O.riddle, value: 'riddle' }, { label: O.guard, value: 'guard' }], {});
      if (S() !== s) return;
      var st = function (x) { return R.stat(x) || 50; }, sk = function (x) { return R.skill(x) || 0; }, win = false;
      if (v === 'wrestle') win = U.chance(U.clamp(0.25 + (st('str') - 50) / 100 + (st('mar') - 50) / 200 + sk('sword') * 0.06, 0.1, 0.92));
      else if (v === 'feed') win = U.chance(U.clamp(0.3 + (st('cha') - 50) / 120 + sk('cook') * 0.15, 0.1, 0.95));
      else if (v === 'riddle') win = U.chance(U.clamp(0.3 + (st('int') - 50) / 100 + sk('hist') * 0.1, 0.1, 0.95));
      if (FE.forceGoblin === 'win') win = true; else if (FE.forceGoblin === 'lose') win = false;
      if (win) {
        await h.sayAll(v === 'wrestle' ? Ln.goblinWrestleWin : v === 'feed' ? Ln.goblinFeedWin : Ln.goblinRiddleWin, sp('happy'));
        h.fame(70, ctx.out, '도깨비를 잘 달래 보냈다');
        var gold = U.ri(k.goblinGold[0], k.goblinGold[1]);
        await h.say(Ln.goblinGift, sp('happy'));
        s.player.gold += gold;
        ctx.out.push('도깨비의 엽전 꾸러미 — 금화 +' + U.num(gold));
        G.State.log('잔치에 찾아온 도깨비를 ' + (v === 'wrestle' ? '씨름으로 넘겨' : v === 'feed' ? '메밀묵으로 대접해' : '수수께끼로 이겨') + ' 돌려보냈다. 엽전 꾸러미를 남기고 갔다.');
      } else {
        await h.sayAll(Ln.goblinFail, sp('happy'));
        if (ctx.debut) { await h.say(Ln.goblinFailDebut, {}, { d: G.Family.given(ctx.debut) }); if (ctx.debut.debut) { ctx.debut.debut.score -= 15; ctx.debut.debut.belle = ctx.debut.debut.score >= k.belle; } }
        w.fails = (w.fails || 0) + 1;
        ctx.guests.forEach(function (l) { var r = G.Ball.rec(l.id); r.aff = Math.max(0, r.aff - 3); });
        h.fame(-k.goblinFail, ctx.out, '도깨비가 잔치를 망쳤다');
        ctx.out.push(Ln.goblinNote);
      }
    } finally { await h.stopPic(shot); }
  };
})(window.G = window.G || {});
