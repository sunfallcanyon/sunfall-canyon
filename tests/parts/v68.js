// Tests of version 68: the ship's own icon on the Haptic Detector's map, and things you can see being done by hand.
//   ICON     the map: a little plane for the ship, whichever way it points, also as the goal and off the edge
//   SCOOP    moon dust, scooped up and poured into the incubator; letting go, strolling off, the quickest shovel
//   COLLECT  the finds of the other worlds, each picked up and put in its slot of the case
//   DIG      finds dug up with the folding shovel
//   TAKE     the thing in the cave, lifted off the floor into your arms
//   INSTALL  the ship's hatch opens and the thing goes in; letting go, both sides, from behind the ship
//   STOW     back aboard with new finds: they go in the hatch first
//   DUST     docked with a full incubator: a drone takes it
//   SHOP     ship upgrades: a drone brings them and they go onto the hull
//   WEAR     suit and gear upgrades: brought to you where you stand
//   CALM     with reduced motion asked for: everything still works
//   FITS     nothing covers anything on small screens (SAFE=0,84,34,0 466 678)
//   LINES    what the game tells you in passing: all of it on the screen, one line under the other, and long enough to read
module.exports = async (page, { gwait, part, SAFE, safe }) => {
  const ev = (f, a) => page.evaluate(f, a), touch = !!process.env.TOUCH || !!SAFE, pics = !!process.env.PICS, tag = process.env.TAG || page.viewportSize().width;
  let bad = 0; const check = (name, ok, got) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${got === undefined || ok ? '' : `  ·  ${typeof got === 'string' ? got : JSON.stringify(got)}`}`); };
  const shot = async (n) => { if (pics) await page.screenshot({ path: `shot-c-${tag}-${n}.png` }); };
  const until = async (f, a, sec = 20) => { const t0 = await ev(() => window.__t.time); try { await page.waitForFunction(([f, a, end]) => (0, eval)(`(${f})`)(a) || window.__t.time > end, [String(f), a, t0 + sec], { polling: 50, timeout: 200000 }); } catch (e) { /* the check after it tells */ } return ev(([f, a]) => !!(0, eval)(`(${f})`)(a), [String(f), a]); };
  const C = () => ev(() => { const c = window.__t.CARGO; return c ? { on: c.on, u: +c.u.toFixed(3), level: +c.level.toFixed(3), slots: c.slots, open: +c.open.toFixed(3), side: c.side, full: !!c.full, sink: +(c.sink || 0).toFixed(3) } : { on: null, u: 0, level: -1, slots: -1, open: -1, side: 0, full: false, sink: 0 }; });
  const hands = () => ev(() => window.__t.RIG.out().map((h) => h.sd).sort().join());
  const tools = () => ev(() => window.__t.RIG.tools());
  const eye = () => ev(() => +(window.__t.foot.pos.y - window.__t.camera.position.y).toFixed(3));
  const pops = async () => ev(() => { const l = window.__pops || []; window.__pops = []; return l; });
  // the action: E held down, or a finger on the round button
  let cdp = null; const finger = async (type, pts) => { cdp ??= await page.context().newCDPSession(page); await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id = 1]) => ({ x, y, id })) }); };
  const mid = (sel) => ev((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
  const down = async () => { if (touch) await finger('touchStart', [await mid('#actBtn')]); else await page.keyboard.down('KeyE'); }, up = async () => { if (touch) await finger('touchEnd', []); else await page.keyboard.up('KeyE'); };
  await ev(() => window.__t.playFromMenu()); await gwait(1.2);
  await ev(() => { const t = window.__t; t.admin.god = false; window.__pops = []; new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) window.__pops.push(n.textContent); }).observe(document.getElementById('popups'), { childList: true }); });

  // stand on a world, out of the parked ship
  const land = async (id, o = {}) => {
    await ev(([id, o]) => { const t = window.__t; if (t.HAB.on) t.undock(); if (t.foot.inCave) t.caveLeave(); t.heldItem.clear(); t.foot.carrying = null; t.MS.done = o.done || t.MISSIONS.map((m) => m.id).filter((x) => x !== id); t.MS.got = o.got || {}; t.MS.dust = o.dust || 0; t.bank.gear.haptic = o.haptic ?? 1; t.bank.gear.dig = o.dig || 0;
      const B = t.MISSIONS.find((m) => m.id === id).world; t.enterSpace(); t.setRegion(t.BODY[B].region || 'sol'); t.landOn(t.BODY[B]); }, [id, o]);
    await gwait(0.5);
    await ev(() => { const t = window.__t, S = t.SITE, z = S.z - 20, x = t.pathX(z) + S.side * S.off; t.hullDmg.length = 0; t.P.pos.set(x, S.padY + t.GEAR_H, z); t.P.h = t.pathHeading(z); t.P.p = t.P.bank = t.P.speed = 0; t.vel.set(0, 0, 0); t.pilot.mode = 'ground'; t.pilot.throttle = 0; t.pilot.gear = true; t.pilot.gearT = 1; t.prevShipPos.copy(t.P.pos); t.getOut(); t.foot.navMode = 1; });
    await gwait(0.4);
  };
  // in front of the nearest find still there: r metres from its middle, looking at it
  const at = (r, n = 0) => ev(([r, n]) => { const t = window.__t, l = (t.site.nodes.length ? t.site.nodes : t.site.buried).filter((i) => !i.done), it = l[n], f = t.foot; const a = Math.atan2(t.P.pos.x - it.p.x, t.P.pos.z - it.p.z), x = it.p.x + Math.sin(a) * r, z = it.p.z + Math.cos(a) * r; f.pos.set(x, t.footGround(x, z) + 1.65, z); f.yaw = Math.atan2(x - it.p.x, z - it.p.z); f.pitch = -0.45; f.vy = 0; f.grounded = true; window.__it = it; return it.i; }, [r, n]);
  // beside the ship, in its own frame: x to its right, z back from its middle; looking at it
  const by = (x, z) => ev(([x, z]) => { const t = window.__t, f = t.foot, c = Math.cos(t.P.h), s = Math.sin(t.P.h), X = t.P.pos.x + x * c - z * s, Z = t.P.pos.z + x * s + z * c; f.pos.set(X, t.footGround(X, Z) + 1.65, Z); f.yaw = Math.atan2(X - t.P.pos.x, Z - t.P.pos.z); f.pitch = -0.1; f.vy = 0; f.grounded = true; }, [x, z]);
  const hangar = async (o = {}) => { await ev((o) => { const t = window.__t; t.bank.points = 5e6; t.MS.done = o.done || ['earth', 'mars', 'venus']; t.MS.dust = o.dust || 0; t.enterSpace(); t.setRegion('sol'); t.DOCK = t.STATION; t.dock(); }, o); await gwait(0.4); };
  const phase = () => ev(() => window.__t.HAB.phase);
  // how much of the bay's floor is there, looked at from above (as you do), from 0 to 1. (A ray goes through the back of a skin, as your eyes do)
  const floored = () => ev(() => { const t = window.__t, T = t.THREE, sd = t.CARGO.side, b = t.ship.body; if (!sd) return -1; b.updateWorldMatrix(true, true); const ray = new T.Raycaster(), dn = new T.Vector3(0, -1, 0).transformDirection(b.matrixWorld); let n = 0, hit = 0; for (const x of [0.16, 0.24, 0.32, 0.4]) for (const z of [-0.28, -0.2, -0.1, 0, 0.1, 0.2, 0.28]) { n++; ray.set(b.localToWorld(new T.Vector3(x * sd, 0.05, -1.39 + z)), dn); ray.far = 0.4; if (ray.intersectObject(t.ship.root, true).some((h) => h.object.visible)) hit++; } return +(hit / n).toFixed(2); });

  if (part === 'ICON') {
    // what is drawn on the map: how many dots of the ship's coral there are, how far they spread, and the same for amber and white
    const look = () => ev(() => { const im = window.__t.finalPass.uniforms.uNavC.value.image, g = im.getContext('2d'), W = im.width, H = im.height, d = g.getImageData(0, 46, W, H - 80).data, o = {};
      const is = { coral: (r, g, b) => Math.abs(r - 255) < 14 && Math.abs(g - 125) < 14 && Math.abs(b - 102) < 14, dim: (r, g, b) => r > 190 && r - g > 70 && g > 92 && g < 152 && b > 74 && b < 136, amber: (r, g, b) => r > 215 && g > 165 && g < 215 && b < 125, white: (r, g, b) => r > 235 && g > 235 && b > 235 }, rose = (x, y) => x > W - 48 && y < 48;   // (the compass has colours of its own)
      for (const k in is) { let n = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, sx = 0, sy = 0; for (let i = 0; i < d.length; i += 4) if (is[k](d[i], d[i + 1], d[i + 2])) { const x = (i / 4) % W, y = (i / 4 / W) | 0; if (rose(x, y)) continue; n++; sx += x; sy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } o[k] = { n, w: x1 - x0 + 1, h: y1 - y0 + 1, x: n ? sx / n : -1, y: n ? sy / n + 46 : -1 }; }
      return o; });
    const face = (a) => ev((a) => { const t = window.__t; t.P.h = a; }, a), stand = (x, z) => ev(([x, z]) => { const t = window.__t, f = t.foot, X = t.P.pos.x + x, Z = t.P.pos.z + z; f.pos.set(X, t.footGround(X, Z) + 1.65, Z); f.yaw = 0; f.pitch = -0.1; f.vy = 0; f.grounded = true; }, [x, z]);
    await land('moon'); await stand(0, 13); await gwait(4); let m = await look(); await shot('icon');
    check('the ship is drawn on the map in a colour of its own', m.coral.n > 90, m);
    check('as big as a thumbnail plane: as wide as it is long, more or less', m.coral.w >= 20 && m.coral.h >= 20 && m.coral.w <= 44 && m.coral.h <= 44, m.coral);
    check('you are still the white pointer', m.white.n > 25 && Math.hypot(m.white.x - m.coral.x, m.white.y - m.coral.y) > 20, m.white);
    // the wings reach out sideways, so it is wider across than along; turned a quarter it is the other way round. Its nose is the thin end
    const spread = () => ev(() => { const im = window.__t.finalPass.uniforms.uNavC.value.image, g = im.getContext('2d'), W = im.width, d = g.getImageData(0, 46, W, im.height - 80).data; let n = 0, sx = 0, sy = 0, xx = 0, yy = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 255) < 14 && Math.abs(d[i + 1] - 125) < 14 && Math.abs(d[i + 2] - 102) < 14) { const x = (i / 4) % W, y = (i / 4 / W) | 0; n++; sx += x; sy += y; xx += x * x; yy += y * y; } return n ? [Math.sqrt(xx / n - (sx / n) ** 2), Math.sqrt(yy / n - (sy / n) ** 2)] : [0, 0]; });
    await face(0); await gwait(0.5); const s0 = await spread(); await face(Math.PI / 2); await gwait(0.5); const s1 = await spread();
    check('it turns with the ship', s0[0] > 0 && Math.abs(s0[0] - s1[1]) < 1.2 && Math.abs(s0[1] - s1[0]) < 1.2 && Math.abs(s0[0] - s0[1]) > 0.4, { s0, s1 }); await face(0);
    // the ship is where you have to go: a ring round the plane, no diamond on top of it
    await ev(() => { window.__t.MS.dust = 3.6; }); await gwait(1); let am = 0, n = 0; for (let i = 0; i < 6; i++) { await gwait(0.2); const q = await look(); am = Math.max(am, q.amber.n); n = Math.max(n, q.coral.n); if (i === 2) { m = q; await shot('icon-goal'); } }
    check('as the goal it is marked by a ring, and still a plane', am > 20 && n > 90 && Math.hypot(m.amber.x - m.coral.x, m.amber.y - m.coral.y) < 9, { am, n, m });
    await stand(0, 620); await gwait(4); m = await look(); await shot('icon-goal-far'); check('far off as the goal: on the map or by the arrow at its edge, still a plane', m.coral.n > 30, m);
    // off the map: the heap is near, the ship far away
    await ev(() => { window.__t.MS.dust = 0; }); await ev(() => { const t = window.__t, l = t.site.nodes.slice().sort((a, b) => Math.hypot(b.p.x - t.P.pos.x, b.p.z - t.P.pos.z) - Math.hypot(a.p.x - t.P.pos.x, a.p.z - t.P.pos.z)), p = l[0].p, f = t.foot; f.pos.set(p.x + 6, t.footGround(p.x + 6, p.z) + 1.65, p.z); f.yaw = Math.PI / 2; f.grounded = true; f.vy = 0; }); await gwait(7); m = await look(); await shot('icon-off');
    const way = await ev(() => { const t = window.__t, f = t.foot, dx = t.P.pos.x - f.pos.x, dz = t.P.pos.z - f.pos.z, c = Math.cos(f.yaw), s = Math.sin(f.yaw); return [dx * c - dz * s, dx * s + dz * c]; });   // right, back
    check('off the map: a small plane at the edge, on the side the ship is on', m.dim.n > 20 && (Math.abs(way[0]) < Math.abs(way[1]) * 0.5 || Math.sign(m.dim.x - 210) === Math.sign(way[0])), { m, way });
    // the same colours on bright and on burning ground
    for (const id of ['mercury', 'venus', 'mars']) { await land(id); await stand(0, 13); await gwait(3.5); m = await look(); await shot(`icon-${id}`); check(`${id}: the plane stands out`, m.coral.n > 90 && m.coral.w <= 44, m.coral); }
  }

  if (part === 'SCOOP') {
    await land('moon'); await at(2.6); await gwait(0.6); const was = await ev(() => ({ amt: window.__it.amt, tip: window.__it.obj.children.length }));
    check('before you hold: your tools are out, nothing else is', (await tools()) > 0 && (await hands()) === '' && !(await C()).on, [await tools(), await hands(), await C()]); await shot('scoop-0');
    await down(); let low = 0, both = false, put = false, dirty = 0, sunk = 0; const d0 = await ev(() => window.__t.MS.dust); let seen = false;
    for (let i = 0; i < 44; i++) { await gwait(0.05); const c = await C(), dust = await ev(() => window.__t.MS.dust); if (dust > d0) break; dirty = Math.max(dirty, c.u); low = Math.max(low, await eye()); both ||= (await hands()) === '-1,1'; put ||= (await tools()) === 0; if (c.on === 'scoop' && c.u < 0.95) { seen = true; sunk = Math.max(sunk, c.sink); } if (pics && i % 5 === 4) await shot(`scoop-${i}`); }
    check('holding: you scoop it up', seen, await C()); check('with both hands, the tools put away', both && put, [both, put]); check('and you crouch down to it', low > 0.3 && low < 0.85, low); check('nothing counts until you have held it nearly to the end', dirty > 0.7, dirty);
    check('the heap is going down', sunk > 0.2, sunk);
    await until(() => window.__t.MS.dust > 0, 0, 3); const got = await ev(() => window.__t.MS.dust), lv = (await C()).level; await up();
    check('then it counts at once', Math.abs(got - was.amt) < 1e-6, [got, was.amt]); check('while the incubator is still empty: the dust has yet to go in', lv < 0.02, lv); await shot('scoop-pour0');
    check('the pour fills it to what you have', await until(() => window.__t.CARGO && Math.abs(window.__t.CARGO.level - window.__t.MS.dust / 3.5) < 0.004, 0, 2), await C()); await shot('scoop-pour1');
    check('then your tools come back by themselves', await until(() => window.__t.CARGO && !window.__t.CARGO.on && window.__t.RIG.tools() > 0, 0, 3), await C()); check('and you stand up', (await eye()) < 0.02, await eye()); await gwait(0.3); await shot('scoop-after');
    const left = await ev(() => { const o = window.__it.obj; if (!o || !o.parent) return null; let stake = false; o.traverse((m) => { if (m.isMesh && m.visible && m.geometry.type === 'PlaneGeometry') stake = true; }); return { stake }; });
    check('a flattened patch is left where the heap was, without its flag', !!left && !left.stake, left);
    // letting go half way
    await at(1.6); await gwait(0.4); const d1 = await ev(() => window.__t.MS.dust); await down(); await gwait(0.7); const half = await C(); await up(); check('letting go half way', half.on === 'scoop' && half.u > 0.2 && half.u < 0.95, half);
    check('puts it all back', await until(() => window.__t.CARGO && !window.__t.CARGO.on, 0, 1.5), await C()); check('and the heap with it', (await C()).sink === 0 && (await ev(() => window.__t.MS.dust)) === d1, await C());
    await gwait(0.6); check('with your tools back in your hands', (await tools()) > 0 && (await hands()) === '', [await tools(), await hands()]);
    // the quickest shovel there is
    await ev(() => { window.__t.bank.gear.dig = 4; }); await at(0.5); await gwait(0.4); await down(); check('with the best shovel it is quick', await until((d) => window.__t.MS.dust > d, d1, 1), await ev(() => window.__t.MS.dust)); await up();
    check('and still goes in the incubator', await until(() => window.__t.CARGO && Math.abs(window.__t.CARGO.level - window.__t.MS.dust / 3.5) < 0.004, 0, 3), await C()); await until(() => window.__t.CARGO && !window.__t.CARGO.on, 0, 3);
    // walking off while it pours; and straight back into the ship
    await at(1.9); await gwait(0.3); const d2 = await ev(() => window.__t.MS.dust); await down(); await until((d) => window.__t.MS.dust > d, d2, 3); await up(); const p0 = await ev(() => window.__t.foot.pos.toArray()); await ev(() => window.__t.keys.add('KeyS')); await gwait(0.7); await ev(() => window.__t.keys.delete('KeyS'));
    const moved = await ev((p) => Math.hypot(window.__t.foot.pos.x - p[0], window.__t.foot.pos.z - p[2]), p0); check('you can walk off while it pours', moved > 0.8, moved);
    await at(1.9); await gwait(0.2); const d3 = await ev(() => window.__t.MS.dust); await down(); await until((d) => window.__t.MS.dust > d, d3, 3); await up(); await ev(() => window.__t.board()); await gwait(0.3);
    const b = await C(); check('and getting in the ship at once leaves nothing behind', !b.on && !b.full && (await hands()) === '' && (await ev(() => window.__t.MS.dust)) > d3, b);
    await ev(() => window.__t.getOut()); await gwait(0.5); check('out again: tools in hand', (await tools()) > 0, await tools());
    // filling it up
    await ev(() => { window.__t.MS.dust = 3.3; }); await pops(); await at(1.9); await gwait(0.3); await down(); await until(() => window.__t.MS.dust > 3.5, 0, 3); await up(); check('full to the brim, no further', await until(() => window.__t.CARGO && window.__t.CARGO.level > 0.995 && window.__t.CARGO.level <= 1, 0, 3), await C()); await shot('scoop-full'); await gwait(1.2); check('and you are told to take it to a station', (await pops()).some((p) => /full.*station/i.test(p)));
  }

  if (part === 'COLLECT') {
    for (const id of ['mercury', 'ceres', 'jupiter', 'saturn', 'siriusb', 'andromeda']) {
      await land(id); const need = await ev((id) => window.__t.MISSIONS.find((m) => m.id === id).need, id); let ok = true, most = 0, piece = false, c;
      for (let n = 0; n < 2; n++) {
        await at(n ? 1.1 : 2.5); await gwait(0.5); await down(); for (let i = 0; i < 10; i++) { await gwait(0.1); c = await C(); if (c.on === 'case') most = Math.max(most, c.u); piece ||= await ev(() => !!(window.__t.CARGO && window.__t.CARGO.piece)); if (!n && (i === 4 || i === 8)) await shot(`case-${id}-${i}`); }
        await until(() => window.__it.done, 0, 3); await up(); if (!n) { await gwait(0.35); await shot(`case-${id}-in`); } ok &&= await until((n) => window.__t.CARGO && window.__t.CARGO.slots === n, n + 1, 3); if (!n) await shot(`case-${id}-slot`); ok &&= await until(() => window.__t.CARGO && !window.__t.CARGO.on, 0, 3);
      }
      check(`${id}: picked up by hand and put in the case, one slot each (of ${need})`, ok && most > 0.5 && piece, { ok, most, piece, c: await C() });
      const left = await ev(() => { let n = 0; const o = window.__it.obj; if (o && o.parent) o.traverse((m) => { if ((m.isMesh || m.isLine) && m.visible && m.userData.find) n++; if (m.visible && m.isMesh && m.geometry.type === 'PlaneGeometry') n += 100; }); return n; }); check(`${id}: nothing of it is left lying there`, left === 0, left);
    }
  }

  if (part === 'DIG') {
    for (const id of ['mars', 'venus', 'uranus', 'pluto', 'trappist', 'triangulum']) {
      await land(id); let ok = true, most = 0, both = false, piece = false;
      for (let n = 0; n < (id === 'mars' ? 2 : 1); n++) {
        await at(1.7); await gwait(0.5); await down(); for (let i = 0; i < 20; i++) { await gwait(0.1); const c = await C(); if (c.on === 'dig') most = Math.max(most, c.u); both ||= (await hands()) === '-1,1'; piece ||= await ev(() => !!(window.__t.CARGO && window.__t.CARGO.piece)); if (!n && [5, 10, 17].includes(i)) await shot(`dig-${id}-${i}`); }
        await until(() => window.__it.done, 0, 3); await up(); await gwait(0.3); if (!n) await shot(`dig-${id}-out`); piece ||= await ev(() => !!(window.__t.CARGO && window.__t.CARGO.piece)); ok &&= await until((n) => window.__t.CARGO && window.__t.CARGO.slots === n, n + 1, 3); ok &&= await until(() => window.__t.CARGO && !window.__t.CARGO.on && window.__t.RIG.tools() > 0, 0, 3);
      }
      check(`${id}: dug up with both hands, and into the case`, ok && most > 0.5 && both && piece, { ok, most, both, piece, c: await C() });
    }
  }

  const caveItem = async (id) => { await land(id); await ev(() => { const t = window.__t, c = t.site.cave; if (!t.foot.inCave) t.caveEnter(); }); await gwait(0.3); await ev(() => { const t = window.__t, p = t.site.cave.itemPos, f = t.foot; const a = Math.atan2(f.pos.x - p.x, f.pos.z - p.z); f.pos.set(p.x + Math.sin(a) * 1.7, f.pos.y, p.z + Math.cos(a) * 1.7); f.yaw = a; f.pitch = -0.5; }); await gwait(0.5); };
  if (part === 'TAKE') {
    for (const id of ['earth', 'neptune', 'proxb', 'betelgeuse', 'lmc']) {
      await caveItem(id); const p0 = await ev(() => { const t = window.__t, v = new t.THREE.Vector3(); t.site.cave.item.getWorldPosition(v); return { v: v.toArray(), s: t.site.cave.item.getWorldScale(new t.THREE.Vector3()).x, prompt: t.prompt }; });
      await shot(`take-${id}-0`); await ev(() => window.__t.interact()); await gwait(0.06); const now = await ev(() => { const t = window.__t, o = t.heldItem.children[0], v = new t.THREE.Vector3(); o && o.getWorldPosition(v); return { c: t.foot.carrying, v: v.toArray(), s: o ? o.getWorldScale(new t.THREE.Vector3()).x : 0 }; });
      check(`${id}: picked up, it is yours at once`, now.c === id, { now, p0 }); check(`${id}: and it starts from where it lay, as big as it was`, Math.hypot(now.v[0] - p0.v[0], now.v[1] - p0.v[1], now.v[2] - p0.v[2]) < 0.35 && Math.abs(now.s - p0.s) < 0.12, { now, p0 });
      await gwait(0.45); await shot(`take-${id}-1`); const ok = await until(() => window.__t.CARGO && !window.__t.CARGO.on, 0, 2.5), end = await ev(() => { const t = window.__t, o = t.heldItem.children[0], v = new t.THREE.Vector3(); o.getWorldPosition(v); return { d: v.distanceTo(t.camera.position), s: o.getWorldScale(new t.THREE.Vector3()).x }; });
      check(`${id}: up into your arms`, ok && end.d < 1 && Math.abs(end.s - 0.55) < 0.01, end); await shot(`take-${id}-2`);
    }
  }

  if (part === 'INSTALL') {
    const carry = (id) => ev((id) => { const t = window.__t, m = t.MISSIONS.find((q) => q.id === id); if (!t.site.cave) { t.caveEnter(); } const o = t.site.cave.item; t.site.cave.taken = true; o.parent && o.parent.remove(o); t.heldItem.clear(); t.heldItem.add(o); t.RIG.vm(o); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(0.55); if (o.userData.dim) o.userData.dim = 0.4; t.foot.carrying = m.id; if (t.foot.inCave) t.caveLeave(); }, id);
    const spots = { earth: [3.4, -1.2], neptune: [-3.2, -2.4], proxb: [2.2, 4.4], betelgeuse: [-1.5, 5.2], lmc: [0.4, -5.4] };
    for (const id of Object.keys(spots).filter((k) => !process.env.ONLY || process.env.ONLY.split(',').includes(k))) {
      await land(id); await carry(id); await by(...spots[id]); await gwait(0.5); check(`${id}: the prompt is there`, /^(Hold E|Hold the button)? ?·? ?.*(install|stow)/i.test(await ev(() => window.__t.prompt || '')), await ev(() => window.__t.prompt));
      if (id === 'earth') {   // letting go half way
        await down(); await gwait(1.3); const c = await C(); await up(); check('the hatch swings open on your side of the ship', c.on === 'install' && c.open > 0.9 && c.side === 1, c); { const q = await floored(); check('the bay has a floor: no ground showing through it', q === 1, q); } await shot('install-half'); check('let go: it shuts, and the thing is still in your arms', await until(() => window.__t.CARGO && !window.__t.CARGO.on && window.__t.CARGO.open === 0 && window.__t.foot.carrying === 'earth', 0, 2.5), await C()); await gwait(0.3);
        check('and the hull is whole again', await ev(() => window.__t.LIVERY.uHatch && window.__t.LIVERY.uHatch.value === 0), await ev(() => window.__t.LIVERY)); await by(...spots[id]); await gwait(0.4);
      }
      await down(); const t0 = await ev(() => window.__t.time); let most = 0, held = true, inn = 9; const N = 29; for (let i = 0; i < N; i++) { await gwait(0.1); const c = await C(); most = Math.max(most, c.open); if (await ev((id) => window.__t.MS.done.includes(id), id)) { held = await ev((t0) => window.__t.time - t0, t0); break; } if (c.on === 'install') inn = Math.min(inn, await ev(() => { const t = window.__t, o = t.heldItem.children[0]; if (!o) return 9; const b = new t.THREE.Box3().setFromObject(o), v = b.getCenter(new t.THREE.Vector3()); t.ship.body.worldToLocal(v); return Math.abs(v.x); })); if ((process.env.EVERY || "4,8,11,14,17,20,23,26").split(",").includes(String(i))) await shot(`install-${id}-${i}`); }
      check(`${id}: the hatch opens and it goes in`, most > 0.95 && inn < 0.5, { most, inn }); const done = await until((id) => window.__t.MS.done.includes(id), id, 2); if (held === true) held = await ev((t0) => window.__t.time - t0, t0); await up(); check(`${id}: it takes as long as it always did: 3 seconds of holding`, held > 2.95 && held < 3.5, held);
      check(`${id}: held to the end, it is done`, done && !(await ev(() => window.__t.foot.carrying))); await gwait(0.15); await shot(`install-${id}-done`);
      check(`${id}: the hatch is shut, the hull whole, your hands free`, await until(() => window.__t.CARGO && !window.__t.CARGO.on && window.__t.CARGO.open === 0 && window.__t.LIVERY.uHatch && window.__t.LIVERY.uHatch.value === 0 && window.__t.heldItem.children.length === 0, 0, 2), await C());
      if (id === 'lmc') check('and after the last one the ending still comes', await until(() => window.__t.CUT.on || window.__t.state === 'cutscene', 0, 14), await ev(() => window.__t.state));
    }
  }

  if (part === 'STOW') {
    const go = async () => { await ev(() => window.__t.EGR.in()); await gwait(0.05); };
    await land('moon'); await by(3.4, 0.5); await gwait(0.3); await go(); const t0 = await ev(() => window.__t.EGR.t); check('nothing new with you: straight in', t0 >= 0, t0); await ev(() => window.__t.EGR.skip()); await gwait(0.2); await ev(() => window.__t.getOut());
    await at(1.9); await gwait(0.3); await down(); await until(() => window.__t.MS.dust > 0, 0, 3); await up(); await until(() => window.__t.CARGO && !window.__t.CARGO.on, 0, 3); await by(3.4, 0.5); await gwait(0.3); await go();
    let most = 0; const t1 = await ev(() => window.__t.EGR.t); for (let i = 0; i < 16; i++) { await gwait(0.1); most = Math.max(most, (await C()).open); if (i % 3 === 1) await shot(`stow-${i}`); } check('with dust aboard the incubator: it goes in the hatch first', t1 < -0.5 && most > 0.9, { t1, most });
    check('and then you climb in as ever', await until(() => window.__t.state === 'playing' && window.__t.pilot.mode === 'ground', 0, 8)); const c = await C(); check('the hatch shut behind it', c.open === 0 && (await ev(() => window.__t.LIVERY.uHatch && window.__t.LIVERY.uHatch.value)) === 0, c);
    await ev(() => window.__t.getOut()); await gwait(0.4); await go(); const t2 = await ev(() => window.__t.EGR.t); check('once is enough: the next time straight in', t2 >= 0, t2); await ev(() => window.__t.EGR.skip()); await gwait(0.2);
    await ev(() => window.__t.getOut()); await at(1.9); await gwait(0.3); const d = await ev(() => window.__t.MS.dust); await down(); await until((d) => window.__t.MS.dust > d, d, 3); await up(); await gwait(0.2); await go(); await gwait(0.3); await ev(() => window.__t.EGR.skip()); await gwait(0.2);
    const s = await C(); check('skipped: in your seat, hatch shut', (await ev(() => window.__t.pilot.mode)) === 'ground' && s.open === 0 && !s.on && (await ev(() => window.__t.LIVERY.uHatch && window.__t.LIVERY.uHatch.value)) === 0, s);
  }

  if (part === 'DUST') {
    const over = () => ev(() => { const b = document.getElementById('banner'), p = [...document.getElementById('popups').children]; if (!b || b.hidden || !p.length) return false; const r = b.getBoundingClientRect(); return p.some((e) => { const q = e.getBoundingClientRect(); return q.top < r.bottom && q.bottom > r.top && +getComputedStyle(e).opacity > 0.1; }); });
    await hangar({ dust: 3.6 }); check('the dust is handed over the moment you dock, as before', await ev(() => window.__t.MS.done.includes('moon') && window.__t.MS.dust === 0)); await pops();
    check('in the hangar a drone comes for the incubator', await until(() => window.__t.HAB.phase === 'deliver', 0, 9), await phase()); let most = 0, lap = false, card = false; const look = async () => { lap ||= await over(); card ||= await ev(() => !document.getElementById('banner').hidden); }; for (let i = 0; i < 9; i++) { await gwait(0.4); most = Math.max(most, (await C()).open); await look(); await shot(`dust-${i}`); if ((await phase()) !== 'deliver') break; } check('out of the ship\'s hatch', most > 0.9, most);
    const l = await pops(); check('and then you are told', l.some((p) => /3\.5 t of moon dust delivered/.test(p)), l); await until(() => window.__t.HAB.phase !== 'deliver', 0, 4); check('then you climb out', (await phase()) === 'egress', await phase()); for (let i = 0; i < 6; i++) { await gwait(0.2); await look(); if (i % 2) await shot(`dust-card-${i}`); } check('the mission card comes after that line, not on top of it', card && !lap, { card, lap }); await ev(() => window.__t.HAB.skip()); check('hatch shut', (await C()).open === 0, await C()); await ev(() => window.__t.undock()); await gwait(0.3);
    await ev(() => { window.__t.MS.done = ['earth']; }); await hangar({ dust: 3.6, done: ['earth'] }); await pops(); await ev(() => window.__t.HAB.skip()); await gwait(0.3); check('skipped on the way in: you are on your feet, and told all the same', (await phase()) === 'walk' && (await pops()).some((p) => /moon dust delivered/.test(p)) && (await ev(() => window.__t.MS.done.includes('moon'))), await phase());
    await ev(() => window.__t.undock()); await gwait(0.3); await hangar(); let was = false; for (let i = 0; i < 20; i++) { await gwait(0.35); was ||= (await phase()) === 'deliver'; } check('with nothing to hand over no drone comes', !was);
  }

  if (part === 'SHOP') {
    const buy = (key) => ev((key) => { const b = document.querySelectorAll('#shop .up')[Object.keys(window.__t.UPGRADES).indexOf(key)].querySelector('.buy'), ok = !b.disabled; b.click(); return ok; }, key);
    const open = async () => { await ev(() => { const t = window.__t, h = t.HAB; h.H.pos.set(h.CONS.ship.x, 1.65, h.CONS.ship.z - 1.4); t.foot.yaw = Math.PI; h.openConsole('ship'); }); await gwait(0.4); };
    const have = () => ev(() => { const S = window.__t.UPVIS.S; return Object.fromEntries(Object.keys(S).map((k) => [k, S[k].tier])); });
    await ev(() => { const t = window.__t; for (const k in t.UPGRADES) t.bank.up[k] = 0; }); await hangar({ done: ['earth', 'moon', 'mars', 'venus'] }); await ev(() => window.__t.HAB.skip()); await gwait(0.3); await open(); await pops();
    const keys = await ev(() => Object.keys(window.__t.UPGRADES).filter((k, i) => !document.querySelectorAll('#shop .up')[i].querySelector('.buy').disabled)); check('there are upgrades to buy', keys.length > 2, keys);
    const k1 = keys.find((k) => k === 'armor') || keys[0], lv0 = await ev((k) => window.__t.lvOf(k), k1); check('bought', await buy(k1)); await gwait(0.2); check('it is yours at once', (await ev((k) => window.__t.lvOf(k), k1)) > lv0); let l = await pops(); check('and on its way', l.some((p) => /on its way/i.test(p)), l); check('the console stays open to buy more', (await phase()) === 'console');
    if (touch) await ev(() => document.getElementById('shipBack').click()); else await page.keyboard.press('Escape'); await gwait(0.15); check('walk away from the console and it is brought in', (await phase()) === 'deliver', await phase()); for (let i = 0; i < 9; i++) { await gwait(0.5); if ((await phase()) !== 'deliver') break; await shot(`shop-${i}`); }
    await until(() => window.__t.HAB.phase !== 'deliver', 0, 5); check('then you are back on your feet', (await phase()) === 'walk', await phase()); l = await pops(); check('told that it is fitted', l.some((p) => /installed/i.test(p)), l); check('and it is on the hull', ((await have())[k1] || 0) > 0, await have()); await gwait(0.2); await shot('shop-after');
    await open(); const k2 = keys.find((k) => k !== k1 && ['scanner', 'engine', 'tank', 'shield', 'thrusters'].includes(k)) || keys.find((k) => k !== k1); await buy(k2); if (touch) await ev(() => document.getElementById('shipBack').click()); else await page.keyboard.press('KeyE'); await gwait(0.4); await pops(); if (touch) await ev(() => document.getElementById('habSkip').click()); else await page.keyboard.press('Space'); await gwait(0.25); l = await pops(); check('a key skips it: fitted and told', (await phase()) === 'walk' && l.some((p) => /installed/i.test(p)), { p: await phase(), l });
    await open(); await buy(k2); await gwait(0.1); await pops(); await ev(() => window.__t.HAB.launch()); await gwait(0.3); check('Undock at the console: first the delivery', (await phase()) === 'deliver', await phase()); await until(() => window.__t.HAB.phase !== 'deliver', 0, 8); check('then you board', (await phase()) === 'board', await phase()); await ev(() => window.__t.HAB.skip()); await gwait(0.3); check('and off you go', await ev(() => window.__t.state === 'playing' && !window.__t.HAB.on));
    await hangar(); await ev(() => window.__t.HAB.skip()); await gwait(0.2); await open(); await buy(k2); await pops(); await ev(() => window.__t.undock()); await gwait(0.6); l = await pops(); check('undocked before it came: it is fitted anyway', l.some((p) => /installed/i.test(p)) && (await ev(() => window.__t.state)) === 'playing', l);
    await hangar(); await ev(() => window.__t.HAB.skip()); await gwait(0.2); await ev(() => { const t = window.__t; for (const k in t.UPGRADES) t.bank.up[k] = 0; t.UPVIS.flash(); t.UPVIS.update(0.001); }); await open(); const got = []; for (const k of keys) if (await buy(k)) got.push(k); await ev(() => window.__t.HAB.closeConsole()); await gwait(0.5); await pops(); await ev(() => window.__t.HAB.skip()); await gwait(0.3); l = await pops(); const on = await have();
    check('a whole basket, skipped: told in one line, and all of it on her', got.length > 3 && l.filter((p) => /installed/i.test(p)).length === 1 && l.some((p) => p.includes(`${got.length} upgrades`)) && got.every((k) => on[k] > 0), { got, l, on });
    await hangar(); await ev(() => window.__t.HAB.skip()); await gwait(0.2); await open(); await ev(() => window.__t.HAB.closeConsole()); await gwait(0.3); check('nothing bought: nothing comes', (await phase()) === 'walk', await phase());
  }

  if (part === 'WEAR') {
    await hangar(); await ev(() => window.__t.HAB.skip()); await gwait(0.3); await pops();
    for (const [con, buy, word] of [['suit', () => window.__t.buySuit('legs'), /Servo legs.*fitted/i], ['gear', () => window.__t.buyGear('dig'), /fitted/i]]) {
      await ev((c) => { const t = window.__t, h = t.HAB; h.H.pos.set(h.CONS[c].x, 1.65, h.CONS[c].z - 1.4); t.foot.yaw = Math.PI; t.foot.pitch = -0.1; h.openConsole(c); }, con); await gwait(0.3); await ev(buy); await gwait(0.1); check(`${con}: on its way`, (await pops()).some((p) => /on its way/i.test(p)));
      await ev(() => window.__t.HAB.closeConsole()); await gwait(0.2); check(`${con}: it is brought to you, and you keep the use of your legs`, (await phase()) === 'walk' && (await ev(() => window.__t.HAB.fitting)), [await phase(), await ev(() => window.__t.HAB.fitting)]); for (let i = 0; i < 8; i++) { await gwait(0.4); await shot(`wear-${con}-${i}`); }
      check(`${con}: fitted, and told`, (await until(() => window.__t.HAB.fitting === false, 0, 5)) && (await pops()).some((p) => word.test(p)));
    }
    await ev(() => { const t = window.__t, h = t.HAB; h.openConsole('suit'); t.buySuit('jump'); h.closeConsole(); }); await pops(); await gwait(0.3); await ev(() => window.__t.HAB.launch()); await gwait(0.3); check('straight to the ship: told at once', (await pops()).some((p) => /fitted/i.test(p)) && (await phase()) === 'board', await phase()); await ev(() => window.__t.undock()); await gwait(0.3); check('nothing left over in space', (await ev(() => window.__t.HAB.fitting)) === false);
  }

  if (part === 'CALM') {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await land('moon'); await at(1.9); await gwait(0.4); const y0 = await ev(() => window.__t.foot.yaw); await down(); let low = 0; for (let i = 0; i < 9; i++) { await gwait(0.1); low = Math.max(low, await eye()); } const y1 = await ev(() => window.__t.foot.yaw); await until(() => window.__t.MS.dust > 0, 0, 3); await up();
    check('reduced motion: the view keeps still while your hands work', low < 0.02 && Math.abs(y1 - y0) < 0.01, { low, y0, y1 }); check('and the dust still goes in', await until(() => window.__t.CARGO && Math.abs(window.__t.CARGO.level - window.__t.MS.dust / 3.5) < 0.004 && !window.__t.CARGO.on, 0, 4), await C());
    await hangar(); await ev(() => window.__t.HAB.skip()); await gwait(0.2); await ev(() => { const t = window.__t, h = t.HAB; h.openConsole('ship'); }); await gwait(0.2); await pops(); await ev(() => { const b = [...document.querySelectorAll('#shop .buy')].find((x) => !x.disabled); b.click(); window.__t.HAB.closeConsole(); }); await gwait(0.3); check('an upgrade is fitted without a film', (await phase()) === 'walk' && (await pops()).some((p) => /installed/i.test(p)), await phase());
  }

  if (part === 'LINES') {
    await land('moon'); await gwait(1.6); const long = 'It is a good bed, but you are not ready to rest. Not yet: there are worlds out there you have not been to', S = SAFE || [0, 0, 0, 0];
    const look = () => ev(([t, r, b, l]) => { const W = innerWidth, H = innerHeight, L = [...document.getElementById('popups').children].map((e) => { const g = document.createRange(); g.selectNodeContents(e); const q = [...g.getClientRects()]; return { l: Math.min(...q.map((c) => c.left)), r: Math.max(...q.map((c) => c.right)), t: Math.min(...q.map((c) => c.top)), b: Math.max(...q.map((c) => c.bottom)), w: e.textContent.slice(0, 24) }; }); const box = ['inv', 'prompt', 'banner'].map((id) => document.getElementById(id).getBoundingClientRect()).filter((b) => b.width); return { n: L.length, under: L.filter((q) => box.some((b) => q.l < b.right && q.r > b.left && q.t < b.bottom - 1 && q.b > b.top + 1)).map((q) => q.w), off: L.filter((q) => q.l < l || q.r > W - r || q.t < t || q.b > H - b).map((q) => q.w), on: L.some((a, i) => L.some((c, j) => j > i && a.t < c.b - 1 && a.b > c.t + 1 && a.l < c.r && a.r > c.l)) }; }, S);
    await page.addStyleTag({ content: '.pop { animation: none !important; opacity: 1; }' });   // (where they stand, not where they slide in from)
    await ev((long) => { document.getElementById('popups').replaceChildren(); const p = window.__t.popup; p('Ring +100'); p(long, 'dim'); p('Nothing wrong here', 'ember'); p('Haptic Detector on: the way is on your visor\'s screen · tap Haptic switches mode', 'teal'); p('Ring +100'); }, long); await gwait(0.4); let o = await look(); await shot('lines'); check('five messages at once (the game may add one of its own): every word on the screen', o.n >= 5 && !o.off.length, o); check('and none on top of another', !o.on, o); check('nor under the inventory, or the box that says what E does', !o.under.length, o.under);
    await gwait(1.1); const left = await ev(() => [...document.getElementById('popups').children].map((e) => e.textContent)); check('a short one is gone after a second or so, a long one gives you time to read', !left.includes('Ring +100') && left.includes(long), left); await gwait(2.6); check('then it goes too', !(await ev(() => [...document.getElementById('popups').children].map((e) => e.textContent))).includes(long));
    for (let i = 0; i < 14; i++) { await ev((i) => window.__t.popup(`Ring +${i}`), i); await gwait(0.25); } o = await look(); const low = await ev(() => Math.max(...[...document.getElementById('popups').children].map((e) => e.offsetTop))); check('one after the other for a while: they do not wander off down the screen', low < 300 && !o.on && !o.off.length, { low, ...o });
  }

  if (part === 'FITS') {
    await land('moon'); await at(1.9); await gwait(0.5); await down(); await gwait(0.75); await shot('fits-scoop'); const on = await C(); const r = await ev(() => { const b = (id) => { const e = document.getElementById(id); if (!e || e.hidden) return null; const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map(Math.round); }; return { prompt: b('prompt'), act: b('actBtn'), w: innerWidth, h: innerHeight, pan: window.__t.CARGO && window.__t.CARGO.spot ? window.__t.CARGO.spot() : null }; }); check('the thing you do is on the screen, and not under the words', on.on === 'scoop' && !!r.pan && r.pan[0] > 0.04 && r.pan[0] < 0.96 && r.pan[1] * r.h > r.prompt[3] - 4 && r.pan[1] < 0.95, r);
    await until(() => window.__t.MS.dust > 0, 0, 3); await up(); await gwait(0.3); await shot('fits-pour');
  }
  console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
};
