import '@testing-library/jest-dom/vitest';
import {FlagSource} from '@flagsmith/flagsmith';
import type {
  IFlags,
  IFlagsmith,
  IInitConfig,
  LoadingState,
} from '@flagsmith/flagsmith/types';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
  CareerLaunchFlagsmithProvider,
  useExperimentTracker,
} from '../components/experimentation/CareerLaunchFlagsmithProvider';
import {HeroCta} from '../components/home/HeroCta';
import {HeroHeadline} from '../components/home/HeroHeadline';
import {SAMPLE_INTERNSHIPS} from '../data/sampleInternships';
import {StudentRegistrationPage} from '../pages/StudentRegistrationPage';
import {VISITOR_ID_STORAGE_KEY, isValidUuid} from '../services/visitorIdentity';
import {
  DEFAULT_HEADLINE,
  EVENT_CTA_CLICKED,
  EVENT_SIGNUP_COMPLETED,
  HEADLINE_FLAG_KEY,
  type ExperimentFlagMap,
} from '../types/experimentation';

function createMockFlagsmithClient(initialLoadingState?: LoadingState) {
  let flags: Partial<IFlags<keyof ExperimentFlagMap>> = {};
  let loadingState: LoadingState | undefined = initialLoadingState;
  let capturedConfig: IInitConfig<keyof ExperimentFlagMap, string> | null = null;

  const client: Partial<IFlagsmith<ExperimentFlagMap>> & {
    log?: (...args: unknown[]) => void;
    setMockResponse: (
      nextFlags: Partial<IFlags<keyof ExperimentFlagMap>>,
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
    setState: vi.fn(),
    log: vi.fn(),
    getAllFlags: vi.fn(() => flags as IFlags<keyof ExperimentFlagMap>),
    hasFeature: vi.fn((key: keyof ExperimentFlagMap) => Boolean(flags[key]?.enabled)),
    getValue: vi.fn(
      (key: keyof ExperimentFlagMap) => flags[key]?.value ?? null,
    ) as unknown as IFlagsmith<ExperimentFlagMap>['getValue'],
    getContext: vi.fn(() => ({
      environment: {apiKey: capturedConfig?.environmentID ?? 'test-env-key'},
      identity: capturedConfig?.identity
        ? {identifier: capturedConfig.identity, traits: {}}
        : undefined,
    })),
    getExperimentFlag: vi.fn((key: string) => flags[key as keyof ExperimentFlagMap] ?? null),
    trackEvent: vi.fn(),
    flushEvents: vi.fn(async () => {}),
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
      nextFlags: Partial<IFlags<keyof ExperimentFlagMap>>,
      nextLoadingState: LoadingState,
    ) => void;
    getCapturedInitConfig: () => IInitConfig<keyof ExperimentFlagMap, string> | null;
  };
}

function RegistrationHarness({
  onSuccess,
}: {
  onSuccess: (reg: unknown) => void;
}) {
  const {trackSignupCompleted} = useExperimentTracker();

  return (
    <StudentRegistrationPage
      internships={SAMPLE_INTERNSHIPS}
      onSubmitRegistration={(reg) => {
        void trackSignupCompleted(reg.id);
        onSuccess(reg);
      }}
      onNavigate={vi.fn()}
    />
  );
}

function fillValidRegistrationForm() {
  fireEvent.change(screen.getByLabelText('Full Name'), {
    target: {value: 'Aarav Mehta'},
  });
  fireEvent.change(screen.getByLabelText('Email Address'), {
    target: {value: 'aarav@college.edu'},
  });
  fireEvent.change(screen.getByLabelText('College / University'), {
    target: {value: 'National Institute of Technology'},
  });
  fireEvent.change(screen.getByLabelText('Course / Major'), {
    target: {value: 'B.Tech Computer Science'},
  });
  fireEvent.click(screen.getByRole('button', {name: '+ React'}));
}

