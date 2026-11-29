'use strict';
// Fase 6: opdag og saml. Bedrifter, cykelkunst-stjerner, Kvikk Lunsj på svære steder,
// postkort (selfies ved seværdigheder) og Kædens daglige opgaver.
(function () {
  const A = STB.Art, G = STB.Game.prototype;
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const st = (Gm, k) => (Gm.stats && Gm.stats[k]) || 0;
  G.ev = function (k, n = 1) { this.stats[k] = (this.stats[k] || 0) + n; };

  // ---------- Tællere: hvad laver Lea? ----------
  const baseStyle = G.addStyle;
  G.addStyle = function (name, pts) { baseStyle.call(this, name, pts); this.ev('t_' + name); this.ev('tricks'); };
  const baseBank = G.bankCombo;
  G.bankCombo = function () {
    const total = this.combo ? Math.round(this.combo.total * (this.combo.mult || 1)) : 0;
    baseBank.call(this);
    if (total > st(this, 'bestCombo')) this.stats.bestCombo = total;
    if (total >= 500) this.ev('bigCombos');
  };
  const baseMount = G.mount;
  G.mount = function (b) { const before = this.stats.stolen; baseMount.call(this, b); if (this.stats.stolen > before) this.ev('s_' + b.type); };
  const baseTrain = G.takeTrain;
  G.takeTrain = function () { const m = this.money; baseTrain.call(this); if (this.money < m) this.ev('trains'); };
  const baseBusted = G.busted; G.busted = function () { this.ev('busted'); return baseBusted.apply(this, arguments); };
  const baseWasted = G.wasted; G.wasted = function () { this.ev('wasted'); return baseWasted.apply(this, arguments); };

  G.countStats = function (dt) {
    const p = this.player, s = this.stats;
    if (p.mode === 'bike') s.km = (s.km || 0) + (p.spd || Math.hypot(p.vx, p.vy)) * dt / 1000;
    s.maxWanted = Math.max(s.maxWanted || 0, this.wanted);
    s.maxMoney = Math.max(s.maxMoney || 0, this.money);
    if (this._lastWanted > 0 && this.wanted === 0 && !this.arrestT && !this.bigFlash) this.ev('escapes');
    if (this.hidden && !this._wasHidden && this.wanted > 0) this.ev('hides');
    this._lastWanted = this.wanted; this._wasHidden = !!this.hidden;
    if (this.env && this.env.night > .7 && p.mode === 'bike') s.nightRide = (s.nightRide || 0) + dt;
    if (this.env && this.env.rain > .5 && p.mode === 'bike') s.rainRide = (s.rainRide || 0) + dt;
  };

  // ---------- Bedrifter ----------
  const kvFound = Gm => Object.keys(Gm.flags).filter(k => /^kv(hillerod|allerod)\d/.test(k)).length;
  const cards = Gm => Object.keys(Gm.flags.cards || {}).length;
  const stars = Gm => Object.keys(Gm.flags.stars || {}).length;
  const types = Gm => Object.keys(Gm.flags.types || {}).length;
  const furn = Gm => Object.keys(Gm.flags.furniture || {}).length;
  STB.ACHIEVEMENTS = [
    { id: 'first', name: 'Nybegynder', desc: 'Stjæl din første cykel', test: Gm => st(Gm, 'stolen') >= 1 },
    { id: 's25', name: 'Vanetyv', desc: 'Stjæl 25 cykler', test: Gm => st(Gm, 'stolen') >= 25 },
    { id: 's100', name: 'Hillerøds plage', desc: 'Stjæl 100 cykler', test: Gm => st(Gm, 'stolen') >= 100 },
    { id: 'sold10', name: 'God kunde', desc: 'Sælg 10 cykler til hæleren', test: Gm => st(Gm, 'sold') >= 10 },
    { id: 'dog1', name: 'Hundeven', desc: 'Klap en hund', test: Gm => st(Gm, 'dogsPetted') >= 1 },
    { id: 'dog25', name: 'Klappede 25 hunde', desc: 'Alle hunde i Hillerød kender dig', test: Gm => st(Gm, 'dogsPetted') >= 25 },
    { id: 'hop', name: 'Lettet', desc: 'Lav dit første hop', test: Gm => st(Gm, 't_HOP') + st(Gm, 't_STORT HOP') >= 1 },
    { id: '360', name: 'Rundt om sig selv', desc: 'Land en 360', test: Gm => st(Gm, 't_360') >= 1 },
    { id: '720', name: 'Svimmel', desc: 'Land en 720', test: Gm => st(Gm, 't_720') >= 1 },
    { id: 'nohands', name: 'Se mor, ingen hænder!', desc: 'Land et no hands', test: Gm => st(Gm, 't_NO HANDS') >= 1 },
    { id: 'car', name: 'Over motorhjelmen', desc: 'Hop over en bil', test: Gm => st(Gm, 't_OVER EN BIL!') >= 1 },
    { id: 'dogjump', name: 'Undskyld, Fido', desc: 'Hop over en hund', test: Gm => st(Gm, 't_OVER EN HUND') >= 1 },
    { id: 'steps', name: 'Trappeterror', desc: 'Lav 10 trappehop', test: Gm => st(Gm, 't_TRAPPEHOP') >= 10 },
    { id: 'combo1k', name: 'Stilikon', desc: 'Lav en combo på 1000 point', test: Gm => st(Gm, 'bestCombo') >= 1000 },
    { id: 'combo3k', name: 'Hillerøds Tony Hawk', desc: 'Lav en combo på 3000 point', test: Gm => st(Gm, 'bestCombo') >= 3000 },
    { id: 'fall20', name: 'Det var meningen', desc: 'Vælt 20 gange', test: Gm => st(Gm, 'falls') >= 20 },
    { id: 'km10', name: 'Pendler', desc: 'Cykl 10 km i alt', test: Gm => st(Gm, 'km') >= 10 },
    { id: 'km50', name: 'Tour de Hillerød', desc: 'Cykl 50 km i alt', test: Gm => st(Gm, 'km') >= 50 },
    { id: 'night', name: 'Natteravn', desc: 'Cykl 5 minutter om natten', test: Gm => st(Gm, 'nightRide') >= 300 },
    { id: 'rain', name: 'Dansk sommer', desc: 'Cykl 5 minutter i regnvejr', test: Gm => st(Gm, 'rainRide') >= 300 },
    { id: 'w5', name: 'Mest eftersøgte', desc: 'Nå fem stjerner', test: Gm => st(Gm, 'maxWanted') >= 5 },
    { id: 'esc10', name: 'Glat ål', desc: 'Ryst politiet af 10 gange', test: Gm => st(Gm, 'escapes') >= 10 },
    { id: 'hide', name: 'Busk-ninja', desc: 'Gem dig for politiet', test: Gm => st(Gm, 'hides') >= 1 },
    { id: 'busted', name: 'Kendt af politiet', desc: 'Bliv anholdt', test: Gm => st(Gm, 'busted') >= 1 },
    { id: 'train', name: 'Pendlerkort', desc: 'Tag S-toget 5 gange', test: Gm => st(Gm, 'trains') >= 5 },
    { id: 'rich', name: 'Lommepenge', desc: 'Hav 10.000 kr på én gang', test: Gm => st(Gm, 'maxMoney') >= 10000 },
    { id: 'kv5', name: 'Chokoladesnude', desc: 'Find 5 Kvikk Lunsj', test: Gm => kvFound(Gm) >= 5 },
    { id: 'kvall', name: 'Fire fingre, alle sammen', desc: 'Find alle Kvikk Lunsj', test: Gm => kvFound(Gm) >= 18 },
    { id: 'card1', name: 'Turist i egen by', desc: 'Tag dit første postkort', test: Gm => cards(Gm) >= 1 },
    { id: 'cardall', name: 'Postkortsamler', desc: 'Tag alle postkort', test: Gm => cards(Gm) >= STB.POSTCARDS.length },
    { id: 'star5', name: 'Cykelkunstner', desc: 'Grib 5 kunst-stjerner', test: Gm => stars(Gm) >= 5 },
    { id: 'starall', name: 'Stjernestøv', desc: 'Grib 20 kunst-stjerner', test: Gm => stars(Gm) >= 20 },
    { id: 'types6', name: 'Samler', desc: 'Stjæl 6 forskellige cykeltyper', test: Gm => types(Gm) >= 6 },
    { id: 'types12', name: 'Komplet samling', desc: 'Stjæl alle 12 cykeltyper', test: Gm => types(Gm) >= 12 },
    { id: 'daily', name: 'Kædens højre hånd', desc: 'Klar 10 af Kædens daglige opgaver', test: Gm => st(Gm, 'dailies') >= 10 },
    { id: 'side10', name: 'Freelancer', desc: 'Klar 10 sidejob', test: Gm => st(Gm, 'sideJobs') >= 10 },
    { id: 'home', name: 'Hjemme bedst', desc: 'Køb 4 ting til lejligheden', test: Gm => furn(Gm) >= 4 },
    { id: 'story', name: 'Rulleteksterne', desc: 'Gennemfør historien', test: Gm => Gm.missionIdx >= STB.MISSIONS.length },
  ];
  G.checkAchievements = function () {
    const got = this.flags.ach || (this.flags.ach = {});
    for (const a of STB.ACHIEVEMENTS) {
      if (got[a.id] || !a.test(this)) continue;
      got[a.id] = this.day; this.money += 100;
      this.achQueue = (this.achQueue || []).concat(a);
    }
    // mange på én gang (fx et gammelt gemt spil): saml dem i ét banner
    if (this.achQueue && this.achQueue.length > 3) {
      const n = this.achQueue.length; this.achQueue = [];
      this.achShow = { a: { name: n + ' bedrifter på én gang', desc: 'Se dem i telefonen under Samling.  +' + n * 100 + ' KR samlet' }, t: 4, sum: true }; this.audio && this.audio.trick(); return;
    }
    if (this.achQueue && this.achQueue.length && !(this.achShow && this.achShow.t > 0)) {
      const a = this.achQueue.shift(); this.achShow = { a, t: this.achQueue.length > 1 ? 2 : 4 };
      this.audio && this.audio.trick();
    }
  };

  // ---------- Kunst-stjerner: svæver over ramper og trapper, kan kun gribes i luften ----------
  G.artStars = function () {
    const w = this.world; if (w.stars) return w.stars;
    const out = [], max = this.worldName === 'hillerod' ? 16 : 6;
    for (const r of this.ramps()) {
      if (out.length >= max) break;
      const x = r.x + Math.cos(r.ang) * 5, y = r.y + Math.sin(r.ang) * 5;
      out.push({ id: this.worldName[0] + 'r' + out.length, x, y, h: 1.1 });
    }
    // trapper: midt på trappen, lavere stjerne
    const seen = new Set();
    for (const [, list] of w.stepGrid.map) for (const s of list) {
      if (out.length >= max + (this.worldName === 'hillerod' ? 6 : 2) || seen.has(s)) continue; seen.add(s);
      const x = (s.ax + s.bx) / 2, y = (s.ay + s.by) / 2;
      if (out.some(o => STB.dist(o.x, o.y, x, y) < 80)) continue;
      out.push({ id: this.worldName[0] + 't' + out.length, x, y, h: .5 });
    }
    return (w.stars = out);
  };
  G.updateStars = function () {
    const p = this.player, got = this.flags.stars || (this.flags.stars = {});
    if (p.mode !== 'bike' || !(p.h > .25)) return;
    for (const s of this.artStars()) {
      if (got[s.id] || STB.dist(p.x, p.y, s.x, s.y) > 2.2) continue;
      got[s.id] = this.day; this.money += 150; this.addStyle('KUNST-STJERNE', 250);
      this.fx.push({ type: 'pow', x: s.x, y: s.y, t: 1.4, text: `★ KUNST-STJERNE ${Object.keys(got).length}  +150 KR` });
      this.audio && this.audio.pickup();
    }
  };
  const starImg = (() => {
    const c = A.mk(9, 9), g = c.getContext('2d');
    const px = [[4, 0], [4, 1], [3, 2], [4, 2], [5, 2], [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [2, 6], [3, 6], [5, 6], [6, 6], [1, 7], [2, 7], [6, 7], [7, 7], [1, 8], [7, 8]];
    for (const [x, y] of px) A.R(g, x, y, 1, 1, '#ffe14d');
    A.R(g, 4, 3, 1, 2, '#fff8c0'); return c;
  })();

  // ---------- Kvikk Lunsj på svære steder ----------
  // Halvdelen ligger nu gemt under trækroner (du ser kun et glimt) eller svæver over ramper (hop!).
  const baseKv = G.kvikkSpots;
  G.kvikkSpots = function () {
    const w = this.world; if (w.kvikk && w.kvikkTricky) return w.kvikk;
    const out = baseKv.call(this); w.kvikkTricky = true;
    const ramps = this.ramps(), rnd = STB.rng(this.worldName === 'hillerod' ? 99 : 98);
    const n = out.length, nAir = Math.min(Math.floor(n / 4), ramps.length);
    // svævende over ramper
    for (let i = 0; i < nAir; i++) {
      const r = ramps[(i * 3 + 1) % ramps.length], k = out[n - 1 - i];
      k.x = r.x + Math.cos(r.ang) * 6; k.y = r.y + Math.sin(r.ang) * 6; k.air = true;
    }
    // under trætoppe: et træ med mange naboer (en lille lund)
    const trees = w.trees;
    let placed = 0;
    for (let tries = 0; tries < 400 && placed < Math.floor(n / 4); tries++) {
      const t = trees[Math.floor(rnd() * trees.length)]; if (!t) break;
      const nb = w.tallGrid.query(t.x - 7, t.y - 7, t.x + 7, t.y + 7).filter(o => o.type === 'tree').length;
      if (nb < 4 || out.some(o => STB.dist(o.x, o.y, t.x, t.y) < 150)) continue;
      const k = out[n - 1 - nAir - placed], [fx, fy] = w.freeSpot(t.x + .9, t.y + .4, .4); if (STB.dist(fx, fy, t.x, t.y) > 2.5) continue; k.x = fx; k.y = fy; k.tree = true; placed++;
    }
    return out;
  };

  // ---------- Postkort ----------
  STB.POSTCARDS = [
    { id: 'slot', w: 'hillerod', re: /^Frederiksborg Slot$/, title: 'Frederiksborg Slot', fact: 'Bygget af Christian 4. omkring 1600. Nordens største renæssanceslot.', joke: 'Kongen havde 47 cykelstativer. Alle med kæde.' },
    { id: 'torvet', w: 'hillerod', re: /^Torvet$/, title: 'Torvet i Hillerød', fact: 'Byens gamle markedsplads med torvedag om lørdagen.', joke: 'Hér købte Lea sin første bolttang. Til en god pris.' },
    { id: 'station', w: 'hillerod', re: /^Hillerød$/, k: /station/, title: 'Hillerød Station', fact: 'Endestation for S-toget og tre lokalbaner.', joke: 'Tog kører til tiden. Næsten. Nogle gange.' },
    { id: 'arkaden', w: 'hillerod', re: /^Slotsarkaderne$/, title: 'Slotsarkaderne', fact: 'Indkøbscenteret midt i byen, med P-hus og alt.', joke: 'Det bedste sted at finde en ulåst ladcykel.' },
    { id: 'tegl', w: 'hillerod', re: /^Teglgårdssøen$/, title: 'Teglgårdssøen', fact: 'Lille sø vest for slottet med sti hele vejen rundt.', joke: 'Svanerne her hvæser på dansk.' },
    { id: 'kv', w: 'hillerod', re: /^Kongens Vænge$/, title: 'Kongens Vænge', fact: 'Kvarteret, hvor Lea bor. Ingen ved præcis hvor.', joke: 'Hjem, kære hjem. Med 8 stjålne cykler i garagen.' },
    { id: 'ostrv', w: 'hillerod', re: /^Østergade$/, title: 'Østergade', fact: 'En af de gamle handelsgader ved Torvet.', joke: 'Her er mere kebab end politi. Godt.' },
    { id: 'a_st', w: 'allerod', re: /Allerød Station|^Allerød$/, k: /station/, title: 'Allerød Station', fact: 'S-togsstation på Nordbanen, 15 minutter fra Hillerød.', joke: 'Kæden siger, at Allerød er Danmarks hemmelige hovedstad.' },
    { id: 'a_so', w: 'allerod', re: /^Allerød Sø$/, title: 'Allerød Sø', fact: 'En stille sø midt i byen.', joke: 'Ingen har nogensinde stjålet en cykel her. Før nu.' },
    { id: 'a_kirke', w: 'allerod', re: /^Lillerød Kirke$/, title: 'Lillerød Kirke', fact: 'Middelalderkirke i Lillerød, som var her før Allerød.', joke: 'Præsten har en racercykel. Bare så du ved det.' },
    { id: 'a_bio', w: 'allerod', re: /^Allerød Bio$/, title: 'Allerød Bio', fact: 'Byens biograf med café.', joke: 'Aftenens film: "Small Theft Bicycle 2: Kæden vender tilbage".' },
    { id: 'a_mungo', w: 'allerod', re: /^Mungo Park$/, title: 'Mungo Park', fact: 'Teater i Allerød opkaldt efter en skotsk opdagelsesrejsende.', joke: 'Han opdagede Niger-floden. Lea opdagede en ulåst fixie.' },
  ];
  G.postcardSpots = function () {
    const w = this.world; if (w.cards) return w.cards;
    const out = [];
    for (const c of STB.POSTCARDS) {
      if (c.w !== this.worldName) continue;
      let p = w.poi.find(o => c.re.test(o.name) && (!c.k || c.k.test(o.k))) || w.poi.find(o => c.re.test(o.name));
      if (!p) { const rd = w.roads.find(r => r.name && c.re.test(r.name)); if (rd) { const i = (rd.pts.length >> 2) << 1; p = { x: rd.pts[i], y: rd.pts[i + 1] }; } }
      if (!p) continue;
      const n = w.nearestNode(w.pedGraph, p.x, p.y, 120); if (!n) continue;
      const [x, y] = w.freeSpot(n.x, n.y, .6);
      out.push(Object.assign({ x, y }, c));
    }
    return (w.cards = out);
  };
  G.updatePostcards = function () {
    const p = this.player, inp = this.input.state, got = this.flags.cards || (this.flags.cards = {});
    if (p.mode !== 'foot' || this.prompt) return;
    for (const c of this.postcardSpots()) {
      if (STB.dist(p.x, p.y, c.x, c.y) > 4) continue;
      this.prompt = got[c.id] ? `${c.title}: E for en selfie mere` : `E: Tag en selfie ved ${c.title} (nyt postkort!)`;
      if (inp.interactP) {
        const isNew = !got[c.id]; got[c.id] = this.day;
        this.camFlash = 1; this.audio && this.audio.blip && this.audio.blip(5, 1);
        if (isNew) { this.money += 50; this.bigFlash = { text: 'NYT POSTKORT', col: '#9fd0ff', t: 3.5, T: 3.5, sub: c.title }; this.bubble(p.x, p.y, c.joke); this.news(`Kvinde tog selfie ved ${c.title}. "Hun smilede mistænkeligt," siger vidne`); }
        else this.bubble(p.x, p.y, STB.pick(['Endnu en til samlingen!', 'Mit gode side!', 'Ost!']));
      }
      return;
    }
  };

  // ---------- Kædens daglige opgaver (ingen tidsgrænse; de gælder til dagen er omme) ----------
  const DAILY = [
    { k: 'dogsPetted', n: 3, text: 'Klap 3 hunde. Hundene i byen er stressede.', kr: 150 },
    { k: 't_360', n: 2, text: 'Land to 360\'ere. Jeg vil se stil!', kr: 250 },
    { k: 'sold', n: 2, text: 'Sælg 2 cykler hos hæleren.', kr: 200 },
    { k: 'km', n: 2, text: 'Cykl 2 km. Motion er vigtigt.', kr: 150 },
    { k: 't_OVER EN BIL!', n: 1, text: 'Hop over en bil. Ja, en BIL.', kr: 300 },
    { k: 't_TRAPPEHOP', n: 2, text: 'Lav 2 trappehop.', kr: 200 },
    { k: 't_WHEELIE', n: 3, text: 'Lav 3 wheelies (W+S).', kr: 150 },
    { k: 'bigCombos', n: 1, text: 'Lav en combo på 500 point.', kr: 250 },
    { k: 'escapes', n: 1, text: 'Ryst politiet af én gang.', kr: 250 },
    { k: 'sideJobs', n: 1, text: 'Tag et sidejob.', kr: 200 },
    { k: 'trains', n: 1, text: 'Tag S-toget. Bare fordi.', kr: 100 },
    { k: 't_BÆNKEHOP', n: 2, text: 'Hop over 2 bænke.', kr: 150 },
    { k: 's_dame', n: 1, text: 'Skaf mig en damecykel. Spørg ikke.', kr: 300, type: 'dame' },
    { k: 's_racer', n: 1, text: 'Jeg mangler en racercykel.', kr: 250, type: 'racer' },
    { k: 's_cargo', n: 1, text: 'Find en ladcykel. Til mine Kvikk Lunsj.', kr: 300, type: 'cargo' },
    { k: 's_bmx', n: 1, text: 'Stjæl en BMX. Den skal bruges til noget.', kr: 250, type: 'bmx' },
    { k: 's_el', n: 1, text: 'En elcykel! Jeg er træt i benene.', kr: 300, type: 'el' },
  ];
  G.updateDaily = function () {
    if (this.missionIdx < 1) return;
    const D = this.flags.daily;
    if (!D || D.day !== this.day) {
      const rnd = STB.rng(this.day * 97 + 13), pool = DAILY.slice(), tasks = [];
      while (tasks.length < 3 && pool.length) { const t = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; tasks.push({ k: t.k, n: t.n, text: t.text, kr: t.kr, start: st(this, t.k), done: false }); }
      this.flags.daily = { day: this.day, tasks };
      this.sendSms('KÆDEN', 'Dagens opgaver, Lea (ingen hast): ' + tasks.map(t => t.text).join(' · ') + ' Se dem i telefonen under Samling. /K', 14);
      return;
    }
    for (const t of D.tasks) {
      if (t.done || st(this, t.k) - t.start < t.n) continue;
      t.done = true; this.money += t.kr; this.ev('dailies'); this.audio && this.audio.cash();
      this.fx.push({ type: 'pow', x: this.player.x, y: this.player.y, t: 1.6, text: `KÆDENS OPGAVE KLARET  +${t.kr} KR` });
      if (D.tasks.every(x => x.done)) { this.money += 300; this.sendSms('KÆDEN', 'Alle tre! Her er 300 kr ekstra. Du er en stjerne. /K'); }
    }
  };

  // ---------- Kobling ----------
  let tick = 0;
  const baseHot = G.updateHotdogs;
  G.updateHotdogs = function () {
    baseHot.call(this);
    const dt = this._dt || 1 / 60;
    this.countStats(dt); this.updateStars(); this.updatePostcards();
    if (this.camFlash) this.camFlash = Math.max(0, this.camFlash - dt * 2.5);
    if (this.achShow) this.achShow.t -= dt;
    if ((tick += dt) > .5) { tick = 0; this.checkAchievements(); this.updateDaily(); }
  };
  const baseDraw = G.drawHotdogs;
  G.drawHotdogs = function (r) {
    baseDraw.call(this, r);
    const got = this.flags.stars || {}, t = this.time;
    for (const s of this.artStars()) {
      if (got[s.id] || STB.dist(s.x, s.y, r.cx, r.cy) > 90) continue;
      const g = r.lctx, [sx, sy] = r.P(s.x, s.y);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(Math.round(sx) - 3, Math.round(sy) - 1, 7, 2);
    }
  };
  const baseOver = G.drawOverlays;
  G.drawOverlays = function (r) {
    baseOver.call(this, r);
    const got = this.flags.stars || {}, t = this.time;
    for (const s of this.artStars()) {
      if (got[s.id] || STB.dist(s.x, s.y, r.cx, r.cy) > 90) continue;
      r.sprite(starImg, s.x, s.y, Math.sin(t * 2) * .3, s.h * 3 + Math.sin(t * 3 + s.x) * .3);
    }
    // glimt fra Kvikk Lunsj under træerne og over ramperne
    for (const k of this.kvikkSpots()) {
      if (this.flags['kv' + k.id] || !(k.tree || k.air) || STB.dist(k.x, k.y, r.cx, r.cy) > 90) continue;
      const g = r.lctx, [sx, sy] = r.P(k.x, k.y), ph = (t * 1.3 + k.x) % 3;
      if (k.air) { const bob = Math.round(Math.sin(t * 3) * 1.5), y0 = Math.round(sy) - 12 + bob; g.fillStyle = '#000'; g.fillRect(Math.round(sx) - 4, y0 - 2, 9, 5); g.fillStyle = '#c0392b'; g.fillRect(Math.round(sx) - 3, y0 - 1, 7, 3); g.fillStyle = '#ffe14d'; g.fillRect(Math.round(sx) - 1, y0 - 1, 3, 1); }
      else if (ph < .5) { g.fillStyle = '#fff'; const a = Math.round(ph * 8); g.fillRect(Math.round(sx) - a, Math.round(sy), a * 2 + 1, 1); g.fillRect(Math.round(sx), Math.round(sy) - a, 1, a * 2 + 1); }
    }
    // postkort-steder: lille kamera over stedet, når man er tæt på
    for (const c of this.postcardSpots()) {
      if (STB.dist(c.x, c.y, r.cx, r.cy) > 60) continue;
      const g = r.lctx, [sx, sy] = r.P(c.x, c.y), y0 = Math.round(sy) - 14 + Math.round(Math.sin(t * 2.5) * 1.5), x0 = Math.round(sx) - 4;
      g.fillStyle = '#000'; g.fillRect(x0 - 1, y0 - 1, 10, 8); g.fillStyle = (this.flags.cards || {})[c.id] ? '#7a9ab8' : '#9fd0ff'; g.fillRect(x0, y0 + 1, 8, 5); g.fillRect(x0 + 2, y0, 3, 1);
      g.fillStyle = '#222'; g.fillRect(x0 + 3, y0 + 2, 3, 3); g.fillStyle = '#fff'; g.fillRect(x0 + 4, y0 + 3, 1, 1);
    }
  };
  const baseExtra = G.extraMarkers;
  G.extraMarkers = function () {
    const p = this.player, got = this.flags.cards || {};
    return baseExtra.call(this).concat(this.postcardSpots().filter(c => !got[c.id] && STB.dist(c.x, c.y, p.x, p.y) < 300).map(c => ({ x: c.x, y: c.y, col: '#9fd0ff' })))
      .concat(this.artStars().filter(s => !(this.flags.stars || {})[s.id] && STB.dist(s.x, s.y, p.x, p.y) < 70).map(s => ({ x: s.x, y: s.y, col: '#ffe14d' })));
  };

  // ---------- Telefonen: fanen "Samling" ----------
  const U = STB.UI.prototype, baseBuild = U.build, baseRender = U.renderPhone;
  U.build = function () {
    baseBuild.call(this);
    const tabs = this.phone.querySelector('.tabs'), btn = document.createElement('button');
    btn.dataset.tab = 'saml'; btn.textContent = 'Samling'; btn.onclick = () => { this.tab = 'saml'; this.renderPhone(); };
    tabs.appendChild(btn);
  };
  U.switchTab = function () { this.tab = { sms: 'journal', journal: 'saml', saml: 'avis', avis: 'sms' }[this.tab] || 'sms'; this.renderPhone(); };
  U.renderPhone = function () {
    if (this.tab !== 'saml') return baseRender.call(this);
    const Gm = this.G, c = this.phone.querySelector('#phoneContent'), f = Gm.flags || {};
    this.phone.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === 'saml'));
    const D = f.daily && f.daily.day === Gm.day ? f.daily : null, ach = f.ach || {}, cardsGot = f.cards || {};
    const nAch = STB.ACHIEVEMENTS.filter(a => ach[a.id]).length;
    c.innerHTML = `
      <h4>Kædens opgaver i dag</h4>${D ? '<ul>' + D.tasks.map(t => `<li>${t.done ? '✔' : '•'} ${esc(t.text)} ${t.done ? '' : `(${Math.min(t.n, Math.floor((st(Gm, t.k) - t.start) * 10) / 10)}/${t.n})`} · ${t.kr} kr</li>`).join('') + '</ul>' : '<p class="empty">Kæden sender opgaver, når du er kommet i gang.</p>'}
      <h4>Bedrifter (${nAch}/${STB.ACHIEVEMENTS.length})</h4><ul>${STB.ACHIEVEMENTS.map(a => `<li style="${ach[a.id] ? 'color:#0a5a0a' : 'opacity:.55'}">${ach[a.id] ? '🏆' : '·'} <b>${esc(a.name)}</b>: ${esc(a.desc)}</li>`).join('')}</ul>
      <h4>Postkort (${Object.keys(cardsGot).length}/${STB.POSTCARDS.length})</h4><ul>${STB.POSTCARDS.map(p => cardsGot[p.id] ? `<li style="color:#1a3a7a">📷 <b>${esc(p.title)}</b>: ${esc(p.fact)} <i>${esc(p.joke)}</i></li>` : `<li style="opacity:.6">📷 ??? (${p.w === 'allerod' ? 'Allerød' : 'Hillerød'})</li>`).join('')}</ul>
      <h4>Kunst-stjerner: ${Object.keys(f.stars || {}).length} grebet (${Gm.artStars().length} i ${Gm.worldName === 'allerod' ? 'Allerød' : 'Hillerød'})</h4><p class="empty">De svæver over ramper og trapper. Grib dem i luften!</p>
      <h4>Kvikk Lunsj: ${kvFound(Gm)}/18</h4><p class="empty">Nogle ligger gemt under træer (kig efter et glimt), andre svæver over ramper.</p>`;
    c.scrollTop = 0;
  };
})();

