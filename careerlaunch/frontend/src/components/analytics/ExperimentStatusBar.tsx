import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  Database,
  RefreshCw,
} from 'lucide-react';
import type {
  ExperimentDataSource,
  ExperimentStatus,
} from '../../types/experimentAnalytics';

interface ExperimentStatusBarProps {
  status: ExperimentStatus;
  source: ExperimentDataSource;
  sourceLabel: string;
  lastRefreshedAt: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
}

function formatRefreshTimestamp(isoString: string | null): string {
  if (!isoString) {
    return 'Not yet refreshed';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getStatusMeta(status: ExperimentStatus) {
  switch (status) {
    case 'significant':
      return {
        label: 'Statistically Significant Result',
        containerClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        Icon: CheckCircle2,
      };
    case 'inconclusive':
      return {
        label: 'Running · Not Yet Significant',
        containerClass: 'border-amber-200 bg-amber-50 text-amber-800',
        Icon: Activity,
      };
    case 'collecting_data':
      return {
        label: 'Collecting Data · Significance Unconfirmed',
        containerClass: 'border-blue-200 bg-blue-50 text-blue-800',
        Icon: Activity,
      };
    case 'error':
      return {
        label: 'Data Source Unavailable',
        containerClass: 'border-red-200 bg-red-50 text-red-800',
        Icon: AlertCircle,
      };
    case 'no_data':
    default:
      return {
        label: 'Awaiting Experiment Results',
        containerClass: 'border-slate-200 bg-slate-100 text-slate-700',
        Icon: Clock,
      };
  }
}

export function ExperimentStatusBar({
  status,
  source,
  sourceLabel,
  lastRefreshedAt,
  isRefreshing,
  onRefresh,
}: ExperimentStatusBarProps) {
  const statusMeta = getStatusMeta(status);
  const StatusIcon = statusMeta.Icon;

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <div
          role="status"
          aria-label={`Experiment status: ${statusMeta.label}`}
          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-semibold ${statusMeta.containerClass}`}
        >
          <StatusIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMeta.label}</span>
        </div>

        <div className="inline-flex items-center gap-1.5 text-slate-600">
          <Database className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span>
            Source:{' '}
            <strong
              className={
                source === 'flagsmith_cloud'
                  ? 'font-semibold text-blue-700'
                  : 'font-semibold text-slate-800'
              }
            >
              {sourceLabel}
            </strong>
          </span>
        </div>

        <div className="inline-flex items-center gap-1.5 text-slate-500">
          <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span>
            Last refresh:{' '}
            <time
              dateTime={lastRefreshedAt ?? undefined}
              className="font-mono font-medium tabular-nums text-slate-700"
            >
              {formatRefreshTimestamp(lastRefreshedAt)}
            </time>
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onRefresh}
        disabled={isRefreshing}
        className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <RefreshCw
          className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
          aria-hidden="true"
        />
        <span>{isRefreshing ? 'Refreshing...' : 'Refresh Results'}</span>
      </button>
    </div>
  );
}
