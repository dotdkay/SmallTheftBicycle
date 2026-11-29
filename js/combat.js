'use strict';
// Politi (jagt og anholdelse), skud, molotov og butikker.
(function () {
  const A = STB.Art;
  STB.WEAPONS.push(
    { id: 'pistol', name: 'Pistol', gun: true, rate: .35, dmg: 34, spread: .05, speed: 60, range: 30 },
    { id: 'smg', name: 'Maskinpistol', gun: true, rate: .09, dmg: 18, spread: .12, speed: 60, range: 26 },
    { id: 'molotov', name: 'Molotov', throw: true, rate: .9, dmg: 40 },
  );
  const COP_LOOK = { shirt: '#d8f030', hair: '#1a1a1a', skin: '#e8b48a' };
  const copFrames = [0, 1, 2, 3].map(f => A.person({ ...COP_LOOK, frame: f }));
  const copDown = A.personDown(COP_LOOK);
  const GUARD_LOOK = { shirt: '#3a3a44', hair: '#5a3a24', skin: '#c98e62' };
  const guardFrames = [0, 1, 2, 3].map(f => A.person({ ...GUARD_LOOK, frame: f })), guardDown = A.personDown(GUARD_LOOK);

  // ---------- Betjent til fods ----------
  STB.Cop = class {
    constructor(x, y, kind) { this.kind = kind || 'cop'; this.x = x; this.y = y; this.ang = 0; this.anim = 0; this.hp = 60; this.state = 'chase'; this.shootT = 1 + Math.random(); this.say = null; this.sayT = 0; this.cop = true; this.keep = true; }
    talk(t) { this.say = t; this.sayT = 3; }
    scare() { }
    update(dt, G) {
      if (this.sayT > 0) this.sayT -= dt;
      const p = G.player, w = G.world;
      if (this.state === 'down') { this.timer -= dt; if (this.timer <= 0 && this.hp > 0) this.state = 'chase'; return; }
      const dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1;
      let tx = dx / d, ty = dy / d, sp = (9.4 - G.env.night * 1.1) * (1 - G.env.rain * .1);
      if (G.wanted === 0) { tx = -tx; ty = -ty; sp = 1.6; if (d > 90) this.gone = true; }
      else if (d < .8) sp = 0;
      this.ang = Math.atan2(ty, tx);
      if (sp > 0) {
        const nx = this.x + tx * sp * dt, ny = this.y + ty * sp * dt;
        if (!w.blocked(nx, ny, .3)) { this.x = nx; this.y = ny; }
        else if (!w.blocked(nx, this.y, .3)) this.x = nx; else if (!w.blocked(this.x, ny, .3)) this.y = ny;
        else { const a = this.ang + (Math.random() < .5 ? 1.4 : -1.4); const sx = this.x + Math.cos(a) * sp * dt, sy = this.y + Math.sin(a) * sp * dt; if (!w.blocked(sx, sy, .3)) { this.x = sx; this.y = sy; } }
        this.anim += dt * sp * 2;
      }
      if (G.wanted > 0) {
        if (d < 1.1) {
          const pv = Math.hypot(p.vx, p.vy);
          if (p.mode === 'bike' && pv < 8) { G.pullOff('Ud af sadlen, frøken!'); }
          if (p.mode === 'foot' && pv < 8.5) G.arrestT += dt * 1.6;
        }
        if (Math.random() < dt * .08) this.talk(STB.pick(this.kind === 'guard' ? STB.LINES.guard : STB.LINES.cop));
        if (G.wanted >= 4 && d > 3 && d < 16) {
          this.shootT -= dt;
          if (this.shootT <= 0) { this.shootT = 1.2 + Math.random() * 1.2; G.fire(this, this.ang, { dmg: 4, spread: .18, speed: 55, range: 20 }, true); }
        }
      }
    }
    draw(r) { const g = this.kind === 'guard'; r.sprite(this.state === 'down' ? (g ? guardDown : copDown) : (g ? guardFrames : copFrames)[Math.floor(this.anim) % 4], this.x, this.y, this.ang); }
  };

  // ---------- Politibil i jagt ----------
  const baseUpdate = STB.Car.prototype.update;
  STB.Car.prototype.update = function (dt, G) {
    if (!this.police) return baseUpdate.call(this, dt, G);
    const p = G.player, d = STB.dist(this.x, this.y, p.x, p.y);
    const sight = (60 - 25 * G.env.night) * (1 - .3 * G.env.rain);
    if (G.wanted > 0 && (this.chase || d < sight)) { this.chase = true; this.keep = true; }
    if (this.chase && G.wanted === 0) { // tilbage til normal patrulje
      this.chase = false; this.keep = false; this.dropped = false;
      const n = this.world.nearestNode(this.world.carGraph, this.x, this.y, 80);
      if (n && n.adj.length) this.startAt(n);
    }
    if (!this.chase) return baseUpdate.call(this, dt, G);
    const w = this.world;
    if (this.dropped) { this.v = Math.max(0, this.v - 10 * dt); if (d > 40) this.dropped = false; return; }
    let want = Math.atan2(p.y - this.y, p.x - this.x);
    // undgå bygninger: prøv vinkler omkring ønsket retning
    const look = 5;
    for (const off of [0, .4, -.4, .8, -.8, 1.3, -1.3, 2, -2]) {
      const a = want + off;
      if (!w.blocked(this.x + Math.cos(a) * look, this.y + Math.sin(a) * look, 1)) { want = a; break; }
    }
    this.ang += STB.clamp(STB.angNorm(want - this.ang), -2.6 * dt, 2.6 * dt);
    const target = d < 7 ? 4 : 29;
    this.v += STB.clamp(target - this.v, -24 * dt, 13 * dt);
    const nx = this.x + Math.cos(this.ang) * this.v * dt, ny = this.y + Math.sin(this.ang) * this.v * dt;
    if (!w.blocked(nx, ny, 1)) { this.x = nx; this.y = ny; } else { this.v *= -.3; this.ang += (Math.random() - .5) * 1.5; }
    if (d < 9 && !this.dropped && G.cops.length < 2 + G.wanted) {
      this.dropped = true; this.v = 0;
      for (let i = 0; i < (G.wanted >= 3 ? 2 : 1); i++) {
        const [cx, cy] = w.freeSpot(this.x + Math.cos(this.ang + 1.6) * 2, this.y + Math.sin(this.ang + 1.6) * 2 + i, .35);
        const cop = new STB.Cop(cx, cy); cop.talk(STB.pick(STB.LINES.cop)); G.cops.push(cop);
      }
    }
  };

  // ---------- Udvidelser af spillet ----------
  const G = STB.Game.prototype;
  G.pullOff = function (txt) {
    if (this.player.bike && this.player.bike.up && this.player.bike.up.alarm) { if (this.time - (this._alarmT || 0) > 2) { this._alarmT = this.time; this.bubble(this.player.x, this.player.y, 'BIIIP! Alarm! Hænderne væk!'); this.audio && this.audio.siren(); } return; }
    const p = this.player; if (p.mode !== 'bike') return;
    const b = p.bike; b.rider = null; p.bike = null; p.mode = 'foot'; p.stun = .7; p.vx = p.vy = 0;
    this.bubble(p.x, p.y, txt); this.audio && this.audio.thud();
  };
  G.fire = function (from, ang, spec, hostile) {
    const a = ang + (Math.random() - .5) * spec.spread * 2;
    this.bullets.push({ x: from.x + Math.cos(ang) * .8, y: from.y + Math.sin(ang) * .8, vx: Math.cos(a) * spec.speed, vy: Math.sin(a) * spec.speed, life: spec.range / spec.speed, dmg: spec.dmg, hostile });
    this.flashes.push({ x: from.x + Math.cos(ang) * 1, y: from.y + Math.sin(ang) * 1, t: .06 });
    this.audio && this.audio.shot(hostile);
  };
  G.throwMolotov = function () {
    const p = this.player;
    this.molotovs.push({ x: p.x, y: p.y, tx: p.x + Math.cos(p.ang) * 11, ty: p.y + Math.sin(p.ang) * 11, t: 0 });
    this.audio && this.audio.swing();
  };
  G.updateCombat = function (dt) {
    const w = this.world, p = this.player;
    // kugler
    for (const b of this.bullets) {
      const steps = 3;
      for (let s = 0; s < steps && b.life > 0; s++) {
        b.x += b.vx * dt / steps; b.y += b.vy * dt / steps;
        if (w.isBlockedStatic(b.x, b.y) && !w.inWater(b.x, b.y)) { b.life = 0; this.sparks.push({ x: b.x, y: b.y, t: .15 }); break; }
        if (b.hostile) {
          if (STB.dist(b.x, b.y, p.x, p.y) < .6) { p.hp -= b.dmg; b.life = 0; this.bubble(p.x, p.y, 'Av!'); }
          continue;
        }
        for (const t of [...this.peds, ...this.cops]) {
          if (t.state === 'down' || STB.dist(b.x, b.y, t.x, t.y) > .55) continue;
          t.hp -= b.dmg; t.state = 'down'; t.timer = t.hp > 0 ? 4 : 1e9; b.life = 0;
          if (!t.cop) t.talk(STB.pick(STB.LINES.hit));
          if (t.kind !== 'thug' && t.kind !== 'boss') this.addWanted(t.cop ? 2 : 1, true); break;
        }
        for (const c of this.cars) if (STB.dist(b.x, b.y, c.x, c.y) < 1.4) { b.life = 0; this.sparks.push({ x: b.x, y: b.y, t: .15 }); c.v *= .5; break; }
      }
      b.life -= dt;
    }
    this.bullets = this.bullets.filter(b => b.life > 0);
    this.flashes = this.flashes.filter(f => (f.t -= dt) > 0);
    this.updateFx(dt);
    this.sparks = this.sparks.filter(f => (f.t -= dt) > 0);
    // molotov i luften og ild på jorden
    for (const m of this.molotovs) {
      m.t += dt / .7;
      if (m.t >= 1) { this.fires.push({ x: m.tx, y: m.ty, t: 5 }); this.audio && this.audio.whoosh(); this.addWanted(2, true); }
    }
    this.molotovs = this.molotovs.filter(m => m.t < 1);
    for (const f of this.fires) {
      f.t -= dt;
      for (const t of [...this.peds, ...this.cops]) if (t.state !== 'down' && STB.dist(t.x, t.y, f.x, f.y) < 3) { t.hp -= f.t > 0 ? 25 : 0; t.state = 'down'; t.timer = 5; if (!t.cop) t.talk('DET BRÆNDER!'); }
      for (const ped of this.peds) if (ped.state === 'walk' && STB.dist(ped.x, ped.y, f.x, f.y) < 12) ped.scare(this, 'Brand! BRAND!');
      if (STB.dist(p.x, p.y, f.x, f.y) < 2.5) p.hp -= 18 * dt;
    }
    this.fires = this.fires.filter(f => f.t > 0);
    // betjente
    for (const c of this.cops) c.update(dt, this);
    this.cops = this.cops.filter(c => !c.gone && (c.hp > 0 || STB.dist(c.x, c.y, p.x, p.y) < 120));
    if (this.arrestT > 0) {
      this.arrestT -= dt * .8;
      if (this.arrestT > 1.3) { this.arrestT = 0; this.busted(); }
    }
    for (const c of this.cops) if (c.sayT > 0 && !c.bub) { c.bub = true; this.bubble(c.x, c.y, c.say, c); }
    for (const c of this.cops) if (c.sayT <= 0) c.bub = false;
  };
  // flere politibiler jo flere stjerner
  G.spawnPolice = function () {
    if (this.wanted <= 0) return;
    const w = this.world, p = this.player;
    const chasing = this.cars.filter(c => c.police && c.chase).length;
    if (chasing >= [0, 1, 1, 2, 2, 3][Math.min(5, this.wanted)]) return;
    if (this.nextPoliceT && this.time < this.nextPoliceT) return;
    this.nextPoliceT = this.time + 6;
    for (let k = 0; k < 6; k++) {
      const a = Math.random() * 7, d = 70 + Math.random() * 50;
      const n = w.nearestNode(w.carGraph, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 40);
      if (!n) continue;
      const c = new STB.Car(w, n, Math.random, true); c.chase = true; c.keep = true; this.cars.push(c); return;
    }
  };

  // ---------- Butikker ----------
  STB.SHOPS = [
    { id: 'lars', name: 'Lyssky Lars', where: 'shady', col: '#ff9040', offers: G => {
      const o = [];
      if (!G.weapons.includes('pistol')) o.push({ text: 'Køb pistol + 24 skud', price: 1200, buy: G => { G.weapons.push('pistol'); G.ammo.pistol = (G.ammo.pistol || 0) + 24; } });
      else o.push({ text: 'Køb 24 skud til pistolen', price: 150, buy: G => { G.ammo.pistol += 24; } });
      if (G.missionIdx >= 3) { if (!G.weapons.includes('smg')) o.push({ text: 'Køb maskinpistol + 60 skud', price: 3500, buy: G => { G.weapons.push('smg'); G.ammo.smg = (G.ammo.smg || 0) + 60; } }); else o.push({ text: 'Køb 60 skud til maskinpistolen', price: 300, buy: G => { G.ammo.smg += 60; } }); }
      if (G.missionIdx >= 2) o.push({ text: 'Køb 3 molotovs', price: 600, buy: G => { if (!G.weapons.includes('molotov')) G.weapons.push('molotov'); G.ammo.molotov = (G.ammo.molotov || 0) + 3; } });
      if (!G.weapons.includes('pump')) o.push({ text: 'Køb cykelpumpe', price: 40, buy: G => G.weapons.push('pump') });
      return o;
    } },
    { id: 'frisor', name: 'Salon Ny Lea', where: 'frisor', col: '#ff7ec0', offers: G => [
      { text: 'Nyt tøj og frisure (politiet glemmer dig)', price: 250 + G.wanted * 150, ok: G => G.wanted > 0, buy: G => { G.wanted = 0; G.heat = 0; G.showFlash('NY LEA', 'Ingen genkender dig nu', '#ff7ec0'); G.restyle(); } },
    ] },
    { id: 'smed', name: 'Cykelsmeden', where: 'smed', col: '#4fc0ff', offers: G => [
      { text: 'Køb BMX', price: 900, buy: G => G.giveBike('bmx') },
      { text: 'Køb racercykel', price: 2500, buy: G => G.giveBike('racer') },
      { text: 'Køb elcykel', price: 4500, buy: G => G.giveBike('el') },
      { text: 'Køb ladcykel', price: 3000, buy: G => G.giveBike('cargo') },
    ] },
  ];
  G.giveBike = function (type) {
    const p = this.player, b = new STB.Bike(p.x + 1.5, p.y, p.ang, type, STB.randomBikeCol(Math.random()), false);
    b.mine = true; b.persistent = true; b.world = this.worldName; this.bikes.push(b); this.mount(b);
  };
  G.restyle = function () {
    const looks = [{ shirt: '#ff3fa0', hair: '#e07a2a' }, { shirt: '#2ec4b6', hair: '#1a1a1a' }, { shirt: '#f7d02c', hair: '#8a3ab9' }, { shirt: '#ff6b35', hair: '#f1e3c8' }];
    this.lookIdx = ((this.lookIdx || 0) + 1) % looks.length;
    const L = { ...STB.LEA, ...looks[this.lookIdx] };
    this.player.foot = [0, 1, 2, 3].map(f => A.person({ ...L, frame: f })); this.player.ride = [0, 1].map(f => A.rider({ ...L, frame: f })); this.player.downImg = A.personDown(L);
  };
  G.updateShops = function () {
    const p = this.player, inp = this.input.state;
    for (const s of STB.SHOPS) {
      const at = this.places[s.where]; if (!at) continue;
      this.markers.push({ x: at.x, y: at.y, col: s.col, kind: 'shop' });
      if (STB.dist(p.x, p.y, at.x, at.y) > 3.2 || p.mode !== 'foot') continue;
      const offers = s.offers(this).filter(o => !o.ok || o.ok(this));
      if (!offers.length) { this.prompt = s.name + ': Kom igen senere'; continue; }
      this.shopSel = (this.shopSel || 0) % offers.length;
      if (inp.weaponP) this.shopSel = (this.shopSel + 1) % offers.length;
      const o = offers[this.shopSel];
      this.prompt = `${s.name}: E: ${o.text} (${STB.fmtKr(o.price)})` + (offers.length > 1 ? '  Q: næste' : '');
      if (inp.interactP) {
        if (this.money < o.price) this.bubble(p.x, p.y, 'Det har jeg ikke råd til...');
        else { this.money -= o.price; o.buy(this); this.audio && this.audio.cash(); }
      }
      this.inShop = true;
    }
  };
  G.drawCombat = function (r) {
    const g = r.lctx;
    for (const c of this.cops) c.draw(r);
    for (const f of this.fires) {
      const [sx, sy] = r.P(f.x, f.y);
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4 + this.time * 3, rad = (1 + (i % 4) * .5) * STB.PPM, fl = Math.sin(this.time * 20 + i) * 2;
        g.fillStyle = ['#ffcc33', '#ff7a1a', '#e63a12', '#fff2a0'][i % 4];
        g.fillRect(Math.round(sx + Math.cos(a) * rad), Math.round(sy + Math.sin(a) * rad - fl), 3, 4);
      }
    }
    for (const m of this.molotovs) {
      const x = STB.lerp(m.x, m.tx, m.t), y = STB.lerp(m.y, m.ty, m.t), h = Math.sin(m.t * Math.PI) * 5;
      const [sx, sy] = r.P(x, y, h); g.fillStyle = '#6a3a1a'; g.fillRect(Math.round(sx) - 1, Math.round(sy) - 2, 3, 4); g.fillStyle = '#ffcc33'; g.fillRect(Math.round(sx), Math.round(sy) - 3, 1, 1);
    }
    g.fillStyle = '#fff2a0';
    for (const b of this.bullets) { const [sx, sy] = r.P(b.x, b.y, 1); g.fillRect(Math.round(sx), Math.round(sy), 2, 2); }
    for (const f of this.flashes) { const [sx, sy] = r.P(f.x, f.y, 1); g.fillStyle = '#ffe680'; g.fillRect(Math.round(sx) - 2, Math.round(sy) - 2, 5, 5); }
    for (const f of this.sparks) { const [sx, sy] = r.P(f.x, f.y, 1); g.fillStyle = '#ffffff'; g.fillRect(Math.round(sx), Math.round(sy), 1, 1); g.fillRect(Math.round(sx) + 2, Math.round(sy) - 1, 1, 1); }
  };
  G.combatLights = function (r, on) {
    for (const f of this.fires) { const [x, y] = r.P(f.x, f.y); r.glow(x, y, 8 * STB.PPM, `rgba(255,140,40,${.7 * on})`); }
    for (const f of this.flashes) { const [x, y] = r.P(f.x, f.y); r.glow(x, y, 3 * STB.PPM, `rgba(255,230,140,${.8 * on})`); }
  };
})();

