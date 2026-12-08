import fs from "fs";
import path from "path";
import crypto from "crypto";
import zlib from "zlib";
import { promisify } from "util";

const gzipAsync = promisify(zlib.gzip);
const gunzipAsync = promisify(zlib.gunzip);

interface CacheEntry<T> {
  value: T;
  staleAt: number;
  expiresAt: number;
}

const store = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();
const diskLoadInflight = new Map<string, Promise<CacheEntry<unknown> | null>>();

let diskWriteQueue: Promise<void> = Promise.resolve();

const MAX_ENTRIES = 10000;
// Keep at most 18 large disk-backed provider datasets hot in RAM (LRU);
// inactive subscriptions remain safely compressed on disk and reload on demand in ~150ms.
const MAX_DISK_BACKED_IN_RAM = 18;
const DISK_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const EMPTY_MEMORY_TTL_MS = 30 * 1000;        // 30 seconds for transient empty responses

function getCacheDir(): string {
  const primary = path.join(process.cwd(), "data/cache");
  try {
    if (!fs.existsSync(primary)) {
      fs.mkdirSync(primary, { recursive: true });
    }
    return primary;
  } catch {
    const fallback = "/tmp/iptv_bridge_cache";
    try {
      if (!fs.existsSync(fallback)) {
        fs.mkdirSync(fallback, { recursive: true });
      }
      return fallback;
    } catch {
      return "";
    }
  }
}

const CACHE_DIR = getCacheDir();

function safeKeyBase(key: string): string {
  const hash = crypto.createHash("sha256").update(key).digest("hex").slice(0, 24);
  const safePrefix = key.replace(/[^a-zA-Z0-9_\-]/g, "_").slice(0, 32);
  return `${safePrefix}_${hash}`;
}

function isDiskPersistedKey(key: string): boolean {
  return key.startsWith("xt:streams:") || key.startsWith("m3u:parsed:") || key.startsWith("xt:cats:");
}

function isEmptyCollection(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (Array.isArray(val)) return val.length === 0;
  if (typeof val === "object") {
    const obj = val as Record<string, unknown>;
    if (Array.isArray(obj.items) && obj.items.length === 0) {
      if (!Array.isArray(obj.categories) || obj.categories.length === 0) {
        return true;
      }
    }
  }
  return false;
}

function enqueueDiskTask(task: () => Promise<void>): void {
  diskWriteQueue = diskWriteQueue.then(task).catch(() => {});
}

function saveToDiskAsync(key: string, entry: CacheEntry<unknown>): void {
  if (!CACHE_DIR || !isDiskPersistedKey(key)) return;
  if (isEmptyCollection(entry.value)) return;
  enqueueDiskTask(async () => {
    const base = safeKeyBase(key);
    const gzPath = path.join(CACHE_DIR, `${base}.json.gz`);
    const legacyJsonPath = path.join(CACHE_DIR, `${base}.json`);
    const tmpPath = `${gzPath}.tmp.${Date.now()}.${Math.random().toString(36).slice(2, 6)}`;
    try {
      const payload = JSON.stringify({
        key,
        staleAt: entry.staleAt,
        expiresAt: entry.expiresAt,
        value: entry.value
      });
      const compressed = await gzipAsync(Buffer.from(payload, "utf-8"), { level: 6 });
      await fs.promises.writeFile(tmpPath, compressed);
      await fs.promises.rename(tmpPath, gzPath);
      if (fs.existsSync(legacyJsonPath)) {
        await fs.promises.unlink(legacyJsonPath).catch(() => {});
      }
    } catch {
      await fs.promises.unlink(tmpPath).catch(() => {});
    }
  });
}

/** Lightweight startup housekeeping (no eager RAM loading of large provider caches). */
export function initDiskCache(): void {
  if (!CACHE_DIR) return;
  try {
    const files = fs.readdirSync(CACHE_DIR);
    const now = Date.now();
    let gzCount = 0;
    let cleaned = 0;
    for (const f of files) {
      if (f === "proxied_hosts.json") continue;
      const fullPath = path.join(CACHE_DIR, f);
      if (f.includes(".tmp.")) {
        try { fs.unlinkSync(fullPath); cleaned++; } catch {}
        continue;
      }
      if (f.endsWith(".json.gz") || f.endsWith(".json")) {
        try {
          const stat = fs.statSync(fullPath);
          if (now - stat.mtimeMs > DISK_TTL_MS) {
            fs.unlinkSync(fullPath);
            cleaned++;
            continue;
          }
          gzCount++;
        } catch {}
      }
    }
    console.log(
      `[Cache] Ready (on-demand LRU mode, max ${MAX_DISK_BACKED_IN_RAM} datasets in RAM, ${gzCount} cached file(s) on disk` +
      (cleaned > 0 ? `, cleaned ${cleaned} stale/temp files).` : ").")
    );
  } catch {
    // Non-fatal
  }
}

