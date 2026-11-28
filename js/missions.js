'use strict';
// Missioner. Hver mission: start(G,m), update(G,m,dt) -> 'done' | {fail:'...'} | undefined
(function () {
  const near = (G, o, r) => STB.dist(G.player.x, G.player.y, o.x, o.y) < r;
  const onBike = (G, b) => G.player.mode === 'bike' && (!b || G.player.bike === b);
  const placeBike = (G, at, type, col, locked) => {
    const n = G.world.nearestNode(G.world.pedGraph, at.x, at.y, 80);
    const [x, y] = G.world.freeSpot(n ? n.x + 2 : at.x, n ? n.y + 2 : at.y, .5);
    const b = new STB.Bike(x, y, Math.random() * 6, type, col, locked);
    b.world = G.worldName; b.persistent = true; b.mission = true; G.bikes.push(b);
    return b;
  };
  const timeLeft = (m, limit) => Math.max(0, limit - m.t);
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  STB.MISSIONS = [
    {
      id: 'm1', title: 'Velkommen til Hillerød', world: 'hillerod', reward: 300,
      sms: 'Hej Lea. Det er Kæden. Jeg hører, du er god til cykler. Hent en cykel, hvilken som helst, og kør den til Cykelkælderen ved Hillerød Station. Så snakker vi penge. /K',
      done: 'Fint arbejde. Cykelkælderen køber altid. Jeg vender tilbage. /K',
      start(G, m) { m.objective = 'Stjæl en cykel (gå hen til en og tryk E)'; },
      update(G, m) {
        if (!onBike(G) || !G.player.bike.stolen) { m.target = null; m.objective = 'Stjæl en cykel (gå hen til en og tryk E)'; return; }
        m.target = G.places.fence; m.objective = 'Kør cyklen til Cykelkælderen ved stationen (grøn/gul markering)';
        if (near(G, G.places.fence, 5)) { G.sellBike(); return 'done'; }
      },
    },
    {
      id: 'm2', title: 'Den gule racer', world: 'hillerod', reward: 600,
      sms: 'En turist har stillet en gul racercykel ved Frederiksborg Slot. Den skal hjem til dig i Kongens Vænge inden 5 minutter. Du får min gamle boltsaks for ulejligheden. /K',
      done: 'Boltsaksen er din. Den klipper låse på et øjeblik, og den gør også ondt. /K',
      start(G, m) { m.bike = placeBike(G, G.places.slot, 'racer', '#f5d90a', true); m.objective = 'Find den gule racer ved Frederiksborg Slot'; },
      update(G, m) {
        const left = timeLeft(m, 300);
        if (left <= 0) return { fail: 'For sent! Turisten er kommet tilbage.' };
        if (!G.bikes.includes(m.bike)) return { fail: 'Den gule racer er væk.' };
        if (!onBike(G, m.bike)) { m.target = m.bike; m.objective = `Find den gule racer ved Slottet  ${mmss(left)}`; return; }
        m.target = G.places.home; m.objective = `Kør racercyklen hjem til Kongens Vænge  ${mmss(left)}`;
        if (near(G, G.places.home, 6)) { G.player.bike.mine = true; return 'done'; }
      },
      finish(G) { if (!G.weapons.includes('cutter')) G.weapons.push('cutter'); },
      cleanup(G, m) { if (m.bike && !m.bike.rider) G.bikes = G.bikes.filter(b => b !== m.bike); },
    },
    {
      id: 'm3', title: 'Våde nætter i gågaden', world: 'hillerod', reward: 900, env: { rain: 1 },
      sms: 'Det regner, og folk gemmer sig. Perfekt. Hent to cykler i gågaden ved Slotsarkaderne og kør dem én ad gangen til Cykelkælderen. Pas på pytterne. /K',
      done: 'To cykler i regnvejr, respekt. Der ligger et boldtræ til dig bag Cykelkælderen. /K',
      start(G, m) { m.count = 0; m.objective = 'Stjæl en cykel i gågaden (0/2)'; },
      update(G, m) {
        const p = G.player;
        if (onBike(G) && p.bike.stolen && p.bike.fromArkaden) { m.target = G.places.fence; m.objective = `Kør cyklen til Cykelkælderen (${m.count}/2)`; if (near(G, G.places.fence, 5)) { G.sellBike(); m.count++; if (m.count >= 2) return 'done'; } return; }
        m.target = G.places.arkaden; m.objective = `Stjæl en cykel i gågaden ved Slotsarkaderne (${m.count}/2)`;
        if (onBike(G) && p.bike.stolen && !p.bike.fromArkaden && STB.dist(p.x, p.y, G.places.arkaden.x, G.places.arkaden.y) < 70 && !p.bike.checked) p.bike.fromArkaden = true;
        if (onBike(G)) p.bike.checked = true;
        if (!m.spawned && near(G, G.places.arkaden, 120)) { m.spawned = true; for (let i = 0; i < 3; i++) { const b = placeBike(G, G.places.arkaden, STB.randomBikeType(Math.random()), STB.randomBikeCol(Math.random()), Math.random() < .5); b.fromArkaden = true; b.checked = true; } }
      },
      finish(G) { if (!G.weapons.includes('bat')) G.weapons.push('bat'); },
    },
    {
      id: 'm4', title: 'Betjentens cykel', world: 'hillerod', reward: 1500,
      sms: 'Nu bliver det sjovt. Der står en politicykel ved stationen. Tag den, ryst snuderne af og gem den hjemme hos dig. /K',
      done: 'HAHA! En ægte politicykel. Du er klar til Allerød. /K',
      start(G, m) { m.bike = placeBike(G, G.places.station, 'police', '#f0f0f0', true); m.objective = 'Stjæl politicyklen ved stationen'; },
      update(G, m) {
        if (!G.bikes.includes(m.bike)) return { fail: 'Politicyklen er væk.' };
        if (!onBike(G, m.bike)) { m.target = m.bike; m.objective = 'Stjæl politicyklen ved stationen'; return; }
        if (!m.alarm) { m.alarm = true; G.addWanted(3, true); G.bubble(G.player.x, G.player.y, 'Ups...'); }
        if (G.wanted > 0) { m.target = null; m.objective = 'Ryst politiet af! (stjernerne skal forsvinde)'; return; }
        m.target = G.places.home; m.objective = 'Gem politicyklen hjemme i Kongens Vænge';
        if (near(G, G.places.home, 6)) { G.player.bike.mine = true; return 'done'; }
      },
    },
    {
      id: 'm5', title: 'Toget til Allerød', anyWorld: true, reward: 2000,
      sms: 'Tid til at mødes. Tag en racer- eller elcykel med S-toget fra Hillerød Station til Allerød. Min hæler ved Allerød Station betaler dobbelt. Jeg venter. /K',
      done: 'Velkommen til Allerød, Lea. Mit kolonihavehus er dit skjulested nu. Og hør: Jeg samler på Kvikk Lunsj. Find dem rundt omkring, så betaler jeg godt. Snart: THE BIG KVIKK LUNSJ HEIST. /K',
      start(G, m) { m.objective = 'Skaf en racer- eller elcykel'; },
      update(G, m) {
        const p = G.player, ok = onBike(G) && ['racer', 'el'].includes(p.bike.type);
        if (G.worldName === 'hillerod') {
          if (!ok) { m.target = null; m.objective = 'Skaf en racer- eller elcykel'; return; }
          m.target = G.places.platform; m.objective = 'Cykl til Hillerød Station og tag S-toget (E på perronen)'; return;
        }
        if (!ok) { m.target = null; m.objective = 'Du skal have racer- eller elcyklen med'; return; }
        m.target = G.places.fence; m.objective = 'Kør cyklen til Kædens hæler ved Allerød Station';
        if (near(G, G.places.fence, 5)) { G.sellBike(); G.flags.allerod = true; return 'done'; }
      },
    },
    {
      id: 'm6', title: 'The Big Kvikk Lunsj Heist', anyWorld: true, reward: 10000, from: 'KÆDEN',
      sms: 'Lea. Det store kup. Kommer i næste version af spillet. Indtil da: find Kvikk Lunsj og giv dem til mig i kolonihavehuset i Allerød. /K',
      start(G, m) { m.objective = 'THE BIG KVIKK LUNSJ HEIST kommer snart. Find Kvikk Lunsj imens!'; },
      update(G, m) { if (m.t > 15) m.objective = null; },
    },
  ];
})();
