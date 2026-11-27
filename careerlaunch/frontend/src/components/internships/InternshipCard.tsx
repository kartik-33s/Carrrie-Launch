import {ArrowRight, Building2, Clock, MapPin} from 'lucide-react';
import type {Internship} from '../../types/internship';

interface InternshipCardProps {
  internship: Internship;
  onViewDetails: (internshipId: string) => void;
  onApply: (internshipId: string) => void;
}

export function InternshipCard({internship, onViewDetails, onApply}: InternshipCardProps) {
  return (
    <article className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md">
      <div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
          <span className="text-purple-700">{internship.category}</span>
          <span aria-hidden="true">·</span>
          <span>{internship.type}</span>
          <span aria-hidden="true">·</span>
          <span>{internship.postedLabel}</span>
        </div>

        <h3 className="mt-2.5 font-display text-lg font-semibold text-slate-900">
          <button
            type="button"
            onClick={() => onViewDetails(internship.id)}
            className="text-left hover:text-blue-700 transition-colors cursor-pointer"
          >
            {internship.title}
          </button>
        </h3>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
            <Building2 className="h-4 w-4 text-blue-600" aria-hidden="true" />
            {internship.company}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
            {internship.location}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
            {internship.duration}
          </span>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">{internship.summary}</p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {internship.requiredSkills.slice(0, 4).map((skill) => (
            <span
              key={skill}
              className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
            >
              {skill}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={() => onViewDetails(internship.id)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 transition-colors hover:text-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>View Details</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onApply(internship.id)}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Apply Now
        </button>
      </div>
    </article>
  );
}