describe('Flagsmith Experimentation Integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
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

  it('renders treatment variant and avoids duplicate exposure recording on React re-renders', () => {
    const mockClient = createMockFlagsmithClient({
      error: null,
      isFetching: true,
      isLoading: true,
      source: FlagSource.NONE,
    });

    const {rerender} = render(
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

    expect(mockClient.getExperimentFlag).toHaveBeenCalledTimes(1);

    rerender(
      <CareerLaunchFlagsmithProvider
        environmentId="dev-env-client-key"
        flagsmithClient={mockClient}
      >
        <HeroHeadline fallbackText="Different Fallback Prop" />
      </CareerLaunchFlagsmithProvider>,
    );

    expect(mockClient.getExperimentFlag).toHaveBeenCalledTimes(1);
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

  it('tracks cta_clicked once with anonymous UUID and flushes even if clicked repeatedly', async () => {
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
    fireEvent.click(button);

    await waitFor(() => {
      expect(mockClient.flushEvents).toHaveBeenCalledTimes(1);
    });

    const visitorUuid = window.localStorage.getItem(VISITOR_ID_STORAGE_KEY);
    expect(mockClient.trackEvent).toHaveBeenCalledTimes(1);
    expect(mockClient.trackEvent).toHaveBeenCalledWith(EVENT_CTA_CLICKED, {
      identifier: visitorUuid,
      traits: {user_type: 'visitor'},
    });
    expect(onNavigate).toHaveBeenCalledTimes(2);
  });

  it('records signup_completed with anonymous UUID only after FastAPI confirms registration', async () => {
    const mockClient = createMockFlagsmithClient({
      error: null,
      isFetching: false,
      isLoading: false,
      source: FlagSource.SERVER,
    });
    const onSuccess = vi.fn();

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          id: 99,
          user_id: 12,
          internship_id: null,
          experiment_identity: 'ignored-by-test',
          created_at: '2026-11-27T09:45:00Z',
          user: {
            id: 12,
            full_name: 'Aarav Mehta',
            email: 'aarav@college.edu',
            college: 'National Institute of Technology',
            course: 'B.Tech Computer Science',
            graduation_year: 2027,
            skills: ['React'],
            created_at: '2026-11-27T09:45:00Z',
          },
          internship: null,
        }),
        {status: 201, headers: {'Content-Type': 'application/json'}},
      ),
    );

    render(
      <CareerLaunchFlagsmithProvider
        environmentId="dev-env-client-key"
        flagsmithClient={mockClient}
      >
        <RegistrationHarness onSuccess={onSuccess} />
      </CareerLaunchFlagsmithProvider>,
    );

    fillValidRegistrationForm();
    fireEvent.click(screen.getByRole('button', {name: 'Submit Registration'}));

    const visitorUuid = window.localStorage.getItem(VISITOR_ID_STORAGE_KEY);

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    const requestBody = JSON.parse(
      (fetchSpy.mock.calls[0]?.[1] as RequestInit).body as string,
    );
    expect(requestBody.experiment_identity).toBe(visitorUuid);
    expect(requestBody.experiment_identity).not.toBe('aarav@college.edu');

    expect(mockClient.trackEvent).toHaveBeenCalledTimes(1);
    expect(mockClient.trackEvent).toHaveBeenCalledWith(EVENT_SIGNUP_COMPLETED, {
      identifier: visitorUuid,
      traits: {user_type: 'visitor'},
      metadata: {registration_id: '99'},
    });
    expect(mockClient.flushEvents).toHaveBeenCalledTimes(1);
  });

  it('does not record signup_completed when FastAPI registration fails', async () => {
    const mockClient = createMockFlagsmithClient({
      error: null,
      isFetching: false,
      isLoading: false,
      source: FlagSource.SERVER,
    });
    const onSuccess = vi.fn();

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          detail: 'A student registration with this email address already exists.',
        }),
        {status: 409, headers: {'Content-Type': 'application/json'}},
      ),
    );

    render(
      <CareerLaunchFlagsmithProvider
        environmentId="dev-env-client-key"
        flagsmithClient={mockClient}
      >
        <RegistrationHarness onSuccess={onSuccess} />
      </CareerLaunchFlagsmithProvider>,
    );

    fillValidRegistrationForm();
    fireEvent.click(screen.getByRole('button', {name: 'Submit Registration'}));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /already exists/i,
      );
    });

    expect(onSuccess).not.toHaveBeenCalled();
    expect(mockClient.trackEvent).not.toHaveBeenCalled();
    expect(mockClient.flushEvents).not.toHaveBeenCalled();
  });

  it('maps literal Flagsmith control value "control" to "Find Your Next Internship" and never displays "control"', () => {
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
            value: 'control',
            variant: 'control',
            experiment: {
              id: 308028,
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
      screen.getByRole('heading', {level: 1, name: DEFAULT_HEADLINE}),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^control$/i)).not.toBeInTheDocument();
  });

  it('maps "treatment" key to "Launch Your Career with the Right Internship" and prevents duplicate cta_clicked across remounts/reloads', async () => {
    const firstClient = createMockFlagsmithClient({
      error: null,
      isFetching: false,
      isLoading: false,
      source: FlagSource.SERVER,
    });
    const onNavigate = vi.fn();

    const {unmount} = render(
      <CareerLaunchFlagsmithProvider
        environmentId="dev-env-client-key"
        flagsmithClient={firstClient}
      >
        <HeroHeadline />
        <HeroCta onClick={onNavigate} />
      </CareerLaunchFlagsmithProvider>,
    );

    act(() => {
      firstClient.setMockResponse(
        {
          [HEADLINE_FLAG_KEY]: {
            enabled: true,
            value: 'treatment',
            variant: 'treatment',
            experiment: {
              id: 308028,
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

    const firstVisitorId = window.localStorage.getItem(VISITOR_ID_STORAGE_KEY);
    expect(isValidUuid(firstVisitorId)).toBe(true);

    fireEvent.click(screen.getByRole('button', {name: 'Explore Internships'}));
    await waitFor(() => {
      expect(firstClient.trackEvent).toHaveBeenCalledTimes(1);
    });

    unmount();

    // Simulate reload with a fresh Flagsmith client and mounted provider
    const secondClient = createMockFlagsmithClient({
      error: null,
      isFetching: false,
      isLoading: false,
      source: FlagSource.SERVER,
    });

    render(
      <CareerLaunchFlagsmithProvider
        environmentId="dev-env-client-key"
        flagsmithClient={secondClient}
      >
        <HeroCta onClick={onNavigate} />
      </CareerLaunchFlagsmithProvider>,
    );

    expect(secondClient.getCapturedInitConfig()?.identity).toBe(firstVisitorId);

    fireEvent.click(screen.getByRole('button', {name: 'Explore Internships'}));
    await waitFor(() => {
      expect(onNavigate).toHaveBeenCalledTimes(2);
    });
    expect(secondClient.trackEvent).not.toHaveBeenCalled();
  });
});
