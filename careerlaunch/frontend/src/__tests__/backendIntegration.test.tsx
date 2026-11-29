import '@testing-library/jest-dom/vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import App from '../App';
import {CareerLaunchFlagsmithProvider} from '../components/experimentation/CareerLaunchFlagsmithProvider';
import {AdminDashboardPage} from '../pages/AdminDashboardPage';
import {InternshipDetailsPage} from '../pages/InternshipDetailsPage';
import {InternshipsPage} from '../pages/InternshipsPage';
import {StudentRegistrationPage} from '../pages/StudentRegistrationPage';
import {
  fetchAdminOverview,
  fetchAdminRegistrations,
} from '../services/adminService';
import {resolveApiBaseUrl} from '../services/apiClient';
import {
  fetchInternshipById,
  fetchInternships,
} from '../services/internshipService';
import type {Internship} from '../types/internship';

const BACKEND_INTERNSHIP_FIXTURE = {
  id: 7,
  title: 'Frontend Engineering Intern',
  company: 'Northstar Cloud',
  location: 'Bengaluru',
  description:
    'Build accessible React and TypeScript interfaces for developer analytics workflows alongside senior product engineers.',
  required_skills: ['React', 'TypeScript', 'Tailwind CSS'],
  category: 'Software Engineering',
  internship_type: 'Hybrid',
  duration: '12 weeks',
  is_active: true,
  created_at: '2026-11-27T08:00:00Z',
};

