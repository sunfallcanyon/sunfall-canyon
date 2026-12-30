// The game's server for the tests: server/worker.js in the runtime Cloudflare uses, with a database that is gone afterwards.
// WORKER=<file> tests another copy of the server.
const { Miniflare, convertV4MiniflareOptions: options } = require('miniflare'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
exports.start = async ({ sites = 'https://site.test', code = '123456', setup = 'TEST-CODE', port = 0 } = {}) => {
  const mf = new Miniflare(options({ modules: true, script: fs.readFileSync(process.env.WORKER || path.join(ROOT, 'server/worker.js'), 'utf8'), compatibilityDate: '2026-12-01', d1Databases: ['DB'], bindings: { SITES: sites, SALT: 'a salt for the tests' }, host: '127.0.0.1', port }));
  const url = (await mf.ready).href.replace(/\/$/, ''), db = await mf.getD1Database('DB');
  const sql = async (q, ...a) => (await db.prepare(q).bind(...a).all()).results;
  await db.batch(fs.readFileSync(path.join(ROOT, 'server/schema.sql'), 'utf8').replace(/--.*$/gm, '').split(/;\s*\n/).map((s) => s.trim()).filter(Boolean).map((s) => db.prepare(s)));
  await sql('INSERT INTO settings (k, v) VALUES (?, ?), (?, ?)', 'code', code, 'setup', sha(setup));
  // one call to the server: what it says, with the number of the answer in .status
  const call = async (what, body, { ip = '1.1.1.1', origin = 'https://site.test' } = {}) => {
    const r = await mf.dispatchFetch(`${url}/${what}`, { method: 'POST', headers: { origin, 'content-type': 'text/plain', 'cf-connecting-ip': ip }, body: typeof body === 'string' ? body : JSON.stringify(body || {}) }), text = await r.text();
    let j = {}; try { j = JSON.parse(text); } catch (e) { j = { text }; } return { ...j, status: r.status, cors: r.headers.get('access-control-allow-origin') };
  };
  return { url, call, sql, sha, db, stop: () => mf.dispose() };
};
