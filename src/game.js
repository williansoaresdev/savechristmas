import * as THREE from 'three';
import { buildMagus, buildSoldier, buildRider, buildChariot, buildHerod, NAT_Z } from './models.js';
import { Particles, Effects } from './fx.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const DUST = { r: 0.86, g: 0.68, b: 0.42 };
const GOLD = { r: 1, g: 0.78, b: 0.25 };

export const MAGI = {
  melchior: { dmg: 1.3, speed: 6.3, cd: 0.42, hp: 135, leech: 0, power: 'gold', pcd: 9, color: '#ffcf4a' },
  gaspar: { dmg: 1.0, speed: 8.0, cd: 0.27, hp: 100, leech: 0, power: 'incense', pcd: 8, color: '#e7d6ff' },
  balthazar: { dmg: 1.0, speed: 7.0, cd: 0.38, hp: 110, leech: 3, power: 'myrrh', pcd: 10, color: '#7fd0ff' },
};

const LEVELS = [
  { s: 6, h: 0, c: 0, max: 4, iv: 2.4 },
  { s: 9, h: 3, c: 0, max: 6, iv: 2.0 },
  { s: 11, h: 4, c: 2, max: 8, iv: 1.7 },
  { s: 14, h: 6, c: 3, max: 10, iv: 1.4 },
  { boss: true },
];
export const LEVEL_COUNT = LEVELS.length;

const TYPES = {
  soldier: { hp: 55, speed: 4.6, radius: 0.6, dmg: 9 },
  horse: { hp: 90, speed: 9, radius: 1.0, dmg: 16 },
  chariot: { hp: 210, speed: 11, radius: 1.9, dmg: 26 },
  herod: { hp: 850, speed: 3.6, radius: 1.8, dmg: 24 },
};

function cloneMats(root) {
  const map = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    let m = map.get(o.material);
    if (!m) { m = o.material.clone(); if (m.emissive) { m.userData.e = m.emissive.clone(); m.userData.ei = m.emissiveIntensity; } map.set(o.material, m); }
    o.material = m;
  });
  return [...map.values()];
}

export class Game {
  constructor({ scene, camera, sound, ui, canvas, touch, quality }) {
    this.scene = scene; this.camera = camera; this.sound = sound; this.ui = ui; this.canvas = canvas;
    this.isTouch = touch; this.quality = quality;
    this.dust = new Particles(scene, quality === 'low' ? 1500 : 3000, false);
    this.magic = new Particles(scene, 1500, true);
    this.fx = new Effects(scene);
    this.state = 'idle'; this.paused = false; this.time = 0;
    this.enemies = []; this.clouds = []; this.queue = [];
    this.keys = new Set(); this.mouse = { x: 0, y: 0, active: 0, down: false };
    this.touchIn = { x: 0, y: 0, attack: false, power: false, dash: false };
    this.player = null; this.level = 0; this.shake = 0; this.slow = 0; this.hudT = 0; this.magusId = 'melchior';
    this.camPos = new THREE.Vector3(0, 9, 13); this.camLook = new THREE.Vector3(0, 0.5, -6);
    this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.bindInput();
  }

