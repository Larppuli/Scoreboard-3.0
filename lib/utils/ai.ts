import { GoogleGenAI } from '@google/genai';
import type { Season, GameDoc } from '@/app/types';

const MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];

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
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY environment variable.');
  }

  const ai = new GoogleGenAI({ apiKey });

  const compactGames = games.map((g) => ({
    sport: g.sport,
    winnerId: g.winnerId,
    participants: g.participants,
    date: formatDateValue(g.date),
  }));

  const payload = {
    seasonName: season.name,
    winnerId: season.winnerId,
    standings: season.standings ?? [],
    totalGames: compactGames.length,
    games: compactGames,
  };

  const prompt = `Kirjoita lyhyt ja napakka kausikooste (enintään 3 lyhyttä kappaletta, alle 250 sanaa) suomeksi kaudesta "${season.name}" kaveriporukan peliliigalle.

Data (pelaajien nimet on jo haettu):
${JSON.stringify(payload)}

Säännöt:
- Kirjoita aina pelkkää perustekstiä suomeksi ilman Markdown-muotoiluja (älä käytä ** tai * merkkejä) ja käytä vain pelaajien nimiä (älä koskaan tunnisteita/ID:itä).
- Ole ilkeä ja mene henkilökohtaisuuksiin.
- Mainitse kauden voittaja, kärkisijat ja keskeiset lajit/kohokohdat tiiviisti.
- Päätä yhdellä lyhyellä lauseella, joka virittää tunnelmaa seuraavaan kauteen.
- Pysy tiukasti annetussa datassa äläkä keksi tuloksia tai päivämääriä.
- Tietoja, joita voit käyttää: Lauri on pitkä ja hänen voitot ovat sen ansiota, Janne tekee sormella korvarallia, Oskari on tippuu usein veneestä, Eero tykkää Lappeenrannasta`;

  return generateWithRetry(ai, prompt);
}