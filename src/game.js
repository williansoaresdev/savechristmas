import * as S from './sprites.js';
import { buildWorld, MW, MH, MANGER, PLAYER_START, STABLE } from './world.js';
import { silhouette, pixelsOf, Px, mix } from './pixel.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const dirOf = (a) => (Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) ? (Math.cos(a) > 0 ? 'r' : 'l') : (Math.sin(a) > 0 ? 'd' : 'u'));
const DUST = ['#e8c88a', '#d4a868', '#f2dca8', '#c49458'];

export const MAGI = {
  melchior: { dmg: 1.3, speed: 63, cd: 0.42, hp: 140, leech: 0, power: 'gold', pcd: 9, color: '#ffcf4a' },
  gaspar: { dmg: 1.0, speed: 80, cd: 0.27, hp: 100, leech: 0, power: 'incense', pcd: 8, color: '#e7d6ff' },
  balthazar: { dmg: 1.0, speed: 70, cd: 0.38, hp: 120, leech: 3, power: 'myrrh', pcd: 10, color: '#7fd0ff' },
};
export const HP_PER_HEART = 20;

const LEVELS = [
  { s: 6, h: 0, c: 0, max: 4, iv: 2.5 },
  { s: 7, h: 2, c: 0, max: 5, iv: 2.4 },
  { s: 8, h: 3, c: 1, max: 6, iv: 2.1 },
  { s: 10, h: 4, c: 2, max: 7, iv: 1.9 },
  { boss: true },
];
export const LEVEL_COUNT = LEVELS.length;
const TYPES = {
  soldier: { hp: 55, speed: 46, r: 5, dmg: 9 },
  horse: { hp: 90, speed: 85, r: 8, dmg: 16 },
  chariot: { hp: 210, speed: 100, r: 13, dmg: 26 },
  herod: { hp: 850, speed: 34, r: 14, dmg: 24 },
};
const HORSE_COLORS = [['#6b4423', '#2a1a10'], ['#3a2a22', '#14100c'], ['#8a7a64', '#3a3228'], ['#2a2a2e', '#101012']];

