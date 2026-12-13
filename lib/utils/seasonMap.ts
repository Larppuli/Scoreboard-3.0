import { PNG } from 'pngjs';
import { getWorldOutlines, type CountryOutline } from '@/lib/utils/countryOutlines';

export type MapPlace = { lat: number; lng: number };

export type RenderedMap = {
  dataUri: string;
  buffer: Buffer; // use this if you prefer a CID attachment
  width: number;
  height: number;
  countryCount: number;
  venueCount: number;
};

export type MapOptions = {
  width?: number;
  height?: number;
  scale?: number;
  /** Dot radius in CSS px (default 5.5) */
  dotRadius?: number;
  /** Grow the dot slightly for venues with several games (default false) */
  growByGames?: boolean;
  /** Draw a thin dashed route between consecutive venues (default false) */
  showRoute?: boolean;
  /** Zoom padding around the points. Higher = zoom out (default 1.45) */
  padding?: number;
};

type RGB = [number, number, number];
type Pt = [number, number];

const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];

const C = {
  seaCenter: hex('#eef3f8'),
  seaEdge: hex('#d6e0ec'),
  coast: hex('#a9bbd4'),
  grid: hex('#9fb0c6'),
  landFar: hex('#f7f5ef'),
  landFarLine: hex('#cdc8ba'),
  landActive: hex('#c9d6ec'),
  landActiveLine: hex('#3d5688'),
  dot: hex('#c4503a'),
  dotHalo: hex('#d9715c'),
  shadow: hex('#1b2540'),
  white: hex('#ffffff'),
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/* ------------------------------ canvas ------------------------------ */

class Canvas {
  png: PNG;
  constructor(public w: number, public h: number) {
    this.png = new PNG({ width: w, height: h });
  }

  blend(ix: number, iy: number, rgb: RGB, a: number) {
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h || a <= 0) return;
    const i = (this.w * iy + ix) * 4;
    const d = this.png.data;
    const ia = 1 - a;
    d[i] = rgb[0] * a + d[i] * ia;
    d[i + 1] = rgb[1] * a + d[i + 1] * ia;
    d[i + 2] = rgb[2] * a + d[i + 2] * ia;
    d[i + 3] = 255;
  }

  background() {
    const cx = this.w / 2;
    const cy = this.h / 2;
    const maxD = Math.hypot(this.w * 0.6, this.h * 0.6);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const t = clamp01(Math.hypot(x - cx, y - cy) / maxD);
        const i = (this.w * y + x) * 4;
        for (let k = 0; k < 3; k++) {
          this.png.data[i + k] = C.seaCenter[k] * (1 - t) + C.seaEdge[k] * t;
        }
        this.png.data[i + 3] = 255;
      }
    }
  }

  /** Anti-aliased line, pixel centres at +0.5 so coordinates are exact. */
  line(x0: number, y0: number, x1: number, y1: number, width: number, rgb: RGB, alpha: number) {
    const hw = width / 2;
    const pad = hw + 1;
    const minX = Math.max(0, Math.floor(Math.min(x0, x1) - pad));
    const maxX = Math.min(this.w - 1, Math.ceil(Math.max(x0, x1) + pad));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1) - pad));
    const maxY = Math.min(this.h - 1, Math.ceil(Math.max(y0, y1) + pad));
    if (minX > maxX || minY > maxY) return;

    const vx = x1 - x0;
    const vy = y1 - y0;
    const lenSq = vx * vx + vy * vy;

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const t = lenSq > 0 ? clamp01(((px - x0) * vx + (py - y0) * vy) / lenSq) : 0;
        const d = Math.hypot(px - (x0 + t * vx), py - (y0 + t * vy));
        const cov = clamp01(hw + 0.5 - d);
        if (cov > 0) this.blend(x, y, rgb, alpha * cov);
      }
    }
  }

  polyline(pts: Pt[], width: number, rgb: RGB, alpha: number) {
    for (let i = 0; i < pts.length - 1; i++) {
      this.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], width, rgb, alpha);
    }
  }

  disc(cx: number, cy: number, r: number, rgb: RGB, alpha: number) {
    const x0 = Math.max(0, Math.floor(cx - r - 1));
    const x1 = Math.min(this.w - 1, Math.ceil(cx + r + 1));
    const y0 = Math.max(0, Math.floor(cy - r - 1));
    const y1 = Math.min(this.h - 1, Math.ceil(cy + r + 1));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        const cov = clamp01(r + 0.5 - d);
        if (cov > 0) this.blend(x, y, rgb, alpha * cov);
      }
    }
  }

  ring(cx: number, cy: number, r: number, width: number, rgb: RGB, alpha: number) {
    const R = r + width;
    const x0 = Math.max(0, Math.floor(cx - R - 1));
    const x1 = Math.min(this.w - 1, Math.ceil(cx + R + 1));
    const y0 = Math.max(0, Math.floor(cy - R - 1));
    const y1 = Math.min(this.h - 1, Math.ceil(cy + R + 1));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        const cov = clamp01(width / 2 + 0.5 - Math.abs(d - r));
        if (cov > 0) this.blend(x, y, rgb, alpha * cov);
      }
    }
  }

  /** Soft radial falloff (used for halo and shadow). */
  glow(cx: number, cy: number, R: number, rgb: RGB, alpha: number) {
    const x0 = Math.max(0, Math.floor(cx - R));
    const x1 = Math.min(this.w - 1, Math.ceil(cx + R));
    const y0 = Math.max(0, Math.floor(cy - R));
    const y1 = Math.min(this.h - 1, Math.ceil(cy + R));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const t = 1 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / R;
        if (t > 0) this.blend(x, y, rgb, alpha * t * t);
      }
    }
  }

  /** Even-odd scanline fill (handles holes). */
  fill(rings: Pt[][], rgb: RGB, alpha: number) {
    let minY = Infinity;
    let maxY = -Infinity;
    for (const r of rings) {
      for (const p of r) {
        if (p[1] < minY) minY = p[1];
        if (p[1] > maxY) maxY = p[1];
      }
    }
    const yStart = Math.max(0, Math.floor(minY));
    const yEnd = Math.min(this.h - 1, Math.ceil(maxY));

    for (let y = yStart; y <= yEnd; y++) {
      const yc = y + 0.5;
      const xs: number[] = [];
      for (const r of rings) {
        for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
          const [xi, yi] = r[i];
          const [xj, yj] = r[j];
          if (yi > yc !== yj > yc) {
            xs.push(xi + ((yc - yi) * (xj - xi)) / (yj - yi));
          }
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.max(0, Math.ceil(xs[k] - 0.5));
        const xb = Math.min(this.w - 1, Math.floor(xs[k + 1] - 0.5));
        for (let x = xa; x <= xb; x++) this.blend(x, y, rgb, alpha);
      }
    }
  }
}

