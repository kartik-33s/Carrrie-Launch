export interface ConversionChartBarItem {
  variant: 'control' | 'treatment';
  label: string;
  ratePct: number | null;
  conversions: number;
  exposedVisitors: number;
}

interface ConversionRateBarChartProps {
  title: string;
  subtitle: string;
  items: [ConversionChartBarItem, ConversionChartBarItem];
}

function formatRateLabel(rate: number | null): string {
  if (rate === null) {
    return '—';
  }
  return `${rate.toFixed(2)}%`;
}

export function ConversionRateBarChart({
  title,
  subtitle,
  items,
}: ConversionRateBarChartProps) {
  const validRates = items
    .map((item) => item.ratePct)
    .filter((value): value is number => value !== null && Number.isFinite(value));
  const rawMax = validRates.length > 0 ? Math.max(...validRates) : 0;
  const scaleMax =
    rawMax <= 0
      ? 100
      : rawMax <= 10
        ? 10
        : rawMax <= 25
          ? 25
          : rawMax <= 50
            ? 50
            : 100;

  const ticks = [0, scaleMax * 0.25, scaleMax * 0.5, scaleMax * 0.75, scaleMax];

  const chartWidth = 360;
  const chartHeight = 190;
  const padLeft = 44;
  const padRight = 20;
  const padTop = 18;
  const padBottom = 34;
  const plotWidth = chartWidth - padLeft - padRight;
  const plotHeight = chartHeight - padTop - padBottom;
  const barWidth = 64;

  const ariaSummary = items
    .map(
      (item) =>
        `${item.label}: ${formatRateLabel(item.ratePct)} (${item.conversions} of ${item.exposedVisitors} exposed visitors)`,
    )
    .join('; ');

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-col gap-1">
        <h3 className="font-display text-base font-semibold text-slate-900">
          {title}
        </h3>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>

      <div className="mt-5">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          role="img"
          aria-label={`${title} bar chart: ${ariaSummary}`}
          className="h-52 w-full overflow-visible"
        >
          {ticks.map((tick) => {
            const ratio = tick / scaleMax;
            const y = padTop + plotHeight - ratio * plotHeight;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  x2={chartWidth - padRight}
                  y1={y}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-400 font-mono text-[10px]"
                >
                  {Number.isInteger(tick) ? `${tick}%` : `${tick.toFixed(1)}%`}
                </text>
              </g>
            );
          })}

          {items.map((item, index) => {
            const slotWidth = plotWidth / items.length;
            const x = padLeft + index * slotWidth + (slotWidth - barWidth) / 2;
            const clampedRate =
              item.ratePct === null
                ? 0
                : Math.max(0, Math.min(item.ratePct, scaleMax));
            const height = (clampedRate / scaleMax) * plotHeight;
            const y = padTop + plotHeight - height;
            const barFill = item.variant === 'control' ? '#2563EB' : '#7C3AED';

            return (
              <g key={item.variant}>
                <rect
                  x={x}
                  y={padTop}
                  width={barWidth}
                  height={plotHeight}
                  rx="6"
                  fill="#F8FAFC"
                />
                {height > 0 ? (
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={height}
                    rx="6"
                    fill={barFill}
                  />
                ) : null}
                <text
                  x={x + barWidth / 2}
                  y={Math.max(12, y - 6)}
                  textAnchor="middle"
                  className="fill-slate-900 font-mono text-[11px] font-semibold"
                >
                  {formatRateLabel(item.ratePct)}
                </text>
                <text
                  x={x + barWidth / 2}
                  y={chartHeight - 10}
                  textAnchor="middle"
                  className="fill-slate-700 text-[12px] font-medium"
                >
                  {item.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-xs">
        {items.map((item) => (
          <div key={item.variant} className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-slate-600">
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-xs ${
                  item.variant === 'control' ? 'bg-blue-600' : 'bg-purple-600'
                }`}
              />
              <span className="font-medium text-slate-800">{item.label}</span>
            </span>
            <span className="font-mono tabular-nums text-slate-600">
              {item.conversions} / {item.exposedVisitors}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
