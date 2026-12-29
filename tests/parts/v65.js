// Tests of version 65: the townspeople's voices have feeling. VOICE: every recording in the page is listened to: does the voice go up
// and down, is a whisper softer than a shout, does the mouth go with the sound, and is it the line as it was recorded?
const fs = require('fs'), path = require('path');
module.exports = async (page, { gwait }) => {
  const { ev, check } = await require('../town.js')(page, { gwait }), ROOT = path.resolve(__dirname, '../..'), P = JSON.parse(fs.readFileSync(path.join(ROOT, 'voices/lines.json'), 'utf8')).people;
  const all = Object.entries(P).flatMap(([w, p]) => Object.keys(p.lines).map((k) => [w, k])), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
  const file = path.resolve(process.env.SRC || path.join(ROOT, 'sunfall-canyon.html')), size = fs.statSync(file).size; check('the game still fits on one page', size < 16 * 1024 * 1024 - 1000, size);
  const none = all.filter(([w, k]) => !((P[w].how || {})[k] || '').trim()); check(`how to say it is written down for every line (${all.length})`, all.length === 504 && !none.length, none.length);
  const R = await ev(async () => {
    const el = document.getElementById('voiceData'), H = JSON.parse(el.dataset.h), text = el.firstChild, x = new OfflineAudioContext(1, 24000, 24000), out = {};
    for (const who in H) for (const key in H[who]) {
      const [at, n, ms, say, lips] = H[who][key], b64 = text.substringData(at, n), bin = atob(b64), a = new Uint8Array(bin.length); let sum = 0; for (let i = 0; i < a.length; i++) { a[i] = bin.charCodeAt(i); sum = (sum * 31 + a[i]) | 0; }
      const d = (await x.decodeAudioData(a.buffer)).getChannelData(0), F = 480, N = Math.floor(d.length / F), e = new Float32Array(N); let top = 0;
      for (let i = 0; i < N; i++) { let s = 0; for (let j = i * F; j < i * F + F; j++) s += d[j] * d[j]; e[i] = Math.sqrt(s / F); top = Math.max(top, e[i]); }
      // how loud the talking is, in decibels
      const talk = [...e].filter((v) => v > top * 0.12), db = 10 * Math.log10(talk.reduce((s, v) => s + v * v, 0) / talk.length);
      // how high the voice is every fiftieth of a second, where there is a tone, in semitones
      const D = new Float32Array(Math.floor(d.length / 3)), tone = new Float32Array(N).fill(NaN); for (let i = 0; i < D.length; i++) D[i] = (d[3 * i] + d[3 * i + 1] + d[3 * i + 2]) / 3;
      for (let i = 0; i < N; i++) {
        const o = i * 160 - 80; if (e[i] < top * 0.1 || o < 0 || o + 440 > D.length) continue; const c = new Float32Array(116); let best = 0;
        for (let g = 15; g < 116; g++) { let s = 0, p = 0, q = 0; for (let j = o; j < o + 320; j += 2) { s += D[j] * D[j + g]; p += D[j] * D[j]; q += D[j + g] * D[j + g]; } c[g] = s / Math.sqrt(p * q + 1e-9); best = Math.max(best, c[g]); }
        if (best > 0.6) { let g = 16; while (g < 115 && !(c[g] > best * 0.9 && c[g] >= c[g - 1] && c[g] >= c[g + 1])) g++; tone[i] = 12 * Math.log2(8000 / g / 100); }
      }
      const high = [...tone].filter((v, i) => Math.abs(v - tone[i - 1]) < 2 && Math.abs(v - tone[i + 1]) < 2).sort((p, q) => p - q); const spread = high.length > 15 ? high[Math.floor(high.length * 0.9)] - high[Math.floor(high.length * 0.1)] : null;
      // the mouth: open while nothing is heard, or shut in the middle of a loud sound
      const M = []; for (let i = 0; i < lips.length; i += 2) for (let j = parseInt(lips[i + 1], 36); j > 0; j--) M.push(lips[i]);
      let still = 0, open = 0, loud = 0, shut = 0; for (let i = 1; i < Math.min(N, M.length) - 1; i++) { if (Math.max(e[i - 1], e[i], e[i + 1]) < top * 0.02) { still++; if ('aeiour'.includes(M[i])) open++; } if (Math.min(e[i - 1], e[i], e[i + 1]) > top * 0.35) { loud++; if (M[i] === '_') shut++; } }
      out[`${who}/${key}`] = { sum, size: bin.length, ms, real: Math.round(d.length / 24), mouth: M.length * 20, say, db, spread, still, open, loud, shut };
    }
    return out;
  });
  const bad = all.filter(([w, k]) => { const b = fs.readFileSync(path.join(ROOT, 'voices', w, k + '.mp3')), r = R[`${w}/${k}`]; let s = 0; for (const c of b) s = (s * 31 + c) | 0; return !r || r.size !== b.length || r.sum !== s || r.say !== P[w].lines[k]; });
  check('the game has each line as it was recorded', !bad.length && Object.keys(R).length === all.length, bad.slice(0, 5));
  const L = all.map(([w, k]) => ({ w, k, how: ((P[w].how || {})[k] || '').split(', then ')[0], ...R[`${w}/${k}`] })), long = L.filter((l) => Math.abs(l.real - l.ms) > 60 || Math.abs(l.mouth - l.ms) > 60 || l.ms > 13000); check('it knows how long each one is, and the mouth moves for just as long', !long.length, long.slice(0, 5).map((l) => [l.w, l.k, l.ms, l.real, l.mouth]));
  const by = Object.keys(P).map((w) => [w, +mid(L.filter((l) => l.w === w && l.spread !== null).map((l) => l.spread)).toFixed(1)]); // for one person this can be some semitones off (creaking counts as a leap), so it is the middle of the nine that counts
  check('their voices go up and down when they talk (semitones)', mid(by.map((b) => b[1])) >= 9, [mid(by.map((b) => b[1])), by]);
  const hush = L.filter((l) => /whisper|hushed/.test(l.how)).map((l) => l.db), cry = L.filter((l) => /shout|scream|cheer/.test(l.how) && !/whisper|hushed/.test(l.how)).map((l) => l.db); check(`a whisper is softer than a shout (${hush.length} whispers, ${cry.length} shouts)`, hush.length > 9 && cry.length > 9 && mean(cry) - mean(hush) > 3, hush.length && cry.length ? [+mean(hush).toFixed(1), +mean(cry).toFixed(1)] : undefined);
  const T = L.reduce((t, l) => ({ still: t.still + l.still, open: t.open + l.open, loud: t.loud + l.loud, shut: t.shut + l.shut }), { still: 0, open: 0, loud: 0, shut: 0 }); check('the mouth is not open while nothing is said', T.open / T.still < 0.05, T.open / T.still); check('and not shut while something is', T.shut / T.loud < 0.04, T.shut / T.loud);
  const off = L.filter((l) => l.loud > 9 && l.shut / l.loud > 0.3); check('not in any one line', off.length < 6, off.slice(0, 8).map((l) => [l.w, l.k, l.shut, l.loud]));
};
