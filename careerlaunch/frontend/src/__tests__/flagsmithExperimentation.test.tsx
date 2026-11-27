import '@testing-library/jest-dom/vitest';
import {FlagSource} from '@flagsmith/flagsmith';
import type {
  IFlags,
  IFlagsmith,
  IInitConfig,
  LoadingState,
} from '@flagsmith/flagsmith/types';
import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {CareerLaunchFlagsmithProvider} from '../components/experimentation/CareerLaunchFlagsmithProvider';
import {HeroCta} from '../components/home/HeroCta';
import {HeroHeadline} from '../components/home/HeroHeadline';
import {VISITOR_ID_STORAGE_KEY, isValidUuid} from '../services/visitorIdentity';
import {
  DEFAULT_HEADLINE,
  EVENT_CTA_CLICKED,
  HEADLINE_FLAG_KEY,
  type ExperimentFlagMap,
} from '../types/experimentation';

function createMockFlagsmithClient(initialLoadingState?: LoadingState) {
  let flags: IFlags<keyof ExperimentFlagMap> = {} as IFlags<keyof ExperimentFlagMap>;
  let loadingState: LoadingState | undefined = initialLoadingState;
  let capturedConfig: IInitConfig<keyof ExperimentFlagMap, string> | null = null;

  const client: Partial<IFlagsmith<ExperimentFlagMap>> & {
    log?: (...args: unknown[]) => void;
    setMockResponse: (
      nextFlags: IFlags<keyof ExperimentFlagMap>,
      nextLoadingState: LoadingState,
    ) => void;
    getCapturedInitConfig: () => IInitConfig<keyof ExperimentFlagMap, string> | null;
  } = {
    eventsEnabled: true,
    initialised: false,
    get loadingState() {
      return loadingState;
    },
    init: vi.fn(async (config: IInitConfig<keyof ExperimentFlagMap, string>) => {
      capturedConfig = config;
      client.initialised = true;
    }),
    log: vi.fn(),
    getAllFlags: vi.fn(() => flags),
    hasFeature: vi.fn((key: keyof ExperimentFlagMap) => Boolean(flags[key]?.enabled)),
    getValue: vi.fn(
      ((key: keyof ExperimentFlagMap) =>
        (flags[key]?.value ?? null) as ExperimentFlagMap[typeof key] | null) as IFlagsmith<ExperimentFlagMap>['getValue'],
    ),
    getContext: vi.fn(() => ({
      environment: {apiKey: capturedConfig?.environmentID ?? 'test-env-key'},
      identity: capturedConfig?.identity
        ? {identifier: capturedConfig.identity, traits: {}}
        : undefined,
    })),
    getExperimentFlag: vi.fn((key: string) => flags[key as keyof ExperimentFlagMap] ?? null),
    trackEvent: vi.fn(),
    setMockResponse(nextFlags, nextLoadingState) {
      flags = nextFlags;
      loadingState = nextLoadingState;
      client._triggerLoadingState?.();
      client._trigger?.();
    },
    getCapturedInitConfig() {
      return capturedConfig;
    },
  };

  return client as unknown as IFlagsmith<ExperimentFlagMap> & {
    setMockResponse: (
      nextFlags: IFlags<keyof ExperimentFlagMap>,
      nextLoadingState: LoadingState,
    ) => void;
    getCapturedInitConfig: () => IInitConfig<keyof ExperimentFlagMap, string> | null;
  };
}

