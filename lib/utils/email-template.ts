import type { Season, GameDoc } from '@/app/types';

/* ------------------------------------------------------------------ */
/*  Värit ja fontit                                                    */
/* ------------------------------------------------------------------ */

const INK = '#12163a';
const TEXT_SOFT = '#4b5170';
const BLUE = '#2336d9';
const BLUE_DEEP = '#141c8f';
const SUN = '#ffd23f';
const CORAL = '#ff5a5f';
const MINT = '#14b8a6';
const PANEL = '#eef0ff';
const PAGE_BG = '#dfe3fb';
const LINE = '#dcdff3';
const POSITIVE = '#0f7a4a';
const NEGATIVE = '#c62828';

const FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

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

function getLeagueStats(standings: NonNullable<Season['standings']>) {
  const sorted = [...standings].sort((a, b) => a.position - b.position);
  const champion = sorted.find((s) => s.position === 1) ?? sorted[0] ?? null;
  const runnerUp = sorted.find((s) => s.position === 2) ?? null;
  const third = sorted.find((s) => s.position === 3) ?? null;
  const lastRow = sorted.length >= 3 ? sorted[sorted.length - 1] : null;

  const bestWinRateRow = sorted.reduce<(typeof sorted)[number] | null>(
    (best, row) => {
      if (row.played <= 0) return best;
      if (!best) return row;
      return row.wins / row.played > best.wins / best.played ? row : best;
    },
    null
  );

  const mostWinsRow = sorted.reduce<(typeof sorted)[number] | null>(
    (best, row) => {
      if (!best) return row;
      return row.wins > best.wins ? row : best;
    },
    null
  );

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
      // Ensimmäinen kappale on isompi "johdanto"
      const size = index === 0 ? 19 : 17;
      const weight = index === 0 ? 600 : 400;
      return `
        <p style="margin: 0 0 18px 0; font-family: ${FONT}; font-size: ${size}px; line-height: 1.65; font-weight: ${weight}; color: ${INK};">
          ${safe}
        </p>`;
    })
    .join('');
}

function sectionHeading(title: string, color = BLUE): string {
  return `
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-bottom: 16px;">
      <tr>
        <td width="8" bgcolor="${color}" style="background-color: ${color}; border-radius: 4px; font-size: 0; line-height: 0;">&nbsp;</td>
        <td style="padding-left: 12px; font-family: ${FONT}; font-size: 26px; line-height: 1.2; font-weight: 800; color: ${INK};">
          ${escapeHtml(title)}
        </td>
      </tr>
    </table>`;
}

function statBox(
  value: string,
  label: string,
  sub: string,
  color: string
): string {
  return `
    <td class="col" width="32%" valign="top" bgcolor="${PANEL}" style="background-color: ${PANEL}; border-radius: 14px; padding: 18px 18px 16px 18px; border-top: 5px solid ${color};">
      <div style="font-family: ${FONT}; font-size: 34px; line-height: 1.1; font-weight: 900; color: ${INK};">
        ${value}
      </div>
      <div style="margin-top: 6px; font-family: ${FONT}; font-size: 16px; line-height: 1.3; font-weight: 700; color: ${INK};">
        ${escapeHtml(label)}
      </div>
      <div style="margin-top: 2px; font-family: ${FONT}; font-size: 14px; line-height: 1.3; color: ${TEXT_SOFT};">
        ${sub}
      </div>
    </td>`;
}

function awardRow(
  icon: string,
  color: string,
  label: string,
  name: string,
  meta: string
): string {
  return `
    <tr>
      <td style="padding: 0 0 12px 0;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${PANEL}" style="background-color: ${PANEL}; border-radius: 14px;">
          <tr>
            <td width="64" align="center" valign="middle" style="padding: 14px 0 14px 14px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td width="48" height="48" align="center" valign="middle" bgcolor="${color}" style="background-color: ${color}; border-radius: 24px; font-size: 24px; line-height: 48px;">
                    ${icon}
                  </td>
                </tr>
              </table>
            </td>
            <td valign="middle" style="padding: 14px 18px 14px 14px;">
              <div style="font-family: ${FONT}; font-size: 14px; line-height: 1.3; font-weight: 700; color: ${TEXT_SOFT};">
                ${escapeHtml(label)}
              </div>
              <div style="margin-top: 2px; font-family: ${FONT}; font-size: 20px; line-height: 1.25; font-weight: 800; color: ${INK};">
                ${name}
              </div>
              <div style="margin-top: 2px; font-family: ${FONT}; font-size: 15px; line-height: 1.4; color: ${TEXT_SOFT};">
                ${meta}
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>`;
}

