'use strict';
// Cyklister i trafikken, at hive folk af cyklen, og ejere der løber efter deres stjålne cykel.
(function () {
  const A = STB.Art;
  const SKIN = ['#f1c9a5', '#e8b48a', '#c98e62', '#8d5a3b'];
  const HAIR = ['#2a1a10', '#4a2a16', '#7a4a2a', '#c8a060', '#1a1a1a', '#8a8a8a', '#b04a20'];
  const SHIRT = ['#3f7fd9', '#f2c94c', '#9b51e0', '#27ae60', '#eb5757', '#2d3436', '#e0e0e0', '#16a085', '#d35400', '#6c5ce7'];
  const cache = new Map();
  const cached = (k, f) => { let v = cache.get(k); if (!v) { v = f(); cache.set(k, v); } return v; };
  const rideable = e => (e.r.st.car && e.r.kind !== 'trunk' && e.r.kind !== 'service') || e.r.kind === 'cycleway' || e.r.kind === 'path';

  STB.Cyclist = class {
    constructor(world, node, rnd) {
      this.world = world;
      this.look = { shirt: STB.pick(SHIRT, rnd()), hair: STB.pick(HAIR, rnd()), skin: STB.pick(SKIN, rnd()), pony: rnd() < .3 };
      this.riderImg = [0, 1].map(f => cached('cy' + JSON.stringify(this.look) + f, () => A.rider({ ...this.look, frame: f })));
      this.bike = new STB.Bike(node.x, node.y, 0, STB.randomBikeType(rnd()), STB.randomBikeCol(rnd()), false);
      this.speed = Math.min(this.bike.spec.max * .45, 6 + rnd() * 3.5); this.v = this.speed;
      this.a = node; const opts = node.adj.filter(rideable); this.edge = STB.pick(opts.length ? opts : node.adj, rnd());
      this.b = world.pedGraph.nodes[this.edge.n]; this.t = rnd(); this.anim = 0; this.bellT = 0;
      this.place();
    }
    offset() { const r = this.edge.r; return r.st.car ? Math.max(.6, r.w / 2 - .9) : r.w * .25; }
    place() {
      const a = this.a, b = this.b, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, o = this.offset();
      const ux = dx / L, uy = dy / L;
      const tx = a.x + dx * this.t - uy * o, ty = a.y + dy * this.t + ux * o, ta = Math.atan2(dy, dx);
      if (this.x === undefined) { this.x = tx; this.y = ty; this.ang = ta; }
      else { this.x += (tx - this.x) * .35; this.y += (ty - this.y) * .35; this.ang += STB.angNorm(ta - this.ang) * .3; }
      this.L = L;
    }
    update(dt, G) {
      // bremser for ting foran
      const fx = Math.cos(this.ang), fy = Math.sin(this.ang);
      const ahead = (o, rad) => { const dx = o.x - this.x, dy = o.y - this.y, f = dx * fx + dy * fy, s = Math.abs(-dx * fy + dy * fx); return f > 0 && f < 7 && s < rad; };
      let block = ahead(G.player, 1.2);
      if (!block) for (const c of G.cars) if (ahead(c, 1.6)) { block = true; break; }
      if (!block) for (const c of G.cyclists) if (c !== this && ahead(c, .9)) { block = true; break; }
      if (!block) for (const p of G.peds) if (p.state !== 'down' && ahead(p, .9)) { block = true; break; }
      this.v += STB.clamp((block ? 0 : this.speed) - this.v, -14 * dt, 4 * dt);
      if (block && ahead(G.player, 1.2) && this.v < 1) {
        this.bellT += dt;
        if (this.bellT > 1.2) { this.bellT = -3; G.audio && G.audio.bell(); G.bubble(this.x, this.y, STB.pick(['Ding ding!', 'Ud af cykelstien!', 'Hallo, cykelsti!']), this); }
      }
      this.t += this.v * dt / (this.L || 1); this.anim += dt * this.v * .8;
      while (this.t >= 1) {
        this.t -= 1; const prev = this.a; this.a = this.b;
        const all = this.a.adj.filter(e => this.world.pedGraph.nodes[e.n] !== prev);
        const ok = all.filter(rideable);
        const optsC = ok.length ? ok : all.length ? all : this.a.adj;
        if (this.flee) { const p = G.player, N = this.world.pedGraph.nodes; this.edge = optsC.slice().sort((e1, e2) => STB.dist(N[e2.n].x, N[e2.n].y, p.x, p.y) - STB.dist(N[e1.n].x, N[e1.n].y, p.x, p.y))[Math.random() < .8 ? 0 : optsC.length - 1]; }
        else this.edge = STB.pick(optsC);
        this.b = this.world.pedGraph.nodes[this.edge.n];
      }
      this.place();
    }
    draw(r) { r.sprite(this.bike.img, this.x, this.y, this.ang); r.sprite(this.riderImg[Math.floor(this.anim) % 2], this.x, this.y, this.ang); }
  };

  // ---------- Fodgænger-tilstand "chase": ejeren løber efter Lea ----------
  const P = STB.Ped.prototype, baseUpdate = P.update;
  P.update = function (dt, G) {
    if (this.state !== 'chase') return baseUpdate.call(this, dt, G);
    if (this.sayT > 0) this.sayT -= dt;
    this.timer -= dt; this.hitT = (this.hitT || 0) - dt;
    const p = G.player, w = this.world, dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1;
    if (this.timer <= 0 || d > 70) { this.state = 'flee'; this.timer = .1; return; }
    const sp = 7.3 * dt, nx = this.x + dx / d * sp, ny = this.y + dy / d * sp;
    if (!w.blocked(nx, ny, .3)) { this.x = nx; this.y = ny; } else if (!w.blocked(nx, this.y, .3)) this.x = nx; else if (!w.blocked(this.x, ny, .3)) this.y = ny;
    this.ang = Math.atan2(dy, dx); this.anim += dt * 9;
    if (Math.random() < dt * .35) this.talk(STB.pick(STB.LINES.owner));
    if (d < 1.1 && this.hitT <= 0) {
      this.hitT = 1.1;
      const pv = Math.hypot(p.vx, p.vy);
      if (p.mode === 'bike' && pv < 5) { G.pullOff('Det er MIN cykel!'); this.timer = Math.min(this.timer, 3); }
      else if (p.mode === 'foot') { p.hp -= 6; G.bubble(p.x, p.y, 'Av!'); G.fx.push({ type: 'pow', x: p.x, y: p.y, t: .6, text: 'DASK!' }); G.audio && G.audio.punch(); }
    }
  };
  P.chase = function (secs, line) { this.state = 'chase'; this.timer = secs; if (line) this.talk(line); };

  // ---------- Udvidelser af spillet ----------
  const G = STB.Game.prototype;
  STB.LINES.owner.push('Stop tyven!', 'Den har jeg selv samlet!', 'Kom her, din lille cykeltyv!', 'Jeg har din nummerplade! ...nej vent');
  G.spawnCyclists = function (initial) {
    const w = this.world, p = this.player;
    this.cyclists = (this.cyclists || []).filter(c => c.keep || STB.dist(c.x, c.y, p.x, p.y) < 200);
    const target = Math.round(10 * (STB.rhythm ? STB.rhythm(this.clock).cyc : 1 - .65 * this.env.night) * (1 - .7 * this.env.rain));
    for (let k = 0; k < 4 && this.cyclists.length < target; k++) {
      const a = Math.random() * 7, d = (initial ? 20 : 60) + Math.random() * 80;
      const n = w.nearestNode(w.pedGraph, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 40);
      if (!n || !n.adj.some(rideable)) continue;
      if (!initial && STB.dist(n.x, n.y, p.x, p.y) < 50) continue;
      this.cyclists.push(new STB.Cyclist(w, n, Math.random));
    }
  };
  G.nearestCyclist = function (maxD) {
    const p = this.player; let best = null, bd = maxD;
    for (const c of this.cyclists || []) { const d = STB.dist(c.x, c.y, p.x, p.y); if (d < bd) { bd = d; best = c; } }
    return best;
  };
  // Cyklisten bliver til en fodgænger (der ligger ned), og cyklen bliver fri
  G.dismountCyclist = function (c, angry) {
    this.cyclists = this.cyclists.filter(x => x !== c);
    const n = this.world.nearestNode(this.world.pedGraph, c.x, c.y, 60) || c.a;
    const ped = new STB.Ped(this.world, n, Math.random);
    ped.x = c.x; ped.y = c.y; ped.ang = c.ang; ped.state = 'down'; ped.timer = 1.4;
    ped.shirt = c.look.shirt; ped.frames = [0, 1, 2, 3].map(f => A.person({ ...c.look, frame: f })); ped.down = A.personDown(c.look);
    ped.angry = angry; this.peds.push(ped);
    const b = c.bike; b.x = c.x; b.y = c.y; b.ang = c.ang; b.world = this.worldName; b.fromCyclist = true; this.bikes.push(b);
    return { ped, bike: b };
  };
  G.updateCyclists = function (dt) {
    const p = this.player, v = Math.hypot(p.vx, p.vy);
    for (const c of this.cyclists || []) {
      c.update(dt, this);
      const d = STB.dist(c.x, c.y, p.x, p.y);
      if (d < 1.1 && p.mode === 'bike' && v > 8 && !(p.air > 0)) { // Lea kører ind i en cyklist
        const { ped } = this.dismountCyclist(c, true); ped.talk(STB.pick(STB.LINES.hit)); ped.timer = 2.5;
        p.vx *= .5; p.vy *= .5; p.spd = (p.spd || 0) * .5; this.audio && this.audio.thud();
        this.fx.push({ type: 'burst', x: c.x, y: c.y, t: .3 }); this.witnessCheck(1, 1, ped);
      }
      for (const car of this.cars) if (car.v > 4 && STB.dist(car.x, car.y, c.x, c.y) < 1.4) { const { ped } = this.dismountCyclist(c, false); ped.talk('AAAV!'); ped.timer = 4; break; }
    }
    // vrede fodgængere, der rejser sig, begynder at jagte Lea
    for (const ped of this.peds) if (ped.angry && ped.state === 'flee') { ped.angry = false; ped.chase(10, STB.pick(STB.LINES.owner)); }
  };
  // Hiv en cyklist af cyklen (E tæt på en cyklist)
  G.cyclistInteract = function (inp) {
    const p = this.player, c = this.nearestCyclist(2.3);
    if (!c) return false;
    this.prompt = 'E: Hiv cyklisten af cyklen';
    if (inp.interactP) {
      const { ped, bike } = this.dismountCyclist(c, true);
      ped.talk(STB.pick(['Hey! HEY!', 'Er du rigtig klog?!', 'Det er røveri!']));
      this.fx.push({ type: 'pow', x: c.x, y: c.y, t: .6, text: 'HIV!' });
      this.addWanted(1, true); this.witnessCheck(1, 1.4, ped);
      bike.locked = false; this.mount(bike);
    }
    return true;
  };
  // En ejer opdager tyveriet og løber efter Lea (oftere om dagen)
  G.maybeOwner = function (b) {
    if (Math.random() > (this.env.night > .5 ? .12 : .3)) return;
    const w = this.world, p = this.player, a = Math.random() * 7;
    const n = w.nearestNode(w.pedGraph, p.x + Math.cos(a) * 14, p.y + Math.sin(a) * 14, 30); if (!n) return;
    const ped = new STB.Ped(w, n, Math.random); ped.chase(14, STB.pick(STB.LINES.owner)); this.peds.push(ped);
  };
})();
