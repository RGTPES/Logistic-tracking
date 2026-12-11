import axios from 'axios';
import { AUTH_STORAGE_KEYS, apiClient } from '../lib/api';
import type { ApiResponse } from '../types/api';
import type { ExtractedOrderResult, IncidentSummaryResult } from '../types/ai';
import { INCIDENT_TYPE_LABELS, type Incident, type IncidentType } from '../types/incident';

const DEMO_AI_SUMMARIES_KEY = 'demo_ai_summaries_v1';

function isDemoMode(): boolean {
  return localStorage.getItem(AUTH_STORAGE_KEYS.MODE) === 'demo';
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const apiMessage = (err.response?.data as ApiResponse<unknown> | undefined)?.error?.message;
    if (apiMessage) return apiMessage;
  }
  return err instanceof Error ? err.message : fallback;
}

/**
 * Pure parser mirroring the Gemini 2.5 Flash Structured JSON extraction contract
 * for demo mode and deterministic unit testing.
 */
export function parseVietnameseOrderMessage(rawMessage: string): ExtractedOrderResult {
  const text = rawMessage.trim();
  if (!text) {
    return {
      receiverName: null,
      receiverPhone: null,
      receiverAddress: null,
      ward: null,
      district: null,
      city: null,
      itemDescription: null,
      codAmount: null,
      deliveryNote: null,
      missingFields: ['receiverName', 'receiverPhone', 'receiverAddress', 'district', 'city'],
      confidence: 'LOW',
    };
  }

  // 1. Phone number (Vietnam mobile 10 digits starting with 0)
  const phoneMatch = text.match(/(?:\+?84|0)(?:[35789])\d{8}\b/);
  const receiverPhone = phoneMatch
    ? phoneMatch[0].replace(/^\+?84/, '0')
    : null;

  // 2. COD amount: "450k", "1.2tr", "cod 350k", "thu ho 500.000", "ko thu ho"
  let codAmount: number | null = null;
  if (/(?:ko|khong|không)\s*(?:thu\s*h[oộ]|cod)/i.test(text)) {
    codAmount = 0;
  } else {
    const trMatch = text.match(/(\d+(?:[.,]\d+)?)\s*(?:tr|tri[eệ]u)\b/i);
    const kMatch = text.match(/(?:thu\s*h[oộ]|cod|ti[eề]n)?\s*(\d+(?:[.,]\d+)?)\s*k\b/i);
    const vndMatch = text.match(/(?:thu\s*h[oộ]|cod)\s*[:\-]?\s*(\d[\d.,]{3,})\s*(?:d|đ|vnd)?/i);

    if (trMatch) {
      codAmount = Math.round(Number(trMatch[1].replace(',', '.')) * 1_000_000);
    } else if (kMatch) {
      codAmount = Math.round(Number(kMatch[1].replace(',', '.')) * 1_000);
    } else if (vndMatch) {
      const numeric = Number(vndMatch[1].replace(/[.,]/g, ''));
      if (!Number.isNaN(numeric)) codAmount = numeric;
    }
  }

  // 3. City
  let city: string | null = null;
  if (/\b(?:hcm|tphcm|tp\.?\s*hcm|s[aà]i\s*g[oò]n|h[oồ]\s*ch[ií]\s*minh)\b/i.test(text)) {
    city = 'TP. Hồ Chí Minh';
  } else if (/\b(?:hn|h[aà]\s*n[oộ]i)\b/i.test(text)) {
    city = 'Hà Nội';
  } else if (/\b(?:đ[aà]\s*n[aẵ]ng|da\s*nang)\b/i.test(text)) {
    city = 'Đà Nẵng';
  }

  // 4. District
  let district: string | null = null;
  const qNumMatch = text.match(/(?:^|[\s,])(?:qu[aậ]n|q)\.?\s*(\d{1,2})(?=$|[\s,])/i);
  if (qNumMatch) {
    district = `Quận ${qNumMatch[1]}`;
  } else if (/(?:^|[\s,])th[uủ]\s*[dđ][uứ]c(?=$|[\s,])/i.test(text)) {
    district = 'TP. Thủ Đức';
  } else if (/(?:^|[\s,])b[iì]nh\s*th[aạ]nh(?=$|[\s,])/i.test(text)) {
    district = 'Quận Bình Thạnh';
  } else if (/(?:^|[\s,])t[aâ]n\s*b[iì]nh(?=$|[\s,])/i.test(text)) {
    district = 'Quận Tân Bình';
  } else if (/(?:^|[\s,])g[oò]\s*v[aấ]p(?=$|[\s,])/i.test(text)) {
    district = 'Quận Gò Vấp';
  } else if (/(?:^|[\s,])ph[uú]\s*nhu[aậ]n(?=$|[\s,])/i.test(text)) {
    district = 'Quận Phú Nhuận';
  }

  // 5. Ward
  let ward: string | null = null;
  const wardMatch = text.match(
    /(?:^|[\s,])(?:ph[uư][oờ]ng\s+|p\.?\s*(?=\d|[A-Za-zÀ-ỹ]+\s+[A-Za-zÀ-ỹ]))([A-Za-zÀ-ỹ0-9\s]{1,20}?)(?=\s*(?:,|(?:^|[\s,])(?:q\.?\s*\d+|qu[aậ]n|tp\.?|hcm|hn)|$))/i,
  );
  if (wardMatch) {
    ward = `Phường ${wardMatch[1].trim()}`;
  }

  // 6. Recipient name
  let receiverName: string | null = null;
  const nameMatch = text.match(
    /(?:g[uử]i(?:\s+cho)?|giao(?:\s+cho)?|ng[uư][oờ]i\s*nh[aậ]n)\s*[:\-]?\s*((?:ch[iị]|anh|a|c[oô]|b[aà]|em|e)?\s*[A-Za-zÀ-ỹ]+(?:\s+[A-Za-zÀ-ỹ]+){0,2}?)(?=\s*(?:,|0\d|\+?84|\d|$))/i,
  );
  if (nameMatch) {
    const cleaned = nameMatch[1].trim();
    if (cleaned.length >= 2) {
      receiverName = cleaned.replace(/\b\w/g, (ch) => ch.toUpperCase());
    }
  }

  // 7. Street Address (number + street name)
  let receiverAddress: string | null = null;
  const addrMatch = text.match(
    /\b(\d+(?:\/\d+)?(?:\s+[A-Za-zÀ-ỹ0-9]+){1,5}?)(?=\s*(?:,|\b(?:p\.?\s*\d+|ph[uư][oờ]ng|q\.?\s*\d+|qu[aậ]n|tp\.?|hcm|hn|b[iì]nh\s*th[aạ]nh|th[uủ]\s*[dđ][uứ]c)\b|$))/i,
  );
  if (addrMatch) {
    receiverAddress = addrMatch[1].trim();
  }

  // 8. Delivery note
  let deliveryNote: string | null = null;
  const noteMatch = text.match(/(giao\s+(?:sau|tr[uư][oớ]c|gi[oờ]|trong|bu[oổ]i)[^,;]*)/i);
  if (noteMatch) {
    deliveryNote = noteMatch[1].trim();
  }

  // 9. Item description (between address/district/city and cod/note or explicit quantity)
  let itemDescription: string | null = null;
  const itemMatch = text.match(/(\d+\s+(?:h[oộ]p|b[oộ]|c[aá]i|chi[eế]c|[aá]o|qu[aầ]n|g[oó]i|th[uù]ng|chai|ly|quy[eể]n|t[aà]i\s*li[eệ]u)[^,;]*)/i);
  if (itemMatch) {
    itemDescription = itemMatch[1]
      .replace(/(?:thu\s*h[oộ]|cod)\s*.*$/i, '')
      .replace(/,\s*$/, '')
      .trim();
  }

  // Check missing fields
  const missingFields: string[] = [];
  if (!receiverName) missingFields.push('receiverName');
  if (!receiverPhone) missingFields.push('receiverPhone');
  if (!receiverAddress) missingFields.push('receiverAddress');
  if (!ward) missingFields.push('ward');
  if (!district) missingFields.push('district');
  if (!city) missingFields.push('city');

  const corePresentCount = [receiverName, receiverPhone, receiverAddress].filter(Boolean).length;
  let confidence: ExtractedOrderResult['confidence'] = 'LOW';
  if (corePresentCount === 3 && district) {
    confidence = 'HIGH';
  } else if (corePresentCount >= 2) {
    confidence = 'MEDIUM';
  }

  return {
    receiverName,
    receiverPhone,
    receiverAddress,
    ward,
    district,
    city,
    itemDescription,
    codAmount,
    deliveryNote,
    missingFields,
    confidence,
  };
}