// HUD: bedrift-banner og selfie-blitz
(function () {
  const H = STB.HUD.prototype, baseDraw = H.draw;
  H.draw = function (g) {
    baseDraw.call(this, g);
    const G = this.G, u = this.unit(), W = g.canvas.width;
    if (G.achShow && G.achShow.t > 0 && G.state === 'play') {
      const a = Math.min(1, G.achShow.t * 2, (4 - G.achShow.t) * 4), bw = 150 * u, x = W / 2 - bw / 2, y = 44 * u;
      g.globalAlpha = a; g.fillStyle = 'rgba(10,10,20,.85)'; g.fillRect(x, y, bw, 22 * u); g.fillStyle = '#ffe14d'; g.fillRect(x, y, bw, u); g.fillRect(x, y + 21 * u, bw, u);
      this.text(g, 'BEDRIFT: ' + G.achShow.a.name.toUpperCase(), W / 2, y + 4 * u, 4 * u, '#ffe14d', 'center');
      this.text(g, G.achShow.a.desc + (G.achShow.sum ? '' : '  +100 KR'), W / 2, y + 12 * u, 3 * u, '#fff', 'center');
      g.globalAlpha = 1;
    }
    if (G.camFlash > 0) { g.fillStyle = `rgba(255,255,255,${G.camFlash * .8})`; g.fillRect(0, 0, W, g.canvas.height); }
  };
})();
