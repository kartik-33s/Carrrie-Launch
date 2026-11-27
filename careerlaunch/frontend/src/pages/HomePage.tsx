import {FeaturedInternshipsSection} from '../components/home/FeaturedInternshipsSection';
import {HeroSection} from '../components/home/HeroSection';
import {HowItWorksSection} from '../components/home/HowItWorksSection';
import {TestimonialsSection} from '../components/home/TestimonialsSection';
import {WhyChooseSection} from '../components/home/WhyChooseSection';
import type {Internship} from '../types/internship';
import type {PageRoute} from '../types/navigation';

interface HomePageProps {
  internships: Internship[];
  onNavigate: (route: PageRoute) => void;
}

export function HomePage({internships, onNavigate}: HomePageProps) {
  return (
    <div>
      <HeroSection featuredInternships={internships} onNavigate={onNavigate} />
      <FeaturedInternshipsSection internships={internships} onNavigate={onNavigate} />
      <WhyChooseSection />
      <HowItWorksSection onNavigate={onNavigate} />
      <TestimonialsSection />
    </div>
  );
}
