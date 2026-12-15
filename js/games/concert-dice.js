/* 바닷길 공연 주사위. 무대의 시간과 음악은 공연을 여는 쪽에서 맡는다. */
(function (G) {
  'use strict';

  const game = G.Games = G.Games || {};
  const K = G.BALANCE.concertDice;
  const models = G.HarborDiceMeshes;
  const Stage = G.HarborDiceStage;
  const maxFans = K.encoreCap / K.cheerPer;

  const perks = { strings: '균형', bow: '득점 특화', drum: '꽝 구제 특화', wind: '득점과 구제의 절충' };
  const moves = { drum: '판 흔들기', wind: '돌풍', strings: '탱탱볼' };

  function moveFamily(instrument) {
    return instrument?.family === 'bow' ? 'strings' : instrument?.family;
  }

  function bandStrength(s, players) {
    const skilled = new Set();
    const playing = new Set(players.map(x => x.id));
    for (const m of s.mates) {
      if (G.R.mateSkill(m, 'music') < 1) continue;
      if (playing.has(m.id) || G.R.mateItems(m).some(it => G.ITEM[it.id]?.kind === 'instrument')) skilled.add(m.id);
    }
    if ((s.player.sk || {}).music >= 1 && (s.player.items || []).some(it => G.ITEM[it.id]?.kind === 'instrument')) {
      skilled.add('player');
    }
    const cabins = G.Cabins;
    const rooms = cabins.rooms().filter((room, i) => {
      const mate = room === 'musicroom' && cabins.occupant(i);
      return mate && skilled.has(mate.id);
    }).length;
    const ensemble = cabins.ensembles().reduce((best, team) => {
      return Math.max(best, team.members.filter(m => skilled.has(m.id)).length);
    }, 0);
    return 1 + skilled.size * K.skilled + rooms * K.room + K.ensemble[Math.min(ensemble, K.ensemble.length - 1)];
  }

  function audienceFor(score) { return Math.floor(score / K.cheerPer); }

  game.concertDice = { mount };

  function mount(parent, opts) {
    const state = opts.state;
    const strength = bandStrength(state, opts.players);
    const instruments = new Map(opts.players.map(x => [x.part, x.instrument]));
    const fame = Math.max(0, G.Fame.get('so'));
    const history = [fame, state.song?.concerts || 0, state.song?.crowd || 0];
    const { count, batch } = K.drops.find(tier => fame >= tier.fame);
    const panel = document.createElement('div');
    panel.className = 'concert-dice';
    panel.innerHTML =
      '<div class="cd-hud"><div class="cd-scoreboard"><strong class="cd-score"></strong><span class="cd-fans"></span></div>' +
      '<div class="cd-song"><span class="cd-meter" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span></span></div>' +
      '<div class="cd-faces" role="group" aria-label="' + G.T('공연 주사위') + '"></div>' +
      '<div class="cd-instruments" role="group" aria-label="' + G.T('악기') + '"><span>' + G.T('악기') + '</span></div>' +
      '<progress class="cd-time" value="0" max="1" aria-label="' + G.T('곡 진행률') + '"></progress></div>' +
      '<div class="cd-board"><div class="cd-floor"></div><div class="cd-air" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
      '<div class="cd-lanterns" aria-hidden="true"></div>' +
      '<div class="cd-rail cd-left"></div><div class="cd-rail cd-right"></div>' +
      '<canvas aria-hidden="true"></canvas><div class="cd-targets"></div></div>' +
      '<div class="cd-footer"><div class="cd-notes"><div class="cd-status" role="status"></div><div class="cd-receipt"></div></div>' +
      '<div class="cd-controls"><button type="button" class="cd-start cd-dialog-button"></button>' +
      '<details class="cd-rules"><summary></summary><div class="cd-rulebook"></div></details></div></div>';
    parent.appendChild(panel);
    const title = panel.querySelector('.cd-song > span:last-child');
    title.textContent = title.title = G.SingAlong.lyricText(opts.title);
    const lights = new G.HarborLights(parent, opts.region);
    G.UI.attachDialogArt(panel.querySelector('.cd-footer'), 'panel');
    const scoreEl = panel.querySelector('.cd-score');
    const fansEl = panel.querySelector('.cd-fans');
    const status = panel.querySelector('.cd-status');
    const receipt = panel.querySelector('.cd-receipt');
    const start = panel.querySelector('.cd-start');
    const rules = panel.querySelector('.cd-rules');
    const rulebook = panel.querySelector('.cd-rulebook');
    const instrumentList = panel.querySelector('.cd-instruments');
    const instrumentOptions = document.createElement('div');
    instrumentOptions.className = 'cd-instrument-options';
    instrumentList.append(instrumentOptions);
    const stats = document.createElement('span');
    stats.className = 'cd-instrument-stats';
    instrumentList.append(stats);
    const time = panel.querySelector('.cd-time');
    const faces = [];
    const instrumentButtons = new Map();
    let selected = opts.leadPart || instruments.keys().next().value;
    let score = K.minimum;
    let cap = K.firstCap;
    let sides = '6';
    let live = false;
    let nextDrop = 0;
    let nextMove = 0;
    let saves = 0;
    let animation = 0;
    let last = 0;
    let bank = 0;
    const still = matchMedia('(prefers-reduced-motion: reduce)');

    function instrumentEffects(instrument) {
      if (!instrument) return { rate: 100, rescue: 0 };
      const [points, rescue] = K.instruments[instrument.family];
      return { rate: Math.round((1 + points * strength) * 100), rescue: Math.round(Math.min(K.rescueMax, rescue * strength) * 100) };
    }
    function ratesText(effects) {
      return G.T('득점 ×{rate} · 꽝 구제 {rescue}%', {
        rate: (effects.rate / 100).toFixed(2), rescue: effects.rescue
      });
    }
    function rule(text, vars) {
      appendRule(G.T(text, vars));
    }
    function appendRule(text) {
      const row = document.createElement('p');
      row.textContent = text;
      rulebook.append(row);
    }
    rules.querySelector('summary').textContent = G.T('점수·규칙');
    rule('주사위가 멈추면 윗면의 눈으로 득점합니다. 4면 주사위는 위쪽 꼭짓점을 읽습니다. 받아쳤다면 악기 배율을 곱해 1점 단위로 올림합니다.');
    rule('주사위끼리 부딪치면 서로를 향한 면에만 1을 더합니다. 그 면이 위로 와서 멈추면 늘어난 눈으로 득점합니다.');
    rule('점선 칸의 숫자는 굴러가는 중에 위를 향한 눈입니다. 멈추면 테두리가 실선으로 바뀝니다.');
    rule('붉은 0은 숫자 면과 별개인 꽝입니다. 구제되지 않고 멈추면 공연이 끝납니다. 환호 관객은 {points}점마다 1명, 꽝마다 한 번 {chance}% 확률로 손을 뻗습니다.', { points: K.cheerPer, chance: K.cheerSave * 100 });
    rule('곡 종료까지 한 번에 최대 {batch}개 낙하 · 무대 위 최대 {n}개. 앵콜 기준 {encore}점 · 앵콜 포함 최대 {cap}점.',
      { n: count, batch, encore: K.encoreAt, cap: G.U.num(K.encoreCap) });
    rule('득점 배율과 구제 확률은 다음에 떨어지는 주사위에 적용됩니다. 받아치기 배율은 주사위당 한 번 적용됩니다.');
    rule('받아치면 현재 선택한 악기의 특수 효과가 발동합니다. 특수 효과는 {seconds}초마다 다시 쓸 수 있습니다.', { seconds: K.instrumentCooldown });
    rule('타악기는 판을 흔들어 굴리는 주사위의 모든 면에 1을 더합니다. 관악기는 아래에서 바람을 불어 주사위를 천장 위로 띄웁니다.');
    rule('현악기는 {seconds}초 동안 주사위를 탱탱볼로 바꿉니다. 굴리는 꽝을 구제하고, 그동안 새로 나오는 주사위에도 꽝이 생기지 않습니다.', { seconds: K.stringDuration });
    rule('해금 진행 · 사교 명성 {fame} / 공연 {shows}회 / 누적 관객 {crowd}명', { fame: G.U.num(history[0]), shows: history[1], crowd: G.U.num(history[2]) });
    for (const [part, instrument] of instruments) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'cd-instrument';
      button.textContent = G.T(instrument.name);
      button.title = G.T(moves[moveFamily(instrument)]) + ' · ' + ratesText(instrumentEffects(instrument));
      button.addEventListener('click', () => { selected = part; refresh(); });
      instrumentButtons.set(part, button);
      instrumentOptions.append(button);
    }
    const lanterns = panel.querySelector('.cd-lanterns');
    for (const [i, [x, drop]] of G.FX.concertDice.lanterns.entries()) {
      const hanger = document.createElement('span');
      hanger.className = 'cd-hanger';
      hanger.style.setProperty('--lamp-x', x + '%');
      hanger.style.setProperty('--lamp-drop', drop + 'px');
      hanger.style.setProperty('--lamp-delay', (-i * .81) + 's');
      hanger.innerHTML = '<span class="cd-lamp"><span class="cd-glass"><i class="cd-flame"></i></span></span>';
      lanterns.appendChild(hanger);
    }
    const stage = new Stage(panel.querySelector('.cd-board canvas'), panel.querySelector('.cd-targets'),
      [panel.querySelector('.cd-left'), panel.querySelector('.cd-right')],
      (type, power) => G.Audio.sfx({ wall: 'concertWall', floor: 'concertFloor', clash: 'concertTap' }[type], undefined, Math.max(.18, power)),
      settle, boost, rescue);

    for (const [type, model] of Object.entries(models)) {
      const button = document.createElement('button');
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 48;
      canvas.setAttribute('aria-hidden', 'true');
      Stage.icon(canvas, model);
      const blankRisk = Number((K.blankChance[type] * 100).toFixed(1));
      const unlock = K.unlocks[type];
      const locked = unlock && !unlock.some((level, i) => history[i] >= level);
      const details = G.T('{type}면 주사위 · 눈 1–{type} · 꽝 {risk}%', { type, risk: blankRisk });
      const requirement = unlock ? G.T('사교 명성 {fame} · 공연 {shows}회 · 누적 관객 {crowd}명 중 하나', {
        fame: G.U.num(unlock[0]), shows: unlock[1], crowd: G.U.num(unlock[2])
      }) : '';
      button.type = 'button';
      button.className = 'cd-face';
      button.title = details + (locked ? ' · ' + requirement : '');
      button.setAttribute('aria-label', button.title);
      button.setAttribute('aria-disabled', Boolean(locked));
      button.dataset.sides = type;
      const label = document.createElement('span');
      label.textContent = G.T('{type}면', { type });
      const risk = document.createElement('small');
      risk.textContent = blankRisk + '%';
      button.append(canvas, label, risk);
      button.onclick = () => {
        if (locked) { say('{type}면 주사위 해금 · {requirement}', { type, requirement }); return; }
        sides = type;
        status.textContent = details;
        refresh();
      };
      panel.querySelector('.cd-faces').appendChild(button);
      faces.push(button);
      appendRule(details + (requirement ? ' / ' + requirement : ''));
    }

    start.textContent = G.T('공연 시작');
    G.UI.attachDialogArt(start, 'button');
    start.onclick = () => {
      start.hidden = true;
      rules.open = false;
      say('음악을 준비하고 있습니다.');
      opts.onStart();
    };

    function say(text, vars) { status.textContent = G.T(text, vars); }

    function refresh() {
      const fans = audienceFor(score);
      scoreEl.textContent = G.T('공연 점수 {score} / {cap}', { score: G.U.num(score), cap: G.U.num(cap) });
      fansEl.textContent = G.T('환호 관객 {n}명', { n: fans });
      panel.dataset.score = score;
      panel.dataset.cheering = fans;
      panel.dataset.saves = saves;
      lights.heat = Math.min(1, fans / maxFans);
      parent.style.setProperty('--cd-heat', lights.heat);
      stage.setCrowd(fans);
      for (const button of faces) {
        button.setAttribute('aria-pressed', button.dataset.sides === sides);
      }
      for (const [part, button] of instrumentButtons) {
        button.setAttribute('aria-pressed', part === selected);
      }
      const instrument = instruments.get(selected);
      stats.textContent = instrument ? ratesText(instrumentEffects(instrument)) : '';
      stats.title = instrument ? G.T(moves[moveFamily(instrument)]) + ' · ' + G.T(perks[instrument.family]) : '';
    }

    function boost(die) {
      if (!live || !die?.target || stage.clock < die.nextTapAt || !opts.canPlay()) return false;
      die.nextTapAt = stage.clock + K.tapInterval;
      const family = moveFamily(instruments.get(selected));
      const cast = moves[family] && stage.clock >= nextMove;
      const rescued = die.danger && ((cast && family === 'strings') || Math.random() * 100 < die.effects.rescue);
      stage.boost(die, rescued);
      lights.accent(rescued ? 'rescue' : family, die.x);
      if (cast) {
        nextMove = stage.clock + K.instrumentCooldown;
        stage.playInstrument(family, K.stringDuration);
        say('{effect} 발동', { effect: G.T(moves[family]) });
      }
      G.Audio.sfx(rescued ? 'concertSave' : 'concertTap');
      return true;
    }

    function rescue(die) {
      if (!die.danger || die.crowdChecked || !stage.crowd || !live || !opts.canPlay()) return false;
      die.crowdChecked = true;
      if (Math.random() >= K.cheerSave) return false;
      stage.rescue(die);
      lights.accent('rescue', die.x);
      saves++;
      G.Audio.sfx('concertSave');
      say('관객이 손을 뻗어 주사위를 살렸습니다.');
      refresh();
      return true;
    }

    function settle(die) {
      if (!live || !opts.canPlay()) return;
      if (!die.value) {
        stage.burst('blank', die.x, Stage.floor - die.y, 1);
        opts.onBlank();
        return;
      }
      const before = audienceFor(score);
      const rate = die.boosted ? die.effects.rate : 100;
      const earned = Math.min(cap - score, Math.ceil(die.value * rate / 100));
      score += earned;
      if (earned) {
        stage.label(die.x, Stage.floor - die.y - die.radius - 45, '+' + G.U.num(earned), '#ffe1a0');
        receipt.textContent = G.T('최근 득점 · 눈 {face} × {rate} → +{earned}점', {
          face: die.value, rate: (rate / 100).toFixed(2), earned: G.U.num(earned)
        });
      }
      if (audienceFor(score) > before) {
        lights.accent('cheer', die.x);
        G.Audio.sfx('cheer');
        if (!still.matches) {
          fansEl.getAnimations().forEach(effect => effect.cancel());
          fansEl.animate([{ opacity: .86 }, { opacity: 1, color: '#fff0ba', textShadow: '0 0 15px #efad4a' }, { opacity: 1 }],
            { duration: G.FX.concertDice.cheerFlash });
        }
      }
      if (score >= cap) {
        stage.stop();
        say('최고 점수에 닿았습니다. 곡이 끝나면 결산합니다.');
      }
      refresh();
    }

    function tick(now) {
      if (last) bank += Math.min(.05, (now - last) / 1000);
      last = now;
      while (bank >= Stage.step) {
        stage.tick(Stage.step);
        bank -= Stage.step;
      }
      if (live && score < cap && stage.clock >= nextDrop && opts.canPlay()) {
        const dropped = stage.dropWave(models[sides], count, batch, instrumentEffects(instruments.get(selected)), K.blankChance[sides]);
        if (dropped) nextDrop = stage.clock + K.dropInterval[0] + Math.random() * (K.dropInterval[1] - K.dropInterval[0]);
      }
      stage.render(bank / Stage.step);
      animation = live || stage.labels.length || stage.particles.length || stage.waves.length ? requestAnimationFrame(tick) : 0;
    }

    refresh();
    say('공연을 시작하면 주사위가 한 번에 최대 {batch}개씩 떨어집니다.', { batch });
    receipt.textContent = G.T('윗면으로 득점 · 받아치면 악기 배율 · 맞닿은 면 +1');
    return {
      get score() { return score; },
      get fans() { return stage.crowd; },
      setTime(fraction) { time.value = Math.max(0, Math.min(1, fraction)); },
      begin(limit, audio, recording, tempo) {
        cap = limit;
        live = true;
        lights.begin(audio, recording, tempo, cap === K.encoreCap);
        parent.classList.add('cd-playing');
        time.value = 0;
        stage.clear();
        nextDrop = stage.clock + K.firstDrop;
        nextMove = stage.clock;
        refresh();
        say('주사위를 클릭하거나 숫자 키 1–{n}로 받아치세요.', { n: count });
        if (!animation) {
          last = bank = 0;
          animation = requestAnimationFrame(tick);
        }
      },
      stop(reason) {
        live = false;
        lights.stop();
        parent.classList.remove('cd-playing');
        start.hidden = true;
        stage.stop();
        if (reason === 'skip') score = K.minimum;
        if (reason === 'blank') say('꽝이 정착해 공연이 끝났습니다.');
        if (reason === 'skip') {
          receipt.textContent = '';
          say('공연을 건너뛰어 최저 점수로 결산합니다.');
        }
        if (reason === 'encore') say('객석에서 앵콜을 청합니다.');
        if (reason === 'time') say('곡이 끝나 공연을 마쳤습니다.');
        refresh();
        stage.render();
      },
      key(event) {
        if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
            /^(INPUT|SELECT|TEXTAREA)$/.test(event.target?.tagName) || !/^[1-9]$/.test(event.key)) return false;
        const index = Number(event.key) - 1;
        return index < count && boost(stage.dice.find(die => die.index === index));
      },
      dispose() {
        live = false;
        cancelAnimationFrame(animation);
        lights.dispose();
        stage.destroy();
      }
    };
  }
})(window.G = window.G || {});
