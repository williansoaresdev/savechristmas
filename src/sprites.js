// All pixel-art sprites are generated procedurally here (no image files).
import { Px, shade, mix, rng, hex, toHex, fbm } from './pixel.js';

export const CW = 40, CH = 48, ANCH = { x: 20, y: 35 };
const OX = 8, OY = 8;
const DIRS = ['d', 'u', 'l', 'r'];
const OUTLINE = '#1c1024';

export const OUTFITS = {
  melchior: { skin: '#e8b98a', hair: '#ececec', beard: '#f2f2f2', robe: '#d8a21a', trim: '#fff1a8', cape: '#8a2233', hat: 'crown', long: true, boot: '#6b4a1a', gift: 'chest', blade: '#f6e6a0' },
  gaspar: { skin: '#c98a5b', hair: '#2a1810', beard: '#2a1810', robe: '#b52a36', trim: '#f0c850', cape: '#5a2a8a', hat: 'turban', hatc: '#f2e8d0', long: true, boot: '#3a2418', gift: 'censer', blade: '#dfe6f5' },
  balthazar: { skin: '#6a4430', hair: '#111111', beard: '#141414', robe: '#1f78a0', trim: '#e0e8f0', cape: '#173a68', hat: 'turban', hatc: '#2ab5a8', long: true, boot: '#222222', gift: 'urn', blade: '#bfe4ff' },
  soldier: { skin: '#e0a878', hair: '#4a2a18', robe: '#a82020', armor: '#b8bcc8', trim: '#6a4a20', hat: 'helmet', crest: '#c01818', boot: '#4a3020', legs: '#e0a878', shield: true, blade: '#e8ecf4' },
  herod: { skin: '#d8a878', hair: '#16100c', beard: '#16100c', robe: '#5a1c7a', trim: '#f0c030', cape: '#8a1428', hat: 'herod', long: true, boot: '#2a1a10', weapon: 'great', blade: '#f6e8b0' },
  mary: { skin: '#e8bc90', hair: '#5a3a20', robe: '#2a58b0', trim: '#f4f4fa', hat: 'veil', hatc: '#f4f4fa', long: true, boot: '#6a4a30' },
  joseph: { skin: '#d4a074', hair: '#4a3020', beard: '#4a3828', robe: '#8a6a3a', trim: '#5a3a1a', cape: '#6a4a28', long: true, boot: '#4a3020', staff: true },
};

const D = '#20141a';

function ang(a) { return [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]; }

