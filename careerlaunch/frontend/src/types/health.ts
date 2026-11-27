export interface HealthResponse {
  status: string;
  service: string;
  environment: string;
  version: string;
  timestamp: string;
}

export type ConnectionState = 'idle' | 'loading' | 'connected' | 'error';
