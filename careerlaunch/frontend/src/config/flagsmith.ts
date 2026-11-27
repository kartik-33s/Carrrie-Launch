import type {IInitConfig, ITraits} from '@flagsmith/flagsmith/types';
import type {
  ExperimentFlagMap,
  USER_TYPE_TRAIT_KEY,
  VisitorTraits,
} from '../types/experimentation';

export function getFlagsmithEnvironmentId(): string {
  return import.meta.env.VITE_FLAGSMITH_ENVIRONMENT_ID?.trim() ?? '';
}

export function getFlagsmithQaModeEnabled(): boolean {
  return import.meta.env.VITE_FLAGSMITH_QA_MODE?.trim().toLowerCase() === 'true';
}

export function createFlagsmithInitOptions(
  environmentID: string,
  identity: string,
  traits?: VisitorTraits,
): IInitConfig<ExperimentFlagMap, typeof USER_TYPE_TRAIT_KEY> {
  return {
    environmentID,
    identity,
    ...(traits ? {traits: traits as unknown as ITraits<typeof USER_TYPE_TRAIT_KEY>} : {}),
    enableEvents: true,
  };
}
