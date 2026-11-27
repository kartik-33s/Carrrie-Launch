import type {
  ExperimentAnalyticsSummary,
  ExperimentDataSource,
  ExperimentStatus,
  VariantAnalyticsSummary,
  VariantKey,
  VariantRawCounts,
} from '../types/experimentAnalytics';
import {DEFAULT_HEADLINE, HEADLINE_FLAG_KEY} from '../types/experimentation';

export const TREATMENT_HEADLINE =
  'Launch Your Career with the Right Internship' as const;

/**
 * Primary metric:
 * Unique exposed visitors who clicked CTA / Unique exposed visitors × 100
 */
export function calculatePrimaryConversionRate(
  exposedVisitorIds: Iterable<string>,
  ctaClickedVisitorIds: Iterable<string>,
): number {
  const exposedSet = new Set(exposedVisitorIds);
  if (exposedSet.size === 0) {
    return 0;
  }

  const clickedSet = new Set(ctaClickedVisitorIds);
  let uniqueExposedClickers = 0;
  for (const visitorId of exposedSet) {
    if (clickedSet.has(visitorId)) {
      uniqueExposedClickers += 1;
    }
  }

  return (uniqueExposedClickers / exposedSet.size) * 100;
}

/**
 * Secondary metric:
 * Unique exposed visitors with successful registration / Unique exposed visitors × 100
 */
export function calculateSecondaryConversionRate(
  exposedVisitorIds: Iterable<string>,
  signupCompletedVisitorIds: Iterable<string>,
): number {
  const exposedSet = new Set(exposedVisitorIds);
  if (exposedSet.size === 0) {
    return 0;
  }

  const signupSet = new Set(signupCompletedVisitorIds);
  let uniqueExposedSignups = 0;
  for (const visitorId of exposedSet) {
    if (signupSet.has(visitorId)) {
      uniqueExposedSignups += 1;
    }
  }

  return (uniqueExposedSignups / exposedSet.size) * 100;
}

export function calculateRatePercentage(
  conversions: number,
  exposedVisitors: number,
): number | null {
  if (exposedVisitors <= 0) {
    return null;
  }
  const safeConversions = Math.max(0, Math.min(conversions, exposedVisitors));
  return (safeConversions / exposedVisitors) * 100;
}

export function calculateAbsoluteRateDifferencePp(
  controlRate: number | null,
  treatmentRate: number | null,
): number | null {
  if (controlRate === null || treatmentRate === null) {
    return null;
  }
  return treatmentRate - controlRate;
}

export interface RelativeLiftResult {
  value: number | null;
  isValid: boolean;
  reason: string;
}

export function calculateRelativeLiftPct(
  controlRate: number | null,
  treatmentRate: number | null,
): RelativeLiftResult {
  if (controlRate === null || treatmentRate === null) {
    return {
      value: null,
      isValid: false,
      reason: 'Requires exposed visitors in both Control and Treatment.',
    };
  }
  if (controlRate <= 0) {
    return {
      value: null,
      isValid: false,
      reason: 'Not mathematically valid when Control CTA CTR is 0.00%.',
    };
  }
  return {
    value: ((treatmentRate - controlRate) / controlRate) * 100,
    isValid: true,
    reason: 'Computed as (Treatment CTR − Control CTR) ÷ Control CTR × 100.',
  };
}

function buildVariantSummary(
  variant: VariantKey,
  raw: VariantRawCounts,
): VariantAnalyticsSummary {
  const exposedVisitors = Math.max(0, raw.exposedVisitors);
  const ctaClicks = Math.max(0, raw.ctaClicks);
  const completedRegistrations = Math.max(0, raw.completedRegistrations);

  return {
    variant,
    label: variant === 'control' ? 'Control' : 'Treatment',
    headlineCopy: variant === 'control' ? DEFAULT_HEADLINE : TREATMENT_HEADLINE,
    exposedVisitors,
    ctaClicks,
    ctaClickThroughRate: calculateRatePercentage(ctaClicks, exposedVisitors),
    completedRegistrations,
    registrationConversionRate: calculateRatePercentage(
      completedRegistrations,
      exposedVisitors,
    ),
    pValue: raw.pValue ?? null,
    chanceToWin: raw.chanceToWin ?? null,
  };
}

