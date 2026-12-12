// Resolves the live Friends & Online Multiplayer server endpoint.
// Probes custom user override (if saved), then same-origin (direct Node/Cloud Run hosting),
// then all embedded Cloud Run endpoints baked at build time so exported APKs & static bundles stay connected.

declare const __EMBEDDED_GAME_SERVER_URL__: string;
declare const __EMBEDDED_GAME_SERVER_URLS__: string[];

const CUSTOM_SERVER_STORAGE_KEY = 'taime_custom_server_url';

function normalizeBaseUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  // Allow users to paste bare host:port or wss:// URLs and normalize cleanly to http(s)://
  if (/^wss:\/\//i.test(trimmed)) trimmed = `https://${trimmed.slice(6)}`;
  else if (/^ws:\/\//i.test(trimmed)) trimmed = `http://${trimmed.slice(5)}`;
  else if (!/^https?:\/\//i.test(trimmed) && /^[a-zA-Z0-9.-]+(:\d+)?$/.test(trimmed)) {
    const isLocalIp = /^(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(trimmed);
    trimmed = `${isLocalIp ? 'http' : 'https'}://${trimmed}`;
  }
  trimmed = trimmed.replace(/\/(ws|api(\/.*)?)$/i, '').replace(/\/+$/, '');
  if (!/^https?:\/\/[^/\s]+/i.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return '';
  }
}

const BUILT_IN_SERVER_URLS: readonly string[] = [
  'https://ais-pre-zbe2yfartyoip5vr2tr34p-84575065276.us-east1.run.app',
  'https://ais-dev-zbe2yfartyoip5vr2tr34p-84575065276.us-east1.run.app',
];

export function getCustomGameServerUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    return normalizeBaseUrl(window.localStorage.getItem(CUSTOM_SERVER_STORAGE_KEY) || '');
  } catch {
    return '';
  }
}

export function setCustomGameServerUrl(raw: string): string {
  const clean = normalizeBaseUrl(raw);
  if (typeof window !== 'undefined') {
    try {
      if (clean) {
        window.localStorage.setItem(CUSTOM_SERVER_STORAGE_KEY, clean);
      } else {
        window.localStorage.removeItem(CUSTOM_SERVER_STORAGE_KEY);
      }
    } catch {
      // ignore storage restrictions
    }
  }
  cachedResolvedBase = null;
  lastProbeSucceeded = false;
  return clean;
}

export function getEmbeddedServerCandidates(): string[] {
  const candidates: string[] = [];
  const pushUnique = (raw: unknown, allowLocal = false) => {
    const norm = normalizeBaseUrl(raw);
    if (!norm) return;
    if (!allowLocal && /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(norm)) return;
    if (!candidates.includes(norm)) {
      candidates.push(norm);
    }
  };

  const customUrl = getCustomGameServerUrl();
  if (customUrl) pushUnique(customUrl, true);

  const envUrl =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_GAME_SERVER_URL === 'string'
      ? import.meta.env.VITE_GAME_SERVER_URL
      : '';
  if (envUrl) pushUnique(envUrl);

  try {
    if (typeof __EMBEDDED_GAME_SERVER_URLS__ !== 'undefined' && Array.isArray(__EMBEDDED_GAME_SERVER_URLS__)) {
      for (const u of __EMBEDDED_GAME_SERVER_URLS__) {
        pushUnique(u);
      }
    }
  } catch {
    // ignore missing build define
  }

  try {
    if (typeof __EMBEDDED_GAME_SERVER_URL__ === 'string') {
      pushUnique(__EMBEDDED_GAME_SERVER_URL__);
    }
  } catch {
    // ignore missing build define
  }

  for (const builtIn of BUILT_IN_SERVER_URLS) {
    pushUnique(builtIn);
  }

  return candidates;
}

let cachedResolvedBase: string | null = null;
let lastProbeSucceeded = false;
let resolvePromise: Promise<string> | null = null;

export function isLastServerProbeReachable(): boolean {
  return lastProbeSucceeded;
}

export function getActiveServerHostLabel(): string {
  const base = cachedResolvedBase ?? getCachedGameServerBaseUrl();
  if (base) {
    try {
      return new URL(base).host;
    } catch {
      return base;
    }
  }
  if (typeof window !== 'undefined' && (window.location.protocol === 'http:' || window.location.protocol === 'https:')) {
    return window.location.host;
  }
  const first = getEmbeddedServerCandidates()[0];
  if (first) {
    try {
      return new URL(first).host;
    } catch {
      return first;
    }
  }
  return '';
}

async function probeHealthEndpoint(baseUrl: string, timeoutMs = 2500): Promise<boolean> {
  const url = baseUrl ? `${baseUrl}/api/health` : '/api/health';
  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    ac && typeof window !== 'undefined'
      ? window.setTimeout(() => ac.abort(), timeoutMs)
      : null;
  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      mode: baseUrl ? 'cors' : 'same-origin',
      ...(ac ? { signal: ac.signal } : {}),
    });
    if (!res.ok) return false;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return false;
    const data = (await res.json()) as { ok?: boolean };
    return data?.ok === true;
  } catch {
    return false;
  } finally {
    if (timer !== null && typeof window !== 'undefined') {
      window.clearTimeout(timer);
    }
  }
}

