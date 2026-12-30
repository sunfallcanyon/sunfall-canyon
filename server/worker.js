// The game's server. It keeps the list of players and lets them in, hands the key to the locked game only to those who are
// in, carries messages and suggestions, and answers the admin panel, which only the owner's password opens.
// It runs as a Cloudflare Worker with a D1 database: see server/README.md. Every call is a POST with JSON in it.
const MINUTE = 60, DAY = 86400, OWNER = 1, PLAYER = 2;   // (OWNER is a player and a role)
const now = () => Math.floor(Date.now() / 1000);
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const secret = (kind) => kind + hex(crypto.getRandomValues(new Uint8Array(32)));   // a key for a device: p_… for a player, a_… for the owner
class No extends Error { constructor(status, error, more) { super(error); Object.assign(this, { status, more }); } }

// what people type: no control characters or tricks with the direction of the writing, and not too long
const line = (s, max) => (typeof s === 'string' ? [...s.normalize('NFC').replace(/\p{C}|\p{Zl}|\p{Zp}/gu, '').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim() : '');
const letter = (s, max) => (typeof s === 'string' ? [...s.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[^\n\P{C}]|\p{Zl}|\p{Zp}/gu, '').replace(/\n{3,}/g, '\n\n').trim()].slice(0, max).join('').trim() : '');
const nick = (s) => { const n = typeof s === 'string' ? line(s, 99) : '', size = [...n].length; if (size < 2 || size > 20 || !/[\p{L}\p{N}]/u.test(n) || /^(the )?(owner|admin\w*|mod(erator)?|staff|support|system)$/i.test(n)) throw new No(400, 'name'); return n; };
const idOf = (v) => { if (!Number.isInteger(v) || v < 1) throw new No(400, 'id'); return v; };

// at most `max` tries at something until `time` has gone by: how long to wait, or 0
async function tries(db, k, max, time) {
  const t = now(), r = await db.prepare('INSERT INTO tries (k, n, till) VALUES (?1, 1, ?2) ON CONFLICT (k) DO UPDATE SET n = CASE WHEN till <= ?3 THEN 1 ELSE n + 1 END, till = CASE WHEN till <= ?3 THEN ?2 ELSE till END RETURNING n, till').bind(k, t + time, t).first();
  if (r.n > max) throw new No(429, 'wait', { seconds: Math.max(1, r.till - t) });
}
const forgive = (db, k) => db.prepare('DELETE FROM tries WHERE k = ?').bind(k).run();
const setting = (db, k, v) => (v === null ? db.prepare('DELETE FROM settings WHERE k = ?').bind(k) : db.prepare('INSERT INTO settings (k, v) VALUES (?1, ?2) ON CONFLICT (k) DO UPDATE SET v = ?2').bind(k, v));
const settings = async (db) => Object.fromEntries((await db.prepare('SELECT k, v FROM settings').all()).results.map((r) => [r.k, r.v]));

