// V37: the outside of the cave mouth on the basalt worlds lit like the canyon walls, with seams of melt all over
module.exports = async (page, { gwait, part, W, H }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-h-${tag}-${n}.png` });

  if (part === 'MOUTH') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    const ids = (process.env.WORLDS || 'betel-iv,ember-reach').split(',');
    for (const id of ids) {
      await ev((id) => { const t = window.__t, b = t.BODY[id]; t.admin.god = true; t.enterSpace(); t.setRegion(b.region); t.landOn(b); }, id);
      await gwait(1.2);
      const r = await ev(() => {
        const t = window.__t, S = t.SITE; if (!S) return 'no site';
        const z = S.z - 20, x = t.pathX(z) + S.side * S.off;
        t.P.pos.set(x, S.padY + 1.2, z); t.P.h = t.pathHeading(z); t.P.p = 0; t.P.speed = 0; t.pilot.mode = 'ground'; t.prevShipPos.copy(t.P.pos); t.getOut();
        // the entrance rock: does it carry the tunnel shading, and which program did it get
        let info = null;
        t.atmo.traverse((m) => {
          if (info || !m.isMesh || !m.geometry.attributes.aGlow || !m.material.vertexColors) return;
          const a = m.geometry.attributes.aGlow.array; let lo = 1, n = 0; for (const v of a) { if (v < 1) n++; lo = Math.min(lo, v); }
          info = { verts: a.length, shaded: n, darkest: +lo.toFixed(2), key: m.material.customProgramCacheKey && m.material.customProgramCacheKey() };
        });
        return JSON.stringify({ th: t.TH.id, lavaStyle: t.TH.lavaStyle, mouth: t.site.mouth && t.site.mouth.toArray().map((v) => +v.toFixed(1)), side: S.side, rock: info });
      });
      console.log(id, r);
      await gwait(0.8);
      // stand d metres out from the mouth (dz to the side), stepping in towards it until the ground is dry
      const stand = (d, dz, pitch) => ev(({ d, dz, pitch }) => {
        const t = window.__t, f = t.foot, m = t.site.mouth, sd = t.SITE.side;
        let lavaY = -99; t.atmo.traverse((o) => { if (o.material && o.material.uniforms && o.material.uniforms.uBasalt && o.visible) lavaY = Math.max(lavaY, o.position.y); });
        let dd = d, g = 0;
        for (; dd > 2; dd -= 1) { g = t.footGround(m.x - sd * dd, m.z + dz * dd / d); if (g > lavaY + 0.4) break; }
        f.pos.set(m.x - sd * dd, 0, m.z + dz * dd / d); f.pos.y = t.footGround(f.pos.x, f.pos.z) + 1.65;
        f.yaw = -sd * Math.PI / 2 + (dz ? Math.atan2(dz, d) * sd * 0.8 : 0); f.pitch = pitch; f.vy = 0;
        return `${d}->${dd} ground ${g.toFixed(1)} lava ${lavaY.toFixed(1)}`;
      }, { d, dz, pitch });
      const only = (process.env.VIEWS || '').split(',').filter(Boolean);
      const views = [['m14', 14, 2, 0.02], ['m20', 20, 0, 0.12], ['left', 13, -8, 0.08], ['right', 13, 8, 0.08], ['up', 8, -3, 0.36], ['far', 34, 8, 0.1], ['in', 0.5, 0, 0]].filter((v) => !only.length || only.includes(v[0]));
      for (const [n, d, dz, p] of views) { const s = await stand(d, dz, p); await gwait(0.6); await shot(`${id}-${n}`); console.log(' ', n, s); }
      // inside the cave proper, to check it is as it was
      if (!process.env.NOCAVE) { await ev(() => window.__t.caveEnter()); await gwait(1.2); await shot(`${id}-cave1`); await ev(() => window.__t.caveLeave()); await gwait(0.5); }
      await ev(() => { const t = window.__t; t.pilot.mode = 'air'; document.body.classList.remove('on-foot'); });
    }
  }
};
