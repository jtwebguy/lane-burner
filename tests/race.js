// Headless races: node tests/race.js
// For each track and part level: how the neutral setup does, and the best setup there is.
const C = require('../src/core.js'), assert = require('assert');
function run(def, lv, set, wins) {
  const R = C.makeRace(def, lv, set, wins);
  while (!C.over(R) && R.time < 600) C.stepRace(R, 1 / 240);
  assert(C.over(R), def.id + ' never ended');
  return R;
}
function record(def, lv, set, n, wins) {
  let win = 0, out = 0, rival = 0;
  for (let i = 0; i < n; i++) { const R = run(def, lv, set, wins); win += C.order(R)[0].isPlayer && !R.cars[0].out; out += R.cars[0].out; rival += R.cars[1].out + R.cars[2].out; }
  return `wins ${(win / n * 100).toFixed(0)}% off ${(out / n * 100).toFixed(0)}% rivals off ${(rival / n / 2 * 100).toFixed(0)}%`;
}
const pct = (o, q) => (q ? `heat ${Math.round(q.heat * 100)} battery ${Math.round(q.charge * 100)} ` : '') + Object.entries(o).map(([k, v]) => k + ' ' + Math.round(v * 100)).join(' ');
const only = process.argv[2];
for (const def of C.TRACKS) {
  if (only && def.id !== only) continue;
  const T = C.buildTrack(def), e = C.at(T, T.len - 0.001), b = C.at(T, 0);
  assert(Math.hypot(e.x - b.x, e.z - b.z) < 0.05, def.id + ' does not close');
  // Stretches that cross must be stacked, never touching.
  for (let i = 0; i < T.N; i += 2) for (let j = i + 60; j < T.N - (i < 60 ? 60 - i : 0); j += 2)
    if (Math.hypot(T.x[i] - T.x[j], T.z[i] - T.z[j]) < 4.4 && !T.R[i] && !T.R[j]) assert(Math.abs(T.y[i] - T.y[j]) > 1.6, `${def.id} collides near ${T.x[i].toFixed(0)},${T.z[i].toFixed(0)}`);
  console.log('\n' + def.name, 'rivals', def.rivals.map(r => { const p = C.practice(def, C.flat(r[0]), C.setup(...r[1])); return p.time.toFixed(1) + 's ' + pct(p.peak, p); }).join(' | '));
  for (const l of [0, 1, 2, 3, 4, 5]) {
    const lv = C.flat(l), mid = C.setup(3, 3, 3, 3), p = C.practice(def, lv, mid);
    let best = null;
    for (let i = 0; i < 625; i++) { const s = C.setup(1 + i % 5, 1 + (i / 5 | 0) % 5, 1 + (i / 25 | 0) % 5, 1 + (i / 125 | 0)), q = C.practice(def, lv, s); if (Math.max(...Object.values(q.peak)) < 1.02 && q.heat < 0.97 && q.charge > 0.33 && (!best || q.time < best.q.time)) best = { s, q }; }
    console.log(` L${l} neutral ${p.time.toFixed(1)}s ${pct(p.peak, p)} ${record(def, lv, mid, 20)}`);
    if (best) console.log(`    best ${Object.values(best.s).join('')} ${best.q.time.toFixed(1)}s ${pct(best.q.peak, best.q)} ${record(def, lv, best.s, 20)}`); else console.log('    no safe setup');
    if (l > 2) for (const w of [0, 2, 4, 6]) console.log(`    form ${w}, rivals ${C.rivals(def, lv, w).map(r => r.level.toFixed(1) + ' ' + r.time.toFixed(1) + 's').join(' ')}: neutral ${record(def, lv, mid, 30, w)}` + (best ? ` | best ${record(def, lv, best.s, 30, w)}` : ''));
  }
}

// Speed without guides should end in the scenery.
for (const def of C.TRACKS) { const lv = Object.assign(C.flat(1), { motor: 4 }); console.log('motor only', def.id, record(def, lv, C.setup(4, 2, 3, 2), 20), pct(C.practice(def, lv, C.setup(4, 2, 3, 2)).peak)); }
// What one part is worth: seconds gained by raising it two levels on an otherwise level-2 car.
for (const def of C.TRACKS) { const t = l => C.practice(def, l, C.setup(2, 3, 4, 3)).time, base = t(C.flat(2)); console.log('worth', def.id, C.PARTS.map(p => p.id + ' ' + (base - t(Object.assign(C.flat(2), { [p.id]: 4 }))).toFixed(2)).join('  ')); }
