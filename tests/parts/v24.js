// V24 checks: the menu, the opening film, the modes and the Developer studio
module.exports = async (page, { info, gwait, part, W, H, logs }) => {
  const shot = (n) => page.screenshot({ path: `shot-v-${n}.png` });
  const ev = (fn, a) => page.evaluate(fn, a);
  const menuState = () => ev(() => {
    const $ = (id) => document.getElementById(id), t = window.__t;
    return JSON.stringify({ st: t.state, mode: t.MODE, title: !$('title').hidden, quiz: !$('quiz').hidden, quizBtn: $('quizBtn').textContent.trim(), play: $('playTxt').textContent,
      checked: [...document.querySelectorAll('#modes .mode')].filter((b) => b.getAttribute('aria-checked') === 'true').map((b) => b.dataset.mode),
      admin: !$('adminBtn').hidden, dev: !$('devBtn').hidden, chip: $('modeChip').hidden ? '' : $('modeChip').textContent, pts: Math.floor(t.bank.points), intro: $('introChk').checked,
      h1: document.querySelector('#title h1').textContent.replace(/\s+/g, ' ').trim() });
  });
  const boot = async () => { await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled); await gwait(0.3); };

  if (part === 'MENU') {
    console.log('menu', await menuState());
    await shot(`menu-${W}`);
    await page.click('#quizBtn'); await page.waitForTimeout(400);
    console.log('quiz open', await ev(() => !document.getElementById('quiz').hidden));
    await shot(`quiz-${W}`);
  }

  if (part === 'CUT') {
    console.log('menu', await menuState());
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'cutscene');
    console.log('cut start', await info(), await ev(() => JSON.stringify({ town: window.__t.TOWN.on, a: window.__t.TOWN.a, b: window.__t.TOWN.b, bankZ: window.__t.CUT.bankZ })));
    const at = async (T, name) => {
      await ev((T) => { if (window.__t.CUT.t < T) window.__t.CUT.t = T; }, T);
      await gwait(0.25);
      const cap = await ev(() => { const c = document.getElementById('cineCap'), p = document.getElementById('cinePlace'); return `${c.classList.contains('on') ? c.textContent : '-'} | ${p.classList.contains('on') ? p.textContent : '-'}`; });
      console.log(`t=${T}`, cap);
      await shot(`cut-${name}`);
    };
    const jumps = process.env.JUMPS ? process.env.JUMPS.split(',').map(Number) : [2, 5.5, 9.5, 12.5, 15.6, 18.6, 21.5, 24.5, 27.5, 30.6, 32.6];
    for (const T of jumps) await at(T, String(T).replace('.', '_'));
    // from the engine start let the film run itself, to see the take-off and the hand-over
    const runTo = async (T) => { await page.waitForFunction((T) => window.__t.CUT.t >= T || window.__t.state !== 'cutscene', T, { polling: 100 }); };
    const end = await ev(() => window.__t.CUT.end); console.log('END', end);
    for (const T of [36.5, 40.4, 42.1, 43.6, 45.2, end - 1.8, end - 0.6]) {
      await runTo(T);
      console.log(`run t=${T}`, await info(), await ev(() => { const t = window.__t; return `gap ${(t.P.pos.y - t.heightAt(t.P.pos.x, t.P.pos.z)).toFixed(1)} z ${t.P.pos.z.toFixed(0)}`; }));
      await shot(`cut-run-${T.toFixed(1).replace('.', '_')}`);
    }
    await page.waitForFunction(() => window.__t.state !== 'cutscene', null, { polling: 100 });
    console.log('handover', await info(), await ev(() => { const t = window.__t; return `gap ${(t.P.pos.y - t.heightAt(t.P.pos.x, t.P.pos.z)).toFixed(1)} hud ${!document.getElementById('hud').hidden} cine ${!document.getElementById('cine').hidden}`; }));
    await gwait(0.15); await shot('cut-handover');
    await gwait(4);
    console.log('after 4s', await info());
    await gwait(4);
    console.log('after 8s', await info());
    await shot('cut-after');
  }

  if (part === 'SKIP') {
    await page.click('#play');
    await page.waitForFunction(() => window.__t.state === 'cutscene');
    await gwait(3);
    await shot('skip-before');
    await page.click('#cineSkip');
    await page.waitForFunction(() => window.__t.state !== 'cutscene', null, { polling: 100 });
    console.log('skipped', await info());
    await gwait(3);
    console.log('after skip', await info());
    await shot('skip-after');
  }

  if (part === 'MODES') {
    console.log('normal', await menuState());
    await ev(() => { window.__t.bank.points = 1234; });
    await page.click('.mode[data-mode="free"]'); await page.waitForTimeout(300);
    console.log('free', await menuState());
    await shot(`mode-free-${W}`);
    await page.click('.mode[data-mode="normal"]'); await page.waitForTimeout(300);
    console.log('back to normal (want 1234 pts)', await menuState());
    await page.click('.mode[data-mode="hardcore"]'); await page.waitForTimeout(300);
    console.log('hardcore', await menuState());
    await shot(`mode-hard-${W}`);
    await page.click('#play');
    await page.waitForFunction(() => window.__t.run.elapsed > 0.5);
    await shot('hard-play');
    await ev(() => { window.__t.bank.points = 777; window.__t.crash('Test crash'); });
    await page.waitForFunction(() => window.__t.state === 'over');
    await page.waitForTimeout(500);
    console.log('hard over', await ev(() => JSON.stringify({ hard: !document.getElementById('hardLine').hidden, line: document.getElementById('hardLine').textContent, again: document.getElementById('againTxt').textContent, pts: window.__t.bank.points, stored: localStorage.getItem('sunfall-hardcore/sunfall-points'), normalPts: localStorage.getItem('sunfall-points') })));
    await shot('hard-over');
    await Promise.all([page.waitForEvent('load'), ev(() => document.getElementById('again').click())]);
    await boot();
    console.log('after start over', await menuState());
    await shot('hard-menu-again');
  }

  if (part === 'DEV') {
    await page.click('.mode[data-mode="dev"]'); await page.waitForTimeout(300);
    console.log('dev', await menuState());
    await page.click('#devBtn'); await page.waitForTimeout(300);
    console.log('studio open', await ev(() => !document.getElementById('studio').hidden));
    await shot('dev-planets');
    // rock colour, wider canyon
    const base = await ev(() => window.__t.TH.widthMul);
    await ev(() => {
      const rows = [...document.querySelectorAll('#stBody .st-row')];
      const byName = (n) => rows.find((r) => r.querySelector('span') && r.querySelector('span').textContent === n);
      const rc = byName('Rock colour').querySelector('input'); rc.value = '#5a7ab0'; rc.dispatchEvent(new Event('input')); rc.dispatchEvent(new Event('change'));
      const wd = byName('Canyon width').querySelector('input'); wd.value = '1.6'; wd.dispatchEvent(new Event('input')); wd.dispatchEvent(new Event('change'));
      const sk = byName('Sky').querySelector('select'); sk.value = '14'; sk.dispatchEvent(new Event('change'));
    });
    await gwait(0.6);
    console.log('earth edited', base, '->', await ev(() => JSON.stringify({ w: window.__t.TH.widthMul, idx: window.__t.TH.idx, cfg: localStorage.getItem('sunfall-dev/sunfall-devcfg') })));
    await shot('dev-planets-edited');
    await page.click('.st-tabs button[data-tab="rules"]'); await page.waitForTimeout(200);
    await page.click('#stBody .adm-grid button'); await page.waitForTimeout(200);
    await ev(() => { const cards = document.querySelectorAll('#stBody .st-rule'); const last = cards[cards.length - 1]; const d = last.querySelectorAll('select')[1]; d.value = 'party'; d.dispatchEvent(new Event('change')); });
    await page.waitForTimeout(200);
    console.log('code', JSON.stringify(await ev(() => document.getElementById('stCode').textContent)));
    await shot('dev-rules');
    await page.click('.st-tabs button[data-tab="look"]'); await page.waitForTimeout(200);
    await ev(() => {
      const rows = [...document.querySelectorAll('#stBody .st-row')];
      const byName = (n) => rows.find((r) => r.querySelector('span') && r.querySelector('span').textContent === n);
      const f = byName('Screen filter').querySelector('select'); f.value = 'warm'; f.dispatchEvent(new Event('change'));
      const t1 = byName('Title, line 1').querySelector('input'); t1.value = 'Rocket'; t1.dispatchEvent(new Event('input'));
    });
    await shot('dev-look');
    await page.click('.st-tabs button[data-tab="values"]'); await page.waitForTimeout(200);
    await shot('dev-values');
    await page.click('#studioClose'); await page.waitForTimeout(200);
    console.log('menu after studio', await menuState());
    await shot('dev-menu');
    await page.click('#play');
    await page.waitForFunction(() => window.__t.run.elapsed > 1.5);
    console.log('dev playing', await info());
    await ev(() => { const r = window.__t.DEV; r.fire('ring'); });
    await gwait(0.5); await shot('dev-fireworks');
    await shot('dev-play');
    // the studio in a run pauses the game
    await ev(() => document.getElementById('devBtn').click()); await page.waitForTimeout(300);
    console.log('studio in run', await ev(() => JSON.stringify({ st: window.__t.state, open: !document.getElementById('studio').hidden })));
    await shot('dev-studio-run');
    await ev(() => document.getElementById('studioClose').click()); await page.waitForTimeout(300);
    console.log('closed', await ev(() => window.__t.state));
    // back to the menu, then Normal: the edits must not follow
    await ev(() => document.getElementById('menuBtn').click()); await page.waitForTimeout(200);
    await shot('dev-pause');
    await Promise.all([page.waitForEvent('load'), ev(() => document.getElementById('pzMenu').click())]);
    await boot();
    console.log('dev after reload', await menuState(), await ev(() => window.__t.TH.widthMul));
    await page.click('.mode[data-mode="normal"]'); await page.waitForTimeout(500);
    console.log('normal after dev', await menuState(), await ev(() => JSON.stringify({ w: window.__t.TH.widthMul, idx: window.__t.TH.idx, filter: document.querySelector('canvas').style.filter })));
    await shot('dev-normal-again');
  }
};
