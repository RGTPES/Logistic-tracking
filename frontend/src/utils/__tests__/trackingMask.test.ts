import { describe, expect, it } from 'vitest';
import { maskAddressPublic, maskPhoneNumber } from '../trackingMask';

describe('trackingMask', () => {
  it('masks middle digits of standard 10-digit Vietnamese phone numbers', () => {
    expect(maskPhoneNumber('0912345678')).toBe('091****678');
    expect(maskPhoneNumber('0902000001')).toBe('090****001');
  });

  it('handles short, empty, or null phone inputs gracefully', () => {
    expect(maskPhoneNumber('')).toBe('Đang cập nhật');
    expect(maskPhoneNumber(null)).toBe('Đang cập nhật');
    expect(maskPhoneNumber('1234')).toBe('****');
    expect(maskPhoneNumber('123456')).toBe('12**56');
  });

  it('formats public area using only district and city without street details', () => {
    expect(maskAddressPublic({ district: 'Quận 1', city: 'TP. Hồ Chí Minh' })).toBe(
      'Quận 1, TP. Hồ Chí Minh',
    );
    expect(maskAddressPublic({ district: 'Quận 7', city: null })).toBe('Quận 7');
    expect(maskAddressPublic({ district: '', city: '' })).toBe('Đang cập nhật khu vực');
  });
});
