// Goes through the real site with its real server, once: a player of the test's own asks to join, is let in from the owner's
// panel, plays, gets a message, sends a suggestion, is banned, and is forgotten again. Nobody else notices.
//   CODE=<the code> OWNER=<a session> node tests/live.js
//   LOCAL=1 …   the same, with the pages from this folder in place of the ones online: before a push
// OWNER is a session of the owner's panel (a_…): see server/README.md. Pictures land in tests/out/live.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), OUT = path.join(__dirname, 'out/live'), SITE = process.env.SITE || 'https://sunfallcanyon.github.io/sunfall-canyon/', { CODE, OWNER, LOCAL } = process.env; fs.mkdirSync(OUT, { recursive: true });
let bad = 0; const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : (JSON.stringify(got) || '').slice(0, 400)); if (!ok) bad++; }, nap = (ms) => new Promise((r) => setTimeout(r, ms));
const file = (f) => fs.readFileSync(path.join(ROOT, f)), lock = JSON.parse(file('lock.json')), SERVER = String(file('online.js')).match(/const SERVER = '([^']+)'/)[1], NAME = `Test ${crypto.randomInt(1e5, 1e6)}`, TYPE = { html: 'text/html; charset=utf-8', json: 'application/json', js: 'text/javascript; charset=utf-8' };
const took = []; async function call(what, q) { const t = Date.now(), r = await fetch(`${SERVER}/${what}`, { method: 'POST', headers: { origin: new URL(SITE).origin, 'content-type': 'text/plain' }, body: JSON.stringify(q) }), j = await r.json(); took.push(Date.now() - t); return { ...j, status: r.status, cors: r.headers.get('access-control-allow-origin') }; }
const all = () => call('admin/all', { token: OWNER }), act = (what, more) => call('admin/do', { token: OWNER, act: what, ...more }), mine = async () => (await all()).players.find((p) => p.name === NAME);

