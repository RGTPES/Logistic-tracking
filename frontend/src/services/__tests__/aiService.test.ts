import { describe, expect, it } from 'vitest';
import {
  buildGroundedIncidentSummary,
  parseVietnameseOrderMessage,
} from '../aiService';
import type { Incident } from '../../types/incident';

describe('aiService', () => {
  describe('parseVietnameseOrderMessage (AI #1)', () => {
    it('extracts full Vietnamese message with phone, district, city, items, COD, and note', () => {
      const msg =
        'Gửi cho chị Lan 0912345678, 45 Lê Lợi Q1 HCM, 3 hộp bánh trung thu, thu hộ 450k, giao sau 5h chiều';
      const res = parseVietnameseOrderMessage(msg);

      expect(res.receiverName).toBe('Chị Lan');
      expect(res.receiverPhone).toBe('0912345678');
      expect(res.receiverAddress).toBe('45 Lê Lợi');
      expect(res.district).toBe('Quận 1');
      expect(res.city).toBe('TP. Hồ Chí Minh');
      expect(res.codAmount).toBe(450000);
      expect(res.deliveryNote).toMatch(/giao sau 5h chiều/i);
      expect(res.confidence).toBe('HIGH');
      expect(res.missingFields).toContain('ward');
    });

    it('extracts abbreviated message without Vietnamese diacritics', () => {
      const msg = 'gui a nam 0909111222 12 tran hung dao q5 hcm 2 ao so mi cod 350k';
      const res = parseVietnameseOrderMessage(msg);

      expect(res.receiverPhone).toBe('0909111222');
      expect(res.district).toBe('Quận 5');
      expect(res.city).toBe('TP. Hồ Chí Minh');
      expect(res.codAmount).toBe(350000);
      expect(res.confidence).toBe('HIGH');
    });

    it('detects zero COD ("ko thu ho") and reports missing district/city', () => {
      const msg = 'Giao chị Hoa 0988123456, 88 Nguyễn Trãi, 1 bộ mỹ phẩm, ko thu ho';
      const res = parseVietnameseOrderMessage(msg);

      expect(res.receiverPhone).toBe('0988123456');
      expect(res.codAmount).toBe(0);
      expect(res.missingFields).toContain('district');
      expect(res.missingFields).toContain('city');
      expect(res.confidence).toBe('MEDIUM');
    });

    it('returns LOW confidence and nulls for unrelated/junk input without throwing', () => {
      const res = parseVietnameseOrderMessage('xin chao hom nay troi dep qua');
      expect(res.receiverPhone).toBeNull();
      expect(res.receiverAddress).toBeNull();
      expect(res.confidence).toBe('LOW');
      expect(res.missingFields.length).toBeGreaterThanOrEqual(4);
    });
  });

  describe('buildGroundedIncidentSummary (AI #2)', () => {
    it('handles empty incident list gracefully', () => {
      const summary = buildGroundedIncidentSummary({
        incidents: [],
        scopeLabel: 'Hôm nay',
      });
      expect(summary.totalIncidents).toBe(0);
      expect(summary.topCauses).toEqual([]);
      expect(summary.criticalCases).toEqual([]);
    });

    it('aggregates exact counts and grounded tracking codes without hallucination', () => {
      const sampleIncidents: Incident[] = [
        {
          id: '1',
          orderId: 'o1',
          trackingCode: 'LOG-20261209-0038',
          shipperId: 's1',
          shipperName: 'Lê Minh Nhanh',
          reportedByName: 'Lê Minh Nhanh',
          reportedByRole: 'SHIPPER',
          incidentType: 'WRONG_ADDRESS',
          severity: 'HIGH',
          description: 'Thiếu số hẻm',
          status: 'OPEN',
          resolutionNote: null,
          createdAt: '2026-12-09T08:00:00Z',
          resolvedAt: null,
        },
        {
          id: '2',
          orderId: 'o2',
          trackingCode: 'LOG-20261209-0014',
          shipperId: 's2',
          shipperName: 'Trần Văn Giao',
          reportedByName: 'Trần Văn Giao',
          reportedByRole: 'SHIPPER',
          incidentType: 'CUSTOMER_UNREACHABLE',
          severity: 'MEDIUM',
          description: 'Khách không nghe máy',
          status: 'IN_PROGRESS',
          resolutionNote: null,
          createdAt: '2026-12-09T09:00:00Z',
          resolvedAt: null,
        },
        {
          id: '3',
          orderId: 'o3',
          trackingCode: 'LOG-20261209-0022',
          shipperId: 's2',
          shipperName: 'Trần Văn Giao',
          reportedByName: 'Trần Văn Giao',
          reportedByRole: 'SHIPPER',
          incidentType: 'CUSTOMER_UNREACHABLE',
          severity: 'LOW',
          description: 'Thuê bao không liên lạc được',
          status: 'RESOLVED',
          resolutionNote: 'Đã giao lại',
          createdAt: '2026-12-09T09:30:00Z',
          resolvedAt: '2026-12-09T10:00:00Z',
        },
      ];

      const summary = buildGroundedIncidentSummary({
        incidents: sampleIncidents,
        scopeLabel: '7 ngày qua',
      });

      expect(summary.totalIncidents).toBe(3);
      expect(summary.topCauses[0].category).toBe('Khách không nghe máy');
      expect(summary.topCauses[0].count).toBe(2);
      expect(summary.criticalCases.map((c) => c.trackingCode)).toContain('LOG-20261209-0038');
      expect(summary.recommendedActions.length).toBeGreaterThanOrEqual(2);
    });
  });
});
