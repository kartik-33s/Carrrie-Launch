import {SearchX} from 'lucide-react';
import {useMemo, useState} from 'react';
import {InternshipCard} from '../components/internships/InternshipCard';
import {InternshipFilterBar} from '../components/internships/InternshipFilterBar';
import type {Internship, InternshipFilters} from '../types/internship';
import type {PageRoute} from '../types/navigation';

interface InternshipsPageProps {
  internships: Internship[];
  onNavigate: (route: PageRoute) => void;
}

const INITIAL_FILTERS: InternshipFilters = {
  query: '',
  location: 'all',
  category: 'all',
  type: 'all',
};

export function InternshipsPage({internships, onNavigate}: InternshipsPageProps) {
  const [filters, setFilters] = useState<InternshipFilters>(INITIAL_FILTERS);

  const locations = useMemo(
    () => Array.from(new Set(internships.map((item) => item.location))).sort(),
    [internships],
  );
  const categories = useMemo(
    () => Array.from(new Set(internships.map((item) => item.category))).sort(),
    [internships],
  );
  const types = useMemo(
    () => Array.from(new Set(internships.map((item) => item.type))).sort(),
    [internships],
  );

  const filteredInternships = useMemo(() => {
    const query = filters.query.trim().toLowerCase();

    return internships.filter((item) => {
      if (filters.location !== 'all' && item.location !== filters.location) {
        return false;
      }
      if (filters.category !== 'all' && item.category !== filters.category) {
        return false;
      }
      if (filters.type !== 'all' && item.type !== filters.type) {
        return false;
      }
      if (query) {
        const matchesTitle = item.title.toLowerCase().includes(query);
        const matchesCompany = item.company.toLowerCase().includes(query);
        const matchesSkill = item.requiredSkills.some((skill) =>
          skill.toLowerCase().includes(query),
        );
        return matchesTitle || matchesCompany || matchesSkill;
      }
      return true;
    });
  }, [internships, filters]);

  const handleFilterChange = <K extends keyof InternshipFilters>(
    key: K,
    value: InternshipFilters[K],
  ) => {
    setFilters((prev) => ({...prev, [key]: value}));
  };

  return (
    <div className="bg-slate-50/70 py-12">
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-purple-700">
              Sample Catalog · Client-Side Preview
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
              Explore Internships
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 sm:text-base">
              Filter open college internship roles by location, category, and work type.
            </p>
          </div>
          <p className="font-mono text-xs font-medium tabular-nums text-slate-600">
            Showing {filteredInternships.length} of {internships.length} sample roles
          </p>
        </div>

        <div className="mt-8">
          <InternshipFilterBar
            filters={filters}
            locations={locations}
            categories={categories}
            types={types}
            onFilterChange={handleFilterChange}
            onReset={() => setFilters(INITIAL_FILTERS)}
          />
        </div>

        {filteredInternships.length > 0 ? (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            {filteredInternships.map((internship) => (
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
        ) : (
          <div className="mt-8 rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <SearchX className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-lg font-semibold text-slate-900">
              No internships match your filters
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
              Try clearing your search query or adjusting the location, category, and internship
              type selectors.
            </p>
            <button
              type="button"
              onClick={() => setFilters(INITIAL_FILTERS)}
              className="mt-6 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 cursor-pointer"
            >
              Show All Internships
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
