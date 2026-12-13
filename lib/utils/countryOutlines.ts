import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import countries50m from 'world-atlas/countries-50m.json';
import type { Season, GameDoc, GamePlace } from '@/app/types';

export type LngLatRing = [number, number][]; // [lng, lat]

export type CountryOutline = {
  code: string;
  name: string;
  polygons: LngLatRing[][];
};

const COUNTRY_NAME_MAP: Record<string, { code: string; name: string }> = {
  Finland: { code: 'FI', name: 'Suomi' },
  Sweden: { code: 'SE', name: 'Ruotsi' },
  Norway: { code: 'NO', name: 'Norja' },
  Estonia: { code: 'EE', name: 'Viro' },
  Germany: { code: 'DE', name: 'Saksa' },
  France: { code: 'FR', name: 'Ranska' },
  Spain: { code: 'ES', name: 'Espanja' },
  Italy: { code: 'IT', name: 'Italia' },
  Austria: { code: 'AT', name: 'Itävalta' },
  Switzerland: { code: 'CH', name: 'Sveitsi' },
  Netherlands: { code: 'NL', name: 'Alankomaat' },
  Belgium: { code: 'BE', name: 'Belgia' },
  Poland: { code: 'PL', name: 'Puola' },
  Denmark: { code: 'DK', name: 'Tanska' },
  Iceland: { code: 'IS', name: 'Islanti' },
  'United Kingdom': { code: 'GB', name: 'Iso-Britannia' },
  Ireland: { code: 'IE', name: 'Irlanti' },
  Portugal: { code: 'PT', name: 'Portugali' },
  Greece: { code: 'GR', name: 'Kreikka' },
  Croatia: { code: 'HR', name: 'Kroatia' },
  Slovenia: { code: 'SI', name: 'Slovenia' },
  Czechia: { code: 'CZ', name: 'Tšekki' },
  'Czech Republic': { code: 'CZ', name: 'Tšekki' },
  Hungary: { code: 'HU', name: 'Unkari' },
  Romania: { code: 'RO', name: 'Romania' },
  Bulgaria: { code: 'BG', name: 'Bulgaria' },
  Latvia: { code: 'LV', name: 'Latvia' },
  Lithuania: { code: 'LT', name: 'Liettua' },
  'South Korea': { code: 'KR', name: 'Etelä-Korea' },
  Japan: { code: 'JP', name: 'Japani' },
  'United States of America': { code: 'US', name: 'Yhdysvallat' },
  Canada: { code: 'CA', name: 'Kanada' },
  Australia: { code: 'AU', name: 'Australia' },
  'New Zealand': { code: 'NZ', name: 'Uusi-Seelanti' },
  Brazil: { code: 'BR', name: 'Brasilia' },
  Argentina: { code: 'AR', name: 'Argentiina' },
  Mexico: { code: 'MX', name: 'Meksiko' },
  Namibia: { code: 'NA', name: 'Namibia' },
  'South Africa': { code: 'ZA', name: 'Etelä-Afrikka' },
  Thailand: { code: 'TH', name: 'Thaimaa' },
  Vietnam: { code: 'VN', name: 'Vietnam' },
  Indonesia: { code: 'ID', name: 'Indonesia' },
};

type CountryFeatureProps = {
  name?: string;
};

/** All world countries (no name map), used for context + hit-testing. */
let cachedWorld: CountryOutline[] | null = null;

export function getWorldOutlines(): CountryOutline[] {
  if (cachedWorld) return cachedWorld;

  const topology = countries50m as unknown as Topology<{
    countries: GeometryCollection<CountryFeatureProps>;
  }>;
  const geo = feature(topology, topology.objects.countries);
  const result: CountryOutline[] = [];

  for (const feat of geo.features) {
    if (!feat.geometry) continue;
    const polygons: LngLatRing[][] = [];
    if (feat.geometry.type === 'Polygon') {
      polygons.push(feat.geometry.coordinates as LngLatRing[]);
    } else if (feat.geometry.type === 'MultiPolygon') {
      for (const poly of feat.geometry.coordinates) {
        polygons.push(poly as LngLatRing[]);
      }
    }
    if (polygons.length > 0) {
      const name = feat.properties?.name ?? String(feat.id ?? '');
      result.push({ code: String(feat.id ?? name), name, polygons });
    }
  }

  cachedWorld = result;
  return result;
}