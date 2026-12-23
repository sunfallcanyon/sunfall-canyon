// V44: walk the device quiz through the real buttons and search box
module.exports = async (page, { part, logs }) => {
  const q = () => page.evaluate(() => document.getElementById('qzQ').textContent);
  const sub = () => page.evaluate(() => (document.getElementById('qzSub').hidden ? '' : document.getElementById('qzSub').textContent));
  const opts = () => page.evaluate(() => [...document.querySelectorAll('#qzOpts button')].map((b) => ({ t: b.querySelector('span').textContent, s: (b.querySelector('small') || {}).textContent || '', d: b.disabled })));
  const groups = () => page.evaluate(() => [...document.querySelectorAll('#qzOpts .qz-g')].map((g) => g.textContent));
  const click = async (label) => {
    const ok = await page.evaluate((l) => { const b = [...document.querySelectorAll('#qzOpts button')].find((x) => x.querySelector('span').textContent === l && !x.disabled); if (b) { b.click(); return true; } return false; }, label);
    if (!ok) throw new Error(`no option "${label}" on "${await q()}"`);
  };
  const search = async (txt) => { await page.fill('#qzSearch', txt); return (await opts()).map((o) => o.t); };
  const next = () => page.click('#qzNext');
  const result = () => page.evaluate(() => { const r = window.__t.QZ.result; return { label: r.label, score: r.score, tier: r.tier, head: document.getElementById('qzQ').textContent, sub: document.getElementById('qzSub').textContent }; });
  const open = () => page.evaluate(() => window.__t.openQuiz(true));
  const expect = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); return ok; };
  const shot = (n) => page.screenshot({ path: `shot-q-${n}.png` });

  if (part === 'QUIZ') {
    // A: prebuilt ASUS ROG GM700 with a Ryzen 7 8700F
    await open(); await click('Desktop'); await click('Prebuilt');
    const brands = (await opts()).map((o) => `${o.t} (${o.s})`);
    console.log('BRANDS', brands.join(', '));
    await click('ASUS');
    expect('search "rog gm700"', await search('rog gm700'), ['ROG GM700 (G700 with AMD Ryzen)']);
    expect('search "asus gm700"', await search('asus gm700'), ['ROG GM700 (G700 with AMD Ryzen)']);
    expect('search "gm700tz"', await search('gm700tz'), ['ROG GM700 (G700 with AMD Ryzen)']);
    expect('search "g700"', await search('g700'), ['ROG G700 (Intel)', 'ROG GM700 (G700 with AMD Ryzen)']);
    await search('gm700'); await shot('a-model');
    await click('ROG GM700 (G700 with AMD Ryzen)');
    console.log('CPU Q', await q(), '|', await sub());
    console.log('CPU GROUPS', (await groups()).join(' / '));
    expect('search "8700f"', await search('8700f'), ['Ryzen 7 8700F']);
    expect('search "8700"', await search('8700'), ['Ryzen 7 8700G', 'Ryzen 7 8700F', 'Core i7-8700K', 'Core i7-8700']);
    await search('8700f'); await shot('a-cpu');
    await click('Ryzen 7 8700F');
    console.log('GPU Q', await q());
    // back goes to the processor again, and forward works
    await page.click('#qzBack'); expect('back to processor', await q(), 'Which processor is inside your ROG GM700 (G700 with AMD Ryzen)?');
    await search('8700f'); await click('Ryzen 7 8700F');
    expect('search "9060 xt"', await search('9060 xt'), ['RX 9060 XT 16GB', 'RX 9060 XT 8GB']);
    await click('RX 9060 XT 16GB');
    const ra = await result(); console.log('RESULT A', JSON.stringify(ra)); await shot('a-done');
    await page.evaluate(() => window.__t.closeQuiz());

    // B: built, motherboard not known -> every processor, memory follows the processor
    await open(); await click('Desktop'); await click('Built');
    console.log('BOARD BRANDS', (await opts()).map((o) => `${o.t}${o.s ? ` (${o.s})` : ''}`).join(', '));
    await click('Not sure');
    console.log('B CPU Q', await q(), '|', (await opts()).length, 'options');
    await search('8700f'); await click('Ryzen 7 8700F');
    await search('rtx 4060'); await click('RTX 4060');
    await next(); // 16 GB
    const ddrB = await opts(); console.log('B DDR', JSON.stringify(ddrB));
    expect('B only DDR5 open', ddrB.filter((o) => !o.d).map((o) => o.t), ['DDR5']);
    await click('DDR5'); await next(); await click('NVMe SSD'); await next(); await click('Gold'); await click('A tier'); await next(); await click('Air tower'); await click('Mid tower'); await next(); await click('1440p'); await click('144 Hz'); await click('Windows 11');
    console.log('RESULT B', JSON.stringify(await result()));
    await page.evaluate(() => window.__t.closeQuiz());

    // C: built with a known board still narrows to its socket
    await open(); await click('Desktop'); await click('Built'); await click('ASUS');
    await search('tuf b650-plus'); await click('TUF Gaming B650-Plus WiFi');
    const cpuC = (await opts()).map((o) => o.t);
    console.log('C CPU count', cpuC.length, 'has 8700F', cpuC.includes('Ryzen 7 8700F'), 'has 9850X3D', cpuC.includes('Ryzen 7 9850X3D'), 'has i5', cpuC.some((t) => /Core i5/.test(t)));
    await search('9850'); await click('Ryzen 7 9850X3D');
    await search('9070 gre'); await click('RX 9070 GRE');
    await next();
    const ddrC = await opts(); expect('C board DDR5 only', ddrC.filter((o) => !o.d).map((o) => `${o.t} ${o.s}`), ['DDR5 What your board takes']);
    await page.evaluate(() => window.__t.closeQuiz());

    // D: another brand, nothing known
    await open(); await click('Desktop'); await click('Prebuilt'); await click('Another brand or a local shop');
    await search('not sure'); await click('Not sure');
    await search('not sure'); await click('Not sure');
    console.log('RESULT D', JSON.stringify(await result()));
    await page.evaluate(() => window.__t.closeQuiz());

    // E: an LGA1700 processor without a board takes DDR4 or DDR5
    await open(); await click('Desktop'); await click('Built'); await click('Not sure');
    await search('12400f'); await click('Core i5-12400F'); await search('3060 ti'); await click('RTX 3060 Ti'); await next();
    expect('E DDR4 and DDR5 open', (await opts()).filter((o) => !o.d).map((o) => o.t), ['DDR4', 'DDR5']);
    await page.evaluate(() => window.__t.closeQuiz());

    // F: laptops still search with the brand name typed in
    await open(); await click('Laptop'); await click('ASUS'); await click('ROG Zephyrus');
    const f = await page.evaluate(() => !document.getElementById('qzSearch').hidden);
    if (f) expect('laptop search "asus g14 2024"', await search('asus g14 2024'), ['ROG Zephyrus G14 (2024)']);
    else console.log('F list has no search box (12 or fewer rows), fine');
    await page.evaluate(() => window.__t.closeQuiz());
  }
};
