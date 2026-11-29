'use strict';
// Fase 5: bander, rygte og evner. Tre bander med hver sit kvarter, rygte der stiger og falder,
// bandejob der gør en anden bande sur, og evner Lea låser op.
(function () {
  const A = STB.Art, G = STB.Game.prototype;
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  STB.GANGS = {
    kaeden: { name: 'Kæden', col: '#ff3fa0', look: { shirt: '#111111', hair: '#ff3fa0', skin: '#f1c27d' }, world: 'allerod',
      lines: ['Kæden hilser.', 'Har du Kvikk Lunsj på dig?', 'Fire fingre, ingen spor.', 'Lea! Legenden selv.'],
      angry: ['Kæden er skuffet over dig.', 'Du har glemt, hvem der lærte dig det hele.'] },
    ring: { name: 'Ringklokkerne', col: '#e03040', look: { shirt: '#9a1c2a', hair: '#1a1a1a', skin: '#e8b48a' }, world: 'hillerod',
      lines: ['RING RING!', 'Har du hørt vores nye klokke?', 'Klokkeren er væk, men vi ringer stadig.', 'BMX for livet.'],
      angry: ['Ring ring, du er færdig!', 'Det her er VORES kvarter!', 'Kæde-pigen! Tag hende!'] },
    hors: { name: 'Hørsholm-banden', col: '#d4af37', look: { shirt: '#d4af37', hair: '#e8e0c0', skin: '#f0c8a0' }, world: 'hillerod',
      lines: ['Min elcykel koster mere end din lejlighed.', 'Hillerød er så... provinsielt.', 'Har du set min nye hjelm? Den er fra Milano.', 'Vi fra Hørsholm stjæler ikke. Vi låner permanent.'],
      angry: ['Hvor vover du!', 'Ring til min advokat! Og tag hende!', 'Du er IKKE velkommen her.'] },
  };
  const HOSTILE = -30;

  // ---------- Kvarterer ----------
  G.gangTurf = function () {
    const w = this.world; if (w.turf) return w.turf;
    const out = [], pl = this.places;
    const at = (fx, fy) => { const n = w.nearestNode(w.pedGraph, w.W * fx, w.H * fy, 400); const [x, y] = w.freeSpot(n ? n.x : w.W * fx, n ? n.y : w.H * fy, .6); return { x, y }; };
    if (this.worldName === 'hillerod') {
      out.push({ gang: 'ring', r: 400, ...at(.5, .2) });   // Hillerød Nord
      out.push({ gang: 'hors', r: 420, ...at(.86, .62) });  // mod Hørsholm, øst for byen
    } else if (pl.hideout) out.push({ gang: 'kaeden', r: 380, x: pl.hideout.x, y: pl.hideout.y });
    return (w.turf = out);
  };
  G.turfAt = function (x, y) { for (const t of this.gangTurf()) if (STB.dist(x, y, t.x, t.y) < t.r) return t; return null; };

  // ---------- Rygte ----------
  G.rep = function () {
    if (!this.flags.rep) { const i = this.missionIdx; this.flags.rep = { kaeden: Math.min(50, 10 + i * 3), ring: i > 9 ? -20 : 0, hors: i > 19 ? -15 : 0 }; }
    return this.flags.rep;
  };
  G.addRep = function (g, n, quiet) {
    const R = this.rep(), before = R[g]; R[g] = STB.clamp(R[g] + n, -100, 100);
    if (!quiet && n) this.fx.push({ type: 'pow', x: this.player.x, y: this.player.y - 1.5, t: 1.3, text: `${STB.GANGS[g].name.toUpperCase()} ${n > 0 ? '+' : ''}${n}` });
    if (before > HOSTILE && R[g] <= HOSTILE) { this.sendSms(STB.GANGS[g].name.toUpperCase(), STB.pick(STB.GANGS[g].angry) + ' Hold dig væk fra vores kvarter.'); this.news(`${STB.GANGS[g].name} truer kvinde på cykel`); }
    if (before <= HOSTILE && R[g] > HOSTILE) this.sendSms(STB.GANGS[g].name.toUpperCase(), 'Okay. Vi glemmer det. Denne gang.');
  };
  // Tyveri i et bandekvarter gør banden sur
  const baseMount = G.mount;
  G.mount = function (b) {
    const before = this.stats.stolen; baseMount.call(this, b);
    if (this.stats.stolen > before) { const t = this.turfAt(b.x, b.y); if (t && t.gang !== 'kaeden') this.addRep(t.gang, -2); }
    if (this.hasSkill('steel') && !b._steel) { b._steel = true; b.spec = Object.assign({}, b.spec, { max: b.spec.max * 1.08 }); }
  };
  // Historien flytter rygte
  const baseComplete = G.completeMission;
  G.completeMission = function () {
    const def = this.mission && this.mission.def; baseComplete.call(this);
    if (!def) return;
    const txt = (def.title || '') + ' ' + (def.sms || '');
    this.addRep('kaeden', 6, true);
    if (/^r/.test(def.id) || /Ringklokke|Klokkeren/.test(txt)) this.addRep('ring', -6, true);
    if (/Hørsholm/.test(txt)) this.addRep('hors', -8, true);
  };
  const baseEv = G.ev;
  G.ev = function (k, n) { baseEv.call(this, k, n); if (k === 'dailies') this.addRep('kaeden', 4); if (k === 'sideJobs') this.addRep('kaeden', 2, true); };
  const baseFinishSide = G.finishSide;
  G.finishSide = function (ok, why, pay) { const s = this.side; baseFinishSide.call(this, ok, why, pay); if (ok && s && !s.def.gang) this.addRep('kaeden', 2, true); };

  // ---------- Evner ----------
  STB.SKILLS = [
    { id: 'fingers', name: 'Hurtige fingre', desc: 'Låse åbnes 35 % hurtigere', req: 'Kæden-rygte 40', ok: Gm => Gm.rep().kaeden >= 40 },
    { id: 'spring', name: 'Fjederben', desc: 'Hop 25 % højere', req: '5.000 stil-point i alt', ok: Gm => (Gm.stats.style || 0) >= 5000 },
    { id: 'steel', name: 'Stålben', desc: '+8 % topfart på alle cykler', req: 'Cykl 15 km', ok: Gm => (Gm.stats.km || 0) >= 15 },
    { id: 'shadow', name: 'Skyggen', desc: 'Politiet glemmer dig dobbelt så hurtigt', req: 'Ringklokkerne-rygte 30', ok: Gm => Gm.rep().ring >= 30 },
    { id: 'talk', name: 'Snakketøj', desc: 'Halv chance for at snakke dig fri af en anholdelse', req: 'Hørsholm-banden-rygte 30', ok: Gm => Gm.rep().hors >= 30 },
    { id: 'dogs', name: 'Hundevenlig', desc: 'Hunde logrer, og ejerne giver drikkepenge', req: 'Klap 15 hunde', ok: Gm => (Gm.stats.dogsPetted || 0) >= 15 },
  ];
  G.hasSkill = function (id) { return !!(this.flags.skills || {})[id]; };
  G.skillMul = function (k) { return k === 'lock' && this.hasSkill('fingers') ? .65 : 1; };
  G.checkSkills = function () {
    const S = this.flags.skills || (this.flags.skills = {});
    for (const s of STB.SKILLS) if (!S[s.id] && s.ok(this)) {
      S[s.id] = this.day; this.bigFlash = { text: 'NY EVNE: ' + s.name.toUpperCase(), col: '#9fe0a0', t: 3.5, T: 3.5, sub: s.desc };
      this.audio && this.audio.pickup(); break;
    }
  };
  const baseHop = G.startHop;
  G.startHop = function (airT, big) { return baseHop.call(this, airT * (this.hasSkill('spring') ? 1.25 : 1), big); };
  const baseBusted = G.busted;
  G.busted = function () {
    if (this.hasSkill('talk') && Math.random() < .5) {
      this.wanted = 0; this.heat = 0; this.arrestT = 0;
      const p = this.player; this.bubble(p.x, p.y, STB.pick(['Betjent, min cykel blev STJÅLET. Jeg var bare ved at finde den.', 'Kender De ikke min far? Han er dommer i Hørsholm.', 'Er det her Skjulte Kamera?']));
      this.showFlash('SNAKKEDE SIG FRI', 'Snakketøj virker', '#9fe0a0'); return;
    }
    return baseBusted.apply(this, arguments);
  };
  const baseFoot = G.footInteract;
  G.footInteract = function (dt, inp) {
    const before = this.stats.dogsPetted || 0; const r = baseFoot.call(this, dt, inp);
    if ((this.stats.dogsPetted || 0) > before && this.hasSkill('dogs')) { this.money += 25; this.fx.push({ type: 'pow', x: this.player.x, y: this.player.y - 1, t: 1, text: 'DRIKKEPENGE +25 KR' }); }
    return r;
  };

  // ---------- Bandefolk i kvartererne ----------
  const looks = {};
  for (const g in STB.GANGS) { const L = STB.GANGS[g].look; looks[g] = { f: [0, 1, 2, 3].map(f => A.person({ ...L, frame: f })), d: A.personDown(L) }; }
  const C = STB.Cop.prototype, baseUpd = C.update, baseDraw = C.draw;
  C.update = function (dt, Gm) {
    if (!this.gang) return baseUpd.call(this, dt, Gm);
    const hostile = Gm.rep()[this.gang] <= HOSTILE || this.provoked;
    if (this.hp < (this._hp || this.hp) && !this.provoked) { this.provoked = true; Gm.addRep(this.gang, -5); }
    this._hp = this.hp;
    if (hostile || this.state === 'down') { const hp0 = Gm.player.hp, r = baseUpd.call(this, dt, Gm); if (Gm.player.hp < hp0) Gm.player.hp = hp0 - (hp0 - Gm.player.hp) * .5; return r; }
    // venlig: slentrer rundt ved stedet og snakker
    if (this.sayT > 0) this.sayT -= dt;
    const p = Gm.player, d = STB.dist(p.x, p.y, this.x, this.y);
    this.wT = (this.wT || 0) - dt;
    if (this.wT <= 0) { this.wT = 2 + Math.random() * 3; this.wa = Math.random() * 6.28; this.walk = Math.random() < .5; }
    if (this.walk) {
      const nx = this.x + Math.cos(this.wa) * 1.2 * dt, ny = this.y + Math.sin(this.wa) * 1.2 * dt;
      if (!Gm.world.blocked(nx, ny, .3) && STB.dist(nx, ny, this.hx, this.hy) < 8) { this.x = nx; this.y = ny; this.ang = this.wa; this.anim += dt * 5; } else this.wT = 0;
    }
    if (d < 6) { this.ang = Math.atan2(p.y - this.y, p.x - this.x); if (!(this.sayT > 0) && Math.random() < dt * .5) this.talk(STB.pick(STB.GANGS[this.gang].lines)); }
  };
  C.draw = function (r) {
    if (!this.gang) return baseDraw.call(this, r);
    const L = looks[this.gang]; r.sprite(this.state === 'down' ? L.d : L.f[Math.floor(this.anim) % 4], this.x, this.y, this.ang);
  };
  G.updateGangs = function (dt) {
    const p = this.player;
    this.gangT = (this.gangT || 0) - dt; if (this.gangT > 0) return; this.gangT = 1.5;
    this.rep(); this.checkSkills();
    for (const t of this.gangTurf()) {
      const d = STB.dist(p.x, p.y, t.x, t.y), crew = this.cops.filter(c => c.gang === t.gang && c.hp > 0 && !c.mission);
      if (d < t.r * .5 && !crew.length && !this.mission?.def.noGangs) {
        for (let i = 0; i < 3; i++) {
          const a = i * 2.1, [x, y] = this.world.freeSpot(t.x + Math.cos(a) * 4, t.y + Math.sin(a) * 4, .4);
          const c = new STB.Cop(x, y, 'thug'); c.gang = t.gang; c.hp = 45; c.hx = x; c.hy = y; this.cops.push(c);
        }
      } else if (d > t.r * 1.3) for (const c of crew) c.gone = true;
      // første gang Lea kommer ind i et kvarter
      const seen = this.flags.turfSeen || (this.flags.turfSeen = {});
      if (d < t.r && !seen[t.gang]) { seen[t.gang] = 1; const g = STB.GANGS[t.gang]; this.showFlash(g.name.toUpperCase() + 'S KVARTER', this.rep()[t.gang] <= HOSTILE ? 'De kan ikke lide dig. Pas på!' : 'Opfør dig pænt. Eller lad være.', g.col); }
    }
    if (this.hasSkill('shadow') && this.wanted > 0) this.heatT = (this.heatT || 0) + 1.5 * .9;
  };

  // ---------- Bandejob ----------
  const near = (Gm, o, r) => o && STB.dist(Gm.player.x, Gm.player.y, o.x, o.y) < r;
  const baseFind = G.findPlaces;
  G.findPlaces = function () {
    const pl = baseFind.call(this);
    if (this.worldName === 'hillerod') { const T = this.gangTurf(); pl.ringHQ = T.find(t => t.gang === 'ring'); pl.horsHQ = T.find(t => t.gang === 'hors'); }
    return pl;
  };
  STB.SIDEJOBS.push(
    {
      id: 'klokke', gang: 'ring', name: 'Klokkeløbet', col: '#e03040', where: 'ringHQ',
      desc: 'Ringklokkerne vil have dig til at ringe med klokken gennem hele Nord. +rygte hos dem, Hørsholm bliver sur',
      start(Gm, s) { const r = STB.makeRoute(Gm, Gm.player, 900, 6); s.cps = r ? r.pts : [Gm.places.station]; s.i = 0; },
      update(Gm, s) {
        if (Gm.rep().ring <= HOSTILE) return { fail: 'Ringklokkerne vil ikke snakke med dig.' };
        if (Gm.player.mode !== 'bike') { s.objective = 'Klokkeløbet: hop på en cykel!'; return; }
        s.objective = `Klokkeløbet: ring ved checkpoint ${s.i + 1}/${s.cps.length}`;
        const i0 = s.i, cp = s.cps[s.i];
        Gm.missionPoints = s.cps.slice(s.i).map((c, k) => ({ x: c.x, y: c.y, col: k === 0 ? '#e03040' : '#ffffff' }));
        if (near(Gm, cp, 6)) { s.i++; Gm.audio && Gm.audio.bell(); Gm.fx.push({ type: 'pow', x: Gm.player.x, y: Gm.player.y, t: .7, text: 'RING RING!' }); }
        if (s.i >= s.cps.length) { Gm.missionPoints = null; Gm.money += 600; Gm.addRep('ring', 15); Gm.addRep('hors', -6, true); Gm.sendSms('RINGKLOKKERNE', 'Det var smukt. Næsten som Klokkeren selv. Her er 600 kr.'); return 'done'; }
        s.target = s.cps[s.i];
        if (s.i !== i0) return;
      },
      reward: 0,
    },
    {
      id: 'elcykel', gang: 'hors', name: 'Elcykel til villaen', col: '#d4af37', where: 'horsHQ',
      desc: 'Hørsholm-banden vil have en elcykel. Den skal være flot. +rygte hos dem, Ringklokkerne bliver sure',
      start(Gm, s) {
        const w = Gm.world, nodes = w.pedGraph.nodes.filter(n => n.adj.length && STB.dist(n.x, n.y, Gm.player.x, Gm.player.y) > 200 && STB.dist(n.x, n.y, Gm.player.x, Gm.player.y) < 600);
        const n = STB.pick(nodes.length ? nodes : w.pedGraph.nodes), [x, y] = w.freeSpot(n.x + 2, n.y + 2, .5);
        s.bike = new STB.Bike(x, y, Math.random() * 6, 'el', '#e0e0e0', true); s.bike.world = Gm.worldName; s.bike.persistent = true; Gm.bikes.push(s.bike);
      },
      update(Gm, s) {
        if (Gm.rep().hors <= HOSTILE) return { fail: 'Hørsholm-banden vil ikke snakke med dig.' };
        const p = Gm.player;
        if (p.mode !== 'bike' || p.bike.type !== 'el' || p.bike.mine) { s.target = Gm.bikes.includes(s.bike) ? s.bike : null; s.objective = 'Elcykel til villaen: stjæl en elcykel (fx den markerede) og kør den til Hørsholm-banden'; return; }
        s.target = Gm.places.horsHQ; s.objective = 'Kør elcyklen til Hørsholm-banden';
        if (near(Gm, Gm.places.horsHQ, 6)) {
          const b = p.bike; Gm.bikes = Gm.bikes.filter(x => x !== b); p.bike = null; p.mode = 'foot'; p.vx = p.vy = 0; p.spd = 0;
          Gm.money += 900; Gm.addRep('hors', 15); Gm.addRep('ring', -6, true);
          Gm.sendSms('HØRSHOLM-BANDEN', 'Acceptabel. Lidt provinsiel, men acceptabel. 900 kr. Kys kys.'); return 'done';
        }
      },
      reward: 0,
    },
  );
  // bandejob kan kun tages, når banden ikke hader Lea
  const baseStarts = G.sideStarts;
  G.sideStarts = function () {
    const R = this.rep(), hidden = STB.SIDEJOBS.filter(d => d.gang && R[d.gang] <= HOSTILE);
    if (!hidden.length) return baseStarts.call(this);
    const all = STB.SIDEJOBS; STB.SIDEJOBS = all.filter(d => !hidden.includes(d));
    try { baseStarts.call(this); } finally { STB.SIDEJOBS = all; }
  };

  // ---------- Kortet: bandekvarterer ----------
  const H = STB.HUD.prototype, baseBig = H.bigMap;
  H.bigMap = function (g, u) {
    baseBig.call(this, g, u);
    const Gm = this.G, W = innerWidth, Hh = innerHeight, m = this.mini;
    const sc = Math.min((W - 40 * u) / m.width, (Hh - 50 * u) / m.height), x0 = (W - m.width * sc) / 2, y0 = (Hh - m.height * sc) / 2 + 6 * u, S = this.miniScale;
    for (const t of Gm.gangTurf()) {
      const x = x0 + t.x / S * sc, y = y0 + t.y / S * sc, r = t.r / S * sc, G2 = STB.GANGS[t.gang];
      g.globalAlpha = .18; g.fillStyle = G2.col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.globalAlpha = .8; g.strokeStyle = G2.col; g.lineWidth = u; g.setLineDash([4 * u, 3 * u]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      this.text(g, G2.name.toUpperCase(), x, y - r - 6 * u, 3 * u, G2.col, 'center');
    }
  };
  const baseMini = H.minimap;
  H.minimap = function (g, u) {
    baseMini.call(this, g, u);
    const Gm = this.G, t = Gm.player && Gm.turfAt(Gm.player.x, Gm.player.y);
    if (t) { const G2 = STB.GANGS[t.gang], R = Gm.rep()[t.gang]; this.text(g, G2.name.toUpperCase() + (R <= HOSTILE ? ' (FJENDTLIG)' : ''), 8 * u + 35 * u, innerHeight - 8 * u, 3 * u, G2.col, 'center'); }
  };

  // ---------- Telefonen: fanen "Bander" ----------
  const U = STB.UI.prototype, baseBuild = U.build, baseRender = U.renderPhone;
  U.build = function () {
    baseBuild.call(this);
    const tabs = this.phone.querySelector('.tabs'), btn = document.createElement('button');
    btn.dataset.tab = 'bander'; btn.textContent = 'Bander'; btn.onclick = () => { this.tab = 'bander'; this.renderPhone(); };
    tabs.appendChild(btn);
  };
  U.switchTab = function () { this.tab = { sms: 'journal', journal: 'saml', saml: 'bander', bander: 'avis', avis: 'sms' }[this.tab] || 'sms'; this.renderPhone(); };
  U.renderPhone = function () {
    if (this.tab !== 'bander') return baseRender.call(this);
    const Gm = this.G, c = this.phone.querySelector('#phoneContent'), R = Gm.rep(), S = Gm.flags.skills || {};
    this.phone.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === 'bander'));
    const bar = v => { const pct = (v + 100) / 2; return `<div style="height:8px;border:2px solid #1a2a12;margin:3px 0 2px;position:relative"><div style="position:absolute;left:0;top:0;bottom:0;width:${pct}%;background:${v <= HOSTILE ? '#a02020' : v >= 30 ? '#2a7a2a' : '#6a7a5a'}"></div><div style="position:absolute;left:50%;top:-2px;bottom:-2px;width:2px;background:#1a2a12"></div></div>`; };
    const mood = v => v <= HOSTILE ? 'Fjendtlig – de jagter dig i deres kvarter' : v < 0 ? 'Sur' : v < 30 ? 'Neutral' : v < 60 ? 'Venner' : 'Familie';
    c.innerHTML = `<h4>Rygte</h4>` + Object.entries(STB.GANGS).map(([k, g]) => `<div class="msg"><div class="from" style="color:${g.col === '#d4af37' ? '#8a6a00' : g.col === '#ff3fa0' ? '#b0106a' : '#a01020'}">${esc(g.name)}: ${R[k]}</div>${bar(R[k])}<div>${mood(R[k])} · Kvarter: ${k === 'kaeden' ? 'Allerød' : k === 'ring' ? 'Hillerød Nord' : 'Hillerød Øst'}</div></div>`).join('') +
      `<p class="empty">Bandejob ved de farvede ringe i kvartererne giver rygte, men den anden bande bliver sur. Tyveri i et kvarter gør banden sur. Kortet (M) viser kvartererne.</p>` +
      `<h4>Evner (${Object.keys(S).length}/${STB.SKILLS.length})</h4><ul>` + STB.SKILLS.map(s => `<li style="${S[s.id] ? 'color:#0a5a0a' : 'opacity:.6'}">${S[s.id] ? '★' : '☆'} <b>${esc(s.name)}</b>: ${esc(s.desc)}${S[s.id] ? '' : ` <i>(kræver: ${esc(s.req)})</i>`}</li>`).join('') + '</ul>';
    c.scrollTop = 0;
  };

  const baseHot = G.updateHotdogs;
  G.updateHotdogs = function () { baseHot.call(this); this.updateGangs(this._dt || 1 / 60); };
})();
