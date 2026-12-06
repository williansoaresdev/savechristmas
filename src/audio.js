// Fully synthesized audio (Web Audio API): suspense music + sound effects. No audio files.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.intensity = 0;
    this.targetIntensity = 0;
    this.musicOn = false;
    this.boss = false;
    this.nextBeat = 0;
    this.beatN = 0;
  }

  init() {
    if (this.ctx) { this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(ctx.destination);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0.55;
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = 0.9;
    // reverb
    this.reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
    }
    this.reverb.buffer = ir;
    this.revGain = ctx.createGain(); this.revGain.gain.value = 0.45;
    this.reverb.connect(this.revGain); this.revGain.connect(this.master);
    this.musicBus.connect(this.master); this.sfxBus.connect(this.master);
    this.musicBus.connect(this.reverb);
    this.sfxBus.connect(this.reverb);
    // noise buffer
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    this.buildMusic();
    this.resume();
    this.timer = setInterval(() => this.tick(), 80);
  }

  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05);
  }

  // ---------- helpers ----------
  tone(freq, dur, type = 'sine', vol = 0.2, o = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t0 = c.currentTime + (o.delay || 0);
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.slide), t0 + dur);
    if (o.detune) osc.detune.value = o.detune;
    const a = o.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = osc;
    if (o.filter) {
      const f = c.createBiquadFilter(); f.type = o.filter; f.frequency.value = o.fFreq || 1200; f.Q.value = o.q || 1;
      osc.connect(f); node = f;
    }
    node.connect(g); g.connect(o.bus || this.sfxBus);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noise(dur, ftype, f0, f1, vol = 0.2, o = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t0 = c.currentTime + (o.delay || 0);
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = ftype; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    const g = c.createGain(); const a = o.attack ?? 0.01;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(o.bus || this.sfxBus);
    src.start(t0, Math.random()); src.stop(t0 + dur + 0.05);
  }

  // ---------- music ----------
  buildMusic() {
    const c = this.ctx, mb = this.musicBus;
    this.mGain = c.createGain(); this.mGain.gain.value = 0; this.mGain.connect(mb);
    // drone
    this.droneF = c.createBiquadFilter(); this.droneF.type = 'lowpass'; this.droneF.frequency.value = 160; this.droneF.Q.value = 3;
    this.droneG = c.createGain(); this.droneG.gain.value = 0.32;
    this.droneF.connect(this.droneG); this.droneG.connect(this.mGain);
    [[55, 'sawtooth', 0], [55, 'sawtooth', 9], [27.5, 'sine', 0], [82.4, 'triangle', -6]].forEach(([f, ty, d]) => {
      const o = c.createOscillator(); o.type = ty; o.frequency.value = f; o.detune.value = d; o.connect(this.droneF); o.start();
    });
    const lfo = c.createOscillator(); lfo.frequency.value = 0.07;
    const lg = c.createGain(); lg.gain.value = 90; lfo.connect(lg); lg.connect(this.droneF.frequency); lfo.start();
    // dissonant pad
    this.padG = c.createGain(); this.padG.gain.value = 0.0; this.padG.connect(this.mGain);
    const padF = c.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = 900; padF.connect(this.padG);
    [110, 116.54, 164.81, 233.08].forEach((f, i) => {
      const o = c.createOscillator(); o.type = i % 2 ? 'triangle' : 'sawtooth'; o.frequency.value = f; o.detune.value = i * 5 - 8;
      const g = c.createGain(); g.gain.value = 0.18; o.connect(g); g.connect(padF); o.start();
      const l = c.createOscillator(); l.frequency.value = 0.05 + i * 0.03;
      const lgn = c.createGain(); lgn.gain.value = 0.08; l.connect(lgn); lgn.connect(g.gain); l.start();
    });
    // eerie high tone
    this.eerieG = c.createGain(); this.eerieG.gain.value = 0; this.eerieG.connect(this.mGain);
    const eo = c.createOscillator(); eo.type = 'sine'; eo.frequency.value = 932; eo.connect(this.eerieG); eo.start();
    const ev = c.createOscillator(); ev.frequency.value = 5; const evg = c.createGain(); evg.gain.value = 8; ev.connect(evg); evg.connect(eo.frequency); ev.start();
    // choir (boss) - formant filtered saws
    this.choirG = c.createGain(); this.choirG.gain.value = 0; this.choirG.connect(this.mGain);
    [[220, 0], [277.2, 6], [329.6, -6], [165, 3]].forEach(([f, d]) => {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d;
      const f1 = c.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 700; f1.Q.value = 6;
      const f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1150; f2.Q.value = 8;
      const g = c.createGain(); g.gain.value = 0.5;
      o.connect(f1); o.connect(f2); f1.connect(g); f2.connect(g); g.connect(this.choirG); o.start();
    });
  }

  startMusic() {
    if (!this.ctx) return;
    this.musicOn = true;
    this.mGain.gain.setTargetAtTime(1, this.ctx.currentTime, 1.2);
    this.nextBeat = this.ctx.currentTime + 0.3;
  }
  stopMusic(fade = 0.6) {
    if (!this.ctx) return;
    this.musicOn = false;
    this.mGain.gain.setTargetAtTime(0, this.ctx.currentTime, fade);
  }
  setIntensity(x, boss = false) { this.targetIntensity = x; this.boss = boss; }

  tick() {
    if (!this.ctx || !this.musicOn) return;
    const c = this.ctx, now = c.currentTime;
    this.intensity += (this.targetIntensity - this.intensity) * 0.04;
    const I = this.intensity;
    this.droneF.frequency.setTargetAtTime(150 + I * 700, now, 0.3);
    this.droneG.gain.setTargetAtTime(0.3 + I * 0.25, now, 0.3);
    this.padG.gain.setTargetAtTime(0.02 + I * 0.16, now, 0.5);
    this.eerieG.gain.setTargetAtTime(0.012 + I * 0.03, now, 0.5);
    this.choirG.gain.setTargetAtTime(this.boss ? 0.09 : 0, now, 1.0);
    // rhythmic heartbeat / timpani
    const period = 2.2 - I * 1.55;
    while (this.nextBeat < now + 0.25) {
      const t0 = this.nextBeat;
      this.thump(t0, 0.55 + I * 0.4);
      if (I > 0.08) this.thump(t0 + period * 0.22, 0.3 + I * 0.3);
      if (I > 0.35 && this.beatN % 2 === 0) this.perc(t0 + period * 0.5, I);
      if (I > 0.6 && this.beatN % 4 === 0) this.brass(t0, I);
      if (I > 0.85 && this.beatN % 2 === 1) this.perc(t0 + period * 0.75, I);
      this.nextBeat += period; this.beatN++;
    }
  }

  thump(t0, v) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(95, t0); o.frequency.exponentialRampToValueAtTime(38, t0 + 0.25);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v * 0.9, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
    o.connect(g); g.connect(this.musicBus); o.start(t0); o.stop(t0 + 0.55);
  }
  perc(t0, I) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 1.2;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.12 + I * 0.1, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
    s.connect(f); f.connect(g); g.connect(this.musicBus); s.start(t0, Math.random()); s.stop(t0 + 0.2);
  }
  brass(t0, I) {
    const c = this.ctx;
    [55, 65.4, 82.4].forEach((fr, i) => {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr * (this.boss ? 2 : 1);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(200, t0); f.frequency.exponentialRampToValueAtTime(1400, t0 + 0.25); f.frequency.exponentialRampToValueAtTime(250, t0 + 1.2);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.14 * I, t0 + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.3);
      o.connect(f); f.connect(g); g.connect(this.musicBus); o.start(t0); o.stop(t0 + 1.4);
    });
  }

  // ---------- sound effects ----------
  play(name, p) {
    if (!this.ctx) return;
    const f = this['s_' + name];
    if (f) f.call(this, p);
  }
  s_click() { this.tone(660, 0.08, 'triangle', 0.12); this.tone(990, 0.1, 'sine', 0.06, { delay: 0.03 }); }
  s_select() { this.tone(440, 0.15, 'triangle', 0.1); this.tone(660, 0.2, 'sine', 0.08, { delay: 0.05 }); }
  s_confirm() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.1, { delay: i * 0.08 })); }
  s_whoosh() { this.noise(1.2, 'bandpass', 200, 2600, 0.22, { attack: 0.5, q: 0.8 }); this.noise(1.2, 'lowpass', 2000, 120, 0.2, { attack: 0.5 }); }
  s_angel() {
    [523.25, 659.25, 783.99, 987.77, 1318.5].forEach((f, i) => {
      this.tone(f, 4.2, 'sine', 0.07, { attack: 1.2 + i * 0.15, delay: i * 0.25, bus: this.sfxBus });
      this.tone(f * 2.003, 3.8, 'sine', 0.025, { attack: 1.5, delay: i * 0.25 });
    });
    for (let i = 0; i < 9; i++) this.tone(1800 + Math.random() * 2400, 0.5, 'sine', 0.025, { delay: 0.6 + i * 0.3 });
  }
  s_bless() {
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 4.5, 'sine', 0.08, { attack: 0.8, delay: i * 0.18 }));
    for (let i = 0; i < 12; i++) this.tone(2000 + Math.random() * 3000, 0.4, 'sine', 0.02, { delay: 0.3 + i * 0.25 });
  }
  s_swing() { this.noise(0.18, 'bandpass', 900, 3200, 0.22, { attack: 0.03, q: 1.5 }); this.tone(300, 0.12, 'sawtooth', 0.03, { slide: 700 }); }
  s_hit() { this.noise(0.12, 'bandpass', 2400, 900, 0.3, { q: 2 }); this.tone(1900, 0.07, 'square', 0.05, { slide: 800 }); this.tone(120, 0.12, 'sine', 0.3, { slide: 55 }); }
  s_clang() { this.tone(1200, 0.4, 'square', 0.05, { slide: 1180, filter: 'bandpass', fFreq: 1800, q: 4 }); this.noise(0.1, 'highpass', 3000, 5000, 0.18); }
  s_die() { this.noise(0.9, 'bandpass', 2500, 300, 0.24, { attack: 0.08, q: 0.7 }); this.tone(140, 0.6, 'sine', 0.12, { slide: 40 }); }
  s_hurt() { this.tone(160, 0.25, 'sawtooth', 0.22, { slide: 55, filter: 'lowpass', fFreq: 600 }); this.noise(0.15, 'lowpass', 900, 200, 0.3); }
  s_dash() { this.noise(0.28, 'bandpass', 600, 2800, 0.2, { attack: 0.06, q: 0.6 }); }
  s_gold() {
    this.noise(0.5, 'lowpass', 3000, 200, 0.4); this.tone(80, 0.7, 'sine', 0.4, { slide: 30 });
    [880, 1318, 1760, 2093, 2637].forEach((f, i) => { this.tone(f, 1.0, 'sine', 0.09, { delay: i * 0.03 }); this.tone(f * 2.76, 0.4, 'sine', 0.04, { delay: i * 0.03 }); });
    for (let i = 0; i < 12; i++) this.tone(2400 + Math.random() * 2200, 0.15, 'triangle', 0.04, { delay: 0.05 + Math.random() * 0.5 });
  }
  s_incense() {
    this.noise(2.2, 'bandpass', 400, 1400, 0.28, { attack: 0.7, q: 0.6 });
    this.noise(2.2, 'highpass', 2500, 5000, 0.08, { attack: 0.9 });
    this.tone(196, 2.4, 'sine', 0.12, { attack: 0.6 }); this.tone(294, 2.4, 'sine', 0.07, { attack: 0.8 });
    this.tone(1760, 0.6, 'sine', 0.05, { delay: 0.1 }); this.tone(2349, 0.8, 'sine', 0.04, { delay: 0.2 });
  }
  s_myrrh() {
    [392, 494, 587, 784, 988, 1175].forEach((f, i) => this.tone(f, 0.7, 'triangle', 0.09, { delay: i * 0.05 }));
    this.tone(220, 0.55, 'sawtooth', 0.12, { slide: 1800, filter: 'lowpass', fFreq: 3000, delay: 0.2 });
    this.noise(0.5, 'highpass', 1500, 6000, 0.18, { delay: 0.2 });
  }
  s_horse() { for (let i = 0; i < 6; i++) { this.noise(0.08, 'lowpass', 500, 150, 0.2, { delay: i * 0.14 }); this.noise(0.06, 'lowpass', 400, 120, 0.16, { delay: i * 0.14 + 0.06 }); } }
  s_cavalry() {
    for (let i = 0; i < 22; i++) { this.noise(0.1, 'lowpass', 450, 120, 0.2, { delay: i * 0.075 + Math.random() * 0.02 }); }
    for (let i = 0; i < 6; i++) this.s_clangAt(0.4 + i * 0.35 + Math.random() * 0.2);
    this.tone(230, 1.4, 'sawtooth', 0.06, { slide: 460, filter: 'lowpass', fFreq: 900, attack: 0.8, delay: 0.6 });
  }
  s_clangAt(d) { this.tone(1500 + Math.random() * 1500, 0.3, 'square', 0.04, { delay: d, filter: 'bandpass', fFreq: 2400, q: 5 }); this.noise(0.08, 'highpass', 3500, 6000, 0.12, { delay: d }); }
  s_chariot() { this.noise(0.6, 'lowpass', 300, 90, 0.35, { attack: 0.2 }); this.tone(70, 0.6, 'sawtooth', 0.1, { filter: 'lowpass', fFreq: 300 }); }
  s_levelup() { [392, 494, 587, 784].forEach((f, i) => { this.tone(f, 0.6, 'triangle', 0.13, { delay: i * 0.1 }); this.tone(f / 2, 0.8, 'sine', 0.1, { delay: i * 0.1 }); }); }
  s_boss() {
    this.tone(90, 2.2, 'sawtooth', 0.35, { slide: 40, filter: 'lowpass', fFreq: 600, attack: 0.1 });
    this.tone(95, 2.2, 'square', 0.12, { slide: 35, filter: 'lowpass', fFreq: 400, attack: 0.1 });
    this.noise(1.6, 'lowpass', 800, 100, 0.35, { attack: 0.1 });
    for (let i = 0; i < 4; i++) this.thump(this.ctx.currentTime + i * 0.35, 0.9);
  }
  s_slam() { this.noise(0.8, 'lowpass', 1200, 60, 0.6); this.tone(70, 0.9, 'sine', 0.6, { slide: 25 }); }
  s_warn() { this.tone(300, 0.7, 'sawtooth', 0.08, { slide: 600, filter: 'lowpass', fFreq: 900, attack: 0.5 }); }
  s_fail() { [440, 415.3, 392, 349.2].forEach((f, i) => this.tone(f, 1.2, 'sawtooth', 0.09, { delay: i * 0.35, filter: 'lowpass', fFreq: 900 })); this.tone(55, 2.2, 'sine', 0.3); }
  s_victory() {
    const ch = [[392, 494, 587], [440, 523, 659], [523, 659, 784], [523, 659, 784, 1046]];
    ch.forEach((cc, i) => cc.forEach((f) => { this.tone(f, i === 3 ? 3 : 0.7, 'triangle', 0.09, { delay: i * 0.55, attack: 0.04 }); this.tone(f / 2, i === 3 ? 3 : 0.7, 'sine', 0.08, { delay: i * 0.55 }); }));
  }
  s_coin() { this.tone(1900, 0.15, 'triangle', 0.05, { slide: 2600 }); }
  s_heal() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.08, { delay: i * 0.07 })); }
}
