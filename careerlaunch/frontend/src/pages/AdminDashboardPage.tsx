import {AlertCircle, Briefcase, RefreshCw, Search, Users} from 'lucide-react';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  fetchAdminOverview,
  fetchAdminRegistrations,
  fetchAdminRegistrationsPaginated,
  type BackendAdminOverviewResponse,
} from '../services/adminService';
import {ApiError} from '../services/apiClient';
import type {Internship} from '../types/internship';
import type {PageRoute} from '../types/navigation';
import type {StudentRegistration} from '../types/registration';

interface AdminDashboardPageProps {
  internships?: Internship[];
  registrations?: StudentRegistration[];
  refreshTrigger?: number;
  overviewLoader?: (signal?: AbortSignal) => Promise<BackendAdminOverviewResponse>;
  registrationsLoader?: (
    limit?: number,
    signal?: AbortSignal,
  ) => Promise<StudentRegistration[]>;
  onNavigate: (route: PageRoute) => void;
  onLogout?: () => void;
}

export function AdminDashboardPage({
  internships,
  registrations,
  refreshTrigger = 0,
  overviewLoader = fetchAdminOverview,
  registrationsLoader = fetchAdminRegistrations,
  onNavigate,
  onLogout,
}: AdminDashboardPageProps) {
  const isStaticPreviewMode =
    registrations !== undefined &&
    overviewLoader === fetchAdminOverview &&
    registrationsLoader === fetchAdminRegistrations;

  const [searchQuery, setSearchQuery] = useState('');
  const [liveOverview, setLiveOverview] = useState<BackendAdminOverviewResponse | null>(
    null,
  );
  const [liveRegistrations, setLiveRegistrations] = useState<StudentRegistration[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [isLoading, setIsLoading] = useState(!isStaticPreviewMode);
  const [error, setError] = useState<string | null>(null);

  const usesDefaultRegistrationsLoader = registrationsLoader === fetchAdminRegistrations;

  const loadDashboard = useCallback(
    async (signal?: AbortSignal) => {
      if (isStaticPreviewMode) {
        return;
      }
      setIsLoading(true);
      setError(null);

      try {
        if (usesDefaultRegistrationsLoader) {
          const [overviewData, paginatedData] = await Promise.all([
            overviewLoader(signal),
            fetchAdminRegistrationsPaginated(currentPage, 50, signal),
          ]);
          if (!signal?.aborted) {
            setLiveOverview(overviewData);
            setLiveRegistrations(paginatedData.items);
            setTotalPages(Math.max(1, paginatedData.totalPages));
            setHasNextPage(paginatedData.hasNext);
          }
        } else {
          const [overviewData, registrationsData] = await Promise.all([
            overviewLoader(signal),
            registrationsLoader(50, signal),
          ]);
          if (!signal?.aborted) {
            setLiveOverview(overviewData);
            setLiveRegistrations(registrationsData);
            setTotalPages(1);
            setHasNextPage(false);
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (!signal?.aborted) {
          if (err instanceof ApiError) {
            if (err.status === 401) {
              onNavigate({name: 'admin-login'});
              return;
            }
            setError(err.detail);
          } else if (err instanceof Error) {
            setError(
              `Unable to reach the FastAPI admin endpoints (${err.message}).`,
            );
          } else {
            setError('Unable to load admin dashboard data.');
          }
        }
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [
      currentPage,
      isStaticPreviewMode,
      onNavigate,
      overviewLoader,
      registrationsLoader,
      usesDefaultRegistrationsLoader,
    ],
  );

  useEffect(() => {
    if (isStaticPreviewMode) {
      return;
    }
    const controller = new AbortController();
    void loadDashboard(controller.signal);
    return () => controller.abort();
  }, [isStaticPreviewMode, loadDashboard, refreshTrigger]);

  const activeRegistrations = isStaticPreviewMode
    ? registrations ?? []
    : liveRegistrations;

  const totalInternshipsCount = isStaticPreviewMode
    ? (internships?.length ?? 0)
    : (liveOverview?.total_internships ?? internships?.length ?? 0);

  const activeInternshipsCount = isStaticPreviewMode
    ? (internships?.length ?? 0)
    : (liveOverview?.active_internships ?? internships?.length ?? 0);

  const totalRegistrationsCount = isStaticPreviewMode
    ? activeRegistrations.length
    : (liveOverview?.total_registrations ?? activeRegistrations.length);

  const totalUsersCount = isStaticPreviewMode
    ? activeRegistrations.length
    : (liveOverview?.total_users ?? activeRegistrations.length);

  const filteredRegistrations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return activeRegistrations;
    }
    return activeRegistrations.filter(
      (reg) =>
        reg.fullName.toLowerCase().includes(query) ||
        reg.college.toLowerCase().includes(query) ||
        reg.course.toLowerCase().includes(query) ||
        (reg.internshipTitle?.toLowerCase().includes(query) ?? false) ||
        reg.skills.some((skill) => skill.toLowerCase().includes(query)),
    );
  }, [activeRegistrations, searchQuery]);

  return (
    <div className="bg-slate-50/70 py-12">
      <div className="mx-auto max-w-6xl space-y-8 px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-purple-700">
              {isStaticPreviewMode
                ? 'Provided Snapshot'
                : 'Live Backend Overview · PostgreSQL & FastAPI'}
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
              Admin Dashboard
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Overview of internship inventory and student registrations stored in PostgreSQL.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!isStaticPreviewMode ? (
              <button
                type="button"
                onClick={() => void loadDashboard()}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => onNavigate({name: 'analytics'})}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Experiment Analytics
            </button>
            <button
              type="button"
              onClick={() => onNavigate({name: 'register'})}
              className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Register Student
            </button>
            {onLogout ? (
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onNavigate({name: 'admin-login'});
                }}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign Out
              </button>
            ) : null}
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <p>{error}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-600">Total Internships</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <Briefcase className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 font-display text-3xl font-bold tabular-nums text-slate-900">
              {isLoading && !liveOverview ? '—' : totalInternshipsCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {isLoading && !liveOverview
                ? 'Loading internship inventory...'
                : `${activeInternshipsCount} active listing(s) available to students`}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-600">Total Registrations</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-purple-50 text-purple-700">
                <Users className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 font-display text-3xl font-bold tabular-nums text-slate-900">
              {isLoading && !liveOverview ? '—' : totalRegistrationsCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {isLoading && !liveOverview
                ? 'Loading registration totals...'
                : `${totalUsersCount} unique registered student account(s)`}
            </p>
          </div>
        </div>

        <section
          aria-labelledby="recent-registrations-heading"
          className="rounded-xl border border-slate-200 bg-white"
        >
          <div className="flex flex-col gap-4 border-b border-slate-200 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2
                id="recent-registrations-heading"
                className="font-display text-lg font-semibold text-slate-900"
              >
                Recent Registrations
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Student registrations ordered by most recent submission
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Filter by student, college, skill..."
                aria-label="Filter recent registrations"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>
          </div>

          {isLoading && activeRegistrations.length === 0 ? (
            <div
              role="status"
              aria-label="Loading student registrations"
              className="space-y-3 p-6"
            >
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-12 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="px-6 py-3.5">Student</th>
                    <th className="px-6 py-3.5">College &amp; Course</th>
                    <th className="px-6 py-3.5">Grad Year</th>
                    <th className="px-6 py-3.5">Target Role</th>
                    <th className="px-6 py-3.5">Skills</th>
                    <th className="px-6 py-3.5 text-right">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRegistrations.map((reg) => (
                    <tr key={reg.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-6 py-4 align-top">
                        <p className="font-medium text-slate-900">{reg.fullName}</p>
                        <p className="text-xs text-slate-500">{reg.email}</p>
                      </td>
                      <td className="px-6 py-4 align-top">
                        <p className="text-slate-800">{reg.college}</p>
                        <p className="text-xs text-slate-500">{reg.course}</p>
                      </td>
                      <td className="px-6 py-4 align-top font-mono text-xs tabular-nums text-slate-700">
                        {reg.graduationYear}
                      </td>
                      <td className="px-6 py-4 align-top">
                        {reg.internshipTitle ? (
                          <div>
                            <p className="font-medium text-blue-700">{reg.internshipTitle}</p>
                            <p className="text-xs text-slate-500">{reg.companyName}</p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500">General Profile</span>
                        )}
                      </td>
                      <td className="px-6 py-4 align-top">
                        <div className="flex flex-wrap gap-1.5">
                          {reg.skills.map((skill) => (
                            <span
                              key={skill}
                              className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-6 py-4 align-top text-right font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {reg.submittedAt}
                      </td>
                    </tr>
                  ))}

                  {filteredRegistrations.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                        {searchQuery.trim()
                          ? `No registrations match "${searchQuery}".`
                          : 'No student registrations have been submitted yet.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              {totalPages > 1 ? (
                <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4 text-sm text-slate-600">
                  <span>
                    Page {currentPage} of {totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={currentPage <= 1 || isLoading}
                      onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={!hasNextPage || isLoading}
                      onClick={() => setCurrentPage((prev) => prev + 1)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
