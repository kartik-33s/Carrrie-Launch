import type {ExperimentAnalyticsSummary} from '../../types/experimentAnalytics';

interface ExperimentComparisonTableProps {
  summary: ExperimentAnalyticsSummary;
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

export function ExperimentComparisonTable({
  summary,
}: ExperimentComparisonTableProps) {
  const {control, treatment} = summary;

  return (
    <section
      aria-labelledby="comparison-table-heading"
      className="rounded-xl border border-slate-200 bg-white"
    >
      <div className="border-b border-slate-200 px-6 py-4">
        <h2
          id="comparison-table-heading"
          className="font-display text-lg font-semibold text-slate-900"
        >
          Control vs. Treatment Comparison
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Side-by-side funnel breakdown for {summary.featureKey} ({summary.experimentName})
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
              <th className="px-6 py-3.5">Variant</th>
              <th className="px-6 py-3.5">Headline Copy</th>
              <th className="px-6 py-3.5 text-right">Exposed Visitors</th>
              <th className="px-6 py-3.5 text-right">CTA Clicks</th>
              <th className="px-6 py-3.5 text-right">CTA CTR</th>
              <th className="px-6 py-3.5 text-right">Registrations</th>
              <th className="px-6 py-3.5 text-right">Registration Rate</th>
              <th className="px-6 py-3.5 text-right">Statistical Output</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr className="transition-colors hover:bg-slate-50/70">
              <td className="px-6 py-4 font-semibold text-blue-700">Control</td>
              <td className="px-6 py-4 text-slate-700">{control.headlineCopy}</td>
              <td className="px-6 py-4 text-right font-mono tabular-nums text-slate-900">
                {control.exposedVisitors}
              </td>
              <td className="px-6 py-4 text-right font-mono tabular-nums text-slate-900">
                {control.ctaClicks}
              </td>
              <td className="px-6 py-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                {formatRate(control.ctaClickThroughRate)}
              </td>
              <td className="px-6 py-4 text-right font-mono tabular-nums text-slate-900">
                {control.completedRegistrations}
              </td>
              <td className="px-6 py-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                {formatRate(control.registrationConversionRate)}
              </td>
              <td className="px-6 py-4 text-right font-mono text-xs tabular-nums text-slate-500">
                Baseline
              </td>
            </tr>

            <tr className="transition-colors hover:bg-slate-50/70">
              <td className="px-6 py-4 font-semibold text-purple-700">Treatment</td>
              <td className="px-6 py-4 text-slate-700">{treatment.headlineCopy}</td>
              <td className="px-6 py-4 text-right font-mono tabular-nums text-slate-900">
                {treatment.exposedVisitors}
              </td>
              <td className="px-6 py-4 text-right font-mono tabular-nums text-slate-900">
                {treatment.ctaClicks}
              </td>
              <td className="px-6 py-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                {formatRate(treatment.ctaClickThroughRate)}
              </td>
              <td className="px-6 py-4 text-right font-mono tabular-nums text-slate-900">
                {treatment.completedRegistrations}
              </td>
              <td className="px-6 py-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                {formatRate(treatment.registrationConversionRate)}
              </td>
              <td className="px-6 py-4 text-right font-mono text-xs tabular-nums text-slate-600">
                {summary.statisticalSignificanceAvailable &&
                treatment.chanceToWin !== null
                  ? `${(treatment.chanceToWin * 100).toFixed(1)}% chance to win`
                  : summary.statisticalSignificanceAvailable &&
                      treatment.pValue !== null
                    ? `p = ${treatment.pValue.toFixed(4)}`
                    : 'Not computed'}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/50 px-6 py-4 text-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-6">
          <span>
            Absolute CTA CTR Difference:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {formatSignedPp(summary.absoluteCtaCtrDiffPp)}
            </strong>
          </span>
          <span>
            Relative CTA CTR Lift:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {summary.relativeLiftValid
                ? formatSignedPct(summary.relativeCtaLiftPct)
                : 'Not mathematically valid'}
            </strong>
          </span>
        </div>
        <span className="text-slate-500">{summary.relativeLiftReason}</span>
      </div>
    </section>
  );
}
