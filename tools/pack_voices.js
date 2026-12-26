// Puts the townsfolk's voices (voices/<person>/*.mp3) and the words they go with (voices/lines.json) into the game's page.
//
//   node tools/pack_voices.js [page]      the page is sunfall-canyon.html unless you name another
//
// They go in one block, <script id="voiceData">: the text is the clips one after another, each its own piece of base64,
// and data-h says where each one starts, how many characters it takes, how long it lasts (ms), what is said, the shapes the
// mouth makes (voices/<person>/lips.json), and the look on the face:
//   { "nell": { "a1": [start, length, ms, "Coffee's hot...", "_3k4o9...", "smirk"], ... }, ... }
// data-r has what you can say to them (say: line -> your words, or [your words, which line comes next or !what happens]) and
// what they bring up again later (recall: line -> [what you said, the chapters it fits]).
// The game decodes a clip when it is first wanted. Make the clips with tools/make_voices.py.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..'), VOICES = path.join(ROOT, 'voices');

function block() {
  const people = JSON.parse(fs.readFileSync(path.join(VOICES, 'lines.json'), 'utf8')).people, H = {}, files = [];
  for (const [who, p] of Object.entries(people)) for (const key of Object.keys(p.lines)) files.push([who, key, path.join(VOICES, who, key + '.mp3'), p.lines[key], (p.moods || {})[key] || '']);
  const lips = Object.fromEntries(Object.keys(people).map((who) => [who, JSON.parse(fs.readFileSync(path.join(VOICES, who, 'lips.json'), 'utf8'))]));
  const missing = files.filter((f) => !fs.existsSync(f[2])); if (missing.length) throw new Error('not recorded yet: ' + missing.map((f) => f[0] + '/' + f[1]).join(', '));
  // how long each one lasts
  const ms = files.map((f) => Math.round(1000 * +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f[2]]).toString()));
  let text = '';
  files.forEach(([who, key, file, say, mood], i) => { const b = fs.readFileSync(file).toString('base64'); (H[who] ||= {})[key] = [text.length, b.length, ms[i], say, lips[who][key], mood]; text += b; });
  const R = Object.fromEntries(Object.entries(people).map(([who, p]) => [who, { say: p.replies || {}, recall: p.recalls || {} }]));
  const attr = (o) => JSON.stringify(o).replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/</g, '&lt;');
  return { html: `<script type="application/octet-stream" id="voiceData" data-h='${attr(H)}' data-r='${attr(R)}'>${text}</script>`, clips: files.length, size: text.length, secs: ms.reduce((a, b) => a + b, 0) / 1000 };
}

// the page with the voices in it, in place of any that were there
function pack(html) {
  const b = block(), old = /<script type="application\/octet-stream" id="voiceData"[^>]*>[\s\S]*?<\/script>/, at = html.lastIndexOf('</body>');
  if (at < 0) throw new Error('no </body> in that page');
  return { ...b, html: old.test(html) ? html.replace(old, () => b.html) : html.slice(0, at) + b.html + '\n' + html.slice(at) };
}
module.exports = { pack };

if (require.main === module) {
  const file = path.resolve(process.argv[2] || path.join(ROOT, 'sunfall-canyon.html')), r = pack(fs.readFileSync(file, 'utf8'));
  fs.writeFileSync(file, r.html);
  console.log(`${r.clips} clips, ${r.secs.toFixed(0)} s, ${(r.size / 1e6).toFixed(2)} MB → ${file}`);
}
