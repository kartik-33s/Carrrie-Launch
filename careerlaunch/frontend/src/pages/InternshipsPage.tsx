import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Mail,
  RefreshCw,
  SearchX,
} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {InternshipCard} from '../components/internships/InternshipCard';
import {InternshipFilterBar} from '../components/internships/InternshipFilterBar';
import {useCareerLaunchConfig} from '../hooks/useCareerLaunchConfig';
import type {Internship, InternshipFilters} from '../types/internship';
import type {PageRoute} from '../types/navigation';

interface InternshipsPageProps {
  internships: Internship[];
  onNavigate: (route: PageRoute) => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

const INITIAL_FILTERS: InternshipFilters = {
  query: '',
  location: 'all',
  category: 'all',
  type: 'all',
};

export function InternshipsPage({
  internships,
  onNavigate,
  isLoading = false,
  error = null,
  onRetry,
}: InternshipsPageProps) {
  const [filters, setFilters] = useState<InternshipFilters>(INITIAL_FILTERS);
  const [currentPage, setCurrentPage] = useState(1);
  const {internships_per_page, support_email} = useCareerLaunchConfig();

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

  const totalPages = Math.max(
    1,
    Math.ceil(filteredInternships.length / internships_per_page),
  );
  const safeCurrentPage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [currentPage, totalPages]);

  const paginatedInternships = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * internships_per_page;
    return filteredInternships.slice(startIndex, startIndex + internships_per_page);
  }, [filteredInternships, safeCurrentPage, internships_per_page]);

  const handleFilterChange = <K extends keyof InternshipFilters>(
    key: K,
    value: InternshipFilters[K],
  ) => {
    setFilters((prev) => ({...prev, [key]: value}));
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setCurrentPage(1);
  };

  return (
    <div className="bg-slate-50/70 py-12">
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-purple-700">Live Internship Catalog</p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900">
              Explore Internships
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 sm:text-base">
              Filter open college internship roles by location, category, and work type.
            </p>
          </div>
          <p className="font-mono text-xs font-medium tabular-nums text-slate-600">
            Showing {paginatedInternships.length} of {filteredInternships.length} matching roles
            {totalPages > 1 ? ` · Page ${safeCurrentPage} of ${totalPages}` : ''}
          </p>
        </div>

        <div className="mt-8">
          <InternshipFilterBar
            filters={filters}
            locations={locations}
            categories={categories}
            types={types}
            onFilterChange={handleFilterChange}
            onReset={handleResetFilters}
          />
        </div>

        {isLoading && internships.length === 0 ? (
          <div
            role="status"
            aria-label="Loading internships"
            className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2"
          >
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className="h-56 rounded-xl border border-slate-200 bg-white p-6 animate-pulse"
              >
                <div className="h-3 w-36 rounded bg-slate-200" />
                <div className="mt-3 h-5 w-2/3 rounded bg-slate-200" />
                <div className="mt-4 h-3 w-full rounded bg-slate-100" />
                <div className="mt-2 h-3 w-5/6 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : error && internships.length === 0 ? (
          <div
            role="alert"
            className="mt-8 rounded-xl border border-red-200 bg-white px-6 py-12 text-center"
          >
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-red-50 text-red-600">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-lg font-semibold text-slate-900">
              Unable to Load Internships
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">{error}</p>
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Retry</span>
              </button>
            ) : null}
          </div>
        ) : internships.length === 0 ? (
          <div className="mt-8 rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              No Internships Published Yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
              The database returned zero active internships. Seed or add internship listings in
              PostgreSQL and refresh this page.
            </p>
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="mt-6 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Refresh Catalog</span>
              </button>
            ) : null}
          </div>
        ) : paginatedInternships.length > 0 ? (
          <>
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
              {paginatedInternships.map((internship) => (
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

            {totalPages > 1 ? (
              <nav
                aria-label="Internship pagination"
                className="mt-8 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3"
              >
                <button
                  type="button"
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  disabled={safeCurrentPage <= 1}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </button>

                <div className="flex items-center gap-1.5">
                  {Array.from({length: totalPages}, (_, index) => index + 1).map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      aria-current={page === safeCurrentPage ? 'page' : undefined}
                      className={
                        page === safeCurrentPage
                          ? 'h-8 min-w-8 rounded-lg bg-blue-600 px-2.5 font-mono text-xs font-semibold tabular-nums text-white cursor-pointer'
                          : 'h-8 min-w-8 rounded-lg px-2.5 font-mono text-xs font-medium tabular-nums text-slate-600 transition-colors hover:bg-slate-100 cursor-pointer'
                      }
                    >
                      {page}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                  disabled={safeCurrentPage >= totalPages}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </nav>
            ) : null}
          </>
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
              onClick={handleResetFilters}
              className="mt-6 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 cursor-pointer"
            >
              Show All Internships
            </button>
          </div>
        )}

        <div className="mt-8 flex flex-col gap-2 rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <span>Questions about an internship listing or application?</span>
          <a
            href={`mailto:${support_email}`}
            className="inline-flex items-center gap-2 font-medium text-blue-700 transition-colors hover:text-blue-800"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            <span>{support_email}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
