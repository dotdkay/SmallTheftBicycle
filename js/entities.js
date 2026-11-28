'use strict';
// Cykler, fodgængere og biler.
(function () {
  const A = STB.Art;
  const SKIN = ['#f1c9a5', '#e8b48a', '#c98e62', '#8d5a3b', '#5c3a26'];
  const HAIR = ['#2a1a10', '#4a2a16', '#7a4a2a', '#c8a060', '#1a1a1a', '#8a8a8a', '#b04a20'];
  const SHIRT = ['#3f7fd9', '#f2c94c', '#9b51e0', '#27ae60', '#eb5757', '#2d3436', '#e0e0e0', '#16a085', '#d35400', '#6c5ce7', '#795548'];
  const BIKECOL = ['#20a060', '#c03030', '#f5d90a', '#3060c0', '#111111', '#e0e0e0', '#8a8a8a', '#e67e22', '#6a3d9a', '#2c3e50'];
  const VALUE = { city: 150, racer: 600, bmx: 250, cargo: 800, el: 1200, police: 1500 };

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
    const v = rnd; return v < .55 ? 'city' : v < .72 ? 'racer' : v < .82 ? 'bmx' : v < .9 ? 'el' : 'cargo';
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
  const CARCOL = ['#2a8f86', '#c0392b', '#2c3e50', '#bdc3c7', '#27ae60', '#f39c12', '#8e44ad', '#1a1a1a', '#ecf0f1', '#7f8c8d', '#2980b9'];
  STB.Car = class {
    constructor(world, node, rnd, police) {
      this.world = world; this.police = !!police;
      this.col = police ? '#ececec' : STB.pick(CARCOL, rnd());
      this.img = cached('c' + this.col + this.police, () => A.car(this.col, this.police));
      this.a = node; this.edge = STB.pick(node.adj, rnd()); this.b = world.carGraph.nodes[this.edge.n];
      this.t = rnd() * .5; this.v = 0; this.ang = 0; this.vis = 0; this.honk = 0;
      this.place(true);
    }
    lane() { return this.edge.r.w * .26; }
    place(snap) {
      const a = this.a, b = this.b, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L, ny = dx / L, o = this.lane();
      this.L = L; this.tx = a.x + dx * this.t + nx * o; this.ty = a.y + dy * this.t + ny * o;
      const ta = Math.atan2(dy, dx);
      if (snap) { this.x = this.tx; this.y = this.ty; this.ang = ta; }
      else { this.x += (this.tx - this.x) * .25; this.y += (this.ty - this.y) * .25; this.ang += STB.angNorm(ta - this.ang) * .2; }
    }
    update(dt, G) {
      const k = this.edge.r.kind, maxV = k === 'service' ? 10 : k === 'residential' || k === 'living_street' ? 16 : 23;
      // bremser for ting foran
      let blockedAhead = false;
      const fx = Math.cos(this.ang), fy = Math.sin(this.ang);
      const check = (ox, oy, rad) => { const dx = ox - this.x, dy = oy - this.y, f = dx * fx + dy * fy, s = Math.abs(-dx * fy + dy * fx); return f > 0 && f < 14 && s < rad; };
      if (check(G.player.x, G.player.y, 1.8)) blockedAhead = true;
      for (const c of G.cars) if (c !== this && check(c.x, c.y, 1.6)) { blockedAhead = true; break; }
      if (!blockedAhead) for (const p of G.peds) if (p.state !== 'down' && check(p.x, p.y, 1.2)) { blockedAhead = true; break; }
      const target = blockedAhead ? 0 : maxV;
      this.v += STB.clamp(target - this.v, -24 * dt, 10 * dt);
      if (blockedAhead && this.v < .5 && check(G.player.x, G.player.y, 1.8)) { this.honk += dt; if (this.honk > 1.5) { this.honk = -4; G.audio && G.audio.honk(this); G.bubble(this.x, this.y, STB.pick(['Flyt dig!', 'Hallo hallo!', 'Kør nu, for pokker!'])); } }
      this.t += this.v * dt / (this.L || 1);
      while (this.t >= 1) {
        this.t -= 1; const prev = this.a; this.a = this.b;
        const opts = this.a.adj.filter(e => this.world.carGraph.nodes[e.n] !== prev && e.r.kind !== 'service' || this.a.adj.length === 1);
        this.edge = STB.pick(opts.length ? opts : this.a.adj); this.b = this.world.carGraph.nodes[this.edge.n];
        const L = Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y) || 1; this.t = this.t * this.L / L; this.L = L;
      }
      this.place(false);
    }
    draw(r) { r.sprite(this.img, this.x, this.y, this.ang); }
  };
  STB.VALUE = VALUE;
})();
