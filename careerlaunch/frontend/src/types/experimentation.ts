export const HEADLINE_FLAG_KEY = 'internship_headline' as const;
export const DEFAULT_HEADLINE = 'Find Your Next Internship' as const;
export const TREATMENT_HEADLINE = 'Launch Your Career with the Right Internship' as const;

export const EVENT_CTA_CLICKED = 'cta_clicked' as const;
export const EVENT_SIGNUP_COMPLETED = 'signup_completed' as const;

export const QA_SEGMENT_NAME = 'internal_qa' as const;
export const USER_TYPE_TRAIT_KEY = 'user_type' as const;
export const USER_TYPE_INTERNAL_QA = 'internal_qa' as const;
export const USER_TYPE_VISITOR = 'visitor' as const;

export type VisitorUserType =
  | typeof USER_TYPE_INTERNAL_QA
  | typeof USER_TYPE_VISITOR;

export interface VisitorTraits {
  [USER_TYPE_TRAIT_KEY]: VisitorUserType;
}

export const REMOTE_CONFIG_FLAG_KEY = 'careerlaunch_config' as const;

export interface CareerLaunchRemoteConfig {
  internships_per_page: number;
  show_featured_section: boolean;
  support_email: string;
}

export const DEFAULT_CAREERLAUNCH_CONFIG: CareerLaunchRemoteConfig = {
  internships_per_page: 9,
  show_featured_section: true,
  support_email: 'support@example.com',
};

export interface ExperimentFlagMap {
  [HEADLINE_FLAG_KEY]: string;
  [REMOTE_CONFIG_FLAG_KEY]: string | CareerLaunchRemoteConfig;
}

export type ExperimentMetricEvent =
  | typeof EVENT_CTA_CLICKED
  | typeof EVENT_SIGNUP_COMPLETED;

export interface FlagsmithAvailabilityState {
  isConfigured: boolean;
  visitorId: string;
  userType: VisitorUserType;
  isInternalQa: boolean;
}
