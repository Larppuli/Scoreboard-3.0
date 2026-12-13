import { PNG } from 'pngjs';
import type { Season, GameDoc, GamePlace, CountryOutline, AwardItem } from '@/app/types';
import type { LngLatRing } from '@/lib/utils/countryOutlines';
import { renderGameMapPng } from '@/lib/utils/seasonMap';

/* ------------------------------------------------------------------ */
/*  Värit ja fontit                                                    */
/* ------------------------------------------------------------------ */

const INK = '#111640';
const NIGHT_SOFT = '#b9c0ea';
const NIGHT_LINE = '#2c3370';
const TEXT_SOFT = '#5a607f';
const TEXT_BODY = '#333958';
const BLUE_DEEP = '#101772';
const SUN = '#ffd23f';
const SILVER = '#d5d9ea';
const BRONZE = '#efc9ae';
const CORAL_TINT = '#ffd5d7';
const MIST = '#f3f4fb';
const PAGE_BG = '#e7e9f4';
const LINE = '#e2e4f0';
const POSITIVE = '#0f7a4a';
const NEGATIVE = '#c62828';

const FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/* Kapea otsikkofontti: nimet, otsikot ja isot numerot */
const DISPLAY =
  "'Avenir Next Condensed', 'Roboto Condensed', 'Arial Narrow', sans-serif-condensed, Arial, sans-serif";

type StandingRow = NonNullable<Season['standings']>[number];

/* ------------------------------------------------------------------ */
/*  Apufunktiot                                                        */
/* ------------------------------------------------------------------ */

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const formatPoints = (points: number) => `${points > 0 ? '+' : ''}${points}`;

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function isZeroCoordinate(lat: number, lng: number): boolean {
  return Math.abs(lat) < 1e-4 && Math.abs(lng) < 1e-4;
}

function extractGamePlaces(games: GameDoc[]): GamePlace[] {
  const places: GamePlace[] = [];

  for (const game of games) {
    const raw = game as unknown as {
      location?: {
        name?: string;
        city?: string;
        lat?: unknown;
        lng?: unknown;
        latitude?: unknown;
        longitude?: unknown;
      } | null;
    };

    const loc = raw.location;
    if (!loc || typeof loc !== 'object') continue;

    const lat = toFiniteNumber(loc.lat ?? loc.latitude);
    const lng = toFiniteNumber(loc.lng ?? loc.longitude);
    if (lat === null || lng === null) continue;
    if (isZeroCoordinate(lat, lng)) continue;

    const label =
      loc.name?.trim() ||
      loc.city?.trim() ||
      `${lat.toFixed(2)}, ${lng.toFixed(2)}`;

    places.push({
      index: places.length + 1,
      name: label,
      sport: game.sport?.trim() || 'Ottelu',
      lat: Number(lat.toFixed(5)),
      lng: Number(lng.toFixed(5)),
    });
  }

  return places;
}

function pointInRing(lng: number, lat: number, ring: LngLatRing): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];

    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInCountry(
  lng: number,
  lat: number,
  country: CountryOutline
): boolean {
  for (const polygon of country.polygons) {
    if (polygon.length === 0) continue;
    const outerRing = polygon[0];
    if (!pointInRing(lng, lat, outerRing)) continue;

    let inHole = false;
    for (let h = 1; h < polygon.length; h++) {
      if (pointInRing(lng, lat, polygon[h])) {
        inHole = true;
        break;
      }
    }
    if (!inHole) return true;
  }
  return false;
}

function distToSegmentSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq > 0 ? Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq)) : 0;
  const projX = ax + t * vx;
  const projY = ay + t * vy;
  const dx = px - projX;
  const dy = py - projY;
  return dx * dx + dy * dy;
}

function minDistSqToCountry(
  lat: number,
  lng: number,
  country: CountryOutline
): number {
  const cosLat = Math.cos((lat * Math.PI) / 180);
  const px = lng * cosLat;
  const py = lat;
  let best = Infinity;

  for (const polygon of country.polygons) {
    const outer = polygon[0] ?? [];
    for (let i = 0; i < outer.length - 1; i++) {
      const [lng1, lat1] = outer[i];
      const [lng2, lat2] = outer[i + 1];
      const dSq = distToSegmentSq(
        px,
        py,
        lng1 * cosLat,
        lat1,
        lng2 * cosLat,
        lat2
      );
      if (dSq < best) best = dSq;
    }
  }

  return best;
}

