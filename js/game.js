'use strict';
// Selve spillet: løkke, Lea, tyveri, vidner, tid/vejr, kamera, gem og missioner.
STB.SAVE_KEY = 'small-theft-bicycle-save-v1';
STB.LEA = { shirt: '#ff3fa0', hair: '#e07a2a', skin: '#f1c9a5', pony: true };
STB.LINES = {
  witness: ['Hey! Det er ikke din cykel!', 'Er der nogle der laver balade?', 'Jeg ringer til politiet!', 'Hov hov! Den cykel er min!', 'Tyv! TYV!', 'Sikke en balademager!'],
  hit: ['Av for pokker!', 'Pas dog på!', 'Er du rigtig klog?!', 'Hvad laver du?!', 'Øv, mand!'],
  owner: ['Min cykel!!', 'Kom tilbage med den!', 'Det er en gave fra min mormor!'],
  cop: ['Er der nogle der laver balade?', 'I er nogle balademagere!', 'Stop i lovens navn!', 'Har du kvittering på den cykel?'],
};
STB.WEAPONS = [
  { id: 'fist', name: 'Knytnæver', range: 1.3, dmg: 12, rate: .45 },
  { id: 'pump', name: 'Cykelpumpe', range: 1.6, dmg: 18, rate: .5 },
  { id: 'bat', name: 'Boldtræ', range: 1.9, dmg: 30, rate: .6 },
  { id: 'cutter', name: 'Boltsaks', range: 1.5, dmg: 20, rate: .55, tool: true },
];

