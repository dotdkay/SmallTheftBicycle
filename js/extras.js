'use strict';
// Pølsevogne: køb en rød pølse og få liv tilbage.
(function () {
  const A = STB.Art;
  // Pølsevognen ovenfra: vogn med parasol i Dannebrogs farver
  const cart = (() => {
    const c = A.mk(22, 22), g = c.getContext('2d');
    A.R(g, 3, 6, 16, 10, '#111'); A.R(g, 4, 7, 14, 8, '#e8e4dc'); A.R(g, 4, 13, 14, 2, '#c0392b');
    A.R(g, 2, 15, 3, 3, '#222'); A.R(g, 17, 15, 3, 3, '#222');
    A.pc(g, 11, 9, 8, '#111'); A.pc(g, 11, 9, 7, '#c8102e');
    A.R(g, 4, 8, 15, 2, '#ffffff'); A.R(g, 9, 2, 2, 15, '#ffffff');
    A.R(g, 10, 8, 2, 2, '#ddd');
    return c;
  })();
  const LINES = ['Én rød med det hele!', 'Ristet eller rå?', 'Og en cocio til?', 'Pølser er grøntsager.', 'Ristede løg? Selvfølgelig.'];
  const SPOTS = {
    hillerod: [[55.9272, 12.3098], [55.9297, 12.3003], [55.9338, 12.3040], [55.9372, 12.3500]],
    allerod: [[55.8714, 12.3560], [55.8728, 12.3600]],
  };
  const G = STB.Game.prototype;
  G.hotdogStands = function () {
    const w = this.world;
    if (w.hotdogs) return w.hotdogs;
    w.hotdogs = (SPOTS[this.worldName] || []).map(([la, lo]) => {
      const [x, y] = w.ll(la, lo), n = w.nearestNode(w.pedGraph, x, y, 80);
      let sx = n ? n.x : x, sy = n ? n.y : y;
      if (n && n.adj.length) { const m = w.pedGraph.nodes[n.adj[0].n], L = Math.hypot(m.x - n.x, m.y - n.y) || 1, e = n.adj[0]; const off = e.r.st.car ? e.r.w / 2 + e.r.st.side * .5 : 1.5; sx += -(m.y - n.y) / L * off; sy += (m.x - n.x) / L * off; }
      const [fx, fy] = w.freeSpot(sx, sy, 1);
      return { x: fx, y: fy };
    });
    return w.hotdogs;
  };
  G.updateHotdogs = function () {
    const p = this.player, inp = this.input.state;
    for (const s of this.hotdogStands()) {
      if (STB.dist(p.x, p.y, s.x, s.y) > 3 || p.mode !== 'foot') continue;
      this.prompt = p.hp >= 100 ? 'Pølsevognen: Kom igen, når du er sulten' : 'E: Køb en rød pølse med det hele (25 kr, +40 liv)';
      if (inp.interactP && p.hp < 100) {
        if (this.money < 25) { this.bubble(s.x, s.y, 'Ingen penge, ingen pølse!'); continue; }
        this.money -= 25; p.hp = Math.min(100, p.hp + 40);
        this.bubble(s.x, s.y, STB.pick(LINES)); this.fx.push({ type: 'pow', x: p.x, y: p.y, t: .7, text: '+40 LIV' }); this.audio && this.audio.pickup();
      }
    }
  };
  G.drawHotdogs = function (r) { for (const s of this.hotdogStands()) r.sprite(cart, s.x, s.y, 0); };
  const baseExtra = G.extraMarkers;
  G.extraMarkers = function () { return baseExtra.call(this).concat(this.hotdogStands().map(s => ({ x: s.x, y: s.y, col: '#e8e4dc' }))); };
})();
