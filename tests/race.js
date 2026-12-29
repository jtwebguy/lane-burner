// Headless races: node tests/race.js
const C = require('../src/core.js'), assert = require('assert');
function run(def, lv, skill) {
  const R = C.makeRace(def, C.flat(lv), skill);
  while (R.time < 240 && R.cars.some(c => !c.finish)) C.stepRace(R, 1 / 120, true);
  return R;
}
for (const def of C.TRACKS) {
  const T = C.buildTrack(def), e = C.at(T, T.len - 0.001), b = C.at(T, 0);
  assert(Math.hypot(e.x - b.x, e.z - b.z) < 0.05, def.id + ' does not close');
  console.log('\n' + def.name, 'length', T.len.toFixed(0));
  for (const lv of [0, 1, 2, 3, 4, 5]) {
    const R = run(def, lv, 0.92);
    assert(R.cars.every(c => c.finish), def.id + ' did not finish');
    console.log(' level', lv, R.cars.map(c => `${c.name} ${c.finish.toFixed(1)}s outs ${c.outs}`).join(' | '), '-> place', C.order(R).findIndex(c => c.isPlayer) + 1);
  }
}
// Full throttle must be punished somewhere
for (const def of C.TRACKS) {
  const R = run(def, 0, 9), c = R.cars[0];
  console.log('flat out', def.id, c.finish.toFixed(1), 'outs', c.outs);
}
