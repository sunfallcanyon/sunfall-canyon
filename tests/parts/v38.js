// V38: walk into the cave and back out again, no button
module.exports = async (page, { gwait, part }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-i-${tag}-${n}.png` });

  if (part === 'WALK') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    const ids = (process.env.WORLDS || 'earth,betel-iv').split(',');
    for (const id of ids) {
      await ev((id) => { const t = window.__t, b = t.BODY[id]; t.admin.god = true; t.enterSpace(); t.setRegion(b.region); t.landOn(b); }, id);
      await gwait(1.2);
      await ev(() => {
        const t = window.__t, S = t.SITE, z = S.z - 20, x = t.pathX(z) + S.side * S.off;
        t.P.pos.set(x, S.padY + 1.2, z); t.P.h = t.pathHeading(z); t.P.p = 0; t.P.speed = 0; t.pilot.mode = 'ground'; t.prevShipPos.copy(t.P.pos); t.getOut();
      });
      await gwait(0.6);
      const st = () => ev(() => {
        const t = window.__t, f = t.foot, e = t.site.entry, c = t.site.cave, tt = e.toTunnel(f.pos.x, f.pos.z);
        const pp = c && f.inCave ? c.toPassage(f.pos.x, f.pos.z) : null;
        const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
        const ab = document.getElementById('actBtn');
        return { inCave: f.inCave, u: +tt.u.toFixed(2), side: +(pp ? pp.side : tt.side).toFixed(2), s: pp && +pp.s.toFixed(2), rel: +wrap(f.yaw - (pp ? pp.yaw : e.yawIn(tt.u))).toFixed(2),
          feet: +(f.pos.y - 1.65).toFixed(2), prompt: t.prompt || null, actBtn: ab ? !ab.hidden : null, sun: +t.sunLight.intensity.toFixed(2), caveVis: c ? c.group.visible : null, light: f.light };
      });
      const walk = async (key, maxSec, until) => {
        await page.keyboard.down(key);
        let s0 = await st(), s1 = s0, n = 0;
        for (; n < maxSec * 4; n++) { await gwait(0.25); s1 = await st(); if (until(s1)) break; s0 = s1; }
        await page.keyboard.up(key);
        return { before: s0, after: s1, sec: (n + 1) * 0.25 };
      };
      // in front of the mouth, facing in
      await ev(() => { const t = window.__t, f = t.foot, m = t.site.mouth, sd = t.SITE.side; f.pos.set(m.x - sd * 6, 0, m.z); f.pos.y = t.footGround(f.pos.x, f.pos.z) + 1.65; f.yaw = -sd * Math.PI / 2; f.pitch = 0; f.vy = 0; });
      await gwait(0.3);
      console.log(id, 'outside', JSON.stringify(await st()));
      await shot(`${id}-0-outside`);
      // walk in: the last step in the tunnel and the first in the cave
      let r = await walk('KeyW', 8, (s) => s.inCave);
      console.log(id, 'walked in after', r.sec, 's\n  last in tunnel', JSON.stringify(r.before), '\n  first in cave ', JSON.stringify(r.after));
      // keep going a little, then look
      r = await walk('KeyW', 1.2, () => false);
      console.log(id, 'deeper', JSON.stringify(r.after));
      await gwait(0.5); await shot(`${id}-1-inside`);
      // turn round and walk back out
      await ev(() => { window.__t.foot.yaw += Math.PI; });
      r = await walk('KeyW', 8, (s) => !s.inCave);
      console.log(id, 'walked out after', r.sec, 's\n  last in cave  ', JSON.stringify(r.before), '\n  first outside', JSON.stringify(r.after));
      await gwait(0.5); await shot(`${id}-2-out`);
      r = await walk('KeyW', 6, (s) => s.u < -1);
      console.log(id, 'back in the canyon', JSON.stringify(r.after));
      // carrying the find, the tunnel ends in rock
      await ev(() => { const t = window.__t, f = t.foot, m = t.site.mouth, sd = t.SITE.side; f.carrying = t.SITE.m.id; f.pos.set(m.x - sd * 3, 0, m.z); f.pos.y = t.footGround(f.pos.x, f.pos.z) + 1.65; f.yaw = -sd * Math.PI / 2; });
      r = await walk('KeyW', 4, (s) => s.inCave);
      console.log(id, 'carrying: in cave?', r.after.inCave, 'reached u', r.after.u);
      await ev(() => { window.__t.foot.carrying = null; });
      // and straight back in again (no flip-flopping at the edge)
      r = await walk('KeyW', 3, (s) => s.inCave);
      const flips = [];
      for (let i = 0; i < 6; i++) { await gwait(0.2); flips.push((await st()).inCave); }
      console.log(id, 'walked in again', r.after.inCave, 'then', flips.join(','));
      await ev(() => window.__t.caveLeave());
      await ev(() => { const t = window.__t; t.pilot.mode = 'air'; document.body.classList.remove('on-foot'); });
    }
  }

  // the whole errand by walking: in, pick up the find, back out carrying it, install it at the ship
  if (part === 'LOOP') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    const ids = (process.env.WORLDS || 'earth').split(',');
    for (const id of ids) {
      await ev((id) => { const t = window.__t, b = t.BODY[id]; t.admin.god = true; t.enterSpace(); t.setRegion(b.region); t.landOn(b); }, id);
      await gwait(1.2);
      await ev(() => {
        const t = window.__t, S = t.SITE, z = S.z - 20, x = t.pathX(z) + S.side * S.off;
        t.P.pos.set(x, S.padY + 1.2, z); t.P.h = t.pathHeading(z); t.P.p = 0; t.P.speed = 0; t.pilot.mode = 'ground'; t.prevShipPos.copy(t.P.pos); t.getOut();
      });
      await gwait(0.6);
      const st = () => ev(() => {
        const t = window.__t, f = t.foot, ab = document.getElementById('actBtn');
        return { inCave: f.inCave, carrying: f.carrying, prompt: t.prompt || null, actBtn: ab ? !ab.hidden : null, done: t.MS.done.includes(t.SITE.m.id), sun: +t.sunLight.intensity.toFixed(2) };
      });
      // walk from in front of the mouth until we are in
      await ev(() => { const t = window.__t, f = t.foot, m = t.site.mouth, sd = t.SITE.side; f.pos.set(m.x - sd * 4, 0, m.z); f.pos.y = t.footGround(f.pos.x, f.pos.z) + 1.65; f.yaw = -sd * Math.PI / 2; f.pitch = 0; f.vy = 0; });
      await gwait(0.3);
      console.log(id, 'at the mouth', JSON.stringify(await st()));
      await page.keyboard.down('KeyW');
      let s; for (let n = 0; n < 40; n++) { await gwait(0.25); s = await st(); if (s.inCave) break; }
      await page.keyboard.up('KeyW');
      console.log(id, 'walked in', JSON.stringify(s));
      // step up to the find (the passages are long; jump to it) and pick it up with the touch button / E
      await ev(() => { const t = window.__t, f = t.foot, c = t.site.cave; f.pos.copy(c.itemPos); f.pos.x += 1.2; f.pos.y = c.itemPos.y + 1.4; });
      await gwait(0.4);
      const atItem = await st();
      console.log(id, 'next to the find', JSON.stringify(atItem));
      if (process.env.TOUCH) { await page.tap('#actBtn'); } else { await page.keyboard.press('KeyE'); }
      await gwait(0.4);
      console.log(id, 'after pick-up', JSON.stringify(await st()));
      // back to the first passage, facing out, and walk out carrying it
      await ev(() => { const t = window.__t, f = t.foot, c = t.site.cave, q = c.at(6, 0, f.pos); f.pos.y += 1.65; f.yaw = q.yaw + Math.PI; f.vy = 0; });
      await page.keyboard.down('KeyW');
      for (let n = 0; n < 40; n++) { await gwait(0.25); s = await st(); if (!s.inCave) break; }
      await gwait(0.5);
      await page.keyboard.up('KeyW');
      console.log(id, 'walked out carrying', JSON.stringify(s));
      await shot(`${id}-3-carrying-out`);
      // carry it to the ship and hold the button
      await ev(() => { const t = window.__t, f = t.foot, P = t.P; f.pos.set(P.pos.x + 3, 0, P.pos.z + 1); f.pos.y = t.footGround(f.pos.x, f.pos.z) + 1.65; });
      await gwait(0.4);
      console.log(id, 'at the ship', JSON.stringify(await st()));
      // a real finger held on the button (touchStart now, touchEnd after the hold)
      let cdp = null, pt = null;
      if (process.env.TOUCH) {
        const bb = await (await page.$('#actBtn')).boundingBox();
        pt = { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 };
        cdp = await page.context().newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] });
      } else await page.keyboard.down('KeyE');
      await gwait(3.6);
      if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await page.keyboard.up('KeyE');
      await gwait(0.4);
      console.log(id, 'after install', JSON.stringify(await st()));
      // with the errand done, the tunnel is a dead end again
      await ev(() => { const t = window.__t, f = t.foot, m = t.site.mouth, sd = t.SITE.side; f.pos.set(m.x - sd * 3, 0, m.z); f.pos.y = t.footGround(f.pos.x, f.pos.z) + 1.65; f.yaw = -sd * Math.PI / 2; });
      await page.keyboard.down('KeyW');
      for (let n = 0; n < 16; n++) { await gwait(0.25); s = await st(); if (s.inCave) break; }
      await page.keyboard.up('KeyW');
      console.log(id, 'mission done, walk into the tunnel: in cave?', s.inCave);
    }
  }
};
