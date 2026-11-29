'use strict';
// Fase 3: låsetyper, GPS-alarmer, betjente på cykel, skjulesteder og Lyssky Lars' alibi.
(function () {
  const A = STB.Art, G = STB.Game.prototype;

  // ---------- Låse ----------
  STB.LOCKS = {
    wire: { name: 'wirelåsen', Name: 'Wirelås', hands: 1.2, cutter: .4, noise: .6 },
    ring: { name: 'ringlåsen', Name: 'Ringlås', hands: 2.4, cutter: .8, noise: .9 },
    chain: { name: 'kædelåsen', Name: 'Kædelås', hands: 4, cutter: 1.4, noise: 1.2 },
    u: { name: 'bøjlelåsen', Name: 'Bøjlelås', hands: 0, cutter: 1.8, noise: 1.1 },
    gps: { name: 'GPS-alarmen', Name: 'GPS-alarm', hands: 2, cutter: 1, noise: 1, gps: true },
  };
  const MIX = {
    city: [['wire', 35], ['ring', 45], ['chain', 10], ['u', 10]],
    bmx: [['wire', 50], ['ring', 40], ['chain', 10]],
    racer: [['ring', 20], ['chain', 25], ['u', 35], ['gps', 20]],
    el: [['ring', 15], ['chain', 20], ['u', 40], ['gps', 25]],
    cargo: [['chain', 40], ['u', 40], ['gps', 20]],
    police: [['u', 100]],
  };
  STB.lockOf = function (Gm, b) {
    if (!b.lockType) {
      const mix = MIX[b.type] || MIX.city, heat = Gm.heatAt ? Gm.heatAt(b.x, b.y) : 0;
      // jo mere Lea har stjålet i kvarteret, jo tungere låse
      const w = mix.map(([k, v]) => [k, k === 'wire' ? v * (1 - heat * .7) : k === 'u' || k === 'gps' || k === 'chain' ? v * (1 + heat * 1.5) : v]);
      let r = Math.random() * w.reduce((s, x) => s + x[1], 0);
      b.lockType = w.find(([, v]) => (r -= v) <= 0)[0];
    }
    return STB.LOCKS[b.lockType];
  };
  // GPS-alarmen hyler, ejeren kommer løbende, og politiet får besked
  G.gpsAlarm = function (b) {
    this.audio && this.audio.siren();
    this.fx.push({ type: 'pow', x: b.x, y: b.y, t: 1.2, text: 'BIIIP BIIIP!' });
    this.bubble(b.x, b.y, 'ALARM! Cyklen er stjålet!');
    this.addWanted(1, true);
    if (this.maybeOwner) { const keep = Math.random; Math.random = () => 0; try { this.maybeOwner(b); } finally { Math.random = keep; } }
  };

  // ---------- Betjent på cykel ----------
  const COP = { shirt: '#d8f030', hair: '#1a1a1a', skin: '#e8b48a' };
  const copBike = A.bike('police', '#f0f0f0'), copRider = [0, 1].map(f => A.rider({ ...COP, frame: f }));
  const copDown = A.personDown(COP);
  const C = STB.Cop.prototype, baseU = C.update, baseD = C.draw;
  C.update = function (dt, Gm) {
    if (this.kind !== 'bikecop') return baseU.call(this, dt, Gm);
    if (this.sayT > 0) this.sayT -= dt;
    if (this.state === 'down') { this.timer -= dt; if (this.timer <= 0 && this.hp > 0) this.state = 'chase'; return; }
    const p = Gm.player, w = Gm.world, dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1;
    if (Gm.wanted === 0) { this.ang += 0; this.x -= dx / d * 6 * dt; this.y -= dy / d * 6 * dt; if (d > 90) this.gone = true; return; }
    // mister sporet, når Lea er skjult og et stykke væk
    if (Gm.hidden && d > 8) { this.searchT = (this.searchT || 0) + dt; if (this.searchT > 2) { this.anim += dt * 3; return; } } else this.searchT = 0;
    const sp = (10.5 - Gm.env.night * 1.5) * dt;
    let want = Math.atan2(dy, dx);
    for (const off of [0, .5, -.5, 1, -1, 1.6, -1.6]) { const a = want + off; if (!w.blocked(this.x + Math.cos(a) * 2, this.y + Math.sin(a) * 2, .5)) { want = a; break; } }
    this.ang += STB.clamp(STB.angNorm(want - this.ang), -4 * dt, 4 * dt);
    if (d > 1.2) { const nx = this.x + Math.cos(this.ang) * sp, ny = this.y + Math.sin(this.ang) * sp; if (!w.blocked(nx, ny, .5)) { this.x = nx; this.y = ny; } }
    this.anim += dt * 8;
    if (Math.random() < dt * .1) this.talk(STB.pick(['Stop! Cykelpolitiet!', 'Jeg har også en cykel, frøken!', 'Ring ring, det er politiet!']));
    if (d < 1.3) {
      const pv = Math.hypot(p.vx, p.vy);
      if (p.mode === 'bike' && pv < 8) Gm.pullOff('Af cyklen, politi!');
      else if (p.mode === 'foot' && pv < 8.5) Gm.arrestT += dt * 1.6;
    }
  };
  C.draw = function (r) {
    if (this.kind !== 'bikecop') return baseD.call(this, r);
    if (this.state === 'down') return r.sprite(copDown, this.x, this.y, this.ang);
    r.sprite(copBike, this.x, this.y, this.ang); r.sprite(copRider[Math.floor(this.anim) % 2], this.x, this.y, this.ang);
  };
  const baseSpawnPolice = G.spawnPolice;
  G.spawnPolice = function () {
    baseSpawnPolice.call(this);
    if (this.wanted <= 0) return;
    const n = this.cops.filter(c => c.kind === 'bikecop' && !c.gone).length;
    if (n >= (this.wanted >= 3 ? 2 : 1) || Math.random() > .25) return;
    const w = this.world, p = this.player, a = Math.random() * 7;
    const nd = w.nearestNode(w.pedGraph, p.x + Math.cos(a) * 70, p.y + Math.sin(a) * 70, 40); if (!nd) return;
    const c = new STB.Cop(nd.x, nd.y, 'bikecop'); c.hp = 50; this.cops.push(c);
  };

  // ---------- Skjulesteder ----------
  G.hideSpot = function () {
    const p = this.player, w = this.world;
    if (p.mode === 'bike' && Math.hypot(p.vx, p.vy) > 3) return null;
    for (const o of w.tallGrid.query(p.x - 6, p.y - 6, p.x + 6, p.y + 6)) {
      if (o.type === 'tree' && Math.hypot(o.x - p.x, o.y - p.y) < o.r) return 'under et træ';
      if (o.roof === 'canopy' && p.x > o.bb[0] && p.x < o.bb[2] && p.y > o.bb[1] && p.y < o.bb[3] && STB.pip(p.x, p.y, o.outer)) return 'i en carport';
    }
    if (w.bikeSpots.some(s => Math.abs(s.x - p.x) < 2 && Math.abs(s.y - p.y) < 2)) return 'mellem cyklerne';
    if (this.peds.filter(q => q.state === 'walk' && STB.dist(q.x, q.y, p.x, p.y) < 4).length >= 3) return 'i menneskemængden';
    return null;
  };
  G.updateHiding = function (dt) {
    const spot = this.wanted > 0 ? this.hideSpot() : null;
    this.hidden = spot; this.hiddenT = spot ? (this.hiddenT || 0) + dt : 0;
    if (spot) {
      this.heatT = (this.heatT || 0) + dt * 1.5; // politiet glemmer hurtigere
      if (this.hiddenT > 3) for (const c of this.cars) if (c.police && c.chase && STB.dist(c.x, c.y, this.player.x, this.player.y) > 12) { c.chase = false; c.keep = false; const n = this.world.nearestNode(this.world.carGraph, c.x, c.y, 80); if (n && n.adj.length) c.startAt(n); }
    }
  };
  // sigtbarhed: skjult = politiet ser kun på kort afstand
  const baseUW = G.updateWanted;
  G.updateWanted = function (dt) { this.updateHiding(dt); return baseUW.call(this, dt); };

  // ---------- Lyssky Lars sælger alibier ----------
  const lars = STB.SHOPS.find(s => s.id === 'lars'), baseOffers = lars.offers;
  lars.offers = Gm => {
    const o = baseOffers(Gm);
    if (Gm.wanted > 0) o.unshift({ text: 'Køb et alibi (politiet glemmer dig)', price: 150 * Gm.wanted, buy: G2 => { G2.wanted = 0; G2.heat = 0; G2.showFlash('ALIBI', '"Hun var hos mig hele aftenen," siger Lars', '#ff9040'); } });
    return o;
  };
})();
