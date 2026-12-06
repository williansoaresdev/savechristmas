// Top-down desert map: ground texture + props + stable with the manger.
import { Px, rng, fbm, hex, toHex, mix, shade } from './pixel.js';
import * as S from './sprites.js';

export const MW = 640, MH = 960;
export const ROAD_X = 320;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export const STABLE = { x: 200, y: 820, w: 240, h: 112 };
export const MANGER = { x: 320, y: 872 };
export const PLAYER_START = { x: 320, y: 776 };

function h1(x, y) { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); }
const roadOff = (y) => Math.sin(y * 0.012) * 7 + Math.sin(y * 0.031 + 1) * 3;

function buildGround() {
  const p = new Px(MW, MH), id = p.x.createImageData(MW, MH), d = id.data;
  const sand = ['#c49458', '#d4a868', '#e0bc7c', '#ead094', '#f2dca8'].map(hex);
  const dirt = ['#7a5a38', '#8a6a44', '#9c7a52', '#ac8a60'].map(hex);
  const put = (i, c) => { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; };
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const i = (y * MW + x) * 4, th = BAYER[(y & 3) * 4 + (x & 3)] / 16;
    // dune ripples
    const n = fbm(x * 0.012, y * 0.02) * 3.0 + Math.sin(x * 0.045 + fbm(x * 0.03, y * 0.03) * 7) * 0.22 + (y > 800 ? 0.1 : 0);
    let si = Math.floor(Math.min(3.99, Math.max(0, (n - 0.55) * 2.4)) + th * 0.9);
    si = Math.min(4, Math.max(0, si));
    let col = sand[si];
    const r = h1(x, y);
    if (r > 0.986) col = sand[Math.max(0, si - 2)]; else if (r < 0.006) col = sand[4];
    // road
    const dx = Math.abs(x - ROAD_X - roadOff(y)), rw = 34 + Math.sin(y * 0.05) * 2 + (h1(0, y >> 2) - 0.5) * 3;
    if (dx < rw + 5) {
      let di = Math.floor(1 + fbm(x * 0.09, y * 0.09) * 2.6 + th * 0.6);
      di = Math.min(3, Math.max(0, di));
      let dc = dirt[di];
      if ((dx > 13 && dx < 19) && ((y >> 1) % 7 !== 0)) dc = dirt[0];
      if (h1(x * 1.3, y * 0.7) > 0.985) dc = dirt[3];
      if (dx < rw) col = dc; else if (th < (rw + 5 - dx) / 5) col = dirt[1];
    }
    put(i, col);
  }
  p.x.putImageData(id, 0, 0);
  return p;
}

function drawStable(g) {
  const { x, y, w, h } = STABLE;
  // straw floor
  const R = rng(5);
  g.rect(x + 8, y + 6, w - 16, h - 22, '#d8b860');
  for (let i = 0; i < 520; i++) { const px = x + 8 + R() * (w - 16), py = y + 6 + R() * (h - 22); g.rect(px, py, 2 + R() * 3, 1, R() < 0.5 ? '#f0d684' : '#b89438'); }
  g.rect(x + 8, y + 6, w - 16, 2, '#a07a30');
  // stone walls (west, east, south) seen from above
  const stone = (sx, sy, sw, sh) => {
    g.rect(sx, sy, sw, sh, '#8a7a6c'); g.rect(sx, sy, sw, 2, '#b8a898'); g.rect(sx, sy + sh - 2, sw, 2, '#5a4c44');
    for (let yy = sy + 3; yy < sy + sh - 2; yy += 5) for (let xx = sx + ((yy / 5) % 2) * 5; xx < sx + sw; xx += 10) { g.rect(xx, yy, 1, 5, '#6a5a50'); }
    for (let yy = sy + 5; yy < sy + sh - 2; yy += 5) g.rect(sx, yy, sw, 1, '#6a5a50');
  };
  stone(x, y, 12, h); stone(x + w - 12, y, 12, h); stone(x, y + h - 24, w, 24);
  g.rect(x, y, 12, 2, '#d8c8b8'); g.rect(x + w - 12, y, 12, 2, '#d8c8b8');
}

