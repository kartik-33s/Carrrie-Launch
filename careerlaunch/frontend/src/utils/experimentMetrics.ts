/**
 * Primary metric:
 * Unique exposed visitors who clicked CTA / Unique exposed visitors × 100
 */
export function calculatePrimaryConversionRate(
  exposedVisitorIds: Iterable<string>,
  ctaClickedVisitorIds: Iterable<string>,
): number {
  const exposedSet = new Set(exposedVisitorIds);
  if (exposedSet.size === 0) {
    return 0;
  }

  const clickedSet = new Set(ctaClickedVisitorIds);
  let uniqueExposedClickers = 0;
  for (const visitorId of exposedSet) {
    if (clickedSet.has(visitorId)) {
      uniqueExposedClickers += 1;
    }
  }

  return (uniqueExposedClickers / exposedSet.size) * 100;
}

/**
 * Secondary metric:
 * Unique exposed visitors with successful registration / Unique exposed visitors × 100
 */
export function calculateSecondaryConversionRate(
  exposedVisitorIds: Iterable<string>,
  signupCompletedVisitorIds: Iterable<string>,
): number {
  const exposedSet = new Set(exposedVisitorIds);
  if (exposedSet.size === 0) {
    return 0;
  }

  const signupSet = new Set(signupCompletedVisitorIds);
  let uniqueExposedSignups = 0;
  for (const visitorId of exposedSet) {
    if (signupSet.has(visitorId)) {
      uniqueExposedSignups += 1;
    }
  }

  return (uniqueExposedSignups / exposedSet.size) * 100;
}
