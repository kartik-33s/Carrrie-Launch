import type {
  LocalExperimentStoreData,
  VariantKey,
  VariantRawCounts,
} from '../types/experimentAnalytics';
import {
  EVENT_CTA_CLICKED,
  EVENT_SIGNUP_COMPLETED,
  USER_TYPE_INTERNAL_QA,
  USER_TYPE_VISITOR,
  type VisitorUserType,
} from '../types/experimentation';
import {isValidUuid} from './visitorIdentity';

export const LOCAL_EXPERIMENT_STORE_KEY = 'careerlaunch_local_experiment_observations';

const EMPTY_STORE: LocalExperimentStoreData = {
  exposures: [],
  conversions: [],
};

function readStore(storage?: Storage | null): LocalExperimentStoreData {
  const targetStorage =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;

  if (!targetStorage) {
    return {exposures: [], conversions: []};
  }

  try {
    const raw = targetStorage.getItem(LOCAL_EXPERIMENT_STORE_KEY);
    if (!raw) {
      return {exposures: [], conversions: []};
    }
    const parsed = JSON.parse(raw) as Partial<LocalExperimentStoreData>;
    return {
      exposures: Array.isArray(parsed.exposures) ? parsed.exposures : [],
      conversions: Array.isArray(parsed.conversions) ? parsed.conversions : [],
    };
  } catch {
    return {exposures: [], conversions: []};
  }
}

function writeStore(data: LocalExperimentStoreData, storage?: Storage | null): void {
  const targetStorage =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;

  if (!targetStorage) {
    return;
  }

  try {
    targetStorage.setItem(LOCAL_EXPERIMENT_STORE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or security restrictions.
  }
}

/**
 * Records a real observed Flagsmith variant exposure for the current browser session.
 * Never fabricates exposures; deduplicated per visitor UUID + variant.
 */
export function recordLocalExposure(
  visitorId: string,
  variant: VariantKey,
  userType: VisitorUserType = USER_TYPE_VISITOR,
  storage?: Storage | null,
): void {
  if (!isValidUuid(visitorId)) {
    return;
  }

  const store = readStore(storage);
  const alreadyRecorded = store.exposures.some(
    (entry) => entry.visitorId === visitorId && entry.variant === variant,
  );
  if (alreadyRecorded) {
    return;
  }

  store.exposures.push({
    visitorId,
    variant,
    userType,
    recordedAt: new Date().toISOString(),
  });
  writeStore(store, storage);
}

/**
 * Records a real observed conversion event (`cta_clicked` or `signup_completed`)
 * after Flagsmith event tracking succeeds.
 */
export function recordLocalConversionEvent(
  visitorId: string,
  event: typeof EVENT_CTA_CLICKED | typeof EVENT_SIGNUP_COMPLETED,
  userType: VisitorUserType = USER_TYPE_VISITOR,
  storage?: Storage | null,
): void {
  if (!isValidUuid(visitorId)) {
    return;
  }

  const store = readStore(storage);
  const alreadyRecorded = store.conversions.some(
    (entry) => entry.visitorId === visitorId && entry.event === event,
  );
  if (alreadyRecorded) {
    return;
  }

  store.conversions.push({
    visitorId,
    event,
    userType,
    recordedAt: new Date().toISOString(),
  });
  writeStore(store, storage);
}

export interface LocalDescriptiveSnapshot {
  control: VariantRawCounts;
  treatment: VariantRawCounts;
  qaExcludedCount: number;
  lastRecordedAt: string | null;
}

/**
 * Aggregates real observed local browser interactions (excluding `internal_qa` traffic)
 * strictly for descriptive visibility when Flagsmith Cloud results are not yet available.
 */
export function readLocalDescriptiveMetrics(
  storage?: Storage | null,
): LocalDescriptiveSnapshot {
  const store = readStore(storage);

  const qaVisitorIds = new Set<string>();
  const controlVisitors = new Set<string>();
  const treatmentVisitors = new Set<string>();
  let latestTimestamp: string | null = null;

  const updateLatest = (ts: string) => {
    if (!latestTimestamp || ts > latestTimestamp) {
      latestTimestamp = ts;
    }
  };

  for (const exposure of store.exposures) {
    if (exposure.userType === USER_TYPE_INTERNAL_QA) {
      qaVisitorIds.add(exposure.visitorId);
      continue;
    }
    if (exposure.variant === 'control') {
      controlVisitors.add(exposure.visitorId);
      updateLatest(exposure.recordedAt);
    } else if (exposure.variant === 'treatment') {
      treatmentVisitors.add(exposure.visitorId);
      updateLatest(exposure.recordedAt);
    }
  }

  const ctaVisitors = new Set<string>();
  const signupVisitors = new Set<string>();

  for (const conversion of store.conversions) {
    if (conversion.userType === USER_TYPE_INTERNAL_QA) {
      qaVisitorIds.add(conversion.visitorId);
      continue;
    }
    if (conversion.event === EVENT_CTA_CLICKED) {
      ctaVisitors.add(conversion.visitorId);
      updateLatest(conversion.recordedAt);
    } else if (conversion.event === EVENT_SIGNUP_COMPLETED) {
      signupVisitors.add(conversion.visitorId);
      updateLatest(conversion.recordedAt);
    }
  }

  const countIntersection = (exposed: Set<string>, converted: Set<string>): number => {
    let total = 0;
    for (const id of exposed) {
      if (converted.has(id)) {
        total += 1;
      }
    }
    return total;
  };

  return {
    control: {
      exposedVisitors: controlVisitors.size,
      ctaClicks: countIntersection(controlVisitors, ctaVisitors),
      completedRegistrations: countIntersection(controlVisitors, signupVisitors),
    },
    treatment: {
      exposedVisitors: treatmentVisitors.size,
      ctaClicks: countIntersection(treatmentVisitors, ctaVisitors),
      completedRegistrations: countIntersection(treatmentVisitors, signupVisitors),
    },
    qaExcludedCount: qaVisitorIds.size,
    lastRecordedAt: latestTimestamp,
  };
}

export function clearLocalDescriptiveMetrics(storage?: Storage | null): void {
  writeStore(EMPTY_STORE, storage);
}
