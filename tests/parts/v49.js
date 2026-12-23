// V49: the astronaut's own gloves in first person, the helmet off on worlds with air, the face in the water, the visor tint.
module.exports = async (page, { gwait, part, logs }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-v-${tag}-${n}.png` });
  const errs = () => logs.filter((l) => /\[error\]|\[pageerror\]/.test(l)).length;
  const landOn = (id) => ev((id) => { const t = window.__t, b = t.BODY[id]; t.admin.god = true; t.enterSpace(); t.setRegion(b.region); t.landOn(b); }, id);
  // a dry, fairly flat patch of canyon floor ahead; get out there
  const getOutFlat = () => ev(() => {
    const t = window.__t, P = t.P, dry = t.TH.liquid === 'none' ? -99 : 1.2;
    let pick = null;
    for (let dz = 30; dz < 3000 && !pick; dz += 7) {
      const z = P.pos.z - dz, cx = t.pathX(z);
      for (let dx = -160; dx <= 160 && !pick; dx += 4) {
        const x = cx + dx, h = t.heightAt(x, z);
        if (h < dry) continue;
        let ok = true;
        for (let a = 0; a <= 24 && ok; a += 4) { const hh = t.heightAt(x, z - a); if (hh < dry || Math.abs(hh - h) > a * 0.12 + 0.3) ok = false; }
        if (ok) pick = { x, z, h };
      }
    }
    if (!pick) return 'no spot';
    P.pos.set(pick.x + 6, pick.h + t.GEAR_H, pick.z + 14); P.h = t.pathHeading(pick.z); P.p = 0; P.bank = 0; P.speed = 0; P.sx = 0; P.sy = 0;
    t.pilot.mode = 'ground'; t.pilot.gear = true; t.pilot.gearT = 1; t.pilot.throttle = 0; t.prevShipPos.copy(P.pos);
    t.getOut();
    const f = t.foot; f.pos.set(pick.x, t.footGround(pick.x, pick.z) + 1.65, pick.z); f.yaw = 0; f.pitch = -0.12; f.vy = 0;
    return JSON.stringify({ th: t.TH.id, at: [pick.x, pick.h, pick.z].map((v) => +v.toFixed(1)) });
  });
  const look = (yaw, pitch) => ev(([y, p]) => { const f = window.__t.foot; if (y != null) f.yaw = y; f.pitch = p; }, [yaw, pitch]);
  const glove = async () => { if (process.env.GLOVE) await ev((o) => window.__t.RIG.regloves(JSON.parse(o)), process.env.GLOVE); };

  if (part === 'GDUMP') {
    await gwait(0.5);
    const out = await ev(() => { const g = window.__t.RIG.gloves.map((gl) => ({ o: gl.o, pos: Array.from(gl.m.geometry.attributes.position.array), idx: Array.from(gl.m.geometry.index.array) })); return JSON.stringify(g); });
    require('fs').writeFileSync('gloves.json', out); console.log('dumped', out.length);
  }
  if (part === 'HANDS') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    const id = process.env.WORLD || 'earth';
    if (id !== 'earth') { await landOn(id); await gwait(1.2); }
    console.log(id, await getOutFlat());
    await glove();
    await gwait(1.0); await shot('ahead');
    await look(null, -0.55); await gwait(0.8); await shot('down');
    await look(null, 0.3); await gwait(0.6); await shot('up');
    // the welder: damage on the ship close by
    await look(null, -0.12);
    await ev(() => { const t = window.__t; t.addHullDamage(2); t.foot.pos.x = t.P.pos.x - 4; t.foot.pos.z = t.P.pos.z; t.foot.pos.y = t.footGround(t.foot.pos.x, t.foot.pos.z) + 1.65; t.foot.yaw = Math.PI / 2; });
    await gwait(1.5); await shot('weld');
    // carrying a find in both hands
    await ev(() => { const t = window.__t, THREE = t.THREE; for (const d of t.hullDmg) d.fixed = true; const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.25), new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 0.6, roughness: 0.4 })); t.foot.carrying = 'test'; window.__box = b; });
    await ev(() => { const t = window.__t; const hi = t.scene.children.find((o) => o.isGroup && o.visible === false && o.children.length === 0); });
    await gwait(1.2); await shot('carry');
    await ev(() => { window.__t.foot.carrying = null; });
    console.log('errs', errs());
  }

  if (part === 'ARMS') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    console.log('earth', await getOutFlat());
    const pcs = () => ev(() => { const t = window.__t, c = t.camera.position; return JSON.stringify(t.RIG.gloves.map((g) => g.piece ? { v: g.piece.visible, sy: +g.piece.scale.y.toFixed(2), p: [g.piece.position.x - c.x, g.piece.position.y - c.y, g.piece.position.z - c.z].map((v) => +v.toFixed(2)) } : null)); });
    const pitches = JSON.parse(process.env.PITCHES || '[-0.12,-0.55,-0.9,-1.25]');
    for (const p of pitches) { await look(null, p); await gwait(0.8); console.log('look', p, await pcs()); await shot(`look${-p * 100 | 0}`); }
    if (!process.env.QUICK) {
      // the welder near damage
      await look(null, -0.12);
      await ev(() => { const t = window.__t; t.addHullDamage(2); t.foot.pos.x = t.P.pos.x - 4; t.foot.pos.z = t.P.pos.z; t.foot.pos.y = t.footGround(t.foot.pos.x, t.foot.pos.z) + 1.65; t.foot.yaw = Math.PI / 2; });
      await gwait(1.5); await shot('weld-ahead');
      await look(null, -1.0); await gwait(0.8); console.log('weld', await pcs()); await shot('weld-down');
      // carrying a load in both hands
      await ev(() => { const t = window.__t, THREE = t.THREE; for (const d of t.hullDmg) d.fixed = true; const hi = t.scene.children.find((o) => o.isGroup && o.visible === false && o.children.length === 0); const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.25), new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 0.6, roughness: 0.4 })); if (hi) hi.add(b); t.foot.carrying = 'test'; });
      await look(null, -0.12); await gwait(1.2); await shot('carry-ahead');
      await look(null, -1.0); await gwait(0.8); console.log('carry', await pcs()); await shot('carry-down');
      await ev(() => { window.__t.foot.carrying = null; });
      // the reflection, helmet off, braced on your hands at the edge of the bank
      await page.keyboard.press('KeyH'); await gwait(1.2);
      const bank = await ev(() => {
        const t = window.__t, f = t.foot;
        for (let r = 0; r < 600; r += 3) for (const sg of [1, -1]) {
          const z = f.pos.z - sg * r, cx = t.pathX(z);
          for (const side of [1, -1]) for (let d = 2; d < 60; d += 0.25) {
            const x = cx + side * d, h = t.footGround(x, z);
            if (h < 0.12 || h > 0.45) continue;
            if (t.footGround(x - side * 0.55, z) < -0.08 && t.footGround(x - side * 1.0, z) < -0.15) return { x, z, h, side };
          }
        }
        return null;
      });
      console.log('bank', JSON.stringify(bank));
      if (bank) {
        await ev((b) => { const t = window.__t, f = t.foot; f.pos.set(b.x, b.h + 1.65, b.z); f.vy = 0; f.yaw = b.side > 0 ? Math.PI / 2 : -Math.PI / 2; f.pitch = -1.3; }, bank);
        await gwait(1.6); await look(null, -1.52); await gwait(0.8); console.log('peer', await ev(() => window.__t.foot.peerK)); await shot('peer');
      }
    }
    console.log('errs', errs());
  }
  if (part === 'MDBG') {
    // the body as the river's mirror pass draws it, seen from outside: side, below (where the reflection looks from) and front
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    console.log('earth', await getOutFlat());
    await page.keyboard.press('KeyH'); await gwait(1.2);
    const bank = await ev(() => {
      const t = window.__t, f = t.foot;
      for (let r = 0; r < 600; r += 3) for (const sg of [1, -1]) {
        const z = f.pos.z - sg * r, cx = t.pathX(z);
        for (const side of [1, -1]) for (let d = 2; d < 60; d += 0.25) {
          const x = cx + side * d, h = t.footGround(x, z);
          if (h < 0.12 || h > 0.45) continue;
          if (t.footGround(x - side * 0.55, z) < -0.08 && t.footGround(x - side * 1.0, z) < -0.15) return { x, z, h, side };
        }
      }
      return null;
    });
    console.log('bank', JSON.stringify(bank));
    if (bank) {
      await ev((b) => { const t = window.__t, f = t.foot; f.pos.set(b.x, b.h + 1.65, b.z); f.vy = 0; f.yaw = b.side > 0 ? Math.PI / 2 : -Math.PI / 2; f.pitch = -1.3; }, bank);
      await gwait(1.6); await look(null, -1.52); await gwait(1.0);
      const aps = JSON.parse(process.env.APS || '[null]');
      for (let ai = 0; ai < aps.length; ai++) {
      await ev((a) => { window.__AP = a; }, aps[ai]);
      await gwait(0.5);
      await shot(`mdbg-peer${ai}`);
      const out = await ev(() => {
        const t = window.__t, THREE = t.THREE, F = t.FPBODY, r = t.renderer;
        let sm = null; F.root.traverse((o) => { if (o.isSkinnedMesh) sm = o; });
        const eye = t.camera.position.clone(), yaw = t.foot.yaw;
        const fw = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), rt = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
        F.mirror(true); F.root.updateMatrixWorld(true); sm.skeleton.update();
        const wp = (b) => { const p = new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).sub(eye); return [p.dot(rt), p.y, p.dot(fw)].map((v) => +v.toFixed(2)); };
        const B = sm.skeleton.bones, info = { sh: [wp(B[3]), wp(B[6])], el: [wp(B[4]), wp(B[7])], hand: [wp(B[5]), wp(B[8])], torso: wp(B[1]), pelvis: wp(B[0]), sc: B[3].scale.x, wy: t.water.position.y - eye.y };
        const rv = t.RIG.root.visible, hv = t.heldItem ? t.heldItem.visible : false; t.RIG.root.visible = false;
        const cam = new THREE.PerspectiveCamera(50, r.domElement.width / r.domElement.height, 0.05, 200);
        const imgs = {};
        const views = { side: [rt.clone().multiplyScalar(2.2).add(new THREE.Vector3(0, -0.2, 0))], below: [new THREE.Vector3(0, -1.6, 0).addScaledVector(fw, 0.25)], front: [fw.clone().multiplyScalar(1.8).add(new THREE.Vector3(0, -0.9, 0))] };
        const ownMirror = t.water.visible; t.water.visible = false;
        for (const [k, [off]] of Object.entries(views)) {
          cam.position.copy(eye).add(off); cam.up.set(0, 1, 0); if (k === 'below') cam.up.copy(fw).negate();
          cam.lookAt(eye.clone().add(new THREE.Vector3(0, -0.35, 0)).addScaledVector(fw, -0.1)); cam.updateMatrixWorld();
          r.setRenderTarget(null); r.render(t.scene, cam); imgs[k] = r.domElement.toDataURL('image/png');
        }
        t.water.visible = ownMirror; t.RIG.root.visible = rv; F.mirror(false);
        return JSON.stringify({ info, imgs });
      });
      const o = JSON.parse(out); console.log('bones', JSON.stringify(o.info));
      for (const [k, u] of Object.entries(o.imgs)) require('fs').writeFileSync(`mdbg-${tag}-${ai}-${k}.png`, Buffer.from(u.split(',')[1], 'base64'));
      }
    }
    console.log('errs', errs());
  }
  if (part === 'HIP') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    console.log('earth', await getOutFlat());
    await page.keyboard.press('KeyH'); await gwait(1.3);
    const cands = JSON.parse(process.env.CANDS || '[]');
    for (let i = 0; i < cands.length; i++) {
      await ev((c) => { const g = window.__t.FPBODY.hipG; g.position.set(...c.p); g.rotation.set(c.r[0], c.r[1], c.r[2], c.o || 'XYZ'); }, cands[i]);
      for (const p of [-0.95, -1.25]) { await look(-0.6, p); await gwait(0.6); await shot(`hip${i}-${-p * 100 | 0}`); }
    }
    console.log('errs', errs());
  }
  if (part === 'HELM') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    const id = process.env.WORLD || 'earth';
    if (id !== 'earth') { await landOn(id); await gwait(1.2); }
    console.log(id, await getOutFlat());
    const st = () => ev(() => { const t = window.__t, f = t.foot, u = t.finalPass.uniforms; return JSON.stringify({ helmet: f.helmet, helmK: +f.helmK.toFixed(2), peerOn: f.peerOn, peerK: +f.peerK.toFixed(2), pitch: +f.pitch.toFixed(2), visor: u.uVisor.value, rim: +u.uRim.value.toFixed(2), calm: +t.water.material.uniforms.uCalm.value.w.toFixed(2), btn: !document.getElementById('helmBtn').hidden, inv: document.getElementById('invList').textContent.replace(/\s+/g, ' ').slice(0, 160), air: t.TH.air || false, cam: [t.camera.position.x, t.camera.position.y, t.camera.position.z].map((v) => +v.toFixed(2)), fov: +t.camera.fov.toFixed(1) }); });
    await gwait(1.0); console.log('start', await st()); await shot('on-ahead');
    await page.keyboard.press('KeyH'); await gwait(0.3); console.log('mid', await st()); await shot('mid');
    await gwait(1.0); console.log('off', await st()); await shot('off-ahead');
    await look(-0.6, -0.95); await gwait(0.8); await shot('off-hip');
    // find a low bank with water just ahead, stand on it facing the river and look straight down
    const bank = await ev(() => {
      const t = window.__t, f = t.foot;
      for (let r = 0; r < 600; r += 3) for (const sg of [1, -1]) {
        const z = f.pos.z - sg * r, cx = t.pathX(z);
        for (const side of [1, -1]) for (let d = 2; d < 60; d += 0.25) {
          const x = cx + side * d, h = t.footGround(x, z);
          if (h < 0.12 || h > 0.45) continue;
          const wx = x - side * 0.55, w2 = x - side * 1.0;
          if (t.footGround(wx, z) < -0.08 && t.footGround(w2, z) < -0.15) return { x, z, h, side };
        }
      }
      return null;
    });
    console.log('bank', JSON.stringify(bank));
    if (bank) {
      await ev((b) => { const t = window.__t, f = t.foot; f.pos.set(b.x, b.h + 1.65, b.z); f.vy = 0; f.yaw = b.side > 0 ? Math.PI / 2 : -Math.PI / 2; f.pitch = -1.3; }, bank);
      await gwait(1.6); console.log('peer', await st()); await shot('peer-off');
      await look(null, -1.52); await gwait(0.8); console.log('peer2', await st()); await shot('peer-off2');
      await page.keyboard.press('KeyH'); await gwait(1.2); console.log('peer-on', await st()); await shot('peer-on');
      await look(null, -0.3); await gwait(1.0); console.log('up', await st()); await shot('peer-up');
    }
    // swimming puts it back on: take it off, then drop into deep water
    await page.keyboard.press('KeyH'); await gwait(1.0);
    const deep = await ev(() => { const t = window.__t, f = t.foot; t.admin.god = true; for (let d = 0; d < 80; d += 1) { const z = f.pos.z - d, x = t.pathX(z); if (t.footGround(x, z) < -2) { f.pos.set(x, 0.4, z); f.vy = -1; return [x, z]; } } return null; });
    await gwait(1.5); console.log('swim', JSON.stringify(deep), await ev(() => JSON.stringify({ swim: window.__t.foot.swim, helmet: window.__t.foot.helmet })));
    console.log('errs', errs());
  }
};
