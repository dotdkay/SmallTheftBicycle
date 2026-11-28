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
      id: 'm6', title: 'Kædens indkøbsliste', anyWorld: true, reward: 1500,
      sms: 'Allerød er tørlagt for cykler. Stjæl to cykler heroppe og sælg dem til min hæler ved stationen. Han betaler dobbelt, som du ved. /K',
      done: 'Fint. Allerød lærer dig hurtigt at kende. Næste opgave er mere... chokoladeagtig. /K',
      start(G, m) { m.count = 0; },
      update(G, m) {
        if (G.worldName !== 'allerod') { m.target = G.places.platform; m.objective = 'Tag S-toget til Allerød'; return; }
        const p = G.player;
        if (onBike(G) && p.bike.stolen && !p.bike.mine) {
          m.target = G.places.fence; m.objective = `Sælg cyklen til hæleren ved Allerød Station (${m.count}/2)`;
          if (near(G, G.places.fence, 5)) { G.sellBike(); m.count++; if (m.count >= 2) return 'done'; }
          return;
        }
        m.target = null; m.objective = `Stjæl en cykel i Allerød (${m.count}/2)`;
      },
    },
    {
      id: 'm7', title: 'Kvikk Lunsj-jagten', anyWorld: true, reward: 2000,
      sms: 'Jeg har gemt tre Kvikk Lunsj rundt om i Allerød, bare for at teste dig. Find dem og bring dem til mit kolonihavehus. Spis dem IKKE. /K',
      done: 'Alle tre. Uspist. Du er klar, Lea. I nat sker det... /K',
      start(G, m) { m.got = 0; m.spots = null; },
      update(G, m) {
        if (G.worldName !== 'allerod') { m.target = G.places.platform; m.objective = 'Tag S-toget til Allerød'; return; }
        if (!m.spots) {
          const w = G.world, nodes = w.pedGraph.nodes.filter(n => n.adj.length), h = G.places.hideout, r = STB.rng(31);
          m.spots = [];
          let tries = 0;
          while (m.spots.length < 3 && tries++ < 5000) {
            const n = nodes[Math.floor(r() * nodes.length)], d = STB.dist(n.x, n.y, h.x, h.y);
            if (tries < 4000 && (d < 120 || d > 600 || m.spots.some(s => STB.dist(s.x, s.y, n.x, n.y) < 150))) continue;
            const [x, y] = w.freeSpot(n.x + 1, n.y + 1, .4); m.spots.push({ x, y });
          }
        }
        const p = G.player;
        for (const s of m.spots) if (!s.taken && STB.dist(p.x, p.y, s.x, s.y) < 2) { s.taken = true; m.got++; G.showFlash('KVIKK LUNSJ!', `${m.got}/3 til Kæden`, '#ff8a6a'); G.audio && G.audio.pickup(); }
        G.missionPickups = m.spots.filter(s => !s.taken);
        if (m.got < 3) {
          const left = m.spots.filter(s => !s.taken);
          left.sort((a, b) => STB.dist(p.x, p.y, a.x, a.y) - STB.dist(p.x, p.y, b.x, b.y));
          m.target = left[0]; m.objective = `Find Kædens Kvikk Lunsj (${m.got}/3) – se de orange prikker på kortet`; return;
        }
        G.missionPickups = null;
        m.target = G.places.hideout; m.objective = 'Bring de tre Kvikk Lunsj til Kædens kolonihavehus';
        if (near(G, G.places.hideout, 4)) return 'done';
      },
      cleanup(G) { G.missionPickups = null; },
    },
    {
      id: 'm8', title: 'The Big Kvikk Lunsj Heist', anyWorld: true, reward: 10000,
      sms: 'Lea. Kl. 23 i nat holder lastbilen med HELE Allerøds Kvikk Lunsj-forsyning ved lageret bag supermarkedet. Mød mig i kolonihavehuset. Kom alene. /K',
      done: 'Vi gjorde det, Lea. 400 kasser. Allerød har aldrig set noget lignende. Du er en legende. /K',
      start(G, m) { m.stage = 0; m.boxes = []; m.got = 0; },
      update(G, m, dt) {
        const p = G.player, w = G.world;
        if (G.worldName !== 'allerod') { m.target = G.places.platform; m.objective = 'Tag S-toget til Allerød og mød Kæden'; return; }
        if (m.stage === 0) {
          m.target = G.places.hideout; m.objective = 'Mød Kæden i kolonihavehuset';
          if (near(G, G.places.hideout, 6)) {
            m.stage = 1; G.clock = 22.75; m.env = { rain: 1 };
            G.kaedenSay(['Der er du. Lige til tiden.', 'Ladcyklen står klar. Den kan tage alle kasserne.', 'Lageret ligger bag supermarkedet ved stationen. Gå efter døren.', 'Og Lea... ingen smagsprøver.']);
            m.bike = placeBike(G, G.places.hideout, 'cargo', '#ff3fa0', false); m.bike.mine = true;
          }
          return;
        }
        if (!G.bikes.includes(m.bike) && m.stage < 5) return { fail: 'Ladcyklen er væk. Uden den kan vi ikke bære kasserne.' };
        if (m.stage === 1) {
          if (!onBike(G, m.bike)) { m.target = m.bike; m.objective = 'Hop på den pink ladcykel'; return; }
          m.stage = 2;
        }
        if (m.stage === 2) {
          m.target = G.places.heist; m.objective = 'Kør ladcyklen til lageret bag supermarkedet';
          if (near(G, G.places.heist, 7)) { m.stage = 3; m.door = 0; G.sendSms('KÆDEN', 'Stil cyklen og bryd døren op. Hurtigt. /K', 6); }
          return;
        }
        if (m.stage === 3) {
          m.target = G.places.heist;
          if (p.mode === 'bike') { m.objective = 'Stig af (E) og bryd lagerdøren op'; return; }
          const need = G.weapons.includes('cutter') ? 2.2 : 5;
          if (near(G, G.places.heist, 3)) {
            G.prompt = 'Hold E: Bryd lagerdøren op';
            if (G.input.state.interact) { m.door += dt; G.progress = m.door / need; if (Math.random() < dt * 4) G.audio && G.audio.lock(true); }
            if (m.door >= need) {
              m.stage = 4; G.addWanted(3, true); G.showFlash('ALARM!', 'Saml kasserne og stik af!', '#ff6060');
              for (let i = 0; i < 5; i++) { const a = i * 1.26 + .3, [x, y] = w.freeSpot(G.places.heist.x + Math.cos(a) * 9, G.places.heist.y + Math.sin(a) * 9, .5); m.boxes.push({ x, y }); }
              for (let i = 0; i < 3; i++) { const [x, y] = w.freeSpot(G.places.heist.x + 14 - i * 3, G.places.heist.y - 12, .4); G.cops.push(new STB.Cop(x, y, 'guard')); }
            }
          } else m.objective = 'Gå hen til lagerdøren';
          if (m.stage === 3) m.objective = 'Bryd lagerdøren op';
          return;
        }
        if (m.stage === 4) {
          for (const b of m.boxes) if (!b.taken && STB.dist(p.x, p.y, b.x, b.y) < 1.8) { b.taken = true; m.got++; G.audio && G.audio.pickup(); G.fx.push({ type: 'pow', x: b.x, y: b.y, t: .6, text: m.got + '/5' }); }
          G.missionBoxes = m.boxes.filter(b => !b.taken);
          if (m.got < 5) { const left = G.missionBoxes.slice().sort((a, b) => STB.dist(p.x, p.y, a.x, a.y) - STB.dist(p.x, p.y, b.x, b.y)); m.target = left[0]; m.objective = `Saml Kvikk Lunsj-kasserne (${m.got}/5)`; return; }
          G.missionBoxes = null; m.stage = 5;
        }
        if (m.stage === 5) {
          if (!onBike(G, m.bike)) { m.target = m.bike; m.objective = 'Læs kasserne på ladcyklen (hop på den)'; return; }
          m.bike.loaded = true;
          if (G.wanted > 0) { m.target = null; m.objective = 'Ryst politiet af med ladcyklen!'; return; }
          m.target = G.places.hideout; m.objective = 'Kør kasserne hjem til Kæden';
          if (near(G, G.places.hideout, 6)) { G.kaedenSay(['400 kasser Kvikk Lunsj...', 'Lea, du er en legende.', 'Allerød vil tale om denne nat i årevis.']); G.showCredits(); return 'done'; }
        }
      },
      cleanup(G) { G.missionBoxes = null; },
    },
  ];
})();
