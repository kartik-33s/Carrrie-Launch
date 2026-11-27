import {ArrowRight} from 'lucide-react';

interface HeroCtaProps {
  label?: string;
  onClick: () => void;
}

/**
 * Dedicated CTA component kept separate from HeroHeadline for future
 * Flagsmith experimentation integration.
 */
export function HeroCta({label = 'Explore Internships', onClick}: HeroCtaProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:from-blue-700 hover:to-purple-700 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 cursor-pointer"
    >
      <span>{label}</span>
      <ArrowRight
        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
        aria-hidden="true"
      />
    </button>
  );
}