function drawHuman(p, o, dir, f) {
  const bob = f.bob ? 1 : 0, kneel = f.kneel ? 3 : 0;
  const P = (x, y, w, h, c) => p.rect(OX + x, OY + y + bob + kneel, w, h, c);
  const G = (x, y, w, h, c) => p.rect(OX + x, OY + y, w, h, c);
  const Dt = (x, y, c) => p.dot(OX + x, OY + y + bob + kneel, c);
  const skin = o.skin, robe = o.robe, robeD = shade(o.robe, -0.28), robeL = shade(o.robe, 0.2), trim = o.trim || shade(o.robe, 0.3);
  const lg = f.leg | 0, left = dir === 'l';
  const legc = o.legs || (o.long ? o.robe : shade(o.skin, -0.05)), boot = o.boot || '#4a3020';
  const sleeve = o.long ? shade(o.robe, 0.05) : (o.armor ? skin : robe);
  // ---- back layers (cape) ----
  if (o.cape) {
    if (dir === 'd') { P(5, 11, 2, 12, o.cape); P(17, 11, 2, 12, o.cape); }
    if (left) P(14, 11, 4, 14, o.cape);
  }
  // ---- legs ----
  if (!f.sit) {
    if (dir === 'd' || dir === 'u') {
      const el = lg < 0 ? 1 : lg > 0 ? -2 : 0, er = lg > 0 ? 1 : lg < 0 ? -2 : 0;
      if (!o.long) { G(8, 20, 3, 5 + el, legc); G(13, 20, 3, 5 + er, legc); }
      G(8, 25 + el, 3, 2, boot); G(13, 25 + er, 3, 2, boot);
      if (o.long) { G(8, 26 + el, 3, 2, boot); G(13, 26 + er, 3, 2, boot); }
    } else {
      const xa = 10 - lg * 2, xb = 10 + lg * 2;
      if (!o.long) { G(xa, 20, 3, 6, shade(legc, -0.15)); G(xb + 1, 20, 3, 6, legc); }
      G(xa - 1, 25 + (o.long ? 1 : 0), 4, 2, boot); G(xb + 1, 25 + (o.long ? 1 : 0), 4, 2, boot);
    }
  }
  // ---- torso / skirt ----
  const tw = left ? 8 : 10, tx = left ? 8 : 7;
  if (o.long && !f.sit) {
    if (kneel) { P(5, 20, 14, 7, robe); P(16, 20, 3, 7, robeD); P(5, 26, 14, 1, trim); }
    else {
      P(6, 20, 12, 2, robe); P(5, 22, 14, 4, robe); P(15, 20, 3, 6, robeD); P(5, 25, 14, 1, trim); P(5, 22, 1, 3, robeL);
      if (lg) { G(5, 26, 14, 1, shade(robe, -0.35)); }
    }
  } else if (!f.sit) {
    P(7, 19, 10, 3, o.robe); P(7, 21, 10, 1, robeD);
    for (let i = 0; i < 4; i++) P(7 + i * 3, 21, 2, 2, shade(o.robe, -0.2));
  } else P(7, 19, 10, 2, o.robe);
  const tcol = o.armor || robe;
  P(tx, 11, tw, 9, tcol); P(tx + tw - 2, 11, 2, 9, shade(tcol, -0.25)); P(tx, 11, 1, 9, shade(tcol, 0.2));
  if (o.armor) { for (let y = 12; y < 19; y += 2) P(tx, y, tw, 1, shade(o.armor, -0.2)); P(tx + 1, 12, tw - 2, 1, shade(o.armor, 0.3)); }
  else { if (dir !== 'u') P(tx + (left ? 1 : 3), 11, tw - (left ? 2 : 6), 2, trim); }
  P(tx, 19, tw, 2, o.armor ? o.trim : trim); // belt
  // ---- arms ----
  const swing = lg, swordRight = dir !== 'u' ? (dir === 'd') : false;
  const atk = f.atk, sword = !o.staff && !f.sit0;
  // sword pose
  let hand = null, hang = null;
  if (sword) {
    if (dir === 'd') { const fr = [[20, 11, -72], [22, 17, 10], [17, 22, 100]]; const s = atk != null ? fr[atk] : [18, 18, -80]; hand = [s[0], s[1]]; hang = s[2]; }
    else if (dir === 'u') { const fr = [[5, 14, -170], [8, 8, -110], [16, 8, -38]]; const s = atk != null ? fr[atk] : [5, 17, -100]; hand = [s[0], s[1]]; hang = s[2]; }
    else { const fr = [[9, 10, -110], [6, 14, 182], [7, 19, 125]]; const s = atk != null ? fr[atk] : [7, 18, -100]; hand = [s[0], s[1]]; hang = s[2]; }
  }
  const armCol = sleeve;
  const drawArmTo = (sx, sy, hx, hy) => { p.line(OX + sx, OY + sy + bob + kneel, OX + hx, OY + hy + bob + kneel, armCol, 2); p.rect(OX + hx, OY + hy + bob + kneel, 2, 2, skin); };
  if (dir === 'd') {
    if (o.shield) { /* left arm behind shield */ } else if (kneel) drawArmTo(6, 13, 10, 17); else { P(5, 12 - swing, 2, 7, armCol); P(5, 19 - swing, 2, 2, skin); }
    if (hand && !kneel) drawArmTo(17, 13, hand[0], hand[1]); else if (kneel) drawArmTo(18, 13, 13, 17);
  } else if (dir === 'u') {
    P(17, 12 + swing, 2, 7, armCol); P(17, 19 + swing, 2, 2, skin);
    if (hand) drawArmTo(6, 13, hand[0], hand[1]);
  } else {
    if (kneel) drawArmTo(11, 13, 7, 17);
    else if (hand) drawArmTo(10, 13, hand[0], hand[1]);
  }
  // ---- head ----
  if (dir === 'd') {
    P(8, 3, 8, 8, skin); P(8, 10, 8, 1, shade(skin, -0.18));
    P(10, 6, 1, 2, D); P(13, 6, 1, 2, D);
    if (!o.beard) Dt(11, 9, shade(skin, -0.35));
    P(8, 3, 8, 2, o.hair); P(8, 5, 1, 3, o.hair); P(15, 5, 1, 3, o.hair);
  } else if (dir === 'u') {
    P(8, 3, 8, 8, o.hair); P(8, 9, 8, 2, shade(o.hair, -0.25)); P(10, 4, 4, 1, shade(o.hair, 0.25));
  } else {
    P(8, 3, 8, 8, skin); P(8, 10, 8, 1, shade(skin, -0.18)); P(9, 6, 1, 2, D); Dt(7, 8, skin);
    P(8, 3, 8, 2, o.hair); P(11, 5, 5, 5, o.hair); P(11, 5, 1, 2, o.hair);
  }
  if (o.beard && dir !== 'u') {
    if (dir === 'd') { P(8, 8, 8, 5, o.beard); P(10, 8, 4, 1, shade(o.beard, -0.2)); P(11, 9, 2, 1, shade(skin, -0.3)); P(9, 12, 6, 1, shade(o.beard, -0.15)); }
    else { P(8, 8, 6, 5, o.beard); P(12, 6, 3, 3, o.beard); }
  }
  // hats
  const hatc = o.hatc;
  if (o.hat === 'crown' || o.hat === 'herod') {
    const gold = '#f0c030', gd = '#b07a10', big = o.hat === 'herod';
    P(8, big ? 0 : 1, 8, big ? 4 : 3, gold); P(8, big ? 3 : 3, 8, 1, gd);
    for (const x of big ? [8, 10, 12, 14, 15] : [8, 11, 15]) { Dt(x, big ? -1 : 0, gold); if (big && x === 12) Dt(x, -2, gold); }
    if (big) P(9, 3, 6, 1, '#a01028');
    if (dir === 'd' || left) { Dt(big ? 10 : 10, big ? 1 : 2, '#e02840'); Dt(big ? 13 : 13, big ? 1 : 2, '#38c8ff'); }
  } else if (o.hat === 'turban') {
    p.ell(OX + 12, OY + 2 + bob, 5, 3, hatc); P(7, 3, 10, 1, shade(hatc, -0.28)); P(8, 0, 6, 1, shade(hatc, 0.3)); P(7, 4, 10, 1, shade(hatc, -0.18));
    if (dir === 'd' || left) { P(11, 3, 2, 2, '#ffd24a'); }
    P(12, -3, 1, 3, '#f8f4e6');
  } else if (o.hat === 'helmet') {
    const hc = '#c4c8d4';
    p.ell(OX + 12, OY + 3 + bob, 4, 3, hc); P(8, 3, 8, 2, hc); P(8, 4, 8, 1, shade(hc, -0.25)); P(9, 1, 3, 1, shade(hc, 0.4));
    if (dir === 'd') { P(8, 5, 2, 4, hc); P(14, 5, 2, 4, hc); P(11, -3, 2, 5, o.crest); P(10, -1, 4, 1, shade(o.crest, -0.2)); }
    else if (dir === 'u') { P(8, 5, 8, 5, hc); P(11, -3, 2, 6, o.crest); }
    else { P(11, 5, 5, 4, hc); P(8, -1, 8, 2, o.crest); P(8, -2, 6, 1, shade(o.crest, 0.2)); }
  } else if (o.hat === 'veil') {
    P(7, 1, 10, 5, hatc); P(8, 0, 8, 1, hatc);
    if (dir === 'd') { P(7, 6, 2, 9, hatc); P(15, 6, 2, 9, hatc); P(7, 14, 10, 1, shade(hatc, -0.2)); }
    else if (dir === 'u') { P(7, 6, 10, 9, hatc); }
    else { P(12, 5, 4, 10, hatc); }
  }
  // ---- shield / gifts / sword ----
  if (o.shield) {
    const sc = '#9a1c14', sg = '#e8c850';
    if (dir === 'd') { P(1, 12, 7, 11, sc); P(1, 12, 7, 1, sg); P(1, 22, 7, 1, sg); P(3, 16, 3, 3, sg); P(2, 13, 1, 9, shade(sc, 0.25)); P(5, 20, 3, 1, D); }
    else if (dir === 'u') { P(8, 12, 8, 10, sc); P(8, 12, 8, 1, sg); P(11, 15, 2, 4, sg); }
    else { P(5, 12, 6, 10, sc); P(5, 12, 6, 1, sg); P(7, 15, 2, 3, sg); }
  }
  if (o.gift && dir === 'd' && !kneel) {
    if (o.gift === 'chest') { P(0, 17, 7, 5, '#e6b422'); P(0, 17, 7, 1, '#fff2a0'); P(0, 20, 7, 1, '#9a6a10'); P(3, 19, 1, 2, '#fff'); }
    else if (o.gift === 'censer') { P(5, 19, 1, 3, '#c8a030'); p.ell(OX + 5, OY + 24 + bob, 2, 2, '#e8b838'); P(4, 24, 3, 1, '#8a5a10'); }
    else { P(2, 18, 5, 5, '#b08a5a'); P(3, 16, 3, 2, '#8a6a3a'); P(2, 19, 5, 1, '#7a5a30'); P(3, 15, 3, 1, '#ffcf6a'); }
  }
  if (o.staff) { if (dir === 'd') { P(19, 6, 1, 20, '#7a5230'); P(18, 5, 3, 1, '#7a5230'); } else if (dir === 'u') P(5, 6, 1, 20, '#7a5230'); else P(5, 8, 1, 19, '#7a5230'); }
  if (sword && hand) {
    const len = o.weapon === 'great' ? 16 : (f.spear ? 0 : 11), [cx, cy] = ang(hang);
    if (!f.spear) {
      const bx = hand[0] + 1, by = hand[1] + 1, ex = bx + cx * len, ey = by + cy * len;
      p.line(OX + bx, OY + by + bob + kneel, OX + ex, OY + ey + bob + kneel, o.blade, o.weapon === 'great' ? 2 : 1);
      p.line(OX + bx + cx * 3, OY + by + cy * 3 + bob + kneel, OX + ex, OY + ey + bob + kneel, '#ffffff', 1);
      const [px, py] = [-cy, cx];
      p.line(OX + bx - px * 2, OY + by - py * 2 + bob + kneel, OX + bx + px * 2, OY + by + py * 2 + bob + kneel, '#f0c030', 1);
      p.dot(OX + bx - cx * 2, OY + by - cy * 2 + bob + kneel, '#7a4a20');
    }
  }
  p.outline(OUTLINE);
}

