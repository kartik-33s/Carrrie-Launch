interface ExperimentKpiCardProps {
  label: string;
  value: string;
  helperText?: string;
  accent?: 'neutral' | 'blue' | 'purple';
  testId?: string;
}

export function ExperimentKpiCard({
  label,
  value,
  helperText,
  accent = 'neutral',
  testId,
}: ExperimentKpiCardProps) {
  const accentTextClass =
    accent === 'blue'
      ? 'text-blue-700'
      : accent === 'purple'
        ? 'text-purple-700'
        : 'text-slate-900';

  return (
    <div
      data-testid={testId}
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <p className="text-xs font-medium text-slate-600">{label}</p>
      <p
        className={`mt-2.5 font-display text-2xl font-bold tracking-tight tabular-nums ${accentTextClass}`}
      >
        {value}
      </p>
      {helperText ? (
        <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
