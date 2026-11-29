import type {StudentRegistration} from '../types/registration';
import {apiGet, apiPost} from './apiClient';

export interface BackendAdminOverviewResponse {
  total_internships: number;
  active_internships: number;
  total_registrations: number;
  total_users: number;
}

export interface BackendAdminUser {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  created_at: string;
  last_login_at: string | null;
}

export interface BackendAdminLoginResponse {
  success: boolean;
  admin: BackendAdminUser;
  session_expires_at: string;
  detail: string;
}

export interface BackendAdminLogoutResponse {
  success: boolean;
  detail: string;
}

export interface BackendAdminMeResponse {
  admin: BackendAdminUser;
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

export interface BackendAdminRegistrationsPaginatedResponse {
  items: BackendAdminRegistrationItem[];
  total_count: number;
  total_pages: number;
  has_next: boolean;
  current_page: number;
}

export interface PaginatedStudentRegistrations {
  items: StudentRegistration[];
  totalCount: number;
  totalPages: number;
  hasNext: boolean;
  currentPage: number;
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

export async function fetchAdminRegistrationsPaginated(
  page = 1,
  pageSize = 50,
  signal?: AbortSignal,
): Promise<PaginatedStudentRegistrations> {
  const payload = await apiGet<
    BackendAdminRegistrationsPaginatedResponse | BackendAdminRegistrationItem[]
  >(
    `/api/admin/registrations?page=${encodeURIComponent(String(page))}&page_size=${encodeURIComponent(String(pageSize))}`,
    signal,
  );

  if (Array.isArray(payload)) {
    return {
      items: payload.map(mapBackendAdminRegistration),
      totalCount: payload.length,
      totalPages: 1,
      hasNext: false,
      currentPage: 1,
    };
  }

  return {
    items: (payload.items ?? []).map(mapBackendAdminRegistration),
    totalCount: payload.total_count,
    totalPages: payload.total_pages,
    hasNext: payload.has_next,
    currentPage: payload.current_page,
  };
}

export async function fetchAdminRegistrations(
  pageSize = 50,
  signal?: AbortSignal,
  page = 1,
): Promise<StudentRegistration[]> {
  const result = await fetchAdminRegistrationsPaginated(page, pageSize, signal);
  return result.items;
}

export async function adminLogin(
  usernameOrEmail: string,
  password: string,
  signal?: AbortSignal,
): Promise<BackendAdminLoginResponse> {
  return apiPost<BackendAdminLoginResponse, {username_or_email: string; password: string}>(
    '/api/admin/login',
    {username_or_email: usernameOrEmail, password},
    signal,
  );
}

export async function adminLogout(signal?: AbortSignal): Promise<BackendAdminLogoutResponse> {
  return apiPost<BackendAdminLogoutResponse, Record<string, never>>('/api/admin/logout', {}, signal);
}

export async function fetchCurrentAdmin(signal?: AbortSignal): Promise<BackendAdminMeResponse> {
  return apiGet<BackendAdminMeResponse>('/api/admin/me', signal);
}