initDiskCache();

function touchLru(key: string, entry: CacheEntry<unknown>): void {
  store.delete(key);
  store.set(key, entry);
}

function evictIfNeeded(): void {
  const now = Date.now();

  // 1. Enforce LRU cap on heavy disk-backed datasets in RAM (they remain safely on disk!)
  let diskBackedCount = 0;
  for (const key of store.keys()) {
    if (isDiskPersistedKey(key)) diskBackedCount++;
  }
  if (diskBackedCount > MAX_DISK_BACKED_IN_RAM) {
    for (const key of store.keys()) {
      if (isDiskPersistedKey(key)) {
        store.delete(key);
        diskBackedCount--;
        if (diskBackedCount <= MAX_DISK_BACKED_IN_RAM) break;
      }
    }
  }

  // 2. Enforce total entry cap on lightweight non-disk entries
  if (store.size <= MAX_ENTRIES) return;

  for (const [key, entry] of store) {
    if (entry.expiresAt <= now && !isDiskPersistedKey(key)) store.delete(key);
  }

  if (store.size > MAX_ENTRIES) {
    for (const [key] of store) {
      if (!isDiskPersistedKey(key)) {
        store.delete(key);
        if (store.size <= MAX_ENTRIES) break;
      }
    }
  }
}

async function loadKeyFromDiskAsync(key: string): Promise<CacheEntry<unknown> | null> {
  if (!CACHE_DIR || !isDiskPersistedKey(key)) return null;

  const existingLoad = diskLoadInflight.get(key);
  if (existingLoad) return existingLoad;

  const loadPromise = (async (): Promise<CacheEntry<unknown> | null> => {
    const base = safeKeyBase(key);
    const gzPath = path.join(CACHE_DIR, `${base}.json.gz`);
    const jsonPath = path.join(CACHE_DIR, `${base}.json`);

    let targetPath = "";
    let isGz = false;
    if (fs.existsSync(gzPath)) {
      targetPath = gzPath;
      isGz = true;
    } else if (fs.existsSync(jsonPath)) {
      targetPath = jsonPath;
      isGz = false;
    } else {
      return null;
    }

    try {
      const buf = await fs.promises.readFile(targetPath);
      const rawText = isGz ? (await gunzipAsync(buf)).toString("utf-8") : buf.toString("utf-8");
      const data = JSON.parse(rawText);
      const now = Date.now();

      if (!data || data.key !== key || isEmptyCollection(data.value) || (data.expiresAt && data.expiresAt < now)) {
        await fs.promises.unlink(targetPath).catch(() => {});
        return null;
      }

      const entry: CacheEntry<unknown> = {
        value: data.value,
        staleAt: data.staleAt || now,
        expiresAt: Math.max(data.expiresAt || 0, now + DISK_TTL_MS)
      };

      touchLru(key, entry);
      evictIfNeeded();

      // Update file mtime so active subscriptions are not aged out by 30d cleanup
      const nowDate = new Date();
      fs.promises.utimes(targetPath, nowDate, nowDate).catch(() => {});

      if (!isGz) {
        saveToDiskAsync(key, entry);
      }
      return entry;
    } catch {
      await fs.promises.unlink(targetPath).catch(() => {});
      return null;
    }
  })().finally(() => {
    diskLoadInflight.delete(key);
  });

  diskLoadInflight.set(key, loadPromise);
  return loadPromise;
}

export function getCached<T>(key: string): T | undefined {
  const entry = store.get(key) as CacheEntry<T> | undefined;
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now() && !isDiskPersistedKey(key)) {
    store.delete(key);
    return undefined;
  }
  touchLru(key, entry as CacheEntry<unknown>);
  return entry.value;
}

