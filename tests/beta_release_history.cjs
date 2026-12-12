/* 베타 웹 빌드 뒤 실행한다. 다른 빌드나 공개 센터는 PAGE로 지정한다. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../tools/procedural_art/node_modules/playwright-core');

const url = process.env.PAGE || pathToFileURL(path.resolve(__dirname, '../dist/web-beta/center/index.html')).href;
const list = '#releases .release-list';

async function check(page, cutoff) {
  const entries = await page.locator(list + ' details:not(.release-archive)').evaluateAll(rows => rows.map(row => {
    const label = row.querySelector('summary').textContent;
    const date = label.match(/\d{4}[-.]\d{2}[-.]\d{2}/)[0].replace(/\./g, '-');
    return { date, archived: !!row.parentElement.closest('.release-archive') };
  }));
  assert.ok(entries.length);
  for (const entry of entries) assert.equal(entry.archived, entry.date < cutoff, entry.date);

  const older = entries.filter(row => row.archived).length;
  const archive = page.locator(list + ' > .release-archive');
  assert.equal(await archive.count(), older ? 1 : 0);
  if (older) {
    const summary = archive.locator(':scope > summary');
    assert.equal(await summary.innerText(), '이전 배포 이력 (' + older + '건)');
    const first = archive.locator('details').first();
    const version = first.locator('summary');
    assert.equal(await version.isVisible(), false);
    await summary.focus();
    await page.keyboard.press('Enter');
    assert.equal(await version.isVisible(), true);
    await version.click();
    assert.equal(await first.locator('li').first().isVisible(), true);
    await summary.click();
    assert.equal(await version.isVisible(), false);
  }
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log(cutoff, '최근', entries.length - older, '이전', older);
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXE || undefined,
    args: ['--use-gl=swiftshader', '--no-sandbox', '--enable-unsafe-swiftshader', '--disable-quic']
  });
  try {
    const page = await browser.newPage({ timezoneId: 'America/Los_Angeles', viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    if (url.startsWith('file:')) {
      // 한국 자정 전후, 두 날짜 표기, 전부 최근이거나 전부 오래된 경우를 확인한다.
      for (const [instant, cutoff] of [
        ['2026-12-12T14:59:59Z', '2026-12-05'], ['2026-12-12T15:00:00Z', '2026-12-06'],
        ['2026-11-26T15:00:00Z', '2026-11-20'], ['2026-10-15T00:00:00Z', '2026-10-08'],
        ['2099-01-01T00:00:00Z', '2098-12-25']
      ]) {
        await page.clock.setFixedTime(new Date(instant));
        await page.goto(url);
        await check(page, cutoff);
      }
    } else {
      await page.goto(url);
      const date = new Date(new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date()) + 'T00:00:00Z');
      date.setUTCDate(date.getUTCDate() - 7);
      await check(page, date.toISOString().slice(0, 10));
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
