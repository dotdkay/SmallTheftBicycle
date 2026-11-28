'use strict';
// Indstillinger (O eller via pause-menuen) og konsol (tasten ½ / § / ` til venstre for 1).
STB.SETTINGS_KEY = 'small-theft-bicycle-settings';
STB.settings = Object.assign({ fps: false, tempo: 1, zoom: 'normal', footCtrl: 'verden', bikeCtrl: 'klassisk', quality: 'høj', music: .5, sfx: .8, god: false },
  (() => { try { return JSON.parse(localStorage.getItem(STB.SETTINGS_KEY)) || {}; } catch (e) { return {}; } })());
// v2: fast zoom er ny standard (auto-zoom gjorde folk søsyge)
if (!STB.settings.v2) { if (STB.settings.zoom === 'auto') STB.settings.zoom = 'normal'; STB.settings.v2 = true; }
STB.saveSettings = () => { try { localStorage.setItem(STB.SETTINGS_KEY, JSON.stringify(STB.settings)); } catch (e) { } };

STB.UI = class {
  constructor(G) {
    this.G = G; this.open = null;
    this.build();
    addEventListener('keydown', e => {
      const typing = document.activeElement && document.activeElement.id === 'conIn';
      if (['Backquote', 'IntlBackslash', 'Backslash'].includes(e.code) || e.key === '½' || e.key === '§') { e.preventDefault(); this.toggle('console'); return; }
      if (typing) { if (e.key === 'Enter') { this.run(e.target.value); e.target.value = ''; } if (e.key === 'Escape') this.toggle(null); e.stopPropagation(); return; }
      if (e.code === 'KeyO' && G.state !== 'menu') { e.preventDefault(); this.toggle('settings'); }
      else if (e.code === 'Escape' && this.open) { e.preventDefault(); e.stopImmediatePropagation(); this.toggle(null); }
    }, true);
  }
  toggle(which) {
    this.open = this.open === which ? null : which;
    this.panel.classList.toggle('hidden', this.open !== 'settings');
    this.con.classList.toggle('hidden', this.open !== 'console');
    if (this.open === 'console') setTimeout(() => this.input.focus(), 0);
    if (this.open === 'settings') this.refresh();
    this.G.input.keys.clear();
  }
  build() {
    const s = STB.settings;
    const p = this.panel = document.createElement('div');
    p.id = 'settings'; p.className = 'overlay hidden';
    p.innerHTML = `<div class="panel settings"><h2>INDSTILLINGER</h2>
      <label class="row"><span>Vis FPS og tegnetid</span><input type="checkbox" id="setFps"></label>
      <label class="row"><span>Tempo <b id="tempoV"></b></span><input type="range" id="setTempo" min="0.75" max="2" step="0.05"></label>
      <label class="row"><span>Zoom</span><select id="setZoom"><option value="auto">Auto (zoomer ud ved fart)</option><option value="tæt">Tæt</option><option value="normal">Normal</option><option value="langt">Langt ude</option></select></label>
      <label class="row"><span>Gå-styring</span><select id="setFoot"><option value="verden">Verdenshjørner (W = op ad skærmen)</option><option value="figur">Følg figuren (W = frem, A/D drejer)</option></select></label>
      <label class="row"><span>Cykelstyring</span><select id="setBike"><option value="klassisk">Klassisk (A/D drejer cyklen)</option><option value="retning">Retning (cyklen kører den vej du trykker, Shift bremser)</option></select></label>
      <label class="row"><span>Grafik</span><select id="setQ"><option value="høj">Høj</option><option value="lav">Lav (hurtigere)</option></select></label>
      <label class="row"><span>Musik</span><input type="range" id="setMusic" min="0" max="1" step="0.05"></label>
      <label class="row"><span>Lydeffekter</span><input type="range" id="setSfx" min="0" max="1" step="0.05"></label>
      <p class="hint">O: luk · ½ (tasten til venstre for 1): konsol</p>
      <div class="buttons"><button id="setClose">Luk</button></div></div>`;
    document.body.appendChild(p);
    const c = this.con = document.createElement('div');
    c.id = 'console'; c.className = 'hidden';
    c.innerHTML = `<div id="conLog"></div><input id="conIn" autocomplete="off" spellcheck="false" placeholder="Skriv en kommando, fx: hjælp">`;
    document.body.appendChild(c);
    this.input = c.querySelector('#conIn'); this.log = c.querySelector('#conLog');
    const $ = id => p.querySelector('#' + id);
    $('setFps').onchange = e => { s.fps = e.target.checked; STB.saveSettings(); };
    $('setTempo').oninput = e => { s.tempo = +e.target.value; $('tempoV').textContent = s.tempo.toFixed(2) + 'x'; STB.saveSettings(); };
    $('setZoom').onchange = e => { s.zoom = e.target.value; STB.saveSettings(); };
    $('setQ').onchange = e => { s.quality = e.target.value; STB.saveSettings(); };
    $('setBike').onchange = e => { s.bikeCtrl = e.target.value; STB.saveSettings(); };
    $('setFoot').onchange = e => { s.footCtrl = e.target.value; STB.saveSettings(); };
    $('setMusic').oninput = e => { s.music = +e.target.value; STB.saveSettings(); };
    $('setSfx').oninput = e => { s.sfx = +e.target.value; STB.saveSettings(); };
    $('setClose').onclick = () => this.toggle(null);
    this.print('Konsol. Skriv "hjælp" for kommandoer.');
  }
  refresh() {
    const s = STB.settings, $ = id => this.panel.querySelector('#' + id);
    $('setFps').checked = s.fps; $('setTempo').value = s.tempo; $('tempoV').textContent = s.tempo.toFixed(2) + 'x';
    $('setZoom').value = s.zoom; $('setBike').value = s.bikeCtrl || 'klassisk'; $('setFoot').value = s.footCtrl || 'verden'; $('setQ').value = s.quality; $('setMusic').value = s.music; $('setSfx').value = s.sfx;
  }
  print(t) { const d = document.createElement('div'); d.textContent = t; this.log.appendChild(d); this.log.scrollTop = 1e9; }
  run(line) {
    const G = this.G, s = STB.settings, [cmd, ...a] = line.trim().split(/\s+/), n = +a[0];
    this.print('> ' + line);
    const need = () => { if (!G.player) { this.print('Start et spil først.'); return false; } return true; };
    const cmds = {
      hjælp: () => this.print('fps · tempo 1.5 · zoom auto|tæt|normal|langt · grafik lav|høj · penge 5000 · klok 22 · regn · sol · efterlyst 3 · fri · våben · cykel racer|el|bmx|cargo|city|police · sted station|slot|arkaden|home|fence|smed|shady · tog · mission 0-5 · gåstyring verden|figur · cykelstyring klassisk|retning · gem · gud · liv'),
      fps: () => { s.fps = !s.fps; this.print('FPS ' + (s.fps ? 'til' : 'fra')); },
      tempo: () => { if (n > 0) s.tempo = STB.clamp(n, .5, 3); this.print('Tempo ' + s.tempo); },
      zoom: () => { if (['auto', 'tæt', 'normal', 'langt'].includes(a[0])) s.zoom = a[0]; this.print('Zoom ' + s.zoom); },
      grafik: () => { if (['lav', 'høj'].includes(a[0])) s.quality = a[0]; this.print('Grafik ' + s.quality); },
      penge: () => need() && (G.money = n || 5000, this.print('Penge: ' + G.money)),
      klok: () => need() && (G.clock = ((n || 0) % 24 + 24) % 24, this.print('Klokken er ' + G.clock)),
      regn: () => need() && (G.rainTarget = 1, G.rainLevel = 1, G.weatherTimer = 3, this.print('Regn')),
      sol: () => need() && (G.rainTarget = 0, G.rainLevel = 0, G.weatherTimer = 8, this.print('Tørvejr')),
      efterlyst: () => need() && (G.addWanted(n || 1, true), this.print('Efterlyst: ' + G.wanted)),
      fri: () => need() && (G.wanted = 0, G.heat = 0, this.print('Ingen efterlysning')),
      våben: () => need() && (['pump', 'bat', 'cutter', 'pistol', 'smg', 'molotov'].forEach(w => G.weapons.includes(w) || G.weapons.push(w)), G.ammo = { pistol: 99, smg: 300, molotov: 9 }, this.print('Alle våben')),
      cykel: () => need() && (G.giveBike(STB.Art.BIKE_TYPES[a[0]] ? a[0] : 'racer'), this.print('Cykel: ' + (a[0] || 'racer'))),
      sted: () => { if (!need()) return; const pl = G.places[a[0]]; if (!pl) return this.print('Steder: ' + Object.keys(G.places).join(', ')); G.spawnPlayer(pl.x, pl.y); this.print('Teleporteret til ' + a[0]); },
      tog: () => need() && (G.money += 24, G.takeTrain(), this.print('Tog!')),
      mission: () => need() && (G.mission = null, G.missionIdx = STB.clamp(n | 0, 0, STB.MISSIONS.length - 1), G.queueMission(1), this.print('Mission ' + G.missionIdx)),
      gem: () => need() && this.print(G.save() ? 'Gemt' : 'Kan ikke gemme nu'),
      gåstyring: () => { if (['verden', 'figur'].includes(a[0])) s.footCtrl = a[0]; this.print('Gå-styring: ' + s.footCtrl); },
      cykelstyring: () => { if (['klassisk', 'retning'].includes(a[0])) s.bikeCtrl = a[0]; this.print('Cykelstyring: ' + s.bikeCtrl); },
      gud: () => { s.god = !s.god; this.print('Udødelig ' + (s.god ? 'til' : 'fra')); },
      liv: () => need() && (G.player.hp = 100, this.print('Fuldt liv')),
    };
    cmds.help = cmds.hjælp; cmds.speed = cmds.tempo; cmds.money = cmds.penge; cmds.time = cmds.klok;
    const f = cmds[(cmd || '').toLowerCase()];
    if (f) f(); else if (cmd) this.print('Ukendt kommando. Skriv "hjælp".');
    STB.saveSettings();
  }
};