function countryCentroid(country: CountryOutline): { lat: number; lng: number } {
  let sumLng = 0;
  let sumLat = 0;
  let count = 0;

  for (const polygon of country.polygons) {
    const outer = polygon[0] ?? [];
    for (const [lng, lat] of outer) {
      sumLng += lng;
      sumLat += lat;
      count += 1;
    }
  }

  return count > 0
    ? { lng: sumLng / count, lat: sumLat / count }
    : { lng: 25, lat: 62 };
}

function findCountryForPoint(
  lat: number,
  lng: number,
  outlines: CountryOutline[]
): CountryOutline | null {
  for (const country of outlines) {
    if (pointInCountry(lng, lat, country)) {
      return country;
    }
  }

  let nearest: CountryOutline | null = null;
  let bestDistSq = Infinity;

  for (const country of outlines) {
    const dSq = minDistSqToCountry(lat, lng, country);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      nearest = country;
    }
  }

  return nearest;
}

function getActiveCountries(
  places: GamePlace[],
  outlines: CountryOutline[]
): CountryOutline[] {
  const matchedCodes = new Set<string>();

  for (const place of places) {
    const found = findCountryForPoint(place.lat, place.lng, outlines);
    if (found) {
      matchedCodes.add(found.code);
    }
  }

  return outlines.filter((c) => matchedCodes.has(c.code));
}

function blendPixel(
  png: PNG,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a: number
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= png.width || iy < 0 || iy >= png.height) return;

  const idx = (png.width * iy + ix) * 4;
  const alpha = Math.max(0, Math.min(1, a));
  const invAlpha = 1 - alpha;

  png.data[idx] = Math.round(r * alpha + png.data[idx] * invAlpha);
  png.data[idx + 1] = Math.round(g * alpha + png.data[idx + 1] * invAlpha);
  png.data[idx + 2] = Math.round(b * alpha + png.data[idx + 2] * invAlpha);
  png.data[idx + 3] = 255;
}

function drawLine(
  png: PNG,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  r: number,
  g: number,
  b: number,
  a = 0.85,
  thickness = 2
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 1.5));
  const half = (thickness - 1) / 2;

  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const cx = x0 + dx * t;
    const cy = y0 + dy * t;

    if (thickness <= 1) {
      blendPixel(png, cx, cy, r, g, b, a);
    } else {
      for (let oy = -Math.ceil(half); oy <= Math.ceil(half); oy++) {
        for (let ox = -Math.ceil(half); ox <= Math.ceil(half); ox++) {
          if (Math.hypot(ox, oy) <= half + 0.5) {
            blendPixel(png, cx + ox, cy + oy, r, g, b, a);
          }
        }
      }
    }
  }
}

function buildCountryOutlinePngDataUri(
  countries: CountryOutline[],
  projectPx: (lng: number, lat: number) => { x: number; y: number },
  width: number,
  height: number
): string | null {
  try {
    const png = new PNG({ width, height });

    for (let i = 0; i < png.data.length; i += 4) {
      png.data[i] = 0xee;
      png.data[i + 1] = 0xf2;
      png.data[i + 2] = 0xff;
      png.data[i + 3] = 255;
    }

    for (const country of countries) {
      for (const polygon of country.polygons) {
        const outer = polygon[0] ?? [];
        if (outer.length < 2) continue;

        for (let i = 0; i < outer.length - 1; i++) {
          const [lng1, lat1] = outer[i];
          const [lng2, lat2] = outer[i + 1];
          const p1 = projectPx(lng1, lat1);
          const p2 = projectPx(lng2, lat2);
          drawLine(png, p1.x, p1.y, p2.x, p2.y, 0x1b, 0x2a, 0xa9, 0.85, 2);
        }
      }
    }

    const buffer = PNG.sync.write(png);
    return `data:image/png;base64,${buffer.toString('base64')}`;
  } catch {
    return null;
  }
}

