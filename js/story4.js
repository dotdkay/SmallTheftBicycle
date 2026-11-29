'use strict';
// Fase 8: historie og valg. Valg i missionerne, figurer der går igen (Fru Hansen, Pizzamanden,
// Dommeren, Lyssky Lars, Hørsholm-Henrik) og del 4: bandekrigen med fire slutninger.
(function () {
  const A = STB.Art, G = STB.Game.prototype;
  const near = (Gm, o, r) => o && STB.dist(Gm.player.x, Gm.player.y, o.x, o.y) < r;
  const onBike = (Gm, b) => Gm.player.mode === 'bike' && (!b || Gm.player.bike === b);
  const needWorld = (Gm, m, world) => { if (Gm.worldName !== world) { m.target = Gm.places.platform; m.objective = `Tag S-toget til ${world === 'hillerod' ? 'Hillerød' : 'Allerød'}`; return true; } return false; };
  const ally = Gm => Gm.flags.ally || 'ring', rival = Gm => ally(Gm) === 'ring' ? 'hors' : 'ring';
  const HQ = (Gm, g) => Gm.places[g === 'ring' ? 'ringHQ' : 'horsHQ'] || Gm.places.station;
  const gname = g => STB.GANGS[g].name;

  // ---------- Valg ----------
  // Gm.ask({ title, a, b, done(choice) }): vises nederst; E/Y = a, Q/LB = b
  G.ask = function (q) { this.choice = q; this.audio && this.audio.sms(); };
  G.resolveChoice = function (k) { const q = this.choice; if (!q) return; this.choice = null; (this.flags.choices || (this.flags.choices = {}))[q.id] = k; this.audio && this.audio.trick(); q.done(k); };
  G.updateChoice = function () {
    if (!this.choice) return;
    const inp = this.input.state; this.prompt = null;
    if (inp.interactP) this.resolveChoice('a'); else if (inp.weaponP) this.resolveChoice('b');
  };
  const H = STB.HUD.prototype, baseHud = H.draw;
  H.draw = function (g) {
    baseHud.call(this, g);
    const Gm = this.G, q = Gm.choice; if (!q || Gm.state !== 'play') return;
    const u = this.unit(), W = g.canvas.width, Hh = g.canvas.height, bw = Math.min(W - 20 * u, 300 * u), x = W / 2 - bw / 2, y = Math.round(Hh * .58);
    const pad = this.G.input.lastDevice === 'gamepad', ka = pad ? 'Y' : 'E', kb = pad ? 'LB' : 'Q';
    g.fillStyle = 'rgba(10,8,20,.9)'; g.fillRect(x, y, bw, 44 * u); g.fillStyle = '#ffe14d'; g.fillRect(x, y, bw, u); g.fillRect(x, y + 43 * u, bw, u);
    this.text(g, q.title, W / 2, y + 5 * u, 4 * u, '#ffe14d', 'center');
    this.text(g, `[${ka}] ${q.a}`, W / 2, y + 18 * u, 4 * u, '#9fe0a0', 'center');
    this.text(g, `[${kb}] ${q.b}`, W / 2, y + 30 * u, 4 * u, '#ff9a9a', 'center');
  };

  // ---------- Figurer der går igen ----------
  const LOOKS = {
    hansen: { shirt: '#a04070', hair: '#e0e0e0', skin: '#f1c27d' },
    pizza: { shirt: '#f4f4f4', hair: '#c03030', skin: '#d8a070' },
    judge: { shirt: '#141414', hair: '#f0f0f0', skin: '#f0c8a0' },
  };
  const NPCF = {}; for (const k in LOOKS) NPCF[k] = [0, 1, 2, 3].map(f => A.person({ ...LOOKS[k], frame: f }));
  G.addNpc = function (kind, x, y, name) { const [fx, fy] = this.world.freeSpot(x, y, .4); const n = { kind, x: fx, y: fy, name, ang: 0, anim: 0 }; (this.npcs || (this.npcs = [])).push(n); return n; };
  G.clearNpcs = function () { this.npcs = []; };
  const baseDraw = G.drawHotdogs;
  G.drawHotdogs = function (r) {
    baseDraw.call(this, r);
    for (const n of this.npcs || []) { const p = this.player; n.ang = Math.atan2(p.y - n.y, p.x - n.x); r.sprite(NPCF[n.kind][Math.floor(this.time * 2) % 2 ? 0 : 2], n.x, n.y, n.ang); }
  };

  // ---------- Bandefolk i missionerne (fjender og allierede) ----------
  G.spawnGang = function (at, gang, n, opts = {}) {
    const list = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.28 + (opts.rot || 0), [x, y] = this.world.freeSpot(at.x + Math.cos(a) * (opts.r || 5), at.y + Math.sin(a) * (opts.r || 5), .4);
      const c = new STB.Cop(x, y, 'thug'); c.gang = gang; c.mission = true; c.hp = opts.hp || 45; c.hx = x; c.hy = y;
      if (opts.ally) c.ally = true; else { c.provoked = true; c.aggro = true; }
      list.push(c); this.cops.push(c);
    }
    if (opts.boss) { const [x, y] = this.world.freeSpot(at.x, at.y, .5); const b = new STB.Cop(x, y, 'boss'); b.gang = gang; b.mission = true; b.provoked = true; b.aggro = true; b.hp = opts.bossHp || 280; b.bossName = opts.boss; list.push(b); this.cops.push(b); }
    return list;
  };
  const C = STB.Cop.prototype, baseUpd = C.update;
  C.update = function (dt, Gm) {
    if (!this.ally) return baseUpd.call(this, dt, Gm);
    if (this.hp <= 0) { this.state = 'down'; return; }
    this.hitT = (this.hitT || 0) - dt;
    let tgt = null, bd = 45;
    for (const c of Gm.cops) if (c.mission && !c.ally && c.hp > 0 && c.state !== 'down') { const d = STB.dist(c.x, c.y, this.x, this.y); if (d < bd) { bd = d; tgt = c; } }
    const goal = tgt || Gm.player, d = STB.dist(goal.x, goal.y, this.x, this.y);
    if (d > (tgt ? 1 : 3)) {
      const sp = 6.5 * dt, nx = this.x + (goal.x - this.x) / d * sp, ny = this.y + (goal.y - this.y) / d * sp;
      if (!Gm.world.blocked(nx, ny, .3)) { this.x = nx; this.y = ny; } else if (!Gm.world.blocked(nx, this.y, .3)) this.x = nx; else if (!Gm.world.blocked(this.x, ny, .3)) this.y = ny;
      this.anim += dt * 9;
    }
    this.ang = Math.atan2(goal.y - this.y, goal.x - this.x);
    if (tgt && d < 1.3 && this.hitT <= 0) {
      this.hitT = 1.1; tgt.hp -= 9; Gm.fx.push({ type: 'pow', x: tgt.x, y: tgt.y, t: .5, text: STB.pick(['POW!', 'BAM!', 'KLONK!']) });
      if (tgt.hp <= 0) { tgt.state = 'down'; tgt.timer = 1e9; }
    }
    if (Math.random() < dt * .1) this.talk(STB.pick(['For Lea!', 'Vi har din ryg!', ally(Gm) === 'ring' ? 'RING RING!' : 'For Hørsholm! Og Lea!']));
  };

  // ---------- Slutningerne ----------
  const ENDINGS = {
    'ring-a': { title: 'KLOKKESPILLET', text: 'Dommeren fik bogen, og politiet tømte Hørsholm-bandens villa for stjålne elcykler. Ringklokkerne blev Hillerøds officielle cykelpatrulje. De ringer stadig. Hele tiden.' },
    'ring-b': { title: 'KLOKKER OG KÆDER', text: 'Med bogen i hånden ejer Kæden Hørsholm-banden. Ringklokkerne og Kæden deler Nordsjælland, og hver lørdag ringer hele Hillerød Nord med klokkerne for Lea.' },
    'hors-a': { title: 'HØRSHOLM-FORLIGET', text: 'Politiet fik Ringklokkernes regnskab, og klokkerne blev konfiskeret. Hørsholm-banden gik lovlig og åbnede "Henriks Hjul" på Torvet. Lea får 90 % rabat. For altid.' },
    'hors-b': { title: 'GULD OG CHOKOLADE', text: 'Kæden og Hørsholm-banden styrer nu Nordsjælland. Kvikk Lunsj sælges i guldpapir, og Lea kaldes "Dronningen af Nordbanen". Ingen ved, hvad det betyder. Alle er bange.' },
  };
  G.showEnding = function () {
    const ch = this.flags.choices || {}, key = ally(this) + '-' + (ch.ledger || 'a'), E = ENDINGS[key];
    const lady = ch.lady === 'a' ? 'Fru Hansen strikker en hue til Lea hver jul. Den er lyserød.' : 'Fru Hansen købte en ny cykel. Med bøjlelås, GPS og en lille hund.';
    this.flags.ending = key; this.flags.endings = Object.assign(this.flags.endings || {}, { [key]: this.day });
    let el = document.getElementById('ending');
    if (!el) { el = document.createElement('div'); el.id = 'ending'; el.className = 'overlay'; document.body.appendChild(el); }
    const n = Object.keys(this.flags.endings).length;
    el.innerHTML = `<div class="panel creditspanel"><h1>DEL 4: <span>${E.title}</span></h1><p class="tag">BANDEKRIGEN ER SLUT</p>
      <div class="roll"><p>${E.text}</p><p>${lady}</p><p>Kæden spiser en Kvikk Lunsj og siger: "Ikke dårligt, Lea. Slet ikke dårligt."</p>
      <p class="small">Slutning ${n} af 4 set. Valgene i del 4 bestemmer slutningen. Skriv "mission 21" i konsollen (½) for at spille del 4 igen.</p></div>
      <div class="buttons"><button id="btnEnding">Fortsæt i fri leg</button></div></div>`;
    el.classList.remove('hidden');
    el.querySelector('#btnEnding').onclick = () => { el.classList.add('hidden'); this.ui && (this.ui.open = null); };
    if (this.ui) this.ui.open = 'ending';
    this.news(`Bandekrigen i Hillerød er forbi: ${E.title.toLowerCase()}`);
  };

  // ---------- Del 4: Bandekrigen ----------
  STB.MISSIONS.push(
    {
      id: 'd1', title: 'Fru Hansens røde damecykel', anyWorld: true, reward: 300,
      sms: 'Lea, en samler vil betale godt for en rød damecykel fra 1974. Der står én i Hillerød. Den er ikke låst ordentligt. Du ved, hvad du skal. /K',
      start(Gm, m) { m.stage = 0; },
      update(Gm, m) {
        if (needWorld(Gm, m, 'hillerod')) return;
        if (!m.bike) {
          m.addr = STB.randomAddress(Gm, Gm.player, 250, 700);
          m.bike = new STB.Bike(m.addr.x, m.addr.y, 0, 'dame', '#c03030', false); m.bike.world = 'hillerod'; m.bike.persistent = true; Gm.bikes.push(m.bike);
        }
        if (m.stage === 0) {
          if (!Gm.bikes.includes(m.bike)) { m.bike = null; return; }
          if (!onBike(Gm, m.bike)) { m.target = m.bike; m.objective = `Stjæl den røde damecykel ved ${m.addr.name}`; return; }
          m.stage = 1; const p = Gm.player; m.lady = Gm.addNpc('hansen', p.x + 4, p.y + 3, 'Fru Hansen');
          Gm.bubble(m.lady.x, m.lady.y, 'MIN CYKEL! Den har jeg haft siden 1974! Min Erling gav mig den...', m.lady);
        }
        if (m.stage === 1) {
          m.target = m.lady; m.objective = 'Fru Hansen står og græder. Hvad gør du?';
          if (!Gm.choice && near(Gm, m.lady, 14)) Gm.ask({ id: 'lady', title: 'Fru Hansen græder over sin cykel', a: 'Giv cyklen tilbage', b: 'Kør den til Lyssky Lars', done: k => {
            if (k === 'a') { const p = Gm.player; if (p.bike === m.bike) Gm.dismount(); Gm.bikes = Gm.bikes.filter(b => b !== m.bike); Gm.money += 200; Gm.kvikk++; Gm.bubble(m.lady.x, m.lady.y, 'Åh, tak min pige! Her, tag en Kvikk Lunsj og 200 kroner.', m.lady); Gm.news('Ærlig cykeltyv gav pensionist cyklen tilbage: "Hun var sød," siger Fru Hansen (81)'); Gm.addRep('kaeden', -3, true); m.stage = 3; }
            else { Gm.bubble(m.lady.x, m.lady.y, 'Din... DIN CYKELTYV!', m.lady); Gm.news('Pensionist mistede sin røde damecykel fra 1974: "Jeg håber, tyven får hul i dækket"'); m.stage = 2; }
          } });
          return;
        }
        if (m.stage === 2) {
          if (!onBike(Gm, m.bike)) { m.target = m.bike; m.objective = 'Hop på den røde damecykel igen'; return; }
          m.target = Gm.places.fence; m.objective = 'Kør damecyklen til Lyssky Lars ved Cykelkælderen';
          if (near(Gm, Gm.places.fence, 6)) { const p = Gm.player; Gm.bikes = Gm.bikes.filter(b => b !== m.bike); p.bike = null; p.mode = 'foot'; p.vx = p.vy = 0; p.spd = 0; Gm.money += 1500; Gm.bubble(p.x, p.y, 'Lyssky Lars: "1974? Den er SMUK. 1.500 kr."'); return 'done'; }
          return;
        }
        return 'done';
      },
      done: 'Hmm. Ok. Vi har større problemer: Hørsholm-Henrik er ude igen. Dommeren lod ham gå mod kaution. /K',
      cleanup(Gm) { Gm.clearNpcs(); },
      finish(Gm) { setTimeout(() => Gm.clearNpcs(), 8000); },
    },
    {
      id: 'd2', title: 'Krigserklæring', anyWorld: true, reward: 1000,
      sms: 'Ringklokkerne og Hørsholm-banden vil begge have Hillerød. Der bliver krig, Lea, og vi skal vælge side. Kom til kolonihavehuset. /K',
      start(Gm, m) {},
      update(Gm, m) {
        if (needWorld(Gm, m, 'allerod')) return;
        m.target = Gm.places.hideout; m.objective = 'Tag til Kædens kolonihavehus og vælg side i bandekrigen';
        if (m.chosen) return 'done';
        if (!Gm.choice && near(Gm, Gm.places.hideout, 6)) {
          Gm.kaedenSay(['Ringklokkerne er larmende, men loyale.', 'Hørsholm-banden har penge. Mange penge.', 'Du bestemmer, Lea.']);
          Gm.ask({ id: 'ally', title: 'Hvem skal Kæden alliere sig med?', a: 'Ringklokkerne (larm og BMX)', b: 'Hørsholm-banden (guld og elcykler)', done: k => {
            const a = k === 'a' ? 'ring' : 'hors', r = a === 'ring' ? 'hors' : 'ring'; Gm.flags.ally = a;
            const R = Gm.rep(); R[a] = Math.max(R[a], 40); R[r] = Math.min(R[r], -45);
            Gm.sendSms(gname(a).toUpperCase(), a === 'ring' ? 'RING RING! Velkommen i familien, Kæde-pige!' : 'Udmærket. Vi sender en kurv med trøfler. Og et våben.');
            Gm.sendSms(gname(r).toUpperCase(), 'Forkert valg, Lea. Meget forkert valg.');
            Gm.news(`Kæden og ${gname(a)} indgår alliance. ${gname(r)} raser`); m.chosen = true;
          } });
        }
      },
      done: 'Så er det sagt. Nu skal vi bruge information. Pizzamanden ved alt, hvad der sker i byen. /K',
    },
    {
      id: 'd3', title: 'Pizzamandens tip', anyWorld: true, reward: 1500,
      sms: 'Pizzamanden kører ud til alle i Hillerød, også til bandernes lagre. Snak med ham ved pizzeriaet. /K',
      start(Gm, m) { m.stage = 0; },
      update(Gm, m) {
        if (needWorld(Gm, m, 'hillerod')) return;
        const pz = Gm.places.pizza;
        if (!m.npc) m.npc = Gm.addNpc('pizza', pz.x + 2, pz.y + 1, 'Pizzamanden');
        if (m.stage === 0) {
          m.target = m.npc; m.objective = 'Snak med Pizzamanden ved pizzeriaet';
          if (near(Gm, m.npc, 4)) { Gm.bubble(m.npc.x, m.npc.y, `Lea! Pizza-heltinden! ${gname(rival(Gm))} bestiller 40 pizzaer om ugen til et lager. Følg min rute!`, m.npc); m.stage = 1; }
          return;
        }
        if (!onBike(Gm)) { m.target = null; m.objective = 'Hop på en cykel og følg Pizzamandens rute'; return; }
        if (m.stage === 1) {
          if (!m.cps) { const r = STB.makeRoute(Gm, Gm.player, 1100, 5); m.cps = r ? r.pts : [Gm.places.station]; m.i = 0; }
          Gm.missionPoints = m.cps.slice(m.i).map((c, k) => ({ x: c.x, y: c.y, col: k ? '#ffffff' : '#ff8a6a' }));
          if (near(Gm, m.cps[m.i], 6)) { m.i++; Gm.audio && Gm.audio.pickup(); }
          if (m.i < m.cps.length) { m.target = m.cps[m.i]; m.objective = `Følg pizzaruten til lageret (${m.i + 1}/${m.cps.length})`; return; }
          Gm.missionPoints = null; m.stage = 2;
          const end = m.cps[m.cps.length - 1]; m.stash = [];
          for (let i = 0; i < 5; i++) { const [x, y] = Gm.world.freeSpot(end.x + Math.cos(i) * 5, end.y + Math.sin(i) * 5, .5); const b = new STB.Bike(x, y, i, rival(Gm) === 'hors' ? 'el' : 'bmx', rival(Gm) === 'hors' ? '#d4af37' : '#c03030', false); b.world = 'hillerod'; b.persistent = true; b.stash = true; Gm.bikes.push(b); m.stash.push(b); }
          Gm.showFlash('LAGERET!', `${gname(rival(Gm))}s stjålne cykler`, '#ff8a6a');
        }
        const p = Gm.player;
        if (!p.bike.stash) { m.target = m.stash.find(b => Gm.bikes.includes(b) && !b.rider) || null; m.objective = `Stjæl en cykel fra ${gname(rival(Gm))}s lager`; return; }
        m.target = HQ(Gm, ally(Gm)); m.objective = `Kør cyklen til ${gname(ally(Gm))} som bevis`;
        if (near(Gm, m.target, 7)) { Gm.addRep(ally(Gm), 10); return 'done'; }
      },
      done: 'Beviset er godt. Men Dommeren har ringet. Til DIG. Det er enten meget godt eller meget skidt. /K',
      cleanup(Gm) { Gm.clearNpcs(); Gm.missionPoints = null; },
      finish(Gm) { Gm.clearNpcs(); },
    },
    {
      id: 'd4', title: 'Dommerens dilemma', anyWorld: true, reward: 2000, from: 'DOMMEREN',
      sms: 'Frk. Lea. Jeg ved, at det var Dem, der tog min elcykel. Men jeg har et tilbud. Mød mig ved retten.',
      start(Gm, m) { m.stage = 0; },
      update(Gm, m) {
        if (needWorld(Gm, m, 'hillerod')) return;
        const ct = Gm.places.court; if (!m.npc) m.npc = Gm.addNpc('judge', ct.x + 2, ct.y, 'Dommeren');
        const R = rival(Gm), hq = HQ(Gm, R);
        if (m.stage === 0) {
          m.target = m.npc; m.objective = 'Mød Dommeren ved retten';
          if (near(Gm, m.npc, 4)) { Gm.bubble(m.npc.x, m.npc.y, `${gname(R)} fører regnskab over alt, de stjæler. Skaf mig bogen, så glemmer jeg min elcykel.`, m.npc); m.stage = 1; }
          return;
        }
        if (m.stage === 1) {
          m.target = hq; m.objective = `Tag til ${gname(R)}s kvarter og find regnskabsbogen`;
          if (near(Gm, hq, 60)) { m.gang = Gm.spawnGang(hq, R, 4); m.stage = 2; Gm.showFlash('REGNSKABSBOGEN', 'Den er bevogtet', STB.GANGS[R].col); }
          return;
        }
        if (m.stage === 2) {
          const left = m.gang.filter(c => c.hp > 0 && c.state !== 'down');
          if (left.length) { m.target = left[0]; m.objective = `Slå vagterne ned (${left.length} tilbage)`; return; }
          m.book = m.book || (() => { const [x, y] = Gm.world.freeSpot(hq.x + 1, hq.y + 1, .4); return { x, y }; })();
          m.target = m.book; m.objective = 'Tag regnskabsbogen';
          if (near(Gm, m.book, 2.5)) { m.stage = 3; Gm.showFlash('BOGEN ER DIN', 'Nu skal den afleveres', '#ffe14d'); Gm.audio && Gm.audio.pickup(); }
          return;
        }
        if (m.stage === 3) {
          m.target = m.npc; m.objective = 'Kør tilbage til retten. Kæden ringer...';
          if (!m.called) { m.called = true; Gm.sendSms('KÆDEN', 'Lea, giv ikke bogen til Dommeren. Med den bog ejer VI dem. Tænk over det. /K'); }
          if (!Gm.choice && near(Gm, m.npc, 6)) Gm.ask({ id: 'ledger', title: 'Hvem skal have regnskabsbogen?', a: 'Dommeren (loven)', b: 'Kæden (magten)', done: k => {
            if (k === 'a') { Gm.bubble(m.npc.x, m.npc.y, 'Fremragende. Min elcykel er glemt. Næsten.', m.npc); Gm.news(`Politiet slår til mod ${gname(R)} efter anonymt tip`); Gm.wanted = 0; Gm.heat = 0; }
            else { Gm.bubble(m.npc.x, m.npc.y, 'Hvad?! Kom tilbage!', m.npc); Gm.sendSms('KÆDEN', 'Klogt. Med den her bog ejer vi Nordsjælland. /K'); Gm.addRep('kaeden', 10); Gm.addWanted(1, true); }
            m.stage = 4;
          } });
          return;
        }
        return 'done';
      },
      done: 'Nu kommer det store opgør. De samler sig på Torvet. Vores venner kommer også. /K',
      cleanup(Gm) { Gm.clearNpcs(); },
      finish(Gm) { setTimeout(() => Gm.clearNpcs(), 6000); },
    },
    {
      id: 'd5', title: 'Slaget om Torvet', anyWorld: true, reward: 5000,
      sms: 'Det er nu, Lea. Torvet. Hele banden møder op, og vores allierede kommer for at hjælpe. Tag boldtræet med. /K',
      start(Gm, m) {},
      update(Gm, m) {
        if (needWorld(Gm, m, 'hillerod')) return;
        const at = Gm.festSpots ? Gm.festSpots().torv : Gm.places.arkaden, R = rival(Gm), Al = ally(Gm);
        if (!m.gang) {
          m.target = at; m.objective = `Tag til Torvet og slå ${gname(R)} i bandekrigen`;
          if (near(Gm, at, 70)) {
            const boss = R === 'hors' ? 'Hørsholm-Henrik' : 'Klokker-Kim';
            m.gang = Gm.spawnGang(at, R, 6, { boss, bossHp: 260, r: 7 }); m.boss = m.gang[m.gang.length - 1];
            m.allies = Gm.spawnGang(Gm.player, Al, 4, { ally: true, r: 3 });
            Gm.bubble(m.boss.x, m.boss.y, R === 'hors' ? 'Henrik er tilbage! Og jeg har taget min advokat med!' : 'Jeg er Klokker-Kim, Klokkerens lillebror! RING RING!', m.boss);
            Gm.showFlash('SLAGET OM TORVET', `${gname(Al)} kæmper med dig`, STB.GANGS[Al].col);
          }
          return;
        }
        const left = m.gang.filter(c => c.hp > 0 && c.state !== 'down');
        if (!left.length) { Gm.showFlash('TORVET ER VUNDET!', `${gname(R)} flygter fra Hillerød`, '#ffe14d'); Gm.addRep(Al, 15); const RR = Gm.rep(); RR[R] = Math.max(RR[R], -10); return 'done'; }
        m.target = left.find(c => c === m.boss) || left[0]; m.objective = `Slå ${gname(R)} ned (${left.length} tilbage)`;
      },
      done: 'VI VANDT! Kom hjem til kolonihavehuset, Lea. Der er Kvikk Lunsj. Masser af Kvikk Lunsj. /K',
      cleanup(Gm, m) { if (m && m.allies) for (const c of m.allies) c.gone = true; },
      finish(Gm, m) { if (m && m.allies) for (const c of m.allies) c.gone = true; },
    },
    {
      id: 'd6', title: 'Hillerøds nye orden', anyWorld: true, reward: 10000,
      sms: 'Kom hjem, Lea. Lad os se, hvad vi har skabt. /K',
      start(Gm, m) {},
      update(Gm, m) {
        if (needWorld(Gm, m, 'allerod')) return;
        m.target = Gm.places.hideout; m.objective = 'Tag hjem til Kæden i kolonihavehuset';
        if (near(Gm, Gm.places.hideout, 6)) { Gm.kaedenSay(['Bandekrigen er slut.', 'Og du valgte, hvordan den sluttede.']); Gm.showEnding(); return 'done'; }
      },
    },
  );

  // Kobling
  const baseHot = G.updateHotdogs;
  G.updateHotdogs = function () { baseHot.call(this); this.updateChoice(); };
  // Et valg forsvinder, hvis missionen slutter
  const baseFail = G.failMission;
  G.failMission = function (why) { this.choice = null; this.clearNpcs(); return baseFail.call(this, why); };
})();
STB.ACHIEVEMENTS.push(
  { id: 'war', name: 'Fred i Nordsjælland', desc: 'Afslut bandekrigen (del 4)', test: Gm => !!Gm.flags.ending },
  { id: 'endings', name: 'Alle veje fører til Kvikk Lunsj', desc: 'Se alle fire slutninger', test: Gm => Object.keys(Gm.flags.endings || {}).length >= 4 },
);
