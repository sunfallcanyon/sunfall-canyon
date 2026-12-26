// V55: the people of Sunfall Town. What each of them says is in voices/lines.json
//   POSTS  each of the nine has a place of their own and something to do there, on their own feet, through nothing and nobody,
//          you included; and the films still have them all
//   JOBS   what each of them works at is really there, right under their hands
//   TALK   walk up and talk: the prompt, their lines and voices, which change as the story goes on, and leaving again
//   DEEDS  waving, giving a coin, and what each of them can do for you
//   HAIL   they call out as you come up, once, louder the nearer you are, and not at all with the sound off
// TOUCH=1 does it all with taps instead of keys. FAST=1 NOPICS=1 is the quick way.
const fs = require('fs'), path = require('path');
module.exports = async (page, { gwait, part, info }) => {
  const { ev, tag, shot, check, pops, see, until, play, walk, stand, at, done } = await require('../town.js')(page, { gwait });
  const LINES = JSON.parse(fs.readFileSync(path.join(__dirname, '../../voices/lines.json'), 'utf8')).people;
  const touch = !!process.env.TOUCH;
  // who is where: the building (hangar: none of the ten), in it or outside, and what the prompt calls them
  const CAST = { boone: ['SHERIFF', 'out', 'Sheriff Boone'], nell: ['DINER', 'in', 'Nell'], amos: ['POST OFFICE', 'out', 'Amos'], wade: ['FEED & SEED', 'out', 'Wade'], rosa: ['HOTEL', 'in', 'Rosa'],
    gus: ['hangar', 'out', 'Gus'], whitlock: ['BANK', 'out', 'Mr. Whitlock'], ida: ['POST OFFICE', 'in', 'Ida'], cole: ['BARBER', 'out', 'Cole'] }, WHO = Object.keys(CAST);
  await ev((WHO) => {
    const t = window.__t, pl = t.CUT.place, q = [0, 0];
    H.WHO = WHO; H.root = (who) => pl.walkers[WHO.indexOf(who)].p.root; H.man = (who) => pl.walkers[WHO.indexOf(who)].p;
    H.seen = (who) => { for (let o = H.root(who); o; o = o.parent) if (!o.visible) return false; return true; };
    // the building somebody is at, and whether in it
    H.where = (who) => {
      const p = H.root(who).position; let best = null;
      for (const b of [...pl.HOUSES, ...pl.LOTS.filter((b) => b.hangar)]) { pl.into(b, p.x, p.z, q); const w = (b.w || 14) / 2, dx = Math.max(0, Math.abs(q[0]) - w), dz = q[1] > 0 ? Math.max(0, q[1] - (b.hangar ? 9 : 2.8)) : Math.max(0, -9 - q[1]), d = Math.hypot(dx, dz); if (!best || d < best.d) best = { d, name: b.name || 'hangar', in: dx === 0 && q[1] < 0 && !b.hangar, x: +q[0].toFixed(2), z: +q[1].toFixed(2) }; }
      return best;
    };
    // stand d metres from somebody, on the side they are facing, looking at them
    H.meet = (who, d = 1.9) => {
      const f = t.foot; if (t.pilot.mode !== 'foot') { H.park(16, -300, 0); t.getOut(); }
      const r = H.root(who).position, all = [...pl.HOUSES, ...pl.LOTS];
      // anything within m of a point, between the knees and the head (or, for high, over your head: a wall)
      const inWay = (x, z, m, high) => all.some((b) => { if ((x - b.px) ** 2 + (z - b.pz) ** 2 > 400) return false; pl.into(b, x, z, q); const lo = r.y - b.py + 0.4, hi = r.y - b.py + (high ? 2.4 : 1.6); return b.box.some((B) => B[4] < hi && B[5] > (high ? r.y - b.py + 1.9 : lo) && B[4] < r.y - b.py + 1.5 && q[0] > B[0] - m && q[0] < B[1] + m && q[1] > B[2] - m && q[1] < B[3] + m) || b.round.some((C) => C[3] < hi && C[4] > lo && !high && Math.hypot(q[0] - C[0], q[1] - C[1]) < C[2] + m); });
      for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
        const y = H.root(who).rotation.y + a, x = r.x - Math.sin(y) * d, z = r.z - Math.cos(y) * d; if (inWay(x, z, 0.32)) continue;
        let wall = false; for (let k = 1; k < 10; k++) wall ||= inWay(r.x + (x - r.x) * k / 10, r.z + (z - r.z) * k / 10, 0, true); if (wall) continue;
        f.pos.set(x, 0, z); f.pos.y = r.y + 1.65; const g = t.footGround(x, z); f.pos.y = g + 1.65; f.yaw = y + Math.PI; f.pitch = -0.05; f.vy = 0; f.grounded = true; t.keys.clear(); return true;
      }
      return false;
    };
    H.box = () => { const b = document.getElementById('talk'); return !b || b.hidden || !b.getClientRects().length ? null : { name: document.getElementById('tkName').textContent, line: document.getElementById('tkLine').textContent, keys: [...b.querySelectorAll('button')].filter((x) => !x.hidden && x.getClientRects().length).map((x) => x.textContent.replace(/\s+/g, ' ').trim()) }; };
  }, WHO);
  const box = () => ev(() => H.box());
  // press E, or tap the button that stands for it
  const use = async () => { if (touch) await ev(() => { const b = document.getElementById('actBtn'); if (!b.getClientRects().length) return; for (const k of ['touchstart', 'touchend']) b.dispatchEvent(new Event(k, { bubbles: true, cancelable: true })); }); else await page.keyboard.press('KeyE'); await gwait(0.15); };
  const choose = async (n) => { if (touch) await page.click(`#talk button:nth-of-type(${n})`); else await page.keyboard.press(n === 1 ? 'KeyE' : `Digit${n - 1}`); await gwait(0.15); };
  // turn your back on them and go
  const leave = async (sec = 1.8) => { await ev(() => { window.__t.foot.yaw += Math.PI; }); await walk(sec); };
  // or off the way that takes you furthest from somebody, round whatever is in the room
  const off = async (who) => { await ev((w) => { const t = window.__t, f = t.foot, r = H.root(w).position; let best = [0, -1]; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, p = f.pos.clone(), n = p.clone(); for (let k = 0; k < 26; k++) { n.set(p.x - Math.sin(a) * 0.25, p.y, p.z - Math.cos(a) * 0.25); t.LIFE.slide(p, n, p.y - 1.65); p.copy(n); } const d = Math.hypot(p.x - r.x, p.z - r.z); if (d > best[1]) best = [a, d]; } f.yaw = best[0]; }, who); await walk(1.8); };
  const said = () => ev(() => { const v = window.__t.VOICE.last; return v && { who: v.who, key: v.key, text: v.text, sec: v.sec }; });
  // a while of somebody: how high their right hand gets over the shoulder, how far it goes, and how high your own is in a wave
  const watch = (w, sec) => ev(([w, sec]) => new Promise((done) => { const t = window.__t, t0 = t.time, V = t.THREE.Vector3, p = H.man(w); let up = -9, went = 0, was = null, mine = 0; const tick = () => { const h = p.arms[1].hand.getWorldPosition(new V()), s = p.arms[1].sh.getWorldPosition(new V()); up = Math.max(up, h.y - s.y); if (was) went += was.distanceTo(h); was = h; mine = Math.max(mine, t.RIG.waving || 0); if (t.time - t0 > sec) done({ up: +up.toFixed(2), went: +went.toFixed(2), mine: +mine.toFixed(2) }); else requestAnimationFrame(tick); }; tick(); }), [w, sec]);
  // near enough to somebody's house for its room to be shown, and then up to them, on foot
  const visit = async (who, d) => { await ev((w) => { const pl = window.__t.CUT.place, b = pl.HOUSES.find((h) => h.name === w); if (b) H.stand(pl.HOUSES.indexOf(b), 0, 3.4, 0, 0); else H.meet('gus', 6); }, CAST[who][0]); await gwait(1.2); await ev(([w, d]) => H.meet(w, d), [who, d]); await gwait(0.5); await ev(([w, d]) => H.meet(w, d), [who, d]); await gwait(0.3); };

  if (part === 'JOBS') {
    await play(); await ev(() => H.stand(3, 0, 5, 0, 0)); await gwait(2);
    // every place where they have their hands on something: a counter, a pot, flowers, a drum, a letter box
    const jobs = await ev(() => window.__t.CAST.cast.flatMap((c) => c.day.map((S, i) => [c.who, i, S.do, S.h])).filter((j) => j[3] || ['keys', 'sort'].includes(j[2])));
    check('most of them have something to work at', new Set(jobs.map((j) => j[0])).size >= 5 && jobs.length >= 10, jobs.length);
    const got = [];
    for (const [who, i, what] of jobs) {
      await ev(([who, i]) => {   // them at it, and you in the same room, or out in the street, well out of their way
        const t = window.__t, pl = t.CUT.place, c = window.__c = t.CAST.cast.find((q) => q.who === who), S = c.day[i], q = [0, 0];
        Object.assign(c, { i, x: S.x, z: S.z, yaw: S.yaw, go: false, fy: undefined, v: 0, a: 0, t: 60, deed: null, off: false, bored: 0, load: false });
        const k = pl.HOUSES.findIndex((b) => { pl.into(b, S.x, S.z, q); return Math.abs(q[0]) < b.w / 2 && q[1] > -9 && q[1] < 2.8; });
        if (k >= 0) H.stand(k, 0, q[1] > 0 ? 6 : 0.9, 0, -3); else { const f = t.foot; f.pos.set(S.x + 5, 0, S.z + 5); f.pos.y = t.footGround(f.pos.x, f.pos.z) + 1.65; }
      }, [who, i]);
      await gwait(2);
      // the nearest their right hand (the wrist, or the palm) gets to anything that stands there, looking all round it
      got.push([who, what, await ev(() => new Promise((done) => {
        const t = window.__t, V = t.THREE.Vector3, hand = window.__c.p.arms[1].hand, t0 = t.time, rc = new t.THREE.Raycaster(new V(), new V(), 0, 0.8), dirs = [], things = []; let n = 0, near = 9;
        for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) if (a || b || c) dirs.push(new V(a, b, c).normalize());
        const find = (o) => { if (!o.visible || t.CAST.cast.some((c) => c.p.root === o)) return; if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh) things.push(o); o.children.forEach(find); }; t.CUT.place.town.updateMatrixWorld(true); find(t.CUT.place.town);
        const tick = () => { if (n++ % 6 === 0) for (const h of [hand.getWorldPosition(new V()), hand.localToWorld(new V(0, -0.09, 0))]) for (const d of dirs) { rc.set(h, d); const hit = rc.intersectObjects(things, false)[0]; if (hit) near = Math.min(near, hit.distance); } if (t.time - t0 > 2.8) done(+near.toFixed(2)); else requestAnimationFrame(tick); }; tick();
      }))]);
    }
    // (with a spoon, a letter, a stamp or a wrench it is what they hold that does the touching, not the hand)
    const far = got.filter(([, what, d]) => d > (['stir', 'post', 'sort'].includes(what) ? 0.2 : ['stamp', 'tinker'].includes(what) ? 0.13 : 0.08));
    check('what they work at is really there, right under their hands', !far.length, far.length ? far : got);
    done();
  }

  if (part === 'POSTS') {
    await play(); await ev(() => H.stand(3, 0, 5, 0, 0)); await gwait(6);
    const where = await ev(() => Object.fromEntries(H.WHO.map((w) => [w, H.where(w)])));
    const goal = await ev(() => H.txt('objective', 'obS')); check('the game tells you people here will talk to you', /talk/i.test(goal) && /town/i.test(goal), goal);
    const lost = WHO.filter((w) => { const [name, side] = CAST[w], q = where[w]; return q.name !== name || q.in !== (side === 'in') || q.d > 3.5; });
    check('each of the nine is at a place of their own', !lost.length, lost.map((w) => [w, where[w]]));
    // a minute and a half of their day: where they go, what they pass through, and what they stand on
    const day = await ev(() => new Promise((done) => {
      const t = window.__t, pl = t.CUT.place, q = [0, 0], t0 = t.time, V = t.THREE.Vector3, was = {}, hand = {}, off = {}, out = { far: {}, busy: {}, feet: [], through: [], close: [9, ''] }; let n = 0;
      const all = [...pl.HOUSES, ...pl.LOTS];
      const tick = () => {
        if (n++ % 4 === 0) for (const w of H.WHO) {
          const p = H.root(w).position, h = H.man(w).arms[1].hand.getWorldPosition(new V()); (was[w] ||= p.clone()); (hand[w] ||= h.clone());
          out.far[w] = Math.max(out.far[w] || 0, +Math.hypot(p.x - was[w].x, p.z - was[w].z).toFixed(2)); out.busy[w] = Math.max(out.busy[w] || 0, +h.sub(p).distanceTo(hand[w].clone().sub(was[w])).toFixed(2));
          let floor = t.heightAt(p.x, p.z), deep = 0;
          for (const b of all) {
            if ((p.x - b.px) ** 2 + (p.z - b.pz) ** 2 > 400) continue; pl.into(b, p.x, p.z, q);
            for (const B of b.box) {
              const inx = Math.min(q[0] - B[0], B[1] - q[0]), inz = Math.min(q[1] - B[2], B[3] - q[1]), e = Math.min(inx, inz); if (e <= 0) continue;
              if (b.py + B[5] < p.y + 0.4) floor = Math.max(floor, b.py + B[5]); else if (b.py + B[4] < p.y + 1.6) deep = Math.max(deep, e);
            }
            for (const C of b.round) { const e = C[2] - Math.hypot(q[0] - C[0], q[1] - C[1]); if (e > 0 && b.py + C[4] > p.y + 0.4 && b.py + C[3] < p.y + 1.6) deep = Math.max(deep, e); }
          }
          off[w] = Math.abs(p.y - floor) > 0.06 ? (off[w] || t.time) : 0;   // (stepping down off the boards takes a moment)
          if (off[w] && t.time - off[w] > 0.3 && out.feet.length < 5) out.feet.push([w, +(p.y - floor).toFixed(2), H.where(w)]);
          if (deep > 0.04 && w !== 'amos' && out.through.length < 5) out.through.push([w, +deep.toFixed(2), H.where(w)]);
          for (const o of H.WHO) if (o < w) { const d = H.root(o).position.distanceTo(p); if (d < out.close[0]) out.close = [+d.toFixed(2), o + ' and ' + w]; }
        }
        if (t.time - t0 > 90) done(out); else requestAnimationFrame(tick);
      }; tick();
    }));
    await ev(() => H.stand(5, 0, 5, 0, 0)); await gwait(1); day.busy.rosa = (await watch('rosa', 14)).went;   // (too far off to be shown until now)
    check('they are up to something: every one of them moves, and most walk about', WHO.every((w) => day.busy[w] > 0.1) && WHO.filter((w) => day.far[w] > 1).length >= 6, { walked: day.far, hands: day.busy });
    check('their feet stay on the floor they are on', !day.feet.length, day.feet);
    check('they never walk through a wall, a counter or a post', !day.through.length, day.through);
    check('nor through each other', day.close[0] > 0.6, day.close);
    // and the ways they walk leave room for their shoulders, from one end to the other
    const tight = await ev(() => {
      const t = window.__t, pl = t.CUT.place, q = [0, 0], out = [];
      for (const [who, W] of t.CAST.ways()) for (const [x, z] of W) for (const b of [...pl.HOUSES, ...pl.LOTS]) {
        if ((x - b.px) ** 2 + (z - b.pz) ** 2 > 400) continue; pl.into(b, x, z, q);
        for (const B of b.box) if (B[5] > 0.72 && B[4] < 1.7) { const d = Math.hypot(Math.max(B[0] - q[0], 0, q[0] - B[1]), Math.max(B[2] - q[1], 0, q[1] - B[3])); if (d < 0.22) out.push([who, +d.toFixed(2), b.name || 'lot', q.map((v) => +v.toFixed(2))]); }
        for (const C of b.round) if (C[4] > 0.72 && C[3] < 1.7) { const d = Math.hypot(q[0] - C[0], q[1] - C[1]) - C[2]; if (d < 0.22) out.push([who, +d.toFixed(2), b.name || 'lot', q.map((v) => +v.toFixed(2))]); }
      }
      return { n: t.CAST.ways().length, tight: out.slice(0, 6) };
    });
    check('and the ways they walk leave room for their shoulders', tight.n > 15 && !tight.tight.length, tight);
    // step out in front of the first one to come walking along the street
    await ev(() => H.stand(3, 0, 9, 0, 0)); const met = await until(() => { const t = window.__t, c = t.CAST.cast.find((c) => !c.inn && c.go && c.v > 0.7 && c.way[c.way.length - 1][2] - c.s > 4); if (!c) return ''; const f = t.foot, y = c.yaw; f.pos.set(c.x - Math.sin(y) * 2.6, 0, c.z - Math.cos(y) * 2.6); f.pos.y = t.footGround(f.pos.x, f.pos.z) + 1.65; f.vy = 0; f.grounded = true; f.yaw = y + Math.PI; f.pitch = 0; window.__p = c; return c.who; }, 0, 60);
    await gwait(2.5);
    const q = await ev(() => { const t = window.__t, r = window.__p.p.root, f = t.foot.pos, dx = f.x - r.position.x, dz = f.z - r.position.z, d = Math.hypot(dx, dz); return { d: +d.toFixed(2), facing: +((-Math.sin(r.rotation.y) * dx - Math.cos(r.rotation.y) * dz) / d).toFixed(2) }; });
    check('one you stand in front of stops, and turns to face you', met && q.d > 0.9 && q.d < 3 && q.facing > 0.85, [met, q]);
    const near = await ev(() => new Promise((done) => { const t = window.__t, t0 = t.time; t.keys.add('KeyW'); let near = 99; const tick = () => { const r = window.__p.p.root.position, f = t.foot.pos; near = Math.min(near, Math.hypot(r.x - f.x, r.z - f.z)); t.foot.yaw = Math.atan2(-(r.x - f.x), -(r.z - f.z)); if (t.time - t0 > 2.5) { t.keys.clear(); done(+near.toFixed(2)); } else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }));
    check('you cannot walk through anybody', near > 0.5 && near < 0.8, near);
    // Cole goes past the barber's door just as you make for it: you go round him and in
    const past = [], shop = await ev(() => window.__t.CUT.place.HOUSES.findIndex((b) => b.name === 'BARBER'));
    for (const f of [0.5, 0.6, 0.7, 0.8]) {
      await stand(shop, 0, 5, 0, 0);
      await ev((f) => { const c = window.__t.CAST.cast.find((q) => q.who === 'cole'), a = c.day[0], S = c.day[1], w = [[a.x, a.z], ...S.via, [S.x, S.z]], o = []; let L = 0; w.forEach((q, j) => { if (j) L += Math.hypot(q[0] - w[j - 1][0], q[1] - w[j - 1][1]); o.push([...q, L]); }); Object.assign(c, { i: 1, way: o, s: f * L, go: true, off: false, bored: 99 }); }, f);
      await gwait(0.2); await walk(2.8); const q = await at(shop); if (!(q.z < -1 && Math.abs(q.x) < 0.6)) past.push([f, q]);
    }
    check('somebody going past a door does not keep you out', !past.length, past);
    // straight at somebody, dead centre: you stop in front of them, to talk; keep pushing and you step round them
    const by = []; await visit('gus', 2); const at0 = await ev(() => { const p = H.root('gus').position, f = window.__t.foot; f.yaw = Math.atan2(-(p.x - f.pos.x), -(p.z - f.pos.z)); return [f.pos.x, f.pos.z]; });
    for (const sec of [0.7, 1.4]) { await walk(sec); by.push(await ev((a) => { const p = H.root('gus').position, f = window.__t.foot.pos, d = Math.hypot(p.x - a[0], p.z - a[1]); return +(((f.x - a[0]) * (p.x - a[0]) + (f.z - a[1]) * (p.z - a[1])) / d - d).toFixed(2); }, at0)); }
    check('walk straight up to somebody and you stop in front of them', by[0] < -0.4 && by[0] > -0.8, by); check('and keep on walking and you step round them', by[1] > 0.8, by);
    // behind the post office counter, with the counter on the side you would step to
    await ev(() => { const t = window.__t, pl = t.CUT.place, i = pl.HOUSES.findIndex((h) => h.name === 'POST OFFICE'), c = t.CAST.cast.find((c) => c.who === 'ida'), s = c.day[0]; H.stand(i, 0, -2, 0, -4); Object.assign(c, { i: 0, x: s.x, z: s.z, yaw: s.yaw, go: false, way: null, t: 60, deed: null }); }); await gwait(1);
    await ev(() => { const pl = window.__t.CUT.place, i = pl.HOUSES.findIndex((h) => h.name === 'POST OFFICE'); H.stand(i, -3.2, -5.14, 0, -5.14); }); await walk(2.4); const co = await ev(() => { const pl = window.__t.CUT.place; return H.in(pl.HOUSES.findIndex((h) => h.name === 'POST OFFICE')); }); check('on the free side, if there is a counter on the other', co.x > -0.6, co);
    // seen when they should be
    await ev(() => H.stand(5, 0, 5, 0, 0)); await gwait(1.2);
    check('outside the hotel you see Rosa through its windows, but nobody through the walls of a building far off', await ev(() => H.seen('rosa')) && !(await ev(() => H.seen('ida'))), await ev(() => H.WHO.filter(H.seen)));
    await ev(() => { const t = window.__t; H.fly(t.pathX(-1500), 60, -1500, 0, 60); }); await gwait(1);
    check('and far off down the canyon nobody is drawn', await ev(() => H.WHO.every((w) => !H.seen(w))), await ev(() => H.WHO.filter(H.seen)));
    // a film borrows them: they are all in it with empty hands, and go back to where they belong
    await ev(() => window.__t.CUT.play()); await gwait(0.6);
    check('they are all in the opening film, and put down what they were holding', await ev(() => H.WHO.every(H.seen) && window.__t.CAST.cast.every((c) => Object.values(c.has).every((o) => !o.visible))));
    await ev(() => window.__t.CUT.skip()); await gwait(1); await ev(() => H.stand(3, 0, 5, 0, 0)); await gwait(4);
    const back = await ev(() => H.WHO.map((w) => [w, H.where(w)])); check('and afterwards they are back at their places', back.every(([w, q]) => q.name === CAST[w][0] && q.d < 3.5), back.filter(([w, q]) => q.name !== CAST[w][0]));
  }

  if (part === 'TALK') {
    await play();
    const bad = { prompt: [], box: [], line: [], voice: [], turn: [], round: [], near: [] };
    for (const w of WHO) {
      await visit(w); const L = LINES[w].lines, p = await see(0.1), want = touch ? `Talk to ${CAST[w][2]}` : `E · Talk to ${CAST[w][2]}`;
      if (p.prompt !== want) { bad.prompt.push([w, p.prompt, await ev((w) => H.where(w), w)]); continue; }
      const heard = [];
      for (let i = 0; i < 4; i++) { if (i) await choose(1); else await use(); const b = await box(); if (!b || b.name !== CAST[w][2]) { bad.box.push([w, i, b]); break; } heard.push(b.line); const v = await said(); if (!v || v.who !== w || v.text !== b.line || !(v.sec > 0.5)) bad.voice.push([w, i, v]); }
      if (!heard.every((s) => [L.a1, L.a2, L.a3].includes(s))) bad.line.push([w, heard]);
      if (new Set(heard.slice(0, 3)).size !== 3 || heard[3] !== heard[0]) bad.round.push([w, heard]);
      await gwait(0.8);
      const f = await ev((w) => { const t = window.__t, p = H.man(w), V = t.THREE.Vector3, h = p.head.getWorldPosition(new V()), d = p.head.getWorldDirection(new V()).negate().setY(0).normalize(), to = t.foot.pos.clone().sub(h).setY(0).normalize(); return +d.dot(to).toFixed(2); }, w);
      if (f < 0.9) bad.turn.push([w, f]);
      await shot(`talk-${w}`);
      await off(w); await gwait(0.4); if (await box()) bad.near.push([w, 'still open', await ev((w) => { const t = window.__t, p = H.root(w).position; return +Math.hypot(p.x - t.foot.pos.x, p.z - t.foot.pos.z).toFixed(1); }, w)]);
      await ev(() => window.__t.keys.clear());
    }
    check('in front of each of them you are asked whether to talk', !bad.prompt.length, bad.prompt);
    check('and then a box opens with their name on it', !bad.box.length, bad.box);
    check('they say their own lines', !bad.line.length, bad.line);
    check('in their own voice', !bad.voice.length, bad.voice);
    check('there is more to hear each time you ask, until they have said it all', !bad.round.length, bad.round);
    check('and look at you while they talk', !bad.turn.length, bad.turn);
    check('walking off ends it', !bad.near.length, bad.near);
    // what else is on the screen, and whether the box is on top of any of it
    const clear = async (what, tall) => {
      const r = await ev((tall) => { const b = document.getElementById('talk').getBoundingClientRect(), hit = []; for (const id of ['sprintBtn', 'jumpBtn', 'helmBtn', 'inv', 'objective', 'menuBtn', 'sndBtn']) { const e = document.getElementById(id); if (!e || e.hidden || !e.getClientRects().length) continue; const q = e.getBoundingClientRect(); if (q.left < b.right - 1 && q.right > b.left + 1 && q.top < b.bottom - 1 && q.bottom > b.top + 1) hit.push(id); } return { hit, box: [b.left, b.top, b.right, b.bottom].map(Math.round), small: [...document.querySelectorAll('#talk button')].filter((x) => x.getClientRects().length && x.getBoundingClientRect().height < tall).length, high: innerHeight }; }, tall);
      check(what, !r.hit.length && !r.small && r.box[0] >= 0 && r.box[3] <= r.high, r);
    };
    // keys: they work the box while it is open, and nothing else
    if (!touch) {
      await visit('boone'); await use(); await clear('the box is clear of the other buttons', 30); const size = page.viewportSize(); await page.setViewportSize({ width: 780, height: 500 }); await gwait(0.3); await clear('in a small window too', 30); await page.setViewportSize(size); await leave(1);
      await visit('nell'); await use(); const mode = await ev(() => document.getElementById('detMode').textContent); await page.keyboard.press('Digit3'); await gwait(0.3);
      check('the number keys work the box, not the detector', await ev(() => document.getElementById('detMode').textContent) === mode && !(await ev(() => document.body.classList.contains('det-open'))), await ev(() => document.getElementById('detMode').textContent));
      if (!(await box())) await use(); await page.keyboard.press('Escape'); await gwait(0.3);
      check('Escape says goodbye, and does not pause the game', !(await box()) && await ev(() => window.__t.state === 'playing'), [await box(), await ev(() => window.__t.state)]);
    } else {
      await visit('nell'); await use(); await clear('the box covers none of the buttons you walk with, and its own are big enough to tap', 40);
      await page.click('#talk .tk-bye'); await gwait(0.2); check('a tap on the cross says goodbye', !(await box()));
    }
    // what they say goes with how far you have come
    const chapter = async (w) => { await visit(w); await use(); const a = (await box() || {}).line; await choose(1); const b = (await box() || {}).line; await leave(); return [a, b]; };
    await ev(() => { window.__t.MS.done.push('earth'); }); let s = await chapter('whitlock'); const W = LINES.whitlock.lines;
    check('once you have been to space they talk about that', s.every((l) => [W.b1, W.b2].includes(l)) && s[0] !== s[1], s);
    await ev(() => { const M = window.__t.MS; for (const m of window.__t.MISSIONS) if (!M.done.includes(m.id)) M.done.push(m.id); }); s = await chapter('whitlock');
    check('and once you have finished it all, about you', s.every((l) => [W.c1, W.c2, W.c3].includes(l)), s);
  }
  if (part === 'DEEDS') {
    await play();
    const pts = () => ev(() => window.__t.bank.points), key = async () => (await said() || {}).key;
    const hand = (w, a = 1) => ev(([w, a]) => { const p = H.man(w), V = window.__t.THREE.Vector3, h = p.arms[a].hand.getWorldPosition(new V()), s = p.arms[a].sh.getWorldPosition(new V()); return +(h.y - s.y).toFixed(2); }, [w, a]);
    // the highest their right hand gets over their shoulder in so many seconds, and how far it travels
    // a wave gets a wave back
    const bad = []; for (const w of WHO) { await visit(w); await use(); await choose(2); const s = await said(), r = await watch(w, 1.6); if (s.who !== w || s.key !== 'wave0' || r.up < 0.1 || r.went < 0.5 || r.mine < 0.9) bad.push([w, s.key, r]); if (w === 'boone') await shot('wave'); await leave(1); }
    check('wave, and each of them waves back and says hello', !bad.length, bad);
    // a coin
    await ev(() => { window.__t.bank.points = 7.2; }); await visit('gus'); await use(); let p0 = await pts(); await choose(3); let near = await ev(() => new Promise((done) => { const t = window.__t, t0 = t.time; let n = 0; const tick = () => { n = Math.max(n, t.CAST.flying); if (t.time - t0 > 1.5) done(n); else requestAnimationFrame(tick); }; tick(); }));
    check('give a coin: it flies over, you have one point less, and they say something', p0 - await pts() === 1 && near >= 1 && await key() === 'coin0', { was: p0, now: await pts(), near, key: await key() });
    await ev(() => { window.__t.bank.points = 0.4; window.__pops.length = 0; }); await choose(3); await gwait(0.3);
    check('with nothing in your pocket there is nothing to give', await pts() === 0.4 && (await pops()).some((x) => /no points|not a single point/i.test(x)), [await pts(), await ev(() => window.__pops)]);
    await leave();
    // what each of them can do for you, while nobody thinks much of you
    const own = async (w) => { await visit(w); await use(); await choose(4); return key(); };
    check('Boone draws on you', await own('boone') === 'do0' && (await watch('boone', 2)).up > -0.2, await key()); await leave();
    // (at full stride: from half a second after you set off)
    const speed = async () => { await ev(() => H.stand(3, -2, 5.6, 10, 5.6)); return ev(() => new Promise((done) => { const t = window.__t, t0 = t.time; let a = null; t.keys.add('KeyW'); const tick = () => { if (!a && t.time - t0 > 0.5) a = { p: t.foot.pos.clone(), t: t.time }; if (a && t.time - a.t > 1) { t.keys.clear(); done(+(a.p.distanceTo(t.foot.pos) / (t.time - a.t)).toFixed(3)); } else requestAnimationFrame(tick); }; requestAnimationFrame(tick); })); };
    const v0 = await speed(), kn = await own('nell'); await gwait(4); const v1 = await speed(); await gwait(60); const v2 = await speed();
    check('Nell\'s pie puts a spring in your step for a minute', kn === 'do0' && v1 / v0 > 1.28 && v1 / v0 < 1.42 && Math.abs(v2 / v0 - 1) < 0.03, [kn, v0, v1, v2]);
    const s1 = await own('amos'); await gwait(1); await choose(4); check('Amos has more than one story', s1 === 'do0' && await key() === 'do1', [s1, await key()]); await leave();
    const kw = await own('wade'); await gwait(1.6); const rope = await ev(() => window.__t.CAST.rope()); await shot('rope');
    check('Wade spins his rope over his head', kw === 'do0' && rope && rope.up > 1.7 && rope.wide > 0.6, [kw, rope]); await leave();
    const kr = await own('rosa'); await gwait(1.3); const aim = await ev(() => { const t = window.__t, p = H.man('rosa'), V = t.THREE.Vector3, b = t.CUT.place.HOUSES.find((h) => h.name === 'HOTEL'), d = t.CUT.place.outOf(b, 1.63, -3, 0), best = p.arms.map((a) => { const s = a.sh.getWorldPosition(new V()), h = a.hand.getWorldPosition(new V()).sub(s).setY(0), to = new V(d.x - s.x, 0, d.z - s.z); return h.length() * h.normalize().dot(to.normalize()); }); return +Math.max(...best).toFixed(2); }); await shot('room');
    check('Rosa points you to the room', kr === 'do0' && aim > 0.3, [kr, aim]); await leave();
    let kg = await own('gus'); check('Gus has nothing to mend on a sound glider', kg === 'do1', kg); await leave();
    await ev(() => { const t = window.__t; t.addHullDamage(3); }); const hurt = await ev(() => window.__t.needsRepair()); await gwait(0.4); const tip = await ev(() => H.txt('objective', 'obS')); check('with a damaged glider you are told who in town can mend it', /gus/i.test(tip), tip);
    // the glider parked right beside him, turned every way: within reach of the damage you can weld it, and otherwise ask him
    await visit('gus'); const beside = []; for (let i = 0; i < 8; i++) { await ev((i) => { const t = window.__t, f = t.foot.pos, P = t.P, x = f.x + 5.6; P.pos.set(x, t.heightAt(x, f.z) + t.GEAR_H, f.z); P.h = i * Math.PI / 4; t.prevShipPos.copy(P.pos); }, i); beside.push((await see(0.2)).prompt || (await see(0)).btn); }
    check('and you can ask him with it parked right beside you', beside.some((q) => /gus/i.test(q)) && beside.every((q) => /gus|hold/i.test(q)), beside); await ev(() => H.park(16, -300, 0)); await ev(() => { window.__t.pilot.mode = 'foot'; });
    kg = await own('gus'); await gwait(4.5);
    check('and mends a broken one', hurt && kg === 'do0' && !(await ev(() => window.__t.needsRepair())), [hurt, kg]); await leave();
    p0 = await pts(); const kb = await own('whitlock'); await gwait(2); check('Whitlock will not lend you a thing', kb === 'do0' && await pts() === p0, kb); await leave();
    const ki = await own('ida'); check('there is no mail for you', ki === 'do0', ki); await leave();
    await visit('cole'); await use(); const chat = await watch('cole', 8); await leave();   // how much his hands move when he only talks
    const kc = await own('cole'), dance = await watch('cole', 8); await shot('dance');
    check('Cole dances, and means it', kc === 'do0' && dance.went > 8 && dance.went > 2 * chat.went, [kc, dance, chat]); await leave();
    // once you have done it all they are glad to
    await ev(() => { const M = window.__t.MS; for (const m of window.__t.MISSIONS) if (!M.done.includes(m.id)) M.done.push(m.id); window.__t.bank.points = 50; });
    await visit('ida'); await use(); await choose(2); const kh = await key(); await gwait(1); await choose(3); await gwait(1.2);
    check('after the ending they greet you as a hero, and will not take your money', kh === 'waveH' && await key() === 'coinH' && await pts() === 50, [kh, await key(), await pts()]);
    const looks = () => ev(() => document.getElementById('talk').className.replace(/\btouch\b/, '').trim()), plain = await looks();
    await choose(4); const km = await key(), letters = [], paper = []; for (let i = 0; i < 9; i++) { await gwait(0.4); await choose(4); letters.push((await box() || {}).line); paper.push(await looks()); }
    check('Ida has a letter from every world you made friends with', km === 'doH' && new Set(letters.slice(0, 8)).size === 8 && letters[8] === letters[0] && letters.every((l) => l && l.length > 40), letters.map((l) => (l || '').slice(0, 30))); await shot('letter');
    for (let i = 0; i < 8 && !/glow/.test(await looks()); i++) await choose(4);   // (as far as the one that glows)
    const lit = await looks(); await choose(1); const after = await looks();
    check('a letter looks like paper, one of them glows, and only while you read it', plain === '' && paper.every((c) => /letter/.test(c)) && paper.slice(0, 8).filter((c) => /glow/.test(c)).length === 1 && /glow/.test(lit) && after === '', { plain, paper, lit, after }); await leave();
    p0 = await pts(); const k1 = await own('whitlock'); await gwait(5); const p1 = await pts(); await choose(4); const k2 = await key(); await gwait(3); const p2 = await pts();
    check('Whitlock makes you a present, once', k1 === 'doH' && p1 - p0 === 1e6 && k2 === 'do2' && p2 === p1, [k1, p0, p1, k2, p2]); await leave();
    const late = {}; for (const w of ['boone', 'nell', 'amos', 'wade', 'rosa', 'gus', 'cole']) { late[w] = await own(w); await gwait(0.5); await leave(1.2); }
    check('and the rest do their best for you too', Object.values(late).every((k) => k === 'doH'), late);
  }

  if (part === 'HAIL') {
    await play(); await ev(() => { const h = document.getElementById('hail'); window.__hail = []; if (h) new MutationObserver(() => { if (!h.hidden && h.textContent.trim()) window.__hail.push(h.textContent.replace(/\s+/g, ' ').trim()); }).observe(h, { childList: true, subtree: true, attributes: true, characterData: true }); });
    const L = LINES.amos.lines, spoke = () => ev(() => { const v = window.__t.VOICE.last; return v ? `${v.who} ${v.key}` : ''; });
    // walk up to Amos on his bench from across the street
    await ev(() => H.stand(3, 3.1, 14, 3.1, 1)); await gwait(1.5); const before = await spoke(); await walk(1.7); await gwait(0.4);
    const first = await spoke(), cap = await ev(() => window.__hail.slice());
    check('Amos calls out as you come up to him', !/amos/.test(before) && first === 'amos hail0', [before, first]);
    check('and his words are there to read', cap.some((c) => c.includes('Amos') && c.includes(L.hail0)), cap);
    await ev(() => { window.__t.VOICE.hush(); window.__said = 0; const V = window.__t.VOICE, s = V.last; window.__n0 = s; }); await ev(() => H.stand(3, 3.1, 14, 3.1, 1)); await gwait(3); await walk(1.7); await gwait(0.6);
    check('but not every time you turn round', await ev(() => { const v = window.__t.VOICE.last; return v === window.__n0 || v.who !== 'amos'; }), await spoke());
    // outside the bank and the diner nobody shouts through the walls
    await ev(() => H.stand(2, 0, 4.4, 0, 0)); await gwait(2.5); check('nobody indoors shouts at you through the wall', !/nell|ida|rosa/.test(await spoke()), await spoke());
    await ev(() => H.stand(2, 0, -2.5, 0, -6)); await gwait(1.2); check('inside, Nell speaks up', await spoke() === 'nell hail0', await spoke());
    if (process.env.SOUND) {   // with real sound: how loud a line is at the ear, near and far, indoors and out, and with the sound off
      const ear = (d, sec) => ev(([d, sec]) => new Promise((done) => { const t = window.__t, V = t.VOICE; H.meet('gus', d); let s = null, top = 0; const at0 = Date.now(); setTimeout(() => { s = V.say('gus', 'a2', (v) => v.copy(H.root('gus').position).setY(H.root('gus').position.y + 1.6)); }, 200); const tick = () => { if (s && s.src) top = Math.max(top, s.gain.gain.value); if (Date.now() - at0 > sec * 1000) done({ top: +top.toFixed(3), heard: !!(s && s.src), long: s && s.c && s.c.buf ? +(s.c.buf.duration - s.sec).toFixed(2) : null }); else requestAnimationFrame(tick); }; tick(); }), [d, sec]);
      const a = await ear(1.8, 3), b = await ear(6, 3);
      check('a line is really played, and lasts as long as it says', a.heard && Math.abs(a.long) < 0.12, a);
      check('and is louder the nearer you stand', a.top > 0.8 && b.top < a.top * 0.5 && b.top > 0.15, [a, b]);
      await ev(() => window.__t.toggleMute()); await gwait(0.5); check('with the sound off you hear nothing of it', await ev(() => window.__t.Sound.master.gain.value) < 0.01);
    }
    await ev(() => { const M = window.__t.MS; for (const m of window.__t.MISSIONS) if (!M.done.includes(m.id)) M.done.push(m.id); }); await ev(() => H.stand(6, 1.2, 16, 1.2, 0)); await gwait(1); await ev(() => H.meet('boone', 9)); await gwait(1); await ev(() => H.meet('boone', 4)); await gwait(1.2);
    check('and once you are the talk of the town they shout it out', await spoke() === 'boone hailH', await spoke());
  }
  done();
};
