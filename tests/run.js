// Plays the game in a hidden browser and checks one feature.
//   node tests/run.js <set> <part> [width] [height]      e.g. node tests/run.js v52 HAP 1280 720
// A set is a file in tests/parts, named after the version it was written for; its parts are listed inside it.
// Pictures land in tests/out. TOUCH=1 plays as a tablet, QUICK=1 skips the slow bits (v49 and v52), SRC=<file> tests
// another copy of the game. It draws without a graphics card, so a run takes minutes. FAST=1 is much quicker: the game's
// clock runs as fast as the computer can (20 frames to the game second), and nothing is drawn except for pictures.
// NOPICS=1 as well leaves those out too. INTRO=1 has the opening film play when the run starts, as it does the first time;
// GMODE=free (or hardcore, dev) starts in that mode. The tests that need one of these get it by themselves (NEEDS).
// SAFE=top,right,bottom,left plays on a phone whose camera and home bar take up that much of the screen's edges.
// FIRST=1 is somebody who has never played: the page that offers the tutorial comes up. UA=iphone SCREEN=466x678 is that phone.
// PLAIN=1 does without the web fonts.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), fonts = require('./fonts');
const VENDOR = path.resolve(__dirname, '../node_modules/three');
const SRC = path.resolve(process.env.SRC || path.join(__dirname, '../sunfall-canyon.html'));
const PARTS = path.join(__dirname, 'parts', (process.argv[2] || 'v52') + '.js');
const part = process.argv[3] || 'HAP';
const NEEDS = { 'v24 CUT': { INTRO: '1' }, 'v24 SKIP': { INTRO: '1' }, v40: { GMODE: 'free' }, v35: { GMODE: 'dev' }, 'v35 NORMAL': {}, 'v35 TOUCH': { GMODE: 'dev', TOUCH: '1' }, 'v36-studio': { GMODE: 'dev' }, 'v36-studio TOUCH': { GMODE: 'dev', TOUCH: '1' }, 'v52 TOUCH': { TOUCH: '1' } }, needs = NEEDS[`${process.argv[2]} ${part}`] || NEEDS[process.argv[2]] || {};
for (const k in needs) process.env[k] ??= needs[k];
const W = +(process.argv[4] || 640), H = +(process.argv[5] || 360), SAFE = process.env.SAFE ? process.env.SAFE.split(',').map(Number) : null; if (SAFE) process.env.TOUCH ??= '1';
if (!fs.existsSync(VENDOR)) { console.error('three.js is missing: run "npm install" first'); process.exit(1); }
if (!fs.existsSync(PARTS)) { console.error('no such set: ' + PARTS); process.exit(1); }
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true }); process.chdir(OUT);
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.env.SOUND ? ['--autoplay-policy=no-user-gesture-required'] : [])] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: +(process.env.DPR || 1), hasTouch: !!process.env.TOUCH, isMobile: !!SAFE, ...(process.env.UA === 'iphone' ? { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.1 Mobile/15E148 Safari/604.1' } : {}), ...(process.env.SCREEN ? { screen: { width: +process.env.SCREEN.split('x')[0], height: +process.env.SCREEN.split('x')[1] } } : {}) });
  const edges = SAFE && await page.context().newCDPSession(page), safe = ([top, right, bottom, left]) => edges.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, right, bottom, left } }); if (SAFE) await safe(SAFE);
  page.setDefaultTimeout(600000);
  const logs = [];
  page.on('console', m => { if (!/GPU stall|ERR_FAILED/.test(m.text())) { logs.push(`[${m.type()}] ${m.text()}`); if (m.type() === 'error' || /CAVE/.test(m.text())) console.log('CONSOLE', m.text().slice(0, 300)); } });
  page.on('pageerror', e => { logs.push(`[pageerror] ${e.message}`); console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(0, 3).join(' | ')); });
  await page.addInitScript((m) => { try { if (!sessionStorage.getItem('booted')) { sessionStorage.setItem('booted', '1'); localStorage.clear(); localStorage.setItem('sunfall-intro', m.intro ? 'true' : 'false'); if (!m.first) localStorage.setItem('sunfall-tutorial', 'true'); if (!m.fresh) localStorage.setItem('sunfall-device', JSON.stringify({ label: 'Test rig', score: 60, tier: 3 })); if (m.set) localStorage.setItem('sunfall-settings', m.set); if (m.tryv) localStorage.setItem('sunfall-settings-try', m.tryv); if (m.mode) localStorage.setItem('sunfall-mode', JSON.stringify(m.mode)); }  } catch (e) {} }, { intro: !!process.env.INTRO, fresh: !!process.env.FRESH, first: !!process.env.FIRST, set: process.env.SET || '', tryv: process.env.TRYV || '', mode: process.env.GMODE || '' });
  // a stand-in for locking the mouse: in a hidden browser the real thing never stops moving the pointer back to the middle,
  // and the game hardly gets a turn
  await page.addInitScript(() => {
    let el = null; const tell = () => setTimeout(() => document.dispatchEvent(new Event('pointerlockchange')), 0);
    Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => el });
    Element.prototype.requestPointerLock = function () { if (el !== this) { el = this; tell(); } return Promise.resolve(); };
    Document.prototype.exitPointerLock = () => { if (el) { el = null; tell(); } };
  });
  const FAST = !!process.env.FAST;
  if (FAST) await page.addInitScript(() => {
    // one clock for everything: frames, timers and performance.now() move on 50 ms at a time, as soon as the last step is
    // done. It only moves while the test is waiting for something (__until), so nothing happens behind the test's back
    let T = 1000, id = 1; const frames = new Map(), timers = new Map(), mc = new MessageChannel(), later = window.setTimeout.bind(window);
    // nothing is drawn unless a picture is wanted
    const quick = () => { const t = window.__t, c = t.composer, draw = c.render.bind(c); window.__draw ||= 0; c.render = (dt) => { if (window.__draw > 0) { draw(dt); window.__draw--; } else { t.scene.updateMatrixWorld(); t.camera.updateMatrixWorld(); } }; };
    let quicked = false; window.__until = null; window.__busy = 0;
    const step = () => {
      if (!quicked && window.__t && window.__t.composer) { quicked = true; quick(); }
      if (!(window.__draw > 0) && ((quicked && !window.__until && !window.__busy) || (window.__hold && window.__hold()))) { later(step, 2); return; }   // (__hold: a test can stop the clock at a given moment)
      T += 50;
      for (const [k, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) if (t.at <= T && timers.has(k)) { if (t.every) t.at = T + Math.max(t.every, 1); else timers.delete(k); try { t.f(...t.a); } catch (e) { later(() => { throw e; }); } }
      const fs = [...frames.values()]; frames.clear(); for (const f of fs) { try { f(T); } catch (e) { later(() => { throw e; }); } }
      if (window.__until) window.__until();
      if (window.__t) mc.port2.postMessage(0); else later(step, 4);
    };
    mc.port1.onmessage = step; later(step, 4);
    performance.now = () => T;
    window.requestAnimationFrame = (f) => { frames.set(++id, f); return id; }; window.cancelAnimationFrame = (k) => frames.delete(k);
    window.setTimeout = (f, ms = 0, ...a) => { timers.set(++id, { f, at: T + (+ms || 0), a }); return id; }; window.clearTimeout = window.clearInterval = (k) => timers.delete(k);
    window.setInterval = (f, ms = 0, ...a) => { timers.set(++id, { f, at: T + (+ms || 0), every: +ms || 1, a }); return id; };
  });
  if (process.env.TOUCH) await page.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = (q) => (/pointer:\s*coarse|hover:\s*none/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q)); });
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    const m = url.match(/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\/(.*)$/);
    if (m) return route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(VENDOR, m[1])) });
    if (url.startsWith('http://local/')) {
      const src = fs.readFileSync(SRC, 'utf8').split(process.env.STUBRELOAD ? 'location.reload()' : '\u0000never\u0000').join('(console.error("RELOAD-CALLED " + (new Error().stack || "").split("\\n").slice(1, 5).join(" | ")), window.__reloads = (window.__reloads || 0) + 1)').replace('requestAnimationFrame(() => setTimeout(boot, 30));',
        'window.__t = { get CARGO(){return typeof CARGO === "undefined" ? null : CARGO}, heldItem, LIVERY, get TUT(){return typeof TUT === "undefined" ? null : TUT}, get DEVICE(){return DEVICE}, get FAVOR(){return typeof FAVOR === "undefined" ? null : FAVOR}, get LIFE(){return typeof LIFE === "undefined" ? null : LIFE}, get VOICE(){return typeof VOICE === "undefined" ? null : VOICE}, get CAST(){return typeof CAST === "undefined" ? null : CAST}, get HANDS(){return typeof HANDS === "undefined" ? null : HANDS}, get LIVE(){return typeof LIVE === "undefined" ? null : LIVE}, get PAINT(){return typeof PAINT === "undefined" ? null : PAINT}, get USE(){return typeof USE === "undefined" ? null : USE}, get PLAY(){return typeof PLAY === "undefined" ? null : PLAY}, get SHOW(){return typeof SHOW === "undefined" ? null : SHOW}, get SCOPE(){return typeof SCOPE === "undefined" ? null : SCOPE}, footLook, get CHAT(){return typeof CHAT === "undefined" ? null : CHAT}, get FOLKMESH(){return typeof FOLKMESH === "undefined" ? null : FOLKMESH}, get SPOT(){return typeof SPOT === "undefined" ? null : SPOT}, get AFTER(){return typeof AFTER === "undefined" ? null : AFTER}, toggleMute, get atmo(){return atmo}, STEPS, get GRAVITY(){return GRAVITY}, openQuiz, closeQuiz, QZ, get FINDER(){return typeof deviceFlow === "undefined" ? null : { deviceFlow, QZ_STEP }}, activeRings, MAG, upVal, RING_R, updateRings, getRing, release, archInnerTop, caveEnter, caveLeave, get hemi(){return hemi}, flashlight, getOut, get MODE_INFO2(){return MODE_INFO}, DENTS, checkCollisions, chunks, PROPS, mulberry32, FPBODY, footGround, UPVIS, lvOf, UPGRADES, renderShop, UW, footUpdate, admin, shield, P, pilot, foot, site, MS, MISSIONS, world, bank, run, BODY, STATIONS, SOLAR, SP, camera, lookSmooth, prevShipPos, THREE, vel, vc, pathHeading, landOn, enterSpace, interact, completeMission, hyperJump, setRegion, hullDmg, heightAt, meshY, GEAR, RIG, makeItem, Sound, buildSite, footGround, enterSpace, setRegion, landOn, addHullDamage, ship, scene, pathX, keys, ACTIVE, get SITE(){return SITE}, get TH(){return TH}, get state(){return state}, set state(v){ state = v; }, get time(){return time}, set time(v){time=v}, get prompt(){ return promptNow && promptNow.text }, CUT, DEV, TOWN, switchMode, get MODE(){return MODE}, MODE_INFO, playFromMenu, crash, store, get best(){return best}, togglePause, pathX, GEAR_H, activePillars, activeArches, TOWNX: TOWN, FAIL, AF, get EMG(){return EMG}, sparks, smoke, DITCH, dust, trailL, trailR, water, ripples, SET, SETTINGS, VIEW, renderer, composer, OQ, NZ, NU_IN, sunLight, get renderPR(){return renderPR}, get pixelRatio(){return pixelRatio}, HAB, EGR, SUIT, suitV, PILOT, setCanopy, edgeLights, EDGE_TEAL, EDGE_RED, EDGE_GREEN, EDGE_WHITE, get headHidden(){return headHidden}, renderPass, dock, undock, beginDocking, get DOCK(){return DOCK}, set DOCK(v){DOCK=v}, STATION, getOut, board, get jumpHeld(){return jumpHeld}, set jumpHeld(v){jumpHeld=v}, renderSuit, buySuit, finalPass, GEAR_H, shipSolar, world, makeItem, makeNode, PROPS, FISH, BIG, RIG, FPBODY, buildStationModel, dockSeq, beam, RING_REACH, BEAM_BEHIND, layBeam, pilot, STATIONS, STATION, siteGroup, emgGroup, space, atmo, COVER, NODE_LOOK, BODY, MISSIONS, mulberry32, DUSK, SUN, SUN0, skyMat, cloudMat, get duskNow(){return duskNow}, get chunkHold(){return chunkHold}, get reentryT(){return reentryT}, get shake(){return shake}, get atmoEnv(){return atmoEnv}, get headHidden2(){return headHidden}, DETAIL, TU, terrainMat, get DET_PERIOD(){return DET_PERIOD}, HAPTIC, KIT, buyGear, renderGear, gearV, get detUI(){return detUI}, toggleHelmet, airHere, needsRepair, progressOf, popup }; requestAnimationFrame(() => setTimeout(boot, 30));').replace('home: HOME, ET };', 'home: HOME, ET, get ladder() { return ladder; } };').replace('get mode() { return mode; }, models,', 'get mode() { return mode; }, models, model,').replace('function placeStation(kind, dist) {', 'window.__stn = () => { if (!STN.g) buildStation(); return STN; };\n  function placeStation(kind, dist) {').replace('  function geoFor(kind) {\n    if (kind === 0)', '  window.__fishGeo = (k) => geoFor(k); window.__fishMat = (k) => matFor(k);\n  function geoFor(kind) {\n    if (kind === 0)');
      return route.fulfill({ status: 200, contentType: 'text/html', body: src });
    }
    if (await fonts.serve(route)) return;
    return route.abort();
  });
  if (FAST) {   // waiting lets the page's own clock run until what is waited for has come true, checked after every frame
    const run = page.evaluate.bind(page), gone = (e) => /context was destroyed|navigation/i.test(e.message), nap = (ms) => new Promise((q) => setTimeout(q, ms));
    page.waitForFunction = async (fn, a, o = {}) => {
      const end = Date.now() + (o.timeout || 600000);
      for (let timer; ;) {
        const r = await Promise.race([run(([src, a]) => new Promise((ok, no) => { const f = (0, eval)(`(${src})`); const look = () => { try { const r = f(a); if (r) { window.__until = null; ok({ r: typeof r === 'object' ? true : r }); } } catch (e) { window.__until = null; no(e); } }; window.__until = look; look(); }), [String(fn), a]).catch(async (e) => { if (!gone(e)) throw e; await nap(50); return null; }), new Promise((_, no) => { timer = setTimeout(() => no(new Error('waited too long for ' + String(fn).slice(0, 120))), end - Date.now()); })]).finally(() => clearTimeout(timer));
        if (r) return r.r;
      }
    };
    // a script that takes its time (frames, timers) has the clock running until it is done
    page.evaluate = (fn, a) => run(([src, a]) => { const r = (0, eval)(`(${src})`)(a); if (r && typeof r.then === 'function') { window.__busy++; return r.finally(() => { window.__busy--; }); } return r; }, [String(fn), a]);
    page.waitForTimeout = (ms) => page.evaluate((ms) => new Promise((q) => setTimeout(q, ms)), ms);
    // waiting for the page to load itself again: its clock has to run for that as well
    const nav = page.waitForNavigation.bind(page), going = () => run(() => { window.__busy++; }).catch(() => {});
    page.waitForNavigation = (o) => { const p = nav(o); going(); return p; };
    page.waitForSelector = (sel) => page.waitForFunction((sel) => { const e = document.querySelector(sel); return !!e && e.getClientRects().length > 0; }, sel);
    const pic = page.screenshot.bind(page);
    let first = true;   // the browser gives nothing back for the very first picture it is asked for, so that one is thrown away
    if (process.env.NOPICS) page.screenshot = async () => {}; else {
    page.screenshot = async (o) => { for (;;) { await run(() => { window.__draw = 3; }); while (await run(() => window.__draw > 0)) await nap(30); await nap(150); if (!first) return pic(o); first = false; await pic(); } };
    }
    // a click: the button has to be there, switched on and in front of everything else, as it would for a mouse
    page.click = async (sel) => { await page.waitForFunction((sel) => { const e = document.querySelector(sel); if (!e || e.disabled) return false; const top = (block) => { e.scrollIntoView({ block }); const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!t && (t === e || e.contains(t) || t.contains(e)); }; return top('nearest') || top('center'); }, sel); await run((sel) => document.querySelector(sel).click(), sel); };
  }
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
  await page.goto('http://local/index.html'); if ((await fonts.ready(page)) < 6) console.log('NOTE: without the web fonts, so words are not as wide as they really are');
  await page.evaluate(() => { const cv = document.querySelector('canvas'); cv.addEventListener('webglcontextlost', () => console.error('CONTEXT-LOST')); cv.addEventListener('webglcontextrestored', () => console.error('CONTEXT-RESTORED')); });
  await page.waitForFunction(() => !!window.__t && !document.getElementById('play').disabled);
  await require(PARTS)(page, { info, gwait, part, W, H, logs, approach, SAFE, safe });
  if (process.env.ALLLOGS) { const seen = new Map(); for (const l of logs) seen.set(l.slice(0, 220), (seen.get(l.slice(0, 220)) || 0) + 1); for (const [l, n] of seen) console.log('LOG', n + 'x', l); }
  console.log('ERRORS', logs.filter((l) => /\[error\]|\[pageerror\]/.test(l)).length, JSON.stringify(logs.filter((l) => /\[error\]|\[pageerror\]/.test(l)).slice(0, 5)));
  await browser.close();
})();
