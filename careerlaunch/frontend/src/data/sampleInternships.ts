import type {Internship} from '../types/internship';

/**
 * Sample internship listings used for frontend UI preview until the
 * FastAPI + PostgreSQL backend endpoints are connected.
 */
export const SAMPLE_INTERNSHIPS: Internship[] = [
  {
    id: 'int-frontend-northstar',
    title: 'Frontend Engineering Intern',
    company: 'Northstar Cloud',
    location: 'Bengaluru',
    category: 'Software Engineering',
    type: 'Hybrid',
    duration: '12 weeks',
    stipend: '$1,200 / mo (sample)',
    postedLabel: 'Sample listing',
    featured: true,
    summary:
      'Build accessible React and TypeScript interfaces for developer analytics workflows alongside senior product engineers.',
    description:
      'Join the Northstar Cloud web platform team for a 12-week summer internship focused on building fast, responsive dashboard interfaces. You will collaborate with designers and backend engineers to ship production components, write clean TypeScript modules, and improve page responsiveness across desktop and mobile viewports.',
    responsibilities: [
      'Implement modular React components with TypeScript and Tailwind CSS.',
      'Integrate REST endpoints and handle loading, empty, and error states cleanly.',
      'Participate in weekly code reviews and design critiques.',
    ],
    requiredSkills: ['React', 'TypeScript', 'Tailwind CSS', 'Git', 'REST APIs'],
  },
  {
    id: 'int-backend-veridian',
    title: 'Backend API Intern (Python & FastAPI)',
    company: 'Veridian Labs',
    location: 'Remote',
    category: 'Software Engineering',
    type: 'Remote',
    duration: '16 weeks',
    stipend: '$1,400 / mo (sample)',
    postedLabel: 'Sample listing',
    featured: true,
    summary:
      'Design FastAPI services, PostgreSQL queries, and automated endpoint tests for student credential verification.',
    description:
      'Veridian Labs is seeking a computer science or engineering student to help expand our core Python API services. You will author Pydantic schemas, optimize SQL queries in PostgreSQL, and collaborate on clean API documentation for internal and partner consumers.',
    responsibilities: [
      'Develop typed FastAPI routes with clear request/response schemas.',
      'Write unit and integration tests for core API workflows.',
      'Document endpoints and assist with database migration scripts.',
    ],
    requiredSkills: ['Python', 'FastAPI', 'PostgreSQL', 'SQL', 'Pytest'],
  },
  {
    id: 'int-design-lattice',
    title: 'Product Design Intern',
    company: 'LatticeWorks Studio',
    location: 'Mumbai',
    category: 'Product Design',
    type: 'Hybrid',
    duration: '10 weeks',
    stipend: '$1,000 / mo (sample)',
    postedLabel: 'Sample listing',
    featured: true,
    summary:
      'Craft wireframes, interactive prototypes, and design system tokens for collaborative education software.',
    description:
      'Work directly with our lead product designer to research student workflows, refine onboarding flows, and maintain reusable Figma component libraries used across web and mobile surfaces.',
    responsibilities: [
      'Translate student user interviews into clear user flows and wireframes.',
      'Build clickable Figma prototypes for usability testing sessions.',
      'Partner with frontend developers to verify spacing, contrast, and typography.',
    ],
    requiredSkills: ['Figma', 'User Research', 'Wireframing', 'Design Systems', 'Prototyping'],
  },
  {
    id: 'int-data-crestline',
    title: 'Data Science & Analytics Intern',
    company: 'Crestline Mobility',
    location: 'Hyderabad',
    category: 'Data Science',
    type: 'On-site',
    duration: '12 weeks',
    stipend: '$1,300 / mo (sample)',
    postedLabel: 'Sample listing',
    featured: true,
    summary:
      'Analyze campus transit patterns, build forecasting notebooks, and surface clean KPI dashboards for operations.',
    description:
      'Help Crestline Mobility turn daily fleet telemetry into actionable routing insights. You will clean real-world datasets using Python and SQL, validate statistical models, and communicate findings clearly to operations leads.',
    responsibilities: [
      'Clean and aggregate large time-series datasets with SQL and pandas.',
      'Evaluate forecasting accuracy and document feature assumptions.',
      'Present weekly analytical summaries to product and operations teams.',
    ],
    requiredSkills: ['Python', 'SQL', 'Pandas', 'Statistics', 'Data Visualization'],
  },
  {
    id: 'int-pm-harbor',
    title: 'Associate Product Management Intern',
    company: 'HarborPay',
    location: 'Remote',
    category: 'Product Management',
    type: 'Remote',
    duration: '12 weeks',
    stipend: '$1,250 / mo (sample)',
    postedLabel: 'Sample listing',
    featured: false,
    summary:
      'Support feature discovery, write crisp product specs, and track student onboarding funnel metrics.',
    description:
      'Partner with HarborPay product managers across discovery, specification writing, and launch readiness. You will synthesize user feedback, prioritize backlog improvements, and coordinate cross-functional sprints.',
    responsibilities: [
      'Draft structured product requirement documents with clear acceptance criteria.',
      'Audit onboarding drop-off points and propose experiment hypotheses.',
      'Coordinate QA sign-off ahead of biweekly releases.',
    ],
    requiredSkills: ['Product Specs', 'SQL', 'User Interviews', 'Analytics', 'Roadmapping'],
  },
  {
    id: 'int-fullstack-kestrel',
    title: 'Full-Stack Software Intern',
    company: 'Kestrel AI Systems',
    location: 'Austin',
    category: 'Software Engineering',
    type: 'On-site',
    duration: '14 weeks',
    stipend: '$1,600 / mo (sample)',
    postedLabel: 'Sample listing',
    featured: false,
    summary:
      'Ship end-to-end features spanning React interfaces and Python microservices in an agile product squad.',
    description:
      'At Kestrel AI Systems, full-stack interns own meaningful customer-facing workflows from database schema design to React UI polish. Ideal for students comfortable working across TypeScript and Python.',
    responsibilities: [
      'Build responsive frontend views and connect them to backend endpoints.',
      'Implement input validation and structured error handling across services.',
      'Maintain clean documentation for local development and testing.',
    ],
    requiredSkills: ['TypeScript', 'React', 'Python', 'PostgreSQL', 'Docker'],
  },
  {
    id: 'int-growth-clearview',
    title: 'Product Marketing & Growth Intern',
    company: 'Clearview EdTech',
    location: 'New York',
    category: 'Marketing & Growth',
    type: 'Hybrid',
    duration: '10 weeks',
    stipend: '$1,100 / mo (sample)',
    postedLabel: 'Sample listing',
    featured: false,
    summary:
      'Run campus outreach campaigns, write product launch briefs, and measure student sign-up conversion.',
    description:
      'Join Clearview EdTech to connect college students with skill-building tools. You will craft clear campaign copy, manage university ambassador outreach, and report weekly channel performance.',
    responsibilities: [
      'Author landing page copy and student newsletter campaigns.',
      'Track referral attribution and landing page conversion rates.',
      'Coordinate virtual campus workshops with student organizations.',
    ],
    requiredSkills: ['Copywriting', 'Campaign Analytics', 'SEO', 'Content Strategy', 'Spreadsheets'],
  },
  {
    id: 'int-ml-solstice',
    title: 'Applied Machine Learning Intern',
    company: 'Solstice Health',
    location: 'Remote',
    category: 'Data Science',
    type: 'Remote',
    duration: '16 weeks',
    stipend: '$1,500 / mo (sample)',
    postedLabel: 'Sample listing',
    featured: false,
    summary:
      'Prototype document classification pipelines and evaluate model precision on anonymized clinical records.',
    description:
      'Work alongside applied scientists at Solstice Health to benchmark NLP classification models, build reproducible evaluation scripts, and package inference endpoints for internal clinical reviewers.',
    responsibilities: [
      'Build reproducible training and evaluation notebooks in Python.',
      'Analyze precision/recall tradeoffs across document categories.',
      'Collaborate on lightweight FastAPI inference wrappers.',
    ],
    requiredSkills: ['Python', 'Scikit-Learn', 'NLP', 'PyTorch', 'FastAPI'],
  },
];
