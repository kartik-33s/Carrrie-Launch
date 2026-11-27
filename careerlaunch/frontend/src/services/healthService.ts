import type {HealthResponse} from '../types/health';
import {apiGet} from './apiClient';

export async function fetchBackendHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiGet<HealthResponse>('/api/health', signal);
}
