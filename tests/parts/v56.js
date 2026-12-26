// V56: coming home. The town cheers you in, you can stay for as long as you like, night falls, and the bed at the hotel is the way on
//   FILM   the ending film has the whole street out cheering him, and its card offers freeplay, but only once you have really finished
//   HOME   freeplay starts on foot beside your glider with everybody there to cheer; then they walk home, on their own feet, through nothing
//          and nobody. Come back from far off and they turn out again; before the ending they never do
//   SLEEP  the bed: not yet before the ending; after it two things to choose from, to skip the night or to depart to the next world
//   SAVE   the main menu offers freeplay in a finished game, and Continue puts you back where you were in town, at the same time of day
//   CLOCK  in freeplay the sun goes down and comes up again; nowhere else, and never before the ending
// TOUCH=1 does it all with taps instead of keys. FAST=1 NOPICS=1 is the quick way.
module.exports = async (page, { gwait, part }) => {
  let T, F; const load = async () => { T = await require('../town.js')(page, { gwait }); F = await T.folk(); }; await load();
  const { ev, shot, check, pops, see, until, play, walk, done } = T, { CAST, WHO, touch, use, said, follow } = F;
  // the whole game finished, in a way that is still so after the page is loaded again; and what the town remembers
  const finish = (town) => ev((town) => { const t = window.__t, M = t.MS; for (const m of t.MISSIONS) if (!M.done.includes(m.id)) M.done.push(m.id); t.store.set('sunfall-missions', M); if (town) { t.SPOT.drop(); t.store.set('sunfall-town', town); } }, town);   // (and the running game leaves it be as the page goes)
  const reload = async () => { await page.reload(); await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled, null, { timeout: 300000 }); await page.waitForTimeout(300); await load(); };
  const shown = (id) => ev((id) => { const e = document.getElementById(id); return !!e && !e.hidden && e.getClientRects().length > 0; }, id);
  const words = (id) => ev((id) => { const e = document.getElementById(id); return !e || e.hidden || !e.getClientRects().length ? '' : e.innerText.replace(/\s+/g, ' ').trim(); }, id);
  const film = async () => { await ev(() => window.__t.CUT.playEnd()); await gwait(1); };
  const card = async () => { await until(() => !document.getElementById('endCard').hidden, 0, 100); await gwait(0.5); };
  const playing = (sec = 25) => until(() => window.__t.state === 'playing', 0, sec);
  const free = async () => { await page.click('#freeBtn'); await playing(); await gwait(0.5); };
  // the people round you for a while: how far off, how high their hands get over their shoulders, whether they face you and you them, who shouts
  const crowd = (sec) => ev((sec) => new Promise((done) => {
    const t = window.__t, V = t.THREE.Vector3, t0 = t.time, out = { far: {}, up: {}, face: {}, ahead: {}, seen: {}, shouts: [], close: [9, ''], ship: 99 }; let last = t.VOICE.last;
    const tick = () => {
      const f = t.foot.pos, sx = -Math.sin(t.foot.yaw), sz = -Math.cos(t.foot.yaw);
      for (const w of H.WHO) {
        const p = H.man(w), r = p.root.position, dx = f.x - r.x, dz = f.z - r.z, d = Math.hypot(dx, dz) || 1, y = p.root.rotation.y;
        out.far[w] = +d.toFixed(1); out.seen[w] = H.seen(w); out.face[w] = +((-Math.sin(y) * dx - Math.cos(y) * dz) / d).toFixed(2); out.ahead[w] = +(-(sx * dx + sz * dz) / d).toFixed(2);
        out.up[w] = +Math.max(out.up[w] ?? -9, ...p.arms.map((a) => a.hand.getWorldPosition(new V()).y - a.sh.getWorldPosition(new V()).y)).toFixed(2);
        out.ship = Math.min(out.ship, +Math.hypot(r.x - t.P.pos.x, r.z - t.P.pos.z).toFixed(1));
        for (const o of H.WHO) if (o < w) { const e = H.root(o).position.distanceTo(r); if (e < out.close[0]) out.close = [+e.toFixed(2), `${o} and ${w}`]; }
      }
      const v = t.VOICE.last; if (v && v !== last) { last = v; out.shouts.push(`${v.who} ${v.key}`); }
      if (t.time - t0 > sec) done(out); else requestAnimationFrame(tick);
    }; tick();
  }), sec);
  const many = (o, f) => Object.values(o).filter(f).length, shouters = (c) => new Set(c.shouts.filter((s) => / shout/.test(s)).map((s) => s.split(' ')[0])).size;
  const home = (w) => ev((w) => H.where(w), w).then((q) => q.name === CAST[w][0] && q.in === (CAST[w][1] === 'in') && q.d < 3.5);
  const homes = async () => { const o = []; for (const w of WHO) if (!(await home(w))) o.push([w, await ev((w) => H.where(w), w)]); return o; };

  if (part === 'FILM') {
    // in a game that is not finished (you can always watch it again from the menu) it ends as it always did
    await film(); await ev(() => window.__t.CUT.skip()); await card(); let c = await words('endCard'), b = await words('endFly');
    check('watched in an unfinished game, it ends with The end, and you keep flying', /the end/i.test(c) && /^keep flying$/i.test(b), [b, c]);
    await page.click('#endFly'); await playing(); await gwait(1); check('and that puts you in the air over the canyon', await ev(() => window.__t.pilot.mode === 'air' && window.__t.P.pos.z < -700));
    // him in the street, from one moment of the film to another: who is round him, who has their arms up, who is in the picture, and whether anybody is in his way, or the camera's
    const street = async (a, b) => { await until((a) => window.__t.CUT.t > a, a, 120); return ev((b) => new Promise((done) => {
      const t = window.__t, C = t.CUT, V = t.THREE.Vector3, cam = t.camera, out = { near: {}, up: {}, seen: {}, by: 99, block: [], shouts: [] }; let last = t.VOICE.last;
      const tick = () => {
        const him = C.astro.root.position, head = C.astro.head.getWorldPosition(new V()), eye = cam.position;
        for (const w of H.WHO) {
          if (!H.seen(w)) continue; const p = H.man(w), r = p.root.position, d = Math.hypot(r.x - him.x, r.z - him.z); out.by = Math.min(out.by, +d.toFixed(2));
          if (d < 9) { out.near[w] = +Math.min(out.near[w] ?? 99, d).toFixed(1); out.up[w] = +Math.max(out.up[w] ?? -9, ...p.arms.map((a) => a.hand.getWorldPosition(new V()).y - a.sh.getWorldPosition(new V()).y)).toFixed(2); }
          const q = p.head.getWorldPosition(new V()).project(cam); if (Math.abs(q.x) < 0.95 && Math.abs(q.y) < 0.95 && q.z < 1) out.seen[w] = 1;
          const L = head.clone().sub(eye), k = ((r.x - eye.x) * L.x + (r.z - eye.z) * L.z) / (L.x * L.x + L.z * L.z);   // on the line from the camera to his head?
          if (k > 0 && k < 0.95 && Math.hypot(eye.x + L.x * k - r.x, eye.z + L.z * k - r.z) < 0.42 && eye.y + L.y * k < r.y + 1.85 && !out.block.includes(w)) out.block.push(w);
        }
        const v = t.VOICE.last; if (v && v !== last) { last = v; out.shouts.push(`${v.who} ${v.key}`); }
        if (C.t > b) done(out); else requestAnimationFrame(tick);
      }; tick();
    }), b); };
    await finish(); await film(); const ET = await ev(() => window.__t.CUT.ET);
    let s = await street(ET.E2 + 0.2, ET.E3 - 0.2);
    check('he comes in under the arch with the town round him', many(s.near, () => 1) >= 6 && many(s.seen, () => 1) >= 5, [s.near, s.seen]);
    check('they have their arms in the air', many(s.up, (u) => u > 0.15) >= 5, s.up);
    check('and shout for joy', s.shouts.length >= 3 && shouters(s) >= 3 && s.shouts.every((x) => / shout/.test(x)), s.shouts);
    check('and nobody is in his way, or in the way of the picture', s.by > 0.75 && !s.block.length, [s.by, s.block]);
    s = await street(ET.E3 + 0.2, ET.F1 - 0.2);
    check('they come along to the bank with him', many(s.near, () => 1) >= 5 && many(s.up, (u) => u > 0.15) >= 4 && many(s.seen, () => 1) >= 2, [s.near, s.up, s.seen]);
    check('and leave him, and the picture, some room there too', s.by > 0.75 && !s.block.length, [s.by, s.block]);
    await until((a) => window.__t.CUT.t > a, ET.F1 + 0.5, 20); await ev(() => { window.__n0 = window.__t.VOICE.last; }); await gwait(4);
    check('out on the rim it is quiet', await ev(() => window.__t.VOICE.last === window.__n0 && !window.__t.VOICE.busy()));
    await card(); await shot('card'); c = await words('endCard'); b = await words('endFly');
    check('in a finished game the card offers freeplay', /^freeplay$/i.test(b) && /main menu/i.test(c), [b, c]);
    check('tells you what for, and where to go when you are done', /bed/i.test(c) && /hotel/i.test(c), c);
    check('and does not call it the end yet', !/the end/i.test(c), c);
  }

  if (part === 'HOME') {
    // land there before you have finished anything: people go about their day
    await play(); await ev(() => { H.park(16, -340, Math.PI); window.__t.getOut(); }); let c = await crowd(4), away = await homes();
    check('before the ending nobody turns out for you', !away.length && !shouters(c), [away, c.shouts]);
    await finish(); await film(); await ev(() => window.__t.CUT.skip()); await card(); await page.click('#endFly'); await playing(); await gwait(0.6);
    const you = await ev(() => { const t = window.__t, f = t.foot.pos, P = t.P.pos, q = H.at(20, -280); return { mode: t.pilot.mode, strip: +Math.hypot(f.x - q.x, f.z - q.z).toFixed(1), ship: +Math.hypot(f.x - P.x, f.z - P.z).toFixed(1), feet: +(f.y - 1.65 - t.footGround(f.x, f.z)).toFixed(2), speed: t.P.speed, gear: t.pilot.gearT, hud: !document.body.classList.contains('cine') && !document.getElementById('hud').hidden, title: !document.getElementById('title').hidden }; });
    check('freeplay starts on foot on the strip, your glider parked beside you', you.mode === 'foot' && you.strip < 8 && you.ship > 3 && you.ship < 14 && Math.abs(you.feet) < 0.1 && you.speed === 0 && you.gear === 1 && you.hud && !you.title, you);
    c = await crowd(6); await shot('crowd');
    check('the whole town is there, right in front of you', WHO.every((w) => c.seen[w] && c.far[w] < 14) && many(c.ahead, (a) => a > 0.6) >= 7, [c.far, c.ahead]);
    check('looking at you, with their arms in the air', WHO.every((w) => c.face[w] > 0.8) && many(c.up, (u) => u > 0.15) >= 8, [c.face, c.up]);
    check('and shouting, one after another', shouters(c) >= 4 && c.shouts.length <= 14, c.shouts);
    check('with room between them, and clear of the glider', c.close[0] > 0.9 && c.ship > 4, [c.close, c.ship]);
    const goal = (await see(0)).ob; check('you are told it is freeplay, and what the bed is for', /freeplay/i.test(await words('objective')) && /bed/i.test(goal) && /hotel/i.test(goal), [await words('objective'), goal]);
    await ev(() => H.meet('gus', 1.8)); const p = await see(0.4); check('you can talk to them there', /talk to gus/i.test(p.prompt + p.btn), p);
    // and then they go home, each to their own place
    await ev(() => { const f = window.__t.foot, a = H.at(16, -290); f.pos.set(a.x - 5, 0, a.z); f.pos.y = window.__t.footGround(f.pos.x, f.pos.z) + 1.65; });
    const doors = ev(() => new Promise((done) => { const t = window.__t, pl = t.CUT.place, q = [0, 0], t0 = t.time, out = {}; const tick = () => { for (const [w, k] of [['nell', 2], ['rosa', 5], ['ida', 3]]) { const b = pl.HOUSES[k], r = H.root(w).position; pl.into(b, r.x, r.z, q); if (Math.abs(q[1]) < 0.35 && Math.abs(q[0]) < 1) out[w] = Math.min(out[w] ?? 9, +b.open.toFixed(2)); } if (t.time - t0 > 130) done(out); else requestAnimationFrame(tick); }; tick(); }));
    const got = ev((CAST) => new Promise((done) => { const t = window.__t, t0 = t.time, out = {}, L = H.at(25.9, -274); let n = 0; window.__lamp = [9, '']; const tick = () => { if (n++ % 4 === 0) for (const w of H.WHO) { const r = H.root(w).position, l = Math.hypot(r.x - L.x, r.z - L.z); if (l < window.__lamp[0]) window.__lamp = [+l.toFixed(2), w]; if (out[w]) continue; const q = H.where(w); if (q.name === CAST[w][0] && q.in === (CAST[w][1] === 'in') && q.d < 3.5) out[w] = 1; } if (t.time - t0 > 130) done(out); else requestAnimationFrame(tick); }; tick(); }), CAST);
    const way = await follow(130), open = await doors, in_ = await got; away = WHO.filter((w) => !in_[w]);   // (the first ones home are off again on their next errand by then)
    check('after a while they all walk home', !away.length && many(way.far, (d) => d > 20) === 9, [away, way.far]);
    check('on their own feet, through no wall, no post and nobody', !way.feet.length && !way.through.length && way.close[0] > 0.6, [way.feet, way.through, way.close]);
    const lamp = await ev(() => window.__lamp); check('and round the light at the edge of the runway', lamp[0] > 0.45, lamp);
    check('and the doors open for those who live behind one', many(open, (o) => o > 0.75) === 3, open);
    c = await crowd(3); check('and then it is a quiet town again', !shouters(c), c.shouts);
    // off into the sky, and home again: they turn out again as you come in
    const back = async () => { await ev(() => { const t = window.__t, a = H.at(16, -640, 45); t.P.pos.y = 500; H.fly(a.x, a.y, a.z, Math.PI, 60, { gear: true }); }); await gwait(1); };
    await ev(() => { const t = window.__t; t.P.pos.set(t.pathX(-900), 3000, -900); t.pilot.mode = 'air'; t.enterSpace(); }); await gwait(1); await ev(() => window.__t.landOn(window.__t.BODY.earth)); await gwait(1.5); await back();
    const wait = await ev(() => H.WHO.map((w) => { const r = H.root(w).position, q = H.at(27, -272); return +Math.hypot(r.x - q.x, r.z - q.z).toFixed(1); }));
    check('come home from space and they are out by the strip again', wait.every((d) => d < 10), wait);
    await ev(() => { H.park(16, -300, Math.PI); window.__t.getOut(); }); c = await crowd(5);
    check('and cheer as you climb out', many(c.up, (u) => u > 0.15) >= 8 && shouters(c) >= 3, [c.up, c.shouts]);
    // a hop down the canyon and straight back does not bring them all out again
    await ev(() => { const a = H.at(24, -274); const f = window.__t.foot; f.pos.set(a.x, 0, a.z); f.pos.y = window.__t.footGround(a.x, a.z) + 1.65; }); await gwait(60);
    await ev(() => { const t = window.__t; H.fly(t.pathX(-2600), 70, -2600, 0, 60); }); await gwait(2); await back(); await ev(() => { H.park(16, -300, Math.PI); window.__t.getOut(); }); c = await crowd(4);
    check('but not for every hop down the canyon', shouters(c) === 0, [c.shouts, c.far]);
    // a fresh flight from the menu: they are about their day as you go, and there when you turn round and come back
    await reload(); await page.click('#play'); await playing(); await gwait(2); away = await ev(() => window.__t.CAST.party.on); check('they do not turn out just because you set off', !away, away);
    await ev(() => { const t = window.__t; H.fly(t.pathX(-1500), 70, -1500, 0, 60); }); await gwait(2); await back(); const near = await ev(() => H.WHO.filter((w) => { const r = H.root(w).position, q = H.at(27, -272); return Math.hypot(r.x - q.x, r.z - q.z) < 10; }).length);
    check('but they do when you turn back and fly home', near === 9, near);
  }

  // beside the bed in the hotel's room, looking at it
  const bed = async () => { await ev(() => H.stand(5, 0, 3, 0, 0)); await until(() => !!H.b(5).bed, 0, 10); await ev(() => { const b = H.b(5).bed; H.stand(5, b[0] - 0.8, b[1] + 1.9, b[0], b[1] + 0.2); window.__t.foot.pitch = -0.45; }); };
  const opts = () => ev(() => { const b = document.getElementById('bedBox'); return !b || b.hidden || !b.getClientRects().length ? null : [...b.querySelectorAll('.tk-o')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()); });
  const pick = async (n) => { if (touch) await page.click(`#bedBox .tk-o:nth-of-type(${n})`); else await page.keyboard.press(`Digit${n}`); await gwait(0.15); };
  const hours = () => ev(() => { const A = window.__t.AFTER; return { day: A.day, clock: +A.clock.toFixed(1), dusk: +window.__t.duskNow.toFixed(3), T: A.T }; });
  const where = () => ev(() => { const t = window.__t, f = t.foot; return { ...H.in(5), yaw: +f.yaw.toFixed(2), mode: t.pilot.mode, state: t.state, cine: document.body.classList.contains('cine'), black: document.getElementById('fade').classList.contains('on') }; });

  if (part === 'SLEEP') {
    await play(); await bed(); let p = await see(0.6); check('the bed at the hotel is there before the ending too', /sleep|lie down|bed/i.test(p.prompt + p.btn), p);
    await pops(); await use(); await gwait(0.5); const no = await pops();
    check('but you are not ready for it yet', !(await opts()) && no.some((x) => /not|yet|first/i.test(x)) && await ev(() => window.__t.state === 'playing'), no);
    // a finished game, deep in the night
    await finish(); const L = await ev(() => window.__t.AFTER.T); await finish({ day: 3, clock: L.day + L.dusk + 20, gift: true }); await reload(); await free(); await bed(); p = await see(0.6);
    let h = await hours(); check('in freeplay it can be night', h.dusk > 0.8 && h.day === 3, h);
    check('and then the bed asks you to sleep', /sleep/i.test(p.prompt + p.btn), p);
    await use(); let o = await opts(); await shot('bed');
    check('with two things to choose from', !!o && o.length === 2 && /skip night$/i.test(o[0]) && /depart to next world$/i.test(o[1]), o);
    // the box stands clear of the other buttons, and its own are big enough
    const fit = await ev((tall) => { const b = document.getElementById('bedBox').getBoundingClientRect(), hit = []; for (const id of ['sprintBtn', 'jumpBtn', 'helmBtn', 'inv', 'objective', 'menuBtn', 'sndBtn']) { const e = document.getElementById(id); if (!e || e.hidden || !e.getClientRects().length) continue; const q = e.getBoundingClientRect(); if (q.left < b.right - 1 && q.right > b.left + 1 && q.top < b.bottom - 1 && q.bottom > b.top + 1) hit.push(id); } return { hit, box: [b.left, b.top, b.right, b.bottom].map(Math.round), small: [...document.querySelectorAll('#bedBox button')].filter((x) => x.getClientRects().length && x.getBoundingClientRect().height < tall).length, high: innerHeight }; }, touch ? 40 : 30);
    check('in a box that covers no other button', !fit.hit.length && !fit.small && fit.box[0] >= 0 && fit.box[3] <= fit.high, fit);
    if (touch) await page.click('#bedBox .tk-bye'); else await page.keyboard.press('Escape'); await gwait(0.3);
    check('you can change your mind', !(await opts()) && await ev(() => window.__t.state === 'playing'), await opts());
    await use(); await ev(() => { window.__t.foot.yaw += Math.PI; }); await walk(1.6); await gwait(0.2); check('and walking off closes it too', !(await opts()), await opts());
    // skip the night
    await bed(); await gwait(0.4); await use(); await pick(1); await gwait(0.6); check('you lie down', (await where()).state !== 'playing' && (await where()).cine, await where());
    await playing(); await gwait(1.2); let w = await where(); h = await hours(); await shot('morning');
    check('skip the night, and it is the next morning', h.day === 4 && h.dusk < 0.1 && h.clock < 20, h);
    check('and you are up and about beside the bed', w.mode === 'foot' && !w.cine && !w.black && w.x > 1.7 && w.z < -3 && Math.abs(w.feet - 0.3) < 0.08, w);
    await ev(() => { window.__t.foot.yaw = 0; }); const a0 = await where(); await ev(() => H.stand(5, 3.2, -6, 3.2, -3)); await walk(0.6); const a1 = await where(); check('able to walk', Math.hypot(a1.x - 3.2, a1.z + 6) > 0.8, [a0, a1]);
    check('the town remembers', await ev(() => { const s = window.__t.store.get('sunfall-town', {}); return s.day === 4 && !s.gift && !s.done; }), await ev(() => window.__t.store.get('sunfall-town', {})));
    // and off to the next world
    await bed(); await gwait(0.4); await use(); await pick(2); await until(() => { const e = document.getElementById('soon'); return !!e && !e.hidden && e.classList.contains('on'); }, 0, 40); await gwait(3); await shot('soon');
    const big = await words('soonTitle'); check('depart, and you are shown what comes next: SC2 coming soon.', /^SC2 coming soon\.$/i.test(big), big);
    w = await where(); const f0 = await ev(() => window.__t.foot.pos.toArray()); await walk(0.6); const f1 = await ev(() => window.__t.foot.pos.toArray());
    check('that is the end of it: no walking about any more, and nothing else on the screen', w.state !== 'playing' && w.cine && String(f0) === String(f1) && !(await shown('talk')) && !(await opts()), [w, f0, f1]);
    check('and the game is truly finished', await ev(() => window.__t.store.get('sunfall-town', {}).done === true), await ev(() => window.__t.store.get('sunfall-town', {})));
    await page.click('#soonBack'); await playing(); await gwait(1.2); w = await where(); h = await hours(); check('you can still go back to the town', w.mode === 'foot' && !w.cine && !w.black && !(await shown('soon')) && w.x > 1.7 && w.z < -3 && h.dusk < 0.1, [w, h]);
    await bed(); await gwait(0.4); await use(); await pick(2); await until(() => { const e = document.getElementById('soon'); return !!e && !e.hidden && e.classList.contains('on'); }, 0, 40); await gwait(1);
    const nav = page.waitForNavigation(); await page.click('#soonMenu'); await nav; await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled, null, { timeout: 300000 }); await page.waitForTimeout(300);
    check('or to the main menu', await ev(() => window.__t.state === 'title' && !document.getElementById('title').hidden) && await shown('freeBtn'));
  }

  if (part === 'SAVE') {
    check('an unfinished game has no freeplay on its menu', !(await shown('freeBtn')));
    // leaving town in an unfinished game: Continue puts you back there, on foot, where you were
    const spot = () => ev(() => { const t = window.__t, f = t.foot, P = t.P; return { mode: t.pilot.mode, f: [f.pos.x, f.pos.y, f.pos.z].map((v) => +v.toFixed(2)), yaw: +(((f.yaw % 6.2832) + 6.2832) % 6.2832).toFixed(2), P: [P.pos.x, P.pos.y, P.pos.z].map((v) => +v.toFixed(2)), h: +(((P.h % 6.2832) + 6.2832) % 6.2832).toFixed(2) }; });
    const near = (a, b, m) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < m, turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    const again = async () => { await gwait(3); const a = await spot(); await reload(); const note = await words('resumeNote'); await page.click('#resumeBtn'); await playing(); await gwait(0.8); return [a, note, await spot()]; };
    await play(); await ev(() => H.stand(2, 1.2, 4.5, 0, 0)); let [a, note, b] = await again();
    check('Continue says you were in town', /sunfall town/i.test(note), note);
    check('and puts you back in the street where you stood', b.mode === 'foot' && near(a.f, b.f, 0.6) && turn(a.yaw, b.yaw) < 0.1, [a, b]);
    check('with your glider where you left it', near(a.P, b.P, 1) && turn(a.h, b.h) < 0.1, [a.P, b.P]);
    await ev(() => H.stand(5, 4, -5.4, 5, -7)); [a, note, b] = await again(); check('indoors too', b.mode === 'foot' && near(a.f, b.f, 0.6), [a, b]);
    await ev(() => H.park(16, -340, Math.PI)); [a, note, b] = await again(); check('and sitting in your glider on the strip', b.mode === 'ground' && near(a.P, b.P, 1.5) && turn(a.h, b.h) < 0.1, [note, a, b]);
    // a finished game
    const L = await ev(() => window.__t.AFTER.T); await finish({ day: 2, clock: L.day * 0.5, gift: true }); await reload();
    check('a finished game offers freeplay on its menu', /^freeplay$/i.test(await words('freeBtn'))); await shot('menu');
    await free(); let s = await spot(), c = await crowd(4), h = await hours();
    check('which starts in town, on foot, with everybody there', s.mode === 'foot' && many(c.far, (d) => d < 14) === 9 && shouters(c) >= 2, [s, c.far, c.shouts]);
    check('on the day and at the hour you left it', h.day === 2 && Math.abs(h.clock - L.day * 0.5) < 15, h);
    await ev(() => H.stand(6, 0, 5, 0, 0)); await gwait(20); const h0 = await hours(); [a, note, b] = await again(); h = await hours();
    check('Continue brings back the place and the hour', near(a.f, b.f, 0.6) && h.day === 2 && h.clock - h0.clock > 1 && h.clock - h0.clock < 12, [h0, h]);
    c = await crowd(3); check('without another welcome', shouters(c) === 0 && !(await homes()).length, [c.shouts, await homes()]);
    // the other kinds of game have saves of their own
    await reload(); await ev(() => window.__t.switchMode('hardcore')); await page.waitForTimeout(200); check('and only that game: another mode has not been finished', !(await shown('freeBtn')));
  }

  if (part === 'CLOCK') {
    await play(); await ev(() => H.stand(3, 0, 6, 0, 0)); await gwait(20); check('before the ending the sun stays where it is', await ev(() => window.__t.duskNow === 0 && !window.__t.DUSK.on), await ev(() => window.__t.duskNow));
    // the light that comes from the sky, on a white ball, all the way from day to night
    const sky = await ev(() => {
      const t = window.__t, T = t.THREE, R = t.renderer, rt = new T.WebGLRenderTarget(8, 8, { type: T.FloatType }), sc = new T.Scene(), cam = new T.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.1, 10), px = new Float32Array(4), N = 500, o = { worst: 0, at: 0 }; let was = 0;
      cam.position.z = 3; sc.add(new T.Mesh(new T.SphereGeometry(1, 16, 12), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }))); t.DUSK.prepare();
      for (let i = 0; i <= N; i++) { t.DUSK.set(i / N); sc.environment = t.scene.environment; R.setRenderTarget(rt); R.render(sc, cam); R.readRenderTargetPixels(rt, 4, 4, 1, 1, px); R.setRenderTarget(null); const v = px[0] + px[1] + px[2]; if (!i) o.day = v; else { const j = Math.abs(v - was) / Math.max(v, was); if (j > o.worst) { o.worst = j; o.at = i / N; } } was = o.night = v; }
      t.DUSK.reset(true); rt.dispose(); return o;
    });
    check('the light of the sky fades evenly, with no jumps in it', sky.worst < 0.05 && sky.night < sky.day * 0.6, sky);
    const L = await ev(() => window.__t.AFTER.T), all = L.day + L.dusk + L.night + L.dawn; check('a day is long enough to do something in, and short enough to see it end', L.day >= 300 && all <= 1500, L);
    // from a little before the sun goes down until it is down; how the light changes, frame by frame
    const from = async (clock) => { await finish({ day: 1, clock }); await reload(); await free(); await ev(() => H.stand(3, 0, 6, 0, 0)); };
    const pass = (sec) => ev((sec) => new Promise((done) => { const t = window.__t, t0 = t.time, r = [], o = { from: t.duskNow, jump: 0, sun: t.sunLight.intensity }; let was = t.duskNow; const tick = () => { o.jump = Math.max(o.jump, Math.abs(t.duskNow - was)); was = t.duskNow; if (t.time - t0 > sec) { o.to = t.duskNow; o.sun1 = t.sunLight.intensity; o.look = t.renderer.toneMappingExposure; done(o); } else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }), sec);
    await from(L.day - 5); let s = await pass(4); check('by day it looks as it always did', s.to < 0.02 && s.sun1 > 3, s);
    s = await pass(L.dusk * 0.5); check('then the sun goes down, slowly', s.to > 0.2 && s.to < 0.8 && s.jump < 0.02, s);
    s = await pass(L.dusk * 0.5 + 4); const lamps = await ev(() => { const L = window.__t.CUT.place.LITE; return [L.lamp.value.r, L.street.value.r]; });
    check('until it is night, and the lamps are lit', s.to > 0.85 && s.sun1 < 0.05 && lamps.every((v) => v > 0.8), [s, lamps]); await shot('night');
    // the night goes with you, but not into a cave, and not off the world
    await ev(() => { const t = window.__t; H.fly(t.pathX(-1500), 60, -1500, 0, 60); }); await gwait(1); s = await pass(1); check('it is night over the canyon as well', s.to > 0.85 && s.sun1 < 0.05, s); await shot('canyon');
    await ev(() => { const t = window.__t; t.P.pos.y = 3000; t.enterSpace(); }); await gwait(1.5); check('but not in space', await ev(() => window.__t.duskNow === 0 && window.__t.renderer.toneMappingExposure === 0.88), await ev(() => [window.__t.duskNow, window.__t.renderer.toneMappingExposure]));
    await ev(() => window.__t.landOn(window.__t.BODY.moon)); await gwait(1.5); check('nor on another world', await ev(() => window.__t.duskNow === 0));
    await ev(() => window.__t.landOn(window.__t.BODY.earth)); await gwait(1.5); s = await pass(1); check('and it is still night when you come back', s.to > 0.85 && s.sun1 < 0.05, s);
    // and morning comes by itself
    await from(L.day + L.dusk + L.night - 3); s = await pass(L.dawn + 6); const h = await hours(); check('and in the end it is morning again, on the next day', s.from > 0.85 && s.to < 0.02 && s.jump < 0.04 && s.sun1 > 3 && h.day === 2 && h.clock < 20, [s, h]);
  }
  done();
};