STB.Game = class {
  constructor() {
    this.canvas = document.getElementById('game');
    this.renderer = new STB.Renderer(this.canvas);
    this.input = new STB.Input();
    this.hud = new STB.HUD(this);
    this.audio = STB.Audio ? new STB.Audio() : null;
    this.state = 'menu'; this.time = 0; this.worlds = {};
    this.bubbles = []; this.markers = []; this.peds = []; this.cars = []; this.bikes = [];
    this.env = { night: 0, warm: 0, rain: 0 };
    this.last = performance.now();
    requestAnimationFrame(t => this.frame(t));
  }

  // ---------- Opstart ----------
  hasSave() { try { return !!localStorage.getItem(STB.SAVE_KEY); } catch (e) { return false; } }
  newGame() {
    this.money = 50; this.clock = 14; this.day = 1; this.kvikk = 0; this.wanted = 0; this.heat = 0;
    this.missionIdx = 0; this.flags = {}; this.stats = { stolen: 0, sold: 0 }; this.weapons = ['fist']; this.weaponIdx = 0; this.ammo = {}; this.smsLog = []; this.unread = 0;
    this.rainTarget = 0; this.rainLevel = 0; this.weatherTimer = 3;
    this.setWorld('hillerod');
    const home = this.places.home; this.spawnPlayer(home.x, home.y);
    this.player.hp = 100;
    this.startState();
    this.queueMission(2);
  }
  loadGame() {
    let s; try { s = JSON.parse(localStorage.getItem(STB.SAVE_KEY)); } catch (e) { s = null; }
    if (!s) return this.newGame();
    Object.assign(this, { money: s.money, clock: s.clock, day: s.day, kvikk: s.kvikk || 0, missionIdx: s.missionIdx || 0, flags: s.flags || {}, stats: s.stats || { stolen: 0, sold: 0 }, weapons: s.weapons || ['fist'], weaponIdx: 0, ammo: s.ammo || {}, lookIdx: 0, smsLog: s.smsLog || [], unread: 0 });
    this.wanted = 0; this.heat = 0; this.rainTarget = s.rain ? 1 : 0; this.rainLevel = this.rainTarget; this.weatherTimer = 2;
    this.setWorld(s.world || 'hillerod');
    this.spawnPlayer(s.x, s.y); this.player.hp = s.hp || 100;
    this.startState();
    this.queueMission(2);
    this.showFlash('VELKOMMEN TILBAGE', 'Lea er klar til balade');
  }
  save(silent) {
    if (!this.player || this.wanted > 0) return false;
    const p = this.player;
    const s = { v: 1, world: this.worldName, x: p.x, y: p.y, hp: p.hp, money: this.money, clock: this.clock, day: this.day, kvikk: this.kvikk, missionIdx: this.missionIdx, flags: this.flags, stats: this.stats, weapons: this.weapons, ammo: this.ammo, rain: this.rainTarget, smsLog: this.smsLog || [] };
    try { localStorage.setItem(STB.SAVE_KEY, JSON.stringify(s)); } catch (e) { return false; }
    if (!silent) this.showFlash('GEMT', null, '#9fe0a0');
    return true;
  }
  startState() {
    this.state = 'play'; this.mission = null; this.sms = null; this.smsQueue = []; this.flash = null; this.bigMap = false;
    this.autosaveT = 0; this.spawnT = 0; this.firstFrame = true; this.prompt = null; this.progress = 0; this.objective = null;
    this.ammo = this.ammo || {};
    document.getElementById('menu').classList.add('hidden');
    document.getElementById('pause').classList.add('hidden');
    this.audio && this.audio.start();
  }

  setWorld(name) {
    if (!this.worlds[name]) this.worlds[name] = new STB.World(name);
    this.world = this.worlds[name]; this.worldName = name;
    this.renderer.setWorld(this.world);
    this.peds = []; this.cars = []; this.bikes = this.bikes ? this.bikes.filter(b => b.world === name && (b.stolen || b.persistent)) : [];
    for (const s of this.world.bikeSpots) s.bike = null;
    this.places = this.findPlaces();
  }
  findPlaces() {
    const w = this.world, at = (lat, lon, r = .8) => { const [x, y] = w.ll(lat, lon); const n = w.nearestNode(w.pedGraph, x, y, 150); const [fx, fy] = w.freeSpot(n ? n.x : x, n ? n.y : y, r); return { x: fx, y: fy }; };
    // Leas hjem: et neutralt sted midt i Kongens Vænge-kvarteret (en sti, ikke en bestemt adresse)
    const neutral = (lat, lon) => {
      const [x, y] = w.ll(lat, lon), cand = w.pedGraph.grid.query(x - 160, y - 160, x + 160, y + 160)
        .filter(n => n.adj.length && n.adj.every(e => !e.r.st.car));
      cand.sort((a, b) => STB.dist(a.x, a.y, x, y) - STB.dist(b.x, b.y, x, y));
      const n = cand[0]; if (!n) return at(lat, lon);
      const [fx, fy] = w.freeSpot(n.x, n.y, .8); return { x: fx, y: fy };
    };
    if (this.worldName === 'hillerod') return {
      home: neutral(55.9366831, 12.3485300), station: at(55.9271, 12.3104), fence: at(55.92655, 12.3125),
      slot: at(55.9338, 12.3015), arkaden: at(55.92935, 12.29935), hospital: at(55.9303, 12.3325), platform: at(55.9268479, 12.3111242),
      shady: at(55.9259, 12.3140), frisor: at(55.9288, 12.2992), smed: at(55.9305, 12.3022),
    };
    return { station: at(55.8710875, 12.3569533), platform: at(55.8710875, 12.3569533), fence: at(55.8716, 12.3545), hideout: at(55.8735, 12.3615), hospital: at(55.8710875, 12.3569533), heist: at(55.8697, 12.3572), shady: at(55.8705, 12.3590) };
  }
  mapLabels() {
    if (this.worldName === 'hillerod') return [
      { name: 'Frederiksborg Slot', ...this.world.ll(55.9350553, 12.3017448) }, { name: 'Slotssøen', ...this.world.ll(55.9322, 12.3040) },
      { name: 'Station', ...this.world.ll(55.9268479, 12.3111242) }, { name: 'Gågaden', ...this.world.ll(55.9300, 12.3005) },
      { name: 'Kongens Vænge', ...this.world.ll(55.9366831, 12.3485300) },
    ].map(o => ({ name: o.name, x: o[0], y: o[1] }));
    return [{ name: 'Allerød Station', ...this.world.ll(55.8710875, 12.3569533) }].map(o => ({ name: o.name, x: o[0], y: o[1] }));
  }
  spawnPlayer(x, y) {
    const [fx, fy] = this.world.freeSpot(x, y, .5);
    const lea = STB.Art;
    this.player = this.player || {
      foot: [0, 1, 2, 3].map(f => lea.person({ ...STB.LEA, frame: f })), ride: [0, 1].map(f => lea.rider({ ...STB.LEA, frame: f })),
      downImg: lea.personDown(STB.LEA),
    };
    Object.assign(this.player, { x: fx, y: fy, ang: 0, mode: 'foot', bike: null, vx: 0, vy: 0, anim: 0, hp: this.player.hp || 100, attackT: 0, stun: 0 });
    this.fx = []; this.cyclists = []; this.cops = []; this.bullets = []; this.flashes = []; this.sparks = []; this.molotovs = []; this.fires = []; this.arrestT = 0;
    this.cam = { x: fx, y: fy };
    this.spawn(true); this.spawnCyclists(true);
  }

  // ---------- Løkke ----------
  frame(t) {
    const raw = (t - this.last) / 1000, dt = STB.clamp(raw, 0, .1); this.last = t;
    if (raw > 0) this.fps = (this.fps || 60) * .95 + (1 / raw) * .05;
    const inp = this.input.poll();
    if (this.autoDrive && this.player) { if (this.player.mode === 'foot') { const b = this.nearestBike(40); if (b) { b.locked = false; this.mount(b); } } Object.assign(inp, { throttle: 1, steer: Math.sin(this.time * .7) * .6 }); }
    // telefon på gamepad (Back); tastaturets T håndteres i UI
    if (this.ui && this.player && this.state === 'play') {
      if (inp.phoneP) this.ui.toggle('phone');
      else if (this.ui.open === 'phone') { if (inp.pauseP) this.ui.toggle(null); else if (inp.weaponP || inp.radioP) this.ui.switchTab(); }
    }
    if (this.state === 'menu') this.menuInput(inp);
    else if (this.state === 'pause') this.pauseInput(inp);
    else if (this.state === 'play' && !(this.ui && this.ui.open)) {
      // tempo: kør spillet hurtigere i små skridt, så fysikken er stabil
      let rest = dt * STB.settings.tempo, first = true;
      while (rest > 1e-4) {
        const step = Math.min(rest, 1 / 30); rest -= step; this.time += step;
        this.update(step, first ? inp : Object.assign({}, inp, { interactP: false, attackP: false, weaponP: false, pauseP: false, mapP: false, radioP: false }));
        first = false; if (this.state !== 'play') break;
      }
    }
    if (this.player && this.state !== 'menu') {
      const r0 = performance.now(); this.renderer.draw(this); this.renderMs = (this.renderMs || 0) * .9 + (performance.now() - r0) * .1; this.firstFrame = false;
      this.hud.draw(this.renderer.sctx);
    }
    requestAnimationFrame(tt => this.frame(tt));
  }
  menuInput(inp) {
    if (inp.confirmP) { if (this.hasSave()) this.loadGame(); else this.newGame(); }
  }
  pauseInput(inp) {
    if (inp.pauseP || inp.confirmP) this.resume();
  }
  pause() { this.state = 'pause'; document.getElementById('pause').classList.remove('hidden'); this.audio && this.audio.pause(); }
  resume() { this.state = 'play'; document.getElementById('pause').classList.add('hidden'); this.audio && this.audio.start(); }

  update(dt, inp) {
    this._dt = dt;
    if (inp.pauseP) return this.pause();
    if (inp.mapP) this.bigMap = !this.bigMap;
    if (inp.radioP && this.audio) this.audio.nextChannel(this);
    this.updateEnv(dt);
    this.updatePlayer(dt, inp);
    for (const p of this.peds) p.update(dt, this);
    this.updateCyclists(dt);
    for (const c of this.cars) c.update(dt, this);
    this.collisions(dt);
    this.updateCombat(dt);
    this.updateParts(dt);
    this.spawnT -= dt; if (this.spawnT <= 0) { this.spawn(false); this.spawnPolice(); this.spawnCyclists(false); this.spawnT = .5; }
    this.updateWanted(dt);
    this.updateMission(dt);
    this.updateKaeden(dt);
    this.updateHotdogs();
    // kamera med lidt fremsyn i kørselsretningen
    // Kameraet sidder fast på Lea. Kun "fremsynet" (et stykke frem i kørselsretningen)
    // flytter sig, og det sker langsomt og blødt, så billedet ikke hele tiden retter ind.
    const p = this.player, spd = Math.hypot(p.vx, p.vy);
    const leadT = p.mode === 'bike' && spd > 3 ? .45 : 0;
    const lx = p.vx * leadT, ly = p.vy * leadT;
    this.lead = this.lead || { x: 0, y: 0 };
    this.lead.x += (lx - this.lead.x) * Math.min(1, dt * .9); this.lead.y += (ly - this.lead.y) * Math.min(1, dt * .9);
    // zoom: fast som standard; "auto" zoomer meget langsomt ud ved høj fart
    const zs = STB.settings.zoom;
    const zt = zs === 'tæt' ? .85 : zs === 'langt' ? 1.45 : zs === 'auto' ? 1 + .3 * STB.smooth(8, 24, spd) : 1;
    this.zoom = (this.zoom || zt) + (zt - (this.zoom || zt)) * Math.min(1, dt * .35);
    this.cam.x = p.x + this.lead.x; this.cam.y = p.y + this.lead.y;
    // timere
    this.bubbles = this.bubbles.filter(b => (b.t -= dt) > 0);
    for (const ped of this.peds) if (ped.sayT > 0 && !ped.bub) { ped.bub = true; this.bubble(ped.x, ped.y, ped.say, ped); }
    if (this.sms) { this.sms.t -= dt; if (this.sms.t <= 0) this.sms = null; }
    if (!this.sms && this.smsQueue.length) {
      this.sms = this.smsQueue.shift(); this.audio && this.audio.sms();
      (this.smsLog = this.smsLog || []).push({ from: this.sms.from, text: this.sms.text, day: this.day, clock: this.clock }); if (this.smsLog.length > 60) this.smsLog.shift();
      this.unread = (this.unread || 0) + 1;
    }
    if (this.flash) { this.flash.t -= dt; if (this.flash.t <= 0) this.flash = null; }
    if (this.bigFlash) { this.bigFlash.t -= dt; if (this.bigFlash.t <= 0) this.bigFlash = null; }
    if (this.wantedFlash > 0) this.wantedFlash -= dt;
    this.autosaveT += dt; if (this.autosaveT > 30) { this.autosaveT = 0; this.save(true); }
    this.audio && this.audio.update(this, dt);
  }

  // ---------- Tid og vejr ----------
  updateEnv(dt) {
    this.clock += dt / 60; if (this.clock >= 24) { this.clock -= 24; this.day++; }
    this.weatherTimer -= dt / 60;
    if (this.weatherTimer <= 0) {
      if (this.rainTarget) { this.rainTarget = 0; this.weatherTimer = 5 + Math.random() * 10; }
      else { this.rainTarget = 1; this.weatherTimer = 1.5 + Math.random() * 3; }
    }
    const ov = this.mission && (this.mission.env || this.mission.def.env);
    const target = ov && ov.rain !== undefined ? ov.rain : this.rainTarget;
    this.rainLevel += (target - this.rainLevel) * Math.min(1, dt * .25);
    const h = this.clock;
    const night = h >= 12 ? STB.smooth(18, 21.5, h) : 1 - STB.smooth(4.5, 7, h);
    const warm = Math.min(1, Math.max(0, 1 - Math.abs(h - 19) / 1.6) + Math.max(0, 1 - Math.abs(h - 6) / 1.3));
    this.env = { night, warm: warm * (1 - night * .6), rain: this.rainLevel };
  }
  isNight() { return this.env.night > .5; }

  // ---------- Lea ----------
  updatePlayer(dt, inp) {
    const p = this.player, w = this.world;
    p.attackT -= dt;
    if (p.stun > 0) { p.stun -= dt; p.vx *= .9; p.vy *= .9; return; }
    this.prompt = null; this.progress = 0;
    if (p.mode === 'foot') {
      let mx = inp.mx, my = inp.my; const m = Math.hypot(mx, my);
      if (m > 1) { mx /= m; my /= m; }
      const sp = inp.sprint ? 11 : 6.8;
      if (STB.settings.footCtrl === 'figur') {
        // Følg figuren: A/D drejer Lea, W går frem, S går baglæns
        p.ang += inp.mx * 3.8 * dt;
        const f = -inp.my * (inp.my > 0 ? .6 : 1);
        p.vx = Math.cos(p.ang) * f * sp; p.vy = Math.sin(p.ang) * f * sp;
        if (Math.abs(f) > .1 || Math.abs(inp.mx) > .1) p.anim += dt * sp * 2.2;
      } else {
        p.vx = mx * sp; p.vy = my * sp;
        if (m > .1) { p.ang = Math.atan2(my, mx); p.anim += dt * sp * 2.2; }
      }
      this.move(p, p.vx * dt, p.vy * dt, .35);
      this.footInteract(dt, inp);
      const wpn = STB.WEAPONS.find(w => w.id === this.weapons[this.weaponIdx]) || STB.WEAPONS[0];
      if (wpn.id === 'smg' ? inp.attack : inp.attackP) this.attack();
      if (inp.weaponP && !this.inShop) this.weaponIdx = (this.weaponIdx + 1) % this.weapons.length;
    } else {
      if (STB.settings.bikeCtrl === 'retning') {
        // Retningsstyring: cyklen drejer mod den retning man trykker, Shift bremser
        const m = Math.min(1, Math.hypot(inp.mx, inp.my));
        inp = Object.assign({}, inp, { steer: 0, throttle: 0, brake: inp.sprint ? 1 : 0 });
        if (m > .25) {
          const diff = STB.angNorm(Math.atan2(inp.my, inp.mx) - p.ang);
          inp.steer = STB.clamp(diff * 2.2, -1, 1);
          inp.throttle = m * (Math.abs(diff) > 2.3 ? .25 : 1);
        }
      }
      const b = p.bike, sp = b.spec, rain = this.env.rain;
      // Cykelkunster: i luften (hop), skrid (Shift/B) og wheelie (W+S samtidig)
      const air = p.air > 0;
      const skid = !air && inp.sprint && STB.settings.bikeCtrl !== 'retning' && Math.abs(p.spd || 0) > 3;
      const wheelie = !air && inp.throttle > 0 && inp.brake > 0 && (p.spd || 0) > 3;
      // Farten (p.spd) er en selvstændig værdi langs cyklens retning. Tidligere blev den regnet
      // ud fra den grebs-dæmpede hastighed, så accelerationen blev dæmpet dobbelt (næsten ingen fart i regn).
      if (p.spd === undefined) p.spd = p.vx * Math.cos(p.ang) + p.vy * Math.sin(p.ang);
      let speed = p.spd;
      if (!air && inp.throttle > 0) speed += sp.acc * inp.throttle * dt * (1 - Math.max(0, speed) / sp.max) * (1 - rain * .15);
      if (!air && !wheelie && inp.brake > 0) speed -= (speed > .2 ? 20 : 4) * inp.brake * dt;
      if (skid) speed -= Math.sign(speed) * 3.5 * dt;
      speed -= Math.sign(speed) * (.6 + Math.abs(speed) * .02) * dt;
      speed = STB.clamp(speed, -3, sp.max);
      const turn = sp.turn * (1 - .35 * Math.abs(speed) / sp.max) * STB.clamp(Math.abs(speed) / 1.5, 0, 1) * (skid ? 1.8 : 1);
      if (air) p.spin = (p.spin || 0) + inp.steer * 12 * dt; // A/D i luften: drej rundt
      else p.ang += inp.steer * turn * dt * Math.sign(speed || 1);
      // Vejgreb styrer kun, hvor hurtigt bevægelsen følger cyklens retning (skrid i regn), ikke farten
      const grip = skid ? 1.4 : (rain > .3 ? 4 * (b.up && b.up.tires ? 2.2 : 1) : 12) * (1 - rain * .2);
      const tvx = Math.cos(p.ang) * speed, tvy = Math.sin(p.ang) * speed;
      const gk = air ? 0 : Math.min(1, grip * dt), nvx = p.vx + (tvx - p.vx) * gk, nvy = p.vy + (tvy - p.vy) * gk;
      const L = Math.hypot(nvx, nvy) || 1, mag = Math.abs(speed);
      p.vx = nvx / L * mag; p.vy = nvy / L * mag;
      if (!mag) { p.vx = 0; p.vy = 0; }
      const v = mag;
      const ox = p.x, oy = p.y;
      this.world.ignoreLow = air; // i luften kan Lea hoppe over bænke
      this.move(p, p.vx * dt, p.vy * dt, .5);
      this.world.ignoreLow = false;
      const moved = Math.hypot(p.x - ox, p.y - oy), want = v * dt;
      if (want > .02 && moved < want * .35) { // ramte noget for alvor
        if (v > 16) { p.spd = 0; this.crash('Av! Lige ind i muren.'); return; }
        speed *= -.25;
      } else if (want > .02 && moved < want * .9) speed *= 1 - 1.5 * dt; // glider langs en kant
      p.spd = speed;
      p.anim += dt * v * 1.5;
      b.x = p.x; b.y = p.y; b.ang = p.ang;
      this.bikeFeel(dt, inp, { skid, wheelie, air, v, ox, oy });
      if (p.mode !== 'bike') return;
      if (inp.interactP && !(p.air > 0)) this.dismount();
      else if (this.places.fence && this.mission?.def.id !== 'm1' && b.stolen && STB.dist(p.x, p.y, this.places.fence.x, this.places.fence.y) < 5) {
        const price = this.fencePrice(b);
        this.prompt = `E: Sælg ${b.name.toLowerCase()} for ${STB.fmtKr(price)}`;
      }
      if (inp.attackBikeP && v < 2) this.attack(); // gamepad X; mellemrum er hop på cyklen
      // pytter ved regn: sprøjt folk til
      if (rain > .5 && v > 7) for (const ped of this.peds) if (ped.state === 'walk' && STB.dist(ped.x, ped.y, p.x, p.y) < 2.2 && !ped.splashed) {
        ped.splashed = true; ped.scare(this, STB.pick(['Øv! Jeg er gennemblødt!', 'Mine nye sko!', 'Din klovn!']));
      }
    }
    if (STB.settings.god) p.hp = 100;
    if (p.hp <= 0) this.wasted();
  }
  fencePrice(b) { return Math.round(b.value * (this.worldName === 'allerod' ? 2 : 1)); }
  move(o, dx, dy, r) {
    const w = this.world, steps = Math.ceil(Math.hypot(dx, dy) / .3) || 1;
    let ok = true;
    for (let i = 0; i < steps; i++) {
      const sx = dx / steps, sy = dy / steps;
      if (!w.blocked(o.x + sx, o.y + sy, r)) { o.x += sx; o.y += sy; }
      else if (!w.blocked(o.x + sx, o.y, r)) { o.x += sx; ok = false; }
      else if (!w.blocked(o.x, o.y + sy, r)) { o.y += sy; ok = false; }
      else { ok = false; break; }
    }
    return ok;
  }
  nearestBike(maxD) {
    const p = this.player; let best = null, bd = maxD;
    for (const b of this.bikes) { if (b.rider) continue; const d = STB.dist(b.x, b.y, p.x, p.y); if (d < bd) { bd = d; best = b; } }
    return best;
  }
  footInteract(dt, inp) {
    if (this.cyclistInteract(inp)) return;
    const p = this.player, b = this.nearestBike(1.8);
    if (!b) { p.lockT = 0; return; }
    if (b.locked) {
      // Låsetyper (se STB.LOCKS): tid med hænder / med boltsaks, og om de larmer
      const L = STB.lockOf ? STB.lockOf(this, b) : { name: 'låsen', hands: 3.2, cutter: .9, noise: 1 };
      const tool = this.weapons.includes('cutter'), skill = this.skillMul ? this.skillMul('lock') : 1;
      if (!tool && !L.hands) { this.prompt = `${L.Name} – kræver en boltsaks (Lyssky Lars)`; p.lockT = 0; return; }
      const need = (tool ? L.cutter : L.hands) * skill;
      this.prompt = `Hold E: ${tool ? 'Klip' : 'Rusk'} ${L.name} op (${need.toFixed(1)} sek)`;
      if (inp.interact) {
        p.lockT = (p.lockT || 0) + dt; this.progress = p.lockT / need;
        p.ang = Math.atan2(b.y - p.y, b.x - p.x);
        this.witnessCheck(dt, (tool ? .7 : 1.2) * L.noise);
        if (Math.random() < dt * 3) this.audio && this.audio.lock(tool);
        if (p.lockT >= need) { b.locked = false; p.lockT = 0; if (L.gps && this.gpsAlarm) this.gpsAlarm(b); this.mount(b); }
      } else p.lockT = 0;
    } else {
      this.prompt = `E: Tag ${b.name.toLowerCase()}`;
      if (inp.interactP) { this.witnessCheck(1, .8); this.mount(b); }
    }
  }
  mount(b) {
    const p = this.player;
    if (!b.stolen && !b.mine) { b.stolen = true; this.stats.stolen++; b.persistent = true; if (!b.fromCyclist && this.maybeOwner) this.maybeOwner(b); }
    b.rider = 'player'; p.bike = b; p.mode = 'bike'; p.x = b.x; p.y = b.y; p.ang = b.ang; p.vx = 0; p.vy = 0; p.spd = 0;
    if (b.spot) { b.spot.bike = null; b.spot.taken = true; b.spot = null; }
    this.audio && this.audio.bell();
  }
  dismount() {
    const p = this.player, b = p.bike;
    if (this.places.fence && b.stolen && STB.dist(p.x, p.y, this.places.fence.x, this.places.fence.y) < 5 && this.mission?.def.id !== 'm1') { this.sellBike(); return; }
    b.rider = null; b.v = 0; p.bike = null; p.mode = 'foot';
    const nx = -Math.sin(p.ang), ny = Math.cos(p.ang);
    const [fx, fy] = this.world.freeSpot(p.x + nx * .9, p.y + ny * .9, .35); p.x = fx; p.y = fy; p.vx = p.vy = 0;
  }
  sellBike() {
    const p = this.player, b = p.bike, price = this.fencePrice(b);
    this.money += price; this.stats.sold++;
    this.bikes = this.bikes.filter(x => x !== b); p.bike = null; p.mode = 'foot'; p.vx = p.vy = 0;
    this.showFlash('+' + STB.fmtKr(price).toUpperCase(), this.worldName === 'allerod' ? 'Kæden betaler dobbelt!' : 'Cykelkælderen siger tak');
    this.audio && this.audio.cash();
    return price;
  }
  crash(txt) {
    const p = this.player; p.hp -= 4; p.stun = .8; p.air = 0; p.h = 0; p.spin = 0; p.wheelT = 0; this.bubble(p.x, p.y, txt);
    const b = p.bike; if (b) { b.rider = null; p.bike = null; p.mode = 'foot'; this.world.freeSpot(p.x, p.y, .35); }
    p.vx *= -.3; p.vy *= -.3; this.audio && this.audio.thud();
  }
  attack() {
    const p = this.player, wpn = STB.WEAPONS.find(w => w.id === this.weapons[this.weaponIdx]) || STB.WEAPONS[0];
    if (p.attackT > 0) return; p.attackT = wpn.rate;
    if (wpn.gun || wpn.throw) {
      if (!(this.ammo[wpn.id] > 0)) { this.bubble(p.x, p.y, 'Klik... tom!'); return; }
      this.ammo[wpn.id]--;
      if (wpn.gun) { this.fire(p, p.ang, wpn, false); for (const ped of this.peds) if (STB.dist(ped.x, ped.y, p.x, p.y) < 30) ped.scare(this, Math.random() < .3 ? STB.pick(['Han har en pistol!', 'Hun skyder!', 'Løb!!']) : null); this.addWanted(1, true); }
      else this.throwMolotov();
      return;
    }
    this.audio && this.audio.swing();
    this.fx.push({ type: 'swing', x: p.x, y: p.y, ang: p.ang, t: .16, len: wpn.range, w: wpn.id }); p.punchT = .18;
    const fx = Math.cos(p.ang), fy = Math.sin(p.ang);
    for (const ped of [...this.peds, ...this.cops]) {
      if (ped.state === 'down') continue;
      const dx = ped.x - p.x, dy = ped.y - p.y, d = Math.hypot(dx, dy);
      if (d < wpn.range + .3 && (dx * fx + dy * fy) / (d || 1) > .3) {
        ped.hp -= wpn.dmg; ped.state = 'down'; ped.timer = 3 + Math.random() * 3; ped.talk(ped.cop ? 'Av! Vold mod tjenestemand!' : STB.pick(STB.LINES.hit));
        this.audio && this.audio.punch();
        this.move(ped, dx / (d || 1) * 1.8, dy / (d || 1) * 1.8, .3);
        this.fx.push({ type: 'burst', x: ped.x, y: ped.y, t: .3 }, { type: 'pow', x: ped.x, y: ped.y, t: .7, text: STB.pick(['POW!', 'BAM!', 'SMÆK!', 'BONK!', 'DASK!']) });
        this.witnessCheck(1, 1.5, ped); if (ped.kind !== 'thug' && ped.kind !== 'boss') this.addWanted(ped.cop ? 2 : 1, true);
        break;
      }
    }
  }
  weaponName() {
    const w = STB.WEAPONS.find(w => w.id === this.weapons[this.weaponIdx]) || STB.WEAPONS[0];
    return w.name.toUpperCase() + (w.gun || w.throw ? ' ' + (this.ammo[w.id] || 0) : '');
  }

  // Vidner: fodgængere tæt på kan se Lea og ringe efter politiet
  witnessCheck(dt, severity, except) {
    const p = this.player, night = this.env.night, rain = this.env.rain;
    const range = (18 - 9 * night) * (1 - .35 * rain);
    for (const ped of this.peds) {
      if (ped === except || ped.state !== 'walk' || ped.witnessed) continue;
      if (STB.dist(ped.x, ped.y, p.x, p.y) > range) continue;
      if (Math.random() < dt * .6 * severity) {
        ped.witnessed = true; ped.scare(this, STB.pick(STB.LINES.witness));
        this.addWanted(1, false);
      }
    }
  }
  addWanted(n, direct) {
    const before = this.wanted;
    this.wanted = Math.min(5, Math.max(this.wanted, Math.min(5, Math.floor(this.heat) + n)));
    this.heat = Math.max(this.heat, this.wanted) + (direct ? .3 : .15);
    this.heatT = 0;
    if (this.wanted > before) { this.wantedFlash = 2; this.audio && this.audio.siren(); }
  }
  updateWanted(dt) {
    if (this.wanted <= 0) return;
    this.heatT = (this.heatT || 0) + dt;
    const sight = (55 - 25 * this.env.night) * (1 - .3 * this.env.rain), p = this.player;
    const copsNear = this.cars.some(c => c.police && STB.dist(c.x, c.y, p.x, p.y) < sight) || this.cops.some(c => c.state !== 'down' && STB.dist(c.x, c.y, p.x, p.y) < sight * .6);
    if (!copsNear && this.heatT > 25 + this.wanted * 6) { this.wanted--; this.heat = this.wanted; this.heatT = 0; if (!this.wanted) this.showFlash('DU ER FRI', 'Politiet har glemt dig', '#9fe0a0'); }
  }
  wasted() {
    const lost = Math.round(this.money * .15);
    this.money -= lost; this.wanted = 0; this.heat = 0;
    this.bigFlash = { text: 'AV AV AV', col: '#ff6060', t: 4, T: 4, sub: `Lea vågner på hospitalet. -${STB.fmtKr(lost)}` };
    if (this.player.bike) { this.player.bike.rider = null; this.player.bike = null; }
    const h = this.places.hospital; this.spawnPlayer(h.x, h.y); this.player.hp = 100; this.player.mode = 'foot';
    if (this.mission) this.failMission('Missionen gik i vasken.');
  }
  busted() {
    const lost = Math.round(this.money * .25);
    this.money -= lost; this.wanted = 0; this.heat = 0;
    this.bigFlash = { text: 'ANHOLDT!', col: '#6fa8ff', t: 4, T: 4, sub: `Bøde: ${STB.fmtKr(lost)}. Næste gang, Lea!` };
    if (this.player.bike) { this.bikes = this.bikes.filter(b => b !== this.player.bike); this.player.bike = null; }
    const h = this.places.station; this.spawnPlayer(h.x, h.y); this.player.mode = 'foot';
    if (this.mission) this.failMission('Missionen gik i vasken.');
  }

  // ---------- Kollisioner mellem ting ----------
  collisions(dt) {
    const p = this.player, v = Math.hypot(p.vx, p.vy);
    for (const ped of [...this.peds, ...this.cops]) {
      const d = STB.dist(ped.x, ped.y, p.x, p.y);
      if (d < .9 && ped.state !== 'down') {
        if (p.air > 0) continue; // hopper hen over
        if (p.mode === 'bike' && v > 8) {
          ped.state = 'down'; ped.timer = 3; ped.hp -= v * 2; ped.talk(STB.pick(ped.cop ? ['Av! Det er vold mod tjenestemand!'] : STB.LINES.hit));
          if (ped.cop) this.addWanted(1, true);
          p.vx *= .6; p.vy *= .6; p.spd = (p.spd || 0) * .6; this.audio && this.audio.thud(); this.witnessCheck(1, 1, ped);
        } else if (d > .01) { const k = (.9 - d) / d * .5; ped.x += (ped.x - p.x) * k; ped.y += (ped.y - p.y) * k; }
      }
    }
    for (const c of this.cars) {
      const d = STB.dist(c.x, c.y, p.x, p.y);
      if (d < 1.6 && !(p.h > .9)) { // højt hop: over bilen
        const rel = Math.hypot(c.v * Math.cos(c.ang) - p.vx, c.v * Math.sin(c.ang) - p.vy);
        if (rel > 4 && p.stun <= 0) {
          p.hp -= Math.min(18, 4 + rel * .6); this.crash(STB.pick(['Av! Bilist!', 'Se dig dog for!', 'Ad, ad, ad!']));
          const k = .8; p.vx = Math.cos(c.ang) * c.v * k; p.vy = Math.sin(c.ang) * c.v * k;
        }
        const dx = p.x - c.x, dy = p.y - c.y, L = Math.hypot(dx, dy) || 1;
        this.move(p, dx / L * (1.6 - d) * .5, dy / L * (1.6 - d) * .5, .35);
      }
      for (const ped of this.peds) if (ped.state !== 'down' && c.v > 3 && STB.dist(c.x, c.y, ped.x, ped.y) < 1.3) { ped.state = 'down'; ped.timer = 4; ped.talk('AAAV!'); }
    }
  }

  // ---------- Spawn af liv omkring Lea ----------
  spawn(initial) {
    const w = this.world, p = this.player, R = 140, night = this.env.night, rain = this.env.rain;
    const far = (o, d) => STB.dist(o.x, o.y, p.x, p.y) > d;
    this.peds = this.peds.filter(q => !far(q, 190) || q.keep);
    this.cars = this.cars.filter(c => !far(c, 230) || c.keep);
    this.bikes = this.bikes.filter(b => {
      if (b.stolen || b.rider || b.persistent) return true;
      if (far(b, 210)) { if (b.spot) b.spot.bike = null; return false; }
      return true;
    });
    const pedTarget = Math.round(26 * (STB.rhythm ? STB.rhythm(this.clock).ped : 1 - .55 * night) * (1 - .55 * rain));
    const carTarget = Math.round(13 - 6 * night);
    const tryNode = (graph, minD) => {
      for (let k = 0; k < 6; k++) {
        const a = Math.random() * 7, d = (initial ? 15 : minD) + Math.random() * (R - minD);
        const n = w.nearestNode(graph, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 40);
        if (n && (initial || far(n, minD))) return n;
      }
      return null;
    };
    for (let i = 0; i < 6 && this.peds.length < pedTarget; i++) { const n = tryNode(w.pedGraph, 55); if (n) this.peds.push(new STB.Ped(w, n, Math.random)); }
    for (let i = 0; i < 4 && this.cars.length < carTarget; i++) {
      const n = tryNode(w.carGraph, 60);
      if (n && !this.cars.some(c => STB.dist(c.x, c.y, n.x, n.y) < 12)) this.cars.push(new STB.Car(w, n, Math.random, Math.random() < (this.wanted ? .04 * this.wanted : .02)));
    }
    if (initial) for (let k = 0; k < 4; k++) this.spawn(false);
    // parkerede cykler ved cykelstativer
    const unlockP = .08 + .3 * night;
    for (const s of w.bikeSpots) {
      if (s.bike || s.taken || STB.dist(s.x, s.y, p.x, p.y) > 150) continue;
      if (night > .5 && STB.hash(s.x * 7, s.y * 3) < .5) continue; // om natten er ejerne cyklet hjem
      const h = STB.hash(s.x * 13, s.y * 17);
      const b = new STB.Bike(s.x, s.y, s.a, STB.randomBikeType(h), STB.randomBikeCol(STB.hash(s.y, s.x)), Math.random() > unlockP);
      b.spot = s; b.world = this.worldName; s.bike = b; this.bikes.push(b);
    }
    // løse cykler langs fortovene
    const loose = this.bikes.filter(b => !b.spot && !b.stolen).length;
    for (let i = 0; i < 3 && loose + i < 14; i++) {
      const n = tryNode(w.pedGraph, 50); if (!n) continue;
      const e = n.adj.find(e => e.r.st.car && e.r.st.side > 0); if (!e) continue;
      const m = w.pedGraph.nodes[e.n], dx = m.x - n.x, dy = m.y - n.y, L = Math.hypot(dx, dy); if (L < 6) continue;
      const t = .3 + Math.random() * .4, side = Math.random() < .5 ? -1 : 1, off = (e.r.w / 2 + e.r.st.side * .85) * side;
      const x = n.x + dx * t - dy / L * off, y = n.y + dy * t + dx / L * off;
      if (w.blocked(x, y, .3)) continue;
      const b = new STB.Bike(x, y, Math.atan2(dy, dx), STB.randomBikeType(Math.random()), STB.randomBikeCol(Math.random()), Math.random() > unlockP);
      b.world = this.worldName; this.bikes.push(b);
    }
  }

  // ---------- Missioner ----------
  queueMission(delay) { this.missionDelay = delay; }
  updateMission(dt) {
    this.markers = []; this.inShop = false;
    this.updateShops();
    const fence = this.places.fence;
    if (fence && (this.missionIdx > 0 || this.mission?.def.id === 'm1')) this.markers.push({ x: fence.x, y: fence.y, col: '#4fd06f', kind: 'fence' });
    if (this.places.home && this.worldName === 'hillerod') this.markers.push({ x: this.places.home.x, y: this.places.home.y, col: '#ff7ec0', kind: 'home' });
    if (!this.mission) {
      this.objective = null;
      if (this.missionDelay > 0) { this.missionDelay -= dt; if (this.missionDelay <= 0) this.beginMission(); }
    } else {
      const m = this.mission; m.t += dt; const r = m.def.update(this, m, dt);
      if (m.target) this.markers.push({ x: m.target.x, y: m.target.y, col: '#ffe14d', kind: 'target' });
      this.objective = m.objective;
      if (r === 'done') this.completeMission();
      else if (r && r.fail) this.failMission(r.fail);
    }
    // hjem: gem og hvil
    const home = this.places.home, p = this.player, inp = this.input.state;
    if (home && this.worldName === 'hillerod' && p.mode === 'foot' && STB.dist(p.x, p.y, home.x, home.y) < 3) {
      this.prompt = this.wanted > 0 ? 'Ryst politiet af først!' : this.env.night > .5 ? 'E: Sov til i morgen og gem' : 'E: Gem spillet hos Lea';
      if (inp.interactP && this.wanted === 0) { this.player.hp = 100; if (this.env.night > .5) { this.day += this.clock > 12 ? 1 : 0; this.clock = 7.5; this.updateEnv(0); this.bigFlash = { text: 'GODMORGEN, LEA', col: '#ffe14d', t: 3, T: 3, sub: 'Dag ' + this.day + ' i Hillerød' }; } this.save(); }
    }
    // S-toget
    const plat = this.places.platform;
    if (plat && this.missionIdx >= 1) {
      this.markers.push({ x: plat.x, y: plat.y, col: '#6fa8ff', kind: 'train' });
      if (STB.dist(p.x, p.y, plat.x, plat.y) < 5) {
        const dest = this.worldName === 'hillerod' ? 'Allerød' : 'Hillerød';
        this.prompt = `E: Tag S-toget til ${dest} (24 kr)`;
        if (inp.interactP) this.takeTrain();
      }
    }
    // Kædens kolonihavehus i Allerød
    const hide = this.places.hideout;
    if (hide && this.flags.allerod) {
      this.markers.push({ x: hide.x, y: hide.y, col: '#c070ff', kind: 'hideout' });
      if (p.mode === 'foot' && STB.dist(p.x, p.y, hide.x, hide.y) < 3) {
        this.prompt = this.kvikk ? `E: Giv Kæden ${this.kvikk} Kvikk Lunsj (+${STB.fmtKr(this.kvikk * 500)})` : 'E: Gem spillet i kolonihavehuset';
        if (inp.interactP && this.wanted === 0) {
          if (this.kvikk) {
            const pay = this.kvikk * 500; this.money += pay; this.flags.kvikkGiven = (this.flags.kvikkGiven || 0) + this.kvikk; this.kvikk = 0;
            this.sendSms('KÆDEN', STB.pick(['Mmmm... Kvikk Lunsj. Du er den bedste, Lea. /K', 'Knæk og bræk! Her er dine penge. /K', 'Fire fingre ren lykke. Tak! /K']));
            this.showFlash('+' + STB.fmtKr(pay).toUpperCase(), 'Kæden elsker Kvikk Lunsj', '#ffe14d'); this.audio && this.audio.cash();
          }
          p.hp = 100; this.save();
        }
      }
    }
    // Kvikk Lunsj gemt rundt omkring
    for (const k of this.kvikkSpots()) {
      if (this.flags['kv' + k.id]) continue;
      if (STB.dist(p.x, p.y, k.x, k.y) < 1.6) {
        this.flags['kv' + k.id] = 1; this.kvikk++;
        this.showFlash('KVIKK LUNSJ!', this.flags.allerod ? 'Giv den til Kæden i Allerød' : 'Gem den. Nogen vil betale godt for den', '#ff8a6a');
        this.audio && this.audio.pickup();
      }
    }
  }
  kvikkSpots() {
    const w = this.world;
    if (w.kvikk) return w.kvikk;
    const rnd = STB.rng(this.worldName === 'hillerod' ? 4242 : 777), n = this.worldName === 'hillerod' ? 12 : 6, out = [], nodes = w.pedGraph.nodes.filter(nd => nd.adj.length);
    while (out.length < n) {
      const nd = nodes[Math.floor(rnd() * nodes.length)];
      if (out.some(o => STB.dist(o.x, o.y, nd.x, nd.y) < 200)) continue;
      const [x, y] = w.freeSpot(nd.x + 1.5, nd.y + 1.5, .4);
      out.push({ id: this.worldName + out.length, x, y });
    }
    return (w.kvikk = out);
  }
  takeTrain() {
    const p = this.player;
    if (this.money < 24) { this.bubble(p.x, p.y, 'Jeg har ikke råd til en billet...'); return; }
    this.money -= 24;
    let sub = '15 minutter med S-toget';
    if (this.wanted > 0) {
      if (Math.random() < .35) { const fine = 750; this.money = Math.max(0, this.money - fine); sub = `Billetkontrol! Bøde: ${STB.fmtKr(fine)}`; }
      else sub = 'Politiet stod tilbage på perronen!';
      this.wanted = 0; this.heat = 0;
    }
    const bike = p.mode === 'bike' ? p.bike : null;
    const to = this.worldName === 'hillerod' ? 'allerod' : 'hillerod';
    this.setWorld(to);
    const pl = this.places.platform;
    this.spawnPlayer(pl.x, pl.y);
    if (bike) { bike.world = to; bike.persistent = true; this.bikes.push(bike); bike.x = this.player.x; bike.y = this.player.y; this.mount(bike); }
    this.clock = (this.clock + .25) % 24;
    this.showFlash(to === 'allerod' ? 'ALLERØD' : 'HILLERØD', sub, '#9fd0ff');
    this.audio && this.audio.train();
  }
  beginMission() {
    const def = STB.MISSIONS[this.missionIdx]; if (!def) return;
    if (def.world && def.world !== this.worldName && !def.anyWorld) { this.missionDelay = 3; return; }
    this.mission = { def, step: 0, t: 0, data: {}, objective: '' };
    if (def.sms) this.smsQueue.push({ from: def.from || 'KÆDEN', text: def.sms, t: 12 });
    def.start && def.start(this, this.mission);
  }
  completeMission() {
    const def = this.mission.def;
    this.money += def.reward || 0;
    this.showFlash('MISSION KLARET!', def.title + (def.reward ? '  +' + STB.fmtKr(def.reward) : ''), '#ffe14d');
    if (def.done) this.smsQueue.push({ from: def.from || 'KÆDEN', text: def.done, t: 10 });
    def.finish && def.finish(this, this.mission);
    this.mission = null; this.missionIdx++; this.queueMission(8);
    this.audio && this.audio.cash();
    this.save(true);
  }
  failMission(why) {
    if (!this.mission) return;
    const def = this.mission.def; def.cleanup && def.cleanup(this, this.mission);
    this.showFlash('MISSION FEJLET', why, '#ff6060');
    this.mission = null; this.queueMission(10);
  }
  sendSms(from, text, t = 10) { this.smsQueue.push({ from, text, t }); }
  showFlash(text, sub, col) { this.flash = { text, sub, col, t: 3.5 }; }
  bubble(x, y, text, follow) { this.bubbles.push({ x, y, text, t: 2.8, follow }); }

  // ---------- Tegning ----------
  drawEntities(r) {
    const g = r.lctx, t = this.time;
    for (const m of this.markers) {
      const [sx, sy] = r.P(m.x, m.y), rad = (2.2 + Math.sin(t * 4) * .4) * STB.PPM;
      g.strokeStyle = m.col; g.lineWidth = 2; g.beginPath(); g.ellipse(Math.round(sx), Math.round(sy), rad, rad * .9, 0, 0, 7); g.stroke();
      g.fillStyle = m.col + '33'; g.fill();
    }
    for (const k of this.kvikkSpots()) {
      if (this.flags['kv' + k.id]) continue;
      const [sx, sy] = r.P(k.x, k.y), bob = Math.round(Math.sin(t * 3) * 1.5);
      g.fillStyle = '#000'; g.fillRect(Math.round(sx) - 4, Math.round(sy) - 2 + bob, 9, 5);
      g.fillStyle = '#c0392b'; g.fillRect(Math.round(sx) - 3, Math.round(sy) - 1 + bob, 7, 3);
      g.fillStyle = '#ffe14d'; g.fillRect(Math.round(sx) - 1, Math.round(sy) - 1 + bob, 3, 1);
      if (Math.floor(t * 4) % 3 === 0) { g.fillStyle = '#fff'; g.fillRect(Math.round(sx) + 4, Math.round(sy) - 4 + bob, 1, 1); }
    }
    this.drawBikeFeelGround(r);
    for (const b of this.bikes) if (!b.rider) b.draw(r);
    this.drawMissionStuff(r);
    this.drawHotdogs(r);
    for (const p of this.peds) p.draw(r);
    for (const c of this.cyclists || []) c.draw(r);
    for (const c of this.cars) c.draw(r);
    this.drawCombat(r);
    // Lea selv tegnes i fuld opløsning til sidst (drawPlayerSmooth), så hun ikke hopper pixelvis
    this.drawFx(r);
    this.drawParts(r);
    for (const b of this.bubbles) if (b.follow) { b.x = b.follow.x; b.y = b.follow.y; }
  }
  drawOverlays(r) { }
  drawPlayerSmooth(r) {
    const p = this.player; if (!p) return;
    if (p.mode === 'bike') { const h = p.h || 0, a = p.ang + (p.spin || 0), lift = p.wheelT > 0 ? .35 : 0; r.spriteScreen(p.bike.img, p.x, p.y, a, h + lift); r.spriteScreen(p.ride[Math.floor(p.anim) % 2], p.x, p.y, a, h + lift + .2); }
    else if (p.stun > 0) r.spriteScreen(p.downImg, p.x, p.y, p.ang);
    else r.spriteScreen(p.foot[Math.hypot(p.vx, p.vy) > .2 ? Math.floor(p.anim) % 4 : 0], p.x, p.y, p.ang);
  }
  drawLights(r, on) {
    const p = this.player;
    for (const c of this.cars) {
      const [x, y] = r.P(c.x + Math.cos(c.ang) * 6, c.y + Math.sin(c.ang) * 6);
      r.glow(x, y, 7 * STB.PPM, `rgba(255,240,190,${.38 * on})`);
      if (c.police) { const [px, py] = r.P(c.x, c.y); r.glow(px, py, 7 * STB.PPM, Math.floor(this.time * 4) % 2 ? `rgba(255,40,40,${.55 * on})` : `rgba(40,90,255,${.6 * on})`); }
    }
    if (p.mode === 'bike') { const [x, y] = r.P(p.x + Math.cos(p.ang) * 4, p.y + Math.sin(p.ang) * 4); r.glow(x, y, (p.bike.up && p.bike.up.light ? 9 : 4) * STB.PPM, `rgba(255,250,220,${(p.bike.up && p.bike.up.light ? .6 : .4) * on})`); }
    const [px, py] = r.P(p.x, p.y); r.glow(px, py, 2.5 * STB.PPM, `rgba(255,120,200,${.18 * on})`);
    for (const m of this.markers) { const [x, y] = r.P(m.x, m.y); r.glow(x, y, 4 * STB.PPM, `rgba(255,230,120,${.35 * on})`); }
    this.combatLights(r, on);
  }
};
