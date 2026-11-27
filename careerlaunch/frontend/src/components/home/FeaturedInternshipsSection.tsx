import {AlertCircle, ArrowRight, RefreshCw} from 'lucide-react';
import type {Internship} from '../../types/internship';
import type {PageRoute} from '../../types/navigation';
import {InternshipCard} from '../internships/InternshipCard';

interface FeaturedInternshipsSectionProps {
  internships: Internship[];
  onNavigate: (route: PageRoute) => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function FeaturedInternshipsSection({
  internships,
  onNavigate,
  isLoading = false,
  error = null,
  onRetry,
}: FeaturedInternshipsSectionProps) {
  const markedFeatured = internships.filter((item) => item.featured);
  const featured = (markedFeatured.length > 0 ? markedFeatured : internships).slice(0, 4);

  return (
    <section aria-labelledby="featured-heading" className="bg-slate-50/70 py-16">
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-purple-700">Live Catalog</p>
            <h2
              id="featured-heading"
              className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
            >
              Featured Internships
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
              Curated internships across engineering, design, and analytics with transparent
              duration and skill requirements.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate({name: 'internships'})}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 transition-colors hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Browse all internships</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {isLoading && featured.length === 0 ? (
          <div
            role="status"
            aria-label="Loading featured internships"
            className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2"
          >
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className="h-56 rounded-xl border border-slate-200 bg-white p-6 animate-pulse"
              >
                <div className="h-3 w-32 rounded bg-slate-200" />
                <div className="mt-3 h-5 w-2/3 rounded bg-slate-200" />
                <div className="mt-4 h-3 w-full rounded bg-slate-100" />
                <div className="mt-2 h-3 w-5/6 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : error && featured.length === 0 ? (
          <div
            role="alert"
            className="mt-8 rounded-xl border border-red-200 bg-white p-8 text-center"
          >
            <AlertCircle className="mx-auto h-6 w-6 text-red-600" aria-hidden="true" />
            <h3 className="mt-3 font-display text-base font-semibold text-slate-900">
              Unable to load featured internships
            </h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">{error}</p>
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Retry</span>
              </button>
            ) : null}
          </div>
        ) : featured.length === 0 ? (
          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            No active internships are currently available.
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            {featured.map((internship) => (
              <InternshipCard
                key={internship.id}
                internship={internship}
                onViewDetails={(id) =>
                  onNavigate({name: 'internship-details', internshipId: id})
                }
                onApply={(id) => onNavigate({name: 'register', internshipId: id})}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