// ---------- Slag-effekter ----------
(function () {
  const G = STB.Game.prototype;
  const WCOL = { fist: '#f1c9a5', pump: '#9aa3ad', bat: '#c89a5a', cutter: '#d03030' };
  G.updateFx = function (dt) {
    this.fx = (this.fx || []).filter(f => (f.t -= dt) > 0);
    const p = this.player; if (p.punchT > 0) p.punchT -= dt;
  };
  G.drawFx = function (r) {
    const g = r.lctx, p = this.player;
    // våben/arm strakt frem mens der slås
    if (p.punchT > 0 && p.mode === 'foot') {
      const wpn = this.weapons[this.weaponIdx] || 'fist', reach = (wpn === 'bat' ? 1.5 : wpn === 'pump' ? 1.2 : .9) * Math.sin((1 - p.punchT / .18) * Math.PI);
      const a = r.P(p.x + Math.cos(p.ang) * .3, p.y + Math.sin(p.ang) * .3), b = r.P(p.x + Math.cos(p.ang) * (.3 + reach), p.y + Math.sin(p.ang) * (.3 + reach));
      g.strokeStyle = WCOL[wpn] || '#f1c9a5'; g.lineWidth = wpn === 'bat' ? 3 : 2; g.beginPath(); g.moveTo(Math.round(a[0]), Math.round(a[1])); g.lineTo(Math.round(b[0]), Math.round(b[1])); g.stroke();
      g.fillStyle = '#000'; g.fillRect(Math.round(b[0]) - 1, Math.round(b[1]) - 1, 3, 3); g.fillStyle = WCOL[wpn] || '#f1c9a5'; g.fillRect(Math.round(b[0]) - 1, Math.round(b[1]) - 1, 2, 2);
    }
    for (const f of this.fx) {
      if (f.type === 'swing') {
        const k = 1 - f.t / .16, c = r.P(f.x, f.y), rad = f.len * STB.PPM;
        g.strokeStyle = `rgba(255,255,255,${.9 * (1 - k)})`; g.lineWidth = 2;
        g.beginPath(); g.arc(Math.round(c[0]), Math.round(c[1]), rad, f.ang - 1 + k * .6, f.ang + .2 + k * .8); g.stroke();
      } else if (f.type === 'burst') {
        const k = 1 - f.t / .3, c = r.P(f.x, f.y);
        for (let i = 0; i < 10; i++) {
          const a = i * .63 + f.x, d = (2 + k * 10) * (1 + (i % 3) * .3);
          g.fillStyle = i % 2 ? '#ffe14d' : '#ffffff';
          g.fillRect(Math.round(c[0] + Math.cos(a) * d), Math.round(c[1] + Math.sin(a) * d), 2, 2);
        }
      }
    }
  };
})();
