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
import {Footer} from '../components/layout/Footer';
import {parseCareerLaunchConfig} from '../config/remoteConfig';
import {SAMPLE_INTERNSHIPS} from '../data/sampleInternships';
import {SAMPLE_REGISTRATIONS} from '../data/sampleRegistrations';
import {AdminDashboardPage} from '../pages/AdminDashboardPage';
import {HomePage} from '../pages/HomePage';
import {InternshipsPage} from '../pages/InternshipsPage';
import {
  QA_SESSION_STORAGE_KEY,
  detectInternalQaUser,
  getVisitorTraits,
} from '../services/visitorTraits';
import {
  DEFAULT_CAREERLAUNCH_CONFIG,
  EVENT_CTA_CLICKED,
  HEADLINE_FLAG_KEY,
  REMOTE_CONFIG_FLAG_KEY,
  USER_TYPE_INTERNAL_QA,
  USER_TYPE_VISITOR,
  type ExperimentFlagMap,
} from '../types/experimentation';

function createMockFlagsmithClient(
  initialFlags?: Partial<IFlags<keyof ExperimentFlagMap>>,
) {
  let flags: Partial<IFlags<keyof ExperimentFlagMap>> = initialFlags ?? {};
  let loadingState: LoadingState = {
    error: null,
    isFetching: false,
    isLoading: false,
    source: FlagSource.SERVER,
  };
  let capturedConfig: IInitConfig<keyof ExperimentFlagMap, string> | null = null;

  const client: Partial<IFlagsmith<ExperimentFlagMap>> & {
    log?: (...args: unknown[]) => void;
    setMockFlags: (nextFlags: Partial<IFlags<keyof ExperimentFlagMap>>) => void;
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
      environment: {apiKey: capturedConfig?.environmentID ?? 'dev-env-key'},
      identity: capturedConfig?.identity
        ? {
            identifier: capturedConfig.identity,
            traits: capturedConfig.traits ?? {},
          }
        : undefined,
    })) as unknown as IFlagsmith<ExperimentFlagMap>['getContext'],
    getExperimentFlag: vi.fn((key: string) => flags[key as keyof ExperimentFlagMap] ?? null),
    trackEvent: vi.fn(),
    flushEvents: vi.fn(async () => {}),
    setMockFlags(nextFlags) {
      flags = nextFlags;
      loadingState = {
        error: null,
        isFetching: false,
        isLoading: false,
        source: FlagSource.SERVER,
      };
      client._triggerLoadingState?.();
      client._trigger?.();
    },
    getCapturedInitConfig() {
      return capturedConfig;
    },
  };

  return client as unknown as IFlagsmith<ExperimentFlagMap> & {
    setMockFlags: (nextFlags: Partial<IFlags<keyof ExperimentFlagMap>>) => void;
    getCapturedInitConfig: () => IInitConfig<keyof ExperimentFlagMap, string> | null;
  };
}

