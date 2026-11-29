import {Suspense, lazy, useCallback, useEffect, useState} from 'react';
import {
  CareerLaunchFlagsmithProvider,
  useExperimentTracker,
} from './components/experimentation/CareerLaunchFlagsmithProvider';
import {Footer} from './components/layout/Footer';
import {Navbar} from './components/layout/Navbar';
import {HomePage} from './pages/HomePage';
import {InternshipDetailsPage} from './pages/InternshipDetailsPage';
import {InternshipsPage} from './pages/InternshipsPage';
import {RegistrationSuccessPage} from './pages/RegistrationSuccessPage';
import {StudentRegistrationPage} from './pages/StudentRegistrationPage';

const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({default: m.AdminDashboardPage})),
);
const AdminLoginPage = lazy(() =>
  import('./pages/AdminLoginPage').then((m) => ({default: m.AdminLoginPage})),
);
const ExperimentAnalyticsPage = lazy(() =>
  import('./pages/ExperimentAnalyticsPage').then((m) => ({default: m.ExperimentAnalyticsPage})),
);
import {adminLogout} from './services/adminService';
import {ApiError} from './services/apiClient';
import {fetchInternships} from './services/internshipService';
import type {Internship} from './types/internship';
import type {PageRoute} from './types/navigation';
import type {StudentRegistration} from './types/registration';

function parseHashToRoute(hash: string): PageRoute {
  const normalized = hash.replace(/^#/, '');
  if (normalized === '' || normalized === '/') {
    return {name: 'home'};
  }
  if (normalized === '/internships') {
    return {name: 'internships'};
  }
  if (normalized.startsWith('/internships/')) {
    const internshipId = decodeURIComponent(normalized.slice('/internships/'.length));
    return {name: 'internship-details', internshipId};
  }
  if (normalized.startsWith('/register/success')) {
    return {name: 'registration-success'};
  }
  if (normalized.startsWith('/register')) {
    const queryIndex = normalized.indexOf('?internshipId=');
    const internshipId =
      queryIndex !== -1
        ? decodeURIComponent(normalized.slice(queryIndex + '?internshipId='.length))
        : undefined;
    return {name: 'register', internshipId};
  }
  if (normalized === '/admin/login') {
    return {name: 'admin-login'};
  }
  if (normalized === '/admin') {
    return {name: 'admin'};
  }
  if (normalized === '/analytics') {
    return {name: 'analytics'};
  }
  return {name: 'home'};
}

function routeToHash(route: PageRoute): string {
  switch (route.name) {
    case 'home':
      return '#/';
    case 'internships':
      return '#/internships';
    case 'internship-details':
      return `#/internships/${encodeURIComponent(route.internshipId)}`;
    case 'register':
      return route.internshipId
        ? `#/register?internshipId=${encodeURIComponent(route.internshipId)}`
        : '#/register';
    case 'registration-success':
      return '#/register/success';
    case 'admin':
      return '#/admin';
    case 'admin-login':
      return '#/admin/login';
    case 'analytics':
      return '#/analytics';
  }
}

function CareerLaunchAppShell() {
  const {trackSignupCompleted} = useExperimentTracker();
  const [route, setRoute] = useState<PageRoute>(() =>
    parseHashToRoute(window.location.hash),
  );
  const [internships, setInternships] = useState<Internship[]>([]);
  const [isInternshipsLoading, setIsInternshipsLoading] = useState(true);
  const [internshipsError, setInternshipsError] = useState<string | null>(null);
  const [registrationVersion, setRegistrationVersion] = useState(0);
  const [latestRegistration, setLatestRegistration] =
    useState<StudentRegistration | null>(null);

  const loadInternships = useCallback(async (signal?: AbortSignal) => {
    setIsInternshipsLoading(true);
    setInternshipsError(null);

    try {
      const response = await fetchInternships(undefined, signal);
      if (!signal?.aborted) {
        setInternships(response.items);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      if (!signal?.aborted) {
        if (error instanceof ApiError) {
          setInternshipsError(error.detail);
        } else if (error instanceof Error) {
          setInternshipsError(
            `Unable to connect to the FastAPI catalog (${error.message}).`,
          );
        } else {
          setInternshipsError('Unable to load internship listings.');
        }
      }
    } finally {
      if (!signal?.aborted) {
        setIsInternshipsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadInternships(controller.signal);
    return () => controller.abort();
  }, [loadInternships]);

  const navigate = useCallback((nextRoute: PageRoute) => {
    const nextHash = routeToHash(nextRoute);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    setRoute(nextRoute);
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(parseHashToRoute(window.location.hash));
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleRegistrationSubmit = (registration: StudentRegistration) => {
    setLatestRegistration(registration);
    setRegistrationVersion((prev) => prev + 1);
    void trackSignupCompleted(registration.id);
    navigate({name: 'registration-success'});
  };

  const renderPage = () => {
    switch (route.name) {
      case 'home':
        return (
          <HomePage
            internships={internships}
            isLoading={isInternshipsLoading}
            error={internshipsError}
            onRetry={() => void loadInternships()}
            onNavigate={navigate}
          />
        );
      case 'internships':
        return (
          <InternshipsPage
            internships={internships}
            isLoading={isInternshipsLoading}
            error={internshipsError}
            onRetry={() => void loadInternships()}
            onNavigate={navigate}
          />
        );
      case 'internship-details': {
        const selected = internships.find((item) => item.id === route.internshipId);
        return (
          <InternshipDetailsPage
            internship={selected}
            internshipId={route.internshipId}
            isCatalogLoading={isInternshipsLoading}
            catalogError={internshipsError}
            onNavigate={navigate}
          />
        );
      }
      case 'register':
        return (
          <StudentRegistrationPage
            key={route.internshipId ?? 'general'}
            internships={internships}
            selectedInternshipId={route.internshipId}
            isInternshipsLoading={isInternshipsLoading}
            internshipsError={internshipsError}
            onRetryInternships={() => void loadInternships()}
            onSubmitRegistration={handleRegistrationSubmit}
            onNavigate={navigate}
          />
        );
      case 'registration-success':
        return (
          <RegistrationSuccessPage
            registration={latestRegistration}
            onNavigate={navigate}
          />
        );
      case 'admin':
        return (
          <AdminDashboardPage
            internships={internships}
            refreshTrigger={registrationVersion}
            onNavigate={navigate}
            onLogout={() => {
              void adminLogout().catch(() => {});
            }}
          />
        );
      case 'admin-login':
        return (
          <AdminLoginPage
            onLoginSuccess={() => navigate({name: 'admin'})}
            onNavigate={navigate}
          />
        );
      case 'analytics':
        return <ExperimentAnalyticsPage onNavigate={navigate} />;
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <Navbar currentRoute={route} onNavigate={navigate} />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="flex min-h-[50vh] items-center justify-center p-8">
              <div className="h-8 w-8 animate-spin rounded-full border-3 border-blue-600 border-t-transparent" />
            </div>
          }
        >
          {renderPage()}
        </Suspense>
      </main>
      <Footer onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <CareerLaunchFlagsmithProvider>
      <CareerLaunchAppShell />
    </CareerLaunchFlagsmithProvider>
  );
}
