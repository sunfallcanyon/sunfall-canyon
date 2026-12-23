// V36: magma caves recoloured, the studio map in 3D, silence in the studio, admin in Developer mode
module.exports = async (page, { gwait, part, W, H }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-f-${tag}-${n}.png` });
  const raf = () => ev(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const settle = async (n = 3) => { for (let i = 0; i < n; i++) await raf(); };

  if (part === 'MAGMA') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    const ids = (process.env.WORLDS || 'betel-iv,ember-reach').split(',');
    for (const id of ids) {
      await ev((id) => { const t = window.__t, b = t.BODY[id]; t.admin.god = true; t.enterSpace(); t.setRegion(b.region); t.landOn(b); }, id);
      await gwait(1.2);
      // put the ship on the strip beside the cave and step out
      const r = await ev(() => {
        const t = window.__t, S = t.SITE; if (!S) return 'no site';
        const z = S.z - 20, x = t.pathX(z) + S.side * S.off;
        t.P.pos.set(x, S.padY + 1.2, z); t.P.h = t.pathHeading(z); t.P.p = 0; t.P.speed = 0; t.pilot.mode = 'ground'; t.prevShipPos.copy(t.P.pos); t.getOut();
        return JSON.stringify({ th: t.TH.id, mouth: t.site.mouth && t.site.mouth.toArray().map((v) => +v.toFixed(1)), side: S.side });
      });
      console.log(id, r);
      await gwait(0.8);
      const stand = (d, dz, pitch) => ev(({ d, dz, pitch }) => { const t = window.__t, f = t.foot, m = t.site.mouth, sd = t.SITE.side; f.pos.set(m.x - sd * d, 0, m.z + dz); f.pos.y = t.footGround(f.pos.x, f.pos.z) + 1.65; f.yaw = -sd * Math.PI / 2 + (dz ? Math.atan2(dz, d) * sd * 0.8 : 0); f.pitch = pitch; f.vy = 0; }, { d, dz, pitch });
      await stand(14, 2, 0.02); await gwait(0.8); await shot(`${id}-mouth`);
      await stand(40, 12, 0.08); await gwait(0.8); await shot(`${id}-far`);
      // and the other way, out across the lava, the way you came
      await ev(() => { const t = window.__t, f = t.foot, sd = t.SITE.side; f.yaw = sd * Math.PI / 2; f.pitch = 0.05; });
      await gwait(0.8); await shot(`${id}-out`);
      console.log('lava', await ev(() => { const t = window.__t, o = []; t.atmo.traverse((m) => { if (m.material && m.material.uniforms && m.material.uniforms.uBasalt) o.push([m.type, m.visible, m.material.uniforms.uBasalt.value, m.position.y]); }); return JSON.stringify(o); }));
      // looking down at the river from the edge of the strip
      await ev(() => { const t = window.__t, f = t.foot, S = t.SITE, z = S.z - 60, x = t.pathX(z) + S.side * (S.off - S.w * 0.5 - 1); f.pos.set(x, 0, z); f.pos.y = t.footGround(x, z) + 1.65; f.yaw = S.side * Math.PI / 2; f.pitch = -0.45; });
      await gwait(0.8); await shot(`${id}-river`);
      // and from the air, along the canyon
      await ev(() => { const t = window.__t; t.state = 'paused'; document.getElementById('pauseNote').hidden = true; const S = t.SITE, z = S.z + 120; t.camera.position.set(t.pathX(z) + 10, 38, z); t.camera.up.set(0, 1, 0); t.camera.lookAt(t.pathX(z - 200), 0, z - 200); });
      await page.waitForTimeout(800); await shot(`${id}-air`);
      await ev(() => { window.__t.state = 'playing'; });
      // inside: the entry, a passage, the chamber with the item
      await ev(() => window.__t.caveEnter()); await gwait(1.2); await shot(`${id}-cave1`);
      await ev(() => { const t = window.__t, f = t.foot, c = t.site.cave, s = c.samples[14], s2 = c.samples[18]; f.pos.set(s.p.x, s.floor + 1.65, s.p.z); f.yaw = Math.atan2(-(s2.p.x - s.p.x), -(s2.p.z - s.p.z)); f.pitch = -0.05; });
      await gwait(1.0); await shot(`${id}-cave2`);
      await ev(() => { const t = window.__t, f = t.foot, c = t.site.cave, p = c.itemPos; const a = Math.random() * 6.28; f.pos.set(p.x + Math.cos(a) * 3.2, p.y + 1.1, p.z + Math.sin(a) * 3.2); f.yaw = Math.atan2(-(p.x - f.pos.x), -(p.z - f.pos.z)); f.pitch = -0.25; });
      await gwait(1.0); await shot(`${id}-cave3`);
      console.log('cave', await ev(() => { const t = window.__t; return JSON.stringify({ inCave: t.foot.inCave, hemi: +t.hemi.intensity.toFixed(3), flash: +t.flashlight.intensity.toFixed(2) }); }));
      await ev(() => window.__t.caveLeave()); await gwait(0.5);
      await ev(() => { const t = window.__t; t.pilot.mode = 'air'; document.body.classList.remove('on-foot'); });
    }
  }
};
