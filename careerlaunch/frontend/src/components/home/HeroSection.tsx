import {AlertCircle, ArrowUpRight, Building2, Clock, MapPin, RefreshCw} from 'lucide-react';
import type {Internship} from '../../types/internship';
import type {PageRoute} from '../../types/navigation';
import {HeroCta} from './HeroCta';
import {HeroHeadline} from './HeroHeadline';

interface HeroSectionProps {
  featuredInternships: Internship[];
  onNavigate: (route: PageRoute) => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function HeroSection({
  featuredInternships,
  onNavigate,
  isLoading = false,
  error = null,
  onRetry,
}: HeroSectionProps) {
  const previewRoles = featuredInternships.slice(0, 3);
  const categoryCount = new Set(featuredInternships.map((item) => item.category)).size;
  const workModeCount = new Set(featuredInternships.map((item) => item.type)).size;

  return (
    <section className="relative overflow-hidden border-b border-slate-200 bg-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-blue-50/70 via-purple-50/30 to-transparent"
      />

      <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-6 py-16 lg:grid-cols-12 lg:py-20">
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-purple-700">
            <span>For College Students</span>
            <span aria-hidden="true">·</span>
            <span>Engineering, Design, Data &amp; Product</span>
          </div>

          <div className="mt-4">
            <HeroHeadline />
          </div>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Discover structured college internships across software, product, design, and analytics.
            Compare required skills, work formats, and timelines before you apply.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <HeroCta onClick={() => onNavigate({name: 'internships'})} />

            <button
              type="button"
              onClick={() => onNavigate({name: 'register'})}
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-all duration-200 hover:border-purple-300 hover:bg-purple-50/40 hover:text-purple-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-600 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Student Registration
            </button>
          </div>

          <dl className="mt-10 grid max-w-lg grid-cols-3 gap-6 border-t border-slate-200 pt-6">
            <div>
              <dt className="text-xs font-medium text-slate-500">Active Roles</dt>
              <dd className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900">
                {isLoading && featuredInternships.length === 0
                  ? '—'
                  : featuredInternships.length}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Categories</dt>
              <dd className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900">
                {isLoading && featuredInternships.length === 0 ? '—' : categoryCount}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Work Modes</dt>
              <dd className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900">
                {isLoading && featuredInternships.length === 0 ? '—' : workModeCount}
              </dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div>
                <p className="text-xs font-medium text-purple-700">Live Catalog Preview</p>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Featured Student Roles
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate({name: 'internships'})}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                View all
              </button>
            </div>

            {isLoading && previewRoles.length === 0 ? (
              <div
                role="status"
                aria-label="Loading featured roles"
                className="divide-y divide-slate-100 py-2"
              >
                {[0, 1, 2].map((index) => (
                  <div key={index} className="space-y-2 py-4 animate-pulse">
                    <div className="h-4 w-3/4 rounded bg-slate-200" />
                    <div className="h-3 w-1/2 rounded bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : error && previewRoles.length === 0 ? (
              <div role="alert" className="py-6 text-center">
                <AlertCircle className="mx-auto h-5 w-5 text-red-600" aria-hidden="true" />
                <p className="mt-2 text-xs text-slate-600">{error}</p>
                {onRetry ? (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry</span>
                  </button>
                ) : null}
              </div>
            ) : previewRoles.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No active internships are published yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {previewRoles.map((role) => (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() =>
                      onNavigate({name: 'internship-details', internshipId: role.id})
                    }
                    className="group flex w-full items-start justify-between gap-4 py-4 text-left transition-colors hover:bg-slate-50/70 rounded-md px-2 -mx-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                        {role.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          {role.company}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          {role.location}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          {role.duration}
                        </span>
                      </div>
                    </div>
                    <ArrowUpRight
                      className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-blue-700"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
