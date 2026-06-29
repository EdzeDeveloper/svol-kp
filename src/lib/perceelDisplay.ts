import type { PerceelProperties, PropertyEntry, SelectedPerceel } from './types';

const SUMMARY_FIELDS = [
  'identificatie',
  'kadastraleGemeenteCode',
  'kadastraleGemeenteWaarde',
  'sectie',
  'perceelnummer',
  'kadastraleGrootteWaarde',
  'soortGrootteCode',
  'soortGrootteWaarde'
] as const;

export const READABLE_DATA_FIELDS = [
  'identificatie',
  'kadastraleGemeenteWaarde',
  'sectie',
  'perceelnummer',
  'kadastraleGrootteWaarde',
  'soortGrootteWaarde'
] as const;

export function formatPropertyValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'Niet gevuld';
  if (Array.isArray(value)) return value.map(formatPropertyValue).join(', ');
  if (typeof value === 'object') return JSON.stringify(value, null, 2);
  return String(value);
}

export function getPerceelTitle(properties: PerceelProperties, fallbackIndex: number): string {
  const gemeente = getStringValue(properties.kadastraleGemeenteWaarde);
  const sectie = getStringValue(properties.sectie);
  const nummer = getStringValue(properties.perceelnummer);

  if (gemeente && sectie && nummer) return `${gemeente} ${sectie} ${nummer}`;
  if (sectie && nummer) return `Sectie ${sectie}, perceel ${nummer}`;
  if (nummer) return `Perceel ${nummer}`;

  return `Perceel ${fallbackIndex + 1}`;
}

export function getPropertyEntries(properties: PerceelProperties | null): PropertyEntry[] {
  return Object.entries(properties ?? {})
    .filter(([key]) => key !== 'geometry')
    .sort(([a], [b]) => a.localeCompare(b, 'nl'));
}

export function getReadableDataEntries(properties: PerceelProperties): PropertyEntry[] {
  return READABLE_DATA_FIELDS
    .filter((key) => hasDisplayValue(properties[key]))
    .map((key) => [key, properties[key]]);
}

export function getSummaryEntries(properties: PerceelProperties | null): PropertyEntry[] {
  if (!properties) return [];

  return SUMMARY_FIELDS
    .filter((key) => hasDisplayValue(properties[key]))
    .map((key) => [key, properties[key]]);
}

export function getSelectedPerceelByKey(
  selectedPercelen: SelectedPerceel[],
  key: string | null
): SelectedPerceel | null {
  if (!selectedPercelen.length) return null;
  return selectedPercelen.find((perceel) => perceel.key === key) ?? selectedPercelen[0];
}

function getStringValue(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return '';
}

function hasDisplayValue(value: unknown): boolean {
  return value !== undefined && value !== null && value !== '';
}
