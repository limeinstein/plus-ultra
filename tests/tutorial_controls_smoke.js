/* 튜토리얼 안내와 조작 검사: 대화·거리·건물, 보급, 건너뛰기, 해전과 육상전, 여관 일지.
   node tests/tutorial_controls_smoke.js */
'use strict';
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
let playwright;
try { playwright = require('playwright'); } catch (_) { playwright = require('../tools/procedural_art/node_modules/playwright-core'); }
const { chromium } = playwright;
const ROOT = path.resolve(__dirname, '..');
let passed = 0;
function ok(value, message) { assert(value, message); passed++; console.log('  ✓ ' + message); }
(async () => {
  const graphics = process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu'] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'];
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined,
    args: ['--no-sandbox', '--allow-file-access-from-files', ...graphics] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.fulfill({ contentType: 'text/css', body: '' }));
  await page.addInitScript(() => {
    window.createImageBitmap = undefined;
    // 도시의 걷기·대화 연출은 돌리고, 바다·뭍은 시험이 직접 갱신한다.
    let queue = [], n = 0;
    window.requestAnimationFrame = cb => { queue.push(cb); return ++n; };
    setInterval(() => { const q = queue; queue = []; q.forEach(cb => cb(performance.now())); }, 80);
    const Q = window.Q = {};
    Q.sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    Q.top = () => [...document.querySelectorAll('#ui .modal-back')].pop();
    Q.text = () => Q.top()?.textContent || '';
    Q.pick = text => { const b = [...(Q.top() || document).querySelectorAll('.btn, .choice')].find(el => el.textContent.trim() === text); if (b) b.click(); return !!b; };
    Q.until = async (condition, picks = [], ms = 45000) => {
      const end = Date.now() + ms;
      while (!condition()) {
        if (Date.now() > end) throw new Error('시간 초과: ' + G.Tutorial.step() + ' / ' + Q.text().slice(0, 180));
        const modal = Q.top();
        if (modal?.querySelector('.dlg') && !modal.querySelector('.askrow')) modal.querySelector('.dlg').click();
        else for (const text of picks) if (Q.pick(text)) break;
        await Q.sleep(25);
      }
    };
    Q.idle = () => !G.UI.busy() && !G.Tutorial.busy() && (G.Game.sceneName !== 'city' || !G.Scenes.city.isBusy());
    Q.start = async (id, city = 7) => {
      await Q.until(Q.idle);
      const s = G.Tutorial.start('조작 시험'); s.settings.res = .35; s.settings.sound = 0; s.settings.music = 0;
      s.flags.prologue = true;
      s.tut.step = G.TUTORIAL.steps.findIndex(st => st.id === id);
      if (id !== 'prologue') { s.tut.f['in_' + id] = 1; s.tut.f['t_' + id] = 1; }
      s.mates.push({id:'lacosa',role:'surveyor',loyal:70},{id:'arana',role:'none',loyal:70});
      s.loc.city = city; s.loc.lon = G.CITY_DATA[city].lon; s.loc.lat = G.CITY_DATA[city].lat;
      G.Game.go('city', {cityId:city});
      await Q.until(() => Q.idle() && (id !== 'prologue' || s.tut.f.t_prologue));
    };
    Q.land = async () => {
      await Q.start('gate', 84);
      G.Game.go('land', {from:84, mount:{id:'horse',n:18}});
      const s = G.Game.state;
      s.tut.step = G.TUTORIAL.steps.findIndex(st => st.id === 'landwar');
      await Q.until(() => !!document.querySelector('.lwar'));
    };
  });
  try {
    await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href, {waitUntil:'domcontentloaded', timeout:120000});
    await page.waitForFunction(() => window.G?.Tutorial && G.Game.sceneName === 'title', null, {timeout:90000});
    await page.evaluate(async () => { await G.Game.ensureGeo(); G.UI.fade = async fn => fn(); await Q.start('prologue'); });
    // 프롤로그: 취소는 현재 단계 유지, 승인하면 도서관 단계로.
    await page.locator('.tutbox [data-act="skip"]').click();
    await page.getByRole('button', {name:'그만둔다',exact:true}).click();
    ok(await page.evaluate(() => G.Tutorial.step() === 'prologue' && !G.Game.state.tut.f.skip_prologue), '프롤로그 건너뛰기를 취소하면 그대로 유지');
    await page.locator('.tutbox [data-act="skip"]').click();
    await page.getByRole('button', {name:'건너뛴다',exact:true}).click();
    await page.waitForFunction(() => G.Tutorial.step() === 'library');
    await page.waitForFunction(() => [...document.querySelectorAll('.tut-glow')].some(el => el.textContent.includes('도서관')));
    ok(await page.evaluate(() => /거리에서.*도서관/.test(document.querySelector('.tutbox').textContent)), '프롤로그 건너뛰기 → 도서관 단계·거리 안내·도서관 강조');

    const box = page.locator('.tutbox');
    for (const [width, height] of [[960, 540], [1615, 903]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(async () => {
        await Q.start('tavern');
        G.Game.state.tut.f.in_tavern = 0;
      });
      await page.locator('.dlg-actors .dlg-actor.tall').first().waitFor({ state: 'visible' });
      ok(!await box.isVisible(), width + '×' + height + ' 술집으로 가는 대화에서 안내판이 초상을 가리지 않는다');
      await page.evaluate(() => Q.until(Q.idle));
      await box.waitFor({ state: 'visible' });
      await page.waitForFunction(() => G.Town.runtime()?.guide?.kind === 'tavern');
    }
    await page.evaluate(() => {
      const t = G.Game.state.tut;
      t.f.in_sponsor = t.f.t_sponsor = 1;
      t.step = G.TUTORIAL.steps.findIndex(st => st.id === 'sponsor');
    });
    await page.waitForFunction(() => G.Town.runtime()?.guide?.arg === G.TUTORIAL.sponsor);
    ok(await page.evaluate(() => {
      const town = G.Town.runtime();
      return town.items.some(it => it.kind === 'mansion' && it !== town.guide) &&
        town.guide === G.Town.item('mansion', G.TUTORIAL.sponsor);
    }), '단계가 바뀌면 술집 표시 대신 세빌리아의 여러 저택 중 세르다 저택을 가리킨다');
    await page.waitForFunction(() => Math.abs(G.Town.runtime().cam - G.Town.runtime().camTo) < 1);
    ok(await page.evaluate(() => {
      const town = G.Town.runtime(), ctx = G.Game.sceneCtx(), draw = ctx.drawImage;
      let lit = false;
      ctx.drawImage = function (image, ...args) {
        if (image === town.guide.cv && this.globalCompositeOperation === 'lighter') lit = true;
        return draw.call(this, image, ...args);
      };
      town.guideAt -= 15000;
      town.dirty = true;
      try { G.Town.update(0); } finally { ctx.drawImage = draw; }
      return lit;
    }), '15초가 지나도 다음 건물 위에 금빛을 그린다');
    await page.evaluate(() => G.Tutorial.end());
    await page.waitForFunction(() => !G.Town.runtime()?.guide);
    ok(!await box.isVisible(), '튜토리얼을 끝내면 안내판과 건물 표시가 사라진다');

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => Q.start('depart'));
    await page.waitForFunction(() => G.Town.runtime()?.guide?.kind === 'harbor');
    const port = page.locator('.cmd.tut-glow').filter({hasText: '항구'});
    await port.click();
    await page.evaluate(() => Q.until(() => Q.idle() && G.Scenes.city.current()?.kind === 'harbor'));
    ok(await page.locator('.cmd').filter({hasText:'출항 준비'}).isVisible(), '1280×800 거리에서 안내판에 가리지 않은 항구 단추로 들어간다');
    await page.locator('.cmd').filter({hasText:'출항 준비'}).click();
    await page.locator('.modal-back .win .x').waitFor();
    const closeHit = await page.locator('.modal-back .win .x').evaluate(el => {
      const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return el === hit || el.contains(hit);
    });
    ok(closeHit, '출항 준비 창 ×가 안내판에 가리지 않음');
    await page.locator('.modal-back .win .x').click();
    await page.evaluate(async () => { await Q.until(Q.idle); await Q.sleep(750); });
    ok(await page.evaluate(() => !G.Game.state.tut.f.prep_depart && [...document.querySelectorAll('.cmd.tut-glow')].some(el => el.textContent.includes('출항 준비'))), '출항 준비 취소 후에는 준비 완료로 세지 않고 준비 버튼 강조');
    // 보급 확정 후 「아직」은 출항만 미루며 준비는 완료다.
    await page.locator('.cmd').filter({hasText:'출항 준비'}).click();
    await page.locator('.modal-back .win .btn').filter({hasText:'결정'}).click();
    await page.evaluate(async () => { await Q.until(() => Q.idle() && G.Game.state.tut.f.prep_depart, ['아직']); });
    ok(await page.evaluate(() => !!G.Game.state.tut.f.prep_depart), '보급을 확정하면 출항을 미뤄도 준비 완료');

    await page.evaluate(() => Q.start('gate', G.TUTORIAL.port));
    await page.locator('.cmd.tut-glow').filter({hasText:'성문'}).click();
    await page.evaluate(() => Q.until(() => Q.idle() && G.Scenes.city.current()?.kind === 'gate'));
    const expedition = page.locator('.building-menu .cmd.tut-glow[data-shortcut="1"]');
    await expedition.waitFor();
    for (const [width, height] of [[640, 360], [960, 540], [1615, 903]]) {
      await page.setViewportSize({width, height});
      ok(await expedition.evaluate(b => {
        const r = b.getBoundingClientRect();
        return [...b.children].every(c => {
          const a = c.getBoundingClientRect();
          return a.left >= r.left && a.right <= r.right && a.top >= r.top && a.bottom <= r.bottom;
        }) && getComputedStyle(b, '::after').content.includes('여기');
      }), width + '×' + height + ' 성문 탐험 단추의 글과 안내 표가 테두리 안에 들어간다');
    }
    const stable = page.locator('.building-menu .cmd[data-shortcut="2"]');
    ok(await expedition.getAttribute('data-summary-text') === '탈것을 고른다' && !await expedition.locator('.sub').count() &&
      await stable.getAttribute('data-summary-text') === '둘러본다' && !await stable.locator('.sub').count(),
      '탐험과 빈 마구간의 부가 설명은 하단 선택 요약으로 옮긴다');
    const summary = page.locator('.building-menu .selection-summary');
    await summary.locator('summary').click();
    await expedition.hover();
    ok(await summary.locator('.selection-description').innerText() === '탈것을 고른다' && !await page.locator('.modal-back').count(),
      '하단 요약에서 탐험 설명을 읽는 동안 성문 메뉴에 머문다');
    await summary.locator('summary').click();
    await page.keyboard.press('1');
    await page.locator('.modal-back .win .x').waitFor();
    ok(await page.locator('.modal-back .win').innerText().then(t => t.includes('마구간')), '1을 누르면 탈것 선택 창이 열린다');
    await page.locator('.modal-back .win .x').click();
    await page.evaluate(() => Q.until(Q.idle));
    await page.evaluate(() => {
      const s = G.Game.state;
      s.stable = s.stable || {};
      s.stable[G.TUTORIAL.port] = {id:'horse', n:12};
      G.Scenes.city.menu();
    });
    ok(await stable.locator('.sub').innerText() === '말 12필', '맡긴 말의 종류와 수량은 마구간 단추에 보인다');

    await page.evaluate(async () => {
      await Q.start('battle'); const s = G.Game.state;
      s.loc.mode = 'sea'; s.loc.lon = -6.2; s.loc.lat = 36.1;
      Q.seaBefore = {gold:s.player.gold,crew:s.fleet.crew,wins:s.stats.wins,hp:s.fleet.ships[0].hp};
      G.Game.go('battle', {npc:{kind:'pirate',tut:true,n:1,K:0,ships:['fusta']}});
      await Q.until(() => s.tut.f.battleIn && Q.idle());
    });
    ok(await page.evaluate(() => G.Scenes.battle.runtime().paused) && await page.getByRole('button', {name:'재개',exact:true}).isVisible(), '일시정지 상태로 시작한 해전의 버튼은 「재개」');
    await page.getByRole('button', {name:'재개',exact:true}).click();
    ok(await page.evaluate(() => !G.Scenes.battle.runtime().paused), '재개 버튼이 실제 전투를 재개');
    await page.getByRole('button', {name:'일시정지',exact:true}).click();
    await page.locator('.tutbox [data-act="skip"]').click();
    await page.getByRole('button', {name:'건너뛴다',exact:true}).click();
    await page.evaluate(async () => { await Q.until(() => G.Game.sceneName === 'sea' && G.Tutorial.step() === 'port' && Q.idle()); });
    ok(await page.evaluate(() => {const s=G.Game.state,b=Q.seaBefore;return s.tut.f.skip_battle && s.player.gold===b.gold && s.fleet.crew===b.crew && s.stats.wins===b.wins && s.fleet.ships[0].hp===b.hp;}), '해전 건너뛰기 → 바다·입항 단계, 보상·손실 없음');

    await page.evaluate(() => Q.land());
    await page.locator('.lwar').getByRole('button',{name:'이 단계 건너뛰기',exact:true}).click();
    await page.getByRole('button',{name:'그만둔다',exact:true}).click();
    ok(await page.locator('.lwar').isVisible() && !await page.evaluate(() => !!G.Game.state.tut.f.skip_landwar), '육상전 건너뛰기 취소 시 전투 준비 유지');
    await page.locator('.lwar').getByRole('button',{name:'전투 개시',exact:true}).click();
    await page.locator('.lwar').getByRole('button',{name:'이 단계 건너뛰기',exact:true}).click();
    await page.getByRole('button',{name:'건너뛴다',exact:true}).click();
    await page.evaluate(async () => { await Q.until(() => G.Tutorial.step() === 'find' && Q.idle()); });
    ok(await page.evaluate(() => G.Game.state.tut.f.skip_landwar && G.Game.state.tut.f.lw && !document.querySelector('.lwar') && G.Scenes.land.runtime().busy === 0), '실제 육상전 중 건너뛰기 → 창 정리·발견 단계·바쁨 해제');

    // 승패를 대체하지 않고 실제 전투를 치러, 화면 계산 결과와 지급액을 대조한다.
    await page.evaluate(async () => {
      const real = G.Games.landWar;
      G.Games.landWar = async opt => { const r = await real(opt); Q.fightResult = r; return r; };
      await Q.land(); Q.goldBefore = G.Game.state.player.gold;
    });
    await page.locator('.lwar').getByRole('button',{name:'전투 개시',exact:true}).click();
    await page.evaluate(async () => {
      const end = Date.now()+90000;
      while (G.Tutorial.step() === 'landwar') {
        const root=Q.top();
        if (Date.now() > end) throw new Error('실제 육상전 시간 초과: ' + (root?.querySelector('.lw-log, .dlg')?.textContent || Q.text()).slice(0, 220));
        if(root?.querySelector('.lwar')) {
          const b=[...root.querySelectorAll('button')].find(el=>!el.disabled && /몸값을 받는다|^확인$|^자동$/.test(el.textContent));
          if(b)b.click();
        } else if (root?.querySelector('.askrow')) {
          Q.pick('물러서지 않고 부대로 싸운다') || Q.pick('적을 약하게 하고 다시');
        } else if(root?.querySelector('.dlg')) root.querySelector('.dlg').click();
        await Q.sleep(150);
      }
      await Q.until(Q.idle);
    });
    const loot = await page.evaluate(() => ({r:Q.fightResult,delta:G.Game.state.player.gold-Q.goldBefore}));
    ok(loot.r.res==='win', '실제 튜토리얼 육상전에서 승리');
    ok(loot.delta===loot.r.spoils.gold+(loot.r.spoils.ransom||0), '전리품 '+loot.r.spoils.gold+'닢 + 몸값 '+(loot.r.spoils.ransom||0)+'닢 = 실제 지급 '+loot.delta+'닢');

    const journal = await page.evaluate(async () => {
      await Q.start('inn');
      const s = G.Game.state;
      const before = G.State.serialize();
      const saved = await G.State.saveAsync('journal1');
      const loaded = await G.State.loadAsync('journal1');
      const previous = JSON.parse(before);
      previous.tut.f.saved = 1;
      return {
        continues: loaded?.player.name === s.player.name && !loaded.tut,
        lastStep: s.tut?.f.saved === 1, saved: saved.ok,
        migrates: !G.State.deserialize(JSON.stringify(previous)).tut,
        beforeSave: !!G.State.deserialize(before).tut
      };
    });
    ok(Object.values(journal).every(Boolean), '마지막 일지와 옛 완료 일지는 본 항해로 열리고, 저장 전의 일지는 튜토리얼을 이어 간다');

    const downloading = page.waitForEvent('download');
    await page.evaluate(() => G.State.exportSlot('journal1'));
    const download = await downloading;
    const choosing = page.waitForEvent('filechooser');
    await page.evaluate(() => { Q.imported = G.State.importFile(); });
    await (await choosing).setFiles({ name: download.suggestedFilename(), mimeType: 'application/json', buffer: fs.readFileSync(await download.path()) });
    ok(await page.evaluate(async () => { const result = await Q.imported; return result?.state.player.name === G.Game.state.player.name && !result.state.tut; }), '내려받은 마지막 일지 파일에서도 본 항해를 이어 간다');
    ok(!errors.length, '실행 오류·콘솔 오류 0: '+errors.join(' | '));
    console.log('\n통과 '+passed+'건');
  } catch(e) { console.error('✗',e.stack); if (errors.length) console.error(errors.join('\n')); process.exitCode=1; }
  finally { await browser.close(); }
})();
