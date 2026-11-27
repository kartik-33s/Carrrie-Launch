import {CheckCircle2, Compass, Layers, ShieldCheck} from 'lucide-react';

const BENEFITS = [
  {
    title: 'Clear Role Expectations',
    description:
      'Every listing separates core responsibilities, required technical skills, duration, and work format so students never guess what a team expects.',
    icon: Compass,
  },
  {
    title: 'Structured Skill Filtering',
    description:
      'Search across locations, categories, and remote, hybrid, or on-site tracks to narrow down internships that match your current coursework.',
    icon: Layers,
  },
  {
    title: 'Student-First Registration',
    description:
      'Submit your academic profile once—including college, course, graduation year, and skills—instead of filling repetitive multi-page portals.',
    icon: CheckCircle2,
  },
  {
    title: 'Built for Campus Recruiting',
    description:
      'Designed around college timelines and summer or semester cohorts with clear duration labels and structured applicant tracking.',
    icon: ShieldCheck,
  },
];

export function WhyChooseSection() {
  return (
    <section aria-labelledby="why-choose-heading" className="border-t border-slate-200 bg-white py-16">
      <div className="mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-blue-700">Platform Advantage</p>
          <h2
            id="why-choose-heading"
            className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
          >
            Why Choose CareerLaunch
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Built specifically for college students navigating their first engineering, product, or
            research internships.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-slate-200 bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-purple-300"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-blue-50 to-purple-50 text-blue-700">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
