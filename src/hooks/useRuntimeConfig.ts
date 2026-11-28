import { useEffect, useState } from 'react';
import { defaultRuntimeConfig, getRuntimeConfig, loadRuntimeConfig, type RuntimeConfig } from '@/firebase/remote-config';

export function useRuntimeConfig(): RuntimeConfig {
  const [cfg, setCfg] = useState<RuntimeConfig>(getRuntimeConfig() ?? defaultRuntimeConfig);
  useEffect(() => {
    let alive = true;
    void loadRuntimeConfig().then((c) => alive && setCfg(c));
    return () => { alive = false; };
  }, []);
  return cfg;
}
