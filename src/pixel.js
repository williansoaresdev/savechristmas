// Tiny pixel-art toolkit: every sprite in the game is drawn by code with these helpers.
export function mkCanvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false;
  return { c, x };
}

export function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function toHex(r, g, b) { return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
export function shade(c, f) { const [r, g, b] = hex(c); return f < 0 ? toHex(r * (1 + f), g * (1 + f), b * (1 + f) + (-f) * 12) : toHex(r + (255 - r) * f, g + (255 - g) * f, b + (255 - b) * f); }
export function mix(a, b, t) { const A = hex(a), B = hex(b); return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Px {
  constructor(w, h) { const m = mkCanvas(w, h); this.c = m.c; this.x = m.x; this.w = w; this.h = h; }
  rect(x, y, w, h, col) { this.x.fillStyle = col; this.x.fillRect(x | 0, y | 0, w | 0, h | 0); }
  dot(x, y, col) { this.x.fillStyle = col; this.x.fillRect(x | 0, y | 0, 1, 1); }
  line(x0, y0, x1, y1, col, t = 1) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let err = dx + dy;
    this.x.fillStyle = col;
    for (;;) {
      this.x.fillRect(x0, y0, t, t);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  ell(cx, cy, rx, ry, col) {
    this.x.fillStyle = col;
    for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(1 - (y * y) / (ry * ry + 0.01))); this.x.fillRect((cx - w) | 0, (cy + y) | 0, w * 2 + 1, 1); }
  }
  disc(cx, cy, r, col) { this.ell(cx, cy, r, r, col); }
  ring(cx, cy, r, col) {
    this.x.fillStyle = col; const n = Math.max(12, r * 8);
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; this.x.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1); }
  }
  // 1px dark outline around opaque pixels
  outline(col = '#1a0f1c') {
    const { w, h } = this, id = this.x.getImageData(0, 0, w, h), d = id.data, src = new Uint8ClampedArray(d), [r, g, b] = hex(col);
    const A = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[(y * w + x) * 4 + 3]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (A(x, y) > 0) continue;
      if (A(x - 1, y) > 0 || A(x + 1, y) > 0 || A(x, y - 1) > 0 || A(x, y + 1) > 0) { const i = (y * w + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; }
    }
    this.x.putImageData(id, 0, 0); return this;
  }
  flipped() { const p = new Px(this.w, this.h); p.x.save(); p.x.translate(this.w, 0); p.x.scale(-1, 1); p.x.drawImage(this.c, 0, 0); p.x.restore(); return p; }
  paste(other, x, y) { this.x.drawImage(other.c || other, x | 0, y | 0); }
}

// Silhouette (all opaque pixels -> color) cached per source canvas, used for hit flashes
const silCache = new WeakMap();
export function silhouette(src, color = '#ffffff') {
  let m = silCache.get(src); if (m && m[color]) return m[color];
  const p = new Px(src.width, src.height); p.x.drawImage(src, 0, 0); p.x.globalCompositeOperation = 'source-atop'; p.x.fillStyle = color; p.x.fillRect(0, 0, src.width, src.height);
  if (!m) { m = {}; silCache.set(src, m); } m[color] = p.c; return p.c;
}

// Opaque pixels of a canvas as [x, y, [r,g,b]] list (for dust dissolve)
const pixCache = new WeakMap();
export function pixelsOf(src) {
  if (pixCache.has(src)) return pixCache.get(src);
  const x = src.getContext('2d', { willReadFrequently: true }), d = x.getImageData(0, 0, src.width, src.height).data, out = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { const p = i / 4; out.push([p % src.width, (p / src.width) | 0, toHex(d[i], d[i + 1], d[i + 2])]); }
  pixCache.set(src, out); return out;
}

// value noise for terrain
function h2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
export function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return (h2(xi, yi) * (1 - u) + h2(xi + 1, yi) * u) * (1 - v) + (h2(xi, yi + 1) * (1 - u) + h2(xi + 1, yi + 1) * u) * v;
}
export function fbm(x, y) { return vnoise(x, y) * 0.55 + vnoise(x * 2.1, y * 2.1) * 0.3 + vnoise(x * 4.3, y * 4.3) * 0.15; }
