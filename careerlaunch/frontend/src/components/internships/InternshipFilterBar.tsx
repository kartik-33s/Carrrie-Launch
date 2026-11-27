import {RotateCcw, Search} from 'lucide-react';
import type {InternshipFilters} from '../../types/internship';

interface InternshipFilterBarProps {
  filters: InternshipFilters;
  locations: string[];
  categories: string[];
  types: string[];
  onFilterChange: <K extends keyof InternshipFilters>(
    key: K,
    value: InternshipFilters[K],
  ) => void;
  onReset: () => void;
}

export function InternshipFilterBar({
  filters,
  locations,
  categories,
  types,
  onFilterChange,
  onReset,
}: InternshipFilterBarProps) {
  const hasActiveFilters =
    filters.query.trim() !== '' ||
    filters.location !== 'all' ||
    filters.category !== 'all' ||
    filters.type !== 'all';

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <div className="md:col-span-5">
          <label htmlFor="internship-search" className="block text-xs font-medium text-slate-600">
            Search role, company, or skill
          </label>
          <div className="relative mt-1.5">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="internship-search"
              type="search"
              value={filters.query}
              onChange={(event) => onFilterChange('query', event.target.value)}
              placeholder="e.g. React, Python, Northstar..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
        </div>

        <div className="md:col-span-2">
          <label htmlFor="filter-location" className="block text-xs font-medium text-slate-600">
            Location
          </label>
          <select
            id="filter-location"
            value={filters.location}
            onChange={(event) => onFilterChange('location', event.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          >
            <option value="all">All locations</option>
            {locations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="filter-category" className="block text-xs font-medium text-slate-600">
            Category
          </label>
          <select
            id="filter-category"
            value={filters.category}
            onChange={(event) => onFilterChange('category', event.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
          >
            <option value="all">All categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label htmlFor="filter-type" className="block text-xs font-medium text-slate-600">
            Internship Type
          </label>
          <select
            id="filter-type"
            value={filters.type}
            onChange={(event) => onFilterChange('type', event.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-600/15"
          >
            <option value="all">All types</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      {hasActiveFilters && (
        <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-700 hover:text-purple-800 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset filters</span>
          </button>
        </div>
      )}
    </div>
  );
}
