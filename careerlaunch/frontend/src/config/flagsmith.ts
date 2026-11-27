import type {IInitConfig} from '@flagsmith/flagsmith/types';
import type {ExperimentFlagMap} from '../types/experimentation';

export function getFlagsmithEnvironmentId(): string {
  return import.meta.env.VITE_FLAGSMITH_ENVIRONMENT_ID?.trim() ?? '';
}

export function createFlagsmithInitOptions(
  environmentID: string,
  identity: string,
): IInitConfig<ExperimentFlagMap> {
  return {
    environmentID,
    identity,
    enableEvents: true,
  };
}
