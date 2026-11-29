'use strict';
// Fase 7: liv i byen. Klap hunden, bip-tale, flere slags folk, svaner, katte, krager, S-tog og busser.
(function () {
  const A = STB.Art, G = STB.Game.prototype, TAU = Math.PI * 2;
  const mk = A.mk, R = A.R;

  // ---------- Klap hunden ----------
  const baseFoot = G.footInteract;
  G.footInteract = function (dt, inp) {
    const p = this.player;
    let dog = null, owner = null, bd = 1.7;
    for (const ped of this.peds) if (ped.dog) { const d = STB.dist(ped.dog.x, ped.dog.y, p.x, p.y); if (d < bd) { bd = d; dog = ped.dog; owner = ped; } }
    if (dog && !this.nearestBike(1.2)) {
      this.prompt = 'E: Klap hunden';
      if (inp.interactP) {
        dog.happy = 2.5; dog.barkT = 6; this.stats.dogsPetted = (this.stats.dogsPetted || 0) + 1;
        this.fx.push({ type: 'pow', x: dog.x, y: dog.y, t: 1, text: STB.pick(['♥ GODE HUND!', '♥ HVEM ER EN GOD HUND?', '♥ NUSSER!', '♥ VOV!']) });
        for (let i = 0; i < 6; i++) this.dust(dog.x, dog.y - .3, 1, '#ff7ec0');
        if (Math.random() < .6) owner.talk(STB.pick(['Hun hedder Bølle!', 'Han elsker at blive klappet!', 'Pas på, han slikker!', 'Det er en redningshund. Fra internat.', 'Sig hej til Fido!']));
        this.audio && this.audio.pickup();
      }
      return;
    }
    return baseFoot.call(this, dt, inp);
  };

  // ---------- Bip-tale: talebobler får bip i figurens tonehøjde ----------
  const baseBubble = G.bubble;
  G.bubble = function (x, y, text, follow) {
    baseBubble.call(this, x, y, text, follow);
    if (!this.audio || !this.player || STB.dist(x, y, this.player.x, this.player.y) > 45 || this.time - (this._blipT || 0) < .2) return;
    this._blipT = this.time;
    const seed = follow ? (follow._voice || (follow._voice = .6 + Math.random() * 1.2)) : .8 + Math.random() * .8;
    this.audio.blip(seed, Math.min(7, Math.ceil(text.length / 5)));
  };

  // ---------- Flere slags folk ----------
  const P = STB.Ped.prototype, baseU = P.update, baseD = P.draw;
  const rollator = (() => { const c = mk(6, 8), g = c.getContext('2d'); R(g, 0, 0, 1, 8, '#9aa3ad'); R(g, 0, 0, 5, 1, '#9aa3ad'); R(g, 0, 7, 5, 1, '#9aa3ad'); R(g, 4, 0, 2, 2, '#222'); R(g, 4, 6, 2, 2, '#222'); return c; })();
  const scooter = (() => { const c = mk(11, 4), g = c.getContext('2d'); R(g, 1, 1, 9, 2, '#5a5f6a'); R(g, 0, 1, 2, 2, '#111'); R(g, 9, 1, 2, 2, '#111'); R(g, 8, 0, 1, 4, '#c8c8c8'); return c; })();
  P.update = function (dt, Gm) {
    if (this.variant === undefined) {
      const nearSlot = Gm.places.slot && STB.dist(this.x, this.y, Gm.places.slot.x, Gm.places.slot.y) < 200, r = Math.random();
      this.variant = nearSlot && r < .35 ? 'tourist' : r < .08 ? 'kid' : r < .16 ? 'jogger' : r < .24 ? 'elder' : r < .29 ? 'scooter' : 'normal';
      if (this.variant === 'jogger') { this.speed *= 2.3; this.shirt = STB.pick(['#39ff14', '#ff3fa0', '#00e5ff', '#ffe14d']); this.frames = [0, 1, 2, 3].map(f => A.person({ shirt: this.shirt, hair: this.hair, skin: this.skin, frame: f })); }
      if (this.variant === 'elder') { this.speed *= .45; this.hair = '#d8d8d8'; this.frames = [0, 1, 2, 3].map(f => A.person({ shirt: this.shirt, hair: '#d8d8d8', skin: this.skin, frame: f })); }
      if (this.variant === 'scooter') this.speed *= 3.2;
      if (this.variant === 'kid') this.speed *= 1.2;
      if (this.variant === 'tourist') { this.speed *= .7; this.photoT = Math.random() * 6; }
    }
    baseU.call(this, dt, Gm);
    if (this.variant === 'tourist' && this.state === 'walk') {
      this.photoT -= dt;
      if (this.photoT <= 0) { this.photoT = 5 + Math.random() * 8; this.flashT = .15; if (Math.random() < .3 && STB.dist(this.x, this.y, Gm.player.x, Gm.player.y) < 25) this.talk(STB.pick(['So beautiful!', 'Smil, cykeltyv!', 'Wunderbar!', 'Selfie!'])); }
      if (this.flashT > 0) this.flashT -= dt;
    }
    if (this.dog && this.dog.happy > 0) this.dog.happy -= dt;
  };
  P.draw = function (r) {
    const v = this.variant;
    if (v === 'kid' && this.state !== 'down') { r.sprite(this.frames[Math.floor(this.anim) % 4], this.x, this.y, this.ang, 0, .7); }
    else baseD.call(this, r);
    if (this.state === 'down') return;
    if (v === 'elder') r.sprite(rollator, this.x + Math.cos(this.ang) * .7, this.y + Math.sin(this.ang) * .7, this.ang);
    if (v === 'scooter') r.sprite(scooter, this.x, this.y, this.ang);
    if (v === 'tourist' && this.flashT > 0) { const [sx, sy] = r.P(this.x + Math.cos(this.ang) * .6, this.y + Math.sin(this.ang) * .6, 1.5); r.lctx.fillStyle = '#fff'; r.lctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 3, 3); }
    if (this.dog && this.dog.happy > 0 && Math.floor(this.dog.happy * 4) % 2) { const [sx, sy] = r.P(this.dog.x, this.dog.y, 1); r.lctx.fillStyle = '#ff7ec0'; r.lctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 4, 3, 2); r.lctx.fillRect(Math.round(sx), Math.round(sy) - 2, 1, 1); }
  };

  // ---------- Svaner, katte og krager ----------
  const swanImg = (() => { const c = mk(13, 11), g = c.getContext('2d'); R(g, 2, 3, 7, 5, '#f4f4f0'); R(g, 3, 4, 5, 3, '#ffffff'); R(g, 9, 5, 2, 1, '#f4f4f0'); R(g, 10, 4, 2, 2, '#f4f4f0'); R(g, 12, 5, 1, 1, '#ff8a00'); return c; })();
  const crowImg = [0, 1].map(f => { const c = mk(7, 7), g = c.getContext('2d'); R(g, 2, 2, 3, 3, '#1a1a1e'); R(g, 5, 3, 1, 1, '#3a3a40'); if (f) { R(g, 2, 0, 2, 2, '#1a1a1e'); R(g, 2, 5, 2, 2, '#1a1a1e'); } return c; });
  const catImg = ['#e67e22', '#1a1a1a', '#8a8a8a', '#f4f4f0'].map(col => { const c = mk(8, 6), g = c.getContext('2d'); R(g, 1, 1, 4, 4, col); R(g, 5, 1, 2, 3, col); R(g, 5, 0, 1, 1, col); R(g, 6, 0, 1, 1, col); R(g, 0, 3, 1, 2, col); R(g, 6, 2, 1, 1, '#2ecc71'); return c; });
  G.updateCritters = function (dt) {
    const w = this.world, p = this.player;
    // svaner (kun store søer) – de flygter ikke, de hvæser
    this.swans = (this.swans || []).filter(s => STB.dist(s.x, s.y, p.x, p.y) < 260);
    if (this.swans.length < 3 && Math.random() < .03) {
      const lakes = w.waters.filter(a => (a.bb[2] - a.bb[0]) > 60 && STB.dist((a.bb[0] + a.bb[2]) / 2, (a.bb[1] + a.bb[3]) / 2, p.x, p.y) < 300);
      const a = lakes.length && STB.pick(lakes);
      if (a) for (let k = 0; k < 10; k++) { const x = a.bb[0] + Math.random() * (a.bb[2] - a.bb[0]), y = a.bb[1] + Math.random() * (a.bb[3] - a.bb[1]); if (STB.pip(x, y, a.ring) && !a.inner.some(r => STB.pip(x, y, r))) { this.swans.push({ x, y, ang: Math.random() * TAU, a, hissT: 0 }); break; } }
    }
    for (const s of this.swans) {
      s.ang += (Math.random() - .5) * dt * .6; const nx = s.x + Math.cos(s.ang) * .4 * dt, ny = s.y + Math.sin(s.ang) * .4 * dt;
      if (STB.pip(nx, ny, s.a.ring) && !s.a.inner.some(r => STB.pip(nx, ny, r))) { s.x = nx; s.y = ny; } else s.ang += 2;
      s.hissT -= dt; if (s.hissT <= 0 && STB.dist(s.x, s.y, p.x, p.y) < 6) { s.hissT = 5; this.bubble(s.x, s.y, STB.pick(['HVÆÆÆS!', 'Hss!', 'Mit vand!'])); }
    }
    // krager på græs: letter, når Lea kommer
    this.crows = (this.crows || []).filter(c => STB.dist(c.x, c.y, p.x, p.y) < 200 && !(c.fly && c.ft > 2.5));
    if (this.crows.length < 8 && Math.random() < .04) {
      const a = Math.random() * TAU, d = 40 + Math.random() * 80, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      if (!w.blocked(x, y, .5) && !w.inWater(x, y)) for (let i = 0; i < 3; i++) this.crows.push({ x: x + Math.random() * 3, y: y + Math.random() * 3, ang: Math.random() * TAU, fly: false, ft: 0, peck: Math.random() });
    }
    for (const c of this.crows) {
      if (!c.fly && STB.dist(c.x, c.y, p.x, p.y) < 6) { c.fly = true; c.ang = Math.atan2(c.y - p.y, c.x - p.x) + (Math.random() - .5); }
      if (c.fly) { c.ft += dt; c.x += Math.cos(c.ang) * 11 * dt; c.y += Math.sin(c.ang) * 11 * dt; } else c.peck += dt;
    }
    // katte på tage (nogle få pr. område), sidder stille og kigger på Lea
    if (!w.cats) {
      const rnd = STB.rng(99); w.cats = [];
      for (const b of w.buildings) if (b.roof === 'pitched' && rnd() < .012) w.cats.push({ b, x: b.cx + (rnd() - .5) * 2, y: b.cy + (rnd() - .5) * 2, col: Math.floor(rnd() * 4) });
    }
  };
  G.drawCritters = function (r) {
    for (const s of this.swans || []) r.sprite(swanImg, s.x, s.y, s.ang);
    for (const c of this.crows || []) r.sprite(crowImg[c.fly ? Math.floor(c.ft * 10) % 2 : 0], c.x, c.y, c.ang, c.fly ? Math.min(4, c.ft * 3) : 0);
  };
  // katte tegnes efter bygningerne, oven på tagene
  const baseOver = G.drawOverlays;
  G.drawOverlays = function (r) {
    baseOver.call(this, r);
    const p = this.player;
    for (const c of this.world.cats || []) {
      if (Math.abs(c.x - r.cx) > 90 || Math.abs(c.y - r.cy) > 60) continue;
      r.sprite(catImg[c.col], c.x, c.y, Math.atan2(p.y - c.y, p.x - c.x), c.b.h + .2);
    }
  };

  // ---------- S-tog på skinnerne ----------
  const trainCar = (() => {
    const L = 21 * 6, W = 19, c = mk(L, W), g = c.getContext('2d');
    R(g, 0, 0, L, W, '#111'); R(g, 1, 1, L - 2, W - 2, '#b0151a'); R(g, 1, 1, L - 2, 3, '#d42a2f');
    for (let x = 6; x < L - 6; x += 9) R(g, x, 5, 6, W - 10, '#1b2433');
    R(g, 2, 6, 3, W - 12, '#e8e4dc'); R(g, L - 5, 6, 3, W - 12, '#e8e4dc');
    return c;
  })();
  G.railLines = function () {
    const w = this.world; if (w.rails) return w.rails;
    const seen = new Set(), out = [];
    for (const [, list] of w.renderGrid.map) for (const it of list) {
      if (it.cat !== 'rail' || seen.has(it) || it.k === 'disused' || it.k === 'abandoned') continue; seen.add(it);
      const pts = it.pts, cum = [0]; for (let i = 2; i < pts.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]));
      if (cum[cum.length - 1] > 250) out.push({ pts, cum, len: cum[cum.length - 1] });
    }
    return (w.rails = out);
  };
  const along = (ln, s) => {
    s = STB.clamp(s, 0, ln.len); let i = 1; while (i < ln.cum.length - 1 && ln.cum[i] < s) i++;
    const t = (s - ln.cum[i - 1]) / ((ln.cum[i] - ln.cum[i - 1]) || 1), x0 = ln.pts[(i - 1) * 2], y0 = ln.pts[(i - 1) * 2 + 1], x1 = ln.pts[i * 2], y1 = ln.pts[i * 2 + 1];
    return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, ang: Math.atan2(y1 - y0, x1 - x0) };
  };
  G.updateTrains = function (dt) {
    const p = this.player;
    this.trains = (this.trains || []).filter(t => t.s < t.ln.len + 90);
    this.trainT = (this.trainT || 8) - dt;
    if (this.trainT <= 0 && this.trains.length < 2) {
      this.trainT = 15 + Math.random() * 15;
      const near = this.railLines().filter(ln => { for (let i = 0; i < ln.pts.length; i += 6) if (STB.dist(ln.pts[i], ln.pts[i + 1], p.x, p.y) < 250) return true; return false; });
      if (near.length) { const ln = STB.pick(near); this.trains.push({ ln, s: -80, v: 16, dir: Math.random() < .5 ? 1 : -1 }); this.trainsSeen = (this.trainsSeen || 0) + 1; this.audio && this.audio.trainPass(); }
    }
    for (const t of this.trains) {
      t.s += t.v * dt;
      for (let k = 0; k < 4; k++) {
        const s = t.dir > 0 ? t.s - k * 21.5 : t.ln.len - (t.s - k * 21.5), q = along(t.ln, s);
        if (s < 0 || s > t.ln.len) continue;
        if (STB.dist(q.x, q.y, p.x, p.y) < 5 && Math.abs(-(p.x - q.x) * Math.sin(q.ang) + (p.y - q.y) * Math.cos(q.ang)) < 2 && p.stun <= 0) {
          this.crash('TOGET! Av!'); const nx = -Math.sin(q.ang), ny = Math.cos(q.ang); this.move(p, nx * 3, ny * 3, .35);
        }
      }
    }
  };
  STB.trainPos = (t, k) => along(t.ln, t.dir > 0 ? t.s - k * 21.5 : t.ln.len - (t.s - k * 21.5));
  G.drawTrains = function (r) {
    for (const t of this.trains || []) for (let k = 0; k < 4; k++) {
      const s = t.dir > 0 ? t.s - k * 21.5 : t.ln.len - (t.s - k * 21.5);
      if (s < 0 || s > t.ln.len) continue;
      const q = along(t.ln, s); r.sprite(trainCar, q.x, q.y, q.ang + (t.dir > 0 ? 0 : Math.PI), .5);
    }
  };

  // ---------- Busser ----------
  const busImg = (() => {
    const L = 60, W = 16, c = mk(L, W), g = c.getContext('2d');
    R(g, 0, 0, L, W, '#111'); R(g, 1, 1, L - 2, W - 2, '#f2c94c'); R(g, 1, 1, L - 2, 2, '#ffe680');
    for (let x = 6; x < L - 10; x += 7) R(g, x, 3, 5, W - 6, '#2a3550');
    R(g, L - 6, 3, 4, W - 6, '#1b2433'); R(g, L - 1, 2, 1, 3, '#fff4b0'); R(g, L - 1, W - 5, 1, 3, '#fff4b0');
    return c;
  })();
  const baseSpawn = G.spawn;
  G.spawn = function (initial) {
    baseSpawn.call(this, initial);
    for (const c of this.cars) if (c.bus === undefined) { c.bus = !c.police && Math.random() < .1; if (c.bus) c.img = busImg; }
  };

  // ---------- Kobling til spillet ----------
  const baseHot = G.updateHotdogs, baseHotDraw = G.drawHotdogs;
  G.updateHotdogs = function () { baseHot.call(this); const dt = this._dt || 1 / 60; this.updateCritters(dt); this.updateTrains(dt); };
  G.drawHotdogs = function (r) { baseHotDraw.call(this, r); this.drawTrains(r); this.drawCritters(r); };
})();
