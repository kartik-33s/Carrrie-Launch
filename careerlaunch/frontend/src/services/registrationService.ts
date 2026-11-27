import {apiPost} from './apiClient';

export interface BackendRegistrationCreatePayload {
  full_name: string;
  email: string;
  college: string;
  course: string;
  graduation_year: number;
  skills: string[];
  internship_id: number | null;
  experiment_identity: string;
}

export interface BackendRegistrationResponse {
  id: number;
  user_id: number;
  internship_id: number | null;
  experiment_identity: string | null;
  created_at: string;
  user: {
    id: number;
    full_name: string;
    email: string;
    college: string;
    course: string;
    graduation_year: number;
    skills: string[];
    created_at: string;
  };
  internship: {
    id: number;
    title: string;
    company: string;
    location: string;
    internship_type: string;
    duration: string;
  } | null;
}

export async function submitStudentRegistration(
  payload: BackendRegistrationCreatePayload,
  signal?: AbortSignal,
): Promise<BackendRegistrationResponse> {
  return apiPost<BackendRegistrationResponse, BackendRegistrationCreatePayload>(
    '/api/registrations',
    payload,
    signal,
  );
}
