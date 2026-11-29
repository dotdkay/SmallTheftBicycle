'use strict';
// Lydeffekter og radiokanaler, alt syntetiseret med Web Audio.
STB.RADIO = [
  { name: 'KÆDE FM', sub: 'Chiptune-rock for cykeltyve', bpm: 150, root: 45, scale: [0, 3, 5, 7, 10], lead: 'square', bass: 'sawtooth', drums: 'rock' },
  { name: 'RADIO HILLERØD 90', sub: 'Techno fra slottets kælder', bpm: 132, root: 41, scale: [0, 2, 3, 7, 8], lead: 'sawtooth', bass: 'square', drums: 'four' },
  { name: 'SLOTSSØ LO-FI', sub: 'Rolige beats til natligt tyveri', bpm: 84, root: 48, scale: [0, 4, 7, 9, 11], lead: 'triangle', bass: 'sine', drums: 'lofi' },
];
STB.Audio = class {
  constructor() { this.ctx = null; this.radioOn = true; this.channel = 0; this.step = 0; this.nextT = 0; this.vol = .5; }
  init() {
    if (this.ctx) return;
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.vol; this.master.connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = 0; this.music.connect(this.master);
    this.sfx = c.createGain(); this.sfx.gain.value = .8; this.sfx.connect(this.master);
    const len = c.sampleRate; this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.rain = c.createBufferSource(); this.rain.buffer = this.noiseBuf; this.rain.loop = true;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500;
    this.rainGain = c.createGain(); this.rainGain.gain.value = 0;
    this.rain.connect(f); f.connect(this.rainGain); this.rainGain.connect(this.master); this.rain.start();
    this.makePattern();
  }
  start() { this.init(); if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  pause() { if (this.ctx) this.ctx.suspend(); }
  makePattern() {
    const r = STB.rng(this.channel * 99 + 7), ch = STB.RADIO[this.channel];
    this.melody = Array.from({ length: 32 }, (_, i) => (i % 2 === 0 || r() < .3) && r() < .75 ? ch.scale[Math.floor(r() * ch.scale.length)] + (r() < .25 ? 12 : 0) : null);
    this.bassline = Array.from({ length: 4 }, () => [0, 5, 7, 3, 8][Math.floor(r() * 5)]);
  }
  nextChannel(G) {
    this.channel = (this.channel + 1) % (STB.RADIO.length + 1);
    if (this.channel === STB.RADIO.length) { G.showFlash('RADIO SLUKKET', null, '#aaa'); this.radioOn = false; return; }
    this.radioOn = true; this.makePattern(); this.step = 0;
    const ch = STB.RADIO[this.channel]; G.showFlash(ch.name, ch.sub, '#ff7ec0');
  }
  update(G, dt) {
    if (!this.ctx) return;
    const c = this.ctx, onBike = G.player.mode === 'bike' && this.radioOn && this.channel < STB.RADIO.length;
    this.music.gain.setTargetAtTime(onBike ? .64 * STB.settings.music : 0, c.currentTime, .4); this.sfx.gain.value = STB.settings.sfx;
    this.rainGain.gain.setTargetAtTime(G.env.rain * .06, c.currentTime, .5);
    if (!onBike && this.music.gain.value < .01) return;
    const ch = STB.RADIO[Math.min(this.channel, STB.RADIO.length - 1)], spb = 60 / ch.bpm / 4;
    if (this.nextT < c.currentTime) this.nextT = c.currentTime + .05;
    while (this.nextT < c.currentTime + .15) { this.playStep(ch, this.step, this.nextT, spb); this.step = (this.step + 1) % 64; this.nextT += spb; }
  }
  midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  tone(type, freq, t, dur, vol, dest, slide) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + dur + .02);
  }
  noise(t, dur, vol, freq, dest, type = 'bandpass') {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.sfx); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  }
  playStep(ch, s, t, spb) {
    const m = this.music, i = s % 16, bar = Math.floor(s / 16) % 4;
    // trommer
    if (ch.drums === 'four') { if (i % 4 === 0) this.tone('sine', 120, t, .18, .9, m, 40); if (i % 4 === 2) this.noise(t, .05, .25, 8000, m, 'highpass'); }
    else if (ch.drums === 'rock') { if (i === 0 || i === 8 || i === 10) this.tone('sine', 110, t, .16, .9, m, 40); if (i === 4 || i === 12) this.noise(t, .12, .5, 1800, m); if (i % 2 === 0) this.noise(t, .03, .15, 9000, m, 'highpass'); }
    else { if (i === 0 || i === 7) this.tone('sine', 90, t, .22, .7, m, 40); if (i === 8) this.noise(t, .15, .25, 1200, m); if (i % 4 === 2) this.noise(t, .04, .08, 7000, m, 'highpass'); }
    // bas
    if (i % 4 === 0) this.tone(ch.bass, this.midi(ch.root - 12 + this.bassline[bar]), t, spb * 3.5, .22, m);
    // melodi
    const n = this.melody[s % 32];
    if (n !== null && (ch.drums !== 'lofi' || i % 2 === 0)) this.tone(ch.lead, this.midi(ch.root + 12 + n + this.bassline[bar]), t, spb * (ch.drums === 'lofi' ? 3 : 1.6), ch.lead === 'square' ? .07 : .1, m);
  }
  // ---- effekter ----
  now() { return this.ctx ? this.ctx.currentTime : 0; }
  bell() { if (!this.ctx) return; const t = this.now(); this.tone('sine', 2100, t, .5, .25); this.tone('sine', 2100, t + .12, .5, .2); }
  lock(tool) { if (!this.ctx) return; const t = this.now(); tool ? this.tone('square', 900, t, .06, .1, null, 300) : this.noise(t, .08, .35, 3000); }
  swing() { if (!this.ctx) return; this.noise(this.now(), .12, .2, 1500); }
  punch() { if (!this.ctx) return; const t = this.now(); this.tone('sine', 160, t, .15, .6, null, 60); this.noise(t, .08, .4, 900); }
  thud() { if (!this.ctx) return; const t = this.now(); this.tone('sine', 90, t, .25, .7, null, 40); this.noise(t, .15, .4, 400); }
  cash() { if (!this.ctx) return; const t = this.now(); [988, 1319, 1568].forEach((f, i) => this.tone('square', f, t + i * .07, .18, .08)); }
  sms() { if (!this.ctx) return; const t = this.now(); this.tone('square', 1760, t, .07, .07); this.tone('square', 1760, t + .1, .07, .07); this.tone('square', 2349, t + .2, .12, .07); }
  pickup() { if (!this.ctx) return; const t = this.now(); [784, 988, 1175, 1568].forEach((f, i) => this.tone('triangle', f, t + i * .06, .15, .15)); }
  siren() { if (!this.ctx) return; const t = this.now(); for (let i = 0; i < 3; i++) { this.tone('sawtooth', 700, t + i * .5, .25, .06, null, 950); this.tone('sawtooth', 950, t + i * .5 + .25, .25, .06, null, 700); } }
  honk() { if (!this.ctx) return; const t = this.now(); this.tone('square', 330, t, .3, .08); this.tone('square', 415, t, .3, .06); }
  shot(hostile) { if (!this.ctx) return; const t = this.now(); this.noise(t, .12, hostile ? .35 : .6, 1200); this.tone('square', hostile ? 180 : 240, t, .08, .15, null, 60); }
  whoosh() { if (!this.ctx) return; const t = this.now(); this.noise(t, .8, .5, 500, null, 'lowpass'); }
  hop(big) { if (!this.ctx) return; const t = this.now(); this.tone('square', big ? 220 : 300, t, big ? .25 : .15, .08, null, big ? 660 : 600); }
  land() { if (!this.ctx) return; const t = this.now(); this.noise(t, .08, .25, 500); this.tone('sine', 110, t, .1, .25, null, 60); }
  trick() { if (!this.ctx) return; const t = this.now(); [784, 1047, 1319].forEach((f, i) => this.tone('triangle', f, t + i * .05, .12, .09)); }
  skid() { if (!this.ctx) return; this.noise(this.now(), .18, .12, 2400); }
  blip(pitch, n) { if (!this.ctx) return; const t = this.now(); for (let i = 0; i < n; i++) this.tone('square', 300 * pitch * (1 + (Math.random() - .5) * .35), t + i * .07, .05, .035); }
  trainPass() { if (!this.ctx) return; const t = this.now(); for (let i = 0; i < 8; i++) this.noise(t + i * .3, .15, .12, 500); this.tone('triangle', 880, t, .2, .05); this.tone('triangle', 660, t + .25, .3, .05); }
  train() { if (!this.ctx) return; const t = this.now(); this.tone('triangle', 660, t, .35, .15); this.tone('triangle', 523, t + .35, .5, .15); for (let i = 0; i < 6; i++) this.noise(t + .9 + i * .35, .12, .3, 600); }
};