// ---------------------------------------------------------------- players
const FOR = "(m.kind = 'all' OR (m.kind = 'role' AND m.target = p.role) OR (m.kind = 'player' AND m.target = p.id))";   // is message m for player p?
async function whois(db, token) {
  if (typeof token !== 'string' || !/^[ap]_[0-9a-f]{64}$/.test(token)) throw new No(401, 'who');
  const boss = token[0] === 'a'; if (boss) await signedIn(db, token);
  const p = await db.prepare('SELECT p.*, r.name AS rname, r.color, r.cheats, r.always FROM players p JOIN roles r ON r.id = p.role WHERE p.token = ?').bind(boss ? 'owner' : await sha(token)).first();
  if (!p) throw new No(401, 'who'); return p;
}
const PLAYERS = {
  // the 6-digit code, and then a name
  async join(db, q, net) {
    await tries(db, 'code ' + net, 10, 10 * MINUTE); const s = await settings(db); if (typeof q.code !== 'string' || !s.code || q.code !== s.code) throw new No(403, 'code');
    await forgive(db, 'code ' + net); if (q.name === undefined) return { name: true, open: s.door === 'open' };
    const name = nick(q.name), t = now(), token = secret('p_'); await tries(db, 'new ' + net, 20, 60 * MINUTE);
    if ((await db.prepare("SELECT count(*) AS n FROM players WHERE state = 'waiting'").first()).n >= 300) throw new No(429, 'full');
    const made = await db.prepare('INSERT INTO players (token, name, namekey, state, device, net, made, seen, msg) VALUES (?, ?, ?, ?, ?, ?, ?, ?, (SELECT coalesce(max(id), 0) FROM messages)) ON CONFLICT (namekey) DO NOTHING RETURNING id')
      .bind(await sha(token), name, name.normalize('NFKC').toLowerCase(), s.door === 'open' ? 'in' : 'waiting', line(q.device, 20), net, t, t).first();
    if (!made) throw new No(409, 'taken'); return { token, ...(await PLAYERS.hello(db, { ...q, token }, net)) };
  },
  // "here I am": every page of the game says it now and then, and hears how things stand
  async hello(db, q, net) {
    const p = await whois(db, q.token), t = now(), s = await settings(db), away = t - p.seen, out = [];
    if (away >= 55) out.push(db.prepare('UPDATE players SET seen = ?, played = played + ?, net = ? WHERE id = ?').bind(t, q.playing === true && away <= 150 ? away : 0, net, p.id));   // (once a minute is enough: the free plan counts what is written)
    if (Number.isInteger(q.got) && q.got > p.msg) {
      out.push(db.prepare(`UPDATE messages AS m SET seen = seen + 1 WHERE m.id > ?1 AND m.id <= ?2 AND EXISTS (SELECT 1 FROM players p WHERE p.id = ?3 AND ${FOR})`).bind(p.msg, q.got, p.id), db.prepare('UPDATE players SET msg = min(?, (SELECT coalesce(max(id), 0) FROM messages)) WHERE id = ?').bind(q.got, p.id));
    }
    if (out.length) await db.batch(out);
    const state = p.state === 'in' && s.closed && !p.always ? 'closed' : p.state, owner = p.id === OWNER, a = { state, me: { name: p.name, role: p.rname, color: p.color, cheats: !!p.cheats, owner }, every: { waiting: 5, in: 25, closed: 20 }[state] || 60 };
    if (state === 'banned') a.why = p.why; if (state === 'closed') a.note = s.note || ''; if (state !== 'in') return a;
    if (typeof q.file === 'string') a.key = (await db.prepare('SELECT key FROM games WHERE file = ?').bind(q.file).first())?.key || null;
    a.msgs = (await db.prepare(`SELECT m.id, m.text, m.made, m.kind FROM messages m JOIN players p ON p.id = ?1 WHERE m.id > max(p.msg, ?2) AND ${FOR} ORDER BY m.id LIMIT 20`).bind(p.id, Number.isInteger(q.got) ? q.got : 0).all()).results;
    if (owner) a.waiting = (await db.prepare("SELECT count(*) AS n FROM players WHERE state = 'waiting'").first()).n; return a;
  },
  async suggest(db, q) {
    const p = await whois(db, q.token); if (p.state !== 'in') throw new No(403, 'out'); const text = letter(q.text, 1000); if ([...text].length < 3) throw new No(400, 'short');
    await tries(db, 'suggest ' + p.id, 6, 10 * MINUTE); await db.prepare('INSERT INTO suggestions (player, name, text, about, made) VALUES (?, ?, ?, ?, ?)').bind(p.id, p.name, text, line(q.about, 80), now()).run(); return {};
  },
};

