'use strict';
// Bygger spilverdenen ud fra OSM-data (window.MAPDATA[navn]). Alle koordinater er i meter, y nedad.

STB.AREA = {
  'landuse:farmland': { l: 1, m: 'field' }, 'landuse:farmyard': { l: 1, m: 'dirt' }, 'landuse:meadow': { l: 1, m: 'meadow' },
  'natural:grassland': { l: 1, m: 'meadow' }, 'landuse:greenfield': { l: 1, m: 'meadow' }, 'landuse:brownfield': { l: 1, m: 'dirt' },
  'natural:heath': { l: 1, m: 'meadow' },
  'landuse:grass': { l: 2, m: 'park' }, 'leisure:park': { l: 2, m: 'park', trees: 16 }, 'landuse:recreation_ground': { l: 2, m: 'park' },
  'leisure:garden': { l: 2, m: 'park', trees: 14 }, 'leisure:dog_park': { l: 2, m: 'meadow' }, 'landuse:allotments': { l: 2, m: 'allot' },
  'landuse:cemetery': { l: 2, m: 'cemetery', trees: 15 }, 'amenity:grave_yard': { l: 2, m: 'cemetery' }, 'landuse:village_green': { l: 2, m: 'park' },
  'landuse:forest': { l: 3, m: 'forest', trees: 6 }, 'natural:wood': { l: 3, m: 'forest', trees: 6 }, 'natural:scrub': { l: 3, m: 'scrub', trees: 11 },
  'landuse:commercial': { l: 4, m: 'concrete' }, 'landuse:retail': { l: 4, m: 'concrete' }, 'landuse:industrial': { l: 4, m: 'concrete' },
  'landuse:construction': { l: 4, m: 'dirt' }, 'landuse:railway': { l: 4, m: 'gravel' },
  'amenity:parking': { l: 5, m: 'asphalt', parking: 1 }, 'amenity:bicycle_parking': { l: 5, m: 'paving' },
  'leisure:pitch': { l: 6, m: 'pitch' }, 'leisure:playground': { l: 6, m: 'sand' }, 'leisure:track': { l: 6, m: 'track' },
  'leisure:fitness_station': { l: 6, m: 'sand' }, 'leisure:outdoor_seating': { l: 6, m: 'paving' }, 'leisure:sports_centre': { l: 6, m: 'concrete' },
  'natural:water': { l: 7, m: 'water', water: 1 }, 'leisure:swimming_pool': { l: 7, m: 'pool', water: 1 }, 'natural:wetland': { l: 7, m: 'marsh' },
  'bridge': { l: 8, m: 'concrete', bridge: 1 }, 'square': { l: 9, m: 'plaza' },
};
// Vejtyper: w = bredde (m), side = fortov pr. side, car = biler kører her, mark = midterstribe
STB.ROAD = {
  trunk: { w: 11, m: 'asphalt', side: 2.4, car: 1, mark: 1 }, trunk_link: { w: 7, m: 'asphalt', side: 0, car: 1 },
  primary: { w: 11, m: 'asphalt', side: 2.6, car: 1, mark: 1 }, primary_link: { w: 7, m: 'asphalt', side: 1.5, car: 1 },
  secondary: { w: 10, m: 'asphalt', side: 2.5, car: 1, mark: 1 }, secondary_link: { w: 7, m: 'asphalt', side: 1.5, car: 1 },
  tertiary: { w: 8.5, m: 'asphalt', side: 2.3, car: 1, mark: 1 }, tertiary_link: { w: 6.5, m: 'asphalt', side: 1.5, car: 1 },
  unclassified: { w: 6.5, m: 'asphalt', side: 1.8, car: 1 }, residential: { w: 6.5, m: 'asphalt', side: 2, car: 1 },
  living_street: { w: 5.5, m: 'plaza', side: 0, car: 1 }, service: { w: 4.2, m: 'asphalt', side: 0, car: 1 },
  pedestrian: { w: 7, m: 'plaza', side: 0 }, footway: { w: 2.4, m: 'paving', side: 0 }, cycleway: { w: 2.6, m: 'bikelane', side: 0 },
  path: { w: 2, m: 'gravel', side: 0 }, track: { w: 3, m: 'dirt', side: 0 }, steps: { w: 2.4, m: 'steps', side: 0 },
  bridleway: { w: 2, m: 'dirt', side: 0 }, corridor: null, proposed: null, construction: null, platform: { w: 4, m: 'concrete', side: 0 },
};
STB.WATERWAY = { river: 8, canal: 6, stream: 2.4, ditch: 1.2, drain: 1, flowline: 0 };

