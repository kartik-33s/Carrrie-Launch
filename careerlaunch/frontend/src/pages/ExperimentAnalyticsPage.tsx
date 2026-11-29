import {BarChart3, Info, Lock, ShieldAlert} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {ConversionRateBarChart} from '../components/analytics/ConversionRateBarChart';
import {ExperimentComparisonTable} from '../components/analytics/ExperimentComparisonTable';
import {ExperimentKpiCard} from '../components/analytics/ExperimentKpiCard';
import {ExperimentStatusBar} from '../components/analytics/ExperimentStatusBar';
import {ApiError} from '../services/apiClient';
import {fetchExperimentAnalytics} from '../services/experimentAnalyticsService';
import type {ExperimentAnalyticsSummary} from '../types/experimentAnalytics';
import type {PageRoute} from '../types/navigation';

interface ExperimentAnalyticsPageProps {
  onNavigate: (route: PageRoute) => void;
  loader?: (options?: {
    refresh?: boolean;
    signal?: AbortSignal;
  }) => Promise<ExperimentAnalyticsSummary>;
}

function formatNumber(value: number): string {
  return value.toLocaleString();
}

function formatRate(rate: number | null): string {
  return rate === null ? '—' : `${rate.toFixed(2)}%`;
}

function formatSignedPp(value: number | null): string {
  if (value === null) {
    return '—';
  }
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)} pp`;
}

function formatSignedPct(value: number | null): string {
  if (value === null) {
    return '—';
  }
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

export function ExperimentAnalyticsPage({
  onNavigate,
  loader = fetchExperimentAnalytics,
}: ExperimentAnalyticsPageProps) {
  const [summary, setSummary] = useState<ExperimentAnalyticsSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadAnalytics = useCallback(
    async (refresh = false, signal?: AbortSignal) => {
      if (refresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setAuthError(null);

      try {
        const nextSummary = await loader({refresh, signal});
        if (!signal?.aborted) {
          setSummary(nextSummary);
          setAuthError(null);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          if (!signal?.aborted) {
            setAuthError(error.detail || 'Admin authentication required.');
          }
          return;
        }
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [loader],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadAnalytics(false, controller.signal);
    return () => controller.abort();
  }, [loadAnalytics]);

  const handleRefresh = () => {
    void loadAnalytics(true);
  };

  if (authError) {
    return (
      <div className="bg-slate-50/70 py-16">
        <div className="mx-auto max-w-xl px-6">
          <section
            aria-labelledby="auth-required-heading"
            className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
              <Lock className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1
              id="auth-required-heading"
              className="mt-5 font-display text-2xl font-bold tracking-tight text-slate-900"
            >
              Administrator Access Required
            </h1>
            <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-slate-600">
              Experiment analytics contains live production funnel metrics and is restricted to administrators. Please sign in to access this dashboard.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate({name: 'admin-login'})}
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 cursor-pointer"
              >
                Sign In as Administrator
              </button>
              <button
                type="button"
                onClick={() => onNavigate({name: 'home'})}
                className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
              >
                Return to Home
              </button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (isLoading && !summary) {
    return (
      <div className="bg-slate-50/70 py-12">
        <div
          role="status"
          aria-live="polite"
          aria-label="Loading experiment analytics"
          className="mx-auto max-w-6xl space-y-6 px-6"
        >
          <div className="space-y-2">
            <div className="h-4 w-48 rounded bg-slate-200" />
            <div className="h-9 w-72 rounded bg-slate-200" />
          </div>
          <div className="h-16 rounded-xl border border-slate-200 bg-white" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({length: 8}, (_, index) => (
              <div
                key={index}
                className="h-28 rounded-xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const resolvedSummary = summary;
  const hasData = Boolean(
    resolvedSummary && resolvedSummary.totalExposedVisitors > 0,
  );

  return (
    <div className="bg-slate-50/70 py-12">
      <div className="mx-auto max-w-6xl space-y-8 px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-purple-700">
              Experimentation · internship_headline
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Experiment Analytics
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Live funnel metrics for CareerLaunch Headline Experiment (Control vs. Treatment).
            </p>
          </div>
        </div>

        {resolvedSummary ? (
          <ExperimentStatusBar
            status={resolvedSummary.status}
            source={resolvedSummary.source}
            sourceLabel={resolvedSummary.sourceLabel}
            lastRefreshedAt={resolvedSummary.lastRefreshedAt}
            isRefreshing={isRefreshing}
            onRefresh={handleRefresh}
          />
        ) : null}

        {resolvedSummary && resolvedSummary.source === 'local_descriptive' ? (
          <div
            role="note"
            className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">
                Local Descriptive Analytics Only — Not Flagsmith Cloud Results
              </p>
              <p className="text-xs leading-relaxed text-amber-900">
                Counts below reflect real interactions recorded in this browser session because
                Flagsmith Cloud warehouse results are not yet available. Statistical significance
                is not computed locally, and no winning variant can be declared.
                {resolvedSummary.qaExcludedCount > 0
                  ? ` Excluded ${resolvedSummary.qaExcludedCount} internal_qa session(s) from visitor totals.`
                  : ''}
              </p>
              {resolvedSummary.apiNotice ? (
                <p className="text-xs text-amber-800">{resolvedSummary.apiNotice}</p>
              ) : null}
            </div>
          </div>
        ) : null}

        {resolvedSummary && !hasData ? (
          <section
            aria-labelledby="empty-analytics-heading"
            className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <BarChart3 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2
              id="empty-analytics-heading"
              className="mt-4 font-display text-xl font-semibold text-slate-900"
            >
              No Experiment Results Recorded Yet
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-600">
              No exposed visitors have been returned by Flagsmith Cloud Experimentation or observed
              in this browser session. Visit the Home page with Flagsmith configured or refresh
              once Flagsmith warehouse aggregation completes.
            </p>
            {resolvedSummary.apiNotice ? (
              <p className="mx-auto mt-3 max-w-lg text-xs text-slate-500">
                {resolvedSummary.apiNotice}
              </p>
            ) : null}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate({name: 'home'})}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Go to Home Page
              </button>
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Refresh Results
              </button>
            </div>
          </section>
        ) : null}

        {resolvedSummary && hasData ? (
          <>
            <section aria-labelledby="kpi-grid-heading" className="space-y-4">
              <h2
                id="kpi-grid-heading"
                className="font-display text-lg font-semibold text-slate-900"
              >
                Experiment KPIs
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <ExperimentKpiCard
                  label="Total Exposed Visitors"
                  value={formatNumber(resolvedSummary.totalExposedVisitors)}
                  helperText="Control + Treatment unique exposed identities"
                />
                <ExperimentKpiCard
                  label="Control Visitors"
                  value={formatNumber(resolvedSummary.control.exposedVisitors)}
                  helperText="Assigned to Find Your Next Internship"
                  accent="blue"
                />
                <ExperimentKpiCard
                  label="Treatment Visitors"
                  value={formatNumber(resolvedSummary.treatment.exposedVisitors)}
                  helperText="Assigned to Launch Your Career with the Right Internship"
                  accent="purple"
                />
                <ExperimentKpiCard
                  label="Relative Lift (CTA CTR)"
                  value={
                    resolvedSummary.relativeLiftValid
                      ? formatSignedPct(resolvedSummary.relativeCtaLiftPct)
                      : 'Not valid'
                  }
                  helperText={resolvedSummary.relativeLiftReason}
                />

                <ExperimentKpiCard
                  label="Control CTA Clicks"
                  value={formatNumber(resolvedSummary.control.ctaClicks)}
                  helperText="Unique exposed Control visitors clicking Explore Internships"
                  accent="blue"
                />
                <ExperimentKpiCard
                  label="Treatment CTA Clicks"
                  value={formatNumber(resolvedSummary.treatment.ctaClicks)}
                  helperText="Unique exposed Treatment visitors clicking Explore Internships"
                  accent="purple"
                />
                <ExperimentKpiCard
                  label="Control CTA Click-Through Rate"
                  value={formatRate(resolvedSummary.control.ctaClickThroughRate)}
                  helperText={`${resolvedSummary.control.ctaClicks} / ${resolvedSummary.control.exposedVisitors} Control visitors`}
                  accent="blue"
                />
                <ExperimentKpiCard
                  label="Treatment CTA Click-Through Rate"
                  value={formatRate(resolvedSummary.treatment.ctaClickThroughRate)}
                  helperText={`${resolvedSummary.treatment.ctaClicks} / ${resolvedSummary.treatment.exposedVisitors} Treatment visitors`}
                  accent="purple"
                />

                <ExperimentKpiCard
                  label="Control Completed Registrations"
                  value={formatNumber(
                    resolvedSummary.control.completedRegistrations,
                  )}
                  helperText="Confirmed FastAPI signups from Control visitors"
                  accent="blue"
                />
                <ExperimentKpiCard
                  label="Treatment Completed Registrations"
                  value={formatNumber(
                    resolvedSummary.treatment.completedRegistrations,
                  )}
                  helperText="Confirmed FastAPI signups from Treatment visitors"
                  accent="purple"
                />
                <ExperimentKpiCard
                  label="Registration Conversion Rates"
                  value={`${formatRate(resolvedSummary.control.registrationConversionRate)} vs ${formatRate(resolvedSummary.treatment.registrationConversionRate)}`}
                  helperText="Control vs. Treatment completed registration rate"
                />
                <ExperimentKpiCard
                  label="Absolute Difference in CTA CTR"
                  value={formatSignedPp(resolvedSummary.absoluteCtaCtrDiffPp)}
                  helperText="Treatment CTA CTR minus Control CTA CTR (percentage points)"
                />
              </div>
            </section>

            <section
              aria-label="Conversion rate comparison charts"
              className="grid grid-cols-1 gap-6 lg:grid-cols-2"
            >
              <ConversionRateBarChart
                title="CTA Click-Through Rate"
                subtitle="Primary metric: cta_clicked per exposed visitor (%)"
                items={[
                  {
                    variant: 'control',
                    label: 'Control',
                    ratePct: resolvedSummary.control.ctaClickThroughRate,
                    conversions: resolvedSummary.control.ctaClicks,
                    exposedVisitors: resolvedSummary.control.exposedVisitors,
                  },
                  {
                    variant: 'treatment',
                    label: 'Treatment',
                    ratePct: resolvedSummary.treatment.ctaClickThroughRate,
                    conversions: resolvedSummary.treatment.ctaClicks,
                    exposedVisitors: resolvedSummary.treatment.exposedVisitors,
                  },
                ]}
              />

              <ConversionRateBarChart
                title="Registration Conversion Rate"
                subtitle="Secondary metric: signup_completed per exposed visitor (%)"
                items={[
                  {
                    variant: 'control',
                    label: 'Control',
                    ratePct: resolvedSummary.control.registrationConversionRate,
                    conversions: resolvedSummary.control.completedRegistrations,
                    exposedVisitors: resolvedSummary.control.exposedVisitors,
                  },
                  {
                    variant: 'treatment',
                    label: 'Treatment',
                    ratePct:
                      resolvedSummary.treatment.registrationConversionRate,
                    conversions:
                      resolvedSummary.treatment.completedRegistrations,
                    exposedVisitors:
                      resolvedSummary.treatment.exposedVisitors,
                  },
                ]}
              />
            </section>

            <ExperimentComparisonTable summary={resolvedSummary} />

            <section
              aria-labelledby="statistical-validity-heading"
              className="rounded-xl border border-slate-200 bg-white p-6"
            >
              <div className="flex items-start gap-3">
                <ShieldAlert
                  className="mt-0.5 h-5 w-5 shrink-0 text-slate-500"
                  aria-hidden="true"
                />
                <div className="space-y-1.5">
                  <h2
                    id="statistical-validity-heading"
                    className="font-display text-base font-semibold text-slate-900"
                  >
                    Statistical Decision &amp; Winner Status
                  </h2>
                  <p className="text-sm text-slate-700">
                    {resolvedSummary.statisticalSummary}
                  </p>
                  <p className="text-xs text-slate-500">
                    Winning variant:{' '}
                    <strong className="font-semibold text-slate-800">
                      {resolvedSummary.isStatisticallySignificant &&
                      resolvedSummary.winningVariant
                        ? resolvedSummary.winningVariant === 'control'
                          ? 'Control'
                          : 'Treatment'
                        : 'None declared (insufficient statistical evidence)'}
                    </strong>
                  </p>
                </div>
              </div>
            </section>
          </>
        ) : null}
      </div>
    </div>
  );
}