// build frames for a character: frames[dir] = { walk:[4], atk:[3] }
const WALK = [{ leg: -1, bob: 0 }, { leg: 0, bob: 1 }, { leg: 1, bob: 0 }, { leg: 0, bob: 1 }];
const cache = {};
export function human(name, extra = {}) {
  const key = name + JSON.stringify(extra); if (cache[key]) return cache[key];
  const o = { ...OUTFITS[name], ...extra }, out = {};
  const mk = (dir, f) => { const p = new Px(CW, CH); drawHuman(p, o, dir === 'r' ? 'l' : dir, f); return dir === 'r' ? p.flipped().c : p.c; };
  for (const dir of DIRS) {
    out[dir] = { walk: WALK.map((f) => mk(dir, { ...f, sit: extra.sit, kneel: extra.kneel })), atk: [0, 1, 2].map((i) => mk(dir, { atk: i, bob: 0, leg: 0, sit: extra.sit })) };
  }
  cache[key] = out; return out;
}

// ---------------- horses ----------------
function horseSide(p, ox, oy, ph, col, dark, rider) {
  const far = shade(col, -0.32), d = dark;
  const leg = (x, k, c) => {
    const s = Math.sin(ph + k), lift = Math.max(0, Math.cos(ph + k)) * 3, fx = x + Math.round(s * 4), fy = 26 - Math.round(lift);
    p.line(ox + x, oy + 16, ox + x + Math.round(s * 2), oy + 21, c, 2); p.line(ox + x + Math.round(s * 2), oy + 21, ox + fx, oy + fy, c, 2); p.rect(ox + fx - 1, oy + fy, 3, 2, d);
  };
  leg(12, 0, far); leg(31, 1.5, far);
  p.ell(ox + 23, oy + 12, 11, 5, col); p.ell(ox + 14, oy + 11, 5, 5, col); p.rect(ox + 12, oy + 14, 16, 3, shade(col, -0.22));
  for (let t = 0; t < 6; t++) p.rect(ox + 13 - t, oy + 8 - t, 5, 3, col);
  p.rect(ox + 2, oy + 2, 8, 5, col); p.rect(ox + 0, oy + 4, 4, 4, shade(col, -0.2)); p.rect(ox + 7, oy + 0, 2, 3, col); p.dot(ox + 5, oy + 3, '#111');
  p.line(ox + 11, oy + 1, ox + 17, oy + 8, d, 2); p.line(ox + 33, oy + 8, ox + 38, oy + 18 + Math.round(Math.sin(ph) * 1), d, 2); p.line(ox + 34, oy + 8, ox + 39, oy + 17, d, 2);
  p.rect(ox + 19, oy + 6, 9, 4, '#a82020'); p.rect(ox + 19, oy + 6, 9, 1, '#e8c850');
  leg(15, 0.8, col); leg(34, 2.3, col);
  void rider;
}
function horseFront(p, ox, oy, ph, col, dark, back) {
  const lift = (k) => Math.round(Math.max(0, Math.sin(ph + k)) * 3);
  const l1 = lift(0), l2 = lift(Math.PI);
  p.rect(ox + 5, oy + 17 - l1 * 0, 3, 8 - l1, dark); p.rect(ox + 16, oy + 17, 3, 8 - l2, dark);
  p.rect(ox + 8, oy + 20, 3, 8 - l2, shade(col, -0.2)); p.rect(ox + 13, oy + 20, 3, 8 - l1, shade(col, -0.2));
  p.ell(ox + 12, oy + 13, 7, 7, col); p.rect(ox + 8, oy + 17, 8, 3, shade(col, -0.2));
  if (!back) {
    p.rect(ox + 9, oy + 16, 6, 9, col); p.rect(ox + 10, oy + 22, 4, 4, shade(col, -0.25)); p.dot(ox + 10, oy + 19, '#111'); p.dot(ox + 13, oy + 19, '#111');
    p.rect(ox + 8, oy + 14, 2, 3, col); p.rect(ox + 14, oy + 14, 2, 3, col); p.rect(ox + 11, oy + 9, 2, 8, dark);
  } else {
    p.rect(ox + 11, oy + 15, 2, 11 + Math.round(Math.sin(ph) * 1), dark); p.rect(ox + 10, oy + 14, 4, 3, dark);
  }
  p.rect(ox + 8, oy + 8, 8, 3, '#a82020');
}

