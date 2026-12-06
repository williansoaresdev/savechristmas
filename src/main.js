import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LANGS, detectLang, setLang, getLang, t } from './i18n.js';
import { Sound } from './audio.js';
import { buildWorld, buildMagus, makeBackdropCanvas, mat } from './models.js';
import { Game, MAGI } from './game.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const params = new URLSearchParams(location.search);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const quality = params.get('q') || (isTouch || innerWidth < 700 ? 'low' : 'high');
document.body.classList.toggle('touch', isTouch);

// ---------------- renderer ----------------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const pr = () => Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1.5 : 2);
renderer.setPixelRatio(pr());

const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 1200);
const gameScene = new THREE.Scene();
const selectScene = new THREE.Scene();
const selCam = new THREE.PerspectiveCamera(40, 1, 0.1, 200);

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(gameScene, camera);
composer.addPass(renderPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.5, 0.65, 0.82);
composer.addPass(bloom);
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - 0.5; float v = smoothstep(0.35, 0.95, length(d * vec2(1.1, 1.0)));
      c.rgb *= 1.0 - v * 0.55; c.rgb = mix(vec3(dot(c.rgb, vec3(0.3,0.59,0.11))), c.rgb, 1.08); c.rgb *= vec3(1.03, 1.0, 0.96); gl_FragColor = c; }`,
}));
composer.addPass(new OutputPass());

// ---------------- scenes ----------------
const world = buildWorld(gameScene, quality);
const sound = new Sound();

// backdrop (static desert mountains image)
const backdrop = makeBackdropCanvas();
$('bg').style.backgroundImage = `url(${backdrop.toDataURL('image/jpeg', 0.88)})`;

// select scene
const selState = { idx: 0, figs: [], time: 0 };
const IDS = ['melchior', 'gaspar', 'balthazar'];
(function buildSelect() {
  const bgTex = new THREE.CanvasTexture(backdrop); bgTex.colorSpace = THREE.SRGBColorSpace;
  selectScene.background = bgTex;
  selectScene.add(new THREE.HemisphereLight(0xffc89a, 0x3a2050, 1.4));
  const key = new THREE.DirectionalLight(0xffb070, 3); key.position.set(-6, 8, 8); selectScene.add(key);
  const rim = new THREE.DirectionalLight(0x8aa0ff, 1.4); rim.position.set(6, 5, -8); selectScene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 40), mat('#4a2c3a', { roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; selectScene.add(floor);
  IDS.forEach((id, i) => {
    const rig = buildMagus(id); const g = new THREE.Group(); g.add(rig.root);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 0.25, 24), new THREE.MeshStandardMaterial({ color: '#2a1c3a', metalness: 0.5, roughness: 0.4 }));
    ped.position.y = 0.1; g.add(ped);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.03, 8, 40), new THREE.MeshBasicMaterial({ color: MAGI[id].color })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.24; g.add(ring);
    rig.root.position.y = 0.22; selectScene.add(g);
    selState.figs.push({ id, rig, g, ring, spot: null });
  });
  const spot = new THREE.SpotLight(0xffe0a0, 30, 20, 0.5, 0.6, 1.2); spot.position.set(0, 9, 4); selectScene.add(spot, spot.target); selState.spot = spot;
})();

const ui = {
  hud(h) { updateHud(h); },
  banner(n, boss) {
    const b = $('banner');
    if (n === -1) b.innerHTML = t().levelClear; else if (boss) b.innerHTML = `${t().boss}<small>${t().go}</small>`; else b.innerHTML = `${t().level} ${n}<small>${t().go}</small>`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  },
  caption(i) {
    const c = $('caption'), bars = $('bars');
    clearTimeout(ui._ct);
    if (!i) { c.classList.remove('on'); bars.classList.remove('on'); return; }
    bars.classList.add('on');
    c.classList.remove('on'); ui._ct = setTimeout(() => { c.textContent = i === 1 ? t().place : i === 2 ? t().sub1 : t().sub2; c.classList.add('on'); }, 350);
  },
  hurt() { const h = $('hurt'); h.classList.add('on'); setTimeout(() => h.classList.remove('on'), 90); },
  bossIntro(cb) {
    const s = $('bossintro'); s.innerHTML = `<div class="t">${t().bossIntro}</div><div class="n">${t().boss}</div>`;
    sound.play('boss'); sound.setIntensity(0.9, true);
    show('bossintro'); setTimeout(() => { hide('bossintro'); cb(); }, 4600);
  },
  fail() { showFail(); },
  victory() { showVictory(); },
  togglePause() { togglePause(); },
};

const game = new Game({ scene: gameScene, camera, sound, ui, canvas, touch: isTouch, quality });

// ---------------- screens ----------------
const SCREENS = ['title', 'mission', 'select', 'bossintro', 'fail', 'victory', 'pause'];
function show(id) { $(id).classList.add('on'); }
function hide(id) { $(id).classList.remove('on'); }
function hideAll() { SCREENS.forEach(hide); }
async function fade(on, ms = 900) { const f = $('fade'); f.style.transitionDuration = ms + 'ms'; f.classList.toggle('on', on); await sleep(ms); }

let view = 'none';
function setView(v) { view = v; canvas.classList.toggle('on', v !== 'none'); renderPass.scene = v === 'select' ? selectScene : gameScene; renderPass.camera = v === 'select' ? selCam : camera; $('bg').style.opacity = v === 'none' ? 1 : 0; }

function angelSVG() {
  let feathers = '';
  for (let s = 0; s < 2; s++) {
    for (let i = 0; i < 9; i++) {
      const th = s === 0 ? 160 + i * 12 : 20 - i * 12, L = 92 + i * 9 - (i > 6 ? (i - 6) * 14 : 0);
      feathers += `<ellipse cx="${L / 2}" cy="0" rx="${L / 2}" ry="${14 + i * 0.6}" transform="translate(150,135) rotate(${th})" fill="url(#wg)" opacity="${0.95 - i * 0.03}"/>`;
    }
  }
  return `<svg class="angel" viewBox="0 0 300 380" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="gl"><stop offset="0" stop-color="#fffbe0" stop-opacity=".95"/><stop offset=".5" stop-color="#ffe9a0" stop-opacity=".35"/><stop offset="1" stop-color="#ffd070" stop-opacity="0"/></radialGradient>
      <linearGradient id="wg" x1="0" x2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#ffe9b8"/></linearGradient>
      <linearGradient id="rb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#ffe6b0"/></linearGradient>
    </defs>
    <circle cx="150" cy="170" r="150" fill="url(#gl)"/>
    ${feathers}
    <path d="M118 140 Q150 122 182 140 L214 345 Q150 372 86 345 Z" fill="url(#rb)"/>
    <path d="M118 140 Q95 190 70 215" stroke="#fff4d8" stroke-width="16" stroke-linecap="round" fill="none"/>
    <path d="M182 140 Q205 190 230 215" stroke="#fff4d8" stroke-width="16" stroke-linecap="round" fill="none"/>
    <circle cx="150" cy="108" r="24" fill="#fff1dc"/>
    <path d="M128 104 Q150 76 172 104 Q150 90 128 104Z" fill="#f4d9a0"/>
    <ellipse cx="150" cy="70" rx="32" ry="8" fill="none" stroke="#ffd45a" stroke-width="4"/>
    <ellipse cx="150" cy="70" rx="32" ry="8" fill="none" stroke="#fff" stroke-width="1.5" opacity=".8"/>
  </svg>`;
}

function renderTitle() {
  const L = t();
  $('title').innerHTML = `
    <h1 class="logo"><small>✦ ✦ ✦</small>Save the<br>Christmas</h1>
    <div class="sub">${L.subtitle}</div>
    <div class="langlabel">${L.chooseLang}</div>
    <div class="langs">${LANGS.map((l) => `<button class="chip ${l.code === getLang() ? 'sel' : ''}" data-l="${l.code}">${l.label}</button>`).join('')}</div>
    <button class="btn" id="startBtn">${L.start}</button>`;
  $('title').querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => { setLang(b.dataset.l); sound.init(); sound.play('click'); renderTitle(); }));
  $('startBtn').addEventListener('click', startMission, { once: true });
}

function waitOrSkip(ms) {
  return new Promise((res) => {
    const done = () => { clearTimeout(tm); window.removeEventListener('pointerdown', done); window.removeEventListener('keydown', done); setTimeout(res, 120); };
    const tm = setTimeout(done, ms);
    setTimeout(() => { window.addEventListener('pointerdown', done); window.addEventListener('keydown', done); }, 500);
  });
}

async function startMission() {
  sound.init(); sound.play('confirm'); sound.startMusic(); sound.setIntensity(0.05);
  $('mute').classList.add('on');
  hide('title');
  await sleep(500);
  const L = t();
  $('mission').innerHTML = `${angelSVG()}<div class="msg" id="msg"></div><div class="hint">${L.tapContinue}</div>`;
  show('mission'); sound.play('angel');
  await sleep(3200);
  for (const line of L.mission) {
    const m = $('msg'); m.style.animation = 'none'; void m.offsetWidth; m.style.animation = ''; m.textContent = line;
    await waitOrSkip(5200);
  }
  await fade(true, 1100); hide('mission');
  await showSelect(); await fade(false, 900);
}

// ---------------- select ----------------
function renderSelectUI() {
  const L = t(), id = IDS[selState.idx], m = L.magi[id], col = MAGI[id].color;
  const powerIcon = { melchior: '👑', gaspar: '💨', balthazar: '✨' };
  $('select').style.setProperty('--c', col);
  $('select').innerHTML = `
    <div class="prompt">${L.magiPrompt}</div>
    <button class="arrow l" aria-label="${L.prev}">‹</button><button class="arrow r" aria-label="${L.next}">›</button>
    <div class="bottom">
      <div class="cards">${IDS.map((k, i) => `<div class="card ${i === selState.idx ? 'sel' : ''}" data-i="${i}" style="--c:${MAGI[k].color}"><div class="n">${L.magi[k].name}</div><div class="g">${powerIcon[k]} ${L.magi[k].gift}</div></div>`).join('')}</div>
      <div class="detail" style="--c:${col}">
        <div><div class="pn">${powerIcon[id]} ${m.powerName}</div><div class="row">${m.powerDesc}</div></div>
        <div><div class="row"><b>${L.passive}</b>${m.passive}</div><div class="row"><b>${L.sword}</b>${L.swordDesc}</div></div>
      </div>
      <button class="btn" id="pick">${L.choose}</button>
    </div>`;
  $('select').querySelectorAll('.card').forEach((c) => c.addEventListener('click', () => { selectIdx(+c.dataset.i); }));
  $('select').querySelector('.arrow.l').addEventListener('click', () => selectIdx((selState.idx + 2) % 3));
  $('select').querySelector('.arrow.r').addEventListener('click', () => selectIdx((selState.idx + 1) % 3));
  $('pick').addEventListener('click', () => pick());
}
function selectIdx(i) { if (i === selState.idx) return; selState.idx = i; sound.play('select'); renderSelectUI(); }
let selectActive = false;
async function showSelect() {
  setView('select'); selectActive = true; sound.setIntensity(0.1);
  renderSelectUI(); show('select'); resize();
}
function pick() {
  if (!selectActive) return; selectActive = false; sound.play('confirm');
  startGame(IDS[selState.idx]);
}
window.addEventListener('keydown', (e) => {
  if (!selectActive) return;
  if (e.key === 'ArrowLeft' || e.key === 'a') selectIdx((selState.idx + 2) % 3);
  else if (e.key === 'ArrowRight' || e.key === 'd') selectIdx((selState.idx + 1) % 3);
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); }
  else if (['1', '2', '3'].includes(e.key)) selectIdx(+e.key - 1);
});

// ---------------- game flow ----------------
let currentId = 'melchior';
async function startGame(id) {
  currentId = id;
  await fade(true, 900); hide('select'); hideAll();
  game.stop(); buildHud(id); $('hud').classList.remove('on');
  setView('game'); document.body.classList.add('playing');
  sound.setIntensity(0.1);
  game.playIntro(id, () => { $('hud').classList.add('on'); });
  await fade(false, 1200);
}

function buildHud(id) {
  const L = t(), m = L.magi[id], c = MAGI[id].color;
  const ic = { melchior: '👑', gaspar: '💨', balthazar: '✨' }[id];
  $('hud').innerHTML = `
    <div class="hpwrap"><div class="hpname" style="color:${c}">${m.name}</div><div class="bar" id="hpbar"><i id="hpfill"></i></div></div>
    <div class="lvl">${L.level} <b id="lv">1</b><span>${L.enemies}: <b id="en">0</b></span></div>
    <div class="boss" id="boss"><div class="bn">${L.boss}</div><div class="bar"><i id="bossfill"></i></div></div>
    ${isTouch ? '' : `<div class="keys">${L.controlsPC}</div>`}
    <div class="abil">
      <div class="ab atk big ready" id="bAtk" style="--col:#fff1b0">⚔<small>${L.btnSword}</small></div>
      <div class="ab" id="bPow" style="--col:${c}">${ic}<small>${L.btnPower}</small><div class="cd" id="cdP"></div></div>
      <div class="ab" id="bDash" style="--col:#cfe3ff">➤<small>${L.btnDash}</small><div class="cd" id="cdD"></div></div>
    </div>`;
  const ti = game.touchIn;
  const hold = (el, k) => { el.addEventListener('pointerdown', (e) => { e.preventDefault(); ti[k] = true; if (e.pointerType === 'mouse') game.mouse.down = k === 'attack'; }); const up = () => { if (k === 'attack') { ti.attack = false; game.mouse.down = false; } }; el.addEventListener('pointerup', up); el.addEventListener('pointerleave', up); el.addEventListener('pointercancel', up); };
  hold($('bAtk'), 'attack'); hold($('bPow'), 'power'); hold($('bDash'), 'dash');
}

function updateHud(h) {
  if (!$('hpfill')) return;
  $('hpfill').style.width = (h.hp / h.maxHp) * 100 + '%'; $('hpbar').classList.toggle('shield', h.shield);
  $('lv').textContent = h.level; $('en').textContent = h.remaining;
  const bo = $('boss'); if (h.boss !== null) { bo.style.display = 'block'; $('bossfill').style.width = Math.max(0, h.boss) * 100 + '%'; } else bo.style.display = 'none';
  $('cdP').style.setProperty('--p', h.power * 360 + 'deg'); $('cdD').style.setProperty('--p', h.dash * 360 + 'deg');
  $('bPow').classList.toggle('ready', h.power <= 0); $('bDash').classList.toggle('ready', h.dash <= 0);
}

function btns(list) { return `<div class="btns">${list.map((b) => `<button class="btn ${b.ghost ? 'ghost' : ''}" data-a="${b.a}">${b.t}</button>`).join('')}</div>`; }

function showFail() {
  const L = t(); $('fail').innerHTML = `<h2>${L.failed}</h2>${btns([{ a: 'retry', t: L.retry }, { a: 'home', t: L.home, ghost: true }])}`;
  show('fail'); wire('fail');
}
function showVictory() {
  const L = t(); sound.play('victory'); setTimeout(() => sound.play('bless'), 1200); sound.setIntensity(0.05);
  const others = IDS.filter((k) => k !== currentId);
  $('victory').innerHTML = `${angelSVG()}<h2>${L.victory}</h2><p>${L.victory2}</p><div class="try">${L.tryOthers}</div>
    ${btns([...others.map((k) => ({ a: 'play:' + k, t: L.magi[k].name })), { a: 'home', t: L.home, ghost: true }])}`;
  show('victory'); wire('victory');
}
function wire(id) {
  $(id).querySelectorAll('button[data-a]').forEach((b) => b.addEventListener('click', async () => {
    sound.play('click'); const a = b.dataset.a;
    if (a === 'retry') { hide(id); await fade(true, 500); game.restart(); $('hud').classList.add('on'); sound.startMusic(); await fade(false, 700); }
    else if (a === 'home') goHome();
    else if (a === 'resume') togglePause();
    else if (a.startsWith('play:')) { hide(id); startGame(a.slice(5)); }
  }, { once: true }));
}
async function goHome() {
  await fade(true, 700); hideAll(); game.stop(); $('hud').classList.remove('on'); document.body.classList.remove('playing');
  ui.caption(0); setView('none'); renderTitle(); show('title'); sound.setIntensity(0.05); await fade(false, 800);
}
let paused = false;
function togglePause() {
  if (!['play', 'clear'].includes(game.state) || $('fail').classList.contains('on')) return;
  paused = !paused; game.pause(paused);
  if (paused) { const L = t(); $('pause').innerHTML = `<h2>${L.paused}</h2>${btns([{ a: 'resume', t: L.resume }, { a: 'home', t: L.home, ghost: true }])}`; show('pause'); wire('pause'); } else hide('pause');
}
document.addEventListener('visibilitychange', () => { if (document.hidden && !paused) togglePause(); });

// mute
$('mute').addEventListener('click', () => { sound.setMuted(!sound.muted); $('mute').textContent = sound.muted ? '🔇' : '🔊'; });

// touch joystick
(function joystick() {
  const zone = $('joyzone'), joy = $('joy'), knob = joy.firstElementChild; let id = null, cx = 0, cy = 0;
  zone.addEventListener('pointerdown', (e) => {
    if (id !== null) return; id = e.pointerId; zone.setPointerCapture(id); const r = zone.getBoundingClientRect();
    cx = e.clientX; cy = e.clientY; joy.style.display = 'block'; joy.style.left = cx - r.left - 65 + 'px'; joy.style.top = cy - r.top - 65 + 'px'; move(e);
  });
  const move = (e) => {
    let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy), max = 55; if (l > max) { dx = dx / l * max; dy = dy / l * max; }
    knob.style.transform = `translate(${dx}px,${dy}px)`; const dz = Math.hypot(dx, dy) / max; game.touchIn.x = dz > 0.15 ? dx / max : 0; game.touchIn.y = dz > 0.15 ? dy / max : 0;
  };
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  const end = (e) => { if (e.pointerId !== id) return; id = null; joy.style.display = 'none'; knob.style.transform = ''; game.touchIn.x = game.touchIn.y = 0; };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
})();

// ---------------- loop ----------------
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(pr()); renderer.setSize(w, h, false); composer.setPixelRatio(pr()); composer.setSize(w, h);
  bloom.resolution.set(w / 2, h / 2);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  selCam.aspect = w / h;
  const portrait = w / h < 1, spacing = portrait ? 2.3 : 3.4;
  const dist = Math.min(26, Math.max(8, (spacing + 1.3) / (Math.tan((selCam.fov * Math.PI) / 360) * selCam.aspect)));
  selCam.position.set(0, 2.6, dist); selCam.lookAt(0, 1.4, 0);
  selCam.setViewOffset(w, h, 0, h * (portrait ? 0.08 : 0.1), w, h); selCam.updateProjectionMatrix();
  selState.figs.forEach((f, i) => { f.g.position.set((i - 1) * spacing, 0, 0); });
  game.setScale((h * pr()) / (2 * Math.tan((camera.fov * Math.PI) / 360)));
}
addEventListener('resize', resize); resize();

let last = performance.now(), T = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now; T += dt;
  if (view === 'select') {
    selState.figs.forEach((f, i) => {
      const sel = i === selState.idx, r = f.rig;
      const ty = sel ? Math.sin(T * 0.8) * 0.18 : (i - selState.idx) * -0.35;
      f.g.rotation.y += (ty - f.g.rotation.y) * Math.min(1, dt * 6);
      const s = sel ? 1.1 : 0.9; f.g.scale.setScalar(f.g.scale.x + (s - f.g.scale.x) * Math.min(1, dt * 6));
      r.upper.position.y = 0.9 + Math.sin(T * 1.5 + i) * 0.015; if (r.cape) r.cape.rotation.x = 0.15 + Math.sin(T * 1.2 + i) * 0.04;
      if (r.censer) r.censer.rotation.z = Math.sin(T * 2) * 0.25;
      f.ring.material.color.set(MAGI[f.id].color).multiplyScalar(sel ? 1.6 : 0.4);
    });
    selState.spot.position.x += (selState.figs[selState.idx].g.position.x - selState.spot.position.x) * Math.min(1, dt * 6); selState.spot.target.position.set(selState.spot.position.x, 0, 0);
    composer.render();
  } else if (view === 'game') {
    game.update(dt);
    const roofOn = game.state === 'cine' && !!game.cine && game.cine.t < 10.5; if (roofOn !== frame.roof) { frame.roof = roofOn; world.nativity.setRoof(roofOn); }
    const focus = game.player ? game.player.pos : new THREE.Vector3(0, 0, 10);
    world.update(T, focus);
    composer.render();
  }
}
requestAnimationFrame(frame);

// boot
setLang(detectLang());
renderTitle(); show('title');
window.__game = game; window.__dbg = { sound, setView, showSelect, startGame, buildHud };
