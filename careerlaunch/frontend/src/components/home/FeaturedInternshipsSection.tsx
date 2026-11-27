import {ArrowRight} from 'lucide-react';
import type {Internship} from '../../types/internship';
import type {PageRoute} from '../../types/navigation';
import {InternshipCard} from '../internships/InternshipCard';

interface FeaturedInternshipsSectionProps {
  internships: Internship[];
  onNavigate: (route: PageRoute) => void;
}

export function FeaturedInternshipsSection({
  internships,
  onNavigate,
}: FeaturedInternshipsSectionProps) {
  const featured = internships.filter((item) => item.featured).slice(0, 4);

  return (
    <section aria-labelledby="featured-heading" className="bg-slate-50/70 py-16">
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-purple-700">Sample Catalog</p>
            <h2
              id="featured-heading"
              className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
            >
              Featured Internships
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
              Curated sample internships across engineering, design, and analytics with transparent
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
      </div>
    </section>
  );
}
