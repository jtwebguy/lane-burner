/* Lane Burner core: track geometry, car physics, race rules and economy.
   No rendering here, so whole races can run headless in Node. */
(function (root) {
  'use strict';
  const LANE_W = 1.3, STEP = 0.25, G = 9;
  const PACE = 2.3;              // physics seconds per real second: small cars look fast
  const ZONE = [5, 25];          // lane-changer section, in units after the start line
  const BRIDGE_H = 1.35;

  const LOOP_G = 86;             // pull a loop has to beat at the top
  const BRAKE = 20;              // how hard finishers slow down
  // Rival cars: part level, then setup as [gear, wing, bite, weight].
  const RIVALS = {
    tatami: [[0, [2, 3, 4, 3]], [0, [1, 4, 4, 4]]],
    rooftop: [[1, [2, 4, 5, 3]], [1, [1, 5, 5, 4]]],
    harbor: [[2, [4, 3, 4, 5]], [2, [2, 3, 4, 4]]],
    grandprix: [[4, [3, 4, 4, 3]], [4, [2, 5, 5, 4]]],
    enduro: [[5, [1, 5, 5, 5]], [4, [2, 4, 4, 3]]],
    toybox: [[4.6, [1, 5, 5, 5]], [4, [1, 5, 5, 5]]],
    cosmic: [[4.8, [2, 5, 5, 3]], [4.65, [1, 5, 5, 2]]],
    shop: [[1, [2, 4, 4, 3]], [0.7, [2, 4, 4, 3]]],
    junction: [[2, [1, 5, 5, 4]], [1.7, [1, 5, 5, 4]]]
  };
  // Corners are [x, z, radius]; hills are [edge, position along edge 0..1, width, height].
  const TRACKS = [
    { id: 'tatami', name: 'Tatami Oval', note: 'Four easy corners and one small bump.', laps: 6,
      prize: 180, rivals: RIVALS.tatami,
      pts: [[0, 0, 8], [52, 0, 8], [52, 24, 8], [0, 24, 8]], hills: [[2, 0.5, 15, 1.1]],
      floor: '#c9b478', sky: '#f3e6c4' },
    { id: 'rooftop', name: 'Rooftop Twist', note: 'Tight linked bends that test the guide rollers.', laps: 6,
      prize: 280, rivals: RIVALS.rooftop,
      pts: [[0, 0, 7], [58, 0, 8], [58, 32, 7], [37, 32, 6], [37, 16, 6], [19, 16, 6], [19, 32, 6], [0, 32, 6]],
      hills: [[0, 0.8, 13, 1.1]], floor: '#8fa3ad', sky: '#bfe0ee' },
    { id: 'harbor', name: 'Harbor Eight', note: 'A figure eight with a tall overpass and a sharp jump.', laps: 6,
      prize: 420, rivals: RIVALS.harbor,
      pts: [[0, 0, 8], [66, 0, 8], [66, 26, 8], [41, 26, 8], [41, -26, 8], [0, -26, 8]],
      hills: [[3, 0.5, 34, 3.2], [4, 0.5, 13, 1.2]], floor: '#c77f5a', sky: '#ffd2a8' },
    { id: 'grandprix', name: 'Midnight Grand Prix', note: 'Long straights, big jumps, six linked bends.', laps: 6,
      prize: 700, rivals: RIVALS.grandprix,
      pts: [[0, 0, 8], [84, 0, 9], [84, 42, 8], [61, 42, 6.5], [61, 17, 6.5], [41, 17, 6.5], [41, 42, 6.5], [20, 42, 6], [20, 21, 6], [0, 21, 6]],
      hills: [[0, 0.72, 17, 2], [1, 0.5, 19, 2.2]], floor: '#2b2f4a', sky: '#151831' },
    { id: 'enduro', name: 'Workshop Enduro', note: 'Nine long laps. Batteries run flat and hot motors burn out.', laps: 9, endurance: true,
      prize: 1200, rivals: RIVALS.enduro,
      pts: [[0, 0, 9], [110, 0, 10], [110, 30, 8], [80, 30, 7], [80, 54, 7], [110, 54, 8], [110, 80, 10], [52, 80, 8], [52, 50, 7], [30, 50, 7], [30, 80, 8], [0, 80, 9]],
      hills: [[0, 0.62, 22, 1.8], [6, 0.5, 18, 1.4], [11, 0.5, 24, 2.2]], floor: '#1f6b57', sky: '#dfe9e2' },
    { id: 'toybox', name: 'Toybox Mayhem', note: 'Hairpins, a chicane, a flyover and six jumps. Hang on.', laps: 6,
      prize: 1500, rivals: RIVALS.toybox,
      pts: [[-16, 0, 7], [60, 0, 6], [72, 18, 5], [52, 30, 5], [72, 44, 5], [52, 58, 6], [30, 58, 5], [30, 36, 5], [14, 36, 5], [14, 58, 5], [-6, 58, 6], [-20, 40, 6], [-20, 18, 6], [34, 18, 6], [34, -20, 7], [-16, -20, 7]],
      hills: [[0, 0.86, 13, 1.5], [12, 0.2, 12, 1.3], [12, 0.5, 12, 1.3], [12, 0.8, 12, 1.1], [13, 0.48, 25, 3.4], [14, 0.32, 13, 1.5], [14, 0.7, 12, 1.3]], floor: '#7a4bb0', sky: '#ffd9ea' },
    // Loops are [edge, position 0..1, radius, sideways shift]. The next corner already includes the shift.
    { id: 'cosmic', name: 'Cosmic Tangle', note: 'Five upside-down loops, four overpasses and the tightest bends of all.', laps: 3,
      prize: 2500, rivals: RIVALS.cosmic,
      pts: [[-34, 0, 6], [94, 4.8, 5], [94, 26, 4.8], [77, 26, 4.8], [77, -18, 4.8], [60, -18, 4.8], [60, 26, 4.8], [43, 26, 4.8], [43, -18, 4.8], [26, -18, 4.8], [26, 42, 4.8], [104, 42, 5], [104, 62, 5], [-34, 62, 6]],
      loops: [[0, 0.36, 4.4, 4.8], [10, 0.3, 4.6, 4.8], [10, 0.66, 4.6, -4.8], [12, 0.26, 5, -4.8], [12, 0.62, 5, 4.8]],
      hills: [[3, 0.48, 30, 3.3], [5, 0.52, 30, 3.3], [7, 0.48, 30, 3.3], [9, 0.4, 30, 3.3], [12, 0.44, 13, 1.5], [12, 0.84, 14, 1.6], [13, 0.5, 14, 1.5]], floor: '#1c1a3a', sky: '#120f2b' },
    // Modelled on a photo of a real shop-floor layout. Decks are raised stretches: ramp up from [edge, position]
    // over a length, then ramp down from [edge, position] over a length, at a height. Sections change the plastic colour.
    { id: 'shop', name: 'Shop Floor Classic', note: 'A real club layout: dive three times under its raised oval, then ride over the top.', laps: 3, free: true,
      prize: 500, rivals: RIVALS.shop,
      pts: [[-30, -56, 7], [-30, 25, 8], [-4, 25, 7], [-4.8, 12, 9], [-1.6, 4, 9], [-4.8, -4, 9], [-3.2, -26, 8], [18, -26, 8], [18, 32, 9], [7, 32, 12], [-3, 34, 12], [-15, 34, 8], [-15, -14, 9], [6, -14, 8], [6, 21, 7], [46, 21, 9], [46, 2, 9], [31, -14, 9], [31, -62, 8], [14, -62, 7], [14, -39, 6.5], [-9, -39, 6.5], [-9, -56, 6.5]],
      hills: [[17, 0.36, 13, 1.4]],
      decks: [[7, 0.3, 13, 13, 0.1, 14, 3.2], [19, 0.1, 9, 21, 0.4, 9, 1.4]],
      sections: [[0, 0, 'blue'], [0, 0.42, 'red'], [0, 0.6, 'blue'], [0, 0.86, 'red'], [2, 0.9, 'white'], [5, 0.75, 'blue'], [7, 0.3, 'red'], [8, 0.9, 'white'], [10, 0.6, 'red'], [13, 0.4, 'blue'], [17, 0.12, 'red'], [17, 0.8, 'orange'], [17, 0.92, 'blue'], [19, 0.3, 'orange'], [19, 0.8, 'red'], [20, 0, 'blue'], [21, 0.2, 'orange'], [21, 0.8, 'red'], [22, 0.6, 'blue']],
      floor: '#a9aaa6', sky: '#e4e7e6' },
    // Also from a photo: an event track with a raised spine and loops stacked either side of it.
    { id: 'junction', name: 'Spaghetti Junction', note: 'A real event layout: tight stacked loops, six passes under a raised spine.', laps: 3, free: true,
      prize: 2000, rivals: RIVALS.junction,
      pts: [[31, 27, 6], [-9, 27, 5.5], [-19, 15, 5.5], [-19, -17, 5.2], [-8, -28, 5.2], [-8, -37, 5], [-19, -37.5, 5.5], [-26, -30, 6], [-26, 21, 5.5], [-12, 21, 5.2], [-12, -62, 5.2], [19, -62, 5.4], [19, -50, 5.4], [-1, -50, 5.2], [-1, -33, 5.2], [19, -33, 5.3], [19, -44, 5.3], [-6, -44, 5.2], [-6, -56, 5.4], [8, -56, 5.4], [8, -19, 8], [11, -10, 8], [11, 15, 6], [-3, 15, 6], [-3, 2, 5.6], [23, 2, 5.6], [23, -19, 5.6], [-4, -19, 5.2], [-4, -8.5, 5.2], [31, -8.5, 5.4]],
      zone: [2, 0.4, 16],
      hills: [[7, 0.5, 13, 1.1]],
      // Three levels: floor, loops on boxes, and the spine on top.
      decks: [[0, 0.55, 12, 2, 0, 10, 2.5], [2, 0.96, 10, 5, 0.9, 11, 2.5], [14, 0.95, 14, 21, 0.2, 26, 2.5], [17, 0.3, 20, 21, 0.2, 26, 2.5], [24, 0.7, 12, 26, 0.85, 14, 2.5]],
      sections: 'kit', orange: [26, 0.35],
      floor: '#33363a', sky: '#dcd8cf' }
  ];

  const PARTS = [
    { id: 'motor', name: 'Motor', effect: 'Top speed', base: 70 },
    { id: 'gears', name: 'Gears and bearings', effect: 'Launch and pull, less friction', base: 55 },
    { id: 'tires', name: 'Tires', effect: 'Launch grip, holds speed in bends', base: 55 },
    { id: 'rollers', name: 'Guide rollers', effect: 'Holds bends, slides along the wall', base: 60 },
    { id: 'aero', name: 'Aero kit', effect: 'Less drag, more downforce', base: 60 },
    { id: 'damper', name: 'Mass damper', effect: 'Settles the car after jumps', base: 45 },
    { id: 'battery', name: 'Battery', effect: 'Keeps its power to the last lap', base: 40 }
  ];
  const MAX_LEVEL = 5;
  const cost = (part, level) => part.base * (level + 1);
  // Free to change before every race, 1 to 5. Each one gives something and takes something.
  const SETUP = [
    { id: 'gear', name: 'Gear ratio', low: 'Quick launch', high: 'Top speed' },
    { id: 'wing', name: 'Wing angle', low: 'Less drag', high: 'More downforce' },
    { id: 'bite', name: 'Roller angle', low: 'Rolls free', high: 'Grips the wall' },
    { id: 'weight', name: 'Damper weight', low: 'Light', high: 'Steady jumps' }
  ];
  const setup = (g, w, b, d) => ({ gear: g, wing: w, bite: b, weight: d });

  function stats(l, s) {
    const heavy = 1 + s.weight * 0.025, g = s.gear - 3;
    return {
      free: (17 + l.motor * 2.4) * (1 + g * 0.05),                      // speed the motor would reach unloaded
      pull: (14 + l.motor * 0.9 + l.gears * 2.2) / (1 + g * 0.17) / heavy, // push from standstill
      roll: 1.05 - l.gears * 0.03 - l.tires * 0.115,
      traction: 7.5 + l.tires * 4.4,                                      // more push than this just spins the wheels
      drag: 0.0085 - l.aero * 0.0008 + s.wing * (0.0016 - l.aero * 0.00012),
      down: s.wing * (0.011 + l.aero * 0.0035),
      guide: 11.5 + l.rollers * 5 + l.tires * 1.6 + s.bite * 3,
      scrub: 0.044 + s.bite * 0.012 - l.rollers * 0.0025 - l.tires * 0.007,
      jump: 9 + l.damper * 4.4 + l.tires * 0.8 + s.weight * 3,
      // Tall gears and a bigger motor draw more and run hotter; free bearings run cooler.
      heat: 2.45 * (1 + l.motor * 0.13 - l.gears * 0.09) * (1 + g * 0.1) * heavy,
      sag: (0.16 - l.battery * 0.024) * (1 + g * 0.1 + l.motor * 0.03)                                     // share of power lost by 80 physics seconds
    };
  }
  const flat = n => ({ motor: n, gears: n, tires: n, rollers: n, aero: n, damper: n, battery: n });
  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

  function buildTrack(def) {
    const P = def.pts, n = P.length, V = [], loops = def.loops || [];
    // A loop comes out beside where it went in, so an edge may end sideways of where it points.
    const shift = e => loops.reduce((a, l) => a + (l[0] === e ? l[3] : 0), 0);
    const heading = (a, b, D) => {
      const x = b[0] - a[0], z = b[1] - a[1], L = Math.sqrt(x * x + z * z - D * D), h = Math.atan2(z, x) - Math.atan2(D, L);
      return [[Math.cos(h), Math.sin(h)], L];
    };
    for (let i = 0; i < n; i++) {
      const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n];
      const [din, m1] = heading(a, b, shift((i + n - 1) % n)), [dout, m2] = heading(b, c, shift(i));
      const ang = Math.atan2(din[0] * dout[1] - din[1] * dout[0], din[0] * dout[0] + din[1] * dout[1]);
      V.push({ p: b, din, dout, ang, r: b[2], t: b[2] * Math.tan(Math.abs(ang) / 2), len: m2 });
    }
    const segs = [], edges = [];
    let s = 0;
    for (let i = 0; i < n; i++) {
      const v = V[i], w = V[(i + 1) % n], L = v.len - v.t - w.t;
      if (L < 0) throw new Error(def.id + ': edge ' + i + ' too short');
      const h = Math.atan2(v.dout[1], v.dout[0]), s0 = s, arcs = [];
      let x = v.p[0] + v.dout[0] * v.t, z = v.p[1] + v.dout[1] * v.t, done = 0;
      for (const [, f, R, D] of loops.filter(l => l[0] === i).sort((a, b) => a[1] - b[1])) {
        const run = f * L - done; segs.push({ s, L: run, x, z, h, k: 0 }); s += run; x += v.dout[0] * run; z += v.dout[1] * run; done = f * L;
        const A = 2 * Math.PI * R; segs.push({ s, L: A, x, z, h, k: 0, R, D }); arcs.push([f, A]); s += A; x -= v.dout[1] * D; z += v.dout[0] * D;
      }
      edges.push(f => s0 + f * L + arcs.reduce((a, q) => a + (q[0] < f ? q[1] : 0), 0));
      segs.push({ s, L: L - done, x, z, h, k: 0 });
      s += L - done;
      const A = w.r * Math.abs(w.ang);
      segs.push({ s, L: A, x: w.p[0] - w.din[0] * w.t, z: w.p[1] - w.din[1] * w.t, h: Math.atan2(w.din[1], w.din[0]), k: Math.sign(w.ang) / w.r });
      s += A;
    }
    const len = s, N = Math.round(len / STEP), ds = len / N;
    const T = { def, len, N, ds, x: [], z: [], h: [], k: [], y: [], slope: [], crest: [], th: [], R: [], twist: [], segs, sections: (Array.isArray(def.sections) ? def.sections : []).map(([e, f, c]) => [edges[e](f), c]) };
    T.zone = def.zone ? [edges[def.zone[0]](def.zone[1]), edges[def.zone[0]](def.zone[1]) + def.zone[2]] : ZONE;
    if (def.sections === 'kit') {
      // Snap-together kit colours: curves alternate red and blue pieces, straights are white with a red joiner.
      const put = (at, c) => T.sections.push([at, c]); let flip = 0;
      for (const g of segs) {
        if (g.k) { const n = Math.max(1, Math.round(g.L / 4.3)); for (let i = 0; i < n; i++) put(g.s + g.L * i / n, flip++ % 2 ? 'red' : 'blue'); }
        else if (g.L > 17) { put(g.s, 'white'); put(g.s + g.L * 0.38, 'red'); put(g.s + g.L * 0.62, 'white'); }
        else if (g.L > 3) put(g.s, 'white');
      }
      const patch = (a, b, c) => { const after = T.sections.filter(q => q[0] <= b).pop()[1]; T.sections = [...T.sections.filter(q => q[0] < a), [a, c], [b, after], ...T.sections.filter(q => q[0] > b)]; };
      patch(T.zone[0] - 1, T.zone[1] + 1, 'grey');
      const o = edges[def.orange[0]](def.orange[1]); patch(o, o + 3, 'orange');
    }
    const decks = (def.decks || []).map(([a, f, up, b, k, down, H]) => [edges[a](f), up, edges[b](k), down, H]);
    // Height, slope and curve of a smooth ramp u of the way up.
    const ramp = (u, L, H) => u <= 0 ? [0, 0, 0] : u >= 1 ? [H, 0, 0] : [H * smooth(u), H / L * 6 * u * (1 - u), H / L / L * (6 - 12 * u)];
    let j = 0;
    for (let i = 0; i < N; i++) {
      const q = i * ds;
      while (j < segs.length - 1 && q >= segs[j].s + segs[j].L) j++;
      const g = segs[j], u = q - g.s, h = g.h + g.k * u;
      let y = 0, sl = 0, cr = 0;
      const th = g.R ? u / g.R : 0;
      T.th.push(th); T.R.push(g.R || 0); T.twist.push(g.R ? g.D * 6 * (u / g.L) * (1 - u / g.L) / g.L : 0);
      if (g.R) {
        const f = g.R * Math.sin(th), w = g.D * smooth(u / g.L);
        T.x.push(g.x + Math.cos(h) * f - Math.sin(h) * w); T.z.push(g.z + Math.sin(h) * f + Math.cos(h) * w);
        y = g.R * (1 - Math.cos(th)); sl = Math.sin(th);
      } else if (g.k) {
        T.x.push(g.x + (Math.sin(h) - Math.sin(g.h)) / g.k);
        T.z.push(g.z - (Math.cos(h) - Math.cos(g.h)) / g.k);
      } else { T.x.push(g.x + Math.cos(h) * u); T.z.push(g.z + Math.sin(h) * u); }
      T.h.push(h); T.k.push(g.k);
      for (const [e, f, w, H] of def.hills) {
        const d = q - edges[e](f), m = 2 * Math.PI / w;
        if (Math.abs(d) < w / 2) {
          y += H / 2 * (1 + Math.cos(m * d)); sl -= H / 2 * m * Math.sin(m * d);
          cr += Math.max(0, H / 2 * m * m * Math.cos(m * d));
        }
      }
      for (const [a, up, b, down, H] of decks) {
        const p = ramp((q - a) / up, up, H), m = ramp((q - b) / down, down, H);
        y += p[0] - m[0]; sl += p[1] - m[1]; cr += Math.max(0, m[2] - p[2]);
      }
      T.y.push(y); T.slope.push(sl); T.crest.push(cr);
    }
    return T;
  }

  // Lane ribbon: every lane slides one place over in the lane changer; the last crosses on a bridge.
  function ribbon(lane, s, zone) {
    const a = (lane - 1) * LANE_W, b = ((lane + 1) % 3 - 1) * LANE_W;
    const u = (s - zone[0]) / (zone[1] - zone[0]);
    if (u <= 0) return [a, 0];
    if (u >= 1) return [b, 0];
    if (lane < 2) return [a + (b - a) * smooth(u), 0];
    return [a + (b - a) * smooth((u - 0.3) / 0.4), BRIDGE_H * smooth(u / 0.3) * smooth((1 - u) / 0.3)];
  }
  function at(T, s) {
    s = ((s % T.len) + T.len) % T.len;
    const f = s / T.ds, i = Math.floor(f) % T.N, j = (i + 1) % T.N, u = f - Math.floor(f);
    const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), dh = turn(T.h[i], T.h[j]), h = T.h[i] + dh * u, th = T.th[i] + turn(T.th[i], T.th[j]) * u;
    return { x: T.x[i] + (T.x[j] - T.x[i]) * u, z: T.z[i] + (T.z[j] - T.z[i]) * u,
      y: T.y[i] + (T.y[j] - T.y[i]) * u, h, k: T.k[i], slope: T.slope[i], crest: T.crest[i], s,
      // th is how far round a loop this is; ux, uy, uz point out of the track surface.
      th, R: T.R[i], twist: T.twist[i], ux: -Math.sin(th) * Math.cos(h), uy: Math.cos(th), uz: -Math.sin(th) * Math.sin(h) };
  }
  function laneAt(T, start, dist) {
    const lap = Math.floor(dist / T.len + 1e-9), s = Math.max(0, dist - lap * T.len);
    const r = ribbon((start + lap) % 3, s, T.zone);
    return { off: r[0], lift: r[1] };
  }
  function point(T, start, dist) {
    const p = at(T, dist), l = laneAt(T, start, dist);
    return { x: p.x - Math.sin(p.h) * l.off + p.ux * l.lift, y: p.y + p.uy * l.lift, z: p.z + Math.cos(p.h) * l.off + p.uz * l.lift };
  }

  function makeCar(name, lane, levels, set, isPlayer, luck) {
    const st = stats(levels, set);
    // No two runs are identical: a fresh charge and a clean wall are worth a percent or two.
    st.pull *= 1 + luck() * 0.015; st.free *= 1 + luck() * 0.012; st.guide *= 1 + luck() * 0.06; st.jump *= 1 + luck() * 0.06;
    return { name, lane, st, levels, set, isPlayer, releaseAt: 0.2 + luck() * 0.08, dist: 0, v: 0, wobble: 0, load: 0, charge: 1, heat: 0, maxHeat: 0, hop: 0, why: '', out: false, outT: 0, finish: 0, peak: { bend: 0, jump: 0, lane: 0, loop: 0 }, shake: { bend: 0, jump: 0, lane: 0, loop: 0 }, topSpeed: 0 };
  }
  // How hard the track pushes back at a spot: sideways (walls) and upwards (crests).
  function forces(T, c) {
    const p = at(T, c.dist), L = laneAt(T, c.lane, c.dist), e = 0.6;
    const bend = 1 - p.k * L.off; let side = Math.abs(p.k / bend), crest = p.crest, changer = false;
    if (p.s > T.zone[0] && p.s < T.zone[1]) {
      const a = laneAt(T, c.lane, c.dist - e), b = laneAt(T, c.lane, c.dist + e);
      const s2 = Math.abs(a.off + b.off - 2 * L.off) / (e * e) * 0.62, c2 = Math.max(0, 2 * L.lift - a.lift - b.lift) / (e * e) * 0.62;
      if (s2 > side || c2 > crest) changer = true;
      side = Math.max(side, s2); crest = Math.max(crest, c2);
    }
    return { p, bend, side, crest, changer };
  }
  function stepCar(T, c, dt, time, events) {
    if (c.out) { c.outT += dt / PACE; c.v = c.why === 'motor' || c.why === 'battery' ? Math.max(0, c.v - 12 * dt) : 0; c.dist += c.v * dt; return; }
    const f = forces(T, c), st = c.st, v2 = c.v * c.v;
    if (c.finish) { c.v = Math.max(0, c.v - BRAKE * dt); c.dist += c.v * dt / f.bend; c.wobble = 0; return; }
    c.charge = Math.max(0, 1 - st.sag * time / 80 * (1 + time / 400));
    // Current is highest when the motor turns slower than it wants to. That is what cooks it.
    const spin = 1 - c.v / (st.free * (0.5 + 0.5 * c.charge));
    c.heat += (st.heat * (0.12 + Math.max(0, spin)) - c.heat) * dt / 85; c.maxHeat = Math.max(c.maxHeat, c.heat);
    if (!c.test && (c.heat >= 1 || c.charge < 0.3)) {
      c.out = true; c.why = c.heat >= 1 ? 'motor' : 'battery'; c.outSpeed = c.v; if (events) events.push({ type: 'out', car: c });
      return;
    }
    const a = Math.min(st.traction + st.down * v2, st.pull * c.charge * (1 - Math.max(0, c.heat - 0.75)) * spin) - st.drag * v2 - (c.v > 0.1 ? st.roll : 0)
      - G * f.p.slope * (f.p.R ? 0.9 : 0.55) - v2 * f.side * st.scrub;
    c.v = Math.max(0.4, c.v + a * dt);
    const push = v2 * f.side / (st.guide + st.down * v2), lift = v2 * f.crest / (st.jump + st.down * 0.7 * v2);
    // Upside down, only speed holds the car up: slower than this and it drops.
    const drop = f.p.R && f.p.uy < 0 ? -f.p.uy * LOOP_G * f.p.R / v2 : 0;
    const where = drop > Math.max(push, lift) ? 'loop' : f.changer ? 'lane' : lift > push ? 'jump' : 'bend';
    c.load = Math.max(push, lift, drop); c.hop = lift; c.topSpeed = Math.max(c.topSpeed, c.v);
    c.peak[where] = Math.max(c.peak[where], c.load);
    if (c.load > 1) c.wobble += (c.load - 1) * (where === 'loop' ? 12 : lift > push ? 14 : 9) * dt; else c.wobble = Math.max(0, c.wobble - 0.9 * dt);
    if (c.load > 1) c.shake[where] = Math.max(c.shake[where], Math.min(1, c.wobble));
    if (c.wobble >= 1) {
      c.out = true; c.why = where; c.outSpeed = c.v; c.wobble = 1;
      if (events) events.push({ type: 'out', car: c });
      return;
    }
    c.dist += c.v * dt / f.bend;
  }
  // Only lapping can put two cars in one lane; they pass through each other and the renderer fades one.
  function overlapping(R, a, b) {
    const L = R.T.len, g = (((b.dist - a.dist) % L) + L) % L;
    if (Math.min(g, L - g) > 2.2) return false;
    const p = laneAt(R.T, a.lane, a.dist), q = laneAt(R.T, b.lane, b.dist);
    return Math.abs(p.off - q.off) < 0.6 && Math.abs(p.lift - q.lift) < 0.6;
  }
  /* Rivals keep pace. Each has a floor per track, follows the player's average part level from a
     little behind, and never passes it. form rises by one when the player wins there and drops by
     one when they lose; it closes the gap and sends the rivals back to the bench to retune.
     Comet accepts a setup that shakes, Biscuit wants a calm one. */
  const CREW = [{ name: 'Comet', gap: 0.7, shake: 0.4 }, { name: 'Biscuit', gap: 1.1, shake: 0.02 }];
  const TRIES = [[1, 4, 5, 3], [1, 5, 5, 4], [2, 3, 2, 2], [2, 5, 2, 2], [2, 3, 1, 3], [3, 3, 1, 1], [3, 3, 2, 1], [3, 4, 2, 2], [3, 5, 1, 1], [3, 3, 1, 3], [4, 3, 1, 1], [4, 3, 1, 3], [2, 5, 4, 5], [1, 5, 3, 5], [2, 4, 2, 4], [3, 5, 2, 5], [2, 5, 4, 1], [3, 5, 4, 1]];
  const seen = {};
  function rivals(def, levels, form) {
    const mean = PARTS.reduce((a, p) => a + levels[p.id], 0) / PARTS.length, key = def.id + mean.toFixed(2) + '/' + form;
    if (seen[key]) return seen[key];
    return seen[key] = CREW.map((who, i) => {
      const [floor, base] = def.rivals[i], level = Math.max(floor, Math.min(mean - i * 0.1, mean - who.gap + form * 0.2)), lv = flat(level);
      let set = setup(...base), run = practice(def, lv, set);
      if (level > floor || form > 0) for (const t of TRIES) {
        const s = setup(...t), r = practice(def, lv, s);
        if (Math.max(r.shake.bend, r.shake.jump, r.shake.lane, r.shake.loop) <= who.shake && r.heat < 0.93 && r.charge > 0.4 && r.time < run.time) { set = s; run = r; }
      }
      return { name: who.name, level, levels: lv, set, time: run.time };
    });
  }
  function makeRace(def, levels, set, form, luck) {
    const T = buildTrack(def), r = luck || (() => Math.random() * 2 - 1);
    const cars = [makeCar('You', 1, levels, set, true, r)];
    rivals(def, levels, form || 0).forEach((q, i) => { const c = makeCar(q.name, i * 2, q.levels, q.set, false, r); c.releaseAt -= Math.min(5, form || 0) * 0.015; c.st.free *= 1 + r() * 0.02; if (r() > 0.8) { c.st.guide *= 0.42; c.st.jump *= 0.5; } // one race in ten, a roller comes loose
      cars.push(c); });
    return { T, cars, time: 0, laps: def.laps, goal: def.laps * T.len };
  }
  function stepRace(R, dt) {
    const ev = [];
    R.time += dt;
    for (const c of R.cars) {
      if (R.time < c.releaseAt) continue; // still in the hand
      const was = c.dist, done = c.finish;
      stepCar(R.T, c, dt * PACE, R.time * PACE, ev);
      if (done || c.out) continue;
      if (c.dist >= R.goal) { c.finish = R.time; ev.push({ type: 'finish', car: c }); }
      else if (Math.floor(c.dist / R.T.len) > Math.floor(was / R.T.len)) ev.push({ type: 'lap', car: c });
    }
    return ev;
  }
  const over = R => R.cars.every(c => c.finish || c.out);
  // Finishers by time, then whoever is still running, then retired cars by distance.
  const order = R => R.cars.slice().sort((a, b) => (a.finish || 1e9) - (b.finish || 1e9) || a.out - b.out || b.dist - a.dist);
  // Winner takes all.
  const payout = (def, won) => won ? def.prize : 0;
  // Practice: the player's car alone, average luck, never thrown off, to see how close it gets.
  function practice(def, levels, set) {
    const T = buildTrack(def), c = makeCar('You', 1, levels, set, true, () => 0), goal = def.laps * T.len;
    c.test = true; let t = 0; while (c.dist < goal && t < 900) { t += 1 / 60; stepCar(T, c, 1 / 60, t); if (c.out) { c.out = false; c.v = c.outSpeed; c.wobble = 0; } }
    return { time: t / PACE, top: c.topSpeed, peak: c.peak, shake: c.shake, heat: c.maxHeat, charge: c.charge };
  }

  const api = { PACE, BRAKE, LANE_W, ZONE, TRACKS, PARTS, SETUP, MAX_LEVEL, cost, setup, stats, flat, buildTrack, ribbon, at, laneAt, point, rivals, makeRace, stepRace, over, overlapping, order, payout, practice };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Core = api;
})(this);
