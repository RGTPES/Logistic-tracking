import { describe, expect, it } from 'vitest';
import type { Shipper } from '../../types/shipper';
import { getAreaMatchLevel, sortShippersByAreaMatch } from '../shipperAreaMatch';

function makeShipper(id: string, fullName: string, currentArea: string, status: Shipper['status']): Shipper {
  return {
    id,
    userId: `usr-${id}`,
    fullName,
    email: `${id}@logistic.local`,
    phone: '0900000000',
    vehicleType: 'Xe máy',
    licensePlate: '59X1-00000',
    currentArea,
    status,
    isActive: true,
    activeOrderCount: 0,
    createdAt: '2026-12-09T00:00:00Z',
  };
}

describe('shipperAreaMatch', () => {
  it('detects DISTRICT_MATCH and avoids false match between Quận 1 and Quận 10', () => {
    expect(
      getAreaMatchLevel({ district: 'Quận 1', city: 'TP. Hồ Chí Minh' }, 'Quận 1, TP.HCM'),
    ).toBe('DISTRICT_MATCH');

    expect(
      getAreaMatchLevel({ district: 'Quận 1', city: 'TP. Hồ Chí Minh' }, 'Quận 10, TP.HCM'),
    ).toBe('MISMATCH');
  });

  it('flags MISMATCH when order is Quận 1 but shipper is Quận 7 even in the same city', () => {
    expect(
      getAreaMatchLevel({ district: 'Quận 1', city: 'TP. Hồ Chí Minh' }, 'Quận 7, TP.HCM'),
    ).toBe('MISMATCH');

    expect(
      getAreaMatchLevel({ district: 'Quận 1', city: 'TP. Hồ Chí Minh' }, 'TP. Hồ Chí Minh'),
    ).toBe('CITY_MATCH');
  });

  it('sorts matching district shippers before mismatched shippers', () => {
    const q7Shipper = makeShipper('shp-q7', 'Lê Minh Nhanh', 'Quận 7, TP.HCM', 'AVAILABLE');
    const q1Busy = makeShipper('shp-q1-busy', 'Nguyễn Bận', 'Quận 1, TP.HCM', 'BUSY');
    const q1Avail = makeShipper('shp-q1', 'Trần Văn Giao', 'Quận 1, TP.HCM', 'AVAILABLE');

    const sorted = sortShippersByAreaMatch(
      [q7Shipper, q1Busy, q1Avail],
      { district: 'Quận 1', city: 'TP. Hồ Chí Minh' },
    );

    expect(sorted.map((s) => s.id)).toEqual(['shp-q1', 'shp-q1-busy', 'shp-q7']);
  });
});