describe('Flagsmith Segments (internal_qa)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('recognizes internal QA users in Development via env var or dev query param', () => {
    expect(
      detectInternalQaUser({
        isDev: true,
        envQaMode: 'true',
        search: '',
        storage: window.sessionStorage,
      }),
    ).toBe(true);

    expect(
      getVisitorTraits({
        isDev: true,
        envQaMode: 'false',
        search: '?user_type=internal_qa',
        storage: window.sessionStorage,
      }),
    ).toEqual({user_type: USER_TYPE_INTERNAL_QA});

    expect(window.sessionStorage.getItem(QA_SESSION_STORAGE_KEY)).toBe('true');

    // Clearing via ?qa=false returns the session to normal visitor
    expect(
      getVisitorTraits({
        isDev: true,
        envQaMode: 'false',
        search: '?qa=false',
        storage: window.sessionStorage,
      }),
    ).toEqual({user_type: USER_TYPE_VISITOR});
  });

  it('never recognizes client-controlled internal_qa traits in Production', () => {
    expect(
      detectInternalQaUser({
        isDev: false,
        envQaMode: 'true',
        search: '?user_type=internal_qa&qa=true',
        storage: window.sessionStorage,
      }),
    ).toBe(false);

    expect(
      getVisitorTraits({
        isDev: false,
        envQaMode: 'true',
        search: '?user_type=internal_qa',
        storage: window.sessionStorage,
      }),
    ).toEqual({user_type: USER_TYPE_VISITOR});
  });

  it('identifies QA vs normal visitor traits on Flagsmith init and keeps QA event traffic distinguishable', async () => {
    const qaClient = createMockFlagsmithClient();
    const visitorClient = createMockFlagsmithClient();

    render(
      <CareerLaunchFlagsmithProvider
        environmentId="dev-env-client-key"
        flagsmithClient={qaClient}
        traits={{user_type: USER_TYPE_INTERNAL_QA}}
      >
        <HomePage internships={SAMPLE_INTERNSHIPS} onNavigate={vi.fn()} />
      </CareerLaunchFlagsmithProvider>,
    );

    expect(qaClient.getCapturedInitConfig()?.traits).toEqual({
      user_type: USER_TYPE_INTERNAL_QA,
    });

    fireEvent.click(screen.getByRole('button', {name: 'Explore Internships'}));
    expect(qaClient.trackEvent).toHaveBeenCalledWith(EVENT_CTA_CLICKED, {
      identifier: qaClient.getCapturedInitConfig()?.identity,
      traits: {user_type: USER_TYPE_INTERNAL_QA},
    });

    cleanup();
    window.localStorage.clear();

    render(
      <CareerLaunchFlagsmithProvider
        environmentId="dev-env-client-key"
        flagsmithClient={visitorClient}
        traits={{user_type: USER_TYPE_VISITOR}}
      >
        <HomePage internships={SAMPLE_INTERNSHIPS} onNavigate={vi.fn()} />
      </CareerLaunchFlagsmithProvider>,
    );

    expect(visitorClient.getCapturedInitConfig()?.traits).toEqual({
      user_type: USER_TYPE_VISITOR,
    });

    fireEvent.click(screen.getByRole('button', {name: 'Explore Internships'}));
    expect(visitorClient.trackEvent).toHaveBeenCalledWith(EVENT_CTA_CLICKED, {
      identifier: visitorClient.getCapturedInitConfig()?.identity,
      traits: {user_type: USER_TYPE_VISITOR},
    });
  });

  it('does not gate AdminDashboardPage access on client-controlled user_type traits', () => {
    render(
      <AdminDashboardPage
        internships={SAMPLE_INTERNSHIPS}
        registrations={SAMPLE_REGISTRATIONS}
        onNavigate={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('heading', {level: 1, name: 'Admin Dashboard'}),
    ).toBeInTheDocument();
  });
});