export async function extractOrderFromMessage(
  rawMessage: string,
): Promise<ExtractedOrderResult> {
  const trimmed = rawMessage.trim();
  if (!trimmed) {
    throw new Error('Vui lòng dán nội dung tin nhắn cần trích xuất.');
  }

  if (isDemoMode()) {
    return parseVietnameseOrderMessage(trimmed);
  }

  try {
    const response = await apiClient.post<ApiResponse<ExtractedOrderResult>>(
      '/ai/extract-order',
      { rawMessage: trimmed },
    );
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'AI không trích xuất được thông tin đơn.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không kết nối được tới dịch vụ AI trích xuất đơn.'));
  }
}

export function buildGroundedIncidentSummary(params: {
  orderId?: string;
  trackingCode?: string;
  incidents: Incident[];
  scopeLabel: string;
}): IncidentSummaryResult {
  const { orderId, trackingCode, incidents, scopeLabel } = params;
  const now = new Date().toISOString();

  if (incidents.length === 0) {
    return {
      id: `sum-${Date.now()}`,
      scopeType: orderId ? 'ORDER' : 'FILTER',
      scopeLabel,
      overview: 'Không có sự cố nào trong phạm vi đã chọn.',
      totalIncidents: 0,
      topCauses: [],
      criticalCases: [],
      recommendedActions: ['Tiếp tục theo dõi tiến độ giao hàng định kỳ.'],
      createdAt: now,
    };
  }

  const groupMap = new Map<IncidentType, Incident[]>();
  for (const inc of incidents) {
    const arr = groupMap.get(inc.incidentType) ?? [];
    arr.push(inc);
    groupMap.set(inc.incidentType, arr);
  }

  const topCauses = Array.from(groupMap.entries())
    .sort((a, b) => b[1].length - a[1].length)
    .map(([type, items]) => ({
      category: INCIDENT_TYPE_LABELS[type],
      count: items.length,
      summary: items[0].description,
    }));

  const criticalCases = incidents
    .filter((inc) => inc.severity === 'HIGH' || inc.status === 'OPEN')
    .slice(0, 4)
    .map((inc) => ({
      trackingCode: inc.trackingCode,
      reason: `${INCIDENT_TYPE_LABELS[inc.incidentType]}: ${inc.description}`,
    }));

  const recommendedActions: string[] = [];
  if (groupMap.has('WRONG_ADDRESS')) {
    recommendedActions.push(
      'Kiểm tra và chuẩn hóa số nhà, phường/quận trước khi xuất kho với đơn trích xuất từ tin nhắn.',
    );
  }
  if (groupMap.has('CUSTOMER_UNREACHABLE')) {
    recommendedActions.push(
      'Yêu cầu tài xế gọi xác nhận khung giờ nhận hàng trước khi di chuyển.',
    );
  }
  if (groupMap.has('DAMAGED_GOODS')) {
    recommendedActions.push(
      'Bổ sung nhắc nhở đóng gói chống sốc và kiểm tra niêm phong đối với hàng dễ vỡ.',
    );
  }
  if (groupMap.has('VEHICLE_ISSUE') || groupMap.has('WEATHER_TRAFFIC')) {
    recommendedActions.push(
      'Điều phối tài xế dự phòng ở khu vực lân cận để hỗ trợ chuyển tiếp đơn đúng hẹn.',
    );
  }
  if (recommendedActions.length === 0) {
    recommendedActions.push('Rà soát các sự cố đang mở và cập nhật hướng xử lý cho tài xế.');
  }

  const openCount = incidents.filter((i) => i.status !== 'RESOLVED').length;
  const mainCause = topCauses[0];
  const overview = orderId
    ? `Đơn hàng ${trackingCode || ''} ghi nhận ${incidents.length} sự cố (${openCount} sự cố chưa đóng), nguyên nhân chính là ${mainCause.category.toLowerCase()}.`
    : `Tổng hợp ${incidents.length} sự cố trong phạm vi "${scopeLabel}" (${openCount} sự cố đang mở hoặc đang xử lý), tập trung nhiều nhất ở nhóm ${mainCause.category.toLowerCase()} (${mainCause.count} ca).`;

  return {
    id: `sum-${Date.now()}`,
    scopeType: orderId ? 'ORDER' : 'FILTER',
    scopeLabel,
    overview,
    totalIncidents: incidents.length,
    topCauses,
    criticalCases,
    recommendedActions,
    createdAt: now,
  };
}

