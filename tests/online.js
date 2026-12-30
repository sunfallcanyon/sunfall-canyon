// Plays through the online side of the public site: the door, what players see in the game, and the owner's panel.
//   node tests/online.js            everything
//   node tests/online.js DOOR       one part: SITE, DOOR, GAME, PAUSE or PANEL
// It brings its own copy of the server (tests/backend.js) and of the site; the real ones are not touched. Pictures land in tests/out/online.
const { chromium } = require('playwright'), { execFileSync } = require('child_process'), { start } = require('./backend.js');
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(__dirname, 'out/online'); fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : (JSON.stringify(got) || '').slice(0, 400)); if (!ok) bad++; };
const text = (f) => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch (e) { return ''; } }, nap = (ms) => new Promise((r) => setTimeout(r, ms));

// next to nothing, in place of the game: what the online side holds on to in the real one, and quick to open
const TOY = `<!doctype html><html><head><meta charset="utf-8"><title>Toy</title></head><body><div id="title"><div class="card menu"><p id="menuEye">Toy</p><div id="modes"><button class="mode m-normal">N</button><button class="mode m-free">F</button><button class="mode m-hard">H</button><button class="mode m-dev">D</button></div><div class="row"><button id="play">Play</button><button id="setBtn">Settings</button></div><p id="walletLine">0</p></div></div><div id="pauseNote" hidden><div class="pz-row"><button id="pzSet">Settings</button></div></div><script type="module">document.body.dataset.mode = localStorage.getItem('sunfall-mode') || '';</script></body></html>`;

// one site with a server of its own: what GitHub Pages would serve (the files of the repo, less what _config.yml leaves off,
// and 404.html for the rest), with a freshly locked game and the address of the test's server in online.js
async function open(real) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')), src = path.join(dir, 'src.html'), SUB = '/sunfall-canyon/'; fs.writeFileSync(src, real ? text('sunfall-canyon.html') : TOY);
  const said = execFileSync('node', [path.join(ROOT, 'tools/lock_site.js')], { env: { ...process.env, OUT: dir, SRC: src }, encoding: 'utf8' }), [, file, key] = said.match(/VALUES \('([^']+)', '([^']+)'\)/) || [];
  const hidden = (text('_config.yml').match(/^exclude:\s*\[(.*)\]/m) || ['', ''])[1].split(',').map((s) => s.trim()).filter(Boolean), files = execFileSync('git', ['-C', ROOT, 'ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' }).trim().split('\n').filter((f) => !/^[._]/.test(f) && !hidden.some((h) => f === h || f.startsWith(h + '/')));
  let S = null; const TYPE = { html: 'text/html; charset=utf-8', json: 'application/json', js: 'text/javascript; charset=utf-8' };
  const web = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = u.startsWith(SUB) ? u.slice(SUB.length) || 'index.html' : '', own = /^(lock\.json|game-\w+\.bin)$/.test(f), p = own ? path.join(dir, f) : files.includes(f) ? path.join(ROOT, f) : '', there = p && fs.existsSync(p), send = there ? p : path.join(ROOT, '404.html');
    let body = fs.existsSync(send) ? fs.readFileSync(send) : ''; if (f === 'online.js') body = String(body).replace(/const SERVER = '[^']*'/, `const SERVER = '${S.url}'`); if (f === 'admin.html') body = String(body).replace(/connect-src [^;"]*/, `connect-src 'self' ${S.url}`);
    r.writeHead(there ? 200 : 404, { 'content-type': TYPE[send.split('.').pop()] || 'application/octet-stream' }); r.end(body);
  });
  await new Promise((go) => web.listen(0, go)); const home = `http://localhost:${web.address().port}`; S = await start({ sites: home, code: '123456', setup: 'TEST-CODE' }); if (file) await S.sql('INSERT INTO games (file, key) VALUES (?, ?)', file, key);
  const boss = async () => (await S.call('admin/setup', { setup: 'TEST-CODE', salt: 'ab'.repeat(16), key: 'k'.repeat(64) })).token;
  return { S, site: home + SUB, dir, file, key, files, boss, stop: async () => { web.close(); web.closeAllConnections(); await S.stop(); fs.rmSync(dir, { recursive: true }); } };
}
let browser = null;
async function visitor(at, { w = 1000, h = 640, touch = false, store = {} } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), p = await c.newPage(), errors = []; p.setDefaultTimeout(20000);
  await c.addInitScript((s) => { for (const k in s) if (localStorage.getItem(k) === null) localStorage.setItem(k, s[k]); }, { 'sunfall-settings': '{"q":0}', ...store });
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.route(/jsdelivr|fonts\./, (rt) => { const m = rt.request().url().match(/three@0\.160\.0\/(.*)$/); return rt.fulfill({ status: 200, contentType: m ? 'application/javascript' : 'text/css', headers: { 'access-control-allow-origin': '*' }, body: m ? fs.readFileSync(path.join(ROOT, 'node_modules/three', m[1])) : '' }); });
  const until = (f, a, ms = +process.env.WAIT || 20000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
  return { p, c, errors, until, go: (f = '') => p.goto(at + f, { timeout: 60000 }), sees: (t, ms) => until((t) => (document.body ? document.body.innerText : '').toLowerCase().includes(t.toLowerCase()), t, ms), shown: (s, ms) => until((s) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length > 0), s, ms), gone: (s, ms) => until((s) => [...document.querySelectorAll(s)].every((e) => !e.getClientRects().length), s, ms), shot: (n) => p.screenshot({ path: path.join(OUT, n + '.png') }), say: () => p.evaluate(() => document.body.innerText.slice(0, 400)) };
}
// a player who is on the list already, by way of the server
const player = async (O, name, boss, o = {}) => { const r = await O.S.call('join', { code: '123456', name, device: 'iPad', ...o.about }, { ip: o.ip || '8.8.8.8' }); if (boss) { const all = await O.S.call('admin/all', { token: boss }); r.id = all.players.find((x) => x.name === name).id; if (!o.wait) await O.S.call('admin/do', { token: boss, act: 'let', ids: [r.id] }); } return r; };
const asPlayer = (r) => ({ 'door-me': JSON.stringify({ token: r.token, name: r.me.name }) });

