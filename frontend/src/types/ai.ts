export type AiConfidence = 'HIGH' | 'MEDIUM' | 'LOW';

export interface ExtractedOrderResult {
  receiverName: string | null;
  receiverPhone: string | null;
  receiverAddress: string | null;
  ward: string | null;
  district: string | null;
  city: string | null;
  itemDescription: string | null;
  codAmount: number | null;
  deliveryNote: string | null;
  missingFields: string[];
  confidence: AiConfidence;
}

export interface IncidentCauseGroup {
  category: string;
  count: number;
  summary: string;
}

export interface IncidentCriticalCase {
  trackingCode: string;
  reason: string;
}

export interface IncidentSummaryResult {
  id: string;
  scopeType: 'ORDER' | 'FILTER';
  scopeLabel: string;
  overview: string;
  totalIncidents: number;
  topCauses: IncidentCauseGroup[];
  criticalCases: IncidentCriticalCase[];
  recommendedActions: string[];
  createdAt: string;
}