export function buildWorld() {
  const ground = buildGround(); drawStable(ground);
  const R = rng(2024), objs = [], solids = [];
  const addObj = (spr, x, y, o = {}) => { objs.push({ c: spr.c || spr, ax: spr.ax ?? o.ax ?? 0, ay: spr.ay ?? o.ay ?? 0, x, y, ...o }); };
  const free = (x, y, pad = 0) => !(x > STABLE.x - 30 - pad && x < STABLE.x + STABLE.w + 30 + pad && y > STABLE.y - 50 - pad) && Math.abs(x - ROAD_X) > 48 + pad && x > 14 && x < MW - 14 && y > 14 && y < MH - 14;
  // rocks
  for (let i = 0, n = 0; n < 30 && i < 400; i++) {
    const x = 20 + R() * (MW - 40), y = 30 + R() * 740, r = 4 + Math.floor(R() * R() * 10);
    if (!free(x, y, 6)) continue; n++;
    const spr = S.rock(i * 7 + 3, r); addObj(spr, x, y, { shadow: [r + 2, 3] });
    solids.push({ x: x - r * 0.9, y: y - r * 0.2, w: r * 1.8, h: r * 0.9 });
  }
  // palms
  for (let i = 0, n = 0; n < 16 && i < 400; i++) {
    const x = 20 + R() * (MW - 40), y = 60 + R() * 720;
    if (!free(x, y, 18) || Math.abs(x - ROAD_X) < 76) continue; n++;
    addObj(S.palm(i + 11), x, y, { shadow: [14, 4], sway: R() * 6 });
    solids.push({ x: x - 3, y: y - 3, w: 6, h: 5 });
  }
  // palms flanking the stable
  for (const sx of [168, 472]) { addObj(S.palm(sx), sx, 905, { shadow: [14, 4], sway: 1 }); solids.push({ x: sx - 3, y: 902, w: 6, h: 5 }); }
  // bushes
  for (let i = 0, n = 0; n < 60 && i < 500; i++) { const x = 16 + R() * (MW - 32), y = 20 + R() * 780; if (!free(x, y, 2)) continue; n++; addObj(S.bush(i + 99), x, y, { shadow: [9, 2] }); }
  // Roman columns along the road
  for (let k = 0, y = 90; y < 740; y += 84, k++) {
    for (const s of [-1, 1]) { if (R() < 0.18) continue; const x = ROAD_X + s * (50 + R() * 6) + roadOff(y), broken = R() < 0.35; addObj(S.column(k * 2 + (s > 0 ? 1 : 0), broken), x, y, { shadow: [9, 3] }); solids.push({ x: x - 5, y: y - 4, w: 10, h: 6 }); }
  }
  // stable interior
  const mg = S.manger(); addObj(mg, MANGER.x, MANGER.y, { shadow: [18, 3], glow: true });
  solids.push({ x: MANGER.x - 18, y: MANGER.y - 12, w: 36, h: 12 });
  const mary = S.human('mary', { kneel: true }), joseph = S.human('joseph');
  const scene = [
    { frames: [mary.r.walk[1], mary.r.walk[3]], x: MANGER.x - 34, y: MANGER.y + 2, ax: S.ANCH.x, ay: S.ANCH.y, fps: 1 },
    { frames: [joseph.l.walk[1], joseph.l.walk[3]], x: MANGER.x + 34, y: MANGER.y + 2, ax: S.ANCH.x, ay: S.ANCH.y, fps: 0.8 },
    { frames: [S.quadruped('ox')], x: STABLE.x + 40, y: STABLE.y + 70, ax: 20, ay: 29, flip: false, bob: true },
    { frames: [S.quadruped('donkey')], x: STABLE.x + STABLE.w - 40, y: STABLE.y + 72, ax: 20, ay: 29, bob: true },
  ];
  // flip donkey to face the manger
  scene[3].frames = [flipCanvas(S.quadruped('donkey'))];
  const hb = S.hay(); addObj(hb, STABLE.x + 30, STABLE.y + 30, { shadow: [10, 2] }); addObj(hb, STABLE.x + STABLE.w - 32, STABLE.y + 34, { shadow: [10, 2] });
  addObj(S.hay(), STABLE.x + 60, STABLE.y + 90, { shadow: [10, 2] });
  const torches = [{ x: STABLE.x + 22, y: STABLE.y - 6 }, { x: STABLE.x + STABLE.w - 22, y: STABLE.y - 6 }, { x: ROAD_X - 70, y: 740 }, { x: ROAD_X + 70, y: 740 }];
  torches.forEach((t) => addObj(S.torchPole(), t.x, t.y, { torch: true }));
  // roof (lean-to) over the south wall
  const roof = new Px(STABLE.w + 16, 40);
  roof.rect(0, 6, roof.w, 34, '#c8a448'); for (let yy = 8; yy < 38; yy += 4) { roof.rect(0, yy, roof.w, 1, '#a08028'); for (let xx = (yy / 4) % 2 ? 3 : 0; xx < roof.w; xx += 7) roof.rect(xx, yy + 1, 1, 3, '#8a6a20'); }
  roof.rect(0, 6, roof.w, 3, '#e8cc78'); roof.rect(0, 36, roof.w, 4, '#6a4a18'); roof.outline('#1c1024');
  addObj({ c: roof.c, ax: roof.w / 2, ay: 40 }, STABLE.x + STABLE.w / 2, STABLE.y + STABLE.h - 2);
  // walls as solids
  solids.push({ x: STABLE.x, y: STABLE.y, w: 12, h: STABLE.h }, { x: STABLE.x + STABLE.w - 12, y: STABLE.y, w: 12, h: STABLE.h }, { x: STABLE.x, y: STABLE.y + STABLE.h - 24, w: STABLE.w, h: 24 });
  // map border
  solids.push({ x: -20, y: -20, w: MW + 40, h: 24 }, { x: -20, y: -20, w: 24, h: MH + 40 }, { x: MW - 4, y: -20, w: 24, h: MH + 40 }, { x: -20, y: MH - 4, w: MW + 40, h: 24 });
  return { ground: ground.c, objs, solids, scene, torches };
}

function flipCanvas(c) { const p = new Px(c.width, c.height); p.x.translate(c.width, 0); p.x.scale(-1, 1); p.x.drawImage(c, 0, 0); return p.c; }
