'use strict';
// HUD: hjerter, penge, efterlysning, ur, minikort, sms og talebobler.
STB.HUD = class {
  constructor(game) { this.G = game; this.mini = null; this.miniWorld = null; }

  buildMinimap(w) {
    const S = 2, c = document.createElement('canvas'); // 1 px = 2 m
    c.width = Math.ceil(w.W / S); c.height = Math.ceil(w.H / S);
    const g = c.getContext('2d');
    g.fillStyle = '#5e8a4e'; g.fillRect(0, 0, c.width, c.height);
    const colors = { water: '#3a78c0', pool: '#3a78c0', forest: '#3f6a37', park: '#6fa05c', meadow: '#7e9a5a', field: '#a89a62', concrete: '#9a968e', asphalt: '#6a6a70', plaza: '#b0a594', cemetery: '#6a9a5c', pitch: '#6fa85c', marsh: '#5a7a58', sand: '#d2bf86', scrub: '#557a48', dirt: '#8a7a5a', gravel: '#a89a72', allot: '#7a9a5a', track: '#b06a4a', paving: '#a8a296' };
    const ring = (r) => { g.moveTo(r[0] / S, r[1] / S); for (let i = 2; i < r.length; i += 2) g.lineTo(r[i] / S, r[i + 1] / S); g.closePath(); };
    const seen = new Set();
    for (const [, list] of w.renderGrid.map) for (const it of list) {
      if (seen.has(it)) continue; seen.add(it);
    }
    const all = [...seen].sort((a, b) => a.ord - b.ord);
    for (const it of all) if (it.cat === 'area') { g.beginPath(); ring(it.ring); for (const r of it.inner) ring(r); g.fillStyle = colors[it.st.m] || '#6a8a5a'; g.fill('evenodd'); }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const it of all) if (it.cat === 'waterway') { g.beginPath(); g.moveTo(it.pts[0] / S, it.pts[1] / S); for (let i = 2; i < it.pts.length; i += 2) g.lineTo(it.pts[i] / S, it.pts[i + 1] / S); g.strokeStyle = '#3a78c0'; g.lineWidth = Math.max(1, it.w / S); g.stroke(); }
    for (const b of w.buildings) { g.beginPath(); ring(b.outer); g.fillStyle = '#8a8580'; g.fill(); }
    const roads = all.filter(i => i.cat === 'road').sort((a, b) => a.w - b.w);
    for (const r of roads) {
      g.beginPath(); g.moveTo(r.pts[0] / S, r.pts[1] / S); for (let i = 2; i < r.pts.length; i += 2) g.lineTo(r.pts[i] / S, r.pts[i + 1] / S);
      g.strokeStyle = r.st.car ? (r.st.mark ? '#f2e6b0' : '#e8e4dc') : '#c8bca8'; g.lineWidth = Math.max(1, r.w / S * (r.st.car ? 1.2 : .8)); g.stroke();
    }
    for (const it of all) if (it.cat === 'rail') { g.beginPath(); g.moveTo(it.pts[0] / S, it.pts[1] / S); for (let i = 2; i < it.pts.length; i += 2) g.lineTo(it.pts[i] / S, it.pts[i + 1] / S); g.strokeStyle = '#4a4a4e'; g.lineWidth = 2; g.stroke(); }
    this.mini = c; this.miniWorld = w; this.miniScale = S;
  }

  unit() { return Math.max(3, Math.round(Math.min(innerWidth / 430, innerHeight / 270))); }

  text(g, t, x, y, size, col, align = 'left', outline = '#000') {
    g.font = `${size}px 'Press Start 2P', monospace`; g.textAlign = align; g.textBaseline = 'top';
    const o = Math.max(1, Math.round(size / 8));
    g.fillStyle = outline;
    for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o], [o, o]]) g.fillText(t, x + dx, y + dy);
    g.fillStyle = col; g.fillText(t, x, y);
  }
  wrap(g, t, maxW, size) {
    g.font = `${size}px 'Press Start 2P', monospace`;
    const words = t.split(' '), lines = []; let cur = '';
    for (const w of words) { const test = cur ? cur + ' ' + w : w; if (g.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test; }
    if (cur) lines.push(cur); return lines;
  }

  draw(g) {
    const G = this.G, u = this.unit(), W = innerWidth, H = innerHeight, A = STB.Art, p = G.player;
    // talebobler i verden
    for (const b of G.bubbles) {
      const [x, y] = G.renderer.toScreen(b.x, b.y, 2.2);
      const fs = 4 * u; g.font = `${fs}px 'Press Start 2P', monospace`;
      const tw = g.measureText(b.text).width + 4 * u;
      g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(x - tw / 2, y - 9 * u, tw, 7 * u);
      g.fillStyle = '#000'; g.fillRect(x - u, y - 2 * u, 2 * u, 2 * u);
      g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = '#111'; g.fillText(b.text, x, y - 7.5 * u);
    }
    // slag-tekster (POW!)
    for (const f of G.fx || []) if (f.type === 'pow') {
      const [x, y] = G.renderer.toScreen(f.x, f.y, 1.5), k = 1 - f.t / .7;
      g.globalAlpha = Math.min(1, f.t * 3);
      this.text(g, f.text, x, y - 10 * u - k * 14 * u, Math.round((6 + (k < .15 ? (1 - k / .15) * 3 : 0)) * u), k < .15 ? '#ffffff' : '#ffe14d', 'center');
      g.globalAlpha = 1;
    }
    // hjerter
    for (let i = 0; i < 5; i++) {
      const full = p.hp >= (i + 1) * 20 - 10;
      A.bmp(g, A.BMP.heart, 8 * u + i * 9 * u + u, 7 * u + u, u, '#000');
      A.bmp(g, A.BMP.heart, 8 * u + i * 9 * u, 7 * u, u, full ? '#e0303a' : '#5a2a2a');
    }
    this.text(g, G.weaponName(), 8 * u, 15 * u, 4 * u, '#fff');
    if (!G.sms) {
      const blink = G.unread > 0 && Math.floor(G.time * 2) % 2;
      this.text(g, G.unread > 0 ? `T: TELEFON (${G.unread} NY)` : 'T: TELEFON  ESC: MENU', 8 * u, 21 * u, 3 * u, blink ? '#ffe14d' : '#c8c8d0');
    }
    // penge og stjerner
    this.text(g, STB.fmtKr(G.money).toUpperCase(), W - 8 * u, 7 * u, 7 * u, '#ffe14d', 'right');
    for (let i = 0; i < 5; i++) {
      const x = W - 8 * u - (5 - i) * 9 * u, on = i < G.wanted, blink = on && G.wantedFlash > 0 && Math.floor(G.time * 6) % 2;
      A.bmp(g, A.BMP.star, x + u, 16 * u + u, u, '#000');
      A.bmp(g, A.BMP.star, x, 16 * u, u, on ? (blink ? '#fff' : '#ffe14d') : '#6a6a6a');
    }
    if (G.wanted > 0) this.text(g, G.hidden ? 'SKJULT ' + G.hidden.toUpperCase() : 'GEM DIG: TRÆER, CARPORTE, CYKELSTATIVER, MYLDER', W - 8 * u, 25 * u, 3 * u, G.hidden ? '#9fe0a0' : '#aab', 'right');
    if (G.kvikk) { A.bmp(g, A.BMP.choc, W - 8 * u - 45 * u, 26 * u, u, '#c0392b'); this.text(g, 'x' + G.kvikk, W - 8 * u - 37 * u, 26 * u, 4 * u, '#fff'); }
    // ur
    const hh = Math.floor(G.clock), mm = Math.floor((G.clock - hh) * 60);
    const clock = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` + (G.env.rain > .5 ? '  REGN' : '');
    this.text(g, clock, W / 2, 7 * u, 5 * u, '#fff', 'center');
    if (G.worldName === 'allerod') this.text(g, 'ALLERØD', W / 2, 14 * u, 4 * u, '#9fd0ff', 'center');
    // pil mod missionsmålet, når det er uden for skærmen
    const tgt = (G.side && G.side.target) || (G.mission && G.mission.target);
    if (tgt && tgt.x !== undefined) {
      const [tx, ty] = G.renderer.toScreen(tgt.x, tgt.y), m = 26 * u;
      if (tx < m || ty < m || tx > W - m || ty > H - m) {
        // pilen kredser om Lea, så den aldrig gemmer sig bag minikort eller sms
        const [px, py] = G.renderer.toScreen(G.player.x, G.player.y), ang = Math.atan2(ty - py, tx - px);
        const R = Math.min(W, H) * .3, ax = px + Math.cos(ang) * R, ay = py + Math.sin(ang) * R, pulse = 1 + Math.sin(G.time * 6) * .12;
        g.save(); g.translate(ax, ay); g.rotate(ang); g.scale(pulse, pulse);
        g.fillStyle = '#000'; g.beginPath(); g.moveTo(9 * u, 0); g.lineTo(-5 * u, -6 * u); g.lineTo(-2 * u, 0); g.lineTo(-5 * u, 6 * u); g.closePath(); g.fill();
        g.fillStyle = '#ffe14d'; g.beginPath(); g.moveTo(7 * u, 0); g.lineTo(-4 * u, -4.5 * u); g.lineTo(-1.5 * u, 0); g.lineTo(-4 * u, 4.5 * u); g.closePath(); g.fill();
        g.restore();
        const dist = Math.round(STB.dist(G.player.x, G.player.y, tgt.x, tgt.y));
        this.text(g, dist + ' M', ax - Math.cos(ang) * 14 * u, ay - Math.sin(ang) * 14 * u - 2 * u, 3 * u, '#ffe14d', 'center');
      }
    }
    // minikort
    this.minimap(g, u);
    // stil-combo
    if (G.combo) {
      const c = G.combo, line = c.parts.slice(-5).join(' + '), tot = Math.round(c.total * (c.mult || 1));
      this.text(g, line, W / 2, 30 * u, 4 * u, '#ffffff', 'center');
      this.text(g, 'STIL ' + tot + (c.mult > 1 ? '  x' + c.mult.toFixed(1) : ''), W / 2, 37 * u, 5 * u, '#9fe0a0', 'center');
    }
    // sms
    if (G.sms) this.drawSms(g, u, G.sms);
    // mål og prompt
    let by = H - 12 * u;
    if (G.prompt) {
      this.text(g, G.prompt, W / 2, by - 4 * u, 5 * u, '#fff', 'center'); by -= 10 * u;
      if (G.progress > 0) { const bw = 80 * u; g.fillStyle = '#000'; g.fillRect(W / 2 - bw / 2 - u, by - u, bw + 2 * u, 4 * u + 2 * u); g.fillStyle = '#ffe14d'; g.fillRect(W / 2 - bw / 2, by, bw * G.progress, 4 * u); by -= 8 * u; }
    }
    if (G.objective) {
      const lines = this.wrap(g, G.objective, Math.min(W * .6, 260 * u), 4 * u);
      lines.forEach((l, i) => this.text(g, l, W / 2, by - (lines.length - i) * 7 * u, 4 * u, '#ffe14d', 'center'));
    }
    if (G.bigFlash) { // stor skærm ved anholdelse / kørt ned
      const F = G.bigFlash;
      const a = Math.min(1, F.t, (F.T - F.t) * 3);
      g.fillStyle = `rgba(0,0,0,${.55 * a})`; g.fillRect(0, 0, W, H);
      g.fillStyle = F.col; g.globalAlpha = .25 * a; g.fillRect(0, H * .3 - 4 * u, W, 34 * u); g.globalAlpha = a;
      this.text(g, F.text, W / 2, H * .3, 16 * u, F.col, 'center');
      if (F.sub) this.text(g, F.sub, W / 2, H * .3 + 22 * u, 5 * u, '#fff', 'center');
      g.globalAlpha = 1;
    } else if (G.flash) {
      const a = Math.min(1, G.flash.t);
      g.globalAlpha = a; this.text(g, G.flash.text, W / 2, H * .3, 9 * u, G.flash.col || '#ffe14d', 'center'); if (G.flash.sub) this.text(g, G.flash.sub, W / 2, H * .3 + 14 * u, 5 * u, '#fff', 'center'); g.globalAlpha = 1;
    }
    if (STB.settings.fps) this.text(g, Math.round(G.fps || 0) + ' FPS  ' + (G.renderMs || 0).toFixed(1) + ' ms', W / 2, 21 * u, 3 * u, '#9fe0a0', 'center');
    if (G.bigMap) this.bigMap(g, u);
  }

  drawSms(g, u, sms) {
    const x = 8 * u, y = 24 * u, w = Math.min(150 * u, innerWidth * .45);
    const lines = this.wrap(g, sms.text, w - 10 * u, 4 * u), h = 16 * u + lines.length * 7 * u;
    g.fillStyle = 'rgba(10,12,20,.88)'; g.fillRect(x, y, w, h);
    g.strokeStyle = '#ff3fa0'; g.lineWidth = u; g.strokeRect(x + u / 2, y + u / 2, w - u, h - u);
    this.text(g, '✉ ' + sms.from, x + 5 * u, y + 5 * u, 4 * u, '#ff7ec0');
    lines.forEach((l, i) => this.text(g, l, x + 5 * u, y + 13 * u + i * 7 * u, 4 * u, '#fff'));
  }

  minimap(g, u) {
    const G = this.G, w = G.world; if (this.miniWorld !== w) this.buildMinimap(w);
    const R = 34 * u, cx = 8 * u + R, cy = innerHeight - 8 * u - R, S = this.miniScale, p = G.player;
    const z = u * .5; // skærm-px pr. minikort-px
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();
    g.fillStyle = '#2a3a2a'; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    g.imageSmoothingEnabled = false;
    g.drawImage(this.mini, cx - p.x / S * z, cy - p.y / S * z, this.mini.width * z, this.mini.height * z);
    const toM = (x, y) => [cx + (x - p.x) / S * z, cy + (y - p.y) / S * z];
    for (const c of G.cars) if (c.police) { const [x, y] = toM(c.x, c.y); g.fillStyle = Math.floor(G.time * 4) % 2 ? '#ff3030' : '#3060ff'; g.fillRect(x - u, y - u, 2 * u, 2 * u); }
    for (const m of G.markers.concat(G.extraMarkers ? G.extraMarkers() : [])) {
      let [x, y] = toM(m.x, m.y); const d = Math.hypot(x - cx, y - cy);
      if (d > R - 3 * u) { x = cx + (x - cx) / d * (R - 3 * u); y = cy + (y - cy) / d * (R - 3 * u); }
      g.fillStyle = '#000'; g.fillRect(x - 2 * u, y - 2 * u, 4 * u, 4 * u); g.fillStyle = m.col || '#ffe14d'; g.fillRect(x - 1.5 * u, y - 1.5 * u, 3 * u, 3 * u);
    }
    g.restore();
    g.strokeStyle = '#111'; g.lineWidth = 2 * u; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
    g.strokeStyle = '#ff3fa0'; g.lineWidth = u * .6; g.beginPath(); g.arc(cx, cy, R + u, 0, 7); g.stroke();
    // Lea som pil
    g.save(); g.translate(cx, cy); g.rotate(p.ang); g.fillStyle = '#ff3fa0'; g.strokeStyle = '#fff'; g.lineWidth = u * .6;
    g.beginPath(); g.moveTo(4 * u, 0); g.lineTo(-3 * u, -3 * u); g.lineTo(-1.5 * u, 0); g.lineTo(-3 * u, 3 * u); g.closePath(); g.fill(); g.stroke(); g.restore();
    this.text(g, 'N', cx, cy - R + 2 * u, 3 * u, '#fff', 'center');
  }

  bigMap(g, u) {
    const G = this.G, W = innerWidth, H = innerHeight, m = this.mini;
    g.fillStyle = 'rgba(0,0,0,.8)'; g.fillRect(0, 0, W, H);
    const sc = Math.min((W - 40 * u) / m.width, (H - 50 * u) / m.height), x0 = (W - m.width * sc) / 2, y0 = (H - m.height * sc) / 2 + 6 * u;
    g.imageSmoothingEnabled = true; g.drawImage(m, x0, y0, m.width * sc, m.height * sc); g.imageSmoothingEnabled = false;
    const S = this.miniScale, toM = (x, y) => [x0 + x / S * sc, y0 + y / S * sc];
    for (const pz of G.mapLabels()) { const [x, y] = toM(pz.x, pz.y); this.text(g, pz.name, x, y, 3 * u, '#fff', 'center'); }
    for (const mk of G.markers.concat(G.extraMarkers ? G.extraMarkers() : [])) { const [x, y] = toM(mk.x, mk.y); g.fillStyle = mk.col || '#ffe14d'; g.fillRect(x - 3 * u, y - 3 * u, 6 * u, 6 * u); }
    const [px, py] = toM(G.player.x, G.player.y);
    g.fillStyle = Math.floor(G.time * 3) % 2 ? '#ff3fa0' : '#fff'; g.beginPath(); g.arc(px, py, 4 * u, 0, 7); g.fill();
    this.text(g, G.worldName === 'allerod' ? 'ALLERØD' : 'HILLERØD', W / 2, 8 * u, 7 * u, '#ffe14d', 'center');
    this.text(g, '© OpenStreetMap contributors', W - 6 * u, H - 8 * u, 3 * u, '#aaa', 'right');
  }
};