// a player in the real game's menu
async function inGame(o) {
  const O = await open(true), boss = await O.boss(), act = (what, more) => O.S.call('admin/do', { token: boss, act: what, ...more }), r = await player(O, 'Jake', boss), v = await visitor(O.site, { ...o, store: { ...asPlayer(r), 'sunfall-intro': 'false' } }), { p } = v;
  await v.go(); check('the game opens', await v.until(() => { const e = document.getElementById('play'); return !!e && !e.disabled; }, null, 60000), await v.say()); return { O, boss, act, r, v, p, now: () => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))) };
}
const PARTS = {
  // ---------------------------------------------------------------- what is lying about on the site
  async SITE() {
    const O = await open(true), get = async (f) => { const r = await fetch(O.site + f); return { ok: r.ok, body: Buffer.from(await r.arrayBuffer()) }; };
    for (const f of ['sunfall-canyon.html', 'README.md', 'tools/lock_site.js', 'server/worker.js', 'voices/lines.json', 'package.json']) check(`not on the site: ${f}`, !(await get(f)).ok, 1);
    for (const f of ['', 'online.js', 'admin.html', 'admin.js', 'lock.json']) check(`on the site: ${f || 'the front page'}`, (await get(f)).ok, 1);
    const L = await get('lock.json'), info = L.ok ? JSON.parse(L.body) : {}, G = info.file ? await get(info.file) : { ok: false, body: Buffer.alloc(0) }; check('the locked game is there, and cannot be read', G.ok && G.body.length === info.size && !/Sunfall|function|doctype/i.test(G.body.toString('latin1')), info);
    check('its key is not lying about', !!O.key && !O.files.some((f) => /\.(html|js|json|md|yml)$/.test(f) && f !== 'sunfall-canyon.html' && text(f).includes(O.key)) && !L.body.toString().includes(O.key), O.key?.length);
    const now = (() => { try { return JSON.parse(text('lock.json')).file; } catch (e) { return 'none'; } })(); check('the site has the game as it is in this repo (if not: lock it again)', now === O.file, now); await O.stop();
  },

  // ---------------------------------------------------------------- the front page
  async DOOR() {
    const O = await open(false), boss = await O.boss(), act = (what, more) => O.S.call('admin/do', { token: boss, act: what, ...more }), find = async (name) => (await O.S.call('admin/all', { token: boss })).players.find((p) => p.name === name);
    const v = await visitor(O.site, { w: 640, h: 440, touch: true, store: { 'sunfall-mode': '"free"' } }), { p } = v, into = async (s, t) => { await p.click(s); await p.fill(s, ''); await p.keyboard.type(t, { delay: 15 }); };
    await v.go('sunfall-canyon.html'); check('an old link leads to the door, which asks for the code', (await v.shown('#code')) && p.url() === O.site, p.url()); check('it says Early Beta', await v.sees('early beta', 1000), await v.say()); check('it brings up the number pad', (await p.getAttribute('#code', 'inputmode')) === 'numeric', 1); await v.shot('door-code');
    await into('#code', '999999'); check('a wrong code is turned away', (await v.sees('not the code')) && (await p.inputValue('#code')) === '', await v.say());
    await into('#code', '123456'); check('the right one asks what to call you', await v.shown('#name'), await v.say()); check('and there is no game in the page yet', !(await p.evaluate(() => !!document.getElementById('title'))), 1); await v.shot('door-name');
    await into('#name', 'J'); await p.keyboard.press('Enter'); check('one letter is no name', await v.sees('2 to 20'), await v.say()); await player(O, 'Mia'); await into('#name', 'mia'); await p.keyboard.press('Enter'); check('a name somebody has is taken', await v.sees('already has that name'), await v.say());
    await into('#name', 'Jake'); await p.keyboard.press('Enter'); check('then you wait to be let in', (await v.sees('Jake')) && (await v.shown('#wait')), await v.say()); check('nothing sticks out of the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 1); await v.shot('door-wait');
    check('the owner sees you, and your device', !!(await find('Jake'))?.device, await find('Jake')); await p.reload(); check('after a reload you are still waiting, without the code', await v.shown('#wait'), await v.say()); const id = (await find('Jake'))?.id;
    await act('let', { ids: [id] }); check('let in: the game opens by itself', await v.shown('#title', 12000), await v.say()); check('a player is taken out of Free mode', (await p.evaluate(() => document.body.dataset.mode)) === '"normal"', 1); await p.reload(); check('next time you walk straight in', await v.shown('#title'), await v.say());
    await act('ban', { id, why: 'Being mean' }); await p.reload(); check('banned: told so, and why', (await v.sees('banned')) && (await v.sees('Being mean')) && !(await p.evaluate(() => !!document.getElementById('title'))), await v.say()); await v.shot('door-banned');
    await act('no', { ids: [id] }); await p.reload(); check('turned away: told so', await v.sees('not let in'), await v.say()); await act('let', { ids: [id] }); await act('close', { on: true, note: 'Back at 5 <b>pm</b>' }); await p.reload(); check('closed: told so, with the owner’s note', (await v.sees('closed')) && (await v.sees('Back at 5 <b>pm</b>')), await v.say()); await v.shot('door-closed');
    await act('close', { on: false }); check('open again: it opens by itself', await v.shown('#title', 26000), await v.say()); await act('drop', { id }); await p.reload(); check('forgotten: back to the code', await v.shown('#code'), await v.say());
    await act('door', { open: true }); await into('#code', '123456'); await v.shown('#name'); await into('#name', 'Quick'); await p.keyboard.press('Enter'); check('if the owner wants, the code alone is enough', await v.shown('#title'), await v.say());
    const r = await player(O, 'Tess', boss); await act('role', { id: r.id, role: 3 }); const t = await visitor(O.site, { store: { ...asPlayer(r), 'sunfall-mode': '"free"' } }); await t.p.route(`${O.S.url}/**`, (rt) => rt.abort()); await t.go(); check('no server: told so, with a way to try again', (await t.shown('#again')) && (await t.sees('internet')), await t.say());
    await t.p.unroute(`${O.S.url}/**`); await t.p.click('#again'); check('and that works', await t.shown('#title'), await t.say()); check('a tester may stay in Free mode', (await t.p.evaluate(() => document.body.dataset.mode)) === '"free"', 1);
    const o = await visitor(O.site, { store: { 'door-admin': JSON.stringify({ token: boss }) } }); await o.go(); check('the owner needs no code and no place on the list', await o.shown('#title'), await o.say()); check('and has a way to the panel', await o.shown('a[href*="admin.html"]'), 1);
    check('no errors on the way', !v.errors.length && !o.errors.length, [v.errors, o.errors]); await O.stop();
  },

  // ---------------------------------------------------------------- in the real game
  async GAME() {
    const { O, boss, act, r, v, p, now } = await inGame(); check('its menu says Early Beta, and who you are', (await v.sees('early beta')) && (await v.sees('Jake')) && (await v.sees('Player')), await v.say());
    check('a player has no Free and no Developer mode', (await v.gone('.m-free, .m-dev', 5000)) && (await v.shown('.m-normal', 5000)), 1); check('and no way to the panel', !(await p.evaluate(() => !!document.querySelector('a[href*="admin.html"]'))), 1); await nap(1200); await v.shot('game-menu');
    // the suggestion box in the menu
    await p.click('#onBoxBtn'); check('the menu has a suggestion box', await v.shown('#onBox textarea'), 1); await p.click('#onBox textarea'); await p.keyboard.type('Please add a map. M P space\nand more'); await v.shot('game-box');
    check('what you type goes into the box, not into the game', (await p.inputValue('#onBox textarea')) === 'Please add a map. M P space\nand more' && (await v.shown('#onBox', 5000)), await p.inputValue('#onBox textarea')); await p.click('#onSend'); check('it is sent, with a thank you', await v.sees('thank you'), await v.say());
    const s = (await O.S.call('admin/all', { token: boss })).suggestions[0]; check('and the owner has it', s?.text === 'Please add a map. M P space\nand more' && s.name === 'Jake' && /65/.test(s.about), s); await p.keyboard.press('Escape'); check('Esc closes the box', await v.gone('#onBox', 5000), 1);
    // an announcement in the middle of a flight
    await p.evaluate(() => document.getElementById('play').click()); check('Play starts the game', (await v.gone('#title')) && (await v.until(() => document.body.classList.contains('flying'))), await v.say()); await act('say', { kind: 'all', text: 'Update tonight at 8!\nSee you <i>there</i>' }); await nap(5200); await now();
    check('an announcement comes up while you fly', (await v.shown('#onNews')) && (await v.sees('See you <i>there</i>')), await v.say()); check('and does not stop the game', await p.evaluate(() => document.body.classList.contains('flying')), 1); await v.shot('game-news'); await p.evaluate(() => document.querySelector('#onNews button').click()); check('OK puts it away', await v.gone('#onNews', 5000), 1);
    await nap(5200); await now(); await nap(800); check('and tells the owner it was read', (await O.S.call('admin/all', { token: boss })).messages[0].seen === 1, 1); check('it does not come back', await v.gone('#onNews', 5000), 1);
    check('no errors on the way', !v.errors.length, v.errors); await O.stop();
  },
  async PAUSE() {
    const { O, boss, act, r, v, p, now } = await inGame(); await act('say', { kind: 'role', target: 2, text: 'Update tonight at 8!' });
    await p.evaluate(() => document.getElementById('play').click()); await v.until(() => document.body.classList.contains('flying')); await now(); await v.shown('#onNews');
    await p.evaluate(() => dispatchEvent(new Event('blur'))); check('the pause menu has the suggestion box too', await v.shown('#onBoxPz'), await v.say()); await v.shot('game-pause'); await p.click('#onBoxPz'); await p.click('#onBox textarea'); await p.keyboard.type('ppp'); check('the P key does not start the game again meanwhile', (await p.inputValue('#onBox textarea')) === 'ppp' && !(await p.evaluate(() => document.body.classList.contains('flying'))), 1);
    check('the last announcement can be read again there', await v.sees('Update tonight at 8!', 5000), await v.say()); await v.shot('game-box2'); await p.click('#onBox .on-x'); check('the cross closes it', await v.gone('#onBox', 5000), 1);
    await act('ban', { id: r.id, why: 'Cheating' }); await nap(3000); await now(); check('banned in the middle of a game: told so, and out', (await v.shown('#onOut')) && (await v.sees('banned')), await v.say()); await v.shot('game-out'); check('back at the door, which says why', (await v.until(() => !document.getElementById('c') && /Cheating/.test(document.body.innerText), null, 25000)), await v.say());
    check('no errors on the way', !v.errors.length, v.errors); await O.stop();
  },
};
(async () => {
  const want = process.argv.slice(2), names = want.length ? want : Object.keys(PARTS); if (names.some((n) => !PARTS[n])) { console.log('FAIL no such part:', names.join(' ')); process.exit(1); }
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await Promise.all(names.map((n) => PARTS[n]().catch((e) => check(`${n} got to the end`, false, (e.stack || String(e)).slice(0, 390))))); await browser.close(); console.log(bad ? `${bad} WRONG` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
})();
