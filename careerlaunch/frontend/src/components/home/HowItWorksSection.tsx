import {ArrowRight} from 'lucide-react';
import type {PageRoute} from '../../types/navigation';

interface HowItWorksSectionProps {
  onNavigate: (route: PageRoute) => void;
}

const STEPS = [
  {
    step: '01',
    title: 'Discover Relevant Internships',
    description:
      'Filter the catalog by location, discipline category, and work mode to pinpoint roles aligned with your semester availability.',
  },
  {
    step: '02',
    title: 'Review Skills & Role Scope',
    description:
      'Inspect required tools, team responsibilities, and internship duration on a clean detail page before deciding to apply.',
  },
  {
    step: '03',
    title: 'Complete Student Registration',
    description:
      'Submit your college, course, graduation year, and skills in a single structured registration form with instant confirmation.',
  },
];

export function HowItWorksSection({onNavigate}: HowItWorksSectionProps) {
  return (
    <section
      aria-labelledby="how-it-works-heading"
      className="border-t border-slate-200 bg-slate-50/70 py-16"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-purple-700">Student Workflow</p>
            <h2
              id="how-it-works-heading"
              className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
            >
              How It Works
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Three direct steps from browsing open student roles to submitting your registration.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate({name: 'register'})}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-purple-700 transition-colors hover:text-purple-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Start registration</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-slate-200 bg-white p-6 transition-all duration-200 hover:border-blue-300"
            >
              <span className="font-mono text-sm font-semibold tabular-nums text-blue-700">
                {item.step}
              </span>
              <h3 className="mt-3 font-display text-lg font-semibold text-slate-900">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