export async function resolveGameServerBaseUrl(forceRefresh = false): Promise<string> {
  if (!forceRefresh && cachedResolvedBase !== null && lastProbeSucceeded) {
    return cachedResolvedBase;
  }
  if (!forceRefresh && resolvePromise) {
    return resolvePromise;
  }

  resolvePromise = (async () => {
    const hasHttpOrigin =
      typeof window !== 'undefined' &&
      (window.location.protocol === 'http:' || window.location.protocol === 'https:');
    const isCapacitorOrAppAssets =
      typeof window !== 'undefined' &&
      /^(appassets\.androidplatform\.net|localhost)$/i.test(window.location.hostname) &&
      window.location.port === '';

    // 1. If user explicitly saved a custom server URL, probe it first
    const customUrl = getCustomGameServerUrl();
    if (customUrl) {
      const customOk = await probeHealthEndpoint(customUrl, 3000);
      if (customOk) {
        cachedResolvedBase = customUrl;
        lastProbeSucceeded = true;
        return customUrl;
      }
    }

    // 2. Probe same-origin first when served over real HTTP/HTTPS (skip portless APK WebViewAssetLoader)
    if (hasHttpOrigin && !isCapacitorOrAppAssets) {
      const sameOriginOk = await probeHealthEndpoint('', 2400);
      if (sameOriginOk) {
        cachedResolvedBase = '';
        lastProbeSucceeded = true;
        return '';
      }
    }

    // 3. Probe all embedded live Cloud Run endpoints in parallel (generous timeout for cold start)
    const candidates = getEmbeddedServerCandidates().filter((candidate) => {
      if (candidate === customUrl) return false;
      if (
        hasHttpOrigin &&
        !isCapacitorOrAppAssets &&
        typeof window !== 'undefined' &&
        candidate.toLowerCase() === window.location.origin.toLowerCase()
      ) {
        return false;
      }
      // Prevent mixed-content HTTP fetch from HTTPS pages (browsers always block it)
      if (
        typeof window !== 'undefined' &&
        window.location.protocol === 'https:' &&
        /^http:\/\//i.test(candidate)
      ) {
        return false;
      }
      return true;
    });

    if (candidates.length > 0) {
      try {
        const winner = await Promise.any(
          candidates.map(async (candidate) => {
            const ok = await probeHealthEndpoint(candidate, 4500);
            if (!ok) throw new Error('unreachable');
            return candidate;
          })
        );
        cachedResolvedBase = winner;
        lastProbeSucceeded = true;
        return winner;
      } catch {
        // None reachable right now
      }
    }

    // Do NOT lock cachedResolvedBase to a broken endpoint so next attempt re-probes cleanly
    lastProbeSucceeded = false;
    cachedResolvedBase = null;
    if (customUrl) return customUrl;
    if (hasHttpOrigin && !isCapacitorOrAppAssets) return '';
    return candidates[0] ?? getEmbeddedServerCandidates()[0] ?? '';
  })().finally(() => {
    resolvePromise = null;
  });

  return resolvePromise;
}

export function getCachedGameServerBaseUrl(): string {
  if (cachedResolvedBase !== null) return cachedResolvedBase;
  const customUrl = getCustomGameServerUrl();
  if (customUrl) return customUrl;
  if (typeof window !== 'undefined') {
    const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
    const isApkWebView =
      /^(appassets\.androidplatform\.net|localhost)$/i.test(window.location.hostname) &&
      window.location.port === '';
    if (!isHttp || isApkWebView) {
      return getEmbeddedServerCandidates()[0] ?? '';
    }
  }
  return '';
}

export function buildApiUrl(apiPath: string, baseOverride?: string): string {
  const cleanPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const base = baseOverride !== undefined ? baseOverride : getCachedGameServerBaseUrl();
  return base ? `${base}${cleanPath}` : cleanPath;
}

export function buildWsUrl(baseOverride?: string): string | null {
  if (typeof window === 'undefined') return null;
  const base = baseOverride !== undefined ? baseOverride : getCachedGameServerBaseUrl();
  if (base) {
    try {
      const parsed = new URL(base);
      const proto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${proto}//${parsed.host}/ws`;
    } catch {
      // Fall through to window.location
    }
  }
  const isApkWebView =
    /^(appassets\.androidplatform\.net|localhost)$/i.test(window.location.hostname) &&
    window.location.port === '';
  if (
    !isApkWebView &&
    (window.location.protocol === 'http:' || window.location.protocol === 'https:')
  ) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }
  const fallback = getEmbeddedServerCandidates()[0];
  if (fallback) {
    try {
      const parsed = new URL(fallback);
      const proto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${proto}//${parsed.host}/ws`;
    } catch {
      return null;
    }
  }
  return null;
}
