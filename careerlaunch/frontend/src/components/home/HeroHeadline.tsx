import {
  FlagsmithContext,
  useExperiment,
  useFlagsmithLoading,
} from '@flagsmith/flagsmith/react';
import {useContext} from 'react';
import {
  DEFAULT_HEADLINE,
  HEADLINE_FLAG_KEY,
} from '../../types/experimentation';
import {useFlagsmithAvailability} from '../experimentation/CareerLaunchFlagsmithProvider';

interface HeroHeadlineProps {
  fallbackText?: string;
}

/**
 * Dedicated headline component wired to Flagsmith's `internship_headline`
 * experiment flag via `useExperiment`. Renders a loading state while
 * assignment is resolving and falls back safely when unavailable.
 */
export function HeroHeadline({fallbackText = DEFAULT_HEADLINE}: HeroHeadlineProps) {
  const flagsmithClient = useContext(FlagsmithContext);
  const {isConfigured} = useFlagsmithAvailability();
  const loadingState = useFlagsmithLoading();
  const experiment = useExperiment(HEADLINE_FLAG_KEY);

  const isWaitingForAssignment =
    isConfigured &&
    Boolean(flagsmithClient) &&
    (loadingState === undefined || loadingState.isLoading);

  if (isWaitingForAssignment) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Loading internship headline"
        className="space-y-3 py-1"
      >
        <div className="h-10 w-11/12 max-w-lg rounded-lg bg-slate-200/80 sm:h-12" />
        <div className="h-10 w-7/12 max-w-xs rounded-lg bg-slate-200/70 sm:h-12" />
      </div>
    );
  }

  const hasError = Boolean(loadingState?.error);
  const resolvedValue =
    !hasError &&
    experiment &&
    experiment.enabled &&
    typeof experiment.value === 'string' &&
    experiment.value.trim().length > 0
      ? experiment.value.trim()
      : fallbackText;

  return (
    <h1 className="font-display text-4xl font-bold tracking-tight text-slate-900 text-balance sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]">
      {resolvedValue}
    </h1>
  );
}
