import flagsmith from '@flagsmith/flagsmith';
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
import type {
  ExperimentFlagMap,
  FlagsmithAvailabilityState,
} from '../../types/experimentation';

const FlagsmithAvailabilityContext = createContext<FlagsmithAvailabilityState>({
  isConfigured: true,
  visitorId: '',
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
  onTrackingError?: (error: unknown) => void;
}

export function CareerLaunchFlagsmithProvider({
  children,
  environmentId,
  flagsmithClient,
  onTrackingError,
}: CareerLaunchFlagsmithProviderProps) {
  const resolvedEnvironmentId = (environmentId ?? getFlagsmithEnvironmentId()).trim();
  const visitorId = useMemo(() => getOrCreateVisitorId(), []);
  const isConfigured = resolvedEnvironmentId.length > 0;
  const resolvedClient = (flagsmithClient ??
    (flagsmith as unknown as IFlagsmith<ExperimentFlagMap>));

  const availabilityValue = useMemo<FlagsmithAvailabilityState>(
    () => ({
      isConfigured,
      visitorId,
    }),
    [isConfigured, visitorId],
  );

  const tracker = useMemo<ExperimentTracker>(
    () =>
      isConfigured
        ? createExperimentTracker(resolvedClient, visitorId, onTrackingError)
        : NOOP_TRACKER,
    [isConfigured, resolvedClient, visitorId, onTrackingError],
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
    return (
      <FlagsmithAvailabilityContext.Provider value={availabilityValue}>
        <ExperimentTrackerContext.Provider value={tracker}>
          {children}
        </ExperimentTrackerContext.Provider>
      </FlagsmithAvailabilityContext.Provider>
    );
  }

  const options = createFlagsmithInitOptions(resolvedEnvironmentId, visitorId);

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
