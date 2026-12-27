// What the tests of Sunfall Town share: putting you, or the glider, somewhere in town, reading what the game says there, and its people
const fs = require('fs'), path = require('path');
let fails = 0;   // the whole run's, also when the page has been loaded again, and these helpers with it
module.exports = async (page, { gwait }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-t-${tag}-${n}.png` });
  const check = (name, ok, got) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${got === undefined ? '' : `  ·  ${typeof got === 'string' ? got : JSON.stringify(got)}`}`); };
  await ev(() => {
    const t = window.__t, T = t.THREE;
    window.__pops = []; new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => window.__pops.push(n.textContent)))).observe(document.getElementById('popups'), { childList: true });
    const H = window.H = {
      // a place in town: s metres out from the canyon rim, z along the canyon
      at: (s, z, y = 0) => new T.Vector3(t.pathX(z) + t.TOWN.D0 + s, t.TOWN.H(z) + y, z),
      // how high the thing you would see from straight above stands over the town's ground there (0: bare ground)
      top: (s, z) => {
        const o = H.at(s, z, 60), rc = new T.Raycaster(o, new T.Vector3(0, -1, 0), 0, 90), hits = [];
        t.scene.updateMatrixWorld(true);
        t.scene.traverseVisible((m) => { if (m.isMesh && !m.isSkinnedMesh && !m.isInstancedMesh && m.geometry && m.geometry.attributes.position) hits.push(...rc.intersectObject(m, false).filter((h) => h.object.material.opacity !== 0)); });
        const y = Math.max(-99, ...hits.map((h) => h.point.y)); return y === -99 ? null : +(y - t.TOWN.H(z)).toFixed(2);
      },
      // the ten buildings, by the middle of each
      houses: () => [[44.5, -176], [44.5, -189.1], [44.5, -201.2], [44.5, -212.3], [44.5, -223.9], [75.5, -178.5], [75.5, -191.7], [75.5, -202.4], [75.5, -214.1], [75.5, -226.8]].filter(([s, z]) => { const h = H.top(s, z); return h !== null && h > 3; }).length,
      // the glider in the air: where, which way (0: down the canyon, Math.PI: back towards the town), how fast. stick: 1 is right down
      fly: (x, y, z, h, spd, o = {}) => {
        const P = t.P, p = t.pilot;
        P.pos.set(x, y, z); P.h = h; P.p = o.p || 0; P.bank = 0; P.sx = 0; P.sy = 0; P.speed = spd; t.vc.x = 0; t.vc.y = o.stick || 0; t.vel.set(0, 0, 0);
        p.mode = 'air'; p.gear = !!o.gear; p.gearT = o.gear ? 1 : 0; p.flaps = !!o.flaps; p.flapT = o.flaps ? 1 : 0; p.throttle = o.thr ?? 0.5; p.brake = false; p.brakeT = 0; p.gearJam = false;
        t.prevShipPos.copy(P.pos); t.camera.position.set(x - Math.sin(h) * 16, y + 6, z + Math.cos(h) * 16); t.lookSmooth.copy(P.pos);
      },
      // the glider standing on its wheels at a place in town
      park: (s, z, h) => { const a = H.at(s, z); H.fly(a.x, a.y + t.GEAR_H, z, h, 0, { gear: true, thr: 0 }); t.pilot.mode = 'ground'; },
      txt: (box, id) => (document.getElementById(box).hidden ? '' : document.getElementById(id).textContent),
    };
  });
  const pops = () => ev(() => window.__pops.splice(0));
  const see = async (w = 0.3) => { await gwait(w); return ev(() => ({ prompt: H.txt('prompt', 'promptText'), btn: H.txt('actBtn', 'actTxt'), ob: H.txt('objective', 'obS') })); };
  const until = async (fn, a, sec = 60) => { const t0 = await ev(() => window.__t.time); try { await page.waitForFunction(([f, a, end]) => (0, eval)(`(${f})`)(a) || window.__t.time > end, [String(fn), a, t0 + sec], { polling: 150, timeout: 280000 }); } catch (e) { console.log('NOTE  waited too long for', String(fn).slice(0, 80)); } return ev(fn, a); };
  const play = async () => { await ev(() => window.__t.playFromMenu()); await gwait(0.6); await ev(() => { window.__t.admin.god = false; }); };
  // on foot in town: every place is given in a house's own frame, x along its front, z out towards the street
  await ev(() => {
    const t = window.__t, pl = t.CUT.place;
    H.b = (i) => pl.HOUSES[i];
    H.stand = (i, x, z, tx, tz, up = 0) => {   // in front of (or inside) house i, facing another point of its frame
      if (t.pilot.mode !== 'foot') { H.park(16, -300, 0); t.getOut(); }
      H.last = i; const b = H.b(i), a = pl.outOf(b, x, z), c = pl.outOf(b, tx, tz), f = t.foot;
      f.pos.set(a.x, t.footGround(a.x, a.z) + 1.65 + up, a.z); f.yaw = Math.atan2(-(c.x - a.x), -(c.z - a.z)); f.pitch = 0; f.vy = 0; f.grounded = true; t.keys.clear();
    };
    H.in = (i) => { const b = H.b(i), q = pl.into(b, t.foot.pos.x, t.foot.pos.z, [0, 0]); return { x: +q[0].toFixed(2), z: +q[1].toFixed(2), feet: +(t.foot.pos.y - 1.65 - b.py).toFixed(2), ground: +(t.heightAt(t.foot.pos.x, t.foot.pos.z) - b.py).toFixed(2), open: +(H.wide || 0).toFixed(2), w: b.w }; };
  });
  // walk for exactly so many seconds of the game, counted frame by frame in the page; keeps the widest the door of the house you started at got
  const walk = (sec, ...k) => ev(([sec, k]) => new Promise((done) => {
    const t = window.__t, t0 = t.time; H.wide = 0; k.forEach((c) => t.keys.add(c));
    const tick = () => { if (H.last !== undefined) H.wide = Math.max(H.wide, H.b(H.last).open); if (t.time - t0 >= sec) { t.keys.clear(); done(); } else requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  }), [sec, ['KeyW', ...k]]);
  const stand = (...a) => ev((a) => H.stand(...a), a), at = (i) => ev((i) => H.in(i), i);
  // the nine townspeople: who and where they are, talking to them, and watching what they do
  const folk = async (o = {}) => {
  if (!o.favors) await ev(() => { const f = window.__t.FAVOR; if (f) { f.asks = () => false; f.due = () => false; f.gift = () => ''; } });   // (the tests from before the favors: nobody asks for one)
  const LINES = JSON.parse(fs.readFileSync(path.join(__dirname, '../voices/lines.json'), 'utf8')).people;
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
    H.box = () => { const b = document.getElementById('talk'); return !b || b.hidden || !b.getClientRects().length ? null : { name: document.getElementById('tkName').textContent, line: document.getElementById('tkLine').textContent, keys: [...b.querySelectorAll('button')].filter((x) => !x.hidden && x.getClientRects().length).map((x) => x.textContent.replace(/\s+/g, ' ').trim()),
      you: ((e) => (e && !e.hidden ? e.textContent : ''))(document.getElementById('tkYou')), say: [...b.querySelectorAll('.tk-say')].filter((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden').map((x) => x.lastElementChild.textContent) }; };   // you: what you said last; say: what you could say now
  }, WHO);
  const box = () => ev(() => H.box());
  // press E, or tap the button that stands for it
  const use = async () => { if (touch) await ev(() => { const b = document.getElementById('actBtn'); if (!b.getClientRects().length) return; for (const k of ['touchstart', 'touchend']) b.dispatchEvent(new Event(k, { bubbles: true, cancelable: true })); }); else await page.keyboard.press('KeyE'); await gwait(0.15); };
  // what you can do: 1 go on, 2 wave, 3 give a coin, 4 their own; and what you can say
  const choose = async (n) => { if (touch) await page.click(`#talk .tk-opts .tk-o:nth-of-type(${n})`); else await page.keyboard.press(n === 1 ? 'KeyE' : `Digit${n + 2}`); await gwait(0.15); };
  const reply = async (n) => { if (touch) await page.click(`#talk .tk-say:nth-of-type(${n})`); else await page.keyboard.press(`Digit${n}`); await gwait(0.15); };
  // turn your back on them and go
  const leave = async (sec = 1.8) => { await ev(() => { window.__t.foot.yaw += Math.PI; }); await walk(sec); };
  // or off the way that takes you furthest from somebody, round whatever is in the room
  const off = async (who) => { await ev((w) => { const t = window.__t, f = t.foot, r = H.root(w).position; let best = [0, -1]; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, p = f.pos.clone(), n = p.clone(); for (let k = 0; k < 26; k++) { n.set(p.x - Math.sin(a) * 0.25, p.y, p.z - Math.cos(a) * 0.25); t.LIFE.slide(p, n, p.y - 1.65); p.copy(n); } const d = Math.hypot(p.x - r.x, p.z - r.z); if (d > best[1]) best = [a, d]; } f.yaw = best[0]; }, who); await walk(1.8); };
  const said = () => ev(() => { const v = window.__t.VOICE.last; return v && { who: v.who, key: v.key, text: v.text, sec: v.sec }; });
  // a while of somebody: how high their right hand gets over the shoulder, how far it goes, and how high your own is in a wave
  const watch = (w, sec) => ev(([w, sec]) => new Promise((done) => { const t = window.__t, t0 = t.time, V = t.THREE.Vector3, p = H.man(w); let up = -9, went = 0, was = null, mine = 0; const tick = () => { const h = p.arms[1].hand.getWorldPosition(new V()), s = p.arms[1].sh.getWorldPosition(new V()); up = Math.max(up, h.y - s.y); if (was) went += was.distanceTo(h); was = h; mine = Math.max(mine, t.RIG.waving || 0); if (t.time - t0 > sec) done({ up: +up.toFixed(2), went: +went.toFixed(2), mine: +mine.toFixed(2) }); else requestAnimationFrame(tick); }; tick(); }), [w, sec]);
  // near enough to somebody's house for its room to be shown, and then up to them, on foot
  const visit = async (who, d) => { await ev((w) => { const pl = window.__t.CUT.place, b = pl.HOUSES.find((h) => h.name === w); if (b) H.stand(pl.HOUSES.indexOf(b), 0, 3.4, 0, 0); else H.meet('gus', 6); }, CAST[who][0]); await gwait(1.2); await ev(([w, d]) => H.meet(w, d), [who, d]); await gwait(0.5); await ev(([w, d]) => H.meet(w, d), [who, d]); await gwait(0.3); };
  // where they all go for a while: how far, how much their hands move, whether their feet are on the floor, and what or whom they walk through
  const follow = (sec) => ev((sec) => new Promise((done) => {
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
        if (t.time - t0 > sec) done(out); else requestAnimationFrame(tick);
      }; tick();
    }), sec);
    return { CAST, WHO, LINES, touch, box, use, choose, reply, leave, off, said, watch, visit, follow };
  };
  const done = () => console.log(fails ? `${fails} FAILED` : 'ALL GOOD');
  return { ev, tag, shot, check, pops, see, until, play, walk, stand, at, done, folk, failed: () => fails };
};