export interface BuildExperimentSummaryInput {
  source: ExperimentDataSource;
  experimentName?: string;
  featureKey?: string;
  control: VariantRawCounts;
  treatment: VariantRawCounts;
  statisticalSignificanceAvailable?: boolean;
  isStatisticallySignificant?: boolean;
  winningVariant?: VariantKey | null;
  statisticalSummary?: string;
  lastRefreshedAt: string | null;
  qaExcludedCount?: number;
  apiNotice?: string;
  hasError?: boolean;
}

export function buildExperimentAnalyticsSummary(
  input: BuildExperimentSummaryInput,
): ExperimentAnalyticsSummary {
  const control = buildVariantSummary('control', input.control);
  const treatment = buildVariantSummary('treatment', input.treatment);
  const totalExposedVisitors = control.exposedVisitors + treatment.exposedVisitors;

  const absoluteCtaCtrDiffPp = calculateAbsoluteRateDifferencePp(
    control.ctaClickThroughRate,
    treatment.ctaClickThroughRate,
  );
  const relativeLift = calculateRelativeLiftPct(
    control.ctaClickThroughRate,
    treatment.ctaClickThroughRate,
  );

  const hasBothVariantsExposed =
    control.exposedVisitors > 0 && treatment.exposedVisitors > 0;

  // Never claim statistical significance or declare a winner unless real Flagsmith
  // statistical output explicitly confirms significance with exposed samples in both arms.
  const statisticalSignificanceAvailable =
    input.source === 'flagsmith_cloud' &&
    Boolean(input.statisticalSignificanceAvailable) &&
    hasBothVariantsExposed;

  const isStatisticallySignificant =
    statisticalSignificanceAvailable && Boolean(input.isStatisticallySignificant);

  const winningVariant: VariantKey | null =
    isStatisticallySignificant && input.winningVariant
      ? input.winningVariant
      : null;

  let status: ExperimentStatus;
  if (input.hasError && totalExposedVisitors === 0) {
    status = 'error';
  } else if (totalExposedVisitors === 0) {
    status = 'no_data';
  } else if (isStatisticallySignificant && winningVariant) {
    status = 'significant';
  } else if (statisticalSignificanceAvailable && !isStatisticallySignificant) {
    status = 'inconclusive';
  } else {
    status = 'collecting_data';
  }

  const sourceLabel =
    input.source === 'flagsmith_cloud'
      ? 'Flagsmith Cloud Experimentation'
      : input.source === 'local_descriptive'
        ? 'Local Descriptive Analytics (Browser Session Only)'
        : 'No Experiment Data';

  const defaultStatisticalSummary =
    totalExposedVisitors === 0
      ? 'No exposed visitors recorded yet.'
      : input.source === 'local_descriptive'
        ? 'Local descriptive counts only. Statistical significance is not computed locally and no winning variant can be declared.'
        : isStatisticallySignificant && winningVariant
          ? `Flagsmith statistical engine confirmed significance for ${winningVariant === 'control' ? 'Control' : 'Treatment'}.`
          : statisticalSignificanceAvailable
            ? 'Flagsmith statistical output indicates results are not yet statistically significant. No winner is declared.'
            : 'Insufficient statistical output from Flagsmith. No significance or winning variant is claimed.';

  return {
    source: input.source,
    sourceLabel,
    experimentName: input.experimentName ?? 'CareerLaunch Headline Experiment',
    featureKey: input.featureKey ?? HEADLINE_FLAG_KEY,
    status,
    totalExposedVisitors,
    control,
    treatment,
    absoluteCtaCtrDiffPp,
    relativeCtaLiftPct: relativeLift.value,
    relativeLiftValid: relativeLift.isValid,
    relativeLiftReason: relativeLift.reason,
    statisticalSignificanceAvailable,
    isStatisticallySignificant,
    winningVariant,
    statisticalSummary: input.statisticalSummary ?? defaultStatisticalSummary,
    lastRefreshedAt: input.lastRefreshedAt,
    qaExcludedCount: input.qaExcludedCount ?? 0,
    apiNotice: input.apiNotice,
  };
}
