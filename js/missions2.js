'use strict';
// Historien del 2 ("Ringklokkerne"), sidejob der kan tages igen og igen, og byggeklodserne til dem:
// rigtige steder fra kortet, ruter langs vejnettet, checkpoints, flygtende cyklister og bøller.
(function () {
  const A = STB.Art, G = STB.Game.prototype;
  const near = (G, o, r) => o && STB.dist(G.player.x, G.player.y, o.x, o.y) < r;
  const onBike = (G, b) => G.player.mode === 'bike' && (!b || G.player.bike === b);
  const mmss = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
  const COLNAME = { '#20a060': 'grøn', '#c03030': 'rød', '#f5d90a': 'gul', '#3060c0': 'blå', '#111111': 'sort', '#e0e0e0': 'hvid', '#8a8a8a': 'grå', '#e67e22': 'orange', '#6a3d9a': 'lilla', '#2c3e50': 'mørkeblå' };

  // ---------- Steder ----------
  const snap = (w, x, y) => { const n = w.nearestNode(w.pedGraph, x, y, 150); const [fx, fy] = w.freeSpot(n ? n.x : x, n ? n.y : y, .8); return { x: fx, y: fy }; };
  const byName = (w, re) => { const p = w.poi.find(o => re.test(o.name)); return p ? snap(w, p.x, p.y) : null; };
  const baseFind = G.findPlaces;
  G.findPlaces = function () {
    const pl = baseFind.call(this), w = this.world;
    if (this.worldName === 'hillerod') {
      const hosp = byName(w, /Nordsjællands Hospital/); if (hosp) pl.hospital = hosp;
      pl.police = byName(w, /^Station Midt$/) || pl.station;
      pl.pizza = byName(w, /^Slots Pizza$/) || byName(w, /Pizza/) || pl.arkaden;
      pl.court = byName(w, /Retten i Hillerød/) || pl.arkaden;
      pl.erhverv = byName(w, /^Erhvervshuset$/) || pl.station;
      pl.tower = byName(w, /Fangetårnet/) || pl.slot;
      pl.royal = byName(w, /Royal Stage/) || pl.station;
      pl.library = byName(w, /^Hillerød Bibliotek$/) || pl.arkaden;
      pl.kiosk = { x: pl.station.x + 6, y: pl.station.y + 3 };
      pl.race = byName(w, /^Posen$/) || byName(w, /^Kulturhaven$/) || pl.arkaden;
      pl.pant = pl.slot;
    } else {
      pl.library = byName(w, /Allerød Bibliotek/) || pl.station;
      pl.kiosk = { x: pl.station.x - 6, y: pl.station.y + 3 };
      pl.race = byName(w, /Lillerød Kirke/) || pl.hideout;
      pl.pant = byName(w, /Mungo Park/) || byName(w, /Bibliotek/) || pl.hideout;
      pl.police = snap(w, pl.station.x + 15, pl.station.y - 10);
    }
    for (const k of ['kiosk']) pl[k] = snap(w, pl[k].x, pl[k].y);
    return pl;
  };

  // ---------- Ruter og adresser ----------
  function bfsPath(graph, a, b) {
    const prev = new Map([[a.i, -1]]), q = [a.i];
    for (let h = 0; h < q.length; h++) {
      const i = q[h]; if (i === b.i) break;
      for (const e of graph.nodes[i].adj) if (!prev.has(e.n)) { prev.set(e.n, i); q.push(e.n); }
    }
    if (!prev.has(b.i)) return null;
    const path = []; for (let i = b.i; i !== -1; i = prev.get(i)) path.push(graph.nodes[i]);
    return path.reverse();
  }
  // Checkpoints langs vejnettet fra et startpunkt til et tilfældigt mål ca. "len" meter væk
  STB.makeRoute = function (G, from, len, count) {
    const w = G.world, g = w.pedGraph, a = w.nearestNode(g, from.x, from.y, 100);
    for (let tries = 0; tries < 30; tries++) {
      const ang = Math.random() * 7, b = w.nearestNode(g, from.x + Math.cos(ang) * len * .7, from.y + Math.sin(ang) * len * .7, 80);
      if (!a || !b || a === b) continue;
      const path = bfsPath(g, a, b); if (!path || path.length < 4) continue;
      let total = 0; const cum = [0];
      for (let i = 1; i < path.length; i++) { total += STB.dist(path[i - 1].x, path[i - 1].y, path[i].x, path[i].y); cum.push(total); }
      if (total < len * .5) continue;
      const pts = [];
      for (let k = 1; k <= count; k++) {
        const d = total * k / count; let i = cum.findIndex(c => c >= d); if (i < 1) i = 1;
        const t = (d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), p0 = path[i - 1], p1 = path[i];
        pts.push({ x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t });
      }
      return { pts, len: total };
    }
    return null;
  };
  // Tilfældig navngiven adresse (café, butik, ...) mellem min og max meter væk
  STB.randomAddress = function (G, from, min, max, not) {
    const w = G.world, cand = w.poi.filter(p => p.k.startsWith('node:') && p.name.length < 32 && !(not || []).includes(p.name))
      .filter(p => { const d = STB.dist(p.x, p.y, from.x, from.y); return d > min && d < max; });
    const p = STB.pick(cand.length ? cand : w.poi);
    const s = snap(w, p.x, p.y); s.name = p.name; return s;
  };

  // ---------- Bøller (Ringklokkerne) ----------
  const THUG = { shirt: '#9a1c2a', hair: '#1a1a1a', skin: '#e8b48a' }, BOSS = { shirt: '#d4af37', hair: '#e8e8e8', skin: '#c98e62' };
  const thugF = [0, 1, 2, 3].map(f => A.person({ ...THUG, frame: f })), thugD = A.personDown(THUG);
  const bossF = [0, 1, 2, 3].map(f => A.person({ ...BOSS, frame: f })), bossD = A.personDown(BOSS);
  STB.LINES.thug = ['Ring ring, du er færdig!', 'Det her er Ringklokkernes kvarter!', 'Kæden sender en pige?', 'Hvem tror du, du er?'];
  STB.LINES.boss = ['Jeg er Klokkeren. Ingen stjæler fra mig!', 'Mine klokker ringer for DIG!', 'Kæden er en has-been!'];
  const C = STB.Cop.prototype, baseCopUpdate = C.update, baseCopDraw = C.draw;
  C.update = function (dt, G) {
    if (this.kind !== 'thug' && this.kind !== 'boss') return baseCopUpdate.call(this, dt, G);
    if (this.sayT > 0) this.sayT -= dt;
    if (this.state === 'down') { this.timer -= dt; if (this.timer <= 0 && this.hp > 0) this.state = 'chase'; return; }
    const p = G.player, w = G.world, dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy) || 1;
    if (d > 45 && !this.aggro) return; // venter ved deres sted
    this.aggro = true; this.hitT = (this.hitT || 0) - dt;
    const sp = (this.kind === 'boss' ? 6.6 : 7.6) * dt;
    if (d > .9) {
      const nx = this.x + dx / d * sp, ny = this.y + dy / d * sp;
      if (!w.blocked(nx, ny, .3)) { this.x = nx; this.y = ny; } else if (!w.blocked(nx, this.y, .3)) this.x = nx; else if (!w.blocked(this.x, ny, .3)) this.y = ny;
      this.anim += dt * 9;
    }
    this.ang = Math.atan2(dy, dx);
    if (Math.random() < dt * .12) this.talk(STB.pick(this.kind === 'boss' ? STB.LINES.boss : STB.LINES.thug));
    if (d < 1.2 && this.hitT <= 0) {
      this.hitT = this.kind === 'boss' ? 1.3 : 1.7;
      if (p.mode === 'bike' && Math.hypot(p.vx, p.vy) < 7) G.pullOff('Af cyklen, Kæde-pige!');
      else if (p.mode === 'foot') { p.hp -= this.kind === 'boss' ? 8 : 4; G.fx.push({ type: 'pow', x: p.x, y: p.y, t: .6, text: STB.pick(['BAM!', 'DONK!', 'AV!']) }); G.audio && G.audio.punch(); }
    }
  };
  C.draw = function (r) {
    if (this.kind === 'thug') return r.sprite(this.state === 'down' ? thugD : thugF[Math.floor(this.anim) % 4], this.x, this.y, this.ang);
    if (this.kind === 'boss') return r.sprite(this.state === 'down' ? bossD : bossF[Math.floor(this.anim) % 4], this.x, this.y, this.ang, 0, 1.4);
    return baseCopDraw.call(this, r);
  };
  G.spawnThugs = function (at, n, boss) {
    const list = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.28, [x, y] = this.world.freeSpot(at.x + Math.cos(a) * 5, at.y + Math.sin(a) * 5, .4);
      const t = new STB.Cop(x, y, 'thug'); t.hp = 45; list.push(t); this.cops.push(t);
    }
    if (boss) { const [x, y] = this.world.freeSpot(at.x, at.y, .5); const b = new STB.Cop(x, y, 'boss'); b.hp = 260; list.push(b); this.cops.push(b); }
    return list;
  };

  // ---------- Fælles: checkpoints ----------
  const runCheckpoints = (G, m, opts) => {
    const cp = m.cps[m.i];
    G.missionPoints = m.cps.slice(m.i).map((c, k) => ({ x: c.x, y: c.y, col: k === 0 ? '#ffe14d' : '#ffffff' }));
    if (near(G, cp, 6)) { m.i++; G.audio && G.audio.pickup(); G.fx.push({ type: 'pow', x: G.player.x, y: G.player.y, t: .6, text: `${m.i}/${m.cps.length}` }); }
    if (m.i >= m.cps.length) { G.missionPoints = null; return 'done'; }
    m.target = m.cps[m.i];
    return null;
  };

  // ---------- Historien del 2: Ringklokkerne ----------
  const H = 'hillerod', AL = 'allerod';
  const needWorld = (G, m, world) => { if (G.worldName !== world) { m.target = G.places.platform; m.objective = `Tag S-toget til ${world === H ? 'Hillerød' : 'Allerød'}`; return true; } return false; };
  STB.MISSIONS.push(
    {
      id: 'r1', title: 'Tyven med ringklokken', anyWorld: true, reward: 1500,
      sms: 'LEA! Nogen har taget min yndlingscykel lige uden for kolonihavehuset. En fyr i rød jakke, der ringede med klokken og grinede. Fang ham! /K',
      done: 'Han bar en rød jakke med en klokke på ryggen. Ringklokkerne... en bande fra Hillerød. Det her er ikke slut. /K',
      start(G, m) { m.stage = 0; },
      update(G, m) {
        if (needWorld(G, m, AL)) return;
        if (m.stage === 0) {
          m.target = G.places.hideout; m.objective = 'Skynd dig hen til Kædens kolonihavehus';
          if (near(G, G.places.hideout, 30)) {
            const w = G.world, n = w.nearestNode(w.pedGraph, G.places.hideout.x + 25, G.places.hideout.y, 60);
            const c = new STB.Cyclist(w, n, Math.random); c.flee = true; c.keep = true; c.speed = 10.5; c.v = 6;
            c.look = { ...THUG }; c.riderImg = [0, 1].map(f => A.rider({ ...THUG, frame: f })); c.bike = new STB.Bike(c.x, c.y, 0, 'racer', '#ff3fa0', false);
            G.cyclists.push(c); m.thief = c; m.stage = 1; m.t = 0;
            G.bubble(c.x, c.y, 'Ring ring, Kæde-pige!', c);
          }
          return;
        }
        if (m.stage === 1) {
          if (G.cyclists.includes(m.thief)) {
            const d = STB.dist(G.player.x, G.player.y, m.thief.x, m.thief.y);
            if (d > 260 || m.t > 120) return { fail: 'Tyven slap væk.' };
            m.target = m.thief; m.objective = `Fang tyven i den røde jakke! Kør ind i ham eller hiv ham af (E)  ${mmss(120 - m.t)}`;
            return;
          }
          m.bike = G.bikes.filter(b => b.type === 'racer' && b.col === '#ff3fa0').pop(); m.stage = 2;
          G.showFlash('FANGET!', 'Bring Kædens cykel tilbage', '#ffe14d');
        }
        if (m.stage === 2) {
          if (m.bike && !G.bikes.includes(m.bike)) return { fail: 'Kædens cykel er væk.' };
          if (m.bike && !onBike(G, m.bike)) { m.target = m.bike; m.objective = 'Tag Kædens pink racer'; return; }
          m.target = G.places.hideout; m.objective = 'Kør Kædens cykel hjem til kolonihavehuset';
          if (near(G, G.places.hideout, 6)) { if (m.bike) m.bike.mine = true; return 'done'; }
        }
      },
      cleanup(G, m) { if (m.thief) G.cyclists = G.cyclists.filter(c => c !== m.thief); },
    },
    {
      id: 'r2', title: 'Ringklokkernes lager', anyWorld: true, reward: 2500,
      sms: 'Ringklokkerne har et lager ved Erhvervshuset i Hillerød. Tre af mine cykler står der, dem i guld. Hent dem og kør dem til Cykelkælderen, én ad gangen. Pas på bøllerne. /K',
      done: 'Alle tre guldcykler. Ringklokkerne er rasende. Godt. /K',
      start(G, m) { m.count = 0; m.spawned = false; m.bikes = []; },
      update(G, m) {
        if (needWorld(G, m, H)) return;
        const at = G.places.erhverv;
        if (!m.spawned && near(G, at, 140)) {
          m.spawned = true;
          for (let i = 0; i < 3; i++) { const [x, y] = G.world.freeSpot(at.x + (i - 1) * 3, at.y + 4, .5); const b = new STB.Bike(x, y, Math.PI / 2, STB.pick(['racer', 'el', 'city']), '#d4af37', true); b.world = H; b.persistent = true; b.gold = true; G.bikes.push(b); m.bikes.push(b); }
          G.spawnThugs(at, 3);
        }
        const p = G.player;
        if (onBike(G) && p.bike.gold) {
          m.target = G.places.fence; m.objective = `Kør guldcyklen til Cykelkælderen (${m.count}/3)`;
          if (near(G, G.places.fence, 5)) { G.bikes = G.bikes.filter(b => b !== p.bike); p.bike = null; p.mode = 'foot'; p.vx = p.vy = 0; p.spd = 0; m.count++; G.showFlash(`${m.count}/3`, 'Guldcykel afleveret', '#d4af37'); if (m.count >= 3) return 'done'; }
          return;
        }
        const left = m.bikes.filter(b => G.bikes.includes(b) && !b.rider);
        if (m.spawned && left.length + m.count < 3 && !onBike(G)) return { fail: 'En af guldcyklerne forsvandt.' };
        m.target = left[0] || at; m.objective = `Hent Kædens guldcykler ved Erhvervshuset (${m.count}/3)`;
      },
    },
    {
      id: 'r3', title: 'Rundt om Slotssøen', anyWorld: true, reward: 1500,
      sms: 'Ringklokkernes hurtigste rytter har sat rekord rundt om Slotssøen: 2:30. Slå den, så de ved, hvem der er hurtigst. Du skal være på cykel. /K',
      done: 'Ny rekord om Slotssøen. Hele Hillerød snakker om den pink lyn. /K',
      start(G, m) { m.i = 0; m.cps = null; m.go = false; },
      update(G, m) {
        if (needWorld(G, m, H)) return;
        if (!m.cps) {
          const lake = G.world.waters.find(a => a.name === 'Slotssø') || G.world.waters[0];
          const [x0, y0, x1, y1] = lake.bb, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 + 30, ry = (y1 - y0) / 2 + 30;
          m.cps = [];
          for (let k = 0; k < 8; k++) { const a = -Math.PI / 2 + k / 8 * 6.283; m.cps.push(snap(G.world, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry)); }
          m.cps.push(m.cps[0]);
        }
        if (!m.go) {
          m.target = m.cps[0]; m.objective = 'Kør til startstregen ved Slotssøen (på cykel)';
          G.missionPoints = [{ x: m.cps[0].x, y: m.cps[0].y, col: '#ffe14d' }];
          if (near(G, m.cps[0], 6) && onBike(G)) { m.go = true; m.i = 1; m.t = 0; G.showFlash('KØR!', 'Slå 2:30', '#9fe0a0'); }
          return;
        }
        if (m.t > 150) return { fail: 'For langsomt. Rekorden står stadig.' };
        const r = runCheckpoints(G, m);
        m.objective = `Kør rundt om Slotssøen: checkpoint ${m.i}/${m.cps.length}  ${mmss(150 - m.t)}`;
        if (r) { G.flags.slotsoRecord = Math.min(G.flags.slotsoRecord || 999, Math.round(m.t)); return r; }
      },
      cleanup(G) { G.missionPoints = null; },
    },
    {
      id: 'r4', title: 'Pizza på rekordtid', anyWorld: true, reward: 1000,
      sms: 'Jeg skylder ejeren af Slots Pizza en tjeneste. Hans bud er blevet "lånt" af Ringklokkerne. Kør tre pizzaer ud for ham, mens de er varme. /K',
      done: 'Pizzamanden siger tak. Gratis pizza resten af livet, siger han. Til mig, altså. /K',
      start(G, m) { m.n = 0; m.addr = null; },
      update(G, m) {
        if (needWorld(G, m, H)) return;
        if (!m.got) {
          m.target = G.places.pizza; m.objective = 'Hent pizzaerne ved Slots Pizza';
          if (near(G, G.places.pizza, 5)) { m.got = true; m.used = []; m.addr = STB.randomAddress(G, G.player, 200, 650); m.used.push(m.addr.name); m.t = 0; m.limit = 25 + STB.dist(G.player.x, G.player.y, m.addr.x, m.addr.y) / 6; G.showFlash('3 PIZZAER', 'Hurtigt, de bliver kolde!', '#ff8a6a'); }
          return;
        }
        if (m.t > m.limit) return { fail: 'Pizzaen blev kold. Kunden ringer og brokker sig.' };
        m.target = m.addr; m.objective = `Pizza ${m.n + 1}/3 til ${m.addr.name}  ${mmss(m.limit - m.t)}`;
        if (near(G, m.addr, 5)) {
          m.n++; G.money += 100; G.fx.push({ type: 'pow', x: G.player.x, y: G.player.y, t: .7, text: '+100 DRIKKEPENGE' }); G.audio && G.audio.cash();
          if (m.n >= 3) return 'done';
          m.addr = STB.randomAddress(G, G.player, 200, 650, m.used); m.used.push(m.addr.name); m.t = 0; m.limit = 25 + STB.dist(G.player.x, G.player.y, m.addr.x, m.addr.y) / 6;
        }
      },
    },
    {
      id: 'r5', title: 'Flyglet', anyWorld: true, reward: 2000,
      sms: 'Et flygel skal fra Royal Stage til Hillerød Bibliotek, og flyttemændene er Ringklokker. Tag ladcyklen og kør flyglet. FORSIGTIGT. Hvert bump koster. /K',
      done: 'Flyglet stod helt. Bibliotekaren græd af glæde. Ringklokkerne mistede et job. /K',
      start(G, m) { m.stage = 0; m.dmg = 0; },
      update(G, m) {
        if (needWorld(G, m, H)) return;
        const p = G.player;
        if (m.stage === 0) {
          m.target = G.places.royal; m.objective = 'Hent ladcyklen med flyglet ved Royal Stage';
          if (near(G, G.places.royal, 30) && !m.bike) { const [x, y] = G.world.freeSpot(G.places.royal.x + 2, G.places.royal.y, .8); m.bike = new STB.Bike(x, y, 0, 'cargo', '#2a2a2a', false); m.bike.world = H; m.bike.persistent = true; m.bike.mine = true; G.bikes.push(m.bike); }
          if (m.bike && onBike(G, m.bike)) { m.stage = 1; m.last = p.spd || 0; }
          else if (m.bike) m.target = m.bike;
          return;
        }
        if (!G.bikes.includes(m.bike)) return { fail: 'Ladcyklen med flyglet er væk.' };
        if (!onBike(G, m.bike)) { m.target = m.bike; m.objective = `Hop på ladcyklen igen (flygel: ${100 - Math.round(m.dmg)}%)`; m.last = 0; return; }
        const s = p.spd || 0, drop = (m.last || 0) - s;
        if (drop > 3.5 && !G.input.state.brake) { m.dmg += drop * 4; G.fx.push({ type: 'pow', x: p.x, y: p.y, t: .6, text: 'KLONK!' }); G.audio && G.audio.thud(); }
        m.last = s;
        if (m.dmg >= 100) return { fail: 'Flyglet er smadret. Det spiller kun "Lille Peter Edderkop" nu.' };
        m.target = G.places.library; m.objective = `Kør flyglet til Hillerød Bibliotek. Flygel: ${100 - Math.round(m.dmg)}%`;
        if (near(G, G.places.library, 6)) { G.money += Math.round((100 - m.dmg) * 10); return 'done'; }
      },
      cleanup(G, m) { if (m.bike && !m.bike.rider) G.bikes = G.bikes.filter(b => b !== m.bike); },
    },
    {
      id: 'r6', title: 'Dommerens elcykel', anyWorld: true, reward: 3000,
      sms: 'Dommeren ved Retten i Hillerød dømte min fætter for cykeltyveri. Nu vil jeg have dommerens elcykel. Tag den med toget til Allerød. Hehe. /K',
      done: 'Dommerens elcykel står i mit kolonihavehus. Retfærdighed, Kæde-style. /K',
      start(G, m) { m.stage = 0; },
      update(G, m) {
        const p = G.player;
        if (m.stage === 0) {
          if (needWorld(G, m, H)) return;
          const at = G.places.court;
          if (!m.bike && near(G, at, 150)) { const [x, y] = G.world.freeSpot(at.x + 3, at.y + 2, .6); m.bike = new STB.Bike(x, y, 0, 'el', '#2c3e50', true); m.bike.world = H; m.bike.persistent = true; m.bike.judge = true; G.bikes.push(m.bike); }
          m.target = m.bike || at; m.objective = 'Stjæl dommerens elcykel ved Retten i Hillerød';
          if (m.bike && onBike(G, m.bike)) { m.stage = 1; G.addWanted(2, true); G.bubble(p.x, p.y, 'Den er god nok, hr. dommer!'); }
          return;
        }
        if (m.bike && !G.bikes.includes(m.bike)) return { fail: 'Dommerens elcykel er væk.' };
        if (!onBike(G, m.bike)) { m.target = m.bike; m.objective = 'Hent dommerens elcykel igen'; return; }
        if (G.worldName === H) { m.target = G.places.platform; m.objective = 'Tag S-toget til Allerød med elcyklen (toget ryster også politiet af)'; return; }
        m.target = G.places.hideout; m.objective = 'Kør dommerens elcykel til Kædens kolonihavehus';
        if (near(G, G.places.hideout, 6)) { m.bike.mine = true; return 'done'; }
      },
    },
    {
      id: 'r7', title: 'Klokkeren ved Fangetårnet', anyWorld: true, reward: 4000,
      sms: 'Ringklokkernes boss kalder sig Klokkeren. Han holder til ved Fangetårnet. Tag boldtræet med og lær ham, at Hillerød ikke er hans. /K',
      done: 'Klokkeren er færdig. Ringklokkerne har ringet ud. Kom op til mig, Lea. /K',
      start(G, m) { m.spawned = false; },
      update(G, m) {
        if (needWorld(G, m, H)) return;
        const at = G.places.tower;
        if (!m.spawned && near(G, at, 120)) { m.spawned = true; m.gang = G.spawnThugs(at, 4, true); m.boss = m.gang[m.gang.length - 1]; }
        if (!m.spawned) { m.target = at; m.objective = 'Find Klokkeren ved Fangetårnet'; return; }
        if (m.boss.hp <= 0) { G.showFlash('KLOKKEREN ER NEDE!', 'Ringklokkerne har ringet ud', '#d4af37'); return 'done'; }
        m.target = m.boss; m.objective = `Slå Klokkeren ned! (boss: ${Math.max(0, Math.round(m.boss.hp / 2.6))}%)`;
      },
    },
    {
      id: 'r8', title: 'Fred i Allerød', anyWorld: true, reward: 5000,
      sms: 'Kom op i kolonihavehuset. Jeg har sat kaffe over. Og Kvikk Lunsj, selvfølgelig. /K',
      done: 'Tak, Lea. For alt. Byerne er dine nu. ...Men jeg har hørt rygter om en cykelbande i Hørsholm. /K',
      update(G, m) {
        if (needWorld(G, m, AL)) return;
        m.target = G.places.hideout; m.objective = 'Besøg Kæden i kolonihavehuset';
        if (near(G, G.places.hideout, 5)) { G.kaedenSay(['Ringklokkerne er væk.', 'Allerød og Hillerød er rolige igen.', 'Skål, Lea. I Kvikk Lunsj.']); G.bigFlash = { text: 'HISTORIEN ER SLUT', col: '#ffe14d', t: 5, T: 5, sub: '...foreløbig. Sidejob og Kvikk Lunsj venter stadig.' }; return 'done'; }
      },
    },
  );

  // ---------- Sidejob ----------
  STB.SIDEJOBS = [
    {
      id: 'bud', name: 'Cykelbud', col: '#4fc0ff', where: 'kiosk',
      desc: 'Kør pakker ud til adresser i byen, på tid',
      start(G, s) { s.n = 0; s.used = []; s.next = () => { s.addr = STB.randomAddress(G, G.player, 180, 700, s.used); s.used.push(s.addr.name); s.t = 0; s.limit = 20 + STB.dist(G.player.x, G.player.y, s.addr.x, s.addr.y) / 6.5; }; s.next(); },
      update(G, s) {
        if (s.t > s.limit) return { fail: `For sent. ${s.n} pakker leveret.`, pay: s.n * 150 };
        s.target = s.addr; s.objective = `Cykelbud: pakke ${s.n + 1}/4 til ${s.addr.name}  ${mmss(s.limit - s.t)}`;
        if (near(G, s.addr, 5)) {
          const bonus = Math.round((s.limit - s.t) * 4); s.n++; G.money += 150 + bonus; G.fx.push({ type: 'pow', x: G.player.x, y: G.player.y, t: .8, text: `+${150 + bonus} KR` }); G.audio && G.audio.cash();
          if (s.n >= 4) return 'done'; s.next();
        }
      },
      reward: 400,
    },
    {
      id: 'bestilling', name: 'Bestillingstyveri', col: '#4fd06f', where: 'fence',
      desc: 'En kunde vil have en helt bestemt cykel. Find den og bring den hertil',
      start(G, s) {
        const w = G.world, nodes = w.pedGraph.nodes.filter(n => n.adj.some(e => e.r.st.car) && STB.dist(n.x, n.y, G.player.x, G.player.y) > 300 && STB.dist(n.x, n.y, G.player.x, G.player.y) < 800);
        const n = STB.pick(nodes.length ? nodes : w.pedGraph.nodes), [x, y] = w.freeSpot(n.x + 2, n.y + 2, .5);
        const type = STB.pick(['racer', 'el', 'bmx', 'cargo', 'city']), col = STB.pick(Object.keys(COLNAME));
        s.bike = new STB.Bike(x, y, Math.random() * 6, type, col, true); s.bike.world = G.worldName; s.bike.persistent = true; s.bike.order = true; G.bikes.push(s.bike);
        s.label = `${COLNAME[col]} ${s.bike.name.toLowerCase()}`; s.t = 0;
      },
      update(G, s) {
        if (!G.bikes.includes(s.bike)) return { fail: 'Cyklen er væk.' };
        if (s.t > 240) return { fail: 'Kunden gad ikke vente længere.' };
        if (!onBike(G, s.bike)) { s.target = s.bike; s.objective = `Bestilling: stjæl en ${s.label} (se markering)  ${mmss(240 - s.t)}`; return; }
        s.target = G.places.fence; s.objective = `Bring ${s.label} hertil  ${mmss(240 - s.t)}`;
        if (near(G, G.places.fence, 5)) { const pay = s.bike.value * 2 + 300; G.bikes = G.bikes.filter(b => b !== s.bike); const p = G.player; p.bike = null; p.mode = 'foot'; p.vx = p.vy = 0; p.spd = 0; G.money += pay; G.showFlash('+' + STB.fmtKr(pay).toUpperCase(), 'Kunden er tilfreds', '#4fd06f'); return 'done'; }
      },
      reward: 0,
    },
    {
      id: 'løb', name: 'Gadeløb', col: '#ff9040', where: 'race',
      desc: 'Kør gennem alle checkpoints før tiden løber ud',
      start(G, s) {
        const r = STB.makeRoute(G, G.player, 1300, 7);
        if (!r) { s.cps = [G.places.station]; s.limit = 60; } else { s.cps = r.pts; s.limit = Math.round(r.len / 10.5) + 12; }
        s.i = 0; s.t = 0;
      },
      update(G, s) {
        if (G.player.mode !== 'bike') { s.objective = 'Gadeløb: hop på en cykel!'; }
        if (s.t > s.limit) return { fail: 'Tiden løb ud.' };
        const r = runCheckpoints(G, s);
        if (G.player.mode === 'bike') s.objective = `Gadeløb: checkpoint ${s.i + (r ? 0 : 1)}/${s.cps.length}  ${mmss(s.limit - s.t)}`;
        if (r) { const pay = 500 + Math.round((s.limit - s.t) * 15); G.money += pay; G.showFlash('VUNDET!', `+${STB.fmtKr(pay)}`, '#ff9040'); return 'done'; }
      },
      reward: 0,
    },
  ];
  G.sideStarts = function () {
    if (this.side) return;
    const p = this.player, inp = this.input.state;
    for (const def of STB.SIDEJOBS) {
      const at = this.places[def.where]; if (!at) continue;
      const pos = { x: at.x + (def.where === 'fence' ? 3 : 0), y: at.y + (def.where === 'fence' ? 3 : 0) };
      this.markers.push({ x: pos.x, y: pos.y, col: def.col, kind: 'side' });
      if (STB.dist(p.x, p.y, pos.x, pos.y) < 3.5) {
        this.prompt = `E: Sidejob – ${def.name}: ${def.desc}`;
        if (inp.interactP) { this.side = { def, t: 0, objective: '' }; def.start(this, this.side); this.showFlash(def.name.toUpperCase(), def.desc, def.col); this.audio && this.audio.sms(); }
      }
    }
  };
  G.finishSide = function (ok, why, pay) {
    const s = this.side; this.side = null; this.missionPoints = null;
    if (ok) { this.money += s.def.reward || 0; this.stats.sideJobs = (this.stats.sideJobs || 0) + 1; this.showFlash('SIDEJOB KLARET!', s.def.name + (s.def.reward ? ' +' + STB.fmtKr(s.def.reward) : ''), s.def.col); this.audio && this.audio.cash(); }
    else { if (pay) this.money += pay; this.showFlash('SIDEJOB SLUT', why, '#ff6060'); }
    if (s.bike && !ok && !s.bike.rider) this.bikes = this.bikes.filter(b => b !== s.bike);
  };
  const baseUM = G.updateMission;
  G.updateMission = function (dt) {
    if (!this.side) { baseUM.call(this, dt); this.sideStarts(); return; }
    // et sidejob er i gang: historien venter
    const story = this.mission, delay = this.missionDelay;
    this.mission = null; this.missionDelay = 1e9;
    baseUM.call(this, dt);
    this.mission = story; this.missionDelay = delay;
    const s = this.side; s.t += dt;
    const r = s.def.update(this, s, dt);
    if (s.target) this.markers.push({ x: s.target.x, y: s.target.y, col: '#ffe14d', kind: 'target' });
    this.objective = s.objective;
    if (r === 'done') this.finishSide(true); else if (r && r.fail) this.finishSide(false, r.fail, r.pay);
  };
  // Missionspunkter (checkpoints) tegnes som ringe på jorden og vises på minikortet
  const baseExtra = G.extraMarkers;
  G.extraMarkers = function () { return baseExtra.call(this).concat((this.missionPoints || []).map(p => ({ x: p.x, y: p.y, col: p.col }))); };
  const baseStuff = G.drawMissionStuff;
  G.drawMissionStuff = function (r) {
    baseStuff.call(this, r);
    const g = r.lctx;
    for (const p of this.missionPoints || []) {
      const [sx, sy] = r.P(p.x, p.y), rad = 3 * STB.PPM;
      g.strokeStyle = p.col; g.lineWidth = 2; g.setLineDash([4, 3]); g.beginPath(); g.ellipse(Math.round(sx), Math.round(sy), rad, rad * .9, this.time, 0, 7); g.stroke(); g.setLineDash([]);
      const [tx, ty] = r.P(p.x, p.y, 5); g.fillStyle = p.col; g.fillRect(Math.round(tx) - 1, Math.round(ty) - 1, 3, Math.max(2, Math.round(sy - ty)));
      g.fillRect(Math.round(tx) + 1, Math.round(ty) - 1, 6, 4);
    }
  };
})();

