import './style.css';
import { LANGS, detectLang, setLang, getLang, t } from './i18n.js';
import { Sound } from './audio.js';
import * as S from './sprites.js';
import { Px } from './pixel.js';
import { Game, MAGI, HP_PER_HEART } from './game.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
document.body.classList.toggle('touch', isTouch);
const IDS = ['melchior', 'gaspar', 'balthazar'];

const sound = new Sound();
const canvas = $('c');

// static pixel backdrop for title / mission / select
$('bg').getContext('2d').drawImage(S.backdrop(320, 180), 0, 0);

// ---------------- pixel icons ----------------
function icon(name) {
  const p = new Px(16, 16);
  if (name === 'sword') { p.line(3, 13, 13, 3, '#e8ecf4', 2); p.line(2, 9, 7, 14, '#f0c030', 2); p.rect(1, 13, 3, 3, '#8a4a20'); p.dot(12, 3, '#fff'); }
  else if (name === 'gold') { p.disc(8, 8, 6, '#f0c030'); p.disc(8, 8, 4, '#ffe680'); p.rect(7, 5, 2, 6, '#b07a10'); p.dot(5, 5, '#fff'); }
  else if (name === 'incense') { p.disc(5, 10, 3, '#e8e0f0'); p.disc(10, 8, 4, '#f4eefc'); p.disc(12, 11, 3, '#c8b8f0'); p.rect(3, 12, 11, 2, '#c8b8f0'); p.dot(7, 5, '#fff'); }
  else if (name === 'myrrh') { p.rect(7, 1, 2, 14, '#bfe8ff'); p.rect(1, 7, 14, 2, '#bfe8ff'); p.line(3, 3, 12, 12, '#7fd0ff', 1); p.line(12, 3, 3, 12, '#7fd0ff', 1); p.disc(8, 8, 2, '#fff'); }
  else { p.line(2, 8, 12, 8, '#cfe3ff', 3); p.line(8, 3, 13, 8, '#cfe3ff', 2); p.line(8, 13, 13, 8, '#cfe3ff', 2); }
  return p.outline('#1c1024').c;
}
const HEARTS = { full: S.heart('full').toDataURL(), empty: S.heart('empty').toDataURL() };

// ---------------- UI callbacks ----------------
const ui = {
  hud(h) { updateHud(h); },
  banner(n, boss) {
    const b = $('banner');
    if (n === -1) b.innerHTML = t().levelClear; else if (boss) b.innerHTML = `${t().boss}<small>${t().go}</small>`; else b.innerHTML = `${t().level} ${n}<small>${t().go}</small>`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  },
  caption(i) {
    const c = $('caption'), bars = $('bars'); clearTimeout(ui._ct);
    if (!i) { c.classList.remove('on'); bars.classList.remove('on'); return; }
    bars.classList.add('on'); c.classList.remove('on');
    ui._ct = setTimeout(() => { c.textContent = i === 1 ? t().place : i === 2 ? t().sub1 : t().sub2; c.classList.add('on'); }, 350);
  },
  hurt() { const h = $('hurt'); h.classList.add('on'); setTimeout(() => h.classList.remove('on'), 110); },
  bossIntro(cb) {
    const s = $('bossintro'); s.innerHTML = `<div class="t">${t().bossIntro}</div><div class="n">${t().boss}</div>`;
    sound.play('boss'); sound.setIntensity(0.9, true); show('bossintro'); setTimeout(() => { hide('bossintro'); cb(); }, 4600);
  },
  fail() { showFail(); },
  victory() { showVictory(); },
  togglePause() { togglePause(); },
};
const game = new Game({ canvas, sound, ui, touch: isTouch });

// ---------------- screens ----------------
const SCREENS = ['title', 'mission', 'select', 'bossintro', 'fail', 'victory', 'pause'];
const show = (id) => $(id).classList.add('on');
const hide = (id) => $(id).classList.remove('on');
const hideAll = () => SCREENS.forEach(hide);
async function fade(on, ms = 900) { const f = $('fade'); f.style.transitionDuration = ms + 'ms'; f.classList.toggle('on', on); await sleep(ms); }
let view = 'none';
function setView(v) { view = v; canvas.classList.toggle('on', v === 'game'); $('bg').style.opacity = v === 'none' ? 1 : 0; }

