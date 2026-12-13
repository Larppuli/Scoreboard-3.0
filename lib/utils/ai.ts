import { GoogleGenAI } from '@google/genai';
import type { Season, GameDoc } from '@/app/types';

const MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
];

type GameWithLocation = GameDoc & {
  location?:
    | {
        name?: unknown;
        city?: unknown;
        lat?: unknown;
        lng?: unknown;
        latitude?: unknown;
        longitude?: unknown;
      }
    | string
    | null;
};

type ResolvedLocation = {
  lat: number;
  lng: number;
  placeName: string | null;
  city: string | null;
  displayName: string | null;
};

const geocodeCache = new Map<string, ResolvedLocation>();

function isRetryableError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? (err as { status?: number }).status
      : undefined;

  return (
    status === 503 ||
    status === 429 ||
    message.includes('503') ||
    message.includes('UNAVAILABLE') ||
    message.includes('high demand')
  );
}

function formatDateValue(value: unknown): unknown {
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate?: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return value;
}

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

async function resolveLocation(
  game: GameDoc
): Promise<ResolvedLocation | string | null> {
  const loc = (game as GameWithLocation).location;
  if (!loc) return null;

  if (typeof loc === 'string') {
    const trimmed = loc.trim();
    return trimmed ? trimmed : null;
  }

  if (typeof loc === 'object') {
    const explicitName =
      typeof loc.name === 'string' && loc.name.trim() ? loc.name.trim() : null;
    const explicitCity =
      typeof loc.city === 'string' && loc.city.trim() ? loc.city.trim() : null;

    const latRaw = toFiniteNumber(loc.lat ?? loc.latitude);
    const lngRaw = toFiniteNumber(loc.lng ?? loc.longitude);

    if (latRaw !== null && lngRaw !== null) {
      const lat = Number(latRaw.toFixed(5));
      const lng = Number(lngRaw.toFixed(5));
      const cacheKey = `${lat},${lng}`;

      const cached = geocodeCache.get(cacheKey);
      if (cached) return cached;

      try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=15&addressdetails=1&accept-language=fi`;
        const res = await fetch(url, {
          headers: {
            'User-Agent': 'PoikainscoreSeasonRecap/1.0',
          },
          signal: AbortSignal.timeout(4000),
        });

        if (res.ok) {
          const data = (await res.json()) as {
            display_name?: string;
            address?: {
              suburb?: string;
              neighbourhood?: string;
              quarter?: string;
              city_district?: string;
              city?: string;
              town?: string;
              municipality?: string;
              village?: string;
              county?: string;
            };
          };

          const district =
            data.address?.suburb ??
            data.address?.neighbourhood ??
            data.address?.quarter ??
            data.address?.city_district ??
            null;

          const city =
            data.address?.city ??
            data.address?.town ??
            data.address?.municipality ??
            data.address?.village ??
            data.address?.county ??
            explicitCity ??
            null;

          const placeName =
            explicitName ??
            (district && city && district !== city
              ? `${district}, ${city}`
              : (district ?? city));

          const resolved: ResolvedLocation = {
            lat,
            lng,
            placeName,
            city,
            displayName: data.display_name ?? explicitName ?? null,
          };
          geocodeCache.set(cacheKey, resolved);
          return resolved;
        }
      } catch {
        // Fall back if reverse geocoding request fails
      }

      const fallback: ResolvedLocation = {
        lat,
        lng,
        placeName: explicitName ?? explicitCity,
        city: explicitCity,
        displayName: explicitName,
      };
      geocodeCache.set(cacheKey, fallback);
      return fallback;
    }
  }

  return null;
}

function stripMarkdownAsterisks(text: string): string {
  return text.replace(/\*+/g, '');
}

async function generateWithRetry(
  ai: GoogleGenAI,
  prompt: string
): Promise<string> {
  let lastError: unknown;

  for (const model of MODELS) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
        });

        const text = response.text?.trim();
        if (text) {
          console.log(
            `[generateSeasonSummary] Used model: ${model} (attempt ${attempt + 1})`
          );
          return stripMarkdownAsterisks(text).trim();
        }
        throw new Error(`Model ${model} returned an empty summary.`);
      } catch (err) {
        lastError = err;
        if (!isRetryableError(err) || attempt === 2) {
          break;
        }
        const delayMs = 500 * 2 ** attempt;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Failed to generate season summary after retries.');
}

export async function generateSeasonSummary(
  season: Season,
  games: GameDoc[]
): Promise<string> {
  console.log(
    'Incoming games location debug:',
    games.map((g) => {
      const raw = g as unknown as Record<string, unknown>;
      return {
        id: g.id,
        seasonId: g.seasonId,
        keys: Object.keys(raw),
        location: raw.location,
      };
    })
  );

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY environment variable.');
  }

  const ai = new GoogleGenAI({ apiKey });

  const compactGames = await Promise.all(
    games.map(async (g) => ({
      sport: g.sport,
      winnerId: g.winnerId,
      participants: g.participants,
      date: formatDateValue(g.date),
      location: await resolveLocation(g),
    }))
  );

  const payload = {
    seasonName: season.name,
    winnerId: season.winnerId,
    standings: season.standings ?? [],
    totalGames: compactGames.length,
    games: compactGames,
  };

  const prompt = `Kirjoita napakka kausikooste (3 lyhyttä kappaletta, yhteensä alle 350 sanaa) suomeksi kaudesta "${season.name}" kaveriporukan peliliigalle. Ensimmäinen kappale kertoo kauden voittajan, kärkisijat ja keskeiset lajit/kohokohdat. Toinen kappale kertoo pelipaikoista, joissa pelejä pelattiin, ja mainitsee historiallisia faktoja pelipaikkoihin liittyen. Kolmas kappale kertoo yleisimmistä pelipäivistä ja -kuukausista sekä mainitsee päivämäärän, jolloin pelattiin eniten pelejä. Mikäli jokin absurdi historiallinen tapahtuma on satunut samana päivämääränä, kun jokin peli on pelattu, mainitse se.

Data (pelaajien nimet on jo haettu):
${JSON.stringify(payload)}

Säännöt:
- Kirjoita aina pelkkää perustekstiä suomeksi ilman Markdown-muotoiluja (älä käytä ** tai * merkkejä) ja käytä vain pelaajien nimiä (älä koskaan tunnisteita/ID:itä).
- Ole ilkeä ja mene henkilökohtaisuuksiin.
- Mainitse kauden voittaja, kärkisijat ja keskeiset lajit/kohokohdat tiiviisti.
- Päätä yhdellä lyhyellä lauseella, joka virittää tunnelmaa seuraavaan kauteen.
- Pysy tiukasti annetussa datassa äläkä keksi tuloksia tai päivämääriä.
- Lisää tekstiin pelipaikkoihin liittyen joitain absurdeja historiallisia faktoja, jotka kuitenkin pitävät paikkansa. Älä keksi omia faktoja vaan pysy totuuksissa. Kerro fakta vain 1-2 sijainnista.
- Kerro tietoja siitä, mitkä olivat yleisimpiä pelipäiviä ja -kuukausia. Kerro aina myös päivämäärä, jolloin pelattiin eniten pelejä. Käytä päivämäärissä formaattia dd.mm.yyyy.
- Kerro pelien sijaintien perusteella, missä kaikkialla pelejä pelattiin. Käytä annettua placeName- tai city-kenttää (esim. kaupunginosa ja kaupunki, kuten Töölö, Helsinki), äläkä arvaa tai keksi paikkoja itse. Käytä paikoista niiden suomenkielisiä nimiä. Älä mainitse koordinaatteja. Pelien sijainneista puhuttaessa mainitse myös ketkä näissä peleissä olivat osallistujina ja mitä lajeja pelattiin. Jos sijaintia ei ole saatavilla, älä mainitse sijainteja.`;

  return generateWithRetry(ai, prompt);
}