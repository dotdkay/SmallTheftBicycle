'use strict';
// Fase 1: cykelfølelse. Hop, skrid, wheelie, tricks i luften, ramper, trappehop,
// stil-point med combo, bremsespor, støv og vandsprøjt. Ingen skærmrystelse.
(function () {
  const A = STB.Art, G = STB.Game.prototype, TAU = Math.PI * 2;

  // ---------- Ramper ----------
  const rampImg = (() => {
    const c = A.mk(14, 12), g = c.getContext('2d');
    A.R(g, 0, 0, 14, 12, '#3a2a18'); A.R(g, 1, 1, 12, 10, '#a8784a');
    for (let x = 2; x < 13; x += 3) A.R(g, x, 1, 1, 10, '#8a5f38');
    A.R(g, 11, 1, 2, 10, '#ffe14d'); A.R(g, 11, 3, 2, 2, '#111'); A.R(g, 11, 7, 2, 2, '#111');
    return c;
  })();
  const benchImg = (() => { const c = A.mk(12, 5), g = c.getContext('2d'); A.R(g, 0, 0, 12, 5, '#3a2a18'); A.R(g, 1, 1, 10, 3, '#8a6a3a'); A.R(g, 1, 2, 10, 1, '#6a4a2a'); return c; })();
  G.ramps = function () {
    const w = this.world; if (w.ramps) return w.ramps;
    const out = [], seen = new Set();
    for (const [, list] of w.renderGrid.map) for (const it of list) {
      if (it.cat !== 'area' || seen.has(it)) continue; seen.add(it);
      if (!/playground|construction|pitch|skate|recreation/.test(it.k)) continue;
      const [cx, cy] = STB.centroid(it.ring);
      const n = w.nearestNode(w.pedGraph, cx, cy, 60); if (!n || !n.adj.length) continue;
      const m = w.pedGraph.nodes[n.adj[0].n], ang = Math.atan2(m.y - n.y, m.x - n.x);
      const [x, y] = w.freeSpot(n.x + Math.cos(ang) * 4, n.y + Math.sin(ang) * 4, 1);
      if (out.some(r => STB.dist(r.x, r.y, x, y) < 60)) continue;
      out.push({ x, y, ang });
    }
    return (w.ramps = out);
  };
  G.onSteps = function (x, y) {
    for (const s of this.world.stepGrid.cellAt(Math.floor(x / 16), Math.floor(y / 16)))
      if (STB.segDist(x, y, s.ax, s.ay, s.bx, s.by).d < 1.4) return true;
    return false;
  };

  // ---------- Hop og landing ----------
  G.startHop = function (airT, big) {
    const p = this.player;
    p.air = p.airT = airT; p.airH = .5 + airT * 1.8; p.spin = 0; p.noHands = false; p.h = 0;
    this.audio && this.audio.hop(big);
    this.dust(p.x, p.y, 6, '#c8bca8');
  };
  G.land = function () {
    const p = this.player, turns = Math.round((p.spin || 0) / TAU), off = Math.abs((p.spin || 0) - turns * TAU);
    p.h = 0; p.air = 0;
    // tilgivende: tæt nok på en hel omgang tæller som en hel omgang
    if (Math.abs(p.spin || 0) > 1.4 && off > 1.5) { p.spin = 0; this.funnyFall(); return; }
    if (turns) this.addStyle(Math.abs(turns) === 1 ? '360' : Math.abs(turns) * 360 + '', 120 * Math.abs(turns));
    if (p.noHands) this.addStyle('NO HANDS', 80);
    if (p.airT > .75) this.addStyle('STORT HOP', 50);
    else if (!turns && !p.noHands) this.addStyle('HOP', 10);
    p.spin = 0; p.noHands = false;
    this.audio && this.audio.land();
    this.dust(p.x, p.y, 8, this.env.rain > .5 ? '#9fc4e8' : '#c8bca8');
  };
  // Sjovt vælt: Lea flyver af, siger noget fjollet og er klar igen. Næsten ingen skade.
  G.funnyFall = function () {
    const p = this.player;
    if (this.combo) { this.fx.push({ type: 'pow', x: p.x, y: p.y, t: .9, text: 'COMBO TABT' }); this.combo = null; }
    const hp = p.hp; this.crash(STB.pick(['Ups!', 'Hov hov!', 'Det var meningen!', 'Av, min stolthed!', 'Ingen så det, vel?']));
    p.hp = Math.max(hp - 2, 1);
    this.fx.push({ type: 'pow', x: p.x, y: p.y, t: .8, text: 'BUMS!' });
    this.stats.falls = (this.stats.falls || 0) + 1;
  };

  // ---------- Stil-point og combo ----------
  G.addStyle = function (name, pts) {
    const c = this.combo || (this.combo = { parts: [], total: 0, last: 0 });
    c.parts.push(name); c.total += pts; c.last = this.time;
    c.mult = 1 + Math.min(4, (c.parts.length - 1) * .5);
    if (pts >= 50) this.audio && this.audio.trick();
  };
  G.bankCombo = function () {
    const c = this.combo; this.combo = null; if (!c) return;
    const total = Math.round(c.total * (c.mult || 1)), kr = Math.round(total / 10);
    this.stats.style = (this.stats.style || 0) + total; this.money += kr;
    if (total >= 30) this.fx.push({ type: 'pow', x: this.player.x, y: this.player.y, t: 1, text: `STIL +${total}  (+${kr} KR)` });
  };

  // ---------- Kaldes hver frame på cyklen ----------
  G.bikeFeel = function (dt, inp, st) {
    const p = this.player, v = st.v;
    if (!this.flags.hintBike) { this.flags.hintBike = 1; this.showFlash('CYKELKUNST', 'Mellemrum/A: hop · Shift/B: skrid · W+S: wheelie · i luften: A/D drej, Q no hands', '#9fe0a0'); }
    if (!p.air) {
      // hop (mellemrum / A)
      if (inp.hopP && v > .5) this.startHop(.42 + Math.min(.3, v * .012), false);
      // ramper
      else for (const r of this.ramps()) {
        if (STB.dist(p.x, p.y, r.x, r.y) < 1.8 && v > 6 && Math.cos(STB.angNorm(p.ang - r.ang)) > .5) { this.startHop(.9 + v * .02, true); this.addStyle('RAMPE', 100); break; }
      }
      // trapper bliver til hop
      if (!p.air && v > 5 && this.onSteps(p.x, p.y) && this.time - (p.stepT || 0) > 1) { p.stepT = this.time; this.startHop(.6, false); this.addStyle('TRAPPEHOP', 150); }
    }
    if (p.air > 0) {
      p.air -= dt;
      const k = STB.clamp(1 - p.air / p.airT, 0, 1);
      p.h = Math.sin(Math.PI * k) * p.airH;
      if (inp.weapon) p.noHands = true;
      // over ting i luften
      for (const o of [...this.peds, ...(this.cyclists || [])]) if (STB.dist(o.x, o.y, p.x, p.y) < 1.3 && this.time - (o._jumped || -9) > 2) { o._jumped = this.time; this.addStyle(o.dog ? 'OVER EN HUND' : 'OVER EN FODGÆNGER', 60); o.talk && o.talk(STB.pick(['WOW!', 'Hvad i...?!', 'Vildt!'])); }
      for (const bn of this.world.benches) if (STB.dist(bn.x, bn.y, p.x, p.y) < 1.4 && this.time - (bn._jumped || -9) > 2) { bn._jumped = this.time; this.addStyle('BÆNKEHOP', 50); }
      for (const c of this.cars) if (p.h > .9 && STB.dist(c.x, c.y, p.x, p.y) < 1.8 && this.time - (c._jumped || -9) > 2) { c._jumped = this.time; this.addStyle('OVER EN BIL!', 200); }
      if (p.air <= 0) this.land();
      if (p.mode !== 'bike') return;
    } else p.h = 0;
    // skrid
    if (st.skid) {
      p.skidT = (p.skidT || 0) + dt;
      this.skidMark(st.ox, st.oy, p.x, p.y, p.ang);
      if (Math.random() < dt * 12) this.dust(p.x - Math.cos(p.ang) * .8, p.y - Math.sin(p.ang) * .8, 1, this.env.rain > .5 ? '#9fc4e8' : '#b8ac98');
      if (Math.random() < dt * 4) this.audio && this.audio.skid();
    } else if (p.skidT) { if (p.skidT > .5) this.addStyle('SKRID', Math.round(p.skidT * 40)); p.skidT = 0; }
    // wheelie
    if (st.wheelie) p.wheelT = (p.wheelT || 0) + dt;
    else if (p.wheelT) { if (p.wheelT > .6) this.addStyle('WHEELIE', Math.round(p.wheelT * 60)); p.wheelT = 0; }
    // vandsprøjt bag cyklen i regn
    if (this.env.rain > .5 && v > 7 && Math.random() < dt * 10) this.dust(p.x - Math.cos(p.ang) * .9, p.y - Math.sin(p.ang) * .9, 2, '#bcd8f0');
    // combo afsluttes, når der går lidt tid
    if (this.combo && !p.air && !st.skid && !st.wheelie && this.time - this.combo.last > 2.2) this.bankCombo();
  };

  // ---------- Bremsespor og partikler ----------
  G.skidMark = function (x0, y0, x1, y1, ang) {
    const nx = -Math.sin(ang) * .22, ny = Math.cos(ang) * .22;
    (this.skids = this.skids || []).push({ x0: x0 + nx, y0: y0 + ny, x1: x1 + nx, y1: y1 + ny, t: this.time }, { x0: x0 - nx, y0: y0 - ny, x1: x1 - nx, y1: y1 - ny, t: this.time });
    if (this.skids.length > 700) this.skids.splice(0, 100);
  };
  G.dust = function (x, y, n, col) {
    const ps = this.parts = this.parts || [];
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = .6 + Math.random() * 1.6; ps.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: .5 + Math.random() * .3, col }); }
    if (ps.length > 300) ps.splice(0, ps.length - 300);
  };
  G.updateParts = function (dt) {
    this.parts = (this.parts || []).filter(q => (q.t -= dt) > 0);
    for (const q of this.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= .9; q.vy *= .9; }
  };
  G.drawBikeFeelGround = function (r) {
    const g = r.lctx, now = this.time;
    // bremsespor
    if (this.skids && this.skids.length) {
      g.lineWidth = 1;
      for (const s of this.skids) {
        const age = now - s.t; if (age > 30) continue;
        const [ax, ay] = r.P(s.x0, s.y0), [bx, by] = r.P(s.x1, s.y1);
        g.strokeStyle = `rgba(20,20,22,${.35 * (1 - age / 30)})`; g.beginPath(); g.moveTo(Math.round(ax) + .5, Math.round(ay) + .5); g.lineTo(Math.round(bx) + .5, Math.round(by) + .5); g.stroke();
      }
    }
    // ramper og bænke
    for (const rp of this.ramps()) if (Math.abs(rp.x - r.cx) < 120 && Math.abs(rp.y - r.cy) < 80) r.sprite(rampImg, rp.x, rp.y, rp.ang);
    for (const bn of this.world.benches) if (Math.abs(bn.x - r.cx) < 120 && Math.abs(bn.y - r.cy) < 80) r.sprite(benchImg, bn.x, bn.y, bn.ang);
    // skygge under Lea, når hun er i luften
    const p = this.player;
    if (p.h > .05) { const [sx, sy] = r.P(p.x, p.y), s = Math.max(2, 5 - p.h * 1.5); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(Math.round(sx), Math.round(sy), s + 2, s, 0, 0, 7); g.fill(); }
  };
  G.drawParts = function (r) {
    const g = r.lctx;
    for (const q of this.parts || []) { const [sx, sy] = r.P(q.x, q.y); g.globalAlpha = Math.min(1, q.t * 2); g.fillStyle = q.col; g.fillRect(Math.round(sx), Math.round(sy), 1, 1); }
    g.globalAlpha = 1;
  };
  // ramper på minikortet
  const baseExtra = G.extraMarkers;
  G.extraMarkers = function () { const p = this.player; return baseExtra.call(this).concat(this.ramps().filter(r => STB.dist(r.x, r.y, p.x, p.y) < 130).map(r => ({ x: r.x, y: r.y, col: '#a8784a' }))); };
})();