(async () => {
  const before = await all(); if (before.error) { console.log('The server does not know this OWNER:', before.error); process.exit(1); }
  // ---- what is lying about
  if (!LOCAL) {
    const get = async (f) => { const r = await fetch(`${SITE}${f}?${Date.now()}`); return { ok: r.ok, body: Buffer.from(await r.arrayBuffer()) }; };
    for (const f of ['index.html', 'online.js', 'admin.html', 'admin.js', 'icon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icon-512.png', 'lock.json', lock.file]) { const r = await get(f); check(`online, as it is here: ${f}`, r.ok && r.body.equals(file(f)), [r.ok, r.body.length]); }
    for (const f of ['sunfall-canyon.html', 'server/worker.js', 'tests/live.js', 'README.md']) check(`not on the site: ${f}`, !(await get(f)).ok, 'it is there');
  }
  check('only the site itself may read the answers', (await call('admin/door', {})).cors === new URL(SITE).origin && !(await fetch(`${SERVER}/admin/door`, { method: 'POST', headers: { origin: 'https://example.com' }, body: '{}' })).headers.get('access-control-allow-origin'), 1);
  for (const [what, q] of [['hello', { token: 'p_' + 'a'.repeat(64), file: lock.file }], ['admin/all', { token: 'a_' + 'a'.repeat(64) }], ['admin/do', { act: 'code' }], ['join', { code: '', name: 'Nobody', file: lock.file }]]) { const r = await call(what, q); check(`a stranger gets nothing out of ${what}`, r.status >= 400 && r.error && !r.key && !r.players, r); }

  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  async function visitor(store = {}, w = 960, h = 600) {
    const c = await browser.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(), errors = []; p.setDefaultTimeout(30000);
    await c.addInitScript((s) => { for (const k in s) if (localStorage.getItem(k) === null) localStorage.setItem(k, s[k]); }, { 'sunfall-settings': '{"q":0}', 'sunfall-intro': 'false', ...store });
    p.on('pageerror', (e) => errors.push(e.message.slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|status of 40[0-9]/.test(m.text())) errors.push(m.text().slice(0, 200)); });
    if (LOCAL) await p.route(`${SITE}**`, (r) => { const f = new URL(r.request().url()).pathname.slice(new URL(SITE).pathname.length) || 'index.html', there = fs.existsSync(path.join(ROOT, f)); return r.fulfill({ status: there ? 200 : 404, contentType: TYPE[f.split('.').pop()] || 'application/octet-stream', body: there ? file(f) : '' }); });
    const until = (f, a, ms = 30000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
    return { p, c, errors, until, sees: (t, ms) => until((t) => (document.body ? document.body.innerText : '').toLowerCase().includes(t.toLowerCase()), t, ms), shown: (s, ms) => until((s) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length > 0), s, ms), gone: (s, ms) => until((s) => [...document.querySelectorAll(s)].every((e) => !e.getClientRects().length), s, ms), say: () => p.evaluate(() => (document.body ? document.body.innerText : '').replace(/\s+/g, ' ').slice(0, 300)), shot: (n) => p.screenshot({ path: path.join(OUT, n + '.png') }).catch(() => {}) };
  }
  const plays = (v) => v.until(() => { const e = document.getElementById('play'); return !!e && !e.disabled; }, null, 90000);

  // ---- a player at the door
  const v = await visitor(), { p } = v; await p.goto(SITE, { timeout: 60000 }); check('the site asks for the code', await v.shown('#code'), await v.say());
  await p.fill('#code', String((+CODE + 1) % 1e6).padStart(6, '0')); await p.keyboard.press('Enter'); check('a wrong code is turned away', await v.sees('not the code'), await v.say());
  await p.fill('#code', CODE); await p.keyboard.press('Enter'); check('the right one leads to the name', await v.shown('#name'), await v.say()); await p.fill('#name', NAME); await p.click('#join'); check('and then to the list', await v.sees('on the list'), await v.say()); await v.shot('waiting');
  const token = await p.evaluate(() => JSON.parse(localStorage.getItem('door-me')).token), h = await call('hello', { token, file: lock.file }); check('no key for somebody who is waiting', h.state === 'waiting' && !('key' in h), h);

  // ---- the owner lets them in
  const o = await visitor({ 'door-admin': JSON.stringify({ token: OWNER }) }, 1180, 820), row = (list, name) => o.p.locator(`${list} [data-k]`, { hasText: name }); await o.p.goto(SITE + 'admin.html', { timeout: 60000 });
  check('the owner’s panel shows who is waiting', (await o.shown('#panel')) && (await row('#door', NAME).waitFor().then(() => true, () => false)), await o.say()); await o.shot('panel'); await row('#door', NAME).locator('[data-b=let]').click(); const at = Date.now();
  check('Let in: the game opens by itself', await plays(v), await v.say()); console.log(`     (${((Date.now() - at) / 1000).toFixed(1)} s after the click)`); const may = !!before.roles.find((r) => r.id === 2).cheats; check(`with the suggestion box, and ${may ? 'with' : 'without'} Free and Developer mode, as the panel says for players`, (await v.shown('#onBoxBtn')) && (may ? await v.shown('.m-free', 5000) : await v.gone('.m-free, .m-dev', 5000)), await v.say()); await nap(1500); await v.shot('menu');
  await p.click('#play'); check('before the first flight a page asks if they want a tutorial', (await v.shown('#tutAsk')) && (await v.sees('want a quick tutorial')), await v.say()); await v.shot('tutorial'); await p.click('#tutYes'); check('yes: it shows the first step', (await v.shown('#tut', 60000)) && (await v.sees('steer', 60000)), await v.say()); await nap(1500); await v.shot('first-step');

  // ---- both ways, and out
  const me = await mine(); let t = Date.now(); await act('say', { kind: 'player', target: me.id, text: `Hello ${NAME}` }); check('a message comes up in the game', (await v.shown('#onNews', 45000)) && (await v.sees(`Hello ${NAME}`)), await v.say()); console.log(`     (after ${((Date.now() - t) / 1000).toFixed(1)} s)`); await p.evaluate(() => document.querySelector('#onNews button').click());
  await p.keyboard.press('p'); await v.shown('#onBoxPz'); await p.click('#onBoxPz'); await p.fill('#onText', `An idea of ${NAME}`); await p.click('#onSend'); check('a suggestion is sent', await v.sees('thank you'), await v.say()); await o.p.bringToFront(); await o.p.click('#t-suggestions'); check('and shows up in the panel', await row('#ideas', NAME).waitFor().then(() => true, () => false), await o.say());
  t = Date.now(); await act('ban', { id: me.id, why: 'Only a test' }); await p.bringToFront(); check('banned: out of the game', (await v.shown('#onOut', 45000)) && (await v.sees('banned')), await v.say()); console.log(`     (after ${((Date.now() - t) / 1000).toFixed(1)} s)`); check('and the door says why', await v.until(() => !document.getElementById('c') && /Only a test/.test(document.body.innerText)), await v.say());
  const b = await call('hello', { token, file: lock.file }); check('no key any more', b.state === 'banned' && !('key' in b), b); check('no errors in the player’s browser', !v.errors.length, v.errors);

  // ---- the owner plays too, without a code
  await o.p.goto(SITE, { timeout: 60000 }); check('the owner walks straight in', await plays(o), await o.say()); check('and finds the way to the panel in the menu', await o.shown('a[href*="admin.html"]'), await o.say()); check('no errors in the owner’s browser', !o.errors.length, o.errors); await browser.close();

  // ---- everything as it was
  const now = await all(); for (const m of now.messages.filter((m) => m.text.includes(NAME))) await act('unsay', { id: m.id }); for (const s of now.suggestions.filter((s) => s.name === NAME)) await act('bin', { id: s.id }); await act('drop', { id: me.id });
  const end = await all(); check('the test leaves nothing behind', !JSON.stringify(end).includes(NAME) && end.settings.code === before.settings.code, end.counts); took.sort((a, b) => a - b); console.log(`     (the server answers in ${took[took.length >> 1]} ms, at most ${took[took.length - 1]} ms)`);
  console.log(bad ? `${bad} FAILED` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
})().catch(async (e) => { console.error(String(e.stack || e).slice(0, 900)); const now = await all(), me = now.players.find((p) => p.name === NAME); for (const m of now.messages.filter((m) => m.text.includes(NAME))) await act('unsay', { id: m.id }); for (const s of now.suggestions.filter((s) => s.name === NAME)) await act('bin', { id: s.id }); if (me) await act('drop', { id: me.id }); console.log('STOPPED HALFWAY, and tidied up'); process.exit(1); });