function buildCountryLabelsLayer(
  countries: CountryOutline[],
  projectPct: (lng: number, lat: number) => { xPct: number; yPct: number }
): string {
  return countries
    .map((country) => {
      const center = countryCentroid(country);
      const pos = projectPct(center.lng, center.lat);
      if (pos.xPct < 6 || pos.xPct > 94 || pos.yPct < 8 || pos.yPct > 92) {
        return '';
      }
      return `
        <div style="
          position: absolute;
          left: ${pos.xPct}%;
          top: ${pos.yPct}%;
          transform: translate(-50%, -50%);
          padding: 2px 8px;
          border-radius: 8px;
          background-color: rgba(255, 255, 255, 0.84);
          font-family: ${FONT};
          font-size: 11px;
          font-weight: 800;
          color: ${BLUE_DEEP};
          letter-spacing: 0.4px;
          white-space: nowrap;
        ">
          ${escapeHtml(country.name)}
        </div>`;
    })
    .join('');
}

function mapSection(games: GameDoc[]): string {
  const places = extractGamePlaces(games);
  if (places.length === 0) return '';

  const map = renderGameMapPng(places);
  if (!map) return '';

  return section(
    'Pelien sijainnit',
    `<div style="border-radius: 14px; overflow: hidden; background-color: ${MIST}; border: 1px solid ${LINE}; line-height: 0; font-size: 0;">
      <img
        src="${map.dataUri}"
        alt="Kartta pelipaikoista"
        width="568"
        style="display: block; width: 100%; max-width: 568px; height: auto; border: 0;"
      />
    </div>`
  );
}

function getTopSport(games: GameDoc[]): { sport: string; count: number } {
  const counts = new Map<string, number>();

  for (const game of games) {
    const sport = game.sport?.trim() || 'Tuntematon';
    counts.set(sport, (counts.get(sport) ?? 0) + 1);
  }

  let topSport = '—';
  let topCount = 0;

  for (const [sport, count] of counts.entries()) {
    if (count > topCount) {
      topSport = sport;
      topCount = count;
    }
  }

  return { sport: topSport, count: topCount };
}

function getLeagueStats(standings: StandingRow[]) {
  const sorted = [...standings].sort((a, b) => a.position - b.position);
  const champion = sorted.find((s) => s.position === 1) ?? sorted[0] ?? null;
  const runnerUp = sorted.find((s) => s.position === 2) ?? null;
  const third = sorted.find((s) => s.position === 3) ?? null;
  const lastRow = sorted.length >= 3 ? sorted[sorted.length - 1] : null;

  const bestWinRateRow = sorted.reduce<StandingRow | null>((best, row) => {
    if (row.played <= 0) return best;
    if (!best) return row;
    return row.wins / row.played > best.wins / best.played ? row : best;
  }, null);

  const mostWinsRow = sorted.reduce<StandingRow | null>((best, row) => {
    if (!best) return row;
    return row.wins > best.wins ? row : best;
  }, null);

  const bestWinPct =
    bestWinRateRow && bestWinRateRow.played > 0
      ? Math.round((bestWinRateRow.wins / bestWinRateRow.played) * 100)
      : null;

  return {
    sorted,
    champion,
    runnerUp,
    third,
    lastRow,
    bestWinRateRow,
    mostWinsRow,
    bestWinPct,
  };
}

function formatStoryParagraphs(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((paragraph, index) => {
      const safe = escapeHtml(paragraph).replaceAll('\n', '<br />');
      const size = index === 0 ? 19 : 16;
      const weight = index === 0 ? 600 : 400;
      const color = index === 0 ? INK : TEXT_BODY;
      return `
        <p style="margin: 0 0 16px 0; font-family: ${FONT}; font-size: ${size}px; line-height: 1.65; font-weight: ${weight}; color: ${color};">
          ${safe}
        </p>`;
    })
    .join('');
}

/** Sisältöosion yhteinen kehys: erotinviiva, otsikko ja sisältö */
function section(title: string, content: string): string {
  return `
    <tr>
      <td class="pad" style="padding: 36px 36px 0 36px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr>
            <td style="border-top: 1px solid ${LINE}; padding-top: 26px;">
              <h2 style="margin: 0 0 18px 0; font-family: ${DISPLAY}; font-size: 32px; line-height: 1.12; font-weight: 700; letter-spacing: 0.2px; color: ${INK};">
                ${escapeHtml(title)}
              </h2>
              ${content}
            </td>
          </tr>
        </table>
      </td>
    </tr>`;
}

