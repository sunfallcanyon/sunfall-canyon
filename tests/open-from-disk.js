// Opens the game straight from disk, like double-clicking it, and plays a little.
//   node tests/open-from-disk.js [file]
// Needs the internet, because the game loads three.js from the web.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const FILE = path.resolve(process.argv[2] || path.join(__dirname, '../sunfall-canyon.html'));
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true }); process.chdir(OUT);
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  page.on('requestfailed', (r) => errs.push('requestfailed ' + r.url() + ' ' + (r.failure() && r.failure().errorText)));
  const t0 = Date.now();
  await page.goto(require('url').pathToFileURL(FILE).href);
  await page.waitForFunction(() => { const t = document.getElementById('title'); return t && getComputedStyle(t).display !== 'none' && document.querySelector('canvas'); }, null, { timeout: 300000, polling: 500 });
  await page.waitForTimeout(4000);
  console.log('title screen up after', ((Date.now() - t0) / 1000).toFixed(1), 's; page title:', await page.title());
  await page.screenshot({ path: 'standalone-title.png' });
  await page.click('#play');
  await page.waitForTimeout(25000);
  await page.screenshot({ path: 'standalone-play.png' });
  console.log('title hidden after play:', await page.evaluate(() => getComputedStyle(document.getElementById('title')).display === 'none' || document.getElementById('title').hidden));
  console.log('errors', errs.length, JSON.stringify(errs.slice(0, 10)));
  await browser.close();
})().catch((e) => { console.log('FAILED', e.message); process.exit(1); });