export class Game {
  constructor({ canvas, sound, ui, touch }) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.sound = sound; this.ui = ui; this.isTouch = touch;
    this.world = null; this.state = 'idle'; this.paused = false; this.time = 0;
    this.enemies = []; this.clouds = []; this.queue = []; this.parts = []; this.fx = [];
    this.keys = new Set(); this.mouse = { x: 0, y: 0, active: 0, down: false };
    this.touchIn = { x: 0, y: 0, attack: false, power: false, dash: false };
    this.player = null; this.level = 0; this.shake = 0; this.slow = 0; this.hudT = 0; this.magusId = 'melchior';
    this.cam = { x: 0, y: 0 }; this.vw = 384; this.vh = 216; this.scale = 4; this.boss = null;
    this.bindInput(); this.resize();
  }

  ensureWorld() { if (!this.world) this.world = buildWorld(); }

  resize() {
    const sw = innerWidth, sh = innerHeight;
    let s = Math.max(1, Math.min(8, Math.floor(Math.min(sw / 256, sh / 192))));
    if (sh > sw) s = Math.max(s, Math.ceil(sw / 240));
    while (sw / s > 480 && sh / (s + 1) >= 150) s++;
    this.scale = s; this.vw = Math.ceil(sw / s); this.vh = Math.ceil(sh / s);
    this.canvas.width = this.vw; this.canvas.height = this.vh;
    this.canvas.style.width = this.vw * s + 'px'; this.canvas.style.height = this.vh * s + 'px';
    this.ctx.imageSmoothingEnabled = false;
    // vignette overlay
    const v = new Px(this.vw, this.vh);
    const bands = [[0.55, 0.08], [0.7, 0.14], [0.82, 0.22], [0.92, 0.3]];
    for (const [t, a] of bands) { v.x.fillStyle = `rgba(30,10,40,${a})`; const mx = this.vw * (1 - t) / 2 * 0.0, my = 0; void mx; void my; }
    const id = v.x.createImageData(this.vw, this.vh), d = id.data;
    for (let y = 0; y < this.vh; y++) for (let x = 0; x < this.vw; x++) {
      const dx = (x / this.vw - 0.5) * 2, dy = (y / this.vh - 0.5) * 2, r = Math.sqrt(dx * dx * 0.8 + dy * dy * 0.9), th = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(y & 3) * 4 + (x & 3)] / 16;
      const k = Math.floor(clamp((r - 0.55) * 4.2, 0, 3) + th);
      if (k > 0) { const i = (y * this.vw + x) * 4; d[i] = 24; d[i + 1] = 8; d[i + 2] = 40; d[i + 3] = k * 38; }
    }
    v.x.putImageData(id, 0, 0); this.vignette = v.c;
  }

  bindInput() {
    window.addEventListener('keydown', (e) => {
      if (this.state === 'idle') return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(k);
      if (k === 'k' || k === 'e') this.wantPower = true;
      if (k === ' ' || k === 'shift') this.wantDash = true;
      if (k === 'escape' || k === 'p') this.ui.togglePause && this.ui.togglePause();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; });
    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = this.canvas.getBoundingClientRect(); this.mouse.x = (e.clientX - r.left) / this.scale; this.mouse.y = (e.clientY - r.top) / this.scale; this.mouse.active = 4;
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || this.state === 'idle') return;
      const r = this.canvas.getBoundingClientRect(); this.mouse.x = (e.clientX - r.left) / this.scale; this.mouse.y = (e.clientY - r.top) / this.scale; this.mouse.active = 4;
      if (e.button === 0) this.mouse.down = true; else if (e.button === 2) this.wantPower = true;
    });
    window.addEventListener('pointerup', (e) => { if (e.button === 0) this.mouse.down = false; });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('resize', () => this.resize());
  }

  // ---------------- lifecycle ----------------
  reset() {
    this.enemies.length = 0; this.clouds.length = 0; this.queue.length = 0; this.parts.length = 0; this.fx.length = 0;
    this.player = null; this.boss = null; this.slow = 0; this.shake = 0; this.paused = false; this.keys.clear(); this.mouse.down = false; this.failShown = false; this.winShown = false;
  }
  stop() { this.reset(); this.state = 'idle'; }

  makePlayer(id) {
    const st = MAGI[id];
    this.player = { id, st, frames: S.human(id), x: PLAYER_START.x, y: PLAYER_START.y, kx: 0, ky: 0, vx: 0, vy: 0, ang: -Math.PI / 2, dir: 'u', hp: st.hp, maxHp: st.hp, atkCd: 0, swing: null, dashT: 0, dashCd: 0, dax: 0, day: 0, powerCd: 0, shield: 0, invuln: 0, hurt: 0, dead: 0, r: 5, anim: 0, moving: false, visible: true };
  }

  playIntro(id, done) {
    this.ensureWorld(); this.reset(); this.magusId = id; this.makePlayer(id); this.player.visible = false;
    this.state = 'cine'; this.cine = { t: 0, s1: false, s2: false, popped: false, done }; this.level = 0; this.sound.setIntensity(0.1);
    this.cam.x = MANGER.x - this.vw / 2; this.cam.y = MANGER.y - this.vh / 2 - 10;
  }

  updateCine(dt) {
    const c = this.cine; c.t += dt; const t = c.t, p = this.player;
    const fromY = MANGER.y - this.vh / 2 - 6, toY = PLAYER_START.y - this.vh / 2;
    const k = ease(clamp((t - 9.6) / 3.8, 0, 1));
    this.cam.x = MANGER.x - this.vw / 2; this.cam.y = lerp(fromY, toY, k);
    if (t > 7) { const m = Math.min(1, (t - 7) / 3); this.shake = 0.5 * m * (t < 10 ? 1 : 0); }
    if (!c.s1 && t > 0.8) { c.s1 = true; this.ui.caption(2); }
    if (!c.s2 && t > 7) { c.s2 = true; this.ui.caption(3); this.sound.play('cavalry'); this.sound.setIntensity(0.35); }
    if (t > 11.6 && !c.popped) {
      c.popped = true; this.ui.caption(0); p.visible = true; this.sound.play('confirm');
      for (let i = 0; i < 40; i++) this.spark(p.x + rnd(-8, 8), p.y + rnd(-6, 4), rnd(8, 30), '#ffe9a0');
    }
    if (t > 14.2) { const d = c.done; this.cine = null; this.beginLevel(0); d && d(); }
  }

  restart() { const id = this.magusId; this.reset(); this.makePlayer(id); this.beginLevel(this.level); }

  beginLevel(n) {
    this.level = n; const p = this.player; p.visible = true; p.x = PLAYER_START.x; p.y = PLAYER_START.y; p.kx = p.ky = 0; p.invuln = 1;
    p.hp = Math.min(p.maxHp, n === 0 ? p.maxHp : p.hp + p.maxHp * 0.6); p.powerCd = 0;
    this.enemies.length = 0; this.boss = null; this.fx.length = 0;
    const L = LEVELS[n];
    this.sound.setIntensity(L.boss ? 1 : 0.22 + n * 0.17, !!L.boss);
    if (L.boss) { this.state = 'intro'; this.ui.bossIntro(() => this.startBoss()); return; }
    const q = [];
    for (let i = 0; i < L.s; i++) q.push('soldier'); for (let i = 0; i < L.h; i++) q.push('horse'); for (let i = 0; i < L.c; i++) q.push('chariot');
    q.sort((a, b) => (a === 'soldier' ? 0 : 1) - (b === 'soldier' ? 0 : 1));
    const head = q.slice(0, 2), rest = q.slice(2).sort(() => Math.random() - 0.5);
    this.queue = [...head, ...rest]; this.spawnT = 1.4; this.maxAlive = L.max; this.interval = L.iv;
    this.state = 'play'; this.ui.banner(n + 1); this.sound.play('levelup');
  }

  startBoss() {
    this.state = 'play'; this.maxAlive = 99; this.queue = []; this.spawnT = 99;
    this.sound.play('boss'); this.shake = 1;
    const e = this.spawnEnemy('herod', MW / 2, Math.max(60, this.player.y - this.vh / 2 - 70)); e.state = 'enter'; this.boss = e;
    this.ui.banner(0, true);
  }

  // ---------------- enemies ----------------
  spawnEnemy(type, x, y) {
    const T = TYPES[type], lv = this.level;
    const e = {
      type, x, y, r: T.r, hp: T.hp * (type === 'herod' ? 1 : 1 + lv * 0.08), maxHp: 0, speed: T.speed * (type === 'herod' ? 1 : 1 + lv * 0.025) * rnd(0.92, 1.08),
      dmg: T.dmg + lv * (type === 'soldier' ? 0.5 : 1), state: type === 'soldier' ? 'chase' : 'approach', stateT: 0, cd: rnd(0.2, 1), ang: Math.PI / 2, dir: 'd', kx: 0, ky: 0, stun: 0, slow: 0, flash: 0, dying: 0, anim: Math.random() * 4, hitDone: false, special: 5, phaseN: 0, dx: 0, dy: 1, speedNow: 0,
    };
    e.maxHp = e.hp;
    if (type === 'soldier') { e.frames = S.human('soldier'); e.scale = 1; }
    else if (type === 'horse') { const hc = HORSE_COLORS[Math.floor(Math.random() * 4)]; e.frames = S.horsemanFrames(hc[0], hc[1]); e.scale = 1; }
    else if (type === 'chariot') { e.frames = S.chariotFrames(); e.scale = 1; }
    else { e.frames = S.human('herod'); e.scale = 2; }
    this.enemies.push(e);
    if (type === 'horse') this.sound.play('horse'); else if (type === 'chariot') this.sound.play('chariot');
    return e;
  }
  alive() { let n = 0; for (const e of this.enemies) if (!e.dying) n++; return n; }

  dmgEnemy(e, dmg, kb, fx, fy, stun = 0.25) {
    if (e.dying) return;
    e.hp -= dmg; e.flash = 0.1;
    const boss = e.type === 'herod';
    if (!boss && kb > 0) { let dx = e.x - fx, dy = e.y - fy; const l = Math.hypot(dx, dy) || 1; const k = kb * (e.type === 'soldier' ? 1 : 0.35); e.kx += (dx / l) * k; e.ky += (dy / l) * k; }
    if (!boss && e.type === 'soldier') { e.stun = Math.max(e.stun, stun); if (e.state === 'wind') e.state = 'chase'; }
    for (let i = 0; i < 6; i++) this.spark(e.x, e.y - 8, rnd(10, 30), i % 2 ? '#ffffff' : '#ffe08a');
    if (e.hp <= 0) this.kill(e);
  }

  kill(e) {
    e.dying = 0.9; e.hp = 0; this.sound.play('die');
    const spr = this.spriteOf(e);
    e.dyingCanvas = document.createElement('canvas'); e.dyingCanvas.width = spr.w; e.dyingCanvas.height = spr.h;
    const x = e.dyingCanvas.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(spr.c, 0, 0);
    e.dyingPix = pixelsOf(spr.c).slice().sort(() => Math.random() - 0.5); e.dyingN = e.dyingPix.length; e.dyAx = spr.ax; e.dyAy = spr.ay;
    if (e.type === 'herod') { for (const o of this.enemies) if (o !== e && !o.dying) this.kill(o); this.state = 'won'; this.slow = 2.6; this.wonT = 3.2; this.shake = 1.2; this.sound.setIntensity(0.2); }
  }

  // ---------------- particles / fx ----------------
  spark(x, y, vz, col) { this.parts.push({ x, y, z: 4, vx: rnd(-40, 40), vy: rnd(-40, 40), vz, g: 220, life: rnd(0.25, 0.5), max: 0.5, col, s: 1 }); }
  dustAt(x, y, col, s = 1, big = false) { this.parts.push({ x, y, z: rnd(0, 14), vx: rnd(20, 70), vy: rnd(-20, 20), vz: rnd(5, 40), g: -10, life: rnd(0.6, 1.5), max: 1.5, col: col || DUST[(Math.random() * 4) | 0], s: big ? 2 : s, drag: 1.2 }); }
  puff(x, y, col, s = 3) { this.parts.push({ x, y, z: rnd(0, 6), vx: rnd(-8, 8), vy: rnd(-8, 8), vz: rnd(8, 22), g: 0, life: rnd(1.4, 2.4), max: 2.4, col, s, drag: 0.5, fade: true }); }
  ring(x, y, r, life, col, th = 2) { this.fx.push({ k: 'ring', x, y, r, t: 0, max: life, col, th }); }

  // ---------------- player actions ----------------
  moveVec() {
    let x = 0, y = 0; const k = this.keys;
    if (k.has('w') || k.has('arrowup')) y -= 1; if (k.has('s') || k.has('arrowdown')) y += 1;
    if (k.has('a') || k.has('arrowleft')) x -= 1; if (k.has('d') || k.has('arrowright')) x += 1;
    if (this.touchIn.x || this.touchIn.y) { x += this.touchIn.x; y += this.touchIn.y; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return { x, y, l: Math.min(1, l) };
  }
  nearestEnemy(maxD) {
    let best = null, bd = maxD; const p = this.player;
    for (const e of this.enemies) { if (e.dying) continue; const d = Math.hypot(e.x - p.x, e.y - p.y) - e.r; if (d < bd) { bd = d; best = e; } }
    return best;
  }
  aimAngle(mv) {
    const p = this.player;
    if (!this.isTouch && this.mouse.active > 0) { const wx = this.mouse.x + this.cam.x, wy = this.mouse.y + this.cam.y; if (Math.hypot(wx - p.x, wy - p.y) > 4) return Math.atan2(wy - (p.y - 8), wx - p.x); }
    const n = this.nearestEnemy(this.isTouch || this.mouse.active <= 0 ? 110 : 0);
    if (n) return Math.atan2(n.y - p.y, n.x - p.x);
    if (mv.l > 0.1) return Math.atan2(mv.y, mv.x);
    return p.ang;
  }
  tryAttack(mv) {
    const p = this.player; if (p.atkCd > 0 || p.swing || p.dashT > 0) return;
    const aim = this.aimAngle(mv); p.ang = aim; p.dir = dirOf(aim); p.atkCd = p.st.cd;
    p.swing = { t: 0, dur: Math.max(0.2, p.st.cd * 0.8), aim, hit: false, fx: false }; this.sound.play('swing');
  }
  applySwing(s) {
    const p = this.player, dmg = 26 * p.st.dmg; let hits = 0;
    for (const e of this.enemies) {
      if (e.dying) continue; const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d - e.r > 32) continue;
      if (Math.abs(angDiff(s.aim, Math.atan2(dy, dx))) > 1.4 && d > e.r + 10) continue;
      this.dmgEnemy(e, dmg * rnd(0.9, 1.15), 130, p.x, p.y); hits++;
      if (p.st.leech) p.hp = Math.min(p.maxHp, p.hp + p.st.leech);
    }
    if (hits) { this.sound.play('hit'); this.shake = Math.max(this.shake, 0.15 + Math.min(0.2, hits * 0.05)); }
  }
  tryPower() {
    const p = this.player; if (p.powerCd > 0 || p.dashT > 0) return;
    p.powerCd = p.st.pcd; const mv = this.moveVec(), aim = this.aimAngle(mv); p.ang = aim; p.dir = dirOf(aim);
    const id = p.st.power;
    if (id === 'gold') {
      this.sound.play('gold'); p.shield = 4; this.ring(p.x, p.y, 84, 0.7, '#ffd34a', 3); this.ring(p.x, p.y, 50, 0.5, '#fff2b0', 2); this.shake = 0.7;
      for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, sp = rnd(40, 110); this.parts.push({ x: p.x, y: p.y, z: 8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8, vz: rnd(30, 80), g: 160, life: rnd(0.6, 1.1), max: 1.1, col: i % 3 ? '#ffd34a' : '#fff2b0', s: 2, drag: 0.6 }); }
      for (const e of this.enemies) { if (e.dying) continue; if (Math.hypot(e.x - p.x, e.y - p.y) < 84 + e.r) { this.dmgEnemy(e, 55 * p.st.dmg, 200, p.x, p.y, 1.0); if (e.type !== 'herod') e.stun = Math.max(e.stun, 0.9); } }
    } else if (id === 'incense') {
      this.sound.play('incense');
      const c = this.nearestEnemy(150), tx = c ? c.x : p.x + Math.cos(aim) * 70, ty = c ? c.y : p.y + Math.sin(aim) * 70;
      this.clouds.push({ x: tx, y: ty, r: 58, t: 6, tick: 0 }); this.ring(tx, ty, 58, 0.8, '#e7d6ff', 2);
      for (let i = 0; i < 30; i++) this.parts.push({ x: p.x, y: p.y, z: 10, vx: Math.cos(aim) * rnd(40, 110) + rnd(-10, 10), vy: Math.sin(aim) * rnd(40, 110) + rnd(-10, 10), vz: rnd(0, 20), g: 0, life: 0.6, max: 0.6, col: '#e7d6ff', s: 2, drag: 2 });
    } else {
      this.sound.play('myrrh'); this.sound.play('heal'); p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.4);
      this.fx.push({ k: 'beam', x: p.x, y: p.y - 8, ang: aim, len: 260, w: 18, t: 0, max: 0.45 }); this.ring(p.x, p.y, 36, 0.6, '#9fffc0', 2); this.shake = 0.35;
      const cx = Math.cos(aim), cy = Math.sin(aim);
      for (const e of this.enemies) { if (e.dying) continue; const dx = e.x - p.x, dy = e.y - (p.y - 8), al = dx * cx + dy * cy, pe = Math.abs(dx * cy - dy * cx); if (al > -10 && al < 260 && pe < 10 + e.r) this.dmgEnemy(e, 75 * p.st.dmg, 70, p.x, p.y, 0.6); }
      for (let i = 0; i < 60; i++) { const a = Math.random() * 6.283; this.parts.push({ x: p.x + Math.cos(a) * 9, y: p.y + Math.sin(a) * 5, z: rnd(0, 12), vx: 0, vy: 0, vz: rnd(15, 40), g: 0, life: 1, max: 1, col: i % 2 ? '#9fffc0' : '#e0ffe8', s: 1 }); }
    }
  }
  tryDash(mv) {
    const p = this.player; if (p.dashCd > 0 || p.dashT > 0) return;
    p.dashT = 0.2; p.dashCd = 1.1; p.invuln = Math.max(p.invuln, 0.32); p.swing = null;
    if (mv.l > 0.1) { p.dax = mv.x / mv.l; p.day = mv.y / mv.l; } else { p.dax = Math.cos(p.ang); p.day = Math.sin(p.ang); }
    this.sound.play('dash'); for (let i = 0; i < 20; i++) this.dustAt(p.x, p.y, null, 1);
  }
  hurtPlayer(dmg, fx, fy, kb = 100) {
    const p = this.player;
    if (!p || p.invuln > 0 || p.dead || (this.state !== 'play' && this.state !== 'clear')) return false;
    if (p.shield > 0) { dmg *= 0.25; this.sound.play('clang'); p.invuln = 0.15; } else { p.invuln = 0.5; p.hurt = 0.25; this.sound.play('hurt'); this.ui.hurt(); }
    p.hp -= dmg; this.shake = Math.max(this.shake, 0.4);
    let dx = p.x - fx, dy = p.y - fy; const l = Math.hypot(dx, dy) || 1; p.kx += (dx / l) * kb; p.ky += (dy / l) * kb;
    for (let i = 0; i < 8; i++) this.spark(p.x, p.y - 8, rnd(10, 40), '#ff5a4a');
    if (p.hp <= 0) { p.hp = 0; p.dead = 1; this.state = 'dead'; this.deadT = 1.6; this.sound.play('fail'); this.sound.setIntensity(0.05); }
    return true;
  }

  // ---------------- collision ----------------
  blocked(x, y, r) {
    const hw = r * 0.8, hh = r * 0.5, S2 = this.world.solids;
    for (let i = 0; i < S2.length; i++) { const s = S2[i]; if (x + hw > s.x && x - hw < s.x + s.w && y + hh > s.y && y - hh < s.y + s.h) return true; }
    return false;
  }
  moveBy(e, dx, dy, r = e.r) {
    if (dx) { if (!this.blocked(e.x + dx, e.y, r)) e.x += dx; else if (e.type === 'horse' || e.type === 'chariot') e.stateT = Math.min(e.stateT, 0.05); }
    if (dy) { if (!this.blocked(e.x, e.y + dy, r)) e.y += dy; else if (e.type === 'horse' || e.type === 'chariot') e.stateT = Math.min(e.stateT, 0.05); }
  }

  // ---------------- main update ----------------
  update(dtRaw) {
    if (this.paused || this.state === 'idle') return;
    this.time += dtRaw; let dt = Math.min(dtRaw, 0.05);
    if (this.slow > 0) { this.slow -= dtRaw; dt *= 0.3; }
    if (this.mouse.active > 0) this.mouse.active -= dtRaw;
    this.ensureWorld();
    if (this.state === 'cine') { this.updateCine(dt); this.updateFx(dt); this.finishFrame(); return; }
    const p = this.player; if (!p) return;
    const mv = this.moveVec();
    p.atkCd -= dt; p.dashCd -= dt; p.powerCd -= dt; p.invuln -= dt; p.shield -= dt; p.hurt -= dt;
    const canAct = (this.state === 'play' || this.state === 'clear') && !p.dead;
    if (canAct) {
      if (this.mouse.down || this.touchIn.attack || this.keys.has('j')) this.tryAttack(mv);
      if (this.wantPower || this.touchIn.power) this.tryPower();
      if (this.wantDash || this.touchIn.dash) this.tryDash(mv);
    }
    this.wantPower = this.wantDash = false; this.touchIn.power = this.touchIn.dash = false;
    // movement
    let vx = 0, vy = 0;
    if (p.dashT > 0) { p.dashT -= dt; vx = p.dax * 230; vy = p.day * 230; if (Math.random() < 0.8) this.dustAt(p.x, p.y, null, 1); }
    else if (canAct) { const m = p.swing ? 0.6 : 1; vx = mv.x * p.st.speed * m; vy = mv.y * p.st.speed * m; }
    this.moveBy(p, (vx + p.kx) * dt, (vy + p.ky) * dt); p.kx *= Math.max(0, 1 - 9 * dt); p.ky *= Math.max(0, 1 - 9 * dt);
    p.moving = Math.hypot(vx, vy) > 5; if (p.moving) p.anim += dt * (p.st.speed / 70) * 9;
    if (!p.swing && !p.dead && canAct) {
      let target = p.ang;
      if (p.moving) target = (!this.isTouch && this.mouse.active > 0) || this.nearestEnemy(70) ? this.aimAngle(mv) : Math.atan2(mv.y, mv.x); else target = this.aimAngle(mv);
      p.ang = target; p.dir = dirOf(p.ang);
    }
    if (p.swing) {
      const s = p.swing; s.t += dt; const k = clamp(s.t / s.dur, 0, 1);
      if (!s.fx && k > 0.3) { s.fx = true; this.fx.push({ k: 'slash', x: p.x, y: p.y - 8, ang: s.aim, t: 0, max: 0.2, col: p.st.power === 'myrrh' ? '#bfe8ff' : p.st.power === 'incense' ? '#e8d8ff' : '#fff0a8' }); }
      if (!s.hit && k > 0.42) { s.hit = true; this.applySwing(s); }
      if (k >= 1) p.swing = null;
    }
    if (p.dead) { p.dead += dt; if (!p.dissolved && p.dead > 1.05) { p.dissolved = true; p.visible = false; this.dissolveBurst(p.x, p.y - 12, 3); } }
    if (p.shield > 0 && Math.random() < 0.4) this.spark(p.x + rnd(-14, 14), p.y + rnd(-18, 4), rnd(5, 20), '#ffd34a');
    if (this.state === 'play') this.updateSpawning(dt);
    // incense clouds
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i]; c.t -= dt; c.tick -= dt;
      if (Math.random() < 0.8) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * c.r; this.puff(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * 0.9, Math.random() < 0.5 ? '#e8dcff' : '#c8b8f0', 3 + ((Math.random() * 3) | 0)); }
      if (c.tick <= 0) { c.tick = 0.5; for (const e of this.enemies) { if (e.dying) continue; if (Math.hypot(e.x - c.x, e.y - c.y) < c.r + e.r) { this.dmgEnemy(e, 9 * p.st.dmg, 0, c.x, c.y, 0.7); e.slow = 0.6; } } }
      if (c.t <= 0) this.clouds.splice(i, 1);
    }
    this.updateEnemies(dt);
    // state transitions
    if (this.state === 'play' && !this.boss && this.queue.length === 0 && this.alive() === 0 && this.level < LEVELS.length - 1) { this.state = 'clear'; this.clearT = 2.6; this.ui.banner(-1); this.sound.play('levelup'); }
    else if (this.state === 'clear') { this.clearT -= dt; if (this.clearT <= 0) this.beginLevel(this.level + 1); }
    else if (this.state === 'dead') { this.deadT -= dtRaw; if (this.deadT <= 0 && !this.failShown) { this.failShown = true; this.ui.fail(); } }
    else if (this.state === 'won') { this.wonT -= dtRaw; if (this.wonT <= 0 && !this.winShown) { this.winShown = true; this.ui.victory(); } }
    if (this.state !== 'dead') this.failShown = false; if (this.state !== 'won') this.winShown = false;
    this.updateFx(dt);
    this.ambient(dt);
    this.finishFrame();
    this.hudT -= dtRaw; if (this.hudT <= 0) { this.hudT = 0.06; this.pushHud(); }
  }

  dissolveBurst(x, y, n) { for (let i = 0; i < 40 * n; i++) this.dustAt(x + rnd(-8, 8), y + rnd(-10, 10), null, 1, i % 4 === 0); }

  ambient(dt) {
    this.ambT = (this.ambT || 0) - dt; if (this.ambT > 0) return; this.ambT = 0.15;
    this.parts.push({ x: this.cam.x + rnd(0, this.vw), y: this.cam.y + rnd(0, this.vh), z: rnd(2, 20), vx: rnd(15, 30), vy: rnd(-3, 3), vz: 0, g: 0, life: 4, max: 4, col: '#f6dca0', s: 1, fade: true });
  }

  updateSpawning(dt) {
    if (this.boss) return; this.spawnT -= dt;
    if (this.queue.length && this.spawnT <= 0 && this.alive() < this.maxAlive) {
      const type = this.queue.shift(), p = this.player, side = Math.random() < 0.22;
      let x, y;
      if (side) { x = Math.random() < 0.5 ? this.cam.x - 30 : this.cam.x + this.vw + 30; y = this.cam.y + rnd(0, this.vh * 0.7); }
      else { x = this.cam.x + rnd(-20, this.vw + 20); y = this.cam.y - 34; }
      x = clamp(x, 24, MW - 24); y = clamp(y, 24, MH - 160);
      if (Math.hypot(x - p.x, y - p.y) < 90) { y = clamp(p.y - 130, 24, MH - 160); }
      for (let i = 0; i < 8 && this.blocked(x, y, 10); i++) y -= 14;
      this.spawnEnemy(type, x, y); this.spawnT = this.interval * rnd(0.6, 1.2);
    }
  }

  updateEnemies(dt) {
    const p = this.player;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.flash > 0) e.flash -= dt;
      if (e.dying) {
        e.dying -= dt;
        const rem = Math.max(0, Math.floor(e.dyingN * (e.dying / 0.9))), cx = e.dyingCanvas.getContext('2d');
        while (e.dyingPix.length > rem) {
          const px = e.dyingPix.pop(), k = e.scale; cx.clearRect(px[0], px[1], 1, 1);
          if (Math.random() < 0.7 / e.scale) this.parts.push({ x: e.x + (px[0] - e.dAx) * k, y: e.y, z: (e.dAy - px[1]) * k, vx: rnd(20, 80), vy: rnd(-12, 12), vz: rnd(0, 30), g: -10, life: rnd(0.6, 1.4), max: 1.4, col: Math.random() < 0.5 ? px[2] : DUST[(Math.random() * 4) | 0], s: k, drag: 1 });
        }
        if (e.dying <= 0) { this.enemies.splice(i, 1); if (e === this.boss) this.boss = null; }
        continue;
      }
      if (e.slow > 0) e.slow -= dt; const slowF = e.slow > 0 ? 0.45 : 1;
      const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy) || 0.001, ux = dx / dist, uy = dy / dist;
      e.cd -= dt;
      let mx = 0, my = 0, sp = 0, face = Math.atan2(uy, ux);
      if (e.stun > 0) e.stun -= dt;
      else if (e.type === 'soldier') {
        if (e.state === 'chase') { mx = ux; my = uy; sp = e.speed * slowF; if (dist < 20 + e.r && e.cd <= 0 && !p.dead) { e.state = 'wind'; e.stateT = 0.5; } }
        else if (e.state === 'wind') { e.stateT -= dt; if (e.stateT <= 0) { if (dist < 30 + e.r) this.hurtPlayer(e.dmg, e.x, e.y, 70); this.sound.play('clang'); e.state = 'recover'; e.stateT = 0.5; e.cd = 1.3; } }
        else if (e.state === 'recover') { e.stateT -= dt; if (e.stateT <= 0) e.state = 'chase'; }
      } else if (e.type === 'horse' || e.type === 'chariot') {
        const big = e.type === 'chariot';
        if (e.state === 'approach') { mx = ux; my = uy; sp = e.speed * 0.7 * slowF; e.stateT += dt; if (dist < (big ? 190 : 150) || e.stateT > 5) { e.state = 'charge'; e.stateT = big ? 1.5 : 1.2; e.dx = ux; e.dy = uy; e.hitDone = false; } }
        else if (e.state === 'charge') {
          e.stateT -= dt; mx = e.dx; my = e.dy; sp = e.speed * 1.3 * slowF; face = Math.atan2(e.dy, e.dx);
          if (!e.hitDone && dist < e.r + 9 && !p.dead) { if (this.hurtPlayer(e.dmg, e.x, e.y, big ? 200 : 140) || p.invuln > 0) e.hitDone = true; }
          if (e.stateT <= 0) { e.state = 'turn'; e.stateT = big ? 1.0 : 0.7; }
        } else { e.stateT -= dt; mx = e.dx; my = e.dy; sp = e.speed * 0.4 * slowF; face = Math.atan2(e.dy, e.dx); if (e.stateT <= 0) { e.state = 'approach'; e.stateT = 0; } }
        e.dtm = (e.dtm || 0) - dt; if (e.dtm <= 0 && sp > 40) { e.dtm = 0.07; this.dustAt(e.x, e.y, null, 1); }
      } else if (e.type === 'herod') { const r = this.updateHerod(e, dt, ux, uy, dist, slowF); mx = r.mx; my = r.my; sp = r.sp; face = r.face; }
      // separation
      if (e.type === 'soldier') for (const o of this.enemies) { if (o === e || o.dying || o.type !== 'soldier') continue; const sx = e.x - o.x, sy = e.y - o.y, d = Math.hypot(sx, sy); if (d < 12 && d > 0.01) { e.x += (sx / d) * (12 - d) * 4 * dt; e.y += (sy / d) * (12 - d) * 4 * dt; } }
      this.moveBy(e, (mx * sp + e.kx) * dt, (my * sp + e.ky) * dt); e.kx *= Math.max(0, 1 - 7 * dt); e.ky *= Math.max(0, 1 - 7 * dt);
      e.x = clamp(e.x, 10, MW - 10); e.y = clamp(e.y, 10, MH - 30);
      e.speedNow = sp; e.anim += dt * (3 + sp / 14);
      if (sp > 0 || e.stun <= 0) { e.ang = face; e.dir = dirOf(face); }
    }
  }

  updateHerod(e, dt, ux, uy, dist, slowF) {
    const p = this.player; let mx = 0, my = 0, sp = 0, face = Math.atan2(uy, ux); const hpK = e.hp / e.maxHp;
    e.speed = TYPES.herod.speed * (hpK < 0.5 ? 1.3 : 1); const ph = hpK < 0.33 ? 2 : hpK < 0.66 ? 1 : 0;
    if (ph > e.phaseN && e.state !== 'enter') { e.phaseN = ph; this.sound.play('boss'); this.shake = 0.8; this.summon(e, 4); }
    e.special -= dt;
    switch (e.state) {
      case 'enter': my = 1; sp = 60; face = Math.PI / 2; if (e.y > p.y - 150 || e.y > 380) e.state = 'chase'; break;
      case 'chase':
        mx = ux; my = uy; sp = e.speed * slowF;
        if (e.special <= 0 && dist < 260) {
          if (Math.random() < 0.5) { e.state = 'slamWind'; e.stateT = 1.2; this.sound.play('warn'); this.fx.push({ k: 'tele', x: e.x, y: e.y, r: 95, t: 0, max: 1.2 }); }
          else { e.state = 'dashWind'; e.stateT = 0.8; e.dx = ux; e.dy = uy; this.sound.play('warn'); }
          e.special = ph >= 1 ? 5 : 7;
        } else if (dist < 46 && e.cd <= 0) { e.state = 'swingWind'; e.stateT = 0.75; }
        break;
      case 'swingWind': e.stateT -= dt; if (e.stateT <= 0) {
        this.sound.play('swing'); this.fx.push({ k: 'slash', x: e.x, y: e.y - 20, ang: Math.atan2(uy, ux), t: 0, max: 0.25, col: '#ff6a40', big: true });
        if (dist < 62 && Math.abs(angDiff(e.ang, Math.atan2(uy, ux))) < 1.2) this.hurtPlayer(e.dmg, e.x, e.y, 150);
        e.state = 'recover'; e.stateT = 0.6; e.cd = 1.0; } break;
      case 'slamWind': e.stateT -= dt; if (e.stateT <= 0) {
        this.sound.play('slam'); this.shake = 1; this.ring(e.x, e.y, 100, 0.6, '#ff6a30', 4); this.ring(e.x, e.y, 60, 0.4, '#ffd060', 3);
        if (dist < 98) this.hurtPlayer(32, e.x, e.y, 240);
        for (let i = 0; i < 80; i++) { const a = Math.random() * 6.283, s = rnd(40, 110); this.parts.push({ x: e.x, y: e.y, z: 4, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rnd(5, 40), g: 20, life: 1, max: 1, col: DUST[(Math.random() * 4) | 0], s: 2, drag: 2 }); }
        if (this.alive() < 9) this.summon(e, 2 + ph);
        e.state = 'recover'; e.stateT = 0.9; e.cd = 0.8; } break;
      case 'dashWind': e.stateT -= dt; face = Math.atan2(e.dy, e.dx); if (e.stateT <= 0) { e.state = 'dash'; e.stateT = 0.8; e.hitDone = false; this.sound.play('horse'); } break;
      case 'dash': e.stateT -= dt; mx = e.dx; my = e.dy; sp = 170; face = Math.atan2(e.dy, e.dx); if (!e.hitDone && dist < 32) { e.hitDone = true; this.hurtPlayer(22, e.x, e.y, 180); } if (e.stateT <= 0) { e.state = 'recover'; e.stateT = 0.7; } break;
      default: e.stateT -= dt; if (e.stateT <= 0) e.state = 'chase';
    }
    return { mx, my, sp, face };
  }
  summon(e, n) {
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + Math.random(), s = this.spawnEnemy('soldier', clamp(e.x + Math.cos(a) * 60, 20, MW - 20), clamp(e.y + Math.sin(a) * 60, 20, MH - 170)); s.cd = 1; for (let k = 0; k < 14; k++) this.spark(s.x, s.y - 6, rnd(10, 40), '#ff5a40'); }
  }

  updateFx(dt) {
    for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t += dt; if (f.t >= f.max) this.fx.splice(i, 1); }
    const ps = this.parts;
    for (let i = ps.length - 1; i >= 0; i--) {
      const q = ps[i]; q.life -= dt; if (q.life <= 0) { ps[i] = ps[ps.length - 1]; ps.pop(); continue; }
      const dr = Math.max(0, 1 - (q.drag || 0) * dt); q.vx *= dr; q.vy *= dr; q.vz = q.vz * dr - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.z < 0) { q.z = 0; q.vz = Math.abs(q.vz) * 0.3; }
    }
    if (ps.length > 3000) ps.splice(0, ps.length - 3000);
  }

  // ---------------- camera & hud ----------------
  finishFrame() {
    const p = this.player;
    if (this.state !== 'cine' && p) {
      const tx = clamp(p.x - this.vw / 2, 0, Math.max(0, MW - this.vw)), ty = clamp(p.y - this.vh / 2 - 10, 0, Math.max(0, MH - this.vh));
      this.cam.x += (tx - this.cam.x) * 0.12; this.cam.y += (ty - this.cam.y) * 0.12;
    }
    this.cam.x = clamp(this.cam.x, 0, Math.max(0, MW - this.vw)); this.cam.y = clamp(this.cam.y, 0, Math.max(0, MH - this.vh));
    this.shake *= 0.9;
  }
  hudState() {
    const p = this.player; if (!p) return null; let remaining = this.queue.length + this.alive(); if (this.boss) remaining = this.alive();
    return { hp: p.hp, maxHp: p.maxHp, level: this.level + 1, remaining, boss: this.boss && !this.boss.dying ? this.boss.hp / this.boss.maxHp : (this.boss ? 0 : null), power: clamp(p.powerCd / p.st.pcd, 0, 1), dash: clamp(p.dashCd / 1.1, 0, 1), shield: p.shield > 0 };
  }
  pushHud() { const h = this.hudState(); if (h) this.ui.hud(h); }
  pause(v) { this.paused = v; if (v) { this.keys.clear(); this.mouse.down = false; } }

  // ---------------- rendering ----------------
  spriteOf(e) {
    const dir = e.dir, t = e.anim | 0;
    if (e.type === 'soldier' || e.type === 'herod') {
      const f = e.frames[dir];
      let c;
      if (e.state === 'wind' || e.state === 'swingWind' || e.state === 'slamWind') c = f.atk[0]; else if (e.state === 'recover' && e.type === 'soldier') c = f.atk[2]; else if (e.state === 'recover') c = f.atk[2];
      else if (e.speedNow > 5) c = f.walk[t % 4]; else c = f.walk[((this.time * 2) | 0) % 2 ? 1 : 3];
      return { c, ax: S.ANCH.x, ay: S.ANCH.y, w: c.width, h: c.height };
    }
    const c = e.frames[dir][t % 4];
    if (e.type === 'horse') return { c, ax: c.width / 2, ay: dir === 'l' || dir === 'r' ? 48 : 56, w: c.width, h: c.height };
    return { c, ax: c.width / 2, ay: dir === 'l' || dir === 'r' ? 50 : 70, w: c.width, h: c.height };
  }

  render() {
    if (!this.world) return;
    const ctx = this.ctx, W = this.world;
    const shk = this.shake > 0.02 ? [Math.round(rnd(-1, 1) * this.shake * 3), Math.round(rnd(-1, 1) * this.shake * 3)] : [0, 0];
    const cx = Math.round(this.cam.x) + shk[0], cy = Math.round(this.cam.y) + shk[1], vw = this.vw, vh = this.vh;
    ctx.fillStyle = '#c49458'; ctx.fillRect(0, 0, vw, vh);
    ctx.drawImage(W.ground, cx, cy, vw, vh, 0, 0, vw, vh);
    const X = (x) => Math.round(x - cx), Y = (y) => Math.round(y - cy);
    // ground fx (telegraphs, incense discs)
    for (const f of this.fx) if (f.k === 'tele') this.drawDither(ctx, X(f.x), Y(f.y), f.r * (0.2 + 0.8 * Math.min(1, f.t / f.max)), '#ff2a2a', 0.5 + 0.3 * Math.sin(f.t * 20));
    for (const c of this.clouds) this.drawDither(ctx, X(c.x), Y(c.y), c.r, '#b8a0ff', 0.28);
    // glows around light sources (stepped)
    ctx.globalCompositeOperation = 'lighter';
    for (const [gx, gy, r, a] of [[MANGER.x, MANGER.y - 8, 70 + Math.sin(this.time * 3) * 2, 0.16], ...W.torches.map((t) => [t.x, t.y - 24, 34 + Math.sin(this.time * 11 + t.x) * 2, 0.12])]) {
      if (gx < cx - 90 || gx > cx + vw + 90 || gy < cy - 90 || gy > cy + vh + 90) continue;
      for (let i = 4; i >= 1; i--) { ctx.fillStyle = `rgba(255,190,90,${a * 0.5})`; this.disc(ctx, X(gx), Y(gy), r * i / 4); }
    }
    ctx.globalCompositeOperation = 'source-over';
    // collect drawables
    const dr = [];
    for (const o of W.objs) { if (o.x < cx - 80 || o.x > cx + vw + 80 || o.y < cy - 20 || o.y > cy + vh + 90) continue; dr.push({ y: o.y, o }); }
    for (const s of W.scene) { if (s.x < cx - 60 || s.x > cx + vw + 60 || s.y < cy - 40 || s.y > cy + vh + 60) continue; dr.push({ y: s.y, s }); }
    for (const e of this.enemies) dr.push({ y: e.y, e });
    const p = this.player; if (p && p.visible) dr.push({ y: p.y, p });
    dr.sort((a, b) => a.y - b.y);
    // shadows
    ctx.fillStyle = 'rgba(60,20,70,0.35)';
    for (const d of dr) {
      let sx, sy, rx, ry;
      if (d.o) { if (!d.o.shadow) continue; [rx, ry] = d.o.shadow; sx = d.o.x - rx * 0.4; sy = d.o.y; }
      else if (d.s) { rx = 11; ry = 3; sx = d.s.x - 3; sy = d.s.y; }
      else if (d.e) { const e = d.e; if (e.dying) continue; rx = e.type === 'chariot' ? 24 : e.type === 'horse' ? 15 : e.type === 'herod' ? 18 : 8; ry = rx * 0.28; sx = e.x - rx * 0.3; sy = e.y; }
      else { rx = 8; ry = 3; sx = d.p.x - 2; sy = d.p.y; if (d.p.dead > 1) continue; }
      this.ellFill(ctx, X(sx), Y(sy), rx, ry);
    }
    // sprites
    for (const d of dr) {
      if (d.o) { const o = d.o, sway = o.sway ? Math.round(Math.sin(this.time * 1.4 + o.sway) * 0.6) : 0; ctx.drawImage(o.c, X(o.x - o.ax), Y(o.y - o.ay)); void sway;
        if (o.torch) { const fl = Math.random() < 0.5 ? 0 : 1; ctx.fillStyle = '#ff9a2a'; ctx.fillRect(X(o.x) - 3, Y(o.y) - 32 - fl, 6, 5 + fl); ctx.fillStyle = '#ffd860'; ctx.fillRect(X(o.x) - 1, Y(o.y) - 31 - fl, 3, 4); if (!fl) { ctx.fillStyle = '#ffe9a0'; ctx.fillRect(X(o.x), Y(o.y) - 34, 1, 2); } } }
      else if (d.s) { const s = d.s, fr = s.frames[((this.time * (s.fps || 1)) | 0) % s.frames.length], b = s.bob ? Math.round(Math.sin(this.time * 1.6 + s.x) * 0.5 + 0.5) : 0; ctx.drawImage(fr, X(s.x - s.ax), Y(s.y - s.ay) - b); }
      else if (d.e) this.drawEnemy(ctx, d.e, X, Y);
      else this.drawPlayer(ctx, d.p, X, Y);
    }
    // fx overlays
    for (const f of this.fx) this.drawFx(ctx, f, X, Y);
    if (p && p.shield > 0) { const r = 17 + Math.sin(this.time * 8) * 1; ctx.fillStyle = '#ffd34a'; for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.283 + this.time * 2; ctx.fillRect(Math.round(X(p.x) + Math.cos(a) * r), Math.round(Y(p.y) - 10 + Math.sin(a) * r * 0.9), 2, 2); } }
    // particles
    for (const q of this.parts) {
      const a = q.fade ? Math.min(1, q.life / 0.6) * Math.min(1, (q.max - q.life) / 0.4) : Math.min(1, q.life / (q.max * 0.5));
      ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = q.col; ctx.fillRect(X(q.x), Y(q.y - q.z), q.s, q.s);
    }
    ctx.globalAlpha = 1;
    // dusk tint + vignette
    const dusk = this.level / 4;
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = mix('#ffe0b8', '#b898c8', dusk * 0.8); ctx.fillRect(0, 0, vw, vh);
    ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(this.vignette, 0, 0);
    if (p && p.hurt > 0) { ctx.fillStyle = `rgba(220,20,20,${p.hurt * 1.2})`; ctx.fillRect(0, 0, vw, vh); }
  }

  disc(ctx, cx, cy, r) { r = Math.round(r); for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); ctx.fillRect(cx - w, cy + y, w * 2, 1); } }
  ellFill(ctx, cx, cy, rx, ry) { rx = Math.round(rx); ry = Math.max(1, Math.round(ry)); for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(1 - (y * y) / (ry * ry + 0.5))); ctx.fillRect(cx - w, cy + y, w * 2, 1); } }
  drawDither(ctx, cx, cy, r, col, alpha) {
    r = Math.round(r); if (r < 2) return; this.dcache = this.dcache || {}; const key = col + r; let c = this.dcache[key];
    if (!c) { const p = new Px(r * 2 + 1, r * 2 + 1); p.x.fillStyle = col; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y); if (d <= r && (((x + y) & 1) === 0 || d > r - 2)) p.x.fillRect(x + r, y + r, 1, 1); } c = this.dcache[key] = p.c; }
    ctx.globalAlpha = alpha; ctx.drawImage(c, cx - r, cy - r); ctx.globalAlpha = 1;
  }
  drawEnemy(ctx, e, X, Y) {
    const sp = this.spriteOf(e), k = e.scale, x = X(e.x) - sp.ax * k, y = Y(e.y) - sp.ay * k;
    if (e.dying) { ctx.drawImage(e.dyingCanvas, x, y, sp.w * k, sp.h * k); return; }
    ctx.drawImage(sp.c, x, y, sp.w * k, sp.h * k);
    if (e.flash > 0) ctx.drawImage(silhouette(sp.c), x, y, sp.w * k, sp.h * k);
    if (e.type === 'herod' && e.state === 'dashWind') { ctx.globalAlpha = 0.4 + 0.3 * Math.sin(this.time * 30); ctx.drawImage(silhouette(sp.c, '#ff4040'), x, y, sp.w * k, sp.h * k); ctx.globalAlpha = 1; }
    if (e.type === 'soldier' && e.hp < e.maxHp) { const w = 14, hx = X(e.x) - 7, hy = y + 4; ctx.fillStyle = '#1c1024'; ctx.fillRect(hx - 1, hy - 1, w + 2, 4); ctx.fillStyle = '#e8283c'; ctx.fillRect(hx, hy, Math.max(1, Math.round((e.hp / e.maxHp) * w)), 2); }
  }
  drawPlayer(ctx, p, X, Y) {
    const f = p.frames[p.dir]; let c;
    if (p.swing) c = f.atk[Math.min(2, Math.floor((p.swing.t / p.swing.dur) * 3))];
    else if (p.moving) c = f.walk[(p.anim | 0) % 4]; else c = f.walk[((this.time * 2) | 0) % 2 ? 1 : 3];
    let yOff = 0; if (p.dashT > 0) yOff = -2;
    if (p.dead > 1) { ctx.globalAlpha = Math.max(0, 1 - (p.dead - 1) * 3); }
    if (p.invuln > 0 && !p.dead && Math.floor(this.time * 20) % 2 === 0 && p.hurt > 0) ctx.globalAlpha = 0.5;
    ctx.drawImage(c, X(p.x) - S.ANCH.x, Y(p.y) - S.ANCH.y + yOff);
    ctx.globalAlpha = 1;
    if (p.id === 'gaspar' && p.dir === 'd' && Math.random() < 0.3) this.puff(p.x - 15, p.y - 6, '#e8e0f0', 2);
  }
  drawFx(ctx, f, X, Y) {
    const k = f.t / f.max;
    if (f.k === 'ring') { const r = f.r * (1 - Math.pow(1 - k, 3)), n = Math.max(16, Math.round(r * 1.6)); ctx.globalAlpha = 1 - k; ctx.fillStyle = f.col; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; ctx.fillRect(X(f.x + Math.cos(a) * r), Y(f.y + Math.sin(a) * r), f.th, f.th); } ctx.globalAlpha = 1; }
    else if (f.k === 'slash') {
      const sweep = (-0.9 + 1.8 * Math.min(1, k * 1.6)); ctx.fillStyle = f.col; ctx.globalAlpha = 1 - k * 0.7; const R0 = f.big ? 30 : 16, R1 = f.big ? 56 : 31;
      for (let a = -0.9; a <= sweep; a += 0.06) { const w = (a + 0.9) / 1.8; for (let r = R0 + (1 - w) * 6; r < R1 - (1 - w) * 8; r += 2) { ctx.fillRect(X(f.x + Math.cos(f.ang + a) * r), Y(f.y + Math.sin(f.ang + a) * r), 2, 2); } }
      ctx.fillStyle = '#ffffff'; for (let a = sweep - 0.3; a <= sweep; a += 0.05) ctx.fillRect(X(f.x + Math.cos(f.ang + a) * R1), Y(f.y + Math.sin(f.ang + a) * R1), 2, 2);
      ctx.globalAlpha = 1;
    } else if (f.k === 'beam') {
      const cx = Math.cos(f.ang), cy = Math.sin(f.ang), w = f.w * (1 - k * 0.7); ctx.globalAlpha = 1 - k * 0.6;
      for (let s = 0; s < f.len; s += 3) for (let o = -w / 2; o <= w / 2; o += 3) { const edge = Math.abs(o) > w * 0.28; ctx.fillStyle = edge ? '#7fd0ff' : '#ffffff'; ctx.fillRect(X(f.x + cx * s - cy * o), Y(f.y + cy * s + cx * o), 3, 3); }
      ctx.globalAlpha = 1;
    }
  }
}