// ---------- Flere sidejob ----------
(function () {
  const G = STB.Game.prototype, near = (G, o, r) => o && STB.dist(G.player.x, G.player.y, o.x, o.y) < r;
  const mmss = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
  const FARES = ['Kør bare stærkt, jeg skal nå en date!', 'Er det her en stjålen cykel?', 'Min mormor cykler hurtigere.', 'Uh, pas på bilen!', 'Skal vi ikke tage S-toget?', 'Jeg giver drikkepenge, hvis jeg overlever.'];
  STB.SIDEJOBS.push(
    {
      id: 'pant', name: 'Pantjagt', col: '#9fe0a0', where: 'pant',
      desc: 'Saml tomme flasker til pant, før tiden løber ud',
      start(G, s) {
        const w = G.world, nodes = w.pedGraph.nodes.filter(n => n.adj.length && STB.dist(n.x, n.y, G.player.x, G.player.y) < 160 && STB.dist(n.x, n.y, G.player.x, G.player.y) > 15);
        s.pts = []; for (let i = 0; i < 12 && nodes.length; i++) { const n = STB.pick(nodes), [x, y] = w.freeSpot(n.x + (Math.random() - .5) * 4, n.y + (Math.random() - .5) * 4, .3); s.pts.push({ x, y, col: '#9fe0a0' }); }
        s.got = 0; s.t = 0;
      },
      update(G, s) {
        for (const p of s.pts) if (!p.taken && near(G, p, 2)) { p.taken = true; s.got++; G.money += 3; G.fx.push({ type: 'pow', x: p.x, y: p.y, t: .5, text: '+3 KR PANT' }); G.audio && G.audio.pickup(); }
        const left = s.pts.filter(p => !p.taken);
        G.missionPoints = left;
        if (!left.length) { const bonus = 300 + Math.round((90 - s.t) * 5); G.money += bonus; G.showFlash('ALLE FLASKER!', `Bonus +${STB.fmtKr(bonus)}`, '#9fe0a0'); return 'done'; }
        if (s.t > 90) return { fail: `Tiden løb ud. ${s.got} flasker samlet.` };
        left.sort((a, b) => STB.dist(G.player.x, G.player.y, a.x, a.y) - STB.dist(G.player.x, G.player.y, b.x, b.y));
        s.target = left[0]; s.objective = `Pantjagt: ${s.got}/${s.pts.length} flasker  ${mmss(90 - s.t)}`;
      },
      reward: 0,
    },
    {
      id: 'taxa', name: 'Cykeltaxa', col: '#ffd166', where: 'library',
      desc: 'Kør passagerer rundt i byen på ladcykel',
      start(G, s) {
        const p = G.player, [x, y] = G.world.freeSpot(p.x + 2, p.y, .8);
        s.bike = new STB.Bike(x, y, 0, 'cargo', '#ffd166', false); s.bike.mine = true; s.bike.persistent = true; s.bike.world = G.worldName; G.bikes.push(s.bike);
        s.n = 0; s.stage = 0; s.used = []; s.t = 0;
      },
      update(G, s) {
        if (!G.bikes.includes(s.bike)) return { fail: 'Taxaen er væk.' };
        if (G.player.bike !== s.bike) { s.target = s.bike; s.objective = 'Cykeltaxa: hop på den gule ladcykel'; return; }
        if (!s.from) { s.from = STB.randomAddress(G, G.player, 150, 450, s.used); s.used.push(s.from.name); s.stage = 0; }
        if (s.stage === 0) {
          s.target = s.from; s.objective = `Cykeltaxa: hent passageren ved ${s.from.name} (${s.n}/3)`;
          if (near(G, s.from, 5)) { s.stage = 1; s.to = STB.randomAddress(G, G.player, 250, 700, s.used); s.used.push(s.to.name); s.t = 0; s.limit = 25 + STB.dist(G.player.x, G.player.y, s.to.x, s.to.y) / 6; G.bubble(G.player.x, G.player.y, `Til ${s.to.name}, tak!`); }
          return;
        }
        if (s.t > s.limit) return { fail: 'Passageren stod af i protest.', pay: s.n * 200 };
        if (Math.random() < .004) G.bubble(G.player.x, G.player.y, STB.pick(FARES), G.player);
        s.target = s.to; s.objective = `Cykeltaxa: kør passageren til ${s.to.name}  ${mmss(s.limit - s.t)}`;
        if (near(G, s.to, 5)) {
          const pay = 200 + Math.round((s.limit - s.t) * 6); G.money += pay; G.fx.push({ type: 'pow', x: G.player.x, y: G.player.y, t: .8, text: `+${pay} KR` }); G.audio && G.audio.cash();
          s.n++; s.from = null; if (s.n >= 3) return 'done';
        }
      },
      reward: 300,
    },
    {
      id: 'flugt', name: 'Politiflugt', col: '#6fa8ff', where: 'police',
      desc: 'Start med 3 stjerner og hold dig fri af politiet i 75 sekunder',
      start(G, s) { G.addWanted(3, true); s.t = 0; G.bubble(G.player.x, G.player.y, 'Hey, betjent! Fang mig, hvis du kan!'); },
      update(G, s) {
        s.target = null; s.objective = `Politiflugt: hold dig fri!  ${mmss(75 - s.t)}`;
        if (s.wanted0 === undefined) s.wanted0 = true;
        if (G.wanted < 2 && s.t < 75) G.addWanted(2, true);
        if (s.t >= 75) { G.wanted = 0; G.heat = 0; G.money += 1500; G.showFlash('FRI!', '+1.500 kr for at narre politiet', '#6fa8ff'); return 'done'; }
      },
      reward: 0,
    },
  );
  // Bliver Lea anholdt eller kørt ned under et sidejob, slutter det
  for (const fn of ['busted', 'wasted']) {
    const base = G[fn];
    G[fn] = function () { if (this.side) this.finishSide(false, fn === 'busted' ? 'Anholdt!' : 'Kørt ned!'); return base.call(this); };
  }
})();