describe('Flagsmith Experimentation Integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('identifies the visitor with a persistent anonymous UUID and enables events before requesting flags', () => {
    const mockClient = createMockFlagsmithClient({
      error: null,
      isFetching: true,
      isLoading: true,
      source: FlagSource.NONE,
    });

    render(
      <CareerLaunchFlagsmithProvider
        environmentId="dev-env-client-key"
        flagsmithClient={mockClient}
      >
        <HeroHeadline />
      </CareerLaunchFlagsmithProvider>,
    );

    const initConfig = mockClient.getCapturedInitConfig();
    expect(mockClient.init).toHaveBeenCalledTimes(1);
    expect(initConfig?.environmentID).toBe('dev-env-client-key');
    expect(initConfig?.enableEvents).toBe(true);
    expect(isValidUuid(initConfig?.identity)).toBe(true);
    expect(window.localStorage.getItem(VISITOR_ID_STORAGE_KEY)).toBe(initConfig?.identity);
  });

  it('shows a loading state until experiment assignment is available, then renders control variant', () => {
    const mockClient = createMockFlagsmithClient({
      error: null,
      isFetching: true,
      isLoading: true,
      source: FlagSource.NONE,
    });

    render(
      <CareerLaunchFlagsmithProvider
        environmentId="dev-env-client-key"
        flagsmithClient={mockClient}
      >
        <HeroHeadline />
      </CareerLaunchFlagsmithProvider>,
    );

    expect(
      screen.getByRole('status', {name: /loading internship headline/i}),
    ).toBeInTheDocument();

    act(() => {
      mockClient.setMockResponse(
        {
          [HEADLINE_FLAG_KEY]: {
            enabled: true,
            value: 'Find Your Next Internship',
            variant: 'control',
            experiment: {
              id: 1,
              name: 'CareerLaunch Headline Experiment',
              inExperiment: true,
            },
          },
        },
        {
          error: null,
          isFetching: false,
          isLoading: false,
          source: FlagSource.SERVER,
        },
      );
    });

    expect(
      screen.getByRole('heading', {level: 1, name: 'Find Your Next Internship'}),
    ).toBeInTheDocument();
  });

  it('renders the treatment variant returned by useExperiment', () => {
    const mockClient = createMockFlagsmithClient({
      error: null,
      isFetching: true,
      isLoading: true,
      source: FlagSource.NONE,
    });

    render(
      <CareerLaunchFlagsmithProvider
        environmentId="dev-env-client-key"
        flagsmithClient={mockClient}
      >
        <HeroHeadline />
      </CareerLaunchFlagsmithProvider>,
    );

    act(() => {
      mockClient.setMockResponse(
        {
          [HEADLINE_FLAG_KEY]: {
            enabled: true,
            value: 'Launch Your Career with the Right Internship',
            variant: 'treatment',
            experiment: {
              id: 1,
              name: 'CareerLaunch Headline Experiment',
              inExperiment: true,
            },
          },
        },
        {
          error: null,
          isFetching: false,
          isLoading: false,
          source: FlagSource.SERVER,
        },
      );
    });

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Launch Your Career with the Right Internship',
      }),
    ).toBeInTheDocument();
  });

  it('falls back safely when Flagsmith fails to load', () => {
    const mockClient = createMockFlagsmithClient({
      error: null,
      isFetching: true,
      isLoading: true,
      source: FlagSource.NONE,
    });

    render(
      <CareerLaunchFlagsmithProvider
        environmentId="dev-env-client-key"
        flagsmithClient={mockClient}
      >
        <HeroHeadline />
      </CareerLaunchFlagsmithProvider>,
    );

    act(() => {
      mockClient.setMockResponse({} as IFlags<keyof ExperimentFlagMap>, {
        error: new Error('Flagsmith network timeout'),
        isFetching: false,
        isLoading: false,
        source: FlagSource.NONE,
      });
    });

    expect(
      screen.getByRole('heading', {level: 1, name: DEFAULT_HEADLINE}),
    ).toBeInTheDocument();
  });

  it('falls back safely without initializing Flagsmith when environment key is missing', () => {
    const mockClient = createMockFlagsmithClient();

    render(
      <CareerLaunchFlagsmithProvider environmentId="" flagsmithClient={mockClient}>
        <HeroHeadline />
      </CareerLaunchFlagsmithProvider>,
    );

    expect(mockClient.init).not.toHaveBeenCalled();
    expect(
      screen.getByRole('heading', {level: 1, name: DEFAULT_HEADLINE}),
    ).toBeInTheDocument();
  });

  it('keeps the HeroCta label unchanged and tracks cta_clicked on click', () => {
    const mockClient = createMockFlagsmithClient({
      error: null,
      isFetching: false,
      isLoading: false,
      source: FlagSource.SERVER,
    });
    const onNavigate = vi.fn();

    render(
      <CareerLaunchFlagsmithProvider
        environmentId="dev-env-client-key"
        flagsmithClient={mockClient}
      >
        <HeroCta onClick={onNavigate} />
      </CareerLaunchFlagsmithProvider>,
    );

    const button = screen.getByRole('button', {name: 'Explore Internships'});
    fireEvent.click(button);

    expect(mockClient.trackEvent).toHaveBeenCalledWith(EVENT_CTA_CLICKED, undefined);
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });
});
