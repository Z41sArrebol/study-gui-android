export type SyncConfig = { endpoint: string; token: string };

const SYNC_KEY = 'study-mobile:sync:v1';

export function loadSyncConfig(): SyncConfig {
  try {
    const saved = localStorage.getItem(SYNC_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<SyncConfig>;
      return { endpoint: parsed.endpoint || '', token: parsed.token || '' };
    }
  } catch {}
  return { endpoint: '', token: '' };
}

export function saveSyncConfig(config: SyncConfig): void {
  localStorage.setItem(SYNC_KEY, JSON.stringify(config));
}

export function isConfigured(): boolean {
  const config = loadSyncConfig();
  return Boolean(config.endpoint && config.token);
}

export function apiUrl(path: string): string {
  const config = loadSyncConfig();
  const base = config.endpoint.replace(/\/$/, '');
  return `${base}${path}`;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const config = loadSyncConfig();
  if (!config.endpoint || !config.token) {
    throw new Error('未配置云端服务地址或访问凭据');
  }
  const response = await fetch(apiUrl(path), {
    ...init,
    headers: {
      'x-parry-token': config.token,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
  });
  if (!response.ok) {
    let message = `请求失败（${response.status}）`;
    try {
      const payload = await response.json();
      if (payload?.error) message = payload.error;
    } catch {}
    const error: Error & { status?: number } = new Error(message);
    error.status = response.status;
    throw error;
  }
  return response.json() as Promise<T>;
}