const SMALL_KINDS = new Set(['garage', 'garages', 'carport', 'shed', 'hut', 'roof', 'cabin', 'greenhouse', 'playhouse', 'kiosk', 'toilets', 'bunker']);
const HOUSE_KINDS = new Set(['house', 'detached', 'semidetached_house', 'terrace', 'bungalow', 'farm']);
const WALLS = ['#c9a868', '#b8955a', '#9a5040', '#a85c46', '#d8d2c4', '#cfc6b2', '#9a9890', '#7f7a72'];
const ROOF_P = ['#a44a39', '#93412f', '#4f555e', '#3a3d44', '#5d636c', '#b05a3c'];
const ROOF_F = ['#6e6a64', '#7b8088', '#5a5d62', '#545d6a', '#827d73'];

STB.World = class {
  constructor(name) {
    const d = window.MAPDATA[name];
    if (!d) throw new Error('Mangler kortdata: ' + name);
    this.name = name;
    this.W = d.size[0]; this.H = d.size[1];
    const [S, , N] = d.bbox;
    this.lat0 = N; this.lon0 = d.bbox[1];
    this.kx = Math.cos((S + N) / 2 * Math.PI / 180) * 111320; this.ky = 110540;
    this.attribution = d.attribution;
    this.renderGrid = new STB.Grid(128);   // samme størrelse som grafik-chunks
    this.solidGrid = new STB.Grid(16);
    this.tallGrid = new STB.Grid(32);
    this.bridgeGrid = new STB.Grid(16);
    this.buildings = []; this.trees = []; this.lamps = []; this.bikeSpots = []; this.waters = [];
    this.roads = []; this.poi = []; this.benches = []; this.stepGrid = new STB.Grid(16);
    this.order = 0;
    this._build(d);
    this.carGraph = this._graph(r => r.st.car && !r.tunnel && r.sv !== 'parking_aisle' && r.sv !== 'driveway');
    this.pedGraph = this._graph(r => !r.tunnel && r.kind !== 'trunk');
  }
  ll(lat, lon) { return [(lon - this.lon0) * this.kx, (this.lat0 - lat) * this.ky]; }

  _addRender(it, bb, pad) {
    it.ord = this.order++;
    this.renderGrid.add(it, bb[0] - pad, bb[1] - pad, bb[2] + pad, bb[3] + pad);
  }

  _build(d) {
    const areas = [];
    for (const it of d.items) {
      if (it.t === 'b') this._building(it);
      else if (it.t === 'a') {
        if (it.k === 'natural:tree_row' && !it.mp) { this._treeRow(it.g); continue; }
        const st = STB.AREA[it.k]; if (!st) continue;
        const rings = it.mp ? STB.joinRings(it.o) : [STB.openRing(it.g)];
        const inner = it.mp ? STB.joinRings(it.i || []) : [];
        for (const r of rings) if (r.length >= 6) areas.push({ cat: 'area', st, ring: r, inner, k: it.k, name: it.n });
      }
      else if (it.t === 'h') this._road(it);
      else if (it.t === 'ww') {
        const w = STB.WATERWAY[it.k]; if (!w || it.tu) continue;
        const o = { cat: 'waterway', w, pts: it.g }; this._addRender(o, STB.bbox(it.g), w);
      }
      else if (it.t === 'r') {
        if (it.tu) continue;
        if (it.k === 'rail' || it.k === 'light_rail' || it.k === 'disused' || it.k === 'abandoned') {
          const o = { cat: 'rail', pts: it.g, k: it.k }; this._addRender(o, STB.bbox(it.g), 3);
        } else if (it.k === 'platform') {
          const g = it.g;
          if (g.length >= 6 && g[0] === g[g.length - 2] && g[1] === g[g.length - 1]) areas.push({ cat: 'area', st: { l: 9, m: 'concrete' }, ring: STB.openRing(g), inner: [], k: 'platform' });
          else this._road({ k: 'platform', g });
        }
      }
    }
    areas.sort((a, b) => a.st.l - b.st.l);
    for (const a of areas) {
      a.bb = STB.bbox(a.ring);
      this._addRender(a, a.bb, 1);
      if (a.st.water) { this.waters.push(a); this.solidGrid.add({ type: 'water', a }, ...a.bb); }
      if (a.st.bridge) this.bridgeGrid.add({ type: 'barea', ring: a.ring }, ...a.bb);
      if (a.st.trees) this._fillTrees(a);
      if (a.name) this.poi.push({ name: a.name, x: STB.centroid(a.ring)[0], y: STB.centroid(a.ring)[1], k: a.k });
    }
    for (const n of d.nodes) {
      if (n.k === 'tree') this._tree(n.x, n.y, 1);
      else if (n.k === 'bench') { const bn = { x: n.x, y: n.y, ang: STB.hash(n.x, n.y) * 6.283, type: 'bench' }; this.benches.push(bn); this.solidGrid.add({ type: 'bench', b: bn }, n.x - 1, n.y - 1, n.x + 1, n.y + 1); }
      else if (n.k === 'bp') this._bikeRow(n.x, n.y, STB.hash(n.x * 10, n.y * 10) < .5 ? 0 : Math.PI / 2, 5);
      else if (n.k === 'station') this.poi.push({ name: n.n || 'Station', x: n.x, y: n.y, k: 'station' });
      if (n.n && n.k !== 'station') this.poi.push({ name: n.n, x: n.x, y: n.y, k: 'node:' + (n.am || n.sh || n.k) });
    }
    for (const a of areas) if (a.k === 'amenity:bicycle_parking') {
      const [x0, y0, x1, y1] = a.bb, horiz = (x1 - x0) > (y1 - y0);
      const len = horiz ? x1 - x0 : y1 - y0, n = Math.min(14, Math.max(2, Math.floor(len / 0.9)));
      if (len > 40) continue; // urealistisk store arealer (fx klippet af kortkanten) springes over
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n - .5;
        this.bikeSpots.push({ x: horiz ? cx + t * len : cx, y: horiz ? cy : cy + t * len, a: horiz ? Math.PI / 2 : 0 });
      }
    }
    // Skygger fra bygninger tegnes på jorden
    for (const b of this.buildings) if (b.wallsOn) this._addRender({ cat: 'shadow', b }, b.bb, b.h * .4 + 1);
  }

  _building(it) {
    const rings = it.mp ? STB.joinRings(it.o) : [STB.openRing(it.g)];
    const inner = it.mp ? STB.joinRings(it.i || []) : [];
    if (!rings.length || rings[0].length < 6) return;
    const outer = rings.sort((a, b) => Math.abs(STB.polyArea(b)) - Math.abs(STB.polyArea(a)))[0];
    const area = Math.abs(STB.polyArea(outer));
    const bb = STB.bbox(outer), [cx, cy] = STB.centroid(outer);
    const kind = it.k, hsh = STB.hash(cx * 7, cy * 13);
    let h, roof = 'flat';
    const small = SMALL_KINDS.has(kind), house = HOUSE_KINDS.has(kind);
    if (it.hm) h = it.hm;
    else if (it.lv) h = it.lv * 3 + 1;
    else if (small) h = 2.6;
    else if (house) h = 5.5;
    else if (kind === 'apartments') h = 12;
    else if (kind === 'church' || kind === 'chapel') h = 13;
    else if (['retail', 'supermarket', 'commercial', 'office', 'industrial', 'train_station'].includes(kind)) h = 7;
    else if (['school', 'kindergarten', 'college', 'public', 'hospital'].includes(kind)) h = 9;
    else if (area < 30) h = 2.6;
    else if (area < 170) h = 5.5;
    else if (area < 700) h = 8;
    else h = 10;
    if (house || (kind === 'yes' && area >= 30 && area < 220) || kind === 'terrace' || kind === 'church') roof = 'pitched';
    if (kind === 'carport' || kind === 'roof') roof = 'canopy';
    const castle = /Frederiksborg Slot/.test(it.n || '');
    const historic = !!it.hi || castle;
    if (castle) h = Math.max(h, 20);
    if (kind === 'church') h = Math.max(h, 12);
    h = STB.clamp(h, 2.2, 40);
    let wall = WALLS[Math.floor(hsh * WALLS.length)];
    if (historic) wall = STB.pick(['#8e4632', '#9a5040', '#a0533c'], hsh);
    let roofCol = roof === 'pitched' ? ROOF_P[Math.floor(STB.hash(cx, cy * 3) * ROOF_P.length)] : ROOF_F[Math.floor(STB.hash(cx * 3, cy) * ROOF_F.length)];
    if (castle) { roofCol = '#5f9a84'; roof = 'pitched'; }
    else if (historic) { roofCol = STB.pick(['#4f555e', '#3a3d44', '#93412f'], hsh); roof = 'pitched'; }
    // Kipretning: langs den længste kant
    let best = 0, ang = 0;
    for (let i = 0, j = outer.length - 2; i < outer.length; j = i, i += 2) {
      const l = Math.hypot(outer[i] - outer[j], outer[i + 1] - outer[j + 1]);
      if (l > best) { best = l; ang = Math.atan2(outer[i + 1] - outer[j + 1], outer[i] - outer[j]); }
    }
    const ccw = STB.polyArea(outer) > 0;
    const b = {
      rings: [outer, ...inner], outer, inner, bb, cx, cy, h, roof, wall, roofCol, kind, name: it.n, area, ang, ccw,
      solid: roof !== 'canopy', wallsOn: roof !== 'canopy', seed: hsh, castle,
    };
    this.buildings.push(b);
    this.tallGrid.add(b, ...bb);
    if (b.solid) this.solidGrid.add({ type: 'b', b }, ...bb);
    if (it.n) this.poi.push({ name: it.n, x: cx, y: cy, k: 'building:' + kind });
  }

  _road(it) {
    const st = STB.ROAD[it.k]; if (!st) return;
    if (it.ar) { // gangareal som polygon
      const r = STB.openRing(it.g); if (r.length < 6) return;
      const a = { cat: 'area', st: { l: 9, m: st.m === 'asphalt' ? 'asphalt' : 'plaza' }, ring: r, inner: [], k: 'square' };
      a.bb = STB.bbox(r); this._addRender(a, a.bb, 1); return;
    }
    let w = st.w;
    if (it.sv === 'parking_aisle') w = 4.5; else if (it.sv === 'driveway') w = 3;
    if (it.la && +it.la >= 3) w = Math.max(w, +it.la * 3.2);
    const r = { cat: 'road', st, kind: it.k, w, pts: it.g, name: it.n, tunnel: !!it.tu, bridge: !!it.br, sv: it.sv, ow: !!it.ow };
    if (r.tunnel) return;
    this.roads.push(r);
    if (it.k === 'steps') for (let i = 0; i + 3 < it.g.length; i += 2) { const s = { ax: it.g[i], ay: it.g[i + 1], bx: it.g[i + 2], by: it.g[i + 3] }; this.stepGrid.add(s, Math.min(s.ax, s.bx) - 2, Math.min(s.ay, s.by) - 2, Math.max(s.ax, s.bx) + 2, Math.max(s.ay, s.by) + 2); }
    const bb = STB.bbox(it.g);
    this._addRender(r, bb, w / 2 + st.side + 1);
    if (r.bridge) {
      for (let i = 0; i + 3 < it.g.length; i += 2) {
        const s = { type: 'bseg', ax: it.g[i], ay: it.g[i + 1], bx: it.g[i + 2], by: it.g[i + 3], hw: w / 2 + st.side + .5 };
        this.bridgeGrid.add(s, Math.min(s.ax, s.bx) - s.hw, Math.min(s.ay, s.by) - s.hw, Math.max(s.ax, s.bx) + s.hw, Math.max(s.ay, s.by) + s.hw);
      }
    }
    // Lygtepæle langs bilveje med fortov
    if (st.car && st.side > 0) {
      let acc = STB.hash(it.g[0], it.g[1]) * 30, side = 1;
      for (let i = 0; i + 3 < it.g.length; i += 2) {
        const ax = it.g[i], ay = it.g[i + 1], bx = it.g[i + 2], by = it.g[i + 3];
        const L = Math.hypot(bx - ax, by - ay); if (L < .01) continue;
        const nx = -(by - ay) / L, ny = (bx - ax) / L;
        while (acc < L) {
          const t = acc / L, off = (w / 2 + st.side * .75) * side;
          const lx = ax + (bx - ax) * t + nx * off, ly = ay + (by - ay) * t + ny * off;
          const lamp = { x: lx, y: ly, type: 'lamp' };
          this.lamps.push(lamp); this.tallGrid.add(lamp, lx, ly, lx, ly);
          acc += 32; side = -side;
        }
        acc -= L;
      }
    }
  }

  _tree(x, y, big) {
    const t = { type: 'tree', x, y, r: (big ? 2.6 : 2.1) + STB.hash(x * 5, y * 5) * 1.2, v: Math.floor(STB.hash(x * 3, y * 9) * 3) };
    this.trees.push(t); this.tallGrid.add(t, x, y, x, y);
    this.solidGrid.add({ type: 'tree', t }, x - .5, y - .5, x + .5, y + .5);
    this._addRender({ cat: 'treeshadow', t }, [x, y, x, y], 5);
  }
  _treeRow(g) {
    let acc = 0;
    for (let i = 0; i + 3 < g.length; i += 2) {
      const L = Math.hypot(g[i + 2] - g[i], g[i + 3] - g[i + 1]);
      while (acc < L) { const t = acc / L; this._tree(g[i] + (g[i + 2] - g[i]) * t, g[i + 1] + (g[i + 3] - g[i + 1]) * t, 0); acc += 7; }
      acc -= L;
    }
  }
  _fillTrees(a) {
    const sp = a.st.trees, [x0, y0, x1, y1] = a.bb;
    if ((x1 - x0) * (y1 - y0) / (sp * sp) > 40000) return;
    for (let x = Math.floor(x0 / sp) * sp; x < x1; x += sp)
      for (let y = Math.floor(y0 / sp) * sp; y < y1; y += sp) {
        const h1 = STB.hash(x * 3.1, y * 1.7);
        if (sp > 8 && h1 > .45) continue;
        const px = x + (STB.hash(x, y * 2) - .5) * sp * .8, py = y + (STB.hash(x * 2, y) - .5) * sp * .8;
        if (!STB.pip(px, py, a.ring)) continue;
        if (a.inner.some(r => STB.pip(px, py, r))) continue;
        if (this.isBlockedStatic(px, py, 1.5)) continue;
        this._tree(px, py, sp < 8);
      }
  }
  _bikeRow(x, y, ang, n) {
    const dx = Math.cos(ang + Math.PI / 2) * .9, dy = Math.sin(ang + Math.PI / 2) * .9;
    for (let i = 0; i < n; i++) { const t = i - (n - 1) / 2; this.bikeSpots.push({ x: x + dx * t, y: y + dy * t, a: ang }); }
  }

  _graph(filter) {
    const nodes = [], idx = new Map();
    const id = (x, y) => {
      const k = Math.round(x * 10) + ',' + Math.round(y * 10);
      let i = idx.get(k);
      if (i === undefined) { i = nodes.length; nodes.push({ x, y, adj: [] }); idx.set(k, i); }
      return i;
    };
    for (const r of this.roads) {
      if (!filter(r)) continue;
      const g = r.pts;
      let prev = id(g[0], g[1]);
      for (let i = 2; i < g.length; i += 2) {
        const cur = id(g[i], g[i + 1]);
        if (cur !== prev) { nodes[prev].adj.push({ n: cur, r, f: true }); nodes[cur].adj.push({ n: prev, r, f: false }); }
        prev = cur;
      }
    }
    const grid = new STB.Grid(40);
    nodes.forEach((n, i) => { n.i = i; grid.add(n, n.x, n.y, n.x, n.y); });
    return { nodes, grid };
  }
  nearestNode(graph, x, y, maxR = 120) {
    let best = null, bd = Infinity;
    const list = graph.grid.query(x - maxR, y - maxR, x + maxR, y + maxR);
    for (const n of list) { const d = (n.x - x) ** 2 + (n.y - y) ** 2; if (d < bd && n.adj.length) { bd = d; best = n; } }
    return best;
  }

  onBridge(x, y) {
    for (const o of this.bridgeGrid.cellAt(Math.floor(x / 16), Math.floor(y / 16))) {
      if (o.type === 'bseg') { if (STB.segDist(x, y, o.ax, o.ay, o.bx, o.by).d < o.hw) return true; }
      else if (STB.pip(x, y, o.ring)) return true;
    }
    return false;
  }
  // Statisk kollision (bygninger og vand); bruges også ved opbygning
  isBlockedStatic(x, y, r = 0) {
    const list = this.solidGrid.cellAt(Math.floor(x / 16), Math.floor(y / 16));
    for (const o of list) {
      if (o.type === 'b') {
        const b = o.b;
        if (x < b.bb[0] - r || x > b.bb[2] + r || y < b.bb[1] - r || y > b.bb[3] + r) continue;
        if (STB.pip(x, y, b.outer) && !b.inner.some(ir => STB.pip(x, y, ir))) return true;
      } else if (o.type === 'water') {
        const a = o.a;
        if (x < a.bb[0] || x > a.bb[2] || y < a.bb[1] || y > a.bb[3]) continue;
        if (STB.pip(x, y, a.ring) && !a.inner.some(ir => STB.pip(x, y, ir)) && !this.onBridge(x, y)) return true;
      }
    }
    return false;
  }
  // Kollision for en cirkel: tjekker centrum og 8 punkter på kanten, samt træstammer
  blocked(x, y, r) {
    if (x < 0 || y < 0 || x > this.W || y > this.H) return true;
    if (this.isBlockedStatic(x, y)) return true;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      if (this.isBlockedStatic(x + Math.cos(a) * r, y + Math.sin(a) * r)) return true;
    }
    for (const o of this.solidGrid.cellAt(Math.floor(x / 16), Math.floor(y / 16))) {
      if (o.type === 'tree' && Math.hypot(o.t.x - x, o.t.y - y) < r + .45) return true;
      if (o.type === 'bench' && !this.ignoreLow && Math.hypot(o.b.x - x, o.b.y - y) < r + .55) return true;
    }
    return false;
  }
  inWater(x, y) {
    for (const o of this.solidGrid.cellAt(Math.floor(x / 16), Math.floor(y / 16)))
      if (o.type === 'water' && STB.pip(x, y, o.a.ring) && !this.onBridge(x, y)) return true;
    return false;
  }
  // Find nærmeste fri plads (fx til spawn)
  freeSpot(x, y, r = .6) {
    if (!this.blocked(x, y, r)) return [x, y];
    for (let rad = 1; rad < 60; rad += 1)
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8, px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
        if (!this.blocked(px, py, r)) return [px, py];
      }
    return [x, y];
  }
  findPoi(re) { return this.poi.find(p => re.test(p.name)); }
};
