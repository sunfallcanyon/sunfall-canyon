// Locks the game for the public site: there it is encrypted, and only the server (server/README.md) has the key.
//   node tools/lock_site.js      after every change to the game
// It writes lock.json and game-….bin next to index.html, and prints the line for the server's database that gives it the key.
// Give the server the key first, then commit and push the two files.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..'), OUT = path.resolve(process.env.OUT || ROOT), SRC = path.resolve(process.env.SRC || path.join(ROOT, 'sunfall-canyon.html'));
const sha = (...a) => { const h = crypto.createHash('sha256'); a.forEach((x) => h.update(x)); return h.digest(); };

// the key is worked out from the game: the same game gives the same file and the same key, and a changed one a new key
const zip = zlib.gzipSync(fs.readFileSync(SRC), { level: 9 }), key = sha('the key to this game', zip), iv = sha('and where it starts', zip).subarray(0, 12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
const game = Buffer.concat([iv, c.update(zip), c.final(), c.getAuthTag()]), file = `game-${sha(game).toString('hex').slice(0, 10)}.bin`, version = +(fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8').match(/This is version (\d+)/) || [0, 0])[1];
for (const f of fs.readdirSync(OUT)) if (/^game-[0-9a-f]{10}\.bin$/.test(f) && f !== file) fs.unlinkSync(path.join(OUT, f));
fs.writeFileSync(path.join(OUT, file), game); fs.writeFileSync(path.join(OUT, 'lock.json'), JSON.stringify({ version, file, size: game.length }, null, 1) + '\n');
console.log(`INSERT OR REPLACE INTO games (file, key) VALUES ('${file}', '${key.toString('base64')}');`);
