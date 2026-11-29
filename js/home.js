'use strict';
// Fase 6: Leas lejlighed. Trofævæg (cykelsamling, postkort, bedrifter, avisudklip, Kvikk Lunsj-pyramide)
// og møbler man kan købe. Plus gamepad-styring af garage- og lejlighedsmenuerne.
(function () {
  const A = STB.Art, G = STB.Game.prototype;
  STB.FURNITURE = {
    plant: { name: 'Planter', desc: 'Lea taler med dem. De svarer ikke.', price: 120 },
    lava: { name: 'Lavalampe', desc: 'Stemning. Meget stemning.', price: 200 },
    bean: { name: 'Sækkestol', desc: 'Man kommer aldrig op igen.', price: 350 },
    coffee: { name: 'Kaffemaskine', desc: 'Godmorgen-kaffe: start dagen med en combo-bonus.', price: 400 },
    shelf: { name: 'Kvikk Lunsj-vitrine', desc: 'Viser alle de Kvikk Lunsj, du har fundet.', price: 500 },
    record: { name: 'Pladespiller', desc: 'Spiller en lille melodi, når du kommer hjem.', price: 600 },
    tv: { name: 'Fjernsyn', desc: 'Viser dagens forside fra Hillerød Posten.', price: 700 },
    sofa: { name: 'Sofa', desc: 'Tag en lur når som helst (+3 timer).', price: 800 },
    cat: { name: 'Kat', desc: 'Hedder Kæde-Kat. Den er ikke stjålet. Tror vi.', price: 1000 },
  };

  // Hvil, sov og gem (bruges af lejligheden)
  G.homeRest = function (sleep, nap) {
    const p = this.player; p.hp = 100;
    if (sleep) {
      this.day += this.clock > 12 ? 1 : 0; this.clock = 7.5; this.updateEnv(0);
      const coffee = (this.flags.furniture || {}).coffee;
      this.bigFlash = { text: 'GODMORGEN, LEA', col: '#ffe14d', t: 3, T: 3, sub: 'Dag ' + this.day + ' i Hillerød' + (coffee ? ' · med kaffe!' : '') };
      if (coffee) this.coffeeBoost = true;
    } else if (nap) { this.clock = (this.clock + 3) % 24; if (this.clock < 3) this.day++; this.updateEnv(0); this.bigFlash = { text: 'ZZZ...', col: '#9fd0ff', t: 2, T: 2, sub: 'En lur på sofaen' }; }
    this.save();
  };
  // Kaffe: første combo efter morgenkaffen tæller dobbelt
  const baseBank = G.bankCombo;
  G.bankCombo = function () {
    if (this.coffeeBoost && this.combo && this.combo.total >= 30) { this.combo.total *= 2; this.coffeeBoost = false; this.fx.push({ type: 'pow', x: this.player.x, y: this.player.y - 1, t: 1, text: 'KAFFE-BONUS x2' }); }
    baseBank.call(this);
  };

  // ---------- Tegning af stuen ----------
  const W = 200, H = 110;
  function drawRoom(Gm, c) {
    const g = c.getContext('2d'), f = Gm.flags || {}, F = f.furniture || {}, R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const t = performance.now() / 1000, night = Gm.env ? Gm.env.night : 0;
    // væg og gulv
    R(0, 0, W, 78, '#d9c9a8'); for (let x = 0; x < W; x += 10) R(x, 0, 1, 78, '#cdbd9c');
    R(0, 78, W, 32, '#8a5a3a'); for (let y = 82; y < H; y += 6) R(0, y, W, 1, '#7a4a2e');
    R(0, 77, W, 2, '#5a3a22');
    // vindue
    R(6, 12, 30, 34, '#5a3a22'); R(8, 14, 26, 30, night > .5 ? '#1a2040' : '#9fd0ff');
    if (night > .5) { R(12, 18, 1, 1, '#fff'); R(26, 22, 1, 1, '#fff'); R(20, 16, 2, 2, '#ffe9a0'); } else { R(10, 34, 22, 10, '#5e8a4e'); R(24, 18, 5, 5, '#ffe14d'); }
    R(20, 14, 2, 30, '#5a3a22'); R(8, 28, 26, 2, '#5a3a22');
    // trofævæg: cykelsamlingen
    R(44, 6, 84, 34, '#4a3020'); R(45, 7, 82, 32, '#6a4a30');
    const types = Object.keys(A.BIKE_TYPES), have = f.types || {};
    types.forEach((ty, i) => {
      const x = 47 + (i % 4) * 20, y = 9 + Math.floor(i / 4) * 10;
      R(x, y, 18, 9, '#2a1a10');
      if (have[ty]) g.drawImage(A.bike(ty, ['#ff3fa0', '#2ec4b6', '#ffe14d', '#c03030'][i % 4]), x + 1, y + 1);
      else { g.fillStyle = '#8a7a6a'; g.font = '7px monospace'; g.fillText('?', x + 7, y + 7); }
    });
    // postkort på opslagstavlen
    R(134, 6, 40, 34, '#b08a5a'); R(135, 7, 38, 32, '#c8a070');
    const cards = Object.keys(f.cards || {});
    cards.slice(0, 12).forEach((id, i) => { const x = 137 + (i % 4) * 9, y = 9 + Math.floor(i / 4) * 10; R(x, y, 8, 7, '#fff'); R(x + 1, y + 1, 6, 4, ['#9fd0ff', '#5e8a4e', '#ffe14d', '#ff8a6a'][i % 4]); R(x + 3, y - 1, 2, 1, '#c03030'); });
    // avisudklip
    if ((f.news || []).length) { R(178, 8, 16, 20, '#eee'); R(180, 10, 12, 2, '#222'); for (let y = 14; y < 26; y += 2) R(180, y, 12, 1, '#999'); }
    // hylde med bedrifts-pokaler
    R(44, 44, 84, 2, '#5a3a22');
    const nAch = Object.keys(f.ach || {}).length;
    for (let i = 0; i < Math.min(nAch, 20); i++) { const x = 46 + i * 4; R(x, 40, 3, 2, '#ffe14d'); R(x + 1, 42, 1, 1, '#c8a020'); R(x, 43, 3, 1, '#c8a020'); }
    // møbler
    if (F.shelf) {
      R(140, 46, 30, 32, '#5a3a22'); R(142, 48, 26, 28, '#a8d0e0');
      const n = Math.min(21, (f.kvikkGiven || 0) + (Gm.kvikk || 0));
      let k = 0; for (let row = 0; row < 6 && k < n; row++) for (let j = 0; j <= 5 - row && k < n; j++, k++) R(144 + row * 2 + j * 4, 72 - row * 3, 3, 2, '#c0392b');
    }
    if (F.sofa) { R(60, 60, 50, 20, '#3060c0'); R(60, 56, 50, 8, '#2850a0'); R(56, 60, 6, 18, '#2850a0'); R(108, 60, 6, 18, '#2850a0'); R(62, 66, 22, 6, '#3a70d0'); R(86, 66, 22, 6, '#3a70d0'); }
    if (F.bean) { R(28, 88, 18, 12, '#e67e22'); R(30, 86, 14, 4, '#f08a32'); }
    if (F.plant) { R(40, 70, 8, 10, '#a0522d'); R(38, 60, 12, 10, '#3f8a37'); R(42, 56, 4, 6, '#5ea84e'); R(184, 68, 8, 12, '#a0522d'); R(182, 56, 12, 12, '#3f8a37'); }
    if (F.lava) { R(176, 50, 6, 2, '#333'); R(177, 40, 4, 10, '#ff3fa0'); R(178, 42 + Math.round(Math.sin(t * 1.5) * 3), 2, 2, '#ffe14d'); R(176, 50, 6, 3, '#555'); }
    if (F.record) { R(10, 66, 22, 12, '#3a2a18'); R(12, 62, 18, 4, '#222'); R(17 + Math.round(Math.cos(t * 6)), 63, 3, 2, '#c03030'); }
    if (F.coffee) { R(118, 62, 14, 16, '#5a3a22'); R(120, 50, 10, 12, '#222'); R(122, 54, 6, 6, '#555'); R(123, 58, 4, 3, '#fff'); }
    if (F.tv) { R(10, 48, 24, 16, '#111'); R(12, 50, 20, 12, Math.floor(t * 2) % 2 ? '#c8d8e8' : '#d8e8f0'); R(14, 52, 16, 2, '#c03030'); R(14, 56, 12, 1, '#555'); R(14, 58, 14, 1, '#555'); }
    if (F.cat) { const cx = 90 + Math.round(Math.sin(t * .4) * 30), cy = 92; R(cx, cy, 10, 5, '#e67e22'); R(cx + 9, cy - 3, 5, 5, '#e67e22'); R(cx + 9, cy - 4, 1, 1, '#e67e22'); R(cx + 13, cy - 4, 1, 1, '#e67e22'); R(cx + 11, cy - 1, 1, 1, '#111'); R(cx - 3, cy - 2 + Math.round(Math.sin(t * 4)), 3, 1, '#e67e22'); }
    // Lea
    const lx = 150, ly = 84; R(lx, ly, 6, 14, '#ff3fa0'); R(lx, ly - 6, 6, 6, '#f1c27d'); R(lx, ly - 7, 6, 2, '#5a2a12'); R(lx + 1, ly + 14, 2, 4, '#223'); R(lx + 3, ly + 14, 2, 4, '#223');
  }

  // ---------- Lejlighedens skærm ----------
  const U = STB.UI.prototype, baseBuild = U.build, baseToggle = U.toggle;
  U.build = function () {
    baseBuild.call(this);
    const el = this.home = document.createElement('div');
    el.id = 'home'; el.className = 'overlay hidden';
    el.innerHTML = '<div class="panel garagepanel homepanel"><h2>LEAS LEJLIGHED</h2><canvas id="homeRoom" width="200" height="110"></canvas><div id="homeBody"></div><p class="hint">Esc / B: gå ud · piletaster / D-pad: vælg · A / Enter: tryk</p></div>';
    document.body.appendChild(el);
    el.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) this.homeAct(b.dataset.act, b.dataset.k); });
  };
  U.toggle = function (which) {
    baseToggle.call(this, which); this.home.classList.toggle('hidden', this.open !== 'home');
    if (this.open !== 'home' && this.roomRaf) { cancelAnimationFrame(this.roomRaf); this.roomRaf = null; }
  };
  U.openHome = function () {
    this.toggle('home'); this.renderHome();
    const Gm = this.G, F = Gm.flags.furniture || {};
    if (F.record && Gm.audio && Gm.audio.ctx) { const a = Gm.audio, t0 = a.now(); [67, 71, 74, 79, 74, 71].forEach((n, i) => a.tone('triangle', a.midi(n), t0 + i * .18, .2, .07)); }
    if (F.cat) Gm.bubble(Gm.player.x, Gm.player.y, 'Kæde-Kat: Miav.');
    const loop = () => { if (this.open !== 'home') return; drawRoom(Gm, this.home.querySelector('#homeRoom')); this.roomRaf = requestAnimationFrame(loop); };
    loop();
    setTimeout(() => { const b = this.home.querySelector('button'); b && b.focus(); }, 0);
  };
  U.homeAct = function (act, k) {
    const Gm = this.G;
    if (act === 'out') return this.toggle(null);
    if (act === 'rest') { Gm.homeRest(false); this.toggle(null); return; }
    if (act === 'sleep') { Gm.homeRest(true); this.toggle(null); return; }
    if (act === 'nap') { Gm.homeRest(false, true); this.toggle(null); return; }
    if (act === 'buy') {
      const it = STB.FURNITURE[k], F = Gm.flags.furniture || (Gm.flags.furniture = {});
      if (!it || F[k]) return;
      if (Gm.money < it.price) { Gm.bubble(Gm.player.x, Gm.player.y, 'Det har jeg ikke råd til...'); this.flashMsg('Du mangler ' + (it.price - Gm.money) + ' kr'); return; }
      Gm.money -= it.price; F[k] = Gm.day; Gm.audio && Gm.audio.cash(); Gm.save(true);
      this.flashMsg(it.name + ' købt!');
    }
    this.renderHome();
  };
  U.flashMsg = function (t) { const m = this.home.querySelector('#homeMsg'); if (m) m.textContent = t; };
  U.renderHome = function () {
    const Gm = this.G, f = Gm.flags || {}, F = f.furniture || {}, night = Gm.env && Gm.env.night > .5;
    const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    const nTypes = Object.keys(f.types || {}).length, nCards = Object.keys(f.cards || {}).length, nAch = Object.keys(f.ach || {}).length;
    const head = (f.news || []).length ? f.news[f.news.length - 1].text : '';
    let h = `<p id="homeMsg" class="hint" style="min-height:1em"></p><div class="garagegrid"><div>`;
    h += `<h4>Hvad vil du?</h4>`;
    h += night ? `<button data-act="sleep">Sov til i morgen og gem</button>` : `<button data-act="rest">Hvil og gem (fuldt liv)</button>`;
    if (F.sofa && !night) h += `<button data-act="nap">Tag en lur på sofaen (+3 timer)</button>`;
    h += `<button data-act="out">Gå ud igen</button>`;
    h += `<h4>Trofævæggen</h4><div class="own" style="color:#e8e4dc">Cykelsamling: ${nTypes}/${Object.keys(A.BIKE_TYPES).length}<br>Postkort: ${nCards}/${STB.POSTCARDS.length}<br>Bedrifter: ${nAch}/${STB.ACHIEVEMENTS.length}<br>Kvikk Lunsj givet til Kæden: ${f.kvikkGiven || 0}<br>Cykler stjålet: ${Gm.stats.stolen || 0}${F.tv && head ? `<br><br>📺 Hillerød Posten: "${esc(head)}"` : ''}</div>`;
    h += `</div><div><h4>Indret lejligheden (${STB.fmtKr(Gm.money)})</h4>`;
    h += Object.entries(STB.FURNITURE).map(([k, it]) => F[k] ? `<div class="own">✔ ${it.name}: ${it.desc}</div>` : `<button data-act="buy" data-k="${k}">${it.name} (${it.price} kr): ${it.desc}</button>`).join('');
    h += '</div></div>';
    this.home.querySelector('#homeBody').innerHTML = h;
  };

  // ---------- Gamepad og piletaster i menuerne (garage og lejlighed) ----------
  let prevPad = {};
  function navMenus(ui) {
    if (!ui || !['home', 'garage', 'ending', 'credits'].includes(ui.open)) { prevPad = {}; return; }
    const root = ui.open === 'home' ? ui.home : ui.open === 'garage' ? ui.garage : document.getElementById(ui.open); if (!root) return;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let p = null; for (const q of pads) if (q && q.connected) { p = q; break; }
    if (!p) return;
    const b = i => !!(p.buttons[i] && p.buttons[i].pressed), ay = p.axes[1] || 0;
    const s = { up: b(12) || ay < -.6, down: b(13) || ay > .6, a: b(0), back: b(1) || b(9) };
    const pr = k => s[k] && !prevPad[k]; prevPad = s;
    const btns = [...root.querySelectorAll('button')].filter(x => x.offsetParent);
    if (!btns.length) return;
    let i = btns.indexOf(document.activeElement);
    if (pr('down')) { i = (i + 1) % btns.length; btns[i].focus(); btns[i].scrollIntoView({ block: 'nearest' }); }
    if (pr('up')) { i = i <= 0 ? btns.length - 1 : i - 1; btns[i].focus(); btns[i].scrollIntoView({ block: 'nearest' }); }
    if (pr('a')) { if (i < 0) btns[0].focus(); else { const act = btns[i].dataset.act, k = btns[i].dataset.k, ix = btns[i].dataset.i; btns[i].click(); setTimeout(() => { const nb = [...root.querySelectorAll('button')].find(x => x.dataset.act === act && x.dataset.k === k && x.dataset.i === ix) || root.querySelector('button'); nb && nb.focus(); }, 0); } }
    if (pr('back')) { if (ui.open === 'ending' || ui.open === 'credits') { const b0 = root.querySelector('button'); b0 && b0.click(); } else ui.toggle(null); }
  }
  addEventListener('keydown', e => {
    const ui = window.game && window.game.ui; if (!ui || !['home', 'garage'].includes(ui.open)) return;
    const root = ui.open === 'home' ? ui.home : ui.garage, btns = [...root.querySelectorAll('button')].filter(x => x.offsetParent);
    if (!btns.length || !['ArrowDown', 'ArrowUp'].includes(e.code)) return;
    e.preventDefault(); let i = btns.indexOf(document.activeElement);
    i = e.code === 'ArrowDown' ? (i + 1) % btns.length : (i <= 0 ? btns.length - 1 : i - 1);
    btns[i].focus(); btns[i].scrollIntoView({ block: 'nearest' });
  });
  const baseFrame = G.frame;
  G.frame = function (t) { navMenus(this.ui); return baseFrame.call(this, t); };
  // garagen: fokuser første knap ved åbning
  const baseOpenG = U.openGarage;
  U.openGarage = function () { baseOpenG.call(this); setTimeout(() => { const b = this.garage.querySelector('button'); b && b.focus(); }, 0); };
})();