/** Mestarin tulostaulun yksi luku (tumma tausta) */
function heroStat(
  value: string,
  label: string,
  color = '#ffffff',
  isFirst = false
): string {
  return `
    <td width="25%" align="center" valign="top" style="width: 25%; padding: 18px 4px 0 4px;${isFirst ? '' : ` border-left: 1px solid ${NIGHT_LINE};`}">
      <div style="font-family: ${DISPLAY}; font-size: 36px; line-height: 1.1; font-weight: 700; color: ${color}; white-space: nowrap;">
        ${value}
      </div>
      <div style="margin-top: 2px; font-family: ${FONT}; font-size: 13px; line-height: 1.4; color: ${NIGHT_SOFT};">
        ${escapeHtml(label)}
      </div>
    </td>`;
}

/** Kauden yhteenvetopalkin yksi sarake */
function seasonStat(
  value: string,
  label: string,
  sub: string,
  width: string,
  isFirst = false
): string {
  const plainLen = value
    .replace(/<[^>]*>/g, '')
    .replace(/&[^;]+;/g, 'X')
    .trim().length;
  const valueClass =
    plainLen > 14 ? 'value-xl' : plainLen > 9 ? 'value-long' : 'value';
  const fontSize = plainLen > 14 ? 26 : plainLen > 9 ? 31 : 38;

  return `
    <td class="col${isFirst ? ' col-first' : ''}" width="${width}" valign="top" style="width: ${width}; padding: 20px 22px;${isFirst ? '' : ` border-left: 1px solid ${SILVER};`}">
      <div class="${valueClass}" style="font-family: ${DISPLAY}; font-size: ${fontSize}px; line-height: 42px; font-weight: 700; color: ${INK}; overflow-wrap: break-word; word-break: break-word;">
        ${value}
      </div>
      <div style="margin-top: 4px; font-family: ${FONT}; font-size: 14px; line-height: 1.35; font-weight: 700; color: ${INK};">
        ${escapeHtml(label)}
      </div>
      <div style="margin-top: 1px; font-family: ${FONT}; font-size: 13px; line-height: 1.35; color: ${TEXT_SOFT};">
        ${sub}
      </div>
    </td>`;
}

function standingsSection(
  standings: StandingRow[],
  standingsRowsHtml: string
): string {
  if (standings.length === 0) return '';

  const th = (label: string, align = 'center', width = '', className = '') =>
    `<th class="${className}" align="${align}"${width ? ` width="${width}"` : ''} style="padding: 0 4px 10px 4px; border-bottom: 2px solid ${INK}; font-family: ${FONT}; font-size: 12px; font-weight: 700; letter-spacing: 0.4px; text-transform: uppercase; color: ${TEXT_SOFT}; text-align: ${align};">${label}</th>`;

  return section(
    'Loppusarjataulukko',
    `<table width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse: collapse;">
      <thead>
        <tr>
          ${th('Sija', 'center', '44', 'rank')}
          ${th('Pelaaja', 'left')}
          ${th('O', 'center', '34', 'num')}
          ${th('V', 'center', '34', 'num')}
          ${th('T', 'center', '34', 'num')}
          ${th('Pisteet', 'right', '64')}
        </tr>
      </thead>
      <tbody>
        ${standingsRowsHtml}
      </tbody>
    </table>
    <div style="margin-top: 12px; font-family: ${FONT}; font-size: 13px; line-height: 1.45; color: ${TEXT_SOFT};">
      O = ottelut, V = voitot, T = tappiot
    </div>`
  );
}

function awardRow(
  icon: string,
  badgeBg: string,
  cardBg: string,
  borderColor: string,
  label: string,
  name: string,
  meta: string,
  isLast = false
): string {
  return `
    <tr>
      <td style="padding: 0 0 ${isLast ? 0 : 12}px 0;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${cardBg}" style="background-color: ${cardBg}; border: 1px solid ${borderColor}; border-radius: 14px;">
          <tr>
            <td width="52" valign="middle" style="width: 52px; padding: 14px 0 14px 14px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td width="52" height="52" align="center" valign="middle" bgcolor="${badgeBg}" style="width: 52px; height: 52px; background-color: ${badgeBg}; border: 1px solid ${borderColor}; border-radius: 13px; font-size: 24px; line-height: 52px;">
                    ${icon}
                  </td>
                </tr>
              </table>
            </td>
            <td valign="middle" style="padding: 14px 16px;">
              <div style="font-family: ${FONT}; font-size: 11px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; line-height: 1.3; color: ${TEXT_SOFT};">
                ${escapeHtml(label)}
              </div>
              <div style="margin-top: 2px; font-family: ${DISPLAY}; font-size: 25px; line-height: 1.15; font-weight: 700; color: ${INK}; word-break: break-word;">
                ${name}
              </div>
              <div style="margin-top: 3px; font-family: ${FONT}; font-size: 14px; line-height: 1.35; color: ${TEXT_BODY};">
                ${meta}
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>`;
}

