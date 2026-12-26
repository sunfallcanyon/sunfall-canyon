// What the tests of the things to use in town share: standing before something in a building's own frame, your eyes, feet and
// hands there, and using a thing while watching what your hands do and what moves
module.exports = async (page, { gwait }, T, touch) => {
  const { ev, stand, until } = T;
  await ev(() => {
    const t = window.__t, pl = t.CUT.place, V = t.THREE.Vector3, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), r2 = (v) => +v.toFixed(2);
    H.spot = (i) => (i < 0 ? pl.LOTS[-1 - i] : pl.HOUSES[i]);
    // your eyes in a building's own frame, how high they are over its floor, and which way you look there
    H.me = (i = H.last) => { const c = t.camera.position, b = H.spot(i), q = pl.into(b, c.x, c.z, [0, 0]), y = t.foot.yaw; return { x: r2(q[0]), z: r2(q[1]), up: r2(c.y - b.py - pl.FL), fx: r2(-Math.sin(y) * b.c + Math.cos(y) * b.sn), fz: r2(-Math.sin(y) * b.sn - Math.cos(y) * b.c), on: t.USE ? t.USE.on : 'none' }; };
    H.feet = (i = H.last) => { const f = t.foot.pos, b = H.spot(i), q = pl.into(b, f.x, f.z, [0, 0]); return { x: r2(q[0]), z: r2(q[1]), up: r2(f.y - 1.65 - b.py - pl.FL) }; };
    // your own hands that are out on something: which, where, and whether they are drawn
    H.hands = () => (t.USE ? t.RIG.out() : []).map((h) => ({ sd: h.sd, at: h.at.toArray().map(r2) }));
    // stand somewhere in a building's frame, looking at a point of it (height over its floor)
    H.look = (i, x, z, tx, tz, ty = 0.45) => { const b = H.spot(i), a = pl.outOf(b, x, z), c = pl.outOf(b, tx, tz, pl.FL + ty), f = t.foot; if (t.pilot.mode !== 'foot') { H.park(16, -300, 0); t.getOut(); } H.last = i; f.pos.set(a.x, 0, a.z); f.pos.y = b.py + pl.FL + 1.65; f.pos.y = t.footGround(a.x, a.z) + 1.65; f.yaw = Math.atan2(-(c.x - a.x), -(c.z - a.z)); f.pitch = Math.atan2(c.y - f.pos.y, Math.hypot(c.x - a.x, c.z - a.z)); f.vy = 0; f.grounded = true; t.keys.clear(); };
    // whether you could stand there
    H.free = (i, x, z) => { const b = H.spot(i), a = pl.outOf(b, x, z), p = new V(a.x, 0, a.z), y = t.footGround(a.x, a.z); t.LIFE.slide(p, p, y); return Math.hypot(p.x - a.x, p.z - a.z) < 0.02; };
  });
  const me = (i) => ev((i) => H.me(i), i), feet = (i) => ev((i) => H.feet(i), i), E = 'E · ', say = (s) => (touch ? s : E + s);
  const near = (a, b, d) => Math.abs(a - b) <= d;
  const H0 = () => ev(() => { const t = window.__t, p = t.foot.pos; return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), on: t.USE ? t.USE.on : '' }; });
  // ---------------------------------------------------------------- things to work with your hands
  // stands at a thing's own spot (a step back from it), looks at it, uses it, and watches the hands and what moves. o: { hold: keep E down, sec: watch longer }
  const things = () => ev(() => { const U = window.__t.USE; return U && U.things ? U.things.map((t, i) => ({ i, id: t.id, name: t.b.name || 'lot', sec: t.sec, r: t.r || 0.16, far: t.far || 0, at: t.b.name ? window.__t.CUT.place.HOUSES.indexOf(t.b) : -1 - window.__t.CUT.place.LOTS.indexOf(t.b) })) : []; });
  const face = (i, back = 0.3) => ev(([i, back]) => {
    const t = window.__t, th = t.USE.things[i], b = th.b, P = t.CUT.place, L = t.LIFE, [x, z] = th.spot, d = Math.hypot(x - th.x, z - th.z), f = t.foot;
    for (const k of [back, 0.15, 0]) { const X = x + ((x - th.x) / d) * k, Z = z + ((z - th.z) / d) * k, v = P.outOf(b, X, Z, 0), y = L.floorAt(v.x, v.z, f.pos.y - 1.65); f.pos.set(v.x, 0, v.z); const feet = b.py + (b.w && z > 2.95 ? 0 : P.FL); f.pos.y = feet + 1.65; f.vy = 0; f.grounded = true; const p = [v.x, v.z]; if (L.ease(p, feet) && Math.hypot(p[0] - v.x, p[1] - v.z) < 0.02) break; }
    const g = P.outOf(b, th.x, th.z, th.y); f.yaw = Math.atan2(-(g.x - f.pos.x), -(g.z - f.pos.z)); f.pitch = Math.atan2(g.y - f.pos.y, Math.hypot(g.x - f.pos.x, g.z - f.pos.z)); return { x: f.pos.x, y: f.pos.y, z: f.pos.z };
  }, [i, back]);
  const watch = (i, sec) => ev(([i, sec]) => new Promise((ok) => {
    const t = window.__t, th = t.USE.things[i], P = t.CUT.place, g = P.outOf(th.b, th.x, th.z, th.y), t0 = t.time, r = { near: 9, on: new Set(), sds: new Set(), water: 0, held: new Set() }, turn = {};
    const go = () => {
      for (const h of t.RIG.out()) { const d = h.at.distanceTo(g); if (d < r.near) r.near = d; if (d < (th.r || 0.16) + 0.12) r.sds.add(h.sd); }
      r.on.add(t.USE.on); if (t.USE.held) r.held.add(t.USE.held); r.water = Math.max(r.water, t.USE.water || 0);
      for (const [n, a] of Object.entries(t.USE.turned || {})) { const q = (turn[n] ||= [a, a]); q[0] = Math.min(q[0], a); q[1] = Math.max(q[1], a); }
      if (t.time - t0 < sec) requestAnimationFrame(go); else ok({ near: +r.near.toFixed(2), on: [...r.on], hands: [...r.sds].length, water: +r.water.toFixed(2), held: [...r.held], turn: Object.fromEntries(Object.entries(turn).map(([n, q]) => [n, +(q[1] - q[0]).toFixed(2)]).filter(([, a]) => a > 0.01)), end: t.USE.on, busy: t.USE.busy });
    }; go();
  }), [i, sec]);
  const work = async (i, sec) => { await ev(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', bubbles: true }))); await gwait(0.05); await ev(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', bubbles: true }))); return watch(i, sec); };
  const ready = async () => { await stand(0, 0, 3.4, 0, 0); await until(() => window.__t.CUT.place.HOUSES.every((b) => b.group), null, 30); };
  const find = async (id, name) => { const l = await things(); return l.find((t) => t.id === id && (!name || t.name === name)); };
  return { me, feet, say, near, H0, things, face, watch, work, ready, find };
};
