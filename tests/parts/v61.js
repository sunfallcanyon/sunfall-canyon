// Tests of version 61: more to do about town. TOWER: up the water tower's ladder, round the gallery, and down again.
// CRATE: a seat up there. SCOPE: the telescope by day, and what it says you are looking at; SKY: the Moon and the planets in it at night
module.exports = async (page, { gwait, part }) => {
  const T = await require('../town.js')(page, { gwait }), { ev, check, see, pops, play, walk, stand, until, done, folk, shot } = T;
  const { use, choose, reply, box, visit, touch, leave } = await folk(); await play();
  const { me, feet, say, near, H0, things, face, watch, work, ready, find } = await require('../using.js')(page, { gwait }, T, touch);
  // the left thumb, pushed up (1) or down (-1) for so many seconds; or the keys
  const push = async (way, sec, run) => {
    if (!touch) { const k = [way > 0 ? 'KeyW' : 'KeyS', ...(run ? ['ShiftLeft'] : [])]; await ev((k) => k.forEach((c) => window.__t.keys.add(c)), k); await gwait(sec); await ev(() => window.__t.keys.clear()); return; }
    const cdp = await page.context().newCDPSession(page), s = page.viewportSize(), x = s.width * 0.16, y = s.height * 0.7, thumb = (type, dy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: dy === null ? [] : [{ x, y: y - dy, id: 1 }] });
    await thumb('touchStart', 0); await thumb('touchMove', 25 * way); await thumb('touchMove', 70 * way); await gwait(sec); await thumb('touchEnd', null);
  };
  const jump = async () => { if (touch) { for (const k of ['touchstart', 'touchend']) { await ev((k) => document.getElementById('jumpBtn').dispatchEvent(new Event(k, { bubbles: true, cancelable: true })), k); await gwait(0.15); } } else { await ev(() => window.__t.keys.add('Space')); await gwait(0.15); await ev(() => window.__t.keys.clear()); } };

  if (part === 'TOWER') {
    await ready(); const t = await find('ladder'); check('the water tower has a ladder you can climb', !!t, t); if (!t) return done();
    const A = t.at, F = () => feet(A), top = 8.8, off = () => ev(() => { const t = window.__t, p = t.foot.pos; return +(p.y - 1.65 - t.footGround(p.x, p.z)).toFixed(3); });   // off: how far your feet are off whatever is under them
    // up it, or down it, until you are off it: how far your feet go from one frame to the next, and which rungs each hand has held
    const climb = (sec) => ev(([A, sec]) => new Promise((ok) => {
      const t = window.__t, b = H.spot(A), P = t.CUT.place, t0 = t.time, r = { most: 0, hands: { 1: [], '-1': [] }, off: 0, tools: 0, on: false }; let was = null;
      const go = () => {
        const y = t.foot.pos.y; if (was !== null) r.most = Math.max(r.most, Math.abs(y - was)); was = y; const on = t.USE.on === 'climb'; r.on ||= on; if (on && t.USE.rungs[1] !== null) r.tools = Math.max(r.tools, t.RIG.tools());
        if (on && t.USE.rungs) for (const h of t.RIG.out()) { const n = t.USE.rungs[h.sd]; if (n === null || n === undefined) continue; const l = r.hands[h.sd]; if (l[l.length - 1] !== n) l.push(n); const at = P.into(b, h.at.x, h.at.z, [0, 0]); r.off = Math.max(r.off, Math.abs(h.at.y - b.py - P.FL - n * 0.3), Math.abs(at[0] - t.USE.ladder)); }
        if (t.time - t0 > sec || (r.on && !on)) ok({ ...r, most: +r.most.toFixed(3), off: +r.off.toFixed(3), sec: +(t.time - t0).toFixed(1), end: t.USE.on }); else requestAnimationFrame(go);
      }; go();
    }), [A, sec]);
    await face(t.i); let s = await see(); check('at its foot you can climb up', s.prompt === say('Climb up'), s);
    const y0 = (await F()).up; await use(); const c = await climb(16); await gwait(0.2); let f = await F();
    check('you go up it by yourself, all the way', c.on && c.end === '' && near(f.up, top, 0.03) && Math.abs(f.x) < 3.45 && Math.abs(f.z) < 3.45, { y0, f, c });
    check('without a jump anywhere', c.most > 0.02 && c.most < 0.16, c.most); check('hand over hand: each on a rung of its own, and never the same two', ['1', '-1'].every((d) => c.hands[d].length >= 8) && c.off < 0.06 && !c.hands['1'].some((n) => c.hands['-1'].includes(n)), { hands: c.hands, off: c.off }); check('with nothing else in them', c.tools === 0, c.tools);
    const v = await ev((A) => { const t = window.__t, g = H.at(60, -200), p = t.foot.pos, y = t.foot.yaw, d = Math.hypot(g.x - p.x, g.z - p.z); return +((-Math.sin(y) * (g.x - p.x) - Math.cos(y) * (g.z - p.z)) / d).toFixed(2); }, A); await gwait(1); check('up there you look out over the town', v > 0.6, v);
    // right round the tank, and up against every side of the railing
    const go = async (x, z, sec) => { await ev(([A, x, z]) => { const t = window.__t, g = t.CUT.place.outOf(H.spot(A), x, z), p = t.foot.pos; t.foot.yaw = Math.atan2(-(g.x - p.x), -(g.z - p.z)); t.foot.pitch = 0; }, [A, x, z]); await walk(sec); return F(); };
    const bad = []; for (const [x, z] of [[3.2, 1.2], [2.22, 2.22], [0, 3.2], [-2.24, 2.24], [-3.2, 0], [-3.2, -3.2], [3.2, -3.2], [3.2, 0]]) { let p = await F(); for (let i = 0; i < 9 && Math.hypot(p.x - x, p.z - z) > 0.3; i++) p = await go(x, z, Math.min(0.5, Math.hypot(p.x - x, p.z - z) / 4.4)); if (Math.hypot(p.x - x, p.z - z) > 0.35 || !near(p.up, top, 0.03)) bad.push([x, z, p]); }
    check('you can walk right round the tank', !bad.length, bad);
    const fell = []; for (const [x, z] of [[9, 0], [9, 3], [0, 9], [-9, 0], [0, -9], [9, -9]]) { const p0 = [Math.sign(x) * 3.2, Math.sign(z) * 3.2]; await ev(([A, x, z]) => { const t = window.__t, b = H.spot(A), v = t.CUT.place.outOf(b, x, z), f = t.foot; f.pos.set(v.x, b.py + 0.3 + 8.8 + 1.65, v.z); f.vy = 0; f.grounded = true; }, [A, ...p0]); const p = await go(x, z, 1.4); if (!near(p.up, top, 0.03)) fell.push([x, z, p]); }
    check('and nowhere walk off it', !fell.length, fell);
    // down again
    await ev((A) => { const t = window.__t, b = H.spot(A), P = t.CUT.place, v = P.outOf(b, 3.0, 0), g = P.outOf(b, 9, 0), f = t.foot; f.pos.set(v.x, b.py + 0.3 + 8.8 + 1.65, v.z); f.yaw = Math.atan2(-(g.x - v.x), -(g.z - v.z)); f.pitch = -0.3; }, A); s = await see(); check('at the gap in the railing you can climb down', s.prompt === say('Climb down'), s);
    await use(); const d = await climb(16); await gwait(0.3); f = await F(); check('and you do, to the ground', d.on && d.end === '' && near(f.up, 0, 0.2) && near(await off(), 0, 0.02) && d.most < 0.16, { f, d: { ...d, hands: 0 } });
    // the other way half way up; and letting go
    await gwait(0.4); await face(t.i); await gwait(0.4); await use(); await gwait(0.8); s = await see(0.1); check('on the ladder the button turns you round', s.prompt === say('Climb down'), s); await gwait(2.2); const a = (await F()).up; await push(-1, 0.8); const b = (await F()).up; await gwait(0.6); const e = (await F()).up; check('pushing back takes you down again', a > 1.5 && b < a - 0.4 && e < b, { a, b, e });
    await push(1, 1); const g = (await F()).up; check('pushing on takes you up, faster than by itself', g > e + 1.3, { e, g });
    await use(); await gwait(1); const h = (await F()).up; check('and so it does, with its label long gone', h < g - 0.5, { g, h });
    await jump(); await gwait(0.2); const o = await ev(() => window.__t.USE.on); await gwait(2); f = await F(); check('a jump lets go, and down you drop', o === '' && near(f.up, 0, 0.2) && near(await off(), 0, 0.02), { o, f });
  }
  // on the water tower's gallery, in its own frame, looking at a point of it
  const top = async (A, x, z, tx, tz, ty = 9.6) => { await ev(([A, x, z, tx, tz, ty]) => { const t = window.__t, b = H.spot(A), P = t.CUT.place, v = P.outOf(b, x, z), g = P.outOf(b, tx, tz, P.FL + ty), f = t.foot; if (t.pilot.mode !== 'foot') { H.park(16, -300, 0); t.getOut(); } f.pos.set(v.x, b.py + P.FL + 8.8 + 1.65, v.z); f.yaw = Math.atan2(-(g.x - v.x), -(g.z - v.z)); f.pitch = Math.atan2(g.y - f.pos.y, Math.hypot(g.x - v.x, g.z - v.z)); f.vy = 0; f.grounded = true; t.keys.clear(); }, [A, x, z, tx, tz, ty]); };
  if (part === 'CRATE') {
    await ready(); const A = (await find('ladder')).at, s0 = await ev(() => { const s = window.__t.USE.seats.find((s) => s.low > 8); return s ? { x: s.x, z: s.z, h: s.h, ry: s.ry } : null; }); check('there is something to sit on up on the tower', !!s0, s0); if (!s0) return done();
    const n = [Math.sin(s0.ry), Math.cos(s0.ry)]; await top(A, s0.x + n[0] * 0.55, s0.z + n[1] * 0.55, s0.x, s0.z, s0.h); let s = await see(); check('you can sit down on it', s.prompt === say('Sit down'), s);
    await use(); await gwait(1.6); const m = await me(A), out = await ev((A) => { const t = window.__t, g = H.at(60, -196), p = t.foot.pos, y = t.foot.yaw, d = Math.hypot(g.x - p.x, g.z - p.z); return +((-Math.sin(y) * (g.x - p.x) - Math.cos(y) * (g.z - p.z)) / d).toFixed(2); }, A);
    check('and there you sit, up on the tower', m.on === 'sit' && near(m.up, s0.h + 0.8, 0.06), m); check('looking out over the town', out > 0.7, out); await ev(() => window.__t.keys.add('KeyW')); await gwait(0.2); await ev(() => window.__t.keys.clear()); await gwait(0.9); const f = await feet(A); check('and up you get again, still on the tower', (await me(A)).on === '' && near(f.up, 8.8, 0.03) && Math.abs(f.x) < 3.45 && Math.abs(f.z) < 3.45, f);
    const cr = await ev((A) => { const t = window.__t, b = H.spot(A); return b.things.filter((h) => h.id !== 'ladder').every((h) => H.free(A, h.spot[0], h.spot[1]) !== null); }, A); check('nothing stands in the way of anything else', cr);
  }

  // ---- the telescope. Points it at a place in the world, for so long, and gives back what it says that is
  const aim = async (p, sec = 0.5) => { await ev((p) => { const t = window.__t, f = t.foot; for (let i = 0; i < 4; i++) { const c = t.SCOPE.lens(); f.yaw = Math.atan2(-(p.x - c.x), -(p.z - c.z)); f.pitch = Math.atan2(p.y - c.y, Math.hypot(p.x - c.x, p.z - c.z)); } }, p); await gwait(sec); return ev(() => ({ name: document.getElementById('scName').textContent, note: document.getElementById('scNote').textContent, shown: !document.getElementById('scTell').hidden })); };
  const at = (i, x, z, y) => ev(([i, x, z, y]) => { const v = window.__t.CUT.place.outOf(H.spot(i), x, z, y); return { x: v.x, y: v.y, z: v.z }; }, [i, x, z, y]), dir = (d, m = 2000) => ev(([d, m]) => { const c = window.__t.SCOPE.lens(); return { x: c.x + d[0] * m, y: c.y + d[1] * m, z: c.z + d[2] * m }; }, [d, m]);
  const S = () => ev(() => { const t = window.__t, c = t.camera, s = t.SCOPE; return { on: s.on, fov: +c.fov.toFixed(2), use: t.USE.on, box: !document.getElementById('scope').hidden, tools: t.RIG.tools(), hands: t.RIG.out().length, yaw: +t.foot.yaw.toFixed(4), pitch: +t.foot.pitch.toFixed(4), off: +c.position.distanceTo(s.lens()).toFixed(3) }; });
  const eyeTo = async () => { const t = await find('telescope'); await top(t.at, ...(await ev((i) => window.__t.USE.things[i].spot, t.i)), t2.x, t2.z, t2.y); await gwait(0.3); };
  let t2 = null;
  if (part === 'SCOPE' || part === 'SKY') {
    await ready(); const t = await find('telescope'); check('there is a telescope up on the tower', !!t, t); if (!t) return done();
    t2 = await ev((i) => { const h = window.__t.USE.things[i]; return { x: h.x, z: h.z, y: h.y - 0.3, spot: h.spot }; }, t.i); await ev(() => { window.__t.admin.god = true; });
    var A = t.at, T1 = t;
  }
  if (part === 'SCOPE') {
    await eyeTo(); let s = await see(); check('you can look through it', s.prompt === say('Look through the telescope'), s);
    const y0 = await feet(A); await use(); await gwait(1.2); let v = await S(); check('and then you do: a round view, eight times as near', v.on && v.box && near(v.fov, 9, 0.3) && v.off < 0.05, v); check('with nothing in your hands before it', v.tools === 0 && v.hands === 0, v);
    s = await see(0); const ui = await ev(() => ['stick', 'actBtn', 'jumpBtn', 'prompt', 'sprintBtn'].filter((id) => { const e = document.getElementById(id); return e && !e.hidden && getComputedStyle(e).display !== 'none'; })); check('nothing else on the page is in its way', !ui.length, ui);
    // looking round with it goes the slower the nearer it brings things
    const turn = async (dx, dy) => { const a = await S(); await ev(([dx, dy]) => window.__t.footLook(dx, dy), [dx, dy]); await gwait(0.1); const b = await S(); return [a.yaw - b.yaw, a.pitch - b.pitch]; };
    let d = await turn(100, 0); check('it turns with you, eight times as slowly', near(d[0], (0.24 * 9) / 72, 0.004) && near(d[1], 0, 0.002), d);
    // nearer and further off
    const nearer = async (n, up = 1) => { for (let i = 0; i < n; i++) { if (touch) await ev((up) => document.getElementById(up > 0 ? 'scIn' : 'scOut').click(), up); else await ev((up) => window.dispatchEvent(new WheelEvent('wheel', { deltaY: -120 * up })), up); await gwait(0.1); } await gwait(0.8); return (await S()).fov; };
    const f1 = await nearer(2), f2 = await nearer(14), f3 = await nearer(20, -1); check('you can bring things nearer, and further off again, both only so far', f1 < 8 && near(f2, 1, 0.1) && near(f3, 10, 0.4), [f1, f2, f3]);
    if (!touch) { await ev(() => window.__t.keys.add('KeyW')); await gwait(1); await ev(() => window.__t.keys.clear()); await gwait(0.5); const g = await S(), f = await feet(A); check('the W key does it too, and does not walk you off', g.fov < 6 && near(f.x, y0.x, 0.6) && near(f.z, y0.z, 0.6) && near(f.up, 8.8, 0.02), { fov: g.fov, f }); }
    // it cannot be turned round on the tank behind you
    const far = []; for (const way of [1, -1]) { for (let i = 0; i < 60; i++) { await ev((w) => window.__t.footLook(3000 * w, 0), way); if (i % 10 === 9) await gwait(0.1); } far.push(await ev((A) => { const o = window.__t.foot.yaw - H.spot(A).yaw - Math.PI * 0.75; return +Math.atan2(Math.sin(o), Math.cos(o)).toFixed(2); }, A)); } check('it turns as far as the tank on either side, and no further', near(far[0], -2.33, 0.08) && near(far[1], 2.33, 0.08), far); await nearer(6);
    // what it says you are looking at
    let n = await aim(await at(1, 0, 0.1, 4.6)); check('it tells you what you are looking at: the bank', n.shown && n.name === 'The Bank', n);
    n = await aim(await at(2, 2, -4, 4.6)); check('the diner', n.shown && n.name === 'The Diner', n); const hg = await ev(() => -1 - window.__t.CUT.place.LOTS.findIndex((l) => l.hangar)); n = await aim(await at(hg, 0, -2, 4)); check('the hangar', n.shown && n.name === 'Gus’s hangar', n);
    // a person: someone out in the street, by name, and what they are about; and nobody through a wall
    const put = (who, i, x, z) => ev(([who, i, x, z]) => { const t = window.__t, c = t.CAST.cast.find((c) => c.who === who), v = t.CUT.place.outOf(H.spot(i), x, z); Object.assign(c, { x: v.x, z: v.z, go: false, t: 30, a: 5, fy: undefined, y: H.spot(i).py + 0.3 }); return { x: v.x, y: H.spot(i).py + 0.3 + 1.3, z: v.z }; }, [who, i, x, z]);
    n = await aim(await ev(() => { const c = window.__t.CAST.cast.find((c) => c.who === 'amos'); return { x: c.x, y: c.y + 1, z: c.z }; }), 0.6); check('Amos on his bench across the street, and what he is doing', n.shown && n.name === 'Amos' && n.note.length > 4, n);
    n = await aim(await put('whitlock', 1, 4.6, 4.45), 0.6); check('Mr. Whitlock in the street, between two roofs', n.shown && n.name === 'Mr. Whitlock' && n.note.length > 4, n);
    n = await aim(await put('cole', 7, 2.5, 0.53), 0.6); check('but nobody you cannot see: Cole is behind the barber’s shop', n.name !== 'Cole', n);
    n = await aim(await dir([-0.5, 0.75, -0.43]), 0.5); check('and nothing at all in an empty sky', !n.shown, n);
    // out of it
    await ev(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', bubbles: true }))); await gwait(1.2); v = await S(); const f = await feet(A); check('E takes your eye off it', !v.on && !v.box && v.use === '' && near(v.fov, 72, 1.5) && near(f.up, 8.8, 0.02), { v, f }); s = await see(); check('and you can look again', s.prompt === say('Look through the telescope') || s.prompt === '', s);
    const p0 = await feet(A); await ev((A) => { const t = window.__t, g = t.CUT.place.outOf(H.spot(A), 0, 3.2), p = t.foot.pos; t.foot.yaw = Math.atan2(-(g.x - p.x), -(g.z - p.z)); }, A); await walk(0.5); const p1 = await feet(A); check('and walk away', Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.7, { p0, p1 });
    // the Sun is not for telescopes
    await eyeTo(); await gwait(0.3); await use(); await gwait(1.2); await pops(); await aim(await ev(() => { const t = window.__t, c = t.SCOPE.lens(), s = t.SUN; return { x: c.x + s.x * 2000, y: c.y + s.y * 2000, z: c.z + s.z * 2000 }; }), 1.6); v = await S(); const p = await pops(); check('the Sun is too bright for it: you take your eye away', !v.on && p.some((x) => /Sun/.test(x)), { on: v.on, p });
    // the cross and a jump
    await gwait(0.8); await eyeTo(); await use(); await gwait(1.2); await ev(() => document.querySelector('#scope .tk-bye').click()); await gwait(1); const c1 = await S(); await eyeTo(); await use(); await gwait(1.2); const c2 = await S(); await jump(); await gwait(1); const c3 = await S(); check('the cross and a jump take you out of it too', !c1.on && c2.on && !c3.on && !c3.box, { c1: c1.on, c2: c2.on, c3: c3.on });
  }
  if (part === 'SKY') {
    // a finished game, at night
    await ev(() => { const t = window.__t; for (const m of t.MISSIONS) if (!t.MS.done.includes(m.id)) t.MS.done.push(m.id); t.store.set('sunfall-town', { day: 1, clock: 800, done: true }); t.AFTER.load(); t.CAST.atHome(true); t.bank.visited = ['jupiter', 'moon']; }); await gwait(1.5);
    const moon = await ev(() => { const s = window.__t.SCOPE.sky.find((o) => o.name === 'The Moon'); return s && { on: s.on, deg: s.deg }; }); check('the Moon is up at night, to be seen without it', moon && moon.on && moon.deg > 0.7, moon); const before = await ev(() => window.__t.SCOPE.sky.filter((o) => o.on).map((o) => o.name)); check('the planets are only points of light until you use it', before.length === 1, before);
    await eyeTo(); await use(); await gwait(1.2); const seen = {};
    const behind = await ev((A) => window.__t.SCOPE.sky.filter((o) => { const y = Math.atan2(-o.dir[0], -o.dir[2]) - H.spot(A).yaw - Math.PI * 0.75; return Math.abs(Math.atan2(Math.sin(y), Math.cos(y))) > 2.3 || Math.asin(o.dir[1]) > 1.31; }).map((o) => o.name), A); check('none of it is behind the tank, or higher than it goes', !behind.length, behind);
    for (const [name, d] of Object.entries({ Venus: [-0.013, 0.338, -0.941], Saturn: [0.153, 0.514, -0.844], Mars: [0.309, 0.655, -0.689], Jupiter: [0.517, 0.788, -0.334] })) { const n = await aim(await dir(d), 0.5); seen[name] = [n.name, n.note, await ev((name) => { const o = window.__t.SCOPE.sky.find((o) => o.name === name); return o && o.on && o.deg; }, name)]; }
    check('in the telescope each planet is a world, with its name', Object.entries(seen).every(([k, v]) => v[0] === k && v[2] > 0.2), seen); check('and it knows where you have been', /been/.test(seen.Jupiter[1]) && !/^You have been/.test(seen.Saturn[1]), [seen.Jupiter[1], seen.Saturn[1]]);
    const mo = await ev(() => window.__t.SCOPE.sky.find((o) => o.name === 'The Moon').dir); let n = await aim(await dir(mo), 0.5); check('the Moon too', n.name === 'The Moon' && /been/.test(n.note), n);
    const st = await ev(() => { const o = window.__t.SCOPE.sky.find((o) => /Station/.test(o.name)); return o && { dir: o.dir, on: o.on, deg: o.deg }; }); n = await aim(await dir(st.dir), 0.6); check('and the station you can fly to', st.on && st.deg > 1 && n.shown && n.name === 'The Orbital Station', { st, n });
    const got = await ev(() => (window.__t.store.get('sunfall-town', null) || {}).sky || []), told = await pops(); check('it remembers what you have found, and tells you when that is all of it', got.length === 6 && told.some((p) => /everything/.test(p)), { got, told });
    await ev(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }))); await gwait(1.2); const after = await ev(() => window.__t.SCOPE.sky.filter((o) => o.on).map((o) => o.name)); check('and points of light again when you leave it', after.length === 1 && !(await S()).on, after);
  }
  if (part === 'TOWERB') {   // what you carry, and what the ladder does to it
    await ready(); const t = await find('ladder'), k = await find('coffee'); if (!t) { check('there is a ladder', false); return done(); }
    await face(k.i); await gwait(0.4); await work(k.i, k.sec + 0.6); check('with a coffee in your hand', (await ev(() => window.__t.USE.held)) === 'coffee', true); await face(t.i); await gwait(0.5); const s = await see(); await use(); await gwait(3.2); const f = await feet(t.at), s2 = await see(); check('you are to drink up first', s.prompt === say('Drink your coffee') && f.up < 0.3 && !(await ev(() => window.__t.USE.held)), { s, f }); check('and then you can climb', s2.prompt === say('Climb up'), s2);
  }
  done();
};