/** Palkintokorokkeen yksi sarake */
function podiumColumn(
  row: StandingRow,
  place: 1 | 2 | 3
): string {
  const config = {
    1: { height: 112, bg: SUN, nameSize: 27, numberSize: 60 },
    2: { height: 80, bg: SILVER, nameSize: 22, numberSize: 44 },
    3: { height: 58, bg: BRONZE, nameSize: 22, numberSize: 36 },
  }[place];
  const nameSize = row.userId.length > 12 ? 17 : config.nameSize;

  return `
    <td class="pod" width="33%" valign="bottom" align="center" style="padding: 0 4px;">
      <div style="font-family: ${DISPLAY}; font-size: ${nameSize}px; line-height: 1.15; font-weight: 700; color: ${INK}; word-break: break-word;">
        ${escapeHtml(row.userId)}
      </div>
      <div style="margin: 2px 0 10px 0; font-family: ${FONT}; font-size: 14px; color: ${TEXT_SOFT};">
        ${formatPoints(row.points)} p
      </div>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
        <tr>
          <td align="center" valign="middle" height="${config.height}" bgcolor="${config.bg}" style="height: ${config.height}px; background-color: ${config.bg}; border-radius: 10px 10px 0 0; font-family: ${DISPLAY}; font-size: ${config.numberSize}px; font-weight: 700; color: ${INK};">
            ${place}
          </td>
        </tr>
      </table>
    </td>`;
}

/* ------------------------------------------------------------------ */
/*  Pääpohja                                                           */
/* ------------------------------------------------------------------ */

