import fs from "fs";
import path from "path";
import http from "http";
import https from "https";
import tls from "tls";
import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from "axios";

export const httpAgent = new http.Agent({
  keepAlive: true,
  maxSockets: 50,
  maxFreeSockets: 10,
  timeout: 60000
});

export const httpsAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 50,
  maxFreeSockets: 10,
  timeout: 60000
});

interface ParsedProxy {
  protocol: string;
  host: string;
  port: number;
}

function parseProxyUrl(raw?: string): ParsedProxy | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    return {
      protocol: parsed.protocol.replace(":", "") || "http",
      host: parsed.hostname,
      port: parsed.port ? parseInt(parsed.port, 10) : parsed.protocol === "https:" ? 443 : 80
    };
  } catch {
    return null;
  }
}

const FALLBACK_PROXY = parseProxyUrl(process.env.FALLBACK_PROXY_URL);

const proxyHttpAgent = new http.Agent({
  keepAlive: true,
  maxSockets: 30,
  maxFreeSockets: 5,
  timeout: 60000
});

class HttpsConnectProxyAgent extends https.Agent {
  private proxyHost: string;
  private proxyPort: number;

  constructor(proxyHost: string, proxyPort: number) {
    super({ keepAlive: false, timeout: 60000 });
    this.proxyHost = proxyHost;
    this.proxyPort = proxyPort;
  }

  // @ts-expect-error Node Agent supports async callback signature for createConnection
  createConnection(options: any, callback: (err: Error | null, socket?: tls.TLSSocket) => void): void {
    const targetHost = options.host || options.hostname;
    const targetPort = options.port || 443;
    const connectReq = http.request({
      host: this.proxyHost,
      port: this.proxyPort,
      method: "CONNECT",
      path: `${targetHost}:${targetPort}`,
      headers: {
        Host: `${targetHost}:${targetPort}`
      },
      timeout: 15000
    });

    let settled = false;
    const done = (err: Error | null, socket?: tls.TLSSocket) => {
      if (settled) return;
      settled = true;
      callback(err, socket);
    };

    connectReq.on("connect", (res, socket) => {
      if (res.statusCode !== 200) {
        socket.destroy();
        done(new Error(`Proxy CONNECT failed with status ${res.statusCode}`));
        return;
      }
      const tlsSocket = tls.connect({
        socket,
        servername: options.servername || targetHost,
        rejectUnauthorized: options.rejectUnauthorized !== false
      });
      done(null, tlsSocket);
    });

    connectReq.on("timeout", () => {
      connectReq.destroy(new Error("Proxy CONNECT timeout"));
    });

    connectReq.on("error", (err) => {
      done(err);
    });

    connectReq.end();
  }
}

const proxyHttpsAgent = FALLBACK_PROXY
  ? new HttpsConnectProxyAgent(FALLBACK_PROXY.host, FALLBACK_PROXY.port)
  : null;

// Remember hosts that blocked direct VPS IP (persisted across restarts)
const PROXIED_HOST_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const PROXIED_HOSTS_FILE = path.join(process.cwd(), "data/cache/proxied_hosts.json");
const proxiedHosts = new Map<string, number>();

const FORCED_PROXY_HOSTS = new Set(
  (process.env.FORCE_PROXY_HOSTS || "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean)
);

function loadPersistedProxiedHosts(): void {
  try {
    if (!fs.existsSync(PROXIED_HOSTS_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(PROXIED_HOSTS_FILE, "utf-8"));
    const now = Date.now();
    let count = 0;
    if (raw && typeof raw === "object") {
      for (const [host, exp] of Object.entries(raw)) {
        if (typeof exp === "number" && exp > now) {
          proxiedHosts.set(host.toLowerCase(), exp);
          count++;
        }
      }
    }
    if (count > 0) {
      console.log(`[http] Restored ${count} fallback-proxied host(s) from disk.`);
    }
  } catch {
    // Non-fatal
  }
}

function persistProxiedHostsAsync(): void {
  setImmediate(async () => {
    try {
      const dir = path.dirname(PROXIED_HOSTS_FILE);
      if (!fs.existsSync(dir)) {
        await fs.promises.mkdir(dir, { recursive: true });
      }
      const obj: Record<string, number> = {};
      const now = Date.now();
      for (const [h, exp] of proxiedHosts) {
        if (exp > now) obj[h] = exp;
      }
      const tmp = `${PROXIED_HOSTS_FILE}.tmp.${Date.now()}`;
      await fs.promises.writeFile(tmp, JSON.stringify(obj, null, 2), "utf-8");
      await fs.promises.rename(tmp, PROXIED_HOSTS_FILE);
    } catch {
      // Non-fatal
    }
  });
}

loadPersistedProxiedHosts();

export function getProxiedHostsList(): string[] {
  const now = Date.now();
  const list = new Set<string>(FORCED_PROXY_HOSTS);
  for (const [h, exp] of proxiedHosts) {
    if (exp > now) list.add(h);
  }
  return Array.from(list);
}

const EXCLUDED_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "api.themoviedb.org",
  "image.tmdb.org",
  "api.mdblist.com",
  "gluetun",
  "iptv-proxy",
  "iptv-bridge"
]);

function isPrivateOrExcludedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (EXCLUDED_HOSTS.has(host)) return true;
  if (host.startsWith("10.") || host.startsWith("192.168.") || host.startsWith("127.")) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return true;
  if (FALLBACK_PROXY && host === FALLBACK_PROXY.host.toLowerCase()) return true;
  return false;
}

function parseRequestUrl(url?: string, baseURL?: string): URL | null {
  if (!url) return null;
  try {
    return baseURL ? new URL(url, baseURL) : new URL(url);
  } catch {
    return null;
  }
}

