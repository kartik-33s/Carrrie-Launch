interface HeroHeadlineProps {
  text?: string;
}

/**
 * Dedicated headline component kept isolated so experimentation flags
 * (such as Flagsmith) can later inject headline copy cleanly.
 */
export function HeroHeadline({text = 'Find Your Next Internship'}: HeroHeadlineProps) {
  return (
    <h1 className="font-display text-4xl font-bold tracking-tight text-slate-900 text-balance sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]">
      {text}
    </h1>
  );
}
