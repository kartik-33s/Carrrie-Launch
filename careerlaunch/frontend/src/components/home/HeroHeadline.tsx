import {
  FlagsmithContext,
  useExperiment,
  useFlagsmithLoading,
} from '@flagsmith/flagsmith/react';
import {useContext, useEffect, useRef} from 'react';
import {recordLocalExposure} from '../../services/localExperimentStore';
import type {VariantKey} from '../../types/experimentAnalytics';
import {
  DEFAULT_HEADLINE,
  HEADLINE_FLAG_KEY,
  TREATMENT_HEADLINE,
} from '../../types/experimentation';
import {useFlagsmithAvailability} from '../experimentation/CareerLaunchFlagsmithProvider';

interface HeroHeadlineProps {
  fallbackText?: string;
}

export function resolveExperimentHeadline(
  rawValue: unknown,
  fallbackText: string = DEFAULT_HEADLINE,
): string {
  const safeFallback =
    fallbackText.trim().toLowerCase() === 'control' || fallbackText.trim().length === 0
      ? DEFAULT_HEADLINE
      : fallbackText.trim();

  if (typeof rawValue !== 'string') {
    return safeFallback;
  }

  const trimmed = rawValue.trim();
  if (!trimmed) {
    return safeFallback;
  }

  const normalized = trimmed.toLowerCase();
  if (normalized === 'control') {
    return safeFallback;
  }
  if (normalized === 'treatment') {
    return TREATMENT_HEADLINE;
  }

  return trimmed;
}

function resolveVariantKey(
  variant: unknown,
  rawValue: unknown,
): VariantKey | null {
  if (typeof variant === 'string') {
    const normalizedVariant = variant.trim().toLowerCase();
    if (normalizedVariant === 'control' || normalizedVariant === 'treatment') {
      return normalizedVariant;
    }
  }

  if (typeof rawValue === 'string') {
    const normalizedValue = rawValue.trim().toLowerCase();
    if (
      normalizedValue === 'control' ||
      normalizedValue === DEFAULT_HEADLINE.toLowerCase()
    ) {
      return 'control';
    }
    if (
      normalizedValue === 'treatment' ||
      normalizedValue === TREATMENT_HEADLINE.toLowerCase()
    ) {
      return 'treatment';
    }
  }

  return null;
}

/**
 * Dedicated headline component wired to Flagsmith's `internship_headline`
 * experiment flag via `useExperiment`. The Flagsmith React SDK handles
 * `$flag_exposure` recording; this component renders a loading state while
 * assignment is resolving and maps variant keys/headlines safely.
 */
export function HeroHeadline({fallbackText = DEFAULT_HEADLINE}: HeroHeadlineProps) {
  const flagsmithClient = useContext(FlagsmithContext);
  const {isConfigured, visitorId, userType} = useFlagsmithAvailability();
  const loadingState = useFlagsmithLoading();
  const experiment = useExperiment(HEADLINE_FLAG_KEY);
  const recordedExposureKeyRef = useRef<string | null>(null);

  const hasError = Boolean(loadingState?.error);
  const isWaitingForAssignment =
    isConfigured &&
    Boolean(flagsmithClient) &&
    (loadingState === undefined || loadingState.isLoading);

  const resolvedVariant = resolveVariantKey(experiment?.variant, experiment?.value);
  const isEnrolled =
    experiment?.experiment !== undefined
      ? Boolean(experiment.experiment.inExperiment)
      : resolvedVariant !== null;

  useEffect(() => {
    if (
      !isConfigured ||
      isWaitingForAssignment ||
      hasError ||
      !experiment?.enabled ||
      !isEnrolled ||
      !resolvedVariant
    ) {
      return;
    }

    const exposureKey = `${visitorId}:${resolvedVariant}`;
    if (recordedExposureKeyRef.current !== exposureKey) {
      recordedExposureKeyRef.current = exposureKey;
      recordLocalExposure(visitorId, resolvedVariant, userType);
    }
  }, [
    isConfigured,
    isWaitingForAssignment,
    hasError,
    experiment?.enabled,
    isEnrolled,
    resolvedVariant,
    visitorId,
    userType,
  ]);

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

  const resolvedValue =
    !hasError && experiment && experiment.enabled
      ? resolveExperimentHeadline(experiment.value, fallbackText)
      : resolveExperimentHeadline(undefined, fallbackText);

  return (
    <h1 className="font-display text-4xl font-bold tracking-tight text-slate-900 text-balance sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]">
      {resolvedValue}
    </h1>
  );
}