export function buildSeasonRecapEmailHtml(
  season: Season,
  games: GameDoc[],
  summaryText: string
): string {
  const {
    sorted: standings,
    champion,
    runnerUp,
    third,
    lastRow,
    bestWinRateRow,
    mostWinsRow,
    bestWinPct,
  } = getLeagueStats(season.standings ?? []);

  const rawChampionName =
    season.winnerId || champion?.userId || 'Kauden mestari';
  const championName = escapeHtml(rawChampionName);
  const seasonTitle = escapeHtml(season.name);
  const topSport = getTopSport(games);

  /* Pitkä nimi saa pienemmän fontin, jottei se katkea rumasti */
  const hero =
    rawChampionName.length > 14
      ? { className: 'hero-name-long', size: 56 }
      : rawChampionName.length > 8
        ? { className: 'hero-name-mid', size: 76 }
        : { className: 'hero-name', size: 104 };

  const issueDate = new Date().toLocaleDateString('fi-FI', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  /* ---- Palkinnot ---- */
  const awardItems: AwardItem[] = [];

  if (bestWinRateRow && bestWinPct !== null) {
    awardItems.push({
      num: '01',
      tag: 'VOITTO-%',
      metric: `${bestWinPct}%`,
      metricSub: `${bestWinRateRow.wins}/${bestWinRateRow.played}`,
      cardBg: INK,
      borderColor: '#2a336e',
      topBarBg: '#171e54',
      topBarBorder: '#28316b',
      numBg: SUN,
      numColor: INK,
      tagColor: SUN,
      titleColor: '#d7dcf8',
      nameColor: '#ffffff',
      metaColor: NIGHT_SOFT,
      boxBg: '#19215c',
      boxBorder: '#3a458c',
      metricColor: SUN,
      metricSubColor: '#e2e6ff',
      label: 'Paras voittoprosentti',
      name: escapeHtml(bestWinRateRow.userId),
      meta: `${bestWinRateRow.wins} voittoa ${bestWinRateRow.played} ottelusta`,
    });
  }

  if (mostWinsRow && mostWinsRow.wins > 0) {
    awardItems.push({
      num: '02',
      tag: 'VOITOT',
      metric: `${mostWinsRow.wins}`,
      metricSub: mostWinsRow.wins === 1 ? 'VOITTO' : 'VOITTOA',
      cardBg: '#ffffff',
      borderColor: '#cfd6f0',
      topBarBg: MIST,
      topBarBorder: LINE,
      numBg: INK,
      numColor: SUN,
      tagColor: BLUE_DEEP,
      titleColor: TEXT_SOFT,
      nameColor: INK,
      metaColor: TEXT_BODY,
      boxBg: MIST,
      boxBorder: '#d7dcef',
      metricColor: INK,
      metricSubColor: TEXT_SOFT,
      label: 'Eniten voittoja',
      name: escapeHtml(mostWinsRow.userId),
      meta: `${mostWinsRow.played} ottelua kauden aikana`,
    });
  }

  if (lastRow) {
    awardItems.push({
      num: '03',
      tag: 'SIJOITUS',
      metric: formatPoints(lastRow.points),
      metricSub: `SIJA ${lastRow.position}.`,
      cardBg: '#fffafa',
      borderColor: '#f1c2c6',
      topBarBg: '#ffe9eb',
      topBarBorder: '#f5cfd2',
      numBg: NEGATIVE,
      numColor: '#ffffff',
      tagColor: NEGATIVE,
      titleColor: '#8d353c',
      nameColor: INK,
      metaColor: TEXT_BODY,
      boxBg: CORAL_TINT,
      boxBorder: '#f0b8bd',
      metricColor: NEGATIVE,
      metricSubColor: '#7f242b',
      label: 'Puulusikka',
      name: escapeHtml(lastRow.userId),
      meta: `Sijoitus ${lastRow.position}. (${lastRow.played} ottelua)`,
    });
  }

  const awards = awardItems.map((item, index) => {
    const isLast = index === awardItems.length - 1;
    return `
      <tr>
        <td style="padding: 0 0 ${isLast ? 0 : 14}px 0;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${item.cardBg}" style="background-color: ${item.cardBg}; border: 1px solid ${item.borderColor}; border-radius: 16px; overflow: hidden;">
            <tr>
              <td bgcolor="${item.topBarBg}" style="background-color: ${item.topBarBg}; padding: 9px 16px; border-bottom: 1px solid ${item.topBarBorder};">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td valign="middle">
                      <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                        <tr>
                          <td bgcolor="${item.numBg}" style="background-color: ${item.numBg}; padding: 2px 8px; border-radius: 5px; font-family: ${DISPLAY}; font-size: 13px; font-weight: 800; letter-spacing: 0.6px; line-height: 1.2; color: ${item.numColor};">
                            ${escapeHtml(item.num)}
                          </td>
                          <td style="padding-left: 8px; font-family: ${FONT}; font-size: 10px; font-weight: 800; letter-spacing: 1.3px; text-transform: uppercase; line-height: 1.2; color: ${item.tagColor};">
                            ${escapeHtml(item.tag)}
                          </td>
                        </tr>
                      </table>
                    </td>
                    <td align="right" valign="middle" style="font-family: ${FONT}; font-size: 12px; font-weight: 700; letter-spacing: 0.2px; color: ${item.titleColor};">
                      ${escapeHtml(item.label)}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding: 15px 16px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td valign="middle" style="padding-right: 14px;">
                      <div style="font-family: ${DISPLAY}; font-size: 30px; line-height: 1.08; font-weight: 800; color: ${item.nameColor}; word-break: break-word;">
                        ${item.name}
                      </div>
                      <div style="margin-top: 5px; font-family: ${FONT}; font-size: 13px; line-height: 1.4; color: ${item.metaColor};">
                        ${escapeHtml(item.meta)}
                      </div>
                    </td>
                    <td width="106" align="center" valign="middle" bgcolor="${item.boxBg}" style="width: 106px; background-color: ${item.boxBg}; border: 1px solid ${item.boxBorder}; border-radius: 12px; padding: 11px 8px;">
                      <div style="font-family: ${DISPLAY}; font-size: 35px; line-height: 1; font-weight: 800; color: ${item.metricColor}; font-variant-numeric: tabular-nums;">
                        ${escapeHtml(item.metric)}
                      </div>
                      <div style="margin-top: 5px; font-family: ${FONT}; font-size: 10px; font-weight: 800; letter-spacing: 0.8px; text-transform: uppercase; line-height: 1.2; color: ${item.metricSubColor};">
                        ${escapeHtml(item.metricSub)}
                      </div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>`;
  });

  /* ---- Palkintokorokkeen sarakkeet (2. – 1. – 3.) ---- */
  const podiumCells: string[] = [];
  if (runnerUp) podiumCells.push(podiumColumn(runnerUp, 2));
  if (champion) podiumCells.push(podiumColumn(champion, 1));
  if (third) podiumCells.push(podiumColumn(third, 3));

  /* ---- Sarjataulukon rivit ---- */
  const standingsRowsHtml = standings
    .map((row) => {
      const isChampion = row.position === 1;
      const isLast =
        !!lastRow && row.userId === lastRow.userId && row.position > 3;

      const rowBg = isChampion ? '#fff5c7' : isLast ? '#fff0f0' : '#ffffff';
      const badgeBg = isChampion ? SUN : isLast ? CORAL_TINT : rowBg;
      const pointsColor =
        row.points > 0 ? POSITIVE : row.points < 0 ? NEGATIVE : INK;
      const cell = `padding: 12px 4px; border-bottom: 1px solid ${LINE};`;
      const number = `${cell} font-family: ${FONT}; font-size: 15px; font-variant-numeric: tabular-nums;`;

      return `
        <tr bgcolor="${rowBg}" style="background-color: ${rowBg};">
          <td class="rank" align="center" style="${cell}">
            <span style="display: inline-block; width: 28px; line-height: 28px; border-radius: 14px; background-color: ${badgeBg}; font-family: ${DISPLAY}; font-size: 18px; font-weight: 700; color: ${INK}; text-align: center;">${row.position}</span>
          </td>
          <td class="player" style="${cell} font-family: ${FONT}; font-size: 16px; font-weight: 700; color: ${INK}; word-break: break-word;">
            ${escapeHtml(row.userId)}
          </td>
          <td class="num" align="center" style="${number} color: ${TEXT_SOFT};">
            ${row.played}
          </td>
          <td class="num" align="center" style="${number} color: ${INK};">
            ${row.wins}
          </td>
          <td class="num" align="center" style="${number} color: ${INK};">
            ${row.losses}
          </td>
          <td align="right" style="${cell} padding-right: 8px; font-family: ${DISPLAY}; font-size: 22px; font-weight: 700; color: ${pointsColor}; white-space: nowrap; font-variant-numeric: tabular-nums;">
            ${formatPoints(row.points)}
          </td>
        </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="fi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${seasonTitle} – Poikainscore Season Recap</title>
  <style>
    @media only screen and (max-width: 560px) {
      .outer { padding: 0 !important; }
      .card, .top, .bottom { border-radius: 0 !important; }
      .pad { padding-left: 20px !important; padding-right: 20px !important; }
      .hero-name { font-size: 80px !important; }
      .hero-name-mid { font-size: 56px !important; }
      .hero-name-long { font-size: 40px !important; }
      .col { display: block !important; width: 100% !important; box-sizing: border-box !important; padding: 16px 18px !important; border-left: 0 !important; border-top: 1px solid ${SILVER} !important; }
      .col-first { border-top: 0 !important; }
      .value-long { font-size: 26px !important; }
      .value-xl { font-size: 22px !important; }
      .rank { width: 32px !important; }
      .num { width: 24px !important; padding-left: 1px !important; padding-right: 1px !important; }
      .player { font-size: 15px !important; }
      .pod { padding: 0 3px !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: ${PAGE_BG}; font-family: ${FONT}; color: ${INK}; -webkit-font-smoothing: antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${PAGE_BG}" style="background-color: ${PAGE_BG};">
    <tr>
      <td class="outer" align="center" style="padding: 28px 12px;">
        <table class="card" role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="max-width: 640px; background-color: #ffffff; border-radius: 18px; overflow: hidden; box-shadow: 0 10px 30px rgba(17, 22, 64, 0.08);">

          <!-- Sankari: kausi, mestari ja mestarin luvut -->
          <tr>
            <td class="pad top" align="center" bgcolor="${INK}" style="background-color: ${INK}; padding: 28px 36px 32px 36px; border-radius: 18px 18px 0 0; border-bottom: 6px solid ${SUN};">
              <div style="font-family: ${FONT}; font-size: 12px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; line-height: 1.4; color: ${SUN};">
                Poikainscore &bull; Season Recap
              </div>
              <div style="margin-top: 4px; font-family: ${DISPLAY}; font-size: 25px; line-height: 1.25; font-weight: 700; color: #ffffff;">
                ${seasonTitle}
              </div>

              <div style="margin-top: 30px; font-size: 52px; line-height: 1.1;">&#127942;</div>
              <div style="margin-top: 10px; font-family: ${FONT}; font-size: 15px; line-height: 1.3; font-weight: 700; letter-spacing: 0.6px; text-transform: uppercase; color: ${SUN};">
                Kauden mestari
              </div>
              <h1 class="${hero.className}" style="margin: 4px 0 0 0; font-family: ${DISPLAY}; font-size: ${hero.size}px; line-height: 1.06; font-weight: 800; color: #ffffff; word-break: break-word;">
                ${championName}
              </h1>
              ${
                champion
                  ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top: 24px; max-width: 460px; border-top: 1px solid ${NIGHT_LINE};">
                <tr>
                  ${heroStat(formatPoints(champion.points), 'pistettä', SUN, true)}
                  ${heroStat(String(champion.wins), 'voittoa')}
                  ${heroStat(String(champion.losses), 'tappiota')}
                  ${heroStat(String(champion.played), 'ottelua')}
                </tr>
              </table>`
                  : ''
              }
            </td>
          </tr>

          <!-- Johdanto -->
          <tr>
            <td class="pad" style="padding: 32px 36px 0 36px;">
              <p style="margin: 0; font-family: ${FONT}; font-size: 18px; line-height: 1.62; color: ${TEXT_BODY};">
                Kausi <strong style="color: ${INK};">${seasonTitle}</strong> on paketissa. Kauteen mahtui ${games.length} ottelua, ja pelatuin laji oli <strong style="color: ${INK};">${escapeHtml(topSport.sport)}</strong>.
              </p>
            </td>
          </tr>

          <!-- Palkintokorokkeet -->
          ${
            podiumCells.length > 0
              ? section(
                  'Kolmen kärki',
                  `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="table-layout: fixed; border-bottom: 3px solid ${INK};">
                    <tr>
                      ${podiumCells.join('')}
                    </tr>
                  </table>`
                )
              : ''
          }

          <!-- Luvut -->
          <tr>
            <td class="pad" style="padding: 28px 36px 0 36px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${MIST}" style="table-layout: fixed; background-color: ${MIST}; border-radius: 14px; border: 1px solid ${LINE};">
                <tr>
                  ${seasonStat(String(games.length), 'Otteluita', 'pelattu kaudella', '36%', true)}
                  ${seasonStat(
                    escapeHtml(topSport.sport),
                    'Ykköslaji',
                    `${topSport.count} ${topSport.count === 1 ? 'ottelu' : 'ottelua'}`,
                    '64%'
                  )}
                </tr>
              </table>
            </td>
          </tr>

          <!-- Kauden tarina -->
          ${section('Kauden käänteet', formatStoryParagraphs(summaryText))}

          <!-- Pelien sijainnit -->
          ${mapSection(games)}

          <!-- Palkinnot -->
          ${
            awards.length > 0
              ? section(
                  'Kauden palkinnot',
                  `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                    ${awards.join('')}
                  </table>`
                )
              : ''
          }

          <!-- Loppusarjataulukko -->
          ${standingsSection(standings, standingsRowsHtml)}

          <!-- Alatunniste -->
          <tr>
            <td style="height: 40px; font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>
          <tr>
            <td class="pad bottom" align="center" bgcolor="${INK}" style="background-color: ${INK}; padding: 24px 36px; border-radius: 0 0 18px 18px;">
              <div style="font-family: ${DISPLAY}; font-size: 22px; font-weight: 700; color: #ffffff;">
                Poikainscore
              </div>
              <div style="margin-top: 4px; font-family: ${FONT}; font-size: 13px; line-height: 1.6; color: ${NIGHT_SOFT};">
                Tämä viesti lähetettiin automaattisesti kauden päätteeksi<br />
                Julkaistu ${escapeHtml(issueDate)}
              </div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}