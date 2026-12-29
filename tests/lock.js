// Checks the door of the public site: it asks for the 6-digit code, opens for the right one only, remembers you on that
// device, and asks everybody again once there is a new code.
//   node tests/lock.js                                  with codes made up for the test; the site's own lock stays as it is
//   SITE=<address> CODE=<its code> node tests/lock.js   the real site
// Pictures land in tests/out/lock.
const { chromium } = require('playwright'), { execFileSync } = require('child_process');
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), VENDOR = path.join(ROOT, 'node_modules/three'), OUT = path.join(__dirname, 'out/lock'), REAL = process.env.SITE; fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got)?.slice(0, 300)); if (!ok) bad++; };
const digits = () => String(crypto.randomInt(1e6)).padStart(6, '0');

// what GitHub Pages would serve: the files of the repo, less what _config.yml leaves off, and 404.html for the rest. The lock comes
// from folders of the test's own: one with the game, and one with next to nothing in it (quick to open), where the code is changed
const DIR = REAL ? '' : fs.mkdtempSync(path.join(os.tmpdir(), 'door-')), GAME = 'sunfall-canyon', TOY = 'toy'; if (DIR) for (const d of [GAME, TOY]) fs.mkdirSync(path.join(DIR, d));
if (DIR) fs.writeFileSync(path.join(DIR, 'toy.html'), '<!doctype html><html><head><meta charset="utf-8"></head><body><title>Toy</title><script type="importmap">{"imports":{"three":"data:text/javascript,export default 7"}}</script><button id="play" disabled>Play</button><script type="module">import x from "three"; document.getElementById("play").disabled = x !== 7;</script></body></html>');
const lock = (code, to = GAME) => execFileSync('node', [path.join(ROOT, 'tools/lock_site.js')], { env: { ...process.env, OUT: path.join(DIR, to), CODE: code, ...(to === TOY ? { SRC: path.join(DIR, 'toy.html') } : {}) }, encoding: 'utf8' });
const text = (f) => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch (e) { return ''; } }, hidden = (text('_config.yml').match(/^exclude:\s*\[(.*)\]/m) || ['', ''])[1].split(',').map((s) => s.trim()).filter(Boolean);
const files = REAL ? [] : execFileSync('git', ['-C', ROOT, 'ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' }).trim().split('\n').filter((f) => !/^[._]/.test(f) && !hidden.some((h) => f === h || f.startsWith(h + '/')));
const TYPE = { html: 'text/html; charset=utf-8', json: 'application/json' };
const server = http.createServer((q, r) => {
  const [, d, ...rest] = decodeURIComponent(q.url.split('?')[0]).split('/'), f = [GAME, TOY].includes(d) ? rest.join('/') || 'index.html' : '', own = /^(lock\.json|game-\w+\.bin)$/.test(f), p = own ? path.join(DIR, d, f) : files.includes(f) ? path.join(ROOT, f) : '', there = p && fs.existsSync(p), send = there ? p : path.join(ROOT, '404.html');
  r.writeHead(there ? 200 : 404, { 'content-type': TYPE[send.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=600' }); r.end(fs.existsSync(send) ? fs.readFileSync(send) : '');
});

(async () => {
  if (!REAL) await new Promise((go) => server.listen(0, go));
  const home = REAL ? '' : `http://localhost:${server.address().port}/`, site = REAL || `${home}${GAME}/`, old = REAL ? process.env.CODE : digits(), wrong = (c) => String((+c + 1) % 1e6).padStart(6, '0');
  if (!REAL) { let said = ''; try { said = lock(old); } catch (e) { said = String(e.message).split('\n')[0]; } check('the tool locks the game, and says the code', said.includes(old), said); const now = (d) => { try { return JSON.parse(fs.readFileSync(path.join(d, 'lock.json'), 'utf8')).file; } catch (e) { return 'none'; } }; check('the site has the game as it is in this repo (if not: lock it again)', now(ROOT) === now(path.join(DIR, GAME)), now(ROOT)); }
  // ---- what is lying about on the site
  const get = async (f) => { const r = await fetch(site + f); return { ok: r.ok, body: Buffer.from(await r.arrayBuffer()) }; };
  for (const f of ['sunfall-canyon.html', 'README.md', 'tools/lock_site.js', 'voices/lines.json']) { const r = await get(f); check(`not on the site: ${f}`, !r.ok, 'it is there'); }
  const L = await get('lock.json'), info = L.ok ? JSON.parse(L.body) : {}, G = info.file ? await get(info.file) : { ok: false, body: Buffer.alloc(0) }, front = await get('');
  check('the locked game is there, and cannot be read', G.ok && G.body.length === info.size && !/Sunfall|function|doctype/i.test(G.body.toString('latin1')), [G.ok, G.body.length, info]);
  check('the code is written nowhere', L.ok && ![L.body, front.body].some((b) => b.toString('latin1').includes(old)) && !G.body.toString('latin1').includes(old + '\n'), 1);

  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const visitor = async (touch, at = site) => {
    const c = await browser.newContext(touch ? { viewport: { width: 640, height: 440 }, hasTouch: true, isMobile: true } : { viewport: { width: 640, height: 360 } }), p = await c.newPage(), errors = [];
    await c.addInitScript(() => { if (!localStorage.getItem('sunfall-settings')) localStorage.setItem('sunfall-settings', '{"q":0}'); });
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text().slice(0, 200)); });
    if (!REAL) await p.route(/jsdelivr|fonts\./, (rt) => { const m = rt.request().url().match(/three@0\.160\.0\/(.*)$/); return rt.fulfill({ status: 200, contentType: m ? 'application/javascript' : 'text/css', headers: { 'access-control-allow-origin': '*' }, body: m ? fs.readFileSync(path.join(VENDOR, m[1])) : '' }); });
    const until = (f, ms = +process.env.WAIT || 25000) => p.waitForFunction(f, null, { timeout: ms }).then(() => true, () => false);
    return { p, errors, until, go: (f = '') => p.goto(at + f, { timeout: 60000 }), asks: () => until(() => { const e = document.getElementById('code'); return !!e && !e.readOnly && e.getClientRects().length > 0; }), says: () => p.evaluate(() => (document.getElementById('say') || {}).textContent || ''),
      type: async (code) => { await p.click('#code'); await p.keyboard.type(code, { delay: 20 }); }, menu: () => until(() => { const e = document.getElementById('play'); return !!e && !e.disabled && !document.getElementById('code'); }, +process.env.WAIT || 45000), shot: (n) => p.screenshot({ path: path.join(OUT, n + '.png') }) };
  };
  const computer = async () => {
    const v = await visitor(false); await v.go(); check('the front page asks for the code', await v.asks(), v.errors); check('and there is no game in it', !(await v.p.evaluate(() => !!document.getElementById('game'))), 1); await v.shot('asks');
    await v.type(wrong(old)); check('a wrong code is turned away', (await v.until(() => /not the code|wrong/i.test((document.getElementById('say') || {}).textContent || ''))) && (await v.asks()), await v.says()); await v.shot('wrong'); check('and the box is empty again for the next try', (await v.p.inputValue('#code')) === '', 1);
    await v.type(old); check('the right code opens the game', await v.menu(), [await v.says(), v.errors]); await v.shot('open');
    await v.p.evaluate(() => document.getElementById('play').click()); check('and Play starts it', await v.until(() => !document.getElementById('title').getClientRects().length), v.errors);
    await v.p.reload(); check('you are not asked again on the same device', await v.menu(), await v.says()); check('no errors on the way', !v.errors.length, v.errors);
  };
  const changes = async () => {   // what a new code does to whoever was in before
    const v = await visitor(false, `${home}${TOY}/`), first = digits(), next = digits(), again = () => fs.readFileSync(path.join(DIR, TOY, 'lock.json'), 'utf8'), out = () => v.until(() => /not the code/i.test(document.getElementById('say').textContent)); lock(first, TOY); await v.go(); await v.asks(); await v.type(first); await v.menu(); await v.p.reload(); check('in, and in again without the code', await v.menu(), await v.says());
    const bin = JSON.parse(again()).file; lock(next, TOY); check('a new code changes the small lock file only', JSON.parse(again()).file === bin, 1); await v.p.reload(); check('a new code: you are asked again', await v.asks(), 1); check('and told why', /changed/i.test(await v.says()), await v.says());
    await v.type(first); check('the old code does not work any more', (await out()) && (await v.asks()), await v.says()); await v.type(next); check('the new one does', await v.menu(), await v.says());
    fs.appendFileSync(path.join(DIR, 'toy.html'), '<p>a change</p>'); const said = lock(next, TOY); check('a change to the game under the same code is a new game file', /same/.test(said) && JSON.parse(again()).file !== bin, said); await v.p.reload(); check('and nobody has to type the code again for it', (await v.menu()) && (await v.p.content()).includes('a change'), await v.says());
    let no = ''; try { lock('12345', TOY); } catch (e) { no = String(e.stderr); } check('five digits are refused', /6 digits/.test(no), no); fs.unlinkSync(path.join(DIR, TOY, JSON.parse(again()).file)); await v.p.reload(); check('a game that does not load says so, with a way to try again', (await v.until(() => /didn’t load/.test(document.getElementById('say').textContent))) && (await v.p.isVisible('#again')), await v.says());
  };
  const tablet = async () => {
    const v = await visitor(true); await v.go('sunfall-canyon.html'); check('tablet: an old link leads to the door', (await v.asks()) && v.p.url() === site, v.p.url()); check('tablet: it brings up the number pad', (await v.p.getAttribute('#code', 'inputmode')) === 'numeric', 1);
    check('tablet: nothing sticks out of the screen', await v.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 1); await v.shot('tablet'); await v.type(old); check('tablet: the code opens the game', await v.menu(), [await v.says(), v.errors]);
  };
  await Promise.all([computer(), tablet(), ...(REAL ? [] : [changes()])]);
  await browser.close(); server.close(); if (DIR) fs.rmSync(DIR, { recursive: true }); console.log(bad ? `${bad} WRONG` : 'ALL GOOD'); process.exitCode = bad ? 1 : 0;
})();
