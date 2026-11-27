import type {VisitorUserType} from './experimentation';

export type VariantKey = 'control' | 'treatment';

export type ExperimentDataSource =
  | 'flagsmith_cloud'
  | 'local_descriptive'
  | 'none';

export type ExperimentStatus =
  | 'no_data'
  | 'collecting_data'
  | 'significant'
  | 'inconclusive'
  | 'error';

export interface VariantRawCounts {
  exposedVisitors: number;
  ctaClicks: number;
  completedRegistrations: number;
  pValue?: number | null;
  chanceToWin?: number | null;
  isStatisticallySignificant?: boolean | null;
}

export interface VariantAnalyticsSummary {
  variant: VariantKey;
  label: string;
  headlineCopy: string;
  exposedVisitors: number;
  ctaClicks: number;
  ctaClickThroughRate: number | null;
  completedRegistrations: number;
  registrationConversionRate: number | null;
  pValue: number | null;
  chanceToWin: number | null;
}

export interface ExperimentAnalyticsSummary {
  source: ExperimentDataSource;
  sourceLabel: string;
  experimentName: string;
  featureKey: string;
  status: ExperimentStatus;
  totalExposedVisitors: number;
  control: VariantAnalyticsSummary;
  treatment: VariantAnalyticsSummary;
  absoluteCtaCtrDiffPp: number | null;
  relativeCtaLiftPct: number | null;
  relativeLiftValid: boolean;
  relativeLiftReason: string;
  statisticalSignificanceAvailable: boolean;
  isStatisticallySignificant: boolean;
  winningVariant: VariantKey | null;
  statisticalSummary: string;
  lastRefreshedAt: string | null;
  qaExcludedCount: number;
  apiNotice?: string;
}

export interface LocalExposureRecord {
  visitorId: string;
  variant: VariantKey;
  userType: VisitorUserType;
  recordedAt: string;
}

export interface LocalConversionRecord {
  visitorId: string;
  event: 'cta_clicked' | 'signup_completed';
  userType: VisitorUserType;
  recordedAt: string;
}

export interface LocalExperimentStoreData {
  exposures: LocalExposureRecord[];
  conversions: LocalConversionRecord[];
}

export interface BackendVariantMetricsPayload {
  variant: VariantKey;
  label: string;
  exposed_visitors: number;
  cta_clicks: number;
  completed_registrations: number;
  p_value?: number | null;
  chance_to_win?: number | null;
  is_statistically_significant?: boolean | null;
}

export interface BackendExperimentAnalyticsResponse {
  source: 'flagsmith_cloud' | 'unavailable';
  experiment_name: string;
  feature_name: string;
  status: 'running' | 'completed' | 'no_data' | 'unconfigured' | 'error';
  control: BackendVariantMetricsPayload | null;
  treatment: BackendVariantMetricsPayload | null;
  statistical_significance_available: boolean;
  is_statistically_significant: boolean;
  winning_variant: VariantKey | null;
  statistical_note: string;
  last_refreshed_at: string;
  error_detail?: string | null;
}
