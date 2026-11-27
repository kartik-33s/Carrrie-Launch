export interface StudentRegistration {
  id: string;
  fullName: string;
  email: string;
  college: string;
  course: string;
  graduationYear: string;
  skills: string[];
  internshipId?: string;
  internshipTitle?: string;
  companyName?: string;
  submittedAt: string;
}

export interface RegistrationFormValues {
  fullName: string;
  email: string;
  college: string;
  course: string;
  graduationYear: string;
  skillsText: string;
  internshipId: string;
}

export type RegistrationFormErrors = Partial<Record<keyof RegistrationFormValues, string>>;
