/* 왕궁 / 저택: 후원자 알현, 모험 제안, 보고 */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, R = G.R, C = G.Scenes.city, SP = G.Sponsor;
  function S() { return G.Game.state; }

  function palaceSponsor(c) { return G.SPONSORS.filter(function (s) { return s.city === c.id && s.bld === 'palace' && SP.present(s); })[0] || G.SPONSORS.filter(function (s) { return s.city === c.id && s.bld === 'palace' && SP.caretaker(s); })[0] || null; }   // 주인이 없어도 계약 중인 왕궁은 시종장이 맞는다 (SP.caretaker)
  function make(kind) {
    var B = { paint: kind, icon: kind === 'palace' ? 'crown' : 'mansion' };
    B.title = function (c, arg) { return kind === 'palace' ? R.palaceName(c, arg && G.SPONSOR[arg]) : arg ? C.mansionName(G.SPONSOR[arg]) : '저택'; };
    B.variant = function (c, arg) { return arg || ''; };
    B.exitLabel = kind === 'palace' ? '물러난다' : '밖으로 나온다';
    B.sp = function (c, arg) { if (kind !== 'palace') return G.SPONSOR[arg]; var own = arg && G.SPONSOR[arg]; return own ? (SP.open(own) ? own : null) : palaceSponsor(c); };
    B.enter = async function (c, arg) {
      var sp = B.sp(c, arg);
      if (kind === 'mansion' && !sp && C.current() && C.current().site) return true;
      if (!sp) {
        var guard = SP.palaceGuard(c);
        await C.say(guard, G.Court ? G.Court.hail(c, 'guard', ['이곳의 주인께서는 지금 계시지 않다. 돌아가라.', '너 같은 녀석이 들어올 장소가 아니다! 꺼지지 못할까!']) : U.pick(['이곳의 주인께서는 지금 계시지 않다. 돌아가라.', '너 같은 녀석이 들어올 장소가 아니다! 꺼지지 못할까!']));
        return false;
      }
      var storyAudience = G.Tudor && G.Tudor.storyAudience(sp);
      if (storyAudience === 'henry') { await G.Court.onEnter(sp); return true; }
      if (storyAudience === 'pope') return true;
      var ok = await SP.audience(sp);
      if (!ok) return false;
      if (SP.caretaker(sp)) return true;   // 빈 자리: 집사가 보고만 받는다 (SP.caretaker)
      var who = SP.speaker(sp), rel = SP.rel(sp.id), s = S();
      var first = rel.met <= 1 || (G.Succession && G.Succession.firstMeetingBefore);
      var succ = G.Succession && G.Succession.newHolderBefore;
      var greet = SP.familyGreeting(sp) || (first && sp.historicalGreeting ? sp.historicalGreeting : (succ || first ? SP.line(sp, succ ? 'greetSucc' : 'greetFirst') : SP.again(sp)));
      if (!(G.Tudor && ((G.Tudor.knightDue && G.Tudor.knightDue(sp)) || (G.Tudor.calaisDue && G.Tudor.calaisDue(sp)))) && !(G.Barb && G.Barb.callDue(sp))) await C.say(who, greet);   // 엘리자베스 1세의 서임·칼레 해전의 부름: 여왕이 먼저 말을 꺼낸다   // 엘리자베스 1세의 서임: 여왕이 먼저 「…그 얼굴, 잊을 리가」로 말을 꺼낸다
      // 다른 후원자에게 먼저 보고한 일·이중 보고를 꺼낸다 (시샘 — G.Sponsor.jealousy). 쫓겨나면 알현은 여기서 끝
      if (!(await SP.jealousy(sp))) return false;
      // 국왕의 부름·명예 작위: 군주가 먼저 왕명 이야기를 꺼낸다 (js/systems/court.js)
      // 사라진 왕녀: 에스파냐 국왕이 먼저 꺼낸다 (js/systems/princess.js) — 그 이야기를 했으면 왕명은 메뉴에서
      var prDone = false;
      // 카를 5세의 부름은 인사말을 생략하므로, 왕녀·개척 이야기가 먼저 끝나 왕명(부름)이 건너뛰어지지 않게 가장 먼저 꺼낸다 (QA 2026-10-23)
      if (G.Barb && G.Barb.call && G.Barb.callDue(sp)) { try { await G.Barb.call(sp); prDone = true; } catch (e) { console.error(e); } }
      if (G.Princess && !prDone) { try { prDone = await G.Princess.onEnter(sp); } catch (e) { console.error(e); } }
      if (G.Colony && !prDone) { try { prDone = await G.Colony.onEnter(sp); } catch (e) { console.error(e); } }   // 새 도시 개척 (명성 200,000 · 400,000)
      if (G.Court && !prDone) { try { await G.Court.onEnter(sp); } catch (e) { console.error(e); } }
      // 이야기 모드: 카사노바 남작 저택에서 아내와 어머니를 마주친다 (js/systems/story.js)
      if (G.Story && G.Story.family && G.STORY && sp.id === G.STORY.sponsor) { try { await G.Story.family(c, 'mansion'); } catch (e) { console.error(e); } }
      return true;
    };
    B.sub = function (c, arg) { var sp = B.sp(c, arg); if (!sp) return ''; if (SP.caretaker(sp)) { var stw = SP.stewardName(sp); return sp.title + ' — 자리가 비어 ' + stw + U.jx(stw, '이/가') + ' 맡고 있다'; } var tm = SP.rel(sp.id).met ? SP.temperOf(sp) : null; return SP.holderName(sp) + ' · ' + sp.title + ' (세력 ' + G.POWER_NAME[sp.pw] + (tm ? ' · 성품 ' + tm.name : '') + ')'; };
    B.menu = function (c, arg) {
      var sp = B.sp(c, arg), s = S(), k = s.contract;
      var d = kind === 'mansion' && !sp && C.current() && G.DISC[C.current().site];
      if (d) return [{ label: '저택과 정원을 둘러본다', icon: 'rose', onClick: function () { return C.mate(d.desc); } }];
      if (!sp) return [];
      var mine = k && k.sponsor === sp.id;
      if (SP.caretaker(sp)) return [{ label: '보고', report: k, manual: true, icon: 'seal', sub: G.Errand.done(k) ? (k.task ? '완료' : '발견 완료') + ' · 집사가 대신 받는다' : '계약 중 · 집사가 대신 받는다', onClick: function () { return SP.report(sp); } }];
      var canPropose = SP.canProposeDiscovery(sp), items = [];
      // 노여움이 남아 있어도 제안하러 가면 사죄할 수 있다.
      if (canPropose) items.push({ label: '모험 제안', proposal: true, icon: 'scroll', sub: !k && SP.angerLeft(sp) ? '노여움 ' + SP.angerLeft(sp) + '일' : '', dim: !!k, onClick: function () { return SP.propose(sp); } });
      if (canPropose || mine) items.push({ label: '보고', report: k, manual: true, icon: 'seal', sub: mine ? (G.Errand.done(k) ? (k.task ? '완료' : '발견 완료') : '계약 중') : '', dim: !mine, onClick: function () { return SP.report(sp); } });
      items.push({ label: '이야기', work: 'chat', icon:'people', onClick:function () { return chat(sp); } });
      if (sp.governorOffice) items.push(C.restItem(function () { return C.restAt('총독부에서 푹 쉬었다.'); }));
      return items.concat(G.Carto && G.Carto.canHear(sp) ? [G.Carto.menuItem(sp)] : []).concat(G.Princess ? G.Princess.palaceItems(sp) : []).concat(G.Colony ? G.Colony.palaceItems(sp) : []).concat(G.Court ? G.Court.palaceItems(sp) : []);
    };
    return B;
  }
  /** 후원자가 도서관의 책을 일러 준다: 취향에 맞는 사료 갈래(book) 발견이 실린, 지금 나와 있는 책과 그 도서관 (단서는 주지 않는다) */
  function libraryTip(sp) {
    var s = S(), c0 = G.CITY_DATA[sp.city], out = [];
    G.BOOKS.forEach(function (b) {
      if ((b.y || 0) > s.date.y || s.flags['read_' + b.id]) return;
      if (G.BookSeq && !G.BookSeq.open(b)) return;   // 연작의 앞 책을 아직 다 풀지 않았다
      var libs = b.libs.map(function (id) { return G.CITY_DATA[id]; }).filter(function (c) { return c && R.cityExists(c); });
      if (!libs.length) return;
      b.discs.forEach(function (id) {
        var d = G.DISC[id];
        if (G.BookSeq && G.BookSeq.visible(b).indexOf(id) < 0) return;   // 앞 대목의 곳을 아직 찾지 않았다
        if (!d || G.Disc.clue(d) !== 'book' || !G.tasteHit(sp.taste, d) || s.hints[id] || G.Disc.foundByMe(id) || !G.Disc.available(d)) return;
        var c = libs.slice().sort(function (a, z) { return G.Geo.dist(c0.lon, c0.lat, a.lon, a.lat) - G.Geo.dist(c0.lon, c0.lat, z.lon, z.lat); })[0];
        out.push({ book: b, disc: d, city: c, w: 1 / (1 + G.Geo.dist(c0.lon, c0.lat, c.lon, c.lat) / 20) });
      });
    });
    return out.length ? U.weighted(out, function (x) { return x.w; }) : null;
  }
  async function chat(sp) {
    var s = S(), who = SP.speaker(sp, 'listen'), rel = SP.rel(sp.id);
    if (sp.regionalRuler) {
      var topics = G.REGIONAL_COURTS[sp.id].talk;
      var topic = rel.royalTopic || 0;
      rel.royalTopic = (topic + 1) % topics.length;
      await C.say(who, topics[topic % topics.length]);
      return;
    }
    var L = function (k, ctx) { return SP.line(sp, k, ctx); };
    var lines = [];
    var tasteTxt = sp.taste.map(G.tasteName).join('·');
    lines.push(L('chatTaste', { taste: tasteTxt }));
    // 리스본·세비야의 후원자는 다음 큰 항로 이야기를 들려준다 (앞선 발견이 알려진 뒤)
    var lead = G.Frontier && G.Frontier.takeLead ? G.Frontier.takeLead(sp.city, 'sponsor') : null;
    if (lead) { lines.push(L('chatLead', { lead: lead.text })); UI.toast('단서를 얻었다: 「' + lead.disc.name + '」', 'scroll'); await C.say(who, lines.join('\f')); return; }
    // occasionally drop a hint that matches the sponsor's taste — 이야기 갈래(talk)만. 옛 유적·전설은 도서관으로 보낸다
    if (rel.trust >= 25 && U.chance(0.5)) {
      var cand = G.DISCOVERIES.filter(function (d) { return G.tasteHit(sp.taste, d) && !d.bookOnly && G.Disc.clueOk(d, 'sponsor') && G.Disc.rumourW(d, 'sponsor:' + sp.id) && !G.Disc.foundByMe(d.id) && d.pw <= sp.pw && d.how !== 'special' && G.Disc.available(d); });
      if (cand.length) { var d = U.weighted(cand, function (x) { return G.Disc.rumourW(x, 'sponsor:' + sp.id); }); lines.push(L(G.Disc.hasHint(d.id) ? 'chatHintKnown' : 'chatHintNew') + G.Disc.hintText(d)); G.Disc.noteHint(d, 'sponsor:' + sp.id); }
      var bk = cand.length && U.chance(0.6) ? null : libraryTip(sp);
      if (bk) lines.push(L('chatBook', { city: bk.city.name, book: bk.book.title, bookJ: bk.book.name || bk.book.title, d: bk.disc.name }));
    } else if (s.player.fame < 200) lines.push(L('chatSmall'));
    else lines.push((G.Persona && G.Persona.chance('sponsorChat') && SP.small(sp)) || L('chatIdle'));
    await C.say(who, lines.join('\f'));
  }
  C.B.palace = make('palace');
  C.B.palace.paint = function (c, arg) {
    // 거리에서 그림만 미리 받을 때는 왕명이나 계약을 조회하지 않는다.
    if (!C.current() || C.current().kind !== 'palace') return 'palace';
    var sp = C.B.palace.sp(c, arg);
    if (!sp || !SP.present(sp)) return 'palace';
    var rel = S().sponsors[sp.id];
    if (rel && rel.banned && U.dateNum(S().date) < rel.banned) return 'palace';
    var refusal = SP.fameRefusal(sp);
    return refusal && refusal.role === 'guard' ? 'gate' : 'palace';
  };
  C.B.mansion = make('mansion');
})(window.G = window.G || {});