function angelCanvas() { const c = S.angel(); c.className = 'angelc'; return c; }

function renderTitle() {
  const L = t();
  $('title').innerHTML = `
    <h1 class="logo"><small>* * *</small>Save the<br>Christmas</h1>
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
  sound.init(); sound.play('confirm'); sound.startMusic(); sound.setIntensity(0.05); $('mute').classList.add('on');
  hide('title'); await sleep(500);
  const L = t(); $('mission').innerHTML = ''; $('mission').append(angelCanvas());
  $('mission').insertAdjacentHTML('beforeend', `<div class="msg" id="msg"></div><div class="hint">${L.tapContinue}</div>`);
  show('mission'); sound.play('angel'); await sleep(3300);
  for (const line of L.mission) {
    const m = $('msg'); m.style.animation = 'none'; void m.offsetWidth; m.style.animation = ''; m.textContent = line; await waitOrSkip(5200);
  }
  await fade(true, 1000); hide('mission'); await showSelect(); await fade(false, 800);
}

// ---------------- select ----------------
let selIdx = 0, selActive = false, selTimer = 0;
function renderSelect() {
  const L = t(), id = IDS[selIdx], m = L.magi[id], col = MAGI[id].color;
  $('select').style.setProperty('--c', col);
  $('select').innerHTML = `
    <div class="prompt">${L.magiPrompt}</div>
    <button class="arrow l" aria-label="${L.prev}">&lt;</button><button class="arrow r" aria-label="${L.next}">&gt;</button>
    <div class="figs">${IDS.map((k, i) => `<button class="fig ${i === selIdx ? 'sel' : ''}" data-i="${i}" style="--c:${MAGI[k].color}"><canvas width="40" height="48"></canvas><div class="ped"></div><div class="n">${L.magi[k].name}</div><div class="g">${L.magi[k].gift}</div></button>`).join('')}</div>
    <div class="detail pbox" style="--c:${col}">
      <div><div class="pn">${m.powerName}</div>${m.powerDesc}</div>
      <div><div><b>${L.passive}</b>${m.passive}</div><div style="margin-top:6px"><b>${L.sword}</b>${L.swordDesc}</div></div>
    </div>
    <button class="btn" id="pick">${L.choose}</button>`;
  $('select').querySelectorAll('.fig').forEach((c) => c.addEventListener('click', () => { if (+c.dataset.i === selIdx) pick(); else selectIdx(+c.dataset.i); }));
  $('select').querySelector('.arrow.l').addEventListener('click', () => selectIdx((selIdx + 2) % 3));
  $('select').querySelector('.arrow.r').addEventListener('click', () => selectIdx((selIdx + 1) % 3));
  $('pick').addEventListener('click', pick);
  drawFigs(0);
}
let figTick = 0;
function drawFigs(tick) {
  const cs = $('select').querySelectorAll('.fig canvas');
  cs.forEach((c, i) => { const f = S.human(IDS[i]), x = c.getContext('2d'); x.clearRect(0, 0, 40, 48); x.imageSmoothingEnabled = false; const sel = i === selIdx; const spr = sel && tick % 6 === 5 ? f.d.atk[1] : f.d.walk[tick % 2 ? 1 : 3]; x.drawImage(spr, 0, 0); });
}
function selectIdx(i) { if (i === selIdx) return; selIdx = i; sound.play('select'); renderSelect(); }
async function showSelect() { setView('none'); selActive = true; sound.setIntensity(0.1); renderSelect(); show('select'); clearInterval(selTimer); selTimer = setInterval(() => { figTick++; if (selActive) drawFigs(figTick); }, 420); }
function pick() { if (!selActive) return; selActive = false; clearInterval(selTimer); sound.play('confirm'); startGame(IDS[selIdx]); }
window.addEventListener('keydown', (e) => {
  if (!selActive) return;
  if (e.key === 'ArrowLeft' || e.key === 'a') selectIdx((selIdx + 2) % 3); else if (e.key === 'ArrowRight' || e.key === 'd') selectIdx((selIdx + 1) % 3);
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } else if (['1', '2', '3'].includes(e.key)) selectIdx(+e.key - 1);
});

// ---------------- game flow ----------------
let currentId = 'melchior';
async function startGame(id) {
  currentId = id; await fade(true, 800); hide('select'); hideAll(); game.stop(); buildHud(id); $('hud').classList.remove('on');
  setView('game'); document.body.classList.add('playing'); sound.setIntensity(0.1);
  game.playIntro(id, () => { $('hud').classList.add('on'); if (!isTouch) showKeysHelp(); }); await fade(false, 1000);
}

function showKeysHelp() {
  const L = t().kb; game.pause(true);
  const el = document.createElement('div'); el.id = 'kbhelp';
  el.innerHTML = `<div class="kbbox"><h3>${L.title}</h3>${L.rows.map(([k, a]) => `<div class="kbrow"><span class="kbk">${k}</span><span class="kba">${a}</span></div>`).join('')}<div class="kbgo">${L.go}</div></div>`;
  $('ui').append(el);
  const t0 = performance.now();
  const close = (e) => {
    if (performance.now() - t0 < 400) return;
    e.preventDefault(); e.stopImmediatePropagation();
    window.removeEventListener('keydown', close, true); window.removeEventListener('pointerdown', close, true);
    el.remove(); game.pause(false);
  };
  window.addEventListener('keydown', close, true); window.addEventListener('pointerdown', close, true);
}

function buildHud(id) {
  const L = t(), m = L.magi[id], c = MAGI[id].color, st = MAGI[id], n = Math.ceil(st.hp / HP_PER_HEART);
  const abil = (cls, key, ic, label, col) => `<div class="ab ${cls}" id="${key}" style="--col:${col}"><canvas width="16" height="16" data-ic="${ic}"></canvas><small>${label}</small><div class="cd" id="cd${key}"></div></div>`;
  $('hud').innerHTML = `
    <div class="hpwrap"><div class="hpname" style="color:${c}">${m.name}</div><div class="hearts" id="hearts">${Array.from({ length: n }, () => `<div class="heart"><img src="${HEARTS.empty}"><div class="fill"><img src="${HEARTS.full}"></div></div>`).join('')}</div></div>
    <div class="lvl">${L.level} <b id="lv">1</b><span>${L.enemies}: <b id="en">0</b></span></div>
    <div class="boss" id="boss"><div class="bn">${L.boss}</div><div class="bar"><i id="bossfill"></i></div></div>
    ${isTouch ? '' : `<div class="keys">${L.controlsPC}</div>`}
    <div class="abil">${abil('atk ready', 'bAtk', 'sword', L.btnSword, '#fff0a8')}${abil('', 'bPow', st.power, L.btnPower, c)}${abil('', 'bDash', 'dash', L.btnDash, '#cfe3ff')}</div>`;
  $('hud').querySelectorAll('canvas[data-ic]').forEach((cv) => cv.getContext('2d').drawImage(icon(cv.dataset.ic), 0, 0));
  const ti = game.touchIn;
  const hold = (el, k) => { el.addEventListener('pointerdown', (e) => { e.preventDefault(); ti[k] = true; if (e.pointerType === 'mouse' && k === 'attack') game.mouse.down = true; }); const up = () => { if (k === 'attack') { ti.attack = false; game.mouse.down = false; } }; el.addEventListener('pointerup', up); el.addEventListener('pointerleave', up); el.addEventListener('pointercancel', up); };
  hold($('bAtk'), 'attack'); hold($('bPow'), 'power'); hold($('bDash'), 'dash');
}
function updateHud(h) {
  const hs = $('hearts'); if (!hs) return;
  hs.classList.toggle('shield', h.shield);
  [...hs.children].forEach((el, i) => { const f = Math.max(0, Math.min(1, (h.hp - i * HP_PER_HEART) / HP_PER_HEART)); el.firstElementChild.nextElementSibling.style.width = Math.round(f * 4) * 25 + '%'; });
  $('lv').textContent = h.level; $('en').textContent = h.remaining;
  const bo = $('boss'); if (h.boss !== null) { bo.style.display = 'block'; $('bossfill').style.width = Math.max(0, h.boss) * 100 + '%'; } else bo.style.display = 'none';
  $('cdbPow').style.setProperty('--p', h.power * 360 + 'deg'); $('cdbDash').style.setProperty('--p', h.dash * 360 + 'deg');
  $('bPow').classList.toggle('ready', h.power <= 0); $('bDash').classList.toggle('ready', h.dash <= 0);
}

const btns = (list) => `<div class="btns">${list.map((b) => `<button class="btn ${b.ghost ? 'ghost' : ''}" data-a="${b.a}">${b.t}</button>`).join('')}</div>`;
function showFail() { $('hud').classList.remove('on'); const L = t(); $('fail').innerHTML = `<h2>${L.failed}</h2>${btns([{ a: 'retry', t: L.retry }, { a: 'home', t: L.home, ghost: true }])}`; show('fail'); wire('fail'); }
function showVictory() {
  $('hud').classList.remove('on'); const L = t(); sound.play('victory'); setTimeout(() => sound.play('bless'), 1200); sound.setIntensity(0.05);
  const others = IDS.filter((k) => k !== currentId);
  $('victory').innerHTML = ''; $('victory').append(angelCanvas());
  $('victory').insertAdjacentHTML('beforeend', `<h2>${L.victory}</h2><p>${L.victory2}</p><div class="try">${L.tryOthers}</div>${btns([...others.map((k) => ({ a: 'play:' + k, t: L.magi[k].name })), { a: 'home', t: L.home, ghost: true }])}`);
  show('victory'); wire('victory');
}
function wire(id) {
  $(id).querySelectorAll('button[data-a]').forEach((b) => b.addEventListener('click', async () => {
    sound.play('click'); const a = b.dataset.a;
    if (a === 'retry') { hide(id); await fade(true, 500); game.restart(); $('hud').classList.add('on'); await fade(false, 700); }
    else if (a === 'home') goHome(); else if (a === 'resume') togglePause(); else if (a.startsWith('play:')) { hide(id); startGame(a.slice(5)); }
  }, { once: true }));
}
async function goHome() {
  paused = false; await fade(true, 700); hideAll(); game.stop(); $('hud').classList.remove('on'); document.body.classList.remove('playing');
  ui.caption(0); setView('none'); renderTitle(); show('title'); sound.setIntensity(0.05); await fade(false, 800);
}
let paused = false;
function togglePause() {
  if (!['play', 'clear'].includes(game.state) || $('fail').classList.contains('on')) return;
  paused = !paused; game.pause(paused);
  if (paused) { const L = t(); $('pause').innerHTML = `<h2>${L.paused}</h2>${btns([{ a: 'resume', t: L.resume }, { a: 'home', t: L.home, ghost: true }])}`; show('pause'); wire('pause'); } else hide('pause');
}
document.addEventListener('visibilitychange', () => { if (document.hidden && !paused) togglePause(); });
$('mute').addEventListener('click', () => { sound.setMuted(!sound.muted); $('mute').classList.toggle('off', sound.muted); });

// touch joystick
(function joystick() {
  const zone = $('joyzone'), joy = $('joy'), knob = joy.firstElementChild; let id = null, cx = 0, cy = 0;
  zone.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; zone.setPointerCapture(id); const r = zone.getBoundingClientRect(); cx = e.clientX; cy = e.clientY; joy.style.display = 'block'; joy.style.left = cx - r.left - 65 + 'px'; joy.style.top = cy - r.top - 65 + 'px'; move(e); });
  const move = (e) => { let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy), max = 55; if (l > max) { dx = dx / l * max; dy = dy / l * max; } knob.style.transform = `translate(${dx}px,${dy}px)`; const dz = Math.hypot(dx, dy) / max; game.touchIn.x = dz > 0.15 ? dx / max : 0; game.touchIn.y = dz > 0.15 ? dy / max : 0; };
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  const end = (e) => { if (e.pointerId !== id) return; id = null; joy.style.display = 'none'; knob.style.transform = ''; game.touchIn.x = game.touchIn.y = 0; };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
})();

// ---------------- loop ----------------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (view === 'game') { game.update(dt); game.render(); }
}
requestAnimationFrame(frame);

setLang(detectLang()); renderTitle(); show('title');
window.__game = game; window.__dbg = { sound, setView, showSelect, startGame, buildHud };