/* ------------------------- geometry helpers ------------------------- */

const RAD = Math.PI / 180;
const mercY = (lat: number) =>
  Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, lat)) * RAD) / 2));

function pointInRing(lng: number, lat: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function pointInCountry(lng: number, lat: number, c: CountryOutline): boolean {
  for (const poly of c.polygons) {
    if (!poly[0] || !pointInRing(lng, lat, poly[0])) continue;
    if (!poly.slice(1).some((h) => pointInRing(lng, lat, h))) return true;
  }
  return false;
}

/** Country containing the point; falls back to a very close coastline. */
function countryFor(lat: number, lng: number, all: CountryOutline[]): CountryOutline | null {
  for (const c of all) if (pointInCountry(lng, lat, c)) return c;

  let best: CountryOutline | null = null;
  let bestD = 1.2 * 1.2; // degrees²
  const k = Math.cos(lat * RAD);
  for (const c of all) {
    for (const poly of c.polygons) {
      for (const [lo, la] of poly[0] ?? []) {
        const d = ((lo - lng) * k) ** 2 + (la - lat) ** 2;
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
    }
  }
  return best;
}

/* ------------------------------ render ------------------------------ */

export function renderGameMapPng(
  places: MapPlace[],
  opts: MapOptions = {}
): RenderedMap | null {
  if (places.length === 0) return null;

  const S = opts.scale ?? 2;
  const W = (opts.width ?? 584) * S;
  const H = (opts.height ?? 420) * S;
  const baseR = (opts.dotRadius ?? 5.5) * S;
  const pad = opts.padding ?? 1.45;

  try {
    /* --- projection fitted to the game locations --- */
    const xs = places.map((p) => p.lng * RAD);
    const ys = places.map((p) => mercY(p.lat));
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const spanX = Math.max((maxX - minX) * pad, 0.16);
    const spanY = Math.max((maxY - minY) * pad, 0.11);
    const scale = Math.min(W / spanX, H / spanY);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    const proj = (lng: number, lat: number): Pt => [
      W / 2 + (lng * RAD - cx) * scale,
      H / 2 - (mercY(lat) - cy) * scale,
    ];

    const cv = new Canvas(W, H);
    cv.background();

    /* --- very light graticule --- */
    const lngMin = (cx - W / 2 / scale) / RAD;
    const lngMax = (cx + W / 2 / scale) / RAD;
    const latOf = (py: number) =>
      (2 * Math.atan(Math.exp(cy - (py - H / 2) / scale)) - Math.PI / 2) / RAD;
    const latTop = latOf(0);
    const latBottom = latOf(H);
    const spanDeg = lngMax - lngMin;
    const step = spanDeg > 60 ? 10 : spanDeg > 25 ? 5 : spanDeg > 10 ? 2 : spanDeg > 4 ? 1 : 0.5;

    for (let g = Math.ceil(lngMin / step) * step; g <= lngMax; g += step) {
      const x = proj(g, 0)[0];
      cv.line(x, 0, x, H, 1 * S, C.grid, 0.14);
    }
    for (let g = Math.ceil(latBottom / step) * step; g <= latTop; g += step) {
      const y = proj(0, g)[1];
      cv.line(0, y, W, y, 1 * S, C.grid, 0.14);
    }

    /* --- countries --- */
    const world = getWorldOutlines();
    const activeCodes = new Set<string>();
    for (const p of places) {
      const c = countryFor(p.lat, p.lng, world);
      if (c) activeCodes.add(c.code);
    }

    const projected = world.map((country) => ({
      active: activeCodes.has(country.code),
      polys: country.polygons
        .map((poly) => poly.map((ring) => ring.map(([lo, la]) => proj(lo, la))))
        .filter((poly) => {
          const o = poly[0];
          if (!o || o.length < 3) return false;
          let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
          for (const [x, y] of o) {
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
          return x1 >= 0 && x0 <= W && y1 >= 0 && y0 <= H && x1 - x0 < W * 40;
        }),
    }));

    // 1) soft coastal shading in the sea around all land (gives depth)
    for (const { polys } of projected) {
      for (const poly of polys) {
        const outer = poly[0];
        cv.polyline(outer, 16 * S, C.coast, 0.05);
        cv.polyline(outer, 9 * S, C.coast, 0.08);
        cv.polyline(outer, 4 * S, C.coast, 0.12);
      }
    }

    // 2) context countries first, played countries on top
    for (const pass of [false, true]) {
      for (const { active, polys } of projected) {
        if (active !== pass) continue;
        for (const poly of polys) {
          cv.fill(poly, active ? C.landActive : C.landFar, 1);
          for (const ring of poly) {
            if (active) {
              cv.polyline(ring, 6 * S, C.landActiveLine, 0.1); // soft halo
              cv.polyline(ring, 1.3 * S, C.landActiveLine, 0.9);
            } else {
              cv.polyline(ring, 0.9 * S, C.landFarLine, 0.9);
            }
          }
        }
      }
    }

    /* --- group games by venue --- */
    const groups = new Map<string, { pt: Pt; count: number }>();
    for (const p of places) {
      const key = `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`;
      const g = groups.get(key);
      if (g) g.count += 1;
      else groups.set(key, { pt: proj(p.lng, p.lat), count: 1 });
    }

    /* --- optional dashed route in game order --- */
    if (opts.showRoute) {
      let prevKey = '';
      let prev: Pt | null = null;
      for (const p of places) {
        const key = `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`;
        const cur = groups.get(key)!.pt;
        if (prev && key !== prevKey) {
          const [ax, ay] = prev;
          const [bx, by] = cur;
          const len = Math.hypot(bx - ax, by - ay);
          const dash = 7 * S;
          const gap = 6 * S;
          const n = Math.max(1, Math.floor(len / (dash + gap)));
          for (let i = 0; i <= n; i++) {
            const t0 = (i * (dash + gap)) / len;
            const t1 = Math.min(1, (i * (dash + gap) + dash) / len);
            if (t0 >= 1) break;
            cv.line(
              ax + (bx - ax) * t0, ay + (by - ay) * t0,
              ax + (bx - ax) * t1, ay + (by - ay) * t1,
              1.2 * S, C.landActiveLine, 0.55
            );
          }
        }
        prev = cur;
        prevKey = key;
      }
    }

    /* --- plain dots --- */
    for (const { pt: [x, y], count } of groups.values()) {
      const r = baseR + (opts.growByGames ? Math.min(count - 1, 3) * 0.7 * S : 0);
      cv.disc(x, y, r, C.dot, 1);
    }

    const buffer = PNG.sync.write(cv.png, { colorType: 2, deflateLevel: 9 });
    return {
      dataUri: `data:image/png;base64,${buffer.toString('base64')}`,
      buffer,
      width: W,
      height: H,
      countryCount: activeCodes.size,
      venueCount: groups.size,
    };
  } catch {
    return null;
  }
}