import flagsmith from '@flagsmith/flagsmith';
import {FlagsmithContext, FlagsmithProvider} from '@flagsmith/flagsmith/react';
import type {IFlagsmith} from '@flagsmith/flagsmith/types';
import {createContext, useCallback, useContext, useMemo, type ReactNode} from 'react';
import {
  createFlagsmithInitOptions,
  getFlagsmithEnvironmentId,
} from '../../config/flagsmith';
import {getOrCreateVisitorId} from '../../services/visitorIdentity';
import type {
  ExperimentFlagMap,
  ExperimentMetricEvent,
  FlagsmithAvailabilityState,
} from '../../types/experimentation';

const FlagsmithAvailabilityContext = createContext<FlagsmithAvailabilityState>({
  isConfigured: true,
  visitorId: '',
});

export function useFlagsmithAvailability(): FlagsmithAvailabilityState {
  return useContext(FlagsmithAvailabilityContext);
}

export function useSafeTrackEvent() {
  const client = useContext(FlagsmithContext);

  return useCallback(
    (event: ExperimentMetricEvent, metadata?: Record<string, unknown>) => {
      if (client && client.eventsEnabled) {
        client.trackEvent(event, metadata ? {metadata} : undefined);
      }
    },
    [client],
  );
}

interface CareerLaunchFlagsmithProviderProps {
  children: ReactNode;
  environmentId?: string;
  flagsmithClient?: IFlagsmith<ExperimentFlagMap>;
}

export function CareerLaunchFlagsmithProvider({
  children,
  environmentId,
  flagsmithClient,
}: CareerLaunchFlagsmithProviderProps) {
  const resolvedEnvironmentId = (environmentId ?? getFlagsmithEnvironmentId()).trim();
  const visitorId = useMemo(() => getOrCreateVisitorId(), []);
  const resolvedClient = (flagsmithClient ??
    (flagsmith as unknown as IFlagsmith<ExperimentFlagMap>));

  const availabilityValue = useMemo<FlagsmithAvailabilityState>(
    () => ({
      isConfigured: resolvedEnvironmentId.length > 0,
      visitorId,
    }),
    [resolvedEnvironmentId, visitorId],
  );

  if (!resolvedEnvironmentId) {
    return (
      <FlagsmithAvailabilityContext.Provider value={availabilityValue}>
        {children}
      </FlagsmithAvailabilityContext.Provider>
    );
  }

  const options = createFlagsmithInitOptions(resolvedEnvironmentId, visitorId);

  return (
    <FlagsmithAvailabilityContext.Provider value={availabilityValue}>
      <FlagsmithProvider
        flagsmith={resolvedClient as unknown as IFlagsmith}
        options={options as unknown as Parameters<typeof FlagsmithProvider>[0]['options']}
      >
        {children}
      </FlagsmithProvider>
    </FlagsmithAvailabilityContext.Provider>
  );
}