/** Voittoprosenttipalkki (sähköpostiturvallinen taulukkopalkki) */
function winBar(pct: number, color: string): string {
  const clamped = Math.max(0, Math.min(100, pct));
  const fill =
    clamped > 0
      ? `<td width="${clamped}%" height="8" bgcolor="${color}" style="background-color: ${color}; font-size: 0; line-height: 0; border-radius: 4px;">&nbsp;</td>`
      : '';
  const rest =
    clamped < 100
      ? `<td width="${100 - clamped}%" height="8" bgcolor="#e3e6f7" style="background-color: #e3e6f7; font-size: 0; line-height: 0; border-radius: 4px;">&nbsp;</td>`
      : '';
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top: 6px;">
      <tr>
        <td>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr>${fill}${rest}</tr>
          </table>
        </td>
        <td width="48" align="right" style="padding-left: 8px; font-family: ${FONT}; font-size: 13px; color: ${TEXT_SOFT}; white-space: nowrap;">
          ${clamped} %
        </td>
      </tr>
    </table>`;
}

type StandingRow = NonNullable<Season['standings']>[number];

/** Palkintokorokkeen yksi sarake */
function podiumColumn(
  row: StandingRow,
  place: 1 | 2 | 3
): string {
  const config = {
    1: { height: 120, bg: SUN, fg: INK, medal: '&#129351;' },
    2: { height: 84, bg: '#c7cdf7', fg: INK, medal: '&#129352;' },
    3: { height: 58, bg: '#ffb9a8', fg: INK, medal: '&#129353;' },
  }[place];

  return `
    <td class="pod" width="33%" valign="bottom" align="center" style="padding: 0 5px;">
      <div style="font-size: ${place === 1 ? 34 : 26}px; line-height: 1.2;">${config.medal}</div>
      <div style="margin-top: 4px; font-family: ${FONT}; font-size: ${place === 1 ? 19 : 16}px; line-height: 1.25; font-weight: 800; color: ${INK}; word-break: break-word;">
        ${escapeHtml(row.userId)}
      </div>
      <div style="margin: 2px 0 8px 0; font-family: ${FONT}; font-size: 14px; color: ${TEXT_SOFT};">
        ${formatPoints(row.points)} p
      </div>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
        <tr>
          <td align="center" valign="middle" height="${config.height}" bgcolor="${config.bg}" style="height: ${config.height}px; background-color: ${config.bg}; border-radius: 12px 12px 0 0; font-family: ${FONT}; font-size: ${place === 1 ? 56 : 42}px; font-weight: 900; color: ${config.fg};">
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

  const championName = escapeHtml(
    season.winnerId || champion?.userId || 'Kauden mestari'
  );
  const seasonTitle = escapeHtml(season.name);
  const topSport = getTopSport(games);

  const issueDate = new Date().toLocaleDateString('fi-FI', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  /* ---- Palkinnot ---- */
  const awards: string[] = [];
  if (bestWinRateRow && bestWinPct !== null) {
    awards.push(
      awardRow(
        '&#9889;',
        MINT,
        'Paras voittoprosentti',
        escapeHtml(bestWinRateRow.userId),
        `${bestWinPct} % otteluista voitettu`
      )
    );
  }
  if (mostWinsRow && mostWinsRow.wins > 0) {
    awards.push(
      awardRow(
        '&#128293;',
        SUN,
        'Eniten voittoja',
        escapeHtml(mostWinsRow.userId),
        `${mostWinsRow.wins} voittoa`
      )
    );
  }
  if (lastRow) {
    awards.push(
      awardRow(
        '&#129348;',
        '#ffc2c4',
        'Puulusikka',
        escapeHtml(lastRow.userId),
        `${formatPoints(lastRow.points)} pistettä`
      )
    );
  }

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

      const rowBg = isChampion ? '#fff4c2' : isLast ? '#ffecec' : '#ffffff';
      const edge = isChampion ? SUN : isLast ? CORAL : rowBg;
      const barColor = isChampion ? '#e0a800' : isLast ? CORAL : BLUE;
      const winPct =
        row.played > 0 ? Math.round((row.wins / row.played) * 100) : 0;
      const pointsColor =
        row.points > 0 ? POSITIVE : row.points < 0 ? NEGATIVE : INK;

      return `
        <tr bgcolor="${rowBg}" style="background-color: ${rowBg};">
          <td align="center" style="padding: 14px 6px 14px 10px; border-bottom: 1px solid ${LINE}; border-left: 6px solid ${edge}; width: 40px; font-family: ${FONT}; font-size: 18px; font-weight: 900; color: ${INK};">
            ${row.position}.
          </td>
          <td style="padding: 14px 8px; border-bottom: 1px solid ${LINE}; font-family: ${FONT}; font-size: 17px; font-weight: 800; color: ${INK};">
            ${escapeHtml(row.userId)}
            ${winBar(winPct, barColor)}
          </td>
          <td align="center" style="padding: 14px 4px; border-bottom: 1px solid ${LINE}; font-family: ${FONT}; font-size: 16px; color: ${TEXT_SOFT};">
            ${row.played}
          </td>
          <td align="center" style="padding: 14px 4px; border-bottom: 1px solid ${LINE}; font-family: ${FONT}; font-size: 16px; font-weight: 700; color: ${INK};">
            ${row.wins}
          </td>
          <td align="center" style="padding: 14px 4px; border-bottom: 1px solid ${LINE}; font-family: ${FONT}; font-size: 16px; font-weight: 700; color: ${INK};">
            ${row.losses}
          </td>
          <td align="right" style="padding: 14px 14px 14px 6px; border-bottom: 1px solid ${LINE}; font-family: ${FONT}; font-size: 19px; font-weight: 900; color: ${pointsColor}; white-space: nowrap;">
            ${formatPoints(row.points)}
          </td>
        </tr>`;
    })
    .join('');

  const th = (label: string, align = 'center', extraStyle = '') =>
    `<th align="${align}" style="padding: 12px 4px; background-color: ${INK}; font-family: ${FONT}; font-size: 14px; font-weight: 700; color: #ffffff; text-align: ${align}; ${extraStyle}">${label}</th>`;

  return `<!DOCTYPE html>
<html lang="fi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${seasonTitle} – Poikainscore kausikooste</title>
  <style>
    @media only screen and (max-width: 560px) {
      .col { display: block !important; width: 100% !important; box-sizing: border-box !important; }
      .spacer { display: block !important; width: 100% !important; height: 12px !important; }
      .hero-name { font-size: 38px !important; }
      .pad { padding-left: 18px !important; padding-right: 18px !important; }
      .pod { padding: 0 3px !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: ${PAGE_BG}; font-family: ${FONT}; color: ${INK}; -webkit-font-smoothing: antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${PAGE_BG}" style="background-color: ${PAGE_BG}; padding: 24px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="max-width: 640px; background-color: #ffffff; border-radius: 20px; overflow: hidden;">

          <!-- Sankarikuva -->
          <tr>
            <td class="pad" align="center" bgcolor="${BLUE}" style="background-color: ${BLUE}; background-image: linear-gradient(160deg, ${BLUE} 0%, ${BLUE_DEEP} 100%); padding: 30px 28px 38px 28px; border-radius: 20px 20px 0 0;">
              <div style="font-family: ${FONT}; font-size: 16px; line-height: 1.3; font-weight: 700; color: #c9d0ff;">
                Poikainscore &nbsp;&bull;&nbsp; ${seasonTitle} &nbsp;&bull;&nbsp; ${escapeHtml(issueDate)}
              </div>

              <div style="margin-top: 24px; font-size: 64px; line-height: 1;">&#127942;</div>

              <div style="margin-top: 14px;">
                <span style="display: inline-block; background-color: ${SUN}; color: ${INK}; font-family: ${FONT}; font-size: 16px; font-weight: 900; padding: 6px 16px; border-radius: 20px;">
                  Kauden mestari
                </span>
              </div>

              <h1 class="hero-name" style="margin: 16px 0 0 0; font-family: ${FONT}; font-size: 52px; line-height: 1.05; font-weight: 900; color: #ffffff; letter-spacing: -1px; word-break: break-word;">
                ${championName}
              </h1>

              ${
                champion
                  ? `<p style="margin: 16px 0 0 0; font-family: ${FONT}; font-size: 20px; line-height: 1.4; font-weight: 700; color: ${SUN};">
                      ${formatPoints(champion.points)} pistettä
                    </p>
                    <p style="margin: 4px 0 0 0; font-family: ${FONT}; font-size: 16px; line-height: 1.4; color: #dfe3ff;">
                      ${champion.wins} voittoa &nbsp;&bull;&nbsp; ${champion.losses} tappiota &nbsp;&bull;&nbsp; ${champion.played} ottelua
                    </p>`
                  : ''
              }
            </td>
          </tr>

          <!-- Johdanto -->
          <tr>
            <td class="pad" style="padding: 30px 28px 6px 28px;">
              <p style="margin: 0; font-family: ${FONT}; font-size: 19px; line-height: 1.55; color: ${INK};">
                Kausi <strong>${seasonTitle}</strong> on paketissa. Kauteen mahtui ${games.length} ottelua, ja pelatuin laji oli <strong>${escapeHtml(topSport.sport)}</strong>.
              </p>
            </td>
          </tr>

          <!-- Palkintokorokkeet -->
          ${
            podiumCells.length > 0
              ? `<tr>
            <td class="pad" style="padding: 26px 28px 0 28px;">
              ${sectionHeading('Kolmen kärki', SUN)}
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${PANEL}" style="background-color: ${PANEL}; border-radius: 16px;">
                <tr>
                  <td style="padding: 22px 14px 0 14px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        ${podiumCells.join('')}
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>`
              : ''
          }

          <!-- Luvut -->
          <tr>
            <td class="pad" style="padding: 26px 28px 0 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  ${statBox(String(games.length), 'Otteluita', 'kauden aikana', BLUE)}
                  <td class="spacer" width="2%" style="font-size: 0; line-height: 0;">&nbsp;</td>
                  ${statBox(escapeHtml(topSport.sport), 'Pelatuin laji', `${topSport.count} peliä`, CORAL)}
                  <td class="spacer" width="2%" style="font-size: 0; line-height: 0;">&nbsp;</td>
                  ${statBox(
                    bestWinPct !== null ? `${bestWinPct} %` : '&mdash;',
                    'Paras voitto-%',
                    bestWinRateRow ? escapeHtml(bestWinRateRow.userId) : '&nbsp;',
                    MINT
                  )}
                </tr>
              </table>
            </td>
          </tr>

          <!-- Kauden tarina -->
          <tr>
            <td class="pad" style="padding: 34px 28px 6px 28px;">
              ${sectionHeading('Kauden käänteet', BLUE)}
              ${formatStoryParagraphs(summaryText)}
            </td>
          </tr>

          <!-- Palkinnot -->
          ${
            awards.length > 0
              ? `<tr>
            <td class="pad" style="padding: 18px 28px 6px 28px;">
              ${sectionHeading('Kauden palkinnot', MINT)}
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                ${awards.join('')}
              </table>
            </td>
          </tr>`
              : ''
          }

          <!-- Loppusarjataulukko -->
          ${
            standings.length > 0
              ? `<tr>
            <td class="pad" style="padding: 24px 28px 32px 28px;">
              ${sectionHeading('Loppusarjataulukko', CORAL)}
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border: 1px solid ${LINE}; border-collapse: separate; border-radius: 14px; overflow: hidden;">
                <thead>
                  <tr bgcolor="${INK}">
                    ${th('Sija', 'center', 'padding-left: 10px;')}
                    ${th('Pelaaja', 'left', 'padding-left: 8px;')}
                    ${th('O')}
                    ${th('V')}
                    ${th('T')}
                    ${th('Pisteet', 'right', 'padding-right: 14px;')}
                  </tr>
                </thead>
                <tbody>
                  ${standingsRowsHtml}
                </tbody>
              </table>
              <p style="margin: 12px 0 0 0; font-family: ${FONT}; font-size: 14px; line-height: 1.5; color: ${TEXT_SOFT};">
                O = ottelut, V = voitot, T = tappiot. Pelaajan nimen alla oleva palkki näyttää voittoprosentin.
              </p>
            </td>
          </tr>`
              : ''
          }

          <!-- Alatunniste -->
          <tr>
            <td class="pad" align="center" bgcolor="${INK}" style="background-color: ${INK}; padding: 22px 28px; border-radius: 0 0 20px 20px;">
              <div style="font-family: ${FONT}; font-size: 18px; font-weight: 900; color: #ffffff;">
                Poikainscore
              </div>
              <div style="margin-top: 4px; font-family: ${FONT}; font-size: 13px; line-height: 1.5; color: #aab0d6;">
                Tämä viesti lähetettiin automaattisesti kauden päätteeksi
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