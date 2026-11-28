'use strict';
// Kæden i egen person (i kolonihavehuset i Allerød), replikker i rækkefølge, missionsting på kortet og rulletekst.
(function () {
  const A = STB.Art;
  STB.LINES.guard = ['Stop! Det er privat område!', 'Hvem stjæler CHOKOLADE?!', 'Ring til politiet, Bent!', 'Ikke de gode kasser!'];
  STB.LINES.kaeden = ['Lea! Min yndlingstyv.', 'Har du noget Kvikk Lunsj til mig?', 'Kæden siger hop, og du hopper. Godt.', 'Allerød er stille i aften. For stille.', 'Husk: fire fingre, ingen spor.'];
  // Kæden: sort hættetrøje, sølvhår og en guldkæde
  const LOOK = { shirt: '#141418', hair: '#cfd2d8', skin: '#e8b48a' };
  const frames = [0, 1, 2, 3].map(f => {
    const c = A.person({ ...LOOK, frame: f }), g = c.getContext('2d');
    g.fillStyle = '#f2c94c'; g.fillRect(7, 4, 1, 4); g.fillRect(8, 5, 1, 1); g.fillRect(8, 6, 1, 1);
    return c;
  });
  const G = STB.Game.prototype;

  G.kaedenPos = function () {
    if (this.worldName !== 'allerod' || !this.flags.allerod || !this.places.hideout) return null;
    if (this.mission && ['k3', 'k4', 'k5'].includes(this.mission.def.id)) return null; // Kæden er kidnappet
    const h = this.places.hideout;
    return { x: h.x + 2.2, y: h.y - 1.2 };
  };
  G.updateKaeden = function (dt) {
    const k = this.kaedenPos(); if (!k) return;
    const p = this.player, d = STB.dist(p.x, p.y, k.x, k.y);
    this.kaedenAng = Math.atan2(p.y - k.y, p.x - k.x);
    this.kaedenAnim = (this.kaedenAnim || 0) + dt * (this.kaedenQueue && this.kaedenQueue.length ? 4 : 0);
    // replikker i kø
    if (this.kaedenQueue && this.kaedenQueue.length) {
      this.kaedenT = (this.kaedenT || 0) - dt;
      if (this.kaedenT <= 0) { this.bubbles.push({ x: k.x, y: k.y, text: this.kaedenQueue.shift(), t: 2.6, follow: null }); this.kaedenT = 2.7; }
    } else if (d < 9 && !this.kaedenGreeted) {
      this.kaedenGreeted = true; this.kaedenSay([STB.pick(STB.LINES.kaeden)]);
    }
    if (d > 20) this.kaedenGreeted = false;
  };
  G.kaedenSay = function (lines) { this.kaedenQueue = (this.kaedenQueue || []).concat(lines); this.kaedenT = 0; };
  G.drawKaeden = function (r) {
    const k = this.kaedenPos(); if (!k) return;
    r.sprite(frames[Math.floor(this.kaedenAnim || 0) % 4], k.x, k.y, this.kaedenAng || 0);
  };
  // Ting der hører til missioner: Kvikk Lunsj til jagten og kasser til kuppet
  G.drawMissionStuff = function (r) {
    const g = r.lctx, t = this.time;
    for (const s of this.missionPickups || []) {
      const [sx, sy] = r.P(s.x, s.y), bob = Math.round(Math.sin(t * 4) * 2);
      g.fillStyle = '#000'; g.fillRect(Math.round(sx) - 5, Math.round(sy) - 3 + bob, 11, 7);
      g.fillStyle = '#c0392b'; g.fillRect(Math.round(sx) - 4, Math.round(sy) - 2 + bob, 9, 5);
      g.fillStyle = '#ffe14d'; g.fillRect(Math.round(sx) - 2, Math.round(sy) - 1 + bob, 5, 2);
    }
    for (const b of this.missionBoxes || []) {
      const [sx, sy] = r.P(b.x, b.y), x = Math.round(sx), y = Math.round(sy);
      g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x - 3, y - 2, 9, 8);
      g.fillStyle = '#7a5530'; g.fillRect(x - 4, y - 4, 9, 8); g.fillStyle = '#a8784a'; g.fillRect(x - 3, y - 3, 7, 6);
      g.fillStyle = '#c0392b'; g.fillRect(x - 3, y - 1, 7, 2);
      if (Math.floor(t * 3) % 2) { g.fillStyle = '#fff'; g.fillRect(x + 4, y - 5, 1, 1); }
    }
    this.drawKaeden(r);
  };
  // ekstra prikker på minikortet
  G.extraMarkers = function () {
    const out = [];
    for (const s of this.missionPickups || []) out.push({ x: s.x, y: s.y, col: '#ff8a6a' });
    for (const b of this.missionBoxes || []) out.push({ x: b.x, y: b.y, col: '#c08040' });
    const k = this.kaedenPos(); if (k) out.push({ x: k.x, y: k.y, col: '#c070ff' });
    return out;
  };
  // Rulletekst efter finalen
  G.showCredits = function () {
    let el = document.getElementById('credits');
    if (!el) {
      el = document.createElement('div'); el.id = 'credits'; el.className = 'overlay';
      el.innerHTML = `<div class="panel creditspanel"><h1>THE BIG <span>KVIKK LUNSJ</span> HEIST</h1>
        <p class="tag">KLARET</p>
        <div class="roll">
          <p>Lea stjal 400 kasser Kvikk Lunsj i Allerød,<br>og Kæden har aldrig været mere stolt.</p>
          <p><b>Lea</b> – cykeltyv, legende</p>
          <p><b>Kæden</b> – hjernen, hæleren, chokoladeelskeren</p>
          <p><b>Hillerød og Allerød</b> – © OpenStreetMap contributors</p>
          <p>Lavet med HTML5, JavaScript og alt for mange cykler.</p>
          <p class="small">Byen er din. Kæden betaler stadig for hver Kvikk Lunsj, du finder.</p>
        </div>
        <div class="buttons"><button id="btnCredits">Fortsæt i fri leg</button></div></div>`;
      document.body.appendChild(el);
      el.querySelector('#btnCredits').onclick = () => { el.classList.add('hidden'); this.ui && (this.ui.open = null); };
    }
    el.classList.remove('hidden');
    if (this.ui) this.ui.open = 'credits';
    this.flags.heistDone = true;
  };
})();
