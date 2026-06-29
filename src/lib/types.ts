export type Extent3857 = [number, number, number, number];

export type PerceelProperties = Record<string, unknown>;

export interface SelectedLocation {
  lon: string;
  lat: string;
}

export type PropertyEntry = [key: string, value: unknown];

export interface SelectedPerceel {
  key: string;
  location: SelectedLocation;
  properties: PerceelProperties;
}

export interface AddressSearchResult {
  id: string;
  label: string;
  type: string;
  longitude: number;
  latitude: number;
}
