/* 베타 센터 익명 피드백 회귀 점검.
   기본은 테스트 브라우저 안에서 제공하는 원본, 배포본은 PAGE=http://127.0.0.1:4179/center/ node tests/beta_feedback_smoke.js */
'use strict';
const path = require('path');
const fs = require('fs');
let playwright;
try { playwright = require('playwright'); } catch (_) { playwright = require('../tools/procedural_art/node_modules/playwright-core'); }
const { chromium } = playwright;

const ROOT = path.resolve(__dirname, '..');
const CENTER = path.join(ROOT, 'web', 'beta-center', 'index.html');
const LOCAL = !process.env.PAGE;
const PAGE = process.env.PAGE || 'http://127.0.0.1/center/';
const VERSION = (fs.readFileSync(path.join(ROOT, 'js', 'scenes', 'title.js'), 'utf8').match(/T\.version\s*=\s*'([^']+)'/) || [])[1];
function ok(value, message) { if (!value) throw new Error(message); console.log('  ✓ ' + message); }

let browser;
(async function () {
  const errors = [];
  let submitted = null;
  let presence = null;
  let githubCompleted = false;
  let githubLoads = 0;
  let anonymousUnavailable = false;
  browser = await chromium.launch({ executablePath: process.env.BROWSER_EXE || undefined, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: Number(process.env.WIDTH) || 960, height: Number(process.env.HEIGHT) || 900 } });
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error' && !/Failed to load|net::|ERR_FILE_NOT_FOUND/.test(message.text())) errors.push(message.text()); });
  if (LOCAL) {
    await page.route(PAGE + '*', route => {
      const file = path.basename(new URL(route.request().url()).pathname);
      if (!['feedback.js', 'telemetry.js', 'voyage-stats.js', 'recruits.js', 'styles.css', 'world-map-medieval.png'].includes(file)) return route.abort();
      return route.fulfill({ path: path.join(path.dirname(CENTER), file) });
    });
    await page.route(PAGE, route => route.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(CENTER, 'utf8').replace(/\{\{VERSION\}\}/g, VERSION).replace(/\{\{ASSET_HASH\}\}/g, 'qa') }));
    await page.route('**/telemetry.js*', route => route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(ROOT, 'web', 'beta-center', 'telemetry.js'), 'utf8').replace(/\{\{VERSION\}\}/g, VERSION) }));
  }

  // 회귀 시험은 바깥 네트워크 없이도 돌아가야 한다. 글꼴 요청만 빈 응답으로 막고 화면·기능을 점검한다.
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('https://fonts.gstatic.com/**', route => route.fulfill({ status: 200, body: '' }));

  await page.route('https://plus-ultra-telemetry.luminary121284.chatgpt.site/api/feedback', async route => {
    if (route.request().method() === 'POST') {
      submitted = route.request().postDataJSON();
      return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ accepted: true, id: 8 }) });
    }
    if (anonymousUnavailable) return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ posts: [{
      id: 8, category: 'bug', title: '진행 중 글 보기 시험', detail: '진행 중인 글은 게시판 위에 표시됩니다.',
      steps: '', environment: 'Chrome', status: 'open', reply: '',
      createdAt: '2026-10-18 12:00:00'
    }, {
      id: 7, category: 'suggestion', title: '완료 글 보기 시험', detail: '완료된 글 내용이 접힌 게시판에 표시됩니다.',
      steps: '', environment: 'Chrome', status: 'closed', reply: '개발팀 답변 표시 시험입니다.',
      repliedAt: '2026-10-18 00:00:00', createdAt: '2026-10-17 12:00:00'
    }] }) });
  });
  await page.route('https://plus-ultra-telemetry.luminary121284.chatgpt.site/api/event', route =>
    route.fulfill({ status: 202, contentType: 'application/json', body: '{"accepted":true}' }));
  await page.route('**/api/recruits', route => route.fulfill({ json: { participants: 0, ranking: [] } }));
  await page.route('https://plus-ultra-telemetry.luminary121284.chatgpt.site/api/presence', route => {
    if (route.request().method() === 'POST') presence = route.request().postDataJSON();
    return route.fulfill({ status: 202, contentType: 'application/json', body: '{"accepted":true,"online":1}' });
  });
  await page.route('https://plus-ultra-telemetry.luminary121284.chatgpt.site/api/stats', route =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
      generatedAt: '2026-10-20T10:00:00.000Z', voyages: [{ alias: '가*', currentPlace: '리스본', lon: -9.2, lat: 38.7, fame: 12000, playDays: 400, foundDiscoveryCount: 42, missingDiscoveryCount: 8, foundCityCount: 30, missingCityCount: 5 }],
      fameRanking: [{ alias: '가*', currentPlace: '리스본', fame: 12000, playDays: 400, foundDiscoveryCount: 42, missingDiscoveryCount: 8, foundCityCount: 30, missingCityCount: 5 }],
      playRanking: [{ alias: '가*', currentPlace: '리스본', fame: 12000, playDays: 400, foundDiscoveryCount: 42, missingDiscoveryCount: 8, foundCityCount: 30, missingCityCount: 5 }],
      discoveryRanking: [{ alias: '가*', foundDiscoveryCount: 42, missingDiscoveryCount: 8 }],
      cityRanking: [{ alias: '가*', foundCityCount: 30, missingCityCount: 5 }],
      popularDiscoveries: [{ id: 'moai', name: '모아이', count: 1 }], popularCities: [{ id: 0, name: '리스본', count: 1 }]
    }) }));
  await page.route('https://api.github.com/repos/limeinstein/plus-ultra/issues**', route => {
    githubLoads++;
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([7, 8].map(number => ({
      number, title: '로그인 피드백 시험 ' + number, body: '개발자가 답변한 GitHub 피드백입니다.',
      state: githubCompleted ? 'closed' : 'open', comments: 1, user: { login: 'tester' },
      created_at: '2026-10-27T10:00:00Z', updated_at: '2026-10-27T11:00:00Z',
      html_url: 'https://github.com/limeinstein/plus-ultra/issues/' + number
    }))) });
  });

  await page.goto(PAGE, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.post');
  const shownVersion = ((await page.locator('.eyebrow').innerText()).match(/VERSION\s+(\d+\.\d{3})/) || [])[1];
  ok(!!shownVersion, '베타 센터에 배포 버전 표시');
  ok(await page.locator('#feedback-form').isVisible(), '로그인 없는 피드백 양식 표시');
  ok(await page.locator('#board > .post').filter({ hasText: '진행 중 글 보기 시험' }).isVisible(), '진행 중 피드백을 게시판 위에 표시');
  ok(await page.locator('.completed-board').isVisible() && !(await page.locator('.completed-board').getAttribute('open')), '완료된 피드백을 게시판 아래에 접어 배치');
  ok(!(await page.locator('.completed-board .post').isVisible()), '완료된 피드백 내용은 처음에 숨김');
  await page.locator('.completed-board > summary').click();
  ok(await page.locator('.completed-board .post').isVisible(), '완료 게시판을 클릭하면 글 목록 표시');
  ok((await page.locator('.completed-board .post-title').first().innerText()).includes('완료 글 보기 시험'), '완료된 익명 글을 보관함에 표시');
  await page.locator('.completed-board .post').first().click();
  ok((await page.locator('.comment').first().innerText()).includes('개발팀 답변 표시 시험입니다.'), '익명 글 아래 관리자 답변 표시');
  ok((await page.locator('.completed-board .post-links a').first().getAttribute('href')).endsWith('/admin#feedback-7'), '익명 글에서 해당 관리자 답변 화면으로 연결');
  anonymousUnavailable = true;
  await page.locator('#refresh').click();
  await page.waitForFunction(() => document.querySelector('#board-status').textContent.includes('익명 글을 갱신하지 못했습니다'));
  ok(await page.locator('.completed-board .comment').isVisible(), '익명 조회가 실패해도 열어 둔 본문과 답글 유지');
  anonymousUnavailable = false;
  await page.locator('.completed-board > summary').click();

  ok(await page.locator('#board > .post').filter({ hasText: '로그인 피드백 시험' }).count() === 2, '답변만 있고 완료하지 않은 로그인 글은 진행 중 유지');
  githubCompleted = true;
  const previousLoads = githubLoads;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.waitForFunction(() => document.querySelector('.completed-board-count').textContent === '3건');
  ok(githubLoads > previousLoads, 'GitHub에서 돌아오면 완료 상태를 다시 조회');
  ok(await page.locator('#board > .post').filter({ hasText: '로그인 피드백 시험' }).count() === 0, '완료한 로그인 글 두 건을 진행 중 목록에서 제거');
  ok(await page.locator('.completed-board .post').count() === 3 && !(await page.locator('.completed-board').getAttribute('open')), '완료한 로그인 글과 익명 글을 같은 접힌 보관함에 배치');
  ok(!(await page.getByText('로그인 피드백 시험 7', { exact: true }).isVisible()) && !(await page.getByText('로그인 피드백 시험 8', { exact: true }).isVisible()), '완료 처리한 두 게시물을 기본 화면에서 숨김');
  await page.locator('[data-filter="open"]').click();
  ok(await page.locator('#board > .post').count() === 1 && await page.locator('.completed-board').count() === 0, '진행 중 필터에서 완료한 로그인·익명 글 모두 제외');
  await page.locator('[data-filter="all"]').click();

  await page.locator('[name=title]').fill('로그인 없는 등록 시험');
  await page.locator('[name=detail]').fill('계정 없이도 의견을 보낼 수 있는지 확인합니다.');
  await page.waitForTimeout(3100);
  await page.locator('#feedback-submit').click();
  await page.waitForFunction(() => document.querySelector('#feedback-form-status').textContent.includes('등록되었습니다'));
  ok(submitted && submitted.title === '로그인 없는 등록 시험', '익명 피드백 POST 전송');
  ok(!('name' in submitted) && !('account' in submitted) && !('ip' in submitted), '이름·계정·IP를 보내지 않음');
  ok(presence && presence.surface === 'center' && presence.version === shownVersion, '베타 센터 실시간 접속 신호 전송 (' + shownVersion + ')');
  ok(typeof presence.sessionKey === 'string' && presence.sessionKey.length >= 20, '탭 한정 무작위 접속 키 전송');
  await page.waitForSelector('.voyage-pin');
  ok((await page.locator('.voyage-pin').first().innerText()) === '가*', '실제 이름 대신 한 글자 익명 표식으로 세계 지도 표시');
  const mapLayout = await page.locator('.world-map').evaluate((map) => {
    const image = map.querySelector('.world-map-art'), pin = map.querySelector('.voyage-pin');
    const mr = map.getBoundingClientRect(), pr = pin.getBoundingClientRect();
    return { width: mr.width, height: mr.height, naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight,
      pinX: pr.left + pr.width / 2 - mr.left, pinY: pr.top + pr.height / 2 - mr.top,
      pinLeft: parseFloat(pin.style.left), pinTop: parseFloat(pin.style.top) };
  });
  ok(mapLayout.naturalWidth === 1600 && mapLayout.naturalHeight === 800, '게임 지형 자료로 만든 2:1 중세 지도 원화 로드');
  ok(Math.abs(mapLayout.width / mapLayout.height - 2) < 0.01, '지도와 경·위도 표식 좌표계의 2:1 비율 유지');
  ok(Math.abs(mapLayout.pinLeft / 100 - (-9.2 + 180) / 360) < 0.00001 && Math.abs(mapLayout.pinTop / 100 - (90 - 38.7) / 180) < 0.00001, '리스본 경·위도 표식을 지도 위 정확한 위치에 배치');
  ok((await page.locator('#fame-ranking').innerText()).includes('12,000'), '명성 순위와 현재 도시·미발견 수 표시');
  ok((await page.locator('#duration-ranking').innerText()).includes('1년 35일'), '게임 내 항해 기간 순위 표시');
  ok((await page.locator('#popular-discovery').innerText()) === '모아이' && (await page.locator('#popular-city').innerText()) === '리스본', '가장 자주 발견된 발견물과 도시 표시');
  if (process.env.SCREENSHOT) await page.screenshot({ path: process.env.SCREENSHOT, fullPage: true });
  if (errors.length) console.error(errors.join('\n'));
  ok(errors.length === 0, '콘솔 오류 0');
  console.log('통과');
})().catch(error => { console.error('실패:', error.stack || error.message); process.exitCode = 1; })
  .finally(async () => { if (browser) await browser.close(); });
