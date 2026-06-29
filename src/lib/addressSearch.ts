import type { AddressSearchResult } from './types';

const LOCATIESERVER_ENDPOINT = 'https://api.pdok.nl/bzk/locatieserver/search/v3_1/free';
const RESULT_LIMIT = 6;

interface PdokLocationDoc {
  centroide_ll?: string;
  id?: string;
  type?: string;
  weergavenaam?: string;
}

interface PdokLocationResponse {
  response?: {
    docs?: PdokLocationDoc[];
  };
}

export async function searchAddresses(
  query: string,
  signal?: AbortSignal
): Promise<AddressSearchResult[]> {
  const normalizedQuery = query.trim();
  if (!normalizedQuery) return [];

  const params = new URLSearchParams({
    q: normalizedQuery,
    rows: String(RESULT_LIMIT)
  });

  const response = await fetch(`${LOCATIESERVER_ENDPOINT}?${params.toString()}`, { signal });

  if (!response.ok) {
    throw new Error(`Adreszoeken gaf HTTP ${response.status}`);
  }

  const data = (await response.json()) as PdokLocationResponse;

  return (data.response?.docs ?? [])
    .map(toAddressSearchResult)
    .filter((result): result is AddressSearchResult => result !== null);
}

function toAddressSearchResult(doc: PdokLocationDoc): AddressSearchResult | null {
  const coordinates = parsePoint(doc.centroide_ll);
  if (!coordinates) return null;

  return {
    id: doc.id ?? `${doc.weergavenaam}-${coordinates.longitude}-${coordinates.latitude}`,
    label: doc.weergavenaam ?? 'Onbekend adres',
    type: doc.type ?? 'locatie',
    longitude: coordinates.longitude,
    latitude: coordinates.latitude
  };
}

function parsePoint(point: string | undefined): { longitude: number; latitude: number } | null {
  const match = point?.match(/^POINT\(([-\d.]+) ([-\d.]+)\)$/);
  if (!match) return null;

  return {
    longitude: Number(match[1]),
    latitude: Number(match[2])
  };
}
