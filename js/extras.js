'use strict';
// Pølsevogne: køb en rød pølse og få liv tilbage.
(function () {
  const A = STB.Art;
  // Pølsevognen ovenfra: vogn med parasol i Dannebrogs farver
  const cart = (() => {
    const c = A.mk(22, 22), g = c.getContext('2d');
    A.R(g, 3, 6, 16, 10, '#111'); A.R(g, 4, 7, 14, 8, '#e8e4dc'); A.R(g, 4, 13, 14, 2, '#c0392b');
    A.R(g, 2, 15, 3, 3, '#222'); A.R(g, 17, 15, 3, 3, '#222');
    A.pc(g, 11, 9, 8, '#111'); A.pc(g, 11, 9, 7, '#c8102e');
    A.R(g, 4, 8, 15, 2, '#ffffff'); A.R(g, 9, 2, 2, 15, '#ffffff');
    A.R(g, 10, 8, 2, 2, '#ddd');
    return c;
  })();
  const LINES = ['Én rød med det hele!', 'Ristet eller rå?', 'Og en cocio til?', 'Pølser er grøntsager.', 'Ristede løg? Selvfølgelig.'];
  const SPOTS = {
    hillerod: [[55.9272, 12.3098], [55.9297, 12.3003], [55.9338, 12.3040], [55.9372, 12.3500]],
    allerod: [[55.8714, 12.3560], [55.8728, 12.3600]],
  };
  const G = STB.Game.prototype;
  G.hotdogStands = function () {
    const w = this.world;
    if (w.hotdogs) return w.hotdogs;
    w.hotdogs = (SPOTS[this.worldName] || []).map(([la, lo]) => {
      const [x, y] = w.ll(la, lo), n = w.nearestNode(w.pedGraph, x, y, 80);
      let sx = n ? n.x : x, sy = n ? n.y : y;
      if (n && n.adj.length) { const m = w.pedGraph.nodes[n.adj[0].n], L = Math.hypot(m.x - n.x, m.y - n.y) || 1, e = n.adj[0]; const off = e.r.st.car ? e.r.w / 2 + e.r.st.side * .5 : 1.5; sx += -(m.y - n.y) / L * off; sy += (m.x - n.x) / L * off; }
      const [fx, fy] = w.freeSpot(sx, sy, 1);
      return { x: fx, y: fy };
    });
    return w.hotdogs;
  };
  G.updateHotdogs = function () {
    const p = this.player, inp = this.input.state;
    for (const s of this.hotdogStands()) {
      if (STB.dist(p.x, p.y, s.x, s.y) > 3 || p.mode !== 'foot') continue;
      this.prompt = p.hp >= 100 ? 'Pølsevognen: Kom igen, når du er sulten' : 'E: Køb en rød pølse med det hele (25 kr, +40 liv)';
      if (inp.interactP && p.hp < 100) {
        if (this.money < 25) { this.bubble(s.x, s.y, 'Ingen penge, ingen pølse!'); continue; }
        this.money -= 25; p.hp = Math.min(100, p.hp + 40);
        this.bubble(s.x, s.y, STB.pick(LINES)); this.fx.push({ type: 'pow', x: p.x, y: p.y, t: .7, text: '+40 LIV' }); this.audio && this.audio.pickup();
      }
    }
  };
  G.drawHotdogs = function (r) { for (const s of this.hotdogStands()) r.sprite(cart, s.x, s.y, 0); };
  const baseExtra = G.extraMarkers;
  G.extraMarkers = function () { return baseExtra.call(this).concat(this.hotdogStands().map(s => ({ x: s.x, y: s.y, col: '#e8e4dc' }))); };
})();

