/* Lane Burner world: turns a track from core.js into three.js scenery, and builds the cars. */
(function (root) {
  'use strict';
  const T3 = root.THREE, C = root.Core;
  const mat = (color, o) => new T3.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0.05 }, o));
  const mesh = (geo, m, x, y, z) => { const a = new T3.Mesh(geo, m); a.position.set(x || 0, y || 0, z || 0); a.castShadow = a.receiveShadow = true; return a; };
  const box = (w, h, d, m, x, y, z) => mesh(new T3.BoxGeometry(w, h, d), m, x, y, z);
  const cyl = (r, h, m, x, y, z, n, r2) => mesh(new T3.CylinderGeometry(r2 === undefined ? r : r2, r, h, n || 20), m, x, y, z);
  function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  const LOOK = {
    tatami: { walls: ['#e5231b', '#1539c4', '#18a05a'], floor: '#f4f4f1', sun: '#fff1d2', power: 1.0, amb: 0.75, edge: '#e5231b' },
    rooftop: { walls: ['#1539c4', '#ff8a1c', '#1539c4'], floor: '#f7f8fa', sun: '#ffffff', power: 1.1, amb: 0.75, edge: '#1539c4' },
    harbor: { walls: ['#0c7f8c', '#ffc916', '#e5231b'], floor: '#fbf3e8', sun: '#ffc488', power: 1.15, amb: 0.65, edge: '#0c7f8c' },
    enduro: { walls: ['#ff6a1a', '#20263c', '#ffc916'], floor: '#f5f6f3', sun: '#fffaf0', power: 1.05, amb: 0.75, edge: '#ff6a1a' },
    toybox: { walls: ['#19b5c9', '#ff4f9a', '#ffc916'], floor: '#ffffff', sun: '#fff4e6', power: 1.05, amb: 0.8, edge: '#19b5c9' },
    cosmic: { walls: ['#9b5cff', '#22e0c8', '#ff5fa8'], floor: '#dfe2ff', sun: '#e6e2ff', power: 0.85, amb: 0.7, edge: '#7b6cff' },
    shop: { walls: ['#e3202c', '#1c35cf', '#f3f4f0'], floor: '#ffffff', sun: '#ffffff', power: 0.95, amb: 0.85, edge: '#6d7378' },
    junction: { walls: ['#e3202c', '#1c35cf', '#f3f4f0'], floor: '#ffffff', sun: '#fff3de', power: 1, amb: 0.8, edge: '#24272b' },
    grandprix: { walls: ['#ff3d6e', '#ffc916', '#27c5ff'], floor: '#c9cee6', sun: '#aebcff', power: 0.55, amb: 0.5, edge: '#ff3d6e' }
  };

  function groundTexture(id) {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'), r = rng(7);
    const fill = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    if (id === 'tatami') {
      [[0, 0, 512, 256], [0, 256, 256, 256], [256, 256, 256, 256]].forEach(([x, y, w, h], i) => {
        fill(['#cdb878', '#c4ae6b', '#d2bf83'][i], x, y, w, h);
        for (let k = 0; k < 512; k += 4) { g.fillStyle = r() > 0.5 ? '#b59d5a55' : '#e3d29a55'; i ? g.fillRect(x + (k % w), y, 2, h) : g.fillRect(x, y + (k % h), w, 2); }
        g.strokeStyle = '#2d5140'; g.lineWidth = 12; g.strokeRect(x, y, w, h);
      });
    } else if (id === 'rooftop') {
      fill('#8c9ea8', 0, 0, 512, 512);
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? '#7c8e9966' : '#a4b4bd66'; g.fillRect(r() * 512, r() * 512, 3, 3); }
      g.strokeStyle = '#6c7f8a'; g.lineWidth = 5; g.strokeRect(0, 0, 256, 256); g.strokeRect(256, 256, 256, 256); g.strokeRect(0, 0, 512, 512);
    } else if (id === 'junction') {
      // Interlocking foam mats
      fill('#34373b', 0, 0, 512, 512);
      for (let i = 0; i < 5200; i++) { g.fillStyle = r() > 0.5 ? '#ffffff0c' : '#00000026'; g.fillRect(r() * 512, r() * 512, 3, 3); }
      g.strokeStyle = '#1f2124'; g.lineWidth = 3;
      for (const flip of [0, 1]) for (const at of [0, 256]) { g.beginPath(); for (let i = 0; i <= 32; i++) { const a = i * 16, b = at + 4 + (i % 2 ? 7 : 0); for (const q of [a, a + 16]) flip ? g.lineTo(b, q) : g.lineTo(q, b); } g.stroke(); }
    } else if (id === 'shop') {
      // Polished concrete
      fill('#a9aaa5', 0, 0, 512, 512);
      for (let i = 0; i < 60; i++) { const x = r() * 512, y = r() * 512, q = 30 + r() * 80, a = g.createRadialGradient(x, y, 0, x, y, q); a.addColorStop(0, r() > 0.5 ? '#bdbeb924' : '#92938e24'); a.addColorStop(1, '#a9aaa500'); g.fillStyle = a; g.fillRect(x - q, y - q, q * 2, q * 2); }
      for (let i = 0; i < 1800; i++) { g.fillStyle = r() > 0.5 ? '#ffffff16' : '#00000014'; g.fillRect(r() * 512, r() * 512, 2, 2); }
    } else if (id === 'cosmic') {
      fill('#1b1836', 0, 0, 512, 512);
      const blob = (x, y, q, col) => { const a = g.createRadialGradient(x, y, 0, x, y, q); a.addColorStop(0, col); a.addColorStop(1, '#1b183600'); g.fillStyle = a; g.fillRect(x - q, y - q, q * 2, q * 2); };
      blob(150, 170, 145, '#4a2f8f'); blob(370, 350, 135, '#1f5a86'); blob(400, 110, 100, '#7a2f6f');
      for (let i = 0; i < 90; i++) { g.fillStyle = r() > 0.7 ? '#ffe9a8' : '#ffffff'; g.beginPath(); g.arc(r() * 512, r() * 512, r() * 1.7 + 0.5, 0, 7); g.fill(); }
    } else if (id === 'toybox') {
      // A play rug
      fill('#7446a8', 0, 0, 512, 512);
      const spot = (x, y, rad, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); };
      [[128, 128, '#8d5fc2'], [384, 384, '#8d5fc2'], [384, 128, '#5f9fd6'], [128, 384, '#e88ab4']].forEach(([x, y, col]) => { spot(x, y, 86, col); spot(x, y, 56, '#7446a8'); spot(x, y, 28, col); });
      for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? '#ffffff12' : '#00000014'; g.fillRect(r() * 512, r() * 512, 2, 5); }
    } else if (id === 'enduro') {
      // A cutting mat
      fill('#1f6b57', 0, 0, 512, 512);
      for (let i = 0; i < 1600; i++) { g.fillStyle = r() > 0.5 ? '#1a5e4c66' : '#28796466'; g.fillRect(r() * 512, r() * 512, 3, 3); }
      for (let i = 0; i < 8; i++) { fill('#6fae93', i * 64, 0, 2, 512); fill('#6fae93', 0, i * 64, 512, 2); }
      fill('#e9e28a', 0, 0, 5, 512); fill('#e9e28a', 0, 0, 512, 5);
    } else if (id === 'harbor') {
      for (let i = 0; i < 8; i++) {
        fill(['#b46f4c', '#a96544', '#bd7a56', '#a35f40'][i % 4], 0, i * 64, 512, 64);
        for (let k = 0; k < 26; k++) fill('#8a4d3240', r() * 512, i * 64 + r() * 62, 60 + r() * 140, 2);
        fill('#5d3222', 0, i * 64, 512, 4); fill('#5d3222', (i * 197) % 512, i * 64, 4, 64);
      }
    } else {
      fill('#272b47', 0, 0, 512, 512);
      for (let i = 0; i < 3000; i++) { g.fillStyle = r() > 0.5 ? '#1e213a80' : '#383d6080'; g.fillRect(r() * 512, r() * 512, 3, 3); }
      fill('#3b4170', 0, 252, 512, 8); fill('#3b4170', 252, 0, 8, 512);
    }
    const t = new T3.CanvasTexture(c); t.wrapS = t.wrapT = T3.RepeatWrapping; t.anisotropy = 8; t.encoding = T3.sRGBEncoding;
    return t;
  }

  // Sweep a closed U profile along one lane for a full lap.
  function laneMesh(T, lane, look) {
    const W = C.LANE_W / 2 - 0.005, t = 0.085, H = 0.42, n = Math.round(T.len / 0.45);
    const prof = [[-W, -0.12], [-W, H], [-W + t, H], [-W + t, 0], [W - t, 0], [W - t, H], [W, H], [W, -0.12], [-W, -0.12]];
    const wall = new T3.Color(look.walls[lane]).convertSRGBToLinear(), floor = new T3.Color(look.floor).convertSRGBToLinear();
    const pos = [], col = [], idx = [], rows = [];
    // Snap-together sections: one plastic colour across all three lanes, walls a touch darker than the floor.
    const PLASTIC = { red: '#e3202c', blue: '#1c35cf', white: '#f3f4f0', orange: '#ff9a1f', grey: '#a9a698' }, paint = (s, isFloor) => {
      let c = 'blue'; for (const q of T.sections) if (s >= q[0]) c = q[1];
      return new T3.Color(PLASTIC[c]).convertSRGBToLinear().multiplyScalar(isFloor ? 1 : 0.68);
    };
    for (let i = 0; i <= n; i++) {
      const s = i === n ? T.len - 1e-4 : i / n * T.len, p = C.at(T, s), r = C.ribbon(lane, s, T.zone);
      rows.push([p.x + p.ux * r[1], p.y + p.uy * r[1], p.z + p.uz * r[1], -Math.sin(p.h), Math.cos(p.h), r[0], p.ux, p.uy, p.uz, s]);
    }
    for (let f = 0; f < prof.length - 1; f++) {
      const base = pos.length / 3, plain = f === 3 ? floor : wall, tones = T.sections.length ? new Map(rows.map(q => [q[9], paint(q[9], f === 3)])) : null;
      for (const [x, y, z, nx, nz, off, ux, uy, uz, s] of rows) for (const [o, h] of [prof[f], prof[f + 1]]) {
        const c = tones ? tones.get(s) : plain;
        pos.push(x + nx * (off + o) + ux * h, y + uy * h, z + nz * (off + o) + uz * h); col.push(c.r, c.g, c.b);
      }
      for (let i = 0; i < n; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return mesh(g, new T3.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, side: T3.DoubleSide }));
  }

  // Oversized everyday things around the track keep the toy scale.
  const FUN = ['#e5231b', '#1f6bff', '#ffc916', '#12a05c', '#ff7a1a', '#ff4f9a'];
  const cone = (x, z, s) => { const g = new T3.Group(), o = mat('#ff5a1f', { roughness: 0.5 }), w = mat('#ffffff'); g.add(box(1.7, 0.16, 1.7, o, 0, 0.08, 0), cyl(0.62, 2.5, o, 0, 1.4, 0, 20, 0.12), cyl(0.44, 0.5, w, 0, 1.5, 0, 20, 0.34)); g.position.set(x, 0, z); g.scale.setScalar(s || 1); return g; };
  const PROPS = {
    junction: [
      r => { const g = new T3.Group(); for (let i = 0; i < 1 + r() * 2.5; i++) g.add(cone(i * 2.4 - 2, r() * 2 - 1, 1 + r() * 0.4)); return g; },
      r => { const g = new T3.Group(), c = r() * 3 | 0, face = new T3.MeshStandardMaterial({ map: banner(['LANE BURNER', 'FULL SEND', 'NO BRAKES'][c], ['#1c35cf', '#e3202c', '#15171c'][c], '#ffffff'), roughness: 0.7 }), k = mat('#1b1d21'); g.add(mesh(new T3.BoxGeometry(12, 2.6, 0.3), [k, k, k, k, face, face], 0, 1.7, 0)); for (const x of [-5.4, 5.4]) g.add(box(0.4, 0.3, 2.2, k, x, 0.15, 0), box(0.25, 3, 0.25, k, x, 1.5, 0)); return g; },
      r => { const g = new T3.Group(), w = mat('#f4f3ee', { roughness: 0.45 }); for (let i = 0; i < 2; i++) { const c = new T3.Group(); c.add(box(2.4, 0.2, 2.4, w, 0, 2.6, 0), box(2.4, 2.8, 0.2, w, 0, 4.2, -1.15)); for (const x of [-1.05, 1.05]) for (const z of [-1.05, 1.05]) c.add(cyl(0.12, 2.6, w, x, 1.3, z, 8)); c.position.set(i * 3.3 - 1.6, 0, 0); c.rotation.y = r() * 0.6 - 0.3; g.add(c); } return g; },
      r => { const g = new T3.Group(), t = mat('#8a5a34', { roughness: 0.6 }), k = mat('#1b1d21'); g.add(box(8, 0.35, 4, t, 0, 4, 0)); for (const x of [-3.7, 3.7]) for (const z of [-1.7, 1.7]) g.add(box(0.25, 4, 0.25, k, x, 2, z)); for (let i = 0; i < 3; i++) g.add(box(1.5, 0.7, 1, mat(FUN[r() * 6 | 0]), i * 2.3 - 2.3, 4.5, r() * 1.6 - 0.8)); return g; }],
    shop: [
      r => { const g = new T3.Group(), k = ['#c79a63', '#b98a52', '#d3a972'], tape = mat('#e9d9b0'); let y = 0; for (let i = 0; i < 1 + r() * 2.6; i++) { const w = 5.2 - i * 0.7, h = 2.4 + r(), d = 3.8 - i * 0.4, b = new T3.Group(); b.add(box(w, h, d, mat(k[i % 3], { roughness: 0.95 })), box(w + 0.03, h + 0.03, 0.55, tape)); b.position.y = y + h / 2; b.rotation.y = r() * 0.4 - 0.2; y += h; g.add(b); } return g; },
      r => { const g = new T3.Group(), c = mat(['#1c35cf', '#e3202c', '#ff6a1f', '#ffc916'][r() * 4 | 0], { roughness: 0.4 }); g.add(box(5, 0.3, 3.4, c, 0, 0.15, 0)); for (const z of [-1.7, 1.7]) g.add(box(5, 2.2, 0.2, c, 0, 1.1, z)); for (const x of [-2.5, 2.5]) g.add(box(0.2, 2.2, 3.6, c, x, 1.1, 0)); for (let i = 0; i < 5; i++) g.add(box(1.3, 1, 1.5, mat(FUN[r() * 6 | 0]), r() * 3 - 1.5, 1.3 + r() * 0.7, r() * 1.6 - 0.8)); return g; },
      r => { const g = new T3.Group(), s = mat('#454b52', { metalness: 0.4, roughness: 0.5 }); for (const x of [-4, 4]) for (const z of [-1.4, 1.4]) g.add(box(0.25, 11, 0.25, s, x, 5.5, z)); for (let l = 0; l < 4; l++) { const y = 0.8 + l * 3.1; g.add(box(8.3, 0.2, 3.1, s, 0, y, 0)); for (let k = 0; k < 4; k++) if (r() > 0.18) { const h = 1.2 + r(); g.add(box(1.6, h, 2.2, mat([...FUN, '#c79a63', '#c79a63'][r() * 8 | 0], { roughness: 0.6 }), -3 + k * 2, y + 0.1 + h / 2, 0)); } } return g; },
      r => { const g = new T3.Group(), c = ['#e3202c', '#1c35cf', '#e3202c', '#ff6a1f', '#1c35cf']; for (let i = 0; i < 5; i++) { const b = new T3.Group(), m = mat(c[i], { roughness: 0.35 }); b.add(box(6, 0.16, 4, m)); for (const z of [-1.95, -0.65, 0.65, 1.95]) b.add(box(6, 0.5, 0.12, m, 0, 0.25, z)); b.position.y = 0.1 + i * 0.6; b.rotation.y = r() * 0.16 - 0.08; g.add(b); } return g; },
      r => { const g = new T3.Group(), w = mat('#d8b98a', { roughness: 0.7 }), s = mat('#3a3f46', { metalness: 0.4 }); g.add(cyl(2, 0.4, mat('#22262c', { roughness: 0.8 }), 0, 5, 0, 26), cyl(0.2, 4.6, s, 0, 2.6, 0, 12)); for (let i = 0; i < 5; i++) { const a = new T3.Group(); a.add(box(2.2, 0.25, 0.35, s, 1.1, 0.5, 0), mesh(new T3.SphereGeometry(0.28, 12, 8), s, 2.2, 0.28, 0)); a.rotation.y = i * 1.257; g.add(a); } return g; }],
    cosmic: [
      r => { const g = new T3.Group(), s = 2.4 + r() * 1.6, y = 5 + r() * 5, p = mesh(new T3.SphereGeometry(s, 32, 22), mat(['#ff9d5c', '#5cc8ff', '#c08bff', '#ffd166'][r() * 4 | 0], { roughness: 0.7 }), 0, y, 0), a = mesh(new T3.RingGeometry(s * 1.35, s * 2, 48), mat('#ffe6c2', { side: T3.DoubleSide, roughness: 0.8 }), 0, y, 0); a.rotation.set(1.25, 0.3, 0); g.add(p, a); return g; },
      r => { const g = new T3.Group(), w = mat('#f5f6ff', { roughness: 0.3 }), c = mat(FUN[r() * 6 | 0], { roughness: 0.3 }), pts = [[0, 0.9], [0.9, 0.9], [1.35, 2.4], [1.4, 4], [1.05, 5.8]].map(q => new T3.Vector2(q[0], q[1])); g.add(mesh(new T3.LatheGeometry(pts, 26), w), cyl(1.05, 1.9, c, 0, 6.75, 0, 26, 0.03), mesh(new T3.SphereGeometry(0.5, 16, 12), mat('#2b7bd1', { roughness: 0.1 }), 0, 4.3, 1.1)); for (let i = 0; i < 3; i++) { const f = new T3.Group(); f.add(box(1.1, 2, 0.16, c, 1.5, 1.2, 0)); f.rotation.y = i * 2.094 + 0.5; g.add(f); } g.add(cyl(0.6, 0.7, mat('#4a4f66'), 0, 0.6, 0, 18, 0.8)); return g; },
      r => { const g = new T3.Group(); for (let i = 0; i < 3; i++) { const s = 0.9 + r() * 1.3, a = mesh(new T3.DodecahedronGeometry(s, 0), mat(['#8f86a8', '#75708f', '#a69bb5'][i], { flatShading: true, roughness: 0.95 }), i * 2.7 - 2.6, s * 0.7 + r() * 0.8, r() * 2.4 - 1.2); a.rotation.set(r() * 3, r() * 3, 0); g.add(a); } return g; },
      r => { const g = new T3.Group(), y = 3.5 + r() * 2.5, m = mat('#c9cfe4', { metalness: 0.6, roughness: 0.25 }), d = mesh(new T3.SphereGeometry(2.4, 30, 14), m, 0, y, 0), k = mesh(new T3.SphereGeometry(1.15, 22, 14), mat('#66f0d0', { roughness: 0.1, emissive: '#1fae92', emissiveIntensity: 0.5 }), 0, y + 0.45, 0); d.scale.y = 0.27; g.add(d, k); for (let i = 0; i < 8; i++) g.add(mesh(new T3.SphereGeometry(0.17, 8, 6), mat('#fff', { emissive: '#ffe37a', emissiveIntensity: 1 }), Math.cos(i * 0.785) * 2, y - 0.3, Math.sin(i * 0.785) * 2)); return g; }],
    toybox: [
      r => { const g = new T3.Group(), put = (x, y, z, i) => { const b = box(2.7, 2.7, 2.7, mat(FUN[i % 6]), x, y, z), w = mat('#fff8ea'); b.rotation.y = r() * 0.5 - 0.25; for (const s of [-1, 1]) { const f = box(1.7, 1.7, 0.06, w, 0, 0, s * 1.36), e = box(0.06, 1.7, 1.7, w, s * 1.36, 0, 0), k = mesh(new T3.SphereGeometry(0.45, 14, 10), mat(FUN[(i + 2) % 6]), 0, 0, s * 1.4); b.add(f, e, k); } g.add(b); }; const i = r() * 6 | 0; put(-1.5, 1.35, 0, i); put(1.5, 1.35, 0.3, i + 1); put(0, 4.05, 0.1, i + 3); return g; },
      () => { const g = new T3.Group(); g.add(cyl(2.4, 0.5, mat('#fff8ea'), 0, 0.25, 0, 28), cyl(0.4, 6, mat('#fff8ea'), 0, 3, 0, 14)); for (let i = 0; i < 5; i++) { const t = mesh(new T3.TorusGeometry(1.75 - i * 0.24, 0.55, 12, 28), mat(FUN[[0, 4, 2, 3, 1][i]], { roughness: 0.3 }), 0, 1.05 + i * 0.98, 0); t.rotation.x = Math.PI / 2; g.add(t); } g.add(mesh(new T3.SphereGeometry(0.75, 18, 14), mat(FUN[5]), 0, 6.2, 0)); return g; },
      r => { const g = new T3.Group(), a = mesh(new T3.SphereGeometry(2.2, 28, 20), mat(FUN[r() * 6 | 0], { roughness: 0.25 }), 0, 2.2, 0), t = mesh(new T3.TorusGeometry(2.16, 0.16, 8, 40), mat('#ffffff', { roughness: 0.3 }), 0, 2.2, 0); t.rotation.set(r() * 3, r() * 3, 0); g.add(a, t); return g; },
      r => { const g = new T3.Group(), c = mat(FUN[r() * 6 | 0]), p = new T3.Group(); p.add(cyl(0.65, 6, c, 0, 0, 0, 18), cyl(0.68, 4, mat('#fff8ea'), 0, -0.3, 0, 18), cyl(0.5, 1.3, c, 0, 3.6, 0, 18, 0.14)); p.rotation.z = Math.PI / 2; p.position.y = 0.68; g.add(p); return g; },
      r => { const g = new T3.Group(), c = mat('#1b1f2b', { roughness: 0.3 }), w = mat('#ffffff'); for (let i = 0; i < 6; i++) { const d = new T3.Group(); d.add(box(0.5, 3.4, 1.7, c), box(0.52, 0.08, 1.4, w)); for (const [y, z] of [[0.9, 0.4], [0.9, -0.4], [-0.9, 0]]) { const o = cyl(0.17, 0.54, w, 0, y, z, 12); o.rotation.z = Math.PI / 2; d.add(o); } const tip = i < 3 ? 0.62 - i * 0.2 : 0; d.position.set(i * 1.5 - 3.7 + tip * 1.4, 1.7 - tip * 0.35, 0); d.rotation.z = -tip; g.add(d); } return g; }],
    enduro: [
      r => { const g = new T3.Group(), c = mat(['#e08a2b', '#1539c4', '#e5231b'][r() * 3 | 0], { metalness: 0.3, roughness: 0.35 }), k = mat('#1b1f2b', { roughness: 0.4 }), s = mat('#d5dae3', { metalness: 0.7, roughness: 0.25 }); g.add(cyl(1.45, 3.6, k, 0, 1.8, 0, 28), cyl(1.45, 2.4, c, 0, 4.8, 0, 28), cyl(1.3, 0.12, s, 0, 6.05, 0, 28), cyl(0.5, 0.45, s, 0, 6.3, 0, 20)); return g; },
      r => { const g = new T3.Group(), p = new T3.Group(), h = mat(['#e5231b', '#ffc916', '#1539c4'][r() * 3 | 0], { roughness: 0.3 }); p.add(cyl(0.95, 5, h, 0, -4, 0, 8), cyl(0.7, 0.8, h, 0, -1.2, 0, 8, 0.45), cyl(0.3, 7, mat('#c6ccda', { metalness: 0.7, roughness: 0.3 }), 0, 2.4, 0, 12)); p.rotation.z = Math.PI / 2; p.position.y = 0.95; g.add(p); return g; },
      r => { const g = new T3.Group(), s = mat('#aab2c2', { metalness: 0.65, roughness: 0.35 }); for (let i = 0; i < 4; i++) { const n = mesh(new T3.TorusGeometry(0.85, 0.42, 6, 6), s, i * 2.4 - 3.4, 0.42, r() * 3 - 1.5); n.rotation.x = Math.PI / 2; n.rotation.z = r() * 3; g.add(n); } return g; },
      r => { const g = new T3.Group(), c = mat(['#ffd23e', '#4cc3e8', '#f3f1ea'][r() * 3 | 0], { roughness: 0.4 }); const a = mesh(new T3.TorusGeometry(1.9, 0.75, 4, 40), c, 0, 0.75, 0); a.rotation.x = Math.PI / 2; g.add(a); return g; },
      r => { const g = new T3.Group(), c = mat(['#e5231b', '#ff6a1a', '#12a05c', '#8a35d6'][r() * 4 | 0], { roughness: 0.25 }); g.add(cyl(1.5, 2.6, mat('#eef1f5', { roughness: 0.15 }), 0, 1.3, 0, 26), cyl(1.52, 1.7, c, 0, 1.1, 0, 26), cyl(1.6, 0.8, c, 0, 2.95, 0, 26)); return g; }],
    tatami: [
      r => { const g = new T3.Group(), m = mat(['#f6f1e4', '#2f6f63', '#d9563f'][r() * 3 | 0]); g.add(cyl(2.1, 4.4, m, 0, 2.2, 0, 28, 2.4)); const h = mesh(new T3.TorusGeometry(1.2, 0.3, 10, 24), m, 2.5, 2.3, 0); g.add(h, cyl(2.15, 0.1, mat('#5a2f18'), 0, 4.38, 0, 28)); return g; },
      r => { const g = new T3.Group(), cs = ['#e5231b', '#1539c4', '#ffc916', '#18a05a', '#f1e9d8']; let y = 0; for (let i = 0; i < 3 + r() * 3; i++) { const h = 0.7 + r() * 0.7, b = new T3.Group(); b.add(box(7, h, 5, mat(cs[r() * 5 | 0])), box(6.8, h * 0.72, 4.9, mat('#fffaf0'), 0.2, 0, 0.12)); b.position.y = y + h / 2; b.rotation.y = r() * 0.5; y += h; g.add(b); } return g; },
      r => { const g = new T3.Group(), p = new T3.Group(); p.add(cyl(0.42, 12, mat('#ffc916'), 0, 0, 0, 6), cyl(0.42, 1.4, mat('#f0cfa0'), 0, 6.7, 0, 6, 0.1), cyl(0.43, 0.8, mat('#ff8fa0'), 0, -6.3, 0, 12)); p.rotation.z = Math.PI / 2; p.position.y = 0.4; g.add(p); return g; },
      r => { const g = new T3.Group(), c = mesh(new T3.SphereGeometry(3.4, 24, 14), mat(['#c33a4d', '#31598f', '#6a8f4e'][r() * 3 | 0], { roughness: 0.95 }), 0, 1, 0); c.scale.set(1.2, 0.36, 1.2); g.add(c); return g; }],
    rooftop: [
      () => { const g = new T3.Group(), w = mat('#e9edf0'); g.add(box(6, 4.4, 3.4, w, 0, 2.5, 0), cyl(1.6, 0.2, mat('#39464e'), -1, 2.6, 1.75), box(5.6, 0.4, 3, mat('#5e6e78'), 0, 0.2, 0)); g.children[1].rotation.x = Math.PI / 2; return g; },
      r => { const g = new T3.Group(); g.add(box(6, 1.6, 2.4, mat('#a5583a'), 0, 0.8, 0)); for (let i = 0; i < 5; i++) { const s = 0.9 + r() * 0.6; g.add(mesh(new T3.IcosahedronGeometry(s, 1), mat(r() > 0.5 ? '#3f8f4d' : '#5cab55', { flatShading: true }), -2.4 + i * 1.2, 1.9 + s * 0.4, r() - 0.5)); } return g; },
      () => { const g = new T3.Group(), s = mat('#62717a'); for (const [x, z] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) g.add(cyl(0.18, 4, s, x, 2, z, 8)); g.add(cyl(2.7, 4.6, mat('#c98b55'), 0, 6.2, 0, 24), cyl(2.9, 1.7, mat('#8b4f36'), 0, 9.3, 0, 24, 0.1)); return g; }],
    harbor: [
      r => { const g = new T3.Group(), cs = ['#e5231b', '#1539c4', '#0c7f8c', '#ffc916', '#f3efe6']; for (let i = 0; i < 1 + r() * 2.4; i++) { const m = mat(cs[r() * 5 | 0]), b = new T3.Group(); b.add(box(9, 3.4, 3.6, m)); for (let k = -4; k <= 4; k++) b.add(box(0.28, 3.1, 3.8, m, k, 0, 0)); b.position.set(r() - 0.5, 1.7 + i * 3.45, 0); g.add(b); } return g; },
      () => { const g = new T3.Group(), m = mat('#2b3547'); g.add(cyl(0.75, 1.9, m, 0, 0.95, 0), cyl(1.15, 0.6, m, 0, 2, 0)); return g; },
      () => { const g = new T3.Group(), m = mat('#d9a566'), d = mat('#a87541'); g.add(box(2.8, 2.8, 2.8, m, 0, 1.4, 0), box(2.95, 0.4, 2.95, d, 0, 0.25, 0), box(2.95, 0.4, 2.95, d, 0, 2.6, 0)); return g; }],
    grandprix: [
      () => { const g = new T3.Group(), s = mat('#8b93bb'); g.add(cyl(0.28, 13, s, 0, 6.5, 0, 8), box(4, 1.7, 0.5, s, 0, 13, 0)); for (let i = 0; i < 6; i++) g.add(mesh(new T3.SphereGeometry(0.36, 10, 8), mat('#fff', { emissive: '#fff3c4', emissiveIntensity: 1.4 }), -1.3 + (i % 3) * 1.3, 12.6 + (i / 3 | 0) * 0.8, 0.35)); return g; },
      r => { const g = new T3.Group(), cs = ['#ff3d6e', '#ffc916', '#27c5ff', '#f4f5ff', '#7dde6a']; for (let i = 0; i < 4; i++) { g.add(box(11, 1, 1.5, mat('#4a5186'), 0, 0.5 + i, -i * 1.5)); for (let k = 0; k < 9; k++) if (r() > 0.2) { const m = mat(cs[r() * 5 | 0]); g.add(cyl(0.34, 0.8, m, -4.8 + k * 1.2, 1.4 + i, -i * 1.5, 8), mesh(new T3.SphereGeometry(0.28, 8, 6), mat('#e8b58f'), -4.8 + k * 1.2, 2.05 + i, -i * 1.5)); } } return g; },
      r => { const g = new T3.Group(), c = ['#ff3d6e', '#27c5ff', '#ffc916'][r() * 3 | 0]; const a = mesh(new T3.TorusGeometry(2.6, 0.2, 8, 32), mat(c, { emissive: c, emissiveIntensity: 0.9 }), 0, 3.4, 0); g.add(a, cyl(0.2, 1.2, mat('#8b93bb'), 0, 0.5, 0, 8)); return g; }]
  };

  function banner(text, bg, fg) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 170;
    const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 1024, 170);
    g.fillStyle = fg; g.font = '104px "Dela Gothic One", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 92);
    const t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; return t;
  }

  function buildWorld(T) {
    const id = T.def.id, look = LOOK[id], g = new T3.Group(), r = rng(id.length * 977 + 13);
    const xs = T.x, zs = T.z, cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const tex = groundTexture(id); tex.repeat.set(16, 16);
    const ground = mesh(new T3.PlaneGeometry(420, 420), new T3.MeshStandardMaterial({ map: tex, roughness: 0.95 }), cx, -0.13, cz);
    ground.rotation.x = -Math.PI / 2; ground.castShadow = false; g.add(ground);
    for (let l = 0; l < 3; l++) g.add(laneMesh(T, l, look));
    const near = (x, z, skip) => { let m = 1e9; for (let i = 0; i < T.N; i += 3) if (!skip || !skip(i)) m = Math.min(m, Math.hypot(xs[i] - x, zs[i] - z)); return m; };
    // Pillars under raised track, never through a lower stretch.
    const pm = mat(look.edge);
    for (let i = 0; i < T.N; i += 12) if (T.y[i] > 0.5 && !T.R[i] && near(xs[i], zs[i], k => Math.min(Math.abs(k - i), T.N - Math.abs(k - i)) < 60) > 3.2)
      for (const o of [-1.5, 1.5]) g.add(box(0.28, T.y[i], 0.28, pm, xs[i] - Math.sin(T.h[i]) * o, T.y[i] / 2 - 0.13, zs[i] + Math.cos(T.h[i]) * o));
    // A frame either side of each loop, tied across the top
    for (const q of T.segs) if (q.R) {
      const f = new T3.Group(), lo = Math.min(0, q.D) - 2.7, hi = Math.max(0, q.D) + 2.7, top = q.R * 2 + 0.7;
      for (const z of [lo, hi]) { const a = cyl(0.17, top + 0.3, pm, -1.1, top / 2, z, 10), b = cyl(0.17, top + 0.3, pm, 1.1, top / 2, z, 10); a.rotation.z = -0.13; b.rotation.z = 0.13; f.add(a, b, mesh(new T3.SphereGeometry(0.42, 16, 12), mat(look.walls[1], { emissive: look.walls[1], emissiveIntensity: 0.6 }), 0, top + 0.1, z)); }
      const bar = cyl(0.17, hi - lo, pm, 0, top, (lo + hi) / 2, 10); bar.rotation.x = Math.PI / 2; f.add(bar);
      f.position.set(q.x, -0.13, q.z); f.rotation.y = -q.h; g.add(f);
    }
    if (id === 'cosmic') {
      const v = []; for (let i = 0; i < 1500; i++) { const a = r() * 6.283, e = Math.pow(r(), 0.8) * 1.4; v.push(cx + Math.cos(a) * Math.cos(e) * 260, Math.sin(e) * 260 + 2, cz + Math.sin(a) * Math.cos(e) * 260); }
      const sg = new T3.BufferGeometry(); sg.setAttribute('position', new T3.Float32BufferAttribute(v, 3));
      const stars = new T3.Points(sg, new T3.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false })); g.add(stars);
    }
    // Chequered start line and gantry
    const p0 = C.at(T, 0), start = new T3.Group();
    for (let a = 0; a < 2; a++) for (let b = 0; b < 9; b++) if ((a + b) % 2) { const q = box(0.4, 0.012, 0.4, mat('#101322'), 0.6 + a * 0.4, 0.01, (b - 4) * 0.42); q.castShadow = false; start.add(q); }
    const beam = [mat(look.edge), mat(look.edge), mat(look.edge), mat(look.edge)];
    const face = new T3.MeshStandardMaterial({ map: banner('LANE BURNER', '#e5231b', '#ffffff'), roughness: 0.6, emissive: '#fff', emissiveMap: null, emissiveIntensity: 0 });
    start.add(mesh(new T3.BoxGeometry(0.35, 1.3, 7.4), [face, face, beam[0], beam[0], beam[0], beam[0]], 1, 4.6, 0), box(0.4, 5.2, 0.4, beam[0], 1, 2.5, -3.4), box(0.4, 5.2, 0.4, beam[0], 1, 2.5, 3.4));
    start.position.set(p0.x, p0.y, p0.z); start.rotation.y = -p0.h; g.add(start);
    // Props
    const x0 = Math.min(...xs) - 26, x1 = Math.max(...xs) + 26, z0 = Math.min(...zs) - 26, z1 = Math.max(...zs) + 26, placed = [], kinds = PROPS[id];
    for (let i = 0; i < 900 && placed.length < (id === 'junction' || id === 'enduro' || id === 'toybox' || id === 'cosmic' ? 70 : 46); i++) {
      const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), d = near(x, z);
      if (d < 9.5 || d > 32 || placed.some(q => Math.hypot(q[0] - x, q[1] - z) < 12)) continue;
      const o = kinds[placed.length % kinds.length](r);
      o.position.set(x, -0.13, z); o.rotation.y = id === 'harbor' ? (r() > 0.5 ? 0 : Math.PI / 2) : r() * 6.28; g.add(o); placed.push([x, z]);
    }
    if (id === 'junction') for (const [x, z] of [[4, 8.5], [-15.5, 3], [25.5, -56], [-3, -26]]) { const o = cone(x, z, 1.1); o.position.y = -0.13; g.add(o); }
    // Trackside camera spots
    const spots = [];
    for (let s = 14; s < T.len; s += 30) {
      if (C.at(T, s).R) continue;
      const p = C.at(T, s); let best = null;
      for (const o of [6, -6, 5, -5]) { const x = p.x - Math.sin(p.h) * o, z = p.z + Math.cos(p.h) * o, d = near(x, z); if (!best || d > best[3] + 0.2) best = [x, p.y + 3.4, z, d]; }
      spots.push(new T3.Vector3(best[0], best[1], best[2]));
    }
    return { group: g, look, spots, span: { cx, cz, x: Math.max(...xs) - Math.min(...xs), z: Math.max(...zs) - Math.min(...zs) }, center: new T3.Vector3(cx, 0, cz) };
  }

  /* An original open-wheeled wedge. Bought parts show on the car. */
  function buildCar(paint, lv, set) {
    const car = new T3.Group(), body = new T3.Group(), wheels = [];
    const P = mat(paint, { roughness: 0.25, metalness: 0.15 }), dark = mat('#1a1e2e'), white = mat('#ffffff', { roughness: 0.3 });
    const glass = mat('#12305e', { roughness: 0.08, metalness: 0.4 }), steel = mat('#c6ccda', { metalness: 0.7, roughness: 0.3 }), gold = mat('#ffc916', { metalness: 0.35, roughness: 0.3 });
    const extrude = (pts, w, m, y) => {
      const s = new T3.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) s.lineTo(q[0], q[1]);
      const e = new T3.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 }); e.translate(0, y || 0, -w / 2); return mesh(e, m);
    };
    body.add(box(1.5, 0.07, 0.36, dark, 0, 0.13, 0));
    body.add(extrude([[-0.62, 0.18], [0.78, 0.18], [0.8, 0.22], [0.36, 0.36], [0.1, 0.42], [-0.5, 0.45], [-0.66, 0.4]], 0.34, P));
    for (const z of [-0.25, 0.25]) { body.add(extrude([[-0.28, 0.16], [0.3, 0.16], [0.26, 0.28], [-0.1, 0.35], [-0.3, 0.33]], 0.13, P).translateZ(z)); body.add(box(0.03, 0.11, 0.1, dark, 0.29, 0.22, z)); }
    const can = mesh(new T3.SphereGeometry(0.2, 20, 12), glass, 0.06, 0.42, 0); can.scale.set(1.5, 0.75, 0.72); body.add(can);
    const st = extrude([[0.1, 0.0], [0.66, -0.17], [0.66, -0.155], [0.1, 0.015]], 0.09, white, 0.445); body.add(st);
    body.add(box(0.36, 0.018, 0.1, white, -0.42, 0.475, 0));
    const wing = 0.5 + lv.aero * 0.022, tilt = (set.wing - 1) * 0.11, top = new T3.Group(); top.position.set(-0.66, 0.62, 0); top.rotation.z = tilt; body.add(top);
    top.add(box(0.2, 0.03, wing, P), box(0.24, 0.13, 0.025, white, 0, 0, wing / 2), box(0.24, 0.13, 0.025, white, 0, 0, -wing / 2)); if (lv.aero > 2) top.add(box(0.12, 0.02, wing, white, 0.03, 0.09, 0)); body.add(box(0.05, 0.2, 0.05, dark, -0.62, 0.52, 0.12), box(0.05, 0.2, 0.05, dark, -0.62, 0.52, -0.12));
    // Motor pod grows with motor level
    const mh = 0.05 + lv.motor * 0.014; body.add(cyl(0.07 + lv.motor * 0.006, 0.24, lv.motor > 2 ? gold : steel, -0.36, 0.45 + mh, 0, 16)); body.children[body.children.length - 1].rotation.z = Math.PI / 2;
    for (let i = 0; i < lv.battery; i++) body.add(box(0.05, 0.03, 0.2, gold, -0.12 - i * 0.07, 0.455, 0));
    // Wheels
    const rub = lv.tires > 0 ? mat(['', '#23262f', '#0b5cff', '#ff7a00', '#e5231b', '#14b36b'][lv.tires], { roughness: 0.9 }) : mat('#2b2e38', { roughness: 0.95 });
    for (const [x, r] of [[0.5, 0.185], [-0.47, 0.215]]) for (const z of [-0.42, 0.42]) {
      const w = new T3.Group(), tw = 0.15 + lv.tires * 0.013, tyre = cyl(r, tw, rub, 0, 0, 0, 26), hub = cyl(r * 0.6, tw + 0.02, white, 0, 0, 0, 6), cap = cyl(r * (0.18 + lv.gears * 0.03), tw + 0.05, lv.gears > 2 ? gold : steel, 0, 0, 0, 10);
      for (const q of [tyre, hub, cap]) { q.rotation.x = Math.PI / 2; w.add(q); }
      w.position.set(x, r, z); w.userData.r = r; wheels.push(w); car.add(w);
      body.add(box(0.05, 0.05, 0.3, steel, x, r, z * 0.6));
    }
    // Bumpers and guide rollers
    const rm = [mat('#e8ecf5'), mat('#1539c4'), mat('#18a05a'), mat('#e5231b'), steel, gold][lv.rollers];
    for (const x of [0.8, -0.84]) {
      body.add(box(0.1, 0.035, 0.92, dark, x, 0.17, 0));
      for (const z of [-0.47, 0.47]) { body.add(cyl(0.085 + lv.rollers * 0.006, 0.05, rm, x, 0.21, z, 20), cyl(0.02, 0.12, steel, x, 0.22, z, 8)); if (lv.rollers > 2) body.add(cyl(0.075, 0.04, rm, x, 0.33, z, 20), cyl(0.02, 0.14, steel, x, 0.27, z, 8)); }
    }
    for (const z of [-0.27, 0.27]) body.add(cyl(0.03 + lv.damper * 0.007 + set.weight * 0.004, 0.03 + lv.damper * 0.01 + set.weight * 0.012, steel, -0.86, 0.24, z, 14));
    car.add(body); car.rotation.order = 'YZX';
    const mats = new Set(); car.traverse(o => { if (o.isMesh) { o.receiveShadow = false; mats.add(o.material); } });
    return { group: car, body, wheels, fade(v) { for (const m of mats) { m.transparent = v < 1; m.opacity = v; } } };
  }

  /* Smoke that trails a cooking motor. amount runs 0 to 1. */
  function buildSmoke() {
    const g = new T3.Group(), puffs = [], geo = new T3.SphereGeometry(0.16, 9, 7);
    for (let i = 0; i < 12; i++) { const m = new T3.Mesh(geo, new T3.MeshStandardMaterial({ color: '#5b6070', transparent: true, depthWrite: false, roughness: 1 })); m.visible = false; g.add(m); puffs.push({ m, k: i / 12, o: i }); }
    return { group: g, update(dt, at, amount) {
      for (const p of puffs) {
        p.k += dt * 0.9;
        if (p.k >= 1) { p.k %= 1; p.on = amount > 0; p.amount = amount; p.m.position.set(at.x, at.y + 0.5, at.z); }
        p.m.visible = !!p.on; if (!p.on) continue;
        p.m.position.y += dt * 1.5; p.m.position.x += Math.sin(p.o * 9) * dt * 0.4; p.m.position.z += Math.cos(p.o * 7) * dt * 0.4;
        p.m.scale.setScalar(0.6 + p.k * 2.4 * (0.5 + p.amount * 0.5)); p.m.material.opacity = (1 - p.k) * 0.55 * (0.35 + p.amount * 0.65);
      }
    } };
  }
  /* A gloved hand that holds a car on the line, then lifts away. Sleeve matches the car. */
  function buildHand(color) {
    const g = new T3.Group(), w = mat('#ffffff', { roughness: 0.8 }), sl = mat(color, { roughness: 0.8 });
    const limb = (r, a, b, m) => { const A = new T3.Vector3(...a), B = new T3.Vector3(...b), d = B.clone().sub(A), c = cyl(r, d.length(), m, 0, 0, 0, 14); c.position.copy(A).add(B).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(new T3.Vector3(0, 1, 0), d.normalize()); g.add(c, mesh(new T3.SphereGeometry(r, 14, 10), m, ...a), mesh(new T3.SphereGeometry(r, 14, 10), m, ...b)); };
    const palm = mesh(new T3.SphereGeometry(0.3, 20, 14), w, -0.1, 1.06, 0); palm.scale.set(1.15, 0.55, 1); g.add(palm);
    for (const x of [-0.3, -0.1, 0.1]) { limb(0.075, [x, 1.02, 0.2], [x, 0.78, 0.36], w); limb(0.07, [x, 0.78, 0.36], [x, 0.44, 0.27], w); }
    limb(0.085, [-0.1, 1.02, -0.2], [-0.06, 0.76, -0.36], w); limb(0.08, [-0.06, 0.76, -0.36], [-0.04, 0.44, -0.27], w);
    limb(0.19, [-0.2, 1.12, 0], [-0.62, 1.5, 0], w); limb(0.27, [-0.66, 1.54, 0], [-2.4, 3.1, 0], sl);
    g.traverse(o => { if (o.isMesh) o.receiveShadow = false; });
    return g;
  }
  /* Winner's party: champagne, a chequered flag and confetti around the spot where the car stops.
     Local frame: car at the origin, x forward, z sideways. mid is the track centre, floor the ground. */
  function buildParty(color, mid, floor, few) {
    const g = new T3.Group(), POP = 1.25, bottles = [], d = new T3.Object3D(), rnd = (a, b) => a + Math.random() * (b - a);
    const glass = mat('#14532d', { roughness: 0.12, metalness: 0.2 }), foil = mat('#ffc916', { roughness: 0.3, metalness: 0.4 }), paper = mat('#fff6df'), red = mat('#e5231b'), corkM = mat('#c99a63', { roughness: 0.9 });
    for (const side of [-1, 1]) {
      const b = new T3.Group(), pts = [[0, 0], [0.42, 0], [0.45, 0.08], [0.45, 1.55], [0.4, 1.8], [0.24, 2.1], [0.16, 2.4], [0.15, 2.95], [0.18, 2.97], [0.18, 3.05], [0.1, 3.05]].map(p => new T3.Vector2(p[0], p[1]));
      b.add(mesh(new T3.LatheGeometry(pts, 28), glass), cyl(0.462, 0.75, paper, 0, 0.95, 0, 28), cyl(0.466, 0.14, red, 0, 0.95, 0, 28), cyl(0.172, 0.55, foil, 0, 2.7, 0, 20, 0.165));
      const cork = cyl(0.13, 0.3, corkM, 0, 3.15, 0, 14, 0.17); b.add(cork);
      b.position.set(0.5, floor, mid + side * 3.3); b.rotation.x = -side * 0.42; g.add(b); bottles.push({ b, cork, side });
    }
    // Flag on a pole, waved by a gloved hand behind the car
    const c = document.createElement('canvas'); c.width = 256; c.height = 160; const q = c.getContext('2d');
    for (let x = 0; x < 8; x++) for (let y = 0; y < 5; y++) { q.fillStyle = (x + y) % 2 ? '#ffffff' : '#0d1020'; q.fillRect(x * 32, y * 32, 32, 32); }
    const tex = new T3.CanvasTexture(c); tex.encoding = T3.sRGBEncoding; tex.anisotropy = 8;
    const geo = new T3.PlaneGeometry(3.6, 2.25, 20, 6); geo.translate(1.8, 0, 0); const rest = geo.attributes.position.array.slice();
    const cloth = mesh(geo, new T3.MeshStandardMaterial({ map: tex, side: T3.DoubleSide, roughness: 0.8 }), 0, 3.3, 0), flag = new T3.Group(), glove = mat('#ffffff', { roughness: 0.8 });
    flag.add(cyl(0.07, 5.2, mat('#d8a45c'), 0, 1.9, 0, 10), mesh(new T3.SphereGeometry(0.13, 12, 8), foil, 0, 4.55, 0), cloth, mesh(new T3.SphereGeometry(0.34, 16, 12), glove, 0, 0.1, 0), cyl(0.24, 0.5, glove, 0, -0.3, 0, 14), cyl(0.36, 3, mat(color, { roughness: 0.8 }), 0, -1.9, 0, 16));
    flag.position.set(-3.2, floor + 1.5, mid - 2.9); flag.rotation.order = 'YXZ'; g.add(flag);
    // Confetti and foam
    const N = few ? 90 : 420, F = few ? 110 : 520, cols = ['#e5231b', '#1539c4', '#ffc916', '#12a05c', '#ff7ab8', '#ffffff'].map(k => new T3.Color(k).convertSRGBToLinear());
    const paperBits = new T3.InstancedMesh(new T3.PlaneGeometry(0.17, 0.1), new T3.MeshStandardMaterial({ side: T3.DoubleSide, roughness: 0.6 }), N), foam = new T3.InstancedMesh(new T3.SphereGeometry(0.075, 7, 5), new T3.MeshStandardMaterial({ color: '#fff3d0', roughness: 0.3, emissive: '#fff0c8', emissiveIntensity: 0.25 }), F);
    for (const m of [paperBits, foam]) { m.frustumCulled = false; g.add(m); }
    const bits = Array.from({ length: N }, (_, i) => { paperBits.setColorAt(i, cols[i % 6]); const burst = i < N * 0.55, s = i % 2 ? 1 : -1;
      return burst ? { t0: rnd(0, 0.25), x: 1.5, y: 0.3, z: mid + s * 3.6, vx: rnd(-3.5, 2.5), vy: rnd(6, 11), vz: -s * rnd(0.5, 5.5) } : { t0: rnd(0.4, 5), x: rnd(-6, 6), y: 8, z: mid + rnd(-6, 6), vx: 0, vy: 0, vz: 0 }; });
    for (const b of bits) { b.r = rnd(0, 6); b.w = rnd(3, 9); }
    const drops = Array.from({ length: F }, (_, i) => ({ t0: POP + rnd(0, 0.9), b: bottles[i % 2], a: rnd(-1, 1), e: rnd(-1, 1), p: rnd(0.75, 1.15), life: rnd(0.75, 1.05) }));
    const mouth = new T3.Vector3(), hide = () => { d.scale.setScalar(0.0001); };
    g.userData.pop = POP;
    function update(t) {
      for (const o of bottles) {
        const shake = t < POP ? Math.sin(t * 60) * 0.05 * Math.min(1, t) : 0; o.b.rotation.z = shake;
        const k = t - POP; if (k > 0) { o.cork.visible = k < 1.6; o.cork.position.set(0, 3.15 + 15 * k - 9 * k * k, 0); o.cork.rotation.z = k * 14; }
      }
      const pos = geo.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) { const x = rest[i], f = x / 3.6; pos[i + 2] = Math.sin(x * 2.1 - t * 9 + rest[i + 1] * 0.5) * 0.36 * f; pos[i + 1] = rest[i + 1] + Math.sin(x * 1.5 - t * 7) * 0.13 * f; }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
      flag.rotation.set(0, Math.PI / 2 - Math.PI + Math.sin(t * 2.6) * 0.35, Math.sin(t * 2.6) * 0.22);
      bits.forEach((b, i) => {
        let k = t - b.t0; d.scale.setScalar(1); if (k < 0) hide();
        if (b.vy) { const drag = (1 - Math.exp(-1.6 * k)) / 1.6; d.position.set(b.x + b.vx * drag, b.y + (b.vy + 2) * drag - 1.25 * k, b.z + b.vz * drag); if (d.position.y < floor + 0.03) d.position.y = floor + 0.03 + i * 0.0001; }
        else { if (k > 0) k %= 5.4; d.position.set(b.x, Math.max(floor + 0.03, b.y - 1.5 * k), b.z); }
        const down = d.position.y < floor + 0.1; d.position.x += down ? 0 : Math.sin(k * 2 + b.r) * 0.25;
        d.rotation.set(down ? Math.PI / 2 : b.r + k * b.w, 0, down ? b.r : k * b.w * 0.6 + b.r); d.updateMatrix(); paperBits.setMatrixAt(i, d.matrix);
      });
      const fade = Math.max(0, 1 - Math.max(0, t - POP - 4) / 1.5);
      drops.forEach((o, i) => {
        let k = t - o.t0; if (k < 0 || !fade) hide(); else {
          k %= o.life; mouth.set(0, 3.05, 0).applyEuler(o.b.b.rotation).add(o.b.b.position);
          d.position.set(mouth.x + o.a * 1.5 * k, Math.max(floor, mouth.y + (3.6 + o.e) * o.p * k - 6.5 * k * k), mouth.z - o.b.side * (3.4 + o.e * 0.8) * o.p * k); d.scale.setScalar((0.35 + o.p * 0.25 + k * 0.45) * fade);
        }
        d.rotation.set(0, 0, 0); d.updateMatrix(); foam.setMatrixAt(i, d.matrix);
      });
      paperBits.instanceMatrix.needsUpdate = foam.instanceMatrix.needsUpdate = true;
    }
    update(0);
    return { group: g, update };
  }

  function buildBench() {
    const g = new T3.Group(), top = mat('#ffc916', { roughness: 0.5 });
    g.add(cyl(1.75, 0.16, top, 0, -0.08, 0, 64), cyl(1.85, 0.1, mat('#e5231b'), 0, -0.2, 0, 64), cyl(1.35, 0.02, mat('#ffffff'), 0, 0.005, 0, 64));
    return g;
  }
  function dispose(g) { g.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); for (const m of [].concat(o.material)) { if (m.map) m.map.dispose(); m.dispose(); } }); }
  root.World = { buildSmoke, buildParty, buildWorld, buildCar, buildHand, buildBench, dispose };
})(this);
