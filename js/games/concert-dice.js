/* 바닷길 공연 주사위. 무대의 시간과 음악은 공연을 여는 쪽에서 맡는다. */
(function (G) {
  'use strict';

  const game = G.Games = G.Games || {};
  const K = G.BALANCE.concertDice;
  const models = G.HarborDiceMeshes;
  const Stage = G.HarborDiceStage;
  const maxFans = K.encoreCap / K.cheerPer;

  function kind(part) {
    if (['bass', 'violin', 'ajaeng'].includes(part)) return 'bow';
    if (['percussion', 'djembe'].includes(part)) return 'drum';
    return 'strings';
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

  function choose(items) { return items[Math.floor(Math.random() * items.length)]; }
  function numberFace(model) { return choose(model.faces.filter(face => face.value)).value; }
  function audienceFor(score) { return Math.floor(score / K.cheerPer); }

  game.concertDice = { mount };

  function mount(parent, opts) {
    const state = opts.state;
    const strength = bandStrength(state, opts.players);
    const instruments = new Map(opts.players.map(x => [x.part, x.instrument.name]));
    const fame = G.Fame.get('so');
    const count = K.fame.filter(level => fame >= level).length || 1;
    const panel = document.createElement('div');
    panel.className = 'concert-dice';
    panel.innerHTML =
      '<div class="cd-hud"><div class="cd-scoreboard"><strong class="cd-score"></strong><span class="cd-fans"></span></div>' +
      '<div class="cd-faces" role="group" aria-label="' + G.T('공연 주사위') + '"></div>' +
      '<div class="cd-instruments" role="group" aria-label="' + G.T('악기') + '"><span>' + G.T('악기') + '</span></div>' +
      '<progress class="cd-time" value="0" max="1" aria-label="' + G.T('곡 진행률') + '"></progress></div>' +
      '<div class="cd-board"><div class="cd-floor"></div><div class="cd-air" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
      '<div class="cd-lanterns" aria-hidden="true"></div>' +
      '<div class="cd-rail cd-left"></div><div class="cd-rail cd-right"></div>' +
      '<canvas aria-hidden="true"></canvas><div class="cd-targets"></div></div>' +
      '<div class="cd-footer"><div class="cd-status" role="status"></div><div class="cd-audience"></div></div>';
    parent.appendChild(panel);
    G.UI.attachDialogArt(panel.querySelector('.cd-footer'), 'panel');
    const scoreEl = panel.querySelector('.cd-score');
    const fansEl = panel.querySelector('.cd-fans');
    const status = panel.querySelector('.cd-status');
    const instrumentList = panel.querySelector('.cd-instruments');
    const time = panel.querySelector('.cd-time');
    const faces = [];
    const audience = [];
    const instrumentButtons = new Map();
    let selected = opts.leadPart || instruments.keys().next().value;
    let score = K.minimum;
    let cap = K.firstCap;
    let sides = '6';
    let live = false;
    let remaining = 0;
    let saves = 0;
    let animation = 0;
    let last = 0;
    let bank = 0;
    const still = matchMedia('(prefers-reduced-motion: reduce)');

    for (const [part, name] of instruments) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'cd-instrument';
      button.textContent = G.T(name);
      button.addEventListener('click', () => { selected = part; refresh(); });
      instrumentButtons.set(part, button);
      instrumentList.appendChild(button);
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
      (type, power) => G.Audio.sfx(type === 'wall' ? 'concertWall' : 'concertFloor', undefined, Math.max(.18, power)),
      settle, boost, rescue);

    for (const [type, model] of Object.entries(models)) {
      const button = document.createElement('button');
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 48;
      canvas.setAttribute('aria-hidden', 'true');
      Stage.icon(canvas, model);
      const blanks = model.faces.filter(face => !face.value).length;
      button.type = 'button';
      button.className = 'cd-face';
      button.title = G.T('D{type} · 꽝 {blank}/{type}면', { type, blank: blanks });
      button.dataset.sides = type;
      button.append(canvas, 'D' + type);
      button.onclick = () => { sides = type; refresh(); };
      panel.querySelector('.cd-faces').appendChild(button);
      faces.push(button);
    }

    for (const [direction, name] of [[-1, '왼쪽 객석'], [0, '가운데 객석'], [1, '오른쪽 객석']]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'cd-throw cd-dialog-button';
      button.dataset.throw = direction;
      button.textContent = G.T(name);
      G.UI.attachDialogArt(button, 'button');
      button.onclick = () => {
        if (!live || remaining || score >= cap || !opts.canPlay()) return;
        remaining = count;
        const model = models[sides];
        stage.launch(model, Array.from({ length: count }, () => choose(model.faces).value), direction);
        say('붉은 !가 뜬 주사위는 바닥에 닿기 전에 받아치세요.');
        refresh();
      };
      panel.querySelector('.cd-audience').appendChild(button);
      audience.push(button);
    }

    function say(text, vars) { status.textContent = G.T(text, vars); }

    function refresh() {
      const fans = audienceFor(score);
      scoreEl.textContent = G.T('공연 점수 {score} / {cap}', { score: G.U.num(score), cap: G.U.num(cap) });
      fansEl.textContent = G.T('환호 관객 {n}명', { n: fans });
      panel.dataset.score = score;
      panel.dataset.cheering = fans;
      panel.dataset.saves = saves;
      parent.style.setProperty('--cd-heat', Math.min(1, fans / maxFans));
      stage.setCrowd(fans);
      for (const button of faces) {
        button.disabled = remaining > 0;
        button.setAttribute('aria-pressed', button.dataset.sides === sides);
      }
      for (const [part, button] of instrumentButtons) {
        button.disabled = remaining > 0;
        button.setAttribute('aria-pressed', part === selected);
      }
      for (const button of audience) button.disabled = !live || remaining > 0 || score >= cap;
    }

    function boost(die) {
      if (!live || !die || !die.target || !opts.canPlay()) return false;
      const instrument = K.instruments[kind(selected)];
      const rescueChance = Math.min(K.rescueMax, instrument[1] * strength);
      const value = die.value || (Math.random() < rescueChance ? numberFace(die.model) : 0);
      die.multiplier = 1 + instrument[0] * strength;
      stage.boost(die, value);
      G.Audio.sfx('concertTap');
      return true;
    }

    function rescue(die) {
      if (die.value || die.crowdChecked || !stage.crowd || !live || !opts.canPlay()) return false;
      die.crowdChecked = true;
      if (Math.random() >= K.cheerSave) return false;
      stage.rescue(die, numberFace(die.model));
      saves++;
      G.Audio.sfx('concertTap');
      say('관객이 손을 뻗어 주사위를 살렸습니다.');
      refresh();
      return true;
    }

    function settle(die) {
      if (!live || !opts.canPlay()) return;
      if (!die.value) {
        stage.burst(die.x, Stage.floor - die.y, '#f18970', 1, 0, -1, 'floor');
        opts.onBlank();
        return;
      }
      const before = audienceFor(score);
      const earned = Math.min(cap - score, Math.ceil(die.value * (die.multiplier || 1)) * K.perFace);
      score += earned;
      remaining--;
      if (earned) stage.label(die.x, Stage.floor - die.y - 45, '+' + G.U.num(earned), '#ffe1a0');
      if (audienceFor(score) > before) {
        G.Audio.sfx('cheer');
        if (!still.matches) {
          fansEl.getAnimations().forEach(effect => effect.cancel());
          fansEl.animate([{ opacity: .86 }, { opacity: 1, color: '#fff0ba', textShadow: '0 0 15px #efad4a' }, { opacity: 1 }],
            { duration: G.FX.concertDice.cheerFlash });
        }
      }
      if (!remaining) {
        if (score >= cap) say('최고 점수에 닿았습니다. 곡이 끝나면 결산합니다.');
        else say('객석을 눌러 주사위 {n}개를 던집니다. 공중에서 클릭하거나 숫자 키 1–5로 받아치세요.', { n: count });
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
      stage.render();
      animation = live || stage.labels.length || stage.particles.length || stage.waves.length ? requestAnimationFrame(tick) : 0;
    }

    refresh();
    say('음악이 시작되면 객석을 눌러 주사위를 던질 수 있습니다.');
    return {
      get score() { return score; },
      get fans() { return stage.crowd; },
      setTime(fraction) { time.value = Math.max(0, Math.min(1, fraction)); },
      begin(limit) {
        cap = limit;
        live = true;
        parent.classList.add('cd-playing');
        time.value = 0;
        stage.clear();
        refresh();
        say('객석을 눌러 주사위 {n}개를 던집니다. 공중에서 클릭하거나 숫자 키 1–5로 받아치세요.', { n: count });
        if (!animation) {
          last = bank = 0;
          animation = requestAnimationFrame(tick);
        }
      },
      stop(reason) {
        live = false;
        parent.classList.remove('cd-playing');
        remaining = 0;
        stage.stop();
        if (reason === 'skip') score = K.minimum;
        if (reason === 'blank') say('꽝이 정착해 공연이 끝났습니다.');
        if (reason === 'skip') say('공연을 건너뛰어 최저 점수로 결산합니다.');
        if (reason === 'encore') say('객석에서 앵콜을 청합니다.');
        if (reason === 'time') status.textContent = '';
        refresh();
        stage.render();
      },
      key(event) {
        if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
            /^(INPUT|SELECT|TEXTAREA)$/.test(event.target?.tagName) || !/^[1-5]$/.test(event.key)) return false;
        return boost(stage.dice[Number(event.key) - 1]);
      },
      dispose() {
        live = false;
        cancelAnimationFrame(animation);
        stage.destroy();
      }
    };
  }
})(window.G = window.G || {});