function isHostCachedForProxy(hostname: string): boolean {
  const key = hostname.toLowerCase();
  if (FORCED_PROXY_HOSTS.has(key)) return true;
  const expiresAt = proxiedHosts.get(key);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    proxiedHosts.delete(key);
    persistProxiedHostsAsync();
    return false;
  }
  return true;
}

function markHostProxied(hostname: string): void {
  const key = hostname.toLowerCase();
  const isNew = !proxiedHosts.has(key);
  proxiedHosts.set(key, Date.now() + PROXIED_HOST_TTL_MS);
  if (isNew && FALLBACK_PROXY) {
    console.log(`[http] Cached fallback proxy (${FALLBACK_PROXY.host}:${FALLBACK_PROXY.port}) for host: ${key}`);
    persistProxiedHostsAsync();
  }
}

interface FallbackAxiosConfig extends InternalAxiosRequestConfig {
  _usingFallbackProxy?: boolean;
  _fallbackRetried?: boolean;
  _skipFallbackProxy?: boolean;
}

function applyFallbackProxy(config: FallbackAxiosConfig, parsedUrl: URL): void {
  if (!FALLBACK_PROXY) return;
  config._usingFallbackProxy = true;
  if (parsedUrl.protocol === "https:") {
    config.proxy = false;
    config.httpsAgent = proxyHttpsAgent || httpsAgent;
  } else {
    config.proxy = {
      protocol: FALLBACK_PROXY.protocol,
      host: FALLBACK_PROXY.host,
      port: FALLBACK_PROXY.port
    };
    config.httpAgent = proxyHttpAgent;
  }
}

const FALLBACK_ERROR_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "ECONNABORTED",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "EPIPE",
  "ERR_SOCKET_CONNECTION_TIMEOUT"
]);

const FALLBACK_HTTP_STATUSES = new Set([403, 444, 520, 521, 522, 523, 525, 530]);

function shouldRetryViaProxy(error: AxiosError): boolean {
  if (error.code && FALLBACK_ERROR_CODES.has(error.code)) {
    return true;
  }
  const status = error.response?.status;
  if (status && FALLBACK_HTTP_STATUSES.has(status)) {
    return true;
  }
  return false;
}

export const httpClient: AxiosInstance = axios.create({
  httpAgent,
  httpsAgent,
  proxy: false,
  timeout: 25000,
  headers: {
    "User-Agent": "IPTVSmartersPro/3.0.0 (Linux; Android 12)",
    "Accept": "*/*"
  }
});

httpClient.interceptors.request.use((rawConfig) => {
  const config = rawConfig as FallbackAxiosConfig;
  if (!FALLBACK_PROXY) return config;

  const parsedUrl = parseRequestUrl(config.url, config.baseURL);
  if (!parsedUrl || isPrivateOrExcludedHost(parsedUrl.hostname)) {
    return config;
  }

  if (!config._skipFallbackProxy && (config._usingFallbackProxy || isHostCachedForProxy(parsedUrl.hostname))) {
    applyFallbackProxy(config, parsedUrl);
  }
  return config;
});

httpClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as FallbackAxiosConfig | undefined;
    if (!FALLBACK_PROXY || !config) {
      return Promise.reject(error);
    }

    const parsedUrl = parseRequestUrl(config.url, config.baseURL);
    if (!parsedUrl || isPrivateOrExcludedHost(parsedUrl.hostname)) {
      return Promise.reject(error);
    }

    if (config._usingFallbackProxy) {
      const hostKey = parsedUrl.hostname.toLowerCase();
      const isProxyUnreachable =
        error.code === "ECONNREFUSED" || error.code === "ENOTFOUND" || error.code === "EAI_AGAIN";

      if (!config._fallbackRetried && !FORCED_PROXY_HOSTS.has(hostKey) && (isProxyUnreachable || shouldRetryViaProxy(error))) {
        const reason = error.code || `HTTP ${error.response?.status}`;
        const directConfig: FallbackAxiosConfig = {
          ...config,
          _fallbackRetried: true,
          _usingFallbackProxy: false,
          _skipFallbackProxy: true,
          proxy: false,
          httpAgent,
          httpsAgent
        };
        try {
          const directResponse = await httpClient.request(directConfig);
          proxiedHosts.delete(hostKey);
          persistProxiedHostsAsync();
          console.log(
            `[http] Fallback proxy failed (${reason}) for ${parsedUrl.hostname}, but direct succeeded; unpinned host from fallback proxy.`
          );
          return directResponse;
        } catch {
          if (isProxyUnreachable) {
            proxiedHosts.delete(hostKey);
            persistProxiedHostsAsync();
          }
          return Promise.reject(error);
        }
      }

      if (isProxyUnreachable) {
        proxiedHosts.delete(hostKey);
        persistProxiedHostsAsync();
      }
      return Promise.reject(error);
    }

    if (config._fallbackRetried || !shouldRetryViaProxy(error)) {
      return Promise.reject(error);
    }

    const reason = error.code || `HTTP ${error.response?.status}`;
    console.log(
      `[http] Direct request to ${parsedUrl.hostname} failed (${reason}); retrying via fallback proxy (${FALLBACK_PROXY.host}:${FALLBACK_PROXY.port})`
    );

    const retryConfig: FallbackAxiosConfig = {
      ...config,
      _fallbackRetried: true,
      _usingFallbackProxy: true
    };
    applyFallbackProxy(retryConfig, parsedUrl);

    try {
      const retryResponse = await httpClient.request(retryConfig);
      markHostProxied(parsedUrl.hostname);
      return retryResponse;
    } catch (retryError: any) {
      return Promise.reject(retryError);
    }
  }
);

export default httpClient;
