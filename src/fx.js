import * as THREE from 'three';
import { glowTexture } from './models.js';

// GPU point-sprite particle system with per-particle size / alpha
export class Particles {
  constructor(scene, max = 1500, additive = false) {
    this.max = max; this.next = 0;
    const g = (this.geo = new THREE.BufferGeometry());
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.s0 = new Float32Array(max); this.s1 = new Float32Array(max); this.a0 = new Float32Array(max);
    this.rgb = new Float32Array(max * 3); this.grav = new Float32Array(max); this.drag = new Float32Array(max);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: glowTexture() }, scale: { value: 700 } },
      vertexShader: `attribute float size; attribute vec4 color; varying vec4 vC; uniform float scale;
        void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec4 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC.rgb, vC.a * t.a); }`,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    scene.add(this.points);
  }
  setScale(s) { this.mat.uniforms.scale.value = s; }
  emit(o) {
    const i = this.next; this.next = (this.next + 1) % this.max;
    this.pos[i * 3] = o.x; this.pos[i * 3 + 1] = o.y; this.pos[i * 3 + 2] = o.z;
    this.vel[i * 3] = o.vx || 0; this.vel[i * 3 + 1] = o.vy || 0; this.vel[i * 3 + 2] = o.vz || 0;
    this.life[i] = this.maxLife[i] = o.life || 1; this.s0[i] = o.size || 0.5; this.s1[i] = o.size2 ?? o.size ?? 0.5; this.a0[i] = o.alpha ?? 1;
    const c = o.color || { r: 1, g: 1, b: 1 }; this.rgb[i * 3] = c.r; this.rgb[i * 3 + 1] = c.g; this.rgb[i * 3 + 2] = c.b;
    this.grav[i] = o.grav || 0; this.drag[i] = o.drag || 0;
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.size[i] = 0; continue; }
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.size[i] = 0; this.col[i * 4 + 3] = 0; continue; }
      const k = 1 - this.life[i] / this.maxLife[i], dr = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i * 3] *= dr; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * dr - this.grav[i] * dt; this.vel[i * 3 + 2] *= dr;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * k;
      this.col[i * 4] = this.rgb[i * 3]; this.col[i * 4 + 1] = this.rgb[i * 3 + 1]; this.col[i * 4 + 2] = this.rgb[i * 3 + 2];
      this.col[i * 4 + 3] = this.a0[i] * Math.min(1, k * 8) * (1 - k * k);
    }
    const a = this.geo.attributes; a.position.needsUpdate = a.color.needsUpdate = a.size.needsUpdate = true;
  }
  clear() { this.life.fill(0); }
}

// Short-lived meshes (slash arcs, rings, beams) with per-frame callbacks
export class Effects {
  constructor(scene) { this.scene = scene; this.list = []; }
  add(obj, life, fn) { this.scene.add(obj); this.list.push({ obj, life, max: life, fn }); return obj; }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i]; e.life -= dt;
      const k = 1 - Math.max(0, e.life) / e.max;
      e.fn(e.obj, k);
      if (e.life <= 0) { this.scene.remove(e.obj); if (e.obj.material) e.obj.material.dispose(); if (e.obj.geometry && e.obj.userData.ownGeo) e.obj.geometry.dispose(); this.list.splice(i, 1); }
    }
  }
  clear() { for (const e of this.list) { this.scene.remove(e.obj); if (e.obj.material) e.obj.material.dispose(); } this.list.length = 0; }

  slash(pos, angle, range, arc, color = 0xfff0b0) {
    const geo = new THREE.RingGeometry(range * 0.62, range, 20, 1, -arc / 2, arc); geo.userData = {};
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = angle - Math.PI / 2; m.position.set(pos.x, 1.2, pos.z); m.userData.ownGeo = true;
    return this.add(m, 0.22, (o, k) => { o.material.opacity = 0.6 * (1 - k); o.scale.setScalar(0.85 + k * 0.3); });
  }
  ring(pos, radius, life, color = 0xffd060, y = 0.15, thick = 0.12) {
    const geo = new THREE.RingGeometry(1 - thick, 1, 48); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(pos.x, y, pos.z); m.userData.ownGeo = true;
    return this.add(m, life, (o, k) => { const e = 1 - Math.pow(1 - k, 3); o.scale.setScalar(Math.max(0.01, radius * e)); o.material.opacity = 0.9 * (1 - k); });
  }
  disc(pos, radius, life, color = 0xff2020, opacity = 0.35) {
    const geo = new THREE.CircleGeometry(1, 40); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(pos.x, 0.12, pos.z); m.userData.ownGeo = true;
    return this.add(m, life, (o, k) => { o.scale.setScalar(Math.max(0.01, radius * (0.2 + 0.8 * k))); o.material.opacity = opacity * (0.5 + 0.5 * k); });
  }
  beam(pos, angle, length, width, color = 0xfff2b0, life = 0.4) {
    const geo = new THREE.BoxGeometry(width, 0.4, length); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.set(pos.x + Math.sin(angle) * length / 2, 1.3, pos.z + Math.cos(angle) * length / 2); m.rotation.y = angle; m.userData.ownGeo = true;
    return this.add(m, life, (o, k) => { o.scale.x = 1 - k * 0.8; o.scale.y = 1 + k * 3; o.material.opacity = 0.95 * (1 - k); });
  }
  bubble(follow, radius, life, color = 0xffd34a) {
    const geo = new THREE.SphereGeometry(radius, 20, 14); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.userData.ownGeo = true;
    return this.add(m, life, (o, k) => { o.position.set(follow.x, 1.2, follow.z); o.material.opacity = 0.28 * (k < 0.85 ? 1 : (1 - k) / 0.15) * (0.8 + 0.2 * Math.sin(k * 60)); });
  }
}
