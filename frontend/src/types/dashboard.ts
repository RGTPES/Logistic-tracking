export type DashboardPeriod = 'TODAY' | 'WEEK' | 'MONTH';

export interface DashboardTrendSlide {
  id: string;
  label: string;
  valueText: string;
  deltaText: string;
  color: string;
  points: number[];
}

export interface DashboardSparklineMetric {
  id: string;
  label: string;
  valueText: string;
  color: string;
  points: number[];
}

export interface DashboardTimelineEvent {
  id: string;
  title: string;
  detail: string;
  timeText: string;
  ringColor: string;
  isNew?: boolean;
}

export interface DashboardOpenIncident {
  id: string;
  trackingCode: string;
  shipperName: string;
  incidentType: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  createdAtText: string;
}

export interface DashboardStatusItem {
  status: string;
  label: string;
  count: number;
  color: string;
}

export interface DashboardSummary {
  period: DashboardPeriod;
  totalOrders: number;
  inTransitOrders: number;
  deliveredOrders: number;
  failedOrders: number;
  openIncidents: number;
  highSeverityIncidents: number;
  successRate: number;
  successRateDelta: string;
  inTransitDelta: string;
  totalCodAmount: number;
  aiExtractedRate: number;
  avgIncidentResolveMinutes: number;
  completionProgress: number;
  statusDistribution: DashboardStatusItem[];
  trendSlides: DashboardTrendSlide[];
  sparklines: DashboardSparklineMetric[];
  recentEvents: DashboardTimelineEvent[];
  recentIncidents: DashboardOpenIncident[];
}
