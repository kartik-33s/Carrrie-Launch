import type {IFlagsmith} from '@flagsmith/flagsmith/types';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {
  SENT_EVENTS_STORAGE_KEY,
  createExperimentTracker,
} from '../services/experimentTracking';
import {
  EVENT_CTA_CLICKED,
  EVENT_SIGNUP_COMPLETED,
  type ExperimentFlagMap,
} from '../types/experimentation';
import {
  calculatePrimaryConversionRate,
  calculateSecondaryConversionRate,
} from '../utils/experimentMetrics';

function createMockTrackerClient(overrides?: Partial<IFlagsmith<ExperimentFlagMap>>) {
  return {
    eventsEnabled: true,
    trackEvent: vi.fn(),
    flushEvents: vi.fn(async () => {}),
    ...overrides,
  } as unknown as IFlagsmith<ExperimentFlagMap>;
}

describe('experimentTracking', () => {
  const visitorUuid = '550e8400-e29b-41d4-a716-446655440000';

  beforeEach(() => {
    window.localStorage.clear();
  });

  it('records cta_clicked once with anonymous UUID identity and flushes buffered events', async () => {
    const client = createMockTrackerClient();
    const tracker = createExperimentTracker(client, visitorUuid);

    const first = await tracker.trackCtaClicked();
    const second = await tracker.trackCtaClicked();

    expect(first).toBe(true);
    expect(second).toBe(false);
    expect(client.trackEvent).toHaveBeenCalledTimes(1);
    expect(client.trackEvent).toHaveBeenCalledWith(EVENT_CTA_CLICKED, {
      identifier: visitorUuid,
    });
    expect(client.flushEvents).toHaveBeenCalledTimes(1);
  });

  it('persists cta_clicked deduplication across simulated page reloads for the same visitor UUID', async () => {
    const firstClient = createMockTrackerClient();
    const firstSessionTracker = createExperimentTracker(firstClient, visitorUuid);
    expect(await firstSessionTracker.trackCtaClicked()).toBe(true);

    // Simulate reload: brand-new Flagsmith client and tracker instance reading same localStorage
    const reloadedClient = createMockTrackerClient();
    const reloadedTracker = createExperimentTracker(reloadedClient, visitorUuid);
    expect(await reloadedTracker.trackCtaClicked()).toBe(false);
    expect(reloadedClient.trackEvent).not.toHaveBeenCalled();

    const stored = JSON.parse(
      window.localStorage.getItem(SENT_EVENTS_STORAGE_KEY) ?? '[]',
    );
    expect(stored).toContain(`${visitorUuid}:${EVENT_CTA_CLICKED}`);
  });

  it('records signup_completed once per confirmed registration using the same anonymous UUID and allows distinct registrations', async () => {
    const client = createMockTrackerClient();
    const tracker = createExperimentTracker(client, visitorUuid);

    const first = await tracker.trackSignupCompleted(42);
    const duplicate = await tracker.trackSignupCompleted(42);

    // Simulate reload: same registration stays blocked, different registration succeeds
    const reloadedClient = createMockTrackerClient();
    const reloadedTracker = createExperimentTracker(reloadedClient, visitorUuid);
    const duplicateAfterReload = await reloadedTracker.trackSignupCompleted(42);
    const differentRegistration = await reloadedTracker.trackSignupCompleted(43);

    expect(first).toBe(true);
    expect(duplicate).toBe(false);
    expect(duplicateAfterReload).toBe(false);
    expect(differentRegistration).toBe(true);

    expect(client.trackEvent).toHaveBeenCalledTimes(1);
    expect(client.trackEvent).toHaveBeenCalledWith(EVENT_SIGNUP_COMPLETED, {
      identifier: visitorUuid,
      metadata: {registration_id: '42'},
    });
    expect(reloadedClient.trackEvent).toHaveBeenCalledTimes(1);
    expect(reloadedClient.trackEvent).toHaveBeenCalledWith(EVENT_SIGNUP_COMPLETED, {
      identifier: visitorUuid,
      metadata: {registration_id: '43'},
    });
    expect(client.flushEvents).toHaveBeenCalledTimes(1);
    expect(reloadedClient.flushEvents).toHaveBeenCalledTimes(1);
  });

  it('refuses to track events if identity is an email instead of a valid UUID', async () => {
    const client = createMockTrackerClient();
    const tracker = createExperimentTracker(client, 'student@college.edu');

    const ctaSent = await tracker.trackCtaClicked();
    const signupSent = await tracker.trackSignupCompleted(10);

    expect(ctaSent).toBe(false);
    expect(signupSent).toBe(false);
    expect(client.trackEvent).not.toHaveBeenCalled();
  });

  it('attaches user_type trait when provided so internal QA traffic stays distinguishable', async () => {
    const client = createMockTrackerClient();
    const tracker = createExperimentTracker(
      client,
      visitorUuid,
      undefined,
      'internal_qa',
    );

    await tracker.trackCtaClicked();

    expect(client.trackEvent).toHaveBeenCalledWith(EVENT_CTA_CLICKED, {
      identifier: visitorUuid,
      traits: {user_type: 'internal_qa'},
    });
  });

  it('handles trackEvent and flushEvents errors gracefully without persisting failed deduplication', async () => {
    const onError = vi.fn();
    const client = createMockTrackerClient({
      trackEvent: vi.fn(() => {
        throw new Error('Event pipeline failure');
      }),
      flushEvents: vi.fn(async () => {
        throw new Error('Flush failure');
      }),
    });
    const tracker = createExperimentTracker(client, visitorUuid, onError);

    const result = await tracker.trackCtaClicked();
    await tracker.flushEvents();

    expect(result).toBe(false);
    expect(onError).toHaveBeenCalledTimes(2);
    expect(window.localStorage.getItem(SENT_EVENTS_STORAGE_KEY)).toBe('[]');
  });
});

describe('experimentMetrics', () => {
  it('calculates primary CTR metric using unique exposed visitors who clicked CTA', () => {
    const exposed = ['u1', 'u2', 'u3', 'u4', 'u1'];
    const clicked = ['u1', 'u1', 'u3', 'unexposed-user'];

    expect(calculatePrimaryConversionRate(exposed, clicked)).toBeCloseTo(50);
  });

  it('calculates secondary registration conversion rate using unique exposed visitors', () => {
    const exposed = ['u1', 'u2', 'u3', 'u4'];
    const signups = ['u2', 'u2', 'unexposed-user'];

    expect(calculateSecondaryConversionRate(exposed, signups)).toBeCloseTo(25);
  });

  it('returns 0 when there are no exposed visitors', () => {
    expect(calculatePrimaryConversionRate([], ['u1'])).toBe(0);
    expect(calculateSecondaryConversionRate([], ['u1'])).toBe(0);
  });
});
