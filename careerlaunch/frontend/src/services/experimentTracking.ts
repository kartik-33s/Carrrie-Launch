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

export interface ExperimentTracker {
  trackCtaClicked: () => Promise<boolean>;
  trackSignupCompleted: (registrationKey: string | number) => Promise<boolean>;
  flushEvents: () => Promise<void>;
}

/**
 * Coordinates Flagsmith experimentation event tracking and flushing for a
 * single persistent anonymous visitor UUID identity.
 */
export function createExperimentTracker(
  client: IFlagsmith<ExperimentFlagMap> | null,
  visitorId: string,
  onError?: (error: unknown) => void,
  userType?: VisitorUserType,
): ExperimentTracker {
  const sentEvents = new Set<string>();
  let ctaInFlight = false;
  const signupInFlight = new Set<string>();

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

    if (sentEvents.has(dedupeKey)) {
      return false;
    }

    try {
      sentEvents.add(dedupeKey);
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
      );
      return true;
    } catch (error) {
      sentEvents.delete(dedupeKey);
      onError?.(error);
      return false;
    }
  };

  return {
    async trackCtaClicked(): Promise<boolean> {
      const dedupeKey = `${visitorId}:${EVENT_CTA_CLICKED}`;
      if (ctaInFlight || sentEvents.has(dedupeKey)) {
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
      if (signupInFlight.has(dedupeKey) || sentEvents.has(dedupeKey)) {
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
