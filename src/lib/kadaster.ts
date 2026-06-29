import type { Extent3857 } from './types';
import type { FeatureCollection } from 'geojson';

const WFS_ENDPOINT = 'https://service.pdok.nl/kadaster/kadastralekaart/wfs/v5_0';
const FEATURE_TYPE = 'kadastralekaartv5:perceel';
const MAX_FEATURES = 2500;

export function buildPerceelRequestUrl(extent3857: Extent3857): string {
  const params = new URLSearchParams({
    service: 'WFS',
    version: '2.0.0',
    request: 'GetFeature',
    typeNames: FEATURE_TYPE,
    outputFormat: 'application/json',
    srsName: 'EPSG:3857',
    count: String(MAX_FEATURES),
    bbox: `${extent3857.join(',')},EPSG:3857`
  });

  return `${WFS_ENDPOINT}?${params.toString()}`;
}

export async function fetchPercelenByExtent(
  extent3857: Extent3857,
  signal?: AbortSignal
): Promise<FeatureCollection> {
  const response = await fetch(buildPerceelRequestUrl(extent3857), { signal });

  if (!response.ok) {
    throw new Error(`Kadaster WFS gaf HTTP ${response.status}`);
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('json')) {
    const text = await response.text();
    throw new Error(text.slice(0, 180) || 'Kadaster WFS gaf geen GeoJSON terug');
  }

  return response.json() as Promise<FeatureCollection>;
}

export function publicOwnerNotice(): string {
  return 'Eigenaarsnamen en andere persoonsgegevens zijn niet beschikbaar via de openbare PDOK Kadastrale Kaart API. Die gegevens vallen onder Kadaster-producten met toegangsvoorwaarden en privacyregels.';
}