  setScale(s) { this.dust.setScale(s); this.magic.setScale(s); }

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
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1; this.mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1; this.mouse.active = 4;
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || this.state === 'idle') return;
      this.mouse.active = 4;
      if (e.button === 0) this.mouse.down = true; else if (e.button === 2) this.wantPower = true;
    });
    window.addEventListener('pointerup', (e) => { if (e.button === 0) this.mouse.down = false; });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ---------------- lifecycle ----------------
  reset() {
    for (const e of this.enemies) this.scene.remove(e.root);
    this.enemies.length = 0; this.clouds.length = 0; this.queue.length = 0;
    if (this.player) { this.scene.remove(this.player.rig.root); this.player = null; }
    this.fx.clear(); this.dust.clear(); this.magic.clear();
    this.boss = null; this.slow = 0; this.shake = 0; this.paused = false; this.keys.clear(); this.mouse.down = false;
  }

  stop() { this.reset(); this.state = 'idle'; }

  makePlayer(id) {
    const st = MAGI[id], rig = buildMagus(id);
    rig.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    this.scene.add(rig.root);
    this.player = {
      id, st, rig, pos: rig.root.position, kb: new THREE.Vector3(), yaw: Math.PI, phase: 0, speedN: 0,
      hp: st.hp, maxHp: st.hp, atkCd: 0, swing: null, dashT: 0, dashCd: 0, dashDir: new THREE.Vector3(), powerCd: 0, shield: 0, invuln: 0, hurt: 0, dead: 0, vel: new THREE.Vector3(),
    };
    this.player.pos.set(0, 0, 6);
  }

  // Cinematic intro at the manger, then starts level 0
  playIntro(id, done) {
    this.reset(); this.magusId = id; this.makePlayer(id); this.player.rig.root.visible = false;
    this.state = 'cine'; this.cine = { t: 0, said1: false, said2: false, popped: false, done, };
    this.level = 0; this.sound.setIntensity(0.1);
  }

  updateCine(dt) {
    const c = this.cine; c.t += dt; const t = c.t;
    const cam = this.camera;
    const gameCam = new THREE.Vector3(0, 7.2, 6 + 10), gameLook = new THREE.Vector3(0, 0.6, 6 - 4);
    const sA = new THREE.Vector3(lerp(0.9, 0, clamp(t / 9, 0, 1)), lerp(2.9, 2.1, clamp(t / 9, 0, 1)), lerp(5.4, 8.4, clamp(t / 9, 0, 1)));
    const lA = new THREE.Vector3(0, 1.1, NAT_Z);
    if (t < 10.4) {
      cam.position.copy(sA); this.camLook.copy(lA);
      if (t > 7) { const k = (t - 7) / 3.4; cam.position.x += Math.sin(t * 40) * 0.015 * k; cam.position.y += Math.sin(t * 53) * 0.015 * k; }
    } else {
      const k = ease(clamp((t - 10.4) / 3.6, 0, 1));
      const ctrl = new THREE.Vector3(0, 11, 14);
      const a = sA.clone().lerp(ctrl, k), b = ctrl.clone().lerp(gameCam, k); cam.position.copy(a.lerp(b, k));
      this.camLook.copy(lA).lerp(gameLook, k);
    }
    cam.lookAt(this.camLook);
    if (!c.said1 && t > 0.8) { c.said1 = true; this.ui.caption(2); }
    if (!c.said2 && t > 7) { c.said2 = true; this.ui.caption(3); this.sound.play('cavalry'); this.sound.setIntensity(0.35); }
    if (t > 11.5 && !c.popped) {
      c.popped = true; this.ui.caption(0);
      const p = this.player; p.rig.root.visible = true; p.rig.root.scale.setScalar(0.01);
      this.sound.play('confirm');
      for (let i = 0; i < 50; i++) this.magic.emit({ x: p.pos.x + rnd(-0.6, 0.6), y: rnd(0, 2), z: p.pos.z + rnd(-0.6, 0.6), vy: rnd(1, 3), life: 1.2, size: 0.6, size2: 0.1, color: GOLD, alpha: 0.9 });
    }
    if (c.popped) { const p = this.player; p.rig.root.scale.setScalar(Math.min(1, p.rig.root.scale.x + dt * 2.2)); }
    this.animateHumanoid(this.player.rig, 0, dt, this.player);
    if (t > 14.2) { const d = c.done; this.cine = null; this.camPos.copy(cam.position); this.state = 'idle2'; this.beginLevel(0); d && d(); }
  }

  restart() { this.reset(); this.makePlayer(this.magusId); this.beginLevel(this.level); }

  beginLevel(n) {
    this.level = n; const p = this.player; p.rig.root.scale.setScalar(1); p.rig.root.visible = true;
    this.queue.length = 0; this.enemies.length = 0;
    p.hp = Math.min(p.maxHp, n === 0 ? p.maxHp : p.hp + p.maxHp * 0.35); p.powerCd = 0;
    p.invuln = 1;
    const L = LEVELS[n];
    this.sound.setIntensity(L.boss ? 1 : 0.22 + n * 0.17, !!L.boss);
    if (L.boss) {
      this.state = 'intro'; this.ui.bossIntro(() => this.startBoss());
      return;
    }
    const q = [];
    for (let i = 0; i < L.s; i++) q.push('soldier');
    for (let i = 0; i < L.h; i++) q.push('horse');
    for (let i = 0; i < L.c; i++) q.push('chariot');
    for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
    q.sort((a, b) => (a === 'soldier' ? 0 : 1) - (b === 'soldier' ? 0 : 1)); // soldiers first for a gentle start
    const head = q.slice(0, 2), rest = q.slice(2).sort(() => Math.random() - 0.5);
    this.queue = [...head, ...rest]; this.boss = null; this.spawnT = 1.4; this.maxAlive = L.max; this.interval = L.iv;
    this.state = 'play'; this.ui.banner(this.level + 1);
    this.sound.play('levelup');
  }

  startBoss() {
    this.state = 'play'; this.maxAlive = 99; this.queue = []; this.spawnT = 99;
    this.sound.play('boss'); this.shake = 1;
    const e = this.spawnEnemy('herod', 0, -34); e.state = 'enter';
    this.boss = e;
    this.ui.banner(0, true);
  }

  // ---------------- enemies ----------------
  spawnEnemy(type, x, z) {
    const T = TYPES[type], lv = this.level;
    let rig, root;
    if (type === 'soldier') { rig = buildSoldier(); root = rig.root; }
    else if (type === 'horse') { rig = buildRider(); root = rig.root; }
    else if (type === 'chariot') { rig = buildChariot(); root = rig.root; }
    else { rig = buildHerod(); root = rig.root; }
    const mats = cloneMats(root);
    if (this.quality === 'low' && type === 'soldier') root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    root.position.set(x, 0, z); this.scene.add(root);
    const hpMul = type === 'herod' ? 1 : 1 + lv * 0.14;
    const e = {
      type, rig, root, mats, pos: root.position, hp: T.hp * hpMul, maxHp: T.hp * hpMul, speed: T.speed * (type === 'herod' ? 1 : 1 + lv * 0.045) * rnd(0.92, 1.08), radius: T.radius, dmg: T.dmg + lv * (type === 'soldier' ? 1 : 2),
      state: type === 'soldier' ? 'chase' : 'approach', stateT: 0, cd: rnd(0.2, 1), yaw: Math.PI, phase: Math.random() * 6, kb: new THREE.Vector3(), stun: 0, slow: 0, flash: 0, dying: 0, speedN: 1, dir: new THREE.Vector3(0, 0, 1), hitDone: false, special: 5, phaseN: 0, tickT: 0,
    };
    this.enemies.push(e);
    if (type === 'horse') this.sound.play('horse'); else if (type === 'chariot') this.sound.play('chariot');
    return e;
  }

  alive() { let n = 0; for (const e of this.enemies) if (!e.dying) n++; return n; }

  dmgEnemy(e, dmg, kb, from, stun = 0.25) {
    if (e.dying) return;
    e.hp -= dmg; e.flash = 0.12;
    const isBoss = e.type === 'herod';
    if (!isBoss && kb > 0) { const d = e.pos.clone().sub(from).setY(0).normalize(); e.kb.add(d.multiplyScalar(kb * (e.type === 'soldier' ? 1 : 0.35))); }
    if (!isBoss && e.type === 'soldier') { e.stun = Math.max(e.stun, stun); if (e.state === 'wind') e.state = 'chase'; }
    else if (isBoss) e.stun = 0;
    for (let i = 0; i < 6; i++) this.magic.emit({ x: e.pos.x, y: 1.3, z: e.pos.z, vx: rnd(-5, 5), vy: rnd(1, 5), vz: rnd(-5, 5), life: 0.3, size: 0.3, size2: 0.05, color: { r: 1, g: 0.85, b: 0.5 }, grav: 12 });
    if (e.hp <= 0) this.kill(e);
  }

  kill(e) {
    e.dying = 0.95; e.hp = 0;
    e.mats.forEach((m) => { m.transparent = true; m.depthWrite = true; });
    e.box = new THREE.Box3().setFromObject(e.root);
    this.sound.play('die');
    const n = e.type === 'soldier' ? 45 : e.type === 'herod' ? 260 : 110;
    this.emitDust(e, n, 1.5);
    if (e.type === 'herod') { for (const o of this.enemies) if (o !== e && !o.dying) this.kill(o); this.state = 'won'; this.slow = 2.6; this.wonT = 3.2; this.shake = 1.2; this.sound.setIntensity(0.2); }
  }

  emitDust(e, n, k = 1) {
    const b = e.box; if (!b) return;
    for (let i = 0; i < n; i++) {
      const x = rnd(b.min.x, b.max.x), y = rnd(b.min.y, b.max.y), z = rnd(b.min.z, b.max.z);
      const c = 0.75 + Math.random() * 0.25;
      this.dust.emit({ x, y, z, vx: rnd(1, 5) * k, vy: rnd(0.5, 3.5) * k, vz: rnd(-2, 2), life: rnd(0.8, 1.8), size: rnd(0.5, 1.1), size2: rnd(1.6, 3.2), alpha: rnd(0.45, 0.8), color: { r: DUST.r * c, g: DUST.g * c, b: DUST.b * c }, drag: 0.8, grav: -0.5 });
    }
  }

  // ---------------- player actions ----------------
  moveVec() {
    let x = 0, z = 0; const k = this.keys;
    if (k.has('w') || k.has('arrowup')) z -= 1; if (k.has('s') || k.has('arrowdown')) z += 1;
    if (k.has('a') || k.has('arrowleft')) x -= 1; if (k.has('d') || k.has('arrowright')) x += 1;
    if (this.touchIn.x || this.touchIn.y) { x += this.touchIn.x; z += this.touchIn.y; }
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
    return { x, z, l: Math.min(1, l) };
  }

  nearestEnemy(maxD) {
    let best = null, bd = maxD; const p = this.player;
    for (const e of this.enemies) { if (e.dying) continue; const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) - e.radius; if (d < bd) { bd = d; best = e; } }
    return best;
  }

  aimAngle(mv) {
    const p = this.player;
    if (!this.isTouch && this.mouse.active > 0) {
      this.ray.setFromCamera(new THREE.Vector2(this.mouse.x, this.mouse.y), this.camera);
      const pt = new THREE.Vector3();
      if (this.ray.ray.intersectPlane(this.plane, pt)) { const dx = pt.x - p.pos.x, dz = pt.z - p.pos.z; if (Math.hypot(dx, dz) > 0.4) return Math.atan2(dx, dz); }
    }
    const n = this.nearestEnemy(this.isTouch || this.mouse.active <= 0 ? 9 : 0);
    if (n) return Math.atan2(n.pos.x - p.pos.x, n.pos.z - p.pos.z);
    if (mv.l > 0.1) return Math.atan2(mv.x, mv.z);
    return p.yaw;
  }

  tryAttack(mv) {
    const p = this.player;
    if (p.atkCd > 0 || p.swing || p.dashT > 0) return;
    const aim = this.aimAngle(mv);
    p.yaw = aim; const cd = p.st.cd; p.atkCd = cd;
    p.swing = { t: 0, dur: Math.max(0.2, cd * 0.8), aim, hit: false, fx: false };
    this.sound.play('swing');
  }

  applySwing(s) {
    const p = this.player, dmg = 26 * p.st.dmg; let hits = 0;
    const dir = new THREE.Vector3(Math.sin(s.aim), 0, Math.cos(s.aim));
    for (const e of this.enemies) {
      if (e.dying) continue;
      const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d - e.radius > 3.3) continue;
      const a = Math.abs(angDiff(s.aim, Math.atan2(dx, dz)));
      if (a > 1.35 && d > e.radius + 0.8) continue;
      this.dmgEnemy(e, dmg * rnd(0.9, 1.15), 7, p.pos); hits++;
      if (p.st.leech) p.hp = Math.min(p.maxHp, p.hp + p.st.leech);
    }
    if (hits) { this.sound.play('hit'); this.shake = Math.max(this.shake, 0.12 + Math.min(0.2, hits * 0.05)); }
  }

  tryPower() {
    const p = this.player;
    if (p.powerCd > 0 || p.dashT > 0) return;
    p.powerCd = p.st.pcd; const mv = this.moveVec();
    const aim = this.aimAngle(mv); p.yaw = aim;
    const id = p.st.power;
    if (id === 'gold') {
      this.sound.play('gold'); p.shield = 4; this.fx.bubble(p.pos, 1.6, 4, 0xffd34a);
      this.fx.ring(p.pos, 8, 0.7, 0xffd34a); this.fx.ring(p.pos, 5, 0.5, 0xfff2b0, 0.3); this.shake = 0.7;
      for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, s = rnd(4, 11); this.magic.emit({ x: p.pos.x, y: 1, z: p.pos.z, vx: Math.cos(a) * s, vy: rnd(3, 8), vz: Math.sin(a) * s, life: rnd(0.6, 1.1), size: rnd(0.3, 0.6), size2: 0.1, color: GOLD, grav: 14, drag: 0.6 }); }
      for (const e of this.enemies) {
        if (e.dying) continue; const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
        if (d < 8 + e.radius) { this.dmgEnemy(e, 55 * p.st.dmg, 14, p.pos, 1.0); if (e.type !== 'herod') e.stun = Math.max(e.stun, 0.9); }
      }
    } else if (id === 'incense') {
      this.sound.play('incense');
      const c = this.nearestEnemy(14), tx = c ? c.pos.x : p.pos.x + Math.sin(aim) * 7, tz = c ? c.pos.z : p.pos.z + Math.cos(aim) * 7;
      this.clouds.push({ pos: new THREE.Vector3(tx, 0, tz), r: 5.8, t: 6, tick: 0 });
      this.fx.ring(new THREE.Vector3(tx, 0, tz), 5.8, 0.8, 0xe7d6ff);
      this.fx.disc(new THREE.Vector3(tx, 0, tz), 5.8, 6, 0xb8a0ff, 0.12);
      for (let i = 0; i < 30; i++) this.magic.emit({ x: p.pos.x, y: 1.5, z: p.pos.z, vx: Math.sin(aim) * rnd(3, 10), vy: rnd(0, 2), vz: Math.cos(aim) * rnd(3, 10), life: 0.7, size: 0.6, size2: 0.1, color: { r: 0.9, g: 0.85, b: 1 }, drag: 2 });
    } else {
      this.sound.play('myrrh'); this.sound.play('heal');
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.4);
      this.fx.beam(p.pos, aim, 26, 2.0, 0xbfe8ff, 0.45); this.fx.ring(p.pos, 3.5, 0.6, 0x9fffc0); this.shake = 0.35;
      const dir = new THREE.Vector3(Math.sin(aim), 0, Math.cos(aim));
      for (const e of this.enemies) {
        if (e.dying) continue; const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, al = dx * dir.x + dz * dir.z, pe = Math.abs(dx * dir.z - dz * dir.x);
        if (al > -1 && al < 26 && pe < 1.0 + e.radius) this.dmgEnemy(e, 75 * p.st.dmg, 6, p.pos, 0.6);
      }
      for (let i = 0; i < 70; i++) { const a = Math.random() * 6.283; this.magic.emit({ x: p.pos.x + Math.cos(a) * 0.9, y: rnd(0, 1.5), z: p.pos.z + Math.sin(a) * 0.9, vy: rnd(1.5, 4), life: 1, size: 0.4, size2: 0.05, color: { r: 0.6, g: 1, b: 0.7 } }); }
      for (let i = 0; i < 40; i++) { const s = rnd(2, 26); this.magic.emit({ x: p.pos.x + dir.x * s, y: 1.3, z: p.pos.z + dir.z * s, vx: rnd(-1, 1), vy: rnd(0, 2), vz: rnd(-1, 1), life: 0.6, size: 0.7, size2: 0.1, color: { r: 0.75, g: 0.92, b: 1 } }); }
    }
  }

  tryDash(mv) {
    const p = this.player;
    if (p.dashCd > 0 || p.dashT > 0) return;
    p.dashT = 0.2; p.dashCd = 1.1; p.invuln = Math.max(p.invuln, 0.32); p.swing = null;
    if (mv.l > 0.1) p.dashDir.set(mv.x / mv.l, 0, mv.z / mv.l); else p.dashDir.set(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    this.sound.play('dash');
    for (let i = 0; i < 24; i++) this.dust.emit({ x: p.pos.x + rnd(-0.4, 0.4), y: rnd(0.1, 0.8), z: p.pos.z + rnd(-0.4, 0.4), vx: rnd(-1.5, 1.5), vy: rnd(0.2, 1.5), vz: rnd(-1.5, 1.5), life: 0.7, size: 0.8, size2: 2, alpha: 0.5, color: DUST, drag: 2 });
  }

  hurtPlayer(dmg, from, kb = 5) {
    const p = this.player;
    if (!p || p.invuln > 0 || p.dead || (this.state !== 'play' && this.state !== 'clear')) return false;
    if (p.shield > 0) { dmg *= 0.25; this.sound.play('clang'); p.invuln = 0.15; } else { p.invuln = 0.5; p.hurt = 0.25; this.sound.play('hurt'); this.ui.hurt(); }
    p.hp -= dmg; this.shake = Math.max(this.shake, 0.35);
    const d = p.pos.clone().sub(from).setY(0); if (d.lengthSq() < 0.001) d.set(0, 0, 1); d.normalize(); p.kb.add(d.multiplyScalar(kb));
    for (let i = 0; i < 8; i++) this.magic.emit({ x: p.pos.x, y: 1.2, z: p.pos.z, vx: rnd(-4, 4), vy: rnd(1, 4), vz: rnd(-4, 4), life: 0.35, size: 0.4, size2: 0.05, color: { r: 1, g: 0.3, b: 0.2 }, grav: 10 });
    if (p.hp <= 0) { p.hp = 0; p.dead = 1; this.state = 'dead'; this.deadT = 1.6; this.sound.play('fail'); this.sound.setIntensity(0.05); }
    return true;
  }

  // ---------------- animation ----------------
  animateHumanoid(rig, speedN, dt, a) {
    a.phase = (a.phase || 0) + dt * (4 + speedN * 7);
    const s = Math.sin(a.phase) * 0.85 * Math.min(1, speedN);
    if (rig.legL) { rig.legL.rotation.x = s; rig.legR.rotation.x = -s; }
    if (rig.upper) rig.upper.position.y = 0.9 + Math.abs(Math.sin(a.phase)) * 0.05 * Math.min(1, speedN);
    if (rig.cape) rig.cape.rotation.x = 0.15 + Math.min(1, speedN) * 0.35 + Math.sin(a.phase * 0.7) * 0.05;
    if (rig.censer) rig.censer.rotation.z = Math.sin(this.time * 3) * 0.2;
  }

  poseAttack(rig, k) { // k in 0..1 (swing progress). Returns after setting arm pose
    const e = ease(k);
    rig.armR.rotation.x = lerp(-2.7, -0.5, e); rig.armR.rotation.z = lerp(0.9, -0.7, e); rig.upper.rotation.y = lerp(0.6, -0.55, e);
  }
  poseIdleArm(rig, base = -1.0) { rig.armR.rotation.x = base; rig.armR.rotation.z = 0; rig.upper.rotation.y = 0; }

  gallop(horse, speedN, dt, a) {
    a.phase += dt * (6 + speedN * 8);
    horse.legs.forEach((l, i) => { l.rotation.x = Math.sin(a.phase + (i < 2 ? 0 : 2.2) + (i % 2) * 0.5) * 0.9 * Math.min(1, speedN); });
    if (horse.tail) horse.tail.rotation.x = 0.7 + Math.sin(a.phase * 0.5) * 0.15;
  }

  // ---------------- main update ----------------
  update(dtRaw) {
    if (this.paused || this.state === 'idle') return;
    this.time += dtRaw;
    let dt = Math.min(dtRaw, 0.05);
    if (this.slow > 0) { this.slow -= dtRaw; dt *= 0.3; }
    if (this.mouse.active > 0) this.mouse.active -= dtRaw;
    if (this.state === 'cine') { this.updateCine(dt); this.dust.update(dt); this.magic.update(dt); this.fx.update(dt); return; }
    const p = this.player; if (!p) return;
    const mv = this.moveVec();

    // timers
    p.atkCd -= dt; p.dashCd -= dt; p.powerCd -= dt; p.invuln -= dt; p.shield -= dt; p.hurt -= dt;
    const canAct = (this.state === 'play' || this.state === 'clear') && !p.dead;

    // input actions
    if (canAct) {
      if (this.mouse.down || this.touchIn.attack || this.keys.has('j')) this.tryAttack(mv);
      if (this.wantPower || this.touchIn.power) this.tryPower();
      if (this.wantDash || this.touchIn.dash) this.tryDash(mv);
    }
    this.wantPower = this.wantDash = false; this.touchIn.power = this.touchIn.dash = false;

    // movement
    const spd = p.st.speed;
    if (p.dashT > 0) { p.dashT -= dt; p.vel.copy(p.dashDir).multiplyScalar(22); if (Math.random() < 0.8) this.dust.emit({ x: p.pos.x, y: 0.3, z: p.pos.z, vy: 0.5, life: 0.5, size: 0.7, size2: 1.5, alpha: 0.4, color: DUST }); }
    else if (canAct) { const m = p.swing ? 0.6 : 1; p.vel.set(mv.x * spd * m, 0, mv.z * spd * m); }
    else p.vel.set(0, 0, 0);
    p.pos.x += (p.vel.x + p.kb.x) * dt; p.pos.z += (p.vel.z + p.kb.z) * dt; p.kb.multiplyScalar(Math.max(0, 1 - 8 * dt));
    p.pos.x = clamp(p.pos.x, -11, 11); p.pos.z = clamp(p.pos.z, -30, 9);
    p.speedN = lerp(p.speedN, p.dashT > 0 ? 1.4 : Math.hypot(p.vel.x, p.vel.z) / 7, 0.2);

    // facing + swing
    if (!p.swing && !p.dead) {
      let target = p.yaw;
      if (p.dashT > 0 || mv.l > 0.1) {
        if (!this.isTouch && this.mouse.active > 0) target = this.aimAngle(mv); else if (this.nearestEnemy(7) && canAct) target = this.aimAngle(mv); else target = Math.atan2(mv.x, mv.z);
      } else if (canAct) target = this.aimAngle(mv);
      p.yaw += angDiff(p.yaw, target) * Math.min(1, dt * 14);
    }
    p.rig.root.rotation.y = p.yaw;
    if (p.swing) {
      const s = p.swing; s.t += dt; const k = clamp(s.t / s.dur, 0, 1);
      this.poseAttack(p.rig, k);
      if (!s.fx && k > 0.3) { s.fx = true; this.fx.slash(p.pos, s.aim, 3.4, 2.4, p.st.power === 'myrrh' ? 0xbfe8ff : p.st.power === 'incense' ? 0xe0d0ff : 0xffe08a); }
      if (!s.hit && k > 0.42) { s.hit = true; this.applySwing(s); }
      if (k >= 1) { p.swing = null; this.poseIdleArm(p.rig); }
    }
    if (p.dead) { p.dead += dt * 1.6; p.rig.root.rotation.x = -Math.min(1.5, p.dead * 1.5); p.pos.y = Math.min(0.5, p.dead * 0.3) * 0.2; }
    else this.animateHumanoid(p.rig, p.speedN, dt, p);
    if (p.shield > 0 && Math.random() < 0.5) this.magic.emit({ x: p.pos.x + rnd(-1, 1), y: rnd(0.2, 2), z: p.pos.z + rnd(-1, 1), vy: 1, life: 0.6, size: 0.3, size2: 0.05, color: GOLD });
    if (p.st.power === 'myrrh' && p.hp < p.maxHp && Math.random() < 0.05) this.magic.emit({ x: p.pos.x + rnd(-0.5, 0.5), y: 0.3, z: p.pos.z + rnd(-0.5, 0.5), vy: 1.5, life: 0.9, size: 0.25, size2: 0.05, color: { r: 0.6, g: 1, b: 0.7 } });

    // level logic
    if (this.state === 'play') this.updateSpawning(dt);
    // incense clouds
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i]; c.t -= dt; c.tick -= dt;
      for (let k = 0; k < 2; k++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * c.r; this.dust.emit({ x: c.pos.x + Math.cos(a) * r, y: rnd(0.2, 0.8), z: c.pos.z + Math.sin(a) * r, vx: rnd(-0.5, 0.5), vy: rnd(0.5, 1.4), vz: rnd(-0.5, 0.5), life: rnd(1.5, 2.6), size: 2.5, size2: 5, alpha: 0.32, color: { r: 0.88, g: 0.82, b: 0.98 } }); }
      if (c.tick <= 0) {
        c.tick = 0.5;
        for (const e of this.enemies) { if (e.dying) continue; if (Math.hypot(e.pos.x - c.pos.x, e.pos.z - c.pos.z) < c.r + e.radius) { this.dmgEnemy(e, 9 * p.st.dmg, 0, c.pos, 0.7); e.slow = 0.6; e.cloud = 0.6; } }
      }
      if (c.t <= 0) this.clouds.splice(i, 1);
    }

    this.updateEnemies(dt);

    // state transitions
    if (this.state === 'play' && !this.boss && this.queue.length === 0 && this.alive() === 0 && this.level < LEVELS.length - 1) {
      this.state = 'clear'; this.clearT = 2.6; this.ui.banner(-1); this.sound.play('levelup');
    } else if (this.state === 'clear') { this.clearT -= dt; if (this.clearT <= 0) { this.beginLevel(this.level + 1); } }
    else if (this.state === 'dead') { this.deadT -= dtRaw; if (this.deadT <= 0 && !this.failShown) { this.failShown = true; this.ui.fail(); } }
    else if (this.state === 'won') { this.wonT -= dtRaw; if (this.wonT <= 0 && !this.winShown) { this.winShown = true; this.ui.victory(); } }
    if (this.state !== 'dead') this.failShown = false; if (this.state !== 'won') this.winShown = false;

    this.ambient(dt);
    this.updateCamera(dt);
    this.dust.update(dt); this.magic.update(dt); this.fx.update(dt);
    this.hudT -= dtRaw; if (this.hudT <= 0) { this.hudT = 0.06; this.pushHud(); }
  }

  ambient(dt) {
    this.ambT = (this.ambT || 0) - dt;
    if (this.ambT > 0) return; this.ambT = 0.06;
    const p = this.player;
    this.dust.emit({ x: p.pos.x + rnd(-20, 20), y: rnd(0.5, 6), z: p.pos.z + rnd(-30, 10), vx: rnd(2, 4), vy: rnd(-0.2, 0.3), vz: rnd(-0.5, 0.5), life: 5, size: rnd(0.15, 0.3), size2: 0.2, alpha: 0.35, color: { r: 1, g: 0.85, b: 0.6 } });
  }

  updateSpawning(dt) {
    if (this.boss) return;
    this.spawnT -= dt;
    if (this.queue.length && this.spawnT <= 0 && this.alive() < this.maxAlive) {
      const type = this.queue.shift(), p = this.player;
      const side = Math.random() < 0.2 ? (Math.random() < 0.5 ? -1 : 1) : 0;
      const x = side ? side * 24 : rnd(-12, 12), z = side ? p.pos.z - rnd(8, 24) : p.pos.z - rnd(30, 38);
      this.spawnEnemy(type, x, Math.max(-62, z));
      this.spawnT = this.interval * rnd(0.6, 1.2);
    }
  }

  updateEnemies(dt) {
    const p = this.player;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      // flash
      if (e.flash > 0) {
        e.flash -= dt;
        e.mats.forEach((m) => { if (m.emissive) { if (e.flash > 0) { m.emissive.setRGB(1, 0.5, 0.35); m.emissiveIntensity = 0.9; } else { m.emissive.copy(m.userData.e); m.emissiveIntensity = m.userData.ei; } } });
      }
      if (e.dying) {
        e.dying -= dt; const k = 1 - e.dying / 0.95;
        e.mats.forEach((m) => { m.opacity = Math.max(0, 1 - k * 1.25); });
        e.root.position.y += dt * 0.6; e.root.scale.multiplyScalar(1 - dt * 0.35);
        this.emitDust(e, e.type === 'soldier' ? 2 : 6, 1);
        if (e.dying <= 0) { this.scene.remove(e.root); this.enemies.splice(i, 1); if (e === this.boss) this.boss = null; }
        continue;
      }
      if (e.slow > 0) e.slow -= dt;
      const slowF = e.slow > 0 ? 0.45 : 1;
      const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, dist = Math.hypot(dx, dz) || 0.001, dirx = dx / dist, dirz = dz / dist;
      e.cd -= dt;
      let mvx = 0, mvz = 0, sp = 0, face = Math.atan2(dirx, dirz);
      if (e.stun > 0) { e.stun -= dt; }
      else if (e.type === 'soldier') {
        if (e.state === 'chase') {
          mvx = dirx; mvz = dirz; sp = e.speed * slowF;
          if (dist < 1.9 + e.radius && e.cd <= 0 && !p.dead) { e.state = 'wind'; e.stateT = 0.5; }
        } else if (e.state === 'wind') {
          e.stateT -= dt; this.poseAttack(e.rig, clamp(1 - e.stateT / 0.5, 0, 1) * 0.45);
          if (e.stateT <= 0) {
            if (dist < 2.5 + e.radius) { this.hurtPlayer(e.dmg, e.pos, 4); }
            this.sound.play('clang'); e.state = 'recover'; e.stateT = 0.5; e.cd = 1.3;
          }
        } else if (e.state === 'recover') { e.stateT -= dt; this.poseAttack(e.rig, 1); if (e.stateT <= 0) { e.state = 'chase'; this.poseIdleArm(e.rig, -1.1); } }
      } else if (e.type === 'horse' || e.type === 'chariot') {
        const big = e.type === 'chariot';
        if (e.state === 'approach') {
          mvx = dirx; mvz = dirz; sp = e.speed * 0.7 * slowF;
          if (dist < (big ? 17 : 13) || e.stateT > 5) { e.state = 'charge'; e.stateT = big ? 1.5 : 1.2; e.dir.set(dirx, 0, dirz); e.hitDone = false; }
          e.stateT += dt;
        } else if (e.state === 'charge') {
          e.stateT -= dt; mvx = e.dir.x; mvz = e.dir.z; sp = e.speed * 1.3 * slowF; face = Math.atan2(e.dir.x, e.dir.z);
          if (!e.hitDone && dist < e.radius + 0.9 && !p.dead) { if (this.hurtPlayer(e.dmg, e.pos, big ? 12 : 8) || p.invuln > 0) e.hitDone = true; }
          if (e.stateT <= 0) { e.state = 'turn'; e.stateT = big ? 1.0 : 0.7; }
        } else { e.stateT -= dt; mvx = e.dir.x; mvz = e.dir.z; sp = e.speed * 0.4 * slowF; if (e.stateT <= 0) { e.state = 'approach'; e.stateT = 0; } }
        e.dust = (e.dust || 0) - dt;
        if (e.dust <= 0 && sp > 3) { e.dust = 0.08; this.dust.emit({ x: e.pos.x, y: 0.2, z: e.pos.z, vx: rnd(-1, 1), vy: rnd(0.5, 1.5), vz: rnd(-1, 1), life: 0.8, size: 0.7, size2: 2, alpha: 0.35, color: DUST }); }
      } else if (e.type === 'herod') { ({ mvx, mvz, sp, face } = this.updateHerod(e, dt, dirx, dirz, dist, slowF, face)); }

      // separation (soldiers & boss summons)
      if (e.type === 'soldier') {
        for (const o of this.enemies) {
          if (o === e || o.dying || o.type !== 'soldier') continue;
          const sx = e.pos.x - o.pos.x, sz = e.pos.z - o.pos.z, d = Math.hypot(sx, sz);
          if (d < 1.2 && d > 0.001) { e.pos.x += (sx / d) * (1.2 - d) * 4 * dt; e.pos.z += (sz / d) * (1.2 - d) * 4 * dt; }
        }
      }
      e.pos.x += (mvx * sp + e.kb.x) * dt; e.pos.z += (mvz * sp + e.kb.z) * dt; e.kb.multiplyScalar(Math.max(0, 1 - 6 * dt));
      e.pos.z = Math.min(e.pos.z, 12); e.pos.x = clamp(e.pos.x, -45, 45);
      e.speedN = sp / 6;
      e.yaw += angDiff(e.yaw, face) * Math.min(1, dt * (e.type === 'soldier' ? 10 : 6)); e.root.rotation.y = e.yaw;
      // animation
      if (e.type === 'soldier' || e.type === 'herod') {
        if (e.state === 'chase' || e.state === 'approach') this.poseIdleArm(e.rig, -1.1);
        this.animateHumanoid(e.rig, e.speedN, dt, e);
      } else if (e.type === 'horse') { this.gallop(e.rig.horse, sp / 8, dt, e); }
      else { this.gallop(e.rig.horses[0], sp / 8, dt, e); e.rig.horses[1].legs.forEach((l, k) => { l.rotation.x = e.rig.horses[0].legs[k].rotation.x; }); e.rig.wheels.forEach((w) => { w.rotation.x += sp * dt / 0.6; }); }
    }
  }

  updateHerod(e, dt, dirx, dirz, dist, slowF, face) {
    const p = this.player; let mvx = 0, mvz = 0, sp = 0; const hpK = e.hp / e.maxHp, r = e.rig;
    e.speed = TYPES.herod.speed * (hpK < 0.5 ? 1.3 : 1);
    // phase summons
    const ph = hpK < 0.33 ? 2 : hpK < 0.66 ? 1 : 0;
    if (ph > e.phaseN && e.state !== 'enter') { e.phaseN = ph; this.sound.play('boss'); this.shake = 0.8; this.summon(e, 4); }
    e.special -= dt;
    switch (e.state) {
      case 'enter': mvz = 1; sp = 6; e.stateT += dt; if (e.pos.z > -20) { e.state = 'chase'; } this.animateRigWalk(r, e); break;
      case 'chase':
        mvx = dirx; mvz = dirz; sp = e.speed * slowF; this.poseIdleArm(r, -1.2);
        if (e.special <= 0 && dist < 22) { const roll = Math.random(); if (roll < 0.5) { e.state = 'slamWind'; e.stateT = 1.2; this.sound.play('warn'); e.tele = this.fx.disc(e.pos, 9.5, 1.2, 0xff2020, 0.35); } else { e.state = 'dashWind'; e.stateT = 0.8; e.dir.set(dirx, 0, dirz); this.sound.play('warn'); } e.special = ph >= 1 ? 5 : 7; }
        else if (dist < 4.6 && e.cd <= 0) { e.state = 'swingWind'; e.stateT = 0.75; }
        break;
      case 'swingWind': {
        e.stateT -= dt; this.poseAttack(r, clamp(1 - e.stateT / 0.75, 0, 0.5) * 0.8);
        if (e.stateT <= 0) {
          this.sound.play('swing'); this.fx.slash(e.pos, e.yaw, 5.4, 2.4, 0xff6040);
          if (dist < 5.8 && Math.abs(angDiff(e.yaw, Math.atan2(dirx, dirz))) < 1.1) this.hurtPlayer(e.dmg, e.pos, 9);
          e.state = 'recover'; e.stateT = 0.6; e.cd = 1.0;
        } break;
      }
      case 'slamWind': {
        e.stateT -= dt; r.armR.rotation.x = lerp(-0.6, -3.0, 1 - Math.max(0, e.stateT) / 1.2); r.armL.rotation.x = r.armR.rotation.x;
        if (e.stateT <= 0) {
          this.sound.play('slam'); this.shake = 1; this.fx.ring(e.pos, 10, 0.6, 0xff6a30); this.fx.ring(e.pos, 6, 0.4, 0xffd060, 0.3);
          if (dist < 9.5 + 0.5) this.hurtPlayer(32, e.pos, 14);
          for (let i = 0; i < 80; i++) { const a = Math.random() * 6.283, s = rnd(4, 11); this.dust.emit({ x: e.pos.x, y: 0.3, z: e.pos.z, vx: Math.cos(a) * s, vy: rnd(0.5, 3), vz: Math.sin(a) * s, life: 1.2, size: 1, size2: 3, alpha: 0.5, color: DUST, drag: 2 }); }
          if (this.alive() < 9) this.summon(e, 2 + ph);
          r.armL.rotation.x = -0.6; e.state = 'recover'; e.stateT = 0.9; e.cd = 0.8;
        } break;
      }
      case 'dashWind': e.stateT -= dt; r.upper.rotation.x = 0.4; face = Math.atan2(e.dir.x, e.dir.z); if (e.stateT <= 0) { e.state = 'dash'; e.stateT = 0.8; e.hitDone = false; this.sound.play('horse'); } break;
      case 'dash':
        e.stateT -= dt; mvx = e.dir.x; mvz = e.dir.z; sp = 17; face = Math.atan2(e.dir.x, e.dir.z);
        if (!e.hitDone && dist < 3.2) { e.hitDone = true; this.hurtPlayer(22, e.pos, 10); }
        if (e.stateT <= 0) { r.upper.rotation.x = 0; e.state = 'recover'; e.stateT = 0.7; }
        break;
      default: e.stateT -= dt; this.poseIdleArm(r, -0.9); if (e.stateT <= 0) e.state = 'chase';
    }
    if (e.state !== 'enter') e.pos.z = Math.min(e.pos.z, 11);
    return { mvx, mvz, sp, face };
  }
  animateRigWalk() {}

  summon(e, n) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + Math.random(), s = this.spawnEnemy('soldier', e.pos.x + Math.cos(a) * 5, e.pos.z + Math.sin(a) * 5);
      s.cd = 1;
      for (let k = 0; k < 14; k++) this.magic.emit({ x: s.pos.x, y: rnd(0, 2), z: s.pos.z, vy: rnd(1, 4), life: 0.8, size: 0.6, size2: 0.1, color: { r: 1, g: 0.3, b: 0.2 } });
    }
  }

  // ---------------- camera & hud ----------------
  updateCamera(dt) {
    const p = this.player, cam = this.camera;
    const tx = p.pos.x * 0.85, tz = p.pos.z;
    const desired = new THREE.Vector3(tx, 7.2, tz + 10), look = new THREE.Vector3(tx, 0.6, tz - 4);
    const k = 1 - Math.exp(-6 * dt);
    this.camPos.lerp(desired, k); this.camLook.lerp(look, k);
    cam.position.copy(this.camPos);
    if (this.shake > 0.001) { cam.position.x += rnd(-1, 1) * this.shake * 0.5; cam.position.y += rnd(-1, 1) * this.shake * 0.4; this.shake *= Math.exp(-7 * dt); }
    cam.lookAt(this.camLook);
  }

  hudState() {
    const p = this.player; if (!p) return null;
    let remaining = this.queue.length + this.alive(); if (this.boss) remaining = this.alive();
    return {
      hp: p.hp, maxHp: p.maxHp, level: this.level + 1, remaining, boss: this.boss && !this.boss.dying ? this.boss.hp / this.boss.maxHp : (this.boss ? 0 : null),
      power: clamp(p.powerCd / p.st.pcd, 0, 1), dash: clamp(p.dashCd / 1.1, 0, 1), shield: p.shield > 0,
    };
  }
  pushHud() { const h = this.hudState(); if (h) this.ui.hud(h); }

  pause(v) { this.paused = v; if (v) { this.keys.clear(); this.mouse.down = false; } }
}
