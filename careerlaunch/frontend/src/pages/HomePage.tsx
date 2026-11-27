import {FeaturedInternshipsSection} from '../components/home/FeaturedInternshipsSection';
import {HeroSection} from '../components/home/HeroSection';
import {HowItWorksSection} from '../components/home/HowItWorksSection';
import {TestimonialsSection} from '../components/home/TestimonialsSection';
import {WhyChooseSection} from '../components/home/WhyChooseSection';
import {useCareerLaunchConfig} from '../hooks/useCareerLaunchConfig';
import type {Internship} from '../types/internship';
import type {PageRoute} from '../types/navigation';

interface HomePageProps {
  internships: Internship[];
  onNavigate: (route: PageRoute) => void;
}

export function HomePage({internships, onNavigate}: HomePageProps) {
  const {show_featured_section} = useCareerLaunchConfig();

  return (
    <div>
      <HeroSection featuredInternships={internships} onNavigate={onNavigate} />
      {show_featured_section ? (
        <FeaturedInternshipsSection internships={internships} onNavigate={onNavigate} />
      ) : null}
      <WhyChooseSection />
      <HowItWorksSection onNavigate={onNavigate} />
      <TestimonialsSection />
    </div>
  );
}