export function horsemanFrames(color = '#6b4423', dark = '#2a1a10') {
  const key = 'rider' + color; if (cache[key]) return cache[key];
  const rid = human('soldier', { sit: true }), out = {};
  for (const dir of DIRS) {
    out[dir] = [0, 1, 2, 3].map((i) => {
      const ph = (i / 4) * Math.PI * 2, side = dir === 'l' || dir === 'r', q = new Px(side ? 56 : 40, side ? 52 : 62);
      if (side) { horseSide(q, 6, 22, ph, color, dark); q.paste(rid.l.walk[1], 12, 1); }
      else if (dir === 'u') { horseFront(q, 8, 28, ph, color, dark, true); q.paste(rid.u.walk[1], 0, 8); }
      else { horseFront(q, 8, 28, ph, color, dark, false); q.paste(rid.d.walk[1], 0, 8); }
      q.outline(OUTLINE); return dir === 'r' ? q.flipped().c : q.c;
    });
  }
  cache[key] = out; return out;
}

export function chariotFrames() {
  if (cache.chariot) return cache.chariot;
  const out = {}, drv = human('soldier', { sit: true });
  const wheel = (p, cx, cy, r, ph) => {
    p.disc(cx, cy, r, '#6a4a2a'); p.disc(cx, cy, r - 2, '#2a1a10'); p.disc(cx, cy, r - 3, '#8a6a3a');
    for (let k = 0; k < 4; k++) { const a = ph + (k * Math.PI) / 4; p.line(cx - Math.cos(a) * (r - 2), cy - Math.sin(a) * (r - 2), cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2), '#4a2a14', 1); }
    p.disc(cx, cy, 1, '#e8c850');
  };
  for (const dir of DIRS) {
    out[dir] = [0, 1, 2, 3].map((i) => {
      const ph = (i / 4) * Math.PI * 2;
      if (dir === 'l' || dir === 'r') {
        const p = new Px(92, 58);
        horseSide(p, 0, 12, ph + 1, '#d8d2c4', '#6a6258'); horseSide(p, 6, 17, ph, '#3a2a22', '#14100c');
        p.line(48, 36, 70, 36, '#6a4a2a', 2);
        p.rect(60, 22, 26, 14, '#8a5a30'); p.rect(60, 22, 4, 14, '#a82020'); p.rect(60, 22, 26, 2, '#e8c850'); p.rect(62, 24, 22, 1, '#5a3a1a');
        p.paste(drv.l.walk[1], 52, -4);
        p.rect(60, 22, 26, 2, '#e8c850');
        wheel(p, 74, 40, 9, ph / 2); p.outline(OUTLINE);
        return dir === 'r' ? p.flipped().c : p.c;
      }
      const p = new Px(60, 96), horsesTop = dir === 'u';
      const cartY = horsesTop ? 52 : 4, hY = horsesTop ? 4 : 52;
      p.rect(14, cartY + 14, 4, 26, '#6a4a2a'); // pole hidden mostly
      p.rect(8, cartY, 44, 36, '#8a5a30'); p.rect(8, cartY, 44, 3, '#e8c850'); p.rect(8, cartY + 33, 44, 3, '#e8c850'); p.rect(10, cartY + 4, 40, 28, '#74482a');
      p.rect(horsesTop ? 8 : 8, horsesTop ? cartY + 33 : cartY, 44, 3, '#a82020');
      const w = (x) => { p.rect(x, cartY + 6, 5, 24, '#2a1a10'); for (let y = 0; y < 24; y += 4) p.rect(x + 1, cartY + 6 + ((y + i * 2) % 24), 3, 2, '#8a6a3a'); };
      w(1); w(54);
      p.paste(horsesTop ? drv.u.walk[1] : drv.d.walk[1], 10, cartY - 6);
      horseFront(p, 4, hY - 2, ph, '#d8d2c4', '#6a6258', horsesTop); horseFront(p, 30, hY - 2, ph + 1.5, '#3a2a22', '#14100c', horsesTop);
      p.outline(OUTLINE); return p.c;
    });
  }
  cache.chariot = out; return out;
}

