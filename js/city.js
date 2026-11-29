'use strict';
// Fase 2: byen reagerer. Varmekort over tyverier, skilte og plakater, ejere der genkender
// deres cykel, Hillerød Posten på telefonen og folks døgnrytme.
(function () {
  const A = STB.Art, G = STB.Game.prototype, CELL = 150;

  // ---------- Varmekort ----------
  const key = (Gm, x, y) => Gm.worldName + ':' + Math.floor(x / CELL) + ',' + Math.floor(y / CELL);
  G.heatAt = function (x, y) { const h = (this.flags.heat || {})[key(this, x, y)]; return h ? Math.min(1, h.v) : 0; };
  G.addHeat = function (x, y, v) {
    const H = this.flags.heat || (this.flags.heat = {}), k = key(this, x, y);
    const h = H[k] || (H[k] = { v: 0, n: 0 }); h.v = Math.min(1.5, h.v + v); h.n++;
    if (h.n === 3 || h.n === 8 || h.n === 15) this.news(STB.pick([
      `Cykeltyv hærger ved ${this.placeName(x, y)}`, `${h.n} cykler forsvundet ved ${this.placeName(x, y)}`,
      `Beboere ved ${this.placeName(x, y)} køber nye låse`, `Nabohjælp oprettet ved ${this.placeName(x, y)}`]));
  };
  G.decayHeat = function (dt) { // køler af over et par spil-dage
    const H = this.flags.heat; if (!H) return;
    for (const k in H) { H[k].v -= dt / (60 * 24 * 2); if (H[k].v <= 0) delete H[k]; }
  };
  G.placeName = function (x, y) {
    let best = null, bd = 1e9;
    for (const p of this.world.poi) {
      if (p.k.startsWith('node:') || !p.name || p.name.length > 26 || /^\d+$/.test(p.name) || /P.?[Hh]us|parking/i.test(p.name + ' ' + p.k)) continue;
      const d = STB.dist(p.x, p.y, x, y); if (d < bd) { bd = d; best = p; }
    }
    return best && bd < 600 ? best.name : (this.worldName === 'allerod' ? 'Allerød' : 'Hillerød');
  };
  const baseMount = G.mount;
  G.mount = function (b) {
    const before = this.stats.stolen;
    baseMount.call(this, b);
    if (this.stats.stolen > before) {
      this.addHeat(b.x, b.y, .18);
      if (this.stats.stolen === 1) this.news('Mystisk cykeltyv set i Hillerød');
      if (this.stats.stolen % 25 === 0) this.news(`${this.stats.stolen} cykler stjålet: "Det er en epidemi," siger borgmesteren`);
    }
  };

  // ---------- Skilte og plakater på lygtepælene ----------
  const sign = (() => { const c = A.mk(7, 6), g = c.getContext('2d'); A.R(g, 0, 0, 7, 6, '#111'); A.R(g, 1, 1, 5, 4, '#ffe14d'); A.R(g, 2, 2, 3, 2, '#111'); A.R(g, 3, 2, 1, 1, '#fff'); return c; })();
  const poster = (() => { const c = A.mk(7, 8), g = c.getContext('2d'); A.R(g, 0, 0, 7, 8, '#ddd'); A.R(g, 1, 1, 5, 1, '#c0392b'); A.R(g, 1, 4, 2, 2, '#333'); A.R(g, 4, 4, 2, 2, '#333'); A.R(g, 2, 5, 3, 1, '#c0392b'); return c; })();
  const baseOver = G.drawOverlays;
  G.drawOverlays = function (r) {
    baseOver.call(this, r);
    for (const l of this.world.tallGrid.query(r.cx - 70, r.cy - 45, r.cx + 70, r.cy + 45)) {
      if (l.type !== 'lamp') continue;
      const h = this.heatAt(l.x, l.y); if (h < .3) continue;
      const v = STB.hash(l.x * 7, l.y * 5); if (v > .2 + h * .6) continue;
      r.sprite(v < .15 + h * .25 ? sign : poster, l.x, l.y, 0, 3.2);
    }
  };

  // ---------- Ejeren genkender sin cykel ----------
  G.updateOwners = function (dt) {
    const p = this.player;
    this.ownerT = (this.ownerT || 0) - dt;
    if (p.mode !== 'bike' || !p.bike.stolen || p.bike.mine || p.bike.recognized || this.ownerT > 0) return;
    this.ownerT = 10;
    const ped = this.peds.find(q => q.state === 'walk' && STB.dist(q.x, q.y, p.x, p.y) < 12);
    if (ped && Math.random() < .12) {
      p.bike.recognized = true; ped.chase(14, STB.pick(['DEN DER ER MIN!', 'Det er MIN cykel, din tyv!', 'Jeg kender den klokke!', 'Hey! Min cykel har et klistermærke DÉR!']));
      this.news(`Ejer genkendte sin stjålne ${p.bike.name.toLowerCase()} ved ${this.placeName(p.x, p.y)}`);
    }
  };

  // ---------- Hillerød Posten ----------
  G.news = function (text) {
    const n = this.flags.news || (this.flags.news = []);
    if (n.length && n[n.length - 1].text === text) return;
    n.push({ text, day: this.day, clock: this.clock }); if (n.length > 40) n.shift();
    this.unreadNews = (this.unreadNews || 0) + 1;
  };
  const baseComplete = G.completeMission;
  G.completeMission = function () {
    const def = this.mission && this.mission.def;
    baseComplete.call(this);
    if (def) this.news(STB.pick([`"${def.title}": politiet står uforstående`, `Ny sag i Hillerød: ${def.title}`, `Ingen vidner til "${def.title}"`]));
  };
  const baseWanted = G.addWanted;
  G.addWanted = function (n, direct) {
    const before = this.wanted; baseWanted.call(this, n, direct);
    if (this.wanted >= 4 && before < 4) this.news(`Vild politijagt efter kvinde på cykel ved ${this.placeName(this.player.x, this.player.y)}`);
  };
  const baseBank = G.bankCombo;
  G.bankCombo = function () {
    const total = this.combo ? Math.round(this.combo.total * (this.combo.mult || 1)) : 0;
    baseBank.call(this);
    if (total > (this.flags.bestCombo || 600)) { this.flags.bestCombo = total; this.news(`Vidner: "Hun lavede ${total} point på en cykel!"`); }
  };
  // Telefonen får en tredje fane: Avisen
  const U = STB.UI.prototype, baseBuild = U.build, baseRender = U.renderPhone;
  U.build = function () {
    baseBuild.call(this);
    const tabs = this.phone.querySelector('.tabs'), btn = document.createElement('button');
    btn.dataset.tab = 'avis'; btn.textContent = 'Avisen'; btn.onclick = () => { this.tab = 'avis'; this.renderPhone(); };
    tabs.appendChild(btn);
  };
  U.switchTab = function () { this.tab = { sms: 'journal', journal: 'avis', avis: 'sms' }[this.tab] || 'sms'; this.renderPhone(); };
  U.renderPhone = function () {
    if (this.tab !== 'avis') return baseRender.call(this);
    const Gm = this.G, c = this.phone.querySelector('#phoneContent');
    this.phone.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === 'avis'));
    const n = (Gm.flags.news || []).slice().reverse(); Gm.unreadNews = 0;
    const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    c.innerHTML = `<h4 style="text-align:center;font-size:12px;text-decoration:none">HILLERØD POSTEN</h4>` +
      (n.length ? n.map(x => `<div class="msg"><div class="from">${esc(x.text)}</div><div style="opacity:.6;font-size:8px">Dag ${x.day}</div></div>`).join('') : '<p class="empty">Intet nyt i Hillerød. Endnu.</p>');
  };

  // ---------- Døgnrytme ----------
  STB.rhythm = function (h) {
    if (h >= 7 && h < 9) return { ped: 1.15, cyc: 2.2 };     // morgenmyldretid: mange på cykel
    if (h >= 9 && h < 16) return { ped: 1, cyc: 1 };
    if (h >= 16 && h < 18) return { ped: 1.1, cyc: 1.8 };    // hjem fra arbejde
    if (h >= 18 && h < 23) return { ped: 1.15, cyc: .7 };    // caféliv
    if (h >= 23 || h < 5) return { ped: .4, cyc: .3 };       // nat
    return { ped: .6, cyc: .8 };                              // tidlig morgen
  };

  // ---------- Kobling ----------
  const baseHot = G.updateHotdogs;
  G.updateHotdogs = function () { baseHot.call(this); const dt = this._dt || 1 / 60; this.decayHeat(dt); this.updateOwners(dt); };
})();
