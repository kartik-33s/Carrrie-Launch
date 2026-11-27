import {Briefcase, Search, Users} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {Internship} from '../types/internship';
import type {PageRoute} from '../types/navigation';
import type {StudentRegistration} from '../types/registration';

interface AdminDashboardPageProps {
  internships: Internship[];
  registrations: StudentRegistration[];
  onNavigate: (route: PageRoute) => void;
}

export function AdminDashboardPage({
  internships,
  registrations,
  onNavigate,
}: AdminDashboardPageProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredRegistrations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return registrations;
    }
    return registrations.filter(
      (reg) =>
        reg.fullName.toLowerCase().includes(query) ||
        reg.college.toLowerCase().includes(query) ||
        reg.course.toLowerCase().includes(query) ||
        (reg.internshipTitle?.toLowerCase().includes(query) ?? false) ||
        reg.skills.some((skill) => skill.toLowerCase().includes(query)),
    );
  }, [registrations, searchQuery]);

  return (
    <div className="bg-slate-50/70 py-12">
      <div className="mx-auto max-w-6xl space-y-8 px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-purple-700">
              Sample Preview Data · Backend Not Yet Connected
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
              Admin Dashboard
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Overview of sample internship inventory and student registrations recorded in this
              session.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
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
              Add Sample Registration
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-600">Total Internships</p>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <Briefcase className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 font-display text-3xl font-bold tabular-nums text-slate-900">
              {internships.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Sample roles across 5 categories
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
              {registrations.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Includes initial sample records and session submissions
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
                Sample student registration table ordered by most recent submission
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
                      No sample registrations match &ldquo;{searchQuery}&rdquo;.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
