import {useFlags} from '@flagsmith/flagsmith/react';
import {useMemo} from 'react';
import {parseCareerLaunchConfig} from '../config/remoteConfig';
import {
  REMOTE_CONFIG_FLAG_KEY,
  type CareerLaunchRemoteConfig,
  type ExperimentFlagMap,
} from '../types/experimentation';

export function useCareerLaunchConfig(): CareerLaunchRemoteConfig {
  const flags = useFlags<keyof ExperimentFlagMap>([REMOTE_CONFIG_FLAG_KEY]);
  const remoteConfigFlag = flags[REMOTE_CONFIG_FLAG_KEY];
  const rawValue = remoteConfigFlag?.value;
  const isEnabled = remoteConfigFlag?.enabled ?? false;

  return useMemo(
    () => parseCareerLaunchConfig(rawValue, isEnabled),
    [rawValue, isEnabled],
  );
}
