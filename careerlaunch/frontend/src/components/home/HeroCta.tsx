import {ArrowRight} from 'lucide-react';
import {useRef} from 'react';
import {useExperimentTracker} from '../experimentation/CareerLaunchFlagsmithProvider';

interface HeroCtaProps {
  label?: string;
  onClick: () => void;
}

/**
 * Dedicated CTA component kept separate from HeroHeadline.
 * Preserves the exact default CTA appearance, guards against duplicate click
 * events from repeated handler execution, and flushes cta_clicked safely.
 */
export function HeroCta({label = 'Explore Internships', onClick}: HeroCtaProps) {
  const {trackCtaClicked} = useExperimentTracker();
  const hasTriggeredRef = useRef(false);

  const handleClick = () => {
    if (!hasTriggeredRef.current) {
      hasTriggeredRef.current = true;
      void trackCtaClicked();
    }
    onClick();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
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
