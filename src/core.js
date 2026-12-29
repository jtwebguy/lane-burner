/* Lane Burner core: track geometry, car physics, race rules and economy.
   No rendering here, so whole races can run headless in Node. */
(function (root) {
  'use strict';
  const LANE_W = 1.3, STEP = 0.25, EASE = 15, G = 9;
  const ZONE = [5, 25];          // lane-changer section, in units after the start line
  const BRIDGE_H = 1.35;

  // Corners are [x, z, radius]; hills are [edge, position along edge 0..1, width, height].
  const TRACKS = [
    { id: 'tatami', name: 'Tatami Oval', note: 'Four easy corners and one small bump.', laps: 3,
      prize: [150, 90, 50], rivals: [[0, 0.86], [0, 0.74]],
      pts: [[0, 0, 8], [52, 0, 8], [52, 24, 8], [0, 24, 8]], hills: [[2, 0.5, 15, 1.1]],
      floor: '#c9b478', sky: '#f3e6c4' },
    { id: 'rooftop', name: 'Rooftop Twist', note: 'A tight chicane that punishes full throttle.', laps: 3,
      prize: [240, 140, 80], rivals: [[1.2, 0.9], [0.9, 0.82]],
      pts: [[0, 0, 7], [58, 0, 8], [58, 32, 7], [37, 32, 6], [37, 16, 6], [19, 16, 6], [19, 32, 6], [0, 32, 6]],
      hills: [[0, 0.8, 13, 1.1]], floor: '#8fa3ad', sky: '#bfe0ee' },
    { id: 'harbor', name: 'Harbor Eight', note: 'A figure eight with a tall overpass.', laps: 3,
      prize: [360, 210, 120], rivals: [[2.4, 0.92], [2.1, 0.86]],
      pts: [[0, 0, 8], [66, 0, 8], [66, 26, 8], [41, 26, 8], [41, -26, 8], [0, -26, 8]],
      hills: [[3, 0.5, 34, 3.2], [4, 0.5, 13, 1.2]], floor: '#c77f5a', sky: '#ffd2a8' },
    { id: 'grandprix', name: 'Midnight Grand Prix', note: 'Long straights, big jumps, six linked bends.', laps: 3,
      prize: [600, 350, 200], rivals: [[3.9, 0.94], [3.5, 0.9]],
      pts: [[0, 0, 8], [84, 0, 9], [84, 42, 8], [61, 42, 6.5], [61, 17, 6.5], [41, 17, 6.5], [41, 42, 6.5], [20, 42, 6], [20, 21, 6], [0, 21, 6]],
      hills: [[0, 0.72, 17, 2], [1, 0.5, 19, 2.2]], floor: '#2b2f4a', sky: '#151831' }
  ];

  const PARTS = [
    { id: 'motor', name: 'Motor', effect: 'Top speed', base: 70 },
    { id: 'gears', name: 'Gears', effect: 'Acceleration', base: 55 },
    { id: 'tyres', name: 'Tyres', effect: 'Corner grip', base: 60 },
    { id: 'rollers', name: 'Guide rollers', effect: 'Grip, less corner drag', base: 50 },
    { id: 'damper', name: 'Mass damper', effect: 'Steady over jumps', base: 45 },
    { id: 'battery', name: 'Battery', effect: 'Turbo time', base: 50 }
  ];
  const MAX_LEVEL = 5;
  const cost = (part, level) => part.base * (level + 1);

  function stats(l) {
    return {
      top: 15 + l.motor * 2.2, accel: 7 + l.gears * 2,
      grip: 26 + l.tyres * 5 + l.rollers * 3, scrub: 0.09 - l.rollers * 0.012,
      stab: 34 + l.damper * 12, turbo: 1.5 + l.battery * 0.7
    };
  }
  const flat = n => ({ motor: n, gears: n, tyres: n, rollers: n, damper: n, battery: n });
  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

  function buildTrack(def) {
    const P = def.pts, n = P.length, V = [];
    for (let i = 0; i < n; i++) {
      const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n];
      const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const din = [(b[0] - a[0]) / l1, (b[1] - a[1]) / l1], dout = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2];
      const ang = Math.atan2(din[0] * dout[1] - din[1] * dout[0], din[0] * dout[0] + din[1] * dout[1]);
      V.push({ p: b, din, dout, ang, r: b[2], t: b[2] * Math.tan(Math.abs(ang) / 2), len: l2 });
    }
    const segs = [], edges = [];
    let s = 0;
    for (let i = 0; i < n; i++) {
      const v = V[i], w = V[(i + 1) % n], L = v.len - v.t - w.t;
      if (L < 0) throw new Error(def.id + ': edge ' + i + ' too short');
      edges.push([s, L]);
      segs.push({ s, L, x: v.p[0] + v.dout[0] * v.t, z: v.p[1] + v.dout[1] * v.t, h: Math.atan2(v.dout[1], v.dout[0]), k: 0 });
      s += L;
      const A = w.r * Math.abs(w.ang);
      segs.push({ s, L: A, x: w.p[0] - w.din[0] * w.t, z: w.p[1] - w.din[1] * w.t, h: Math.atan2(w.din[1], w.din[0]), k: Math.sign(w.ang) / w.r });
      s += A;
    }
    const len = s, N = Math.round(len / STEP), ds = len / N;
    const T = { def, len, N, ds, x: [], z: [], h: [], k: [], y: [], slope: [], crest: [] };
    let j = 0;
    for (let i = 0; i < N; i++) {
      const q = i * ds;
      while (j < segs.length - 1 && q >= segs[j].s + segs[j].L) j++;
      const g = segs[j], u = q - g.s, h = g.h + g.k * u;
      if (g.k) {
        T.x.push(g.x + (Math.sin(h) - Math.sin(g.h)) / g.k);
        T.z.push(g.z - (Math.cos(h) - Math.cos(g.h)) / g.k);
      } else { T.x.push(g.x + Math.cos(h) * u); T.z.push(g.z + Math.sin(h) * u); }
      T.h.push(h); T.k.push(g.k);
      let y = 0, sl = 0, cr = 0;
      for (const [e, f, w, H] of def.hills) {
        const d = q - (edges[e][0] + edges[e][1] * f), m = 2 * Math.PI / w;
        if (Math.abs(d) < w / 2) {
          y += H / 2 * (1 + Math.cos(m * d)); sl -= H / 2 * m * Math.sin(m * d);
          cr += Math.max(0, H / 2 * m * m * Math.cos(m * d));
        }
      }
      T.y.push(y); T.slope.push(sl); T.crest.push(cr);
    }
    return T;
  }

  // Lane ribbon: every lane slides one place over in the lane changer; the last crosses on a bridge.
  function ribbon(lane, s) {
    const a = (lane - 1) * LANE_W, b = ((lane + 1) % 3 - 1) * LANE_W;
    const u = (s - ZONE[0]) / (ZONE[1] - ZONE[0]);
    if (u <= 0) return [a, 0];
    if (u >= 1) return [b, 0];
    if (lane < 2) return [a + (b - a) * smooth(u), 0];
    return [a + (b - a) * smooth((u - 0.3) / 0.4), BRIDGE_H * smooth(u / 0.3) * smooth((1 - u) / 0.3)];
  }
  function at(T, s) {
    s = ((s % T.len) + T.len) % T.len;
    const f = s / T.ds, i = Math.floor(f) % T.N, j = (i + 1) % T.N, u = f - Math.floor(f);
    let dh = T.h[j] - T.h[i]; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    return { x: T.x[i] + (T.x[j] - T.x[i]) * u, z: T.z[i] + (T.z[j] - T.z[i]) * u,
      y: T.y[i] + (T.y[j] - T.y[i]) * u, h: T.h[i] + dh * u, k: T.k[i], slope: T.slope[i], crest: T.crest[i], s };
  }
  function laneAt(T, start, dist) {
    const lap = Math.floor(dist / T.len + 1e-9), s = Math.max(0, dist - lap * T.len);
    const r = ribbon((start + lap) % 3, s);
    return { off: r[0], lift: r[1] };
  }
  function point(T, start, dist) {
    const p = at(T, dist), l = laneAt(T, start, dist);
    return { x: p.x - Math.sin(p.h) * l.off, y: p.y + l.lift, z: p.z + Math.cos(p.h) * l.off };
  }

  function makeCar(name, lane, levels, skill, isPlayer) {
    const st = stats(levels);
    return { name, lane, st, skill, isPlayer, dist: 0, v: 0, wobble: 0, load: 0, turbo: st.turbo,
      boosting: false, out: 0, outs: 0, finish: 0, gas: false, wantTurbo: false };
  }
  // Highest wobble-free speed squared at a point on the track.
  function limit2(T, c, dist) {
    const p = at(T, dist), off = laneAt(T, c.lane, dist).off, k = Math.abs(p.k / (1 - p.k * off));
    return 1 / Math.max(k / c.st.grip, p.crest / c.st.stab, 1e-6);
  }
  // Fastest speed right now that still leaves room to slow for everything just ahead.
  function safeSpeed(T, c) {
    let v2 = 1e6;
    for (let d = 0; d < 30; d += 0.8) v2 = Math.min(v2, limit2(T, c, c.dist + d) + 2 * EASE * d * 0.8);
    return Math.sqrt(v2);
  }
  // Only lapping can put two cars in one lane; they pass through each other and the renderer fades one.
  function overlapping(R, a, b) {
    const L = R.T.len, g = (((b.dist - a.dist) % L) + L) % L;
    if (Math.min(g, L - g) > 2.2) return false;
    const p = laneAt(R.T, a.lane, a.dist), q = laneAt(R.T, b.lane, b.dist);
    return Math.abs(p.off - q.off) < 0.6 && Math.abs(p.lift - q.lift) < 0.6;
  }
  function drive(T, c) {
    const m = c.skill * c.skill;
    let ease = false, clear = true;
    for (let d = 0; d < 26; d += 0.8) {
      const lim = limit2(T, c, c.dist + d) * m, room = lim + 2 * EASE * d * 0.8;
      if (c.v * c.v > room) { ease = true; break; }
      if (d < 16 && lim < Math.pow(c.st.top * 1.2, 2)) clear = false;
    }
    c.gas = !ease; c.wantTurbo = !ease && clear && c.v > c.st.top * 0.6;
  }
  function stepCar(T, c, dt, events) {
    if (c.out > 0) {
      c.out -= dt; c.v = 0;
      if (c.out <= 0) { c.out = 0; c.wobble = 0; }
      return;
    }
    const p = at(T, c.dist), off = laneAt(T, c.lane, c.dist).off, bend = 1 - p.k * off, k = Math.abs(p.k / bend);
    c.boosting = c.gas && c.wantTurbo && c.turbo > 0;
    if (c.boosting) c.turbo = Math.max(0, c.turbo - dt);
    const top = c.st.top * (c.boosting ? 1.28 : 1), acc = c.st.accel * (c.boosting ? 1.7 : 1);
    let a = c.gas ? acc * (1 - c.v / top) * 1.6 : -EASE * Math.min(1, c.v / 4);
    a -= G * p.slope * 0.6 + c.v * c.v * k * c.st.scrub;
    c.v = Math.max(c.gas ? 0.5 : 0, c.v + a * dt);
    c.load = c.v * c.v * Math.max(k / c.st.grip, p.crest / c.st.stab);
    if (c.load > 1) c.wobble += (c.load - 1) * 5 * dt + 0.15 * dt; else c.wobble = Math.max(0, c.wobble - 1.4 * dt);
    if (c.wobble >= 1) {
      c.out = 2.4; c.outs++; c.outSpeed = c.v; c.wobble = 1; c.boosting = false;
      if (events) events.push({ type: 'out', car: c });
      return;
    }
    c.dist += c.v * dt / bend;
  }
  function makeRace(def, levels, playerSkill) {
    const T = buildTrack(def);
    const cars = [makeCar('You', 1, levels, playerSkill || 0.9, true),
      makeCar('Comet', 0, flat(def.rivals[0][0]), def.rivals[0][1]),
      makeCar('Biscuit', 2, flat(def.rivals[1][0]), def.rivals[1][1])];
    return { T, cars, time: 0, laps: def.laps, goal: def.laps * T.len };
  }
  function stepRace(R, dt, auto) {
    const ev = [];
    R.time += dt;
    for (const c of R.cars) {
      if (!c.isPlayer || auto || c.finish) drive(R.T, c);
      const was = c.dist;
      stepCar(R.T, c, dt, ev);
      if (!c.finish && c.dist >= R.goal) { c.finish = R.time; ev.push({ type: 'finish', car: c }); }
      else if (Math.floor(c.dist / R.T.len) > Math.floor(was / R.T.len)) ev.push({ type: 'lap', car: c });
    }
    return ev;
  }
  const order = R => R.cars.slice().sort((a, b) => (a.finish || 1e9) - (b.finish || 1e9) || b.dist - a.dist);
  const payout = (def, place, clean) => def.prize[place] + (clean ? Math.round(def.prize[0] * 0.2) : 0);

  const api = { LANE_W, ZONE, TRACKS, PARTS, MAX_LEVEL, cost, stats, flat, buildTrack, ribbon, at, laneAt, point, makeRace, stepRace, safeSpeed, overlapping, order, payout };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Core = api;
})(this);
