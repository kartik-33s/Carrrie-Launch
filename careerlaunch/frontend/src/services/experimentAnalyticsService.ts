import type {
  BackendExperimentAnalyticsResponse,
  ExperimentAnalyticsSummary,
} from '../types/experimentAnalytics';
import {buildExperimentAnalyticsSummary} from '../utils/experimentMetrics';
import {ApiError, apiGet} from './apiClient';
import {readLocalDescriptiveMetrics} from './localExperimentStore';

export interface FetchExperimentAnalyticsOptions {
  refresh?: boolean;
  signal?: AbortSignal;
}

/**
 * Prefers live Flagsmith Cloud Experimentation results via FastAPI (`GET /api/experiments/analytics`).
 * When Flagsmith results are unavailable or empty, reads real local browser-session
 * descriptive metrics if any exist, or returns an honest empty state with zero fabricated counts.
 */
export async function fetchExperimentAnalytics(
  options: FetchExperimentAnalyticsOptions = {},
): Promise<ExperimentAnalyticsSummary> {
  const query = options.refresh ? '?refresh=true' : '';
  let backendNotice: string | undefined;
  let backendErrored = false;

  try {
    const response = await apiGet<BackendExperimentAnalyticsResponse>(
      `/api/experiments/analytics${query}`,
      options.signal,
    );

    if (response.source === 'flagsmith_cloud' && (response.control || response.treatment)) {
      const controlExposed = response.control?.exposed_visitors ?? 0;
      const treatmentExposed = response.treatment?.exposed_visitors ?? 0;

      if (controlExposed + treatmentExposed > 0) {
        return buildExperimentAnalyticsSummary({
          source: 'flagsmith_cloud',
          experimentName: response.experiment_name,
          featureKey: response.feature_name,
          control: {
            exposedVisitors: controlExposed,
            ctaClicks: response.control?.cta_clicks ?? 0,
            completedRegistrations: response.control?.completed_registrations ?? 0,
            pValue: response.control?.p_value ?? null,
            chanceToWin: response.control?.chance_to_win ?? null,
            isStatisticallySignificant:
              response.control?.is_statistically_significant ?? null,
          },
          treatment: {
            exposedVisitors: treatmentExposed,
            ctaClicks: response.treatment?.cta_clicks ?? 0,
            completedRegistrations: response.treatment?.completed_registrations ?? 0,
            pValue: response.treatment?.p_value ?? null,
            chanceToWin: response.treatment?.chance_to_win ?? null,
            isStatisticallySignificant:
              response.treatment?.is_statistically_significant ?? null,
          },
          statisticalSignificanceAvailable:
            response.statistical_significance_available,
          isStatisticallySignificant: response.is_statistically_significant,
          winningVariant: response.winning_variant,
          statisticalSummary: response.statistical_note,
          lastRefreshedAt: response.last_refreshed_at,
        });
      }
    }

    backendNotice = response.error_detail || response.statistical_note;
    if (response.status === 'error') {
      backendErrored = true;
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      throw error;
    }
    backendErrored = true;
    backendNotice =
      error instanceof Error
        ? `Flagsmith backend endpoint unavailable (${error.message}).`
        : 'Flagsmith backend endpoint unavailable.';
  }

  const localSnapshot = readLocalDescriptiveMetrics();
  const localTotal =
    localSnapshot.control.exposedVisitors + localSnapshot.treatment.exposedVisitors;

  if (localTotal > 0) {
    return buildExperimentAnalyticsSummary({
      source: 'local_descriptive',
      control: localSnapshot.control,
      treatment: localSnapshot.treatment,
      lastRefreshedAt: new Date().toISOString(),
      qaExcludedCount: localSnapshot.qaExcludedCount,
      apiNotice: backendNotice,
    });
  }

  return buildExperimentAnalyticsSummary({
    source: 'none',
    control: {exposedVisitors: 0, ctaClicks: 0, completedRegistrations: 0},
    treatment: {exposedVisitors: 0, ctaClicks: 0, completedRegistrations: 0},
    lastRefreshedAt: new Date().toISOString(),
    qaExcludedCount: localSnapshot.qaExcludedCount,
    apiNotice: backendNotice,
    hasError: backendErrored,
  });
}
