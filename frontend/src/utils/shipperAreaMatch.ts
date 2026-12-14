import type { Shipper, ShipperStatus } from '../types/shipper';

export type AreaMatchLevel = 'DISTRICT_MATCH' | 'CITY_MATCH' | 'MISMATCH' | 'UNKNOWN';

const KNOWN_CITIES = ['ho chi minh', 'ha noi', 'da nang', 'can tho', 'hai phong', 'binh duong', 'dong nai'];

const KNOWN_DISTRICTS = [
  'thu duc',
  'binh thanh',
  'go vap',
  'tan binh',
  'phu nhuan',
  'binh tan',
  'tan phu',
  'nha be',
  'binh chanh',
  'hoc mon',
  'cu chi',
  'can gio',
  'hoan kiem',
  'ba dinh',
  'dong da',
  'hai ba trung',
  'cau giay',
  'thanh xuan',
  'hoang mai',
  'long bien',
  'tay ho',
  'nam tu liem',
  'bac tu liem',
  'ha dong',
  'hai chau',
  'son tra',
  'thanh khe',
  'lien chieu',
  'ngu hanh son',
  'cam le',
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function normalizeAreaText(input?: string | null): string {
  if (!input) return '';
  let normalized = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase();

  normalized = normalized
    .replace(/\b(?:tp\.?\s*hcm|tphcm|hcm|sai\s*gon)\b/g, ' ho chi minh ')
    .replace(/\btp\.?\s*ho chi minh\b/g, ' ho chi minh ')
    .replace(/\bhn\b/g, ' ha noi ')
    .replace(/\b(?:tp\.?\s*)?dn\b/g, ' da nang ')
    .replace(/\bq\.?\s*(\d{1,2})\b/g, ' quan $1 ')
    .replace(/\btp\.?\s*thu\s*duc\b/g, ' thu duc ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  return normalized;
}

function containsAreaToken(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  return new RegExp(`(?:^| )${escapeRegExp(needle)}(?: |$)`).test(haystack);
}

function extractDistrictTokens(normalizedText: string): string[] {
  if (!normalizedText) return [];
  const tokens = new Set<string>();

  for (const match of normalizedText.matchAll(/\bquan \d{1,2}\b/g)) {
    tokens.add(match[0]);
  }
  for (const district of KNOWN_DISTRICTS) {
    if (containsAreaToken(normalizedText, district)) {
      tokens.add(district);
    }
  }
  return Array.from(tokens);
}

export function getAreaMatchLevel(
  orderArea: { district?: string | null; city?: string | null },
  shipperArea?: string | null,
): AreaMatchLevel {
  const normDistrict = normalizeAreaText(orderArea.district);
  const normCity = normalizeAreaText(orderArea.city);
  const normShipper = normalizeAreaText(shipperArea);

  if (!normShipper || (!normDistrict && !normCity)) {
    return 'UNKNOWN';
  }

  // Reject immediately if shipper explicitly belongs to a different major city
  if (normCity) {
    const shipperCities = KNOWN_CITIES.filter((c) => containsAreaToken(normShipper, c));
    if (shipperCities.length > 0 && !shipperCities.some((c) => containsAreaToken(normCity, c))) {
      return 'MISMATCH';
    }
  }

  if (normDistrict) {
    if (containsAreaToken(normShipper, normDistrict)) {
      return 'DISTRICT_MATCH';
    }
    const shipperDistricts = extractDistrictTokens(normShipper);
    if (shipperDistricts.length > 0 && !shipperDistricts.includes(normDistrict)) {
      return 'MISMATCH';
    }
  }

  if (normCity && containsAreaToken(normShipper, normCity)) {
    return 'CITY_MATCH';
  }

  return 'MISMATCH';
}

const MATCH_RANK: Record<AreaMatchLevel, number> = {
  DISTRICT_MATCH: 0,
  CITY_MATCH: 1,
  UNKNOWN: 2,
  MISMATCH: 3,
};

const STATUS_RANK: Record<ShipperStatus, number> = {
  AVAILABLE: 0,
  BUSY: 1,
  OFFLINE: 2,
};

export function sortShippersByAreaMatch(
  shippers: Shipper[],
  orderArea: { district?: string | null; city?: string | null },
): Shipper[] {
  return [...shippers].sort((a, b) => {
    const matchDiff =
      MATCH_RANK[getAreaMatchLevel(orderArea, a.currentArea)] -
      MATCH_RANK[getAreaMatchLevel(orderArea, b.currentArea)];
    if (matchDiff !== 0) return matchDiff;

    const statusDiff = STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (statusDiff !== 0) return statusDiff;

    return a.fullName.localeCompare(b.fullName, 'vi');
  });
}
