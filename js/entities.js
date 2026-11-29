'use strict';
// Cykler, fodgængere og biler.
(function () {
  const A = STB.Art;
  const SKIN = ['#f1c9a5', '#e8b48a', '#c98e62', '#8d5a3b', '#5c3a26'];
  const HAIR = ['#2a1a10', '#4a2a16', '#7a4a2a', '#c8a060', '#1a1a1a', '#8a8a8a', '#b04a20'];
  const SHIRT = ['#3f7fd9', '#f2c94c', '#9b51e0', '#27ae60', '#eb5757', '#2d3436', '#e0e0e0', '#16a085', '#d35400', '#6c5ce7', '#795548'];
  const BIKECOL = ['#20a060', '#c03030', '#f5d90a', '#3060c0', '#111111', '#e0e0e0', '#8a8a8a', '#e67e22', '#6a3d9a', '#2c3e50'];
  const VALUE = { city: 150, racer: 600, bmx: 250, cargo: 800, el: 1200, police: 1500, christiania: 1400, tandem: 900, dame: 300, fixie: 700, bycykel: 400, mtb: 650 };

  const spriteCache = new Map();
  const cached = (key, fn) => { let s = spriteCache.get(key); if (!s) { s = fn(); spriteCache.set(key, s); } return s; };

  STB.Bike = class {
    constructor(x, y, ang, type, col, locked) {
      this.x = x; this.y = y; this.ang = ang; this.type = type; this.col = col;
      this.locked = locked; this.v = 0; this.vx = 0; this.vy = 0; this.rider = null; this.stolen = false;
      this.spec = A.BIKE_TYPES[type]; this.value = VALUE[type];
      this.img = cached('b' + type + col, () => A.bike(type, col));
    }
    get name() { return this.spec.name; }
    draw(r) { if (!this.rider) r.sprite(this.img, this.x, this.y, this.ang); }
  };
  STB.randomBikeType = function (rnd) {
    const v = rnd; return v < .42 ? 'city' : v < .55 ? 'racer' : v < .63 ? 'bmx' : v < .71 ? 'el' : v < .76 ? 'cargo' : v < .81 ? 'dame' : v < .86 ? 'mtb' : v < .9 ? 'fixie' : v < .94 ? 'bycykel' : v < .975 ? 'christiania' : 'tandem';
  };
  STB.randomBikeCol = rnd => BIKECOL[Math.floor(rnd * BIKECOL.length)];

  // ---------- Fodgængere ----------
  STB.Ped = class {
    constructor(world, node, rnd) {
      this.world = world;
      this.shirt = STB.pick(SHIRT, rnd()); this.hair = STB.pick(HAIR, rnd()); this.skin = STB.pick(SKIN, rnd());
      this.frames = [0, 1, 2, 3].map(f => cached(`p${this.shirt}${this.hair}${this.skin}${f}`, () => A.person({ shirt: this.shirt, hair: this.hair, skin: this.skin, frame: f, pony: rnd() < .3 })));
      this.down = cached(`pd${this.shirt}${this.hair}`, () => A.personDown({ shirt: this.shirt, hair: this.hair }));
      this.a = node; const e = STB.pick(node.adj, rnd()); this.b = world.pedGraph.nodes[e.n]; this.edge = e;
      this.t = rnd(); this.side = rnd() < .5 ? -1 : 1; this.speed = 2.4 + rnd() * 1.1;
      this.state = 'walk'; this.timer = 0; this.hp = 30; this.anim = rnd() * 4; this.say = null; this.sayT = 0;
      this.place();
    }
    offset() { const r = this.edge.r; return r.st.car ? (r.w / 2 + r.st.side * .55) : (r.w * .25); }
    place() {
      const a = this.a, b = this.b, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L, ny = dx / L, o = this.offset() * this.side;
      this.x = a.x + dx * this.t + nx * o; this.y = a.y + dy * this.t + ny * o; this.ang = Math.atan2(dy, dx); this.L = L;
    }
    talk(txt, t = 3) { this.say = txt; this.sayT = t; }
    update(dt, G) {
      if (this.sayT > 0) this.sayT -= dt;
      if (this.state === 'down') { this.timer -= dt; if (this.timer <= 0 && this.hp > 0) { this.state = 'flee'; this.timer = 5; } return; }
      if (this.state === 'flee') {
        this.timer -= dt;
        const p = G.player, dx = this.x - p.x, dy = this.y - p.y, L = Math.hypot(dx, dy) || 1;
        const sp = 8.5 * dt; let nx = this.x + dx / L * sp, ny = this.y + dy / L * sp;
        if (!this.world.blocked(nx, ny, .3)) { this.x = nx; this.y = ny; } else if (!this.world.blocked(nx, this.y, .3)) this.x = nx; else if (!this.world.blocked(this.x, ny, .3)) this.y = ny;
        this.ang = Math.atan2(dy, dx); this.anim += dt * 10;
        if (this.timer <= 0) { // tilbage på fortovet
          const n = this.world.nearestNode(this.world.pedGraph, this.x, this.y, 60);
          if (n) { this.a = n; this.edge = STB.pick(n.adj); this.b = this.world.pedGraph.nodes[this.edge.n]; this.t = 0; this.state = 'walk'; }
          else this.timer = 3;
        }
        return;
      }
      this.anim += dt * this.speed * 4;
      this.t += this.speed * dt / (this.L || 1);
      if (this.t >= 1) {
        const prev = this.a; this.a = this.b;
        const opts = this.a.adj.filter(e => this.world.pedGraph.nodes[e.n] !== prev);
        this.edge = STB.pick(opts.length ? opts : this.a.adj); this.b = this.world.pedGraph.nodes[this.edge.n]; this.t = 0;
      }
      this.place();
    }
    scare(G, txt) {
      if (this.state === 'down') return;
      this.state = 'flee'; this.timer = 5 + Math.random() * 3;
      if (txt) this.talk(txt);
    }
    draw(r) {
      if (this.state === 'down') r.sprite(this.down, this.x, this.y, this.ang);
      else r.sprite(this.frames[Math.floor(this.anim) % 4], this.x, this.y, this.ang);
    }
  };

  // ---------- Biler ----------
  // Bilerne kører i højre vognbane, drejer i bløde kurver, respekterer ensretning
  // og skiftes til at køre gennem kryds (ét kryds = én bil ad gangen).
  const CARCOL = ['#2a8f86', '#c0392b', '#2c3e50', '#bdc3c7', '#27ae60', '#f39c12', '#8e44ad', '#1a1a1a', '#ecf0f1', '#7f8c8d', '#2980b9'];
  STB.Car = class {
    constructor(world, node, rnd, police) {
      this.world = world; this.police = !!police;
      this.col = police ? '#ececec' : STB.pick(CARCOL, rnd());
      this.img = cached('c' + this.col + this.police, () => A.car(this.col, this.police));
      this.v = 0; this.honk = 0; this.wait = 0;
      this.startAt(node, rnd);
      this.s = rnd() * this.seg.len * .6; this.evalPos();
    }
    get nodes() { return this.world.carGraph.nodes; }
    okEdge(e) { return !(e.r.ow && !e.f); }
    options(node, prev) {
      const all = node.adj.filter(e => this.okEdge(e));
      const fwd = all.filter(e => this.nodes[e.n] !== prev);
      const main = fwd.filter(e => e.r.kind !== 'service');
      return main.length ? main : fwd.length ? fwd : all.length ? all : node.adj;
    }
    laneOff(e) { return e.r.ow ? 0 : Math.min(e.r.w * .25, 2.2); }
    lanePt(a, b, e, d) {
      const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, o = this.laneOff(e);
      return { x: a.x + ux * d - uy * o, y: a.y + uy * d + ux * o, ux, uy, L };
    }
    rad(L) { return Math.min(5, L / 3); }
    startAt(node, rnd = Math.random) {
      const e = STB.pick(this.options(node, null), rnd());
      this.from = node; this.edge = e; this.to = this.nodes[e.n];
      this.lineSeg(true); this.s = 0; this.evalPos();
    }
    lineSeg(start) {
      const a = this.from, b = this.to, e = this.edge, L = Math.hypot(b.x - a.x, b.y - a.y) || .01;
      const p0 = this.lanePt(a, b, e, start ? 0 : this.rad(L)), p1 = this.lanePt(a, b, e, L - this.rad(L));
      this.seg = { type: 'line', p0, p1, len: Math.max(.01, Math.hypot(p1.x - p0.x, p1.y - p0.y)) };
      // vælg allerede nu, hvor vi skal hen i næste kryds
      this.next = STB.pick(this.options(b, a));
    }
    curveSeg() {
      const node = this.to, e2 = this.next, n2 = this.nodes[e2.n];
      const L2 = Math.hypot(n2.x - node.x, n2.y - node.y) || .01;
      const p0 = this.seg.p1, p2 = this.lanePt(node, n2, e2, this.rad(L2));
      const r1 = this.rad(Math.hypot(this.to.x - this.from.x, this.to.y - this.from.y)), r2 = this.rad(L2);
      const c1x = p0.x + p0.ux * r1, c1y = p0.y + p0.uy * r1, c2x = p2.x - p2.ux * r2, c2y = p2.y - p2.uy * r2;
      const p1 = { x: (c1x + c2x) / 2, y: (c1y + c2y) / 2 };
      const len = Math.max(.01, (Math.hypot(p1.x - p0.x, p1.y - p0.y) + Math.hypot(p2.x - p1.x, p2.y - p1.y)) * .92);
      const turn = Math.abs(STB.angNorm(Math.atan2(p2.uy, p2.ux) - Math.atan2(p0.uy, p0.ux)));
      this.seg = { type: 'curve', p0, p1, p2, len, turn };
    }
    advance() {
      if (this.seg.type === 'line') { this.curveSeg(); return; }
      this.from = this.to; this.edge = this.next; this.to = this.nodes[this.edge.n];
      this.lineSeg(false);
    }
    evalPos() {
      const s = this.seg, t = STB.clamp(this.s / s.len, 0, 1);
      if (s.type === 'line') { this.x = s.p0.x + (s.p1.x - s.p0.x) * t; this.y = s.p0.y + (s.p1.y - s.p0.y) * t; this.ang = Math.atan2(s.p0.uy, s.p0.ux); }
      else {
        const u = 1 - t;
        this.x = u * u * s.p0.x + 2 * u * t * s.p1.x + t * t * s.p2.x; this.y = u * u * s.p0.y + 2 * u * t * s.p1.y + t * t * s.p2.y;
        const dx = 2 * u * (s.p1.x - s.p0.x) + 2 * t * (s.p2.x - s.p1.x), dy = 2 * u * (s.p1.y - s.p0.y) + 2 * t * (s.p2.y - s.p1.y);
        if (dx || dy) this.ang = Math.atan2(dy, dx);
      }
    }
    // Afstand til næste knudepunkt (kun på lige stykker)
    distToNode() { return this.seg.type === 'line' ? this.seg.len - this.s + 2 : 0; }
    update(dt, G) {
      const k = this.edge.r.kind, maxV = k === 'service' ? 10 : k === 'residential' || k === 'living_street' ? 16 : 23;
      let target = maxV;
      if (this.seg.type === 'curve' && this.seg.turn > .5) target = Math.min(target, 8);
      else if (this.seg.type === 'line' && this.distToNode() < 14 && this.next) {
        // sæt farten ned før sving
        const a1 = Math.atan2(this.to.y - this.from.y, this.to.x - this.from.x), n2 = this.nodes[this.next.n];
        const a2 = Math.atan2(n2.y - this.to.y, n2.x - this.to.x);
        if (Math.abs(STB.angNorm(a2 - a1)) > .5) target = Math.min(target, 8 + this.distToNode() * .8);
      }
      // kryds: én bil ad gangen
      const node = this.to, isX = node.adj.length >= 3;
      if (this.held && this.held !== node && Math.hypot(this.x - this.held.x, this.y - this.held.y) > 9) { if (this.held.lock === this) this.held.lock = null; this.held = null; }
      if (isX && this.seg.type === 'line' && this.distToNode() < 12) {
        const free = !node.lock || node.lock === this || G.time - node.lockT > .4 || this.wait > 4;
        if (free) { node.lock = this; node.lockT = G.time; this.held = node; this.wait = 0; }
        else { target = Math.min(target, Math.max(0, (this.distToNode() - 4) * 2)); if (this.v < .5) this.wait += dt; }
      }
      if (this.held && this.held.lock === this) this.held.lockT = G.time;
      // bremser for ting foran
      const fx = Math.cos(this.ang), fy = Math.sin(this.ang);
      const ahead = (ox, oy, rad, reach) => { const dx = ox - this.x, dy = oy - this.y, f = dx * fx + dy * fy, s = Math.abs(-dx * fy + dy * fx); return f > 0 && f < reach && s < rad ? f : 0; };
      const reach = 6 + this.v * .7;
      let gap = 1e9;
      const pf = ahead(G.player.x, G.player.y, 1.8, reach); if (pf) gap = Math.min(gap, pf);
      for (const c of G.cars) if (c !== this) { const f = ahead(c.x, c.y, 1.7, reach); if (f) gap = Math.min(gap, f); }
      for (const p of G.peds) if (p.state !== 'down') { const f = ahead(p.x, p.y, 1.3, reach); if (f) gap = Math.min(gap, f); }
      for (const c of G.cyclists || []) { const f = ahead(c.x, c.y, 1.4, reach); if (f) gap = Math.min(gap, f); }
      if (gap < 1e9) target = Math.min(target, Math.max(0, (gap - 5.5) * 1.6));
      this.v += STB.clamp(target - this.v, -28 * dt, 10 * dt);
      if (pf && pf < 7 && this.v < .5) {
        this.honk += dt;
        if (this.honk > 1.5) { this.honk = -4; G.audio && G.audio.honk(this); G.bubble(this.x, this.y, STB.pick(['Flyt dig!', 'Hallo hallo!', 'Kør nu, for pokker!'])); }
      }
      this.s += this.v * dt;
      let guard = 0;
      while (this.s >= this.seg.len && guard++ < 8) { this.s -= this.seg.len; this.advance(); }
      this.evalPos();
    }
    draw(r) { r.sprite(this.img, this.x, this.y, this.ang); }
  };
  STB.VALUE = VALUE;
})();
