'use strict';
// Fase 4: Leas garage (gemmes), pynt, opgraderinger og cykelsamlingen.
(function () {
  const A = STB.Art, G = STB.Game.prototype;
  const SLOTS = 8;
  const COLS = ['#ff3fa0', '#20a060', '#c03030', '#f5d90a', '#3060c0', '#111111', '#e0e0e0', '#e67e22', '#6a3d9a', '#2ec4b6'];
  const UP = {
    gear: { name: 'Gear', desc: '+15% topfart', price: 400 },
    tires: { name: 'Regndæk', desc: 'Godt greb i regn og sne', price: 300 },
    light: { name: 'Stærk lygte', desc: 'Ser langt om natten', price: 150 },
    alarm: { name: 'Alarm', desc: 'Ingen kan hive dig af cyklen', price: 500 },
  };
  const DECO = {
    basket: { name: 'Kurv', price: 60 },
    stickers: { name: 'Klistermærker', price: 80 },
    fringe: { name: 'Frynser på styret', price: 40 },
  };

  // Cyklens billede med pynt
  const imgCache = new Map();
  STB.bikeImg = function (type, col, deco) {
    const k = type + col + JSON.stringify(deco || {});
    let c = imgCache.get(k); if (c) return c;
    const base = A.bike(type, col); c = A.mk(base.width, base.height); const g = c.getContext('2d'); g.drawImage(base, 0, 0);
    const L = base.width - 2, cy = 3;
    if (deco && deco.basket) { A.R(g, L - 2, cy - 2, 3, 5, '#5a3a1a'); A.R(g, L - 1, cy - 1, 1, 3, '#a8784a'); }
    if (deco && deco.stickers) { A.R(g, 5, cy, 1, 1, '#ffe14d'); A.R(g, 7, cy, 1, 1, '#2ec4b6'); A.R(g, 9, cy, 1, 1, '#ff3fa0'); }
    if (deco && deco.fringe) { A.R(g, L - 4, 0, 1, 1, '#ff3fa0'); A.R(g, L - 4, 6, 1, 1, '#2ec4b6'); A.R(g, L - 5, 0, 1, 1, '#ffe14d'); A.R(g, L - 5, 6, 1, 1, '#ff3fa0'); }
    imgCache.set(k, c); return c;
  };
  // Lav en rigtig cykel ud fra en garage-plads
  G.bikeFromSlot = function (s, x, y, ang) {
    const b = new STB.Bike(x, y, ang, s.type, s.col, false);
    b.mine = true; b.persistent = true; b.world = this.worldName; b.up = s.up || {}; b.deco = s.deco || {}; b.slot = s;
    b.spec = Object.assign({}, b.spec, { max: b.spec.max * (b.up.gear ? 1.15 : 1) });
    b.img = STB.bikeImg(s.type, s.col, b.deco);
    return b;
  };

  // ---------- Garagens plads ved Leas hjem ----------
  G.garageSpot = function () {
    if (this.worldName !== 'hillerod' || !this.places.home) return null;
    if (!this.places.garage) { const h = this.places.home, [x, y] = this.world.freeSpot(h.x + 5, h.y + 2, .8); this.places.garage = { x, y }; }
    return this.places.garage;
  };
  G.updateGarage = function () {
    const at = this.garageSpot(); if (!at) return;
    this.markers.push({ x: at.x, y: at.y, col: '#b07cff', kind: 'garage' });
    const p = this.player, inp = this.input.state, gar = this.flags.garage || (this.flags.garage = []);
    if (STB.dist(p.x, p.y, at.x, at.y) > 3.5) return;
    if (p.mode === 'bike') {
      const b = p.bike;
      if (b.slot) { this.prompt = 'E: Parker cyklen i garagen'; if (inp.interactP) { this.parkInGarage(b); } return; }
      if (gar.length >= SLOTS) { this.prompt = 'Garagen er fuld (8 cykler)'; return; }
      this.prompt = `E: Sæt ${b.name.toLowerCase()} i garagen (den bliver din)`;
      if (inp.interactP) {
        const s = { type: b.type, col: b.col, up: {}, deco: {} }; gar.push(s); b.slot = s; b.mine = true; b.stolen = false;
        this.parkInGarage(b); this.showFlash('NY I GARAGEN', b.name, '#b07cff');
      }
      return;
    }
    this.prompt = 'E: Åbn garagen';
    if (inp.interactP && this.ui) this.ui.openGarage();
  };
  G.parkInGarage = function (b) {
    const p = this.player; this.bikes = this.bikes.filter(x => x !== b);
    p.bike = null; p.mode = 'foot'; p.vx = p.vy = 0; p.spd = 0; this.audio && this.audio.bell(); this.save(true);
  };
  // Cykelsamlingen: hvilke typer har Lea stjålet?
  const baseMount = G.mount;
  G.mount = function (b) {
    const was = b.stolen; baseMount.call(this, b);
    if (!was && b.stolen) { const t = this.flags.types || (this.flags.types = {}); if (!t[b.type]) { t[b.type] = 1; this.fx.push({ type: 'pow', x: b.x, y: b.y, t: 1.2, text: 'NY I SAMLINGEN: ' + b.name.toUpperCase() }); } }
  };

  // ---------- Garagens skærm ----------
  const U = STB.UI.prototype, baseBuild = U.build, baseToggle = U.toggle;
  U.build = function () {
    baseBuild.call(this);
    const el = this.garage = document.createElement('div');
    el.id = 'garage'; el.className = 'overlay hidden';
    el.innerHTML = '<div class="panel garagepanel"><h2>LEAS GARAGE</h2><div id="garageBody"></div><p class="hint">Esc: luk</p><div class="buttons"><button id="garageClose">Luk</button></div></div>';
    document.body.appendChild(el);
    el.querySelector('#garageClose').onclick = () => this.toggle(null);
    el.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) this.garageAct(b.dataset.act, +b.dataset.i, b.dataset.k); });
  };
  U.toggle = function (which) { baseToggle.call(this, which); this.garage.classList.toggle('hidden', this.open !== 'garage'); };
  U.openGarage = function () { this.toggle('garage'); this.sel = this.sel || 0; this.renderGarage(); };
  U.garageAct = function (act, i, k) {
    const Gm = this.G, gar = Gm.flags.garage || [], s = gar[i];
    const pay = price => { if (Gm.money < price) { Gm.bubble(Gm.player.x, Gm.player.y, 'Det har jeg ikke råd til...'); return false; } Gm.money -= price; Gm.audio && Gm.audio.cash(); return true; };
    if (act === 'sel') this.sel = i;
    else if (act === 'ride' && s) {
      const at = Gm.garageSpot(), b = Gm.bikeFromSlot(s, at.x, at.y, 0); Gm.bikes.push(b); Gm.mount(b); this.toggle(null); return;
    }
    else if (act === 'paint' && s && pay(100)) s.col = COLS[(COLS.indexOf(s.col) + 1) % COLS.length];
    else if (act === 'up' && s && !(s.up || {})[k] && pay(UP[k].price)) (s.up = s.up || {})[k] = 1;
    else if (act === 'deco' && s && !(s.deco || {})[k] && pay(DECO[k].price)) (s.deco = s.deco || {})[k] = 1;
    else if (act === 'sell' && s) { const v = Math.round((STB.VALUE[s.type] || 200) * .5); Gm.money += v; gar.splice(i, 1); this.sel = 0; Gm.audio && Gm.audio.cash(); }
    Gm.save(true); this.renderGarage();
  };
  U.renderGarage = function () {
    const Gm = this.G, gar = Gm.flags.garage || [], body = this.garage.querySelector('#garageBody'), s = gar[this.sel];
    const names = A.BIKE_TYPES, have = Gm.flags.types || {};
    const sw = c => `<span class="swatch" style="background:${c}"></span>`;
    let h = `<div class="garagegrid"><div><h4>Cykler (${gar.length}/${SLOTS})</h4>`;
    h += gar.length ? gar.map((x, i) => `<button class="slot ${i === this.sel ? 'on' : ''}" data-act="sel" data-i="${i}">${sw(x.col)} ${names[x.type].name}</button>`).join('') : '<p class="empty">Tom. Cykl hen til garagen og tryk E for at sætte en cykel ind.</p>';
    h += `<h4>Samling (${Object.keys(have).length}/${Object.keys(names).length})</h4><div class="coll">` + Object.keys(names).map(t => `<span class="${have[t] ? 'got' : ''}">${have[t] ? '✔' : '?'} ${have[t] ? names[t].name : '???'}</span>`).join('') + '</div></div>';
    if (s) {
      h += `<div><h4>${sw(s.col)} ${names[s.type].name}</h4><button data-act="ride" data-i="${this.sel}">Tag cyklen</button>`;
      h += `<button data-act="paint" data-i="${this.sel}">Ny lak (100 kr)</button>`;
      h += '<h4>Opgraderinger</h4>' + Object.entries(UP).map(([k, u]) => (s.up || {})[k] ? `<div class="own">✔ ${u.name}: ${u.desc}</div>` : `<button data-act="up" data-i="${this.sel}" data-k="${k}">${u.name}: ${u.desc} (${u.price} kr)</button>`).join('');
      h += '<h4>Pynt</h4>' + Object.entries(DECO).map(([k, d]) => (s.deco || {})[k] ? `<div class="own">✔ ${d.name}</div>` : `<button data-act="deco" data-i="${this.sel}" data-k="${k}">${d.name} (${d.price} kr)</button>`).join('');
      h += `<h4>&nbsp;</h4><button class="sell" data-act="sell" data-i="${this.sel}">Sælg (${Math.round((STB.VALUE[s.type] || 200) * .5)} kr)</button></div>`;
    }
    h += '</div>';
    body.innerHTML = h;
  };

  const baseHot = G.updateHotdogs;
  G.updateHotdogs = function () { baseHot.call(this); this.updateGarage(); };
})();