export async function listAiSummaries(): Promise<IncidentSummaryResult[]> {
  if (isDemoMode()) {
    try {
      const raw = localStorage.getItem(DEMO_AI_SUMMARIES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as IncidentSummaryResult[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  try {
    const response = await apiClient.get<ApiResponse<IncidentSummaryResult[]>>('/ai/summaries');
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không tải được lịch sử tóm tắt AI.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không tải được lịch sử tóm tắt AI.'));
  }
}

export async function summarizeIncidents(params: {
  orderId?: string;
  trackingCode?: string;
  incidents: Incident[];
  scopeLabel: string;
}): Promise<IncidentSummaryResult> {
  if (isDemoMode()) {
    const summary = buildGroundedIncidentSummary(params);
    if (summary.totalIncidents > 0) {
      const prev = await listAiSummaries();
      localStorage.setItem(
        DEMO_AI_SUMMARIES_KEY,
        JSON.stringify([summary, ...prev].slice(0, 10)),
      );
    }
    return summary;
  }

  try {
    const response = await apiClient.post<ApiResponse<IncidentSummaryResult>>(
      '/ai/summarize-incidents',
      {
        orderId: params.orderId || undefined,
      },
    );
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'AI không tóm tắt được danh sách sự cố.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không kết nối được tới dịch vụ AI tóm tắt sự cố.'));
  }
}
