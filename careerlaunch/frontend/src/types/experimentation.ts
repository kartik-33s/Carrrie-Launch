export const HEADLINE_FLAG_KEY = 'internship_headline' as const;
export const DEFAULT_HEADLINE = 'Find Your Next Internship' as const;

export const EVENT_CTA_CLICKED = 'cta_clicked' as const;
export const EVENT_SIGNUP_COMPLETED = 'signup_completed' as const;

export interface ExperimentFlagMap {
  [HEADLINE_FLAG_KEY]: string;
}

export type ExperimentMetricEvent =
  | typeof EVENT_CTA_CLICKED
  | typeof EVENT_SIGNUP_COMPLETED;

export interface FlagsmithAvailabilityState {
  isConfigured: boolean;
  visitorId: string;
}
