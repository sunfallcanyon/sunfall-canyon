// The letters the game and the site really use. They come from Google Fonts and are wider than a computer's own, so what fits
// with the one may not fit with the other. Fetched once and kept in tests/out/fonts; without the internet a test makes do.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const DIR = path.join(__dirname, 'out/fonts'), UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
async function get(url) {
  const f = path.join(DIR, crypto.createHash('sha1').update(url).digest('hex').slice(0, 16));
  if (!fs.existsSync(f)) {
    const r = await fetch(url, { headers: { 'user-agent': UA } }); if (!r.ok) throw new Error(`${r.status} for ${url}`);
    fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(`${f}.${process.pid}`, Buffer.from(await r.arrayBuffer())); fs.renameSync(`${f}.${process.pid}`, f);
  }
  return fs.readFileSync(f);
}
module.exports = {
  // answers a page that asks for them (false: it asked for something else)
  async serve(route) {
    const url = route.request().url(), css = url.startsWith('https://fonts.googleapis.com/'); if (!css && !url.startsWith('https://fonts.gstatic.com/')) return false;
    const body = process.env.PLAIN ? null : await get(url).catch((e) => { console.log('no web fonts:', e.message.slice(0, 120)); return null; });
    await (body ? route.fulfill({ status: 200, contentType: css ? 'text/css' : 'font/woff2', headers: { 'access-control-allow-origin': '*' }, body }) : css ? route.fulfill({ status: 200, contentType: 'text/css', body: '' }) : route.abort()); return true;
  },
  // waits until a page has them: how many of the six came
  ready: async (page) => {
    for (let i = 0; i < 40; i++) { if (await page.evaluate(() => document.fonts.size > 0)) break; await new Promise((r) => setTimeout(r, 50)); }
    return page.evaluate(() => Promise.all(['500 16px Unbounded', '800 16px Unbounded', '400 16px Manrope', '700 16px Manrope', '500 16px "JetBrains Mono"', '700 16px "JetBrains Mono"'].map((f) => document.fonts.load(f))).then((l) => l.filter((x) => x.length).length));
  },
};
