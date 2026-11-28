import type {IFlagsmith} from '@flagsmith/flagsmith/types';
import {
  EVENT_CTA_CLICKED,
  EVENT_SIGNUP_COMPLETED,
  USER_TYPE_TRAIT_KEY,
  USER_TYPE_VISITOR,
  type ExperimentFlagMap,
  type ExperimentMetricEvent,
  type VisitorUserType,
} from '../types/experimentation';
import {recordLocalConversionEvent} from './localExperimentStore';
import {isValidUuid} from './visitorIdentity';

export const SENT_EVENTS_STORAGE_KEY = 'careerlaunch_sent_experiment_events';
const MAX_STORED_DEDUPE_KEYS = 200;

export interface ExperimentTracker {
  trackCtaClicked: () => Promise<boolean>;
  trackSignupCompleted: (registrationKey: string | number) => Promise<boolean>;
  flushEvents: () => Promise<void>;
}

function resolveDefaultStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readPersistedKeys(storage: Storage | null): string[] {
  if (!storage) {
    return [];
  }
  try {
    const raw = storage.getItem(SENT_EVENTS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0);
  } catch {
    return [];
  }
}

function writePersistedKeys(storage: Storage | null, keys: string[]): void {
  if (!storage) {
    return;
  }
  try {
    const bounded = keys.slice(-MAX_STORED_DEDUPE_KEYS);
    storage.setItem(SENT_EVENTS_STORAGE_KEY, JSON.stringify(bounded));
  } catch {
    // Ignore storage quota or restricted-context failures.
  }
}

/**
 * Coordinates Flagsmith experimentation event tracking and flushing for a
 * single persistent anonymous visitor UUID identity, persisting deduplication
 * keys across component remounts and page reloads.
 */
export function createExperimentTracker(
  client: IFlagsmith<ExperimentFlagMap> | null,
  visitorId: string,
  onError?: (error: unknown) => void,
  userType?: VisitorUserType,
  storage?: Storage | null,
): ExperimentTracker {
  const targetStorage = storage !== undefined ? storage : resolveDefaultStorage();
  const sentEvents = new Set<string>(readPersistedKeys(targetStorage));
  let ctaInFlight = false;
  const signupInFlight = new Set<string>();

  const hasRecorded = (dedupeKey: string): boolean => {
    if (sentEvents.has(dedupeKey)) {
      return true;
    }
    const persisted = readPersistedKeys(targetStorage);
    if (persisted.includes(dedupeKey)) {
      sentEvents.add(dedupeKey);
      return true;
    }
    return false;
  };

  const persistRecorded = (dedupeKey: string): void => {
    sentEvents.add(dedupeKey);
    const existing = readPersistedKeys(targetStorage);
    if (!existing.includes(dedupeKey)) {
      writePersistedKeys(targetStorage, [...existing, dedupeKey]);
    }
  };

  const rollbackRecorded = (dedupeKey: string): void => {
    sentEvents.delete(dedupeKey);
    const existing = readPersistedKeys(targetStorage);
    if (existing.includes(dedupeKey)) {
      writePersistedKeys(
        targetStorage,
        existing.filter((item) => item !== dedupeKey),
      );
    }
  };

  const flushEvents = async (): Promise<void> => {
    if (!client || !client.eventsEnabled) {
      return;
    }
    try {
      await client.flushEvents();
    } catch (error) {
      onError?.(error);
    }
  };

  const trackUniqueEvent = async (
    event: ExperimentMetricEvent,
    dedupeKey: string,
    metadata?: Record<string, unknown>,
  ): Promise<boolean> => {
    if (!client || !client.eventsEnabled || !isValidUuid(visitorId)) {
      return false;
    }

    if (hasRecorded(dedupeKey)) {
      return false;
    }

    try {
      persistRecorded(dedupeKey);
      client.trackEvent(event, {
        identifier: visitorId,
        ...(userType ? {traits: {[USER_TYPE_TRAIT_KEY]: userType}} : {}),
        ...(metadata ? {metadata} : {}),
      });
      await flushEvents();
      recordLocalConversionEvent(
        visitorId,
        event,
        userType ?? USER_TYPE_VISITOR,
        targetStorage,
      );
      return true;
    } catch (error) {
      rollbackRecorded(dedupeKey);
      onError?.(error);
      return false;
    }
  };

  return {
    async trackCtaClicked(): Promise<boolean> {
      const dedupeKey = `${visitorId}:${EVENT_CTA_CLICKED}`;
      if (ctaInFlight || hasRecorded(dedupeKey)) {
        return false;
      }

      ctaInFlight = true;
      try {
        return await trackUniqueEvent(EVENT_CTA_CLICKED, dedupeKey);
      } finally {
        ctaInFlight = false;
      }
    },

    async trackSignupCompleted(registrationKey: string | number): Promise<boolean> {
      const normalizedKey = String(registrationKey).trim();
      if (!normalizedKey) {
        return false;
      }

      const dedupeKey = `${visitorId}:${EVENT_SIGNUP_COMPLETED}:${normalizedKey}`;
      if (signupInFlight.has(dedupeKey) || hasRecorded(dedupeKey)) {
        return false;
      }

      signupInFlight.add(dedupeKey);
      try {
        return await trackUniqueEvent(EVENT_SIGNUP_COMPLETED, dedupeKey, {
          registration_id: normalizedKey,
        });
      } finally {
        signupInFlight.delete(dedupeKey);
      }
    },

    flushEvents,
  };
}