describe('Flagsmith Remote Config (careerlaunch_config)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('parses valid JSON remote config and ignores any internship_headline property', () => {
    const parsed = parseCareerLaunchConfig(
      JSON.stringify({
        internships_per_page: 6,
        show_featured_section: false,
        support_email: 'careers@university.edu',
        internship_headline: 'Should Not Leak Into Config',
      }),
      true,
    );

    expect(parsed).toEqual({
      internships_per_page: 6,
      show_featured_section: false,
      support_email: 'careers@university.edu',
    });
    expect('internship_headline' in parsed).toBe(false);
  });

  it('returns safe defaults when remote config is missing, disabled, malformed, or invalid', () => {
    expect(parseCareerLaunchConfig(undefined, false)).toEqual(DEFAULT_CAREERLAUNCH_CONFIG);
    expect(parseCareerLaunchConfig(null, true)).toEqual(DEFAULT_CAREERLAUNCH_CONFIG);
    expect(parseCareerLaunchConfig('{not-valid-json', true)).toEqual(
      DEFAULT_CAREERLAUNCH_CONFIG,
    );
    expect(
      parseCareerLaunchConfig(
        JSON.stringify({
          internships_per_page: -5,
          show_featured_section: 'yes',
          support_email: 'not-an-email',
        }),
        true,
      ),
    ).toEqual(DEFAULT_CAREERLAUNCH_CONFIG);
  });

  it('toggles FeaturedInternshipsSection on HomePage based on show_featured_section', () => {
    const mockClient = createMockFlagsmithClient({
      [HEADLINE_FLAG_KEY]: {
        enabled: true,
        value: 'Find Your Next Internship',
      },
      [REMOTE_CONFIG_FLAG_KEY]: {
        enabled: true,
        value: JSON.stringify({
          internships_per_page: 9,
          show_featured_section: false,
          support_email: 'support@example.com',
        }),
      },
    });

    render(
      <CareerLaunchFlagsmithProvider
        environmentId="dev-env-client-key"
        flagsmithClient={mockClient}
      >
        <HomePage internships={SAMPLE_INTERNSHIPS} onNavigate={vi.fn()} />
      </CareerLaunchFlagsmithProvider>,
    );

    expect(
      screen.queryByRole('heading', {name: 'Featured Internships'}),
    ).not.toBeInTheDocument();

    act(() => {
      mockClient.setMockFlags({
        [HEADLINE_FLAG_KEY]: {
          enabled: true,
          value: 'Find Your Next Internship',
        },
        [REMOTE_CONFIG_FLAG_KEY]: {
          enabled: true,
          value: JSON.stringify({
            internships_per_page: 9,
            show_featured_section: true,
            support_email: 'support@example.com',
          }),
        },
      });
    });

    expect(
      screen.getByRole('heading', {name: 'Featured Internships'}),
    ).toBeInTheDocument();
  });

  it('paginates InternshipsPage by internships_per_page and renders support_email in listing and Footer', () => {
    const mockClient = createMockFlagsmithClient({
      [REMOTE_CONFIG_FLAG_KEY]: {
        enabled: true,
        value: JSON.stringify({
          internships_per_page: 3,
          show_featured_section: true,
          support_email: 'helpdesk@careerlaunch.dev',
        }),
      },
    });

    render(
      <CareerLaunchFlagsmithProvider
        environmentId="dev-env-client-key"
        flagsmithClient={mockClient}
      >
        <InternshipsPage internships={SAMPLE_INTERNSHIPS} onNavigate={vi.fn()} />
        <Footer onNavigate={vi.fn()} />
      </CareerLaunchFlagsmithProvider>,
    );

    // 8 sample internships at 3 per page -> 3 items on page 1, 3 total pages
    expect(screen.getAllByRole('button', {name: 'Apply Now'})).toHaveLength(3);
    expect(
      screen.getByText(/Showing 3 of 8 matching roles · Page 1 of 3/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', {name: 'Next'}));
    expect(
      screen.getByText(/Showing 3 of 8 matching roles · Page 2 of 3/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', {name: '3'}));
    expect(screen.getAllByRole('button', {name: 'Apply Now'})).toHaveLength(2);
    expect(
      screen.getByText(/Showing 2 of 8 matching roles · Page 3 of 3/i),
    ).toBeInTheDocument();

    const mailLinks = screen.getAllByRole('link', {
      name: 'helpdesk@careerlaunch.dev',
    });
    expect(mailLinks).toHaveLength(2);
    expect(mailLinks[0]).toHaveAttribute('href', 'mailto:helpdesk@careerlaunch.dev');
  });

  it('renders HomePage and InternshipsPage with safe defaults when Flagsmith is unconfigured', () => {
    render(
      <CareerLaunchFlagsmithProvider environmentId="">
        <HomePage internships={SAMPLE_INTERNSHIPS} onNavigate={vi.fn()} />
        <InternshipsPage internships={SAMPLE_INTERNSHIPS} onNavigate={vi.fn()} />
        <Footer onNavigate={vi.fn()} />
      </CareerLaunchFlagsmithProvider>,
    );

    expect(
      screen.getByRole('heading', {name: 'Featured Internships'}),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        `Showing ${SAMPLE_INTERNSHIPS.length} of ${SAMPLE_INTERNSHIPS.length} matching roles`,
      ),
    ).toBeInTheDocument();
    // 4 cards in FeaturedInternshipsSection + 8 cards in InternshipsPage (default 9 per page)
    expect(screen.getAllByRole('button', {name: 'Apply Now'})).toHaveLength(
      4 + SAMPLE_INTERNSHIPS.length,
    );
    expect(
      screen.getAllByRole('link', {name: DEFAULT_CAREERLAUNCH_CONFIG.support_email}),
    ).toHaveLength(2);
  });
});