// ---------------- animals & props ----------------
export function quadruped(kind) {
  const key = 'quad' + kind; if (cache[key]) return cache[key];
  const p = new Px(40, 30), col = kind === 'ox' ? '#8a5a38' : '#9a9aa2', dark = kind === 'ox' ? '#4a2a18' : '#5a5a62';
  p.rect(10, 24, 3, 5, dark); p.rect(26, 24, 3, 5, dark); p.ell(20, 17, 11, 6, col); p.rect(9, 16, 22, 4, shade(col, -0.18));
  p.rect(5, 8, 8, 8, col); p.rect(2, 13, 6, 5, shade(col, -0.2)); p.dot(6, 11, '#111'); p.line(31, 13, 35, 22, dark, 2);
  if (kind === 'ox') { p.rect(4, 5, 2, 3, '#efe6cf'); p.rect(11, 5, 2, 3, '#efe6cf'); p.rect(3, 4, 1, 1, '#efe6cf'); p.rect(13, 4, 1, 1, '#efe6cf'); p.rect(6, 6, 6, 2, '#e8d8c0'); }
  else { p.rect(6, 1, 2, 7, col); p.rect(10, 1, 2, 7, col); p.rect(7, 2, 1, 4, '#d8a0a0'); }
  p.rect(14, 24, 3, 5, col); p.rect(22, 24, 3, 5, col); p.rect(14, 28, 3, 1, dark); p.rect(22, 28, 3, 1, dark); p.rect(10, 28, 3, 1, dark); p.rect(26, 28, 3, 1, dark);
  p.outline(OUTLINE); cache[key] = p.c; return p.c;
}