// ---------- Historien del 3: Den falske Kæde ----------
(function () {
  const A = STB.Art, G = STB.Game.prototype;
  const near = (G, o, r) => o && STB.dist(G.player.x, G.player.y, o.x, o.y) < r;
  const onBike = (G, b) => G.player.mode === 'bike' && (!b || G.player.bike === b);
  const mmss = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
  const needWorld = (G, m, world) => { if (G.worldName !== world) { m.target = G.places.platform; m.objective = `Tag S-toget til ${world === 'hillerod' ? 'Hillerød' : 'Allerød'}`; return true; } return false; };
  const FAKE = { shirt: '#141418', hair: '#f2c94c', skin: '#e8b48a' };
  const baseFind = G.findPlaces;
  G.findPlaces = function () {
    const pl = baseFind.call(this), w = this.world;
    if (this.worldName === 'hillerod') {
      const p = w.poi.find(o => /Badstueslottet/.test(o.name));
      if (p) { const n = w.nearestNode(w.pedGraph, p.x, p.y, 150); const [x, y] = w.freeSpot(n ? n.x : p.x, n ? n.y : p.y, .8); pl.badstue = { x, y }; } else pl.badstue = pl.slot;
    }
    return pl;
  };
  STB.MISSIONS.push(
    {
      id: 'k1', title: 'Kvikk Lunsj-smuglerne', anyWorld: true, reward: 2000,
      sms: 'Nyt problem, Lea. Nogen sælger falske Kvikk Lunsj i Hillerød. Jeg har en kasse ægte vare, der skal ud til mine kunder FØR de andre. Kør ruten. Hurtigt. /K',
      done: 'Kunderne fik ægte vare. Men de sagde, at "Kæden" allerede havde været der i går. Det var ikke mig... /K',
      start(G, m) { m.cps = null; m.i = 0; },
      update(G, m) {
        if (needWorld(G, m, 'hillerod')) return;
        if (!onBike(G)) { m.target = null; m.objective = 'Skaf dig en cykel til ruten (hop på en cykel)'; return; }
        if (!m.cps) { const r = STB.makeRoute(G, G.player, 1500, 6); m.cps = r ? r.pts : [G.places.station]; m.limit = r ? Math.round(r.len / 10) + 15 : 60; m.t = 0; G.showFlash('KØR!', 'Seks kunder venter', '#ff8a6a'); }
        if (m.t > m.limit) return { fail: 'For sent. De falske Kvikk Lunsj kom først.' };
        const cp = m.cps[m.i]; G.missionPoints = m.cps.slice(m.i).map((c, k) => ({ x: c.x, y: c.y, col: k ? '#ffffff' : '#ffe14d' }));
        if (near(G, cp, 6)) { m.i++; G.audio && G.audio.pickup(); G.fx.push({ type: 'pow', x: G.player.x, y: G.player.y, t: .6, text: `KUNDE ${m.i}/${m.cps.length}` }); }
        if (m.i >= m.cps.length) { G.missionPoints = null; return 'done'; }
        m.target = m.cps[m.i]; m.objective = `Lever ægte Kvikk Lunsj: kunde ${m.i + 1}/${m.cps.length}  ${mmss(m.limit - m.t)}`;
      },
      cleanup(G) { G.missionPoints = null; },
    },
    {
      id: 'k2', title: 'Den falske Kæde', anyWorld: true, reward: 2500,
      sms: 'Der kører en rundt i Allerød i SORT hættetrøje og guldkæde og siger, at det er mig. Det er IKKE mig. Fang bedrageren! /K',
      done: 'Bedrageren havde en seddel i lommen: "Hørsholm-Henrik betaler godt". Hørsholm... /K',
      start(G, m) { m.stage = 0; },
      update(G, m) {
        if (needWorld(G, m, 'allerod')) return;
        if (m.stage === 0) {
          const w = G.world, h = G.places.station, n = w.nearestNode(w.pedGraph, h.x + 60, h.y - 40, 80);
          const c = new STB.Cyclist(w, n, Math.random); c.flee = true; c.keep = true; c.speed = 11; c.v = 4;
          c.look = { ...FAKE }; c.riderImg = [0, 1].map(f => A.rider({ ...FAKE, frame: f })); c.bike = new STB.Bike(c.x, c.y, 0, 'el', '#d4af37', false);
          G.cyclists.push(c); m.fake = c; m.stage = 1; m.t = 0;
        }
        if (G.cyclists.includes(m.fake)) {
          if (m.t > 150 || STB.dist(G.player.x, G.player.y, m.fake.x, m.fake.y) > 320) return { fail: 'Den falske Kæde slap væk.' };
          m.target = m.fake; m.objective = `Fang den falske Kæde (sort hættetrøje, gul elcykel)  ${mmss(150 - m.t)}`;
          return;
        }
        G.showFlash('FANGET!', 'Bedrageren er afsløret', '#ffe14d');
        return 'done';
      },
      cleanup(G, m) { if (m.fake) G.cyclists = G.cyclists.filter(c => c !== m.fake); },
    },
    {
      id: 'k3', title: 'Kæden er forsvundet', anyWorld: true, reward: 1500, from: 'UKENDT NUMMER',
      sms: 'Vi har din ven med kæden. Vil du se Kæden igen, så følg sporene i Hillerød. Første spor: ved stationen. -H',
      done: 'Sidste spor: "Badstueslottet, i nat." Hørsholm-Henrik venter. Tag boldtræet med.',
      start(G, m) { m.n = 0; m.clue = null; m.used = []; },
      update(G, m) {
        if (needWorld(G, m, 'hillerod')) return;
        if (!m.clue) m.clue = m.n === 0 ? { x: G.places.station.x, y: G.places.station.y, name: 'Hillerød Station' } : STB.randomAddress(G, G.player, 300, 900, m.used);
        m.target = m.clue; m.objective = `Følg sporene: spor ${m.n + 1}/4 ved ${m.clue.name}`;
        if (near(G, m.clue, 5)) {
          m.used.push(m.clue.name); m.n++;
          const notes = ['Et Kvikk Lunsj-papir med en adresse skrevet på.', 'Et led fra en guldkæde på jorden...', 'En kvittering fra "Hørsholm Cykler".'];
          if (m.n < 4) G.sendSms('SPOR', notes[m.n - 1], 6);
          G.audio && G.audio.pickup(); m.clue = null;
          if (m.n >= 4) return 'done';
        }
      },
    },
    {
      id: 'k4', title: 'Befri Kæden', anyWorld: true, reward: 5000,
      sms: 'Lea... det er Kæden. De holder mig ved Badstueslottet. Hørsholm-Henrik og hans folk. Skynd dig. /K',
      done: 'Du kom. Selvfølgelig kom du. Lad os komme hjem. /K',
      start(G, m) { m.spawned = false; },
      update(G, m) {
        if (needWorld(G, m, 'hillerod')) return;
        const at = G.places.badstue;
        if (!m.spawned && near(G, at, 110)) { m.spawned = true; m.gang = G.spawnThugs(at, 5, true); m.boss = m.gang[m.gang.length - 1]; m.boss.hp = 320; G.bubble(m.boss.x, m.boss.y, 'Jeg er Hørsholm-Henrik! Velkommen til festen!', m.boss); }
        if (!m.spawned) { m.target = at; m.objective = 'Tag til Badstueslottet og befri Kæden'; return; }
        const left = m.gang.filter(t => t.hp > 0).length;
        if (!left) { G.showFlash('KÆDEN ER FRI!', 'Hørsholm-Henrik er slået', '#d4af37'); return 'done'; }
        m.target = m.gang.find(t => t.hp > 0); m.objective = `Slå Hørsholm-Henriks bande ned (${left} tilbage)`;
      },
    },
    {
      id: 'k5', title: 'Hjem med Kæden', anyWorld: true, reward: 8000,
      sms: 'Jeg sidder i ladcyklen. Politiet har hørt larmen. Få os til Allerød, Lea. Toget. /K',
      done: 'Hjemme. Kolonihavehuset har aldrig været så smukt. Du er ikke bare min yndlingstyv, Lea. Du er min bedste ven. /K',
      start(G, m) { m.stage = 0; },
      update(G, m) {
        const p = G.player;
        if (!m.bike) {
          if (G.worldName !== 'hillerod') { m.target = G.places.platform; m.objective = 'Tag S-toget til Hillerød og hent Kæden'; return; }
          const at = G.places.badstue || G.places.slot, [x, y] = G.world.freeSpot(at.x + 2, at.y, .8);
          m.bike = new STB.Bike(x, y, 0, 'cargo', '#ff3fa0', false); m.bike.mine = true; m.bike.persistent = true; m.bike.world = 'hillerod'; G.bikes.push(m.bike);
        }
        if (!G.bikes.includes(m.bike)) return { fail: 'Ladcyklen med Kæden er væk!' };
        if (!onBike(G, m.bike)) { m.target = m.bike; m.objective = 'Hop på ladcyklen med Kæden'; return; }
        if (!m.alarm) { m.alarm = true; G.addWanted(2, true); }
        if (Math.random() < .003) G.bubble(p.x, p.y, STB.pick(['Kør, Lea, KØR!', 'Jeg har aldrig elsket en ladcykel mere.', 'Pas på hullerne!', 'Har du en Kvikk Lunsj?']), p);
        if (G.worldName === 'hillerod') { m.target = G.places.platform; m.objective = 'Kør Kæden til Hillerød Station og tag S-toget'; return; }
        m.target = G.places.hideout; m.objective = 'Kør Kæden hjem til kolonihavehuset';
        if (near(G, G.places.hideout, 6)) {
          G.kaedenSay(['Hjemme igen.', 'Tak, Lea. For alt.']);
          G.bigFlash = { text: 'DEL 3 KLARET', col: '#ff8a6a', t: 5, T: 5, sub: 'Kæden er fri. Hørsholm-Henrik er historie.' };
          return 'done';
        }
      },
    },
  );
})();
