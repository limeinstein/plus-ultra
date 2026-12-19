/* 보통 난이도 장기 QA. 브라우저에서 실제 게임 장면과 메뉴를 조작한다. */
(() => {
  'use strict';

  window.runSkilledVoyage = async ({ id, seed, profile, turns, pilot, resume }) => {
    const { Game, State, UI, R, U, Disc: D, Achieve: A } = G;
    const { city: C, sea: SEA, land: L, battle: B } = G.Scenes;
    const { harbor: H, inn: I, trade: T, shipyard: Y, gate: GT } = C.B;
    const s = () => Game.state;
    const city = () => G.CITY_DATA[s().loc.city];
    const date = () => U.dateNum(s().date);
    const is = name => Game.sceneName === name;
    const strip = value => String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    const dist = (a, b) => G.Geo.dist(a.lon, a.lat, b.lon, b.lat);
    const prior = resume?.progress;
    const records = prior?.records?.slice() || [], succession = prior?.succession?.slice() || [], notices = prior?.notices?.slice() || [];
    const messages = { ...prior?.messages }, actions = { ...prior?.actions }, attempted = { ...prior?.attempted };
    const rejected = new Map(), landTried = new Map(), visits = new Map(), attemptedAreas = new Set();
    const special = ['moai', 'rongorongo', 'lapita', 'nanmadol', 'lelu', 'kupe', 'mu', 'knossos', 'akrotiri',
      'timaeus', 'gibraltar', 'gadir', 'azoresridge', 'atlantis'];
    const chain = new Set(special);
    const directions = {
      1: ['마데이라', '라스팔마스', '아르긴', '베르데 곶', '엘미나', '상투메', '루안다', '케이프타운', '소팔라', '모잠비크', '몸바사', '고아', '코친', '말라카'],
      2: ['카디스', '말라가', '발렌시아', '바르셀로나', '마르세유', '제노바', '나폴리', '팔레르모', '메시나', '간디아', '아테네', '로도스', '알렉산드리아', '카디스', '리스본', '폰타델가다'],
      3: ['동래', '부산포', '나가사키', '하카타', '사카이', '교토', '나하', '취안저우', '마카오', '마닐라', '테르나테', '암보이나', '괌', '난마돌', '코스라에', '타히티', '라파누이'],
      4: ['카스카이스', '포르투', '보르도', '낭트', '브리스틀', '런던', '암스테르담', '리스본', '마데이라', '라스팔마스', '엘미나', '고아', '말라카', '마카오', '나가사키'],
      5: ['겔리볼루', '살로니카', '아테네', '간디아', '로도스', '알렉산드리아', '트리폴리', '튀니스', '알제', '말라가', '카디스', '리스본', '브리스틀', '런던']
    };
    let intent = {}, timer, routeIndex = 0, timedOut = prior?.timedOut || 0, idleDays = prior?.idleDays || 0, stuck = '';
    let first100k = prior?.first100k || null, firstShip = prior?.firstShip || null, firstGun = prior?.firstGun || null;
    let peakGold = prior?.peakGold || 0, peakFame = prior?.peakFame || 0, maxLairsAt4 = prior?.maxLairsAt4 || 0;
    let maxExplorationAt2 = prior?.maxExplorationAt2 || 0, tradePlan = null, calendarFailure = null;
    const channel = new MessageChannel();
    const queue = [];
    channel.port1.onmessage = () => queue.shift()?.();
    const yieldTask = () => new Promise(resolve => { queue.push(resolve); channel.port2.postMessage(null); });
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    function hit(name) { actions[name] = (actions[name] || 0) + 1; }
    function log(value) {
      const line = strip(value).slice(0, 220);
      if (!line) return;
      if (messages[line] || Object.keys(messages).length < 850) messages[line] = (messages[line] || 0) + 1;
    }
    function attempt(name, detail) {
      const list = attempted[name] || (attempted[name] = []);
      if (list.length < 90) list.push({ date: date(), detail });
    }
    function observe() {
      if (!s()?.player) return;
      const wealth = A.wealth(), fame = G.Fame.get(), exploration = G.Fame.get('ex');
      peakGold = Math.max(peakGold, wealth);
      peakFame = Math.max(peakFame, fame);
      if (s().day <= 2 * 365) maxExplorationAt2 = Math.max(maxExplorationAt2, exploration);
      if (s().day <= 4 * 365) maxLairsAt4 = Math.max(maxLairsAt4, G.Lair.heldCount());
      if (!first100k && exploration >= 100000) first100k = { date: date(), days: s().day };
      if (!firstShip && s().fleet.ships.some(sh => sh.type === 'lcarrack')) firstShip = date();
      if (!firstGun && s().fleet.ships.some(sh => sh.guns.type === 'carronade')) firstGun = date();
    }
    function sample() {
      observe();
      const p = s().player, f = s().fleet, stats = s().stats;
      return { date: date(), day: s().day, scene: Game.sceneName, city: city()?.name ?? null, generation: p.generation,
        gold: Math.round(A.wealth()), fame: G.Fame.get(), exploration: G.Fame.get('ex'), crew: f.crew,
        ships: f.ships.map(sh => [G.SHIP[sh.type]?.name, G.CANNON[sh.guns.type]?.name, sh.guns.n]),
        found: stats.found, trades: stats.trades, profit: Math.round(stats.profit || 0), battles: stats.battles,
        wins: stats.wins, lairs: G.Lair.heldCount(), award: Object.keys(s().achv || {}).length,
        bestAllies: G.Rel.portProgress().best };
    }
    async function report(stage, save = false) {
      const saveReady = save && !B.saveBlocked();
      await window.qaRecord({ stage, now: sample(), actions, records: records.slice(-8), saveReady }, saveReady ? State.serialize() : null);
    }
    const available = list => (list || []).map((v, i) => typeof v === 'string' ? { value: i, label: v } : v)
      .filter(v => v && !v.dis && !v.disabled);
    const find = (list, expression) => list.find(v => expression.test(strip(v.label)));
    const questions = new Map();
    let lastQuestionDay = -1;
    async function repeated(label) {
      if (lastQuestionDay !== s()?.day) { questions.clear(); lastQuestionDay = s()?.day; }
      const count = (questions.get(label) || 0) + 1;
      questions.set(label, count);
      if (count > 2) await yieldTask();
      if (count === 8) log('같은 질문 반복 ' + label);
      return count >= 8;
    }

    UI.say = async text => {
      if (/찾았|발견|명성|모자라|없습니다|막혔|전멸|소굴|카노레이드|거절|기한/.test(strip(text))) log(text);
    };
    UI.talk = async lines => { for (const line of lines) await UI.say(line[1]); };
    UI.alert = async text => log(text);
    UI.toast = text => {
      if (/유행|발견|업적|모자라|막혔|전멸|도달|소굴|동맹|작위|한 해뿐|마지막 항해/.test(strip(text))) log(text);
      if (/유행|업적|완공|작위/.test(strip(text)) && notices.length < 220) notices.push({ date: date(), text: strip(text).slice(0, 220) });
    };
    UI.fade = async fn => fn?.();
    UI.prompt = async (_title, initial) => initial;
    UI.confirm = async text => !/항복|포기|은퇴|해고|버리겠|노예|짐을 내던/.test(strip(text));
    UI.number = async opt => {
      const title = strip(opt.title);
      let value = null;
      if (title === '출항 준비') value = intent.supply;
      else if (title === '허드렛일') value = intent.work;
      else if (title === '숙박') value = intent.nights;
      else if (/탑재 수/.test(title)) value = intent.guns;
      else if (/출자/.test(title)) value = intent.invest;
      else if (/기술 투자/.test(title)) value = intent.tech;
      else if (/^선원을 모은다/.test(title)) value = intent.crew;
      else if (/구입/.test(title)) value = intent.qty;
      else if (/매각/.test(title)) value = intent.sellQty ?? opt.max;
      return value == null ? (intent.numberDefault ? opt.value : null) : Math.min(opt.max, Math.max(opt.min, value));
    };
    UI.choose = async (title, list, opt) => {
      const values = available(list), label = strip(title);
      if (await repeated(label)) return null;
      if (/가문의 항해를 이어/.test(label)) return values.find(v => v.value === 'kin')?.value ?? values[0]?.value;
      if (/뒤를 이을|에 쓸 목재/.test(label)) return values[0]?.value;
      if (/구입 아이템 선택/.test(label) && intent.collect) {
        const selected = values.find(v => intent.collect.has(v.value) && !A.itemEver()[v.value] &&
          Number(strip(v.right).match(/\d[\d,]*/)?.[0]?.replace(/,/g, '')) <= s().player.gold * 0.1);
        if (selected) intent.collect.delete(selected.value);
        return selected?.value;
      }
      if (/현장 단서|발견 기록 대조|탐험 단서를 수소문/.test(label)) return values.find(v => v.value === intent.study)?.value;
      if (/개조할 배|기함으로/.test(label)) return values.find(v => v.value === intent.shipIndex)?.value;
      if (/대포 종류/.test(label)) return values.find(v => v.value === intent.gun)?.value;
      if (/개조/.test(label) && intent.gun) {
        if (intent.refitSelected) return null;
        intent.refitSelected = true;
        return values.find(v => v.value === 'gun')?.value;
      }
      if (/수리/.test(label)) return values.find(v => v.value === -1)?.value ?? values[0]?.value;
      if (intent.choose) return intent.choose(label, values);
      return opt?.cancel === false ? values[0]?.value : null;
    };
    UI.ask = async (text, list) => {
      const values = available(list), label = strip(text);
      const option = expression => find(values, expression);
      if (await repeated(label)) return option(/그만|포기|닫|지나|거절|물러|아니|떠나/)?.value ?? null;
      if (intent.ask) {
        const result = intent.ask(label, values);
        if (result !== undefined) return result;
      }
      if (intent.work && /일손|품삯|궁핍/.test(label)) return values.find(v => v.value === -1)?.value ?? 0;
      if (/성문에 도착했습니다/.test(label) && is('land')) {
        const base = G.CITY_DATA[s().loc.base?.city];
        return base && label.startsWith(base.name + ' ') ? 1 : 0;
      }
      if (/출발 지점까지/.test(label)) return option(/^돌아간다/)?.value;
      if (/바로 출항|출항하겠|탐험을 떠납/.test(label)) return values.find(v => v.value === true)?.value ?? option(/출항한다|떠난다/)?.value;
      if (/상륙해서 탐험/.test(label)) return !!intent.landfall;
      if (/전투|해적|함대/.test(label) && option(/싸운다|도망|피한다/)) {
        const armed = s().fleet.ships.reduce((sum, sh) => sum + sh.guns.n, 0);
        return (armed >= 28 ? option(/싸운다|맞서/) : option(/사정/))?.value ?? option(/도망|피한다|통행료/)?.value ?? values[0]?.value;
      }
      return (option(/입항한다|항구에 들어간다|발견물을 발표|성인 친족|현장을 조사|상륙한다/) ||
        option(/거절|지나친다|지켜본다|먹인다|대접|치료|수리|쉬어|알겠|받는다|진행|계속|확인|출발/) ||
        option(/그만|물러|나중|아니|사양|돌아|닫/) || values[0])?.value;
    };

    const realWindow = UI.window;
    UI.window = function (opt) {
      const win = realWindow.call(this, opt);
      const title = strip(opt.title);
      queueMicrotask(() => {
        if (/^구입 —/.test(title) && intent.good) {
          const row = win.content.querySelector(`tr[data-id="${intent.good}"]`);
          intent.good = null;
          if (row) row.click(); else win.close(null);
        } else if (/^매각 —/.test(title) && intent.sell && !intent.soldParcel) {
          if (intent.sell === 'all') win.close('all');
          else {
            const row = win.content.querySelector(`tr[data-id="${intent.sell}"]`);
            if (row) { intent.soldParcel = true; row.click(); }
          }
        } else if (/^배 구입/.test(title) && intent.ship && !intent.shipSelected) {
          const card = win.content.querySelector(`.shipcard[data-id="${intent.ship}"]`);
          intent.shipSelected = true;
          if (card) card.click(); else win.close(null);
        } else if (/출자·도시 사업/.test(title) && intent.invest && !intent.invested) {
          intent.invested = true;
          win.close('put');
        }
      });
      return win;
    };
    const button = (root, pattern) => [...(root?.querySelectorAll('button') || [])]
      .find(b => !b.disabled && !b.hidden && pattern.test(strip(b.textContent || b.title)));
    function solveSphinx(modal) {
      const equation = modal.querySelector('.sphinx-q .eq');
      if (!equation) return false;
      const expression = equation.textContent.replace(/\s/g, '').replace(/−/g, '-').replace(/t/g, 'x');
      const [left, value] = expression.split('=');
      const product = left.match(/^x\(x\+(-?\d+)\)$/);
      const pieces = [...left.matchAll(/([+-]?)(\d*)(x²|x)?/g)].filter(piece => piece[0]);
      const coefficient = symbol => pieces.filter(piece => (piece[3] || '') === symbol)
        .reduce((sum, piece) => sum + (piece[1] === '-' ? -1 : 1) * Number(piece[2] || 1), 0);
      const [a, b, c] = product ? [1, Number(product[1]), -Number(value)] : [coefficient('x²'), coefficient('x'), coefficient('') - Number(value)];
      const discriminant = b * b - 4 * a * c;
      if (!a || !Number.isFinite(discriminant) || discriminant < 0) return false;
      const roots = [(-b - Math.sqrt(discriminant)) / (2 * a), (-b + Math.sqrt(discriminant)) / (2 * a)].sort((x, y) => x - y);
      const choices = [...modal.querySelectorAll('.sphinx-ch button:not([disabled])')];
      const answer = choices.find(choice => {
        const label = choice.textContent.replace(/^\d+\.\s*/, '').replace(/−/g, '-');
        if (/\(\?/.test(label)) return false;
        const numbers = [...label.matchAll(/(-?\d+)(?:\/(\d+))?/g)].map(match => Number(match[1]) / Number(match[2] || 1)).sort((x, y) => x - y);
        const wanted = /^x\s*=/.test(label) ? roots : [roots.find(root => root > 0)];
        return numbers.length === wanted.length && numbers.every((number, index) => Math.abs(number - wanted[index]) < 1e-8);
      });
      if (answer) { hit('스핑크스 정답 선택'); answer.click(); }
      return true;
    }
    function domTick() {
      const era = document.querySelector('.era-end');
      if (era) {
        era.querySelector('.ee-skip:not([hidden])')?.click();
        era.querySelector('.ee-next:not([hidden])')?.click();
      }
      const modal = [...document.querySelectorAll('.modal-back')].at(-1);
      if (!modal) return;
      if (solveSphinx(modal)) return;
      if (intent.mount) {
        const card = modal.querySelector(`.of-card[data-id="${intent.mount}"]`) || modal.querySelector('.of-card[data-id="walk"]');
        if (card) { card.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); return; }
      }
      const footer = modal.querySelector('.foot') || modal;
      if (intent.ship) {
        const buy = button(footer, /이 배를 산다/);
        if (buy) { buy.click(); return; }
      }
      if (intent.good && modal.querySelector(`tr[data-id="${intent.good}"]`)) return;
      const close = button(footer, /타이틀로|건너뛰|고른 사람을 남긴다|돌아간다|다른 배를 본다|닫|포기|물러난다|확인|그만|마친다|계속|나간다/) ||
        modal.querySelector('.title .x');
      close?.click();
    }
    async function perform(fn, options = {}, timeout = 9000) {
      let done = false, answer, problem;
      const previous = intent;
      intent = options;
      Promise.resolve().then(fn).then(value => { answer = value; done = true; }, error => { problem = error; done = true; });
      const until = performance.now() + timeout;
      while (!done && performance.now() < until) {
        domTick();
        await wait(10);
      }
      intent = previous;
      if (problem) throw problem;
      if (!done) {
        timedOut++;
        log(document.querySelector('.modal-back:last-child')?.innerText);
      }
      return answer;
    }
    async function settle() {
      for (let i = 0; i < 160 && (UI.busy() || (is('city') && C.isBusy())); i++) { domTick(); await wait(10); }
    }
    async function building(kind, fn, options, timeout) {
      if (!is('city') || s().life?.end || G.EraEnd.over(s())) return;
      if (C.current()?.kind !== kind) {
        if (C.current()) await perform(() => C.leave());
        await perform(() => C.visit(kind));
      }
      if (is('city') && C.current()?.kind === kind) return perform(fn, options, timeout);
    }

    async function trainGraphics() {
      U.rng = U.makeRng(seed);
      G.Town.available = () => false;
      C.preloadImages = async () => {};
      Game.prewarmCity = () => {};
      Game.launch = async (_message, openScene) => openScene();
      await Game.ensureGeo();
      G.WorldRenderer.prototype.draw = () => {};
      if (G.Ship3D) G.Ship3D.draw = () => true;
      if (G.TerrainArt) G.TerrainArt.draw = () => {};
      for (const key of ['overlay', 'scene']) {
        const ctx = document.getElementById(key)?.getContext('2d');
        if (ctx) for (const method of ['drawImage', 'fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText']) ctx[method] = () => {};
      }
      B.headless = true;
      B.noRender = true;
      if (G.Reel) G.Reel.prefetch = () => {};
      G.Scenes.discoveryCard = async () => {};
      G.Scenes.discoveryReveal = async () => false;
    }
    await trainGraphics();
    const nation = G.NATIONS[profile.nation], languages = [];
    languages[nation.lang] = 3;
    if (nation.lang2 != null) languages[nation.lang2] = 1;
    const startingJob = G.JOBS.find(row => row.id === profile.job);
    const captain = resume ? State.deserialize(resume.save) : State.newGame({ name: '시험 제독 ' + id, nation: profile.nation, job: profile.job, age: 20 + id,
      g: profile.sex, birth: { m: 4, d: 12 }, st: { str: 60, int: 65, mar: 62, cha: 61 }, sk: { ...startingJob.skills },
      lg: languages, diff: 'normal', byNation: true });
    Game.state = captain;
    State.markIntroSeen();
    captain.flags.prologue = true;
    Object.assign(captain.settings, { res: 0.35, autosave: false, sound: 0, music: 0, portAsk: 'ask' });
    timer = setInterval(domTick, 90);

    const ports = () => G.CITY_DATA.filter(c => c?.port && R.cityExists(c) && !C.entryCheck(c) && R.facilities(c).harbor);
    const closest = (origin, list = ports()) => list.slice().sort((a, b) => dist(origin, a) - dist(origin, b));
    const rejectKey = (from, next) => `${from?.id ?? 'sea'}:${next.id}`;
    const canRetry = (from, next) => (rejected.get(rejectKey(from, next)) ?? -1) < s().day;
    const dock = c => ({ lon: c.dock?.[1] ?? c.lon, lat: c.dock?.[0] ?? c.lat });
    function seaPoint(d) {
      if (!d) return null;
      if (G.Geo.isSea(d.lon, d.lat, 0.08)) return { lon: d.lon, lat: d.lat };
      for (let radius = 0.13; radius < Math.max(1, d.r || 0); radius += 0.13) {
        for (let n = 0; n < 16; n++) {
          const lon = d.lon + Math.cos(n * Math.PI / 8) * radius, lat = d.lat + Math.sin(n * Math.PI / 8) * radius;
          if (G.Geo.isSea(lon, lat, 0.08)) return { lon, lat };
        }
      }
      return null;
    }

    function aimBattle() {
      const b = B.runtime();
      if (!b || b.over || b.busy) return;
      const ours = b.ships.filter(sh => sh.side === 'me' && sh.alive);
      const enemy = b.ships.filter(sh => sh.side === 'en' && sh.alive);
      const force = list => list.reduce((sum, sh) => sum + sh.hp + sh.crew * 0.6 + sh.guns.n * 6, 0);
      if (force(ours) < force(enemy) * 0.52) { b.retreat = true; return; }
      b.mode = 'free';
      for (const sh of ours) {
        if (sh.target?.alive) continue;
        sh.target = enemy.slice().sort((a, z) => Math.hypot(a.x - sh.x, a.y - sh.y) - Math.hypot(z.x - sh.x, z.y - sh.y))[0];
        sh.moveTo = null;
      }
    }
    async function sail(point, dest, hunt = false) {
      const day = s().day;
      let last = null, repeated = 0, battle = null, wins = 0;
      const maxDays = dest ? Math.max(28, Math.ceil(dist(s().loc, point) * 4 + 20)) : 90;
      const until = performance.now() + 12500;
      let needsCourse = true, frames = 0;
      while ((is('sea') || is('battle')) && !G.EraEnd.over(s()) && performance.now() < until && s().day - day <= maxDays && frames < 18000) {
        if (is('battle')) {
          const state = B.runtime();
          if (!battle && state?.npc) {
            battle = state.npc; wins = s().stats.wins;
            B.speed(3);
            B.pause(false);
          }
          for (let n = 0; n < 18 && is('battle') && !UI.busy(); n++) { aimBattle(); B.update(0.18); }
          needsCourse = true;
        } else {
          if (battle) {
            attempt('해전', { name: battle.cap?.name ?? battle.kind, zone: battle.fightZone ?? battle.zone,
              result: s().stats.wins > wins ? '승리' : '미승리', chief: !!battle.lairChief });
            battle = null;
          }
          const sea = SEA.runtime();
          if (!sea) break;
          if (!sea.busy && !UI.busy() && !sea.pendingPort) {
            if (dest && SEA.portNear()?.id === dest.id && (sea.paused || dist(s().loc, point) < 0.35)) {
              await perform(() => SEA.enterPort(), {}, 4000);
              if (!is('city')) return '입항 거절';
              break;
            }
            if (!dest && !hunt && dist(s().loc, point) < 0.31) { SEA.halt(); return '해역 도달'; }
            const armed = s().fleet.ships.reduce((sum, sh) => sum + sh.guns.n, 0);
            const quarry = armed >= 28 && (hunt || id === 1 || id === 5) && sea.npcs.find(n => n.kind === 'pirate' && (n.lairChief || n.cap) &&
              !n.fled && !sea.chase && !(G.Lair.st()?.kills[n.zone] || []).includes(n.cap?.id) && dist(s().loc, n) <= 3.6);
            if (quarry) { SEA.chase(quarry); needsCourse = false; }
            else if (needsCourse || (!sea.chase && (sea.paused || !sea.target))) {
              if (last && dist(s().loc, last) < 0.14) repeated++; else repeated = 0;
              if (repeated > 3) return '항로 정체';
              last = { lon: s().loc.lon, lat: s().loc.lat };
              const aim = hunt && dist(s().loc, point) < 0.55 ? { lon: point.lon + (repeated % 2 ? -0.65 : 0.65), lat: point.lat + 0.2 } : point;
              if (dest) await SEA.goCity(dest.id);
              else await SEA.setTarget(aim.lon, aim.lat, null);
              needsCourse = false;
            }
          }
          sea.speed = 4;
          for (let n = 0; n < 14 && is('sea') && !sea.busy && !UI.busy(); n++) {
            SEA.update(0.22);
            if (sea.pendingPort || sea.paused || (!dest && !hunt && dist(s().loc, point) < 0.31)) break;
          }
          if (hunt && s().day - day >= 12) return '수색 종료';
          if (dest && !sea.busy && sea.paused && dist(s().loc, point) < 0.85 && !s().known.includes(dest.id)) return '미발견 항구';
        }
        frames += 14;
        if (UI.busy()) domTick();
        if (frames % 140 === 0) observe();
        if (frames % 56 === 0 || UI.busy() || (is('sea') && SEA.runtime()?.busy)) await yieldTask();
      }
      if (battle) attempt('해전', { name: battle.cap?.name ?? battle.kind, result: '전투 중단', chief: !!battle.lairChief });
      return is('city') ? (city()?.id === dest?.id ? '입항' : '다른 항구') : `미도착 (${Game.sceneName})`;
    }
    async function depart(c, days) {
      hit('출항 준비');
      if (days >= 43 && G.Plan.limes() < 6 && R.facilities(c).market && s().player.gold >= 1800) {
        let limePicked = false;
        await building('market', () => C.B.market.buy(c), { qty: 12, choose: (_label, values) => {
          if (limePicked) return null;
          limePicked = true;
          return find(values, /라임 절임/)?.value;
        } });
      }
      await building('harbor', () => H.prep(c), { supply: Math.max(10, days) });
      if (is('city') && s().player.gold > 180 && days > 15) {
        await building('harbor', () => H.prep(c), { supply: 12 });
      }
      return is('sea');
    }
    async function travel(c, next, waypoint = null, hunt = false) {
      const point = waypoint || dock(next);
      const before = sample();
      if (c && !await depart(c, Math.min(140, Math.ceil(dist(dock(c), point) * 2.4 + (hunt ? 40 : 23))))) return '출항 불가';
      if (!is('sea') && !is('battle')) return Game.sceneName;
      const result = await sail(point, waypoint ? null : next, hunt);
      records.push({ from: c?.name ?? '바다', target: next?.name ?? waypoint?.name, result, before, after: sample() });
      if (!waypoint && result !== '입항') rejected.set(rejectKey(c, next), s().day + 120);
      return result;
    }

    async function walkTo(point, limit = 40, radius = 0.22) {
      if (!is('land')) return false;
      if (dist(s().loc, point) < radius) return true;
      L.routeTo(point.lon, point.lat);
      if (!L.runtime().path) return false;
      L.setSpeed(4);
      const until = performance.now() + 8500, day0 = s().day;
      let resets = 0, frame = 0;
      while (is('land') && performance.now() < until && s().day - day0 < limit && frame < 12000) {
        const land = L.runtime();
        if (dist(s().loc, point) < radius && !land.busy) { land.paused = true; return true; }
        if (UI.busy()) domTick();
        else if (!land.busy) for (let i = 0; i < 18 && !land.busy && !UI.busy(); i++) {
          L.update(0.17);
          if (land.paused || dist(s().loc, point) < radius) break;
        }
        if (!land.busy && land.paused && dist(s().loc, point) >= radius) {
          if (++resets > 3) break;
          L.routeTo(point.lon, point.lat);
          if (!land.path) break;
        }
        frame += 18;
        await yieldTask();
      }
      return is('land') && dist(s().loc, point) < radius;
    }
    async function returnLand() {
      if (!is('land')) return;
      const base = s().loc.base;
      const back = button(document.querySelector('.land-bar'), /출발지 복귀|도시 복귀|배에 승선|돌아가기/);
      if (!base || !back) return;
      back.click();
      await yieldTask();
      if (!is('land')) return;
      const [lon, lat] = L.landPoint(base.lon, base.lat);
      // 하구의 성문은 도시 좌표에서 벗어나 있다. 발견 탐색 반경에서 멈추면 복귀 범위 밖일 수 있다.
      await walkTo({ lon, lat }, 70, 0.01);
      for (let i = 0; i < 16 && is('land') && L.runtime()?.busy; i++) { domTick(); await wait(25); }
      if (is('land')) back.click();
      for (let i = 0; i < 20 && is('land'); i++) { domTick(); await wait(20); }
      if (is('land')) attempt('육상 귀환 실패', { loc: s().loc, busy: L.runtime()?.busy, ui: UI.busy(), button: back.title });
    }
    async function explore(c, goals) {
      if (!goals.length || s().fleet.crew < 5 || s().player.gold < 800) return;
      hit('육상 원정');
      await building('gate', () => GT.explore(c), { mount: 'walk' });
      if (!is('land')) return;
      for (const d of goals) {
        if (!is('land') || s().fleet.fatigue >= 62) break;
        const [lon, lat] = L.landPoint(d.lon, d.lat);
        if (dist(s().loc, { lon, lat }) > 1.8 && id === 3 && c.name === '한양') continue;
        const reached = await walkTo({ lon, lat });
        if (reached && !D.foundByMe(d.id)) {
          for (let n = 0; n < 3 && is('land') && !D.foundByMe(d.id) && s().fleet.fatigue < 68; n++) await perform(() => L.runDay());
        }
        landTried.set(d.id, s().day + (reached ? 180 : 400));
        attempt('육상 발견', { id: d.id, name: d.name, reached, found: D.foundByMe(d.id) });
        observe();
      }
      await returnLand();
      await settle();
    }

    function discoveryRoutes(c) {
      const eligible = G.DISCOVERIES.filter(d => !D.foundByMe(d.id) && D.built(d) && D.available(d) && D.needMet(d) &&
        (landTried.get(d.id) || -1) < s().day);
      const local = eligible.filter(d => d.how === 'land' && dist(c, d) < (s().day < 750 ? 3.2 : 5.4));
      const merit = d => (chain.has(d.id) ? 10000 : 0) + (d.gold || 0) / 60 + (d.fame || 0) - dist(c, d) * 240;
      return { local: local.sort((a, b) => merit(b) - merit(a)).slice(0, 4), eligible };
    }

    async function refit(c) {
      if (!R.facilities(c).shipyard || s().player.gold < 7000) return;
      const big = G.SHIP.lcarrack;
      const cannon = G.CANNON.carronade;
      const fleet = s().fleet.ships;
      if (fleet.length < (id === 4 ? 5 : 4)) {
        const preferred = big && Y.types(c).includes(big.id) && !Y.locked(c, big.id) ? big.id :
          Y.types(c).filter(key => !Y.locked(c, key) && Y.priceOf(c, key) < s().player.gold * 0.56)
            .sort((a, b) => G.SHIP[b].cap - G.SHIP[a].cap)[0];
        if (preferred && Y.priceOf(c, preferred) < s().player.gold * 0.66 && (preferred === big?.id || fleet.length < 2 || s().day > 500)) {
          const count = fleet.length;
          await building('shipyard', () => Y.buy(c), { ship: preferred }, 5500);
          attempt('조선', { city: c.name, ship: G.SHIP[preferred].name, bought: fleet.length > count });
        } else if (id === 1 || id === 5) {
          attempt('대형 카락', { city: c.name, price: big ? Y.priceOf(c, big.id) : null, gold: Math.round(s().player.gold), lock: big ? Y.locked(c, big.id) : null });
        }
      }
      if (!cannon || id === 4 || s().player.gold < (id === 5 ? 12500 : 27000)) return;
      if (!Y.gunOk(c, cannon) && s().player.gold > 43000 && (G.Ships.tech(c) < cannon.lv)) {
        await building('shipyard', () => Y.invest(c), { tech: Math.min(35, Math.floor(s().player.gold / 5000)), numberDefault: true });
      }
      const selectedGun = Y.gunOk(c, cannon) ? cannon : id === 5 ? G.CANNONS.filter(gun => Y.gunOk(c, gun) && gun.price <= 400)
        .sort((a, b) => b.dmg - a.dmg)[0] : null;
      if (selectedGun) {
        const index = fleet.findIndex(sh => !sh.loan && sh.ports >= 12 && sh.guns.type !== cannon.id &&
          (sh.guns.type !== selectedGun.id || sh.guns.n < sh.ports * 0.7));
        if (index >= 0) {
          const sh = fleet[index];
          await building('shipyard', () => Y.refit(c), { shipIndex: index, gun: selectedGun.id,
            guns: Math.min(sh.ports, Math.floor((s().player.gold - (selectedGun === cannon ? 12000 : 6200)) / Math.max(selectedGun.price || 1, 180))),
            choose: (_label, values) => values.find(v => v.value === 'gun')?.value });
          attempt('대포 장착', { city: c.name, ship: G.SHIP[sh.type].name, gun: selectedGun.name, installed: sh.guns.type === selectedGun.id ? sh.guns.n : 0 });
        }
      }
      observe();
    }

    function tradePick(c, targets) {
      if (!R.facilities(c).trade || !s().fleet.ships.length) return null;
      const reserve = Math.max(1400, s().fleet.crew * 12);
      const hold = Math.floor(R.free() - Math.max(35, R.dailyUse() * 46));
      if (hold < 2 || s().player.gold < reserve + 150) return null;
      let best = null;
      const origin = R.cityGoods(c).filter(g => !G.Slave.is(g) && R.supply(c, g) >= 2 && !G.Sakoku?.tradeBlock(c, g, 'buy'));
      for (const dest of targets) {
        if (!R.facilities(dest).trade || G.Rel.embargo(dest)) continue;
        for (const good of origin) {
          const cost = T.buyP(c, good), sale = T.sellP(dest, good);
          if (G.Sakoku?.tradeBlock(dest, good, 'sell')) continue;
          const qty = Math.floor(Math.min(hold, R.supply(c, good), (s().player.gold - reserve) / Math.max(cost, 1)));
          const profit = (sale * (qty > 130 ? 0.82 : 0.93) - cost) * qty;
          const ratio = sale / Math.max(cost, 1);
          const score = profit / (10 + dist(c, dest)) + (ratio >= 1.45 && c.region === dest.region ? 12 : 0);
          if (qty >= 2 && profit > 55 && (!best || score > best.score)) best = { dest, good, qty, score, cost, sale, profit };
        }
      }
      return best;
    }
    function fadPick(c, firstPort) {
      if (id !== 4 || !R.facilities(c).trade || s().player.gold < 1800) return null;
      const budget = Math.min(s().player.gold - 1300, s().player.gold * 0.48);
      const free = Math.floor(R.free() - Math.max(30, R.dailyUse() * 45));
      const local = closest(c, ports()).filter(p => p.id !== c.id && R.facilities(p).trade && canRetry(c, p) && dist(c, p) < 13);
      const options = [];
      for (const good of R.cityGoods(c)) {
        if (G.Slave.is(good) || G.GOOD[good]?.life || G.Fad.at(c, good)) continue;
        const cost = T.buyP(c, good);
        const qty = Math.min(free, Math.floor(R.supply(c, good)), Math.floor(budget / Math.max(cost, 1)));
        if (qty < 10) continue;
        for (const region of new Set(local.map(p => p.region))) {
          const route = [];
          let prev = c;
          while (route.length < 3) {
            const dest = closest(prev, local.filter(p => p.region === region && !route.includes(p) && T.sellP(p, good) >= cost * 1.42))[0];
            if (!dest || dist(prev, dest) > 8) break;
            route.push(dest);
            prev = dest;
          }
          if (route.length < 3 || dist(firstPort, route[0]) > 12) continue;
          options.push({ dest: route[0], route: [...route.slice(1), route[1]], good, qty, cost,
            score: qty * (T.sellP(route[2], good) - cost) / (1 + dist(c, route[0])) });
        }
      }
      return options.sort((a, b) => b.score - a.score)[0];
    }
    async function tradeHere(c) {
      if (!R.facilities(c).trade) return;
      if (R.cargoQty() && (!tradePlan || tradePlan.dest.id === c.id || tradePlan.abandoned)) {
        const before = s().stats.profit || 0;
        if (tradePlan?.route?.length && !tradePlan.abandoned && s().fleet.cargo[tradePlan.good]) {
          const { good, route } = tradePlan;
          const qty = s().fleet.cargo[good].q;
          const hadFad = G.Fad.at(c, good);
          await building('trade', () => T.sell(c), { sell: good, sellQty: hadFad ? qty : Math.min(qty, 2) });
          attempt('유행 조성 매각', { city: c.name, good: G.GOOD[good].name, remaining: s().fleet.cargo[good]?.q || 0,
            profit: Math.round((s().stats.profit || 0) - before), progress: G.Fad.progress(c, good), started: !!G.Fad.at(c, good) });
          if (s().fleet.cargo[good]) {
            tradePlan.dest = route.shift();
            return;
          }
        }
        await building('trade', () => T.sell(c), { sell: 'all' });
        attemptedAreas.add(G.TradeKing.continent(c));
        attempt('매각', { city: c.name, zone: G.TradeKing.continent(c), profit: Math.round((s().stats.profit || 0) - before), planned: tradePlan?.good });
        tradePlan = null;
      }
      if ((id === 4 || s().player.gold >= 180000) && s().player.gold >= 12500 && R.investLv(c.id) < 3) {
        const investment = Math.min(Math.floor(s().player.gold * 0.18), R.investNext(c.id) || 0);
        if (investment >= 1000) {
          const previous = s().player.gold;
          await building('trade', () => T.invest(c), { invest: investment });
          attempt('투자', { city: c.name, spent: Math.round(previous - s().player.gold), level: R.investLv(c.id) });
        }
      }
    }
    async function collectAndRecruit(c) {
      if (R.facilities(c).market && s().player.gold > 4300) {
        const known = A.itemEver();
        const wanted = new Set([...A.itemCollectionPool('jewel'), ...A.itemCollectionPool('medicine')].filter(key => !known[key]));
        const picks = C.B.market.stock(c).filter(it => wanted.has(it.id));
        if (picks.length) {
          await building('market', () => C.B.market.buy(c), { collect: wanted, qty: 1 }, 6500);
          attempt('시장 수집', { city: c.name, candidates: picks.map(it => it.id), acquired: picks.filter(it => A.itemEver()[it.id] != null).map(it => it.id) });
        }
      }
      if (R.facilities(c).tavern && s().player.gold > 12500 && s().mates.length < 3) {
        const candidates = C.B.tavern.candidates(c).filter(m => m.fame <= G.Fame.get());
        const preferred = new Set(G.ACHIEVEMENTS.flatMap(a => a.crew || []));
        const score = m => (preferred.has(m.id) ? 22 : 0) + (m.sk?.nav || 0) * 5 + (m.sk?.gun || 0) * 5 +
          (m.sk?.hist || 0) * 4 + (m.sk?.acct || 0) * 3;
        const mate = candidates.sort((a, b) => score(b) - score(a))[0];
        if (mate) {
          let choseHire = false;
          await building('tavern', () => C.B.tavern.talkMate(c, mate), { ask: (label, values) => {
            if (!/무슨 용건/.test(label)) return undefined;
            if (choseHire) return null;
            choseHire = true;
            return values.find(v => v.value === 'hire')?.value;
          } });
          attempt('동료 영입', { city: c.name, name: mate.name, joined: s().mates.some(m => m.id === mate.id) });
        }
      }
    }

    function routeGoal(c, allowed) {
      const names = directions[id];
      let goal = null;
      while (routeIndex < names.length) {
        const name = names[routeIndex];
        goal = allowed.find(port => port.name === name);
        if (goal && goal.id !== c.id) break;
        routeIndex++;
      }
      return goal;
    }
    function portPlan(c) {
      const allowed = ports();
      const adjacent = closest(c, allowed).filter(p => p.id !== c.id && canRetry(c, p));
      const goal = routeGoal(c, allowed);
      if (goal && dist(c, goal) <= 13 && canRetry(c, goal)) return goal;
      const local = adjacent.filter(p => dist(c, p) < (goal ? 31 : 16));
      if (!local.length) return adjacent[0];
      const score = p => 1.25 * dist(c, p) + (visits.get(p.id) || 0) * 7 + (goal ? dist(goal, p) * 2.3 : 0) +
        (R.facilities(p).gate ? -4 : 0) + (R.facilities(p).trade ? -3 : 0);
      return local.sort((a, b) => score(a) - score(b))[0];
    }
    async function study(c) {
      for (const source of ['library', 'tavern']) {
        if (!R.facilities(c)[source]) continue;
        const candidates = G.DISCOVERIES.filter(d => d.chainSource === source && D.studyReady(d))
          .sort((a, b) => Number(chain.has(b.id)) - Number(chain.has(a.id)) || dist(c, a) - dist(c, b));
        const target = candidates[0];
        if (!target) continue;
        await building(source, () => D.studyMenu(source, async text => log(text))?.onClick(), { study: target.id });
        attempt('연계 단서', { id: target.id, found: D.studied(target), source });
      }
    }
    async function rest(c, days) {
      if (!R.facilities(c).inn) return;
      const before = s().day;
      if (s().player.gold >= R.innCost(c)) await perform(() => I.stay(c), { nights: Math.min(days, 10, Math.floor(s().player.gold / R.innCost(c))) });
      if (s().day > before) hit('숙박');
    }
    async function work(c, days) {
      if (!R.facilities(c).inn || !(I.workLeft() > 0 || I.relief(c))) return;
      const before = s().day;
      await perform(() => I.work(c), { work: Math.min(days, I.relief(c) ? 180 : I.workLeft()) });
      if (s().day > before) hit('허드렛일');
    }
    async function changeCaptain() {
      const before = sample();
      await perform(() => G.Family.retire(true), {}, 15000);
      await settle();
      succession.push({ before, after: sample() });
      return !s().life?.end;
    }
    async function cityTurn(c, turn) {
      visits.set(c.id, (visits.get(c.id) || 0) + 1);
      if (s().loc.via === 'land' && s().landReturn && R.facilities(c).gate) {
        await building('gate', () => GT.backToParty(c), { mount: 'walk' });
        await returnLand();
        return;
      }
      if (tradePlan && tradePlan.dest.id !== c.id) tradePlan.abandoned = true;
      await tradeHere(c);
      if (s().player.gold < 1400) await work(c, 24);
      if (s().fleet.fatigue > 38) await rest(c, 8);
      if (C.current()) await perform(() => C.leave());
      for (const d of D.cityBuildings(c.id).slice(0, 6)) {
        await perform(() => C.lookAt(d.id));
        attempt('도시 발견', { id: d.id, name: d.name, found: D.foundByMe(d.id) });
      }
      await study(c);
      if (R.facilities(c).gate && (visits.get(c.id) <= 2 || turn % 6 === 0)) await explore(c, discoveryRoutes(c).local);
      if (!is('city')) return;
      c = city();
      if (D.unreported().length && R.facilities(c).harbor) {
        await building('harbor', () => H.announceSelected(c, D.unreported().map(d => d.id)));
      }
      if (s().player.fame >= G.Court.fameNeed(0) && turn % 4 === 0) {
        const sponsor = G.SPONSORS.find(x => x.city === c.id && G.Court.realmOf(x));
        if (sponsor) {
          await building(sponsor.bld === 'palace' ? 'palace' : 'mansion', () => G.Court.audience(sponsor));
          attempt('궁정 왕명', { city: c.name, rank: G.Court.best()?.ko ?? null });
        }
      }
      await refit(c);
      if (!is('city') || G.EraEnd.over(s()) || s().life?.end) return;
      if ((id === 4 || id === 5) && turn % 3 === 1) await collectAndRecruit(c);
      const armed = s().fleet.ships.reduce((sum, sh) => sum + sh.guns.n, 0);
      if (id === 5 && armed >= 28 && s().player.gold > 16000 && s().fleet.crew < R.crewMin() * 1.65) {
        await building('harbor', () => H.crew(c), { crew: Math.min(R.crewMax(), Math.ceil(R.crewMin() * 1.8)) });
      }
      if ((id === 1 || id === 5 || id === 3) && R.facilities(c).tavern && (visits.get(c.id) <= 2 || turn % 7 === 0)) {
        await building('tavern', async () => {
          await G.Wanted.claim(c);
          await G.Wanted.gossip(c);
        });
        hit('해적 소문 수집');
      }
      const lair = G.Lair.list().filter(d => G.Lair.revealed(d.zone) && !G.Lair.held(d.zone) && !G.Lair.chiefWait(d.zone))
        .map(d => ({ lon: d.dock[1], lat: d.dock[0], name: d.place, zone: d.zone })).find(p => dist(c, p) < 10);
      if (armed >= 28 && lair && turn % 2 === 0) {
        attempt('소굴 앞바다', lair);
        await travel(c, null, lair, true);
        return;
      }
      const nearSea = discoveryRoutes(c).eligible.filter(d => d.how === 'sea' && chain.has(d.id) && dist(c, d) < 9);
      const seaGoal = nearSea.find(d => (id === 2 || id === 3 || s().day > 350) && (D.hasHint(d.id) || !d.needHint));
      const seaTarget = seaPoint(seaGoal);
      if (seaTarget && turn % 2 === 0) {
        seaTarget.name = seaGoal.name;
        const result = await travel(c, null, seaTarget);
        if (result === '해역 도달') await perform(() => SEA.search());
        landTried.set(seaGoal.id, s().day + 180);
        attempt('해상 발견', { id: seaGoal.id, name: seaGoal.name, result, found: D.foundByMe(seaGoal.id) });
        return;
      }
      let next = tradePlan?.dest.id !== c.id && tradePlan?.dest && canRetry(c, tradePlan.dest) ? tradePlan.dest : portPlan(c);
      if (!next) return;
      const nearby = closest(c, ports()).filter(p => p.id !== c.id && dist(c, p) <= 12 && canRetry(c, p)).slice(0, 15);
      const plan = (id === 4 && turn % 5 < 3 ? fadPick(c, next) : null) ||
        tradePick(c, id === 4 && turn % 5 < 3 ? [...new Set([next, ...nearby])] : [next]);
      if (plan && !R.cargoQty()) {
        const load = R.cargoQty();
        await building('trade', () => T.buy(c), { good: plan.good, qty: plan.qty });
        if (R.cargoQty() > load) {
          tradePlan = plan;
          next = plan.dest;
          hit('교역 매입');
        }
      }
      const result = await travel(c, next);
      if (result === '입항' && directions[id][routeIndex] === next.name) routeIndex++;
      if (result === '출항 불가') {
        attempt('출항 실패', { city: c.name, next: next.name, gold: s().player.gold, crew: s().fleet.crew });
        await work(c, 15);
        if (R.cargoQty() && R.facilities(c).trade) await building('trade', () => T.sell(c), { sell: 'all' });
      }
    }

    function completion() {
      const obtained = G.DISCOVERIES.filter(d => D.foundByMe(d.id));
      const award = s().achv || {};
      const eligible = new Set(A.list().map(a => a.id));
      return G.ACHIEVEMENTS.map(a => {
        const progress = A.progress(a, obtained);
        return { id: a.id, name: a.name, group: a.group, description: a.desc, eligible: eligible.has(a.id), stage: a.sex || null,
          earned: award[a.id]?.d ?? null, ready: progress.done, have: progress.have, need: progress.need,
          rows: progress.rows.filter(r => !r.detail).map(r => ({ label: r.label, have: r.count, need: r.n,
            missing: r.ids?.filter(key => !r.got?.includes(key)) })) };
      });
    }
    function calendarLocks() {
      const deadline = G.EraEnd.date();
      const locked = new Set(G.DISCOVERIES.filter(d => Number(d.built) > deadline.y || Number(d.openY) > deadline.y || d.alwaysMirage).map(d => d.id));
      return G.ACHIEVEMENTS.flatMap(a => {
        const pool = a.collectionRule ? A.collectionPool(a.collectionRule) : a.ids;
        if (!pool) return [];
        const missed = pool.filter(key => locked.has(key));
        if (!missed.length || pool.length - missed.length >= (a.n || pool.length)) return [];
        return [{ id: a.id, missing: missed.map(key => ({ id: key, name: G.DISC[key].name, built: G.DISC[key].built,
          open: G.DISC[key].openY, alwaysMirage: !!G.DISC[key].alwaysMirage })) }];
      });
    }

    async function calendarUntil(year, atSeaOrLand = false) {
      const before = s().day;
      let slices = 0;
      const validScene = () => is('city') || (atSeaOrLand && (is('sea') || is('land')));
      while (s().date.y < year && !G.EraEnd.over(s()) && validScene()) {
        if (s().life?.end) { if (!await changeCaptain()) break; continue; }
        const remaining = U.dayIndex({ y: year, m: 1, d: 1 }) - U.dayIndex(s().date);
        const daysBefore = s().day;
        try {
          Game.passDays(Math.min(remaining, 365));
        } catch (error) {
          calendarFailure = { date: date(), scene: Game.sceneName, message: error.message, stack: error.stack,
            mates: s().mates.filter(mate => !G.MATE[mate.id]).map(mate => ({ id: mate.id, loyal: mate.loyal, role: mate.role })) };
          idleDays += s().day - daysBefore;
          stuck = '날짜 처리 중 게임 예외';
          break;
        }
        idleDays += s().day - daysBefore;
        if (!(++slices % 12)) await yieldTask();
        if (s().day === daysBefore && !s().life?.end) break;
      }
      if (s().day > before) await report(atSeaOrLand ? '현재 위치에서 달력 검증' : '정박 중 달력 검증', true);
    }
    try {
      if (resume) await Game.resume();
      else Game.go('city', { cityId: captain.loc.city });
      await settle();
      const start = prior?.start || sample();
      const deadline = G.EraEnd.date();
      await report(resume ? '같은 일지에서 이어하기' : '새 게임', true);
      const blockYears = [1492, 1520, 1560, 1600, 1630, 1650, 1680];
      const early = Math.min(turns, Math.max(8, Math.floor(turns * 0.52)));
      const perBlock = Math.max(3, Math.floor((turns - early) / blockYears.length));
      let noProgress = 0, block = 0;
      for (let turn = 0; turn < turns && !G.EraEnd.over(s()); turn++) {
        if (s().life?.end && !await changeCaptain()) { stuck = '승계 중단'; break; }
        if (is('title')) { stuck = '타이틀 복귀'; break; }
        if (!pilot && turn >= early && (turn - early) % perBlock === 0 && block < blockYears.length) {
          await calendarUntil(blockYears[block++]);
        }
        const before = s().day;
        if (is('city')) await cityTurn(city(), turn);
        else if (is('sea') || is('battle')) {
          const next = closest(s().loc).find(p => canRetry(null, p));
          if (!next) { stuck = '복귀할 항구 없음'; break; }
          await travel(null, next);
        } else if (is('land')) {
          if (!s().loc.base) { stuck = '육상 원정 복귀 좌표 없음'; break; }
          await returnLand();
        } else { stuck = `미처리 장면 ${Game.sceneName}`; break; }
        await settle();
        observe();
        if (turn % 4 === 0) await report(`항해·탐험 ${turn + 1}`, true);
        noProgress = s().day === before ? noProgress + 1 : 0;
        if (noProgress >= 6) { stuck = '여섯 행동 동안 날짜 정체'; break; }
      }
      if (!pilot) {
        for (let n = 0; n < 6 && (is('sea') || is('battle')); n++) {
          const next = closest(s().loc).find(p => canRetry(null, p));
          if (!next) break;
          await travel(null, next);
        }
        if (!is('city') && (is('sea') || is('land'))) attempt('날짜 검증 전환', { scene: Game.sceneName, reason: '복귀 미완료' });
        await calendarUntil(1702, !is('city'));
      }
      const end = sample(), save = B.saveBlocked() ? null : State.serialize();
      const final = { id, seed, profile, actualSex: R.heroSex(s().player), version: G.Scenes.title.version, start, end, resumed: !!resume,
        requestedYear: 1702, deadline, reachedDeadline: G.EraEnd.over(s()), dateAfterExtraDay: null, endingShown: false,
        idleDays, playedDays: end.day - idleDays, first100k, maxExplorationAt2, firstShip, firstGun, maxLairsAt4,
        peakGold, peakFame, chained: special.filter(D.foundByMe), bestDeals: s().bigDeal || {}, lairState: G.Lair.st(),
        rank: G.Court.best()?.ko || null, attemptedAreas: [...attemptedAreas], actions, attempted, messages, notices,
        records, succession, timedOut, stuck, calendarFailure, achievements: completion(), calendarLocks: calendarLocks() };
      if (!pilot && final.reachedDeadline) {
        Game.passDays(1);
        final.dateAfterExtraDay = date();
        for (let n = 0; n < 250 && !s().eraEnd?.finished && !is('title'); n++) {
          G.EraEnd.tick();
          domTick();
          await wait(25);
        }
        final.endingShown = !!s()?.eraEnd?.finished || is('title');
        final.endingDebug = { busy: UI.busy(), scene: Game.sceneName, active: !!G.EraEnd.running,
          overlay: !!document.querySelector('.era-end'), sceneBusy: Game.scene?.runtime?.()?.busy ?? C.isBusy() };
      }
      return { report: final, save };
    } finally {
      clearInterval(timer);
      channel.port1.close();
      channel.port2.close();
    }
  };
})();
