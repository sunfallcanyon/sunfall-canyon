// V66: the device quiz is now the Graphics finder. FINDER walks it through the real buttons and search box,
// LISTS goes through every device of every list and checks where it ends up.
module.exports = async (page, { part }) => {
  const ev = (f, a) => page.evaluate(f, a);
  const text = (id) => ev((i) => document.getElementById(i).textContent.trim(), id);
  const q = () => text('qzQ');
  const opts = () => ev(() => [...document.querySelectorAll('#qzOpts button')].map((b) => ({ t: b.querySelector('span').textContent, s: (b.querySelector('small') || {}).textContent || '' })));
  const names = async () => (await opts()).map((o) => o.t);
  const click = async (label) => {
    const ok = await ev((l) => { const b = [...document.querySelectorAll('#qzOpts button')].find((x) => x.querySelector('span').textContent === l && !x.disabled); if (b) { b.click(); return true; } return false; }, label);
    if (!ok) throw new Error(`no option "${label}" on "${await q()}"`);
  };
  const search = async (txt) => { await page.fill('#qzSearch', txt); return names(); };
  const searchable = () => ev(() => !document.getElementById('qzSearch').hidden);
  const result = () => ev(() => { const r = window.__t.QZ.result; return { label: r.label, tier: r.tier, score: r.score }; });
  const finished = () => ev(() => !document.getElementById('qzDone').hidden);
  const open = () => ev(() => window.__t.openQuiz(true));
  const close = () => ev(() => window.__t.closeQuiz());
  const check = (name, ok, more = '') => console.log(ok ? 'PASS' : 'FAIL', name, more);
  const same = (name, got, want) => check(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got) === JSON.stringify(want) ? '' : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  const shot = (n) => page.screenshot({ path: `shot-f-${page.viewportSize().width}-${n}.png` });
  const OUT = "Mine isn't in the list";
  const TIERS = ['Potato', 'Low', 'Medium', 'High', 'Ultra'];

  if (part === 'FINDER') {
    // the new name
    same('menu button', await text('quizBtn'), 'Graphics finder Recommended');
    check('the word quiz is gone from the menu and the dialog', !/quiz/i.test(await ev(() => document.getElementById('title').textContent + document.getElementById('quiz').textContent)));
    await shot('menu');
    await page.click('#quizBtn');
    same('its first question', [await text('qzStep'), await q()], ['Graphics finder · question 1', 'What are you playing on?']);
    same('its six kinds', await names(), ['Phone', 'Tablet', 'Desktop', 'Console', 'VR', 'Laptop']);
    check('it can be typed into straight away', await searchable());
    await shot('first');

    // the phone that was missing, by typing it on the very first question
    same('type "iphone 18 pro"', await search('iphone 18 pro'), ['iPhone 18 Pro', 'iPhone 18 Pro Max']);
    same('type "iphone 18" (the plain one is not out)', await search('iphone 18'), ['iPhone 18 Pro', 'iPhone 18 Pro Max']);
    same('type it without spaces', await search('iphone18promax'), ['iPhone 18 Pro Max']);
    await search('iphone 18 pro'); await shot('typed');
    await click('iPhone 18 Pro');
    check('one tap finishes it', await finished());
    const r = await result(); check('iPhone 18 Pro is Ultra', r.label === 'iPhone 18 Pro' && r.tier === 4, JSON.stringify(r)); await shot('done');
    await page.click('#qzBack'); same('Back undoes the whole pick', await q(), 'What are you playing on?');

    // and by tapping through
    await click('Phone'); check('brands can be typed into', await searchable());
    await click('Apple'); await click('iPhone Pro Max'); check('iPhone 18 Pro Max is in its list', (await names()).includes('iPhone 18 Pro Max'));
    await click('iPhone 18 Pro Max'); same('tapped result', (await result()).label, 'iPhone 18 Pro Max'); await close();
    await open(); await click('Phone'); await click('Apple'); check('the folding iPhone has a line', (await names()).includes('iPhone Duo')); await close();

    // other new devices, typed the way people write them
    const typed = [['s26 ultra', 'Samsung Galaxy S26 Ultra', 4], ['z fold 8 ultra', 'Samsung Galaxy Z Fold8 Ultra', 4], ['pixel 11 pro xl', 'Google Pixel 11 Pro XL', 4], ['oneplus 16', 'OnePlus 16', 4],
      ['s24 plus', 'Samsung Galaxy S24+', 3], ['galaxy a17 5g', 'Samsung Galaxy A17 5G', 1], ['moto g power 2024', 'Motorola moto g power 5G (2024)', 1], ['redmi note 14 pro plus', 'Xiaomi Redmi Note 14 Pro+', 3], ['nothing 3a', 'Nothing Phone (3a)', 2], ['iphone se 3rd', 'iPhone SE (3rd generation)', 3],
      ['steam machine', 'Steam Machine', 3], ['steam frame', 'Steam Frame', 2], ['switch 2', 'Switch 2', 2], ['rog xbox ally x20', 'ROG Xbox Ally X20', 3]];
    for (const [t, want, tier] of typed) {
      await open(); const got = await search(t);
      if (!got.includes(want)) { check(`type "${t}"`, false, `got ${JSON.stringify(got.slice(0, 6))}`); await close(); continue; }
      await click(want); const x = (await finished()) ? await result() : {};
      check(`type "${t}"`, x.label === want && x.tier === tier, `${x.label} ${x.score} ${TIERS[x.tier]}`); await close();
    }
    await open(); same('type "ipad mini a20"', await search('ipad mini a20'), ['iPad mini (A20 Pro), 2026']); await click('iPad mini (A20 Pro), 2026'); check('iPad mini 2026', (await result()).tier === 4, JSON.stringify(await result())); await close();

    // what people really type: storage sizes, small words, a mistake, or just the kind of thing it is
    await open(); same('type "iphone 15 pro max 256gb"', await search('iphone 15 pro max 256gb'), ['iPhone 15 Pro Max']); same('type "my samsung galaxy s24 ultra 5g"', await search('my samsung galaxy s24 ultra 5g'), ['Samsung Galaxy S24 Ultra']);
    same('type "nothing phone 2": the exact one is first', (await search('nothing phone 2'))[0], 'Nothing Phone (2)');
    check('type "ipone 18 pro": still finds it', (await search('ipone 18 pro')).includes('iPhone 18 Pro'), (await names()).slice(0, 5).join(', ')); await page.press('#qzSearch', 'Enter'); same('Enter leaves close matches alone', await q(), 'What are you playing on?');
    same('type "macbook air 13 m4"', (await search('macbook air 13 m4')), ['MacBook Air 13 and 15-inch, 2025']); check('type "galexy s26 ultra"', (await search('galexy s26 ultra'))[0] === 'Samsung Galaxy S26 Ultra', (await names()).slice(0, 5).join(', ')); same('type "ipad pro 13 m5"', await search('ipad pro 13 m5'), ['iPad Pro 11 and 13-inch, 2025']);
    same('type "samsung s23fe"', await search('samsung s23fe'), ['Samsung Galaxy S23 FE']); same('type a graphics card: the computers ask for it', await search('rtx 5060 ti'), ['Desktop', 'Laptop']); same('type a processor', await search('ryzen 7 8700f'), ['Desktop', 'Laptop']);
    same('type "computer"', (await search('computer')).slice(0, 2), ['Desktop', 'Laptop']); await click('Desktop'); same('a kind found by typing goes on', await q(), 'Is your desktop prebuilt, or did you build it?'); await close();

    // computers still get their processor and graphics questions
    await open(); await search('surface laptop ultra'); await click('Microsoft Surface Laptop Ultra'); same('a typed laptop goes on to its processor', await q(), 'Which processor does it have?');
    await search('n1x'); check('its processor is there', (await names()).length > 0, (await names()).join(', ')); await close();
    await open(); await search('gm700'); await click('ROG GM700 (G700 with AMD Ryzen)'); same('a typed desktop goes on to its processor', await q(), 'Which processor is inside your ROG GM700 (G700 with AMD Ryzen)?'); await close();

    // nothing found: the finder still leads somewhere
    await open(); same('nonsense on the first question keeps the six kinds', await search('zzqqx'), ['Phone', 'Tablet', 'Desktop', 'Console', 'VR', 'Laptop']);
    check('and says so', /Nothing/.test(await ev(() => document.querySelector('#qzOpts .note').textContent))); await shot('nothing');
    await click('Phone'); await click('Samsung'); await click('Galaxy A'); check('a long list ends with a way out', (await names()).pop() === OUT);
    same('nonsense in a model list leaves the way out', await search('zzqqx'), [OUT]);
    check('close matches in a list keep the way out', (await search('glaxy a57')).join() === ['Galaxy A57', OUT].join(), (await names()).join(', '));
    await click(OUT); await click('1 to 3 years'); await shot('price'); await click('Under $200');
    const cheap = await result(); check('an unlisted cheap Samsung phone', /Samsung phone/.test(cheap.label) && cheap.tier === 1, JSON.stringify(cheap)); await close();
    await open(); await click('Laptop'); await click('Another brand'); same('an unlisted laptop is asked for its processor', await q(), 'Which processor does it have?'); await close();
    await open(); await click('Desktop'); await click('Built'); await click('ASUS'); await search('zzqqx'); await click(OUT); check('an unlisted board opens every processor', (await names()).includes('Core i7-8700K') && (await names()).includes('Ryzen 7 9800X3D')); await close();

    // the keyboard: Enter takes the first match and only a match, letters go into the box wherever the focus is
    await open(); await page.fill('#qzSearch', 'iphone 18 pro'); await page.press('#qzSearch', 'Enter'); same('Enter takes the first match', (await finished()) && (await result()).label, 'iPhone 18 Pro'); await close();
    await open(); await page.fill('#qzSearch', 'zzqqx'); await page.press('#qzSearch', 'Enter'); same('Enter without a match stays', await q(), 'What are you playing on?');
    await page.fill('#qzSearch', ''); await page.press('#qzSearch', 'Enter'); same('Enter with nothing typed stays', await q(), 'What are you playing on?');
    await ev(() => document.querySelector('#qzOpts button').focus()); await page.keyboard.type('quest 3s'); same('letters go into the box from anywhere', await ev(() => document.getElementById('qzSearch').value), 'quest 3s');
    check('and find the headset', (await names()).includes('Quest 3S')); await close();

    // a touch screen's keyboard only comes up when the box is tapped, and the first results stay above it
    await open(); const touch = await ev(() => matchMedia('(pointer: coarse)').matches), focus = await ev(() => document.activeElement.id || document.activeElement.className);
    same(touch ? 'the box waits for a tap, and no kind looks picked' : 'the box is ready to type in', focus, touch ? 'qzQ' : 'qzSearch');
    if (touch) await page.tap('#qzSearch');
    const top = () => ev(() => Math.round(document.getElementById('qzSearch').getBoundingClientRect().top)), tops = [await top()];
    for (const t of ['ip', 'ipad', 'ipad mini a20', 'zzqqx']) { await page.fill('#qzSearch', t); tops.push(await top()); }
    check('the box stays put while typing', tops.every((y) => Math.abs(y - tops[0]) < 2), tops.join(' ')); await page.fill('#qzSearch', '');
    if (touch) {
      await page.keyboard.type('ipad pro');
      const half = await ev(() => { const h = Math.round(innerHeight * 0.5); Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => h }); visualViewport.dispatchEvent(new Event('resize')); return h; });
      await page.waitForTimeout(400); await shot('keyboard');
      const at = await ev(() => { const r = (e) => e.getBoundingClientRect(); return { box: Math.round(r(document.getElementById('qzSearch')).top), second: Math.round(r(document.querySelectorAll('#qzOpts button')[1]).bottom), list: Math.round(r(document.getElementById('qzOpts')).bottom) }; });
      check('box and results are above the keyboard', at.box >= 0 && at.second <= half && at.list <= half, JSON.stringify({ ...at, half }));
      await page.tap('#qzOpts button'); await ev(() => { delete visualViewport.height; visualViewport.dispatchEvent(new Event('resize')); }); await page.waitForTimeout(200);
      check('a tapped result counts and the finder is full size again', (await finished()) && await ev(() => !document.getElementById('quiz').style.paddingBottom && !document.getElementById('qzOpts').style.maxHeight && !document.getElementById('quiz').classList.contains('typing')), JSON.stringify(await result()));
    }
    await close();
  }

  if (part === 'LISTS') {
    const out = await ev(() => {
      const { QZ, FINDER: F } = window.__t, bad = [], count = {}, all = {}, now = new Date().getFullYear() + 1;
      const go = (...ans) => { QZ.ans = ans.map((v) => ({ v, label: '', q: '' })); QZ.idx = 0; try { return { res: F.deviceFlow() }; } catch (e) { if (e && e[F.QZ_STEP]) return { spec: e[F.QZ_STEP] }; bad.push(`${ans.join(' > ')}: ${e.message}`); return {}; } };
      const real = (s) => s.opts.filter((o) => !o.out && o.v !== 'other' && o.v !== 'unsure');
      const wayOut = (s) => s.opts.some((o) => o.out || o.v === 'other' || o.v === 'unsure');
      const text = (o, at) => { if (!o.label || o.label !== o.label.trim() || /undefined|NaN|[|;~*#]|\s\s/.test(o.label + o.sub)) bad.push(`${at}: odd text "${o.label}" "${o.sub}"`); };
      const rows = (kind, ...path) => {   // one model list: no doubles, sensible years, a way out, and every row leads on
        const { spec } = go(kind, ...path), at = [kind, ...path].join(' > '); if (!spec) return;
        const list = real(spec), seen = new Set(); count[kind] = (count[kind] || 0) + list.length;
        if (!list.length) bad.push(`${at}: empty`); if (!wayOut(spec)) bad.push(`${at}: no way out`);
        for (const o of list) {
          text(o, at); if (seen.has(o.label.toLowerCase())) bad.push(`${at}: ${o.label} twice`); seen.add(o.label.toLowerCase());
          const y = (o.sub.match(/^\d{4}$/) || [])[0]; if (y && (+y < 1972 || +y > now)) bad.push(`${at}: ${o.label} is from ${y}`);
          const n = go(kind, ...path, o.v);
          if (n.res) { if (!(n.res.score >= -5 && n.res.score <= 104) || !n.res.label) bad.push(`${at}: ${o.label} scores ${n.res.score}`); all[n.res.label] = Math.round(n.res.score); }
          else if (!n.spec) bad.push(`${at}: ${o.label} leads nowhere`);
        }
      };
      const lines = (kind) => {
        const { spec } = go(kind); if (!wayOut(spec)) bad.push(`${kind}: no other brand`);
        for (const b of real(spec)) { text(b, kind); const s = go(kind, b.v).spec; if (!wayOut(s) && b.v !== 'Apple') bad.push(`${kind} > ${b.v}: no way out`); for (const l of real(s)) { text(l, `${kind} > ${b.v}`); if (b.v === 'Apple' && kind !== 'phone') { const c = go(kind, b.v, l.v).spec; count[kind] = (count[kind] || 0) + c.opts.length; for (const o of c.opts) { const n = go(kind, b.v, l.v, o.v); if (n.res) all[n.res.label] = Math.round(n.res.score); } } else rows(kind, b.v, l.v); } }
      };
      lines('phone'); lines('tablet'); lines('laptop');
      for (const k of ['console', 'vr']) { const { spec } = go(k); if (!wayOut(spec)) bad.push(`${k}: no other brand`); for (const b of real(spec)) rows(k, b.v); }
      for (const b of real(go('desktop', 'prebuilt').spec)) rows('desktop', 'prebuilt', b.v);
      let boards = 0; for (const b of real(go('desktop', 'built').spec)) { const s = go('desktop', 'built', b.v).spec, seen = new Set(); if (!wayOut(s)) bad.push(`boards ${b.v}: no way out`); for (const o of real(s)) { boards++; text(o, b.v); if (seen.has(o.label)) bad.push(`board ${o.label} twice`); seen.add(o.label); const n = go('desktop', 'built', b.v, o.v).spec; if (!n || !(real(n).length > 3)) bad.push(`board ${o.label}: no processors`); } }
      count.boards = boards;
      for (const [k, path] of [['processors', ['desktop', 'built', 'unsure']], ['graphics cards', ['desktop', 'built', 'unsure', 'Ryzen 7 9800X3D']], ['laptop processors', ['laptop', 'other']], ['laptop graphics', ['laptop', 'other', 'Ryzen AI 9 HX 370']]]) {
        const s = go(...path).spec, seen = new Set(); if (!wayOut(s)) bad.push(`${k}: no way out`); count[k] = real(s).length;
        for (const o of real(s)) { text(o, k); if (seen.has(o.label.toLowerCase())) bad.push(`${k}: ${o.label} twice`); seen.add(o.label.toLowerCase()); if (!(o.sc >= 0 && o.sc <= 100)) bad.push(`${k}: ${o.label} scores ${o.sc}`); }
      }
      QZ.ans = []; return { bad, count, all };
    });
    console.log('COUNT', JSON.stringify(out.count));
    check('every row is sound', !out.bad.length, `${out.bad.length} problems: ${out.bad.slice(0, 25).join(' || ')}`);
    for (const [k, n] of Object.entries({ phone: 2500, tablet: 350, laptop: 700, desktop: 350, console: 150, vr: 50, processors: 400, 'graphics cards': 220 })) check(`${n} or more: ${k}`, out.count[k] >= n, String(out.count[k]));
    // where some well-known devices should land (0 Potato, 1 Low, 2 Medium, 3 High, 4 Ultra)
    const tier = (s) => (s < 18 ? 0 : s < 35 ? 1 : s < 55 ? 2 : s < 75 ? 3 : 4);
    const want = { 'iPhone 18 Pro': 4, 'iPhone Duo': 4, 'iPhone 17e': 3, 'iPhone 13': 3, 'iPhone 8': 1, 'Samsung Galaxy S26': 4, 'Samsung Galaxy S23 Ultra': 3, 'Samsung Galaxy S21': 2, 'Samsung Galaxy A57': 2, 'Samsung Galaxy A06': 1, 'Samsung Galaxy A12': 0, 'Samsung Galaxy J7 (2016)': 0, 'Samsung Galaxy S5': 0,
      'Google Pixel 11 Pro': 4, 'Google Pixel 9a': 3, 'Xiaomi Redmi A5': 1, 'Tecno Spark 20': 1, 'Motorola moto e15': 1, 'Samsung Galaxy Tab S11 Ultra': 4, 'Samsung Galaxy Tab A9+': 1, 'Amazon Fire 7 (2022)': 0, 'iPad mini (A20 Pro)': 4, 'iPad (A16)': 3, 'Steam Deck OLED 512 GB': 2, 'PlayStation 5': 3, 'Quest 3': 2, 'Pimax Crystal': 3 };
    for (const [n, t] of Object.entries(want)) check(`${n} is ${TIERS[t]}`, n in out.all && tier(out.all[n]) === t, n in out.all ? `${out.all[n]} ${TIERS[tier(out.all[n])]}` : 'not in the lists');
  }
};
