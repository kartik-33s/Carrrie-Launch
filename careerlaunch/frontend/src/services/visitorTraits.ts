import {
  USER_TYPE_INTERNAL_QA,
  USER_TYPE_VISITOR,
  type VisitorTraits,
} from '../types/experimentation';

export const QA_SESSION_STORAGE_KEY = 'careerlaunch_dev_qa_mode';

export interface DetectInternalQaOptions {
  isDev?: boolean;
  envQaMode?: string;
  search?: string;
  storage?: Storage | null;
}

function safeGetStorageItem(storage: Storage | null | undefined, key: string): string | null {
  if (!storage) {
    return null;
  }
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetStorageItem(
  storage: Storage | null | undefined,
  key: string,
  value: string,
): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(key, value);
  } catch {
    // Ignore storage errors in restricted browser environments.
  }
}

function safeRemoveStorageItem(storage: Storage | null | undefined, key: string): void {
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage errors in restricted browser environments.
  }
}

/**
 * Recognizes internal QA visitors in Development environments only so QA traffic
 * can be segmented in Flagsmith (`user_type = internal_qa`) without polluting
 * normal visitor traffic or forcing Production experiment variants.
 *
 * Security boundary: client-controlled traits are never trusted in Production
 * and must never be used for authentication, admin authorization, or permissions.
 */
export function detectInternalQaUser(options: DetectInternalQaOptions = {}): boolean {
  const isDev = options.isDev ?? Boolean(import.meta.env.DEV);
  if (!isDev) {
    return false;
  }

  const search =
    options.search ?? (typeof window !== 'undefined' ? window.location.search : '');
  const storage =
    options.storage !== undefined
      ? options.storage
      : typeof window !== 'undefined'
        ? window.sessionStorage
        : null;
  const envQaMode = options.envQaMode ?? import.meta.env.VITE_FLAGSMITH_QA_MODE;

  if (search) {
    const params = new URLSearchParams(search);
    const userTypeParam = params.get('user_type')?.trim().toLowerCase();
    const qaParam = params.get('qa')?.trim().toLowerCase();

    if (userTypeParam === USER_TYPE_INTERNAL_QA || qaParam === 'true' || qaParam === '1') {
      safeSetStorageItem(storage, QA_SESSION_STORAGE_KEY, 'true');
      return true;
    }

    if (userTypeParam === USER_TYPE_VISITOR || qaParam === 'false' || qaParam === '0') {
      safeRemoveStorageItem(storage, QA_SESSION_STORAGE_KEY);
      return false;
    }
  }

  if (safeGetStorageItem(storage, QA_SESSION_STORAGE_KEY) === 'true') {
    return true;
  }

  return envQaMode?.trim().toLowerCase() === 'true';
}

export function getVisitorTraits(options: DetectInternalQaOptions = {}): VisitorTraits {
  return {
    user_type: detectInternalQaUser(options) ? USER_TYPE_INTERNAL_QA : USER_TYPE_VISITOR,
  };
}