export function rock(seed, r) {
  const R = rng(seed), p = new Px(r * 2 + 6, r * 2 + 6), c = r + 3;
  const base = ['#9a7a6a', '#8a6a5a', '#a88a74'][Math.floor(R() * 3)];
  p.ell(c, c + 2, r, Math.round(r * 0.75), shade(base, -0.3)); p.ell(c, c, r, Math.round(r * 0.75), base); p.ell(c - 1, c - 2, Math.round(r * 0.7), Math.round(r * 0.45), shade(base, 0.22));
  p.ell(c - 2, c - 3, Math.round(r * 0.3), Math.round(r * 0.2), shade(base, 0.45));
  for (let i = 0; i < r; i++) p.dot(c - r + R() * r * 2, c + R() * r * 0.8, shade(base, -0.35));
  p.outline(OUTLINE); return { c: p.c, ax: c, ay: c + Math.round(r * 0.6) };
}
export function bush(seed) {
  const R = rng(seed), p = new Px(24, 18), cols = ['#8a7a3a', '#a89448', '#6a6a30', '#c0a458'];
  for (let i = 0; i < 26; i++) { const x = 4 + R() * 16, h = 4 + R() * 9; p.line(x, 15, x + (R() - 0.5) * 6, 15 - h, cols[Math.floor(R() * 4)], 1); }
  p.ell(12, 15, 8, 2, '#5a4a28'); p.outline(OUTLINE); return { c: p.c, ax: 12, ay: 15 };
}
export function palm(seed) {
  const R = rng(seed), p = new Px(56, 70), tx = 28, by = 64;
  const bend = (R() - 0.5) * 8;
  for (let y = 0; y < 38; y++) { const t = y / 38, x = tx + bend * t * t; p.rect(x - 2, by - y, 5, 1, y % 4 === 0 ? '#5a3a20' : '#8a5a34'); p.rect(x + 1, by - y, 2, 1, '#6a4428'); }
  const top = [tx + bend, by - 38];
  const greens = ['#2a7a30', '#3a9a3a', '#58b448'];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + R() * 0.3, len = 16 + R() * 5;
    let px = top[0], py = top[1];
    for (let s = 0; s < len; s++) { const t = s / len; px = top[0] + Math.cos(a) * s * 1.1; py = top[1] + Math.sin(a) * s * 0.55 + t * t * 10 - 2; p.rect(px, py, 2, 2, greens[(s + k) % 3]); if (s % 3 === 0) { p.dot(px + 0, py + 2, greens[0]); p.dot(px, py - 1, greens[2]); } }
  }
  p.disc(top[0], top[1] + 1, 2, '#5a3a20'); p.outline(OUTLINE); return { c: p.c, ax: tx, ay: by };
}
export function column(seed, broken) {
  const R = rng(seed), h = broken ? 18 + R() * 8 : 38, p = new Px(22, 48), base = 46;
  p.rect(3, base - 4, 16, 4, '#d8cdb8'); p.rect(3, base - 4, 16, 1, '#f4ecd8'); p.rect(5, base - h, 12, h - 4, '#d8cdb8'); p.rect(5, base - h, 3, h - 4, '#f4ecd8'); p.rect(13, base - h, 4, h - 4, '#a89c88');
  for (let x = 8; x < 14; x += 3) p.rect(x, base - h, 1, h - 4, '#c0b49e');
  if (!broken) { p.rect(3, base - h - 3, 16, 4, '#e8dec8'); p.rect(3, base - h - 3, 16, 1, '#fff'); } else { for (let x = 5; x < 17; x += 2) p.rect(x, base - h - (R() * 3 | 0), 2, 3, '#d8cdb8'); }
  p.outline(OUTLINE); return { c: p.c, ax: 11, ay: base - 1 };
}
export function hay() {
  const p = new Px(22, 16); p.rect(2, 4, 18, 10, '#d8b448'); p.rect(2, 4, 18, 2, '#f0d878'); p.rect(2, 12, 18, 2, '#a88428'); for (let x = 4; x < 20; x += 3) p.rect(x, 6, 1, 6, '#b8962c'); p.rect(2, 8, 18, 1, '#8a6a20'); p.outline(OUTLINE); return { c: p.c, ax: 11, ay: 13 };
}
export function manger() {
  const p = new Px(40, 26);
  p.rect(4, 8, 32, 14, '#8a5a30'); p.rect(4, 8, 32, 2, '#b8864a'); p.rect(6, 22, 3, 3, '#6a4220'); p.rect(31, 22, 3, 3, '#6a4220');
  p.rect(6, 11, 28, 9, '#74482a');
  p.rect(7, 7, 26, 5, '#e8c860'); for (let x = 7; x < 33; x += 2) p.rect(x, 6 + (x % 3), 1, 3, '#f8e090');
  p.rect(12, 5, 16, 6, '#f8f4ea'); p.rect(12, 5, 16, 1, '#fff'); p.rect(12, 10, 16, 1, '#d8d0c0'); p.disc(11, 8, 3, '#f0c8a0'); p.dot(10, 7, '#2a1810'); p.dot(10, 9, '#d09070');
  p.outline(OUTLINE); return { c: p.c, ax: 20, ay: 24 };
}
export function torchPole() {
  const p = new Px(10, 30); p.rect(4, 8, 2, 20, '#7a5230'); p.rect(2, 4, 6, 5, '#4a3020'); p.rect(3, 4, 4, 2, '#e8a030'); p.outline(OUTLINE); return { c: p.c, ax: 5, ay: 28 };
}

