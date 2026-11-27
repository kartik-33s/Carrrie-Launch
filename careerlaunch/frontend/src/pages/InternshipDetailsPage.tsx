import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {ApiError} from '../services/apiClient';
import {fetchInternshipById} from '../services/internshipService';
import type {Internship} from '../types/internship';
import type {PageRoute} from '../types/navigation';

interface InternshipDetailsPageProps {
  internship: Internship | undefined;
  internshipId?: string;
  onNavigate: (route: PageRoute) => void;
  isCatalogLoading?: boolean;
  catalogError?: string | null;
  detailLoader?: (id: string, signal?: AbortSignal) => Promise<Internship>;
}

export function InternshipDetailsPage({
  internship,
  internshipId,
  onNavigate,
  isCatalogLoading = false,
  catalogError = null,
  detailLoader = fetchInternshipById,
}: InternshipDetailsPageProps) {
  const [loadedDetail, setLoadedDetail] = useState<Internship | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const loadDetail = useCallback(
    async (targetId: string, signal?: AbortSignal) => {
      setIsDetailLoading(true);
      setDetailError(null);
      setNotFound(false);

      try {
        const fetched = await detailLoader(targetId, signal);
        if (!signal?.aborted) {
          setLoadedDetail(fetched);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (!signal?.aborted) {
          if (err instanceof ApiError && (err.status === 404 || err.status === 422)) {
            setNotFound(true);
          } else if (err instanceof ApiError) {
            setDetailError(err.detail);
          } else if (err instanceof Error) {
            setDetailError(err.message);
          } else {
            setDetailError('Unable to load internship details.');
          }
        }
      } finally {
        if (!signal?.aborted) {
          setIsDetailLoading(false);
        }
      }
    },
    [detailLoader],
  );

  useEffect(() => {
    setLoadedDetail(null);
    setDetailError(null);
    setNotFound(false);

    if (!internshipId || !/^\d+$/.test(internshipId.trim())) {
      return;
    }

    const controller = new AbortController();
    void loadDetail(internshipId.trim(), controller.signal);
    return () => controller.abort();
  }, [internshipId, loadDetail]);

  const resolvedInternship = loadedDetail ?? internship;
  const effectiveLoading = !resolvedInternship && (isDetailLoading || isCatalogLoading);
  const effectiveError = !resolvedInternship ? (detailError ?? catalogError) : null;

  if (effectiveLoading) {
    return (
      <div className="bg-slate-50/70 py-12">
        <div
          role="status"
          aria-label="Loading internship details"
          className="mx-auto max-w-4xl px-6"
        >
          <div className="h-5 w-36 rounded bg-slate-200 animate-pulse" />
          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-8 space-y-6 animate-pulse">
            <div className="h-7 w-2/3 rounded bg-slate-200" />
            <div className="h-4 w-1/3 rounded bg-slate-100" />
            <div className="h-20 rounded-lg bg-slate-100" />
            <div className="h-28 rounded-lg bg-slate-100" />
          </div>
        </div>
      </div>
    );
  }

  if (effectiveError && !notFound) {
    return (
      <div className="bg-slate-50/70 py-16">
        <div className="mx-auto max-w-3xl px-6 text-center">
          <div role="alert" className="rounded-xl border border-red-200 bg-white p-10">
            <AlertCircle className="mx-auto h-7 w-7 text-red-600" aria-hidden="true" />
            <h1 className="mt-3 font-display text-2xl font-bold text-slate-900">
              Unable to Load Internship
            </h1>
            <p className="mt-2 text-sm text-slate-600">{effectiveError}</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {internshipId && /^\d+$/.test(internshipId.trim()) ? (
                <button
                  type="button"
                  onClick={() => void loadDetail(internshipId.trim())}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => onNavigate({name: 'internships'})}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Internships</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!resolvedInternship || notFound) {
    return (
      <div className="bg-slate-50/70 py-16">
        <div className="mx-auto max-w-3xl px-6 text-center">
          <div className="rounded-xl border border-slate-200 bg-white p-10">
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Internship Not Found
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              The selected internship listing could not be located or is no longer active.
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
                <span>{resolvedInternship.category}</span>
                <span aria-hidden="true">·</span>
                <span>{resolvedInternship.type}</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-500">{resolvedInternship.postedLabel}</span>
              </div>

              <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {resolvedInternship.title}
              </h1>

              <p className="mt-2 inline-flex items-center gap-2 text-base font-semibold text-blue-700">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                <span>{resolvedInternship.company}</span>
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                onNavigate({name: 'register', internshipId: resolvedInternship.id})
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
                {resolvedInternship.location} ({resolvedInternship.type})
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>Duration</span>
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {resolvedInternship.duration}
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Layers className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{resolvedInternship.stipend ? 'Compensation' : 'Category'}</span>
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {resolvedInternship.stipend || resolvedInternship.category}
              </dd>
            </div>
          </dl>

          <section className="mt-8 space-y-3">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Role Description
            </h2>
            <p className="text-sm leading-relaxed text-slate-700 sm:text-base">
              {resolvedInternship.description}
            </p>
          </section>

          {resolvedInternship.responsibilities.length > 0 ? (
            <section className="mt-8 space-y-3">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Key Responsibilities
              </h2>
              <ul className="space-y-2.5 text-sm text-slate-700">
                {resolvedInternship.responsibilities.map((item) => (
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
          ) : null}

          <section className="mt-8 space-y-3">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Required Skills
            </h2>
            <div className="flex flex-wrap gap-2">
              {resolvedInternship.requiredSkills.map((skill) => (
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
                onNavigate({name: 'register', internshipId: resolvedInternship.id})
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
