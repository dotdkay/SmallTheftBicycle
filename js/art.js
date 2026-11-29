'use strict';
// Pixel-teksturer og sprites, alle genereret i kode.
STB.Art = (function () {
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const R = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const pc = (g, cx, cy, rad, col) => { for (let dy = -rad; dy <= rad; dy++) { const dx = Math.floor(Math.sqrt(rad * rad - dy * dy) + .35); R(g, cx - dx, cy + dy, dx * 2 + 1, 1, col); } };
  const noise = (g, r, w, h, cols, d) => { const n = w * h * d; for (let i = 0; i < n; i++) R(g, r() * w, r() * h, 1, 1, cols[(r() * cols.length) | 0]); };
  const T = 64;

  function tex(seed, base, cols, dens, extra) {
    const c = mk(T, T), g = c.getContext('2d'), r = STB.rng(seed);
    R(g, 0, 0, T, T, base); if (cols) noise(g, r, T, T, cols, dens); if (extra) extra(g, r);
    return c;
  }
  const MAT = {
    ground: tex(1, '#3f7a36', ['#376f2f', '#478a3d', '#33662c', '#4b8f40'], .32, (g, r) => noise(g, r, T, T, ['#d8d070', '#e8e8e0', '#c85a5a'], .004)),
    park: tex(2, '#4a8f3e', ['#428536', '#55a046', '#3c7a33'], .3, (g, r) => noise(g, r, T, T, ['#f0e060', '#ffffff'], .003)),
    meadow: tex(3, '#6a8f45', ['#5f843d', '#78a050', '#8a9a50'], .35),
    field: tex(4, '#a89a52', ['#9a8c48', '#b5a65e'], .3, g => { for (let y = 0; y < T; y += 4) R(g, 0, y, T, 1, '#8f8244'); }),
    forest: tex(5, '#2f5f2a', ['#284f24', '#376b30', '#3a5a2a', '#4a4026'], .4),
    scrub: tex(6, '#3f6a33', ['#35592c', '#4a7a3c', '#2c4d26'], .45),
    allot: tex(7, '#4d7f3a', ['#6a5638', '#5b8a43', '#7a6a40'], .3, g => { for (let y = 0; y < T; y += 16) R(g, 0, y, T, 1, '#6a5a3a'); for (let x = 0; x < T; x += 21) R(g, x, 0, 1, T, '#6a5a3a'); }),
    cemetery: tex(8, '#4a8040', ['#427838', '#559048'], .3, (g, r) => { for (let y = 3; y < T; y += 8) for (let x = 2 + (y % 16 ? 4 : 0); x < T; x += 8) { R(g, x, y, 3, 2, '#9a9a98'); R(g, x, y + 2, 3, 1, '#2a4a28'); } }),
    concrete: tex(9, '#8d8a84', ['#85827c', '#96938c', '#7d7a74'], .35),
    gravel: tex(10, '#a8966a', ['#9a885e', '#b5a476', '#8e7d56', '#c0b086'], .5),
    dirt: tex(11, '#7a6440', ['#6e5a38', '#86704a', '#65522f'], .45),
    asphalt: tex(12, '#3a3b41', ['#333439', '#424349', '#2e2f34', '#45464c'], .35, (g, r) => { for (let i = 0; i < 3; i++) { let x = r() * T, y = r() * T; for (let k = 0; k < 10; k++) { R(g, x, y, 1, 1, '#26272b'); x += (r() * 3 | 0) - 1; y += (r() * 3 | 0) - 1; } } }),
    bikelane: tex(13, '#4a4a52', ['#44444c', '#505058', '#3e3e46'], .35),
    paving: tex(14, '#8f8a80', null, 0, (g, r) => { for (let y = 0; y < T; y += 8) for (let x = 0; x < T; x += 8) { R(g, x, y, 8, 1, '#7b766d'); R(g, x, y, 1, 8, '#7b766d'); R(g, x + 1, y + 1, 6, 1, '#a19c92'); if (r() < .08) R(g, x + 1, y + 2, 7, 6, '#858077'); } }),
    plaza: tex(15, '#9a8f80', null, 0, (g, r) => { for (let y = 0; y < T; y += 4) for (let x = (y / 4 % 2) * 2; x < T; x += 4) { R(g, x, y, 3, 3, STB.pick(['#a39784', '#928775', '#9d907c', '#8a7f6e'], r())); } }),
    steps: tex(16, '#8a857c', null, 0, g => { for (let y = 0; y < T; y += 4) { R(g, 0, y, T, 1, '#6a665e'); R(g, 0, y + 1, T, 1, '#a09b92'); } }),
    pitch: tex(17, '#4f9a42', null, 0, g => { for (let y = 0; y < T; y += 16) R(g, 0, y, T, 8, '#57a449'); }),
    sand: tex(18, '#d2bf86', ['#c8b47a', '#dccb94'], .4),
    track: tex(19, '#a5523d', ['#984a36', '#b05a44'], .35),
    water: tex(20, '#2a5a96', ['#26528a', '#2f62a0', '#24508a'], .35, (g, r) => { for (let i = 0; i < 14; i++) R(g, r() * T, r() * T, 3, 1, '#3a70b0'); }),
    pool: tex(21, '#3a9ad0', ['#3490c8', '#46a6da'], .3),
    marsh: tex(22, '#4f6e3a', ['#46633a', '#2f5a7a', '#5a7a42'], .35),
    ballast: tex(23, '#6b6158', ['#5f564e', '#776c62', '#5a5048'], .5),
  };
  const patCache = new Map();
  function pattern(g, name) {
    let p = patCache.get(name);
    if (!p) { p = g.createPattern(MAT[name] || MAT.ground, 'repeat'); patCache.set(name, p); }
    return p;
  }

  // Tagteksturer per farve
  const roofCache = new Map();
  function roofTex(col, kind) {
    const key = col + kind;
    let c = roofCache.get(key); if (c) return c;
    c = mk(32, 32); const g = c.getContext('2d'), r = STB.rng(col.length * 31 + kind.length);
    if (kind === 'pitched') {
      R(g, 0, 0, 32, 32, col);
      for (let y = 0; y < 32; y += 3) { R(g, 0, y, 32, 1, STB.shade(col, .78)); for (let x = (y / 3 % 2) * 2; x < 32; x += 4) R(g, x, y + 1, 1, 2, STB.shade(col, .88)); }
      noise(g, r, 32, 32, [STB.shade(col, 1.1), '#5a6a3a'], .02);
    } else {
      R(g, 0, 0, 32, 32, col); noise(g, r, 32, 32, [STB.shade(col, .85), STB.shade(col, 1.12), STB.shade(col, .93)], .45);
    }
    roofCache.set(key, c); return c;
  }

  // ---- Sprites (vendt mod øst, +x er fremad) ----
  function person(o) {
    // o: shirt, hair, skin, pants, pony (hestehale), frame (0..3)
    const c = mk(12, 12), g = c.getContext('2d'), cx = 6, cy = 6;
    const f = o.frame || 0, step = [0, 2, 0, -2][f];
    R(g, cx + step - 1, cy - 3, 2, 2, '#1a1a1a'); R(g, cx - step - 1, cy + 1, 2, 2, '#1a1a1a'); // fødder
    R(g, cx - 2, cy - 3, 4, 7, o.shirt); R(g, cx - 2, cy - 3, 4, 1, STB.shade(o.shirt, .7)); R(g, cx - 2, cy + 3, 4, 1, STB.shade(o.shirt, .7));
    R(g, cx - step / 2, cy - 4, 2, 1, o.skin); R(g, cx + step / 2, cy + 3, 2, 1, o.skin); // hænder
    R(g, cx - 1, cy - 1, 3, 3, o.hair); R(g, cx, cy - 1, 1, 1, STB.shade(o.hair, 1.4));
    if (o.pony) { R(g, cx - 3, cy, 2, 1, o.hair); R(g, cx - 4, cy, 1, 1, STB.shade(o.hair, .8)); }
    return c;
  }
  function personDown(o) { // ligger ned (slået ud)
    const c = mk(14, 14), g = c.getContext('2d');
    R(g, 3, 5, 8, 4, o.shirt); R(g, 10, 6, 3, 3, o.hair); R(g, 1, 5, 2, 2, '#1a1a1a'); R(g, 1, 8, 2, 2, '#1a1a1a');
    return c;
  }
  const BIKE_TYPES = {
    city: { name: 'Bycykel', max: 19, acc: 11, turn: 3.6, len: 13 },
    racer: { name: 'Racercykel', max: 27, acc: 12, turn: 3.0, len: 13 },
    bmx: { name: 'BMX', max: 18, acc: 14, turn: 4.8, len: 11 },
    cargo: { name: 'Ladcykel', max: 15, acc: 7, turn: 2.6, len: 16 },
    el: { name: 'Elcykel', max: 24, acc: 18, turn: 3.3, len: 13 },
    police: { name: 'Politicykel', max: 23, acc: 13, turn: 3.6, len: 13 },
    christiania: { name: 'Christiania-cykel', max: 14, acc: 6, turn: 2.2, len: 17 },
    tandem: { name: 'Tandem', max: 20, acc: 8, turn: 1.9, len: 20 },
    dame: { name: 'Damecykel', max: 16, acc: 9, turn: 3.4, len: 13 },
    fixie: { name: 'Fixie', max: 24, acc: 10, turn: 3.2, len: 13 },
    bycykel: { name: 'Lejecykel', max: 17, acc: 12, turn: 3.0, len: 13 },
    mtb: { name: 'Mountainbike', max: 19, acc: 11, turn: 3.8, len: 13 },
  };
  function bike(type, col) {
    const t = BIKE_TYPES[type], L = t.len, c = mk(L + 2, 7), g = c.getContext('2d'), cy = 3, x0 = 1;
    const wheel = type === 'racer' ? 1 : 2, wl = type === 'bmx' ? 3 : 4;
    R(g, x0, cy - wheel / 2, wl, wheel + (wheel === 1 ? 0 : 0) || 1, '#111'); R(g, x0 + L - wl, cy - wheel / 2, wl, wheel || 1, '#111');
    R(g, x0 + 1, cy, 2, 1, '#555'); R(g, x0 + L - 3, cy, 2, 1, '#555');
    R(g, x0 + 3, cy, L - 6, 1, col);
    R(g, x0 + 3, cy - 1, 2, 1, '#2a2a2a'); // sadel
    R(g, x0 + L - 4, cy - 3, 1, 7, type === 'racer' ? '#333' : '#c8c8c8'); // styr
    if (type === 'city') R(g, x0 + L - 2, cy - 1, 2, 3, '#7a5a30');
    if (type === 'cargo') { R(g, x0 + L - 8, cy - 3, 6, 7, '#8a6a3a'); R(g, x0 + L - 7, cy - 2, 4, 5, '#a8844c'); }
    if (type === 'el') R(g, x0 + 5, cy - 1, 3, 3, '#3a3d44');
    if (type === 'police') { R(g, x0 + 3, cy, L - 6, 1, '#f0f0f0'); R(g, x0 + 4, cy - 1, 3, 3, '#1d3fb0'); R(g, x0 + 7, cy - 1, 2, 3, '#e6ff3a'); }
    if (type === 'christiania') { R(g, x0 + L - 9, cy - 3, 8, 7, '#3a2a18'); R(g, x0 + L - 8, cy - 2, 6, 5, '#7a9a4a'); R(g, x0 + L - 7, cy - 1, 4, 3, '#94b85a'); }
    if (type === 'tandem') { R(g, x0 + 8, cy - 1, 2, 1, '#2a2a2a'); R(g, x0 + 11, cy - 2, 1, 5, '#c8c8c8'); }
    if (type === 'dame') { R(g, x0 + L - 3, cy - 1, 2, 3, '#c8a060'); R(g, x0 + 4, cy + 1, L - 8, 1, STB.shade(col, .8)); }
    if (type === 'fixie') { R(g, x0 + 3, cy, L - 6, 1, col); R(g, x0 + L - 4, cy - 2, 1, 5, '#111'); }
    if (type === 'bycykel') { R(g, x0 + 3, cy, L - 6, 1, '#d8dce0'); R(g, x0 + L - 5, cy - 1, 2, 2, '#1b2433'); R(g, x0 + 5, cy - 1, 2, 3, '#2a8f86'); }
    if (type === 'mtb') { R(g, x0, cy - 1, 4, 4, '#111'); R(g, x0 + L - 4, cy - 1, 4, 4, '#111'); R(g, x0 + 4, cy - 1, 2, 1, '#e67e22'); }
    return c;
  }
  function rider(o) { // person der sidder på cykel (overlay), centreret som cyklen
    const c = mk(15, 9), g = c.getContext('2d'), cx = 6, cy = 4;
    R(g, cx - 2, cy - 3, 4, 7, o.shirt); R(g, cx - 2, cy - 3, 4, 1, STB.shade(o.shirt, .7)); R(g, cx - 2, cy + 3, 4, 1, STB.shade(o.shirt, .7));
    R(g, cx + 2, cy - 3, 3, 1, o.skin); R(g, cx + 2, cy + 3, 3, 1, o.skin);
    R(g, cx - 1, cy - 1, 3, 3, o.hair); R(g, cx, cy - 1, 1, 1, STB.shade(o.hair, 1.4));
    if (o.pony) { R(g, cx - 3, cy, 2, 1, o.hair); R(g, cx - 4, cy + (o.frame ? 1 : 0), 1, 1, STB.shade(o.hair, .8)); }
    return c;
  }
  function car(body, police) {
    const W = 30, H = 14, c = mk(W, H), g = c.getContext('2d');
    const dk = STB.shade(body, .72), lt = STB.shade(body, 1.18);
    R(g, 0, 1, W, H - 2, '#111'); R(g, 1, 2, W - 2, H - 4, body); R(g, 1, 2, W - 2, 2, dk); R(g, 1, H - 4, W - 2, 2, dk);
    if (police) for (let i = 1; i < W - 2; i += 4) { R(g, i, 2, 2, 2, '#1d3fb0'); R(g, i + 2, 2, 2, 2, '#e6ff3a'); R(g, i, H - 4, 2, 2, '#e6ff3a'); R(g, i + 2, H - 4, 2, 2, '#1d3fb0'); }
    R(g, 19, 3, 5, H - 6, '#1b2433'); R(g, 20, 4, 1, 3, '#5e7290'); R(g, 4, 3, 4, H - 6, '#1b2433');
    R(g, 8, 3, 11, H - 6, police ? '#ffffff' : lt); R(g, 8, 3, 11, 1, '#ffffff');
    R(g, W - 1, 2, 1, 3, '#fff4b0'); R(g, W - 1, H - 5, 1, 3, '#fff4b0'); R(g, 0, 2, 1, 3, '#c0392b'); R(g, 0, H - 5, 1, 3, '#c0392b');
    R(g, 18, 0, 2, 1, '#111'); R(g, 18, H - 1, 2, 1, '#111');
    return c;
  }
  function treeSprite(v) {
    const c = mk(32, 32), g = c.getContext('2d'), r = STB.rng(100 + v);
    const cols = [['#173d19', '#245a22', '#2f7a2c', '#45973a'], ['#1d4a1d', '#2a6428', '#3a8233', '#58a548'], ['#2a4a1a', '#3a6122', '#4f7a2c', '#6a9a3a']][v];
    pc(g, 16, 16, 15, cols[0]); pc(g, 15, 15, 13, cols[1]); pc(g, 13, 13, 9, cols[2]); pc(g, 11, 11, 5, cols[3]);
    for (let i = 0; i < 40; i++) { const x = 3 + r() * 26, y = 3 + r() * 26; if (Math.hypot(x - 16, y - 16) < 13) R(g, x, y, 1, 1, STB.pick(cols, r())); }
    return c;
  }
  const trees = [0, 1, 2].map(treeSprite);

  // Ikon-bitmaps til HUD
  const BMP = {
    star: ['...#...', '..###..', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'],
    heart: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
    choc: ['#######', '#.#.#.#', '#######', '#.#.#.#', '#######'],
  };
  function bmp(g, m, x, y, s, col) { g.fillStyle = col; m.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') g.fillRect(x + i * s, y + j * s, s, s); })); }

  return { MAT, pattern, roofTex, person, personDown, bike, rider, car, trees, BIKE_TYPES, bmp, BMP, mk, R, pc };
})();