// ---------- Mere liv: heling, ænder og hunde ----------
(function () {
  const A = STB.Art, G = STB.Game.prototype;
  // Lea heler langsomt, når hun ikke er efterlyst og ikke har taget skade et stykke tid
  G.updateRegen = function (dt) {
    const p = this.player;
    if (this._lastHp !== undefined && p.hp < this._lastHp) this._hurtT = this.time;
    if (this.wanted === 0 && p.hp < 100 && p.hp > 0 && this.time - (this._hurtT || -99) > 5) p.hp = Math.min(100, p.hp + 2.5 * dt);
    this._lastHp = p.hp;
  };
  // Ænder: hvid/brun krop, grønt hoved. To billeder: svømmer og flyver.
  const duck = (fly) => { const c = A.mk(9, 9), g = c.getContext('2d'); A.R(g, 2, 3, 5, 3, '#8a6a4a'); A.R(g, 3, 3, 3, 3, '#a8845a'); A.R(g, 6, 3, 2, 2, '#1f7a3a'); A.R(g, 8, 4, 1, 1, '#f2c94c'); if (fly) { A.R(g, 3, 0, 2, 3, '#e8e4dc'); A.R(g, 3, 6, 2, 3, '#e8e4dc'); } return c; };
  const DUCK = [duck(false), duck(true)];
  G.updateDucks = function (dt) {
    const w = this.world, p = this.player;
    this.ducks = (this.ducks || []).filter(d => STB.dist(d.x, d.y, p.x, p.y) < 220 && !(d.fly && d.ft > 3));
    if (this.ducks.length < 10 && Math.random() < .05) {
      const lakes = w.waters.filter(a => (a.bb[2] - a.bb[0]) > 25 && STB.dist((a.bb[0] + a.bb[2]) / 2, (a.bb[1] + a.bb[3]) / 2, p.x, p.y) < 250);
      const a = lakes.length && STB.pick(lakes);
      if (a) for (let k = 0; k < 8; k++) {
        const x = a.bb[0] + Math.random() * (a.bb[2] - a.bb[0]), y = a.bb[1] + Math.random() * (a.bb[3] - a.bb[1]);
        if (STB.pip(x, y, a.ring) && !a.inner.some(r => STB.pip(x, y, r)) && STB.dist(x, y, p.x, p.y) > 30) { this.ducks.push({ x, y, ang: Math.random() * 7, a, fly: false, ft: 0 }); break; }
      }
    }
    for (const d of this.ducks) {
      const dd = STB.dist(d.x, d.y, p.x, p.y);
      if (!d.fly && dd < 7) { d.fly = true; d.ang = Math.atan2(d.y - p.y, d.x - p.x); if (Math.random() < .5) this.bubble(d.x, d.y, 'RAP RAP!'); }
      if (d.fly) { d.ft += dt; d.x += Math.cos(d.ang) * 9 * dt; d.y += Math.sin(d.ang) * 9 * dt; continue; }
      d.ang += (Math.random() - .5) * dt; const nx = d.x + Math.cos(d.ang) * .6 * dt, ny = d.y + Math.sin(d.ang) * .6 * dt;
      if (STB.pip(nx, ny, d.a.ring) && !d.a.inner.some(r => STB.pip(nx, ny, r))) { d.x = nx; d.y = ny; } else d.ang += Math.PI * .7;
    }
  };
  // Hunde der følger nogle af fodgængerne
  const dog = (col, f) => { const c = A.mk(10, 7), g = c.getContext('2d'); A.R(g, 2, 2, 5, 3, col); A.R(g, 7, 2, 2, 3, col); A.R(g, 8, 1, 1, 1, '#111'); A.R(g, 1, f ? 1 : 3, 1, 2, col); A.R(g, 3, f ? 5 : 1, 1, 1, '#222'); A.R(g, 6, f ? 1 : 5, 1, 1, '#222'); return c; };
  const DOGS = ['#8a5a2a', '#1a1a1a', '#e8e0d0', '#c8a060'].map(col => [dog(col, 0), dog(col, 1)]);
  const P = STB.Ped.prototype, baseU = P.update, baseD = P.draw;
  P.update = function (dt, G) {
    baseU.call(this, dt, G);
    if (this.dog === undefined) this.dog = Math.random() < .18 ? { x: this.x, y: this.y, ang: 0, anim: 0, col: Math.floor(Math.random() * DOGS.length), barkT: 0 } : null;
    const d = this.dog; if (!d) return;
    const tx = this.x - Math.cos(this.ang) * 1.4, ty = this.y - Math.sin(this.ang) * 1.4, dx = tx - d.x, dy = ty - d.y, L = Math.hypot(dx, dy);
    if (L > .2) { d.x += dx * Math.min(1, dt * 4); d.y += dy * Math.min(1, dt * 4); d.ang = Math.atan2(dy, dx); d.anim += dt * 10; }
    d.barkT -= dt;
    if (d.barkT <= 0 && STB.dist(d.x, d.y, G.player.x, G.player.y) < 6) { d.barkT = 4 + Math.random() * 4; G.bubble(d.x, d.y, STB.pick(['VOV!', 'VOV VOV!', 'Grrr...'])); }
  };
  P.draw = function (r) {
    baseD.call(this, r);
    if (this.dog && this.state !== 'down') r.sprite(DOGS[this.dog.col][Math.floor(this.dog.anim) % 2], this.dog.x, this.dog.y, this.dog.ang);
  };
  const bu = G.updateHotdogs, bd = G.drawHotdogs;
  G.updateHotdogs = function () { bu.call(this); const dt = 1 / 60; this.updateRegen(this._dt || dt); this.updateDucks(this._dt || dt); };
  G.drawHotdogs = function (r) { bd.call(this, r); for (const d of this.ducks || []) r.sprite(DUCK[d.fly ? 1 : 0], d.x, d.y, d.ang, d.fly ? Math.min(4, d.ft * 3) : 0); };
})();
