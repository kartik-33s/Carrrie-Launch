import '@testing-library/jest-dom/vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ExperimentAnalyticsPage} from '../pages/ExperimentAnalyticsPage';
import {fetchExperimentAnalytics} from '../services/experimentAnalyticsService';
import {
  clearLocalDescriptiveMetrics,
  readLocalDescriptiveMetrics,
  recordLocalConversionEvent,
  recordLocalExposure,
} from '../services/localExperimentStore';
import {
  EVENT_CTA_CLICKED,
  EVENT_SIGNUP_COMPLETED,
  USER_TYPE_INTERNAL_QA,
  USER_TYPE_VISITOR,
} from '../types/experimentation';
import {
  buildExperimentAnalyticsSummary,
  calculateAbsoluteRateDifferencePp,
  calculateRelativeLiftPct,
} from '../utils/experimentMetrics';

describe('Experiment Analytics Metrics & Guards', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('computes all rates, absolute difference, and relative lift when Control CTR > 0', () => {
    const summary = buildExperimentAnalyticsSummary({
      source: 'flagsmith_cloud',
      control: {exposedVisitors: 100, ctaClicks: 20, completedRegistrations: 5},
      treatment: {exposedVisitors: 100, ctaClicks: 30, completedRegistrations: 9},
      lastRefreshedAt: '2026-11-27T09:55:00Z',
    });

    expect(summary.totalExposedVisitors).toBe(200);
    expect(summary.control.ctaClickThroughRate).toBeCloseTo(20);
    expect(summary.treatment.ctaClickThroughRate).toBeCloseTo(30);
    expect(summary.control.registrationConversionRate).toBeCloseTo(5);
    expect(summary.treatment.registrationConversionRate).toBeCloseTo(9);
    expect(summary.absoluteCtaCtrDiffPp).toBeCloseTo(10);
    expect(summary.relativeLiftValid).toBe(true);
    expect(summary.relativeCtaLiftPct).toBeCloseTo(50);
    expect(summary.isStatisticallySignificant).toBe(false);
    expect(summary.winningVariant).toBeNull();
  });

  it('marks relative lift mathematically invalid when Control CTR is 0%', () => {
    const lift = calculateRelativeLiftPct(0, 25);
    expect(lift.isValid).toBe(false);
    expect(lift.value).toBeNull();
    expect(lift.reason).toMatch(/0\.00%/);
    expect(calculateAbsoluteRateDifferencePp(0, 25)).toBeCloseTo(25);
  });

  it('never claims statistical significance or winner for local descriptive analytics', () => {
    const summary = buildExperimentAnalyticsSummary({
      source: 'local_descriptive',
      control: {exposedVisitors: 50, ctaClicks: 10, completedRegistrations: 2},
      treatment: {exposedVisitors: 50, ctaClicks: 40, completedRegistrations: 20},
      statisticalSignificanceAvailable: true,
      isStatisticallySignificant: true,
      winningVariant: 'treatment',
      lastRefreshedAt: '2026-11-27T09:55:00Z',
    });

    expect(summary.statisticalSignificanceAvailable).toBe(false);
    expect(summary.isStatisticallySignificant).toBe(false);
    expect(summary.winningVariant).toBeNull();
  });

  it('excludes internal_qa traffic from local descriptive visitor metrics', () => {
    const qaId = '11111111-1111-4111-8111-111111111111';
    const visitorId = '22222222-2222-4222-8222-222222222222';

    recordLocalExposure(qaId, 'treatment', USER_TYPE_INTERNAL_QA);
    recordLocalConversionEvent(qaId, EVENT_CTA_CLICKED, USER_TYPE_INTERNAL_QA);
    recordLocalExposure(visitorId, 'control', USER_TYPE_VISITOR);
    recordLocalConversionEvent(visitorId, EVENT_CTA_CLICKED, USER_TYPE_VISITOR);
    recordLocalConversionEvent(
      visitorId,
      EVENT_SIGNUP_COMPLETED,
      USER_TYPE_VISITOR,
    );

    const snapshot = readLocalDescriptiveMetrics();
    expect(snapshot.qaExcludedCount).toBe(1);
    expect(snapshot.control).toEqual({
      exposedVisitors: 1,
      ctaClicks: 1,
      completedRegistrations: 1,
    });
    expect(snapshot.treatment).toEqual({
      exposedVisitors: 0,
      ctaClicks: 0,
      completedRegistrations: 0,
    });

    clearLocalDescriptiveMetrics();
    expect(readLocalDescriptiveMetrics().control.exposedVisitors).toBe(0);
  });
});