export function getStaleCached<T>(key: string): T | undefined {
  const entry = store.get(key) as CacheEntry<T> | undefined;
  if (!entry) return undefined;
  touchLru(key, entry as CacheEntry<unknown>);
  return entry.value;
}

export function setCached<T>(key: string, value: T, ttlMs: number): void {
  const isProtected = isDiskPersistedKey(key);
  const empty = isEmptyCollection(value);

  if (isProtected && empty) {
    const existing = store.get(key);
    if (existing && !isEmptyCollection(existing.value)) {
      console.warn(`[Cache] Ignored empty refresh for ${key}; preserving previous cached data.`);
      return;
    }
    const shortEntry: CacheEntry<T> = {
      value,
      staleAt: Date.now() + EMPTY_MEMORY_TTL_MS,
      expiresAt: Date.now() + EMPTY_MEMORY_TTL_MS
    };
    touchLru(key, shortEntry as CacheEntry<unknown>);
    return;
  }

  const entry: CacheEntry<T> = {
    value,
    staleAt: Date.now() + ttlMs,
    expiresAt: Date.now() + (isProtected ? DISK_TTL_MS : ttlMs * 2)
  };
  touchLru(key, entry as CacheEntry<unknown>);
  evictIfNeeded();
  saveToDiskAsync(key, entry as CacheEntry<unknown>);
}

export async function staleWhileRevalidate<T>(
  key: string,
  ttlMs: number,
  producer: () => Promise<T>
): Promise<T> {
  let entry = store.get(key) as CacheEntry<T> | undefined;
  if (!entry && isDiskPersistedKey(key)) {
    const fromDisk = await loadKeyFromDiskAsync(key);
    if (fromDisk) entry = fromDisk as CacheEntry<T>;
  }

  const now = Date.now();
  if (entry && entry.value && !isEmptyCollection(entry.value)) {
    touchLru(key, entry as CacheEntry<unknown>);
    if (entry.staleAt <= now && !inflight.has(key)) {
      const refresh = producer()
        .then((value) => {
          if (!isEmptyCollection(value)) {
            setCached(key, value, ttlMs);
          } else {
            console.warn(`[Cache] Background refresh returned empty for ${key}; keeping existing cache.`);
          }
          return value;
        })
        .finally(() => inflight.delete(key));
      inflight.set(key, refresh);
      void refresh.catch((err) => console.error(`[Cache] Background refresh error for ${key}:`, err?.message || err));
    }
    return entry.value;
  }

  return cached(key, ttlMs, producer);
}

export function cacheStats(): { entries: number; diskBackedInRam: number; diskFiles: number; inflight: number; disk: boolean } {
  let diskBackedInRam = 0;
  for (const key of store.keys()) {
    if (isDiskPersistedKey(key)) diskBackedInRam++;
  }
  let diskFiles = 0;
  if (CACHE_DIR) {
    try {
      diskFiles = fs.readdirSync(CACHE_DIR).filter((f) => f.endsWith(".json.gz")).length;
    } catch {}
  }
  return { entries: store.size, diskBackedInRam, diskFiles, inflight: inflight.size, disk: Boolean(CACHE_DIR) };
}

export async function cached<T>(
  key: string,
  ttlMs: number,
  producer: () => Promise<T>
): Promise<T> {
  let hit = getCached<T>(key);
  if (hit === undefined && isDiskPersistedKey(key)) {
    const fromDisk = await loadKeyFromDiskAsync(key);
    if (fromDisk) hit = fromDisk.value as T;
  }

  if (hit !== undefined) {
    const entry = store.get(key);
    if (!isDiskPersistedKey(key) || !isEmptyCollection(hit) || (entry && entry.staleAt > Date.now())) {
      return hit;
    }
  }

  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const promise = (async () => {
    try {
      const value = await producer();
      setCached(key, value, ttlMs);
      return value;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, promise);
  return promise;
}

export const TTL = {
  CATEGORIES: 12 * 60 * 60 * 1000,
  STREAMS: 12 * 60 * 60 * 1000,
  SERIES_INFO: 6 * 60 * 60 * 1000,
  TMDB: 14 * 24 * 60 * 60 * 1000,
  PLAYLIST: 12 * 60 * 60 * 1000
};
