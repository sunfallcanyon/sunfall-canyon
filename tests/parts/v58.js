// V58: the people of Sunfall Town, jointed down to the fingertips, with faces that move
//   BODY   every finger, eye, lid and lip has its joint; hands close round what they hold; feet stay where they are put; skirts hang over the legs
//   FACE   they blink, look at you, shape the words they say with their lips, and look the way they feel
//   VIEW   while you talk the view eases in on their face, clear of the box, and lets go when you do
// TOUCH=1 does it all with taps instead of keys. FAST=1 NOPICS=1 is the quick way.
module.exports = async (page, { gwait, part }) => {
  const { ev, shot, check, play, walk, done, folk } = await require('../town.js')(page, { gwait });
  const { WHO, LINES, touch, box, use, choose, off, visit } = await folk();
  await play();

  if (part === 'BODY') {
    const DRESS = ['nell', 'rosa', 'ida'];
    const made = await ev(() => H.WHO.map((w) => { const p = H.man(w); return [w, p.arms.map((a) => (a.fingers || []).length), (p.eyes || []).length, !!p.skull, !!p.chest, p.arms.every((a) => a.clav), p.legs.every((l) => l.toe), p.face ? p.face.w.length : 0, p.skirt ? p.skirt.up.length + p.skirt.lo.length : 0]; }));
    check('each of them has fifteen finger joints a hand, two eyes, a neck, collarbones and toes, and a face with nineteen ways to move', made.every((m) => m[1][0] === 15 && m[1][1] === 15 && m[2] === 2 && m[3] && m[4] && m[5] && m[6] && m[7] === 19), made.filter((m) => m[1][0] !== 15 || m[7] !== 19));
    check('and the long dresses have joints of their own', made.every((m) => m[8] === (DRESS.includes(m[0]) ? 16 : 0)), made.map((m) => [m[0], m[8]]));
    // what is in a hand is held: a finger or a thumb is on it, whoever has it and wherever
    const held = [];
    for (const [who, i] of await ev(() => window.__t.CAST.cast.flatMap((c) => c.day.map((S, i) => [c.who, i, S.do]).filter((j) => j[2] !== 'flip')))) {   // (a coin in the air is in nobody's hand)
      await ev(([who, i]) => {
        const t = window.__t, pl = t.CUT.place, c = window.__c = t.CAST.cast.find((q) => q.who === who), S = c.day[i], q = [0, 0]; Object.assign(c, { i, x: S.x, z: S.z, yaw: S.yaw, go: false, fy: undefined, v: 0, a: 0, t: 60, deed: null, off: false, bored: 0, load: false });
        const k = pl.HOUSES.findIndex((b) => { pl.into(b, S.x, S.z, q); return Math.abs(q[0]) < b.w / 2 && q[1] > -9 && q[1] < 2.8; }); if (k >= 0) H.stand(k, 0, q[1] > 0 ? 6 : 0.9, 0, -3); else { const f = t.foot; f.pos.set(S.x + 5, 0, S.z + 5); f.pos.y = t.footGround(f.pos.x, f.pos.z) + 1.65; }
      }, [who, i]);
      await gwait(1.6);
      held.push(...await ev(([who, i]) => {
        const t = window.__t, V = t.THREE.Vector3, c = window.__c, out = [], a = new V(), b = new V(); c.p.root.updateMatrixWorld(true);
        for (const n in c.has) {
          const o = c.has[n], s = c.p.arms.findIndex((m) => m.hand === o.parent); if (!o.visible || s < 0) continue; let near = [9, 9]; const f = c.p.arms[s].fingers, tips = f.map((g) => g.localToWorld(new V(0, -0.006, -0.012)));
          o.traverse((m) => { if (!m.isMesh || !m.visible) return; const p = m.geometry.attributes.position, x = m.geometry.index, at = (k) => new V().fromBufferAttribute(p, x ? x.getX(k) : k).applyMatrix4(m.matrixWorld), T = new t.THREE.Triangle(); for (let k = 0; k < (x ? x.count : p.count); k += 3) { T.set(at(k), at(k + 1), at(k + 2)); tips.forEach((g, j) => { const d = T.closestPointToPoint(g, b).distanceTo(g), h = j < 3 ? 0 : 1; near[h] = Math.min(near[h], d); }); } });
          out.push([who, i, n, ...near.map((v) => +(v * 1000).toFixed(0))]);
        }
        return out;
      }, [who, i]));
    }
    const loose = held.filter((h) => Math.min(h[3], h[4]) > 22);
    check('what they hold is in their fingers (how near the thumb and the fingers come, in mm)', new Set(held.map((h) => h[2])).size >= 5 && !loose.length, loose.length ? loose : held);
    // somebody walking: a foot that is down stays where it is, and its sole is on the ground
    const step = await ev(() => new Promise((done) => {
      const t = window.__t, V = t.THREE.Vector3, was = {}, slip = {}, high = []; let t0 = t.time, n = 0; const c0 = t.CAST.cast.filter((c) => !c.inn && !c.seat); H.stand(3, 0, 5, 0, 0);
      for (const c of c0) c.t = 0;   // (time to be off)
      const tick = () => {
        for (const c of t.CAST.cast) {
          const p = c.p, L = p.live; if (!L || !p.root.visible || L.d > 11) continue; if (c.v < 0.7 || (p.walkW || 0) < 0.95) { delete was[c.who]; continue; }
          p.root.updateMatrixWorld(true);
          p.legs.forEach((l, s) => {
            const at = (L.c0 + (l.sd > 0 ? 0 : 0.5)) % 1, k = c.who + s; if (at > 0.42 || at < 0.08) { delete was[k]; return; }
            const h0 = p.hipY + l.hip.position.y + l.knee.position.y + l.ankle.position.y, w = l.ankle.localToWorld(new V(0, -h0, -0.03)); n++; high.push(+(1000 * (w.y - p.root.position.y)).toFixed(0));   // (and nobody is on a step)
            if (was[k]) (slip[c.who] ||= []).push(Math.hypot(w.x - was[k].x, w.z - was[k].z) / 0.05); was[k] = w;
          });
        }
        if (t.time - t0 > 45) { const all = Object.values(slip).flat().sort((a, b) => a - b); high.sort((a, b) => a - b); done({ n, who: Object.keys(slip), mid: +all[all.length >> 1].toFixed(3), most: +all[Math.floor(all.length * 0.95)].toFixed(3), sole: [high[Math.floor(high.length * 0.1)], high[Math.floor(high.length * 0.9)]] }); } else requestAnimationFrame(tick);
      }; tick();
    }));
    check('a foot that is down stays where it was put (metres a second it slides; they walk at about one)', step.n > 25 && step.mid < 0.08 && step.most < 0.3, step);
    check('with its sole on the ground (mm)', step.sole[0] > -15 && step.sole[1] < 25, step.sole);
    // standing about: the weight goes from one leg to the other, and the feet stay put, with never a jump
    const stood = await ev(() => new Promise((done) => {
      const t = window.__t, V = t.THREE.Vector3, was = {}, jump = {}, sway = {}, mid = {}, t0 = t.time;
      for (const c of t.CAST.cast) { c.t = 99; c.go = false; }
      const tick = () => {
        for (const c of t.CAST.cast) {
          const p = c.p, L = p.live; if (!L || !p.root.visible || L.d > 40 || c.go || c.v > 0.01 || (p.walkW || 0) > 0.001 || c.seat || t.time - t0 < 2) { delete was[c.who]; continue; } if (!mid[c.who] && t.time - t0 > 20) { mid[c.who] = 1; L.lean = L.leanV = L.side = 0; }   // (once with the weight just in the middle)
          c.t = 99; p.root.updateMatrixWorld(true);
          const at = p.legs.map((l) => p.root.worldToLocal(l.ankle.getWorldPosition(new V()))), a = sway[c.who] ||= [9, -9]; a[0] = Math.min(a[0], p.pelvis.position.x); a[1] = Math.max(a[1], p.pelvis.position.x); const yaw = c.yaw;
          if (was[c.who] && Math.abs(was[c.who].yaw - yaw) < 0.001) at.forEach((q, i) => { jump[c.who] = Math.max(jump[c.who] || 0, 1000 * q.distanceTo(was[c.who].at[i])); }); was[c.who] = { at, yaw };
        }
        if (t.time - t0 > 40) done(Object.keys(jump).map((w) => [w, +jump[w].toFixed(1), Math.round(1000 * (sway[w][1] - sway[w][0]))])); else requestAnimationFrame(tick);
      }; tick();
    }));
    check('standing about, they shift their weight and their feet never jump (the biggest step of a foot in a frame, and how far the hips go, in mm)', stood.length >= 4 && stood.every((q) => q[1] < 6) && stood.some((q) => q[2] > 25), stood);
    // Nell in her diner, on her way from one place to the next and stopping there: how far out the skirt goes behind her, and that no leg comes through it
    await ev(() => { const t = window.__t; H.stand(t.CUT.place.HOUSES.findIndex((h) => h.name === 'DINER'), 0, 0.9, 0, -3); }); await gwait(1);
    const sk = await ev(() => new Promise((done) => {
      const t = window.__t, c = t.CAST.cast.find((q) => q.who === 'nell'), p = c.p, K = p.skirt, t0 = t.time, V = t.THREE.Vector3, go = [9, -9], rest = [9, -9]; let still = 0, out = 0, n = 0; c.t = 0;
      const tick = () => {
        const a = K.a[12]; if (c.v > 0.6) { still = 0; go[0] = Math.min(go[0], a); go[1] = Math.max(go[1], a); if (K.a.some((v) => v > 1.15)) out++; } else if ((still += 0.05) > 2 && !c.go) { rest[0] = Math.min(rest[0], a); rest[1] = Math.max(rest[1], a); }
        // each ankle stays inside the cloth, all round: how far it is out that way, against how far the hem is
        p.root.updateMatrixWorld(true); for (const l of p.legs) { const q = p.pelvis.worldToLocal(l.ankle.getWorldPosition(new V())); for (let i = 0; i < 8; i++) { const u = [Math.sin(i * Math.PI / 4), -Math.cos(i * Math.PI / 4)], h = p.pelvis.worldToLocal(K.lo[i].localToWorld(new V(u[0] * (K.out[2][i] - K.out[1][i]), K.y[2] - K.y[1], u[1] * (K.out[2][i] - K.out[1][i])))), k = p.pelvis.worldToLocal(K.lo[i].getWorldPosition(new V())), f = Math.min(1, Math.max(0, (k.y - q.y) / (k.y - h.y))); if (q.x * u[0] + q.z * u[1] > (k.x + (h.x - k.x) * f) * u[0] + (k.z + (h.z - k.z) * f) * u[1] + 0.02) n++; } }
        if (t.time - t0 > 50) done({ go: go.map((v) => +v.toFixed(2)), rest: rest.map((v) => +v.toFixed(2)), out, through: n }); else { if (!c.go && c.t > 3 && still > 6) c.t = 0; requestAnimationFrame(tick); }
      }; tick();
    }));
    check('a dress swings as she walks, and hangs still when she stands', sk.go[1] - sk.go[0] > 0.08 && sk.rest[1] - sk.rest[0] < 0.06 && !sk.out, sk); check('and her legs stay inside it', !sk.through, sk.through);
    // a hundred metres off nobody's fingers and faces are worked out
    await ev(() => { const t = window.__t; H.fly(t.pathX(-900), 60, -900, 0, 60); }); await gwait(1); check('and none of it is worked out for people far away', await ev(() => window.__t.LIVE.faces) === 0, await ev(() => window.__t.LIVE.faces));
  }

  if (part === 'FACE') {
    const bad = { blink: [], lips: [], shut: [], mood: [] }, eyes = [];
    const M = await ev(() => Object.keys(window.__t.LIVE.MOOD)); const no = WHO.flatMap((w) => Object.keys(LINES[w].lines).filter((k) => !M.includes((LINES[w].moods || {})[k])).map((k) => [w, k])); check('every line has a look that goes with it', !no.length, no);
    for (const w of WHO) {
      await visit(w); await use(); if (!(await box())) { bad.lips.push([w, 'no box']); continue; }
      // while they say two lines: how wide the jaw is at open sounds, at closed ones, and between the words; and where the eyes go
      const got = [];
      for (let k = 0; k < 2; k++) {
        if (k) await choose(1);
        got.push(await ev((w) => new Promise((done) => {
          const t = window.__t, p = H.man(w), V = t.THREE.Vector3, W = p.face.w, t0 = t.time, J = { a: [], m: [], _: [] }, eye = []; let shapes = new Set(), quiet = 0, mood = '', shut = 9;
          const tick = () => {
            const on = t.VOICE.level(w) >= 0, s = on ? t.VOICE.lips(w) : ''; if (on) { shapes.add(s); mood = p.live.mood; if ('ae'.includes(s)) J.a.push(W[0]); else if ('mf'.includes(s)) J.m.push(W[0]); quiet = 0; } else { quiet += 0.05; if (quiet > 0.4) shut = Math.min(shut, W[0]); }
            const c = t.camera.getWorldPosition(new V()); eye.push(p.eyes.map((e) => { const a = e.getWorldPosition(new V()); return e.getWorldDirection(new V()).negate().dot(c.clone().sub(a).normalize()); }));
            if (quiet > 0.8 || t.time - t0 > 14) { const mid = (a) => (a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : null), on2 = eye.filter((e) => e[0] > 0.985 && e[1] > 0.985).length / eye.length; done({ sec: +(t.time - t0).toFixed(1), open: mid(J.a), closed: mid(J.m), shapes: shapes.size, shut: +shut.toFixed(2), mood, key: t.VOICE.last.key, eyes: +on2.toFixed(2) }); } else requestAnimationFrame(tick);
          }; tick();
        }), w));
      }
      for (const g of got) {
        if (g.shapes < 5 || g.open === null || g.open < 0.1 || (g.closed !== null && g.open - g.closed < 0.07)) bad.lips.push([w, g]); if (g.shut > 0.12) bad.shut.push([w, g]);
        if (g.mood !== LINES[w].moods[g.key]) bad.mood.push([w, g]); }
      const b = await ev((w) => new Promise((done) => { const t = window.__t, W = H.man(w).face.w, t0 = t.time; let n = 0, on = [false, false], open = 9, apart = 0, eyes = 0, all = 0; const p = H.man(w), V = t.THREE.Vector3; const tick = () => { const s = [W[1], W[2]], c = t.camera.getWorldPosition(new V()); all++; eyes += p.eyes.every((e) => e.getWorldDirection(new V()).negate().dot(c.clone().sub(e.getWorldPosition(new V())).normalize()) > 0.985) ? 1 : 0; apart = Math.max(apart, Math.abs(s[0] - s[1])); if (s[0] > 0.8 && !on[0]) { on[0] = true; n++; } else if (s[0] < 0.4) on[0] = false; open = Math.min(open, s[0]); if (t.time - t0 > 14) done([n, +open.toFixed(2), +apart.toFixed(2), +(eyes / all).toFixed(2)]); else requestAnimationFrame(tick); }; tick(); }), w);
      if (b[0] < 1 || b[0] > 12 || b[1] > 0.3 || b[2] > 0.35) bad.blink.push([w, b]);
      eyes.push([w, ...got.map((g) => g.eyes), b[3]]);
      await shot(`face-${w}`); await page.keyboard.press('Escape'); if (touch) await off(w); await gwait(0.3);
    }
    check('their lips shape what they say: open for an open sound, closed for a closed one', !bad.lips.length, bad.lips);
    check('and their mouths are shut once they have said it', !bad.shut.length, bad.shut);
    check('they look the way the line feels', !bad.mood.length, bad.mood);
    // (now and then they glance away, more while they talk)
    check('both eyes are on you, most of the time', eyes.length === 9 && eyes.every((e) => (e[1] + e[2]) / 2 > 0.3 && e[3] > 0.6), eyes);
    check('and they blink now and then, both eyes at once', !bad.blink.length, bad.blink);
    // every lid, brow, lip and jaw really moves the face it belongs to
    const flat = await ev(() => { const t = window.__t, out = []; for (const w of H.WHO) { const p = H.man(w), a = p.front.geometry.attributes.position.array; for (let k = 0; k < 19; k++) { p.face.w.fill(0); p.face.was.fill(9); t.FOLKMESH.mould(p); const r = a.slice(); p.face.w[k] = 1; t.FOLKMESH.mould(p); let d = 0; for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - r[i])); if (d < 0.0012) out.push([w, t.FOLKMESH.names[k], +(d * 1000).toFixed(2)]); } p.face.w.fill(0); } return out; });
    check('and every one of the nineteen movements moves every face', !flat.length, flat);
  }

  if (part === 'VIEW') {
    // where somebody's face is on the screen, how big, and whether the box is over it
    const face = (w) => ev((w) => {
      const t = window.__t, V = t.THREE.Vector3, p = H.man(w), c = document.querySelector('canvas').getBoundingClientRect(), b = document.getElementById('talk').getBoundingClientRect(); t.camera.updateMatrixWorld(true); const h = p.skull.localToWorld(new V(0, 0.05, -0.08)), at = (v) => { const q = v.clone().project(t.camera); return [c.left + (q.x + 1) / 2 * c.width, c.top + (1 - q.y) / 2 * c.height]; }, a = at(h), top = at(h.clone().add(new V(0, 0.12, 0))), low = at(h.clone().add(new V(0, -0.12, 0)));
      return { fov: +t.camera.fov.toFixed(1), x: +(a[0] / innerWidth).toFixed(2), y: +(a[1] / innerHeight).toFixed(2), tall: +((low[1] - top[1]) / innerHeight).toFixed(3), free: b.height ? low[1] < b.top || top[1] > b.bottom : true, on: top[1] > 0 && low[1] < innerHeight, yaw: +t.foot.yaw.toFixed(3), near: +t.CHAT.near.toFixed(2) };
    }, w);
    const look = async (dx) => { if (touch) { const s = page.viewportSize(), c = await page.context().newCDPSession(page), T = (type, x) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: s.height * 0.3 }] }); await T('touchStart', s.width * 0.75); for (let i = 1; i <= 4; i++) await T('touchMove', s.width * 0.75 + dx * i / 4 / 2.3); await T('touchEnd', 0); } else await ev((dx) => { for (let i = 0; i < 4; i++) document.querySelector('canvas').dispatchEvent(new MouseEvent('mousemove', { movementX: dx / 4, movementY: 0, bubbles: true })); }, dx); };
    const seen = [], size = page.viewportSize();
    for (const w of WHO) { await visit(w); const a = await face(w); await use(); await gwait(2.6); const b = await face(w); seen.push([w, a.fov, b]); await shot(`view-${w}`); await page.keyboard.press('Escape'); if (touch) await off(w); await gwait(0.3); }
    const off1 = seen.filter(([w, f, b]) => !(b.fov < f - 8 && b.near === 1)); check('while you talk the view eases in on them', !off1.length, off1.length ? off1 : seen.map((s) => [s[0], s[1], s[2].fov]));
    const off2 = seen.filter(([, , b]) => !b.on || !b.free || Math.abs(b.x - 0.5) > 0.08 || b.tall < 0.07); check('with their face in the middle, clear of the box', !off2.length, off2.length ? off2 : seen.map((s) => [s[0], s[2].x, s[2].y, s[2].tall]));
    // you look away: it doesn't pull you back while you do, and comes back when you stop
    await visit('nell'); await use(); await gwait(2.2); const y0 = (await face('nell')).yaw; await look(300); await gwait(0.25); const y1 = (await face('nell')).yaw; await gwait(0.45); const y2 = (await face('nell')).yaw; await gwait(5); const y3 = (await face('nell')).yaw;
    check('you can look about meanwhile: it lets you, and comes back after', Math.abs(y1 - y0) > 0.12 && Math.abs(y2 - y1) < 0.02 && Math.abs(y3 - y0) < 0.05, [y0, y1, y2, y3]);
    await off('nell'); await gwait(1.6); const a = await face('nell'); check('and it goes back to what it was when you walk off', a.fov > 69 && a.near < 0.01 && !(await box()), a);
    // windows of all sizes
    const odd = []; for (const [W, Hh] of touch ? [[390, 844], [844, 390], [768, 1024]] : [[640, 380], [1280, 720], [560, 900], [2200, 700]]) { await page.setViewportSize({ width: W, height: Hh }); await gwait(0.4); await visit('gus'); await use(); await gwait(2.6); const q = await face('gus'); if (!q.on || !q.free || Math.abs(q.x - 0.5) > 0.12) odd.push([W, Hh, q]); await shot(`size-${W}x${Hh}`); await page.keyboard.press('Escape'); if (touch) await off('gus'); await gwait(0.3); }
    check('in a window of any shape', !odd.length, odd); await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: 'reduce' }); await visit('ida'); await use(); await gwait(2.5); const still = await face('ida'); check('and not at all for those who ask their device for less motion', still.fov > 69 && still.near === 0, still); await page.emulateMedia({ reducedMotion: 'no-preference' });
  }
  done();
};
