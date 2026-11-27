import {ArrowLeft, Building2, CheckCircle2, Clock, Layers, MapPin} from 'lucide-react';
import type {Internship} from '../types/internship';
import type {PageRoute} from '../types/navigation';

interface InternshipDetailsPageProps {
  internship: Internship | undefined;
  onNavigate: (route: PageRoute) => void;
}

export function InternshipDetailsPage({
  internship,
  onNavigate,
}: InternshipDetailsPageProps) {
  if (!internship) {
    return (
      <div className="bg-slate-50/70 py-16">
        <div className="mx-auto max-w-3xl px-6 text-center">
          <div className="rounded-xl border border-slate-200 bg-white p-10">
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Internship Not Found
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              The selected sample internship could not be located in the current catalog.
            </p>
            <button
              type="button"
              onClick={() => onNavigate({name: 'internships'})}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Internships</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-50/70 py-12">
      <div className="mx-auto max-w-4xl px-6">
        <button
          type="button"
          onClick={() => onNavigate({name: 'internships'})}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-blue-700 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Internships</span>
        </button>

        <article className="mt-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-col gap-6 border-b border-slate-100 pb-6 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-purple-700">
                <span>{internship.category}</span>
                <span aria-hidden="true">·</span>
                <span>{internship.type}</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-500">{internship.postedLabel}</span>
              </div>

              <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {internship.title}
              </h1>

              <p className="mt-2 inline-flex items-center gap-2 text-base font-semibold text-blue-700">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                <span>{internship.company}</span>
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                onNavigate({name: 'register', internshipId: internship.id})
              }
              className="rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:from-blue-700 hover:to-purple-700 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Apply for This Internship
            </button>
          </div>

          <dl className="mt-6 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3">
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>Location</span>
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {internship.location} ({internship.type})
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>Duration</span>
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {internship.duration}
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Layers className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>Compensation</span>
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {internship.stipend}
              </dd>
            </div>
          </dl>

          <section className="mt-8 space-y-3">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Role Description
            </h2>
            <p className="text-sm leading-relaxed text-slate-700 sm:text-base">
              {internship.description}
            </p>
          </section>

          <section className="mt-8 space-y-3">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Key Responsibilities
            </h2>
            <ul className="space-y-2.5 text-sm text-slate-700">
              {internship.responsibilities.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-blue-600"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-8 space-y-3">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Required Skills
            </h2>
            <div className="flex flex-wrap gap-2">
              {internship.requiredSkills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800"
                >
                  {skill}
                </span>
              ))}
            </div>
          </section>

          <div className="mt-10 flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              Ready to apply? Your student registration profile takes under two minutes.
            </p>
            <button
              type="button"
              onClick={() =>
                onNavigate({name: 'register', internshipId: internship.id})
              }
              className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Proceed to Application
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}
