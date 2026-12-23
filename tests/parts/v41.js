// V41: the ground up close after landing, on foot, looking down, on a spread of worlds
module.exports = async (page, { gwait, part, logs }) => {
  const ev = (fn, a) => page.evaluate(fn, a);
  const tag = process.env.TAG || 'a';
  const shot = (n) => page.screenshot({ path: `shot-g-${tag}-${n}.png` });
  const errs = () => logs.filter((l) => /\[error\]|\[pageerror\]/.test(l)).length;
  // real frames per second over a short window, to compare the shader's cost before and after
  const fps = () => ev(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2500) requestAnimationFrame(f); else res(+(n * 1000 / (performance.now() - t0)).toFixed(2)); }; requestAnimationFrame(f); }));

  // the generated detail patch for each kind of ground, lit from the upper left, to see what the shader lays down
  if (part === 'TEX') {
    await gwait(0.3);
    const fs = require('fs');
    for (const cov of (process.env.COVERS || 'grass,sand,rock,crystal,magma').split(',')) {
      const t0 = Date.now();
      const url = await ev((cov) => {
        const t = window.__t, D = t.DETAIL, N = D.N;
        D.make(cov === 'grass' ? 'rock' : 'grass'); D.make(cov);   // force a redraw
        const buf = new Uint8Array(N * N * 4);
        t.renderer.readRenderTargetPixels(D.rt, 0, 0, N, N, buf);
        const base = { grass: [0.55, 0.45, 0.3], sand: [0.74, 0.45, 0.28], rock: [0.56, 0.55, 0.53], crystal: [0.75, 0.85, 0.95], magma: [0.18, 0.15, 0.14] }[cov];
        const cv = document.createElement('canvas'); cv.width = N * 2; cv.height = N; const cx = cv.getContext('2d');
        const img = cx.createImageData(N * 2, N), d = img.data;
        const L = [-0.45, 0.55, 0.7], ll = Math.hypot(...L); L[0] /= ll; L[1] /= ll; L[2] /= ll;
        let sumA = 0, sumR = 0;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          const i = ((N - 1 - y) * N + x) * 4, R = buf[i] / 255, sx = buf[i + 1] / 255 * 4 - 2, sy = buf[i + 2] / 255 * 4 - 2, A = buf[i + 3] / 255;
          sumA += A; sumR += R;
          const nx = -sx, ny = -sy, nz = 1, nl = Math.hypot(nx, ny, nz);
          const dif = Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2]) / nl);
          const shade = (1 + (A - 0.5) * 1.5) * (0.3 + 0.9 * dif);
          const o = (y * N * 2 + x) * 4;
          for (let c = 0; c < 3; c++) d[o + c] = Math.min(255, Math.pow(base[c] * shade, 1 / 1.4) * 255);
          d[o + 3] = 255;
          const o2 = (y * N * 2 + N + x) * 4;
          d[o2] = R * 255; d[o2 + 1] = A * 255; d[o2 + 2] = (sx * 0.25 + 0.5) * 255; d[o2 + 3] = 255;
        }
        cx.putImageData(img, 0, 0);
        window.__texStat = { meanA: +(sumA / (N * N)).toFixed(3), meanR: +(sumR / (N * N)).toFixed(3) };
        return cv.toDataURL('image/png');
      }, cov);
      fs.writeFileSync(`tex-${tag}-${cov}.png`, Buffer.from(url.split(',')[1], 'base64'));
      console.log(cov, 'drawn and read in', Date.now() - t0, 'ms', JSON.stringify(await ev(() => window.__texStat)), 'errs', errs());
    }
  }

  // the detail's cost: the same view with it on and off, in turn, on one world; and the shader at this quality level
  if (part === 'PERF') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    const id = process.env.WORLD || 'moon';
    await ev((id) => { const t = window.__t, b = t.BODY[id]; t.admin.god = true; t.enterSpace(); t.setRegion(b.region); t.landOn(b); }, id);
    await gwait(1.2);
    console.log('quality', await ev(() => JSON.stringify({ OQ: window.__t.OQ, N: window.__t.DETAIL.N, style: window.__t.DETAIL.style, far: window.__t.TU.uDetP.value.w })));
    if (process.env.FLY) {
      // flying low and fast down the canyon, the walls close by
      await ev(() => { const t = window.__t, P = t.P, z = P.pos.z - 50; P.pos.set(t.pathX(z), t.heightAt(t.pathX(z), z) + 14, z); P.h = t.pathHeading(z); P.p = 0; P.speed = 160; t.pilot.mode = 'air'; t.prevShipPos.copy(P.pos); });
    } else {
      await ev(() => { const t = window.__t, P = t.P, z = P.pos.z - 90, x = t.pathX(z) + 20; P.pos.set(x, t.heightAt(x, z) + t.GEAR_H, z + 12); P.speed = 0; t.pilot.mode = 'ground'; t.prevShipPos.copy(P.pos); t.getOut(); const f = t.foot; f.pos.set(x, t.footGround(x, z) + 1.65, z); f.yaw = 0.4; f.pitch = -0.3; });
    }
    await gwait(1.0);
    const far = await ev(() => window.__t.TU.uDetP.value.w);
    const slow = (n) => ev((n) => new Promise((res) => { let k = 0; const t0 = performance.now(); const f = () => { k++; if (performance.now() - t0 < n) requestAnimationFrame(f); else res(+(k * 1000 / (performance.now() - t0)).toFixed(2)); }; requestAnimationFrame(f); }), n);
    const out = [];
    for (const on of [1, 0, 1, 0, 1, 0]) {
      await ev(({ on, far }) => { window.__t.TU.uDetP.value.w = on ? far : 0.0001; }, { on, far });
      await slow(1500);   // settle
      out.push(`${on ? 'on ' : 'off'} ${await slow(6000)}`);
    }
    console.log('fps', out.join(' | '));
    await shot(`perf-${id}-${tag}`);
    console.log('errs', errs());
  }

  if (part === 'GROUND') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    const ids = (process.env.WORLDS || 'earth,mars,moon,uranus,betel-iv,trappist-f').split(',');
    const views = (process.env.VIEWS || 'ahead,down,feet').split(',');
    const PITCH = { ahead: -0.42, down: -0.9, feet: -1.38, level: -0.12 };
    for (const id of ids) {
      if (id !== 'earth' || process.env.LAND_EARTH) {
        await ev((id) => { const t = window.__t, b = t.BODY[id]; t.admin.god = true; t.enterSpace(); t.setRegion(b.region); t.landOn(b); }, id);
        await gwait(1.2);
      }
      // a dry, fairly flat patch of canyon floor ahead, out of any river, sea or lava
      const r = await ev(() => {
        const t = window.__t, P = t.P, dry = t.TH.liquid === 'none' ? -99 : 1.2;
        const z0 = P.pos.z - 90;
        let pick = null;
        for (let dz = 0; dz < 900 && !pick; dz += 15) {
          const z = z0 - dz, cx = t.pathX(z);
          for (const s of [1, -1]) {
            for (let d = 0; d < 150; d += 2) {
              const x = cx + s * d, h = t.heightAt(x, z);
              if (h < dry) continue;
              const sl = Math.max(Math.abs(t.heightAt(x + 2, z) - h), Math.abs(t.heightAt(x, z - 2) - h), Math.abs(t.heightAt(x, z - 12) - h) / 6) / 2;
              if (sl < 0.1) { pick = { x, z, h }; break; }
            }
            if (pick) break;
          }
        }
        if (!pick) return 'no spot';
        P.pos.set(pick.x, pick.h + t.GEAR_H, pick.z + 12); P.h = t.pathHeading(pick.z); P.p = 0; P.bank = 0; P.speed = 0; P.sx = 0; P.sy = 0;
        t.pilot.mode = 'ground'; t.pilot.gear = true; t.pilot.gearT = 1; t.pilot.throttle = 0; t.prevShipPos.copy(P.pos);
        t.getOut();
        const f = t.foot; f.pos.set(pick.x, t.footGround(pick.x, pick.z) + 1.65, pick.z); f.yaw = 0; f.pitch = -0.42; f.vy = 0;
        return JSON.stringify({ th: t.TH.id, cover: t.TH.cover, at: [pick.x, pick.h, pick.z].map((v) => +v.toFixed(1)) });
      });
      console.log(id, r);
      await gwait(1.0);
      for (const v of views) {
        await ev((p) => { window.__t.foot.pitch = p; }, PITCH[v]);
        await gwait(0.5);
        await shot(`${id}-${v}`);
      }
      if (process.env.FPS) console.log('  fps (feet view)', await fps());
      await ev(() => { const t = window.__t; t.board(); t.pilot.mode = 'air'; });
      console.log('  errs', errs());
    }
  }

  // one fixed spot on Earth at the edge of the turf (the one the a4 shots used), to see the grass up close
  if (part === 'GRASS') {
    await ev(() => window.__t.playFromMenu()); await gwait(1.5);
    const at = (process.env.AT || '-203.8,-273.8').split(',').map(Number).concat(+(process.env.YAW || 0));
    const r = await ev((at) => {
      const t = window.__t, P = t.P, [x, z, yaw] = at, h = t.heightAt(x, z);
      P.pos.set(x, h + t.GEAR_H, z + 12); P.h = t.pathHeading(z); P.p = 0; P.bank = 0; P.speed = 0; P.sx = 0; P.sy = 0;
      t.pilot.mode = 'ground'; t.pilot.gear = true; t.pilot.gearT = 1; t.pilot.throttle = 0; t.prevShipPos.copy(P.pos);
      t.getOut();
      const f = t.foot; f.pos.set(x, t.footGround(x, z) + 1.65, z); f.yaw = yaw; f.pitch = -0.9; f.vy = 0;
      return JSON.stringify({ th: t.TH.id, at: [x, h, z].map((v) => +v.toFixed(1)) });
    }, at);
    console.log('grass', r);
    await gwait(1.0);
    for (const [v, p] of [['down', -0.9], ['feet', -1.38]]) {
      await ev((p) => { window.__t.foot.pitch = p; }, p);
      await gwait(0.5);
      await shot(`grass-${v}`);
    }
    console.log('  fps (feet view)', await fps());
    console.log('  errs', errs());
  }
};
