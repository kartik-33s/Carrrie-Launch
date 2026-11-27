import {useCallback, useEffect, useState} from 'react';
import {
  CareerLaunchFlagsmithProvider,
  useExperimentTracker,
} from './components/experimentation/CareerLaunchFlagsmithProvider';
import {Footer} from './components/layout/Footer';
import {Navbar} from './components/layout/Navbar';
import {SAMPLE_INTERNSHIPS} from './data/sampleInternships';
import {SAMPLE_REGISTRATIONS} from './data/sampleRegistrations';
import {AdminDashboardPage} from './pages/AdminDashboardPage';
import {ExperimentAnalyticsPage} from './pages/ExperimentAnalyticsPage';
import {HomePage} from './pages/HomePage';
import {InternshipDetailsPage} from './pages/InternshipDetailsPage';
import {InternshipsPage} from './pages/InternshipsPage';
import {RegistrationSuccessPage} from './pages/RegistrationSuccessPage';
import {StudentRegistrationPage} from './pages/StudentRegistrationPage';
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
    case 'analytics':
      return '#/analytics';
  }
}

function CareerLaunchAppShell() {
  const {trackSignupCompleted} = useExperimentTracker();
  const [route, setRoute] = useState<PageRoute>(() =>
    parseHashToRoute(window.location.hash),
  );
  const [registrations, setRegistrations] =
    useState<StudentRegistration[]>(SAMPLE_REGISTRATIONS);
  const [latestRegistration, setLatestRegistration] =
    useState<StudentRegistration | null>(null);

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
    setRegistrations((prev) => [registration, ...prev]);
    setLatestRegistration(registration);
    void trackSignupCompleted(registration.id);
    navigate({name: 'registration-success'});
  };

  const renderPage = () => {
    switch (route.name) {
      case 'home':
        return <HomePage internships={SAMPLE_INTERNSHIPS} onNavigate={navigate} />;
      case 'internships':
        return (
          <InternshipsPage internships={SAMPLE_INTERNSHIPS} onNavigate={navigate} />
        );
      case 'internship-details': {
        const selected = SAMPLE_INTERNSHIPS.find(
          (item) => item.id === route.internshipId,
        );
        return <InternshipDetailsPage internship={selected} onNavigate={navigate} />;
      }
      case 'register':
        return (
          <StudentRegistrationPage
            key={route.internshipId ?? 'general'}
            internships={SAMPLE_INTERNSHIPS}
            selectedInternshipId={route.internshipId}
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
            internships={SAMPLE_INTERNSHIPS}
            registrations={registrations}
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
      <main className="flex-1">{renderPage()}</main>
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