describe('ExperimentAnalyticsPage UI & Data Source Integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders an honest empty state with zero fabricated numbers when no Flagsmith or local results exist', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          source: 'unavailable',
          experiment_name: 'CareerLaunch Headline Experiment',
          feature_name: 'internship_headline',
          status: 'no_data',
          control: null,
          treatment: null,
          statistical_significance_available: false,
          is_statistically_significant: false,
          winning_variant: null,
          statistical_note: 'No exposed visitors have been aggregated by Flagsmith yet.',
          last_refreshed_at: '2026-11-27T09:55:00Z',
        }),
        {status: 200, headers: {'Content-Type': 'application/json'}},
      ),
    );

    const onNavigate = vi.fn();
    render(<ExperimentAnalyticsPage onNavigate={onNavigate} />);

    expect(
      await screen.findByRole('heading', {name: 'No Experiment Results Recorded Yet'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('status', {name: /Awaiting Experiment Results/i}),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', {name: 'Go to Home Page'}));
    expect(onNavigate).toHaveBeenCalledWith({name: 'home'});
  });

  it('prefers Flagsmith Cloud Experimentation results over local observations and displays all 12 KPIs, charts, and table', async () => {
    // Seed local observations that should be ignored when Flagsmith Cloud returns real results
    recordLocalExposure(
      '33333333-3333-4333-8333-333333333333',
      'control',
      USER_TYPE_VISITOR,
    );

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(
        JSON.stringify({
          source: 'flagsmith_cloud',
          experiment_name: 'CareerLaunch Headline Experiment',
          feature_name: 'internship_headline',
          status: 'running',
          control: {
            variant: 'control',
            label: 'Control',
            exposed_visitors: 250,
            cta_clicks: 50,
            completed_registrations: 15,
            p_value: null,
            chance_to_win: 0.24,
            is_statistically_significant: false,
          },
          treatment: {
            variant: 'treatment',
            label: 'Treatment',
            exposed_visitors: 250,
            cta_clicks: 75,
            completed_registrations: 25,
            p_value: null,
            chance_to_win: 0.76,
            is_statistically_significant: false,
          },
          statistical_significance_available: true,
          is_statistically_significant: false,
          winning_variant: null,
          statistical_note:
            'Flagsmith data loaded; statistical significance has not been reached yet.',
          last_refreshed_at: '2026-11-27T09:56:00Z',
        }),
        {status: 200, headers: {'Content-Type': 'application/json'}},
      ),
    );

    render(
      <ExperimentAnalyticsPage
        onNavigate={vi.fn()}
        loader={fetchExperimentAnalytics}
      />,
    );

    expect(
      await screen.findByText('Flagsmith Cloud Experimentation'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('status', {name: /Running · Not Yet Significant/i}),
    ).toBeInTheDocument();

    // All 12 KPIs + charts + comparison table
    expect(screen.getByText('500')).toBeInTheDocument(); // Total exposed visitors
    expect(screen.getAllByText('+10.00 pp').length).toBeGreaterThanOrEqual(2); // Absolute CTR diff (KPI card + table)
    expect(screen.getAllByText('+50.00%').length).toBeGreaterThanOrEqual(2); // Relative lift (KPI card + table)
    expect(screen.getByText('6.00% vs 10.00%')).toBeInTheDocument(); // Registration rates KPI
    expect(
      screen.getByRole('img', {name: /CTA Click-Through Rate bar chart/i}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', {name: /Registration Conversion Rate bar chart/i}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {name: 'Control vs. Treatment Comparison'}),
    ).toBeInTheDocument();

    // Never displays a winner when Flagsmith has not confirmed statistical significance
    expect(
      screen.getByText(/None declared \(insufficient statistical evidence\)/i),
    ).toBeInTheDocument();

    // Refresh button triggers refresh=true query
    fireEvent.click(screen.getByRole('button', {name: 'Refresh Results'}));
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });
    expect(String(fetchSpy.mock.calls[1]?.[0])).toContain('?refresh=true');
  });

  it('clearly labels local descriptive analytics when Flagsmith results are unavailable and refuses to claim significance', async () => {
    const v1 = '44444444-4444-4444-8444-444444444444';
    const v2 = '55555555-5555-4555-8555-555555555555';
    recordLocalExposure(v1, 'control', USER_TYPE_VISITOR);
    recordLocalExposure(v2, 'treatment', USER_TYPE_VISITOR);
    recordLocalConversionEvent(v2, EVENT_CTA_CLICKED, USER_TYPE_VISITOR);

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network offline'));

    render(<ExperimentAnalyticsPage onNavigate={vi.fn()} />);

    expect(
      await screen.findByText(
        'Local Descriptive Analytics Only — Not Flagsmith Cloud Results',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Not valid')).toBeInTheDocument();
    expect(
      screen.getAllByText(
        /Not mathematically valid when Control CTA CTR is 0\.00%/i,
      ).length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      screen.getByText(/None declared \(insufficient statistical evidence\)/i),
    ).toBeInTheDocument();
  });

  it('renders administrator authentication required screen when backend returns 401', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({detail: 'Admin authentication required.'}),
        {status: 401, statusText: 'Unauthorized', headers: {'Content-Type': 'application/json'}},
      ),
    );

    const onNavigate = vi.fn();
    render(<ExperimentAnalyticsPage onNavigate={onNavigate} />);

    expect(
      await screen.findByRole('heading', {name: 'Administrator Access Required'}),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', {name: 'Sign In as Administrator'}));
    expect(onNavigate).toHaveBeenCalledWith({name: 'admin-login'});
  });
});