// ---------------------------------------------------------------- the owner. The panel's password never comes here: the browser
// turns it into a long key (a slow sum, so that guessing takes ages), and only the hash of that key is kept
async function signedIn(db, token) {
  if (typeof token !== 'string' || !/^a_[0-9a-f]{64}$/.test(token)) throw new No(401, 'who');
  const h = await sha(token), t = now(), s = await db.prepare('SELECT seen FROM sessions WHERE token = ?').bind(h).first(); if (!s || t - s.seen > 60 * DAY) throw new No(401, 'who');
  if (t - s.seen > DAY) await db.prepare('UPDATE sessions SET seen = ? WHERE token = ?').bind(t, h).run(); return h;
}
const newKey = async (q) => { if (![q.salt, q.key].every((x) => typeof x === 'string' && /^[0-9a-z]{32,128}$/.test(x))) throw new No(400, 'key'); return JSON.stringify({ salt: q.salt, hash: await sha(q.key) }); };
async function signIn(db) { const token = secret('a_'), t = now(); await db.prepare('INSERT INTO sessions (token, made, seen) VALUES (?, ?, ?)').bind(await sha(token), t, t).run(); return { token }; }
async function tidy(db) {   // now and then: what nobody needs any more
  const t = now(); await db.batch([db.prepare('DELETE FROM tries WHERE till < ?').bind(t), db.prepare('DELETE FROM sessions WHERE seen < ?').bind(t - 60 * DAY), db.prepare("DELETE FROM players WHERE state = 'waiting' AND seen < ?").bind(t - 30 * DAY), db.prepare("UPDATE players SET net = '' WHERE state = 'in' AND seen < ? AND net != ''").bind(t - 60 * DAY)]);
}
async function everything(db) {
  const LIST = 'SELECT p.id, p.name, p.role, p.state, p.why, p.device, p.made, p.seen, p.played', t = now(), one = (r) => r.results[0].n;
  const [set, roles, waiting, inside, out, nWait, nIn, nOut, online, messages, suggestions, fresh] = await db.batch([
    'SELECT k, v FROM settings', 'SELECT * FROM roles ORDER BY id',
    `${LIST}, (SELECT b.name FROM players b WHERE b.net = p.net AND p.net != '' AND b.state = 'banned' LIMIT 1) AS twin FROM players p WHERE p.state = 'waiting' ORDER BY p.made LIMIT 100`,
    `${LIST} FROM players p WHERE p.state = 'in' AND p.id != ${OWNER} ORDER BY p.seen DESC LIMIT 300`, `${LIST} FROM players p WHERE p.state IN ('banned', 'no') ORDER BY p.seen DESC LIMIT 100`,
    "SELECT count(*) AS n FROM players WHERE state = 'waiting'", `SELECT count(*) AS n FROM players WHERE state = 'in' AND id != ${OWNER}`, "SELECT count(*) AS n FROM players WHERE state IN ('banned', 'no')", `SELECT count(*) AS n FROM players WHERE state = 'in' AND seen > ${t - 100} AND id != ${OWNER}`,
    "SELECT m.*, (SELECT name FROM players WHERE m.kind = 'player' AND id = m.target) AS who FROM messages m ORDER BY m.id DESC LIMIT 30", 'SELECT * FROM suggestions ORDER BY done, id DESC LIMIT 200', 'SELECT count(*) AS n FROM suggestions WHERE done = 0'].map((q) => db.prepare(q)));
  const s = Object.fromEntries(set.results.map((r) => [r.k, r.v]));
  return { now: t, settings: { code: s.code || '', open: s.door === 'open', closed: !!s.closed, note: s.note || '' }, roles: roles.results, players: [...waiting.results, ...inside.results, ...out.results], messages: messages.results, suggestions: suggestions.results, counts: { waiting: one(nWait), in: one(nIn), out: one(nOut), online: one(online), new: one(fresh) } };
}
const move = (state) => async (db, q) => {
  const ids = (Array.isArray(q.ids) ? q.ids : [q.id]).map(idOf); if (!ids.length || ids.length > 100 || ids.includes(OWNER)) throw new No(400, 'id');
  await db.prepare('UPDATE players SET state = ?, why = ? WHERE id IN (SELECT value FROM json_each(?))').bind(state, state === 'banned' ? line(q.why, 200) : '', JSON.stringify(ids)).run();   // (one question to the database, however many they are: the free plan allows 50 in a call)
};
const ACTS = {   // what the owner can do
  let: move('in'), no: move('no'), kick: move('waiting'), ban: move('banned'),
  async drop(db, q) { if (idOf(q.id) === OWNER) throw new No(400, 'id'); await db.prepare('DELETE FROM players WHERE id = ?').bind(q.id).run(); },
  async role(db, q) { if (idOf(q.id) === OWNER || idOf(q.role) === OWNER) throw new No(400, 'id'); await db.prepare('UPDATE players SET role = ?1 WHERE id = ?2 AND EXISTS (SELECT 1 FROM roles WHERE id = ?1)').bind(q.role, q.id).run(); },
  async say(db, q) {
    const text = letter(q.text, 500), kind = q.kind; if (!text) throw new No(400, 'short'); if (!['all', 'role', 'player'].includes(kind)) throw new No(400, 'kind');
    await db.prepare('INSERT INTO messages (kind, target, text, made) VALUES (?, ?, ?, ?)').bind(kind, kind === 'all' ? 0 : idOf(q.target), text, now()).run();
  },
  async unsay(db, q) { await db.prepare('DELETE FROM messages WHERE id = ?').bind(idOf(q.id)).run(); },
  async done(db, q) { await db.prepare('UPDATE suggestions SET done = ? WHERE id = ?').bind(q.on ? 1 : 0, idOf(q.id)).run(); },
  async bin(db, q) { await db.prepare('DELETE FROM suggestions WHERE id = ?').bind(idOf(q.id)).run(); },
  async code(db, q) {
    let code = q.code; if (code === undefined) { const old = (await settings(db)).code; do code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0'); while (code === old); }
    if (typeof code !== 'string' || !/^\d{6}$/.test(code)) throw new No(400, 'code'); await setting(db, 'code', code).run();
  },
  async door(db, q) { await setting(db, 'door', q.open ? 'open' : null).run(); },
  async close(db, q) { await db.batch([setting(db, 'closed', q.on ? '1' : null), setting(db, 'note', q.on ? letter(q.note, 300) : null)]); },
  async saveRole(db, q) {
    const name = line(q.name, 20), color = q.color, can = [q.cheats ? 1 : 0, q.always ? 1 : 0]; if (!name || typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) throw new No(400, 'role');
    if (q.id !== undefined) { await db.prepare('UPDATE roles SET name = ?, color = ?, cheats = ?, always = ? WHERE id = ?').bind(name, color, ...(idOf(q.id) === OWNER ? [1, 1] : can), q.id).run(); return; }
    if ((await db.prepare('SELECT count(*) AS n FROM roles').first()).n >= 20) throw new No(400, 'full'); await db.prepare('INSERT INTO roles (name, color, cheats, always) VALUES (?, ?, ?, ?)').bind(name, color, ...can).run();
  },
  async dropRole(db, q) { if (idOf(q.id) <= PLAYER) throw new No(400, 'id'); await db.batch([db.prepare('UPDATE players SET role = ? WHERE role = ?').bind(PLAYER, q.id), db.prepare("DELETE FROM messages WHERE kind = 'role' AND target = ?").bind(q.id), db.prepare('DELETE FROM roles WHERE id = ?').bind(q.id)]); },
  async password(db, q, h) {
    const v = await newKey(q), a = JSON.parse((await settings(db)).admin); if (typeof q.old !== 'string' || (await sha(q.old)) !== a.hash) throw new No(403, 'password');
    await db.batch([setting(db, 'admin', v), db.prepare('DELETE FROM sessions WHERE token != ?').bind(h)]);
  },
};
const ADMIN = {
  async door(db) { const a = JSON.parse((await settings(db)).admin || 'null'); return { fresh: !a, salt: a ? a.salt : '' }; },
  // the first password (or a new one, if it was forgotten) needs a one-time code, which is put into the database by hand
  async setup(db, q, net) {
    await tries(db, 'setup ' + net, 10, 15 * MINUTE); const s = await settings(db), code = typeof q.setup === 'string' ? q.setup.toUpperCase().replace(/[^0-9A-Z]+/g, '-').replace(/^-|-$/g, '') : '';
    if (!s.setup || (await sha(code)) !== s.setup) throw new No(403, 'setup'); await db.batch([setting(db, 'admin', await newKey(q)), setting(db, 'setup', null), db.prepare('DELETE FROM sessions')]); await forgive(db, 'setup ' + net); return signIn(db);
  },
  async login(db, q, net) {
    await tries(db, 'login ' + net, 10, 15 * MINUTE); const a = JSON.parse((await settings(db)).admin || 'null'); if (!a || typeof q.key !== 'string' || (await sha(q.key)) !== a.hash) throw new No(403, 'password');
    await forgive(db, 'login ' + net); await tidy(db); return signIn(db);
  },
  async all(db, q) { await signedIn(db, q.token); return everything(db); },
  async do(db, q) { const h = await signedIn(db, q.token); if (typeof q.act !== 'string' || !Object.hasOwn(ACTS, q.act)) throw new No(400, 'act'); await ACTS[q.act](db, q, h); return everything(db); },
  async out(db, q) { const h = await signedIn(db, q.token); await db.prepare('DELETE FROM sessions WHERE token = ?').bind(h).run(); return {}; },
};

export default {
  async fetch(req, env) {
    const from = req.headers.get('origin') || '', head = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'origin', ...(env.SITES.split(' ').includes(from) ? { 'access-control-allow-origin': from } : {}) }, say = (status, j) => new Response(JSON.stringify(j), { status, headers: head });
    if (req.method !== 'POST') return new Response('Sunfall Canyon', { headers: { 'content-type': 'text/plain' } });
    try {
      const text = await req.text(); if (text.length > 12000) throw new No(413, 'long'); let q = null; try { q = JSON.parse(text); } catch (e) { /* not JSON */ } if (!q || typeof q !== 'object' || Array.isArray(q)) throw new No(400, 'json');
      const path = new URL(req.url).pathname.slice(1), admin = path.startsWith('admin/'), table = admin ? ADMIN : PLAYERS, name = admin ? path.slice(6) : path; if (!Object.hasOwn(table, name)) throw new No(404, 'what');
      // who is calling, for the limits: a scrambled address, of a home's whole connection where there are many
      const ip = req.headers.get('cf-connecting-ip') || '', home = ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip, net = (await sha(`${env.SALT} ${home}`)).slice(0, 20);
      return say(200, await table[name](env.DB, q, net));
    } catch (e) {
      if (e instanceof No) return say(e.status, { error: e.message, ...e.more }); console.error(e.stack || e); return say(500, { error: 'server' });
    }
  },
};
