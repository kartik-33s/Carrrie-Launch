export type PageRoute =
  | {name: 'home'}
  | {name: 'internships'}
  | {name: 'internship-details'; internshipId: string}
  | {name: 'register'; internshipId?: string}
  | {name: 'registration-success'}
  | {name: 'admin'}
  | {name: 'admin-login'}
  | {name: 'analytics'};
