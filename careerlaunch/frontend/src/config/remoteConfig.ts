import {
  DEFAULT_CAREERLAUNCH_CONFIG,
  type CareerLaunchRemoteConfig,
} from '../types/experimentation';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Parses and validates the `careerlaunch_config` Flagsmith remote configuration.
 * - Falls back field-by-field to `DEFAULT_CAREERLAUNCH_CONFIG` when values are missing,
 *   disabled, malformed JSON, or invalid types.
 * - Intentionally ignores any `internship_headline` key so experiment variants stay
 *   isolated in the `internship_headline` experiment flag.
 */
export function parseCareerLaunchConfig(
  rawValue: unknown,
  isEnabled = true,
): CareerLaunchRemoteConfig {
  if (!isEnabled || rawValue === null || rawValue === undefined || rawValue === '') {
    return {...DEFAULT_CAREERLAUNCH_CONFIG};
  }

  let parsed: unknown = rawValue;
  if (typeof rawValue === 'string') {
    const trimmed = rawValue.trim();
    if (!trimmed) {
      return {...DEFAULT_CAREERLAUNCH_CONFIG};
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return {...DEFAULT_CAREERLAUNCH_CONFIG};
    }
  }

  if (!isPlainObject(parsed)) {
    return {...DEFAULT_CAREERLAUNCH_CONFIG};
  }

  const perPageRaw = parsed.internships_per_page;
  const internshipsPerPage =
    typeof perPageRaw === 'number' &&
    Number.isInteger(perPageRaw) &&
    perPageRaw >= 1 &&
    perPageRaw <= 100
      ? perPageRaw
      : DEFAULT_CAREERLAUNCH_CONFIG.internships_per_page;

  const showFeaturedRaw = parsed.show_featured_section;
  const showFeaturedSection =
    typeof showFeaturedRaw === 'boolean'
      ? showFeaturedRaw
      : DEFAULT_CAREERLAUNCH_CONFIG.show_featured_section;

  const supportEmailRaw = parsed.support_email;
  const trimmedEmail =
    typeof supportEmailRaw === 'string' ? supportEmailRaw.trim() : '';
  const supportEmail =
    trimmedEmail.length > 0 && EMAIL_PATTERN.test(trimmedEmail)
      ? trimmedEmail
      : DEFAULT_CAREERLAUNCH_CONFIG.support_email;

  return {
    internships_per_page: internshipsPerPage,
    show_featured_section: showFeaturedSection,
    support_email: supportEmail,
  };
}
