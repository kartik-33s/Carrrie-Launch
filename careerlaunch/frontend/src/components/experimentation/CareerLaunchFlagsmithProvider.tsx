import flagsmith, {createFlagsmithInstance} from '@flagsmith/flagsmith';
import {FlagsmithProvider} from '@flagsmith/flagsmith/react';
import type {IFlagsmith} from '@flagsmith/flagsmith/types';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from 'react';
import {
  createFlagsmithInitOptions,
  getFlagsmithEnvironmentId,
} from '../../config/flagsmith';
import {
  createExperimentTracker,
  type ExperimentTracker,
} from '../../services/experimentTracking';
import {getOrCreateVisitorId} from '../../services/visitorIdentity';
import {getVisitorTraits} from '../../services/visitorTraits';
import {
  USER_TYPE_INTERNAL_QA,
  USER_TYPE_VISITOR,
  type ExperimentFlagMap,
  type FlagsmithAvailabilityState,
  type VisitorTraits,
} from '../../types/experimentation';

const FlagsmithAvailabilityContext = createContext<FlagsmithAvailabilityState>({
  isConfigured: true,
  visitorId: '',
  userType: USER_TYPE_VISITOR,
  isInternalQa: false,
});

const NOOP_TRACKER: ExperimentTracker = {
  async trackCtaClicked() {
    return false;
  },
  async trackSignupCompleted() {
    return false;
  },
  async flushEvents() {},
};

const ExperimentTrackerContext = createContext<ExperimentTracker>(NOOP_TRACKER);

export function useFlagsmithAvailability(): FlagsmithAvailabilityState {
  return useContext(FlagsmithAvailabilityContext);
}

export function useExperimentTracker(): ExperimentTracker {
  return useContext(ExperimentTrackerContext);
}

interface CareerLaunchFlagsmithProviderProps {
  children: ReactNode;
  environmentId?: string;
  flagsmithClient?: IFlagsmith<ExperimentFlagMap>;
  traits?: VisitorTraits;
  onTrackingError?: (error: unknown) => void;
}

export function CareerLaunchFlagsmithProvider({
  children,
  environmentId,
  flagsmithClient,
  traits,
  onTrackingError,
}: CareerLaunchFlagsmithProviderProps) {
  const resolvedEnvironmentId = (environmentId ?? getFlagsmithEnvironmentId()).trim();
  const visitorId = useMemo(() => getOrCreateVisitorId(), []);
  const detectedTraits = useMemo(() => getVisitorTraits(), []);
  const resolvedTraits = traits ?? detectedTraits;
  const userType = resolvedTraits.user_type;
  const isInternalQa = userType === USER_TYPE_INTERNAL_QA;
  const isConfigured = resolvedEnvironmentId.length > 0;

  const fallbackClient = useMemo(
    () =>
      !isConfigured && !flagsmithClient
        ? (createFlagsmithInstance() as unknown as IFlagsmith<ExperimentFlagMap>)
        : null,
    [isConfigured, flagsmithClient],
  );

  const resolvedClient = (flagsmithClient ??
    fallbackClient ??
    (flagsmith as unknown as IFlagsmith<ExperimentFlagMap>));

  const availabilityValue = useMemo<FlagsmithAvailabilityState>(
    () => ({
      isConfigured,
      visitorId,
      userType,
      isInternalQa,
    }),
    [isConfigured, visitorId, userType, isInternalQa],
  );

  const tracker = useMemo<ExperimentTracker>(
    () =>
      isConfigured
        ? createExperimentTracker(resolvedClient, visitorId, onTrackingError, userType)
        : NOOP_TRACKER,
    [isConfigured, resolvedClient, visitorId, onTrackingError, userType],
  );

  useEffect(() => {
    if (!isConfigured || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void tracker.flushEvents();
      }
    };

    const handlePageHide = () => {
      void tracker.flushEvents();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      void tracker.flushEvents();
    };
  }, [isConfigured, tracker]);

  if (!isConfigured) {
    const canHydrateServerState =
      typeof (resolvedClient as unknown as {setState?: unknown}).setState === 'function';

    return (
      <FlagsmithAvailabilityContext.Provider value={availabilityValue}>
        <ExperimentTrackerContext.Provider value={tracker}>
          <FlagsmithProvider
            flagsmith={resolvedClient as unknown as IFlagsmith}
            {...(canHydrateServerState
              ? {
                  serverState: {
                    api: 'https://edge.api.flagsmith.com/api/v1/',
                    flags: {},
                  },
                }
              : {})}
          >
            {children}
          </FlagsmithProvider>
        </ExperimentTrackerContext.Provider>
      </FlagsmithAvailabilityContext.Provider>
    );
  }

  const options = createFlagsmithInitOptions(
    resolvedEnvironmentId,
    visitorId,
    resolvedTraits,
  );

  return (
    <FlagsmithAvailabilityContext.Provider value={availabilityValue}>
      <ExperimentTrackerContext.Provider value={tracker}>
        <FlagsmithProvider
          flagsmith={resolvedClient as unknown as IFlagsmith}
          options={options as unknown as Parameters<typeof FlagsmithProvider>[0]['options']}
        >
          {children}
        </FlagsmithProvider>
      </ExperimentTrackerContext.Provider>
    </FlagsmithAvailabilityContext.Provider>
  );
}
