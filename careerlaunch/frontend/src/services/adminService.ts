import type {StudentRegistration} from '../types/registration';
import {apiGet} from './apiClient';

export interface BackendAdminOverviewResponse {
  total_internships: number;
  active_internships: number;
  total_registrations: number;
  total_users: number;
}

export interface BackendAdminRegistrationItem {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  college: string;
  course: string;
  graduation_year: number;
  skills: string[];
  internship_id: number | null;
  internship_title: string | null;
  company_name: string | null;
  experiment_identity: string | null;
  created_at: string;
}

export function mapBackendAdminRegistration(
  item: BackendAdminRegistrationItem,
): StudentRegistration {
  return {
    id: String(item.id),
    fullName: item.full_name,
    email: item.email,
    college: item.college,
    course: item.course,
    graduationYear: String(item.graduation_year),
    skills: Array.isArray(item.skills) ? item.skills : [],
    internshipId: item.internship_id !== null ? String(item.internship_id) : undefined,
    internshipTitle: item.internship_title ?? undefined,
    companyName: item.company_name ?? undefined,
    submittedAt: item.created_at.slice(0, 10),
  };
}

export async function fetchAdminOverview(
  signal?: AbortSignal,
): Promise<BackendAdminOverviewResponse> {
  return apiGet<BackendAdminOverviewResponse>('/api/admin/overview', signal);
}

export async function fetchAdminRegistrations(
  limit = 50,
  signal?: AbortSignal,
): Promise<StudentRegistration[]> {
  const items = await apiGet<BackendAdminRegistrationItem[]>(
    `/api/admin/registrations?limit=${encodeURIComponent(String(limit))}`,
    signal,
  );
  return items.map(mapBackendAdminRegistration);
}
