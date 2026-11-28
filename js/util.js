'use strict';
// Fælles hjælpefunktioner. Alt ligger i det globale navnerum STB.
const STB = window.STB = window.STB || {};

STB.rng = function (seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
};
// Deterministisk 0..1 ud fra to tal
STB.hash = function (x, y) {
  let h = Math.imul((x | 0) ^ 0x27d4eb2d, 374761393) + Math.imul((y | 0) ^ 0x165667b1, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
STB.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
STB.lerp = (a, b, t) => a + (b - a) * t;
STB.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
STB.angNorm = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
STB.smooth = (a, b, x) => { const t = STB.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

STB.shade = function (hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * k | 0), g = Math.min(255, ((n >> 8) & 255) * k | 0), b = Math.min(255, (n & 255) * k | 0);
  return `rgb(${r},${g},${b})`;
};

// Polygoner er flade arrays [x0,y0,x1,y1,...]
STB.pip = function (x, y, r) {
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
STB.polyArea = function (r) {
  let a = 0;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += (r[j] * r[i + 1] - r[i] * r[j + 1]);
  return a / 2;
};
STB.bbox = function (r) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < r.length; i += 2) {
    const x = r[i], y = r[i + 1];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
};
STB.centroid = function (r) {
  let x = 0, y = 0; const n = r.length / 2;
  for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; }
  return [x / n, y / n];
};
// Afstand fra punkt til linjestykke
STB.segDist = function (px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const cx = ax + dx * t, cy = ay + dy * t;
  return { d: Math.hypot(px - cx, py - cy), t, cx, cy };
};
// Fjern sidste punkt hvis ringen er lukket (første == sidste)
STB.openRing = function (r) {
  const n = r.length;
  if (n >= 4 && r[0] === r[n - 2] && r[1] === r[n - 1]) return r.slice(0, n - 2);
  return r;
};
// Saml stykker af ydre ringe (fra multipolygoner) til lukkede ringe
STB.joinRings = function (parts) {
  const open = parts.map(p => p.slice()), rings = [];
  const same = (a, b, i, j) => Math.abs(a[i] - b[j]) < 0.05 && Math.abs(a[i + 1] - b[j + 1]) < 0.05;
  while (open.length) {
    let cur = open.shift();
    let guard = 0;
    while (!same(cur, cur, 0, cur.length - 2) && guard++ < 500) {
      let found = false;
      for (let k = 0; k < open.length; k++) {
        const p = open[k], e = cur.length - 2;
        if (same(cur, p, e, 0)) { cur = cur.concat(p.slice(2)); }
        else if (same(cur, p, e, p.length - 2)) { cur = cur.concat(STB.revPts(p).slice(2)); }
        else if (same(cur, p, 0, p.length - 2)) { cur = p.concat(cur.slice(2)); }
        else if (same(cur, p, 0, 0)) { cur = STB.revPts(p).concat(cur.slice(2)); }
        else continue;
        open.splice(k, 1); found = true; break;
      }
      if (!found) break;
    }
    if (cur.length >= 6) rings.push(STB.openRing(cur));
  }
  return rings;
};
STB.revPts = function (p) {
  const r = [];
  for (let i = p.length - 2; i >= 0; i -= 2) r.push(p[i], p[i + 1]);
  return r;
};

// Simpelt rumligt grid til opslag
STB.Grid = class {
  constructor(cell) { this.cell = cell; this.map = new Map(); }
  key(cx, cy) { return cx * 100003 + cy; }
  add(obj, x0, y0, x1, y1) {
    const c = this.cell;
    for (let cx = Math.floor(x0 / c); cx <= Math.floor(x1 / c); cx++)
      for (let cy = Math.floor(y0 / c); cy <= Math.floor(y1 / c); cy++) {
        const k = this.key(cx, cy);
        let a = this.map.get(k); if (!a) { a = []; this.map.set(k, a); }
        a.push(obj);
      }
  }
  cellAt(cx, cy) { return this.map.get(this.key(cx, cy)) || STB.EMPTY; }
  // Samler unikke objekter i et område (bruger et stempel for at undgå dubletter)
  query(x0, y0, x1, y1, out) {
    const c = this.cell, stamp = ++STB.Grid.stamp;
    out = out || [];
    for (let cx = Math.floor(x0 / c); cx <= Math.floor(x1 / c); cx++)
      for (let cy = Math.floor(y0 / c); cy <= Math.floor(y1 / c); cy++) {
        const a = this.map.get(this.key(cx, cy));
        if (!a) continue;
        for (const o of a) if (o._stamp !== stamp) { o._stamp = stamp; out.push(o); }
      }
    return out;
  }
};
STB.Grid.stamp = 0;
STB.EMPTY = [];

STB.fmtKr = n => Math.round(n).toLocaleString('da-DK') + ' kr';
STB.pick = (arr, r) => arr[Math.floor((r === undefined ? Math.random() : r) * arr.length) % arr.length];
