// Tests of version 64: Wade's rope trick. LINE: what he says. SPIN: the loop over his head. THROW: off it goes, over a milk
// can, and home again. SACK: what he carries stays where he puts it. LEAVE: cut short. FILM: out of the films' way. PLACES: wherever you stand you can see what it lands on. HERO: after the ending it is you he ropes
module.exports = async (page, { gwait, part }) => {
  const T = await require('../town.js')(page, { gwait }), { ev, check, see, pops, play, walk, stand, until, done, folk, shot } = T;
  const { use, box, visit, touch } = await folk(), pics = !!process.env.PICS, LINE = 'Loop de loop... and THERE she goes!';
  if (part === 'HERO') await ev(() => { const t = window.__t; for (const m of t.MISSIONS) t.MS.done.push(m.id); t.store.set('sunfall-town', { ...(t.store.get('sunfall-town', null) || {}), day: 1, clock: 100, done: true }); t.AFTER.load(); });
  await play(); await ev(() => { window.__t.foot.light = false; });
  // everything about the rope, frame by frame
  await ev(() => {
    const t = window.__t, P = t.CUT.place, V3 = t.THREE.Vector3, q = [0, 0]; H.rec = []; H.c = t.CAST.cast.find((c) => c.who === 'wade'); H.shop = P.HOUSES.find((b) => b.name === 'FEED & SEED');
    H.put = (i) => { const c = H.c, s = c.day[i]; Object.assign(c, { i, x: s.x, z: s.z, yaw: s.yaw, go: false, way: null, v: 0, s: 0, w: 0, a: 0, t: 90, deed: null, fy: undefined, load: false, trip: null, bored: 0, hailed: t.time, away: false }); };
    const go = () => {
      const r = t.CAST.rope(), c = H.c; if (r && r.pts) {
        const n = r.pts.length, L = r.pts, D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), out = { s: r.s, deed: c.deed ? c.deed.s : -1, held: r.held, tight: r.tight, loop: r.loop, run: r.run, end: r.end };
        const at = (s) => { const u = Math.min(s / r.gap, n - 1.001), i = Math.floor(u), f = u - i; return L[i].map((v, k) => v + (L[i + 1][k] - v) * f); };
        const h = c.p.arms[1].hand, K = c.p.handK || 1, palm = h.localToWorld(new V3(-0.04 * K, -0.085 * K, 0)).toArray(), l = c.p.arms[0].hand, left = l.localToWorld(new V3(0.04 * K, -0.085 * K, 0)).toArray();
        out.hand = D(at(r.run), palm); out.left = D(at(r.end), left); out.eye = D(L[0], at(r.loop));
        let long = 0, most = 0; for (let i = 0; i < n - 2; i++) { const d = D(L[i], L[i + 1]); long += d; most = Math.max(most, d / r.gap); } out.long = long / ((n - 2) * r.gap); out.most = most;
        // the loop: how round, how wide each way, which way it lies from his hand, and how far round the thing it is thrown at
        const m = Math.max(3, Math.floor(r.loop / r.gap)), ring = L.slice(0, m), C = [0, 1, 2].map((k) => ring.reduce((a, p) => a + p[k], 0) / m), rad = ring.map((p) => D(p, C)), mean = rad.reduce((a, b) => a + b, 0) / m;
        out.mean = mean; out.dent = Math.sqrt(rad.reduce((a, b) => a + (b - mean) ** 2, 0) / m) / mean; out.wide = Math.max(...ring.map((p, i) => D(p, ring[(i + (m >> 1)) % m]))); out.thin = Math.min(...ring.map((p, i) => D(p, ring[(i + (m >> 1)) % m])));
        out.up = C[1] - c.y; out.way = Math.atan2(C[2] - palm[2], C[0] - palm[0]); out.C = C; out.palm = palm;
        const g = r.goal; if (g) { let w = 0; for (let i = 0; i < m; i++) { const a = ring[i], b = ring[(i + 1) % m]; w += Math.atan2((a[0] - g.x) * (b[2] - g.z) - (a[2] - g.z) * (b[0] - g.x), (a[0] - g.x) * (b[0] - g.x) + (a[2] - g.z) * (b[2] - g.z)); } out.round = Math.abs(w) / (2 * Math.PI); out.near = Math.max(...ring.map((p) => Math.hypot(p[0] - g.x, p[2] - g.z))); out.low = C[1] - g.y; out.goal = [g.x, g.y, g.z]; out.kind = g.kind; }
        // how far the part between the eye and his hand is from a straight line
        const A = at(r.loop), B = palm, len = D(A, B); let sag = 0; for (let s = r.loop; s < r.run; s += r.gap) { const p = at(s), u = ((p[0] - A[0]) * (B[0] - A[0]) + (p[1] - A[1]) * (B[1] - A[1]) + (p[2] - A[2]) * (B[2] - A[2])) / (len * len || 1); sag = Math.max(sag, D(p, A.map((v, k) => v + (B[k] - v) * u))); } out.sag = sag; out.far = len;
        // through his hat, a wall, the roof or the floor
        const hd = c.p.head.getWorldPosition(new V3()); out.hat = L.slice(0, Math.ceil(r.run / r.gap)).filter((p) => { const d = Math.hypot(p[0] - hd.x, p[2] - hd.z), y = p[1] - c.y; return (d < 0.13 && y > 1.6 && y < 1.9) || (d < 0.25 && y > 1.73 && y < 1.79); }).length;
        out.wall = 0; out.sunk = 0; for (const p of L.slice(0, n - 1)) { P.into(H.shop, p[0], p[2], q); const y = p[1] - H.shop.py, on = Math.abs(q[0]) < 5.7 && q[1] < 2.77; if (Math.abs(q[0]) < 5.5 && (q[1] < 0.19 || (q[1] < 2.9 && y > 2.93))) out.wall++; if (y < (on ? P.FL : t.heightAt(p[0], p[2]) - H.shop.py) - 0.04) out.sunk++; }
        // where on your screen the thing it is thrown at is, and whether the box with his words is over it
        if (g) { const v = new V3(g.x, g.y, g.z).project(t.camera), e = document.getElementById('talk').getBoundingClientRect(), x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; out.scr = [+v.x.toFixed(2), +v.y.toFixed(2)]; out.seen = v.z < 1 && Math.abs(v.x) < 0.94 && Math.abs(v.y) < 0.94 && !(x > e.left && x < e.right && y > e.top && y < e.bottom); }
        H.rec.push(out);
      } requestAnimationFrame(go);
    }; requestAnimationFrame(go);
  });
  const trick = async () => { await ev(() => { H.rec.length = 0; }); if (touch) await page.click('#talk .tk-opts .tk-o:nth-of-type(4)'); else await page.keyboard.press('Digit6'); };
  const over = (sec = 12) => until(() => !H.c.deed, null, sec), rec = () => ev(() => H.rec), r2 = (v) => (typeof v === 'number' ? +v.toFixed(3) : v);
  const meet = async (i = 0, d = 2.2) => { await visit('wade', 2.6); await ev(([i, d]) => { H.put(i); H.meet('wade', d); }, [i, d]); await gwait(0.5); await use(); await gwait(0.6); };
  const span = (a, f) => { const v = a.map(f).filter((x) => x !== undefined); return v.length ? [r2(Math.min(...v)), r2(Math.max(...v))] : [NaN, NaN]; };

  // he at his i-th stop and you before him, a round from the way out to the street
  const spot = (i, a) => ev(([i, a]) => { H.put(i); const t = window.__t, P = t.CUT.place, c = H.c, f = t.foot, out = H.shop.yaw + a, q = [0, 0], x = c.x + Math.sin(out) * 1.9, z = c.z + Math.cos(out) * 1.9; P.into(H.shop, x, z, q); if (q[1] < 0.6 || Math.abs(q[0]) > 5.2) return false; f.pos.set(x, c.y + 1.65, z); f.pos.y = t.footGround(x, z) + 1.65; f.yaw = Math.atan2(f.pos.x - c.x, f.pos.z - c.z); f.pitch = -0.05; f.vy = 0; f.grounded = true; t.keys.clear(); H.yaw0 = f.yaw; H.q = [...q]; return true; }, [i, a]);
  if (part === 'LINE') {
    await meet(); await trick(); await gwait(0.3); const b = await box(); check('he says it the way he should', b && b.line === LINE, b && b.line);
    const L = await ev(() => { const l = JSON.parse(document.getElementById('voiceData').dataset.h).wade.do0; return { sec: l[2] / 1000, text: l[3], lips: l[4] }; }); check('and it is what was recorded', L.text === LINE, L.text);
    // the shapes his mouth makes: [shape, from, to] in seconds
    const lip = []; let at = 0; for (let i = 0; i < L.lips.length; i += 2) { const n = parseInt(L.lips[i + 1], 36) / 50, was = lip[lip.length - 1]; if (was && was[0] === L.lips[i]) was[2] += n; else lip.push([L.lips[i], at, at + n]); at += n; }
    const th = lip.findIndex((l) => l[0] === 't'), there = lip[th + 1], gap = lip.slice(0, th).filter((l) => l[0] === '_' && l[1] > 0.3).sort((a, b) => b[2] - b[1] - a[2] + a[1])[0];
    check('with a pause after the loop de loop', gap && gap[2] - gap[1] > 0.35, gap); check('and THERE is the word he leans on', there && there[0] === 'e' && there[2] - there[1] > 0.25, there);
    await until(() => H.rec.some((r) => !r.held && r.s > 1), null, 8); const r = await rec(), go = r.find((x) => !x.held && x.s > 1); check('and lets it go on that word', go && go.deed > there[1] - 0.12 && go.deed < there[2] + 0.06, [go && r2(go.deed), there]);
    await over(); const all = await ev(() => document.documentElement.innerHTML.includes('Round, and round')); check('the old words are gone', !all, all);
  } else if (part === 'SPIN' || part === 'THROW' || part === 'HERO') {
    await meet(); const was = await ev(() => [H.c.x, H.c.z]); await trick(); await pops();
    if (pics) for (let i = 0; i < 22; i++) { await gwait(0.25); await shot(`rope-${part}-${String(i).padStart(2, '0')}`); }
    await until(() => !H.c.deed, null, 14); const told = await pops(); const R = await rec(), cut = R.findIndex((r) => !r.held && r.s > 1), spin = R.slice(0, Math.max(0, cut)).filter((r) => r.loop > 2.2), fly = R.slice(Math.max(0, cut)), held = R.filter((r) => r.tight), away = R.slice(R.lastIndexOf(held[held.length - 1]) + 1);
    if (part === 'SPIN') {
      check('the rope is always in both his hands', R.length > 40 && R.every((r) => r.hand < 0.03 && r.left < 0.06), [R.length, span(R, (r) => r.hand), span(R, (r) => r.left)]);
      check('it is one rope: it never stretches', R.length > 40 && R.every((r) => r.long > 0.97 && r.long < 1.04 && r.most < 1.25), [span(R, (r) => r.long), span(R, (r) => r.most)]);
      check('the loop runs through its own eye', R.length > 40 && R.every((r) => r.eye < 0.03), span(R, (r) => r.eye));
      check('over his head, as wide as a barrel and more', spin.length > 15 && spin.slice(8).every((r) => r.up > 1.75 && r.up < 2.4 && r.wide > 0.7), [spin.length, span(spin.slice(8), (r) => r.up), span(spin.slice(8), (r) => r.wide)]);
      let turn = 0; for (let i = 1; i < spin.length; i++) turn += Math.atan2(Math.sin(spin[i].way - spin[i - 1].way), Math.cos(spin[i].way - spin[i - 1].way)); check('swinging round his hand, twice and more', Math.abs(turn) > 4 * Math.PI, r2(turn / 2 / Math.PI));
      check('and never a stiff hoop: it bends as it goes', spin.length > 15 && spin.every((r) => r.dent > 0.03) && Math.max(...spin.map((r) => r.dent)) - Math.min(...spin.map((r) => r.dent)) > 0.03, span(spin, (r) => r.dent));
      check('but it stays open', spin.length > 15 && spin.slice(8).every((r) => r.thin > 0.3), span(spin.slice(8), (r) => r.thin));
    }
    if (part !== 'SPIN') {
      check('it flies, and lands round what he threw it at', fly.length > 10 && held.length > 8 && held.every((r) => Math.abs(r.round - 1) < 0.05), [held.length, span(held, (r) => r.round)]);
      check(part === 'HERO' ? 'which is you' : 'a milk can', held.length && held[0].kind === (part === 'HERO' ? 'you' : 'can'), held[0] && held[0].kind);
      check('pulls tight', held.length && Math.max(...held.slice(2).map((r) => r.near)) < (part === 'HERO' ? 0.48 : 0.22), span(held, (r) => r.near));
      check('with the rope straight between it and his hand', held.length > 8 && held.slice(4).some((r) => r.sag < 0.05 * r.far), [span(held.slice(4), (r) => r.sag), span(held, (r) => r.far)]);
      check('comes off again, and home', away.length > 8 && away[away.length - 1].far < 0.5 && away[away.length - 1].end < 2.2, away.length && [r2(away[away.length - 1].far), r2(away[away.length - 1].end)]);
      check('and is gone from his hands at the end', await ev(() => !window.__t.CAST.rope()));
      const now = await ev(() => [H.c.x, H.c.z]); check('he is back where he was', Math.hypot(now[0] - was[0], now[1] - was[1]) < 0.15, r2(Math.hypot(now[0] - was[0], now[1] - was[1])));
    }
    { const f = R.filter((r) => !r.held && r.most > 1.4).map((r) => [r2(r.s), r2(r.most)]); check('and all that time it never tears through anything', R.length > 40 && !f.length, f.slice(0, 8)); }
    if (part === 'HERO') { check('he has roped you', (await box()).line === "This one's for you, partner!" && /Roped!/.test(JSON.stringify(told)), told); await walk(1); check('and you can walk away', true); }
    check('never through his hat', R.length > 40 && R.every((r) => !r.hat), R.filter((r) => r.hat).map((r) => [r2(r.s), r.hat]).slice(0, 8)); check('nor through a wall, the roof or the floor', R.length > 40 && R.every((r) => !r.wall && !r.sunk), R.filter((r) => r.wall || r.sunk).map((r) => [r2(r.s), r.wall, r.sunk]).slice(0, 8));
  } else if (part === 'SACK') {
    // with a sack of feed on his shoulder he puts it down first, and it stays where he put it until he is done
    await visit('wade', 2.6); await spot(await ev(() => H.c.day.findIndex((d) => { const q = [0, 0]; window.__t.CUT.place.into(H.shop, d.x, d.z, q); return q[1] < 1.3; })), +(process.env.AT || 0)); await ev(() => { const c = H.c, V3 = window.__t.THREE.Vector3; c.load = true; H.sack = []; const go = () => { const o = c.has.sack; if (o && o.visible) { o.updateWorldMatrix(true, false); const v = new V3(), q = [0, 0]; o.getWorldPosition(v); window.__t.CUT.place.into(H.shop, c.x, c.z, q); H.sack.push({ s: c.deed ? c.deed.s : -1, down: c.down, at: v.toArray(), z: q[1], y: c.y }); } requestAnimationFrame(go); }; go(); });
    await gwait(0.4); await use(); await gwait(0.6); const up = await ev(() => H.sack[H.sack.length - 1]); check('it is on his shoulder to begin with', up && up.down < 0.1 && up.at[1] - up.y > 1.2, up && [r2(up.down), r2(up.at[1] - up.y)]);
    await trick(); await over(14); const L = await ev(() => H.sack), lie = L.filter((r) => r.down > 0.975), dist = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));
    check('it lies on the boards while he does it', lie.length > 60 && lie.every((r) => Math.abs(r.at[1] - r.y) < 0.35), span(lie, (r) => r.at[1] - r.y)); check('and does not stir', lie.length > 60 && Math.max(...lie.map((r) => dist(r.at, lie[0].at))) < 0.02, r2(Math.max(...lie.map((r) => dist(r.at, lie[0].at)))));
    check('he steps out from the wall to do it', Math.max(...lie.map((r) => r.z)) - L[0].z > 0.5, span(lie, (r) => r.z)); await gwait(1.2); const end = await ev(() => H.sack[H.sack.length - 1]); check('and then he has it on his shoulder again', end.down < 0.1 && end.at[1] - end.y > 1.2 && Math.abs(end.z - L[0].z) < 0.15, [r2(end.down), r2(end.at[1] - end.y), r2(end.z), r2(L[0].z)]);
  } else if (part === 'LEAVE') {
    // cut short, he winds it in and it is back on his belt; and with less motion asked for, your view is left alone
    const out = () => ev(() => !!window.__t.CAST.rope()), at = (n) => until((n) => { const r = window.__t.CAST.rope(); return r && r.s > n; }, n, 8), gone = async () => { const t0 = await ev(() => window.__t.time); await until(() => !window.__t.CAST.rope(), null, 4); return r2((await ev(() => window.__t.time)) - t0); };
    const coil = () => ev(() => { const c = H.c, m = c.p.pelvis.children.find((o) => o.name === 'coil'); return !!m && m.visible && m.geometry.drawRange.count; }); await visit('wade', 2.6); await spot(1, 0); await gwait(0.6); const full = await coil(); check('the rope hangs coiled on his belt', full > 5000, full);
    for (const [name, s, go] of [['walk off while he swings it', 1.6, () => ev(() => { const f = window.__t.foot, c = H.c; f.pos.x += (f.pos.x - c.x) * 1.2; f.pos.z += (f.pos.z - c.z) * 1.2; window.__t.CAST.bye(); })], ['ask for something else while it is out', 3.2, () => page.keyboard.press('Digit4')], ['leave while it is out', 3.6, () => ev(() => window.__t.CAST.bye())]]) {
      await spot(1, 0); await gwait(0.4); await use(); await gwait(0.6); await trick(); await at(s); await go(); const sec = await gone(); await gwait(0.5); const c = await coil(); check(name + ': he winds it in', !(await out()) && sec < 1.2, sec); check('and there it hangs', c === full, [c, full]); await ev(() => window.__t.CAST.bye()); await gwait(2);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' }); let most = 0, seen = 0; for (const i of [1, 2]) { await spot(i, 2.2) || await spot(i, 1.1); await gwait(0.4); await use(); await gwait(0.6); const y0 = await ev(() => window.__t.foot.yaw); await trick(); await at(3.3); seen++; most = Math.max(most, Math.abs((await ev(() => window.__t.foot.yaw)) - y0)); await over(14); await ev(() => window.__t.CAST.bye()); await gwait(1); }
    check('with less motion asked for, your view does not turn', seen === 2 && most < 0.002, [seen, most]);
  } else if (part === 'FILM') {
    // the films have the street to themselves: no milk cans for people to walk through, and no rope left lying from a trick cut short
    const cans = () => ev(() => { let n = null; window.__t.CUT.place.town.traverse((o) => { if (o.name === 'milk cans') n = o.visible; }); return n; });
    await visit('wade', 2.6); await spot(1, 0); await gwait(0.4); await use(); await gwait(0.6); await trick(); await until(() => { const r = window.__t.CAST.rope(); return r && r.s > 3.5; }, null, 8); check('there are milk cans about', (await cans()) === true);
    for (const which of ['play', 'playEnd']) { await ev((w) => window.__t.CUT[w](), which); await until(() => window.__t.CUT.playing && window.__t.CUT.t > 1.5, null, 20); check(`${which}: not in the film`, (await cans()) === false && !(await ev(() => window.__t.CAST.rope())), [await cans(), await ev(() => !!window.__t.CAST.rope())]); }
  } else if (part === 'PLACES') {
    // all round him, at each of his four stops
    let n = 0; const bad = [], kinds = new Set(), turns = []; for (const i of [0, 1, 2, 3]) for (const a of [-2.2, -1.1, 0, 1.1, 2.2]) {
      await visit('wade', 2.6); if (!(await spot(i, a))) continue;
      await gwait(0.4); await use(); await gwait(0.6); if (!(await box())) { bad.push([i, a, 'no talk']); continue; } await trick(); await over(14); const R = await rec(), held = R.filter((r) => r.tight), w = await ev(() => [H.q.map((v) => +v.toFixed(1)), +(window.__t.foot.yaw - H.yaw0).toFixed(2)]); n++; kinds.add(held[0] && held[0].goal.map((v) => v.toFixed(1)).join());
      const why = [!held.length && 'missed', held.length && !held.slice(3).some((r) => r.seen) && `not seen ${held[Math.min(4, held.length - 1)].scr}`, R.some((r) => r.wall || r.sunk) && `through something ${JSON.stringify(R.filter((r) => r.wall || r.sunk).map((r) => [r2(r.s), r.wall, r.sunk]).slice(0, 4))}`, R.some((r) => r.hat) && `his hat ${JSON.stringify(R.filter((r) => r.hat).map((r) => [r2(r.s), r.hat]))}`, Math.abs(w[1]) > 0.35 && `left looking elsewhere ${w[1]}`].filter(Boolean); if (why.length) bad.push([i, a, w[0], ...why]);
    }
    check('wherever you stand he hits what he throws at, in plain sight', n > 11 && !bad.length, [n, JSON.stringify(bad).slice(0, 900)]); check('and not always the same one', kinds.size > 2, [...kinds].join(' | '));
  }
  done();
};
