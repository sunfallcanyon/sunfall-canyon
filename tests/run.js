// Plays the game in a hidden browser and checks one feature.
//   node tests/run.js <set> <part> [width] [height]      e.g. node tests/run.js v52 HAP 1280 720
// A set is a file in tests/parts, named after the version it was written for; its parts are listed inside it.
// Pictures land in tests/out. TOUCH=1 plays as a tablet, QUICK=1 skips the slow bits (v49 and v52), SRC=<file> tests
// another copy of the game. It draws without a graphics card, so a run takes minutes.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const VENDOR = path.resolve(__dirname, '../node_modules/three');
const SRC = path.resolve(process.env.SRC || path.join(__dirname, '../sunfall-canyon.html'));
const PARTS = path.join(__dirname, 'parts', (process.argv[2] || 'v52') + '.js');
const part = process.argv[3] || 'HAP';
const W = +(process.argv[4] || 640), H = +(process.argv[5] || 360);
if (!fs.existsSync(VENDOR)) { console.error('three.js is missing: run "npm install" first'); process.exit(1); }
if (!fs.existsSync(PARTS)) { console.error('no such set: ' + PARTS); process.exit(1); }
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true }); process.chdir(OUT);
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DPR || 1), hasTouch: !!process.env.TOUCH, isMobile: false });
  page.setDefaultTimeout(600000);
  const logs = [];
  page.on('console', m => { if (!/GPU stall|ERR_FAILED/.test(m.text())) { logs.push(`[${m.type()}] ${m.text()}`); if (m.type() === 'error' || /CAVE/.test(m.text())) console.log('CONSOLE', m.text().slice(0, 300)); } });
  page.on('pageerror', e => { logs.push(`[pageerror] ${e.message}`); console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(0, 3).join(' | ')); });
  await page.addInitScript((m) => { try { if (!sessionStorage.getItem('booted')) { sessionStorage.setItem('booted', '1'); localStorage.clear(); localStorage.setItem('sunfall-intro', m.intro ? 'true' : 'false'); if (!m.fresh) localStorage.setItem('sunfall-device', JSON.stringify({ label: 'Test rig', score: 60, tier: 3 })); if (m.set) localStorage.setItem('sunfall-settings', m.set); if (m.tryv) localStorage.setItem('sunfall-settings-try', m.tryv); if (m.mode) localStorage.setItem('sunfall-mode', JSON.stringify(m.mode)); }  } catch (e) {} }, { intro: !!process.env.INTRO, fresh: !!process.env.FRESH, set: process.env.SET || '', tryv: process.env.TRYV || '', mode: process.env.GMODE || '' });
  if (process.env.TOUCH) await page.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = (q) => (/pointer:\s*coarse|hover:\s*none/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q)); });
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    const m = url.match(/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\/(.*)$/);
    if (m) return route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(VENDOR, m[1])) });
    if (url.startsWith('http://local/')) {
      const src = fs.readFileSync(SRC, 'utf8').split(process.env.STUBRELOAD ? 'location.reload()' : '\u0000never\u0000').join('(console.error("RELOAD-CALLED " + (new Error().stack || "").split("\\n").slice(1, 5).join(" | ")), window.__reloads = (window.__reloads || 0) + 1)').replace('requestAnimationFrame(() => setTimeout(boot, 30));',
        'window.__t = { STEPS, get GRAVITY(){return GRAVITY}, openQuiz, closeQuiz, QZ, activeRings, MAG, upVal, RING_R, updateRings, getRing, release, archInnerTop, caveEnter, caveLeave, get hemi(){return hemi}, flashlight, getOut, get MODE_INFO2(){return MODE_INFO}, DENTS, checkCollisions, chunks, PROPS, mulberry32, FPBODY, footGround, UPVIS, lvOf, UPGRADES, renderShop, UW, footUpdate, admin, shield, P, pilot, foot, site, MS, MISSIONS, world, bank, run, BODY, STATIONS, SOLAR, SP, camera, lookSmooth, prevShipPos, THREE, vel, vc, pathHeading, landOn, enterSpace, interact, completeMission, hyperJump, setRegion, hullDmg, heightAt, meshY, GEAR, RIG, makeItem, Sound, buildSite, footGround, enterSpace, setRegion, landOn, addHullDamage, ship, scene, pathX, keys, ACTIVE, get SITE(){return SITE}, get TH(){return TH}, get state(){return state}, set state(v){ state = v; }, get time(){return time}, set time(v){time=v}, get prompt(){ return promptNow && promptNow.text }, CUT, DEV, TOWN, switchMode, get MODE(){return MODE}, MODE_INFO, playFromMenu, crash, store, get best(){return best}, togglePause, pathX, GEAR_H, activePillars, activeArches, TOWNX: TOWN, FAIL, AF, get EMG(){return EMG}, sparks, smoke, DITCH, dust, trailL, trailR, water, ripples, SET, SETTINGS, VIEW, renderer, composer, OQ, NZ, NU_IN, sunLight, get renderPR(){return renderPR}, get pixelRatio(){return pixelRatio}, HAB, EGR, SUIT, suitV, PILOT, setCanopy, edgeLights, EDGE_TEAL, EDGE_RED, EDGE_GREEN, EDGE_WHITE, get headHidden(){return headHidden}, renderPass, dock, undock, beginDocking, get DOCK(){return DOCK}, set DOCK(v){DOCK=v}, STATION, getOut, board, get jumpHeld(){return jumpHeld}, set jumpHeld(v){jumpHeld=v}, renderSuit, buySuit, finalPass, GEAR_H, shipSolar, world, makeItem, makeNode, PROPS, FISH, BIG, RIG, FPBODY, buildStationModel, dockSeq, beam, RING_REACH, BEAM_BEHIND, layBeam, pilot, STATIONS, STATION, siteGroup, emgGroup, space, atmo, COVER, NODE_LOOK, BODY, MISSIONS, mulberry32, DUSK, SUN, SUN0, skyMat, cloudMat, get duskNow(){return duskNow}, get chunkHold(){return chunkHold}, get reentryT(){return reentryT}, get shake(){return shake}, get atmoEnv(){return atmoEnv}, get headHidden2(){return headHidden}, DETAIL, TU, terrainMat, get DET_PERIOD(){return DET_PERIOD}, HAPTIC, KIT, buyGear, renderGear, gearV, get detUI(){return detUI}, toggleHelmet, airHere, needsRepair, progressOf, popup }; requestAnimationFrame(() => setTimeout(boot, 30));').replace('home: HOME, ET };', 'home: HOME, ET, get ladder() { return ladder; } };').replace('get mode() { return mode; }, models,', 'get mode() { return mode; }, models, model,').replace('function placeStation(kind, dist) {', 'window.__stn = () => { if (!STN.g) buildStation(); return STN; };\n  function placeStation(kind, dist) {').replace('  function geoFor(kind) {\n    if (kind === 0)', '  window.__fishGeo = (k) => geoFor(k); window.__fishMat = (k) => matFor(k);\n  function geoFor(kind) {\n    if (kind === 0)');
      return route.fulfill({ status: 200, contentType: 'text/html', body: src });
    }
    return route.abort();
  });
  const gwait = async (sec) => { const t0 = await page.evaluate(() => window.__t.time); await page.waitForFunction((t) => window.__t.time >= t, t0 + sec, { polling: 200 }); };
  const info = () => page.evaluate(() => { const t = window.__t; return JSON.stringify({ st: t.state, mode: t.world.mode, pm: t.pilot.mode, body: t.world.body, y: +t.P.pos.y.toFixed(1), spd: Math.round(t.P.speed), thr: +t.pilot.throttle.toFixed(2), gear: +t.pilot.gearT.toFixed(2), done: t.MS.done, dust: +t.MS.dust.toFixed(2), prompt: t.prompt, ob: document.getElementById('objective').hidden ? '' : document.getElementById('obS').textContent, rec: document.getElementById('recommend').hidden ? '' : document.getElementById('recText').textContent, cause: document.getElementById('cause').textContent, cave: t.foot.inCave, carry: t.foot.carrying, dmg: t.hullDmg.filter(d => !d.fixed).length }); });
  const shot = (n) => page.screenshot({ path: `shot-s-${n}.png` });
  // put the glider just short of the strip, low, slow, gear and flaps down, nose slightly down
  const approach = (opts) => page.evaluate((o) => {
    const t = window.__t, S = t.SITE, z = S.z + S.len * 0.5 - 30, x = t.pathX(z) + S.side * S.off;
    t.P.pos.set(x, S.padY + o.h, z); t.P.h = t.pathHeading(z); t.P.p = o.p; t.P.speed = o.spd; t.P.sx = 0; t.P.sy = o.p; t.P.bank = 0; t.vc.x = 0; t.vc.y = o.stick ?? 0.15;
    t.pilot.gear = o.gear; t.pilot.gearT = o.gear ? 1 : 0; t.pilot.flaps = o.flaps ?? true; t.pilot.flapT = (o.flaps ?? true) ? 1 : 0; t.pilot.throttle = 0;
    t.prevShipPos.copy(t.P.pos); t.camera.position.set(x, t.P.pos.y + 6, z + 16); t.lookSmooth.copy(t.P.pos);
  }, opts);
  let navs = 0; page.on('framenavigated', (f) => { if (f === page.mainFrame()) { navs++; if (navs > 1) console.log('NAVIGATED again', navs); } });
  page.on('crash', () => console.log('PAGE CRASHED'));
  await page.goto('http://local/index.html');
  await page.evaluate(() => { const cv = document.querySelector('canvas'); cv.addEventListener('webglcontextlost', () => console.error('CONTEXT-LOST')); cv.addEventListener('webglcontextrestored', () => console.error('CONTEXT-RESTORED')); });
  await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled);
  await require(PARTS)(page, { info, gwait, part, W, H, logs, approach });
  if (process.env.ALLLOGS) { const seen = new Map(); for (const l of logs) seen.set(l.slice(0, 220), (seen.get(l.slice(0, 220)) || 0) + 1); for (const [l, n] of seen) console.log('LOG', n + 'x', l); }
  console.log('ERRORS', logs.filter((l) => /\[error\]|\[pageerror\]/.test(l)).length, JSON.stringify(logs.filter((l) => /\[error\]|\[pageerror\]/.test(l)).slice(0, 5)));
  await browser.close();
})();