describe('Frontend-Backend API Integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.location.hash = '#/';
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('fetches and maps live internships and individual details from FastAPI endpoints', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [BACKEND_INTERNSHIP_FIXTURE],
            total: 1,
          }),
          {status: 200, headers: {'Content-Type': 'application/json'}},
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(BACKEND_INTERNSHIP_FIXTURE), {
          status: 200,
          headers: {'Content-Type': 'application/json'},
        }),
      );

    const listResult = await fetchInternships({search: 'React', location: 'Bengaluru'});
    expect(listResult.total).toBe(1);
    expect(listResult.items[0]?.id).toBe('7');
    expect(listResult.items[0]?.type).toBe('Hybrid');
    expect(String(fetchSpy.mock.calls[0]?.[0])).toContain(
      '/api/internships?search=React&location=Bengaluru',
    );

    const detail = await fetchInternshipById('7');
    expect(detail.id).toBe('7');
    expect(detail.title).toBe('Frontend Engineering Intern');
    expect(String(fetchSpy.mock.calls[1]?.[0])).toContain('/api/internships/7');
  });

  it('renders loading, error with retry, and empty states on InternshipsPage', () => {
    const onRetry = vi.fn();

    const {rerender} = render(
      <CareerLaunchFlagsmithProvider environmentId="">
        <InternshipsPage
          internships={[]}
          isLoading={true}
          error={null}
          onRetry={onRetry}
          onNavigate={vi.fn()}
        />
      </CareerLaunchFlagsmithProvider>,
    );

    expect(
      screen.getByRole('status', {name: /loading internships/i}),
    ).toBeInTheDocument();

    rerender(
      <CareerLaunchFlagsmithProvider environmentId="">
        <InternshipsPage
          internships={[]}
          isLoading={false}
          error="Database is not configured."
          onRetry={onRetry}
          onNavigate={vi.fn()}
        />
      </CareerLaunchFlagsmithProvider>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/Database is not configured/i);
    fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(
      <CareerLaunchFlagsmithProvider environmentId="">
        <InternshipsPage
          internships={[]}
          isLoading={false}
          error={null}
          onRetry={onRetry}
          onNavigate={vi.fn()}
        />
      </CareerLaunchFlagsmithProvider>,
    );

    expect(
      screen.getByRole('heading', {name: 'No Internships Published Yet'}),
    ).toBeInTheDocument();
  });

  it('loads internship details from GET /api/internships/{id} and handles 404 cleanly', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify(BACKEND_INTERNSHIP_FIXTURE), {
          status: 200,
          headers: {'Content-Type': 'application/json'},
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({detail: 'Internship not found.'}), {
          status: 404,
          headers: {'Content-Type': 'application/json'},
        }),
      );

    const {unmount} = render(
      <InternshipDetailsPage
        internship={undefined}
        internshipId="7"
        onNavigate={vi.fn()}
      />,
    );

    expect(
      await screen.findByRole('heading', {level: 1, name: 'Frontend Engineering Intern'}),
    ).toBeInTheDocument();
    expect(String(fetchSpy.mock.calls[0]?.[0])).toContain('/api/internships/7');

    unmount();

    render(
      <InternshipDetailsPage
        internship={undefined}
        internshipId="999"
        onNavigate={vi.fn()}
      />,
    );

    expect(
      await screen.findByRole('heading', {level: 1, name: 'Internship Not Found'}),
    ).toBeInTheDocument();
  });

  it('saves numeric internship_id foreign key on student registration submission', async () => {
    const mappedInternship: Internship = {
      id: '7',
      title: 'Frontend Engineering Intern',
      company: 'Northstar Cloud',
      location: 'Bengaluru',
      category: 'Software Engineering',
      type: 'Hybrid',
      duration: '12 weeks',
      postedLabel: 'Listed 2026-11-27',
      featured: true,
      summary: 'Build React interfaces.',
      description: 'Build React interfaces.',
      responsibilities: [],
      requiredSkills: ['React', 'TypeScript'],
    };

    const onSuccess = vi.fn();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          id: 45,
          user_id: 19,
          internship_id: 7,
          experiment_identity: 'visitor-uuid',
          created_at: '2026-11-27T10:00:00Z',
          user: {
            id: 19,
            full_name: 'Diya Rao',
            email: 'diya.rao@uni.edu',
            college: 'NIT Surathkal',
            course: 'B.Tech CS',
            graduation_year: 2027,
            skills: ['React'],
            created_at: '2026-11-27T10:00:00Z',
          },
          internship: {
            id: 7,
            title: 'Frontend Engineering Intern',
            company: 'Northstar Cloud',
            location: 'Bengaluru',
            internship_type: 'Hybrid',
            duration: '12 weeks',
          },
        }),
        {status: 201, headers: {'Content-Type': 'application/json'}},
      ),
    );

    render(
      <CareerLaunchFlagsmithProvider environmentId="">
        <StudentRegistrationPage
          internships={[mappedInternship]}
          selectedInternshipId="7"
          onSubmitRegistration={onSuccess}
          onNavigate={vi.fn()}
        />
      </CareerLaunchFlagsmithProvider>,
    );

    expect(screen.getByText(/Applying for: Frontend Engineering Intern/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Full Name'), {
      target: {value: 'Diya Rao'},
    });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: {value: 'diya.rao@uni.edu'},
    });
    fireEvent.change(screen.getByLabelText('College / University'), {
      target: {value: 'NIT Surathkal'},
    });
    fireEvent.change(screen.getByLabelText('Course / Major'), {
      target: {value: 'B.Tech CS'},
    });
    fireEvent.click(screen.getByRole('button', {name: '+ React'}));
    fireEvent.click(screen.getByRole('button', {name: 'Submit Registration'}));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });

    const body = JSON.parse((fetchSpy.mock.calls[0]?.[1] as RequestInit).body as string);
    expect(body.internship_id).toBe(7);
    expect(typeof body.internship_id).toBe('number');
    expect(onSuccess.mock.calls[0]?.[0]).toMatchObject({
      id: '45',
      internshipId: '7',
      internshipTitle: 'Frontend Engineering Intern',
      companyName: 'Northstar Cloud',
    });
  });

  it('connects AdminDashboardPage to /api/admin/overview and /api/admin/registrations with error/retry handling', async () => {
    let shouldFail = true;
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        if (shouldFail) {
          throw new Error('Backend offline');
        }
        const url = String(input);
        if (url.includes('/api/admin/overview')) {
          return new Response(
            JSON.stringify({
              total_internships: 8,
              active_internships: 8,
              total_registrations: 1,
              total_users: 1,
            }),
            {status: 200, headers: {'Content-Type': 'application/json'}},
          );
        }
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 45,
                user_id: 19,
                full_name: 'Diya Rao',
                email: 'diya.rao@uni.edu',
                college: 'NIT Surathkal',
                course: 'B.Tech CS',
                graduation_year: 2027,
                skills: ['React', 'TypeScript'],
                internship_id: 7,
                internship_title: 'Frontend Engineering Intern',
                company_name: 'Northstar Cloud',
                experiment_identity: '11111111-1111-4111-8111-111111111111',
                created_at: '2026-11-27T10:00:00Z',
              },
            ],
            total_count: 1,
            total_pages: 1,
            has_next: false,
            current_page: 1,
          }),
          {status: 200, headers: {'Content-Type': 'application/json'}},
        );
      });

    render(
      <AdminDashboardPage
        overviewLoader={fetchAdminOverview}
        registrationsLoader={fetchAdminRegistrations}
        onNavigate={vi.fn()}
      />,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(/Backend offline/i);

    shouldFail = false;
    fireEvent.click(screen.getByRole('button', {name: 'Retry'}));

    expect(await screen.findByText('Diya Rao')).toBeInTheDocument();
    expect(screen.getByText('Frontend Engineering Intern')).toBeInTheDocument();
    expect(screen.getByText('8')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(
      fetchSpy.mock.calls.some(([url]) => String(url).includes('/api/admin/overview')),
    ).toBe(true);
    expect(
      fetchSpy.mock.calls.some(([url]) =>
        String(url).includes('/api/admin/registrations'),
      ),
    ).toBe(true);
  });

  it('loads catalog from FastAPI in App shell and wires Admin route to backend endpoints', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/internships')) {
        return new Response(
          JSON.stringify({items: [BACKEND_INTERNSHIP_FIXTURE], total: 1}),
          {status: 200, headers: {'Content-Type': 'application/json'}},
        );
      }
      if (url.endsWith('/api/admin/overview')) {
        return new Response(
          JSON.stringify({
            total_internships: 1,
            active_internships: 1,
            total_registrations: 0,
            total_users: 0,
          }),
          {status: 200, headers: {'Content-Type': 'application/json'}},
        );
      }
      if (url.includes('/api/admin/registrations')) {
        return new Response(
          JSON.stringify({
            items: [],
            total_count: 0,
            total_pages: 1,
            has_next: false,
            current_page: 1,
          }),
          {
            status: 200,
            headers: {'Content-Type': 'application/json'},
          },
        );
      }
      return new Response(JSON.stringify({detail: 'Not found'}), {status: 404});
    });

    render(<App />);

    expect(
      (await screen.findAllByText('Frontend Engineering Intern')).length,
    ).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getAllByRole('button', {name: 'Admin'})[0]!);

    expect(
      await screen.findByText('Live Backend Overview · PostgreSQL & FastAPI'),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('No student registrations have been submitted yet.'),
    ).toBeInTheDocument();
  });

  it('uses same-origin /api proxy when accessed from a non-loopback preview host or configured with /', () => {
    expect(
      resolveApiBaseUrl(
        'http://localhost:8001',
        'ais-dev-b4rcxzrtvbmz24g6hyjb5l-579869374369.asia-southeast1.run.app',
      ),
    ).toBe('');
    expect(resolveApiBaseUrl('/', 'localhost')).toBe('');
    expect(resolveApiBaseUrl('', '127.0.0.1')).toBe('');
    expect(resolveApiBaseUrl('http://localhost:8001', '127.0.0.1')).toBe(
      'http://localhost:8001',
    );
    expect(resolveApiBaseUrl('https://api.careerlaunch.example', 'app.example.com')).toBe(
      'https://api.careerlaunch.example',
    );
  });
});
