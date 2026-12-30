// Checks the game's server: who gets in, who doesn't, and that only the owner can run it.
//   node tests/server.js
const { start } = require('./backend.js');
let bad = 0; const check = (name, ok, got) => { console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : (JSON.stringify(got) || '').slice(0, 400)); if (!ok) bad++; };
const SITE = 'https://site.test', FILE = 'game-0123456789.bin', KEY = 'the key to the game';

(async () => {
  const S = await start({ code: '123456', setup: 'TEST-CODE' }), { call, sql } = S; let r, n = 0;
  await sql('INSERT INTO games (file, key) VALUES (?, ?)', FILE, KEY);
  const join = (name, o = {}) => call('join', { code: '123456', name, device: 'iPad' }, { ip: `2.2.2.${++n}`, ...o }), hello = (p, more = {}, o) => call('hello', { token: p.token, file: FILE, ...more }, o);

  const all0 = (token) => call('admin/all', { token });
  // ---------------------------------------------------------------- the owner's panel: one password, and nobody else gets in
  r = await call('admin/door'); check('a new server has no password yet', r.fresh === true, r);
  r = await call('admin/setup', { setup: 'WRONG', salt: 'ab', key: 'k'.repeat(64) }); check('the first password needs the one-time code', r.status === 403, r);
  r = await call('admin/setup', { setup: 'test-code ', salt: 'ab'.repeat(16), key: 'k'.repeat(64) }); const boss = r.token; check('with it the owner sets a password and is in', r.status === 200 && !!boss, r);
  r = await call('admin/setup', { setup: 'TEST-CODE', salt: 'cd', key: 'x'.repeat(64) }); check('the one-time code works once', r.status === 403, r);
  r = await call('admin/door'); check('after that the panel asks for the password', r.fresh === false && r.salt === 'ab'.repeat(16) && !JSON.stringify(r).includes('kkk'), r);
  r = await call('admin/login', { key: 'x'.repeat(64) }); check('a wrong password is turned away', r.status === 403 && !r.token, r);
  r = await call('admin/login', { key: 'k'.repeat(64) }); check('the right one opens the panel', r.status === 200 && !!r.token, r);
  for (let i = 0; i < 12; i++) r = await call('admin/login', { key: 'y'.repeat(64) }, { ip: '6.6.6.6' }); check('guessing the password is stopped', r.status === 429 && r.seconds > 60, r);
  const all = () => call('admin/all', { token: boss }), act = (what, more = {}) => call('admin/do', { token: boss, act: what, ...more }), row = (a, name) => a.players.find((p) => p.name === name);
  r = await call('admin/all', { token: 'a_' + '0'.repeat(64) }); check('no panel without having signed in', r.status === 401 && !r.players, r);
  r = await all(); check('the panel shows the code, the roles and the players', r.settings.code === '123456' && r.roles.length >= 3 && Array.isArray(r.players), r);

  // ---------------------------------------------------------------- the door
  r = await call('join', { code: '000000' }); check('a wrong code is turned away', r.status === 403 && r.error === 'code', r);
  r = await call('join', { code: '123456' }); check('the right one asks for a name', r.status === 200 && r.name === true && !r.token, r);
  for (let i = 0; i < 12; i++) r = await call('join', { code: '000001' }, { ip: '9.9.9.9' }); check('guessing the code is stopped', r.status === 429 && r.seconds > 60, r);
  r = await call('join', { code: '123456' }, { ip: '9.9.9.9' }); check('even with the right one, until the time is up', r.status === 429, r);
  r = await call('join', { code: '123456' }, { ip: '2001:db8:1:2:aaaa::1' }); check('nobody else has to wait for that', r.status === 200, r);
  const jake = await join('Jake'); check('with a name you are on the list, and wait', jake.status === 200 && jake.state === 'waiting' && jake.token.length > 40, jake);
  r = await hello(jake); check('waiting: no key to the game', r.state === 'waiting' && !r.key && r.me.name === 'Jake', r);
  r = await join('  jAKE '); check('two players cannot have the same name', r.status === 409 && r.error === 'taken', r);
  for (const x of ['', 'a', '  ', 'Admin', 'owner', 'x'.repeat(21), '\u202e\u200b']) { r = await join(x); check(`not a name: ${JSON.stringify(x).slice(0, 24)}`, r.status === 400 && r.error === 'name', r); }
  r = await join('Zoë 🚀 K\u202e'); check('letters and pictures from anywhere are fine, tricks are taken out', r.me?.name === 'Zoë 🚀 K', r); const zoe = r;
  r = await call('join', { code: '123456', name: 'Nosy', token: boss }, { ip: '2.2.2.99' }); check('the panel’s key is no player’s key', r.state === 'waiting', r); const nosy = r;
  r = await call('admin/all', { token: jake.token }); check('and a player’s key does not open the panel', r.status === 401 && !r.players, r);
  r = await call('admin/do', { token: jake.token, act: 'let', id: 2 }); check('nor let anybody in', r.status === 401 && (await hello(jake)).state === 'waiting', r);

  // ---------------------------------------------------------------- letting people in
  r = await all(); check('the owner sees who is waiting', row(r, 'Jake')?.state === 'waiting' && row(r, 'Jake').device === 'iPad' && r.counts.waiting === 3, [r.counts, r.players]);
  check('and no keys, addresses or other secrets', !JSON.stringify(r).includes(S.sha(jake.token)) && !/2\.2\.2|"net"|"token"/.test(JSON.stringify(r)), r.players);
  const id = Object.fromEntries(r.players.map((p) => [p.name, p.id])); r = await act('let', { ids: [id.Jake, id['Zoë 🚀 K']] }); check('the owner lets two in', r.status === 200 && r.counts.in === 2 && r.counts.waiting === 1, r);
  r = await hello(jake); check('now the server hands over the key', r.state === 'in' && r.key === KEY && r.me.role === 'Player' && !r.me.owner, r);
  r = await hello(jake, { file: 'game-zzz.bin' }); check('a game it does not know has no key', r.state === 'in' && !r.key, r);
  r = await act('no', { ids: [id.Nosy] }); check('“no” is a no', (await hello(nosy)).state === 'no', r);
  r = await call('hello', { token: 'p_' + 'f'.repeat(64), file: FILE }); check('somebody it has never seen is nobody', r.status === 401 && r.error === 'who', r);

  // ---------------------------------------------------------------- messages
  const old = await act('say', { kind: 'all', text: 'Before Mia' }); const mia = await join('Mia'); await act('let', { ids: [(await all()).players.find((p) => p.name === 'Mia').id] }); id.Mia = row(await all(), 'Mia').id;
  r = await hello(mia); check('a new player does not get old news', r.msgs.length === 0, r.msgs);
  r = await hello(jake); check('everybody else gets it', r.msgs.length === 1 && r.msgs[0].text === 'Before Mia', r.msgs); const first = r.msgs[0].id;
  r = await hello(jake, { got: first }); check('once shown, it does not come again', r.msgs.length === 0, r.msgs); r = await hello(jake); check('not even later', r.msgs.length === 0, r.msgs);
  r = await all(); check('the owner sees how many have read it', r.messages[0].seen === 1, r.messages);
  await act('role', { id: id['Zoë 🚀 K'], role: 3 }); await act('say', { kind: 'role', target: 3, text: 'Testers only' }); await act('say', { kind: 'player', target: id.Mia, text: 'Hi\nMia <b>' });
  const got = async (p) => (await hello(p)).msgs.map((m) => m.text); r = [await got(jake), await got(zoe), await got(mia)];
  check('a message to a role, or to one player, reaches only them', !r[0].length && r[1].join() === 'Before Mia,Testers only' && r[2].join() === 'Hi\nMia <b>', r);
  r = await act('unsay', { id: (await all()).messages.find((m) => m.text === 'Testers only').id }); check('a message can be taken back', !(await got(zoe)).includes('Testers only'), r.messages);
  r = await act('say', { kind: 'all', text: '   ' }); check('an empty message is not sent', r.status === 400, r);

  // ---------------------------------------------------------------- the suggestion box
  r = await call('suggest', { token: jake.token, text: 'Add a horse I can ride', about: 'V65 normal iPad' }); check('a player sends a suggestion', r.status === 200, r);
  r = await all(); check('and the owner receives it', r.suggestions[0]?.text === 'Add a horse I can ride' && r.suggestions[0].name === 'Jake' && r.suggestions[0].about === 'V65 normal iPad' && r.counts.new === 1, r.suggestions);
  r = await call('suggest', { token: nosy.token, text: 'let me in let me in' }); check('only from people who were let in', r.status === 403, r); r = await call('suggest', { token: jake.token, text: ' ' }); check('not an empty one', r.status === 400, r);
  r = await call('suggest', { token: jake.token, text: 'x'.repeat(5000) }); check('a very long one is cut', r.status === 200 && (await all()).suggestions[0].text.length === 1000, r);
  for (let i = 0; i < 8; i++) r = await call('suggest', { token: jake.token, text: 'spam ' + i }); check('and not a hundred in a row', r.status === 429, r);
  const sid = (await all()).suggestions.at(-1).id; r = await act('done', { id: sid, on: true }); check('the owner ticks one off', r.suggestions.find((s) => s.id === sid).done === 1, r.suggestions); r = await act('bin', { id: sid }); check('or throws it away', !r.suggestions.some((s) => s.id === sid), r.suggestions);

  // ---------------------------------------------------------------- kick, ban, and coming back under another name
  r = await act('kick', { id: id.Mia }); check('kicked: back to waiting', (await hello(mia)).state === 'waiting', r);
  r = await act('ban', { id: id.Jake, why: 'Being mean' }); r = await hello(jake); check('banned: no key, and told why', r.state === 'banned' && r.why === 'Being mean' && !r.key && !r.msgs, r);
  r = await call('suggest', { token: jake.token, text: 'sorry sorry' }); check('banned: no suggestions either', r.status === 403, r);
  const sneaky = await call('join', { code: '123456', name: 'Not Jake' }, { ip: '2.2.2.1' }); await hello(sneaky, {}, { ip: '2.2.2.1' }); r = await all(); check('a new name from a banned player’s connection is pointed out', row(r, 'Not Jake')?.twin === 'Jake' && !row(r, 'Mia')?.twin, r.players);
  r = await act('let', { ids: [id.Jake] }); check('a ban can be lifted', (await hello(jake)).state === 'in', r);
  r = await act('drop', { id: id.Nosy }); check('a player can be forgotten', (await hello(nosy)).status === 401 && !row(r, 'Nosy'), r);

  // ---------------------------------------------------------------- open and closed, code, roles
  r = await act('close', { on: true, note: 'Back at 5' }); check('closed: players stay out and read why', (await hello(jake)).state === 'closed' && (await hello(jake)).note === 'Back at 5' && !(await hello(jake)).key, r);
  r = await hello(zoe); check('testers still get in', r.state === 'in' && r.key === KEY && r.me.cheats === true, r); r = await call('hello', { token: boss, file: FILE }); check('and so does the owner', r.state === 'in' && r.key === KEY && r.me.owner === true && r.waiting >= 1, r);
  await act('close', { on: false }); check('open again', (await hello(jake)).state === 'in', 1);
  r = await act('code'); const next = r.settings.code; check('a new code', /^\d{6}$/.test(next) && next !== '123456', r.settings); r = await call('join', { code: '123456' }, { ip: '3.3.3.3' }); check('the old one is over', r.status === 403, r); check('whoever is in stays in', (await hello(jake)).state === 'in', 1);
  r = await act('code', { code: '12ab' }); check('a code has 6 digits', r.status === 400, r); r = await act('code', { code: '110022' }); check('the owner can choose it', r.settings.code === '110022', r.settings);
  await act('door', { open: true }); r = await call('join', { code: '110022', name: 'Quick' }, { ip: '3.3.3.4' }); check('if the owner wants, the code alone lets people in', r.state === 'in', r); await act('door', { open: false }); r = await call('join', { code: '110022', name: 'Slow' }, { ip: '3.3.3.5' }); check('or not', r.state === 'waiting', r);
  r = await act('saveRole', { name: 'Best friend', color: '#ff88aa', cheats: true, always: false }); const role = r.roles.find((x) => x.name === 'Best friend'); check('a new role', role?.color === '#ff88aa' && role.cheats === 1, r.roles);
  r = await act('role', { id: id.Jake, role: role.id }); r = await hello(jake); check('a player gets it', r.me.role === 'Best friend' && r.me.color === '#ff88aa' && r.me.cheats === true, r);
  r = await act('saveRole', { id: role.id, name: 'Pal', color: 'red;}', cheats: false }); check('a role can be changed, but only to a real colour', r.status === 400, r); r = await act('saveRole', { id: role.id, name: 'Pal', color: '#112233', cheats: false }); check('now it is', (await hello(jake)).me.role === 'Pal', r.roles);
  r = await act('dropRole', { id: role.id }); check('without the role you are a player again', (await hello(jake)).me.role === 'Player', r.roles); r = [await act('dropRole', { id: 1 }), await act('dropRole', { id: 2 }), await act('role', { id: id.Jake, role: 1 })]; check('Owner and Player always stay, and there is one owner', r.every((x) => x.status === 400), r);
  r = [await act('ban', { id: 1 }), await act('kick', { id: 1 }), await act('drop', { id: 1 }), await act('role', { id: 1, role: 2 }), await act('no', { ids: [1] })]; check('the owner cannot lock themself out', (await call('hello', { token: boss })).state === 'in' && (await all()).players.every((p) => p.id !== 1), r);

  // ---------------------------------------------------------------- time played, the password, and odds and ends
  await sql('UPDATE players SET seen = seen - 60, played = 0 WHERE id = ?', id.Jake); await hello(jake, { playing: true }); r = await sql('SELECT played FROM players WHERE id = ?', id.Jake); check('time played is counted', r[0].played >= 60 && r[0].played <= 62, r); await sql('UPDATE players SET seen = seen - 6000 WHERE id = ?', id.Jake); await hello(jake, { playing: true }); r = await sql('SELECT played FROM players WHERE id = ?', id.Jake); check('time away is not', r[0].played <= 62, r);
  r = (await all()).counts.online; check('the owner sees who is there now', r >= 2, r);
  const other = (await call('admin/login', { key: 'k'.repeat(64) })).token; r = await act('password', { old: 'nope', salt: 'ef'.repeat(16), key: 'z'.repeat(64) }); check('a new password needs the old one', r.status === 403, r); r = await act('password', { old: 'k'.repeat(64), salt: 'ef'.repeat(16), key: 'z'.repeat(64) });
  check('then it is changed, and every other device is signed out', r.status === 200 && (await call('admin/all', { token: other })).status === 401 && (await all()).status === 200 && (await call('admin/login', { key: 'k'.repeat(64) })).status === 403, r);
  r = await call('admin/out', { token: boss }); check('signed out is out', (await all()).status === 401, r);
  r = [await call('hello', '{no json'), await call('hello', '[]'), await call('hello', 'null'), await call('hello', { token: { a: 1 } }), await call('join', { code: ['123456'], name: {} }), await call('nothing/here', {}), await call('constructor', {}), await call('admin/do', { token: boss, act: 'constructor' })]; check('nonsense gets a no, never a crash', r.every((x) => x.status >= 400 && x.status < 500), r.map((x) => x.status));
  r = await call('hello', 'x'.repeat(20000)); check('nor does a huge letter', r.status === 413, r); r = [await call('hello', {}), await call('hello', {}, { origin: 'https://evil.test' })]; check('only the game’s own site may read the answers', r[0].cors === SITE && !r[1].cors, r);
  r = JSON.stringify(await sql('SELECT * FROM players')) + JSON.stringify(await sql('SELECT * FROM settings')) + JSON.stringify(await sql('SELECT * FROM sessions')) + JSON.stringify(await sql('SELECT * FROM tries')); check('no address, key or password is kept as it is', !/\d\.\d\.\d\.\d|2001:db8/.test(r) && !r.includes(jake.token) && !r.includes('zzzzz') && !r.includes('TEST-CODE'), r.slice(0, 300));
  // ---------------------------------------------------------------- the free plan: a call may ask the database 50 things at most
  const code = require('fs').readFileSync(process.env.WORKER || require('path').join(__dirname, '../server/worker.js'), 'utf8'), { default: worker } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64')); let asked = 0;
  const wrap = (x) => ({ x, bind: (...a) => wrap(x.bind(...a)), ...Object.fromEntries(['first', 'all', 'run'].map((f) => [f, (...a) => { asked++; return x[f](...a); }])) }), DB = { prepare: (q) => wrap(S.db.prepare(q)), batch: (l) => { asked += l.length; return S.db.batch(l.map((w) => w.x)); } };
  const most = {}, count = async (what, body) => { asked = 0; const a = await (await worker.fetch(new Request(`https://x.test/${what}`, { method: 'POST', headers: { origin: SITE, 'cf-connecting-ip': '3.3.3.3' }, body: JSON.stringify(body) }), { DB, SITES: SITE, SALT: 'x' })).json(); most[body.act || what] = asked; return a; };
  const own = (await count('admin/login', { key: 'z'.repeat(64) })).token; for (let i = 0; i < 100; i++) await sql("INSERT INTO players (token, name, namekey, state, made, seen) VALUES (?, ?, ?, 'waiting', 1, 1)", `crowd${i}`, `Crowd ${i}`, `crowd ${i}`);
  const before = await count('admin/all', { token: own }), crowd = before.players.filter((p) => p.state === 'waiting').map((p) => p.id); r = await count('admin/do', { token: own, act: 'let', ids: crowd }); check('a hundred people can be let in at once', crowd.length === 100 && r.counts.waiting === before.counts.waiting - 100 && r.counts.in === before.counts.in + 100, [crowd.length, before.counts, r.counts]);
  const last = await count('join', { code: (await all0(own)).settings.code, name: 'Last' }); await sql("UPDATE players SET state = 'in' WHERE name = 'Last'"); await count('hello', { token: own, got: 99999, playing: true, file: FILE }); await count('suggest', { token: last.token, text: 'one more' }); await count('admin/do', { token: own, act: 'dropRole', id: 4 }); await count('admin/do', { token: own, act: 'close', on: true, note: 'x' });
  check('and no call asks the database more than the free plan allows', Object.values(most).every((x) => x > 0 && x <= 40), most);
  await S.stop(); console.log(bad ? `${bad} WRONG` : 'ALL GOOD'); process.exitCode = bad ? 1 : 0;
})().catch((e) => { console.log('FAIL', e.stack.slice(0, 900)); process.exit(1); });
