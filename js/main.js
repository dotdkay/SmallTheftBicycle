'use strict';
// Start: bygger verden bag en indlæsningsskærm og kobler menuerne på.
(function () {
  const $ = id => document.getElementById(id);
  setTimeout(() => {
    const t0 = performance.now();
    const G = window.game = new STB.Game();
    G.worlds.hillerod = new STB.World('hillerod');
    console.log('Hillerød bygget på', Math.round(performance.now() - t0), 'ms');
    G.ui = new STB.UI(G);
    $('loading').classList.add('hidden');
    if (G.hasSave()) $('btnContinue').classList.remove('hidden');
    $('btnContinue').onclick = () => G.loadGame();
    $('btnNew').onclick = () => { if (!G.hasSave() || confirm('Starte forfra? Det gemte spil bliver overskrevet.')) G.newGame(); };
    $('btnHelp').onclick = () => $('help').classList.toggle('hidden');
    $('btnResume').onclick = () => G.resume();
    $('btnSettings').onclick = () => G.ui.toggle('settings');
    $('btnSettings2').onclick = () => G.ui.toggle('settings');
    $('btnSave').onclick = () => { if (!G.save()) alert('Du kan ikke gemme, mens politiet er efter dig.'); G.resume(); };
    $('btnQuit').onclick = () => { G.save(true); location.reload(); };
    // Testparametre: ?start&klok=22&regn&sted=slot&cykel
    const q = new URLSearchParams(location.search);
    if (q.has('start')) {
      G.newGame();
      if (q.get('klok')) G.clock = +q.get('klok');
      if (q.has('regn')) { G.rainTarget = 1; G.rainLevel = 1; G.weatherTimer = 99; }
      else { G.rainTarget = 0; G.rainLevel = 0; G.weatherTimer = 99; }
      const sted = q.get('sted'); if (sted && G.places[sted]) G.spawnPlayer(G.places[sted].x, G.places[sted].y);
      if (q.has('cykel')) { const b = new STB.Bike(G.player.x, G.player.y, 0, q.get('cykel') || 'racer', '#f5d90a', false); b.world = G.worldName; G.bikes.push(b); G.mount(b); }
      if (q.get('fart')) { const p = G.player; p.vx = +q.get('fart'); }
      if (q.get('efterlyst')) G.addWanted(+q.get('efterlyst'), true);
      if (q.has('vaaben')) { G.weapons.push('pistol', 'smg', 'molotov', 'bat', 'cutter'); G.ammo = { pistol: 50, smg: 200, molotov: 5 }; }
      if (q.get('mission')) G.missionIdx = +q.get('mission');
      if (q.has('tog')) { G.money += 24; G.takeTrain(); }
      if (q.has('indst')) G.ui.toggle('settings');
      if (q.has('pause')) G.pause();
      if (q.has('cyklist')) { for (let i = 0; i < 90; i++) G.update(1 / 30, { mx: 0, my: 0, steer: 0, throttle: 0, brake: 0 }); const c = G.cyclists[0]; if (c) { G.player.x = c.x + 1; G.player.y = c.y; G.cyclistInteract({ interactP: true }); console.log('CYKLIST hevet af:', G.player.mode, 'wanted', G.wanted, 'cyklister', G.cyclists.length); } }
      if (q.has('telefon')) { for (let i = 0; i < 150; i++) G.update(1 / 30, { mx: 0, my: 0, steer: 0, throttle: 0, brake: 0 }); G.ui.toggle('phone'); if (q.get('telefon') === 'journal') G.ui.switchTab(); }
      if (q.has('slag')) { const p = G.player, pd = G.peds[0]; pd.state = 'walk'; pd.x = p.x + 1; pd.y = p.y; p.ang = 0; G.attack(); for (let i = 0; i < 4; i++) G.update(1 / 30, { mx: 0, my: 0, steer: 0, throttle: 0, brake: 0 }); }
      // ?fpstest: Lea kører selv rundt i 8 sek. i realtid, og billedraten logges
      if (q.has('fpstest')) {
        G.autoDrive = true; const frames = []; let last = performance.now();
        const tick = () => { const n = performance.now(); frames.push(n - last); last = n; if (frames.length < 2000) requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
        setTimeout(() => {
          const f = frames.slice(30).sort((a, b) => a - b), avg = f.reduce((a, b) => a + b, 0) / f.length;
          console.log('FPSTEST gns', (1000 / avg).toFixed(1), 'fps · median', (1000 / f[f.length >> 1]).toFixed(1), '· værste 5%', (1000 / f[Math.floor(f.length * .95)]).toFixed(1), 'fps · tegnetid', G.renderMs.toFixed(1), 'ms · billeder', f.length, '· zoom', G.zoom.toFixed(2));
        }, 8000);
      }
      if (q.get('kon')) { G.ui.toggle('console'); q.get('kon').split(';').forEach(c => G.ui.run(c)); }
      G.updateEnv(0);
      // ?sim=10&hold=throttle,steer  kører spillet frem N sekunder (til test)
      if (q.get('sim')) {
        const hold = (q.get('hold') || '').split(',');
        const fake = { mx: 0, my: 0, steer: hold.includes('steer') ? .4 : 0, throttle: hold.includes('throttle') ? 1 : 0, brake: 0 };
        if (hold.includes('walk')) fake.mx = 1;
        let overlaps = 0, checks = 0;
        for (let i = 0; i < +q.get('sim') * 30; i++) {
          G.time += 1 / 30; G.update(1 / 30, fake);
          if (i % 10 === 0) for (let a = 0; a < G.cars.length; a++) for (let b = a + 1; b < G.cars.length; b++) { checks++; const A = G.cars[a], B = G.cars[b]; if (STB.dist(A.x, A.y, B.x, B.y) < 2.2) { const d = Math.abs(STB.angNorm(A.ang - B.ang)); overlaps++; G._ov = G._ov || { samme: 0, mod: 0, kryds: 0 }; G._ov[d < .6 ? 'samme' : d > 2.5 ? 'mod' : 'kryds']++; } }
        }
        console.log('TRAFIK biler oven i hinanden:', overlaps, 'af', checks, 'tjek', JSON.stringify(G._ov || {}));
        if (G.sms) console.log('SMS:', G.sms.text);
        console.log('Klokken', G.clock.toFixed(2), 'mission', G.mission && G.mission.def.id, 'mål:', G.objective, 'peds', G.peds.length, 'biler', G.cars.length, 'cykler', G.bikes.length, 'cyklister', (G.cyclists || []).length);
      }
    }
    if (q.has('bench') && G.player) {
      const t0 = performance.now(), n = 40;
      for (let i = 0; i < n; i++) { G.update(1 / 30, { mx: 0, my: 0, steer: .3, throttle: 1, brake: 0 }); G.renderer.draw(G); }
      console.log('BENCH ms/frame', ((performance.now() - t0) / n).toFixed(1), 'chunks', G.renderer.chunks.size);
      const t1 = performance.now(); for (let i = 0; i < n; i++) G.renderer.draw(G);
      console.log('BENCH kun tegning ms/frame', ((performance.now() - t1) / n).toFixed(1));
      const t2 = performance.now(); for (let i = 0; i < 8; i++) G.renderer.genChunk(5 + i, 6);
      console.log('BENCH chunk ms', ((performance.now() - t2) / 8).toFixed(1));
    }
    // Klik på lærredet giver fokus (og starter lyd)
    $('game').addEventListener('pointerdown', () => G.audio && G.audio.start());
  }, 30);
})();
