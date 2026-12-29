// Locks the public site: the game on it is encrypted, and only the 6-digit code opens it.
//   node tools/lock_site.js               makes up a new code and prints it. Everybody has to type the new one, also who was in before
//   CODE=123456 node tools/lock_site.js   uses this code. If it is the one already in use (after a change to the game), nobody has to type it again
// It writes lock.json and game-….bin next to index.html, the page that asks for the code. Commit and push them, and the site
// follows. The code itself is saved nowhere: never write it down in this repo.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..'), OUT = path.resolve(process.env.OUT || ROOT), SRC = path.resolve(process.env.SRC || path.join(ROOT, 'sunfall-canyon.html')), LOCK = path.join(OUT, 'lock.json');
const ROUNDS = 3000000;   // how much work one try is: about half a second, so that trying them all takes long
const code = process.env.CODE || String(crypto.randomInt(1e6)).padStart(6, '0');
if (!/^\d{6}$/.test(code)) { console.error('The code has to be 6 digits'); process.exit(1); }

const sha = (...a) => { const h = crypto.createHash('sha256'); a.forEach((x) => h.update(x)); return h.digest(); };
const seal = (key, iv, data) => { const c = crypto.createCipheriv('aes-256-gcm', key, iv); return Buffer.concat([iv, c.update(data), c.final(), c.getAuthTag()]); };
const unseal = (key, b) => { const d = crypto.createDecipheriv('aes-256-gcm', key, b.subarray(0, 12)); d.setAuthTag(b.subarray(-16)); return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]); };
const from = (salt) => crypto.pbkdf2Sync(code, salt, ROUNDS, 32, 'sha256');

// the game has a key of its own, worked out from the game: the same game gives the same file, so a new code changes lock.json only
const zip = zlib.gzipSync(fs.readFileSync(SRC), { level: 9 }), own = sha('the key to this game', zip), game = seal(own, sha('and where it starts', zip).subarray(0, 12), zip), file = `game-${sha(game).toString('hex').slice(0, 10)}.bin`;
for (const f of fs.readdirSync(OUT)) if (/^game-[0-9a-f]{10}\.bin$/.test(f) && f !== file) fs.unlinkSync(path.join(OUT, f));
fs.writeFileSync(path.join(OUT, file), game);

// and that key is locked away with the code
let salt = null; try { const l = JSON.parse(fs.readFileSync(LOCK, 'utf8')), s = Buffer.from(l.salt, 'base64'); if (l.rounds === ROUNDS) { unseal(from(s), Buffer.from(l.key, 'base64')); salt = s; } } catch (e) { /* no lock yet, or another code */ }
const same = !!salt; salt ||= crypto.randomBytes(16);
fs.writeFileSync(LOCK, JSON.stringify({ rounds: ROUNDS, salt: salt.toString('base64'), key: seal(from(salt), crypto.randomBytes(12), own).toString('base64'), file, size: game.length }, null, 1) + '\n');
console.log(`The code is ${code}${same ? ' (still the same)' : ''}`);
