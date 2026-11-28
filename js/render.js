'use strict';
// Tegner verden i lav opløsning (pixelart) og skalerer op til skærmen.
STB.PPM = 6;          // pixels pr. meter i lav opløsning
STB.CHUNK = 128;      // meter pr. jord-chunk
STB.PERSP = 0.012;    // perspektiv pr. meter højde
STB.MAXZOOM = 1.6;    // hvor langt kameraet højst kan zoome ud

STB.Renderer = class {
  constructor(screen) {
    this.screen = screen; this.sctx = screen.getContext('2d');
    this.low = document.createElement('canvas'); this.lctx = this.low.getContext('2d');
    this.chunks = new Map(); this.queue = [];
    this.cx = 0; this.cy = 0; this.lit = [];
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  // Grundzoom: ca. 210 pixels i højden (tæt på, figurerne er store). Zoom > 1 = længere ude.
  resize() {
    this.base = Math.max(2, Math.round(innerHeight / 210));
    this.low.width = Math.ceil(innerWidth / this.base * STB.MAXZOOM) + 2;
    this.low.height = Math.ceil(innerHeight / this.base * STB.MAXZOOM) + 2;
    this.screen.width = innerWidth; this.screen.height = innerHeight;
    this.lctx.imageSmoothingEnabled = false;
    this.setZoom(this.zoom || 1);
  }
  setZoom(z) {
    this.zoom = STB.clamp(z, .7, STB.MAXZOOM);
    this.scale = this.base / this.zoom;
    this.lw = Math.ceil(innerWidth / this.scale) + 1; this.lh = Math.ceil(innerHeight / this.scale) + 1;
  }
  setWorld(w) { this.world = w; this.chunks.clear(); this.queue = []; }
  P(x, y, h = 0) {
    const k = 1 + h * STB.PERSP, P = STB.PPM;
    return [(x - this.cx) * P * k + this.lw / 2, (y - this.cy) * P * k + this.lh / 2];
  }
  // Verdenspunkt -> skærmpixel i fuld opløsning (med den glatte forskydning)
  toScreen(x, y, h = 0) { const p = this.P(x, y, h); return [p[0] * this.scale - (this.fx || 0), p[1] * this.scale - (this.fy || 0)]; }
  spriteScreen(img, x, y, ang, h = 0) {
    if (!img) return;
    const g = this.sctx, [sx, sy] = this.toScreen(x, y, h), sc = this.scale * (1 + h * STB.PERSP);
    const qa = Math.round(ang / (Math.PI / 16)) * (Math.PI / 16);
    g.save(); g.imageSmoothingEnabled = false; g.translate(sx, sy); g.rotate(qa); g.scale(sc, sc);
    g.drawImage(img, -Math.round(img.width / 2), -Math.round(img.height / 2)); g.restore();
  }
  toWorld(sx, sy) { return [(sx / this.scale - this.lw / 2) / STB.PPM + this.cx, (sy / this.scale - this.lh / 2) / STB.PPM + this.cy]; }
  viewBox(m = 0) {
    const hw = this.lw / 2 / STB.PPM, hh = this.lh / 2 / STB.PPM;
    return [this.cx - hw - m, this.cy - hh - m, this.cx + hw + m, this.cy + hh + m];
  }

  // ---------- Jord-chunks ----------
  chunk(i, j, force) {
    const key = i * 1000 + j;
    let c = this.chunks.get(key);
    if (c) { c.used = performance.now(); return c; }
    if (!force) { if (!this.queue.includes(key)) this.queue.push(key); return null; }
    c = this.genChunk(i, j); c.used = performance.now();
    this.chunks.set(key, c);
    if (this.chunks.size > 60) { // smid de ældste ud
      let oldK, oldT = Infinity;
      for (const [k, v] of this.chunks) if (v.used < oldT) { oldT = v.used; oldK = k; }
      this.chunks.delete(oldK);
    }
    return c;
  }
  pump(budgetMs) {
    const t0 = performance.now();
    while (this.queue.length && performance.now() - t0 < budgetMs) {
      const k = this.queue.shift(); const i = Math.floor(k / 1000), j = k - i * 1000;
      if (!this.chunks.has(k)) this.chunk(i, j, true);
    }
  }
  genChunk(ci, cj) {
    const C = STB.CHUNK, P = STB.PPM, S = C * P, A = STB.Art, w = this.world;
    const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const g = cv.getContext('2d');
    const x0 = ci * C, y0 = cj * C;
    const X = x => (x - x0) * P, Y = y => (y - y0) * P;
    g.fillStyle = A.pattern(g, 'ground'); g.fillRect(0, 0, S, S);
    const items = w.renderGrid.cellAt(ci, cj).slice().sort((a, b) => a.ord - b.ord);
    const ring = r => { g.moveTo(X(r[0]), Y(r[1])); for (let i = 2; i < r.length; i += 2) g.lineTo(X(r[i]), Y(r[i + 1])); g.closePath(); };
    const line = pts => { g.beginPath(); g.moveTo(X(pts[0]), Y(pts[1])); for (let i = 2; i < pts.length; i += 2) g.lineTo(X(pts[i]), Y(pts[i + 1])); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    // 1: arealer
    for (const it of items) if (it.cat === 'area') {
      g.beginPath(); ring(it.ring); for (const r of it.inner) ring(r);
      g.fillStyle = A.pattern(g, it.st.m); g.fill('evenodd');
      if (it.st.water) { g.strokeStyle = '#1d3f6e'; g.lineWidth = 1.5; g.stroke(); }
      if (it.st.m === 'pitch') { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.stroke(); }
      if (it.st.bridge) { g.strokeStyle = '#5a5a5e'; g.lineWidth = 2; g.stroke(); }
    }
    // 2: vandløb
    for (const it of items) if (it.cat === 'waterway') { line(it.pts); g.strokeStyle = A.pattern(g, 'water'); g.lineWidth = it.w * P; g.stroke(); }
    // 3: stier (ikke bilveje)
    const roads = items.filter(i => i.cat === 'road');
    for (const r of roads) if (!r.st.car) {
      line(r.pts); g.strokeStyle = '#2a2a2a55'; g.lineWidth = r.w * P + 2; g.stroke();
      g.strokeStyle = A.pattern(g, r.st.m); g.lineWidth = r.w * P; g.stroke();
    }
    // 4: fortove og kantsten for bilveje
    const car = roads.filter(r => r.st.car).sort((a, b) => a.w - b.w);
    for (const r of car) if (r.st.side) { line(r.pts); g.strokeStyle = A.pattern(g, 'paving'); g.lineWidth = (r.w + 2 * r.st.side) * P; g.stroke(); }
    for (const r of car) { line(r.pts); g.strokeStyle = '#b9b4a8'; g.lineWidth = r.w * P + 3; g.stroke(); }
    for (const r of car) { line(r.pts); g.strokeStyle = A.pattern(g, r.st.m); g.lineWidth = r.w * P; g.stroke(); }
    // 5: striber og broer
    g.setLineDash([3 * P, 3 * P]);
    for (const r of car) if (r.st.mark) { line(r.pts); g.strokeStyle = 'rgba(225,222,210,.8)'; g.lineWidth = 1; g.stroke(); }
    g.setLineDash([]);
    for (const r of roads) if (r.bridge) {
      line(r.pts); g.strokeStyle = '#2b2b2e'; g.lineWidth = (r.w + 2 * r.st.side) * P + 4; g.globalCompositeOperation = 'destination-over'; g.stroke(); g.globalCompositeOperation = 'source-over';
    }
    // 6: jernbane
    for (const it of items) if (it.cat === 'rail') {
      line(it.pts); g.strokeStyle = A.pattern(g, 'ballast'); g.lineWidth = 3.6 * P; g.stroke();
      g.setLineDash([2, 3]); g.strokeStyle = '#4a3a2a'; g.lineWidth = 2.6 * P; g.stroke(); g.setLineDash([]);
      g.strokeStyle = '#a0a2a6'; g.lineWidth = 1.7 * P; g.stroke();
      g.strokeStyle = '#4a3a2a'; g.lineWidth = 1.7 * P - 2; g.setLineDash([2, 3]); g.stroke(); g.setLineDash([]);
    }
    // 7: skygger
    g.fillStyle = 'rgba(0,0,0,.28)';
    for (const it of items) if (it.cat === 'shadow') {
      const b = it.b, o = Math.min(b.h * .3, 5);
      g.beginPath(); const r = b.outer;
      g.moveTo(X(r[0] + o), Y(r[1] + o)); for (let i = 2; i < r.length; i += 2) g.lineTo(X(r[i] + o), Y(r[i + 1] + o)); g.closePath(); g.fill();
    }
    for (const it of items) if (it.cat === 'treeshadow') {
      const t = it.t; g.beginPath(); g.ellipse(X(t.x + 1.5), Y(t.y + 1.5), t.r * P, t.r * P * .8, 0, 0, 7); g.fill();
    }
    return cv;
  }

  // ---------- Bygninger ----------
  normals(b) {
    if (b.norms) return b.norms;
    b.norms = b.rings.map((r, ri) => {
      const out = [];
      for (let i = 0; i < r.length; i += 2) {
        const j = (i + 2) % r.length, ax = r[i], ay = r[i + 1], bx = r[j], by = r[j + 1];
        const L = Math.hypot(bx - ax, by - ay) || 1;
        let nx = (by - ay) / L, ny = -(bx - ax) / L;
        const mx = (ax + bx) / 2 + nx * .05, my = (ay + by) / 2 + ny * .05;
        const inB = STB.pip(mx, my, b.outer) && !b.inner.some(ir => STB.pip(mx, my, ir));
        if (inB) { nx = -nx; ny = -ny; }
        out.push(nx, ny, L);
      }
      return out;
    });
    return b.norms;
  }
  drawBuilding(b, night) {
    const g = this.lctx, P = this.P.bind(this);
    const eave = b.roof === 'pitched' ? Math.max(2.4, b.h * .7) : b.h;
    if (b.wallsOn) {
      const norms = this.normals(b), faces = [];
      b.rings.forEach((r, ri) => {
        const nn = norms[ri];
        for (let i = 0, e = 0; i < r.length; i += 2, e += 3) {
          const j = (i + 2) % r.length, mx = (r[i] + r[j]) / 2, my = (r[i + 1] + r[j + 1]) / 2;
          if ((this.cx - mx) * nn[e] + (this.cy - my) * nn[e + 1] <= 0) continue;
          faces.push({ ax: r[i], ay: r[i + 1], bx: r[j], by: r[j + 1], nx: nn[e], ny: nn[e + 1], L: nn[e + 2], d: (mx - this.cx) ** 2 + (my - this.cy) ** 2 });
        }
      });
      faces.sort((a, c) => c.d - a.d);
      for (const f of faces) {
        const k = .6 + .4 * (1 + (f.nx * -.6 + f.ny * -.8)) / 2;
        const a0 = P(f.ax, f.ay), b0 = P(f.bx, f.by), b1 = P(f.bx, f.by, eave), a1 = P(f.ax, f.ay, eave);
        g.beginPath(); g.moveTo(a0[0], a0[1]); g.lineTo(b0[0], b0[1]); g.lineTo(b1[0], b1[1]); g.lineTo(a1[0], a1[1]); g.closePath();
        g.fillStyle = STB.shade(b.wall, k); g.fill();
        // vinduer
        if (f.L > 1.8 && eave > 2.3 && STB.settings.quality !== 'lav') {
          const floors = Math.max(1, Math.floor(eave / 3)), n = Math.max(1, Math.floor(f.L / 2.4));
          for (let fl = 0; fl < floors; fl++) {
            const h0 = fl * 3 + .9, h1 = Math.min(eave - .3, fl * 3 + 2.1);
            for (let i = 0; i < n; i++) {
              const u0 = (i + .3) / n, u1 = (i + .7) / n;
              const px = t => f.ax + (f.bx - f.ax) * t, py = t => f.ay + (f.by - f.ay) * t;
              const p0 = P(px(u0), py(u0), h0), p1 = P(px(u1), py(u1), h0), p2 = P(px(u1), py(u1), h1), p3 = P(px(u0), py(u0), h1);
              const lit = STB.hash(b.seed * 9999 + fl * 7, i * 13 + f.ax) < (night ? .35 : .08);
              g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.lineTo(p3[0], p3[1]); g.closePath();
              g.fillStyle = lit ? '#f2d27a' : '#1c2430'; g.fill();
              if (lit && night) this.lit.push([(p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2]);
            }
          }
        }
      }
    }
    // tag
    const h = b.roof === 'canopy' ? 2.4 : eave, kk = 1 + h * STB.PERSP, PP = STB.PPM;
    g.beginPath();
    for (const r of b.rings) {
      let p = P(r[0], r[1], h); g.moveTo(p[0], p[1]);
      for (let i = 2; i < r.length; i += 2) { p = P(r[i], r[i + 1], h); g.lineTo(p[0], p[1]); }
      g.closePath();
    }
    const kind = b.roof === 'pitched' ? 'pitched' : 'flat', pkey = b.roofCol + kind;
    this.roofPats = this.roofPats || new Map();
    let pat = this.roofPats.get(pkey);
    if (!pat) { pat = g.createPattern(STB.Art.roofTex(b.roofCol, kind), 'repeat'); this.roofPats.set(pkey, pat); }
    const o = P(0, 0, h), m = this._m || (this._m = new DOMMatrix());
    m.a = 1; m.b = 0; m.c = 0; m.d = 1; m.e = Math.round(o[0]); m.f = Math.round(o[1]);
    if (kind === 'pitched' && b.ang) { const ca = Math.cos(b.ang), sa = Math.sin(b.ang); m.a = ca; m.b = sa; m.c = -sa; m.d = ca; }
    pat.setTransform(m);
    g.fillStyle = pat; g.fill('evenodd');
    if (b.roof === 'pitched') {
      // skyggeside af taget + kip
      const dx = Math.cos(b.ang), dy = Math.sin(b.ang), c = P(b.cx, b.cy, h), R = 200;
      g.save(); g.clip('evenodd');
      g.beginPath();
      g.moveTo(c[0] - dx * R, c[1] - dy * R); g.lineTo(c[0] + dx * R, c[1] + dy * R);
      g.lineTo(c[0] + dx * R - dy * R, c[1] + dy * R + dx * R); g.lineTo(c[0] - dx * R - dy * R, c[1] - dy * R + dx * R); g.closePath();
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fill();
      g.restore();
      // kiplinje
      let t0 = Infinity, t1 = -Infinity;
      for (let i = 0; i < b.outer.length; i += 2) { const t = (b.outer[i] - b.cx) * dx + (b.outer[i + 1] - b.cy) * dy; t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
      const a = P(b.cx + dx * t0 * .85, b.cy + dy * t0 * .85, b.h), z = P(b.cx + dx * t1 * .85, b.cy + dy * t1 * .85, b.h);
      g.strokeStyle = STB.shade(b.roofCol, 1.25); g.lineWidth = 1; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(z[0], z[1]); g.stroke();
    } else if (b.roof === 'flat' && b.area > 120) {
      // ventilation på flade tage
      const n = 1 + Math.floor(b.seed * 3);
      for (let i = 0; i < n; i++) {
        const px = b.cx + (STB.hash(b.seed * 100, i) - .5) * (b.bb[2] - b.bb[0]) * .4, py = b.cy + (STB.hash(i, b.seed * 100) - .5) * (b.bb[3] - b.bb[1]) * .4;
        const p = P(px, py, h + .6), s = Math.round(1.4 * PP * kk);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(Math.round(p[0]) + 2, Math.round(p[1]) + 2, s, s - 2);
        g.fillStyle = '#aeb3b9'; g.fillRect(Math.round(p[0]), Math.round(p[1]), s, s - 2);
        g.fillStyle = '#80858b'; for (let k = 1; k < s; k += 2) g.fillRect(Math.round(p[0]) + k, Math.round(p[1]) + 1, 1, s - 4);
      }
    }
    g.strokeStyle = '#141418'; g.lineWidth = 1; g.stroke();
  }
  drawTree(t) {
    const P = this.P(t.x, t.y, 6), k = 1 + 6 * STB.PERSP, s = Math.round(t.r * 2 * STB.PPM * k);
    this.lctx.drawImage(STB.Art.trees[t.v], Math.round(P[0] - s / 2), Math.round(P[1] - s / 2), s, s);
  }
  drawLamp(l) {
    const g = this.lctx, a = this.P(l.x, l.y), b = this.P(l.x, l.y, 5);
    g.strokeStyle = '#2b2b2e'; g.lineWidth = 1; g.beginPath(); g.moveTo(Math.round(a[0]) + .5, Math.round(a[1]) + .5); g.lineTo(Math.round(b[0]) + .5, Math.round(b[1]) + .5); g.stroke();
    g.fillStyle = '#3a3a3e'; g.fillRect(Math.round(b[0]) - 2, Math.round(b[1]) - 1, 4, 3);
    g.fillStyle = '#fff6c8'; g.fillRect(Math.round(b[0]) - 1, Math.round(b[1]), 2, 1);
  }
  sprite(img, x, y, ang, h = 0, scale = 1) {
    if (!img) { if (!this.warned) { this.warned = 1; console.warn('Mangler sprite', new Error().stack.split('\n')[2]); } return; }
    const g = this.lctx, p = this.P(x, y, h);
    // vinklen rundes til 32 retninger, så pixel-sprites ikke flimrer ved små styreudsving
    const qa = Math.round(ang / (Math.PI / 16)) * (Math.PI / 16);
    g.save(); g.translate(Math.round(p[0]), Math.round(p[1])); g.rotate(qa);
    if (scale !== 1) g.scale(scale, scale);
    g.drawImage(img, -Math.round(img.width / 2), -Math.round(img.height / 2));
    g.restore();
  }
  // Lysskær: én forudtegnet gradient pr. farve, skaleret og tonet med globalAlpha
  glow(x, y, rad, col) {
    const m = /rgba\((\d+),(\d+),(\d+),([\d.e-]+)\)/.exec(col); if (!m) return;
    const a = +m[4]; if (a <= .005) return;
    const key = m[1] + ',' + m[2] + ',' + m[3];
    this.glows = this.glows || new Map();
    let img = this.glows.get(key);
    if (!img) {
      img = document.createElement('canvas'); img.width = img.height = 64;
      const c = img.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, `rgba(${key},1)`); gr.addColorStop(.5, `rgba(${key},.35)`); gr.addColorStop(1, `rgba(${key},0)`);
      c.fillStyle = gr; c.fillRect(0, 0, 64, 64); this.glows.set(key, img);
    }
    const g = this.lctx; g.globalAlpha = Math.min(1, a);
    g.drawImage(img, x - rad, y - rad, rad * 2, rad * 2); g.globalAlpha = 1;
  }

  // ---------- Hele billedet ----------
  draw(G) {
    this.setZoom(G.zoom || 1);
    const w = this.world, g = this.lctx, P = STB.PPM, C = STB.CHUNK;
    // Glat rulning: tegn med kameraet snappet til pixelgitteret og forskyd det færdige billede
    // med resten af en pixel, så byen glider jævnt i stedet for at hoppe 5 skærmpixels ad gangen.
    this.cx = Math.floor(G.cam.x * P) / P; this.cy = Math.floor(G.cam.y * P) / P;
    this.fx = (G.cam.x * P - Math.floor(G.cam.x * P)) * this.scale;
    this.fy = (G.cam.y * P - Math.floor(G.cam.y * P)) * this.scale;
    const [vx0, vy0, vx1, vy1] = this.viewBox(4);
    g.fillStyle = '#3f7a36'; g.fillRect(0, 0, this.lw, this.lh);
    let missing = 0;
    for (let i = Math.floor(vx0 / C); i <= Math.floor(vx1 / C); i++)
      for (let j = Math.floor(vy0 / C); j <= Math.floor(vy1 / C); j++) {
        if (i < 0 || j < 0 || i * C > w.W || j * C > w.H) continue;
        const c = this.chunk(i, j, true);
        if (!c) { missing++; continue; }
        g.drawImage(c, Math.round((i * C - this.cx) * P + this.lw / 2), Math.round((j * C - this.cy) * P + this.lh / 2));
      }
    // forhånds-indlæs chunks omkring kameraet
    for (let i = Math.floor((vx0 - 60) / C); i <= Math.floor((vx1 + 60) / C); i++)
      for (let j = Math.floor((vy0 - 60) / C); j <= Math.floor((vy1 + 60) / C); j++)
        if (i >= 0 && j >= 0 && i * C <= w.W && j * C <= w.H) this.chunk(i, j, false);
    this.pump(6);

    // lave ting: entiteter
    G.drawEntities(this);
    // høje ting sorteret efter afstand
    this.lit = [];
    const env = G.env, night = env.night > .35;
    const tall = w.tallGrid.query(vx0 - 25, vy0 - 25, vx1 + 25, vy1 + 25);
    tall.sort((a, b) => ((b.cx ?? b.x) - this.cx) ** 2 + ((b.cy ?? b.y) - this.cy) ** 2 - ((a.cx ?? a.x) - this.cx) ** 2 - ((a.cy ?? a.y) - this.cy) ** 2);
    for (const o of tall) {
      if (o.type === 'tree') this.drawTree(o);
      else if (o.type === 'lamp') this.drawLamp(o);
      else this.drawBuilding(o, night);
    }
    G.drawOverlays(this);
    this.lighting(G, tall);
    // op på skærmen
    const s = this.sctx; s.imageSmoothingEnabled = false;
    const fl = [];
    if (env.rain > 0) fl.push(`saturate(${1 - .45 * env.rain}) brightness(${1 - .12 * env.rain})`);
    s.filter = fl.length ? fl.join(' ') : 'none';
    s.drawImage(this.low, 0, 0, this.lw, this.lh, -this.fx, -this.fy, this.lw * this.scale, this.lh * this.scale);
    // Lea tegnes direkte på skærmen på sin præcise position, mørkere om natten
    const br = (1 - env.night * .45) * (1 - .1 * env.rain);
    if (br < .99) fl.push(`brightness(${br.toFixed(3)})`);
    s.filter = fl.length ? fl.join(' ') : 'none';
    G.drawPlayerSmooth(this);
    // Trækroner der dækker Lea tegnes igen oven på hende, så hun forsvinder ind under dem
    const pl = G.player, cover = tall.filter(o => o.type === 'tree' && Math.hypot(o.x - pl.x, o.y - pl.y) < o.r + 1.2);
    if (cover.length) {
      if (!this.over) { this.over = document.createElement('canvas'); this.octx = this.over.getContext('2d'); }
      if (this.over.width !== this.low.width || this.over.height !== this.low.height) { this.over.width = this.low.width; this.over.height = this.low.height; }
      const oc = this.octx, keep = this.lctx;
      oc.imageSmoothingEnabled = false; oc.clearRect(0, 0, this.lw, this.lh);
      this.lctx = oc; for (const t of cover) this.drawTree(t); this.lctx = keep;
      const nb = (1 - env.night * .72) * (1 - .12 * env.rain), f2 = [];
      if (env.rain > 0) f2.push(`saturate(${1 - .45 * env.rain})`);
      if (nb < .99) f2.push(`brightness(${nb.toFixed(3)})`);
      s.filter = f2.length ? f2.join(' ') : 'none';
      s.drawImage(this.over, 0, 0, this.lw, this.lh, -this.fx, -this.fy, this.lw * this.scale, this.lh * this.scale);
    }
    s.filter = 'none';
  }
  lighting(G, tall) {
    const g = this.lctx, env = G.env, n = env.night, wm = env.warm, rn = env.rain, lw = this.lw, lh = this.lh, t = G.time;
    if (wm > 0) { g.fillStyle = `rgba(255,130,50,${.2 * wm})`; g.fillRect(0, 0, lw, lh); }
    if (n > 0) {
      g.fillStyle = `rgba(6,10,32,${.74 * n})`; g.fillRect(0, 0, lw, lh);
      const on = STB.clamp((n - .2) / .5, 0, 1);
      if (on > 0) {
        g.globalCompositeOperation = 'lighter';
        for (const o of tall) if (o.type === 'lamp') {
          const p = this.P(o.x, o.y, .2); this.glow(p[0], p[1], 9 * STB.PPM, `rgba(255,190,90,${.5 * on})`);
          const b = this.P(o.x, o.y, 5); this.glow(b[0], b[1], 8, `rgba(255,240,200,${.9 * on})`);
        }
        for (const p of this.lit) this.glow(p[0], p[1], 10, `rgba(255,200,110,${.45 * on})`);
        G.drawLights(this, on);
        g.globalCompositeOperation = 'source-over';
      }
    }
    if (rn > 0) {
      g.fillStyle = `rgba(40,55,75,${.22 * rn})`; g.fillRect(0, 0, lw, lh);
      const nDrops = Math.floor(lw * lh / 900 * rn);
      for (let i = 0; i < nDrops; i++) {
        const x = ((i * 97.31 + t * 70) % (lw + 40)) - 20, y = ((i * 53.71 + t * 300) % (lh + 20)) - 10;
        g.fillStyle = 'rgba(200,220,240,.5)'; g.fillRect(x | 0, y | 0, 1, 1); g.fillStyle = 'rgba(200,220,240,.3)'; g.fillRect((x | 0) - 1, (y | 0) - 2, 1, 2);
      }
      g.lineWidth = 1;
      for (let i = 0; i < Math.floor(30 * rn); i++) {
        const k = (t * 1.3 + i * .37) % 1, x = (i * 131.7 + this.cx * 7) % lw, y = (i * 71.3 + this.cy * 7) % lh;
        g.strokeStyle = `rgba(200,220,240,${.45 * (1 - k)})`; g.beginPath(); g.ellipse(x, y, 1 + k * 5, .5 + k * 2.5, 0, 0, 7); g.stroke();
      }
    }
  }
};
