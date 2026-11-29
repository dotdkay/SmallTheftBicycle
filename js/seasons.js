'use strict';
// Fase 9: årstider og begivenheder. Årstiden skifter hver 7. spil-dag. Vinter med sne, glatte veje,
// julelys og nisser. Torvedag, Slotsfest, cykelløb og nytårsaften med fyrværkeri.
(function () {
  const A = STB.Art, G = STB.Game.prototype;
  STB.SEASONS = ['Forår', 'Sommer', 'Efterår', 'Vinter'];
  // dag 1–7 sommer, 8–14 efterår, 15–21 vinter, 22–28 forår, og så forfra
  G.seasonIdx = function (day = this.day) { return (Math.floor((day - 1) / 7) + 1) % 4; };
  G.season = function () { return STB.SEASONS[this.seasonIdx()]; };
  G.weekday = function () { return (this.day - 1) % 7; }; // 0..6, 6 = lørdag
  STB.WEEKDAYS = ['Søndag', 'Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag'];

  // ---------- Hvilken begivenhed er der lige nu? ----------
  G.eventNow = function () {
    const s = this.seasonIdx(), wd = this.weekday(), h = this.clock;
    if ((s === 3 && wd === 6 && h >= 22) || (s === 0 && wd === 0 && h < 2 && this.day > 7)) return 'nytår';
    if (this.worldName !== 'hillerod') return null;
    if (wd === 6 && h >= 8 && h < 14 && s !== 3) return 'torvedag';
    if (s === 1 && wd === 3 && h >= 18) return 'slotsfest';
    if ((s === 0 || s === 2) && wd === 0 && h >= 10 && h < 15) return 'cykelløb';
    if (s === 3 && h >= 9 && h < 20) return 'julemarked';
    return null;
  };
  STB.EVENTS = {
    torvedag: { name: 'Torvedag', sub: 'Boder på Torvet. Folk har travlt og glemmer at låse cyklen.' },
    slotsfest: { name: 'Slotsfest', sub: 'Lanterner, musik og fyrværkeri ved Frederiksborg Slot.' },
    cykelløb: { name: 'Hillerød Cykelløb', sub: 'Stil op ved startlinjen og vind 1.500 kr.' },
    julemarked: { name: 'Julemarked', sub: 'Julemanden står på Torvet. Har du været sød?' },
    nytår: { name: 'Nytårsaften', sub: 'Fyrværkeri over Slottet. Godt nytår, Hillerød!' },
  };

  // ---------- Vejr og føre ----------
  const baseEnv = G.updateEnv;
  G.updateEnv = function (dt) {
    baseEnv.call(this, dt);
    const s = this.seasonIdx(), e = this.env;
    e.season = s;
    if (s === 3) { e.snow = this.rainLevel; e.rain = this.rainLevel * .25; e.ice = 1; }
    else { e.snow = 0; e.ice = 0; }
    e.leaves = s === 2 ? 1 : 0; e.petals = s === 0 ? 1 : 0;
  };

  // ---------- Torvet og festpladser ----------
  G.festSpots = function () {
    const w = this.world; if (w.fest) return w.fest;
    const torv = (this.postcardSpots ? this.postcardSpots().find(c => c.id === 'torvet') : null) || this.places.arkaden || this.places.station;
    const slot = this.places.slot || torv;
    return (w.fest = { torv, slot, race: this.places.race || this.places.station });
  };
  const stallImg = (col) => { const c = A.mk(12, 9), g = c.getContext('2d'); A.R(g, 0, 0, 12, 9, '#3a2a18'); for (let x = 0; x < 12; x += 3) A.R(g, x, 0, 2, 5, col); for (let x = 2; x < 12; x += 3) A.R(g, x, 0, 1, 5, '#f4f4f4'); A.R(g, 1, 5, 10, 3, '#a8784a'); A.R(g, 2, 6, 2, 1, '#c03030'); A.R(g, 6, 6, 2, 1, '#ffe14d'); return c; };
  const STALLS = ['#c03030', '#3060c0', '#20a060', '#e67e22', '#c03030', '#6a3d9a'].map(stallImg);
  const santa = [0, 1, 2, 3].map(f => A.person({ shirt: '#c02020', hair: '#f4f4f4', skin: '#f1c27d', frame: f }));
  const stallPos = (c, i) => ({ x: c.x + Math.cos(i * 1.05) * 9, y: c.y + Math.sin(i * 1.05) * 7 });

  G.updateEvents = function (dt) {
    const ev = this.eventNow(), p = this.player, inp = this.input.state, F = this.festSpots();
    // ny årstid
    const s = this.seasonIdx();
    if (this.flags.lastSeason !== s && ev !== 'nytår') {
      const first = this.flags.lastSeason === undefined; this.flags.lastSeason = s;
      if (!first) {
        const msg = { 0: 'Foråret er kommet! Kirsebærtræerne blomstrer, og cyklerne kommer frem fra kælderen.', 1: 'Sommer i Hillerød! Is, turister og ulåste cykler overalt.', 2: 'Efterår: blade på vejene og regn i luften. Pas på i svingene.', 3: 'VINTER! Sne på Slottet og glatte veje. Regndæk hjælper (garagen).' }[s];
        this.bigFlash = { text: STB.SEASONS[s].toUpperCase(), col: ['#ffb0d8', '#ffe14d', '#e67e22', '#cfe8ff'][s], t: 3.5, T: 3.5, sub: msg };
        this.news(`${STB.SEASONS[s]} i Hillerød: ${msg}`);
      }
    }
    // ny begivenhed
    if (ev !== this.lastEvent) {
      this.lastEvent = ev;
      if (ev) { const E = STB.EVENTS[ev]; this.showFlash(E.name.toUpperCase(), E.sub, '#ffe14d'); if (ev !== 'julemarked') this.news(`I dag: ${E.name}. ${E.sub}`); this.eventStart(ev); }
    }
    if (!ev) return;
    // markering på kortet
    const at = ev === 'torvedag' || ev === 'julemarked' ? F.torv : ev === 'cykelløb' ? F.race : F.slot;
    this.markers.push({ x: at.x, y: at.y, col: '#ffe14d', kind: 'event' });
    // Torvedag: boder hvor man kan købe æbleskiver og jordbær (liv)
    if ((ev === 'torvedag' || ev === 'julemarked') && p.mode === 'foot' && !this.prompt) {
      for (let i = 0; i < 6; i++) {
        const sp = stallPos(F.torv, i); if (STB.dist(p.x, p.y, sp.x, sp.y) > 2.6) continue;
        const what = ev === 'julemarked' ? STB.pick(['æbleskiver', 'gløgg (uden alkohol, Lea kører)', 'brændte mandler']) : STB.pick(['jordbær', 'nye kartofler', 'blomster', 'honning']);
        this.prompt = `E: Køb ${ev === 'julemarked' ? 'æbleskiver' : 'jordbær'} (20 kr, +40 liv)`;
        if (inp.interactP) { if (this.money >= 20) { this.money -= 20; p.hp = Math.min(100, p.hp + 40); this.bubble(p.x, p.y, 'Mmm, ' + what + '!'); this.audio && this.audio.cash(); } else this.bubble(p.x, p.y, 'Jeg er flad...'); }
        break;
      }
    }
    // Julemanden giver en gave én gang om dagen
    if (ev === 'julemarked') {
      const jm = { x: F.torv.x + 2, y: F.torv.y - 2 };
      if (STB.dist(p.x, p.y, jm.x, jm.y) < 2.8 && p.mode === 'foot' && !this.prompt) {
        const given = this.flags.santaDay === this.day;
        this.prompt = given ? 'Julemanden: "Ho ho, kom igen i morgen!"' : 'E: Snak med julemanden';
        if (inp.interactP && !given) { this.flags.santaDay = this.day; const gift = 100 + Math.floor(Math.random() * 3) * 100; this.money += gift; this.bubble(jm.x, jm.y, STB.pick(['Ho ho ho! Har du været sød? Nej? Her er alligevel en gave.', 'Ho ho! Jeg så dig tage den racercykel. Glædelig jul alligevel.', 'Ho ho! Rensdyrene er låst fast. Med bøjlelås.'])); this.showFlash('GAVE FRA JULEMANDEN', '+' + STB.fmtKr(gift), '#ff6060'); this.audio && this.audio.bell(); }
      }
    }
    // Cykelløbet: stil op ved startlinjen
    if (ev === 'cykelløb' && !this.side && !this.flags['race' + this.day] && STB.dist(p.x, p.y, F.race.x, F.race.y) < 4) {
      this.prompt = 'E: Stil op til Hillerød Cykelløb (præmie 1.500 kr)';
      if (inp.interactP) { this.flags['race' + this.day] = 1; this.side = { def: RACE, t: 0, objective: '' }; RACE.start(this, this.side); this.showFlash('KLAR, PARAT, START!', 'Kør gennem alle checkpoints', '#ffe14d'); this.audio && this.audio.bell(); }
    }
    // Nytår: nedtælling og fyrværkeri
    if (ev === 'nytår') {
      if (this.clock >= 23.98 && !this.flags['ny' + this.day]) { this.flags['ny' + this.day] = 1; this.bigFlash = { text: 'GODT NYTÅR!', col: '#ffe14d', t: 4, T: 4, sub: 'Hillerød går amok. Kæden sender en Kvikk Lunsj.' }; this.kvikk++; this.news('Nytårsnat: fyrværkeri over Slottet og en mystisk kvinde på cykel, der råbte "GODT NYTÅR!"'); for (let i = 0; i < 6; i++) this.launchRocket(true); }
      this.rocketT = (this.rocketT || 0) - dt; if (this.rocketT <= 0) { this.rocketT = .25 + Math.random() * (this.clock >= 23.5 || this.clock < 1 ? .4 : 1.2); this.launchRocket(); }
      if (Math.random() < dt * .3) { const q = STB.pick(this.peds); q && q.talk && q.talk(STB.pick(['GODT NYTÅR!', 'Pas på kanonslaget!', 'Hvor er min champagne?', 'Skål for Hillerød!'])); }
    }
    if (ev === 'slotsfest' && this.clock >= 22.5) { this.rocketT = (this.rocketT || 0) - dt; if (this.rocketT <= 0) { this.rocketT = .6 + Math.random() * 1.5; this.launchRocket(false, true); } }
  };
  // Når en begivenhed starter: flere folk og cykler
  G.eventStart = function (ev) {
    const F = this.festSpots(), w = this.world;
    if (ev === 'torvedag' || ev === 'slotsfest' || ev === 'julemarked') {
      const at = ev === 'slotsfest' ? F.slot : F.torv;
      for (let i = 0; i < 6; i++) { const [x, y] = w.freeSpot(at.x + (Math.random() - .5) * 30, at.y + (Math.random() - .5) * 30, .5); const b = new STB.Bike(x, y, Math.random() * 6, STB.randomBikeType ? STB.randomBikeType() : 'city', STB.pick(['#c03030', '#3060c0', '#20a060', '#e0e0e0']), Math.random() < .4); b.world = this.worldName; this.bikes.push(b); }
    }
  };
  // Folk samles ved festen
  const baseSpawn = G.spawn;
  G.spawn = function (initial) {
    baseSpawn.call(this, initial);
    const ev = this.eventNow(); if (!ev || ev === 'cykelløb') return;
    const F = this.festSpots(), at = ev === 'slotsfest' ? F.slot : ev === 'nytår' ? F.slot : F.torv;
    if (STB.dist(this.player.x, this.player.y, at.x, at.y) > 140) return;
    const near = this.peds.filter(q => STB.dist(q.x, q.y, at.x, at.y) < 40).length;
    if (near < 14) { const n = this.world.nearestNode(this.world.pedGraph, at.x + (Math.random() - .5) * 40, at.y + (Math.random() - .5) * 40, 60); if (n && n.adj.length) this.peds.push(new STB.Ped(this.world, n, Math.random)); }
  };
  const baseRhythm = STB.rhythm;
  STB.rhythm = function (h) { const r = baseRhythm(h), Gm = window.game; if (Gm && Gm.eventNow && Gm.eventNow() === 'cykelløb') return { ped: r.ped, cyc: r.cyc * 2.5 }; return r; };

  // Cykelløbet som et særligt sidejob
  const RACE = {
    id: 'cykelløb', name: 'Hillerød Cykelløb', col: '#ffe14d', event: true,
    start(Gm, s) { const r = STB.makeRoute(Gm, Gm.player, 1800, 9); s.cps = r ? r.pts : [Gm.places.station]; s.i = 0; },
    update(Gm, s) {
      if (Gm.player.mode !== 'bike') { s.objective = 'Cykelløbet: hop på en cykel!'; return; }
      const cp = s.cps[s.i];
      Gm.missionPoints = s.cps.slice(s.i).map((c, k) => ({ x: c.x, y: c.y, col: k === 0 ? '#ffe14d' : '#ffffff' }));
      if (STB.dist(Gm.player.x, Gm.player.y, cp.x, cp.y) < 6) { s.i++; Gm.audio && Gm.audio.pickup(); Gm.fx.push({ type: 'pow', x: Gm.player.x, y: Gm.player.y, t: .7, text: `${s.i}/${s.cps.length}` }); }
      if (s.i >= s.cps.length) { Gm.missionPoints = null; Gm.money += 1500; Gm.news('Ukendt kvinde vandt Hillerød Cykelløb på en cykel, der "lignede min", siger tidligere vinder'); Gm.showFlash('DU VANDT CYKELLØBET!', '+1.500 kr', '#ffe14d'); return 'done'; }
      s.target = s.cps[s.i]; s.objective = `Cykelløbet: checkpoint ${s.i + 1}/${s.cps.length}`;
    },
    reward: 0,
  };

  // ---------- Fyrværkeri ----------
  G.launchRocket = function (big, atSlot) {
    const F = this.festSpots(), p = this.player, base = atSlot || Math.random() < .4 ? F.slot : { x: p.x + (Math.random() - .5) * 60, y: p.y + (Math.random() - .5) * 40 };
    (this.rockets || (this.rockets = [])).push({ x: base.x + (Math.random() - .5) * 20, y: base.y + (Math.random() - .5) * 20, h: 0, vh: 9 + Math.random() * 4, t: 0, fuse: .9 + Math.random() * .6, col: STB.pick(['#ff3fa0', '#ffe14d', '#4fc0ff', '#9fe0a0', '#ff6040', '#ffffff']), big });
    this.audio && this.audio.ctx && this.audio.tone('sine', 400, this.audio.now(), .5, .03, null, 1400);
  };
  G.updateRockets = function (dt) {
    const R = this.rockets; if (!R || !R.length) return;
    for (const r of R) {
      r.t += dt;
      if (!r.burst) { r.h += r.vh * dt; if (r.t > r.fuse) { r.burst = true; r.bt = 0; r.parts = Array.from({ length: r.big ? 40 : 22 }, (_, i) => { const a = i / (r.big ? 40 : 22) * 6.283, v = (r.big ? 12 : 9) + Math.random() * 4; return { dx: Math.cos(a) * v, dy: Math.sin(a) * v * .7 }; }); if (this.audio && this.audio.ctx && STB.dist(r.x, r.y, this.player.x, this.player.y) < 120) this.audio.noise(this.audio.now(), .35, .5, 300); } }
      else r.bt += dt;
    }
    this.rockets = R.filter(r => !r.burst || r.bt < 1.6);
  };
  G.drawRockets = function (r) {
    const R = this.rockets; if (!R) return;
    const g = r.lctx;
    for (const k of R) {
      if (STB.dist(k.x, k.y, r.cx, r.cy) > 120) continue;
      if (!k.burst) { const [sx, sy] = r.P(k.x, k.y, k.h); g.fillStyle = '#fff8c0'; g.fillRect(Math.round(sx), Math.round(sy), 1, 2); g.fillStyle = 'rgba(255,200,120,.5)'; g.fillRect(Math.round(sx), Math.round(sy) + 2, 1, 3); continue; }
      const a = Math.max(0, 1 - k.bt / 1.6), fall = k.bt * k.bt * 2;
      g.globalAlpha = a; g.fillStyle = k.col;
      for (const q of k.parts) { const [sx, sy] = r.P(k.x + q.dx * k.bt * (1 - k.bt * .3), k.y + q.dy * k.bt * (1 - k.bt * .3), k.h - fall); g.fillRect(Math.round(sx), Math.round(sy), k.bt < .5 ? 2 : 1, k.bt < .5 ? 2 : 1); }
      g.globalAlpha = 1;
    }
  };

  // ---------- Tegning: boder, julemand, lanterner ----------
  const baseDraw = G.drawHotdogs;
  G.drawHotdogs = function (r) {
    baseDraw.call(this, r);
    const ev = this.eventNow(); if (!ev) return;
    const F = this.festSpots();
    if (ev === 'torvedag' || ev === 'julemarked') for (let i = 0; i < 6; i++) { const sp = stallPos(F.torv, i); r.sprite(STALLS[i], sp.x, sp.y, Math.round(i * 1.05 / 1.571) * 1.571 + 1.571); }
    if (ev === 'julemarked') r.sprite(santa[Math.floor(this.time * 2) % 2 ? 0 : 2], F.torv.x + 2, F.torv.y - 2, Math.sin(this.time) * .5 + 1.571);
    if (ev === 'cykelløb') { const g = r.lctx, [sx, sy] = r.P(F.race.x, F.race.y); for (let i = -6; i < 6; i++) { g.fillStyle = (i + Math.floor(sy)) % 2 ? '#fff' : '#111'; g.fillRect(Math.round(sx) + i * 2, Math.round(sy) - 1, 2, 2); } }
  };
  const baseOver = G.drawOverlays;
  G.drawOverlays = function (r) { baseOver.call(this, r); };

  // Lys: julelys i gågaderne, lanterner til slotsfest, glød fra raketter
  const RP = STB.Renderer.prototype, baseLight = RP.lighting;
  const XMAS = ['255,60,60', '60,255,90', '255,220,60', '80,150,255'];
  RP.lighting = function (Gm, tall) {
    baseLight.call(this, Gm, tall);
    Gm.drawRockets(this);
    const g = this.lctx, env = Gm.env, n = env.night, lw = this.lw, lh = this.lh, t = Gm.time;
    // årstidens farve og ting i luften
    if (env.season === 3) {
      g.fillStyle = `rgba(235,242,255,${.2 * (1 - n * .6)})`; g.fillRect(0, 0, lw, lh);
      const k = Math.floor(lw * lh / 500 * (.3 + env.snow));
      g.fillStyle = 'rgba(255,255,255,.85)';
      for (let i = 0; i < k; i++) { const x = ((i * 97.31 + Math.sin(t + i) * 6 + t * 8 - this.cx * STB.PPM) % (lw + 20) + lw + 20) % (lw + 20) - 10, y = ((i * 53.71 + t * (18 + i % 5 * 4) - this.cy * STB.PPM) % (lh + 20) + lh + 20) % (lh + 20) - 10; g.fillRect(x | 0, y | 0, i % 3 ? 1 : 2, i % 3 ? 1 : 2); }
    } else if (env.season === 2) {
      g.fillStyle = `rgba(200,110,30,${.08 * (1 - n * .6)})`; g.fillRect(0, 0, lw, lh);
      const cols = ['#d2691e', '#c8a020', '#a0401a'];
      for (let i = 0; i < 26; i++) { const x = ((i * 131.7 + Math.sin(t * 1.3 + i) * 10 + t * 14 - this.cx * STB.PPM) % (lw + 20) + lw + 20) % (lw + 20) - 10, y = ((i * 71.3 + t * 12 - this.cy * STB.PPM) % (lh + 20) + lh + 20) % (lh + 20) - 10; g.fillStyle = cols[i % 3]; g.fillRect(x | 0, y | 0, 2, 1); }
    } else if (env.season === 0) {
      for (let i = 0; i < 14; i++) { const x = ((i * 151.7 + Math.sin(t + i) * 12 + t * 10 - this.cx * STB.PPM) % (lw + 20) + lw + 20) % (lw + 20) - 10, y = ((i * 61.3 + t * 9 - this.cy * STB.PPM) % (lh + 20) + lh + 20) % (lh + 20) - 10; g.fillStyle = i % 2 ? '#ffc0dc' : '#fff0f6'; g.fillRect(x | 0, y | 0, 1, 1); }
    }
    const on = STB.clamp((n - .2) / .5, 0, 1); if (on <= 0) return;
    g.globalCompositeOperation = 'lighter';
    const ev = Gm.eventNow ? Gm.eventNow() : null;
    // julelys langs gågader og pladser
    if (env.season === 3 && Gm.worldName === 'hillerod') {
      const seen = new Set();
      for (const it of Gm.world.renderGrid.query(this.cx - 70, this.cy - 45, this.cx + 70, this.cy + 45)) {
        if (it.cat !== 'road' || seen.has(it) || !/pedestrian|living_street/.test(it.kind)) continue; seen.add(it);
        const P = it.pts; let acc = 0;
        for (let i = 2; i < P.length; i += 2) {
          const ax = P[i - 2], ay = P[i - 1], bx = P[i], by = P[i + 1], L = Math.hypot(bx - ax, by - ay);
          for (let d = (4 - acc % 4); d < L; d += 4) { const x = ax + (bx - ax) * d / L, y = ay + (by - ay) * d / L, k = Math.floor(x * 3 + y * 7) & 3; const p = this.P(x, y, 4); const tw = .6 + .4 * Math.sin(t * 3 + x); this.glow(p[0], p[1], 5, `rgba(${XMAS[k]},${.8 * on * tw})`); }
          acc += L;
        }
      }
    }
    if (ev === 'slotsfest') { const F = Gm.festSpots(); for (let i = 0; i < 14; i++) { const x = F.slot.x + Math.cos(i * .45) * 18, y = F.slot.y + Math.sin(i * .45) * 12, p = this.P(x, y, 3); this.glow(p[0], p[1], 10, `rgba(${XMAS[i % 4]},${.6 * on})`); } }
    for (const k of Gm.rockets || []) if (k.burst && k.bt < .6) { const p = this.P(k.x, k.y, k.h); this.glow(p[0], p[1], 22, `rgba(255,230,200,${(.6 - k.bt) * .7 * on})`); }
    g.globalCompositeOperation = 'source-over';
  };

  // ---------- Glatte veje om vinteren ----------
  // (game.js læser env.ice i grebs-beregningen)

  // ---------- Nisser: om vinteren har nogle folk nissehue ----------
  const PP = STB.Ped.prototype, basePed = PP.update;
  PP.update = function (dt, Gm) {
    if (this.nisse === undefined) {
      this.nisse = Gm && Gm.env && Gm.env.season === 3 && Math.random() < .18;
      if (this.nisse) { this.hair = '#d02020'; this.frames = [0, 1, 2, 3].map(f => A.person({ shirt: this.shirt, hair: '#d02020', skin: this.skin, frame: f })); }
    }
    return basePed.call(this, dt, Gm);
  };

  // ---------- HUD: årstid, ugedag og begivenhed under uret ----------
  const H = STB.HUD.prototype, baseHud = H.draw;
  H.draw = function (g) {
    baseHud.call(this, g);
    const Gm = this.G; if (!Gm.player || Gm.state === 'menu' || Gm.bigMap) return;
    const u = this.unit(), W = g.canvas.width, ev = Gm.eventNow();
    this.text(g, `${STB.WEEKDAYS[Gm.weekday()]} · ${Gm.season()}${ev ? ' · ' + STB.EVENTS[ev].name : ''}`, W / 2, 16 * u, 3 * u, ev ? '#ffe14d' : '#cfd8e8', 'center');
  };

  // ---------- Konsol: årstid og nytår ----------
  const U = STB.UI.prototype, baseRun = U.run;
  U.run = function (line) {
    const Gm = this.G, [cmd, a] = line.trim().split(/\s+/);
    if (cmd === 'årstid' && Gm.player) { const i = STB.SEASONS.map(s => s.toLowerCase()).indexOf((a || '').toLowerCase()); if (i >= 0) { Gm.day = ((i + 3) % 4) * 7 + 1; } this.print('> ' + line); this.print('Dag ' + Gm.day + ': ' + Gm.season()); return; }
    if (cmd === 'nytår' && Gm.player) { Gm.day = 21; Gm.clock = 23.9; this.print('> ' + line); this.print('Nytårsaften, kl. 23:54'); return; }
    if (cmd === 'dag' && Gm.player) { Gm.day = Math.max(1, +a || 1); this.print('> ' + line); this.print('Dag ' + Gm.day + ': ' + STB.WEEKDAYS[Gm.weekday()] + ', ' + Gm.season()); return; }
    return baseRun.call(this, line);
  };

  // ---------- Kobling ----------
  const baseHot = G.updateHotdogs;
  G.updateHotdogs = function () { baseHot.call(this); const dt = this._dt || 1 / 60; this.updateEvents(dt); this.updateRockets(dt); };
  // Cykelløbet bruger sidejob-maskineriet; afslut og vis som et sidejob
})();
