// Tests of version 60: what you can use about town. SIT: sitting down, and getting up. SEATS: every seat there is.
// NEXT: talking and sitting beside somebody. The rest work, ring, play and carry its things
module.exports = async (page, { gwait, part }) => {
  const T = await require('../town.js')(page, { gwait }), { ev, check, see, play, walk, stand, until, done, folk, shot } = T;
  const { use, choose, reply, box, visit, touch, leave } = await folk(); await play();
  const { me, feet, say, near, H0, things, face, watch, work, ready, find } = await require('../using.js')(page, { gwait }, T, touch);

  if (part === 'SIT') {
    // the chair before the sheriff's desk
    await stand(6, 0, 3.4, 0, 0); await until(() => window.__t.CUT.place.HOUSES.every((b) => b.group), null, 30); await ev(() => H.look(6, -0.9, -2.2, -1.1, -3.2)); let s = await see();
    check('a chair you look at can be sat on', s.prompt === say('Sit down') && (!touch || s.btn === 'Sit down'), s);
    const was = await feet(); await use(); await gwait(1.5); let m = await me();
    check('you sit down on it: your eyes are where they would be', m.on === 'sit' && near(m.up, 1.26, 0.08) && Math.hypot(m.x + 1.1, m.z + 3.2) < 0.4, m);
    check('and look the way it faces', m.fx * -0.2 + m.fz * -0.98 > 0.97, m);
    let f = await feet(); check('where you stood is kept for getting up', Math.hypot(f.x - was.x, f.z - was.z) < 0.05 && near(f.up, 0, 0.05), { was, f });
    s = await see(); check('the prompt offers to stand up', s.prompt === say('Stand up'), s);
    // look down: legs along the seat, boots on the floor, a hand on each knee, and no torch or detector
    await ev(() => { window.__t.foot.pitch = -1.1; }); await gwait(0.9);
    const L = await ev(() => { const t = window.__t, V = t.THREE.Vector3, b = H.b(6), B = t.FPBODY, o = {}; if (!B.joint) return null; for (const sd of [1, -1]) { const h = B.joint(sd, 'hip', new V()), k = B.joint(sd, 'knee', new V()), a = B.joint(sd, 'ankle', new V()); o[sd] = { drop: +(h.y - k.y).toFixed(2), out: +Math.hypot(h.x - k.x, h.z - k.z).toFixed(2), foot: +(a.y - b.py - 0.3).toFixed(2), knee: k.toArray() }; } return o; });
    check('your thighs lie along the seat and your boots are on the floor', !!L && [1, -1].every((d) => Math.abs(L[d].drop) < 0.12 && L[d].out > 0.3 && L[d].foot > 0.02 && L[d].foot < 0.2), L);
    const hs = await ev(() => H.hands()); check('a hand lies on each knee', hs.length === 2 && !!L && hs.every((h) => Math.hypot(h.at[0] - L[h.sd].knee[0], h.at[1] - L[h.sd].knee[1], h.at[2] - L[h.sd].knee[2]) < 0.3), hs);
    check('the torch and the detector are put away', await ev(() => !!window.__t.USE && window.__t.RIG.tools() === 0), await ev(() => (window.__t.USE ? window.__t.RIG.tools() : 'none')));
    if (process.env.PICS) { await ev(() => { window.__t.foot.pitch = -1.0; }); await gwait(4); await shot('sit-knees'); await ev(() => { window.__t.foot.pitch = -0.1; }); await gwait(0.5); await shot('sit-ahead'); }
    // look about: the body stays as it sits
    const legs = () => ev(() => { const t = window.__t, B = t.FPBODY, V = t.THREE.Vector3; return B.joint ? [1, -1].map((sd) => [...B.joint(sd, 'knee', new V()).toArray(), ...B.joint(sd, 'ankle', new V()).toArray()]) : null; });
    const y0 = await legs(); await ev(() => { window.__t.foot.pitch = 0; window.__t.foot.yaw += 1.2; }); await gwait(0.8);
    const y1 = await legs(), gone = y0 && Math.max(...y0.flatMap((l, i) => [0, 3].map((j) => Math.hypot(l[j] - y1[i][j], l[j + 1] - y1[i][j + 1], l[j + 2] - y1[i][j + 2])))), chest = await ev(() => { const t = window.__t; return Math.abs(Math.atan2(Math.sin(t.foot.yaw - t.FPBODY.yaw), Math.cos(t.foot.yaw - t.FPBODY.yaw))); });
    check('you can look round: your chest turns with you and your legs stay put', !!y0 && gone < 0.2 && chest < 0.65, { gone, chest });
    // walking off
    if (touch) {   // a real thumb, pushed up on the left of the screen
      const cdp = await page.context().newCDPSession(page), s = page.viewportSize(), x = s.width * 0.16, y = s.height * 0.7, thumb = (type, dy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: dy === null ? [] : [{ x, y: y - dy, id: 1 }] });
      await thumb('touchStart', 0); await thumb('touchMove', 25); await thumb('touchMove', 70); await gwait(0.25); await thumb('touchEnd', null);
    } else await walk(0.2);
    m = await me(); check('a step gets you up again', m.on === '', m); await gwait(1); m = await me(); check('and you stand at your full height', near(m.up, 1.65, 0.07), m);
    const a = await feet(); await ev(() => { window.__t.foot.yaw += Math.PI; }); await walk(0.7); const b = await feet(); check('and walk as ever', Math.hypot(a.x - b.x, a.z - b.z) > 0.8, { a, b });
    // Space gets you up without a jump
    await ev(() => H.look(6, -0.9, -2.2, -1.1, -3.2)); await gwait(0.3); await use(); await gwait(1.3); await ev(() => { window.__t.keys.add('Space'); }); await gwait(0.4); const j = await ev(() => ({ on: window.__t.USE ? window.__t.USE.on : 'none', vy: window.__t.foot.vy, g: window.__t.foot.grounded })); await ev(() => window.__t.keys.clear());
    check('Space gets you up and does not jump', j.on === '' && j.g, j);
    await gwait(0.6); await ev(() => { window.__t.keys.add('Space'); }); await gwait(0.15); const j2 = await ev(() => window.__t.foot.grounded); await ev(() => window.__t.keys.clear()); check('pressed again, it jumps', !j2, j2); await gwait(1.2);
    // whatever takes you out of town takes you off your chair
    await ev(() => H.look(6, -0.9, -2.2, -1.1, -3.2)); await gwait(0.3); await use(); await gwait(1.2); m = await me(); await ev(() => { const a = H.at(16, -300, 60); H.fly(a.x, a.y, a.z, 0, 80); }); await gwait(0.4); check('flying off, you are no longer sitting', m.on === 'sit' && (await ev(() => window.__t.USE.on)) === '', m);
  }

  if (part === 'SEATS') {
    // every seat in every room and on every porch: found by looking at it, comfortable, out of the walls, and left again (the one up on the water tower: v61 CRATE)
    await stand(4, 0, 3.4, 0, 0); await until(() => window.__t.CUT.place.HOUSES.every((b) => b.group), null, 30);
    const n = await ev(() => { const t = window.__t; return t.USE ? t.USE.seats.length : 0; }); check('there are plenty of seats', n >= 40, n);
    const bad = []; let ok = 0; const kinds = {};
    for (let i = 0; i < n; i++) {
      if (await ev((i) => !!window.__t.USE.seats[i].low, i)) continue;
      const at = await ev((i) => {
        const t = window.__t, pl = t.CUT.place, s = t.USE.seats[i], hs = pl.HOUSES.indexOf(s.b), id = hs >= 0 ? hs : -1 - pl.LOTS.indexOf(s.b), fx = Math.sin(s.ry), fz = Math.cos(s.ry);
        for (const d of [0.85, 1.05, 1.25]) for (const a of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, Math.PI]) { const x = s.x + Math.sin(s.ry + a) * d, z = s.z + Math.cos(s.ry + a) * d; if (id >= 0 && (s.z < 0) !== (z < -0.35)) continue; if (H.free(id, x, z)) { const t = s.b.name === 'POST OFFICE' && s.z > 0 ? 0.6 : 0; H.look(id, x, z, s.x + t, s.z, s.h); return { id, name: s.b.name || 'hangar', kind: s.kind, x: s.x, z: s.z, h: s.h, fx, fz, a }; } }
        return { id, name: s.b.name || 'hangar', kind: s.kind, x: s.x, z: s.z, none: true };
      }, i);
      kinds[at.kind] = (kinds[at.kind] || 0) + 1; if (at.none) { bad.push(['nowhere to stand', at]); continue; }
      const s = await see(0.25); if (s.prompt !== say('Sit down')) { bad.push([`prompt "${s.prompt}"`, at]); continue; }
      await use(); await gwait(1.3);
      const m = await ev(([id, h]) => {
        const t = window.__t, m = H.me(id), b = H.spot(id), y = m.up + 0.3; let deep = 0; for (const B of b.box) if (y > B[4] && y < B[5]) deep = Math.max(deep, Math.min(m.x - B[0], B[1] - m.x, m.z - B[2], B[3] - m.z) + 0.1); m.deep = deep; m.wall = id >= 0 ? Math.min(b.w / 2 - 0.2 - Math.abs(m.x), m.z < 0 ? m.z + 8.8 : 9) : 9; return m;
      }, [at.id, at.h]);
      const why = m.on !== 'sit' ? 'not sitting' : Math.abs(m.up - at.h - 0.8) > 0.05 ? 'eyes at the wrong height' : m.fx * at.fx + m.fz * at.fz < 0.95 ? 'facing the wrong way' : m.deep > 0 ? 'head in something' : m.wall < 0.1 ? 'head in the wall' : Math.hypot(m.x - at.x, m.z - at.z) > (at.kind === 'bench' ? 1.2 : 0.4) ? 'not on the seat' : '';
      if (why) bad.push([why, at, m]);
      await ev(() => window.__t.USE.leave()); await gwait(0.7); const e = await ev((id) => ({ on: window.__t.USE.on, ...H.me(id) }), at.id); if (e.on || Math.abs(e.up - 1.65) > 0.4) bad.push(['did not get up', at, e]); else if (!why) ok++;
    }
    check('every one of them works', bad.length === 0, { ok, kinds, bad: bad.slice(0, 8) });
  }

  if (part === 'NEXT') {
    // a stool at the counter: order and talk from where you sit
    await visit('nell', 1.9); await ev(() => H.look(2, -0.4, -3.75, -0.4, -4.75, 0.7)); let s = await see(); check('a stool at the counter can be sat on', s.prompt === say('Sit down'), s);
    await use(); await gwait(1.4); let m = await me(); check('it is higher than a chair', m.on === 'sit' && near(m.up, 1.52, 0.08), m);
    await until(() => { const r = H.root('nell').position, c = window.__t.camera.position; return Math.hypot(r.x - c.x, r.z - c.z) < 2.6; }, null, 60);
    await ev(() => { const f = window.__t.foot, c = window.__t.camera.position, r = H.root('nell').position; f.yaw = Math.atan2(-(r.x - c.x), -(r.z - c.z)); f.pitch = 0; }); s = await see(); check('from there you can talk to Nell', s.prompt === say('Talk to Nell'), s);
    await use(); await gwait(1); let b = await box(); check('she talks to you where you sit', !!b && b.name === 'Nell' && (await me()).on === 'sit', b);
    if (b) { await reply(1); await gwait(1.2); b = await box(); check('and you can answer', !!b && !!b.line, b); await page.keyboard.press('Escape'); await gwait(0.4); }
    m = await me(); check('when you have done you are still on your stool', m.on === 'sit' && !(await box()), m);
    if (process.env.PICS) { await ev(() => { window.__t.foot.pitch = -1.1; window.__t.foot.yaw = window.__t.USE.body.yaw; }); await gwait(1); await shot('stool-lap'); }
    await ev(() => window.__t.USE.leave()); await gwait(0.9);
    // beside Amos
    await visit('amos', 1.9); await ev(() => { const t = window.__t, pl = t.CUT.place, a = pl.into(H.b(3), H.root('amos').position.x, H.root('amos').position.z, [0, 0]); H.look(3, a[0] + 0.75, 1.75, a[0] + 0.75, 0.55, 0.45); }); s = await see(); check('there is room on Amos’s bench', s.prompt === say('Sit down'), s);
    await use(); await gwait(1.4); m = await me(3); const d = await ev(() => { const r = H.root('amos').position, c = window.__t.camera.position; return Math.hypot(r.x - c.x, r.z - c.z); }); check('you sit beside him, not on him', m.on === 'sit' && d > 0.55 && d < 1.3, { m, d });
    await ev(() => { const f = window.__t.foot, c = window.__t.camera.position, r = H.root('amos').position; f.yaw = Math.atan2(-(r.x - c.x), -(r.z - c.z)); f.pitch = 0; }); s = await see(); check('and can talk to him there', s.prompt === say('Talk to Amos'), s);
    if (process.env.PICS) { await gwait(4); await shot('beside-amos'); await ev(() => { const f = window.__t.foot; f.yaw -= 1.4; f.pitch = -0.9; }); await gwait(0.6); await shot('bench-lap'); }
    // nobody gets sat on
    await ev(() => { const t = window.__t; t.USE && t.USE.leave(); }); await gwait(0.8); await ev(() => { const t = window.__t, pl = t.CUT.place, a = pl.into(H.b(3), H.root('amos').position.x, H.root('amos').position.z, [0, 0]); H.look(3, a[0], 2.2, a[0], 0.55, 0.2); }); await gwait(0.3); s = await see(); check('where he sits you cannot', s.prompt !== say('Sit down') || (await (async () => { await use(); await gwait(1.2); const c = await ev(() => { const r = H.root('amos').position, c = window.__t.camera.position; return Math.hypot(r.x - c.x, r.z - c.z); }); return c > 0.55; })()), s);
  }
  if (part === 'WORK') {   // every one of them offers itself, your hand goes to it, and then you are free again (the water tower's ladder and telescope: v61 TOWER, SCOPE; what people have asked you for: v63)
    await ready(); const l = (await things()).filter((t) => !['ladder', 'telescope', 'notice', 'ribbon', 'flower', 'luck', 'flour', 'pie'].includes(t.id)); check('there are things to use all over town', new Set(l.map((t) => t.id)).size >= 9, l.map((t) => t.id).join(' '));
    const goal = (await see()).ob; check('and you are told to try them', /try things/i.test(goal), goal);
    const bad = []; let ok = 0;
    for (const t of l) {
      await face(t.i); await gwait(0.5); const p = (await see()).prompt, w = await ev((i) => { const h = window.__t.USE.things[i]; const s = typeof h.text === 'function' ? h.text(h) : h.text; return (matchMedia('(pointer: coarse)').matches ? '' : 'E · ') + s; }, t.i);
      if (p !== w) { bad.push([t.id, t.name, `prompt "${p}", not "${w}"`]); continue; }
      const r = await work(t.i, t.sec + 1.2); if (t.far ? !r.held.length : r.near > t.r + 0.1) { bad.push([t.id, t.name, 'no hand goes to it', r]); continue; }
      if (!t.sec) { await gwait(0.8); await ev(() => document.querySelector('#sitBox .tk-bye').click()); await gwait(1.2); Object.assign(r, await ev(() => ({ end: window.__t.USE.on, busy: window.__t.USE.busy }))); }   // what you sit down to is yours until you get up
      if (r.end !== '' || r.busy) { bad.push([t.id, t.name, 'you do not get free again', r]); continue; }
      if (process.env.VERBOSE) console.log('    ', t.id, t.name, JSON.stringify(r)); ok++; await ev(() => window.__t.USE.drop && window.__t.USE.drop());
    }
    check('every one of them can be used', !bad.length, { ok, bad: bad.slice(0, 8) });
  }
  if (part === 'PUMP') {
    await ready(); const t = await find('pump'); check('the trough has a pump you can work', !!t, t); if (!t) return done();
    await face(t.i); await gwait(0.4); const r = await work(t.i, t.sec + 1); check('the handle goes up and down', (r.turn.pump || 0) > 0.7, r); check('and water comes out', r.water > 0.5, r.water);
    await gwait(1.5); check('the water stops again', (await ev(() => window.__t.USE.water)) < 0.05, true);
    await face(t.i, 0); await gwait(0.3); await use(); await gwait(1.1); const a = await H0(); await ev(() => window.__t.keys.add('KeyS')); await gwait(0.8); await ev(() => window.__t.keys.delete('KeyS')); const b = await H0();
    check('walking off lets go of it', Math.hypot(a.x - b.x, a.z - b.z) > 0.5 && b.on === '', { a, b });
  }
  if (part === 'CELL') {   // the door of the sheriff's cell shuts, and nobody gets through it then
    await ready(); const t = await find('cell'); check('the cell has a door you can shut', !!t, t); if (!t) return done();
    const into = () => ev(() => { const t = window.__t, b = H.b(6), P = t.CUT.place, v = P.outOf(b, 2.72, -4.9, 0), f = t.foot; f.pos.set(v.x, b.py + P.FL + 1.65, v.z); const w = P.outOf(b, 2.72, -8, 0); f.yaw = Math.atan2(-(w.x - v.x), -(w.z - v.z)); f.pitch = 0; });
    const z = () => ev(() => { const t = window.__t, b = H.b(6); return t.CUT.place.into(b, t.foot.pos.x, t.foot.pos.z, [0, 0])[1]; });
    await into(); await walk(0.9); const z0 = await z(); check('open, you can walk in', z0 < -6.6, z0);
    await face(t.i); await gwait(0.4); const a = (await see()).prompt, r = await work(t.i, t.sec + 0.6), b = (await (async () => { await face(t.i); await gwait(0.4); return see(); })()).prompt; check('it swings shut', (r.turn.cell || 0) > 1.5 && /Shut/.test(a) && /Open/.test(b), { a, b, r });
    await into(); await walk(0.9); const z1 = await z(); check('shut, you cannot', z1 > -5.45, z1);
    await ev(() => { const t = window.__t, b = H.b(6), P = t.CUT.place, v = P.outOf(b, 2.6, -6.5, 0), g = P.outOf(b, 2.5, -5.7, 0), f = t.foot; f.pos.set(v.x, b.py + P.FL + 1.65, v.z); f.yaw = Math.atan2(-(g.x - v.x), -(g.z - v.z)); f.pitch = -0.2; }); await gwait(0.4);
    const c = (await see()).prompt; await use(); await gwait(t.sec + 0.6); await ev(() => { const t = window.__t, b = H.b(6), g = t.CUT.place.outOf(b, 2.72, -3, 0); t.foot.yaw = Math.atan2(-(g.x - t.foot.pos.x), -(g.z - t.foot.pos.z)); }); await walk(1); const z2 = await z(); check('from inside you can always get out', /Open/.test(c) && z2 > -5.3, { c, z2 });
  }
  if (part === 'TASTE') {   // sweets and apples from the store, and a cup of coffee you can carry
    await ready(); const c = await find('candy'), a = await find('apple'), k = await find('coffee'); check('there are sweets, apples and coffee', !!c && !!a && !!k, { c, a, k }); if (!c || !a || !k) return done();
    await face(c.i); await gwait(0.4); const r = await work(c.i, c.sec + 0.6); check('a sweet puts a spring in your step', (await ev(() => window.__t.CAST.spring)) > 1 && r.held.includes('candy'), r);
    await face(a.i); await gwait(0.4); const q = await work(a.i, a.sec + 0.6); check('an apple gets eaten', q.held.includes('apple') && q.end === '' && !(await ev(() => window.__t.USE.held)), q);
    await face(k.i); await gwait(0.4); const w = await work(k.i, k.sec + 0.6); check('you come away with a cup of coffee', (await ev(() => window.__t.USE.held)) === 'coffee', w);
    await stand(2, 3, 1.4, 3, -9); await gwait(0.6); const m = await H0(), g = await ev(() => { const o = window.__t.RIG.out(); return o.length ? o[0].at.distanceTo(window.__t.camera.position) : 9; }); await walk(0.6); const n = await H0(), g2 = await ev(() => { const o = window.__t.RIG.out(); return o.length ? o[0].at.distanceTo(window.__t.camera.position) : 9; });
    check('it stays in your hand as you walk', Math.hypot(m.x - n.x, m.z - n.z) > 0.6 && g < 0.85 && g2 < 0.85 && (await ev(() => window.__t.USE.held)) === 'coffee', { g, g2 });
    const p = (await see()).prompt; await use(); await gwait(3.2); const h = await ev(() => window.__t.USE.held); check('and you can drink it', /Drink/.test(p) && !h, { p, h });
  }
  if (part === 'CHAIRS') {   // the barber's chairs turn, and the hotel's rockers rock
    await ready(); const s = await ev(() => { const U = window.__t.USE; return ['barber', 'rocker'].map((k) => U.seats.findIndex((s) => (k === 'rocker' ? s.rock : s.kind === k))); }); check('there are chairs that turn and chairs that rock', s[0] >= 0 && s[1] >= 0, s); if (s[0] < 0 || s[1] < 0) return done();
    const sit = async (i) => { await ev((i) => { const t = window.__t, s = t.USE.seats[i], a = s.ry + 0.25, P = t.CUT.place, b = s.b, f = t.foot, x = s.x + Math.sin(a) * 1.05, z = s.z + Math.cos(a) * 1.05, v = P.outOf(b, x, z, 0), g = P.outOf(b, s.x, s.z, P.FL + s.h); f.pos.set(v.x, b.py + P.FL + 1.65, v.z); f.yaw = Math.atan2(-(g.x - v.x), -(g.z - v.z)); f.pitch = Math.atan2(g.y - f.pos.y, 1.05); }, i); await gwait(0.4); await use(); await gwait(1.6); };
    const sweep = (sec, s0) => ev(([sec, s0]) => new Promise((ok) => { const t = window.__t, t0 = t.time; const y0 = t.USE.body.yaw; let y = y0, sum = 0, lo = 1e9, hi = -1e9; const cam = () => t.camera.position.y; const go = () => { const b = t.USE.body; if (b) { const d = Math.atan2(Math.sin(b.yaw - y), Math.cos(b.yaw - y)); sum += d; y = b.yaw; } lo = Math.min(lo, cam()); hi = Math.max(hi, cam()); if (t.time - t0 < sec) requestAnimationFrame(go); else ok({ sum: +sum.toFixed(2), back: +Math.abs(Math.atan2(Math.sin(y - s0), Math.cos(y - s0))).toFixed(3), bob: +(hi - lo).toFixed(3), on: t.USE.on }); }; go(); }), [sec, s0]);
    await sit(s[0]); const p = (await see()).prompt, s0 = await ev(() => window.__t.USE.body.yaw); await use(); const a = await sweep(5, s0); check('the barber’s chair spins you right round, and stops as it was', /Spin/.test(p) && a.back < 0.02 && Math.abs(a.sum) > 6 && a.on === 'sit', { p, a });
    await walk(0.3); await gwait(1); check('and a step gets you out of it', (await H0()).on === '', await H0());
    await sit(s[1]); const r = await sweep(4, 0); check('a rocker rocks', r.bob > 0.004 && r.bob < 0.12 && r.on === 'sit', r);
  }
  // ---------------------------------------------------------------- the piano and the telegraph
  const key = (type, code) => ev(([type, code]) => { const e = new KeyboardEvent(type, { code, key: code.replace(/^Key|^Digit/, '').toLowerCase(), bubbles: true, cancelable: true }); (document.activeElement || document.body).dispatchEvent(e); return e.defaultPrevented; }, [type, code]);
  const tapKey = async (code, sec = 0.12) => { await key('keydown', code); await gwait(sec); await key('keyup', code); };
  const PL = () => ev(() => { const P = window.__t.PLAY; if (!P) return null; const p = P.piano, w = P.wire; return { kind: P.kind, open: !document.getElementById('sitBox').hidden, down: [...p.down], next: p.next, at: p.at, tune: p.tune, playing: p.playing, sent: w.text, reply: w.reply, on: window.__t.USE.on }; });
  if (part === 'PIANO') {
    const twice = await ev(() => { const n = {}; for (const e of document.querySelectorAll('[id]')) n[e.id] = (n[e.id] || 0) + 1; return Object.keys(n).filter((k) => n[k] > 1); }); check('no two parts of the page go by the same id', !twice.length, twice);
    await ready(); const t = await find('piano'); check('there is a piano in the hotel', !!t, t); if (!t) return done();
    await face(t.i); await gwait(0.4); const pr = (await see()).prompt; await use(); await gwait(1.8); const a = await PL(); check('you sit down to it and the keys come up', /Play the piano/.test(pr) && a.open && a.kind === 'piano' && a.on === 'play', { pr, a });
    const b0 = await H0(), hit = await key('keydown', 'KeyA'); await gwait(0.15); const d = await PL(), dip = await ev(() => { const P = window.__t.PLAY, o = window.__t.RIG.out(), k = P.piano.keyAt(60); return { dip: P.piano.dip(60), near: Math.min(...o.map((h) => h.at.distanceTo(k))) }; }); await key('keyup', 'KeyA'); await gwait(0.25); const u = await PL();
    check('A plays middle C: the key goes down under your hand, and comes up again', hit && d.down.includes(60) && dip.dip > 0.6 && dip.near < 0.32 && !u.down.length, { d, dip, u });
    await key('keydown', 'KeyW'); await key('keydown', 'KeyD'); await gwait(0.3); const c = await PL(), b1 = await H0(); await key('keyup', 'KeyW'); await key('keyup', 'KeyD'); check('W is a black key, two at once are two notes, and none of them walks you off', c.down.includes(61) && c.down.includes(64) && b1.on === 'play' && Math.hypot(b0.x - b1.x, b0.z - b1.z) < 0.02, c);
    if (process.env.PICS) { await key('keydown', 'KeyG'); await gwait(0.3); await shot('piano'); await key('keyup', 'KeyG'); }
    const btn = await page.evaluate(() => { const r = document.querySelector('#plKeys [data-m="64"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height * 0.8]; }); await page.mouse.move(btn[0], btn[1]); await page.mouse.down(); await gwait(0.15); const m = await PL(); await page.mouse.up(); await gwait(0.15); check('the keys on the screen play too', m.down.includes(64) && !(await PL()).down.length, { btn, down: m.down });
    // follow the lights, right through
    await page.evaluate(() => [...document.querySelectorAll('#plTunes button')].find((b) => /Susanna/.test(b.textContent)).click()); await gwait(0.2); const n0 = await PL(); await key('keydown', 'KeyK'); await gwait(0.1); await key('keyup', 'KeyK'); const wrong = await PL();
    const by = { 60: 'KeyA', 61: 'KeyW', 62: 'KeyS', 63: 'KeyE', 64: 'KeyD', 65: 'KeyF', 66: 'KeyT', 67: 'KeyG', 68: 'KeyY', 69: 'KeyH', 70: 'KeyU', 71: 'KeyJ', 72: 'KeyK', 73: 'KeyO', 74: 'KeyL', 75: 'KeyP', 76: 'Semicolon' }; let n = 0, s = n0;
    while (s.next && n < 200) { await key('keydown', by[s.next]); await gwait(0.06); await key('keyup', by[s.next]); await gwait(0.02); s = await PL(); n++; }
    check('it lights the next key of a tune, and only the right one takes you on', n0.next === 60 && wrong.at === n0.at && n > 20 && !s.next, { n0: n0.next, n, end: s }); check('and says so when you have played it through', (await T.pops()).some((x) => /Susanna/.test(x)), await T.pops());
    // or let it play itself
    await page.evaluate(() => [...document.querySelectorAll('#plTunes button')].find((b) => /Listen/.test(b.textContent)).click()); await gwait(1.5); const l = await PL(); let some = 0; for (let i = 0; i < 12; i++) { await gwait(0.15); if ((await PL()).down.length) some++; } check('or plays it to you', l.playing && some > 4, { l, some });
    if (process.env.PICS) await shot('piano-listen');
    await tapKey('Space'); await gwait(1.2); const e = await PL(), z = await H0(); check('Space gets you up from it', !e.open && z.on === '' && !e.down.length && !e.playing, { e, z });
    await ev(() => { window.__t.foot.yaw += Math.PI; }); await walk(0.8); const o = await H0(); check('and you walk as ever', Math.hypot(o.x - z.x, o.z - z.z) > 0.5, { z, o });
  }
  if (part === 'WIRE') {
    await ready(); const t = await find('wire'); check('the telegraph works', !!t, t); if (!t) return done();
    await face(t.i); await gwait(0.4); const pr = (await see()).prompt; await use(); await gwait(1.8); const a = await PL(); check('you sit down to it', /telegraph/.test(pr) && a.open && a.kind === 'wire', { pr, a });
    const dot = () => tapKey('Space', 0.1), dash = () => tapKey('Space', 0.35), gap = (s) => gwait(s);
    for (const l of ['...', '---', '...']) { for (const c of l) { await (c === '.' ? dot() : dash()); await gap(0.1); } await gap(0.75); }
    const s = await PL(); check('short and long presses spell letters', s.sent.replace(/ /g, '') === 'SOS', s); if (process.env.PICS) await shot('wire');
    await gwait(9); const r = await PL(); check('and somebody down the line answers', /HELP/.test(r.reply), r);
    await page.mouse.move(480, 270); await page.evaluate(() => { const b = document.getElementById('plTap').getBoundingClientRect(); window.__tap = [b.x + b.width / 2, b.y + b.height / 2]; }); const [x, y] = await page.evaluate(() => window.__tap); await page.mouse.move(x, y); await page.mouse.down(); await gwait(0.12); await page.mouse.up(); await gwait(0.9); const o = await PL(); check('the button on the screen taps too, and you may break in on them', o.sent.trim() === 'E' && !o.reply, o);
    await page.evaluate(() => document.querySelector('#sitBox .tk-bye').click()); await gwait(1.2); const e = await PL(); check('the cross gets you up from it', !e.open && e.on === '', e);
  }
  if (part === 'FIT') {   // what you sit down to fits on every screen, clear of the buttons in the corners
    await ready(); const wh = page.viewportSize(), sizes = touch ? [[844, 390], [390, 844], [1180, 820], [820, 1180]] : [[1920, 1080], [960, 540], [700, 460]];
    for (const id of ['piano', 'wire']) {
      const t = await find(id); await face(t.i); await gwait(0.4); await use(); await gwait(2);
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height }); await gwait(0.5);
        const r = await ev(() => {
          const R = (e) => { const b = e.getBoundingClientRect(); return { x0: b.left, y0: b.top, x1: b.right, y1: b.bottom, w: b.width, h: b.height }; }, box = document.getElementById('sitBox'), B = R(box), hit = [], out = [], seen = (e) => { const s = getComputedStyle(e); return !e.hidden && s.display !== 'none' && s.visibility !== 'hidden' && e.getClientRects().length > 0; };
          for (const e of box.querySelectorAll('button, [data-m], #plTap, .pl-tape, #plCard')) { if (!seen(e)) continue; const b = R(e); if (b.x0 < B.x0 - 1 || b.x1 > B.x1 + 1 || b.y0 < B.y0 - 1 || b.y1 > B.y1 + 1 || e.scrollWidth > e.clientWidth + 1) out.push(e.id || e.textContent.slice(0, 14)); }
          for (const id of ['menuBtn', 'sndBtn', 'stick', 'actBtn', 'sprintBtn', 'jumpBtn', 'helmBtn', 'navBtn', 'detector', 'inv']) { const e = document.getElementById(id); if (!e || !seen(e)) continue; const b = R(e); if (b.x0 < B.x1 && b.x1 > B.x0 && b.y0 < B.y1 && b.y1 > B.y0) hit.push(id); }
          const k = [...box.querySelectorAll('.pl-w')].filter(seen).map((e) => R(e).w), tap = document.getElementById('plTap'); return { in: B.x0 >= 0 && B.y0 >= 0 && B.x1 <= innerWidth && B.y1 <= innerHeight, share: +(B.h / innerHeight).toFixed(2), hit, out, key: k.length ? Math.round(Math.min(...k)) : 0, tap: seen(tap) ? Math.round(R(tap).h) : 0 };
        });
        check(`${id} at ${width} x ${height}`, r.in && !r.hit.length && !r.out.length && r.share < 0.62 && (id === 'wire' ? r.tap >= 44 : r.key >= 30), r); if (process.env.PICS) await shot(`fit-${id}-${width}`);
      }
      await page.setViewportSize(wh); await gwait(0.3); await ev(() => document.querySelector('#sitBox .tk-bye').click()); await gwait(1.2);
    }
  }
  // ---------------------------------------------------------------- fireworks
  const FW = () => ev(() => { const t = window.__t, F = t.SHOW; if (!F) return null; const l = F.last, v = l && l.at.clone().project(t.camera); const S = []; t.scene.traverse((o) => { if (o.isPoints && o.visible && o.material.uniforms && o.material.uniforms.uCover) S.push(o); }); const o = S.find((p) => l && p.position.distanceTo(l.at) < 0.1), y = o ? o.rotation.y : 0;
    return { live: F.live, n: F.count, faces: o ? +((Math.sin(y) * (t.camera.position.x - o.position.x) + Math.cos(y) * (t.camera.position.z - o.position.z)) / Math.hypot(t.camera.position.x - o.position.x, t.camera.position.z - o.position.z)).toFixed(2) : null, last: l ? { kind: l.kind, up: +(l.at.y - t.TOWN.H(l.at.z)).toFixed(1), seen: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1 } : null, flash: +Math.max(...F.flash.toArray()).toFixed(3), drawn: F.drawn, on: t.USE.on }; });
  if (part === 'ROCKETS') {
    await ready(); const t = await find('rockets'); check('there is a rack of fireworks outside town', !!t, t); if (!t) return done();
    const lamps = () => ev(() => { let n = 0; window.__t.scene.traverse((o) => { if (o.isLight) n++; }); return n; }), l0 = await lamps(), out = () => ev(() => window.__t.CAST.cast.filter((c) => !c.room && c.p.root.visible).map((c) => ({ who: c.who, nod: +c.g.nod.toFixed(2), look: +c.g.look.toFixed(2), glow: +(c.mat ? c.mat.emissive.r + c.mat.emissive.g + c.mat.emissive.b : 0).toFixed(3) })));
    await face(t.i); await gwait(0.4); const pr = (await see()).prompt; await use(); let top = 0, seen = false, a = null, glow = 0; const ups = {}, dim = Math.max(...(await out()).map((o) => o.glow));
    for (let i = 0; i < 34 && !(a && a.last && i > 30); i++) { await gwait(0.15); a = await FW(); top = Math.max(top, a.flash); if (a.last && a.last.seen) seen = true; for (const o of await out()) { ups[o.who] = Math.max(ups[o.who] || 0, o.nod); glow = Math.max(glow, o.glow); } }
    check('you light one, and it goes up and bursts high over the town', /Light a firework/.test(pr) && a.last && a.last.up > 40, { pr, a }); check('your eyes go up with it', seen, seen); check('it lights the place up', top > 0.05, top); check('and the people in the street', glow > dim + 0.015, { dim, glow }); const n = Object.values(ups), high = n.filter((u) => u > 0.1).length; check('whoever is outside looks up', n.length > 1 && high >= n.length - 1, ups);
    await gwait(1.2); await use(); await gwait(0.3); const busy = (await FW()).on; await ev(() => window.__t.USE.leave && window.__t.USE.leave()); await gwait(6); const kinds = new Set([a.last.kind, (await FW()).last.kind]); check('the next one is another kind', kinds.size === 2, { kinds: [...kinds], busy });
    // all five, one after another
    const c0 = (await FW()).n; for (let i = 0; i < 5; i++) { await face(t.i); await gwait(0.25); await use(); await gwait(1.5); kinds.add((await FW()).last.kind); } await gwait(4); for (let i = 0; i < 12; i++) { kinds.add((await FW()).last.kind); await gwait(0.3); } const m = await FW(); check('five in a row are five more', m.n - c0 === 5, { c0, m }); check('of five kinds', kinds.size === 5, [...kinds]);
    await gwait(9); const z = await FW(); check('and then the sky is dark again', z.live === 0 && z.flash < 0.002 && z.drawn === 0 && (await lamps()) === l0, z);
    const still = (await out()).filter((o) => o.nod > 0.1); check('and nobody goes on staring at it', !still.length, still); const were = await ev(() => window.__t.CAST.cast.filter((c) => !c.room).map((c) => [c.who, c.x, c.z])); await gwait(70); const moved = await ev((w) => w.filter(([who, x, z]) => { const c = window.__t.CAST.cast.find((c) => c.who === who); return Math.hypot(c.x - x, c.z - z) > 1; }).map((o) => o[0]), were); check('the people in the street get on with their day', were.length > 2 && moved.length >= 2, { were: were.map((o) => o[0]), moved });
  }
  if (part === 'HOME') {   // you have been to every world, and come home: they let off all five, as you climb out and as you fly in
    await ev(() => { const t = window.__t, M = t.MS; for (const m of t.MISSIONS) if (!M.done.includes(m.id)) M.done.push(m.id); t.store.set('sunfall-missions', M); }); await stand(0, 0, 3.4, 0, 0); await ev(() => window.__t.AFTER.start({ evening: true })); await until(() => window.__t.state === 'playing' && window.__t.CAST.party.on, 0, 60);
    const n0 = (await FW()).n; await gwait(16); const a = await FW(), face = await ev(() => { const t = window.__t, f = t.foot.pos; return t.CAST.cast.filter((c) => { const y = c.p.root.rotation.y, dx = f.x - c.x, dz = f.z - c.z; return (-Math.sin(y) * dx - Math.cos(y) * dz) / Math.hypot(dx, dz) > 0.8; }).length; });
    check('there are fireworks when you climb out at home', a.n - n0 === 5, [n0, a]); check('and they still have their eyes on you', face >= 8, face);
    await gwait(12); await ev(() => window.__t.SHOW.salute()); await gwait(3); const up = (await FW()).live; await ev(() => { const t = window.__t; t.P.pos.set(t.pathX(-900), 3000, -900); t.pilot.mode = 'air'; t.enterSpace(); }); await gwait(0.4); const sp = await FW(); await gwait(3); const sp2 = await FW(); check('none of them follow you into space', up > 0 && sp.live === 0 && sp2.live === 0 && sp2.n === sp.n && sp.flash < 1e-4, { up, sp, sp2 }); await gwait(9); await ev(() => window.__t.landOn(window.__t.BODY.earth)); await gwait(1.5);
    const n1 = (await FW()).n; await ev(() => { const t = window.__t, a = H.at(16, -640, 45); t.admin.god = true; t.P.pos.y = 500; H.fly(a.x, a.y, a.z, Math.PI, 40, { gear: true }); }); let seen = 0, last = n1, turned = 1; for (let i = 0; i < 44; i++) { await gwait(0.25); await ev(() => { const t = window.__t, a = H.at(16, -560, 45); if (t.P.pos.z > a.z) t.P.pos.set(a.x, a.y, a.z); }); const w = await FW(); if (w.n > last) { last = w.n; if (w.last.seen) seen++; turned = Math.min(turned, w.faces); } }
    check('and again as you fly in, where you can see them', last - n1 === 5 && seen >= 4, { n1, last, seen }); check('each of them turned to you, so that you see its shape', turned > 0.9, turned);
  }
  // ---------------------------------------------------------------- throwing at the cans
  const CN = () => ev(() => { const c = window.__t.USE.cans; return c ? c.map((o) => ({ down: o.down, up: +(o.at.y - window.__t.TOWN.H(o.at.z)).toFixed(2), still: o.still })) : null; });
  if (part === 'CANS') {
    await ready(); const t = await find('cans'); check('there is a fence with cans on it', !!t, t); if (!t) return done();
    const aim = (n, dx = 0, dy = 0) => ev(([n, dx, dy]) => { const t = window.__t, f = t.foot, h = t.USE.things.find((o) => o.id === 'cans'), q = h.cans[n], c = t.CUT.place.outOf(h.b, q.x, q.z, q.y), x = c.x + dx - f.pos.x, y = c.y + dy - f.pos.y, z = c.z - f.pos.z; f.yaw = Math.atan2(-x, -z); f.pitch = Math.atan2(y, Math.hypot(x, z)); }, [n, dx, dy]);
    await face(t.i, 0.1); await aim(2); await gwait(0.4); const pr = (await see()).prompt; check('you can throw at them', /Throw/.test(pr), pr);
    const y0 = await ev(() => [window.__t.foot.yaw, window.__t.foot.pitch]); await use(); await gwait(0.35); const mid = await ev(() => [window.__t.foot.yaw, window.__t.foot.pitch, window.__t.USE.on]); await gwait(1.6); const b = await CN();   // (nobody has asked after the cans before this: they have to be there for the first stone)
    check('the stone goes where you aim: that can falls, and only that', b.length === 6 && b[2].down && b[2].up < 0.4 && b.every((c, i) => i === 2 || (!c.down && c.up > 0.9)), b); check('and your aim is left alone', Math.abs(mid[0] - y0[0]) + Math.abs(mid[1] - y0[1]) < 1e-3, { y0, mid });
    const g = await ev(() => { const c = window.__t.USE.cans; return (c[4].at.x - c[3].at.x) / 2; }); await aim(3, g); await use(); await gwait(1.8); const c = await CN(); check('between two of them it hits neither', c.filter((c) => c.down).length === 1, c);
    for (const n of [0, 1, 3, 4, 5]) { await aim(n); await gwait(0.1); await use(); await gwait(n === 3 ? 0.75 : 1.4); } await gwait(1); const d = await CN(), pp = await T.pops(); check('all six can be knocked off', d.every((c) => c.down && c.up < 0.4), d); check('and it counts your throws', pp.some((x) => /7 throws/.test(x)), pp);
    await aim(2, 0, 1); await gwait(2.5); const s = (await see()).prompt; await use(); await gwait(2.2); const e = await CN(); check('then you can set them up again', /Set/.test(s) && e.every((c) => !c.down && c.up > 0.9), { s, e });
  }
  done();
};
