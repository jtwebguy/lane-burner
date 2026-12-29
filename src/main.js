/* Lane Burner: garage, race loop, cameras, HUD, sound and saves. */
{
  const $ = id => document.getElementById(id), T3 = THREE, C = Core, W = World;
  const PAINT = ['#e5231b', '#1f6bff', '#ffc916', '#12a05c', '#ff6a1a', '#8a35d6', '#20263c'];
  const KEY = 'lane-burner-1', still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fresh = () => ({ rules: 3, coins: 0, lv: C.flat(0), set: C.setup(3, 3, 3, 3), paint: PAINT[0], track: 0, open: 1, best: {}, form: {}, won: {}, mute: false });
  let save = fresh();
  const accept = o => {
    if (o && o.rules !== 3) { o.best = {}; o.rules = 3; } // race length and pace changed
    // Saves from the first version had tyres and hand-driven best times.
    if (o && o.lv && o.lv.aero === undefined) { o.lv.aero = o.lv.tyres || 0; delete o.lv.tyres; o.best = {}; }
    // Tires came later: fit a set that matches the rest of the car.
    if (o && o.lv && o.lv.tires === undefined) { const l = C.PARTS.filter(p => p.id !== 'tires').map(p => o.lv[p.id] || 0); o.lv.tires = Math.round(l.reduce((a, b) => a + b, 0) / l.length); }
    if (o && !(o.set && C.SETUP.every(q => o.set[q.id] >= 1 && o.set[q.id] <= 5))) o.set = C.setup(3, 3, 3, 3);
    if (o && o.lv && C.PARTS.every(p => o.lv[p.id] >= 0 && o.lv[p.id] <= C.MAX_LEVEL) && o.coins >= 0) save = Object.assign(fresh(), o); else return;
    // Tracks added later open straight away if the one before is already beaten.
    if (save.best.enduro < 83) save.won.enduro = 1;
    C.TRACKS.forEach((t, i) => { if (save.won[t.id] && i + 1 < C.TRACKS.length) save.open = Math.max(save.open, i + 2); });
  };
  try { accept(JSON.parse(localStorage.getItem(KEY))); } catch (e) { /* play without a save */ }
  accept(window.claude?.hot?.data?.save);
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private window */ } };
  window.claude?.hot?.snapshot?.(() => ({ save }));

  /* ---------- scene ---------- */
  const renderer = new T3.WebGLRenderer({ canvas: $('view'), antialias: true });
  renderer.outputEncoding = T3.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T3.PCFSoftShadowMap;
  // Colours are written as sRGB hex; r128 needs them linear before lighting.
  const linear = g => g.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (!m.userData.lin) { m.userData.lin = 1; if (!m.vertexColors && !m.map) m.color.convertSRGBToLinear(); if (m.emissive) m.emissive.convertSRGBToLinear(); } });
  const scene = new T3.Scene(), cam = new T3.PerspectiveCamera(52, 1, 0.1, 500);
  const hemi = new T3.HemisphereLight('#ffffff', '#8890b0', 0.7), sun = new T3.DirectionalLight('#ffffff', 1);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);
  const setSun = r => { const s = sun.shadow.camera; s.left = s.bottom = -r; s.right = s.top = r; s.near = 1; s.far = 120; s.updateProjectionMatrix(); };

  let mode = 'garage', race = null, world = null, bench = null, show = null, cars3 = [], camMode = 0, spin = 0.6;
  let count = 0, acc = 0, endWait = 0, falseStarts = 0, party = null, cueT = 0, last = 0, paused = false;
  const eye = new T3.Vector3(), look = new T3.Vector3(), ride = new T3.Vector3(0, 1, 0), tmp = new T3.Vector3();

  function size() {
    const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = w < h ? 66 : 52; cam.updateProjectionMatrix();
  }
  addEventListener('resize', size); size();

  function clearRace() {
    for (const c of cars3) { scene.remove(c.group, c.hand, c.smoke.group); W.dispose(c.group); W.dispose(c.smoke.group); W.dispose(c.hand); } cars3 = [];
    if (party) { scene.remove(party.group); W.dispose(party.group); party = null; }
    if (world) { scene.remove(world.group); W.dispose(world.group); world = null; }
    race = null;
  }
  function showCar() {
    if (show) { scene.remove(show.group); W.dispose(show.group); }
    show = W.buildCar(save.paint, save.lv, save.set); linear(show.group); show.group.position.y = 0.01; scene.add(show.group);
  }
  function toGarage() {
    clearRace(); mode = 'garage'; paused = false; engine(0, false);
    scene.background = new T3.Color('#1539c4'); scene.fog = null;
    if (!bench) { bench = W.buildBench(); linear(bench); } scene.add(bench); showCar();
    hemi.intensity = 0.75; sun.intensity = 1.1; sun.color.set('#ffffff'); sun.position.set(3, 6, 4); sun.target.position.set(0, 0, 0); setSun(3);
    $('hud').hidden = $('results').hidden = $('pause').hidden = true; $('garage').hidden = false; drawGarage();
  }

  /* ---------- garage ---------- */
  const thumbs = C.TRACKS.map(def => {
    const T = C.buildTrack(def), x0 = Math.min(...T.x), x1 = Math.max(...T.x), z0 = Math.min(...T.z), z1 = Math.max(...T.z), k = Math.min(56 / (x1 - x0), 38 / (z1 - z0));
    let d = ''; for (let i = 0; i < T.N; i += 5) d += (i ? 'L' : 'M') + (32 + (T.x[i] - (x0 + x1) / 2) * k).toFixed(1) + ' ' + (23 + (T.z[i] - (z0 + z1) / 2) * k).toFixed(1);
    return d + 'Z';
  });
  const secs = t => Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0');
  function drawGarage() {
    $('coins').textContent = save.coins;
    $('tracks').innerHTML = C.TRACKS.map((t, i) => {
      const open = t.free || i < save.open, best = save.best[t.id];
      return `<button class="track" data-i="${i}" aria-pressed="${open && i === save.track}" ${open ? '' : 'disabled'}><svg viewBox="0 0 64 46" aria-hidden="true"><path d="${thumbs[i]}"/></svg><span><strong>${t.name}</strong><small>${open ? (i === save.track ? t.note : '') : 'Win ' + C.TRACKS[i - 1].name + ' to unlock.'}</small><small><i class="coin"></i> ${t.prize} to win${best ? ', best ' + secs(best) : ''}</small></span></button>`;
    }).join('');
    $('parts').innerHTML = C.PARTS.map(p => {
      const l = save.lv[p.id], max = l >= C.MAX_LEVEL, c = C.cost(p, l);
      return `<div class="part"><div><strong>${p.name}</strong><small>${p.effect}</small><div class="pips" role="img" aria-label="Level ${l} of ${C.MAX_LEVEL}">${Array.from({ length: C.MAX_LEVEL }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div></div><button class="buy" data-p="${p.id}" aria-label="Upgrade ${p.name}, ${max ? 'maxed' : c + ' coins'}" ${max || c > save.coins ? 'disabled' : ''}>${max ? 'Maxed' : `<i class="coin"></i> ${c}`}</button></div>`;
    }).join('');
    $('setup').innerHTML = C.SETUP.map(q => `<div class="dial" role="group" aria-label="${q.name}, 1 ${q.low}, 5 ${q.high}"><strong>${q.name}</strong><div class="steps">${[1, 2, 3, 4, 5].map(n => `<button data-q="${q.id}" data-n="${n}" aria-pressed="${save.set[q.id] === n}">${n}</button>`).join('')}</div><div class="ends"><span>${q.low}</span><span>${q.high}</span></div></div>`).join('');
    const t = C.practice(C.TRACKS[save.track], save.lv, save.set);
    $('practice').innerHTML = `<p><b>Practice on ${C.TRACKS[save.track].name}:</b> top speed ${Math.round(t.top * 5)} km/h, ${t.charge < 0.3 || t.heat >= 1 ? 'but it will not reach the finish' : secs(t.time) + ' if it stays on'}.<br><b>Rivals:</b> ${C.rivals(C.TRACKS[save.track], save.lv, save.form[C.TRACKS[save.track].id] || 0).map(r => `${r.name} ${secs(r.time)}, level ${r.level.toFixed(1)}`).join('. ')}.</p>` + [['bend', 'Bends'], ['jump', 'Jumps'], ['lane', 'Lane changer'], ...(C.TRACKS[save.track].loops ? [['loop', 'Loops']] : [])].map(([k, n]) => {
      const p = t.peak[k], w = t.shake[k], fall = k === 'loop', i = w >= 1 ? 3 : w > 0.45 ? 2 : p > 0.9 ? 1 : 0;
      return `<div class="${['calm', 'shaky', 'risky', 'off'][i]}"><b>${n}</b><div class="bar"><i style="transform:scaleX(${Math.min(1, p < 1 ? p * 0.7 : 0.7 + w * 0.3)})"></i></div><em>${['Steady', 'Near the limit', 'Risky', fall ? 'Falls off' : 'Flies off'][i]}</em></div>`;
    }).join('') + ([['Motor heat', t.heat, t.heat >= 1 ? 3 : t.heat > 0.92 ? 2 : t.heat > 0.8 ? 1 : 0, ['Cool enough', 'Hot', 'Risky', 'Burns out']], ['Battery left', Math.max(0, t.charge), t.charge < 0.3 ? 3 : t.charge < 0.36 ? 2 : t.charge < 0.5 ? 1 : 0, ['Lasts', 'Low', 'Risky', 'Goes flat']]].filter(q => C.TRACKS[save.track].endurance || q[2]).map(([n, v, i, w]) => `<div class="${['calm', 'shaky', 'risky', 'off'][i]}"><b>${n}</b><div class="bar"><i style="transform:scaleX(${Math.min(1, v)})"></i></div><em>${w[i]}</em></div>`).join(''));
    $('practice').className = ['', 'four', 'long', 'six'][$('practice').children.length - 4];
    $('swatches').innerHTML = PAINT.map((c, i) => `<button data-c="${c}" aria-label="${['Red', 'Blue', 'Yellow', 'Green', 'Orange', 'Purple', 'Black'][i]} paint" aria-pressed="${c === save.paint}"><i style="background:${c}"></i></button>`).join('');
  }
  $('tracks').onclick = e => { const b = e.target.closest('.track'); if (b && !b.disabled) { save.track = +b.dataset.i; store(); drawGarage(); $('tracks').children[save.track].focus(); beep(520, 0.05); } };
  $('parts').onclick = e => {
    const b = e.target.closest('.buy'); if (!b || b.disabled) return;
    const p = C.PARTS.find(q => q.id === b.dataset.p), c = C.cost(p, save.lv[p.id]); if (c > save.coins || save.lv[p.id] >= C.MAX_LEVEL) return;
    save.coins -= c; save.lv[p.id]++; store(); drawGarage(); showCar(); spin += 0.5; beep(660, 0.07); beep(990, 0.12, 0.07);
    $('parts').querySelector(`[data-p=${p.id}]`).focus();
  };
  $('swatches').onclick = e => { const b = e.target.closest('button'); if (b) { save.paint = b.dataset.c; store(); drawGarage(); showCar(); $('swatches').querySelector(`[data-c="${save.paint}"]`).focus(); } };
  $('setup').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    save.set[b.dataset.q] = +b.dataset.n; store(); drawGarage(); showCar(); beep(420 + 60 * b.dataset.n, 0.05);
    $('setup').querySelector(`[data-q=${b.dataset.q}][data-n="${b.dataset.n}"]`).focus();
  };
  let sure = 0;
  $('resetBtn').onclick = e => {
    if (Date.now() - sure < 4000) { sure = 0; save = Object.assign(fresh(), { mute: save.mute }); store(); toGarage(); e.target.textContent = 'Start over'; }
    else { sure = Date.now(); e.target.textContent = 'Erase coins, parts and unlocks? Press again'; setTimeout(() => { if (sure) { sure = 0; e.target.textContent = 'Start over'; } }, 4000); }
  };
  $('goBtn').onclick = () => startRace();

  /* ---------- race ---------- */
  function startRace() {
    audio(); clearRace(); if (bench) scene.remove(bench); if (show) { scene.remove(show.group); W.dispose(show.group); show = null; }
    const def = C.TRACKS[save.track]; race = C.makeRace(def, save.lv, save.set, save.form[def.id] || 0);
    world = W.buildWorld(race.T); linear(world.group); scene.add(world.group);
    scene.background = new T3.Color(def.sky); scene.fog = new T3.Fog(scene.background.clone().convertSRGBToLinear(), 70, 210);
    hemi.intensity = world.look.amb; sun.intensity = world.look.power; sun.color.set(world.look.sun); setSun(26);
    const rival = PAINT.filter(c => c !== save.paint);
    race.cars.forEach((c, i) => {
      c.color = i ? rival[i === 1 ? 0 : 2] : save.paint;
      const m = W.buildCar(c.color, Object.fromEntries(Object.entries(c.levels).map(([k, v]) => [k, Math.min(5, Math.round(v))])), c.set); linear(m.group); scene.add(m.group); cars3.push(m); m.roll = 0; m.air = 0;
      m.smoke = W.buildSmoke(); linear(m.smoke.group); scene.add(m.smoke.group); m.hand = W.buildHand(c.color); linear(m.hand); scene.add(m.hand);
    });
    mode = 'race'; count = 4.2; acc = 0; endWait = 0; falseStarts = 0; race.cars[0].releaseAt = Infinity; $('letGo').hidden = false; $('letGo').classList.remove('now'); paused = false; cueT = 0; race.shown = -1;
    $('garage').hidden = $('results').hidden = $('pause').hidden = true; $('hud').hidden = false;
    $('bestLine').textContent = save.best[def.id] ? 'Best ' + secs(save.best[def.id]) : 'No best yet';
    mapBase(); placeCars(0); moveCam(1, true); hud(0); say('Hold...', 1); document.activeElement?.blur();
  }
  // Set the party up where the winner will roll to a stop.
  function celebrate(me) {
    const T = race.T, stop = me.dist + me.v * me.v / (2 * C.BRAKE), p = C.at(T, stop), L = C.laneAt(T, me.lane, stop), q = C.point(T, me.lane, stop);
    party = W.buildParty(me.color, -L.off, -q.y - 0.13, still); linear(party.group);
    party.t = 0; party.popped = false; party.group.position.set(q.x, q.y, q.z); party.group.rotation.y = -p.h; party.h = p.h; party.at = new T3.Vector3(q.x, q.y, q.z); scene.add(party.group); noise(0.3);
  }
  function runParty(dt) {
    if (!party) return;
    party.t += dt; party.update(party.t);
    if (!party.popped && party.t > party.group.userData.pop) { party.popped = true; beep(190, 0.09); noise(0.12); fizz(3.6); }
  }
  // The player's hand: opens on a press. Early means a restart, twice early means a one-second hold.
  function letGo() {
    if (mode !== 'race' || paused) return;
    if (party && party.t > 1.5) { endWait = 0.01; return; } // skip ahead to the prize money
    const me = race.cars[0]; if (me.releaseAt !== Infinity) return;
    if (count > 0) {
      if (count > 3) return;
      noise(0.2);
      if (falseStarts++) { me.releaseAt = 1; $('letGo').hidden = true; say('False start! Held 1 second', 1.6); count = Math.max(count, 1.8); race.shown = Math.ceil(count); }
      else { count = 4.8; race.shown = -1; say('False start! Try again', 1.8); }
      return;
    }
    me.releaseAt = race.time; $('letGo').hidden = true; beep(990, 0.06);
    say(me.releaseAt < 0.12 ? 'Perfect release!' : me.releaseAt.toFixed(2) + ' s release', 1);
  }
  $('letGo').onpointerdown = e => { e.preventDefault(); letGo(); }; $('letGo').onclick = letGo;
  $('view').addEventListener('pointerdown', letGo);
  const say = (t, s) => { cueT = s; $('cue').textContent = t; };
  function tick(dt) {
    if (count > 0) {
      count -= dt; const n = Math.ceil(count);
      if (n !== race.shown && n <= 3) { race.shown = n; if (n > 0) { say(String(n), 1.1); beep(440, 0.12); } else { say(race.cars[0].releaseAt === 1 ? 'Held...' : 'Let go!', 1); $('letGo').classList.add('now'); beep(880, 0.35); } }
      return;
    }
    acc += dt; const me = race.cars[0]; if (me.releaseAt === Infinity && cueT <= 0) say('Let go!', 0.5);
    while (acc >= 1 / 240) {
      acc -= 1 / 240;
      for (const e of C.stepRace(race, 1 / 240)) {
        if (e.type === 'out') { const w = e.car.why, stop = w === 'motor' || w === 'battery';
          if (e.car.isPlayer) { say({ motor: 'Motor burned out!', battery: 'Battery flat!', loop: 'Fell off the loop!' }[w] || 'Off the track!', 2.8); if (stop) beep(130, 0.6); else noise(0.35); endWait = stop ? 3.2 : 2.6; } else if (!endWait) say(e.car.name + (w === 'motor' ? ' burned out!' : ' is out!'), 1.3); }
        else if (e.car.isPlayer && e.type === 'lap') { if (Math.floor(me.dist / race.T.len) + 1 === race.laps) say('Final lap', 1.3); beep(700, 0.1); }
        else if (e.car.isPlayer && e.type === 'finish') { const won = C.order(race)[0] === me; endWait = won ? 6 : 2; if (won) celebrate(me); say(['1st place!', '2nd place', '3rd place'][C.order(race).indexOf(me)], 3); [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.18, i * 0.11)); }
      }
    }
    if (endWait > 0 && (endWait -= dt) <= 0) finish();
  }
  const WHY = {
    bend: 'It climbed out in a bend. Turn up the roller angle, or buy guide rollers.',
    jump: 'It never settled after a jump. Add wing or damper weight.',
    loop: 'Too slow at the top of a loop. Gear it lower, cut weight, or buy better motor and gears.',
    motor: 'The motor overheated. Gear it lower, lighten the damper, or buy better gears and bearings.',
    battery: 'It ran flat before the finish. Buy a better battery, or gear it lower.',
    lane: 'The lane changer threw it out. Turn up the roller angle or damper weight, or gear it lower.'
  };
  function finish() {
    // Let the others finish off screen so the result is final.
    while (!C.over(race)) C.stepRace(race, 1 / 240);
    const me = race.cars[0], def = race.T.def, ord = C.order(race), place = ord.indexOf(me), won = place === 0 && !me.out, pay = C.payout(def, won);
    const isBest = me.finish && (!save.best[def.id] || me.finish < save.best[def.id]), i = C.TRACKS.indexOf(def), unlock = won && save.open === i + 1 && i + 1 < C.TRACKS.length && !C.TRACKS[i + 1].free;
    save.form[def.id] = Math.max(0, Math.min(6, (save.form[def.id] || 0) + (won ? 1 : -1)));
    if (won) save.won[def.id] = 1;
    if (isBest) save.best[def.id] = me.finish; if (unlock) { save.open++; save.track = i + 1; } save.coins += pay; store();
    mode = 'done'; $('hud').hidden = true; $('results').hidden = false; $('again').dataset.i = i;
    $('results').classList.toggle('won', won); $('resTitle').textContent = me.out ? { motor: 'Motor burned out', battery: 'Battery flat', loop: 'Fell off the loop' }[me.why] || 'Off the track' : ['You won!', 'Second place', 'Third place'][place];
    $('resNote').textContent = me.out ? WHY[me.why] : unlock ? C.TRACKS[i + 1].name + ' is now open.' : place ? 'You need more speed: buy parts, or trade some grip for pace.' : isBest ? 'A new best time. The others are back at their benches.' : 'The others will be quicker next time.';
    $('resList').innerHTML = ord.map((c, k) => `<li class="${c === me ? 'me' : ''}"><span>${k + 1}</span><span>${c.name}</span><span>${c.finish ? secs(c.finish) : (c.why === 'motor' ? 'Burned out, lap ' : c.why === 'battery' ? 'Flat, lap ' : 'Off, lap ') + (Math.floor(c.dist / race.T.len) + 1)}</span></li>`).join('');
    $('resPay').innerHTML = `<dt>Your release</dt><dd>${me.releaseAt.toFixed(2)} s</dd><dt>${won ? 'Prize' : 'Prize, winner only'}</dt><dd>${pay}</dd><dt class="sum">You now have</dt><dd class="sum"><i class="coin"></i> ${save.coins}</dd>`;
    $('toGarage').textContent = won ? 'Spend it' : 'Garage'; $('toGarage').focus();
  }
  $('toGarage').onclick = toGarage;
  $('again').onclick = e => { save.track = +e.target.dataset.i; store(); startRace(); };
  const setPause = p => { if (mode !== 'race') return; paused = p; $('pause').hidden = !p; if (p) { engine(0, false); $('resume').focus(); } };
  $('pauseBtn').onclick = () => setPause(true); $('resume').onclick = () => { setPause(false); document.activeElement?.blur(); }; $('quit').onclick = toGarage;
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });

  /* ---------- placing cars and cameras ---------- */
  function placeCars(dt) {
    race.cars.forEach((c, i) => {
      const m = cars3[i], T = race.T, a = C.point(T, c.lane, c.dist - 0.45), b = C.point(T, c.lane, c.dist + 0.45), g = m.group;
      const p = C.at(T, c.dist), loop = p.R > 0, y = (a.y + b.y) / 2;
      const yaw = loop ? -p.h : -Math.atan2(b.z - a.z, b.x - a.x), pitch = loop ? p.th : Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z));
      const hop = c.out ? 0 : Math.max(0, p.crest > 0 || c.hop > 0.6 ? c.hop - 0.45 : 0) * 0.5; m.air += (Math.min(0.6, hop) - m.air) * Math.min(1, dt * 18);
      g.position.set((a.x + b.x) / 2, y + m.air, (a.z + b.z) / 2); g.rotation.set(0, yaw, pitch); if (loop && !c.out) g.rotateY(-Math.atan(p.twist));
      const lean = Math.max(-1, Math.min(1, p.k * c.v * c.v / c.st.guide)) * 0.1; m.roll += (lean - m.roll) * Math.min(1, dt * 16);
      m.body.rotation.x = m.roll + (still ? 0 : Math.sin(race.time * 46) * c.wobble * 0.16); g.visible = true;
      m.smoke.update(dt, g.position, c.why === 'motor' ? 1 : c.finish || c.out ? 0 : Math.max(0, (c.heat - 0.82) * 4));
      if (c.out && c.why !== 'motor' && c.why !== 'battery') {
        const t = Math.min(c.outT, 1.25); {
          const k = Math.sign(p.k) || 1, d = c.why === 'loop' ? 0 : c.outSpeed * 0.8 * t * (1 - t * 0.25);
          g.position.x += Math.cos(yaw) * d + Math.sin(p.h) * k * t * 2.6; g.position.z += -Math.sin(yaw) * d - Math.cos(p.h) * k * t * 2.6;
          g.position.y = Math.max(0.12, c.why === 'loop' ? y - 11 * t * t : y + 5.2 * t - 6.4 * t * t); g.rotation.x = Math.min(t, 1.1) * 8.55 * k; g.rotation.z = Math.max(0, 1 - t / 1.1) * Math.sin(t * 6);
        }
      }
      // Held just off the track until zero, then dropped with the motor already on.
      const gone = count > 0 ? -1 : race.time - c.releaseAt; g.position.y += gone < 0 ? 0.22 : Math.max(0, 0.22 - gone * 2.2);
      m.hand.visible = gone < 1; m.hand.rotation.y = yaw; m.hand.position.set(g.position.x, g.position.y, g.position.z);
      if (gone >= 0) { const b0 = C.point(T, c.lane, 0); m.hand.position.set(b0.x - Math.cos(yaw) * gone * 5, b0.y + 0.22 + gone * 6, b0.z + Math.sin(yaw) * gone * 5); }
      const turn = count <= 0 && gone < 0 ? 26 : c.out && !c.v ? (c.why === 'motor' || c.why === 'battery' ? 0 : 12 * Math.max(0, 1.5 - c.outT)) : c.v * C.PACE; for (const w of m.wheels) w.rotation.z -= turn * dt / w.userData.r;
      if (i) m.fade(C.overlapping(race, race.cars[0], c) ? 0.35 : 1);
    });
  }
  function moveCam(dt, snap) {
    const c = race.cars[0], T = race.T, g = cars3[0].group.position, p = C.point(T, c.lane, c.dist);
    const inLoop = C.at(T, c.dist).R || C.at(T, c.dist - 3.6).R, k = snap ? 1 : 1 - Math.exp(-dt * (inLoop && !c.out ? 40 : 17)); ride.set(0, 1, 0);
    if (camMode === 0) { const b = C.at(T, c.dist - 3.6), f = C.at(T, c.dist + 6); eye.set(b.x, Math.max(b.y, p.y) + 1.9, b.z); look.set((f.x + p.x) / 2, p.y + 0.5, (f.z + p.z) / 2);
      // Ride the loops from inside, like a roller coaster. With reduced motion, watch from the side instead.
      const n = C.at(T, c.dist);
      if (b.R || n.R) {
        if (still) { eye.set(p.x - Math.sin(n.h) * 13, 5, p.z + Math.cos(n.h) * 13); look.set(p.x, 4, p.z); }
        else { const q = C.point(T, c.lane, c.dist - 3.6); eye.set(q.x + b.ux * 2, q.y + b.uy * 2, q.z + b.uz * 2); look.set(p.x + n.ux * 0.9, p.y + n.uy * 0.9, p.z + n.uz * 0.9); ride.set(b.ux + n.ux, b.uy + n.uy, b.uz + n.uz).normalize(); }
      }
    }
    else if (camMode === 1) { eye.set(p.x - 2, p.y + 19, p.z + 13); look.set(p.x, p.y, p.z); }
    else if (camMode === 3) {
      // Straight down over the whole track, turned to fit tall screens.
      const w = innerWidth, h = innerHeight, tall = w < h, b = world.span, t = Math.tan((tall ? 33 : 26) * Math.PI / 180), long = b.x + 12, short = b.z + 12;
      const up = Math.max((tall ? long : short) / 2 / t / 0.78, (tall ? short : long) / 2 / t / (w / h) / 0.94);
      look.set(b.cx, 0, b.cz); eye.set(b.cx, up, b.cz);
    }
    else { let best = null, bd = 1e9; for (const s of world.spots) { const d = s.distanceToSquared(tmp.set(p.x, p.y, p.z)); if (d < bd) { bd = d; best = s; } } if (moveCam.spot !== best) { moveCam.spot = best; snap = true; } eye.copy(best); look.set(p.x, p.y + 0.3, p.z); }
    if (c.out && camMode === 0) { look.copy(g); ride.set(0, 1, 0); if (c.why === 'loop') { const n = C.at(T, c.dist); eye.set(g.x - Math.sin(n.h) * 9, 3.5, g.z + Math.cos(n.h) * 9); } }
    // After a win, swing round to the front of the car and drift slowly past the party.
    const show3 = party && party.t > 0.75, top = camMode === 3 && !show3;
    if (top) { if (innerWidth < innerHeight) cam.up.set(1, 0, 0); else cam.up.set(0, 0, -1); snap = true; } else cam.up.copy(show3 ? ride.set(0, 1, 0) : ride);
    scene.fog.far = top ? 2000 : 210; scene.fog.near = top ? 1000 : 70;
    if (show3) {
      const a = party.h + (still ? 0.35 : 0.6 - Math.min(party.t, 14) * 0.07), r = innerWidth < innerHeight ? 11 : 7.6;
      eye.set(party.at.x + Math.cos(a) * r, party.at.y + 2.7, party.at.z + Math.sin(a) * r); look.set(party.at.x, party.at.y + 1.35, party.at.z);
      if (!party.cut) { party.cut = true; snap = true; }
    }
    const q = camMode === 2 && snap ? 1 : k;
    cam.position.lerp(eye, q); moveCam.at = moveCam.at || new T3.Vector3(); moveCam.at.lerp(look, snap ? 1 : 1 - Math.exp(-dt * 24)); cam.lookAt(moveCam.at);
    // Widen the lens and rattle the camera as the car gets quicker.
    const rush = still || show3 || c.out || camMode === 2 ? 0 : Math.min(1, c.v / 26), fov = (innerWidth < innerHeight ? 66 : 52) + (camMode === 0 && !show3 ? rush * 24 : 0);
    cam.fov += (fov - cam.fov) * (snap ? 1 : 1 - Math.exp(-dt * 5)); cam.updateProjectionMatrix();
    if (camMode === 0 && rush > 0.3) { cam.position.y += (Math.random() - 0.5) * 0.035 * rush; cam.position.x += (Math.random() - 0.5) * 0.03 * rush; }
    sun.target.position.set(p.x, 0, p.z); sun.position.set(p.x + 16, 38, p.z + 14);
  }

  /* ---------- HUD ---------- */
  const mapC = $('map').getContext('2d'); let mapT = null, baseMap = null;
  function mapBase() {
    const T = race.T, x0 = Math.min(...T.x), x1 = Math.max(...T.x), z0 = Math.min(...T.z), z1 = Math.max(...T.z), k = Math.min(264 / (x1 - x0), 164 / (z1 - z0));
    mapT = (x, z) => [150 + (x - (x0 + x1) / 2) * k, 100 + (z - (z0 + z1) / 2) * k];
    baseMap = new Path2D(); for (let i = 0; i < T.N; i += 4) baseMap.lineTo(...mapT(T.x[i], T.z[i])); baseMap.closePath();
  }
  const bar = (id, v) => { $(id).firstElementChild.style.transform = `scaleX(${Math.max(0, Math.min(1, v))})`; };
  function hud(dt) {
    const me = race.cars[0], T = race.T, top = me.st.free * 1.05, place = C.order(race).indexOf(me);
    $('pos').textContent = ['1st', '2nd', '3rd'][place]; $('lap').textContent = `Lap ${Math.min(race.laps, Math.floor(me.dist / T.len) + 1)} of ${race.laps}`;
    $('clock').textContent = secs(me.finish || race.time); $('spd').textContent = Math.round(me.v * 5);
    bar('spdBar', me.v / top);
    bar('wobBar', me.wobble); bar('batBar', me.charge); bar('heatBar', me.heat); $('heat').classList.toggle('hot', me.heat > 0.85);
    if (cueT > 0) { cueT -= dt; if (cueT <= 0) { $('cue').textContent = ''; } } else if (me.heat > 0.93 && !me.out && !me.finish && race.time % 5 < 1) say('Motor is cooking', 0.6); else if (me.wobble > 0.4 && !me.out && !me.finish) say(me.wobble > 0.75 ? 'Hang on!' : 'Wobbling', 0.35);
    mapC.clearRect(0, 0, 300, 200); mapC.lineJoin = 'round'; mapC.strokeStyle = '#fff'; mapC.lineWidth = 11; mapC.stroke(baseMap); mapC.strokeStyle = '#5b74dd'; mapC.lineWidth = 6; mapC.stroke(baseMap);
    for (const c of race.cars.slice().reverse()) { const p = C.at(T, c.dist), [x, y] = mapT(p.x, p.z); mapC.beginPath(); mapC.arc(x, y, c.isPlayer ? 12 : 8, 0, 7); mapC.fillStyle = c.color; mapC.fill(); mapC.lineWidth = 3; mapC.strokeStyle = '#fff'; mapC.stroke(); }
    engine(me.out || me.finish ? 0 : count <= 0 && race.time < me.releaseAt ? 16 : me.v);
  }

  /* ---------- sound ---------- */
  let ac = null, eng = null, gain = null, master = null;
  function audio() {
    if (ac) { ac.resume?.(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = save.mute ? 0 : 0.5; master.connect(ac.destination);
      eng = ac.createOscillator(); eng.type = 'sawtooth'; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1900; gain = ac.createGain(); gain.gain.value = 0; eng.connect(f); f.connect(gain); gain.connect(master); eng.start();
    } catch (e) { ac = null; }
  }
  function engine(v) { if (!ac) return; const t = ac.currentTime; gain.gain.setTargetAtTime(v > 0.3 ? 0.055 : 0, t, 0.06); eng.frequency.setTargetAtTime(150 + v * 30, t, 0.05); }
  function beep(f, d, wait) { if (!ac) return; const t = ac.currentTime + (wait || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d); }
  function noise(d) { if (!ac) return; const b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length); const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = 0.3; s.buffer = b; s.connect(g); g.connect(master); s.start(); }
  function fizz(d) {
    if (!ac) return; const b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 1.6);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'highpass'; f.frequency.value = 3200; g.gain.value = 0.22; s.buffer = b; s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  const mute = m => { save.mute = m; store(); if (master) master.gain.value = m ? 0 : 0.5; $('muteBtn').textContent = m ? 'Sound off' : 'Sound on'; };
  mute(save.mute);

  /* ---------- input ---------- */
  const VIEWS = ['chase', 'high', 'trackside', 'top'];
  const nextCam = () => { camMode = (camMode + 1) % VIEWS.length; $('camBtn').textContent = 'Camera: ' + VIEWS[camMode]; moveCam.spot = null; if (race) moveCam(1, true); };
  $('camBtn').onclick = e => { nextCam(); e.currentTarget.blur(); }; $('muteBtn').onclick = e => { mute(!save.mute); e.currentTarget.blur(); };
  addEventListener('keydown', e => {
    if (mode !== 'race') return;
    if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { setPause(!paused); return; }
    if (paused) return;
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) letGo(); }
    else if (e.code === 'KeyC' && !e.repeat) nextCam(); else if (e.code === 'KeyM' && !e.repeat) mute(!save.mute);
  });
  addEventListener('pointerdown', audio, true);

  /* ---------- loop ---------- */
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (mode === 'garage') {
      if (!still) spin += dt * 0.45; show.group.rotation.y = spin; for (const w of show.wheels) w.rotation.z -= dt * 2;
      // Keep the car in the clear part of the screen: between the panels, or above them.
      const lens = innerWidth < innerHeight ? 66 : 52; if (cam.fov !== lens) cam.fov = lens;
      const w = innerWidth, h = innerHeight, wide = w > 1180, d = wide ? 4.3 * Math.max(1, 640 / (w - 720)) : 3.9;
      cam.setViewOffset(w, h, wide ? 10 : 0, wide ? 130 : h * (0.5 - Math.min(0.24, 170 / h)), w, h);
      cam.up.set(0, 1, 0); cam.position.set(0, d * 0.48, d * 0.9); cam.lookAt(0, 0.2, 0);
    } else if (race) {
      if (cam.view) cam.clearViewOffset();

      if (!paused) { if (mode === 'race') tick(dt); else for (let i = 0; i < 8; i++) C.stepRace(race, dt / 8); placeCars(dt); runParty(dt); moveCam(dt); if (mode === 'race') hud(dt); else engine(0, false); }
    }
    renderer.render(scene, cam);
  }
  window.LaneBurner = { get race() { return race; }, get save() { return save; }, toGarage, startRace, nextCam, letGo };
  toGarage(); requestAnimationFrame(frame);
}
