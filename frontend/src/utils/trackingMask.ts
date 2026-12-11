export function maskPhoneNumber(phone: string | null | undefined): string {
  const clean = (phone ?? '').trim();
  if (!clean) return 'Đang cập nhật';
  if (clean.length <= 4) return '****';
  if (clean.length <= 6) {
    return `${clean.slice(0, 2)}**${clean.slice(-2)}`;
  }
  return `${clean.slice(0, 3)}${'*'.repeat(clean.length - 6)}${clean.slice(-3)}`;
}

export function maskAddressPublic(parts: {
  district?: string | null;
  city?: string | null;
}): string {
  const items = [parts.district?.trim(), parts.city?.trim()].filter(
    (part): part is string => Boolean(part && part.length > 0),
  );
  if (items.length === 0) {
    return 'Đang cập nhật khu vực';
  }
  return items.join(', ');
}
