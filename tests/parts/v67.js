// Tests of version 67: a tutorial for the first flight, and the iPhone Duo.
//   ASK     the page that offers it: only before your very first flight, yes, no, and back (needs FIRST=1)
//   STEPS   the tutorial itself, done with real keys, or with real fingers when TOUCH=1: steer, ring, boost, land
//   SAFE    nothing can go wrong while it runs, and everything can again once it is over
//   AGAIN   from the menu, in a save with no mission left to land for: it lays a strip of its own
//   FILM    with the opening film on: the question, the film, the tutorial (needs FIRST=1 INTRO=1)
//   FITS    every screen on both screens of an iPhone Duo, held either way, in the browser and full screen (SAFE=0,84,34,0 466 678):
//           FITS the menus, FITS2 the tutorial, FITS3 flying, paused and landed, FITS4 on foot, VISOR the map on the visor, TOWN, SPACE, MORE Free mode and its cheats, MORE2 the galaxy map, MORE3 the three consoles (all three with GMODE=free)
//   FOLD    opening and closing the phone while you fly (the same)
//   KNOWN   the game knows an iPhone Duo by itself (FRESH=1 UA=iphone SCREEN=466x678 DPR=3)
module.exports = async (page, { gwait, part, SAFE, safe }) => {
  const ev = (f, a) => page.evaluate(f, a), touch = !!process.env.TOUCH || !!SAFE, pics = !!process.env.PICS, tag = process.env.TAG || page.viewportSize().width;
  const check = (name, ok, got) => console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${got === undefined || ok ? '' : `  ·  ${typeof got === 'string' ? got : JSON.stringify(got)}`}`);
  const shot = async (n) => { if (pics) await page.screenshot({ path: `shot-u-${tag}-${n}.png` }); };
  const shown = (id) => ev((id) => { const e = document.getElementById(id); return !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; }, id);
  const words = (id) => ev((id) => { const e = document.getElementById(id); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, id);
  const until = async (f, a, sec = 40) => { const t0 = await ev(() => window.__t.time); try { await page.waitForFunction(([f, a, end]) => (0, eval)(`(${f})`)(a) || window.__t.time > end, [String(f), a, t0 + sec], { polling: 80, timeout: 240000 }); } catch (e) { /* the check after it tells */ } return ev(([f, a]) => !!(0, eval)(`(${f})`)(a), [String(f), a]); };
  const state = () => ev(() => window.__t.state), on = () => ev(() => !!window.__t.TUT && window.__t.TUT.on), step = () => ev(() => window.__t.TUT && window.__t.TUT.step);
  const ready = () => page.waitForFunction(() => !!window.__t && window.__t.state === 'title' && !document.getElementById('play').disabled, null, { timeout: 300000 });
  const press = (sel) => (touch ? page.tap(sel) : page.click(sel));
  const flying = () => until(() => window.__t.state === 'playing', 0, 30);
  const again = async (o = {}) => { await ev((o) => { window.__t.SPOT.drop(); localStorage.clear(); for (const k in o) localStorage.setItem(k, o[k]); }, { 'sunfall-intro': 'false', 'sunfall-device': '{"label":"Test rig","score":60,"tier":3}', ...o }); await page.reload(); await ready(); await page.waitForTimeout(200); };
  // fingers: a drag that stays down until it is let go, or a button held
  let cdp = null; const finger = async (type, pts) => { cdp ??= await page.context().newCDPSession(page); await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id = 1]) => ({ x, y, id })) }); };
  const mid = (sel) => ev((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
  const hold = async (sel, key, sec) => { if (touch) { await finger('touchStart', [await mid(sel)]); await gwait(sec); await finger('touchEnd', []); } else { await page.keyboard.down(key); await gwait(sec); await page.keyboard.up(key); } };
  const glow = () => ev(() => [...document.querySelectorAll('.tu-glow')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map((e) => e.id).join());
  const start = async () => { await ev(() => window.__t.TUT && window.__t.TUT.again()); await flying(); await until(() => window.__t.TUT && window.__t.TUT.on, 0, 5); };
  const leap = (n) => ev((n) => window.__t.TUT && window.__t.TUT.leap && window.__t.TUT.leap(n), n);

  // what is wrong with a screen: cut off, under the camera or the home bar, one thing over another, or too small for a finger
  const faults = (S, inside = '') => ev(([[st, sr, sb, sl], inside]) => {
    for (const a of document.getAnimations()) try { a.finish(); } catch (e) { /* one without an end */ }   // what slides in has arrived
    const W = innerWidth, H = innerHeight, out = [], items = [];
    const vis = (e) => { for (let x = e; x && x !== document.documentElement; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) return false; } return true; };
    const top = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) if (getComputedStyle(x).position === 'fixed') return x; return null; };
    for (const e of document.querySelectorAll('body *')) {
      if (e.closest('#popups, #centerMark, #reticle, #footDot, #failMark, script, style, #c, #nav, .bar') || (inside && !e.closest(inside)) || !vis(e)) continue;
      const push = e.matches('button, input, select, summary, a, [role=radio], [role=slider]'); if (!push && e.closest('button, a, summary, label')) continue;
      let r;
      if (push || e.matches('canvas, svg, img')) { if (e.parentElement.closest('svg')) continue; r = e.getBoundingClientRect(); }
      else { const t = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()); if (!t.length) continue; const g = document.createRange(); g.setStartBefore(t[0]); g.setEndAfter(t[t.length - 1]); r = g.getBoundingClientRect(); }
      if (r.width < 1 || r.height < 1) continue;
      const own = [...e.childNodes]; if (push) { own.length = 0; const w = document.createTreeWalker(e, 4); while (w.nextNode()) own.push(w.currentNode); }
      for (const n of own) if (n.nodeType === 3 && /^\s*[^\s-]{2,}\s*$/.test(n.textContent)) { const g = document.createRange(); g.selectNodeContents(n); if (new Set([...g.getClientRects()].map((q) => Math.round(q.top / 4))).size > 1) out.push(`a word broken in two: ${n.textContent.trim()}`); }
      const f = top(e), box = e.closest('.overlay, #settings, #admin'); items.push({ e, f, push, name: (e.id ? '#' + e.id : `${f && f.id ? '#' + f.id + ' ' : ''}${(e.textContent || e.tagName).trim().slice(0, 22)}`), x: r.left, y: r.top, r: r.right, b: r.bottom, roll: !!box && box.scrollHeight >= box.clientHeight });
    }
    for (const i of items) {
      if (i.x < sl - 1 || i.r > W - sr + 1) out.push(`off the side: ${i.name}`);
      if (!i.roll && (i.y < st - 1 || i.b > H - sb + 1)) out.push(`off the end: ${i.name}`);
      if (i.push && !i.roll && Math.min(i.r - i.x, i.b - i.y) < 31.5 && !i.e.matches('[role=slider]')) out.push(`too small: ${i.name}`);
    }
    for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
      const A = items[a], B = items[b]; if (A.f === B.f || A.e.contains(B.e) || B.e.contains(A.e)) continue;
      if (Math.min(A.r, B.r) - Math.max(A.x, B.x) > 2 && Math.min(A.b, B.b) - Math.max(A.y, B.y) > 2) out.push(`on top of each other: ${A.name} and ${B.name}`);
    }
    // the round buttons you hold or hit without looking stay off the fold
    const fold = (W === 951 || W === 669) && Math.max(W, H) > 860 ? (W > H ? [455, 0, 496, H] : [0, 455, W, 496]) : null;
    if (fold) for (const i of items) if (i.e.matches('#touchBoost, #actBtn, #sprintBtn, #jumpBtn, #helmBtn, #touchAim, #ckBrake') && i.x < fold[2] && i.r > fold[0] && i.y < fold[3] && i.b > fold[1]) out.push(`on the fold: ${i.name}`);
    return out;
  }, [S, inside]);
  const DUO = [['closed, upright', 466, 678, [0, 84, 34, 0]], ['closed, upright, in the browser', 382, 580, [0, 0, 0, 0]], ['closed, on its side', 678, 466, [0, 0, 34, 84]], ['closed, on its other side', 678, 466, [0, 84, 34, 0]], ['closed, on its side, in the browser', 594, 368, [0, 0, 0, 0]],
    ['open, on its side', 951, 669, [0, 84, 34, 0]], ['open, on its side, in the browser', 951, 585, [0, 0, 0, 0]], ['open, upright', 669, 951, [82, 0, 34, 0]], ['open, upright, in the browser', 669, 867, [0, 0, 0, 0]], ['half of the open screen', 385, 571, [0, 0, 0, 0]]];
  const pose = async ([, w, h, s]) => { await safe(s); await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(120); await ev(() => { if (window.__t.state === 'paused') window.__t.togglePause(); }); await page.waitForTimeout(120); };
  const fits = async (name, prep) => {
    const bad = []; for (const d of DUO) { await pose(d); if (prep) await prep(); await page.waitForTimeout(150); const f = await faults(d[3]); if (f.length) bad.push(`${d[0]}: ${f.slice(0, 4).join(' | ')}${f.length > 4 ? ` and ${f.length - 4} more` : ''}`); if (pics) await page.screenshot({ path: `shot-u-${d[1]}x${d[2]}${d[3][3] ? 'l' : ''}-${name.replace(/\W+/g, '-')}.png` }); }
    check(`${name}: fits every way of holding it`, !bad.length, '\n      ' + bad.join('\n      '));
  };

  if (part === 'ASK') {
    await press('#play'); await page.waitForTimeout(400); check('before the first flight, a page asks', (await shown('tutAsk')) && (await state()) === 'title' && !(await shown('title')), [await shown('tutAsk'), await state()]);
    check('it asks whether you want a tutorial', /tutorial\?/i.test(await words('tutAsk')), await words('tutAsk')); const short = await words('tutAsk'); check('in a few words', short.length > 20 && short.length < 260, short.length); await shot('ask');
    const b = await ev(() => ['tutYes', 'tutNo'].map((id) => { const e = document.getElementById(id); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight]; })); check('with two big buttons', b.every((x) => x && x[0] > 120 && x[1] >= 48 && x[2]), b);
    check('yes is the one under your thumb', (await ev(() => document.activeElement && document.activeElement.id)) === 'tutYes', await ev(() => document.activeElement && document.activeElement.id));
    await page.keyboard.press('Escape'); await page.waitForTimeout(200); check('Escape goes back to the menu', (await shown('title')) && !(await shown('tutAsk')) && (await state()) === 'title'); await press('#play'); await page.waitForTimeout(300); check('and that was no answer: it asks again', await shown('tutAsk'));
    await press('#tutNo'); await flying(); await gwait(2); check('no: you just play', (await state()) === 'playing' && !(await on()) && !(await shown('tut')) && !(await shown('tutAsk')), [await state(), await on()]); check('with everything on the screen', (await shown('objective')) && (await shown('cockpit')));
    await ev(() => window.__t.SPOT.drop()); await page.reload(); await ready(); await press('#play'); await flying(); check('and it never asks again', (await state()) === 'playing' && !(await on()), await state());
    await again({ 'sunfall-points': '4200' }); await press('#play'); await page.waitForTimeout(400); check('somebody who has played before is not asked', !(await shown('tutAsk')) && (await state()) === 'playing', await state());
    await again({ 'sunfall-free/sunfall-best': '900' }); await press('#play'); await page.waitForTimeout(400); check('in any mode', !(await shown('tutAsk')) && (await state()) === 'playing', await state());
    await again(); await press('#play'); await page.waitForTimeout(300); await page.keyboard.press('ArrowRight'); const r = await ev(() => document.activeElement.id); await page.keyboard.press('ArrowLeft'); check('the arrow keys choose', r === 'tutNo' && (await ev(() => document.activeElement.id)) === 'tutYes', r);
    await page.keyboard.press('Enter'); await flying(); await gwait(2); check('yes: the tutorial', (await on()) && (await shown('tut')), [await state(), await on()]); check('and Enter did not skip it on the way in', (await step()) === 0, await step());
    await ev(() => window.__t.SPOT.drop()); await page.reload(); await ready(); await press('.howto summary'); await press('#tutAgain'); await flying(); await gwait(2); check('How to play has it again, without asking', (await on()) && (await shown('tut')), [await state(), await on()]);
  }
  if (part === 'FILM') {
    await press('#play'); await page.waitForTimeout(300); check('the question comes before the film', (await shown('tutAsk')) && (await state()) === 'title', await state()); await press('#tutYes'); await page.waitForTimeout(700); check('then the film', (await state()) === 'cutscene' && !(await shown('tut')), await state());
    await press('#cineSkip'); await flying(); await gwait(2.5); check('then the tutorial', (await on()) && (await shown('tut')) && (await step()) === 0, [await state(), await on()]);
  }
  if (part === 'STEPS') {
    await start(); await gwait(2); let s = await words('tut'); check('first: steer', (await step()) === 0 && /steer/i.test(s), s); check(touch ? 'with a finger' : 'with the mouse', touch ? /drag/i.test(s) && !/mouse|press/i.test(s) : /mouse/i.test(s), s); await shot('1-steer');
    check('nothing else on the screen yet', !(await shown('objective')) && !(await shown('cockpit')) && !(await shown('touchBoost')) && !(await shown('airframe')) && !(await shown('spd'))); check('four steps to go', (await ev(() => document.querySelectorAll('#tutDots i').length)) === 4);
    await gwait(3); check('it waits for you', (await step()) === 0 && (await words('tut')) === s, await words('tut'));
    if (touch) { const [W, H] = await ev(() => [innerWidth, innerHeight]); await finger('touchStart', [[W * 0.5, H * 0.5]]); await finger('touchMove', [[W * 0.5 + 60, H * 0.5]]); await gwait(1.1); await finger('touchEnd', []); } else { await page.keyboard.down('ArrowRight'); await gwait(1.1); await page.keyboard.up('ArrowRight'); }
    check('steering does it', await until(() => window.__t.TUT && window.__t.TUT.step === 1, 0, 4), await step()); s = await words('tut'); check('second: a ring', /ring/i.test(s), s); await shot('2-ring');
    // straight at the next ring, as anybody would
    await ev(() => { const t = window.__t, P = t.P, r = [...t.activeRings].filter((r) => r.state === 'idle' && P.pos.z - r.pos.z > 60).sort((a, b) => b.pos.z - a.pos.z)[0]; P.pos.set(r.pos.x, r.pos.y, r.pos.z + 45); P.h = 0; P.p = 0; P.sx = P.sy = 0; t.vc.x = t.vc.y = 0; t.prevShipPos.copy(P.pos); t.lookSmooth.copy(P.pos); });
    check('a ring does it', await until(() => window.__t.TUT && window.__t.TUT.step === 2, 0, 6), await step()); s = await words('tut'); check('third: boost', /hold (boost|space)/i.test(s), s); if (touch) check('the button is there now, and it glows', (await shown('touchBoost')) && (await glow()) === 'touchBoost', await glow()); await shot('3-boost');
    await ev(() => { window.__t.P.energy = 0; }); await hold('#touchBoost', 'Space', 1.8); check('holding it does it, even with an empty tank', await until(() => window.__t.TUT && window.__t.TUT.step === 3, 0, 4), await step());
    s = await words('tut'); check('fourth: land', /land/i.test(s), s); await gwait(0.5); check('a tag shows where', /^Land here · /i.test(await words('failMark')), await words('failMark')); check('the gear, the flaps and the brake are there now, and nothing else yet', (await shown('ckGear')) && (await shown('ckFlaps')) && (await shown('ckBrake')) && !(await shown('ckAB')) && !(await shown('thrTrack')) && !(await shown('objective'))); await shot('4-land');
    const where = () => ev(() => { const t = window.__t, S = t.TUT && t.TUT.strip; return S ? Math.round(t.P.pos.z - S.z) : 0; }); const d = await where(); check('and it is a short flight away', d > 700 && d < 2400, d);
    // from here on it only takes what the tutorial says: three buttons, and no steering at all
    await until(() => document.getElementById('ckGear').classList.contains('tu-glow'), 0, 45); check('near the strip: the gear glows', (await glow()) === 'ckGear' && /gear|wheels/i.test(await words('tut')), [await glow(), await words('tut')]); await shot('5-gear'); if (touch) await press('#ckGear'); else await page.keyboard.press('KeyG');
    await gwait(0.4); check('then the flaps', (await glow()) === 'ckFlaps', [await glow(), await words('tut')]); if (touch) await press('#ckFlaps'); else await page.keyboard.press('KeyV');
    await gwait(0.4); check('then the brake', (await glow()) === 'ckBrake' && /hold/i.test(await words('tut')), [await glow(), await words('tut')]); await shot('6-brake');
    if (touch) await finger('touchStart', [await mid('#ckBrake')]); else await page.keyboard.down('KeyC'); const down = await until(() => window.__t.pilot.mode === 'ground', 0, 30), at = await where(); if (touch) await finger('touchEnd', []); else await page.keyboard.up('KeyC'); check('holding it brings you down on the strip', down && Math.abs(at) < 180, [down, at]); await shot('7-down');
    check('and there you stop, hands off', await until(() => window.__t.P.speed < 0.8 && window.__t.pilot.mode === 'ground', 0, 12), await ev(() => [window.__t.P.speed, window.__t.pilot.mode])); await gwait(0.3);
    check('that is the end of it', !(await on()) && !(await shown('tut')) && !(await glow()), [await on(), await glow()]); check('it says so', /tutorial/i.test(await words('banner')) && (await shown('banner')), await words('banner')); check('and the rest is back on the screen', (await shown('objective')) && (await shown('ckAB')) && (await shown('spd'))); await shot('8-done'); check('with no damage', (await ev(() => [window.__t.needsRepair(), window.__t.DENTS.count])).every((x) => !x)); check('and the goal line goes on from there', /leave/i.test(await words('obS')), await words('obS'));
    await ev(() => { window.__t.pilot.throttle = 1; }); check('and you can fly on', await until(() => window.__t.pilot.mode === 'air', 0, 12));
  }
  if (part === 'SAFE') {
    await start(); await gwait(2); const ok = () => ev(() => { const t = window.__t; return [t.state === 'playing', !t.needsRepair(), !t.DENTS.count, Object.values(t.AF.dmg).join(), !t.DITCH.on, !t.FAIL.dbg().S.kind]; }), full = await ev(() => Object.values(window.__t.AF.dmg).join()), fine = async () => { const o = await ok(); return o.every((x) => x === true || x === full); };
    await ev(() => window.__t.crash('Clipped the canyon wall')); await gwait(0.5); check('a crash only bounces you off', (await fine()) && (await on()), await ok());
    await ev(() => { const t = window.__t, P = t.P; P.h = Math.PI / 2; P.p = 0; P.speed = 90; }); await gwait(5); check('so does flying straight into the wall', await fine(), await ok());
    await ev(() => { const t = window.__t, P = t.P, z = P.pos.z; P.pos.set(t.pathX(z), 60, z); P.h = 0; P.p = -1.1; P.speed = 95; t.prevShipPos.copy(P.pos); t.keys.add('ArrowDown'); }); await gwait(3); await ev(() => window.__t.keys.clear()); check('and diving into the river', await fine(), await ok());
    await ev(() => { const t = window.__t, P = t.P, z = P.pos.z; P.pos.set(t.pathX(z), 60, z); P.h = 0; P.p = 0; t.prevShipPos.copy(P.pos); t.keys.add('ArrowUp'); }); await gwait(9); const y = await ev(() => { window.__t.keys.clear(); return window.__t.P.pos.y; }); check('you cannot climb out and get lost', y < 210, y);
    await ev(() => { const t = window.__t; t.run.elapsed = 60; H = { r: Math.random }; window.H = H; Math.random = () => 0.00001; }).catch(() => ev(() => { const t = window.__t; t.run.elapsed = 60; window.H = { r: Math.random }; Math.random = () => 0.00001; })); await gwait(3); check('and nothing on the glider fails', (await fine()) && (await on()), await ok());
    if (touch) await press('#tutSkip'); else await page.keyboard.press('Enter'); await gwait(2.5); check('Skip ends it', !(await on()) && !(await shown('tut')) && (await shown('objective')) && (await shown('cockpit'))); check('and then things can fail again', !!(await ev(() => window.__t.FAIL.dbg().S.kind)), await ev(() => window.__t.FAIL.dbg().S.kind));
    await ev(() => { Math.random = window.H.r; window.__t.FAIL.reset(); window.__t.crash('Clipped the canyon wall'); }); check('and a crash is a crash', (await state()) === 'dying', await state());
  }
  if (part === 'AGAIN') {
    await ev(() => { const t = window.__t; t.completeMission(t.MISSIONS[0]); t.store.set('sunfall-missions', t.MS); t.SPOT.drop(); }); await page.reload(); await ready(); check('no strip left to land on in this save', !(await ev(() => window.__t.SITE)), 1); await start(); await gwait(1); check('the tutorial runs all the same', (await on()) && (await step()) === 0);
    await leap(3); await gwait(1); const S = await ev(() => { const t = window.__t, s = t.TUT && t.TUT.strip; return s ? Math.round(t.P.pos.z - s.z) : null; }); check('with a strip of its own ahead', S > 500 && S < 1400, S); check('and the tag over it', /^Land here · /i.test(await words('failMark')), await words('failMark'));
    // missed: another one
    await ev(() => { const t = window.__t, s = t.TUT && t.TUT.strip; if (s) { t.P.pos.set(t.pathX(s.z - 260), 70, s.z - 260); t.P.h = t.pathHeading(s.z - 260); t.prevShipPos.copy(t.P.pos); } }); await gwait(0.5); const N = await ev(() => { const t = window.__t, s = t.TUT && t.TUT.strip; return s ? Math.round(t.P.pos.z - s.z) : null; }); check('fly past it, and there is another', N > 500 && N < 1700, N);
    await until(() => document.getElementById('ckGear').classList.contains('tu-glow'), 0, 30); await ev(() => { const p = window.__t.pilot; p.gear = p.flaps = true; }); await hold('#ckBrake', 'KeyC', 1); if (touch) await finger('touchStart', [await mid('#ckBrake')]); else await page.keyboard.down('KeyC'); const d = await until(() => !window.__t.TUT || !window.__t.TUT.on, 0, 40); if (touch) await finger('touchEnd', []); else await page.keyboard.up('KeyC');
    check('landing ends it', d && (await ev(() => window.__t.pilot.mode)) === 'ground', [await on(), await ev(() => window.__t.pilot.mode)]); await gwait(0.3); check('and nobody calls it an emergency', !/emergency/i.test((await words('obT')) + (await words('obS'))), await words('objective'));
  }
  const still = () => ev(() => { const t = window.__t, P = t.P; if (t.pilot.mode === 'air' && t.world.mode === 'atmo') { const z = -700; P.pos.set(t.pathX(z), 45, z); P.h = t.pathHeading(z); P.p = 0; P.bank = 0; t.prevShipPos.copy(P.pos); } document.getElementById('banner').hidden = true; });
  const toSpace = () => ev(() => { const t = window.__t; if (!t.MS.done.includes('earth')) t.MS.done.push('earth'); t.P.pos.y = 3000; t.enterSpace(); const st = t.STATION; t.world.origin.copy(st.gate.clone().addScaledVector(st.out, 3000 * st.scale)).sub(t.P.pos); t.prevShipPos.copy(t.P.pos); });
  const landed = async () => { await ev(() => { const t = window.__t, S = t.SITE, z = S.z + 40, x = t.pathX(z) + S.side * S.off; t.P.pos.set(x, S.padY + t.GEAR_H, z); t.P.h = t.pathHeading(z); t.P.p = 0; t.P.speed = 0; t.pilot.mode = 'ground'; t.pilot.gear = true; t.pilot.gearT = 1; t.pilot.throttle = 0; t.prevShipPos.copy(t.P.pos); }); await gwait(0.6); };
  if (part === 'FITS') {
    await fits('the menu'); await ev(() => window.__t.TUT && window.__t.TUT.ask()); await fits('the question'); await ev(() => { const e = document.getElementById('tutAsk'); if (e) e.hidden = true; document.getElementById('title').hidden = false; });
    await press('#setBtn'); await page.waitForTimeout(900); await fits('the settings'); await ev(() => document.getElementById('setClose').click()); await ev(() => window.__t.openQuiz(true)); await fits('the graphics finder'); await ev(() => window.__t.closeQuiz());
  }
  if (part === 'FITS2') {
    await start(); for (const n of [0, 2, 3]) { await leap(n); await gwait(0.4); await fits(['the tutorial: steer', '', 'the tutorial: boost', 'the tutorial: land'][n], still); }
  }
  if (part === 'FITS3') {
    await ev(() => window.__t.playFromMenu()); await flying(); await gwait(1); await fits('flying', still); await ev(() => window.__t.togglePause()); for (const d of [DUO[0], DUO[2], DUO[5]]) { await safe(d[3]); await page.setViewportSize({ width: d[1], height: d[2] }); await page.waitForTimeout(250); const f = (await faults(d[3])).filter((x) => /^off/.test(x)); check(`paused: fits ${d[0]}`, !f.length, f); } await ev(() => { if (window.__t.state === 'paused') window.__t.togglePause(); });
    await landed(); await fits('landed');
  }
  if (part === 'FITS4') {
    await ev(() => window.__t.playFromMenu()); await flying(); await gwait(1); await landed(); await ev(() => window.__t.getOut()); await gwait(3); await fits('on foot');
    await page.keyboard.press('KeyR'); await gwait(1.2); await fits('the detector in front of you'); const lcd = []; for (const d of DUO) { await pose(d); await page.waitForTimeout(100); const o = await ev(() => ['sprintBtn', 'jumpBtn', 'helmBtn', 'actBtn'].filter((id) => { const e = document.getElementById(id); return !e.hidden && getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length; })); if (o.length) lcd.push(`${d[0]}: ${o}`); } check('and no button lies over its screen', !lcd.length, lcd); await page.keyboard.press('KeyR'); await gwait(0.6);
  }
  if (part === 'VISOR') {
    await ev(() => window.__t.playFromMenu()); await flying(); await gwait(1); await landed(); await ev(() => window.__t.getOut()); await gwait(3);
    await ev(() => { const t = window.__t; t.bank.gear.haptic = 3; t.HAPTIC.fitted(); t.foot.navMode = 1; }); await gwait(4);
    for (const d of DUO) {
      await pose(d); await ev(() => { document.getElementById('banner').hidden = true; }); await gwait(1.4);
      const o = await ev(([st, sr, sb, sl]) => {
        const t = window.__t, q = t.finalPass.uniforms.uNavQ.value, V = t.VIEW, on = t.finalPass.uniforms.uNav.value.x, b = { x: V.x + q.x * V.w, r: V.x + q.y * V.w, y: V.y + (1 - q.z - q.w / 2) * V.h, b: V.y + (1 - q.z + q.w / 2) * V.h }, bad = [];
        if (on < 0.8) bad.push(`it does not show (${on})`); if (b.x < sl || b.r > innerWidth - sr + 1 || b.y < st || b.b > innerHeight - sb) bad.push('under the camera or the home bar'); if (b.r - b.x < 119) bad.push('too small to read');
        for (const id of ['navBtn', 'jumpBtn', 'helmBtn', 'sprintBtn', 'actBtn', 'detector', 'inv', 'objective', 'prompt', 'menuBtn']) { const e = document.getElementById(id); if (!e || e.hidden || !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') continue; const g = document.createRange(); g.selectNodeContents(e); const c = id === 'objective' ? g.getBoundingClientRect() : e.getBoundingClientRect(); if (Math.min(b.r, c.right) - Math.max(b.x, c.left) > 1 && Math.min(b.b, c.bottom) - Math.max(b.y, c.top) > 1) bad.push(`on ${id}`); }
        return { bad, b: Object.values(b).map(Math.round).join() };
      }, d[3]);
      check(`the visor's map: fits ${d[0]}`, !o.bad.length, o); if (pics) { await ev(() => { window.__draw = 3; }); await page.waitForTimeout(300); await page.screenshot({ path: `shot-u-${d[1]}x${d[2]}${d[3][3] ? 'l' : ''}-visor.png` }); }
    }
  }
  if (part === 'TOWN') {
    const T = await require('../town.js')(page, { gwait }), { visit, use } = await T.folk(); await T.play(); await visit('ida', 1.8); await gwait(0.5); await ev(() => { const h = document.getElementById('hail'); document.getElementById('hlWho').textContent = 'Amos'; document.getElementById('hlTxt').textContent = 'Pull up a board, and sit a while.'; h.hidden = false; });
    await fits('in town', () => ev(() => { document.getElementById('hail').hidden = false; })); await use(); await gwait(1); await fits('talking'); await ev(() => window.__t.CAST.bye()); await gwait(0.4);
  }
  if (part === 'SPACE') {
    await ev(() => { const t = window.__t; t.completeMission(t.MISSIONS[0]); t.bank.points = 1e5; window.__t.playFromMenu(); }); await flying(); await toSpace(); await gwait(1); check('in orbit', (await ev(() => window.__t.world.mode)) === 'space'); check('the hint speaks of what a finger does', /tap a name/i.test(await words('spaceHint')) && !/\bT next|hold F/i.test(await words('spaceHint')), await words('spaceHint')); await ev(() => [...document.querySelectorAll('#nav .mk')].find((e) => e.getClientRects().length && !e.classList.contains('tgt') && e.querySelector('.nm').textContent !== 'Moon').click()); await gwait(0.3); check('a tap on a name picks it', (await ev(() => window.__t.world.target)) !== 'moon', await ev(() => window.__t.world.target)); await fits('in space', () => ev(() => { document.getElementById('banner').hidden = true; }));
    await ev(() => { const t = window.__t; t.DOCK = t.STATION; t.dock(); }); await ev(() => window.__t.HAB.skip()); await page.waitForFunction(() => window.__t.HAB.phase === 'walk'); await gwait(0.6); await fits('in the hangar');
  }
  if (part === 'MORE') {
    await ev(() => { const t = window.__t; t.completeMission(t.MISSIONS[0]); t.bank.points = 1e5; window.__t.playFromMenu(); }); await flying(); await gwait(1); await fits('free mode', still);
    await ev(() => document.getElementById('adminBtn').click()); await page.waitForTimeout(600); for (const d of DUO) { await safe(d[3]); await page.setViewportSize({ width: d[1], height: d[2] }); await page.waitForTimeout(250); const f = await faults(d[3], '#admin'); check(`the cheats: fits ${d[0]}`, !f.length, f.slice(0, 5)); if (pics) await page.screenshot({ path: `shot-u-${d[1]}x${d[2]}${d[3][3] ? 'l' : ''}-the-cheats.png` }); }
    await ev(() => document.getElementById('adminClose').click()); await gwait(0.3); check('closing them flies on', (await state()) === 'playing', await state()); await landed(); await ev(() => window.__t.getOut()); await gwait(3); await fits('free mode on foot');
  }
  if (part === 'MORE2' || part === 'MORE3') {
    await ev(() => { const t = window.__t; t.completeMission(t.MISSIONS[0]); t.bank.points = 1e5; window.__t.playFromMenu(); }); await flying(); await toSpace(); await gwait(0.6);
    if (part === 'MORE2') { await ev(() => { document.getElementById('adminBtn').click(); [...document.querySelectorAll('#admMissions button')].find((b) => /galaxy map/i.test(b.textContent)).click(); }); await page.waitForTimeout(400); check('the galaxy map is open', (await state()) === 'map' && (await shown('galaxy')), await state()); await fits('the galaxy map', () => ev(() => { document.getElementById('banner').hidden = false; })); }
    else { await ev(() => { const t = window.__t; t.DOCK = t.STATION; t.dock(); }); await ev(() => window.__t.HAB.skip()); await page.waitForFunction(() => window.__t.HAB.phase === 'walk'); await gwait(0.5); await fits('free mode in the hangar'); for (const c of ['ship', 'suit', 'gear']) { await ev((c) => window.__t.HAB.openConsole(c), c); await page.waitForTimeout(300); await fits(`the ${c} console`); await ev(() => window.__t.HAB.closeConsole()); await gwait(0.3); } }
  }
  if (part === 'FOLD') {
    await ev(() => window.__t.playFromMenu()); await flying(); await gwait(1.5); const size = async (w, h, s) => { if (s) await safe(s); await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(900); }, buf = () => ev(() => { const c = document.getElementById('c'); return +(c.width / c.height).toFixed(2); });
    await finger('touchStart', [[200, 300]]); await finger('touchMove', [[255, 300]]); await gwait(0.2); const was = await ev(() => window.__t.vc.x); await size(951, 669); check('opening the phone in flight: the game waits for you', was > 0.5 && (await state()) === 'paused' && (await shown('pauseNote')), [was, await state()]); check('and lets go of the stick', (await ev(() => [window.__t.vc.x, window.__t.vc.y].join())) === '0,0', await ev(() => window.__t.vc)); check('the picture takes the new shape', Math.abs((await buf()) - 951 / 669) < 0.02, await buf()); await finger('touchEnd', []); await shot('fold-open');
    check('it says to tap, not to press a key', !/press/i.test(await words('pauseNote')), await words('pauseNote')); await press('#pzResume'); await gwait(0.5); check('Resume, and you fly on', (await state()) === 'playing', await state());
    await size(669, 951, [82, 0, 34, 0]); check('turning it round does not stop you', (await state()) === 'playing' && Math.abs((await buf()) - 669 / 951) < 0.02, [await state(), await buf()]); await size(669, 867, [0, 0, 0, 0]); check("nor do the browser's bars", (await state()) === 'playing', await state());
    await size(466, 678, [0, 84, 34, 0]); check('closing it waits as well', (await state()) === 'paused' && Math.abs((await buf()) - 466 / 678) < 0.02, [await state(), await buf()]); await press('#pzResume'); await gwait(0.3);
    await ev(() => { const t = window.__t, S = t.SITE, z = S.z + 40, x = t.pathX(z) + S.side * S.off; t.P.pos.set(x, S.padY + t.GEAR_H, z); t.P.speed = 0; t.P.p = 0; t.pilot.mode = 'ground'; t.pilot.gear = true; t.pilot.gearT = 1; t.pilot.throttle = 0; t.prevShipPos.copy(t.P.pos); t.getOut(); }); await gwait(0.5); await size(951, 669); check('on foot there is nothing to crash into: it carries on', (await state()) === 'playing', await state());
  }
  if (part === 'NOFOLD') { await ev(() => window.__t.playFromMenu()); await flying(); await gwait(1); await page.setViewportSize({ width: 1600, height: 900 }); await page.waitForTimeout(900); check('a window on a computer can change size in flight', (await state()) === 'playing', await state()); }
  if (part === 'KNOWN') {
    const d = await ev(() => window.__t.DEVICE), duo = /466x678|951x669|669x951/.test(process.env.SCREEN); check(duo ? 'the game knows this phone' : 'another iPhone is not taken for one', duo ? !!d && d.label === 'iPhone Duo' : !d, d); if (!duo) return;
    check('the menu says so', (await shown('devLine')) && /iPhone Duo/i.test(await words('devLine')), await words('devLine')); const q = await ev(() => { const t = window.__t; t.openQuiz(true); return t.OQ; }); await page.fill('#qzSearch', 'iphone duo'); await page.waitForTimeout(200); await ev(() => [...document.querySelectorAll('#qzOpts button')].find((b) => b.querySelector('span').textContent === 'iPhone Duo').click()); await page.waitForTimeout(200);
    const r = await ev(() => { const r = window.__t.QZ.result; return r ? { tier: r.tier, score: r.score, plan: document.getElementById('qzPlan').textContent } : null; }); check('with the same graphics the finder gives it', !!r && r.tier === d.tier && r.score === d.score && !/restart/.test(r.plan), [r, d, q]); await ev(() => window.__t.closeQuiz());
    const px = () => ev(() => { const c = document.getElementById('c'); return [c.width, c.height, +(c.width * c.height / 1e6).toFixed(2), +window.__t.renderPR.toFixed(2)]; }); const a = await px(); check('a sharp picture on the closed screen', a[3] > 1.9, a); await page.setViewportSize({ width: 951, height: 669 }); await page.waitForTimeout(700); const b = await px(); check('and not too much to draw on the big one', b[2] <= 2.05 && b[3] >= 1.6, b);
  }
};
