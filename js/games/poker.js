/* 술집 손님과 하는 한국식 7포커 */
(function (G) {
  'use strict';
  var U = G.U, UI = G.UI, A = G.Art, K = G.BALANCE.poker;
  G.Games = G.Games || {};
  var SUITS = ['♠', '♥', '♦', '♣'], SUIT_KEYS = ['spades', 'hearts', 'diamonds', 'clubs'];
  var SUIT_POWER = [4, 2, 3, 1];
  var RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  var ACE = RANKS.length - 1, FIVE = RANKS.indexOf('5');
  var STREETS = [4, 5, 6, 7], HAND_SIZE = 5, INITIAL_CARDS = 3, TABLE_CARDS = 6;
  var ME = 0, EN = 1, SIDES = ['me', 'en'], NAMES = ['나', '술집 손님'];
  var HANDS = ['하이카드', '원페어', '투페어', '트리플', '스트레이트', '플러시', '풀하우스', '포카드', '스트레이트 플러시', '로열 스트레이트 플러시'];
  var SHAPES = { '2': 1, '21': 1, '211': 1, '2111': 1, '22': 2, '221': 2, '3': 3, '31': 3, '311': 3, '32': 6, '4': 7, '41': 7 };
  var FACE_KEYS = [];
  SUIT_KEYS.forEach(function (suit) { ['j', 'q', 'k'].forEach(function (rank) { FACE_KEYS.push('minigames/cards/' + rank + '-' + suit); }); });

  function deck() {
    var cards = [];
    SUITS.forEach(function (_, s) { RANKS.forEach(function (_, r) { cards.push({ s: s, r: r }); }); });
    return U.shuffle(cards);
  }
  function suitPower(c) { return SUIT_POWER[c.s] || 0; }
  function byCard(a, b) { return b.r - a.r || suitPower(b) - suitPower(a); }
  function score(type, ranks, cards) {
    var result = [type].concat(ranks);
    result.cards = cards;
    return result;
  }
  function groupsOf(cards) {
    var groups = {};
    cards.forEach(function (c) { (groups[c.r] || (groups[c.r] = [])).push(c); });
    return Object.keys(groups).map(function (r) { return groups[r].sort(byCard); })
      .sort(function (a, b) { return b.length - a.length || b[0].r - a[0].r; });
  }
  function groupScore(groups) {
    var shape = groups.map(function (group) { return group.length; }).join('');
    var ranks = groups.map(function (group) { return group[0].r; });
    return score(SHAPES[shape] || 0, ranks, [].concat.apply([], groups));
  }
  function straightTop(cards) {
    var ranks = cards.map(function (c) { return c.r; });
    // A는 K 다음이자 2의 앞이다. J-Q-K-A-2, Q-K-A-2-3, K-A-2-3-4도 이어진다.
    return ranks.find(function (r) {
      for (var step = 1; step < HAND_SIZE; step++) {
        if (ranks.indexOf((r - step + RANKS.length) % RANKS.length) < 0) return false;
      }
      return true;
    });
  }
  function evalFive(cards) {
    var groups = groupsOf(cards);
    var flush = cards.every(function (c) { return c.s === cards[0].s; });
    var top = groups.length === HAND_SIZE ? straightTop(cards) : undefined;
    if (top !== undefined) {
      var mountain = top === ACE, back = top === FIVE;
      var order = cards.slice().sort(function (a, b) {
        return ((top - a.r + RANKS.length) % RANKS.length) - ((top - b.r + RANKS.length) % RANKS.length);
      });
      var result = score(flush ? (mountain ? 9 : 8) : 4, [mountain ? ACE + 1 : back ? ACE : top], order);
      result.wrap = top < FIVE;
      if (mountain && !flush) result.title = '마운틴';
      if (back) result.title = flush ? '백 스트레이트 플러시' : '백 스트레이트';
      return result;
    }
    return flush ? score(5, groups.map(function (group) { return group[0].r; }), cards.slice().sort(byCard)) : groupScore(groups);
  }
  function cmp(a, b) {
    for (var i = 0; i < Math.max(a.length, b.length); i++) {
      var rank = (a[i] || 0) - (b[i] || 0);
      if (rank) return rank;
    }
    // 족보와 숫자가 같을 때, 족보를 만든 카드부터 같은 숫자의 무늬를 비교한다.
    if (a.cards && b.cards) for (var j = 0; j < Math.min(a.cards.length, b.cards.length); j++) {
      var suit = suitPower(a.cards[j]) - suitPower(b.cards[j]);
      if (suit) return suit;
    }
    return 0;
  }
  function evalHand(cards) {
    var best = null;
    function pick(start, chosen) {
      if (chosen.length === HAND_SIZE) {
        var candidate = evalFive(chosen);
        if (!best || cmp(candidate, best) > 0) best = candidate;
        return;
      }
      for (var i = start; i <= cards.length - (HAND_SIZE - chosen.length); i++) pick(i + 1, chosen.concat(cards[i]));
    }
    if (cards.length < HAND_SIZE) return groupScore(groupsOf(cards));
    pick(0, []);
    return best;
  }
  function handName(e) { return (e.title || HANDS[e[0]]) + (e.wrap ? ' (돌아가는)' : ''); }
  function faceKey(c) {
    if (!c || c.r < 9 || c.r > 11) return null;
    return 'minigames/cards/' + RANKS[c.r].toLowerCase() + '-' + SUIT_KEYS[c.s];
  }
  function cardHtml(c, opt) {
    var cls = 'pcard' + (opt.hidden ? ' back' : '') + (opt.best ? ' best' : '') + (opt.deal ? ' deal-in' : '') + (opt.leave ? ' leaving' : '');
    var offset = (TABLE_CARDS - 1) / 2 - opt.index;
    var style = opt.deal ? ' style="--deal-x:' + (offset * 88) + 'px;--deal-y:' + (opt.side === EN ? 104 : -104) + 'px;--deal-turn:' + (-offset * 2.5) + 'deg"' : '';
    var visibility = opt.open ? 'open' : opt.revealed ? 'revealed' : 'hidden';
    var attr = ' data-visibility="' + visibility + '"' + style;
    if (opt.hidden) return '<div class="' + cls + '"' + attr + ' role="img" aria-label="히든 카드"></div>';
    var red = c.s === 1 || c.s === 2, label = RANKS[c.r] + SUITS[c.s];
    var key = faceKey(c), art = key && G.Img && G.Img.has(key) ? G.Img.src(key) : null;
    if (art) cls += ' face';
    var element = opt.pick ? 'button' : 'div';
    return '<' + element + ' class="' + cls + (red ? ' red' : '') + '"' + attr +
      (opt.pick ? ' type="button" data-pick="' + opt.index + '" aria-pressed="false"' : ' role="img"') +
      ' aria-label="' + label + (visibility === 'hidden' ? ' 히든' : ' 공개') + '">' +
      (art ? '<img class="pcard-art" src="' + U.esc(art) + '" alt="">' :
        '<span class="r">' + RANKS[c.r] + '</span><span class="s">' + SUITS[c.s] + '</span><span class="rb">' + RANKS[c.r] + '</span>') +
      (opt.open || !opt.showVisibility ? '' : '<span class="pcard-tag">히든</span>') + '</' + element + '>';
  }

  function wagerOptions(pot, call, money, opponentMoney) {
    var options = [{ id: call ? 'call' : 'check', label: call ? '콜' : '체크', amount: call }];
    var room = Math.min(money - call, opponentMoney), limit = pot + call;
    if (room > 0) {
      K.potBets.forEach(function (bet) {
        // 먼저 콜을 맞춘 뒤의 판돈을 기준으로 올린다. 단추의 금액은 콜을 포함한다.
        var raise = Math.floor(limit * bet.share);
        if (raise > 0 && raise <= room) options.push({ id: bet.id, label: bet.label, amount: call + raise });
      });
      if (room < limit && !options.some(function (option) { return option.amount === call + room; })) {
        options.push({ id: 'all-in', label: '올인', amount: call + room });
      }
    }
    options.push({ id: 'fold', label: '기권', amount: 0 });
    return options;
  }
  function patronBet(hand, options, pot) {
    var level = evalHand(hand)[0], call = options[0].amount;
    if (call) {
      var chance = call <= pot * K.patron.expensiveCall ? K.patron.callChance : K.patron.bluffChance;
      return level >= 1 || Math.random() < chance ? options[0] : options[options.length - 1];
    }
    var id = level >= 2 ? 'half' : level === 1 || Math.random() < K.patron.bluffChance ? 'quarter' : 'check';
    if (id === 'check') return options[0];
    return options.find(function (option) { return option.id === id; }) ||
      options.find(function (option) { return option.id === 'quarter' || option.id === 'all-in'; }) || options[0];
  }
  function canEnter(ante, gold) { return gold >= ante * K.entryMultiple; }

  G.Games.poker = async function (city) {
    var s = G.Game.state, p = s.player, CS = G.Scenes.city;
    // 상대의 대사는 도시의 말로 들린다. 카드와 베팅 단추는 언제나 읽을 수 있다.
    var opp = { name: NAMES[EN], portrait: A.withImg(A.npcSpec('poker' + city.id + (s.day % 5), 'sailor', G.Img.folkStyle(city)), G.Img.chain.npc('gambler', city)),
      lang: CS && CS.langLv ? CS.langLv(city) : 3, li: CS && CS.langLi ? CS.langLi(city) : null };
    if (G.Hell && !(await G.Hell.warn('poker'))) return;   // 헬: 지면 죽는다 — 먼저 묻는다 (js/systems/hell.js)
    await G.Img.preload(FACE_KEYS.map(function (key) { return [key]; }), 0, true);
    await UI.say(U.pick(['운이 좋아 보이는군. 7포커로 한 판 어떻소?', '거기, 이쪽으로 오게. 7포커나 하세.']), opp);
    for (;;) {
      var bets = K.antes.map(function (ante) {
        return { label: U.num(ante) + '닢', right: '최소 ' + U.num(ante * K.entryMultiple) + '닢', value: ante, icon: 'coin', disabled: !canEnter(ante, p.gold) };
      });
      var bet = await UI.choose('7포커 기본 판돈 · 소지금 ' + U.num(p.gold) + '닢',
        bets.concat([{ label: '그만둔다', value: 0, icon: 'boot' }]), { width: 520,
          text: '<span class="muted">기본 판돈의 ' + K.entryMultiple + '배가 있어야 참가합니다. 3장 중 1장을 버리고 1장을 공개합니다. 4~7구에서 네 차례 베팅하며, 7구는 히든입니다. 끝까지 남으면 6장 중 가장 센 5장으로 승부합니다. 올인이 성립하면 남은 카드가 자동으로 나옵니다.<br>' +
            '마운틴 › 백 스트레이트 › 일반 스트레이트 순이며 K-A-2-3-4처럼 돌아가는 패도 인정합니다. 숫자가 같으면 ♠ › ♦ › ♥ › ♣ 순입니다.</span>' });
      if (!bet) { await UI.say('쳇, 재미없군.', opp); return; }
      if (!K.antes.includes(bet) || !canEnter(bet, p.gold)) continue;
      if (G.Audio) G.Audio.sfx('bet');
      var delta = await round(bet, p.gold);
      p.gold += delta;
      if (delta > 0 && G.Audio) G.Audio.sfx(delta >= 1000 ? 'prize' : 'coin');
      G.Game.refreshHud();
      if (delta < 0 && G.Hell && G.Hell.lost('poker')) { await UI.say('…돈이 없으면 목숨으로 갚아야지. 밤길 조심하게.', opp); return; }
      var message = delta > 0 ? '이겼다! 금화 ' + U.num(delta) + '닢을 땄다.' :
        delta < 0 ? '이번 판에 금화 ' + U.num(-delta) + '닢을 잃었다.' : '무승부.';
      if (!(await UI.confirm(message + ' 한 판 더 하겠습니까?', '한 판 더', '그만둔다'))) return;
    }
  };

  async function round(ante, bankroll) {
    var cards = [[], []], d = deck(), stack = [bankroll - ante, bankroll - ante], pot = ante * 2;
    var street = '초기 배분', first = null, picking = false, reveal = null;
    var win = UI.window({ title: '7포커 · 기본 판돈 ' + U.num(ante) + '닢', icon: 'dice', width: 840, closable: false, pauseScene: true, html:
      '<div class="poker"><div class="poker-status"><b class="poker-street"></b><span class="poker-pot"></span><span class="poker-stack"></span></div>' +
      '<div class="poker-table"><div class="poker-name">술집 손님</div><div class="row en"></div>' +
      '<div class="poker-mid"><div class="poker-deck" aria-hidden="true"><b></b><b></b><b></b></div><div class="plog center" role="status"></div></div>' +
      '<div class="poker-name">나</div><div class="row me"></div></div><div class="poker-actions"></div></div>' });
    var el = win.content, pile = el.querySelector('.poker-deck'), actions = el.querySelector('.poker-actions');
    var rows = SIDES.map(function (side) { return el.querySelector('.row.' + side); });
    var status = el.querySelector('.poker-status'), log = el.querySelector('.plog');
    var fx = G.FX.minigames.poker, reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    win.el.classList.add('poker-window');
    if (G.MinigameArt) G.MinigameArt.mount(el, 'poker');

    function play(key) { if (G.Audio) G.Audio.sfx(key); }
    function pause(ms) { return reduced ? Promise.resolve() : new Promise(function (done) { setTimeout(done, ms); }); }
    function setLog(message) { log.textContent = message; }
    function updateStatus() {
      status.querySelector('.poker-street').textContent = street + (first === null ? '' : ' · 선공 ' + NAMES[first]);
      status.querySelector('.poker-pot').textContent = '판돈 ' + U.num(pot) + '닢';
      status.querySelector('.poker-stack').textContent = '내 남은 금화 ' + U.num(stack[ME]) + '닢';
    }
    function render(moving, leaving) {
      rows.forEach(function (row, side) {
        var hand = cards[side];
        row.innerHTML = hand.map(function (entry, index) {
          return cardHtml(entry.card, {
            side: side, index: index, open: entry.open, revealed: !!reveal, hidden: side === EN && !entry.open && !reveal,
            showVisibility: !picking && street !== '초기 배분' && !reveal,
            pick: side === ME && picking, best: reveal && reveal[side].cards.includes(entry.card),
            deal: moving && moving.side === side && moving.index === index,
            leave: leaving && leaving[side] === index
          });
        }).join('') + '<div class="pcard slot" aria-hidden="true"></div>'.repeat(TABLE_CARDS - hand.length);
      });
      updateStatus();
    }
    async function deal(side, open) {
      cards[side].push({ card: d.pop(), open: open });
      render({ side: side, index: cards[side].length - 1 });
      play('card');
      await pause(fx.dealMs);
    }
    function chooseAction(options, requireCard, call) {
      return new Promise(function (done) {
        var selected = null;
        options.forEach(function (option, index) {
          var button = U.el('button', 'btn small ' + (option.id === 'fold' ? 'ghost' : index === 0 ? 'navy' : ''), option.label);
          button.type = 'button';
          button.dataset.action = option.id;
          if (option.amount) button.textContent += ' ' + U.num(option.amount) + '닢';
          if (call && option.amount > call) button.title = '콜 ' + U.num(call) + '닢 + 올리기 ' + U.num(option.amount - call) + '닢';
          button.disabled = !!requireCard;
          button.onclick = function () {
            if (button.disabled) return;
            actions.replaceChildren();
            done(requireCard ? selected : option);
          };
          actions.appendChild(button);
        });
        if (requireCard) U.$$('button.pcard', rows[ME]).forEach(function (button) {
          button.onclick = function () {
            U.$$('button.pcard', rows[ME]).forEach(function (item) { item.setAttribute('aria-pressed', String(item === button)); });
            selected = Number(button.dataset.pick);
            actions.firstElementChild.disabled = false;
            play('click');
          };
        });
      });
    }
    async function pickCard(id, label, prompt) {
      setLog(prompt);
      picking = true;
      render();
      var index = await chooseAction([{ id: id, label: label }], true);
      picking = false;
      return index;
    }
    function openScore(side) {
      return evalHand(cards[side].filter(function (entry) { return entry.open; }).map(function (entry) { return entry.card; }));
    }
    async function betting(lead) {
      var actor = lead, paid = [0, 0], checked = false, message = '';
      while (stack[actor] > 0) {
        var other = 1 - actor, call = paid[other] - paid[actor];
        var options = wagerOptions(pot, call, stack[actor], stack[other]), choice;
        if (actor === ME) {
          setLog((message ? message + ' · ' : '') + (call ? '내 차례 · 콜 ' + U.num(call) + '닢' : '내 차례'));
          choice = await chooseAction(options, false, call);
        } else {
          setLog((message ? message + ' · ' : '') + '술집 손님 차례');
          await pause(fx.actionMs);
          choice = patronBet(cards[EN].map(function (entry) { return entry.card; }), options, pot);
        }
        message = NAMES[actor] + ' · ' + choice.label + (choice.amount ? ' ' + U.num(choice.amount) + '닢' : '');
        setLog(message);
        if (choice.id === 'fold') return other;
        if (choice.amount) {
          paid[actor] += choice.amount;
          pot += choice.amount;
          stack[actor] -= choice.amount;
          play('bet');
          updateStatus();
        }
        if (choice.id === 'call' || (checked && choice.id === 'check')) {
          await pause(fx.actionMs);
          return null;
        }
        checked = choice.id === 'check';
        actor = other;
      }
      return null;
    }
    async function playHand() {
      setLog('기본 판돈을 내고 카드 3장을 받습니다.');
      render();
      pile.classList.add('active', 'shuffling');
      play('shuffle');
      await pause(fx.shuffleMs);
      pile.classList.remove('shuffling');
      for (var i = 0; i < INITIAL_CARDS; i++) {
        await deal(EN, false);
        await deal(ME, false);
      }
      pile.classList.remove('active');
      var myDrop = await pickCard('discard', '버리기', '처음 받은 3장 중 버릴 카드 1장을 고르십시오.');
      var sorted = groupsOf(cards[EN].map(function (entry) { return entry.card; }));
      var weakest = sorted[sorted.length - 1];
      var enDrop = cards[EN].findIndex(function (entry) { return entry.card === weakest[weakest.length - 1]; });
      setLog('버린 카드를 거두는 중…');
      render(null, [myDrop, enDrop]);
      play('card');
      await pause(fx.discardMs);
      cards[ME].splice(myDrop, 1);
      cards[EN].splice(enDrop, 1);
      var myOpen = await pickCard('expose', '공개하기', '남은 2장 중 앞면을 보여 줄 카드 1장을 고르십시오.');
      cards[ME][myOpen].open = true;
      cards[EN].slice().sort(function (a, b) { return byCard(a.card, b.card); })[1].open = true;
      setLog('서로 고른 카드 1장씩을 공개합니다.');
      render();
      await pause(fx.actionMs);
      for (var j = 0; j < STREETS.length; j++) {
        var number = STREETS[j], hidden = number === STREETS[STREETS.length - 1];
        var allIn = !stack[ME] && !stack[EN];
        street = number + '구 · ' + (allIn ? '올인 후 배분' : (j + 1) + '차 베팅');
        first = hidden ? first : null;
        setLog(hidden ? '마지막 히든 카드를 받습니다.' : '공개 카드를 받습니다.');
        pile.classList.add('active');
        await deal(EN, !hidden);
        await deal(ME, !hidden);
        pile.classList.remove('active');
        if (!hidden) first = cmp(openScore(ME), openScore(EN)) >= 0 ? ME : EN;
        render();
        if (allIn) continue;
        var winner = await betting(first);
        if (winner !== null) return winner;
      }
      reveal = cards.map(function (hand) { return evalHand(hand.map(function (entry) { return entry.card; })); });
      var difference = cmp(reveal[ME], reveal[EN]);
      return difference > 0 ? ME : difference < 0 ? EN : null;
    }

    try {
      var winner = await playHand();
      var result = winner === ME ? '나의 승리' : winner === EN ? '술집 손님의 승리' : '무승부';
      stack[ME] += winner === ME ? pot : winner === null ? Math.floor(pot / 2) : 0;
      street = reveal ? '패 공개' : '기권으로 종료';
      first = null;
      render();
      if (reveal) {
        play('reveal');
        setLog('나 ' + handName(reveal[ME]) + ' · 상대 ' + handName(reveal[EN]) + ' · ' + result);
      } else setLog(NAMES[1 - winner] + ' 기권 · ' + result);
      await chooseAction([{ id: 'done', label: '확인' }]);
      return stack[ME] - bankroll;
    } finally { win.close(); }
  }

  G.Games.evalHand = evalHand;
  G.Games.pokerFaceKey = faceKey;
  G.Games.poker._eval = evalHand;
  G.Games.poker._cmp = cmp;
  G.Games.poker._name = handName;
})(window.G = window.G || {});
