export type InternshipType = 'Remote' | 'Hybrid' | 'On-site';

export type InternshipCategory =
  | 'Software Engineering'
  | 'Data Science'
  | 'Product Design'
  | 'Product Management'
  | 'Marketing & Growth';

export interface Internship {
  id: string;
  title: string;
  company: string;
  location: string;
  category: InternshipCategory | (string & {});
  type: InternshipType | (string & {});
  duration: string;
  stipend?: string;
  postedLabel: string;
  featured: boolean;
  summary: string;
  description: string;
  responsibilities: string[];
  requiredSkills: string[];
}

export interface InternshipFilters {
  query: string;
  location: string;
  category: string;
  type: string;
}
