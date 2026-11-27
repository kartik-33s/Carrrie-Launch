import type {Internship} from '../types/internship';
import {apiGet} from './apiClient';

export interface BackendInternshipResponse {
  id: number;
  title: string;
  company: string;
  location: string;
  description: string;
  required_skills: string[];
  category: string;
  internship_type: string;
  duration: string;
  is_active: boolean;
  created_at: string;
}

export interface BackendInternshipListResponse {
  items: BackendInternshipResponse[];
  total: number;
}

export interface FetchInternshipsParams {
  search?: string;
  location?: string;
  category?: string;
  internship_type?: string;
  include_inactive?: boolean;
}

function buildSummary(description: string): string {
  const cleaned = description.trim();
  if (cleaned.length <= 155) {
    return cleaned;
  }
  const firstSentenceEnd = cleaned.indexOf('. ');
  if (firstSentenceEnd > 30 && firstSentenceEnd <= 155) {
    return cleaned.slice(0, firstSentenceEnd + 1);
  }
  return `${cleaned.slice(0, 152).trimEnd()}...`;
}

export function mapBackendInternship(
  item: BackendInternshipResponse,
  index = 0,
): Internship {
  const listedDate = item.created_at ? item.created_at.slice(0, 10) : '';
  return {
    id: String(item.id),
    title: item.title,
    company: item.company,
    location: item.location,
    category: item.category,
    type: item.internship_type,
    duration: item.duration,
    postedLabel: listedDate ? `Listed ${listedDate}` : 'Active listing',
    featured: item.is_active && index < 4,
    summary: buildSummary(item.description),
    description: item.description,
    responsibilities: [],
    requiredSkills: Array.isArray(item.required_skills) ? item.required_skills : [],
  };
}

export async function fetchInternships(
  params?: FetchInternshipsParams,
  signal?: AbortSignal,
): Promise<{items: Internship[]; total: number}> {
  const searchParams = new URLSearchParams();
  if (params?.search?.trim()) {
    searchParams.set('search', params.search.trim());
  }
  if (params?.location?.trim()) {
    searchParams.set('location', params.location.trim());
  }
  if (params?.category?.trim()) {
    searchParams.set('category', params.category.trim());
  }
  if (params?.internship_type?.trim()) {
    searchParams.set('internship_type', params.internship_type.trim());
  }
  if (params?.include_inactive) {
    searchParams.set('include_inactive', 'true');
  }

  const query = searchParams.toString();
  const path = query ? `/api/internships?${query}` : '/api/internships';
  const response = await apiGet<BackendInternshipListResponse>(path, signal);

  return {
    items: response.items.map((item, index) => mapBackendInternship(item, index)),
    total: response.total,
  };
}

export async function fetchInternshipById(
  internshipId: string | number,
  signal?: AbortSignal,
): Promise<Internship> {
  const normalizedId = String(internshipId).trim();
  const response = await apiGet<BackendInternshipResponse>(
    `/api/internships/${encodeURIComponent(normalizedId)}`,
    signal,
  );
  return mapBackendInternship(response, 0);
}