// ---------------- UI sprites ----------------
export function heart(state) {
  const rows = ['.XX...XX.', 'XXXX.XXXX', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'];
  const p = new Px(11, 10);
  const col = state === 'full' ? '#e8283c' : '#3a1a2a', hi = state === 'full' ? '#ff8a96' : '#4a2a3a';
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === 'X') p.dot(x + 1, y + 1, col); }));
  if (state === 'full') { p.dot(2, 2, hi); p.dot(3, 2, hi); p.dot(2, 3, hi); }
  p.outline('#1c1024'); return p.c;
}

export function angel() {
  const p = new Px(64, 72);
  const W1 = '#ffffff', W2 = '#fff3d0', W3 = '#ffe39a', sh = '#e8c878';
  // wings: layered feathers fanning out
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const a = (-110 + k * 22) * (Math.PI / 180), len = 22 + (k < 3 ? k * 4 : (5 - k) * 3 + 8);
      const sx = 32 + s * 5, sy = 30;
      const ex = sx + s * Math.abs(Math.cos(a)) * len * 1.25 + 0, ey = sy + Math.sin(a) * len * 0.9 + 6;
      p.line(sx, sy, ex, ey, k % 2 ? W2 : W1, 4);
      p.line(sx, sy + 2, ex, ey + 2, sh, 1);
    }
  }
  p.outline('#c89a50');
  const q = new Px(64, 72);
  // body
  for (let y = 0; y < 34; y++) { const w = 6 + Math.round(y * 0.32); q.rect(32 - w, 30 + y, w * 2, 1, y < 6 ? W1 : W2); }
  q.rect(26, 30, 3, 34, sh); q.rect(36, 34, 3, 30, '#ffeab0');
  q.line(26, 34, 18, 48, W1, 3); q.line(38, 34, 46, 48, W1, 3); q.rect(16, 47, 4, 4, '#ffe0c0'); q.rect(44, 47, 4, 4, '#ffe0c0');
  q.disc(32, 24, 6, '#ffe8d0'); q.rect(26, 19, 12, 4, '#f2c860'); q.rect(25, 22, 2, 6, '#f2c860'); q.rect(37, 22, 2, 6, '#f2c860');
  q.dot(29, 25, '#2a1810'); q.dot(35, 25, '#2a1810');
  q.outline('#c89a50');
  q.ell(32, 11, 8, 2, '#ffd24a'); q.ell(32, 11, 5, 1, 'rgba(255,255,255,0)');
  p.x.drawImage(q.c, 0, 0);
  return p.c;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function backdrop(w = 320, h = 180) {
  const p = new Px(w, h), skyStops = ['#0e0c2e', '#1a1244', '#2e1a5a', '#4a2468', '#7a2e70', '#a83a6a', '#d04c5a', '#ee7048', '#ff9c46', '#ffc060', '#ffe08a'];
  const horizon = Math.round(h * 0.68);
  for (let y = 0; y < horizon; y++) for (let x = 0; x < w; x++) {
    const v = Math.pow(y / horizon, 1.15) * (skyStops.length - 1), th = BAYER[(y & 3) * 4 + (x & 3)] / 16, idx = Math.min(skyStops.length - 1, Math.floor(v + th));
    p.dot(x, y, skyStops[idx]);
  }
  const R = rng(7); for (let i = 0; i < 90; i++) { const y = R() * h * 0.38; p.dot(R() * w, y, i % 5 === 0 ? '#ffffff' : '#c8c0f0'); }
  // sun with banded glow
  const sx = Math.round(w * 0.68), sy = horizon - 6;
  for (const [r, c] of [[46, 'rgba(255,170,70,0.16)'], [34, 'rgba(255,190,80,0.22)'], [24, 'rgba(255,210,100,0.3)'], [16, 'rgba(255,230,140,0.5)']]) { p.x.fillStyle = c; p.x.beginPath(); p.x.arc(sx, sy, r, 0, 7); p.x.fill(); }
  p.disc(sx, sy, 10, '#fff4c0'); p.disc(sx, sy, 8, '#ffffe0');
  const layers = [['#b0586a', 0.55, 26], ['#8a3f66', 0.5, 30], ['#5f2c5c', 0.44, 36], ['#3a1c48', 0.4, 28], ['#1e0f30', 0.3, 20]];
  layers.forEach(([col, off, amp], li) => {
    for (let x = 0; x < w; x++) { const n = fbm(x * 0.022 + li * 13, li * 5) * 1.4 + Math.sin(x * 0.03 + li) * 0.12; const top = Math.round(horizon - 4 - (layers.length - li) * 4 + (0.7 - n) * amp - off * 8 + 14); p.rect(x, top, 1, h - top, col); }
  });
  // village silhouette
  for (let i = 0; i < 22; i++) { const bx = Math.round(w * 0.1 + i * 7 + R() * 4), bh = 5 + Math.floor(R() * 8), by = Math.round(h * 0.86); p.rect(bx, by - bh, 6, bh + 10, '#1a0c26'); if (i % 4 === 0) p.dot(bx + 2, by - bh + 3, '#ffc860'); }
  p.rect(0, Math.round(h * 0.92), w, h, '#12081c');
  return p.c;
}
