// Renders the itch.io cover and screenshots from the game itself: node art/make_art.js  (needs playwright)
const { chromium } = require('playwright'), path = require('path');
const page0 = 'file://' + path.join(__dirname, '..', 'index.html'), out = n => path.join(__dirname, n);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const c = await b.newPage({ viewport: { width: 630, height: 500 }, deviceScaleFactor: 2 });
  await c.goto(page0); await c.evaluate(() => document.fonts.ready);
  await c.evaluate(() => {
    const lin = g => g.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (!m.userData.l) { m.userData.l = 1; if (!m.vertexColors && !m.map) m.color.convertSRGBToLinear(); if (m.emissive) m.emissive.convertSRGBToLinear(); } });
    const T = Core.buildTrack(Core.TRACKS.find(t => t.id === 'cosmic')), w = World.buildWorld(T), s = new THREE.Scene(); lin(w.group);
    s.background = new THREE.Color('#17123c'); s.add(w.group, new THREE.HemisphereLight('#ffffff', '#7a74c0', 0.85));
    const sun = new THREE.DirectionalLight('#fff4e0', 1.15), q = T.segs.filter(g => g.R)[3]; sun.position.set(q.x - 16, 32, q.z + 22); sun.target.position.set(q.x, 0, q.z); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, far: 120 }); sun.shadow.normalBias = 0.03; s.add(sun, sun.target);
    for (const [col, lane, d] of [['#e5231b', 1, q.s + q.L + 3.6], ['#ffc916', 0, q.s + q.L * 0.52], ['#1f6bff', 2, q.s + q.L * 0.8]]) {
      const m = World.buildCar(col, Core.flat(5), Core.setup(3, 4, 3, 3)); lin(m.group); const p = Core.at(T, d), at = Core.point(T, lane, d);
      m.group.position.set(at.x, at.y, at.z); m.group.rotation.set(0, -p.h, p.th); if (p.R) m.group.rotateY(-Math.atan(p.twist)); s.add(m.group);
    }
    const cam = new THREE.PerspectiveCamera(46, 1.26, 0.1, 500); cam.position.set(q.x - 15.5, 3.3, q.z + 15); cam.lookAt(q.x - 2.7, 5.3, q.z + 1.2);
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(2); r.outputEncoding = THREE.sRGBEncoding; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setSize(630, 500);
    document.body.innerHTML = '<h1 style="position:fixed;left:26px;top:20px;font-size:83px;line-height:.93;text-shadow:5px 5px 0 #e5231b">Lane<br>Burner</h1>'; document.body.prepend(r.domElement); r.render(s, cam);
  });
  await c.waitForTimeout(500); await c.screenshot({ path: out('cover.png') });

  await c.close(); if (process.argv[2] === 'cover') return b.close();

  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(page0);
  const garage = () => p.evaluate(() => { Object.assign(LaneBurner.save, { lv: { motor: 3, gears: 2, tires: 3, rollers: 4, aero: 2, damper: 1, battery: 2 }, coins: 640, open: 7, track: 2, set: Core.setup(2, 4, 4, 2) }); LaneBurner.toGarage(); });
  await garage(); await p.waitForTimeout(1500); await p.screenshot({ path: out('shot-1-garage.png') });
  const race = async (id, dist, cam, file) => {
    await p.evaluate(id => { const s = LaneBurner.save; s.lv = Core.flat(5); s.set = Core.setup(2, 5, 4, 2); s.track = Core.TRACKS.findIndex(t => t.id === id); LaneBurner.startRace(); }, id);
    for (let i = 0; i < cam; i++) await p.click('#camBtn');
    await p.waitForFunction(() => LaneBurner.race.time > 0, null, { timeout: 90000 });
    await p.evaluate(d => { LaneBurner.letGo(); const R = LaneBurner.race; while (R.cars[0].dist < d) Core.stepRace(R, 1 / 240); document.getElementById('cue').style.visibility = 'hidden'; }, dist);
    await p.waitForTimeout(700); await p.screenshot({ path: out(file) });
    for (let i = cam; i % 4; i++) await p.click('#camBtn');
  };
  await race('cosmic', 455, 1, 'shot-2-loops.png');
  await race('junction', 300, 3, 'shot-3-junction.png');
  await race('toybox', 75, 0, 'shot-4-toybox.png');
  await p.evaluate(() => { document.getElementById('cue').style.visibility = ''; LaneBurner.save.track = 2; LaneBurner.startRace(); });
  await p.waitForFunction(() => LaneBurner.race.time > 0, null, { timeout: 90000 });
  await p.evaluate(() => { LaneBurner.letGo(); const R = LaneBurner.race; while (R.cars[0].dist < R.goal - 3) Core.stepRace(R, 1 / 240); });
  await p.waitForFunction(() => LaneBurner.race.cars[0].finish, null, { timeout: 90000 }); await p.waitForTimeout(8000);
  await p.screenshot({ path: out('shot-5-win.png') });
  await b.close();
})();
