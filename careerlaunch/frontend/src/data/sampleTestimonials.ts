export interface SampleTestimonial {
  id: string;
  studentName: string;
  college: string;
  graduationClass: string;
  outcomeRole: string;
  quote: string;
}

/**
 * Sample testimonials clearly labelled as placeholder content for the UI preview.
 */
export const SAMPLE_TESTIMONIALS: SampleTestimonial[] = [
  {
    id: 'test-1',
    studentName: 'Aarav Mehta',
    college: 'B.Tech Computer Science, National Institute of Technology',
    graduationClass: 'Class of 2027',
    outcomeRole: 'Sample Outcome · Frontend Engineering Intern',
    quote:
      'Filtering by skill stack and work mode saved me hours every week. Having clear role expectations up front made preparing my portfolio straightforward.',
  },
  {
    id: 'test-2',
    studentName: 'Elena Alvarez',
    college: 'B.S. Data Science, State University',
    graduationClass: 'Class of 2026',
    outcomeRole: 'Sample Outcome · Data Analytics Intern',
    quote:
      'Instead of digging through cluttered job boards, I found verified student roles organized by duration, required tools, and remote availability.',
  },
  {
    id: 'test-3',
    studentName: 'Priya Nair',
    college: 'B.Des Interaction Design, Institute of Design',
    graduationClass: 'Class of 2027',
    outcomeRole: 'Sample Outcome · Product Design Intern',
    quote:
      'The single registration profile let me highlight my Figma and research skills cleanly without re-entering the same academic details.',
  },
];
