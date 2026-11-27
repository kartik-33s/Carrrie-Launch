import {ArrowRight, CheckCircle2} from 'lucide-react';
import type {PageRoute} from '../types/navigation';
import type {StudentRegistration} from '../types/registration';

interface RegistrationSuccessPageProps {
  registration: StudentRegistration | null;
  onNavigate: (route: PageRoute) => void;
}

export function RegistrationSuccessPage({
  registration,
  onNavigate,
}: RegistrationSuccessPageProps) {
  return (
    <div className="bg-slate-50/70 py-14">
      <div className="mx-auto max-w-2xl px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 text-white">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>

          <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Registration Submitted
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
            Your student profile has been recorded in the frontend preview session and is now
            visible on the Admin Dashboard.
          </p>

          {registration && (
            <dl className="mt-6 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-slate-500">Full Name</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {registration.fullName}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Email</dt>
                <dd className="mt-1 text-sm text-slate-900">{registration.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">College</dt>
                <dd className="mt-1 text-sm text-slate-900">{registration.college}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Course &amp; Graduation</dt>
                <dd className="mt-1 text-sm text-slate-900">
                  {registration.course} · Class of {registration.graduationYear}
                </dd>
              </div>
              {registration.internshipTitle && (
                <div className="sm:col-span-2">
                  <dt className="text-xs font-medium text-slate-500">Selected Internship</dt>
                  <dd className="mt-1 text-sm font-semibold text-blue-700">
                    {registration.internshipTitle} — {registration.companyName}
                  </dd>
                </div>
              )}
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-slate-500">Skills</dt>
                <dd className="mt-2 flex flex-wrap gap-1.5">
                  {registration.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md bg-white border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-800"
                    >
                      {skill}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate({name: 'internships'})}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 cursor-pointer"
            >
              <span>Browse More Internships</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate({name: 'admin'})}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 cursor-pointer"
            >
              View Admin Dashboard
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
