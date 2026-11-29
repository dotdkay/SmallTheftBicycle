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
    // ?gammelsave: indlæs et gemt spil som det så ud før fase 5–9 (test af bagudkompatibilitet)
    if (q.has('gammelsave')) {
      const old = { v: 1, world: 'hillerod', x: 0, y: 0, hp: 80, money: 5000, clock: 14, day: 9, kvikk: 1, missionIdx: 21, flags: { allerod: true, heistDone: true, kvikkGiven: 3, kvhillerod0: 1, garage: [{ type: 'racer', col: '#c03030', up: { gear: 1 }, deco: {} }], types: { city: 1, racer: 1, bmx: 1 }, news: [{ text: 'Mystisk cykeltyv set i Hillerød', day: 1, clock: 10 }], heat: {}, hintBike: 1 }, stats: { stolen: 60, sold: 30, dogsPetted: 3, falls: 25, style: 4000, sideJobs: 4 }, weapons: ['fist', 'bat', 'cutter'], ammo: {}, rain: 0, smsLog: [] };
      const h = G.worlds.hillerod; old.x = h.W / 2; old.y = h.H / 2;
      localStorage.setItem(STB.SAVE_KEY, JSON.stringify(old)); G.loadGame();
      for (let i = 0; i < 30 * 12; i++) { G.time += 1 / 30; G.update(1 / 30, { mx: 0, my: 0, steer: 0, throttle: 0, brake: 0 }); }
      console.log('GAMMELSAVE mission', G.mission && G.mission.def.id, '| rygte', JSON.stringify(G.flags.rep), '| bedrifter', Object.keys(G.flags.ach || {}).length, '| dagens', G.flags.daily && G.flags.daily.tasks.length, '| årstid', G.season(), '| gemt', G.save(true));
    }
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
      // ?autotest=8,9,10 eller ?autotest=side : en automatisk "spiller" følger missionsmålet
      if (q.get('autotest')) {
        const none = { mx: 0, my: 0, steer: 0, throttle: 0, brake: 0 };
        const run = (s, inp = none) => { for (let i = 0; i < s * 30; i++) { G.input.state = Object.assign({}, inp); G.time += 1 / 30; G.update(1 / 30, inp); } };
        const tp = (x, y) => { G.player.x = x; G.player.y = y; G.player.vx = G.player.vy = 0; if (G.player.bike) { G.player.bike.x = x; G.player.bike.y = y; } };
        const step = () => {
          const m = G.side || G.mission; if (!m) return false;
          const t = m.target, obj = m.objective || '';
          G.wanted = 0; G.heat = 0; G.player.hp = 100;
          if (G.choice) { const v = (q.get('valg') || 'a'), i = (G._vi = (G._vi || 0) + 1) - 1; const k = v[Math.min(i, v.length - 1)]; console.log('AUTOTEST valg', G.choice.id, k); G.resolveChoice(k); run(.2); return true; }
          if (/S-toget/.test(obj) && t) { tp(t.x, t.y); G.money += 24; G.takeTrain(); run(.35); return true; }
          if (/Stjæl en cykel|Skaf en racer/.test(obj) && (!t || /gågaden/.test(obj))) { if (t) { tp(t.x, t.y); run(.2); } const want = /racer/.test(obj) ? ['racer', 'el'] : null; const b = G.bikes.filter(x => !x.rider && !x.mine && (!want || want.includes(x.type))).sort((a, c) => STB.dist(a.x, a.y, G.player.x, G.player.y) - STB.dist(c.x, c.y, G.player.x, G.player.y))[0]; if (b) { tp(b.x, b.y); if (G.player.mode === 'bike') G.dismount(); b.locked = false; G.mount(b); } else if (want) G.giveBike('racer'); run(.35); return true; }
          if (/hop på en cykel|på cykel/i.test(obj) && G.player.mode === 'foot') G.giveBike('city');
          if (t instanceof STB.Bike) { tp(t.x, t.y); if (G.player.mode === 'bike' && G.player.bike !== t) G.dismount(); t.locked = false; if (G.player.bike !== t) G.mount(t); }
          else if (t instanceof STB.Cyclist) { tp(t.x + 1, t.y); G.cyclistInteract({ interactP: true }); }
          else if (t instanceof STB.Cop) { t.hp = 0; t.state = 'down'; t.timer = 1e9; }
          else if (t) tp(t.x, t.y);
          if (/Stig af/.test(obj)) G.dismount();
          run(.35, Object.assign({}, none, { interact: /Bryd|Hold E/.test(obj) || /lagerdøren/.test(obj) }));
          return true;
        };
        const list = q.get('autotest') === 'side' ? [] : q.get('autotest').split(',').map(Number);
        G.flags.allerod = true;
        for (const idx of list) {
          G.side = null; G.mission = null; G.missionIdx = idx; G.queueMission(.05); run(.2);
          const title = G.mission && G.mission.def.title; let k = 0;
          while (G.mission && G.missionIdx === idx && k++ < 80) step();
          console.log('AUTOTEST', idx, title, G.missionIdx > idx ? 'KLARET' : 'IKKE KLARET (' + (G.objective || 'mission fejlet') + ')', '| penge', G.money);
        }
        if (q.get('autotest') === 'side') {
          G.missionIdx = 999; G.mission = null; G.queueMission(1e9);
          for (const def of STB.SIDEJOBS) {
            const at = G.places[def.where]; if (!at) { console.log('AUTOTEST sidejob', def.name, 'findes ikke her'); continue; } tp(at.x + (def.where === 'fence' ? 3 : 0), at.y + (def.where === 'fence' ? 3 : 0));
            run(.1, Object.assign({}, none, { interactP: true }));
            G.input.state = Object.assign({}, none, { interactP: true }); G.updateMission(1 / 30);
            const started = !!G.side; let k = 0, money = G.money;
            while (G.side && k++ < 300) step();
            console.log('AUTOTEST sidejob', def.name, started ? (G.side ? 'IKKE KLARET' : 'slut') : 'STARTEDE IKKE', '| tjent', G.money - money);
          }
        }
      }
      // ?heisttest: kører finalen igennem trin for trin og logger undervejs
      if (q.get('mtest')) {
        const none = { mx: 0, my: 0, steer: 0, throttle: 0, brake: 0 }, run = s => { for (let i = 0; i < s * 30; i++) { G.input.state = none; G.time += 1 / 30; G.update(1 / 30, none); } };
        G.flags.allerod = true; G.money += 24; G.takeTrain(); G.missionIdx = +q.get('mtest'); G.mission = null; G.queueMission(.1); run(1);
        console.log('MTEST', G.mission && G.mission.def.title, '|', G.objective);
        if (G.mission && G.mission.spots) { for (const s of G.mission.spots) { G.player.x = s.x; G.player.y = s.y; run(.2); } const h = G.places.hideout; G.player.x = h.x; G.player.y = h.y; run(.5); console.log('MTEST efter jagt:', G.missionIdx, G.objective); }
      }
      if (q.has('dbgpil')) window.DBG_ARROW = 1;
      if (q.get('fartest')) { const b = new STB.Bike(G.player.x, G.player.y, 0, q.get('fartest'), '#fff', false); b.world = G.worldName; G.bikes.push(b); G.mount(b); const tp = { mx: 0, my: 0, steer: 0, throttle: 1, brake: 0 }; const out = []; const ob = G.world.blocked; G.world.blocked = () => false; for (let i = 1; i <= 150; i++) { G.update(1 / 30, tp); if (i % 30 === 0) out.push((i / 30) + 's:' + Math.hypot(G.player.vx, G.player.vy).toFixed(1)); } G.world.blocked = ob; console.log('FARTTEST', q.get('fartest'), q.has('regn') ? 'regn' : 'tørt', out.join(' ')); }
      if (q.has('træ')) { const t = G.world.trees.find(t => STB.dist(t.x, t.y, G.places.slot.x, G.places.slot.y) < 400 && !G.world.blocked(t.x + 1, t.y, .3)); if (t) { G.player.x = t.x + 1; G.player.y = t.y; G.cam.x = t.x + 1; G.cam.y = t.y; G.lead = { x: 0, y: 0 }; console.log('TRÆ', t.x.toFixed(1), t.y.toFixed(1)); } }
      if (q.has('liv')) { G.player.hp = 40; for (let i = 0; i < 300; i++) { G.time += 1 / 30; G.update(1 / 30, { mx: 0, my: 0, steer: 0, throttle: 0, brake: 0 }); } console.log('LIV efter 10 sek:', Math.round(G.player.hp), 'ænder', (G.ducks || []).length, 'hunde', G.peds.filter(p => p.dog).length); }
      if (q.has('ænder') && G.ducks && G.ducks.length) { const d = G.ducks[0]; G.player.x = d.x + 9; G.player.y = d.y; G.cam.x = d.x; G.cam.y = d.y; G.lead = { x: 0, y: 0 }; G.player.x = G.world.freeSpot(G.player.x, G.player.y, .4)[0]; }
      if (q.get('kunst')) { const b = new STB.Bike(G.player.x, G.player.y, 0, 'bmx', '#ff3fa0', false); b.world = G.worldName; G.bikes.push(b); G.mount(b); const ob = G.world.blocked; G.world.blocked = () => false; const base = { mx: 0, my: 0, steer: 0, throttle: 1, brake: 0 }; const run = (s, extra) => { for (let i = 0; i < s * 30; i++) { const inp = Object.assign({}, base, extra && extra(i)); G.input.state = inp; G.time += 1 / 30; G.update(1 / 30, inp); } }; run(1.5); run(.05, () => ({ hopP: true })); run(.6, () => ({ steer: 1, weapon: true })); console.log('KUNST efter hop+spin: combo', JSON.stringify(G.combo), 'h', G.player.h.toFixed(2), 'mode', G.player.mode); run(.6, () => ({ sprint: true, steer: 1 })); console.log('KUNST efter skrid: skids', (G.skids || []).length, 'combo', G.combo && G.combo.parts.join('+')); run(3); console.log('KUNST banket: stil', G.stats.style, 'penge', G.money, 'fald', G.stats.falls || 0); G.world.blocked = ob; }
      if (q.has('setog')) { for (let i = 0; i < 30 * 40 && !(G.trains && G.trains.length && G.trains[0].s > 50); i++) { G.time += 1 / 30; G.update(1 / 30, { mx: 0, my: 0, steer: 0, throttle: 0, brake: 0 }); } if (G.trains && G.trains.length) { const q2 = STB.trainPos(G.trains[0], 1); G.player.x = q2.x + 12; G.player.y = q2.y + 6; G.cam.x = q2.x; G.cam.y = q2.y; G.lead = { x: 0, y: 0 }; console.log('TOG set'); } }
      if (q.has('låsetest')) { const out = {}; for (let i = 0; i < 400; i++) { const b = new STB.Bike(0, 0, 0, STB.pick(['city', 'racer', 'el', 'bmx', 'cargo']), '#fff', true); const L = STB.lockOf(G, b); out[L.Name] = (out[L.Name] || 0) + 1; } console.log('LÅSE', JSON.stringify(out)); G.addWanted(2, true); for (let i = 0; i < 30 * 6; i++) { G.time += 1 / 30; G.update(1 / 30, { mx: 0, my: 0, steer: 0, throttle: 0, brake: 0 }); } console.log('POLITI cykelbetjente', G.cops.filter(c => c.kind === 'bikecop').length, 'betjente', G.cops.length, 'skjult', G.hidden, 'stjerner', G.wanted); }
      if (q.has('byen')) { for (let i = 0; i < 6; i++) { const b = new STB.Bike(G.player.x + i, G.player.y, 0, 'city', '#fff', false); b.world = G.worldName; G.bikes.push(b); G.mount(b); G.dismount(); } console.log('BYEN varme', G.heatAt(G.player.x, G.player.y).toFixed(2), 'nyheder', JSON.stringify((G.flags.news || []).map(n => n.text))); G.ui.toggle('phone'); G.ui.tab = 'avis'; G.ui.renderPhone(); }
      if (q.has('garage')) { const at = G.garageSpot(); G.flags.garage = [{ type: 'christiania', col: '#ff3fa0', up: { gear: 1 }, deco: { basket: 1, fringe: 1 } }, { type: 'fixie', col: '#2ec4b6', up: {}, deco: {} }]; G.flags.types = { city: 1, racer: 1, christiania: 1 }; G.money = 2000; G.player.x = at.x; G.player.y = at.y; G.cam.x = at.x; G.cam.y = at.y; G.lead = { x: 0, y: 0 }; G.ui.openGarage(); console.log('GARAGE åben', G.ui.open); if (q.get('garage') === 'kør') { G.ui.garageAct('ride', 0); console.log('GARAGE kører', G.player.mode, G.player.bike && G.player.bike.name, 'max', G.player.bike && G.player.bike.spec.max.toFixed(1), 'mine', G.player.bike && G.player.bike.mine); } }
      if (q.has('hjem')) { G.flags.furniture = Object.fromEntries(Object.keys(STB.FURNITURE).map(k => [k, 1])); G.flags.types = { city: 1, racer: 1, christiania: 1, bmx: 1, dame: 1 }; G.flags.cards = { slot: 1, torvet: 1, a_bio: 1 }; G.flags.ach = { first: 1, dog1: 1, hop: 1, '360': 1 }; G.flags.kvikkGiven = 9; G.news('Test: kvinde på cykel'); G.money = 3000; G.ui.openHome(); console.log('HJEM åben', G.ui.open); }
      if (q.has('opdag')) {
        const w = G.world; console.log('OPDAG stjerner', G.artStars().length, 'postkort', G.postcardSpots().map(c => c.id).join(','), 'kvikk', G.kvikkSpots().map(k => k.air ? 'luft' : k.tree ? 'træ' : 'jord').join(','));
        const s = G.artStars()[0]; if (s) { const b = new STB.Bike(s.x, s.y, 0, 'bmx', '#fff', false); b.world = G.worldName; G.bikes.push(b); G.mount(b); G.player.x = s.x; G.player.y = s.y; G.player.h = .6; G.updateStars(); console.log('OPDAG stjerne grebet', JSON.stringify(G.flags.stars), 'penge', G.money); G.player.h = 0; }
        G.missionIdx = Math.max(1, G.missionIdx); G.stats.dogsPetted = 30; G.updateDaily(); const d = G.flags.daily; console.log('OPDAG dagens', d.tasks.map(t => t.k).join(',')); G.ev(d.tasks[0].k, d.tasks[0].n); G.updateDaily(); console.log('OPDAG opgave 1 klaret', d.tasks[0].done);
        G.checkAchievements(); console.log('OPDAG bedrifter', Object.keys(G.flags.ach).join(','));
        const c = G.postcardSpots()[0]; if (c) { G.dismount(); G.player.x = c.x; G.player.y = c.y; G.prompt = null; G.input.state = { interactP: true }; G.updatePostcards(); G.input.state = {}; console.log('OPDAG postkort', JSON.stringify(G.flags.cards)); }
        if (q.get('opdag') === 'tlf') { G.ui.toggle('phone'); G.ui.tab = 'saml'; G.ui.renderPhone(); }
      }
      if (q.has('bander')) {
        console.log('BANDER kvarterer', JSON.stringify(G.gangTurf().map(t => ({ g: t.gang, x: Math.round(t.x), y: Math.round(t.y) }))), 'rygte', JSON.stringify(G.rep()), 'HQ', !!G.places.ringHQ, !!G.places.horsHQ);
        const v = q.get('bander'), t = G.gangTurf().find(t => t.gang === (v === 'hors' ? 'hors' : 'ring'));
        if (v === 'fjende') G.addRep('ring', -60);
        G.player.x = t.x + 6; G.player.y = t.y + 4; G.cam.x = G.player.x; G.cam.y = G.player.y; G.lead = { x: 0, y: 0 };
        for (let i = 0; i < 30 * 4; i++) { G.time += 1 / 30; G.update(1 / 30, { mx: 0, my: 0, steer: 0, throttle: 0, brake: 0 }); }
        console.log('BANDER folk', G.cops.filter(c => c.gang).map(c => c.gang + (c.aggro ? '!' : '')).join(','), 'liv', Math.round(G.player.hp));
        G.stats.km = 20; G.stats.dogsPetted = 20; G.gangT = 0; G.update(1 / 30, { mx: 0, my: 0, steer: 0, throttle: 0, brake: 0 }); G.gangT = 0; G.update(1 / 30, { mx: 0, my: 0, steer: 0, throttle: 0, brake: 0 }); console.log('BANDER evner', JSON.stringify(G.flags.skills));
        if (v === 'kort') G.bigMap = true;
        if (v === 'tlf') { G.ui.toggle('phone'); G.ui.tab = 'bander'; G.ui.renderPhone(); }
      }
      if (q.get('fest')) { if (q.get('dag')) G.day = +q.get('dag'); if (q.get('kl')) G.clock = +q.get('kl'); const F = G.festSpots(), at = F[q.get('fest')] || F.torv; G.player.x = G.world.freeSpot(at.x + 3, at.y + 5, .4)[0]; G.player.y = at.y + 5; G.cam.x = at.x; G.cam.y = at.y; G.lead = { x: 0, y: 0 }; G.ui.toggle(null); for (let i = 0; i < 30 * 3; i++) { G.time += 1 / 30; G.update(1 / 30, { mx: 0, my: 0, steer: 0, throttle: 0, brake: 0 }); } console.log('FEST', G.eventNow(), 'raketter', (G.rockets || []).length, 'årstid', G.season()); }
      if (q.has('valgvis')) { G.mission = null; G.missionDelay = 1e9; G.ask({ id: 'x', title: 'Fru Hansen græder over sin cykel', a: 'Giv cyklen tilbage', b: 'Kør den til Lyssky Lars', done() {} }); }
      if (q.get('stjerne')) { const s = G.artStars()[+q.get('stjerne')]; G.player.x = G.world.freeSpot(s.x - 4, s.y + 3, .4)[0]; G.player.y = s.y + 3; G.cam.x = s.x; G.cam.y = s.y; G.lead = { x: 0, y: 0 }; }
      if (q.has('anholdt')) { G.money = 400; G.busted(); }
      if (q.has('pølse')) { const s = G.hotdogStands()[0]; G.player.x = s.x + 1.5; G.player.y = s.y; G.player.hp = 50; G.input.state = { interactP: true }; G.updateHotdogs(); console.log('PØLSE liv', G.player.hp, 'penge', G.money, 'vogne', G.hotdogStands().length); G.input.state = {}; G.cam.x = s.x; G.cam.y = s.y; }
      if (q.has('heisttest')) {
        const none = { mx: 0, my: 0, steer: 0, throttle: 0, brake: 0 };
        const run = (s, inp = none) => { for (let i = 0; i < s * 30; i++) { G.input.state = inp; G.time += 1 / 30; G.update(1 / 30, inp); } };
        const tp = (x, y) => { G.player.x = x; G.player.y = y; G.player.vx = G.player.vy = 0; };
        const log = t => console.log('HEIST', t, '| trin', G.mission && G.mission.stage, '| mål:', G.objective, '| stjerner', G.wanted, '| penge', G.money);
        G.flags.allerod = true; G.money += 24; G.takeTrain(); G.missionIdx = 7; G.mission = null; G.queueMission(.1);
        run(1); log('start');
        tp(G.places.hideout.x, G.places.hideout.y); run(1); log('ved Kæden');
        const m = G.mission; tp(m.bike.x, m.bike.y); G.mount(m.bike); run(.5); log('på ladcyklen');
        tp(G.places.heist.x, G.places.heist.y); G.player.bike.x = G.player.x; G.player.bike.y = G.player.y; run(.5); log('ved lageret');
        G.dismount(); tp(G.places.heist.x, G.places.heist.y); run(6, Object.assign({}, none, { interact: true })); log('dør brudt');
        for (const b of m.boxes) { tp(b.x, b.y); run(.3); } log('kasser samlet');
        tp(m.bike.x, m.bike.y); G.mount(m.bike); run(.3); G.wanted = 0; G.heat = 0; run(.3); log('rystet af');
        tp(G.places.hideout.x, G.places.hideout.y); m.bike.x = G.player.x; m.bike.y = G.player.y; run(1); log('hjemme');
        console.log('HEIST færdig:', !!G.flags.heistDone, 'missionIdx', G.missionIdx);
      }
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
        console.log('Klokken', G.clock.toFixed(2), 'mission', G.mission && G.mission.def.id, 'mål:', G.objective, 'peds', G.peds.length, 'biler', G.cars.length, 'cykler', G.bikes.length, 'cyklister', (G.cyclists || []).length, 'tog', (G.trains || []).length, 'tog i alt', G.trainsSeen || 0, 'skinner', G.railLines().length, 'svaner', (G.swans || []).length, 'krager', (G.crows || []).length, 'katte', (G.world.cats || []).length, 'busser', G.cars.filter(c => c.bus).length, 'typer', JSON.stringify(G.peds.reduce((o, p) => (o[p.variant] = (o[p.variant] || 0) + 1, o), {})));
      }
    }
    if (q.has('prof') && G.player) {
      const T = {}, wrap = (obj, n, label) => { const f = obj[n]; if (typeof f !== 'function') return; obj[n] = function () { const t = performance.now(); const r = f.apply(this, arguments); T[label || n] = (T[label || n] || 0) + performance.now() - t; return r; }; };
      ['updateEnv', 'updatePlayer', 'updateCyclists', 'collisions', 'updateCombat', 'updateParts', 'spawn', 'spawnPolice', 'spawnCyclists', 'updateWanted', 'updateMission', 'updateKaeden', 'updateHotdogs', 'countStats', 'updateStars', 'updatePostcards', 'checkAchievements', 'updateDaily', 'updateGangs', 'updateEvents', 'updateRockets', 'updateChoice', 'updateGarage', 'decayHeat', 'updateOwners', 'drawEntities', 'drawOverlays', 'drawHotdogs', 'sideStarts', 'updateShops', 'extraMarkers'].forEach(n => wrap(G, n));
      wrap(G.renderer, 'lighting'); wrap(G.renderer, 'draw', 'R.draw'); wrap(G.hud, 'draw', 'HUD');
      const pu = STB.Ped.prototype.update; STB.Ped.prototype.update = function (a, b) { const t = performance.now(); const r = pu.call(this, a, b); T.peds = (T.peds || 0) + performance.now() - t; return r; };
      const cu = STB.Car.prototype.update; STB.Car.prototype.update = function (a, b) { const t = performance.now(); const r = cu.call(this, a, b); T.cars = (T.cars || 0) + performance.now() - t; return r; };
      const N = 150, t0 = performance.now();
      for (let i = 0; i < N; i++) { G.time += 1 / 30; G.update(1 / 30, { mx: 0, my: 0, steer: .3, throttle: 1, brake: 0 }); G.renderer.draw(G); G.hud.draw(G.renderer.sctx); }
      console.log('PROF i alt ms/frame', ((performance.now() - t0) / N).toFixed(2));
      console.log('PROF ' + Object.entries(T).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + (v / N).toFixed(2)).join(' | '));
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