// ---------- Telefonen: beskeder og journal ----------
(function () {
  const U = STB.UI.prototype, baseBuild = U.build, baseToggle = U.toggle;
  U.build = function () {
    baseBuild.call(this);
    const ph = this.phone = document.createElement('div');
    ph.id = 'phone'; ph.className = 'overlay hidden';
    ph.innerHTML = `<div class="phonebody"><div class="speaker"></div>
      <div class="screen"><div class="tabs"><button data-tab="sms">Beskeder</button><button data-tab="journal">Journal</button></div><div class="content" id="phoneContent"></div></div>
      <p class="hint">T: læg telefonen · ← → / Q: skift fane</p></div>`;
    document.body.appendChild(ph);
    this.tab = 'sms';
    ph.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { this.tab = b.dataset.tab; this.renderPhone(); });
    addEventListener('keydown', e => {
      if (document.activeElement && document.activeElement.id === 'conIn') return;
      if (e.code === 'KeyT' && this.G.player && this.G.state !== 'menu') { e.preventDefault(); this.toggle('phone'); }
      else if (this.open === 'phone' && ['ArrowLeft', 'ArrowRight', 'KeyQ', 'KeyA', 'KeyD'].includes(e.code)) { e.preventDefault(); this.switchTab(); }
    });
  };
  U.toggle = function (which) {
    baseToggle.call(this, which);
    this.phone.classList.toggle('hidden', this.open !== 'phone');
    if (this.open === 'phone') { this.G.unread = 0; this.renderPhone(); }
  };
  U.switchTab = function () { this.tab = this.tab === 'sms' ? 'journal' : 'sms'; this.renderPhone(); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tid = m => m ? `Dag ${m.day} · ${String(Math.floor(m.clock)).padStart(2, '0')}:${String(Math.floor(m.clock % 1 * 60)).padStart(2, '0')}` : '';
  U.renderPhone = function () {
    const G = this.G, c = this.phone.querySelector('#phoneContent');
    this.phone.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === this.tab));
    if (this.tab === 'sms') {
      const log = (G.smsLog || []).slice().reverse();
      c.innerHTML = log.length ? log.map(m => `<div class="msg"><div class="from">${esc(m.from)} <span>${tid(m)}</span></div><div>${esc(m.text)}</div></div>`).join('') : '<p class="empty">Ingen beskeder endnu.</p>';
    } else {
      const m = G.mission, done = STB.MISSIONS.slice(0, G.missionIdx), s = G.stats || {};
      const kvTotal = 12 + 6, kvFound = Object.keys(G.flags || {}).filter(k => k.startsWith('kv') && k !== 'kvikkGiven').length;
      c.innerHTML = `
        <h4>Nu</h4>${m ? `<div class="msg"><div class="from">${esc(m.def.title)}</div><div>${esc(m.objective || '')}</div></div>` : '<p class="empty">Ingen aktiv mission. Vent på en sms fra Kæden.</p>'}
        ${G.side ? `<h4>Sidejob</h4><div class="msg"><div class="from">${esc(G.side.def.name)}</div><div>${esc(G.side.objective || '')}</div></div>` : ''}
        <h4>Klaret (${done.length}/${STB.MISSIONS.length})</h4>${done.length ? '<ul>' + done.map(d => `<li>✔ ${esc(d.title)}</li>`).join('') + '</ul>' : '<p class="empty">Ingen endnu.</p>'}
        <h4>Sidejob</h4><ul>
          ${(STB.SIDEJOBS || []).map(d => `<li>• ${esc(d.name)}: ${esc(d.desc)}</li>`).join('')}
          <li>Find dem ved stationen (blå), Cykelkælderen (grøn) og ${G.worldName === 'allerod' ? 'Lillerød Kirke' : 'parken Posen'} (orange).</li>
          <li>Klaret: ${s.sideJobs || 0}</li>
        </ul>
        <h4>Statistik</h4><ul>
          <li>Penge: ${STB.fmtKr(G.money || 0)}</li>
          <li>Cykler stjålet: ${s.stolen || 0}</li>
          <li>Cykler solgt: ${s.sold || 0}</li>
          <li>Kvikk Lunsj fundet: ${kvFound} / ${kvTotal} (givet til Kæden: ${(G.flags && G.flags.kvikkGiven) || 0})</li>
          <li>Dag ${G.day || 1} i Hillerød</li>
        </ul>`;
    }
    c.scrollTop = 0;
  };
})();
